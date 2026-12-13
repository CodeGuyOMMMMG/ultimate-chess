// Inlines the built JS and CSS into dist-file/index.html so the client can be
// opened straight from the filesystem (file://). config.js stays a separate
// editable file so the server address can be changed without rebuilding.
import fs from 'node:fs';
import path from 'node:path';

const dir = path.resolve('dist-file');
const htmlPath = path.join(dir, 'index.html');
let html = fs.readFileSync(htmlPath, 'utf8');

const readAsset = (href) => fs.readFileSync(path.join(dir, href.replace(/^\.?\//, '')), 'utf8');

html = html.replace(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_m, href) => {
  const css = readAsset(href).replace(/<\/style/gi, '<\\/style');
  return `<style>${css}</style>`;
});

html = html.replace(/<script([^>]*)type="module"([^>]*)src="([^"]+)"([^>]*)><\/script>/g, (_m, _a, _b, src) => {
  const js = readAsset(src).replace(/<\/script/gi, '<\\/script');
  return `<script type="module">${js}</script>`;
});

fs.writeFileSync(htmlPath, html);
console.log('File edition ready: dist-file/index.html (edit dist-file/config.js to set the server address)');
