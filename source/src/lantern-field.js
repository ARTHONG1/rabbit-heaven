// 지면에 드리운 등불. 월드 생성 시 실제 위치 근처의 정점만 한 번씩 갱신한다.
export function lanternField(protos, {n,half,res}) {
  const field = new Float32Array(n*n);
  for (const {name,inst} of protos) {
    if (name !== 'redLantern' && name !== 'chainPost') continue;
    for (let i=0; i<inst.length; i+=8) {
      const arm = .42*inst[i+4];
      const x = (inst[i]+arm*Math.cos(inst[i+3])+half)/res;
      const z = (inst[i+2]-arm*Math.sin(inst[i+3])+half)/res;
      const radius = 3.8/res;
      for (let j=Math.max(0,Math.ceil(z-radius)); j<=z+radius && j<n; j++) {
        for (let k=Math.max(0,Math.ceil(x-radius)); k<=x+radius && k<n; k++) {
          const a = Math.max(0,1-((k-x)**2+(j-z)**2)/radius**2);
          field[j*n+k] = Math.max(field[j*n+k],a*a*a);
        }
      }
    }
  }
  return field;
}
