/** 枫丹茶点接接乐 · v6.1 */
(() => {
  'use strict';
  const el=id=>document.getElementById('catch-'+id);
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  const foods=['conch','cake','puff','candy','tea','moon_candy','bitter_tea','gear'];
  const gold='#ffda85', ink='#34436f';
  const tau=Math.PI*2;
  const pick=a=>a[Math.floor(Math.random()*a.length)];

  class TeaCatch {
    constructor(game) {
      this.game=game;
      this.screen=document.getElementById('screen-catch');
      this.canvas=el('canvas');
      this.c=this.canvas.getContext('2d');
      const book=game.whale.stats;
      this.stats={};
      for (const key of ['bestScore','bestCombo','bestWish','plays']) {
        const n=book.teaCatch?.[key];
        this.stats[key]=Number.isSafeInteger(n)&&n>=0 ? n : 0;
      }
      el('home').onclick=el('back').onclick=()=>game.returnToTitle();
      el('pause').onclick=()=>this.pause();
      el('again').onclick=()=>this.phase==='paused' ? this.resume() : this.start();
      el('dash').onclick=()=>this.dash();
      el('mute').onclick=()=>game.dom.btnMute.click();
      const drag=e=>{
        if (this.pointer===e.pointerId) {
          this.target=clamp((e.clientX-this.left)/this.w,0,1);
        }
      };
      this.canvas.onpointerdown=e=>{
        if (!e.isPrimary || this.phase!=='play' || !this.c.isPointInPath(this.cloud,e.clientX*this.dpr,e.clientY*this.dpr)) return;
        this.canvas.setPointerCapture(e.pointerId);
        this.pointer=e.pointerId;
        drag(e);
      };
      this.canvas.onpointermove=drag;
      this.canvas.onpointercancel=()=>{ this.pointer=this.target=null; };
      this.canvas.onlostpointercapture=e=>{
        if (this.pointer===e.pointerId) this.pointer=null;
      };
    }

    enter() {
      if (!this.images) {
        this.images={};
        for (const id of [...foods.slice(0,7),'sandrone','columbina','dove','cat']) {
          const img=this.images[id]=new Image();
          img.src='assets/'+(foods.includes(id)?'dish_':'catch_')+id+'.png?v=6.1.1';
        }
      }
      this.screen.classList.remove('hidden');
      this.start();
    }
    leave() {
      this.screen.classList.add('hidden');
      this.game.keys.clear();
      this.phase='idle';
      this.pointer=null;
    }
    start() {
      Object.assign(this,{phase:'play',time:60,score:0,combo:0,peak:0,wishes:0,total:0,
        x:.5,v:0,dir:1,target:null,pointer:null,boost:0,cool:0,stun:0,bump:0,
        reaction:0,line:'',items:[],effects:[],next:.2,wish:null,rush:false,t:0,
        rain:[],rainLeft:0,rainScoreDone:false,rainTick:0,rainCode:''});
      this.game.keys.clear();
      this.order();
      el('overlay').hidden=true;
      this.layout();
      this.update(0);
    }
    order() {
      this.wish=pick(foods.slice(0,6).filter(id=>id!==this.wish));
      this.orderLeft=this.orderTime=8+2*Math.random();
    }
    pause() {
      if (this.phase!=='play') return;
      this.phase='paused';
      this.game.keys.clear();
      this.pointer=this.target=null;
      el('heading').textContent='茶歇片刻';
      el('result').textContent='心愿点心 ×2　·　避开苦茶和齿轮';
      el('line').textContent='哥伦比娅「下一份也拜托桑多涅啦。」';
      el('again').textContent='继续茶会';
      el('overlay').hidden=false;
    }
    resume() {
      this.phase='play';
      el('overlay').hidden=true;
      this.game.resetClock();
    }
    finish() {
      this.phase='done';
      const s=this.stats,record=this.score>s.bestScore;
      s.bestScore=Math.max(s.bestScore,this.score);
      s.bestCombo=Math.max(s.bestCombo,this.peak);
      s.bestWish=Math.max(s.bestWish,this.wishes);
      s.plays++;
      const book=this.game.whale.stats;
      book.teaCatch=s;
      let saved=true;
      try { localStorage.setItem('oc_frostfin_whale_stats_v1',JSON.stringify(book)); }
      catch { saved=false; }
      this.game.sound.teaEffect('finish');
      if (this.score>=1314) this.triggerRain(12,12);
      if (this.score===1314) {
        el('heading').textContent='✦ 1314 分 ✦'+(record?'　新纪录！':'');
        el('line').textContent='哥伦比娅「1314……那以后每天的茶会，桑多涅都不许溜走哦。」';
      } else {
        el('heading').textContent=this.score+' 分'+(record?'　新纪录！':'');
        el('line').textContent=this.wishes>=5?'哥伦比娅「连想吃什么都猜到了呢。」':
          this.total?'桑多涅「慢点吃，没人和鸽子抢。」':'哥伦比娅「再等一轮，点心就来啦。」';
      }
      el('result').textContent='最高连击 '+this.peak+'　心愿达成 '+this.wishes+'\n接住点心 '+this.total+'　历史最高 '+s.bestScore+(saved?'':'\n本机存档不可用');
      el('again').textContent='再来一局';
      el('overlay').hidden=false;
    }
    key(e) {
      const k=e.code;
      if (['ArrowLeft','ArrowRight','Space'].includes(k)) e.preventDefault();
      if (e.repeat) return;
      if (/^\d$/.test(e.key)) {
        this.rainCode=((this.rainCode||'')+e.key).slice(-4);
        if (this.rainCode==='3799') {
          this.rainCode='';
          this.triggerRain(this.rainLeft>0?10:14,this.phase==='done'?12:8);
        }
      }
      if (k==='Escape') return this.game.returnToTitle();
      if (k==='KeyR') return this.start();
      if (k==='KeyP') return this.phase==='paused'?this.resume():this.pause();
      if (this.phase!=='play') return;
      if (['KeyA','KeyD','ArrowLeft','ArrowRight'].includes(k)) {
        this.target=null;
        this.dir=k==='KeyA'||k==='ArrowLeft'?-1:1;
        this.game.keys.add(k);
      }
      if (['Space','ShiftLeft','ShiftRight'].includes(k)) this.dash();
    }
    dash() {
      if (this.phase!=='play'||this.cool||this.stun) return;
      this.dir=Math.sign(this.target===null?0:this.target-this.x)||this.dir;
      this.boost=.14;
      this.cool=1.2;
      if (this.pointer===null) this.target=null;
    }
    spawn() {
      const bad=Math.random()<.19;
      const id=bad ? pick(foods.slice(6)) : Math.random()<.24 ? this.wish : pick(foods.slice(0,6));
      // 错开相近落点，避免苦茶和心愿点心完全叠在一起。
      const speed=(.31+.09*Math.random())*(this.rush?1.23:1);
      let x=.105+.79*Math.random();
      for (let attempt=0;attempt<8;attempt++) {
        const crowded=this.items.some(item=>Math.abs(item.x-x)<this.size*1.18/this.w &&
          (item.y<.16 || (1-item.y)/item.speed>1.06/speed-.34));
        if (!crowded) break;
        x=.105+.79*Math.random();
      }
      this.items.push({id,bad,golden:!bad&&this.rush&&Math.random()<.22,x,y:-.06,speed});
      this.next+=(this.rush ? .31 : .48)+.16*Math.random();
    }
    resolve(item) {
      const wish=item.id===this.wish;
      if (Math.abs(item.x-this.x)>(this.tray*.5+this.size*.35)/this.w || this.stun) {
        if (wish) this.combo=0;
        return;
      }
      let points;
      if (item.bad) {
        this.combo=this.boost=this.v=0;
        this.stun=.45;
        points=-15;
        this.line=item.id==='gear'?'桑多涅「谁把零件放进来了！」':'桑多涅「又是这杯苦茶！」';
        this.game.sound.teaEffect('stumble');
      } else {
        points=(10+Math.min(10,Math.floor(this.combo/3)))*(wish?2:1)*(item.golden?2:1);
        this.total++;
        this.combo+=wish?2:1;
        this.peak=Math.max(this.peak,this.combo);
        if (wish) {
          this.wishes++;
          this.line=pick(['正想吃这个呢！','谢谢桑多涅～','再来一份，好吗？']);
        }
        this.game.sound.teaEffect(wish?'wish':'sweet');
      }
      if (wish||item.bad) {
        this.reaction=1.38;
        this.sigh=item.bad;
      }
      this.bump=.23;
      this.score=Math.max(0,this.score+points);
      if (!this.rainScoreDone&&this.score>=1314) {
        this.rainScoreDone=true;
        this.triggerRain(14,8);
      }
      this.effects.push({x:this.x,life:.74,label:points>0?'+'+points:'−15'});
    }
    triggerRain(burst=14,dur=8) {
      this.rainLeft=Math.max(this.rainLeft,dur);
      for (let i=0;i<burst&&this.rain.length<42;i++) this.dropPet(true);
      this.game.sound.teaEffect('wish');
    }
    dropPet(spread=false) {
      const r=Math.random();
      const kind=r<.45?'dove':r<.9?'cat':'heart';
      this.rain.push({
        kind,
        x:Math.random(),
        y:spread?-.06-Math.random()*.62:-.08,
        vy:.14+Math.random()*.13,
        size:.068+Math.random()*.032,
        rot:(Math.random()-.5)*.42,
        spin:(Math.random()-.5)*.72,
        sway:Math.random()*tau,
        amp:.014+Math.random()*.018,
        spark:Math.random()<.45
      });
    }
    step(dt) {
      this.time=Math.max(0,this.time-dt);
      if (!this.rush&&this.time<=15) {
        this.rush=true;
        this.game.sound.teaEffect('rush');
      }
      this.t+=dt*(this.rush ? 1.55 : 1);
      for (const k of ['cool','stun','reaction','bump']) this[k]=Math.max(0,this[k]-dt);
      this.orderLeft-=dt;
      if (this.orderLeft<=0) this.order();
      const keys=this.game.keys;
      const move=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
      const aim=this.target===null ? move*.73 : clamp((this.target-this.x)*12,-1.3,1.3);
      if (this.boost) {
        this.v=1.65*this.dir;
        this.effects.push({x:this.x,life:.35,label:'✦'});
        this.boost=Math.max(0,this.boost-dt);
      } else {
        if (aim) this.dir=Math.sign(aim);
        this.v+=(aim-this.v)*(1-Math.exp(-dt*24));
      }
      const edge=this.tray/2/this.w+.025;
      if (!this.stun) this.x=clamp(this.x+this.v*dt,edge,1-edge);
      this.next-=dt;
      if (this.next<=0&&this.time>1.8) this.spawn();
      this.items=this.items.filter(item=>{
        item.y+=dt*item.speed;
        if (item.y<1) return true;
        this.resolve(item);
        return false;
      });
      this.effects=this.effects.filter(f=>(f.life-=dt)>0);
      if (!this.time) this.finish();
    }
    update(dt) {
      const rdt=Math.min(dt,.05);
      if (this.width!==innerWidth||this.height!==innerHeight) this.layout();
      if (this.phase==='play') {
        while (dt>0&&this.phase==='play') {
          const slice=Math.min(dt,1/60);
          this.step(slice);
          dt-=slice;
        }
      }
      if ((this.rainLeft>0||this.rain.length)&&this.phase!=='paused'&&this.phase!=='idle') {
        if (this.rainLeft>0) {
          this.rainLeft=Math.max(0,this.rainLeft-rdt);
          this.rainTick-=rdt;
          if (this.rainTick<=0&&this.rain.length<28) {
            this.dropPet(false);
            this.rainTick=.24+Math.random()*.14;
          }
        }
        this.rain=this.rain.filter(p=>{
          p.y+=p.vy*rdt;
          p.rot+=p.spin*rdt;
          p.sway+=rdt*2.1;
          return p.y<=1.15;
        });
      }
      el('score').textContent=this.score+' 分';
      el('clock').textContent=this.time.toFixed(1)+' s';
      el('chain').textContent=this.combo+' 连击';
      el('dash').textContent=this.cool?this.cool.toFixed(1)+' s':'发条冲刺';
      el('mute').textContent=this.game.sound.muted?'开声':'静音';
      this.draw();
    }
    layout() {
      const W=this.width=innerWidth,H=this.height=innerHeight;
      const d=this.dpr=Math.min(devicePixelRatio,2);
      this.canvas.width=W*d;
      this.canvas.height=H*d;
      this.c.setTransform(d,0,0,d,0,0);
      this.vertical=W/H<1.03;
      this.left=this.vertical?W*.025:W*.344;
      this.top=this.vertical?Math.min(H*.33, W*.61+34):Math.min(84,H*.16);
      this.w=W-this.left-W*.025;
      this.h=H-this.top-Math.min(76,H*.145);
      const {left:x,top:y,w,h}=this;
      this.cat=Math.min(h*.26,w*.29);
      this.tray=Math.min(w*.235,Math.max(w*.15,this.cat*.89));
      this.size=Math.min(w*.119,h*.113);
      this.floor=y+h*.925;
      this.hit=this.floor-this.cat;
      this.cloud=new Path2D();
      const r=Math.min(w,h)*.14;
      const path=this.cloud;
      path.moveTo(x+r,y+r*.45);
      for(let i=0;i<5;i++) {
        const span=(w-2*r)/5, start=x+r+i*span;
        const peak=y-r*(i%2 ? .06 : .14);
        path.bezierCurveTo(start+.15*span,peak,start+.85*span,peak,start+span,y+.45*r);
      }
      path.bezierCurveTo(x+w,y,x+w+.08*r,y+1.3*r,x+w-.03*r,y+1.75*r);
      path.lineTo(x+w-.03*r,y+h-r);
      path.arcTo(x+w-.03*r,y+h,x+w-r,y+h,.95*r);
      path.lineTo(x+r,y+h);
      path.arcTo(x+.03*r,y+h,x+.03*r,y+h-r,.95*r);
      path.lineTo(x+.03*r,y+1.75*r);
      path.bezierCurveTo(x-.08*r,y+1.3*r,x,y,x+r,y+.45*r);
      path.closePath();
    }
    box(x,y,w,h,r,fill,stroke) {
      const c=this.c;
      c.beginPath(); c.roundRect(x,y,w,h,r); c.fillStyle=fill; c.fill();
      if (stroke) { c.strokeStyle=stroke; c.lineWidth=1.6; c.stroke(); }
    }
    dot(x,y,r,color) {
      const c=this.c;
      c.beginPath(); c.arc(x,y,r,0,tau); c.fillStyle=color; c.fill();
    }
    text(str,x,y,s,color=ink) {
      const c=this.c;
      c.fillStyle=color;
      c.font='bold '+s+'px "Microsoft YaHei", sans-serif';
      c.textAlign='center'; c.textBaseline='middle';
      c.fillText(str,x,y);
    }
    image(id,x,y,w,h=w) {
      const img=this.images[id];
      if (!img.naturalWidth) return;
      const c=this.c;
      if (!foods.includes(id)) {
        c.drawImage(img,x-w/2,y-h/2,w,h);
        return;
      }
      c.save();
      this.dot(x,y,w*.505,'#ffdc96');
      this.dot(x,y,w*.48,'#fffbeb');
      c.beginPath(); c.arc(x,y,w*.445,0,tau); c.clip();
      c.drawImage(img,x-w*.47,y-h*.47,w*.94,h*.94);
      c.restore();
    }
    gear(x,y,r,color) {
      const c=this.c;
      c.save(); c.translate(x,y); c.rotate(this.t*.36);
      c.fillStyle=color;
      for(let i=0;i<10;i++) {
        c.rotate(tau/10);
        c.fillRect(-r*.12,-r,r*.24,r*.36);
      }
      c.beginPath(); c.arc(0,0,r*.81,0,tau); c.arc(0,0,r*.43,0,tau,true); c.fill();
      c.restore();
    }
    wallpaper() {
      const c=this.c,W=this.width,H=this.height;
      const g=c.createLinearGradient(0,0,W,H);
      g.addColorStop(0,'#243762'); g.addColorStop(.51,'#566aa2'); g.addColorStop(1,this.rush?'#b87591':'#8874aa');
      c.fillStyle=g; c.fillRect(0,0,W,H);
      const step=clamp(W/9,80,147);
      c.save(); c.globalAlpha=.11;
      for(let i=-3;i<W/step+2;i++) for(let j=-3;j<H/step+2;j++) {
        const x=i*step+this.t*9%(step*2),y=j*step+this.t*6%(step*2);
        if ((i+j)%2) this.gear(x,y,step*.25,'white');
        else {
          c.save(); c.translate(x,y); c.scale(step/120,step/120);
          c.fillStyle='white';
          c.fill(new Path2D('M-36 16 L-15 3 Q-31 -7 -30 -30 Q-10 -10 0 -10 L-6 -32 Q7 -26 13 -9 Q20 -23 29 -13 L37 -11 L28 -7 Q15 16 -9 12 L-31 26 Z'));
          c.restore();
        }
      }
      c.restore();
    }
    hostess() {
      const c=this.c,V=this.vertical,W=this.width,H=this.height;
      const s=V?Math.min((this.top-53)*.94,W*.43):Math.min(W*.295,H*.57);
      const x=V?W*.054:W*.007,y=V?this.top-s:H*.93-s;
      const a=this.reaction>0?1-this.reaction/1.38:1;
      const beat=Math.sin(Math.min(a*3,1)*Math.PI);
      c.save();
      c.translate(x+(this.sigh?beat*Math.sin(a*46)*s*.04:0),y-(this.sigh?0:beat*s*.07));
      c.scale(s,s);
      this.image('columbina',.436,.5,.873,1);
      c.translate(.79,.68); c.rotate(.095+.05*Math.sin(this.t*2.6));
      c.scale(.01,.01);
      this.box(-1.8,-38,3.6,44,1.6,'#c3995e','#fff2c5');
      this.box(-22,-61,44,33,5,'#fff6e3','#aec9ed');
      this.box(-20,-59,40,29,4,'#fffcf3','#e6c891');
      this.image(this.wish,-7,-46,22);
      this.text('×2',11,-45,10);
      this.box(-16,-34,32,1.8,1,'#e0d8ce');
      this.box(-16,-34,32*this.orderLeft/this.orderTime,1.8,1,'#719ed7');
      this.dot(0,-6,4,'#ffe2a1'); this.dot(1.6,-7,3.5,'#758bc2');
      for(const sign of [-1,1]) this.box(sign*3-2,-3,5,4,2,'#9ce0ff');
      c.restore();
      const table=V?this.top-7:H*.93;
      this.box(-12,table,V?W*.47:W*.33,12,6,'#96c8ea',gold);
      if (!V) {
        const mid=W*.168;
        this.text('✦　F O N T A I N E　✦',mid,H*.195,clamp(W*.011,10,16),gold);
        this.text('枫丹茶点接接乐',mid,H*.264,Math.min(W*.033,H*.066),'#fff6df');
        this.text(this.rush?'下午茶狂欢　✦　金光双倍':'心愿双倍　·　避开苦茶和齿轮',mid,H*.335,Math.min(W*.016,H*.038),'#e4f4ff');
        for(let i=0;i<3;i++) this.dot(W*(.263+.028*i),H*(.51-.048*i),s*(.016+.011*i),'#e4f7ffad');
      } else {
        this.text(this.rush?'下午茶狂欢':'枫丹茶点接接乐',W*.748,y+s*.29,W*.047,'#fff4d3');
        this.text('避开苦茶和齿轮',W*.748,y+s*.5,W*.035,'#e4f4ff');
      }
      if (a<1) {
        const cx=V?W*.735:W*.168,cy=V?y+s*.79:H*.40;
        this.text(this.sigh?'呀，苦恼呢…':this.line,cx,cy,V?W*.038:Math.min(W*.019,H*.043),gold);
        this.text(this.sigh?'！':'♥ ✦',x+s*.18,y+s*(.24-.2*a),s*.12,this.sigh?gold:'#ffb8da');
      }
    }
    draw() {
      const {c,left,top,w,h,size,hit,tray,cat,floor}=this;
      this.wallpaper();
      this.hostess();
      c.save();
      c.shadowColor='#1d1c543d'; c.shadowBlur=18;
      const glass=c.createLinearGradient(0,top,0,top+h);
      glass.addColorStop(0,'#f5fcffdf'); glass.addColorStop(.44,'#bfdef9bf'); glass.addColorStop(1,'#ebdeffe8');
      c.fillStyle=glass; c.fill(this.cloud);
      c.shadowBlur=0;
      c.lineWidth=3;
      c.strokeStyle='#ffffffaa';
      c.stroke(this.cloud);
      c.clip(this.cloud);
      for (let i=1;i<=23;i++) {
        const x=left+(i*.618%1)*w,y=top+(.08+(i*.37%1)*.79)*h;
        this.text('✦',x,y,size*(.13+.07*Math.sin(i+this.t)),'#ffffff9c');
      }
      c.fillStyle='#ffffff7a'; c.fillRect(left,floor,w,h);
      c.fillStyle='white'; c.fillRect(left,floor,w,2);
      for (const item of this.items) {
        const x=left+w*item.x,y=top+item.y*(hit-top-size*.35);
        c.save(); c.translate(x,y);
        if (item.bad||item.golden) {
          const color=item.bad?'#c23a74':'#ffb120';
          c.shadowColor=color; c.shadowBlur=size*.23;
          this.dot(0,0,size*.57,color+'bd');
          this.text(item.bad?'!':'×2',size*.50,-size*.47,size*.36,item.bad?'#a12159':'#97510a');
        }
        if (item.id==='gear') this.gear(0,0,size*.42,'#69456a');
        else this.image(item.id,0,0,size);
        c.restore();
      }
      const px=left+this.x*w;
      c.save(); c.translate(px,floor);
      c.rotate(this.stun ? .13*Math.sin(this.t*37):this.v*.045);
      const bounce=Math.abs(Math.sin(this.t*12))*Math.min(1,Math.abs(this.v))*.035*cat;
      c.save();
      c.shadowColor='#46397277';
      c.shadowBlur=cat*.055;
      this.image('sandrone',cat*.025,-cat*.49-bounce,cat*.555,cat);
      c.restore();
      c.translate(0,-cat-bounce+Math.sin(this.bump/.23*Math.PI)*cat*.045);
      const metal=c.createLinearGradient(0,0,0,tray*.1);
      metal.addColorStop(0,'white'); metal.addColorStop(1,'#7792bc');
      this.box(-tray*.456,0,tray*.912,tray*.095,tray*.05,metal,'#a37741');
      this.box(-tray*.5,-tray*.027,tray,tray*.05,tray*.025,'#fff6d1','#c18a42');
      this.text('◆',0,tray*.047,tray*.12,'#ae7841');
      this.dot(0,tray*.047,tray*.023,'#a9eaff');
      for (const sign of [-1,1]) this.text('✦',sign*tray*.47,-tray*.04,tray*.145,'#af7844');
      c.restore();
      for (const f of this.effects) {
        const spark=f.label==='✦';
        c.globalAlpha=Math.min(1,f.life*5);
        this.text(f.label,left+f.x*w,spark?hit+cat*.56:hit-size*(1.8-f.life*2),
          size*(spark ? .39 : .48),spark?'#fffbd4':f.label.startsWith('+')?ink:'#a12159');
      }
      c.globalAlpha=1;
      if (this.sigh&&this.reaction>0) this.text(this.line,left+w*.5,top+h*.16,Math.min(w*.045,h*.056),'#9b325a');
      c.restore();
      if (this.rain.length) {
        const base=Math.min(this.width,this.height)*1.35;
        c.save();
        c.globalAlpha=this.phase==='done'?.92:.7;
        for (const p of this.rain) {
          const px=p.x*this.width+Math.sin(p.sway)*p.amp*this.width;
          const py=p.y*this.height;
          c.save();
          c.translate(px,py);
          c.rotate(p.rot);
          if (p.kind==='heart') {
            this.text(p.spark?'✦':'♥',0,0,base*p.size*.42,p.spark?gold:'#ffb6d9');
          } else {
            const img=this.images[p.kind];
            if (img.naturalWidth) {
              const dw=base*p.size, dh=dw*img.naturalHeight/img.naturalWidth;
              c.drawImage(img,-dw/2,-dh/2,dw,dh);
            }
          }
          c.restore();
        }
        c.restore();
      }
    }
  }
  window.TeaCatch=TeaCatch;
})();
