// "Eksikler listesi" için veritabanı düzeltmeleri (tek betik).
// Önce yedek alır. Birden fazla kez çalıştırmak zararsızdır: yapılmış olanları atlar.
// Çalıştırma (proje klasöründe): node src/db/eksikler-duzeltme.mjs
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
const backup = path.resolve(path.dirname(DB_PATH), `yedek-eksikler-${stamp}.sqlite`);
db.exec(`VACUUM INTO '${backup.replace(/'/g, "''")}'`);
console.log('Yedek alındı:', backup);

const authorId = (slug) => {
  const r = db.prepare('SELECT id FROM authors WHERE slug = ?').get(slug);
  if (!r) throw new Error('Yazar bulunamadı: ' + slug);
  return Number(r.id);
};

// ---------------------------------------------------------------------------
// 4. Okçuluk Diyalogları 1–8 (abdulkabza-Murat Özveri YouTube kanalı)
// ---------------------------------------------------------------------------
const DIALOGUES = [
  { n: 1, yt: 'tIQgdkitgH4', date: '2021-08-19', slug: 'nedir-okculuk-diyaloglari-1', title: 'Nedir? — Okçuluk Diyalogları-1',
    text: 'Okçuluk konulu yeni video serimizin ilki. Fikir Tirendâz üyelerinden Kerem Ağacıkoğlu’ndan çıktı: Tirendâz’ın antrenman sonrasında yaptığı sohbetleri YouTube’a taşımak. Monologlardan çok soru-cevap şeklinde ilerleyen, çok da ciddi olmayan bir sohbetle okçuluk meraklılarına bilgi aktarmayı amaçlıyoruz.' },
  { n: 2, yt: 'Z8PZ1PL3FKk', date: '2021-08-26', slug: 'mete-gazoz-okculuk-diyaloglari-2', title: 'Mete Gazoz — Okçuluk Diyalogları-2',
    text: 'Okçuluk sohbetlerimizin ikincisi, ülkemize okçulukta ilk olimpiyat altın madalyasını getiren Mete Gazoz ile ilgili.' },
  { n: 3, yt: '_RKSJBwigq4', date: '2021-09-05', slug: 'hatra-nedir-okculuk-diyaloglari-3', title: 'Hatra Nedir? — Okçuluk Diyalogları-3',
    text: 'Okçuluk üzerine sohbet videolarımızın üçüncüsü: Türk okçuluğunda hatra kavramı.' },
  { n: 4, yt: '5mXnfa3MUWk', date: '2021-09-12', slug: 'osmanli-turk-yayi-mi-ingiliz-uzun-yayi-mi-okculuk-diyaloglari-4', title: 'Osmanlı Türk Yayı mı, İngiliz Uzun Yayı mı? — Okçuluk Diyalogları-4',
    text: 'İngiliz uzun yayı, kullanıldığı coğrafyada savaş tarihinin önemli sayfalarını yazmış bir silahtır; ancak Osmanlı kompozit yayının sofistike teknolojisine sahip değildir. Peki bazılarının iddia ettiği gibi basit ve işe yaramaz mıdır? Bu iki yay teknolojileri, taktik kullanımları ve iç balistik özellikleri açısından nasıl farklılık gösterir?' },
  { n: 5, yt: '9ZFKOfpTDlU', date: '2021-09-21', slug: 'geleneksel-okculuk-nedir-okculuk-diyaloglari-5', title: 'Geleneksel Okçuluk Nedir? — Okçuluk Diyalogları-5',
    text: 'Geleneksel okçuluk nedir? Spor, savaş sanatı ve arkasındaki kültürle birlikte nasıl anlaşılmalıdır?' },
  { n: 6, yt: '0SrjAEH5XBY', date: '2021-10-03', slug: 'japon-okculugu-okculuk-diyaloglari-6', title: 'Japon Okçuluğu — Okçuluk Diyalogları-6',
    text: 'Önemli bir geleneksel okçuluk ekolü olan Japon okçuluğu: otantik formları, Japon savaş sanatlarını doğuran tarihî ve sosyal arka plan, kültürümüzle benzerlikleri ve farkları.' },
];

{
  const ozveri = authorId('dr-murat-ozveri');
  let added = 0;
  const ins = db.prepare(`
    INSERT INTO articles (group_id, lang, slug, title, subtitle, tldr, content_md, cover_image, category, tags_json,
      author_id, meta_title, meta_description, status, published_at, reading_time_min)
    VALUES (?, 'tr', ?, ?, ?, ?, ?, ?, 'Videolar', '["videolar","okculuk-diyaloglari"]', ?, ?, ?, 'published', ?, ?)
  `);
  for (const d of DIALOGUES) {
    const exists = db.prepare("SELECT id FROM articles WHERE content_md LIKE ? OR slug = ?").get(`%${d.yt}%`, d.slug);
    if (exists) continue;
    const content = `[Videoyu İzle](https://www.youtube.com/embed/${d.yt})\n\n${d.text}`;
    ins.run(`yt-${d.yt}`, d.slug, d.title, d.text, d.text, content,
      `https://i.ytimg.com/vi/${d.yt}/hqdefault.jpg`, ozveri, `${d.title} | Tirendâz`, d.text.slice(0, 155),
      d.date, 1);
    added++;
    console.log('Video eklendi:', d.title);
  }
  // Mevcut 7. ve 8. bölümler: etiket ve YouTube'daki gerçek yayın tarihi
  for (const [yt, date] of [['Rc9c1XQRaYQ', '2022-12-25'], ['8VPAYpIz0jM', '2023-08-02']]) {
    db.prepare(`UPDATE articles SET published_at = ?, tags_json = '["videolar","okculuk-diyaloglari"]', updated_at = datetime('now')
      WHERE lang = 'tr' AND content_md LIKE ? AND tags_json NOT LIKE '%okculuk-diyaloglari%'`).run(date, `%${yt}%`);
  }
  console.log(`Okçuluk Diyalogları: ${added} yeni video eklendi.`);
}

// ---------------------------------------------------------------------------
// 5. Balık Tutkalı kapağı: mersin balığı tutkalı fotoğrafı
// ---------------------------------------------------------------------------
{
  const r = db.prepare(`UPDATE articles SET cover_image = '/images/kapaklar/mersin-baligi-tutkali.jpg', updated_at = datetime('now')
    WHERE slug IN ('balik-tutkali', 'fish-glue') AND cover_image <> '/images/kapaklar/mersin-baligi-tutkali.jpg'`).run();
  console.log(`Balık Tutkalı kapağı: ${r.changes} değişiklik.`);
}

// Kullanıcının verdiği fotoğraf: 7. Uluslararası Geleneksel Okçuluk Turnuvası "Historical Park" kapağı (TR + EN)
{
  const r = db.prepare(`UPDATE articles SET cover_image = '/images/kapaklar/historical-park-2026.jpg', updated_at = datetime('now')
    WHERE slug IN ('7-uluslararasi-geleneksel-okculuk-turnuvasi-historical-park', '7th-international-traditional-archery-tournament-historical-park')
      AND cover_image <> '/images/kapaklar/historical-park-2026.jpg'`).run();
  console.log(`Historical Park kapağı: ${r.changes} değişiklik.`);
}

// ---------------------------------------------------------------------------
// 6. Yazar düzeltmeleri
// ---------------------------------------------------------------------------
{
  let n = 0;
  n += Number(db.prepare("UPDATE authors SET name = 'Abdülaziz Kutay' WHERE slug = 'abdulaziz-kutay' AND name <> 'Abdülaziz Kutay'").run().changes);
  // "Hayvan Paçasından Aşil Tendonu Çıkartma" videosu (TR) ve İngilizcesi "How To Remove Sinew For Hornbow" → Furkan Fidan
  n += Number(db.prepare(`UPDATE articles SET author_id = ?, author_display = '', coauthor_ids = '', updated_at = datetime('now')
    WHERE ((lang = 'tr' AND legacy_id = 2882) OR (lang = 'en' AND slug = 'how-to-remove-sinew-for-hornbow')) AND author_id <> ?`)
    .run(authorId('furkan-fidan'), authorId('furkan-fidan')).changes);
  // Koyun Boynuzu: yazarlar sayfa başlığında gösterildiği için metnin başındaki tekrar eden başlık ve "Yazan/by" satırı kaldırılır
  for (const slug of ['kompozit-yay-yapiminda-koyun-boynuzu', 'sheep-horn-as-a-material-in-composite-bow-making']) {
    const r = db.prepare('SELECT id, content_md FROM articles WHERE slug = ?').get(slug);
    if (!r) continue;
    const cleaned = String(r.content_md)
      .replace(/^\s*\*\*[^*\n]+\*\*\s*\n+/, '')
      .replace(/^\s*\*(Yazan|by):[^\n]*\*\s*\n+/i, '');
    if (cleaned !== r.content_md) {
      db.prepare("UPDATE articles SET content_md = ?, updated_at = datetime('now') WHERE id = ?").run(cleaned, r.id);
      n++;
    }
  }
  console.log(`Yazar düzeltmeleri: ${n} değişiklik.`);
}

// ---------------------------------------------------------------------------
// 7. 22-26 Ağustos 2017 Macaristan haberi: sondaki iki Flickr videosu oynatıcı olarak
// ---------------------------------------------------------------------------
{
  const r = db.prepare("SELECT id, content_md FROM articles WHERE lang = 'tr' AND legacy_id = 2701").get();
  if (r && !String(r.content_md).includes('/player/')) {
    const content = String(r.content_md)
      .replace(/\*\*Videolar İrem Deniz Ödül Töreni\*\*/, '## Videolar\n\n**İrem Deniz Ödül Töreni**')
      .replace(/!\[\]\(https:\/\/farm5\.staticflickr\.com\/4402\/36127674203_[^)]*\)/,
        '[İrem Deniz Ödül Töreni](https://www.flickr.com/photos/54045661@N02/36127674203/player/)')
      .replace(/!\[\]\(https:\/\/farm5\.staticflickr\.com\/4372\/36765042762_[^)]*\)/,
        '[Harun Deniz Mecra Atışı](https://www.flickr.com/photos/54045661@N02/36765042762/player/)');
    db.prepare("UPDATE articles SET content_md = ?, updated_at = datetime('now') WHERE id = ?").run(content, r.id);
    console.log('Macaristan 2017 haberine 2 video eklendi.');
  }
}

// ---------------------------------------------------------------------------
// 9. Kenar notları (alıntı kartları): yarım cümleleri tam cümleye tamamla, artıkları temizle
// ---------------------------------------------------------------------------
{
  const ABBR = /(?:\b(?:Dr|Prof|Doç|Yrd|Av|vb|vs|bkz|Bkz|s|ss|yy|y|c|vd|No|no|St|Mr|Mrs|M\.Ö|M\.S|Hz|örn|Örn|cilt|Cilt)|\b[A-ZÇĞİÖŞÜ]|\b[IVXLC]+|\d+)\.$/;
  const plainOf = (md) => String(md || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[\[\d+\]\]\([^)]*\)/g, '')
    .replace(/\[(\d+)\]/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_#>]+/g, '')
    .replace(/Videoyu İzle/g, ' ')
    .replace(/\s*\n\s*/g, ' ¶ ')
    .replace(/\s+/g, ' ')
    .trim();
  const clean = (t) => String(t || '')
    .replace(/\[\[\d+\]\]\([^)]*\)/g, '')
    .replace(/\[(\d+)\]/g, '')
    .replace(/\[contact[ _]form\]/gi, '')
    .replace(/Videoyu İzle/g, ' ')
    .replace(/[*_]+/g, '')
    .replace(/^\s*[-–•]\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
  const isBoundary = (text, i) => {
    // i: noktalama işaretinin konumu; sonrası boşluk + büyük harf/tırnak ise ve önceki sözcük kısaltma/sayı değilse cümle sonu
    const after = text.slice(i + 1, i + 3);
    if (!/^\s+["“'(A-ZÇĞİÖŞÜ0-9]/.test(after) && i + 1 < text.length) return false;
    if (text[i] !== '.') return true;
    const before = text.slice(Math.max(0, i - 12), i + 1).split(' ').pop();
    return !ABBR.test(before);
  };
  const sentenceAt = (text, start, end) => {
    let a = start;
    while (a > 0) {
      const j = a - 1;
      if (text[j] === '¶') break;
      if (/[.!?…]/.test(text[j]) && isBoundary(text, j)) break;
      a--;
    }
    let b = end;
    while (b < text.length) {
      if (text[b] === '¶') break;
      if (/[.!?…]/.test(text[b]) && isBoundary(text, b)) { b++; break; }
      b++;
    }
    while (b < text.length && /["”’)]/.test(text[b])) b++;
    const seg = text.slice(a, b);
    return seg.includes('¶') ? '' : seg.trim(); // paragraf sınırını aşan not: anlamsız, kaldırılır
  };

  let changed = 0, fixed = 0, dropped = 0;
  const rows = db.prepare("SELECT id, content_md, margin_items_json FROM articles WHERE margin_items_json NOT IN ('', '[]')").all();
  for (const r of rows) {
    let items;
    try { items = JSON.parse(r.margin_items_json); } catch { continue; }
    const plain = plainOf(r.content_md);
    let dirty = false;
    const out = [];
    for (const it of items) {
      if (it.type !== 'quote') { out.push(it); continue; }
      let t = clean(it.text);
      const head = t.slice(0, 40);
      const pos = head.length >= 15 ? plain.indexOf(head) : -1;
      if (pos >= 0) {
        const tailKey = t.slice(-25);
        let endPos = plain.indexOf(tailKey, pos);
        endPos = endPos >= 0 ? endPos + tailKey.length - 1 : pos + t.length - 1;
        const full = sentenceAt(plain, pos, endPos);
        if (!full) t = '';
        else if (full !== t && full.length <= 300) { t = full; fixed++; }
      }
      const ok = t.length >= 40 && t.length <= 300 && /[.!?…"”’)]$/.test(t) && !/[:;,]$/.test(t) && !/\s(\d+|[IVXLC]+)\.$/.test(t)
        && /^["“'(A-ZÇĞİÖŞÜ0-9]/.test(t);
      if (!ok) { dropped++; dirty = true; continue; }
      if (t !== it.text) { it.text = t; dirty = true; }
      out.push(it);
    }
    if (dirty) {
      db.prepare("UPDATE articles SET margin_items_json = ?, updated_at = datetime('now') WHERE id = ?").run(JSON.stringify(out), r.id);
      changed++;
    }
  }
  console.log(`Kenar notları: ${changed} yazıda düzeltme (${fixed} cümle tamamlandı, ${dropped} anlamsız not kaldırıldı).`);
}

// ---------------------------------------------------------------------------
// 11. Kısa özet: yazar adı/özgeçmiş/başlık tekrarı olmadan 1–2 cümle; Furkan Fidan e-postası
// ---------------------------------------------------------------------------
{
  db.prepare("UPDATE authors SET email = 'f.fidan34@hotmail.com' WHERE slug = 'furkan-fidan' AND COALESCE(email, '') <> 'f.fidan34@hotmail.com'").run();

  const ABBR2 = /(?:\b(?:Dr|Prof|Doç|Yrd|Av|vb|vs|bkz|Bkz|s|ss|yy|y|c|vd|No|no|St|Mr|Mrs|Hz|örn|Örn|cilt|Cilt|vol|Vol|pp|p|ca|Ca)|\b[A-ZÇĞİÖŞÜ]|\b[IVXLC]+|\d+)\.$/;
  const norm = (x) => String(x || '').toLocaleLowerCase('tr').replace(/[^a-zçğıöşüâîû0-9]+/gi, ' ').trim();
  const paragraphsOf = (md) => String(md || '')
    .replace(/<[^>]+>/g, '\n')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '\n')
    .replace(/\[\[\d+\]\]\([^)]*\)/g, '')
    .replace(/\[\d+\]/g, '')
    .replace(/\[(?:Videoyu İzle|[^\]]*tıklayınız[^\]]*)\]\([^)]*\)/gi, '\n')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[contact[ _]form\]/gi, '')
    .replace(/[*_#>]+/g, '')
    .split(/\n+/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const sentences = (p) => {
    const out = []; let cur = '';
    for (let i = 0; i < p.length; i++) {
      cur += p[i];
      if (/[.!?…]/.test(p[i]) && (i === p.length - 1 || (/\s/.test(p[i + 1]) && /["“'(A-ZÇĞİÖŞÜ0-9]/.test(p[i + 2] || ''))) && !(p[i] === '.' && ABBR2.test(cur.trim().split(' ').pop()))) {
        out.push(cur.trim()); cur = '';
      }
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  };
  const SKIP = /^(yazan|yazar|çeviri|çeviren|ingilizce|english|translat|by\b|özet\b|abstract\b|özgeçmiş|kısa özgeçmiş|resim\s*\d|fotoğraf|foto|kaynak|giriş$|summary\b)/i;
  const BIO = /(doğdu|doğumlu|mezun oldu|mezunu|was born|graduated|evlidir|yaşamaktadır|çalışmaktadır|teşekkür|thank)/i;

  const authorNames = db.prepare('SELECT name FROM authors').all().map((a) => norm(a.name)).filter((n) => n.length > 4);
  const rows = db.prepare(`SELECT a.id, a.title, a.subtitle, a.tldr, a.meta_description, a.content_md, a.author_id, a.coauthor_ids
    FROM articles a WHERE a.status = 'published' AND COALESCE(a.tldr, '') <> ''`).all();
  const nameById = new Map(db.prepare('SELECT id, name FROM authors').all().map((a) => [Number(a.id), norm(a.name)]));
  let n = 0;
  for (const r of rows) {
    const titleN = norm(r.title);
    const own = [r.author_id, ...String(r.coauthor_ids || '').split(',')].map(Number).filter(Boolean)
      .map((id) => nameById.get(id)).filter((x) => x && x !== 'tirendâz' && x.length > 4)
      .flatMap((x) => [x, x.split(' ').slice(-1)[0]].filter((y) => y.length > 3));
    let picked = [];
    for (const p of paragraphsOf(r.content_md)) {
      const pn = norm(p);
      if (p.length < 80 || /^(\(|http)/i.test(p)) continue;
      if (!/[.!?…"”)]$/.test(p) && p.length < 160) continue;
      if (!/^["“'‘A-ZÇĞİÖŞÜ0-9]/.test(p)) continue;
      if (SKIP.test(p)) {
        // "ÖZET Bu çalışma ..." → etiketten sonrası kullanılabilir
        const m = p.match(/^(özet|abstract|summary)\s*:?\s*(.{60,})$/i);
        if (!m) continue;
        picked = sentences(m[2]);
        break;
      }
      if (BIO.test(p)) continue;
      if (titleN && pn.startsWith(titleN) && pn.length < titleN.length + 40) continue;
      if (authorNames.some((a) => pn.startsWith(a) || (pn.includes(a) && p.length < 120))) continue;
      if (own.some((a) => (' ' + pn + ' ').includes(' ' + a + ' '))) continue;
      picked = sentences(p);
      break;
    }
    let sum = '';
    for (const s of picked) {
      if (!sum) sum = s;
      else if (sum.length < 120 && (sum + ' ' + s).length <= 300) sum += ' ' + s;
      else break;
    }
    if (sum.length > 300) sum = sum.slice(0, 297).replace(/\s+\S*$/, '') + '…';
    if (sum.length < 40) continue;
    if (sum === r.tldr) continue;
    const oldHead = String(r.tldr).slice(0, 40);
    const sub = (!r.subtitle || String(r.subtitle).slice(0, 40) === oldHead) ? sum : r.subtitle;
    const meta = (!r.meta_description || String(r.meta_description).slice(0, 40) === oldHead)
      ? (sum.length > 155 ? sum.slice(0, 152).replace(/\s+\S*$/, '') + '…' : sum) : r.meta_description;
    db.prepare("UPDATE articles SET tldr = ?, subtitle = ?, meta_description = ?, updated_at = datetime('now') WHERE id = ?")
      .run(sum, sub, meta, r.id);
    n++;
  }
  console.log(`Kısa özet: ${n} yazı güncellendi.`);
}

// ---------------------------------------------------------------------------
// 12. Haberler: Dr. Murat Özveri'nin son dönem okçuluk programları (YouTube)
// ---------------------------------------------------------------------------
{
  const NEWS = [
    { yt: 'M2kAv5YL9iw', date: '2024-02-25', slug: 'murat-ozveri-emrah-safa-gurkan-101-turk-okculugu',
      title: 'Dr. Murat Özveri, Emrah Safa Gürkan’ın “101” Programında Türk Okçuluğunu Anlattı',
      text: 'OMNIBUS kanalında yayımlanan “101” programının bu bölümünde tarihçi Emrah Safa Gürkan’ın konuğu Dr. Murat Özveri oldu. Sohbette bozkır okçuluğu, kompozit yayın mekanizması, at üstünde yay kullanımı, Japon okçuluğu, Osmanlı’da spor okçuluğu, Türk kadınlarında okçuluk ve zihgîr gibi konular ele alındı.' },
    { yt: 'BprQ-woI23c', date: '2024-09-09', slug: 'murat-ozveri-samuraylar-kulubu-geleneksel-turk-okculugu',
      title: 'Samuraylar Kulübü: Erdal Küçükyalçın ile Geleneksel Türk Okçuluğu Sohbeti',
      text: 'Erdal Küçükyalçın’ın (Erdal Sensei) “Samuraylar Kulübü” kanalındaki Modern Samuray Sohbetleri’nin bu bölümünün konuğu, Tirendâz’ın kurucusu Dr. Murat Özveri oldu. Yaklaşık bir saat süren sohbette geleneksel Türk okçuluğu, Osmanlı ve Selçuklu okçuluğu ve Tatar yayları konuşuldu.' },
    { yt: 'ohsYEwTE2Lc', date: '2025-09-19', slug: 'bodrum-turk-ve-japon-geleneksel-okculugu-tanitimi',
      title: 'Bodrum’da Türk ve Japon Geleneksel Okçuluğu Tanıtımı',
      text: 'Dr. Murat Özveri, Bodrum Yahşi’de Engin Demir sensei’nin ninjutsu dojosunda düzenlenen etkinlikte Türk ve Japon geleneksel okçuluğunu tanıttı.' },
    { yt: 'hJfi6VIVRtg', date: '2026-03-25', slug: 'kranevo-bulgaristan-turk-okculugu-semineri-2026',
      title: 'Bulgaristan’ın Kranevo Kentinde Türk Okçuluğu Semineri',
      text: 'Dr. Murat Özveri, 15 Mart 2026’da Bulgaristan’ın Kranevo kentinde düzenlenen Indoor Balkan etkinliği kapsamında Türk okçuluğu üzerine bir seminer verdi. Seminerin kaydı abdulkabza YouTube kanalında yayımlandı.' },
  ];
  const tid = authorId('tirendaz');
  const ins = db.prepare(`
    INSERT INTO articles (group_id, lang, slug, title, subtitle, tldr, content_md, cover_image, category, tags_json,
      author_id, meta_title, meta_description, status, published_at, reading_time_min)
    VALUES (?, 'tr', ?, ?, ?, ?, ?, ?, 'Haberler', '["haberler","murat-ozveri"]', ?, ?, ?, 'published', ?, 1)
  `);
  let added = 0;
  for (const d of NEWS) {
    if (db.prepare("SELECT id FROM articles WHERE slug = ? OR (category = 'Haberler' AND content_md LIKE ?)").get(d.slug, `%${d.yt}%`)) continue;
    const content = `${d.text}\n\n[Videoyu İzle](https://www.youtube.com/embed/${d.yt})`;
    ins.run(`yt-${d.yt}`, d.slug, d.title, d.text, d.text, content, `https://i.ytimg.com/vi/${d.yt}/hqdefault.jpg`,
      tid, `${d.title} | Tirendâz`, d.text.length > 155 ? d.text.slice(0, 152).replace(/\s+\S*$/, '') + '…' : d.text, d.date);
    added++;
    console.log('Haber eklendi:', d.title);
  }
  console.log(`Haberler: ${added} yeni haber eklendi.`);
}

console.log('\nBitti.');
db.close();
