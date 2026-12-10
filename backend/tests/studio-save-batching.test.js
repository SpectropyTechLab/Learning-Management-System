import test from 'node:test';
import assert from 'node:assert/strict';

process.env.JWT_SECRET ||= 'studio-save-batching-test-secret';
process.env.SUPABASE_URL ||= 'http://127.0.0.1:54321';
process.env.SUPABASE_SERVICE_KEY ||= 'test-only-service-key';

const { default: pool } = await import('../config/db.js');
const { saveScreen } = await import('../services/studioScreens.service.js');

const normalizeSql = (value) => String(value).replace(/\s+/g, ' ').trim().toLowerCase();
const author = { id: 8, role: 'content_authorizer', client_id: 12 };

const makeClient = (calls) => ({
  async query(text, params = []) {
    const sql = normalizeSql(text);
    calls.push({ sql, params });
    if (['begin', 'commit', 'rollback'].includes(sql)) return { rows: [] };
    if (sql.includes('from screens s join sessions se') && sql.includes('for update')) {
      return { rows: [{
        id: 31, session_id: 21, client_id: 12, title: 'Draft', layout_id: null,
        revision_no: 4, screen_settings_json: {}, session_status: 'draft',
        session_revision_no: 6,
      }] };
    }
    if (sql.startsWith('update screens set title')) {
      return { rows: [{
        id: 31, session_id: 21, client_id: 12, title: 'Batched', layout_id: null,
        revision_no: 5, screen_settings_json: {},
      }] };
    }
    if (sql.startsWith('delete from screen_elements')) return { rows: [] };
    if (sql.startsWith('insert into screen_elements')) return { rows: [] };
    if (sql.startsWith('delete from screen_tags')) return { rows: [] };
    if (sql.startsWith('insert into screen_tags')) return { rows: [] };
    if (sql.startsWith('update sessions set status')) {
      return { rows: [{ id: 21, status: 'draft', revision_no: 7 }] };
    }
    if (sql.includes('from screen_elements se')) return { rows: [] };
    if (sql.startsWith('select tag from screen_tags')) return { rows: [] };
    if (sql.includes('from screen_branches')) return { rows: [] };
    if (sql.includes('from screen_zoom_links')) return { rows: [] };
    throw new Error(`Unhandled query: ${sql}`);
  },
  release() {},
});

test('screen child writes stay constant from one to one hundred elements', async (t) => {
  const originalConnect = pool.connect;
  t.after(() => { pool.connect = originalConnect; });

  for (const elementCount of [1, 10, 25, 50, 100]) {
    const calls = [];
    pool.connect = async () => makeClient(calls);
    const elements = Array.from({ length: elementCount }, (_, index) => ({
      id: `text-${index + 1}`,
      type: 'text',
      content: { text: `Element ${index + 1}` },
      position: { x: index * 2, y: index * 2, width: 300, height: 120 },
    }));
    const tags = ['physics', 'motion', 'inertia', 'grade-9', 'iit'];

    await saveScreen({
      screenId: 31,
      user: author,
      body: { revision_no: 4, title: 'Batched', elements, tags },
    });

    const elementWrites = calls.filter(({ sql }) => sql.startsWith('insert into screen_elements'));
    const tagWrites = calls.filter(({ sql }) => sql.startsWith('insert into screen_tags'));
    assert.equal(elementWrites.length, 1, `${elementCount} elements should use one insert`);
    assert.equal(tagWrites.length, 1, `${elementCount} elements should use one tag insert`);
    assert.equal(JSON.parse(elementWrites[0].params[1]).length, elementCount);
    assert.equal(JSON.parse(tagWrites[0].params[1]).length, tags.length);
  }
});
