import type { APIRoute } from 'astro';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import mammoth from 'mammoth';
import { getAuthenticatedAdmin, logAudit } from '../../../lib/auth';

const MAX_BYTES = 25 * 1024 * 1024; // 25 MB

function mimeToExt(mime: string): string {
  if (/jpeg|jpg/i.test(mime)) return 'jpg';
  if (/png/i.test(mime)) return 'png';
  if (/webp/i.test(mime)) return 'webp';
  if (/gif/i.test(mime)) return 'gif';
  return 'png';
}

/** Büyük fotoğrafları küçültür; tarayıcıların açamadığı biçimleri (EMF, WMF, TIFF) atlar. */
async function saveImage(data: Buffer, mime: string, dir: string, base: string): Promise<string | null> {
  const ok = /^image\/(jpe?g|png|webp|gif)$/i.test(mime);
  try {
    const sharp = (await import('sharp')).default;
    const img = sharp(data, { failOn: 'none' }).rotate();
    const meta = await img.metadata();
    if (!ok || (meta.width || 0) > 2000 || (meta.height || 0) > 2000 || data.length > 900_000 || meta.format === 'webp') {
      const small = img.resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true });
      const out = meta.hasAlpha ? await small.png().toBuffer() : await small.jpeg({ quality: 86 }).toBuffer();
      const name = `${base}.${meta.hasAlpha ? 'png' : 'jpg'}`;
      fs.writeFileSync(path.join(dir, name), out);
      return `/uploads/${name}`;
    }
  } catch { /* küçültülemezse olduğu gibi yazılır */ }
  if (!ok) return null;
  const name = `${base}.${mimeToExt(mime)}`;
  fs.writeFileSync(path.join(dir, name), data);
  return `/uploads/${name}`;
}

/** PDF satırlarını gerçek paragraflara birleştirir: satır aralığına, satır boyuna ve yazı büyüklüğüne bakar. */
function pdfParagraphs(items: any[]): Array<{ h: boolean; text: string }> {
  type L = { y: number; x0: number; x1: number; size: number; text: string };
  const lines: L[] = [];
  for (const it of items) {
    if (!it.str) continue;
    const [x, y, size] = [it.transform[4], it.transform[5], Math.hypot(it.transform[2], it.transform[3]) || it.height || 10];
    const last = lines[lines.length - 1];
    if (last && Math.abs(last.y - y) < size * 0.5) {
      last.text += (x - last.x1 > size * 0.18 && !/\s$/.test(last.text) && !/^\s/.test(it.str) ? ' ' : '') + it.str;
      last.x1 = Math.max(last.x1, x + (it.width || 0));
      if (it.str.trim()) last.size = Math.max(last.size, size);
    } else if (it.str.trim()) lines.push({ y, x0: x, x1: x + (it.width || 0), size, text: it.str });
  }
  const real = lines.filter((l) => l.text.trim() && !/^\s*[-–]?\s*\d{1,4}\s*[-–]?\s*$/.test(l.text)); // sayfa numaraları
  if (!real.length) return [];
  const mid = (a: number[]) => [...a].sort((p, q) => p - q)[Math.floor(a.length / 2)];
  const gaps = real.slice(1).map((l, i) => real[i].y - l.y).filter((g) => g > 0);
  const gap = gaps.length ? mid(gaps) : 14;
  const right = Math.max(...real.map((l) => l.x1));
  const left = Math.min(...real.map((l) => l.x0));
  const weight = real.flatMap((l) => Array(Math.ceil(l.text.length / 20)).fill(l.size));
  const body = mid(weight);
  const out: Array<{ h: boolean; text: string }> = [];
  real.forEach((l, i) => {
    const prev = real[i - 1];
    const h = l.size > body * 1.12 && l.text.trim().length < 140;
    const text = l.text.replace(/\s+/g, ' ').trim();
    const cur = out[out.length - 1];
    const g = prev ? prev.y - l.y : 0;
    const short = prev ? prev.x1 < right - (right - left) * 0.12 : false;
    const split = !prev || !cur || cur.h !== h || g < 0 || g > gap * 1.35 || (short && /[.!?:…”"]$/.test(cur.text)) || (short && l.x0 > left + 8);
    if (split) out.push({ h, text });
    else if (/[\p{L}]-$/u.test(cur.text) && /^\p{Ll}/u.test(text)) cur.text = cur.text.slice(0, -1) + text;
    else cur.text += ' ' + text;
  });
  return out;
}

function htmlToOrderedMarkdown(html: string): string {
  let s = html || '';
  s = s.replace(/<img[^>]*src=["']([^"']+)["'][^>]*?(?:alt=["']([^"']*)["'])?[^>]*\/?>/gi, (_m, src, alt) => {
    return `\n\n![${(alt || 'Görsel').trim()}](${src})\n\n`;
  });
  s = s.replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, (_m, i) => `\n\n## ${i.replace(/<[^>]+>/g, '').trim()}\n\n`);
  s = s.replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, (_m, i) => `\n\n## ${i.replace(/<[^>]+>/g, '').trim()}\n\n`);
  s = s.replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, (_m, i) => `\n\n### ${i.replace(/<[^>]+>/g, '').trim()}\n\n`);
  s = s.replace(/<(?:strong|b)[^>]*>([\s\S]*?)<\/(?:strong|b)>/gi, (_m, i) => `**${i.replace(/<[^>]+>/g, '').trim()}**`);
  s = s.replace(/<(?:em|i)[^>]*>([\s\S]*?)<\/(?:em|i)>/gi, (_m, i) => `*${i.replace(/<[^>]+>/g, '').trim()}*`);
  s = s.replace(/<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_m, href, i) => `[${i.replace(/<[^>]+>/g, '').trim()}](${href})`);
  s = s.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_m, i) => `\n- ${i.replace(/<[^>]+>/g, '').trim()}`);
  s = s.replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_m, i) => `\n\n> ${i.replace(/<[^>]+>/g, '').trim()}\n\n`);
  s = s.replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(/<\/(?:p|div|ul|ol|tr)>/gi, '\n\n');
  s = s.replace(/<[^>]+>/g, '');
  s = s
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return s;
}

/**
 * Extracts raw JPEG streams (SOI 0xFFD8 .. EOI 0xFFD9) embedded in a PDF buffer in strict file/page order.
 */
function extractJpegsFromPdfBuffer(buf: Buffer, batchId: string, uploadDir: string): string[] {
  const urls: string[] = [];
  let idx = 0;
  let seq = 1;
  while (idx < buf.length - 4) {
    const start = buf.indexOf(Buffer.from([0xff, 0xd8, 0xff]), idx);
    if (start === -1) break;
    const end = buf.indexOf(Buffer.from([0xff, 0xd9]), start + 3);
    if (end === -1) break;
    const slice = buf.subarray(start, end + 2);
    // Ignore tiny metadata thumbnails (< 4 KB)
    if (slice.length > 4096) {
      const fname = `pdf-${batchId}-${String(seq).padStart(2, '0')}.jpg`;
      fs.writeFileSync(path.join(uploadDir, fname), slice);
      urls.push(`/uploads/${fname}`);
      seq++;
    }
    idx = end + 2;
  }
  return urls;
}

async function handle({ request, cookies }: { request: Request; cookies: any }): Promise<Response> {
  const admin = getAuthenticatedAdmin(cookies);
  if (!admin) {
    return new Response(JSON.stringify({ error: 'Yetkisiz erişim' }), { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return new Response(JSON.stringify({ error: 'Geçersiz form verisi' }), { status: 400 });
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return new Response(JSON.stringify({ error: 'Dosya seçilmedi' }), { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return new Response(JSON.stringify({ error: 'Dosya en fazla 25 MB olabilir' }), { status: 400 });
  }

  const nameLower = (file.name || '').toLowerCase();
  const buf = Buffer.from(await file.arrayBuffer());
  const uploadDir = path.resolve(process.cwd(), 'public', 'uploads');
  fs.mkdirSync(uploadDir, { recursive: true });
  const batchId = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  if (nameLower.endsWith('.doc')) {
    return new Response(JSON.stringify({ error: 'Bu eski biçimli bir Word dosyası (.doc). Word’de açıp “Farklı Kaydet” ile .docx olarak kaydedin, sonra onu aktarın.' }), { status: 400 });
  }
  const defaultTitle = file.name.replace(/\.(docx|pdf)$/i, '').replace(/[_-]+/g, ' ').trim();

  // 1. WORD (.docx) — Exact paragraph & image order preserved via Mammoth
  if (nameLower.endsWith('.docx')) {
    let imgSeq = 0;
    let skipped = 0;
    const extractedImages: string[] = [];

    const result = await mammoth.convertToHtml(
      { buffer: buf },
      {
        styleMap: ["p[style-name='Title'] => h1:fresh", "p[style-name='Subtitle'] => p:fresh", "p[style-name='Quote'] => blockquote:fresh", "p[style-name='Intense Quote'] => blockquote:fresh"],
        convertImage: mammoth.images.imgElement(async (image) => {
          imgSeq++;
          const url = await saveImage(await image.read(), image.contentType || 'image/png', uploadDir, `docx-${batchId}-${String(imgSeq).padStart(2, '0')}`);
          if (!url) { skipped++; return { src: '' }; }
          extractedImages.push(url);
          return { src: url };
        }),
      }
    );

    const contentMd = htmlToOrderedMarkdown(result.value);
    const firstHeading = contentMd.match(/^##\s+(.+)$/m)?.[1]?.trim();

    logAudit(admin.id, 'import_docx', 'article', batchId, `${file.name} (${extractedImages.length} görsel)`);

    return new Response(
      JSON.stringify({
        ok: true,
        format: 'docx',
        title: firstHeading || defaultTitle,
        contentMd,
        contentHtml: result.value,
        coverImage: extractedImages[0] || '',
        extractedImages,
        skipped,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }

  // 2. PDF (.pdf) — Strict page-order text extraction + embedded JPEG extraction
  if (nameLower.endsWith('.pdf')) {
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buf), useSystemFonts: true });
    const pdfDoc = await loadingTask.promise;

    const extractedImages = extractJpegsFromPdfBuffer(buf, batchId, uploadDir);
    const paras: Array<{ h: boolean; text?: string; img?: string }> = [];
    const perPage = Math.ceil(extractedImages.length / Math.max(1, pdfDoc.numPages));
    for (let p = 1; p <= pdfDoc.numPages; p++) {
      const tc = await (await pdfDoc.getPage(p)).getTextContent();
      const page = pdfParagraphs(tc.items as any[]);
      const last = paras[paras.length - 1];
      // sayfa sonunda yarım kalan paragraf sonraki sayfada devam eder
      if (last?.text && !last.h && page[0] && !page[0].h && !/[.!?:…”"]$/.test(last.text) && /^\p{Ll}/u.test(page[0].text)) last.text += ' ' + page.shift()!.text;
      paras.push(...page);
      for (const img of extractedImages.slice((p - 1) * perPage, p * perPage)) paras.push({ h: false, img });
    }
    const escHtml = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const contentHtml = paras.map((p) => (p.img ? `<p><img src="${p.img}" /></p>` : p.h ? `<h2>${escHtml(p.text!)}</h2>` : `<p>${escHtml(p.text!)}</p>`)).join('');
    const contentMd = htmlToOrderedMarkdown(contentHtml);
    logAudit(admin.id, 'import_pdf', 'article', batchId, `${file.name} (${pdfDoc.numPages} sayfa, ${extractedImages.length} görsel)`);

    return new Response(
      JSON.stringify({
        ok: true,
        format: 'pdf',
        title: defaultTitle,
        contentMd,
        contentHtml,
        coverImage: extractedImages[0] || '',
        extractedImages,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }

  return new Response(JSON.stringify({ error: 'Yalnızca .docx (Word) veya .pdf dosyaları desteklenir.' }), { status: 400 });
};

export const POST: APIRoute = async (ctx) => {
  try {
    return await handle(ctx as any);
  } catch (e) {
    console.error('import-doc hata:', (e as Error)?.message);
    return new Response(JSON.stringify({ error: 'Dosya okunamadı. Geçerli bir .docx veya .pdf yüklediğinizden emin olun.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
