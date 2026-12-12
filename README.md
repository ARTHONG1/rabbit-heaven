# 달토끼의 천국도 (rabbit-garden)

**플레이: https://arthong1.github.io/rabbit-heaven/**

구름바다 위 떠 있는 섬들을 토끼가 3인칭으로 돌아다니는 3D 맵입니다. 외부 파일 없이 코드만으로 만들었고, WebGPU를 지원하는 최신 Chrome/Edge에서 `index.html` 하나로 실행됩니다.

## 조작
- WASD / 방향키: 이동, Shift: 달리기, Space: 깡충
- 마우스 드래그: 시점, 휠: 거리
- 1–6: 명소 보기, 0: 토끼로 돌아가기, F: 둘러보기 비행
- T: 품질 (자동 → 가벼움 → 보통 → 높음 → 최고 → 자동, 브라우저에 저장)
- H: 성능 표시, B: 60초 벤치마크(결과는 HUD와 콘솔 `BENCH`)
- 섬 밖으로 떨어지면 출발 섬으로 돌아옵니다.

## 품질 자동 조절
시작할 때 GPU 정보로 단계를 고르고, 실행 중 GPU 시간을 재서 해상도부터 낮추거나 높입니다. 해상도만으로 부족하면 단계를 바꿉니다. T로 단계를 고정하면 해상도만 조절합니다.

## 빌드
```
cd source
npm install
npm run build        # ../index.html (압축)
npm run build:readable
```

## 소스 구성 (source/src)
- world.js: 섬 배치(ISLANDS), 높이, 길, 충돌
- build-world.js / models.js: 집·나무·달궁·다리 배치와 모델
- renderer.js / draw.js: 파이프라인과 프레임 그리기
- fx-setup.js / shaders/fx.js: 폭포, 빛기둥, 꽃잎·빛 알갱이
- quality.js: 품질 단계와 자동 조절
- shaders/common.js: 황금 새벽 하늘, 구름바다, 안개, 조명
