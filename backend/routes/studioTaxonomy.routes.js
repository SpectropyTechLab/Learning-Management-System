import { Router } from 'express';
import { authenticateToken, attachClientContext, requireRole } from '../middleware/auth.js';
import { createTerm, getScreenTerms, getTopicTerms, listTerms, setScreenTerms, setTopicTerms } from '../controllers/studioTaxonomy.controller.js';

const router = Router();
const readers = requireRole(['super_admin', 'content_authorizer', 'client_admin', 'school_owner', 'teacher']);
const authors = requireRole(['super_admin', 'content_authorizer']);
const taxonomyAccess = [authenticateToken, attachClientContext, readers];

router.get('/studio/taxonomy', ...taxonomyAccess, listTerms);
router.post('/studio/taxonomy', ...taxonomyAccess, authors, createTerm);
router.get('/studio/topics/:topicId/taxonomy', ...taxonomyAccess, getTopicTerms);
router.put('/studio/topics/:topicId/taxonomy', ...taxonomyAccess, authors, setTopicTerms);
router.get('/studio/screens/:screenId/taxonomy', ...taxonomyAccess, getScreenTerms);
router.put('/studio/screens/:screenId/taxonomy', ...taxonomyAccess, authors, setScreenTerms);

export default router;
