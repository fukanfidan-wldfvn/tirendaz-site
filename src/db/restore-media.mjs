// Orijinal tirendaz.com'dan aktarım sırasında kaybolan fotoğraf galerilerini ve videoları geri yükler,
// artık açılmayan eski Picasa (ggpht) görsellerini kaldırır ve kapağı olmayan içeriklere kapak atar.
// Çalıştırma (proje klasöründe): node src/db/restore-media.mjs
// Sadece rapor almak için:        node src/db/restore-media.mjs --dry
// Önce veritabanının yedeği data/ klasörüne alınır. Site açıkken de çalıştırılabilir.
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const DRY = process.argv.includes('--dry');
const here = path.dirname(fileURLToPath(import.meta.url));
// Anahtar: dil + eski WordPress numarası. imgs: orijinal sayfadaki eksik fotoğraflar, yt: eksik YouTube videoları.
const MEDIA = JSON.parse(fs.readFileSync(path.join(here, 'original-media.json'), 'utf8'));

const DEAD_IMG = /!\[[^\]]*\]\(\s*https?:\/\/lh\d+\.ggpht\.com\/[^)]*\)\s*/g;
const IMG_URL = /!\[[^\]]*\]\(\s*(https?:\/\/[^)\s]+)/g;
const YT_ID = /(?:youtube\.com\/(?:watch\?v=|embed\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/;

const httpsFlickr = (s) => (s || '').replace(/http:\/\/((?:farm\d+|c\d+|live)\.static\.?flickr\.com)/g, 'https://$1');
const isDead = (u) => /ggpht\.com/.test(u || '');

function pickCover(md) {
  for (const m of md.matchAll(IMG_URL)) {
    if (!isDead(m[1])) return m[1];
  }
  const yt = md.match(YT_ID);
  if (yt) return `https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg`;
  const dm = md.match(/dailymotion\.com\/(?:swf\/video\/|video\/|embed\/video\/)([a-z0-9]+)/i);
  return dm ? `https://www.dailymotion.com/thumbnail/video/${dm[1]}` : '';
}

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');

if (!DRY) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const backup = path.resolve(path.dirname(DB_PATH), `yedek-medya-${stamp}.sqlite`);
  db.exec(`VACUUM INTO '${backup.replace(/'/g, "''")}'`);
  console.log('Yedek alındı:', backup);
}

const rows = db.prepare('SELECT id, lang, legacy_id, title, status, content_md, cover_image, margin_items_json FROM articles').all();
const update = db.prepare(
  "UPDATE articles SET content_md = ?, cover_image = ?, margin_items_json = ?, updated_at = datetime('now') WHERE id = ?"
);

const hide = db.prepare("UPDATE articles SET status = 'draft', updated_at = datetime('now') WHERE id = ?");

const stats = { galeri: 0, foto: 0, video: 0, kirikSilinen: 0, kapak: 0, degisen: 0, gizlenen: 0 };

db.exec('BEGIN');
try {
  for (const r of rows) {
    let md = httpsFlickr(r.content_md || '');
    let cover = httpsFlickr(r.cover_image || '');
    let margin = httpsFlickr(r.margin_items_json || '');
    const notes = [];

    // 1) Açılmayan Picasa görsellerini kaldır
    const dead = md.match(DEAD_IMG);
    if (dead) {
      md = md.replace(DEAD_IMG, '').replace(/\n{3,}/g, '\n\n').trim();
      stats.kirikSilinen += dead.length;
      notes.push(`${dead.length} kırık görsel kaldırıldı`);
    }
    if (margin) {
      try {
        const items = JSON.parse(margin);
        if (Array.isArray(items)) {
          const kept = items.filter((it) => !(it && it.type === 'photo' && isDead(it.imageUrl)));
          if (kept.length !== items.length) margin = JSON.stringify(kept);
        }
      } catch { /* bozuk JSON: dokunma */ }
    }
    if (isDead(cover)) cover = '';

    // 2) Orijinal sitede olup aktarımda kaybolan galeri / fotoğraf / videolar
    const media = MEDIA[`${r.lang}${r.legacy_id}`];
    if (media) {
      const imgs = (media.imgs || []).filter((u) => !md.includes(u));
      if (imgs.length) {
        const figures = imgs.map((u) => `![](${u})`).join('\n\n');
        md += media.gallery && imgs.length > 1
          ? `\n\n<div class="photo-grid">\n\n${figures}\n\n</div>`
          : `\n\n${figures}`;
        if (media.gallery) stats.galeri++;
        stats.foto += imgs.length;
        notes.push(`${imgs.length} fotoğraf geri yüklendi`);
      }
      const yts = (media.yt || []).filter((id) => !md.includes(id));
      if (yts.length) {
        md += '\n\n' + yts.map((id) => `https://www.youtube.com/watch?v=${id}`).join('\n\n');
        stats.video += yts.length;
        notes.push(`${yts.length} video geri yüklendi`);
      }
    }

    // 3) Kapak yoksa içerikteki ilk sağlam fotoğraf ya da video küçük resmi
    if (!cover) {
      cover = pickCover(md);
      if (cover) {
        stats.kapak++;
        notes.push('kapak atandı');
      }
    }

    md = md.trim();

    // İçeriği yalnızca açılmayan Picasa fotoğraflarından oluşan sayfa boş kaldıysa yayından kaldır (taslağa al)
    if (!md && (r.content_md || '').trim() && r.status === 'published') {
      stats.gizlenen++;
      console.log(`[${r.lang}] ${r.title}: içeriği tamamen açılmayan fotoğraflardan oluşuyordu, taslağa alındı`);
      if (!DRY) hide.run(r.id);
    }
    if (md !== (r.content_md || '') || cover !== (r.cover_image || '') || margin !== (r.margin_items_json || '')) {
      stats.degisen++;
      if (notes.length) console.log(`[${r.lang}] ${r.title}: ${notes.join(', ')}`);
      if (!DRY) update.run(md, cover, margin, r.id);
    }
  }
  db.exec(DRY ? 'ROLLBACK' : 'COMMIT');
} catch (err) {
  db.exec('ROLLBACK');
  throw err;
}

console.log(`\nBitti${DRY ? ' (deneme, hiçbir şey kaydedilmedi)' : ''}.`);
console.log(`Geri yüklenen galeri: ${stats.galeri}, fotoğraf: ${stats.foto}, video: ${stats.video}`);
console.log(`Kaldırılan kırık Picasa görseli: ${stats.kirikSilinen}, yeni kapak atanan: ${stats.kapak}, taslağa alınan boş sayfa: ${stats.gizlenen}`);
console.log(`Değişen içerik: ${stats.degisen} / ${rows.length}`);
db.close();
