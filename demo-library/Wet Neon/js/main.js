'use strict';
const App={
  scr:'title',race:null,paused:false,started:false,over:false,score:0,from:null,
  dpr:1,W:1280,H:720,t:0,canvas:null,ctx:null,
  go(s){
    if(s==='garage'&&this.scr!=='garage'){Screens.garage.enter();if(this.scr!=='results')this.from=this.scr==='settings'?null:null;}
    if(s==='settings'&&this.scr!=='settings'&&this.scr!=='results')this.from='hub';
    this.scr=s;Snd.silence();
    Snd.mi=(s==='race'||s==='results')?1:0.4;
    if(s==='hub'||s==='title'){this.race=null;this.over=false;}
  },
  startEvent(i){
    this.race=new Race(EVENTS[i]);this.over=false;this.paused=false;this.scr='race';this.score=0;this.started=true;
    Snd.mi=1;
  },
  restart(){
    const ev=this.race.ev;this.race=new Race(ev);this.race.gt=2.4;
    this.over=false;this.paused=false;this.scr='race';this.score=0;Snd.mi=1;
  },
  pause(on){
    this.paused=on;Snd.silence();
    if(on){Screens.pause.menu.sel=0;this.from='race';}
  },
  update(dt){
    const n=Input.n;
    if(this.scr==='race'||this.scr==='results'){
      const R=this.race;
      if(this.scr==='race'){
        if(this.paused){Screens.pause.update(dt);return;}
        if(n.back||n.pause){Snd.back();this.pause(true);return;}
        if(n.restart){this.restart();return;}
        if((n.ok||n.click)&&R.state==='grid'&&R.gt<2.4){R.gt=2.4;}
      }
      const drive=this.scr==='race'?Input.drive(dt):{steer:0,throttle:0,brake:0,nitro:false,hand:false};
      const steps=Math.min(3,Math.ceil(dt/0.0167));
      for(let i=0;i<steps;i++)R.update(dt/steps,drive);
      this.score=R.score;
      this.audio(R,drive);
      if(this.scr==='race'&&R.player.finished&&R.endT>2.6){
        R.finalize();this.over=true;this.score=R.result.score;
        Screens.results.menu.sel=0;this.go('results');
      }
      if(this.scr==='results')Screens.results.update(dt);
      return;
    }
    const s=Screens[this.scr];if(s)s.update(dt);
  },
  audio(R,drive){
    const p=R.player;
    if(this.paused||this.scr==='results'){Snd.silence();return;}
    let rpm,thr=drive.throttle;
    if(R.state==='grid'){rpm=0.25+0.6*R.revThr;thr=R.revThr;}
    else{
      const r=clamp(p.vf/(p.st.vmax*1.1),0,1),g=r*5,gi=Math.min(4,Math.floor(g)),f=g-gi;
      rpm=clamp(0.3+0.55*f+0.03*gi+0.12*thr,0,1);
    }
    const slip=(Math.abs(p.slip)>90&&p.spd>120)?clamp(Math.abs(p.slip)/320,0,1)*0.25:0;
    Snd.engine(rpm,thr,slip,p.boosting);
  },
  draw(){
    const ctx=this.ctx,W=this.W,H=this.H,dt=this.dt||0.016;
    UI.layout(W,H);
    if(this.scr==='race'||this.scr==='results'){
      Render.world(ctx,this.race,W,H,this.t,this.paused?0:dt);
      HUD.draw(ctx,this.race,W,H,this.t);
      if(this.scr==='results')Screens.results.draw(ctx,W,H,this.t);
      else if(this.paused)Screens.pause.draw(ctx,W,H,this.t);
    }else{
      const s=Screens[this.scr];if(s)s.draw(ctx,W,H,this.t,dt);
    }
  },
  resize(){
    const c=this.canvas;this.dpr=Math.min(2,window.devicePixelRatio||1);
    this.W=Math.max(320,window.innerWidth);this.H=Math.max(240,window.innerHeight);
    c.width=Math.floor(this.W*this.dpr);c.height=Math.floor(this.H*this.dpr);
    UI.bg=null;Render.vig=null;
  }
};

window.rage={
  get started(){return App.started;},
  get over(){return App.over;},
  get score(){return App.score;}
};

(function boot(){
  const c=App.canvas=document.getElementById('c');
  App.ctx=c.getContext('2d');
  Snd.vol=Save.d.vol;Snd.mus=Save.d.music;Snd.mi=0.4;
  Input.init();App.resize();
  addEventListener('resize',()=>App.resize());
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&App.scr==='race'&&!App.paused)App.pause(true);
  });
  [0,1,2].forEach(i=>setTimeout(()=>{try{getTrack(i);}catch(e){console.error(e);}},400+i*500));
  let last=performance.now();
  function frame(now){
    requestAnimationFrame(frame);
    try{
      const dt=Math.min(0.05,Math.max(0,(now-last)/1000));last=now;
      App.dt=dt;App.t+=dt;
      try{Input.update(dt);App.update(dt);}catch(e){console.error(e);}
      try{App.draw();}catch(e){console.error(e);try{App.ctx.restore();}catch(e2){}}
    }catch(e){console.error(e);}
    try{Input.end();}catch(e){}
  }
  requestAnimationFrame(frame);
})();
