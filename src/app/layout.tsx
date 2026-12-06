import type { Metadata } from 'next';
import { Cairo, IBM_Plex_Sans_Arabic } from 'next/font/google';
import { Providers } from '@/components/Providers';
import './globals.css';

const cairo = Cairo({
  subsets: ['arabic', 'latin'],
  variable: '--font-cairo',
  display: 'swap',
});

const ibmPlexArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-ibm-plex-arabic',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'طريق — خريطة الوصول الشامل',
  description:
    'منصة عربية تساعد الأشخاص ذوي الإعاقة على اكتشاف الأماكن المهيأة بالكامل أو جزئياً ومواقف السيارات المخصصة عبر خرائط جوجل.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className={`${cairo.variable} ${ibmPlexArabic.variable}`}
    >
      <body className="font-sans antialiased">
        <a
          href="#main-content"
          aria-label="تخطي إلى المحتوى الرئيسي"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:right-4 focus:z-50 focus:inline-flex focus:min-h-12 focus:min-w-12 focus:items-center focus:justify-center focus:rounded-full focus:bg-[#111111] focus:px-5 focus:py-3 focus:text-base focus:font-bold focus:text-white focus:shadow-lg"
        >
          تخطي إلى المحتوى الرئيسي
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
