import test from 'node:test';
import assert from 'node:assert/strict';

process.env.JWT_SECRET ||= 'studio-day5-test-secret';
process.env.SUPABASE_URL ||= 'http://127.0.0.1:54321';
process.env.SUPABASE_SERVICE_KEY ||= 'test-only-service-key';

const { default: pool } = await import('../config/db.js');
const { default: resourceRouter } = await import('../routes/studioResources.routes.js');
const { default: screenRouter } = await import('../routes/studioScreens.routes.js');
const { getResourceUsages } = await import('../services/studioResources.service.js');
const { deleteScreen, duplicateScreen, saveScreen } = await import('../services/studioScreens.service.js');
const { submitSession } = await import('../services/studioSessionWorkflow.service.js');

const normalizedSql = (value) => String(value).replace(/\s+/g, ' ').trim().toLowerCase();
const author = { id: 8, role: 'content_authorizer', client_id: 12 };

const registeredRoutes = (router) => router.stack
  .filter((layer) => layer.route)
  .flatMap((layer) => Object.keys(layer.route.methods)
    .map((method) => `${method.toUpperCase()} ${layer.route.path}`));

test('Day 5 routers expose resource versions, reverse usages and screen persistence', () => {
  const resources = registeredRoutes(resourceRouter);
  const screens = registeredRoutes(screenRouter);
  assert.ok(resources.includes('POST /studio/resources'));
  assert.ok(resources.includes('POST /studio/resources/:resourceId/versions'));
  assert.ok(resources.includes('GET /studio/resources/:resourceId/usages'));
  assert.ok(screens.includes('GET /studio/sessions/:sessionId/screens'));
  assert.ok(screens.includes('GET /studio/screens/:screenId'));
  assert.ok(screens.includes('PATCH /studio/screens/:screenId'));
  assert.ok(screens.includes('POST /studio/screens/:screenId/duplicate'));
  assert.ok(screens.includes('PATCH /studio/sessions/:sessionId/screens/reorder'));
});

test('Screen duplication copies authored content and inserts the duplicate after its source', async (t) => {
  const calls = [];
  const client = {
    async query(text, params = []) {
      const sql = normalizedSql(text);
      calls.push({ sql, params });
      if (['begin', 'commit', 'rollback'].includes(sql)) return { rows: [] };
      if (sql.includes('from screens s join sessions se') && sql.includes('for update')) {
        return { rows: [{
          id: 31, session_id: 21, client_id: 12, title: 'Worked example', layout_id: null,
          screen_number: 3, display_order: 2, creation_mode: 'blank', revision_no: 4,
          screen_settings_json: { transition: { type: 'fade' } }, session_status: 'draft',
          session_revision_no: 6,
        }] };
      }
      if (sql.startsWith('update screens set display_order')) return { rows: [] };
      if (sql.startsWith('select coalesce(max(screen_number)')) return { rows: [{ screen_number: 6 }] };
      if (sql.startsWith('insert into screens')) return { rows: [{
        id: 44, session_id: 21, client_id: 12, title: 'Worked example', layout_id: null,
        screen_number: 6, display_order: 3, creation_mode: 'blank', revision_no: 1,
        screen_settings_json: { transition: { type: 'fade' } },
      }] };
      if (sql.startsWith('insert into screen_elements') || sql.startsWith('insert into resource_mappings') || sql.startsWith('insert into screen_tags') || sql.startsWith('insert into screen_zoom_links')) return { rows: [] };
      if (sql.startsWith('update sessions set status')) return { rows: [{ id: 21, status: 'draft', revision_no: 7 }] };
      if (sql.includes('from screen_elements se')) return { rows: [{
        id: 'shape-1', slot_id: 'free-shape-1', type: 'shape', content: { text: 'Keep me' },
        position: { x: 10, y: 20, width: 300, height: 160 }, resource_id: null,
        resource_version_id: null, usage: null,
      }] };
      if (sql.startsWith('select tag from screen_tags')) return { rows: [{ tag: 'quadratics' }] };
      if (sql.includes('from screen_branches')) return { rows: [] };
      if (sql.includes('from screen_zoom_links')) return { rows: [] };
      throw new Error(`Unhandled query: ${sql}`);
    },
    release() {},
  };
  const originalConnect = pool.connect;
  pool.connect = async () => client;
  t.after(() => { pool.connect = originalConnect; });

  const result = await duplicateScreen({ screenId: 31, user: author });

  assert.equal(result.id, 44);
  assert.equal(result.display_order, 3);
  assert.equal(result.elements[0].content.text, 'Keep me');
  assert.deepEqual(result.tags, ['quadratics']);
  assert.equal(result.session_revision_no, 7);
  assert.ok(calls.some(({ sql, params }) => sql.startsWith('update screens set display_order') && params[1] === 2));
  assert.ok(calls.some(({ sql, params }) => sql.startsWith('insert into screen_elements') && params[0] === 44 && params[1] === 31));
  assert.ok(calls.some(({ sql }) => sql === 'commit'));
});

test('reverse usage reports placement count separately from distinct Screen count', async (t) => {
  const originalQuery = pool.query;
  pool.query = async (text) => {
    const sql = normalizedSql(text);
    if (sql.includes('from resources where id')) {
      return { rows: [{ id: 7, client_id: 12, name: 'Diagram', resource_type: 'image' }] };
    }
    if (sql.includes('from resource_mappings rm')) {
      return { rows: [
        { placement_id: 1, screen_id: 10, element_id: 'visual-a' },
        { placement_id: 2, screen_id: 10, element_id: 'visual-b' },
        { placement_id: 3, screen_id: 11, element_id: 'visual-c' },
      ] };
    }
    throw new Error(`Unhandled query: ${sql}`);
  };
  t.after(() => { pool.query = originalQuery; });

  const usages = await getResourceUsages({ resourceId: 7, user: author });
  assert.equal(usages.placement_count, 3);
  assert.equal(usages.distinct_screen_count, 2);
});

test('screen save persists editable drawing data and Resource bindings in one transaction', async (t) => {
  const calls = [];
  const client = {
    async query(text, params = []) {
      const sql = normalizedSql(text);
      calls.push({ sql, params });
      if (['begin', 'commit', 'rollback'].includes(sql)) return { rows: [] };
      if (sql.includes('from screens s join sessions se') && sql.includes('for update')) {
        return { rows: [{
          id: 31, session_id: 21, client_id: 12, title: 'Old', layout_id: null,
          revision_no: 4, screen_settings_json: {}, session_status: 'draft', session_revision_no: 6,
        }] };
      }
      if (sql.includes('from resources r join resource_versions rv')) return { rows: [{ id: 9, resource_type: 'image' }] };
      if (sql.startsWith('update screens set title')) {
        return { rows: [{
          id: 31, session_id: 21, client_id: 12, title: 'Edited', layout_id: null,
          revision_no: 5, screen_settings_json: { grid: true },
        }] };
      }
      if (sql.startsWith('delete from screen_elements')) return { rows: [] };
      if (sql.startsWith('insert into screen_elements')) return { rows: [] };
      if (sql.startsWith('insert into resource_mappings')) return { rows: [] };
      if (sql.startsWith('delete from screen_tags')) return { rows: [] };
      if (sql.startsWith('insert into screen_tags')) return { rows: [] };
      if (sql.startsWith('update sessions set status')) return { rows: [{ id: 21, status: 'draft', revision_no: 7 }] };
      if (sql.includes('from screen_elements se')) {
        return { rows: [{
          id: 'drawing-1', slot_id: null, type: 'visual',
          content: { drawing: { strokes: [{ points: [[1, 2], [3, 4]] }] } },
          position: { x: 10, y: 20 }, resource_id: 9, resource_version_id: 15,
          usage: { placement: 'canvas' },
        }] };
      }
      if (sql.startsWith('select tag from screen_tags')) return { rows: [{ tag: 'fractions' }] };
      if (sql.includes('from screen_branches')) return { rows: [] };
      if (sql.includes('from screen_zoom_links')) return { rows: [] };
      throw new Error(`Unhandled query: ${sql}`);
    },
    release() {},
  };
  const originalConnect = pool.connect;
  pool.connect = async () => client;
  t.after(() => { pool.connect = originalConnect; });

  const result = await saveScreen({
    screenId: 31,
    user: author,
    body: {
      revision_no: 4,
      title: 'Edited',
      screen_settings: { grid: true },
      tags: ['Fractions', 'fractions'],
      elements: [{
        id: 'drawing-1', type: 'visual',
        content: { drawing: { strokes: [{ points: [[1, 2], [3, 4]] }] } },
        position: { x: 10, y: 20 },
        resource: { resource_id: 9, resource_version_id: 15, usage: { placement: 'canvas' } },
      }, {
        id: 'text-overflow', type: 'text', slotId: 'free-text-overflow',
        content: {
          text: 'JavaScript: basics',
          richTextHtml: '<p>JavaScript: basics</p>',
          lineHeight: 1.5,
          animation: {
            effects: [{
              id: 'animation-persistence-check', effect: 'fly-in', direction: 'bottom-left',
              start: 'with-previous', duration: 1.2, delay: 0.3, repeat: 2,
              afterAnimation: 'dim', afterAnimationColor: '#64748b',
              textSequence: 'word', textDelay: 0.07, sequenceOrder: 3,
            }],
          },
        },
        position: { x: 100, y: 900, width: 600, height: 720 },
      }],
    },
  });

  assert.equal(result.revision_no, 5);
  assert.equal(result.session_revision_no, 7);
  assert.deepEqual(result.elements[0].content.drawing.strokes[0].points[1], [3, 4]);
  assert.ok(calls.some(({ sql }) => sql.startsWith('insert into resource_mappings')));
  const savedElementBatch = calls.find(({ sql }) => sql.startsWith('insert into screen_elements'));
  const savedAnimatedElement = JSON.parse(savedElementBatch.params[1])
    .find((element) => element.element_key === 'text-overflow');
  assert.equal(savedAnimatedElement.position_json.height, 720);
  assert.deepEqual(savedAnimatedElement.content_json.animation.effects[0], {
    id: 'animation-persistence-check', effect: 'fly-in', direction: 'bottom-left',
    start: 'with-previous', duration: 1.2, delay: 0.3, repeat: 2,
    afterAnimation: 'dim', afterAnimationColor: '#64748b',
    textSequence: 'word', textDelay: 0.07, sequenceOrder: 3,
  });
  assert.ok(calls.some(({ sql }) => sql === 'commit'));
});

test('screen deletion removes its Session Script revisions in the same transaction', async (t) => {
  const calls = [];
  const client = {
    async query(text) {
      const sql = normalizedSql(text);
      calls.push(sql);
      if (['begin', 'commit', 'rollback'].includes(sql)) return { rows: [] };
      if (sql.includes('from screens s join sessions se') && sql.includes('for update')) {
        return { rows: [{
          id: 31, session_id: 21, client_id: 12, title: 'Screen with script', layout_id: null,
          revision_no: 4, screen_settings_json: {}, session_status: 'draft', session_revision_no: 6,
        }] };
      }
      if (sql.includes('from screen_branches') && sql.includes('from screen_zoom_links')) {
        return { rows: [{ count: 0 }] };
      }
      if (sql.startsWith('delete from screen_script_revisions')) return { rows: [] };
      if (sql.startsWith('delete from screens')) return { rows: [] };
      if (sql.startsWith('update sessions set status')) {
        return { rows: [{ id: 21, status: 'draft', revision_no: 7 }] };
      }
      throw new Error(`Unhandled query: ${sql}`);
    },
    release() {},
  };
  const originalConnect = pool.connect;
  pool.connect = async () => client;
  t.after(() => { pool.connect = originalConnect; });

  const result = await deleteScreen({ screenId: 31, user: author });
  const scriptDelete = calls.findIndex((sql) => sql.startsWith('delete from screen_script_revisions'));
  const screenDelete = calls.findIndex((sql) => sql.startsWith('delete from screens'));

  assert.deepEqual(result, { id: 31, session_revision_no: 7 });
  assert.ok(scriptDelete >= 0);
  assert.ok(screenDelete > scriptDelete);
  assert.ok(calls.includes('commit'));
});

test('a stale concurrent Screen save returns conflict without overwriting the newer revision', async (t) => {
  const calls = [];
  const client = {
    async query(text) {
      const sql = normalizedSql(text);
      calls.push(sql);
      if (['begin', 'rollback'].includes(sql)) return { rows: [] };
      if (sql.includes('from screens s join sessions se') && sql.includes('for update')) {
        return { rows: [{
          id: 31, session_id: 21, client_id: 12, title: 'Newer author save', layout_id: null,
          revision_no: 5, screen_settings_json: {}, session_status: 'draft', session_revision_no: 7,
        }] };
      }
      throw new Error(`A stale save must stop before this query: ${sql}`);
    },
    release() {},
  };
  const originalConnect = pool.connect;
  pool.connect = async () => client;
  t.after(() => { pool.connect = originalConnect; });

  await assert.rejects(
    saveScreen({
      screenId: 31,
      user: author,
      body: { revision_no: 4, title: 'Older author draft', elements: [], tags: [] },
    }),
    (error) => error?.status === 409 && /stale/i.test(error.message),
  );
  assert.ok(calls.includes('rollback'));
  assert.equal(calls.some((sql) => sql.startsWith('update screens')), false);
  assert.equal(calls.some((sql) => sql.startsWith('delete from screen_elements')), false);
});

test('Screen save accepts element geometry outside the master canvas', async (t) => {
  const calls = [];
  const client = {
    async query(text, params = []) {
      const sql = normalizedSql(text);
      calls.push({ sql, params });
      if (['begin', 'commit', 'rollback'].includes(sql)) return { rows: [] };
      if (sql.includes('from screens s join sessions se') && sql.includes('for update')) {
        return { rows: [{
          id: 31, session_id: 21, client_id: 12, title: 'Draft', layout_id: null,
          revision_no: 5, screen_settings_json: {}, session_status: 'draft', session_revision_no: 7,
        }] };
      }
      if (sql.startsWith('update screens set title')) {
        return { rows: [{
          id: 31, session_id: 21, client_id: 12, title: 'Draft', layout_id: null,
          revision_no: 6, screen_settings_json: {},
        }] };
      }
      if (sql.startsWith('delete from screen_elements')) return { rows: [] };
      if (sql.startsWith('insert into screen_elements')) return { rows: [] };
      if (sql.startsWith('delete from screen_tags')) return { rows: [] };
      if (sql.startsWith('update sessions set status')) return { rows: [{ id: 21, status: 'draft', revision_no: 8 }] };
      if (sql.includes('from screen_elements se')) {
        return { rows: [{
          id: 'text-1', slot_id: 'free-text-1', type: 'text', content: { text: 'Outside' },
          position: { x: 1800, y: 100, width: 300, height: 120 }, resource_id: null, resource_version_id: null,
          usage: null,
        }] };
      }
      if (sql.startsWith('select tag from screen_tags')) return { rows: [] };
      if (sql.includes('from screen_branches')) return { rows: [] };
      if (sql.includes('from screen_zoom_links')) return { rows: [] };
      throw new Error(`Unhandled query: ${sql}`);
    },
    release() {},
  };
  const originalConnect = pool.connect;
  pool.connect = async () => client;
  t.after(() => { pool.connect = originalConnect; });

  const result = await saveScreen({
    screenId: 31,
    user: author,
    body: {
      revision_no: 5,
      title: 'Draft',
      tags: [],
      elements: [{
        id: 'text-1', type: 'text', slotId: 'free-text-1', content: { text: 'Outside' },
        position: { x: 1800, y: 100, width: 300, height: 120 },
      }],
    },
  });
  assert.equal(result.elements[0].position.x, 1800);
  const savedElements = JSON.parse(
    calls.find(({ sql }) => sql.startsWith('insert into screen_elements')).params[1],
  );
  assert.equal(savedElements[0].position_json.width, 300);
});

test('Screen save rejects executable markup inside rich text', async (t) => {
  const client = {
    async query(text) {
      const sql = normalizedSql(text);
      if (['begin', 'rollback'].includes(sql)) return { rows: [] };
      if (sql.includes('from screens s join sessions se') && sql.includes('for update')) {
        return { rows: [{
          id: 31, session_id: 21, client_id: 12, title: 'Draft', layout_id: null,
          revision_no: 5, screen_settings_json: {}, session_status: 'draft', session_revision_no: 7,
        }] };
      }
      throw new Error(`Unsafe rich text must stop before this query: ${sql}`);
    },
    release() {},
  };
  const originalConnect = pool.connect;
  pool.connect = async () => client;
  t.after(() => { pool.connect = originalConnect; });

  await assert.rejects(
    saveScreen({
      screenId: 31,
      user: author,
      body: {
        revision_no: 5,
        title: 'Draft',
        tags: [],
        elements: [{
          id: 'text-unsafe', type: 'text', slotId: 'free-text-1',
          content: {
            text: 'Open link',
            richTextHtml: '<p><a href="java&#x0A;script:alert(1)" onmouseover="alert(1)">Open link</a></p>',
          },
          position: { x: 100, y: 100, width: 300, height: 120 },
        }],
      },
    }),
    (error) => error?.status === 422 && /unsafe markup/i.test(error.message),
  );
});

test('Screen save rejects authored drawing points outside the master canvas', async (t) => {
  const client = {
    async query(text) {
      const sql = normalizedSql(text);
      if (['begin', 'rollback'].includes(sql)) return { rows: [] };
      if (sql.includes('from screens s join sessions se') && sql.includes('for update')) {
        return { rows: [{
          id: 31, session_id: 21, client_id: 12, title: 'Draft', layout_id: null,
          revision_no: 5, screen_settings_json: {}, session_status: 'draft', session_revision_no: 7,
        }] };
      }
      throw new Error(`Invalid drawing must stop before this query: ${sql}`);
    },
    release() {},
  };
  const originalConnect = pool.connect;
  pool.connect = async () => client;
  t.after(() => { pool.connect = originalConnect; });

  await assert.rejects(
    saveScreen({
      screenId: 31,
      user: author,
      body: {
        revision_no: 5,
        title: 'Draft',
        tags: [],
        elements: [],
        screen_settings: {
          author_drawings: {
            strokes: [{
              id: 'stroke-1',
              color: '#123456',
              width: 4,
              points: [{ x: 20, y: 20 }, { x: 1921, y: 200 }],
            }],
          },
        },
      },
    }),
    (error) => error?.status === 422 && /outside the 1920×1080 canvas/i.test(error.message),
  );
});

test('missing required documents prevent the validated state', async (t) => {
  const client = {
    async query(text) {
      const sql = normalizedSql(text);
      if (['begin', 'rollback'].includes(sql)) return { rows: [] };
      if (sql.includes('from sessions') && sql.includes('for update')) {
        return { rows: [{ id: 41, client_id: 12, status: 'draft', revision_no: 2 }] };
      }
      if (sql.includes('from session_documents')) return { rows: [] };
      if (sql.includes('from screens')) return { rows: [{ id: 71, screen_number: 1, revision_no: 1 }] };
      if (sql.startsWith('insert into session_validations')) return { rows: [{ id: 1, is_valid: false }] };
      throw new Error(`Unhandled query: ${sql}`);
    },
    release() {},
  };
  const originalConnect = pool.connect;
  pool.connect = async () => client;
  t.after(() => { pool.connect = originalConnect; });

  await assert.rejects(
    submitSession({ sessionId: 41, user: author }),
    (error) => error?.status === 422 && error?.details?.some(
      (detail) => detail.code === 'SESSION_PLAN_MISSING',
    ),
  );
});
