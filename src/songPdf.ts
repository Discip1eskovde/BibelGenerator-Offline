// Reads the text of a PDF in the browser (no internet) and keeps the empty lines between stanzas.
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { Line } from './songParse.ts';

pdfjs.GlobalWorkerOptions.workerSrc = 'dist/pdf.worker.js';

interface Row { y: number; text: string }

export async function pdfLines(data: ArrayBuffer): Promise<Line[]> {
  const doc = await pdfjs.getDocument({ data }).promise;
  const pages: Row[][] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const content = await (await doc.getPage(n)).getTextContent();
    const rows: { y: number; items: any[] }[] = [];
    for (const item of content.items as any[]) {
      if (!item.str?.trim()) continue;
      const y = item.transform[5];
      let row = rows.find(r => Math.abs(r.y - y) < 4);
      if (!row) rows.push((row = { y, items: [] }));
      row.items.push(item);
    }
    pages.push(rows.sort((a, b) => b.y - a.y).map(r => {
      const rtl = r.items.some(i => i.dir === 'rtl');
      r.items.sort((a, b) => (rtl ? -1 : 1) * (a.transform[4] - b.transform[4]));
      let text = '', end: number | null = null;
      for (const i of r.items) {
        // a visible distance between two pieces is a space
        const space = end !== null && !rtl && i.transform[4] - end > i.height * 0.2;
        text += (space || (rtl && text) ? ' ' : '') + i.str;
        end = i.transform[4] + i.width;
      }
      return { y: r.y, text: text.replace(/\s+/g, ' ').trim() };
    }));
  }

  const steps = pages.flatMap(rows => rows.slice(1).map((r, i) => rows[i].y - r.y)).sort((a, b) => a - b);
  const lineStep = steps[Math.floor(steps.length / 2)] || 14;
  const bottom = Math.min(...pages.flatMap(rows => rows.map(r => r.y)));

  return pages.flatMap((rows, p) => rows.map((row, i) => {
    let gap = i > 0 && rows[i - 1].y - row.y > lineStep * 1.5;
    // a new page only separates stanzas when the previous page was not filled to the bottom
    if (i === 0 && p > 0) gap = (pages[p - 1].at(-1)?.y ?? bottom) - bottom > lineStep * 2;
    return { text: row.text, gap };
  }));
}
