-- =====================================================================
-- Day 4 checks (performance and reports). Run AFTER schema.sql.
-- Leaves NO data behind. Every line should print PASS.
-- =====================================================================
BEGIN;

INSERT INTO organizations (name, email) VALUES
  ('Acme Ltd', 'hr@acme.test'), ('Beta Pvt', 'hr@beta.test');

DO $$
DECLARE
  acme INT; beta INT; mgr INT; w1 INT; w2 INT; w3 INT; x INT;
  c1 INT; c2 INT; cb INT; lt INT; t1 INT; t2 INT; s INT;
  n INT; v NUMERIC; v2 NUMERIC; v3 NUMERIC; v4 NUMERIC;
BEGIN
  SELECT id INTO acme FROM organizations WHERE name = 'Acme Ltd';
  SELECT id INTO beta FROM organizations WHERE name = 'Beta Pvt';
  INSERT INTO employees (organization_id, employee_code, full_name, department) VALUES (acme, 'M1', 'Manager', 'HR') RETURNING id INTO mgr;
  INSERT INTO employees (organization_id, employee_code, full_name, department) VALUES (acme, 'W1', 'Worker One', 'Engineering') RETURNING id INTO w1;
  INSERT INTO employees (organization_id, employee_code, full_name, department) VALUES (acme, 'W2', 'Worker Two', 'Engineering') RETURNING id INTO w2;
  INSERT INTO employees (organization_id, employee_code, full_name) VALUES (acme, 'W3', 'Worker Three') RETURNING id INTO w3;
  INSERT INTO employees (organization_id, employee_code, full_name, department) VALUES (beta, 'X1', 'Beta Person', 'Engineering') RETURNING id INTO x;

  ------------------------------------------------------- REVIEW CYCLES
  INSERT INTO review_cycles (organization_id, name, start_date, end_date)
    VALUES (acme, '2026 Q3', '2026-07-01', '2026-09-30') RETURNING id INTO c1;
  INSERT INTO review_cycles (organization_id, name, start_date, end_date)
    VALUES (acme, '2026 Q4', '2026-10-01', '2026-12-31') RETURNING id INTO c2;
  INSERT INTO review_cycles (organization_id, name, start_date, end_date)
    VALUES (beta, '2026 Q3', '2026-07-01', '2026-09-30') RETURNING id INTO cb;
  RAISE NOTICE 'PASS  review cycles created (same name allowed in another org)';

  BEGIN
    INSERT INTO review_cycles (organization_id, name, start_date, end_date) VALUES (acme, '2026 Q3', '2027-01-01', '2027-03-31');
    RAISE NOTICE 'FAIL  duplicate cycle name in same org accepted';
  EXCEPTION WHEN unique_violation THEN RAISE NOTICE 'PASS  duplicate cycle name in same org rejected'; END;

  BEGIN
    INSERT INTO review_cycles (organization_id, name, start_date, end_date) VALUES (acme, 'Backwards', '2026-12-31', '2026-12-01');
    RAISE NOTICE 'FAIL  cycle ending before it starts accepted';
  EXCEPTION WHEN check_violation THEN RAISE NOTICE 'PASS  cycle ending before it starts rejected'; END;

  ------------------------------------------------------- REVIEWS
  INSERT INTO performance_reviews (organization_id, cycle_id, employee_id, reviewer_id)
    VALUES (acme, c1, w3, mgr);
  RAISE NOTICE 'PASS  draft review without a rating accepted';

  BEGIN
    INSERT INTO performance_reviews (organization_id, cycle_id, employee_id, reviewer_id, status)
      VALUES (acme, c1, w1, mgr, 'submitted');
    RAISE NOTICE 'FAIL  submitted review without rating accepted';
  EXCEPTION WHEN check_violation THEN RAISE NOTICE 'PASS  submitted review without rating rejected'; END;

  BEGIN
    INSERT INTO performance_reviews (organization_id, cycle_id, employee_id, reviewer_id, rating, status)
      VALUES (acme, c1, w1, mgr, 4, 'submitted');
    RAISE NOTICE 'FAIL  submitted review without submitted_at accepted';
  EXCEPTION WHEN check_violation THEN RAISE NOTICE 'PASS  submitted review without submitted_at rejected'; END;

  BEGIN
    INSERT INTO performance_reviews (organization_id, cycle_id, employee_id, reviewer_id, rating, status, submitted_at)
      VALUES (acme, c1, w1, mgr, 6, 'submitted', NOW());
    RAISE NOTICE 'FAIL  rating 6 accepted';
  EXCEPTION WHEN check_violation THEN RAISE NOTICE 'PASS  rating 6 rejected'; END;

  BEGIN
    INSERT INTO performance_reviews (organization_id, cycle_id, employee_id, reviewer_id, rating, status, submitted_at)
      VALUES (acme, c1, w1, mgr, 0, 'submitted', NOW());
    RAISE NOTICE 'FAIL  rating 0 accepted';
  EXCEPTION WHEN check_violation THEN RAISE NOTICE 'PASS  rating 0 rejected'; END;

  BEGIN
    INSERT INTO performance_reviews (organization_id, cycle_id, employee_id, reviewer_id, rating, status, submitted_at)
      VALUES (acme, c1, w1, w1, 4, 'submitted', NOW());
    RAISE NOTICE 'FAIL  self-review accepted';
  EXCEPTION WHEN check_violation THEN RAISE NOTICE 'PASS  self-review rejected'; END;

  BEGIN
    INSERT INTO performance_reviews (organization_id, cycle_id, employee_id, reviewer_id, rating, status, submitted_at)
      VALUES (acme, c1, w1, x, 4, 'submitted', NOW());
    RAISE NOTICE 'FAIL  reviewer from another org accepted';
  EXCEPTION WHEN foreign_key_violation THEN RAISE NOTICE 'PASS  reviewer from another org rejected'; END;

  BEGIN
    INSERT INTO performance_reviews (organization_id, cycle_id, employee_id, reviewer_id, rating, status, submitted_at)
      VALUES (acme, cb, w1, mgr, 4, 'submitted', NOW());
    RAISE NOTICE 'FAIL  cycle from another org accepted';
  EXCEPTION WHEN foreign_key_violation THEN RAISE NOTICE 'PASS  cycle from another org rejected'; END;

  INSERT INTO performance_reviews (organization_id, cycle_id, employee_id, reviewer_id, rating, status, submitted_at)
    VALUES (acme, c1, w1, mgr, 4, 'submitted', NOW());
  INSERT INTO performance_reviews (organization_id, cycle_id, employee_id, reviewer_id, rating, status, submitted_at)
    VALUES (acme, c1, w2, mgr, 2, 'submitted', NOW());
  RAISE NOTICE 'PASS  submitted reviews accepted';

  BEGIN
    INSERT INTO performance_reviews (organization_id, cycle_id, employee_id, reviewer_id, rating, status, submitted_at)
      VALUES (acme, c1, w1, mgr, 5, 'submitted', NOW());
    RAISE NOTICE 'FAIL  second review for same employee and cycle accepted';
  EXCEPTION WHEN unique_violation THEN RAISE NOTICE 'PASS  second review for same employee and cycle rejected'; END;

  ------------------------------------------------------- FEEDBACK
  INSERT INTO feedback (organization_id, from_employee_id, to_employee_id, category, message)
    VALUES (acme, mgr, w1, 'praise', 'Great work on the report.');
  RAISE NOTICE 'PASS  feedback accepted';

  BEGIN
    INSERT INTO feedback (organization_id, from_employee_id, to_employee_id, message) VALUES (acme, w1, w1, 'Me');
    RAISE NOTICE 'FAIL  feedback to yourself accepted';
  EXCEPTION WHEN check_violation THEN RAISE NOTICE 'PASS  feedback to yourself rejected'; END;

  BEGIN
    INSERT INTO feedback (organization_id, from_employee_id, to_employee_id, message) VALUES (acme, mgr, w1, '   ');
    RAISE NOTICE 'FAIL  blank feedback accepted';
  EXCEPTION WHEN check_violation THEN RAISE NOTICE 'PASS  blank feedback rejected'; END;

  BEGIN
    INSERT INTO feedback (organization_id, from_employee_id, to_employee_id, message) VALUES (acme, mgr, x, 'Hi');
    RAISE NOTICE 'FAIL  feedback to employee of another org accepted';
  EXCEPTION WHEN foreign_key_violation THEN RAISE NOTICE 'PASS  feedback to employee of another org rejected'; END;

  BEGIN
    INSERT INTO feedback (organization_id, from_employee_id, to_employee_id, category, message) VALUES (acme, mgr, w1, 'gossip', 'Hi');
    RAISE NOTICE 'FAIL  invalid feedback category accepted';
  EXCEPTION WHEN check_violation THEN RAISE NOTICE 'PASS  invalid feedback category rejected'; END;

  ------------------------------------------------------- PERFORMANCE VIEWS
  SELECT average_rating, reviews_count INTO v, v2 FROM employee_performance_summary WHERE employee_id = w1;
  IF v = 4.00 AND v2 = 1 THEN RAISE NOTICE 'PASS  employee summary: average 4.00 from 1 review';
  ELSE RAISE NOTICE 'FAIL  employee summary wrong (avg %, count %)', v, v2; END IF;

  SELECT count(*) INTO n FROM employee_performance_summary WHERE employee_id = w3;
  IF n = 0 THEN RAISE NOTICE 'PASS  draft reviews are left out of the summary';
  ELSE RAISE NOTICE 'FAIL  draft review counted in summary'; END IF;

  INSERT INTO performance_reviews (organization_id, cycle_id, employee_id, reviewer_id, rating, status, submitted_at)
    VALUES (acme, c2, w1, mgr, 5, 'acknowledged', NOW());
  SELECT average_rating, reviews_count INTO v, v2 FROM employee_performance_summary WHERE employee_id = w1;
  IF v = 4.50 AND v2 = 2 THEN RAISE NOTICE 'PASS  employee summary: average 4.50 from 2 reviews';
  ELSE RAISE NOTICE 'FAIL  employee summary wrong after 2nd review (avg %, count %)', v, v2; END IF;

  SELECT average_rating, review_count INTO v, v2 FROM report_rating_by_department
    WHERE organization_id = acme AND cycle_id = c1 AND department = 'Engineering';
  IF v = 3.00 AND v2 = 2 THEN RAISE NOTICE 'PASS  department rating report: Engineering Q3 average 3.00';
  ELSE RAISE NOTICE 'FAIL  department rating report wrong (avg %, count %)', v, v2; END IF;

  ------------------------------------------------------- HEADCOUNT REPORT
  SELECT total_employees, active_employees INTO v, v2 FROM report_headcount_by_department
    WHERE organization_id = acme AND department = 'Engineering';
  IF v = 2 AND v2 = 2 THEN RAISE NOTICE 'PASS  headcount: Engineering 2 total, 2 active';
  ELSE RAISE NOTICE 'FAIL  headcount wrong (total %, active %)', v, v2; END IF;

  UPDATE employees SET status = 'inactive' WHERE id = w2;
  SELECT total_employees, active_employees INTO v, v2 FROM report_headcount_by_department
    WHERE organization_id = acme AND department = 'Engineering';
  IF v = 2 AND v2 = 1 THEN RAISE NOTICE 'PASS  headcount counts inactive separately (2 total, 1 active)';
  ELSE RAISE NOTICE 'FAIL  headcount after inactive wrong (total %, active %)', v, v2; END IF;

  SELECT total_employees INTO v FROM report_headcount_by_department
    WHERE organization_id = acme AND department = 'Unassigned';
  IF v = 1 THEN RAISE NOTICE 'PASS  headcount groups missing departments as Unassigned';
  ELSE RAISE NOTICE 'FAIL  Unassigned headcount wrong (%)', v; END IF;

  SELECT count(*) INTO n FROM report_headcount_by_department WHERE organization_id = beta;
  IF n = 1 THEN RAISE NOTICE 'PASS  headcount report keeps organizations separate';
  ELSE RAISE NOTICE 'FAIL  headcount report mixed organizations'; END IF;

  ------------------------------------------------------- MONTHLY HOURS REPORT
  INSERT INTO work_sessions (organization_id, employee_id, started_at, ended_at)
    VALUES (acme, w1, '2026-11-02 09:00+00', '2026-11-02 17:00+00') RETURNING id INTO s;
  INSERT INTO session_breaks (organization_id, work_session_id, started_at, ended_at)
    VALUES (acme, s, '2026-11-02 12:00+00', '2026-11-02 12:30+00');
  INSERT INTO work_sessions (organization_id, employee_id, started_at, ended_at)
    VALUES (acme, w1, '2026-11-03 09:00+00', '2026-11-03 13:00+00');
  INSERT INTO work_sessions (organization_id, employee_id, started_at, ended_at)
    VALUES (acme, w1, '2026-10-30 09:00+00', '2026-10-30 10:00+00');
  INSERT INTO work_sessions (organization_id, employee_id, started_at)
    VALUES (acme, w2, '2026-11-04 09:00+00');

  SELECT worked_hours, break_hours, sessions INTO v, v2, v3 FROM report_monthly_hours
    WHERE employee_id = w1 AND month = '2026-11-01';
  IF v = 11.50 AND v2 = 0.50 AND v3 = 2 THEN RAISE NOTICE 'PASS  monthly hours: November 11.50 worked, 0.50 break, 2 sessions';
  ELSE RAISE NOTICE 'FAIL  monthly hours wrong (worked %, break %, sessions %)', v, v2, v3; END IF;

  SELECT worked_hours INTO v FROM report_monthly_hours WHERE employee_id = w1 AND month = '2026-10-01';
  IF v = 1.00 THEN RAISE NOTICE 'PASS  monthly hours: October reported separately';
  ELSE RAISE NOTICE 'FAIL  October hours wrong (%)', v; END IF;

  SELECT count(*) INTO n FROM report_monthly_hours WHERE employee_id = w2;
  IF n = 0 THEN RAISE NOTICE 'PASS  open sessions are left out of the monthly report';
  ELSE RAISE NOTICE 'FAIL  open session counted in monthly report'; END IF;

  ------------------------------------------------------- LEAVE REPORT
  INSERT INTO leave_types (organization_id, name, days_per_year) VALUES (acme, 'Annual', 10) RETURNING id INTO lt;
  INSERT INTO leave_balances (organization_id, employee_id, leave_type_id, year, allocated_days) VALUES (acme, w1, lt, 2026, 10);
  INSERT INTO leave_requests (organization_id, employee_id, leave_type_id, start_date, end_date, days)
    VALUES (acme, w1, lt, '2026-12-01', '2026-12-02', 2);
  INSERT INTO leave_requests (organization_id, employee_id, leave_type_id, start_date, end_date, days, status, reviewed_by, reviewed_at)
    VALUES (acme, w1, lt, '2026-12-10', '2026-12-12', 3, 'approved', mgr, NOW());

  SELECT allocated_days, used_days, remaining_days, pending_days INTO v, v2, v3, v4
    FROM report_leave_usage WHERE employee_id = w1 AND leave_type = 'Annual' AND year = 2026;
  IF v = 10 AND v2 = 3 AND v3 = 7 AND v4 = 2 THEN RAISE NOTICE 'PASS  leave report: 10 allocated, 3 used, 7 remaining, 2 pending';
  ELSE RAISE NOTICE 'FAIL  leave report wrong (alloc %, used %, remaining %, pending %)', v, v2, v3, v4; END IF;

  ------------------------------------------------------- TASK REPORTS
  INSERT INTO tasks (organization_id, title, created_by) VALUES (acme, 'Task A', mgr) RETURNING id INTO t1;
  INSERT INTO tasks (organization_id, title, created_by) VALUES (acme, 'Task B', mgr) RETURNING id INTO t2;
  INSERT INTO task_assignments (organization_id, task_id, employee_id, assigned_by, status) VALUES (acme, t1, w1, mgr, 'done');
  INSERT INTO task_assignments (organization_id, task_id, employee_id, assigned_by, status) VALUES (acme, t1, w2, mgr, 'in_progress');
  INSERT INTO task_assignments (organization_id, task_id, employee_id, assigned_by) VALUES (acme, t2, w1, mgr);

  SELECT total_tasks, done_tasks, completion_rate INTO v, v2, v3 FROM report_task_completion WHERE employee_id = w1;
  IF v = 2 AND v2 = 1 AND v3 = 50.0 THEN RAISE NOTICE 'PASS  task report: employee 2 tasks, 1 done, 50.0 percent';
  ELSE RAISE NOTICE 'FAIL  task report wrong (total %, done %, rate %)', v, v2, v3; END IF;

  SELECT total_tasks, done_tasks, completion_rate INTO v, v2, v3 FROM report_task_completion_org WHERE organization_id = acme;
  IF v = 3 AND v2 = 1 AND v3 = 33.3 THEN RAISE NOTICE 'PASS  organization task completion: 3 tasks, 1 done, 33.3 percent';
  ELSE RAISE NOTICE 'FAIL  organization task completion wrong (total %, done %, rate %)', v, v2, v3; END IF;

  SELECT count(*) INTO n FROM report_task_completion_org WHERE organization_id = beta;
  IF n = 0 THEN RAISE NOTICE 'PASS  task completion keeps organizations separate';
  ELSE RAISE NOTICE 'FAIL  task completion mixed organizations'; END IF;
END $$;

ROLLBACK;
