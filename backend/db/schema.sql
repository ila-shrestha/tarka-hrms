-- =====================================================================
-- HRMS schema v1 (Day 1): organizations, roles, users, employees
-- Safe to re-run: uses IF NOT EXISTS and ON CONFLICT.
-- Run order matters: a table must exist before another points to it.
-- =====================================================================

-- 1. organizations: one row per company using the system
CREATE TABLE IF NOT EXISTS organizations (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(150) NOT NULL,
    email       VARCHAR(150) NOT NULL UNIQUE,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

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
    email            VARCHAR(150) NOT NULL UNIQUE,
    password_hash    TEXT         NOT NULL,
    is_active        BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    -- lets employees prove "same organization as this user"
    UNIQUE (id, organization_id)
);

CREATE INDEX IF NOT EXISTS idx_users_organization ON users (organization_id);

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
        (EXTRACT(EPOCH FROM (COALESCE(s.ended_at, NOW()) - s.started_at))
         - COALESCE(b.break_seconds, 0)) / 3600.0, 2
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
           AND (OLD.days <> NEW.days OR OLD.start_date <> NEW.start_date
                OR OLD.employee_id <> NEW.employee_id OR OLD.leave_type_id <> NEW.leave_type_id) THEN
            RAISE EXCEPTION 'An approved leave request cannot change its days, start date, employee or type';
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
               SET used_days = GREATEST(used_days - OLD.days, 0)
             WHERE employee_id = OLD.employee_id
               AND leave_type_id = OLD.leave_type_id
               AND year = EXTRACT(YEAR FROM OLD.start_date)::int;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_leave_request_sync_balance ON leave_requests;
CREATE TRIGGER trg_leave_request_sync_balance
    AFTER INSERT OR UPDATE ON leave_requests
    FOR EACH ROW EXECUTE FUNCTION leave_request_sync_balance();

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

-- =====================================================================
-- Review fixes (after Ila's review).
-- Safe to run again, and also safe on a database built from an earlier
-- schema.sql: everything below is "create or replace" or checks first.
-- =====================================================================

-- 1. Ending a work session closes any open break at the same moment.
CREATE OR REPLACE FUNCTION work_session_close_open_breaks() RETURNS trigger AS $$
BEGIN
    IF NEW.ended_at IS NOT NULL AND OLD.ended_at IS NULL THEN
        UPDATE session_breaks
           SET ended_at = NEW.ended_at
         WHERE work_session_id = NEW.id
           AND organization_id = NEW.organization_id
           AND ended_at IS NULL;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_work_session_close_breaks ON work_sessions;
CREATE TRIGGER trg_work_session_close_breaks
    AFTER UPDATE OF ended_at ON work_sessions
    FOR EACH ROW EXECUTE FUNCTION work_session_close_open_breaks();

-- 1b. A break must sit inside its work session.
--     (An open break is only possible while the session is open.)
CREATE OR REPLACE FUNCTION session_break_check_inside_session() RETURNS trigger AS $$
DECLARE
    s_start TIMESTAMPTZ;
    s_end   TIMESTAMPTZ;
BEGIN
    SELECT started_at, ended_at INTO s_start, s_end
      FROM work_sessions
     WHERE id = NEW.work_session_id AND organization_id = NEW.organization_id;

    IF NOT FOUND THEN
        RETURN NEW;   -- the foreign key reports this case
    END IF;
    IF NEW.started_at < s_start THEN
        RAISE EXCEPTION 'A break cannot start before its work session';
    END IF;
    IF s_end IS NOT NULL AND (NEW.ended_at IS NULL OR NEW.ended_at > s_end) THEN
        RAISE EXCEPTION 'A break must end before its work session ends';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_session_break_inside_session ON session_breaks;
CREATE TRIGGER trg_session_break_inside_session
    BEFORE INSERT OR UPDATE OF started_at, ended_at ON session_breaks
    FOR EACH ROW EXECUTE FUNCTION session_break_check_inside_session();

-- 2. A leave request must stay inside one calendar year.
--    The employee sends one request for each year. (The database does not know
--    how many working days fall in each part, so it cannot split them itself.)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'leave_requests_single_year') THEN
        ALTER TABLE leave_requests ADD CONSTRAINT leave_requests_single_year
            CHECK (EXTRACT(YEAR FROM start_date) = EXTRACT(YEAR FROM end_date));
    END IF;
END $$;

-- 3. An approved leave request cannot be deleted. Cancel it instead:
--    cancelling gives the days back and keeps the history.
CREATE OR REPLACE FUNCTION leave_request_block_delete() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'An approved leave request cannot be deleted. Cancel it instead so the days are given back.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_leave_request_block_delete ON leave_requests;
CREATE TRIGGER trg_leave_request_block_delete
    BEFORE DELETE ON leave_requests
    FOR EACH ROW WHEN (OLD.status = 'approved')
    EXECUTE FUNCTION leave_request_block_delete();

-- 4. A manager must have a login with the manager or hr_admin role.
--    Checked when a manager is assigned. (hr_admin is allowed because the HR
--    administrator is the manager of the managers.)
CREATE OR REPLACE FUNCTION employee_check_manager_role() RETURNS trigger AS $$
DECLARE
    manager_role TEXT;
BEGIN
    SELECT r.name INTO manager_role
      FROM employees m
      LEFT JOIN users u ON u.id = m.user_id AND u.organization_id = m.organization_id
      LEFT JOIN roles r ON r.id = u.role_id
     WHERE m.id = NEW.manager_id AND m.organization_id = NEW.organization_id;

    IF NOT FOUND THEN
        RETURN NEW;   -- the foreign key reports a manager from another organization
    END IF;
    IF manager_role IS NULL OR manager_role NOT IN ('manager', 'hr_admin') THEN
        RAISE EXCEPTION 'The manager must have a login with the manager or hr_admin role';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_employee_manager_role ON employees;
CREATE TRIGGER trg_employee_manager_role
    BEFORE INSERT OR UPDATE OF manager_id ON employees
    FOR EACH ROW WHEN (NEW.manager_id IS NOT NULL)
    EXECUTE FUNCTION employee_check_manager_role();

-- 5. Email is unique across the whole system, ignoring capital letters.
--    (Login looks a user up by email alone, so one email must mean one account.)
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_key ON users (lower(email));