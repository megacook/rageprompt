'use strict';
Screens.events={
  sel:0,rects:[],
  update(dt){
    const n=Input.n,s=this.sel;
    if(n.left&&s<9){this.sel=Math.max(0,s-1);Snd.ui();}
    if(n.right&&s<9){this.sel=Math.min(8,s+1);Snd.ui();}
    if(n.up){this.sel=s===9?6:(s>=3?s-3:s);Snd.ui();}
    if(n.down){this.sel=s<6?s+3:9;Snd.ui();}
    const mx=UI.mx(),my=UI.my();
    const hit=r=>mx>=r.x&&mx<=r.x+r.w&&my>=r.y&&my<=r.y+r.h;
    if(Input.mouse.moved)for(const r of this.rects)if(hit(r)&&this.sel!==r.i){this.sel=r.i;Snd.ui();}
    let go=n.ok;
    if(n.click)for(const r of this.rects)if(hit(r)){this.sel=r.i;go=true;}
    if(go){
      if(this.sel===9){Snd.back();App.go('hub');}
      else if(unlocked(this.sel)){Snd.okk();App.startEvent(this.sel);}
      else Snd.deny();
    }
    if(n.back){Snd.back();App.go('hub');}
  },
  draw(ctx,W,H,t,dt){
    UI.backdrop(ctx,W,H,t,dt);UI.begin(ctx);head(ctx,'EVENTS','WIN OR PODIUM TO UNLOCK THE NEXT');
    this.rects=[];
    for(let i=0;i<9;i++){
      const ev=EVENTS[i],col=i%3,row=i/3|0,x=70+col*390,y=140+row*150,w=370,h=136;
      const T=TRACKDEFS[ev.track],tier=TIERS[ev.tier],lock=!unlocked(i),sel=this.sel===i,e=Save.d.events[i];
      this.rects.push({x,y,w,h,i});
      ctx.fillStyle=sel?rgba(tier.col,0.28):'rgba(8,10,30,0.78)';ctx.fillRect(x,y,w,h);
      ctx.strokeStyle=sel?'#ffffff':rgba(tier.col,0.5);ctx.lineWidth=sel?3:1.5;ctx.strokeRect(x,y,w,h);
      ctx.globalAlpha=lock?0.4:1;
      UI.text(ctx,tier.name,x+20,y+28,16,tier.col,'left',900);
      UI.text(ctx,T.name,x+20,y+62,25,'#ffffff','left',900);
      UI.text(ctx,ev.laps+' LAPS',x+20,y+90,15,'#aab9e6','left',700);
      const base=[1500][0]*tier.mult*[1,1.15,1.3][ev.track];
      UI.text(ctx,lock?'LOCKED':(e?'BEST  '+ORD[Math.min(5,e.place-1)]:'NEW  -  1ST PAYS '+money(base)),x+20,y+116,15,lock?'#ff6b8a':(e&&e.place<=3?'#35ff9a':'#ffd23f'),'left',800);
      const tr=_tc[ev.track];
      if(tr){
        ctx.save();ctx.beginPath();ctx.rect(x+230,y+10,130,116);ctx.clip();
        const sc=100/Math.max(tr.bw,tr.bh);ctx.translate(x+295,y+68);ctx.scale(sc,sc);ctx.translate(-(tr.minx+tr.maxx)/2,-(tr.miny+tr.maxy)/2);
        ctx.lineJoin='round';ctx.strokeStyle=rgba(tier.col,0.9);ctx.lineWidth=7/sc;ctx.stroke(tr.path);ctx.restore();
      }
      ctx.globalAlpha=1;
    }
    const sb=this.sel===9;
    this.rects.push({x:70,y:610,w:240,h:50,i:9});
    ctx.fillStyle=sb?'rgba(143,163,217,0.9)':'rgba(8,10,30,0.78)';ctx.fillRect(70,610,240,50);
    ctx.strokeStyle=sb?'#fff':'rgba(143,163,217,0.5)';ctx.lineWidth=2;ctx.strokeRect(70,610,240,50);
    UI.text(ctx,'BACK',190,636,24,sb?'#05060f':'#e8f0ff','center');
    UI.hint(ctx,'SELECT','BACK');UI.end(ctx);
  }
};

Screens.rivals={
  update(dt){
    if(Input.n.ok||Input.n.back||Input.n.click){Snd.back();App.go('hub');}
  },
  draw(ctx,W,H,t,dt){
    UI.backdrop(ctx,W,H,t,dt);UI.begin(ctx);head(ctx,'RIVALS','EVERY RIVAL HAS ONE HABIT. THEY LEARN FROM EVERY LOSS.');
    RIVALS.forEach((r,i)=>{
      const x=70+(i%3)*390,y=150+(i/3|0)*240,w=370,h=220,b=Save.d.rivals[r.key]||0;
      UI.panel(ctx,x,y,w,h,r.col,0.78);
      ctx.save();ctx.translate(x+w-70,y+62);ctx.rotate(-0.5+Math.sin(t+i)*0.05);ctx.scale(1.5,1.5);
      drawCar(ctx,{x:0,y:0,a:0,st:carStats({engine:0,tires:0,nitro:0,handling:0},'hatch'),body:r.col,glow:r.col,braking:false,boosting:false,hf:0},t,false);
      ctx.restore();
      UI.glow(ctx,r.name,x+22,y+40,38,r.col,'left');
      UI.text(ctx,r.tag,x+22,y+78,17,'#ffffff','left',800);
      UI.text(ctx,r.desc.length>46?r.desc.slice(0,r.desc.lastIndexOf(' ',46)):r.desc,x+22,y+112,14,'#aab9e6','left',600);
      if(r.desc.length>46)UI.text(ctx,r.desc.slice(r.desc.lastIndexOf(' ',46)+1),x+22,y+132,14,'#aab9e6','left',600);
      UI.text(ctx,'TIP: '+r.tip,x+22,y+164,14,'#ffd23f','left',700);
      UI.text(ctx,b?('BEATEN '+b+' TIME'+(b>1?'S':'')+'  -  NOW FASTER'):'NOT BEATEN YET',x+22,y+194,14,b?'#35ff9a':'#8fa3d9','left',800);
    });
    UI.hint(ctx,'BACK','BACK');UI.end(ctx);
  }
};

Screens.garage={
  menu:new Menu(),ang:0,pv:'hatch',msg:'',msgT:0,
  enter(){this.pv=Save.d.chassis;this.msg='';},
  say(m){this.msg=m;this.msgT=2.5;},
  items(){
    const sv=Save.d,it=[];
    UPS.forEach(u=>{
      const lv=sv.up[u[0]],max=lv>=5;
      it.push({label:u[1]+'   LV '+lv+' / 5',val:max?'MAX':money(UPCOST[lv]),vcol:max?'#35ff9a':(sv.cash>=UPCOST[lv]?'#ffd23f':'#ff6b8a'),on:()=>{
        if(max){Snd.deny();return;}
        if(sv.cash<UPCOST[lv]){Snd.deny();this.say('NEED '+money(UPCOST[lv]-sv.cash)+' MORE');return;}
        sv.cash-=UPCOST[lv];sv.up[u[0]]=lv+1;Save.write();Snd.buy();this.say(u[1]+' UPGRADED');
      }});
    });
    const keys=Object.keys(CHASSIS),ch=CHASSIS[this.pv],owned=sv.owned[this.pv],eq=sv.chassis===this.pv;
    it.push({label:'CAR',val:ch.name+(eq?'  (IN USE)':owned?'  (OWNED)':'  '+money(ch.price)),vcol:owned?'#35ff9a':'#ffd23f',col:'#ff2fa8',
      adj:d=>{this.pv=keys[(keys.indexOf(this.pv)+d+keys.length)%keys.length];},
      on:()=>{
        if(owned){sv.chassis=this.pv;Save.write();Snd.okk();this.say(ch.name+' EQUIPPED');}
        else if(sv.cash>=ch.price){sv.cash-=ch.price;sv.owned[this.pv]=true;sv.chassis=this.pv;Save.write();Snd.buy();this.say(ch.name+' BOUGHT');}
        else{Snd.deny();this.say('NEED '+money(ch.price-sv.cash)+' MORE');}
      }});
    it.push({label:'PAINT',val:'< '+(sv.paint+1)+' / '+PAINTS.length+' >',col:'#ff2fa8',adj:d=>{sv.paint=(sv.paint+d+PAINTS.length)%PAINTS.length;Save.write();}});
    it.push({label:'UNDERGLOW',val:'< '+(sv.glow+1)+' / '+PAINTS.length+' >',col:'#ff2fa8',adj:d=>{sv.glow=(sv.glow+d+PAINTS.length)%PAINTS.length;Save.write();}});
    it.push({label:'BACK',col:'#8fa3d9',on:()=>{const f=App.from;App.from=null;App.go(f==='results'?'results':'hub');}});
    return it;
  },
  update(dt){
    this.ang+=dt*0.6;this.msgT-=dt;
    this.menu.update(this.items());
    if(Input.n.back){Snd.back();const f=App.from;App.from=null;App.go(f==='results'?'results':'hub');}
  },
  draw(ctx,W,H,t,dt){
    UI.backdrop(ctx,W,H,t,dt);UI.begin(ctx);head(ctx,'GARAGE','TUNE IT. PAINT IT. BEAT THEM.');
    const sv=Save.d,key=this.pv,st=carStats(sv.up,key),ch=CHASSIS[key];
    UI.panel(ctx,70,140,470,500,'#19e6ff',0.72);
    ctx.save();ctx.beginPath();ctx.rect(70,140,470,260);ctx.clip();
    const car={x:0,y:0,a:0,st,body:PAINTS[sv.paint],glow:PAINTS[sv.glow],braking:false,boosting:false,hf:0};
    ctx.translate(305,265);ctx.rotate(this.ang);ctx.scale(3.6,3.6);drawCar(ctx,car,t,true);ctx.restore();
    UI.glow(ctx,ch.name,95,425,32,'#19e6ff','left');
    UI.text(ctx,ch.desc,95,455,16,'#aab9e6','left',600);
    const stats=[['TOP SPEED',st.vmax/840],['ACCEL',st.acc/710],['GRIP',st.grip/8.4],['HANDLING',st.turn/3.2],['NITRO',(st.nitroTime-2.6)/2.75*0.6+0.4*(st.nitroPow/560)]];
    stats.forEach((s,i)=>{UI.text(ctx,s[0],95,490+i*28,14,'#8fa3d9','left',800);UI.bar(ctx,230,483+i*28,280,12,s[1],'#19e6ff');});
    this.menu.draw(ctx,this.items(),590,140,620,52,10,t);
    if(this.msgT>0)UI.glow(ctx,this.msg,900,660,26,'#ffd23f','center');
    UI.hint(ctx,'SELECT','BACK');UI.end(ctx);
  }
};
