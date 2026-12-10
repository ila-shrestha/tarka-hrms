import jwt from 'jsonwebtoken';
import pool from '../../config/db.js';
import { comparePassword, hashPassword } from '../../utils/password.js';

export const loginPlatformAdmin = async (email, password) => {
  const result = await pool.query(
    `SELECT id, full_name, email, password_hash,
            is_active, must_change_password
     FROM platform_admins
     WHERE LOWER(email) = LOWER($1)`,
    [email.trim().toLowerCase()]
  );

  const admin = result.rows[0];

  if (!admin || !admin.is_active) {
    throw new Error('Invalid email or password');
  }

  const validPassword = await comparePassword(password, admin.password_hash);

  if (!validPassword) {
    throw new Error('Invalid email or password');
  }

  const secret = process.env.PLATFORM_ADMIN_JWT_SECRET;

  if (!secret) {
    throw new Error('Platform Admin JWT secret is not configured');
  }

  const token = jwt.sign(
    {
      platformAdminId: admin.id,
      tokenType: 'platform_admin',
    },
    secret,
    { expiresIn: '1d' }
  );

  return {
    message: 'Platform Admin login successful',
    token,
    admin: {
      id: admin.id,
      fullName: admin.full_name,
      email: admin.email,
      mustChangePassword: admin.must_change_password,
    },
  };
};

export const changePlatformAdminPassword = async (
  platformAdminId,
  currentPassword,
  newPassword
) => {
  const result = await pool.query(
    `SELECT id, password_hash, is_active
       FROM platform_admins
       WHERE id = $1`,
    [platformAdminId]
  );

  const admin = result.rows[0];

  if (!admin) throw new Error('Platform Admin not found');
  if (!admin.is_active) throw new Error('Account is inactive');

  const validPassword = await comparePassword(currentPassword, admin.password_hash);

  if (!validPassword) {
    throw new Error('Current password is incorrect');
  }

  const samePassword = await comparePassword(newPassword, admin.password_hash);

  if (samePassword) {
    throw new Error('New password must be different');
  }

  const passwordHash = await hashPassword(newPassword);

  await pool.query(
    `UPDATE platform_admins
       SET password_hash = $1,
           must_change_password = FALSE
       WHERE id = $2 AND is_active = TRUE`,
    [passwordHash, platformAdminId]
  );

  return {
    message: 'Password changed successfully',
    mustChangePassword: false,
  };
};
