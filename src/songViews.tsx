// Song library, slide picker, editor and the service program list.
import React, { useState } from 'react';
import { ArrowDown, ArrowUp, ClipboardPaste, Copy, ListPlus, Music, Pencil, Plus, Trash2, Upload, X, BookOpen } from 'lucide-react';
import { bookName } from './books.ts';
import { songSlides, uid, type ProgramItem, type Section, type Song } from './songs.ts';

const move = <T,>(list: T[], i: number, dir: 1 | -1) => {
  const next = [...list];
  if (next[i + dir] !== undefined) [next[i], next[i + dir]] = [next[i + dir], next[i]];
  return next;
};

export function Library({ songs, selectedId, onSelect, onAdd, onDelete, onFiles, onPaste, onBackup, onRestore }: {
  songs: Song[]; selectedId?: string;
  onSelect: (s: Song) => void; onAdd: (s: Song) => void; onDelete: (s: Song) => void;
  onFiles: (f: File[]) => void; onPaste: () => void; onBackup: () => void; onRestore: (f: File) => void;
}) {
  const [query, setQuery] = useState('');
  const q = query.toLowerCase();
  const shown = songs
    .filter(s => !q || s.title.toLowerCase().includes(q) || s.sections.some(x => `${x.text} ${x.second}`.toLowerCase().includes(q)))
    .sort((a, b) => a.title.localeCompare(b.title, 'sv'));

  return (
    <>
      <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Sök titel eller text..." className="field mb-2"
        onKeyDown={e => {
          if (e.key === 'Enter' && shown[0]) { onSelect(shown[0]); e.currentTarget.blur(); }
          if (e.key === 'Escape') { setQuery(''); e.currentTarget.blur(); }
        }} />
      <label data-tip="drop" className="btn mb-3 cursor-pointer border border-dashed border-hover text-muted hover:border-accent hover:text-accent">
        <Upload className="h-4 w-4" /> Lägg till sånger
        <input type="file" multiple accept=".json,.pdf,.html,.htm,.txt" className="hidden" onChange={e => { onFiles(Array.from(e.target.files ?? [])); e.target.value = ''; }} />
      </label>
      <div className="flex-1 space-y-px overflow-y-auto">
        {shown.length === 0 && <p className="p-2 text-xs text-faint">{songs.length ? 'Ingen träff' : 'Inga sånger än'}</p>}
        {shown.map(s => (
          <div key={s.id} className={`row group flex items-center pr-1 ${s.id === selectedId ? 'row-on' : ''}`}>
            <button onClick={e => { onSelect(s); e.currentTarget.blur(); }} dir="auto" title={s.title}
              className={`min-w-0 flex-1 break-words px-2.5 py-2.5 text-start text-sm leading-snug ${s.id === selectedId ? 'font-semibold text-ink' : 'text-muted'}`}>{s.title}</button>
            <button onClick={() => onAdd(s)} className="icon-btn" title="Lägg till i körschemat"><ListPlus className="h-4 w-4" /></button>
            <button onClick={() => onDelete(s)} className="icon-btn opacity-0 hover:!text-live focus-visible:opacity-100 group-hover:opacity-100" title="Ta bort sången"><Trash2 className="h-3.5 w-3.5" /></button>
          </div>
        ))}
      </div>
      <div data-tip="backup" className="mt-2 flex gap-1 border-t border-line pt-2">
        <button onClick={onPaste} className="btn btn-quiet flex-1 !px-2 !text-xs" title="Klistra in text"><ClipboardPaste className="h-3.5 w-3.5" /> Text</button>
        <button onClick={onBackup} className="btn btn-quiet flex-1 !px-2 !text-xs" title="Säkerhetskopiera sångerna">Spara kopia</button>
        <label className="btn btn-quiet flex-1 cursor-pointer !px-2 !text-xs" title="Återställ från kopia">
          Återställ
          <input type="file" accept=".json" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) onRestore(f); e.target.value = ''; }} />
        </label>
      </div>
    </>
  );
}

export function SlidePicker({ song, order, liveIndex, connected, onShow, onEdit, onAdd, onChange }: {
  song: Song; order: string[]; liveIndex: number; connected: boolean; onShow: (i: number) => void; onEdit: () => void; onAdd: () => void; onChange: (s: Song) => void;
}) {
  const [editing, setEditing] = useState<number>();
  const slides = songSlides(song, order);

  /** Writes the new text of one slide back into its section (and so into every repeat of it). */
  const save = (index: number, text: string, second: string) => {
    const slide = slides[index];
    const first = order.flatMap(id => songSlides(song, [id]).map((_, part) => part))[index];
    const replace = (all: string, value: string) => {
      const pages = all.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
      pages[first] = value.trim();
      return Array.from(pages, p => p ?? '').filter(Boolean).join('\n\n');
    };
    setEditing(undefined);
    if (text === slide.text && second === slide.second) return;
    onChange({
      ...song, updated: Date.now(),
      sections: song.sections.map(s => (s.id === slide.sectionId
        ? { ...s, text: text === slide.text ? s.text : replace(s.text, text), second: second === slide.second ? s.second : replace(s.second, second) }
        : s)),
    });
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1">
        <h2 dir="auto" className="line-clamp-2 min-w-0 flex-1 break-words text-sm font-semibold leading-tight">{song.title}</h2>
        <button onClick={onAdd} className="btn btn-quiet"><ListPlus className="h-4 w-4" /> Till körschemat</button>
        <button onClick={onEdit} className="btn btn-soft"><Pencil className="h-3.5 w-3.5" /> Redigera</button>
      </div>
      <div data-tip="slides" className="grid grid-cols-2 xl:grid-cols-3 gap-2">
        {slides.map((slide, i) => editing === i ? (
          <SlideEditor key={`${i}-edit`} label={slide.label} text={slide.text} second={slide.second} onSave={(a, b) => save(i, a, b)} onCancel={() => setEditing(undefined)} />
        ) : (
          <div key={i} className="relative group">
            <button onClick={e => { onShow(i); e.currentTarget.blur(); }} onDoubleClick={() => setEditing(i)}
              className={`flex h-28 w-full flex-col justify-start gap-1 overflow-hidden rounded-xl p-2.5 text-start ring-1 transition-colors ${i === liveIndex ? (connected ? 'bg-live/10 ring-2 ring-live' : 'bg-raised ring-2 ring-faint') : 'bg-surface ring-line hover:bg-raised hover:ring-hover'}`}>
              <span className={`text-[11px] font-semibold ${i === liveIndex && connected ? 'text-live' : 'text-accent'}`}>{i + 1} · {slide.label}</span>
              <span dir="auto" className="block w-full whitespace-pre-line text-xs leading-snug text-muted">{slide.text || slide.second}</span>
            </button>
            <button onClick={() => setEditing(i)} className="icon-btn absolute right-1 top-1 !p-1 opacity-50 group-hover:opacity-100" title="Ändra texten"><Pencil className="h-3 w-3" /></button>
          </div>
        ))}
      </div>
    </div>
  );
}

function SlideEditor({ label, text, second, onSave, onCancel }: {
  label: string; text: string; second: string; onSave: (a: string, b: string) => void; onCancel: () => void;
}) {
  const [a, setA] = useState(text);
  const [b, setB] = useState(second);
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); onCancel(); }
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) onSave(a, b);
  };
  return (
    <div className="col-span-full space-y-2 rounded-xl bg-surface p-2.5 ring-1 ring-accent"
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) onSave(a, b); }}>
      <div className="flex justify-between items-center">
        <span className="text-[11px] font-semibold text-accent">{label}</span>
        <button onClick={() => onSave(a, b)} className="btn btn-primary !h-7 !text-xs">Klar</button>
      </div>
      <div className={`grid gap-2 ${second ? 'grid-cols-2' : ''}`}>
        <textarea autoFocus dir="auto" rows={6} value={a} onChange={e => setA(e.target.value)} onKeyDown={keys} className="field" />
        {second && <textarea dir="auto" rows={6} value={b} onChange={e => setB(e.target.value)} onKeyDown={keys} className="field" />}
      </div>
    </div>
  );
}

export function Editor({ song, backgrounds, onChange, onClose }: {
  song: Song; backgrounds: string[]; onChange: (s: Song) => void; onClose: () => void;
}) {
  const set = (patch: Partial<Song>) => onChange({ ...song, ...patch, updated: Date.now() });
  const setSection = (id: string, patch: Partial<Section>) => set({ sections: song.sections.map(s => (s.id === id ? { ...s, ...patch } : s)) });
  const label = (id: string) => song.sections.find(s => s.id === id)?.label ?? '?';

  const addSection = (copy?: Section) => {
    const section = { id: uid(), label: copy ? `${copy.label} (kopia)` : `Vers ${song.sections.length + 1}`, text: copy?.text ?? '', second: copy?.second ?? '' };
    set({ sections: [...song.sections, section], order: [...song.order, section.id] });
  };

  return (
    <div className="sheet fixed bottom-0 right-0 top-0 z-50 w-[min(720px,100%)] space-y-5 overflow-y-auto border-l p-5">
      <div className="flex justify-between items-center">
        <h2 className="text-sm font-semibold">Redigera sång <span className="ml-2 font-normal text-faint">sparas automatiskt</span></h2>
        <button onClick={onClose} className="btn btn-primary">Klar</button>
      </div>
      <input dir="auto" value={song.title} onChange={e => set({ title: e.target.value })} className="field !text-base font-semibold" />

      <div className="grid grid-cols-2 gap-3 text-[13px]">
        <label>Textstorlek {Math.round(song.scale * 100)}%
          <input type="range" min={0.5} max={1.6} step={0.05} value={song.scale} onChange={e => set({ scale: +e.target.value })} className="w-full" />
        </label>
        <label>Bakgrund
          <select value={song.background ?? ''} onChange={e => set({ background: e.target.value || undefined })} className="field">
            <option value="">Samma som appen</option>
            {backgrounds.map(b => <option key={b} value={b}>{b.split('/').pop()!.replace('.jpg', '')}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={song.columns} onChange={e => set({ columns: e.target.checked })} /> Språken sida vid sida</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={song.showTitle} onChange={e => set({ showTitle: e.target.checked })} /> Visa titeln på bilden</label>
      </div>

      <div>
        <h3 className="label mb-2">Ordning</h3>
        <div className="flex flex-wrap gap-1">
          {song.order.map((id, i) => (
            <span key={i} className="flex items-center rounded-lg bg-raised pl-1 text-xs font-medium">
              <button onClick={() => set({ order: move(song.order, i, -1) })} className="icon-btn !p-1" title="Flytta tidigare">‹</button>
              <span dir="auto">{label(id)}</span>
              <button onClick={() => set({ order: move(song.order, i, 1) })} className="icon-btn !p-1" title="Flytta senare">›</button>
              <button onClick={() => set({ order: song.order.filter((_, j) => j !== i) })} className="icon-btn !p-1" title="Ta bort ur ordningen"><X className="w-3 h-3" /></button>
            </span>
          ))}
        </div>
        <div className="flex flex-wrap gap-1 mt-2">
          {song.sections.map(s => (
            <button key={s.id} onClick={() => set({ order: [...song.order, s.id] })} className="rounded-lg border border-dashed border-hover px-2 py-1 text-xs text-muted hover:border-accent hover:text-accent">+ {s.label}</button>
          ))}
        </div>
      </div>

      {song.sections.map((s, i) => (
        <div key={s.id} className="space-y-2 rounded-xl border border-line p-3">
          <div className="flex items-center gap-1">
            <input dir="auto" value={s.label} onChange={e => setSection(s.id, { label: e.target.value })} className="field !w-48 font-semibold" />
            <span className="flex-1" />
            <button onClick={() => set({ sections: move(song.sections, i, -1) })} className="icon-btn !p-1"><ArrowUp className="w-4 h-4" /></button>
            <button onClick={() => set({ sections: move(song.sections, i, 1) })} className="icon-btn !p-1"><ArrowDown className="w-4 h-4" /></button>
            <button onClick={() => addSection(s)} className="icon-btn !p-1" title="Kopiera"><Copy className="w-4 h-4" /></button>
            <button onClick={() => confirm(`Ta bort ”${s.label}”?`) && set({ sections: song.sections.filter(x => x.id !== s.id), order: song.order.filter(x => x !== s.id) })}
              className="icon-btn !p-1 hover:!text-live" title="Ta bort"><Trash2 className="w-4 h-4" /></button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <textarea dir="auto" rows={5} value={s.text} onChange={e => setSection(s.id, { text: e.target.value })} placeholder="Text 1" className="field" />
            <textarea dir="auto" rows={5} value={s.second} onChange={e => setSection(s.id, { second: e.target.value })} placeholder="Text 2 (valfri)" className="field" />
          </div>
        </div>
      ))}
      <div className="flex gap-2">
        <button onClick={() => addSection()} className="btn btn-soft"><Plus className="w-4 h-4" /> Ny strof</button>
        {song.original && (
          <button onClick={() => confirm('Kasta alla ändringar av texten och ordningen?') && set({ sections: song.original!.sections.map(s => ({ ...s })), order: [...song.original!.order] })}
            className="btn btn-quiet">Återställ till importerad</button>
        )}
      </div>
    </div>
  );
}

export function PasteDialog({ onSave, onClose }: { onSave: (title: string, body: string) => void; onClose: () => void }) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6">
      <div className="sheet w-full max-w-lg space-y-3 rounded-2xl border p-5">
        <h2 className="text-sm font-semibold">Ny sång från text</h2>
        <input autoFocus value={title} onChange={e => setTitle(e.target.value)} placeholder="Titel" className="field" />
        <textarea dir="auto" rows={14} value={body} onChange={e => setBody(e.target.value)} className="field"
          placeholder="Tom rad mellan stroferna" />
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="btn btn-quiet">Avbryt</button>
          <button disabled={!body.trim()} onClick={() => onSave(title.trim() || 'Ny sång', body)} className="btn btn-primary">Spara</button>
        </div>
      </div>
    </div>
  );
}

export function Program({ items, songs, activeId, onOpen, onChange }: {
  items: ProgramItem[]; songs: Song[]; activeId?: string; onOpen: (item: ProgramItem) => void; onChange: (items: ProgramItem[]) => void;
}) {
  const [open, setOpen] = useState<string>();
  const [dragged, setDragged] = useState<number>();
  const dropOn = (i: number) => {
    if (dragged === undefined || dragged === i) return;
    const next = [...items];
    next.splice(i, 0, ...next.splice(dragged, 1));
    onChange(next);
  };
  return (
    <div className="min-h-0 space-y-px overflow-y-auto">
      {items.length === 0 && <p className="px-2 text-xs text-faint">Tomt</p>}
      {items.map((item, i) => {
        const song = item.type === 'song' ? songs.find(s => s.id === item.songId) : undefined;
        const name = item.type === 'bible' ? bookName(item.ref.book, 'sv') : song?.title ?? '(borttagen sång)';
        const detail = item.type === 'bible' ? `${item.ref.chapter}:${item.ref.verse}${item.ref.end ? `-${item.ref.end}` : ''}` : 'Sång';
        const order = item.type === 'song' && song ? item.order ?? song.order : [];
        const update = (patch: object) => onChange(items.map(x => (x.id === item.id ? ({ ...x, ...patch } as ProgramItem) : x)));
        const on = item.id === activeId;
        return (
          <div key={item.id} draggable onDragStart={e => { setDragged(i); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', name); }}
            onDragOver={e => { if (dragged !== undefined) e.preventDefault(); }} onDrop={() => dropOn(i)} onDragEnd={() => setDragged(undefined)}
            className={`row group cursor-grab ${on ? 'row-on' : ''} ${dragged === i ? 'opacity-40' : ''}`}>
            <div className="flex items-start gap-2 py-1.5 pl-2.5 pr-1">
              <span className={`pt-0.5 ${on ? 'text-accent' : 'text-faint'}`}>{item.type === 'song' ? <Music className="h-3.5 w-3.5" /> : <BookOpen className="h-3.5 w-3.5" />}</span>
              <div className="min-w-0 flex-1">
                <button onClick={e => { onOpen(item); e.currentTarget.blur(); }} dir="auto"
                  className={`block w-full break-words text-start text-sm leading-snug ${on ? 'font-semibold text-ink' : 'text-muted'}`}>{name}</button>
                <div className="flex h-6 items-center">
                  <button onClick={() => onOpen(item)} tabIndex={-1} className="min-w-0 flex-1 truncate text-start text-xs tabular-nums text-faint">{detail}</button>
                  <span className={`shrink-0 ${open === item.id ? 'flex' : 'invisible flex group-focus-within:visible group-hover:visible'}`}>
                    {song && <button onClick={() => setOpen(open === item.id ? undefined : item.id)} className="icon-btn !p-1" title="Välj strofer för det här mötet"><Pencil className="h-3 w-3" /></button>}
                    <button onClick={() => onChange(move(items, i, -1))} className="icon-btn !p-1" title="Flytta upp"><ArrowUp className="h-3 w-3" /></button>
                    <button onClick={() => onChange(move(items, i, 1))} className="icon-btn !p-1" title="Flytta ner"><ArrowDown className="h-3 w-3" /></button>
                    <button onClick={() => onChange(items.filter(x => x.id !== item.id))} className="icon-btn !p-1 hover:!text-live" title="Ta bort"><X className="h-3 w-3" /></button>
                  </span>
                </div>
              </div>
            </div>
            {song && open === item.id && (
              <div className="space-y-1 px-2 pb-2">
                <p className="text-[11px] text-faint">Bara för det här mötet</p>
                {order.map((id, j) => (
                  <div key={j} className="flex items-center rounded-md bg-night px-2 text-xs">
                    <span dir="auto" className="flex-1 truncate">{song.sections.find(s => s.id === id)?.label}</span>
                    <button onClick={() => update({ order: move(order, j, -1) })} className="icon-btn !p-1"><ArrowUp className="h-3 w-3" /></button>
                    <button onClick={() => update({ order: move(order, j, 1) })} className="icon-btn !p-1"><ArrowDown className="h-3 w-3" /></button>
                    <button onClick={() => update({ order: order.filter((_, k) => k !== j) })} className="icon-btn !p-1"><X className="h-3 w-3" /></button>
                  </div>
                ))}
                <div className="flex flex-wrap gap-1">
                  {song.sections.map(s => (
                    <button key={s.id} onClick={() => update({ order: [...order, s.id] })} className="rounded border border-dashed border-hover px-1.5 py-0.5 text-[11px] text-muted hover:border-accent hover:text-accent">+ {s.label}</button>
                  ))}
                  {item.type === 'song' && item.order && <button onClick={() => update({ order: undefined })} className="ml-auto text-[11px] text-muted underline">Återställ</button>}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
