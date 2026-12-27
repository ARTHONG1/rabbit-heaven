// WebGL 천국도 전용. 기존 나뭇가지 아틀라스와 구름 무늬를 그대로 쓴다.
import { TREE, STAR, treeLights } from './winter-tree.js';
import { yearVisible } from './winter-fx.js';
import { POND } from './heaven-world.js';
import { rng } from './math.js';
import * as village from './winter-world.js';

// 같은 인덱스 버퍼의 앞부분만으로 별을 그리도록 정렬. 원본 메시는 건드리지 않는다.
export function starFirst({v,i}) {
  const sorted=new Uint32Array(i);
  let starCount=0;
  for(let a=0;a<i.length;a+=3) if(v[i[a]*10+9]===STAR) {
    for(let j=0;j<3;j++) { sorted[a+j]=sorted[starCount]; sorted[starCount++]=i[a+j]; }
  }
  return {v,i:sorted,starCount};
}

// 지형의 여름 꽃밭 마스크 자리에 전구·문 아래의 조도를 한 번만 굽는다.
export function winterField({HF:{n,half,res}, winterLights=village.winterLights, winterDoors=village.winterDoors}) {
  const field = new Float32Array(n*n);
  function pool(x,z,r,power) {
    x=(x+half)/res; z=(z+half)/res; r/=res;
    for (let j=Math.max(0,Math.ceil(z-r)); j<n && j<z+r; j++) {
      for (let i=Math.max(0,Math.ceil(x-r)); i<n && i<x+r; i++) {
        const k=j*n+i, f=Math.max(0,1-((i-x)**2+(j-z)**2)/(r*r));
        field[k]=Math.max(field[k],power*f*f);
      }
    }
  }
  for (const [x,,z] of winterLights) pool(x,z,3.4,.15);
  for (const [x,z] of winterDoors) pool(x,z,4.5,.42);
  return field;
}

export const winterGround = `
      c=mix(vec3(.19,.21,.29),vec3(.98,.96,.90),smoothstep(.48,.79,n.y));
      c*=1.-.22*data.y-.15*data.z;
      c+=vec3(.90,.53,.15)*data.w;`;
export const winterLight = `
    light=mix(vec3(.32,.36,.50),vec3(.61,.79,1.05),up)+vec3(1.,.84,.55)*diffuse*sun.w*.50;
    float warm=32.*ignition/(32.+dot(world.xz,world.xz));
    light+=vec3(.34,.14,.04)*warm;`;
export const winterFloor = `
      vec2 wind=vec2(.64*xz.x+.77*xz.y,.77*xz.x-.64*xz.y);
      float drift=vnoise(wind*vec2(.42,1.04)), path=smoothstep(.08,.92,local.x+.32*(drift-.5));
      float grain=pixel<.09 ? (vnoise(xz*10.)-.5)*(1.-smoothstep(.02,.09,pixel)) : 0.;
      float lip=4.*path*(1.-path), ridge=smoothstep(.29,.80,drift+.13*grain);
      vec3 powder=albedo*mix(vec3(.72,.81,.97),vec3(1.08,1.04,.99),ridge);
      c=mix(powder,vec3(.43,.49,.60),path)*light*(1.+.16*grain+.19*lip*ridge)*(1.-.52*local.y);
      c*=.62+.38*smoothstep(4.,7.,length(xz));`;
export const winterLeaves = `
    // glow 9는 가운데 트리. 눈앞의 잎부터 비우고 눈은 가지의 윗면에만 쌓는다.
    bool fir=glow>8.5;
    if(spray.a*smoothstep(.75,2.5,dist)<.35) discard;
    vec3 leaf=spray.rgb/spray.a;
    float value=dot(leaf,vec3(.333)), deep=clamp(albedo.z,0.,1.);
    bool green=albedo.y>.75 || (albedo.y>.5 && albedo.x>.5);
    float cap=smoothstep(.45,.96,.55*n.y+.44*value+.22*(1.-fract(albedo.y*4.))-(fir?.16:0.));
    vec3 frost=vec3(.96,.96,.93)*(.56+.58*value);
    if(green && albedo.y<.75){
      float snowLoad=clamp(.62*n.y+.32*deep+.12*leaf.g,0.,1.);
      cap=smoothstep(.16,.78,leaf.b+.28*snowLoad-(fir?.18:.02))*(.38+.62*snowLoad);
      frost=mix(vec3(.49,.62,.78),vec3(.98,.98,.95),leaf.b);
      leaf=vec3(leaf.r*leaf.r*.49,leaf.g*leaf.g*.89,leaf.g*.235);
    }else{
      if(green && leaf.r>leaf.g+.16) cap=0.;
      leaf=leaf*leaf*vec3(.65,.85,.98);
    }
    c=mix(leaf,frost,green ? cap : 1.)*light*(.35+.79*deep);
    if(fir) c+=vec3(.28,.12,.024)*deep*smoothstep(world.y*.039,world.y*.039+.07,ignition)*value;
    else c+=vec3(.08,.13,.19)*rim*rim*deep;`;
export const winterObjects = `
  if(realm==0){
    if(mat==39) c=albedo*(.38+3.2*smoothstep(.93,1.,ignition))*(.76+.42*abs(n.x+n.y));
    else if(mat==36){
      vec3 reflection=reflect(-v,n);
      float glint=max(0.,dot(reflection,sun.xyz));
      c+=albedo*(.18+.21*up)+vec3(.36,.46,.59)*rim*rim*rim;
      c+=vec3(1.6,1.33,.94)*pow(glint,72.);
    }
    else if(mat==37) c+=albedo*(.21+.23*rim);
    else if(mat==38){
      if(pixel<.048){
        float clump=vnoise(world.xz*11.+world.y*vec2(7.,-9.));
        c*=1.+(clump-.5)*.14*(1.-smoothstep(.013,.048,pixel));
      }
      c+=vec3(.09,.12,.16)*rim*rim;
    }
    else if(mat==8) c=vec3(.44,.73,1.)*(.42+.48*up+.24*albedo.r);
    else if((mat>=0 && mat<=4) || mat==7 || mat==11 || (mat>=21 && mat<=24) || mat==29 || mat==30){
      bool covered=(abs(world.x)<2.5 && world.z>74. && world.y<5.2) || (abs(world.x+61.)<5. && world.z< -109. && world.y<9.);
      if(!covered && n.y>.36) c=mix(c,light*vec3(.96,.95,.90),smoothstep(.36,.79,n.y));
    }
  }`;
export const winterIce = `
      vec2 p=world.xz;
      float r=length((p-vec2(${POND.x}.,${POND.z}.))/vec2(${POND.rx}.,${POND.rz}.));
      float warp=vnoise(p*.55), ice=smoothstep(.59,.69,r+.17*(warp-.5));
      float crack=1.-smoothstep(.0,.045,abs(vnoise(p*1.2+warp)-.52));
      vec3 water=mix(vec3(.023,.57,.46),vec3(.62,.91,.96),rim*rim+.12*warp);
      water+=vec3(.64,.32,.1)*ignition*smoothstep(.97,1.,dot(normalize(-p),-v.xz)+.03*warp);
      c=mix(water,mix(vec3(.14,.77,.64),vec3(.86,1.,.96),crack)*light*(.65+.42*warp),ice);`;

export const winterSky = `
  float h=max(0.,d.y), mu=max(0.,dot(d,sun.xyz));
  vec3 c=mix(horizon(),vec3(.40,.72,1.),1.-exp(-h*10.));
  c=mix(c,vec3(.10,.40,.87),smoothstep(.05,.86,h));
  if(h>.05){
    float r=1./(.13+h);
    vec2 uv=d.xz*(.155*r)+eye.w*vec2(.0011,.0004);
    vec4 a=cloudAt(uv,pixel*.155*r*sqrt(r));
    float cover=smoothstep(.65,.81,a.r*.70+a.b*.36+(a.g-.5)*.18)*smoothstep(.05,.27,h);
    c=mix(c,mix(vec3(.73,.85,.98),vec3(1.,.99,.94),a.g),cover);
  }
  if(h<.24){
    vec2 bank=tower(atan(d.z,d.x)/6.2831853,h,4.,.21,.103,pixel);
    c=mix(c,mix(vec3(.69,.82,.98),vec3(1.,.99,.94),bank.y),bank.x*smoothstep(0.,.045,h));
  }
  return c+vec3(1.,.82,.53)*(.52/(1.+120.*(1.-mu))+smoothstep(.9991,.99939,mu));`;

// 눈송이·전구·별무리·불꽃을 정적 버퍼 하나에 담는다. 눈의 이동과 점등은 정점에서만 계산.
const points = `#version 300 es
precision highp float;
layout(location=0) in vec4 origin;
layout(location=1) in vec4 info;
uniform mat4 vp;
uniform vec4 eye;
uniform float zoom, ignition;
out vec4 tint;
out vec3 crystal;
void main(){
  crystal=vec3(0.);
  vec3 p=origin.xyz;
  float t=eye.w, size=origin.w, phase=info.y;
  if(size<0.){
    float box=info.x, snow=.5+.5*sin(t*.05236+.45);
    float amount=.31+.77*snow, wind=.22*t+8.*sin(t*.076)+.62*sin(.51*t);
    p+=vec3(wind+.29*sin(t*.81+phase),-t*info.z,4.*cos(t*.051)+.35*cos(t+phase));
    vec3 delta=mod(p-eye.xyz+box*.5,box)-box*.5;
    p=eye.xyz+delta;
    float d=length(delta), alpha=smoothstep(.38,1.6,d)*(1.-smoothstep(box*.38,box*.5,d));
    alpha*=1.-smoothstep(amount-.16,amount,info.w);
    if((abs(p.x)<3. && p.z>73. && p.z<90.) || (abs(p.x+61.)<8. && p.z< -109. && p.z> -122.)) alpha=0.;
    float warm=ignition/(1.+dot(p.xz,p.xz)*.021);
    tint=vec4(mix(vec3(1.,1.02,1.06),vec3(1.,.96,.84),warm),1.)*alpha;
    size=-size*(.74+.58*snow);
  }else if(size==0.){
    float age=mod(t,17.);
    p+=info.xyz*(1.-exp(-age*1.8)); p.y-=.45*age*age;
    tint=vec4(1.,.52,.19,0.)*smoothstep(0.,.55,age)*(1.-smoothstep(1.7,4.,age));
    size=1.7;
  }else{
    vec3 toEye=eye.xyz-p;
    float dist=length(toEye), kind=info.x;
    float pulse=smoothstep(.82,1.,sin(t*(1.3+.45*fract(phase))+phase*4.));
    float gain=smoothstep(info.z,info.z+.064,ignition)*(.86+.56*pulse);
    if(info.z>0.) size*=1.+.33*pulse;
    if(kind<3.) gain*=smoothstep(.8,2.1,dist)*(1.-smoothstep(info.w*.65,info.w,dist));
    bool ruby=kind==2. || (kind<3. && info.z>0. && phase<2.);
    vec3 rgb=ruby ? vec3(1.,.078,.023) : kind==1. ? vec3(1.,.48,.063) : vec3(1.,.69,.29);
    p+=toEye*((kind==3. ? .4 : .18)/max(.4,dist));
    tint=vec4(rgb*gain,0.);
  }
  gl_Position=vp*vec4(p,1.);
  gl_Position.z=2.*gl_Position.z-gl_Position.w;
  float px=size*zoom/max(.1,gl_Position.w);
  gl_PointSize=clamp(px,4.,origin.w<0. ? 29. : 70.);
  if(origin.w<0. && px>7.){
    float angle=phase+t*(info.z-.93);
    crystal=vec3(cos(angle),sin(angle),smoothstep(7.,17.,px));
  }
  tint*=min(1.,.33*px);
  if(tint.r<.004) gl_Position=vec4(2.,2.,2.,1.);
}`;
const dots = `#version 300 es
precision highp float;
in vec4 tint;
in vec3 crystal;
out vec4 color;
void main(){
  vec2 d=gl_PointCoord*2.-1.; float r=dot(d,d);
  float bloom=max(0.,1.-r); bloom*=bloom;
  if(tint.a>0.){
    if(crystal.z>0.){
      vec2 p=abs(mat2(crystal.xy,-crystal.y,crystal.x)*d);
      float arm=min(p.y,abs(.866*p.x-.5*p.y));
      float spoke=(1.-smoothstep(.035,.14,arm))*(1.-smoothstep(.42,.85,r));
      bloom=mix(bloom,.32*bloom+.68*spoke,crystal.z);
    }
    color=tint*bloom;
  }else{
    float core=max(0.,1.-10.*r);
    vec3 glow=tint.rgb*(.23*bloom/(1.+3.*r)+1.67*core);
    color=vec4(glow+vec3(1.,.84,.6)*(.66*tint.r*core*core),0.);
  }
}`;

export function winterPoints(gl, program, W) {
  const fx=program(gl,points,dots,'vp zoom ignition'), vao=gl.createVertexArray();
  const data=[], random=rng(261226), base=W.PLAZA.y;
  for (const [x,y,z,s,h,p,t] of treeLights(.53)) data.push(x,y+base,z,s*8,h,p,t,185);
  data.push(0,base+TREE.star,0,5,3,0,.936,0);
  for (const [x,y,z,s=.06,h=0,p=0] of W.winterLights ?? village.winterLights) data.push(x,y,z,s*8,h,p,0,114);
  for (let i=0;i<240;i++) {
    const span=i<100 ? 13 : 35;
    data.push(random()*span,random()*span,random()*span,-(.06+random()*.084),span,random()*6.28,.69+random()*.76,random());
  }
  const count=data.length/8; // 아래의 불꽃과 숫자는 새해 첫 1분에만 그린다.
  const {x,y,z}=W.OBS;
  for(let i=0;i<48;i++) {
    const a=i*2.4, h=i/24-.98, r=9*Math.sqrt(1-h*h);
    data.push(x,y+38,z,0,r*Math.cos(a),9*h,r*Math.sin(a),0);
  }
  [[7,1,7,4,7],[7,5,5,5,7],[7,1,7,4,7],[7,1,2,2,2]].forEach((rows,i)=>rows.forEach((bits,j)=>{
    for(let k=0;k<3;k++) if(bits & (4>>k)) data.push(x+(4*i+k-7)*2.3,y+64-j*2.3,z,4,3,0,0,0);
  }));
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
  for(let i=0;i<2;i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,i*16); }
  gl.bindVertexArray(null);
  const total=data.length/8;
  return (vp,zoom,light,x,y,z,time)=>{
    gl.useProgram(fx.id); gl.bindVertexArray(vao);
    gl.uniformMatrix4fv(fx.vp,false,vp); gl.uniform4f(fx.eye,x,y,z,time);
    gl.uniform1f(fx.zoom,zoom); gl.uniform1f(fx.ignition,light);
    gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.POINTS,0,yearVisible(Date.now()) ? total : count);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.BLEND); gl.depthMask(true);
    gl.bindVertexArray(null);
  };
}
