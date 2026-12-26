// "mecrâ" sözcüğünün açıklama kutusu: "kemik veya sert ağaçtan" → "bambu veya ahşaptan" (Furkan Fidan bildirdi: kemikten oyulduğu bilinmiyor); sonundaki "siper" ayrı bir araç olduğu için çıkarılır.
// Çalıştırma (proje klasöründe): node src/db/mecra-aciklamasi.mjs   (tekrar çalıştırmak zararsızdır)
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const db = new DatabaseSync(process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'tirendaz.sqlite'));
db.exec('PRAGMA busy_timeout = 20000;');
const fix = db.prepare('UPDATE glossary_terms SET definition = replace(definition, ?, ?) WHERE lang = ? AND instr(definition, ?) > 0');
let n = 0;
for (const [lang, from, to] of [
  ['tr', 'kemik veya sert ağaçtan oyulmuş', 'bambudan veya ahşaptan oyulmuş'],
  ['tr', '(nâvek/siper)', '(nâvek)'],
  ['en', 'A grooved wooden or bone arrow guide', 'A grooved bamboo or wooden arrow guide'],
]) n += Number(fix.run(from, to, lang, from).changes);
console.log(n ? `Mecrâ açıklaması düzeltildi (${n} kayıt).` : 'Değişiklik gerekmedi.');
db.close();
