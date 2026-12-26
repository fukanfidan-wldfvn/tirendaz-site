// Sitenin tamamını (kod, yazılar, fotoğraflar) GitHub deposuna yükler. Depo herkese açık olabilir; gizli bilgi içermez.
// Çalıştırma (proje klasöründe): node github-yukle.mjs https://github.com/KULLANICI/DEPO
// - Yazılar kurulum/tirendaz.sqlite olarak gider: canlı veritabanının kopyasıdır, içinden yönetici hesapları, oturumlar, ziyaret kayıtları, taslaklar ve çöp kutusu silinir.
// - Fotoğraflar parça parça yüklenir. Bağlantı koparsa aynı komut kaldığı yerden devam eder.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

process.removeAllListeners('warning');
process.on('warning', () => {});
const { DatabaseSync } = await import('node:sqlite');
process.chdir(path.dirname(fileURLToPath(import.meta.url)));

const REMOTE = 'yayin';
const stop = (m) => { console.log(`\n${m}`); process.exit(1); };
const git = (args, show = false) => {
  const r = spawnSync('git', args, { encoding: 'utf8', stdio: show ? 'inherit' : 'pipe', maxBuffer: 1 << 28 });
  return { ok: r.status === 0, out: String(r.stdout || '').trim(), err: String(r.stderr || '').trim() };
};

const TEST = process.env.YUKLE_TEST === '1';
const url = (process.argv[2] || '').trim().replace(/\/$/, '');
const m = url.match(/^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?$/);
if (!m && !TEST) stop('Depo adresi eksik ya da hatalı. Örnek:\n  node github-yukle.mjs https://github.com/kullanici-adin/tirendaz-site');
if (!git(['--version']).ok) stop('Git programı bulunamadı. Kurmak için:  winget install --id Git.Git   sonra PowerShell\'i kapatıp açın.');
if (git(['rev-parse', '--abbrev-ref', 'HEAD']).out !== 'main') stop('Klasör "main" dalında değil. Hiçbir şey yüklenmedi.');

// 2. Git'te isim ve e-posta
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
for (const [key, ask] of [['user.name', 'Adınız (GitHub kaydında görünür): '], ['user.email', 'GitHub e-postanız: ']]) {
  if (!git(['config', key]).out) {
    const v = (await rl.question(ask)).trim();
    if (!v) stop('Boş bırakılamaz. Hiçbir şey yüklenmedi.');
    git(['config', key, v]);
  }
}
rl.close();
if (git(['remote', 'get-url', REMOTE]).ok) git(['remote', 'set-url', REMOTE, url]); else git(['remote', 'add', REMOTE, url]);
git(['config', 'http.postBuffer', '524288000']);
git(['config', 'core.safecrlf', 'false']);

// GitHub sayfasında elle değiştirilmiş README varsa bilgisayardaki hali geçerli sayılır; başka dosya değişmişse durur.
if (git(['fetch', '-q', REMOTE, 'main']).ok) {
  const base = git(['merge-base', 'HEAD', 'FETCH_HEAD']).out;
  if (base && base !== git(['rev-parse', 'FETCH_HEAD']).out) {
    const other = git(['diff', '--name-only', '--no-renames', '-z', base, 'FETCH_HEAD']).out.split('\0').filter((f) => f && !/^(README|BEN[İI] ?OKU)\.md$/iu.test(f));
    if (other.length) stop(`GitHub'da şu dosyalar elle değiştirilmiş:\n${other.slice(0, 20).join('\n')}\nHiçbir şey yüklenmedi. Ekran görüntüsünü Claude'a gönderin.`);
    if (!git(['merge', '-q', '-s', 'ours', '--no-edit', 'FETCH_HEAD']).ok) stop('GitHub\'daki değişiklik birleştirilemedi. Ekran görüntüsünü Claude\'a gönderin.');
    console.log('GitHub\'da değişen tanıtım yazısı (README) eski haline getiriliyor.');
  }
}

// 3. Yazılar: yönetici bilgisi olmayan veritabanı kopyası
const SRC = path.join('data', 'tirendaz.sqlite');
const COPY = path.join('kurulum', 'tirendaz.sqlite');
if (!fs.existsSync(SRC)) stop('data\\tirendaz.sqlite bulunamadı. Hiçbir şey yüklenmedi.');
const time = (f) => (fs.existsSync(f) ? fs.statSync(f).mtimeMs : 0);
if (time(COPY) < Math.max(time(SRC), time(`${SRC}-wal`))) {
  console.log('Yazıların kopyası hazırlanıyor…');
  fs.mkdirSync('kurulum', { recursive: true });
  const tmp = `${COPY}.gecici`;
  fs.rmSync(tmp, { force: true });
  const src = new DatabaseSync(SRC);
  src.exec('PRAGMA busy_timeout = 20000;');
  src.exec(`VACUUM INTO '${tmp.replace(/\\/g, '/')}'`);
  src.close();
  const db = new DatabaseSync(tmp);
  db.exec('PRAGMA journal_mode = DELETE; PRAGMA secure_delete = ON;');
  const has = new Set(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((t) => t.name));
  for (const t of ['password_reset_tokens', 'admin_sessions', 'admin_users', 'page_views', 'pdf_downloads', 'search_logs', 'audit_logs']) if (has.has(t)) db.exec(`DELETE FROM ${t}`);
  if (has.has('article_revisions')) db.exec('DELETE FROM article_revisions');
  db.exec("DELETE FROM articles WHERE status <> 'published'");
  db.exec('VACUUM');
  const n = db.prepare("SELECT count(*) n FROM articles WHERE status = 'published'").get().n;
  const admins = db.prepare('SELECT count(*) n FROM admin_users').get().n;
  const sound = db.prepare('PRAGMA integrity_check').get().integrity_check === 'ok';
  db.close();
  if (admins || !sound || !n) stop('Veritabanı kopyası doğrulanamadı. Hiçbir şey yüklenmedi.');
  fs.renameSync(tmp, COPY);
  console.log(`  ${n} yazı hazır (yönetici hesabı içermiyor).`);
}

// Hiçbir yazıda ya da yazarda kullanılmayan panel yüklemeleri (deneme fotoğrafları) gitmez; bilgisayarda durur.
{
  const db = new DatabaseSync(COPY, { readOnly: true });
  const used = JSON.stringify([db.prepare('SELECT content_md, margin_items_json, cover_image FROM articles').all(), db.prepare('SELECT avatar_url, bio_tr, bio_en FROM authors').all()]);
  db.close();
  const spare = fs.readdirSync(path.join('public', 'uploads'), { withFileTypes: true }).filter((f) => f.isFile() && !used.includes(f.name)).map((f) => `/public/uploads/${f.name}`);
  const file = path.join('.git', 'info', 'exclude');
  const old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('# tirendaz-kullanilmayan')[0] : '';
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // Eski notlar, yapım araçları ve bir kez çalıştırılmış veritabanı betikleri depoda durmaz; bilgisayardan silinmez.
  const LOCAL = ['/GUVENLIK_RAPORU.md', '/KALAN_ADIMLAR.md', '/.agents/', '/skills-lock.json', '/public/audit-urls.json', '/src/components/ContactDesign.astro', '/src/components/BowAnatomyInteractive.astro', '/src/db/original-media.json', '/src/db/*.mjs', '!/src/db/yonetici-ekle.mjs'];
  fs.writeFileSync(file, `${old}# tirendaz-kullanilmayan\n${LOCAL.join('\n')}\n${spare.join('\n')}\n`);
  const tracked = git(['ls-files', '-z', '-ci', `--exclude-from=${file.replace(/\\/g, '/')}`]).out.split('\0').filter((f) => f && !f.startsWith('public/uploads/'));
  if (tracked.length) {
    git(['rm', '-r', '-q', '--cached', '--', ...tracked]);
    console.log(`  Eski ve gereksiz ${tracked.length} dosya GitHub'dan kaldırılacak (bilgisayarda kalır).`);
  }
  if (spare.length) console.log(`  Kullanılmayan ${spare.length} deneme dosyası yüklenmeyecek.`);
}

// 4. Gizli dosyalar gitmesin
const guard = () => {
  const bad = git(['ls-files', '--cached', '--', '.env', '.env.local', '.env.production', 'data']).out;
  if (bad) { git(['reset', '-q']); stop(`Gizli kalması gereken dosyalar listeye girmiş:\n${bad}\nYükleme durduruldu.`); }
  const secret = (fs.existsSync('.env') ? fs.readFileSync('.env', 'utf8') : '').match(/^SESSION_SECRET=["']?([^"'\r\n]{16,})/m)?.[1];
  if (secret && git(['grep', '--cached', '-q', '-F', '-e', secret]).ok) { git(['reset', '-q']); stop('Gizli anahtar bir dosyanın içinde bulundu. Yükleme durduruldu.'); }
};
const push = () => {
  for (let i = 1; i <= 4; i++) {
    if (git(['push', REMOTE, 'main'], true).ok) return;
    if (i < 4) { console.log(`Bağlantı koptu, yeniden deneniyor (${i}/3)…`); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, i * 4000); }
  }
  stop('Yükleme tamamlanamadı. "Repository not found" yazıyorsa depo açılmamıştır: https://github.com/new?name=tirendaz-site\nBaşka bir şey yazıyorsa yukarıdaki son satırların ekran görüntüsünü Claude\'a gönderin.\nBağlantı sorunuysa aynı komutu tekrar çalıştırmak yeterli, kaldığı yerden sürer.');
};
const step = (label, message, pathspec) => {
  if (!git(['add', '-A', '--', ...pathspec]).ok) return;
  guard();
  if (git(['diff', '--cached', '--quiet']).ok) return;
  if (!git(['commit', '-q', '-m', message]).ok) stop('Kayıt oluşturulamadı. Hiçbir dosyanız silinmedi; ekran görüntüsünü Claude\'a gönderin.');
  console.log(`\n${label}`);
  push();
};

console.log('\nİlk seferde GitHub giriş penceresi açılabilir; oradan giriş yapın.');
push(); // önceki kayıtlar ve yarım kalan yükleme
step('Kod ve yazılar yükleniyor…', 'Site: kod, tasarım ve yazılar', ['.', ':(exclude)public/uploads']);
const parts = '0123456789abcdef'.split('');
parts.forEach((c, i) => step(`Fotoğraflar yükleniyor: ${i + 1}/${parts.length + 1}…`, `Fotoğraflar ${i + 1}`, [`:(glob)public/uploads/flickr/${c}*`]));
step(`Fotoğraflar yükleniyor: ${parts.length + 1}/${parts.length + 1}…`, 'Fotoğraflar: kalanlar', ['.']);

// 5. Kontrol
const head = git(['rev-parse', 'HEAD']).out;
const there = git(['ls-remote', REMOTE, 'refs/heads/main']).out.split(/\s/)[0];
if (git(['status', '--porcelain']).out || head !== there) stop('Yükleme eksik görünüyor. Aynı komutu bir kez daha çalıştırın.');
const photos = git(['ls-files', '--', 'public/uploads']).out.split('\n').filter(Boolean).length;
console.log(`\nBİTTİ. Kod, yazılar ve ${photos} fotoğraf GitHub'da: ${url}`);
