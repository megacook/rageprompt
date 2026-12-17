'use strict';
const RIVALS=[
  {key:'viper',name:'VIPER',col:'#2cff8a',habit:'blocker',skill:1.0,tag:'BLOCKER',desc:'Cuts across your lane when you sit behind him.',tip:'Fake one side, then go the other.'},
  {key:'kaze',name:'KAZE',col:'#ffb020',habit:'late',skill:1.0,tag:'LATE BRAKER',desc:'Brakes late and runs wide. Pass on the inside.',tip:'Dive inside as he runs wide.'},
  {key:'echo',name:'ECHO',col:'#b46bff',habit:'mirror',skill:1.0,tag:'MIRROR',desc:'Copies YOUR racing line from last race. Change it.',tip:'Take a different line every race.'},
  {key:'razor',name:'RAZOR',col:'#19e6ff',habit:'draft',skill:1.0,tag:'SLINGSHOT',desc:'Tucks in your slipstream, then slingshots past.',tip:'Do not leave him a straight to pass.'},
  {key:'bull',name:'BULL',col:'#ff4d4d',habit:'ram',skill:1.0,tag:'RAMMER',desc:'Rams you when side by side. Keep a gap.',tip:'Never run door to door with him.'},
  {key:'nova',name:'NOVA',col:'#ff4fd8',habit:'front',skill:1.0,tag:'FRONTRUNNER',desc:'Flies off at the start, fades each lap.',tip:'Stay close and be patient.'}
];

const TALK={
  viper:{start:['Stay behind me. Everyone does.','Try and get past, rookie.'],taunt:['Too slow!','Nice view of my bumper?'],pass:['Lucky move.','Enjoy it while it lasts.'],hit:['My lane. Mine!','Watch the paint!']},
  kaze:{start:['I brake when I feel like it.','Last one to the corner loses.'],taunt:['Blink and you miss me!','Braking is for losers!'],pass:['I let you have that.','Corner is mine next.'],hit:['Hey! Racing line!','Not the door!']},
  echo:{start:['I know every move you make.','Your line, my race.'],taunt:['Same line as last time.','Predictable.'],pass:['Learn a new line!','You taught me that.'],hit:['I saw that coming.','Copy this!']},
  razor:{start:['I will sit on your bumper.','Hope you like my headlights.'],taunt:['Slingshot!','Thanks for the tow!'],pass:['Tricky. I will be back.','Already in your draft again.'],hit:['Careful, I am right here.','Back off, slipstream thief.']},
  bull:{start:['Paint is for sharing.','Hope your insurance is paid.'],taunt:['Move over!','Out of my way!'],pass:['Next corner, you are mine.','I will find you.'],hit:['BOOM!','Door to door, baby!']},
  nova:{start:['See you at the finish!','Catch me if you can!'],taunt:['Too slow, rookie!','Dust!'],pass:['I just got started!','Not for long!'],hit:['Hey, I am in a hurry!','Rude!']}
};
function aiControl(c,R,dt){
  const T=R.track,N=T.N,ai=c.ai,hb=ai.rv.habit,pl=R.player;
  const spd=c.spd;
  let sk=ai.skill;
  const rel=c.prog-pl.prog;
  if(!c.finished){if(rel>30)sk*=0.965;else if(rel<-30)sk*=1.035;}
  if(hb==='front')sk*=1.06-0.12*clamp(c.prog/(R.laps*N),0,1);
  if(c.finished)sk=0.7;
  const half=T.half,lim=half-48;
  const kn=T.k[(c.idx+4)%N],kf=T.k[(c.idx+22)%N];
  let want=ai.lane;
  if(Math.abs(kn)>0.0013)want=Math.sign(kn)*lim*0.78;
  else if(Math.abs(kf)>0.0013)want=-Math.sign(kf)*lim*0.7;
  const straight=Math.abs(kn)<0.001;
  let target=null;
  if(!c.finished){
    if(hb==='blocker'&&rel>0&&rel<20&&straight)want=want*0.3+clamp(pl.d,-lim,lim)*0.7;
    else if(hb==='mirror'&&R.myLine)want=clamp(R.myLine[(c.idx+8)%N],-lim,lim);
    else if(hb==='ram'&&Math.abs(rel)<8&&Math.abs(c.d-pl.d)<150){want=clamp(pl.d,-lim,lim);if(Math.hypot(pl.x-c.x,pl.y-c.y)<130)target=pl;}
    else if(hb==='draft'&&rel<0&&rel>-26)want=clamp(pl.d,-lim,lim);
  }
  if(hb!=='ram'){
    for(const o of R.cars){
      if(o===c)continue;
      if(o===pl&&(hb==='blocker'||hb==='draft'))continue;
      const dp=o.prog-c.prog;
      if(dp>0.3&&dp<7&&Math.abs(o.d-ai.tgtOff)<46){want=clamp(o.d+(c.d>=o.d?1:-1)*58,-lim,lim);break;}
    }
  }
  ai.tgtOff+=(want-ai.tgtOff)*Math.min(1,dt*(hb==='blocker'?5:3.2));
  const L=5+Math.floor(spd/75),q=T.p[(c.idx+L)%N];
  let tx=q.x+q.nx*ai.tgtOff,ty=q.y+q.ny*ai.tgtOff;
  if(target){tx=target.x;ty=target.y;}
  const diff=wrapA(Math.atan2(ty-c.y,tx-c.x)-c.a);
  const steer=clamp(diff*2.4,-1,1);
  // speed
  const aLat=480*sk*(hb==='late'?1.14:1)*(c.finished?0.6:1);
  let vt=c.st.vmax*(0.9+0.1*Math.min(1.05,sk))*(c.boosting?1.1:1);
  const b=c.st.brake*0.55*(hb==='late'?1.5:1);
  for(let j=2;j<=18;j+=2){
    const kk=Math.abs(T.k[(c.idx+j)%N])+1e-5,vj=Math.sqrt(aLat/kk);
    const allow=Math.sqrt(vj*vj+2*b*j*T.ds);
    if(allow<vt)vt=allow;
  }
  if(Math.abs(c.d)>half-20)vt*=0.75;
  let throttle=clamp((vt-spd)/45+0.15,0,1),brake=spd>vt+14?clamp((spd-vt)/60,0,1):0;
  if(brake>0)throttle=0;
  if(R.t<ai.startDelay)throttle=0;
  // nitro
  let nitro=false;
  const flat=Math.abs(kn)<0.0007&&Math.abs(kf)<0.0007;
  if(!c.finished&&flat&&spd<c.st.vmax*0.98){
    if(hb==='draft')nitro=c.nitro>0.3&&rel<0&&rel>-18;
    else nitro=c.boosting?c.nitro>0.05:c.nitro>0.9;
  }
  return {steer,throttle,brake,nitro,hand:false};
}
