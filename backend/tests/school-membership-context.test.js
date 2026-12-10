import assert from 'node:assert/strict';
import test from 'node:test';
import pool from '../config/db.js';
import { loadSchoolMembershipContext } from '../services/schoolMembershipContext.service.js';

const normalizeSql = (value) => String(value).replace(/\s+/g, ' ').trim().toLowerCase();

test('school membership context preserves primary display order and role-scoped tenant IDs', async (t) => {
  const originalQuery = pool.query;
  pool.query = async (text, params = []) => {
    const sql = normalizeSql(text);
    assert.match(sql, /sm\.status = 'active'/);
    assert.deepEqual(params, [700]);
    return { rows: [
      { school_id: 21, role_scope: 'admin', is_primary: true, id: 2, school_name: 'Primary School' },
      { school_id: 22, role_scope: 'teacher', is_primary: false, id: 3, school_name: 'Other School' },
      { school_id: 23, role_scope: 'school_owner', is_primary: false, id: 4, school_name: 'Owned School' },
      { school_id: 23, role_scope: 'school_owner', is_primary: false, id: 5, school_name: 'Owned School' },
    ] };
  };
  t.after(() => { pool.query = originalQuery; });

  const context = await loadSchoolMembershipContext({ id: 700, role: 'school_owner' });
  assert.deepEqual(context, {
    schoolName: 'Primary School',
    moduleSchoolIds: [21, 23],
  });
});

test('batch fallback supplies a display name without granting school module scope', async (t) => {
  const originalQuery = pool.query;
  const calls = [];
  pool.query = async (text, params = []) => {
    const sql = normalizeSql(text);
    calls.push(sql);
    assert.deepEqual(params, [701]);
    if (sql.includes('from school_memberships')) return { rows: [] };
    if (sql.includes('from batch_members')) return { rows: [{ school_name: 'Batch School' }] };
    throw new Error(`Unexpected query: ${sql}`);
  };
  t.after(() => { pool.query = originalQuery; });

  const context = await loadSchoolMembershipContext({ id: 701, role: 'teacher' });
  assert.deepEqual(context, { schoolName: 'Batch School', moduleSchoolIds: [] });
  assert.equal(calls.filter((sql) => sql.includes('from school_memberships')).length, 1);
});

test('student membership provides display context but never expands module assignment scope', async (t) => {
  const originalQuery = pool.query;
  pool.query = async () => ({ rows: [{
    school_id: 30,
    role_scope: 'student',
    is_primary: true,
    id: 1,
    school_name: 'Student School',
  }] });
  t.after(() => { pool.query = originalQuery; });

  const context = await loadSchoolMembershipContext({ id: 702, role: 'student' });
  assert.deepEqual(context, { schoolName: 'Student School', moduleSchoolIds: [] });
});
