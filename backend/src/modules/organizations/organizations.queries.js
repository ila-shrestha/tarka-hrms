import { one, pool } from '../../utils/query.js';
import { withTransaction } from '../../utils/transaction.js';
import { createLeaveType } from '../leave/leave.queries.js';
import { createEmployeeWithUser } from '../employees/employees.queries.js';

// Register a new company: the organization, its first Org Admin (login + employee profile)
// and its leave types, all in one step.
export function registerOrganization({
  name,
  email,
  adminEmail,
  adminPassword,
  adminFullName,
  adminEmployeeCode = 'ADM001',
  leaveTypes = [],
}) {
  return withTransaction(async (client) => {
    const organization = await one(
      `INSERT INTO organizations (name, email) VALUES ($1, $2) RETURNING *`,
      [name, String(email).trim().toLowerCase()],
      client
    );
    // Create default productive-time settings for the new organization.
    await one(
      `INSERT INTO organization_productive_time_settings (organization_id)
           VALUES ($1)
           ON CONFLICT (organization_id) DO NOTHING
           RETURNING organization_id`,
      [organization.id],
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
