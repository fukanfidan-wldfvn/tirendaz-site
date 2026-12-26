// Şinasi Acar'ın özgeçmişini ekler, Dr. Tanyeri Uslu'nun unvanını güvenceye alır.
// Önce yedek alır; tekrar çalıştırmak zararsızdır.
// Çalıştırma (proje klasöründe): node src/db/yazar-guncelleme.mjs
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
db.exec(`VACUUM INTO '${path.resolve(path.dirname(DB_PATH), `yedek-yazar-${stamp}.sqlite`).replace(/'/g, "''")}'`);
console.log('Yedek alındı.');

const TR = 'Şinasi Acar, 1962 yılında İstanbul Teknik Üniversitesi (İTÜ) Elektrik Fakültesi’nden yüksek mühendis (yüksek lisans düzeyinde) olarak mezun olmuştur.';
const EN = 'Şinasi Acar graduated from the Faculty of Electrical Engineering of Istanbul Technical University (ITU) in 1962 with a master’s-level engineering degree.';
const a = db.prepare("UPDATE authors SET bio_tr = ?, bio_en = ?, updated_at = datetime('now') WHERE slug = 'sinasi-acar' AND (bio_tr <> ? OR bio_en <> ?)").run(TR, EN, TR, EN);
const b = db.prepare("UPDATE authors SET name = 'Dr. Tanyeri Uslu' WHERE name = 'Tanyeri Uslu'").run();
console.log('Şinasi Acar özgeçmişi:', a.changes ? 'eklendi' : 'zaten güncel');
console.log('Dr. Tanyeri Uslu unvanı:', b.changes ? 'eklendi' : 'zaten var');
console.log('Bitti.');
db.close();
