import { stonePixels } from './stone-tile.js';
import { webgl } from './webgl.js';
import { exileGL } from './shaders/exile-light.js';
import { rabbitPaintGL } from './rabbit.js';
// 모바일: 기본 프레임 버퍼에 직접 그린다. 정점/인스턴스 형식은 기존 빌더와 공유.
import { lookAt, mul, perspectiveRZ } from './math.js';
import { blockGL } from './shaders/block-light.js';
import { lodgeGL } from './shaders/lodge-shading.js';
import { vistas } from './overlook.js';
import { lanternField } from './lantern-field.js';
import { blossomAtlas } from './blossom-atlas.js';
import { flora, cherryLod, contactField } from './cherry.js';
import { cloudNoise, rippleField, bytes } from './sky-noise.js';
import { POND } from './heaven-world.js';
import { WINTER } from './season.js';
import { turnHeads } from './winter-world.js';
import { winterField, winterGround, winterLight, winterFloor, winterLeaves, winterObjects,
  winterIce, winterSky, winterPoints, starFirst } from './winter-gl.js';

const common = `#version 300 es
precision highp float;
precision highp int;
uniform vec4 eye, sun; // xyz, 시간 / xyz, 세기
uniform int realm;
vec3 horizon(){
  return realm==0 ? ${WINTER ? 'vec3(.83,.93,1.)' : 'vec3(1.,.84,.74)'} : realm==1 ? vec3(.88,.31,.18) : vec3(.29,.44,.55);
}
`;

const vertex = common + `
layout(location=0) in vec3 pos;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 data;
layout(location=3) in vec4 place;
layout(location=4) in vec4 scaleSeed;
uniform mat4 vp;
uniform bool ground;
out vec3 world, norm, albedo;
out vec2 local;
flat out int mat;
flat out float glow;
${rabbitPaintGL}
mat2 rotation(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
void main(){
  vec3 p=pos, n=normal, c=data.rgb;
  local=p.xy; glow=0.;
  if(ground){
    n=normalize(n);
    mat=-1;
    if(realm==0){
      local=vec2(data.x,place.x); // 길 마스크, 접지 음영${WINTER ? winterGround : `
      c=mix(vec3(.16,.39,.085),vec3(.49,.64,.16),data.w);
      c=mix(c,vec3(.92,.82,.59),data.z);
      c=mix(vec3(.44,.38,.49),c,smoothstep(.48,.78,n.y));
      c=mix(c,vec3(.95,.88,.78),data.y);`}
    }else if(realm==1){
      c=mix(vec3(.088,.073,.098),vec3(.235,.167,.124),data.x);
      c=mix(c,vec3(.107,.09,.12),data.y);
      local=data.zw; // 업경대 못, 등불이 비추는 범위
    }else{
      c=mix(vec3(.12,.15,.20),vec3(.35,.395,.43),data.x);
      c=mix(c,vec3(.89,.60,.13),data.y);
      c=mix(c,vec3(.14,.16,.19),data.z);
    }
  }else{
    mat=int(data.w+.5);
    float seed=scaleSeed.w;
    // player.js와 같은 23비트 관절 정보와 성장 단계(지수)를 복원한다.
    int bits=floatBitsToInt(-seed)&0x7fffff;
    if(seed<=-1024.) glow=float((floatBitsToInt(-seed)>>23)-137)*.1;
    int look=seed<=-1024. ? bits>>17 : int(seed);
    // 표면에 고정한 빗질 방향. 기존 두 좌표로만 전달한다.
    if(mat==46) local=p.xy+p.z*vec2(.63,-.77);
    if(mat==6 || mat==16) local=vec2(p.x+.72*(p.y-.66*p.z),p.z+.48*p.y);
    if(mat==14 || mat==47) local=vec2(p.x*(1.+1.85*p.z),p.y-.54*p.z);
    if(mat==15) local=vec2(p.x*(1.16-.65*p.y),p.y);
    if(mat==17){
      float blink=smoothstep(.002,.023,abs(fract((eye.w+float(look)*.671)*.197)-.5));
      p.y=mix(.045,p.y,blink);
    }
    if(mat==6 || mat==10 || (mat>=14 && mat<=17)) c=rabbitPaint(mat,c,look);
    else if(mat<10){ c*=.89+.22*fract(seed*7.31); }
    if(mat==17) local=data.xy+vec2(data.b>1.5 ? 3. : 0.,0.);
    p*=scaleSeed.xyz; n/=scaleSeed.xyz;
    // player.js의 tilt: 로컬 X, Z 관절 뒤에 월드 Y 회전.
    if(seed<=-1024.){
      mat2 pitch=rotation(float((bits&255)-128)*.01);
      mat2 roll=rotation(float(((bits>>8)&511)-256)/80.);
      p.yz=pitch*p.yz; n.yz=pitch*n.yz;
      p.xy=roll*p.xy; n.xy=roll*n.xy;
    }
    mat2 yaw=rotation(-place.w);
    p.xz=yaw*p.xz; n.xz=yaw*n.xz;
    p+=place.xyz;
    if(mat==3 || mat==8) p.x+=.008*pos.y*pos.y*sin(eye.w*1.5+p.z*.31);
    if(realm==0 && mat==28){${WINTER ? '\n      glow=seed;' : ''}
      float breeze=sin(eye.w*1.68+dot(p.xz,vec2(1.11,.52))+.48*sin(eye.w*2.8+p.y));
      p.xz+=vec2(.034,.016)*breeze*(1.-fract(data.y*4.));
    }
  }
  albedo=c; world=p; norm=normalize(n);
  gl_Position=vp*vec4(p,1.);
  gl_Position.z=2.*gl_Position.z-gl_Position.w; // 역 Z [0,1] → [-1,1]
}`;

const hashGL = `
float starHash(vec2 p){
  vec2 q=fract(p*vec2(123.34,456.21));
  q+=dot(q,q+45.32);
  return fract(q.x*q.y);
}
`;
// 천국의 구름과 물결 무늬(sky-noise.js). 픽셀 크기로 축소본을 직접 골라 분기 안에서도 안전하게 읽는다.
const noiseGL = `
uniform highp sampler2D cloudTex, rippleTex;
vec4 cloudAt(vec2 p, float size){ return textureLod(cloudTex,p,log2(max(size*256.,1.))); }
vec4 rippleAt(vec2 p, float size){ return textureLod(rippleTex,p,log2(max(size*256.,1.))); }
`;

const fragment = common + hashGL + noiseGL + `
in vec3 world, norm, albedo;
in vec2 local;
flat in int mat;
${WINTER ? 'uniform float ignition;\n' : ''}flat in float glow;
uniform vec3 player;
uniform bool preview;
uniform highp sampler2D blossoms, stoneTex;
vec4 aggregate(vec2 p, float pixel, float scale){
  return textureLod(stoneTex,p*scale,log2(max(1.,pixel*scale*64.)));
}
out vec4 color;
${lodgeGL}
${blockGL}
${exileGL}
// 길과 계단의 재는 밝고 거칠게, 안쪽을 향한 단면은 그늘지게 한다.
vec3 basaltFloor(vec2 p, vec3 n, float pixel){
  float r=length(p-vec2(0.,40.));
  float stepR=6.+4.*clamp(floor((r-4.)*.25),0.,8.);
  float offset=r-stepR;
  float coarse=vnoise(p*.54);
  vec2 q=mat2(.8,.6,-.6,.8)*p;
  float chips=vnoise(q*3.4+coarse)-.5;
  float fine=1.-smoothstep(.018,.095,pixel);
  vec4 pores=aggregate(p+vec2(.48,-.72)*world.y,pixel,.84);
  float grit=fine*clamp((pores.a-.808)*1.6+(pores.b-.95)*.8,-.5,.5);
  n=normalize(n+vec3(pores.r-.5,0.,pores.g-.5)*fine*1.35);
  float relief=.82+.43*coarse+.52*chips+.68*grit;
  float split=abs(chips+.19*grit+.16*(coarse-.5));
  relief*=1.-.41*fine*(1.-smoothstep(.006,.067,split));
  vec3 rock=albedo*relief*(.42+.58*n.y+.16*n.x);
  rock*=mix(1.,pores.b,fine*.82)*(1.+.25*n.z);
  if(r<40.){
    float cut=offset+.22*chips+.09*grit;
    float face=1.-smoothstep(.43,.94,abs(cut));
    float cap=1.-smoothstep(.0,.26,abs(cut-.79));
    rock*=1.+.28*cap-.62*face;
    // 단 아래 잔열만 끊어 비춘다. 멀어질 때 폭은 늘리고 광량은 줄인다.
    float seam=abs(cut+.18+.23*(coarse-.5));
    float width=.065+min(.35,.46*pixel);
    float hot=smoothstep(.39,.72,coarse+.42*chips+.36*grit);
    float core=(1.-smoothstep(.009,width,seam))*(.065/width);
    float bounce=1.-smoothstep(.02,.49,seam);
    rock+=hot*(vec3(1.75,.39,.042)*core+vec3(.29,.043,.007)*bounce*bounce);
    rock+=vec3(.034,.095,.17)*(1.-smoothstep(4.,8.,r));
  }
  rock+=vec3(.43,.125,.017)*local.y*relief;
  rock+=vec3(.35,.049,.008)*(1.-smoothstep(-14.,-5.,world.y));
  rock+=vec3(1.44,.23,.018)*local.x*(.52+coarse+.32*chips);
  return rock;
}
// 나뭇그늘과 길 가장자리에 모여 있는 꽃잎. 먼 곳의 미세한 결은 픽셀 크기로 걸러낸다.
vec3 gardenFloor(vec2 p, float pixel, float slope){
  float patchy=vnoise(p*.78);
  float fine=1.-smoothstep(.018,.085,pixel);
  float grain=fine>0. ? fine*(vnoise(p*12.)-.5) : 0.;
  float path=smoothstep(.08,.9,local.x+.34*(patchy-.5)+.16*grain);
  vec3 dirt=mix(vec3(.43,.22,.11),vec3(.88,.66,.38),patchy);
  vec3 base=mix(albedo,dirt,path*slope);
  float shade=local.y*(1.17-.54*patchy-.2*grain);
  base*=(.84+.31*patchy+.29*grain)*(1.-shade*vec3(.58,.51,.35));
  if(fine>0. && slope>0.){
    vec2 grid=p*5.4, cell=floor(grid);
    float chance=starHash(cell), edge=4.*path*(1.-path);
    float density=(.08+.14*path+.45*edge+.65*local.y)*smoothstep(.18,.64,patchy);
    if(chance<density){
      vec2 jitter=vec2(starHash(cell+7.3),starHash(cell+18.1))-.5;
      vec2 q=fract(grid)-.5-.48*jitter;
      q.y+=q.x*jitter.x*2.4;
      q*=vec2(5.,7.8);
      float petal=1.-smoothstep(.47,1.12,dot(q,q)-q.x*.23);
      base=mix(base,vec3(1.48,.72+.35*jitter.y,.86)*(1.-.36*shade),petal*fine*slope);
    }
  }
  return base;
}
// c = 둘레(0~1), 길이(m), 둘레 무늬 칸 수. 벚나무는 가로 껍질눈, 침엽수는 세로 골.
vec3 treeBark(vec3 c, float pixel, bool pine){
  float cells=max(3.,floor(c.z+.5)), x=abs(c.x-.5)*2.*cells;
  float detail=1.-smoothstep(.009,.056,pixel);
  float broad=vnoise(vec2(x,c.y*2.3));
  float groove=1.-smoothstep(.03,.3,abs(vnoise(vec2(x*1.5+1.5*broad,c.y*(pine?4.4:2.1)))-.5)*2.);
  if(pine) return mix(vec3(.21,.14,.105),vec3(.46,.30,.21),.5*broad+.5*vnoise(vec2(x*3.,c.y*13.)))*(1.-.62*groove*detail);
  float scar=smoothstep(.62,.8,vnoise(vec2(x*1.5+broad,c.y*46.)))*detail;
  return mix(vec3(.17,.105,.10),vec3(.37,.27,.25),broad)*(1.-.5*groove*smoothstep(4.,9.,cells))+vec3(.17,.12,.08)*scar;
}
// WebGPU의 goldStars와 같은 털 좌표와 점멸 주기.
vec3 goldStars(vec2 uv,float t){
  uv*=11.;
  vec2 cell=floor(uv), jitter=vec2(starHash(cell),starHash(cell+13.7));
  vec2 d=abs(fract(uv)-.5-(jitter-.5)*.42);
  float pulse=.5+.5*sin(t*(3.4+2.3*jitter.x)+starHash(cell+4.1)*6.283185);
  float star=1.-smoothstep(.04,.32,max(d.x,d.y)+5.*min(d.x,d.y));
  float halo=1.-smoothstep(.01,.23,length(d));
  return pulse*pulse*(vec3(8.,6.,3.1)*star+vec3(1.7,.8,.12)*halo*halo);
}
void main(){
  float pixel=length(fwidth(world));
  if(mat==13){
    vec2 uv=vec2(world.x+world.z,world.y)*3.;
    vec2 gap=abs(fract(uv.x+vec2(uv.y,-uv.y))-.5);
    if(min(gap.x,gap.y)>.09) discard;
  }
  vec3 n=normalize(norm), v=eye.xyz-world;
  float dist=length(v); v/=max(.001,dist);
  float up=.5+.5*n.y, diffuse=max(0.,dot(n,sun.xyz));
  vec3 light;
  if(realm>=3){
    light=vec3(1.);
  }else if(realm==0){${WINTER ? winterLight : `
    light=mix(vec3(.39,.28,.33),vec3(.65,.75,.95),up)+vec3(1.,.81,.51)*diffuse*sun.w*.29;`}
  }else if(realm==1){
    light=vec3(.38,.32,.50)+vec3(1.,.48,.24)*(diffuse+.95*(1.-up));
  }else{
    light=vec3(.19,.32,.5)*(.46+.65*up)+vec3(.33,.46,.56)*diffuse;
    // 운동장 여섯 투광등 중 가장 가까운 등까지의 거리.
    vec2 q=world.xz;
    q=abs(mat2(.87758,.47943,-.47943,.87758)*q);
    float proj=max(q.y,dot(q,vec2(.866025,.5)));
    light+=vec3(1.,.54,.21)*160./(116.+dot(q,q)+1156.-68.*proj);
  }
  // 0승 토끼의 털과 목도리는 무광. 눈의 반사는 그대로 둔다.
  bool coat=mat==47 || mat==46 || mat==6 || mat==10 || (mat>=14 && mat<=16);
  bool matte=coat && glow==0.;
  vec3 c=albedo*light;
  if((mat>=21 && mat<=27) || realm>=3){
    vec4 paint=lodgeSurface(mat,albedo,world,n,v,pixel);
    if(matte) paint.a=0.;
    if(realm==4) c=blockLight(mat,paint,world,n,v,player,eye.w);
    else if(mat==25) c=paint.rgb;
    else if(realm==3) c=lodgeLight(mat,paint,world,n,v,player,eye.w,matte);
    else c=paint.rgb*light;
  }
  float rim=1.-max(0.,dot(n,v));
  if(realm==2 && mat>=30 && mat<=35){
    c=exileLight(mat,albedo,world,n,player,eye.w,pixel);
  }else if(realm==0 && mat==28){
    // 투명 픽셀이 밉에서 꽃 가장자리를 어둡게 만들지 않도록 미리 곱한 알파를 복원한다.
    vec4 spray=texture(blossoms,albedo.xy);${WINTER ? winterLeaves : `
    if(spray.a<.36 || dist<.58) discard;
    vec3 petal=spray.rgb/spray.a;
    bool green=albedo.y>.75 || (albedo.y>.5 && albedo.x>.5);
    float deep=clamp(albedo.z,0.,1.1), l=dot(n,sun.xyz);
    float through=max(0.,dot(-v,sun.xyz)); through*=through; through*=through;
    float sunlit=(.95*clamp((l+.3)/1.3,0.,1.)+(.16+.7*through)*max(.25,.35-l))*(.42+.58*deep);
    vec3 sky=mix(vec3(.34,.27,.27),vec3(.55,.62,.82),.5+.5*n.y)*(.2+.8*deep*deep)+(green?vec3(.05,.08,.02):vec3(.24,.13,.17));
    c=petal*petal*(green?vec3(1.05,1.04,.95):vec3(1.))*(sky+vec3(1.55,1.18,.88)*sunlit);`}
  }else if(realm==0 && (mat==29 || mat==30)){
    c=treeBark(albedo,pixel,mat==30)*light;
  }else if(mat==-1){
    vec2 xz=world.xz;
    if(realm==0){${WINTER ? winterFloor : `
      c=gardenFloor(xz,pixel,smoothstep(.52,.8,n.y))*light;`}
    }else if(realm==1){
      c=basaltFloor(xz,n,pixel);
    }else{
      float grain=sin(xz.x*1.87+sin(xz.y*2.1))*cos(xz.y*1.63+xz.x);
      c*=1.+.07*grain+.09*sin(xz.x*.57+xz.y*.38);
      if(realm==2){
        vec2 joint=abs(fract(xz*.25)-.5);
        vec4 pores=aggregate(xz,pixel,1.25);
        float fine=1.-smoothstep(.014,.09,pixel);
        float seam=smoothstep(.48,.496,max(joint.x,joint.y));
        float puddle=smoothstep(.54,.69,vnoise(xz*.09+7.)+.06*seam);
        float exposed=fine*(1.-puddle);
        vec3 nf=normalize(n+vec3(pores.r-.5,0.,pores.g-.5)*exposed);
        float wetEdge=1.-max(0.,dot(nf,v));
        c*=mix(1.,pores.b,exposed*.78)*(1.+.29*nf.x-.16*nf.z-.32*seam-.21*puddle);
        c+=vec3(.10,.18,.22)*wetEdge*wetEdge*(.6+.4*grain+.85*puddle+.52*(1.-pores.a));
      }
    }
    if(!preview){
      vec3 delta=world-player; delta.y*=.45;
      c*=.45+.55*smoothstep(.01,.64,dot(delta,delta));
    }
  }else if(mat==5) c=albedo*(2.9+.35*sin(eye.w*2.+world.x));
  else if(mat==12){
    vec2 q=local-vec2(0.,3.2);
    float wave=.5+.5*sin(10.*length(q)-3.*eye.w+sin(q.x*3.+eye.w)*cos(q.y*4.));
    c=mix(realm==0 ? vec3(.84,.028,.01) : vec3(.09,.42,1.),vec3(2.,1.2,.35),wave*wave);
  }else if(mat==17){
    bool lamb=local.x>1.5;
    vec2 uv=local-vec2(lamb ? 3. : 0.,0.);
    float pupil=length(uv*(lamb ? vec2(1.29,1.87) : vec2(1.46)));
    float radius=length(uv), fade=smoothstep(.004,.016,pixel);
    float spokes=fade<1. ? (vnoise(uv*(19./max(.24,radius)))-.5)*(1.-fade) : 0.;
    vec3 amber=vec3(.139,.054,.019)*(.89+.54*spokes-.65*uv.y);
    c=mix(vec3(.004,.002,.001),amber,smoothstep(.82,1.01,pupil)*(1.-smoothstep(.8,.99,radius)));
    c+=vec3(.046,.067,.099)*smoothstep(.18,.96,reflect(-v,n).y);
    float glint=max(0.,dot(n,normalize(v+vec3(-.29,.54,.09))));
    c+=vec3(1.,.96,.89)*mix(1.36,.65,fade)*pow(glint,mix(132.,60.,fade));
    c+=vec3(.54,.64,.75)*(1.-fade)*pow(max(0.,dot(n,normalize(v+vec3(.23,.34,.06)))),420.);
  }else if(coat || mat==18 || mat==19){
    if(realm<3){
      c=albedo*(.5+.42*up+.31*diffuse);
      if(!matte) c+=vec3(.055,.05,.045)*rim*rim*rim;
    }
    if(coat && mat!=10 && dist<9. && pixel<.045){
      float visible=(1.-smoothstep(3.,9.,dist))*(1.-smoothstep(.018,.045,pixel));
      float fine=(1.-smoothstep(1.8,5.,dist))*(1.-smoothstep(.004,.014,pixel));
      if(mat==46){
        float twist=vnoise(local*21.)-.5;
        float fold=vnoise(local*31.+twist*1.45)-.5;
        float locks=.4*fold+.34*(.36-abs(fold)*2.);
        if(fine>0.) locks+=.34*fine*(vnoise(local*63.+2.4*twist+vec2(fold,-fold)*2.6)-.5);
        c*=1.+visible*locks;
      }else{
        float tuft=vnoise(local*vec2(46.,14.))-.5;
        float grain=.21*tuft;
        if(fine>0.) grain+=.26*fine*(vnoise(local*vec2(154.,29.)+vec2(tuft*1.25,0.))-.5);
        c*=1.+visible*grain;
      }
    }
    if(mat==46) c+=vec3(.067,.02,.01)*rim*rim*rim;
    if(mat==15 || mat==47){
      float membrane=mat==15 ? smoothstep(.055,.23,local.y)*(1.-smoothstep(.058,.087,abs(local.x)))
                             : 1.-smoothstep(.37,.54,albedo.g/max(.01,albedo.r));
      float through=max(0.,-dot(n,sun.xyz))*(.42+.58*max(0.,-dot(v,sun.xyz)));
      c+=vec3(.27,.054,.025)*through*membrane;
    }
    if(mat==18 && albedo.r>.32) c+=vec3(.18,.092,.073)*pow(max(0.,dot(n,normalize(v+vec3(-.27,.45,.23)))),52.);
    if(coat && mat!=10 && glow>0.){
      c+=vec3(1.,.64,.22)*glow*(.10+.96*rim*rim*rim);
      if(glow>.95) c+=vec3(1.,.55,.12)*(.16+1.1*rim*rim*rim)+goldStars(local,eye.w);
    }
  }else if(realm==1 && mat==7 && (abs(world.x-44.)<1.55 && world.z>-31. && world.z<-2.5 || length(world-vec3(62.,9.,-56.))<5.)){
    // 사슬과 쇠 테: 위는 산화된 철, 아래는 용암의 좁은 반사광.
    float oxide=vnoise((world.xz+world.y*vec2(.83,-.49))*7.);
    float glint=smoothstep(.65,.99,reflect(-v,n).y);
    c=vec3(.042,.049,.065)*(.64+oxide+.61*n.y)+vec3(.13,.16,.2)*glint;
    c+=vec3(.71,.15,.019)*smoothstep(.33,.98,-n.y)*(.58+.53*oxide);
  }else if(realm==1 && mat==11 && length(world-vec3(62.,9.,-56.))<4.7){
    float edge=smoothstep(3.34,4.58,length(local));
    float sky=.55+.45*vnoise(local*vec2(.6,2.8)+reflect(-v,n).xy);
    float smoke=vnoise(local*.62+sky+.9*reflect(-v,n).xy-vec2(0.,.04)*eye.w);
    c=vec3(.012,.01,.029)+vec3(.06,.039,.136)*smoke+vec3(.76,.129,.035)*sky*edge*edge*(.54+.46*rim);
  }else if(mat==7 || mat==11){
    c+=vec3(.44)*pow(max(0.,dot(reflect(-sun.xyz,n),v)),24.);
    if(mat==11 && realm==2) c+=vec3(.095,.23,.22);
  }else if(mat==20){
    float wave=sin(world.x*2.+eye.w)*sin(world.z*3.2-eye.w);
    c=mix(vec3(.032,.44,.54),vec3(.65,.93,1.),clamp(rim*rim+.09*wave,0.,1.));
    if(realm==0){${WINTER ? winterIce : `
      // 물결 두 겹의 기울기로 하늘을 비추고, 연못 가운데로 갈수록 깊은 물빛이 된다.
      vec2 p=world.xz;
      vec4 a=rippleAt(p*.137+vec2(.021,.013)*eye.w,pixel*.137);
      vec4 b=rippleAt(p.yx*.41+vec2(-.047,.031)*eye.w,pixel*.41);
      vec2 slope=(a.xy-.502)*.17+(b.yx-.502)*.11;
      vec3 surface=normalize(vec3(-slope.x,1.,-slope.y));
      vec3 mirrored=reflect(-v,surface);
      float h=max(mirrored.y,.02);
      float deep=1.-smoothstep(.35,1.,length((p-vec2(${POND.x}.,${POND.z}.))/vec2(${POND.rx}.,${POND.rz}.)));
      vec3 sky=mix(vec3(1.,.80,.68),vec3(.25,.50,.85),1.-exp(-h*5.));
      vec2 q=(p*.004+mirrored.xz/(.13+h)*.155)+vec2(.0011,.0004)*eye.w;
      float cloud=cloudAt(q,.01).r*.7+cloudAt(q,.03).b*.36;
      sky=mix(sky,vec3(.98,.90,.88),smoothstep(.56,.76,cloud)*.8);
      float facing=max(0.,dot(surface,v));
      float fresnel=.10+.90*pow(1.-facing,4.);
      vec3 body=mix(vec3(.34,.56,.50),vec3(.045,.27,.33),deep);
      float net=1.-smoothstep(0.,.16,abs(a.z-b.z));
      body+=vec3(.20,.22,.15)*net*net*(1.-deep)*(1.-smoothstep(.05,.3,pixel));
      c=mix(body,sky,fresnel);
      float gleam=max(0.,dot(mirrored,sun.xyz));
      c+=vec3(1.,.83,.56)*(.35*pow(gleam,60.)+3.*pow(gleam,mix(900.,160.,smoothstep(.01,.3,pixel))));`}
    }
  }${WINTER ? winterObjects : ''}
  c=max(c,vec3(0.));
  if(mat==25) c=sqrt(c/(.49+c));
  else c=sqrt(c/(.82+.52*c));
  if(realm>=3){ color=vec4(c,1.); return; }
  float fog=preview ? .09 : .86*smoothstep(7.,realm==0 ? 185. : 143.,dist);
  color=vec4(mix(c,horizon(),fog),1.);
}`;

const skyVertex = common + `
uniform mat4 view;
uniform vec2 span;
out vec3 ray;
void main(){
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;
  ray=vec3(p*span,-1.)*mat3(view);
  gl_Position=vec4(p,-1.,1.);
}`;
const skyFragment = common + hashGL + noiseGL + `
in vec3 ray;
uniform vec2 span;
uniform vec4 opening;
uniform float sea;
out vec4 color;
float cloudNoise(vec2 p){
  vec2 i=floor(p), u=fract(p);
  u=u*u*(3.-2.*u);
  return mix(mix(starHash(i),starHash(i+vec2(1,0)),u.x),
             mix(starHash(i+vec2(0,1)),starHash(i+1.),u.x),u.y);
}
float clouds(vec2 p){
  float mass=cloudNoise(p);
  return .66*mass+.34*cloudNoise(p*2.83+mass);
}
// 식은 판 사이로 흐르는 용암. 두 스케일의 등치선을 비틀고 먼 잔금은 지운다.
vec3 lavaSea(vec2 p, float depth, out float mass){
  vec2 drift=eye.w*vec2(.17,.063);
  vec2 q=p-drift;
  mass=cloudNoise(q*.108);
  float detail=1.-smoothstep(50.,175.,depth);
  float rubble=detail>0. ? cloudNoise(q*.71+mass+drift*.074)-.5 : 0.;
  vec2 warped=q*vec2(.14,.209)+vec2(.84,-.67)*mass+.22*rubble;
  float slab=cloudNoise(warped)-.5;
  float crack=abs(slab+.089*rubble);
  float vein=abs(mass-.48+.11*slab+.07*rubble);
  crack=min(crack,vein*1.92+.039*(1.-detail));
  float heat=.7+.3*mass+.34*rubble;
  float blur=.055*smoothstep(38.,176.,depth);
  float molten=1.-smoothstep(.008,.054+blur,crack);
  float halo=1.-smoothstep(.02,.18,crack);
  vec3 crust=vec3(.126,.066,.092)*(.86+.57*mass+.6*rubble);
  vec3 fire=vec3(.81,.132,.013)*halo*halo+vec3(.67,.55,.08)*molten;
  fire+=vec3(.12,.32,.33)*molten*molten*mass;
  return crust+fire*heat*(1.-7.*blur);
}
vec3 calderaSky(vec3 d){
  float wide=smoothstep(.45,1.1,span.x/span.y);
  vec3 moon=normalize(vec3(mix(-.096,-.29,wide),.215,-1.));
  vec3 delta=d-moon;
  float r=length(delta)/.112;
  float h=max(0.,d.y);
  vec3 sky=mix(vec3(.934,.327,.147),vec3(.109,.067,.16),smoothstep(.0,.39,h));
  sky+=vec3(.325,.092,.031)/(1.+2.8*abs(r-1.));
  if(r<1.03){
    vec2 uv=delta.xy/.112;
    float maria=clouds(uv*3.2+4.);
    float dust=cloudNoise(uv*19.+maria);
    float shade=.64*maria+.36*dust+.24*uv.y;
    vec3 disk=mix(vec3(.88,.112,.041),vec3(1.18,.65,.24),clamp(shade,0.,1.));
    disk+=vec3(.16,.138,.066)*smoothstep(.87,1.,r);
    sky=mix(sky,disk,1.-smoothstep(.987,1.012,r));
  }
  // 3차원 시선 방향을 써서 방위각 이음새 없이 연기와 능선을 겹친다.
  vec2 uv=d.xz*(3.8/(.32+h))+vec2(.014*eye.w,0.);
  float smoke=clouds(uv);
  float billow=cloudNoise(uv*4.1+smoke+eye.w*.007);
  float density=smoothstep(.34,.79,.76*smoke+.24*billow);
  sky=mix(sky,mix(vec3(.47,.144,.127),vec3(.084,.051,.099),smoothstep(0.,.37,h)),density*(.32+.46*smoothstep(.77,1.44,r)));
  if(h<.3 && d.y>0.){
    vec2 az=normalize(d.xz);
    float crag=cloudNoise(az*71.)-.5;
    float cone=max(0.,.195-.51*length(az-vec2(.48,-.877)));
    float farPeak=.044+.105*cloudNoise(az*7.2)+.038*crag+min(.124,cone);
    float nearPeak=.013+.079*cloudNoise(az*13.8)+.026*crag;
    sky=mix(sky,vec3(.485,.17,.173)+.067*smoke,1.-smoothstep(farPeak-.004,farPeak+.004,h));
    sky=mix(sky,vec3(.213,.091,.137)+.06*crag,1.-smoothstep(nearPeak-.002,nearPeak+.002,h));
    sky=mix(horizon(),sky,smoothstep(0.,.071,h));
  }
  return d.y>0. ? sky : horizon();
}
// 멀리 솟은 뭉게구름: x = 덮는 정도, y = 볕
vec2 tower(float az, float h, float tiles, float seed, float top, float pixel){
  float drift=seed+eye.w*.00022*tiles;
  float peak=top*(.12+1.75*smoothstep(.34,.84,cloudAt(vec2(az*tiles+drift,seed),.03).b));
  if(h>peak+top*.5) return vec2(0.);
  vec2 uv=vec2(az*tiles+drift,seed-h*tiles*.1592);
  float size=pixel*tiles*.1592;
  vec4 a=cloudAt(uv,size);
  float edge=peak-h+((a.r-.5)*.55+(a.g-.5)*.62)*top*.9;
  float cover=smoothstep(0.,top*.12,edge);
  if(cover<=0.) return vec2(0.);
  float turn=fract(atan(sun.z,sun.x)/6.2831853-az+.5)-.5;
  vec4 b=cloudAt(uv+normalize(vec2(turn*6.2831853,h-sun.y)+1e-4)*.022,size);
  float light=.5+(a.r-b.r)*1.2+(a.g-b.g)*1.0+(h/max(peak,.01)-.5)*.32;
  return vec2(cover,smoothstep(0.,1.,light));
}
vec3 heavenSky(vec3 d, float pixel){${WINTER ? winterSky : `
  float h=max(d.y,0.), s=max(0.,dot(d,sun.xyz));
  vec3 c=mix(horizon(),vec3(.47,.69,.97),1.-exp(-h*8.));
  c=mix(c,vec3(.13,.38,.84),smoothstep(.04,.8,h));
  vec2 wind=vec2(.0011,.0004)*eye.w;
  if(h>.03){
    vec2 p=d.xz/(.13+h);
    float size=pixel/((.13+h)*sqrt(.13+h));
    vec2 q=vec2(dot(p,vec2(.8,.6))*.07,dot(p,vec2(-.6,.8))*.21)+wind*.45;
    vec4 veil=cloudAt(q,size*.16);
    float cirrus=smoothstep(.54,.90,veil.b*.72+veil.a*.38)*smoothstep(.05,.28,h);
    c=mix(c,vec3(.98,.95,.97),cirrus*.45);
    q=p*.155+wind;
    vec4 a=cloudAt(q,size*.155);
    float body=a.r*.70+a.b*.36+(a.g-.5)*.18;
    float cover=smoothstep(.665,.80,body)*smoothstep(.07,.30,h);
    if(cover>0.){
      vec4 b=cloudAt(q+normalize(sun.xz)*.022,size*.155);
      float lit=clamp(.66+(a.r-b.r)*2.4+(a.b-b.b)*1.2+(a.g-.5)*.4-.42*smoothstep(.60,.95,body),0.,1.);
      c=mix(c,mix(vec3(.60,.61,.80),vec3(1.,.95,.90),lit)+vec3(.25,.18,.08)*pow(s,6.),cover*.94);
    }
  }
  if(h<.5){
    float az=atan(d.z,d.x)/6.2831853;
    vec2 t=tower(az,h,4.,.21,.16,pixel);
    c=mix(c,mix(mix(vec3(.63,.62,.80),vec3(1.,.93,.86),t.y),horizon(),.34),t.x);
    t=tower(az,h,7.,.63,.075,pixel);
    c=mix(c,mix(mix(vec3(.66,.63,.80),vec3(1.,.91,.83),t.y),horizon(),.18),t.x);
  }
  return mix(horizon(),c,smoothstep(0.,.05,h));`}
}
// 구름바다: 해 쪽으로 옮겨 읽은 높이와 견줘 둔덕마다 볕과 골 그늘을 만든다.
vec3 heavenSea(vec2 p, float depth, float down, float pixel, out float wave){
  vec2 q=p*.0105+eye.w*vec2(.0016,.0008);
  float size=pixel*depth*.0105/sqrt(max(down,.02));
  vec4 a=cloudAt(q,size), b=cloudAt(q+normalize(sun.xz)*.026,size), f=cloudAt(q*3.7+.2,size*3.7);
  wave=a.r*.62+a.b*.22+f.g*.16;
  float light=smoothstep(0.,1.,.48+(a.r-b.r)*1.5+(a.g-b.g)*.55+(wave-.5)*.9+(f.g-.5)*.22);
  vec3 c=mix(vec3(.58,.58,.80),vec3(1.05,.95,.88),light);
  ${WINTER ? 'return mix(vec3(.57,.76,.96),vec3(1.,.99,.95),light);' : 'return mix(c,vec3(.47,.50,.76),smoothstep(.42,.16,wave)*.6);'}
}
void main(){
  vec3 d=normalize(ray);
  float pixel=max(length(dFdx(d)),length(dFdy(d)));
  if(realm>=3){
    color=vec4(.12,.19,.29,1.);
    if(opening.z>0. && d.y<0.){
      vec2 p=eye.xz+d.xz*((sea-eye.y)/d.y)-opening.xy;
      if(all(lessThanEqual(abs(p),opening.zw))){
        vec2 q=abs(p)/opening.zw;
        float rim=smoothstep(.92,1.,max(q.x,q.y));
        vec2 ceiling=p+opening.xy-d.xz*(9.79/d.y);
        vec2 cell=abs(fract(ceiling/vec2(12.,10.)+vec2(.5,0.))-.5);
        float panel=(1.-smoothstep(.34,.39,max(cell.x,cell.y)))*smoothstep(.0,.015,cell.x);
        float sheen=max(0.,1.+d.y);
        color=vec4(mix(vec3(.24,.47,.53),vec3(.77,.92,.91),panel*.7),.13+.11*panel+.16*rim+.52*smoothstep(.10,.66,1.0+d.y)*sheen);
      }
    }
    return;
  }
  vec3 zenith=realm==0 ? vec3(.18,.55,.98) : realm==1 ? vec3(.14,.034,.17) : vec3(.022,.055,.14);
  vec3 c=mix(horizon(),zenith,sqrt(max(0.,d.y)));
  float a=1.;
  if(d.y<-.002 && eye.y>sea){
    vec2 p=eye.xz+d.xz*((sea-eye.y)/d.y);
    float wave;
    vec3 water;
    if(realm==0){
      water=heavenSea(p,(sea-eye.y)/d.y,-d.y,pixel,wave);
    }else if(realm==1){
      water=lavaSea(p,(sea-eye.y)/d.y,wave);
    }else{
      vec2 t=p*.21+eye.w*vec2(.061,.029);
      wave=.5+.27*sin(t.x+sin(t.y))+.23*sin(t.y*1.8+cos(t.x*1.4));
      water=mix(vec3(.03,.12,.2),vec3(.11,.32,.4),wave);
    }
    c=mix(c,water,smoothstep(.002,.16,-d.y));
    if(opening.z>0.){
      float r=length((p-opening.xy)/opening.zw)+.13*(wave-.5);
      a=smoothstep(.69,1.07,r);
      c=mix(realm==0 ? vec3(1.,.88,1.) : vec3(1.,.76,.2),c,smoothstep(.9,1.07,r));
    }
  }else if(realm==1){
    c=calderaSky(d);
  }else{
    if(realm==0){
      c=heavenSky(d,pixel);
    }
    float s=max(0.,dot(d,sun.xyz));${WINTER ? ' if(realm!=0)' : ''}
    c+=(realm==0 ? vec3(1.,.79,.44) : vec3(.57,.77,1.))
      *(.38*pow(s,16.)+.49*pow(s,220.)+smoothstep(.9986,.9991,s));
  }
  color=vec4(c,a);
}`;

function program(gl, vs, fs, uniforms) {
  const id = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source); gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(id, shader); gl.deleteShader(shader);
  }
  gl.linkProgram(id);
  if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(id));
  const p = { id };
  for (const name of ('eye sun realm ' + uniforms).split(' ')) p[name] = gl.getUniformLocation(id, name);
  return p;
}

// 원래 격자·대각선을 유지하고, 구름 아래 생략된 칸의 미사용 정점은 업로드하지 않는다.
function terrain(W, contact, lanterns) {
  const { n, res, half } = W.HF, h = W.HGRID;
  const ids = new Int32Array(n*n).fill(-1);
  const shade = contact ? new Uint8Array(n*n) : null;
  const v = new Float32Array(n*n*10), i = new Uint32Array((n-1)*(n-1)*6);
  let nv = 0, ni = 0;
  function index(k) {
    if (ids[k] !== -1) return ids[k];
    const col = k%n, row = Math.floor(k/n), x = col*res-half, z = row*res-half;
    const dx = h[col ? k-1 : k] - h[col<n-1 ? k+1 : k];
    const dz = h[row ? k-n : k] - h[row<n-1 ? k+n : k];
    v.set([x,h[k],z,dx,2*res,dz], nv*10);
    if (Math.abs(x)<165 && Math.abs(z)<165) v.set(W.surfaceMask(x,z), nv*10+6);
    if (shade) shade[nv]=contact[k];
    if (lanterns) v[nv*10+9]=lanterns[k]; // 계단은 셰이더에서 반지름으로 판별
    return ids[k] = nv++;
  }
  for (let z=0; z<n-1; z++) for (let x=0; x<n-1; x++) {
    const k = z*n+x;
    if (Math.max(h[k],h[k+1],h[k+n],h[k+n+1]) < W.CLOUD_Y-3) continue;
    const a=index(k), b=index(k+1), c=index(k+n), d=index(k+n+1);
    i[ni++]=a; i[ni++]=c; i[ni++]=b; i[ni++]=b; i[ni++]=c; i[ni++]=d;
  }
  return { v:v.subarray(0,nv*10), i:i.subarray(0,ni), shade:shade?.subarray(0,nv) };
}

const omitted = new Set(['wire','cage','bars','cctv','drum','pallet','chain','rack','drain']);

export function createGL(canvas) {
  const gl = webgl(canvas, { alpha:false, antialias:false, depth:true });
  if (!gl) throw new Error('WebGL2 unavailable');
  const R = { gl, realms:{}, dyn:[], stats:{ gpu:0, gpuN:0, tris:0, below:0, gpuHist:new Float32Array(600) } };
  const scene = program(gl, vertex, fragment, 'vp ground player preview blossoms cloudTex rippleTex stoneTex');
  if (WINTER) scene.ignition=gl.getUniformLocation(scene.id,'ignition');
  const sky = program(gl, skyVertex, skyFragment, 'view span opening sea cloudTex');
  const proj = new Float32Array(16), view = new Float32Array(16), lowerVP = new Float32Array(16);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.GEQUAL); gl.clearDepth(0);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  // 양면 카드와 기존 메시 모두 뒷면을 그린다. 천국에 처음 들어갈 때만 아틀라스를 만든다.
  gl.disable(gl.CULL_FACE);
  const atlas=gl.createTexture();
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,atlas);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.useProgram(scene.id); gl.uniform1i(scene.blossoms,0);
  gl.uniform1i(scene.cloudTex,1); gl.uniform1i(scene.rippleTex,2);
  gl.uniform1i(scene.stoneTex,3);
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,64,64,0,gl.RGBA,gl.UNSIGNED_BYTE,stonePixels());
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.useProgram(sky.id); gl.uniform1i(sky.cloudTex,1);
  const patterns=[1,2].map(unit => {
    const t=gl.createTexture();
    gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    return unit;
  });
  gl.activeTexture(gl.TEXTURE0);
  // 구름과 물결 무늬도 천국에 처음 들어갈 때 한 번만 굽는다. 물결 기울기는 0.5를 중심으로 6분의 1로 담는다.
  function uploadPatterns() {
    if (!patterns.length) return;
    for (const unit of patterns) {
      if (WINTER && unit===2) continue; // 얼음에는 물결·굴절 무늬가 필요 없다.
      const noise=unit===1 ? cloudNoise(256) : rippleField(256);
      if (unit===2) for (let k=0; k<noise.px.length; k+=4) { noise.px[k]=noise.px[k]/6+.5; noise.px[k+1]=noise.px[k+1]/6+.5; }
      gl.activeTexture(gl.TEXTURE0+unit);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,noise.n,noise.n,0,gl.RGBA,gl.UNSIGNED_BYTE,bytes(noise));
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    gl.activeTexture(gl.TEXTURE0); patterns.length=0;
  }
  function uploadBlossoms() {
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,blossomAtlas(1024));
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  function upload(mesh, capacity=0) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const small = mesh.v.length/10 < 65536;
    const type = small ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, small ? new Uint16Array(mesh.i) : new Uint32Array(mesh.i), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, mesh.v instanceof Float32Array ? mesh.v : new Float32Array(mesh.v), gl.STATIC_DRAW);
    for (let a=0; a<3; a++) {
      gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a,a===2 ? 4 : 3,gl.FLOAT,false,40,a*12);
    }
    const part = { vao, type, n:mesh.i.length };
    if (mesh.shade) {
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER,mesh.shade,gl.STATIC_DRAW);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3,1,gl.UNSIGNED_BYTE,true,0,0);
    }
    if (capacity) {
      part.arr = new Float32Array(capacity*8); part.count = 0;
      part.instances = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, part.instances);
      gl.bufferData(gl.ARRAY_BUFFER, part.arr.byteLength, gl.DYNAMIC_DRAW);
      for (let a=3; a<=4; a++) {
        gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a,4,gl.FLOAT,false,32,(a-3)*16);
        gl.vertexAttribDivisor(a,1);
      }
    }
    gl.bindVertexArray(null);
    return part;
  }

  R.createRealm = (W, protos, S) => {
    const heaven=S.name==='heaven';
    const contact=heaven && contactField(protos,W.HF);
    const winter=WINTER && heaven;
    const lanterns=winter ? winterField(W) : S.name==='hell' && lanternField(protos,W.HF);
    if (heaven) {
      uploadBlossoms(); uploadPatterns();
      protos=flora(protos,true);
    }
    const K = { name:S.name, W, id:{heaven:0,hell:1,exile:2,lodge:3,block:4}[S.name], terrain:W.INDOORS ? null : upload(terrain(W,contact,lanterns)), protos:[] };
    if (winter) {
      K.points=winterPoints(gl,program,W);
      K.heads=[]; K.viewer={x:0,z:0};
    }
    for (const {name,mesh,inst,lod} of protos) {
      // 큰 트리도 근거리에는 묶음 가지, 원거리에는 윤곽만 쓴다.
      if (!inst.length || (winter && name==='bigFir' && lod===0)) continue;
      const decoration=winter && name==='firDecor' ? starFirst(mesh) : null;
      const p = upload(decoration || mesh,inst.length/8);
      if (decoration) p.starCount=decoration.starCount;
      let r2=0;
      const v=mesh.v;
      for (let j=0; j<v.length; j+=10) r2=Math.max(r2,v[j]**2+v[j+1]**2+v[j+2]**2);
      p.name=name; p.src=inst; p.radius=Math.sqrt(r2);
      if (heaven) p.lod=lod;
      if (winter && name.startsWith('snowHead')) K.heads.push(p);
      K.protos.push(p);
    }
    if (W.POND) {
      const {x,z,rx,rz}=W.POND, v=[], i=[];
      for (let j=0; j<48; j++) {
        const angle=j*Math.PI/24;
        v.push(1.14*rx*Math.cos(angle),0,1.14*rz*Math.sin(angle),0,1,0,0,0,0,20);
        if (j>1) i.push(0,j,j-1);
      }
      const p=upload({v,i},1); p.name='water'; p.radius=1.14*Math.max(rx,rz);
      p.src=new Float32Array([x,W.WATER_Y,z,0,1,1,1,0]); K.protos.push(p);
    }
    return K;
  };
  R.addDynamic = (mesh, maxInst) => {
    const d=upload(mesh,maxInst); R.dyn.push(d); return d;
  };

  function drawPart(p,n=p.n) {
    if (!p.count) return 0;
    gl.bindVertexArray(p.vao); gl.bindBuffer(gl.ARRAY_BUFFER,p.instances);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,p.arr,0,p.count*8);
    gl.drawElementsInstanced(gl.TRIANGLES,n,p.type,0,p.count);
    return n*p.count;
  }

  function render(K, m, x,y,z, sun,player,time, preview, opening) {
    function bind(p) {
      gl.useProgram(p.id); gl.uniform4f(p.eye,x,y,z,time); gl.uniform4fv(p.sun,sun); gl.uniform1i(p.realm,K.id);
    }
    bind(scene);
    if (K.points) {
      gl.uniform1f(scene.ignition,R.winterLight ?? 1);
      K.viewer.x=player[0]; K.viewer.z=player[2];
      turnHeads(K.heads,K.viewer,Math.min(.05,Math.max(0,time-(K.lastTime ?? time))));
      K.lastTime=time;
    }
    gl.uniformMatrix4fv(scene.vp,false,m); gl.uniform1i(scene.preview,preview);
    gl.uniform3f(scene.player,player[0],player[1],player[2]);
    const t=K.terrain;
    let indices=0;
    if (t) {
      gl.uniform1i(scene.ground,1);
      gl.bindVertexArray(t.vao); gl.drawElements(gl.TRIANGLES,t.n,t.type,0);
      indices=t.n;
    }
    gl.uniform1i(scene.ground,0);
    const sx=Math.hypot(1,proj[0]), sy=Math.hypot(1,proj[5]);
    for (const p of K.protos) {
      if (preview && omitted.has(p.name)) continue;
      const s=p.src;
      let j=0;
      for (let k=0; k<s.length; k+=8) {
        const dx=s[k]-x, dy=s[k+1]-y, dz=s[k+2]-z;
        if (p.lod!==undefined) {
          const d2=dx*dx+dy*dy+dz*dz;
          const lod=K.points && p.name==='bigFir' ? (d2<55*55 ? 1 : 2) : cherryLod(d2,.55);
          if (p.lod!==lod) continue;
        }
        const r=p.radius*Math.max(s[k+4],s[k+5],s[k+6]);
        const depth=-(dx*view[2]+dy*view[6]+dz*view[10]);
        if (depth < -r || (!preview && depth>45+r*70*(R.quality ?? .55)) ||
          Math.abs(dx*view[0]+dz*view[8])*proj[0]>depth+r*sx ||
          Math.abs(dx*view[1]+dy*view[5]+dz*view[9])*proj[5]>depth+r*sy) continue;
        for (let a=0; a<8; a++) p.arr[j++]=s[k+a];
      }
      p.count=j/8;
      // 멀리서는 구슬·리본을 생략하되 별과 전구는 유지한다.
      const farDecor=p.starCount && x*x+z*z>55*55;
      indices+=drawPart(p,farDecor ? p.starCount : p.n);
    }
    if (!preview) for (const d of R.dyn) indices+=drawPart(d);
    gl.bindVertexArray(null);
    bind(sky);
    gl.uniformMatrix4fv(sky.view,false,view); gl.uniform2f(sky.span,1/proj[0],1/proj[5]);
    gl.uniform1f(sky.sea,opening?.plane ?? K.W.CLOUD_Y);
    if (opening) {
      gl.uniform4f(sky.opening,opening.x,opening.z,opening.rx,opening.rz); gl.enable(gl.BLEND);
    } else gl.uniform4f(sky.opening,0,0,0,0);
    gl.drawArrays(gl.TRIANGLES,0,3);
    if (opening) gl.disable(gl.BLEND);
    if (K.points && !preview) K.points(m,R.h*proj[5]*.5,R.winterLight ?? 1,x,y,z,time);
    return indices/3;
  }

  // 전망 틈의 화면 경계 밖에서는 아래 세계를 그리지 않는다.
  function scissor(v, m, sea) {
    let l=1, r=-1, b=1, t=-1, front=0, outside=15;
    for (let k=0; k<4; k++) {
      const x=v.x+((k&1)?1:-1)*v.rx*1.2, z=v.z+((k&2)?1:-1)*v.rz*1.2;
      const w=m[3]*x+m[7]*sea+m[11]*z+m[15];
      const X=m[0]*x+m[4]*sea+m[8]*z+m[12], Y=m[1]*x+m[5]*sea+m[9]*z+m[13];
      outside &= (X < -w ? 1:0) | (X > w ? 2:0) | (Y < -w ? 4:0) | (Y > w ? 8:0);
      if (w<=0) continue;
      front++;
      const u=X/w, a=Y/w;
      l=Math.min(l,u); r=Math.max(r,u); b=Math.min(b,a); t=Math.max(t,a);
    }
    if (!front || outside) return false;
    if (front<4) return true;
    if (r<=l || t<=b) return false;
    const x=Math.floor((l+1)*R.w/2), y=Math.floor((b+1)*R.h/2);
    gl.scissor(x,y,Math.ceil((r+1)*R.w/2)-x,Math.ceil((t+1)*R.h/2)-y);
    gl.enable(gl.SCISSOR_TEST);
    return true;
  }

  R.draw = (cam,sun,player,time,vp) => {
    const {x,y,z,tx,ty,tz}=cam, K=R.realm, v=vistas[K.name];
    perspectiveRZ(proj,cam.fov,R.w/R.h,.08);
    lookAt(view,x,y,z,tx,ty,tz); mul(vp,proj,view);
    gl.viewport(0,0,R.w,R.h); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    R.stats.below=0;
    const below=v && R.realms[v.below];
    const plane=v?.plane ?? K.W.CLOUD_Y;
    const visible=below && y>plane && scissor(v,vp,plane);
    if (visible) {
      const bx=(x-v.target[0])/v.scale, by=(y-v.target[1])/v.scale, bz=(z-v.target[2])/v.scale+v.centerZ;
      lookAt(view,bx,by,bz,bx+tx-x,by+ty-y,bz+tz-z); mul(lowerVP,proj,view);
      R.stats.below=render(below,lowerVP,bx,by,bz,sun,player,time,true,null);
      // 아래 색은 보존하고 깊이만 초기화. 위 하늘의 투명한 틈으로만 보인다.
      gl.disable(gl.SCISSOR_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
      lookAt(view,x,y,z,tx,ty,tz);
    }
    R.stats.tris=render(K,vp,x,y,z,sun,player,time,false,visible && v)+R.stats.below;
  };
  return R;
}
