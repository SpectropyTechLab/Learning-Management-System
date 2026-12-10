import { Router } from 'express';
import { authenticateToken, attachClientContext, requireRole } from '../middleware/auth.js';
import {
  commitScormAttempt,
  getScormAttempt,
  navigateScormAttempt,
  startScormAttempt,
} from '../controllers/studioScormRuntime.controller.js';

const router = Router();
const runtimeReaders = requireRole(['super_admin', 'content_authorizer', 'client_admin', 'school_owner', 'teacher']);
const scormAccess = [authenticateToken, attachClientContext, runtimeReaders];

router.post('/studio/scorm/attempts', ...scormAccess, startScormAttempt);
router.get('/studio/scorm/attempts/:attemptId', ...scormAccess, getScormAttempt);
router.post('/studio/scorm/attempts/:attemptId/commit', ...scormAccess, commitScormAttempt);
router.post('/studio/scorm/attempts/:attemptId/navigate', ...scormAccess, navigateScormAttempt);

export default router;
