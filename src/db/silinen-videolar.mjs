// Dailymotion'dan silinmiş 3 videoyu düzeltir (22 Aralık 2026):
//  - "Geçmişten..." (TR 1031): silinmiş iki video kaldırılır
//  - "Use of Siper" (EN 185): silinmiş video yerine Murat Özveri'nin Bilek Siperi videosu konur
// Önce yedek alır; tekrar çalıştırmak zararsızdır.
// Çalıştırma (proje klasöründe): node src/db/silinen-videolar.mjs
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
db.exec(`VACUUM INTO '${path.resolve(path.dirname(DB_PATH), `yedek-videolar-${stamp}.sqlite`).replace(/'/g, "''")}'`);
console.log('Yedek alındı.');

const link = (id) => new RegExp(`\\s*\\[[^\\]]*\\]\\(https?://(?:www\\.)?dailymotion\\.com/[^)]*${id}[^)]*\\)`, 'g');
const JOBS = [
  ['tr', 1031, (m) => m.replace(link('xhov3q'), '').replace(link('xhowzi'), '')],
  ['en', 185, (m) => m.replace(/dailymotion\.com\/swf\/video\/xo0kfo/g, 'dailymotion.com/swf/video/xo31v7')],
];
let n = 0;
for (const [lang, legacy, fix] of JOBS) {
  const a = db.prepare('SELECT id, title, content_md FROM articles WHERE lang = ? AND legacy_id = ?').get(lang, legacy);
  if (!a) { console.log('Yazı bulunamadı:', lang, legacy); continue; }
  const yeni = fix(a.content_md);
  if (yeni === a.content_md) continue;
  db.prepare("UPDATE articles SET content_md = ?, updated_at = datetime('now') WHERE id = ?").run(yeni, a.id);
  n++;
  console.log('Düzeltildi:', a.title);
}
console.log(`Bitti. Düzeltilen sayfa: ${n}`);
db.close();
