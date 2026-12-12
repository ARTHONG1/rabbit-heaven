#!/bin/zsh
# 빌드 후 index.html 새로 열기 + 고유 콘솔 오류 출력
cd "/Users/hongchanu/Desktop/안티그라비티/수학 게임/rabbit-garden/source" && npm run build 2>&1 | tail -1
cd ..
PW=~/Library/VibeCoding/AgentTools/playwright/0.1.22/node_modules/.bin/playwright-cli
$PW -s="$AGY_PLAYWRIGHT_SESSION" goto "http://127.0.0.1:5391/index.html?t=$(date +%s)" >/dev/null 2>&1
sleep ${1:-6}
$PW -s="$AGY_PLAYWRIGHT_SESSION" console error 2>&1 | grep -v "previous error\|While \|^ @\|Invalid CommandBuffer" | awk '!s[$0]++' | head -${2:-15}
$PW -s="$AGY_PLAYWRIGHT_SESSION" eval "document.getElementById('load-t').textContent+' '+document.getElementById('load').style.display" 2>&1 | sed -n 2p
