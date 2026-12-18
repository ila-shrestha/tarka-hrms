# Tarka HRMS — Manager Dashboard Enhancement

## What changed
- Reworked the manager navigation into compact shadcn/Radix Collapsible groups.
- Added manager profile backed by `GET /api/employees/me`.
- Connected the team directory to the existing manager-only `GET /api/employees/team` endpoint.
- Updated the dashboard task visualization to a donut chart based only on `GET /api/manager/dashboard`.
- Added dedicated route entries for the requested manager navigation destinations.
- Added responsive manager navigation and profile/chart styling using the existing teal/lime/white visual language.

## Backend contracts verified
- `GET /api/manager/dashboard`
- `GET /api/manager/team/attendance/live`
- `GET /api/manager/team/attendance`
- `GET /api/manager/team/leave`
- `GET /api/manager/team/leave-balances`
- `GET /api/manager/team/tasks`
- `GET /api/manager/team/:employeeId`
- `GET /api/employees/team`
- `GET /api/employees/me`

The manager endpoints are scoped to the authenticated manager's direct reports. `GET /api/employees/team` returns `{ employees }`.

## Backend gaps (not simulated in the UI)
The supplied backend has no team entity or manager-facing team CRUD endpoints. Team membership is currently modeled using `employees.manager_id`, and employee account creation/deactivation is HR-only. Therefore:
- Managers cannot create/delete named teams with the current API.
- Managers cannot add/remove team members from this UI because there is no manager-authorized membership mutation endpoint.
- Team settings, task assignment UI, accountability, team calendar, and weekly performance views are routed to explicit backend-support states rather than fake data.
- Manager own-workspace shortcuts route to existing employee workspace pages; verify those pages permit the manager role in your deployment before enabling them in production.

## Run
From `client/`, install dependencies with `npm install`, configure `NEXT_PUBLIC_API_URL`, then run `npm run dev`.
