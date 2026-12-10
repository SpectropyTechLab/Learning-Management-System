import { query as dbQuery } from '../repositories/db.repository.js';

const SCHOOL_ROLES = new Set(['school_owner', 'teacher', 'student']);
const SCHOOL_OWNER_ROLE_SCOPES = new Set(['school_owner', 'admin']);
const TEACHER_ROLE_SCOPES = new Set(['teacher']);

const normalizeNullableText = (value) => {
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim();
  return trimmed.length > 0 ? trimmed : null;
};

const visibleRoleScopes = (role) => {
  if (role === 'teacher') return TEACHER_ROLE_SCOPES;
  if (role === 'school_owner') return SCHOOL_OWNER_ROLE_SCOPES;
  return new Set();
};

export const isSchoolMembershipRole = (role) => SCHOOL_ROLES.has(String(role));

export const loadSchoolMembershipContext = async (user) => {
  if (!user?.id || !isSchoolMembershipRole(user.role)) {
    return { schoolName: null, moduleSchoolIds: [] };
  }

  const membershipResult = await dbQuery(
    `SELECT sm.school_id, sm.role_scope, sm.is_primary, sm.id, s.name AS school_name
     FROM school_memberships sm
     JOIN schools s ON s.id = sm.school_id
     WHERE sm.user_id = $1
       AND sm.status = 'active'
     ORDER BY sm.is_primary DESC NULLS LAST, sm.id ASC`,
    [user.id]
  );

  const memberships = membershipResult.rows ?? [];
  const scopes = visibleRoleScopes(user.role);
  const moduleSchoolIds = [...new Set(
    memberships
      .filter((row) => scopes.has(String(row.role_scope)))
      .map((row) => Number(row.school_id))
      .filter(Number.isInteger)
  )];
  const membershipSchoolName = normalizeNullableText(memberships[0]?.school_name);
  if (membershipSchoolName) {
    return { schoolName: membershipSchoolName, moduleSchoolIds };
  }

  const batchResult = await dbQuery(
    `SELECT s.name AS school_name
     FROM batch_members bm
     JOIN batches b ON b.id = bm.batch_id
     JOIN schools s ON s.id = b.school_id
     WHERE bm.user_id = $1
     ORDER BY bm.is_primary DESC NULLS LAST, bm.id ASC
     LIMIT 1`,
    [user.id]
  );

  return {
    schoolName: normalizeNullableText(batchResult.rows[0]?.school_name),
    moduleSchoolIds,
  };
};
