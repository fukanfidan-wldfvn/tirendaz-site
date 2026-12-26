// Yer tutucu (yeşil yaylı) kapağı olan içeriklere, grubun kendi Flickr arşivinden konuya en uygun fotoğrafı kapak yapar.
// Sadece kapağı boş olan içeriklere dokunur; elle kapak verilmiş bir içerik değişmez.
// Çalıştırma (proje klasöründe): node src/db/set-placeholder-covers.mjs
// Önce veritabanının yedeği data/ klasörüne alınır. Site açıkken de çalıştırılabilir.
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');

// Anahtar: dil/slug. Değer: kapak görseli.
const COVERS = {
  "tr/hakkimizda": "https://live.staticflickr.com/5003/5342509303_5e7911726a_z.jpg",
  "tr/iletisim": "https://live.staticflickr.com/7331/11186846595_268567a9ff_z.jpg",
  "tr/baglantilar": "https://live.staticflickr.com/5482/11314603074_18c3465f43_z.jpg",
  "tr/turk-geleneksel-okculugu-bolum-2": "https://live.staticflickr.com/6033/6240314561_8883ca8235_z.jpg",
  "tr/turk-ve-pers-atli-okculugu": "https://live.staticflickr.com/3285/3043739629_e216737656_z.jpg",
  "tr/giris": "https://live.staticflickr.com/3015/3044576776_b9be8ca4f8_z.jpg",
  "tr/turk-geleneksel-okculugu": "https://live.staticflickr.com/5126/5343115804_0e956679b7_z.jpg",
  "tr/turk-geleneksel-okculugunun-kisa-tarihi": "https://live.staticflickr.com/3052/3284431648_2e161c0a1b_z.jpg",
  "tr/balik-tutkali": "https://live.staticflickr.com/65535/52103933129_a9f720864f_z.jpg",
  "tr/videolar": "https://live.staticflickr.com/7281/8744913942_5f5c7dc16a_z.jpg",
  "tr/fotograf-albumleri": "https://live.staticflickr.com/5209/5330608329_b21390b106_z.jpg",
  "tr/haberler": "https://live.staticflickr.com/7317/10807923754_de81bd846d_z.jpg",
  "tr/makaleler": "https://live.staticflickr.com/6109/6240330355_24ee7be348_z.jpg",
  "tr/osmanli-okculugunda-egitim": "https://live.staticflickr.com/2426/5708263994_12c8359019_z.jpg",
  "tr/egitimin-esaslari": "https://live.staticflickr.com/3070/5707698317_d8cfca033b_z.jpg",
  "tr/geleneksel-okculugumuzun-yasayan-dilimize-etkileri": "https://live.staticflickr.com/5042/5342846064_bc453e4f92_z.jpg",
  "tr/bir-deniz-silahi-olarak-ok-ve-yay": "https://live.staticflickr.com/3805/10798188466_c6ef980746_z.jpg",
  "tr/bilgi": "https://live.staticflickr.com/5128/5331084217_6104ce51c9_z.jpg",
  "tr/atis-teknigi": "https://live.staticflickr.com/6180/6240326899_172f2636d5_z.jpg",
  "tr/yarismalar": "https://live.staticflickr.com/5157/14551512622_c6ba1796eb_z.jpg",
  "tr/atli-okculuk": "https://live.staticflickr.com/5087/5343240698_85a4ab2fa2_z.jpg",
  "tr/gosteri": "https://live.staticflickr.com/4248/34955569186_0afeaaccf0_z.jpg",
  "tr/sadabad-2009-basariyla-tamamlandi": "https://live.staticflickr.com/5045/5342405443_ea9ae87b9e_z.jpg",
  "tr/gokmen-eocha-2009-da": "https://live.staticflickr.com/3507/3283611595_e68a3a8b58_z.jpg",
  "tr/kompozit-yay-yapiminda-koyun-boynuzu": "https://live.staticflickr.com/5246/5331693730_4e203fd954_z.jpg",
  "tr/bir-muhendislik-dehasi-osmanli-kompozit-yayi": "https://live.staticflickr.com/5129/5331083709_b344ded23f_z.jpg",
  "tr/yayci-yusuf-bese-terekesinin-dusundurdukleri": "https://live.staticflickr.com/8615/15764306196_6da67265a3_z.jpg",
  "tr/osmanli-okculugunda-disiplinler": "https://live.staticflickr.com/5286/5343037934_1764f21cb6_z.jpg",
  "tr/hedef-okculugu": "https://live.staticflickr.com/5084/5342240441_bef9c3de85_z.jpg",
  "tr/osmanli-okculugunda-kullanilan-ekipman": "https://live.staticflickr.com/5086/5331083783_a31f2b58a1_z.jpg",
  "tr/fatih-genel-ziyareti-715": "https://live.staticflickr.com/5243/5331112566_332a11bb00_z.jpg",
  "tr/arsiv-2008": "https://live.staticflickr.com/5248/5331218646_891b8d5628_z.jpg",
  "tr/arsiv-2009": "https://live.staticflickr.com/5247/5342406889_8564b7066f_z.jpg",
  "tr/arsiv-2008-752": "https://live.staticflickr.com/5088/5343118456_e0ddd64557_z.jpg",
  "tr/arsiv-2009-754": "https://live.staticflickr.com/5241/5343015406_898b22462d_z.jpg",
  "tr/ii-unsal-yucel-ok-kosusu-771": "https://live.staticflickr.com/6158/6194741819_9d3ed049e9_z.jpg",
  "tr/sadabad-2010": "https://live.staticflickr.com/5167/5342468581_62a3af3e7f_z.jpg",
  "tr/kazdaglarinda-okculuk-soleni": "https://live.staticflickr.com/4148/5000289815_c0a33c612a_z.jpg",
  "tr/avcilik": "https://live.staticflickr.com/8615/16568687568_ab68e948a2_z.jpg",
  "tr/i-kazdaglari-geleneksel-okculuk-soleni": "https://live.staticflickr.com/4104/5000892138_e56d32943a_z.jpg",
  "tr/tirendaz-grubunda-geleneksel-okculuk-egitimi": "https://live.staticflickr.com/8119/8690006448_bc011e81b8_z.jpg",
  "tr/telhis-i-resailur-rumat": "https://live.staticflickr.com/8615/15764306196_6da67265a3_z.jpg",
  "tr/arsiv-2009-873": "https://live.staticflickr.com/5168/5343371902_cafca2d18a_z.jpg",
  "tr/telhis-satisa-cikti": "https://live.staticflickr.com/8615/15764306196_6da67265a3_z.jpg",
  "tr/arsiv-2010": "https://live.staticflickr.com/4111/5000289765_7a64cde536_z.jpg",
  "tr/arsiv-2010-1004": "https://live.staticflickr.com/5201/5342841502_a133daaefb_z.jpg",
  "tr/egri-kilic-kininda-paslanmamalidir": "https://live.staticflickr.com/6035/6305700760_b324051778_z.jpg",
  "tr/sadabad-2011-tamamlandi": "https://live.staticflickr.com/5221/5766361916_e86401aeb9_z.jpg",
  "tr/hatvanda-puta-kosusu": "https://live.staticflickr.com/6080/6077663956_fd989e2274_z.jpg",
  "tr/okmeydani-gezisi-10-eylul-2011-1205": "https://live.staticflickr.com/6159/6184727724_76f94323b5_z.jpg",
  "tr/arsiv-2010-1215": "https://live.staticflickr.com/4105/5000289609_32abe92c1e_z.jpg",
  "tr/kitap-at-ustunde-selcuklular": "https://live.staticflickr.com/3646/3283610395_65c1c69c1e_z.jpg",
  "tr/kitap-osmanlida-gunluk-yasam-nesneleri": "https://live.staticflickr.com/7033/6488610293_7a875cc227_z.jpg",
  "tr/harp-akademileri-nde-askeri-tarih-calistayi": "https://live.staticflickr.com/8445/7939846774_b227bd1fce_z.jpg",
  "tr/karamanoglu-mehmetbey-universitesi-nde-okculuk-semineri": "https://live.staticflickr.com/7034/6543073779_3bcfb2919a_z.jpg",
  "tr/bugun-gazetesinde-selcuklular": "https://live.staticflickr.com/5122/5342231583_8633ba82c2_z.jpg",
  "tr/arsiv-2011": "https://live.staticflickr.com/6144/6194697503_1df1b83d87_z.jpg",
  "tr/arsiv-2011-1425": "https://live.staticflickr.com/6118/6240848712_b43a450be4_z.jpg",
  "tr/arsiv-2011-1434": "https://live.staticflickr.com/3155/5766363812_1923584491_z.jpg",
  "tr/diger": "https://live.staticflickr.com/5082/5342630991_39c48470d1_z.jpg",
  "tr/medyada-biz": "https://live.staticflickr.com/5041/5342587603_27fe494f1a_z.jpg",
  "tr/kurtkoy-de-yarisma-22-nisan-2012": "https://live.staticflickr.com/7209/7110338739_5588f3edef_z.jpg",
  "tr/arkeoloji-muzesi-21-nisan-2012": "https://live.staticflickr.com/7137/7110862059_1b1db79ab5_z.jpg",
  "tr/arsiv-2012": "https://live.staticflickr.com/8433/7535704710_149bc5a935_z.jpg",
  "tr/arsiv-2012-1657": "https://live.staticflickr.com/5460/6964263172_21da4fc1bd_z.jpg",
  "tr/arsiv-2012-1876": "https://live.staticflickr.com/5160/7095693753_4918af339a_z.jpg",
  "tr/sunus": "https://live.staticflickr.com/8105/8499507373_ea4171280d_z.jpg",
  "tr/taunton-nisan-2014": "https://live.staticflickr.com/5342/7116805591_909692a1a3_z.jpg",
  "tr/arsiv-2013": "https://live.staticflickr.com/7285/8744914008_5ba899f172_z.jpg",
  "tr/inonu-menzil-kosusu-ve-yer-okculugu-musabakalari-nisan-2014": "https://live.staticflickr.com/5606/15601605129_ef4a3043d6_z.jpg",
  "tr/ruz-i-hizir-2014": "https://live.staticflickr.com/7514/27408722936_a6b7eb5cb0_z.jpg",
  "en/about": "https://live.staticflickr.com/5003/5342509303_5e7911726a_z.jpg",
  "en/links": "https://live.staticflickr.com/5482/11314603074_18c3465f43_z.jpg",
  "en/contact": "https://live.staticflickr.com/7331/11186846595_268567a9ff_z.jpg",
  "en/turkish-and-persian-mounted-archery": "https://live.staticflickr.com/3285/3043739629_e216737656_z.jpg",
  "en/entry": "https://live.staticflickr.com/3052/3284431648_2e161c0a1b_z.jpg",
  "en/videos": "https://live.staticflickr.com/7281/8744913942_5f5c7dc16a_z.jpg",
  "en/news": "https://live.staticflickr.com/7317/10807923754_de81bd846d_z.jpg",
  "en/articles": "https://live.staticflickr.com/6109/6240330355_24ee7be348_z.jpg",
  "en/galleries": "https://live.staticflickr.com/5209/5330608329_b21390b106_z.jpg",
  "en/technique": "https://live.staticflickr.com/6180/6240326899_172f2636d5_z.jpg",
  "en/competitions": "https://live.staticflickr.com/5157/14551512622_c6ba1796eb_z.jpg",
  "en/knowledge": "https://live.staticflickr.com/5128/5331084217_6104ce51c9_z.jpg",
  "en/mounted-archery": "https://live.staticflickr.com/5087/5343240698_85a4ab2fa2_z.jpg",
  "en/displays": "https://live.staticflickr.com/4248/34955569186_0afeaaccf0_z.jpg",
  "en/the-inheritance-of-a-turkish-bowyer": "https://live.staticflickr.com/8615/15764306196_6da67265a3_z.jpg",
  "en/sheep-horn-as-a-material-in-composite-bow-making": "https://live.staticflickr.com/5246/5331693730_4e203fd954_z.jpg",
  "en/shooting-at-the-ida-mountains": "https://live.staticflickr.com/4104/5000892138_e56d32943a_z.jpg",
  "en/hunting": "https://live.staticflickr.com/8615/16568687568_ab68e948a2_z.jpg",
  "en/archive-2008": "https://live.staticflickr.com/5088/5343118456_e0ddd64557_z.jpg",
  "en/archive-2009": "https://live.staticflickr.com/5241/5343015406_898b22462d_z.jpg",
  "en/review": "https://live.staticflickr.com/8167/28189031530_6d63ca5de2_z.jpg",
  "tr/tirendaz-okculari-macaristandaydi": "https://live.staticflickr.com/5027/5660760760_0b7a77b246_z.jpg",
  "en/a-visitor-from-france": "https://farm6.static.flickr.com/5047/5342400177_072ceb1d04.jpg",
  "en/unsal-yucel-traditional-archery-competition-i": "https://farm6.static.flickr.com/5167/5343359346_8e772e34a7.jpg",
  "en/wtaf-ii-september-2008-event-report": "https://farm6.static.flickr.com/5003/5343492942_b4278b20a1.jpg"
};

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const backup = path.resolve(path.dirname(DB_PATH), `yedek-kapak2-${stamp}.sqlite`);
db.exec(`VACUUM INTO '${backup.replace(/'/g, "''")}'`);
console.log('Yedek alındı:', backup);

const find = db.prepare('SELECT id, title, cover_image FROM articles WHERE lang = ? AND slug = ?');
const update = db.prepare("UPDATE articles SET cover_image = ?, updated_at = datetime('now') WHERE id = ?");

let changed = 0, skipped = 0, missing = 0;
db.exec('BEGIN');
try {
  for (const [key, url] of Object.entries(COVERS)) {
    const [lang, slug] = key.split('/');
    const row = find.get(lang, slug);
    if (!row) { missing++; continue; }
    if (row.cover_image) { skipped++; continue; }
    update.run(url, row.id);
    changed++;
    console.log(`Kapak verildi: [${lang}] ${row.title}`);
  }
  db.exec('COMMIT');
} catch (err) {
  db.exec('ROLLBACK');
  throw err;
}

console.log(`\nBitti. Kapak verilen: ${changed}, zaten kapağı olan: ${skipped}, bulunamayan: ${missing}`);
db.close();
