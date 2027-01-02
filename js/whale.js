/** 祈月之夜 · 咬咬霜鳍鲸 v6.1 */
(() => {
  'use strict';
  const T = window.THREE;
  const KEY = 'oc_frostfin_whale_stats_v1';
  const art = name => 'assets/' + name + '.png?v=6.1';
  // 同一效果由双方各自的料理触发。
  const cards = {
    force: ['晶螺糕', '投喂 · 指定她踩一颗牙', 'conch'],
    peek: ['膨膨泡芙', '投喂 · 偷看一颗牙', 'puff'],
    tea: ['花草香茶', '自饮 · 跳过本回合', 'tea'],
    shuffle: ['特调「怪味」苦萃茶', '投喂 · 重洗并标出一颗好牙', 'bitter_tea'],
    bread: ['德波小蛋糕', '自享 · 回复一心或挡咬', 'cake']
  };
  const sweets = {
    force: ['皎月渺渺', '吃了', 'moon_candy'],
    peek: ['果果软糖', '品尝', 'candy'],
    shuffle: ['果果软糖', '品尝', 'candy']
  };
  const peekRisks = Array.from({length:61}, (_,i)=>28+i);
  const SERVE_TIME = 1.65;
  const dishImage = key => art('dish_'+key);
  const modes = { honest: '诚实的鸽子', scheming: '坏心眼的神明' };
  const pick = list => list[Math.floor(Math.random()*list.length)];
  const ids = [0,1,2,3,4,5];
  // 脚掌落稳 → 双向跑灯 → 亮满停顿 → 齿座下压 → 判定咬合。
  const TOUCH = .64, LIT = TOUCH + .84, PRESS = LIT + .17, RESOLVE = PRESS + .29;
  const SLAM = RESOLVE + .31, SAFE_END = RESOLVE + .73, BITE_END = RESOLVE + 1.56;
  const el = id => document.getElementById(id);
  const clamp = n => Math.max(0, Math.min(1,n));
  const smooth = n => { const u = clamp(n); return u*u*(3-2*u); };

  class FrostfinWhale {
    constructor(game) {
      this.game = game;
      this.mode = 'honest';
      this.screen = el('screen-whale');
      this.people = [...this.screen.querySelectorAll('.wh-person')];
      this.stats = {};
      try {
        const data = JSON.parse(localStorage.getItem(KEY));
        if (data && typeof data === 'object' && !Array.isArray(data)) this.stats = data;
      } catch {}
      if (!this.stats.columbina || typeof this.stats.columbina!=='object' || Array.isArray(this.stats.columbina)) this.stats.columbina={};
      el('wh-peek').onclick=()=>this.sense();
      for (const book of [this.stats,this.stats.columbina]) for (const mode of Object.keys(modes)) {
        const row = book[mode];
        if (!row || !['wins','losses','streak'].every(k => Number.isInteger(row[k]) && row[k]>=0))
          book[mode] = { wins:0, losses:0, streak:0 };
      }
      el('wh-home').onclick = () => game.returnToTitle();
      el('wh-reset').onclick = () => this.start(this.mode);
      el('wh-mode').onclick = () => this.start(this.mode === 'honest' ? 'scheming' : 'honest');
      el('wh-tab').onclick = () => this.toggleTray();
      const surface = el('wh-stage');
      surface.onpointermove = e => { this.hover = this.stage.hit(e); };
      surface.onpointerleave = () => { this.hover = -1; };
      surface.onclick = e => this.choose(this.stage.hit(e));
    }

    enter() {
      this.screen.classList.remove('hidden');
      this.game.resetJoystick();
      this.stage ||= new WhaleStage(this.game.renderer);
      this.stage.attach();
      this.stage.rendered = false;
      this.start(this.mode);
    }

    leave() {
      this.clearService();
      this.toggleTray(false);
      this.stage.detach();
      this.screen.classList.add('hidden');
      this.phase = 'closed';
      this.game.resetJoystick();
      this.step = null;
      this.selected = this.hover = -1;
      this.tell = this.shake = 0;
      this.game.keys.clear();
    }

    key(e) {
      if (e.code === 'Escape') this.game.returnToTitle();
      if (e.code === 'Tab' || e.code === 'KeyI') this.toggleTray();
      if (/^[1-6]$/.test(e.key)) this.choose(Number(e.key)-1);
    }

    toggleTray(open = el('wh-tray').inert) {
      if (open && this.serving?.guest === 0) el('wh-serving').hidden = true;
      el('wh-tray').inert = !open;
      el('wh-tab').setAttribute('aria-expanded',open);
    }

    clearService() {
      this.flight?.remove();
      this.flight = null;
      this.serving = null;
      el('wh-serving').hidden = true;
      this.people.forEach(person => person.querySelector('strong').getAnimations().forEach(a=>a.cancel()));
    }

    serve(card, revealSafe, side=this.side) {
      this.clearService();
      const shared = card==='force' || (!side && (card==='peek' || card==='shuffle'));
      const guest = shared ? 1-side : side;
      const [title,,key] = (side && sweets[card]) || cards[card];
      this.serving = {guest, time:SERVE_TIME};
      if (card === 'bread') {
        this.people[side].querySelector('strong').animate([
          {transform:'scale(1)',color:'#ff95ab'},
          {transform:'scale(1.32)',color:'#fff5a4',textShadow:'0 0 14px #ffc164'},
          {transform:'scale(1)',color:'#ff95ab'}
        ],{duration:540,iterations:2});
      }
      const panel = el('wh-serving');
      const action = side && sweets[card] ? sweets[card][1] :
        card==='tea' ? '品尝' : card==='shuffle' ? '喝下' : '享用';
      const effect = {
        force: side ? '指定桑多涅踩这颗牙' : '哥伦比娅代踩',
        peek: (side ? '哥伦比娅' : '桑多涅')+'偷看了一颗牙',
        tea: '跳过本回合',
        shuffle: revealSafe ? '重洗坏牙 · 标出 1 颗安全好牙' : '清空记忆并重洗',
        bread: (side ? '哥伦比娅' : '桑多涅')+(this.hp[side]<2 ? '回复 1 颗心 ♥+1' : '获得 1 层护盾 🛡')
      };
      panel.dataset.guest = String(guest);
      panel.querySelector('.wh-portrait img').src = art(guest ? 'card_bread' : 'card_tea');
      panel.querySelector('.wh-dish').src = dishImage(key);
      panel.querySelector('b').textContent = action+(key==='bitter_tea' ? title : '「'+title+'」');
      panel.querySelector('span').textContent = effect[card];
      panel.hidden = guest === 0 && !el('wh-tray').inert;
      panel.getAnimations().forEach(a=>a.cancel());
      const delay = side && shared ? 440 : 0;
      panel.animate([{opacity:0},{opacity:1,offset:.16},{opacity:1,offset:.89},{opacity:0}],
        {delay, duration:SERVE_TIME*1000-delay, fill:'backwards'});
      if (side && !shared) return;
      const plate = this.flight = document.createElement('div');
      plate.className = 'wh-flight';
      plate.innerHTML = '<img class="wh-dish" src="'+dishImage(key)+'" alt="">';
      this.screen.append(plate);
      const fromAvatar=side || this.human;
      const from = (fromAvatar ? this.people[side].querySelector('img') : el('wh-tab')).getBoundingClientRect();
      const startX = fromAvatar ? from.x+from.width/2 : from.right;
      const startY = fromAvatar ? from.y+from.height/2 : from.bottom;
      const to = this.people[guest].querySelector('img').getBoundingClientRect();
      const move = (x,y,s) => 'translate('+x+'px,'+y+'px) translate(-50%,-50%) scale('+s+')';
      const x=to.x+to.width/2, y=to.y+to.height/2;
      plate.animate([
        {transform:move(startX,startY,.55),opacity:0},
        {transform:move((startX+x)/2,y+80,1),opacity:1,offset:.36},
        {transform:move(x,y+22,.7),opacity:1,offset:.81},
        {transform:move(x,y,.18),opacity:0}
      ],{duration:640,easing:'ease-in-out',fill:'forwards'}).onfinish=()=>plate.remove();
    }

    start(mode) {
      this.clearService();
      this.human=this.game.perspective==='columbina' ? 1 : 0;
      this.book=this.human ? this.stats.columbina : this.stats;
      this.risk=null;
      this.caughtStreak=0;
      const tray=this.human ? '月光糖点' : '枫丹茶歇';
      el('wh-tray').querySelector('.wh-gilt').textContent='✧　'+tray+'　✧';
      for (const id of ['wh-tab','wh-tray']) el(id).setAttribute('aria-label',tray);
      el('wh-tab').title=tray+' (Tab / I)';
      // 主视角在开局时确定，回合切换只更新 active 金圈。
      this.people.forEach((person,i)=>person.classList.toggle('main',i===this.human));
      const rival=this.people[1-this.human];
      rival.querySelector('div').insertBefore(el('wh-count'),rival.querySelector('strong'));
      this.mode = mode;
      this.round = 0;
      this.saved = true;
      this.hp = [2,2];
      this.hands = [[],[]];
      this.hover = -1;
      this.winner = null;
      this.newRound();
      this.say(1, '桑多涅，再陪我玩一局，好不好？');
      this.intro = 2.8;
      this.paint();
    }

    newRound() {
      this.round++;
      this.intro = this.shake = this.tell = 0;
      this.step = null;
      this.hover = -1;
      this.shield = [false,false];
      this.known = [new Map(),new Map()];
      this.used = new Set();
      this.bad = pick(ids);
      this.triedMagic = this.lastTea = this.playerProbed = false;
      this.secret = -1;
      for (const [side,hand] of this.hands.entries()) {
        const pool=side && this.human ? ['force','peek','bread','tea'] : Object.keys(cards);
        const count = this.round === 1 ? 2 : 1;
        for (let j=0; j<count && hand.length<3; j++) hand.push(pick(pool));
      }
      this.say(0, '再来。刚才那一下，我可记住了。');
      this.turn((this.human+this.round-1)%2);
    }

    get remaining() { return ids.filter(i => !this.used.has(i)); }
    get ready() { return this.phase === 'turn' && this.side === this.human; }
    sound(name) { this.game.sound.playSFX('whale_'+name); }

    say(who, line) {
      this.intro = 0;
      this.speaker = who;
      this.line = line;
      this.voice = 2.35;
    }

    turn(side, tea=false) {
      this.sensed=false;
      if (side===1 && this.human===1 && this.mode==='scheming') {
        this.risk=pick(peekRisks.filter(value=>value!==this.risk));
      }
      this.side = side;
      this.selected = -1;
      this.lastTea = tea;
      this.phase = 'turn';
      this.wait = 1.15;
      this.paint();
    }

    legal(card) {
      if (card === 'tea') return !this.lastTea;
      if (card === 'bread') return !this.shield[this.side];
      if (card === 'peek') return this.remaining.some(i => !this.known[this.side].has(i));
      return true;
    }

    select(index) {
      if (!this.ready) return;
      const card = this.hands[this.human][index];
      if (!card || !this.legal(card)) return;
      if (card === 'force' || card === 'peek') {
        this.selected = this.selected === index ? -1 : index;
        this.paint();
      } else this.play(index);
    }

    selectable(i) {
      return this.ready && i >= 0 && i < ids.length && !this.used.has(i) &&
        !(this.hands[this.human][this.selected] === 'peek' && this.known[this.human].has(i));
    }

    choose(i) {
      if (!this.selectable(i)) return;
      if (this.selected >= 0) this.play(this.selected, i);
      else this.press(this.human,i);
    }

    play(index, tooth) {
      const side = this.side, hand = this.hands[side], card = hand[index];
      if (this.phase !== 'turn' || !card || !this.legal(card)) return;
      if ((card === 'peek' || card === 'force') && !this.remaining.includes(tooth)) return;
      if (card === 'peek' && this.known[side].has(tooth)) return;
      const revealSafe = card==='shuffle' && side===0 && this.remaining.length>=3;
      this.serve(card,revealSafe);
      hand.splice(index,1);
      this.selected = -1;
      this.wait = SERVE_TIME;
      switch (card) {
        case 'force':
          this.say(side, side ? '桑多涅，尝尝皎月渺渺。这颗牙就拜托啦。' : '哥伦比娅，尝尝晶螺糕。乖，去踩这颗！');
          if (side) {
            this.phase = 'sharing';
            this.serving.tooth = tooth;
            this.paint();
          } else this.press(1,tooth);
          return;
        case 'tea':
          this.sound('safe');
          this.say(side, side ? '花草香茶真香。桑多涅先吧。' : '容我品一口花草香茶。哥伦比娅先请。');
          this.shield[side] = false;
          if (side) {
            this.phase = 'drinking';
            this.paint();
          } else this.turn(1,true);
          return;
        case 'peek':
          this.known[side].set(tooth,tooth === this.bad);
          if (side === this.human) this.playerProbed = true;
          this.sound('peek');
          this.say(side, side ? '含着果果软糖，听听它的声音……' : '慢慢吃膨膨泡芙，容我看一眼……');
          break;
        case 'shuffle':
          this.reshuffle(revealSafe);
          this.say(1, side ? '果果软糖换个口味，坏牙也换个位置吧。' : '呜……好苦。坏牙在哪儿来着？');
          break;
        case 'bread':
          if (this.hp[side] < 2) {
            this.hp[side]++;
            this.say(side, side ? '好甜……又有精神了。' : '德波小蛋糕……嗯，总算缓过劲了。');
          } else {
            this.shield[side] = true;
            this.say(side, side ? '德波小蛋糕，替我挡一下吧。' : '先尝块德波小蛋糕。哼，这下咬不到我了。');
          }
          this.sound('safe');
          break;
      }
      this.paint();
    }

    reshuffle(revealSafe) {
      this.bad = pick(this.remaining);
      this.known.forEach(m => m.clear());
      if (revealSafe) {
        const safeTip = pick(this.remaining.filter(i => i !== this.bad));
        this.known[0].set(safeTip,false);
      }
      this.playerProbed = false;
      this.secret = -1;
      this.tell = 0;
      this.shake = 0.38;
      this.sound('shuffle');
    }

    dish(card) {
      if (this.human && sweets[card]) {
        return [sweets[card][0],card==='force' ? '投喂 · 指定桑多涅踩牙' : '自享 · 探查一颗牙',sweets[card][2]];
      }
      return cards[card];
    }

    // 木偶大人偶尔装作没看见。按钮保留原始风险，只有偷瞄判定享受保护。
    // 连续次数按本局实际偷瞄计算，跳过回合或换轮均保留。
    get catchChance() {
      if (this.risk===null || this.caughtStreak>=2) return 0;
      const base=this.risk<=35 ? 10 : this.risk<=50 ? this.risk*7/10 : this.risk;
      return this.caughtStreak===1 ? base/2 : base;
    }

    sense() {
      if (!this.human || !this.ready || this.mode!=='scheming' || this.sensed) return;
      this.sensed=true;
      this.selected=-1;
      const caught=Math.random()<this.catchChance/100;
      this.caughtStreak=caught ? this.caughtStreak+1 : 0;
      if (caught) {
        const reward=this.remaining.length>=3;
        this.serve('shuffle',reward,0);
        this.reshuffle(reward);
        this.phase='caught';
        this.say(0,'……哥伦比娅，蒙着眼还在用月矩力偷看？把这杯喝了！');
        el('wh-serving').querySelector('span').textContent='被桑多涅抓包 · 视野清空并重洗';
      } else {
        this.known[1].set(this.bad,true);
        this.playerProbed=true;
        this.sensedTooth=this.bad;
        this.tell=.48;
        this.sound('peek');
        this.say(1,'嘘……听见坏牙的声音了。');
      }
      this.paint();
    }

    think() {
      const ai=this.side, hand=this.hands[ai], available=this.remaining, known=this.known[ai];
      const has = name => hand.includes(name) && this.legal(name);
      const play = (name,i) => this.play(hand.indexOf(name),i);
      // 每轮只在自己的第一次决策时掷一次。重洗后本轮不再获得神谕。
      if (ai && !this.triedMagic) {
        this.triedMagic = true;
        if (this.mode === 'scheming' && Math.random() < 0.6) {
          this.secret = this.bad;
          this.tell = 0.48;
          this.wait = 1.18;
          this.say(0, '……哥伦比娅，刚才是不是偷看了？');
          this.paint();
          return;
        }
      }
      const danger = ai && this.secret >= 0 ? this.secret : available.find(i => known.get(i));
      const unknown = available.filter(i => !known.has(i));
      const safe = available.filter(i => known.get(i) === false || (danger !== undefined && i !== danger));
      if (has('force') && (danger !== undefined || unknown.length === 1)) return play('force',danger ?? unknown[0]);
      if (this.hp[ai] < 2 && has('bread')) return play('bread');
      if (!ai && has('shuffle') && available.length>1 && this.playerProbed) return play('shuffle');
      if (safe.length) return this.press(ai,pick(safe));
      if (has('peek') && available.length > 1) return play('peek',pick(unknown));
      if (has('tea') && available.length <= 2) return play('tea');
      if (has('force') && (available.length <= 3 || Math.random()<0.35)) return play('force',pick(unknown));
      if (has('bread')) return play('bread');
      if (has('shuffle') && available.length > 1 && this.playerProbed) return play('shuffle');
      this.press(ai,pick(unknown.length ? unknown : available));
    }

    press(actor,index) {
      this.phase = 'step';
      this.selected = -1;
      this.hover = -1;
      this.intro = 0;
      if (actor === this.side) this.say(actor,actor ? '小鲸鱼，轻一点呀。' : '让我试试这颗。');
      this.step = {actor,index,age:0,hit:false,pressed:false};
      this.paint();
    }

    resolve(step) {
      const { actor, index } = step;
      step.pressed = true;
      step.hit = index === this.bad;
      this.used.add(index);
      this.known.forEach(m => m.delete(index));
      if (step.hit) {
        step.blocked = this.shield[actor];
        if (!step.blocked) this.hp[actor]--;
        this.say(actor, step.blocked ? '还好，小鲸鱼更喜欢点心！' :
          actor ? '呜……它真的咬下来了。' : '法洁欧，快把它撬开！');
      } else {
        this.say(actor, actor ? pick(['它好像很喜欢我呢。','轮到桑多涅了。']) :
          pick(['哼，果然如此。','瞧，根本没什么难的。']));
        this.sound('safe');
      }
      this.shield.fill(false);
      this.paint();
    }

    finish(winner) {
      this.phase = 'done';
      this.resultAge = 0;
      this.winner = winner;
      const row = this.book[this.mode];
      if (winner === this.human) { row.wins++; row.streak++; }
      else { row.losses++; row.streak = 0; }
      try { localStorage.setItem(KEY, JSON.stringify(this.stats)); } catch { this.saved = false; }
      this.say(winner,winner ? '这回也要留下来陪我喝茶哦。' : '上次输的那两局，总算扳回来了！');
      this.paint();
    }

    update(dt) {
      if (this.phase==='done') this.resultAge += dt;
      if (this.serving && (this.serving.time-=dt)<=0) {
        const {tooth} = this.serving;
        this.serving = null;
        el('wh-serving').hidden = true;
        if (this.phase==='caught') this.phase='turn';
        if (this.phase === 'drinking') {
          this.turn(0,true);
          return;
        }
        if (this.phase === 'sharing') {
          this.press(0,tooth);
          return;
        }
        this.paint();
      }
      this.voice = Math.max(0,this.voice-dt);
      this.shake = Math.max(0,this.shake-dt);
      if (this.intro > 0 && (this.intro-=dt)<=0) {
        this.say(0,'连输两局了……这次非让它咬哥伦比娅一口！');
        this.paint();
      }
      if (this.tell > 0 && (this.tell-=dt)<=0) this.paint();
      if (this.phase === 'turn' && this.side !== this.human && (this.wait-=dt)<=0) this.think();
      if (this.phase !== 'step') return;
      const step = this.step;
      step.age += dt;
      if (!step.touched && step.age >= TOUCH) {
        step.touched = true;
        this.sound('step');
      }
      if (!step.pressed && step.age >= RESOLVE) this.resolve(step);
      if (step.hit && !step.slam && step.age>=SLAM) {
        step.slam = true;
        this.shake = 0.27;
        this.sound('bite');
      }
      if (step.age < (step.hit ? BITE_END : SAFE_END)) return;
      this.step = null;
      if (!step.hit) this.turn(1-this.side);
      else if (!this.hp[step.actor]) this.finish(1-step.actor);
      else this.newRound();
    }

    paint() {
      const row = this.book[this.mode], name = modes[this.mode];
      el('wh-mode').textContent = name+' ⇄';
      el('wh-stats').textContent = row.wins+' 胜  '+row.losses+' 负  ·  连胜 '+row.streak;
      el('wh-serving').classList.toggle('closeup',!!this.step);
      const who = this.step?.actor ?? this.side, done = this.phase === 'done';
      const turn = done ? '茶会结束' : this.step ? (who ? '哥伦比娅' : '桑多涅')+'踩下这颗牙' :
        this.phase==='sharing' ? '哥伦比娅在分享皎月渺渺' : this.phase==='drinking' ? '哥伦比娅在品茶' :
        this.phase==='caught' ? '月矩力偷瞄被发现了' :
        !this.ready ? (this.side ? '哥伦比娅' : '桑多涅')+'思考中' : this.selected>=0 ? '请选择牙齿' :
        '轮到'+(this.human ? '哥伦比娅' : '桑多涅')+'点牙了';
      el('wh-turn').textContent = '第 '+this.round+' 轮  ·  '+turn;
      const magic=el('wh-peek');
      magic.hidden=!(this.human && this.mode==='scheming');
      magic.disabled=!this.ready || this.sensed;
      magic.textContent=this.side!==this.human ? '🌙 月矩力偷瞄 · 等待回合' : this.sensed ? '🌙 本回合已偷瞄' : '🌙 月矩力偷瞄 · '+this.risk+'% 抓包';
      el('wh-count').textContent = this.hands[1-this.human].length+' 份';
      this.people.forEach((person,i)=>{
        const hurt = this.step?.hit && this.step.actor === i && !this.step.blocked;
        const face = i ? (this.tell>0 ? 'columbina_sing' : hurt || this.winner===0 ? 'columbina_bonk' : 'columbina_avatar') :
          hurt || this.winner===1 || this.phase==='caught' ? 'sandrone_angry' : this.selected>=0 || this.winner===0 ? 'sandrone_idea' : 'sandrone_avatar';
        const eating = this.serving?.guest === i;
        person.classList.toggle('tasting',eating);
        person.querySelector('img').src = art(eating ? (i ? 'card_bread' : 'card_tea') : face);
        person.querySelector('strong').textContent = '♥'.repeat(this.hp[i])+'♡'.repeat(2-this.hp[i])+(this.shield[i]?' 🛡':'');
        person.classList.toggle('active', (this.winner ?? who)===i);
      });
      const tray = el('wh-hand');
      tray.replaceChildren();
      const target = this.hands[this.human][this.selected];
      const label = target ? this.dish(target)[0] : (this.speaker ? '哥伦比娅' : '桑多涅');
      el('wh-speaker').textContent = label+'：';
      el('wh-text').textContent = target
        ? (target==='peek'?'点一颗未探查的牙':'点一颗牙让她踩')+'（再选取消）'
        : this.line;
      let available = 0;
      this.hands[this.human].forEach((card,i)=>{
        const [title,help,key] = this.dish(card), b = document.createElement('button');
        b.disabled = !this.ready || !this.legal(card);
        if (!b.disabled) available++;
        const detail = card==='tea' && this.lastTea ? '不能连续跳过' :
          card==='shuffle' && this.remaining.length<3 ? '投喂 · 清空记忆并重洗' :
          card==='bread' ? this.shield[this.human]?'已有护盾':this.hp[this.human]<2?'自享 · 回复一心':'自享 · 挡咬一次' : help;
        b.innerHTML = '<img class="wh-dish" src="'+dishImage(key)+'" alt=""><span>'+title+'<small>'+detail+'</small></span>';
        b.title = detail;
        b.setAttribute('aria-pressed',this.selected===i);
        b.onclick = () => this.select(i);
        tray.append(b);
      });
      el('wh-tab').querySelector('b').textContent = available;
      if (!tray.childElementCount) tray.textContent = '下一轮再添茶点';
      const result = el('wh-result');
      result.classList.toggle('hidden',!done);
      if (done) result.innerHTML = '<img alt="" src="'+art(this.winner?'gameover_caught':'gameover_poke')+
        '"><div><small>祈月之夜 · '+name+'</small><h2>'+(this.winner?'哥伦比娅赢了':'桑多涅获胜')+
        '</h2><p>'+this.line+'</p><button>再来一局</button></div>';
      if (done) result.querySelector('button').onclick = () => this.start(this.mode);
    }
  }

  // 舞台资源只构建一次。独立相机和场景共用原 WebGLRenderer 与已加载的 PMX。
  const tau = Math.PI*2;
  function material(color,metalness=0.18,roughness=0.44) {
    const mat = new T.MeshStandardMaterial({color,metalness,roughness});
    mat.userData.outlineParameters = {visible:false};
    return mat;
  }
  function flat(color,map=null) {
    const mat = new T.MeshBasicMaterial({color,map,transparent:!!map,depthWrite:!map});
    mat.userData.outlineParameters = {visible:false};
    return mat;
  }
  function texture(w,h,draw) {
    const canvas = document.createElement('canvas');
    canvas.width=w; canvas.height=h;
    draw(canvas.getContext('2d'),w,h);
    const map = new T.CanvasTexture(canvas);
    map.encoding=T.sRGBEncoding;
    return map;
  }
  function put(parent,obj,x=0,y=0,z=0) {
    parent.add(obj);
    obj.position.set(x,y,z);
    return obj;
  }
  function mesh(parent,geo,mat,...pos) { return put(parent,new T.Mesh(geo,mat),...pos); }
  function tube(parent,points,r,mat) {
    const curve = new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    return mesh(parent,new T.TubeGeometry(curve,32,r,8),mat);
  }
  function rounded(w,h,r) {
    const s = new T.Shape(), x=w/2, y=h/2;
    s.moveTo(-x+r,-y);
    s.lineTo(x-r,-y); s.quadraticCurveTo(x,-y,x,-y+r);
    s.lineTo(x,y-r); s.quadraticCurveTo(x,y,x-r,y);
    s.lineTo(-x+r,y); s.quadraticCurveTo(-x,y,-x,y-r);
    s.lineTo(-x,-y+r); s.quadraticCurveTo(-x,-y,-x+r,-y);
    return s;
  }

  class WhaleStage {
    constructor(renderer) {
      this.r = renderer;
      this.scene = new T.Scene();
      this.camera = new T.PerspectiveCamera(32,1,0.1,150);
      this.ray = new T.Raycaster();
      this.actors = [renderer.actors.sandrone,renderer.actors.columbina];
      this.build();
    }

    attach() {
      const r = this.r;
      this.previous = { clip:r.renderer.localClippingEnabled, rim:r.actorRim.value };
      r.renderer.localClippingEnabled=false;
      r.actorRim.value=0.16;
      r.overlayCtx?.clearRect(0,0,r.width,r.height);
      if (r.tea) r.tea.root.visible=false;
      this.actors.forEach(a=>{
        this.scene.add(a.root);
        if (a.benchGroup) a.benchGroup.visible=false;
        if (a.magnetRing) a.magnetRing.visible=false;
        if (a.modelWrap && a.isRevealed) a.modelWrap.visible=true;
        a.standeeGroup.position.y=0;
      });
      this.first=true;
    }

    detach() {
      const r=this.r;
      for (const a of this.actors) {
        a.root.rotation.set(0,0,0);
        a.root.scale.setScalar(1);
        a.shadowDisk.visible=true;
        r.scene.add(a.root);
      }
      r.renderer.localClippingEnabled=this.previous.clip;
      r.actorRim.value=this.previous.rim;
      r.wasTitle = undefined;
      el('wh-stage').style.cursor='';
    }

    build() {
      const scene=this.scene;
      scene.background=texture(1536,1024,(g,w,h)=>{
        const sky=g.createLinearGradient(0,0,0,h);
        sky.addColorStop(0,'#08132e'); sky.addColorStop(0.46,'#22406a');
        sky.addColorStop(0.69,'#316284'); sky.addColorStop(1,'#0b1733');
        g.fillStyle=sky;g.fillRect(0,0,w,h);
        for(let i=0;i<700;i++){
          const x=Math.random()*w,y=Math.random()*h*0.65;
          g.fillStyle='rgba(211,242,255,'+(0.18+Math.random()*0.55)+')';
          g.beginPath();g.arc(x,y,Math.random()*1.7,0,tau);g.fill();
          if(i%16===0){g.fillRect(x-4,y-0.5,8,1);g.fillRect(x-0.5,y-5,1,10);}
        }
        for(let i=0;i<3;i++){
          g.fillStyle=['#254568','#1b375a','#102a49'][i];
          g.beginPath(); g.moveTo(0,h);
          for(let x=0;x<=w;x+=8)g.lineTo(x,h*(0.54+i*0.055)+44*Math.sin(x*0.009+i*3)+21*Math.sin(x*0.025+i));
          g.lineTo(w,h);g.fill();
        }
        for(let i=0;i<480;i++){
          g.fillStyle='rgba(128,221,255,'+Math.random()*0.18+')';
          g.fillRect(Math.random()*w,h*(0.67+Math.random()*0.32),4+Math.random()*104,1.6);
        }
      });
      scene.add(new T.HemisphereLight(0xc7def5,0x60688d,0.49));
      put(scene,new T.DirectionalLight(0xffedd4,0.94),-5,10,8);
      put(scene,new T.DirectionalLight(0x89eaff,0.83),4,6,-6);
      const shell=material(0x38b8b6,0.25), mint=material(0x89e3cf), deep=material(0x135876);
      const bronze=material(0x34525a,0.52), brass=material(0xf1bc76,0.43);
      const cream=material(0xffefd1), ivory=material(0xfff9eb), red=material(0x662737), berry=material(0x923c48);
      const stone=material(0x2a485d), slate=material(0x15283d), pale=material(0x637d93);
      const light=flat(0xffb35b), white=flat(0xfff7d7), black=material(0x102239);
      const sphere=new T.SphereGeometry(1,32,20);
      const oval=(p,m,x,y,z,a,b,c)=>{
        const o=mesh(p,sphere,m,x,y,z);o.scale.set(a,b,c);return o;
      };
      const halo=texture(128,128,(g)=>{
        const grad=g.createRadialGradient(64,64,0,64,64,64);
        grad.addColorStop(0,'#fff'); grad.addColorStop(.35,'#ffffff77');grad.addColorStop(1,'#ffffff00');
        g.fillStyle=grad;g.fillRect(0,0,128,128);
      });
      const glow=(p,x,y,z,size,color,opacity)=>{
        const m=new T.SpriteMaterial({map:halo,color,opacity,transparent:true,blending:T.AdditiveBlending,depthWrite:false});
        m.userData.outlineParameters={visible:false};
        const obj=put(p,new T.Sprite(m),x,y,z);obj.scale.setScalar(size);return obj;
      };
      const disk=(p,m,r,h,x,y,z,n=8)=>{
        const o=mesh(p,new T.CylinderGeometry(r,r*1.03,h,n),m,x,y,z);
        o.rotation.y=Math.PI/n;return o;
      };
      for(const [y,r,h,m] of [[-.82,9.6,.42,slate],[-.57,9.42,.1,brass],[-.38,9.12,.32,stone],[-.18,8.85,.08,pale],[-.08,8.65,.16,stone]]) {
        disk(scene,m,r,h,0,y,0).scale.z=.78;
      }
      for(const r of [7.96,8.08]){
        const trim=mesh(scene,new T.RingGeometry(r-.025,r,8,1,Math.PI/8),brass,0,.012,0);
        trim.rotation.x=-Math.PI/2; trim.scale.y=.78;
      }
      for(let side of [-1,1]){
        const lamp=put(scene,new T.Group(),7.1*side,0,-1.1);
        for(const [y,r,h,m] of [[.18,.72,.36,slate],[.41,.61,.1,brass],[1.18,.47,1.5,stone],
          [1.93,.6,.15,pale],[2.08,.65,.15,bronze],[2.62,.45,.96,light],[3.15,.68,.15,brass],[3.3,.56,.21,slate],[3.49,.28,.2,brass]]) disk(lamp,m,r,h,0,y,0);
        for(let x of [-.33,.33])for(let z of [-.33,.33])disk(lamp,bronze,.055,1.1,x,2.62,z);
        oval(lamp,light,0,3.72,0,.12,.24,.12);
        glow(lamp,0,2.6,.47,3.6,0xffad4b,.65);
        put(lamp,new T.PointLight(0xffaa55,0.85,6),0,2.5,.4);
      }
      // 铆接鲸身的上下颚以背部为铰链，牙齿与舌坠各自沿局部坐标运动。
      this.machine=put(scene,new T.Group());
      const base=this.machine;
      const shadow=flat(0x071021,halo);
      shadow.opacity=.85;
      const contact=mesh(base,new T.PlaneGeometry(13,11),shadow,0,.025,0);
      contact.rotation.x=-Math.PI/2;
      // 阴影只投在当前踏板上，跟随两只脚的踝骨，不改变庭院角色的阴影。
      this.soles=['左','右'].map(side=>{
        const mark=mesh(scene,new T.PlaneGeometry(.35,.58),flat(0x522e28,halo));
        mark.rotation.order='YXZ';
        mark.rotation.x=-Math.PI/2;
        mark.renderOrder=3;
        return {side,mark};
      });
      // 翻盖在局部 XY 平面建模。上颚、牙槽、绑带随同一根横轴转动。
      const armor=material(0x235b70,.42), edge=material(0x132f41,.5);
      const copper=material(0xc5783b,.52), enamel=material(0xe9dfc9,.09);
      const wine=material(0x642723,.24,.64), inset=material(0x3e1c20,.26);
      const panel=material(0x85382a,.29,.72), steel=material(0x6a777b,.6);
      const cut=(vertices)=>{
        const s=new T.Shape();
        vertices.forEach(([x,y],i)=>i ? s.lineTo(x,y) : s.moveTo(x,y));
        s.closePath();
        return s;
      };
      const solid=(shape,depth,bevel=.045)=>new T.ExtrudeGeometry(shape,{
        depth,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,curveSegments:6
      });
      const plate=(parent,vertices,mat,z,d,b)=>mesh(parent,solid(cut(vertices),d,b),mat,0,0,z);
      const border=(parent,vertices,inner,mat,z,d,b)=>{
        const s=cut(vertices);
        s.holes.push(cut(inner));
        return mesh(parent,solid(s,d,b),mat,0,0,z);
      };
      const shrink=(points,k,y0=3)=>points.map(([x,y])=>[x*k,(y-y0)*k+y0]);
      const boltGeo=new T.CylinderGeometry(1,1,.56,8);
      const bolt=(p,x,y,z,r,m)=>{
        const o=mesh(p,boltGeo,m,x,y,z);
        o.rotation.x=Math.PI/2; o.scale.setScalar(r);
        return o;
      };
      const deck=put(base,new T.Group());
      deck.rotation.x=-Math.PI/2;
      const outside=[[-4.45,2.53],[-4.56,-.54],[-3.97,-2.18],[-2.12,-3.74],[2.12,-3.74],
        [3.97,-2.18],[4.56,-.54],[4.45,2.53]];
      const inside=shrink(outside,.91,0);
      plate(deck,shrink(outside,1.07,0),slate,.02,.21,.065);
      plate(deck,shrink(outside,1.035,0),pale,.26,.14,.035);
      plate(deck,outside,armor,.44,.24,.047);
      plate(deck,inside,wine,.65,.18,.03);
      border(deck,outside,inside,enamel,.65,.32,.04);
      const hatch=[[-2.65,2.02],[-2.82,.84],[-1.78,-1.03],[-.92,-1.46],[.92,-1.46],[1.78,-1.03],[2.82,.84],[2.65,2.02]];
      plate(deck,hatch,panel,.84,.095);
      border(deck,shrink(hatch,.88,0),shrink(hatch,.85,0),wine,.993,.014,.005);
      for(const [x,y] of shrink(hatch,.935,0)){
        bolt(deck,x,y,1.004,.093,bronze);
        mesh(deck,new T.BoxGeometry(.116,.018,.012),pale,x,y,1.032).rotation.z=-.5;
      }
      const jaw=this.jaw=put(base,new T.Group(),0,1.94,-2.56);
      const profile=[[-4.27,0],[-4.38,1.48],[-3.91,3.95],[-2.12,6.26],[-1.73,6.54],
        [1.73,6.54],[2.12,6.26],[3.91,3.95],[4.38,1.48],[4.27,0]];
      const lip=shrink(profile,.93), throat=shrink(profile,.784);
      plate(jaw,shrink(profile,.95),edge,-1.27,.42,.14);
      plate(jaw,profile,armor,-.91,.72,.105);
      border(jaw,profile,lip,edge,-.18,.19,.055);
      border(jaw,lip,throat,enamel,-.12,.44,.055);
      plate(jaw,throat,wine,-.16,.24,.04);
      const inner=shrink(profile,.51);
      plate(jaw,inner,inset,.09,.07);
      plate(jaw,shrink(inner,.88),red,.16,.04);
      border(jaw,shrink(inner,1.045),inner,panel,.13,.14,.015);
      plate(jaw,[[-.17,.44],[-.17,2.53],[.17,2.53],[.17,.44]],panel,.18,.17);
      bolt(jaw,0,2.56,.37,.36,copper);
      bolt(jaw,0,2.56,.48,.19,steel);
      // 盖背的蓝绿甲片与两道铆钉箍，合颚时从上方看到。
      plate(jaw,shrink(profile,.83),shell,-1.61,.4,.12);
      plate(jaw,shrink(profile,.7),deep,-1.72,.26,.075);
      for(const s of [-1,1]){
        const mirror=points=>points.map(([x,y])=>[s*x,y]);
        const flank=mirror([[3.36,.14],[4.38,.14],[4.48,1.58],[4,3.94],[3.54,3.7],[3.9,1.54]]);
        plate(jaw,flank,armor,-.96,.87,.056);
        plate(jaw,mirror([[2.09,6.35],[3.99,3.98],[3.65,3.82],[1.84,6.11]]),deep,-.88,.89,.04);
        for(const k of [.32,.62]){
          const x=2.03+1.86*k, y=6.24-2.31*k;
          const strip=mesh(jaw,new T.BoxGeometry(.64,.21,1.32),bronze,s*x,y,-.46);
          strip.rotation.z=s*.68;
          bolt(jaw,s*x,y,.22,.076,copper);
        }
        tube(jaw,mirror([[1.94,6.43],[2.77,5.42],[3.91,4.0]]).map(([x,y])=>[x,y,.076]),.037,light);
        plate(jaw,mirror([[.26,5.39],[1.33,5.28],[2.94,3.41],[1.7,3.92]]),mint,-1.78,.065,.02);
        plate(jaw,mirror([[.8,5.18],[1.12,5.16],[1.91,4.24],[1.53,4.42]]),brass,-1.83,.042,.014);
        const eye=put(jaw,new T.Group(),s*3.29,2.65,-1.12);
        eye.rotation.y=-s*.66;
        plate(eye,[[-.58,-.37],[-.64,.19],[-.37,.51],[.41,.51],[.64,.19],[.54,-.37]],edge,-.22,.33);
        plate(eye,[[-.46,-.28],[-.51,.15],[-.29,.39],[.32,.39],[.51,.15],[.44,-.28]],cream,-.275,.05,.02);
        tube(eye,[[s*.32,.21,-.34],[-s*.27,0,-.34],[s*.32,-.18,-.34]],.061,black);
        oval(jaw,mint,s*2.44,1.12,-1.43,.38,.46,.53);
        for(const [x,y,r] of [[.62,2.3,.31],[1.33,2.72,.2],[.57,1.68,.15]])
          oval(jaw,cream,s*x,y,-1.74,r,.19,.04);
        // 两侧立式轴承与外展机械鳍
        const hinge=put(base,new T.Group(),s*3.79,1.34,-1.73);
        const fin=put(hinge,new T.Group(),0,0,-.18);
        const blade=mirror([[.09,-.25],[1.51,-.09],[3.58,2.51],[3.62,2.92],[2.42,2.79],[.84,1.81]]);
        plate(fin,blade,edge,-.42,.43,.085);
        plate(fin,mirror([[.19,.12],[1.39,.16],[3.4,2.66],[2.42,2.6],[.96,1.67]]),armor,.05,.2);
        plate(fin,mirror([[.44,.74],[1.34,1.22],[3.2,2.59],[2.5,2.5],[1.03,1.64]]),shell,.25,.065,.03);
        plate(fin,mirror([[.42,.35],[1.31,.63],[2.69,2.13],[1.29,1.07]]),enamel,.3,.05,.026);
        for(let j=0;j<3;j++)bolt(fin,s*(1.16+j*.38),.79+j*.33,.41,.062,brass);
        for(const [z,r,m] of [[.02,1.02,edge],[.33,.82,steel],[.6,.62,copper],[.79,.46,bronze],[.91,.22,light]])
          bolt(hinge,0,0,z,r,m);
        const corner=plate(base,mirror([[3.19,.84],[3.52,1.68],[3.94,1.62],[4.05,.84]]),enamel,-1.34,.78);
        corner.rotation.x=.06;
      }
      mesh(base,new T.BoxGeometry(6.14,1.32,.98),wine,0,1.36,-1.95);
      for(const s of [-1,1]){
        mesh(base,new T.BoxGeometry(1.48,1.22,1.25),steel,s*2.92,1.47,-1.95);
        for(const x of [2.22,3.62])mesh(base,new T.BoxGeometry(.16,1.3,1.38),bronze,s*x,1.47,-1.95);
      }
      bolt(base,0,1.63,-1.34,.48,copper);
      bolt(base,0,1.63,-1.16,.23,brass);
      // 上齿内凹，槽底做暗，齿沿留出奶白倒角。
      const socketShape=rounded(1.06,.83,.24);
      socketShape.holes.push(rounded(.72,.51,.15));
      const socket=solid(socketShape,.43,.045);
      const cavity=solid(rounded(.73,.52,.15),.03,.01);
      const ceramic=material(0x97836f,.08,.79);
      const pad=solid(rounded(1.21,.96,.27),.13,.03);
      for(const s of [-1,1]){
        for(const [x,y,a] of [[.66,5.01,.04],[1.91,4.29,.79],[2.59,3.03,1.2],[2.85,1.65,1.47]]){
          const mount=put(jaw,new T.Group(),s*x,y,.13);
          mount.rotation.z=-s*a;
          mesh(mount,pad,panel);
          mesh(mount,socket,ivory,0,0,.15);
          mesh(mount,cavity,ceramic,0,0,.15);
        }
      }
      this.fish=put(jaw,new T.Group(),0,4.91,.87);
      disk(this.fish,brass,.028,1.94,0,-.97,0);
      bolt(this.fish,0,0,0,.135,bronze);
      const lure=put(this.fish,new T.Group(),0,-2.18,0);
      oval(lure,deep,0,0,0,.74,.49,.46);
      oval(lure,shell,.18,.18,.1,.59,.35,.38);
      oval(lure,mint,.31,.25,.26,.36,.21,.26);
      for(const s of [-1,1])oval(lure,shell,-.74,s*.14,0,.32,.16,.13).rotation.z=-s*.48;
      oval(lure,black,.35,.01,.44,.089,.089,.06);
      oval(lure,white,.33,.042,.49,.026,.026,.025);
      glow(lure,0,0,-.3,1.84,0x60ffe6,.24);
      const tile=solid(rounded(1.32,1.25,.28),.4,.054);
      const cap=solid(rounded(1.33,1.26,.27),.105,.047);
      const groove=solid(rounded(1.34,1.27,.27),.075,.02);
      for (const geo of [tile,cap,groove]) geo.rotateX(-Math.PI/2);
      const sign=(text,color)=>{
        const map=texture(128,128,(g)=>{
          g.shadowColor='#0e1832';g.shadowBlur=9;
          g.fillStyle=color;g.font='bold 80px sans-serif';g.textAlign='center';
          g.fillText(text,64,93);
        });
        const mat=new T.SpriteMaterial({map,transparent:true,depthTest:false,depthWrite:false});
        mat.userData.outlineParameters={visible:false};
        const spr=new T.Sprite(mat);spr.renderOrder=12;spr.scale.setScalar(.9);
        return spr;
      };
      this.targets=[];
      // 从中线向外给出半边牙弧，另一半镜像。只缩放水平面，保持齿面高度与脚底落点一致。
      const arc=[[.72,2.64,.10],[2.14,2.10,.56],[3.09,.77,1.10]];
      this.teeth=ids.map(i=>{
        const left=i<arc.length;
        const [offset,z,angle]=arc[left ? arc.length-1-i : i-arc.length];
        const x=left ? -offset : offset;
        const root=put(base,new T.Group(),x,.9,z);
        root.rotation.y=left ? -angle : angle;
        root.scale.set(.87,1,.90);
        const body=mesh(root,tile,material(0xf1e6d5));
        const seam=mesh(root,groove,bronze,0,.435,0);
        const lid=mesh(root,cap,material(0xfff6df),0,.545,0);
        const map=texture(256,256,()=>{});
        map.anisotropy=Math.min(8,this.r.renderer.capabilities.getMaxAnisotropy());
        const top=mesh(root,new T.PlaneGeometry(1.3,1.23),flat(0xffffff,map),0,.704,0);
        top.rotation.x=-Math.PI/2;
        for(const part of [body,seam,lid,top]){
          part.userData.index=i;
          this.targets.push(part);
        }
        const aura=glow(root,0,.77,.02,2.1,0x6effff,.4);
        const outline=mesh(root,new T.RingGeometry(.9,.96,36),flat(0xbfffff),0,.14,0);
        outline.rotation.x=-Math.PI/2;
        const good=put(root,sign('✓','#97ffdc'),0,1.22,.2);
        const bad=put(root,sign('!','#ff9b91'),0,1.22,.2);
        const tell=put(root,sign('▼','#ffffff'),0,1.24,.2);
        const tooth={root,body,lid,map,aura,outline,good,bad,tell,x,z,index:i};
        this.lightTooth(tooth,-1);
        return tooth;
      });
      for(let i=0;i<48;i++){
        const a=i*tau/48;
        const diamond=mesh(scene,new T.OctahedronGeometry(.084),i%3?brass:light,7.08*Math.cos(a),.04,5.49*Math.sin(a));
        diamond.scale.y=.4;
      }
      const points = new T.BufferGeometry();
      points.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:140},()=>[
        (Math.random()-.5)*27,Math.random()*11,-3-Math.random()*8
      ]).flat(),3));
      const starMat = new T.PointsMaterial({size:.095,color:0xffe8b3,map:halo,transparent:true,depthWrite:false});
      starMat.userData.outlineParameters={visible:false};
      this.dust=put(scene,new T.Points(points,starMat));
      // 两端悬灯在远景收边，留出中间的机关和两侧人物轮廓。
      const stringMat=material(0x243c58);
      for(const side of [-1,1]) {
        const cable=[];
        for(let i=0;i<=16;i++){
          const u=i/16, x=side*(7.6+15*u), y=8.6-2.5*Math.sin(Math.PI*u)+1.5*u;
          cable.push([x,y,-6]);
          const bulb=oval(scene,light,x,y-.09,-6,.061,.093,.061);
          if(i%4===2) {
            bulb.scale.set(.16,.32,.16);
            disk(scene,bronze,.18,.08,x,y+.15,-6,6);
            disk(scene,copper,.14,.08,x,y-.39,-6,6);
            glow(scene,x,y-.07,-5.85,1.6,0xffb15c,.44);
          }
        }
        tube(scene,cable,.024,stringMat);
      }
    }

    lightTooth(tooth,progress) {
      // 两段追光在相对的两角起跑，亮过的灯段保持点亮，直到整圈闭合。
      if (tooth.progress === progress) return;
      tooth.progress = progress;
      const map=tooth.map, g=map.image.getContext('2d');
      g.clearRect(0,0,256,256);
      g.save();
      g.beginPath(); g.roundRect(24,24,208,208,35);
      g.lineWidth=17; g.strokeStyle='#c37343'; g.stroke();
      if (progress >= 0) {
        const half=2*(208-70)+Math.PI*35;
        g.shadowColor='#ffb532'; g.shadowBlur=18;
        g.lineCap='round';
        if (progress<1) g.setLineDash([Math.max(.1,half*progress),half*(1-progress)]);
        g.lineDashOffset=-half*.45;
        g.strokeStyle=progress<1 ? '#ffbd57' : '#ffda56';g.lineWidth=22;g.stroke();
        g.lineWidth=7;g.strokeStyle='#ffe990';g.stroke();
        if (progress<1) {
          g.setLineDash([18,half-18]);
          g.lineDashOffset=-half*(.45+progress)+18;
          g.strokeStyle='#fffbea';g.lineWidth=13;g.stroke();
        }
      }
      g.restore();
      map.needsUpdate=true;
    }

    hit(e) {
      if (!this.rendered) return -1;
      const rect=this.r.canvas.getBoundingClientRect();
      this.ray.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},this.camera);
      return this.ray.intersectObjects(this.targets,false)[0]?.object.userData.index ?? -1;
    }

    resultPose(actor,i,w) {
      const r=this.r, win=w.winner===i, blend=smooth(w.resultAge/.48);
      const sway=Math.sin(w.resultAge*2.5);
      const pose=(name,x,y,z)=>r.setBoneEuler(actor,name,x,y,z,blend);
      if (i===0) {
        // 胜时双手叉腰，落败时抱臂偏头。
        pose('上半身',win ? -.055 : .035,win ? .12 : -.18,.02);
        pose('頭',win ? -.22 : -.1,win ? .15 : -.62,win ? .06 : -.09);
        for (const side of ['左','右']) {
          const d=side==='左' ? 1 : -1;
          pose(side+'腕',win ? .18 : -.52,win ? 0 : -.06*d,-d*(win ? .43 : .60));
          pose(side+'ひじ',win ? 0 : -.37,-d*(win ? 1.38 : 2.17),win ? 0 : .14);
          pose(side+'手首',0,-d*.24,0);
        }
      } else {
        pose('上半身',win ? .035 : .14,-.10,win ? .065*sway : -.05);
        pose('頭',win ? -.045 : .12,win ? -.08 : -.38,win ? .055*sway : .18);
        for (const side of ['左','右']) {
          const d=side==='左' ? 1 : -1;
          pose(side+'腕',win ? -.42 : .06,0,-d*(win ? .55 : .76));
          pose(side+'ひじ',win ? -.09 : 0,-d*(win ? 2.19 : .21),win ? .78*d : 0);
          pose(side+'手首',0,-d*.1,0);
        }
      }
    }

    render(w,dt) {
      const r=this.r,t=r.time, step=w.step, age=step?.age || 0;
      const impact=step?.hit ? smooth((age-RESOLVE-.07)/.24)*(1-smooth((age-SLAM-(step.blocked ? .08 : .36))/.44)) : 0;
      this.jaw.rotation.x=.16+.009*Math.sin(t*1.3)+impact*1.39;
      this.fish.rotation.x=-this.jaw.rotation.x*(1-impact);
      this.fish.rotation.z=.14*Math.sin(t*2.2)+w.shake*Math.sin(t*30);
      this.fish.scale.setScalar(1-impact*.86);
      this.dust.rotation.y=.12*Math.sin(t*.19);
      this.machine.position.x=w.shake*Math.sin(t*95)*.57;
      const descent=smooth((age-PRESS)/(RESOLVE-PRESS));
      this.teeth.forEach((v,i)=>{
        const current=step?.index===i, down=w.used.has(i);
        const progress=current && age>=TOUCH ? clamp((age-TOUCH)/(LIT-TOUCH)) : down ? 1 : -1;
        this.lightTooth(v,progress);
        const selectable=w.selectable(i), lit=selectable && w.hover===i || current && age<TOUCH;
        v.root.position.y=.90-.56*(current ? descent : down ? 1 : 0);
        v.lid.material.color.setHex(progress>=0 ? 0xfff2ce : 0xfff6df);
        v.outline.visible=lit;
        v.aura.visible=lit || selectable;
        v.aura.material.opacity=lit ? .56 : w.selected>=0 ? .31 : .14;
        v.body.material.color.setHex(lit ? 0xbaffff : 0xf1e6d5);
        v.lid.material.emissive.setHex(w.human && w.tell>0 && w.sensedTooth===i ? 0x995aff : down && i===w.bad ? 0xcd3611 : progress===1 ? 0x955000 : lit ? 0x236170 : 0);
        v.good.visible=!down && w.known[w.human].get(i)===false;
        v.bad.visible=!down && w.known[w.human].get(i)===true;
        v.tell.visible=w.human===1 && w.tell>0 && w.sensedTooth===i;
        v.tell.material.opacity=.58*Math.sin(Math.PI*clamp(w.tell/.48));
      });
      const surface=el('wh-stage');
      surface.style.cursor=w.selectable(w.hover) ? 'pointer' : '';
      const bounds=surface.getBoundingClientRect(), camera=this.camera;
      const height=Math.max(10.7*r.height/Math.max(1,bounds.height),17.7*r.height/r.width);
      const focus=step ? smooth((age-.18)/.56)*(1-smooth((age-RESOLVE+.09)/.38)) : 0;
      const target=step && this.teeth[step.index];
      const fovHeight=height*(1-.55*focus);
      const dist=fovHeight/(2*Math.tan(camera.fov*Math.PI/360));
      const tilt=.35+.34*focus;
      const aimX=target ? target.x*focus : 0, aimY=3.88-(1.28+.45*descent)*focus, aimZ=target ? target.z*focus : 0;
      camera.position.set(aimX+w.shake*.28*Math.sin(80*t),aimY+dist*Math.sin(tilt),aimZ+dist*Math.cos(tilt));
      camera.lookAt(aimX,aimY,aimZ);
      camera.setViewOffset(r.width,r.height,0,r.height/2-bounds.top-bounds.height/2,r.width,r.height);
      const masked=w.mode==='scheming';
      const face={player:{},columbina:{eyeMask:masked,eyesClosed:masked},dialogBubbles:[]};
      if (w.phase==='caught') face.player.invulnTimer=1;
      if (w.voice>0) face.dialogBubbles.push({who:w.speaker?'columbina':'player',remaining:w.voice});
      if (step?.hit) {
        if (step.actor) face.columbina.stunTimer=1;
        else face.player.invulnTimer=1;
      }
      const done=w.phase==='done' && w.winner!==null && !step;
      if (done && w.winner===0) {
        face.player.benchTimer=1;
        face.columbina.stunTimer=1;
      }
      face.columbina.channeling=w.tell>0;
      for (const {mark} of this.soles) mark.visible=false;
      this.actors.forEach((actor,i)=>{
        const sign=i?1:-1, active=step?.actor===i;
        const retreat=active ? smooth((age-(step.hit ? SLAM+.66 : RESOLVE+.12))/.59) : 0;
        const approach=active ? smooth(age/TOUCH)*(1-retreat) : 0;
        const hop=active ? Math.sin(Math.PI*clamp(age/TOUCH))+.65*Math.sin(Math.PI*retreat) : 0;
        const recoil=active && step.hit ? smooth((age-RESOLVE)/.24) : 0;
        const startled=active ? impact : 0;
        const bounce=active && step.hit ? Math.sin(Math.PI*clamp((age-RESOLVE)/.56)) : 0;
        const landing=active && step.hit ? smooth((age-SLAM)/.34) : 0;
        // 先落前脚，再让后脚跟上。下压时膝盖微屈，起身时再放松。
        const plant=active ? smooth((age-TOUCH+.24)/.24)*(1-recoil)*approach*(1-smooth(retreat*4)) : 0;
        const catchUp=active ? 1-smooth((age-TOUCH+.025)/.19) : 0;
        const settle=active ? Math.sin(Math.PI*clamp((age-TOUCH+.025)/.32)) : 0;
        const bend=.13+.30*settle+.16*Math.sin(Math.PI*descent);
        const footY=1.604-.56*descent;
        actor.shadowDisk.visible=approach<.15;
        const front=active ? target.z+(4.37-target.z)*recoil : 0;
        actor.root.position.set(sign*5.35+(active ? (target.x-sign*5.35)*approach:0),
          .035+approach*(1-landing)*footY+.87*hop+.32*bounce-plant*(.029+1.44*(1-Math.cos(bend/2))),
          2.54+(front-2.54)*approach+.55*hop);
        actor.facingAngle=-sign*(.58+hop*.78-.29*approach);
        if (actor.modelWrap) actor.modelWrap.rotation.y=actor.facingAngle;
        actor.standeeGroup.rotation.y=0;
        const stunned=active && step.hit;
        r.applyProceduralPose(actor,i?'float':'run',hop,t*12,false,stunned,i===1 && w.tell>0,dt,this.first,false);
        if (done && actor.pmxMesh) this.resultPose(actor,i,w);
        if (active && actor.pmxMesh) {
          actor.modelWrap.position.y*=1-plant;
          r.setLegEuler(actor,'右','足',-1.3*hop-.55*startled,0,.05,1);
          r.setLegEuler(actor,'右','ひざ',1.08*hop+.96*startled,0,0,1);
          r.setBoneEuler(actor,'上半身',.14*hop+.36*startled,0,0,1);
          if (plant>0) {
            // 两人镜像站位，支撑脚在前，后脚收拢。踝部抵消髋、膝转角，保持脚掌平贴。
            const balance=settle+.6*catchUp;
            r.setBoneOffsetY(actor,'センター',0,plant);
            r.setBoneOffsetY(actor,'グルーブ',0,plant);
            r.setBoneEuler(actor,'下半身',0,0,0,plant);
            r.setBoneEuler(actor,'上半身',.10+.14*balance,sign*.075,-sign*.035,plant);
            r.setBoneEuler(actor,'上半身2',.025,0,0,plant);
            r.setBoneEuler(actor,'首',.10,0,sign*.04,plant);
            r.setBoneEuler(actor,'頭',.045-.07*descent,-sign*.10,0,plant);
            for(const {side,mark} of this.soles) {
              const dir=side==='左'?1:-1, lead=dir===sign;
              const lift=lead ? 0 : catchUp;
              const knee=bend+.64*lift;
              const hip=-knee*.5+(lead ? -.074 : .074)+.095*lift;
              r.setLegEuler(actor,side,'足',hip,dir*.055,dir*.022,plant);
              r.setLegEuler(actor,side,'ひざ',knee,0,0,plant);
              r.setLegEuler(actor,side,'足首',-hip-knee+.20*lift,0,-dir*.022,plant);
              const ankle=actor.bones[side+'足首D'] || actor.bones[side+'足首'];
              if (ankle && age>=TOUCH && retreat===0 && recoil===0) {
                ankle.bone.getWorldPosition(mark.position);
                mark.position.y=footY+.009;
                mark.rotation.y=actor.facingAngle;
                mark.translateY(-.065);
                mark.material.opacity=.6*(1-lift);
                mark.visible=true;
              }
              r.setBoneEuler(actor,side+'腕',lead ? .09 : -.23,0,-dir*((i ? .66 : .79)-.18*balance),plant);
              r.setBoneEuler(actor,side+'ひじ',0,-dir*(lead ? .34 : .64),0,plant);
            }
          }
          if (startled>0) {
            r.setLegEuler(actor,'左','足',-.5*startled,0,-.08,1);
            r.setLegEuler(actor,'左','ひざ',.95*startled,0,0,1);
            r.setBoneEuler(actor,'左腕',-.78*startled,0,-.55,1);
            r.setBoneEuler(actor,'右腕',-.78*startled,0,.55,1);
          }
        }
      });
      for(const a of this.actors) r.animateActor(a,face,false,false,dt);
      this.first=false;
      r.renderer.render(this.scene,camera);
      this.rendered=true;
    }
  }

  window.FrostfinWhale = FrostfinWhale;
})();
