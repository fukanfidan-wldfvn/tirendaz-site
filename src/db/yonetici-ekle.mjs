// Yönetim paneline yönetici hesabı açar ve geçici şifresini BİR KEZ ekrana yazar (GitHub'daki veritabanında yönetici hesabı yoktur).
// Çalıştırma (proje klasöründe): node --env-file=.env src/db/yonetici-ekle.mjs KULLANICI_ADI E_POSTA
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import path from 'node:path';

const [username, email] = process.argv.slice(2).map((x) => x.trim());
if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username || '') || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '')) {
  console.log('Kullanım: node --env-file=.env src/db/yonetici-ekle.mjs KULLANICI_ADI E_POSTA   (kullanıcı adı: harf, rakam, . _ -)');
  process.exit(1);
}
const db = new DatabaseSync(process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite'));
db.exec('PRAGMA busy_timeout = 20000;');
if (db.prepare('SELECT 1 FROM admin_users WHERE username = ? OR email = ?').get(username, email)) {
  console.log('Bu kullanıcı adı ya da e-posta zaten kayıtlı. Hiçbir şey değiştirilmedi.');
  process.exit(1);
}
const password = crypto.randomBytes(12).toString('base64url');
const salt = crypto.randomBytes(16).toString('hex');
db.prepare('INSERT INTO admin_users (username, email, password_hash) VALUES (?, ?, ?)')
  .run(username, email, `scrypt:${salt}:${crypto.scryptSync(password, salt, 64).toString('hex')}`);
db.close();
console.log(`Hesap açıldı.\n  Kullanıcı adı : ${username}\n  Geçici şifre  : ${password}\nGiriş: /yonetim/login. İlk girişten sonra Hesap sayfasından şifreyi değiştirin.`);
