// Small XML reader shared by the download script (Node) and the "import XML" button (browser).
// Output: { [bookNumber 1-66]: { [chapter]: [[verseNumber, text], ...] } }

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = s => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => {
  if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
  return ENTITIES[e] ?? m;
});

const attr = (tag, ...names) => {
  for (const n of names) {
    const m = tag.match(new RegExp(`\\s${n}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'));
    if (m) return m[1] ?? m[2];
  }
  return null;
};

export function xmlToBible(xml) {
  const books = {};
  const token = /<!--[\s\S]*?-->|<(\/?)(book|b|chapter|c|verse|v)(\s[^<>]*?)?(\/?)>/gi;
  let bookCount = 0, book = null, chapter = null, verse = null, m;
  while ((m = token.exec(xml))) {
    if (!m[2]) continue;
    const [, closing, rawName, attrs = '', selfClosing] = m;
    const name = rawName.toLowerCase();
    if (closing) {
      if ((name === 'verse' || name === 'v') && verse) {
        const text = decode(xml.slice(verse.start, m.index).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
        if (text && chapter) chapter.push([verse.n, text]);
        verse = null;
      }
      continue;
    }
    if (name === 'book' || name === 'b') {
      bookCount++;
      const n = parseInt(attr(attrs, 'number', 'bnumber') ?? '', 10) || bookCount;
      book = books[n] = {};
    } else if (name === 'chapter' || name === 'c') {
      const n = parseInt(attr(attrs, 'number', 'cnumber', 'n', 'id') ?? '', 10);
      chapter = book && n ? (book[n] = []) : null;
    } else if (!selfClosing) {
      const n = parseInt(attr(attrs, 'number', 'vnumber', 'n', 'id') ?? '', 10);
      verse = n ? { n, start: token.lastIndex } : null;
    }
  }
  return books;
}
