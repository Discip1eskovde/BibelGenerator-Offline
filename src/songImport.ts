// Turns a dropped song file (JSON, PDF, HTML or plain text) into songs. Nothing in the file is executed or downloaded.
import { newSong, type Section, type Song } from './songs.ts';
import { paginate, parseSheet, textToLines } from './songParse.ts';
import { pdfLines } from './songPdf.ts';
import { looksLikeJson, songsFromJson } from './songJson.ts';

type Raw = { label: string; lines: { text: string; lang: string }[] };

const ARABIC = /[\u0600-\u06FF\u0750-\u077F]/;
const LABEL = /^\s*[\[(]?\s*(vers|verse|refr[äa]ng|chorus|pre-?chorus|bridge|stick|brygga|intro|outro|slut|tag|coda|القرار|قرار|العدد|عدد|الجسر|المقطع)(\s*[\d٠-٩]+)?\s*[\])]?\s*:?\s*$/i;
const BLOCK = new Set(['ADDRESS', 'ARTICLE', 'BLOCKQUOTE', 'DIV', 'DL', 'DT', 'DD', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'HEADER', 'FOOTER', 'LI', 'OL', 'UL', 'P', 'PRE', 'SECTION', 'TABLE', 'TR', 'TD', 'MAIN', 'FIGURE']);
const SELECTORS = ['[data-slide]', '.slide', '.swiper-slide', '.carousel-item', '.reveal .slides section', '.stanza, .strophe, .strofa, .verse, .chorus', 'section', 'article', 'body > div > div', 'body > div'];

function linesOf(el: Element): Raw['lines'] {
  const lines: Raw['lines'] = [];
  let text = '', lang = '';
  const flush = () => {
    const clean = text.replace(/\s+/g, ' ').trim();
    if (clean) lines.push({ text: clean, lang });
    text = '';
  };
  const walk = (node: Node, currentLang: string, keepNewlines: boolean) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const pieces = keepNewlines ? node.textContent!.split('\n') : [node.textContent!];
      pieces.forEach((piece, i) => {
        if (i > 0) flush();
        if (piece.trim()) lang = currentLang;
        text += piece;
      });
      return;
    }
    if (!(node instanceof Element)) return;
    if (node.tagName === 'BR') return flush();
    const nextLang = (node.getAttribute('lang') ?? currentLang).slice(0, 2).toLowerCase();
    // text written on several source lines without <br> (white-space: pre-line)
    const pre = node.tagName === 'PRE' || (!node.querySelector('br') && ![...node.children].some(c => BLOCK.has(c.tagName)) && /\S[^\S\n]*\n\s*\S/.test(node.textContent ?? ''));
    const block = BLOCK.has(node.tagName);
    if (block) flush();
    node.childNodes.forEach(child => walk(child, nextLang, keepNewlines || pre));
    if (block) flush();
  };
  walk(el, el.closest('[lang]:not(html)')?.getAttribute('lang')?.slice(0, 2) ?? '', false);
  flush();
  return lines;
}

function findSlides(doc: Document): Element[] {
  for (const selector of SELECTORS) {
    const found = [...doc.querySelectorAll(selector)].filter(e => e.textContent?.trim());
    const outer = found.filter(e => !found.some(o => o !== e && o.contains(e)));
    if (outer.length >= 2 || (outer.length === 1 && selector === SELECTORS[0])) return outer;
  }
  return doc.body.textContent?.trim() ? [doc.body] : [];
}

/** Splits each block into the two languages, keeping the same language first through the whole song. */
function toSections(raw: Raw[]): Omit<Section, 'id'>[] {
  const all = raw.flatMap(r => r.lines);
  const byAttribute = new Set(all.map(l => l.lang).filter(Boolean)).size > 1;
  const keyOf = (l: Raw['lines'][number]) => (ARABIC.test(l.text) ? 'ar' : byAttribute ? l.lang || 'latin' : 'latin');
  const primary = all.length ? keyOf(all[0]) : 'latin';
  let verse = 0;
  return raw.filter(r => r.lines.length).map(r => {
    const text = r.lines.filter(l => keyOf(l) === primary).map(l => l.text).join('\n');
    const second = r.lines.filter(l => keyOf(l) !== primary).map(l => l.text).join('\n');
    return { label: r.label || `Vers ${++verse}`, text, second };
  });
}

function takeLabel(raw: Raw): Raw {
  if (!raw.label && raw.lines.length > 1 && LABEL.test(raw.lines[0].text)) {
    return { label: raw.lines[0].text.replace(/[\[\]():]/g, '').trim(), lines: raw.lines.slice(1) };
  }
  return raw;
}

export function songsFromText(title: string, body: string): Song[] {
  if (looksLikeJson(body)) return songsFromJson(body);
  const songs = parseSheet(textToLines(body), title).map(s => newSong(s.title, s.sections));
  if (!songs.length) throw new Error('Ingen text hittades.');
  return songs;
}

export function songFromHtml(html: string, fileName: string): Song {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const fallback = fileName.replace(/\.\w+$/, '').replace(/[_]+/g, ' ');
  const title = doc.title.trim() || doc.querySelector('h1')?.textContent?.trim() || fallback;
  doc.querySelectorAll('script, style, noscript, template, nav, button, input, select, svg, [data-ignore], .controls, .nav, .navigation, .progress, .counter, .slide-number').forEach(e => e.remove());

  const slides = findSlides(doc);
  const raw = slides.map(slide => {
    const heading = slide.querySelector('[data-label], .label, .slide-label, .section-label, .tag, h1, h2, h3, h4');
    const headingText = heading?.textContent?.trim() ?? '';
    let label = slide.getAttribute('data-label')?.trim() ?? '';
    if (!label && LABEL.test(headingText)) label = headingText.replace(/:$/, '');
    // labels, and a title slide repeating the song name, are not lyrics
    if (heading && (LABEL.test(headingText) || headingText === title || headingText === label)) heading.remove();
    return takeLabel({ label, lines: linesOf(slide) });
  }).filter(r => r.lines.length && !(r.lines.length === 1 && r.lines[0].text === title));

  const sections = toSections(raw).map(x => ({ ...x, text: paginate(x.text.split('\n')), second: x.second && paginate(x.second.split('\n')) }));
  if (!sections.length) throw new Error(`Hittade ingen sångtext i ${fileName}. Prova ”Klistra in text”.`);
  return newSong(title, sections);
}

/** One lyric sheet can hold several numbered songs. */
export async function songsFromFile(file: File): Promise<Song[]> {
  const name = file.name.replace(/\.\w+$/, '');
  if (/\.pdf$/i.test(file.name)) {
    const songs = parseSheet(await pdfLines(await file.arrayBuffer()), name).map(s => newSong(s.title, s.sections));
    if (!songs.length) throw new Error(`Hittade ingen text i ${file.name} (är PDF:en en inskannad bild?).`);
    return songs;
  }
  const content = await file.text();
  if (/\.json$/i.test(file.name)) return songsFromJson(content);
  return /\.html?$/i.test(file.name) ? [songFromHtml(content, file.name)] : songsFromText(name, content);
}

export const AI_PROMPT = `Jag bifogar en PDF med sångtexter. Gör om den till en JSON-fil för programmet Service Manager.

Skapa en nedladdningsbar fil som heter sanger.json. Kan du inte skapa filer, svara med enbart JSON i ett kodblock.

Format:

{
  "songs": [
    {
      "title": "Sångens titel",
      "sections": [
        { "label": "Vers 1", "text": "första raden\nandra raden", "second": "" },
        { "label": "Refräng", "text": "första raden\nandra raden", "second": "" }
      ],
      "order": ["Vers 1", "Refräng", "Refräng"]
    }
  ]
}

Regler:
- Ta med alla sånger i PDF:en, i samma ordning.
- Kopiera texten exakt. Översätt inte, lägg inte till och rätta ingenting.
- Varje strof skrivs en gång i "sections". "order" visar hur den sjungs, så en refräng står där varje gång den återkommer.
- Varje "label" är unik inom sången (Vers 1, Vers 2, Refräng, Stick …).
- "text" är sångens språk. Finns samma strof även på ett andra språk (till exempel arabiska), lägg den i "second", annars "".
- En bild har 4–6 rader. Dela längre strofer med en tom rad (\n\n).
- Hoppa över ackord, sidnummer och kommentarer till musikerna.`;
