// Loading of built-in and imported Bibles.
import { xmlToBible } from './xml.js';
import type { Lang } from './books.ts';

export type Verse = [number, string];
export type Bible = Record<string, Record<string, Verse[]>>;
export interface Version { id: string; lang: Lang; name: string; short: string; custom?: boolean }

export const chapterOf = (bible: Bible | undefined, book: number, chapter: number): Verse[] =>
  bible?.[book]?.[chapter] ?? [];

export const chapterNumbers = (bible: Bible | undefined, book: number): number[] =>
  Object.keys(bible?.[book] ?? {}).map(Number).sort((a, b) => a - b);

// --- imported XML files are kept in IndexedDB so they survive a reload ---

const db = () => new Promise<IDBDatabase>((resolve, reject) => {
  const req = indexedDB.open('bibelgenerator', 1);
  req.onupgradeneeded = () => req.result.createObjectStore('bibles', { keyPath: 'id' });
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

const run = async <T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) => {
  const store = (await db()).transaction('bibles', mode).objectStore('bibles');
  return new Promise<T>((resolve, reject) => {
    const req = fn(store);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
};

type Stored = Version & { books: Bible };
const cache = new Map<string, Promise<Bible>>();

export function loadBible(v: Version): Promise<Bible> {
  let p = cache.get(v.id);
  if (!p) {
    p = v.custom
      ? run<Stored>('readonly', s => s.get(v.id)).then(r => r.books)
      : fetch(`bibles/${v.id}.json`).then(r => {
          if (!r.ok) throw new Error(`bibles/${v.id}.json: ${r.status}`);
          return r.json();
        });
    p.catch(() => cache.delete(v.id));
    cache.set(v.id, p);
  }
  return p;
}

export async function listVersions(): Promise<Version[]> {
  const builtin: Version[] = await fetch('bibles/index.json').then(r => r.json());
  const custom = await run<Stored[]>('readonly', s => s.getAll()).catch(() => []);
  return [...builtin, ...custom.map(({ books, ...v }) => v)];
}

export async function importXml(file: File): Promise<Version> {
  const books = xmlToBible(await file.text()) as Bible;
  const first = Object.values(Object.values(books)[0] ?? {})[0]?.[0]?.[1];
  if (!first) throw new Error(`Hittade inga verser i ${file.name}`);
  const sample = Object.values(books).at(-1)!;
  const text = Object.values(sample)[0].map(v => v[1]).join(' ');
  const lang: Lang = /[\u0600-\u06FF]/.test(text) ? 'ar' : /[åäöÅÄÖ]/.test(text) ? 'sv' : 'en';
  const name = file.name.replace(/\.xml$/i, '');
  const version: Version = { id: `custom:${name}`, lang, name: `${name} (egen)`, short: name, custom: true };
  await run('readwrite', s => s.put({ ...version, books }));
  cache.set(version.id, Promise.resolve(books));
  return version;
}
