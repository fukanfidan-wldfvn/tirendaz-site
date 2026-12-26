// Yerel fotoğrafların en ve boyunu dosyanın başından okur (sonuç bellekte tutulur).
// Sayfada fotoğraf inmeden önce yeri ayrılsın, yazı aşağı kaymasın diye kullanılır.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.cwd(), 'public');
const seen = new Map<string, [number, number] | null>();

function parse(b: Buffer): [number, number] | null {
  if (b.length < 30) return null;
  if (b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b.toString('latin1', 0, 3) === 'GIF') return [b.readUInt16LE(6), b.readUInt16LE(8)];
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  let turned = false;
  for (let i = 2; i + 9 < b.length;) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m === 0xff) { i++; continue; }
    if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
    const len = b.readUInt16BE(i + 2);
    if (m === 0xe1 && b.toString('latin1', i + 4, i + 8) === 'Exif') { // telefonun yan çektiği fotoğraf
      const t = i + 10;
      const le = b.toString('latin1', t, t + 2) === 'II';
      const u16 = (o: number) => (o + 2 > b.length ? 0 : le ? b.readUInt16LE(o) : b.readUInt16BE(o));
      const dir = t + (t + 8 > b.length ? 0 : le ? b.readUInt32LE(t + 4) : b.readUInt32BE(t + 4));
      for (let k = 0, n = Math.min(u16(dir), 60); k < n; k++) if (u16(dir + 2 + k * 12) === 0x0112) turned = u16(dir + 10 + k * 12) >= 5;
    }
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      const h = b.readUInt16BE(i + 5), w = b.readUInt16BE(i + 7);
      return turned ? [h, w] : [w, h];
    }
    i += 2 + len;
  }
  return null;
}

export function imageSize(src: string): [number, number] | null {
  if (!/^\/(?:uploads|images)\//.test(src)) return null;
  if (seen.has(src)) return seen.get(src)!;
  let size: [number, number] | null = null;
  try {
    const file = path.resolve(ROOT, `.${decodeURIComponent(src.split('?')[0])}`);
    if (file.startsWith(ROOT + path.sep)) {
      const fd = fs.openSync(file, 'r');
      try {
        const b = Buffer.alloc(262144);
        size = parse(b.subarray(0, fs.readSync(fd, b, 0, b.length, 0)));
      } finally { fs.closeSync(fd); }
    }
  } catch { return null; /* dosya yoksa sonra yeniden denensin */ }
  if (size && (!size[0] || !size[1])) size = null;
  if (seen.size > 20000) seen.clear();
  seen.set(src, size);
  return size;
}

/** <img src="/uploads/…"> etiketlerine en-boy bilgisini ekler. */
export const reserveImageSpace = (html: string): string =>
  html.replace(/<img src="([^"]+)"(?![^>]*\swidth=)/g, (full, src: string) => {
    const s = imageSize(src.replace(/&amp;/g, '&'));
    return s ? `${full} width="${s[0]}" height="${s[1]}" style="--w:${s[0]}px;--r:${(s[0] / s[1]).toFixed(4)}"` : full;
  });
