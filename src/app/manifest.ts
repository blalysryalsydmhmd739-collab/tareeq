import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'طريق — دليل الوصول الشامل بالإسكندرية',
    short_name: 'طريق',
    description:
      'خريطة وتطبيق إمكانية الوصول الشامل للأماكن والمواصلات والمواقف المجهزة في الإسكندرية.',
    start_url: '/',
    display: 'standalone',
    dir: 'rtl',
    lang: 'ar',
    background_color: '#F8FAFC',
    theme_color: '#0B4F4A',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  };
}
