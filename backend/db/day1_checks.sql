-- =====================================================================
-- Day 1 checks. Run AFTER schema.sql. Leaves NO data behind (ROLLBACK).
-- Every line should print PASS. Any FAIL means a rule is missing.
-- =====================================================================
BEGIN;

INSERT INTO organizations (name, email) VALUES
  ('Acme Ltd', 'hr@acme.test'), ('Beta Pvt', 'hr@beta.test');

INSERT INTO users (organization_id, role_id, email, password_hash)
SELECT o.id, r.id, 'admin@' || split_part(o.email, '@', 2), 'hash'
FROM organizations o, roles r WHERE r.name = 'hr_admin';

DO $$
DECLARE
  acme INT; beta INT; acme_user INT; beta_user INT; boss INT; staff INT;
BEGIN
  SELECT id INTO acme FROM organizations WHERE name = 'Acme Ltd';
  SELECT id INTO beta FROM organizations WHERE name = 'Beta Pvt';
  SELECT id INTO acme_user FROM users WHERE organization_id = acme;
  SELECT id INTO beta_user FROM users WHERE organization_id = beta;

  INSERT INTO employees (organization_id, user_id, employee_code, full_name)
  VALUES (acme, acme_user, 'E001', 'Boss One') RETURNING id INTO boss;
  RAISE NOTICE 'PASS  valid employee inserted';

  INSERT INTO employees (organization_id, manager_id, employee_code, full_name)
  VALUES (acme, boss, 'E002', 'Staff Two') RETURNING id INTO staff;
  RAISE NOTICE 'PASS  employee with same-org manager inserted';

  BEGIN
    INSERT INTO users (organization_id, role_id, email, password_hash)
    VALUES (acme, 1, 'admin@acme.test', 'x');
    RAISE NOTICE 'FAIL  duplicate email was accepted';
  EXCEPTION WHEN unique_violation THEN
    RAISE NOTICE 'PASS  duplicate email rejected';
  END;

  BEGIN
    INSERT INTO users (organization_id, role_id, email, password_hash)
    VALUES (acme, 99, 'ghost@acme.test', 'x');
    RAISE NOTICE 'FAIL  nonexistent role was accepted';
  EXCEPTION WHEN foreign_key_violation THEN
    RAISE NOTICE 'PASS  nonexistent role rejected';
  END;

  BEGIN
    INSERT INTO users (organization_id, role_id, email, password_hash)
    VALUES (999, 1, 'x@nowhere.test', 'x');
    RAISE NOTICE 'FAIL  nonexistent organization was accepted';
  EXCEPTION WHEN foreign_key_violation OR raise_exception THEN
    RAISE NOTICE 'PASS  nonexistent organization rejected';
  END;

  BEGIN
    INSERT INTO employees (organization_id, employee_code, full_name)
    VALUES (acme, 'E001', 'Duplicate Code');
    RAISE NOTICE 'FAIL  duplicate employee code in same org accepted';
  EXCEPTION WHEN unique_violation THEN
    RAISE NOTICE 'PASS  duplicate employee code in same org rejected';
  END;

  BEGIN
    INSERT INTO employees (organization_id, employee_code, full_name)
    VALUES (beta, 'E001', 'Same Code Other Org');
    RAISE NOTICE 'PASS  same employee code allowed in a different org';
  EXCEPTION WHEN unique_violation THEN
    RAISE NOTICE 'FAIL  same code in different org was blocked';
  END;

  BEGIN
    INSERT INTO employees (organization_id, user_id, employee_code, full_name)
    VALUES (acme, beta_user, 'E050', 'Cross Org User');
    RAISE NOTICE 'FAIL  user from another org was linked';
  EXCEPTION WHEN foreign_key_violation THEN
    RAISE NOTICE 'PASS  user from another org rejected';
  END;

  BEGIN
    INSERT INTO employees (organization_id, manager_id, employee_code, full_name)
    VALUES (beta, boss, 'E051', 'Cross Org Manager');
    RAISE NOTICE 'FAIL  manager from another org was linked';
  EXCEPTION WHEN foreign_key_violation OR raise_exception THEN
    RAISE NOTICE 'PASS  manager from another org rejected';
  END;

  BEGIN
    UPDATE employees SET manager_id = id WHERE id = boss;
    RAISE NOTICE 'FAIL  employee became their own manager';
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'PASS  self-manager rejected';
  END;

  BEGIN
    INSERT INTO employees (organization_id, employee_code, full_name, status)
    VALUES (acme, 'E060', 'Bad Status', 'sleeping');
    RAISE NOTICE 'FAIL  invalid status accepted';
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'PASS  invalid status rejected';
  END;

  BEGIN
    INSERT INTO employees (organization_id, user_id, employee_code, full_name)
    VALUES (acme, acme_user, 'E070', 'Second Profile');
    RAISE NOTICE 'FAIL  one user got two employee profiles';
  EXCEPTION WHEN unique_violation THEN
    RAISE NOTICE 'PASS  one user cannot have two profiles';
  END;
END $$;

ROLLBACK;
