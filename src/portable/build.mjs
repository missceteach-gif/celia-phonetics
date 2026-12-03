import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const prefix = '/celia-phonetics';
const prefixURL = 'https://missceteach-gif.github.io' + prefix;
const origin = 'https://celiaenglishteacher.es';
const root = new URL('./', import.meta.url);

const readJson = async path => JSON.parse(await readFile(new URL(path, root), 'utf8'));
const sections = await readJson('sound-directory.json');
const lessons = await readJson('sound-lessons.json');
const media = await readJson('media/manifest.json');

function escape(value) {
  return String(value).replace(/[&<>"']/g, char =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
function soundHref(slug) {
  return prefix + '/sounds/' + encodeURIComponent(slug) + '/';
}
function document(title, contents, assets = '') {
  return '<!doctype html>\n<html lang="es"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1"><title>' +
    escape(title) + ' · Celia English Studio</title><link rel="stylesheet" href="' +
    prefix + '/assets/a1-directory.css">' + assets + '</head><body>' +
    '<header class="portableHeader"><a class="portableBrand" href="' + prefix + '/">' +
    '<img src="' + prefix + '/brand/celia-logo.png" alt="" width="44" height="44">Celia English Studio</a>' +
    '<a href="' + origin + '/a1">A1 en mi web</a></header>' + contents + '</body></html>\n';
}
async function page(path, body) {
  await mkdir(join('dist', path), { recursive: true });
  await writeFile(join('dist', path, 'index.html'), body);
}
function cssAndScript(entry) {
  const [script, { cssBundle }] = Object.entries(bundles.metafile.outputs).find(
    ([, output]) => output.entryPoint === entry);
  return '<link rel="stylesheet" href="' + prefix + '/' + cssBundle.slice('dist/'.length) +
    '"><script type="module" src="' + prefix + '/' + script.slice('dist/'.length) + '"></script>';
}

const archive = Buffer.concat(await Promise.all(media.parts.map(part => readFile(new URL('media/' + part, root)))));
if (createHash('sha256').update(archive).digest('hex') !== media.sha256) {
  throw new Error('The pronunciation audio archive does not match the manifest.');
}
const temporary = await mkdtemp(join(tmpdir(), 'celia-pronunciation-'));
try {
  const bundle = join(temporary, 'media.tar.gz');
  await writeFile(bundle, archive);
  const names = execFileSync('tar', ['-tzf', bundle], { encoding: 'utf8' }).trim().split('\n');
  if (names.length !== media.paths.length || names.some((name, i) => name !== media.paths[i] ||
      !/^(?:audio\/pronunciation\/|brand\/)/.test(name) || name.includes('..'))) {
    throw new Error('Unexpected paths in the pronunciation audio archive.');
  }
  execFileSync('tar', ['-xzf', bundle, '-C', 'dist']);
} finally {
  await rm(temporary, { recursive: true, force: true });
}

await cp(new URL('media/recuts/', root), 'dist/audio/pronunciation/sound-clips', { recursive: true });

const audioUrls = new Set(Object.values(lessons).flatMap(lesson => [
  ...lesson.words.map(word => word.src),
  ...lesson.contrasts.flat().map(word => word.src),
  ...lesson.phrases.map(phrase => phrase.src),
  lesson.source,
]));
await Promise.all([...audioUrls].filter(url => url?.startsWith(prefix + '/')).map(async url => {
  const file = join('dist', decodeURIComponent(url.slice(prefix.length + 1)));
  const info = await stat(file).catch(() => null);
  if (!info?.isFile() || !info.size) throw new Error('Missing pronunciation audio: ' + url);
}));

const practiceEntry = 'src/portable/main.tsx';
const worksheetEntry = 'src/portable/worksheet.tsx';
const bundles = await build({
  entryPoints: { 'a1-practice': practiceEntry, 'a1-worksheet': worksheetEntry },
  bundle: true, minify: true, jsx: 'automatic', outdir: 'dist/assets', target: 'es2022',
  entryNames: '[name]-[hash]', metafile: true,
  external: ['/images/*'], define: { 'process.env.NODE_ENV': '"production"' },
});
const css = await readFile(new URL('sound-directory.css', root), 'utf8');
await writeFile('dist/assets/a1-directory.css', css + '\n' +
  'body{margin:0;background:#f5f9fb;color:#123543;font-family:system-ui,sans-serif}' +
  '.portableHeader{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px clamp(14px,5vw,56px);background:#fff;border-bottom:1px solid #d5e5eb}' +
  '.portableHeader a{color:#176d81;font-weight:750}.portableBrand{display:flex;align-items:center;gap:10px;text-decoration:none}' +
  '.portableRelated{display:flex;gap:12px;flex-wrap:wrap;margin:30px 0}.portableRelated a{color:#176d81;font-weight:700}');

const directory = '<main class="soundDirectory"><header class="soundDirectoryHero">' +
  '<h1>Pronunciation <span>Pronunciación A1</span></h1><p>Elige un sonido. Escucha, repite y practica.</p>' +
  '<nav class="soundDirectoryJump" aria-label="Tipos de sonidos">' + sections.map(section =>
    '<a href="#' + section.id + '">' + escape(section.es) + '</a>').join('') + '</nav></header>' +
  sections.map(section => '<section class="soundDirectorySection" id="' + section.id + '">' +
    '<h2>' + escape(section.es) + ' <span lang="en">' + escape(section.en) + '</span></h2>' +
    section.groups.map(group => '<div class="soundDirectoryGroup" id="' + group.id + '">' +
      (group.name ? '<h3>' + escape(group.name) + '</h3>' : '') + '<ul class="soundDirectoryGrid">' +
      group.sounds.map(sound => '<li><a href="' + soundHref(sound.id) + '"><strong lang="en">' +
        escape(sound.word) + '</strong><span class="soundDirectoryIPA">/' + escape(sound.ipa) +
        '/</span><span class="soundDirectoryCue">' + escape(sound.label) + '</span></a></li>').join('') +
      '</ul></div>').join('') + '</section>').join('') +
  '<nav class="portableRelated" aria-label="Otros ejercicios de A1">' + [1, 2, 3].map(unit =>
    '<a href="' + prefix + '/a1/nef-activities/unit-' + unit + '/">NEF · Unidad ' + unit + '</a>').join('') +
  '<a href="' + prefix + '/a1/homework/messages-notes-notices/">Messages, notes &amp; notices</a></nav></main>';

const rootAliases = { 'æ': 'cat', 'ɑː': 'car', 'ʌ': 'cup', cat: 'cat', car: 'car', cup: 'cup' };
const rootRedirect = '<script>const s=' + JSON.stringify(rootAliases) +
  '[new URLSearchParams(location.search).get("sound")];if(s)location.replace("' + prefix + '/sounds/"+s+"/");</script>';
await page('', document('Pronunciación A1', directory, rootRedirect));

for (const [slug, lesson] of Object.entries(lessons)) {
  await page('sounds/' + slug, document(lesson.example + ' /' + lesson.ipa + '/',
    '<main id="root" data-sound="' + escape(slug) + '"><noscript>Activa JavaScript para practicar.</noscript></main>',
    '<link rel="canonical" href="' + prefixURL + '/sounds/' + slug + '/">' + cssAndScript(practiceEntry)));
}
await page('a1/pronunciation/worksheet-a', document('Ficha original de la A',
  '<div id="root"></div>', cssAndScript(worksheetEntry)));
await page('a1/pronunciation', document('Pronunciación A1', '<p><a href="' + prefix +
  '/">Ir al índice de Pronunciación A1</a></p>', '<meta http-equiv="refresh" content="0;url=' + prefix + '/">'));

for (const [group, aliases] of Object.entries({
  e: { 'short-e': 'pen', 'long-e': 'girl', schwa: 'about', pen: 'pen', girl: 'girl', about: 'about' },
  i: { 'final-i': 'happy', 'long-i': 'see', 'short-i': 'sit', happy: 'happy', yes: 'yes', see: 'see', sit: 'sit' },
  o: { 'short-o': 'hot', 'long-o': 'more', hot: 'hot', more: 'more' },
})) {
  const initial = prefix + '/#' + group;
  const script = '<script>const s=' + JSON.stringify(aliases) +
    '[new URLSearchParams(location.search).get("sound")];location.replace(s?"' + prefix +
    '/sounds/"+s+"/":"' + initial + '");</script>';
  await page('a1/pronunciation/' + group, document('Pronunciación A1',
    '<p><a href="' + initial + '">Ver los sonidos</a></p>', script));
}
