/**
 * 程序化音效与背景音乐合成器 (Web Audio API)
 * 融合桑多涅「枫丹发条八音盒」与哥伦比娅「空月摇篮曲」音色，零外部音频依赖
 */
(function () {
  'use strict';

  class SoundManager {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.muted = false;
      this.paused = false;
      this.bgmTimer = null;
      this.bgmStep = 0;
      this.currentMode = 'easy';
      this.isPlayingBGM = false;
    }

    init() {
      if (this.ctx) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.36;
        this.masterGain.connect(this.ctx.destination);
      } catch (e) {
        this.ctx = null;
      }
    }

    pauseAudio() {
      this.paused = true;
      if (this.ctx) this.ctx.suspend().catch(() => {});
    }

    resumeAudio() {
      this.paused = false;
      this.init();
      if (this.ctx) this.ctx.resume().catch(() => {});
    }

    unlock() {
      this.init();
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      this.init();
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.36, this.ctx.currentTime, 0.03);
      }
      return this.muted;
    }

    playTone(freq, duration, opts = {}) {
      if (this.paused || this.muted) return;
      this.unlock();
      if (!this.ctx || !this.masterGain) return;

      const now = this.ctx.currentTime + (opts.delay || 0);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = opts.type || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      if (opts.endFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), now + duration);
      }

      if (opts.vibrato) {
        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        lfo.frequency.value = opts.vibratoRate || 5.5;
        lfoGain.gain.value = opts.vibratoDepth || 6;
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        lfo.start(now);
        lfo.stop(now + duration + 0.05);
      }

      const vol = opts.volume !== undefined ? opts.volume : 0.2;
      const attack = opts.attack !== undefined ? opts.attack : 0.012;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      osc.stop(now + duration + 0.04);
    }

    playNoise(duration, opts = {}) {
      if (this.paused || this.muted) return;
      this.unlock();
      if (!this.ctx || !this.masterGain) return;

      const now = this.ctx.currentTime + (opts.delay || 0);
      const bufferSize = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = opts.filterType || 'bandpass';
      filter.frequency.setValueAtTime(opts.freq || 1200, now);
      filter.Q.value = opts.q || 1.8;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(opts.volume || 0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      noise.start(now);
      noise.stop(now + duration + 0.02);
    }

    playSFX(type) {
      if (this.paused || this.muted) return;
      this.unlock();
      if (!this.ctx) return;

      switch (type) {
        case 'whale_step':
          this.playNoise(0.055, { freq: 1500, volume: 0.13, filterType: 'bandpass' });
          this.playTone(340, 0.085, { type: 'triangle', endFreq: 100, volume: 0.21 });
          break;
        case 'whale_safe':
          this.playTone(880, 0.16, { type: 'sine', volume: 0.12 });
          this.playTone(1320, 0.27, { type: 'sine', delay: 0.08, volume: 0.09 });
          break;
        case 'whale_peek':
          this.playTone(740, 0.23, { type: 'sine', endFreq: 1800, volume: 0.075 });
          break;
        case 'whale_shuffle':
          this.playNoise(0.34, { freq: 520, volume: 0.22, filterType: 'lowpass' });
          this.playTone(145, 0.29, { type: 'triangle', endFreq: 48, volume: 0.22 });
          break;
        case 'whale_bite':
          this.playNoise(0.18, { freq: 2400, volume: 0.27, filterType: 'bandpass' });
          this.playTone(180, 0.34, { type: 'triangle', endFreq: 32, volume: 0.43 });
          this.playTone(580, 0.06, { type: 'square', endFreq: 130, volume: 0.07 });
          break;
        case 'click':
          this.playTone(760, 0.06, { type: 'triangle', endFreq: 520, volume: 0.18 });
          this.playTone(1140, 0.04, { type: 'sine', delay: 0.02, volume: 0.12 });
          break;

        case 'dash':
          // 发条急旋：金属弹簧释放与风声
          this.playNoise(0.18, { freq: 1800, volume: 0.18, filterType: 'highpass' });
          this.playTone(420, 0.16, { type: 'sawtooth', endFreq: 980, volume: 0.14 });
          this.playTone(1240, 0.09, { type: 'triangle', delay: 0.05, endFreq: 1560, volume: 0.14 });
          break;

        case 'pickup':
          // 拾取奇械齿轮
          this.playTone(880, 0.11, { type: 'triangle', volume: 0.2 });
          this.playTone(1174.66, 0.14, { type: 'sine', delay: 0.05, volume: 0.22 });
          this.playTone(1396.91, 0.18, { type: 'sine', delay: 0.1, volume: 0.18 });
          break;

        case 'cleanse':
          // 净月钟摆净化负面效果
          [587.33, 880, 1174.66, 1760].forEach((f, idx) => {
            this.playTone(f, 0.28, { type: 'sine', delay: idx * 0.045, volume: 0.17 });
          });
          break;

        case 'graze':
          // 极限擦肩
          this.playTone(1480, 0.07, { type: 'sine', endFreq: 2100, volume: 0.15 });
          break;

        case 'portal_open':
          // 月距力传送门张开预警
          this.playTone(240, 0.35, { type: 'sine', endFreq: 520, volume: 0.18, vibrato: true });
          this.playTone(480, 0.32, { type: 'triangle', delay: 0.06, endFreq: 760, volume: 0.12 });
          break;

        case 'teleport':
          // 哥伦比娅月距瞬移
          this.playNoise(0.22, { freq: 950, volume: 0.16 });
          this.playTone(920, 0.24, { type: 'sine', endFreq: 260, volume: 0.22 });
          this.playTone(1380, 0.18, { type: 'triangle', delay: 0.03, endFreq: 680, volume: 0.16 });
          break;

        case 'warning':
          // 引力干涉预警低频月钟
          this.playTone(196, 0.42, { type: 'triangle', endFreq: 174.61, volume: 0.22 });
          this.playTone(587.33, 0.35, { type: 'sine', delay: 0.08, volume: 0.16, vibrato: true });
          break;

        case 'electro':
          // 月感电（减速）：雷电噼啪与奇械麻痹
          this.playNoise(0.28, { freq: 2600, q: 3.2, volume: 0.24 });
          this.playTone(640, 0.12, { type: 'sawtooth', endFreq: 210, volume: 0.18 });
          this.playTone(920, 0.14, { type: 'square', delay: 0.08, endFreq: 310, volume: 0.14 });
          break;

        case 'crystal':
          // 月结晶（视觉屏蔽）：晶簇凝结共鸣
          [1046.5, 1244.5, 1567.98].forEach((f, i) => {
            this.playTone(f, 0.42, { type: 'triangle', delay: i * 0.05, volume: 0.18 });
          });
          this.playTone(261.63, 0.48, { type: 'sine', volume: 0.2 });
          break;

        case 'bloom':
          // 月绽放（操作颠倒）：迷幻反向琶音
          [987.77, 783.99, 622.25, 493.88].forEach((f, i) => {
            this.playTone(f, 0.22, {
              type: 'sine',
              delay: i * 0.055,
              volume: 0.2,
              vibrato: true,
              vibratoDepth: 10
            });
          });
          break;

        case 'hit':
          // 被追上扣减1格耐久
          this.playNoise(0.26, { freq: 420, volume: 0.28, filterType: 'lowpass' });
          this.playTone(190, 0.3, { type: 'sawtooth', endFreq: 75, volume: 0.26 });
          break;

        case 'domain_cast':
          // 极星辉域展开：星辉共鸣与极冰钟鸣
          [523.25, 783.99, 1046.5, 1567.98].forEach((f, i) => {
            this.playTone(f, 0.42, {
              type: i % 2 === 0 ? 'triangle' : 'sine',
              delay: i * 0.045,
              volume: 0.18
            });
          });
          this.playTone(196, 0.55, { type: 'sine', volume: 0.16, vibrato: true });
          break;

        case 'laser_shoot':
          // 解算射击：星超导射线发射
          this.playNoise(0.2, { freq: 3200, q: 2.2, volume: 0.2, filterType: 'highpass' });
          this.playTone(1680, 0.26, { type: 'sawtooth', endFreq: 420, volume: 0.16 });
          this.playTone(2120, 0.2, { type: 'sine', endFreq: 880, volume: 0.18 });
          break;

        case 'stun_hit':
          // 星超导命中眩晕冻结
          this.playTone(1320, 0.28, { type: 'triangle', volume: 0.2 });
          this.playTone(880, 0.32, { type: 'sine', delay: 0.04, volume: 0.18 });
          this.playNoise(0.18, { freq: 2400, q: 3.5, volume: 0.16 });
          break;

        case 'vortex_spawn':
          // 薇丝纳【星流涡漩】生成：翡翠风铃与微风琶音
          [587.33, 880, 1174.66, 1567.98].forEach((f, i) => {
            this.playTone(f, 0.36, {
              type: 'sine',
              delay: i * 0.045,
              volume: 0.16,
              vibrato: true,
              vibratoDepth: 6
            });
          });
          this.playNoise(0.24, { freq: 1600, q: 1.6, volume: 0.12 });
          break;

        case 'vortex_boost':
          // 薇丝纳触碰【星流涡漩】：风旋加速
          this.playTone(660, 0.24, { type: 'triangle', endFreq: 1480, volume: 0.18 });
          this.playNoise(0.18, { freq: 2200, filterType: 'highpass', volume: 0.14 });
          break;

        case 'mitya_warp':
          // 米提亚安全空间折跃
          this.playTone(320, 0.28, { type: 'sine', endFreq: 1440, volume: 0.2 });
          this.playTone(960, 0.3, { type: 'triangle', delay: 0.04, endFreq: 480, volume: 0.15 });
          this.playNoise(0.2, { freq: 1900, q: 2.0, volume: 0.12 });
          break;

        case 'cheer_pop':
          // 后台辅助角色【应援】提示音
          this.playTone(784, 0.1, { type: 'sine', volume: 0.15 });
          this.playTone(1046.5, 0.16, { type: 'triangle', delay: 0.06, volume: 0.16 });
          break;

        case 'assist_call':
          // 按下 1/2/3 呼叫后台辅助角色斜切入场
          this.playTone(587.33, 0.18, { type: 'triangle', endFreq: 1174.66, volume: 0.18 });
          this.playTone(880, 0.24, { type: 'sine', delay: 0.05, volume: 0.18 });
          break;

        case 'trap_slow':
          // 踏入月结晶陷阱：晶簇脆响与沉重减速提示
          this.playTone(392, 0.18, { type: 'triangle', endFreq: 220, volume: 0.2 });
          this.playTone(1046.5, 0.1, { type: 'sine', delay: 0.02, endFreq: 784, volume: 0.14 });
          this.playNoise(0.14, { freq: 1800, q: 3.0, volume: 0.14 });
          break;

        case 'gameover':
          // 发条停转与空月叹息
          [587.33, 523.25, 466.16, 440, 293.66].forEach((f, i) => {
            this.playTone(f, 0.45, {
              type: 'triangle',
              delay: i * 0.14,
              volume: 0.2,
              vibrato: i === 4
            });
          });
          break;
      }
    }

    startBGM(difficulty = 'easy') {
      this.stopBGM();
      this.currentMode = difficulty;
      this.isPlayingBGM = true;
      this.bgmStep = 0;

      // D小调空月八音盒旋律 & 三月重临紧凑变奏
      const lullabyMelody = [
        587.33, 0, 698.46, 880.0, 783.99, 0, 698.46, 659.25,
        587.33, 0, 523.25, 587.33, 659.25, 0, 440.0, 0,
        587.33, 0, 880.0, 1046.5, 932.33, 0, 880.0, 698.46,
        659.25, 0, 587.33, 554.37, 587.33, 0, 0, 0
      ];

      const triadMelody = [
        587.33, 698.46, 880.0, 698.46, 932.33, 880.0, 698.46, 659.25,
        587.33, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 554.37,
        587.33, 880.0, 1174.66, 880.0, 1108.73, 932.33, 880.0, 698.46,
        659.25, 554.37, 440.0, 554.37, 587.33, 0, 293.66, 0
      ];

      const bassNotes = [146.83, 174.61, 130.81, 110.0, 146.83, 233.08, 164.81, 146.83];

      const stepMs = difficulty === 'lunartriad' ? 195 : difficulty === 'normal' ? 235 : 280;

      const tick = () => {
        if (!this.isPlayingBGM) return;
        if (!this.paused && !this.muted && this.ctx && this.ctx.state === 'running') {
          const idx = this.bgmStep % 32;
          const seq = this.currentMode === 'lunartriad' ? triadMelody : lullabyMelody;
          const note = seq[idx];

          // 八音盒主音
          if (note > 0) {
            this.playTone(note, stepMs / 1000 * 1.45, {
              type: 'sine',
              volume: 0.075,
              attack: 0.008
            });
            // 哥伦比娅空灵泛音（每4拍轻柔合唱感）
            if (idx % 4 === 0) {
              this.playTone(note * 0.5, stepMs / 1000 * 2.8, {
                type: 'triangle',
                volume: 0.045,
                attack: 0.06,
                vibrato: true,
                vibratoDepth: 4
              });
            }
          }

          // 低音伴奏与发条节拍
          if (idx % 4 === 0) {
            const bass = bassNotes[Math.floor(idx / 4) % bassNotes.length];
            this.playTone(bass, stepMs / 1000 * 3.2, {
              type: this.currentMode === 'lunartriad' ? 'sawtooth' : 'triangle',
              volume: this.currentMode === 'lunartriad' ? 0.045 : 0.05,
              attack: 0.03
            });
          }

          // 三月重临：发条急促滴答声
          if (this.currentMode === 'lunartriad' && idx % 2 === 1) {
            this.playTone(1680, 0.025, { type: 'sine', volume: 0.02 });
          }

          this.bgmStep++;
        }
        this.bgmTimer = window.setTimeout(tick, stepMs);
      };

      tick();
    }

    teaEffect(event) {
      const [start,end,duration]={
        sweet:[740,1080,.11], wish:[900,2100,.23], stumble:[285,65,.24],
        rush:[440,1750,.4], finish:[1200,600,.55]
      }[event];
      this.playTone(start,duration,{type:'triangle',endFreq:end,volume:.23});
    }

    stopBGM() {
      this.isPlayingBGM = false;
      if (this.bgmTimer) {
        clearTimeout(this.bgmTimer);
        this.bgmTimer = null;
      }
    }
  }

  window.SoundEngine = new SoundManager();
})();
