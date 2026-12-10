# Data Dictionary

Generated from the real database built by `schema.sql`. Tables first, then views. Every organization-owned table has `organization_id`, except platform-level tables such as `platform_admins` and shared reference tables such as `roles` and `organizations`. **Every company-data query must filter by `organization_id`.**

Legend: **PK** primary key, **FK** foreign key (points to `table.column`), **required** means the value can not be empty.

## Contents

- [platform_admins](#platform_admins)
- [organizations](#organizations)
- [roles](#roles)
- [users](#users)
- [employees](#employees)
- [work_sessions](#work-sessions)
- [session_breaks](#session-breaks)
- [work_session_hours](#work-session-hours) (view)
- [tasks](#tasks)
- [task_assignments](#task-assignments)
- [task_status_history](#task-status-history)
- [task_progress](#task-progress) (view)
- [leave_types](#leave-types)
- [leave_balances](#leave-balances)
- [leave_requests](#leave-requests)
- [review_cycles](#review-cycles)
- [performance_reviews](#performance-reviews)
- [feedback](#feedback)
- [report_headcount_by_department](#report-headcount-by-department) (view)
- [report_monthly_hours](#report-monthly-hours) (view)
- [report_leave_usage](#report-leave-usage) (view)
- [report_task_completion](#report-task-completion) (view)
- [report_task_completion_org](#report-task-completion-org) (view)
- [employee_performance_summary](#employee-performance-summary) (view)
- [report_rating_by_department](#report-rating-by-department) (view)

## platform_admins

Independent Team Tarka administrators. These accounts manage platform-level operations and are separate from company users.

| Column | Type | Required | Key / links | Default |
|---|---|---|---|---|
| `id` | integer | yes | PK | auto number |
| `full_name` | varchar(100) | yes |  |  |
| `email` | varchar(150) | yes | Unique, case-insensitive |  |
| `password_hash` | text | yes |  |  |
| `is_active` | boolean | yes |  | true |
| `must_change_password` | boolean | yes |  | true |
| `created_at` | timestamptz | yes |  | now() |

## organizations

One row per company using the system. Organization-owned tables reference it through `organization_id`. Platform-level tables are independent.

| Column | Type | Required | Key / links | Default |
|---|---|---|---|---|
| `id` | integer | yes | PK | auto number |
| `name` | varchar(150) | yes |  |  |
| `email` | varchar(150) | yes |  |  |
| `status` | varchar(20) | yes | CHECK: active or suspended | active |
| `created_by_platform_admin_id` | integer | no | FK → platform_admins.id | null |
| `created_at` | timestamptz | yes |  | now() |

## roles

The three fixed system roles: hr_admin, manager, employee. Shared by all organizations.

| Column | Type | Required | Key / links | Default |
|---|---|---|---|---|
| `id` | integer | yes | PK | auto number |
| `name` | varchar(30) | yes |  |  |

## users

Login accounts: email, hashed password, role. One user belongs to one organization.

| Column | Type | Required | Key / links | Default |
|---|---|---|---|---|
| `id` | integer | yes | PK | auto number |
| `organization_id` | integer | yes | FK → organizations.id |  |
| `role_id` | integer | yes | FK → roles.id |  |
| `email` | varchar(150) | yes |  |  |
| `password_hash` | text | yes |  |  |
| `is_active` | boolean | yes |  | true |
| `must_change_password` | boolean | yes |  | true |
| `created_at` | timestamptz | yes |  | now() |

**Rules the database enforces**

- `email` is unique across the whole system, ignoring capital letters. One email means one account, because login finds a user by email alone.
- `organization_id` + `id` is unique so employees can prove they share the user's organization.

## employees

HR records: name, department, job title, manager. Optionally linked to a user (login).

| Column | Type | Required | Key / links | Default |
|---|---|---|---|---|
| `id` | integer | yes | PK | auto number |
| `organization_id` | integer | yes | FK → organizations.id |  |
| `user_id` | integer |  | FK → users.id |  |
| `manager_id` | integer |  | FK → employees.id |  |
| `employee_code` | varchar(30) | yes |  |  |
| `full_name` | varchar(100) | yes |  |  |
| `phone` | varchar(30) |  |  |  |
| `department` | varchar(100) |  |  |  |
| `job_title` | varchar(100) |  |  |  |
| `join_date` | date |  |  |  |
| `status` | varchar(20) | yes |  | 'active' |
| `created_at` | timestamptz | yes |  | now() |

**Rules the database enforces**

- `employee_code` is unique inside one organization (two companies may both have `E001`).
- The linked user must belong to the same organization (composite foreign key).
- The manager must be an employee of the same organization **with a login whose role is `manager` or `hr_admin`**, and nobody can be their own manager.
- `status` is `active`, `on_leave` or `inactive`.
- One user can have only one employee profile.

## work_sessions

One row per working period. ended_at is empty while the employee is still working.

| Column | Type | Required | Key / links | Default |
|---|---|---|---|---|
| `id` | integer | yes | PK | auto number |
| `organization_id` | integer | yes | FK → organizations.id |  |
| `employee_id` | integer | yes | FK → employees.id |  |
| `started_at` | timestamptz | yes |  | now() |
| `ended_at` | timestamptz |  |  |  |
| `created_at` | timestamptz | yes |  | now() |

**Rules the database enforces**

- An employee can have only ONE open session (partial unique index `one_open_session_per_employee`).
- `ended_at` can not be before `started_at`.
- Ending a session closes any open break at the same moment (trigger).

## session_breaks

Pauses inside a work session. ended_at is empty while the break is running.

| Column | Type | Required | Key / links | Default |
|---|---|---|---|---|
| `id` | integer | yes | PK | auto number |
| `organization_id` | integer | yes | FK → organizations.id |  |
| `work_session_id` | integer | yes | FK → work_sessions.id |  |
| `started_at` | timestamptz | yes |  | now() |
| `ended_at` | timestamptz |  |  |  |
| `created_at` | timestamptz | yes |  | now() |

**Rules the database enforces**

- A session can have only ONE open break (`one_open_break_per_session`).
- `ended_at` can not be before `started_at`.
- A break must sit inside its work session: an open break only while the session is open, and it can not start before or end after the session.

## work_session_hours

VIEW. Hours worked per session = session length minus breaks. Open sessions count up to now.

| Column | Type | Required | Key / links | Default |
|---|---|---|---|---|
| `work_session_id` | integer |  |  |  |
| `organization_id` | integer |  |  |  |
| `employee_id` | integer |  |  |  |
| `started_at` | timestamptz |  |  |  |
| `ended_at` | timestamptz |  |  |  |
| `is_open` | boolean |  |  |  |
| `break_hours` | numeric |  |  |  |
| `worked_hours` | numeric |  |  |  |

## tasks

What needs to be done. Who does it is stored in task_assignments.

| Column | Type | Required | Key / links | Default |
|---|---|---|---|---|
| `id` | integer | yes | PK | auto number |
| `organization_id` | integer | yes | FK → organizations.id |  |
| `title` | varchar(200) | yes |  |  |
| `description` | text |  |  |  |
| `priority` | varchar(10) | yes |  | 'medium' |
| `due_date` | date |  |  |  |
| `created_by` | integer | yes | FK → employees.id |  |
| `created_at` | timestamptz | yes |  | now() |

**Rules the database enforces**

- `priority` is `low`, `medium` or `high`.

## task_assignments

One row per (task, person). Each person has their own status and completion time.

| Column | Type | Required | Key / links | Default |
|---|---|---|---|---|
| `id` | integer | yes | PK | auto number |
| `organization_id` | integer | yes | FK → organizations.id |  |
| `task_id` | integer | yes | FK → tasks.id |  |
| `employee_id` | integer | yes | FK → employees.id |  |
| `assigned_by` | integer | yes | FK → employees.id |  |
| `status` | varchar(20) | yes |  | 'todo' |
| `assigned_at` | timestamptz | yes |  | now() |
| `completed_at` | timestamptz |  |  |  |

**Rules the database enforces**

- The same person can not be assigned the same task twice.
- `status` is `todo`, `in_progress` or `done`.
- `completed_at` is set and cleared automatically by a trigger.
- Every status change is logged in `task_status_history` by a trigger.

## task_status_history

Every status change of an assignment. Written automatically by a trigger.

| Column | Type | Required | Key / links | Default |
|---|---|---|---|---|
| `id` | integer | yes | PK | auto number |
| `organization_id` | integer | yes | FK → organizations.id |  |
| `assignment_id` | integer | yes | FK → task_assignments.id |  |
| `old_status` | varchar(20) |  |  |  |
| `new_status` | varchar(20) | yes |  |  |
| `changed_at` | timestamptz | yes |  | now() |

## task_progress

VIEW. Per task: assignees, how many are done, percent done, overdue or not.

| Column | Type | Required | Key / links | Default |
|---|---|---|---|---|
| `task_id` | integer |  |  |  |
| `organization_id` | integer |  |  |  |
| `title` | varchar(200) |  |  |  |
| `due_date` | date |  |  |  |
| `total_assignees` | bigint |  |  |  |
| `done_count` | bigint |  |  |  |
| `percent_done` | numeric |  |  |  |
| `is_overdue` | boolean |  |  |  |

## leave_types

Leave kinds each organization defines (Annual, Sick, ...) with days per year.

| Column | Type | Required | Key / links | Default |
|---|---|---|---|---|
| `id` | integer | yes | PK | auto number |
| `organization_id` | integer | yes | FK → organizations.id |  |
| `name` | varchar(50) | yes |  |  |
| `days_per_year` | numeric(5,1) | yes |  |  |
| `is_paid` | boolean | yes |  | true |
| `created_at` | timestamptz | yes |  | now() |

**Rules the database enforces**

- Name is unique inside one organization.

## leave_balances

Days allocated, used and remaining per employee, leave type and year.

| Column | Type | Required | Key / links | Default |
|---|---|---|---|---|
| `id` | integer | yes | PK | auto number |
| `organization_id` | integer | yes | FK → organizations.id |  |
| `employee_id` | integer | yes | FK → employees.id |  |
| `leave_type_id` | integer | yes | FK → leave_types.id |  |
| `year` | integer | yes |  |  |
| `allocated_days` | numeric(5,1) | yes |  |  |
| `used_days` | numeric(5,1) | yes |  | 0 |
| `remaining_days` | numeric(5,1) |  |  | = (allocated_days - used_days) |

**Rules the database enforces**

- One row per employee, leave type and year.
- `used_days` can never exceed `allocated_days`.
- `remaining_days` is calculated by the database.

## leave_requests

An employee's request for leave, and the reviewer's decision.

| Column | Type | Required | Key / links | Default |
|---|---|---|---|---|
| `id` | integer | yes | PK | auto number |
| `organization_id` | integer | yes | FK → organizations.id |  |
| `employee_id` | integer | yes | FK → employees.id |  |
| `leave_type_id` | integer | yes | FK → leave_types.id |  |
| `start_date` | date | yes |  |  |
| `end_date` | date | yes |  |  |
| `days` | numeric(4,1) | yes |  |  |
| `reason` | text |  |  |  |
| `status` | varchar(20) | yes |  | 'pending' |
| `reviewed_by` | integer |  | FK → employees.id |  |
| `reviewed_at` | timestamptz |  |  |  |
| `review_note` | text |  |  |  |
| `created_at` | timestamptz | yes |  | now() |

**Rules the database enforces**

- `end_date` can not be before `start_date`.
- A request must stay inside one calendar year (`leave_requests_single_year`). Send one request for each year.
- Nobody can approve or reject their own request.
- Approved or rejected requests must record a reviewer and time.
- An employee can not have two pending or approved requests with overlapping dates.
- Approving updates `leave_balances.used_days`; cancelling an approved request gives the days back (trigger).
- Approving more days than remain fails.
- An approved request can not be deleted. Cancel it instead so the days are given back (trigger).

## review_cycles

A performance review period such as '2026 Q4'.

| Column | Type | Required | Key / links | Default |
|---|---|---|---|---|
| `id` | integer | yes | PK | auto number |
| `organization_id` | integer | yes | FK → organizations.id |  |
| `name` | varchar(100) | yes |  |  |
| `start_date` | date | yes |  |  |
| `end_date` | date | yes |  |  |
| `status` | varchar(10) | yes |  | 'open' |
| `created_at` | timestamptz | yes |  | now() |

**Rules the database enforces**

- Name is unique inside one organization.
- `end_date` can not be before `start_date`.

## performance_reviews

One review per employee per cycle, with a rating from 1 to 5.

| Column | Type | Required | Key / links | Default |
|---|---|---|---|---|
| `id` | integer | yes | PK | auto number |
| `organization_id` | integer | yes | FK → organizations.id |  |
| `cycle_id` | integer | yes | FK → review_cycles.id |  |
| `employee_id` | integer | yes | FK → employees.id |  |
| `reviewer_id` | integer | yes | FK → employees.id |  |
| `rating` | smallint |  |  |  |
| `summary` | text |  |  |  |
| `status` | varchar(20) | yes |  | 'draft' |
| `submitted_at` | timestamptz |  |  |  |
| `created_at` | timestamptz | yes |  | now() |

**Rules the database enforces**

- One review per employee per cycle.
- Nobody reviews themselves.
- `rating` is 1 to 5. A submitted or acknowledged review must have a rating and a submitted time.

## feedback

Short notes one employee gives another at any time.

| Column | Type | Required | Key / links | Default |
|---|---|---|---|---|
| `id` | integer | yes | PK | auto number |
| `organization_id` | integer | yes | FK → organizations.id |  |
| `from_employee_id` | integer | yes | FK → employees.id |  |
| `to_employee_id` | integer | yes | FK → employees.id |  |
| `category` | varchar(20) | yes |  | 'general' |
| `message` | text | yes |  |  |
| `created_at` | timestamptz | yes |  | now() |

**Rules the database enforces**

- Nobody can send feedback to themselves.
- `message` can not be blank.
- `category` is `praise`, `improvement` or `general`.

## report_headcount_by_department

VIEW (report). Employees per department, total and active.

| Column | Type | Required | Key / links | Default |
|---|---|---|---|---|
| `organization_id` | integer |  |  |  |
| `department` | varchar() |  |  |  |
| `total_employees` | bigint |  |  |  |
| `active_employees` | bigint |  |  |  |

## report_monthly_hours

VIEW (report). Hours worked and break hours per employee per month. Finished sessions only.

| Column | Type | Required | Key / links | Default |
|---|---|---|---|---|
| `organization_id` | integer |  |  |  |
| `employee_id` | integer |  |  |  |
| `full_name` | varchar(100) |  |  |  |
| `month` | date |  |  |  |
| `sessions` | bigint |  |  |  |
| `worked_hours` | numeric |  |  |  |
| `break_hours` | numeric |  |  |  |

## report_leave_usage

VIEW (report). Allocated, used, remaining and pending leave days per employee and type.

| Column | Type | Required | Key / links | Default |
|---|---|---|---|---|
| `organization_id` | integer |  |  |  |
| `employee_id` | integer |  |  |  |
| `full_name` | varchar(100) |  |  |  |
| `leave_type` | varchar(50) |  |  |  |
| `year` | integer |  |  |  |
| `allocated_days` | numeric(5,1) |  |  |  |
| `used_days` | numeric(5,1) |  |  |  |
| `remaining_days` | numeric(5,1) |  |  |  |
| `pending_days` | numeric |  |  |  |

## report_task_completion

VIEW (report). Task counts and completion rate per employee.

| Column | Type | Required | Key / links | Default |
|---|---|---|---|---|
| `organization_id` | integer |  |  |  |
| `employee_id` | integer |  |  |  |
| `full_name` | varchar(100) |  |  |  |
| `total_tasks` | bigint |  |  |  |
| `done_tasks` | bigint |  |  |  |
| `in_progress_tasks` | bigint |  |  |  |
| `todo_tasks` | bigint |  |  |  |
| `completion_rate` | numeric |  |  |  |

## report_task_completion_org

VIEW (report). Task completion rate for a whole organization.

| Column | Type | Required | Key / links | Default |
|---|---|---|---|---|
| `organization_id` | integer |  |  |  |
| `total_tasks` | bigint |  |  |  |
| `done_tasks` | bigint |  |  |  |
| `completion_rate` | numeric |  |  |  |

## employee_performance_summary

VIEW (report). Average rating per employee from submitted reviews.

| Column | Type | Required | Key / links | Default |
|---|---|---|---|---|
| `organization_id` | integer |  |  |  |
| `employee_id` | integer |  |  |  |
| `full_name` | varchar(100) |  |  |  |
| `department` | varchar(100) |  |  |  |
| `reviews_count` | bigint |  |  |  |
| `average_rating` | numeric |  |  |  |

## report_rating_by_department

VIEW (report). Average rating per department per review cycle.

| Column | Type | Required | Key / links | Default |
|---|---|---|---|---|
| `organization_id` | integer |  |  |  |
| `cycle_id` | integer |  |  |  |
| `cycle_name` | varchar(100) |  |  |  |
| `department` | varchar() |  |  |  |
| `review_count` | bigint |  |  |  |
| `average_rating` | numeric |  |  |  |
