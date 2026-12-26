// Tek tek istenen küçük veritabanı düzeltmeleri (kapak değişiklikleri vb.).
// Önce yedek alır; tekrar çalıştırmak zararsızdır.
// Çalıştırma (proje klasöründe): node src/db/kucuk-duzeltmeler.mjs
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
const backup = path.resolve(path.dirname(DB_PATH), `yedek-kucuk-${stamp}.sqlite`);
db.exec(`VACUUM INTO '${backup.replace(/'/g, "''")}'`);
console.log('Yedek alındı:', backup);

// Kapaklar: [slug, yeni kapak]
const COVERS = [
  ['kollajen-yapili-hayvansal-tutkallar-cercevesinde-sinir-cega-tendon-tutkalinin-yapimi-', '/images/kapaklar/sinir-tutkali.jpg'],
];

let n = 0;
for (const [slug, cover] of COVERS) {
  const r = db.prepare("UPDATE articles SET cover_image = ?, updated_at = datetime('now') WHERE slug = ? AND cover_image <> ?").run(cover, slug, cover);
  if (r.changes) { n += Number(r.changes); console.log('Kapak değişti:', slug); }
}
// Kerem Ağacıkoğlu'nun özgeçmişi kaldırılır (tek cümlelik varsayılan metne döner)
{
  const r = db.prepare(`UPDATE authors SET
      bio_tr = 'Kerem Ağacıkoğlu — Tirendâz Geleneksel Türk Okçuluğu yazarı.',
      bio_en = 'Kerem Ağacıkoğlu — Author at Tirendâz Traditional Turkish Archery.'
    WHERE slug = 'kerem-agacikoglu' AND (bio_tr LIKE 'Kerem Ağacıkoğlu 1976%' OR bio_en LIKE 'Kerem Ağacıkoğlu was born%')`).run();
  if (r.changes) { n += Number(r.changes); console.log('Özgeçmiş kaldırıldı: Kerem Ağacıkoğlu'); }
}

// Kenar notları: özgeçmiş cümleleri yerine yazının ilgi çekici cümleleri
{
  const BIO = /(doğdu|doğumlu|doğan |mezun oldu|mezunudur|mezun olduktan|eğitimine devam|\bevlidir|çocuk babası|yaşamaktadır|çalışmaktadır|çalışmıştır|öğrenimini|mezuniyet|sörvey|tanıştı ve|Tirendaz ile tanış|Tirendâz ile tanış|was born|graduated|Özgeçmiş|teşekkür|thank)/i;
  const ABBR = /(?:\b(?:Dr|Prof|Doç|Yrd|vb|vs|bkz|Bkz|s|ss|yy|y|c|vd|No|no|St|Hz|örn|Örn|M\.Ö|M\.S)|\b[A-ZÇĞİÖŞÜ]|\b[IVXLC]+|\d+)\.$/;
  const plainParas = (md) => String(md || '')
    .replace(/<[^>]+>/g, '\n')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '\n')
    .replace(/\[\[\d+\]\]\([^)]*\)/g, '')
    .replace(/\[\d+\]/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_#>|]+/g, '')
    .split(/\n+/).map((x) => x.replace(/\s+/g, ' ').trim()).filter((x) => x.length > 60);
  const splitSentences = (p) => {
    const out = []; let cur = '';
    for (let i = 0; i < p.length; i++) {
      cur += p[i];
      if (/[.!?…]/.test(p[i]) && (i === p.length - 1 || (p[i + 1] === ' ' && /["“'(A-ZÇĞİÖŞÜ]/.test(p[i + 2] || ''))) && !(p[i] === '.' && ABBR.test(cur.trim().split(' ').pop()))) {
        out.push(cur.trim()); cur = '';
      }
    }
    return out;
  };
  const good = (t) => t.length >= 70 && t.length <= 230 && /^["“A-ZÇĞİÖŞÜ]/.test(t) && /[.!?…"”]$/.test(t)
    && !BIO.test(t) && !/https?:|www\.|@|\(\s*\d{4}|s\.\s*\d|a\.g\.e|Resim\s*\d|Şekil\s*\d|Tablo\s*\d|Figure|Picture/i.test(t)
    && !/^(Foto|Resim|Şekil|Makalemiz\w*|Makalenin|Yukarıda|Aşağıda|Bu|Şu|O|Bunlar|Ayrıca|Ancak|Fakat|Ama|Yine|Böylece|Dolayısıyla|However|This|These|Also)\b/.test(t);

  const rows = db.prepare("SELECT id, content_md, margin_items_json FROM articles WHERE status = 'published' AND margin_items_json NOT IN ('', '[]')").all();
  let fixedArticles = 0;
  for (const r of rows) {
    let items; try { items = JSON.parse(r.margin_items_json); } catch { continue; }
    const bad = items.filter((it) => it.type === 'quote' && BIO.test(String(it.text || '')));
    if (!bad.length) continue;
    const keep = items.filter((it) => !bad.includes(it));
    const used = new Set(keep.filter((it) => it.type === 'quote').map((it) => it.text));
    // Yazının ortasından başlayarak ilgi çekici cümle seç (giriş ve kaynakça kısımlarını atla)
    const paras = plainParas(r.content_md);
    const from = Math.floor(paras.length * 0.15), to = Math.max(from + 1, Math.floor(paras.length * 0.85));
    const pool = paras.slice(from, to).flatMap(splitSentences).filter((t) => good(t) && !used.has(t));
    // eşit aralıklarla seç
    const picks = [];
    for (let k = 0; k < bad.length && pool.length; k++) {
      const idx = Math.min(pool.length - 1, Math.floor(((k + 1) * pool.length) / (bad.length + 1)));
      const t = pool.splice(idx, 1)[0];
      if (t) picks.push(t);
    }
    const replaced = bad.slice(0, picks.length).map((b, k) => ({ ...b, text: picks[k] }));
    db.prepare("UPDATE articles SET margin_items_json = ?, updated_at = datetime('now') WHERE id = ?").run(JSON.stringify([...keep, ...replaced]), r.id);
    fixedArticles++;
  }
  n += fixedArticles;
  console.log(`Kenar notları: ${fixedArticles} yazıda özgeçmiş cümlesi yerine yazıdan bir cümle kondu.`);
}

// "Osmanlı Türk Yayı" kapağı: Kırım Tatar yayı yerine Osmanlı kompozit yayı (Wikimedia Commons, kamu malı)
{
  const url = 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/66/Bow_%28composite%29%2C_probably_Ottoman_Turkish%2C_1700s_-_Higgins_Armory_Museum_-_DSC05560.JPG/1280px-Bow_%28composite%29%2C_probably_Ottoman_Turkish%2C_1700s_-_Higgins_Armory_Museum_-_DSC05560.JPG';
  const cap = 'Osmanlı kompozit yayı ve bilek siperi, 18. yüzyıl (Higgins Armory Museum). Fotoğraf: Daderot, Wikimedia Commons (kamu malı).';
  const r = db.prepare(`UPDATE articles SET cover_image = ?, cover_caption = ?, updated_at = datetime('now')
    WHERE slug = 'osmanli-turk-yayi' AND cover_image <> ?`).run(url, cap, url);
  if (r.changes) { n += Number(r.changes); console.log('Kapak değişti: Osmanlı Türk Yayı'); }
}

// Furkan Fidan'ın özgeçmişi (kendi isteğiyle kısaltıldı)
{
  const tr = '2014 yılında Tim Piatek’ten ilham alarak kendisine yaptığı PVC yayla ilk atışlarına başladı ve 2019 yılında Tirendâz’la tanıştı. Aktif olarak denizcilik ve havacılık sektöründe çalışmaktadır.';
  const en = 'Inspired by Tim Piatek, he made his first shots in 2014 with a PVC bow he built himself, and met Tirendâz in 2019. He works in the maritime and aviation sector.';
  const r = db.prepare("UPDATE authors SET bio_tr = ?, bio_en = ? WHERE slug = 'furkan-fidan' AND (bio_tr <> ? OR bio_en <> ?) AND bio_tr NOT LIKE 'Furkan Fidan, Marmara%'").run(tr, en, tr, en);
  if (r.changes) { n += Number(r.changes); console.log('Özgeçmiş güncellendi: Furkan Fidan'); }
}

// "Japon ve Türk Geleneksel Okçuları Buluşması": eski sitedeki galeri kodu ([FAG id=2918]) yerine 35 fotoğraf
{
  const PHOTOS = [
    '53897516264_069552e53f',
    '53897172291_6b274ce7d4',
    '53897415973_36bf71c166',
    '53897172176_afeaf9ab62',
    '53897516129_7b34acf1a9',
    '53896253462_e16586977a',
    '53897515999_d948cf7137',
    '53896253317_8ae98470e1',
    '53897415623_d4b04c999a',
    '53897594950_b7bdb38b37',
    '53897594940_889f0a659b',
    '53897515664_e2402cd3db',
    '53897594810_a4ef4dfca2',
    '53897415303_daccfdf633',
    '53896252957_9962881965',
    '53897515359_f3e9e87724',
    '53897171326_3895f2d40d',
    '53897171271_0e707fa6a7',
    '53897171311_21aa277bd3',
    '53897515304_fc01fe366d',
    '53897415033_da9415651d',
    '53897594470_338d4ce769',
    '53897171216_6ca4b79b0b',
    '53897415008_9a7917444d',
    '53897171116_c9652da13a',
    '53897414918_1a632a9156',
    '53897515179_c8258fe2c5',
    '53897515159_9984ec2303',
    '53896252572_f1d71cbfe6',
    '53897515099_92574b19f7',
    '53897170871_90fd352044',
    '53897170926_7382bb9ab9',
    '53897414798_a75125f1cc',
    '53896252442_532ab498ff',
    '53897415533_457915aab8',
  ];
  const r = db.prepare("SELECT id, content_md FROM articles WHERE lang = 'tr' AND legacy_id = 2914").get();
  if (r && String(r.content_md).includes('[FAG id=2918]')) {
    const grid = '<div class="photo-grid">\n\n' + PHOTOS.map((p) => `![](https://live.staticflickr.com/65535/${p}_b.jpg)`).join('\n\n') + '\n\n</div>';
    db.prepare("UPDATE articles SET content_md = ?, updated_at = datetime('now') WHERE id = ?").run(String(r.content_md).replace('[FAG id=2918]', grid), r.id);
    n++;
    console.log('Fotoğraflar eklendi: Japon ve Türk Geleneksel Okçuları Buluşması (' + PHOTOS.length + ')');
  }
}

// Yazar fotoğrafları
for (const [slug, url] of [['cem-donmez', '/images/yazarlar/cem-donmez.jpg'], ['cansu-onder', '/images/yazarlar/cansu-onder.jpg']]) {
  const r = db.prepare('UPDATE authors SET avatar_url = ? WHERE slug = ? AND COALESCE(avatar_url, \'\') <> ?').run(url, slug, url);
  if (r.changes) { n++; console.log('Yazar fotoğrafı eklendi:', slug); }
}

// Cansu Önder'in özgeçmişi güncellendi (şu an SBÜ Tıp Fakültesi öğrencisi)
{
  const tr = 'Cansu Önder, 1 Aralık 2007 tarihinde İstanbul’da doğdu. Çemberlitaş Anadolu Lisesi’nden mezun oldu. Hâlen Sağlık Bilimleri Üniversitesi (SBÜ) Tıp Fakültesi’nde öğrenim görmektedir. İngilizce ve Almanca konuşabilmekte, Osmanlı Türkçesi öğrenmektedir.';
  const en = 'Cansu Önder was born in Istanbul on 1 December 2007. She graduated from Çemberlitaş Anatolian High School and is currently a student at the Faculty of Medicine of the University of Health Sciences (SBÜ). She speaks English and German and is learning Ottoman Turkish.';
  const r = db.prepare("UPDATE authors SET bio_tr = ?, bio_en = ? WHERE slug = 'cansu-onder' AND (COALESCE(bio_tr, '') <> ? OR COALESCE(bio_en, '') <> ?)").run(tr, en, tr, en);
  if (r.changes) { n++; console.log('Özgeçmiş güncellendi: Cansu Önder'); }
}

// Macaristan 2017 fotoğraf albümü (2704): haberdeki iki Flickr videosu albümün sonuna da eklenir
{
  const r = db.prepare("SELECT id, content_md FROM articles WHERE lang = 'tr' AND legacy_id = 2704").get();
  if (r && !String(r.content_md).includes('/player/')) {
    const videos = '\n\n## Videolar\n\n**İrem Deniz Ödül Töreni**\n\n[İrem Deniz Ödül Töreni](https://www.flickr.com/photos/54045661@N02/36127674203/player/)\n\n**Harun Deniz Mecra Atışı**\n\n[Harun Deniz Mecra Atışı](https://www.flickr.com/photos/54045661@N02/36765042762/player/)\n';
    const cleaned = String(r.content_md)
      .replace(/\n*!\[[^\]]*\]\(https?:\/\/farm\d\.static\.?flickr\.com\/\d+\/36127674203_[^)]*\)/g, '')
      .replace(/\n*!\[[^\]]*\]\(https?:\/\/farm\d\.static\.?flickr\.com\/\d+\/36765042762_[^)]*\)/g, '');
    db.prepare("UPDATE articles SET content_md = ?, updated_at = datetime('now') WHERE id = ?").run(cleaned.trimEnd() + videos, r.id);
    n++;
    console.log('Videolar eklendi: Macaristan 2017 fotoğraf albümü');
  }
}

// Başlıklarda "Osmanlı-Türk" birlikte yazılır (adresler/slug değişmez, eski bağlantılar çalışmaya devam eder)
{
  const RENAMES = [
    ['osmanli-okculugunda-kullanilan-ekipman', 'Osmanlı-Türk Okçuluğunda Kullanılan Ekipman'],
    ['osmanli-turk-yayi', 'Osmanlı-Türk Yayı'],
    ['osmanli-oklari', 'Osmanlı-Türk Okları'],
  ];
  for (const [slug, title] of RENAMES) {
    const r = db.prepare("UPDATE articles SET title = ?, meta_title = ?, updated_at = datetime('now') WHERE lang = 'tr' AND slug = ? AND title <> ?").run(title, title, slug, title);
    if (r.changes) { n += Number(r.changes); console.log('Başlık değişti:', title); }
  }
}

// Tirendâz logosu eski siteden indirilip projeye kaydedilir (yeni site yayına girince eski adres kapanacağı için)
{
  const fs = await import('node:fs');
  const target = path.resolve(process.cwd(), 'public', 'images', 'tirendaz-logo.png');
  if (!fs.existsSync(target)) {
    try {
      const res = await fetch('https://www.tirendaz.com/img/tirendaz_logo.png', { headers: { 'User-Agent': 'Mozilla/5.0' } });
      const buf = Buffer.from(await res.arrayBuffer());
      if (res.ok && buf[0] === 0x89 && buf[1] === 0x50) {
        fs.writeFileSync(target, buf);
        console.log('Logo kaydedildi: public/images/tirendaz-logo.png');
      } else {
        console.log('Logo indirilemedi (HTTP ' + res.status + ').');
      }
    } catch (e) {
      console.log('Logo indirilemedi:', e.message);
    }
  }
}

// Başlıklarda "Osmanlı-Türk" (adresler/slug aynı kalır, bağlantılar bozulmaz)
{
  const TITLES = [
    ['osmanli-okculugunda-kullanilan-ekipman', 'Osmanlı Okçuluğunda Kullanılan Ekipman', 'Osmanlı-Türk Okçuluğunda Kullanılan Ekipman'],
    ['osmanli-turk-yayi', 'Osmanlı Türk Yayı', 'Osmanlı-Türk Yayı'],
    ['osmanli-oklari', 'Osmanlı Okları', 'Osmanlı-Türk Okları'],
  ];
  for (const [slug, oldT, newT] of TITLES) {
    const r = db.prepare("UPDATE articles SET title = ?, meta_title = CASE WHEN meta_title = ? THEN ? ELSE meta_title END, updated_at = datetime('now') WHERE lang = 'tr' AND slug = ? AND title = ?").run(newT, oldT, newT, slug, oldT);
    if (r.changes) { n += Number(r.changes); console.log('Başlık değişti:', newT); }
  }
}

console.log(`\nBitti. Değişiklik: ${n}`);
db.close();
