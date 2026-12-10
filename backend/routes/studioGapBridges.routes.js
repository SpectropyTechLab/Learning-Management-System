import { Router } from 'express';
import { authenticateToken, attachClientContext, requireRole } from '../middleware/auth.js';
import {
  createChildGapBridge,
  createExternalGapBridge,
  deleteGapBridge,
  listGapBridges,
  listSessionGapBridges,
  moveChildGapBridge,
  reorderGapBridges,
  searchGapBridgeTargets,
  updateGapBridge,
} from '../controllers/studioGapBridges.controller.js';

const router = Router();
const authors = requireRole(['super_admin', 'content_authorizer']);
const gapBridgeAccess = [authenticateToken, attachClientContext, authors];

router.get('/studio/gap-bridge-targets', ...gapBridgeAccess, searchGapBridgeTargets);
router.get('/studio/sessions/:sessionId/gap-bridges', ...gapBridgeAccess, listSessionGapBridges);
router.get('/studio/screens/:screenId/gap-bridges', ...gapBridgeAccess, listGapBridges);
router.post('/studio/screens/:screenId/gap-bridges/external', ...gapBridgeAccess, createExternalGapBridge);
router.post('/studio/screens/:screenId/gap-bridges/child', ...gapBridgeAccess, createChildGapBridge);
router.patch('/studio/screens/:screenId/gap-bridges/reorder', ...gapBridgeAccess, reorderGapBridges);
router.patch('/studio/gap-bridges/:gapBridgeId/move-child', ...gapBridgeAccess, moveChildGapBridge);
router.patch('/studio/gap-bridges/:gapBridgeId', ...gapBridgeAccess, updateGapBridge);
router.delete('/studio/gap-bridges/:gapBridgeId', ...gapBridgeAccess, deleteGapBridge);

export default router;
