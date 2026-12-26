// Site içi arama: sonuçları ilgiye göre sıralar.
//  - "av" araması av, avcı, avcılık, avlanma... ile eşleşir; Avrupa, avantaj gibi kelimelerle eşleşmez.
//  - Başlıkta geçen kelime en değerlidir; ardından özet/etiket, sonra metinde ne kadar sık geçtiği.
//  - Her bölümde sıra: makaleler ve konu sayfaları, videolar, haberler, galeriler; kendi içinde ilgiye göre.
import { notStub } from './archive-pages';
import { getDb } from '../db/database';

export interface SearchHit {
  slug: string; title: string; subtitle: string; category: string; cover_image: string;
  published_at: string; reading_time_min: number; author_name: string; author_slug: string;
  score: number; strong: boolean;
}

interface Doc { row: any; title: string[]; summary: string[]; author: string[]; body: Map<string, number>; len: number }

// Türkçe harfleri sadeleştirir: "Avcılık", "avcilik" ve "AVCILIK" aynı sayılır.
export const fold = (s: string): string =>
  (s || '').replace(/[İIı]/g, 'i').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const words = (s: string): string[] => fold(s).match(/[\p{L}\p{N}]+/gu) || [];

const cache = new Map<string, { key: string; docs: Doc[] }>();

function loadDocs(lang: string): Doc[] {
  const db = getDb();
  const k = db.prepare(
    `SELECT COUNT(*) || '|' || COALESCE(MAX(updated_at), '') || '|' || COALESCE(SUM(length(title)), 0) AS k
     FROM articles WHERE lang = ? AND status = 'published'`
  ).get(lang) as { k: string };
  const hit = cache.get(lang);
  if (hit && hit.key === k.k) return hit.docs;

  const rows = db.prepare(`
    SELECT a.slug, a.title, a.subtitle, a.tldr, a.tags_json, a.content_md, a.category, a.cover_image,
           a.published_at, a.reading_time_min,
           COALESCE(NULLIF(a.author_display, ''), au.name) AS author_name, au.slug AS author_slug
    FROM articles a LEFT JOIN authors au ON au.id = a.author_id
    WHERE a.lang = ? AND a.status = 'published' AND ${notStub('a.')}
  `).all(lang) as any[];
  const docs = rows.map((r) => {
    const { content_md, tldr, tags_json, ...row } = r;
    const text = String(content_md || '')
      .replace(/\]\([^)]*\)/g, '] ').replace(/https?:\/\/\S+/g, ' ').replace(/<[^>]+>/g, ' ');
    const body = new Map<string, number>();
    const list = words(text);
    for (const w of list) body.set(w, (body.get(w) || 0) + 1);
    return {
      row, body, len: list.length,
      title: words(row.title),
      summary: words(`${row.subtitle || ''} ${tldr || ''} ${tags_json || ''}`),
      author: words(String(row.author_name || '').replace(/\p{L}+\./gu, ' ')), // "Av.", "Dr." gibi unvanlar aranmaz
    };
  });
  cache.set(lang, { key: k.k, docs });
  return docs;
}

// Kısa köklerden (av, ok, yay...) sonra gelebilecek ekler (sadeleştirilmiş harflerle)
const TR_SUFFIX = /^(?:c[iu].*|l[ae]|l[ae]r.*|la[nmkdyt].*|siz.*|[iu]|[iu]n(?:[iuae]|[iu]n|d[ae].*|l[ae]|[iu]z.*)?|[iu]m(?:[iuae]|[iu]z.*)?|[iu]yl[ae]|[iu]d[iu]r|s[iu].*|[aey]|y[ae]|[dt][ae](?:n|ki.*|nd[iu]r)?|[dt][iu]r?)$/;
const EN_SUFFIX = /^(?:s|es|ed|ing|er|ers|y|yers?|men|man)$/;

// Kelimenin aranan köke uygunluğu: 1 = aynısı, 0 = ilgisiz
function match(word: string, q: string, lang: string): number {
  if (word === q) return 1;
  if (q.length < 2) return 0;
  if (word.startsWith(q)) {
    const rest = word.slice(q.length);
    if ((lang === 'en' ? EN_SUFFIX : TR_SUFFIX).test(rest)) return 0.9;
    return q.length >= 4 ? 0.7 : 0;
  }
  // Ünsüz yumuşaması: mızrak → mızrağı, kitap → kitabı
  if (lang !== 'en' && q.length >= 4) {
    const soft = ({ k: 'g', p: 'b', t: 'd' } as Record<string, string>)[q[q.length - 1]];
    if (soft && word.startsWith(q.slice(0, -1) + soft) && /^[aeiou]/.test(word.slice(q.length))) return 0.8;
  }
  return 0;
}
const best = (list: string[], q: string, lang: string) => list.reduce((m, w) => Math.max(m, match(w, q, lang)), 0);

// Ziyaretçi önce makale arar: 0 makale ve okçuluk konu sayfaları, 1 video, 2 haber, 3 diğer sayfalar, 4 galeri
function typeRank(category: string): number {
  const c = fold(category);
  if (/^(makale|article|turk geleneksel okculugu|turkish traditional archery)/.test(c)) return 0;
  if (/video/.test(c)) return 1;
  if (/haber|news/.test(c)) return 2;
  if (/galeri|galler|album/.test(c)) return 4;
  return 3;
}

export function searchArticles(lang: string, query: string): SearchHit[] {
  const terms = [...new Set(words(query))].slice(0, 8);
  if (!terms.length) return [];
  const phrase = words(query).join(' ');

  const scored = loadDocs(lang).map((d) => {
    let score = 0, matched = 0, strong = false;
    for (const q of terms) {
      const inTitle = best(d.title, q, lang), inSummary = best(d.summary, q, lang), inAuthor = best(d.author, q, lang);
      let tf = 0;
      for (const [w, n] of d.body) { const m = match(w, q, lang); if (m) tf += m * n; }
      if (!inTitle && !inSummary && !inAuthor && !tf) continue;
      matched++;
      const density = tf / (d.len + 150);
      score += inTitle * 100 + inSummary * 20 + inAuthor * 60 + 8 * Math.log(1 + tf) + 1500 * Math.min(density, 0.03);
      if (inTitle || inAuthor || (tf >= 5 && density >= 0.006)) strong = true;
    }
    if (terms.length > 1 && d.title.join(' ').includes(phrase)) score += 80;
    return { d, score, matched, strong };
  }).filter((x) => x.matched > 0);

  // Bütün kelimeler geçen yazılar varsa yalnızca onlar; yoksa en çok kelimesi tutanlar
  const need = scored.reduce((m, x) => Math.max(m, x.matched), 0);
  return scored
    .filter((x) => x.matched === need)
    .sort((a, b) => Number(b.strong) - Number(a.strong) || typeRank(a.d.row.category) - typeRank(b.d.row.category) || b.score - a.score || String(b.d.row.published_at).localeCompare(String(a.d.row.published_at)))
    .map((x) => ({ ...x.d.row, score: Math.round(x.score), strong: x.strong }));
}
