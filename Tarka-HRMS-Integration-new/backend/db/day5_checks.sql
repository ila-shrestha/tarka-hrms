-- =====================================================================
-- Day 5 checks: the fixes after Ila's review. Run AFTER schema.sql.
-- Leaves NO data behind. Every line should print PASS.
-- =====================================================================
BEGIN;

INSERT INTO organizations (name, email) VALUES
  ('Acme Ltd', 'hr@acme.test'), ('Beta Pvt', 'hr@beta.test');

DO $$
DECLARE
  acme INT; beta INT;
  r_admin INT; r_mgr INT; r_emp INT;
  u_hr INT; u_mgr INT; u_emp INT;
  hr INT; mgr INT; w INT; w2 INT; nologin INT; x INT;
  s1 INT; s2 INT; lt INT; lr INT; lr2 INT;
  v NUMERIC; v2 NUMERIC; n INT;
BEGIN
  SELECT id INTO acme FROM organizations WHERE name = 'Acme Ltd';
  SELECT id INTO beta FROM organizations WHERE name = 'Beta Pvt';
  SELECT id INTO r_admin FROM roles WHERE name = 'hr_admin';
  SELECT id INTO r_mgr   FROM roles WHERE name = 'manager';
  SELECT id INTO r_emp   FROM roles WHERE name = 'employee';

  INSERT INTO users (organization_id, role_id, email, password_hash) VALUES (acme, r_admin, 'hr@acme.test', 'x') RETURNING id INTO u_hr;
  INSERT INTO users (organization_id, role_id, email, password_hash) VALUES (acme, r_mgr,   'mgr@acme.test', 'x') RETURNING id INTO u_mgr;
  INSERT INTO users (organization_id, role_id, email, password_hash) VALUES (acme, r_emp,   'emp@acme.test', 'x') RETURNING id INTO u_emp;
  INSERT INTO employees (organization_id, user_id, employee_code, full_name) VALUES (acme, u_hr,  'HR1', 'HR Admin') RETURNING id INTO hr;
  INSERT INTO employees (organization_id, user_id, employee_code, full_name) VALUES (acme, u_mgr, 'M1',  'Manager')  RETURNING id INTO mgr;
  INSERT INTO employees (organization_id, user_id, employee_code, full_name) VALUES (acme, u_emp, 'W1',  'Worker')   RETURNING id INTO w;
  INSERT INTO employees (organization_id, employee_code, full_name) VALUES (acme, 'W2', 'Worker Two') RETURNING id INTO w2;
  INSERT INTO employees (organization_id, employee_code, full_name) VALUES (acme, 'NL', 'No Login')   RETURNING id INTO nologin;
  INSERT INTO employees (organization_id, employee_code, full_name) VALUES (beta, 'X1', 'Beta Person') RETURNING id INTO x;

  ---------------------------------------------------------- Q1: breaks and sessions
  INSERT INTO work_sessions (organization_id, employee_id, started_at) VALUES (acme, w, '2026-11-02 09:00+00') RETURNING id INTO s1;
  INSERT INTO session_breaks (organization_id, work_session_id, started_at) VALUES (acme, s1, '2026-11-02 13:00+00');
  RAISE NOTICE 'PASS  open break allowed while the session is open';

  UPDATE work_sessions SET ended_at = '2026-11-02 17:00+00' WHERE id = s1;
  SELECT count(*) INTO n FROM session_breaks WHERE work_session_id = s1 AND ended_at IS NULL;
  IF n = 0 THEN RAISE NOTICE 'PASS  ending the session closed the open break';
  ELSE RAISE NOTICE 'FAIL  break still open after the session ended'; END IF;

  SELECT break_hours, worked_hours INTO v, v2 FROM work_session_hours WHERE work_session_id = s1;
  IF v = 4.00 AND v2 = 4.00 THEN RAISE NOTICE 'PASS  hours are right: 4.00 break, 4.00 worked';
  ELSE RAISE NOTICE 'FAIL  hours wrong (break %, worked %)', v, v2; END IF;

  BEGIN
    INSERT INTO session_breaks (organization_id, work_session_id, started_at) VALUES (acme, s1, '2026-11-02 16:00+00');
    RAISE NOTICE 'FAIL  open break accepted in a finished session';
  EXCEPTION WHEN raise_exception THEN RAISE NOTICE 'PASS  open break in a finished session rejected'; END;

  BEGIN
    INSERT INTO session_breaks (organization_id, work_session_id, started_at, ended_at) VALUES (acme, s1, '2026-11-02 08:00+00', '2026-11-02 08:30+00');
    RAISE NOTICE 'FAIL  break before the session started was accepted';
  EXCEPTION WHEN raise_exception THEN RAISE NOTICE 'PASS  break before the session started rejected'; END;

  BEGIN
    INSERT INTO session_breaks (organization_id, work_session_id, started_at, ended_at) VALUES (acme, s1, '2026-11-02 16:30+00', '2026-11-02 18:00+00');
    RAISE NOTICE 'FAIL  break ending after the session ended was accepted';
  EXCEPTION WHEN raise_exception THEN RAISE NOTICE 'PASS  break ending after the session ended rejected'; END;

  INSERT INTO session_breaks (organization_id, work_session_id, started_at, ended_at) VALUES (acme, s1, '2026-11-02 10:00+00', '2026-11-02 10:15+00');
  RAISE NOTICE 'PASS  closed break inside a finished session allowed (history)';

  ---------------------------------------------------------- Q2: leave across years
  INSERT INTO leave_types (organization_id, name, days_per_year) VALUES (acme, 'Annual', 20) RETURNING id INTO lt;
  INSERT INTO leave_balances (organization_id, employee_id, leave_type_id, year, allocated_days) VALUES (acme, w, lt, 2026, 20);

  BEGIN
    INSERT INTO leave_requests (organization_id, employee_id, leave_type_id, start_date, end_date, days)
      VALUES (acme, w, lt, '2026-12-29', '2027-01-03', 6);
    RAISE NOTICE 'FAIL  leave across two years accepted';
  EXCEPTION WHEN check_violation THEN RAISE NOTICE 'PASS  leave across two years rejected'; END;

  INSERT INTO leave_requests (organization_id, employee_id, leave_type_id, start_date, end_date, days)
    VALUES (acme, w, lt, '2026-12-29', '2026-12-31', 3);
  INSERT INTO leave_requests (organization_id, employee_id, leave_type_id, start_date, end_date, days)
    VALUES (acme, w, lt, '2027-01-01', '2027-01-03', 3);
  RAISE NOTICE 'PASS  the same leave sent as one request per year is accepted';

  ---------------------------------------------------------- Q3: deleting approved leave
  INSERT INTO leave_requests (organization_id, employee_id, leave_type_id, start_date, end_date, days, status, reviewed_by, reviewed_at)
    VALUES (acme, w, lt, '2026-11-10', '2026-11-12', 3, 'approved', mgr, NOW()) RETURNING id INTO lr;
  SELECT used_days INTO v FROM leave_balances WHERE employee_id = w AND year = 2026;

  BEGIN
    DELETE FROM leave_requests WHERE id = lr;
    RAISE NOTICE 'FAIL  approved leave request was deleted';
  EXCEPTION WHEN raise_exception THEN RAISE NOTICE 'PASS  deleting an approved leave request rejected'; END;

  SELECT used_days INTO v2 FROM leave_balances WHERE employee_id = w AND year = 2026;
  IF v = 3 AND v2 = 3 THEN RAISE NOTICE 'PASS  balance unchanged after the refused delete';
  ELSE RAISE NOTICE 'FAIL  balance changed (% then %)', v, v2; END IF;

  DELETE FROM leave_requests WHERE start_date = '2026-12-29';
  RAISE NOTICE 'PASS  a pending leave request can still be deleted';

  UPDATE leave_requests SET status = 'cancelled' WHERE id = lr;

  SELECT used_days INTO v
  FROM leave_balances
  WHERE employee_id = w AND year = 2026;

  IF v = 0 THEN
    RAISE NOTICE 'PASS  cancelling approved leave restored the balance';
  ELSE
    RAISE NOTICE 'FAIL  balance after cancel is %', v;
  END IF;

  BEGIN
    DELETE FROM leave_requests WHERE id = lr;
    RAISE NOTICE 'FAIL  cancelled approved leave request was deleted';
  EXCEPTION WHEN raise_exception THEN
    RAISE NOTICE 'PASS  cancelled approved leave request retained for audit';
  END;

  IF EXISTS (SELECT 1 FROM leave_requests WHERE id = lr) THEN
    RAISE NOTICE 'PASS  cancelled leave request still exists';
  ELSE
    RAISE NOTICE 'FAIL  cancelled leave request is missing';
  END IF;
  ---------------------------------------------------------- Q4: manager role
  BEGIN
    INSERT INTO employees (organization_id, manager_id, employee_code, full_name) VALUES (acme, nologin, 'T1', 'Test');
    RAISE NOTICE 'FAIL  manager without a login accepted';
  EXCEPTION WHEN raise_exception THEN RAISE NOTICE 'PASS  manager without a login rejected'; END;

  BEGIN
    INSERT INTO employees (organization_id, manager_id, employee_code, full_name) VALUES (acme, w, 'T2', 'Test');
    RAISE NOTICE 'FAIL  manager with the employee role accepted';
  EXCEPTION WHEN raise_exception THEN RAISE NOTICE 'PASS  manager with the employee role rejected'; END;

  INSERT INTO employees (organization_id, manager_id, employee_code, full_name) VALUES (acme, mgr, 'T3', 'Test');
  RAISE NOTICE 'PASS  manager with the manager role accepted';

  INSERT INTO employees (organization_id, manager_id, employee_code, full_name) VALUES (acme, hr, 'T4', 'Test');
  RAISE NOTICE 'PASS  hr_admin accepted as a manager';

  BEGIN
    UPDATE employees SET manager_id = w WHERE employee_code = 'T3';
    RAISE NOTICE 'FAIL  changing manager to an employee-role person accepted';
  EXCEPTION WHEN raise_exception THEN RAISE NOTICE 'PASS  changing manager to an employee-role person rejected'; END;

  BEGIN
    INSERT INTO employees (organization_id, manager_id, employee_code, full_name) VALUES (beta, mgr, 'T5', 'Test');
    RAISE NOTICE 'FAIL  manager from another organization accepted';
  EXCEPTION WHEN foreign_key_violation OR raise_exception THEN RAISE NOTICE 'PASS  manager from another organization still rejected'; END;  BEGIN
    UPDATE employees SET manager_id = id WHERE id = mgr;
    RAISE NOTICE 'FAIL  employee became their own manager';
  EXCEPTION WHEN check_violation THEN RAISE NOTICE 'PASS  own manager still rejected'; END;

  UPDATE employees SET manager_id = NULL WHERE employee_code = 'T3';
  RAISE NOTICE 'PASS  removing a manager still works';

  ---------------------------------------------------------- Q5: email
  BEGIN
    INSERT INTO users (organization_id, role_id, email, password_hash) VALUES (acme, r_emp, 'HR@Acme.TEST', 'x');
    RAISE NOTICE 'FAIL  same email with capital letters accepted';
  EXCEPTION WHEN unique_violation THEN RAISE NOTICE 'PASS  same email with capital letters rejected'; END;

  BEGIN
    INSERT INTO users (organization_id, role_id, email, password_hash) VALUES (beta, r_emp, 'hr@acme.test', 'x');
    RAISE NOTICE 'FAIL  same email in another organization accepted';
  EXCEPTION WHEN unique_violation THEN RAISE NOTICE 'PASS  same email in another organization rejected (one email = one account)'; END;
END $$;

ROLLBACK;