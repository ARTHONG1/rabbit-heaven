import { initSchoolUI } from './school-ui.js';
import { school } from './ranking.js';
// 진입점: 초기화, 로딩, 루프, 뷰포인트, 개발 도구(F 비행, B 벤치마크)
import { bootUI, initUI, arrival, updateExit, connection, notify } from './game-ui.js';
import { vistas, overlookCamera } from './overlook.js';
import { initMagic, magicActive } from './magic.js';
import { initGPU, device } from './gpu.js';
import { createGL } from './mobile-gl.js';
import * as HW from './heaven-world.js';
import { CUR } from './realm.js';
import * as DW from './lodge-world.js';
import { buildLodge } from './build-lodge.js';
import * as BW from './block-world.js';
import { buildBlock } from './build-block.js';
import { BASE, HEAVEN, LODGE, BLOCK } from './shaders/common.js';
import { HELL, HELL_ALB } from './shaders/hell.js';
import * as LW from './hell-world.js';
import { buildHell } from './build-hell.js';
import * as PW from './prison-world.js';
import { PRISON, PRISON_ALB } from './shaders/prison.js';
import { buildPrison } from './build-prison.js';
import { buildWorld } from './build-world.js';
import { createRenderer, createRealm, useRealm, realmReady, realmPipes } from './renderer.js';
import { resize, drawFrame, vp } from './draw.js';
import { NICK, nickText, ensureNick, createLabels, placeLabel, finishLabels } from './names.js';
import { initGuide } from './guide.js';
import { initOmok, omokUpdate, duelGuide } from './omok.js';
import { initGugu, guguActive } from './gugu.js';
import { initMemory } from './memory.js';
import { setupTiming } from './timing.js';
import { createFX, fxPipe } from './fx-setup.js';
import { Q, TIERS, guessTier, pinTier, adapt, settle } from './quality.js';
import { rabbitScale } from './growth.js';
import { indoors, P, CAM, LOOK, initPlayer, updatePlayer, updateCamera, poseRabbit, poseOne, setRabbitCount } from './player.js';
import { initExpressions } from './expressions.js';
import { sendExpression, REMOTE, MAXR, NET, netUpdate, startNet, netRealm } from './net.js';

const $ = (id) => document.getElementById(id);
let canvas = $('c');
const status = (t) => { $('load-t').textContent = t; };
const SUN = [0.52, 0.34, -0.78, 3.2];
{ const l = Math.hypot(SUN[0], SUN[1], SUN[2]); SUN[0] /= l; SUN[1] /= l; SUN[2] /= l; }
const PLAYER = new Float32Array(4);

// 고정 뷰포인트 [카메라 xyz, 시선 xyz] — 비평/스크린샷용
export const VIEWS = [
  [[1.5, 16, 70], [0, 4, 30]],             // 1 굴에서 나와 구름바다와 섬들을 봄
  [[-40, -6, -6], [-64, 4, -26]],          // 2 무지개 다리 아래, 폭포와 구름
  [[-50, 2.5, -12], [30, 25, -132]],       // 3 거울 연못에 비친 달궁
  [[48, 8, -28], [60, 3, -50]],            // 4 꽃잎 나선 정원
  [[38, 38, -116], [0, 0, 0]],             // 5 달궁에서 내려다봄
  [[14, 7, 14], [0, 3, 0]],                // 6 대리석 광장과 빛의 분수
];
// 지옥도 뷰포인트
export const HELL_VIEWS = [
  [[0, 9, 20], [0, 5, 42]],                // 1 원뿔 계단 바닥의 천국 포털
  [[28, 8, -10], [44, 0, -10]],            // 2 현수선 사슬 다리와 용암 폭포
  [[68, 8, -39], [62, 7, -56]],            // 3 업경대
  [[0, 46, 2], [0, 2, 40]],                // 4 9층 원뿔을 위에서
  [[-44, 12, -12], [-62, 4, -30]],         // 5 주상절리 육각 광장
  [[-10, 14, -70], [4, 24, -112]],         // 6 시왕의 문 너머 불의 탑
];
// 유배지 뷰포인트
export const EXILE_VIEWS = [
  [[0, 5.4, 38.7], [0, 5.7, 20]],          // 1 유배동 붉은 눈
  [[-28, 5, -14], [-46, 5, -28]],          // 2 감방동
  [[0, 40, 75], [0, 0, 0]],                // 3 둥근 쇠창살 울타리 전체
  [[-5, 4.8, 24], [2, 4.8, 40]],          // 4 벽화와 배식창
  [[0, 10.25, 30.05], [0, 2, 30]],        // 5 실내 마방진을 위에서
  [[20, 55, 95], [0, 0, 0]],                // 6 바다 위 감옥섬
];

const LODGE_VIEWS = [
  [[1,5.9,18.2],[0,1.5,-3]],             // 계단과 유리 바닥
  [[-5,3.65,11],[-11.5,1.66,5.1]],      // 식탁
  [[-2.2,3.72,-.85],[-12.4,2.1,-7.3]],  // 산과 호수 쪽 소파
  [[0,5.45,1.75],[-1.1,2,-18]],         // 정면 침대 열
  [[-1.8,2.64,-13.55],[-9,1.86,-18.85]], // 침구와 화장대
  [[4,3.45,-3.1],[11.9,1.63,-9.52]],   // 운동 공간과 옆쪽 침대
];
const skylight = { eye:[-7.25,1.8,-.75], target:[1.65,8,1.08] };
const BLOCK_VIEWS = [
  [[0,4.76,9.21],[0,2.45,-1]], [[-2.8,4.48,5.4],[5.7,1.28,-.4]],
  [skylight.eye,skylight.target], [[0,2.22,-10.5],[0,2,-35]],
  [[0,2.89,-33.33],[0,2.75,BW.DUEL]], [[4.2,3.31,BW.DUEL+4.25],[0,1.5,BW.DUEL]],
];
// 비행은 복도의 두 문 중앙을 지나야 벽을 대각선으로 뚫지 않는다.
const BLOCK_FLIGHT = [BLOCK_VIEWS[0], BLOCK_VIEWS[1], BLOCK_VIEWS[2],
  [[0,2.6,-4],[0,2,-15]], ...BLOCK_VIEWS.slice(3),
  [[0,2.75,-36],[0,2,-26]], [[0,2.5,-8],[0,2,5]], [[0,3.3,2],[-6,2,1]]];
const views = () => CUR.W === BW ? BLOCK_VIEWS : CUR.W === DW ? LODGE_VIEWS : CUR.W === LW ? HELL_VIEWS : CUR.W === PW ? EXILE_VIEWS : VIEWS;

async function main() {
  bootUI();
  const params = new URLSearchParams(location.search);
  const mobile = matchMedia('(pointer:coarse)').matches;
  const q = Number(params.get('q')) || 1;
  status('화면 준비 중…');
  let gpu, R;
  if (!params.has('lite') && navigator.gpu) {
    try {
      gpu = await initGPU(canvas);
      R = createRenderer(q);
      await R.ready;
    } catch {
      R = null;
      // 한 캔버스에 서로 다른 종류의 컨텍스트를 만들 수 없다.
      const next = canvas.cloneNode(false); canvas.replaceWith(next); canvas = next;
    }
  }
  if (!R) {
    try { R = createGL(canvas); }
    catch (error) {
      console.error(error);
      status('3D 화면을 열 수 없어요. 최신 Safari나 Chrome에서 다시 열어 주세요.'); return;
    }
  }
  const recover = () => {
    $('load').style.display='grid'; status('그래픽 연결이 끊겼어요. ');
    const link=document.createElement('a'), url=new URL(location.href);
    url.searchParams.set('lite','1'); link.href=url; link.textContent='가벼운 모드로 다시 열기'; link.style.color='white';
    $('load-t').append(link);
  };
  if (R.gl) canvas.addEventListener('webglcontextlost',recover);
  else device.lost.then(recover);
  status('토끼가 모험을 준비하고 있어요…'); await tick();
  // 각 세계는 처음 방문하거나 위에서 내려다볼 때 한 번만 만든다.
  const ensureHeaven = () => {
    if (R.realms.heaven) return R.realms.heaven;
    HW.bakeHeights();
    const SH = { name: 'heaven', common: BASE + HEAVEN };
    const K = createRealm(R, HW, buildWorld(q), SH);
    if (!R.gl) createFX(R, K, TIERS[3].petals, SH);
    return (R.realms.heaven = K);
  };
  const indoor = (world, build, shader) => () => {
    const name = world.NAME;
    if (R.realms[name]) return R.realms[name];
    const K = createRealm(R, world, build(Q.tier === 0 || R.gl ? Math.min(q,.6) : q), { name, common:BASE + shader });
    if (!R.gl) K.terrain.n = 0; // 직접 만든 바닥과 유리창만 사용
    return (R.realms[name] = K);
  };
  const ensureLodge = indoor(DW, buildLodge, LODGE);
  const ensureBlock = indoor(BW, buildBlock, BLOCK);
  const ensureHell = () => {
    if (R.realms.hell) return R.realms.hell;
    LW.bakeHeights();
    const SL = { name: 'hell', common: BASE + HELL, alb: HELL_ALB };
    const K = createRealm(R, LW, buildHell(q), SL);
    if (!R.gl) createFX(R, K, TIERS[3].petals, SL);
    return (R.realms.hell = K);
  };
  // 첫 화면이 뜬 뒤 나머지 세계의 셰이더를 하나씩 미리 준비한다.
  const warmRealms = async () => {
    if (R.gl) return;
    for (const [W, S] of [[PW, { name: 'exile', common: BASE + PRISON, alb: PRISON_ALB }], [DW, { name: 'lodge', common: BASE + LODGE }], [BW, { name: 'block', common: BASE + BLOCK }]]) {
      await new Promise((r) => setTimeout(r, 400));
      const p = realmPipes(R, W, S);
      if (S.name === 'exile') p.pFX = fxPipe(R, S);
      await realmReady(R, p).catch(() => {}); // 실패하면 실제로 들어갈 때 다시 알린다
    }
  };
  const warpEl = document.createElement('div');
  warpEl.style.cssText = 'position:fixed;inset:0;pointer-events:none;opacity:0;transition:opacity .45s;z-index:5';
  document.body.appendChild(warpEl);
  let warping = false, cool = 0, side = 0;
  // 첫 전환의 기존 페이드 시간에 높이 격자를 조금씩 굽는다. 타이머가 밀리거나
  // 탭이 비활성화돼도 도착 직전 남은 행만 동기 처리하므로 빈 지형은 없다.
  let exileRow = 0;
  const prepareHeights = () => {
    const end = performance.now() + 2;
    while (exileRow < PW.HF.n && performance.now() < end) {
      const next = Math.min(exileRow + 8, PW.HF.n);
      PW.bakeHeights(exileRow, next);
      exileRow = next;
    }
    if (exileRow < PW.HF.n) requestAnimationFrame(prepareHeights);
  };
  const ensureExile = () => {
    if (R.realms.exile) return R.realms.exile;
    PW.bakeHeights(exileRow);
    exileRow = PW.HF.n;
    const SL = { name: 'exile', common: BASE + PRISON, alb: PRISON_ALB };
    const K = createRealm(R, PW, buildPrison(Q.tier === 0 ? Math.min(q, 0.6) : q), SL); // 가벼움: 감방 1층, 소품 적게
    if (!R.gl) createFX(R, K, TIERS[3].petals * 2, SL);
    return (R.realms.exile = K);
  };
  // 포털 통과: 전환 화면 → (필요하면 지옥 생성) → 상대 포털 앞에 바깥을 보고 등장
  const warp = async (to, first) => {
    if (warping) return; warping = P.travel = true;
    warpEl.style.background = to === 'exile' ? 'radial-gradient(circle,#9aa3ad 0%,#2a2f36 50%,#050607 100%)' : to === 'hell' || to === 'block' ? 'radial-gradient(circle,#ffb040 0%,#c02008 45%,#200404 100%)' : 'radial-gradient(circle,#ffffff 0%,#ffe6b0 40%,#8fb4ff 100%)';
    warpEl.style.opacity = 1;
    if ((to === 'hell' || to === 'exile') && exileRow < PW.HF.n) requestAnimationFrame(prepareHeights);
    await new Promise((r) => setTimeout(r, first ? 0 : 480));
    returnToPlayer();
    // 현재 세계 아래로 보이는 지형도 준비한다.
    const leavingLowerWorld = CUR.W === LW || CUR.W === PW;
    const returnGate = CUR.W === DW && to === 'heaven' ? HW.LODGE_GATE :
      CUR.W === BW && to === 'hell' ? LW.BLOCK_GATE : null;
    const lower = to === 'heaven' || to === 'lodge' ? ensureHell() : to === 'hell' ? ensureExile() : null;
    const K = {heaven:ensureHeaven, lodge:ensureLodge, block:ensureBlock, hell:ensureHell, exile:ensureExile}[to]();
    // 셰이더가 준비될 때까지 전환 화면을 유지한다. 그동안 이전 세계는 계속 그려진다.
    try { await Promise.all([realmReady(R, K), realmReady(R, lower)]); }
    catch (error) { console.error(error); warpEl.style.opacity = 0; recover(); return; }
    settle();
    CUR.W = K.W; useRealm(R, K); netRealm(to); R.realmId = { heaven: 0, hell: 1, exile: 2, lodge: 3, block: 3 }[to]; applyTier();
    const arrivalPoint = returnGate ? { ...returnGate, z: returnGate.z + 8 } : first ? K.W.SPAWN : K.W.ARRIVE;
    const T = arrivalPoint ?? K.W.PORTAL, nx = Math.sin(T.ry), nz = Math.cos(T.ry), off = arrivalPoint ? 0 : 9;
    P.x = T.x + nx * off; P.z = T.z + nz * off; P.ry = T.ry; P.y = CUR.W.groundY(P.x, P.z); P.vy = 0; P.speed = 0; P.ground = true;
    CAM.yaw = P.ry + Math.PI; CAM.x = P.x - nx * 7; CAM.z = P.z - nz * 7; CAM.y = P.y + 3;
    if (CUR.W.INDOORS || returnGate) CAM.pitch = returnGate ? .32 : .235;
    else if (to === 'exile') CAM.pitch = .29;
    else if (to === 'hell') CAM.pitch = .105; // 계단과 붉은 달이 함께 보이는 도착 구도
    else if (leavingLowerWorld) CAM.pitch = .32;
    updateCamera(1);
    cool = 3; side = 0; R.shadowDirty = true;
    arrival(to);
    await new Promise((r) => setTimeout(r, 650));
    warpEl.style.opacity = 0; warping = P.travel = false;
    $('load').style.display = 'none';
  };
  window.__warp = warp;
  const portalCheck = (dt) => {
    if (warping || CAM.free || blocked() || P.choosing) return;
    // 실내외 도착점은 문에서 떨어져 있어 별도 쿨다운 없이 바로 되돌아갈 수 있다.
    if (CUR.W.INDOORS) {
      const door = CUR.W.PORTAL;
      if (Math.abs(P.x-door.x) < 2.3 && P.z >= door.z-.25) warp(CUR.W === BW ? 'hell' : 'heaven');
      return;
    }
    const g = LW.BLOCK_GATE;
    if (CUR.W === LW && Math.abs(P.x-g.x) < 2.2 && P.z >= g.z-2.55 && P.z <= g.z+.25) {
      warp('block');
      return;
    }
    if (CUR.W === HW && Math.abs(P.x-HW.LODGE_GATE.x) < 2.3 && Math.abs(P.z-HW.LODGE_GATE.z) <= 2.55 && P.z <= HW.LODGE_GATE.z+.25) {
      warp('lodge'); return;
    }
    if (cool > 0) { cool -= dt; return; }
    const T = CUR.W.PORTAL, nx = Math.sin(T.ry), nz = Math.cos(T.ry);
    const dx = P.x - T.x, dz = P.z - T.z, along = dx * nx + dz * nz, lat = Math.abs(-dx * nz + dz * nx);
    const s = lat < 2.6 && Math.abs(along) < 3 ? Math.sign(along) : 0; // 고리 앞(+)·뒤(-)
    if (s && side && s !== side) { // 천국→지옥은 열려 있고, 지옥→천국은 게임에서 이겨야만
      if (CUR.W.NAME === 'heaven') warp('hell');
      else { const t = $('toast'); if (t) { t.textContent = '🔒 포털이 잠겨 있어요! 게임에서 이겨야 천국도로 올라갈 수 있어요'; t.style.opacity = 1; clearTimeout(t._h); t._h = setTimeout(() => { t.style.opacity = 0; }, 2600); } }
    }
    side = s;
  };
  Q.tier = guessTier(gpu?.info);
  if (!Q.pinned && (mobile || R.gl)) Q.tier = Math.min(Q.tier, 1);
  Q.scale = TIERS[Q.tier].scale;
  const start = ensureHeaven();
  CUR.W = start.W; useRealm(R, start);
  const applyTier = () => { const T = TIERS[Q.tier]; R.petalN = CUR.W.NAME === 'exile' ? T.petals * 2 : T.petals; R.quality = T.far; R.grassLayers = Q.tier === 0 ? 1 : 2; };
  applyTier();
  if (!R.gl) setupTiming(R, device, gpu.feats.includes('timestamp-query'));
  initPlayer(R, canvas);
  const fit = () => {
    const pixels = Math.max(1,innerWidth*innerHeight);
    const scale = Math.min(devicePixelRatio, 2, mobile ? Math.sqrt(1050000/pixels) : Infinity) * Q.scale;
    const w = Math.max(1, Math.floor(innerWidth * scale)), h = Math.max(1, Math.floor(innerHeight * scale));
    if (w === R.w && h === R.h) return;
    canvas.width = w; canvas.height = h;
    if (R.gl) { R.w=w; R.h=h; } else resize(R, w, h);
  };
  fit(); addEventListener('resize', fit);
  // 내 닉네임: 접속 번호 (처음 한 번 공용 카운터에서 받아 저장)
  createLabels(MAXR + 1);
  const blocked = () => P.lock || P.lock2 || P.out || P.help || P.travel;
  const updateExpressions = initExpressions(P, () => blocked() || CAM.free, sendExpression);
  const solo = initGugu(() => blocked() || CAM.free || P.choosing);
  const memory = initMemory();
  const openGames = initOmok(solo, memory.launch);
  initMagic(); // 유배지 히든 마방진
  let fly = -1, bench = null, hud = false;
  let vista = null;
  const returnToPlayer = () => {
    fly = -1; CAM.free = false;
    if (vista) { vista = null; updateCamera(1); }
  };
  const toggleVista = () => {
    const view = CUR.W === BW ? skylight : vistas[CUR.W.NAME];
    if (blocked() || P.choosing || bench || !view) return;
    if (vista) return returnToPlayer();
    if (!P.ground) { notify('땅에 내려선 뒤 살펴보세요!'); return; }
    P.speed = 0; // 전망을 닫을 때 달리던 관성으로 절벽 쪽에 밀리지 않게 한다.
    fly = -1; CAM.free = true; vista = view;
  };
  const updateGuide = initGuide(openGames, () => {
    if (!P.lock2) return duelGuide();
    if (memory.active()) return 'memory';
    return guguActive() ? 'gugu' : magicActive() ? 'magic' : 'busy';
  });
  const updateUI = initUI(returnToPlayer, openGames, toggleVista);
  ensureNick().then(() => { $('me-n').textContent = nickText(NICK.code); });
  window.__R = R; window.__P = P; window.__CAM = CAM; window.__NET = NET; window.__REMOTE = REMOTE;

  // 비행 경로 (F): 뷰포인트를 부드럽게 잇는다
  addEventListener('keydown', (e) => {
    if (blocked() || P.choosing || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    const n = Number(e.key);
    if (n >= 1 && n <= VIEWS.length) setView(n - 1);
    if (e.code === 'KeyV') toggleVista();
    if (e.code === 'Digit0') returnToPlayer();
    if (e.code === 'KeyH') { hud = !hud; $('hud').style.display = hud ? 'block' : 'none'; }
    if (e.code === 'KeyF') { vista = null; fly = fly < 0 ? 0 : -1; CAM.free = fly >= 0; }
    if (e.code === 'KeyB') { vista = null; fly = 0; CAM.free = true; bench = { t0: performance.now(), cpu: new Float32Array(20000), nc: 0, n0: R.stats.gpuN }; hud = true; $('hud').style.display = 'block'; }
    if (e.code === 'KeyT') { // 품질: 자동 → 가벼움 → 보통 → 높음 → 최고 → 자동
      const nx = Q.pinned ? (Q.tier < 3 ? Q.tier + 1 : -1) : 0;
      pinTier(nx); if (nx >= 0) { Q.tier = nx; Q.scale = TIERS[nx].scale; } applyTier(); fit();
      notify('품질: ' + (nx < 0 ? '자동' : TIERS[nx].name));
    }
  });
  window.setView = (i) => {
    vista = null; fly = -1; CAM.free = true; const [p, t] = views()[i];
    CAM.x = p[0]; CAM.y = p[1]; CAM.z = p[2]; CAM.tx = t[0]; CAM.ty = t[1]; CAM.tz = t[2];
  };
  const setView = window.setView;
  const FLY_T = 8;
  const flyAt = (t) => {
    const V = CUR.W === BW ? BLOCK_FLIGHT : views();
    const n = V.length, f = (t / FLY_T) % n, i = f | 0, u = f - i, s = u * u * (3 - 2 * u);
    const a = V[i], b = V[(i + 1) % n];
    CAM.x = a[0][0] + (b[0][0] - a[0][0]) * s; CAM.y = a[0][1] + (b[0][1] - a[0][1]) * s; CAM.z = a[0][2] + (b[0][2] - a[0][2]) * s;
    CAM.tx = a[1][0] + (b[1][0] - a[1][0]) * s; CAM.ty = a[1][1] + (b[1][1] - a[1][1]) * s; CAM.tz = a[1][2] + (b[1][2] - a[1][2]) * s;
    const gy = CUR.W.groundY(CAM.x, CAM.z) + 1; if (CAM.y < gy) CAM.y = gy;
  };

  let last = performance.now(), fps = 60, hudT = 0, netT = 0;
  await warp(start.W.NAME, true);
  warmRealms();
  initSchoolUI();
  startNet();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const time = now / 1000;
    const c0 = performance.now();
    CAM.fov = mobile && !CAM.free && R.w < R.h ? 1.12 : .95;
    if (vista) overlookCamera(CAM, vista, vista === skylight ? 1 : R.w/R.h);
    if (fly >= 0) { fly += dt; flyAt(fly); }
    updatePlayer(dt); portalCheck(dt); updateCamera(dt); updateExpressions(now); updateGuide(); updateUI(); poseRabbit(time);
    netUpdate(dt, now, P, LOOK);
    omokUpdate(now);
    // 체스·바둑·그레이트 킹덤·오목판이 화면을 덮는 동안에도 시계와 통신은 유지하되 뒤쪽 월드는 그리지 않는다.
    if ($('chess') || $('baduk') || $('kingdom') || $('ok')?.classList.contains('table-open')) { requestAnimationFrame(frame); return; }
    let nr = 1;
    for (let i = 0; NET.room && i < MAXR; i++) { const r = REMOTE[i]; if (!r.alive) continue;
      poseOne(nr++, r.x, Math.max(r.y, CUR.W.groundY(r.x, r.z)), r.z, r.ry, r.speed, r.hop, true, r.look, time, r); }
    // 유리 바로 위에서 전망을 켜도 토끼와 이름표가 아래 풍경을 가리지 않게 한다.
    const glassView = vista === vistas.lodge || vista === skylight;
    setRabbitCount(glassView ? 0 : nr);
    if (now - netT > 500) { netT = now; connection(NET); }
    PLAYER[0] = CAM.free ? CAM.tx : P.x; PLAYER[1] = CAM.free ? CAM.ty : P.y; PLAYER[2] = CAM.free ? CAM.tz : P.z; PLAYER[3] = P.speed;
    if (R.gl) R.draw(CAM, SUN, PLAYER, time, vp);
    else for (let k = window.__stress || 1; k > 0; k--) drawFrame(R, CAM, SUN, PLAYER, time, 1.0); // 부하 측정용 반복
    // 이름표: 이번 프레임 카메라 행렬로 투영
    if (CUR.W.INDOORS) updateExit(vp, CUR.W.PORTAL);
    placeLabel(0, vp, P.x, CAM.free ? -1e4 : P.y + 1.75 * rabbitScale(LOOK,P.level,indoors()), P.z, NICK.code, CAM.x, CAM.y, CAM.z, P.ex, school.id, NET.wait, P.level);
    let ln = 1;
    for (let i = 0; NET.room && i < MAXR; i++) { const r = REMOTE[i]; if (!r.alive) continue;
      placeLabel(ln++, vp, r.x, Math.max(r.y, CUR.W.groundY(r.x, r.z)) + 1.75 * rabbitScale(r.look,r.level,indoors(r.x,r.z)), r.z, r.nick, CAM.x, CAM.y, CAM.z, r.ex, r.school, r.wait, r.level); }
    finishLabels(glassView ? 0 : ln);
    const cpu = performance.now() - c0;
    if (!bench && adapt(R.stats.gpu, dt * 1000)) applyTier();
    if (!bench) fit();
    fps = fps * 0.95 + (1 / Math.max(dt, 1e-3)) * 0.05;
    if (bench) {
      if (bench.nc < 20000) bench.cpu[bench.nc++] = cpu;
      if (fly > FLY_T * VIEWS.length) {
        const g = [...R.stats.gpuHist.slice(0, Math.min(600, R.stats.gpuN))].slice(-(R.stats.gpuN - bench.n0)).sort((a, b) => a - b);
        const c = Array.from(bench.cpu.subarray(0, bench.nc)).sort((a, b) => a - b);
        const pct = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))] || 0;
        const avg = (a) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
        window.__bench = { frames: c.length, gpuAvg: avg(g), gpuP99: pct(g, 0.99), gpuMax: g[g.length - 1] || 0, cpuAvg: avg(c), cpuP99: pct(c, 0.99), w: R.w, h: R.h };
        console.log('BENCH', JSON.stringify(window.__bench));
        bench = null; fly = -1; CAM.free = false;
      }
    }
    if (hud && now - hudT > 250) {
      hudT = now;
      $('hud').textContent = `${TIERS[Q.tier].name}${Q.pinned ? '(고정)' : ''} ×${Q.scale.toFixed(2)} · ${fps.toFixed(0)} fps · GPU ${R.stats.gpu.toFixed(2)} ms · CPU ${cpu.toFixed(2)} ms · ${(R.stats.tris / 1e6).toFixed(2)}M tri · ${R.w}×${R.h}\n` +
        `pos ${P.x.toFixed(1)}, ${P.y.toFixed(1)}, ${P.z.toFixed(1)}` + (window.__bench ? `\nbench ${JSON.stringify(window.__bench)}` : '');
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
const tick = () => new Promise((r) => setTimeout(r, 0));
main().catch((e) => { console.error(e); status('오류: ' + e.message); });
