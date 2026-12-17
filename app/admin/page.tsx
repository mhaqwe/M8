'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type { PlatformUser } from '@/lib/auth/permissions';

interface Data {
  currentUser: PlatformUser;
  users: PlatformUser[];
  settings: { maintenanceMode: boolean; enabledProviders: Record<string, boolean> };
  auditLogs: { at: string; actor: string; action: string; target: string }[];
}

const EMPTY = { email: '', name: '', password: '', role: 'USER', status: 'ACTIVE' };

export default function Admin() {
  const [data, setData] = useState<Data | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/admin');
    if (res.status === 401) {
      window.location.href = '/login';
      return;
    }
    const json = await res.json();
    if (res.ok) setData(json);
    else setMessage(json.error);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function act(body: object) {
    const res = await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    setMessage(res.ok ? 'تم الحفظ' : (await res.json()).error);
    await load();
    return res.ok;
  }

  if (!data) return <p className="p-8">{message || 'جاري التحميل...'}</p>;

  const field = (key: keyof typeof EMPTY, type: string, label: string) => (
    <input type={type} placeholder={label} value={form[key]} className="border rounded p-2"
      onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
  );

  return (
    <main className="max-w-4xl mx-auto p-6 space-y-6">
      <h1 className="text-2xl font-bold">لوحة الإدارة</h1>
      <Link href="/" className="underline">العودة للمحادثة</Link>
      {message && <p className="p-3 bg-gray-100 rounded">{message}</p>}

      <section className="flex flex-wrap gap-2">
        {Object.entries(data.settings.enabledProviders).map(([p, on]) => (
          <button key={p} onClick={() => act({ action: 'TOGGLE_PROVIDER', provider: p })} className="border rounded px-3 py-2">
            {p}: {on ? 'مفعل' : 'معطل'}
          </button>
        ))}
        <button onClick={() => act({ action: 'TOGGLE_MAINTENANCE' })} className="border rounded px-3 py-2">
          الصيانة: {data.settings.maintenanceMode ? 'مفعلة' : 'متوقفة'}
        </button>
      </section>

      <form className="grid gap-2 sm:grid-cols-2"
        onSubmit={async (e) => { e.preventDefault(); if (await act({ action: 'UPSERT_USER', ...form })) setForm(EMPTY); }}>
        {field('email', 'email', 'البريد الإلكتروني')}
        {field('name', 'text', 'الاسم')}
        {field('password', 'password', 'كلمة المرور (10 أحرف على الأقل)')}
        <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="border rounded p-2">
          {['USER', 'EDITOR', 'ADMIN', 'SUPER_ADMIN'].map((r) => <option key={r}>{r}</option>)}
        </select>
        <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="border rounded p-2">
          <option value="ACTIVE">نشط</option>
          <option value="SUSPENDED">موقوف</option>
        </select>
        <button className="bg-gray-900 text-white rounded p-2">إضافة / تحديث</button>
      </form>

      <ul className="divide-y">
        {data.users.map((u) => <li key={u.id} className="py-2">{u.name} — {u.email} — {u.role} — {u.status}</li>)}
      </ul>

      <h2 className="font-bold">سجل العمليات</h2>
      <ul className="text-xs space-y-1">
        {data.auditLogs.map((l, i) => <li key={i} dir="ltr">{l.at} | {l.actor} | {l.action} | {l.target}</li>)}
      </ul>
    </main>
  );
}
