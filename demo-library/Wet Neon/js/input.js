'use strict';
const Input={
  keys:{},q:[],n:{},pad:null,padUsed:false,rep:{},sk:0,
  mouse:{x:0,y:0,moved:false,click:false,down:false},
  init(){
    const NAV={ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Enter:'ok',NumpadEnter:'ok',Space:'ok',Escape:'back',Backspace:'back',KeyP:'pause',KeyR:'restart'};
    addEventListener('keydown',e=>{
      Snd.init();this.padUsed=false;
      if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Tab'].indexOf(e.code)>=0)e.preventDefault();
      this.keys[e.code]=true;
      const a=NAV[e.code];if(a&&this.q.length<12)this.q.push(a);
    });
    addEventListener('keyup',e=>{this.keys[e.code]=false;});
    addEventListener('blur',()=>{this.keys={};});
    addEventListener('pointerdown',e=>{
      Snd.init();this.mouse.x=e.clientX;this.mouse.y=e.clientY;this.padUsed=false;
      if(e.button===0){this.mouse.click=true;this.mouse.down=true;}
    });
    addEventListener('pointerup',()=>{this.mouse.down=false;});
    addEventListener('pointermove',e=>{this.mouse.x=e.clientX;this.mouse.y=e.clientY;this.mouse.moved=true;});
    addEventListener('contextmenu',e=>e.preventDefault());
  },
  update(dt){
    this.n={};for(const a of this.q)this.n[a]=true;this.q.length=0;
    if(this.mouse.click)this.n.click=true;
    let p=null;
    try{const pads=navigator.getGamepads?navigator.getGamepads():[];for(const g of pads){if(g&&g.connected){p=g;break;}}}catch(e){}
    this.pad=p;
    if(!p){this.rep={};return;}
    const b=i=>!!(p.buttons[i]&&p.buttons[i].pressed);
    const ax=p.axes[0]||0,ay=p.axes[1]||0;
    const sx=Math.abs(ax)>0.55?Math.sign(ax):0,sy=Math.abs(ay)>0.55?Math.sign(ay):0;
    const dirs={up:b(12)||sy<0,down:b(13)||sy>0,left:b(14)||sx<0,right:b(15)||sx>0,ok:b(0),back:b(1),pause:b(9),restart:b(3)};
    let any=false;
    for(const k in dirs){
      if(dirs[k]){
        any=true;
        if(this.rep[k]===undefined){this.n[k]=true;this.rep[k]=0.38;}
        else{this.rep[k]-=dt;if(this.rep[k]<=0&&(k==='up'||k==='down'||k==='left'||k==='right')){this.n[k]=true;this.rep[k]=0.11;}}
      }else this.rep[k]=undefined;
    }
    if(any||b(2)||b(5)||b(7)){this.padUsed=true;Snd.init();}
  },
  end(){this.mouse.click=false;this.mouse.moved=false;},
  drive(dt){
    const k=this.keys;
    const st=((k.ArrowRight||k.KeyD)?1:0)-((k.ArrowLeft||k.KeyA)?1:0);
    this.sk+=(st-this.sk)*Math.min(1,dt*(st===0?12:7));
    let steer=this.sk,th=(k.ArrowUp||k.KeyW)?1:0,br=(k.ArrowDown||k.KeyS)?1:0;
    let nitro=!!k.Space,hand=!!(k.ShiftLeft||k.ShiftRight||k.ControlLeft);
    const p=this.pad;
    if(p){
      let ax=p.axes[0]||0;const dz=0.12;
      if(Math.abs(ax)>dz){ax=Math.sign(ax)*(Math.abs(ax)-dz)/(1-dz);const v=Math.sign(ax)*Math.pow(Math.abs(ax),1.25);if(Math.abs(v)>Math.abs(steer))steer=v;}
      const rt=p.buttons[7]?p.buttons[7].value:0,lt=p.buttons[6]?p.buttons[6].value:0;
      th=Math.max(th,rt);br=Math.max(br,lt);
      if((p.buttons[0]&&p.buttons[0].pressed)||(p.buttons[5]&&p.buttons[5].pressed))nitro=true;
      if((p.buttons[2]&&p.buttons[2].pressed)||(p.buttons[4]&&p.buttons[4].pressed))hand=true;
    }
    return {steer,throttle:th,brake:br,nitro,hand};
  },
  rumble(m){
    try{const p=this.pad;if(p&&p.vibrationActuator)p.vibrationActuator.playEffect('dual-rumble',{duration:140,strongMagnitude:m,weakMagnitude:m*0.6});}catch(e){}
  }
};
