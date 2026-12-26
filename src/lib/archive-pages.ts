// Eski siteden kalan içeriksiz ara sayfalar ("Bu arşiv bölümü (…)", "test", eski İletişim/Hakkımızda sayfaları).
// Listelerde, aramada ve site haritasında gösterilmez; adresine gelen ziyaretçi ilgili bölüme yönlenir. Veritabanından silinmez.
const GROUPS: Record<string, string> = { 'wp-tr-2': 'hakkimizda', 'wp-tr-5': 'iletisim', 'wp-tr-81': '', 'wp-tr-150': 'turk-okculugu' };
const START = ['*Bu arşiv bölümü', '*This archive section'];

/** SQL koşulu; `a` tablonun kısa adıdır ("a." gibi, yoksa boş). */
export const notStub = (a = '') =>
  `NOT (length(${a}content_md) < 200 AND (${START.map((s) => `${a}content_md LIKE '${s}%'`).join(' OR ')})) AND COALESCE(${a}group_id, '') NOT IN (${Object.keys(GROUPS).map((g) => `'${g}'`).join(', ')})`;

/** Ara sayfaysa gidilecek bölümün adresi, değilse null. */
export function stubTarget(x: { lang: string; group_id?: string; content_md?: string; category?: string }): string | null {
  const g = GROUPS[x.group_id || ''];
  if (g !== undefined) return `/${x.lang}/${g}`;
  const md = String(x.content_md || '');
  if (md.length >= 200 || !START.some((s) => md.startsWith(s))) return null;
  const c = x.category || '';
  const page = /^(Videolar|Videos)$/.test(c) ? 'videolar' : /^(Haberler|News)$/.test(c) ? 'haberler'
    : /^(Fotoğraf Albümleri|Galleries)$/.test(c) ? 'galeriler' : /^(Makaleler|Articles)$/.test(c) ? 'arama' : 'turk-okculugu';
  return `/${x.lang}/${page}`;
}
