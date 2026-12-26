// Eski tirendaz.com ile karşılaştırmada çıkan eksikleri tamamlar:
//  1) Makale içindeki eski "?page_id=..." bağlantılarını yeni adreslere çevirir
//  2) Boş kaldığı için gizlenen iki İngilizce galeriyi (Türkçe eşlerinin fotoğraflarıyla) yayına alır
//  3) Eski sitede duran belgeleri (broşür, yarışma sonuçları, şem endam tablosu) indirir
// Önce yedek alır; tekrar çalıştırmak zararsızdır.
// Çalıştırma (proje klasöründe): node src/db/eski-site-tamamlama.mjs
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const PUBLIC = process.env.PUBLIC_DIR || path.resolve(process.cwd(), 'public');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
const backup = path.resolve(path.dirname(DB_PATH), `yedek-eskisite-${stamp}.sqlite`);
db.exec(`VACUUM INTO '${backup.replace(/'/g, "''")}'`);
console.log('Yedek alındı:', backup);

// 1) Belgeler: eski adresleriyle aynı yola kaydedilir, dışarıdan verilmiş bağlantılar da çalışır
const FILES = [
  ['doc/Turkish_Archery_Brochure.pdf', (b) => b.subarray(0, 4).toString() === '%PDF'],
  ['xls/sem_endam.xls', (b) => b.readUInt32BE(0) === 0xd0cf11e0],
  ['yarisma/UNSAL_YUCEL_OK_KOSUSU_SONUCLARI_TR.xls', (b) => b.readUInt32BE(0) === 0xd0cf11e0],
  ['yarisma/UNSAL_YUCEL_OK_KOSUSU_SONUCLARI_EN.xls', (b) => b.readUInt32BE(0) === 0xd0cf11e0],
  ['yarisma/DSC_0257.JPG', (b) => b[0] === 0xff && b[1] === 0xd8],
];
const have = new Set();
for (const [rel, valid] of FILES) {
  const target = path.join(PUBLIC, ...rel.split('/'));
  if (fs.existsSync(target)) { have.add(rel); console.log('Belge zaten var:', rel); continue; }
  try {
    const res = await fetch('https://www.tirendaz.com/' + rel, { signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 500 || !valid(buf)) throw new Error('beklenen dosya türü değil');
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, buf);
    have.add(rel);
    console.log('Belge indirildi:', rel);
  } catch (e) {
    console.log('BELGE İNDİRİLEMEDİ:', rel, '-', e.message);
  }
}

db.exec('BEGIN');
let links = 0;
const find = db.prepare("SELECT slug, title FROM articles WHERE lang = ? AND legacy_id = ? AND status <> 'trash'");
const save = db.prepare("UPDATE articles SET content_md = ?, updated_at = datetime('now') WHERE id = ?");

// 2) Boş galeriler
for (const [enId, trId, intro] of [
  [382, 711, 'Photos from Fatih Genel’s visit.'],
  [384, 777, 'Scenes from the 2010 Sâdâbâd demonstration.'],
]) {
  const en = db.prepare("SELECT id, content_md FROM articles WHERE lang = 'en' AND legacy_id = ?").get(enId);
  const tr = db.prepare("SELECT content_md, cover_image FROM articles WHERE lang = 'tr' AND legacy_id = ?").get(trId);
  if (!en || !tr || (en.content_md || '').includes('photo-grid')) continue;
  const at = tr.content_md.indexOf('<div class="photo-grid">');
  if (at === -1) continue;
  db.prepare("UPDATE articles SET content_md = ?, cover_image = ?, status = 'published', updated_at = datetime('now') WHERE id = ?")
    .run(`${intro}\n\n${tr.content_md.slice(at)}`, tr.cover_image, en.id);
  console.log('Galeri yayına alındı (EN):', enId);
}

// 3) Bağlantılar
for (const a of db.prepare('SELECT id, lang, content_md FROM articles').all()) {
  const src = a.content_md || '';
  let out = src.replace(/\[([^\]]*)\]\(((?:https?:\/\/(?:www\.)?tirendaz\.com\/(tr|en)\/?)?\?(?:page_id|p)=(\d+))\)/g, (full, text, _url, lang, id) => {
    const l = lang || a.lang;
    const t = find.get(l, Number(id));
    if (!t) return full;
    links++;
    const label = /^https?:\/\//.test(text.trim()) ? t.title.replace(/[[\]]/g, '') : text;
    return `[${label}](/${l}/makaleler/${t.slug})`;
  });
  out = out.replace(/\]\(\.\.\/((?:doc|xls|yarisma)\/[^)\s]+)\)/g, (full, rel) => (have.has(rel) ? `](/${rel})` : full));
  if (a.lang === 'en' && out.includes('SONUCLARI_EN.xls') && have.has('yarisma/DSC_0257.JPG') && !out.includes('DSC_0257')) {
    out += '\n\n![](/yarisma/DSC_0257.JPG)';
  }
  if (out !== src) save.run(out, a.id);
}
db.exec('COMMIT');
console.log(`Bitti. Düzeltilen bağlantı: ${links}`);
db.close();
