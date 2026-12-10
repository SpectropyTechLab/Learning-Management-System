import test from 'node:test';
import assert from 'node:assert/strict';
import AdmZip from 'adm-zip';
import { readFileSync } from 'node:fs';

process.env.JWT_SECRET ||= 'studio-day6-test-secret';
process.env.SUPABASE_URL ||= 'http://127.0.0.1:54321';
process.env.SUPABASE_SERVICE_KEY ||= 'test-only-service-key';

const { default: pool } = await import('../config/db.js');
const { default: supabase } = await import('../config/supabaseClient.js');
const { inspectRuntimePackage } = await import('../services/studioPackageInspection.service.js');
const { createResource } = await import('../services/studioResources.service.js');
const { createRuntimeLaunch } = await import('../services/studioResourceRuntime.service.js');
const { serveRuntimeAsset } = await import('../controllers/studioResourceRuntime.controller.js');
const { default: runtimeRouter } = await import('../routes/studioResourceRuntime.routes.js');

const htmlFile = (html, name = 'index.html') => ({
  originalname: name,
  mimetype: 'text/html',
  buffer: Buffer.from(html),
});

const zipFile = (entries) => {
  const zip = new AdmZip();
  for (const [name, content] of entries) zip.addFile(name, Buffer.from(content));
  return {
    originalname: 'lesson.zip',
    mimetype: 'application/zip',
    buffer: zip.toBuffer(),
  };
};

const stepManifest = (entryPoint = 'index.html') => JSON.stringify({
  schema: 'spectropy.simulation-package.v1',
  version: 1,
  entry_point: entryPoint,
  runtime: { protocol: 'spectropy.simulation', version: 1 },
  navigation: {
    mode: 'step',
    capabilities: ['next', 'previous', 'end', 'state', 'acknowledged-commands'],
    state_persistence: 'in-memory',
  },
});

test('browser ZIP inspection finds entry point and verifies local dependencies', () => {
  const inspection = inspectRuntimePackage({
    resourceType: 'zip',
    file: zipFile([
      ['lesson/index.html', '<link rel="stylesheet" href="styles.css"><script src="app.js"></script>'],
      ['lesson/styles.css', 'body { color: blue; }'],
      ['lesson/app.js', 'document.body.dataset.ready = "true";'],
    ]),
  });

  assert.equal(inspection.kind, 'browser_zip');
  assert.equal(inspection.entryPoint, 'lesson/index.html');
  assert.deepEqual(inspection.dependencies, ['lesson/app.js', 'lesson/styles.css']);
  assert.equal(inspection.files.length, 3);
});

test('browser ZIP inspection rejects missing dependencies', () => {
  assert.throws(
    () => inspectRuntimePackage({
      resourceType: 'zip',
      file: zipFile([['index.html', '<script src="missing.js"></script>']]),
    }),
    (error) => error?.status === 400 && error?.message.includes('dependency not found')
  );
});

test('browser ZIP inspection rejects path traversal', () => {
  const zip = new AdmZip();
  zip.addFile('index.html', Buffer.from('<h1>Safe entry</h1>'));
  zip.addFile('evil.js', Buffer.from('alert(1)'));
  zip.getEntries().find((entry) => entry.entryName === 'evil.js').entryName = '../evil.js';

  assert.throws(
    () => inspectRuntimePackage({
      resourceType: 'zip',
      file: {
        originalname: 'unsafe.zip',
        mimetype: 'application/zip',
        buffer: zip.toBuffer(),
      },
    }),
    (error) => error?.status === 400 && error?.message.includes('unsafe')
  );
});

test('single HTML inspection accepts approved CDN dependencies', () => {
  const inspection = inspectRuntimePackage({
    resourceType: 'html',
    file: htmlFile('<script src="https://cdn.jsdelivr.net/npm/chart.js"></script>'),
  });
  assert.equal(inspection.kind, 'single_html');
  assert.deepEqual(inspection.dependencies, []);
});

test('single HTML inspection classifies undeclared legacy packages without blocking upload', () => {
  const inspection = inspectRuntimePackage({ resourceType: 'simulation', file: htmlFile('<h1>Legacy simulation</h1>') });
  assert.equal(inspection.simulationNavigation.status, 'legacy');
  assert.equal(inspection.simulationNavigation.manifest, null);
});

test('single HTML inspection validates an embedded Spectropy navigation manifest', () => {
  const embedded = `<script id="spectropy-simulation-manifest" type="application/json">${stepManifest()}</script><h1>Simulation</h1>`;
  const inspection = inspectRuntimePackage({ resourceType: 'simulation', file: htmlFile(embedded) });
  assert.equal(inspection.simulationNavigation.status, 'declared');
  assert.equal(inspection.simulationNavigation.manifest.runtime.protocol, 'spectropy.simulation');
  assert.deepEqual(inspection.simulationNavigation.manifest.navigation.capabilities, [
    'acknowledged-commands', 'end', 'next', 'previous', 'state',
  ]);
});

test('browser ZIP inspection validates its package manifest against the selected entry point', () => {
  const inspection = inspectRuntimePackage({
    resourceType: 'simulation',
    file: zipFile([
      ['index.html', '<h1>Simulation</h1>'],
      ['spectropy-simulation.json', stepManifest()],
    ]),
  });
  assert.equal(inspection.simulationNavigation.status, 'declared');
  assert.equal(inspection.simulationNavigation.manifest.entry_point, 'index.html');

  assert.throws(
    () => inspectRuntimePackage({
      resourceType: 'simulation',
      file: zipFile([
        ['index.html', '<h1>Simulation</h1>'],
        ['spectropy-simulation.json', stepManifest('other.html')],
      ]),
    }),
    (error) => error?.code === 'SIMULATION_MANIFEST_ENTRY_MISMATCH',
  );
});

test('step package manifests cannot claim incomplete navigation support', () => {
  const incomplete = JSON.parse(stepManifest());
  incomplete.navigation.capabilities = ['next', 'previous'];
  assert.throws(
    () => inspectRuntimePackage({
      resourceType: 'simulation',
      file: htmlFile(`<script id="spectropy-simulation-manifest" type="application/json">${JSON.stringify(incomplete)}</script>`),
    }),
    (error) => error?.code === 'SIMULATION_MANIFEST_CAPABILITIES_MISSING',
  );
});

test('single HTML inspection rejects unapproved external script dependencies', () => {
  assert.throws(
    () => inspectRuntimePackage({
      resourceType: 'html',
      file: htmlFile('<script src="https://cdn.example.com/app.js"></script>'),
    }),
    (error) => error?.status === 400 && error?.message.includes('External package dependency')
  );
});

test('ZIP Resource creation stores the original and immutable runtime assets', async (t) => {
  const uploaded = [];
  let insertedVersionParams = null;
  const originalFrom = supabase.storage.from;
  supabase.storage.from = () => ({
    upload: async (storageKey, _buffer, options) => {
      uploaded.push({ storageKey, contentType: options.contentType });
      return { error: null };
    },
    remove: async () => ({ error: null }),
  });
  const client = {
    async query(text, params = []) {
      const sql = String(text).replace(/\s+/g, ' ').trim().toLowerCase();
      if (['begin', 'commit', 'rollback'].includes(sql)) return { rows: [] };
      if (sql.startsWith('insert into resources')) {
        return { rows: [{
          id: 9,
          client_id: 12,
          name: 'Interactive lesson',
          resource_type: 'zip',
          is_active: true,
        }] };
      }
      if (sql.startsWith('insert into resource_versions')) {
        insertedVersionParams = params;
        return { rows: [{ id: 15, resource_id: 9, version_number: 1 }] };
      }
      throw new Error(`Unhandled query: ${sql}`);
    },
    release() {},
  };
  const originalConnect = pool.connect;
  pool.connect = async () => client;
  t.after(() => {
    pool.connect = originalConnect;
    supabase.storage.from = originalFrom;
  });

  await createResource({
    user: { id: 8, role: 'content_authorizer', client_id: 12 },
    body: { name: 'Interactive lesson', resource_type: 'zip' },
    file: zipFile([
      ['index.html', '<link rel="stylesheet" href="style.css"><h1>Lesson</h1>'],
      ['style.css', 'h1 { color: green; }'],
    ]),
  });

  assert.equal(uploaded.length, 3);
  assert.ok(uploaded.some(({ storageKey }) => storageKey.startsWith('resources/')));
  assert.equal(uploaded.filter(({ storageKey }) => storageKey.startsWith('runtime-packages/')).length, 2);
  assert.equal(insertedVersionParams[11], 'index.html');
  const metadata = JSON.parse(insertedVersionParams[12]);
  assert.equal(metadata.runtime.kind, 'browser_zip');
  assert.equal(metadata.runtime.simulation_navigation.status, 'legacy');
  assert.equal(metadata.runtime.file_count, 2);
  assert.equal(metadata.runtime.dependencies[0], 'style.css');
});

test('3D Model Resources reject loose GLTF files that can lose dependent assets', async () => {
  await assert.rejects(
    createResource({
      user: { id: 8, role: 'content_authorizer', client_id: 12 },
      body: { name: 'Unsafe loose model', resource_type: 'model_3d' },
      file: { buffer: Buffer.from('{}'), originalname: 'model.gltf', mimetype: 'model/gltf+json' },
    }),
    (error) => error?.status === 400 && /self-contained \.glb/i.test(error.message),
  );
});

test('teachers cannot use the author preview launch endpoint', async () => {
  await assert.rejects(
    createRuntimeLaunch({
      versionId: 15,
      user: { id: 20, role: 'teacher', client_id: 12 },
    }),
    (error) => error?.status === 403
  );
});

test('runtime launch serves a prepared package asset with isolation headers', async (t) => {
  const versionRow = {
    id: 15,
    resource_id: 9,
    client_id: 12,
    resource_type: 'zip',
    is_active: true,
    storage_key: 'resources/original.zip',
    metadata_json: {
      runtime: {
        kind: 'browser_zip',
        package_prefix: 'runtime-packages/package-1',
        entry_point: 'lesson/index.html',
        files: [
          { path: 'lesson/index.html', size: 18, mime_type: 'text/html' },
          { path: 'lesson/content.html', size: 19, mime_type: 'text/html' },
        ],
      },
    },
  };
  const originalQuery = pool.query;
  pool.query = async () => ({ rows: [versionRow] });
  const originalFrom = supabase.storage.from;
  supabase.storage.from = () => ({
    download: async (storageKey) => {
      assert.match(storageKey, /^runtime-packages\/package-1\/lesson\/(?:index|content)\.html$/);
      const html = storageKey.endsWith('/content.html')
        ? '<h1>Nested runtime</h1>'
        : '<html><head><title>Runtime</title></head><body><h1>Runtime</h1><script>localStorage.getItem("theme");const exported="</style></head><body></body></html>";</script></body></html>';
      return { data: new Blob([html], { type: 'text/html' }), error: null };
    },
  });
  t.after(() => {
    pool.query = originalQuery;
    supabase.storage.from = originalFrom;
  });

  const launch = await createRuntimeLaunch({
    versionId: 15,
    user: { id: 8, role: 'content_authorizer', client_id: 12 },
  });
  assert.equal(launch.launchable, true);
  assert.deepEqual(launch.sandbox, [
    'allow-scripts',
    'allow-popups',
    'allow-top-navigation-by-user-activation',
    'allow-pointer-lock',
    'allow-forms',
    'allow-modals',
    'allow-downloads',
    'allow-presentation',
  ]);
  const match = launch.launch_url.match(/^\/api\/studio\/runtime\/([^/]+)\/(.+)$/);
  assert.ok(match);

  const headers = new Map();
  const response = {
    statusCode: 200,
    body: null,
    removeHeader(name) { headers.delete(name); },
    setHeader(name, value) { headers.set(name, value); },
    status(code) { this.statusCode = code; return this; },
    send(value) { this.body = value; return this; },
    json(value) { this.body = value; return this; },
  };
  await serveRuntimeAsset({
    params: {
      launchToken: decodeURIComponent(match[1]),
      0: decodeURIComponent(match[2]),
    },
  }, response);

  assert.equal(response.statusCode, 200);
  const runtimeHtml = response.body.toString();
  assert.match(runtimeHtml, /data-spectropy-runtime-storage/);
  assert.ok(runtimeHtml.indexOf('data-spectropy-runtime-storage') < runtimeHtml.indexOf('localStorage.getItem("theme")'));
  assert.match(runtimeHtml, /Object\.defineProperty\(window,name/);
  assert.match(runtimeHtml, /data-spectropy-runtime-bridge/);
  assert.ok(runtimeHtml.indexOf('const exported="</style></head><body></body></html>"') < runtimeHtml.indexOf('data-spectropy-runtime-bridge'));
  assert.ok(runtimeHtml.indexOf('data-spectropy-runtime-bridge') < runtimeHtml.lastIndexOf('</body>'));
  assert.match(runtimeHtml, /STUDIO_CLICKER_INPUT/);
  assert.match(runtimeHtml, /STUDIO_RUNTIME_COMPLETE/);
  assert.match(
    headers.get('Content-Security-Policy'),
    /sandbox allow-scripts allow-popups allow-top-navigation-by-user-activation allow-pointer-lock/,
  );
  assert.doesNotMatch(headers.get('Content-Security-Policy'), /sandbox[^;]*allow-same-origin/);
  assert.match(headers.get('Content-Security-Policy'), /object-src 'none'/);
  assert.match(headers.get('Content-Security-Policy'), /https:\/\/cdn\.jsdelivr\.net/);
  assert.match(headers.get('Content-Security-Policy'), /frame-ancestors 'self'/);
  assert.equal(headers.get('Referrer-Policy'), 'no-referrer');

  await serveRuntimeAsset({
    params: {
      launchToken: decodeURIComponent(match[1]),
      0: 'lesson/content.html',
    },
  }, response);
  assert.equal(response.statusCode, 200);
  assert.doesNotMatch(headers.get('Content-Security-Policy'), /frame-ancestors/);
});

test('Day 6 runtime routes expose launch, fallback download and tokenized asset delivery', () => {
  const routes = runtimeRouter.stack
    .filter((layer) => layer.route)
    .flatMap((layer) => Object.keys(layer.route.methods)
      .map((method) => `${method.toUpperCase()} ${layer.route.path}`));
  assert.ok(routes.includes('GET /studio/runtime/:launchToken/*'));
  assert.ok(routes.includes('POST /studio/resource-versions/:versionId/launch'));
  assert.ok(routes.includes('GET /studio/resource-versions/:versionId/thumbnail'));
  assert.ok(routes.includes('GET /studio/resource-versions/:versionId/download'));
});

test('tokenized runtime router is mounted before authenticated Studio API routers', () => {
  const serverSource = readFileSync(new URL('../server.js', import.meta.url), 'utf8');
  const runtimeMount = serverSource.indexOf("app.use('/api', studioResourceRuntimeRoutes)");
  const protectedResourcesMount = serverSource.indexOf("app.use('/api', studioResourcesRoutes)");
  assert.ok(runtimeMount >= 0);
  assert.ok(protectedResourcesMount >= 0);
  assert.ok(runtimeMount < protectedResourcesMount);
});
