# 쿵쿵따 테스트: 1) 틀린 말 → 오류, 2) 맞는 말 → 상대 차례, 상대 무응답 → 승리  3) 내가 15초 무응답 → 패배·지옥
PW=~/Library/VibeCoding/AgentTools/playwright/0.1.22/node_modules/.bin/playwright-cli; S=-s="$AGY_PLAYWRIGHT_SESSION"
pkill -f omok-bot.mjs; X=1.5 Z=58 Y=0 node omok-bot.mjs yes 120 > /tmp/kbot.log 2>&1 &
$PW $S reload >/dev/null; sleep 9
pick="() => { window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE'})); setTimeout(()=>[...document.querySelectorAll('#ok-b button')].find(b=>b.textContent.includes('쿵쿵따'))?.click(),400); return document.getElementById('ok-near').textContent }"
st="() => document.getElementById('ok-h').textContent+' | '+document.getElementById('ok-p').innerText.replace(/\n/g,' / ')"
$PW $S eval "() => { const P=window.__P; P.x=1.5; P.z=60; return 1 }" | sed -n 2p; sleep 2
$PW $S eval "$pick" | sed -n 2p; sleep 5
$PW $S eval "$st" | sed -n 2p
$PW $S eval "() => { const i=document.getElementById('kk-in'); i.value='사과'; i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'})); return 1 }" | sed -n 2p; sleep 1
$PW $S eval "$st" | sed -n 2p
$PW $S eval "() => { const D={풀:'풀피리',리:'리코더',개:'개구리',나:'나무꾼',단:'단풍잎',매:'매미채',마:'마술사',거:'거북이',이:'이야기'}; const w=[...document.querySelectorAll('#ok-p b')].map(b=>b.textContent).filter(t=>t.length===3); const c=w[w.length-1].slice(-1); const i=document.getElementById('kk-in'); i.value=D[c]; i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'})); return c+'→'+D[c] }" | sed -n 2p; sleep 1
$PW $S eval "$st" | sed -n 2p; sleep 22
$PW $S eval "$st" | sed -n 2p
$PW $S press Escape >/dev/null; sleep 4
$PW $S eval "$pick" | sed -n 2p; sleep 20
$PW $S eval "$st" | sed -n 2p; sleep 3
$PW $S eval "() => document.getElementById('realm').textContent" | sed -n 2p
$PW $S console error | tail -1; cat /tmp/kbot.log | tail -5
