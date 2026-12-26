// Yönetim panelinin yazı kaydetme, geri alma ve listeleme yardımcıları
import type { DatabaseSync } from 'node:sqlite';

export const REV_FIELDS = [
  'title', 'subtitle', 'tldr', 'content_md', 'margin_items_json', 'cover_image', 'cover_caption', 'category', 'tags_json',
  'author_id', 'coauthor_ids', 'author_display', 'focus_keyword', 'meta_title', 'meta_description', 'published_at', 'reading_time_min',
] as const;
const KEEP = 30;

/** Yazının şimdiki halini, üzerine yazılmadan önce geçmişe ekler. */
export function saveRevision(db: DatabaseSync, articleId: number): void {
  const row = db.prepare(`SELECT ${REV_FIELDS.join(', ')} FROM articles WHERE id = ?`).get(articleId) as any;
  if (!row) return;
  const json = JSON.stringify(row);
  const last = db.prepare('SELECT data_json FROM article_revisions WHERE article_id = ? ORDER BY id DESC LIMIT 1').get(articleId) as any;
  if (last?.data_json === json) return;
  db.prepare('INSERT INTO article_revisions (article_id, data_json) VALUES (?, ?)').run(articleId, json);
  db.prepare('DELETE FROM article_revisions WHERE article_id = ? AND id NOT IN (SELECT id FROM article_revisions WHERE article_id = ? ORDER BY id DESC LIMIT ?)').run(articleId, articleId, KEEP);
}

export function restoreRevision(db: DatabaseSync, articleId: number, revisionId: number): boolean {
  const rev = db.prepare('SELECT data_json FROM article_revisions WHERE id = ? AND article_id = ?').get(revisionId, articleId) as any;
  if (!rev) return false;
  const data = JSON.parse(rev.data_json);
  // o günden beri silinmiş bir yazara bağlanmasın
  if (data.author_id && !db.prepare('SELECT 1 FROM authors WHERE id = ?').get(data.author_id)) data.author_id = null;
  saveRevision(db, articleId);
  db.prepare(`UPDATE articles SET ${REV_FIELDS.map((f) => `${f} = ?`).join(', ')}, updated_at = datetime('now') WHERE id = ?`)
    .run(...REV_FIELDS.map((f) => data[f] ?? null), articleId);
  return true;
}

/** Birden çok yazar varsa kartlarda görünecek birleşik ad ("A & B" ya da "A, B, C"). */
export function authorDisplay(db: DatabaseSync, authorId: number | null, coauthorIds: number[]): string {
  if (!authorId || !coauthorIds.length) return '';
  const names = [authorId, ...coauthorIds]
    .map((id) => (db.prepare('SELECT name FROM authors WHERE id = ?').get(id) as any)?.name)
    .filter(Boolean) as string[];
  return names.length < 2 ? '' : names.length === 2 ? names.join(' & ') : names.join(', ');
}

/** Yazarın adı değişince ortak yazarlı yazılardaki birleşik adı yeniler. */
export function refreshAuthorDisplays(db: DatabaseSync, authorId: number): void {
  const rows = db.prepare("SELECT id, author_id, coauthor_ids FROM articles WHERE coauthor_ids != '' AND (author_id = ? OR ',' || replace(coauthor_ids, ' ', '') || ',' LIKE ?)")
    .all(authorId, `%,${authorId},%`) as any[];
  for (const r of rows) {
    db.prepare('UPDATE articles SET author_display = ? WHERE id = ?').run(authorDisplay(db, r.author_id, parseIds(r.coauthor_ids)), r.id);
  }
}
export const parseIds = (s: string) => String(s || '').split(',').map((x) => Number(x.trim())).filter((n) => Number.isInteger(n) && n > 0);

export const STATUS_TR: Record<string, string> = { published: 'Yayında', draft: 'Taslak', archived: 'Arşiv', trash: 'Çöp kutusu' };

export const ACTION_TR: Record<string, string> = {
  create_article: 'Yazı eklendi', update_article: 'Yazı düzenlendi', trash_article: 'Çöpe atıldı', purge_article: 'Kalıcı silindi', restore_article: 'Çöpten çıkarıldı',
  publish_article: 'Yayınlandı', unpublish_article: 'Taslağa alındı', restore_revision: 'Eski haline alındı', auto_translate_article: 'Çeviri taslağı', auto_translate_all: 'Otomatik İngilizce',
  upload_image: 'Fotoğraf yüklendi', import_docx: 'Word aktarıldı', import_pdf: 'PDF aktarıldı', update_author: 'Yazar düzenlendi',
  create_author: 'Yazar eklendi', delete_author: 'Yazar silindi', password_change: 'Şifre değişti', password_reset: 'Şifre yenilendi',
  update_admin: 'Hesap bilgisi değişti', add_admin: 'Yönetici eklendi', remove_admin: 'Yönetici çıkarıldı', invite_admin: 'Şifre bağlantısı', login_failed: 'Hatalı giriş',
  backup: 'Yedek alındı', glossary: 'Sözlük', login: 'Giriş', login_success: 'Giriş', logout: 'Çıkış', toggle_seo: 'SEO asistanı', toggle_seo_assistant: 'SEO asistanı',
};

/** Veritabanındaki UTC zamanı İstanbul saatiyle yazar. */
export function trDate(utc: string): string {
  const d = new Date(String(utc).replace(' ', 'T') + 'Z');
  return Number.isNaN(d.getTime()) ? utc : d.toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
/** Türkçe harfleri sadeleştirir: "Şimşek" ile "simsek" aynı sayılır. */
export const fold = (s: string) => String(s || '').toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Kartlarda görünecek tanıtım: metnin ilk bir iki cümlesi (en fazla ~180 karakter). */
export function firstSentences(text: string, max = 180): string {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  const ABBR = /(?:^|[\s(])(?:Dr|Prof|Doç|Yrd|Yard|Av|Op|Uzm|vb|vs|bkz|Hz|yy|St|Mr|Mrs|Ms|e\.g|i\.e|[A-ZÇĞİÖŞÜ]|\d+)\.$/;
  let out = '';
  let start = 0;
  for (let i = 0; i < clean.length; i++) {
    const end = i === clean.length - 1 || (/[.!?…]["”’)]?$/.test(clean.slice(Math.max(0, i - 1), i + 1)) && clean[i + 1] === ' ' && /[^a-zçğıöşü]/.test(clean[i + 2] || '') && !ABBR.test(clean.slice(start, i + 1)));
    if (!end) continue;
    const next = clean.slice(0, i + 1);
    if (out && next.length > max) break;
    out = next;
    start = i + 2;
  }
  return out.length > 260 ? `${out.slice(0, max).replace(/\s+\S*$/, '')}…` : out;
}

/** Özet kutusu yalnızca uzun yazılarda gösterilir; kısa haber ve video sayfalarında metnin kendisi zaten özet kadardır. */
export function needsSummary(md: string, tldr: string): boolean {
  const text = String(md || '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/<[^>]+>/g, '').replace(/[*#>_`]/g, '').replace(/\s+/g, ' ').trim();
  return text.length >= 700 || !text.includes(String(tldr || '').replace(/\s+/g, ' ').trim().slice(0, 40));
}

/** Yazının düz metin olarak ilk gerçek paragrafı (özet yazılmadıysa kart için). */
export function firstParagraph(md: string): string {
  for (const block of md.split(/\n{2,}/)) {
    if (/^\s*(#|!\[|<|\||>|-{3}|\[[^\]]*\]\([^)]*\)\s*$)/.test(block)) continue;
    const t = block.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[\[?(\d+)\]\]?(\([^)]*\))?/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\\([^\w\s])/g, '$1').replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim();
    if (t.length > 40 && !/^(Yazan|Author|By)\b/i.test(t)) return t;
  }
  return '';
}

/** Türkiye saatiyle bugünün tarihi (gece yarısından sonra bir gün geri kalmasın). */
export const todayTR = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' });

/** Günlerce taslakta bekleyen yazı ilk kez yayınlanırken tarihi elle değiştirilmediyse bugünün tarihini alır. */
export function publishDate(db: DatabaseSync, before: any, date: string): string {
  if (!before || before.status === 'published' || date !== before.published_at) return date;
  const created = new Date(String(before.created_at).replace(' ', 'T') + 'Z').toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' });
  if (date !== created) return date;
  const wasLive = db.prepare("SELECT 1 FROM audit_logs WHERE target_type = 'article' AND target_id = ? AND action IN ('publish_article', 'unpublish_article') LIMIT 1").get(String(before.id));
  return wasLive ? date : todayTR();
}

/** Kapak seçilmediyse: yazıdaki ilk fotoğraf, o da yoksa ilk YouTube videosunun resmi. */
export function autoCover(md: string): string {
  const img = md.match(/!\[[^\]]*\]\(\s*([^)\s]+)/)?.[1];
  if (img) return img;
  const yt = md.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|v\/|shorts\/))([\w-]{11})/)?.[1];
  return yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : '';
}
