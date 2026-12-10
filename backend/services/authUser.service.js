import { query as dbQuery } from '../repositories/db.repository.js';
import {
  isSchoolMembershipRole,
  loadSchoolMembershipContext,
} from './schoolMembershipContext.service.js';

const normalizeNullableText = (value) => {
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim();
  return trimmed.length > 0 ? trimmed : null;
};

const loadClientName = async (clientId) => {
  if (!clientId) return null;

  const result = await dbQuery(
    `SELECT name
     FROM clients
     WHERE id = $1
     LIMIT 1`,
    [clientId]
  );

  return normalizeNullableText(result.rows[0]?.name);
};

export const enrichAuthUser = async (user, { schoolMembershipContext } = {}) => {
  if (!user) return user;

  const [clientName, resolvedSchoolContext] = await Promise.all([
    loadClientName(user.client_id),
    isSchoolMembershipRole(user.role)
      ? (schoolMembershipContext
          ? Promise.resolve(schoolMembershipContext)
          : loadSchoolMembershipContext(user))
      : Promise.resolve(null),
  ]);

  return {
    ...user,
    client_name: clientName,
    school_name: resolvedSchoolContext?.schoolName ?? null,
  };
};
