import express from 'express';
import { login, updatePassword } from './auth.controller.js';
import { authenticateToken } from '../../middlewares/auth.middleware.js';

const router = express.Router();

router.post('/login', login);
router.post('/change-password', authenticateToken, updatePassword);

export default router;
