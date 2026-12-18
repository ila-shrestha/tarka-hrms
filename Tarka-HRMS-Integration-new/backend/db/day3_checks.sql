-- =====================================================================
-- Day 3 checks (tasks and leave). Run AFTER schema.sql. Leaves NO data behind.
-- Every line should print PASS. Any FAIL means a rule is missing.
-- =====================================================================
BEGIN;

INSERT INTO organizations (name, email) VALUES
  ('Acme Ltd', 'hr@acme.test'), ('Beta Pvt', 'hr@beta.test');

DO $$
DECLARE
  acme INT; beta INT;
  mgr INT; w1 INT; w2 INT; x INT;
  t1 INT; t2 INT; a1 INT; a2 INT;
  lt INT; lt_beta INT; lr1 INT; lr2 INT; lr3 INT; lr4 INT;
  n INT; ts TIMESTAMPTZ; pct NUMERIC; od BOOLEAN; used NUMERIC; rem NUMERIC;
BEGIN
  SELECT id INTO acme FROM organizations WHERE name = 'Acme Ltd';
  SELECT id INTO beta FROM organizations WHERE name = 'Beta Pvt';
  INSERT INTO employees (organization_id, employee_code, full_name) VALUES (acme, 'M1', 'Manager') RETURNING id INTO mgr;
  INSERT INTO employees (organization_id, employee_code, full_name) VALUES (acme, 'W1', 'Worker One') RETURNING id INTO w1;
  INSERT INTO employees (organization_id, employee_code, full_name) VALUES (acme, 'W2', 'Worker Two') RETURNING id INTO w2;
  INSERT INTO employees (organization_id, employee_code, full_name) VALUES (beta, 'X1', 'Beta Person') RETURNING id INTO x;

  ---------------------------------------------------------------- TASKS
  INSERT INTO tasks (organization_id, title, priority, created_by)
    VALUES (acme, 'Prepare monthly report', 'high', mgr) RETURNING id INTO t1;
  RAISE NOTICE 'PASS  task created';

  BEGIN
    INSERT INTO tasks (organization_id, title, priority, created_by) VALUES (acme, 'Bad', 'urgent', mgr);
    RAISE NOTICE 'FAIL  invalid priority accepted';
  EXCEPTION WHEN check_violation THEN RAISE NOTICE 'PASS  invalid priority rejected'; END;

  BEGIN
    INSERT INTO tasks (organization_id, title, created_by) VALUES (acme, 'Cross org creator', x);
    RAISE NOTICE 'FAIL  task created by employee of another org';
  EXCEPTION WHEN foreign_key_violation THEN RAISE NOTICE 'PASS  task created by employee of another org rejected'; END;

  INSERT INTO task_assignments (organization_id, task_id, employee_id, assigned_by)
    VALUES (acme, t1, w1, mgr) RETURNING id INTO a1;
  RAISE NOTICE 'PASS  task assigned';

  SELECT count(*) INTO n FROM task_status_history WHERE assignment_id = a1 AND old_status IS NULL AND new_status = 'todo';
  IF n = 1 THEN RAISE NOTICE 'PASS  history row written on assignment';
  ELSE RAISE NOTICE 'FAIL  no history row on assignment'; END IF;

  BEGIN
    INSERT INTO task_assignments (organization_id, task_id, employee_id, assigned_by) VALUES (acme, t1, w1, mgr);
    RAISE NOTICE 'FAIL  same person assigned twice';
  EXCEPTION WHEN unique_violation THEN RAISE NOTICE 'PASS  same person cannot be assigned twice'; END;

  BEGIN
    INSERT INTO task_assignments (organization_id, task_id, employee_id, assigned_by) VALUES (acme, t1, x, mgr);
    RAISE NOTICE 'FAIL  task assigned to employee of another org';
  EXCEPTION WHEN foreign_key_violation THEN RAISE NOTICE 'PASS  assigning to employee of another org rejected'; END;

  BEGIN
    UPDATE task_assignments SET status = 'finished' WHERE id = a1;
    RAISE NOTICE 'FAIL  invalid status accepted';
  EXCEPTION WHEN check_violation THEN RAISE NOTICE 'PASS  invalid task status rejected'; END;

  UPDATE task_assignments SET status = 'in_progress' WHERE id = a1;
  UPDATE task_assignments SET status = 'done' WHERE id = a1;
  SELECT completed_at INTO ts FROM task_assignments WHERE id = a1;
  IF ts IS NOT NULL THEN RAISE NOTICE 'PASS  completed_at set automatically when done';
  ELSE RAISE NOTICE 'FAIL  completed_at not set'; END IF;

  SELECT count(*) INTO n FROM task_status_history WHERE assignment_id = a1;
  IF n = 3 THEN RAISE NOTICE 'PASS  history has 3 rows (todo, in_progress, done)';
  ELSE RAISE NOTICE 'FAIL  history has % rows, expected 3', n; END IF;

  UPDATE task_assignments SET status = 'in_progress' WHERE id = a1;
  SELECT completed_at INTO ts FROM task_assignments WHERE id = a1;
  IF ts IS NULL THEN RAISE NOTICE 'PASS  completed_at cleared when reopened';
  ELSE RAISE NOTICE 'FAIL  completed_at not cleared'; END IF;

  UPDATE task_assignments SET status = 'done' WHERE id = a1;
  INSERT INTO task_assignments (organization_id, task_id, employee_id, assigned_by)
    VALUES (acme, t1, w2, mgr) RETURNING id INTO a2;
  SELECT percent_done INTO pct FROM task_progress WHERE task_id = t1;
  IF pct = 50.0 THEN RAISE NOTICE 'PASS  task_progress shows 50 percent (1 of 2 done)';
  ELSE RAISE NOTICE 'FAIL  task_progress shows % percent', pct; END IF;

  INSERT INTO tasks (organization_id, title, due_date, created_by)
    VALUES (acme, 'Old task', CURRENT_DATE - 1, mgr) RETURNING id INTO t2;
  INSERT INTO task_assignments (organization_id, task_id, employee_id, assigned_by) VALUES (acme, t2, w1, mgr);
  SELECT is_overdue INTO od FROM task_progress WHERE task_id = t2;
  IF od THEN RAISE NOTICE 'PASS  overdue task detected';
  ELSE RAISE NOTICE 'FAIL  overdue task not detected'; END IF;

  SELECT is_overdue INTO od FROM task_progress WHERE task_id = t1;
  IF NOT od THEN RAISE NOTICE 'PASS  task without due date is not overdue';
  ELSE RAISE NOTICE 'FAIL  task without due date flagged overdue'; END IF;

  ---------------------------------------------------------------- LEAVE
  INSERT INTO leave_types (organization_id, name, days_per_year) VALUES (acme, 'Annual', 10) RETURNING id INTO lt;
  RAISE NOTICE 'PASS  leave type created';

  BEGIN
    INSERT INTO leave_types (organization_id, name, days_per_year) VALUES (acme, 'Annual', 5);
    RAISE NOTICE 'FAIL  duplicate leave type in same org accepted';
  EXCEPTION WHEN unique_violation THEN RAISE NOTICE 'PASS  duplicate leave type in same org rejected'; END;

  INSERT INTO leave_types (organization_id, name, days_per_year) VALUES (beta, 'Annual', 12) RETURNING id INTO lt_beta;
  RAISE NOTICE 'PASS  same leave type name allowed in another org';

  INSERT INTO leave_balances (organization_id, employee_id, leave_type_id, year, allocated_days)
    VALUES (acme, w1, lt, 2026, 10);
  RAISE NOTICE 'PASS  leave balance created';

  BEGIN
    INSERT INTO leave_balances (organization_id, employee_id, leave_type_id, year, allocated_days)
      VALUES (acme, w1, lt, 2026, 5);
    RAISE NOTICE 'FAIL  duplicate balance accepted';
  EXCEPTION WHEN unique_violation THEN RAISE NOTICE 'PASS  duplicate balance rejected'; END;

  BEGIN
    INSERT INTO leave_balances (organization_id, employee_id, leave_type_id, year, allocated_days, used_days)
      VALUES (acme, w2, lt, 2026, 5, 6);
    RAISE NOTICE 'FAIL  used days above allocated accepted';
  EXCEPTION WHEN check_violation THEN RAISE NOTICE 'PASS  used days above allocated rejected'; END;

  BEGIN
    INSERT INTO leave_balances (organization_id, employee_id, leave_type_id, year, allocated_days)
      VALUES (acme, w2, lt_beta, 2026, 5);
    RAISE NOTICE 'FAIL  balance with leave type of another org accepted';
  EXCEPTION WHEN foreign_key_violation THEN RAISE NOTICE 'PASS  balance with leave type of another org rejected'; END;

  INSERT INTO leave_requests (organization_id, employee_id, leave_type_id, start_date, end_date, days)
    VALUES (acme, w1, lt, '2026-12-01', '2026-12-03', 3) RETURNING id INTO lr1;
  RAISE NOTICE 'PASS  leave request created as pending';

  BEGIN
    INSERT INTO leave_requests (organization_id, employee_id, leave_type_id, start_date, end_date, days)
      VALUES (acme, w1, lt, '2026-12-10', '2026-12-09', 1);
    RAISE NOTICE 'FAIL  end date before start date accepted';
  EXCEPTION WHEN check_violation THEN RAISE NOTICE 'PASS  end date before start date rejected'; END;

  BEGIN
    INSERT INTO leave_requests (organization_id, employee_id, leave_type_id, start_date, end_date, days)
      VALUES (acme, w1, lt, '2026-12-03', '2026-12-05', 3);
    RAISE NOTICE 'FAIL  overlapping leave accepted';
  EXCEPTION WHEN exclusion_violation THEN RAISE NOTICE 'PASS  overlapping leave rejected'; END;

  BEGIN
    INSERT INTO leave_requests (organization_id, employee_id, leave_type_id, start_date, end_date, days)
      VALUES (acme, x, lt, '2026-12-20', '2026-12-21', 2);
    RAISE NOTICE 'FAIL  leave for employee of another org accepted';
  EXCEPTION WHEN foreign_key_violation THEN RAISE NOTICE 'PASS  leave for employee of another org rejected'; END;

  BEGIN
    UPDATE leave_requests SET status = 'approved', reviewed_by = w1, reviewed_at = NOW() WHERE id = lr1;
    RAISE NOTICE 'FAIL  employee approved own leave';
  EXCEPTION WHEN check_violation THEN RAISE NOTICE 'PASS  approving own leave rejected'; END;

  BEGIN
    UPDATE leave_requests SET status = 'approved' WHERE id = lr1;
    RAISE NOTICE 'FAIL  approval without reviewer accepted';
  EXCEPTION WHEN check_violation THEN RAISE NOTICE 'PASS  approval without reviewer rejected'; END;

  UPDATE leave_requests SET status = 'approved', reviewed_by = mgr, reviewed_at = NOW() WHERE id = lr1;
  SELECT used_days, remaining_days INTO used, rem FROM leave_balances WHERE employee_id = w1 AND leave_type_id = lt AND year = 2026;
  IF used = 3 AND rem = 7 THEN RAISE NOTICE 'PASS  approval updated balance (used 3, remaining 7)';
  ELSE RAISE NOTICE 'FAIL  balance after approval: used %, remaining %', used, rem; END IF;

  BEGIN
    UPDATE leave_requests SET days = 1 WHERE id = lr1;
    RAISE NOTICE 'FAIL  approved request days were changed';
  EXCEPTION WHEN raise_exception THEN RAISE NOTICE 'PASS  changing days of an approved request rejected'; END;

  INSERT INTO leave_requests (organization_id, employee_id, leave_type_id, start_date, end_date, days)
    VALUES (acme, w1, lt, '2026-12-15', '2026-12-24', 8) RETURNING id INTO lr2;
  BEGIN
    UPDATE leave_requests SET status = 'approved', reviewed_by = mgr, reviewed_at = NOW() WHERE id = lr2;
    RAISE NOTICE 'FAIL  approval beyond balance accepted';
  EXCEPTION WHEN check_violation THEN RAISE NOTICE 'PASS  approval beyond remaining balance rejected'; END;

  UPDATE leave_requests SET status = 'rejected', reviewed_by = mgr, reviewed_at = NOW() WHERE id = lr2;
  SELECT used_days INTO used FROM leave_balances WHERE employee_id = w1 AND leave_type_id = lt AND year = 2026;
  IF used = 3 THEN RAISE NOTICE 'PASS  rejection left the balance unchanged';
  ELSE RAISE NOTICE 'FAIL  rejection changed balance to %', used; END IF;

  UPDATE leave_requests SET status = 'cancelled' WHERE id = lr1;
  SELECT used_days, remaining_days INTO used, rem FROM leave_balances WHERE employee_id = w1 AND leave_type_id = lt AND year = 2026;
  IF used = 0 AND rem = 10 THEN RAISE NOTICE 'PASS  cancelling approved leave restored the balance';
  ELSE RAISE NOTICE 'FAIL  balance after cancel: used %, remaining %', used, rem; END IF;

  INSERT INTO leave_requests (organization_id, employee_id, leave_type_id, start_date, end_date, days)
    VALUES (acme, w1, lt, '2026-12-01', '2026-12-03', 3);
  RAISE NOTICE 'PASS  dates of a cancelled request can be requested again';

  BEGIN
    INSERT INTO leave_requests (organization_id, employee_id, leave_type_id, start_date, end_date, days, status, reviewed_by, reviewed_at)
      VALUES (acme, w2, lt, '2026-12-01', '2026-12-02', 2, 'approved', mgr, NOW());
    RAISE NOTICE 'FAIL  direct approval without a balance accepted';
  EXCEPTION WHEN raise_exception THEN RAISE NOTICE 'PASS  direct approval without a balance rejected'; END;
END $$;

ROLLBACK;
