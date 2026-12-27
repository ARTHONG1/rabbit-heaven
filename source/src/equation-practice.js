import { checkGuess, makeSecret, lights } from './equation-rules.js';
import { openEquation } from './equation-ui.js';

// 혼자 하기는 상대의 식 찾기만 연습한다. 통신·승패·성장 경로에 진입하지 않는다.
export function openEquationPractice(options, onSolved) {
  const secret = makeSecret(), history = [], limit = 300000;
  let deadline = performance.now() + limit, done = false;
  const screen = openEquation({ ...options, solo:true, opName:'연습 토끼', onDraft:()=>{},
    onSubmit(guess) {
      if (done || checkGuess(guess) || tick()) return false;
      history.push({guess, colors:lights(secret,guess)});
      done = guess === secret;
      deadline = performance.now()+limit;
      tick();
      if (done) onSolved(secret, history.length);
      return true;
    }
  });
  function tick() {
    const t = performance.now(), missed = !done && t >= deadline;
    if (missed) {
      history.push({guess:'',colors:''});
      deadline = t+limit;
    }
    screen.update({phase:'guess', match:1, round:history.length+(done?0:1), history,
      locked:done, peerReady:true, ms:deadline-t, outcome:done ? {winner:1,result:'solve'} : null});
    return missed;
  }
  tick();
  const timer = setInterval(tick,200);
  return { close() { clearInterval(timer); screen.close(); } };
}
