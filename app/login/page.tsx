'use client';

import { useState } from 'react';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (res.ok) window.location.href = '/';
    else setError((await res.json()).error);
  }

  async function guest() {
    const res = await fetch('/api/auth/guest', { method: 'POST' });
    if (res.ok) window.location.href = '/';
    else setError((await res.json()).error);
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-sm flex flex-col gap-3">
        <h1 className="text-2xl font-bold">تسجيل الدخول</h1>
        <input className="border rounded p-2" type="email" required placeholder="البريد الإلكتروني"
          value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="border rounded p-2" type="password" required placeholder="كلمة المرور"
          value={password} onChange={(e) => setPassword(e.target.value)} />
        <button className="bg-blue-600 text-white rounded p-2">دخول</button>
        <button type="button" onClick={guest} className="border rounded p-2">دخول كضيف بدون حساب</button>
        {error && <p className="text-red-600 text-sm">{error}</p>}
      </form>
    </main>
  );
}
