'use strict';
const TIERS=[
  {name:'ROOKIE',skill:0.88,lv:0,mult:1,laps:3,col:'#35ff9a'},
  {name:'PRO',skill:0.96,lv:2,mult:2,laps:3,col:'#ffb300'},
  {name:'LEGEND',skill:1.03,lv:4,mult:3.4,laps:4,col:'#ff2fa8'}
];
const EVENTS=[];
for(let t=0;t<3;t++)for(let k=0;k<3;k++)EVENTS.push({id:t*3+k,track:k,tier:t,laps:TIERS[t].laps});
const evName=e=>TRACKDEFS[e.track].name+' - '+TIERS[e.tier].name;
function unlocked(i){if(i===0)return true;const e=Save.d.events[i-1];return !!(e&&e.place<=3);}
function nextEvent(){
  for(let i=0;i<EVENTS.length;i++){const e=Save.d.events[i];if(unlocked(i)&&!(e&&e.place<=3))return i;}
  return EVENTS.length-1;
}

class Race{
  constructor(ev){
    this.ev=ev;const T=this.track=getTrack(ev.track);this.laps=ev.laps;
    this.state='grid';this.gt=0;this.t=0;this.goT=9;
    this.talk=[];this.talkCool=0;this.cars=[];this.parts=[];this.skids=[];this.sk=0;this.pops=[];
    this.shake=0;this.flash=0;this.score=0;this.driftPts=0;this.driftChain=0;this.driftRun=0;this.driftGap=9;
    this.overtakes=0;this.endT=0;this.finishCount=0;this.result=null;this.revThr=0;this.rank=6;this.lastRank=6;
    this.cam={x:0,y:0,sf:0};this.z=0.8;this.sx=0;this.sy=0;this.hitCool=0;
    const sv=Save.d,N=T.N;
    const line=sv.lines[ev.track];
    this.myLine=(line&&line.length===N)?line:null;
    this.line=new Array(N).fill(0);
    this.rivals=RIVALS.filter((r,i)=>i!==ev.id%6);
    const tier=TIERS[ev.tier];
    this.rivals.forEach((rv,i)=>{
      const lv=tier.lv;
      const up={engine:Math.min(5,lv+(i%2)),tires:Math.min(5,lv+((i+1)%2)),nitro:Math.min(5,lv+(i%3===0?1:0)),handling:Math.min(5,lv+(i%2))};
      const ch=ev.tier===0?'hatch':(i%2?'muscle':(ev.tier===2?'proto':'hatch'));
      const c=this.mk(i,carStats(up,ch),rv.col,rv.col,rv.name);
      c.ai={rv,skill:tier.skill*rv.skill+Math.min(0.05,(sv.rivals[rv.key]||0)*0.01)+(i-2)*0.006,lane:(i&1?1:-1)*40,tgtOff:c.d,startDelay:Math.random()*0.35};
      this.cars.push(c);
    });
    const pc=this.mk(5,carStats(sv.up,sv.chassis),PAINTS[sv.paint%PAINTS.length],PAINTS[sv.glow%PAINTS.length],'YOU');
    pc.nitro=0.4;this.player=pc;this.cars.push(pc);
    this.cam.x=pc.x;this.cam.y=pc.y;
    this.cars.forEach(c=>{if(c.ai)c.nitro=0.5;});
  }
  mk(slot,st,body,glow,name){
    const T=this.track,N=T.N,row=slot>>1,side=(slot&1)?1:-1;
    const idx=N-3-row*4,p=T.p[idx];
    return {x:p.x+p.nx*side*55,y:p.y+p.ny*side*55,a:p.th,vx:0,vy:0,steer:0,st,body,glow,name,idx,un:idx-N,prog:idx-N,d:side*55,th:p.th,
      nitro:0.5,boosting:false,draft:false,wet:0,gripMul:0.86,lapSeen:0,lapTimes:[],lapStart:0,finished:false,finishT:0,place:0,stuck:0,
      braking:false,slip:0,spd:0,vf:0,hf:0,rough:false,ai:null,lx:0,ly:0};
  }
  say(c,kind){
    if(!c||!c.ai||!c.ai.rv||!TALK[c.ai.rv.key]||this.talkCool>0)return;
    const L=TALK[c.ai.rv.key][kind];if(!L)return;
    this.talk=this.talk.filter(q=>q.car!==c);
    this.talk.push({car:c,text:L[Math.floor(Math.random()*L.length)],t:0});
    this.talkCool=1.2;
  }
  pop(text,col){this.pops.push({text,col:col||'#ffffff',t:0});if(this.pops.length>4)this.pops.shift();}
  emit(x,y,vx,vy,life,size,col,kind){
    if(this.parts.length>650)return;
    this.parts.push({x,y,vx,vy,life,max:life,size,col,kind});
  }
  update(dt,drive){
    const T=this.track,N=T.N;
    if(this.state==='grid'){
      const g0=this.gt;this.gt+=dt;
      this.revThr+=(drive.throttle-this.revThr)*Math.min(1,dt*6);
      const c0=Math.floor((g0-2.4)/0.9),c1=Math.floor((this.gt-2.4)/0.9);
      if(this.gt>=2.4&&c1!==c0&&c1>=0&&c1<3)Snd.count();
      if(this.gt>=5.1){this.state='race';this.t=0;this.goT=0;Snd.go();this.say(this.cars[Math.floor(Math.random()*5)],'start');}
    }else{this.t+=dt;this.goT+=dt;}
    const racing=this.state==='race';
    const idle={steer:0,throttle:0,brake:0,nitro:false,hand:false};
    const pl=this.player;
    this.hitCool-=dt;
    // slipstream
    for(const c of this.cars){
      c.draft=false;
      const cs=Math.cos(c.a),sn=Math.sin(c.a);
      for(const o of this.cars){
        if(o===c||o.spd<180)continue;
        const dx=o.x-c.x,dy=o.y-c.y,f=dx*cs+dy*sn,l=-dx*sn+dy*cs;
        if(f>40&&f<230&&Math.abs(l)<34){c.draft=true;break;}
      }
    }
    for(const c of this.cars){
      let inp=idle;
      if(racing){
        if(c===pl&&!c.finished)inp=drive;
        else if(c.ai)inp=aiControl(c,this,dt);
      }
      c.wet+=((T.inPuddle(c.x,c.y)?1:0)-c.wet)*Math.min(1,dt*8);
      c.gripMul=0.86*(1-0.5*c.wet);
      if(c.ai&&racing)c.nitro=Math.min(1,c.nitro+dt*0.03);
      const wasB=c.boosting;
      stepCar(c,inp,dt);
      if(c===pl&&c.boosting&&!wasB)Snd.nitro();
      T.locate(c);
      this.constrain(c,dt);
      if(c===pl&&racing&&c.prog>0&&!c.finished){const q=this.line;q[c.idx]=Math.round(c.d);}
      // laps and finish
      const lapNow=Math.floor(c.prog/N)+1;
      if(lapNow>c.lapSeen&&c.prog>=0){
        c.lapSeen=lapNow;
        if(lapNow>=2&&lapNow<=this.laps){
          c.lapTimes.push(this.t-c.lapStart);c.lapStart=this.t;
          if(c===pl){this.pop('LAP '+lapNow+' / '+this.laps,'#19e6ff');Snd.lap();}
        }
      }
      if(!c.finished&&c.prog>=this.laps*N)this.finish(c);
      // stuck recovery
      if(racing&&c.spd<30&&!c.finished)c.stuck+=dt;else c.stuck=0;
      if(c.stuck>2.6){
        const p=T.p[c.idx];c.x=p.x;c.y=p.y;c.a=p.th;c.vx=c.vy=0;c.stuck=0;c.steer=0;
        if(c===pl)this.pop('BACK ON TRACK','#ffb300');
      }
      // effects
      this.carFx(c,dt,racing);
    }
    // car collisions
    for(let i=0;i<this.cars.length;i++)for(let j=i+1;j<this.cars.length;j++){
      const a=this.cars[i],b=this.cars[j];
      if(Math.abs(a.x-b.x)>90||Math.abs(a.y-b.y)>90)continue;
      this.collide(a,b);
    }
    // ranking
    this.order=this.cars.slice().sort((a,b)=>{
      if(a.finished!==b.finished)return a.finished?-1:1;
      return a.finished?a.finishT-b.finishT:b.prog-a.prog;
    });
    this.rank=this.order.indexOf(pl)+1;
    if(racing&&!pl.finished){
      if(this.rank<this.lastRank&&this.t>2){
        this.overtakes++;const o=this.order[this.rank];
        this.pop('PASSED '+(o?o.name:'')+'  +150','#35ff9a');Snd.pass();pl.nitro=Math.min(1,pl.nitro+0.12);
        this.say(o,'pass');
      }else if(this.rank>this.lastRank&&this.t>2){this.say(this.order[this.rank-2],'taunt');}
      this.lastRank=this.rank;
    }
    // drift scoring
    this.driftGap+=dt;
    if(racing&&!pl.finished&&Math.abs(pl.slip)>110&&pl.spd>200&&!pl.rough){
      this.driftChain+=dt;this.driftGap=0;
      const mult=1+Math.floor(this.driftChain/1.5);
      const pts=Math.abs(pl.slip)*0.06*dt*mult*3;
      this.driftPts+=pts;this.driftRun+=pts;pl.nitro=Math.min(1,pl.nitro+dt*0.11);
    }else if(this.driftGap>0.8){this.driftChain=0;this.driftRun=0;}
    this.score=Math.floor(Math.max(0,pl.prog)*1.5+this.driftPts+this.overtakes*150+(pl.finished?(7-pl.place)*300:0));
    // after player finishes
    if(pl.finished){
      if(!pl.ai)pl.ai={rv:{habit:'none'},skill:0.7,lane:0,tgtOff:pl.d,startDelay:0};
      this.endT+=dt;
    }
    // camera
    const cam=this.cam,k=1-Math.exp(-dt*5);
    cam.x+=(pl.x+pl.vx*0.32-cam.x)*k;cam.y+=(pl.y+pl.vy*0.32-cam.y)*k;
    cam.sf+=(clamp(pl.spd/pl.st.vmax,0,1.15)-cam.sf)*Math.min(1,dt*3);
    this.shake=Math.max(0,this.shake-dt*2.6);this.flash=Math.max(0,this.flash-dt*2.2);
    this.talkCool-=dt;
    for(const q of this.talk)q.t+=dt;
    this.talk=this.talk.filter(q=>q.t<3);
    for(const p of this.pops)p.t+=dt;
    this.pops=this.pops.filter(p=>p.t<1.8);
    // particles
    for(const p of this.parts){
      p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;
      const dr=Math.exp(-(p.kind==='spark'?1.5:2.5)*dt);p.vx*=dr;p.vy*=dr;
    }
    this.parts=this.parts.filter(p=>p.life>0);
  }
  carFx(c,dt,racing){
    const cs=Math.cos(c.a),sn=Math.sin(c.a),L=c.st.len;
    const rx=c.x-cs*L*0.4,ry=c.y-sn*L*0.4;
    // wet spray
    if(c.spd>220&&Math.random()<dt*34){
      const s=(Math.random()<0.5?-1:1)*c.st.wid*0.4;
      this.emit(rx-sn*s,ry+cs*s,-c.vx*0.15+(Math.random()-0.5)*60,-c.vy*0.15+(Math.random()-0.5)*60,0.45,3+Math.random()*3,'#bcd8ff','spray');
    }
    if(c.boosting&&Math.random()<dt*70)this.emit(rx,ry,-cs*180+(Math.random()-0.5)*80,-sn*180+(Math.random()-0.5)*80,0.3,14,'#4aa8ff','boost');
    // skids
    if(Math.abs(c.slip)>95&&c.spd>150&&!c.rough){
      const nx=-sn,ny=cs,hw=c.st.wid*0.38;
      for(const s of [-1,1]){
        const x=rx+nx*hw*s,y=ry+ny*hw*s;
        if(c.lx!==0){
          if(this.skids.length<520)this.skids.push({x1:c.lx+s*0,y1:c.ly,x2:x,y2:y,s});
          else{this.skids[this.sk%520]={x1:c.lx,y1:c.ly,x2:x,y2:y,s};this.sk++;}
        }
        c.lx=x;c.ly=y;break;
      }
      if(c.spd>150&&Math.random()<dt*20)this.emit(rx,ry,(Math.random()-0.5)*40,(Math.random()-0.5)*40,0.6,10,'#9aa8c8','smoke');
    }else{c.lx=0;}
  }
  constrain(c,dt){
    const T=this.track,p=T.p[c.idx],half=T.half,lim=half+6;
    const ad=Math.abs(c.d);
    c.rough=ad>half-8;
    if(ad>lim){
      const s=Math.sign(c.d),over=ad-lim;
      c.x-=p.nx*s*over;c.y-=p.ny*s*over;c.d=s*lim;
      const vn=c.vx*p.nx+c.vy*p.ny;
      if(vn*s>0){
        c.vx-=p.nx*vn*1.35;c.vy-=p.ny*vn*1.35;c.vx*=0.94;c.vy*=0.94;
        const mag=Math.min(1,Math.abs(vn)/380);
        this.hitFx(c,c.x+p.nx*s*14,c.y+p.ny*s*14,mag,-p.nx*s,-p.ny*s,c===this.player);
        const fw=(c.vx*p.tx+c.vy*p.ty)>=0?p.th:p.th+Math.PI;
        c.a+=wrapA(fw-c.a)*0.18;
      }
    }
    if(c.rough){const k=Math.exp(-0.6*dt);c.vx*=k;c.vy*=k;}
  }
  hitFx(c,x,y,mag,nx,ny,player){
    if(mag<0.05)return;
    c.hf=Math.max(c.hf,mag);
    const n=Math.floor(4+mag*14);
    for(let i=0;i<n;i++){
      const a=Math.atan2(ny,nx)+(Math.random()-0.5)*2.2,s=120+Math.random()*380*mag+80;
      this.emit(x,y,Math.cos(a)*s,Math.sin(a)*s,0.25+Math.random()*0.4,2+Math.random()*2,Math.random()<0.5?'#ffd27a':'#fff4c8','spark');
    }
    if(player){
      this.shake=Math.max(this.shake,mag*0.9);this.flash=Math.max(this.flash,mag*0.3);
      if(this.hitCool<=0){Snd.crash(mag);Input.rumble(mag);this.hitCool=0.12;}
      this.driftChain=0;this.driftRun=0;
    }
  }
  collide(a,b){
    const ax=Math.cos(a.a),ay=Math.sin(a.a),bx=Math.cos(b.a),by=Math.sin(b.a);
    const ra=a.st.wid*0.5+3,rb=b.st.wid*0.5+3,oa=a.st.len*0.26,ob=b.st.len*0.26;
    for(const sa of [-1,1])for(const sb of [-1,1]){
      const pax=a.x+ax*oa*sa,pay=a.y+ay*oa*sa,pbx=b.x+bx*ob*sb,pby=b.y+by*ob*sb;
      let dx=pbx-pax,dy=pby-pay;const d2=dx*dx+dy*dy,r=ra+rb;
      if(d2<r*r&&d2>0.0001){
        const d=Math.sqrt(d2);dx/=d;dy/=d;const pen=r-d;
        a.x-=dx*pen*0.5;a.y-=dy*pen*0.5;b.x+=dx*pen*0.5;b.y+=dy*pen*0.5;
        const vr=(b.vx-a.vx)*dx+(b.vy-a.vy)*dy;
        if(vr<0){
          const j=-(1.3)*vr*0.5;a.vx-=dx*j;a.vy-=dy*j;b.vx+=dx*j;b.vy+=dy*j;
          if(-vr>50){
            const mag=Math.min(1,-vr/320),mx=(pax+pbx)/2,my=(pay+pby)/2;
            a.hf=Math.max(a.hf,mag);b.hf=Math.max(b.hf,mag);
            for(let i=0;i<4+mag*8;i++){const an=Math.random()*6.28,s=100+Math.random()*250;this.emit(mx,my,Math.cos(an)*s,Math.sin(an)*s,0.3,2.5,'#ffe9a8','spark');}
            if(a===this.player||b===this.player){
              this.say(a===this.player?b:a,'hit');
              this.shake=Math.max(this.shake,mag*0.7);
              if(this.hitCool<=0){Snd.crash(mag*0.8);Input.rumble(mag*0.7);this.hitCool=0.12;}
              this.driftChain=0;this.driftRun=0;
            }
          }
        }
      }
    }
  }
  finish(c){
    c.finished=true;c.finishT=this.t;this.finishCount++;c.place=this.finishCount;
    c.lapTimes.push(this.t-c.lapStart);
    if(c===this.player){
      this.pop('FINISH  '+ORD[c.place-1],c.place<=3?'#ffd23f':'#ff6b8a');
      if(c.place<=3)Snd.win();else Snd.lose();
    }
  }
  finalize(){
    if(this.result)return this.result;
    const sv=Save.d,ev=this.ev,pl=this.player,place=pl.place||this.rank;
    const prev=sv.events[ev.id];
    const rank=this.order||this.cars;
    const beaten=[];
    for(const c of this.cars){
      if(c===pl||!c.ai)continue;
      const cp=c.finished?c.place:99;
      if(cp>place){beaten.push(c.name);sv.rivals[c.ai.rv.key]=(sv.rivals[c.ai.rv.key]||0)+1;}
    }
    const base=[1500,900,520,260,140,70][clamp(place,1,6)-1]*TIERS[ev.tier].mult*[1,1.15,1.3][ev.track];
    const rep=(prev&&prev.place<=3)?0.6:1;
    const cash=Math.round((base*rep+this.driftPts*0.25+this.overtakes*60)/10)*10;
    const best=pl.lapTimes.length?Math.min.apply(null,pl.lapTimes):0;
    const wasUnl=ev.id+1<EVENTS.length&&unlocked(ev.id+1);
    const e=prev||{place:99,time:0,bestLap:0};
    e.place=Math.min(e.place,place);
    if(!e.time||pl.finishT<e.time)e.time=pl.finishT;
    if(best&&(!e.bestLap||best<e.bestLap))e.bestLap=best;
    sv.events[ev.id]=e;
    sv.cash+=cash;sv.races++;sv.best=Math.max(sv.best||0,this.score);
    if(this.line.some(v=>v!==0))sv.lines[ev.track]=this.line;
    Save.write();
    const unl=!wasUnl&&ev.id+1<EVENTS.length&&unlocked(ev.id+1);
    this.result={place,time:pl.finishT,bestLap:best,cash,beaten,unlock:unl,score:this.score,drift:Math.floor(this.driftPts),overtakes:this.overtakes};
    return this.result;
  }
}
