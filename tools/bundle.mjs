/**
 * İsteğe bağlı: oyunu tek HTML dosyasına paketler (paylaşım/önizleme için). Yayın için GEREKMEZ.
 * esbuild gerekir: npm i --no-save esbuild && node tools/bundle.mjs [çıktı]
 * assets/ içindeki modeller pakete girmez; dosyanın yanında assets/ klasörü yoksa yer tutucular görünür.
 */
import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const R = (p) => fileURLToPath(new URL('../' + p, import.meta.url));
const r = await build({
  entryPoints: [R('src/main.js')], bundle: true, format: 'iife', minify: true, target: 'es2022', write: false, legalComments: 'inline',
  plugins: [{ name: 'three', setup(b) {
    b.onResolve({ filter: /^three$/ }, () => ({ path: R('vendor/three/three.module.js') }));
    b.onResolve({ filter: /^three\/addons\// }, (a) => ({ path: R('vendor/three/addons/' + a.path.slice(13)) }));
  } }],
});
const css = (await readFile(R('src/skin/theme.css'), 'utf8')) + (await readFile(R('src/ui/ui.css'), 'utf8'));
let h = await readFile(R('index.html'), 'utf8');
h = h.replace(/<link rel="stylesheet"[^>]*>\s*/g, '').replace(/<script type="importmap">[\s\S]*?<\/script>\s*/, '')
  .replace('</head>', () => `<style>${css}</style>\n</head>`)
  .replace('<script type="module" src="src/main.js"></script>', () => `<script>${r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}</script>`);
const out = process.argv[2] || 'ufuk-tek-dosya.html';
await writeFile(out, h);
console.log(`${out}: ${(h.length / 1024).toFixed(0)} KB`);
