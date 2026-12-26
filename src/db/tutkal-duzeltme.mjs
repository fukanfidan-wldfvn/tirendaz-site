// Sinir tutkalı makalesinde (TR 2899) Furkan Fidan'ın onayladığı üç bilgi düzeltmesi.
// Önce yedek alır; tekrar çalıştırmak zararsızdır.
// Çalıştırma (proje klasöründe): node src/db/tutkal-duzeltme.mjs
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
db.exec(`VACUUM INTO '${path.resolve(path.dirname(DB_PATH), `yedek-tutkal-${stamp}.sqlite`).replace(/'/g, "''")}'`);
console.log('Yedek alındı.');

const FIX = [
  ['ön-yanlarda ikişer tane olmak üzere', 'ön-yanlarda birer tane olmak üzere'],
  ['ön siniri bir kılıf gibi kaplayan', 'arka siniri bir kılıf gibi kaplayan'],
  ['Andreas Libavius tarafından 17. yüzyılın ortalarında', 'Andreas Libavius tarafından 17. yüzyılın başlarında'],
];
const a = db.prepare("SELECT id, content_md FROM articles WHERE lang = 'tr' AND legacy_id = 2899").get();
if (!a) { console.log('HATA: Yazı bulunamadı.'); process.exit(1); }
let m = a.content_md;
for (const [eski, yeni] of FIX) {
  if (m.includes(eski)) { m = m.replace(eski, yeni); console.log('Düzeltildi:', yeni); }
  else console.log(m.includes(yeni) ? 'Zaten doğru:' : 'BULUNAMADI:', yeni);
}
if (m !== a.content_md) db.prepare("UPDATE articles SET content_md = ?, updated_at = datetime('now') WHERE id = ?").run(m, a.id);
// Kenardaki alıntı kartında da aynı cümle geçiyor
const k = db.prepare("UPDATE articles SET margin_items_json = replace(margin_items_json, ?, ?), updated_at = datetime('now') WHERE id = ? AND instr(margin_items_json, ?) > 0").run(FIX[1][0], FIX[1][1], a.id, FIX[1][0]);
if (k.changes) console.log('Kenar alıntısı düzeltildi.');
console.log('Bitti.');
db.close();
