// 달토끼 전용 스티커와 동작 그림. 외부 그림·이모지 폰트 없이 같은 그림을 표시한다.
export const titles = ['방긋', '반짝반짝', '고마워', '와아!', '최고야', '행운 가득',
  '손 흔들기', '꾸벅 인사', '만세', '빙그르르', '깡충깡충', '둠칫 춤'];
const svg = art => `<svg aria-hidden="true" viewBox="0 0 64 64" fill="none" stroke="#432f48" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">${art}</svg>`;
const path = (d, fill='none') => `<path d="${d}" fill="${fill}"/>`;
const oval = (x,y,w,h,c) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${c}"/>`;
const spark = (x,y,r) => `<g transform="translate(${x} ${y}) scale(${r/10})">${path('M0 -11 Q2 -2 10 0 Q2 2 0 11 Q-2 2 -10 0 Q-2 -2 0 -11Z','#ffde57')}</g>`;
const dark = '#432f48', cream = '#fff9ed', pink = '#ff95a3';
const eyes = oval(21,30,1.8,3,dark)+oval(43,30,1.8,3,dark);
const cheeks = `<g stroke="none">${oval(16,38,5,3,pink)+oval(48,38,5,3,pink)}</g>`;
const smile = path('M26 38 Q32 46 38 38');
const face = (art,color='#ffda68') => svg(oval(32,33,26,25,color)+path('M15 20 Q19 14 26 13','#fff')+cheeks+art);
const stickers = [
  face(path('M15 30 Q21 20 26 30 M38 30 Q43 20 49 30')+path('M23 38 Q32 40 41 38 C40 51 24 51 23 38Z','#ef717d')),
  face(spark(21,29,9)+spark(43,29,9)+smile+spark(55,10,7),'#bde9ff'),
  svg(path('M32 56 C22 48 4 36 5 21 C6 5 25 4 32 17 C39 4 58 5 59 21 C60 36 42 48 32 56Z','#ff8a9f')+path('M13 21 Q15 14 21 16')+eyes+smile+spark(54,48,8)),
  face(eyes+oval(32,42,5,6,'#ff908e')+spark(9,13,8)+spark(55,16,6),'#efccff'),
  svg(path('M32 5 L41 21 L59 25 L47 39 L49 57 L32 50 L15 57 L17 39 L5 25 L23 21Z','#ffdc54')+eyes+smile+spark(53,10,6)),
  svg(path('M32 33 C-3 22 21 -6 32 10 C43 -6 67 22 32 33 C67 44 43 71 32 55 C21 71 -3 44 32 33Z','#82ebae')+path('M32 33 C22 -2 -6 22 10 33 C-6 44 22 68 32 33 C42 68 70 44 54 33 C70 22 42 -2 32 33Z','#82ebae')+oval(32,33,13,12,'#fff1b2')+path('M26 31v1 M38 31v1 M29 36q3 4 6 0')),
];
const paw = (x,y) => oval(x,y,5,6,cream);
function rabbit(i) {
  const bow = i===1, up = i===2, high = i===4;
  const accents = [path('M51 19q6 3 6 9 M53 12q9 4 9 13'),path('M10 16v13l-5-5 M10 29l5-5 M54 16v13l-5-5 M54 29l5-5'),spark(9,18,7)+spark(55,18,7),path('M12 37 C-13 55 77 55 52 37 M47 36l6 1-1 6','#b6e8ff'),path('M11 48l-2 7 M20 52l-1 6 M53 48l2 7 M44 52l1 6'),path('M50 19V8l10-3v10')+oval(47,20,3,2,'#ffb9ee')+oval(57,16,3,2,'#ffb9ee')];
  const head = oval(25,16,5,12,cream)+oval(39,16,5,12,cream)+path('M25 10v8M39 10v8')+oval(32,30,17,13,cream)+path(bow?'M22 32q3 3 6 0M36 32q3 3 6 0':'M24 28v2M40 28v2')+path('M30 34q2 3 4 0');
  return svg(`<g transform="rotate(${[0,0,0,9,0,-12][i]} 32 32)">${oval(32,high?43:47,12,high?8:11,cream)+paw(24,high?49:55)+paw(40,high?49:55)+oval(32,41,12,4,'#ff957b')}${paw(14,up?33:44)+paw(50,i===0||up?32:44)}<g transform="translate(0 ${bow?10:0})">${head}</g></g>${accents[i]}`);
}
export const icons = stickers.concat(Array.from({length:6},(_,i)=>rabbit(i)));
