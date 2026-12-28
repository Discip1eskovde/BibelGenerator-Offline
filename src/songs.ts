// Song model, offline storage (IndexedDB) and the service program.
import type { Ref } from './books.ts';
import type { Design } from './render.ts';

export interface Section { id: string; label: string; text: string; second: string }
export interface Song {
  id: string;
  title: string;
  sections: Section[];
  /** Order in which the sections are sung. A chorus can appear several times. */
  order: string[];
  scale: number;          // 1 = normal text size
  columns: boolean;       // two languages side by side instead of above each other
  showTitle: boolean;
  background?: string;    // empty = same as the rest of the app
  design?: Partial<Design>; // this song's own design; anything not set follows the app
  updated: number;
  original?: { sections: Section[]; order: string[] };
}

export type ProgramItem =
  | { id: string; type: 'bible'; ref: Ref }
  /** `order` overrides the song's own order for this service only. */
  | { id: string; type: 'song'; songId: string; order?: string[] };

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export interface SongSlide { sectionId: string; label: string; text: string; second: string }

const parts = (s: string) => s.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);

/** The slides of a song: one per section in order; an empty line inside a section starts a new slide. */
export function songSlides(song: Song, order = song.order): SongSlide[] {
  return order.flatMap(id => {
    const section = song.sections.find(s => s.id === id);
    if (!section) return [];
    const a = parts(section.text), b = parts(section.second);
    return Array.from({ length: Math.max(a.length, b.length) }, (_, i) => ({
      sectionId: id, label: section.label, text: a[i] ?? '', second: b[i] ?? '',
    }));
  });
}

export function newSong(title: string, sections: Omit<Section, 'id'>[]): Song {
  // identical sections (a chorus written out twice) are stored once and repeated in the order
  const unique: Section[] = [];
  const order = sections.map(s => {
    let found = unique.find(u => u.text === s.text && u.second === s.second);
    if (!found) unique.push((found = { id: uid(), ...s }));
    return found.id;
  });
  return {
    id: uid(), title, sections: unique, order, scale: 1, columns: false, showTitle: false, updated: Date.now(),
    original: { sections: unique.map(s => ({ ...s })), order: [...order] },
  };
}

// ---- storage ----

const db = () => new Promise<IDBDatabase>((resolve, reject) => {
  const req = indexedDB.open('bibelgenerator-songs', 1);
  req.onupgradeneeded = () => req.result.createObjectStore('songs', { keyPath: 'id' });
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

/** Resolves only when the change is really written to disk. */
async function transaction(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest) {
  const tx = (await db()).transaction('songs', mode);
  const req = work(tx.objectStore('songs'));
  return new Promise<any>((resolve, reject) => {
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

export const allSongs = (): Promise<Song[]> => transaction('readonly', s => s.getAll());
export const saveSong = (song: Song) => transaction('readwrite', s => s.put(song));
export const removeSong = (id: string) => transaction('readwrite', s => s.delete(id));
