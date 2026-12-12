#!/bin/zsh
# 사용: shot.sh <뷰번호(0=플레이어)> <이름>  → shots/<이름>.png + 24x14 색 격자
cd "/Users/hongchanu/Desktop/안티그라비티/수학 게임/rabbit-garden"
PW=~/Library/VibeCoding/AgentTools/playwright/0.1.22/node_modules/.bin/playwright-cli
if [ "$1" != "0" ]; then $PW -s="$AGY_PLAYWRIGHT_SESSION" eval "setView($1-1)" >/dev/null 2>&1; fi
sleep 1.5
$PW -s="$AGY_PLAYWRIGHT_SESSION" screenshot --filename="$PWD/shots/$2.png" >/dev/null 2>&1
python3 - "$2" <<'EOF'
import sys
from PIL import Image
im=Image.open('shots/%s.png'%sys.argv[1]).convert('RGB')
im.thumbnail((1200,1200)); im.save('shots/%s.png'%sys.argv[1])
sm=im.resize((24,14))
for y in range(14): print(' '.join('%02x%02x%02x'%sm.getpixel((x,y)) for x in range(24)))
EOF
