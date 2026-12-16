import {chessSeat} from './chess-bunny.js';

// 같은 투영으로 화면 버튼과 기물의 밑면을 정렬한다.
export function view(w,h,landscape,overhead,looks) {
  const angle=(overhead?83:landscape?54:62)*Math.PI/180;
  const sin=Math.sin(angle), cos=Math.cos(angle);
  const unit=landscape?Math.min(w/15.65,h/(9.46*sin+.65*cos)):
    Math.min(w/9.28,h/(9.2*sin+5.85));
  const seats=looks.map((look,i)=>{
    if(!landscape) return chessSeat(i===0,look,sin,cos,0,1.08);
    const [,y,,,scale]=chessSeat(false,look,sin,cos,0,1.32);
    const side=i===0?-1:1;
    return [side*(4.69+.74*scale),y,0,-side*Math.PI/2,scale,look];
  });
  const project=(x,y,z)=>[w/2+unit*x,h/2+unit*(z*sin-y*cos)];
  return {unit,sin,cos,seats,project,width:8*unit,height:8*unit*sin};
}
