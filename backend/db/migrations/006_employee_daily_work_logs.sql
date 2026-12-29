CREATE TABLE IF NOT EXISTS employee_daily_work_logs (
    id                 SERIAL PRIMARY KEY,
    organization_id    INTEGER NOT NULL REFERENCES organizations(id),
    employee_id        INTEGER NOT NULL,
    log_date           DATE NOT NULL,
    entries            JSONB NOT NULL DEFAULT '[]'::jsonb,
    blockers           TEXT NOT NULL DEFAULT '',
    submission_status  VARCHAR(20) NOT NULL DEFAULT 'submitted'
                       CHECK (submission_status IN ('submitted')),
    submitted_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, employee_id, log_date),
    FOREIGN KEY (employee_id, organization_id)
        REFERENCES employees (id, organization_id),
    CHECK (jsonb_typeof(entries) = 'array')
);

CREATE INDEX IF NOT EXISTS idx_employee_daily_work_logs_manager
    ON employee_daily_work_logs (organization_id, employee_id, submitted_at DESC);
