// Control de permisos por rol (3.2 Seguridad / 3.1 Roles de usuario)
export const ROLES = { CITIZEN: 'ciudadano', ADMIN: 'admin' };

const PERMISSIONS = {
  [ROLES.CITIZEN]: ['report:create', 'report:edit:own', 'report:delete:own', 'report:view:own'],
  [ROLES.ADMIN]: [
    'report:create', 'report:edit:own', 'report:delete:own', 'report:view:own',
    'report:edit:any', 'report:delete:any', 'report:view:any',
    'user:view:any', 'user:update:any', 'user:delete:any',
  ],
};

export const can = (role, permission) =>
  (PERMISSIONS[role] || PERMISSIONS[ROLES.CITIZEN]).includes(permission);

