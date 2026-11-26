import express from 'express';
import cors from 'cors';
import pool from './config/db.js';
import authRoutes from './modules/auth/auth.routes.js';
import { authenticateToken } from './middlewares/auth.middleware.js';

const app = express();

app.use(cors());
app.use(express.json());

// Authentication routes
app.use('/api/auth', authRoutes);

// Home route
app.get('/', (req, res) => {
  res.json({ message: 'Tarka HRMS is running' });
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK' });
});

// Database health check
app.get('/api/health/db', async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW() AS database_time');

    res.json({
      status: 'CONNECTED',
      databaseTime: result.rows[0].database_time,
    });
  } catch (error) {
    console.error('Database Error:', error);

    res.status(500).json({
      status: 'Database Connection Failed',
      error: error.message,
    });
  }
});

// Protected test route
app.get('/api/protected', authenticateToken, (req, res) => {
  res.status(200).json({
    message: 'You have accessed a protected route!',
    user: req.user,
  });
});

export default app;
