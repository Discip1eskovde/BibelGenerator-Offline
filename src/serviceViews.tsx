// Left column of the Service tab: which service, and what can be put into it.
import React, { useState } from 'react';
import { Download, FolderOpen, ListPlus, Plus, Trash2 } from 'lucide-react';
import type { Service } from './service.ts';
import type { Song } from './songs.ts';

export function ServicePanel({ services, service, songs, search, onSelect, onNew, onRename, onDelete, onExport, onOpenFile, onAddSong }: {
  services: Service[]; service: Service; songs: Song[]; search: React.ReactNode;
  onSelect: (id: string) => void; onNew: () => void; onRename: (name: string) => void; onDelete: () => void;
  onExport: () => void; onOpenFile: (f: File) => void; onAddSong: (s: Song) => void;
}) {
  const [query, setQuery] = useState('');
  const shown = songs
    .filter(s => s.title.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => a.title.localeCompare(b.title, 'sv'));

  return (
    <>
      <div data-tip="service" className="mb-3 space-y-1.5 border-b border-line pb-3">
        {services.length > 1 && (
          <select value={service.id} onChange={e => { onSelect(e.target.value); e.target.blur(); }} className="field" title="Byt service">
            {services.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        )}
        <input dir="auto" value={service.name} onChange={e => onRename(e.target.value)} className="field font-semibold" title="Namn på servicen" />
        <div className="flex gap-1">
          <button onClick={onNew} className="btn btn-soft flex-1 !px-2"><Plus className="h-4 w-4" /> Ny service</button>
          <button onClick={onDelete} className="btn btn-quiet !px-2 hover:!text-live" title="Ta bort servicen"><Trash2 className="h-4 w-4" /></button>
        </div>
        <div className="flex gap-1">
          <button onClick={onExport} className="btn btn-quiet flex-1 !px-2"><Download className="h-4 w-4" /> Exportera</button>
          <label className="btn btn-quiet flex-1 cursor-pointer !px-2">
            <FolderOpen className="h-4 w-4" /> Öppna
            <input type="file" accept=".json" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) onOpenFile(f); e.target.value = ''; }} />
          </label>
        </div>
      </div>

      <h3 className="label mb-1.5">Lägg till bibelord</h3>
      <div className="mb-3 flex">{search}</div>

      <h3 className="label mb-1.5">Lägg till sång</h3>
      {songs.length > 6 && <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Sök sång..." className="field mb-1.5" />}
      <div className="min-h-0 flex-1 space-y-px overflow-y-auto">
        {shown.length === 0 && <p className="p-2 text-xs text-faint">{songs.length ? 'Ingen träff' : 'Inga sånger än'}</p>}
        {shown.map(s => (
          <button key={s.id} dir="auto" onClick={e => { onAddSong(s); e.currentTarget.blur(); }}
            className="row flex w-full items-center gap-2 px-2.5 py-2 text-start text-sm text-muted hover:text-ink">
            <span className="min-w-0 flex-1 break-words leading-snug">{s.title}</span><ListPlus className="h-4 w-4 shrink-0 text-faint" />
          </button>
        ))}
      </div>
    </>
  );
}
