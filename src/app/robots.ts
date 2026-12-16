import type { MetadataRoute } from 'next';

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://tareeq-rouge.vercel.app';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/transit-map'],
        disallow: ['/api/', '/admin', '/reviewer', '/auth/', '/profile', '/onboarding'],
      },
    ],
    sitemap: `${BASE_URL}/sitemap.xml`,
  };
}
