// The song file an AI agent makes from a lyric sheet (instruction: AI_PROMPT).
// A backup made with ”Spara kopia” has the same shape and can be read too.
import { newSong, uid, type Song } from './songs.ts';
import { paginate } from './songParse.ts';

/** JSON as a file, or copied out of a chat with its ``` fence. */
const unfence = (text: string) => text.trim().replace(/^```\w*\s*/, '').replace(/\s*```$/, '');

export const looksLikeJson = (text: string) => /^[{[]/.test(unfence(text));

export function songsFromJson(content: string): Song[] {
  let data: any;
  try { data = JSON.parse(unfence(content)); }
  catch { throw new Error('Filen är inte giltig JSON. Be agenten att skicka hela filen igen.'); }
  const list: any[] = Array.isArray(data) ? data : data?.songs;
  if (!Array.isArray(list) || !list.length) throw new Error('Hittade inga sånger i filen ("songs" saknas).');

  const lyrics = (value: unknown) => {
    const text = (Array.isArray(value) ? value.join('\n') : String(value ?? '')).replace(/\r/g, '').trim();
    // a long stanza without its own slide breaks is cut like an imported PDF
    return /\n\s*\n/.test(text) ? text : paginate(text.split('\n'));
  };

  return list.map((raw, n) => {
    const title = String(raw?.title ?? '').trim() || `Sång ${n + 1}`;
    const sections = (Array.isArray(raw?.sections) ? raw.sections : []).map((s: any, i: number) => ({
      key: String(s?.id ?? s?.label ?? i), label: String(s?.label ?? `Vers ${i + 1}`), text: lyrics(s?.text), second: lyrics(s?.second),
    }));
    if (!sections.some((s: any) => s.text || s.second)) throw new Error(`”${title}” har ingen text.`);

    const order: any[] = Array.isArray(raw.order) && raw.order.length ? raw.order : sections.map((s: any) => s.key);
    const sung = order.map(name => {
      const found = sections.find((s: any) => s.key === String(name));
      if (!found) throw new Error(`”${title}”: ordningen nämner ”${name}” men den strofen finns inte.`);
      return { label: found.label, text: found.text, second: found.second };
    });
    const song = newSong(title, sung);
    // a stanza that is written but not sung stays available in the editor
    for (const { label, text, second } of sections) {
      if (!song.sections.some(s => s.text === text && s.second === second)) song.sections.push({ id: uid(), label, text, second });
    }
    song.original = { sections: song.sections.map(s => ({ ...s })), order: [...song.order] };
    return song;
  });
}
