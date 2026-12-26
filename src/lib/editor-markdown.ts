// Yönetim panelindeki görsel editör ile veritabanındaki Markdown metni arasındaki çeviri.
// Temel kural: kullanıcının DOKUNMADIĞI paragraflar veritabanındaki halleriyle aynen geri yazılır.
// Yalnızca değişen ya da yeni eklenen satırlar Markdown'a çevrilir. Böylece videolar, dipnotlar,
// tablolar ve eski yazılardaki özel biçimler kaydederken bozulmaz.
import { marked, type Token } from 'marked';

export type Op = { insert: string | Record<string, any>; attributes?: Record<string, any> };
export type Line = { md: string; kind: 'p' | 'list' | 'quote' | 'block' };
export type Part = {
  raw: string; // veritabanındaki özgün metin (sondaki boşluklar dahil)
  html?: string; // editöre HTML olarak verilecek bölüm
  op?: Op; // editöre kart olarak eklenecek bölüm (video, tablo vb.)
  empty?: boolean;
};

const VIDEO_LINK = /^\[[^\]]*\]\((https?:\/\/[^\s)]+)\)$/;
const VIDEO_URL = /^https?:\/\/(?:(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?|embed\/|v\/|shorts\/|live\/)|dailymotion\.com\/(?:swf\/video\/|video\/|embed\/video\/)|flickr\.com\/photos\/[\w@-]+\/\d+\/player)|youtu\.be\/)/i;

/** Metin tek başına bir video bağlantısıysa adresini verir. */
export function videoUrlOf(text: string): string | null {
  const s = text.trim();
  const url = s.match(VIDEO_LINK)?.[1] || (/^\S+$/.test(s) ? s : '');
  return url && VIDEO_URL.test(url) ? url : null;
}
export function youTubeIdOf(url: string): string | null {
  return url.match(/(?:youtu\.be\/|[?&]v=|\/(?:embed|v|shorts|live)\/)([\w-]{11})/)?.[1] || null;
}
/** Yeni eklenen video: YouTube adresleri tek biçime getirilir. */
export function videoMarkdown(url: string, lang = 'tr'): string {
  const id = /youtu/i.test(url) ? youTubeIdOf(url) : null;
  return `[${lang === 'en' ? 'Watch the video' : 'Videoyu İzle'}](${id ? `https://www.youtube.com/watch?v=${id}` : url})`;
}
export const videoOp = (md: string): Op => ({ insert: { tzvideo: { md, url: videoUrlOf(md) || '' } } });
export const rawOp = (md: string, label: string): Op => ({ insert: { tzraw: { md, label } } });

/** Markdown'ı editöre verilecek bölümlere ayırır. */
export function splitMarkdown(md: string): Part[] {
  const parts: Part[] = [];
  for (const token of marked.lexer(md) as Token[]) {
    const raw = token.raw;
    const trimmed = raw.trim();
    if (token.type === 'space' || !trimmed) {
      parts.push({ raw, empty: true });
      continue;
    }
    if (videoUrlOf(trimmed)) { parts.push({ raw, op: videoOp(trimmed) }); continue; }
    if (token.type === 'table') { parts.push({ raw, op: rawOp(trimmed, 'Tablo') }); continue; }
    if (token.type === 'hr') { parts.push({ raw, op: rawOp(trimmed, 'Ayırıcı çizgi') }); continue; }
    if (token.type === 'html' || token.type === 'code' || token.type === 'def' || /<(?:iframe|div|table|figure)\b/i.test(raw)) {
      const label = trimmed === '<div class="photo-grid">' ? 'Fotoğraf albümü başlıyor' : trimmed === '</div>' ? 'Fotoğraf albümü bitti' : 'Özel içerik';
      parts.push({ raw, op: rawOp(trimmed, label) });
      continue;
    }
    if (token.type === 'list') {
      const list = token as any;
      const nested = list.items.some((it: any) => it.tokens.some((t: any) => !['text', 'paragraph'].includes(t.type)) || it.tokens.length > 1);
      if (nested) { parts.push({ raw, op: rawOp(trimmed, 'Liste') }); continue; }
      // 1'den başlamayan listeler (dipnot ve kaynakça numaraları) numarası değişmesin diye düz satır olur
      if (list.ordered && Number(list.start) !== 1) {
        const html = list.items.map((it: any, i: number) => {
          const body = marked.parser(it.tokens.map((t: any) => (t.type === 'text' ? { ...t, type: 'paragraph' } : t)));
          return body.replace(/^<p>/, `<p>${it.raw.match(/^\s*(\d+[.)])/)?.[1] || `${Number(list.start) + i}.`} `);
        }).join('');
        parts.push({ raw, html });
        continue;
      }
    }
    parts.push({ raw, html: marked.parser([token]) });
  }
  return parts;
}

const URL_RE = /https?:\/\/[^\s<>]+/g;
function escapeText(text: string): string {
  const esc = (s: string) => s
    .replace(/\\(?=[!-/:-@[-`{-~])/g, '\\\\')
    .replace(/[*`]/g, '\\$&')
    .replace(/(^|[^\p{L}\p{N}])_(?=\S)|_(?=[^\p{L}\p{N}]|$)/gu, (m) => m.replace('_', '\\_'))
    .replace(/~~/g, '\\~\\~')
    .replace(/<(?=[a-z/!?])/gi, '&lt;')
    .replace(/\](?=\()/g, '\\]');
  let out = '';
  let last = 0;
  for (const m of text.matchAll(URL_RE)) {
    out += esc(text.slice(last, m.index)) + m[0];
    last = (m.index || 0) + m[0].length;
  }
  return out + esc(text.slice(last));
}
const ALNUM = /[\p{L}\p{N}]/u;
function wrapMark(text: string, mark: string, prev: string, next: string): string {
  let [, lead, core, trail] = text.match(/^(\s*)([\s\S]*?)(\s*)$/)!;
  if (!core || !/[\p{L}\p{N}]/u.test(core)) return text; // yalnızca noktalama işaretiyse biçim gereksiz
  // "**kabza:**da" ve "Beşe**, 1999**" Markdown'da kalın sayılmaz: noktalama işareti dışarı alınır
  if (!trail && ALNUM.test(next)) {
    const p = core.match(/\s*[^\p{L}\p{N}\s*_\])]+$/u)?.[0];
    if (p && p.length < core.length) { core = core.slice(0, -p.length); trail = p; }
  }
  if (!lead && ALNUM.test(prev)) {
    const p = core.match(/^[^\p{L}\p{N}\s*_[\\]+\s*/u)?.[0];
    if (p && p.length < core.length) { core = core.slice(p.length); lead = p; }
  }
  return `${lead}${mark}${core}${mark}${trail}`;
}

type Seg = { text?: string; image?: { src: string; alt: string }; a: Record<string, any> };
const cleanUrl = (u: string) => u.replace(/\s/g, '%20').replace(/\(/g, '%28').replace(/\)/g, '%29');
type Placed = Seg & { from: number; to: number };
function renderSegs(segs: Placed[], marks: string[], plain: string): string {
  if (!marks.length) {
    return segs.map((s) => {
      if (s.image) return `![${s.image.alt.replace(/[[\]]/g, '').replace(/\s+/g, ' ').trim()}](${cleanUrl(s.image.src)})`;
      const bare = s.a.link && (/^https?:/.test(s.a.link) ? s.a.link === s.text : s.a.link === `mailto:${s.text}`);
      return bare ? s.text! : escapeText(s.text || '');
    }).join('');
  }
  const [mark, ...rest] = marks;
  let out = '';
  for (let i = 0; i < segs.length;) {
    const v = segs[i].a[mark] || false;
    let j = i + 1;
    while (j < segs.length && (segs[j].a[mark] || false) === v) j++;
    const group = segs.slice(i, j);
    let inner = renderSegs(group, rest, plain);
    if (v && mark === 'link') {
      const text = group.map((s) => s.text ?? '').join('');
      if (!(/^https?:/.test(v) ? v === text : v === `mailto:${text}`)) {
        const [, l, core, t] = inner.match(/^(\s*)([\s\S]*?)(\s*)$/)!;
        if (core) inner = `${l}[${core}](${cleanUrl(v)})${t}`;
      }
    } else if (v) {
      inner = wrapMark(inner, mark === 'bold' ? '**' : '*', plain[group[0].from - 1] || '', plain[group[group.length - 1].to] || '');
    }
    out += inner;
    i = j;
  }
  return out;
}
const ORDERS = [['italic', 'bold', 'link'], ['bold', 'italic', 'link'], ['italic', 'link', 'bold'], ['bold', 'link', 'italic'], ['link', 'bold', 'italic'], ['link', 'italic', 'bold']];
function inlineMd(segs: Seg[]): string {
  let pos = 0;
  const placed: Placed[] = segs.map((s) => { const from = pos; pos += s.text?.length ?? 1; return { ...s, from, to: pos }; });
  const plain = segs.map((s) => s.text ?? ' ').join('');
  const used = ['italic', 'bold', 'link'].filter((m) => segs.some((s) => s.a[m]));
  // işaretler hangi sırayla iç içe geçerse en sade yazım çıkıyorsa o kullanılır
  let best: string | null = null;
  for (const o of used.length > 1 ? ORDERS : [used]) {
    const t = renderSegs(placed, o.filter((m) => used.includes(m)), plain);
    if (best === null || t.length < best.length) best = t;
  }
  return (best || '').replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').trim();
}

/** Editör içeriğini (Quill delta) satır satır Markdown'a çevirir. */
export function linesOf(ops: Op[]): Line[] {
  const lines: Line[] = [];
  let segs: Seg[] = [];
  const counters: number[] = [];
  const flush = (attrs: Record<string, any>) => {
    let md = inlineMd(segs);
    segs = [];
    if (attrs.list) {
      const depth = Number(attrs.indent || 0);
      counters.length = Math.min(counters.length, depth + 1);
      counters[depth] = (counters[depth] || 0) + 1;
      if (md) lines.push({ kind: 'list', md: `${'   '.repeat(depth)}${attrs.list === 'ordered' ? `${counters[depth]}.` : '-'} ${md}` });
      return;
    }
    counters.length = 0;
    if (!md) return;
    if (attrs.header) lines.push({ kind: 'block', md: `${'#'.repeat(Math.max(2, Number(attrs.header)))} ${md.replace(/^\*\*([^*]+)\*\*$/, '$1')}` });
    else if (attrs.blockquote) lines.push({ kind: 'quote', md: `> ${md}` });
    else lines.push({ kind: 'p', md: md.replace(/^(#{1,6}(?=\s)|>|[-+](?=\s)|[-=]{3,}\s*$|\|)/, '\\$1') });
  };
  for (const op of ops) {
    const a = op.attributes || {};
    if (typeof op.insert === 'string') {
      const pieces = op.insert.split('\n');
      pieces.forEach((t, i) => {
        if (t) segs.push({ text: t, a });
        if (i < pieces.length - 1) flush(a);
      });
    } else if (op.insert.tzvideo || op.insert.tzraw) {
      if (segs.length) flush({});
      counters.length = 0;
      lines.push({ kind: 'block', md: (op.insert.tzvideo || op.insert.tzraw).md });
    } else if (op.insert.image) {
      segs.push({ image: { src: String(op.insert.image), alt: String(a.alt || '') }, a });
    }
  }
  if (segs.length) flush({});
  return lines;
}

/** Satırları ortak alt dizi ile eşleştirir: şimdiki satır → açılıştaki satır (yoksa -1). */
function matchLines(before: string[], now: string[]): number[] {
  const map = new Array<number>(now.length).fill(-1);
  let s = 0;
  while (s < before.length && s < now.length && before[s] === now[s]) { map[s] = s; s++; }
  let eb = before.length - 1;
  let en = now.length - 1;
  while (eb >= s && en >= s && before[eb] === now[en]) { map[en] = eb; eb--; en--; }
  const n = eb - s + 1;
  const m = en - s + 1;
  if (n <= 0 || m <= 0 || n * m > 9_000_000) return map;
  const w = m + 1;
  const t = new Uint16Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
    t[i * w + j] = before[s + i] === now[s + j] ? t[(i + 1) * w + j + 1] + 1 : Math.max(t[(i + 1) * w + j], t[i * w + j + 1]);
  }
  for (let i = 0, j = 0; i < n && j < m;) {
    if (before[s + i] === now[s + j]) { map[s + j] = s + i; i++; j++; }
    else if (t[(i + 1) * w + j] >= t[i * w + j + 1]) i++;
    else j++;
  }
  return map;
}

export type Baseline = { md: string; parts: Part[]; lines: string[]; ranges: Array<[number, number]> };

/** Açılıştaki metnin bölüm ↔ satır eşlemesi. partOps: her bölümün editöre verilen içeriği. */
export function makeBaseline(md: string, parts: Part[], partOps: Op[][]): Baseline {
  const lines: string[] = [];
  const ranges: Array<[number, number]> = [];
  parts.forEach((_p, i) => {
    const start = lines.length;
    for (const l of linesOf(partOps[i])) lines.push(l.md);
    ranges.push([start, lines.length]);
  });
  return { md, parts, lines, ranges };
}

/** Kaydedilecek Markdown. Değişmeyen bölümler özgün metinden alınır. */
export function toMarkdown(ops: Op[], base: Baseline | null): string {
  const now = linesOf(ops);
  if (!base) return joinLines(now);
  if (now.length === base.lines.length && now.every((l, i) => l.md === base.lines[i])) return base.md;

  const map = matchLines(base.lines, now.map((l) => l.md));
  const startsAt = new Map<number, number>(); // açılış satırı → bölüm
  base.ranges.forEach(([a, b], i) => { if (b > a) startsAt.set(a, i); });
  const out: Array<{ text: string; kind: Line['kind']; part?: number }> = [];
  for (let j = 0; j < now.length;) {
    const part = map[j] >= 0 ? startsAt.get(map[j]) : undefined;
    if (part !== undefined) {
      const [a, b] = base.ranges[part];
      let ok = true;
      for (let k = 0; k < b - a; k++) if (map[j + k] !== a + k) { ok = false; break; }
      if (ok) {
        out.push({ text: base.parts[part].raw, kind: 'block', part });
        j += b - a;
        continue;
      }
    }
    out.push({ text: now[j].md, kind: now[j].kind });
    j++;
  }
  let md = '';
  out.forEach((cur, i) => {
    const next = out[i + 1];
    if (cur.part !== undefined && next?.part !== undefined) {
      // araya bir şey girmediyse özgün boşluklar korunur
      let between = '';
      let p = cur.part + 1;
      while (p < next.part && base.ranges[p][0] === base.ranges[p][1]) between += base.parts[p++].raw;
      if (p === next.part) { md += cur.text + between; return; }
    }
    md += cur.text.replace(/\s+$/, '');
    if (!next) return;
    if (cur.kind === 'list' && next.kind === 'list') md += '\n';
    else if (cur.kind === 'quote' && next.kind === 'quote') md += '\n>\n';
    else md += '\n\n';
  });
  return md.trim();
}
function joinLines(lines: Line[]): string {
  return lines.map((l, i) => {
    const n = lines[i + 1];
    if (!n) return l.md;
    return l.md + (l.kind === 'list' && n.kind === 'list' ? '\n' : l.kind === 'quote' && n.kind === 'quote' ? '\n>\n' : '\n\n');
  }).join('').trim();
}
