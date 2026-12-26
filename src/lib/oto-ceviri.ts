// Türkçe yazıların İngilizce sayfalarını otomatik oluşturur (yapay zekâ kullanmaz; Google Çeviri'nin ücretsiz adresi).
// Çeviri, articles tablosuna normal bir İngilizce yazı olarak kaydedilir; auto_src = kaynak Türkçe yazının id'si.
// Elle yazılmış ya da panelden elle düzeltilmiş İngilizce yazılarda auto_src boştur ve onlara asla dokunulmaz.
import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { getDb } from '../db/database';
import { firstSentences } from './article-admin';
import { TITLES } from './ceviri-basliklar';
import { PAIRS } from './ceviri-eslesme';
import { slugifyForLang } from './translator';

const CATEGORY: Record<string, string> = {
  Makaleler: 'Articles', Haberler: 'News', Videolar: 'Videos', 'Makale ve Video': 'Article and Video', 'Fotoğraf Albümleri': 'Galleries',
  'Türk Geleneksel Okçuluğu': 'Turkish Traditional Archery', Kitaplar: 'Books', Hakkımızda: 'About', İletişim: 'Contact', Bağlantılar: 'Links',
};

// Çevirmenin bozduğu terimler. Yalnızca ek almamış halleri yakalanır; parantezli karşılık yazıda bir kez geçer.
const TERMS: Array<[string, string]> = ([
  ['Tirendâz olarak', 'as Tirendâz'], ['Tirendâz', 'Tirendâz'], ['Tirendaz', 'Tirendaz'], ['Geleneksel Türk Okçuluğu', 'Traditional Turkish Archery'], ['Türk Geleneksel Okçuluğu', 'Traditional Turkish Archery'],
  ['menzil okçuluğu', 'flight archery (menzil)'], ['başparmak çekişi', 'thumb draw'], ['sinir tutkalı', 'sinew glue'], ['kompozit yay', 'composite bow'],
  ['aşil tendonu', 'Achilles tendon'], ['zihgîr', 'thumb ring (zihgîr)'], ['zihgir', 'thumb ring (zihgîr)'], ['mecrâ', 'majra (arrow guide)'], ['nâvek', 'nâvek (arrow guide)'],
  ['kemankeş', 'kemankeş (archer)'], ['kemanger', 'kemanger (bowyer)'], ['tirkeş', 'tirkeş (quiver)'], ['sadak', 'sadak (bow case)'], ['kiriş', 'bowstring'], ['kabza', 'kabza (grip)'],
  ['Okmeydanı', 'Okmeydanı'], ['Okçular Tekkesi', 'Okçular Tekkesi (Archers’ Lodge)'], ['Sadâbâd', 'Sadâbâd'], ['Sâdâbad', 'Sâdâbad'],
] as Array<[string, string]>).sort((a, b) => b[0].length - a[0].length);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const TERM_RE = new RegExp(`(?<![\\p{L}])(?:${TERMS.map(([t]) => esc(t)).join('|')})(?![\\p{L}])`, 'giu');
const low = (s: string) => s.toLocaleLowerCase('tr');
const TERM_MAP = new Map(TERMS.map(([t, e]) => [low(t), e]));

// Kişi adları çevrilmez ("Akın Öğretici", "Furkan Fidan" gibi adlar kelime sanılıyordu); "II. Bayezid" → "Bayezid II"
const SULTAN = /(?<![\p{L}.])([IVX]+)\.\s+(Bayezid|Mehmed|Mehmet|Murad|Murat|Mahmud|Mahmut|Selim|Süleyman|Mustafa|Osman|Ahmed|Ahmet|Abdülhamid|Abdülhamit|İbrahim|Kılıç ?[Aa]rslan|(?:Alâeddin |Alaeddin )?Keykubad|Keyhüsrev|İzzeddin|Gıyaseddin|Rükneddin)(?![\p{L}])/gu;
function nameRe(): RegExp {
  const names = (getDb().prepare('SELECT name FROM authors').all() as any[])
    .map((x) => String(x.name).replace(/^(?:(?:Prof|Doç|Dr|Av|Op)\.\s*)+/, '')).filter((n) => /\s/.test(n));
  names.push('Özveri', 'Süleyman Cem Dönmez', 'Selçuk Aydınlıoğlu', 'Emrah Safa Gürkan', 'Erdal Küçükyalçın');
  names.sort((a, b) => b.length - a.length);
  return new RegExp(`(?<![\\p{L}])(?:${names.map(esc).join('|')}|\\p{Lu}\\p{Ll}+oğlu)(?![\\p{L}])`, 'gu');
}

export class CeviriHatasi extends Error { limit = false; }
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Toplu işte istekler seyrek gönderilir; ücretsiz adres hızlı kullanımı bir süre durduruyor
let gap = 400;
async function google(text: string): Promise<string> {
  let last = '';
  let limit = false;
  for (let i = 0; i < 4; i++) {
    if (i) await sleep(i * i * 4000);
    try {
      const res = await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=tr&tl=en&dt=t', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: new URLSearchParams({ q: text }).toString(),
        signal: AbortSignal.timeout(20000),
      });
      if (res.ok) {
        const data = await res.json();
        const out = Array.isArray(data?.[0]) ? data[0].map((s: any) => s?.[0] || '').join('') : '';
        await sleep(gap);
        if (out.trim()) return out;
        last = 'boş yanıt';
      } else {
        last = `yanıt ${res.status}`;
        limit = res.status === 429;
        if (limit) break; // ısrar edilmez, sonra denenir
      }
    } catch (e: any) { last = e?.message || 'bağlantı hatası'; }
  }
  // Eski kelimelerle kaydetmek yerine durulur; sonra kaldığı yerden sürer
  const err = new CeviriHatasi(limit ? 'Google Çeviri kısa süreliğine durdurdu.' : `Çeviri servisi şu an yanıt vermiyor (${last}).`);
  err.limit = limit;
  throw err;
}

type Unit = { pre: string; post: string; body: string; tokens: string[]; plain: string };
const hasWords = (s: string) => /\p{L}{2,}/u.test(s);

/** Bir satırı çeviriye hazırlar: adresler, etiketler, dipnotlar ve terimler korumaya alınır. */
function prepare(line: string, seen: Set<string>, names: RegExp): Unit {
  let pre = (line.match(/^\s*(?:#{1,6}\s+|>\s*|[-*+]\s+)?/) || [''])[0];
  let rest = line.slice(pre.length);
  let post = (rest.match(/\s*$/) || [''])[0];
  rest = rest.slice(0, rest.length - post.length);
  // Baştan sona kalın/italik satır: işaretler dışarıda kalır
  const wrap = rest.match(/^(\*{1,3}|_{1,2})(?=\S)([^*_]+)(?<=\S)\1$/);
  if (wrap) { pre += wrap[1]; post = wrap[1] + post; rest = wrap[2]; }
  const tokens: string[] = [];
  const hold = (v: string) => `XZ${tokens.push(v) - 1}QX`;
  let body = rest
    .replace(/<[^>]+>/g, hold)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, hold)
    .replace(/\[Videoyu İzle\]\([^)]*\)/g, hold)
    .replace(/\[\[?\^?\d+\]?\](?:\([^)]*\))?:?/g, hold)
    .replace(/(\]\()([^)]*)(\))/g, (_m, a, u, z) => `]${hold(`(${u})`)}`)
    .replace(/(?:https?:\/\/|www\.)[^\s)]+|[\w.+-]+@[\w-]+\.[\w.]+/g, hold);
  const plain = body;
  body = body.replace(SULTAN, (_m, no, ad) => hold(`${ad} ${no}`)).replace(names, hold);
  body = body.replace(TERM_RE, (m) => {
    let v = TERM_MAP.get(low(m)) || m;
    if (seen.has(v)) v = v.replace(/\s*\([^)]*\)$/, '');
    else seen.add(v);
    return hold(v);
  });
  return { pre, post, body, tokens, plain };
}
// korunan bir parçanın içinde başka bir korunan parça olabilir; hepsi açılana kadar sürer
function restore(s: string, tokens: string[]): string {
  for (let i = 0; i < 5 && /XZ\s*\d+\s*QX/i.test(s); i++) s = s.replace(/XZ\s*(\d+)\s*QX/gi, (m, n) => tokens[Number(n)] ?? m);
  return s;
}
const complete = (s: string, u: string) => {
  const ids = (x: string) => [...x.matchAll(/XZ\s*(\d+)\s*QX/gi)].map((m) => Number(m[1])).sort((a, b) => a - b).join();
  return ids(s) === ids(u);
};
/** Çevirmenin araya koyduğu boşlukları ve bozduğu yıldızları düzeltir. */
function tidy(out: string, src: string): string {
  let s = out.replace(/\]\s+(?=XZ\d+QX)/gi, ']').trim();
  for (const mark of ['**', '*']) {
    const re = mark === '**' ? /\*\*/g : /(?<!\*)\*(?!\*)/g;
    const n = (src.match(re) || []).length;
    const parts = s.split(re);
    if (!n && parts.length === 1) continue;
    if (parts.length - 1 !== n || n % 2) { s = parts.join(''); continue; }
    s = parts.map((p, i) => (i % 2 ? mark + p.trim() + mark : p)).join('');
  }
  return s;
}

/** Satır listesini çevirir; sıra ve satır sayısı korunur. */
export async function translateLines(lines: string[]): Promise<string[]> {
  const seen = new Set<string>();
  const names = nameRe();
  const units = lines.map((l) => prepare(l, seen, names));
  const out = units.map((u) => u.pre + restore(u.body, u.tokens) + u.post);
  const todo = units.map((u, i) => ({ u, i })).filter(({ u }) => hasWords(u.body.replace(/XZ\d+QX/g, '')));

  const one = async (u: Unit): Promise<string> => {
    // çok uzun paragraf cümlelerden bölünür
    const chunks: string[] = [];
    for (const s of u.body.split(/(?<=[.!?…]["”’)]?)\s+/)) {
      if (chunks.length && chunks[chunks.length - 1].length + s.length < 3800) chunks[chunks.length - 1] += ` ${s}`;
      else chunks.push(s);
    }
    const parts: string[] = [];
    for (const c of chunks) parts.push(await google(c));
    const t = parts.join(' ');
    if (complete(t, u.body)) return restore(tidy(t, u.body), u.tokens);
    // işaretlerden biri kaybolduysa: aradaki metinler ayrı ayrı çevrilir, hiçbir bağlantı düşmez
    const segs = u.body.split(/(XZ\d+QX)/);
    for (let k = 0; k < segs.length; k += 2) {
      const [, a, m, z] = segs[k].match(/^(\s*)([\s\S]*?)(\s*)$/)!;
      if (hasWords(m)) segs[k] = a + tidy(await google(m), m) + z;
    }
    return restore(segs.join(''), u.tokens);
  };

  for (let k = 0; k < todo.length;) {
    const batch = [todo[k]];
    let size = todo[k++].u.body.length;
    while (k < todo.length && size + todo[k].u.body.length < 3800) { size += todo[k].u.body.length + 1; batch.push(todo[k++]); }
    let parts: string[] = [];
    if (batch.length > 1) parts = (await google(batch.map((b) => b.u.body).join('\n'))).split('\n');
    for (let j = 0; j < batch.length; j++) {
      const { u, i } = batch[j];
      const ok = parts.length === batch.length && parts[j].trim() && complete(parts[j], u.body);
      let v = ok ? restore(tidy(parts[j], u.body), u.tokens) : await one(u);
      if (/^\p{Lu}/u.test(u.plain)) v = v.replace(/^\p{Ll}/u, (c) => c.toUpperCase());
      out[i] = u.pre + v + u.post;
    }
  }
  return out;
}

const knownTitle = (t: string) => TITLES[String(t).replace(/\s+/g, ' ').trim()];
const hashOf = (a: any) => crypto.createHash('sha1').update(['v2', a.title, a.tldr, a.cover_caption, a.content_md, a.margin_items_json].join('\u0000')).digest('hex');
const ARCHIVE = /^\*Bu arşiv bölümü/;

/** İngilizcesi olmayan ya da Türkçesi değiştiği için eskimiş yazılar (en yeni önce). */
export function pending(db: DatabaseSync = getDb()): number[] {
  const rows = db.prepare("SELECT * FROM articles WHERE lang = 'tr' AND status = 'published' ORDER BY published_at DESC, id DESC").all() as any[];
  const en = new Map((db.prepare("SELECT group_id, auto_src, auto_hash FROM articles WHERE lang = 'en' ORDER BY auto_src IS NULL").all() as any[]).map((e) => [e.group_id, e]));
  return rows.filter((a) => {
    if (ARCHIVE.test(String(a.content_md).trim())) return false;
    const e = en.get(a.group_id);
    return !e || (e.auto_src === a.id && e.auto_hash !== hashOf(a));
  }).map((a) => a.id);
}

/** Tek yazının İngilizcesini oluşturur ya da yeniler. Elle yazılmış İngilizcesi varsa hiçbir şey yapmaz. */
export async function syncArticle(id: number): Promise<'yeni' | 'yenilendi' | 'gerekmedi'> {
  const db = getDb();
  const a = db.prepare("SELECT * FROM articles WHERE id = ? AND lang = 'tr'").get(id) as any;
  if (!a) return 'gerekmedi';
  const find = () => db.prepare("SELECT id, auto_src, auto_hash, slug, status FROM articles WHERE group_id = ? AND lang = 'en' ORDER BY auto_src IS NOT NULL LIMIT 1").get(a.group_id) as any;
  let en = find();
  if (en && !en.auto_src) return 'gerekmedi';
  // Yayından kalkan yazının otomatik İngilizcesi de kalkar
  if (a.status !== 'published') {
    if (en && en.status === 'published') db.prepare("UPDATE articles SET status = 'draft' WHERE id = ?").run(en.id);
    return 'gerekmedi';
  }
  if (en?.status === 'trash' || ARCHIVE.test(String(a.content_md).trim())) return 'gerekmedi';
  const meta: Record<string, any> = {
    cover_image: a.cover_image, category: CATEGORY[a.category] || 'Articles', tags_json: a.tags_json, author_id: a.author_id, coauthor_ids: a.coauthor_ids,
    author_display: a.author_display, published_at: a.published_at, status: 'published',
  };
  const hash = hashOf(a);
  if (!en || en.auto_hash !== hash) {
    let margins: any[] = [];
    try { margins = JSON.parse(a.margin_items_json || '[]'); } catch { /* bozuksa boş */ }
    const lines = String(a.content_md).split('\n');
    const src = [a.title, a.tldr || '', a.cover_caption || '', ...margins.flatMap((m) => [m.text || '', CATEGORY[m.source] ? '' : m.source || '', m.caption || ''])].map((s) => String(s).replace(/\s*\n\s*/g, ' '));
    // fotoğraf açıklamaları adresin içinde durduğu için ayrıca çevrilir
    const alts = [...String(a.content_md).matchAll(/!\[([^\]]*)\]\(/g)].map((m) => m[1]).filter(hasWords);
    const uniq = [...new Set(alts)];
    const t = await translateLines([...src, ...uniq, ...lines]);
    const altMap = new Map(uniq.map((x, i) => [x, t[src.length + i].replace(/[[\]]/g, '')]));
    const title = knownTitle(a.title) || t[0].replace(/\s+/g, ' ').trim();
    meta.title = title;
    meta.tldr = t[1];
    meta.subtitle = firstSentences(t[1]) || '';
    meta.cover_caption = t[2];
    meta.margin_items_json = JSON.stringify(margins.map((m, i) => ({ ...m, ...(m.text ? { text: t[3 + i * 3] } : {}), ...(m.source ? { source: CATEGORY[m.source] || t[4 + i * 3] } : {}), ...(m.caption ? { caption: t[5 + i * 3] } : {}) })));
    meta.content_md = t.slice(src.length + uniq.length).join('\n').replace(/!\[([^\]]*)\]\(/g, (_m, x) => `![${altMap.get(x) ?? x}](`);
    meta.reading_time_min = Math.max(1, Math.round(meta.content_md.split(/\s+/).filter(Boolean).length / 195));
    meta.auto_src = a.id;
    meta.auto_hash = hash;
    en = find(); // çeviri sürerken elle eklenmiş olabilir
    if (en && !en.auto_src) return 'gerekmedi';
  }
  const cols = Object.keys(meta);
  if (en) {
    db.prepare(`UPDATE articles SET ${cols.map((c) => `${c} = ?`).join(', ')}, updated_at = datetime('now') WHERE id = ?`).run(...cols.map((c) => meta[c] ?? null), en.id);
    return 'yenilendi';
  }
  insertEn(db, a, meta);
  return 'yeni';
}

function insertEn(db: DatabaseSync, a: any, meta: Record<string, any>) {
  const root = slugifyForLang(meta.title).replace(/^-+|-+$/g, '');
  let slug = root;
  for (let n = 2; db.prepare("SELECT 1 FROM articles WHERE lang = 'en' AND slug = ?").get(slug); n++) slug = `${root.slice(0, 84)}-${n}`;
  Object.assign(meta, { group_id: a.group_id, lang: 'en', slug });
  const all = Object.keys(meta);
  db.prepare(`INSERT INTO articles (${all.join(', ')}) VALUES (${all.map(() => '?').join(', ')})`).run(...all.map((c) => meta[c] ?? null));
}

/** Hızlı ilk adım: yazılar başlık ve özetleriyle İngilizce listelere girer; metin çevrilene kadar Türkçesi gösterilir (auto_hash boş). */
async function createShells(ids: number[]): Promise<void> {
  const db = getDb();
  // Başlığı hazır olanlar çeviri servisini beklemeden eklenir
  const shell = (a: any, title: string, tldr: string) => insertEn(db, a, {
    title, tldr, subtitle: firstSentences(tldr) || '', content_md: a.content_md, margin_items_json: '[]',
    cover_image: a.cover_image, cover_caption: '', category: CATEGORY[a.category] || 'Articles', tags_json: a.tags_json, author_id: a.author_id, coauthor_ids: a.coauthor_ids,
    author_display: a.author_display, published_at: a.published_at, status: 'published', reading_time_min: a.reading_time_min, auto_src: a.id, auto_hash: '',
  });
  const exists = (a: any) => !!db.prepare("SELECT 1 FROM articles WHERE group_id = ? AND lang = 'en'").get(a.group_id);
  const rows = ids.map((id) => db.prepare('SELECT * FROM articles WHERE id = ?').get(id) as any)
    .filter((a) => a && !exists(a)).filter((a) => { const t = knownTitle(a.title); if (t) shell(a, t, ''); return !t; });
  for (let i = 0; i < rows.length; i += 15) {
    const part = rows.slice(i, i + 15);
    const t = await translateLines(part.flatMap((a) => [a.title, a.tldr || ''].map((s) => String(s).replace(/\s*\n\s*/g, ' '))));
    part.forEach((a, k) => {
      if (!exists(a)) shell(a, t[k * 2].replace(/\s+/g, ' ').trim(), t[k * 2 + 1]);
    });
  }
}

/** Eski siteden gelen, birbirine bağlanmamış çevirileri bağlar. Tekrar çalışması zararsızdır. */
export function linkPairs(db: DatabaseSync = getDb()): number {
  let n = 0;
  for (const [enSlug, trSlug] of PAIRS) {
    const e = db.prepare("SELECT id, group_id FROM articles WHERE lang = 'en' AND slug = ? AND auto_src IS NULL").get(enSlug) as any;
    const t = db.prepare("SELECT group_id FROM articles WHERE lang = 'tr' AND slug = ?").get(trSlug) as any;
    if (!e || !t || e.group_id === t.group_id) continue;
    if (db.prepare("SELECT 1 FROM articles WHERE group_id = ? AND lang = 'en'").get(t.group_id)) continue;
    if (db.prepare("SELECT 1 FROM articles WHERE group_id = ? AND lang = 'tr'").get(e.group_id)) continue;
    db.prepare('UPDATE articles SET group_id = ? WHERE id = ?').run(t.group_id, e.id);
    n++;
  }
  return n;
}

async function translateBios(db: DatabaseSync) {
  for (const x of db.prepare("SELECT id, bio_tr FROM authors WHERE length(trim(COALESCE(bio_tr, ''))) > 0 AND length(trim(COALESCE(bio_en, ''))) = 0").all() as any[]) {
    const t = await translateLines(String(x.bio_tr).split('\n'));
    db.prepare("UPDATE authors SET bio_en = ? WHERE id = ? AND length(trim(COALESCE(bio_en, ''))) = 0").run(t.join('\n'), x.id);
  }
}

// Toplu iş sunucuda arka planda sürer; panel yalnızca durumu sorar
type Job = { running: boolean; total: number; done: number; error: string; current: string; waiting: boolean; run: number };
const g = globalThis as any;
export const job: Job = (g.__tzCeviri2 ??= { run: 0, running: false, total: 0, done: 0, error: '', current: '', waiting: false });

export function startJob(): void {
  if (job.running) return;
  const db = getDb();
  Object.assign(job, { running: true, done: 0, error: '', current: '', waiting: false });
  // İlk toplu çeviriden önce veritabanının yedeği alınır (data klasöründe)
  const file = (db.prepare('PRAGMA database_list').all() as any[]).find((x) => x.name === 'main')?.file;
  if (file && !db.prepare('SELECT 1 FROM articles WHERE auto_src IS NOT NULL LIMIT 1').get()) {
    try { db.prepare('VACUUM INTO ?').run(`${file}.ceviri-oncesi-${Date.now()}.bak`); } catch (e: any) {
      Object.assign(job, { running: false, error: `Yedek alınamadı (${e?.message}).` });
      return;
    }
  }
  linkPairs(db);
  for (const e of db.prepare("SELECT e.id, e.title, t.title AS tr FROM articles e JOIN articles t ON t.id = e.auto_src WHERE e.lang = 'en'").all() as any[]) {
    const title = knownTitle(e.tr);
    if (title && title !== e.title) db.prepare('UPDATE articles SET title = ? WHERE id = ?').run(title, e.id);
  }
  const ids = pending(db);
  job.total = ids.length;
  const run = ++job.run;
  // Durdurulursa 10 dakikada bir yeniden dener, kaldığı yerden sürer
  const patient = async (step: () => Promise<unknown>) => {
    for (let n = 0; ; n++) {
      try { await step(); job.waiting = false; return; } catch (e: any) {
        if (!e?.limit || n >= 60) throw e;
        job.waiting = true;
        await sleep(10 * 60 * 1000);
        if (job.run !== run) throw e;
      }
    }
  };
  void (async () => {
    gap = 2500;
    try {
      job.current = 'başlıklar ve özetler';
      await patient(() => createShells(ids));
      // kısa yazılar önce: sitenin büyük bölümü çabuk tamamlanır
      const size = (id: number) => (db.prepare('SELECT length(content_md) AS n FROM articles WHERE id = ?').get(id) as any)?.n || 0;
      for (const id of [...ids].sort((a, b) => size(a) - size(b))) {
        job.current = (db.prepare('SELECT title FROM articles WHERE id = ?').get(id) as any)?.title || '';
        await patient(() => syncArticle(id));
        job.done++;
      }
      await patient(() => translateBios(db));
    } catch (e: any) {
      job.error = e?.message || 'bilinmeyen hata';
      console.error('oto-ceviri:', job.error);
    } finally { gap = 400; Object.assign(job, { running: false, current: '', waiting: false }); }
  })();
}

/** Panelden kaydedilen Türkçe yazının İngilizcesini arkada yeniler; kaydı bekletmez. */
export function syncLater(id: number): void {
  void syncArticle(id).catch((e) => console.error('oto-ceviri:', e?.message));
}
