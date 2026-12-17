'use strict';
const NEON=['#ff2fa8','#19e6ff','#9b5cff','#ffb300','#35ff9a','#ff4d4d'];
const SIGNS=['RAMEN','HOTEL','BAR','24H','ARCADE','GARAGE','KARAOKE','CLUB','NOODLE','SUSHI','TAXI','MOTEL'];
const TRACKDEFS=[
  {name:'HARBOR LOOP',scale:1.8,width:300,seed:11,kerbA:'#ff2fa8',kerbB:'#f4f7ff',
   pts:[[0,0],[1400,-100],[2800,0],[3600,500],[3500,1300],[2600,1700],[1800,1500],[1200,2000],[300,2100],[-500,1600],[-700,800],[-500,200]]},
  {name:'DOWNTOWN SPIRAL',scale:1.55,width:290,seed:27,kerbA:'#19e6ff',kerbB:'#f4f7ff',
   pts:[[0,0],[900,-200],[1700,-500],[2500,-300],[2700,300],[2000,600],[1300,500],[900,900],[1300,1400],[2200,1500],[2900,1900],[2400,2500],[1300,2600],[400,2300],[-300,1700],[-100,1000],[-600,500],[-500,100]]},
  {name:'SKYLINE RING',scale:1.3,width:310,seed:43,kerbA:'#ffb300',kerbB:'#f4f7ff',
   pts:[[0,0],[1500,-100],[3000,-100],[4200,0],[4900,500],[4600,1200],[3800,1300],[3300,900],[2700,900],[2400,1500],[3000,2000],[3900,2200],[3900,2900],[2800,3200],[1200,3100],[-300,2900],[-1000,2200],[-900,1200],[-800,400]]}
];
const _tc={};
function getTrack(i){if(!_tc[i])_tc[i]=buildTrack(TRACKDEFS[i],i);return _tc[i];}
function crPt(a,b,c,d,t){
  const t2=t*t,t3=t2*t;
  return [0.5*((2*b[0])+(-a[0]+c[0])*t+(2*a[0]-5*b[0]+4*c[0]-d[0])*t2+(-a[0]+3*b[0]-3*c[0]+d[0])*t3),
          0.5*((2*b[1])+(-a[1]+c[1])*t+(2*a[1]-5*b[1]+4*c[1]-d[1])*t2+(-a[1]+3*b[1]-3*c[1]+d[1])*t3)];
}
function buildTrack(def,id){
  const rng=mulberry(def.seed);
  const P=def.pts.map(p=>[p[0]*def.scale,p[1]*def.scale]);const n=P.length;const dense=[];
  for(let i=0;i<n;i++){
    const a=P[(i-1+n)%n],b=P[i],c=P[(i+1)%n],d=P[(i+2)%n];
    for(let k=0;k<32;k++)dense.push(crPt(a,b,c,d,k/32));
  }
  const m=dense.length;const cum=[0];
  for(let i=1;i<=m;i++){const a=dense[i-1],b=dense[i%m];cum.push(cum[i-1]+Math.hypot(b[0]-a[0],b[1]-a[1]));}
  const total=cum[m];const N=Math.round(total/26);const ds=total/N;
  const p=[];let j=0;
  for(let i=0;i<N;i++){
    const s=i*ds;while(j<m-1&&cum[j+1]<s)j++;
    const f=(s-cum[j])/((cum[j+1]-cum[j])||1);const a=dense[j],b=dense[(j+1)%m];
    p.push({x:a[0]+(b[0]-a[0])*f,y:a[1]+(b[1]-a[1])*f});
  }
  for(let i=0;i<N;i++){
    const a=p[(i-1+N)%N],b=p[(i+1)%N],q=p[i];
    q.th=Math.atan2(b.y-a.y,b.x-a.x);q.tx=Math.cos(q.th);q.ty=Math.sin(q.th);q.nx=-q.ty;q.ny=q.tx;
  }
  const kr=[];for(let i=0;i<N;i++)kr.push(wrapA(p[(i+1)%N].th-p[(i-1+N)%N].th)/(2*ds));
  const k=[];for(let i=0;i<N;i++){let s=0;for(let q=-3;q<=3;q++)s+=kr[(i+q+N)%N];k.push(s/7);}
  const half=def.width/2;
  const path=new Path2D();path.moveTo(p[0].x,p[0].y);for(let i=1;i<N;i++)path.lineTo(p[i].x,p[i].y);path.closePath();
  const chunks=[],CK=10;
  for(let s=0;s<N;s+=CK){
    const pa=new Path2D(),e=Math.min(N,s+CK);pa.moveTo(p[s].x,p[s].y);
    for(let i=s+1;i<=e;i++)pa.lineTo(p[i%N].x,p[i%N].y);
    const mid=p[Math.min(N-1,s+(CK>>1))];
    chunks.push({path:pa,x:mid.x,y:mid.y,r:CK*ds*0.6,off:(s*ds)%72});
  }
  let minx=1e9,miny=1e9,maxx=-1e9,maxy=-1e9;
  for(const q of p){minx=Math.min(minx,q.x);maxx=Math.max(maxx,q.x);miny=Math.min(miny,q.y);maxy=Math.max(maxy,q.y);}
  // lamps
  const lamps=[];
  for(let i=0;i<N;i+=9){
    const side=((i/9)&1)?1:-1,q=p[i],c=(i/9)%5;
    lamps.push({x:q.x+q.nx*side*(half+44),y:q.y+q.ny*side*(half+44),gx:q.x+q.nx*side*(half-70),gy:q.y+q.ny*side*(half-70),col:c===0?NEON[1]:c===2?NEON[0]:'#ffd9a0'});
  }
  // chevrons on outside of corners
  const chev=[];
  for(let i=0;i<N;i+=5){
    if(Math.abs(k[i])>0.0016){
      const sg=Math.sign(k[i]),q=p[i];
      chev.push({x:q.x-q.nx*sg*(half+30),y:q.y-q.ny*sg*(half+30),a:Math.atan2(q.ny*sg,q.nx*sg)});
    }
  }
  // puddles
  const pud=[];
  for(let i=0;i<Math.floor(N/16);i++){
    const idx=Math.floor(rng()*N);if(idx<14||idx>N-14)continue;
    const q=p[idx],off=(rng()-0.5)*half*1.2;
    pud.push({x:q.x+q.nx*off,y:q.y+q.ny*off,a:q.th,w:70+rng()*70,h:40+rng()*30,ph:rng()*6});
  }
  // buildings
  const bld=[],refl=[],cell=300,mg=1500;
  const hp2=(half+150+70)*(half+150+70);
  for(let cx=minx-mg;cx<maxx+mg;cx+=cell){
    for(let cy=miny-mg;cy<maxy+mg;cy+=cell){
      const bx=cx+cell/2+(rng()-0.5)*50,by=cy+cell/2+(rng()-0.5)*50;
      let bd=1e18,bi=0;
      for(let i=0;i<N;i+=3){const dx=bx-p[i].x,dy=by-p[i].y,d2=dx*dx+dy*dy;if(d2<bd){bd=d2;bi=i;}}
      const r1=rng(),r2=rng(),r3=rng(),r4=rng(),r5=rng(),r6=rng();
      if(bd<hp2||bd>1200*1200||r1<0.14)continue;
      const w=130+r2*110,h=130+r3*110,d=Math.sqrt(bd);
      if(d<half+110+Math.max(w,h)*0.55)continue;
      const col=NEON[Math.floor(r4*6)];
      const det=[];for(let q=0;q<5;q++)det.push({x:(rng()-0.5)*0.7,y:(rng()-0.5)*0.7,w:0.1+rng()*0.14,h:0.1+rng()*0.14});
      const b={x:bx,y:by,w,h,hk:0.04+r5*0.1,col,roof:Math.floor(r6*3),det,sign:rng()<0.4?SIGNS[Math.floor(rng()*SIGNS.length)]:null,rot:rng()<0.5?0:Math.PI/2,tone:Math.floor(rng()*3)};
      bld.push(b);
      if(d<half+260){
        const q=p[bi],side=((bx-q.x)*q.nx+(by-q.y)*q.ny)>0?1:-1;
        refl.push({x:q.x+q.nx*side*half*0.45,y:q.y+q.ny*side*half*0.45,a:q.th+Math.PI/2,col,ph:rng()*6});
      }
    }
  }
  const T={id,name:def.name,def,N,ds,p,k,half,chunks,w:def.width,path,minx,miny,maxx,maxy,bw:maxx-minx,bh:maxy-miny,lamps,chev,pud,bld,refl,length:total};
  T.locate=function(c){
    const WIN=24;let bi=c.idx,bd=1e18;
    for(let q=-WIN;q<=WIN;q++){
      const i=(c.idx+q+N)%N,pp=p[i],dx=c.x-pp.x,dy=c.y-pp.y,d2=dx*dx+dy*dy;
      if(d2<bd){bd=d2;bi=i;}
    }
    let dl=bi-c.idx;if(dl>N/2)dl-=N;else if(dl<-N/2)dl+=N;
    const pp=p[bi],dx=c.x-pp.x,dy=c.y-pp.y;
    c.d=dx*pp.nx+dy*pp.ny;
    const fr=clamp((dx*pp.tx+dy*pp.ty)/ds,-0.5,0.5);
    c.un+=dl;c.idx=bi;c.prog=c.un+fr;c.th=pp.th;
  };
  T.inPuddle=function(x,y){
    for(const u of pud){
      const dx=x-u.x,dy=y-u.y;if(dx*dx+dy*dy>u.w*u.w*1.2)continue;
      const cs=Math.cos(u.a),sn=Math.sin(u.a),a=dx*cs+dy*sn,b=-dx*sn+dy*cs;
      if((a*a)/(u.w*u.w)+(b*b)/(u.h*u.h)<1)return true;
    }
    return false;
  };
  return T;
}
