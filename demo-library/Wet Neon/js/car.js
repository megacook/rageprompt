'use strict';
const CHASSIS={
  hatch:{name:'KOMET GT',price:0,speed:1,acc:1,grip:1,turn:1,len:54,wid:27,taper:0.85,desc:'Balanced street hatch'},
  muscle:{name:'BRUTUS V8',price:9000,speed:1.07,acc:1.18,grip:0.88,turn:0.95,len:60,wid:30,taper:1,desc:'Huge power, loose rear'},
  proto:{name:'SPECTRE X',price:22000,speed:1.12,acc:1.12,grip:1.12,turn:1.08,len:58,wid:28,taper:0.7,desc:'Track weapon'}
};
const PAINTS=['#ff2d6f','#19e3ff','#ffd400','#8cff3a','#a35cff','#ff7a1a','#f2f6ff','#2b3a67'];
const UPS=[['engine','ENGINE'],['tires','TIRES'],['nitro','NITRO'],['handling','HANDLING']];
const UPCOST=[500,900,1500,2300,3300];

function carStats(up,key){
  const c=CHASSIS[key]||CHASSIS.hatch;
  return {
    vmax:610*c.speed*(1+0.045*up.engine),acc:430*c.acc*(1+0.08*up.engine),
    grip:5.0*c.grip*(1+0.1*up.tires),turn:2.35*c.turn*(1+0.05*up.handling),
    brake:950*(1+0.07*up.handling),nitroTime:2.6+0.55*up.nitro,nitroPow:340*(1+0.08*up.nitro),
    nitroTop:1.16+0.012*up.nitro,len:c.len,wid:c.wid,taper:c.taper
  };
}

function stepCar(c,inp,dt){
  const st=c.st;
  let cs=Math.cos(c.a),sn=Math.sin(c.a);
  let vf=c.vx*cs+c.vy*sn;
  c.steer+=(inp.steer-c.steer)*Math.min(1,dt*14);
  c.boosting=false;
  if(inp.nitro&&c.nitro>0.01){c.boosting=true;c.nitro=Math.max(0,c.nitro-dt/st.nitroTime);}
  const top=st.vmax*(c.boosting?st.nitroTop:1)*(c.draft?1.025:1);
  const sp=Math.abs(vf);
  const sf=Math.min(1,sp/110)/(1+sp*sp/(1.4*st.vmax*st.vmax));
  const hb=inp.hand?1:0;
  c.a+=c.steer*st.turn*(1+0.3*hb)*sf*(vf>=0?1:-1)*dt;
  cs=Math.cos(c.a);sn=Math.sin(c.a);
  vf=c.vx*cs+c.vy*sn;
  let vs=-c.vx*sn+c.vy*cs;
  if(inp.throttle>0){
    const r=Math.max(0,vf)/top;
    let a=st.acc*inp.throttle*Math.max(0,1-Math.pow(r,2.2));
    if(c.draft)a*=1.08;
    vf+=a*dt;
  }
  if(c.boosting)vf+=st.nitroPow*Math.max(0,1-Math.pow(Math.max(0,vf)/top,3))*dt;
  c.braking=false;
  if(inp.brake>0){
    if(vf>25){vf=Math.max(0,vf-st.brake*inp.brake*dt);c.braking=true;}
    else vf=Math.max(-170,vf-st.acc*0.6*inp.brake*dt);
  }
  vf-=vf*0.10*dt;
  if(inp.throttle<=0.01&&inp.brake<=0.01)vf-=Math.sign(vf)*Math.min(Math.abs(vf),55*dt);
  if(vf>top)vf-=(vf-top)*1.6*dt;
  const g=st.grip*c.gripMul*(hb?0.26:1);
  if(hb)vf*=Math.exp(-0.35*dt);
  vs*=Math.exp(-g*dt);
  c.vx=cs*vf-sn*vs;c.vy=sn*vf+cs*vs;
  c.x+=c.vx*dt;c.y+=c.vy*dt;
  c.vf=vf;c.slip=vs;c.spd=Math.hypot(c.vx,c.vy);
  if(c.hf>0)c.hf=Math.max(0,c.hf-dt*4);
}

function bodyPath(ctx,L,W,tp){
  const x0=-L/2,x1=L/2,h=W/2;
  ctx.beginPath();
  ctx.moveTo(x0+6,-h);ctx.lineTo(x1-L*0.28,-h);
  ctx.quadraticCurveTo(x1-2,-h,x1,-h*tp*0.5);
  ctx.lineTo(x1,h*tp*0.5);ctx.quadraticCurveTo(x1-2,h,x1-L*0.28,h);
  ctx.lineTo(x0+6,h);ctx.quadraticCurveTo(x0,h,x0,h-6);
  ctx.lineTo(x0,-h+6);ctx.quadraticCurveTo(x0,-h,x0+6,-h);
  ctx.closePath();
}

function drawCar(ctx,c,time,lights){
  const L=c.st.len,W=c.st.wid,tp=c.st.taper;
  ctx.save();ctx.translate(c.x,c.y);ctx.rotate(c.a);
  // underglow
  ctx.globalCompositeOperation='lighter';ctx.globalAlpha=0.6;
  ctx.drawImage(Render.glow(c.glow),-L*0.95,-W*1.5,L*1.9,W*3);
  // headlight cones
  if(lights){
    const g=ctx.createLinearGradient(L/2,0,L/2+330,0);
    g.addColorStop(0,'rgba(255,246,214,0.34)');g.addColorStop(1,'rgba(255,246,214,0)');
    ctx.globalAlpha=1;ctx.fillStyle=g;
    ctx.beginPath();ctx.moveTo(L/2-6,-W*0.34);ctx.lineTo(L/2+330,-W*1.9);ctx.lineTo(L/2+330,W*1.9);ctx.lineTo(L/2-6,W*0.34);ctx.closePath();ctx.fill();
  }
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  // boost flame
  if(c.boosting){
    const fl=26+Math.random()*30;
    ctx.globalCompositeOperation='lighter';
    let g=ctx.createLinearGradient(-L/2,0,-L/2-fl-14,0);
    g.addColorStop(0,'rgba(120,220,255,0.95)');g.addColorStop(0.5,'rgba(60,120,255,0.5)');g.addColorStop(1,'rgba(60,60,255,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(-L/2,-W*0.3);ctx.lineTo(-L/2-fl-14,0);ctx.lineTo(-L/2,W*0.3);ctx.closePath();ctx.fill();
    ctx.globalCompositeOperation='source-over';
  }
  // shadow
  ctx.fillStyle='rgba(0,0,0,0.55)';
  ctx.save();ctx.translate(2,4);bodyPath(ctx,L,W,tp);ctx.fill();ctx.restore();
  // wheels
  ctx.fillStyle='#07080e';
  for(const sx of [-1,1])for(const sy of [-1,1])ctx.fillRect(sx*L*0.3-6,sy*(W/2)-(sy>0?1:5),12,6);
  // body
  const bg=ctx.createLinearGradient(0,-W/2,0,W/2);
  bg.addColorStop(0,shade(c.body,-0.4));bg.addColorStop(0.3,c.body);bg.addColorStop(0.55,shade(c.body,0.2));bg.addColorStop(1,shade(c.body,-0.5));
  ctx.fillStyle=bg;bodyPath(ctx,L,W,tp);ctx.fill();
  ctx.strokeStyle='rgba(255,255,255,0.35)';ctx.lineWidth=1;ctx.stroke();
  // racing stripe
  ctx.fillStyle='rgba(255,255,255,0.28)';ctx.fillRect(-L/2+4,-W*0.07,L*0.95,W*0.14);
  // cabin
  ctx.fillStyle='#0a1024';
  ctx.beginPath();ctx.moveTo(-L*0.2,-W*0.36);ctx.lineTo(L*0.1,-W*0.38);ctx.lineTo(L*0.2,-W*0.28);ctx.lineTo(L*0.2,W*0.28);ctx.lineTo(L*0.1,W*0.38);ctx.lineTo(-L*0.2,W*0.36);ctx.closePath();ctx.fill();
  ctx.fillStyle=shade(c.body,-0.25);ctx.fillRect(-L*0.12,-W*0.28,L*0.2,W*0.56);
  ctx.fillStyle='rgba(180,220,255,0.35)';ctx.fillRect(-L*0.12,-W*0.28,L*0.2,W*0.1);
  // spoiler
  ctx.fillStyle='#0a0c16';ctx.fillRect(-L/2-2,-W*0.46,5,W*0.92);
  // headlights
  ctx.fillStyle='#fff7d6';
  ctx.fillRect(L/2-6,-W*0.38,4,W*0.16);ctx.fillRect(L/2-6,W*0.22,4,W*0.16);
  // taillights
  const br=c.braking?1:0.65;
  ctx.fillStyle='rgba(255,32,56,'+br+')';
  ctx.fillRect(-L/2+1,-W*0.42,3,W*0.2);ctx.fillRect(-L/2+1,W*0.22,3,W*0.2);
  ctx.globalCompositeOperation='lighter';
  const tg=Render.glow('#ff2038');ctx.globalAlpha=c.braking?0.95:0.45;
  ctx.drawImage(tg,-L/2-22,-W*0.7,44,W*1.4);
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  // hit flash
  if(c.hf>0){ctx.globalAlpha=Math.min(1,c.hf);ctx.fillStyle='#fff';bodyPath(ctx,L,W,tp);ctx.fill();ctx.globalAlpha=1;}
  ctx.restore();
}
