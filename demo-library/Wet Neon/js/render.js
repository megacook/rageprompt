'use strict';
const Render={
  gc:{},rain:{drops:[],spl:[]},vig:null,vw:0,vh:0,b1:null,b2:null,
  glow(col){
    let c=this.gc[col];if(c)return c;
    c=document.createElement('canvas');c.width=c.height=64;
    const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,rgba(col,1));g.addColorStop(0.2,rgba(col,0.55));g.addColorStop(0.55,rgba(col,0.14));g.addColorStop(1,rgba(col,0));
    x.fillStyle=g;x.fillRect(0,0,64,64);return this.gc[col]=c;
  },
  vignette(ctx,W,H){
    if(!this.vig||this.vw!==W||this.vh!==H){
      const c=document.createElement('canvas');c.width=Math.max(2,W>>2);c.height=Math.max(2,H>>2);
      const x=c.getContext('2d'),g=x.createRadialGradient(c.width/2,c.height/2,Math.min(c.width,c.height)*0.35,c.width/2,c.height/2,Math.hypot(c.width,c.height)*0.55);
      g.addColorStop(0,'rgba(0,0,10,0)');g.addColorStop(1,'rgba(0,0,12,0.78)');
      x.fillStyle=g;x.fillRect(0,0,c.width,c.height);this.vig=c;this.vw=W;this.vh=H;
    }
    ctx.drawImage(this.vig,0,0,W,H);
  },
  rainDraw(ctx,W,H,dt,amt){
    const R=this.rain,n=Math.min(560,Math.floor(W*H/2600*amt));
    while(R.drops.length<n)R.drops.push({x:Math.random()*(W+200),y:Math.random()*H,l:14+Math.random()*34,s:1100+Math.random()*900});
    if(R.drops.length>n)R.drops.length=n;
    ctx.strokeStyle='rgba(175,205,255,'+(amt>1?0.42:0.3)+')';ctx.lineWidth=amt>1?1.7:1.3;ctx.beginPath();
    for(const d of R.drops){
      d.y+=d.s*dt;d.x-=d.s*dt*0.22;
      if(d.y>H){d.y=-30;d.x=Math.random()*(W+200);if(Math.random()<0.06*amt&&R.spl.length<60)R.spl.push({x:Math.random()*W,y:Math.random()*H,t:0});}
      if(d.x<-40)d.x+=W+80;
      ctx.moveTo(d.x,d.y);ctx.lineTo(d.x+d.l*0.22,d.y-d.l);
    }
    ctx.stroke();
    ctx.lineWidth=1;
    for(const s of R.spl){
      s.t+=dt;const a=1-s.t/0.5;if(a<=0)continue;
      ctx.strokeStyle='rgba(190,215,255,'+(a*0.35)+')';ctx.beginPath();ctx.ellipse(s.x,s.y,4+s.t*40,2+s.t*18,0,0,6.283);ctx.stroke();
    }
    R.spl=R.spl.filter(s=>s.t<0.5);
  },
  bloom(ctx){
    const cv=ctx.canvas,w1=Math.max(8,(cv.width/4)|0),h1=Math.max(8,(cv.height/4)|0);
    if(!this.b1||this.b1.width!==w1||this.b1.height!==h1){
      this.b1=document.createElement('canvas');this.b1.width=w1;this.b1.height=h1;
      this.b2=document.createElement('canvas');this.b2.width=Math.max(4,w1>>1);this.b2.height=Math.max(4,h1>>1);
    }
    const c1=this.b1.getContext('2d');c1.globalCompositeOperation='copy';c1.drawImage(cv,0,0,w1,h1);
    const c2=this.b2.getContext('2d');c2.globalCompositeOperation='copy';c2.drawImage(this.b1,0,0,this.b2.width,this.b2.height);
    ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalCompositeOperation='lighter';
    ctx.globalAlpha=0.32;ctx.drawImage(this.b2,0,0,cv.width,cv.height);
    ctx.globalAlpha=0.16;ctx.drawImage(this.b1,0,0,cv.width,cv.height);
    ctx.restore();
  },
  world(ctx,R,W,H,time,dt){
    const T=R.track,cam=R.cam,pl=R.player,dpr=App.dpr;
    const z=Math.max(0.2,(H/860)*(1-0.15*cam.sf));R.z=z;
    const sh=R.shake*16,sx=(Math.random()-0.5)*sh,sy=(Math.random()-0.5)*sh;R.sx=sx;R.sy=sy;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.fillStyle='#04050d';ctx.fillRect(0,0,W,H);
    ctx.save();ctx.translate(W/2+sx,H/2+sy);ctx.scale(z,z);ctx.translate(-cam.x,-cam.y);
    const hw=W/(2*z)+160,hh=H/(2*z)+160,x0=cam.x-hw,x1=cam.x+hw,y0=cam.y-hh,y1=cam.y+hh;
    const vis=(x,y,r)=>x>x0-r&&x<x1+r&&y>y0-r&&y<y1+r;
    this.buildings(ctx,T,cam,vis,time);
    this.track(ctx,T,vis,time,R);
    // cars
    for(const c of R.cars)if(c!==pl&&vis(c.x,c.y,400))drawCar(ctx,c,time,true);
    drawCar(ctx,pl,time,true);
    // particles
    ctx.globalCompositeOperation='source-over';
    for(const p of R.parts){
      if(p.kind!=='spray'&&p.kind!=='smoke')continue;
      const a=p.life/p.max;
      ctx.fillStyle=p.kind==='spray'?'rgba(200,225,255,'+(a*0.28)+')':'rgba(150,160,190,'+(a*0.3)+')';
      ctx.beginPath();ctx.arc(p.x,p.y,p.size*(p.kind==='smoke'?(2-a):1),0,6.283);ctx.fill();
    }
    ctx.globalCompositeOperation='lighter';
    for(const p of R.parts){
      const a=p.life/p.max;
      if(p.kind==='spark'){
        ctx.strokeStyle=p.col;ctx.globalAlpha=a;ctx.lineWidth=p.size;
        ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-p.vx*0.04,p.y-p.vy*0.04);ctx.stroke();
      }else if(p.kind==='boost'){
        ctx.globalAlpha=a*0.8;const s=p.size*(1+(1-a));ctx.drawImage(this.glow('#4aa8ff'),p.x-s,p.y-s,s*2,s*2);
      }
    }
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
    ctx.restore();
    // post
    this.bloom(ctx);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    if(pl.boosting||cam.sf>1.0){
      ctx.globalCompositeOperation='lighter';ctx.strokeStyle='rgba(90,190,255,0.22)';ctx.lineWidth=2;ctx.beginPath();
      for(let i=0;i<30;i++){
        const a=Math.random()*6.283,r0=Math.min(W,H)*(0.38+Math.random()*0.2),r1=r0+60+Math.random()*180;
        ctx.moveTo(W/2+Math.cos(a)*r0*1.4,H/2+Math.sin(a)*r0);ctx.lineTo(W/2+Math.cos(a)*r1*1.4,H/2+Math.sin(a)*r1);
      }
      ctx.stroke();ctx.globalCompositeOperation='source-over';
    }
    this.rainDraw(ctx,W,H,dt,1.7);
    ctx.fillStyle='rgba(20,30,70,0.12)';ctx.fillRect(0,0,W,H);
    this.vignette(ctx,W,H);
    if(R.flash>0.01){ctx.fillStyle='rgba(255,255,255,'+Math.min(0.5,R.flash)+')';ctx.fillRect(0,0,W,H);}
  },
  buildings(ctx,T,cam,vis,time){
    const B=T.bld;
    ctx.globalCompositeOperation='lighter';ctx.globalAlpha=0.2;
    for(const b of B){
      if(!vis(b.x,b.y,300))continue;
      ctx.drawImage(this.glow(b.col),b.x-b.w,b.y-b.h,b.w*2,b.h*2);
    }
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
    const walls=['#0b0f24','#0e0b22','#091420'],roofs=['#141a38','#1a1236','#10202f'];
    ctx.lineJoin='round';
    for(const b of B){
      if(!vis(b.x,b.y,300))continue;
      const hx=b.w/2,hy=b.h/2,sx=(b.x-cam.x)*b.hk,sy=(b.y-cam.y)*b.hk;
      const ax=b.x-hx,ay=b.y-hy,bx=b.x+hx,by=b.y+hy,rx0=ax+sx,ry0=ay+sy,rx1=bx+sx,ry1=by+sy;
      ctx.fillStyle='#05060f';ctx.fillRect(ax,ay,b.w,b.h);
      ctx.fillStyle=walls[b.tone];ctx.beginPath();
      ctx.moveTo(ax,ay);ctx.lineTo(ax,by);ctx.lineTo(rx0,ry1);ctx.lineTo(rx0,ry0);ctx.closePath();
      ctx.moveTo(bx,ay);ctx.lineTo(bx,by);ctx.lineTo(rx1,ry1);ctx.lineTo(rx1,ry0);ctx.closePath();
      ctx.moveTo(ax,ay);ctx.lineTo(bx,ay);ctx.lineTo(rx1,ry0);ctx.lineTo(rx0,ry0);ctx.closePath();
      ctx.moveTo(ax,by);ctx.lineTo(bx,by);ctx.lineTo(rx1,ry1);ctx.lineTo(rx0,ry1);ctx.closePath();
      ctx.fill();
      ctx.strokeStyle=rgba(b.col,0.3);ctx.lineWidth=2;ctx.beginPath();
      ctx.moveTo(ax,ay);ctx.lineTo(rx0,ry0);ctx.moveTo(bx,ay);ctx.lineTo(rx1,ry0);ctx.moveTo(ax,by);ctx.lineTo(rx0,ry1);ctx.moveTo(bx,by);ctx.lineTo(rx1,ry1);ctx.stroke();
      ctx.fillStyle=roofs[b.tone];ctx.fillRect(rx0,ry0,b.w,b.h);
      const cx=b.x+sx,cy=b.y+sy;
      if(b.roof===0){ctx.fillStyle='#0a0d1e';for(const d of b.det)ctx.fillRect(cx+d.x*b.w-d.w*b.w/2,cy+d.y*b.h-d.h*b.h/2,d.w*b.w,d.h*b.h);}
      else if(b.roof===1){ctx.strokeStyle=rgba(b.col,0.5);ctx.lineWidth=3;ctx.beginPath();ctx.arc(cx,cy,Math.min(b.w,b.h)*0.28,0,6.283);ctx.stroke();ctx.fillStyle=rgba(b.col,0.5);ctx.fillRect(cx-8,cy-3,16,6);}
      else{ctx.fillStyle='rgba(120,170,255,0.12)';for(let i=-2;i<=2;i++)ctx.fillRect(cx+i*b.w*0.16-5,ry0+b.h*0.15,10,b.h*0.7);}
      ctx.strokeStyle=rgba(b.col,0.16);ctx.lineWidth=12;ctx.strokeRect(rx0,ry0,b.w,b.h);
      ctx.strokeStyle=rgba(b.col,0.95);ctx.lineWidth=2.5;ctx.strokeRect(rx0,ry0,b.w,b.h);
      if(b.sign){
        ctx.save();ctx.translate(cx,cy);ctx.rotate(b.rot);
        ctx.font='italic 900 '+Math.min(46,b.w*0.28)+'px '+FONT;ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
        const fl=0.75+0.25*Math.sin(time*3+b.x);
        ctx.strokeStyle=rgba(b.col,0.28*fl);ctx.lineWidth=12;ctx.strokeText(b.sign,0,0);
        ctx.strokeStyle=rgba(b.col,0.8*fl);ctx.lineWidth=3;ctx.strokeText(b.sign,0,0);
        ctx.restore();
      }
    }
  },
  track(ctx,T,vis,time,R){
    const P=T.path,w=T.w,d=T.def;
    ctx.lineJoin='round';
    const ch=T.chunks.filter(c=>vis(c.x,c.y,c.r+w*0.6));
    const S=(style,lw,dash,doff)=>{
      ctx.strokeStyle=style;ctx.lineWidth=lw;ctx.lineCap=dash?'butt':'round';
      ctx.setLineDash(dash||[]);
      for(const c of ch){if(dash)ctx.lineDashOffset=-c.off-(doff||0);ctx.stroke(c.path);}
    };
    const kn=parseInt(d.kerbA.slice(1),16),mixc=(sh,v)=>Math.round(sh+(v-sh)*0.22);
    const glowSolid='rgb('+mixc(5,kn>>16&255)+','+mixc(6,kn>>8&255)+','+mixc(12,kn&255)+')';
    S('#05060c',w+130);
    S(glowSolid,w+76);
    S('#07081a',w+50);
    S(d.kerbA,w+24,[36,36],0);
    S(d.kerbB,w+24,[36,36],36);
    ctx.setLineDash([]);ctx.lineDashOffset=0;
    S('#6c7385',w);
    S('#171a2a',w-8);
    S('#1c2033',w*0.78);
    S('#13161f',w*0.32);
    S('#4a4e60',5,[46,66],0);
    ctx.setLineDash([]);ctx.lineDashOffset=0;ctx.lineCap='butt';
    // start line
    const s0=T.p[0];
    ctx.save();ctx.translate(s0.x,s0.y);ctx.rotate(s0.th);
    const sq=20,cols=Math.floor(w/sq);
    for(let i=0;i<cols;i++)for(let j=0;j<2;j++){ctx.fillStyle=((i+j)&1)?'#f2f6ff':'#10131f';ctx.fillRect(-sq+j*sq,-w/2+4+i*sq,sq,sq);}
    ctx.restore();
    // skids
    ctx.strokeStyle='rgba(0,0,0,0.5)';ctx.lineWidth=4;ctx.beginPath();
    for(const s of R.skids){if(vis(s.x2,s.y2,40)){ctx.moveTo(s.x1,s.y1);ctx.lineTo(s.x2,s.y2);}}
    ctx.stroke();
    // neon pass
    ctx.globalCompositeOperation='lighter';
    for(const u of T.pud){
      if(!vis(u.x,u.y,200))continue;
      ctx.save();ctx.translate(u.x,u.y);ctx.rotate(u.a);
      ctx.fillStyle='rgba(70,120,210,0.17)';ctx.beginPath();ctx.ellipse(0,0,u.w,u.h,0,0,6.283);ctx.fill();
      ctx.strokeStyle='rgba(190,220,255,0.3)';ctx.lineWidth=1.5;
      for(let r=0;r<2;r++){const f=((time*0.7+u.ph+r*0.5)%1);ctx.globalAlpha=1-f;ctx.beginPath();ctx.ellipse(0,0,u.w*f*0.8,u.h*f*0.8,0,0,6.283);ctx.stroke();}
      ctx.globalAlpha=1;ctx.restore();
    }
    for(const r of T.refl){
      if(!vis(r.x,r.y,260))continue;
      ctx.save();ctx.translate(r.x,r.y);ctx.rotate(r.a);ctx.globalAlpha=0.2*(0.75+0.25*Math.sin(time*3+r.ph));
      ctx.drawImage(this.glow(r.col),-150,-26,300,52);ctx.restore();
    }
    ctx.globalAlpha=1;
    for(const l of T.lamps){
      if(!vis(l.x,l.y,300))continue;
      ctx.globalAlpha=0.32;ctx.drawImage(this.glow(l.col),l.gx-170,l.gy-170,340,340);
      ctx.globalAlpha=1;ctx.drawImage(this.glow(l.col),l.x-22,l.y-22,44,44);
      ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(l.x,l.y,4,0,6.283);ctx.fill();
    }
    for(const c of T.chev){
      if(!vis(c.x,c.y,60))continue;
      ctx.save();ctx.translate(c.x,c.y);ctx.rotate(c.a);
      ctx.globalAlpha=0.7;ctx.drawImage(this.glow('#ffb300'),-34,-34,68,68);ctx.globalAlpha=1;
      ctx.strokeStyle='#ffd27a';ctx.lineWidth=6;ctx.lineJoin='miter';ctx.beginPath();ctx.moveTo(-10,-18);ctx.lineTo(10,0);ctx.lineTo(-10,18);ctx.stroke();
      ctx.restore();
    }
    // start gantry glow
    for(const sd of [-1,1]){ctx.globalAlpha=0.9;ctx.drawImage(this.glow('#19e6ff'),s0.x+s0.nx*sd*(T.half+30)-60,s0.y+s0.ny*sd*(T.half+30)-60,120,120);}
    ctx.globalAlpha=0.3;ctx.save();ctx.translate(s0.x,s0.y);ctx.rotate(s0.th+Math.PI/2);ctx.drawImage(this.glow('#ffffff'),-w/2,-30,w,60);ctx.restore();
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  }
};
