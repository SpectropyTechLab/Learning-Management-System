// backend/server.js
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import './config/loadEnv.js';
import superadminRoutes from './routes/superadmin.routes.js';
import adminRoutes from './routes/admin.routes.js';
import schoolOwnerRoutes from './routes/schoolOwner.routes.js';
import authRoutes from './routes/auth.routes.js';
import teacherRoutes from './routes/teacher.routes.js';
import studentRoutes from './routes/student.routes.js';
import path from 'path';
import { fileURLToPath } from 'url';
import scormRoutes from './routes/scorm.routes.js';
import { viewScormFile } from './controllers/scorm.controller.js';
import EnrollmentRouter from './routes/enrollment.routes.js';
import CourseRouter from './routes/course.routes.js';
import userRoutes from './routes/user.routes.js';
import platformRoutes from './routes/platform.routes.js';
import packBuilderRoutes from './routes/packBuilder.routes.js';
import clientContentRoutes from './routes/clientContent.routes.js';
import orgRoutes from './routes/org.routes.js';
import curriculumRoutes from './routes/curriculum.routes.js';
import questionsRoutes from './routes/questions.routes.js';
import examsRoutes from './routes/exams.routes.js';
import teachingSessionsRoutes from './routes/teachingSessions.routes.js';
import communityRoutes from './routes/community.routes.js';
import contactRoutes from './routes/contact.routes.js';
import questionBankEntitlementsRoutes from './routes/questionBankEntitlements.routes.js';
import examEntitlementsRoutes from './routes/examEntitlements.routes.js';
import studioReleasesRoutes from './routes/studioReleases.routes.js';
import studioDocumentsRoutes from './routes/studioDocuments.routes.js';
import studioSessionWorkflowRoutes from './routes/studioSessionWorkflow.routes.js';
import studioLayoutsRoutes from './routes/studioLayouts.routes.js';
import studioResourcesRoutes from './routes/studioResources.routes.js';
import studioScreensRoutes from './routes/studioScreens.routes.js';
import studioGapBridgesRoutes from './routes/studioGapBridges.routes.js';
import studioResourceRuntimeRoutes from './routes/studioResourceRuntime.routes.js';
import studioBranchRuntimeRoutes from './routes/studioBranchRuntime.routes.js';
import studioSessionsRoutes from './routes/studioSessions.routes.js';
import studioCurriculumImportRoutes from './routes/studioCurriculumImport.routes.js';
import studioPptxImportRoutes from './routes/studioPptxImport.routes.js';
import studioSimulationBulkImportRoutes from './routes/studioSimulationBulkImport.routes.js';
import studioScormRuntimeRoutes from './routes/studioScormRuntime.routes.js';
import { serveRuntimeAsset } from './controllers/studioResourceRuntime.controller.js';
import studioTaxonomyRoutes from './routes/studioTaxonomy.routes.js';
import { authenticateAccessTokenValue, authenticateToken } from './middleware/auth.js';
import supabase from './config/supabaseClient.js';
import { startAttemptExpiryCron } from './services/student.service.js';
import { checkHealthDependencies } from './services/health.service.js';
import { query as dbQuery } from './repositories/db.repository.js';
import { performanceAuditMiddleware } from './middleware/performanceAudit.js';
import {
  recordExternalDependency,
  startPerformanceSegment,
} from './diagnostics/performanceAudit.js';


dotenv.config();

const app = express();
const PORT = process.env.PERFORMANCE_AUDIT_PORT || process.env.PORT || 5000;
const JSON_BODY_LIMIT = process.env.JSON_BODY_LIMIT || '50mb';

app.use(performanceAuditMiddleware);

// ✅ MUST come BEFORE any other helmet middleware

app.use(helmet());

const isProduction = process.env.NODE_ENV === 'production';
const defaultDevelopmentOrigins = 'http://localhost:5100,http://localhost:5173,http://192.168.0.151:5100';
const allowedOrigins = (process.env.CORS_ORIGIN || (isProduction ? '' : defaultDevelopmentOrigins))
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const allowPreviewOrigins = process.env.ALLOW_PREVIEW_ORIGINS === 'true';
const selfOrigins = new Set(
  isProduction
    ? []
    : [
        `http://localhost:${PORT}`,
        `http://127.0.0.1:${PORT}`,
      ]
);
const localOriginPatterns = [
  /^http:\/\/localhost(?::\d+)?$/,
  /^http:\/\/127\.0\.0\.1(?::\d+)?$/,
  // RFC1918 private networks used by Wi-Fi, mobile hotspots and office LANs.
  /^http:\/\/(?:10(?:\.\d{1,3}){3}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2}|192\.168(?:\.\d{1,3}){2})(?::\d+)?$/,
];
const previewOriginPatterns = [
  /^https:\/\/.*\.vercel\.app$/,
  /^https:\/\/.*\.onrender\.com$/,
];
const originPatterns = [
  ...(!isProduction ? localOriginPatterns : []),
  ...(allowPreviewOrigins ? previewOriginPatterns : []),
];
const isPatternAllowedOrigin = (origin) => originPatterns.some((pattern) => pattern.test(origin));
const isAllowedOrigin = (origin) =>
  Boolean(origin && (allowedOrigins.includes(origin) || selfOrigins.has(origin) || isPatternAllowedOrigin(origin)));

const frameAncestorSources = Array.from(
  new Set([
    ...allowedOrigins,
    ...selfOrigins,
    'https://*.vercel.app',
    'https://*.onrender.com',
  ])
);

const applyScormFrameHeaders = (req, res, next) => {
  const allowedFrameAncestors = frameAncestorSources.length > 0 ? frameAncestorSources.join(' ') : "'self'";
  res.removeHeader('X-Frame-Options');
  res.setHeader('Content-Security-Policy', `frame-ancestors 'self' ${allowedFrameAncestors};`);
  next();
};

const authenticateScormLaunch = async (req, res, next) => {
  const accessToken = typeof req.params.accessToken === 'string'
    ? decodeURIComponent(req.params.accessToken)
    : '';

  if (!accessToken) {
    return res.status(401).send('Access token required');
  }

  try {
    const session = await authenticateAccessTokenValue(accessToken);
    if (!session) {
      return res.status(401).send('Invalid token');
    }

    req.auth = session.decoded;
    req.user = session.user;
    return next();
  } catch (error) {
    if (error?.name === 'TokenExpiredError') {
      return res.status(401).send('Token expired');
    }
    if (error?.name === 'JsonWebTokenError') {
      return res.status(401).send('Invalid token');
    }
    console.error('SCORM launch auth error:', error);
    return res.status(401).send('Invalid token');
  }
};


// Sandboxed executable Resources have an opaque browser origin (`null`). Serve
// only their tokenized immutable assets before global credentialed CORS; the
// short-lived launch token remains the sole authorization for this route.
app.use('/api/studio/runtime', (req, res, next) => {
  if (req.headers.origin === 'null') {
    res.setHeader('Access-Control-Allow-Origin', 'null');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  return next();
});
app.get('/api/studio/runtime/:launchToken/*', serveRuntimeAsset);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, !isProduction);
      if (isAllowedOrigin(origin)) return callback(null, true);
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type', 'X-Refresh-Token','Cache-Control'],
    exposedHeaders: ['Content-Disposition', 'Content-Length', 'X-Content-SHA256', 'X-Studio-Document-Revision'],
  })
);
app.use(express.json({ limit: JSON_BODY_LIMIT }));
app.use(express.urlencoded({ extended: true, limit: JSON_BODY_LIMIT }));

app.get('/health', async (req, res) => {
  const startedAt = Date.now();
  const checkDatabase = async () => {
    const finishDatabaseHealth = startPerformanceSegment('health.database');
    try {
      await dbQuery('SELECT 1');
    } finally {
      finishDatabaseHealth();
    }
  };
  const checkStorage = async () => {
    const storageStartedAt = process.hrtime.bigint();
    try {
      const storageResult = await supabase.storage.listBuckets();
      if (storageResult.error) throw storageResult.error;
    } finally {
      recordExternalDependency({
        name: 'supabase.storage.listBuckets',
        durationMs: Number(process.hrtime.bigint() - storageStartedAt) / 1_000_000,
      });
    }
  };

  const health = await checkHealthDependencies({
    database: checkDatabase,
    storage: checkStorage,
  });

  if (health.healthy) {
    return res.json({
      status: 'ok',
      database: 'ok',
      supabase: 'ok',
      responseTimeMs: Date.now() - startedAt
    });
  }

  return res.status(503).json({
    status: 'degraded',
    database: health.database,
    supabase: health.supabase,
    error: health.error,
    responseTimeMs: Date.now() - startedAt
  });
});

app.use('/api/scorm', scormRoutes); // Serve SCORM uploads
app.get(
  '/api/scorm/launch/:accessToken/*',
  helmet({ frameguard: false }),
  applyScormFrameHeaders,
  authenticateScormLaunch,
  viewScormFile
);

app.get(
  "/api/scorm/*",
  helmet({ frameguard: false }),             // <- disables X-Frame-Options here
  applyScormFrameHeaders,
  authenticateToken,
  viewScormFile
);

// Tokenized Studio runtime assets must be reachable without the normal LMS
// access cookie. The short-lived token in the URL authorizes only one immutable
// Resource version. Mount this router before authenticated /api routers so
// sandboxed iframe dependency requests cannot be intercepted by their guards.
app.use('/api', studioResourceRuntimeRoutes);

// ------------------------------
// ⬇️ STATIC FILE SERVING FOR UPLOADS
// ------------------------------
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

app.use('/api/auth', authRoutes);
app.use('/api/superadmin', superadminRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/school-owner', schoolOwnerRoutes);
app.use('/api/teacher', teacherRoutes);
app.use('/api/student', studentRoutes);

app.use('/api/admin', EnrollmentRouter);

app.use('/api/course', CourseRouter);

app.use('/api/users', userRoutes);
app.use('/api/platform', platformRoutes);
app.use('/api/platform', questionBankEntitlementsRoutes);
app.use('/api/platform', examEntitlementsRoutes);
// Community content includes a public read endpoint used by the landing page.
app.use('/api', communityRoutes);
app.use('/api', contactRoutes);
app.use('/api', clientContentRoutes);
app.use('/api/org', orgRoutes);
app.use('/api', curriculumRoutes);
app.use('/api', questionsRoutes);
app.use('/api', examsRoutes);
app.use('/api', packBuilderRoutes);
app.use('/api', teachingSessionsRoutes);
app.use('/api', studioReleasesRoutes);
app.use('/api', studioDocumentsRoutes);
app.use('/api', studioTaxonomyRoutes);
app.use('/api', studioSessionWorkflowRoutes);
app.use('/api', studioLayoutsRoutes);
app.use('/api', studioResourcesRoutes);
app.use('/api', studioScreensRoutes);
app.use('/api', studioGapBridgesRoutes);
// Session setup must be reached by Content Authorizers before the later
// teacher-only branch runtime router evaluates its role boundary.
app.use('/api', studioSessionsRoutes);
app.use('/api', studioCurriculumImportRoutes);
app.use('/api', studioPptxImportRoutes);
app.use('/api', studioSimulationBulkImportRoutes);
app.use('/api', studioBranchRuntimeRoutes);
app.use('/api', studioScormRuntimeRoutes);




app.get('/', (req, res) => res.json({ status: 'OK' }));

// ✅ Error handling — catches unhandled promise errors to prevent crashes
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
});
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Rejection:', reason);
});

const stopAttemptExpiryCron = process.env.PERFORMANCE_AUDIT_ENABLED === 'true'
  ? () => {}
  : startAttemptExpiryCron();
const shutdown = () => {
  stopAttemptExpiryCron();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

app.listen(PORT, "0.0.0.0", () => {

  console.log(`Server running on http://localhost:${PORT}`);
});
