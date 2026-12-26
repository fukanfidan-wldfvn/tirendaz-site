// Siteyi bu bilgisayardan geçici bir linkle birkaç kişiye göstermek için.
// - Sitenin yayın sürümünü hazırlar ve veritabanının bir KOPYASIYLA çalıştırır (asıl veritabanına dokunulmaz).
// - Kopyada yönetici hesapları silinir, yönetim paneli de bu linkten kapalıdır.
// - Ücretsiz Cloudflare "Quick Tunnel" ile https://….trycloudflare.com adresi alır.
// Çalıştırma (proje klasöründe): node test-linki.mjs      Durdurma: Ctrl + C (link de kapanır)
// Yalnızca bilgisayarda denemek için (link açmadan): node test-linki.mjs --yerel
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

process.removeAllListeners('warning');
process.on('warning', () => {});
const { DatabaseSync } = await import('node:sqlite');

const ROOT = path.dirname(fileURLToPath(import.meta.url));
process.chdir(ROOT);
const LOCAL = process.argv.includes('--yerel');
const SITE_PORT = 4480;
const DOOR_PORT = 4481;
const children = [];
let closing = false;

function stop(message, code = 1) {
  if (closing) return;
  closing = true;
  if (message) console.log(`\n${message}`);
  for (const c of children) { try { c.kill(); } catch { /* zaten kapalı */ } }
  setTimeout(() => process.exit(code), 300);
}
process.on('SIGINT', () => stop('Link kapatıldı. Artık kimse siteye bu adresten giremez.', 0));
process.on('SIGTERM', () => stop('', 0));
process.on('exit', () => { for (const c of children) { try { c.kill(); } catch { /* */ } } });

// 1. Cloudflare programı kurulu mu?
function findTunnel() {
  const places = [
    [process.env['ProgramFiles(x86)'], 'cloudflared', 'cloudflared.exe'],
    [process.env.ProgramFiles, 'cloudflared', 'cloudflared.exe'],
    [process.env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Links', 'cloudflared.exe'],
  ].filter((p) => p[0]).map((p) => path.join(...p));
  const hit = places.find((p) => fs.existsSync(p));
  if (hit) return hit;
  return spawnSync('cloudflared', ['--version'], { stdio: 'ignore' }).status === 0 ? 'cloudflared' : '';
}
const tunnel = LOCAL ? '' : findTunnel();
if (!LOCAL && !tunnel) {
  console.log('Cloudflare programı kurulu değil. Önce şunu çalıştırın, sonra bu komutu tekrarlayın:\n\n  winget install --id Cloudflare.cloudflared\n');
  process.exit(1);
}

// 2. Veritabanının kopyası (yönetici hesapları ve taslaklar olmadan)
console.log('1/3  Veritabanının kopyası alınıyor…');
const source = path.join(ROOT, 'data', 'tirendaz.sqlite');
const copy = path.join(ROOT, 'data', 'test-kopyasi.sqlite');
if (!fs.existsSync(source)) { console.log('data\\tirendaz.sqlite bulunamadı.'); process.exit(1); }
try {
  for (const end of ['', '-wal', '-shm', '-journal']) fs.rmSync(copy + end, { force: true });
} catch {
  console.log('Test sitesi başka bir pencerede hâlâ açık görünüyor. Önce o pencerede Ctrl + C yapın.');
  process.exit(1);
}
{
  const db = new DatabaseSync(source, { readOnly: true });
  db.exec('PRAGMA busy_timeout = 20000;');
  db.exec(`VACUUM INTO '${copy.replace(/'/g, "''")}'`);
  db.close();
  const c = new DatabaseSync(copy);
  c.exec('PRAGMA foreign_keys = OFF;');
  const has = c.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?");
  for (const t of ['admin_sessions', 'password_reset_tokens', 'admin_users', 'audit_logs', 'article_revisions', 'page_views', 'search_logs']) {
    if (has.get(t)) c.exec(`DELETE FROM ${t}`);
  }
  c.exec("DELETE FROM articles WHERE status <> 'published'");
  c.exec('VACUUM');
  c.close();
}

// 3. Yayın sürümü
console.log('2/3  Sitenin yayın sürümü hazırlanıyor (birkaç dakika sürebilir)…');
const env = { ...process.env, ASTRO_TELEMETRY_DISABLED: '1', NODE_ENV: 'production' };
const build = spawnSync(process.execPath, [path.join(ROOT, 'node_modules', 'astro', 'astro.js'), 'build'], { env, encoding: 'utf8', maxBuffer: 1 << 28 });
if (build.status !== 0) {
  console.log(`${build.stdout || ''}${build.stderr || ''}`.split('\n').slice(-25).join('\n'));
  console.log('\nHazırlanamadı. Bu ekranın görüntüsünü gönderin.');
  process.exit(1);
}

console.log('3/3  Site açılıyor…');
const site = spawn(process.execPath, ['--no-warnings', path.join(ROOT, 'dist', 'server', 'entry.mjs')], {
  env: { ...env, HOST: '127.0.0.1', PORT: String(SITE_PORT), DB_PATH: copy, SESSION_SECRET: crypto.randomBytes(32).toString('hex'), SMTP_HOST: '' },
  stdio: ['ignore', 'ignore', 'pipe'],
});
children.push(site);
let siteErr = '';
site.stderr.on('data', (d) => { siteErr = (siteErr + d).slice(-2000); });
site.on('exit', () => stop(`Site kapandı. ${siteErr}`));

// Kapı: dışarıdan gelen istekler önce buradan geçer. Yönetim paneli buradan hiç açılmaz.
function closed(req) {
  let p = String(req.url || '/').split('?')[0];
  try { for (let i = 0; i < 3 && p.includes('%'); i++) p = decodeURIComponent(p); } catch { return true; }
  p = path.posix.normalize(p.replace(/\\/g, '/').replace(/\/{2,}/g, '/')).toLowerCase();
  if (/(^|\/)yonetim(\/|$|\.)/.test(p) || p.startsWith('/api/admin')) return true;
  return !(['GET', 'HEAD'].includes(req.method) || (req.method === 'POST' && p === '/api/track'));
}
const door = http.createServer((req, res) => {
  if (closed(req)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow' });
    res.end('Bu sayfa test linkinde kapalı.');
    return;
  }
  const up = http.request({ host: '127.0.0.1', port: SITE_PORT, method: req.method, path: req.url, headers: req.headers }, (r) => {
    // arama motorları geçici adresi kaydetmesin
    res.writeHead(r.statusCode || 502, { ...r.headers, 'x-robots-tag': 'noindex, nofollow' });
    r.pipe(res);
  });
  up.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end(); });
  res.on('close', () => up.destroy());
  req.pipe(up);
});
door.on('error', (e) => stop(e.code === 'EADDRINUSE' ? 'Test sitesi zaten başka bir pencerede açık.' : e.message));
await new Promise((ok) => door.listen(DOOR_PORT, '127.0.0.1', ok));

const ready = async () => {
  for (let i = 0; i < 60 && !closing; i++) {
    try { if ((await fetch(`http://127.0.0.1:${DOOR_PORT}/tr/`)).ok) return true; } catch { /* henüz açılmadı */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
};
if (!(await ready())) stop(`Site açılamadı. Bu ekranın görüntüsünü gönderin.\n${siteErr}`);
else if (LOCAL) console.log(`\nHazır: http://127.0.0.1:${DOOR_PORT}/tr/`);
else {
  const t = spawn(tunnel, ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${DOOR_PORT}`], { stdio: ['ignore', 'pipe', 'pipe'] });
  children.push(t);
  let log = '';
  let link = '';
  let shown = false;
  const read = (d) => {
    log = (log + d).slice(-6000);
    link ||= (log.match(/https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/) || [])[0] || '';
    if (link && !shown && /Registered tunnel connection/i.test(log)) {
      shown = true;
      console.log(`\n==============================================================\n\n  LİNK HAZIR. Bunu kopyalayıp gönderin:\n\n  ${link}/tr/\n\n==============================================================\n`);
      console.log('Bu pencere açık kaldığı sürece link çalışır. İlk açılış bir dakika gecikebilir.\nKapatmak için: Ctrl + C');
    }
  };
  t.stdout.on('data', read);
  t.stderr.on('data', read);
  t.on('error', (e) => stop(`Cloudflare programı başlatılamadı: ${e.message}`));
  t.on('exit', () => stop(`Link kapandı.\n${shown ? '' : log.split('\n').slice(-8).join('\n')}`));
  setTimeout(() => { if (!shown && !closing) console.log(`Link hâlâ alınamadı. Bu ekranın görüntüsünü gönderin:\n${log.split('\n').slice(-8).join('\n')}`); }, 60000).unref();
}
