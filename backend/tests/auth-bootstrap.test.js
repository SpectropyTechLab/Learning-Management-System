import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

process.env.JWT_SECRET ||= 'auth-bootstrap-test-secret';

const { default: pool } = await import('../config/db.js');
const { hashPassword } = await import('../utils/hash.js');
const { login } = await import('../services/auth.service.js');
const { invalidatePermissionCacheForUser } = await import('../middleware/auth.js');
const { buildAuthBootstrap } = await import('../services/authBootstrap.service.js');

const normalizeSql = (value) => String(value).replace(/\s+/g, ' ').trim().toLowerCase();

const makeRes = () => ({
  statusCode: 200,
  body: null,
  cookies: [],
  headers: new Map(),
  status(code) { this.statusCode = code; return this; },
  json(payload) { this.body = payload; return this; },
  cookie(name, value, options) { this.cookies.push({ name, value, options }); return this; },
  setHeader(name, value) { this.headers.set(String(name).toLowerCase(), value); return this; },
});

test('successful login returns the complete canonical auth bootstrap', async (t) => {
  const passwordHash = await hashPassword('correct horse battery staple');
  const originalQuery = pool.query;
  const calls = [];
  pool.query = async (text, params = []) => {
    const sql = normalizeSql(text);
    calls.push({ sql, params });
    if (sql.includes('from users') && sql.includes('where email = $1')) {
      return { rows: [{
        id: 501, email: 'author@example.test', full_name: 'Author',
        role: 'content_authorizer', client_id: 17, user_id: 'AUTHOR-501',
        password_hash: passwordHash,
      }] };
    }
    if (sql.startsWith('update users set last_login_at')) return { rows: [] };
    if (sql.startsWith('insert into refresh_tokens')) return { rows: [] };
    if (sql.includes('from role_permissions')) {
      return { rows: [
        { permission: 'courses.read', granted: true, client_id: null },
        { permission: 'questions.read', granted: false, client_id: null },
        { permission: 'exams.read', granted: true, client_id: null },
      ] };
    }
    if (sql.includes('from user_permissions')) {
      return { rows: [{ permission: 'questions.read', granted: true }] };
    }
    if (sql.includes('from clients')) return { rows: [{ name: 'Spectropy Platform' }] };
    throw new Error(`Unexpected query: ${sql}`);
  };
  t.after(() => {
    pool.query = originalQuery;
    invalidatePermissionCacheForUser(501);
  });

  const req = {
    body: { email: 'AUTHOR@example.test', password: 'correct horse battery staple' },
    headers: { 'user-agent': 'node-test' },
    ip: '127.0.0.1',
  };
  const res = makeRes();
  await login(req, res);

  assert.equal(res.statusCode, 200);
  assert.equal(typeof res.body.token, 'string');
  assert.equal(res.body.user.client_name, 'Spectropy Platform');
  assert.deepEqual(res.body.permissions.sort(), ['courses.read', 'exams.read', 'questions.read']);
  assert.deepEqual(res.body.module_visibility, {
    courses: true,
    question_bank: true,
    exams: true,
    teaching_sessions: false,
  });
  assert.equal(res.cookies.length, 2);
  assert.equal(calls.filter(({ sql }) => sql.includes('from role_permissions')).length, 1);
  assert.equal(calls.filter(({ sql }) => sql.includes('from user_permissions')).length, 1);
});

test('canonical bootstrap preserves tenant permission overrides and school visibility', async (t) => {
  const originalQuery = pool.query;
  const calls = [];
  pool.query = async (text, params = []) => {
    const sql = normalizeSql(text);
    calls.push({ sql, params });
    if (sql.includes('from role_permissions')) {
      assert.deepEqual(params, ['teacher', 42]);
      assert.match(sql, /client_id = \$2/);
      assert.doesNotMatch(sql, /client_id is null/);
      return { rows: [
        { permission: 'courses.read', granted: true, client_id: 42 },
        { permission: 'questions.read', granted: true, client_id: 42 },
        { permission: 'exams.read', granted: true, client_id: 42 },
        { permission: 'teaching_sessions.read_own', granted: true, client_id: 42 },
      ] };
    }
    if (sql.includes('from user_permissions')) {
      return { rows: [{ permission: 'exams.read', granted: false }] };
    }
    if (sql.includes('from clients')) return { rows: [{ name: 'Tenant 42' }] };
    if (sql.includes('from school_memberships')) {
      assert.deepEqual(params, [502]);
      return { rows: [{
        school_id: 9,
        role_scope: 'teacher',
        is_primary: true,
        id: 91,
        school_name: 'Example School',
      }] };
    }
    if (sql.includes('from course_school_assignments')) return { rows: [{ '?column?': 1 }] };
    if (sql.includes('from question_bank_school_assignments')) return { rows: [{ '?column?': 1 }] };
    throw new Error(`Unexpected query: ${sql}`);
  };
  t.after(() => {
    pool.query = originalQuery;
    invalidatePermissionCacheForUser(502);
  });

  const result = await buildAuthBootstrap({
    user: {
      id: 502, email: 'teacher@example.test', full_name: 'Teacher',
      role: 'teacher', client_id: 42, user_id: 'TEACHER-502',
    },
  });

  assert.equal(result.user.client_name, 'Tenant 42');
  assert.equal(result.user.school_name, 'Example School');
  assert.equal(result.permissions.includes('exams.read'), false);
  assert.deepEqual(result.module_visibility, {
    courses: true,
    question_bank: true,
    exams: false,
    teaching_sessions: true,
  });
  assert.equal(calls.filter(({ sql }) => sql.includes('from school_memberships')).length, 1);
});

test('frontend skips immediate auth refresh only for a complete login bootstrap', () => {
  const source = fs.readFileSync(
    new URL('../../frontend/src/features/auth/hooks/useAuth.tsx', import.meta.url),
    'utf8',
  );
  assert.match(source, /skipNextTokenBootstrapRef\.current = Boolean\(hasCompleteBootstrap\)/);
  assert.match(source, /if \(skipNextTokenBootstrapRef\.current\)/);
  assert.match(source, /await refreshUser\(\)/);
});
