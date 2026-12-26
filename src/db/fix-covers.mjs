// Açılmayan iki kapağı düzeltir:
// - Eski http://img.youtube.com adresli video küçük resimleri güvenli i.ytimg.com adresine çevrilir.
// - Dış bir siteden çekilen ve yanıt vermeyen "Eski Türk Dininde Okçuluk Mitleri" kapağı, grubun arşivinden
//   eski Türk okçularını gösteren bir kabartma fotoğrafıyla değiştirilir.
// Çalıştırma (proje klasöründe): node src/db/fix-covers.mjs
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const backup = path.resolve(path.dirname(DB_PATH), `yedek-kapak3-${stamp}.sqlite`);
db.exec(`VACUUM INTO '${backup.replace(/'/g, "''")}'`);
console.log('Yedek alındı:', backup);

let n = 0;
for (const r of db.prepare("SELECT id, title, cover_image FROM articles WHERE cover_image LIKE 'http://img.youtube.com/vi/%'").all()) {
  const m = r.cover_image.match(/\/vi\/([A-Za-z0-9_-]{11})/);
  if (!m) continue;
  db.prepare("UPDATE articles SET cover_image = ?, updated_at = datetime('now') WHERE id = ?")
    .run(`https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg`, r.id);
  n++;
  console.log('Düzeltildi:', r.title);
}
const res = db.prepare("UPDATE articles SET cover_image = ?, updated_at = datetime('now') WHERE cover_image LIKE '%sergendemirtas.com%'")
  .run('https://live.staticflickr.com/3418/3283610285_669c573df5_z.jpg');
n += Number(res.changes);
if (res.changes) console.log('Düzeltildi: Eski Türk Dininde Okçuluk Mitleri');
console.log(`\nBitti. Düzeltilen kapak: ${n}`);
db.close();
