// Picasa kapanınca fotoğrafsız kalan makalelere fotoğraf ekler (TR ve EN sürümleri).
//  - Yaycı Yusuf Beşe: makalenin yayımlanmış PDF'indeki özgün fotoğraflar
//  - Osmanlı Kompozit Yayı: S. Cem Dönmez'in aynı PDF'teki yay fotoğrafları
//  - Koyun Boynuzu ve Avda Yay ve Ok: Wikimedia Commons (kaynak ve lisans fotoğrafın altında)
// Önce yedek alır; tekrar çalıştırmak zararsızdır.
// Çalıştırma (proje klasöründe): node src/db/makale-fotograflari.mjs
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const DIR = path.resolve(process.env.PUBLIC_DIR || path.resolve(process.cwd(), 'public'), 'images', 'makaleler');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
const backup = path.resolve(path.dirname(DB_PATH), `yedek-fotograf-${stamp}.sqlite`);
db.exec(`VACUUM INTO '${backup.replace(/'/g, "''")}'`);
console.log('Yedek alındı:', backup);
fs.mkdirSync(DIR, { recursive: true });

const T = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/';
const REMOTE = {
  'merinos-kocu.jpg': T + '3/30/Merino_ram.JPG/960px-Merino_ram.JPG',
  'kanuni-av-minyaturu.jpg': T + '9/93/Hunting_scene_with_Suleiman_the_Magnificent_hunting_alongside_his_eventual_successor_Prince_Selim._Miniature_of_the_16th_century._Suleymanname._Istanbul%2C_Topkapi_Sarayi_Museum_Library.jpg/960px-thumbnail.jpg',
  '3d-hedef-atisi.jpg': T + 'e/e7/3D_game_hunting_0001.jpg/960px-3D_game_hunting_0001.jpg',
  '3d-geyik-hedefi.jpg': T + 'b/b5/3D_target_Deer_at_spruce.jpg/960px-3D_target_Deer_at_spruce.jpg',
};
for (const [name, url] of Object.entries(REMOTE)) {
  const f = path.join(DIR, name);
  if (fs.existsSync(f)) continue;
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'TirendazWeb/1.0 (https://www.tirendaz.com; tirendaz@tirendaz.com)' }, signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const b = Buffer.from(await res.arrayBuffer());
    if (b.length < 5000 || b[0] !== 0xff || b[1] !== 0xd8) throw new Error('görsel değil');
    fs.writeFileSync(f, b);
    console.log('İndirildi:', name);
  } catch (e) { console.log('FOTOĞRAF İNDİRİLEMEDİ:', name, '-', e.message); }
}

// [dil, eski numara, [ [aranan satır başı, 'once'|'sonra', dosya, kısa ad, alt yazı] ]]
const Y = (n) => `yusuf-bese-resim-${String(n).padStart(2, '0')}.jpg`;
const trFig = [1, 2, 4, 5, 6, 7, 8, 9, 10];
const JOBS = [
  ['tr', 617, [
    ['Bugünkü dille tutanak metninde', 'once', 'yusuf-bese-belge.jpg', 'Tereke belgesi', '13 Receb 1117 tarihli belge. BOA, Kısmet-i Askeriyye Mahkemesi, 23/96 ve 97.'],
    ...trFig.flatMap((n) => n === 2
      ? [['**Resim 2 ve 3', 'once', Y(2), 'Resim 2', ''], ['**Resim 2 ve 3', 'once', Y(3), 'Resim 3', '']]
      : [[`**Resim ${n}:`, 'once', Y(n), `Resim ${n}`, '']]),
  ]],
  ['en', 316, [
    ['*“Yusuf Beşe the bowyer', 'once', 'yusuf-bese-belge.jpg', 'The court record', 'The court record of 13 Rajab 1117 (1705). BOA, Kısmet-i Askeriyye Mahkemesi, 23/96 and 97.'],
    ['**Picture 1:', 'once', Y(1), 'Picture 1', ''],
    ['**Pictures 2 and 3', 'once', Y(2), 'Picture 2', ''], ['**Pictures 2 and 3', 'once', Y(3), 'Picture 3', ''],
    ...[4, 5, 6, 7, 8].map((n) => [`**Picture ${n}:`, 'once', Y(n), `Picture ${n}`, '']),
    ['**Picture 10:', 'once', Y(9), 'Picture 10', ''],
  ]],
  ['tr', 578, [
    ['**Osmanlı Yayının Bölümleri**', 'sonra', Y(9), 'Osmanlı yayı', 'Kurulu olmayan bir Osmanlı-Türk yayı (Yay: S. Cem Dönmez. Fotoğraf: Fuat Özveri).'],
    ['Salda sinir döşemek', 'sonra', Y(4), 'Sinir demetleri', 'Kullanılacak sinir (tendon) tartılarak belirlenir ve yayın sırtına döşenir (Yay ve fotoğraf: S. Cem Dönmez).'],
    ['Osmanlı yayında salın karın kısmı', 'sonra', Y(3), 'Taşin olukları', 'Boynuzun ahşap iskelete daha iyi tutunması için açılan taşin olukları (Yay: S. Cem Dönmez. Fotoğraf: Fuat Özveri).'],
    ['**BAŞ**', 'sonra', Y(1), 'Kasan ve yay başı', 'Yay kolunun ucu: kasan ve baş (Fotoğraf: Fuat Özveri).'],
  ]],
  ['tr', 512, [
    ['Merinos boynuzu burguludur', 'sonra', 'merinos-kocu.jpg', 'Merinos koçu', 'Burgulu boynuzlarıyla bir merinos koçu (Fotoğraf: [Cgoodwin, Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Merino_ram.JPG), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)).'],
  ]],
  ['en', 322, [
    ['The shape of the horn of merino', 'sonra', 'merinos-kocu.jpg', 'Merino ram', 'A merino ram with its helical horns (Photograph: [Cgoodwin, Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Merino_ram.JPG), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)).'],
  ]],
  ['tr', 564, [
    ['Türklerde av kültürü Dede Korkut', 'sonra', 'kanuni-av-minyaturu.jpg', 'Osmanlı minyatüründe av', 'Kanunî Sultan Süleyman ve Şehzade Selim avda, 16. yüzyıl Osmanlı minyatürü. Topkapı Sarayı Müzesi Kütüphanesi (Wikimedia Commons, kamu malı).'],
    ['**Saha Okçuluğu ve 3-D hedefler', 'sonra', '3d-hedef-atisi.jpg', '3 boyutlu hedefe atış', 'Arazide 3 boyutlu bir ayı hedefine atış (Fotoğraf: [Florian Schaeffer, Wikimedia Commons](https://commons.wikimedia.org/wiki/File:3D_game_hunting_0001.jpg), [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5/)).'],
    ['Saha okçuluğu, hedeflerin av şartlarını', 'sonra', '3d-geyik-hedefi.jpg', '3 boyutlu geyik hedefi', '3 boyutlu geyik hedefi (Fotoğraf: [Byp, Wikimedia Commons](https://commons.wikimedia.org/wiki/File:3D_target_Deer_at_spruce.jpg), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)).'],
  ]],
];

let total = 0;
db.exec('BEGIN');
for (const [lang, id, items] of JOBS) {
  const a = db.prepare('SELECT id, title, content_md FROM articles WHERE lang = ? AND legacy_id = ?').get(lang, id);
  if (!a) { console.log('Makale bulunamadı:', lang, id); continue; }
  const lines = a.content_md.split('\n');
  let n = 0;
  for (const [start, where, file, alt, caption] of items) {
    const url = `/images/makaleler/${file}`;
    if (lines.some((l) => l.includes(url))) continue;
    if (!fs.existsSync(path.join(DIR, file))) { console.log('  dosya yok, atlandı:', file); continue; }
    const i = lines.findIndex((l) => l.startsWith(start));
    if (i === -1) { console.log('  yeri bulunamadı, atlandı:', file, '|', start); continue; }
    const block = [`![${alt}](${url})`, '', ...(caption ? [`*${caption}*`, ''] : [])];
    if (where === 'once') lines.splice(i, 0, ...block);
    else lines.splice(i + 1, 0, '', ...block);
    n++;
  }
  if (n) db.prepare("UPDATE articles SET content_md = ?, updated_at = datetime('now') WHERE id = ?").run(lines.join('\n'), a.id);
  total += n;
  console.log(`${a.title}: ${n} fotoğraf eklendi`);
}
db.exec('COMMIT');
console.log(`Bitti. Toplam: ${total}`);
db.close();
