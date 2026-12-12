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
const tpl = readFileSync('template.html', 'utf8');
const html = tpl.replace('<!--SCRIPT-->', () => `<script type="module">${js}</script>`);
const out = readable ? '../index.readable.html' : '../index.html';
writeFileSync(out, html);
// 개발용: 소스 모듈 직접 로드
writeFileSync('../dev.html', tpl.replace('<!--SCRIPT-->', '<script type="module" src="source/src/main.js"></script>'));
const kb = (n) => (n / 1024).toFixed(1) + ' KB';
console.log(`${out}: ${kb(Buffer.byteLength(html))} (gzip ${kb(gzipSync(html).length)})`);
