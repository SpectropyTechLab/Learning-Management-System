import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import express from 'express';
import clientContentRoutes from '../routes/clientContent.routes.js';
import communityRoutes from '../routes/community.routes.js';
import curriculumRoutes from '../routes/curriculum.routes.js';
import examsRoutes from '../routes/exams.routes.js';
import packBuilderRoutes from '../routes/packBuilder.routes.js';
import questionsRoutes from '../routes/questions.routes.js';
import teachingSessionsRoutes from '../routes/teachingSessions.routes.js';
import studioCurriculumImportRoutes from '../routes/studioCurriculumImport.routes.js';
import studioDocumentsRoutes from '../routes/studioDocuments.routes.js';
import studioGapBridgesRoutes from '../routes/studioGapBridges.routes.js';
import studioLayoutsRoutes from '../routes/studioLayouts.routes.js';
import studioReleasesRoutes from '../routes/studioReleases.routes.js';
import studioScormRuntimeRoutes from '../routes/studioScormRuntime.routes.js';
import studioScreensRoutes from '../routes/studioScreens.routes.js';
import studioSessionsRoutes from '../routes/studioSessions.routes.js';
import studioTaxonomyRoutes from '../routes/studioTaxonomy.routes.js';

const request = (server, { method = 'GET', path }) => new Promise((resolve, reject) => {
  const address = server.address();
  const req = http.request({
    hostname: '127.0.0.1',
    port: address.port,
    method,
    path,
  }, (res) => {
    const chunks = [];
    res.on('data', (chunk) => chunks.push(chunk));
    res.on('end', () => resolve({
      status: res.statusCode,
      body: Buffer.concat(chunks).toString('utf8'),
    }));
  });
  req.on('error', reject);
  req.end();
});

const createServer = async () => {
  const app = express();
  app.use('/api', clientContentRoutes);
  app.use('/api', curriculumRoutes);
  app.use('/api', questionsRoutes);
  app.use('/api', examsRoutes);
  app.use('/api', packBuilderRoutes);
  app.use('/api', teachingSessionsRoutes);
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => resolve(server));
  });
};

test('broad API routers do not authenticate an unrelated Studio path', async (t) => {
  const server = await createServer();
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const response = await request(server, { path: '/api/studio/published-sessions' });
  assert.equal(response.status, 404);
  assert.doesNotMatch(response.body, /Access token required/);
});

test('each scoped route family remains protected', async (t) => {
  const server = await createServer();
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const protectedPaths = [
    '/api/client/licensed-packs',
    '/api/boards',
    '/api/questions',
    '/api/exams',
    '/api/packs',
    '/api/teaching-sessions/program-options',
  ];

  for (const path of protectedPaths) {
    const response = await request(server, { path });
    assert.equal(response.status, 401, path);
    assert.match(response.body, /Access token required/, path);
  }
});

test('unknown API paths are not intercepted by scoped middleware', async (t) => {
  const server = await createServer();
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const response = await request(server, { path: '/api/not-a-real-route' });
  assert.equal(response.status, 404);
});

test('public Community content route remains free of authentication middleware', () => {
  const layer = communityRoutes.stack.find((entry) =>
    entry.route?.path === '/community/content' && entry.route.methods.get
  );
  assert.ok(layer);
  assert.deepEqual(layer.route.stack.map((entry) => entry.name), ['getCommunityContent']);
});

const scopedStudioRouters = [
  studioReleasesRoutes,
  studioDocumentsRoutes,
  studioTaxonomyRoutes,
  studioLayoutsRoutes,
  studioScreensRoutes,
  studioGapBridgesRoutes,
  studioSessionsRoutes,
  studioCurriculumImportRoutes,
  studioScormRuntimeRoutes,
];

test('overlapping Studio routers register access middleware on owned routes only', () => {
  for (const router of scopedStudioRouters) {
    assert.ok(router.stack.length > 0);
    assert.equal(router.stack.every((layer) => Boolean(layer.route)), true);
    for (const layer of router.stack) {
      const names = layer.route.stack.map((entry) => entry.name);
      assert.equal(names[0], 'authenticateToken', String(layer.route.path));
      assert.equal(names[1], 'attachClientContext', String(layer.route.path));
      assert.equal(names.filter((name) => name === 'authenticateToken').length, 1, String(layer.route.path));
    }
  }
});

test('Studio route-specific access preserves protected endpoints and leaves unknown paths alone', async (t) => {
  const app = express();
  for (const router of scopedStudioRouters) app.use('/api', router);
  const server = await new Promise((resolve) => {
    const listeningServer = app.listen(0, '127.0.0.1', () => resolve(listeningServer));
  });
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const protectedPaths = [
    '/api/studio/published-sessions',
    '/api/studio/sessions/1/session-plan',
    '/api/studio/taxonomy',
    '/api/studio/layouts',
    '/api/studio/screens/1',
    '/api/studio/gap-bridge-targets',
    '/api/studio/sessions',
    '/api/studio/curriculum/bulk-import/template',
    '/api/studio/scorm/attempts/1',
  ];

  for (const path of protectedPaths) {
    const response = await request(server, { path });
    assert.equal(response.status, 401, path);
    assert.match(response.body, /Access token required/, path);
  }

  const unknown = await request(server, { path: '/api/studio/not-a-real-route' });
  assert.equal(unknown.status, 404);
});
