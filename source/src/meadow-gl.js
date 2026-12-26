import { invert, lookAt } from './math.js';
import { rabbitPaintGL } from './rabbit.js';
import { bytes, cloudNoise } from './sky-noise.js';

const header = `#version 300 es
precision highp float;
precision highp int;
`;
const daylight = `
uniform vec4 eye;
uniform highp sampler2D field;
const vec3 sun=vec3(-.418,.637,-.647);
const vec3 mist=vec3(.805,.906,1.);
out vec4 color;
`;
const skyVS = header + `
uniform mat4 inverseVP;
uniform vec4 eye;
out vec3 ray;
void main(){
  vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
  vec4 q=inverseVP*vec4(p,0.,1.);
  ray=q.xyz-eye.xyz*q.w;
  gl_Position=vec4(p,-1.,1.);
}`;
const skyFS = header + daylight + `
in vec3 ray;
uniform highp sampler2D alps;
void main(){
  vec3 d=normalize(ray);
  float h=max(d.y,0.);
  vec3 sky=mix(mist,vec3(.082,.421,.94),1.-exp(-6.*h));
  sky=mix(sky,vec3(.046,.215,.643),smoothstep(.14,.98,h));
  vec2 uv=d.xz*vec2(.124,.211)/(.075+h)+eye.w*vec2(.0015,.00032);
  vec4 cloud=texture(field,uv);
  float lace=texture(field,uv*vec2(1.8,3.7)).a;
  float veil=smoothstep(.58,.84,dot(cloud.rgb,vec3(.64,.14,.22))+.1*(lace-.5));
  sky=mix(sky,mix(vec3(.66,.803,.99),vec3(1.,.993,.95),cloud.g),
    (.86*veil+.12*lace)*smoothstep(.05,.24,h));
  float separation=length(d-sun);
  sky+=vec3(1.,.76,.46)*(.49/(1.+18.*separation*separation)+.68*exp(-17.*separation));
  sky=mix(sky,vec3(1.,1.,.95),1.-smoothstep(.026,.029,separation));
  if(h<.5){
    vec4 peaks=textureLod(alps,vec2(atan(d.x,-d.z)*.159154943,h*2.),0.);
    sky=sky*(1.-peaks.a)+peaks.rgb;
  }
  color=vec4(sqrt(max(sky,vec3(0.))),1.);
}`;

// Bake a cylindrical relief panorama once. Project successive folds front to back,
// leaving only exposed parts of each ice face above the previous skyline.
function panorama(noise) {
  const w=3072, h=224, pixels=new Uint8ClampedArray(w*h*4), edge=new Int32Array(w);
  const heights=new Float32Array(w), last=new Float32Array(w);
  const sample=(x,y)=>noise[(((y&255)*256+(x&255))*4)+2]/255-.5;
  for(let row=0;row<144;row++) {
    const depth=row%72, far=row>=72, t=depth/72;
    for(let x=0;x<w;x++) {
      const u=x+(far?127:0), a=u*Math.PI*2/w;
      const crag=1-Math.abs(Math.cos(6*a));
      const shoulder=1-Math.abs(Math.sin(13*a+.56*Math.sin(7*a)));
      const j=u+Math.floor(11*Math.sin(16*a+t*3)+depth*.31);
      const rough=sample(j>>1,depth+39)*.094+sample(j,depth*2)*.061+sample(j*4,depth*5)*.023;
      const peak=.121+.153*crag+.064*shoulder+.044*Math.sin(9*a)+rough;
      heights[x]=(peak*(far?1.04:.82)-.42*Math.abs(t-.68)+.009)*h*2;
    }
    for(let x=0;x<w;x++) {
      const y=heights[x], top=Math.min(h,Math.round(y)), dy=y-last[x];
      last[x]=y;
      if(top<=edge[x]) continue;
      const dx=(heights[(x+1)%w]-heights[(x+w-1)%w])*.5;
      const light=Math.min(1,Math.max(0,.47+dx*.36-.076*dy));
      const snow=Math.max(0,Math.min(1,1.22+.006*y-.17*dy-.22*Math.abs(dx)));
      const shade=light*.64+snow*.36;
      for(let v=edge[x];v<top;v++) {
        const k=(v*w+x)*4, air=(far?.49:.84)*Math.min(1,v/80);
        pixels[k]=255*(.805+(.83*shade-.615)*air);
        pixels[k+1]=255*(.906+(.656*shade-.522)*air);
        pixels[k+2]=255*(1.+(.364*shade-.391)*air);
        pixels[k+3]=255;
      }
      edge[x]=top;
    }
  }
  return {w,h,pixels:new Uint8Array(pixels.buffer)};
}

const transform = header + `
layout(location=0) in vec3 pos;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 data;
layout(location=3) in vec4 place;
layout(location=4) in vec4 scaleSeed;
uniform mat4 lightVP;
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
vec3 position(out vec3 n,out int look){
  vec3 p=pos*scaleSeed.xyz;
  n=normal/scaleSeed.xyz;
  float seed=scaleSeed.w;
  if(seed<=-1024.){
    int bits=floatBitsToInt(-seed)&0x7fffff;
    look=bits>>17;
    mat2 pitch=rot(float((bits&255)-128)*.01);
    mat2 roll=rot(float(((bits>>8)&511)-256)/80.);
    p.yz=pitch*p.yz; n.yz=pitch*n.yz;
    p.xy=roll*p.xy; n.xy=roll*n.xy;
  }else look=int(seed);
  mat2 yaw=rot(-place.w);
  p.xz=yaw*p.xz; n.xz=yaw*n.xz;
  return p+place.xyz;
}`;
const depthVS = transform + `
void main(){vec3 n; int look; gl_Position=lightVP*vec4(position(n,look),1.);}`;
const sceneVS = transform + `
uniform mat4 vp;
out vec3 world,norm,base,shadowPos;
flat out int kind;
out float ice;
${rabbitPaintGL}
void main(){
  int look; vec3 n;
  world=position(n,look); norm=normalize(n);
  kind=int(data.w+.5);
  ice=kind==41 ? 1. : 0.;
  base=rabbitPaint(kind,data.rgb,look);
  shadowPos=.5+.5*(lightVP*vec4(world+norm*.022,1.)).xyz;
  gl_Position=vp*vec4(world,1.);
  gl_Position.z=2.*gl_Position.z-gl_Position.w;
}`;
const sceneFS = header + daylight + `
in vec3 world,norm,base,shadowPos;
flat in int kind;
in float ice;
uniform highp sampler2DShadow depthMap;
uniform highp sampler2D contacts;
uniform vec2 origin,fogRange;
uniform bool low;
float visibility(){
  vec3 q=shadowPos;
  vec2 edge=abs(q.xy-.5);
  float fade=smoothstep(.39,.498,max(edge.x,edge.y));
  if(fade>=1.)return 1.;
  q.z-=.00036;
  if(low) return mix(texture(depthMap,q),1.,fade);
  vec3 t=vec3(.72,.33,0.)/1024.;
  float s=texture(depthMap,q+t)+texture(depthMap,q-t);
  t.xy=vec2(-t.y,t.x);
  return mix(.25*(s+texture(depthMap,q+t)+texture(depthMap,q-t)),1.,fade);
}
void main(){
  vec3 delta=eye.xyz-world;
  float dist=length(delta);
  vec3 v=delta/dist, n=normalize(norm);
  float rim=1.-clamp(dot(v,n),0.,1.); rim*=rim;
  float lit=visibility(), lambert=max(0.,dot(n,sun));
  float gloss=max(0.,dot(n,normalize(v+sun)));
  vec3 light=mix(vec3(.315,.319,.43),vec3(.474,.63,.887),n.y*.5+.5)
     +vec3(.823,.62,.35)*lit*lambert;
  vec3 c=base*light;
  if(kind==40 || kind==41){
    vec2 p=world.xz+origin;
    vec4 drift=texture(field,p/32.);
    vec4 grain=texture(field,p/4.);
    float frost=smoothstep(.21,.82,ice+.24*(drift.b-.5));
    vec3 powder=c*(.861+.118*drift.b+.093*drift.a+.063*grain.g);
    if(frost>0.){
      float vein=1.-smoothstep(.003,.033,abs(drift.b+.049*grain.a-.52));
      float ripple=drift.a*.8+grain.g*.2;
      c=mix(c*vec3(.68,.98,1.08),vec3(.51,.827,.99),rim*.63+.15*ripple);
      c+=lit*(vec3(.113,.14,.152)*vein+.57*pow(gloss,88.)+.062*ripple);
      c=mix(powder,c,frost);
    }else{
      c=powder;
      vec2 b=fract(p*48.)-.5;
      float sparkle=max(0.,1.-9.*dot(b,b))*smoothstep(.72,.97,grain.r);
      c+=lit*(.18*sparkle*(1.-smoothstep(4.,13.,dist))+.065*pow(gloss,32.));
    }
    float ao=texture(contacts,(world.xz-eye.xz)/48.+.5).r;
    c*=1.-ao*vec3(.53,.44,.29);
  }else if(kind==39){
    c=base*vec3(1.9,1.43,1.)+vec3(.47,.219,.045)*(1.-rim);
  }else if(kind==36){
    c+=vec3(.29,.57,.86)*(.075+.62*rim)+lit*1.5*pow(gloss,84.);
  }else if(kind==37) c+=base*(.17+.24*rim);
  else if(kind==38) c+=vec3(.081,.106,.138)*rim+.16*lit*pow(gloss,24.);
  else if(kind==17) c+=.95*pow(gloss,43.);
  else c+=base*(.13*rim+.07);
  float haze=smoothstep(fogRange.x,fogRange.y,dist);
  haze+=.095*min(1.,dist/fogRange.x)*(1.-haze);
  color=vec4(sqrt(max(vec3(0.),mix(c,mist,haze))),1.);
}`;

export function createGLMeadow(canvas) {
  const g=canvas.getContext('webgl2',{alpha:false,antialias:true,depth:true,stencil:false});
  if(!g) return null;
  const batches=new Set(), programs=[], textures=[];
  const light=new Float32Array(16), inverse=new Float32Array(16), contact=new Uint8Array(256*256);
  const tex=g.TEXTURE_2D, fb=g.FRAMEBUFFER, ab=g.ARRAY_BUFFER, ib=g.ELEMENT_ARRAY_BUFFER;
  let scene,sky,shadow,fbo;
  function program(vs,fs,uniforms) {
    const id=g.createProgram(), p={id}; programs.push(id);
    for(const [type,src] of [[g.VERTEX_SHADER,vs],[g.FRAGMENT_SHADER,fs]]) {
      const s=g.createShader(type);
      g.shaderSource(s,src); g.compileShader(s); g.attachShader(id,s); g.deleteShader(s);
      if(!g.getShaderParameter(s,g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(s));
    }
    g.linkProgram(id);
    if(!g.getProgramParameter(id,g.LINK_STATUS)) throw Error(g.getProgramInfoLog(id));
    for(const key of uniforms.split(' ')) p[key]=g.getUniformLocation(id,key);
    return p;
  }
  function texture(unit,repeat=false){
    const t=g.createTexture(); textures.push(t);
    g.activeTexture(g.TEXTURE0+unit); g.bindTexture(tex,t);
    g.texParameteri(tex,g.TEXTURE_MIN_FILTER,g.LINEAR);
    g.texParameteri(tex,g.TEXTURE_MAG_FILTER,g.LINEAR);
    if(!repeat) g.texParameteri(tex,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);
    g.texParameteri(tex,g.TEXTURE_WRAP_T,unit===0?g.REPEAT:g.CLAMP_TO_EDGE);
    return t;
  }
  try {
    scene=program(sceneVS,sceneFS,'eye vp lightVP low origin fogRange contacts depthMap');
    sky=program(skyVS,skyFS,'eye inverseVP alps');
    shadow=program(depthVS,header+'void main(){}','lightVP');
    g.useProgram(scene.id); g.uniform1i(scene.contacts,2); g.uniform1i(scene.depthMap,3);
    g.useProgram(sky.id); g.uniform1i(sky.alps,1);
    const noise=bytes(cloudNoise(256));
    texture(0,true);
    g.texImage2D(tex,0,g.RGBA8,256,256,0,g.RGBA,g.UNSIGNED_BYTE,noise);
    g.generateMipmap(tex); g.texParameteri(tex,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);
    const {w,h,pixels}=panorama(noise);
    texture(1,true); g.texImage2D(tex,0,g.RGBA8,w,h,0,g.RGBA,g.UNSIGNED_BYTE,pixels);
    texture(2); g.texImage2D(tex,0,g.R8,256,256,0,g.RED,g.UNSIGNED_BYTE,null);
    const depth=texture(3);
    g.texImage2D(tex,0,g.DEPTH_COMPONENT24,1024,1024,0,g.DEPTH_COMPONENT,g.UNSIGNED_INT,null);
    g.texParameteri(tex,g.TEXTURE_COMPARE_MODE,g.COMPARE_REF_TO_TEXTURE);
    g.texParameteri(tex,g.TEXTURE_COMPARE_FUNC,g.LEQUAL);
    fbo=g.createFramebuffer(); g.bindFramebuffer(fb,fbo);
    g.framebufferTexture2D(fb,g.DEPTH_ATTACHMENT,tex,depth,0);
    g.drawBuffers([g.NONE]); g.readBuffer(g.NONE);
    if(g.checkFramebufferStatus(fb)!==g.FRAMEBUFFER_COMPLETE) throw Error('Incomplete meadow shadow framebuffer');
    g.bindFramebuffer(fb,null);
    g.enable(g.DEPTH_TEST);
  }catch(e){ dispose(); throw e; }

  function addDynamic(mesh,maxInst){
    const arr=new Float32Array(maxInst*8), vao=g.createVertexArray();
    const vertices=g.createBuffer(),indices=g.createBuffer(),instances=g.createBuffer();
    const small=mesh.v.length<65535*10, type=small?g.UNSIGNED_SHORT:g.UNSIGNED_INT;
    g.bindVertexArray(vao);
    g.bindBuffer(ib,indices);
    g.bufferData(ib,small?new Uint16Array(mesh.i):new Uint32Array(mesh.i),g.STATIC_DRAW);
    g.bindBuffer(ab,vertices);
    g.bufferData(ab,mesh.v instanceof Float32Array?mesh.v:new Float32Array(mesh.v),g.STATIC_DRAW);
    for(let k=0;k<5;k++) {
      if(k===3){g.bindBuffer(ab,instances); g.bufferData(ab,arr.byteLength,g.DYNAMIC_DRAW);}
      g.enableVertexAttribArray(k);
      g.vertexAttribPointer(k,k<2?3:4,g.FLOAT,false,k<3?40:32,k<3?k*12:(k-3)*16);
      if(k>=3) g.vertexAttribDivisor(k,1);
    }
    g.bindVertexArray(null);
    const terrain=mesh.v[9]===40 || mesh.v[9]===41;
    const batch={vao,vertices,indices,instances,arr,type,terrain,n:mesh.i.length,count:0};
    batches.add(batch); return batch;
  }
  function release(b){
    if(!batches.delete(b))return;
    g.deleteVertexArray(b.vao);
    g.deleteBuffer(b.vertices); g.deleteBuffer(b.indices); g.deleteBuffer(b.instances);
  }
  function dispose(){
    for(const b of batches) release(b);
    g.useProgram(null);
    if(fbo)g.deleteFramebuffer(fbo);
    for(const id of programs) g.deleteProgram(id);
    for(const t of textures) g.deleteTexture(t);
    if(!g.isContextLost())g.getExtension('WEBGL_lose_context')?.loseContext();
  }
  // Rasterize all footprints into one small local mask rather than looping over
  // objects at every ground pixel. Leave a clear border for distant fragments.
  function footprints(eye,shadows){
    contact.fill(0);
    for(const [x,,z,r] of shadows){
      const u=(x-eye[0])*256/48+127.5, v=(z-eye[2])*256/48+127.5;
      const radius=Math.max(1.6,r*256/48), inv=1/(radius*radius);
      for(let j=Math.max(1,Math.ceil(v-radius));j<=v+radius && j<255;j++){
        for(let i=Math.max(1,Math.ceil(u-radius));i<=u+radius && i<255;i++){
          const f=1-((i-u)**2+(j-v)**2)*inv, k=j*256+i;
          if(f>0)contact[k]=Math.max(contact[k],255*f*f);
        }
      }
    }
    g.activeTexture(g.TEXTURE0+2);
    g.texSubImage2D(tex,0,0,0,256,256,g.RED,g.UNSIGNED_BYTE,contact);
  }
  function draw(upload){
    for(const b of batches) {
      if(!b.count || !b.n) continue;
      if(upload){
        g.bindBuffer(ab,b.instances);
        g.bufferSubData(ab,0,b.arr,0,b.count*8);
        if(b.terrain) continue; // Terrain receives shadows but need not cast them.
      }
      g.bindVertexArray(b.vao);
      g.drawElementsInstanced(g.TRIANGLES,b.n,b.type,0,b.count);
    }
    g.bindVertexArray(null);
  }
  function render({vp,eye,target,time=0,low=false,shadows=[],origin=[0,0]}){
    footprints(eye,shadows);
    // Orthographic light space, snapped to whole texels as the camera travels.
    const x=target[0], y=target[1], z=target[2];
    lookAt(light,x-.42,y+.64,z-.65,x,y,z);
    for(let i=0;i<16;i+=4){light[i]/=21; light[i+1]/=21; light[i+2]/=-60;}
    light[12]=Math.round(light[12]*512)/512;
    light[13]=Math.round(light[13]*512)/512;
    g.bindFramebuffer(fb,fbo); g.viewport(0,0,1024,1024);
    g.clearDepth(1); g.clear(g.DEPTH_BUFFER_BIT); g.depthFunc(g.LESS);
    g.enable(g.POLYGON_OFFSET_FILL); g.polygonOffset(1.24,1.5);
    g.useProgram(shadow.id); g.uniformMatrix4fv(shadow.lightVP,false,light);
    draw(true); g.disable(g.POLYGON_OFFSET_FILL);
    g.bindFramebuffer(fb,null); g.viewport(0,0,canvas.width,canvas.height);
    g.clearDepth(0); g.clear(g.DEPTH_BUFFER_BIT); g.depthFunc(g.GREATER);
    g.useProgram(scene.id);
    g.uniformMatrix4fv(scene.vp,false,vp); g.uniformMatrix4fv(scene.lightVP,false,light);
    g.uniform4f(scene.eye,eye[0],eye[1],eye[2],time);
    g.uniform2f(scene.origin,origin[0]%32,origin[1]%32);
    g.uniform1i(scene.low,low?1:0); g.uniform2f(scene.fogRange,low?40:46,low?73:107);
    draw(false);
    // Sky last: early depth rejection skips every covered sample.
    invert(inverse,vp); g.depthFunc(g.GEQUAL); g.useProgram(sky.id);
    g.uniform4f(sky.eye,eye[0],eye[1],eye[2],time);
    g.uniformMatrix4fv(sky.inverseVP,false,inverse);
    g.drawArrays(g.TRIANGLES,0,3);
  }
  return {gl:true,addDynamic,release,render,dispose};
}
