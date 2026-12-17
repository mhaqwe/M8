import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getCurrentUser } from '@/lib/auth/session';
import { hasPermission, ROLES } from '@/lib/auth/permissions';
import * as store from '@/lib/auth/platformStore';

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function GET() {
  const me = await getCurrentUser();
  if (!me) return fail('يجب تسجيل الدخول', 401);
  if (!hasPermission(me, 'users:read')) return fail('ليس لديك صلاحية', 403);
  return NextResponse.json({
    currentUser: me,
    users: await store.listUsers(),
    settings: await store.getSettings(),
    auditLogs: await store.getAuditLogs(),
  });
}

export async function POST(req: Request) {
  const me = await getCurrentUser();
  if (!me) return fail('يجب تسجيل الدخول', 401);
  const body = await req.json();

  if (body.action === 'UPSERT_USER') {
    if (!hasPermission(me, 'users:manage_roles')) return fail('ليس لديك صلاحية', 403);
    const email = String(body.email ?? '').toLowerCase().trim();
    if (!email.includes('@') || !ROLES.includes(body.role)) return fail('بيانات غير صحيحة', 400);
    if (email === store.superAdminEmail()) return fail('حساب المدير الرئيسي لا يعدل من هنا', 403);

    const existing = await store.getUser(email);
    const privileged = (role?: string) => role === 'SUPER_ADMIN' || role === 'ADMIN';
    // المشرف لا يمنح ولا يعدل الأدوار الإدارية
    if (me.role !== 'SUPER_ADMIN' && (privileged(body.role) || privileged(existing?.role))) {
      return fail('هذا الإجراء للمدير الأعلى فقط', 403);
    }

    const password = String(body.password ?? '');
    if (password && password.length < 10) return fail('كلمة المرور 10 أحرف على الأقل', 400);
    if (!password && !existing?.passwordHash) return fail('أدخل كلمة مرور للمستخدم الجديد', 400);

    await store.saveUser({
      id: existing?.id ?? crypto.randomUUID(),
      email,
      name: String(body.name || existing?.name || email.split('@')[0]),
      role: body.role,
      status: body.status === 'SUSPENDED' ? 'SUSPENDED' : 'ACTIVE',
      passwordHash: password ? await bcrypt.hash(password, 12) : existing?.passwordHash,
    });
    await store.logAudit(me.email, `UPSERT_USER:${body.role}`, email);
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'TOGGLE_PROVIDER' || body.action === 'TOGGLE_MAINTENANCE') {
    if (!hasPermission(me, 'settings:system_write')) return fail('ليس لديك صلاحية', 403);
    const settings = await store.getSettings();
    if (body.action === 'TOGGLE_MAINTENANCE') {
      settings.maintenanceMode = !settings.maintenanceMode;
    } else {
      const p = body.provider as keyof typeof settings.enabledProviders;
      if (!['openai', 'gemini', 'anthropic'].includes(p)) return fail('مزود غير معروف', 400);
      settings.enabledProviders[p] = !settings.enabledProviders[p];
    }
    await store.saveSettings(settings);
    await store.logAudit(me.email, body.action, body.provider ?? 'system');
    return NextResponse.json({ settings });
  }

  return fail('إجراء غير مدعوم', 400);
}
