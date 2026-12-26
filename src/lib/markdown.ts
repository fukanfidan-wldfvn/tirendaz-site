import { marked } from 'marked';
import { reserveImageSpace } from './image-size';
import sanitizeHtml from 'sanitize-html';
import { isCaption } from './captions';

export interface TocItem {
  id: string;
  text: string;
  level: number;
}

export interface GlossaryTerm {
  term: string;
  definition: string;
}

function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/â/g, 'a')
    .replace(/î/g, 'i')
    .replace(/û/g, 'u')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

function escapeAttr(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}


// Dipnotlar: metindeki [18] / [[18]](#_ftn18) işaretlerinin üzerine gelince dipnot metni görünsün.
// Dipnot tanımları satır başında "[18] …", "[[18]](#…) …", "18) …" ya da "18. …" biçiminde olur.
const FN_DEF = /^\s*(?:\[\[(\d{1,3})\]\]\([^)]*\)|\[(\d{1,3})\]|(\d{1,3})[.)])\s*(.+)$/;
function plainFootnote(text: string): string {
  return text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[\[(\d+)\]\]\([^)]*\)/g, '[$1]')
    .replace(/\[([^\]]+)\]\(([^)]*)\)/g, '$1')
    .replace(/[*_`]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
function addFootnoteTooltips(md: string): string {
  const lines = md.split('\n');
  const inText = new Set<string>();
  const isDef = (line: string) => FN_DEF.exec(line);
  lines.forEach((line) => {
    const body = isDef(line) ? line.replace(FN_DEF, '$4') : line;
    for (const m of body.matchAll(/\[\[?(\d{1,3})\]\]?/g)) inText.add(m[1]);
  });
  const defs = new Map<string, string>();
  lines.forEach((line, idx) => {
    if (idx < lines.length * 0.3) return; // dipnotlar yazının sonlarında olur
    const m = isDef(line);
    if (!m) return;
    const n = m[1] || m[2] || m[3];
    if (!inText.has(n)) return; // numaralı listeleri dipnot sanmamak için: metinde [n] işareti olmalı
    const txt = plainFootnote(m[4]);
    if (txt.length >= 2) defs.set(n, txt.length > 600 ? txt.slice(0, 597) + '…' : txt);
  });
  if (!defs.size) return md;
  const tip = (n: string) =>
    `<span class="fn-ref" tabindex="0">[${n}]<span class="fn-tip">${escapeAttr(defs.get(n) || '')}</span></span>`;
  return lines.map((line) => {
    const def = isDef(line);
    let head = '';
    let body = line;
    if (def) { // tanım satırının kendi numarasına dokunma
      const cut = line.length - def[4].length;
      head = line.slice(0, cut);
      body = line.slice(cut);
    }
    body = body
      .replace(/\[\[(\d{1,3})\]\]\(\s*[^)]*\)/g, (all, n) => (defs.has(n) ? tip(n) : all))
      .replace(/\[(\d{1,3})\](?!\(|:)/g, (all, n) => (defs.has(n) ? tip(n) : all));
    return head + body;
  }).join('\n');
}

export function extractYouTubeId(text: string): string | null {
  if (!text) return null;
  const m = text.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|v\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i);
  return m ? m[1] : null;
}

// Fotoğraf altı açıklamalarını işaretler (italik ve küçük yazılır; biçim makaleler/[slug].astro içinde)
const PLAIN = (html: string) => html.replace(/<span class="fn-tip">[\s\S]*?<\/span>/g, '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').trim();
function hintOf(html: string, afterImage: boolean) {
  const all = PLAIN(html).length;
  const inside = (tag: string) => [...html.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'g'))].reduce((n, m) => n + PLAIN(m[1]).length, 0) >= all - 3;
  return { afterImage, bold: inside('strong'), italic: inside('em') };
}
function markCaptions(html: string): string {
  // Fotoğrafla aynı paragrafa yazılmış satır, fotoğraftan hemen sonra paragrafsız kalır
  const out = html.replace(/(<\/figure>)((?:(?!<\/?(?:p|figure|div|h[1-6]|ul|ol|table|blockquote)\b)[\s\S])+)(<p><\/p>)/g, (full, fig: string, tail: string) => {
    if (!PLAIN(tail)) return full;
    const body = tail.replace(/^(?:\s|<br\s*\/?>)+/, '');
    return isCaption(PLAIN(tail), hintOf(tail, true)) ? `${fig}<p class="photo-cap">${body}</p>` : `${fig}<p>${body}</p>`;
  });
  return out.replace(/<p>([\s\S]*?)<\/p>/g, (full, inner: string, at: number) => {
    if (!PLAIN(inner)) return full;
    const near = out.slice(Math.max(0, at - 80), at).replace(/(?:\s|<p><\/p>)+$/, '').endsWith('</figure>');
    return isCaption(PLAIN(inner), hintOf(inner, near)) ? `<p class="photo-cap">${inner}</p>` : full;
  });
}

// Dipnot numarası ↔ dipnot metni bağlantıları: hedefleri eksikti, tıklayınca bir yere gitmiyordu
function linkFootnotes(html: string): string {
  const used = new Set<string>();
  let out = html.replace(/<a href="[^"#]*#_(ftn|edn)(ref)?(\d+)"/g, (_m, kind: string, ref: string | undefined, n: string) => {
    const id = `_${kind}${ref ? '' : 'ref'}${n}`;
    const mark = used.has(id) ? '' : ` id="${id}"`;
    used.add(id);
    return `<a href="#_${kind}${ref || ''}${n}"${mark}`;
  });
  // Metindeki işaret açıklama kutulu ise (fn-ref) geri dönüş hedefi odur
  for (const m of [...out.matchAll(/<a href="#(_(?:ftn|edn)ref(\d+))"/g)]) {
    if (used.has(m[1])) continue;
    used.add(m[1]);
    out = out.replace(new RegExp(`<span class="fn-ref" tabindex="0">(?=\\[${m[2]}\\])`), `<span class="fn-ref" id="${m[1]}" tabindex="0">`);
  }
  // Hâlâ karşılığı olmayanlar düz yazıya döner
  return out.replace(/<a href="#(_(?:ftn|edn)(?:ref)?\d+)"[^>]*>([\s\S]*?)<\/a>/g, (full, id: string, text: string) => (out.includes(` id="${id}"`) ? full : text));
}

// Dipnotlar ve kaynakça bazı yazılarda satır satır yazılmış, ama tek paragraf sayılıp yan yana diziliyordu.
// Çoğu satırı numarayla başlayan ya da (yıl) içeren paragraflar satırlarına ayrılır.
function splitListLines(html: string): string {
  return html.replace(/<p>((?:(?!<\/p>)[\s\S])*?\n(?:(?!<\/p>)[\s\S])*?)<\/p>/g, (full, inner: string) => {
    const lines = inner.split('\n').map((l) => l.trim()).filter(Boolean);
    const plain = lines.map((l) => PLAIN(l));
    const numbered = plain.filter((l) => /^(?:\[\d{1,3}\]|\(?\d{1,3}[.)])\s*\S/.test(l)).length;
    const cited = plain.filter((l) => /\((?:[^()]*\b(?:1[0-9]|20)\d{2}[^()]*|n\.d\.)\)/.test(l)).length;
    if (lines.length < 2 || !((numbered >= 2 && numbered >= lines.length * 0.6) || (lines.length >= 4 && cited >= lines.length * 0.6))) return full;
    // satır ortasında açılıp kapanmayan etiket varsa dokunma
    if (lines.some((l) => (l.match(/<(?!\/|br|img)[a-z]/g) || []).length !== (l.match(/<\//g) || []).length)) return full;
    return lines.map((l) => `<p class="list-line">${l.replace(/<br\s*\/?>$/, '')}</p>`).join('\n');
  });
}

export function renderArticleMarkdown(
  md: string,
  glossary: GlossaryTerm[] = [],
  lang: string = 'tr'
): { html: string; toc: TocItem[] } {
  const toc: TocItem[] = [];

  // Convert standalone YouTube links or [Videoyu İzle](youtube-url) into responsive embedded players
  const preMd = addFootnoteTooltips(md || '')
    .replace(/\[[^\]]*\]\(((?:https?:)?\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})[^)]*)\)/gi, (_m, _url, id) => {
      return `\n\n<div class="video-embed"><iframe src="https://www.youtube-nocookie.com/embed/${id}" title="YouTube video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>\n\n`;
    })
    .replace(/(^|\n)(https?:\/\/(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{11})[^\s]*)(?=\n|$)/gi, (_m, pre, _url, id) => {
      return `${pre}\n<div class="video-embed"><iframe src="https://www.youtube-nocookie.com/embed/${id}" title="YouTube video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>\n`;
    });

  // Dailymotion gömülü oynatıcısı istekleri reddediyor (403). Video kendi sayfasında açıldığı için
  // boş kutu yerine kapak resmi + oynat düğmesi gösterilir; tıklanınca video yeni sekmede açılır.
  const dmLabel = lang === 'tr' ? 'Videoyu izle (Dailymotion) ↗' : 'Watch the video (Dailymotion) ↗';
  const dmEmbed = (id: string) =>
    `\n\n<div class="video-embed video-card"><a href="https://www.dailymotion.com/video/${id}" target="_blank" rel="noopener"><img src="https://www.dailymotion.com/thumbnail/video/${id}" alt="" loading="lazy" decoding="async"><span class="video-play">▶</span><span class="video-label">${dmLabel}</span></a></div>\n\n`;
  const preMd2 = preMd
    .replace(/\[[^\]]*\]\(((?:https?:)?\/\/(?:www\.)?dailymotion\.com\/(?:swf\/(?:video\/)?|video\/|embed\/video\/)([a-z0-9]+)[^)]*)\)/gi, (_m, _url, id) => dmEmbed(id))
    .replace(/(^|\n)https?:\/\/(?:www\.)?dailymotion\.com\/(?:swf\/(?:video\/)?|video\/|embed\/video\/)([a-z0-9]+)[^\s]*(?=\n|$)/gi, (_m, pre, id) => pre + dmEmbed(id))
    // Flickr videoları: [Başlık](https://www.flickr.com/photos/<kullanıcı>/<id>/player/) → gömülü oynatıcı
    .replace(/\[[^\]]*\]\(https?:\/\/(?:www\.)?flickr\.com\/photos\/([\w@-]+)\/(\d+)\/player\/?\)/gi, (_m, user, id) =>
      `\n\n<div class="video-embed"><iframe src="https://embedr.flickr.com/photos/${id}" title="Flickr video" allow="autoplay; fullscreen" allowfullscreen loading="lazy"></iframe></div>\n\n<p class="video-ext"><a href="https://www.flickr.com/photos/${user}/${id}/" target="_blank" rel="noopener">Video açılmazsa Flickr’da izleyin ↗</a></p>\n\n`);

  const renderer = new marked.Renderer();
  renderer.heading = ({ text, depth }) => {
    const cleanText = text.replace(/<[^>]+>/g, '').trim();
    const id = slugifyHeading(cleanText) || `section-${toc.length + 1}`;
    if (depth === 2 || depth === 3) {
      toc.push({ id, text: cleanText, level: depth });
    }
    return `<h${depth} id="${id}">${text}</h${depth}>\n`;
  };

  renderer.image = ({ href, title, text }) => {
    const okSrc = /^(https?:\/\/|\/(?!\/))/i.test((href || '').trim());
    const safeHref = okSrc ? escapeAttr((href || '').trim()) : '';
    const safeAlt = escapeAttr(text || title || '');
    return `<figure class="inline-figure" data-lightbox-src="${safeHref}" data-lightbox-cap="${safeAlt}">
      <img src="${safeHref}" alt="${safeAlt}" loading="lazy" decoding="async" />
      ${safeAlt ? `<figcaption><span>${safeAlt}</span><span class="zoom-hint">${lang === 'tr' ? 'Büyüt' : 'Enlarge'}</span></figcaption>` : ''}
    </figure>`;
  };

  const rawHtml = marked.parse(preMd2, { renderer, async: false }) as string;

  // Strict OWASP XSS Sanitization (allowing only safe youtube-nocookie iframes)
  let safeHtml = sanitizeHtml(rawHtml, {
    allowedTags: [
      'h2', 'h3', 'h4', 'p', 'br', 'strong', 'em', 'blockquote',
      'ul', 'ol', 'li', 'a', 'figure', 'figcaption', 'img', 'span',
      'table', 'thead', 'tbody', 'tr', 'th', 'td', 'hr', 'code', 'pre',
      'div', 'iframe'
    ],
    allowedAttributes: {
      a: ['href', 'title', 'target', 'rel'],
      img: ['src', 'alt', 'loading', 'decoding', 'width', 'height'],
      figure: ['class', 'data-lightbox-src', 'data-lightbox-cap'],
      div: ['class'],
      p: ['class'],
      iframe: ['src', 'title', 'allow', 'allowfullscreen', 'loading'],
      span: ['class', 'tabindex'],
      h2: ['id'],
      h3: ['id'],
      h4: ['id'],
    },
    allowedIframeHostnames: ['www.youtube-nocookie.com', 'www.youtube.com', 'player.vimeo.com', 'www.dailymotion.com', 'www.flickr.com', 'embedr.flickr.com'],
    allowedSchemes: ['http', 'https', 'mailto'],
    transformTags: {
      a: (tagName, attribs) => {
        // "en.wikipedia.org/…" gibi başında https:// olmayan adresler site içi sanılıyordu
        if (/^[a-z0-9-]+(\.[a-z0-9-]+)+\//i.test(attribs.href || '')) attribs.href = 'https://' + attribs.href;
        // adrese yapışmış Türkçe ek: www.tirendaz.com’da
        attribs.href = (attribs.href || '').replace(/^(https?:\/\/(?:www\.)?tirendaz\.com)(?:[’']|%E2%80%99)[^/]*/i, '$1');
        if (attribs.target === '_blank') attribs.rel = 'noopener noreferrer';
        return { tagName, attribs };
      },
    },
  });

  safeHtml = splitListLines(linkFootnotes(markCaptions(safeHtml)));

  // Inject interactive archery glossary tooltips on first occurrence per term (only inside <p> text)
  for (const item of glossary) {
    if (!item.term || item.term.length < 3) continue;
    const escapedTerm = item.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(?<!<[^>]*)\\b(${escapedTerm})\\b`, 'i');
    let replaced = false;
    safeHtml = safeHtml.replace(/<p>([\s\S]*?)<\/p>/g, (full, inner) => {
      if (replaced || !regex.test(inner)) return full;
      replaced = true;
      const tipHtml = `<span class="glossary-term" tabindex="0">$1<span class="glossary-tip"><strong>${escapeAttr(item.term)}</strong>: ${escapeAttr(item.definition)}</span></span>`;
      return `<p>${inner.replace(regex, tipHtml)}</p>`;
    });
  }

  return { html: reserveImageSpace(safeHtml), toc };
}

export function buildApa7Citation(params: {
  authorName: string;
  publishedAt: string;
  title: string;
  url: string;
  lang: string;
}): string {
  const year = (params.publishedAt || '2026').slice(0, 4);
  const author = params.authorName || 'Tirendâz Geleneksel Türk Okçuluğu';
  return `${author}. (${year}). ${params.title}. Tirendâz. ${params.url}`;
}
