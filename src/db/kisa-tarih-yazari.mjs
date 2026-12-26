// Eski sitede imzasız olan uzun konu yazılarının yazarını Dr. Murat Özveri yapar (Furkan Fidan bildirdi).
// 169 Kısa Tarihi, 677 Osmanlı-Türk Yayı, 651 Menzil Okçuluğu, 277 Eğitimin Esasları, 552 Puta Atışları,
// 280 Yaşayan Dilimize Etkileri, 679 Osmanlı-Türk Okları. Kısa olanlar "Tirendâz" kalır.
// Önce yedek alır; tekrar çalıştırmak zararsızdır.
// Çalıştırma (proje klasöründe): node src/db/kisa-tarih-yazari.mjs
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
db.exec(`VACUUM INTO '${path.resolve(path.dirname(DB_PATH), `yedek-kisatarih-${stamp}.sqlite`).replace(/'/g, "''")}'`);
console.log('Yedek alındı.');
const y = db.prepare("SELECT id FROM authors WHERE slug = 'dr-murat-ozveri'").get();
if (!y) { console.log('HATA: Yazar bulunamadı.'); process.exit(1); }
let n = 0;
for (const no of [169, 677, 651, 277, 552, 280, 679]) {
  const a = db.prepare("SELECT id, title, author_id FROM articles WHERE lang = 'tr' AND legacy_id = ?").get(no);
  if (!a) { console.log('Yazı bulunamadı:', no); continue; }
  if (a.author_id === y.id) continue;
  db.prepare("UPDATE articles SET author_id = ?, author_display = '', coauthor_ids = '', updated_at = datetime('now') WHERE id = ?").run(y.id, a.id);
  console.log('Dr. Murat Özveri:', a.title);
  n++;
}
console.log(`Bitti. Değişen yazı: ${n}`);
db.close();
