// Yazar sayfalarındaki "… Tirendâz yazarı." gibi tek cümlelik yer tutucu özgeçmişleri,
// yazarların kendi makalelerinin başında/sonunda yayımlanmış özgeçmişleriyle değiştirir (TR + EN).
// Elle yazılmış (uzun) özgeçmişlere dokunmaz. Önce yedek alır; tekrar çalıştırmak zararsızdır.
// Çalıştırma (proje klasöründe): node src/db/ozgecmisler-makalelerden.mjs
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
const backup = path.resolve(path.dirname(DB_PATH), `yedek-ozgecmis2-${stamp}.sqlite`);
db.exec(`VACUUM INTO '${backup.replace(/'/g, "''")}'`);
console.log('Yedek alındı:', backup);

const BIOS = {
  'irem-deniz': {
    tr: 'İrem Deniz Saygın 1996 yılında İstanbul’da doğdu. İlköğretim, ortaöğretim, lise ve üniversite eğitimini İstanbul’da tamamladı. 2020 yılında Yeditepe Üniversitesi Yönetim Bilişim Sistemleri bölümünden mezun oldu. Uluslararası lojistik sektöründe operasyon sorumlusu olarak görev almaktadır. 2014 yılında Tirendâz ile tanıştı ve o tarihten bu yana geleneksel Türk okçuluğu ile ilgilenmektedir. 2017 Macaristan Avrupa Geleneksel Okçuluk Şampiyonası’nda Genç Bayanlar kategorisinde Avrupa Şampiyonu oldu.',
    en: 'İrem Deniz Saygın was born in Istanbul in 1996, where she completed her entire education. She graduated from Yeditepe University, Department of Management Information Systems, in 2020 and works as an operations manager in international logistics. She met Tirendâz in 2014 and has practised traditional Turkish archery ever since. She became European Champion in the Junior Women category at the 2017 European Traditional Archery Championship in Hungary.',
  },
  'cem-donmez': {
    tr: 'Süleyman Cem Dönmez 1966 doğumlu bir ziraat mühendisidir. 1970’lerde son kemangerin (yay yapım ustası) ölümüyle tarihe karışmış olan Osmanlı yay yapım sanatını ülkemizde yeniden canlandıran kişidir. Cumhuriyet döneminin ilk kemangeri olan Dönmez, bu kadîm sanatı dünyanın en yetkin isimlerinden Adam Karpowicz’den öğrendi; Türkçe ve Osmanlıca metinlerle bilgisini pekiştirdi ve çeşitli müze koleksiyonlarındaki orijinal yaylar üzerinde ölçüm ve incelemeler yaptı.',
    en: 'Süleyman Cem Dönmez, born in 1966, is an agricultural engineer who revived the Ottoman art of bow making in Turkey, an art that had died out with the last kemanger (bowyer) in the 1970s. The first bowyer of the Republican era, he learned the craft from Adam Karpowicz, one of the world’s leading authorities, deepened his knowledge through Turkish and Ottoman texts, and measured and studied original bows in various museum collections.',
  },
  'ali-can-batmaz': {
    tr: 'Ali Can Batmaz, Tirendâz Okçuları’nın tarihçi üyelerindendir. 1986 yılında Adana Ceyhan’da doğdu. 2010 yılında Hacettepe Üniversitesi Edebiyat Fakültesi Tarih Bölümü’nden mezun oldu.',
    en: 'Ali Can Batmaz is one of the historian members of the Tirendâz Archers. He was born in Ceyhan, Adana, in 1986 and graduated from the Department of History, Faculty of Letters, Hacettepe University, in 2010.',
  },
  'a-ozan-ulug': {
    tr: 'A. Ozan Uluğ 1976 yılında İstanbul’da doğdu. Yıldız Teknik Üniversitesi Gemi İnşaatı ve Gemi Makineleri Mühendisliği Fakültesi’nden 1998’de mezun oldu. Kıdemli Tirendâz okçularındandır; evlidir ve gemi inşaat mühendisliğini sürdürmektedir.',
    en: 'A. Ozan Uluğ was born in Istanbul in 1976 and graduated from the Faculty of Naval Architecture and Marine Engineering at Yıldız Technical University in 1998. A senior Tirendâz archer, he is married and works as a naval architect.',
  },
  'ersen-birgul': {
    tr: 'Ersen Birgül 1982 Kocaeli doğumludur; aslen İznik’lidir. 2007’de Kocaeli Üniversitesi Tıp Fakültesi’nden, 2018’de Anadolu Üniversitesi Tarih bölümünden mezun oldu. Bursa’da kamuda hekim olarak görev yapmaktadır. İlgi alanı olan savaş tarihi üzerine okumalarını sürdürmektedir. Evli ve iki çocuk babası olup Bursa Geleneksel Okçuluk Spor Kulübü sporcusu ve yöneticisidir.',
    en: 'Ersen Birgül was born in Kocaeli in 1982 and is originally from İznik. He graduated from Kocaeli University Faculty of Medicine in 2007 and from the History Department of Anadolu University in 2018, and works as a public-sector physician in Bursa. He continues to read on military history. Married with two children, he is an athlete and board member of the Bursa Traditional Archery Sports Club.',
  },
  'ersin-eser': {
    tr: 'Ersin Eser 4 Temmuz 1969’da doğdu. Uludağ Üniversitesi Biyoloji bölümünü bitirdi. Evli olan yazar, kendi deyimiyle “bu muhteşem geleneksel okçuluk serüvenine başlamasını sağlayan bir kız babası”dır. Hobi olarak başladığı zincir zırh yapımı üzerine çalışmaktadır.',
    en: 'Ersin Eser was born on 4 July 1969 and graduated from the Department of Biology at Uludağ University. Married, he is, in his own words, “the father of a daughter who got me started on this magnificent traditional archery adventure.” He works on making chain mail, which he took up as a hobby.',
  },
  'onur-gulfirat': {
    tr: 'Onur Gülfırat 1989 yılında İstanbul’da doğdu. 2012 yılında Uşak Üniversitesi Tarih bölümünden mezun oldu ve o yıldan beri öğretmenlik yapmaktadır. Dokuz Eylül Üniversitesi’nde yüksek lisans eğitimine devam etmektedir. 2013 yılında Tirendâz ile tanıştı ve o tarihten bu yana geleneksel Türk okçuluğu ile ilgilenmektedir.',
    en: 'Onur Gülfırat was born in Istanbul in 1989. He graduated from the History Department of Uşak University in 2012 and has worked as a teacher since then, while pursuing a master’s degree at Dokuz Eylül University. He met Tirendâz in 2013 and has practised traditional Turkish archery ever since.',
  },
  'hakan-kasapoglu': {
    tr: 'Hakan Kasapoğlu 1975 İstanbul doğumludur. Okul yıllarını ve meslekî eğitimini Bandırma’da tamamladıktan sonra uzun yıllar lojistik ve dalış sektörlerinde çalıştı. 2013 yılından beri Tirendâz Geleneksel Okçuluk Grubu üyesidir. Tirendâz çatısı altında “Osmanlı’da Avcılık” konulu seminerler vermektedir; avcılık ve alıcı (avcı) kuşlar başlıca ilgi alanlarıdır.',
    en: 'Hakan Kasapoğlu was born in Istanbul in 1975. After completing his schooling and vocational training in Bandırma, he worked for many years in the logistics and diving sectors. He has been a member of the Tirendâz Traditional Archery Group since 2013 and gives seminars on “Hunting in the Ottoman Empire”; hunting and birds of prey are his main interests.',
  },
  'hasan-basmisirli': {
    tr: 'Hasan Başmısırlı 1979 yılında İstanbul’da doğdu. Orta ve lise öğrenimini Saint Michel Fransız Lisesi’nde tamamladı. 2003 yılında ABD’deki George Washington Üniversitesi Siyaset Bilimi Bölümü’nden mezun oldu. İleri seviyede Fransızca ve İngilizce bilen Başmısırlı, Orta Doğu ve İslam ülkeleri siyaseti üzerine uzmandır. İstanbul’da yaşamaktadır; evli ve iki çocuk babasıdır.',
    en: 'Hasan Başmısırlı was born in Istanbul in 1979 and completed his secondary education at the Lycée Saint-Michel. He graduated from the Department of Political Science at George Washington University (USA) in 2003. Fluent in French and English, he specialises in the politics of the Middle East and Islamic countries. He lives in Istanbul and is married with two children.',
  },
  'dr-tanyeri-uslu': {
    tr: 'Dr. Tanyeri Uslu 1981 İstanbul doğumludur. 2004 yılında Yeditepe Üniversitesi İngilizce İktisat Bölümü’nden mezun oldu. Ardından Marmara Üniversitesi’nde İngilizce öğretmenliği ve pedagojik formasyon eğitimini, 2009 yılında State University of New York Maritime College’da Uluslararası Taşımacılık Yönetimi yüksek lisansını tamamladı. Yeminli mali müşavirlik ve denetim, New York Büyükelçiliği (2006–2008), ABD’de uluslararası taşımacılık ve perakende sektörlerinde yöneticilik yaptı. 2013–2014’te üç yazarlı “Tedarik Zinciri ve Lojistik Yönetimi” kitabı yayımlandı; uluslararası kongrelerde sunulmuş çalışmaları ve akademik yayınları vardır. 2010–2017 arasında Yeditepe Üniversitesi’nde dersler verdi, 2018’de Gebze Teknik Üniversitesi’nde işletme doktorasını tamamladı. İstanbul’da Dr. Öğretim Üyesi olarak görev yapmaktadır. Beş yaşından beri sporla iç içe olup uzun yıllar profesyonel spor yapmıştır; 2014’ten beri Tirendâz Okçuluk Grubu’ndadır.',
    en: 'Dr. Tanyeri Uslu was born in Istanbul in 1981. She graduated from the Department of Economics (English) at Yeditepe University in 2004, then completed English language teacher training at Marmara University and, in 2009, a master’s degree in International Transportation Management at the State University of New York Maritime College. She worked in auditing, at the Turkish Embassy in New York (2006–2008), and as a manager in international transportation and retail in the USA. She co-authored the book “Supply Chain and Logistics Management” (2013–2014) and has published academic papers and conference presentations. She taught at Yeditepe University from 2010 to 2017 and received her PhD in Business Administration from Gebze Technical University in 2018. She is an assistant professor in Istanbul. Involved in sports since the age of five and a professional athlete for many years, she has been with the Tirendâz archery group since 2014.',
  },
};

const isPlaceholder = (t) => !t || String(t).trim().length < 120 || /yazarı( ve editörü)?\.$|Author at Tirendâz/.test(String(t).trim());
let n = 0;
for (const [slug, b] of Object.entries(BIOS)) {
  const a = db.prepare('SELECT id, bio_tr, bio_en FROM authors WHERE slug = ?').get(slug);
  if (!a) { console.log('Bulunamadı:', slug); continue; }
  const tr = isPlaceholder(a.bio_tr) ? b.tr : a.bio_tr;
  const en = isPlaceholder(a.bio_en) ? b.en : a.bio_en;
  if (tr === a.bio_tr && en === a.bio_en) continue;
  db.prepare('UPDATE authors SET bio_tr = ?, bio_en = ? WHERE id = ?').run(tr, en, a.id);
  n++;
  console.log('Özgeçmiş eklendi:', slug);
}
console.log(`\nBitti. Güncellenen özgeçmiş: ${n}`);
db.close();
