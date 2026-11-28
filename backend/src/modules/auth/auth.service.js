import pool from '../../config/db.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { hashPassword } from '../../utils/password.js';

// LOGIN
export const loginUser = async (email, password) => {
  const result = await pool.query(
    `SELECT
        users.id,
        users.organization_id,
        users.email,
        users.password_hash,
        users.is_active,
        users.must_change_password,
        roles.name AS role
     FROM users
     JOIN roles ON users.role_id = roles.id
     WHERE LOWER(users.email) = LOWER($1)`,
    [email.trim().toLowerCase()]
  );

  const user = result.rows[0];

  if (!user) {
    throw new Error('Invalid email or password');
  }

  if (!user.is_active) {
    throw new Error('Account is inactive');
  }

  const isPasswordValid = await bcrypt.compare(password, user.password_hash);

  if (!isPasswordValid) {
    throw new Error('Invalid email or password');
  }

  const token = jwt.sign(
    {
      userId: user.id,
      organizationId: user.organization_id,
      role: user.role,
    },
    process.env.JWT_SECRET,
    { expiresIn: '1d' }
  );

  return {
    message: 'Login successful',
    token,
    user: {
      id: user.id,
      email: user.email,
      organizationId: user.organization_id,
      role: user.role,
      mustChangePassword: user.must_change_password,
    },
  };
};

// CHANGE PASSWORD
export const changePassword = async (userId, organizationId, currentPassword, newPassword) => {
  const result = await pool.query(
    `SELECT id, password_hash, is_active
     FROM users
     WHERE id = $1 AND organization_id = $2`,
    [userId, organizationId]
  );

  const user = result.rows[0];

  if (!user) throw new Error('User not found');
  if (!user.is_active) throw new Error('Account is inactive');

  const isPasswordValid = await bcrypt.compare(currentPassword, user.password_hash);

  if (!isPasswordValid) {
    throw new Error('Current password is incorrect');
  }

  const isSamePassword = await bcrypt.compare(newPassword, user.password_hash);

  if (isSamePassword) {
    throw new Error('New password must be different');
  }

  const newPasswordHash = await hashPassword(newPassword);

  await pool.query(
    `UPDATE users
     SET password_hash = $1,
         must_change_password = FALSE
     WHERE id = $2 AND organization_id = $3`,
    [newPasswordHash, userId, organizationId]
  );

  return {
    message: 'Password changed successfully',
    mustChangePassword: false,
  };
};
