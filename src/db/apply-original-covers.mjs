// Kapak fotograflarini orijinal tirendaz.com ana sayfasindaki tanitim gorselleriyle esler.
// Calistirma (proje klasorunde): node src/db/apply-original-covers.mjs
// Once veritabaninin yedegi data/ klasorune alinir. Site acikken de calistirilabilir.
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');

// Anahtar: dil + eski WordPress yazi numarasi (legacy_id). Deger: orijinal sitedeki kapak gorseli.
const COVERS = {
  "tr2991": "https://live.staticflickr.com/65535/55619590335_48412e0b02.jpg",
  "tr2988": "https://live.staticflickr.com/65535/55591125826_e86a5c40c5.jpg",
  "tr2985": "https://live.staticflickr.com/65535/55582378700_d46e4b1781.jpg",
  "tr2982": "https://live.staticflickr.com/65535/55569714207_80db160115.jpg",
  "tr2979": "https://live.staticflickr.com/65535/55563354245_17821d2792.jpg",
  "tr2967": "https://live.staticflickr.com/65535/55399310986_80ba3a21af.jpg",
  "tr2961": "https://live.staticflickr.com/65535/55283964386_4301b9ee59.jpg",
  "tr2957": "https://img.youtube.com/vi/bZAyYkAmcWc/sddefault.jpg",
  "tr2955": "https://img.youtube.com/vi/CNE-E5QnvmE/sddefault.jpg",
  "tr2952": "https://img.youtube.com/vi/T4P_i6cRkgI/sddefault.jpg",
  "tr2950": "https://img.youtube.com/vi/Gik4zWUXwxU/sddefault.jpg",
  "tr2943": "https://live.staticflickr.com/65535/54348634610_287e509150_m.jpg",
  "tr2940": "https://live.staticflickr.com/65535/53936627805_158ccb818f_z.jpg",
  "tr2925": "https://live.staticflickr.com/65535/53903865115_d801dd510e_m.jpg",
  "tr2914": "https://live.staticflickr.com/65535/53897415533_457915aab8_z.jpg",
  "tr2911": "https://img.youtube.com/vi/8VPAYpIz0jM/sddefault.jpg",
  "tr2906": "https://img.youtube.com/vi/Rc9c1XQRaYQ/sddefault.jpg",
  "tr2899": "https://live.staticflickr.com/65535/52102655897_87c8fc4747.jpg",
  "tr2892": "https://img.youtube.com/vi/kYQc_gzrMhM/hqdefault.jpg",
  "tr2888": "https://live.staticflickr.com/65535/51886655686_fc5a0f3082.jpg",
  "tr2885": "https://live.staticflickr.com/65535/51817085422_94d3d0b8ff_w.jpg",
  "tr2882": "https://img.youtube.com/vi/2CDRbRF0kgA/hqdefault.jpg",
  "tr2877": "https://live.staticflickr.com/65535/51696642475_0e9291408f_m.jpg",
  "tr2872": "https://img.youtube.com/vi/46w0prv19Nw/hqdefault.jpg",
  "tr2870": "https://img.youtube.com/vi/aeAu2fwE5js/hqdefault.jpg",
  "tr2865": "https://live.staticflickr.com/65535/50898438983_b8c49792e1_m.jpg",
  "tr2862": "https://img.youtube.com/vi/ytKc5O8NcSo/hqdefault.jpg",
  "tr2856": "https://live.staticflickr.com/65535/50404317802_39ce4d1790.jpg",
  "tr2846": "https://live.staticflickr.com/65535/50065383837_1d4d19dccc.jpg",
  "tr2833": "https://live.staticflickr.com/65535/49878577652_d2c3b6c41d_n.jpg",
  "tr2828": "https://live.staticflickr.com/65535/49812647351_6fd1b2348b_n.jpg",
  "tr2821": "https://live.staticflickr.com/65535/49042160577_712420a003_w.jpg",
  "tr2817": "https://sergendemirtas.com/wp-content/uploads/2018/08/oguz-kagan-destani.jpg",
  "tr2811": "https://farm8.staticflickr.com/7905/46563038234_052979b0f9.jpg",
  "tr2807": "https://img.youtube.com/vi/rBHORZR4RcI/hqdefault.jpg",
  "tr2769": "https://farm2.staticflickr.com/1925/43716802520_63522a2a9f_z.jpg",
  "tr2759": "https://img.youtube.com/vi/EsJOpmWDNeU/maxresdefault.jpg",
  "tr2736": "https://farm5.staticflickr.com/4703/40427801322_ee2f294b7a_k.jpg",
  "tr2729": "https://farm5.staticflickr.com/4710/26600383118_8bb71c59dc_k.jpg",
  "tr2726": "https://farm5.staticflickr.com/4598/38490547795_8de0c59879_b.jpg",
  "tr2722": "https://farm5.staticflickr.com/4680/38490548215_2784f417fd_b.jpg",
  "tr2715": "https://farm5.staticflickr.com/4508/24261123428_10c8459757.jpg",
  "tr2701": "https://farm5.staticflickr.com/4396/36935999305_97a1c3a2a8_n.jpg",
  "tr2691": "https://farm5.staticflickr.com/4353/36764605862_3909f2a5c4_n.jpg",
  "tr2685": "https://farm5.staticflickr.com/4429/36107488703_2aa935cde3_n.jpg",
  "tr2672": "https://farm5.staticflickr.com/4366/36774829601_50eb7d622f_n.jpg",
  "tr2662": "https://c1.staticflickr.com/5/4269/34832537732_0801d95583_b.jpg",
  "tr2658": "https://c1.staticflickr.com/5/4248/34955569186_0afeaaccf0_m.jpg",
  "tr2654": "https://c1.staticflickr.com/5/4252/34149386444_6304e02d1f_m.jpg",
  "tr2650": "https://c1.staticflickr.com/5/4243/34954416026_402a1d82d6_m.jpg",
  "tr2639": "https://c1.staticflickr.com/5/4243/34150552844_b08eb7cf82_z.jpg",
  "tr2602": "https://c1.staticflickr.com/5/4189/34447733562_5cccf8820a_k.jpg",
  "tr2625": "https://c1.staticflickr.com/5/4155/34614542145_2c9ce62731_m.jpg",
  "tr2591": "https://c1.staticflickr.com/3/2850/33426266600_d0c7b40676_b.jpg",
  "tr2582": "https://c1.staticflickr.com/4/3778/12309847133_226e05d07e_n.jpg",
  "tr2524": "https://c2.staticflickr.com/1/734/32075134945_74c2cb5407_n.jpg",
  "tr2510": "http://img.youtube.com/vi/V65d-CML1f0/mqdefault.jpg",
  "tr2427": "https://c3.staticflickr.com/9/8167/28189031530_6d63ca5de2.jpg",
  "tr2374": "https://c3.staticflickr.com/8/7242/26833501354_1f6399c220_z.jpg",
  "tr2365": "https://c5.staticflickr.com/8/7518/27165952540_aa6f7ed1d4_z.jpg",
  "en798": "https://live.staticflickr.com/65535/55619590335_48412e0b02.jpg",
  "en790": "https://live.staticflickr.com/65535/55563354245_17821d2792.jpg",
  "en786": "https://img.youtube.com/vi/vEF7n-PkHlY/hqdefault.jpg",
  "en788": "https://img.youtube.com/vi/O6Xx6ItfKho/hqdefault.jpg",
  "en766": "https://live.staticflickr.com/65535/54627994630_564b15b10b_m.jpg",
  "en756": "https://live.staticflickr.com/65535/52665047852_e7603f83d7.jpg",
  "en753": "https://img.youtube.com/vi/2CDRbRF0kgA/hqdefault.jpg",
  "en749": "https://img.youtube.com/vi/FMtWojrHO3o/hqdefault.jpg",
  "en746": "https://img.youtube.com/vi/aeAu2fwE5js/hqdefault.jpg",
  "en744": "https://img.youtube.com/vi/aeAu2fwE5js/hqdefault.jpg",
  "en732": "https://live.staticflickr.com/65535/50762935742_cbed979822_w.jpg",
  "en727": "https://live.staticflickr.com/65535/50762883102_fe415f8fdf_w.jpg",
  "en735": "https://live.staticflickr.com/65535/50762139973_e0c07b8cba_w.jpg",
  "en725": "https://live.staticflickr.com/65535/50737383606_891dc45a57_m.jpg",
  "en722": "https://live.staticflickr.com/65535/50709921446_8fb31ab733.jpg",
  "en719": "https://img.youtube.com/vi/ytKc5O8NcSo/hqdefault.jpg",
  "en714": "https://img.youtube.com/vi/rBHORZR4RcI/hqdefault.jpg",
  "en709": "https://img.youtube.com/vi/fJrxjhDU_Ps/hqdefault.jpg",
  "en706": "https://img.youtube.com/vi/nKfXCJUkMZA/hqdefault.jpg",
  "en702": "https://img.youtube.com/vi/qJHmUbz4NZY/sddefault.jpg",
  "en694": "https://img.youtube.com/vi/EzNi-L4it_I/mqdefault.jpg",
  "en646": "https://img.youtube.com/vi/eD912MmpYNk/mqdefault.jpg",
  "en689": "https://i.ytimg.com/vi/8klyM7k54CY/mqdefault.jpg",
  "en683": "http://i.hizliresim.com/E8gY8q.jpg",
  "en672": "https://i.ytimg.com/vi/dTZkrmM5hx4/hqdefault.jpg",
  "en678": "https://farm2.staticflickr.com/1525/24726595236_df06fc6eab_z.jpg",
  "en653": "http://farm4.staticflickr.com/3724/11052735576_e66cde2bd2_m.jpg",
  "en636": "http://farm4.staticflickr.com/3763/9657529244_ca5b77f13b_m.jpg",
  "en620": "http://farm9.staticflickr.com/8366/8499146762_a9448608fc_m.jpg",
  "en614": "http://farm9.staticflickr.com/8517/8450710584_27e38fc936_o.jpg",
  "en606": "http://farm9.staticflickr.com/8215/8325920882_f2f89973f1_m.jpg",
  "en598": "http://farm9.staticflickr.com/8080/8264811280_8814d1b9ec_m.jpg",
  "en580": "http://farm9.staticflickr.com/8206/8255657288_23689bf980_n.jpg",
  "en569": "http://farm9.staticflickr.com/8024/7677384576_39c48fda74.jpg",
  "en509": "http://farm8.staticflickr.com/7112/6970731114_e8b6255348_o.jpg",
  "en185": "http://farm6.staticflickr.com/5201/5331083615_4693581ef6_o.jpg",
  "en497": "http://farm8.staticflickr.com/7170/6565034727_a5fe86100e_o.png",
  "en483": "http://farm3.static.flickr.com/2715/5783530710_10a9cbb3f4_m.jpg",
  "en456": "http://farm6.static.flickr.com/5224/5660228245_59e24daf48_o.jpg"
};

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const backup = path.resolve(path.dirname(DB_PATH), `yedek-kapaklar-${stamp}.sqlite`);
db.exec(`VACUUM INTO '${backup.replace(/'/g, "''")}'`);
console.log('Yedek alindi:', backup);

const find = db.prepare('SELECT id, title, cover_image FROM articles WHERE lang = ? AND legacy_id = ?');
const update = db.prepare("UPDATE articles SET cover_image = ?, updated_at = datetime('now') WHERE id = ?");

let changed = 0, same = 0, missing = 0;
db.exec('BEGIN');
try {
  for (const [key, url] of Object.entries(COVERS)) {
    const lang = key.slice(0, 2);
    const legacyId = Number(key.slice(2));
    const row = find.get(lang, legacyId);
    if (!row) { missing++; continue; }
    if (row.cover_image === url) { same++; continue; }
    update.run(url, row.id);
    changed++;
    console.log(`Guncellendi: [${lang}] ${row.title}`);
  }
  db.exec('COMMIT');
} catch (err) {
  db.exec('ROLLBACK');
  throw err;
}

console.log(`\nBitti. Degisen: ${changed}, zaten ayni: ${same}, bulunamayan: ${missing}`);
db.close();
