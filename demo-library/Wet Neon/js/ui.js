'use strict';
const FONT="'Bahnschrift','Segoe UI Variable Display','Segoe UI','Helvetica Neue','Arial Narrow',Arial,sans-serif";

const UI={
  s:1,ox:0,oy:0,bg:null,bw:0,bh:0,signs:[],cars:[],
  layout(W,H){this.s=Math.min(W/1280,H/720);this.ox=(W-1280*this.s)/2;this.oy=(H-720*this.s)/2;},
  begin(ctx){ctx.save();ctx.translate(this.ox,this.oy);ctx.scale(this.s,this.s);},
  end(ctx){ctx.restore();},
  mx(){return (Input.mouse.x-this.ox)/this.s;},
  my(){return (Input.mouse.y-this.oy)/this.s;},
  text(ctx,s,x,y,size,col,al,wt){
    ctx.font='italic '+(wt||800)+' '+size+'px '+FONT;
    ctx.textAlign=al||'left';ctx.textBaseline='middle';
    try{ctx.letterSpacing=(size>40?2:1)+'px';}catch(e){}
    ctx.fillStyle=col;ctx.fillText(s,x,y);
  },
  glow(ctx,s,x,y,size,col,al,wt){
    ctx.font='italic '+(wt||900)+' '+size+'px '+FONT;
    ctx.textAlign=al||'left';ctx.textBaseline='middle';ctx.lineJoin='round';
    try{ctx.letterSpacing=(size>40?3:1)+'px';}catch(e){}
    ctx.strokeStyle=rgba(col,0.2);ctx.lineWidth=size*0.3;ctx.strokeText(s,x,y);
    ctx.strokeStyle=rgba(col,0.5);ctx.lineWidth=size*0.1;ctx.strokeText(s,x,y);
    ctx.fillStyle=shade(col,0.45);ctx.fillText(s,x,y);
  },
  panel(ctx,x,y,w,h,col,a){
    ctx.fillStyle='rgba(6,8,24,'+(a||0.8)+')';ctx.fillRect(x,y,w,h);
    ctx.strokeStyle=rgba(col,0.6);ctx.lineWidth=2;ctx.strokeRect(x,y,w,h);
    ctx.strokeStyle=col;ctx.lineWidth=4;
    ctx.beginPath();ctx.moveTo(x,y+26);ctx.lineTo(x,y);ctx.lineTo(x+26,y);ctx.moveTo(x+w,y+h-26);ctx.lineTo(x+w,y+h);ctx.lineTo(x+w-26,y+h);ctx.stroke();
  },
  bar(ctx,x,y,w,h,f,col){
    ctx.fillStyle='rgba(255,255,255,0.12)';ctx.fillRect(x,y,w,h);
    ctx.fillStyle=col;ctx.fillRect(x,y,w*clamp(f,0,1),h);
  },
  hint(ctx,a,b){
    const pad=Input.padUsed;
    const s=pad?('A  '+a+'      B  '+b+'      D-PAD  MOVE'):('ENTER  '+a+'      ESC  '+b+'      ARROWS  MOVE');
    this.text(ctx,s,640,694,15,'#8fa3d9','center',700);
  },
  buildBg(W,H){
    const d=App.dpr,c=document.createElement('canvas');c.width=Math.max(2,W*d|0);c.height=Math.max(2,H*d|0);
    const x=c.getContext('2d');x.scale(d,d);
    const rng=mulberry(7),hz=H*0.58;
    let g=x.createLinearGradient(0,0,0,hz);
    g.addColorStop(0,'#04030d');g.addColorStop(0.6,'#150a30');g.addColorStop(1,'#4a1257');
    x.fillStyle=g;x.fillRect(0,0,W,hz);
    g=x.createRadialGradient(W/2,hz,0,W/2,hz,W*0.5);g.addColorStop(0,'rgba(255,47,168,0.35)');g.addColorStop(1,'rgba(255,47,168,0)');
    x.fillStyle=g;x.fillRect(0,0,W,hz);
    this.signs=[];
    for(let l=0;l<3;l++){
      let px=-20;
      while(px<W+20){
        const bw=(34+rng()*80)*(1+l*0.15)*(H/720),bh=hz*(0.12+rng()*0.4)*(1-l*0.18);
        const shadeV=[22,12,6][l];
        x.fillStyle='rgb('+(shadeV+6)+','+(shadeV)+','+(shadeV*2+14)+')';
        x.fillRect(px,hz-bh,bw,bh);
        x.fillStyle='rgba(255,255,255,0.05)';x.fillRect(px,hz-bh,2,bh);
        const nw=Math.floor(bw/10),nh=Math.floor(bh/14);
        for(let a=0;a<nw;a++)for(let b=0;b<nh;b++){
          if(rng()<0.22){x.fillStyle=rng()<0.6?'rgba(255,200,120,0.55)':rng()<0.5?'rgba(25,230,255,0.5)':'rgba(255,47,168,0.5)';x.fillRect(px+4+a*10,hz-bh+6+b*14,4,6);}
        }
        if(rng()<0.28){const col=NEON[Math.floor(rng()*6)];this.signs.push({x:px+bw/2,y:hz-bh*(0.3+rng()*0.5),col,ph:rng()*6,w:bw});}
        px+=bw+2+rng()*8;
      }
    }
    const t=document.createElement('canvas');t.width=c.width;t.height=Math.floor(hz*d);
    t.getContext('2d').drawImage(c,0,0);
    g=x.createLinearGradient(0,hz,0,H);g.addColorStop(0,'#150a2e');g.addColorStop(0.3,'#0a0618');g.addColorStop(1,'#04030a');
    x.fillStyle=g;x.fillRect(0,hz,W,H-hz);
    x.save();x.translate(0,hz*2);x.scale(1,-1);x.globalAlpha=0.28;x.drawImage(t,0,0,W,hz);x.restore();
    g=x.createLinearGradient(0,hz,0,H);g.addColorStop(0,'rgba(5,3,12,0)');g.addColorStop(1,'rgba(5,3,12,0.8)');
    x.fillStyle=g;x.fillRect(0,hz,W,H-hz);
    x.strokeStyle='rgba(180,200,255,0.07)';x.lineWidth=2;
    for(let i=-6;i<=6;i++){x.beginPath();x.moveTo(W/2,hz);x.lineTo(W/2+i*W*0.2,H);x.stroke();}
    this.bg=c;this.bw=W;this.bh=H;this.hz=hz;
    this.cars=[];for(let i=0;i<14;i++)this.cars.push({lane:(rng()-0.5)*1.7,sp:0.05+rng()*0.08,ph:rng(),dir:rng()<0.5?1:-1});
  },
  backdrop(ctx,W,H,t,dt){
    if(!this.bg||this.bw!==W||this.bh!==H)this.buildBg(W,H);
    ctx.setTransform(App.dpr,0,0,App.dpr,0,0);
    ctx.drawImage(this.bg,0,0,W,H);
    const hz=this.hz;
    ctx.globalCompositeOperation='lighter';
    for(const s of this.signs){
      const f=0.55+0.45*Math.sin(t*(2+s.ph)+s.ph*9)*(Math.sin(t*0.7+s.ph)>0.6?0.6:1);
      ctx.globalAlpha=0.5*f;ctx.drawImage(Render.glow(s.col),s.x-50,s.y-50,100,100);
      ctx.globalAlpha=0.25*f;ctx.drawImage(Render.glow(s.col),s.x-14,hz+(hz-s.y)*0.1,28,(hz-s.y)*0.9+60);
    }
    for(const c of this.cars){
      const u=(((t*c.sp*c.dir+c.ph)%1)+1)%1,y=hz+(H-hz)*Math.pow(u,1.8),x=W/2+c.lane*W*0.55*u;
      const sz=2+26*u*(H/720),col=c.dir>0?'#ff2038':'#fff3c4';
      ctx.globalAlpha=0.9;
      ctx.drawImage(Render.glow(col),x-sz*1.5-sz,y-sz,sz*2,sz*2);ctx.drawImage(Render.glow(col),x+sz*1.5-sz,y-sz,sz*2,sz*2);
      ctx.globalAlpha=0.3;ctx.drawImage(Render.glow(col),x-sz*2.5,y,sz*5,sz*5*0.9);
    }
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
    Render.rainDraw(ctx,W,H,dt||0.016,1);
    Render.vignette(ctx,W,H);
  }
};

class Menu{
  constructor(){this.sel=0;this.rects=[];}
  act(it){
    if(it.disabled){Snd.deny();return;}
    if(it.kind==='slider'){this.adj(it,1);return;}
    Snd.okk();
    if(it.on)it.on();else if(it.adj)it.adj(1);
  }
  adj(it,d){
    if(it.disabled)return;
    if(it.kind==='slider'){const v=clamp(it.get()+d*(it.step||0.1),it.min||0,it.max===undefined?1:it.max);if(v!==it.get()){it.set(v);Snd.ui();}}
    else if(it.adj){it.adj(d);Snd.ui();}
  }
  update(items){
    const nav=Input.n,n=items.length;
    if(this.sel>=n)this.sel=n-1;
    const mx=UI.mx(),my=UI.my();
    const inside=r=>mx>=r.x&&mx<=r.x+r.w&&my>=r.y&&my<=r.y+r.h;
    if(Input.mouse.moved){
      for(const r of this.rects)if(inside(r)&&items[r.i]&&!items[r.i].disabled&&this.sel!==r.i){this.sel=r.i;Snd.ui();}
    }
    const dir=d=>{let i=this.sel;for(let k=0;k<n;k++){i=(i+d+n)%n;if(!items[i].disabled){this.sel=i;Snd.ui();break;}}};
    if(nav.up)dir(-1);if(nav.down)dir(1);
    const it=items[this.sel];
    if(it){
      if(nav.left)this.adj(it,-1);if(nav.right)this.adj(it,1);
      if(nav.ok)this.act(it);
    }
    if(nav.click){
      for(const r of this.rects){
        if(inside(r)&&items[r.i]){
          const i=items[r.i];this.sel=r.i;
          if(i.kind==='slider'&&!i.disabled){
            const f=clamp((mx-r.sx)/r.sw,0,1);i.set(clamp(Math.round((i.min||0)+f*((i.max===undefined?1:i.max)-(i.min||0)))/1,i.min||0,i.max===undefined?1:i.max));
            if(i.max===undefined||i.max===1)i.set(Math.round(f*20)/20);
            Snd.ui();
          }else this.act(i);
          return 'hit';
        }
      }
      return 'miss';
    }
    return null;
  }
  draw(ctx,items,x,y,w,h,gap,t){
    this.rects.length=0;
    items.forEach((it,i)=>{
      const yy=y+i*(h+gap),sel=i===this.sel,sk=14,col=it.col||'#19e6ff';
      ctx.beginPath();ctx.moveTo(x+sk,yy);ctx.lineTo(x+w,yy);ctx.lineTo(x+w-sk,yy+h);ctx.lineTo(x,yy+h);ctx.closePath();
      if(sel){const g=ctx.createLinearGradient(x,0,x+w,0);g.addColorStop(0,rgba(col,0.95));g.addColorStop(1,rgba(col,0.4));ctx.fillStyle=g;}
      else ctx.fillStyle='rgba(8,10,30,0.74)';
      ctx.fill();ctx.strokeStyle=sel?'#ffffff':rgba(col,0.45);ctx.lineWidth=sel?2.5:1.5;ctx.stroke();
      ctx.globalAlpha=it.disabled?0.4:1;
      UI.text(ctx,it.label,x+30+(sel?8:0),yy+h/2,h*0.42,sel?'#05060f':'#e8f0ff','left');
      if(it.kind==='slider'){
        const bx=x+w-250,bw=200,v=(it.get()-(it.min||0))/(((it.max===undefined?1:it.max))-(it.min||0));
        ctx.fillStyle='rgba(0,0,0,0.4)';ctx.fillRect(bx,yy+h/2-5,bw,10);
        ctx.fillStyle=sel?'#05060f':col;ctx.fillRect(bx,yy+h/2-5,bw*v,10);
        ctx.fillStyle=sel?'#fff':'#e8f0ff';ctx.fillRect(bx+bw*v-4,yy+h/2-11,8,22);
        UI.text(ctx,Math.round(v*100)+'%',x+w-22,yy+h/2,h*0.36,sel?'#05060f':'#c8d6ff','right');
      }else if(it.val!==undefined){
        UI.text(ctx,it.val,x+w-26,yy+h/2,h*0.38,sel?'#05060f':(it.vcol||'#9fb4ff'),'right');
      }
      ctx.globalAlpha=1;
      this.rects.push({x,y:yy,w,h,i,sx:x+w-250,sw:200});
    });
  }
}
