import {build} from 'esbuild';import {cp,mkdir,writeFile,rm} from 'node:fs/promises';import {execFileSync} from 'node:child_process';
execFileSync('tar',['-xzf','audio-a.tar.gz']);await cp('audio-12.mp3','public/audio/pronunciation/PISTA 12.mp3');await rm('dist',{recursive:true,force:true});await cp('public','dist',{recursive:true});await mkdir('dist/assets',{recursive:true});await build({entryPoints:['src/main.tsx'],bundle:true,minify:true,jsx:'automatic',outdir:'dist/assets',entryNames:'app',target:['es2022'],external:['/images/*'],define:{'process.env.NODE_ENV':'"production"'}});await writeFile('dist/index.html','<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fonética A · Celia English Studio</title><link rel="stylesheet" href="/celia-phonetics/assets/app.css"><div id="root"></div><script type="module" src="/celia-phonetics/assets/app.js"></script></html>');await mkdir('dist/a1/unit-2/2a-adjectives',{recursive:true});await cp('a1/unit-2/2a-adjectives/index.html','dist/a1/unit-2/2a-adjectives/index.html');for(const vowel of ['e','i','o']){const dir='dist/a1/pronunciation/'+vowel;await mkdir(dir,{recursive:true});await cp('a1/pronunciation/'+vowel+'/index.html',dir+'/index.html');}
// Keep the A1 Unit 1–3 picture and grammar games as self-contained pages.
for(const unit of ['1','2','3']){const dir='dist/a1/nef-activities/unit-'+unit;await mkdir(dir,{recursive:true});await cp('a1/nef-activities/unit-'+unit+'/index.html',dir+'/index.html');}
await mkdir('dist/a1/nef-activities/unit-2/assets',{recursive:true});
await cp('a1/nef-activities/unit-2/assets','dist/a1/nef-activities/unit-2/assets',{recursive:true});
// Publish the extra Unit 2C grammar games and preserve their relative return link.
await cp('a1/nef-activities/unit-2/there-is-there-are','dist/a1/nef-activities/unit-2/there-is-there-are',{recursive:true});
await cp('a1/nef-activities/unit-2/object-pronouns','dist/a1/nef-activities/unit-2/object-pronouns',{recursive:true});
// Include Unit 3C Hobbies and Workbook microsites with their original image and audio assets.
for (const name of ['hobbies','workbook-3c']) {
  const dir='a1/nef-activities/unit-3/'+name;
  await mkdir('dist/'+dir,{recursive:true});
  await cp(dir,'dist/'+dir,{recursive:true});
}
// Include the 3B workbook microsite and its original MP3 in GitHub Pages output.
await mkdir('dist/a1/nef-activities/unit-3/workbook-3b',{recursive:true});
await cp('a1/nef-activities/unit-3/workbook-3b/index.html','dist/a1/nef-activities/unit-3/workbook-3b/index.html');
await cp('a1/nef-activities/unit-3/workbook-3b/audio-3-2.mp3','dist/a1/nef-activities/unit-3/workbook-3b/audio-3-2.mp3');
await mkdir('dist/a1/homework/messages-notes-notices',{recursive:true});await cp('a1/homework/messages-notes-notices/index.html','dist/a1/homework/messages-notes-notices/index.html');
// Publish Unit 3 vocabulary pages (original textbook images and audio).
for (const lesson of ['3a-verb-phrases','3b-jobs','3c-question-words']) {
  const dir = 'a1/unit-3/' + lesson;
  await mkdir('dist/' + dir, { recursive: true });
  await cp(dir + '/index.html', 'dist/' + dir + '/index.html');
}
await writeFile('dist/.nojekyll','');

// Replace the old pronunciation entry points with the version used on Celia English Studio.
await import('./src/portable/build.mjs');
