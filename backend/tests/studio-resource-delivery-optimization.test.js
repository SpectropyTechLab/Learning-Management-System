import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import jwt from 'jsonwebtoken';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';

process.env.JWT_SECRET ||= 'studio-resource-delivery-test-secret';
process.env.STUDIO_RUNTIME_SECRET ||= 'studio-resource-delivery-runtime-secret';
process.env.SUPABASE_URL ||= 'http://127.0.0.1:54321';
process.env.SUPABASE_SERVICE_KEY ||= 'test-only-service-key';

const { default: pool } = await import('../config/db.js');
const { default: supabase } = await import('../config/supabaseClient.js');
const { createResourceDeliveryVariants } = await import('../services/studioResourceOptimization.service.js');
const { getRuntimePreview, loadRuntimeAsset } = await import('../services/studioResourceRuntime.service.js');

const author = { id: 8, role: 'content_authorizer', client_id: 12 };

test('image optimization creates a bounded delivery image and thumbnail', async () => {
  const original = await sharp({
    create: { width: 3200, height: 1800, channels: 4, background: '#315ea8' },
  }).png().toBuffer();
  const result = await createResourceDeliveryVariants({
    resourceType: 'image',
    file: { buffer: original, originalname: 'lesson.png', mimetype: 'image/png' },
  });

  assert.ok(result.optimized);
  assert.equal(result.optimized.mimeType, 'image/webp');
  assert.ok(result.optimized.width <= 2560);
  assert.ok(result.optimized.height <= 2560);
  assert.ok(result.optimized.buffer.length < original.length);
  assert.ok(result.thumbnail);
  assert.ok(result.thumbnail.buffer.length < original.length);
});

test('GLB optimization applies meshopt only when it reduces delivery bytes', async () => {
  const document = new Document();
  const buffer = document.createBuffer();
  const triangleCount = 3000;
  const positions = new Float32Array(triangleCount * 9);
  for (let index = 0; index < triangleCount; index += 1) {
    const x = index % 100;
    const y = Math.floor(index / 100);
    positions.set([x, y, 0, x + 1, y, 0, x, y + 1, 0], index * 9);
  }
  const accessor = document.createAccessor().setType('VEC3').setArray(positions).setBuffer(buffer);
  const primitive = document.createPrimitive().setAttribute('POSITION', accessor);
  const mesh = document.createMesh().addPrimitive(primitive);
  document.createScene().addChild(document.createNode().setMesh(mesh));
  const original = Buffer.from(await new NodeIO().writeBinary(document));

  const result = await createResourceDeliveryVariants({
    resourceType: 'model_3d',
    file: { buffer: original, originalname: 'lesson.glb', mimetype: 'model/gltf-binary' },
  });

  assert.ok(result.optimized);
  assert.equal(result.optimized.optimization, 'meshopt-medium');
  assert.ok(result.optimized.buffer.length < original.length);
  await MeshoptDecoder.ready;
  const optimizedDocument = await new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
    .readBinary(new Uint8Array(result.optimized.buffer));
  assert.equal(optimizedDocument.getRoot().listMeshes().length, 1);
});

test('preview signs the optimized object while original version metadata remains unchanged', async (t) => {
  const originalQuery = pool.query;
  const originalFrom = supabase.storage.from;
  const signedKeys = [];
  pool.query = async () => ({ rows: [{
    id: 701,
    resource_id: 501,
    client_id: 12,
    resource_type: 'model_3d',
    is_active: true,
    storage_key: 'resources/original.glb',
    mime_type: 'model/gltf-binary',
    metadata_json: {
      delivery: {
        optimized: {
          storage_key: 'delivery/optimized.glb',
          mime_type: 'model/gltf-binary',
          file_size: 1234,
        },
      },
    },
  }] });
  supabase.storage.from = () => ({
    createSignedUrl: async (storageKey) => {
      signedKeys.push(storageKey);
      return { data: { signedUrl: `https://storage.test/${storageKey}` }, error: null };
    },
  });
  t.after(() => {
    pool.query = originalQuery;
    supabase.storage.from = originalFrom;
  });

  const preview = await getRuntimePreview({ versionId: 701, user: author });
  assert.deepEqual(signedKeys, ['delivery/optimized.glb']);
  assert.match(preview.url, /delivery\/optimized\.glb$/);
});

test('executable assets reuse bounded immutable bytes only after token verification', async (t) => {
  const originalQuery = pool.query;
  const originalFrom = supabase.storage.from;
  let downloadCount = 0;
  pool.query = async () => ({ rows: [{
    id: 702,
    resource_id: 502,
    client_id: 12,
    resource_type: 'simulation',
    is_active: true,
    storage_key: 'resources/cache-test.html',
    mime_type: 'text/html',
    entry_point: 'index.html',
    metadata_json: {
      runtime: {
        kind: 'single_html',
        entry_point: 'index.html',
        package_prefix: null,
        files: [{ path: 'index.html', mime_type: 'text/html', size: 31 }],
      },
    },
  }] });
  supabase.storage.from = () => ({
    download: async () => {
      downloadCount += 1;
      return { data: new Blob(['<!doctype html><title>Lab</title>']), error: null };
    },
  });
  t.after(() => {
    pool.query = originalQuery;
    supabase.storage.from = originalFrom;
  });
  const launchToken = jwt.sign({
    purpose: 'studio-resource-runtime',
    resourceVersionId: 702,
    requestedBy: 8,
    runtimeEntryPoint: 'index.html',
  }, process.env.STUDIO_RUNTIME_SECRET, { expiresIn: 60 });

  await assert.rejects(
    loadRuntimeAsset({ launchToken: 'invalid-token', requestedPath: 'index.html' }),
    (error) => error?.status === 401,
  );
  const first = await loadRuntimeAsset({ launchToken, requestedPath: 'index.html' });
  const second = await loadRuntimeAsset({ launchToken, requestedPath: 'index.html' });
  assert.equal(downloadCount, 1);
  assert.equal(first.etag, second.etag);
  assert.deepEqual(first.buffer, second.buffer);
});

test('editor media requests metadata instead of blocking Screen readiness on full downloads', async () => {
  const source = await readFile(path.join(
    '..',
    'frontend',
    'src',
    'features',
    'teaching-studio',
    'components',
    'resources',
    'StudioResourcePlayer.tsx',
  ), 'utf8');
  assert.equal((source.match(/preload="metadata"/g) || []).length, 2);
  assert.doesNotMatch(source, /preload="auto"|onCanPlayThrough/);
});
