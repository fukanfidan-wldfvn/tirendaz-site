// Yazar adı: "Cem Dönmez" → "S. Cem Dönmez" (Süleyman Cem Dönmez; Furkan Fidan bildirdi). Sayfa adresi değişmez.
// Önce yedek alır; tekrar çalıştırmak zararsızdır.
// Çalıştırma (proje klasöründe): node src/db/cem-donmez-adi.mjs
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
db.exec(`VACUUM INTO '${path.resolve(path.dirname(DB_PATH), `yedek-cemdonmez-${stamp}.sqlite`).replace(/'/g, "''")}'`);
console.log('Yedek alındı.');
const y = db.prepare("SELECT id, name FROM authors WHERE slug = 'cem-donmez'").get();
if (!y) console.log('HATA: Yazar bulunamadı.');
else if (y.name === 'S. Cem Dönmez') console.log('Zaten doğru: S. Cem Dönmez');
else {
  db.prepare("UPDATE authors SET name = 'S. Cem Dönmez', updated_at = datetime('now') WHERE id = ?").run(y.id);
  console.log('Ad düzeltildi: S. Cem Dönmez');
}
// Balık Tutkalı yazısının içindeki imza da aynı olsun
const b = db.prepare("UPDATE articles SET content_md = replace(content_md, 'Yazan: Cem Dönmez', 'Yazan: S. Cem Dönmez'), updated_at = datetime('now') WHERE lang = 'tr' AND legacy_id = 191 AND instr(content_md, 'Yazan: Cem Dönmez') > 0").run();
if (b.changes) console.log('Yazı içindeki imza düzeltildi: Balık Tutkalı');
console.log('Bitti.');
db.close();
