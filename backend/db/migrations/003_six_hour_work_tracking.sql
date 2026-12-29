BEGIN;

-- F4: Six-hour productive-time tracking foundation.
-- Existing sessions remain valid with workday_id = NULL. New attendance
-- sessions will receive workday_id in the workday-aware attendance service.

-- ---------------------------------------------------------------------
-- 1. Organization-level productive-time settings
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS organization_productive_time_settings (
    organization_id             INTEGER PRIMARY KEY
                                REFERENCES organizations(id) ON DELETE CASCADE,
    hours_rule_mode             VARCHAR(20) NOT NULL DEFAULT 'off'
                                CHECK (hours_rule_mode IN ('off', 'informational', 'required')),
    default_target_minutes      INTEGER NOT NULL DEFAULT 360
                                CHECK (default_target_minutes > 0),
    week_start_day              SMALLINT NOT NULL DEFAULT 1
                                CHECK (week_start_day BETWEEN 1 AND 7),
    flexible_day_cutoff_time    TIME,
    workday_boundary            TIME NOT NULL DEFAULT TIME '00:00',
    default_grace_minutes       INTEGER NOT NULL DEFAULT 0
                                CHECK (default_grace_minutes >= 0),
    timezone                    VARCHAR(100) NOT NULL DEFAULT 'Asia/Kathmandu',
    max_session_minutes         INTEGER NOT NULL DEFAULT 720
                                CHECK (max_session_minutes > 0),
    correction_window_days      INTEGER NOT NULL DEFAULT 7
                                CHECK (correction_window_days >= 0),
    on_duty_policy              VARCHAR(20) NOT NULL DEFAULT 'exempt'
                                CHECK (on_duty_policy IN ('exempt', 'full_target')),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed existing organizations without changing any attendance history.
INSERT INTO organization_productive_time_settings (organization_id)
SELECT id FROM organizations
ON CONFLICT (organization_id) DO NOTHING;

-- ---------------------------------------------------------------------
-- 2. Organization working-day calendar
-- ISO weekday: Monday = 1 ... Sunday = 7.
-- No weekdays are assumed; configure each organization's calendar.
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS organization_working_days (
    id                  BIGSERIAL PRIMARY KEY,
    organization_id     INTEGER NOT NULL
                        REFERENCES organizations(id) ON DELETE CASCADE,
    day_of_week         SMALLINT NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
    is_working_day      BOOLEAN NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, day_of_week),
    UNIQUE (id, organization_id)
);

-- ---------------------------------------------------------------------
-- 3. Shifts and their working days
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS shifts (
    id                  BIGSERIAL PRIMARY KEY,
    organization_id     INTEGER NOT NULL
                        REFERENCES organizations(id) ON DELETE CASCADE,
    name                VARCHAR(100) NOT NULL,
    start_time          TIME,
    end_time            TIME,
    target_minutes      INTEGER CHECK (target_minutes IS NULL OR target_minutes > 0),
    is_flexible         BOOLEAN NOT NULL DEFAULT FALSE,
    grace_minutes       INTEGER CHECK (grace_minutes IS NULL OR grace_minutes >= 0),
    workday_boundary    TIME,
    cutoff_time         TIME,
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (id, organization_id),
    UNIQUE (organization_id, name),
    CHECK (
        (is_flexible = TRUE AND start_time IS NULL AND end_time IS NULL)
        OR
        (is_flexible = FALSE AND start_time IS NOT NULL AND end_time IS NOT NULL)
    )
);

CREATE TABLE IF NOT EXISTS shift_working_days (
    id                  BIGSERIAL PRIMARY KEY,
    organization_id     INTEGER NOT NULL,
    shift_id            BIGINT NOT NULL,
    day_of_week         SMALLINT NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (shift_id, day_of_week),
    FOREIGN KEY (shift_id, organization_id)
        REFERENCES shifts(id, organization_id) ON DELETE CASCADE,
    UNIQUE (id, organization_id)
);

-- ---------------------------------------------------------------------
-- 4. Effective employee shift assignments and one-day overrides
-- ---------------------------------------------------------------------

CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE IF NOT EXISTS employee_shift_assignments (
    id                  BIGSERIAL PRIMARY KEY,
    organization_id     INTEGER NOT NULL,
    employee_id         INTEGER NOT NULL,
    shift_id            BIGINT NOT NULL,
    effective_from      DATE NOT NULL,
    effective_to        DATE,
    created_by          INTEGER,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (effective_to IS NULL OR effective_to >= effective_from),
    FOREIGN KEY (employee_id, organization_id)
        REFERENCES employees(id, organization_id) ON DELETE CASCADE,
    FOREIGN KEY (shift_id, organization_id)
        REFERENCES shifts(id, organization_id),
    FOREIGN KEY (created_by, organization_id)
        REFERENCES users(id, organization_id),
    UNIQUE (id, organization_id, employee_id),
    EXCLUDE USING gist (
        employee_id WITH =,
        daterange(effective_from, COALESCE(effective_to, 'infinity'::date), '[]') WITH &&
    )
);

CREATE INDEX IF NOT EXISTS idx_employee_shift_assignments_lookup
    ON employee_shift_assignments (organization_id, employee_id, effective_from, effective_to);

CREATE TABLE IF NOT EXISTS employee_shift_overrides (
    id                  BIGSERIAL PRIMARY KEY,
    organization_id     INTEGER NOT NULL,
    employee_id         INTEGER NOT NULL,
    work_date           DATE NOT NULL,
    shift_id            BIGINT NOT NULL,
    reason              TEXT NOT NULL,
    created_by          INTEGER NOT NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (employee_id, organization_id)
        REFERENCES employees(id, organization_id) ON DELETE CASCADE,
    FOREIGN KEY (shift_id, organization_id)
        REFERENCES shifts(id, organization_id),
    FOREIGN KEY (created_by, organization_id)
        REFERENCES users(id, organization_id),
    UNIQUE (organization_id, employee_id, work_date),
    UNIQUE (id, organization_id, employee_id)
);

-- ---------------------------------------------------------------------
-- 5. Per-date leave allocations.
-- Existing leave requests are intentionally not backfilled because their
-- total days do not identify which date is a half-day.
-- ---------------------------------------------------------------------

ALTER TABLE leave_requests
    ADD CONSTRAINT uq_leave_requests_id_org UNIQUE (id, organization_id);

CREATE TABLE IF NOT EXISTS leave_day_allocations (
    id                  BIGSERIAL PRIMARY KEY,
    organization_id     INTEGER NOT NULL,
    leave_request_id    INTEGER NOT NULL,
    employee_id         INTEGER NOT NULL,
    leave_date          DATE NOT NULL,
    days                NUMERIC(2,1) NOT NULL CHECK (days IN (0.5, 1.0)),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (leave_request_id, organization_id)
        REFERENCES leave_requests(id, organization_id) ON DELETE CASCADE,
    FOREIGN KEY (employee_id, organization_id)
        REFERENCES employees(id, organization_id) ON DELETE CASCADE,
    UNIQUE (leave_request_id, leave_date)
);

CREATE INDEX IF NOT EXISTS idx_leave_day_allocations_employee_date
    ON leave_day_allocations (organization_id, employee_id, leave_date);

-- ---------------------------------------------------------------------
-- 6. Employee workday summary and lifecycle
-- status is NULL when hours_rule_mode_snapshot = 'off'.
-- tracked_minutes stores completed-session time only. Open-session time
-- is calculated live and must not be persisted as a correction.
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS employee_workdays (
    id                          BIGSERIAL PRIMARY KEY,
    organization_id             INTEGER NOT NULL,
    employee_id                 INTEGER NOT NULL,
    work_date                   DATE NOT NULL,

    shift_id                    BIGINT,
    shift_assignment_id         BIGINT,
    resolved_workday_boundary   TIME NOT NULL,
    workday_start_at            TIMESTAMPTZ NOT NULL,
    workday_end_at              TIMESTAMPTZ NOT NULL,
    cutoff_at                   TIMESTAMPTZ NOT NULL,

    target_minutes              INTEGER NOT NULL CHECK (target_minutes >= 0),
    leave_reduction_minutes     INTEGER NOT NULL DEFAULT 0
                                CHECK (leave_reduction_minutes >= 0),
    final_target_minutes        INTEGER NOT NULL CHECK (final_target_minutes >= 0),
    tracked_minutes             INTEGER NOT NULL DEFAULT 0 CHECK (tracked_minutes >= 0),
    adjustment_minutes          INTEGER NOT NULL DEFAULT 0,
    extra_minutes               INTEGER NOT NULL DEFAULT 0 CHECK (extra_minutes >= 0),

    status                      VARCHAR(20)
                                CHECK (status IS NULL OR status IN ('exempt', 'met', 'incomplete', 'short')),
    status_reason               TEXT,
    exemption_reason            VARCHAR(40),
    on_duty_policy_snapshot     VARCHAR(20)
                                CHECK (on_duty_policy_snapshot IS NULL
                                       OR on_duty_policy_snapshot IN ('exempt', 'full_target')),
    hours_rule_mode_snapshot    VARCHAR(20) NOT NULL
                                CHECK (hours_rule_mode_snapshot IN ('off', 'informational', 'required')),

    is_corrected                BOOLEAN NOT NULL DEFAULT FALSE,
    finalized_at                TIMESTAMPTZ,
    correction_deadline          TIMESTAMPTZ,
    locked_at                   TIMESTAMPTZ,
    reopened_until              TIMESTAMPTZ,

    needs_manager_review        BOOLEAN NOT NULL DEFAULT FALSE,
    review_cleared_by           INTEGER,
    review_cleared_at           TIMESTAMPTZ,
    review_clear_reason         TEXT,

    calculated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    FOREIGN KEY (employee_id, organization_id)
        REFERENCES employees(id, organization_id) ON DELETE CASCADE,
    FOREIGN KEY (shift_id, organization_id)
        REFERENCES shifts(id, organization_id),
    FOREIGN KEY (shift_assignment_id, organization_id, employee_id)
        REFERENCES employee_shift_assignments(id, organization_id, employee_id),
    FOREIGN KEY (review_cleared_by, organization_id)
        REFERENCES users(id, organization_id),

    CHECK (workday_end_at > workday_start_at),
    CHECK (cutoff_at >= workday_start_at),
    CHECK (correction_deadline IS NULL OR finalized_at IS NOT NULL),
    CHECK (
        (review_cleared_by IS NULL AND review_cleared_at IS NULL AND review_clear_reason IS NULL)
        OR
        (review_cleared_by IS NOT NULL AND review_cleared_at IS NOT NULL
         AND review_clear_reason IS NOT NULL)
    ),
    CHECK (
        hours_rule_mode_snapshot <> 'off' OR status IS NULL
    ),
    UNIQUE (organization_id, employee_id, work_date),
    UNIQUE (id, organization_id),
    UNIQUE (id, organization_id, employee_id)
);

CREATE INDEX IF NOT EXISTS idx_employee_workdays_employee_date
    ON employee_workdays (organization_id, employee_id, work_date DESC);

CREATE INDEX IF NOT EXISTS idx_employee_workdays_unfinalized
    ON employee_workdays (cutoff_at)
    WHERE finalized_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_employee_workdays_lock_due
    ON employee_workdays (correction_deadline)
    WHERE locked_at IS NULL AND correction_deadline IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_employee_workdays_manager_review
    ON employee_workdays (organization_id, employee_id, work_date)
    WHERE needs_manager_review = TRUE;

-- ---------------------------------------------------------------------
-- 7. Attribute new sessions to a workday.
-- Historical rows intentionally retain NULL workday_id.
-- ---------------------------------------------------------------------

ALTER TABLE work_sessions
    ADD COLUMN workday_id BIGINT,
    ADD COLUMN auto_ended BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE work_sessions
    ADD CONSTRAINT fk_work_sessions_workday
    FOREIGN KEY (workday_id, organization_id, employee_id)
    REFERENCES employee_workdays(id, organization_id, employee_id);

CREATE INDEX IF NOT EXISTS idx_work_sessions_workday
    ON work_sessions (workday_id)
    WHERE workday_id IS NOT NULL;

-- Normal application updates must not move a session between workdays.
CREATE OR REPLACE FUNCTION prevent_work_session_workday_change()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.workday_id IS NOT NULL
       AND NEW.workday_id IS DISTINCT FROM OLD.workday_id THEN
        RAISE EXCEPTION 'A work session workday assignment is immutable';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_work_session_workday_change ON work_sessions;

CREATE TRIGGER trg_prevent_work_session_workday_change
BEFORE UPDATE OF workday_id ON work_sessions
FOR EACH ROW
EXECUTE FUNCTION prevent_work_session_workday_change();

-- ---------------------------------------------------------------------
-- 8. Approved manual time adjustments
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS time_adjustments (
    id                  BIGSERIAL PRIMARY KEY,
    organization_id     INTEGER NOT NULL,
    workday_id          BIGINT NOT NULL,
    employee_id         INTEGER NOT NULL,
    minutes_delta       INTEGER NOT NULL CHECK (minutes_delta <> 0),
    reason              TEXT NOT NULL,
    status              VARCHAR(20) NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
    requested_by        INTEGER NOT NULL,
    approved_by         INTEGER,
    approved_at         TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (workday_id, organization_id, employee_id)
        REFERENCES employee_workdays(id, organization_id, employee_id),
    FOREIGN KEY (employee_id, organization_id)
        REFERENCES employees(id, organization_id),
    FOREIGN KEY (requested_by, organization_id)
        REFERENCES users(id, organization_id),
    FOREIGN KEY (approved_by, organization_id)
        REFERENCES users(id, organization_id),
    CHECK (
        (status = 'approved' AND approved_by IS NOT NULL AND approved_at IS NOT NULL)
        OR
        (status <> 'approved' AND approved_by IS NULL AND approved_at IS NULL)
    )
);

CREATE INDEX IF NOT EXISTS idx_time_adjustments_workday_status
    ON time_adjustments (workday_id, status);

-- ---------------------------------------------------------------------
-- 9. Append-only workday status/calculation history
-- old_values/new_values hold the relevant persisted calculation snapshot.
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS workday_status_history (
    id                  BIGSERIAL PRIMARY KEY,
    organization_id     INTEGER NOT NULL,
    workday_id          BIGINT NOT NULL,
    old_status          VARCHAR(20),
    new_status          VARCHAR(20),
    old_values          JSONB,
    new_values          JSONB,
    change_type         VARCHAR(40) NOT NULL,
    change_reason       TEXT,
    source_type         VARCHAR(40),
    source_id           BIGINT,
    actor_type          VARCHAR(20) NOT NULL
                        CHECK (actor_type IN ('user', 'system')),
    actor_user_id       INTEGER,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (workday_id, organization_id)
        REFERENCES employee_workdays(id, organization_id) ON DELETE RESTRICT,
    FOREIGN KEY (actor_user_id, organization_id)
        REFERENCES users(id, organization_id),
    CHECK (
        (actor_type = 'user' AND actor_user_id IS NOT NULL)
        OR
        (actor_type = 'system' AND actor_user_id IS NULL)
    )
);

CREATE INDEX IF NOT EXISTS idx_workday_status_history_workday
    ON workday_status_history (workday_id, created_at DESC);

CREATE OR REPLACE FUNCTION prevent_workday_history_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'Workday history is append-only';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_workday_history_update ON workday_status_history;
CREATE TRIGGER trg_prevent_workday_history_update
BEFORE UPDATE OR DELETE ON workday_status_history
FOR EACH ROW
EXECUTE FUNCTION prevent_workday_history_mutation();

-- ---------------------------------------------------------------------
-- 10. Admin reopen requests for changes arriving after the correction
-- deadline. The requested change is recorded as JSON, not silently applied.
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS workday_reopen_requests (
    id                  BIGSERIAL PRIMARY KEY,
    organization_id     INTEGER NOT NULL,
    workday_id          BIGINT NOT NULL,
    requested_by        INTEGER NOT NULL,
    request_reason      TEXT NOT NULL,
    source_type         VARCHAR(40) NOT NULL,
    source_id           BIGINT,
    requested_change    JSONB NOT NULL DEFAULT '{}'::jsonb,
    status              VARCHAR(20) NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
    reviewed_by         INTEGER,
    reviewed_at         TIMESTAMPTZ,
    review_reason       TEXT,
    reopened_until      TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (workday_id, organization_id)
        REFERENCES employee_workdays(id, organization_id) ON DELETE RESTRICT,
    FOREIGN KEY (requested_by, organization_id)
        REFERENCES users(id, organization_id),
    FOREIGN KEY (reviewed_by, organization_id)
        REFERENCES users(id, organization_id),
    CHECK (
        (status = 'pending' AND reviewed_by IS NULL AND reviewed_at IS NULL)
        OR
        (status IN ('approved', 'rejected')
         AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)
        OR status = 'cancelled'
    ),
    CHECK (
        status <> 'approved' OR reopened_until IS NOT NULL
    )
);

CREATE INDEX IF NOT EXISTS idx_workday_reopen_requests_pending
    ON workday_reopen_requests (organization_id, created_at)
    WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_workday_reopen_requests_workday
    ON workday_reopen_requests (workday_id, created_at DESC);

COMMIT;
