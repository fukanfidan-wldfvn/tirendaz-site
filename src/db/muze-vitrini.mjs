// Müze vitrini fotoğraflarını public/images/muze/ klasörüne indirir (7 fotoğraf). Veritabanına dokunmaz.
// Tekrar çalıştırmak zararsızdır; inmiş olanları atlar.
// Çalıştırma (proje klasöründe): node src/db/muze-vitrini.mjs
import fs from 'node:fs';
import path from 'node:path';
import { MUSEUM as ALL } from '../lib/museum.mjs';

const MUSEUM = ALL.filter((p) => p.url); // Furkan Fidan'ın fotoğrafları zaten klasörde

const DIR = path.resolve(process.cwd(), 'public', 'images', 'muze');
fs.mkdirSync(DIR, { recursive: true });
let ok = 0;
for (const p of MUSEUM) {
  const f = path.join(DIR, p.file);
  if (fs.existsSync(f)) { ok++; continue; }
  for (let i = 1; i <= 3; i++) {
    try {
      const res = await fetch(p.url, { headers: { 'User-Agent': 'TirendazWeb/1.0 (https://www.tirendaz.com)' }, signal: AbortSignal.timeout(40000) });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const b = Buffer.from(await res.arrayBuffer());
      const img = (b[0] === 0xff && b[1] === 0xd8) || b.subarray(8, 12).toString() === 'WEBP';
      if (b.length < 5000 || !img) throw new Error('görsel değil');
      fs.writeFileSync(f, b);
      console.log('İndirildi:', p.file);
      ok++;
      break;
    } catch (e) {
      if (i === 3) console.log('İNDİRİLEMEDİ:', p.file, '-', e.message);
      else await new Promise((r) => setTimeout(r, 3000 * i));
    }
  }
  await new Promise((r) => setTimeout(r, 800));
}
console.log(`Bitti. ${ok} / ${MUSEUM.length} fotoğraf hazır.`);
