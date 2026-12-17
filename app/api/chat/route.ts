import { NextResponse } from 'next/server';
import { redis } from '@/lib/redis';
import { getCurrentUser } from '@/lib/auth/session';
import { canAccessModel } from '@/lib/auth/permissions';
import { getSettings } from '@/lib/auth/platformStore';
import { adapters } from '@/lib/ai/providerRegistry';
import { AVAILABLE_MODELS, type UnifiedMessage } from '@/lib/ai/types';
import { TOOLS, executeTool } from '@/lib/tools';

export const maxDuration = 60;

const FALLBACK = 'gemini-3.5-flash-lite';
const MAX_TOOL_ROUNDS = 5;
const MAX_HISTORY = 20;
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return fail('يجب تسجيل الدخول أولا', 401);

    const { prompt = '', image, model = 'gpt-4o-mini', sessionId } = await req.json();
    if (typeof prompt !== 'string' || prompt.length > 20000) return fail('رسالة غير صحيحة', 400);
    if (image && (typeof image !== 'string' || !image.startsWith('data:image/') || image.length > 4_000_000)) {
      return fail('صورة غير صحيحة أو كبيرة', 400);
    }
    if (!prompt.trim() && !image) return fail('اكتب رسالة', 400);
    if (typeof sessionId !== 'string' || !/^[\w-]{8,64}$/.test(sessionId)) return fail('جلسة غير صحيحة', 400);
    if (!Object.hasOwn(AVAILABLE_MODELS, model)) return fail('نموذج غير معروف', 400);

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
    const conversation: UnifiedMessage[] = [
      { role: 'system', content: 'أنت مساعد ذكي تحلل الصور وتستخدم الأدوات عند الحاجة.' },
      ...history,
      { role: 'user', content: text, image },
    ];

    let active: string = model;
    const generate = () =>
      adapters[AVAILABLE_MODELS[active].provider]({
        model: active,
        messages: conversation,
        tools: TOOLS,
        maxTokens: settings.maxTokensPerRequest,
      });

    // التبديل الاحتياطي قبل تنفيذ أي أداة فقط، حتى لا تختلط صيغ المزودين
    let response;
    try {
      response = await generate();
    } catch (error) {
      console.error(error);
      if (active === FALLBACK || !usable(FALLBACK)) throw error;
      active = FALLBACK;
      response = await generate();
    }

    for (let round = 0; response.toolCalls?.length; round++) {
      if (round >= MAX_TOOL_ROUNDS) return fail('تجاوز الطلب حد استدعاء الأدوات', 500);
      conversation.push({
        role: 'assistant',
        content: response.content,
        toolCalls: response.toolCalls,
        raw: response.raw,
      });
      for (const call of response.toolCalls) {
        conversation.push({
          role: 'tool',
          toolCallId: call.id,
          toolName: call.name,
          content: await executeTool(call.name, call.argumentsJson, user.id),
        });
      }
      response = await generate();
    }

    // يحفظ النص فقط: بلا صور ولا تفاصيل أدوات، ولمدة أسبوع
    const next: UnifiedMessage[] = [
      ...history,
      { role: 'user' as const, content: image ? `${text} [صورة مرفقة]` : text },
      { role: 'assistant' as const, content: response.content || '...' },
    ].slice(-MAX_HISTORY);
    await redis().set(key, next, { ex: 60 * 60 * 24 * 7 });

    return NextResponse.json({ result: response.content, modelUsed: active });
  } catch (error) {
    console.error(error);
    return fail('تعذر تنفيذ الطلب', 500);
  }
}
