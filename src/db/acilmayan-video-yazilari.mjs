// Videoları YouTube'da artık açılmayan iki yazıyı (TR + EN) yayından kaldırır (Furkan Fidan'ın kararı, 22 Aralık 2026):
// Değişik Atış Pozisyonları (TR 75, EN 116), Cem Dönmez Yayı (TR 463, EN 291).
// Yazılar silinmez, taslağa alınır; istenirse geri açılır: node src/db/acilmayan-video-yazilari.mjs --geri
// Önce yedek alır; tekrar çalıştırmak zararsızdır.
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
db.exec(`VACUUM INTO '${path.resolve(path.dirname(DB_PATH), `yedek-videoyazi-${stamp}.sqlite`).replace(/'/g, "''")}'`);
console.log('Yedek alındı.');
const durum = process.argv.includes('--geri') ? 'published' : 'draft';
for (const [lang, no] of [['tr', 75], ['en', 116], ['tr', 463], ['en', 291]]) {
  const a = db.prepare('SELECT id, title, status FROM articles WHERE lang = ? AND legacy_id = ?').get(lang, no);
  if (!a) { console.log('HATA: Yazı bulunamadı:', lang, no); continue; }
  if (a.status === durum) { console.log('Zaten yapılmış:', a.title); continue; }
  db.prepare("UPDATE articles SET status = ?, updated_at = datetime('now') WHERE id = ?").run(durum, a.id);
  console.log(durum === 'draft' ? 'Yayından kaldırıldı:' : 'Yeniden yayında:', a.title);
}
console.log('Bitti.');
db.close();
