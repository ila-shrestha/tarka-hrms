import { loginPlatformAdmin, changePlatformAdminPassword } from './platform-admin.service.js';

export const login = async (req, res) => {
  const { email, password } = req.body ?? {};

  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    return res.status(400).json({
      message: 'Email and password are required',
    });
  }

  try {
    const result = await loginPlatformAdmin(email, password);
    return res.status(200).json(result);
  } catch (error) {
    if (error.message === 'Invalid email or password') {
      return res.status(401).json({ message: error.message });
    }

    console.error('Platform Admin Login Error:', error);
    return res.status(500).json({
      message: 'Internal server error',
    });
  }
};

export const getCurrentAdmin = (req, res) => {
  return res.status(200).json({
    admin: req.platformAdmin,
  });
};

export const updatePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body ?? {};

  if (
    typeof currentPassword !== 'string' ||
    typeof newPassword !== 'string' ||
    !currentPassword ||
    !newPassword
  ) {
    return res.status(400).json({
      message: 'Current password and new password are required',
    });
  }

  try {
    const result = await changePlatformAdminPassword(
      req.platformAdmin.id,
      currentPassword,
      newPassword
    );

    return res.status(200).json(result);
  } catch (error) {
    if (error.message === 'Current password is incorrect') {
      return res.status(401).json({ message: error.message });
    }

    if (error.message === 'New password must be different') {
      return res.status(400).json({ message: error.message });
    }

    if (error.message === 'Password must be at least 8 characters') {
      return res.status(400).json({ message: error.message });
    }

    if (error.message === 'Platform Admin not found') {
      return res.status(404).json({ message: error.message });
    }

    if (error.message === 'Account is inactive') {
      return res.status(403).json({ message: error.message });
    }

    console.error('Platform Admin Change Password Error:', error);
    return res.status(500).json({
      message: 'Internal server error',
    });
  }
};
