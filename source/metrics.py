#!/usr/bin/env python3
# 스크린샷 객관 지표: 평균 밝기/채도, 녹색·하늘색 비율, 밝기 분위, 행 밴드별 평균색
import sys, colorsys
from PIL import Image
for path in sys.argv[1:]:
    im = Image.open(path).convert('RGB').resize((160, 120))
    px = list(im.getdata()); n = len(px)
    hsv = [colorsys.rgb_to_hsv(r/255, g/255, b/255) for r, g, b in px]
    lum = sorted(0.2126*r + 0.7152*g + 0.0722*b for r, g, b in px)
    sat = sum(s for _, s, _ in hsv) / n
    green = sum(1 for h, s, v in hsv if 0.18 < h < 0.45 and s > 0.25 and v > 0.12) / n
    blue = sum(1 for h, s, v in hsv if 0.5 < h < 0.7 and s > 0.2) / n
    dark = sum(1 for l in lum if l < 20) / n
    print(f"{path.split('/')[-1]}: sat {sat:.2f} green {green:.2f} blue {blue:.2f} dark {dark:.2f} lum p5/50/95 {lum[n//20]:.0f}/{lum[n//2]:.0f}/{lum[n*19//20]:.0f}")
    bands = []
    for b in range(6):
        rows = [px[y*160+x] for y in range(b*20, b*20+20) for x in range(160)]
        m = [sum(c[i] for c in rows)//len(rows) for i in range(3)]
        bands.append('%02x%02x%02x' % tuple(m))
    print('   bands top→bottom:', ' '.join(bands))
