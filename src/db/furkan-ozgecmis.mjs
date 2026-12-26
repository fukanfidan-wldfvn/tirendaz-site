// Furkan Fidan'ın özgeçmişini günceller (TR + EN). Önce yedek alır; tekrar çalıştırmak zararsızdır.
// Çalıştırma (proje klasöründe): node src/db/furkan-ozgecmis.mjs
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
db.exec(`VACUUM INTO '${path.resolve(path.dirname(DB_PATH), `yedek-furkan-${stamp}.sqlite`).replace(/'/g, "''")}'`);
console.log('Yedek alındı.');

const TR = `Furkan Fidan, Marmara Üniversitesi Elektrik ve Elektronik Mühendisliği mezunudur. Uluslararası gemilerde radyo sörveyörü olarak görev yaptı, aviyonik ve haberleşme sistemleri alanında uzmanlaştı. Kendi imal ettiği taşınabilir telsiz istasyonuyla, internet ve şebeke elektriği kullanmadan 20’den fazla ülkeyle iletişim kurdu. Hâlen denizcilik ve havacılık sektörlerinde çalışmaktadır. Sosyoloji ve siyaset bilimi üzerine çeşitli dergilerde yayımlanmış 10’dan fazla yazısı bulunmaktadır.

Okçuluğa 2014 yılında, Tim Piatek’ten ilham alarak kendi yaptığı PVC yayla başladı. 2019 yılında Tirendâz’la tanıştı.`;
const EN = `Furkan Fidan is a graduate of Electrical and Electronics Engineering at Marmara University. He served as a radio surveyor on international ships and specialised in avionics and communication systems. With a portable radio station he built himself, he made contact with more than 20 countries without using the internet or mains electricity. He currently works in the maritime and aviation sectors. More than 10 of his articles on sociology and political science have been published in various periodicals.

He took up archery in 2014 with a PVC bow he made himself, inspired by Tim Piatek, and met Tirendâz in 2019.`;
const r = db.prepare("UPDATE authors SET bio_tr = ?, bio_en = ?, updated_at = datetime('now') WHERE slug = 'furkan-fidan'").run(TR, EN);
console.log(r.changes ? 'Bitti. Furkan Fidan özgeçmişi güncellendi.' : 'HATA: Furkan Fidan kaydı bulunamadı.');
db.close();
