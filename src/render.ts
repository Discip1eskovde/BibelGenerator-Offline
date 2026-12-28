// Draws one slide on a canvas. Used by the control window (preview/export) and the projector window.
import type { Lang } from './books.ts';

export type AspectRatio = '16:9' | '4:5' | '1:1';

export const LAYOUTS: Record<AspectRatio, { width: number; height: number; fontSize: number }> = {
  '16:9': { width: 1920, height: 1080, fontSize: 72 },
  '4:5': { width: 1080, height: 1350, fontSize: 58 },
  '1:1': { width: 1080, height: 1080, fontSize: 54 },
};

export const SIZE_SCALES = [0.6, 0.8, 1.0, 1.2, 1.5];
export const SIZE_LABELS = ['XS', 'S', 'M', 'L', 'XL'];

export interface Design {
  aspectRatio: AspectRatio;
  shiftVersesX: number; shiftVersesY: number; verseGap: number;
  shiftCVX: number; shiftCVY: number;
  sizeVerses: number; sizeCV: number;
  dim: number;
  showVersions: boolean;
}

export const DEFAULT_DESIGN: Design = {
  aspectRatio: '16:9',
  shiftVersesX: 0, shiftVersesY: 0, verseGap: 70,
  shiftCVX: 0, shiftCVY: 0,
  sizeVerses: 2, sizeCV: 2,
  dim: 45,
  showVersions: false,
};

export interface Slide {
  header: string;
  /** Songs: upright bold text, own size, optionally the two languages in columns. */
  song?: { scale: number; columns: boolean };
  blocks: { text: string; lang: Lang; label: string }[];
}

export interface Frame {
  slide: Slide | null;
  screen: 'text' | 'clear' | 'black';
  design: Design;
  background: string;
}

const AR_FONT = '"Noto Naskh Arabic", "Geeza Pro", serif';

export const fontsReady = () => Promise.all([
  '400 40px Inter', '700 40px Inter', 'italic 400 40px "Playfair Display"',
  '400 40px "Noto Naskh Arabic"', '700 40px "Noto Naskh Arabic"',
].map(f => document.fonts.load(f, 'Aåاب'))).catch(() => []);

const images = new Map<string, Promise<HTMLImageElement | null>>();

export function loadImage(url: string) {
  let p = images.get(url);
  if (!p) {
    p = new Promise(resolve => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
    images.set(url, p);
  }
  return p;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  return text.split('\n').flatMap(row => wrapRow(ctx, row, maxWidth));
}

function wrapRow(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const test = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(test).width > maxWidth) { lines.push(line); line = word; }
    else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

export function draw(canvas: HTMLCanvasElement, frame: Frame, img: HTMLImageElement | null) {
  const { design: d, slide, screen } = frame;
  const { width: W, height: H, fontSize } = LAYOUTS[d.aspectRatio];
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.shadowBlur = 0;
  ctx.fillStyle = screen === 'black' ? '#000' : '#0f172a';
  ctx.fillRect(0, 0, W, H);
  if (screen === 'black') return;

  if (img) {
    const s = Math.max(W / img.width, H / img.height);
    ctx.drawImage(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s);
  }
  ctx.fillStyle = `rgba(0,0,0,${d.dim / 100})`;
  ctx.fillRect(0, 0, W, H);
  if (screen === 'clear' || !slide) return;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 14;

  const maxWidth = W * 0.9;
  const single = slide.blocks.length === 1;
  const headerSize = Math.round(fontSize * 0.62 * SIZE_SCALES[d.sizeCV]);
  const titleLines = slide.header ? slide.header.split('\n') : [];
  const titleLineHeight = headerSize * 1.55;
  const headerHeight = titleLines.length ? headerSize * 2.2 + (titleLines.length - 1) * titleLineHeight : 0;
  const song = slide.song;
  const columns = !!song?.columns && slide.blocks.length === 2;
  const blockWidth = columns ? W * 0.44 : maxWidth;
  const available = H * 0.86 - headerHeight;

  // Shrink until everything fits: long passages never run off the screen.
  const layout = (scale: number) => {
    const blocks = slide.blocks.map((b, i) => {
      const ar = b.lang === 'ar';
      const secondary = i > 0;
      const size = fontSize * SIZE_SCALES[d.sizeVerses] * scale * (song?.scale ?? 1) * (single ? 1.2 : secondary && !columns ? 0.82 : 1) * (ar ? 1.15 : 1);
      const font = ar ? `${secondary && !columns ? 400 : 700} ${size}px ${AR_FONT}`
        : song ? `${secondary && !columns ? 400 : 700} ${size}px Inter, sans-serif`
        : secondary ? `400 ${size}px Inter, sans-serif`
        : `italic 400 ${size}px "Playfair Display", serif`;
      ctx.font = font;
      ctx.direction = ar ? 'rtl' : 'ltr';
      const lineHeight = size * (ar ? 1.65 : 1.3);
      const lines = wrap(ctx, b.text, blockWidth);
      return { font, ar, secondary, lines, lineHeight, height: lines.length * lineHeight };
    });
    const height = columns ? Math.max(...blocks.map(b => b.height))
      : blocks.reduce((h, b) => h + b.height, 0) + d.verseGap * scale * (blocks.length - 1);
    return { blocks, height, gap: d.verseGap * scale };
  };

  let result = layout(1);
  if (result.height > available) {
    let lo = 0.15, hi = 1;
    for (let i = 0; i < 9; i++) {
      const mid = (lo + hi) / 2;
      if (layout(mid).height > available) hi = mid; else lo = mid;
    }
    result = layout(lo);
  }

  let y = (H - (result.height + headerHeight)) / 2;

  ctx.font = `700 ${headerSize}px Inter, ${AR_FONT}`;
  ctx.direction = 'ltr';
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  titleLines.forEach((line, i) => ctx.fillText(line, W / 2 + d.shiftCVX, y + i * titleLineHeight + d.shiftCVY, maxWidth));
  y += headerHeight + d.shiftVersesY;

  const top = y;
  for (const [i, b] of result.blocks.entries()) {
    const x = (columns ? W * (i === 0 ? 0.265 : 0.735) : W / 2) + d.shiftVersesX;
    if (columns) y = top + (result.height - b.height) / 2;
    ctx.font = b.font;
    ctx.direction = b.ar ? 'rtl' : 'ltr';
    ctx.fillStyle = b.secondary ? 'rgba(255,255,255,0.86)' : '#fff';
    for (const line of b.lines) {
      ctx.fillText(line, x, y + (b.lineHeight * 0.1));
      y += b.lineHeight;
    }
    y += result.gap;
  }

  if (d.showVersions) {
    ctx.font = `700 ${Math.round(fontSize * 0.3)}px Inter, ${AR_FONT}`;
    ctx.direction = 'ltr';
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillText(slide.blocks.map(b => b.label).join('  |  '), W / 2, H - fontSize);
  }
}
