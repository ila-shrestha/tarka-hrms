import express from 'express';
import cors from 'cors';
import pool from './config/db.js';
import authRoutes from './modules/auth/auth.routes.js';
import employeeRoutes from './modules/employees/employees.routes.js';
import attendanceRoutes from './modules/attendance/attendance.routes.js';
import leaveRoutes from './modules/leave/leave.routes.js';

const app = express();

app.use(cors());
app.use(express.json());

// Authentication routes
app.use('/api/auth', authRoutes);

// Employee routes
app.use('/api/employees', employeeRoutes);

// Attendance routes
app.use('/api/attendance', attendanceRoutes);

// Leave management routes
app.use('/api/leave', leaveRoutes);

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

export default app;
