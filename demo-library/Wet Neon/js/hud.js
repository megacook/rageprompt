'use strict';
const HUD={
  draw(ctx,R,W,H,t){
    ctx.setTransform(App.dpr,0,0,App.dpr,0,0);
    const u=clamp(Math.min(W/1280,H/720),0.7,2.4),hw=Math.min(W,H*2.1);
    const L=(W-hw)/2+30*u,Rt=(W+hw)/2-30*u,p=R.player,T=R.track;
    this.nameplates(ctx,R,W,H,u);
    // position
    const rk=R.rank;
    UI.text(ctx,'POSITION',L,26*u+10,14*u,'#8fa3d9','left',700);
    UI.glow(ctx,String(rk),L,86*u,84*u,rk===1?'#ffd23f':'#19e6ff','left');
    UI.text(ctx,'/ 6',L+(rk>9?100:62)*u,100*u,26*u,'#c8d6ff','left',700);
    // lap and time
    const lap=clamp(Math.floor(p.prog/T.N)+1,1,R.laps);
    UI.glow(ctx,'LAP '+lap+' / '+R.laps,Rt,46*u,34*u,'#ff2fa8','right');
    UI.text(ctx,fmtT(Math.max(0,R.t)),Rt,84*u,26*u,'#e8f0ff','right',700);
    const best=p.lapTimes.length?Math.min.apply(null,p.lapTimes):0;
    UI.text(ctx,'BEST LAP  '+fmtT(best),Rt,112*u,15*u,'#8fa3d9','right',700);
    UI.text(ctx,'SCORE  '+R.score,Rt,134*u,15*u,'#8fa3d9','right',700);
    // speed
    const kmh=Math.round(Math.abs(p.vf)*0.38);
    UI.glow(ctx,String(kmh),Rt-70*u,H-110*u,92*u,p.boosting?'#4aa8ff':'#ffffff','right');
    UI.text(ctx,'KM/H',Rt,H-96*u,22*u,'#8fa3d9','right',800);
    // nitro bar
    const bw=320*u,bh=18*u,bx=Rt-bw,by=H-56*u;
    ctx.save();
    ctx.beginPath();ctx.moveTo(bx+12*u,by);ctx.lineTo(bx+bw,by);ctx.lineTo(bx+bw-12*u,by+bh);ctx.lineTo(bx,by+bh);ctx.closePath();
    ctx.fillStyle='rgba(6,8,24,0.8)';ctx.fill();ctx.clip();
    const g=ctx.createLinearGradient(bx,0,bx+bw,0);g.addColorStop(0,'#19e6ff');g.addColorStop(1,p.boosting?'#ffffff':'#ff2fa8');
    ctx.fillStyle=g;ctx.fillRect(bx,by,bw*clamp(p.nitro,0,1),bh);ctx.restore();
    UI.text(ctx,'NITRO',bx,by-14*u,14*u,p.nitro>0.99?'#ffffff':'#8fa3d9','left',800);
    UI.text(ctx,Input.padUsed?'A':'SPACE',bx+bw,by-14*u,13*u,'#8fa3d9','right',700);
    this.minimap(ctx,R,L,H-30*u-190*u,190*u,u);
    // drift
    if(R.driftChain>0.2){
      const m=1+Math.floor(R.driftChain/1.5);
      UI.glow(ctx,'DRIFT  +'+Math.floor(R.driftRun)+'   x'+m,W/2,H-150*u,34*u,'#ffb300','center');
    }
    // pops
    R.pops.forEach((q,i)=>{
      const a=q.t<0.2?q.t/0.2:Math.max(0,1-(q.t-1.2)/0.6);
      ctx.globalAlpha=clamp(a,0,1);
      UI.glow(ctx,q.text,W/2,H*0.26+i*44*u,(q.t<0.15?40:32)*u,q.col,'center');
    });
    ctx.globalAlpha=1;
    this.countdown(ctx,R,W,H,u,L);
    if(p.finished&&R.state==='race'&&R.endT<3){
      UI.glow(ctx,'FINISHED  '+ORD[p.place-1],W/2,H*0.4,72*u,p.place<=3?'#ffd23f':'#ff6b8a','center');
    }
  },
  nameplates(ctx,R,W,H,u){
    const z=R.z,cam=R.cam,pl=R.player;
    for(const c of R.cars){
      if(c===pl)continue;
      const x=(c.x-cam.x)*z+W/2+R.sx,y=(c.y-cam.y)*z+H/2+R.sy;
      if(x<-60||x>W+60||y<-60||y>H+60)continue;
      const d=Math.hypot(c.x-pl.x,c.y-pl.y);
      if(d>900)continue;
      const a=clamp(1.2-d/900,0,1);ctx.globalAlpha=a;
      UI.glow(ctx,c.name,x,y-46*z-6,15*u,c.body,'center');
      if(d<420&&c.ai&&c.ai.rv.tag)UI.text(ctx,c.ai.rv.tag,x,y-46*z+12*u-6,11*u,'#e8f0ff','center',700);
    }
    ctx.globalAlpha=1;
    for(const q of R.talk){
      const c=q.car,x=(c.x-cam.x)*z+W/2+R.sx,y=(c.y-cam.y)*z+H/2+R.sy-70*z-16*u;
      const a=q.t<0.15?q.t/0.15:clamp(1-(q.t-2.5)/0.5,0,1);
      ctx.font='italic 800 '+(16*u)+'px '+FONT;
      const tw=ctx.measureText(q.text).width+24*u,bx=clamp(x-tw/2,10,W-tw-10),by=clamp(y,40*u,H-60*u);
      ctx.globalAlpha=a;
      ctx.fillStyle='rgba(6,8,24,0.88)';ctx.fillRect(bx,by-16*u,tw,32*u);
      ctx.strokeStyle=c.body;ctx.lineWidth=2;ctx.strokeRect(bx,by-16*u,tw,32*u);
      UI.text(ctx,q.text,bx+12*u,by,16*u,'#ffffff','left',800);
    }
    ctx.globalAlpha=1;
  },
  minimap(ctx,R,x,y,s,u){
    const T=R.track;
    ctx.save();
    ctx.fillStyle='rgba(6,8,24,0.65)';ctx.fillRect(x,y,s,s);
    ctx.strokeStyle='rgba(25,230,255,0.5)';ctx.lineWidth=2;ctx.strokeRect(x,y,s,s);
    ctx.beginPath();ctx.rect(x,y,s,s);ctx.clip();
    const sc=(s-30*u)/Math.max(T.bw,T.bh);
    ctx.translate(x+s/2,y+s/2);ctx.scale(sc,sc);ctx.translate(-(T.minx+T.maxx)/2,-(T.miny+T.maxy)/2);
    ctx.lineJoin='round';
    ctx.strokeStyle='rgba(25,230,255,0.25)';ctx.lineWidth=26/sc*u*0.5;ctx.stroke(T.path);
    ctx.strokeStyle='#8fa3d9';ctx.lineWidth=7/sc*u*0.5;ctx.stroke(T.path);
    for(const c of R.cars){
      ctx.fillStyle=c===R.player?'#ffffff':c.body;
      ctx.beginPath();ctx.arc(c.x,c.y,(c===R.player?8:6)/sc*u*0.8,0,6.283);ctx.fill();
    }
    ctx.restore();
  },
  countdown(ctx,R,W,H,u,L){
    if(R.state==='grid'){
      const gt=R.gt;
      if(gt<2.4){
        UI.glow(ctx,evName(R.ev),W/2,H*0.2,40*u,TIERS[R.ev.tier].col,'center');
        UI.text(ctx,'GET READY  -  '+R.laps+' LAPS',W/2,H*0.2+44*u,18*u,'#c8d6ff','center',700);
      }else{
        const n=3-Math.floor((gt-2.4)/0.9),f=((gt-2.4)%0.9)/0.9;
        ctx.globalAlpha=clamp(1-f*f*f,0,1);
        UI.glow(ctx,String(clamp(n,1,3)),W/2,H*0.38,(220-60*ease(f))*u,n===1?'#35ff9a':'#ffb300','center');
        ctx.globalAlpha=1;
      }
      // rival briefing
      const a=gt<0.3?gt/0.3:gt>4.6?clamp(1-(gt-4.6)/0.5,0,1):1;
      if(a>0.02){
        const rows=R.rivals,pw=540*u,rh=58*u,px=L-(1-ease(gt/0.5))*60*u,py=H*0.3;
        ctx.globalAlpha=a;
        UI.panel(ctx,px,py-28*u,pw,rows.length*rh+44*u,'#19e6ff',0.78);
        UI.text(ctx,'RIVALS  -  EACH HAS ONE HABIT',px+18*u,py-8*u,14*u,'#8fa3d9','left',800);
        rows.forEach((rv,i)=>{
          const yy=py+14*u+i*rh;
          ctx.fillStyle=rv.col;ctx.fillRect(px+18*u,yy,6*u,rh-14*u);
          UI.glow(ctx,rv.name,px+36*u,yy+12*u,21*u,rv.col,'left');
          UI.text(ctx,rv.tag,px+pw-18*u,yy+12*u,13*u,'#e8f0ff','right',800);
          UI.text(ctx,rv.desc,px+36*u,yy+34*u,14*u,'#aab9e6','left',600);
        });
        ctx.globalAlpha=1;
      }
    }else if(R.goT<0.9){
      ctx.globalAlpha=clamp(1-R.goT/0.9,0,1);
      UI.glow(ctx,'GO!',W/2,H*0.38,(200+R.goT*80)*u,'#35ff9a','center');ctx.globalAlpha=1;
    }
  }
};
