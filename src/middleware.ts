import { defineMiddleware } from 'astro:middleware';
import { getDb } from './db/database';

export const onRequest = defineMiddleware(async (context, next) => {
  const url = context.url;

  // 0. Strict Same-Origin CSRF Check on state-changing requests (proxy & localhost safe)
  const method = context.request.method.toUpperCase();
  if (method === 'POST' || method === 'PUT' || method === 'DELETE' || method === 'PATCH') {
    const origin = context.request.headers.get('origin');
    const host = context.request.headers.get('x-forwarded-host') || context.request.headers.get('host');
    const fetchSite = context.request.headers.get('sec-fetch-site');
    // Tarayıcı "başka siteden" dediyse hiç değerlendirme: reddet
    if (fetchSite === 'cross-site') {
      return new Response('Forbidden (Cross-site request blocked)', { status: 403 });
    }
    // Yönetim alanında Origin başlığı olmadan yazma isteği kabul edilmez (tarayıcılar POST'ta her zaman gönderir)
    if (!origin && (url.pathname.startsWith('/yonetim') || url.pathname.startsWith('/api/admin'))) {
      return new Response('Forbidden (Origin required)', { status: 403 });
    }
    if (origin && host) {
      try {
        const originHost = new URL(origin).host;
        if (originHost !== host) {
          return new Response('Forbidden (Cross-site request blocked)', { status: 403 });
        }
      } catch {
        return new Response('Forbidden (Invalid Origin)', { status: 403 });
      }
    }
  }

  // 0b. Macarca ve Lehçe kaldırıldı: eski /hu/... ve /pl/... adresleri İngilizce sürüme yönlendirilir
  const oldLang = url.pathname.match(/^\/(hu|pl)(\/.*)?$/);
  if (oldLang) {
    return context.redirect(`/en${oldLang[2] || '/'}${url.search}`, 301);
  }

  // Kullanılmayan Astro adresleri dışarıya kapalı (GHSA-26w7-cxv4-gfx2 ve benzeri uyarılar)
  if (/^\/_(?:image|server-islands)(?:\/|$)/i.test(url.pathname)) return new Response('Not found', { status: 404 });

  // 1. Legacy WordPress 301 Redirects (?page_id=XXX on /tr or /en)
  // Eski site hem ?page_id= hem ?p= kullanıyordu (ana sayfadaki "Devamı..." bağlantılarında "?p= 123")
  const pageIdParam = (url.searchParams.get('page_id') || url.searchParams.get('pageid') || url.searchParams.get('p') || '').trim();
  if (pageIdParam && /^\d+$/.test(pageIdParam)) {
    // Dilsiz eski adresler (/?page_id=…, /index.php?page_id=…) Türkçe sayılır
    const langMatch = url.pathname.match(/^\/(?:(tr|en|hu|pl)(?:\/|\/index\.php)?|index\.php)?$/);
    if (langMatch) {
      const lang = langMatch[1] || 'tr';
      const db = getDb();
      const row = db
        .prepare(`SELECT slug FROM articles WHERE lang = ? AND legacy_id = ? AND status = 'published' LIMIT 1`)
        .get(lang, Number(pageIdParam)) as { slug: string } | undefined;

      if (row?.slug) {
        return context.redirect(`/${lang}/makaleler/${row.slug}`, 301);
      }
    }
  }

  const response = await next();

  // 2. Security Headers (OWASP baseline)
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (process.env.NODE_ENV === 'production') {
    response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  // Strict CSP allowing Google Fonts, Flickr legacy images, and Three.js inline module
  response.headers.set(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      // Eski WordPress arsivinden gelen gorseller farkli dis adreslerde (Flickr'in eski static.flickr.com alan adi,
      // Picasa/ggpht, hizliresim vb.). Gorseller Faz 10'da siteye tasinana kadar hepsine izin verilir.
      "img-src 'self' data: https: http://*.static.flickr.com http://*.staticflickr.com http://*.ggpht.com http://i.hizliresim.com http://www.archeryhistory.com http://www.lrgaf.org",
      "frame-src https://www.youtube-nocookie.com https://www.youtube.com https://player.vimeo.com https://www.dailymotion.com https://geo.dailymotion.com https://www.flickr.com https://embedr.flickr.com https://www.openstreetmap.org",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; ')
  );

  return response;
});
