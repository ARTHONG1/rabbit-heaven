// 석실은 운동장과 같은 좌표계. 양쪽 개구부를 걸어서 통과하고 대결/통신은 유지한다.
export const HALL = { z:30, halfX:11, halfZ:10, roof:9.5, gap:2.8, doorHeight:7.5, slab:.06 };
const {z:cz, halfX:w, halfZ:d, gap, roof, doorHeight} = HALL;
export const LO = Object.freeze([2,7,6,9,5,1,4,3,8]);
export const atSeal = (x,z) => Math.hypot(x,z-HALL.z) <= 1.18;
export const beds = [-1,1].flatMap(s => [-1,1].map(t => [s*9,t*7.3]));
export const sheltered = (x,z) => Math.abs(x) <= w+.9 && Math.abs(z-cz) <= d+.9;
// [중심 x,z, 반폭, 반깊이, 밑면, 윗면]. z와 높이는 모두 석실 기준.
export const shell = [];
for (const s of [-1,1]) {
  shell.push([0,s*(d+.4),w+.8,.4,0,roof]);
  for (const t of [-1,1]) shell.push([s*(w+.4),t*(gap+d)/2,.4,(d-gap)/2,0,roof]);
  shell.push([s*(w+.4),0,.4,gap,doorHeight,roof]);
}
shell.push([0,0,w+.8,d+.8,roof,roof+.5]);
const relief = [[0,-9.55,4,.45,0,8.7],[0,9.53,2.45,.47,0,4.2]];
function hit(x,z,y,pad) {
  if (Math.abs(x)>w+1.5 || Math.abs(z)>d+1.5) return false;
  for (const list of [shell,relief]) for (const [cx,cz,a,b,lo,hi] of list)
    if (y>=lo-pad && y<=hi+pad && Math.abs(x-cx)<a+pad && Math.abs(z-cz)<b+pad) return true;
  return false;
}
export const hallBlocked = (x,z) => hit(x,z-cz,1,.59);
export function hallFloor(x,z) {
  const dz = z-cz;
  if (Math.abs(x)>w+.8 || Math.abs(dz)>d) return 0;
  for (const [a,b] of beds) if (Math.abs(x-a)<1.18 && Math.abs(dz-b)<2.08) return .68;
  return HALL.slab;
}
export function hallCamera(x,y,z) {
  const dz=z-cz;
  return hit(x,dz,y,.25) || (y<.99 && hallFloor(x,z)>.1);
}
