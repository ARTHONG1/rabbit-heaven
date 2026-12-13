// 100×100 동물 스티커. 좌우 대칭인 귀, 볼, 눈은 한 번만 그린다.
const ink = '#392942';
const both = shape => `${shape}<g transform="translate(100 0) scale(-1 1)">${shape}</g>`;
const oval = (x,y,rx,ry,color,stroke='none') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${color}" stroke="${stroke}"/>`;
const path = (d,fill,stroke=ink) => `<path d="${d}" fill="${fill}" stroke="${stroke}"/>`;
const head = color => oval(50,57,38,31,color,ink);
const ears = (color,inside) => both(oval(23,33,14,15,color,ink)+oval(23,33,8,9,inside));
const cheeks = both(oval(25,66,6,3.6,'#f59091'));
const eyes = (x=33,y=55,color=ink) => both(oval(x,y,4.6,6,color)+oval(x-1.3,y-2.2,1.55,1.7,'white'));
const smile = path('M41 68Q45 74 50 68Q55 74 59 68','none');
const nose = color => path('M45 64Q50 61 55 64L50 68Z',color,color) + smile;
const svg = content => `<svg viewBox="0 0 100 100" aria-hidden="true" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round">${content}</svg>`;
export const paw = svg(`<g fill="currentColor">${both('<ellipse cx="20" cy="42" rx="8" ry="11" transform="rotate(-25 20 42)"/><ellipse cx="39" cy="26" rx="8" ry="12" transform="rotate(-10 39 26)"/>')}<path d="M50 44C35 44 13 74 27 83C35 89 43 82 50 82S65 89 73 83C87 74 65 44 50 44"/></g>`);
export const faces = {
  토끼: svg(both(`<g transform="rotate(-12 34 33)">${oval(34,29,11,25,'#fffdf5',ink)+oval(34,28,5,17,'#ffafc0')}</g>`)+
    path('M15 65C15 44 30 34 50 34S85 44 85 65C85 94 15 94 15 65','#fffdf5')+cheeks+eyes(33,58)+nose('#dc7087')),
  여우: svg(both(path('M18 51L10 14Q29 17 42 33','#ee773c')+path('M21 41L17 24L34 34','#773948','none'))+
    path('M7 60Q20 25 50 25T93 60Q82 81 50 90Q18 81 7 60','#ff9146')+
    path('M10 60Q37 56 50 73Q63 56 90 60Q80 80 50 88Q20 80 10 60','#fff5db','none')+eyes(32,51)+oval(50,69,7,5,ink)),
  판다: svg(ears(ink,'#684d64')+head('#fffdf6')+both(oval(31,55,12,14,ink))+eyes(33,54,'#251e30')+cheeks+nose(ink)),
  개구리: svg(oval(50,60,41,29,'#8edc73',ink)+both(oval(28,37,17,18,'#8edc73',ink)+oval(28,38,12,13,'#fffdf6'))+
    oval(50,72,25,15,'#d4f69f')+cheeks+eyes(28,38)+path('M34 62Q50 78 66 62','none')+both(oval(46,54,1.5,2,ink))),
  병아리: svg(path('M12 57Q12 31 41 25Q29 5 50 18Q66 3 60 25Q88 31 88 57C88 99 12 99 12 57','#ffdb50')+
    cheeks+eyes(32,52)+path('M39 63Q50 52 61 63Q50 80 39 63','#ff8e38')+path('M41 63H59','none')),
  고양이: svg(path('M13 58L16 15Q30 18 39 29Q50 26 61 29Q70 18 84 15L87 58C92 99 8 99 13 58','#ffbf75')+
    both(path('M21 37L22 23L33 31','#f28d83','none')+path('M34 34L40 43M19 65L6 61M20 71L8 73','none'))+
    path('M50 31V40','none')+oval(50,69,19,13,'#fff2d7')+eyes()+nose(ink)),
  코알라: svg(both(oval(21,42,18,22,'#9ab5cf',ink)+oval(21,42,12,15,'#f6b1b5'))+head('#aec7df')+
    oval(50,71,17,14,'#f4edee')+eyes(30,53)+cheeks+path('M46 76Q50 79 54 76','none')+oval(50,59,9,13,ink)+oval(47,54,3,4,'#806780')),
  사자: svg(path('M35 17Q50 1 65 17Q87 13 87 36Q105 49 89 65Q89 86 68 85Q50 102 32 85Q11 86 11 65Q-5 49 13 36Q13 13 35 17','#bb573b')+
    both(oval(27,36,9,9,'#ffd267',ink))+oval(50,56,29,26,'#ffd267',ink)+both(oval(44,67,10,9,'#fff2cc'))+eyes(36,51)+nose(ink))
};
export const memoryBadge = svg(`<g transform="rotate(-12 36 52)"><rect x="8" y="11" width="62" height="78" rx="11" stroke="${ink}" fill="#9482f0"/></g><g transform="rotate(9 61 51)"><rect x="30" y="13" width="62" height="78" rx="11" stroke="${ink}" fill="#fff0c9"/><g transform="translate(30 22) scale(.62)">${faces.토끼}</g></g>`);
