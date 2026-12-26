// "Avda Yay ve Ok Kullanımı" yazısındaki dış siteden gelen ok ucu fotoğrafının yerine Wikimedia Commons'tan serbest lisanslı fotoğraf koyar,
// "Kitaplar" / "Books" yazısından dış siteden gelen kitap kapağını kaldırır (kitap Yayınlar sayfasında var).
// Çalıştırma (proje klasöründe): node src/db/ok-uclari-fotografi.mjs   (tekrar çalıştırmak zararsızdır)
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const FILE = path.resolve(process.cwd(), 'public', 'images', 'makaleler', 'kesici-ok-uclari.jpg');
const SRC = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/62/Pfeilspitzen_hg.jpg/1280px-Pfeilspitzen_hg.jpg';
if (!fs.existsSync(FILE)) {
  try {
    const res = await fetch(SRC, { headers: { 'User-Agent': 'TirendazWeb/1.0 (https://www.tirendaz.com; tirendaz@tirendaz.com)' }, signal: AbortSignal.timeout(60000) });
    const b = Buffer.from(await res.arrayBuffer());
    if (!res.ok || b[0] !== 0xff || b[1] !== 0xd8) throw new Error(`yanıt ${res.status}`);
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE, b);
    console.log(`Fotoğraf indi (${Math.round(b.length / 1024)} KB).`);
  } catch (e) {
    console.log(`Fotoğraf inemedi (${e.message}). Hiçbir şey değiştirilmedi; biraz sonra yeniden çalıştırın.`);
    process.exit(1);
  }
}

const db = new DatabaseSync(process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite'));
db.exec('PRAGMA busy_timeout = 20000;');
const OLD = '![](http://www.archeryhistory.com/broadheads/broadheadpics/broadheads21.jpg)\n\nPicture courtesy of [http://www.archeryhistory.com/](http://www.archeryhistory.com/)';
const NEW = '![Taştan yontulmuş ok uçları](/images/makaleler/kesici-ok-uclari.jpg)\n\n*Tarih öncesi kesici ok uçlarının taştan yontulmuş kopyaları (Fotoğraf: [Hannes Grobe, Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Pfeilspitzen_hg.jpg), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/))*';
const BOOK = '![](http://www.lrgaf.org/images/archery2.jpg)\n\n';
const LETTER = '[A](http://www.lrgaf.org/images/archery2.jpg)sian Archery';

const hashOf = (a) => crypto.createHash('sha1').update(['v2', a.title, a.tldr, a.cover_caption, a.content_md, a.margin_items_json].join('\u0000')).digest('hex');
const get = (id) => db.prepare('SELECT * FROM articles WHERE id = ?').get(id);
const pairs = db.prepare("SELECT id AS en, auto_src AS tr, auto_hash FROM articles WHERE auto_src IS NOT NULL AND COALESCE(auto_hash, '') <> ''").all()
  .filter((p) => { const t = get(p.tr); return t && hashOf(t) === p.auto_hash; });
let n = 0;
db.exec('BEGIN IMMEDIATE');
for (const [from, to] of [[OLD, NEW], [BOOK, ''], [LETTER, 'Asian Archery']]) {
  n += Number(db.prepare('UPDATE articles SET content_md = replace(content_md, ?, ?) WHERE instr(content_md, ?) > 0').run(from, to, from).changes);
}
for (const p of pairs) db.prepare('UPDATE articles SET auto_hash = ? WHERE id = ?').run(hashOf(get(p.tr)), p.en);
db.exec('COMMIT');
console.log(n ? `Düzeltildi (${n} yer).` : 'Değişiklik gerekmedi, zaten düzeltilmiş.');
db.close();
