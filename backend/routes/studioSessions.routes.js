import { Router } from 'express';
import {
  attachClientContext,
  authenticateToken,
  checkPermission,
  loadPermissions,
  requireRole,
} from '../middleware/auth.js';
import {
  createStudioSession,
  deleteStudioSession,
  getStudioSession,
  listAllStudioSessions,
  listSubtopicSessions,
  updateStudioSession,
} from '../controllers/studioSessions.controller.js';

const router = Router();
const readers = requireRole(['super_admin', 'content_authorizer']);
const authors = requireRole(['super_admin', 'content_authorizer']);
const sessionAccess = [authenticateToken, attachClientContext, readers, loadPermissions];

// These checks execute for direct API requests. Frontend navigation visibility
// is only a convenience and is never the authorization boundary.
router.get('/studio/sessions', ...sessionAccess, checkPermission('curriculum.read'), listAllStudioSessions);
router.get('/studio/subtopics/:subtopicId/sessions', ...sessionAccess, checkPermission('curriculum.read'), listSubtopicSessions);
router.post('/studio/subtopics/:subtopicId/sessions', ...sessionAccess, authors, checkPermission('curriculum.create'), createStudioSession);
router.get('/studio/sessions/:sessionId', ...sessionAccess, checkPermission('curriculum.read'), getStudioSession);
router.patch('/studio/sessions/:sessionId', ...sessionAccess, authors, checkPermission('curriculum.update'), updateStudioSession);
router.delete('/studio/sessions/:sessionId', ...sessionAccess, authors, checkPermission('curriculum.delete'), deleteStudioSession);

export default router;
