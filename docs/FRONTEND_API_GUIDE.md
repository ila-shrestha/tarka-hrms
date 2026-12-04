# Frontend API Guide — HRMS

Beginner-friendly guide for connecting the frontend to the backend changes in:

- [PR #19 — HR Admin employee password reset](https://github.com/ila-shrestha/tarka-hrms/pull/19)
- [PR #20 — Staff self-service across modules](https://github.com/ila-shrestha/tarka-hrms/pull/20)

> These two pull requests are separate. The endpoints and permissions described below are available when the corresponding PR is merged into the backend branch used by your frontend.

## 1. Backend URL

For local development, the backend runs on port `5050`.

The API base URL is:

```text
http://localhost:5050/api
```

Use the base URL once in your frontend API client. Examples below use Axios and assume the client adds `/api` automatically.

## 2. What is a Bearer token?

After a successful login, the backend returns a JWT token. A JWT is proof that the user has logged in.

For protected API requests, send this HTTP header:

```http
Authorization: Bearer YOUR_JWT_TOKEN
```

Do not send the word `Bearer` as part of the token itself. The format is the word `Bearer`, one space, then the token.

## 3. Login and save the token

**Endpoint:** `POST /api/auth/login`

Request body:

```json
{
  "email": "employee@example.com",
  "password": "your-password"
}
```

Example using Axios:

```js
const response = await axios.post(
  'http://localhost:5050/api/auth/login',
  {
    email,
    password,
  }
);

const { token, user } = response.data;

// Example for a browser-only development setup:
localStorage.setItem('token', token);
localStorage.setItem('user', JSON.stringify(user));
```

The response includes `token` and `user`. The user object includes `id`, `email`, `organizationId`, `role`, and `mustChangePassword`.

### Important: first login or reset password

If `user.mustChangePassword` is `true`, send the user to the Change Password screen. Do not let them use the normal protected app screens until the password has been changed.

## 4. Create one Axios client for protected APIs

Create a reusable file such as `client/src/lib/api.js`:

```js
import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:5050/api',
});

// Add the token automatically to every request made with this client.
api.interceptors.request.use((config) => {
  // This example is for browser-side requests only.
  const token =
    typeof window !== 'undefined'
      ? localStorage.getItem('token')
      : null;

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export default api;
```

Now call protected endpoints using this client:

```js
import api from '@/lib/api';

const response = await api.get('/attendance/state');
console.log(response.data);
```

You do not need to add the Authorization header manually each time.

**Security note:** localStorage is a simple example for development. For production, discuss using Secure, HttpOnly cookies with the backend team. Never print tokens or temporary passwords to the console, commit them, or hardcode them in source files.

## 5. Change password

**Endpoint:** `POST /api/auth/change-password`

This endpoint requires a valid Bearer token. It is intentionally available to users who must change their temporary password.

Request body:

```json
{
  "currentPassword": "temporary-password",
  "newPassword": "my-new-password"
}
```

Example:

```js
const response = await api.post('/auth/change-password', {
  currentPassword,
  newPassword,
});

if (response.data.mustChangePassword === false) {
  // The user can now continue to the normal app.
}
```

The backend requires the new password to be at least 8 characters and different from the current password.

## 6. PR #19 — HR Admin resets an employee password

Only an HR Admin can reset an employee account in their own organization.

**Endpoint:** `POST /api/employees/:id/reset-password`

Replace `:id` with the employee's employee ID (not the user ID).

Request body: none.

Example:

```js
const response = await api.post(
  `/employees/${employeeId}/reset-password`
);

const temporaryPassword = response.data.temporaryPassword;

// Show this to the HR Admin once so they can securely share it
// with the employee. Do not log or store it in frontend code.
```

Successful response:

```json
{
  "message": "Employee password reset successfully",
  "temporaryPassword": "generated-temporary-password",
  "mustChangePassword": true
}
```

What the frontend should do:

1. Show a confirmation before sending the reset request.
2. After success, display the returned temporary password to the HR Admin.
3. Tell the HR Admin to share it with the employee through a secure channel.
4. Make clear that the employee must change it after logging in.
5. Do not display the temporary password again after leaving the result screen.

The backend generates a secure temporary password, stores only its password hash, and sets `must_change_password` to `true`. Managers cannot reset passwords. An employee from another organization, a manager account, or an account without an eligible employee record cannot be reset through this endpoint.

## 7. PR #20 — Staff self-service APIs

The following self-service endpoints are available to **HR Admin, Manager, and Employee** roles after the PR is merged.

### Attendance — all three roles

| Action | Method | Endpoint |
| --- | --- | --- |
| Get my current attendance state | GET | `/attendance/state` |
| Start work | POST | `/attendance/start` |
| Start a break | POST | `/attendance/break/start` |
| End a break | POST | `/attendance/break/end` |
| End work | POST | `/attendance/end` |
| View my attendance history | GET | `/attendance/history` |

Example:

```js
const response = await api.get('/attendance/state');
console.log(response.data);
```

The backend identifies the employee profile from the logged-in token. Do not send an employee ID to request another person's personal attendance.

### Leave — self-service for all three roles

| Action | Method | Endpoint |
| --- | --- | --- |
| List leave types | GET | `/leave/types` |
| View my leave balance | GET | `/leave/balance/me` |
| Submit my leave request | POST | `/leave/requests` |
| View my leave requests | GET | `/leave/requests/me` |
| Cancel my leave request | PATCH | `/leave/requests/:id/cancel` |

Example leave request:

```js
const response = await api.post('/leave/requests', {
  leaveTypeId: 1,
  startDate: '2026-12-15',
  endDate: '2026-12-15',
  days: 1,
  reason: 'Personal work',
});
```

Only cancel requests that the backend considers cancellable. The backend validates leave rules, ownership, and balance.

### Leave management — HR Admin and Manager only

| Action | Method | Endpoint |
| --- | --- | --- |
| View pending requests | GET | `/leave/requests/pending` |
| Review a request | PATCH | `/leave/requests/:id/review` |

Show review controls only to HR Admins and Managers. Use the request fields and allowed review values expected by the existing backend controller.

### Tasks — personal assignments for all three roles

| Action | Method | Endpoint |
| --- | --- | --- |
| View my assigned tasks | GET | `/tasks/mine` |
| Update my assignment status | PATCH | `/tasks/assignments/:assignmentId/status` |

Example status update:

```js
const response = await api.patch(
  `/tasks/assignments/${assignmentId}/status`,
  { status: 'in_progress' }
);
```

The assignment ID is the ID of the task assignment, not the task ID.

### Task management — HR Admin and Manager only

| Action | Method | Endpoint |
| --- | --- | --- |
| Create a task | POST | `/tasks` |
| View task progress | GET | `/tasks/progress` |
| View task assignees | GET | `/tasks/:taskId/assignees` |
| Edit a task | PATCH | `/tasks/:taskId` |
| Add task assignments | POST | `/tasks/:taskId/assignments` |
| View assignment status history | GET | `/tasks/assignments/:assignmentId/history` |

Managers may assign tasks to themselves or their direct reports only. The backend enforces this rule even if the frontend list is incorrect.

## 8. Role-based frontend display

Use the role returned by login to decide which controls to show. This is only for the user interface; the backend still checks every permission.

| Feature | HR Admin | Manager | Employee |
| --- | --- | --- | --- |
| Own attendance | Yes | Yes | Yes |
| Own leave and balance | Yes | Yes | Yes |
| Review leave requests | Yes | Yes | No |
| Own task assignments | Yes | Yes | Yes |
| Create/manage tasks | Yes | Yes | No |
| Reset employee password | Yes | No | No |

Example:

```js
const role = user.role;

const canReviewLeave = role === 'hr_admin' || role === 'manager';
const canManageTasks = role === 'hr_admin' || role === 'manager';
const canResetEmployeePassword = role === 'hr_admin';
```

Do not treat hidden buttons as security. A user can still call an API manually, so backend authorization must remain enabled.

## 9. Common API errors

| Status | Meaning | Frontend action |
| --- | --- | --- |
| 400 | Invalid or missing input | Show the backend message beside the form |
| 401 | Missing, invalid, or expired login token; or invalid credentials | Ask the user to log in again when appropriate |
| 403 | Logged-in user does not have permission, or must change password first | Show an access/required-action message |
| 404 | Requested record was not found or is outside the user's permitted organization scope | Show a not-found message |
| 409 | Request conflicts with the current record state | Explain the conflict and refresh the relevant data |
| 500 | Unexpected server error | Show a generic error and allow retry |

Example error handling:

```js
try {
  const response = await api.get('/attendance/state');
  setAttendance(response.data);
} catch (error) {
  const status = error.response?.status;
  const message =
    error.response?.data?.message || 'Something went wrong. Please try again.';

  if (status === 401) {
    // Clear an expired/invalid session and send the user to login.
  } else if (status === 403) {
    // Show the permission or password-change message.
  } else {
    // Show message to the user.
  }
}
```

## 10. Frontend checklist

- [ ] Login stores the returned token and user information.
- [ ] Protected requests include `Authorization: Bearer <token>`.
- [ ] Users with `mustChangePassword: true` are sent to the password-change screen.
- [ ] HR Admin can reset an eligible employee password and see the temporary password once.
- [ ] All three roles can use their own attendance, leave, and task self-service screens.
- [ ] Only HR Admins and Managers see leave review and task management controls.
- [ ] Only HR Admin sees the employee password reset control.
- [ ] Manager task assignee choices include only themselves and direct reports.
- [ ] The UI handles 400, 401, 403, 404, 409, and 500 responses.
- [ ] The frontend never relies on role-based button hiding as its only security check.
