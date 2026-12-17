'use strict';
function toggleFS(){
  try{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen();}catch(e){}
}
function volItems(){
  return [
    {label:'SOUND VOLUME',kind:'slider',min:0,max:1,step:0.05,get:()=>Save.d.vol,set:v=>{Save.d.vol=v;Snd.setVol(v,Save.d.music);Save.write();}},
    {label:'MUSIC VOLUME',kind:'slider',min:0,max:1,step:0.05,get:()=>Save.d.music,set:v=>{Save.d.music=v;Snd.setVol(Save.d.vol,v);Save.write();}},
    {label:'FULL SCREEN',val:document.fullscreenElement?'ON':'OFF',on:toggleFS}
  ];
}
function head(ctx,title,sub){
  UI.glow(ctx,title,70,70,50,'#19e6ff','left');
  if(sub)UI.text(ctx,sub,72,112,18,'#8fa3d9','left',700);
  UI.text(ctx,money(Save.d.cash),1210,64,34,'#ffd23f','right');
  UI.text(ctx,'CASH',1210,92,13,'#8fa3d9','right',800);
}

const Screens={};

Screens.title={
  update(dt){
    if(Input.n.ok||Input.n.click){
      Snd.okk();App.started=true;
      if(Save.d.races===0)App.startEvent(0);else App.go('hub');
    }
  },
  draw(ctx,W,H,t,dt){
    UI.backdrop(ctx,W,H,t,dt);UI.begin(ctx);
    const g=ctx.createLinearGradient(300,0,980,0);g.addColorStop(0,'#19e6ff');g.addColorStop(1,'#ff2fa8');
    ctx.font='italic 900 170px '+FONT;ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
    try{ctx.letterSpacing='6px';}catch(e){}
    ctx.strokeStyle='rgba(255,47,168,0.18)';ctx.lineWidth=46;ctx.strokeText('WET NEON',640,150);
    ctx.strokeStyle='rgba(25,230,255,0.4)';ctx.lineWidth=14;ctx.strokeText('WET NEON',640,150);
    ctx.fillStyle=g;ctx.fillText('WET NEON',640,150);
    UI.text(ctx,'RAIN CITY STREET CIRCUIT',640,246,26,'#c8d6ff','center',700);
    UI.panel(ctx,190,300,420,250,'#19e6ff',0.72);UI.panel(ctx,670,300,420,250,'#ff2fa8',0.72);
    UI.text(ctx,'KEYBOARD',216,330,20,'#19e6ff');UI.text(ctx,'GAMEPAD',696,330,20,'#ff2fa8');
    const kb=[['W / S','Gas and brake'],['A / D','Steer'],['SPACE','Nitro boost'],['SHIFT','Handbrake drift'],['ESC','Pause'],['R','Restart race']];
    const gp=[['RT / LT','Gas and brake'],['L STICK','Steer'],['A','Nitro boost'],['X','Handbrake drift'],['START','Pause'],['Y','Restart race']];
    kb.forEach((r,i)=>{UI.text(ctx,r[0],216,368+i*30,17,'#ffffff','left',800);UI.text(ctx,r[1],340,368+i*30,16,'#aab9e6','left',600);});
    gp.forEach((r,i)=>{UI.text(ctx,r[0],696,368+i*30,17,'#ffffff','left',800);UI.text(ctx,r[1],820,368+i*30,16,'#aab9e6','left',600);});
    UI.text(ctx,'Beat 5 rivals. Each one has a habit you can use against them. Win cash, upgrade your car.',640,596,18,'#c8d6ff','center',600);
    const pul=0.55+0.45*Math.sin(t*3.2);
    ctx.globalAlpha=pul;UI.glow(ctx,'PRESS ENTER, SPACE OR CLICK TO START',640,650,32,'#ffd23f','center');ctx.globalAlpha=1;
    if(Save.d.races>0)UI.text(ctx,'BEST SCORE  '+Save.d.best+'     RACES  '+Save.d.races,640,692,15,'#8fa3d9','center',700);
    UI.end(ctx);
  }
};

Screens.hub={
  menu:new Menu(),
  items(){
    const ne=nextEvent();
    return [
      {label:'RACE',val:evName(EVENTS[ne]).split(' - ')[0],col:'#ff2fa8',on:()=>App.startEvent(ne)},
      {label:'ALL EVENTS',on:()=>App.go('events')},
      {label:'GARAGE',on:()=>App.go('garage')},
      {label:'RIVALS',on:()=>App.go('rivals')},
      {label:'SETTINGS',on:()=>App.go('settings')},
      {label:'TITLE SCREEN',col:'#8fa3d9',on:()=>App.go('title')}
    ];
  },
  update(dt){
    const it=this.items();this.menu.update(it);
    if(Input.n.back){Snd.back();App.go('title');}
  },
  draw(ctx,W,H,t,dt){
    UI.backdrop(ctx,W,H,t,dt);UI.begin(ctx);
    head(ctx,'WET NEON','CAREER');
    this.menu.draw(ctx,this.items(),70,190,430,58,12,t);
    const ne=nextEvent(),ev=EVENTS[ne],T=getTrack(ev.track),tier=TIERS[ev.tier];
    UI.panel(ctx,560,170,650,470,tier.col,0.78);
    UI.text(ctx,'NEXT EVENT',590,205,16,'#8fa3d9','left',800);
    UI.glow(ctx,T.name,590,250,44,tier.col,'left');
    UI.text(ctx,tier.name+'   -   '+ev.laps+' LAPS',592,292,20,'#e8f0ff','left',700);
    ctx.save();ctx.beginPath();ctx.rect(590,320,260,300);ctx.clip();
    const sc=240/Math.max(T.bw,T.bh);ctx.translate(720,470);ctx.scale(sc,sc);ctx.translate(-(T.minx+T.maxx)/2,-(T.miny+T.maxy)/2);
    ctx.lineJoin='round';ctx.strokeStyle='rgba(25,230,255,0.25)';ctx.lineWidth=24/sc;ctx.stroke(T.path);ctx.strokeStyle='#e8f0ff';ctx.lineWidth=6/sc;ctx.stroke(T.path);
    ctx.restore();
    UI.text(ctx,'RIVALS ON THE GRID',880,340,15,'#8fa3d9','left',800);
    const rv=RIVALS.filter((r,i)=>i!==ev.id%6);
    rv.forEach((r,i)=>{
      ctx.fillStyle=r.col;ctx.fillRect(880,368+i*40,5,26);
      UI.text(ctx,r.name,896,375+i*40,18,r.col,'left',800);
      UI.text(ctx,r.tag,896,393+i*40,12,'#aab9e6','left',700);
      const b=Save.d.rivals[r.key]||0;
      UI.text(ctx,b?('BEATEN x'+b):'',1190,380+i*40,13,'#35ff9a','right',800);
    });
    UI.hint(ctx,'SELECT','BACK');UI.end(ctx);
  }
};

Screens.settings={
  menu:new Menu(),confirm:false,
  items(){
    const it=volItems();
    it.push({label:this.confirm?'PRESS AGAIN TO ERASE':'RESET PROGRESS',col:'#ff4d4d',on:()=>{
      if(!this.confirm){this.confirm=true;return;}
      Save.d=Save.def();Save.write();Snd.setVol(Save.d.vol,Save.d.music);this.confirm=false;
    }});
    it.push({label:'BACK',col:'#8fa3d9',on:()=>App.go(App.from||'hub')});
    return it;
  },
  update(dt){
    this.menu.update(this.items());
    if(Input.n.back){Snd.back();this.confirm=false;App.go(App.from||'hub');}
  },
  draw(ctx,W,H,t,dt){
    UI.backdrop(ctx,W,H,t,dt);UI.begin(ctx);head(ctx,'SETTINGS');
    this.menu.draw(ctx,this.items(),340,190,600,60,14,t);
    UI.hint(ctx,'SELECT','BACK');UI.end(ctx);
  }
};

Screens.pause={
  menu:new Menu(),
  items(){
    const it=[{label:'RESUME',col:'#35ff9a',on:()=>App.pause(false)},{label:'RESTART RACE',on:()=>App.restart()}];
    return it.concat(volItems(),[{label:'QUIT TO MENU',col:'#ff4d4d',on:()=>{App.pause(false);App.go('hub');}}]);
  },
  update(dt){
    this.menu.update(this.items());
    if(Input.n.back||Input.n.pause){Snd.back();App.pause(false);}
  },
  draw(ctx,W,H,t){
    ctx.setTransform(App.dpr,0,0,App.dpr,0,0);
    ctx.fillStyle='rgba(2,3,12,0.72)';ctx.fillRect(0,0,W,H);
    UI.begin(ctx);
    UI.glow(ctx,'PAUSED',640,110,76,'#19e6ff','center');
    UI.text(ctx,evName(App.race.ev),640,166,18,'#8fa3d9','center',700);
    this.menu.draw(ctx,this.items(),340,200,600,54,10,t);
    UI.hint(ctx,'SELECT','RESUME');UI.end(ctx);
  }
};

Screens.results={
  menu:new Menu(),
  items(){
    const R=App.race,r=R.result,ev=R.ev,it=[{label:'RACE AGAIN',col:'#ff2fa8',on:()=>App.restart()}];
    if(r.place<=3&&ev.id+1<EVENTS.length)it.push({label:'NEXT EVENT',val:TRACKDEFS[EVENTS[ev.id+1].track].name,col:'#35ff9a',on:()=>App.startEvent(ev.id+1)});
    it.push({label:'GARAGE',on:()=>{App.from='results';App.go('garage');}});
    it.push({label:'MENU',col:'#8fa3d9',on:()=>App.go('hub')});
    return it;
  },
  update(dt){
    const res=this.menu.update(this.items());
    if(res==='miss'){Snd.okk();App.restart();}
    if(Input.n.restart)App.restart();
  },
  draw(ctx,W,H,t){
    const R=App.race,r=R.result;
    ctx.setTransform(App.dpr,0,0,App.dpr,0,0);
    ctx.fillStyle='rgba(2,3,12,0.7)';ctx.fillRect(0,0,W,H);
    UI.begin(ctx);
    const col=r.place<=3?'#ffd23f':'#ff6b8a';
    UI.glow(ctx,ORD[r.place-1],640,120,150,col,'center');
    UI.text(ctx,r.place===1?'RACE WON':r.place<=3?'PODIUM FINISH':'NO PODIUM - EVENT STAYS LOCKED',640,208,26,'#e8f0ff','center',800);
    UI.panel(ctx,330,240,620,200,col,0.8);
    const rows=[['TIME',fmtT(r.time)],['BEST LAP',fmtT(r.bestLap)],['SCORE',String(r.score)],['PRIZE',money(r.cash)],['DRIFT / PASSES',r.drift+'  /  '+r.overtakes]];
    rows.forEach((q,i)=>{UI.text(ctx,q[0],360,268+i*34,18,'#8fa3d9','left',800);UI.text(ctx,q[1],920,268+i*34,22,i===3?'#ffd23f':'#ffffff','right',800);});
    let msg='';
    if(r.unlock)msg='NEW EVENT UNLOCKED';
    else if(r.beaten.length)msg='BEATEN: '+r.beaten.join(', ')+'  -  THEY WILL STUDY YOU';
    UI.text(ctx,msg,640,470,18,'#35ff9a','center',800);
    this.menu.draw(ctx,this.items(),410,500,460,46,8,t);
    UI.end(ctx);
  }
};
