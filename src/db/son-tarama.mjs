// Son tarama: yalnızca http ile çalışan iki dış görsel (archeryhistory.com, lrgaf.org) HTTPS'li sitede açılmayabilir.
// Kapak ve kenar fotoğrafı olarak kullanıldıkları yerlerde sitenin kendi görselleri konur. Yazı içindeki halleri olduğu gibi kalır.
// Çalıştırma (proje klasöründe): node src/db/son-tarama.mjs   (tekrar çalıştırmak zararsızdır)
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import path from 'node:path';

const db = new DatabaseSync(process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite'));
db.exec('PRAGMA busy_timeout = 20000;');
const MAP = {
  'http://www.archeryhistory.com/broadheads/broadheadpics/broadheads21.jpg': '/images/makaleler/kanuni-av-minyaturu.jpg',
  'http://www.lrgaf.org/images/archery2.jpg': '/uploads/flickr/09cdc5c9f5bea402.jpg',
};
const hashOf = (a) => crypto.createHash('sha1').update(['v2', a.title, a.tldr, a.cover_caption, a.content_md, a.margin_items_json].join('\u0000')).digest('hex');
const get = (id) => db.prepare('SELECT * FROM articles WHERE id = ?').get(id);
const pairs = db.prepare("SELECT id AS en, auto_src AS tr, auto_hash FROM articles WHERE auto_src IS NOT NULL AND COALESCE(auto_hash, '') <> ''").all()
  .filter((p) => { const t = get(p.tr); return t && hashOf(t) === p.auto_hash; });
let n = 0;
db.exec('BEGIN IMMEDIATE');
for (const [from, to] of Object.entries(MAP)) {
  n += Number(db.prepare('UPDATE articles SET cover_image = ? WHERE cover_image = ?').run(to, from).changes);
  n += Number(db.prepare('UPDATE articles SET margin_items_json = replace(margin_items_json, ?, ?) WHERE instr(margin_items_json, ?) > 0').run(from, to, from).changes);
}
for (const p of pairs) db.prepare('UPDATE articles SET auto_hash = ? WHERE id = ?').run(hashOf(get(p.tr)), p.en);
db.exec('COMMIT');
console.log(n ? `Düzeltildi (${n} kayıt).` : 'Değişiklik gerekmedi.');
db.close();
