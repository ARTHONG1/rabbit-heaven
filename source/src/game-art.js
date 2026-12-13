// 손과 게임 배지는 모두 같은 100 × 100 좌표계의 스티커. 이름은 버튼 본문에서 읽는다.
const ART = {
  rock: `<path d="M28 81Q12 67 15 42L79 40Q84 68 68 81Z"/>
    <rect x="15" y="27" width="19" height="34" rx="9"/><rect x="32" y="20" width="19" height="39" rx="9"/>
    <rect x="49" y="20" width="19" height="37" rx="9"/><rect x="66" y="26" width="17" height="31" rx="8"/>
    <path d="M67 78Q84 69 82 51Q82 44 72 44H47C34 44 35 61 50 61H61Q51 65 52 72"/>`,
  scissors: `<path d="M29 82Q12 68 20 48L37 42 28 19C24 6 41 2 45 15L53 38 63 13C69 1 84 9 79 21L68 47Q90 64 68 82Z"/>
    <rect x="17" y="50" width="17" height="25" rx="8" transform="rotate(-28 17 50)"/>
    <rect x="31" y="44" width="17" height="26" rx="8" transform="rotate(-20 31 44)"/>
    <path d="M68 81Q84 69 77 53Q74 47 68 47H52C40 47 40 62 53 62H62Q53 65 54 72"/>`,
  paper: `<path d="M32 82Q23 76 18 56L10 37C6 27 19 23 23 32L30 46 23 22C20 11 34 8 37 18L44 40 42 14C41 3 56 3 57 14L59 40 65 21C68 10 82 15 79 26L72 56 79 46C87 36 98 46 91 56L77 75 66 83Z"/>
    <path d="M72 56Q56 55 53 70M34 56Q41 53 48 54" fill="none"/>`,
  omok: `<g transform="rotate(-9 50 50)"><rect x="12" y="12" width="76" height="78" rx="10" fill="#db8752"/>
    <rect x="12" y="9" width="76" height="76" rx="10" fill="#ffda83"/>
    <path d="M27 15V79M50 15V79M73 15V79M18 24H82M18 47H82M18 70H82" stroke-width="2" stroke="#a26349"/>
    <g fill="#363055"><circle cx="27" cy="70" r="10"/><circle cx="50" cy="47" r="10"/><circle cx="73" cy="24" r="10"/></g>
    <circle cx="27" cy="24" r="10"/><circle cx="73" cy="47" r="10"/>
    <path d="M23 67l2 -2M46 44l2 -2M69 21l2 -2" stroke="#baaaf5"/></g>`,
  gugu: `<g transform="rotate(8 50 50)"><rect x="16" y="10" width="68" height="83" rx="12" fill="#ba6681"/>
    <rect x="16" y="6" width="68" height="82" rx="12" fill="#ff969a"/><rect x="25" y="15" width="50" height="31" rx="5" fill="#defff4"/>
    <path d="M38 23V38M61 31H48V23H61V38H48" fill="none"/>
    <rect x="25" y="54" width="12" height="10" rx="3"/><rect x="44" y="54" width="12" height="10" rx="3"/>
    <rect x="25" y="70" width="31" height="10" rx="3"/><rect x="63" y="54" width="12" height="26" rx="4" fill="#ffda75"/></g>`,
  point: `<g transform="rotate(-8 50 50)"><rect x="10" y="19" width="79" height="68" rx="13" fill="#8875cc"/>
    <rect x="10" y="14" width="79" height="68" rx="13" fill="#433867"/>
    <path d="M28 21V75M50 21V75M72 21V75M16 28H83M16 48H83M16 68H83" stroke="#a497dc" stroke-width="2"/>
    <circle cx="28" cy="68" r="10" fill="#80f4d1"/><circle cx="72" cy="28" r="10" fill="#ffaca8"/>
    <circle cx="50" cy="48" r="19" fill="#ffda75"/><path d="M46 59V38H52C62 38 62 50 52 50H46" fill="none"/></g>`,
  cup: `<path d="M31 43Q9 46 10 20H88Q90 46 69 43M43 53H57V79H43Z" fill="#eda553"/>
    <path d="M22 13H78Q77 60 50 62Q23 60 22 13M31 77H69L76 88H24Z" fill="#ffda75"/>
    <path d="M50 20L55 30 66 32 58 40 60 51 50 46 40 51 42 40 34 32 45 30Z" stroke-width="2.5"/>`,
};
export const HANDS = ['rock', 'scissors', 'paper'];
export function art(key) {
  const cuff = { rock: '#ff937f', scissors: '#80f4d1', paper: '#ffda75' }[key];
  return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false" fill="#fff8e9" stroke="#201b3e" stroke-width="3.7" stroke-linejoin="round" stroke-linecap="round">
    ${ART[key]}${cuff ? `<rect x="25" y="77" width="48" height="16" rx="7" fill="${cuff}"/><path d="M34 83h10" stroke="#fff9ec"/>` : ''}
    <path d="M12 6l3 7 7 3-7 3-3 7-3-7-7-3 7-3zM88 72l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#fff8b2" stroke-width="2.4"/></svg>`;
}
