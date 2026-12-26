// "Türk Atış Tekniğinde Çapa Noktaları" (TR 2807): İngilizce kalmış metni Türkçeye çevirir.
// İngilizce sürüm (EN 714) ayrı durur, ona dokunulmaz. Önce yedek alır; tekrar çalıştırmak zararsızdır.
// Çalıştırma (proje klasöründe): node src/db/capa-noktalari.mjs
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
db.exec(`VACUUM INTO '${path.resolve(path.dirname(DB_PATH), `yedek-capa-${stamp}.sqlite`).replace(/'/g, "''")}'`);
console.log('Yedek alındı.');

const OZET = '“Çapa noktası” terimi, yay kirişinin bırakılmadan önce çekildiği noktayı ifade eder. Bu bir Batı okçuluk literatürü terimi olsa da Doğu literatüründe de kirişin ne kadar ve hangi seviyeye çekilmesi gerektiğinden söz edilir.';
const METIN = `${OZET} Farsça kaynaklarda beş ayrı çapa seviyesi tanımlanır.

Osmanlı okçuluk literatüründe ise tek bir çapa noktası tavsiye edilir: kulak memesi. Bununla birlikte diğerlerini de bildiklerine dair kanıtlar vardır; zira göğüs hizasındaki çapadan da bahsedilmiş, ancak bunun daha zayıf olduğu belirtilmiştir. Babürlüler gibi diğer Türk kültürlerinde ise göğüs hizasında çapa kullanılmıştır. Bu ve belki başka alçak çapa noktaları, Türk savaş tarzının birçok yönünü benimsediğini bildiğimiz Leh süvarileri ile Kırım Tatarları tarafından da kullanılmıştır. Dolayısıyla, erken dönem Türk okçuluk kültüründe daha alçak çapa seviyelerinin kullanıldığını düşünmek makuldür.

Bu videoda söz konusu çapa noktalarını açıklayıp uygulamalı olarak gösterdik. Usta bir okçunun, savaş mesafelerinde isabetten ödün vermeden bir çapa noktasından diğerine geçebileceğini de ortaya koyduk.

[Videoyu İzle](https://www.youtube.com/embed/rBHORZR4RcI)`;
const META = 'Türk atış tekniğinde çapa noktaları: Osmanlı, Fars ve Babürlü okçuluğunda yay kirişi nereye kadar çekilirdi? Videolu anlatım.';
const KENAR = JSON.stringify([
  { side: 'left', type: 'quote', text: 'Osmanlı okçuluk literatüründe tek bir çapa noktası tavsiye edilir: kulak memesi.', source: 'Türk Atış Tekniğinde Çapa Noktaları' },
  { side: 'right', type: 'quote', text: 'Babürlüler gibi diğer Türk kültürlerinde ise göğüs hizasında çapa kullanılmıştır.', source: 'Türk Atış Tekniğinde Çapa Noktaları' },
]);
const r = db.prepare(`UPDATE articles SET content_md = ?, subtitle = ?, tldr = ?, meta_description = ?, margin_items_json = ?, updated_at = datetime('now')
  WHERE lang = 'tr' AND legacy_id = 2807`).run(METIN, OZET, OZET, META, KENAR);
console.log(r.changes ? 'Türkçe metin yazıldı.' : 'HATA: Yazı bulunamadı.');
console.log('Bitti.');
db.close();
