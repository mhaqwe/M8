'use client';

import { useEffect, useRef, useState } from 'react';

export default function MediaCapture({ onCaptureFrame }: { onCaptureFrame: (img: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream;
    return () => stream?.getTracks().forEach((t) => t.stop());
  }, [stream]);

  async function start(screen: boolean) {
    try {
      setError('');
      const media = screen
        ? await navigator.mediaDevices.getDisplayMedia({ video: true })
        : await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      media.getVideoTracks()[0].onended = () => setStream(null);
      setStream(media);
    } catch {
      setError('تعذر الوصول. تأكد من منح الإذن في المتصفح.');
    }
  }

  function capture() {
    const video = videoRef.current;
    if (!video?.videoWidth) return;
    // تصغير اللقطة يقلل التكلفة وحجم الطلب
    const scale = Math.min(1, 1280 / video.videoWidth);
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth * scale;
    canvas.height = video.videoHeight * scale;
    canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
    onCaptureFrame(canvas.toDataURL('image/jpeg', 0.8));
  }

  return (
    <div className="flex flex-col gap-3 border p-4 rounded-lg">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => start(false)} className="bg-emerald-600 text-white px-4 py-2 rounded">تشغيل الكاميرا</button>
        <button type="button" onClick={() => start(true)} className="bg-indigo-600 text-white px-4 py-2 rounded">مشاركة الشاشة</button>
        {stream && (
          <>
            <button type="button" onClick={capture} className="bg-amber-600 text-white px-4 py-2 rounded">التقاط لقطة</button>
            <button type="button" onClick={() => setStream(null)} className="bg-red-600 text-white px-4 py-2 rounded">إيقاف البث</button>
          </>
        )}
      </div>
      {error && <p className="text-red-600 text-sm">{error}</p>}
      <video ref={videoRef} autoPlay playsInline muted className={stream ? 'w-full max-h-80 bg-black rounded' : 'hidden'} />
    </div>
  );
}
