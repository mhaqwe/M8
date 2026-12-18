'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import MediaCapture from '@/components/MediaCapture';
import { AVAILABLE_MODELS, DEFAULT_MODEL } from '@/lib/ai/types';

interface UiMessage { role: 'user' | 'assistant'; text: string; model?: string }

export default function Home() {
  const [sessionId, setSessionId] = useState('');
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [prompt, setPrompt] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [model, setModel] = useState(DEFAULT_MODEL);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const id = localStorage.getItem('ai_session_id') ?? crypto.randomUUID();
    localStorage.setItem('ai_session_id', id);
    setSessionId(id);
  }, []);

  function newSession() {
    const id = crypto.randomUUID();
    localStorage.setItem('ai_session_id', id);
    setSessionId(id);
    setMessages([]);
    setImage(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (loading || (!prompt.trim() && !image)) return;
    setMessages((m) => [...m, { role: 'user', text: prompt || '[صورة مرفقة]' }]);
    setLoading(true);
    try {
      const send = () => fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, image, model, sessionId }),
      });
      let res = await send();
      if (res.status === 401) {
        const guest = await fetch('/api/auth/guest', { method: 'POST' });
        if (!guest.ok) {
          window.location.href = '/login';
          return;
        }
        res = await send();
      }
      const data = await res.json();
      setMessages((m) => [...m, { role: 'assistant', text: data.result || data.error || 'لا يوجد رد', model: data.modelUsed }]);
      if (res.ok) {
        setPrompt('');
        setImage(null);
      }
    } catch {
      setMessages((m) => [...m, { role: 'assistant', text: 'حدث خطأ أثناء الاتصال' }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen max-w-2xl mx-auto p-6 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Nexus AI Hub</h1>
        <Link href="/login" className="text-sm underline">تسجيل الدخول</Link>
        <button type="button" onClick={newSession} className="text-sm bg-gray-200 px-3 py-1 rounded">جلسة جديدة</button>
      </div>
      <select value={model} onChange={(e) => setModel(e.target.value)} className="border rounded p-2">
        {Object.entries(AVAILABLE_MODELS).map(([id, m]) => <option key={id} value={id}>{m.label}</option>)}
      </select>
      <MediaCapture onCaptureFrame={setImage} />
      {image && (
        <div className="flex items-center gap-3">
          <img src={image} alt="لقطة ملتقطة" className="h-20 rounded border" />
          <button type="button" onClick={() => setImage(null)} className="text-red-600 text-sm underline">إزالة</button>
        </div>
      )}
      <div className="flex flex-col gap-3 border rounded p-4 min-h-48 max-h-96 overflow-y-auto">
        {messages.map((m, i) => (
          <div key={i} className={`p-3 rounded-lg ${m.role === 'user' ? 'bg-blue-600 text-white' : 'bg-gray-100'}`}>
            <p className="whitespace-pre-wrap text-sm">{m.text}</p>
            {m.model && <p className="text-xs opacity-60 mt-1">{m.model}</p>}
          </div>
        ))}
      </div>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <textarea className="border rounded p-2" rows={3} value={prompt} placeholder="اكتب رسالتك..."
          onChange={(e) => setPrompt(e.target.value)} />
        <button disabled={loading || !sessionId} className="bg-blue-600 text-white p-2 rounded disabled:opacity-50">
          {loading ? 'جاري التنفيذ...' : 'إرسال'}
        </button>
      </form>
    </main>
  );
}
