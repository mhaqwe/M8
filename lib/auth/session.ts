import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { requireEnv } from '../env';
import { getUser, publicUser } from './platformStore';
import type { PlatformUser } from './permissions';

export const COOKIE_NAME = 'ai_platform_session';

const secret = () => new TextEncoder().encode(requireEnv('AUTH_SECRET'));

export function createSessionToken(email: string) {
  return new SignJWT({ email })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(secret());
}

export async function getCurrentUser(): Promise<PlatformUser | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ['HS256'] });
    // الدور والحالة يُقرآن من قاعدة البيانات في كل طلب
    const user = await getUser(String(payload.email));
    return user && user.status === 'ACTIVE' ? publicUser(user) : null;
  } catch {
    return null;
  }
}
