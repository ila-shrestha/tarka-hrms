import { Router } from 'express';
import { authenticateToken, requirePasswordChangeComplete } from '../../middlewares/auth.middleware.js';
import { authorizeRoles } from '../../middlewares/authorize-roles.js';
import { submitDailyLog } from './daily-logs.service.js';

const router = Router();
router.use(authenticateToken, requirePasswordChangeComplete, authorizeRoles('employee'));

router.post('/submit', async (req, res) => {
  try {
    const log = await submitDailyLog(req.user.organizationId, req.user.userId, req.body);
    return res.status(200).json({ message: 'Daily work log submitted.', log });
  } catch (error) {
    console.error('Daily work log API error:', error);
    return res.status(error.status || 500).json({ message: error.status ? error.message : 'Daily work log could not be submitted.' });
  }
});

export default router;
