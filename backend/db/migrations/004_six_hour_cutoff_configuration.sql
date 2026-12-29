BEGIN;

-- A workday may exist before a cutoff can be resolved.
-- Attendance sessions must never depend on cutoff configuration.
ALTER TABLE employee_workdays
    ALTER COLUMN cutoff_at DROP NOT NULL;

-- Non-off modes require an explicit company cutoff and valid target.
ALTER TABLE organization_productive_time_settings
    ADD CONSTRAINT organization_productive_time_settings_cutoff_check
    CHECK (
        hours_rule_mode = 'off'
        OR (
            flexible_day_cutoff_time IS NOT NULL
            AND default_target_minutes > 0
        )
    );

COMMIT;
