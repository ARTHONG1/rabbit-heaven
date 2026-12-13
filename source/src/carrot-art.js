// 도감과 게임 선택창에서 함께 쓰는 당근 바구니. 같은 화면에 여러 번 그려도 ID가 겹치지 않는다.
const carrot = `<path d="M-4 0C-26-11-15-24-6-12C-11-32 11-32 6-12C15-24 26-11 4 0Z" fill="#82d856"/>
  <path d="M-18 18C-25-7 25-7 18 18Q9 53 0 53Q-9 53-18 18Z" fill="#ff8a37"/>
  <path d="M-12 10Q-10 6-4 6" fill="none" stroke="#ffca72"/>
  <path d="M-15 24L-8 25M12 31L6 32" stroke="#bf5334"/>
  <path d="M-8 15v2M8 15v2M-3 19q3 4 6 0" fill="none" stroke-width="3.5"/>`;

export function basket(weight, color='#ffe191') {
  return `<g stroke="#35213d" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
    ${weight ? `<g transform="translate(27 36) rotate(-24) scale(.8)">${carrot}</g>
    <g transform="translate(64 31) rotate(20)">${carrot}</g>` : ''}
    <path d="M10 55H90L83 86Q82 94 72 94H28Q18 94 17 86Z" fill="#dc8446"/>
    <path d="M16 72H84M20 83H80M24 62L29 90M76 62L71 90" stroke="#ffbf62"/>
    <rect x="6" y="49" width="88" height="14" rx="6" fill="#ffcd72"/>
    <rect x="25" y="55" width="50" height="42" rx="12" fill="${color}" stroke-width="3"/>
    <text x="50" y="87" fill="#35213d" stroke="none" text-anchor="middle" font-size="32" font-weight="1000">${weight}</text>
  </g>`;
}
export const carrotBadge = `<svg viewBox="0 0 100 100" aria-hidden="true">${basket(13)}</svg>`;
