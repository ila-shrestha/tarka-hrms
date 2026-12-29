BEGIN;

CREATE TABLE IF NOT EXISTS office_announcements (
    id               SERIAL PRIMARY KEY,
    organization_id  INTEGER NOT NULL
                     REFERENCES organizations(id),

    title            VARCHAR(150) NOT NULL,
    description      TEXT,

    announcement_type VARCHAR(30) NOT NULL
        CHECK (
            announcement_type IN (
                'holiday',
                'office_closure',
                'company_leave'
            )
        ),

    start_date       DATE NOT NULL,
    end_date         DATE NOT NULL,

    status           VARCHAR(20) NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'cancelled')),

    created_by       INTEGER NOT NULL,
    updated_by       INTEGER,
    cancelled_by     INTEGER,

    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    cancelled_at     TIMESTAMPTZ,

    CONSTRAINT chk_office_announcement_dates
        CHECK (end_date >= start_date),

    CONSTRAINT fk_office_announcement_creator
        FOREIGN KEY (created_by, organization_id)
        REFERENCES users (id, organization_id),

    CONSTRAINT fk_office_announcement_updater
        FOREIGN KEY (updated_by, organization_id)
        REFERENCES users (id, organization_id),

    CONSTRAINT fk_office_announcement_canceller
        FOREIGN KEY (cancelled_by, organization_id)
        REFERENCES users (id, organization_id),

    CONSTRAINT chk_office_announcement_cancellation
        CHECK (
            (
                status = 'active'
                AND cancelled_at IS NULL
                AND cancelled_by IS NULL
            )
            OR
            (
                status = 'cancelled'
                AND cancelled_at IS NOT NULL
                AND cancelled_by IS NOT NULL
            )
        )
);

CREATE INDEX IF NOT EXISTS idx_office_announcements_org_dates
    ON office_announcements (
        organization_id,
        start_date,
        end_date
    );

CREATE INDEX IF NOT EXISTS idx_office_announcements_org_status
    ON office_announcements (
        organization_id,
        status
    );

COMMIT;
