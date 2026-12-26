// Yazar fotoğraflarını bağlar.
// public/images/yazarlar/ klasöründeki her fotoğraf, dosya adıyla aynı kısa ada (slug) sahip yazara atanır.
// Örnek: public/images/yazarlar/furkan-fidan.jpg -> Furkan Fidan
// Çalıştırma (proje klasöründe): node src/db/set-avatars.mjs
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const DIR = path.resolve(process.cwd(), 'public', 'images', 'yazarlar');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');

const files = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)) : [];
const upd = db.prepare("UPDATE authors SET avatar_url = ?, updated_at = datetime('now') WHERE slug = ?");
let n = 0;
for (const f of files) {
  const slug = f.replace(/\.[^.]+$/, '');
  const r = upd.run(`/images/yazarlar/${f}`, slug);
  if (r.changes) { n++; console.log('Fotoğraf bağlandı:', slug); }
  else console.log('Bu adda yazar yok, atlandı:', f);
}
console.log(`\nBitti. Fotoğrafı bağlanan yazar: ${n}`);
db.close();
