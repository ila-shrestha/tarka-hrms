import jwt from 'jsonwebtoken';
import pool from '../config/db.js';

export const authenticatePlatformAdmin = async (req, res, next) => {
  const secret = process.env.PLATFORM_ADMIN_JWT_SECRET;

  if (!secret) {
    return res.status(500).json({
      message: 'Platform Admin authentication is not configured',
    });
  }

  try {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({
        message: 'Access denied. No token provided.',
      });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, secret);

    if (decoded.tokenType !== 'platform_admin' || !decoded.platformAdminId) {
      return res.status(401).json({
        message: 'Invalid Platform Admin token',
      });
    }

    const result = await pool.query(
      `SELECT id, full_name, email, must_change_password
       FROM platform_admins
       WHERE id = $1 AND is_active = TRUE`,
      [decoded.platformAdminId]
    );

    const admin = result.rows[0];

    if (!admin) {
      return res.status(403).json({
        message: 'Platform Admin account is inactive or unavailable',
      });
    }

    req.platformAdmin = {
      id: admin.id,
      fullName: admin.full_name,
      email: admin.email,
      mustChangePassword: admin.must_change_password,
    };

    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({
        message: 'Invalid or expired Platform Admin token',
      });
    }

    console.error('Platform Admin Authentication Error:', error);
    return res.status(500).json({
      message: 'Internal server error',
    });
  }
};
export const requirePlatformAdminPasswordChangeComplete = (req, res, next) => {
  if (req.platformAdmin?.mustChangePassword) {
    return res.status(403).json({
      message: 'Please change your temporary password before continuing',
      mustChangePassword: true,
    });
  }

  next();
};
