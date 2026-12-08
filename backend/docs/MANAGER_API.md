# Manager APIs

Base: `/api/manager` · Auth: `Authorization: Bearer <jwt>` · Role: **manager only**
Every response is limited to the logged-in manager's **direct reports** (`employees.manager_id`).
Asking for anyone outside the team returns **404 "Team member not found"** (same as a missing ID).
Errors use `{ message }`. Dates are `YYYY-MM-DD`.

## Creating a manager (HR Admin)
`POST /api/employees/managers` — same body as `POST /api/employees` (`email, password, employeeCode, fullName, ...`).
The role is fixed by the route; do **not** send a role. Response: `{ message, employee, mustChangePassword: true }`.
To give a manager a team, set `managerId` on an employee (create or `PATCH /api/employees/:id`).

## New endpoints
| Method | Path | Returns |
|---|---|---|
| GET | `/dashboard` | `{ dashboard: { manager, team{total,active,onLeave,inactive}, attendanceToday{working,onBreak,notStarted}, leave{pendingRequests,onLeaveToday}, tasks{todo,inProgress,done,overdue}, unreadNotifications } }` |
| GET | `/team/attendance/live?date=` | `{ date, summary{working,onBreak,notStarted}, members[] }` — each member: `state` (`idle`/`working`/`on_break`), `sessionStartedAt`, `breakStartedAt`, `workedHours`, `breakHours` for that date. Inactive employees excluded. |
| GET | `/team/attendance?from=&to=&employeeId=&limit=` | `{ count, sessions[] }` team work sessions (`to` inclusive, `limit` 1–500, default 100) |
| GET | `/team/:employeeId/attendance?from=&to=&limit=` | `{ count, sessions[] }` for one report |
| GET | `/team/leave?status=&employeeId=&from=&to=` | `{ count, requests[] }` all statuses; `from/to` returns requests overlapping the range (team leave calendar) |
| GET | `/team/leave-balances?year=` | `{ year, balances[] }` allocated / used / remaining / pending per person and leave type |
| GET | `/team/tasks?status=&employeeId=&overdue=` | `{ count, tasks[] }` one row per person per task, with `isOverdue` |
| GET | `/team/:employeeId` | `{ employee, attendance, tasks, leaveBalances, recentLeaveRequests }` |

## Existing endpoints a manager also uses
| Feature | Endpoint |
|---|---|
| Login / change password | `POST /api/auth/login`, `POST /api/auth/change-password` |
| Direct reports list | `GET /api/employees/team` |
| Assign tasks | `POST /api/tasks` (`employeeIds`), `POST /api/tasks/:taskId/assignments` |
| Edit task / assignees / progress | `PATCH /api/tasks/:taskId`, `GET /api/tasks/:taskId/assignees`, `GET /api/tasks/progress` |
| Review leave | `GET /api/leave/requests/pending`, `PATCH /api/leave/requests/:id/review` |
| Own attendance / leave | `/api/attendance/*`, `/api/leave/*` |
| Reviews & feedback | `/api/performance/*` |
| Team reports | `/api/reports/hours`, `/leaves`, `/tasks`, `/performance` |
| Notifications | `/api/notifications/*` |
