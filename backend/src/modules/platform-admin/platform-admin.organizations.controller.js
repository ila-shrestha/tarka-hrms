import { createOrganizationByPlatformAdmin } from './platform-admin.organizations.service.js';

export const createOrganization = async (req, res) => {
  const {
    name,
    email,
    adminEmail,
    adminPassword,
    adminFullName,
    adminEmployeeCode,
    leaveTypes = [],
  } = req.body ?? {};

  if (
    typeof name !== 'string' ||
    typeof email !== 'string' ||
    typeof adminEmail !== 'string' ||
    typeof adminFullName !== 'string' ||
    typeof adminPassword !== 'string' ||
    (adminEmployeeCode !== undefined &&
      adminEmployeeCode !== null &&
      typeof adminEmployeeCode !== 'string')
  ) {
    return res.status(400).json({ message: 'Invalid input types' });
  }

  if (
    !name.trim() ||
    !email.trim() ||
    !adminEmail.trim() ||
    !adminFullName.trim() ||
    !adminPassword
  ) {
    return res.status(400).json({ message: 'Required fields are missing' });
  }

  if (adminPassword.length < 8) {
    return res.status(400).json({
      message: 'Initial HR Admin password must be at least 8 characters',
    });
  }

  if (!Array.isArray(leaveTypes)) {
    return res.status(400).json({
      message: 'Leave types must be an array',
    });
  }

  for (const leaveType of leaveTypes) {
    if (
      !leaveType ||
      typeof leaveType.name !== 'string' ||
      !leaveType.name.trim() ||
      !Number.isInteger(leaveType.daysPerYear) ||
      leaveType.daysPerYear < 0 ||
      (leaveType.isPaid !== undefined && typeof leaveType.isPaid !== 'boolean')
    ) {
      return res.status(400).json({
        message:
          'Each leave type requires a name, non-negative whole daysPerYear, and optional boolean isPaid',
      });
    }
  }

  try {
    const result = await createOrganizationByPlatformAdmin(req.platformAdmin.id, {
      name,
      email,
      adminEmail,
      adminPassword,
      adminFullName,
      adminEmployeeCode,
      leaveTypes,
    });

    return res.status(201).json({
      message: 'Organization and initial HR Admin created successfully',
      ...result,
    });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({
        message: 'Organization or account email already exists',
      });
    }

    if (error.message === 'Platform Admin not found or inactive') {
      return res.status(403).json({ message: error.message });
    }

    console.error('Platform Admin Organization Creation Error:', error);
    return res.status(500).json({
      message: 'Internal server error',
    });
  }
};
