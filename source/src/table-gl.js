import { rabbitPaintGL } from './rabbit.js';

// 정사영과 역투영에 동일한 카메라 값을 사용한다. dir은 높이각의 sin,cos.
const VS=`#version 300 es
layout(location=0) in vec3 vertex;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 paint;
uniform vec4 pose, view;
uniform vec2 dir;
uniform float yaw;
uniform int look;
${rabbitPaintGL}
uniform bool depthPass;
out vec3 P,N,local,light;
out vec4 tint;
void main(){
  mat2 rot=mat2(cos(yaw),-sin(yaw),sin(yaw),cos(yaw));
  P=local=vertex; P.xz=rot*P.xz; P=P*pose.w+pose.xyz;
  N=normal; N.xz=rot*N.xz; tint=paint;
  if(look>=0){
    int mat=int(paint.a+.5);
    tint=vec4(rabbitPaint(mat,paint.rgb,look),mat==17?9.:8.);
  }
  light=vec3((P.xz+P.y*vec2(.48,.39))/9.,-P.y*.2);
  gl_Position=depthPass ? vec4(light,1.) : vec4(P.x*view.x,(P.y*dir.y-P.z*dir.x)*view.y+view.z,-dot(P.yz,dir)*.026,1.);
}`;
const fragmentSource=surface=>`#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 P,N,local,light;
in vec4 tint;
uniform vec4 view;
uniform vec2 dir;
uniform bool depthPass;
uniform sampler2DShadow sun;
${surface?.uniforms??''}
out vec4 frag;
float hash(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.103,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z);}
float softShadow(vec3 n) {
  vec3 uv=light*.5+.5;
  float vis=0.;
  vec2 r=vec2(.00042,0.);
  uv.z-=(.0017+.0022*(1.-max(0.,n.y)));
  for(int i=0;i<12;i++) {
    vis+=texture(sun,uv+vec3(r*sqrt(float(i)+.1)*2.25,0));
    r=mat2(-.737,.676,-.676,-.737)*r;
  }
  return vis/12.;
}
float stroke(float d,float w){return 1.-smoothstep(w,w+.013,abs(d));}
vec3 felt(){
  vec2 p=P.xz;
  float r=length(p), v=max(abs(p.x),abs(p.y))-4.46;
  vec3 c=mix(vec3(.057,.088,.15),vec3(.106,.283,.304),1.-smoothstep(4.,11.,r));
  c+=vec3(.07,.039,.011)*max(0.,1.-length(p+vec2(6.,4.))*.145);
  // 천구 도안: 동심원 금실 자수와 별, 테이블 가장자리 쪽으로 흐려지는 벨벳
  float a=atan(p.y,p.x); vec2 q=fract(p*.77)-.5;
  float seed=hash(floor(p*.77));
  float star=max(0.,1.-length(q)*21.);
  if(seed>.82)star=max(0.,1.-sqrt(abs(q.x)*abs(q.y))*27.-length(q)*7.);
  float thread=stroke(r-6.98,.006)+stroke(r-7.14,.013)+stroke(r-8.79,.005);
  thread+=stroke(r-6.83,.043)*stroke(sin(60.*a),.043);
  thread+=stroke(r-7.14,.061)*stroke(sin(12.*a),.079);
  c+=vec3(.87,.69,.4)*(.235*thread+star*.84*seed);
  c+=.027*(hash(gl_FragCoord.xy)-.5);
  return c*(.38+.62*smoothstep(0.,.7,v));
}
void main(){
  if(depthPass){frag=vec4(1.);return;}
  int m=int(tint.a+.5);
  if(m==7){float d=length(local.xz);frag=vec4(.023,.012,.031,.64*(1.-smoothstep(.15,.665,d)));return;}
  if(m==6){frag=vec4(tint.rgb,1.);return;}
  vec3 n=normalize(N),v=vec3(0.,dir),l=normalize(vec3(-.48,1.,-.39));
  float vis=(m==5 && length(P.xz)>9.)?1.:softShadow(n);
  if(m==5){frag=vec4(felt()*(.58+.42*vis),1.);return;}
  vec3 c=tint.rgb;
  float noise=hash(gl_FragCoord.xy)-.5;
  ${surface?.shade??''}
  // 오목의 나뭇결과 먹선. 화면 한 픽셀보다 좁아져도 격자가 끊기지 않도록 한다.
  if(m==10){
    vec2 p=P.xz, q=abs(p);
    float g=p.y+.017*sin(3.*p.x+sin(5.*p.y))+.06*sin(1.3*p.x+2.*p.y);
    float grain=.023*sin(47.*g)+.014*sin(153.*g)+.024*sin(12.*g)+.035*noise;
    float edge=max(q.x,q.y);
    c=mix(vec3(1.,.831,.548),vec3(.878,.577,.288),clamp(.48+.075*p.y+.034*p.x,0.,1.));
    c+=grain-.078*smoothstep(4.,4.37,edge);
    vec2 grid=q/view.w, d=abs(grid-round(grid));
    float px=fwidth(grid.x), line=min(d.x,d.y);
    float ink=1.-smoothstep(.0,max(.034,px*1.35),line);
    ink*=1.-smoothstep(7.,7.+px,max(grid.x,grid.y));
    float dotDist=min(length(grid),length(grid-4.));
    ink=max(ink,1.-smoothstep(.083,.083+px,dotDist));
    // 네 모서리의 작은 초승달과 그 옆의 별
    vec2 r=q-4.169;
    float moon=(1.-smoothstep(.122,.14,length(r)))*smoothstep(.105,.125,length(r+.044));
    ink=max(ink,.83*moon+.9*(1.-smoothstep(.018,.034,length(r+.063))));
    c=mix(c,vec3(.235,.117,.074),ink);
    frag=vec4(c*(.61+.39*vis),1.);return;
  }
  if(m==3){vec2 p=abs(P.x)>abs(P.z)?P.zx:P.xz;
    float g= (p.y+P.y*.6)*315.+sin(p.x*3.)*1.5+sin(p.x*1.2+p.y*21.)*4.;
    c*=1.+.063*sin(g)+.091*sin(g*.53)+.087*sin(g*.18)+.095*noise;
  }
  if(m==4){
    vec2 f=abs(fract(P.xz)-.5);
    c*=.98+.048*hash(floor(P.xz))+.018*noise-.07*smoothstep(.48,.5,max(f.x,f.y));
    c*=1.-.045*smoothstep(2.,5.,length(P.xz));
  }
  float lambert=max(dot(n,l),0.), fres=pow(1.-max(0.,dot(v,n)),3.);
  if(m==8||m==9){
    vec3 fur=c*(.71+.21*n.y+.31*lambert)*(.69+.31*vis);
    if(m==9) fur+=vec3(.68)*pow(max(0.,dot(n,normalize(v+vec3(-.29,.54,.09)))),85.);
    else fur+=vec3(.055,.05,.045)*fres;
    frag=vec4(sqrt(fur/(.82+.52*fur)),1.);return;
  }
  vec3 C=c*(vec3(.39,.407,.482)+n.y*.154+(.12+.88*vis)*lambert*vec3(.607,.55,.451));
  if(m==4) C=c*(vec3(.63,.655,.72)+vec3(.405,.358,.278)*vis);
  if(m==11||m==12){
    float sparkle=pow(max(0.,dot(n,normalize(v+l))),m==11?93.:18.);
    C+=vec3(.96,.97,1.)*sparkle*vis*(m==11?.49:.18);
    C+=vec3(.54,.74,.98)*(.31*fres+.16*pow(max(0.,reflect(-v,n).y),4.));
  }
  if(m==1||m==2){
    vec3 R=reflect(-v,n);
    float gloss=pow(max(dot(n,normalize(l+v)),0.),58.);
    float rim=pow(max(dot(R,normalize(vec3(.85,.38,-.45))),0.),12.);
    float strip=pow(max(dot(R,normalize(vec3(-.81,.23,.44))),0.),9.);
    C+=vec3(1.,.94,.81)*(.58*gloss*vis+.31*strip)+vec3(.60,.81,1.)*(.48*rim+.28*fres);
    C+=vec3(.13,.155,.19)*smoothstep(.48,.98,R.y)*(1.-.68*c.r);
    if(m==2)C*=vec3(1.15,1.,.83);
  }else if(m==0) C+=.1*fres+vec3(.09,.06,.04)*max(0.,-n.x)+c*.105*(1.-lambert);
  frag=vec4(C,1.);
}`;

export function renderer(gl, surface=null) {
  const program=gl.createProgram(), resources=[];
  const fragment=fragmentSource(surface);
  for(const [kind,src] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader=gl.createShader(kind);
    gl.shaderSource(shader,src); gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader); gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const loc=name=>gl.getUniformLocation(program,name);
  const pose=loc('pose'), yaw=loc('yaw'), look=loc('look'), depth=loc('depthPass');
  const frame=gl.createFramebuffer(), shadow=gl.createTexture(), size=gl.canvas.clientWidth<600?1024:2048;
  gl.bindFramebuffer(gl.FRAMEBUFFER,frame); gl.bindTexture(gl.TEXTURE_2D,shadow);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,size,size);
  for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shadow,0);
  gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  function upload(mesh) {
    const vao=gl.createVertexArray(); gl.bindVertexArray(vao);
    const buffer=(type,data)=>{
      const b=gl.createBuffer(); gl.bindBuffer(type,b); gl.bufferData(type,data,gl.STATIC_DRAW);
      resources.push(()=>gl.deleteBuffer(b));
    };
    buffer(gl.ARRAY_BUFFER,new Float32Array(mesh.v));
    buffer(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(mesh.i));
    for(let k=0;k<3;k++) {
      gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k,k===2?4:3,gl.FLOAT,false,40,k*12);
    }
    resources.push(()=>gl.deleteVertexArray(vao));
    const count=mesh.i.length;
    return (x=0,y=0,z=0,angle=0,scale=1,appearance=-1)=>{
      gl.uniform1i(look,appearance);
      gl.bindVertexArray(vao); gl.uniform4f(pose,x,y,z,scale); gl.uniform1f(yaw,angle);
      gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0);
    };
  }
  function pass(light) {
    gl.bindTexture(gl.TEXTURE_2D,light?null:shadow);
    gl.bindFramebuffer(gl.FRAMEBUFFER,light?frame:null);
    gl.viewport(0,0,light?size:gl.canvas.width,light?size:gl.canvas.height);
    gl.uniform1i(depth,light); gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
  }
  function destroy(){
    resources.forEach(f=>f()); gl.deleteTexture(shadow); gl.deleteFramebuffer(frame); gl.deleteProgram(program);
  }
  return {upload,pass,destroy,loc,view:loc('view'),dir:loc('dir')};
}
