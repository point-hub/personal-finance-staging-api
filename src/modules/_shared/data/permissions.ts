/**
 * Generates a list of application permissions.
 *
 * Permissions follow the format:
 * `<resource>:<action>`
 *
 * These permissions are used for authorization checks
 * to determine whether a user is allowed to perform
 * a specific action on a resource.
 *
 * @returns {string[]} An array of permission strings.
 *
 * @example
 * const perms = permissions();
 * [
 *   'users:create',
 *   'users:read',
 *   'users:update',
 *   'users:delete',
 * ]
 */
export const getPermissions = (): string[] => {
  const resources = {
    'administrator': ['module'],
    'users': ['module', 'read', 'create', 'update', 'delete'],
    'roles': ['module', 'read', 'create', 'update', 'delete'],
    'audit-logs': ['module', 'read', 'create', 'update', 'delete'],
    'master': ['module'],
    'master:suppliers': ['module', 'read', 'create', 'update', 'delete'],
    'master:customers': ['module', 'read', 'create', 'update', 'delete'],
    'master:allocations': ['module', 'read', 'create', 'update', 'delete'],
    'master:chart-of-accounts': ['module', 'read', 'create', 'update', 'delete', 'approval', 'private'],
    'finance': ['module'],
    'finance:bank-payments': ['module', 'read', 'create', 'update', 'delete', 'approval'],
    'finance:cash-payments': ['module', 'read', 'create', 'update', 'delete', 'approval'],
    'finance:bank-report': ['module', 'read', 'reconcile'],
    'finance:cash-report': ['module', 'read', 'reconcile'],
    'finance:allocation-report': ['module', 'read'],
    'accounting': ['module'],
    'accounting:general-ledger': ['module', 'read'],
    'accounting:journals': ['module', 'read'],
  };

  return Object.entries(resources).flatMap(([resource, actions]) =>
    actions.map(action => `${resource}:${action}`),
  );
};
