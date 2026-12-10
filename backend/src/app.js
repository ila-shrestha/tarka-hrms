import express from 'express';
import cors from 'cors';
import pool from './config/db.js';
import authRoutes from './modules/auth/auth.routes.js';
import platformAdminRoutes from './modules/platform-admin/platform-admin.routes.js';
import platformAdminOrganizationRoutes from './modules/platform-admin/platform-admin.organizations.routes.js';
import employeeRoutes from './modules/employees/employees.routes.js';
import attendanceRoutes from './modules/attendance/attendance.routes.js';
import leaveRoutes from './modules/leave/leave.routes.js';
import taskRoutes from './modules/tasks/tasks.routes.js';
import performanceRoutes from './modules/performance/performance.routes.js';
import reportsRoutes from './modules/reports/reports.routes.js';
import notificationRoutes from './modules/notifications/notifications.routes.js';
import managerRoutes from './modules/manager/manager.routes.js';

const app = express();

const allowedOrigins = ['http://localhost:3000', process.env.CLIENT_URL].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      callback(new Error('Not allowed by CORS'));
    },
  })
);
app.use(express.json());

// Authentication routes
app.use('/api/auth', authRoutes);

app.use('/api/admin/organizations', platformAdminOrganizationRoutes);
// Platform Admin authentication
app.use('/api/admin/auth', platformAdminRoutes);

// Employee routes
app.use('/api/employees', employeeRoutes);

// Attendance routes
app.use('/api/attendance', attendanceRoutes);

// Leave management routes
app.use('/api/leave', leaveRoutes);

// Task management routes
app.use('/api/tasks', taskRoutes);

//Performance routes
app.use('/api/performance', performanceRoutes);

// Reports
app.use('/api/reports', reportsRoutes);

//Notifications
app.use('/api/notifications', notificationRoutes);

// Manager team views (dashboard, team attendance, leave, tasks)
app.use('/api/manager', managerRoutes);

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
