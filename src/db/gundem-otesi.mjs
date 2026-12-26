// "Pelin Çift'le Gündem Ötesi" (TR 2650): açılmayan TRT videosu yerine programın kendi YouTube kaydını (108. Bölüm) koyar.
// Önce yedek alır; tekrar çalıştırmak zararsızdır.
// Çalıştırma (proje klasöründe): node src/db/gundem-otesi.mjs
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
db.exec(`VACUUM INTO '${path.resolve(path.dirname(DB_PATH), `yedek-gundem-${stamp}.sqlite`).replace(/'/g, "''")}'`);
console.log('Yedek alındı.');
const YENI = '[Videoyu İzle](https://www.youtube.com/embed/QToiIEdoUbI)';
const a = db.prepare("SELECT id, content_md m FROM articles WHERE lang = 'tr' AND legacy_id = 2650").get();
if (!a) console.log('HATA: Yazı bulunamadı.');
else if (a.m.includes('QToiIEdoUbI')) console.log('Video zaten güncel.');
else {
  const temiz = a.m.replace(/\[[^\]]*\]\([^)]*trtvod\.com[^)]*\)|https?:\/\/\S*trtvod\.com\S*/g, '').trim();
  db.prepare("UPDATE articles SET content_md = ?, updated_at = datetime('now') WHERE id = ?").run(`${temiz}\n\n${YENI}\n`, a.id);
  console.log('Video eklendi.');
}
console.log('Bitti.');
db.close();
