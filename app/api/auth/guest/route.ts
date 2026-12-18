import { NextResponse } from 'next/server';
import { redis } from '@/lib/redis';
import { COOKIE_NAME, createGuestToken } from '@/lib/auth/session';

export async function POST(req: Request) {
  try {
    // حد إنشاء جلسات الضيوف: 20 كل ساعة لكل عنوان IP
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0] ?? 'local';
    const key = `guest:${ip}`;
    const count = await redis().incr(key);
    if (count === 1) await redis().expire(key, 3600);
    if (count > 20) return NextResponse.json({ error: 'محاولات كثيرة، انتظر قليلا' }, { status: 429 });

    const res = NextResponse.json({ ok: true });
    res.cookies.set(COOKIE_NAME, await createGuestToken(crypto.randomUUID()), {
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
