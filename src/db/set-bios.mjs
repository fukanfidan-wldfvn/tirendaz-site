// Yazar özgeçmişlerini günceller (Türkçe ve İngilizce).
// Çalıştırma (proje klasöründe): node src/db/set-bios.mjs   (önce yedek alınır)
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const BIOS = {
  'dr-murat-ozveri': {
    tr: `1969 yılında İstanbul'da doğdu. İstanbul Erkek Lisesi ve İstanbul Üniversitesi Diş Hekimliği Fakültesi'nden mezun oldu. Doktorasını Marmara Üniversitesi Diş Hekimliği Fakültesi Periodontoloji Anabilim Dalı'nda tamamladı.

Modern spor okçuluğuna başladıktan kısa süre sonra geleneksel Türk okçuluğunun büyülü dünyasıyla tanıştı. Kopmuş gelenek zincirini onarmak, tarihte kaybolmuş bilgi ve beceriyi yeniden ortaya çıkarıp korumak için sistemli bir çalışmaya başladı.

Birkaç arkadaşıyla birlikte Okçuluk Araştırmaları Derneği'ni kurdu (dernek 2008'de faaliyetlerini sonlandırdı). 2006'da Cumhuriyet döneminin ilk okçuluk canlandırma (gösteri) ekibini kurarak ilk gösteriyi sahneye koydu. Müze koleksiyonlarında araştırmalar yaptı ve çeşitli başka araştırmalarda yer aldı. 2007 ve 2008'de Güney Kore'de düzenlenen 1. ve 2. Dünya Geleneksel Okçuluk Festivali'nde, 2014 ve 2015'te yine Güney Kore'deki 1. ve 2. Yecheon Uluslararası Okçuluk Festivali'nde Türk okçuluğunu temsil edip tanıttı.

2008'de kurduğu Tirendâz çatısı altında, özgün Osmanlı eğitim metodolojisini izleyerek okçuluk eğitimi vermektedir. Kendisi ve öğrencileri yurt içinde ve yurt dışında düzenlenen geleneksel okçuluk müsabakalarına katılmaktadır. Türkiye'de ve yurt dışında konferanslar veren Özveri, belgesel filmlere danışmanlık yapmakta, müzelerde bilimsel araştırmalar yürütmekte, makaleler yazmakta ve televizyon programlarına katılmaktadır.`,
    en: `Murat Özveri was born in 1969, in Istanbul. He graduated from İstanbul Erkek Lisesi and Istanbul University Faculty of Dentistry. He completed his PhD at the Periodontology Department at the Faculty of Dentistry in Marmara University.

Short after he started with modern sports archery he came across the magical world of traditional Turkish archery. He started to work systematically in order to repair the broken chain of tradition, to recover and save the know-how that had been lost in history.

He founded Okçuluk Araştırmaları Derneği (Society for Archery Research) with a few friends of him (the society came to an end in 2008). In 2006 he founded the very first archery re-enactment team in the Republic era and put the very first show onto stage. He did research in museum collections and participated in some other research. In 2007 and 2008, he represented and introduced Turkish archery at the 1st and the 2nd of World Traditional Archery Festival, organized in South Korea, and in 2014 and 2015, at the 1st and 2nd Yecheon International Archery Festival, again in South Korea.

Özveri has been teaching archery by following the authentic Ottoman training methodology under the banner of Tirendâz, which he founded in 2008. He and his students have been participating in traditional archery competitions organized in Turkey and abroad. Giving lectures in Turkey as well as in other countries, he keeps consulting documentary films, doing scientific research in museums, writing articles and participating in TV programs.`,
  },
  'attila-kiss': {
    tr: `1967 yılında doğdu. Hayvancılık teknik okulundan mezun olduktan sonra Pázmány Péter Katolik Üniversitesi İlahiyat Fakültesi'nde eğitimine devam etti.

Çocukluğundan beri okçuluk ve atlı okçulukla ilgileniyor; bu konuda ne kadar çok şey öğrenirse ne kadar az şey bildiğini o kadar çok fark ettiğini söylüyor. Özellikle atlı göçebe halkların tarihsel döneminde bileşik yayın gelişimini araştırıyor. Müzelerde bulunan sağlam yay örneklerini inceliyor, yeniden yapımlarını deniyor; bitmiş yayları test ederek deneyimlerini okçularla paylaşıyor.

Tarih romanları da yazmaktadır. Macar yurt tutmasından önceki dönemde geçen gençlik romanı Altinaj'ın yanı sıra Avarların ve Kumanların tarihine dair romanları yayımlanmıştır.`,
    en: `Born in 1967. After graduating from a technical school of animal husbandry, he continued his studies at the Faculty of Theology of Pázmány Péter Catholic University.

He has been interested in archery and horseback archery since childhood, and says that the more he learns about it, the more he realises how little he knows. He researches the development of the composite bow in the historical era of the nomadic horse peoples, examines intact bows in museum collections, attempts their reconstruction, and tests the finished bows, sharing his experience with archers.

He also writes historical novels: besides his youth novel Altinaj, set in the period before the Hungarian conquest, he has published novels on the history of the Avars and the Cumans.`,
  },
  'gabor-szollosy': {
    tr: `1954 yılında doğdu. 1980'de Gödöllő Ziraat Üniversitesi'nden ziraat mühendisi olarak mezun oldu. 1986'dan 2018'e kadar Macar Ziraat Müzesi'nde çalıştı ve bu süre içinde 19 sergi düzenledi.

Okçulukla ilk olarak 1971'de tanıştı. Üniversitedeki zooloji profesörü, 10. yüzyıl Macar yayını doğal malzemelerle ilk kez yeniden yapan Prof. Dr. Fábián Gyula (1915–1985) idi. Okçulukla ilgili bilgisinin çoğunu ondan öğrendi ve hocasının araştırmalarını sürdürmektedir. Doktora çalışması Macar ve Avar yaylarının fiziksel özellikleri üzerinedir. Okçuluk konusunda yaklaşık 45 makalesi yayımlanmıştır.`,
    en: `Born in 1954. He graduated as an agricultural engineer from the Gödöllő University of Agriculture in 1980. From 1986 to 2018 he worked at the Hungarian Museum of Agriculture, where he organised 19 exhibitions.

He first came into contact with archery in 1971. His zoology professor at university was Prof. Dr. Fábián Gyula (1915–1985), the first to reconstruct the 10th-century Hungarian bow from natural materials; he learned most of his knowledge of archery from him and continues his professor's research. His doctoral work is on the physical properties of Hungarian and Avar bows. He has published about 45 articles on archery.`,
  },
  'kahraman-sakul': {
    name: 'Prof. Dr. Kahraman Şakul',
    tr: `Boğaziçi Üniversitesi Tarih Bölümü'nü (1994–2001) tamamladı. İstanbul Medeniyet Üniversitesi Edebiyat Fakültesi Tarih Bölümü'nde görev yapan Şakul, özellikle Osmanlı askerî tarihi ile küresel ve entelektüel tarih alanlarında çalışan bir akademisyendir.`,
    en: `He completed his studies at the Department of History of Boğaziçi University (1994–2001). A member of the Department of History at the Faculty of Letters of İstanbul Medeniyet University, Şakul is an academic working particularly on Ottoman military history and on global and intellectual history.`,
  },
};

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const backup = path.resolve(path.dirname(DB_PATH), `yedek-ozgecmis-${stamp}.sqlite`);
db.exec(`VACUUM INTO '${backup.replace(/'/g, "''")}'`);
console.log('Yedek alındı:', backup);

const upd = db.prepare("UPDATE authors SET bio_tr = ?, bio_en = ?, updated_at = datetime('now') WHERE slug = ?");
const rename = db.prepare("UPDATE authors SET name = ? WHERE slug = ?");
let n = 0;
for (const [slug, b] of Object.entries(BIOS)) {
  if (b.name) rename.run(b.name, slug);
  const r = upd.run(b.tr, b.en, slug);
  if (r.changes) { n++; console.log('Güncellendi:', slug); } else console.log('BULUNAMADI:', slug);
}

// Ad değişikliği ortak yazarlı makalelerdeki birleşik yazar adına da yansısın
const nameOf = db.prepare('SELECT name FROM authors WHERE id = ?');
const setDisplay = db.prepare('UPDATE articles SET author_display = ? WHERE id = ?');
for (const a of db.prepare("SELECT id, author_id, coauthor_ids FROM articles WHERE COALESCE(coauthor_ids, '') <> ''").all()) {
  const ids = [a.author_id, ...String(a.coauthor_ids).split(',').map(Number).filter(Boolean)];
  const names = ids.map((id) => nameOf.get(id)?.name).filter(Boolean);
  setDisplay.run(names.join(names.length === 2 ? ' & ' : ', '), a.id);
}
console.log(`\nBitti. Güncellenen özgeçmiş: ${n}`);
db.close();
