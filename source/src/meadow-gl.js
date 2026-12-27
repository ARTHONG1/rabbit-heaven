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
const vec3 sun=vec3(-.778,.592,.211);
const vec3 mist=vec3(.765,.873,.986);
uniform highp sampler2D alps;
vec3 skyline(vec3 d,vec3 sky){
  if(d.y>.5) return sky;
  vec4 peaks=textureLod(alps,vec2(atan(d.x,-d.z)*.159154943,max(0.,d.y)*2.),0.);
  return mix(sky,peaks.rgb,peaks.a);
}
// A soft shoulder retains structure in sunlit snow and bright clouds.
vec3 expose(vec3 c){
  vec3 hot=max(c-.74,0.);
  return sqrt(max(vec3(0.),min(c,.74)+.26*hot/(hot+.21)));
}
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
void main(){
  vec3 d=normalize(ray);
  float h=max(d.y,0.);
  vec3 sky=mix(mist,vec3(.082,.421,.94),1.-exp(-6.*h));
  sky=mix(sky,vec3(.046,.215,.643),smoothstep(.14,.98,h));
  vec2 uv=d.xz*vec2(.124,.211)/(.075+h)+eye.w*vec2(.0015,.00032);
  vec4 cloud=texture(field,uv);
  float lace=texture(field,uv*vec2(1.8,3.7)).a;
  float veil=smoothstep(.58,.84,dot(cloud.rgb,vec3(.64,.14,.22))+.1*(lace-.5));
  vec4 shadowCloud=texture(field,uv+vec2(.009,-.004));
  float slope=cloud.r-shadowCloud.r;
  vec3 clouds=mix(vec3(.51,.674,.89),vec3(1.23,1.19,1.11),clamp(.26+.61*cloud.g+2.5*slope,0.,1.));
  sky=mix(sky,clouds,(.88*veil+.10*lace)*smoothstep(.05,.21,h));
  float separation=length(d-sun);
  sky+=vec3(1.,.76,.46)*(.49/(1.+18.*separation*separation)+.68*exp(-17.*separation));
  sky=mix(sky,vec3(1.,1.,.95),1.-smoothstep(.026,.029,separation));
  color=vec4(expose(skyline(d,sky)),1.);
}`;

// Bake a cylindrical relief panorama once. Project successive folds front to back,
// leaving only exposed parts of each ice face above the previous skyline.
function panorama(noise) {
  const w=3072, h=320, pixels=new Uint8ClampedArray(w*h*4), edge=new Int32Array(w);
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
      const peak=.166+.162*crag+.078*shoulder+.052*Math.sin(9*a)+rough;
      heights[x]=(peak*(far?1.04:.82)-.42*Math.abs(t-.68)+.009)*h*2;
    }
    for(let x=0;x<w;x++) {
      const y=heights[x], top=Math.min(h,Math.round(y)), dy=y-last[x];
      last[x]=y;
      if(top<=edge[x]) continue;
      const dx=(heights[(x+1)%w]-heights[(x+w-1)%w])*.5;
      const light=Math.min(1,Math.max(0,.46+dx*.40-.058*dy));
      const snow=Math.max(0,Math.min(1,1.22+.006*y-.17*dy-.22*Math.abs(dx)));
      const shade=light*.64+snow*.36;
      for(let v=edge[x];v<top;v++) {
        const k=(v*w+x)*4, air=(far?.68:1)*Math.min(1,v/93);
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

// A tiny, seamless 3D field: packed ice crystals plus the coarser clumps they form.
// Sample in model space so a rotated snowman has no UV seam or sliding texture.
function snowVolume(){
  const n=64, voxels=new Uint8Array(n*n*n*4), height=new Float32Array(n*n*n);
  let seed=90871;
  for(let i=0;i<height.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0; height[i]=seed/4294967296;
  }
  const at=(x,y,z)=>height[(x&63)+((y&63)<<6)+((z&63)<<12)];
  for(let z=0,k=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    voxels[k++]=128+126*(at(x+1,y,z)-at(x-1,y,z));
    voxels[k++]=128+126*(at(x,y+1,z)-at(x,y-1,z));
    voxels[k++]=128+126*(at(x,y,z+1)-at(x,y,z-1));
    voxels[k++]=255*at(x,y,z);
  }
  return voxels;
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
out vec3 world,norm,base,shadowPos,objectPos;
uniform float bias;
flat out int kind;
out float ice;
${rabbitPaintGL}
void main(){
  int look; vec3 n;
  world=position(n,look); norm=normalize(n);
  kind=int(data.w+.5);
  ice=kind==41 ? 1. : 0.;
  base=rabbitPaint(kind,data.rgb,look);
  objectPos=kind==17 ? data.rgb : pos*scaleSeed.xyz;
  shadowPos=.5+.5*(lightVP*vec4(world+norm*bias,1.)).xyz;
  gl_Position=vp*vec4(world,1.);
  gl_Position.z=2.*gl_Position.z-gl_Position.w;
}`;
const sceneFS = header + daylight + `
in vec3 world,norm,base,shadowPos,objectPos;
uniform float bias;
flat in int kind;
in float ice;
uniform highp sampler2DShadow depthMap;
uniform highp sampler2D contacts;
uniform highp sampler3D crystals;
uniform vec2 origin,fogRange;
uniform float trailOrigin; // Unlike texture coordinates, the central trail never repeats.
uniform bool low;
float visibility(){
  vec3 q=shadowPos;
  vec2 edge=abs(q.xy-.5);
  float fade=smoothstep(.39,.498,max(edge.x,edge.y));
  if(fade>=1.)return 1.;
  q.z-=bias*.009;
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
  vec3 light=mix(vec3(.32,.306,.34),vec3(.386,.528,.785),n.y*.5+.5)
     +vec3(1.02,.81,.53)*lit*lambert;
  vec3 c=base*light;
  if(kind==40 || kind==41){
    vec2 p=world.xz+origin;
    vec4 drift=texture(field,p/32.);
    vec4 grain=texture(field,p/4.);
    float frost=smoothstep(.21,.82,ice+.24*(drift.b-.5));
    // Wind-scoured powder. The compressed track is snow, not a band of blue ice.
    vec4 ridges=texture(field,p*vec2(.046875,.234375)+.081*drift.bb);
    float trail=1.-smoothstep(.84,1.74,abs(world.x+trailOrigin)+.45*(grain.a-.5));
    float rippleLight=dot(ridges.ba-.5,vec2(.115,.083));
    vec3 powder=c*(.89+.12*drift.b+.09*grain.g+rippleLight);
    powder*=1.-trail*vec3(.164,.102,.043);
    if(!low && dist<17.){
      vec4 dust=texture(crystals,vec3(p.x,world.y,p.y)*1.5);
      powder*=1.+(.20*(dust.a-.5)+.091*(grain.r-.5))*(1.-smoothstep(7.,17.,dist));
    }
    if(frost>0.){
      float vein=1.-smoothstep(.003,.033,abs(drift.b+.049*grain.a-.52));
      float ripple=drift.a*.8+grain.g*.2;
      vec3 reflection=reflect(-v,normalize(n+vec3(drift.g-.5,0.,grain.r-.5)*.084));
      vec3 env=mix(mist,vec3(.093,.393,.875),smoothstep(.01,.72,reflection.y));
      if(!low)env=skyline(reflection,env);
      c=mix(c*vec3(.55,.82,1.),env,.17+.63*rim+.09*ripple);
      c+=lit*(vec3(.166,.194,.21)*vein+.85*pow(gloss,88.)+.053*ripple);
      c=mix(powder,c,frost);
    }else{
      c=powder;
      vec2 b=fract(p*48.+grain.ba)-.5;
      float sparkle=max(0.,1.-9.*dot(b,b))*smoothstep(.70,.91,grain.r);
      c+=lit*(.18*sparkle*(1.-smoothstep(4.,13.,dist))+.065*pow(gloss,32.));
    }
    float ao=texture(contacts,(world.xz-eye.xz)/48.+.5).r;
    c*=1.-ao*vec3(.53,.44,.29);
  }else if(kind==39){
    c=base*vec3(1.9,1.43,1.)+vec3(.47,.219,.045)*(1.-rim);
  }else if(kind==36){
    vec3 refl=reflect(-v,n);
    vec3 env=mix(mist,vec3(.085,.31,.76),smoothstep(.03,.69,refl.y));
    if(!low && dist<28.) env=skyline(refl,env);
    float polish=smoothstep(.04,.47,max(base.r,max(base.g,base.b)));
    c=mix(c,env,(.062+.53*rim)*(.17+.83*polish));
    c+=lit*1.37*pow(gloss,94.);
  }else if(kind==37){
    c+=base*(.16+.29*rim);
    if(dist<8.){
      vec2 uv=vec2(objectPos.x+.68*objectPos.z,objectPos.y)*vec2(145.,215.);
      float row=cos(uv.y+1.35*abs(sin(uv.x)));
      float loop=sin(uv.x*2.+row);
      float strength=1.-smoothstep(6.,14.,dist);
      c*=1.+strength*(.074*row+.10*loop+.24*(texture(crystals,objectPos*2.).a-.5));
    }
  }else if(kind==38){
    float white=smoothstep(.35,.72,min(base.r,min(base.g,base.b)));
    if(white>.01){
      vec3 fine=n;
      float grain=0.,sparkle=0.;
      if(dist<14.){
        vec4 clump=texture(crystals,objectPos*.41)-.5;
        vec4 dust=texture(crystals,objectPos*2.7)-.5;
        float amount=1.-smoothstep(5.,14.,dist);
        fine=normalize(n+amount*(.28*clump.xyz+.54*dust.xyz));
        grain=amount*(.115*clump.a+.245*dust.a);
        sparkle=smoothstep(.23,.49,dust.a)*pow(max(0.,dot(fine,normalize(v+sun))),36.);
      }
      float direct=clamp((dot(fine,sun)+.213)*.84,0.,1.);
      vec3 ambient=mix(vec3(.249,.285,.385),vec3(.452,.605,.827),n.y*.5+.5);
      vec3 snow=base*(ambient+lit*direct*vec3(.922,.73,.484))*(1.+grain);
      snow+=vec3(.117,.151,.19)*rim*(.56+.44*lit)+lit*(.043*pow(gloss,16.)+.69*sparkle);
      c=mix(c,snow,white);
    }
  }else if(kind==42){
    vec2 wood=vec2(objectPos.x+objectPos.z,objectPos.y);
    vec4 rings=texture(field,wood*vec2(.32,2.8));
    c*=.76+.33*rings.b+.15*rings.a;
  }else if(kind==43){
    c+=base*vec3(.118,.161,.086)*lit*(1.-lambert)+.048*rim;
  }else if(kind==46){
    vec3 tuft=texture(crystals,objectPos*.58).rgb;
    float curl=texture(crystals,objectPos*1.36+.016*tuft).a;
    c+=base*(.16+.12*rim);
    c*=1.+(.34*(tuft.r-.5)+.42*(curl-.5))*(1.-smoothstep(4.,11.,dist));
  }else if(kind==17){
    if(objectPos.z>1.5){
      float slit=length(objectPos.xy*vec2(1.29,1.87));
      c=vec3(.005,.003,.002)+vec3(.12,.043,.015)*(.85-.69*objectPos.y)*smoothstep(.78,1.06,slit)*(1.-smoothstep(.77,.99,length(objectPos.xy)));
      c+=vec3(.047,.065,.091)*smoothstep(.21,.96,reflect(-v,n).y);
      c+=vec3(1.24)*pow(max(0.,dot(n,normalize(v+vec3(-.29,.54,.09)))),82.);
    }else c+=.95*pow(gloss,43.);
  }
  else c+=base*(.13*rim+.07);
  float haze=smoothstep(fogRange.x,fogRange.y,dist);
  haze+=.095*min(1.,dist/fogRange.x)*(1.-haze);
  color=vec4(expose(mix(c,mist,haze)),1.);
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
    scene=program(sceneVS,sceneFS,'eye vp lightVP low origin trailOrigin fogRange contacts depthMap alps bias crystals');
    sky=program(skyVS,skyFS,'eye inverseVP alps');
    shadow=program(depthVS,header+'void main(){}','lightVP');
    g.useProgram(scene.id); g.uniform1i(scene.alps,1); g.uniform1i(scene.contacts,2); g.uniform1i(scene.depthMap,3);
    g.uniform1i(scene.crystals,4);
    g.useProgram(sky.id); g.uniform1i(sky.alps,1);
    const noise=bytes(cloudNoise(256));
    texture(0,true);
    g.texImage2D(tex,0,g.RGBA8,256,256,0,g.RGBA,g.UNSIGNED_BYTE,noise);
    g.generateMipmap(tex); g.texParameteri(tex,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);
    const {w,h,pixels}=panorama(noise);
    texture(1,true); g.texImage2D(tex,0,g.RGBA8,w,h,0,g.RGBA,g.UNSIGNED_BYTE,pixels);
    texture(2); g.texImage2D(tex,0,g.R8,256,256,0,g.RED,g.UNSIGNED_BYTE,null);
    const volume=g.createTexture();textures.push(volume);
    g.activeTexture(g.TEXTURE0+4);g.bindTexture(g.TEXTURE_3D,volume);
    g.texImage3D(g.TEXTURE_3D,0,g.RGBA8,64,64,64,0,g.RGBA,g.UNSIGNED_BYTE,snowVolume());
    g.generateMipmap(g.TEXTURE_3D);
    g.texParameteri(g.TEXTURE_3D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);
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
  function render({vp,eye,target,time=0,low=false,shadows=[],origin=[0,0],portrait=false}){
    footprints(eye,shadows);
    // Orthographic light space, snapped to whole texels as the camera travels.
    const x=target[0], y=target[1], z=target[2];
    const span=portrait?6*portrait:21;
    lookAt(light,x-.778,y+.592,z+.211,x,y,z);
    for(let i=0;i<16;i+=4){light[i]/=span; light[i+1]/=span; light[i+2]/=-60;}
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
    g.uniform1f(scene.bias,span*.001);
    g.uniform2f(scene.origin,origin[0]%128,origin[1]%128);
    g.uniform1f(scene.trailOrigin,Math.max(-256,Math.min(256,origin[0])));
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
