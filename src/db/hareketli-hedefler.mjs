// "Hareketli Hedefler" (TR 73, EN 113): YouTube'dan silinmiş ilk video (RbVR9hkvMGU) ve onu anlatan cümleler kaldırılır.
// Kapak, çalışan ikinci videonun (I1T8Vd6IjgY) resmi olur. Önce yedek alır; tekrar çalıştırmak zararsızdır.
// Çalıştırma (proje klasöründe): node src/db/hareketli-hedefler.mjs
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
db.exec(`VACUUM INTO '${path.resolve(path.dirname(DB_PATH), `yedek-hareketli-${stamp}.sqlite`).replace(/'/g, "''")}'`);
console.log('Yedek alındı.');

const METIN = {
  tr: '60#@28 Grozer Turkish Base ve başparmak bırakışı ile 4 m ve 10 m mesafeden dış mekan atışlar.',
  en: 'Outdoor aerial shooting from 4 m and 10 m distance with a Grozer Turkish bow 60#@28 and thumb release.',
};
for (const [lang, no] of [['tr', 73], ['en', 113]]) {
  const a = db.prepare('SELECT id, title, content_md FROM articles WHERE lang = ? AND legacy_id = ?').get(lang, no);
  if (!a) { console.log('HATA: Yazı bulunamadı:', lang, no); continue; }
  if (!a.content_md.includes('RbVR9hkvMGU')) { console.log('Zaten düzeltilmiş:', a.title); continue; }
  const ozet = METIN[lang];
  db.prepare("UPDATE articles SET content_md = ?, subtitle = ?, tldr = '', meta_description = ?, margin_items_json = '[]', cover_image = ?, updated_at = datetime('now') WHERE id = ?")
    .run(`${ozet}\n\n[Videoyu İzle](https://www.youtube.com/watch?v=I1T8Vd6IjgY)`, ozet, ozet, 'https://i.ytimg.com/vi/I1T8Vd6IjgY/hqdefault.jpg', a.id);
  console.log('Düzeltildi:', a.title);
}
console.log('Bitti.');
db.close();
