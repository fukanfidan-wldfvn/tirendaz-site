// Eski siteyle makale-yazar karşılaştırmasında (22 Aralık 2026) çıkan hataları düzeltir.
// Önce yedek alır; tekrar çalıştırmak zararsızdır.
// Çalıştırma (proje klasöründe): node src/db/yazar-kontrol-duzeltme.mjs
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
db.exec(`VACUUM INTO '${path.resolve(path.dirname(DB_PATH), `yedek-yazarkontrol-${stamp}.sqlite`).replace(/'/g, "''")}'`);
console.log('Yedek alındı.');

// Yeni sitede kaydı olmayan yazarlar
const NEW = [
  { slug: 'cem-ozcan', name: 'Av. Cem Özcan', tr: 'Av. Cem Özcan — “Solak Ortaları” yazısının yazarı.', en: 'Cem Özcan, attorney — author of the article “Solak Ortaları”.' },
  { slug: 'mehmet-yayla', name: 'Mehmet Yayla',
    tr: 'Mehmet Yayla 1980 Çanakkale doğumludur. 2005 yılında Trakya Üniversitesi Çevre Mühendisliği bölümünden mezun oldu, 2008’den beri özel sektörde çalışmaktadır. 2009’da Osmanlıca öğrenmeye, 2011’de geleneksel okçuluğa başladı. Osmanlı döneminde yazılan okçuluk eserleri üzerine araştırmalarını sürdürmektedir.',
    en: 'Mehmet Yayla was born in Çanakkale in 1980. He graduated in Environmental Engineering from Trakya University in 2005 and has worked in the private sector since 2008. He began learning Ottoman Turkish in 2009 and took up traditional archery in 2011. He continues his research on archery works written in the Ottoman period.' },
];
for (const n of NEW) {
  if (!db.prepare('SELECT 1 FROM authors WHERE slug = ?').get(n.slug)) {
    db.prepare("INSERT INTO authors (slug, name, email, affiliation, bio_tr, bio_en, avatar_url) VALUES (?, ?, '', '', ?, ?, '')").run(n.slug, n.name, n.tr, n.en);
    console.log('Yazar eklendi:', n.name);
  }
}
const id = (slug) => {
  const r = db.prepare('SELECT id FROM authors WHERE slug = ?').get(slug);
  if (!r) throw new Error('Yazar bulunamadı: ' + slug);
  return r.id;
};

// [eski sayfa no, asıl yazar, ortak yazar, görünen ad]
const FIX = [
  [702, 'cem-ozcan', '', ''],
  [1205, 'akin-ogretici', '', ''],
  [2943, 'dr-murat-ozveri', 'sinasi-acar', 'Dr. Murat Özveri & Şinasi Acar'],
  [564, 'dr-murat-ozveri', '', ''], // eski sitede imzasız; Furkan Fidan teyit etti
  [2811, 'mehmet-yayla', 'ersen-birgul', 'Mehmet Yayla & Ersen Birgül'],
  [2, 'tirendaz', '', ''], // "Hakkımızda" metni imzasız, gruba ait
];
let n = 0;
for (const [legacy, main, co, display] of FIX) {
  const m = id(main), c = co ? String(id(co)) : '';
  const a = db.prepare("SELECT id, title, author_id, coalesce(coauthor_ids,'') c, coalesce(author_display,'') d FROM articles WHERE lang = 'tr' AND legacy_id = ?").get(legacy);
  if (!a) { console.log('Yazı bulunamadı:', legacy); continue; }
  if (a.author_id === m && a.c === c && a.d === display) continue;
  db.prepare("UPDATE articles SET author_id = ?, coauthor_ids = ?, author_display = ?, updated_at = datetime('now') WHERE id = ?").run(m, c, display, a.id);
  n++;
  console.log(`Düzeltildi: ${a.title}  ->  ${display || db.prepare('SELECT name FROM authors WHERE id = ?').get(m).name}`);
}
console.log(`Bitti. Düzeltilen yazı: ${n}`);
db.close();
