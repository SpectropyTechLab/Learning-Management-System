import { Router } from 'express';
import multer from 'multer';
import { authenticateToken, attachClientContext, requireRole } from '../middleware/auth.js';
import {
  uploadSessionPlan, uploadScreenScript, downloadSessionPlan, downloadScreenScript,
  downloadSessionPlanTemplate, downloadScreenScriptsTemplate,
  saveSessionPlanContent, saveScreenScriptContent, getSessionPlan, getScreenScriptSource,
  previewSessionPlanImport, importSessionPlan, previewScreenScriptImport,
  importScreenScripts, listScreenScripts, saveScreenScript,
  getCurriculumDocument, previewCurriculumDocument, uploadCurriculumDocument, downloadCurriculumDocument,
} from '../controllers/studioDocuments.controller.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024, fieldSize: 10 * 1024 * 1024 },
});
const readers = requireRole(['super_admin', 'content_authorizer', 'client_admin', 'school_owner', 'teacher']);
const authors = requireRole(['super_admin', 'content_authorizer']);
const documentAccess = [authenticateToken, attachClientContext, readers];

// Check the academic write role before Multer reads a potentially large body.
router.post('/studio/sessions/:sessionId/session-plan', ...documentAccess, authors, upload.single('file'), uploadSessionPlan);
router.put('/studio/sessions/:sessionId/session-plan', ...documentAccess, authors, upload.single('file'), uploadSessionPlan);
router.patch('/studio/sessions/:sessionId/session-plan/content', ...documentAccess, authors, saveSessionPlanContent);
router.get('/studio/sessions/:sessionId/session-plan/download', ...documentAccess, downloadSessionPlan);
router.get('/studio/sessions/:sessionId/session-plan/template', ...documentAccess, authors, downloadSessionPlanTemplate);
router.get('/studio/sessions/:sessionId/session-plan', ...documentAccess, getSessionPlan);
router.post('/studio/sessions/:sessionId/session-plan/import-preview', ...documentAccess, authors, upload.single('file'), previewSessionPlanImport);
router.post('/studio/sessions/:sessionId/session-plan/import', ...documentAccess, authors, upload.single('file'), importSessionPlan);
router.post('/studio/sessions/:sessionId/screen-script', ...documentAccess, authors, upload.single('file'), uploadScreenScript);
router.put('/studio/sessions/:sessionId/screen-script', ...documentAccess, authors, upload.single('file'), uploadScreenScript);
router.patch('/studio/sessions/:sessionId/screen-script/content', ...documentAccess, authors, saveScreenScriptContent);
router.get('/studio/sessions/:sessionId/screen-script/download', ...documentAccess, downloadScreenScript);
router.get('/studio/sessions/:sessionId/screen-scripts/template', ...documentAccess, authors, downloadScreenScriptsTemplate);
router.get('/studio/sessions/:sessionId/screen-script', ...documentAccess, getScreenScriptSource);
router.post('/studio/sessions/:sessionId/screen-scripts/import-preview', ...documentAccess, authors, upload.single('file'), previewScreenScriptImport);
router.post('/studio/sessions/:sessionId/screen-scripts/import', ...documentAccess, authors, upload.single('file'), importScreenScripts);
router.get('/studio/sessions/:sessionId/screen-scripts', ...documentAccess, listScreenScripts);
router.put('/studio/sessions/:sessionId/screens/:screenId/script', ...documentAccess, authors, saveScreenScript);
router.get('/studio/chapters/:chapterId/curriculum-document', ...documentAccess, getCurriculumDocument);
router.get('/studio/chapters/:chapterId/curriculum-document/preview', ...documentAccess, previewCurriculumDocument);
router.post('/studio/chapters/:chapterId/curriculum-document', ...documentAccess, authors, upload.single('file'), uploadCurriculumDocument);
router.put('/studio/chapters/:chapterId/curriculum-document', ...documentAccess, authors, upload.single('file'), uploadCurriculumDocument);
router.get('/studio/chapters/:chapterId/curriculum-document/download', ...documentAccess, downloadCurriculumDocument);

export default router;
