// Makale yazarlarını orijinal tirendaz.com'daki imzalara göre düzeltir.
// - Eksik yazarları ekler, ortak yazarlı makalelere bütün yazarları yazar.
// - İmzasız (orijinalde 'admin' tarafından yayımlanmış) içerikleri 'Tirendâz' grubuna verir.
// Çalıştırma (proje klasöründe): node src/db/fix-authors.mjs   (önce yedek alınır)
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const NEW_AUTHORS = [
 [
  "abdulaziz-kutay",
  "Abdulaziz Kutay",
  "Tirendâz Geleneksel Türk Okçuluğu",
  "Abdulaziz Kutay 07.05.1982’de Almanya’nın Hamburg şehrinde doğdu. Kütahya Dumlupınar Üniversitesi Bilgisayar Programcılığı ve Eskişehir Anadolu Üniversitesi İşletme bölümlerinden mezun oldu. 2005 yılından beri Bilişim Teknolojileri Uzmanı olarak çalışmaktadır. Geleneksel okçuluğa 2016 yılında Tirendâz çatısı altında başlamıştır."
 ],
 [
  "alper-serdar",
  "Alper Serdar",
  "Tirendâz Geleneksel Türk Okçuluğu",
  ""
 ],
 [
  "bekir-celal-asan",
  "Bekir Celal Asan",
  "Tirendâz Geleneksel Türk Okçuluğu",
  "Bekir Celal Asan 1968 yılında İstanbul Kadıköy’de doğdu. Haydarpaşa Endüstri Meslek Lisesi Elektronik Bölümü’nden mezun olduktan sonra otuz yıl elektronik üretim sektöründe yönetici olarak çalıştı. Dağcılık sporuyla ilgilenmekte, AKUT Vakfı’nda arama kurtarma gönüllüsü olarak görev yapmaktadır."
 ],
 [
  "cansu-onder",
  "Cansu Önder",
  "Tirendâz Geleneksel Türk Okçuluğu",
  "Cansu Önder, 1 Aralık 2007 tarihinde İstanbul'da doğdu. Gündoğdu İlkokulu ve İncirlibahçe Ortaokulundan mezun oldu. Çemberlitaş Anadolu Lisesinde öğrenim görmektedir. İngilizce ve Almanca konuşabilmekte, Osmanlı Türkçesi öğrenmektedir."
 ],
 [
  "emre-metilli",
  "Emre Metilli",
  "Tirendâz Geleneksel Türk Okçuluğu",
  "Emre Metilli 1993 doğumludur. Yıldız Teknik Üniversitesi Makine Fakültesi mezunu bir makine mühendisidir."
 ],
 [
  "gabor-szollosy",
  "Dr. Gábor Szőllősy",
  "",
  ""
 ],
 [
  "gabor-szombathy",
  "Gábor Szombathy",
  "",
  ""
 ],
 [
  "gokce-kiziltas",
  "Gökçe Kızıltaş",
  "Tirendâz Geleneksel Türk Okçuluğu",
  "Haziran 1984 doğumlu Gökçe Kızıltaş, yaklaşık dokuz yıldır Tirendâz ekibiyle yarışma ve etkinliklere katılmaktadır. Güzel Sanatlar Fakültesi Plastik Sanatlar ve Endüstriyel Tasarım bölümlerinden mezundur; mimari restorasyon, sanat ve el yapımı deri tasarımlarıyla ilgilenmektedir."
 ],
 [
  "harun-deniz",
  "Harun Deniz",
  "Tirendâz Geleneksel Türk Okçuluğu",
  ""
 ],
 [
  "hilal-can",
  "Hilâl Can",
  "Tirendâz Geleneksel Türk Okçuluğu",
  "Hilâl Can, 19 Nisan 1981 tarihinde Samsun’da doğdu. Hemşirelik lisansının ardından Sağlık Kurumları Yöneticiliği ve Kardiyovasküler Perfüzyon alanlarında yüksek lisans yaptı. Marmara Üniversitesi Pendik Eğitim ve Araştırma Hastanesi’nde perfüzyonist olarak görev yapmaktadır. 2016’dan bu yana Tirendâz üyesidir."
 ],
 [
  "kahraman-sakul",
  "Dr. Kahraman Şakül",
  "",
  ""
 ],
 [
  "levent-sokmen",
  "Levent Sökmen",
  "Tirendâz Geleneksel Türk Okçuluğu",
  ""
 ],
 [
  "murat-kumas",
  "Murat Kumaş",
  "Tirendâz Geleneksel Türk Okçuluğu",
  "Murat Kumaş 1984 doğumludur. Tirendâz okçusu ve zihgîr ustasıdır; grubun araştırmalarında kullanılan spine tester ve çekiş kuvveti ölçüm düzeneği gibi birçok aleti tasarlayıp imal etmiştir."
 ],
 [
  "mustafa-serdar-tekce",
  "Mustafa Serdar Tekçe",
  "Tirendâz Geleneksel Türk Okçuluğu",
  ""
 ],
 [
  "selim-guven",
  "Selim Güven",
  "Tirendâz Geleneksel Türk Okçuluğu",
  "Selim Güven 1994 doğumludur. Bahçeşehir Üniversitesi Enerji Sistemleri Mühendisliği öğrencisi ve Tirendâz okçusudur."
 ],
 [
  "sinasi-acar",
  "Şinasi Acar",
  "",
  ""
 ],
 [
  "uygar-yazanoglu",
  "Uygar Yazanoğlu",
  "Tirendâz Geleneksel Türk Okçuluğu",
  "1991 doğumlu Uygar Yazanoğlu, Bahçeşehir Üniversitesi Reklamcılık mezunudur. Tirendâz ile 2013’te tanıştı, 2024’te grubun üyesi oldu. Reklam ajansı işletmekte, müzik ve doğa sporlarıyla ilgilenmektedir."
 ]
];
const IREM_BIO = "";
// dil/slug -> [ana yazar, ortak yazarlar...]
const ASSIGN = {
 "tr/baglarbasi-kongre-ve-kultur-merkezi-31-mayis-2012": [
  "akin-ogretici"
 ],
 "tr/domanic-eylul-2012-1764": [
  "levent-sokmen"
 ],
 "tr/ruz-i-kasim-2014-2241": [
  "harun-deniz"
 ],
 "tr/ekim-2019-yunanistan-leptokaryes-uluslararasi-3-boyutlu-okculuk-bulusmasi-izlenimleri": [
  "bekir-celal-asan"
 ],
 "tr/kompozit-yay-yapiminda-koyun-boynuzu": [
  "gabor-szombathy",
  "gabor-szollosy"
 ],
 "en/sheep-horn-as-a-material-in-composite-bow-making": [
  "gabor-szombathy",
  "gabor-szollosy"
 ],
 "tr/yayci-yusuf-bese-terekesinin-dusundurdukleri": [
  "sinasi-acar",
  "dr-murat-ozveri"
 ],
 "en/the-inheritance-of-a-turkish-bowyer": [
  "sinasi-acar",
  "dr-murat-ozveri"
 ],
 "tr/solak-ortalari-ve-atesli-silahlara-gecis": [
  "dr-murat-ozveri",
  "kahraman-sakul"
 ],
 "tr/sem-endam": [
  "mustafa-serdar-tekce"
 ],
 "tr/turk-kilici-tarihi-ve-gelisimi-uzerine-kisa-degerlendirme": [
  "alper-serdar"
 ],
 "tr/turkce-okuma-yazma-ogrenmek-acisindan-arap-ve-latin-alfabelerinin-karsilastirilmasi": [
  "sinasi-acar"
 ],
 "tr/grozer-yaylarinin-test-edilmesi": [
  "murat-kumas",
  "selim-guven",
  "emre-metilli"
 ],
 "tr/antik-misirda-okculuk": [
  "harun-deniz"
 ],
 "tr/menzil-okculugunun-kokeni-uzerine": [
  "harun-deniz"
 ],
 "tr/bir-torbada-kirk-findik": [
  "harun-deniz"
 ],
 "tr/osmanlida-av-ve-avcilik-sanati-uzerine-teskilat-yapisi-organizasyon-ve-yardimci-av-un": [
  "hakan-kasapoglu"
 ],
 "tr/geleneksel-okculukta-baskin-gozun-onemi-ve-nisan-alma-teknikleri": [
  "abdulaziz-kutay"
 ],
 "tr/bu-cileyi-ne-kadar-cekecegim-nimkeslik": [
  "cansu-onder"
 ],
 "tr/historical-archery-european-championships-kapsaminda-eger-csomor-ve-budapeste-izlenim": [
  "hilal-can"
 ],
 "tr/bu-ok-hep-ucacak": [
  "irem-deniz"
 ],
 "tr/hedeften-hatiralara-5bursa-geleneksel-okculuk-parkur-yarismasi": [
  "gokce-kiziltas"
 ],
 "tr/8-geleneksel-bursali-suca-orman-parkuru-yarismasi": [
  "uygar-yazanoglu"
 ],
 "en/7th-international-traditional-archery-tournament-historical-park": [
  "furkan-fidan"
 ],
 "tr/turk-geleneksel-okculugunun-kisa-tarihi": [
  "tirendaz"
 ],
 "tr/darp-atislari": [
  "tirendaz"
 ],
 "tr/osmanli-turk-yayi": [
  "tirendaz"
 ],
 "tr/tirendaz-grubunda-geleneksel-okculuk-egitimi": [
  "tirendaz"
 ],
 "tr/kitaplar": [
  "tirendaz"
 ],
 "en/books": [
  "tirendaz"
 ],
 "tr/mustafa-kani-beyin-mezar-tasi-ve-osmanli-hattatlari-hakkinda-bir-kitap": [
  "tirendaz"
 ],
 "tr/fransadan-bir-konuk": [
  "tirendaz"
 ],
 "tr/puta-okculugu": [
  "tirendaz"
 ],
 "tr/sivas-ziyareti": [
  "tirendaz"
 ],
 "tr/i-unsal-yucel-ok-kosusu": [
  "tirendaz"
 ],
 "tr/vsetice-nadaam-2009-raporu": [
  "tirendaz"
 ],
 "tr/sadabad-2009-basariyla-tamamlandi": [
  "tirendaz"
 ],
 "tr/gokmen-eocha-2009-da": [
  "tirendaz"
 ],
 "tr/fatih-genel-ziyareti-715": [
  "tirendaz"
 ],
 "tr/kazdaglarinda-okculuk-soleni": [
  "tirendaz"
 ],
 "tr/ntv-spor-spor-aski-programi-eylul-2010": [
  "tirendaz"
 ],
 "tr/i-kaz-daglari-okculuk-festivali-avrupa-basininda": [
  "tirendaz"
 ],
 "tr/eski-turklerde-ok-yayla-avcilik": [
  "tirendaz"
 ],
 "tr/turk-okculugu-canli-yayinda": [
  "tirendaz"
 ],
 "tr/eski-turklerde-ok-yayla-avcilik-ii": [
  "tirendaz"
 ],
 "tr/okmeydani-gezisi-10-eylul-2011-1205": [
  "tirendaz"
 ],
 "tr/skyturk-tarihe-yolculuk-agustos-2011": [
  "tirendaz"
 ],
 "tr/turk-okculugu-ve-ntv-tarih": [
  "tirendaz"
 ],
 "tr/okmeydani-temmuz-2010": [
  "tirendaz"
 ],
 "tr/harp-akademileri-nde-askeri-tarih-calistayi": [
  "tirendaz"
 ],
 "tr/karamanoglu-mehmetbey-universitesi-nde-okculuk-semineri": [
  "tirendaz"
 ],
 "tr/tarih-konusmalari-yeniceriler-ve-turk-okculugu": [
  "tirendaz"
 ],
 "tr/avcinin-tarihi-12-bolum": [
  "tirendaz"
 ],
 "tr/kurtkoy-de-yarisma-22-nisan-2012": [
  "tirendaz"
 ],
 "tr/muammer-dereli-lisesi-17-mayis-2012": [
  "tirendaz"
 ],
 "tr/yalova-anadolu-lisesi-24-mayis-2012": [
  "tirendaz"
 ],
 "tr/baglarbasi-kongre-ve-kultur-merkezi": [
  "tirendaz"
 ],
 "tr/askeri-muzede-okculuk-tanitimi": [
  "tirendaz"
 ],
 "tr/nisyana-veda-turk-okculugu-tarihi": [
  "tirendaz"
 ],
 "tr/fatih-universitesinde-turk-okculugu": [
  "tirendaz"
 ],
 "tr/fatih-universitesinde-turk-okculugu-kasim-2012-1814": [
  "tirendaz"
 ],
 "tr/fatih-universitesi-nde-atis-demosu": [
  "tirendaz"
 ],
 "tr/istanbul-sehir-universitesi-kasim-2012": [
  "tirendaz"
 ],
 "tr/askeri-muze-de-tanitim-aralik-2012-1841": [
  "tirendaz"
 ],
 "tr/kucuk-kabza-alma-toreni": [
  "tirendaz"
 ],
 "tr/okcular-tekkesine-can-suyu": [
  "tirendaz"
 ],
 "tr/iu-tarih-bolumu-ogrencileriyle-geleneksel-okculuk": [
  "tirendaz"
 ],
 "tr/haberturk-oteki-gundem": [
  "tirendaz"
 ],
 "tr/askeri-muze-gezisi-9-mart-2013": [
  "tirendaz"
 ],
 "tr/tirendaz-tarihin-arka-odasi-nda": [
  "tirendaz"
 ],
 "tr/19-mayis-2013-1997": [
  "tirendaz"
 ],
 "tr/fetih-konferansi-27-mayis-2013": [
  "tirendaz"
 ],
 "tr/en-buyuk-asker-bizim-asker-ok-kosusu-2019": [
  "tirendaz"
 ],
 "tr/necmeddin-okyay-okculuk-festivali-2023": [
  "tirendaz"
 ],
 "tr/tarihte-yeni-bir-sayfa-okcular-tekkesi-acildi": [
  "tirendaz"
 ],
 "tr/savas-teknoloji-ve-deneysel-calismalar": [
  "tirendaz"
 ],
 "tr/deniz-muzesi-gezisi-kasim-2013-2069": [
  "tirendaz"
 ],
 "tr/spor-muzesi-calistayi-aralik-2013-2102": [
  "tirendaz"
 ],
 "tr/izmir-tirendaz-kuruldu-aralik-2013-2107": [
  "tirendaz"
 ],
 "tr/izmir-egitim-ve-tanisma-toplantisi-mart-2014-2153": [
  "tirendaz"
 ],
 "tr/taunton-nisan-2014": [
  "tirendaz"
 ],
 "tr/ruz-i-hizir-2014": [
  "tirendaz"
 ],
 "tr/fetih-kupasi-2014": [
  "tirendaz"
 ],
 "tr/istanbul-lisesi-haziran-2014-2212": [
  "tirendaz"
 ],
 "tr/muammer-dereli-anadolu-lisesi-mayis-2014-2215": [
  "tirendaz"
 ],
 "tr/zaman-treni": [
  "tirendaz"
 ],
 "tr/16-alanya-kultur-ve-turizm-festivalinde-okculuk-tanitimi-2365": [
  "tirendaz"
 ],
 "tr/istanbul-erkek-lisesi-spor-festivali-2016-2374": [
  "tirendaz"
 ],
 "tr/iv-fetih-kupasi-2377": [
  "tirendaz"
 ],
 "tr/pelin-ciftle-gundem-otesi-17-mayis-2017": [
  "tirendaz"
 ],
 "tr/istanbul-erkek-lisesi-spor-festivali-25-mayis-2017": [
  "tirendaz"
 ],
 "tr/5-6-agustos-2017-polonya-geleneksel-okculuk-sampiyonasi": [
  "tirendaz"
 ],
 "tr/22-26-agustos-2017-macaristan-avrupa-geleneksel-okculuk-sampiyonasi": [
  "tirendaz"
 ],
 "tr/japon-ve-turk-geleneksel-okculari-bulusmasi": [
  "tirendaz"
 ],
 "en/links": [
  "tirendaz"
 ],
 "en/a-visitor-from-france": [
  "tirendaz"
 ],
 "en/a-visit-to-sivas": [
  "tirendaz"
 ],
 "en/unsal-yucel-traditional-archery-competition-i": [
  "tirendaz"
 ],
 "en/gokmen-at-eocha-2009": [
  "tirendaz"
 ],
 "en/sadabad-2009-was-a-success": [
  "tirendaz"
 ],
 "en/ntv-sport-love-for-sport-show-september-2010": [
  "tirendaz"
 ],
 "en/archery-demonstration-at-fatih-university": [
  "tirendaz"
 ],
 "en/istanbul-military-museum-december-2012-606": [
  "tirendaz"
 ],
 "en/a-new-lifeline": [
  "tirendaz"
 ],
 "tr/yarisma-2-eylul-2007": [
  "tirendaz"
 ]
};

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const backup = path.resolve(path.dirname(DB_PATH), `yedek-yazarlar-${stamp}.sqlite`);
db.exec(`VACUUM INTO '${backup.replace(/'/g, "''")}'`);
console.log('Yedek alındı:', backup);

const cols = db.prepare('PRAGMA table_info(articles)').all().map((c) => c.name);
if (!cols.includes('coauthor_ids')) db.exec("ALTER TABLE articles ADD COLUMN coauthor_ids TEXT DEFAULT ''");
if (!cols.includes('author_display')) db.exec("ALTER TABLE articles ADD COLUMN author_display TEXT DEFAULT ''");

db.exec('BEGIN');
try {
  const addAuthor = db.prepare("INSERT OR IGNORE INTO authors (slug, name, affiliation, bio_tr) VALUES (?, ?, ?, ?)");
  let added = 0;
  for (const [slug, name, aff, bio] of NEW_AUTHORS) added += Number(addAuthor.run(slug, name, aff, bio || `${name} — Tirendâz yazarı.`).changes);
  db.prepare("UPDATE authors SET name = 'İrem Deniz Saygın', bio_tr = ? WHERE slug = 'irem-deniz'").run(IREM_BIO);

  const idOf = db.prepare('SELECT id, name FROM authors WHERE slug = ?');
  const find = db.prepare('SELECT id, title, author_id, coauthor_ids FROM articles WHERE lang = ? AND slug = ?');
  const upd = db.prepare("UPDATE articles SET author_id = ?, coauthor_ids = ?, author_display = ?, updated_at = datetime('now') WHERE id = ?");
  let changed = 0, missing = 0;
  for (const [key, slugs] of Object.entries(ASSIGN)) {
    const i = key.indexOf('/');
    const row = find.get(key.slice(0, i), key.slice(i + 1));
    if (!row) { missing++; continue; }
    const people = slugs.map((s) => idOf.get(s));
    if (people.some((p) => !p)) throw new Error('Yazar bulunamadı: ' + key);
    const [main, ...co] = people;
    const coIds = co.map((p) => p.id).join(',');
    const display = people.length > 1 ? people.map((p) => p.name).join(people.length === 2 ? ' & ' : ', ') : '';
    if (row.author_id === main.id && (row.coauthor_ids || '') === coIds) continue;
    upd.run(main.id, coIds, display, row.id);
    changed++;
    console.log(`[${key.slice(0, i)}] ${row.title} → ${people.map((p) => p.name).join(', ')}`);
  }
  db.exec('COMMIT');
  console.log(`\nBitti. Eklenen yazar: ${added}, düzeltilen içerik: ${changed}, bulunamayan: ${missing}`);
} catch (err) {
  db.exec('ROLLBACK');
  throw err;
}
db.close();
