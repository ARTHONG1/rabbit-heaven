import test from 'node:test';
import assert from 'node:assert/strict';
import { uploadPlayers } from '../src/omok-scene.js';
import { pointSeat } from '../src/omok-models.js';
import { chessSeat } from '../src/chess-bunny.js';
import { camera, overlay } from '../src/omok-view.js';

test('both Omok boards share lamb uploads and leave the edge stones clear at full reach',()=>{
  for(const size of [15,19]) {
    const point=size===19,uploads=[];
    const {players,seats}=uploadPlayers(m=>{uploads.push(m);return m;},point,[true,true]);
    const [{body,paw,stride}]=players;
    assert.equal(players[0],players[1]);assert.deepEqual(uploads,[body,paw]);
    assert.equal(!!seats.darkSeat&&!!seats.lightSeat,point);
    assert.ok(body.count&&paw.count);
    for(const steep of [false,true])for(const [w,h] of [[390,844],[844,390],[780,780]]) {
      const cam=camera(w,h,steep,size),{room,sin,cos,unit,pitch}=cam;
      for(const near of [true,false])for(const look of [0,191])for(const reach of [0,room]) {
        const [,y,z,yaw,scale]=point?pointSeat(near,look,cam,reach):chessSeat(near,look,sin,cos,.055*reach,room);
        for(const model of [body,paw]) {
          const {v}=model,move=model===paw?reach:0;
          let low=Infinity,high=0;
          for(let i=0;i<v.length;i+=10) {
            const depth=z+Math.cos(yaw)*(v[i+2]*scale+stride*move),height=y+v[i+1]*scale+.12*move;
            const distance=Math.abs(depth*sin-height*cos);
            low=Math.min(low,distance);high=Math.max(high,distance);
          }
          assert.ok(low>((size-1)/2+.45)*pitch*sin&&high*unit<h/2);
        }
      }
    }
  }
});

test('point fallback animates only the lamb whose stone just landed, independent of side',()=>{
  const cam=camera(390,490,false,19),board=new Uint8Array(361);
  const state={board,me:2,last:[0],markers:[],lines:[],cursor:-1,lens:-1,ghost:-1};
  function draw(lambs,arc) {
    const seats=[];
    const g={save(){},restore(){},clearRect(){},fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fill(){},arc(){},
      createLinearGradient:()=>({addColorStop(){}}),createRadialGradient(){return this.createLinearGradient();},
      translate(){seats.push([]);},scale(){},ellipse(...args){seats.at(-1).push(args);}};
    overlay(g,cam,state,true,0,[0,0],lambs,arc);
    return seats;
  }
  for(const k of [0,1]) {
    const lambs=[k===0,k===1],rest=draw(lambs,0),rabbits=draw([],0);
    assert.notDeepEqual(rest[k],rabbits[k]);assert.deepEqual(rest[1-k],rabbits[1-k]);
    board[0]=1+k;assert.deepEqual(draw(lambs,1),rest);
    board[0]=2-k;assert.notDeepEqual(draw(lambs,1)[k],rest[k]);
  }
});
