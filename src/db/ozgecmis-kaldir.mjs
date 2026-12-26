// Yazıların başındaki yazar özgeçmişlerini kaldırır (yazar sayfalarında zaten var; Furkan Fidan'ın kararı, 23 Aralık 2026).
// Makaleyi tanıtan cümleler, imzalar ve iletişim satırları yerinde kalır. Rami gezisinin tarihi de buradan eklenir.
// Önce yedek alır; tekrar çalıştırmak zararsızdır.
// Çalıştırma (proje klasöründe): node src/db/ozgecmis-kaldir.mjs
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 20000;');
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
db.exec(`VACUUM INTO '${path.resolve(path.dirname(DB_PATH), `yedek-ozgecmiskaldir-${stamp}.sqlite`).replace(/'/g, "''")}'`);
console.log('Yedek alındı.');

// [dil, eski site numarası, [paragrafın başı, yerine (boşsa paragraf silinir)]…]
const LIST = [
  ['tr', 578, ['*Süleyman Cem Dönmez 1966', '*S. Cem Dönmez’in Osmanlı yayının özellikleri ve yapımıyla ilgili makalelerinin ilki aşağıdadır. Beğeninize sunarız.*']],
  ['tr', 2232, ['*Ali Can Batmaz, Tirendâz', '*Okuyacağınız makale, Ali Can Batmaz’ın T.C. Başbakanlık Osmanlı Arşivi’nde bulduğu ve 19. yüzyılda yazılmış ünlü bir “okçuluk risâleleri özeti”nin basılmasına dair belgenin analizidir.*']],
  ['tr', 2237, ['*Tirendâz okçularından Hasan Başmısırlı 1979']],
  ['tr', 2280, ['Ozan Uluğ 1976 yılında']],
  ['tr', 2315, ['Ozan ULUĞ 1976 yılında']],
  ['tr', 2427, ['**Yazarların Özgeçmişi'], ['*Murat Kumaş 1984'], ['*Selim Güven, 1994'], ['*Emre Metilli 1993'],
    ['*Okuyacağınız makale, yukarıda adları geçen', '*Okuyacağınız makale, Tirendâz okçuları Murat Kumaş, Selim Güven ve Emre Metilli tarafından yapılan bir araştırmanın, araştırmacıların her biri tarafından ayrı bölümler halinde kaleme alınıp bir araya getirilmesiyle yazılmıştır.*']],
  ['tr', 2769, ['**KISA ÖZGEÇMİŞ'], ['**Dr. Tanyeri USLU** 1981']],
  ['tr', 2811, ['**Kısa Özgeçmiş'], ['**Ersen Birgül:**'], ['**Mehmet Yayla:**']],
  ['tr', 2817, ['**Kısa özgeçmiş'], ['A.Ozan Uluğ 1976']],
  ['tr', 2821, ['**Kısa Özgeçmiş'], ['Bekir Celal Asan 1968']],
  ['tr', 2833, ['Ersin Eser 4 Temmuz 1969']],
  ['tr', 2846, ['**Hakan Kasapoğlu 12.03.1975']],
  ['tr', 2856, ['Kerem Ağacıkoğlu, 1976']],
  ['tr', 2865, ['Kerem Ağacıkoğlu, 1976']],
  ['tr', 2877, ['1989 yılında İstanbul']],
  ['tr', 2888, ['Abdulaziz KUTAY 07.05.1982']],
  ['tr', 2899, ['Furkan Fidan, 2000 yılında']],
  ['tr', 2925, ['**Özgeçmiş'], ['*Cansu ÖNDER, 1 Aralık'], ['Fotoğrafçılık, resim, artistik'], ['2023’ten beri Tirendâz']],
  ['tr', 2967, ['Hilal Can, 19 Nisan 1981']],
  ['tr', 2982, ['1996 yılında İstanbul']],
  ['tr', 2985, ['Geleneksel Türk okçuluğuna gönül veren']],
  ['tr', 2988, ['Tirendâz ile ilk kez 2013']],
  ['en', 756, ['**Author:**\nAttila Kiss was born', '**Author:** Attila Kiss'], ['**Translator:**\nRita Somogyi was born', '**Translator:** Rita Somogyi']],
];
const norm = (s) => s.replace(/\r/g, '').replace(/\s+/g, ' ').trim();
const save = db.prepare("UPDATE articles SET content_md = ?, updated_at = datetime('now') WHERE id = ?");
let n = 0;
db.exec('BEGIN IMMEDIATE');
for (const [lang, legacy, ...ops] of LIST) {
  const a = db.prepare('SELECT id, title, content_md FROM articles WHERE lang = ? AND legacy_id = ?').get(lang, legacy);
  if (!a) { console.log(`BULUNAMADI: ${lang} ${legacy}`); continue; }
  let text = a.content_md, hit = 0;
  for (const [start, put = ''] of ops) {
    // yalnızca yazının ilk 8 paragrafına bakılır
    const m = text.split(/(\n{2,})/);
    const i = m.findIndex((p, k) => k % 2 === 0 && k <= 16 && norm(p).startsWith(norm(start)) && norm(p) !== norm(put));
    if (i < 0) continue;
    hit++;
    if (put) m[i] = put; else m.splice(i, 2);
    text = m.join('');
  }
  if (!hit) continue;
  save.run(text.replace(/^\s+/, ''), a.id);
  n++;
  console.log(`Kaldırıldı: ${a.title.slice(0, 70)}`);
}

// Koyun Boynuzu yazısı: iki yazarın özgeçmişi aynı paragrafta. Szombathy'ninki yazar sayfasında yoktu, önce oraya taşınır.
const BIO = 'Gábor Szombathy, demirci ve uygulamalı sanatlar sanatçısıdır. 1961 yılında Budapeşte’de doğdu. 1985’te Güzel Sanatlar ve Uygulamalı Sanatlar Meslek Lisesi’nin demircilik bölümünden mezun oldu, 1991’den itibaren kendi demirci atölyesinde çalıştı. 1997’den itibaren Finlandiya’da, Lahti ve Savonlinna’daki güzel sanatlar okullarında demircilik dersleri verdi. Macaristan’da ve Finlandiya’da 6 sergiye katıldı; Budapeşte’de ve Macaristan’ın çeşitli şehirlerinde 6 eseri bulunmaktadır. Okçulukla 2000 yılında ilgilenmeye başladı.';
const w = db.prepare("UPDATE authors SET bio_tr = ?, updated_at = datetime('now') WHERE name = 'Gábor Szombathy' AND length(coalesce(bio_tr, '')) < 80").run(BIO);
if (w.changes) console.log('Yazar sayfasına eklendi: Gábor Szombathy özgeçmişi');
const k = db.prepare("SELECT id, content_md FROM articles WHERE lang = 'tr' AND legacy_id = 512").get();
if (k) {
  const from = k.content_md.indexOf(' Dr. Szőllősy’nin özgeçmişi kendi kaleminden');
  const end = '6 eseri görünüyor. Okçulukla 2000’de uğraşmaya başladı.”*';
  const to = k.content_md.indexOf(end, from);
  if (from > 0 && to > from) { save.run(k.content_md.slice(0, from) + '*' + k.content_md.slice(to + end.length), k.id); n++; console.log('Kaldırıldı: Kompozit Yay Yapımında Koyun Boynuzu'); }
}
console.log(`Özgeçmişi kaldırılan yazı: ${n}`);

// Rami Kütüphanesi gezisinin tarihi
const r = db.prepare("SELECT id, content_md FROM articles WHERE slug = 'rami-kutuphanesi-selcuklu-eserleri-gezisi-2026'").get();
if (r) {
  const t = r.content_md.replace(/Tirendâz ekibi olarak İstanbul[’'‘]daki Rami/, 'Aralık 2026’nın başında $&');
  if (t !== r.content_md && !r.content_md.includes('Aralık 2026’nın başında')) { save.run(t, r.id); console.log('Rami gezisine tarih eklendi: Aralık 2026’nın başı'); }
}
db.exec('COMMIT');
console.log('Bitti.');
db.close();
