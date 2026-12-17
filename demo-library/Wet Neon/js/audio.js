'use strict';
const Snd={
  ctx:null,ok:false,vol:0.8,mus:0.6,mi:0,step:0,next:0,bpm:104,
  init(){
    if(this.ctx){if(this.ctx.state==='suspended')this.ctx.resume();return;}
    try{
      const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
      const x=this.ctx=new C();
      const comp=x.createDynamicsCompressor();comp.connect(x.destination);
      this.master=x.createGain();this.master.gain.value=0.9;this.master.connect(comp);
      this.sfx=x.createGain();this.sfx.connect(this.master);
      this.musicBus=x.createGain();this.musicBus.connect(this.master);
      const len=x.sampleRate*2,buf=x.createBuffer(1,len,x.sampleRate),d=buf.getChannelData(0);
      for(let i=0;i<len;i++)d[i]=Math.random()*2-1;
      this.noiseBuf=buf;
      this.buildLoops();
      this.ok=true;this.setVol(this.vol,this.mus);
      this.next=x.currentTime+0.1;
      setInterval(()=>{try{this.sched();}catch(e){}},70);
    }catch(e){console.warn('audio',e);}
  },
  setVol(v,m){
    this.vol=v;this.mus=m;if(!this.ok)return;
    const t=this.ctx.currentTime;
    this.sfx.gain.setTargetAtTime(v,t,0.03);
    this.musicBus.gain.setTargetAtTime(m*0.6,t,0.03);
  },
  loopNoise(type,f,q,gain){
    const x=this.ctx;const s=x.createBufferSource();s.buffer=this.noiseBuf;s.loop=true;
    const fl=x.createBiquadFilter();fl.type=type;fl.frequency.value=f;fl.Q.value=q;
    const g=x.createGain();g.gain.value=gain;s.connect(fl);fl.connect(g);g.connect(this.sfx);s.start();
    return {g,fl};
  },
  buildLoops(){
    const x=this.ctx;
    this.ef=x.createBiquadFilter();this.ef.type='lowpass';this.ef.frequency.value=500;this.ef.Q.value=3;
    this.eg=x.createGain();this.eg.gain.value=0;
    this.o1=x.createOscillator();this.o1.type='sawtooth';
    this.o2=x.createOscillator();this.o2.type='square';
    const g2=x.createGain();g2.gain.value=0.45;
    this.o1.connect(this.ef);this.o2.connect(g2);g2.connect(this.ef);this.ef.connect(this.eg);this.eg.connect(this.sfx);
    this.o1.start();this.o2.start();
    this.skid=this.loopNoise('bandpass',2100,2.5,0);
    this.boost=this.loopNoise('bandpass',900,0.8,0);
    this.loopNoise('highpass',1800,0.5,0.05);
    this.loopNoise('lowpass',420,0.7,0.07);
  },
  engine(rpm,thr,slip,boost){
    if(!this.ok)return;const t=this.ctx.currentTime;
    const f=38+rpm*150;
    this.o1.frequency.setTargetAtTime(f,t,0.04);this.o2.frequency.setTargetAtTime(f*0.5,t,0.04);
    this.ef.frequency.setTargetAtTime(350+rpm*900+thr*1400,t,0.05);
    this.eg.gain.setTargetAtTime(0.09+0.1*thr,t,0.06);
    this.skid.g.gain.setTargetAtTime(Math.min(0.2,slip),t,0.05);
    this.boost.g.gain.setTargetAtTime(boost?0.14:0,t,0.08);
  },
  silence(){
    if(!this.ok)return;const t=this.ctx.currentTime;
    this.eg.gain.setTargetAtTime(0,t,0.05);this.skid.g.gain.setTargetAtTime(0,t,0.05);this.boost.g.gain.setTargetAtTime(0,t,0.05);
  },
  tone(f,d,type,v,slide,at,bus){
    if(!this.ok)return;const x=this.ctx,t=at||x.currentTime;
    const o=x.createOscillator(),g=x.createGain();
    o.type=type||'square';o.frequency.setValueAtTime(f,t);
    if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(20,f+slide),t+d);
    g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(v,t+0.008);g.gain.exponentialRampToValueAtTime(0.0001,t+d);
    o.connect(g);g.connect(bus||this.sfx);o.start(t);o.stop(t+d+0.05);
  },
  puff(d,v,f,q,type,at,bus){
    if(!this.ok)return;const x=this.ctx,t=at||x.currentTime;
    const s=x.createBufferSource();s.buffer=this.noiseBuf;
    const fl=x.createBiquadFilter();fl.type=type||'lowpass';fl.frequency.value=f;fl.Q.value=q||1;
    const g=x.createGain();g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(0.0001,t+d);
    s.connect(fl);fl.connect(g);g.connect(bus||this.sfx);s.start(t,Math.random());s.stop(t+d+0.05);
  },
  ui(){this.tone(900,0.05,'square',0.05);},
  okk(){this.tone(520,0.07,'square',0.08,500);},
  back(){this.tone(500,0.08,'square',0.06,-200);},
  deny(){this.tone(140,0.16,'square',0.1,-30);},
  buy(){this.tone(988,0.07,'square',0.08);this.tone(1319,0.25,'square',0.08,0,this.ok?this.ctx.currentTime+0.07:0);},
  count(){this.tone(520,0.2,'square',0.1);},
  go(){this.tone(1040,0.6,'square',0.12);this.puff(0.4,0.15,2500,1,'bandpass');},
  crash(m){this.puff(0.3,0.25+0.35*m,500+600*(1-m),1,'lowpass');this.tone(110,0.25,'sawtooth',0.04+0.12*m,-60);},
  pass(){this.tone(500,0.12,'triangle',0.1,500);},
  lap(){this.tone(760,0.1,'square',0.07);this.tone(1140,0.18,'square',0.07,0,this.ok?this.ctx.currentTime+0.1:0);},
  nitro(){this.puff(0.5,0.2,1500,1,'bandpass');this.tone(200,0.4,'sawtooth',0.08,600);},
  win(){[523,659,784,1046].forEach((f,i)=>this.tone(f,0.3,'square',0.09,0,this.ok?this.ctx.currentTime+i*0.12:0));},
  lose(){[330,277,220].forEach((f,i)=>this.tone(f,0.35,'sawtooth',0.08,0,this.ok?this.ctx.currentTime+i*0.18:0));},
  sched(){
    if(!this.ok||this.mus<=0.001)return;
    const x=this.ctx;const sd=60/this.bpm/4;
    if(this.next<x.currentTime-0.5)this.next=x.currentTime;
    while(this.next<x.currentTime+0.3){this.note(this.step,this.next);this.next+=sd;this.step++;}
  },
  note(n,t){
    const bar=Math.floor(n/16)%4,s=n%16;
    const roots=[55,43.65,65.41,49];
    const ch=[[220,261.63,329.63],[174.61,220,261.63],[261.63,329.63,392],[196,246.94,293.66]];
    const B=this.musicBus,r=roots[bar],c=ch[bar];
    if(s%2===0)this.tone(r*(s%8===6?2:1),0.17,'triangle',0.28,0,t,B);
    if(s===0)c.forEach(f=>this.tone(f,2.0,'triangle',0.06,0,t,B));
    if(this.mi>0.3){const a=c[(s*2)%3]*(s%8>=4?2:1);this.tone(a,0.11,'square',0.03,0,t,B);}
    if(this.mi>0.5){
      if(s%4===0)this.tone(150,0.18,'sine',0.4,-110,t,B);
      if(s%2===1)this.puff(0.04,0.05,7000,1,'highpass',t,B);
      if(s===4||s===12)this.puff(0.14,0.12,1800,1,'bandpass',t,B);
    }
  }
};
