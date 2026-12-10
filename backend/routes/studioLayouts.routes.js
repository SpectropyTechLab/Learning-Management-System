import { Router } from 'express';
import { authenticateToken, attachClientContext, requireRole } from '../middleware/auth.js';
import {
  listLayouts, getLayout, createLayout, updateLayout, createScreen,
} from '../controllers/studioLayouts.controller.js';

const router = Router();
const studioReaders = requireRole(['super_admin', 'content_authorizer', 'client_admin', 'school_owner', 'teacher', 'student']);
const studioAuthors = requireRole(['super_admin', 'content_authorizer']);
const layoutAccess = [authenticateToken, attachClientContext, studioReaders];

router.get('/studio/layouts', ...layoutAccess, listLayouts);
router.get('/studio/layouts/:layoutId', ...layoutAccess, getLayout);
router.post('/studio/layouts', ...layoutAccess, studioAuthors, createLayout);
router.patch('/studio/layouts/:layoutId', ...layoutAccess, studioAuthors, updateLayout);
router.post('/studio/sessions/:sessionId/screens', ...layoutAccess, studioAuthors, createScreen);

export default router;
