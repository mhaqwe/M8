import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Nexus AI Hub',
  description: 'منصة الذكاء الاصطناعي الموحدة',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body className="bg-white text-black">{children}</body>
    </html>
  );
}
