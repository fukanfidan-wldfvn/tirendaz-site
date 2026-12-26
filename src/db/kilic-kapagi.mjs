// "Türk Kılıcı Tarihi ve Gelişimi" yazısının kapağını ve kenar fotoğraflarını yazının kendi Türk kılıcı fotoğraflarıyla değiştirir.
// Metin içindeki numaralı resimlere (Resim.1, Resim.2 ...) dokunmaz. Önce yedek alır; tekrar çalıştırmak zararsızdır.
// Çalıştırma (proje klasöründe): node src/db/kilic-kapagi.mjs
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import sharp from 'sharp';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const PUBLIC = process.env.PUBLIC_DIR || path.resolve(process.cwd(), 'public');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
db.exec(`VACUUM INTO '${path.resolve(path.dirname(DB_PATH), `yedek-kilic-${stamp}.sqlite`).replace(/'/g, "''")}'`);
console.log('Yedek alındı.');

const a = db.prepare("SELECT id, content_md, margin_items_json FROM articles WHERE lang = 'tr' AND legacy_id = 1304").get();
// "Resim.N" satırından sonraki ilk görselin adresi (Flickr ya da siteye inmiş hali)
const pic = (n) => {
  const m = a.content_md.match(new RegExp(`(?:^|\\n)Resim\\.${n}\\s*\\n+!\\[[^\\]]*\\]\\(([^)\\s]+)`));
  if (!m) throw new Error(`Resim.${n} bulunamadı`);
  return m[1];
};
// Flickr'ın yeni adresi (live.staticflickr.com) eski farmN adreslerinden hızlı ve kararlı; önce o denenir
const flickrUrls = (u) => {
  const h = u.replace(/^http:/, 'https:');
  const m = h.match(/^https:\/\/[^/]*flickr\.com\/(?:\d+\/)?(\d+\/\d+_[^/?]+)$/);
  return m ? [`https://live.staticflickr.com/${m[1]}`, h] : [h];
};
async function load(url) {
  if (url.startsWith('/')) return fs.readFileSync(path.join(PUBLIC, ...url.split('/').filter(Boolean)));
  for (let i = 1; ; i++) {
    try {
      const alt = flickrUrls(url);
      const r = await fetch(alt[(i - 1) % alt.length], { signal: AbortSignal.timeout(40000), headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) {
      if (i === 5) throw e;
      console.log('  Flickr yavaş, yeniden deneniyor...');
      await new Promise((s) => setTimeout(s, i * 4000));
    }
  }
}

// Yazım hataları (metin, kısa özet, kart yazısı ve arama motoru açıklaması)
let typos = 0;
for (const c of ['content_md', 'tldr', 'subtitle', 'meta_description']) {
  for (const [x, y] of [['Kılıç,tarihi, insanlığın', 'Kılıç, tarihi insanlığın'], ['tanışması kadar kadar eski', 'tanışması kadar eski'], ['biri olan olan çatışma', 'biri olan çatışma']]) {
    typos += Number(db.prepare(`UPDATE articles SET ${c} = replace(${c}, ?, ?) WHERE id = ? AND instr(${c}, ?) > 0`).run(x, y, a.id, x).changes);
  }
}
console.log('Düzeltilen yazım hatası:', typos);

const COVER = '/images/kapaklar/turk-kilici.jpg';
const file = path.join(PUBLIC, 'images', 'kapaklar', 'turk-kilici.jpg');
if (!fs.existsSync(file)) {
  try {
    // Kartlarda kabza ve uç kesilmesin diye siyah zeminde 16:9 oranına tamamlanır
    const out = await sharp(await load(pic(14)))
      .resize(1120, 640, { fit: 'inside' }).toBuffer()
      .then((b) => sharp({ create: { width: 1200, height: 675, channels: 3, background: '#000000' } }).composite([{ input: b, gravity: 'centre' }]).jpeg({ quality: 88 }).toBuffer());
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, out);
  } catch (e) {
    console.log('KAPAK İNDİRİLEMEDİ:', e.message, '- biraz sonra tekrar çalıştırın. Hiçbir şey değiştirilmedi.');
    process.exit(1);
  }
}

const items = JSON.parse(a.margin_items_json || '[]');
const photos = [
  { imageUrl: pic(13), caption: 'Fatih Sultan Mehmed’in kılıcı, Topkapı Sarayı' },
  { imageUrl: pic(16), caption: 'Türk kılıcının sonraki dönem örnekleri' },
];
let k = 0;
for (const it of items) if (it.type === 'photo' && photos[k]) Object.assign(it, photos[k++]);
db.prepare("UPDATE articles SET cover_image = ?, cover_caption = ?, margin_items_json = ?, updated_at = datetime('now') WHERE id = ?")
  .run(COVER, 'Osmanlı dönemi Türk kılıcı', JSON.stringify(items), a.id);
console.log(`Bitti. Kapak ve ${k} kenar fotoğrafı değişti.`);
db.close();
