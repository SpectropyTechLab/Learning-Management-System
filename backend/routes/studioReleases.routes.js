import { Router } from 'express';
import { authenticateToken, attachClientContext, requireRole } from '../middleware/auth.js';
import {
  getCurrentTeacherRelease,
  getCurrentPublishedRelease,
  getPublishedReleaseByNumber,
  getTeacherReleaseByNumber,
  getPublishedTeachingMaterials,
  getPublishedPresenterData,
  getSessionPlayerPreview,
  downloadPublishedSessionPlan,
  launchPublishedResource,
  listPublishedSessions,
  listPublishedSessionReleases,
  listTeacherReleases,
  listPublishedChapters,
  previewPublishedResource,
  previewPublishedObject,
  publishSessionRelease,
  resolvePublishedGapBridge,
} from '../controllers/studioReleases.controller.js';

const router = Router();
const releaseAccess = [authenticateToken, attachClientContext];

router.get(
  '/studio/published-chapters',
  ...releaseAccess,
  requireRole(['super_admin', 'content_authorizer']),
  listPublishedChapters
);

const publishedReaders = requireRole([
  'super_admin', 'content_authorizer', 'client_admin', 'school_owner', 'teacher',
]);

router.get('/studio/published-sessions', ...releaseAccess, publishedReaders, listPublishedSessions);
router.get(
  '/studio/published-sessions/:sessionId/releases/current',
  ...releaseAccess,
  publishedReaders,
  getCurrentPublishedRelease
);
router.get(
  '/studio/published-sessions/:sessionId/releases',
  ...releaseAccess,
  publishedReaders,
  listPublishedSessionReleases
);
router.get(
  '/studio/published-sessions/:sessionId/releases/:releaseNumber',
  ...releaseAccess,
  publishedReaders,
  getPublishedReleaseByNumber
);
router.post(
  '/studio/published-releases/:releaseId/resource-versions/:versionId/launch',
  ...releaseAccess,
  publishedReaders,
  launchPublishedResource
);
router.get(
  '/studio/published-releases/:sourceReleaseId/gap-bridges/:gapBridgeId/resolve',
  ...releaseAccess,
  publishedReaders,
  resolvePublishedGapBridge
);
router.get(
  '/studio/published-releases/:releaseId/resource-versions/:versionId/preview',
  ...releaseAccess,
  publishedReaders,
  previewPublishedResource
);
router.get(
  '/studio/published-releases/:releaseId/resource-versions/:versionId/object-preview',
  ...releaseAccess,
  publishedReaders,
  previewPublishedObject
);
router.get(
  '/studio/published-releases/:releaseId/teaching-materials',
  ...releaseAccess,
  publishedReaders,
  getPublishedTeachingMaterials,
);
router.get(
  '/studio/published-releases/:releaseId/presenter-data',
  ...releaseAccess,
  requireRole(['teacher']),
  getPublishedPresenterData,
);
router.get(
  '/studio/published-releases/:releaseId/session-plan/download',
  ...releaseAccess,
  publishedReaders,
  downloadPublishedSessionPlan,
);

router.get(
  '/studio/sessions/:sessionId/player-preview',
  ...releaseAccess,
  requireRole(['super_admin', 'content_authorizer']),
  getSessionPlayerPreview,
);

// REST alias retained for clients that model publication as release creation.
router.post(
  '/studio/sessions/:sessionId/releases',
  ...releaseAccess,
  requireRole(['super_admin', 'content_authorizer']),
  publishSessionRelease
);

router.get(
  '/studio/teacher/sessions/:sessionId/releases/current',
  ...releaseAccess,
  requireRole(['teacher']),
  getCurrentTeacherRelease
);
router.get(
  '/studio/teacher/sessions/:sessionId/releases',
  ...releaseAccess,
  requireRole(['teacher']),
  listTeacherReleases
);
router.get(
  '/studio/teacher/sessions/:sessionId/releases/:releaseNumber',
  ...releaseAccess,
  requireRole(['teacher']),
  getTeacherReleaseByNumber
);

export default router;
