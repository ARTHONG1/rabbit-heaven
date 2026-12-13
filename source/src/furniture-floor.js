// 평면도의 높이는 카메라용 외곽이다. 발은 침구·좌판·상판에 닿고 등받이는 막힌다.
export function furnitureFloor(plan, tops, ground, pad) {
  const parts = plan.map(([name,x,z,a,w,d]) => ({
    name,x,z,c:Math.cos(a),s:Math.sin(a),w:w/2,d:d/2,top:tops[name]
  }));
  function surface(x,z) {
    let y=ground(x,z);
    for (const b of parts) {
      const dx=x-b.x, dz=z-b.z;
      const u=Math.abs(dx*b.c-dz*b.s), v=dx*b.s+dz*b.c;
      const du=Math.max(0,u-b.w), dv=Math.max(0,Math.abs(v)-b.d);
      if (du*du+dv*dv>=pad*pad) continue;
      if (b.top===undefined) return Infinity;
      if (b.name==='sofa' && (v<.14 || u>2.85)) return Infinity;
      if (b.name==='chair' && v<-.15) return Infinity;
      if (b.name==='cot' && v< -1.48) return Infinity;
      y=Math.max(y,b.top);
    }
    return y;
  }
  return {
    // 벽·붙박이장 등은 발판으로 취급하지 않는다.
    floorAt(x,z) {
      const y=surface(x,z);
      return Number.isFinite(y) ? y : ground(x,z);
    },
    blocked(x,z,feet=0) {
      const y=surface(x,z);
      return y>feet && y>ground(x,z);
    }
  };
}
