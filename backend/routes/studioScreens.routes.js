import { Router } from 'express';
import { authenticateToken, attachClientContext, requireRole } from '../middleware/auth.js';
import {
  listSessionScreens, listSessionScreenSummaries, updateSessionScreenTransitions, getScreen, saveScreen, duplicateScreen, deleteScreen, reorderScreens,
  listScreenSections, createScreenSection, updateScreenSection, deleteScreenSection,
} from '../controllers/studioScreens.controller.js';
import {
  discoverPublishedContent, discoverScreens, getBranchDestinations,
} from '../controllers/studioDiscovery.controller.js';

const router = Router();
const readers = requireRole(['super_admin', 'content_authorizer', 'client_admin', 'school_owner', 'teacher']);
const authors = requireRole(['super_admin', 'content_authorizer']);
const discoveryReaders = requireRole([
  'super_admin', 'content_authorizer', 'client_admin', 'school_owner', 'teacher',
]);
const screenAccess = [authenticateToken, attachClientContext, readers];

router.get('/studio/discovery', ...screenAccess, discoveryReaders, discoverPublishedContent);
router.get('/studio/screens/discovery', ...screenAccess, discoveryReaders, discoverScreens);
router.get('/studio/screens/:screenId/branches', ...screenAccess, discoveryReaders, getBranchDestinations);
router.get('/studio/sessions/:sessionId/screens', ...screenAccess, listSessionScreens);
router.get('/studio/sessions/:sessionId/screen-summaries', ...screenAccess, listSessionScreenSummaries);
router.patch('/studio/sessions/:sessionId/screens/transitions', ...screenAccess, authors, updateSessionScreenTransitions);
router.get('/studio/screens/:screenId', ...screenAccess, getScreen);
router.patch('/studio/screens/:screenId', ...screenAccess, authors, saveScreen);
router.post('/studio/screens/:screenId/duplicate', ...screenAccess, authors, duplicateScreen);
router.delete('/studio/screens/:screenId', ...screenAccess, authors, deleteScreen);
router.patch('/studio/sessions/:sessionId/screens/reorder', ...screenAccess, authors, reorderScreens);
router.get('/studio/sessions/:sessionId/sections', ...screenAccess, listScreenSections);
router.post('/studio/sessions/:sessionId/sections', ...screenAccess, authors, createScreenSection);
router.patch('/studio/sections/:sectionId', ...screenAccess, authors, updateScreenSection);
router.delete('/studio/sections/:sectionId', ...screenAccess, authors, deleteScreenSection);

export default router;
