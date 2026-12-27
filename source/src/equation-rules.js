// 한 글자가 한 칸이다. 종이에 쓰는 기호를 통신에도 그대로 사용한다.
export const normalize = text => String(text ?? '').replace(/[！-～]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xfee0))
  .replaceAll('*','×').replaceAll('/','÷').replaceAll('-','−');
export function checkGuess(s) {
  if (typeof s!=='string' || s.length!==9) return '아홉 칸을 모두 채워 주세요.';
  if (/[^1-9+−×÷=]/.test(s)) return '숫자는 1~9, 기호는 + − × ÷ = 만 써요.';
  return s.indexOf('=')<0 || s.lastIndexOf('=')!==s.indexOf('=') ? '등호(=)를 딱 한 번 넣어 주세요.' : '';
}
// 아홉 글자로 제한되어 모든 분자/분모와 교차곱이 안전한 정수 범위에 있다.
// 먼저 곱셈·나눗셈 묶음을 분수로 만들고, 덧셈·뺄셈을 왼쪽부터 계산한다.
function value(expr) {
  const parts=expr.match(/[1-9]+|[+−×÷]/g);
  let a=0,b=1;
  for (let i=0;i<parts.length;) {
    const sign=i===0 ? 1 : parts[i++]==='+' ? 1 : -1;
    let n=Number(parts[i++]), d=1;
    while(parts[i]==='×'||parts[i]==='÷') {
      if (parts[i++]==='×') n*=Number(parts[i++]); else d*=Number(parts[i++]);
    }
    a=a*d+sign*n*b; b*=d;
    if (!a) return null;
  }
  return [a,b];
}
export function checkSecret(s) {
  const error=checkGuess(s);
  if (error) return error;
  const halves=s.split('=');
  if (!halves.every(x=>/^[1-9]+(?:[+−×÷][1-9]+)*$/.test(x))) return '기호 양옆에 숫자가 필요해요.';
  const [l,r]=halves.map(value);
  if (!l||!r) return '계산하다 0이 되지 않게 식을 바꿔 보세요.';
  return l[0]*r[1]===r[0]*l[1] ? '' : '등호 양쪽의 값이 달라요. 곱셈과 나눗셈부터 계산해 보세요.';
}
export function lights(secret,guess) {
  const left=new Map(), cells=Array(9).fill('R');
  for(let i=0;i<9;i++) {
    const c=secret[i];
    if(c===guess[i]) cells[i]='G'; else left.set(c,(left.get(c)||0)+1);
  }
  for(let i=0;i<9;i++) {
    const c=guess[i];
    if(cells[i]!=='G' && left.get(c)>0) { cells[i]='Y'; left.set(c,left.get(c)-1); }
  }
  return cells.join('');
}
// 도움 식은 항상 자연수로 검산할 수 있는 다섯 종류의 식에서 고른다.
export function makeSecret(random=Math.random) {
  const digit=()=>1+Math.floor(random()*9), pair=()=>10*digit()+digit();
  for(let i=0;i<64;i++) {
    const a=pair(),b=digit(),c=digit();
    let l,r;
    switch(Math.floor(random()*5)) {
      case 0: l=`${a}+${b}−${c}`; r=a+b-c; break;
      case 1: l=`${a}−${b}`; r=`${a-b-c}+${c}`; break;
      case 2: l=`${b*c}÷${b}+${a}`; r=c+a; break;
      case 3: l=`${a}+${b}×${c}`; r=a+b*c; break;
      default: l=`${a}×${10*b+c}`; r=a*(10*b+c);
    }
    const s=random()<.25 ? `${r}=${l}` : `${l}=${r}`;
    if (!checkSecret(s)) return s;
  }
  return '24+8−5=27';
}
