import { loginUser } from './auth.service.js';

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
