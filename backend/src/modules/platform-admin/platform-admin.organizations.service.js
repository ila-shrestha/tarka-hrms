import { withTransaction } from '../../utils/transaction.js';
import { createLeaveType } from '../leave/leave.queries.js';
import { createEmployeeWithUser } from '../employees/employees.queries.js';
import { one } from '../../utils/query.js';

export const createOrganizationByPlatformAdmin = async (
  platformAdminId,
  {
    name,
    email,
    adminEmail,
    adminPassword,
    adminFullName,
    adminEmployeeCode = 'ADM001',
    leaveTypes = [],
  }
) => {
  return withTransaction(async (client) => {
    // Confirm the Platform Admin is active.
    const platformAdmin = await one(
      `SELECT id FROM platform_admins
       WHERE id = $1 AND is_active = TRUE`,
      [platformAdminId],
      client
    );

    if (!platformAdmin) {
      throw new Error('Platform Admin not found or inactive');
    }

    // Create the organization and record its creator.
    const organization = await one(
      `INSERT INTO organizations
         (name, email, created_by_platform_admin_id)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [name.trim(), email.trim().toLowerCase(), platformAdminId],
      client
    );

    // Add organization-specific leave types.
    for (const leaveType of leaveTypes) {
      await createLeaveType(organization.id, leaveType, client);
    }

    // Create the initial HR Admin and employee profile.
    const admin = await createEmployeeWithUser(
      organization.id,
      {
        email: adminEmail,
        password: adminPassword,
        roleName: 'hr_admin',
        employeeCode: adminEmployeeCode,
        fullName: adminFullName,
      },
      client
    );

    return { organization, admin };
  });
};
