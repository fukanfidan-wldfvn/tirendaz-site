import { defineConfig, passthroughImageService } from 'astro/config';
import node from '@astrojs/node';

export default defineConfig({
  devToolbar: { enabled: false },
  ...(process.env.SITE_URL ? { site: process.env.SITE_URL } : {}),
  output: 'server',
  adapter: node({
    mode: 'standalone',
  }),
  // Astro'nun görsel küçültme adresi (/_image) kullanılmıyor; middleware.ts'te de kapalı
  image: { service: passthroughImageService() },
  security: {
    checkOrigin: false, // Enforced in src/middleware.ts with proxy-aware Host/Origin check
  },
  i18n: {
    defaultLocale: 'tr',
    locales: ['tr', 'en', 'hu', 'pl'],
    routing: 'manual',
  },
});
