// A service: the ordered plan of one gathering. It can be exported as a file that carries its own songs.
import { uid, type ProgramItem, type Song } from './songs.ts';

export interface Service { id: string; name: string; items: ProgramItem[] }

const FORMAT = 'service-manager-service';

export const newService = (name: string, items: ProgramItem[] = []): Service => ({ id: uid(), name, items });

export const serviceName = (date = new Date()) => `Service ${date.toLocaleDateString('sv-SE')}`;

export function serviceFile(service: Service, songs: Song[]) {
  const used = new Set(service.items.flatMap(i => (i.type === 'song' ? [i.songId] : [])));
  return JSON.stringify({ format: FORMAT, name: service.name, items: service.items, songs: songs.filter(s => used.has(s.id)) });
}

/** null when the text is something else (a song file, say). */
export function readServiceFile(text: string): { service: Service; songs: Song[] } | null {
  let data: any;
  try { data = JSON.parse(text); } catch { return null; }
  if (data?.format !== FORMAT) return null;
  const songs: Song[] = (Array.isArray(data.songs) ? data.songs : []).filter((s: any) => s?.id && s.title && Array.isArray(s.sections) && Array.isArray(s.order));
  const items: ProgramItem[] = (Array.isArray(data.items) ? data.items : [])
    .filter((i: any) => (i?.type === 'bible' && i.ref?.book) || (i?.type === 'song' && i.songId))
    .map((i: any) => ({ ...i, id: uid() }));
  return { service: newService(String(data.name || serviceName()), items), songs };
}
