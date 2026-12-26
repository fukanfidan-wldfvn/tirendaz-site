// Eski WordPress / Word arşivinden kalan metin artıklarını temizler.
// Çalıştırma (proje klasöründe): node src/db/clean-content.mjs
// Sadece rapor almak için:        node src/db/clean-content.mjs --dry
// Önce veritabanının yedeği data/ klasörüne alınır. Site açıkken de çalıştırılabilir.
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { marked } from 'marked';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const DRY = process.argv.includes('--dry');

const ZERO_WIDTH = /[\u200b-\u200d\u2060\ufeff]/g;

// Bir paragraf içindeki kalın (**) işaretlerini dengeler
function fixBold(para) {
  let p = para;
  // Tek başına kalmış yıldız satırı
  if (/^\s*\*+\s*$/.test(p)) return '';
  // Boş kalın: "****", "** **", "******"
  p = p.replace(/\*{4,}/g, '');
  p = p.replace(/\*\*\s+\*\*/g, ' ');
  // Görsellere yapışmış kalın işaretleri
  p = p.replace(/\*\*(\s*!\[)/g, '$1');
  p = p.replace(/(!\[[^\]]*\]\([^)]*\))\s*\*\*/g, '$1');
  if ((p.match(/\*\*/g) || []).length % 2 === 0) return p;
  // Satır başında veya sonunda tek kalmış ** işaretini kaldır
  const lines = p.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const count = (lines[i].match(/\*\*/g) || []).length;
    if (count % 2 === 1) {
      if (/^\s*\*\*/.test(lines[i]) && !/^\s*\*\*\S.*\*\*/.test(lines[i])) {
        lines[i] = lines[i].replace(/^(\s*)\*\*/, '$1');
      } else if (/\*\*\s*$/.test(lines[i])) {
        lines[i] = lines[i].replace(/\*\*(\s*)$/, '$1');
      }
    }
  }
  p = lines.join('\n');
  if ((p.match(/\*\*/g) || []).length % 2 === 0) return p;
  // Hâlâ dengesizse bu paragraftaki tüm kalın işaretlerini kaldır (metin aynen kalır)
  p = p.replace(/\*\*/g, '');
  // "* metin" listeye dönüşmesin
  p = p.replace(/^\*\s+(?=\S)/, '*');
  return p;
}

// Markdown'ın kalın olarak tanımadığı (ör. "**Dâme :**Berdevam") çiftleri <strong> etiketine çevirir.
// Metin aynen korunur, sadece görünüm düzelir.
function fixUnrenderedBold(para) {
  if (!para.includes('**')) return para;
  const rendered = marked.parse(para, { async: false }).replace(/<[^>]+>/g, '');
  if (!rendered.includes('**')) return para;
  return para.replace(/\*\*([\s\S]+?)\*\*/g, (_m, inner) => {
    const lead = inner.match(/^\s*/)[0];
    const trail = inner.match(/\s*$/)[0];
    const core = inner.trim();
    return core ? `${lead}<strong>${core}</strong>${trail}` : inner;
  });
}

export function cleanMarkdown(md) {
  if (!md) return md;
  let s = md.replace(/\r\n?/g, '\n');
  s = s.replace(ZERO_WIDTH, '');
  s = s.replace(/<!--[\s\S]*?-->/g, '');
  // Eski WordPress Flickr kısa kodları ([flickr]123[/flickr]); fotoğrafın kendisi restore-media ile geri gelir
  s = s.replace(/\[?\[flickr\]\d+\[\/flickr\]\]?(?:\([^)]*\))?/gi, '');
  s = s.replace(/\u00a0/g, ' ');
  // Uzun çizgi / alt çizgi satırları (Word dipnot ayraçları)
  s = s.replace(/^[ \t]*\**[ \t]*[-_]{8,}[ \t]*\**[ \t]*$/gm, '');
  // Satır sonu boşlukları ve yalnızca boşluktan oluşan satırlar
  s = s.replace(/[ \t]+$/gm, '');
  // Paragraf başındaki girintiler (Markdown'da kod bloğuna dönüşüyordu); liste girintileri korunur
  s = s.replace(/^(?:[ \t]{2,}|\t)(?![-*+] |\d+[.)] )(?=\S)/gm, '');
  // Metin içindeki uzun boşluk dizileri
  s = s.replace(/(\S)[ \t]{3,}(?=\S)/g, '$1 ');
  // Paragraf bazında kalın işaret düzeltmesi
  s = s
    .split(/\n{2,}/)
    .map(fixBold)
    .map(fixUnrenderedBold)
    .join('\n\n');
  // Fazla boş satırlar
  s = s.replace(/\n{3,}/g, '\n\n').trim();
  return s;
}

export function cleanPlain(text) {
  if (!text) return text;
  return text
    .replace(ZERO_WIDTH, '')
    .replace(/\u00a0/g, ' ')
    .replace(/[-_]{5,}/g, ' ')
    .replace(/\*\*/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function cleanMargin(json) {
  if (!json) return json;
  try {
    const items = JSON.parse(json);
    if (!Array.isArray(items)) return json;
    for (const it of items) {
      if (typeof it.text === 'string') it.text = cleanPlain(it.text);
      if (typeof it.caption === 'string') it.caption = cleanPlain(it.caption);
    }
    return JSON.stringify(items);
  } catch {
    return json;
  }
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (isMain) {
  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA busy_timeout = 5000;');

  if (!DRY) {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const backup = path.resolve(path.dirname(DB_PATH), `yedek-temizlik-${stamp}.sqlite`);
    db.exec(`VACUUM INTO '${backup.replace(/'/g, "''")}'`);
    console.log('Yedek alındı:', backup);
  }

  const rows = db.prepare('SELECT id, lang, title, content_md, tldr, subtitle, margin_items_json FROM articles').all();
  const update = db.prepare(
    "UPDATE articles SET content_md = ?, tldr = ?, subtitle = ?, margin_items_json = ?, updated_at = datetime('now') WHERE id = ?"
  );

  let changed = 0;
  db.exec('BEGIN');
  try {
    for (const r of rows) {
      const md = cleanMarkdown(r.content_md);
      const tldr = cleanPlain(r.tldr);
      const sub = cleanPlain(r.subtitle);
      const margin = cleanMargin(r.margin_items_json);
      if (md !== r.content_md || tldr !== r.tldr || sub !== r.subtitle || margin !== r.margin_items_json) {
        changed++;
        console.log(`${DRY ? 'Değişecek' : 'Temizlendi'}: [${r.lang}] ${r.title}`);
        if (!DRY) update.run(md, tldr, sub, margin, r.id);
      }
    }
    db.exec(DRY ? 'ROLLBACK' : 'COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  console.log(`\nBitti. ${DRY ? 'Değişecek' : 'Temizlenen'} içerik sayısı: ${changed} / ${rows.length}`);
  db.close();
}
