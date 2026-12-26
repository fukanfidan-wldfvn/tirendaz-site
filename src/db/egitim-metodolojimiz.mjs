// "Eğitim Metodolojimiz" (TR 2093): İngilizce kalmış metni Türkçeye çevirir. Video ve fotoğraf aynen kalır.
// İngilizce sürüm (EN 653) ayrı durur. Önce yedek alır; tekrar çalıştırmak zararsızdır.
// Çalıştırma (proje klasöründe): node src/db/egitim-metodolojimiz.mjs
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
db.exec(`VACUUM INTO '${path.resolve(path.dirname(DB_PATH), `yedek-metodoloji-${stamp}.sqlite`).replace(/'/g, "''")}'`);
console.log('Yedek alındı.');
const C1 = 'Osmanlı okçuluk risalelerinde anlatılan otantik eğitim yöntemini, küçük değişikliklerle uyguluyoruz.';
const C2 = 'Memlûk risalelerinden derlediğimiz, Türk ve Orta Doğu okçuluğunun askerî kullanımına dair bilgiler de eğitim yöntemimizde yer alıyor.';
const OZET = `${C1} ${C2}`;
const a = db.prepare("SELECT id, content_md m FROM articles WHERE lang = 'tr' AND legacy_id = 2093").get();
if (!a) console.log('HATA: Yazı bulunamadı.');
else if (!a.m.startsWith('We follow')) console.log('Metin zaten Türkçe.');
else {
  const kalan = a.m.slice(a.m.indexOf('\n')).trim(); // video + fotoğraf
  const kenar = JSON.stringify([C1, C2].map((text, i) => ({ side: i ? 'right' : 'left', type: 'quote', text, source: 'Eğitim Metodolojimiz' })));
  db.prepare("UPDATE articles SET content_md = ?, subtitle = ?, tldr = ?, meta_description = ?, margin_items_json = ?, updated_at = datetime('now') WHERE id = ?")
    .run(`${OZET} Bu videoda, grubumuzda eğitim ve idmanların nasıl yapıldığını kısaca anlatıyoruz.\n\n${kalan}`, OZET, OZET,
      'Tirendâz’da okçuluk eğitimi: Osmanlı ve Memlûk risalelerine dayanan eğitim yöntemimizi videoyla kısaca anlatıyoruz.', kenar, a.id);
  console.log('Türkçe metin yazıldı.');
}
console.log('Bitti.');
db.close();
