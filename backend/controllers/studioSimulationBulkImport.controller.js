import { AppError, handleStudioServiceError } from '../utils/errors.js';
import {
  commitSimulationBulkImport,
  preflightSimulationBulkImport,
} from '../services/studioSimulationBulkImport.service.js';

const requireFile = (req) => {
  if (!req.file) throw new AppError('Choose a ZIP file containing simulations', 400, 'SIMULATION_BULK_FILE_REQUIRED');
  return req.file;
};

const planFrom = (body = {}) => {
  if (!body.plan) return [];
  if (Array.isArray(body.plan)) return body.plan;
  try { return JSON.parse(body.plan); }
  catch { throw new AppError('The bulk simulation import plan is invalid', 400, 'SIMULATION_BULK_PLAN_INVALID'); }
};

export const preflightSimulationBulk = async (req, res) => {
  try {
    const data = await preflightSimulationBulkImport({
      sessionId: req.params.sessionId,
      file: requireFile(req),
      user: req.user,
    });
    return res.json({ data });
  } catch (error) {
    return handleStudioServiceError(res, error, 'Bulk simulation preflight failed');
  }
};

export const commitSimulationBulk = async (req, res) => {
  const controller = new AbortController();
  req.once('aborted', () => controller.abort());
  try {
    const data = await commitSimulationBulkImport({
      sessionId: req.params.sessionId,
      file: requireFile(req),
      plan: planFrom(req.body),
      user: req.user,
      signal: controller.signal,
    });
    return res.status(201).json({ data });
  } catch (error) {
    return handleStudioServiceError(res, error, 'Bulk simulation import failed');
  }
};
