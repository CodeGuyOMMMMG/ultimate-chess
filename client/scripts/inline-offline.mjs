// Turns the built offline edition into ONE self-contained HTML file:
// JS and CSS are inlined so it can be opened straight from disk (file://),
// with no server and no extra files.
import fs from 'node:fs';
import path from 'node:path';

const dir = path.resolve('dist-offline');
const htmlPath = path.join(dir, 'offline.html');
let html = fs.readFileSync(htmlPath, 'utf8');

const readAsset = (href) => {
  const clean = href.replace(/^\.?\//, '');
  return fs.readFileSync(path.join(dir, clean), 'utf8');
};

html = html.replace(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_m, href) => {
  const css = readAsset(href).replace(/<\/style/gi, '<\\/style');
  return `<style>${css}</style>`;
});

html = html.replace(/<script([^>]*)src="([^"]+)"([^>]*)><\/script>/g, (_m, pre, src, post) => {
  const js = readAsset(src).replace(/<\/script/gi, '<\\/script');
  const attrs = `${pre}${post}`.replace(/\s*crossorigin(="[^"]*")?/g, '').trim();
  return `<script ${attrs}>${js}</script>`;
});

const out = path.join(dir, 'UltimateChess-Offline.html');
fs.writeFileSync(out, html);
const size = fs.statSync(out).size;
console.log(`Offline edition written: ${out} (${Math.round(size / 1024)} KB)`);
