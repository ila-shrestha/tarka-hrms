import jwt from 'jsonwebtoken';
import pool from '../config/db.js';

export const authenticateToken = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        message: 'Access denied. No token provided.',
      });
    }

    const token = authHeader.split(' ')[1];

    if (!token) {
      return res.status(401).json({
        message: 'Access denied. No token provided.',
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    req.user = decoded;

    next();
  } catch (error) {
    return res.status(401).json({
      message: 'Invalid or expired token.',
    });
  }
};

export const requirePasswordChangeComplete = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT must_change_password
       FROM users
       WHERE id = $1
         AND organization_id = $2
         AND is_active = TRUE`,
      [req.user.userId, req.user.organizationId]
    );

    const user = result.rows[0];

    if (!user) {
      return res.status(403).json({
        message: 'Account not found or inactive',
      });
    }

    if (user.must_change_password) {
      return res.status(403).json({
        message: 'Please change your temporary password before continuing',
        mustChangePassword: true,
      });
    }

    next();
  } catch (error) {
    console.error('Password Check Error:', error);

    return res.status(500).json({
      message: 'Internal server error',
    });
  }
};
