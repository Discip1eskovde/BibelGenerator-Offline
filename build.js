// Builds everything into dist/ so the app runs without internet. Run: npm install && npm run build
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync, appendFileSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
const common = { bundle: true, minify: true, define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'warning' };
await build({ ...common, entryPoints: { index: 'index.tsx', present: 'src/present.ts', 'pdf.worker': 'node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs' }, outdir: 'dist', format: 'iife', jsx: 'automatic' });
await build({ ...common, entryPoints: { app: 'src/styles.css' }, outdir: 'dist', loader: { '.woff2': 'file', '.woff': 'file' } });
execFileSync('npx', ['tailwindcss', '-i', 'src/tailwind.css', '-o', 'dist/tailwind.css', '--content', './index.tsx,./src/**/*.tsx', '--minify'], { stdio: 'inherit', shell: process.platform === 'win32' });
appendFileSync('dist/app.css', readFileSync('dist/tailwind.css'));
rmSync('dist/tailwind.css');
console.log('Klart: dist/');
