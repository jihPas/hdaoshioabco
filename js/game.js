/**
 * 《白鸽子和发条猫 v6.1》双官方 3D PMX 模型核心逻辑（银月幻境重塑版）
 * 聚焦于桑多涅（玩家）vs 哥伦比娅（追击者 · 睁眼模型）在银月之庭 3D 俯视角幻境中的追逐体验。
 * 保留核心机制：3 难度、Space 冲刺、3 齿轮 [E] 极星辉域（域内解算射击眩晕 2s）、
 * 三月重临传送门与月雷、月见草露、月笼谐奏。
 */
(function () {
  'use strict';

  if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      const rad = typeof r === 'number' ? r : (Array.isArray(r) ? r[0] : 0);
      this.moveTo(x + rad, y);
      this.lineTo(x + w - rad, y);
      this.quadraticCurveTo(x + w, y, x + w, y + rad);
      this.lineTo(x + w, y + h - rad);
      this.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
      this.lineTo(x + rad, y + h);
      this.quadraticCurveTo(x, y + h, x, y + h - rad);
      this.lineTo(x, y + rad);
      this.quadraticCurveTo(x, y, x + rad, y);
      this.closePath();
      return this;
    };
  }

  const STORAGE_KEY = 'oc_sandrone_escape_records_v2_3d';
  const TOUCH_LAYOUT_KEY = 'oc_sandrone_touch_layout_v1';
  const DEFAULT_TOUCH_LAYOUT = {
    dash: { right: 46, bottom: 26, size: 84, opacity: 0.86 },
    skill: { right: 132, bottom: 96, size: 58, opacity: 0.86 }
  };
  const WORLD_W = 2160;
  const WORLD_H = 1296;
  const PIXELS_PER_METER = 30;
  const PATH_CELL = 30; // 1m = 30px 导航网格分辨率

  // 可操控角色扩展注册表（与 renderer3d.js 的 MODEL_MANIFEST 解耦对应）
  const PLAYABLE_ROSTER = {
    sandrone: {
      id: 'sandrone',
      modelKey: 'sandrone',
      name: '桑多涅',
      title: '「木偶」· 奇械师',
      avatar: 'assets/sandrone_avatar.png?v=6.1',
      enabled: true,
      speedMult: 1.0,
      dashCooldown: 2.2,
      maxHp: 3,
      gearCost: 3,
      domainRadiusMeters: 15,
      domainDuration: 10.0,
      stunDuration: 2.0,
      skillName: '极星辉域',
      summaryShort: '桑多涅 · 15m 极星辉域'
    }
  };
  // 脚底光环可见半径 (~1.05 3D 单位 = 31.5px) + 外扩 3m 磁铁拾取范围
  const FOOT_RING_RADIUS = 1.05 * PIXELS_PER_METER;
  const MAGNET_PICKUP_RADIUS = FOOT_RING_RADIUS + 3 * PIXELS_PER_METER; // 121.5px
  const MAGNET_COLLECT_RADIUS = 22;
  // 发条浮环（凳子.pmx 奖励时间快速移动道具，与极星辉域 0/3 齿轮完全独立零冲突）
  const BENCH_DURATION = 8.0;
  const BENCH_SPEED_MULT = 1.35;
  const BENCH_DASH_CD_MULT = 0.5; // 冲刺 CD 减半：2.2s -> 1.1s
  const BENCH_SPAWN_GEARS = 5;    // 每累计拾取 5 个齿轮额外刷新 1 次
  const BENCH_SPAWN_INTERVAL = 22.0; // 或每存活 22 秒刷新 1 次
  const DIALOGUE_POOLS = {
    sandroneStart: [
      '不可理喻！！到底懂不懂什么叫社交距离和隐私感啊？！',
      '今天是我的私人下午茶时间——别莫名其妙就跟在身后啊！',
      '哥·伦·比·娅！再毫无顾忌地飘过来，下次可真不给哥伦比娅留茶点了！'
    ],
    sandroneHit: [
      '离我远点！别一被说两句就露出那种委屈表情啊！',
      '法洁欧，快挡住她！',
      '啧……怎么又发出那种呜咽声？这不真显得我在欺负哥伦比娅了吗？！'
    ],
    sandroneDomain: [
      '极星辉域展开——给我乖乖站在圈外反省三秒！',
      '先在外面待着！……不许露出那种快哭了的表情，搞得像我欺负哥伦比娅一样！'
    ],
    sandroneBench: [
      '不是「飞天小板凳」！是茶会用战术突击悬浮机关……别歪着头盯我！',
      '茶会用战术突击悬浮机关，符合淑女气度的移动工具！'
    ],
    sandroneSpiritBump: [
      '别往我裙角上蹭啊！这几个小家伙怎么跟她一个德行，全是软绵绵缠人的家伙！',
      '好了好了别围着转了……真是的，连月灵都学会装可怜拦路了是吧？',
      '月灵怎么也跟她一样，完全不懂什么叫社交距离啊？！'
    ],
    columbinaPortal: [
      '桑多涅、桑多涅，等等我呀。',
      '这边比较近。走这里的话，应该不会让桑多涅等太久。',
      '一直躲着我，桑多涅……停下来靠一会儿，好不好？',
      '再等一下嘛……我只是想离桑多涅近一点，唱歌给桑多涅听。'
    ],
    columbinaInterference: [
      '呜……桑多涅跑得好快，我有点追不上了……可以停一下吗？',
      '桑多涅好像有点累了……那我来把步子放慢一点吧。',
      '稍微慢一点，好不好？我还有新的旋律想唱给桑多涅听……'
    ],
    columbinaStun: [
      '呜……好晕……',
      '桑多涅……为什么要躲着我……',
      '咦……？桑多涅，在生我的气吗……',
      '唔……眼睛睁不开了……真的不想让我靠近吗？'
    ],
    gameOver: [
      '“追到了。……果然，待在桑多涅身边才最让人安心。”',
      '“嗯，桑多涅终于停下来了。别生气嘛……我会当个好孩子的。”',
      '“抓到了。听完这首歌，下次再一起去吃东西吧，桑多涅。”'
    ]
  };
  const CRYSTAL_TRAP_COUNT = 3;
  const CRYSTAL_TRAP_RADIUS = 7 * PIXELS_PER_METER;
  const CRYSTAL_TRAP_DURATION = 10.0;
  const CRYSTAL_SLOW_DURATION = 3.0;
  const CRYSTAL_SLOW_MULT = 0.70;

  // 按难度分级的哥伦比娅召唤月灵规则（三月重临下努昂诺塔同时最多 1 只）
  const SPIRIT_CHASE_SECONDS = 8;
  const SPIRIT_SUMMON_RULES = {
    easy: { maxCount: 0, firstDelay: 9999, interval: 9999, allowLuonnotar: false },
    normal: { maxCount: 2, firstDelay: 5.0, interval: 15.0, allowLuonnotar: false },
    lunartriad: { maxCount: 3, firstDelay: 4.0, interval: 10.5, allowLuonnotar: true }
  };

  const DIFFICULTIES = {
    easy: {
      id: 'easy', name: '简单', tag: '月下漫步', colTag: '月下漫步', fullName: '简单 · 月下漫步',
      playerSpeed: 295, pursuerBaseSpeed: 160, pursuerMaxSpeed: 196,
      speedRampPerSec: 0.4, leadPrediction: 0.0,
      enablePortals: false, enableInterference: false
    },
    normal: {
      id: 'normal', name: '普通', tag: '月灵凑热闹', colTag: '月光笼罩', fullName: '普通 · 月灵凑热闹',
      playerSpeed: 295, pursuerBaseSpeed: 250, pursuerMaxSpeed: 288,
      speedRampPerSec: 0.48, leadPrediction: 0.60,
      enablePortals: false, enableInterference: false
    },
    lunartriad: {
      id: 'lunartriad', name: '三月重临', tag: '全力捉迷藏', colTag: '全力捉迷藏', fullName: '三月重临 · 全力捉迷藏',
      playerSpeed: 302, pursuerBaseSpeed: 252, pursuerMaxSpeed: 292,
      speedRampPerSec: 0.5, leadPrediction: 0.85,
      enablePortals: true, enableInterference: true,
      firstInterferenceDelay: 5.0, interferenceInterval: 10.2,
      ambushPortalInterval: 8.6, pairPortalRefresh: 15.0
    }
  };

  const DEBUFF_META = {
    electro: {
      type: 'electro', icon: '⚡', title: '引力干涉 · 月感电',
      desc: '移速 -10%。15 米月雷落下时冲刺！命中减速 28%，持续 2.2 秒。',
      themeClass: 'theme-electro',
      barGradient: 'linear-gradient(90deg, #334466, #fef3c7)',
      waveColor: '#fde68a', sfx: 'electro', duration: 6, interval: 1.75, delay: 0.85, radius: 15 * PIXELS_PER_METER, count: 3
    },
    crystal: {
      type: 'crystal', icon: '💎', title: '引力干涉 · 月结晶',
      desc: '三座月笼成组出现，每座半径 7 米，每 2.5 秒谐奏。踏入减速 30%，持续 3 秒。',
      themeClass: 'theme-crystal',
      barGradient: 'linear-gradient(90deg, #f59e0b, #fff7d6)',
      waveColor: '#fde68a', sfx: 'crystal', duration: CRYSTAL_TRAP_DURATION
    },
    bloom: {
      type: 'bloom', icon: '🌸', title: '引力干涉 · 月绽放',
      desc: '冲刺恢复 -25%。13 米月露之印连发 5 次，命中冷却 +0.6 秒、减速 15% 持续 1.2 秒。',
      themeClass: 'theme-bloom',
      barGradient: 'linear-gradient(90deg, #34d399, #ecfdf5)',
      waveColor: '#99f6e4', sfx: 'bloom', duration: 8, interval: 1.05, delay: 0.85, radius: 13 * PIXELS_PER_METER, count: 5
    }
  };

  const AVATAR_ASSETS = {
    sandroneNormal: 'assets/sandrone_avatar.png?v=6.1',
    sandroneIdea: 'assets/sandrone_idea.png?v=6.1',
    sandroneAngry: 'assets/sandrone_angry.png?v=6.1',
    colNormal: 'assets/columbina_avatar.png?v=6.1',
    colSing: 'assets/columbina_sing.png?v=6.1',
    colBonk: 'assets/columbina_bonk.png?v=6.1',
    goCaught: 'assets/gameover_caught.png?v=6.1',
    goPoke: 'assets/gameover_poke.png?v=6.1'
  };

  function savePosition(actor) {
    actor.prevX = actor.x;
    actor.prevY = actor.y;
  }

  function savePositions(state) {
    savePosition(state.player);
    savePosition(state.columbina);
    for (const sp of state.moonSpirits) savePosition(sp);
  }

  class EscapeGame3D {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.renderer = new window.GameRenderer(this.canvas);
      this.sound = window.SoundEngine;

      this.mode = 'title';
      this.selectedDifficulty = 'easy';
      this.selectedCharacter = 'sandrone';
      this.hardcore = false;
      this.lunarBlessing = false;
      this.configOpen = false;
      this.closeShowcase = false;
      this.hudRects = [];
      this.hudProxTimer = 0;
      this.astarGen = 1;
      this.nextSpiritId = 1;
      this.records = this.loadRecords();
      this.lastPlayerAvatar = AVATAR_ASSETS.sandroneNormal;
      this.lastColAvatar = AVATAR_ASSETS.colNormal;
      if (typeof Image === 'function') {
        for (const url of Object.values(AVATAR_ASSETS)) {
          const img = new Image();
          img.src = url;
        }
      }

      this.keys = new Set();
      this.pointer = { active: false, worldX: WORLD_W * 0.5, worldY: WORLD_H * 0.5 };

      // 移动端触屏设备自动检测与多点触控摇杆状态
      this.isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
      if (this.isTouchDevice && document.body && document.body.classList) {
        document.body.classList.add('is-touch-device');
      }
      this.joystick = {
        active: false,
        touchId: null,
        originX: 0,
        originY: 0,
        jx: 0,
        jy: 0,
        maxRadius: 46
      };
      this.obstacles = [];
      this.buildPathGrid(21);

      this.cacheDOM();
      this.layoutEditing = false;
      this.layoutReturnMode = 'title';
      this.layoutSelectedKey = 'dash';
      this.touchLayout = this.loadTouchLayout();
      this.applyTouchLayout();
      this.renderer.onLoadStatus = (info) => {
        if (!this.dom.statusPill) return;
        this.dom.statusText.textContent = info.text;
        this.dom.statusPill.classList.toggle('ready', info.done && info.pmx);
        this.dom.statusPill.classList.toggle('fallback', info.done && !info.pmx);
      };

      this.initPreviewState();
      this.bindEvents();
      this.whale = new window.FrostfinWhale(this);
      this.teaCatch = new window.TeaCatch(this);
      document.getElementById('catch-open').onclick=()=>{
        this.returnToTitle();
        this.mode='catch';
        this.keys.clear();
        this.pointer.active=false;
        this.dom.screenTitle.classList.add('hidden');
        this.sound.unlock();
        this.teaCatch.enter();
        this.resetClock();
      };
      for (const id of ['whale-open', 'whale-after']) {
        document.getElementById(id).onclick = () => {
          this.returnToTitle();
          this.mode = 'whale';
          this.keys.clear();
          this.pointer.active = false;
          this.dom.screenTitle.classList.add('hidden');
          this.sound.unlock();
          this.whale.enter();
          this.resetClock();
        };
      }
      this.refreshRecordsUI();
      this.refreshConfigModalUI();

      this.resetClock();
      requestAnimationFrame((now) => this.loop(now));
    }

    cacheDOM() {
      this.dom = {
        statusPill: document.getElementById('model-status-pill'),
        statusText: document.getElementById('model-status-text'),
        btnZoomToggle: document.getElementById('btn-zoom-toggle'),
        zoomBtnLabel: document.getElementById('zoom-btn-label'),
        btnFullscreen: document.getElementById('btn-fullscreen'),
        btnMute: document.getElementById('btn-mute'),
        muteIcon: document.getElementById('mute-icon'),
        btnPause: document.getElementById('btn-pause'),
        hud: document.getElementById('hud'),
        hudLeft: document.querySelector('#hud .hud-left'),
        hudCenter: document.querySelector('#hud .hud-center'),
        hudRight: document.querySelector('#hud .hud-right'),
        hudPlayerAvatar: document.querySelector('#hud .player-avatar'),
        hudColAvatar: document.querySelector('#hud .columbina-avatar'),
        hudHp: document.getElementById('hud-hp'),
        hudDashBox: document.getElementById('hud-dash-box'),
        hudDashTitle: document.getElementById('hud-dash-title'),
        hudDashText: document.getElementById('hud-dash-text'),
        hudDashBar: document.getElementById('hud-dash-bar'),
        hudSkillBox: document.getElementById('hud-skill-box'),
        hudSkillText: document.getElementById('hud-skill-text'),
        hudGearPips: document.getElementById('hud-gear-pips'),
        hudDifficulty: document.getElementById('hud-difficulty'),
        hudTime: document.getElementById('hud-time'),
        hudScore: document.getElementById('hud-score'),
        hudGraze: document.getElementById('hud-graze'),
        hudInterferenceBox: document.getElementById('hud-interference-box'),
        hudInterferenceLabel: document.getElementById('hud-interference-label'),
        hudInterferenceTimer: document.getElementById('hud-interference-timer'),
        hudInterferenceBar: document.getElementById('hud-interference-bar'),
        hudPursuerState: document.getElementById('hud-pursuer-state'),
        hudDistance: document.getElementById('hud-distance'),
        hudPortalStatus: document.getElementById('hud-portal-status'),
        hudPortalText: document.getElementById('hud-portal-text'),
        debuffBanner: document.getElementById('hud-debuff-banner'),
        debuffIcon: document.getElementById('debuff-icon'),
        debuffTitle: document.getElementById('debuff-title'),
        debuffRemain: document.getElementById('debuff-remain'),
        debuffDesc: document.getElementById('debuff-desc'),
        debuffBar: document.getElementById('debuff-bar'),
        warningToast: document.getElementById('hud-warning'),
        screenTitle: document.getElementById('screen-title'),
        screenPause: document.getElementById('screen-pause'),
        screenGameOver: document.getElementById('screen-gameover'),
        diffCards: Array.from(document.querySelectorAll('.diff-card')),
        chkHardcore: document.getElementById('chk-hardcore'),
        chkLunarBlessing: document.getElementById('chk-lunar-blessing'),
        btnChallengeConfig: document.getElementById('btn-challenge-config'),
        configActiveBadge: document.getElementById('config-active-badge'),
        screenConfig: document.getElementById('screen-config'),
        btnCloseConfig: document.getElementById('btn-close-config'),
        btnConfirmConfig: document.getElementById('btn-confirm-config'),
        configDiffBadge: document.getElementById('config-diff-badge'),
        configMechSpeed: document.getElementById('config-mech-speed'),
        configMechPortal: document.getElementById('config-mech-portal'),
        configMechInterference: document.getElementById('config-mech-interference'),
        configMechRoster: document.getElementById('config-mech-roster'),
        modifierCardBlessing: document.getElementById('modifier-card-blessing'),
        modifierBlessingDesc: document.getElementById('modifier-blessing-desc'),
        btnStart: document.getElementById('btn-start'),
        btnResume: document.getElementById('btn-resume'),
        btnRestartPause: document.getElementById('btn-restart-pause'),
        btnHomePause: document.getElementById('btn-home-pause'),
        btnRetry: document.getElementById('btn-retry'),
        btnHome: document.getElementById('btn-home'),
        recEasy: document.getElementById('rec-easy'),
        recNormal: document.getElementById('rec-normal'),
        recTriad: document.getElementById('rec-lunartriad'),
        goRank: document.getElementById('go-rank-badge'),
        goQuote: document.querySelector('#screen-gameover .go-quote'),
        goSticker: document.getElementById('go-sticker'),
        goDiff: document.getElementById('go-diff'),
        goTime: document.getElementById('go-time'),
        goNewRecord: document.getElementById('go-new-record'),
        goScore: document.getElementById('go-score'),
        goGraze: document.getElementById('go-graze'),
        mobileControls: document.getElementById('mobile-controls'),
        joyZone: document.getElementById('touch-joystick-zone'),
        joyBase: document.getElementById('joy-base'),
        joyKnob: document.getElementById('joy-knob'),
        btnTouchDash: document.getElementById('btn-touch-dash'),
        touchDashIcon: document.getElementById('touch-dash-icon'),
        touchDashText: document.getElementById('touch-dash-text'),
        btnTouchSkill: document.getElementById('btn-touch-skill'),
        touchSkillIcon: document.getElementById('touch-skill-icon'),
        touchSkillText: document.getElementById('touch-skill-text'),
        btnTouchLayout: document.getElementById('btn-touch-layout'),
        btnPauseLayout: document.getElementById('btn-pause-layout'),
        layoutEditor: document.getElementById('touch-layout-editor'),
        btnSelectDash: document.getElementById('btn-select-dash'),
        btnSelectSkill: document.getElementById('btn-select-skill'),
        layoutSizeRange: document.getElementById('layout-size-range'),
        layoutSizeVal: document.getElementById('layout-size-val'),
        layoutOpacityRange: document.getElementById('layout-opacity-range'),
        layoutOpacityVal: document.getElementById('layout-opacity-val'),
        btnLayoutReset: document.getElementById('btn-layout-reset'),
        btnLayoutSave: document.getElementById('btn-layout-save')
      };
    }

    bindEvents() {
      this.dom.diffCards.forEach((card) => {
        card.addEventListener('click', () => {
          this.sound.playSFX('click');
          this.selectDifficulty(card.dataset.diff);
        });
      });

      this.bindGardenControls();
      this.dom.btnZoomToggle.addEventListener('click', () => {
        this.closeShowcase = !this.closeShowcase;
        this.renderer.targetZoom = this.closeShowcase ? 0.5 : 1.0;
        this.dom.zoomBtnLabel.textContent = this.closeShowcase ? '恢复俯视' : '近距赏模';
      });

      this.dom.btnStart.addEventListener('click', () => {
        this.sound.playSFX('click');
        this.hardcore = Boolean(this.dom.chkHardcore && this.dom.chkHardcore.checked);
        this.lunarBlessing = Boolean(this.dom.chkLunarBlessing && this.dom.chkLunarBlessing.checked);
        this.closeConfigModal();
        this.closeShowcase = false;
        this.renderer.targetZoom = 1.0;
        this.dom.zoomBtnLabel.textContent = '近距赏模';
        this.startGame(this.selectedDifficulty);
      });

      if (this.dom.btnChallengeConfig) {
        this.dom.btnChallengeConfig.addEventListener('click', () => {
          this.sound.playSFX('click');
          this.openConfigModal();
        });
      }
      if (this.dom.btnCloseConfig) {
        this.dom.btnCloseConfig.addEventListener('click', () => this.closeConfigModal());
      }
      if (this.dom.btnConfirmConfig) {
        this.dom.btnConfirmConfig.addEventListener('click', () => {
          this.sound.playSFX('click');
          this.closeConfigModal();
        });
      }
      if (this.dom.screenConfig) {
        this.dom.screenConfig.addEventListener('click', (e) => {
          if (e.target === this.dom.screenConfig) this.closeConfigModal();
        });
      }
      if (this.dom.chkHardcore) {
        this.dom.chkHardcore.addEventListener('change', () => {
          this.hardcore = this.dom.chkHardcore.checked;
          this.refreshConfigModalUI();
        });
      }
      if (this.dom.chkLunarBlessing) {
        this.dom.chkLunarBlessing.addEventListener('change', () => {
          this.lunarBlessing = this.dom.chkLunarBlessing.checked;
          this.refreshConfigModalUI();
        });
      }

      this.dom.btnMute.addEventListener('click', () => {
        const muted = this.sound.toggleMute();
        this.dom.btnMute.classList.toggle('is-muted', muted);
      });

      // 全屏切换（不支持 Fullscreen API 的设备如 iOS Safari 自动隐藏按钮）
      if (this.dom.btnFullscreen) {
        const rootEl = document.documentElement;
        const reqFs = rootEl.requestFullscreen || rootEl.webkitRequestFullscreen;
        if (typeof reqFs !== 'function') {
          this.dom.btnFullscreen.classList.add('hidden');
        } else {
          const syncFsUI = () => {
            const active = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
            this.dom.btnFullscreen.classList.toggle('is-fullscreen', active);
          };
          this.dom.btnFullscreen.addEventListener('click', () => {
            const active = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
            if (!active) {
              const fn = rootEl.requestFullscreen || rootEl.webkitRequestFullscreen;
              if (fn) Promise.resolve(fn.call(rootEl)).catch(() => {});
            } else {
              const ex = document.exitFullscreen || document.webkitExitFullscreen;
              if (ex) Promise.resolve(ex.call(document)).catch(() => {});
            }
          });
          document.addEventListener('fullscreenchange', () => { syncFsUI(); this.refreshHudRects(); });
          document.addEventListener('webkitfullscreenchange', () => { syncFsUI(); this.refreshHudRects(); });
          syncFsUI();
        }
      }

      this.dom.btnPause.addEventListener('click', () => this.togglePause());
      this.dom.btnResume.addEventListener('click', () => this.togglePause());
      this.dom.btnRestartPause.addEventListener('click', () => {
        this.sound.playSFX('click');
        this.startGame(this.selectedDifficulty);
      });
      this.dom.btnHomePause.addEventListener('click', () => this.returnToTitle());
      this.dom.btnRetry.addEventListener('click', () => {
        this.sound.playSFX('click');
        this.startGame(this.selectedDifficulty);
      });
      this.dom.btnHome.addEventListener('click', () => this.returnToTitle());
      this.dom.hudSkillBox.addEventListener('click', () => {
        if (this.mode === 'playing') this.triggerMainSkill();
      });

      window.addEventListener('keydown', (e) => this.handleKeyDown(e));
      window.addEventListener('keyup', (e) => this.keys.delete(e.code));
      const pauseOnLeave = () => {
        this.keys.clear();
        this.pointer.active = false;
        this.resetJoystick();
        if (this.mode==='catch') this.teaCatch.pause();
        if (this.mode === 'playing') this.togglePause();
      };
      window.addEventListener('blur', pauseOnLeave);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) pauseOnLeave();
        this.resetClock();
      });

      this.canvas.addEventListener('pointerdown', (e) => {
        if (this.mode !== 'playing') return;
        // 触屏设备使用虚拟摇杆移动，忽略画布 touch 拖拽以免输入冲突
        if (this.isTouchDevice && e.pointerType === 'touch') return;
        if (e.button === 2) { e.preventDefault(); this.triggerDash(); return; }
        this.pointer.active = true;
        const pos = this.renderer.screenToWorld(e.clientX, e.clientY);
        this.pointer.worldX = pos.x; this.pointer.worldY = pos.y;
      });
      window.addEventListener('pointermove', (e) => {
        if (!this.pointer.active) return;
        const pos = this.renderer.screenToWorld(e.clientX, e.clientY);
        this.pointer.worldX = pos.x; this.pointer.worldY = pos.y;
      });
      window.addEventListener('pointerup', () => { this.pointer.active = false; });
      this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

      this.bindMobileTouchControls();
      this.bindTouchLayoutEditor();
      window.addEventListener('resize', () => {
        this.applyTouchLayout();
        this.refreshHudRects();
      });
    }

    bindMobileTouchControls() {
      const zone = this.dom.joyZone;
      const base = this.dom.joyBase;
      const knob = this.dom.joyKnob;

      if (zone && base && knob) {
        zone.addEventListener('touchstart', (e) => {
          e.preventDefault();
          if (this.mode !== 'playing' || this.joystick.touchId !== null) return;
          const touch = e.changedTouches[0];
          if (!touch) return;
          const rect = zone.getBoundingClientRect();
          const ox = touch.clientX;
          const oy = touch.clientY;
          this.joystick.active = true;
          this.joystick.touchId = touch.identifier;
          this.joystick.originX = ox;
          this.joystick.originY = oy;
          this.joystick.jx = 0;
          this.joystick.jy = 0;
          // 浮动摇杆：将底盘平滑定位到落指处（限制在摇杆区内）
          const relX = Math.max(56, Math.min(rect.width - 56, ox - rect.left));
          const relY = Math.max(56, Math.min(rect.height - 56, oy - rect.top));
          base.style.left = `${relX - 56}px`;
          base.style.top = `${relY - 56}px`;
          base.style.bottom = 'auto';
          base.classList.add('active');
          knob.style.transform = 'translate(0px, 0px)';
        }, { passive: false });

        zone.addEventListener('touchmove', (e) => {
          e.preventDefault();
          if (this.joystick.touchId === null) return;
          let matched = null;
          for (let i = 0; i < e.changedTouches.length; i++) {
            if (e.changedTouches[i].identifier === this.joystick.touchId) {
              matched = e.changedTouches[i];
              break;
            }
          }
          if (!matched) return;
          const dx = matched.clientX - this.joystick.originX;
          const dy = matched.clientY - this.joystick.originY;
          const dist = Math.hypot(dx, dy);
          const maxR = this.joystick.maxRadius;
          const clamped = Math.min(dist, maxR);
          const nx = dist > 0.01 ? dx / dist : 0;
          const ny = dist > 0.01 ? dy / dist : 0;
          knob.style.transform = `translate(${nx * clamped}px, ${ny * clamped}px)`;
          // 轻微死区防手抖
          if (dist < 6) {
            this.joystick.jx = 0;
            this.joystick.jy = 0;
          } else {
            const scale = clamped / maxR;
            this.joystick.jx = nx * scale;
            this.joystick.jy = ny * scale;
          }
        }, { passive: false });

        const onJoyEnd = (e) => {
          if (this.joystick.touchId === null) return;
          for (let i = 0; i < e.changedTouches.length; i++) {
            if (e.changedTouches[i].identifier === this.joystick.touchId) {
              e.preventDefault();
              this.resetJoystick();
              break;
            }
          }
        };
        zone.addEventListener('touchend', onJoyEnd, { passive: false });
        zone.addEventListener('touchcancel', onJoyEnd, { passive: false });
      }

      if (this.dom.btnTouchDash) {
        this.dom.btnTouchDash.addEventListener('touchstart', (e) => {
          if (this.layoutEditing) return;
          e.preventDefault();
          this.dom.btnTouchDash.classList.add('pressed');
          if (this.mode === 'playing') this.triggerDash();
        }, { passive: false });
        const endDash = () => this.dom.btnTouchDash.classList.remove('pressed');
        this.dom.btnTouchDash.addEventListener('touchend', endDash);
        this.dom.btnTouchDash.addEventListener('touchcancel', endDash);
      }

      if (this.dom.btnTouchSkill) {
        this.dom.btnTouchSkill.addEventListener('touchstart', (e) => {
          if (this.layoutEditing) return;
          e.preventDefault();
          this.dom.btnTouchSkill.classList.add('pressed');
          if (this.mode === 'playing') this.triggerMainSkill();
        }, { passive: false });
        const endSkill = () => this.dom.btnTouchSkill.classList.remove('pressed');
        this.dom.btnTouchSkill.addEventListener('touchend', endSkill);
        this.dom.btnTouchSkill.addEventListener('touchcancel', endSkill);
      }
    }

    loadTouchLayout() {
      const fallback = {
        dash: { ...DEFAULT_TOUCH_LAYOUT.dash },
        skill: { ...DEFAULT_TOUCH_LAYOUT.skill }
      };
      try {
        const raw = localStorage.getItem(TOUCH_LAYOUT_KEY);
        if (!raw) return fallback;
        const parsed = JSON.parse(raw);
        for (const key of ['dash', 'skill']) {
          const item = parsed && parsed[key];
          if (item && typeof item === 'object') {
            if (Number.isFinite(item.right)) fallback[key].right = item.right;
            if (Number.isFinite(item.bottom)) fallback[key].bottom = item.bottom;
            if (Number.isFinite(item.size)) fallback[key].size = item.size;
            if (Number.isFinite(item.opacity)) fallback[key].opacity = item.opacity;
          }
        }
      } catch (_e) {}
      return fallback;
    }

    clampButtonLayout(cfg) {
      const size = Math.max(42, Math.min(116, Math.round(cfg.size)));
      const maxRight = Math.max(8, window.innerWidth - size - 8);
      const maxBottom = Math.max(8, window.innerHeight - size - 8);
      cfg.size = size;
      cfg.right = Math.max(8, Math.min(maxRight, Math.round(cfg.right)));
      cfg.bottom = Math.max(8, Math.min(maxBottom, Math.round(cfg.bottom)));
      cfg.opacity = Math.max(0.45, Math.min(1.0, Number(cfg.opacity) || 0.86));
    }

    applyTouchLayout() {
      const pairs = [
        ['dash', this.dom.btnTouchDash, this.dom.touchDashIcon, this.dom.touchDashText],
        ['skill', this.dom.btnTouchSkill, this.dom.touchSkillIcon, this.dom.touchSkillText]
      ];
      for (const [key, btn, icon, label] of pairs) {
        if (!btn) continue;
        const cfg = this.touchLayout[key];
        this.clampButtonLayout(cfg);
        btn.style.right = `${cfg.right}px`;
        btn.style.bottom = `${cfg.bottom}px`;
        btn.style.width = `${cfg.size}px`;
        btn.style.height = `${cfg.size}px`;
        btn.style.opacity = String(cfg.opacity);
        if (icon) icon.style.fontSize = `${Math.round(cfg.size * 0.27)}px`;
        if (label) label.style.fontSize = `${Math.max(9, Math.round(cfg.size * 0.145))}px`;
      }
    }

    bindTouchLayoutEditor() {
      const open = () => this.openTouchLayoutEditor();
      if (this.dom.btnTouchLayout) this.dom.btnTouchLayout.addEventListener('click', open);
      if (this.dom.btnPauseLayout) this.dom.btnPauseLayout.addEventListener('click', open);
      if (this.dom.btnSelectDash) this.dom.btnSelectDash.addEventListener('click', () => this.selectLayoutKey('dash'));
      if (this.dom.btnSelectSkill) this.dom.btnSelectSkill.addEventListener('click', () => this.selectLayoutKey('skill'));
      if (this.dom.btnLayoutReset) this.dom.btnLayoutReset.addEventListener('click', () => this.resetTouchLayout());
      if (this.dom.btnLayoutSave) this.dom.btnLayoutSave.addEventListener('click', () => this.closeTouchLayoutEditor(true));

      if (this.dom.layoutSizeRange) {
        this.dom.layoutSizeRange.addEventListener('input', () => {
          const cfg = this.touchLayout[this.layoutSelectedKey];
          cfg.size = Number(this.dom.layoutSizeRange.value);
          this.dom.layoutSizeVal.textContent = `${cfg.size}px`;
          this.applyTouchLayout();
        });
      }
      if (this.dom.layoutOpacityRange) {
        this.dom.layoutOpacityRange.addEventListener('input', () => {
          const cfg = this.touchLayout[this.layoutSelectedKey];
          cfg.opacity = Number(this.dom.layoutOpacityRange.value) / 100;
          this.dom.layoutOpacityVal.textContent = `${Math.round(cfg.opacity * 100)}%`;
          this.applyTouchLayout();
        });
      }

      // 同时支持触屏与鼠标指针拖拽两个右手按键
      const bindDrag = (key, btn) => {
        if (!btn) return;
        let dragState = null;
        const startDrag = (clientX, clientY, id) => {
          this.selectLayoutKey(key);
          const cfg = this.touchLayout[key];
          dragState = { id, startX: clientX, startY: clientY, startRight: cfg.right, startBottom: cfg.bottom };
          btn.classList.add('dragging');
        };
        const moveDrag = (clientX, clientY) => {
          if (!dragState) return;
          const cfg = this.touchLayout[key];
          cfg.right = dragState.startRight - (clientX - dragState.startX);
          cfg.bottom = dragState.startBottom - (clientY - dragState.startY);
          this.applyTouchLayout();
        };
        const endDrag = () => {
          dragState = null;
          btn.classList.remove('dragging');
        };

        btn.addEventListener('touchstart', (e) => {
          if (!this.layoutEditing) return;
          e.preventDefault();
          e.stopPropagation();
          const t = e.changedTouches[0];
          if (t) startDrag(t.clientX, t.clientY, t.identifier);
        }, { passive: false });
        btn.addEventListener('touchmove', (e) => {
          if (!this.layoutEditing || !dragState) return;
          for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (t.identifier === dragState.id) {
              e.preventDefault();
              e.stopPropagation();
              moveDrag(t.clientX, t.clientY);
              break;
            }
          }
        }, { passive: false });
        btn.addEventListener('touchend', () => { if (this.layoutEditing) endDrag(); });
        btn.addEventListener('touchcancel', () => { if (this.layoutEditing) endDrag(); });

        btn.addEventListener('pointerdown', (e) => {
          if (!this.layoutEditing || e.pointerType === 'touch') return;
          e.preventDefault();
          e.stopPropagation();
          startDrag(e.clientX, e.clientY, e.pointerId);
          btn.setPointerCapture(e.pointerId);
        });
        btn.addEventListener('pointermove', (e) => {
          if (!this.layoutEditing || !dragState || e.pointerType === 'touch' || e.pointerId !== dragState.id) return;
          moveDrag(e.clientX, e.clientY);
        });
        btn.addEventListener('pointerup', (e) => {
          if (!this.layoutEditing || e.pointerType === 'touch') return;
          endDrag();
        });
      };

      bindDrag('dash', this.dom.btnTouchDash);
      bindDrag('skill', this.dom.btnTouchSkill);
    }

    selectLayoutKey(key) {
      this.layoutSelectedKey = key;
      const cfg = this.touchLayout[key];
      if (this.dom.btnSelectDash) this.dom.btnSelectDash.classList.toggle('selected', key === 'dash');
      if (this.dom.btnSelectSkill) this.dom.btnSelectSkill.classList.toggle('selected', key === 'skill');
      if (this.dom.btnTouchDash) this.dom.btnTouchDash.classList.toggle('layout-selected', key === 'dash');
      if (this.dom.btnTouchSkill) this.dom.btnTouchSkill.classList.toggle('layout-selected', key === 'skill');
      if (this.dom.layoutSizeRange) this.dom.layoutSizeRange.value = String(cfg.size);
      if (this.dom.layoutSizeVal) this.dom.layoutSizeVal.textContent = `${cfg.size}px`;
      if (this.dom.layoutOpacityRange) this.dom.layoutOpacityRange.value = String(Math.round(cfg.opacity * 100));
      if (this.dom.layoutOpacityVal) this.dom.layoutOpacityVal.textContent = `${Math.round(cfg.opacity * 100)}%`;
    }

    openTouchLayoutEditor() {
      if (this.layoutEditing) return;
      this.sound.playSFX('click');
      this.layoutReturnMode = this.mode;
      this.layoutEditing = true;
      if (this.mode === 'playing') {
        this.mode = 'paused';
        this.sound.pauseAudio();
      }
      this.resetJoystick();
      this.dom.screenPause.classList.add('hidden');
      this.dom.screenTitle.classList.add('hidden');
      if (this.dom.layoutEditor) this.dom.layoutEditor.classList.remove('hidden');
      if (this.dom.mobileControls) this.dom.mobileControls.classList.add('layout-editing');
      this.applyTouchLayout();
      this.selectLayoutKey(this.layoutSelectedKey || 'dash');
      this.syncMobileControlsVisibility();
    }

    resetTouchLayout() {
      this.sound.playSFX('click');
      this.touchLayout = {
        dash: { ...DEFAULT_TOUCH_LAYOUT.dash },
        skill: { ...DEFAULT_TOUCH_LAYOUT.skill }
      };
      this.applyTouchLayout();
      this.selectLayoutKey(this.layoutSelectedKey);
    }

    closeTouchLayoutEditor(save) {
      if (!this.layoutEditing) return;
      this.sound.playSFX('click');
      if (save) {
        try { localStorage.setItem(TOUCH_LAYOUT_KEY, JSON.stringify(this.touchLayout)); } catch (_e) {}
      }
      this.layoutEditing = false;
      if (this.dom.layoutEditor) this.dom.layoutEditor.classList.add('hidden');
      if (this.dom.mobileControls) this.dom.mobileControls.classList.remove('layout-editing');
      if (this.dom.btnTouchDash) this.dom.btnTouchDash.classList.remove('layout-selected');
      if (this.dom.btnTouchSkill) this.dom.btnTouchSkill.classList.remove('layout-selected');

      if (this.layoutReturnMode === 'title') {
        this.mode = 'title';
        this.dom.screenTitle.classList.remove('hidden');
      } else if (this.layoutReturnMode === 'playing' || this.layoutReturnMode === 'paused') {
        this.mode = 'paused';
        this.sound.pauseAudio();
        this.dom.screenPause.classList.remove('hidden');
      }
      this.syncMobileControlsVisibility();
    }

    resetJoystick() {
      this.joystick.active = false;
      this.joystick.touchId = null;
      this.joystick.jx = 0;
      this.joystick.jy = 0;
      if (this.dom.joyBase) {
        this.dom.joyBase.classList.remove('active');
        this.dom.joyBase.style.left = '26px';
        this.dom.joyBase.style.top = 'auto';
        this.dom.joyBase.style.bottom = '26px';
      }
      if (this.dom.joyKnob) {
        this.dom.joyKnob.style.transform = 'translate(0px, 0px)';
      }
    }

    syncMobileControlsVisibility() {
      if (!this.dom.mobileControls) return;
      const show = (this.mode === 'playing' && this.isTouchDevice) || this.layoutEditing;
      this.dom.mobileControls.classList.toggle('hidden', !show);
      if (document.body) document.body.classList.toggle('mobile-controls-active', show);
      if (!show) this.resetJoystick();
    }

    gardenLine(text) {
      const line=document.getElementById('garden-line');
      clearTimeout(this.lineTimer);
      line.hidden=!text;
      line.textContent=text;
      if (text) {
        line.getAnimations().forEach(a=>a.cancel());
        line.animate([{opacity:0,offset:0},{opacity:1,offset:.08},{opacity:1,offset:.84},{opacity:0}],3000);
        this.lineTimer=setTimeout(()=>line.hidden=true,3000);
      }
    }

    getDifficultyFullName(cfg, col = this.perspective === 'columbina') {
      return `${cfg.name} · ${col ? (cfg.colTag || cfg.tag) : cfg.tag}`;
    }

    bindTitleMenu() {
      const el=id=>document.getElementById(id);
      const cards=[...document.querySelectorAll('#difficulty-grid .diff-card')];
      const sides=document.querySelectorAll('[data-side]');
      const toggle=el('view-switch');
      const tags=[
        ['月下漫步','月下漫步'],
        ['月灵凑热闹','月光笼罩'],
        ['全力捉迷藏','全力捉迷藏']
      ];
      const descriptions=[
        ['桑多涅在庭院里悠闲溜步，顺便甩开粘人的哥伦比娅','哥伦比娅限时追上桑多涅，留她一起喝茶'],
        ['月灵也跟着起哄，桑多涅展开辉域和她们周旋','哥伦比娅喊来月灵帮忙围堵，不让桑多涅溜走'],
        ['哥伦比娅开起月之门认真玩了，桑多涅全力闪转腾挪','哥伦比娅借月之门抄近路，拉上三月反应把桑多涅留下来']
      ];
      cards.forEach(card=>{
        const note=document.createElement('div');
        note.className='diff-record fastest';
        card.append(note);
      });
      const choose=side=>{
        this.perspective=side;
        const col=side==='columbina';
        toggle.setAttribute('aria-checked',String(col));
        for (const b of sides) b.setAttribute('aria-pressed',String(b.dataset.side===side));
        cards.forEach((card,i)=>{
          card.querySelector('.diff-tag').textContent=tags[i][Number(col)];
          card.querySelector('.diff-desc').textContent=descriptions[i][Number(col)];
          card.querySelector('.diff-record').hidden=col;
          card.querySelector('.fastest').hidden=!col;
        });
        this.dom.btnStart.textContent=col ? '哥伦比娅 · 留住桑多涅' : '桑多涅 · 才不留下来';
        this.dom.screenTitle.querySelector('.controls-inline').innerHTML=col
          ? '<kbd>WASD</kbd>/拖拽 移动 · <kbd>Space</kbd> 月步轻掠 · <kbd>E</kbd> 月曜邀约'
          : '<kbd>WASD</kbd>/拖拽 移动 · <kbd>Space</kbd> 冲刺 · <kbd>E</kbd> 极星辉域 · <strong>滚轮缩放视角</strong>';
        this.refreshRecordsUI();
        this.refreshConfigModalUI();
        this.gardenLine('');
      };
      sides.forEach(b=>b.onclick=()=>choose(b.dataset.side));
      toggle.onclick=()=>choose(this.perspective==='sandrone' ? 'columbina' : 'sandrone');
      choose('sandrone');

      const games=[
        ['银月托球对决','桑多涅蓄力快扣，召来小板凳救球。','哥伦比娅悬浮拦网，用月之门改变球路。'],
        ['祈月八音盒 · 双人合奏','桑多涅校准发条，跟着哼唱合拍。','哥伦比娅轻哼旋律，与八音盒合奏。'],
        ['月门猜猜看 · 银月捉迷藏','桑多涅从月灵的掩护中找出哥伦比娅。','哥伦比娅穿梭月门，和月灵一起藏好。']
      ];
      el('arcade-open').onclick=()=>{
        const col=this.perspective==='columbina';
        const card=document.createElement('button');
        card.id='catch-card';
        card.innerHTML='<strong>枫丹茶点接接乐　›</strong>桑多涅接点心，哥伦比娅点单。<br>最高分　'+this.teaCatch.stats.bestScore;
        card.onclick=()=>{ el('arcade').close(); el('catch-open').click(); };
        el('arcade-list').replaceChildren(card,...games.map(game=>{
          const row=document.createElement('section'), name=document.createElement('strong');
          name.textContent=game[0]+' · 规划中';
          row.append(name,game[col ? 2 : 1]);
          return row;
        }));
        el('arcade').showModal();
      };
      const today=new Date(), day=today.getDate();
      const birthday=today.getMonth()===0 && (day===13 || day===14) ? day : 0;
      const button=el('birthday');
      const celebrate=date=>{
        this.renderer.birthday=date;
        button.hidden=false;
        button.setAttribute('aria-pressed',String(!!date));
        button.title=date===13 ? '切换到哥伦比娅的生日' : date===14 ? '关闭生贺茶会' : '预览生贺茶会';
        button.setAttribute('aria-label',button.title);
        this.gardenLine(date ? (date===13 ? '1.13　桑多涅' : '1.14　哥伦比娅')+' · 生日快乐！' : '');
      };
      if (birthday) celebrate(birthday);
      button.onclick=()=>celebrate(this.renderer.birthday===13 ? 14 : this.renderer.birthday===14 ? 0 : 13);
      this.previewBirthday=()=>celebrate(this.renderer.birthday===13 ? 14 : 13);
    }

    pokeGarden(hit) {
      const r=this.renderer;
      if (!hit) return;
      if (hit==='whale') {
        if (r.gardenView) document.getElementById('garden-close').click();
        document.getElementById('whale-open').click();
        return;
      }
      if (hit.bodyGroup) {
        hit.pokeUntil=r.time+1;
        this.gardenLine('');
        return;
      }
      const col=hit==='columbina';
      const lines={
        13:['桑多涅：……一起许个愿吧。只许这一次。','哥伦比娅：生日快乐，桑多涅。今天这首歌，只唱给寿星听。'],
        14:['桑多涅：生日快乐，哥伦比娅。先闭眼，惊喜在茶桌上。','哥伦比娅：连银月花也是桑多涅亲手做的吗？']
      };
      const everyday=['桑多涅：轻点，茶都快洒了。……坐下一起喝吧。','哥伦比娅：嘘，听听这段新旋律，好不好？'];
      const actor=col ? r.actors.columbina : r.actors.sandrone;
      actor.pokeUntil=r.time+1;
      this.gardenLine(hit==='tea' ? '桑多涅：茶还热着，点心也有哥伦比娅的一份。' :
        (lines[r.birthday] || everyday)[Number(col)]);
    }

    bindGardenControls() {
      this.bindTitleMenu();
      const view = document.getElementById('garden-view');
      const renderer = this.renderer;
      renderer.menuView = {yaw:0, angle:.07, zoom:renderer.zoom};
      const resetView = v => {
        const turn=2*Math.PI;
        v.yaw=Math.round(v.yaw/turn)*turn;
        v.angle=.07;
        v.pan=null;
        if (v===renderer.gardenView) v.distance=renderer.menuDistance(this.state.titleScene,1);
        else v.zoom=1;
      };
      document.getElementById('garden-reset').onclick = () => resetView(renderer.gardenView);
      document.getElementById('garden-open').onclick = () => {
        const {yaw,angle,zoom,pan}=renderer.menuView;
        renderer.gardenView = {yaw,angle,pan:pan?.clone(),distance:renderer.menuDistance(this.state.titleScene,zoom)};
        this.dom.screenTitle.classList.add('hidden');
        view.classList.remove('hidden');
      };
      document.getElementById('garden-close').onclick = () => {
        renderer.gardenView = null;
        view.classList.add('hidden');
        this.dom.screenTitle.classList.remove('hidden');
      };
      for (const [id,step] of [['near',-3],['far',3]]) {
        document.getElementById('garden-'+id).onclick = () => {
          const v=renderer.gardenView;
          v.distance=Math.max(5,Math.min(45,v.distance+step));
        };
      }
      // 仅在实际背景上捕获指针，保留菜单与画质选择的原生交互。
      for (const surface of [renderer.canvas, view]) {
        let x,y,drag,panning,tap;
        const current = () => surface === view ? renderer.gardenView : renderer.menuView;
        surface.addEventListener('pointerdown', e => {
          if (this.mode !== 'title' || e.target !== surface || !e.isPrimary || !current()) return;
          const middle = e.button === 1 && e.pointerType === 'mouse' && !renderer.isMobile;
          if (e.button !== 0 && !middle) return;
          if (middle) e.preventDefault();
          panning=middle;
          clearTimeout(this.pokeTimer);
          tap=middle ? null : {x:e.clientX,y:e.clientY,time:e.timeStamp};
          surface.setPointerCapture(e.pointerId);
          drag=e.pointerId;
          x=e.clientX; y=e.clientY;
        });
        surface.addEventListener('pointerup', e=>{
          if (e.pointerId!==drag || !tap || e.timeStamp-tap.time>350 ||
              Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>5 || this.mode!=='title') return;
          const v=current(), hit=renderer.pickGarden(e.clientX,e.clientY);
          if (!hit) return;
          this.pokeTimer=setTimeout(()=>{
            if (this.mode==='title' && current()===v && !this.configOpen) this.pokeGarden(hit);
          },280);
        });
        surface.addEventListener('lostpointercapture', e => {
          if (drag === e.pointerId) drag=null;
        });
        surface.addEventListener('pointermove', e => {
          const v=current();
          if (drag !== e.pointerId || this.mode !== 'title' || !v) return;
          if (tap) {
            if (Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<=5) return;
            tap=null;
          }
          const dx=e.clientX-x, dy=e.clientY-y;
          if (panning) {
            if (!(e.buttons & 4)) { drag=null; return; }
            renderer.panTitleCamera(v,dx,dy);
          } else {
            v.yaw -= dx*Math.PI*2/Math.max(520,surface.clientWidth);
            v.angle=Math.max(-.15,Math.min(1.22,v.angle+dy*.005));
          }
          x=e.clientX; y=e.clientY;
        });
        surface.addEventListener('dblclick', e => {
          const v=current();
          if (this.mode !== 'title' || e.target !== surface || !v) return;
          clearTimeout(this.pokeTimer);
          resetView(v);
        });
      }
      const select=document.getElementById('garden-quality');
      this.autoQuality=true;
      select.onchange=()=>{
        this.autoQuality=select.value==='auto';
        renderer.setQuality(this.autoQuality ? (renderer.isMobile?1:2) : Number(select.value));
        try { localStorage.setItem('oc_garden_quality_v5',select.value); } catch {}
      };
      try {
        const saved=localStorage.getItem('oc_garden_quality_v5');
        if (['0','1','2','3'].includes(saved)) {select.value=saved; select.onchange();}
      } catch {}
    }

    sampleQuality(now) {
      if (!this.autoQuality || now<this.qualityStart) return;
      this.qualityFrames++;
      const elapsed=now-this.qualityStart;
      if (elapsed<3000) return;
      const fps=this.qualityFrames*1000/elapsed;
      const current=this.renderer.quality;
      const max=this.renderer.isMobile?1:2;
      const next=fps<33 ? Math.max(this.renderer.isMobile ? 0 : 1, current-1) : fps>55 ? Math.min(max,current+1) : current;
      if (next!==current) this.renderer.setQuality(next);
      this.qualityStart=now+(current===next ? 0 : 12000);
      this.qualityFrames=0;
    }

    handleKeyDown(e) {
      if (this.mode!=='title' || this.renderer.gardenView || this.configOpen || this.layoutEditing ||
          e.ctrlKey || e.altKey || e.metaKey || document.querySelector('dialog[open]')) {
        this.birthdayCode='';
      } else if (!e.repeat) {
        this.birthdayCode=/^[134]$/.test(e.key) ? ((this.birthdayCode || '')+e.key).slice(-4) : '';
        if (this.birthdayCode==='1314') {
          this.birthdayCode='';
          this.previewBirthday();
        }
      }
      if (this.mode==='catch' && e.code!=='KeyM') {
        this.teaCatch.key(e);
        return;
      }
      if (this.mode === 'whale' && e.code !== 'KeyM') {
        if (e.code === 'Tab') e.preventDefault();
        if (!e.repeat) this.whale.key(e);
        return;
      }
      if (this.renderer.gardenView) {
        if(e.code==='Escape') document.getElementById('garden-close').click();
        return;
      }
      const code = e.code;
      if (code === 'F3') {
        e.preventDefault();
        if (!e.repeat) this.toggleStats();
        return;
      }
      if (this.layoutEditing) {
        if (code === 'Escape') this.closeTouchLayoutEditor(false);
        return;
      }
      if (this.configOpen) {
        if (code === 'Escape') this.closeConfigModal();
        return;
      }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        if (this.mode === 'playing') e.preventDefault();
      }
      this.keys.add(code);
      if (code === 'KeyM') {
        const muted = this.sound.toggleMute();
        this.dom.btnMute.classList.toggle('is-muted', muted);
      } else if (code === 'KeyP' || code === 'Escape') {
        if (this.mode === 'playing' || this.mode === 'paused') this.togglePause();
      } else if (code === 'KeyE') {
        if (this.mode === 'playing') this.triggerMainSkill();
      } else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
        if (this.mode === 'playing') this.triggerDash();
      } else if (code === 'KeyR' && this.mode === 'gameover') {
        this.startGame(this.selectedDifficulty);
      }
    }

    selectDifficulty(diffId) {
      if (!DIFFICULTIES[diffId]) return;
      this.selectedDifficulty = diffId;
      this.dom.diffCards.forEach((c) => c.classList.toggle('selected', c.dataset.diff === diffId));
      this.refreshConfigModalUI();
    }

    getWorldSize() {
      return {
        w: (this.renderer && this.renderer.worldWidth) || WORLD_W,
        h: (this.renderer && this.renderer.worldHeight) || WORLD_H
      };
    }

    getActiveCharacter() {
      return PLAYABLE_ROSTER[this.selectedCharacter] || PLAYABLE_ROSTER.sandrone;
    }

    openConfigModal() {
      if (!this.dom.screenConfig) return;
      this.configOpen = true;
      this.refreshConfigModalUI();
      this.dom.screenConfig.classList.remove('hidden');
    }

    closeConfigModal() {
      if (!this.dom.screenConfig) return;
      this.configOpen = false;
      this.dom.screenConfig.classList.add('hidden');
    }

    refreshConfigModalUI() {
      const cfg = DIFFICULTIES[this.selectedDifficulty] || DIFFICULTIES.easy;
      const charCfg = this.getActiveCharacter();
      const isTriad = this.selectedDifficulty === 'lunartriad';
      const hardcoreOn = Boolean(this.dom.chkHardcore ? this.dom.chkHardcore.checked : this.hardcore);
      const blessingChecked = Boolean(this.dom.chkLunarBlessing ? this.dom.chkLunarBlessing.checked : this.lunarBlessing);
      this.hardcore = hardcoreOn;
      this.lunarBlessing = blessingChecked;

      if (this.dom.configDiffBadge) {
        this.dom.configDiffBadge.textContent = this.getDifficultyFullName(cfg);
        this.dom.configDiffBadge.className = 'diff-tag ' + (isTriad ? 'triad-tag' : this.selectedDifficulty === 'normal' ? 'normal-tag' : 'easy-tag');
      }
      if (this.dom.configMechSpeed) {
        const pred = cfg.leadPrediction > 0 ? `预判上限 ${cfg.leadPrediction.toFixed(2)}s` : '无预判';
        this.dom.configMechSpeed.textContent = `${cfg.pursuerBaseSpeed} → ${cfg.pursuerMaxSpeed} (${pred})`;
      }
      if (this.dom.configMechPortal) {
        this.dom.configMechPortal.textContent = cfg.enablePortals ? `双生门 ${cfg.pairPortalRefresh}s / 伏击 ${cfg.ambushPortalInterval}s` : '未启用';
      }
      if (this.dom.configMechInterference) {
        const sRule = SPIRIT_SUMMON_RULES[this.selectedDifficulty] || SPIRIT_SUMMON_RULES.easy;
        const spiritText = sRule.maxCount === 0
          ? '无月灵'
          : (sRule.allowLuonnotar ? `月灵上限 ${sRule.maxCount}（含唯一努昂诺塔）` : `普通月灵上限 ${sRule.maxCount}`);
        this.dom.configMechInterference.textContent = cfg.enableInterference
          ? `每 ${cfg.interferenceInterval}s 月反应 · ${spiritText}`
          : `无月反应 · ${spiritText}`;
      }
      if (this.dom.configMechRoster) {
        this.dom.configMechRoster.textContent = charCfg.summaryShort;
      }
      if (this.dom.modifierCardBlessing) {
        this.dom.modifierCardBlessing.classList.toggle('is-inactive', !isTriad);
        this.dom.modifierCardBlessing.classList.toggle('is-active', isTriad && blessingChecked);
      }
      if (this.dom.modifierBlessingDesc) {
        this.dom.modifierBlessingDesc.textContent = isTriad
          ? '引力干涉冷却缩短 16%，且哥伦比娅追击移速提高 7%。'
          : '仅在「三月重临」难度下生效（已勾选后切换难度即可启用）。';
      }
      if (this.perspective==='columbina') {
        this.dom.configMechSpeed.textContent='月步轻掠 · 2.4 秒冷却';
        this.dom.configMechPortal.textContent=isTriad ? '月步架门 · 6.5 秒冷却' : '未启用';
        this.dom.configMechInterference.textContent=isTriad ? '努昂诺塔 · 三月反应轮换' :
          this.selectedDifficulty==='normal' ? '月灵与月结晶' : '普通月灵';
        this.dom.configMechRoster.textContent='哥伦比娅 · 60 秒内留住桑多涅';
        if (isTriad) this.dom.modifierBlessingDesc.textContent='月曜邀约冷却缩短 16%，哥伦比娅移速提高 7%。';
      }
      if (this.dom.configActiveBadge) {
        const activeCount = (hardcoreOn ? 1 : 0) + (isTriad && blessingChecked ? 1 : 0);
        this.dom.configActiveBadge.textContent = String(activeCount);
        this.dom.configActiveBadge.classList.toggle('hidden', activeCount === 0);
      }
    }

    refreshHudRects() {
      const candidates = [this.dom.hudLeft, this.dom.hudCenter, this.dom.hudRight, this.dom.debuffBanner];
      this.hudRects = [];
      for (const el of candidates) {
        if (!el || el.classList.contains('hidden')) continue;
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          this.hudRects.push({ el, left: r.left, top: r.top, right: r.right, bottom: r.bottom });
        }
      }
    }

    clearHudProximity() {
      for (const el of [this.dom.hudLeft, this.dom.hudCenter, this.dom.hudRight, this.dom.debuffBanner]) {
        if (el) el.classList.remove('hud-near');
      }
    }

    updateHudProximity(dt) {
      if (!this.renderer || typeof this.renderer.getActorScreenPos !== 'function') return;
      this.hudProxTimer -= dt;
      if (this.hudProxTimer > 0) return;
      this.hudProxTimer = 0.1;
      if (!this.hudRects.length) this.refreshHudRects();
      const st = this.state;
      if (!st || !st.player || !st.columbina) return;
      const pPos = this.renderer.getActorScreenPos(st.player.x, st.player.y, 1.6);
      const cPos = this.renderer.getActorScreenPos(st.columbina.x, st.columbina.y, 1.9);
      const pad = 34;
      for (const item of this.hudRects) {
        if (item.el.classList.contains('hidden')) {
          item.el.classList.remove('hud-near');
          continue;
        }
        const pIn = pPos.visible && pPos.x >= item.left - pad && pPos.x <= item.right + pad && pPos.y >= item.top - pad && pPos.y <= item.bottom + pad;
        const cIn = cPos.visible && cPos.x >= item.left - pad && cPos.x <= item.right + pad && cPos.y >= item.top - pad && cPos.y <= item.bottom + pad;
        item.el.classList.toggle('hud-near', pIn || cIn);
      }
    }

    loadRecords() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) return JSON.parse(raw);
      } catch (e) {}
      return { easy: { bestTime: 0 }, normal: { bestTime: 0 }, lunartriad: { bestTime: 0 } };
    }

    saveRecords() {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.records)); } catch (e) {}
    }

    refreshRecordsUI() {
      document.querySelectorAll('.fastest').forEach(note=>{
        const best=this.records.columbina?.[note.parentElement.dataset.diff]?.bestTime;
        note.textContent='最快：'+(best ? this.formatTime(best) : '--:--.-');
      });
      this.dom.recEasy.textContent = this.formatTime(this.records.easy?.bestTime || 0);
      this.dom.recNormal.textContent = this.formatTime(this.records.normal?.bestTime || 0);
      this.dom.recTriad.textContent = this.formatTime(this.records.lunartriad?.bestTime || 0);
    }

    initPreviewState() {
      const titleScene=Math.random()<.5 ? 'moonbed' : 'teaparty';
      const party=titleScene==='teaparty';
      // 标题月灵在桌边短距离巡游，坐标单位与对局一致。
      const previewSpirit=(kind,side,phase)=>{
        const anchorX=1080+side*(party ? 105 : 138);
        const anchorY=648-(party ? 261 : 477);
        return {_id:this.nextSpiritId++,kind,phase,anchorX,anchorY,x:anchorX,y:anchorY,
          vx:0,vy:0,patrolRadius:14,patrolAngle:phase,patrolSpeed:1.2,orbitDir:side,
          state:'patrol',idleTimer:0,detectRadius:90};
      };
      if (this.renderer.menuView) Object.assign(this.renderer.menuView,{yaw:0,angle:.07,pan:null});
      this.state = {
        titleScene,
        difficulty: this.selectedDifficulty,
        obstacles: this.obstacles,
        timeElapsed: 0,
        score: 0,
        grazeCount: 0,
        screenShake: 0,
        player: {
          x: 960, y: 655, vx: 0, vy: 0, radius: 18, walkPhase: 0,
          facingX: 1, facingY: 0,
          hp: 3, maxHp: 3, invulnTimer: 0, dashCooldown: 0, dashMaxCooldown: 2.2,
          dashTimer: 0, dashActive: false, dashBufferTimer: 0, dashGhostTimer: 0, dashDirX: 1, dashDirY: 0,
          speedBoostTimer: 0, crystalSlowTimer: 0, paralysis: 0, entangle: 0, dashIframes: 0, spiritSlowTimer: 0, spiritSlowFactor: 1.0, spiritImmuneTimer: 0, gearCharges: 0, inPolarDomain: false,
          benchTimer: 0, benchMaxDuration: BENCH_DURATION
        },
        columbina: {
          x: 1200, y: 625, vx: 0, vy: 0, radius: 21, stunTimer: 0, channeling: false
        },
        polarDomain: null,
        crystalTraps: [],
        moonSpirits: [previewSpirit('kuuhenki',-1,.3),previewSpirit('luonnotar',1,1.7)],
        beams: [],
        portalPair: null,
        ambushPortal: null,
        activeDebuff: null, lunarZone: null,
        pickups: [{ kind: 'gear', x: 820, y: 500, phase: 0.4 }, { kind: 'gear', x: 1340, y: 760, phase: 2.1 }],
        particles: [],
        afterimages: [],
        interferenceWaves: [],
        floatingTexts: [],
        dialogBubbles: [],
        pointerGuide: { active: false, x: 0, y: 0 }
      };
      savePositions(this.state);
    }

    startGame(diffId) {
      this.gardenLine('');
      if (this.mode==='catch') this.teaCatch.leave();
      if (this.mode === 'whale') this.whale.leave();
      this.selectDifficulty(diffId);
      const cfg = DIFFICULTIES[diffId];
      const charCfg = this.getActiveCharacter();
      this.mode = 'playing';
      const chase=this.perspective==='columbina';
      const maxHp=this.hardcore ? 1 : chase ? (diffId==='easy' ? 2 : 3) : charCfg.maxHp;
      const activeBlessing = Boolean(this.lunarBlessing && diffId === 'lunartriad');
      const spiritRule = SPIRIT_SUMMON_RULES[diffId] || SPIRIT_SUMMON_RULES.easy;
      this.buildPathGrid(21);

      this.state = {
        perspective:this.perspective,
        difficulty: diffId,
        cfg,
        character: charCfg,
        lunarBlessing: activeBlessing,
        obstacles: this.obstacles,
        timeElapsed: 0,
        score: 0,
        scoreAccumulator: 0,
        grazeCount: 0,
        grazeCooldown: 0,
        screenShake: 0,
        player: {
          x: 560, y: 648, vx: 0, vy: 0, radius: 18, walkPhase: 0,
          facingX: 1, facingY: 0,
          hp: maxHp, maxHp, invulnTimer: 0.8, dashCooldown: 0, dashMaxCooldown: charCfg.dashCooldown,
          dashTimer: 0, dashActive: false, dashBufferTimer: 0, dashGhostTimer: 0, dashDirX: 1, dashDirY: 0,
          speedBoostTimer: 0, crystalSlowTimer: 0, paralysis: 0, entangle: 0, dashIframes: 0, spiritSlowTimer: 0, spiritSlowFactor: 1.0, spiritImmuneTimer: 0, gearCharges: 0, inPolarDomain: false,
          benchTimer: 0, benchMaxDuration: BENCH_DURATION
        },
        columbina: {
          x: 1600, y: 648, vx: 0, vy: 0, radius: 21, stunTimer: 0, channeling: false,
          dashCooldown:0,dashTimer:0,gateCooldown:0,skillCooldown:0,reaction:0,
          skillPeriod:({easy:6.5,normal:7,lunartriad:7.5})[diffId]*(activeBlessing ? .84 : 1),
          dirX: -1, dirY: 0, path: [], pathIndex: 0, pathRecalcTimer: 0,
          goalX: 560, goalY: 648, stuckTimer: 0, lastCheckX: 1600, lastCheckY: 648
        },
        polarDomain: null,
        crystalTraps: [],
        moonSpirits: [],
        spiritSummonTimer: spiritRule.firstDelay,
        spiritSummonCount: 0,
        spiritRemarkCooldown: 0,
        beams: [],
        portalPair: null,
        pairPortalTimer: 1.4,
        ambushPortal: null,
        ambushTimer: cfg.enablePortals ? 6.4 : 9999,
        activeDebuff: null, lunarZone: null,
        debuffBag: [],
        lastDebuffType: null,
        nextInterferenceType: null,
        interferenceInterval: cfg.firstInterferenceDelay || 5.0,
        interferenceTimer: 0,
        interferenceWarned: false,
        pickupSpawnTimer: 1.2,
        benchSpawnTimer: BENCH_SPAWN_INTERVAL,
        benchGearCounter: 0,
        warningToastTimer: 0,
        pickups: [],
        particles: [],
        afterimages: [],
        interferenceWaves: [],
        floatingTexts: [],
        dialogBubbles: [],
        pointerGuide: { active: false, x: 0, y: 0 }
      };

      if (!chase && cfg.enableInterference) this.prepareNextInterference(true);
      if (!chase && cfg.enablePortals) this.spawnPortalPair();
      this.spawnPickup('gear');
      this.spawnPickup('gear');
      this.pushBubble('player', this.pickLine(DIALOGUE_POOLS.sandroneStart), 2.8);

      this.renderHpHUD();
      this.dom.screenTitle.classList.add('hidden');
      this.dom.screenPause.classList.add('hidden');
      this.dom.screenGameOver.classList.add('hidden');
      this.dom.hud.classList.remove('hidden');
      this.dom.btnPause.classList.remove('hidden');
      this.dom.debuffBanner.classList.add('hidden');
      this.dom.warningToast.classList.add('hidden');
      const fullDiff = this.getDifficultyFullName(cfg, chase);
      this.dom.hudDifficulty.textContent = activeBlessing ? `${fullDiff} · 月华加护` : fullDiff;
      this.dom.hudDifficulty.classList.toggle('triad', diffId === 'lunartriad');
      this.dom.hudInterferenceBox.classList.toggle('hidden', chase || !cfg.enableInterference);
      this.dom.hudPortalStatus.classList.toggle('hidden', !cfg.enablePortals);
      this.clearHudProximity();
      this.hudProxTimer = 0;
      this.refreshHudRects();
      this.syncMobileControlsVisibility();

      this.sound.resumeAudio();
      this.resetClock();
      this.setupPerspectiveHUD(chase);
      this.updateHUD();
      this.sound.startBGM(diffId);
    }

    togglePause() {
      if (this.mode === 'playing') {
        this.mode = 'paused';
        this.sound.pauseAudio();
        this.dom.screenPause.classList.remove('hidden');
      } else if (this.mode === 'paused') {
        this.mode = 'playing';
        this.dom.screenPause.classList.add('hidden');
        this.sound.resumeAudio();
        this.resetClock();
      }
      this.syncMobileControlsVisibility();
    }

    returnToTitle() {
      this.gardenLine('');
      if (this.mode==='catch') this.teaCatch.leave();
      if (this.mode === 'whale') this.whale.leave();
      this.mode = 'title';
      this.sound.stopBGM();
      this.sound.resumeAudio();
      this.initPreviewState();
      this.dom.hud.classList.add('hidden');
      this.dom.btnPause.classList.add('hidden');
      this.dom.debuffBanner.classList.add('hidden');
      this.dom.warningToast.classList.add('hidden');
      this.dom.screenPause.classList.add('hidden');
      this.dom.screenGameOver.classList.add('hidden');
      this.dom.screenTitle.classList.remove('hidden');
      this.clearHudProximity();
      this.syncMobileControlsVisibility();
      this.refreshRecordsUI();
      this.refreshConfigModalUI();
    }

    resetClock() {
      if (this.state) savePositions(this.state);
      this.lastFrameTime = performance.now();
      this.accumulator = 0;
      this.qualityStart=this.lastFrameTime+4500;
      this.qualityFrames=0;
      this.statsSince = this.lastFrameTime;
      this.statsFrames = 0;
      this.frameBudget = 0;
    }

    toggleStats() {
      if (!this.stats) {
        this.stats = document.createElement('output');
        this.stats.id = 'performance-stats';
        document.body.appendChild(this.stats);
      } else {
        this.stats.hidden = !this.stats.hidden;
      }
      this.statsSince = performance.now();
      this.statsFrames = 0;
    }

    loop(now) {
      requestAnimationFrame(t => this.loop(t));
      if (document.hidden) return;
      const fps = { title:30, gameover:20, paused:5 }[this.mode];
      const elapsed = Math.max(0, now - this.lastFrameTime);
      if (fps && elapsed + this.frameBudget < 1000/fps) return;
      this.frameBudget = fps ? Math.min(16, elapsed + this.frameBudget - 1000/fps) : 0;
      this.lastFrameTime = now;
      const step = 1/60;
      const dt = Math.min(0.1, elapsed / 1000);
      if (this.mode==='catch') return this.teaCatch.update(dt);
      if (this.mode === 'whale') {
        this.whale.update(dt);
        this.renderer.render(this.whale, 'whale', dt);
        return;
      }
      if (this.mode === 'playing') {
        this.sampleQuality(now);
        this.accumulator = Math.min(6*step, this.accumulator + dt);
        while (this.accumulator + 1e-10 >= step && this.mode === 'playing') {
          this.accumulator -= step;
          this.updatePlaying(step);
        }
        this.updateHudProximity(dt);
        this.updateHUD();
      } else if (this.mode === 'title' && this.state && this.state.moonSpirits) {
        for (const sp of this.state.moonSpirits) {
          if (this.renderer.spiritMeshes.get(sp._id)?.pokeUntil>this.renderer.time) continue;
          sp.patrolAngle += dt * (sp.patrolSpeed || 1.7) * (sp.orbitDir || 1);
          const nx = sp.anchorX + Math.cos(sp.patrolAngle) * (sp.patrolRadius || 59);
          const ny = sp.anchorY + Math.sin(sp.patrolAngle) * (sp.patrolRadius || 59);
          sp.vx = (nx - sp.x) / Math.max(0.001, dt);
          sp.vy = (ny - sp.y) / Math.max(0.001, dt);
          sp.x = nx;
          sp.y = ny;
        }
      }
      const renderAlpha = this.mode === 'playing' ? Math.max(0, Math.min(1, this.accumulator / step)) : 1;
      const info = this.renderer.renderer?.info;
      if (!info || !this.stats || this.stats.hidden) {
        this.renderer.render(this.state, this.mode, dt, renderAlpha);
        return;
      }
      // Count the scene and outline passes together.
      const autoReset = info.autoReset;
      info.autoReset = false;
      info.reset();
      try {
        this.renderer.render(this.state, this.mode, dt, renderAlpha);
      } finally {
        info.autoReset = autoReset;
      }
      this.statsFrames++;
      if (now - this.statsSince >= 500) {
        const ms = (now - this.statsSince) / this.statsFrames;
        this.stats.textContent = [
          (1000/ms).toFixed(1) + ' FPS', ms.toFixed(1) + ' ms/帧',
          info.render.calls + ' 次绘制', info.render.triangles + ' 三角面',
          info.memory.geometries + ' 几何体', info.memory.textures + ' 纹理'
        ].join(' · ');
        this.statsSince = now;
        this.statsFrames = 0;
      }
    }

    updatePlaying(dt) {
      const st = this.state;
      savePositions(st);
      const chase=st.perspective==='columbina';
      st.timeElapsed += dt;
      if (chase && st.timeElapsed>=60-1e-8) {
        st.timeElapsed=60;
        this.handleGameOver();
        return;
      }
      st.scoreAccumulator += dt * (st.difficulty === 'lunartriad' ? 28 : st.difficulty === 'normal' ? 18 : 12);
      if (st.scoreAccumulator >= 1) {
        const pts = Math.floor(st.scoreAccumulator);
        st.score += pts;
        st.scoreAccumulator -= pts;
      }
      if (st.screenShake > 0) st.screenShake = Math.max(0, st.screenShake - dt * 2.8);
      if (st.grazeCooldown > 0) st.grazeCooldown -= dt;
      if (st.warningToastTimer > 0) {
        st.warningToastTimer -= dt;
        if (st.warningToastTimer <= 0) this.dom.warningToast.classList.add('hidden');
      }

      this.updatePolarDomain(dt);
      if (!chase && st.cfg.enableInterference) this.updateGravitationalInterference(dt);
      this.updatePlayer(dt);
      this.updateCrystalTraps(dt);
      this.updateActiveDebuff(dt);
      if (chase) this.movePursuer(dt);
      else {
        if (st.cfg.enablePortals) this.updatePortals(dt);
        this.updateColumbina(dt);
      }
      this.updateMoonSpirits(dt);
      this.updatePickups(dt);
      this.checkPursuitCollision();
      this.updateEffects(dt);
    }

    triggerMainSkill() {
      if (this.state.perspective==='columbina') return this.invite();
      this.castDomain();
    }

    castDomain() {
      const st = this.state;
      const p = st.player;
      const charCfg = st.character || this.getActiveCharacter();
      if (p.gearCharges < charCfg.gearCost) return;
      p.gearCharges = 0;
      const radiusPx = charCfg.domainRadiusMeters * PIXELS_PER_METER;
      st.polarDomain = {
        x: p.x, y: p.y, radius: radiusPx,
        duration: charCfg.domainDuration, remaining: charCfg.domainDuration
      };
      p.inPolarDomain = true;
      p.dashCooldown = 0;
      st.screenShake = Math.max(st.screenShake, 0.28);
      this.sound.playSFX('domain_cast');
      this.spawnBurst(p.x, p.y, '#7dd3fc', 26, 220);
      st.interferenceWaves.push({ x: p.x, y: p.y, r: 20, maxR: radiusPx + 40, speed: 680, color: '#38bdf8' });
      st.floatingTexts.push({ x: p.x, y: p.y - 30, text: `✦ ${charCfg.domainRadiusMeters}m ${charCfg.skillName}展开!`, color: '#bae6fd', size: 15, life: 1.35, maxLife: 1.35 });
      this.pushBubble('player', st.perspective==='columbina' ? '法洁欧，快挡住她！' : this.pickLine(DIALOGUE_POOLS.sandroneDomain), 2.5);
    }

    updatePolarDomain(dt) {
      const st = this.state;
      const p = st.player;
      if (st.polarDomain) {
        st.polarDomain.remaining -= dt;
        if (st.polarDomain.remaining <= 0) { st.polarDomain = null; p.inPolarDomain = false; return; }
        p.inPolarDomain = Math.hypot(p.x - st.polarDomain.x, p.y - st.polarDomain.y) <= st.polarDomain.radius;
      } else {
        p.inPolarDomain = false;
      }
    }

    triggerDash() {
      if (this.state.perspective==='columbina') return this.moonStep();
      const st = this.state;
      const p = st.player;
      if (!p) return;
      // 0.08s 输入缓冲：冷却即将结束时按 Space 也会丝滑触发冲刺/解算射击
      p.dashBufferTimer = 0.08;
      this.tryConsumeDashBuffer();
    }

    tryConsumeDashBuffer() {
      const st = this.state;
      const p = st.player;
      const c = st.columbina;
      if (!p || p.dashBufferTimer <= 0 || p.dashCooldown > 0 || p.dashActive) return false;
      p.dashBufferTimer = 0;

      if (st.polarDomain && p.inPolarDomain) {
        // 辉域内替换为【解算射击】眩晕哥伦比娅
        const stunSec = (st.character || this.getActiveCharacter()).stunDuration;
        p.dashCooldown = p.dashMaxCooldown;
        p.invulnTimer = Math.max(p.invulnTimer, 0.22);
        st.beams.push({ fromX: p.x, fromY: p.y, toX: c.x, toY: c.y, life: 0.42, maxLife: 0.42 });
        c.stunTimer = stunSec;
        // 解算射击命中时，所有仍在行动的月灵原地摇摆，无避让提示。
        for (const sp of st.moonSpirits) {
          if (sp.state !== 'patrol' && sp.state !== 'chase') continue;
          sp.state = 'wobble';
          sp.repelled = false;
          sp.silentWobble = true;
          sp.stateTimer = 2.2;
          sp.bubbleTimer = 0.08;
          sp.vx = sp.vy = sp.bounceVx = sp.bounceVy = 0;
          savePosition(sp);
        }
        c.vx = 0; c.vy = 0;
        c.channeling = false;
        st.ambushPortal = null;
        st.score += 150;
        st.screenShake = Math.max(st.screenShake, 0.4);
        this.sound.playSFX('laser_shoot');
        this.sound.playSFX('stun_hit');
        this.spawnBurst(c.x, c.y, '#a855f7', 18, 175);
        st.floatingTexts.push({ x: c.x, y: c.y - 30, text: `✦ 解算射击! 眩晕 ${stunSec.toFixed(1)}s +150`, color: '#bae6fd', size: 14, life: 1.2, maxLife: 1.2 });
        this.pushBubble('columbina', this.pickLine(DIALOGUE_POOLS.columbinaStun), 2.5);
        return true;
      }

      // 移植 test.html 爽快冲刺：优先按当前键盘/摇杆方向爆发，其次速度方向，最后面朝方向
      let {ix:dirX,iy:dirY}=st.perspective==='columbina' ? p.escape : this.readMovement(p);
      const kLen = Math.hypot(dirX, dirY);
      if (kLen > 0.01) {
        dirX /= kLen;
        dirY /= kLen;
      } else {
        const vLen = Math.hypot(p.vx, p.vy);
        if (vLen > 8) {
          dirX = p.vx / vLen;
          dirY = p.vy / vLen;
        } else {
          dirX = p.facingX || 1;
          dirY = p.facingY || 0;
        }
      }
      const riding = p.benchTimer > 0;
      p.dashActive = true;
      p.dashTimer = 0.19;
      p.dashCooldown = riding ? p.dashMaxCooldown * BENCH_DASH_CD_MULT : p.dashMaxCooldown;
      p.dashGhostTimer = 0;
      p.dashDirX = dirX; p.dashDirY = dirY;
      p.invulnTimer = Math.max(p.invulnTimer, 0.24);
      p.dashIframes = 0.24;
      this.sound.playSFX('dash');
      if (riding) {
        this.spawnBurst(p.x, p.y, '#fde047', 10, 185);
        this.spawnBurst(p.x, p.y, '#7dd3fc', 10, 175);
      } else {
        this.spawnBurst(p.x, p.y, '#7dd3fc', 14, 165);
      }
      return true;
    }

    moonStep() {
      const st=this.state,c=st.columbina;
      if (c.stunTimer>0 || c.dashCooldown>0) return;
      this.sound.playSFX('dash');
      const {ix,iy}=this.readMovement(c);
      if (ix || iy) { c.dirX=ix; c.dirY=iy; }
      c.dashTimer=.28;
      c.dashCooldown=2.4;
      this.spawnBurst(c.x,c.y,'#c4b5fd',12,155);
      if (st.cfg.enablePortals && !c.gateCooldown) {
        c.gateCooldown=6.5;
        st.portalPair={
          a:this.nudgeOutOfObstacles(c.x+88*c.dirX,c.y+88*c.dirY,28),
          b:this.portalExit(this.escapeHeading(),175,1),
          radius:28,cooldown:0,life:3
        };
      }
    }

    movePursuer(dt) {
      const st=this.state,c=st.columbina;
      for (const key of ['dashCooldown','skillCooldown','gateCooldown','stunTimer','glide']) {
        c[key]=Math.max(0,(c[key]||0)-dt);
      }
      if (st.portalTrail && (st.portalTrail.age+=dt)>.36) st.portalTrail=null;
      const gate=st.portalPair;
      if (gate && (gate.life-=dt)<=0) st.portalPair=null;
      if (c.stunTimer>0) { c.vx=c.vy=0; return; }
      const {ix,iy}=this.readMovement(c);
      const dash=c.dashTimer>0;
      if (!dash && (ix || iy)) { c.dirX=ix; c.dirY=iy; }
      const speed=st.cfg.playerSpeed*(st.difficulty==='easy' ? 1.19 : 1.1)*(st.lunarBlessing ? 1.07 : 1);
      c.vx=speed*(dash ? c.dirX*1.85 : ix);
      c.vy=speed*(dash ? c.dirY*1.85 : iy);
      c.dashTimer=Math.max(0,c.dashTimer-dt);
      c.x+=c.vx*dt; c.y+=c.vy*dt;
      this.resolveArenaAndObstacles(c);
      if (gate && gate.life>0 && Math.hypot(c.x-gate.a.x,c.y-gate.a.y)<=gate.radius) {
        this.crossPortal(gate.b.x,gate.b.y);
        c.dashTimer=0;
        st.portalPair=null;
      }
    }

    invite() {
      const st=this.state,c=st.columbina,triad=st.difficulty==='lunartriad';
      if (c.skillCooldown>0 || c.stunTimer>0) return;
      c.skillCooldown=c.skillPeriod;
      const active=st.moonSpirits.filter(sp=>sp.state!=='vanish');
      const kind=triad ? 'luonnotar' : 'kuuhenki';
      const cap=Math.max(1,SPIRIT_SUMMON_RULES[st.difficulty].maxCount);
      if (active.length<cap && !(triad && st.moonSpirits.some(sp=>sp.kind===kind))) this.spawnMoonSpirit(kind);
      if (triad) this.applyDebuff(['electro','bloom','crystal'][c.reaction++%3]);
      else if (st.difficulty==='normal') this.applyDebuff('crystal');
      this.pushBubble('columbina','桑多涅、桑多涅，等等我呀。',2);
    }

    // 每隔约 0.1 秒比较前方不同方向的落点，靠墙时给沿墙转向留空间。
    evade(dt) {
      const st=this.state,{player:p,columbina:c,lunarZone:z}=st;
      const distance=Math.hypot(c.x-p.x,c.y-p.y);
      if (!p.escape || (p.planTime-=dt)<=0) {
        p.planTime=.1;
        let best=-Infinity;
        const old=p.escape;
        for (let i=0;i<24;i++) {
          const a=i*Math.PI/12,ix=Math.cos(a),iy=Math.sin(a);
          const x=p.x+ix*156,y=p.y+iy*156;
          const edge=Math.min(x,y,WORLD_W-x,WORLD_H-y);
          let score=Math.min(670,Math.hypot(x-c.x,y-c.y))-Math.max(0,100-edge)*3;
          if (old) score+=32*(ix*old.ix+iy*old.iy);
          for (const sp of st.moonSpirits) {
            if (sp.state==='patrol'||sp.state==='chase')
              score-=Math.max(0,sp.detectRadius+75-Math.hypot(x-sp.x,y-sp.y));
          }
          for (const trap of st.crystalTraps)
            score-=Math.max(0,trap.radius+40-Math.hypot(x-trap.x,y-trap.y))*.6;
          if (z && !z.struck) score-=Math.max(0,z.meta.radius-Math.hypot(x-z.x,y-z.y))*.65;
          for (const item of st.pickups) {
            if (item.kind==='gear' && p.gearCharges>=3) continue;
            const priority=item.kind==='bench' ? 1.6 : item.kind==='cleanse' && st.activeDebuff ? 1.3 : .85;
            score+=priority*Math.max(0,480-Math.hypot(x-item.x,y-item.y));
          }
          if (score>best) { best=score; p.escape={ix,iy}; }
        }
      }
      if (p.gearCharges>=3 && distance<400 && !st.polarDomain) this.castDomain();
      const risk=z && !z.struck && z.meta.delay-z.age<.13 && Math.hypot(z.x-p.x,z.y-p.y)<z.meta.radius;
      if (!p.dashCooldown && !p.dashActive && !c.stunTimer) {
        if (p.inPolarDomain && distance<450) {
          // 先锁定射线，稍后按实际站位结算。月步期间可以穿过光束。
          p.dashCooldown=p.dashMaxCooldown;
          this.sound.playSFX('laser_shoot');
          st.beams.push({fromX:p.x,fromY:p.y,toX:c.x,toY:c.y,life:.65,maxLife:.65,aim:true});
        } else if (!p.inPolarDomain && (risk || distance<134)) {
          p.dashBufferTimer=.08;
          this.tryConsumeDashBuffer();
        }
      }
      return p.escape;
    }

    readMovement(p) {
      const st=this.state;
      let ix = 0, iy = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iy -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iy += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;

      if (ix === 0 && iy === 0 && this.joystick.active && (Math.abs(this.joystick.jx) > 0.01 || Math.abs(this.joystick.jy) > 0.01)) {
        ix = this.joystick.jx;
        iy = this.joystick.jy;
        st.pointerGuide.active = false;
      } else if (ix === 0 && iy === 0 && this.pointer.active) {
        const dx = this.pointer.worldX - p.x, dy = this.pointer.worldY - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 10) { ix = dx / dist; iy = dy / dist; }
        st.pointerGuide.active = true; st.pointerGuide.x = this.pointer.worldX; st.pointerGuide.y = this.pointer.worldY;
      } else {
        st.pointerGuide.active = false;
      }

      const len = Math.hypot(ix, iy);
      if (len > 0) { ix /= len; iy /= len; }

      return {ix,iy};
    }

    updatePlayer(dt) {
      const st = this.state;
      const p = st.player;
      if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      p.dashIframes = Math.max(0, p.dashIframes - dt);
      p.paralysis = Math.max(0, p.paralysis - dt);
      p.entangle = Math.max(0, p.entangle - dt);
      const dashRate = (st.activeDebuff && st.activeDebuff.type === 'bloom') ? 0.75 : 1.0;
      if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt * dashRate);
      if (p.dashBufferTimer > 0) {
        p.dashBufferTimer = Math.max(0, p.dashBufferTimer - dt);
        this.tryConsumeDashBuffer();
      }
      if (p.speedBoostTimer > 0) p.speedBoostTimer = Math.max(0, p.speedBoostTimer - dt);
      if (p.crystalSlowTimer > 0) p.crystalSlowTimer = Math.max(0, p.crystalSlowTimer - dt);
      if (p.spiritSlowTimer > 0) {
        p.spiritSlowTimer = Math.max(0, p.spiritSlowTimer - dt);
        if (p.spiritSlowTimer <= 0) p.spiritSlowFactor = 1.0;
      }
      if (p.spiritImmuneTimer > 0) p.spiritImmuneTimer = p.spiritImmuneTimer <= dt + 1e-9 ? 0 : p.spiritImmuneTimer - dt;
      if (p.benchTimer > 0) p.benchTimer = Math.max(0, p.benchTimer - dt);

      const {ix,iy}=st.perspective==='columbina' ? this.evade(dt) : this.readMovement(p);
      const len=Math.hypot(ix,iy);

      const riding = p.benchTimer > 0;
      const charSpeedMult = (st.character || this.getActiveCharacter()).speedMult;
      let speed = st.cfg.playerSpeed * charSpeedMult;
      // 月反应与月灵的减速只取最强一项。
      let slowMult = 1.0;
      if (st.activeDebuff && st.activeDebuff.type === 'electro') {
        slowMult = Math.min(slowMult, 0.90);
      }
      if (p.paralysis > 0) slowMult = Math.min(slowMult, 0.72);
      if (p.entangle > 0) slowMult = Math.min(slowMult, 0.85);
      if (p.crystalSlowTimer > 0) {
        slowMult = Math.min(slowMult, CRYSTAL_SLOW_MULT);
      }
      if (riding) slowMult = 1 - (1 - slowMult) * 0.5;
      if (p.spiritSlowTimer > 0) {
        const rawFactor = p.spiritSlowFactor || 0.78;
        const effFactor = riding ? (1.0 - (1.0 - rawFactor) * 0.5) : rawFactor;
        slowMult = Math.min(slowMult, effFactor);
      }
      speed *= slowMult;
      if (p.speedBoostTimer > 0) speed *= 1.18;
      if (riding) speed *= BENCH_SPEED_MULT;

      if (p.dashActive) {
        p.dashTimer -= dt;
        const dashSpeed = st.cfg.playerSpeed * (riding ? 2.75 : 2.46); // 匹配 test.html 27.5 / 11.2 爆发比
        p.vx = p.dashDirX * dashSpeed;
        p.vy = p.dashDirY * dashSpeed;
        p.dashGhostTimer = (p.dashGhostTimer || 0) - dt;
        if (!riding && p.dashGhostTimer <= 0) {
          p.dashGhostTimer = 0.036;
          st.afterimages.push({ x: p.x, y: p.y, alpha: 1.0 });
        }
        if (p.dashTimer <= 0) p.dashActive = false;
      } else {
        // 《哈迪斯》式高响应微惯性：起步/转向 ~0.06s-0.08s 达极速，松手 ~0.05s 干脆刹停
        const targetVx = ix * speed;
        const targetVy = iy * speed;
        const responseK = len > 0 ? 36 : 42;
        const alpha = 1 - Math.exp(-responseK * dt);
        p.vx += (targetVx - p.vx) * alpha;
        p.vy += (targetVy - p.vy) * alpha;
        if (len === 0 && Math.hypot(p.vx, p.vy) < 4) {
          p.vx = 0;
          p.vy = 0;
        }
      }

      const moveMag = Math.hypot(p.vx, p.vy);
      if (moveMag > 8) {
        p.facingX = p.vx / moveMag;
        p.facingY = p.vy / moveMag;
      }
      if (moveMag > 5) p.walkPhase += dt * (moveMag * 0.044);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      this.resolveArenaAndObstacles(p);
    }

    escapeHeading() {
      const { player: p, columbina: c } = this.state;
      return Math.hypot(p.vx, p.vy) > 15 ? Math.atan2(p.vy, p.vx) : Math.atan2(p.y - c.y, p.x - c.x);
    }

    // 靠墙时沿可走方向折向侧翼，避免边界钳制把出口压回玩家脚下。
    portalExit(heading, distance, side) {
      const p = this.state.player;
      for (const turn of [0, 0.55, -0.55, 1.1, -1.1, 1.65, -1.65, 2.25, -2.25, Math.PI]) {
        const angle = heading + side * turn;
        const x = p.x + distance * Math.cos(angle), y = p.y + distance * Math.sin(angle);
        if (x >= 60 && y >= 60 && x <= WORLD_W - 60 && y <= WORLD_H - 60) return { x, y };
      }
      return this.nudgeOutOfObstacles(WORLD_W/2, WORLD_H/2, 56);
    }

    spawnPortalPair() {
      const { player: p, columbina: c } = this.state;
      const side = Math.random() < 0.5 ? -1 : 1;
      const approach = Math.atan2(p.y - c.y, p.x - c.x) + side * 0.68;
      this.state.portalPair = {
        a: this.nudgeOutOfObstacles(c.x + 120*Math.cos(approach), c.y + 120*Math.sin(approach), 56),
        b: this.portalExit(this.escapeHeading() - side*0.78, (8 + Math.random()*3)*PIXELS_PER_METER, side),
        radius: 28, cooldown: 0, lockTarget: null
      };
    }

    crossPortal(x, y) {
      const st = this.state, c = st.columbina, p = st.player;
      st.portalTrail = { fromX: c.x, fromY: c.y, toX: x, toY: y, age: 0 };
      this.spawnBurst(c.x, c.y, '#c4b5fd', 12, 140);
      c.x = x; c.y = y;
      savePosition(c);
      const heading = Math.atan2(p.y - y, p.x - x);
      c.dirX = Math.cos(heading); c.dirY = Math.sin(heading);
      c.path = []; c.pathIndex = c.pathRecalcTimer = c.stuckTimer = 0;
      c.lastCheckX = x; c.lastCheckY = y;
      c.glide = 0.9;
      st.screenShake = Math.max(st.screenShake, 0.3);
      this.spawnBurst(x, y, '#e0f2fe', 18, 185);
      this.sound.playSFX('teleport');
    }

    updatePortals(dt) {
      const st = this.state, cfg = st.cfg, p = st.player, c = st.columbina;
      if (st.portalTrail && (st.portalTrail.age += dt) >= 0.36) st.portalTrail = null;
      if (c.glide > 0) c.glide = Math.max(0, c.glide - dt);
      if (st.portalPair && st.portalPair.cooldown > 0) st.portalPair.cooldown = Math.max(0, st.portalPair.cooldown - dt);
      st.pairPortalTimer += dt;
      if (st.pairPortalTimer >= cfg.pairPortalRefresh && !st.ambushPortal) { st.pairPortalTimer = 0; this.spawnPortalPair(); }
      if (c.stunTimer > 0) return;

      if (!st.ambushPortal) {
        st.ambushTimer -= dt;
        if (st.ambushTimer <= 0 && Math.hypot(p.x - c.x, p.y - c.y) > 195) {
          st.ambushTimer = cfg.ambushPortalInterval;
          const distance = (4.5 + Math.random()) * PIXELS_PER_METER;
          const side = Math.random() < 0.5 ? -1 : 1;
          const exit = this.portalExit(this.escapeHeading(), distance, side);
          st.ambushPortal = { toX: exit.x, toY: exit.y, distance, side, playerX: p.x, playerY: p.y, elapsed: 0,
            lockAt: 0.70, telegraphDuration: 1.15, locked: false };
          c.channeling = true;
          this.sound.playSFX('portal_open');
          this.showWarning('⚠ 哥伦比娅开启了月距力传送门！注意落点！', 1.5);
          this.pushBubble('columbina', this.pickLine(DIALOGUE_POOLS.columbinaPortal), 2.6);
        }
      } else {
        const gate = st.ambushPortal;
        gate.elapsed += dt;
        if (!gate.locked) {
          const exit = this.portalExit(this.escapeHeading(), gate.distance, gate.side);
          const k = 1 - Math.exp(-22*dt);
          // 先跟随玩家位移，仅对方向变化做阻尼，避免直线奔跑时落点滞后。
          const x = gate.toX + p.x - gate.playerX, y = gate.toY + p.y - gate.playerY;
          gate.playerX = p.x; gate.playerY = p.y;
          gate.toX = Math.max(60, Math.min(WORLD_W-60, x + (exit.x-x)*k));
          gate.toY = Math.max(60, Math.min(WORLD_H-60, y + (exit.y-y)*k));
          gate.locked = gate.elapsed + 1e-8 >= gate.lockAt;
        }
        if (gate.elapsed + 1e-8 >= gate.telegraphDuration) {
          this.crossPortal(gate.toX, gate.toY);
          c.channeling = st.interferenceWarned;
          st.ambushPortal = null;
        }
      }
    }

    buildPathGrid(pursuerRadius = 21) {
      const { w, h } = this.getWorldSize();
      const cols = Math.ceil(w / PATH_CELL);
      const rows = Math.ceil(h / PATH_CELL);
      const total = cols * rows;
      this.pathCols = cols;
      this.pathRows = rows;
      if (!this.pathGrid || this.pathGrid.length !== total) {
        this.pathGrid = new Uint8Array(total);
        this.astarG = new Float32Array(total);
        this.astarF = new Float32Array(total);
        this.astarParent = new Int32Array(total);
        this.astarStamp = new Uint32Array(total);
        this.astarHeap = new Int32Array(total);
        this.astarHeapPos = new Int32Array(total);
      } else {
        this.pathGrid.fill(0);
      }
      const borderPad = 20 + pursuerRadius + 4;
      const inflate = pursuerRadius + 10;
      for (let r = 0; r < rows; r++) {
        const cy = (r + 0.5) * PATH_CELL;
        for (let c = 0; c < cols; c++) {
          const cx = (c + 0.5) * PATH_CELL;
          let blocked = (cx < borderPad || cx > w - borderPad || cy < borderPad || cy > h - borderPad);
          if (!blocked) {
            for (const obs of this.obstacles) {
              const dx = cx - obs.x;
              const dy = cy - obs.y;
              const minD = obs.r + inflate;
              if (dx * dx + dy * dy < minD * minD) {
                blocked = true;
                break;
              }
            }
          }
          this.pathGrid[r * cols + c] = blocked ? 1 : 0;
        }
      }
    }

    worldToCell(wx, wy) {
      return {
        col: Math.max(0, Math.min(this.pathCols - 1, Math.floor(wx / PATH_CELL))),
        row: Math.max(0, Math.min(this.pathRows - 1, Math.floor(wy / PATH_CELL)))
      };
    }

    cellToWorld(col, row) {
      return { x: (col + 0.5) * PATH_CELL, y: (row + 0.5) * PATH_CELL };
    }

    isCellWalkable(col, row) {
      if (col < 0 || row < 0 || col >= this.pathCols || row >= this.pathRows) return false;
      return this.pathGrid[row * this.pathCols + col] === 0;
    }

    findNearestWalkableCell(col, row) {
      if (this.isCellWalkable(col, row)) return { col, row };
      const maxRad = 10;
      for (let rad = 1; rad <= maxRad; rad++) {
        let best = null;
        let bestD2 = Infinity;
        for (let dr = -rad; dr <= rad; dr++) {
          for (let dc = -rad; dc <= rad; dc++) {
            if (Math.abs(dr) !== rad && Math.abs(dc) !== rad) continue;
            const nc = col + dc;
            const nr = row + dr;
            if (!this.isCellWalkable(nc, nr)) continue;
            const d2 = dc * dc + dr * dr;
            if (d2 < bestD2) {
              bestD2 = d2;
              best = { col: nc, row: nr };
            }
          }
        }
        if (best) return best;
      }
      return null;
    }

    hasLineOfSight(x1, y1, x2, y2, clearance = 27) {
      const { w, h } = this.getWorldSize();
      const pad = 20 + Math.max(0, clearance - 4);
      if (x1 < pad || x1 > w - pad || y1 < pad || y1 > h - pad) return false;
      if (x2 < pad || x2 > w - pad || y2 < pad || y2 > h - pad) return false;
      const dx = x2 - x1;
      const dy = y2 - y1;
      const lenSq = dx * dx + dy * dy;
      for (const obs of this.obstacles) {
        let t = 0;
        if (lenSq > 1e-6) {
          t = Math.max(0, Math.min(1, ((obs.x - x1) * dx + (obs.y - y1) * dy) / lenSq));
        }
        const px = x1 + dx * t;
        const py = y1 + dy * t;
        const minD = obs.r + clearance;
        const ex = obs.x - px;
        const ey = obs.y - py;
        if (ex * ex + ey * ey < minD * minD) return false;
      }
      return true;
    }

    findPathAStar(startX, startY, goalX, goalY, clearance = 27) {
      if (!this.pathGrid) this.buildPathGrid(21);
      const cols = this.pathCols;
      const sCell = this.worldToCell(startX, startY);
      const gCell = this.worldToCell(goalX, goalY);
      const sWalk = this.findNearestWalkableCell(sCell.col, sCell.row);
      const gWalk = this.findNearestWalkableCell(gCell.col, gCell.row);
      const safeGoal = this.nudgeOutOfObstacles(goalX, goalY, clearance);
      if (!sWalk || !gWalk) return [safeGoal];

      const startIdx = sWalk.row * cols + sWalk.col;
      const goalIdx = gWalk.row * cols + gWalk.col;
      if (startIdx === goalIdx) return [safeGoal];

      this.astarGen += 2;
      if (this.astarGen > 0x7ffffff0) {
        this.astarStamp.fill(0);
        this.astarGen = 1;
      }
      const openStamp = this.astarGen;
      const closedStamp = this.astarGen + 1;

      const gArr = this.astarG;
      const fArr = this.astarF;
      const parentArr = this.astarParent;
      const stampArr = this.astarStamp;
      const heap = this.astarHeap;
      const heapPos = this.astarHeapPos;
      let heapSize = 0;

      const swapHeap = (i, j) => {
        const a = heap[i];
        const b = heap[j];
        heap[i] = b;
        heap[j] = a;
        heapPos[b] = i;
        heapPos[a] = j;
      };
      const siftUp = (idx) => {
        let i = idx;
        while (i > 0) {
          const p = (i - 1) >> 1;
          if (fArr[heap[i]] < fArr[heap[p]]) {
            swapHeap(i, p);
            i = p;
          } else break;
        }
      };
      const siftDown = (idx) => {
        let i = idx;
        while (true) {
          const l = (i << 1) + 1;
          const r = l + 1;
          let smallest = i;
          if (l < heapSize && fArr[heap[l]] < fArr[heap[smallest]]) smallest = l;
          if (r < heapSize && fArr[heap[r]] < fArr[heap[smallest]]) smallest = r;
          if (smallest !== i) {
            swapHeap(i, smallest);
            i = smallest;
          } else break;
        }
      };
      const pushHeap = (node) => {
        heap[heapSize] = node;
        heapPos[node] = heapSize;
        siftUp(heapSize++);
      };
      const popHeap = () => {
        const top = heap[0];
        heapSize--;
        if (heapSize > 0) {
          heap[0] = heap[heapSize];
          heapPos[heap[0]] = 0;
          siftDown(0);
        }
        return top;
      };

      const hOctile = (c, r) => {
        const dx = Math.abs(gWalk.col - c);
        const dy = Math.abs(gWalk.row - r);
        return (dx > dy ? dx + 0.41421356 * dy : dy + 0.41421356 * dx);
      };

      gArr[startIdx] = 0;
      fArr[startIdx] = hOctile(sWalk.col, sWalk.row);
      parentArr[startIdx] = -1;
      stampArr[startIdx] = openStamp;
      pushHeap(startIdx);

      const DIRS = [
        [1, 0, 1.0], [-1, 0, 1.0], [0, 1, 1.0], [0, -1, 1.0],
        [1, 1, 1.41421356], [1, -1, 1.41421356], [-1, 1, 1.41421356], [-1, -1, 1.41421356]
      ];
      let found = false;

      while (heapSize > 0) {
        const cur = popHeap();
        if (cur === goalIdx) { found = true; break; }
        stampArr[cur] = closedStamp;
        const cc = cur % cols;
        const cr = (cur - cc) / cols;
        const curG = gArr[cur];

        for (let d = 0; d < 8; d++) {
          const dc = DIRS[d][0];
          const dr = DIRS[d][1];
          const nc = cc + dc;
          const nr = cr + dr;
          if (!this.isCellWalkable(nc, nr)) continue;
          // 严格防切角：斜向移动要求两个正交邻格同时可通行
          if (dc !== 0 && dr !== 0) {
            if (!this.isCellWalkable(cc + dc, cr) || !this.isCellWalkable(cc, cr + dr)) continue;
          }
          const nIdx = nr * cols + nc;
          if (stampArr[nIdx] === closedStamp) continue;
          const tentativeG = curG + DIRS[d][2];
          if (stampArr[nIdx] !== openStamp) {
            gArr[nIdx] = tentativeG;
            fArr[nIdx] = tentativeG + hOctile(nc, nr);
            parentArr[nIdx] = cur;
            stampArr[nIdx] = openStamp;
            pushHeap(nIdx);
          } else if (tentativeG < gArr[nIdx]) {
            gArr[nIdx] = tentativeG;
            fArr[nIdx] = tentativeG + hOctile(nc, nr);
            parentArr[nIdx] = cur;
            siftUp(heapPos[nIdx]);
          }
        }
      }

      if (!found) return [safeGoal];
      const rev = [];
      let trace = goalIdx;
      while (trace !== -1 && trace !== startIdx) {
        const tc = trace % cols;
        const tr = (trace - tc) / cols;
        rev.push(this.cellToWorld(tc, tr));
        trace = parentArr[trace];
      }
      rev.reverse();
      if (rev.length > 0) rev[rev.length - 1] = safeGoal;
      else rev.push(safeGoal);
      return rev;
    }

    smoothPath(startX, startY, rawPath, clearance = 27) {
      if (!rawPath || rawPath.length <= 1) return rawPath || [];
      const out = [];
      let anchorX = startX;
      let anchorY = startY;
      let idx = 0;
      while (idx < rawPath.length) {
        let furthest = idx;
        for (let j = rawPath.length - 1; j > idx; j--) {
          if (this.hasLineOfSight(anchorX, anchorY, rawPath[j].x, rawPath[j].y, clearance)) {
            furthest = j;
            break;
          }
        }
        const wp = rawPath[furthest];
        out.push(wp);
        anchorX = wp.x;
        anchorY = wp.y;
        idx = furthest + 1;
      }
      return out;
    }

    updateColumbina(dt) {
      const st = this.state, cfg = st.cfg, p = st.player, c = st.columbina;
      if (c.stunTimer > 0) {
        c.stunTimer = Math.max(0, c.stunTimer - dt);
        c.vx = 0; c.vy = 0;
        c.stuckTimer = 0;
        return;
      }
      let speed = Math.min(cfg.pursuerMaxSpeed, cfg.pursuerBaseSpeed + st.timeElapsed * cfg.speedRampPerSec);
      if (st.lunarBlessing) speed *= 1.07;
      const directDist = Math.hypot(p.x - c.x, p.y - c.y);
      const metres = directDist / PIXELS_PER_METER;
      const hard = cfg.id === 'lunartriad';
      const vulnerable = hard && (p.dashCooldown > 0 || p.crystalSlowTimer > 0 || p.spiritSlowTimer > 0 ||
        p.paralysis > 0 || p.entangle > 0 || st.activeDebuff?.type === 'electro');
      const clearance = c.radius + 6;
      let targetX = p.x, targetY = p.y;
      if (cfg.leadPrediction > 0) {
        const gap = Math.min(1, Math.max(0, (metres - 14) / 12));
        speed *= 1 + (hard ? 0.18 : 0.12) * gap * gap * (3 - 2*gap);
        if (vulnerable) speed *= 1 + 0.05 * Math.max(0, Math.min(1, (metres - 7)/3));
        const near = Math.min(1, metres / 3.5);
        const leadT = Math.max(0.14, Math.min(cfg.leadPrediction, directDist / (speed * 1.35))) *
          near * near * (3 - 2*near);
        targetX += p.vx * leadT;
        targetY += p.vy * leadT;
        // 从威胁的对侧切入，不叠加多个侧移，也不改变近身直追。
        if (hard && metres > 4 && metres < 18 && !p.benchTimer && !p.inPolarDomain) {
          const nx = -(p.y - c.y)/directDist, ny = (p.x - c.x)/directDist;
          let bias = 0;
          for (const group of [st.moonSpirits, st.crystalTraps]) {
            for (const hazard of group) {
              if (hazard.state && hazard.state !== 'patrol') continue;
              const hx = hazard.x - p.x, hy = hazard.y - p.y;
              const side = hx*nx + hy*ny, range = Math.hypot(hx, hy);
              if (Math.abs(side) < 45 || range > 360 || hx*ny - hy*nx < -90) continue;
              const weight = -Math.sign(side) * (1 - range/360);
              if (Math.abs(weight) > Math.abs(bias)) bias = weight;
            }
          }
          const offset = bias * 1.4 * PIXELS_PER_METER * Math.min(1, (metres - 4)/3);
          targetX += nx*offset; targetY += ny*offset;
        }
        targetX = Math.max(clearance, Math.min(WORLD_W - clearance, targetX));
        targetY = Math.max(clearance, Math.min(WORLD_H - clearance, targetY));
      }
      if (st.ambushPortal) speed *= 0.38;
      if (c.glide > 0) speed *= 1.16;

      // 兼容双生传送门抄近路逻辑
      if (cfg.enablePortals && st.portalPair && st.portalPair.cooldown <= 0 && !st.ambushPortal && !c.glide) {
        const pair = st.portalPair;
        const viaA = Math.hypot(pair.a.x - c.x, pair.a.y - c.y) + Math.hypot(p.x - pair.b.x, p.y - pair.b.y);
        const viaB = Math.hypot(pair.b.x - c.x, pair.b.y - c.y) + Math.hypot(p.x - pair.a.x, p.y - pair.a.y);
        if (viaA + 90 < directDist && viaA <= viaB) { pair.lockTarget = 'a'; targetX = pair.a.x; targetY = pair.a.y; }
        else if (viaB + 90 < directDist && viaB < viaA) { pair.lockTarget = 'b'; targetX = pair.b.x; targetY = pair.b.y; }
        else pair.lockTarget = null;
        if (pair.lockTarget) {
          const entry = pair.lockTarget === 'a' ? pair.a : pair.b;
          const exit = pair.lockTarget === 'a' ? pair.b : pair.a;
          if (Math.hypot(c.x - entry.x, c.y - entry.y) <= pair.radius + 8) {
            this.crossPortal(exit.x, exit.y);
            pair.cooldown = 4.2; pair.lockTarget = null;
            return;
          }
        }
      }

      if (!c.path) c.path = [];
      let desiredX = targetX;
      let desiredY = targetY;

      // 若能无障碍直视目标，直接直线追击（跳过 A* 零开销）
      if (this.hasLineOfSight(c.x, c.y, targetX, targetY, clearance)) {
        c.path.length = 0;
        c.pathIndex = 0;
        c.pathRecalcTimer = 0;
      } else {
        c.pathRecalcTimer = (c.pathRecalcTimer || 0) - dt;
        const goalMoved = Math.hypot(targetX - (c.goalX ?? targetX), targetY - (c.goalY ?? targetY));
        const needRecalc = c.pathRecalcTimer <= 0 || goalMoved > 1.5 * PATH_CELL || c.pathIndex >= c.path.length;
        if (needRecalc) {
          const raw = this.findPathAStar(c.x, c.y, targetX, targetY, clearance);
          c.path = this.smoothPath(c.x, c.y, raw, clearance);
          c.pathIndex = 0;
          c.goalX = targetX;
          c.goalY = targetY;
          c.pathRecalcTimer = 0.18;
        }
        // 前向视线跳点与航点切换
        while (c.pathIndex < c.path.length - 1) {
          const wp = c.path[c.pathIndex];
          const nextWp = c.path[c.pathIndex + 1];
          if (Math.hypot(wp.x - c.x, wp.y - c.y) <= 20 || this.hasLineOfSight(c.x, c.y, nextWp.x, nextWp.y, clearance)) {
            c.pathIndex++;
          } else {
            break;
          }
        }
        if (c.pathIndex < c.path.length) {
          desiredX = c.path[c.pathIndex].x;
          desiredY = c.path[c.pathIndex].y;
        }
      }

      const dx = desiredX - c.x;
      const dy = desiredY - c.y;
      const dist = Math.hypot(dx, dy) || 1;
      const targetDirX = dx / dist;
      const targetDirY = dy / dist;

      // 方向向量指数平滑，保证 3D 浮空模型转弯自然不抽搐
      const curDirX = Number.isFinite(c.dirX) ? c.dirX : targetDirX;
      const curDirY = Number.isFinite(c.dirY) ? c.dirY : targetDirY;
      const turnAlpha = 1 - Math.exp(-(vulnerable ? 18 : 12) * dt);
      const turn = Math.atan2(curDirX*targetDirY - curDirY*targetDirX, curDirX*targetDirX + curDirY*targetDirY);
      const heading = Math.atan2(curDirY, curDirX) + turn * turnAlpha;
      let sdx = Math.cos(heading), sdy = Math.sin(heading);

      // 防卡死保险：非眩晕/非蓄力状态下连续 0.35s 位移 < 6px 则清缓存强制重算并切向脱困
      if (!st.ambushPortal) {
        if (c.lastCheckX === undefined) {
          c.lastCheckX = c.x;
          c.lastCheckY = c.y;
          c.stuckTimer = 0;
        }
        c.stuckTimer = (c.stuckTimer || 0) + dt;
        if (c.stuckTimer >= 0.35) {
          const moved = Math.hypot(c.x - c.lastCheckX, c.y - c.lastCheckY);
          c.lastCheckX = c.x;
          c.lastCheckY = c.y;
          c.stuckTimer = 0;
          if (moved < 6) {
            c.path = [];
            c.pathIndex = 0;
            c.pathRecalcTimer = 0;
            let nearest = null;
            let minDist = Infinity;
            for (const obs of this.obstacles) {
              const od = Math.hypot(c.x - obs.x, c.y - obs.y);
              if (od < minDist) { minDist = od; nearest = obs; }
            }
            if (nearest && minDist > 0.001) {
              const tx = -(c.y - nearest.y) / minDist;
              const ty = (c.x - nearest.x) / minDist;
              sdx = tx; sdy = ty;
              c.x += tx * 8; c.y += ty * 8;
            }
          }
        }
      } else {
        c.stuckTimer = 0;
        c.lastCheckX = c.x;
        c.lastCheckY = c.y;
      }

      c.dirX = sdx;
      c.dirY = sdy;
      c.vx = sdx * speed;
      c.vy = sdy * speed;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      this.resolveArenaAndObstacles(c);
    }

    prepareNextInterference(isFirst = false) {
      const st = this.state;
      if (st.debuffBag.length === 0) {
        const pool = ['electro', 'crystal', 'bloom'];
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [pool[i], pool[j]] = [pool[j], pool[i]];
        }
        st.debuffBag = pool;
      }
      st.nextInterferenceType = st.debuffBag.pop();
      const baseInterval = isFirst ? st.cfg.firstInterferenceDelay : st.cfg.interferenceInterval;
      st.interferenceInterval = st.lunarBlessing ? baseInterval * 0.84 : baseInterval;
      st.interferenceTimer = 0;
      st.interferenceWarned = false;
    }

    updateGravitationalInterference(dt) {
      const st = this.state;
      if (!st.nextInterferenceType) this.prepareNextInterference(false);
      st.interferenceTimer += dt;
      const remain = Math.max(0, st.interferenceInterval - st.interferenceTimer);
      if (remain <= 1.6 && remain > 0) {
        st.columbina.channeling = true;
        if (!st.interferenceWarned) {
          st.interferenceWarned = true;
          this.sound.playSFX('warning');
          this.showWarning('🌙 哥伦比娅正在凝聚「引力干涉」……', 1.5);
          this.pushBubble('columbina', this.pickLine(DIALOGUE_POOLS.columbinaInterference), 2.6);
        }
      }
      if (st.interferenceTimer >= st.interferenceInterval) {
        const type = st.nextInterferenceType;
        st.columbina.channeling = Boolean(st.ambushPortal);
        this.applyDebuff(type);
        this.prepareNextInterference(false);
      }
    }

    applyDebuff(type) {
      const st = this.state;
      const meta = DEBUFF_META[type];
      if (!meta) return;
      st.activeDebuff = { type, meta, emitted: 0, duration: meta.duration, remaining: meta.duration };
      st.screenShake = Math.max(st.screenShake, 0.5);
      st.interferenceWaves.push({ x: st.columbina.x, y: st.columbina.y, r: 24, maxR: 1180, speed: 960, color: meta.waveColor });
      this.spawnBurst(st.columbina.x, st.columbina.y, meta.waveColor, 9, 115);
      this.sound.playSFX(meta.sfx);

      if (type === 'crystal') this.spawnCrystalTraps();

      const b = this.dom.debuffBanner;
      b.classList.remove('hidden', 'theme-electro', 'theme-crystal', 'theme-bloom');
      b.classList.add(meta.themeClass);
      this.dom.debuffIcon.textContent = meta.icon;
      this.dom.debuffTitle.textContent = meta.title;
      this.dom.debuffDesc.textContent = st.perspective==='columbina' ?
        {electro:'15m 月雷命中后减缓桑多涅的脚步',bloom:'13m 月露之印缠绕桑多涅',crystal:'三座半径 7m 的月笼封住去路'}[type] : meta.desc;
      this.dom.debuffRemain.textContent = `${meta.duration.toFixed(1)}s`;
      this.dom.debuffBar.style.width = '100%';
      this.dom.debuffBar.style.background = meta.barGradient;
      this.refreshHudRects();

      if (!st.pickups.some((it) => it.kind === 'cleanse')) this.spawnPickup('cleanse');
    }

    spawnCrystalTraps() {
      const st = this.state, p = st.player;
      // 先安放整组，再绕中心错开三座月笼。场边只移动组心，不裁切三角形。
      const spread = 5 * PIXELS_PER_METER;
      const margin = CRYSTAL_TRAP_RADIUS + spread + 24;
      const safe = CRYSTAL_TRAP_RADIUS + spread + 60;
      const clampCenter = (v, size) => Math.max(margin, Math.min(size - margin, v));
      const direction = st.perspective==='columbina' ? this.escapeHeading() : Math.random() * Math.PI * 2;
      const distance = safe + Math.random() * 2 * PIXELS_PER_METER;
      let cx, cy;
      for (let i = 0; i < 12; i++) {
        const a = direction + i * Math.PI / 6;
        cx = clampCenter(p.x + Math.cos(a) * distance, WORLD_W);
        cy = clampCenter(p.y + Math.sin(a) * distance, WORLD_H);
        if (Math.hypot(cx - p.x, cy - p.y) >= safe) break;
      }
      // 在狭窄的边角沿场地长轴选取保底位置，保证生成时不直接命中玩家。
      if (Math.hypot(cx - p.x, cy - p.y) < safe) {
        cx = clampCenter(p.x + (p.x < WORLD_W / 2 ? safe : -safe), WORLD_W);
        cy = clampCenter(p.y, WORLD_H);
      }

      const rotation = Math.random() * Math.PI * 2;
      st.crystalTraps = Array.from({ length: CRYSTAL_TRAP_COUNT }, (_, i) => {
        const angle = rotation + i * Math.PI * 2 / CRYSTAL_TRAP_COUNT + (Math.random() - 0.5) * 0.28;
        const offset = spread * (0.8 + Math.random() * 0.2);
        return {
          x: cx + offset * Math.cos(angle), y: cy + offset * Math.sin(angle),
          radius: CRYSTAL_TRAP_RADIUS, age: 0, remaining: CRYSTAL_TRAP_DURATION, phase: angle
        };
      });
      for (const trap of st.crystalTraps) this.spawnBurst(trap.x, trap.y, '#fde047', 12, 110);
    }

    updateCrystalTraps(dt) {
      const st = this.state, p = st.player;
      for (let i = st.crystalTraps.length - 1; i >= 0; i--) {
        const trap = st.crystalTraps[i];
        trap.age += dt;
        trap.remaining -= dt;
        if (trap.remaining <= 0) { st.crystalTraps.splice(i, 1); continue; }
        if (Math.hypot(p.x - trap.x, p.y - trap.y) <= trap.radius) {
          if (p.crystalSlowTimer <= 0) {
            this.sound.playSFX('trap_slow');
            st.floatingTexts.push({ x: p.x, y: p.y - 32, text: '💎 触发月笼谐奏！减速 30%', color: '#fef3c7', size: 13, life: 1.0, maxLife: 1.0 });
          }
          p.crystalSlowTimer = CRYSTAL_SLOW_DURATION;
        }
      }
    }

    updateActiveDebuff(dt) {
      const st = this.state;
      const debuff = st.activeDebuff;
      const p = st.player;
      // 前一朵花还在淡出时，下一枚月露已经离手。锁定点和发射点均不再跟随角色。
      if (st.lastBloom && (st.lastBloom.age += dt) >= st.lastBloom.meta.delay + 0.55) st.lastBloom = null;
      if (st.lunarZone) st.lunarZone.age += dt;
      if (debuff) debuff.remaining -= dt;
      if (debuff?.meta.interval) {
        const { meta, emitted } = debuff;
        const overdue = debuff.duration - debuff.remaining - (emitted + 1) * meta.interval;
        if (emitted < meta.count && overdue >= -1e-8) {
          if (st.lunarZone?.struck && meta.type === 'bloom') st.lastBloom = st.lunarZone;
          st.lunarZone = { x: p.x, y: p.y, fromX: st.columbina.x, fromY: st.columbina.y,
            meta, age: Math.max(0, overdue), struck: false };
          debuff.emitted++;
        }
      }
      const zone = st.lunarZone;
      if (zone) {
        const { meta, x, y } = zone;
        if (!zone.struck && zone.age >= meta.delay - 1e-8) {
          zone.struck = true;
          const bolt = meta.type === 'electro';
          this.spawnBurst(x, y, bolt ? '#fef3c7' : '#ccfbf1', 9, 120);
          if (!p.dashActive && p.dashIframes <= 0 && Math.hypot(p.x - x, p.y - y) <= meta.radius) {
            if (bolt) {
              p.paralysis = 2.2;
              st.screenShake = Math.max(st.screenShake, 0.32);
            } else {
              p.entangle = 1.2;
              const cap = p.dashMaxCooldown * (p.benchTimer > 0 ? BENCH_DASH_CD_MULT : 1);
              p.dashCooldown = Math.min(cap, p.dashCooldown + 0.6);
              this.spawnBurst(p.x, p.y, '#ecfdf5', 10, 115);
            }
            st.floatingTexts.push({ x: p.x, y: p.y - 32, size: 13, life: 1, maxLife: 1,
              color: bolt ? '#fef3c7' : '#a7f3d0',
              text: bolt ? '⚡ 月雷麻痹！减速 28%' : '🌸 草露缠绕！冲刺冷却 +0.6s' });
          }
        }
        if (zone.age >= meta.delay + 0.55) st.lunarZone = null;
      }
      if (!debuff) return;
      if (debuff.remaining <= 1e-8) {
        st.activeDebuff = null;
        this.dom.debuffBanner.classList.add('hidden');
      } else {
        this.dom.debuffRemain.textContent = `${st.activeDebuff.remaining.toFixed(1)}s`;
        this.dom.debuffBar.style.width = `${Math.max(0, (st.activeDebuff.remaining / st.activeDebuff.duration) * 100)}%`;
      }
    }

    spawnMoonSpirit(kind) {
      const st = this.state;
      const p = st.player;
      const c = st.columbina;
      const isLuonnotar = kind === 'luonnotar';
      const detectRadius = (isLuonnotar ? 3.6 : 3.0) * PIXELS_PER_METER;
      const patrolRadius = detectRadius * 0.66;
      const margin = detectRadius + 36;
      const obsClearance = patrolRadius + 34;
      const minPlayerDist = detectRadius + 82;
      const baseAng = Math.atan2(c.y - p.y, c.x - p.x);

      const clampAnchor = (x, y) => ({
        x: Math.max(margin, Math.min(WORLD_W - margin, x)),
        y: Math.max(margin, Math.min(WORLD_H - margin, y))
      });

      let anchorPos = st.perspective==='columbina' ? this.portalExit(this.escapeHeading(),detectRadius+140,1) : null;
      for (let attempt = 0; st.perspective!=='columbina' && attempt < 20; attempt++) {
        const isMidrange = attempt < 12;
        const dist = (isMidrange ? (detectRadius + 125 + Math.random() * 115) : (detectRadius + 135 + Math.random() * 135));
        const ang = isMidrange ? (baseAng + (Math.random() - 0.5) * 2.1) : (Math.random() * Math.PI * 2);
        const clamped = clampAnchor(p.x + Math.cos(ang) * dist, p.y + Math.sin(ang) * dist);
        const nudged = this.nudgeOutOfObstacles(clamped.x, clamped.y, obsClearance);
        const cand = clampAnchor(nudged.x, nudged.y);
        const farFromPlayer = Math.hypot(cand.x - p.x, cand.y - p.y) >= minPlayerDist;
        const farFromOthers = st.moonSpirits.every((s) => Math.hypot((s.anchorX ?? s.x) - cand.x, (s.anchorY ?? s.y) - cand.y) >= 120);
        if (farFromPlayer && farFromOthers) {
          anchorPos = cand;
          break;
        }
        if (!anchorPos && farFromPlayer) anchorPos = cand;
      }

      if (!anchorPos) {
        const fallback = clampAnchor(p.x + Math.cos(baseAng) * (detectRadius + 120), p.y + Math.sin(baseAng) * (detectRadius + 120));
        anchorPos = clampAnchor(this.nudgeOutOfObstacles(fallback.x, fallback.y, obsClearance).x, this.nudgeOutOfObstacles(fallback.x, fallback.y, obsClearance).y);
      }

      // 绝对兜底：保证领地圆心严格位于桑多涅感应圈外，绝不出生即贴脸追击
      const dAnchorP = Math.hypot(anchorPos.x - p.x, anchorPos.y - p.y);
      if (dAnchorP < detectRadius + 75) {
        let pushAng = dAnchorP > 1 ? Math.atan2(anchorPos.y - p.y, anchorPos.x - p.x) : Math.atan2(WORLD_H * 0.5 - p.y, WORLD_W * 0.5 - p.x);
        const cand1 = clampAnchor(p.x + Math.cos(pushAng) * (detectRadius + 95), p.y + Math.sin(pushAng) * (detectRadius + 95));
        if (Math.hypot(cand1.x - p.x, cand1.y - p.y) < detectRadius + 75) {
          pushAng = Math.atan2(WORLD_H * 0.5 - p.y, WORLD_W * 0.5 - p.x);
          anchorPos = clampAnchor(p.x + Math.cos(pushAng) * (detectRadius + 115), p.y + Math.sin(pushAng) * (detectRadius + 115));
        } else {
          anchorPos = cand1;
        }
        const nudgedFinal = this.nudgeOutOfObstacles(anchorPos.x, anchorPos.y, obsClearance);
        anchorPos = clampAnchor(nudgedFinal.x, nudgedFinal.y);
      }

      const orbitDir = Math.random() < 0.5 ? 1 : -1;
      const patrolAngle = Math.random() * Math.PI * 2;
      const patrolSpeed = (isLuonnotar ? 1.65 : 1.90) + Math.random() * 0.32;
      const startX = anchorPos.x + Math.cos(patrolAngle) * patrolRadius;
      const startY = anchorPos.y + Math.sin(patrolAngle) * patrolRadius;
      const initSpd = patrolRadius * patrolSpeed;

      const sp = {
        _id: this.nextSpiritId++,
        kind: isLuonnotar ? 'luonnotar' : 'kuuhenki',
        x: startX,
        y: startY,
        vx: -Math.sin(patrolAngle) * orbitDir * initSpd,
        vy: Math.cos(patrolAngle) * orbitDir * initSpd,
        radius: isLuonnotar ? 20 : 16,
        detectRadius,
        moveSpeed: isLuonnotar ? 202 : 182,
        slowFactor: isLuonnotar ? 0.70 : 0.78,
        slowDuration: isLuonnotar ? 3.0 : 2.5,
        anchorX: anchorPos.x,
        anchorY: anchorPos.y,
        patrolRadius,
        patrolAngle,
        patrolSpeed,
        orbitDir,
        spawnGrace: 0.65,
        state: 'patrol',
        idleTimer: 0,
        chaseTimer: 0,
        chaseLimit: SPIRIT_CHASE_SECONDS,
        stateTimer: 0,
        vanishProgress: 0,
        bubbleTimer: 0,
        bounceVx: 0,
        bounceVy: 0,
        phase: Math.random() * Math.PI * 2
      };
      savePosition(sp);
      st.moonSpirits.push(sp);
      // 仅用地面领地扩散波纹与星尘表达召唤，月灵自身绝不说话
      st.interferenceWaves.push({ x: anchorPos.x, y: anchorPos.y, r: 10, maxR: detectRadius, speed: 195, color: isLuonnotar ? '#fef08a' : '#7dd3fc' });
      this.spawnBurst(sp.x, sp.y, '#bae6fd', 10, 95);
    }

    knockSpiritIntoWobble(sp, fromX, fromY) {
      if (!sp || sp.state === 'wobble' || sp.state === 'vanish') return;
      const dx = sp.x - fromX;
      const dy = sp.y - fromY;
      // 沿行进方向的法线错身，选月灵所在的一侧，避免横穿玩家。
      const p = this.state.player;
      const moving = Math.hypot(p.vx, p.vy) > 4;
      const fx = moving ? p.vx : (p.facingX || 0);
      const fy = moving ? p.vy : (p.facingY || 0);
      const len = Math.hypot(fx, fy);
      const sideX = len ? -fy / len : 1;
      const sideY = len ? fx / len : 0;
      const speed = dx * sideX + dy * sideY < 0 ? -60 : 60;
      sp.state = 'wobble';
      sp.repelled = true;
      sp.stateTimer = 2.6;
      sp.bubbleTimer = 0.08;
      sp.vx = 0;
      sp.vy = 0;
      sp.bounceVx = sideX * speed;
      sp.bounceVy = sideY * speed;
      this.spawnBurst(sp.x, sp.y, '#e0f2fe', 3, 22);
    }

    enterSpiritVanish(sp) {
      if (!sp || sp.state === 'vanish') return;
      sp.state = 'vanish';
      sp.vanishProgress = 0;
      sp.stateTimer = 0.95;
      sp.vx = 0;
      sp.vy = 0;
      sp.bounceVx = 0;
      sp.bounceVy = 0;
      this.spawnBurst(sp.x, sp.y, '#e0f2fe', 9, 68);
    }

    updateMoonSpirits(dt) {
      const st = this.state;
      const p = st.player;
      const c = st.columbina;
      if (!st.moonSpirits) st.moonSpirits = [];
      if (st.spiritRemarkCooldown > 0) st.spiritRemarkCooldown = Math.max(0, st.spiritRemarkCooldown - dt);

      // 按难度分级召唤（简单 0、普通上限 2 普通月灵、三月重临上限 3 且最多 1 只努昂诺塔）
      const rule = SPIRIT_SUMMON_RULES[st.difficulty] || SPIRIT_SUMMON_RULES.easy;
      if (st.perspective!=='columbina' && rule.maxCount > 0) {
        if (c.stunTimer <= 0) {
          st.spiritSummonTimer = (st.spiritSummonTimer ?? rule.firstDelay) - dt;
        }
        const activeCount = st.moonSpirits.filter((s) => s.state !== 'vanish').length;
        if (st.spiritSummonTimer <= 0) {
          if (activeCount < rule.maxCount) {
            st.spiritSummonCount = (st.spiritSummonCount || 0) + 1;
            const hasLuonnotar = st.moonSpirits.some((s) => s.kind === 'luonnotar');
            const pickLuonnotar = rule.allowLuonnotar && !hasLuonnotar && (st.spiritSummonCount % 3 === 0 || Math.random() < 0.35);
            this.spawnMoonSpirit(pickLuonnotar ? 'luonnotar' : 'kuuhenki');
            st.spiritSummonTimer = rule.interval;
          } else {
            st.spiritSummonTimer = 2.0;
          }
        }
      }

      for (let i = st.moonSpirits.length - 1; i >= 0; i--) {
        const sp = st.moonSpirits[i];
        const isLuon = sp.kind === 'luonnotar';
        // 兜底补齐缺失字段，杜绝坐标或计时器出现 NaN
        if (!Number.isFinite(sp.moveSpeed) || sp.moveSpeed <= 0) sp.moveSpeed = isLuon ? 202 : 182;
        if (!Number.isFinite(sp.slowFactor) || sp.slowFactor <= 0) sp.slowFactor = isLuon ? 0.70 : 0.78;
        if (!Number.isFinite(sp.slowDuration) || sp.slowDuration <= 0) sp.slowDuration = isLuon ? 3.0 : 2.5;
        if (!Number.isFinite(sp.idleTimer)) sp.idleTimer = 0;
        if (!Number.isFinite(sp.chaseTimer)) sp.chaseTimer = 0;

        if (!Number.isFinite(sp.patrolAngle)) sp.patrolAngle = 0;
        if (!Number.isFinite(sp.patrolSpeed)) sp.patrolSpeed = isLuon ? 1.65 : 1.90;
        if (!Number.isFinite(sp.patrolRadius)) sp.patrolRadius = (sp.detectRadius || (isLuon ? 108 : 90)) * 0.66;

        if (sp.state === 'patrol') {
          if (sp.spawnGrace > 0) sp.spawnGrace = Math.max(0, sp.spawnGrace - dt);
          const dir = sp.orbitDir || 1;
          sp.patrolAngle += dt * sp.patrolSpeed * dir;
          const targetX = sp.anchorX + Math.cos(sp.patrolAngle) * sp.patrolRadius;
          const targetY = sp.anchorY + Math.sin(sp.patrolAngle) * sp.patrolRadius;
          const prevX = sp.x;
          const prevY = sp.y;
          const follow = 1 - Math.exp(-14 * dt);
          sp.x += (targetX - sp.x) * follow;
          sp.y += (targetY - sp.y) * follow;
          this.resolveArenaAndObstacles(sp);
          sp.vx = (sp.x - prevX) / Math.max(0.001, dt);
          sp.vy = (sp.y - prevY) / Math.max(0.001, dt);

          sp.idleTimer += dt;
          // 只有等待保护期结束且桑多涅踏入地面标定的固定感应圈（anchorX, anchorY）内，才打破绕圈开始追击
          const distToZone = Math.hypot(p.x - sp.anchorX, p.y - sp.anchorY);
          if ((sp.spawnGrace || 0) <= 0 && distToZone <= sp.detectRadius) {
            sp.state = 'chase';
            sp.chaseTimer = 0;
            sp.chaseLimit = SPIRIT_CHASE_SECONDS;
            // 碰圈后给予桑多涅 0.3 秒月灵减速免疫，但月灵照常持续追击
            p.spiritImmuneTimer = Math.max(p.spiritImmuneTimer || 0, 0.3);
            st.interferenceWaves.push({ x: sp.x, y: sp.y, r: 8, maxR: sp.detectRadius * 0.75, speed: 210, color: '#f9a8d4' });
          } else if (sp.idleTimer >= 15.0) {
            this.enterSpiritVanish(sp);
          }
        } else if (sp.state === 'chase') {
          sp.chaseTimer += dt;
          const dx = p.x - sp.x;
          const dy = p.y - sp.y;
          const pDist = Math.hypot(dx, dy) || 1;
          let dirX = dx / pDist;
          let dirY = dy / pDist;
          // 轻量绕柱切向避障
          for (const obs of this.obstacles) {
            const ox = obs.x - sp.x;
            const oy = obs.y - sp.y;
            const oDist = Math.hypot(ox, oy);
            const avoid = obs.r + sp.radius + 26;
            if (oDist < avoid && oDist > 0.01) {
              const dot = (ox / oDist) * dirX + (oy / oDist) * dirY;
              if (dot > 0.15) {
                const t1x = -oy / oDist, t1y = ox / oDist;
                const t2x = oy / oDist, t2y = -ox / oDist;
                const pick = (t1x * dirX + t1y * dirY) >= (t2x * dirX + t2y * dirY);
                const w = ((avoid - oDist) / avoid) * 1.4;
                dirX += (pick ? t1x : t2x) * w;
                dirY += (pick ? t1y : t2y) * w;
              }
            }
          }
          const norm = Math.hypot(dirX, dirY) || 1;
          const turnAlpha = 1 - Math.exp(-8.5 * dt);
          const curLen = Math.hypot(sp.vx, sp.vy);
          const curX = curLen > 1 ? sp.vx / curLen : dirX / norm;
          const curY = curLen > 1 ? sp.vy / curLen : dirY / norm;
          let sdx = curX + (dirX / norm - curX) * turnAlpha;
          let sdy = curY + (dirY / norm - curY) * turnAlpha;
          const sLen = Math.hypot(sdx, sdy) || 1;
          sdx /= sLen; sdy /= sLen;
          sp.vx = sdx * sp.moveSpeed;
          sp.vy = sdy * sp.moveSpeed;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          this.resolveArenaAndObstacles(sp);

          let rawDist = Math.hypot(sp.x - p.x, sp.y - p.y);
          // 免疫期内防止月灵完全钻进桑多涅躯干中心导致距离归零
          if ((p.spiritImmuneTimer || 0) > 0) {
            const minSep = p.radius + sp.radius * 0.55;
            if (rawDist < minSep) {
              const sepAng = rawDist > 0.5
                ? Math.atan2(sp.y - p.y, sp.x - p.x)
                : Math.atan2(-(p.facingY || 0), -(p.facingX || 1));
              sp.x = p.x + Math.cos(sepAng) * minSep;
              sp.y = p.y + Math.sin(sepAng) * minSep;
              this.resolveArenaAndObstacles(sp);
              rawDist = Math.hypot(sp.x - p.x, sp.y - p.y);
            }
          }

          // 接触判定（只减速不扣血；冲刺无敌帧直接穿过；骑乘时侧向避让；免疫期内照常追击）
          const hitDist = p.radius + sp.radius + 2;
          if (rawDist <= hitDist && !p.dashActive) {
            if (p.benchTimer > 0) {
              this.knockSpiritIntoWobble(sp, p.x, p.y);
            } else if ((p.spiritImmuneTimer || 0) <= 0) {
              // 独立减速不覆盖其他减益，刷新计时并取最大减速比
              p.spiritSlowTimer = Math.max(p.spiritSlowTimer || 0, sp.slowDuration);
              p.spiritSlowFactor = Math.min(p.spiritSlowFactor || 1.0, sp.slowFactor);
              this.sound.playSFX('trap_slow');
              let awayX, awayY;
              if (rawDist > 0.5) {
                awayX = (sp.x - p.x) / rawDist;
                awayY = (sp.y - p.y) / rawDist;
              } else {
                const fbAng = Math.atan2(-(p.facingY || 0), -(p.facingX || 1));
                awayX = Math.cos(fbAng);
                awayY = Math.sin(fbAng);
              }
              sp.hitX = p.x;
              sp.hitY = p.y;
              sp.state = 'bounce';
              sp.touchDuration = 0.75;
              sp.stateTimer = sp.touchDuration;
              sp.bounceVx = awayX * 48;
              sp.bounceVy = awayY * 48;
              sp.vx = sp.vy = 0;
              if (st.spiritRemarkCooldown <= 0) {
                st.spiritRemarkCooldown = 10.0;
                this.pushBubble('player', this.pickLine(DIALOGUE_POOLS.sandroneSpiritBump), 2.4);
              }
            }
          }
          if (sp.state === 'chase' && sp.chaseTimer + 1e-9 >= sp.chaseLimit) {
            sp.state = 'wobble';
            sp.stateTimer = 2.6;
            sp.bubbleTimer = 0.1;
            sp.vx = 0;
            sp.vy = 0;
            sp.bounceVx = 0;
            sp.bounceVy = 0;
          }
        } else if (sp.state === 'wobble') {
          sp.stateTimer -= dt;
          if (Math.hypot(sp.bounceVx || 0, sp.bounceVy || 0) > 4) {
            sp.x += sp.bounceVx * dt;
            sp.y += sp.bounceVy * dt;
            const decay = Math.exp(-6.5 * dt);
            sp.bounceVx *= decay;
            sp.bounceVy *= decay;
            this.resolveArenaAndObstacles(sp);
          }
          sp.bubbleTimer = (sp.bubbleTimer || 0) - dt;
          if (sp.bubbleTimer <= 0) {
            sp.bubbleTimer = 0.22;
            st.particles.push({
              x: sp.x + (Math.random() - 0.5) * 26,
              y: sp.y + (Math.random() - 0.5) * 18,
              vx: (Math.random() - 0.5) * 18,
              vy: -32 - Math.random() * 24,
              size: 2.2 + Math.random() * 1.8,
              color: '#f0f9ff',
              life: 0.65,
              maxLife: 0.65
            });
          }
          if (sp.stateTimer <= 1e-9) {
            this.enterSpiritVanish(sp);
          }
        } else if (sp.state === 'bounce') {
          sp.stateTimer -= dt;
          sp.x += (sp.bounceVx || 0) * dt;
          sp.y += (sp.bounceVy || 0) * dt;
          const decay = Math.exp(-7.5 * dt);
          sp.bounceVx = (sp.bounceVx || 0) * decay;
          sp.bounceVy = (sp.bounceVy || 0) * decay;
          this.resolveArenaAndObstacles(sp);
          if (sp.stateTimer <= 1e-9) {
            this.enterSpiritVanish(sp);
          }
        } else if (sp.state === 'vanish') {
          sp.stateTimer -= dt;
          sp.vanishProgress = Math.max(0, Math.min(1, 1 - sp.stateTimer / 0.95));
          if (sp.stateTimer <= 0) {
            st.moonSpirits.splice(i, 1);
          }
        }
      }
    }

    updatePickups(dt) {
      const st = this.state, p = st.player;
      st.pickupSpawnTimer -= dt;
      if (st.pickupSpawnTimer <= 0) {
        st.pickupSpawnTimer = 4.2;
        if (st.pickups.filter((i) => i.kind === 'gear').length < 3) this.spawnPickup('gear');
      }
      // 独立刷新奖励道具「发条浮环（凳子.pmx）」，不占普通齿轮 3 个上限名额
      if (p.benchTimer <= 0 && !st.pickups.some((i) => i.kind === 'bench')) {
        st.benchSpawnTimer = (st.benchSpawnTimer ?? BENCH_SPAWN_INTERVAL) - dt;
        if (st.benchSpawnTimer <= 0 || (st.benchGearCounter || 0) >= BENCH_SPAWN_GEARS) {
          this.spawnPickup('bench');
          st.benchSpawnTimer = BENCH_SPAWN_INTERVAL;
          st.benchGearCounter = 0;
          this.showWarning('✨ 场上出现了一个「飞天小板凳」…？', 2.4);
        }
      }
      for (let i = st.pickups.length - 1; i >= 0; i--) {
        const item = st.pickups[i];
        const dx = p.x - item.x;
        const dy = p.y - item.y;
        let dist = Math.hypot(dx, dy);

        // 以脚底光环中心为圆心、外扩 3m 作为磁铁吸附范围
        if (dist <= MAGNET_PICKUP_RADIUS) {
          item.magnetized = true;
        }
        if (item.magnetized) {
          item.magnetSpeed = Math.min(960, (item.magnetSpeed || 260) + 1900 * dt);
          const step = Math.min(dist, item.magnetSpeed * dt);
          if (dist > 0.001) {
            item.x += (dx / dist) * step;
            item.y += (dy / dist) * step;
            dist -= step;
          }
        }

        if (dist <= MAGNET_COLLECT_RADIUS) {
          st.pickups.splice(i, 1);
          if (item.kind === 'cleanse') {
            this.sound.playSFX('cleanse'); st.score += 200;
            this.spawnBurst(item.x, item.y, '#7be0ff', 18, 150);
            st.lunarZone = st.lastBloom = null; p.paralysis = p.entangle = 0;
            st.activeDebuff = null; p.crystalSlowTimer = 0; p.spiritSlowTimer = 0; p.spiritSlowFactor = 1.0; st.crystalTraps = [];
            this.dom.debuffBanner.classList.add('hidden');
            st.floatingTexts.push({ x: p.x, y: p.y - 30, text: '🔔 净化完成! +200', color: '#7be0ff', size: 14, life: 1.1, maxLife: 1.1 });
          } else if (item.kind === 'bench') {
            this.sound.playSFX('vortex_boost');
            st.score += 180;
            st.afterimages.length = 0;
            p.benchTimer = BENCH_DURATION;
            p.benchMaxDuration = BENCH_DURATION;
            p.dashCooldown = Math.min(p.dashCooldown, p.dashMaxCooldown * BENCH_DASH_CD_MULT);
            this.spawnBurst(item.x, item.y, '#fde047', 16, 170);
            this.spawnBurst(item.x, item.y, '#7dd3fc', 16, 160);
            st.floatingTexts.push({
              x: p.x, y: p.y - 34,
              text: '✦ 茶会用战术突击悬浮机关! 移速+35% 冲刺CD减半 (8.0s)',
              color: '#fde047', size: 14, life: 1.45, maxLife: 1.45
            });
            this.pushBubble('player', this.pickLine(DIALOGUE_POOLS.sandroneBench), 3.0);
          } else {
            this.sound.playSFX('pickup'); st.score += 120;
            p.dashCooldown = Math.max(0, p.dashCooldown - 1.2);
            p.speedBoostTimer = 1.25;
            if (p.gearCharges < 3) p.gearCharges += 1;
            if (p.benchTimer <= 0) st.benchGearCounter = (st.benchGearCounter || 0) + 1;
            this.spawnBurst(item.x, item.y, '#ffe39f', 14, 130);
            st.floatingTexts.push({
              x: p.x, y: p.y - 28,
              text: p.gearCharges >= 3 ? '⚙ 极星辉域就绪 [E]! +120' : `⚙ 充能 (${p.gearCharges}/3) +120`,
              color: p.gearCharges >= 3 ? '#7dd3fc' : '#ffe39f', size: 14, life: 1.0, maxLife: 1.0
            });
          }
        }
      }
    }

    spawnPickup(kind) {
      const margin = 110;
      let pos = { x: WORLD_W * 0.5, y: WORLD_H * 0.5 };
      for (let i = 0; i < 16; i++) {
        const cand = this.nudgeOutOfObstacles(margin + Math.random() * (WORLD_W - margin * 2), margin + Math.random() * (WORLD_H - margin * 2), 36);
        if (Math.hypot(cand.x - this.state.player.x, cand.y - this.state.player.y) > 150) { pos = cand; break; }
      }
      this.state.pickups.push({ kind, x: pos.x, y: pos.y, phase: Math.random() * Math.PI * 2 });
    }

    checkPursuitCollision() {
      const st = this.state, p = st.player, c = st.columbina;
      const dist = Math.hypot(p.x - c.x, p.y - c.y);
      const hitDist = p.radius + c.radius - 4;
      if (dist <= hitDist) {
        if (p.invulnTimer > 0 || c.stunTimer > 0) return;
        p.hp -= 1; this.renderHpHUD(); this.sound.playSFX('hit');
        st.screenShake = 0.85; this.spawnBurst(p.x, p.y, '#fb7185', 26, 210);
        if (p.hp <= 0) { this.handleGameOver(); return; }
        p.invulnTimer = 1.85;
        const pa = Math.atan2(c.y - p.y, c.x - p.x);
        c.x += Math.cos(pa) * 185; c.y += Math.sin(pa) * 185;
        this.resolveArenaAndObstacles(c);
        this.pushBubble('player', this.pickLine(DIALOGUE_POOLS.sandroneHit), 2.6);
      } else if (dist <= hitDist + 32 && st.grazeCooldown <= 0) {
        st.grazeCooldown = 1.05; st.grazeCount++; st.score += 65; this.sound.playSFX('graze');
        st.floatingTexts.push({ x: p.x, y: p.y - 26, text: '✨ 极限闪避 +65', color: '#fef08a', size: 13, life: 0.75, maxLife: 0.75 });
      }
    }

    handleGameOver() {
      this.mode = 'gameover'; this.sound.stopBGM(); this.sound.playSFX('gameover');
      const st = this.state, diffId = st.difficulty;
      if (st.perspective==='columbina') return this.finishChase();
      const prev = this.records[diffId]?.bestTime || 0;
      const isNew = st.timeElapsed > prev;
      if (isNew) { this.records[diffId] = { bestTime: st.timeElapsed }; this.saveRecords(); }
      let rank = '工坊逃逸学徒';
      if (st.timeElapsed >= 75) rank = '跨越三月的星辉宗师';
      else if (st.timeElapsed >= 40) rank = '发条走位大师';
      else if (st.timeElapsed >= 18) rank = '敏捷的奇械师';

      this.dom.debuffBanner.classList.add('hidden');
      this.dom.warningToast.classList.add('hidden');
      this.dom.btnPause.classList.add('hidden');
      this.dom.screenGameOver.classList.remove('hidden');
      this.clearHudProximity();
      this.syncMobileControlsVisibility();
      this.dom.goRank.textContent = `称号：${rank}`;
      if (this.dom.goQuote) this.dom.goQuote.textContent = this.pickLine(DIALOGUE_POOLS.gameOver);
      if (this.dom.goSticker) {
        this.dom.goSticker.src = Math.random() < 0.7 ? AVATAR_ASSETS.goCaught : AVATAR_ASSETS.goPoke;
      }
      this.dom.goDiff.textContent = st.cfg.name;
      this.dom.goTime.textContent = this.formatTime(st.timeElapsed);
      this.dom.goNewRecord.classList.toggle('hidden', !isNew);
      this.dom.goScore.textContent = String(st.score);
      this.dom.goGraze.textContent = `${st.grazeCount} 次`;
    }

    updateEffects(dt) {
      const st = this.state;
      for (let i = st.particles.length - 1; i >= 0; i--) {
        const pt = st.particles[i]; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
        if (pt.life <= 0) st.particles.splice(i, 1);
      }
      for (let i = st.afterimages.length - 1; i >= 0; i--) {
        st.afterimages[i].alpha -= dt * 3.6; // ~0.28s 流畅残影拖尾，匹配 test.html
        if (st.afterimages[i].alpha <= 0) st.afterimages.splice(i, 1);
      }
      for (let i = st.interferenceWaves.length - 1; i >= 0; i--) {
        st.interferenceWaves[i].r += st.interferenceWaves[i].speed * dt;
        if (st.interferenceWaves[i].r >= st.interferenceWaves[i].maxR) st.interferenceWaves.splice(i, 1);
      }
      for (let i = st.beams.length - 1; i >= 0; i--) {
        const beam=st.beams[i];
        beam.life-=dt;
        if (beam.aim && beam.life<=.32) {
          beam.aim=false;
          const c=st.columbina,dx=beam.toX-beam.fromX,dy=beam.toY-beam.fromY;
          const x=c.x-beam.fromX,y=c.y-beam.fromY;
          const t=Math.max(0,Math.min(1,(x*dx+y*dy)/Math.max(1,dx*dx+dy*dy)));
          if (!c.dashTimer && Math.hypot(x-t*dx,y-t*dy)<c.radius+9) {
            c.stunTimer=1.6;
            this.spawnBurst(c.x,c.y,'#9ffaff',14,155);
          }
        }
        if (st.beams[i].life <= 0) st.beams.splice(i, 1);
      }
      for (let i = st.floatingTexts.length - 1; i >= 0; i--) {
        st.floatingTexts[i].y -= 24 * dt; st.floatingTexts[i].life -= dt;
        if (st.floatingTexts[i].life <= 0) st.floatingTexts.splice(i, 1);
      }
      for (let i = st.dialogBubbles.length - 1; i >= 0; i--) {
        st.dialogBubbles[i].remaining -= dt;
        if (st.dialogBubbles[i].remaining <= 0) st.dialogBubbles.splice(i, 1);
      }
    }

    resolveArenaAndObstacles(entity) {
      const r = entity.radius, pad = 24 + r;
      if (entity.x < pad) entity.x = pad; if (entity.x > WORLD_W - pad) entity.x = WORLD_W - pad;
      if (entity.y < pad) entity.y = pad; if (entity.y > WORLD_H - pad) entity.y = WORLD_H - pad;
      for (const obs of this.obstacles) {
        const dx = entity.x - obs.x, dy = entity.y - obs.y, dist = Math.hypot(dx, dy), minD = obs.r + r;
        if (dist < minD) {
          const nx = dist > 0.001 ? dx / dist : 1, ny = dist > 0.001 ? dy / dist : 0;
          entity.x = obs.x + nx * minD; entity.y = obs.y + ny * minD;
        }
      }
    }

    nudgeOutOfObstacles(x, y, clearance) {
      let rx = x, ry = y;
      for (const obs of this.obstacles) {
        const dx = rx - obs.x, dy = ry - obs.y, dist = Math.hypot(dx, dy), minD = obs.r + clearance;
        if (dist < minD) {
          const ang = dist > 0.01 ? Math.atan2(dy, dx) : 0;
          rx = obs.x + Math.cos(ang) * minD; ry = obs.y + Math.sin(ang) * minD;
        }
      }
      return { x: Math.max(60, Math.min(WORLD_W - 60, rx)), y: Math.max(60, Math.min(WORLD_H - 60, ry)) };
    }

    spawnBurst(x, y, color, count = 14, maxSpeed = 140) {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
        const spd = 30 + Math.random() * maxSpeed;
        const life = 0.32 + Math.random() * 0.32;
        this.state.particles.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, size: 2 + Math.random() * 2.4, color, life, maxLife: life });
      }
    }

    pickLine(arr) {
      if (!arr || !arr.length) return '';
      return arr[Math.floor(Math.random() * arr.length)];
    }

    pushBubble(who, text, duration = 2.4) {
      this.state.dialogBubbles = this.state.dialogBubbles.filter((b) => b.who !== who);
      this.state.dialogBubbles.push({ who, text, remaining: duration });
    }

    showWarning(msg, duration = 1.6) {
      this.dom.warningToast.textContent = msg;
      this.dom.warningToast.classList.remove('hidden');
      this.state.warningToastTimer = duration;
    }

    renderHpHUD() {
      const p = this.state.player;
      this.dom.hudHp.innerHTML = '';
      for (let i = 0; i < p.maxHp; i++) {
        const span = document.createElement('span');
        span.className = 'hp-gear' + (i >= p.hp ? ' lost' : '');
        span.textContent = this.state.perspective==='columbina' ? '♥' : '⚙';
        this.dom.hudHp.appendChild(span);
      }
    }

    setupPerspectiveHUD(chase) {
      const d=this.dom,modal=d.screenGameOver;
      this.lastShootMode=null;
      d.hudSkillBox.querySelector('span').innerHTML=(chase ? '月曜邀约' : '极星辉域')+' <kbd>E</kbd>';
      d.hudSkillBox.title=chase ? '召唤月灵与月反应' : '收集3个齿轮后按 E 释放【极星辉域】';
      d.btnTouchSkill.setAttribute('aria-label',chase ? '月曜邀约' : '极星辉域');
      d.btnTouchDash.setAttribute('aria-label',chase ? '月步轻掠' : '发条急旋');
      d.hudScore.parentElement.firstChild.textContent=chase ? '剩余时间 ' : '得分 ';
      d.hudGraze.parentElement.firstChild.textContent=chase ? '方向 ' : '极限闪避 ';
      d.hudScore.hidden=chase;
      d.hudSkillBox.classList.remove('active-domain');
      d.btnTouchSkill.classList.remove('domain-active');
      d.btnTouchDash.classList.remove('superconduct-mode');
      if (chase) {
        d.hudDashBox.classList.remove('superconduct-mode');
        d.hudDashBar.classList.remove('superconduct-fill');
        d.hudDashTitle.innerHTML='月步轻掠 <kbd>Space</kbd>';
      }
      modal.querySelector('.title-eyebrow').textContent=chase ? 'SILVERMOON HALL' : 'CAUGHT BY THE DAMSELETTE';
      d.goSticker.alt=modal.querySelector('.modal-heading').textContent='被哥伦比娅追上了！';
      modal.querySelectorAll('.stat-label')[1].firstChild.textContent=chase ? '追逐用时 ' : '存活时间 ';
      modal.querySelectorAll('.stat-label')[2].textContent=chase ? '最快用时' : '总得分';
      modal.querySelectorAll('.stat-label')[3].textContent=chase ? '成功触碰' : '极限闪避';
      document.getElementById('whale-after').textContent=chase ? '一起玩咬咬霜鳍鲸' : '陪她玩咬咬霜鳍鲸';
    }

    finishChase() {
      const st=this.state,d=this.dom,won=st.player.hp<=0;
      const records=this.records.columbina ??= {};
      const best=records[st.difficulty]?.bestTime;
      const improved=won && (!best || st.timeElapsed<best);
      if (improved) {
        records[st.difficulty]={bestTime:st.timeElapsed};
        this.saveRecords();
      }
      for (const item of [d.debuffBanner,d.warningToast,d.btnPause]) item.classList.add('hidden');
      d.screenGameOver.classList.remove('hidden');
      this.clearHudProximity();
      this.syncMobileControlsVisibility();
      d.screenGameOver.querySelector('.modal-heading').textContent=won ? '成功留住桑多涅！' : '桑多涅溜回工坊了';
      d.goRank.textContent=won ? '银月茶会 · 如约而至' : '银月茶会 · 下次再约';
      d.goQuote.textContent=won ? '「抓到桑多涅啦。这下可以留下来陪我喝茶了吧？」' :
        '「工坊还有事。……茶点留好了，晚些再来吧。」';
      d.goSticker.src=won ? AVATAR_ASSETS.goCaught : AVATAR_ASSETS.goPoke;
      d.goSticker.alt=d.screenGameOver.querySelector('.modal-heading').textContent;
      d.goDiff.textContent=st.cfg.name;
      d.goTime.textContent=this.formatTime(st.timeElapsed);
      d.goNewRecord.classList.toggle('hidden',!improved);
      d.goScore.textContent=records[st.difficulty]?.bestTime ? this.formatTime(records[st.difficulty].bestTime) : '--:--.-';
      d.goGraze.textContent=(st.player.maxHp-st.player.hp)+' 次';
      this.updateHUD();
    }

    updateChaseHUD(setText) {
      const d=this.dom,{player:p,columbina:c,timeElapsed}=this.state;
      setText(d.hudTime,this.formatTime(Math.ceil((60-timeElapsed)*10-1e-8)/10));
      const angle=Math.atan2(p.y-c.y,p.x-c.x);
      setText(d.hudGraze,'→↘↓↙←↖↑↗'[(Math.round(angle*4/Math.PI)+8)%8]);
      const cd=t=>t>0 ? Math.ceil(t*10)/10+'s' : '就绪';
      setText(d.hudDashText,cd(c.dashCooldown));
      d.hudDashBar.style.transform='scaleX('+(1-c.dashCooldown/2.4)+')';
      setText(d.hudSkillText,cd(c.skillCooldown));
      d.hudSkillBox.classList.toggle('ready',!c.skillCooldown);
      const pips=d.hudGearPips.children;
      for (let i=0;i<pips.length;i++) pips[i].classList.toggle('filled',1-c.skillCooldown/c.skillPeriod>=(i+1)/pips.length);
      d.btnTouchDash.classList.toggle('cooling',!!c.dashCooldown);
      d.btnTouchSkill.classList.toggle('skill-ready',!c.skillCooldown);
      setText(d.touchDashIcon,'☽');
      setText(d.touchSkillIcon,'✧');
      setText(d.touchDashText,c.dashCooldown ? cd(c.dashCooldown) : '月步');
      setText(d.touchSkillText,c.skillCooldown ? cd(c.skillCooldown) : '邀约');
    }

    updateEscapeHUD(setText) {
      const st=this.state,p=st.player;
      setText(this.dom.hudTime, this.formatTime(st.timeElapsed));
      setText(this.dom.hudScore, String(st.score));
      setText(this.dom.hudGraze, String(st.grazeCount));

      const isShoot = Boolean(st.polarDomain && p.inPolarDomain);
      if (this.lastShootMode !== isShoot) {
        this.dom.hudDashBox.classList.toggle('superconduct-mode', isShoot);
        this.dom.hudDashBar.classList.toggle('superconduct-fill', isShoot);
        this.lastShootMode = isShoot;
        this.dom.hudDashTitle.innerHTML = isShoot ? '✦ 解算射击 <kbd>Space</kbd>' : '发条急旋 <kbd>Space</kbd>';
      }
      if (p.dashCooldown <= 0) {
        setText(this.dom.hudDashText, isShoot ? '可射击' : '就绪');
        this.dom.hudDashBar.style.transform = 'scaleX(1)';
      } else {
        setText(this.dom.hudDashText, `${p.dashCooldown.toFixed(1)}s`);
        this.dom.hudDashBar.style.transform = `scaleX(${Math.max(0, 1 - p.dashCooldown / p.dashMaxCooldown)})`;
      }

      const pips = this.dom.hudGearPips.children;
      if (st.polarDomain) {
        this.dom.hudSkillBox.classList.remove('ready');
        this.dom.hudSkillBox.classList.add('active-domain');
        setText(this.dom.hudSkillText, `辉域 ${st.polarDomain.remaining.toFixed(1)}s`);
        const ratio = st.polarDomain.remaining / st.polarDomain.duration;
        for (let i = 0; i < pips.length; i++) pips[i].classList.toggle('filled', ratio > i / pips.length);
      } else if (p.gearCharges >= 3) {
        this.dom.hudSkillBox.classList.add('ready');
        this.dom.hudSkillBox.classList.remove('active-domain');
        setText(this.dom.hudSkillText, '就绪! 按 E');
        for (let i = 0; i < pips.length; i++) pips[i].classList.toggle('filled', true);
      } else {
        this.dom.hudSkillBox.classList.remove('ready', 'active-domain');
        setText(this.dom.hudSkillText, `齿轮 ${p.gearCharges}/3`);
        for (let i = 0; i < pips.length; i++) pips[i].classList.toggle('filled', i < p.gearCharges);
      }

      // 同步移动端双圆形按键状态
      if (this.dom.btnTouchDash) {
        this.dom.btnTouchDash.classList.toggle('superconduct-mode', isShoot);
        this.dom.btnTouchDash.classList.toggle('cooling', p.dashCooldown > 0);
        if (this.dom.touchDashIcon) setText(this.dom.touchDashIcon, isShoot ? '✦' : '⚡');
        if (this.dom.touchDashText) {
          setText(this.dom.touchDashText, p.dashCooldown > 0
            ? `${p.dashCooldown.toFixed(1)}s`
            : (isShoot ? '解算射击' : '冲刺'));
        }
      }
      if (this.dom.btnTouchSkill) {
        const ready = !st.polarDomain && p.gearCharges >= 3;
        this.dom.btnTouchSkill.classList.toggle('skill-ready', ready);
        this.dom.btnTouchSkill.classList.toggle('domain-active', Boolean(st.polarDomain));
        if (this.dom.touchSkillIcon) setText(this.dom.touchSkillIcon, st.polarDomain ? '✦' : (ready ? 'E' : '⚙'));
        if (this.dom.touchSkillText) {
          setText(this.dom.touchSkillText, st.polarDomain
            ? `${st.polarDomain.remaining.toFixed(1)}s`
            : (ready ? '辉域' : `${p.gearCharges}/3`));
        }
      }

    }

    updateHUD() {
      const setText = (el, value) => {
        if (el.textContent !== value) el.textContent = value;
      };
      const st = this.state, p = st.player, c = st.columbina;
      const chase=st.perspective==='columbina';
      if (chase) this.updateChaseHUD(setText);
      else this.updateEscapeHUD(setText);

      setText(this.dom.hudDistance, `${(Math.hypot(p.x - c.x, p.y - c.y) / PIXELS_PER_METER).toFixed(1)} m`);
      if (c.stunTimer > 0) setText(this.dom.hudPursuerState, `❄️ 眩晕中 (${c.stunTimer.toFixed(1)}s)`);
      else if (st.ambushPortal) setText(this.dom.hudPursuerState, '正在开启月距跃迁门！');
      else setText(this.dom.hudPursuerState, '浮空追猎中');

      if (!chase && st.cfg.enableInterference) {
        const remain = Math.max(0, st.interferenceInterval - st.interferenceTimer);
        setText(this.dom.hudInterferenceTimer, `${remain.toFixed(1)}s`);
        this.dom.hudInterferenceBar.style.transform = `scaleX(${Math.min(1, st.interferenceTimer / st.interferenceInterval)})`;
        setText(this.dom.hudInterferenceLabel, remain <= 1.6 ? '⚠ 引力干涉即将爆发!' : '引力干涉蓄力中');
      }
      if (st.cfg.enablePortals) {
        if (chase) setText(this.dom.hudPortalText,c.gateCooldown ? '双生门 · '+c.gateCooldown.toFixed(1)+'s' : '双生门 · 月步就绪');
        else if (st.ambushPortal) setText(this.dom.hudPortalText, st.ambushPortal.locked ? '月之门已锁定，快变向！' : '月之门正在追踪！');
        else if (st.portalPair && st.portalPair.cooldown > 0) setText(this.dom.hudPortalText, `月距双生门：重塑中 (${st.portalPair.cooldown.toFixed(1)}s)`);
        else setText(this.dom.hudPortalText, '月距力传送门：活跃');
      }

      // 局内 HUD 官方情绪头像按需切换（状态变化时才改 src）
      const pUpset = p.invulnTimer > 0.2 || p.spiritSlowTimer > 0 || p.crystalSlowTimer > 0 || p.paralysis > 0 || p.entangle > 0 || Boolean(st.activeDebuff);
      const pIdea = p.benchTimer > 0 || Boolean(st.polarDomain) || p.gearCharges >= 3;
      const nextPlayerAvatar = pUpset ? AVATAR_ASSETS.sandroneAngry : (pIdea ? AVATAR_ASSETS.sandroneIdea : AVATAR_ASSETS.sandroneNormal);
      if (this.dom.hudPlayerAvatar && this.lastPlayerAvatar !== nextPlayerAvatar) {
        this.lastPlayerAvatar = nextPlayerAvatar;
        this.dom.hudPlayerAvatar.src = nextPlayerAvatar;
      }
      const cSing = Boolean(st.ambushPortal) || Boolean(c.channeling) || (st.cfg.enableInterference && (st.interferenceInterval - st.interferenceTimer) <= 2.2);
      const nextColAvatar = c.stunTimer > 0 ? AVATAR_ASSETS.colBonk : (cSing ? AVATAR_ASSETS.colSing : AVATAR_ASSETS.colNormal);
      if (this.dom.hudColAvatar && this.lastColAvatar !== nextColAvatar) {
        this.lastColAvatar = nextColAvatar;
        this.dom.hudColAvatar.src = nextColAvatar;
      }
    }

    formatTime(sec) {
      const total = Math.max(0, sec);
      return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(Math.floor(total % 60)).padStart(2, '0')}.${Math.floor((total * 10) % 10)}`;
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.OCGame3D = new EscapeGame3D();
  });
})();
