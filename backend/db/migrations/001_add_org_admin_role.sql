BEGIN;

INSERT INTO roles (name)
VALUES ('org_admin')
ON CONFLICT (name) DO NOTHING;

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
          AND r.name IN ('manager', 'hr_admin', 'org_admin')
    ) THEN
        RAISE EXCEPTION
            'Assigned manager must have a linked login account with an eligible manager role in the same organization';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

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
             AND r.name IN ('manager', 'hr_admin', 'org_admin')
       ) THEN
        RAISE EXCEPTION
            'Cannot remove or change a manager login account to an ineligible role while they have direct reports';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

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
             AND old_role.name IN ('manager', 'hr_admin', 'org_admin')
       )
       AND NOT EXISTS (
           SELECT 1
           FROM roles new_role
           WHERE new_role.id = NEW.role_id
             AND new_role.name IN ('manager', 'hr_admin', 'org_admin')
       ) THEN
        RAISE EXCEPTION
            'Cannot remove an eligible manager role while this user has direct reports';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

COMMIT;
