// Projector window: receives frames from the control window and draws them with a short crossfade.
import { draw, fontsReady, loadImage, type Frame } from './render.ts';

const channel = new BroadcastChannel('bibelgenerator');
const back = document.getElementById('back') as HTMLCanvasElement;
const front = document.getElementById('front') as HTMLCanvasElement;
let latest = 0;

async function show(frame: Frame) {
  const id = ++latest;
  const [img] = await Promise.all([loadImage(frame.background), fontsReady()]);
  if (id !== latest) return;
  // keep the previous picture underneath and fade the new one in on top
  if (front.width) {
    back.width = front.width; back.height = front.height;
    back.getContext('2d')!.drawImage(front, 0, 0);
  }
  front.style.transition = 'none';
  front.style.opacity = '0';
  draw(front, frame, img);
  void front.offsetWidth;
  front.style.transition = '';
  front.style.opacity = '1';
}

channel.onmessage = e => {
  if (e.data.type === 'frame') show(e.data.frame);
  if (e.data.type === 'close') window.close();
};
channel.postMessage({ type: 'hello' });
setInterval(() => channel.postMessage({ type: 'alive' }), 1000);
window.addEventListener('pagehide', () => channel.postMessage({ type: 'bye' }));

const fullscreen = () => document.fullscreenElement
  ? document.exitFullscreen()
  : document.documentElement.requestFullscreen();
document.addEventListener('click', () => { if (!document.fullscreenElement) fullscreen(); });
document.addEventListener('fullscreenchange', () => document.body.classList.toggle('fullscreen', !!document.fullscreenElement));

// A presentation clicker usually types into whichever window is focused: forward the keys.
document.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'f' || e.key === 'F') { fullscreen(); return; }
  e.preventDefault();
  channel.postMessage({ type: 'key', key: e.key });
});

const keepAwake = () => (navigator as any).wakeLock?.request('screen').catch(() => {});
keepAwake();
document.addEventListener('visibilitychange', () => { if (!document.hidden) keepAwake(); });
