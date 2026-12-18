import { one, pool } from '../../utils/query.js';
import { withTransaction } from '../../utils/transaction.js';
import { createLeaveType } from '../leave/leave.queries.js';
import { createEmployeeWithUser } from '../employees/employees.queries.js';

// Register a new company: the organization, its first Org Admin (login + employee profile)
// and its leave types, all in one step.
export function registerOrganization({
  name, email, adminEmail, adminPassword, adminFullName,
  adminEmployeeCode = 'ADM001', leaveTypes = [],
}) {
  return withTransaction(async (client) => {
    const organization = await one(
      `INSERT INTO organizations (name, email) VALUES ($1, $2) RETURNING *`,
      [name, String(email).trim().toLowerCase()],
      client
    );
    for (const leaveType of leaveTypes) {
      await createLeaveType(organization.id, leaveType, client);
    }
    const admin = await createEmployeeWithUser(
      organization.id,
      {
        email: adminEmail,
        password: adminPassword,
        roleName: 'org_admin',
        employeeCode: adminEmployeeCode,
        fullName: adminFullName,
      },
      client
    );
    return { organization, admin };
  });
}

export function getOrganization(orgId, db = pool) {
  return one(`SELECT * FROM organizations WHERE id = $1`, [orgId], db);
}
