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

  // Rounded surfaces share vertices along each contour, unlike the flat-cut gems.
  function strip(a,b,closed=true) {
    const n=Math.max(a.length,b.length);
    for (let i=0;i<n-(closed?0:1);i++) {
      const j=(i+1)%n;
      if (a.length>1) m.tri(a[i],a[j],b[j]??b[0]);
      if (b.length>1) m.tri(a[i]??a[0],b[j],b[i]);
    }
  }
  function bauble(x,h,z,r,col) {
    const y=h-r-.04;
    let prev=[m.vert([x,y-r,z],[0,-1,0],col,36)];
    for (const a of [-PI/4,0,PI/4]) {
      const ring=Array.from({length:7},(_,j)=>{
        const n=polar(0,sin(a),0,cos(a),j*tau/7);
        return m.vert([x+r*n[0],y+r*n[1],z+r*n[2]],n,col,36);
      });
      strip(prev,ring); prev=ring;
    }
    strip(prev,[m.vert([x,y+r,z],[0,1,0],col,36)]);
    turn(x,z,5,[[h-.06,.052],[h,.029,gold]]);
  }

  function tree(festive) {
    const layers=low?4:6, height=festive?7.32:7;
    turn(0,0,low?5:8,low?[[0,.25],[1.8,.14,oak,42]]:
      [[0,.33],[.34,.215,wood,42],[1.8,.14,oak,42]]);
    for (let k=0;k<layers;k++) {
      const t=k/(layers-1), y=1.03+4.15*t, r=(2-1.33*t)*(festive?1.11:1);
      const phase=k*2.41, top=Math.min(height,y+2.35);
      if (low) {
        const row=(radius,lift)=>Array.from({length:10},(_,i)=>{
          const noise=sin(i*23+k*17);
          return polar(0,y+lift+.27*(i%2)+.077*noise,0,
            r*radius*(1-.21*(i%2)+.057*noise),phase+tau*i/10);
        });
        const edge=row(1,0), rim=row(.965,.21);
        join([[0,y+.34,0]],edge,pine,43);
        join(edge,rim,k%2?pine:spruce,43);
        join(rim,[[0,top,0]],snow,38);
      } else {
        // Four intervals per bough, from one shaded cleft to the next. Longer
        // branches sag further under the load; the snow curls over their ends.
        const limbs=(festive?[10,9,8,7,6,5]:[7,6,5,5,4,3])[k];
        const edge=[], rim=[], lip=[], shoulder=[], crest=[];
        for (let i=0;i<4*limbs;i++) {
          const j=i%4, seed=13.71*Math.floor(i/4)+7.43*k;
          const load=.5+.5*sin(seed+2), spread=sin(seed*2.7+.6);
          const a=phase+tau*(i+.16*sin(i*5+k))/(4*limbs);
          const reach=[.58,.90,1,.87][j]+.065*spread+.028*cos(11*i);
          const sag=[.37,.09,0,.12][j]+.16*cos(seed)-load*.13+.044*sin(i*9);
          const p=(scale,lift)=>polar(0,y+sag+lift,0,r*reach*scale,a);
          edge.push(p(1.02,0));
          rim.push(p(.91,.24-.11*load));
          const slope=a+[0,-.88,.04,.88][j];
          const soft=(point,angle,c)=>m.vert(point,polar(0,sin(angle),0,cos(angle),slope),c,38);
          lip.push(soft(rim[i],-.55,pearl));
          const thick=.105+.12*load;
          shoulder.push(soft(p(.99,.2+thick),.31,j?snow:pearl));
          crest.push(soft(p(.78,.48+thick+.16*t),1.05-.42*t,snow));
          if (j===2) {
            // Forked sprays peek out from beneath the mantle, not a solid green hem.
            for (const s of signs) {
              const tip=polar(0,y+sag-.14+.08*s*spread,0,r*reach*1.07,a+s*.15);
              face(s<0?pine:spruce,43,p(.73,.28),...(s<0?[tip,edge[i]]:[edge[i],tip]));
            }
          }
        }
        join([[0,y+.49,0]],edge,pine,43);
        join(edge,rim,i=>sin(i*2+k)>.25?spruce:pine,43);
        strip(lip,shoulder);
        strip(shoulder,crest);
        strip(crest,[m.vert([0,top,0],[0,1,0],snow,38)]);
      }
      if (!festive) continue;
      const count=low?12:[24,24,20,20,16,12][k];
      let prev;
      for (let i=0;i<=count;i++) {
        const a=phase+i*tau/count, wave=cos(4*(a-phase));
        const h=y+.36+.16*wave+(low?0:.09*sin(3*a));
        const p=polar(0,h,0,r*(low?.98:.955-.052*wave)+.055,a);
        if (prev) wire(prev,p,.026,gold,39);
        prev=p;
        if (i===count) break;
        if (i%2) gem(...p,.075,light,39);
        else {
          const [x,,z]=p, col=[red,gold,teal,red][(i/2+k)%4];
          if (low) gem(x,h-.13,z,.145,col);
          else bauble(x,h,z,.142+.023*sin(i*3.7+k),col);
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
      for (let i=0;i<10;i++) gem(...polar(0,2.02+.09*sin(i*2),0,.136,i*tau/10),.09,pine,43,.16);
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
      if (!low) {
        // Fracture planes meet at different heights, with frost banked at the foot.
        mid.forEach((p,j)=>{ p[1]+=h*.105*cos(2.3*i+j*PI/3); });
        const foot=row(0,1.42), frost=row(.12,.74);
        frost.forEach((p,j)=>{ p[1]+=.045*sin(7*i+2*j); });
        join(foot,frost,snow,38);
      }
      join(row(0,.83),mid,j=>colors[j],36);
      join(mid,[polar(0,h,0,i?.7:0,a)],j=>j%2?ice:snow,36);
    }
  }

  function arch() {
    for (const s of signs) {
      const x=s*5;
      turn(x,0,low?6:10,[[0,.42],[.46,.32,blue],[.6,.26,gold],[3.39,.14,teal],
        [3.55,.29,gold],[3.95,.24,pine,43],[4.32,0,snow,38]]);
      bow(x,3.46,.25,.47);
      if (!low) {
        bow(x,3.46,-.34,.47);
        for (let i=0;i<30;i++) {
          const p=polar(x,.65+i*.09,0,.22,i*.77);
          gem(...p,.086,i%3?pine:light,i%3?43:39,.16);
        }
      }
    }
    const n=low?16:32;
    for (const tier of [0,1]) {
      let prev;
      for (let i=0;i<=n;i++) {
        const t=i/n, y=3.83+1.58*sin(t*PI)-tier*.68*Math.abs(sin(t*2*PI));
        const p=[10*t-5,y,0];
        if (prev) wire(prev,p,tier?.036:.125,tier?gold:pine,tier?0:43);
        if (tier) {
          const drop=i%2?.14:.31;
          if (!low) block(p[0],y-drop,0,.024,drop,.024,gold);
          gem(p[0],y-(low?.09:drop),0,.101,i%3?light:red,39,.154);
        } else if (!low) {
          gem(p[0],y+.12,0,.24,snow,38,.15);
          for (const s of signs) gem(p[0],y,s*.14,.134,i%4?spruce:red,i%4?43:0);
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

  // A continuous blanket rolls over the ridge and droops over both eaves.
  function roofSnow() {
    let prev;
    for (const x of [-3.55,-3.82,-3.66,-1.4,-.26,0,.26,1.4,3.66,3.82,3.55]) {
      const u=Math.abs(x), end=u===3.55, side=u===3.82;
      const row=[];
      for (let i=-7;i<=7;i++) {
        const edge=Math.abs(i)===7, z=edge?Math.sign(i)*3.035:Math.abs(i)===6?Math.sign(i)*3.14:i*.58;
        const drift=.046*sin(2.7*z+x)+.033*cos(5.1*z-x);
        const lip=side?.067*sin(i*2.2+x):0;
        const drop=edge?.436:Math.abs(i)===6?.175:0;
        const y=(end?5.34:side?5.65:5.84)-.63*u+drift-(end||side?0:drop);
        const nx=Math.sign(x)*(end?.47:side?1:.53), ny=end?-.88:side?.15:.85;
        const nz=Math.abs(i)>=6?Math.sign(i)*1.65:.12*cos(z*3+x), len=Math.hypot(nx,ny,nz);
        row.push(m.vert([x+lip,y,z],[nx/len,ny/len,nz/len],end||edge?pearl:snow,38));
      }
      if (prev) strip(prev,row,false);
      prev=row;
    }
    for (const s of signs) for (let i=0;i<11;i++) {
      const z=-2.7+.54*i+.15*sin(i*7), x=s*(3.65+.025*sin(i*4));
      const h=.15+.36*(.5+.5*cos(i*2.7+s));
      turn(x,z,4,[[3.03-h,0],[3.29,.058+.05*h,ice,36]]);
    }
  }

  function lodge() {
    block(0,0,0,6.3,3.25,5.18,wood,42);
    block(0,0,0,6.47,.44,5.3,navy);
    block(0,2.88,0,6.5,.31,5.34,oak,42);
    // Wide overhanging gables, with a red standing seam fascia and a deep snow blanket.
    for (const s of signs) {
      const gable=[[-3.15,3.25,s*2.59],[3.15,3.25,s*2.59],[0,5.24,s*2.59]];
      face(cream,42,...(s>0?gable:gable.reverse()));
      const angle=s*Math.atan(.63);
      block(s*1.76,4.07,0,6.1,.32,4.26,[.49,.036,.025],42,PI/2,angle);
      if (low) block(s*1.78,4.39,0,6.14,.23,4.31,snow,38,PI/2,angle);
      block(0,3.2,s*2.64,.19,1.98,.15,oak,42);
      block(0,3.54,s*2.72,1.11,1.04,.13,oak,42);
      block(0,3.64,s*2.79,.89,.84,.04,light,39);
      for (const d of signs) {
        block(2.98*d,.36,2.55*s,.24,2.71,.27,oak,42);
        if (!low) block(d*1.52,3.22,s*2.65,.14,1.04,.14,oak,42);
      }
      for (const side of [false,true]) for (const j of signs) {
        const piece=(u,y,z,w,h,d,c,mat=0)=>side?
          block(s*(3.15+z),y,j*1.26+u,d,h,w,c,mat):block(j*1.94+u,y,s*(2.59+z),w,h,d,c,mat);
        piece(0,1,0,1.36,1.54,.16,oak,42);
        piece(0,1.13,.085,1.12,1.28,.042,light,39);
        piece(0,1.11,.123,.073,1.33,.045,oak,42);
        piece(0,1.82,.124,1.16,.07,.046,oak,42);
        piece(0,.94,.1,1.57,.11,.36,snow,38);
        if (!low) for (const d of signs) piece(.77*d,1.04,.03,.23,1.48,.065,red,42);
      }
      if (!low) {
        block(0,3.62,2.83*s,.053,.88,.052,oak,42);
        block(0,4.03,2.83*s,.9,.057,.052,oak,42);
        for (const d of signs) {
          wire([d*.69,3.21,s*2.65],[d*1.5,4.12,s*2.65],.064,oak,42);
          wire([0,5.23,s*2.8],[d*3.49,3.03,s*2.8],.096,oak,42);
        }
      }
      if (!low) for (let j=0;j<21;j++) {
        const x=(j-10)*.33,y=5.18-Math.abs(x)*.63;
        gem(x,y,3.04*s,.078,j%3?light:red,39,.117);
      }
    }
    if (low) block(0,5.38,0,.48,.35,6.16,snow,38);
    else roofSnow();
    block(0,0,2.62,1.29,2.55,.22,oak,42);
    block(0,.08,2.76,1.06,2.31,.1,red,42);
    block(0,1.27,2.83,.63,.79,.05,light,39);
    gem(.36,.94,2.88,.084,gold);
    block(0,0,2.97,1.75,.18,.73,wood,42);
    block(1.83,3.96,-1.23,.74,1.92,.77,wood,42);
    block(1.83,5.77,-1.23,.95,.22,.99,oak,42);
    block(1.83,5.99,-1.23,.97,.16,1,snow,38);
    if (!low) {
      for (let i=0;i<18;i++) gem(.46*sin(tau*i/18),2.64+.44*cos(tau*i/18),2.95,.15,i%4?pine:red,i%4?43:0);
      bow(0,2.3,3.04,.29);
      // Bevel the exposed timber courses, leaving a dark reveal at each joint.
      const course=(h,d)=>[[3.15+d,h,2.59+d],[3.15+d,h,-2.59-d],[-3.15-d,h,-2.59-d],[-3.15-d,h,2.59+d]];
      for (let i=0;i<9;i++) {
        const y=.44+.27*i, depth=.041+.009*sin(i*4);
        const a=course(y+.05,depth), b=course(y+.218,depth);
        join(course(y,.005),a,oak,42);
        join(a,b,i%3?wood:[.36,.139,.062],42);
        join(b,course(y+.265,.005),[.395,.17,.078],42);
      }
      for (const d of signs) block(.34*d,.35,2.815,.035,.86,.025,oak,42);
      block(0,1.67,2.87,.66,.04,.035,oak,42);
      block(0,1.27,2.87,.04,.8,.035,oak,42);
      block(0,.18,3.26,1.77,.045,.16,snow,38);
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
