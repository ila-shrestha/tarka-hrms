-- =====================================================================
-- Day 2 checks (attendance). Run AFTER schema.sql. Leaves NO data behind.
-- Every line should print PASS. Any FAIL means a rule is missing.
-- =====================================================================
BEGIN;

INSERT INTO organizations (name, email) VALUES
  ('Acme Ltd', 'hr@acme.test'), ('Beta Pvt', 'hr@beta.test');

DO $$
DECLARE
  acme INT; beta INT; emp_a INT; emp_b INT; emp_c INT; s1 INT; s2 INT; hrs NUMERIC; brk NUMERIC;
BEGIN
  SELECT id INTO acme FROM organizations WHERE name = 'Acme Ltd';
  SELECT id INTO beta FROM organizations WHERE name = 'Beta Pvt';
  INSERT INTO employees (organization_id, employee_code, full_name)
    VALUES (acme, 'E001', 'Acme Worker') RETURNING id INTO emp_a;
  INSERT INTO employees (organization_id, employee_code, full_name)
    VALUES (beta, 'E001', 'Beta Worker') RETURNING id INTO emp_b;
  INSERT INTO employees (organization_id, employee_code, full_name)
    VALUES (acme, 'E002', 'Acme Idle Worker') RETURNING id INTO emp_c;

  INSERT INTO work_sessions (organization_id, employee_id, started_at)
    VALUES (acme, emp_a, '2026-11-02 09:00+00') RETURNING id INTO s1;
  RAISE NOTICE 'PASS  session started';

  BEGIN
    INSERT INTO work_sessions (organization_id, employee_id) VALUES (acme, emp_a);
    RAISE NOTICE 'FAIL  second open session was accepted';
  EXCEPTION WHEN unique_violation THEN
    RAISE NOTICE 'PASS  second open session rejected';
  END;

  BEGIN
    INSERT INTO work_sessions (organization_id, employee_id) VALUES (beta, emp_c);
    RAISE NOTICE 'FAIL  session accepted for employee of another org';
  EXCEPTION WHEN foreign_key_violation THEN
    RAISE NOTICE 'PASS  session for employee of another org rejected';
  END;

  INSERT INTO work_sessions (organization_id, employee_id) VALUES (beta, emp_b);
  RAISE NOTICE 'PASS  other employee can have their own open session';

  INSERT INTO session_breaks (organization_id, work_session_id, started_at, ended_at)
    VALUES (acme, s1, '2026-11-02 12:00+00', '2026-11-02 12:30+00');
  RAISE NOTICE 'PASS  closed break recorded';

  INSERT INTO session_breaks (organization_id, work_session_id, started_at)
    VALUES (acme, s1, '2026-11-02 15:00+00');
  RAISE NOTICE 'PASS  open break started';

  BEGIN
    INSERT INTO session_breaks (organization_id, work_session_id) VALUES (acme, s1);
    RAISE NOTICE 'FAIL  second open break was accepted';
  EXCEPTION WHEN unique_violation THEN
    RAISE NOTICE 'PASS  second open break rejected';
  END;

  BEGIN
    INSERT INTO session_breaks (organization_id, work_session_id, started_at, ended_at)
      VALUES (acme, s1, '2026-11-02 14:00+00', '2026-11-02 13:00+00');
    RAISE NOTICE 'FAIL  break ending before it started was accepted';
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'PASS  break ending before it started rejected';
  END;

  BEGIN
    INSERT INTO session_breaks (organization_id, work_session_id, started_at, ended_at)
      VALUES (beta, s1, '2026-11-02 10:00+00', '2026-11-02 10:10+00');
    RAISE NOTICE 'FAIL  break accepted for a session of another org';
  EXCEPTION WHEN foreign_key_violation THEN
    RAISE NOTICE 'PASS  break for a session of another org rejected';
  END;

  UPDATE session_breaks SET ended_at = '2026-11-02 15:15+00'
    WHERE work_session_id = s1 AND ended_at IS NULL;
  RAISE NOTICE 'PASS  open break closed';

  BEGIN
    UPDATE work_sessions SET ended_at = '2026-11-02 08:00+00' WHERE id = s1;
    RAISE NOTICE 'FAIL  session ending before it started was accepted';
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'PASS  session ending before it started rejected';
  END;

  UPDATE work_sessions SET ended_at = '2026-11-02 17:00+00' WHERE id = s1;
  RAISE NOTICE 'PASS  session ended';

  -- 09:00 to 17:00 = 8h, breaks = 30min + 15min = 0.75h, worked = 7.25h
  SELECT worked_hours, break_hours INTO hrs, brk
    FROM work_session_hours WHERE work_session_id = s1;
  IF hrs = 7.25 AND brk = 0.75 THEN
    RAISE NOTICE 'PASS  hours view correct (worked %, breaks %)', hrs, brk;
  ELSE
    RAISE NOTICE 'FAIL  hours view wrong (worked %, breaks %)', hrs, brk;
  END IF;

  INSERT INTO work_sessions (organization_id, employee_id, started_at)
    VALUES (acme, emp_a, '2026-11-03 09:00+00') RETURNING id INTO s2;
  RAISE NOTICE 'PASS  new session allowed after the previous one ended';
END $$;

ROLLBACK;
