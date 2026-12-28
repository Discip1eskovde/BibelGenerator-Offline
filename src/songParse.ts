// Pure text analysis (no browser needed): splits a lyric sheet into songs, stanzas, refrains and slides.

/** `gap` = there was an empty line before this one. */
export interface Line { text: string; gap: boolean }
export interface ParsedSection { label: string; text: string; second: string }
export interface ParsedSong { title: string; sections: ParsedSection[] }

const HEADING = /^\s*\d{1,2}\s*[.)]\s*(\S.{0,70})$/;
const LABEL = /^\s*[\[(]?\s*(vers|verse|refr[äa]ng|chorus|pre-?chorus|bridge|stick|brygga|intro|outro|slut|tag|coda|القرار|قرار|العدد|عدد|الجسر|المقطع)(\s*[\d٠-٩]+)?\s*[\])]?\s*:?\s*$/i;
const ARABIC = /[\u0600-\u06FF\u0750-\u077F]/;
const MAX_LINES = 6;
const PER_SLIDE = 4;

const key = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** A numbered line followed by an empty line starts a new song ("3. JOY TO THE WORLD"). */
export function splitSongs(lines: Line[], fallbackTitle: string) {
  const songs: { title: string; lines: Line[] }[] = [];
  lines.forEach((line, i) => {
    const heading = line.text.match(HEADING);
    if (heading && (i === 0 || line.gap) && (lines[i + 1]?.gap ?? false)) {
      songs.push({ title: heading[1].trim(), lines: [] });
    } else {
      if (!songs.length) songs.push({ title: fallbackTitle, lines: [] });
      songs.at(-1)!.lines.push(line);
    }
  });
  return songs.filter(s => s.lines.length);
}

interface Block { lines: string[]; refrain: boolean }

/** Cuts out runs of 3+ lines that come back several times inside blocks written without empty lines. */
function cutRefrains(blocks: Block[]): Block[] {
  const keys = blocks.map(b => b.lines.map(key));
  const taken = keys.map(k => k.map(() => 0)); // 0 = free, otherwise id of the run occurrence
  let id = 0;
  for (;;) {
    let best: { at: [number, number][]; length: number } | null = null;
    for (let length = 8; length >= 3; length--) {
      const seen = new Map<string, [number, number][]>();
      keys.forEach((k, b) => {
        for (let i = 0; i + length <= k.length; i++) {
          if (taken[b].slice(i, i + length).some(Boolean)) continue;
          const signature = k.slice(i, i + length).join('\n');
          const list = seen.get(signature) ?? [];
          const last = list.at(-1);
          if (!last || last[0] !== b || i >= last[1] + length) list.push([b, i]);
          seen.set(signature, list);
        }
      });
      for (const at of seen.values()) {
        if (at.length >= 2 && (!best || at.length > best.at.length)) best = { at, length };
      }
    }
    if (!best) break;
    for (const [b, i] of best.at) { id++; taken[b].fill(id, i, i + best.length); }
  }
  return blocks.flatMap((block, b) => {
    const out: Block[] = [];
    let previous = -1;
    block.lines.forEach((line, i) => {
      if (taken[b][i] !== previous) out.push({ lines: [], refrain: taken[b][i] > 0 });
      previous = taken[b][i];
      out.at(-1)!.lines.push(line);
    });
    // a whole stanza sung twice is not a refrain by itself (three times is, see below)
    if (out.length === 1) out[0].refrain = false;
    return out;
  });
}

/** Long stanzas become several slides; an empty line in the section text marks the slide break. */
export function paginate(lines: string[]) {
  if (lines.length <= MAX_LINES) return lines.join('\n');
  const pages = Math.ceil(lines.length / PER_SLIDE);
  const out: string[] = [];
  for (let p = 0, start = 0; p < pages; p++) {
    const size = Math.ceil((lines.length - start) / (pages - p));
    out.push(lines.slice(start, start + size).join('\n'));
    start += size;
  }
  return out.join('\n\n');
}

export function toSections(lines: Line[]): ParsedSection[] {
  const blocks: (Block & { label: string })[] = [];
  for (const line of lines) {
    if (line.gap || !blocks.length) blocks.push({ lines: [], refrain: false, label: '' });
    const block = blocks.at(-1)!;
    if (!block.lines.length && LABEL.test(line.text)) block.label = line.text.replace(/[\[\]():]/g, '').trim();
    else block.lines.push(line.text);
  }
  const filled = blocks.filter(b => b.lines.length);
  // typed labels ("Refräng:") are carried over by the first line of their stanza
  const parts = cutRefrains(filled).map(b => ({ ...b, label: filled.find(f => f.label && f.lines[0] === b.lines[0])?.label ?? '' }));

  const count = new Map<string, number>();
  const signature = (b: Block) => b.lines.map(key).join('\n');
  for (const p of parts) count.set(signature(p), (count.get(signature(p)) ?? 0) + 1);

  const labels = new Map<string, string>();
  let verse = 0;
  return parts.map(p => {
    const sig = signature(p);
    let label = p.label || labels.get(sig) || '';
    if (!label) label = p.refrain || count.get(sig)! >= 3 ? 'Refräng' : `Vers ${++verse}`;
    labels.set(sig, label);
    // two languages in one stanza: the first one stays first
    const first = ARABIC.test(p.lines[0]);
    return {
      label,
      text: paginate(p.lines.filter(l => ARABIC.test(l) === first)),
      second: paginate(p.lines.filter(l => ARABIC.test(l) !== first)),
    };
  });
}

export const parseSheet = (lines: Line[], fallbackTitle: string): ParsedSong[] =>
  splitSongs(lines, fallbackTitle).map(s => ({ title: s.title, sections: toSections(s.lines) })).filter(s => s.sections.length);

export const textToLines = (body: string): Line[] => {
  let gap = false;
  return body.replace(/\r/g, '').split('\n').flatMap(raw => {
    const text = raw.trim();
    if (!text) { gap = true; return []; }
    const line = { text, gap };
    gap = false;
    return [line];
  });
};
