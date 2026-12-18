export type UserRole = 'SUPER_ADMIN' | 'ADMIN' | 'EDITOR' | 'USER';
export const ROLES: UserRole[] = ['SUPER_ADMIN', 'ADMIN', 'EDITOR', 'USER'];

export type Permission = 'users:read' | 'users:manage_roles' | 'settings:system_write' | 'audit:view';

export interface PlatformUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  status: 'ACTIVE' | 'SUSPENDED';
}

const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  SUPER_ADMIN: ['users:read', 'users:manage_roles', 'settings:system_write', 'audit:view'],
  ADMIN: ['users:read', 'users:manage_roles', 'audit:view'],
  EDITOR: [],
  USER: [],
};

const BASIC_MODELS = ['openai/gpt-5.4-mini', 'google/gemini-3.5-flash-lite'];

export function hasPermission(user: PlatformUser, permission: Permission) {
  return user.status === 'ACTIVE' && ROLE_PERMISSIONS[user.role].includes(permission);
}

export function canAccessModel(user: PlatformUser, model: string) {
  return user.role !== 'USER' || BASIC_MODELS.includes(model);
}
