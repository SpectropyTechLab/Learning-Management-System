import { Router } from 'express';
import multer from 'multer';
import { AppError, handleStudioServiceError } from '../utils/errors.js';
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
const acceptDocument = (req, res, next) => upload.single('file')(req, res, (error) => {
  if (!error) return next();
  if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
    return handleStudioServiceError(res, new AppError('The DOCX exceeds the 25 MB upload limit.', 413, 'DOCUMENT_FILE_TOO_LARGE'));
  }
  return handleStudioServiceError(res, error, 'Unable to upload the document.');
});
const readers = requireRole(['super_admin', 'content_authorizer', 'client_admin', 'school_owner', 'teacher']);
const authors = requireRole(['super_admin', 'content_authorizer']);
const documentAccess = [authenticateToken, attachClientContext, readers];

// Check the academic write role before Multer reads a potentially large body.
router.post('/studio/sessions/:sessionId/session-plan', ...documentAccess, authors, acceptDocument, uploadSessionPlan);
router.put('/studio/sessions/:sessionId/session-plan', ...documentAccess, authors, acceptDocument, uploadSessionPlan);
router.patch('/studio/sessions/:sessionId/session-plan/content', ...documentAccess, authors, saveSessionPlanContent);
router.get('/studio/sessions/:sessionId/session-plan/download', ...documentAccess, downloadSessionPlan);
router.get('/studio/sessions/:sessionId/session-plan/template', ...documentAccess, authors, downloadSessionPlanTemplate);
router.get('/studio/sessions/:sessionId/session-plan', ...documentAccess, getSessionPlan);
router.post('/studio/sessions/:sessionId/session-plan/import-preview', ...documentAccess, authors, acceptDocument, previewSessionPlanImport);
router.post('/studio/sessions/:sessionId/session-plan/import', ...documentAccess, authors, acceptDocument, importSessionPlan);
router.post('/studio/sessions/:sessionId/screen-script', ...documentAccess, authors, acceptDocument, uploadScreenScript);
router.put('/studio/sessions/:sessionId/screen-script', ...documentAccess, authors, acceptDocument, uploadScreenScript);
router.patch('/studio/sessions/:sessionId/screen-script/content', ...documentAccess, authors, saveScreenScriptContent);
router.get('/studio/sessions/:sessionId/screen-script/download', ...documentAccess, downloadScreenScript);
router.get('/studio/sessions/:sessionId/screen-scripts/template', ...documentAccess, authors, downloadScreenScriptsTemplate);
router.get('/studio/sessions/:sessionId/screen-script', ...documentAccess, getScreenScriptSource);
router.post('/studio/sessions/:sessionId/screen-scripts/import-preview', ...documentAccess, authors, acceptDocument, previewScreenScriptImport);
router.post('/studio/sessions/:sessionId/screen-scripts/import', ...documentAccess, authors, acceptDocument, importScreenScripts);
router.get('/studio/sessions/:sessionId/screen-scripts', ...documentAccess, listScreenScripts);
router.put('/studio/sessions/:sessionId/screens/:screenId/script', ...documentAccess, authors, saveScreenScript);
router.get('/studio/chapters/:chapterId/curriculum-document', ...documentAccess, getCurriculumDocument);
router.get('/studio/chapters/:chapterId/curriculum-document/preview', ...documentAccess, previewCurriculumDocument);
router.post('/studio/chapters/:chapterId/curriculum-document', ...documentAccess, authors, acceptDocument, uploadCurriculumDocument);
router.put('/studio/chapters/:chapterId/curriculum-document', ...documentAccess, authors, acceptDocument, uploadCurriculumDocument);
router.get('/studio/chapters/:chapterId/curriculum-document/download', ...documentAccess, downloadCurriculumDocument);

export default router;
