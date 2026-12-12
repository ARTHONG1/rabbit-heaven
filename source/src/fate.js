// 이긴 쪽은 천국도로, 진 쪽은 지옥도로 (이미 그 세계면 그대로)
import { CUR } from './realm.js';
export function fate(win) {
  const to = win ? 'heaven' : 'hell';
  if (CUR.W.NAME === to) return win ? '☁️ 이미 천국도에 있어요.' : '🔥 이미 지옥도에 있어요.';
  setTimeout(() => window.__warp && window.__warp(to), 1800);
  return win ? '☁️ 천국도로 올라가요!' : '🔥 지옥도로 떨어져요…';
}
