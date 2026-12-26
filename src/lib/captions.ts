// Fotoğraf altı açıklamalarını tanır. Makale sayfası ve PDF aynı kuralı kullanır;
// sonradan eklenen makalelerde de kendiliğinden çalışır (makaleye özel işaret gerekmez).
//
// Kesin yöntem: fotoğrafın hemen altına "Resim 3: …" / "Şekil 2. …" yazmak,
// açıklamayı *tek yıldız arasına* almak ya da görselin alt metnini doldurmak.

const LABEL = /^(?:resim(?:ler)?|foto(?:ğraf)?|şekil|görsel|tablo|grafik|minyatür|miyatür|çizim|harita|figure|fig|pictures?|pic|photo|image|illustration|table|graph|map)\s*[.:\-–]?\s*\d{1,3}(?!\d)/iu;
const CREDIT = /(?:^|[(\s])(?:foto(?:ğraf(?:lar)?)?|çizim|photos?|photographs?|picture|drawing)\s*:|fotoğrafı çeken|courtesy of|\(picture and/iu;
// Türkçe cümle sonu eki: "… imza attık." açıklama değil, metnin devamıdır
const VERB_END = /(?:[dt][ıiuü]r(?:l[ae]r)?|[dt][ıiuü][kmn]?|yor(?:uz|um|l[ae]r)?|m[ıiuü]ş(?:t[ıiuü]r?)?|[ae]c[ae]ğ[ıi]z?|l[ae]r[ıi]z|[ıiuü]z|eder(?:im|iz)?)[.!]$/iu;

// RESİM, Resim, Image, IMAGE… hepsi aynı biçime iner
const lower = (s: string) => s.replace(/[İI]/g, 'i').toLowerCase();

export interface CaptionHint { afterImage: boolean; bold?: boolean; italic?: boolean }

export function isCaption(raw: string, hint: CaptionHint): boolean {
  const text = raw.replace(/\s+/g, ' ').trim();
  const n = text.length;
  if (n < 5 || n > 700) return false;
  const label = LABEL.exec(lower(text));
  if (label) {
    const rest = text.slice(label[0].length);
    if (/^\s?[a-z]?\.?$/i.test(rest)) return true; // yalnızca "Resim 3" ya da "Şekil 1a"
    if (/^(?:\s?[a-z]|\.[a-z])?['’]/i.test(rest)) return false; // "Resim 3'te görüldüğü gibi…"
    // Etiketten sonra ayraç varsa açıklamadır; yoksa yalnızca fotoğrafın dibindeyse
    if (/^[\d\s.,a-z&-]{0,14}[.:)–-]/i.test(rest)) return true;
    return hint.afterImage;
  }
  if (!hint.afterImage) return false;
  if (/:$/.test(text) || /^(?:https?:|[-•]\s|\(?\d+\)?[.)]?\s|videoyu izle|watch)/iu.test(text) || /\[\d+\]$/.test(text) || /KAYNAK/.test(text)) return false;
  if (hint.italic) return n < 420;
  if (CREDIT.test(text)) return n < 320;
  if (hint.bold) {
    if (n < 26 || n > 330) return false;
    // Her Sözcüğü Büyük Başlayan Satır ara başlıktır, açıklama değil
    const words = text.split(/[\s/]+/).filter((w) => w.replace(/[^\p{L}]/gu, '').length > 3);
    const title = words.length > 0 && words.every((w) => /^[^\p{L}]*\p{Lu}/u.test(w));
    return !title || text.includes('/');
  }
  // Düz yazılmış kısa satır: nokta yoksa ya da cümle fiille bitmiyorsa açıklama sayılır
  if ((text.match(/\p{L}/gu) || []).length < 12) return false;
  if (!/[.!?”"…]$/.test(text)) return n <= 90;
  return n <= 60 && /\.$/.test(text) && !VERB_END.test(text) && /[çğıöşüâî]/i.test(text);
}
