import { loginUser, changePassword } from './auth.service.js';

export const updatePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body ?? {};

  if (!currentPassword || !newPassword) {
    return res.status(400).json({
      message: 'Current password and new password are required',
    });
  }

  if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
    return res.status(400).json({
      message: 'Passwords must be strings',
    });
  }

  try {
    const result = await changePassword(
      req.user.userId,
      req.user.organizationId,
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

    if (error.message === 'User not found') {
      return res.status(404).json({ message: error.message });
    }

    if (error.message === 'Account is inactive') {
      return res.status(403).json({ message: error.message });
    }

    console.error('Change Password Error:', error);
    return res.status(500).json({
      message: 'Internal server error',
    });
  }
};

export const login = async (req, res) => {
  const { email, password } = req.body ?? {};

  // Validate required fields
  if (!email || !password) {
    return res.status(400).json({
      message: 'Email and password are required',
    });
  }

  try {
    const result = await loginUser(email, password);

    return res.status(200).json(result);
  } catch (error) {
    console.error('Login Error:', error);

    if (error.message === 'Invalid email or password') {
      return res.status(401).json({
        message: 'Invalid email or password',
      });
    }

    if (error.message === 'Account is inactive') {
      return res.status(403).json({
        message: 'Your account is inactive',
      });
    }

    return res.status(500).json({
      message: 'Internal server error',
    });
  }
};
