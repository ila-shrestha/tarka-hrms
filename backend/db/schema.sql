-- =====================================================================
-- HRMS database schema v1
-- Intended for creating the database structure in a fresh database.
-- IF NOT EXISTS prevents duplicate object creation; it does not migrate
-- existing tables when their definitions change.
-- Run order matters: a table must exist before another points to it.
-- =====================================================================

-- 0. platform_admins: independent Team Tarka administrators
CREATE TABLE IF NOT EXISTS platform_admins (
    id                   SERIAL PRIMARY KEY,
    full_name            VARCHAR(100) NOT NULL,
    email                VARCHAR(150) NOT NULL,
    password_hash        TEXT NOT NULL,
    is_active            BOOLEAN NOT NULL DEFAULT TRUE,
    must_change_password BOOLEAN NOT NULL DEFAULT TRUE,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_platform_admins_email_lower
    ON platform_admins (LOWER(email));

-- 1. organizations: one row per company using the system
CREATE TABLE IF NOT EXISTS organizations (
    id                          SERIAL PRIMARY KEY,
    name                        VARCHAR(150) NOT NULL,
    email                       VARCHAR(150) NOT NULL UNIQUE,
    status                      VARCHAR(20) NOT NULL DEFAULT 'active'
                                CHECK (status IN ('active', 'suspended')),
    created_by_platform_admin_id INTEGER
                                REFERENCES platform_admins(id) ON DELETE SET NULL,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Upgrade existing databases safely.
ALTER TABLE organizations
ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'active';

ALTER TABLE organizations
ADD COLUMN IF NOT EXISTS created_by_platform_admin_id INTEGER
REFERENCES platform_admins(id) ON DELETE SET NULL;

-- Enforce valid organization statuses on existing databases too.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'organizations_status_check'
          AND conrelid = 'organizations'::regclass
    ) THEN
        ALTER TABLE organizations
        ADD CONSTRAINT organizations_status_check
        CHECK (status IN ('active', 'suspended'));
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_organizations_created_by_platform_admin
    ON organizations (created_by_platform_admin_id);


-- 2. roles: system-wide, three fixed roles
CREATE TABLE IF NOT EXISTS roles (
    id    SERIAL PRIMARY KEY,
    name  VARCHAR(30) NOT NULL UNIQUE
);

INSERT INTO roles (name)
VALUES ('hr_admin'), ('manager'), ('employee')
ON CONFLICT (name) DO NOTHING;


-- 3. users: login accounts
CREATE TABLE IF NOT EXISTS users (
    id               SERIAL PRIMARY KEY,
    organization_id  INTEGER      NOT NULL REFERENCES organizations(id),
    role_id          INTEGER      NOT NULL REFERENCES roles(id),
    email            VARCHAR(150) NOT NULL,
    password_hash    TEXT         NOT NULL,
    is_active        BOOLEAN      NOT NULL DEFAULT TRUE,
    must_change_password BOOLEAN NOT NULL DEFAULT TRUE,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    -- lets employees prove "same organization as this user"
    UNIQUE (id, organization_id)
);
-- Add temporary-password tracking to existing databases.
ALTER TABLE users
ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT TRUE;

-- Email must be unique across all organizations, regardless of case
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower
    ON users (LOWER(email));

CREATE INDEX IF NOT EXISTS idx_users_organization
    ON users (organization_id);

-- 4. notifications: messages sent to individual user accounts
CREATE TABLE IF NOT EXISTS notifications (
    id               SERIAL PRIMARY KEY,
    organization_id  INTEGER NOT NULL,
    user_id          INTEGER NOT NULL,
    type             VARCHAR(50) NOT NULL,
    title            VARCHAR(150) NOT NULL,
    message          TEXT NOT NULL,
    related_type     VARCHAR(50),
    related_id       INTEGER,
    is_read          BOOLEAN NOT NULL DEFAULT FALSE,
    read_at          TIMESTAMPTZ,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- The recipient must belong to the same organization.
    FOREIGN KEY (user_id, organization_id)
        REFERENCES users (id, organization_id)
        ON DELETE CASCADE,

    -- Read status and timestamp must stay consistent.
    CHECK (
        (is_read = FALSE AND read_at IS NULL)
        OR
        (is_read = TRUE AND read_at IS NOT NULL)
    )
);

-- Retrieve a user's notifications, newest first.
CREATE INDEX IF NOT EXISTS idx_notifications_user
    ON notifications (organization_id, user_id, created_at DESC);

-- Retrieve unread notifications efficiently.
CREATE INDEX IF NOT EXISTS idx_notifications_unread
    ON notifications (organization_id, user_id)
    WHERE is_read = FALSE;

-- 4. employees: HR records
CREATE TABLE IF NOT EXISTS employees (
    id               SERIAL PRIMARY KEY,
    organization_id  INTEGER      NOT NULL REFERENCES organizations(id),
    user_id          INTEGER      UNIQUE,
    manager_id       INTEGER,
    employee_code    VARCHAR(30)  NOT NULL,
    full_name        VARCHAR(100) NOT NULL,
    phone            VARCHAR(30),
    department       VARCHAR(100),
    job_title        VARCHAR(100),
    join_date        DATE,
    status           VARCHAR(20)  NOT NULL DEFAULT 'active'
                     CHECK (status IN ('active', 'on_leave', 'inactive')),
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    -- employee code is unique inside one organization, not globally
    UNIQUE (organization_id, employee_code),
    -- lets other employees point here as "manager" within the same org
    UNIQUE (id, organization_id),
    -- the linked user must belong to the SAME organization
    FOREIGN KEY (user_id, organization_id)
        REFERENCES users (id, organization_id),
    -- the manager must be an employee of the SAME organization
    FOREIGN KEY (manager_id, organization_id)
        REFERENCES employees (id, organization_id),
    -- nobody can be their own manager
    CHECK (manager_id IS NULL OR manager_id <> id)
);

CREATE INDEX IF NOT EXISTS idx_employees_organization ON employees (organization_id);
CREATE INDEX IF NOT EXISTS idx_employees_manager ON employees (manager_id);


-- Validate that an assigned manager has an eligible login role
CREATE OR REPLACE FUNCTION validate_employee_manager()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.manager_id IS NULL THEN
        RETURN NEW;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM employees manager
        JOIN users u ON u.id = manager.user_id
        JOIN roles r ON r.id = u.role_id
        WHERE manager.id = NEW.manager_id
          AND manager.organization_id = NEW.organization_id
          AND r.name IN ('manager', 'hr_admin')
    ) THEN
        RAISE EXCEPTION
            'Assigned manager must have a linked login account with manager or hr_admin role in the same organization';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_validate_employee_manager ON employees;

CREATE TRIGGER trg_validate_employee_manager
    BEFORE INSERT OR UPDATE OF manager_id, organization_id
    ON employees
    FOR EACH ROW
    EXECUTE FUNCTION validate_employee_manager();


-- Prevent a manager from losing their eligible login account while they have direct reports
CREATE OR REPLACE FUNCTION prevent_manager_account_removal()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.user_id IS NOT NULL
       AND NEW.user_id IS DISTINCT FROM OLD.user_id
       AND EXISTS (
           SELECT 1
           FROM employees subordinate
           WHERE subordinate.manager_id = OLD.id
       )
       AND NOT EXISTS (
           SELECT 1
           FROM users u
           JOIN roles r ON r.id = u.role_id
           WHERE u.id = NEW.user_id
             AND r.name IN ('manager', 'hr_admin')
       ) THEN
        RAISE EXCEPTION
            'Cannot remove or change a manager login account to an ineligible role while they have direct reports';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_manager_account_removal ON employees;

CREATE TRIGGER trg_prevent_manager_account_removal
    BEFORE UPDATE OF user_id ON employees
    FOR EACH ROW
    EXECUTE FUNCTION prevent_manager_account_removal();


-- Prevent a manager from losing an eligible role while they have direct reports
CREATE OR REPLACE FUNCTION prevent_ineligible_manager_role()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.role_id <> OLD.role_id
       AND EXISTS (
           SELECT 1
           FROM employees manager
           JOIN employees subordinate
             ON subordinate.manager_id = manager.id
           JOIN roles old_role
             ON old_role.id = OLD.role_id
           WHERE manager.user_id = OLD.id
             AND old_role.name IN ('manager', 'hr_admin')
       )
       AND NOT EXISTS (
           SELECT 1
           FROM roles new_role
           WHERE new_role.id = NEW.role_id
             AND new_role.name IN ('manager', 'hr_admin')
       ) THEN
        RAISE EXCEPTION
            'Cannot remove manager or hr_admin role while this user has direct reports';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_ineligible_manager_role ON users;

CREATE TRIGGER trg_prevent_ineligible_manager_role
    BEFORE UPDATE OF role_id ON users
    FOR EACH ROW
    EXECUTE FUNCTION prevent_ineligible_manager_role();

-- =====================================================================
-- Day 2: attendance (work sessions, breaks, hours)
-- =====================================================================

-- 5. work_sessions: one row per "start work" until "end work"
CREATE TABLE IF NOT EXISTS work_sessions (
    id               SERIAL PRIMARY KEY,
    organization_id  INTEGER     NOT NULL REFERENCES organizations(id),
    employee_id      INTEGER     NOT NULL,
    started_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ended_at         TIMESTAMPTZ,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (id, organization_id),
    -- the employee must belong to the SAME organization
    FOREIGN KEY (employee_id, organization_id)
        REFERENCES employees (id, organization_id),
    -- a session cannot end before it starts
    CHECK (ended_at IS NULL OR ended_at >= started_at)
);

-- one employee can have only ONE open session (ended_at still empty)
CREATE UNIQUE INDEX IF NOT EXISTS one_open_session_per_employee
    ON work_sessions (employee_id)
    WHERE ended_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_work_sessions_org_employee_start
    ON work_sessions (organization_id, employee_id, started_at);

-- 6. session_breaks: pauses inside a work session
CREATE TABLE IF NOT EXISTS session_breaks (
    id               SERIAL PRIMARY KEY,
    organization_id  INTEGER     NOT NULL REFERENCES organizations(id),
    work_session_id  INTEGER     NOT NULL,
    started_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ended_at         TIMESTAMPTZ,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- the session must belong to the SAME organization
    FOREIGN KEY (work_session_id, organization_id)
        REFERENCES work_sessions (id, organization_id),
    CHECK (ended_at IS NULL OR ended_at >= started_at)
);

-- a session can have only ONE open break at a time
CREATE UNIQUE INDEX IF NOT EXISTS one_open_break_per_session
    ON session_breaks (work_session_id)
    WHERE ended_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_session_breaks_session
    ON session_breaks (work_session_id);
-- Automatically close any open break when its work session ends
CREATE OR REPLACE FUNCTION close_open_break_on_session_end()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.ended_at IS NULL AND NEW.ended_at IS NOT NULL THEN
        UPDATE session_breaks
        SET ended_at = NEW.ended_at
        WHERE work_session_id = NEW.id
          AND ended_at IS NULL;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_close_break_on_session_end ON work_sessions;

CREATE TRIGGER trg_close_break_on_session_end
AFTER UPDATE OF ended_at ON work_sessions
FOR EACH ROW
EXECUTE FUNCTION close_open_break_on_session_end();

-- Validate that breaks stay within their work session
CREATE OR REPLACE FUNCTION validate_session_break()
RETURNS TRIGGER AS $$
DECLARE
    session_start TIMESTAMPTZ;
    session_end   TIMESTAMPTZ;
BEGIN
    SELECT started_at, ended_at
    INTO session_start, session_end
    FROM work_sessions
    WHERE id = NEW.work_session_id
      AND organization_id = NEW.organization_id;

    IF NEW.started_at < session_start THEN
        RAISE EXCEPTION 'Break cannot start before its work session';
    END IF;

    IF session_end IS NOT NULL THEN
        IF NEW.ended_at IS NULL THEN
            RAISE EXCEPTION 'Cannot create an open break in a finished session';
        END IF;

        IF NEW.ended_at > session_end THEN
            RAISE EXCEPTION 'Break cannot end after its work session';
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_validate_session_break ON session_breaks;

CREATE TRIGGER trg_validate_session_break
BEFORE INSERT OR UPDATE ON session_breaks
FOR EACH ROW
EXECUTE FUNCTION validate_session_break();

-- 7. work_session_hours: worked time = session length minus breaks.
--    Open sessions and open breaks are counted up to the current time.
CREATE OR REPLACE VIEW work_session_hours AS
SELECT
    s.id               AS work_session_id,
    s.organization_id,
    s.employee_id,
    s.started_at,
    s.ended_at,
    (s.ended_at IS NULL) AS is_open,
    ROUND(COALESCE(b.break_seconds, 0) / 3600.0, 2) AS break_hours,
  ROUND(
    GREATEST(
        0,
        EXTRACT(EPOCH FROM (COALESCE(s.ended_at, NOW()) - s.started_at))
        - COALESCE(b.break_seconds, 0)
    ) / 3600.0,
    2
   ) AS worked_hours
FROM work_sessions s
LEFT JOIN (
    SELECT work_session_id,
           SUM(EXTRACT(EPOCH FROM (COALESCE(ended_at, NOW()) - started_at))) AS break_seconds
    FROM session_breaks
    GROUP BY work_session_id
) b ON b.work_session_id = s.id;

-- =====================================================================
-- Day 3: tasks and leave
-- =====================================================================

-- ---------- TASKS ----------

-- 8. tasks: what needs to be done (who does it lives in task_assignments)
CREATE TABLE IF NOT EXISTS tasks (
    id               SERIAL PRIMARY KEY,
    organization_id  INTEGER      NOT NULL REFERENCES organizations(id),
    title            VARCHAR(200) NOT NULL,
    description      TEXT,
    priority         VARCHAR(10)  NOT NULL DEFAULT 'medium'
                     CHECK (priority IN ('low', 'medium', 'high')),
    due_date         DATE,
    created_by       INTEGER      NOT NULL,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    UNIQUE (id, organization_id),
    FOREIGN KEY (created_by, organization_id)
        REFERENCES employees (id, organization_id)
);

CREATE INDEX IF NOT EXISTS idx_tasks_organization ON tasks (organization_id);

-- 9. task_assignments: one row per (task, person). Each person has their own status.
CREATE TABLE IF NOT EXISTS task_assignments (
    id               SERIAL PRIMARY KEY,
    organization_id  INTEGER     NOT NULL REFERENCES organizations(id),
    task_id          INTEGER     NOT NULL,
    employee_id      INTEGER     NOT NULL,
    assigned_by      INTEGER     NOT NULL,
    status           VARCHAR(20) NOT NULL DEFAULT 'todo'
                     CHECK (status IN ('todo', 'in_progress', 'done')),
    assigned_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at     TIMESTAMPTZ,

    UNIQUE (id, organization_id),
    -- the same person cannot be assigned the same task twice
    UNIQUE (task_id, employee_id),
    FOREIGN KEY (task_id, organization_id)
        REFERENCES tasks (id, organization_id),
    FOREIGN KEY (employee_id, organization_id)
        REFERENCES employees (id, organization_id),
    FOREIGN KEY (assigned_by, organization_id)
        REFERENCES employees (id, organization_id)
);

CREATE INDEX IF NOT EXISTS idx_task_assignments_employee ON task_assignments (employee_id);
CREATE INDEX IF NOT EXISTS idx_task_assignments_task ON task_assignments (task_id);

-- 10. task_status_history: every status change, written automatically by a trigger
CREATE TABLE IF NOT EXISTS task_status_history (
    id               SERIAL PRIMARY KEY,
    organization_id  INTEGER     NOT NULL REFERENCES organizations(id),
    assignment_id    INTEGER     NOT NULL,
    old_status       VARCHAR(20),
    new_status       VARCHAR(20) NOT NULL,
    changed_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    FOREIGN KEY (assignment_id, organization_id)
        REFERENCES task_assignments (id, organization_id)
);

CREATE INDEX IF NOT EXISTS idx_task_history_assignment ON task_status_history (assignment_id);

-- Trigger 1 (runs BEFORE saving): set completed_at automatically
CREATE OR REPLACE FUNCTION task_assignment_set_completed_at() RETURNS trigger AS $$
BEGIN
    IF NEW.status = 'done' THEN
        IF TG_OP = 'INSERT' THEN
            NEW.completed_at := NOW();
        ELSIF OLD.status <> 'done' THEN
            NEW.completed_at := NOW();
        ELSE
            NEW.completed_at := OLD.completed_at;
        END IF;
    ELSE
        NEW.completed_at := NULL;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_task_assignment_completed ON task_assignments;
CREATE TRIGGER trg_task_assignment_completed
    BEFORE INSERT OR UPDATE ON task_assignments
    FOR EACH ROW EXECUTE FUNCTION task_assignment_set_completed_at();

-- Trigger 2 (runs AFTER saving): write a history row
CREATE OR REPLACE FUNCTION task_assignment_log_status() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO task_status_history (organization_id, assignment_id, old_status, new_status)
        VALUES (NEW.organization_id, NEW.id, NULL, NEW.status);
    ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
        INSERT INTO task_status_history (organization_id, assignment_id, old_status, new_status)
        VALUES (NEW.organization_id, NEW.id, OLD.status, NEW.status);
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_task_assignment_log ON task_assignments;
CREATE TRIGGER trg_task_assignment_log
    AFTER INSERT OR UPDATE ON task_assignments
    FOR EACH ROW EXECUTE FUNCTION task_assignment_log_status();

-- 11. task_progress: per task, how many people finished it
CREATE OR REPLACE VIEW task_progress AS
SELECT
    t.id AS task_id,
    t.organization_id,
    t.title,
    t.due_date,
    COUNT(a.id) AS total_assignees,
    COUNT(a.id) FILTER (WHERE a.status = 'done') AS done_count,
    CASE WHEN COUNT(a.id) = 0 THEN 0
         ELSE ROUND(100.0 * COUNT(a.id) FILTER (WHERE a.status = 'done') / COUNT(a.id), 1)
    END AS percent_done,
    (t.due_date IS NOT NULL
     AND t.due_date < CURRENT_DATE
     AND COUNT(a.id) FILTER (WHERE a.status = 'done') < COUNT(a.id)) AS is_overdue
FROM tasks t
LEFT JOIN task_assignments a ON a.task_id = t.id
GROUP BY t.id;

-- ---------- LEAVE ----------

-- needed for the "no overlapping leave" rule below
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 12. leave_types: each organization defines its own (Annual, Sick, ...)
CREATE TABLE IF NOT EXISTS leave_types (
    id               SERIAL PRIMARY KEY,
    organization_id  INTEGER      NOT NULL REFERENCES organizations(id),
    name             VARCHAR(50)  NOT NULL,
    days_per_year    NUMERIC(5,1) NOT NULL CHECK (days_per_year >= 0),
    is_paid          BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    UNIQUE (organization_id, name),
    UNIQUE (id, organization_id)
);

-- 13. leave_balances: how many days an employee has, per leave type, per year
CREATE TABLE IF NOT EXISTS leave_balances (
    id               SERIAL PRIMARY KEY,
    organization_id  INTEGER      NOT NULL REFERENCES organizations(id),
    employee_id      INTEGER      NOT NULL,
    leave_type_id    INTEGER      NOT NULL,
    year             INTEGER      NOT NULL CHECK (year BETWEEN 2000 AND 2100),
    allocated_days   NUMERIC(5,1) NOT NULL CHECK (allocated_days >= 0),
    used_days        NUMERIC(5,1) NOT NULL DEFAULT 0 CHECK (used_days >= 0),
    remaining_days   NUMERIC(5,1) GENERATED ALWAYS AS (allocated_days - used_days) STORED,

    UNIQUE (employee_id, leave_type_id, year),
    -- used days can never exceed what was allocated
    CHECK (used_days <= allocated_days),
    FOREIGN KEY (employee_id, organization_id)
        REFERENCES employees (id, organization_id),
    FOREIGN KEY (leave_type_id, organization_id)
        REFERENCES leave_types (id, organization_id)
);

-- 14. leave_requests: an employee asks, a reviewer approves or rejects
CREATE TABLE IF NOT EXISTS leave_requests (
    id               SERIAL PRIMARY KEY,
    organization_id  INTEGER      NOT NULL REFERENCES organizations(id),
    employee_id      INTEGER      NOT NULL,
    leave_type_id    INTEGER      NOT NULL,
    start_date       DATE         NOT NULL,
    end_date         DATE         NOT NULL,
    days             NUMERIC(4,1) NOT NULL CHECK (days > 0),
    reason           TEXT,
    status           VARCHAR(20)  NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
    reviewed_by      INTEGER,
    reviewed_at      TIMESTAMPTZ,
    review_note      TEXT,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    FOREIGN KEY (employee_id, organization_id)
        REFERENCES employees (id, organization_id),
    FOREIGN KEY (leave_type_id, organization_id)
        REFERENCES leave_types (id, organization_id),
    FOREIGN KEY (reviewed_by, organization_id)
        REFERENCES employees (id, organization_id),

    CHECK (end_date >= start_date),
    -- nobody approves or rejects their own leave
    CHECK (
       EXTRACT(YEAR FROM start_date) = EXTRACT(YEAR FROM end_date)
       ),
    CHECK (reviewed_by IS NULL OR reviewed_by <> employee_id),
    -- pending = nobody reviewed yet; approved/rejected = a reviewer is recorded
    CHECK (
        (status = 'pending' AND reviewed_by IS NULL)
        OR (status IN ('approved', 'rejected') AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)
        OR status = 'cancelled'
    ),
    -- one employee cannot have two pending/approved requests on overlapping dates
    EXCLUDE USING gist (
        employee_id WITH =,
        daterange(start_date, end_date, '[]') WITH &&
    ) WHERE (status IN ('pending', 'approved'))
);

CREATE INDEX IF NOT EXISTS idx_leave_requests_employee ON leave_requests (employee_id, status);
CREATE INDEX IF NOT EXISTS idx_leave_requests_org_status ON leave_requests (organization_id, status);


-- Validate allowed leave request status transitions
CREATE OR REPLACE FUNCTION validate_leave_status_transition()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = OLD.status THEN
        RETURN NEW;
    END IF;

    IF OLD.status = 'pending' THEN
        IF NEW.status NOT IN ('approved', 'rejected', 'cancelled') THEN
            RAISE EXCEPTION
                'Pending leave requests can only be approved, rejected or cancelled';
        END IF;

    ELSIF OLD.status = 'approved' THEN
        IF NEW.status <> 'cancelled' THEN
            RAISE EXCEPTION
                'Approved leave requests can only be cancelled';
        END IF;

    ELSE
        RAISE EXCEPTION
            'Rejected and cancelled leave requests cannot change status';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_validate_leave_status_transition
ON leave_requests;

CREATE TRIGGER trg_validate_leave_status_transition
BEFORE UPDATE OF status ON leave_requests
FOR EACH ROW
EXECUTE FUNCTION validate_leave_status_transition();


-- Trigger: keep leave_balances in step with approvals and cancellations
CREATE OR REPLACE FUNCTION leave_request_sync_balance() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.status = 'approved' THEN
            UPDATE leave_balances
               SET used_days = used_days + NEW.days
             WHERE employee_id = NEW.employee_id
               AND leave_type_id = NEW.leave_type_id
               AND year = EXTRACT(YEAR FROM NEW.start_date)::int;
            IF NOT FOUND THEN
                RAISE EXCEPTION 'No leave balance for this employee, leave type and year';
            END IF;
        END IF;
    ELSE

        IF OLD.status = 'approved' AND NEW.status = 'approved'
           AND (
               OLD.days <> NEW.days
               OR OLD.start_date <> NEW.start_date
               OR OLD.end_date <> NEW.end_date
               OR OLD.employee_id <> NEW.employee_id
               OR OLD.leave_type_id <> NEW.leave_type_id
           ) THEN
            RAISE EXCEPTION 'An approved leave request cannot change its dates, days, employee or type';
        END IF;

        IF OLD.status <> 'approved' AND NEW.status = 'approved' THEN
            UPDATE leave_balances
               SET used_days = used_days + NEW.days
             WHERE employee_id = NEW.employee_id
               AND leave_type_id = NEW.leave_type_id
               AND year = EXTRACT(YEAR FROM NEW.start_date)::int;
            IF NOT FOUND THEN
                RAISE EXCEPTION 'No leave balance for this employee, leave type and year';
            END IF;
        ELSIF OLD.status = 'approved' AND NEW.status <> 'approved' THEN
            UPDATE leave_balances
               SET used_days = used_days - OLD.days
             WHERE employee_id = OLD.employee_id
               AND leave_type_id = OLD.leave_type_id
               AND year = EXTRACT(YEAR FROM OLD.start_date)::int
               AND used_days >= OLD.days;

            IF NOT FOUND THEN
                RAISE EXCEPTION 'Cannot restore leave balance: balance record missing or insufficient used days';
            END IF;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_leave_request_sync_balance ON leave_requests;

CREATE TRIGGER trg_leave_request_sync_balance
    AFTER INSERT OR UPDATE ON leave_requests
    FOR EACH ROW EXECUTE FUNCTION leave_request_sync_balance();
-- Prevent deletion of reviewed leave requests
CREATE OR REPLACE FUNCTION prevent_leave_request_delete()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.status <> 'pending' THEN
        RAISE EXCEPTION 'Only pending leave requests can be deleted';
    END IF;

    RETURN OLD;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_leave_request_delete ON leave_requests;

CREATE TRIGGER trg_prevent_leave_request_delete
    BEFORE DELETE ON leave_requests
    FOR EACH ROW
    EXECUTE FUNCTION prevent_leave_request_delete();
-- =====================================================================
-- Day 4: performance (review cycles, reviews, feedback) and reports
-- =====================================================================

-- 15. review_cycles: a review period such as "2026 Q4"
CREATE TABLE IF NOT EXISTS review_cycles (
    id               SERIAL PRIMARY KEY,
    organization_id  INTEGER      NOT NULL REFERENCES organizations(id),
    name             VARCHAR(100) NOT NULL,
    start_date       DATE         NOT NULL,
    end_date         DATE         NOT NULL,
    status           VARCHAR(10)  NOT NULL DEFAULT 'open'
                     CHECK (status IN ('open', 'closed')),
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    UNIQUE (organization_id, name),
    UNIQUE (id, organization_id),
    CHECK (end_date >= start_date)
);

-- 16. performance_reviews: one review per employee per cycle
CREATE TABLE IF NOT EXISTS performance_reviews (
    id               SERIAL PRIMARY KEY,
    organization_id  INTEGER     NOT NULL REFERENCES organizations(id),
    cycle_id         INTEGER     NOT NULL,
    employee_id      INTEGER     NOT NULL,
    reviewer_id      INTEGER     NOT NULL,
    rating           SMALLINT    CHECK (rating BETWEEN 1 AND 5),
    summary          TEXT,
    status           VARCHAR(20) NOT NULL DEFAULT 'draft'
                     CHECK (status IN ('draft', 'submitted', 'acknowledged')),
    submitted_at     TIMESTAMPTZ,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (id, organization_id),
    -- one review per employee per cycle
    UNIQUE (cycle_id, employee_id),
    FOREIGN KEY (cycle_id, organization_id)
        REFERENCES review_cycles (id, organization_id),
    FOREIGN KEY (employee_id, organization_id)
        REFERENCES employees (id, organization_id),
    FOREIGN KEY (reviewer_id, organization_id)
        REFERENCES employees (id, organization_id),
    -- nobody reviews themselves
    CHECK (reviewer_id <> employee_id),
    -- a draft may be incomplete; a submitted review needs a rating and a time
    CHECK (status = 'draft' OR (rating IS NOT NULL AND submitted_at IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS idx_reviews_employee ON performance_reviews (employee_id);
CREATE INDEX IF NOT EXISTS idx_reviews_org_cycle ON performance_reviews (organization_id, cycle_id);


-- Validate allowed performance review status transitions
CREATE OR REPLACE FUNCTION validate_performance_review_transition()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = OLD.status THEN
        RETURN NEW;
    END IF;

    IF OLD.status = 'draft' THEN
        IF NEW.status <> 'submitted' THEN
            RAISE EXCEPTION
                'Draft reviews can only be submitted';
        END IF;

    ELSIF OLD.status = 'submitted' THEN
        IF NEW.status <> 'acknowledged' THEN
            RAISE EXCEPTION
                'Submitted reviews can only be acknowledged';
        END IF;

    ELSE
        RAISE EXCEPTION
            'Acknowledged reviews cannot change status';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_validate_performance_review_transition
ON performance_reviews;

CREATE TRIGGER trg_validate_performance_review_transition
BEFORE UPDATE OF status ON performance_reviews
FOR EACH ROW
EXECUTE FUNCTION validate_performance_review_transition();


-- 17. feedback: short notes one employee gives another, any time
CREATE TABLE IF NOT EXISTS feedback (
    id                SERIAL PRIMARY KEY,
    organization_id   INTEGER     NOT NULL REFERENCES organizations(id),
    from_employee_id  INTEGER     NOT NULL,
    to_employee_id    INTEGER     NOT NULL,
    category          VARCHAR(20) NOT NULL DEFAULT 'general'
                      CHECK (category IN ('praise', 'improvement', 'general')),
    message           TEXT        NOT NULL CHECK (length(btrim(message)) > 0),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    FOREIGN KEY (from_employee_id, organization_id)
        REFERENCES employees (id, organization_id),
    FOREIGN KEY (to_employee_id, organization_id)
        REFERENCES employees (id, organization_id),
    -- no feedback to yourself
    CHECK (from_employee_id <> to_employee_id)
);

CREATE INDEX IF NOT EXISTS idx_feedback_to ON feedback (to_employee_id);

-- ---------------------------------------------------------------------
-- REPORT VIEWS. Every view has organization_id: the API must always add
--   WHERE organization_id = <the logged-in user's organization>
-- ---------------------------------------------------------------------

-- Headcount by department
CREATE OR REPLACE VIEW report_headcount_by_department AS
SELECT
    organization_id,
    COALESCE(department, 'Unassigned') AS department,
    COUNT(*) AS total_employees,
    COUNT(*) FILTER (WHERE status = 'active') AS active_employees
FROM employees
GROUP BY organization_id, COALESCE(department, 'Unassigned');

-- Hours worked per employee per month (finished sessions only)
CREATE OR REPLACE VIEW report_monthly_hours AS
SELECT
    h.organization_id,
    h.employee_id,
    e.full_name,
    date_trunc('month', h.started_at)::date AS month,
    COUNT(*) AS sessions,
    ROUND(SUM(h.worked_hours), 2) AS worked_hours,
    ROUND(SUM(h.break_hours), 2) AS break_hours
FROM work_session_hours h
JOIN employees e ON e.id = h.employee_id AND e.organization_id = h.organization_id
WHERE NOT h.is_open
GROUP BY h.organization_id, h.employee_id, e.full_name, date_trunc('month', h.started_at);

-- Leave allocated, used, remaining and still pending, per employee and type
CREATE OR REPLACE VIEW report_leave_usage AS
SELECT
    b.organization_id,
    b.employee_id,
    e.full_name,
    lt.name AS leave_type,
    b.year,
    b.allocated_days,
    b.used_days,
    b.remaining_days,
    COALESCE((
        SELECT SUM(r.days)
        FROM leave_requests r
        WHERE r.employee_id = b.employee_id
          AND r.leave_type_id = b.leave_type_id
          AND r.status = 'pending'
          AND EXTRACT(YEAR FROM r.start_date) = b.year
    ), 0) AS pending_days
FROM leave_balances b
JOIN employees e ON e.id = b.employee_id AND e.organization_id = b.organization_id
JOIN leave_types lt ON lt.id = b.leave_type_id AND lt.organization_id = b.organization_id;

-- Task completion per employee
CREATE OR REPLACE VIEW report_task_completion AS
SELECT
    a.organization_id,
    a.employee_id,
    e.full_name,
    COUNT(*) AS total_tasks,
    COUNT(*) FILTER (WHERE a.status = 'done') AS done_tasks,
    COUNT(*) FILTER (WHERE a.status = 'in_progress') AS in_progress_tasks,
    COUNT(*) FILTER (WHERE a.status = 'todo') AS todo_tasks,
    ROUND(100.0 * COUNT(*) FILTER (WHERE a.status = 'done') / COUNT(*), 1) AS completion_rate
FROM task_assignments a
JOIN employees e ON e.id = a.employee_id AND e.organization_id = a.organization_id
GROUP BY a.organization_id, a.employee_id, e.full_name;

-- Task completion for a whole organization (the PRD's "task completion rate")
CREATE OR REPLACE VIEW report_task_completion_org AS
SELECT
    organization_id,
    COUNT(*) AS total_tasks,
    COUNT(*) FILTER (WHERE status = 'done') AS done_tasks,
    ROUND(100.0 * COUNT(*) FILTER (WHERE status = 'done') / COUNT(*), 1) AS completion_rate
FROM task_assignments
GROUP BY organization_id;

-- Average rating per employee (submitted and acknowledged reviews only)
CREATE OR REPLACE VIEW employee_performance_summary AS
SELECT
    r.organization_id,
    r.employee_id,
    e.full_name,
    e.department,
    COUNT(*) AS reviews_count,
    ROUND(AVG(r.rating), 2) AS average_rating
FROM performance_reviews r
JOIN employees e ON e.id = r.employee_id AND e.organization_id = r.organization_id
WHERE r.status IN ('submitted', 'acknowledged')
GROUP BY r.organization_id, r.employee_id, e.full_name, e.department;

-- Average rating per department per review cycle
CREATE OR REPLACE VIEW report_rating_by_department AS
SELECT
    r.organization_id,
    c.id AS cycle_id,
    c.name AS cycle_name,
    COALESCE(e.department, 'Unassigned') AS department,
    COUNT(*) AS review_count,
    ROUND(AVG(r.rating), 2) AS average_rating
FROM performance_reviews r
JOIN review_cycles c ON c.id = r.cycle_id AND c.organization_id = r.organization_id
JOIN employees e ON e.id = r.employee_id AND e.organization_id = r.organization_id
WHERE r.status IN ('submitted', 'acknowledged')
GROUP BY r.organization_id, c.id, c.name, COALESCE(e.department, 'Unassigned');
