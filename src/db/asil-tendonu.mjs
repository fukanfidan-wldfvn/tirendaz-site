// "Hayvan Paçasından Aşil Tendonu Çıkartma" (TR 2882) ve İngilizcesi (EN 753):
// yeni kapak fotoğrafı, yazı üstte - video altta. Türkçesi genişletildi: tutkal makalesinden (TR 2899) uyarlanan
// bilgiler, fotoğraflar, kaynakça ve "Makale ve Video" türü eklendi.
// Önce yedek alır; tekrar çalıştırmak zararsızdır.
// Çalıştırma (proje klasöründe): node src/db/asil-tendonu.mjs
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
db.exec(`VACUUM INTO '${path.resolve(path.dirname(DB_PATH), `yedek-tendon-${stamp}.sqlite`).replace(/'/g, "''")}'`);
console.log('Yedek alındı.');

const KAPAK = '/images/kapaklar/asil-tendonu.jpg';
const VIDEO = /\[[^\]]*\]\(https:\/\/www\.youtube\.com\/embed\/2CDRbRF0kgA\)/;
for (const [lang, legacy] of [['en', 753]]) {
  const a = db.prepare('SELECT id, title, content_md FROM articles WHERE lang = ? AND legacy_id = ?').get(lang, legacy);
  const video = a && a.content_md.match(VIDEO);
  if (!video) { console.log('ATLANDI (yazı ya da video bulunamadı):', lang, legacy); continue; }
  const text = a.content_md.replace(VIDEO, '').trim();
  const son = text.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/).slice(-2);
  const ozet = son.join(' ');
  const s = son[1];
  const meta = s.length > 158 ? s.slice(0, s.lastIndexOf(' ', 156)).replace(/[,;:]$/, '') + '…' : s;
  db.prepare(`UPDATE articles SET content_md = ?, tldr = ?, subtitle = ?, meta_description = ?, cover_image = ?, updated_at = datetime('now') WHERE id = ?`)
    .run(`${text}\n\n${video[0]}`, ozet, ozet, meta, KAPAK, a.id);
  console.log('Güncellendi:', a.title);
}
// ---- Türkçe yazı ----
const F = 'https://live.staticflickr.com/65535/';
const TUTKAL = '/tr/makaleler/kollajen-yapili-hayvansal-tutkallar-cercevesinde-sinir-cega-tendon-tutkalinin-yapimi-';
const OZET = 'Bu eksiklik yayın dış yüzeyinde çok daha esnek ve dayanıklı olan sinir (tendon) kullanılarak ikame edilmiştir. İşte bu yazıda ve videoda bir dana bacağının (dizden toynağa kadar olan paça kısmı) tendonlarının nasıl ve nereden çıkarılması gerektiğini görecek ve tendonun, hayvan bacağı içerisindeki çalışma prensibiyle ilgili fikir edinmiş olacağız.';
const METIN = `Yay belli bir enerjinin biriktirilmesi ve oka aktarılması prensipleriyle çalışır. Prensip olarak, bükülmeye maruz kalan bir materyalin dış yüzü uzamaya, iç yüzü ise sıkışmaya çalışır. Basit ahşap yaylarda bu güçlere mukavemet, kullanılan ağacın özellikleriyle sınırlıdır. Osmanlı yayı gibi kompozit yaylarda, ahşabın sınırlı kabiliyetleri başka materyaller kullanılarak çok daha fazla geliştirilme imkânı bulmuştur.

Yayın dış yüzeyi yeteri kadar uzayamazsa ağacın kendi içindeki bağ kopacağından yay kırılır. ${OZET}

## Sinirin Bacaktan Alınması

Dizden kesilmiş ve “paça” denilen bacağı kasaplardan temin edebilirsiniz. Siniri bacaktan ayırmak aslında çok meşakkatli bir iş değildir; ancak eliniz alışık değilse ilk denemelerde zorlanabilirsiniz. Birkaç paçadan sonra bu süre 3-4 dakikaya kadar iner. İşe, ucu sivri bir bıçakla bacağın derisini yüzerek başlanır; ardından deri ve bağ dokusu arka taraftan kesilir.[1]

![Şekil 1: Paçanın derisinin yüzülmesi](${F}52104190095_b25807f9cb_w.jpg)

![Şekil 2: Derinin bağ dokusundan ayrılması](${F}52103932729_fa268b3602_w.jpg)

## Bir Paçadan Kaç Sinir Çıkar?

Derisi yüzülen paçada arkada bir, önde bir, ön yanlarda da birer tane olmak üzere toplam dört sinir bulunur. Bunlara ek olarak, arka siniri bir kılıf gibi saran bir tendon parçası daha vardır. Yani bacağın arka tarafından iki (tendon ve kılıfı), ön tarafından ise üç parça çıkar (Şekil 3).

![Şekil 3: Bir paçadan çıkan sinirler. Soldan sağa: ön yan, ön, ön yan, arka kılıf ve arka sinir](${F}52102655727_08ac157994_w.jpg)

Hem ön hem de arka ayağın sinirleri işe yarar; yalnız arka ayaklarınki daha kalındır. Kısa parçaları da atmayın: Bunlar hem yayda hem de tutkal yapımında kullanılabildiği için uzun kısa demeden hepsini toplamak gerekir. Osmanlı yay ustalarının da yalnızca bacak tendonu kullandığını hatırlatalım.

## Yağ ve Zardan Temizleme

Çıkarılan tendonlar birbirinden ayrılır, üzerlerini kaplayan doku yağdan ve zardan mümkün olduğunca arındırılır. Bunun için sinirleri sabunlu suda durulayabilir ya da 30 dakika kadar asetonda bekletebilirsiniz (Şekil 4). Aseton çok kolay alev alır; bu işlemi açık havada veya iyi havalandırılan bir yerde, ateşten uzakta ve eldivenle yapın.

![Şekil 4: Kuruyan sinirlerin asetona batırılması](${F}52103932674_58ee5aa71a.jpg)

Osmanlı ustalarının bu iş için aseton kullandığına dair bir kaynağa rastlanmaz. Nitekim aseton ilk kez 17. yüzyılın başlarında, Andreas Libavius tarafından kurşun asetatın damıtılmasıyla elde edilmiştir. Ustaların inek yerine öküz sinirini tercih etmesi de bununla ilgili olmalıdır; zira öküzün tendonları ineğinkine göre hem daha az yağlı hem de daha kuvvetlidir.[1]

## Kurutma

Temizlenen tendonlar, ipten yapılmış ataşlarla serin ve havadar bir yerde ipe asılır ve yaklaşık 10-14 günde kurur (Şekil 5). Bu süre, ortamın nemine göre uzayıp kısalabilir. Kuruyan sinir kehribar rengini alır ve saydamlaşır (Şekil 6).

![Şekil 5: Kuruması için ipe asılmış sinirler](${F}52103681196_9a3e96b3e0_n.jpg)

![Şekil 6: Kurumuş sinir](${F}52102655897_87c8fc4747_n.jpg)

Kuruduktan sonra bile tendonun uç kısımlarında bir miktar yağ kalabilir. Bu kısımları bıçakla kesip atmak mümkündür, fakat sinirin boyu kısalır. Boydan kaybetmek istemiyorsanız sinirleri yine 30 dakika kadar asetonda bekletmek daha iyi bir yoldur. Dövülmüş sinirleri asetonda bekletmek, sonraki didikleme işini de kolaylaştırır.

## Videolu Anlatım

[Videoyu İzle](https://www.youtube.com/embed/2CDRbRF0kgA)

## Kaynakça

[1] Fidan, F. (2022). *Kollajen Yapılı Hayvansal Tutkallar Çerçevesinde Sinir (Çega-Tendon) Tutkalının Yapımı ve Teknik Özellikleri*. Tirendâz. [Makaleyi okuyun](${TUTKAL})
`;
const ESKI = 'Hayvan Paçasından Aşil Tendonu Çıkartma';
const YENI = 'Dana Paçasından Sinir (Aşil Tendonu) Çıkarma İşlemi'; // sayfa adresi aynı kalır
const META = 'Yay yapımında kullanılan sinir (aşil tendonu) dana paçasından nasıl çıkarılır, temizlenir ve kurutulur? Fotoğraflı ve videolu anlatım.';
const r = db.prepare(`UPDATE articles SET title = ?, meta_title = ?, content_md = ?, tldr = ?, subtitle = ?, meta_description = ?, cover_image = ?,
    category = 'Makale ve Video', tags_json = '["makaleler","videolar"]', reading_time_min = 4,
    margin_items_json = replace(replace(margin_items_json, ?, ?), '"source":"Videolar"', ?), updated_at = datetime('now')
  WHERE lang = 'tr' AND legacy_id = 2882`)
  .run(YENI, YENI + ' | Tirendâz', METIN, OZET, OZET, META, KAPAK, ESKI, YENI, '"source":"' + YENI + '"');
console.log(r.changes ? 'Güncellendi: ' + YENI : 'HATA: Türkçe yazı bulunamadı.');
console.log('Bitti.');
db.close();
