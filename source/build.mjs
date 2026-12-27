// 빌드: esbuild 번들 → template.html에 인라인 → ../index.html (외부 파일 없음)
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const readable = process.argv.includes('--readable');
const r = await build({
  entryPoints: ['src/main.js'], bundle: true, format: 'esm', write: false,
  minify: !readable, target: 'es2022', legalComments: 'none',
});
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
// 연습과 정원 대결은 동일한 카드·종·토끼 화면을 쓴다. 정원에선 경기 시작 때만 마운트한다.
const bellTemplate = readFileSync('src/bell/page.html', 'utf8')
  .replace('__STYLE__', () => readFileSync('src/bell/bell.css', 'utf8'))
  .replace('__SHAPES__', () => readFileSync('src/bell/shapes.svg', 'utf8'));
const board = bellTemplate.slice(bellTemplate.indexOf('<style>'),bellTemplate.indexOf('<script>'))
  .replace('<body>', '<div class="bell-page online">') + '</div>';
const tpl = readFileSync('template.html', 'utf8').replace('<!--SCRIPT-->',
  () => `<template id="bell-template">${board}</template>\n<!--SCRIPT-->`);
const html = tpl.replace('<!--SCRIPT-->', () => `<script type="module">${js}</script>`);
const out = readable ? '../index.readable.html' : '../index.html';
writeFileSync(out, html);
// 개발용: 소스 모듈 직접 로드
writeFileSync('../dev.html', tpl.replace('<!--SCRIPT-->', '<script type="module" src="source/src/main.js"></script>'));
const kb = (n) => (n / 1024).toFixed(1) + ' KB';
console.log(`${out}: ${kb(Buffer.byteLength(html))} (gzip ${kb(gzipSync(html).length)})`);

// 단독 연습판은 정원 통신 코드 없이 실행한다.
const bell = await build({
  entryPoints: ['src/bell/solo.js'], bundle: true, write: false,
  minify: true, target: 'es2022', legalComments: 'none',
});
const bellPage = bellTemplate
  .replace('__CODE__', () => bell.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'));
writeFileSync('../halli-galli/index.html', bellPage);
console.log(`../halli-galli/index.html: ${kb(Buffer.byteLength(bellPage))}`);

// 한 기기 2인도 온라인과 같은 대국판과 변신 모델을 사용한다.
const prism = await build({
  entryPoints: ['src/prism-duel.js'], bundle: true, write: false,
  minify: true, target: 'es2022', legalComments: 'none',
});
const prismPage = readFileSync('prism.html', 'utf8')
  .replace('__CODE__', () => prism.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'));
writeFileSync('../great-kingdom/index.html', prismPage);
console.log(`../great-kingdom/index.html: ${kb(Buffer.byteLength(prismPage))}`);
