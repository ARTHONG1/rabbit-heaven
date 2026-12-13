// 승패가 확정된 한 판마다 한 단계. 배율은 기본 크기·속도 기준으로 더한다.
const KEY = 'rabbit-heaven-growth';
export const MAX_LEVEL = 10;
export const validLevel = n => Number.isInteger(n) && n >= 0 && n <= MAX_LEVEL;
export const multiplier = level => 1 + .5 * level;
export const RUN_SPEED = 7.5;
export const MAX_SPEED = RUN_SPEED * multiplier(MAX_LEVEL);
export const rabbitScale = (look,level) => (.9 + .1 * (look >> 6)) * multiplier(level);
// 커질수록 한 걸음도 길어진다. 발놀림은 기본 속도를 따른다.
export const hopRate = (speed, level) => speed > .2 ? 1.48 + speed / multiplier(level) * .23 : 0;
export function loadLevel() {
  try {
    const n = Number(localStorage.getItem(KEY));
    if (validLevel(n)) return n;
  } catch {}
  return 0;
}
export function applyResult(player, win) {
  if (typeof win !== 'boolean') return;
  const next = Math.max(0, Math.min(MAX_LEVEL, player.level + (win ? 1 : -1)));
  if (next === player.level) return;
  player.level = next;
  try { localStorage.setItem(KEY, String(next)); } catch {}
}
