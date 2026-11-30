import fs from 'node:fs/promises';
import path from 'node:path';
import { createShareableDashboardHtml } from '../src/utils/offlineSnapshot.js';

const distDir = path.resolve('dist');
const indexHtml = await fs.readFile(path.join(distDir, 'index.html'), 'utf8');
const scriptMatch = indexHtml.match(/<script type="module"[^>]*src="([^"]+)"><\/script>/);
const styleMatch = indexHtml.match(/<link rel="stylesheet"[^>]*href="([^"]+)">/);
if (!scriptMatch || !styleMatch) {
  throw new Error('Built assets not found in index.html');
}
let scriptPath = path.join(distDir, scriptMatch[1].replace(/^\//, ''));
let stylePath = path.join(distDir, styleMatch[1].replace(/^\//, ''));
const [appScript, appStylesheet] = await Promise.all([
  fs.readFile(scriptPath, 'utf8'),
  fs.readFile(stylePath, 'utf8'),
]);
const html = createShareableDashboardHtml({ appScript, appStylesheet });
await fs.writeFile('Antrenman-Paneli-Paylasilabilir.html', html, 'utf8');
console.log('HTML yazildi:', html.length, 'bytes');