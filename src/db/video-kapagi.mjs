// "Trickshots with Turkish Archery Tackle" (EN 646) yazısının kapağı silinmiş bir YouTube videosunun resmiydi.
// Türkçe yazının kapağı konur. Yalnızca eski kapak duruyorsa değiştirir; tekrar çalıştırmak zararsızdır.
// Ayrıca Mecrâ yazısının (TR 2991 + EN) kaynakçasında Kerem Ağacıkoğlu makalesinin adresi yanlıştı (?p=1642), doğrusu ?page_id=2856.
// Antik Mısır yazısının (TR 1087) otomatik İngilizcesinde Flickr'dan silinmiş fotoğraf duruyordu; çevirisi beklendiği için Türkçe metnin güncel hali konur.
// Çalıştırma (proje klasöründe): node src/db/video-kapagi.mjs
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const db = new DatabaseSync(process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite'));
db.exec('PRAGMA busy_timeout = 20000;');
const tr = db.prepare("SELECT cover_image FROM articles WHERE lang = 'tr' AND slug = 'geleneksel-ekipman-ile-gosteri-atislari'").get();
const r = tr?.cover_image
  ? db.prepare("UPDATE articles SET cover_image = ?, updated_at = datetime('now') WHERE lang = 'en' AND slug = 'trickshots-with-turkish-archery-tackle' AND cover_image LIKE '%eD912MmpYNk%'").run(tr.cover_image)
  : { changes: 0 };
console.log(r.changes ? 'Kapak düzeltildi.' : 'Değişiklik gerekmedi.');
const k = db.prepare("UPDATE articles SET content_md = replace(content_md, 'https://www.tirendaz.com/tr/?p=1642', 'https://www.tirendaz.com/tr/?page_id=2856'), updated_at = datetime('now') WHERE content_md LIKE '%Mecrâ ve Kullanımı%' AND content_md LIKE '%https://www.tirendaz.com/tr/?p=1642%'").run();
console.log(k.changes ? `Kaynakça bağlantısı düzeltildi (${k.changes} yazı).` : 'Kaynakçada değişiklik gerekmedi.');
const e = db.prepare("SELECT e.id, t.content_md AS tr FROM articles e JOIN articles t ON t.id = e.auto_src WHERE e.lang = 'en' AND coalesce(e.auto_hash, '') = '' AND e.content_md LIKE '%32035900666%' AND t.content_md NOT LIKE '%32035900666%'").all();
for (const x of e) db.prepare("UPDATE articles SET content_md = ?, updated_at = datetime('now') WHERE id = ?").run(x.tr, x.id);
console.log(e.length ? 'Antik Mısır yazısının İngilizcesindeki silinmiş fotoğraf değiştirildi.' : 'Antik Mısır yazısında değişiklik gerekmedi.');
db.close();
