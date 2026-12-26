// Test linkinden önceki küçük metin düzeltmeleri: fotoğraf yüzünden ortadan bölünmüş cümleler, eksik noktalar,
// eski siteden kalan kod parçaları ve kart/özet cümlelerindeki "Videoyu İzle", "[contactform]" artıkları.
// Çalıştırma (proje klasöründe): node src/db/test-oncesi-duzeltme.mjs   (tekrar çalıştırmak zararsızdır)
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import path from 'node:path';

const db = new DatabaseSync(process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite'));
db.exec('PRAGMA busy_timeout = 20000;');

// [dil, adres, eski, yeni]
const FIX = [
  ['tr', 'basparmak-cekisi', 'icâdıyla mümkün olacaktı[11]', 'icâdıyla mümkün olacaktı.[11]'],
  ['tr', 'kollajen-yapili-hayvansal-tutkallar-cercevesinde-sinir-cega-tendon-tutkalinin-yapimi-', '“yaruk yelim” denirdi[24]', '“yaruk yelim” denirdi.[24]'],
  ['tr', 'taunton-nisan-2014', 'halatlar konmuştu\n', 'halatlar konmuştu.\n'],
  ['tr', 'primitif-av-silahlari-ve-yay', 'avın ölmesini sağlamaktadır\n', 'avın ölmesini sağlamaktadır.\n'],
  ['tr', 'historical-archery-european-championships-kapsaminda-eger-csomor-ve-budapeste-izlenim*', 'kendimi buna hazır hissetmiyordum\n', 'kendimi buna hazır hissetmiyordum.\n'],
  ['en', 'the-ultimate-survival-weapon-part-2-sling-slingshot-and-pellet-bow', 'if there are predators around\n', 'if there are predators around.\n'],
  ['en', 'wtaf-ii-september-2008-event-report', 'and to a Buddhist Temple\n', 'and to a Buddhist Temple.\n'],
  ['tr', 'osmanli-okculugu-bir-deneysel-tarih-calismasi', 'bulgulardan başlayarak\n\ndeğerlendirilebilir.', 'bulgulardan başlayarak değerlendirilebilir.'],
  ['tr', 'romali-okcularin-ve-gemi-kasaralarinin-oykusu', 'artık son\n\nana kadar', 'artık son ana kadar'],
  ['tr', 'turkce-okuma-yazma-ogrenmek-*', 'pınar\n\nsözcüğü “pkar”', 'pınar sözcüğü “pkar”'],
  // Eski sitenin iletişim formu yeni sitede yok; İletişim sayfasına bağlandı
  ['tr', 'kitaplar', 'veya aşağıdaki iletişim formunu kullanabilirsiniz:\n\n[contact_form]', 'veya [İletişim sayfamızı](/tr/iletisim) kullanabilirsiniz.'],
  ['en', 'books', 'please use the comunication form below:\n\n[contact_form]', 'please use our [contact page](/en/iletisim).'],
];
// Cümlenin ortasına girmiş fotoğraf, o paragrafın sonrasına alınır: [dil, adres, ilk yarının sonu, ikinci yarının başı]
const JOIN = [
  ['tr', 'st-george-kosusu-nisan-2012', 'parkur hazırlığıyla', 'uğrasan Hilary Greenland'],
  ['tr', 'st-george-kosusu-nisan-2012', 'göstermiş olurum; açıkçası', 'çok hoşuma gitti!'],
  ['tr', 'muallim-cevdet-ve-spor-ruhu-*', 'hariçten mübayaasına yol', 'açıldı; dünyanın en mükemmel'],
];

const hashOf = (a) => crypto.createHash('sha1').update(['v2', a.title, a.tldr, a.cover_caption, a.content_md, a.margin_items_json].join('\u0000')).digest('hex');
const get = (id) => db.prepare('SELECT * FROM articles WHERE id = ?').get(id);
// Güncel otomatik İngilizceler bu küçük düzeltmeler yüzünden baştan çevrilmesin
const pairs = db.prepare("SELECT id AS en, auto_src AS tr, auto_hash FROM articles WHERE auto_src IS NOT NULL AND COALESCE(auto_hash, '') <> ''").all()
  .filter((p) => { const t = get(p.tr); return t && hashOf(t) === p.auto_hash; });

let n = 0;
const missed = [];
const rows = (lang, slug) => db.prepare('SELECT id, content_md FROM articles WHERE lang = ? AND slug GLOB ?').all(lang, slug);
const save = (id, md) => { db.prepare('UPDATE articles SET content_md = ? WHERE id = ?').run(md, id); n++; };

db.exec('BEGIN IMMEDIATE');
for (const [lang, slug, from, to] of FIX) {
  let ok = false;
  for (const r of rows(lang, slug)) {
    if (r.content_md.includes(from)) { save(r.id, r.content_md.replace(from, () => to)); ok = true; } else if (r.content_md.includes(to)) ok = true;
  }
  if (!ok) missed.push(`${slug}: ${from.trim().slice(0, 40)}`);
}
for (const [lang, slug, a, b] of JOIN) {
  let ok = false;
  for (const r of rows(lang, slug)) {
    if (r.content_md.includes(`${a} ${b}`)) { ok = true; continue; }
    const i = r.content_md.indexOf(`${a}\n\n`);
    const j = r.content_md.indexOf(`\n\n${b}`, i);
    if (i < 0 || j < 0 || j - i > 1200) continue;
    const photo = r.content_md.slice(i + a.length + 2, j);
    let end = r.content_md.indexOf('\n\n', j + 2);
    if (end < 0) end = r.content_md.length;
    save(r.id, `${r.content_md.slice(0, i + a.length)} ${r.content_md.slice(j + 2, end)}\n\n${photo}${r.content_md.slice(end)}`);
    ok = true;
  }
  if (!ok) missed.push(`${slug}: ${a}`);
}
// Eski sitenin video oynatıcısından kalan kod (video dosyası artık yok)
for (const r of rows('tr', 'gokmen-eocha-2009-da')) {
  const i = r.content_md.indexOf('\nThe player will show in this paragraph');
  if (i > 0) save(r.id, r.content_md.slice(0, i).replace(" Aşağıdaki videoda Gökmen' i Macar disiplininde yarışırken göreceksiniz.", '').trim());
}
// Fotoğraf albümlerinin başındaki İngilizce ara sayfa cümlesi
for (const r of db.prepare("SELECT id, content_md FROM articles WHERE content_md LIKE '*This archive section%' AND length(content_md) >= 200").all()) save(r.id, r.content_md.replace(/^\*This archive section[^\n]*\*\s*/, ''));

for (const r of db.prepare("SELECT id, margin_items_json AS m FROM articles WHERE margin_items_json LIKE '%This archive section%'").all()) {
  try { db.prepare('UPDATE articles SET margin_items_json = ? WHERE id = ?').run(JSON.stringify(JSON.parse(r.m).filter((x) => !/^This archive section/.test(x.text || ''))), r.id); n++; } catch { /* bozuk kayıt olduğu gibi kalır */ }
}

// Kart cümlesi, özet ve arama açıklamasındaki artıklar
const clean = (s) => {
  let v = String(s)
    .replace(/<!--\s*more\s*(?:--)?>?/gi, '')
    .replace(/(?:(?:Video|Part|Bölüm)\s*\d+\s*:\s*)?Videoyu İzle/gi, '')
    .replace(/:\s*Vid\S*…$/i, '')
    .replace(/^\*?This archive section \([^\n]*\) groups related sub-pages and gallery items\.\*?$/i, '')
    .replace(/\s+/g, ' ').trim();
  if (v !== String(s).trim()) v = v.replace(/\s*(?:Part|Video|Bölüm)\s*\d+\s*:$/i, '').replace(/\s*:$/, '').trim();
  return v;
};
for (const r of db.prepare('SELECT id, slug, subtitle, tldr, meta_description FROM articles').all()) {
  for (const c of ['subtitle', 'tldr', 'meta_description']) {
    if (typeof r[c] !== 'string' || !/Videoyu İzle|:\s*Vid\S*…$|<!--|This archive section/i.test(r[c])) continue;
    const v = clean(r[c]);
    if (v !== r[c]) { db.prepare(`UPDATE articles SET ${c} = ? WHERE id = ?`).run(v, r.id); n++; }
  }
}
for (const p of pairs) db.prepare('UPDATE articles SET auto_hash = ? WHERE id = ?').run(hashOf(get(p.tr)), p.en);
db.exec('COMMIT');
console.log(n ? `Düzeltildi (${n} alan).` : 'Değişiklik gerekmedi, zaten düzeltilmiş.');
if (missed.length) console.log('Bulunamayan:', missed.join(' | '));
db.close();
