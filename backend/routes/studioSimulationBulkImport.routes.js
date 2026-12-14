import { Router } from 'express';
import multer from 'multer';
import { authenticateToken, attachClientContext, requireRole } from '../middleware/auth.js';
import {
  commitSimulationBulk,
  preflightSimulationBulk,
} from '../controllers/studioSimulationBulkImport.controller.js';
import { AppError, handleStudioServiceError } from '../utils/errors.js';

const router = Router();
const authors = requireRole(['super_admin', 'content_authorizer']);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 250 * 1024 * 1024, files: 1, fields: 5 },
  fileFilter: (_req, file, callback) => {
    if (!/\.zip$/i.test(file.originalname || '')) return callback(new AppError('Bulk simulation import requires a .zip file', 422, 'SIMULATION_BULK_EXTENSION_UNSUPPORTED'));
    return callback(null, true);
  },
});
const acceptZip = (req, res, next) => upload.single('file')(req, res, (error) => {
  if (!error) return next();
  if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
    return handleStudioServiceError(res, new AppError('Bulk simulation ZIP exceeds 250 MB', 413, 'SIMULATION_BULK_FILE_TOO_LARGE'));
  }
  return handleStudioServiceError(res, error, 'Bulk simulation upload failed');
});

router.use('/studio/sessions/:sessionId/imports/simulations', authenticateToken, attachClientContext, authors);
router.post('/studio/sessions/:sessionId/imports/simulations/preflight', acceptZip, preflightSimulationBulk);
router.post('/studio/sessions/:sessionId/imports/simulations/commit', acceptZip, commitSimulationBulk);

export default router;
