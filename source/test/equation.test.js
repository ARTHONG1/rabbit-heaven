import { test } from 'node:test';
import assert from 'node:assert/strict';
import {checkGuess,checkSecret,lights,normalize,makeSecret} from '../src/equation-rules.js';
import {packNick,waitKind} from '../src/match.js';
test('수식 신호등 · 등호는 하나, 아홉 칸 모두 0과 거듭제곱 금지',()=>{
 for (const s of ['2+3=4+1=5','123456789','12^13=156','12+3=15',null,'１＋１２＝１＋１２','12×13=15 ']) assert.ok(checkGuess(s));
 for(let i=0;i<9;i++){const a=[...'12×13=156'];a[i]='0';assert.ok(checkGuess(a.join('')));}
 assert.equal(normalize('１２＊３－４／２＝'),'12×3−4÷2=');
 for(const s of ['1234=5678','3−3=7−7×1','1−1+1=2−1','12×14=169','12++3=123','12345678=']){assert.equal(checkGuess(s),''); assert.ok(checkSecret(s));}
});
test('수식 신호등 · 등호 위치 자유, 우선순위 및 분수 비교',()=>{
 for(const s of ['12×13=156','156=12×13','12+3=18−3','1÷2+1÷2=1','24+8−5=27','36÷4+7=16','28−3×5=13','24÷4×2=12']) assert.equal(checkSecret(s),'',s);
});
test('수식 신호등 · 뒤쪽 초록 우선, 중복과 등호 단서',()=>{
 const s='12×13=156';
 for(const [g,colors] of [['1234=5678','GGYRYYYRR'],['12×14=168','GGGGRGGYR'],['11113=156','GRRGGGGGG'],[s,'GGGGGGGGG']])assert.equal(lights(s,g),colors);
 assert.equal(lights('24+8−5=27','24+5−8=21'),'GGGYGYGGR');
});
test('수식 신호등 · 도움 식 2천 개의 유효성, 단서 수와 종류',()=>{
 let seed=1227;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32), pool=new Set();
 for(let i=0;i<2000;i++){
   const s=makeSecret(rnd),g=makeSecret(rnd),h=lights(s,g);pool.add(s);assert.equal(checkSecret(s),'');
   for(const c of new Set(g)) assert.equal([...g].filter((x,j)=>x===c&&h[j]!=='R').length,Math.min(s.split(c).length,g.split(c).length)-1);
 }
 assert.ok(pool.size>1000);
});
test('수식 신호등 · 고유 대기열과 접속 번호 보존',()=>{
 const code=packNick(9876543,'equation');assert.equal(waitKind(code),'equation');assert.equal(code%1e7,9876543);assert.equal(code-packNick(9876543,'baseball'),1e7);
});
