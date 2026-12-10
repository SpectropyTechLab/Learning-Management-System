import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import pool from '../config/db.js';
import { startSessionRevision, submitSession } from '../services/studioSessionWorkflow.service.js';

const normalizedSql = (value) => String(value).replace(/\s+/g, ' ').trim().toLowerCase();

test('workflow router is the only owner of the canonical Session publish endpoint', () => {
  const releasesRoutes = readFileSync(new URL('../routes/studioReleases.routes.js', import.meta.url), 'utf8');
  const workflowRoutes = readFileSync(new URL('../routes/studioSessionWorkflow.routes.js', import.meta.url), 'utf8');

  assert.doesNotMatch(releasesRoutes, /['"]\/studio\/sessions\/:sessionId\/publish['"]/);
  assert.match(releasesRoutes, /['"]\/studio\/sessions\/:sessionId\/releases['"]/);
  assert.match(workflowRoutes, /router\.post\(['"]\/studio\/sessions\/:sessionId\/publish['"]/);
});

test('submitSession validates complete content and submits a draft session', async (t) => {
  const calls = [];
  const client = {
    async query(text, params = []) {
      const sql = normalizedSql(text);
      calls.push({ sql, params });

      if (sql === 'begin' || sql === 'commit' || sql === 'rollback') return { rows: [] };
      if (sql.includes('from sessions') && sql.includes('for update')) {
        return {
          rows: [{
            id: 41,
            client_id: 12,
            subtopic_id: 9,
            title: 'Fractions',
            status: 'draft',
            revision_no: 3,
          }],
        };
      }
      if (sql.includes('from session_documents')) {
        return { rows: [
          { id: 101, document_type: 'session_plan', revision_no: 2 },
          { id: 102, document_type: 'screen_script', revision_no: 4 },
        ] };
      }
      if (sql.includes('from screens')) {
        return {
          rows: [{
            id: 71,
            screen_number: 1,
            revision_no: 5,
          }],
        };
      }
      if (sql.startsWith('insert into session_validations')) {
        return { rows: [{ id: 201, session_id: 41, session_revision_no: 3, is_valid: true }] };
      }
      if (sql.startsWith("update sessions set status = 'submitted'")) {
        return {
          rows: [{
            session_id: 41,
            status: 'submitted',
            submitted_by: 8,
            submitted_at: '2026-10-27T12:00:00.000Z',
          }],
        };
      }
      throw new Error(`Unhandled query: ${sql}`);
    },
    release() {},
  };

  const originalConnect = pool.connect;
  pool.connect = async () => client;
  t.after(() => {
    pool.connect = originalConnect;
  });

  const result = await submitSession({
    sessionId: '41',
    user: { id: 8, role: 'content_authorizer', client_id: '12' },
  });

  assert.equal(result.session_id, 41);
  assert.equal(result.status, 'submitted');
  assert.equal(result.workflow_state, 'validated');
  assert.equal(result.validation.exact_revision.session_plan_revision_no, 2);
  assert.equal(result.validation.exact_revision.screen_script_revision_no, 4);
  assert.equal(result.validation.valid, true);
  assert.equal(result.validation.screen_count, 1);
  assert.ok(calls.some(({ sql }) => sql === 'commit'));
  assert.ok(!calls.some(({ sql }) => sql === 'rollback'));
});

test('submitSession rejects access to a session from another tenant', async (t) => {
  const calls = [];
  const client = {
    async query(text) {
      const sql = normalizedSql(text);
      calls.push(sql);
      if (sql === 'begin' || sql === 'rollback') return { rows: [] };
      if (sql.includes('from sessions') && sql.includes('for update')) {
        return {
          rows: [{
            id: 41,
            client_id: 99,
            subtopic_id: 9,
            title: 'Fractions',
            status: 'draft',
            revision_no: 1,
          }],
        };
      }
      throw new Error(`Unhandled query: ${sql}`);
    },
    release() {},
  };

  const originalConnect = pool.connect;
  pool.connect = async () => client;
  t.after(() => {
    pool.connect = originalConnect;
  });

  await assert.rejects(
    submitSession({
      sessionId: 41,
      user: { id: 8, role: 'content_authorizer', client_id: 12 },
    }),
    (error) => error?.status === 403 && error?.message === 'Access denied'
  );

  assert.ok(calls.includes('rollback'));
  assert.ok(!calls.includes('commit'));
});

test('missing modern Screen Scripts are warnings and do not block submission', async (t) => {
  const calls = [];
  const client = {
    async query(text) {
      const sql = normalizedSql(text);
      calls.push(sql);
      if (sql === 'begin' || sql === 'commit' || sql === 'rollback') return { rows: [] };
      if (sql.includes('from sessions') && sql.includes('for update')) {
        return { rows: [{
          id: 41, client_id: 12, subtopic_id: 9, title: 'Fractions',
          status: 'draft', revision_no: 3,
        }] };
      }
      if (sql.includes('from session_documents')) {
        assert.match(sql, /metadata_json/);
        return { rows: [
          { id: 101, document_type: 'session_plan', revision_no: 2, metadata_json: {} },
          {
            id: 102,
            document_type: 'screen_script',
            revision_no: 4,
            metadata_json: { parser: { name: 'screen-script-import-v1' } },
          },
        ] };
      }
      if (sql.includes('from screens')) {
        return { rows: [
          { id: 71, screen_number: 1, revision_no: 5 },
          { id: 72, screen_number: 2, revision_no: 2 },
        ] };
      }
      if (sql.includes('from screen_script_revisions')) {
        return { rows: [{
          id: 501, screen_id: 71, revision_no: 1,
          source_mode: 'upload', source_document_id: 102,
        }] };
      }
      if (sql.startsWith('insert into session_validations')) {
        return { rows: [{ id: 201, session_id: 41, session_revision_no: 3, is_valid: true }] };
      }
      if (sql.startsWith("update sessions set status = 'submitted'")) {
        return { rows: [{ session_id: 41, status: 'submitted', submitted_by: 8 }] };
      }
      throw new Error(`Unhandled query: ${sql}`);
    },
    release() {},
  };
  const originalConnect = pool.connect;
  pool.connect = async () => client;
  t.after(() => { pool.connect = originalConnect; });

  const result = await submitSession({
    sessionId: 41,
    user: { id: 8, role: 'content_authorizer', client_id: 12 },
  });
  assert.equal(result.status, 'submitted');
  assert.equal(result.validation.valid, true);
  assert.equal(result.validation.errors.length, 0);
  assert.ok(result.validation.warnings.some((warning) =>
    warning.code === 'SCREEN_SCRIPT_MISSING' && warning.screen_id === 72));
  assert.ok(calls.some((sql) => sql.includes('from screen_script_revisions')));
  assert.ok(calls.includes('commit'));
});

test('review validation blocks an unavailable external Gap Bridge target', async (t) => {
  const calls = [];
  const client = {
    async query(text) {
      const sql = normalizedSql(text);
      calls.push(sql);
      if (sql === 'begin' || sql === 'rollback') return { rows: [] };
      if (sql.includes('from sessions') && sql.includes('for update')) {
        return { rows: [{
          id: 41, client_id: 12, subtopic_id: 9, title: 'Fractions',
          status: 'draft', revision_no: 4,
        }] };
      }
      if (sql.includes('from session_documents')) {
        return { rows: [
          { id: 101, document_type: 'session_plan', revision_no: 2 },
          { id: 102, document_type: 'screen_script', revision_no: 4 },
        ] };
      }
      if (sql.includes('from screens sc')) {
        assert.match(sql, /external_available/);
        return { rows: [{
          id: 71,
          screen_number: 1,
          revision_no: 5,
          gap_bridges: [{
            gap_bridge_id: 501,
            name: 'Force refresher',
            target_kind: 'external',
            child_valid: true,
            external_available: false,
          }],
        }] };
      }
      if (sql.startsWith('insert into session_validations')) {
        return { rows: [{ id: 201, session_id: 41, session_revision_no: 4, is_valid: false }] };
      }
      throw new Error(`Unhandled query: ${sql}`);
    },
    release() {},
  };
  const originalConnect = pool.connect;
  pool.connect = async () => client;
  t.after(() => { pool.connect = originalConnect; });

  await assert.rejects(
    submitSession({
      sessionId: 41,
      user: { id: 8, role: 'content_authorizer', client_id: 12 },
    }),
    (error) => error?.status === 422
      && error?.details?.some((item) => item.code === 'GAP_BRIDGE_EXTERNAL_TARGET_UNAVAILABLE'
        && item.gap_bridge_id === 501),
  );
  assert.ok(calls.includes('rollback'));
});

test('startSessionRevision preserves a published release while creating a new draft revision', async (t) => {
  const calls = [];
  const client = {
    async query(text, params = []) {
      const sql = normalizedSql(text);
      calls.push({ sql, params });
      if (sql === 'begin' || sql === 'commit' || sql === 'rollback') return { rows: [] };
      if (sql.includes('from sessions') && sql.includes('for update')) {
        return { rows: [{ id: 41, client_id: 12, status: 'published', revision_no: 7 }] };
      }
      if (sql.startsWith("update sessions set status = 'draft'")) {
        assert.deepEqual(params, [41, 'published']);
        return { rows: [{ session_id: 41, status: 'draft', revision_no: 8 }] };
      }
      throw new Error(`Unhandled query: ${sql}`);
    },
    release() {},
  };
  const originalConnect = pool.connect;
  pool.connect = async () => client;
  t.after(() => { pool.connect = originalConnect; });

  const result = await startSessionRevision({
    sessionId: 41,
    user: { id: 8, role: 'content_authorizer', client_id: 12 },
  });

  assert.equal(result.status, 'draft');
  assert.equal(result.revision_no, 8);
  assert.equal(result.previous_status, 'published');
  assert.equal(result.creates_new_release, true);
  assert.ok(calls.some(({ sql }) => sql === 'commit'));
  assert.ok(calls.every(({ sql }) => !sql.includes('session_releases')));
});
