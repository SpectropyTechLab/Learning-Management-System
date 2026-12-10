import test from 'node:test';
import assert from 'node:assert/strict';
import { checkHealthDependencies } from '../services/health.service.js';

test('health dependencies start concurrently and report success', async () => {
  let databaseStarted = false;
  let storageStarted = false;
  const result = await checkHealthDependencies({
    database: async () => {
      databaseStarted = true;
      await new Promise((resolve) => setImmediate(resolve));
      assert.equal(storageStarted, true);
    },
    storage: async () => {
      storageStarted = true;
      await new Promise((resolve) => setImmediate(resolve));
      assert.equal(databaseStarted, true);
    },
  });

  assert.deepEqual(result, { healthy: true, database: 'ok', supabase: 'ok', error: '' });
});

test('health dependencies preserve component-specific failures', async () => {
  const databaseFailure = await checkHealthDependencies({
    database: async () => { throw new Error('database unavailable'); },
    storage: async () => undefined,
  });
  assert.deepEqual(databaseFailure, {
    healthy: false,
    database: 'down',
    supabase: 'ok',
    error: 'Database: database unavailable',
  });

  const storageFailure = await checkHealthDependencies({
    database: async () => undefined,
    storage: async () => { throw new Error('storage unavailable'); },
  });
  assert.deepEqual(storageFailure, {
    healthy: false,
    database: 'ok',
    supabase: 'down',
    error: 'Supabase: storage unavailable',
  });
});

test('health dependencies report both failures without short-circuiting', async () => {
  const result = await checkHealthDependencies({
    database: async () => { throw new Error('database unavailable'); },
    storage: async () => { throw new Error('storage unavailable'); },
  });
  assert.deepEqual(result, {
    healthy: false,
    database: 'down',
    supabase: 'down',
    error: 'Database: database unavailable; Supabase: storage unavailable',
  });
});
