// 지옥도 안의 감옥동. 강등 시 보내는 유배지와 별개다.
import { furnitureFloor } from './furniture-floor.js';
export const INDOORS=true;
export const NAME='block', WORLD=52, FLOOR_Y=0, SEA_Y=-100, CLOUD_Y=-100;
export const WATER_Y=-200, UNDER_Y=-120, GRASS_MIN=1e9;
export const RADIUS=10.5, CEILING=7, HALL=2.7, END=-34.2, DUEL=END-7;
export const SPAWN={x:0,z:5.3,ry:Math.PI}, ARRIVE=SPAWN;
export const PORTAL={x:0,z:10,ry:Math.PI};
export const ISLANDS=[[0,0,RADIUS,RADIUS],[0,-22,HALL,13],[0,DUEL,7,7]], OBSTACLES=[], LANDMARKS={};
export const HF={half:WORLD,res:WORLD*2,n:2}, HGRID=new Float32Array(4);
export function bakeHeights() { HGRID.fill(0); }
export const height=()=>0, heightExact=height, groundY=height;
export const onBridge=()=>-1, pathDist=()=>99, surfaceMask=()=>[1,0,0,0];
export function fx() {}

// 가구와 충돌이 공유하는 회전 평면도. 침구 수와 간격은 토끼 동선에 맞춘 배치.
export const PLAN=[['rations',8.98,0,-Math.PI/2,3.5,1.5,2.25],['board',0,DUEL,0,4,2.55,1.55]];
for(const s of [-1,1]) {
  for(const k of [2,4,8,10]) {
    const a=s*k*Math.PI/12;
    PLAN.push(['cot',7.55*Math.sin(a),7.55*Math.cos(a),a+Math.PI,2.05,3.95,1.25]);
  }
  PLAN.push(['chair',s*2.95,DUEL,-s*Math.PI/2,1.44,1.44,2.6]);
}
const solids=PLAN.map(([,x,z,a,w,d,h])=>({x,z,c:Math.cos(a),s:Math.sin(a),w:w/2,d:d/2,h}));
function inside(x,y,z,pad) {
  if(y<4.65 && Math.abs(x)<2.15 && z>=9 && z<=10.2) return true;
  if(y<CEILING-.32 && Math.hypot(x,z)<RADIUS-pad-.48) return true;
  if(y<4.85 && Math.abs(x)<HALL-pad-.23 && z< -9 && z>END-1) return true;
  return y<6.55 && Math.abs(x)<7-pad-.18 && Math.abs(z-DUEL)<7-pad-.18;
}
export const land=(x,z)=>inside(x,0,z,0)?1:0;
function touches(x,y,z,pad) {
  if(!inside(x,y,z,pad)) return true;
  return solids.some(b=>{
    if(y>b.h+pad) return false;
    const dx=x-b.x,dz=z-b.z;
    const u=Math.max(0,Math.abs(dx*b.c-dz*b.s)-b.w), v=Math.max(0,Math.abs(dx*b.s+dz*b.c)-b.d);
    return u*u+v*v<pad*pad;
  });
}
const furniture=furnitureFloor(PLAN,{cot:.86,chair:1,board:1.32},height,.46);
export const floorAt=furniture.floorAt;
export const blocked=(x,z,feet)=>!inside(x,0,z,.46) || furniture.blocked(x,z,feet);
export const cameraBlocked=(x,y,z)=>y<.15 || touches(x,y,z,.23);
