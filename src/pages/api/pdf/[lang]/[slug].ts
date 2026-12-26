import type { APIRoute } from 'astro';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { getDb } from '../../../../db/database';
import { formatDate, isValidLang } from '../../../../i18n/translations';
import { buildApa7Citation } from '../../../../lib/markdown';
import { needsSummary } from '../../../../lib/article-admin';
import { isCaption } from '../../../../lib/captions';

const require = createRequire(import.meta.url);
const PdfPrinter = require('pdfmake');
const vfsFonts = require('pdfmake/build/vfs_fonts');

const vfs = vfsFonts.pdfMake ? vfsFonts.pdfMake.vfs : vfsFonts;
// Yazı tipleri public/fonts içinde (hepsi serbest lisanslı). Dosya yoksa pdfmake'in kendi Roboto'su kullanılır.
const file = (name: string, spare: string): Buffer => {
  try { return fs.readFileSync(path.resolve(process.cwd(), 'public', 'fonts', name)); } catch { return Buffer.from(vfs[spare], 'base64'); }
};
const family = (normal: Buffer, bold: Buffer = normal) => ({ normal, bold, italics: normal, bolditalics: bold });
const fonts = {
  Roboto: {
    normal: file('Roboto-Regular.ttf', 'Roboto-Regular.ttf'),
    bold: file('Roboto-Bold.ttf', 'Roboto-Medium.ttf'),
    italics: file('Roboto-Italic.ttf', 'Roboto-Italic.ttf'),
    bolditalics: file('Roboto-BoldItalic.ttf', 'Roboto-MediumItalic.ttf'),
  },
  // Roboto'da olmayan harfler: ḥ, ḫ, ṣ, ʿ gibi çevriyazı harfleri, Arapça ve Korece
  Ceviriyazi: family(file('NotoSans-Regular.ttf', 'Roboto-Regular.ttf'), file('NotoSans-Bold.ttf', 'Roboto-Medium.ttf')),
  Arapca: family(file('NotoSansArabic-Regular.ttf', 'Roboto-Regular.ttf')),
  Korece: family(file('NotoSansKR-Regular.ttf', 'Roboto-Regular.ttf')),
};
const SPECIAL = /[\u0600-\u06ff\u0750-\u077f\ufb50-\ufeff]+(?:\s+[\u0600-\u06ff\u0750-\u077f]+)*|[\u1100-\u11ff\u3040-\u30ff\u3130-\u318f\u4e00-\u9fff\uac00-\ud7af]+(?:\s+[\u4e00-\u9fff\uac00-\ud7af]+)*|[^\s"“”()\[\]\u0600-\u06ff\u4e00-\u9fff\uac00-\ud7af]*[\u02b0-\u02ff\u0300-\u036f\u1e00-\u1e7f\u1e86-\u1e9d][^\s"“”()\[\]\u0600-\u06ff\u4e00-\u9fff\uac00-\ud7af]*/g;
/** Özel harfli sözcükleri o harflerin bulunduğu yazı tipine geçirir. */
function glyphs(raw: string, style: Record<string, any> = {}): any[] {
  const t = raw.normalize('NFC');
  const out: any[] = [];
  let at = 0;
  for (const m of t.matchAll(SPECIAL)) {
    if (m.index! > at) out.push({ ...style, text: t.slice(at, m.index) });
    out.push({ ...style, text: m[0], lineHeight: 1, font: /[\u0600-\ufeff]/.test(m[0]) && /[\u0600-\u077f\ufb50-\ufeff]/.test(m[0]) ? 'Arapca' : /[\u1100-\u11ff\u3040-\ud7af]/.test(m[0]) ? 'Korece' : 'Ceviriyazi' });
    at = m.index! + m[0].length;
  }
  if (at < t.length) out.push({ ...style, text: t.slice(at) });
  return out;
}

type Block = { type: 'h' | 'b' | 'p' | 'img' | 'cap' | 'table' | 'li'; text: string; mark?: string; note?: boolean };

// Kalın yazılmış bölümler \u0001 … \u0002 arasında taşınır
const unmark = (t: string) => t.replace(/[\u0001\u0002]/g, '');
function runs(t: string): any[] {
  return t.split(/(\u0001[^\u0002]*\u0002)/).filter(Boolean).flatMap((x) => glyphs(unmark(x), x[0] === '\u0001' ? { bold: true } : {}));
}
// Numaralı madde ya da dipnot satırı: "[3] …", "(3) …", "3) …", "3. …", "3.Metin"; madde işareti: "• …"
const ITEM = /^\s*(?:\[?\[(\d{1,3})\]\]?|\((\d{1,3})\)|(\d{1,3})(?:\)|\.(?!\d))|([•–])(?=\s))\s*(\S[\s\S]*)$/;

function stripToParagraphs(raw: string): Array<Block> {
  const cell = (c: string) => c.replace(/\\\|/g, '|').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`]/g, '').trim();
  const clean = (raw || '')
    // tablolar: ⟦TBL:satırlar⟧
    .replace(/^\|.*\|[ \t]*\n\|[ \t:|-]+\|[ \t]*(?:\n\|.*\|[ \t]*)*/gm, (t) => {
      const rows = t.trim().split('\n').filter((_l, i) => i !== 1).map((l) => l.trim().slice(1, -1).split(/(?<!\\)\|/).map(cell));
      return `\n\n⟦TBL:${Buffer.from(JSON.stringify(rows)).toString('hex')}⟧\n\n`;
    })
    // görseller ayrı blok olarak korunur: ⟦IMG:adres⟧
    // adres onaltılık (hex) kodlanır; aşağıdaki "_" ve "*" temizliği adresi bozmasın
    .replace(/!\[([^\]]*)\]\(\s*([^)\s]+)[^)]*\)/g, (_m, alt, u) => `\n\n⟦IMG:${Buffer.from(u).toString('hex')}⟧\n\n${alt.trim() && !/^Görsel \d+$/.test(alt.trim()) ? `⟦CAP:${Buffer.from(alt.trim()).toString('hex')}⟧\n\n` : ''}`)
    .replace(/<img[^>]*src=["']([^"']+)["'][^>]*>/gi, (_m, u) => `\n\n⟦IMG:${Buffer.from(u).toString('hex')}⟧\n\n`)
    .replace(/\[(?:Videoyu İzle|Watch (?:the )?video)\]\([^)]*\)/gi, '')
    .replace(/\[[^\]]*\]\(https?:\/\/(?:www\.)?flickr\.com\/photos\/[^)]*\/player\/?\)/gi, '')
    .replace(/<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/gi, '\n\n## $1\n\n')
    .replace(/<\/(?:p|div|li|blockquote)>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/\[\[(\d{1,3})\]\]\([^)]*\)/g, '[$1]')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    // satırın tamamı kalın/italikse işaretle: fotoğraf açıklamasını tanımaya yarar
    .replace(/^[ \t]*\*\*(?!\*)(.+?)\*\*[ \t]*$/gm, '⟦B⟧$1')
    .replace(/^[ \t]*[*_](?![*_\s])(.+?)[*_][ \t]*$/gm, '⟦I⟧$1')
    .replace(/\*\*(?![\s*])([^*\n]+?)\*\*/g, '\u0001$1\u0002')
    .replace(/^[ \t]*[*+-][ \t]+(?=\S)/gm, '• ')
    .replace(/\\([*_`~#>|\[\]+-])/g, (_m, c) => (/[*_`]/.test(c) ? `⟦C${c.charCodeAt(0)}⟧` : c))
    .replace(/[*_`]/g, '')
    .replace(/⟦C(\d+)⟧/g, (_m, n) => String.fromCharCode(Number(n)))
    .replace(/&lt;/g, '<')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"');

  const blocks = clean.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  let afterImage = false;
  const out = blocks.flatMap((b): Block[] => {
    const near = afterImage;
    afterImage = false;
    const im = b.match(/^⟦IMG:(.+)⟧$/);
    if (im) { afterImage = true; return [{ type: 'img', text: Buffer.from(im[1], 'hex').toString() }]; }
    const tm = b.match(/^⟦TBL:(.+)⟧$/);
    if (tm) return [{ type: 'table', text: Buffer.from(tm[1], 'hex').toString() }];
    const cm = b.match(/^⟦CAP:(.+)⟧$/);
    if (cm) { afterImage = true; return [{ type: 'cap', text: Buffer.from(cm[1], 'hex').toString() }]; }
    // Aynı bloktaki satırlar sitede olduğu gibi ayrı satırda kalır; numaralı satırlar madde olur
    const res: Block[] = [];
    let lines = b.split('\n').filter((l) => l.trim());
    // Cümle ortasından bölünmüş satırlar birleştirilir
    const low = lines.filter((l, k) => k && /^\s*[a-zçğıöşüâîû]/.test(l)).length;
    if (low && low >= (lines.length - 1) * 0.3 && !lines.some((l) => ITEM.test(l))) lines = [lines.join(' ')];
    else lines = lines.reduce<string[]>((o, l) => { if (o.length && /^\s*[a-zçğıöşüâîû]/.test(l) && !/^\s*(?:https?:|www\.)/.test(l)) o[o.length - 1] += ` ${l}`; else o.push(l); return o; }, []);
    for (const raw of lines) {
      const bold = raw.trimStart().startsWith('⟦B⟧');
      const italic = raw.trimStart().startsWith('⟦I⟧');
      const text = raw.replace(/⟦(?:IMG:[^⟧]*|B|I)⟧/g, '').replace(/\s+/g, ' ').trim();
      const plain = unmark(text).trim();
      if (!plain) continue;
      const hm = plain.match(/^#{1,6}\s+(.*)$/);
      if (hm) { res.push({ type: 'h', text: hm[1] }); continue; }
      if (isCaption(plain, { afterImage: near && !res.length, bold, italic })) { res.push({ type: 'cap', text: plain }); continue; }
      // satırın tamamı kalın: kısa ise ara başlık, uzunsa ya da imza satırıysa kalın paragraf
      if (bold) { res.push({ type: plain.length <= 140 && !/^(?:Yazan|Yazar|Çevir|Hazırlayan|Author|By|Translat)/i.test(plain) && !/[.…”"]$/.test(plain) ? 'h' : 'b', text: plain }); continue; }
      const it = text.match(ITEM);
      if (it) { const n = it[1] || it[2] || it[3]; res.push({ type: 'li', mark: n ? (it[1] ? `[${n}]` : `${n}.`) : '•', text: it[5] }); continue; }
      const prev = res[res.length - 1];
      if (prev?.type === 'p') prev.text += `\n${text}`; else res.push({ type: 'p', text });
    }
    return res;
  }).filter((b) => b.text);
  // "15. yy.'da…" gibi tek başına duran numara madde değildir; komşusu bir önceki ya da sonraki sayı olmalı
  const num = (b?: Block) => (b?.type === 'li' && b.mark !== '•' ? Number(b.mark!.replace(/\D/g, '')) : NaN);
  const near = (k: number, d: number) => { for (let j = k + d, n = 0; out[j] && n < 6; j += d, n++) if (num(out[j]) === num(out[k]) + d) return true; return false; };
  const single = out.filter((b, k) => !Number.isNaN(num(b)) && ((!near(k, 1) && !near(k, -1)) || /^(?:yy|yüzyıl|asır|bin ?yıl|(?:st|nd|rd|th)\b)/i.test(b.text)));
  for (const b of single) { b.type = 'p'; b.text = `${b.mark} ${b.text}`; }
  // "1.1 libre 453 gramdır" = birinci dipnot (noktadan sonra boşluk unutulmuş)
  out.forEach((b, k) => {
    const m = b.type === 'p' && num(out[k + 1]) === 2 ? b.text.match(/^1\.(\d.*)$/s) : null;
    if (m) { b.type = 'li'; b.mark = out[k + 1].mark!.replace('2', '1'); b.text = m[1]; }
  });
  // Yazının sonundaki numaralı maddeler dipnottur (küçük yazılır)
  out.forEach((b, k) => { if (b.type === 'li' && b.mark !== '•' && k > out.length * 0.5) b.note = true; });
  return out;
}

// Makaledeki görseli indirip PDF'e gömülebilir (JPEG/PNG) veri adresine çevirir
let lastImageError = '';
async function loadImage(src: string, siteUrl: string): Promise<string | null> {
  try {
    let buf: Buffer;
    if (src.startsWith('/')) {
      const { readFile } = await import('node:fs/promises');
      const path = await import('node:path');
      const local = path.resolve(process.cwd(), 'public', '.' + decodeURIComponent(src.split('?')[0]));
      if (!local.startsWith(path.resolve(process.cwd(), 'public'))) return null;
      buf = await readFile(local);
    } else {
      const url = src.replace(/^http:\/\//i, 'https://').replace(/^https:\/\/farm\d+\.static\.?flickr\.com/i, 'https://live.staticflickr.com');
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 8000);
      const res = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', Accept: 'image/jpeg,image/png,image/*;q=0.8' } }).finally(() => clearTimeout(timer));
      if (!res.ok) { lastImageError = `HTTP ${res.status} ${url}`; return null; }
      buf = Buffer.from(await res.arrayBuffer());
    }
    if (buf.length < 200 || buf.length > 8 * 1024 * 1024) return null;
    if (buf[0] === 0xff && buf[1] === 0xd8) return 'data:image/jpeg;base64,' + buf.toString('base64');
    if (buf[0] === 0x89 && buf[1] === 0x50) return 'data:image/png;base64,' + buf.toString('base64');
    lastImageError = 'format';
    return null; // WebP/GIF gibi biçimler PDF'e gömülemez
  } catch (e: any) {
    lastImageError = String(e?.cause?.code || e?.code || e?.message || e).slice(0, 80);
    return null;
  }
}

export const GET: APIRoute = async ({ params }) => {
  const { lang, slug } = params;
  if (!isValidLang(lang) || !slug) {
    return new Response('Geçersiz istek', { status: 400 });
  }

  const db = getDb();
  const article = db.prepare(`
    SELECT a.*, COALESCE(NULLIF(a.author_display, ''), au.name) AS author_name, au.affiliation AS author_affiliation, au.email AS author_email
    FROM articles a
    LEFT JOIN authors au ON au.id = a.author_id
    WHERE a.lang = ? AND a.slug = ? AND a.status = 'published'
    LIMIT 1
  `).get(lang, slug) as any;

  if (!article) {
    return new Response('Makale bulunamadı', { status: 404 });
  }

  const siteUrl = (process.env.SITE_URL || 'https://www.tirendaz.com').replace(/\/$/, '');
  const articleUrl = `${siteUrl}/${lang}/makaleler/${article.slug}`;
  const apa = buildApa7Citation({
    authorName: article.author_name || 'Tirendâz Geleneksel Türk Okçuluğu',
    publishedAt: article.published_at,
    title: article.title,
    url: articleUrl,
    lang,
  });

  const blocks = stripToParagraphs(article.content_md);
  const content: any[] = [
    {
      text: 'TİRENDÂZ · GELENEKSEL TÜRK OKÇULUĞU',
      fontSize: 9,
      bold: true,
      color: '#7E2226',
      margin: [0, 0, 0, 6],
    },
    {
      text: glyphs(article.title, { bold: true }),
      fontSize: 19,
      bold: true,
      color: '#1D2124',
      margin: [0, 0, 0, 8],
    },
    {
      text: `${article.author_name || 'Tirendâz'}${article.author_affiliation ? ` — ${article.author_affiliation}` : ''}  |  ${formatDate(article.published_at, lang)}  |  ${article.category}`,
      fontSize: 9.5,
      color: '#525B63',
      margin: [0, 0, 0, 14],
    },
  ];

  if (article.tldr && needsSummary(article.content_md, article.tldr)) {
    content.push({
      table: {
        widths: ['*'],
        body: [[{
          text: [{ text: 'Özet: ', bold: true, color: '#7E2226' }, ...glyphs(article.tldr)],
          fontSize: 10,
          color: '#2A3035',
          margin: [8, 6, 8, 6],
        }]],
      },
      layout: {
        fillColor: () => '#F4F4F0',
        hLineColor: () => '#E3E0DA',
        vLineColor: () => '#7E2226',
        vLineWidth: (i: number) => (i === 0 ? 3 : 0),
        hLineWidth: () => 0.5,
      },
      margin: [0, 0, 0, 14],
    });
  }

  // Görseller paralel indirilir (en fazla 40 görsel)
  const imgSrcs = [...new Set(blocks.filter((b) => b.type === 'img').map((b) => b.text))].slice(0, 40);
  const imgData = new Map<string, string | null>();
  await Promise.all(imgSrcs.map(async (src) => imgData.set(src, await loadImage(src, siteUrl))));

  for (const b of blocks) {
    if (b.type === 'img') {
      const data = imgData.get(b.text);
      if (data) content.push({ image: data, fit: [499, 360], alignment: 'center', margin: [0, 6, 0, 12] });
      continue;
    }
    if (b.type === 'table') {
      const rows = JSON.parse(b.text) as string[][];
      const w = Math.max(...rows.map((r) => r.length));
      content.push({
        table: { headerRows: 1, widths: Array(w).fill('*'), body: rows.map((r, i) => Array.from({ length: w }, (_x, k) => ({ text: glyphs(r[k] || ''), bold: i === 0, fontSize: 9.5, lineHeight: 1.25, margin: [3, 3, 3, 3] }))) },
        layout: { hLineColor: () => '#D2CBC7', vLineColor: () => '#D2CBC7', hLineWidth: () => 0.6, vLineWidth: () => 0.6, fillColor: (i: number) => (i === 0 ? '#F6F1EE' : null) },
        margin: [0, 6, 0, 14],
      });
    } else if (b.type === 'cap') {
      content.push({ text: glyphs(b.text), fontSize: 9.5, italics: true, lineHeight: 1.3, color: '#525B63', margin: [0, -6, 0, 12] });
    } else if (b.type === 'h') {
      content.push({ text: glyphs(b.text), fontSize: 13.5, bold: true, color: '#7E2226', margin: [0, 12, 0, 5], headlineLevel: 1 });
    } else if (b.type === 'b') {
      content.push({ text: glyphs(b.text), fontSize: 10.5, bold: true, lineHeight: 1.45, color: '#1D2124', margin: [0, 0, 0, 8] });
    } else if (b.type === 'li') {
      const fontSize = b.note ? 9 : 10.5;
      content.push({
        columns: [
          { width: b.mark === '•' ? 12 : 24, text: b.mark, bold: b.mark !== '•', color: '#7E2226', fontSize, lineHeight: 1.35 },
          { width: '*', text: runs(b.text), color: '#1D2124', fontSize, lineHeight: 1.35 },
        ],
        columnGap: 4,
        margin: [b.note ? 0 : 8, 0, 0, b.note ? 4 : 5],
      });
    } else {
      content.push({ text: runs(b.text), fontSize: 10.5, lineHeight: 1.45, color: '#1D2124', margin: [0, 0, 0, 8], alignment: 'justify' });
    }
  }

  content.push({
    margin: [0, 18, 0, 0],
    table: {
      widths: ['*'],
      body: [[{
        stack: [
          { text: 'Kaynak Gösterimi (APA 7)', bold: true, fontSize: 9.5, color: '#7E2226', margin: [0, 0, 0, 4] },
          { text: apa, fontSize: 9, color: '#374151' },
        ],
        margin: [8, 6, 8, 6],
      }]],
    },
    layout: {
      fillColor: () => '#F8F7F4',
      hLineColor: () => '#DCD9CE',
      vLineColor: () => '#DCD9CE',
    },
  });

  // Gerçek Tirendâz logosu (önce projedeki kopya, yoksa eski site)
  const logo = (await loadImage('/images/tirendaz-logo.png', siteUrl)) || (await loadImage('https://www.tirendaz.com/img/tirendaz_logo.png', siteUrl));

  const docDefinition: any = {
    pageSize: 'A4',
    pageMargins: [48, 96, 48, 52],
    // Görünür filigran: ortada çapraz "TİRENDÂZ", ortada soluk büyük logo, her sayfada yazar adı ve telif uyarısı
    watermark: { text: 'TİRENDÂZ', color: '#7E2226', opacity: 0.2, bold: true, italics: false, angle: -40, fontSize: 104 },
    background: (_page: number, size: { width: number; height: number }) => {
      const mark = `© Tirendâz · ${article.author_name || 'Tirendâz'} · tirendaz.com`;
      const rows: any[] = [];
      for (let y = 190; y < size.height - 80; y += 190) {
        rows.push({ text: mark, fontSize: 10, bold: true, color: '#7E2226', opacity: 0.45, absolutePosition: { x: 60, y } });
        rows.push({ text: mark, fontSize: 10, bold: true, color: '#7E2226', opacity: 0.45, absolutePosition: { x: size.width - 320, y: y + 95 } });
      }
      const logoW = 300;
      return [
        // üst şerit: logo + ad + telif uyarısı
        { canvas: [
          { type: 'rect', x: 0, y: 0, w: size.width, h: 78, color: '#34131A' },
          { type: 'rect', x: 0, y: 78, w: size.width, h: 3, color: '#C9A227' },
        ], absolutePosition: { x: 0, y: 0 } },
        ...(logo ? [
          { canvas: [{ type: 'ellipse', x: 30, y: 30, r1: 30, r2: 30, color: '#F8F5EC' }], absolutePosition: { x: 44, y: 9 } },
          { image: 'tirendazLogo', fit: [50, 50], absolutePosition: { x: 55, y: 14 } },
          // sayfanın ortasında büyük, soluk logo
          { image: 'tirendazLogo', fit: [logoW, logoW], opacity: 0.12, absolutePosition: { x: (size.width - logoW * 450 / 580) / 2, y: (size.height - logoW) / 2 } },
        ] : []),
        { text: 'TİRENDÂZ', fontSize: 20, bold: true, color: '#FFFFFF', characterSpacing: 2, absolutePosition: { x: 116, y: 18 } },
        { text: 'Geleneksel Türk Okçuluğu · tirendaz.com', fontSize: 8.5, color: '#E6C14A', absolutePosition: { x: 117, y: 44 } },
        { columns: [{ width: 252, text: 'Bu belge Tirendâz’ın telif hakkı korunan içeriğidir.\nİzinsiz çoğaltılamaz ve başka yerde yayımlanamaz.', fontSize: 7.5, bold: true, color: '#F3E7B8', alignment: 'right' }], absolutePosition: { x: size.width - 300, y: 28 } },
        ...rows,
      ];
    },
    footer: (currentPage: number, pageCount: number) => ({
      columns: [
        { text: articleUrl, fontSize: 8, color: '#6B7280', margin: [48, 12, 0, 0] },
        { text: `${currentPage} / ${pageCount}`, fontSize: 8, color: '#6B7280', alignment: 'right', margin: [0, 12, 48, 0] },
      ],
    }),
    content,
    // başlık sayfanın en altında tek başına kalmasın
    pageBreakBefore: (node: any, next: any[]) => node.headlineLevel === 1 && next.length === 0 && node.startPosition.top > 700,
    // logo bir kez gömülür, her sayfada aynı görsel kullanılır (dosya boyutu şişmesin)
    images: logo ? { tirendazLogo: logo } : {},
    defaultStyle: { font: 'Roboto' },
  };

  const printer = new PdfPrinter(fonts);
  const pdfDoc = printer.createPdfKitDocument(docDefinition);

  const chunks: Buffer[] = [];
  const pdfBuffer: Buffer = await new Promise((resolve, reject) => {
    pdfDoc.on('data', (chunk: Buffer) => chunks.push(chunk));
    pdfDoc.on('end', () => resolve(Buffer.concat(chunks)));
    pdfDoc.on('error', reject);
    pdfDoc.end();
  });

  // Record PDF download for Admin Traffic Panel & cache size
  try {
    db.prepare(`INSERT INTO pdf_downloads (article_id, lang) VALUES (?, ?)`).run(article.id, lang);
    const sizeKb = Math.max(1, Math.round(pdfBuffer.length / 1024));
    if (article.pdf_size_kb !== sizeKb) {
      db.prepare(`UPDATE articles SET pdf_size_kb = ? WHERE id = ?`).run(sizeKb, article.id);
    }
  } catch {}

  const safeFilename = `tirendaz-${article.slug.replace(/[^a-z0-9-]/gi, '')}.pdf`;
  return new Response(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${safeFilename}"`,
      // Tanılama: kaç görselin PDF'e eklendiği
      'X-PDF-Images': `${[...imgData.values()].filter(Boolean).length}/${imgData.size}${lastImageError ? ' ' + lastImageError.replace(/[^\x20-\x7e]/g, '') : ''}`,
      'Cache-Control': 'no-store, max-age=0',
    },
  });
};
