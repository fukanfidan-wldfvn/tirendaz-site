// Panelden yüklenen fotoğrafları doğrudan diskten sunar.
// Astro, çalışırken eklenen dosyaları hemen (canlı sunucuda ise hiç) göremediği için gerekli.
import type { APIRoute } from 'astro';
import fs from 'node:fs/promises';
import path from 'node:path';

const TYPES: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' };
const ROOT = path.resolve(process.cwd(), 'public', 'uploads');

export const GET: APIRoute = async ({ params }) => {
  const file = path.resolve(ROOT, params.path || '');
  const type = TYPES[path.extname(file).slice(1).toLowerCase()];
  if (!type || !file.startsWith(ROOT + path.sep)) return new Response(null, { status: 404 });
  try {
    // bağlantı (symlink) ile klasör dışına çıkılmasın
    if (!(await fs.realpath(file)).startsWith((await fs.realpath(ROOT)) + path.sep)) return new Response(null, { status: 404 });
    const data = await fs.readFile(file);
    return new Response(new Uint8Array(data), { headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=31536000, immutable' } });
  } catch {
    return new Response(null, { status: 404 });
  }
};
