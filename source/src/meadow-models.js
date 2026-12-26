import { Mesh, box, xf } from './mesh.js';

// Linear colours. The same gold, peacock enamel and candlelight recur across the valley.
const snow = [.93,.98,1], ice = [.37,.81,.96], pearl = [.73,.91,.99],
  blue = [.027,.19,.39], teal = [.014,.41,.49], navy = [.017,.063,.115],
  gold = [1,.55,.09], light = [1,.69,.22], red = [.78,.025,.046],
  pine = [.012,.134,.096], spruce = [.018,.235,.16], wood = [.31,.104,.047],
  oak = [.125,.039,.023], cream = [1,.83,.55];
const {sin,cos,PI} = Math, tau = 2*PI, signs = [-1,1];
const polar = (x,y,z,r,a) => [x+r*sin(a),y,z+r*cos(a)];

export function meadowModel(name, low = false) {
  const m = new Mesh();
  function block(x,y,z,w,h,d,c,mat=0,ry=0,rx=0) {
    m.merge(box(w,h,d,c,mat), xf(x,y,z,ry,1,1,1,rx));
  }
  // Faceted polygon fan. For non-planar skirts the shared normal keeps folds crisp.
  function face(c,mat,...ps) {
    const [p,q,r] = ps;
    const a=q[0]-p[0], b=q[1]-p[1], d=q[2]-p[2], e=r[0]-p[0], f=r[1]-p[1], g=r[2]-p[2];
    const nx=b*g-d*f, ny=d*e-a*g, nz=a*f-b*e, l=Math.hypot(nx,ny,nz);
    const n=[nx/l,ny/l,nz/l], start=m.count;
    for (const v of ps) m.vert(v,n,c,mat);
    for (let i=2;i<ps.length;i++) m.tri(start,start+i-1,start+i);
  }
  // Rings are clockwise viewed from +Y in the x/z plane. A single point is a cap.
  function join(bottom,top,c,mat=0) {
    const n=Math.max(bottom.length,top.length);
    for (let i=0;i<n;i++) {
      const j=(i+1)%n, col=typeof c==='function'?c(i):c;
      if (bottom.length===1) face(col,mat,bottom[0],top[j],top[i]);
      else if (top.length===1) face(col,mat,bottom[i],bottom[j],top[0]);
      else face(col,mat,bottom[i],bottom[j],top[j],top[i]);
    }
  }
  // Profile samples: [height, radius, colour of band below, material].
  function turn(x,z,n,profile,phase=0) {
    let last;
    for (const [y,r,c,mat] of profile) {
      const row=r?Array.from({length:n},(_,i)=>polar(x,y,z,r,phase+i*tau/n)):[[x,y,z]];
      if (last) join(last,row,c,mat);
      last=row;
    }
  }
  const gem = (x,y,z,r,c,mat=0,h=r) => turn(x,z,4,[[y-h,0],[y,r,c,mat],[y+h,0,c,mat]]);
  function star(x,y,z,r) {
    const point=i=>[x+sin(PI*i/5)*r*(i%2?.45:1),y+cos(PI*i/5)*r*(i%2?.45:1),z];
    for (let i=0;i<10;i++) for (const s of signs) {
      face(i%2?gold:light,39,[x,y,z+s*.32*r],point(i+1),point(i+1-s));
    }
  }
  // Rectangular cable with arbitrary endpoints; open ends are embedded in joints.
  function wire(a,b,r,c,mat=0) {
    const dx=b[0]-a[0], dz=b[2]-a[2], l=Math.hypot(dx,dz);
    const x=l?dz*r/l:r, z=l?-dx*r/l:0;
    const end=([u,v,w])=>[[u+x,v-r,w+z],[u-x,v-r,w-z],[u-x,v+r,w-z],[u+x,v+r,w+z]];
    join(end(b),end(a),c,mat);
  }
  function bow(x,y,z,size) {
    for (const s of signs) {
      const p=(u,v,w=0)=>[x+s*u*size,y+v*size,z+w*size];
      const a=p(0,0,.17), b=p(1,.6), d=p(.91,-.38), e=p(.67,.1,.39);
      for (const f of [[a,b,e],[b,d,e],[d,a,e],[a,d,b],[a,p(.04,-1),p(.56,-.78)]])
        face(red,37,...(s>0?f.reverse():f));
    }
    gem(x,y,z+.18*size,.29*size,gold);
  }

  function tree(festive) {
    const n=low?10:20, layers=low?4:6, height=festive?7.32:7;
    turn(0,0,low?5:8,[[0,.25],[1.8,.14,oak]]);
    for (let k=0;k<layers;k++) {
      const t=k/(layers-1), y=1.03+4.15*t, r=(2-1.33*t)*(festive?1.11:1);
      const phase=k*2.41;
      // Alternate long tips and recessed valleys, then wrap a rolling snow lip over them.
      const row=(radius,lift,relief)=>Array.from({length:n},(_,i)=>{
        const tooth=i%2?1:0, noise=sin(i*23+k*17);
        return polar(0,y+lift+relief*(.27*tooth+.077*noise),0,
          r*radius*(1-.21*tooth+.057*noise),phase+tau*i/n);
      });
      const edge=row(1,0,1), rim=row(.965,.21,1), apex=[[0,Math.min(height,y+2.35),0]];
      join([[0,y+.34,0]],edge,pine);
      join(edge,rim,k%2?pine:spruce);
      if (low) join(rim,apex,snow,38);
      else {
        const lip=row(.99,.28,.84), shoulder=row(.79,.57,.64);
        join(rim,lip,pearl,38); join(lip,shoulder,snow,38);
        join(shoulder,apex,snow,38);
      }
      if (!festive) continue;
      const count=low?12:24;
      let prev;
      for (let i=0;i<=count;i++) {
        const a=phase+i*tau/count, h=y+.36+.16*cos(4*(a-phase));
        const p=polar(0,h,0,r*.98+.055,a);
        if (prev) wire(prev,p,.026,gold,39);
        prev=p;
        if (i===count) break;
        if (i%2) gem(...p,.075,light,39);
        else {
          const [x,,z]=p, col=[red,gold,teal,red][(i/2+k)%4];
          if (low) gem(x,h-.13,z,.145,col);
          else turn(x,z,7,[[h-.32,0],[h-.24,.135,col],[h-.12,.14,col],[h-.04,.044,col],[h,.044,gold]]);
        }
      }
    }
    if (festive) star(0,7.51,0,.51);
  }

  function dais() {
    turn(0,0,low?10:32,[[0,1.16],[.055,1.24,blue,36],[.085,1.24,gold],
      [.155,1.21,ice,36],[.174,1.13,gold],[.174,0,teal,36]]);
    // Inlaid snow crystal on the exposed rim, close to flush but free of Z fighting.
    for (let i=0;i<6;i++) {
      const a=i*PI/3, p=(u,v)=>[sin(a)*v+cos(a)*u,.18,cos(a)*v-sin(a)*u];
      face(snow,38,p(-.046,.17),p(-.035,1.08),p(.035,1.08),p(.046,.17));
      for (const s of signs) for (const v of low?[.74]:[.60,.8]) {
        const pts=[p(s*.029,v),p(s*.23,v+.16),p(s*.23,v+.24),p(s*.029,v+.08)];
        face(snow,38,...(s>0?pts.reverse():pts));
      }
      if (!low) {
        const q=(u,v)=>polar(0,.18,0,v,a+PI/6+u);
        face(gold,0,q(0,.61),q(-.11,.89),q(0,1.08),q(.11,.89));
      }
    }
  }
  function lamp() {
    const n=low?4:8;
    turn(0,0,n,[[0,.27],[.18,.23,navy],[.25,.15,gold],[2.04,.069,navy],
      [2.18,.13,gold],[2.29,.31,navy],[2.35,.24,gold],[2.77,.32,light,39],
      [2.81,.39,gold],[3.04,.068,low?teal:snow,38],[3.19,0,gold]]);
    bow(0,1.99,.12,.33);
    if (!low) {
      for (let i=0;i<4;i++) {
        const a=i*PI/2+PI/4;
        wire(polar(0,2.33,0,.23,a),polar(0,2.8,0,.32,a),.024,navy);
      }
      turn(0,0,8,[[.24,.156],[.47,.145,teal],[.52,.107,gold]]);
      bow(0,1.99,-.21,.29);
      for (let i=0;i<10;i++) gem(...polar(0,2.02+.09*sin(i*2),0,.136,i*tau/10),.09,pine,0,.16);
    }
  }
  function crystal() {
    const colors=[ice,teal,[.09,.52,.86],pearl,[.24,.7,.93],blue];
    for (let i=0;i<(low?4:8);i++) {
      const a=i*2.4,h=i===0?2:i<4?1.4-.12*i:.48+.1*sin(i), r=.19*h+.053;
      const row=(t,w)=>Array.from({length:6},(_,j)=>{
        const [x,y,z]=polar(0,h*t,0,i?.28+.42*t:0,a);
        return polar(x,y,z,w*r,j*PI/3+a);
      });
      const mid=row(.74,1);
      join(row(0,.83),mid,j=>colors[j],36);
      join(mid,[polar(0,h,0,i?.7:0,a)],j=>j%2?ice:snow,36);
    }
  }

  function arch() {
    for (const s of signs) {
      const x=s*5;
      turn(x,0,low?6:10,[[0,.42],[.46,.32,blue],[.6,.26,gold],[3.39,.14,teal],
        [3.55,.29,gold],[3.95,.24,pine],[4.32,0,snow,38]]);
      bow(x,3.46,.25,.47);
      if (!low) {
        bow(x,3.46,-.34,.47);
        for (let i=0;i<30;i++) {
          const p=polar(x,.65+i*.09,0,.22,i*.77);
          gem(...p,.086,i%3?pine:light,i%3?0:39,.16);
        }
      }
    }
    const n=low?16:32;
    for (const tier of [0,1]) {
      let prev;
      for (let i=0;i<=n;i++) {
        const t=i/n, y=3.83+1.58*sin(t*PI)-tier*.68*Math.abs(sin(t*2*PI));
        const p=[10*t-5,y,0];
        if (prev) wire(prev,p,tier?.036:.125,tier?gold:pine);
        if (tier) {
          const drop=i%2?.14:.31;
          if (!low) block(p[0],y-drop,0,.024,drop,.024,gold);
          gem(p[0],y-(low?.09:drop),0,.101,i%3?light:red,39,.154);
        } else if (!low) {
          gem(p[0],y+.12,0,.24,snow,38,.15);
          for (const s of signs) gem(p[0],y,s*.14,.134,i%4?spruce:red);
        }
        prev=p;
      }
    }
    star(0,5.54,.18,.63);
  }

  function gondola() {
    const n=low?16:48;
    const fabric=i=>[red,red,gold,cream][Math.floor(16*i/n)%4];
    turn(0,0,n,[[2.32,0],[2.32,.71,oak],[2.46,.8,gold],
      [3.94,1.9,fabric,37],[5.17,2.43,fabric,37],[6.28,2.5,fabric,37],
      [6.52,2.45,gold],[7.57,2.11,fabric,37],[8.46,1.4,fabric,37],[8.91,.56,red,37],[9,0,gold]]);
    turn(0,0,8,[[0,0],[0,.68,oak],[.76,.86,wood],[.89,.91,gold],[.99,.93,oak],[.99,.79,gold],[.63,.72,wood],[.63,0,oak]]);
    turn(0,0,6,[[1.67,.13],[1.9,.21,gold],[2.39,0,light,39]]);
    for (let i=0;i<8;i++) {
      const a=i*PI/4;
      wire(polar(0,.95,0,.86,a),polar(0,2.4,0,.73,a),.035,oak);
      if (!low) {
        wire(polar(0,.05,0,.68,a),polar(0,.87,0,.88,a),.037,gold);
        let prev;
        for (let j=0;j<=8;j++) {
          const t=j/8,h=6.4-.81*sin(t*PI),p=polar(0,h,0,2.52-.08*(6.4-h),a+t*PI/4);
          if (prev) wire(prev,p,.046,gold);
          if (j%2===0) gem(...p,.129,light,39,.21);
          prev=p;
        }
      }
    }
    for (const s of signs) bow(0,.8,s*.91,.38);
  }

  function lodge() {
    block(0,0,0,6.3,3.25,5.18,wood);
    block(0,0,0,6.47,.44,5.3,navy);
    block(0,2.88,0,6.5,.31,5.34,oak);
    // Wide overhanging gables, with a red standing seam fascia and a deep snow blanket.
    for (const s of signs) {
      const gable=[[-3.15,3.25,s*2.59],[3.15,3.25,s*2.59],[0,5.24,s*2.59]];
      face(cream,0,...(s>0?gable:gable.reverse()));
      const angle=s*Math.atan(.63);
      block(s*1.76,4.07,0,6.1,.32,4.26,red,0,PI/2,angle);
      block(s*1.78,4.39,0,6.14,.23,4.31,snow,38,PI/2,angle);
      block(0,3.2,s*2.64,.19,1.98,.15,oak);
      block(0,3.54,s*2.72,1.11,1.04,.13,oak);
      block(0,3.64,s*2.79,.89,.84,.04,light,39);
      for (const d of signs) {
        block(2.98*d,.36,2.55*s,.24,2.71,.27,oak);
        if (!low) block(d*1.52,3.22,s*2.65,.14,1.04,.14,oak);
      }
      for (const side of [false,true]) for (const j of signs) {
        const piece=(u,y,z,w,h,d,c,mat=0)=>side?
          block(s*(3.15+z),y,j*1.26+u,d,h,w,c,mat):block(j*1.94+u,y,s*(2.59+z),w,h,d,c,mat);
        piece(0,1,0,1.36,1.54,.16,oak);
        piece(0,1.13,.085,1.12,1.28,.042,light,39);
        piece(0,1.11,.123,.073,1.33,.045,oak);
        piece(0,1.82,.124,1.16,.07,.046,oak);
        piece(0,.94,.1,1.57,.11,.36,snow,38);
        if (!low) for (const d of signs) piece(.77*d,1.04,.03,.23,1.48,.065,red);
      }
      if (!low) for (let j=0;j<21;j++) {
        const x=(j-10)*.33,y=5.18-Math.abs(x)*.63;
        gem(x,y,3.04*s,.078,j%3?light:red,39,.117);
        gem(x,y+.38,s*3.05,.185,snow,38,.181);
      }
    }
    block(0,5.38,0,.48,.35,6.16,snow,38);
    block(0,0,2.62,1.29,2.55,.22,oak);
    block(0,.08,2.76,1.06,2.31,.1,red);
    block(0,1.27,2.83,.63,.79,.05,light,39);
    gem(.36,.94,2.88,.084,gold);
    block(0,0,2.97,1.75,.18,.73,wood);
    block(1.83,3.96,-1.23,.74,1.92,.77,wood);
    block(1.83,5.77,-1.23,.95,.22,.99,oak);
    block(1.83,5.99,-1.23,.97,.16,1,snow,38);
    if (!low) {
      for (let i=0;i<18;i++) gem(.46*sin(tau*i/18),2.64+.44*cos(tau*i/18),2.95,.15,i%4?pine:red);
      bow(0,2.3,3.04,.29);
      for (let i=1;i<=9;i++) block(0,i*.28,0,6.34,.038,5.22,oak);
    }
  }

  // A pointed lancet on the tangent plane of a tower or flat curtain wall.
  function lancet(x,y,z,angle,w,h) {
    const lay=(r,v,depth,c,mat)=>{
      const p=(u,t)=>polar(x+u*cos(angle),y+t,z-u*sin(angle),depth,angle);
      face(c,mat,p(-r,v),p(r,v),p(r,h*.76),p(0,h-v),p(-r,h*.76));
    };
    lay(w*.5,0,.022,blue,36);
    lay(w*.32,.11*h,.043,light,39);
    if (!low && w>.61) {
      const [u,,v]=polar(x,y,z,.064,angle);
      block(u,y+.06*h,v,.063,h*.79,.039,gold,0,angle);
      block(u,y+.59*h,v,w*.77,.067,.042,gold,0,angle);
    }
  }
  function palace() {
    function tower(x,z,base,r,eave,tip,dome) {
      const n=low?6:8, phase=PI/n, stripe=i=>i%2?teal:blue;
      const spire=tip-eave;
      const shaft=[[base,r*1.1],[base+.52,r*1.09,ice,36],[base+.73,r,gold],
        [eave-.62,r,i=>i%2?pearl:snow],[eave-.39,r*1.13,ice,36],
        [eave-.18,r*1.13,gold],[eave,r*1.18,snow,38]];
      if (!low && eave-base>5) shaft.splice(3,0,[eave-4.03,r,pearl],[eave-3.91,r*1.04,gold],[eave-3.79,r,ice]);
      const crown=dome?[[eave+spire*.21,r*1.23,stripe,36],[eave+spire*.42,r*.99,stripe,36],
        [eave+spire*.61,r*.46,stripe,36]]:[[eave+spire*.61,r*.34,stripe,36]];
      turn(x,z,n,[...shaft,...crown,[eave+spire*.66,r*.39,gold],[tip-.68,r*.066,teal,36],[tip,0,gold]],phase);
      for (let i=0;i<n;i+=low?3:2) {
        const a=tau*i/n, [u,,v]=polar(x,0,z,r*cos(phase),a);
        lancet(u,eave-3.49,v,a,r*.47,2.51);
        if (!low) {
          if (eave-base>8) lancet(u,base+1.34,v,a,.49*r,2.87);
          const [px,,pz]=polar(x,0,z,1.09*r,a);
          turn(px,pz,4,[[eave-.44,.16],[eave+.24,.15,snow],[eave+.96,0,gold]]);
        }
      }
      if (!low) gem(x,tip-.55,z,.193,light,39,.26);
    }
    for (const s of signs) {
      const x=7.5*s;
      block(x,0,0,9,7,5.6,pearl);
      block(x,0,0,9,.71,5.87,ice,36);
      block(x,6.76,0,9,.27,5.95,gold);
      block(x,7,0,9,.37,6,snow,38);
      tower(s*5.38,-1.74,0,2.15,12.9,21.6,false);
      tower(s*10.69,.09,0,2.02,9.94,16.29,true);
      tower(s*4.61,2.93,0,1.29,9.51,15.8,false);
      if (!low) {
        tower(s*8.34,-1.51,6.9,1.19,12.42,17.72,false);
        tower(s*11.17,2.73,0,1.03,7.89,12.96,false);
        for (const d of signs) for (let i=0;i<3;i++) {
          const u=s*(6.46+i*1.23);
          lancet(u,1.74,d*2.8,d>0?0:PI,1.08,4.17);
          block(u,1.49,d*2.9,1.12,.17,.38,gold);
          block(u+.6*s,.61,d*2.82,.2,6.17,.28,ice,36);
        }
      } else for (let i=0;i<3;i++) lancet(s*(6.46+i*1.23),1.74,2.8,0,1.08,4.17);
    }
    // Continuous six-metre tunnel: each voussoir includes both faces and the soffit.
    const n=low?8:20;
    const arc=(i,r,z)=>{
      const a=PI*(i/n-.5);
      return [r*sin(a),3.71+r*cos(a),z];
    };
    for (let i=0;i<n;i++) {
      face(blue,36,arc(i,3,-2.8),arc(i+1,3,-2.8),arc(i+1,3,2.8),arc(i,3,2.8));
      for (const s of signs) {
        const a=arc(i,3,s*2.8), b=arc(i+1,3,s*2.8);
        const wall=[a,b,[b[0],7.31,b[2]],[a[0],7.31,a[2]]];
        face(pearl,0,...(s>0?wall:wall.reverse()));
        const trim=[arc(i,3,s*2.82),arc(i+1,3,s*2.82),arc(i+1,3.32,s*2.82),arc(i,3.32,s*2.82)];
        face(i%2?gold:light,39,...(s>0?trim:trim.reverse()));
      }
    }
    block(0,7.24,0,7.81,5.4,5.6,snow);
    block(0,12.51,0,7.93,.27,5.84,gold);
    block(0,12.78,0,8,.22,5.93,snow,38);
    tower(0,0,12.89,2.72,17.82,25.53,true);
    star(0,25.43,0,.72);
    for (const s of signs) {
      // Spoked rose window in a gilt surround, visible from either approach.
      const xy=(i,r,z)=>[r*sin(i*tau/n),9.9+r*cos(i*tau/n),s*z];
      for (let i=0;i<n;i++) {
        const pane=[xy(i,0,2.82),xy(i+1,1.94,2.82),xy(i,1.94,2.82)];
        face(i%2?teal:blue,36,...(s>0?pane:pane.reverse()));
        const ring=[xy(i,1.94,2.82),xy(i+1,1.94,2.82),xy(i+1,2.19,2.82),xy(i,2.19,2.82)];
        face(gold,0,...(s>0?ring:ring.reverse()));
        if (!low && i%2===0) {
          const petal=[xy(i,.35,2.86),xy(i+.69,1.32,2.86),xy(i,1.84,2.86),xy(i-.69,1.32,2.86)];
          face(light,39,...(s>0?petal:petal.reverse()));
        }
      }
      star(0,9.9,s*2.94,.87);
      if (!low) for (const d of signs) {
        block(d*2.65,7.26,s*2.94,.32,5.58,.45,ice,36);
        tower(d*3.14,s*2.23,11.12,.77,15.7,19.03,false);
        block(d*3.12,0,s*2.81,.22,3.92,.18,gold);
      }
    }
  }

  switch (name) {
    case 'palace': palace(); break;
    case 'fir': tree(false); break;
    case 'festive': tree(true); break;
    case 'lamp': lamp(); break;
    case 'lodge': lodge(); break;
    case 'crystal': crystal(); break;
    case 'arch': arch(); break;
    case 'gondola': gondola(); break;
    case 'dais': dais(); break;
    default: throw new RangeError(`Unknown meadow model: ${name}`);
  }
  return m;
}
