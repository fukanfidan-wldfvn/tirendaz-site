// Makale düzenleme sayfasının tarayıcı tarafı: görsel editör, fotoğraf/video ekleme, Word/PDF aktarma, yazıyı koruma.
import Quill from 'quill';
import 'quill/dist/quill.snow.css';
import {
  linesOf, makeBaseline, rawOp, splitMarkdown, toMarkdown, videoMarkdown, videoOp, videoUrlOf, youTubeIdOf,
  type Baseline, type Op,
} from '../lib/editor-markdown';
import { isCaption } from '../lib/captions';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;
const Delta = Quill.import('delta') as any;
const BlockEmbed = Quill.import('blots/block/embed') as any;

class VideoCard extends BlockEmbed {
  static blotName = 'tzvideo';
  static tagName = 'div';
  static className = 'tz-video';
  static create(value: { md: string; url: string }) {
    const node = super.create() as HTMLElement;
    node.contentEditable = 'false';
    node.dataset.md = value.md;
    node.dataset.url = value.url;
    const id = youTubeIdOf(value.url);
    if (id && /youtu/i.test(value.url)) {
      const img = document.createElement('img');
      img.src = `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
      img.alt = '';
      node.append(img);
    }
    const box = document.createElement('div');
    const strong = document.createElement('strong');
    strong.textContent = '▶ Video';
    const small = document.createElement('span');
    small.textContent = value.url;
    box.append(strong, small);
    node.append(box, removeButton(node));
    return node;
  }
  static value(node: HTMLElement) { return { md: node.dataset.md || '', url: node.dataset.url || '' }; }
}
class RawCard extends BlockEmbed {
  static blotName = 'tzraw';
  static tagName = 'div';
  static className = 'tz-raw';
  static create(value: { md: string; label: string }) {
    const node = super.create() as HTMLElement;
    node.contentEditable = 'false';
    node.dataset.md = value.md;
    node.dataset.label = value.label;
    const strong = document.createElement('strong');
    strong.textContent = value.label;
    node.append(strong);
    if (!/^Fotoğraf albümü|^Ayırıcı/.test(value.label)) {
      const pre = document.createElement('span');
      pre.textContent = value.md.length > 220 ? value.md.slice(0, 220) + '…' : value.md;
      const edit = document.createElement('button');
      edit.type = 'button';
      edit.textContent = 'Düzenle';
      edit.addEventListener('click', () => editRaw(node));
      node.append(pre, edit);
    }
    node.append(removeButton(node));
    return node;
  }
  static value(node: HTMLElement) { return { md: node.dataset.md || '', label: node.dataset.label || '' }; }
}
function removeButton(node: HTMLElement) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'tz-x';
  b.textContent = 'Kaldır';
  b.addEventListener('click', () => {
    const blot = Quill.find(node) as any;
    if (blot) quill.deleteText(quill.getIndex(blot), 1, 'user');
  });
  return b;
}
Quill.register({ 'formats/tzvideo': VideoCard, 'formats/tzraw': RawCard }, true);

const host = $('quillEditor')!;
const hidden = $<HTMLTextAreaElement>('f_content')!;
const form = $<HTMLFormElement>('articleForm')!;
const langSel = $<HTMLSelectElement>('f_lang')!;

const quill: any = new Quill(host, {
  theme: 'snow',
  placeholder: 'Yazınızı buraya yazın, Word’den yapıştırın ya da yukarıdan dosya aktarın…',
  formats: ['header', 'bold', 'italic', 'blockquote', 'list', 'indent', 'link', 'image', 'tzvideo', 'tzraw'],
  modules: {
    toolbar: { container: '#edToolbar', handlers: { image: () => pickImages(false), video: addVideo, album: () => pickImages(true), link: addLink } },
    uploader: { mimetypes: ['image/png', 'image/jpeg', 'image/webp'], handler: (_r: any, files: File[]) => insertFiles(files, false) },
    history: { delay: 800, maxStack: 200, userOnly: true },
  },
});
// Quill bilinen düğmelere simge koyuyor; bunlar yazıyla daha anlaşılır
for (const [c, label] of [['image', 'Fotoğraf'], ['video', 'Video'], ['album', 'Albüm']]) document.querySelector(`#edToolbar .ql-${c}`)!.textContent = label;
// Editör genişliği dar olduğunda büyük albümler yavaşlamasın
new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach((n) => {
  if (n instanceof HTMLElement) (n.tagName === 'IMG' ? [n as HTMLImageElement] : [...n.querySelectorAll('img')]).forEach((i) => { i.loading = 'lazy'; });
}))).observe(quill.root, { childList: true, subtree: true });

/* ---------- metni editöre alma ---------- */
const endsLine = (ops: Op[]) => { const l = ops[ops.length - 1]; return !l || (typeof l.insert === 'string' ? l.insert.endsWith('\n') : !!(l.insert.tzvideo || l.insert.tzraw)); };
function opsFromHtml(html: string): Op[] {
  const ops: Op[] = quill.clipboard.convert({ html }).ops.slice();
  if (ops.length && !endsLine(ops)) ops.push({ insert: '\n' });
  return ops;
}
let baseline: Baseline | null = null;
function loadMarkdown(md: string) {
  const parts = splitMarkdown(md);
  const partOps = parts.map((p) => (p.empty ? [] : p.op ? [p.op] : opsFromHtml(p.html || '')));
  quill.setContents(new Delta(partOps.flat()), 'silent');
  baseline = makeBaseline(md, parts, partOps);
  // Quill içeriği alırken bazı şeyleri değiştirebilir; "dokunulmadı" ölçüsü editörün gerçek ilk halidir
  const real = linesOf(quill.getContents().ops).map((l) => l.md);
  if (real.length === baseline.lines.length) baseline.lines = real;
  lineBelow();
}
/** Yazı video ya da kartla bitiyorsa altına yazılabilsin diye boş satır bırakır. */
function lineBelow() {
  const last = quill.getLines().pop();
  if (last && ['tzvideo', 'tzraw'].includes(last.statics.blotName)) quill.insertText(quill.getLength(), '\n', 'silent');
}
const currentMarkdown = () => toMarkdown(quill.getContents().ops, baseline);

const original = hidden.value;
if (original.trim()) loadMarkdown(original);
quill.history.clear();

/* ---------- bildirim ---------- */
const toastEl = $('edToast')!;
let toastTimer: any;
export function toast(text: string, bad = false, ms = 5000) {
  toastEl.textContent = text;
  toastEl.className = 'ed-toast show' + (bad ? ' bad' : '');
  clearTimeout(toastTimer);
  if (ms) toastTimer = setTimeout(() => { toastEl.className = 'ed-toast'; }, ms);
}

/* ---------- fotoğraf yükleme (büyük fotoğraflar önce küçültülür) ---------- */
async function shrink(file: File): Promise<File> {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    if (k === 1 && file.size < 900_000 && file.type !== 'image/webp') return file; // WebP, PDF'e girebilsin diye JPEG'e çevrilir
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    const g = c.getContext('2d')!;
    const png = file.type === 'image/png';
    if (!png) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
    g.drawImage(bmp, 0, 0, c.width, c.height);
    let blob = await new Promise<Blob | null>((r) => c.toBlob(r, png ? 'image/png' : 'image/jpeg', 0.86));
    if (png && blob && blob.size > 2_500_000) {
      g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.86));
    }
    return blob && (blob.size < file.size || file.type === 'image/webp') ? new File([blob], file.name, { type: blob.type }) : file;
  } catch { return file; }
}
export async function upload(file: File): Promise<string> {
  const fd = new FormData();
  fd.append('file', await shrink(file));
  let res: Response;
  try { res = await fetch('/api/admin/upload', { method: 'POST', body: fd }); } catch { throw new Error('Sunucuya ulaşılamadı.'); }
  if (res.status === 401) throw new Error('Oturumunuz kapanmış. Başka bir sekmede yeniden giriş yapıp tekrar deneyin; yazınız duruyor.');
  const d = await res.json().catch(() => ({}));
  if (!d.ok || !d.url) throw new Error(d.error || 'Fotoğraf yüklenemedi.');
  return d.url;
}
function choose(multiple: boolean): Promise<File[]> {
  return new Promise((r) => {
    const i = document.createElement('input');
    i.type = 'file'; i.accept = 'image/jpeg,image/png,image/webp'; i.multiple = multiple;
    i.onchange = () => r([...(i.files || [])]);
    i.click();
  });
}
async function pickImages(album: boolean) { insertFiles(await choose(true), album); }
async function insertFiles(files: File[], album: boolean) {
  if (!files.length) return;
  let at = (quill.getSelection() || { index: quill.getLength() - 1 }).index;
  // satır ortasındaysa fotoğraf paragrafın altına gelsin
  const [line, off] = quill.getLine(at);
  if (line && off > 0) at = at - off + line.length();
  const urls: string[] = [];
  for (const [n, f] of files.entries()) {
    toast(`Fotoğraf yükleniyor (${n + 1} / ${files.length})…`, false, 0);
    try { urls.push(await upload(f)); } catch (e) { toast(`${f.name}: ${(e as Error).message}`, true, 9000); if (!urls.length) return; break; }
  }
  const d = new Delta().retain(Math.min(at, quill.getLength()));
  if (at >= quill.getLength()) d.insert('\n');
  if (album) d.insert(rawOp('<div class="photo-grid">', 'Fotoğraf albümü başlıyor').insert);
  for (const u of urls) d.insert({ image: u }).insert('\n');
  if (album) d.insert(rawOp('</div>', 'Fotoğraf albümü bitti').insert);
  quill.updateContents(d, 'user');
  toast(album ? 'Albüm eklendi.' : 'Fotoğraf eklendi. Açıklama yazmak için fotoğrafa tıklayın.');
}

/* ---------- pencereler ---------- */
const dlg = $<HTMLDialogElement>('edDialog')!;
type Field = { label: string; value?: string; multi?: boolean; hint?: string; placeholder?: string };
function ask(title: string, f: Field, extra?: { label: string; run: () => void }, preview?: string): Promise<string | null> {
  dlg.replaceChildren();
  const h = document.createElement('h2'); h.textContent = title;
  const label = document.createElement('label'); label.className = 'fl'; label.textContent = f.label;
  const inp = document.createElement(f.multi ? 'textarea' : 'input') as HTMLInputElement;
  if (f.multi) (inp as any).rows = 8; else inp.type = 'text';
  inp.value = f.value || ''; inp.placeholder = f.placeholder || ''; inp.id = 'edDialogInput'; label.htmlFor = inp.id;
  const hint = document.createElement('p'); hint.className = 'ed-hint'; hint.textContent = f.hint || '';
  const row = document.createElement('div'); row.className = 'ed-dialog-actions';
  const btn = (t: string, c: string) => { const b = document.createElement('button'); b.type = 'button'; b.className = c; b.textContent = t; return b; };
  const ok = btn('Tamam', 'btn btn-primary'); const no = btn('Vazgeç', 'btn');
  if (extra) { const x = btn(extra.label, 'btn btn-danger'); x.style.marginRight = 'auto'; x.onclick = () => { dlg.close(''); extra.run(); }; row.append(x); }
  row.append(no, ok);
  dlg.append(h);
  if (preview) { const im = document.createElement('img'); im.src = preview; im.alt = ''; dlg.append(im); }
  dlg.append(label, inp, hint, row);
  return new Promise((r) => {
    let done = false;
    ok.onclick = () => { done = true; dlg.close(); };
    no.onclick = () => dlg.close();
    inp.onkeydown = (e) => { if (e.key === 'Enter' && !f.multi) { e.preventDefault(); ok.click(); } };
    dlg.onclose = () => r(done ? inp.value : null);
    dlg.showModal();
    inp.focus();
  });
}
async function addVideo() {
  const at = (quill.getSelection() || { index: quill.getLength() - 1 }).index;
  const v = (await ask('Video ekle', { label: 'YouTube adresi', placeholder: 'https://www.youtube.com/watch?v=…', hint: 'Videonun sayfasını açıp adres çubuğundaki adresi buraya yapıştırın.' }))?.trim();
  if (!v) return;
  if (!videoUrlOf(v)) { toast('Bu bir YouTube video adresi gibi görünmüyor.', true, 8000); return; }
  const [line, off] = quill.getLine(at);
  const pos = line && off > 0 ? at - off + line.length() : at;
  const d = new Delta().retain(Math.min(pos, quill.getLength()));
  quill.updateContents(d.insert(videoOp(videoMarkdown(v, langSel.value)).insert), 'user');
}
async function addLink() {
  const sel = quill.getSelection();
  if (!sel || !sel.length) { toast('Önce bağlantı olacak kelimeleri seçin.', true); return; }
  const cur = quill.getFormat(sel).link as string | undefined;
  let v = (await ask('Bağlantı', { label: 'Adres', value: cur || '', placeholder: 'https://…', hint: 'Sitenin içindeki bir yazı için adres çubuğundaki adresi yapıştırabilirsiniz.' }, cur ? { label: 'Bağlantıyı kaldır', run: () => quill.formatText(sel.index, sel.length, 'link', false, 'user') } : undefined))?.trim();
  if (!v) return;
  if (/^[\w-]+(\.[\w-]+)+/.test(v)) v = `https://${v}`;
  if (v.startsWith(location.origin)) v = v.slice(location.origin.length) || '/';
  quill.formatText(sel.index, sel.length, 'link', v, 'user');
}
async function editRaw(node: HTMLElement) {
  const v = await ask(node.dataset.label || 'İçerik', { label: 'Kaynak metin', value: node.dataset.md, multi: true, hint: 'Tablolarda sütunlar | işaretiyle ayrılır.' });
  if (v === null || v === node.dataset.md) return;
  const i = quill.getIndex(Quill.find(node));
  const d = new Delta().retain(i).delete(1);
  if (v.trim()) d.insert(rawOp(v.trim(), node.dataset.label || 'Özel içerik').insert);
  quill.updateContents(d, 'user');
}
quill.root.addEventListener('click', async (e: MouseEvent) => {
  const img = e.target as HTMLImageElement;
  if (img.tagName !== 'IMG' || img.closest('.tz-video')) return;
  const i = quill.getIndex(Quill.find(img));
  const v = await ask('Fotoğraf', { label: 'Fotoğrafın açıklaması', value: img.getAttribute('alt') || '', placeholder: 'Resim 1: Kurulu olmayan bir Osmanlı-Türk yayı', hint: 'Sitede fotoğrafın altında italik yazılır. Boş bırakabilirsiniz.' },
    { label: 'Fotoğrafı kaldır', run: () => quill.deleteText(i, 1, 'user') }, img.src);
  if (v !== null) quill.formatText(i, 1, 'alt', v.trim() || false, 'user');
});

/* ---------- yapıştırma: video adresi karta döner, gömülü resimler yüklenir ---------- */
async function tidy() {
  for (const line of quill.getLines()) {
    const text: string = line.domNode.textContent.trim();
    if (line.statics.blotName !== 'block' || !text || line.domNode.querySelector('img')) continue;
    if (/^https?:\/\/\S+$/.test(text) && videoUrlOf(text)) {
      const i = quill.getIndex(line);
      quill.updateContents(new Delta().retain(i).delete(line.length()).insert(videoOp(videoMarkdown(text, langSel.value)).insert), 'user');
      return;
    }
  }
  for (const img of quill.root.querySelectorAll('img[src^="data:"]:not([data-busy])') as NodeListOf<HTMLImageElement>) {
    img.dataset.busy = '1';
    try {
      const blob = await (await fetchData(img.src));
      const url = await upload(new File([blob], 'yapistirilan', { type: blob.type }));
      const blot = Quill.find(img);
      if (blot) { const i = quill.getIndex(blot); quill.updateContents(new Delta().retain(i).delete(1).insert({ image: url }), 'user'); }
    } catch (e) { toast((e as Error).message, true, 9000); }
  }
}
async function fetchData(src: string): Promise<Blob> {
  const m = src.match(/^data:([^;,]+);base64,(.*)$/s);
  if (!m) throw new Error('Yapıştırılan fotoğraf okunamadı. Fotoğraf düğmesiyle ekleyin.');
  return new Blob([Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0))], { type: m[1] });
}

/* ---------- Word / PDF aktarma ---------- */
function tableToMarkdown(table: HTMLTableElement): string {
  const rows = [...table.rows].map((r) => [...r.cells].map((c) => (c.textContent || '').replace(/\s+/g, ' ').replace(/\|/g, '\\|').trim()));
  const w = Math.max(...rows.map((r) => r.length), 1);
  const line = (r: string[]) => `| ${Array.from({ length: w }, (_, i) => r[i] || ' ').join(' | ')} |`;
  return [line(rows[0] || []), `|${' --- |'.repeat(w)}`, ...rows.slice(1).map(line)].join('\n');
}
type Imported = { ops: Op[]; title: string; author: { id: number; name: string } | null };
function opsFromDocument(html: string, fileName: string): Imported {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  // Word dipnotları: metinde [1], yazının sonunda "[1] …"
  doc.querySelectorAll('a[href^="#footnote-"], a[href^="#endnote-"]').forEach((a) => {
    const back = /-ref-/.test(a.getAttribute('href') || '');
    if (back) { a.remove(); return; }
    const n = (a.textContent || '').replace(/\D/g, '');
    (a.closest('sup') || a).replaceWith(doc.createTextNode(`[${n}]`));
  });
  doc.querySelectorAll('li[id^="footnote-"], li[id^="endnote-"]').forEach((li) => {
    const list = li.parentElement!;
    const p = doc.createElement('p');
    p.textContent = `[${[...list.children].indexOf(li) + 1}] ${(li.textContent || '').trim()}`;
    p.dataset.fn = '1';
    li.replaceWith(p);
  });
  doc.querySelectorAll('ol, ul').forEach((l) => { if (l.querySelector(':scope > p[data-fn]')) l.replaceWith(...l.childNodes); });
  doc.querySelectorAll('img').forEach((i) => { if (/^Görsel \d+$/.test(i.alt)) i.removeAttribute('alt'); });
  const text = (e: Element | undefined) => (e?.textContent || '').replace(/\s+/g, ' ').trim();
  doc.querySelectorAll('img:not([src]), img[src=""]').forEach((i) => i.remove());
  doc.querySelectorAll('p').forEach((p) => { if (!text(p) && !p.querySelector('img')) p.remove(); });
  // Başlık: belgenin ilk satırı kısaysa odur, değilse dosya adı
  let title = fileName;
  const head = doc.body.firstElementChild || undefined;
  if (head && /^(H[1-3]|P)$/.test(head.tagName) && !head.querySelector('img') && text(head).length <= 140 && !/[.;,:]$/.test(text(head)) && doc.body.children.length > 1) {
    title = text(head);
    head.remove();
  }
  // "Yazan: Ad Soyad" ya da yalnızca kayıtlı bir yazarın adı
  const bare = (n: string) => n.toLocaleLowerCase('tr').replace(/\b(prof|doç|dr|av|yrd)\./g, '').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  let author: Imported['author'] = null;
  for (const p of [...doc.body.children].slice(0, 3)) {
    const t = text(p);
    if (p.tagName !== 'P' || !t || t.length > 90) continue;
    const m = t.match(/^(?:yazan|yazar|hazırlayan|author|written by|by)\s*:?\s+(.{3,70})$/i);
    const name = (m?.[1] || t).trim();
    const opt = [...$<HTMLSelectElement>('f_author')!.options].find((o) => Number(o.value) && bare(o.textContent || '') === bare(name));
    if (opt) { author = { id: Number(opt.value), name: opt.textContent || '' }; p.remove(); break; }
    if (m) { author = { id: 0, name }; break; }
  }
  // Başlık stili kullanılmamış belgede, tek başına duran kısa ve tamamen kalın satırlar ara başlıktır
  if (!doc.querySelector('h1, h2, h3')) {
    for (const p of [...doc.body.children]) {
      const t = text(p);
      const bold = [...p.querySelectorAll('strong')].map((b) => b.textContent || '').join('').replace(/\s+/g, ' ').trim();
      if (p.tagName !== 'P' || !t || t.length > 90 || bold.length < t.length - 1 || /[.;,:]$/.test(t) || p.querySelector('img') || isCaption(t, { bold: true })) continue;
      const h = doc.createElement('h2');
      h.textContent = t;
      p.replaceWith(h);
    }
  }
  doc.querySelectorAll('h1').forEach((h) => { const n = doc.createElement('h2'); n.innerHTML = h.innerHTML; h.replaceWith(n); });
  const ops: Op[] = [];
  let buf = '';
  const flush = () => { if (buf) ops.push(...opsFromHtml(buf)); buf = ''; };
  for (const el of [...doc.body.children]) {
    if (el.tagName === 'TABLE') { flush(); ops.push(rawOp(tableToMarkdown(el as HTMLTableElement), 'Tablo')); } else buf += el.outerHTML;
  }
  flush();
  return { ops, title, author };
}
const docInput = $<HTMLInputElement>('docImportInput');
docInput?.addEventListener('change', async () => {
  const file = docInput.files?.[0];
  if (!file) return;
  if (quill.getText().trim() && !confirm('Editördeki yazı silinip yerine bu dosyadaki yazı gelecek. Devam edilsin mi?')) { docInput.value = ''; return; }
  toast(`“${file.name}” aktarılıyor…`, false, 0);
  const fd = new FormData();
  fd.append('file', file);
  try {
    const res = await fetch('/api/admin/import-doc', { method: 'POST', body: fd });
    const data = await res.json();
    if (!res.ok || !data.ok) { toast(data.error || 'Dosya aktarılamadı.', true, 9000); return; }
    const { ops, title: found, author } = opsFromDocument(data.contentHtml || '', file.name.replace(/\.(docx|pdf)$/i, '').replace(/[_-]+/g, ' ').trim());
    quill.setContents(new Delta(ops), 'user');
    const title = $<HTMLInputElement>('f_title')!;
    if (!title.value.trim()) title.value = found;
    const cover = $<HTMLInputElement>('f_cover')!;
    if (!cover.value.trim() && data.coverImage) { cover.value = data.coverImage; cover.dispatchEvent(new Event('input')); }
    const n = (data.extractedImages || []).length;
    toast(`Aktarıldı: ${linesOf(ops).length} paragraf, ${n} fotoğraf.${author?.id ? ` Yazar: ${author.name}.` : ''}${data.skipped ? ` ${data.skipped} resim aktarılamadı, elle ekleyin.` : ''} Yayınlamadan önce bir göz atın.`, false, 10000);
    if (author) document.dispatchEvent(new CustomEvent('tz:author', { detail: author }));
  } catch { toast('Aktarım sırasında bağlantı koptu.', true, 9000); } finally { docInput.value = ''; }
});

/* ---------- yazıyı koruma: tarayıcıda kopya, kapatırken uyarı ---------- */
const id = $<HTMLInputElement>('f_id')!.value;
const KEY = `tz_makale_${id}`;
const stamp = form.dataset.updated || '';
const names = ['title', 'tldr', 'content_md', 'margin_items_json', 'cover_image', 'cover_caption', 'lang', 'category', 'author_id', 'published_at', 'tags', 'meta_title', 'meta_description', 'focus_keyword'];
const snapshot = () => { const f = new FormData(form); return Object.fromEntries(names.map((n) => [n, String(f.get(n) || '')])); };
const state = () => new URLSearchParams([...new FormData(form)].filter((e): e is [string, string] => typeof e[1] === 'string')).toString();
let saved = '';
let leaving = false;
export const isDirty = () => state() !== saved;
const store = {
  get() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } },
  set(v: any) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* yer yoksa sorun değil */ } },
  del() { try { localStorage.removeItem(KEY); } catch { /* */ } },
};
let t: any;
function changed() {
  clearTimeout(t);
  t = setTimeout(() => {
    const dirty = isDirty();
    $('dirtyMark')!.hidden = !dirty;
    if (dirty) store.set({ at: Date.now(), stamp, data: snapshot() }); else store.del();
    (window as any).__tz?.runSeo?.();
  }, 500);
}
quill.on('text-change', (_d: any, _o: any, source: string) => {
  hidden.value = currentMarkdown();
  if (source === 'user') { tidy(); lineBelow(); }
  changed();
});
form.addEventListener('input', changed);
form.addEventListener('change', changed);
document.addEventListener('tz:changed', changed);

const old = form.dataset.failed === '1' ? null : store.get();
saved = form.dataset.failed === '1' ? '' : state();
// bölüm listesi ve ortak yazarlar sayfanın ikinci betiğinde doluyor: "değişmedi" ölçüsü ondan sonra alınır
document.addEventListener('tz:ui-ready', () => { if (saved) saved = state(); }, { once: true });
if (form.dataset.saved === '1') { store.del(); try { localStorage.removeItem('tz_makale_0'); } catch { /* */ } }
else if (old?.data && JSON.stringify(old.data) !== JSON.stringify(snapshot())) {
  const bar = $('restoreBar')!;
  bar.hidden = false;
  $('restoreText')!.textContent = `Bu sayfada ${new Date(old.at).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' })} tarihinde kaydedilmemiş bir yazı kalmış.`;
  $('restoreYes')!.onclick = () => {
    for (const n of names) { const el = form.elements.namedItem(n) as HTMLInputElement | null; if (el && n !== 'content_md' && old.data[n] !== undefined) { el.value = old.data[n]; if (n === 'lang') el.dispatchEvent(new Event('change')); } }
    const parts = splitMarkdown(old.data.content_md);
    quill.setContents(new Delta(parts.flatMap((p) => (p.empty ? [] : p.op ? [p.op] : opsFromHtml(p.html || '')))), 'user');
    document.dispatchEvent(new Event('tz:reload'));
    bar.hidden = true;
  };
  $('restoreNo')!.onclick = () => { store.del(); bar.hidden = true; };
}
window.addEventListener('beforeunload', (e) => { if (!leaving && isDirty()) { e.preventDefault(); e.returnValue = ''; } });
form.addEventListener('submit', (e) => {
  hidden.value = currentMarkdown();
  if (!hidden.value.trim()) { e.preventDefault(); toast('Yazı boş. Kaydetmek için bir şeyler yazın.', true); return; }
  if (quill.root.querySelector('img[src^="data:"]')) { e.preventDefault(); toast('Bir fotoğraf hâlâ yükleniyor, birkaç saniye sonra tekrar deneyin.', true); return; }
  store.set({ at: Date.now(), stamp, data: snapshot() });
  leaving = true;
  setTimeout(() => { const b = $<HTMLButtonElement>('saveBtn')!; b.disabled = true; b.textContent = 'Kaydediliyor…'; });
});

document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (!$<HTMLButtonElement>('saveBtn')!.disabled) form.requestSubmit(); } });
window.addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });

Object.assign(((window as any).__tz ||= {}), { upload, toast, isDirty, quill, markdown: currentMarkdown, load: loadMarkdown });
document.dispatchEvent(new Event('tz:ready'));
