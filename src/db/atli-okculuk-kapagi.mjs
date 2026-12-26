// "Türk ve Pers Atlı Okçuluğu" (TR 42) yazısının kapağını kullanıcının verdiği fotoğrafla değiştirir.
// Önce yedek alır; tekrar çalıştırmak zararsızdır.
// Çalıştırma (proje klasöründe): node src/db/atli-okculuk-kapagi.mjs
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
db.exec(`VACUUM INTO '${path.resolve(path.dirname(DB_PATH), `yedek-atlikapak-${stamp}.sqlite`).replace(/'/g, "''")}'`);
console.log('Yedek alındı.');
const kapak = '/images/kapaklar/atli-okcu-minyatur.jpg';
const r = db.prepare("UPDATE articles SET cover_image = ?, updated_at = datetime('now') WHERE lang = 'tr' AND legacy_id = 42 AND cover_image <> ?").run(kapak, kapak);
console.log(r.changes ? 'Kapak değiştirildi.' : 'Kapak zaten güncel.');
db.close();
