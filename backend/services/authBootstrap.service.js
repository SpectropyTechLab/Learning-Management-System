import { resolvePermissionsForUser } from '../middleware/auth.js';
import { enrichAuthUser } from './authUser.service.js';
import { resolveModuleVisibility } from './moduleVisibility.service.js';
import {
  isSchoolMembershipRole,
  loadSchoolMembershipContext,
} from './schoolMembershipContext.service.js';

export const grantedPermissionList = (permissions) => {
  if (permissions instanceof Map) {
    return [...permissions.entries()]
      .filter(([, granted]) => granted === true)
      .map(([permission]) => permission);
  }
  if (permissions instanceof Set) return [...permissions];
  if (Array.isArray(permissions)) return [...permissions];
  return [];
};

export const buildAuthBootstrap = async ({ user, clientId = user?.client_id ?? null, permissions }) => {
  if (!user?.id || !user?.role) {
    throw new Error('Authenticated user is required to build the auth bootstrap');
  }

  const [resolvedPermissions, schoolMembershipContext] = await Promise.all([
    permissions ?? resolvePermissionsForUser({ user, clientId }),
    isSchoolMembershipRole(user.role) ? loadSchoolMembershipContext(user) : Promise.resolve(null),
  ]);
  const [enrichedUser, moduleVisibility] = await Promise.all([
    enrichAuthUser(user, { schoolMembershipContext }),
    resolveModuleVisibility({ user, permissions: resolvedPermissions, schoolMembershipContext }),
  ]);

  return {
    user: enrichedUser,
    permissions: grantedPermissionList(resolvedPermissions),
    module_visibility: moduleVisibility,
  };
};
