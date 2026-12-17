'use strict';
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const lerp=(a,b,t)=>a+(b-a)*t;
const ease=t=>1-Math.pow(1-clamp(t,0,1),3);
function rgba(h,a){const n=parseInt(h.slice(1),16);return 'rgba('+(n>>16&255)+','+(n>>8&255)+','+(n&255)+','+a+')';}
function shade(h,f){
  const n=parseInt(h.slice(1),16);let r=n>>16&255,g=n>>8&255,b=n&255;
  if(f<0){r*=1+f;g*=1+f;b*=1+f;}else{r+=(255-r)*f;g+=(255-g)*f;b+=(255-b)*f;}
  return 'rgb('+(r|0)+','+(g|0)+','+(b|0)+')';
}
function wrapA(a){if(!isFinite(a))return 0;a=a%(2*Math.PI);if(a>Math.PI)a-=2*Math.PI;else if(a<-Math.PI)a+=2*Math.PI;return a;}
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const ORD=['1ST','2ND','3RD','4TH','5TH','6TH'];
const money=n=>'$'+Math.round(n).toLocaleString('en-US');
function fmtT(s){if(!isFinite(s)||s<=0)return '--:--.---';const m=Math.floor(s/60);const r=s-m*60;return m+':'+(r<10?'0':'')+r.toFixed(3);}

const Save={
  key:'wetneon_save_v1',
  d:null,
  def(){return {cash:0,chassis:'hatch',owned:{hatch:true},up:{engine:0,tires:0,nitro:0,handling:0},paint:0,glow:0,events:{},rivals:{},lines:{},vol:0.8,music:0.6,best:0,races:0};},
  load(){
    const d=this.def();
    try{
      const s=JSON.parse(localStorage.getItem(this.key));
      if(s&&typeof s==='object'){
        for(const k in s) d[k]=s[k];
        d.up=Object.assign(this.def().up,s.up||{});
        d.owned=Object.assign({hatch:true},s.owned||{});
        d.events=s.events||{};d.rivals=s.rivals||{};d.lines=s.lines||{};
      }
    }catch(e){}
    this.d=d;return d;
  },
  write(){try{localStorage.setItem(this.key,JSON.stringify(this.d));}catch(e){}}
};
Save.load();
