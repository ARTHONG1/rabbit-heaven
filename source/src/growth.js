// 최종 승리마다 한 단계, 패배하면 연승 혜택 초기화. 배율은 기본 크기·속도·점프 높이 기준으로 더한다.
const KEY = 'rabbit-heaven-growth';
export const MAX_LEVEL = 10;
export const validLevel = n => Number.isInteger(n) && n >= 0 && n <= MAX_LEVEL;
// 실내 통로에 맞춰 몸집과 이동 속도, 점프 높이를 조정한다. 실제 왕관·발광 단계는 그대로다.
export const multiplier = (level, indoors = false) => 1 + (indoors ? .1 : .5) * level;
export const RUN_SPEED = 7.5;
export const MAX_SPEED = RUN_SPEED * multiplier(MAX_LEVEL);
export const rabbitScale = (look,level,indoors) => (.9 + .1 * (look >> 6)) * multiplier(level,indoors);
// 커질수록 한 걸음도 길어진다. 발놀림은 기본 속도를 따른다.
export const hopRate = (speed, level, indoors) => speed > .2 ? 1.48 + speed / multiplier(level,indoors) * .23 : 0;
export function loadLevel() {
  try {
    const n = Number(localStorage.getItem(KEY));
    if (validLevel(n)) return n;
  } catch {}
  return 0;
}
export function applyResult(player, win) {
  if (typeof win !== 'boolean') return;
  const next = win ? Math.min(MAX_LEVEL, player.level + 1) : 0;
  if (next === player.level) return;
  player.level = next;
  try { localStorage.setItem(KEY, String(next)); } catch {}
}
