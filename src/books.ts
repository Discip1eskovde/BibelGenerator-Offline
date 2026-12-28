// Book names (index 0 = book number 1) and reference parsing in Swedish, English and Arabic.

export type Lang = 'sv' | 'en' | 'ar';

// sv | en | ar | extra abbreviations (comma separated)
const TABLE = `
1 Mosebok|Genesis|تكوين|1mos,gen,gn,تك
2 Mosebok|Exodus|خروج|2mos,ex,exod,خر
3 Mosebok|Leviticus|لاويين|3mos,lev,لا
4 Mosebok|Numbers|عدد|4mos,num,عد
5 Mosebok|Deuteronomy|تثنية|5mos,deut,dt,تث
Josua|Joshua|يشوع|jos,يش
Domarboken|Judges|قضاة|dom,judg,قض
Rut|Ruth|راعوث|را
1 Samuelsboken|1 Samuel|صموئيل الأول|1sam,1sa,1صم
2 Samuelsboken|2 Samuel|صموئيل الثاني|2sam,2sa,2صم
1 Kungaboken|1 Kings|ملوك الأول|1kung,1kg,1ki,1مل
2 Kungaboken|2 Kings|ملوك الثاني|2kung,2kg,2ki,2مل
1 Krönikeboken|1 Chronicles|أخبار الأيام الأول|1krön,1chr,1أخ
2 Krönikeboken|2 Chronicles|أخبار الأيام الثاني|2krön,2chr,2أخ
Esra|Ezra|عزرا|عز
Nehemja|Nehemiah|نحميا|neh,نح
Ester|Esther|أستير|est,أس
Job|Job|أيوب|أي
Psaltaren|Psalms|مزامير|ps,psa,psalm,psalmen,مز,مزمور
Ordspråksboken|Proverbs|أمثال|ords,ordsp,prov,pr,أم
Predikaren|Ecclesiastes|الجامعة|pred,eccl,ecc,جا,جامعة
Höga Visan|Song of Solomon|نشيد الأنشاد|höga,hv,song,sos,نش
Jesaja|Isaiah|إشعياء|jes,isa,is,إش,اش
Jeremia|Jeremiah|إرميا|jer,إر
Klagovisorna|Lamentations|مراثي إرميا|klag,lam,مرا
Hesekiel|Ezekiel|حزقيال|hes,ezek,حز
Daniel|Daniel|دانيال|dan,دا
Hosea|Hosea|هوشع|hos,هو
Joel|Joel|يوئيل|يؤ
Amos|Amos|عاموس|am,عا
Obadja|Obadiah|عوبديا|ob,obad,عو
Jona|Jonah|يونان|jon,يون
Mika|Micah|ميخا|mik,mic,مي
Nahum|Nahum|ناحوم|nah,نا
Habackuk|Habakkuk|حبقوق|hab,حب
Sefanja|Zephaniah|صفنيا|sef,zeph,صف
Haggai|Haggai|حجي|hagg,hag,حج
Sakarja|Zechariah|زكريا|sak,zech,زك
Malaki|Malachi|ملاخي|mal,ملا
Matteus|Matthew|متى|matt,mt,مت
Markus|Mark|مرقس|mark,mk,مر
Lukas|Luke|لوقا|luk,lk,لو
Johannes|John|يوحنا|joh,jn,يو
Apostlagärningarna|Acts|أعمال الرسل|apg,acts,act,أع,أعمال
Romarbrevet|Romans|رومية|rom,ro,رو
1 Korintierbrevet|1 Corinthians|كورنثوس الأولى|1kor,1cor,1كو
2 Korintierbrevet|2 Corinthians|كورنثوس الثانية|2kor,2cor,2كو
Galaterbrevet|Galatians|غلاطية|gal,غل
Efesierbrevet|Ephesians|أفسس|ef,eph,أف
Filipperbrevet|Philippians|فيلبي|fil,phil,في
Kolosserbrevet|Colossians|كولوسي|kol,col,كو
1 Thessalonikerbrevet|1 Thessalonians|تسالونيكي الأولى|1thess,1tess,1تس
2 Thessalonikerbrevet|2 Thessalonians|تسالونيكي الثانية|2thess,2tess,2تس
1 Timoteusbrevet|1 Timothy|تيموثاوس الأولى|1tim,1تي
2 Timoteusbrevet|2 Timothy|تيموثاوس الثانية|2tim,2تي
Titusbrevet|Titus|تيطس|tit,تي
Filemonbrevet|Philemon|فليمون|filem,phlm,فل
Hebreerbrevet|Hebrews|العبرانيين|hebr,heb,عب,عبرانيين
Jakobsbrevet|James|يعقوب|jak,jas,يع
1 Petrusbrevet|1 Peter|بطرس الأولى|1petr,1pet,1pe,1بط
2 Petrusbrevet|2 Peter|بطرس الثانية|2petr,2pet,2pe,2بط
1 Johannesbrevet|1 John|يوحنا الأولى|1joh,1jn,1يو
2 Johannesbrevet|2 John|يوحنا الثانية|2joh,2jn,2يو
3 Johannesbrevet|3 John|يوحنا الثالثة|3joh,3jn,3يو
Judasbrevet|Jude|يهوذا|jud,يه
Uppenbarelseboken|Revelation|رؤيا يوحنا|upp,upb,rev,رؤ,رؤيا
`.trim().split('\n').map(l => l.split('|'));

export const BOOKS = TABLE.map(([sv, en, ar], i) => ({ n: i + 1, sv, en, ar }));

export const bookName = (n: number, lang: Lang) => BOOKS[n - 1]?.[lang] ?? String(n);

const normalize = (s: string) =>
  s.toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/å|ä/g, 'a').replace(/ö/g, 'o');

const squash = (s: string) => normalize(s).replace(/[\s.]/g, '');

const EXACT = new Map<string, number>();
const NAMES: [string, number][] = [];
TABLE.forEach(([sv, en, ar, extra], i) => {
  const names = [sv, en, ar].map(squash);
  for (const key of [...names, ...extra.split(',').map(squash)]) if (!EXACT.has(key)) EXACT.set(key, i + 1);
  for (const key of names) NAMES.push([key, i + 1]);
});

export function findBooks(query: string): number[] {
  const q = squash(query);
  if (!q) return [];
  const hits = NAMES.filter(([name]) => name.startsWith(q)).map(([, n]) => n);
  const exact = EXACT.get(q);
  return [...new Set(exact ? [exact, ...hits] : hits)];
}

export interface Ref { book: number; chapter: number; verse: number; end?: number }

const SINGLE_CHAPTER = new Set([31, 57, 63, 64, 65]);

/** "joh 3 16", "Ps 23", "1 kor 13:4-7", "يو ٣ ١٦" */
export function parseRef(input: string): Ref | null {
  const m = normalize(input).trim().match(/^([1-5]?\s*[^\d:,\-]+?)\s*(?:(\d+)(?:(?:\s*[:.,v]\s*|\s+)(\d+)(?:\s*[-–]\s*(\d+))?)?)?$/);
  if (!m) return null;
  const book = findBooks(m[1])[0];
  if (!book) return null;
  let chapter = m[2] ? +m[2] : 1;
  let verse = m[3] ? +m[3] : 1;
  if (SINGLE_CHAPTER.has(book) && m[2] && !m[3]) { verse = chapter; chapter = 1; }
  const end = m[4] && +m[4] > verse ? +m[4] : undefined;
  return { book, chapter, verse, end };
}

export const formatRef = (r: Ref, lang: Lang = 'sv') =>
  `${bookName(r.book, lang)} ${r.chapter}:${r.verse}${r.end ? `-${r.end}` : ''}`;
