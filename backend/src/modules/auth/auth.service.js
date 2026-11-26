import pool from '../../config/db.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

export const loginUser = async (email, password) => {
  // 1. Find user by email
  const result = await pool.query(
    `SELECT
        users.id,
        users.organization_id,
        users.email,
        users.password_hash,
        users.is_active,
        roles.name AS role
     FROM users
     JOIN roles ON users.role_id = roles.id
     WHERE users.email = $1`,
    [email]
  );

  const user = result.rows[0];

  // 2. Check if user exists
  if (!user) {
    throw new Error('Invalid email or password');
  }

  // 3. Check if account is active
  if (!user.is_active) {
    throw new Error('Account is inactive');
  }

  // 4. Compare submitted password with stored hash
  const isPasswordValid = await bcrypt.compare(password, user.password_hash);

  if (!isPasswordValid) {
    throw new Error('Invalid email or password');
  }

  // 5. Generate JWT
  const token = jwt.sign(
    {
      userId: user.id,
      organizationId: user.organization_id,
      role: user.role,
    },
    process.env.JWT_SECRET,
    { expiresIn: '1d' }
  );

  // 6. Return login result
  return {
    message: 'Login successful',
    token,
    user: {
      id: user.id,
      email: user.email,
      organizationId: user.organization_id,
      role: user.role,
    },
  };
};
