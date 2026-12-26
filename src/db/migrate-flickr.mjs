// Flickr (staticflickr.com) görsellerini indirip sitenin kendi klasörüne taşır ve veritabanındaki adresleri günceller.
// Önce yedek alır, eski adresleri geri-alma dosyasına yazar. Tekrar çalıştırmak zararsızdır.
// Deneme (hiçbir şeyi değiştirmez):  node src/db/migrate-flickr.mjs --dry
// Gerçek çalıştırma:                 node src/db/migrate-flickr.mjs
// Albümler dışındaki yazılar:      node src/db/migrate-flickr.mjs --makaleler   (Ctrl+C ile durdurulabilir, sonra kaldığı yerden sürer)
// Her albümün ilk 10 fotoğrafı:     node src/db/migrate-flickr.mjs --album 10
// Yalnızca kapaklar (hızlı):         node src/db/migrate-flickr.mjs --kapaklar
// Geri alma:                         node src/db/migrate-flickr.mjs --rollback data/flickr-geri-alma.json
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';

const args = process.argv.slice(2);
const DRY = args.includes('--dry');
const COVERS_ONLY = args.includes('--kapaklar');
const ARTICLES_ONLY = args.includes('--makaleler'); // fotoğraf albümleri hariç
const ai = args.indexOf('--album'); // her albümden en fazla kaç fotoğraf
const PER_ALBUM = ai === -1 ? 0 : Math.max(1, parseInt(args[ai + 1], 10) || 10);
const ALBUMS = new Set(['Fotoğraf Albümleri', 'Galleries']);
const ri = args.indexOf('--rollback');
const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const OUT_DIR = path.resolve(process.cwd(), 'public', 'uploads', 'flickr');
const MAP_FILE = path.resolve(path.dirname(DB_PATH), 'flickr-geri-alma.json');
const REPORT_FILE = path.resolve(path.dirname(DB_PATH), 'flickr-kirik-gorseller.txt');

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');

const TARGETS = [
  ['articles', 'id', ['content_md', 'cover_image', 'margin_items_json']],
  ['authors', 'id', ['avatar_url']],
];

// ---- Geri alma
if (ri !== -1) {
  const map = JSON.parse(fs.readFileSync(path.resolve(args[ri + 1] || MAP_FILE), 'utf8'));
  let n = 0;
  for (const [table, idCol, cols] of TARGETS) {
    for (const row of db.prepare(`SELECT ${idCol} AS id, ${cols.join(',')} FROM ${table}`).all()) {
      for (const c of cols) {
        let v = row[c];
        if (typeof v !== 'string' || !v.includes('/uploads/flickr/')) continue;
        let nv = v;
        for (const [orig, local] of Object.entries(map)) nv = nv.split(local).join(orig);
        if (nv !== v) { db.prepare(`UPDATE ${table} SET ${c} = ? WHERE ${idCol} = ?`).run(nv, row.id); n++; }
      }
    }
  }
  console.log('Geri alındı, güncellenen alan sayısı:', n);
  process.exit(0);
}

const URL_RE = /https?:\/\/[^\s"'()\]<>\\]*?(?:static\.?flickr\.com|staticflickr\.com|i\.hizliresim\.com)\/[^\s"'()\]<>\\]*/gi;

// ---- Adresleri topla
const found = new Set();
if (PER_ALBUM) {
  const albums = db.prepare("SELECT category, content_md FROM articles WHERE status != 'trash' ORDER BY id").all().filter((a) => ALBUMS.has(a.category));
  let n = 0;
  for (const a of albums) {
    // sayfadaki sırayla ilk fotoğraflar; daha önce indirilmiş olanlar da sayıya dahildir
    const first = [...String(a.content_md).matchAll(/!\[[^\]]*\]\(\s*([^)\s]+)/g)].map((m) => m[1]).slice(0, PER_ALBUM);
    if (first.length) n++;
    for (const u of first) if (new RegExp(URL_RE.source, 'i').test(u)) found.add(u);
  }
  console.log(`Fotoğraflı albüm sayfası: ${n}, her birinden en fazla ${PER_ALBUM} fotoğraf`);
}
if (!PER_ALBUM) for (const [table, idCol, cols] of TARGETS) {
  for (const row of db.prepare(`SELECT ${idCol} AS id, ${cols.join(',')}${table === 'articles' ? ', category, status' : ''} FROM ${table}`).all()) {
    if (ARTICLES_ONLY && table === 'articles' && (ALBUMS.has(row.category) || row.status === 'trash')) continue;
    for (const c of cols) {
      if (COVERS_ONLY && c !== 'cover_image' && c !== 'avatar_url') continue;
      const v = row[c];
      if (typeof v === 'string') for (const m of v.matchAll(URL_RE)) found.add(m[0]);
    }
  }
}
console.log('Bulunan Flickr görsel adresi:', found.size);
if (DRY) { for (const u of [...found].slice(0, 15)) console.log('  ', u); console.log('(--dry: hiçbir şey indirilmedi/değiştirilmedi)'); process.exit(0); }

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
const backup = path.resolve(path.dirname(DB_PATH), `yedek-flickr-${stamp}.sqlite`);
db.exec(`VACUUM INTO '${backup.replace(/'/g, "''")}'`);
console.log('Yedek alındı:', backup);
fs.mkdirSync(OUT_DIR, { recursive: true });

function extOf(buf, type) {
  if (buf[0] === 0xff && buf[1] === 0xd8) return 'jpg';
  if (buf[0] === 0x89 && buf[1] === 0x50) return 'png';
  if (buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return 'webp';
  if (buf.subarray(0, 3).toString() === 'GIF') return 'gif';
  return null;
}

const map = fs.existsSync(MAP_FILE) ? JSON.parse(fs.readFileSync(MAP_FILE, 'utf8')) : {}; // eski adres -> yerel adres
const broken = [];
const list = [...found].filter((u) => !map[u]);
let done = 0;
// Flickr'ın yeni adresi (live.staticflickr.com) eski farmN adreslerinden hızlı ve kararlı; önce o denenir
const flickrUrls = (u) => {
  const h = u.replace(/^http:/, 'https:');
  const m = h.match(/^https:\/\/[^/]*flickr\.com\/(?:\d+\/)?(\d+\/\d+_[^/?]+)$/);
  return m ? [`https://live.staticflickr.com/${m[1]}`, h] : [h];
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let sharp = null;
try { sharp = (await import('sharp')).default; } catch { /* yoksa fotoğraflar olduğu gibi kaydedilir */ }
// Çok büyük özgün fotoğraflar ekranda gereken boya küçültülür (en fazla 1800 piksel)
async function shrink(buf, ext) {
  if (!sharp || buf.length < 900 * 1024 || !['jpg', 'png'].includes(ext)) return buf;
  try {
    const img = sharp(buf).rotate().resize({ width: 1800, height: 1800, fit: 'inside', withoutEnlargement: true });
    const out = await (ext === 'jpg' ? img.jpeg({ quality: 85, mozjpeg: true }) : img.png({ compressionLevel: 9 })).toBuffer();
    return out.length < buf.length ? out : buf;
  } catch { return buf; }
}
let stop = false;
process.on('SIGINT', () => { if (stop) process.exit(1); stop = true; console.log('\nDurduruluyor, inenler kaydediliyor…'); });
const pause = async (sec) => { for (let i = 0; i < sec && !stop; i++) await sleep(1000); };
let limits = 0; // üst üste "çok hızlı" yanıtı

async function work(u) {
  const alt = flickrUrls(u);
  for (let attempt = 1; attempt <= 4 && !stop;) {
    try {
      const res = await fetch(alt[(attempt - 1) % alt.length], { signal: AbortSignal.timeout(40000), headers: { 'User-Agent': 'Mozilla/5.0 (tirendaz-migrate)' } });
      if (res.status === 429) {
        // Flickr yavaşlamamızı istiyor: beklenir, aynı fotoğraf yeniden denenir
        if (++limits > 8) { stop = true; console.log('Flickr izin vermiyor. İnenler kaydedilecek; birkaç saat sonra aynı komutu yeniden çalıştırın.'); return; }
        const wait = Math.min(1800, Math.max(Number(res.headers.get('retry-after')) || 0, 120 * limits));
        console.log(`  Flickr yavaşlamamızı istedi, ${Math.ceil(wait / 60)} dakika bekleniyor…`);
        await pause(wait);
        continue;
      }
      if (!res.ok) { const e = new Error('HTTP ' + res.status); e.kalici = (res.status === 404 || res.status === 410) && attempt >= alt.length; throw e; }
      let buf = Buffer.from(await res.arrayBuffer());
      const ext = extOf(buf);
      if (!ext || buf.length < 500) throw new Error('görsel değil / çok küçük');
      buf = await shrink(buf, ext);
      const name = crypto.createHash('sha1').update(u).digest('hex').slice(0, 16) + '.' + ext;
      fs.writeFileSync(path.join(OUT_DIR, name), buf);
      map[u] = '/uploads/flickr/' + name;
      bytes += buf.length;
      limits = 0;
      break;
    } catch (e) {
      if (attempt === 4 || e.kalici) { broken.push(`${u}  ->  ${e.message}`); break; }
      await pause(attempt * 4);
      attempt++;
    }
  }
  done++;
  if (done % 25 === 0 || done === list.length) { console.log(`  ${done}/${list.length}  (${Math.round(bytes / 1048576)} MB)`); fs.writeFileSync(MAP_FILE, JSON.stringify(map, null, 1)); }
}
// Tek tek ve arada bekleyerek indirilir; hızlı istekleri Flickr engelliyor
let bytes = 0;
console.log(`İndirilecek: ${list.length} fotoğraf, yaklaşık ${Math.max(1, Math.round(list.length * 1.8 / 60))} dakika.`);
for (const u of list) {
  if (stop) break;
  await work(u);
  if (!stop) await sleep(1000);
}
fs.writeFileSync(MAP_FILE, JSON.stringify(map, null, 1));
fs.writeFileSync(REPORT_FILE, broken.join('\n') + (broken.length ? '\n' : ''));

// ---- Veritabanını güncelle (uzun adresler önce, kısmi eşleşme olmasın)
const keys = Object.keys(map).sort((a, b) => b.length - a.length);
let changed = 0;
// Otomatik İngilizce sayfalar: yalnızca fotoğraf adresi değişti diye yazı baştan çevrilmesin (src/lib/oto-ceviri.ts içindeki hashOf ile aynı)
const hasAuto = db.prepare('PRAGMA table_info(articles)').all().some((c) => c.name === 'auto_hash');
const hashOf = (a) => crypto.createHash('sha1').update(['v2', a.title, a.tldr, a.cover_caption, a.content_md, a.margin_items_json].join('\u0000')).digest('hex');
const pairs = hasAuto ? db.prepare("SELECT e.id AS en, t.* FROM articles e JOIN articles t ON t.id = e.auto_src WHERE e.auto_hash != ''").all()
  .filter((t) => db.prepare('SELECT auto_hash FROM articles WHERE id = ?').get(t.en).auto_hash === hashOf(t)).map((t) => [t.en, t.id]) : [];
db.exec('BEGIN IMMEDIATE');
for (const [table, idCol, cols] of TARGETS) {
  for (const row of db.prepare(`SELECT ${idCol} AS id, ${cols.join(',')} FROM ${table}`).all()) {
    for (const c of cols) {
      const v = row[c];
      if (typeof v !== 'string') continue;
      let nv = v;
      for (const k of keys) if (nv.includes(k)) nv = nv.split(k).join(map[k]);
      if (nv !== v) { db.prepare(`UPDATE ${table} SET ${c} = ? WHERE ${idCol} = ?`).run(nv, row.id); changed++; }
    }
  }
}
for (const [en, tr] of pairs) db.prepare('UPDATE articles SET auto_hash = ? WHERE id = ?').run(hashOf(db.prepare('SELECT * FROM articles WHERE id = ?').get(tr)), en);
db.exec('COMMIT');
console.log(`${stop ? 'Durduruldu' : 'Bitti'}. Bu sefer inen: ${list.filter((u) => map[u]).length}, kalan: ${list.filter((u) => !map[u]).length - broken.length}, toplam inmiş: ${Object.keys(map).length}, indirilemeyen: ${broken.length}, güncellenen alan: ${changed}`);
console.log('Geri alma haritası:', MAP_FILE);
if (broken.length) console.log('İndirilemeyenler listesi:', REPORT_FILE);
