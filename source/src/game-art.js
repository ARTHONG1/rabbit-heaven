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
// 메뉴와 도감에 동시에 놓아도 참조가 겹치지 않도록 id 없이 명암을 쌓는다.
export function chessBadge() {
  return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false" fill="#fff9ea" stroke="#201b3e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 84L17 57H83L96 84V90Q96 95 91 95H9Q4 95 4 90Z" fill="#ac6140"/>
    <path d="M4 83L16 56Q17 53 21 53H79Q83 53 84 56L96 83Q98 88 92 88H8Q2 88 4 83Z" fill="#ffcf72"/>
    <path d="M10 84L20 57H80L90 84Z" stroke="none"/>
    <path d="M20 57H35L33.5 65H17ZM50 57H65L66.5 65H50ZM33.5 65H50V74H32ZM66.5 65H83L86 74H68ZM14 74H32L30 84H10ZM50 74H68L70 84H50Z" fill="#2c2a43" stroke="none"/>
    <ellipse cx="55" cy="76" rx="31" ry="6" fill="#1a1539" opacity=".52" stroke="none"/>
    <path d="M40 16L35 6Q45 7 50 15M47 14Q66 12 76 34L70 32Q78 40 79 51L73 48L76 61H62Z" fill="#a19cb7"/>
    <path d="M32 63C33 51 47 47 47 36L33 44Q28 51 22 47L17 42Q15 39 19 34L30 21Q32 14 42 13L46 5Q51 9 52 16C68 24 71 44 70 63Q51 69 32 63Z"/>
    <path d="M19 42Q25 44 30 39L44 31Q51 26 54 32C59 43 42 48 40 60L34 61C36 52 49 46 49 33L32 43Q27 50 23 46Z" fill="#d0c9d4" stroke="none"/>
    <path d="M52 18Q65 35 60 49L50 61L68 62Q71 31 52 18Z" fill="#b0aac2" stroke="none"/>
    <path d="M47 36Q53 35 52 29M22 38L24 37M33 24L38 22" fill="none" stroke-width="2.5"/>
    <circle cx="36" cy="25" r="2.1" fill="#201b3e" stroke="none"/>
    <path d="M30 29L35 19L42 17M41 55Q44 50 49 47" stroke="white" fill="none"/>
    <path d="M31 63H71L77 72Q80 80 51 80T25 72Z" fill="#aaa5be"/>
    <path d="M32 65Q52 70 70 65L73 71Q53 78 28 72Z" stroke="none"/>
    <path d="M55 67L68 65L72 71L59 74Z" fill="#cbc3d0" stroke="none"/>
    <path d="M31 58Q51 62 71 58Q76 61 71 65Q51 69 31 65Q26 61 31 58Z" stroke-width="2.6"/>
    <path d="M15 9L18 16L24 19L18 21L15 28L12 21L6 19L12 16ZM84 22L86 27L91 29L86 31L84 36L82 31L77 29L82 27Z" fill="#ffeb96" stroke-width="2"/>
  </svg>`;
}

// 작은 바둑판과 백돌이 담긴 나무 기통.
export function badukBadge() {
  return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false" stroke="#261e40" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" fill="#fffbed">
    <path d="M5 44L70 25L95 72V82L28 96L5 55Z" fill="#b8663a"/>
    <path d="M5 44L71 28L95 72L28 86Z" fill="#ffda84"/>
    <path d="M18 44L35 77M35 40L52 73M52 36L69 70M69 32L86 66M17 52L76 38M23 63L82 49M29 74L88 61" stroke-width="1.7" stroke="#995533"/>
    <g fill="#342f4a"><ellipse cx="42" cy="46" rx="11" ry="8"/><ellipse cx="65" cy="53" rx="11" ry="8"/></g>
    <ellipse cx="48" cy="62" rx="11" ry="8"/>
    <path d="M36 45Q37 42 42 42M59 52Q61 49 65 49" fill="none" stroke="#aaa5d5"/>
    <path d="M42 21C38 54 94 54 90 21Z" fill="#ad583b"/>
    <path d="M49 30Q55 40 70 39" stroke="#ed9960" fill="none"/>
    <ellipse cx="66" cy="21" rx="24" ry="10" fill="#f5ab65"/>
    <g stroke-width="2"><ellipse cx="66" cy="12" rx="9" ry="6"/><ellipse cx="55" cy="19" rx="8" ry="6"/><ellipse cx="77" cy="19" rx="8" ry="6"/><ellipse cx="66" cy="22" rx="9" ry="6"/></g>
    <path d="M22 6L25 15L34 18L25 21L22 30L19 21L10 18L19 15Z" fill="#fff296"/>
  </svg>`;
}

export const HANDS = ['rock', 'scissors', 'paper'];
export function art(key) {
  const cuff = { rock: '#ff937f', scissors: '#80f4d1', paper: '#ffda75' }[key];
  return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false" fill="#fff8e9" stroke="#201b3e" stroke-width="3.7" stroke-linejoin="round" stroke-linecap="round">
    ${ART[key]}${cuff ? `<rect x="25" y="77" width="48" height="16" rx="7" fill="${cuff}"/><path d="M34 83h10" stroke="#fff9ec"/>` : ''}
    <path d="M12 6l3 7 7 3-7 3-3 7-3-7-7-3 7-3zM88 72l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#fff8b2" stroke-width="2.4"/></svg>`;
}

export const kingdomBadge = `<svg aria-hidden="true" viewBox="0 0 48 36" stroke="#312451" stroke-width="2" stroke-linejoin="round">
      <path fill="#ff9036" d="M24 11V4h5v4h4V4h5v4h4V4h5v7l-3 4 2 15H25l2-15Z"/>
      <path fill="#4d9afb" d="M1 16V8h6v4h4V8h6v4h4V8h6v8l-3 4 2 14H2l2-14Z"/>
      <path fill="#fff" d="M10 34v-6a4 4 0 0 1 8 0v6Z"/></svg>`;

export function baseballBadge() {
  return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false" stroke="#241b40" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M16 82L70 18Q76 11 83 17Q89 23 82 30L28 84Q21 89 16 82Z" fill="#f0b668"/>
    <path d="M16 82L30 67L35 72L22 86Z" fill="#3a325c"/>
    <circle cx="62" cy="60" r="24" fill="#fffdf6"/>
    <path d="M46 44Q55 60 46 76M78 44Q69 60 78 76" fill="none" stroke="#e44252" stroke-width="3.2" stroke-dasharray="5 4"/>
    <path d="M22 14L25 22L33 25L25 28L22 36L19 28L11 25L19 22Z" fill="#ffeb8a" stroke-width="2.2"/>
  </svg>`;
}

export function equationBadge() {
  return `<svg viewBox="0 0 100 100" aria-hidden="true" fill="none" stroke="#252040" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
    <path d="M30 76h13v15H30zM18 92h38" fill="#aaa1cd"/>
    <rect x="14" y="5" width="45" height="80" rx="16" fill="#514875"/>
    ${['#ff6972','#ffd953','#73f0b5'].map((c,i)=>`<circle cx="36" cy="${22+i*23}" r="10" fill="${c}"/><path d="M32 ${20+i*23}l2-2" stroke="#fff" stroke-width="3"/>`).join('')}
    <g transform="rotate(-12 72 65)"><rect x="50" y="44" width="42" height="45" rx="10" fill="#db9c66"/><rect x="50" y="40" width="42" height="43" rx="10" fill="#fff4ce"/><path d="M62 56h18m-18 11h18" stroke-width="6"/></g>
    <path d="M78 10v20m-10-10h20" stroke-width="6"/></svg>`;
}
