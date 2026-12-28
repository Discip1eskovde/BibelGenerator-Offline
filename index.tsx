import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowLeftRight, BookOpen, ChevronLeft, ChevronRight, Download, EyeOff, ListPlus, Moon, Search, Send,
  SlidersHorizontal, Trash2, Tv, Upload, X, Music, Info, ListOrdered,
} from 'lucide-react';
import { Song, ProgramItem, allSongs, removeSong, saveSong, songSlides, uid } from './src/songs.ts';
import { songsFromFile, songsFromText } from './src/songImport.ts';
import { newService, readServiceFile, serviceFile, serviceName, type Service } from './src/service.ts';
import { ServicePanel } from './src/serviceViews.tsx';
import { Help, flash, type Tip } from './src/help.tsx';
import { Editor, Library, PasteDialog, Program, SlidePicker } from './src/songViews.tsx';
import { BOOKS, Ref, bookName, findBooks, formatRef, parseRef } from './src/books.ts';
import { Bible, Version, chapterNumbers, chapterOf, importXml, listVersions, loadBible } from './src/bible.ts';
import { DEFAULT_DESIGN, Design, Frame, LAYOUTS, SIZE_LABELS, Slide, draw, fontsReady, loadImage } from './src/render.ts';

type Mode = 'both' | 'first' | 'second';
type Screen = Frame['screen'];
/** What the audience sees. `itemId` links it to a line in the service program. */
type Live =
  | { kind: 'bible'; ref: Ref; itemId?: string }
  | { kind: 'song'; songId: string; index: number; itemId?: string };

const BACKGROUNDS = ['nature', 'stars', 'ocean', 'forest', 'abstract', 'sunrise'].map(n => `assets/bg/${n}.jpg`);
const LANG_LABELS = { sv: 'Svenska', ar: 'العربية', en: 'English' };

function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(`bibel2.${key}`);
      return saved === null ? initial : JSON.parse(saved);
    } catch { return initial; }
  });
  useEffect(() => {
    try { localStorage.setItem(`bibel2.${key}`, JSON.stringify(value)); } catch { /* storage full */ }
  }, [key, value]);
  return [value, setValue] as const;
}

function useBible(version: Version | undefined) {
  const [state, setState] = useState<{ id: string; bible: Bible }>();
  useEffect(() => {
    let current = true;
    if (version) loadBible(version).then(bible => current && setState({ id: version.id, bible }), console.error);
    return () => { current = false; };
  }, [version?.id]);
  return state && state.id === version?.id ? state.bible : undefined;
}

/** Psalms: some translations count the heading as verse 1 (and 2). Line the second text up with the first. */
function alignment(a: Bible | undefined, b: Bible | undefined, ref: Ref) {
  if (ref.book !== 19) return 0;
  const na = chapterOf(a, 19, ref.chapter).at(-1)?.[0];
  const nb = chapterOf(b, 19, ref.chapter).at(-1)?.[0];
  return na && nb && Math.abs(na - nb) <= 2 ? nb - na : 0;
}

const arabicDigits = (text: string) => text.replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[+d]);

const versesText = (bible: Bible | undefined, ref: Ref, shift: number, arabic: boolean) => {
  const end = ref.end ?? ref.verse;
  const found = chapterOf(bible, ref.book, ref.chapter).filter(([n]) => n >= ref.verse + shift && n <= end + shift);
  return found.map(([n, t]) => (found.length > 1 ? `${arabic ? arabicDigits(`${n}`) : n} ${t}` : t)).join(' ');
};

function SlideCanvas({ frame, className, onCanvas }: { frame: Frame; className?: string; onCanvas?: (c: HTMLCanvasElement) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let current = true;
    Promise.all([loadImage(frame.background), fontsReady()]).then(([img]) => {
      if (!current || !ref.current) return;
      draw(ref.current, frame, img);
      onCanvas?.(ref.current);
    });
    return () => { current = false; };
  }, [frame]);
  return <canvas ref={ref} className={className} />;
}

function QuickSearch({ inputRef, onGo, onQueue, placeholder = 'Sök bibelord…', hint = 'Enter visar · Shift+Enter till körschemat', tip }: {
  inputRef: React.RefObject<HTMLInputElement | null>; onGo: (r: Ref) => void; onQueue: (r: Ref[]) => void;
  placeholder?: string; hint?: string; tip?: string;
}) {
  const [text, setText] = useState('');
  const refs = text.split(';').map(parseRef).filter(Boolean) as Ref[];
  const suggestions = text && !/\d\s*\D*$/.test(text.slice(1)) ? findBooks(text).slice(0, 6) : [];

  const done = () => { setText(''); inputRef.current?.blur(); };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); done(); }
    if (e.key === 'Tab' && suggestions[0]) { e.preventDefault(); setText(bookName(suggestions[0], 'sv') + ' '); }
    if (e.key === 'Enter' && refs.length) {
      e.preventDefault();
      if (e.shiftKey || refs.length > 1) onQueue(refs); else onGo(refs[0]);
      done();
    }
  };

  return (
    <div data-tip={tip} className="relative min-w-0 max-w-xl flex-1">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
      <input ref={inputRef} value={text} onChange={e => setText(e.target.value)} onKeyDown={onKeyDown}
        placeholder={placeholder} className="field !h-10 !pl-9" />
      {text && (
        <div className="sheet absolute z-50 mt-2 w-full rounded-xl border p-1.5">
          {refs.length > 0 && (
            <div className="px-3 py-2 text-sm">
              <b className="text-accent">{refs.map(r => formatRef(r)).join(' · ')}</b>
              <span className="ml-3 text-xs text-faint">{hint}</span>
            </div>
          )}
          {suggestions.map(n => (
            <button key={n} onClick={() => { setText(bookName(n, 'sv') + ' '); inputRef.current?.focus(); }}
              className="row flex w-full justify-between px-3 py-1.5 text-left text-sm">
              <span>{bookName(n, 'sv')}</span><span className="text-faint">{bookName(n, 'en')} · {bookName(n, 'ar')}</span>
            </button>
          ))}
          {!refs.length && !suggestions.length && <div className="px-3 py-2 text-sm text-faint">Ingen träff</div>}
        </div>
      )}
    </div>
  );
}

const Slider = ({ label, value, min, max, step = 1, show, onChange }: {
  label: string; value: number; min: number; max: number; step?: number; show?: string; onChange: (v: number) => void;
}) => (
  <label className="block space-y-1">
    <div className="flex justify-between label">
      <span>{label}</span><span className="tabular-nums text-faint">{show ?? value}</span>
    </div>
    <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(+e.target.value)} className="w-full" />
  </label>
);

function App() {
  const [versions, setVersions] = useState<Version[]>([]);
  const [id1, setId1] = useStored('ver1', 'SFB15');
  const [id2, setId2] = useStored('ver2', 'AVD');
  const [mode, setMode] = useStored<Mode>('mode', 'both');
  const [design, setDesign] = useStored<Design>('design', DEFAULT_DESIGN);
  const [background, setBackground] = useStored('background', BACKGROUNDS[0]);
  const [selection, setSelection] = useStored<Ref>('selection', { book: 19, chapter: 23, verse: 1 });
  const [live, setLive] = useState<Live>({ kind: 'bible', ref: selection });
  const [tab, setTab] = useStored<'service' | 'bible' | 'songs'>('tab', 'bible');
  const [songs, setSongs] = useState<Song[]>([]);
  const [songsLoaded, setSongsLoaded] = useState(false);
  const [songId, setSongId] = useStored('songId', '');
  const [songItemId, setSongItemId] = useState<string>();
  const [editing, setEditing] = useState(false);
  const [pasting, setPasting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [help, setHelp] = useState(false);
  /** Songs just imported, offered to the program in one click. */
  const [imported, setImported] = useState<Song[]>([]);
  const [autoLive, setAutoLive] = useStored('autoLive', true);
  const [screen, setScreen] = useState<Screen>('text');
  const [services, setServices] = useStored<Service[]>('services', (() => {
    // the single program of earlier versions becomes the first service
    let items: ProgramItem[] = [];
    try {
      const old = localStorage.getItem('bibel2.program');
      items = old ? JSON.parse(old) : (JSON.parse(localStorage.getItem('bibel2.queue') ?? '[]') as Ref[]).map(ref => ({ id: uid(), type: 'bible' as const, ref }));
    } catch { /* nothing to carry over */ }
    return [newService(serviceName(), items)];
  })());
  const [serviceId, setServiceId] = useStored('serviceId', '');
  const service = services.find(s => s.id === serviceId) ?? services[0];
  const program = service.items;
  const setProgram = (value: React.SetStateAction<ProgramItem[]>) => setServices(list => list.map(s =>
    (s.id === service.id ? { ...s, items: typeof value === 'function' ? value(s.items) : value } : s)));
  /** Position in the program; stays put while something outside the program is shown. */
  const [cursor, setCursor] = useState<{ itemId: string; index: number }>();
  const [history, setHistory] = useState<Ref[]>([]);
  const [shift, setShift] = useState(0);
  const [showDesign, setShowDesign] = useState(false);
  const [connected, setConnected] = useState(false);
  const [notice, setNotice] = useState('');

  const searchRef = useRef<HTMLInputElement>(null);
  const addRef = useRef<HTMLInputElement>(null);
  const liveCanvas = useRef<HTMLCanvasElement | null>(null);
  const channel = useRef<BroadcastChannel | null>(null);
  const activeVerse = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    listVersions().then(setVersions, () => setNotice('Biblarna kunde inte läsas. Starta programmet med START_MAC.command eller START_WINDOWS.bat.'));
  }, []);

  const v1 = versions.find(v => v.id === id1) ?? versions[0];
  const v2 = versions.find(v => v.id === id2) ?? versions[1];
  const bible1 = useBible(v1);
  const bible2 = useBible(v2);

  // Verse numbers always follow translation 1, so switching between one and two texts never changes the passage.
  const leadLang = (mode === 'second' ? v2 : v1)?.lang ?? 'sv';
  const offset = (ref: Ref) => alignment(bible1, bible2, ref) + shift;
  /** Verses that can be selected in a chapter, with the text of the translation that is on screen. */
  const versesIn = (book: number, chapter: number): [number, string][] => {
    const own = chapterOf(bible1, book, chapter);
    if (mode !== 'second') return own;
    const off = offset({ book, chapter, verse: 1 });
    const other = new Map(chapterOf(bible2, book, chapter));
    return own.flatMap(([n]) => (other.has(n + off) ? [[n, other.get(n + off)!] as [number, string]] : []));
  };

  const makeSlide = useCallback((ref: Ref): Slide | null => {
    if (!v1 || !v2 || !bible1 || !bible2) return null;
    const off = alignment(bible1, bible2, ref) + shift;
    const shown = [
      mode !== 'second' && { bible: bible1, v: v1, off: 0 },
      mode !== 'first' && { bible: bible2, v: v2, off },
    ].filter(Boolean) as { bible: Bible; v: Version; off: number }[];
    const blocks = shown
      .map(s => ({ text: versesText(s.bible, ref, s.off, s.v.lang === 'ar'), lang: s.v.lang, label: s.v.short }))
      .filter(b => b.text);
    if (!blocks.length) return null;
    const first = ref.verse + shown[0].off;
    const range = ref.end ? `${first}-${ref.end + shown[0].off}` : `${first}`;
    // Languages share one title line, except Arabic: with its own digits and direction it gets its own line.
    const title = (lang: Version['lang']) => (lang === 'ar'
      // \u2067…\u2069 makes the line read right to left: name, chapter, verses
      ? `\u2067${bookName(ref.book, lang)} ${arabicDigits(`${ref.chapter}: ${range}`)}\u2069`
      : `\u2066${bookName(ref.book, lang)} ${ref.chapter}:${range}\u2069`);
    const lines = shown.reduce<{ arabic: boolean; titles: string[] }[]>((all, s) => {
      const arabic = s.v.lang === 'ar';
      let line = all.find(l => l.arabic === arabic);
      if (!line) all.push((line = { arabic, titles: [] }));
      if (!line.titles.includes(title(s.v.lang))) line.titles.push(title(s.v.lang));
      return all;
    }, []);
    return { header: lines.map(l => l.titles.join('   |   ')).join('\n'), blocks };
  }, [bible1, bible2, v1, v2, mode, shift]);

  // ---- songs ----
  const song = songs.find(s => s.id === songId);
  const itemOrder = (s: Song, itemId?: string) => {
    const item = program.find(i => i.id === itemId);
    return (item?.type === 'song' && item.order) || s.order;
  };

  const frameOf = (what: Live, screenState: Screen): Frame => {
    if (what.kind === 'bible') return { slide: makeSlide(what.ref), screen: screenState, design, background };
    const s = songs.find(x => x.id === what.songId);
    const slides = s ? songSlides(s, itemOrder(s, what.itemId)) : [];
    const part = slides[Math.min(what.index, slides.length - 1)];
    if (!s || !part) return { slide: null, screen: screenState, design, background };
    const langOf = (t: string) => (/[\u0600-\u06FF]/.test(t) ? 'ar' : 'sv') as 'ar' | 'sv';
    let texts = [mode !== 'second' ? part.text : '', mode !== 'first' ? part.second : ''].filter(Boolean);
    if (!texts.length) texts = [part.text || part.second]; // a section in one language is never hidden
    return {
      // one design for the whole song; the picture format is the projector's and stays global
      screen: screenState, design: { ...design, ...s.design, aspectRatio: design.aspectRatio }, background: s.background ?? background,
      slide: {
        header: s.showTitle ? s.title : '',
        song: { scale: s.scale, columns: s.columns },
        blocks: texts.map((text, i) => ({ text, lang: langOf(text), label: i ? '2' : '1' })),
      },
    };
  };

  const liveFrame = useMemo(() => frameOf(live, screen), [makeSlide, live, screen, design, background, songs, program, mode]);
  const previewFrame = useMemo(() => frameOf({ kind: 'bible', ref: selection }, 'text'), [makeSlide, selection, design, background]);

  // ---- projector window ----
  const liveFrameRef = useRef(liveFrame);
  liveFrameRef.current = liveFrame;
  const loading = !bible1 || !bible2 || !songsLoaded;
  useEffect(() => {
    if (!loading) channel.current?.postMessage({ type: 'frame', frame: liveFrame });
  }, [liveFrame, loading]);

  const keyHandler = useRef<(key: string, mod?: boolean) => boolean>(() => false);
  useEffect(() => {
    const ch = new BroadcastChannel('bibelgenerator');
    channel.current = ch;
    let lastSeen = 0;
    ch.onmessage = e => {
      if (e.data.type === 'hello') ch.postMessage({ type: 'frame', frame: liveFrameRef.current });
      if (e.data.type === 'hello' || e.data.type === 'alive') { lastSeen = Date.now(); setConnected(true); }
      if (e.data.type === 'bye') setConnected(false);
      if (e.data.type === 'key') keyHandler.current(e.data.key);
    };
    const timer = setInterval(() => { if (Date.now() - lastSeen > 3500) setConnected(false); }, 1000);
    (navigator as any).wakeLock?.request('screen').catch(() => {});
    return () => { clearInterval(timer); ch.close(); };
  }, []);

  const openOutput = async () => {
    let features = 'popup,width=1280,height=720';
    try {
      // Chrome/Edge: place the window directly on the projector
      const details = await (window as any).getScreenDetails?.();
      const other = details?.screens.find((s: any) => s !== details.currentScreen);
      if (other) features = `popup,left=${other.availLeft},top=${other.availTop},width=${other.availWidth},height=${other.availHeight}`;
    } catch { /* permission denied: ordinary window */ }
    if (!window.open('present.html', 'BibelGeneratorCast', features)) setNotice('Popup blockerades. Tillåt popup-fönster för den här sidan.');
  };

  // ---- navigation ----
  const remember = (ref: Ref) => setHistory(h => [ref, ...h.filter(x => formatRef(x) !== formatRef(ref))].slice(0, 12));
  const send = (ref: Ref, itemId?: string) => { setLive({ kind: 'bible', ref, itemId }); setScreen('text'); remember(ref); };
  const select = (ref: Ref, toLive = autoLive, itemId?: string) => {
    if (ref.book !== selection.book || ref.chapter !== selection.chapter) setShift(0);
    setSelection(ref);
    if (toLive) send(ref, itemId);
  };
  const showSong = (id: string, index: number, itemId?: string) => {
    setLive({ kind: 'song', songId: id, index, itemId });
    setScreen('text');
    if (itemId) setCursor({ itemId, index });
  };

  // ---- program: one long list of slides, so "next" is all it takes during the service ----
  const steps = program.flatMap(item => {
    if (item.type === 'bible') return [{ item, index: 0 }];
    const s = songs.find(x => x.id === item.songId);
    return s ? songSlides(s, item.order ?? s.order).map((_, index) => ({ item: item as ProgramItem, index })) : [];
  });

  const playStep = (step: { item: ProgramItem; index: number }) => {
    const { item, index } = step;
    setCursor({ itemId: item.id, index });
    const own = tab === 'service';
    if (item.type === 'bible') { if (!own) setTab('bible'); select(item.ref, true, item.id); }
    else { if (!own) setTab('songs'); setSongId(item.songId); setSongItemId(item.id); showSong(item.songId, index, item.id); }
  };

  const openItem = (item: ProgramItem) => playStep({ item, index: 0 });

  const stepProgram = (dir: 1 | -1) => {
    const at = steps.findIndex(s => s.item.id === cursor?.itemId && s.index === cursor.index);
    const next = steps[at < 0 ? 0 : at + dir];
    if (next) playStep(next);
  };

  /** Next/previous verse, continuing into the next chapter or book. */
  const neighbour = (ref: Ref, dir: 1 | -1): Ref => {
    if (!bible1) return ref;
    const numbers = versesIn(ref.book, ref.chapter).map(v => v[0]);
    const next = dir > 0 ? numbers.find(n => n > (ref.end ?? ref.verse)) : numbers.filter(n => n < ref.verse).at(-1);
    if (next !== undefined) return { book: ref.book, chapter: ref.chapter, verse: next };
    let book = ref.book;
    const chapters = chapterNumbers(bible1, book);
    let chapter = chapters[chapters.indexOf(ref.chapter) + dir];
    if (chapter === undefined) {
      book += dir;
      chapter = dir > 0 ? chapterNumbers(bible1, book)[0] : chapterNumbers(bible1, book).at(-1)!;
      if (!chapter) return ref;
    }
    const verses = versesIn(book, chapter);
    return { book, chapter, verse: (dir > 0 ? verses[0] : verses.at(-1))?.[0] ?? 1 };
  };

  const stepChapter = (dir: 1 | -1) => {
    const chapters = chapterNumbers(bible1, selection.book);
    const chapter = chapters[chapters.indexOf(selection.chapter) + dir];
    if (chapter !== undefined) select({ book: selection.book, chapter, verse: 1 });
  };

  /** Clicker / space: always moves what the audience sees. */
  const advance = (dir: 1 | -1) => {
    if (screen !== 'text') { setScreen('text'); return; }
    if (live.itemId && program.some(i => i.id === live.itemId)) stepProgram(dir);
    else if (live.kind === 'song') {
      const s = songs.find(x => x.id === live.songId);
      const count = s ? songSlides(s).length : 0;
      showSong(live.songId, Math.max(0, Math.min(count - 1, live.index + dir)));
    } else select(neighbour(live.ref, dir), true);
  };

  const stepItem = (dir: 1 | -1) => {
    const at = program.findIndex(i => i.id === cursor?.itemId);
    const item = program[at < 0 ? 0 : at + dir];
    if (item) openItem(item);
  };

  const addToQueue = (refs: Ref[]) => setProgram(p => [...p, ...refs.map(ref => ({ id: uid(), type: 'bible' as const, ref }))]);
  const addSong = (s: Song) => setProgram(p => [...p, { id: uid(), type: 'song', songId: s.id }]);

  // ---- song library ----
  useEffect(() => {
    allSongs().then(list => { setSongs(list); setSongsLoaded(true); }, () => { setSongsLoaded(true); setNotice('Sångerna kunde inte läsas.'); });
    // ask the browser never to clear the saved songs on its own
    navigator.storage?.persist?.();
  }, []);

  const storeSong = (s: Song) => {
    setSongs(list => (list.some(x => x.id === s.id) ? list.map(x => (x.id === s.id ? s : x)) : [...list, s]));
    saveSong(s).catch(() => setNotice(`Kunde inte spara ”${s.title}”.`));
  };
  const openSong = (s: Song) => { if (tab !== 'service') setTab('songs'); setSongId(s.id); setSongItemId(undefined); };

  const importSongs = async (files: File[]) => {
    const found: Song[] = [];
    for (const file of files) {
      if (/\.json$/i.test(file.name) && await openServiceFile(file)) continue;
      try { found.push(...await songsFromFile(file)); }
      catch (e) { setNotice((e as Error).message); }
    }
    addImported(found);
  };

  /** Songs already in the library are kept (with their edits) unless the user asks to replace them. */
  const addImported = (found: Song[]) => {
    if (!found.length) return;
    const existing = found.filter(s => songs.some(x => x.title === s.title));
    const replace = existing.length > 0 && confirm(`Finns redan: ${existing.map(s => s.title).join(', ')}.\n\nOK = ersätt med filens text (dina ändringar försvinner).\nAvbryt = behåll de sparade.`);
    const result = found.map(s => {
      const same = songs.find(x => x.title === s.title);
      if (same && !replace) return same;
      if (same) s.id = same.id; // the program still points to the song
      storeSong(s);
      return s;
    });
    openSong(result[0]);
    setImported(result);
  };

  const deleteSong = (s: Song) => {
    if (!confirm(`Ta bort ”${s.title}” för gott?`)) return;
    setSongs(list => list.filter(x => x.id !== s.id));
    setServices(list => list.map(x => ({ ...x, items: x.items.filter(i => i.type !== 'song' || i.songId !== s.id) })));
    removeSong(s.id);
  };

  const saveFile = (name: string, href: string) => {
    const a = document.createElement('a');
    a.download = name;
    a.href = href;
    a.click();
  };
  const backup = () => saveFile(`sanger-${new Date().toISOString().slice(0, 10)}.json`,
    URL.createObjectURL(new Blob([JSON.stringify({ songs, services })], { type: 'application/json' })));
  const restore = async (file: File) => {
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data.songs)) throw new Error();
      data.songs.forEach(storeSong);
      const saved: Service[] = Array.isArray(data.services) ? data.services
        : Array.isArray(data.program) && data.program.length ? [newService(serviceName(), data.program)] : [];
      setServices(list => [...list, ...saved.filter(s => !list.some(x => x.id === s.id))]);
    } catch { setNotice('Filen är inte en säkerhetskopia av sångerna.'); }
  };

  // ---- services ----
  const showService = (id: string) => { setServiceId(id); setCursor(undefined); setSongItemId(undefined); };
  const addService = (s: Service) => {
    let name = s.name;
    for (let n = 2; services.some(x => x.name === name); n++) name = `${s.name} (${n})`; // tell them apart in the list
    setServices(list => [...list, { ...s, name }]);
    showService(s.id);
  };
  const deleteService = () => {
    if (!confirm(`Ta bort ”${service.name}”? Sångerna finns kvar.`)) return;
    const rest = services.filter(s => s.id !== service.id);
    const next = rest.length ? rest : [newService(serviceName())];
    setServices(next);
    showService(next.at(-1)!.id);
  };
  const exportService = () => saveFile(`${service.name.replace(/[^\p{L}\p{N}-]+/gu, '-') || 'service'}.json`,
    URL.createObjectURL(new Blob([serviceFile(service, songs)], { type: 'application/json' })));
  /** false when the file is not a service, so it can be read as songs instead. */
  const openServiceFile = async (file: File) => {
    const read = readServiceFile(await file.text());
    if (!read) return false;
    const changed = read.songs.filter(s => songs.some(x => x.id === s.id && x.updated !== s.updated));
    const replace = changed.length > 0 && confirm(`Finns redan i en annan version: ${changed.map(s => s.title).join(', ')}.\n\nOK = använd filens version.\nAvbryt = behåll de sparade.`);
    read.songs.filter(s => replace || !songs.some(x => x.id === s.id)).forEach(storeSong);
    addService(read.service);
    setTab('service');
    return true;
  };

  // drop song files anywhere in the window
  const importRef = useRef(importSongs);
  importRef.current = importSongs;
  useEffect(() => {
    const over = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      setDragging(e.type === 'dragover');
    };
    const leave = (e: DragEvent) => { if (!e.relatedTarget) setDragging(false); };
    const drop = (e: DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const files = Array.from(e.dataTransfer?.files ?? []).filter(f => /\.(json|pdf|html?|txt)$/i.test(f.name));
      if (files.length) importRef.current(files);
    };
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => { window.removeEventListener('dragover', over); window.removeEventListener('dragleave', leave); window.removeEventListener('drop', drop); };
  }, []);

  const toggle = (s: Screen) => setScreen(current => (current === s ? 'text' : s));
  const cycleMode = () => setMode(m => (m === 'both' ? 'first' : m === 'first' ? 'second' : 'both'));

  keyHandler.current = (key, mod) => {
    if (mod && key === 'ArrowDown') stepItem(1);
    else if (mod && key === 'ArrowUp') stepItem(-1);
    else if (mod) return false;
    else if (key === ' ' || key === 'PageDown') advance(1);
    else if (key === 'PageUp') advance(-1);
    else if (key === 'ArrowRight' || key === 'ArrowDown') { if (tab !== 'bible') advance(1); else select(neighbour(selection, 1)); }
    else if (key === 'ArrowLeft' || key === 'ArrowUp') { if (tab !== 'bible') advance(-1); else select(neighbour(selection, -1)); }
    else if (key === 'Enter') { if (tab === 'bible') send(selection); }
    else if (key === '.' || key === 'b' || key === 'B') toggle('black');
    else if (key === 'Escape') { if (help) setHelp(false); else if (showDesign) setShowDesign(false); else if (editing) setEditing(false); else toggle('clear'); }
    else if (key === ',') cycleMode();
    else return false;
    return true;
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('input:not([type=range]):not([type=checkbox]), textarea, select')) return;
      const mod = e.metaKey || e.ctrlKey;
      if (e.altKey || (mod && !e.key.startsWith('Arrow'))) return;
      if (target.closest('input') && e.key.startsWith('Arrow')) return;
      if (keyHandler.current(e.key, mod)) { e.preventDefault(); return; }
      // any other letter or digit starts a search
      if (e.key.length === 1 && /[\p{L}\p{N}]/u.test(e.key) && !target.closest('[data-songs]')) searchRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => { activeVerse.current?.scrollIntoView({ block: 'nearest' }); }, [selection, bible1]);

  // ---- files ----
  const onBackgroundFile = async (file?: File) => {
    if (!file) return;
    // scaled down so it fits in storage and reaches the projector quickly
    const bitmap = await createImageBitmap(file);
    const s = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
    const c = document.createElement('canvas');
    c.width = bitmap.width * s; c.height = bitmap.height * s;
    c.getContext('2d')!.drawImage(bitmap, 0, 0, c.width, c.height);
    pickBackground(c.toDataURL('image/jpeg', 0.85));
  };

  const onXmlFiles = async (files: FileList | null) => {
    for (const file of Array.from(files ?? [])) {
      try { await importXml(file); } catch (e) { setNotice((e as Error).message); }
    }
    setVersions(await listVersions());
  };

  const download = () => {
    if (!liveCanvas.current) return;
    const a = document.createElement('a');
    a.download = `${liveName.replace(/[: ]/g, '-')}.png`;
    a.href = liveCanvas.current.toDataURL('image/png');
    a.click();
  };

  // With a song on the workbench, the design panel changes that song only.
  const currentItem = program.find(i => i.id === cursor?.itemId);
  const shownSong = tab === 'songs' ? song
    : tab === 'service' && currentItem?.type === 'song' ? songs.find(s => s.id === currentItem.songId) : undefined;
  const look: Design = shownSong ? { ...design, ...shownSong.design } : design;
  const patchSong = (patch: Partial<Song>) => shownSong && storeSong({ ...shownSong, ...patch, updated: Date.now() });
  const set = <K extends keyof Design>(key: K, value: Design[K]) => (shownSong && key !== 'aspectRatio'
    ? patchSong({ design: { ...shownSong.design, [key]: value } })
    : setDesign(d => ({ ...d, [key]: value })));
  const pickBackground = (url: string) => (shownSong ? patchSong({ background: url }) : setBackground(url));
  const shownBackground = shownSong?.background ?? background;

  const versionSelect = (value: string | undefined, onChange: (id: string) => void) => (
    <select value={value ?? ''} onChange={e => { onChange(e.target.value); e.target.blur(); }}
      className="field">
      {(['sv', 'ar', 'en'] as const).map(lang => (
        <optgroup key={lang} label={LANG_LABELS[lang]}>
          {versions.filter(v => v.lang === lang).map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
        </optgroup>
      ))}
    </select>
  );

  const liveSong = live.kind === 'song' ? songs.find(s => s.id === live.songId) : undefined;
  const liveName = live.kind === 'bible' ? formatRef(live.ref) : liveSong?.title ?? '';
  const onAirRef = live.kind === 'bible' ? live.ref : undefined;

  const verses = versesIn(selection.book, selection.chapter);
  const chapters = chapterNumbers(bible1, selection.book);

  const refList = (items: Ref[], extra?: (i: number) => React.ReactNode) => items.map((r, i) => (
    <div key={i} className={`flex items-center gap-1 row ${onAirRef && formatRef(r) === formatRef(onAirRef) ? 'row-on' : ''}`}>
      <button onClick={e => { select(r); e.currentTarget.blur(); }} className="min-w-0 flex-1 break-words px-2 py-1.5 text-left text-sm leading-snug">{formatRef(r)}</button>
      {extra?.(i)}
    </div>
  ));

  const railItem = (on: boolean) =>
    `flex w-14 flex-col items-center gap-1 rounded-xl py-2 text-[10px] font-medium transition-colors ${on ? 'bg-accent/15 text-accent' : 'text-faint hover:bg-raised hover:text-ink'}`;

  return (
    <div className="flex min-h-screen flex-col bg-night lg:h-screen lg:flex-row">
      <nav className="flex shrink-0 items-center gap-1 border-line bg-surface p-2 lg:w-[72px] lg:flex-col lg:border-r">
        <div className="mr-2 flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-sm font-bold text-accent-ink lg:mb-3 lg:mr-0" title="Service Manager">SM</div>
        {([['service', 'Service', ListOrdered], ['bible', 'Bibel', BookOpen], ['songs', 'Lovsång', Music]] as const).map(([t, label, Icon]) => (
          <button key={t} onClick={e => { setTab(t); e.currentTarget.blur(); }} className={railItem(tab === t)}>
            <Icon className="h-5 w-5" /> {label}
          </button>
        ))}
        <span className="flex-1" />
        <button data-tip="design" onClick={() => setShowDesign(s => !s)} className={railItem(showDesign)}>
          <SlidersHorizontal className="h-5 w-5" /> Design
        </button>
        <button onClick={() => setHelp(h => !h)} className={railItem(help)} title="Tips"><Info className="h-5 w-5" /> Tips</button>
      </nav>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="relative z-40 flex h-16 shrink-0 items-center gap-3 border-b border-line px-4">
          <QuickSearch tip="search" inputRef={searchRef} onGo={r => { if (tab !== 'service') setTab('bible'); select(r, tab === 'service' || autoLive); }} onQueue={addToQueue} />
          <span className="flex-1" />
          <button data-tip="cast" onClick={openOutput} className={`btn !h-10 ${connected ? 'bg-ok/15 text-ok hover:bg-ok/20' : 'btn-primary'}`}>
            {connected ? <span className="h-2 w-2 rounded-full bg-ok" /> : <Tv className="h-4 w-4" />}
            {connected ? 'Skärm ansluten' : 'Kasta till skärm'}
          </button>
          {connected && (
            <button onClick={() => channel.current?.postMessage({ type: 'close' })} className="btn btn-quiet !px-2" title="Stäng presentationen"><X className="h-4 w-4" /></button>
          )}
        </header>

        {notice && (
          <button onClick={() => setNotice('')} className="flex items-center justify-between gap-3 bg-live/15 px-4 py-2 text-left text-sm text-live">{notice}<X className="h-4 w-4 shrink-0" /></button>
        )}

        <main className={`grid min-h-0 flex-1 grid-cols-1 ${tab === 'service' ? 'lg:grid-cols-[260px_minmax(0,1fr)_280px] xl:grid-cols-[300px_minmax(0,1fr)_400px]' : 'lg:grid-cols-[280px_minmax(0,1fr)_232px] xl:grid-cols-[340px_minmax(0,1fr)_288px]'}`}>
          <section data-tip="left" data-songs={tab === 'songs' || undefined} className="flex h-[60vh] min-h-0 flex-col border-line bg-surface/60 p-3 lg:h-auto lg:border-r">
            {tab === 'service' ? (
              <ServicePanel services={services} service={service} songs={songs} onSelect={showService}
                onNew={() => addService(newService(serviceName()))}
                onRename={name => setServices(list => list.map(s => (s.id === service.id ? { ...s, name } : s)))}
                onDelete={deleteService} onExport={exportService} onAddSong={addSong}
                onOpenFile={async f => { if (!await openServiceFile(f)) setNotice(`${f.name} är inte en exporterad service.`); }}
                search={<QuickSearch inputRef={addRef} placeholder="t.ex. joh 3 16" hint="Enter lägger till" onGo={r => addToQueue([r])} onQueue={addToQueue} />} />
            ) : tab === 'songs' ? (
              <Library songs={songs} selectedId={song?.id} onSelect={openSong} onAdd={addSong} onDelete={deleteSong}
                onFiles={importSongs} onPaste={() => setPasting(true)} onBackup={backup} onRestore={restore} />
            ) : (<>
              <div className="mb-3 space-y-1.5 border-b border-line pb-3">
                <div className="flex items-center gap-1.5">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className={mode === 'second' ? 'opacity-40' : ''}>{versionSelect(v1?.id, setId1)}</div>
                    <div className={mode === 'first' ? 'opacity-40' : ''}>{versionSelect(v2?.id, setId2)}</div>
                  </div>
                  <button onClick={() => { setId1(v2!.id); setId2(v1!.id); }} disabled={!v2} className="icon-btn" title="Byt plats"><ArrowLeftRight className="h-4 w-4 rotate-90" /></button>
                </div>
                {mode !== 'first' && (
                  <div className="flex items-center justify-between text-xs text-faint" title="Om text 2 är förskjuten en vers">
                    Versjustering för text 2
                    <span className="flex items-center gap-1">
                      <button onClick={() => setShift(s => s - 1)} className="icon-btn !px-2">−</button>
                      <span className="w-5 text-center tabular-nums text-muted">{shift > 0 ? `+${shift}` : shift}</span>
                      <button onClick={() => setShift(s => s + 1)} className="icon-btn !px-2">+</button>
                    </span>
                  </div>
                )}
              </div>
              <div className="mb-2 space-y-1.5">
                <select value={selection.book} onChange={e => { select({ book: +e.target.value, chapter: 1, verse: 1 }); e.target.blur(); }} className="field font-semibold">
                  {BOOKS.map(b => <option key={b.n} value={b.n}>{b[leadLang]}</option>)}
                </select>
                <div className="flex items-center gap-1">
                  <button onClick={e => { stepChapter(-1); e.currentTarget.blur(); }} className="icon-btn" title="Föregående kapitel"><ChevronLeft className="h-4 w-4" /></button>
                  <select value={selection.chapter} onChange={e => { select({ book: selection.book, chapter: +e.target.value, verse: 1 }); e.target.blur(); }} className="field !w-auto flex-1 text-center font-semibold">
                    {chapters.map(c => <option key={c} value={c}>Kapitel {c}</option>)}
                  </select>
                  <button onClick={e => { stepChapter(1); e.currentTarget.blur(); }} className="icon-btn" title="Nästa kapitel"><ChevronRight className="h-4 w-4" /></button>
                </div>
              </div>
              <div className="-mr-1 flex-1 space-y-px overflow-y-auto pr-1" dir={leadLang === 'ar' ? 'rtl' : 'ltr'}>
                {!bible1 && <p className="p-2 text-sm text-faint">Laddar...</p>}
                {verses.map(([n, text]) => {
                  const selected = n >= selection.verse && n <= (selection.end ?? selection.verse);
                  const onAir = onAirRef?.book === selection.book && onAirRef.chapter === selection.chapter && n >= onAirRef.verse && n <= (onAirRef.end ?? onAirRef.verse);
                  return (
                    <button key={n} ref={n === selection.verse ? activeVerse : undefined}
                      onClick={e => {
                        select(e.shiftKey && n > selection.verse ? { ...selection, end: n } : { book: selection.book, chapter: selection.chapter, verse: n });
                        e.currentTarget.blur();
                      }}
                      className={`row flex w-full gap-2.5 border-s-2 px-2.5 py-2 text-start leading-relaxed ${leadLang === 'ar' ? 'text-[17px]' : 'text-sm'} ${selected ? 'row-on text-ink' : 'text-muted'} ${onAir ? (connected ? 'border-live' : 'border-faint') : 'border-transparent'}`}>
                      <span className={`w-5 shrink-0 text-xs font-semibold leading-6 tabular-nums ${selected ? 'text-accent' : 'text-faint'}`}>{n}</span><span>{text}</span>
                    </button>
                  );
                })}
              </div>
            </>)}
          </section>

          <section className="flex min-h-0 min-w-0 flex-col">
            <div className="flex h-12 shrink-0 items-center gap-2 px-4">
              <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold tracking-wider ${connected ? 'bg-live text-white' : 'bg-raised text-faint'}`}>{connected ? 'LIVE' : 'IDLE'}</span>
              <span dir="auto" className="line-clamp-2 min-w-0 flex-1 break-words text-sm font-semibold leading-tight">{liveName}</span>
              {tab === 'bible' && (
                <label data-tip="auto" className="flex cursor-pointer select-none items-center gap-2 px-1 text-[13px] text-muted">
                  <input type="checkbox" checked={autoLive} onChange={e => { setAutoLive(e.target.checked); e.target.blur(); }} className="peer sr-only" />
                  <span className="relative h-5 w-9 rounded-full bg-hover transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-ink after:transition-transform peer-checked:bg-accent peer-checked:after:translate-x-4 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-accent" />
                  Visa direkt
                </label>
              )}
              {tab === 'bible' && <button onClick={e => { addToQueue([selection]); e.currentTarget.blur(); }} className="btn btn-quiet"><ListPlus className="h-4 w-4" /> <span className="hidden xl:inline">Till körschemat</span></button>}
              <button onClick={download} className="icon-btn" title="Spara bild"><Download className="h-4 w-4" /></button>
            </div>

            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4">
              <SlideCanvas frame={liveFrame} onCanvas={c => (liveCanvas.current = c)}
                className={`mx-auto h-auto w-auto max-w-full shrink-0 rounded-xl ${connected ? 'ring-2 ring-live' : 'ring-1 ring-line'} ${tab === 'songs' || (tab === 'service' && live.kind === 'song') ? 'max-h-[38vh]' : autoLive || tab === 'service' ? 'max-h-[64vh]' : 'max-h-[36vh]'}`} />
              {tab === 'bible' && !autoLive && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="label">Förbereder · {formatRef(selection)}</span>
                    <button onClick={e => { send(selection); e.currentTarget.blur(); }} className="btn btn-primary">
                      <Send className="h-4 w-4" /> Visa <kbd className="font-sans text-[11px] opacity-60">Enter</kbd>
                    </button>
                  </div>
                  <SlideCanvas frame={previewFrame} className="mx-auto h-auto max-h-[28vh] w-auto max-w-full rounded-xl ring-1 ring-line" />
                </div>
              )}
              {(tab === 'songs' || (tab === 'service' && live.kind === 'song' && live.songId === song?.id)) && song && (
                <SlidePicker song={song} order={itemOrder(song, songItemId)} connected={connected}
                  liveIndex={live.kind === 'song' && live.songId === song.id && live.itemId === songItemId ? live.index : -1}
                  onChange={storeSong} onShow={i => showSong(song.id, i, songItemId)} onEdit={() => setEditing(true)} onAdd={() => addSong(song)} />
              )}
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-line bg-surface px-3 py-3 xl:px-4">
              <div data-tip="mode" className="seg" title="Komma (,) växlar">
                {([['both', '1+2', 'Två texter'], ['first', '1', 'Bara text 1'], ['second', '2', 'Bara text 2']] as const).map(([m, label, title]) => (
                  <button key={m} onClick={e => { setMode(m); e.currentTarget.blur(); }} className={mode === m ? 'on' : ''} title={title}>{label}</button>
                ))}
              </div>
              <div data-tip="next" className="flex min-w-[170px] flex-1 gap-2">
                <button onClick={e => { advance(-1); e.currentTarget.blur(); }} className="btn btn-soft !h-12 !px-4" title="Förra"><ChevronLeft className="h-5 w-5" /></button>
                <button onClick={e => { advance(1); e.currentTarget.blur(); }} className="btn btn-primary !h-12 flex-1 !text-base">Nästa <ChevronRight className="h-5 w-5" /></button>
              </div>
              <div data-tip="blank" className="flex gap-2">
                <button onClick={e => { toggle('clear'); e.currentTarget.blur(); }} className={`btn !h-12 ${screen === 'clear' ? 'bg-ink text-night' : 'btn-soft'}`} title="Dölj text (Esc)"><EyeOff className="h-4 w-4" /><span className="hidden xl:inline">Dölj text</span></button>
                <button onClick={e => { toggle('black'); e.currentTarget.blur(); }} className={`btn !h-12 ${screen === 'black' ? 'bg-live text-white' : 'btn-soft'}`} title="Svart (B)"><Moon className="h-4 w-4" /><span className="hidden xl:inline">Svart</span></button>
              </div>
            </div>
          </section>

          <aside data-tip="program" className="flex min-h-[240px] flex-col border-line bg-surface/60 lg:min-h-0 lg:border-l">
            <div className="flex h-12 shrink-0 items-center gap-1 px-3">
              <h2 className="min-w-0 flex-1 truncate text-sm font-semibold" title={service.name}>{tab === 'service' ? 'Körschema' : service.name}</h2>
              {program.length > 0 && (<>
                <button onClick={e => { playStep(steps[0]); e.currentTarget.blur(); }} disabled={!steps.length} className="btn btn-quiet !h-8 !px-2 !text-xs">Från början</button>
                <button onClick={() => confirm('Tömma hela körschemat? Sångerna finns kvar.') && setProgram([])} className="icon-btn hover:!text-live" title="Töm körschemat"><Trash2 className="h-4 w-4" /></button>
              </>)}
            </div>
            <div className="flex min-h-0 flex-1 flex-col px-2">
              <Program items={program} songs={songs} activeId={cursor?.itemId} onOpen={openItem} onChange={setProgram} />
              {cursor && !live.itemId && (
                <button onClick={e => { const at = steps.find(s => s.item.id === cursor.itemId && s.index === cursor.index); if (at) playStep(at); e.currentTarget.blur(); }}
                  className="btn btn-primary mt-2">Tillbaka till körschemat</button>
              )}
            </div>
            {history.length > 0 && (
              <details className="max-h-[40%] shrink-0 overflow-y-auto border-t border-line px-2 py-2">
                <summary className="label cursor-pointer select-none px-1">Senast visade</summary>
                <div className="mt-1">{refList(history)}</div>
              </details>
            )}
          </aside>
        </main>
      </div>

      {editing && song && <Editor song={song} backgrounds={BACKGROUNDS} onChange={storeSong} onClose={() => setEditing(false)} />}
      {pasting && (
        <PasteDialog onClose={() => setPasting(false)} onSave={(title, body) => {
          try { addImported(songsFromText(title, body)); setPasting(false); }
          catch (e) { setNotice((e as Error).message); }
        }} />
      )}
      {dragging && (
        <div className="pointer-events-none fixed inset-3 z-[60] flex items-center justify-center rounded-2xl border-2 border-dashed border-accent bg-night/80 text-xl font-semibold text-accent">Släpp sångfilerna här</div>
      )}

      {help && (
        <Help onClose={() => setHelp(false)} onShow={(tip: Tip) => {
          if (tip.tab) setTab(tip.tab);
          if (tip.target) setTimeout(() => flash(tip.target!), 50);
        }} />
      )}
      {imported.length > 0 && (
        <div className="sheet fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 whitespace-nowrap rounded-xl border py-2 pl-4 pr-2 text-sm">
          {imported.length === 1 ? imported[0].title : `${imported.length} sånger`}
          <button onClick={() => { imported.forEach(addSong); setImported([]); }} className="btn btn-primary"><ListPlus className="h-4 w-4" /> Till körschemat</button>
          <button onClick={() => setImported([])} className="icon-btn"><X className="h-4 w-4" /></button>
        </div>
      )}

      {showDesign && (
        <div className="sheet fixed bottom-0 right-0 top-0 z-50 w-80 space-y-5 overflow-y-auto border-l p-5">
          <div className="flex items-center justify-between">
            <h2 dir="auto" className="min-w-0 flex-1 text-sm font-semibold">{shownSong ? `Design · ${shownSong.title}` : 'Design'}</h2>
            <button onClick={() => setShowDesign(false)} className="icon-btn"><X className="h-4 w-4" /></button>
          </div>
          <div className="seg w-full [&>button]:flex-1">
            {(Object.keys(LAYOUTS) as Design['aspectRatio'][]).map(r => (
              <button key={r} onClick={() => set('aspectRatio', r)} className={design.aspectRatio === r ? 'on' : ''}>{r}</button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {BACKGROUNDS.map(url => (
              <button key={url} onClick={() => pickBackground(url)} className={`aspect-video overflow-hidden rounded-lg ring-2 ${shownBackground === url ? 'ring-accent' : 'ring-transparent hover:ring-hover'}`}>
                <img src={url} className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
          <label className="btn btn-soft w-full cursor-pointer">
            Egen bakgrund
            <input type="file" accept="image/*" className="hidden" onChange={e => onBackgroundFile(e.target.files?.[0])} />
          </label>
          <Slider label="Mörkläggning" value={look.dim} min={0} max={85} show={`${look.dim}%`} onChange={v => set('dim', v)} />
          {shownSong ? (<>
            <Slider label="Textstorlek" value={shownSong.scale} min={0.5} max={1.6} step={0.05} show={`${Math.round(shownSong.scale * 100)}%`} onChange={v => patchSong({ scale: v })} />
            <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={shownSong.columns} onChange={e => patchSong({ columns: e.target.checked })} /> Språken sida vid sida</label>
            <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={shownSong.showTitle} onChange={e => patchSong({ showTitle: e.target.checked })} /> Visa titeln på bilden</label>
          </>) : (
            <Slider label="Textstorlek" value={design.sizeVerses} min={0} max={4} show={SIZE_LABELS[design.sizeVerses]} onChange={v => set('sizeVerses', v)} />
          )}
          <Slider label="Mellanrum texter" value={look.verseGap} min={0} max={400} step={10} onChange={v => set('verseGap', v)} />
          <Slider label="Text vertikalt" value={look.shiftVersesY} min={-500} max={500} step={5} onChange={v => set('shiftVersesY', v)} />
          <Slider label="Text horisontellt" value={look.shiftVersesX} min={-500} max={500} step={5} onChange={v => set('shiftVersesX', v)} />
          <Slider label="Rubrik storlek" value={look.sizeCV} min={0} max={4} show={SIZE_LABELS[look.sizeCV]} onChange={v => set('sizeCV', v)} />
          <Slider label="Rubrik vertikalt" value={look.shiftCVY} min={-500} max={500} step={5} onChange={v => set('shiftCVY', v)} />
          <Slider label="Rubrik horisontellt" value={look.shiftCVX} min={-500} max={500} step={5} onChange={v => set('shiftCVX', v)} />
          <label className="flex items-center gap-2 text-[13px]">
            <input type="checkbox" checked={look.showVersions} onChange={e => set('showVersions', e.target.checked)} />
            Visa översättningens namn på bilden
          </label>
          <div className="space-y-2 border-t border-line pt-4">
            <label className="btn btn-soft w-full cursor-pointer">
              <Upload className="h-4 w-4" /> Importera egen XML-bibel
              <input type="file" accept=".xml" multiple className="hidden" onChange={e => onXmlFiles(e.target.files)} />
            </label>
            <button onClick={() => (shownSong ? patchSong({ design: undefined, background: undefined, scale: 1 }) : setDesign(DEFAULT_DESIGN))} className="btn btn-quiet w-full">
              {shownSong ? 'Samma som appen' : 'Återställ design'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
