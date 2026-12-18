-- =====================================================================
-- seed.sql: DEMO DATA FOR DEVELOPMENT ONLY. Never run on a real system.
-- Run AFTER schema.sql. Safe to run twice: it skips if already loaded.
--
-- Creates one fictional company, "Tarka Demo Company", with 5 people.
-- Every demo account has the SAME password:  Password@123
--   anita@tarkademo.test   hr_admin
--   bikash@tarkademo.test  manager
--   chandra@tarkademo.test employee
--   deepa@tarkademo.test   employee
--   eshan@tarkademo.test   employee
-- =====================================================================
DO $$
DECLARE
  org INT;
  r_admin INT; r_mgr INT; r_emp INT;
  u INT;
  anita INT; bikash INT; chandra INT; deepa INT; eshan INT;
  t1 INT; t2 INT; t3 INT; t4 INT;
  lt_annual INT; lt_sick INT;
  q3 INT; q4 INT;
  pw TEXT := '$2b$10$21nNjYozyCp4MzXpUJ.mV.rdBvikRPSq/VpBK02gzy.N4pC3Gcv9K';
BEGIN
  IF EXISTS (SELECT 1 FROM organizations WHERE email = 'demo@tarkademo.test') THEN
    RAISE NOTICE 'Demo data already loaded, nothing to do.';
    RETURN;
  END IF;

  SELECT id INTO r_admin FROM roles WHERE name = 'hr_admin';
  SELECT id INTO r_mgr   FROM roles WHERE name = 'manager';
  SELECT id INTO r_emp   FROM roles WHERE name = 'employee';
  IF r_admin IS NULL OR r_mgr IS NULL OR r_emp IS NULL THEN
    RAISE EXCEPTION 'Roles are missing. Run schema.sql first.';
  END IF;

  INSERT INTO organizations (name, email) VALUES ('Tarka Demo Company', 'demo@tarkademo.test') RETURNING id INTO org;

  -- people: user (login) then employee (HR record)
  INSERT INTO users (organization_id, role_id, email, password_hash) VALUES (org, r_admin, 'anita@tarkademo.test', pw) RETURNING id INTO u;
  INSERT INTO employees (organization_id, user_id, employee_code, full_name, phone, department, job_title, join_date)
    VALUES (org, u, 'TD001', 'Anita Rai', '9800000001', 'HR', 'HR Administrator', '2024-01-15') RETURNING id INTO anita;

  INSERT INTO users (organization_id, role_id, email, password_hash) VALUES (org, r_mgr, 'bikash@tarkademo.test', pw) RETURNING id INTO u;
  INSERT INTO employees (organization_id, user_id, manager_id, employee_code, full_name, phone, department, job_title, join_date)
    VALUES (org, u, anita, 'TD002', 'Bikash Thapa', '9800000002', 'Engineering', 'Engineering Manager', '2024-03-01') RETURNING id INTO bikash;

  INSERT INTO users (organization_id, role_id, email, password_hash) VALUES (org, r_emp, 'chandra@tarkademo.test', pw) RETURNING id INTO u;
  INSERT INTO employees (organization_id, user_id, manager_id, employee_code, full_name, phone, department, job_title, join_date)
    VALUES (org, u, bikash, 'TD003', 'Chandra Gurung', '9800000003', 'Engineering', 'Software Developer', '2025-02-10') RETURNING id INTO chandra;

  INSERT INTO users (organization_id, role_id, email, password_hash) VALUES (org, r_emp, 'deepa@tarkademo.test', pw) RETURNING id INTO u;
  INSERT INTO employees (organization_id, user_id, manager_id, employee_code, full_name, phone, department, job_title, join_date)
    VALUES (org, u, bikash, 'TD004', 'Deepa Karki', '9800000004', 'Engineering', 'QA Engineer', '2025-05-20') RETURNING id INTO deepa;

  INSERT INTO users (organization_id, role_id, email, password_hash) VALUES (org, r_emp, 'eshan@tarkademo.test', pw) RETURNING id INTO u;
  INSERT INTO employees (organization_id, user_id, manager_id, employee_code, full_name, phone, department, job_title, join_date)
    VALUES (org, u, anita, 'TD005', 'Eshan Lama', '9800000005', 'Sales', 'Sales Executive', '2025-08-01') RETURNING id INTO eshan;

  -- attendance: November 2026, every day except Saturday, 09:00 to 16:00-18:00 with a 30 min lunch break
  INSERT INTO work_sessions (organization_id, employee_id, started_at, ended_at)
  SELECT org, e.id,
         (d::timestamp + interval '9 hours') AT TIME ZONE 'Asia/Kathmandu',
         (d::timestamp + (16 + (e.id % 3)) * interval '1 hour') AT TIME ZONE 'Asia/Kathmandu'
  FROM employees e
  CROSS JOIN generate_series('2026-11-01'::date, '2026-11-20'::date, interval '1 day') AS g(d)
  WHERE e.organization_id = org AND EXTRACT(DOW FROM d) <> 6;

  INSERT INTO session_breaks (organization_id, work_session_id, started_at, ended_at)
  SELECT org, s.id, s.started_at + interval '4 hours', s.started_at + interval '4 hours 30 minutes'
  FROM work_sessions s WHERE s.organization_id = org;

  -- tasks
  INSERT INTO tasks (organization_id, title, description, priority, due_date, created_by)
    VALUES (org, 'Prepare onboarding checklist', 'Checklist for new hires', 'high', '2026-11-10', anita) RETURNING id INTO t1;
  INSERT INTO tasks (organization_id, title, description, priority, due_date, created_by)
    VALUES (org, 'Build login page', 'Login screen for all three roles', 'high', '2026-11-15', bikash) RETURNING id INTO t2;
  INSERT INTO tasks (organization_id, title, description, priority, due_date, created_by)
    VALUES (org, 'Write API documentation', 'Document every endpoint', 'medium', '2026-11-30', bikash) RETURNING id INTO t3;
  INSERT INTO tasks (organization_id, title, description, priority, due_date, created_by)
    VALUES (org, 'Prepare client demo', 'Slides and sample data', 'medium', '2026-11-12', anita) RETURNING id INTO t4;

  INSERT INTO task_assignments (organization_id, task_id, employee_id, assigned_by, status) VALUES
    (org, t1, bikash,  anita,  'done'),
    (org, t2, chandra, bikash, 'done'),
    (org, t2, deepa,   bikash, 'in_progress'),
    (org, t3, chandra, bikash, 'todo'),
    (org, t3, deepa,   bikash, 'todo'),
    (org, t4, eshan,   anita,  'in_progress');

  -- leave
  INSERT INTO leave_types (organization_id, name, days_per_year, is_paid) VALUES (org, 'Annual', 15, TRUE) RETURNING id INTO lt_annual;
  INSERT INTO leave_types (organization_id, name, days_per_year, is_paid) VALUES (org, 'Sick', 10, TRUE) RETURNING id INTO lt_sick;

  INSERT INTO leave_balances (organization_id, employee_id, leave_type_id, year, allocated_days)
  SELECT org, e.id, lt.id, 2026, lt.days_per_year
  FROM employees e CROSS JOIN leave_types lt
  WHERE e.organization_id = org AND lt.organization_id = org;

  INSERT INTO leave_requests (organization_id, employee_id, leave_type_id, start_date, end_date, days, reason, status, reviewed_by, reviewed_at) VALUES
    (org, chandra, lt_annual, '2026-12-21', '2026-12-23', 3, 'Family trip',  'approved', bikash, '2026-11-18 10:00+05:45'),
    (org, deepa,   lt_sick,   '2026-11-23', '2026-11-23', 1, 'Fever',        'approved', bikash, '2026-11-22 18:00+05:45'),
    (org, eshan,   lt_annual, '2026-12-07', '2026-12-08', 2, 'Personal',     'rejected', anita,  '2026-11-19 09:30+05:45');
  INSERT INTO leave_requests (organization_id, employee_id, leave_type_id, start_date, end_date, days, reason) VALUES
    (org, deepa, lt_annual, '2026-12-28', '2026-12-31', 4, 'Year-end break');

  -- performance
  INSERT INTO review_cycles (organization_id, name, start_date, end_date, status)
    VALUES (org, '2026 Q3', '2026-07-01', '2026-09-30', 'closed') RETURNING id INTO q3;
  INSERT INTO review_cycles (organization_id, name, start_date, end_date, status)
    VALUES (org, '2026 Q4', '2026-10-01', '2026-12-31', 'open') RETURNING id INTO q4;

  INSERT INTO performance_reviews (organization_id, cycle_id, employee_id, reviewer_id, rating, summary, status, submitted_at) VALUES
    (org, q3, chandra, bikash, 4, 'Reliable and improving quickly.', 'submitted',    '2026-10-05 12:00+05:45'),
    (org, q3, deepa,   bikash, 5, 'Excellent attention to detail.',  'submitted',    '2026-10-05 12:10+05:45'),
    (org, q3, eshan,   anita,  3, 'Meets expectations.',             'submitted',    '2026-10-06 11:00+05:45'),
    (org, q3, bikash,  anita,  4, 'Strong team leadership.',         'acknowledged', '2026-10-06 11:30+05:45');
  INSERT INTO performance_reviews (organization_id, cycle_id, employee_id, reviewer_id)
    VALUES (org, q4, chandra, bikash);

  INSERT INTO feedback (organization_id, from_employee_id, to_employee_id, category, message) VALUES
    (org, bikash,  chandra, 'praise',       'Great job on the login page.'),
    (org, chandra, deepa,   'general',      'Thanks for the quick test report.'),
    (org, anita,   bikash,  'improvement',  'Please share task updates earlier in the week.');

  RAISE NOTICE 'Demo data loaded: 1 organization, 5 people.';
END
$$;
