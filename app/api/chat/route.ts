import { NextResponse } from 'next/server';
import { redis } from '@/lib/redis';
import { getCurrentUser } from '@/lib/auth/session';
import { canAccessModel } from '@/lib/auth/permissions';
import { getSettings } from '@/lib/auth/platformStore';
import { generateWithGateway } from '@/lib/ai/gateway';
import { AVAILABLE_MODELS, DEFAULT_MODEL, FALLBACK_MODEL, type UnifiedMessage } from '@/lib/ai/types';

export const maxDuration = 60;

const MAX_HISTORY = 20;
const INSTRUCTIONS = 'أنت مساعد ذكي تحلل الصور وتستخدم الأدوات عند الحاجة.';
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return fail('يجب تسجيل الدخول أولا', 401);

    const { prompt = '', image, model = DEFAULT_MODEL, sessionId } = await req.json();
    if (typeof prompt !== 'string' || prompt.length > 20000) return fail('رسالة غير صحيحة', 400);
    if (image && (typeof image !== 'string' || !image.startsWith('data:image/') || image.length > 4_000_000)) {
      return fail('صورة غير صحيحة أو كبيرة', 400);
    }
    if (!prompt.trim() && !image) return fail('اكتب رسالة', 400);
    if (typeof sessionId !== 'string' || !/^[\w-]{8,64}$/.test(sessionId)) return fail('جلسة غير صحيحة', 400);
    if (typeof model !== 'string' || !Object.hasOwn(AVAILABLE_MODELS, model)) return fail('نموذج غير معروف', 400);

    const settings = await getSettings();
    if (settings.maintenanceMode && user.role !== 'SUPER_ADMIN') return fail('المنصة في وضع الصيانة', 503);

    const usable = (m: string) =>
      canAccessModel(user, m) && settings.enabledProviders[AVAILABLE_MODELS[m].provider];
    if (!usable(model)) return fail('هذا النموذج غير متاح لك', 403);

    // حد الاستخدام: 30 رسالة في الدقيقة لكل مستخدم
    const rateKey = `rate:${user.id}:${Math.floor(Date.now() / 60000)}`;
    const count = await redis().incr(rateKey);
    if (count === 1) await redis().expire(rateKey, 60);
    if (count > 30) return fail('طلبات كثيرة، انتظر دقيقة', 429);

    // المفتاح مرتبط بالمستخدم، فلا يقرأ أحد جلسة غيره
    const key = `chat:${user.id}:${sessionId}`;
    const history = (await redis().get<UnifiedMessage[]>(key)) ?? [];
    const text = prompt.trim() || 'صف ما تراه في هذه الصورة.';

    let toolExecuted = false;
    const generate = (activeModel: string) =>
      generateWithGateway({
        model: activeModel,
        instructions: INSTRUCTIONS,
        history,
        prompt: text,
        image,
        maxTokens: settings.maxTokensPerRequest,
        userId: user.id,
        onToolExecuted: () => {
          toolExecuted = true;
        },
      });

    // التبديل الاحتياطي فقط إذا لم تُنفذ أي أداة، حتى لا تتكرر آثارها
    let active = model;
    let reply: string;
    try {
      reply = await generate(active);
    } catch (error) {
      console.error(error);
      if (toolExecuted || active === FALLBACK_MODEL || !usable(FALLBACK_MODEL)) throw error;
      active = FALLBACK_MODEL;
      reply = await generate(active);
    }

    // يحفظ النص فقط: بلا صور ولا تفاصيل أدوات، ولمدة أسبوع
    const next: UnifiedMessage[] = [
      ...history,
      { role: 'user' as const, content: image ? `${text} [صورة مرفقة]` : text },
      { role: 'assistant' as const, content: reply || '...' },
    ].slice(-MAX_HISTORY);
    await redis().set(key, next, { ex: 60 * 60 * 24 * 7 });

    return NextResponse.json({ result: reply, modelUsed: active });
  } catch (error) {
    console.error(error);
    return fail('تعذر تنفيذ الطلب', 500);
  }
}
