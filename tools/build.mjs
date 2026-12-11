// CHAT BUILT THIS: one command builds dist/, a static page that runs from a web server or straight from disk (file://).
//   node tools/build.mjs            build dist/
//   node tools/build.mjs --check    build, then fail on an em dash or a spaced en dash in any shipped text file
// Why the parts: Chrome refuses file:// images in WebGL, so every texture ships as a data URI inside a classic script,
// cut into parts under PART_LIMIT so no single file is too heavy for a host or a slow phone.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = name => fileURLToPath(new URL('../' + name, import.meta.url));
const PART_LIMIT = 8.5 * 1024 * 1024;
const dist = root('dist/');

// 1. The words: copy/copy.js is the only place they live.
const copySource = await readFile(root('copy/copy.js'), 'utf8');
const sandbox = { window: {} };
vm.runInNewContext(copySource, sandbox);
const COPY = sandbox.window.COPY;
if (!COPY?.cbt?.title) throw new Error('copy/copy.js did not define window.COPY.cbt');

// 2. The build key: a hash of every input, so each changed build busts the 24 h edge cache with ?v=.
const hash = createHash('sha256');
const inputs = [];
for (const dir of ['src', 'copy', 'assets/tex', 'assets/models', 'assets/media', 'assets/fonts']) {
  for (const name of (await readdir(root(dir))).sort()) inputs.push(dir + '/' + name);
}
for (const file of inputs) hash.update(file).update(await readFile(root(file)));
const key = hash.digest('hex').slice(0, 10);
const v = name => name + '?v=' + key;

await rm(dist, { recursive: true, force: true });
await mkdir(dist + 'media', { recursive: true });

// 3. Media: plain files, loaded by <img> (fine from file://).
await cp(root('assets/media'), dist + 'media', { recursive: true });
const cardMedia = (await readdir(root('assets/media'))).filter(n => /^(cam_.*|g_.*-cut)\.png$/.test(n)).sort();

// 4. CSS with the fonts inlined (file:// blocks font files loaded from CSS in some browsers).
let css = await readFile(root('src/game.css'), 'utf8');
for (const file of await readdir(root('assets/fonts'))) {
  if (!file.endsWith('.woff2')) continue;
  const b64 = (await readFile(root('assets/fonts/' + file))).toString('base64');
  css = css.replaceAll('./fonts/' + file, 'data:font/woff2;base64,' + b64);
}
if (css.includes('./fonts/')) throw new Error('game.css names a font that is not in assets/fonts');
await writeFile(dist + 'game.css', css);

// 5. Texture parts.
const texNames = (await readdir(root('assets/tex'))).filter(n => n.endsWith('.webp')).sort();
const parts = [];
let current = [], size = 0;
for (const name of texNames) {
  const entry = JSON.stringify(name.slice(0, -5)) + ':"data:image/webp;base64,' + (await readFile(root('assets/tex/' + name))).toString('base64') + '"';
  if (current.length && size + entry.length > PART_LIMIT) { parts.push(current); current = []; size = 0; }
  current.push(entry); size += entry.length;
}
if (current.length) parts.push(current);
const partFiles = [];
for (const [i, entries] of parts.entries()) {
  const file = `tex-${i + 1}.js`;
  await writeFile(dist + file, `Object.assign(window.TEXTURES=window.TEXTURES||{},{${entries.join(',')}});window.CBT_PART&&CBT_PART();\n`);
  partFiles.push(file);
}

// 6. The pigeon models.
const glb = name => readFile(root('assets/models/' + name)).then(b => JSON.stringify(b.toString('base64')));
await writeFile(dist + 'models.js', `window.PIGEON_GLB=${await glb('pigeon.glb')};window.PIGEON_SEAT_GLB=${await glb('pigeonseat.glb')};window.CBT_PART&&CBT_PART();\n`);
partFiles.push('models.js');

// 7. The game itself.
await build({
  entryPoints: [root('src/game.js')], bundle: true, format: 'iife', minify: true,
  legalComments: 'none', charset: 'ascii', outfile: dist + 'game.js', logLevel: 'warning'
});
await writeFile(dist + 'copy.js', copySource);

// 8. The page.
const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const scripts = [
  `<script>window.CBT_BUILD=${JSON.stringify(key)};window.CBT_PARTS=${partFiles.length};window.CARD_MEDIA=${JSON.stringify(cardMedia)};</script>`,
  `<script src="${v('copy.js')}"></script>`,
  ...partFiles.map(f => `<script defer src="${v(f)}"></script>`),
  `<script defer src="${v('game.js')}"></script>`
].join('\n');
let html = (await readFile(root('src/index.html'), 'utf8')).replace(/^﻿/, '')
  .replaceAll('{{title}}', esc(COPY.meta.title)).replaceAll('{{description}}', esc(COPY.meta.description))
  .replace('href="game.css"', `href="${v('game.css')}"`)
  .replace('content="media/attract.jpg"', `content="${v('media/attract.jpg')}"`).replace('href="media/tiktok-note.svg"', `href="${v('media/tiktok-note.svg')}"`)
  .replace(/<!-- The build replaces[\s\S]*?-->\n/, '')
  .replace('<!--SCRIPTS-->', scripts);
await writeFile(dist + 'index.html', html);

// 9. Report, and the optional dash check (house rule: no em dash, no spaced en dash, anywhere a viewer can read).
const shipped = ['index.html', 'copy.js', 'game.css', 'game.js', ...partFiles];
let total = 0;
for (const f of shipped) total += (await readFile(dist + f)).length;
const mb = n => (n / 1048576).toFixed(1) + ' MB';
console.log(`built dist/ key ${key}: ${texNames.length} textures in ${parts.length} parts, ${cardMedia.length} card pictures, ${mb(total)} of scripts and page`);
for (const f of shipped) { const n = (await readFile(dist + f)).length; if (n > 9 * 1048576) console.warn(`  warning: ${f} is ${mb(n)}, over the 9 MB host limit`); }
if (process.argv.includes('--check')) {
  const bad = [];
  for (const f of ['index.html', 'copy.js', 'game.js']) {
    const text = await readFile(dist + f, 'utf8');
    if (/\u2014|\\u2014| \u2013 |\\u2013/.test(text)) bad.push(f);
  }
  if (bad.length) { console.error('dash check failed in: ' + bad.join(', ')); process.exit(1); }
  console.log('dash check: clean');
}
