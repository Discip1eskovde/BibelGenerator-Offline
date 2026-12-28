// Discreet tips panel. Clicking a tip makes the matching part of the screen blink.
import React, { useState } from 'react';
import { Copy, X } from 'lucide-react';
import { AI_PROMPT } from './songImport.ts';

export interface Tip { title: string; text: string; target?: string; tab?: 'service' | 'bible' | 'songs' }

const TIPS: Tip[] = [
  { title: 'Service', text: 'Skapa mötet, lägg till bibelord och sånger, dra för att ordna. Exportera sparar allt i en fil.', target: 'service', tab: 'service' },
  { title: 'Sök bibelord', text: 'Börja bara skriva: bok, kapitel, vers. Enter visar, Shift+Enter lägger i körschemat.', target: 'search', tab: 'bible' },
  { title: 'En eller två texter', text: '1+2, 1 eller 2 längst ner, eller tangenten , (komma).', target: 'mode' },
  { title: 'Flera verser', text: 'Shift+klick på den sista versen.', target: 'left', tab: 'bible' },
  { title: 'Förbered utan att visa', text: 'Stäng av ”Visa direkt”, sedan Enter för att visa.', target: 'auto', tab: 'bible' },
  { title: 'Nästa / förra', text: 'Mellanslag, klickern eller pilarna.', target: 'next' },
  { title: 'Svart / dölj text', text: 'B eller punkt = svart. Esc = bara bakgrunden.', target: 'blank' },
  { title: 'Projektorn', text: 'Kasta till skärm, klicka i fönstret för helskärm.', target: 'cast' },
  { title: 'Lägg till sånger', text: 'Släpp JSON, PDF, HTML eller text var som helst. Med en AI-agent: kopiera instruktionen längst ner, klistra in den tillsammans med PDF:en och släpp filen du får här.', target: 'drop', tab: 'songs' },
  { title: 'Ändra text direkt', text: 'Pennan på en bild (eller dubbelklick). En tom rad delar bilden.', target: 'slides', tab: 'songs' },
  { title: 'Körschema', text: 'Lägg allt i ordning före mötet, tryck sedan bara Nästa. Ctrl/⌘ + ↑↓ hoppar mellan punkterna.', target: 'program' },
  { title: 'Säkerhetskopia', text: 'Sångerna sparas i den här webbläsaren. Spara en kopia då och då.', target: 'backup', tab: 'songs' },
  { title: 'Utseende', text: 'I Lovsång gäller Design bara den valda sången, i Bibel hela appen.', target: 'design' },
];

export function flash(target: string) {
  const el = document.querySelector<HTMLElement>(`[data-tip="${target}"]`);
  if (!el) return;
  el.scrollIntoView({ block: 'nearest' });
  el.classList.remove('tip-flash');
  void el.offsetWidth;
  el.classList.add('tip-flash');
}

export function Help({ onShow, onClose }: { onShow: (tip: Tip) => void; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="sheet fixed bottom-3 left-[80px] z-50 max-h-[calc(100vh-24px)] w-72 overflow-y-auto rounded-2xl border p-2">
      <div className="mb-1 flex items-center justify-between pl-2">
        <h2 className="text-sm font-semibold">Tips</h2>
        <button onClick={onClose} className="icon-btn"><X className="h-4 w-4" /></button>
      </div>
      {TIPS.map(tip => (
        <button key={tip.title} onClick={() => onShow(tip)} className="row w-full px-2 py-1.5 text-left">
          <b className="block text-xs font-semibold">{tip.title}</b>
          <span className="block text-[11px] leading-snug text-muted">{tip.text}</span>
        </button>
      ))}
      <button onClick={() => navigator.clipboard.writeText(AI_PROMPT).then(() => setCopied(true))} className="row mt-1 flex w-full items-center gap-2 border-t border-line px-2 py-2 text-left text-[11px] text-muted">
        <Copy className="h-3 w-3" /> {copied ? 'Kopierat – klistra in den med PDF:en' : 'Kopiera AI-instruktionen (PDF → sångfil)'}
      </button>
    </div>
  );
}
