import type { APIRoute } from 'astro';
import { searchArticles } from '../../lib/search';
import { formatDate, isValidLang } from '../../i18n/translations';

export const GET: APIRoute = async ({ url }) => {
  const langParam = url.searchParams.get('lang') || 'tr';
  const lang = isValidLang(langParam) ? langParam : 'tr';
  const q = (url.searchParams.get('q') || '').trim().slice(0, 100);

  if (q.length < 2) {
    return new Response(JSON.stringify({ items: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const items = searchArticles(lang, q).slice(0, 8).map((r) => ({
    slug: r.slug,
    title: r.title,
    category: r.category,
    published_at: formatDate(r.published_at, lang),
    reading_time_min: r.reading_time_min,
    author_name: r.author_name,
  }));

  return new Response(JSON.stringify({ items }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
