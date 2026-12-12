// 1~6은 그림, 7~12는 몸짓. 문자열·사용자 콘텐츠는 해석하지 않는다.
export const EXPRESS_MS = 2800, PAUSE_MS = 4000;
export const preferences = { hidden:false };
export const validExpression = id => Number.isInteger(id) && id>=1 && id<=12;
export function playExpression(actor,id,now) {
  if (!validExpression(id) || now-actor.exAt < PAUSE_MS) return false;
  actor.ex=id; actor.exAt=now; return true;
}
