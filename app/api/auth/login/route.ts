import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { createHash, timingSafeEqual } from 'crypto';
import { redis } from '@/lib/redis';
import { requireEnv } from '@/lib/env';
import { getUser, logAudit, publicUser } from '@/lib/auth/platformStore';
import { COOKIE_NAME, createSessionToken } from '@/lib/auth/session';

const sha = (s: string) => createHash('sha256').update(s).digest();

export async function POST(req: Request) {
  try {
    const { email, password } = await req.json();
    if (typeof email !== 'string' || typeof password !== 'string') {
      return NextResponse.json({ error: 'بيانات ناقصة' }, { status: 400 });
    }

    // حد المحاولات: 10 كل ربع ساعة لكل بريد وعنوان IP
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0] ?? 'local';
    const key = `login:${ip}:${email.toLowerCase().trim()}`;
    const attempts = await redis().incr(key);
    if (attempts === 1) await redis().expire(key, 900);
    if (attempts > 10) {
      return NextResponse.json({ error: 'محاولات كثيرة، انتظر قليلا' }, { status: 429 });
    }

    const user = await getUser(email);
    let ok = false;
    if (user?.role === 'SUPER_ADMIN' && !user.passwordHash) {
      ok = timingSafeEqual(sha(password), sha(requireEnv('SUPER_ADMIN_PASSWORD')));
    } else if (user?.passwordHash) {
      ok = await bcrypt.compare(password, user.passwordHash);
    }
    if (!user || !ok || user.status !== 'ACTIVE') {
      return NextResponse.json({ error: 'بيانات الدخول غير صحيحة' }, { status: 401 });
    }

    await logAudit(user.email, 'LOGIN', user.email);
    const res = NextResponse.json({ user: publicUser(user) });
    res.cookies.set(COOKIE_NAME, await createSessionToken(user.email), {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 });
  }
}
