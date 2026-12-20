# Database (Developer 1)

PostgreSQL database for the HRMS. Everything here builds the whole database from nothing.

## Files

| File                                    | What it is                                                                                                                                     |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `schema.sql`                            | **The one file that builds all tables, views and triggers.** Safe to run again. Each day added a section at the bottom.                        |
| `seed.sql`                              | Fictional demo company with 5 people. **Development only.** Safe to run again.                                                                 |
| `day1_checks.sql` ... `day5_checks.sql` | Tests that try to break the rules. Every line must say PASS. They leave no data behind. `day5_checks.sql` covers the fixes after Ila's review. |
| `DATA_DICTIONARY.md`                    | Every table and view, column by column.                                                                                                        |
| `../tests/db-queries.test.js`           | Tests for the Node query functions in `src/modules/*/*.queries.js`.                                                                            |

## Build a database from scratch (pgAdmin)

1. Right-click **Databases**, then **Create**, then **Database**. Name it `tarka_hrms`.
2. Right-click `tarka_hrms`, then **Query Tool**. Click the folder icon, open `schema.sql`, press **F5**.
3. Optional: open and run `seed.sql` for demo data.
4. Run the check files one at a time. In the **Messages** tab you should see only `PASS` lines:
   `day1_checks.sql` 12, `day2_checks.sql` 14, `day3_checks.sql` 34, `day4_checks.sql` 33, `day5_checks.sql` 23.

## Demo accounts (after `seed.sql`)

All use the password `Password@123`.

| Email                  | Role     |
| ---------------------- | -------- |
| anita@tarkademo.test   | hr_admin |
| bikash@tarkademo.test  | manager  |
| chandra@tarkademo.test | employee |
| deepa@tarkademo.test   | employee |
| eshan@tarkademo.test   | employee |

## Test the Node query functions

The tests create their own temporary companies and delete them when finished, so they are safe on your normal database.

```powershell
cd backend
node --test
```

All 14 tests should pass. The query functions need `bcryptjs`, `pg` and `dotenv`. If `bcryptjs` is missing from `package.json`, run `npm install bcryptjs` (or `npm install bcryptjs --no-save` to try it without changing `package.json`).

## Rules every API must follow

1. **Always filter by `organization_id`.** Take it from the logged-in user's token, never from the request body. All query functions already require `orgId` as their first argument.
2. **Hash passwords** with `hashPassword` from `src/utils/password.js`. Never store a plain password.
3. **Turn database errors into clear answers** with `mapDbError` from `src/utils/dbErrors.js`:

```js
catch (error) {
  const mapped = mapDbError(error);
  if (mapped) return res.status(mapped.status).json({ message: mapped.message });
  return res.status(500).json({ message: 'Internal server error' });
}
```

4. Use `withTransaction` when several changes must be saved together or not at all.

## Rules the database enforces by itself

Even a bug in an API can not break these:

- Everything stays inside one organization: a user, employee, manager, task, leave request or review can never link to another organization's records.
- One open work session per employee, and one open break per session.
- No leave request overlaps another pending or approved request of the same employee.
- Approving leave updates the balance, cancelling gives it back, and approving more days than remain fails.
- Nobody approves their own leave, reviews themselves or sends feedback to themselves.
- Task completion time and status history are written automatically.
- Ending a work session closes any open break at the same moment, and a break must sit inside its session.
- A leave request stays inside one calendar year. A leave that crosses New Year is sent as two requests.
- An approved leave request can not be deleted. Cancel it, which gives the days back.
- A manager must have a login with the `manager`, `hr_admin` or `org_admin` role.
- One email is one account across the whole system, ignoring capital letters.

## What the API still has to decide

- Who may call what (hr_admin, manager or employee). The database does not know who is logged in.
- That a user only acts on their **own** employee record (use `getEmployeeByUserId`).
- Whether a manager may only review their own direct reports (`listDirectReports`, `listPendingLeaveRequests({ managerId })`).
- How many leave days a date range is worth. `leave_requests.days` is given by the API.
- Leave years are calendar years (January to December). If an organization uses a different leave year, `leave_balances.year` and the one-year rule must change together.
- Role changes: the manager rule is checked when a manager is assigned. Demoting a manager later does not remove their team, so the API should check that.
- Reports use the database time zone to decide which month a session belongs to.
