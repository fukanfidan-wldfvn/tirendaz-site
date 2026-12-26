// "Zaman Treni" (TR 2263): silinmiş YouTube videosunun yerine Ulusal Kanal'ın kendi yüklediği kaydı koyar.
// Önce yedek alır; tekrar çalıştırmak zararsızdır.
// Çalıştırma (proje klasöründe): node src/db/zaman-treni.mjs
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
db.exec(`VACUUM INTO '${path.resolve(path.dirname(DB_PATH), `yedek-zamantreni-${stamp}.sqlite`).replace(/'/g, "''")}'`);
console.log('Yedek alındı.');
const r = db.prepare("UPDATE articles SET content_md = replace(content_md, 'Y-K20mt76_A', 'nrD2CpXmisU'), updated_at = datetime('now') WHERE instr(content_md, 'Y-K20mt76_A') > 0").run();
console.log(r.changes ? `Video değiştirildi (${r.changes} yazı).` : 'Video zaten güncel.');
console.log('Bitti.');
db.close();
