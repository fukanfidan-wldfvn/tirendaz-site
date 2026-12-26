// "Sıradışı Teknikler: Carmakî ve Mecrâ" (TR 1778) yazısındaki yazım hatalarını düzeltir.
// Önce yedek alır; tekrar çalıştırmak zararsızdır.
// Çalıştırma (proje klasöründe): node src/db/carmaki-yazim.mjs
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
db.exec(`VACUUM INTO '${path.resolve(path.dirname(DB_PATH), `yedek-carmaki-${stamp}.sqlite`).replace(/'/g, "''")}'`);
console.log('Yedek alındı.');
const FIX = [['okçuuğuna', 'okçuluğuna'], ['zenginlğin', 'zenginliğin'], ['Göktükler', 'Göktürkler'], ['sağladığı bir çok avantaj', 'sağladığı birçok avantaj']];
let n = 0;
for (const col of ['content_md', 'subtitle', 'tldr', 'meta_description', 'margin_items_json'])
  for (const [eski, yeni] of FIX)
    n += Number(db.prepare(`UPDATE articles SET ${col} = replace(${col}, ?, ?), updated_at = datetime('now') WHERE lang = 'tr' AND legacy_id = 1778 AND instr(${col}, ?) > 0`).run(eski, yeni, eski).changes);
console.log(n ? 'Yazım hataları düzeltildi.' : 'Zaten düzeltilmiş.');
console.log('Bitti.');
db.close();
