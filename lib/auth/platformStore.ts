import { redis } from '../redis';
import type { PlatformUser } from './permissions';

export type StoredUser = PlatformUser & { passwordHash?: string };

export interface PlatformSettings {
  platformName: string;
  enabledProviders: { openai: boolean; gemini: boolean; anthropic: boolean };
  maxTokensPerRequest: number;
  maintenanceMode: boolean;
}

const DEFAULT_SETTINGS: PlatformSettings = {
  platformName: 'Nexus AI Hub',
  enabledProviders: { openai: true, gemini: true, anthropic: true },
  maxTokensPerRequest: 4096,
  maintenanceMode: false,
};

// Without SUPER_ADMIN_EMAIL there is simply no super admin; other logins keep working.
const configuredAdminEmail = () => process.env.SUPER_ADMIN_EMAIL?.toLowerCase().trim() || null;
export const superAdminEmail = configuredAdminEmail;

export async function getUser(email: string): Promise<StoredUser | null> {
  const key = email.toLowerCase().trim();
  if (key && key === configuredAdminEmail()) {
    return { id: 'usr_super_admin', email: key, name: 'مدير النظام', role: 'SUPER_ADMIN', status: 'ACTIVE' };
  }
  return redis().hget<StoredUser>('users', key);
}

export async function saveUser(user: StoredUser) {
  await redis().hset('users', { [user.email]: user });
}

export function publicUser({ passwordHash: _, ...user }: StoredUser): PlatformUser {
  return user;
}

export async function listUsers(): Promise<PlatformUser[]> {
  const stored = (await redis().hgetall<Record<string, StoredUser>>('users')) ?? {};
  const adminEmail = configuredAdminEmail();
  const admin = adminEmail ? await getUser(adminEmail) : null;
  return [...(admin ? [admin] : []), ...Object.values(stored)].map(publicUser);
}

export async function getSettings(): Promise<PlatformSettings> {
  return { ...DEFAULT_SETTINGS, ...(await redis().get<Partial<PlatformSettings>>('settings')) };
}

export async function saveSettings(settings: PlatformSettings) {
  await redis().set('settings', settings);
}

export async function logAudit(actor: string, action: string, target: string) {
  await redis().lpush('audit', { at: new Date().toISOString(), actor, action, target });
  await redis().ltrim('audit', 0, 199);
}

export function getAuditLogs() {
  return redis().lrange<{ at: string; actor: string; action: string; target: string }>('audit', 0, 49);
}
