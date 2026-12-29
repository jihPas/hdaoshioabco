/**
 * 《发条与银月之庭 v4.3》哈迪斯风格 3D 俯视角渲染器（银月幻境重塑版 · 双官方 PMX 建模）
 * - 桑多涅：models/sandrone/桑多涅.pmx（奔跑型程序化骨骼动画）
 * - 预留道具：models/sandrone/凳子.pmx（环形小板凳，供后续奖励时间快速移动道具使用）
 * - 哥伦比娅：models/columbina/少女.pmx（睁眼模型 · 空灵悬浮追猎型程序化骨骼动画）
 * - 坐标系：逻辑战场 2160×1296 px <=> 3D 世界 72.0×43.2（1m = 30px = 1.0 3D 单位）
 * - 若直接双击 file:// 打开导致浏览器阻止加载 PMX，会自动降级为 3D 立绘立牌并提示运行 `双击启动游戏.bat`
 */
(function () {
  'use strict';

  const WORLD_W = 2160;
  const WORLD_H = 1296;
  const PX_PER_UNIT = 30; // 1m = 30px = 1.0 3D unit
  const ARENA_W = WORLD_W / PX_PER_UNIT; // 72.0
  const ARENA_H = WORLD_H / PX_PER_UNIT; // 43.2

  // 未来添加其他官方 PMX 模型时，只需在此处追加一行配置
  const MODEL_MANIFEST = {
    sandrone: {
      name: '桑多涅',
      pmx: 'models/sandrone/桑多涅.pmx',
      benchPmx: 'models/sandrone/凳子.pmx',
      targetHeight: 3.35,
      yOffset: 0.0,
      mode: 'run',
      fallbackImg: 'assets/sandrone_standee.png',
      ringColor: 0x7dd3fc,
      emissiveTint: 0x1e2436,
      emissiveIntensity: 0.22
    },
    columbina: {
      name: '哥伦比娅',
      pmx: 'models/columbina/少女.pmx',
      targetHeight: 3.45,
      yOffset: 0.62,
      mode: 'float',
      fallbackImg: 'assets/columbina_avatar.png',
      ringColor: 0xf06595,
      emissiveTint: 0x26162c,
      emissiveIntensity: 0.24
    }
  };

  function worldTo3D(wx, wy) {
    return {
      x: (wx - WORLD_W * 0.5) / PX_PER_UNIT,
      z: (wy - WORLD_H * 0.5) / PX_PER_UNIT
    };
  }

  function unit3DToWorld(x3, z3) {
    return {
      x: x3 * PX_PER_UNIT + WORLD_W * 0.5,
      y: z3 * PX_PER_UNIT + WORLD_H * 0.5
    };
  }

  function lerpAngle(current, target, alpha) {
    let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return current + diff * alpha;
  }

  function createArenaFloorTexture() {
    const c = document.createElement('canvas');
    c.width = 1536;
    c.height = 922;
    const ctx = c.getContext('2d');
    const cx = c.width * 0.5;
    const cy = c.height * 0.5;

    // 银月之庭：温润磨砂暗蓝洞窟月石基底（拉开与金色齿轮/净化铃/月结晶陷阱的明度反差）
    ctx.fillStyle = '#0d152d';
    ctx.fillRect(0, 0, c.width, c.height);
    const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, 860);
    bg.addColorStop(0, '#5c75a3');
    bg.addColorStop(0.28, '#405a8a');
    bg.addColorStop(0.58, '#24365e');
    bg.addColorStop(0.82, '#131e3b');
    bg.addColorStop(1, '#0d152d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, c.width, c.height);

    // 中心区细腻月光石砖纹理（向四周自然淡出，消除硬矩形地板感）
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy, 490, 310, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = 'rgba(219, 234, 254, 0.055)';
    ctx.lineWidth = 1.4;
    const tile = 72;
    for (let x = 0; x <= c.width; x += tile) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, c.height); ctx.stroke();
    }
    for (let y = 0; y <= c.height; y += tile) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(c.width, y); ctx.stroke();
    }
    for (let ix = 0; ix < Math.ceil(c.width / tile); ix++) {
      for (let iy = 0; iy < Math.ceil(c.height / tile); iy++) {
        if ((ix + iy) % 2 === 0) {
          ctx.fillStyle = 'rgba(224, 242, 254, 0.018)';
          ctx.fillRect(ix * tile + 2, iy * tile + 2, tile - 4, tile - 4);
        }
      }
    }
    ctx.restore();

    // 柔和荧光花丛地面晕染（沿水岸与边缘分布，衬托 3D 荧光花海）
    const glowSpots = [
      [190, 740, 210], [420, 720, 180], [1160, 720, 220], [1360, 560, 210],
      [210, 240, 200], [560, 130, 210], [980, 130, 210], [1340, 210, 220],
      [620, 625, 160], [990, 445, 175], [340, 505, 150], [1230, 320, 165]
    ];
    for (const [gx, gy, gr] of glowSpots) {
      const hg = ctx.createRadialGradient(gx, gy, 10, gx, gy, gr);
      hg.addColorStop(0, 'rgba(56, 189, 248, 0.11)');
      hg.addColorStop(0.55, 'rgba(99, 102, 241, 0.05)');
      hg.addColorStop(1, 'rgba(13, 21, 45, 0)');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, Math.PI * 2);
      ctx.fill();
    }

    // 蜿蜒冰蓝浅水湾（更具纵深感的主溪 + 左上支流，低反光不抢掉落物）
    const drawStreamCurve = (p0, p1, p2, p3, widthScale = 1.0) => {
      const trace = () => {
        ctx.beginPath();
        ctx.moveTo(p0[0], p0[1]);
        ctx.bezierCurveTo(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]);
      };
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      trace();
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.12)';
      ctx.lineWidth = 142 * widthScale;
      ctx.stroke();

      trace();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.15)';
      ctx.lineWidth = 86 * widthScale;
      ctx.stroke();

      trace();
      ctx.strokeStyle = 'rgba(22, 64, 118, 0.28)';
      ctx.lineWidth = 48 * widthScale;
      ctx.stroke();

      // 水岸微光边线
      [-1, 1].forEach((side) => {
        ctx.save();
        ctx.translate(side * 10 * widthScale, side * 26 * widthScale);
        trace();
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.22)';
        ctx.lineWidth = 2.8;
        ctx.stroke();
        ctx.restore();
      });

      // 细碎柔和月光水纹
      ctx.setLineDash([18, 42]);
      ctx.lineDashOffset = 12;
      trace();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.14)';
      ctx.lineWidth = 3.0;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    };

    drawStreamCurve([-20, 725], [310, 565], [560, 700], [820, 545], 1.0);
    drawStreamCurve([820, 545], [1060, 405], [1260, 445], [1560, 265], 0.92);
    drawStreamCurve([355, 625], [270, 470], [250, 390], [160, 250], 0.56);

    // 中心浅水池（压低高光透明度至 0.13，保留柔和月相质感不刺眼）
    ctx.save();
    ctx.translate(cx, cy);
    const pool = ctx.createRadialGradient(0, 0, 18, 0, 0, 265);
    pool.addColorStop(0, 'rgba(186, 230, 253, 0.13)');
    pool.addColorStop(0.55, 'rgba(96, 165, 250, 0.07)');
    pool.addColorStop(0.88, 'rgba(129, 140, 248, 0.035)');
    pool.addColorStop(1, 'rgba(129, 140, 248, 0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.arc(0, 0, 265, 0, Math.PI * 2);
    ctx.fill();

    // 银白月相石庭同心纹路
    [320, 272, 200, 118].forEach((r, idx) => {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.strokeStyle = idx % 2 === 0 ? 'rgba(226, 238, 255, 0.30)' : 'rgba(165, 180, 252, 0.18)';
      ctx.lineWidth = idx === 0 ? 3.8 : 1.8;
      ctx.stroke();
    });

    // 八方银月花纹与月相圆点
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * 118, Math.sin(ang) * 118);
      ctx.lineTo(Math.cos(ang) * 320, Math.sin(ang) * 320);
      ctx.strokeStyle = 'rgba(219, 234, 254, 0.11)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      const mx = Math.cos(ang) * 236;
      const my = Math.sin(ang) * 236;
      ctx.beginPath();
      ctx.arc(mx, my, 10, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(224, 242, 254, 0.22)' : 'rgba(196, 181, 253, 0.18)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // 中心新月浮雕图案
    ctx.beginPath();
    ctx.arc(0, 0, 68, 0.25 * Math.PI, 1.75 * Math.PI);
    ctx.arc(20, 0, 53, 1.65 * Math.PI, 0.35 * Math.PI, true);
    ctx.closePath();
    ctx.fillStyle = 'rgba(224, 242, 254, 0.15)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(240, 249, 255, 0.38)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();

    // 四周自然暗化晕影，无缝融入洞窟幽蓝岩地（彻底去除硬直矩形框）
    const edgeTop = ctx.createLinearGradient(0, 0, 0, 96);
    edgeTop.addColorStop(0, '#0d152d'); edgeTop.addColorStop(1, 'rgba(13,21,45,0)');
    ctx.fillStyle = edgeTop; ctx.fillRect(0, 0, c.width, 96);

    const edgeBot = ctx.createLinearGradient(0, c.height, 0, c.height - 96);
    edgeBot.addColorStop(0, '#0d152d'); edgeBot.addColorStop(1, 'rgba(13,21,45,0)');
    ctx.fillStyle = edgeBot; ctx.fillRect(0, c.height - 96, c.width, 96);

    const edgeLeft = ctx.createLinearGradient(0, 0, 120, 0);
    edgeLeft.addColorStop(0, '#0d152d'); edgeLeft.addColorStop(1, 'rgba(13,21,45,0)');
    ctx.fillStyle = edgeLeft; ctx.fillRect(0, 0, 120, c.height);

    const edgeRight = ctx.createLinearGradient(c.width, 0, c.width - 120, 0);
    edgeRight.addColorStop(0, '#0d152d'); edgeRight.addColorStop(1, 'rgba(13,21,45,0)');
    ctx.fillStyle = edgeRight; ctx.fillRect(c.width - 120, 0, 120, c.height);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.generateMipmaps = true;
    return tex;
  }

  function createMoonHaloTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 126);
    g.addColorStop(0.0, 'rgba(240, 249, 255, 0.92)');
    g.addColorStop(0.28, 'rgba(125, 211, 252, 0.48)');
    g.addColorStop(0.62, 'rgba(196, 181, 253, 0.16)');
    g.addColorStop(1.0, 'rgba(125, 211, 252, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createHangingVineTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 512);

    const strands = [
      { x: 46, len: 390, amp: 8, phase: 0.4 },
      { x: 96, len: 470, amp: 10, phase: 1.5 },
      { x: 146, len: 430, amp: 9, phase: 2.3 },
      { x: 196, len: 340, amp: 7, phase: 0.9 },
      { x: 122, len: 300, amp: 6, phase: 3.1 }
    ];

    for (const s of strands) {
      // 柔和紫蓝藤蔓主茎
      ctx.strokeStyle = 'rgba(129, 140, 248, 0.65)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let y = 0; y <= s.len; y += 16) {
        const px = s.x + Math.sin(y * 0.02 + s.phase) * s.amp;
        if (y === 0) ctx.moveTo(px, y);
        else ctx.lineTo(px, y);
      }
      ctx.stroke();

      // 成串水滴形淡紫发光藤叶
      for (let y = 18; y < s.len; y += 18) {
        const t = y / s.len;
        const cx = s.x + Math.sin(y * 0.02 + s.phase) * s.amp;
        const leafCount = t > 0.78 ? 1 : 2;
        for (let k = 0; k < leafCount; k++) {
          const side = k === 0 ? -1 : 1;
          const lw = (10 + (1 - t) * 7) * (0.75 + Math.sin(y * 0.13 + k) * 0.25);
          const lh = lw * 1.65;
          ctx.save();
          ctx.translate(cx + side * (5 + Math.sin(y * 0.07) * 3), y);
          ctx.rotate(side * (0.35 + (1 - t) * 0.2));
          const lg = ctx.createRadialGradient(0, lh * 0.2, 1, 0, lh * 0.2, lh);
          if ((Math.floor(y / 18) + k) % 3 === 0) {
            lg.addColorStop(0, 'rgba(224, 231, 255, 0.92)');
            lg.addColorStop(0.55, 'rgba(165, 180, 252, 0.80)');
            lg.addColorStop(1, 'rgba(129, 140, 248, 0.0)');
          } else {
            lg.addColorStop(0, 'rgba(233, 213, 255, 0.88)');
            lg.addColorStop(0.55, 'rgba(139, 92, 246, 0.62)');
            lg.addColorStop(1, 'rgba(99, 102, 241, 0.0)');
          }
          ctx.fillStyle = lg;
          ctx.beginPath();
          ctx.moveTo(0, -lh * 0.35);
          ctx.quadraticCurveTo(lw, lh * 0.1, 0, lh * 0.82);
          ctx.quadraticCurveTo(-lw, lh * 0.1, 0, -lh * 0.35);
          ctx.fill();
          ctx.restore();
        }
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.generateMipmaps = true;
    return tex;
  }

  function createSoftMistTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 126);
    g.addColorStop(0.0, 'rgba(147, 197, 253, 0.32)');
    g.addColorStop(0.45, 'rgba(165, 180, 252, 0.14)');
    g.addColorStop(0.78, 'rgba(129, 140, 248, 0.04)');
    g.addColorStop(1.0, 'rgba(129, 140, 248, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createWaterMaskTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 308;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, c.width, c.height);

    const sx = c.width / 1536;
    const sy = c.height / 922;

    const strokeMask = (p0, p1, p2, p3, widthScale) => {
      const trace = () => {
        ctx.beginPath();
        ctx.moveTo(p0[0] * sx, p0[1] * sy);
        ctx.bezierCurveTo(p1[0] * sx, p1[1] * sy, p2[0] * sx, p2[1] * sy, p3[0] * sx, p3[1] * sy);
      };
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      trace();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 148 * widthScale * sx;
      ctx.stroke();
      trace();
      ctx.strokeStyle = 'rgba(255,255,255,0.52)';
      ctx.lineWidth = 96 * widthScale * sx;
      ctx.stroke();
      trace();
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.lineWidth = 56 * widthScale * sx;
      ctx.stroke();
      ctx.restore();
    };

    strokeMask([-20, 725], [310, 565], [560, 700], [820, 545], 1.0);
    strokeMask([820, 545], [1060, 405], [1260, 445], [1560, 265], 0.92);
    strokeMask([355, 625], [270, 470], [250, 390], [160, 250], 0.56);

    // 中心浅水镜池遮罩
    const pg = ctx.createRadialGradient(256, 154, 14, 256, 154, 92);
    pg.addColorStop(0.0, 'rgba(255,255,255,0.88)');
    pg.addColorStop(0.62, 'rgba(255,255,255,0.55)');
    pg.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(256, 154, 92, 0, Math.PI * 2);
    ctx.fill();

    // 四边羽化收暗，防止贴边截断
    const eTop = ctx.createLinearGradient(0, 0, 0, 32);
    eTop.addColorStop(0, '#000000'); eTop.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = eTop; ctx.fillRect(0, 0, c.width, 32);
    const eBot = ctx.createLinearGradient(0, c.height, 0, c.height - 32);
    eBot.addColorStop(0, '#000000'); eBot.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = eBot; ctx.fillRect(0, c.height - 32, c.width, 32);
    const eLeft = ctx.createLinearGradient(0, 0, 38, 0);
    eLeft.addColorStop(0, '#000000'); eLeft.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = eLeft; ctx.fillRect(0, 0, 38, c.height);
    const eRight = ctx.createLinearGradient(c.width, 0, c.width - 38, 0);
    eRight.addColorStop(0, '#000000'); eRight.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = eRight; ctx.fillRect(c.width - 38, 0, 38, c.height);

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }

  function createTyndallBeamTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(c.width, c.height);
    const data = img.data;
    for (let y = 0; y < c.height; y++) {
      const v = y / (c.height - 1);
      // 顶部与底部柔和渐隐，中上部最亮（模拟斜射入洞窟的丁达尔月华）
      const vFade = Math.sin(v * Math.PI);
      const vProfile = Math.pow(Math.max(0, vFade), 1.35) * (0.62 + 0.55 * (1.0 - v));
      for (let x = 0; x < c.width; x++) {
        const u = x / (c.width - 1);
        const hProfile = Math.pow(Math.max(0, Math.sin(u * Math.PI)), 1.85);
        const alpha = Math.max(0, Math.min(1, hProfile * vProfile));
        const idx = (y * c.width + x) * 4;
        data[idx] = Math.round(160 + (1 - v) * 65);
        data[idx + 1] = Math.round(205 + (1 - v) * 35);
        data[idx + 2] = 255;
        data[idx + 3] = Math.round(alpha * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createFlowerBloomTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0.0, 'rgba(56, 189, 248, 0.42)');
    g.addColorStop(0.45, 'rgba(99, 102, 241, 0.16)');
    g.addColorStop(1.0, 'rgba(14, 165, 233, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createKuuvahkiWakeTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
    g.addColorStop(0.0, 'rgba(216, 180, 254, 0.72)');
    g.addColorStop(0.32, 'rgba(192, 132, 252, 0.44)');
    g.addColorStop(0.68, 'rgba(168, 85, 247, 0.16)');
    g.addColorStop(1.0, 'rgba(168, 85, 247, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    // 细腻月矩力水波同心纹，确保无花石面上也清晰可见紫色足迹涟漪
    ctx.strokeStyle = 'rgba(233, 213, 255, 0.62)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(64, 64, 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.38)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(64, 64, 54, 0, Math.PI * 2);
    ctx.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createOrganicRockGeometry(radius = 1, detail = 2) {
    const geo = new THREE.IcosahedronGeometry(radius, detail);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cBot = new THREE.Color(0x131b38);
    const cMid = new THREE.Color(0x273663);
    const cTop = new THREE.Color(0x4a6599);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const len = Math.hypot(vx, vy, vz) || 1;
      const nx = vx / len;
      const ny = vy / len;
      const nz = vz / len;

      // 多频平滑伪噪点扰动，打破几何棱角感
      const n1 = Math.sin(nx * 2.7 + nz * 2.1) * Math.cos(ny * 2.3 - nx * 1.8) * 0.19;
      const n2 = Math.sin(nx * 5.3 - ny * 4.7 + nz * 3.9) * 0.046;
      const n3 = Math.sin(ny * 6.2 + nx * 1.5 - nz * 2.8) * 0.05;
      const scale = Math.max(0.68, 1.0 + n1 + n2 + n3);
      pos.setXYZ(i, vx * scale, vy * scale, vz * scale);

      // 顶点色渐变：岩底深幽蓝紫 #131b38 -> 顶部银蓝月霜 #4a6599
      const h = Math.max(0, Math.min(1, ny * 0.5 + 0.5));
      if (h < 0.52) {
        tmp.copy(cBot).lerp(cMid, h / 0.52);
      } else {
        tmp.copy(cMid).lerp(cTop, (h - 0.52) / 0.48);
      }
      const ridgeLift = Math.max(0, n1 * 0.45);
      colors[i * 3] = Math.min(1, tmp.r + ridgeLift * 0.18);
      colors[i * 3 + 1] = Math.min(1, tmp.g + ridgeLift * 0.22);
      colors[i * 3 + 2] = Math.min(1, tmp.b + ridgeLift * 0.28);
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }

  function createPrayerFlowerCupGeometry() {
    // 柔和敞口祈月花铃轮廓（底部收细、花口外翻微卷，9 径向分段）
    const pts = [
      new THREE.Vector2(0.036, -0.13),
      new THREE.Vector2(0.082, -0.05),
      new THREE.Vector2(0.172, 0.03),
      new THREE.Vector2(0.29, 0.105),
      new THREE.Vector2(0.37, 0.142),
      new THREE.Vector2(0.405, 0.132)
    ];
    const geo = new THREE.LatheGeometry(pts, 9);
    geo.computeVertexNormals();
    return geo;
  }

  function applyNacreFresnel(mat, cacheKey) {
    mat.userData.outlineParameters = { visible: false };
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uNacrePink = { value: new THREE.Color(0xe9d5ff) };
      shader.uniforms.uNacreCyan = { value: new THREE.Color(0x7dd3fc) };
      shader.uniforms.uNacrePearl = { value: new THREE.Color(0xf8fafc) };
      shader.fragmentShader =
        'uniform vec3 uNacrePink;\nuniform vec3 uNacreCyan;\nuniform vec3 uNacrePearl;\n' +
        shader.fragmentShader.replace(
          '#include <dithering_fragment>',
          `vec3 _nrm = normalize(normal);
           vec3 _view = normalize(vViewPosition);
           float _fres = pow(1.0 - clamp(dot(_nrm, _view), 0.0, 1.0), 2.1);
           float _shift = 0.5 + 0.5 * sin(_nrm.x * 3.1 + _nrm.y * 2.4);
           vec3 _irid = mix(uNacreCyan, uNacrePink, _shift);
           gl_FragColor.rgb = mix(gl_FragColor.rgb, uNacrePearl, _fres * 0.28) + _irid * (_fres * 0.62);
           #include <dithering_fragment>`
        );
    };
    mat.customProgramCacheKey = () => cacheKey;
    return mat;
  }

  function createGlowRingTexture(innerColor, outerColor) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 44, 128, 128, 126);
    g.addColorStop(0.0, 'rgba(255,255,255,0)');
    g.addColorStop(0.55, innerColor);
    g.addColorStop(0.82, outerColor);
    g.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(255,255,255,0.88)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(128, 128, 106, 0, Math.PI * 2);
    ctx.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createContactShadowTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    g.addColorStop(0.0, 'rgba(4, 6, 18, 0.72)');
    g.addColorStop(0.45, 'rgba(6, 8, 22, 0.48)');
    g.addColorStop(0.78, 'rgba(8, 10, 26, 0.14)');
    g.addColorStop(1.0, 'rgba(8, 10, 26, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createMagnetRingTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.46)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.arc(128, 128, 122, 0, Math.PI * 2);
    ctx.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  class Hades3DRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.overlayCanvas = document.getElementById('hud-canvas');
      this.overlayCtx = this.overlayCanvas ? this.overlayCanvas.getContext('2d') : null;

      this.worldWidth = WORLD_W;
      this.worldHeight = WORLD_H;

      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.isMobile = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || (window.innerWidth <= 900);

      // 移动端默认略微拉远视角，避免小屏视野受限
      const defaultZoom = this.isMobile ? 1.18 : 1.0;
      this.zoom = defaultZoom; // 滚轮缩放倍率：0.48 (超近赏模) ~ 1.45 (全局战术)
      this.targetZoom = defaultZoom;
      this.camLook = new THREE.Vector3(0, 0.8, 0);
      this.time = 0;

      // 模型加载状态回调
      this.onLoadStatus = null;
      this.actors = {
        sandrone: null,
        columbina: null
      };
      this.loadStatus = {
        sandrone: { state: 'loading', pct: 0, isPMX: false },
        columbina: { state: 'loading', pct: 0, isPMX: false }
      };

      // 动态 3D 对象容器与零 GC 对象池
      this.obstacleGroups = [];
      this.pickupMeshes = new Map();
      this.trapMeshes = new Map();
      this.spiritMeshes = new Map();
      this._spiritRes = null;
      this.beamPool = [];
      this.wavePool = [];
      this.particlePool = [];
      this.afterimagePool = [];
      this.nextEntityId = 1;
      this.baseFov = 36;
      this.dashFov = 42.0; // 匹配 test.html 冲刺 FOV 拉伸比例 (44 -> 51)
      this.tmpVec3B = new THREE.Vector3();
      this.tmpVec3C = new THREE.Vector3();
      this.tmpUpVec = new THREE.Vector3(0, 1, 0);
      this.tmpColor = new THREE.Color();

      this.raycaster = new THREE.Raycaster();
      this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      this.tmpVec3 = new THREE.Vector3();
      this.tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
      this.tmpQuat = new THREE.Quaternion();

      this.initThree();
      this.initLights();
      this.initArena();
      this.initDynamicVFX();
      this.initModels();

      this.resize();
      window.addEventListener('resize', () => this.resize());
      window.addEventListener('wheel', (e) => {
        if (e.ctrlKey) return;
        const delta = Math.sign(e.deltaY) * 0.1;
        this.targetZoom = Math.max(0.42, Math.min(1.48, this.targetZoom + delta));
      }, { passive: true });
    }

    initThree() {
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x0b1229);
      this.scene.fog = new THREE.FogExp2(0x0b1229, 0.0068);

      this.camera = new THREE.PerspectiveCamera(36, this.width / this.height, 0.4, 280);
      this.camera.position.set(0, 26, 26);

      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        powerPreference: 'high-performance'
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.5 : 2));
      this.renderer.setSize(this.width, this.height, false);
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      // 关闭 ACES 压灰，保持二次元亮色皮肤与裙摆通透饱满
      this.renderer.toneMapping = THREE.NoToneMapping;
      this.renderer.toneMappingExposure = 1.0;
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      // 捕获移动端显存回收，避免静默黑屏
      this.canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        if (this.onLoadStatus) {
          this.onLoadStatus({ done: true, pmx: false, text: '手机图形上下文已中断，请刷新页面或用系统浏览器打开' });
        }
      });

      // 移动端关闭 OutlineEffect 双遍描边以减半渲染开销，保留 Fresnel 轮廓光
      this.effect = (!this.isMobile && typeof THREE.OutlineEffect === 'function')
        ? new THREE.OutlineEffect(this.renderer, {
            defaultThickness: 0.0018,
            defaultColor: [0.06, 0.08, 0.16],
            defaultAlpha: 0.85
          })
        : null;
    }

    initLights() {
      // 低环境光：确保角色背光面能真正暗下来、拉开立体明暗
      const hemi = new THREE.HemisphereLight(0xdcebff, 0x1e2545, 0.26);
      hemi.position.set(0, 30, 0);
      this.scene.add(hemi);

      // 主光：右前上方 45° 强月光（略偏暖白，与冷蓝庭院形成鲜明冷暖对比；随镜头平移不裁切边缘阴影）
      this.dirLight = new THREE.DirectionalLight(0xfff4e6, 2.35);
      this.dirLightOffset = new THREE.Vector3(18, 28, 20);
      this.dirLight.position.copy(this.dirLightOffset);
      this.dirLight.castShadow = true;
      const shadowRes = this.isMobile ? 1024 : 2048;
      this.dirLight.shadow.mapSize.set(shadowRes, shadowRes);
      this.dirLight.shadow.camera.near = 6;
      this.dirLight.shadow.camera.far = 96;
      const d = 28;
      this.dirLight.shadow.camera.left = -d;
      this.dirLight.shadow.camera.right = d;
      this.dirLight.shadow.camera.top = d;
      this.dirLight.shadow.camera.bottom = -d;
      this.dirLight.shadow.bias = -0.0003;
      this.dirLight.shadow.normalBias = 0.02;
      this.scene.add(this.dirLight);
      this.scene.add(this.dirLight.target);

      // 轮廓背光：左后上方偏亮青蓝色强背光，勾亮头发与裙摆边缘
      const rim = new THREE.DirectionalLight(0x9be7ff, 1.4);
      rim.position.set(-20, 18, -22);
      this.scene.add(rim);

      // 哥伦比娅柔和空气补光（缩小半径与强度，避免角色自身过曝发白）
      this.columbinaLight = new THREE.PointLight(0xf06595, 0.72, 7.5, 1.8);
      this.columbinaLight.position.set(10, 2.4, 0);
      this.scene.add(this.columbinaLight);

      // 极星辉域动态光柱点光源
      this.domainLight = new THREE.PointLight(0x38bdf8, 0, 14, 1.4);
      this.domainLight.position.set(0, 2.5, 0);
      this.scene.add(this.domainLight);
    }

    initArena() {
      const noOutline = { visible: false };
      const floorW = ARENA_W + 2.0; // 74.0
      const floorH = ARENA_H + 2.0; // 45.2

      // 1) 无缝融合的银月之庭磨砂月石地面（消除浮空方台与硬直边栏）
      const floorTex = createArenaFloorTexture();
      floorTex.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
      const topMat = new THREE.MeshStandardMaterial({
        map: floorTex,
        color: 0xc2d1e8,
        roughness: 0.88,
        metalness: 0.04
      });
      topMat.userData.outlineParameters = noOutline;
      const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(floorW, floorH), topMat);
      floorMesh.rotation.x = -Math.PI * 0.5;
      floorMesh.position.y = 0;
      floorMesh.receiveShadow = true;
      this.scene.add(floorMesh);

      // 1.5) 独立流动月光浅溪与中心水镜（y = 0.025，严格低于阴影 0.035 与拾取底圈 0.055）
      const waterMaskTex = createWaterMaskTexture();
      this.waterShaderMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uMask: { value: waterMaskTex }
        },
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vWorldPos;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform sampler2D uMask;
          varying vec2 vUv;
          varying vec3 vWorldPos;
          void main() {
            float mask = texture2D(uMask, vUv).r;
            if (mask < 0.02) discard;
            vec2 p = vWorldPos.xz;
            // 沿西南->东北流向的轻柔水波纹与焦散微澜
            vec2 flow1 = p * 0.24 + vec2(-uTime * 0.22, uTime * 0.11);
            vec2 flow2 = p * 0.38 + vec2(uTime * 0.15, uTime * 0.18);
            float w1 = sin(flow1.x * 3.1 + sin(flow1.y * 2.4 + uTime * 0.7)) * 0.5 + 0.5;
            float w2 = sin(flow2.y * 3.6 + cos(flow2.x * 2.7 - uTime * 0.6)) * 0.5 + 0.5;
            float caustic = smoothstep(0.58, 0.96, w1 * 0.55 + w2 * 0.45);
            float shimmer = smoothstep(0.76, 1.0, sin(p.x * 1.1 - uTime * 1.2) * cos(p.y * 0.9 + uTime * 0.8) * 0.5 + 0.5);
            vec3 deepCol = vec3(0.08, 0.24, 0.46);
            vec3 causticCol = vec3(0.49, 0.83, 0.99);
            vec3 col = mix(deepCol, causticCol, caustic * 0.62 + shimmer * 0.22);
            float alpha = clamp((0.12 + caustic * 0.11 + shimmer * 0.05) * mask, 0.0, 0.28);
            gl_FragColor = vec4(col, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      this.waterShaderMat.userData.outlineParameters = noOutline;
      const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(floorW, floorH), this.waterShaderMat);
      waterMesh.rotation.x = -Math.PI * 0.5;
      waterMesh.position.y = 0.025;
      this.scene.add(waterMesh);

      // 1.6) 低矮立体月石踏板与浅水鹅卵石（InstancedMesh，高度 0.04~0.09 不影响走位）
      const slabGeo = createOrganicRockGeometry(1, 1);
      const slabMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        color: 0xd8e6ff,
        roughness: 0.82,
        metalness: 0.08
      });
      slabMat.userData.outlineParameters = noOutline;
      const slabTransforms = [];
      // 环绕中心月相广场边缘的弧形月石踏板
      for (let i = 0; i < 16; i++) {
        const ang = (i * Math.PI * 2) / 16 + Math.sin(i * 1.7) * 0.1;
        const rad = 8.6 + (i % 3) * 0.85;
        slabTransforms.push([
          Math.cos(ang) * rad,
          Math.sin(ang) * rad * 0.82,
          0.95 + (i % 3) * 0.34,
          0.042 + (i % 3) * 0.018,
          0.72 + (i % 2) * 0.32,
          ang
        ]);
      }
      // 沿浅溪岸边的浅水鹅卵石与踏石
      const bezierSlab = (p0, p1, p2, p3, t) => {
        const u = 1 - t;
        const px = u*u*u*p0[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t*t*t*p3[0];
        const py = u*u*u*p0[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t*t*t*p3[1];
        return [(px / 1536 - 0.5) * floorW, (py / 922 - 0.5) * floorH];
      };
      const slabSegs = [
        [[-20, 725], [310, 565], [560, 700], [820, 545]],
        [[820, 545], [1060, 405], [1260, 445], [1560, 265]]
      ];
      slabSegs.forEach((seg, sIdx) => {
        for (let i = 0; i < 6; i++) {
          const [sx, sz] = bezierSlab(seg[0], seg[1], seg[2], seg[3], 0.12 + i * 0.15);
          const side = ((i + sIdx) % 2 === 0) ? 1 : -1;
          slabTransforms.push([
            sx + side * 0.65,
            sz + side * (1.85 + (i % 3) * 0.55),
            0.55 + (i % 3) * 0.25,
            0.045 + (i % 3) * 0.016,
            0.48 + (i % 2) * 0.26,
            i * 0.9 + sIdx
          ]);
        }
      });
      const slabInst = new THREE.InstancedMesh(slabGeo, slabMat, slabTransforms.length);
      slabInst.receiveShadow = true;
      const slabDummy = new THREE.Object3D();
      slabTransforms.forEach(([x, z, sx, sy, sz, ry], idx) => {
        slabDummy.position.set(x, sy * 0.35, z);
        slabDummy.rotation.set(0, ry, 0);
        slabDummy.scale.set(sx, sy, sz);
        slabDummy.updateMatrix();
        slabInst.setMatrixAt(idx, slabDummy.matrix);
      });
      slabInst.instanceMatrix.needsUpdate = true;
      this.scene.add(slabInst);

      // 2) 四周自然起伏的深幽蓝洞窟岩地延伸裙边
      const skirtGeo = new THREE.PlaneGeometry(184, 152, 48, 40);
      skirtGeo.rotateX(-Math.PI * 0.5);
      const sp = skirtGeo.attributes.position;
      const halfPlayX = ARENA_W * 0.5 + 0.8;
      const halfPlayZ = ARENA_H * 0.5 + 0.8;
      for (let i = 0; i < sp.count; i++) {
        const vx = sp.getX(i);
        const vz = sp.getZ(i);
        const dx = Math.max(0, Math.abs(vx) - halfPlayX);
        const dz = Math.max(0, Math.abs(vz) - halfPlayZ);
        const edgeDist = Math.hypot(dx, dz);
        if (edgeDist > 0) {
          const ridge = Math.min(4.6, Math.pow(edgeDist * 0.12, 1.35) * 1.45);
          const wave = Math.sin(vx * 0.14 + vz * 0.11) * 0.65 + Math.cos(vx * 0.08 - vz * 0.16) * 0.55;
          sp.setY(i, Math.max(-0.08, ridge + wave * Math.min(1, edgeDist * 0.15) - 0.18));
        } else {
          sp.setY(i, -0.06);
        }
      }
      skirtGeo.computeVertexNormals();
      const skirtMat = new THREE.MeshStandardMaterial({
        color: 0x151e3b,
        roughness: 0.92,
        metalness: 0.04
      });
      skirtMat.userData.outlineParameters = noOutline;
      const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
      skirtMesh.receiveShadow = true;
      this.scene.add(skirtMesh);

      // 3) 场地边缘自然起伏的有机噪点岸石（已清理南侧 +Z 前景挡视线石堆，留出开阔视野）
      const shoreRockGeo = createOrganicRockGeometry(1, 1);
      const shoreRockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.05 });
      shoreRockMat.userData.outlineParameters = noOutline;
      const shorePositions = [];
      for (let x = -ARENA_W * 0.5; x <= ARENA_W * 0.5; x += 6.4) {
        shorePositions.push([x + Math.sin(x * 0.5) * 1.2, -ARENA_H * 0.5 - 1.4 - Math.abs(Math.cos(x)) * 0.8]);
      }
      for (let z = -ARENA_H * 0.5 + 3.0; z <= ARENA_H * 0.5 - 4.5; z += 6.2) {
        shorePositions.push([-ARENA_W * 0.5 - 1.7 - Math.abs(Math.sin(z)) * 0.9, z]);
        shorePositions.push([ARENA_W * 0.5 + 1.7 + Math.abs(Math.cos(z)) * 0.9, z]);
      }
      const shoreInst = new THREE.InstancedMesh(shoreRockGeo, shoreRockMat, shorePositions.length);
      const tmpDummy = new THREE.Object3D();
      shorePositions.forEach(([sx, sz], idx) => {
        tmpDummy.position.set(sx, 0.14 + (idx % 3) * 0.08, sz);
        tmpDummy.rotation.set(idx * 0.31, idx * 1.17, idx * 0.19);
        tmpDummy.scale.set(1.4 + (idx % 4) * 0.42, 0.44 + (idx % 3) * 0.18, 1.05 + (idx % 3) * 0.35);
        tmpDummy.updateMatrix();
        shoreInst.setMatrixAt(idx, tmpDummy.matrix);
      });
      shoreInst.instanceMatrix.needsUpdate = true;
      this.scene.add(shoreInst);

      // 四角外围新月灯柱（自然立于岩岸花带中，保留旋转星环）
      const sideMat = new THREE.MeshStandardMaterial({ color: 0x36436a, roughness: 0.72, metalness: 0.18 });
      const trimMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.28, metalness: 0.65 });
      sideMat.userData.outlineParameters = noOutline;
      trimMat.userData.outlineParameters = noOutline;
      const cornerOffsets = [
        [-ARENA_W * 0.5 - 1.0, -ARENA_H * 0.5 - 1.0],
        [ARENA_W * 0.5 + 1.0, -ARENA_H * 0.5 - 1.0],
        [-ARENA_W * 0.5 - 1.0, ARENA_H * 0.5 + 1.0],
        [ARENA_W * 0.5 + 1.0, ARENA_H * 0.5 + 1.0]
      ];
      for (const [cx, cz] of cornerOffsets) {
        const pillar = new THREE.Group();
        pillar.position.set(cx, 0, cz);
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.84, 3.6, 12), sideMat);
        body.position.y = 1.8;
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.62, 0.38, 12), trimMat);
        cap.position.y = 3.72;
        const orbMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x60a5fa, emissiveIntensity: 1.45, roughness: 0.1 });
        orbMat.userData.outlineParameters = noOutline;
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 12), orbMat);
        orb.position.y = 4.7;
        const haloMat = new THREE.MeshBasicMaterial({ color: 0xc4b5fd, transparent: true, opacity: 0.82 });
        haloMat.userData.outlineParameters = noOutline;
        const halo = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.055, 8, 28), haloMat);
        halo.position.y = 4.7;
        halo.rotation.x = Math.PI * 0.35;
        pillar.add(body, cap, orb, halo);
        this.scene.add(pillar);
        this.obstacleGroups.push({ type: 'corner_orb', orb, halo });
      }

      // 4) InstancedMesh 祈月花海 × 哥伦比娅电光紫月矩力水痕（LatheGeometry + GPU 顶点/片元水痕，3 Draw Calls）
      this.flowerStemGeo = new THREE.CylinderGeometry(0.022, 0.042, 1, 5);
      this.flowerCupGeo = createPrayerFlowerCupGeometry();
      this.flowerCoreGeo = new THREE.SphereGeometry(0.072, 6, 5);
      this.flowerStemMat = new THREE.MeshStandardMaterial({ color: 0x3b608c, roughness: 0.72 });
      this.flowerCoreMat = new THREE.MeshBasicMaterial({ color: 0xf0f9ff });
      this.flowerStemMat.userData.outlineParameters = noOutline;
      this.flowerCoreMat.userData.outlineParameters = noOutline;
      this.flowerBlueColor = new THREE.Color(0x38bdf8);

      // 哥伦比娅 16 槽月矩力轨迹队列：(x, z, age, radius) + 16 槽池化地面电光紫水痕涟漪贴片
      this.columbinaTrail = Array.from({ length: 16 }, () => new THREE.Vector4(9999, 9999, 99.0, 4.6));
      this.trailWriteIdx = 0;
      this.trailSampleTimer = 0;
      this.trailLastX = 9999;
      this.trailLastZ = 9999;
      this.trailCurRadius = 4.6;

      const wakeTex = createKuuvahkiWakeTexture();
      const wakeGeo = new THREE.PlaneGeometry(1, 1);
      wakeGeo.rotateX(-Math.PI * 0.5);
      this.wakeDecalPool = [];
      for (let i = 0; i < 16; i++) {
        const wMat = new THREE.MeshBasicMaterial({
          map: wakeTex, color: 0xd8b4fe, transparent: true, opacity: 0,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
        });
        wMat.userData.outlineParameters = noOutline;
        const decal = new THREE.Mesh(wakeGeo, wMat);
        decal.position.y = 0.032; // 高于水层 0.025，低于角色阴影 0.035 与拾取底圈 0.055
        decal.visible = false;
        this.scene.add(decal);
        this.wakeDecalPool.push(decal);
      }

      this.flowerPetalMat = new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.05,
        roughness: 0.3,
        side: THREE.DoubleSide
      });
      this.flowerPetalMat.userData.outlineParameters = noOutline;
      this.flowerPetalMat.onBeforeCompile = (shader) => {
        shader.uniforms.uTrail = { value: this.columbinaTrail };
        shader.uniforms.uWakeDiffuse = { value: new THREE.Color(0xd8b4fe) };
        shader.uniforms.uWakeEmissive = { value: new THREE.Color(0xc084fc) };
        shader.vertexShader =
          'uniform vec4 uTrail[16];\nvarying float vWake;\n' +
          shader.vertexShader.replace(
            '#include <project_vertex>',
            `vec4 _localPos = vec4( transformed, 1.0 );
             #ifdef USE_INSTANCING
               vec4 _worldBase = modelMatrix * instanceMatrix * _localPos;
             #else
               vec4 _worldBase = modelMatrix * _localPos;
             #endif
             float _wake = 0.0;
             vec2 _wakePush = vec2(0.0);
             for (int _i = 0; _i < 16; _i++) {
               vec4 _tr = uTrail[_i];
               if (_tr.z < 1.8) {
                 vec2 _dv = _worldBase.xz - _tr.xy;
                 float _dist = length(_dv);
                 float _rad = max(0.5, _tr.w);
                 float _radFall = 1.0 - smoothstep(0.0, _rad, _dist);
                 float _timeFall = _tr.z <= 0.45 ? 1.0 : pow(clamp(1.0 - (_tr.z - 0.45) / 1.35, 0.0, 1.0), 1.6);
                 float _w = _radFall * _timeFall;
                 if (_w > _wake) {
                   _wake = _w;
                   _wakePush = _dist > 0.01 ? (_dv / _dist) : vec2(0.0);
                 }
               }
             }
             vWake = _wake;
             float _rimLift = smoothstep(-0.12, 0.14, transformed.y);
             _worldBase.xz += _wakePush * (0.11 * _wake * _rimLift);
             _worldBase.y += 0.11 * _wake;
             vec4 mvPosition = viewMatrix * _worldBase;
             gl_Position = projectionMatrix * mvPosition;`
          );
        shader.fragmentShader =
          'uniform vec3 uWakeDiffuse;\nuniform vec3 uWakeEmissive;\nvarying float vWake;\n' +
          shader.fragmentShader.replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
             float _wAmt = clamp(vWake, 0.0, 1.0);
             diffuseColor.rgb = mix(diffuseColor.rgb, uWakeDiffuse, _wAmt);
             totalEmissiveRadiance = mix(totalEmissiveRadiance, uWakeEmissive * (1.65 + 0.55 * _wAmt), _wAmt);`
          );
      };
      this.flowerPetalMat.customProgramCacheKey = () => 'silvermoon-prayer-flower-wake-v42';

      this.maxFlowers = this.isMobile ? 700 : 1280;
      this.flowerCount = 0;
      this.flowerDummy = new THREE.Object3D();
      this.flowerStemInst = new THREE.InstancedMesh(this.flowerStemGeo, this.flowerStemMat, this.maxFlowers);
      this.flowerCupInst = new THREE.InstancedMesh(this.flowerCupGeo, this.flowerPetalMat, this.maxFlowers);
      this.flowerCoreInst = new THREE.InstancedMesh(this.flowerCoreGeo, this.flowerCoreMat, this.maxFlowers);
      this.flowerStemInst.frustumCulled = false;
      this.flowerCupInst.frustumCulled = false;
      this.flowerCoreInst.frustumCulled = false;
      this.scene.add(this.flowerStemInst, this.flowerCupInst, this.flowerCoreInst);

      // 采样与画布完全一致的三次贝塞尔月溪曲线（让花海沿水岸自然聚簇）
      const bezierSample = (p0, p1, p2, p3, t) => {
        const u = 1 - t;
        const px = u*u*u*p0[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t*t*t*p3[0];
        const py = u*u*u*p0[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t*t*t*p3[1];
        return [(px / 1536 - 0.5) * floorW, (py / 922 - 0.5) * floorH];
      };
      const streamSegs = [
        [[-20, 725], [310, 565], [560, 700], [820, 545]],
        [[820, 545], [1060, 405], [1260, 445], [1560, 265]]
      ];
      const perStreamBank = this.isMobile ? 4 : 8;
      for (const seg of streamSegs) {
        for (let i = 0; i < 6; i++) {
          const t = 0.06 + i * 0.17;
          const [sx, sz] = bezierSample(seg[0], seg[1], seg[2], seg[3], t);
          if (Math.hypot(sx, sz) < 5.2) continue;
          this.addFlowerCluster(sx - 0.7, sz + 2.7, perStreamBank, 2.1, 0.22, 0.44, 0.76, 1.12);
          this.addFlowerCluster(sx + 0.8, sz - 2.8, perStreamBank, 2.1, 0.22, 0.44, 0.76, 1.12);
        }
      }
      // 左上支流沿岸低矮祈月花丛
      const tribCount = this.isMobile ? 4 : 7;
      for (let i = 0; i < 3; i++) {
        const [sx, sz] = bezierSample([355, 625], [270, 470], [250, 390], [160, 250], 0.2 + i * 0.3);
        this.addFlowerCluster(sx - 2.2, sz, tribCount, 1.9, 0.24, 0.46, 0.76, 1.08);
        this.addFlowerCluster(sx + 2.1, sz - 0.4, tribCount, 1.9, 0.24, 0.46, 0.76, 1.08);
      }

      // 场内中景低矮祈月花丛（不遮挡掉落物与视野，让哥伦比娅追逐时频繁拖出紫色水痕）
      const midPockets = [
        [-11.5, -5.5], [11.8, -4.8], [-10.8, 5.2], [11.2, 5.6],
        [-22.5, -3.5], [22.8, 2.8], [-19.5, 11.2], [19.8, -11.4]
      ];
      const midPerPocket = this.isMobile ? 5 : 9;
      for (const [mx, mz] of midPockets) {
        this.addFlowerCluster(mx, mz, midPerPocket, 2.2, 0.22, 0.42, 0.76, 1.08);
      }
      // 主战场中央低伏祈月花小簇（让中心追逐与标题预览都能直接看到紫痕变色）
      const innerPockets = [
        [-5.5, -2.5], [5.8, 2.4], [-6.2, 4.8], [6.4, -4.6],
        [-14.5, 0.5], [14.8, -0.6], [0.0, -6.2], [0.0, 6.2],
        [-9.2, -10.2], [9.4, -10.0], [-9.0, 10.4], [9.2, 10.2]
      ];
      const innerPerPocket = this.isMobile ? 4 : 6;
      for (const [ix, iz] of innerPockets) {
        this.addFlowerCluster(ix, iz, innerPerPocket, 1.6, 0.20, 0.36, 0.72, 1.02);
      }

      // 庭院四周边缘浓密发光花毯（南侧 +Z 改为低伏通透花带）
      const sideEdgeCount = this.isMobile ? 6 : 11;
      for (let x = -34; x <= 34; x += 5.2) {
        if (Math.abs(x) > 4.2) {
          this.addFlowerCluster(x + Math.sin(x) * 0.9, -21.2 - Math.abs(Math.cos(x)) * 0.9, sideEdgeCount + 2, 2.8, 0.34, 0.72, 0.85, 1.32);
        }
        this.addFlowerCluster(x + Math.cos(x) * 0.9, 21.6 + Math.abs(Math.sin(x)) * 0.8, sideEdgeCount, 2.9, 0.24, 0.46, 0.84, 1.24);
      }
      for (let z = -17; z <= 17; z += 5.2) {
        this.addFlowerCluster(-35.2 - Math.abs(Math.sin(z)) * 1.1, z, sideEdgeCount, 2.5, 0.34, 0.70, 0.85, 1.3);
        this.addFlowerCluster(35.2 + Math.abs(Math.cos(z)) * 1.1, z, sideEdgeCount, 2.5, 0.34, 0.70, 0.85, 1.3);
      }

      // 北侧圣环前方厚实花海铺陈
      const northSteps = this.isMobile ? 7 : 11;
      for (let i = 0; i < northSteps; i++) {
        const nx = -22 + (44 * i) / (northSteps - 1);
        const nz = -22.2 - Math.cos(nx * 0.08) * 1.4;
        this.addFlowerCluster(nx, nz, this.isMobile ? 6 : 12, 2.8, 0.32, 0.68, 0.84, 1.28);
      }
      this.commitFlowerInstances();

      // 4.5) 花毯柔光底晕（y = 0.06，零性能损耗模拟发光花海柔和溢光）
      const bloomTex = createFlowerBloomTexture();
      const bloomMat = new THREE.MeshBasicMaterial({
        map: bloomTex, transparent: true, opacity: 0.11,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      });
      bloomMat.userData.outlineParameters = noOutline;
      const bloomGeo = new THREE.PlaneGeometry(1, 1);
      bloomGeo.rotateX(-Math.PI * 0.5);
      const bloomCoords = [
        [-22, -21, 18], [0, -22, 22], [22, -21, 18],
        [-34, -8, 16], [34, -8, 16], [-34, 8, 15], [34, 8, 15],
        [-18, 21, 16], [18, 21, 16],
        [-18, 4, 12], [18, -3, 12], [0, 0, 14]
      ];
      for (const [bx, bz, bs] of bloomCoords) {
        const bp = new THREE.Mesh(bloomGeo, bloomMat);
        bp.position.set(bx, 0.06, bz);
        bp.scale.set(bs, 1, bs * 0.85);
        this.scene.add(bp);
      }

      // 5) 花海中穿插 14~18 颗柔和暖白月露光珠（点亮冷色花毯焦点）
      const dewOrbGeo = new THREE.SphereGeometry(0.26, 12, 10);
      const dewOrbMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfde68a, emissiveIntensity: 0.95, roughness: 0.18 });
      const dewRingGeo = new THREE.TorusGeometry(0.38, 0.032, 6, 20, Math.PI * 1.38);
      const dewRingMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.78 });
      dewOrbMat.userData.outlineParameters = noOutline;
      dewRingMat.userData.outlineParameters = noOutline;
      const allDewCoords = [
        [-14.5, -10.8], [15.2, -9.6], [-18.5, 7.6], [17.8, 9.8],
        [-7.6, -19.8], [8.8, -20.2], [-27.8, -2.8], [28.4, 3.6],
        [-25.4, -14.2], [24.6, -13.8], [-32.5, 11.4], [32.2, 12.6],
        [-11.2, 19.6], [12.4, 19.2], [-2.2, 13.8], [22.2, -2.5],
        [-33.8, -8.6], [33.5, -6.2]
      ];
      const dewList = this.isMobile ? allDewCoords.slice(0, 14) : allDewCoords;
      for (let i = 0; i < dewList.length; i++) {
        const [dx, dz] = dewList[i];
        const dg = new THREE.Group();
        dg.position.set(dx, 0.42 + (i % 3) * 0.08, dz);
        const s = 0.9 + (i % 3) * 0.16;
        dg.scale.setScalar(s);
        const orb = new THREE.Mesh(dewOrbGeo, dewOrbMat);
        const r = new THREE.Mesh(dewRingGeo, dewRingMat);
        r.rotation.set(Math.PI * 0.35, i * 0.5, -0.5);
        dg.add(orb, r);
        this.scene.add(dg);
      }

      // 中心花海柔和月蓝辉光点光源
      this.flowerGlowLight = new THREE.PointLight(0x60a5fa, 0.85, 28, 1.4);
      this.flowerGlowLight.position.set(0, 1.3, 0);
      this.scene.add(this.flowerGlowLight);

      // 6) 北侧「珍珠贝母虹彩圣环」（移至 z = -24.5，放大 ~1.45×）
      this.northArchGroup = new THREE.Group();
      this.northArchGroup.position.set(0, 0, -24.5);

      const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xffffff, roughness: 0.9, metalness: 0.06 });
      const rockDarkMat = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x8fa4cc, roughness: 0.94, metalness: 0.04 });
      rockMat.userData.outlineParameters = noOutline;
      rockDarkMat.userData.outlineParameters = noOutline;

      const pearlRingMat = applyNacreFresnel(new THREE.MeshStandardMaterial({
        color: 0xe2e8f0, emissive: 0x60a5fa, emissiveIntensity: 0.62, roughness: 0.22, metalness: 0.32
      }), 'silvermoon-nacre-main');
      const innerRingMat = applyNacreFresnel(new THREE.MeshStandardMaterial({
        color: 0xe9d5ff, emissive: 0x818cf8, emissiveIntensity: 0.58, roughness: 0.24, metalness: 0.28
      }), 'silvermoon-nacre-inner');
      const moonBedMat = applyNacreFresnel(new THREE.MeshStandardMaterial({
        color: 0xf8fafc, emissive: 0xbae6fd, emissiveIntensity: 0.72, roughness: 0.2, metalness: 0.24
      }), 'silvermoon-nacre-bed');

      // 主贝母新月圣环 + 交错倾斜次新月环 + 细腻内新月环
      this.grandMoonRing = new THREE.Mesh(
        new THREE.TorusGeometry(9.0, 1.05, 20, 72),
        pearlRingMat
      );
      this.grandMoonRing.position.set(0, 9.8, -2.0);
      this.grandMoonRing.rotation.z = Math.PI * 0.8;

      this.grandMoonInner = new THREE.Mesh(
        new THREE.TorusGeometry(6.4, 0.56, 16, 60, Math.PI * 1.48),
        innerRingMat
      );
      this.grandMoonInner.position.set(0, 9.8, -1.7);
      this.grandMoonInner.rotation.set(0.26, -0.36, -0.42);

      this.grandMoonThird = new THREE.Mesh(
        new THREE.TorusGeometry(5.1, 0.26, 12, 48, Math.PI * 1.25),
        pearlRingMat
      );
      this.grandMoonThird.position.set(0, 9.8, -1.5);
      this.grandMoonThird.rotation.set(-0.32, 0.42, 0.65);

      const moonCoreMat = new THREE.MeshStandardMaterial({
        color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 1.05, roughness: 0.16
      });
      moonCoreMat.userData.outlineParameters = noOutline;
      const moonCore = new THREE.Mesh(new THREE.SphereGeometry(3.85, 28, 22), moonCoreMat);
      moonCore.position.set(0, 9.8, -2.0);

      // 满月光球后方两层 Additive 径向渐变光晕面片
      const moonHaloTex = createMoonHaloTexture();
      const haloBackMat = new THREE.MeshBasicMaterial({
        map: moonHaloTex, transparent: true, opacity: 0.62,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      });
      haloBackMat.userData.outlineParameters = noOutline;
      const haloBack = new THREE.Mesh(new THREE.PlaneGeometry(25, 25), haloBackMat);
      haloBack.position.set(0, 9.8, -2.6);

      const haloInnerMat = new THREE.MeshBasicMaterial({
        map: moonHaloTex, transparent: true, opacity: 0.42,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      });
      haloInnerMat.userData.outlineParameters = noOutline;
      const haloInner = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 14.5), haloInnerMat);
      haloInner.position.set(0, 9.8, -1.35);

      // 底部柔和上翘的多瓣新月托座
      const cradleMain = new THREE.Mesh(new THREE.TorusGeometry(5.5, 0.58, 12, 36, Math.PI), pearlRingMat);
      cradleMain.position.set(0, 3.6, -1.5);
      cradleMain.rotation.z = Math.PI;
      const cradleLeft = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.34, 10, 28, Math.PI * 0.92), innerRingMat);
      cradleLeft.position.set(-2.3, 3.8, -0.9);
      cradleLeft.rotation.set(0.2, 0.25, Math.PI * 1.18);
      const cradleRight = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.32, 10, 28, Math.PI * 0.9), innerRingMat);
      cradleRight.position.set(2.4, 3.7, -1.0);
      cradleRight.rotation.set(0.18, -0.22, Math.PI * 0.82);

      // 完整保留：哥伦比娅的珍珠白小弯月床（“猫爬架”）
      const moonBed = new THREE.Mesh(
        new THREE.TorusGeometry(1.48, 0.22, 10, 28, Math.PI * 1.08),
        moonBedMat
      );
      moonBed.position.set(2.35, 3.65, -0.35);
      moonBed.rotation.z = Math.PI * 0.96;

      this.northArchGroup.add(
        haloBack, haloInner, this.grandMoonRing, this.grandMoonInner, this.grandMoonThird,
        moonCore, cradleMain, cradleLeft, cradleRight, moonBed
      );

      // 7) 左侧天然弧形石拱桥 + 桥洞下双层小新月雕塑
      const bridgeGroup = new THREE.Group();
      bridgeGroup.position.set(-25.5, 0, 9.2);
      bridgeGroup.rotation.y = 0.28;
      const hornGeo = createOrganicRockGeometry(1, 2);
      const leftHornParts = [
        [-4.8, 1.2, 0, 3.2, 2.2, 2.8, -0.28],
        [-3.2, 3.0, 0, 2.6, 1.6, 2.2, -0.58],
        [-1.3, 4.1, 0, 2.2, 1.1, 1.8, -0.95]
      ];
      const rightHornParts = [
        [4.5, 1.1, 0.2, 2.9, 2.1, 2.6, 0.30],
        [3.1, 2.8, 0.2, 2.3, 1.4, 2.0, 0.62],
        [1.5, 3.8, 0.2, 1.9, 1.0, 1.6, 1.02]
      ];
      for (const [bx, by, bz, sx, sy, sz, rz] of leftHornParts.concat(rightHornParts)) {
        const part = new THREE.Mesh(hornGeo, rockMat);
        part.position.set(bx, by, bz);
        part.scale.set(sx, sy, sz);
        part.rotation.z = rz;
        bridgeGroup.add(part);
      }
      const archMoonOuter = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.22, 10, 28, Math.PI * 1.42), pearlRingMat);
      archMoonOuter.position.set(0.1, 1.95, 0.35);
      archMoonOuter.rotation.z = 0.92;
      const archMoonInner = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.14, 8, 22, Math.PI * 1.35), innerRingMat);
      archMoonInner.position.set(0.1, 1.95, 0.5);
      archMoonInner.rotation.z = -1.2;
      bridgeGroup.add(archMoonOuter, archMoonInner);
      this.northArchGroup.add(bridgeGroup);

      // 8) 两侧高耸斜向洞窟岩壁群（包裹整个庭院背景）
      const cliffSpecs = [
        [-42, 7.5, 3.5, 12.0, 18.5, 8.2, 0.28, -0.44, true],
        [-34, 4.2, 1.8, 8.5, 12.5, 6.2, 0.18, -0.52, false],
        [-48, 11.0, 12.0, 11.0, 20.0, 9.5, 0.42, -0.36, true],
        [-46, 5.5, 22.0, 9.5, 14.0, 8.0, 0.22, -0.48, false],
        [-22, 9.8, -4.5, 9.0, 15.0, 6.5, -0.15, -0.62, true],
        [42, 8.0, 3.2, 12.5, 19.5, 8.5, -0.26, 0.42, true],
        [34, 4.4, 1.4, 8.8, 13.0, 6.5, -0.18, 0.50, false],
        [49, 11.5, 12.5, 11.5, 21.0, 9.8, -0.38, 0.34, true],
        [46, 5.8, 22.5, 9.8, 14.5, 8.2, -0.22, 0.46, false],
        [23, 10.0, -4.2, 9.2, 15.5, 6.8, 0.14, 0.60, true],
        [-14, 14.5, -7.5, 14.0, 9.0, 6.0, 0.12, -0.25, true],
        [15, 14.8, -7.2, 14.5, 9.2, 6.2, -0.12, 0.28, true]
      ];
      for (const [cx, cy, cz, sx, sy, sz, ry, rz, isDark] of cliffSpecs) {
        const rock = new THREE.Mesh(hornGeo, isDark ? rockDarkMat : rockMat);
        rock.position.set(cx, cy, cz);
        rock.scale.set(sx, sy, sz);
        rock.rotation.set(0.12, ry, rz);
        this.northArchGroup.add(rock);
      }

      // 9) 远景 4 处小型发光新月石雕剪影
      const miniCrescentGeo = new THREE.TorusGeometry(1.45, 0.22, 8, 24, Math.PI * 1.45);
      for (const [mx, my, mz, rz, sc] of [
        [-16.8, 2.0, 1.6, 0.9, 1.0],
        [15.8, 2.3, 0.8, -0.8, 1.08],
        [-31.2, 2.8, -1.2, 0.65, 0.88],
        [29.5, 3.0, -0.4, -0.95, 0.92]
      ]) {
        const mc = new THREE.Mesh(miniCrescentGeo, pearlRingMat);
        mc.position.set(mx, my, mz);
        mc.rotation.z = rz;
        mc.scale.setScalar(sc);
        this.northArchGroup.add(mc);
      }

      // 9.5) 东西两侧中景残破月石弧墙与低矮新月石拱（延续洞窟遗迹纵深）
      const sideRuins = [
        { x: -37.4, z: -2.6, rotY: 0.24, flip: 1 },
        { x: 37.4, z: -1.4, rotY: -0.24, flip: -1 }
      ];
      for (const r of sideRuins) {
        const ruin = new THREE.Group();
        ruin.position.set(r.x, 0, r.z);
        ruin.rotation.y = r.rotY;
        const baseWall = new THREE.Mesh(hornGeo, rockMat);
        baseWall.position.set(0, 1.1, 0);
        baseWall.scale.set(2.4, 2.2, 6.2);
        baseWall.rotation.set(0.08, 0.14 * r.flip, -0.18 * r.flip);
        const wingN = new THREE.Mesh(hornGeo, rockDarkMat);
        wingN.position.set(r.flip * 1.1, 2.6, -4.8);
        wingN.scale.set(2.1, 3.6, 2.8);
        wingN.rotation.set(0.22, 0.2 * r.flip, -0.35 * r.flip);
        const wingS = new THREE.Mesh(hornGeo, rockMat);
        wingS.position.set(r.flip * 0.6, 1.6, 5.2);
        wingS.scale.set(1.9, 2.1, 2.6);
        wingS.rotation.set(-0.18, -0.15 * r.flip, -0.22 * r.flip);
        const ruinMoon = new THREE.Mesh(
          new THREE.TorusGeometry(2.6, 0.24, 10, 32, Math.PI * 1.18),
          pearlRingMat
        );
        ruinMoon.position.set(r.flip * 1.4, 2.2, -0.8);
        ruinMoon.rotation.set(0.1, Math.PI * 0.5, 0.36 * r.flip);
        const ruinInner = new THREE.Mesh(
          new THREE.TorusGeometry(1.6, 0.14, 8, 24, Math.PI * 1.08),
          innerRingMat
        );
        ruinInner.position.set(r.flip * 1.55, 2.1, -0.8);
        ruinInner.rotation.set(-0.12, Math.PI * 0.5, -0.62 * r.flip);
        ruin.add(baseWall, wingN, wingS, ruinMoon, ruinInner);
        this.scene.add(ruin);
      }

      // 9.8) 斜射丁达尔月光光柱（6 道柔和渐变 Additive 光束，缓慢呼吸）
      const beamTex = createTyndallBeamTexture();
      const beamGeo = new THREE.PlaneGeometry(1, 1);
      this.moonBeams = [];
      const beamSpecs = [
        { x: -12.0, y: 15.5, z: -20.5, w: 7.5, h: 32, rz: -0.34, ry: 0.18, op: 0.105, tint: 0xbae6fd, spd: 0.55, ph: 0.2 },
        { x: 0.0, y: 16.5, z: -22.8, w: 11.5, h: 34, rz: -0.28, ry: 0.0, op: 0.12, tint: 0xe0f2fe, spd: 0.42, ph: 1.4 },
        { x: 13.5, y: 15.2, z: -19.5, w: 7.2, h: 31, rz: -0.38, ry: -0.22, op: 0.095, tint: 0xc4b5fd, spd: 0.62, ph: 2.5 },
        { x: -29.0, y: 14.5, z: -10.5, w: 6.4, h: 29, rz: -0.36, ry: 0.45, op: 0.082, tint: 0x93c5fd, spd: 0.50, ph: 3.1 },
        { x: 30.5, y: 14.2, z: -6.5, w: 6.8, h: 29, rz: -0.40, ry: -0.42, op: 0.085, tint: 0xddd6fe, spd: 0.48, ph: 4.3 },
        { x: -31.5, y: 13.8, z: 3.8, w: 5.8, h: 27, rz: -0.32, ry: 0.52, op: 0.072, tint: 0xbae6fd, spd: 0.58, ph: 5.0 }
      ];
      for (const b of beamSpecs) {
        const bMat = new THREE.MeshBasicMaterial({
          map: beamTex, color: b.tint, transparent: true, opacity: b.op,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
        });
        bMat.userData.outlineParameters = noOutline;
        const bm = new THREE.Mesh(beamGeo, bMat);
        bm.position.set(b.x, b.y, b.z);
        bm.scale.set(b.w, b.h, 1);
        bm.rotation.set(0.08, b.ry, b.rz);
        this.scene.add(bm);
        this.moonBeams.push({ mat: bMat, baseOpacity: b.op, speed: b.spd, phase: b.ph });
      }

      // 10) 成串淡紫发光垂藤（Canvas 纹理交叉面片，随风轻柔摆动）
      const vineTex = createHangingVineTexture();
      const vineMat = new THREE.MeshBasicMaterial({
        map: vineTex, transparent: true, alphaTest: 0.06,
        side: THREE.DoubleSide, depthWrite: false, opacity: 0.88
      });
      vineMat.userData.outlineParameters = noOutline;
      this.hangingVines = [];
      const vineCount = this.isMobile ? 16 : 22;
      const vineGeo = new THREE.PlaneGeometry(1, 1);
      vineGeo.translate(0, -0.5, 0); // 以顶部为旋转枢轴
      for (let i = 0; i < vineCount; i++) {
        const frac = i / Math.max(1, vineCount - 1);
        const angle = -0.85 + frac * 1.7;
        const vx = Math.sin(angle) * 38.0 + (Math.sin(i * 3.7) * 2.5);
        const vz = 4.0 + Math.abs(Math.sin(angle)) * 18.0 - 2.0;
        // 中央圣环正前方留出开阔视野
        if (Math.abs(vx) < 9.5 && vz < 8.0) continue;
        const vy = 15.8 + (i % 4) * 1.65;
        const vw = 2.6 + (i % 3) * 0.82;
        const vh = 6.8 + (i % 5) * 1.45;
        const vg = new THREE.Group();
        vg.position.set(vx, vy, vz);
        const p1 = new THREE.Mesh(vineGeo, vineMat);
        p1.scale.set(vw, vh, 1);
        const p2 = new THREE.Mesh(vineGeo, vineMat);
        p2.scale.set(vw * 0.88, vh * 0.94, 1);
        p2.rotation.y = Math.PI * 0.5;
        vg.add(p1, p2);
        this.northArchGroup.add(vg);
        this.hangingVines.push({ group: vg, phase: i * 0.73, baseRotY: (i % 5) * 0.4 });
      }
      this.scene.add(this.northArchGroup);

      // 11) 贴地幽蓝/淡紫柔雾面片（12 张低透明水平薄雾，缓慢水平漂移不遮挡角色）
      const mistTex = createSoftMistTexture();
      const mistGeo = new THREE.PlaneGeometry(1, 1);
      mistGeo.rotateX(-Math.PI * 0.5);
      this.mistPlanes = [];
      const mistCount = 12;
      for (let i = 0; i < mistCount; i++) {
        const mMat = new THREE.MeshBasicMaterial({
          map: mistTex, transparent: true,
          opacity: 0.08 + (i % 3) * 0.022,
          depthWrite: false, side: THREE.DoubleSide
        });
        mMat.userData.outlineParameters = noOutline;
        const m = new THREE.Mesh(mistGeo, mMat);
        const mx = ((i % 4) - 1.5) * 18 + Math.sin(i * 2.1) * 5;
        const mz = (Math.floor(i / 4) - 1) * 16 + Math.cos(i * 1.7) * 4;
        const my = 0.38 + (i % 3) * 0.36;
        const ms = 17 + (i % 4) * 3.2;
        m.position.set(mx, my, mz);
        m.scale.set(ms * 1.25, 1, ms * 0.9);
        this.scene.add(m);
        this.mistPlanes.push({
          mesh: m,
          baseX: mx,
          amp: 2.2 + (i % 3) * 0.9,
          speed: 0.14 + (i % 4) * 0.04,
          phase: i * 1.15
        });
      }

      // 12) 远景星光 + 近景缓慢上浮的冰蓝/暖白月灵光点
      const starCount = 320;
      const starPos = new Float32Array(starCount * 3);
      for (let i = 0; i < starCount; i++) {
        starPos[i * 3] = (Math.random() - 0.5) * 170;
        starPos[i * 3 + 1] = 8 + Math.random() * 28;
        starPos[i * 3 + 2] = -38 + Math.random() * 90;
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      const starMat = new THREE.PointsMaterial({ color: 0xbae6fd, size: 0.36, transparent: true, opacity: 0.68 });
      this.starField = new THREE.Points(starGeo, starMat);
      this.scene.add(this.starField);

      const moteCount = this.isMobile ? 90 : 160;
      const motePos = new Float32Array(moteCount * 3);
      const moteCol = new Float32Array(moteCount * 3);
      this.moteSpeeds = new Float32Array(moteCount);
      const cBlue = new THREE.Color(0x7dd3fc);
      const cWarm = new THREE.Color(0xfef3c7);
      for (let i = 0; i < moteCount; i++) {
        motePos[i * 3] = (Math.random() - 0.5) * 76;
        motePos[i * 3 + 1] = 0.4 + Math.random() * 7.6;
        motePos[i * 3 + 2] = (Math.random() - 0.5) * 48;
        this.moteSpeeds[i] = 0.25 + Math.random() * 0.48;
        const pick = i % 3 === 0 ? cWarm : cBlue;
        moteCol[i * 3] = pick.r;
        moteCol[i * 3 + 1] = pick.g;
        moteCol[i * 3 + 2] = pick.b;
      }
      const moteGeo = new THREE.BufferGeometry();
      moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
      moteGeo.setAttribute('color', new THREE.BufferAttribute(moteCol, 3));
      const moteMat = new THREE.PointsMaterial({
        size: 0.28, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false
      });
      this.spiritMotes = new THREE.Points(moteGeo, moteMat);
      this.scene.add(this.spiritMotes);
    }

    addFlowerCluster(cx, cz, count = 6, spread = 1.6, hMin = 0.30, hMax = 0.68, scaleMin = 0.8, scaleMax = 1.25, minRadius = 0.0) {
      if (!this.flowerStemInst || !this.flowerCupInst || !this.flowerCoreInst) return;
      const d = this.flowerDummy;
      for (let i = 0; i < count; i++) {
        if (this.flowerCount >= this.maxFlowers) return;
        const idx = this.flowerCount++;
        const ang = (i * 2.39996) + (cx * 0.37 + cz * 0.23);
        const rFrac = Math.sqrt((i + 0.5) / Math.max(1, count));
        const dist = minRadius + rFrac * Math.max(0.25, spread - minRadius);
        const px = cx + Math.cos(ang) * dist;
        const pz = cz + Math.sin(ang) * dist;
        const rand = (Math.sin(idx * 12.9898 + cx) * 43758.5453) % 1;
        const u = Math.abs(rand);
        const h = hMin + u * (hMax - hMin);
        const sc = scaleMin + ((u * 7.13) % 1) * (scaleMax - scaleMin);

        // 花茎
        d.position.set(px, h * 0.5, pz);
        d.rotation.set(0, ang, 0);
        d.scale.set(sc * 0.9, h, sc * 0.9);
        d.updateMatrix();
        this.flowerStemInst.setMatrixAt(idx, d.matrix);

        // 敞口荧光喇叭花冠
        d.position.set(px, h + 0.07 * sc, pz);
        d.rotation.set((u - 0.5) * 0.34, ang, (((u * 3.7) % 1) - 0.5) * 0.34);
        d.scale.setScalar(sc);
        d.updateMatrix();
        this.flowerCupInst.setMatrixAt(idx, d.matrix);

        // 亮白花芯
        d.position.set(px, h + 0.055 * sc, pz);
        d.rotation.set(0, 0, 0);
        d.scale.setScalar(sc);
        d.updateMatrix();
        this.flowerCoreInst.setMatrixAt(idx, d.matrix);
      }
    }

    commitFlowerInstances() {
      if (!this.flowerStemInst || !this.flowerCupInst || !this.flowerCoreInst) return;
      this.flowerStemInst.count = this.flowerCount;
      this.flowerCupInst.count = this.flowerCount;
      this.flowerCoreInst.count = this.flowerCount;
      this.flowerStemInst.instanceMatrix.needsUpdate = true;
      this.flowerCupInst.instanceMatrix.needsUpdate = true;
      this.flowerCoreInst.instanceMatrix.needsUpdate = true;
    }

    syncObstacles(obstacles) {
      if (this.clockworkPillars) return;
      this.clockworkPillars = [];
      const noOutline = { visible: false };
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0x3b4875, roughness: 0.78, metalness: 0.14 });
      const baseMat = new THREE.MeshStandardMaterial({ color: 0x263156, roughness: 0.86, metalness: 0.1 });
      const ringMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, emissive: 0x60a5fa, emissiveIntensity: 0.72, roughness: 0.22, metalness: 0.45 });
      const coreMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfde68a, emissiveIntensity: 1.15, roughness: 0.15 });
      ringMat.userData.outlineParameters = noOutline;
      coreMat.userData.outlineParameters = noOutline;

      for (const obs of obstacles) {
        const p3 = worldTo3D(obs.x, obs.y);
        const r3 = obs.r / PX_PER_UNIT;
        const g = new THREE.Group();
        g.position.set(p3.x, 0, p3.z);

        // 银月石底座
        const base = new THREE.Mesh(new THREE.CylinderGeometry(r3 * 0.98, r3 * 1.1, 0.5, 16), baseMat);
        base.position.y = 0.25;
        base.castShadow = true;
        base.receiveShadow = true;

        // 古月雕纹柱身
        const col = new THREE.Mesh(new THREE.CylinderGeometry(r3 * 0.7, r3 * 0.82, 2.35, 16), stoneMat);
        col.position.y = 1.62;
        col.castShadow = true;
        col.receiveShadow = true;

        // 悬浮虹彩新月光环
        const gearRing = new THREE.Group();
        gearRing.position.y = 3.25;
        const crescent = new THREE.Mesh(new THREE.TorusGeometry(r3 * 0.86, 0.1, 10, 32, Math.PI * 1.5), ringMat);
        crescent.rotation.x = Math.PI * 0.35;
        gearRing.add(crescent);
        const moonHaloMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.82 });
        moonHaloMat.userData.outlineParameters = noOutline;
        const moonHalo = new THREE.Mesh(new THREE.TorusGeometry(r3 * 0.62, 0.045, 8, 28), moonHaloMat);
        moonHalo.rotation.x = -Math.PI * 0.35;
        gearRing.add(moonHalo);

        // 月珠核心
        const crystal = new THREE.Mesh(new THREE.SphereGeometry(r3 * 0.32, 16, 12), coreMat);
        crystal.position.y = 3.35;
        crystal.castShadow = true;

        g.add(base, col, gearRing, crystal);
        this.scene.add(g);
        this.clockworkPillars.push({ group: g, gearRing, crystal, spin: obs.spin || 0.4 });

        // 在石柱脚下围绕一圈低矮发光祈月花（让绕柱追逐也频繁拖出紫色水痕）
        this.addFlowerCluster(p3.x, p3.z, this.isMobile ? 12 : 20, r3 + 1.85, 0.24, 0.48, 0.78, 1.15, r3 + 0.28);
      }
      this.commitFlowerInstances();
    }

    initDynamicVFX() {
      // 极星辉域 3D 光幕
      this.domainGroup = new THREE.Group();
      this.domainGroup.visible = false;
      this.domainFloor = new THREE.Mesh(
        new THREE.CircleGeometry(1, 48),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.19, depthWrite: false })
      );
      this.domainFloor.rotation.x = -Math.PI * 0.5;
      this.domainFloor.position.y = 0.05;

      this.domainWall = new THREE.Mesh(
        new THREE.CylinderGeometry(1, 1, 2.2, 48, 1, true),
        new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
      );
      this.domainWall.position.y = 1.1;

      this.domainRingOuter = new THREE.Mesh(
        new THREE.RingGeometry(0.975, 1.0, 64),
        new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
      );
      this.domainRingOuter.rotation.x = -Math.PI * 0.5;
      this.domainRingOuter.position.y = 0.08;

      this.domainGroup.add(this.domainFloor, this.domainWall, this.domainRingOuter);
      this.scene.add(this.domainGroup);

      // 哥伦比娅眩晕 3D 星环
      this.stunStarsGroup = new THREE.Group();
      this.stunStarsGroup.visible = false;
      const stunStarMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      for (let i = 0; i < 4; i++) {
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), stunStarMat);
        const ang = (i * Math.PI * 2) / 4;
        star.position.set(Math.cos(ang) * 0.85, 0, Math.sin(ang) * 0.85);
        this.stunStarsGroup.add(star);
      }
      this.scene.add(this.stunStarsGroup);

      // 双生月距力传送门（A / B）
      this.portalA = this.createPortalMesh(0xc084fc);
      this.portalB = this.createPortalMesh(0xf472b6);
      this.portalA.visible = false;
      this.portalB.visible = false;
      this.scene.add(this.portalA, this.portalB);

      // 伏击月距跃迁门目标圈与引导光束
      this.ambushTarget = new THREE.Group();
      this.ambushTarget.visible = false;
      const ambRing = new THREE.Mesh(
        new THREE.RingGeometry(0.9, 1.25, 36),
        new THREE.MeshBasicMaterial({ color: 0xf472b6, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false })
      );
      ambRing.rotation.x = -Math.PI * 0.5;
      ambRing.position.y = 0.07;
      this.ambushArch = this.createPortalMesh(0xe879f9);
      this.ambushArch.scale.setScalar(0.85);
      this.ambushTarget.add(ambRing, this.ambushArch);
      this.scene.add(this.ambushTarget);

      const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
      this.ambushLine = new THREE.Line(
        lineGeo,
        new THREE.LineBasicMaterial({ color: 0xf472b6, transparent: true, opacity: 0.72 })
      );
      this.ambushLine.visible = false;
      this.scene.add(this.ambushLine);

      // 鼠标拖拽引导光点
      this.pointerMarker = new THREE.Mesh(
        new THREE.RingGeometry(0.28, 0.42, 24),
        new THREE.MeshBasicMaterial({ color: 0xffe39f, side: THREE.DoubleSide, transparent: true, opacity: 0.75, depthWrite: false })
      );
      this.pointerMarker.rotation.x = -Math.PI * 0.5;
      this.pointerMarker.position.y = 0.08;
      this.pointerMarker.visible = false;
      this.scene.add(this.pointerMarker);

      // 移植 test.html 同款 3D 半透明青蓝立体剪影残影池
      const ghostGeo = new THREE.CylinderGeometry(0.42, 0.56, 2.35, 10);
      for (let i = 0; i < 16; i++) {
        const ghost = new THREE.Mesh(
          ghostGeo,
          new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
        );
        ghost.visible = false;
        this.scene.add(ghost);
        this.afterimagePool.push(ghost);
      }

      // 动态容器组与特效对象池（消除每帧 new/dispose 微卡顿）
      this.pickupGroup = new THREE.Group();
      this.trapGroup = new THREE.Group();
      this.spiritGroup = new THREE.Group();
      this.fxGroup = new THREE.Group();
      this.scene.add(this.pickupGroup, this.trapGroup, this.spiritGroup, this.fxGroup);

      const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 10);
      for (let i = 0; i < 6; i++) {
        const mesh = new THREE.Mesh(
          beamGeo,
          new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        mesh.visible = false;
        this.fxGroup.add(mesh);
        this.beamPool.push(mesh);
      }

      const waveGeo = new THREE.RingGeometry(0.86, 1.0, 48);
      for (let i = 0; i < 12; i++) {
        const mesh = new THREE.Mesh(
          waveGeo,
          new THREE.MeshBasicMaterial({ color: 0x7dd3fc, side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
        );
        mesh.rotation.x = -Math.PI * 0.5;
        mesh.visible = false;
        this.fxGroup.add(mesh);
        this.wavePool.push(mesh);
      }

      this._sparkGeo = new THREE.OctahedronGeometry(0.16, 0);
      for (let i = 0; i < 96; i++) {
        const mesh = new THREE.Mesh(
          this._sparkGeo,
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        mesh.visible = false;
        this.fxGroup.add(mesh);
        this.particlePool.push(mesh);
      }
    }

    createPortalMesh(colorHex) {
      const g = new THREE.Group();
      const outer = new THREE.Mesh(
        new THREE.TorusGeometry(1.15, 0.12, 12, 32),
        new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 })
      );
      outer.position.y = 1.65;
      const inner = new THREE.Mesh(
        new THREE.CircleGeometry(1.06, 32),
        new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
      );
      inner.position.y = 1.65;
      const floor = new THREE.Mesh(
        new THREE.RingGeometry(0.65, 1.15, 32),
        new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false })
      );
      floor.rotation.x = -Math.PI * 0.5;
      floor.position.y = 0.06;
      g.add(outer, inner, floor);
      g.userData = { outer, inner };
      return g;
    }

    initModels() {
      // 先创建脚底光环和占位立牌（保证模型加载瞬间画面就完整可玩！）
      ['sandrone', 'columbina'].forEach((id) => {
        this.actors[id] = this.createActorContainer(id);
        this.scene.add(this.actors[id].root);
      });

      if (typeof THREE.MMDLoader !== 'function' || typeof MMDParser === 'undefined' || typeof THREE.MMDToonShader === 'undefined') {
        if (this.onLoadStatus) {
          this.onLoadStatus({ done: true, pmx: false, text: '未检测到 MMDLoader/MMDToonShader，已降级为立绘立牌模式' });
        }
        return;
      }

      // 为每位角色创建独立 LoadingManager，精准监听该模型全部贴图加载完成后再一次性显示（杜绝黑模闪现）
      ['sandrone', 'columbina'].forEach((id) => {
        const cfg = MODEL_MANIFEST[id];
        const safeUrl = encodeURI(cfg.pmx);
        const manager = new THREE.LoadingManager();
        const tracker = { texturesLoaded: false, reveal: null, loadedItems: 0, totalItems: 0 };

        // 将 PMX 内可能存在的 Windows 反斜杠统一转为正斜杠
        manager.setURLModifier((url) => url.replace(/\\/g, '/').replace(/%5C/gi, '/'));
        manager.onProgress = (_url, loaded, total) => {
          tracker.loadedItems = loaded;
          tracker.totalItems = total;
          if (this.loadStatus[id].state === 'loading' && total > 0) {
            const texPct = Math.round((loaded / total) * 100);
            this.loadStatus[id].pct = Math.max(this.loadStatus[id].pct, Math.min(99, texPct));
            this.loadStatus[id].decoding = true;
            this.notifyProgress();
          }
        };
        manager.onLoad = () => {
          tracker.texturesLoaded = true;
          if (tracker.reveal) tracker.reveal();
        };

        const loader = new THREE.MMDLoader(manager);
        loader.load(
          safeUrl,
          (mesh) => {
            this.attachPMXModel(id, mesh, cfg, tracker);
          },
          (xhr) => {
            if (xhr.lengthComputable && xhr.total > 0) {
              this.loadStatus[id].pct = Math.min(82, Math.round((xhr.loaded / xhr.total) * 82));
              this.notifyProgress();
            }
          },
          (err) => {
            console.warn(`[3D] 加载 ${id} PMX 模型失败，已回退为立绘立牌:`, err);
            this.loadStatus[id].state = 'fallback';
            this.loadStatus[id].isPMX = false;
            this.notifyProgress();
          }
        );
      });

      // 异步预加载桑多涅专属奖励道具：真实官方 凳子.pmx (Marionette_Chair)
      const benchPath = MODEL_MANIFEST.sandrone && MODEL_MANIFEST.sandrone.benchPmx;
      if (benchPath) {
        const benchManager = new THREE.LoadingManager();
        benchManager.setURLModifier((url) => url.replace(/\\/g, '/').replace(/%5C/gi, '/'));
        const benchLoader = new THREE.MMDLoader(benchManager);
        benchLoader.load(
          encodeURI(benchPath),
          (mesh) => this.attachSandroneBench(mesh),
          undefined,
          (err) => console.warn('[3D] 预加载 凳子.pmx 失败:', err)
        );
      }
    }

    attachSandroneBench(mesh) {
      const sandActor = this.actors.sandrone;
      if (!sandActor || !sandActor.benchGroup) return;

      // 按与桑多涅相同的官方比例缩放 (3.35 / 20.40 ≈ 0.1642)
      const benchScale = MODEL_MANIFEST.sandrone.targetHeight / 20.40;
      mesh.scale.setScalar(benchScale);
      // 底部尖端悬浮离地 ~0.33m，绯红丝绒坐垫顶面在 y≈1.27m 恰好承托坐姿臀部
      mesh.position.y = 0.80;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;

      const maxAniso = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
      const rimColor = new THREE.Color(0x9be7ff);
      const origMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const stdMats = origMats.map((orig) => {
        if (!orig) return orig;
        const tex = orig.map || null;
        if (tex) {
          tex.encoding = THREE.sRGBEncoding;
          tex.anisotropy = maxAniso;
          tex.generateMipmaps = true;
        }
        const std = new THREE.MeshStandardMaterial({
          name: orig.name || '',
          map: tex,
          color: 0xffffff,
          roughness: 0.45,
          metalness: 0.25,
          side: THREE.DoubleSide
        });
        std.onBeforeCompile = (shader) => {
          shader.uniforms.uRimColor = { value: rimColor };
          shader.uniforms.uRimStrength = { value: 0.36 };
          shader.fragmentShader =
            'uniform vec3 uRimColor;\nuniform float uRimStrength;\n' +
            shader.fragmentShader.replace(
              '#include <dithering_fragment>',
              `float _rimDot = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
               float _rimPow = pow(1.0 - _rimDot, 2.4);
               gl_FragColor.rgb += uRimColor * _rimPow * uRimStrength;
               #include <dithering_fragment>`
            );
        };
        std.customProgramCacheKey = () => 'silvermoon-bench-rim';
        return std;
      });
      mesh.material = Array.isArray(mesh.material) ? stdMats : stdMats[0];

      const benchBones = {};
      if (mesh.skeleton && mesh.skeleton.bones) {
        for (const b of mesh.skeleton.bones) {
          if (b.name === 'Bone_GearAll01_M' || b.name === 'Bone_GearA01_L' || b.name === 'Bone_GearA01_R') {
            benchBones[b.name] = { bone: b, baseQuat: b.quaternion.clone() };
          }
        }
      }
      sandActor.benchMesh = mesh;
      sandActor.benchBones = benchBones;
      sandActor.benchGroup.add(mesh);
    }

    createActorContainer(id) {
      const cfg = MODEL_MANIFEST[id];
      const root = new THREE.Group();

      // 脚底属性光环（Additive 增强阴影中的可见度，一眼锁定双方）
      const ringHex = id === 'sandrone' ? 'rgba(125, 211, 252, 0.92)' : 'rgba(244, 114, 182, 0.94)';
      const outerHex = id === 'sandrone' ? 'rgba(56, 189, 248, 0.34)' : 'rgba(216, 180, 254, 0.34)';
      const ringTex = createGlowRingTexture(ringHex, outerHex);
      const baseRing = new THREE.Mesh(
        new THREE.PlaneGeometry(2.55, 2.55),
        new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, depthWrite: false, opacity: 0.95, blending: THREE.AdditiveBlending })
      );
      baseRing.rotation.x = -Math.PI * 0.5;
      baseRing.position.y = 0.045;
      root.add(baseRing);

      // 桑多涅专属：极淡虚线磁铁拾取环（视觉对齐脚底环外扩 3m ≈ 4.05 3D 单位）
      let magnetRing = null;
      if (id === 'sandrone') {
        const magnetTex = createMagnetRingTexture();
        magnetRing = new THREE.Mesh(
          new THREE.PlaneGeometry(8.5, 8.5),
          new THREE.MeshBasicMaterial({
            map: magnetTex,
            transparent: true,
            opacity: 0.45,
            depthWrite: false,
            blending: THREE.AdditiveBlending
          })
        );
        magnetRing.rotation.x = -Math.PI * 0.5;
        magnetRing.position.y = 0.04;
        root.add(magnetRing);
      }

      // 扎实的径向渐变深色接触阴影，消除“飘在地上”的塑料感
      if (!this.contactShadowTex) this.contactShadowTex = createContactShadowTexture();
      const shadowDisk = new THREE.Mesh(
        new THREE.PlaneGeometry(id === 'columbina' ? 2.15 : 1.95, id === 'columbina' ? 2.15 : 1.95),
        new THREE.MeshBasicMaterial({ map: this.contactShadowTex, transparent: true, opacity: id === 'columbina' ? 0.5 : 0.78, depthWrite: false })
      );
      shadowDisk.rotation.x = -Math.PI * 0.5;
      shadowDisk.position.y = 0.035;
      root.add(shadowDisk);

      // 占位/降级 3D 亚克力立牌
      const standeeGroup = new THREE.Group();
      const texLoader = new THREE.TextureLoader();
      const tex = texLoader.load(cfg.fallbackImg);
      tex.encoding = THREE.sRGBEncoding;
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 2.9), mat);
      plane.position.y = 1.5 + cfg.yOffset * 0.5;
      standeeGroup.add(plane);
      root.add(standeeGroup);

      // 桑多涅专属：奖励时间「发条浮环（凳子.pmx）」容器 + 实机斜向星轨 + 金色剩余时间弧条
      let benchGroup = null;
      let benchOrbit = null;
      let benchGauge = null;
      if (id === 'sandrone') {
        benchGroup = new THREE.Group();
        benchGroup.visible = false;

        // 1) 斜向青蓝双线星轨光环 + 3 颗绕轨亮白星点（还原实机图一 & 图二）
        benchOrbit = new THREE.Group();
        benchOrbit.position.y = 1.65;
        benchOrbit.rotation.set(0.45, 0.12, -0.58);
        const orbitRing1 = new THREE.Mesh(
          new THREE.TorusGeometry(1.42, 0.022, 8, 64),
          new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        const orbitRing2 = new THREE.Mesh(
          new THREE.TorusGeometry(1.50, 0.013, 8, 64),
          new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        benchOrbit.add(orbitRing1, orbitRing2);
        const starGeo = new THREE.SphereGeometry(0.065, 10, 10);
        const starMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
        for (let i = 0; i < 3; i++) {
          const ang = (i * Math.PI * 2) / 3;
          const star = new THREE.Mesh(starGeo, starMat);
          star.position.set(Math.cos(ang) * 1.42, Math.sin(ang) * 1.42, 0);
          benchOrbit.add(star);
        }
        benchGroup.add(benchOrbit);

        // 2) 右侧弯曲金色弧形剩余时间条（还原实机耐力弧条，12 段实时递减）
        benchGauge = [];
        const gaugeCount = 12;
        const segGeo = new THREE.BoxGeometry(0.055, 0.13, 0.045);
        for (let i = 0; i < gaugeCount; i++) {
          const frac = i / (gaugeCount - 1);
          const ang = -0.62 + frac * 1.24;
          const segMat = new THREE.MeshBasicMaterial({
            color: i < 3 ? 0xf59e0b : 0xfde047,
            transparent: true,
            opacity: 0.92,
            depthWrite: false
          });
          const seg = new THREE.Mesh(segGeo, segMat);
          seg.position.set(Math.cos(ang) * 1.38, 1.55 + Math.sin(ang) * 1.02, 0.18);
          seg.rotation.z = ang * 0.72;
          benchGroup.add(seg);
          benchGauge.push(seg);
        }
        root.add(benchGroup);
      }

      return {
        id,
        root,
        baseRing,
        magnetRing,
        shadowDisk,
        standeeGroup,
        benchGroup,
        benchOrbit,
        benchGauge,
        benchMesh: null,
        benchBones: {},
        benchGearAngle: 0,
        modelWrap: null,
        pmxMesh: null,
        isRevealed: false,
        bones: {},
        facingAngle: id === 'sandrone' ? Math.PI * 0.5 : -Math.PI * 0.5
      };
    }

    attachPMXModel(id, mesh, cfg, tracker) {
      const actor = this.actors[id];
      if (!actor) return;

      // 依据真实 bboxY 自动缩放归一化身高
      mesh.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(mesh);
      const height = Math.max(0.1, box.max.y - box.min.y);
      const scale = cfg.targetHeight / height;
      mesh.scale.setScalar(scale);
      mesh.position.y = -box.min.y * scale;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;

      // 限制各向异性过滤 <= 4，保留 mipmap 轻量化采样
      const maxAniso = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
      const texSlots = ['map', 'gradientMap', 'toonMap', 'normalMap', 'emissiveMap', 'specularMap', 'alphaMap', 'roughnessMap', 'metalnessMap', 'envMap'];
      const uniqueTextures = new Set();

      // 方案 A：升级为 MeshStandardMaterial + Fresnel 冷白/浅蓝边缘光，拉开立体光影层次
      const rimColor = id === 'sandrone' ? new THREE.Color(0xcceeff) : new THREE.Color(0xe5d4ff);
      const origMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const stdMats = origMats.map((orig) => {
        if (!orig) return orig;
        const opacity = typeof orig.opacity === 'number' ? orig.opacity : 1.0;
        const isCutout = Boolean(orig.transparent || opacity < 0.999);
        const tex = orig.map || null;
        if (tex) tex.encoding = THREE.sRGBEncoding;

        for (const slot of texSlots) {
          const t = orig[slot];
          if (t && t.isTexture) {
            t.anisotropy = maxAniso;
            t.generateMipmaps = true;
            uniqueTextures.add(t);
          }
        }

        const baseColor = (orig.color && orig.color.isColor)
          ? orig.color.clone()
          : (orig.uniforms && orig.uniforms.diffuse && orig.uniforms.diffuse.value && orig.uniforms.diffuse.value.isColor)
            ? orig.uniforms.diffuse.value.clone()
            : new THREE.Color(0xffffff);

        const std = new THREE.MeshStandardMaterial({
          name: orig.name || '',
          map: tex,
          color: baseColor,
          transparent: isCutout,
          opacity,
          alphaTest: isCutout ? (opacity >= 0.85 ? 0.35 : 0.02) : 0,
          roughness: 0.65,
          metalness: 0.05,
          side: THREE.DoubleSide
        });
        // 保留 OutlineEffect 所需的原 PMD/PMX 描边参数
        if (orig.userData && orig.userData.outlineParameters) {
          std.userData.outlineParameters = Object.assign({}, orig.userData.outlineParameters);
        }
        // 注入柔和的冷白/浅蓝 Fresnel Rim Light，使角色从银月之庭中跃然而出
        std.onBeforeCompile = (shader) => {
          shader.uniforms.uRimColor = { value: rimColor };
          shader.uniforms.uRimStrength = { value: 0.42 };
          shader.fragmentShader =
            'uniform vec3 uRimColor;\nuniform float uRimStrength;\n' +
            shader.fragmentShader.replace(
              '#include <dithering_fragment>',
              `float _rimDot = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
               float _rimPow = pow(1.0 - _rimDot, 2.6);
               gl_FragColor.rgb += uRimColor * _rimPow * uRimStrength;
               #include <dithering_fragment>`
            );
        };
        std.customProgramCacheKey = () => `silvermoon-rim-${id}`;
        return std;
      });
      mesh.material = Array.isArray(mesh.material) ? stdMats : stdMats[0];

      // 缓存关键骨骼及初始四元数
      const boneMap = {};
      if (mesh.skeleton && mesh.skeleton.bones) {
        for (const b of mesh.skeleton.bones) {
          boneMap[b.name] = {
            bone: b,
            basePos: b.position.clone(),
            baseQuat: b.quaternion.clone()
          };
        }
      }
      actor.bones = boneMap;
      actor.pmxMesh = mesh;

      const wrap = new THREE.Group();
      wrap.add(mesh);
      wrap.position.y = cfg.yOffset;
      // 延迟显示：先隐藏 3D 模型、保留立牌顶住，等贴图全部加载解码完毕后一次性切换
      wrap.visible = false;
      actor.isRevealed = false;
      actor.modelWrap = wrap;
      actor.root.add(wrap);

      // 立即摆一次自然待机姿势（首帧 instant=true），绝不出现 T-Pose / A-Pose 僵直
      this.applyProceduralPose(actor, cfg.mode, 0, 0, false, false, false, 0.016, true);

      // 贴图解码 + GPU 着色器预编译 + 一次性显示
      let revealed = false;
      let fallbackTimer = null;
      const revealModel = () => {
        if (revealed) return;
        revealed = true;
        if (fallbackTimer) {
          clearTimeout(fallbackTimer);
          fallbackTimer = null;
        }
        const decodeTasks = [];
        for (const t of uniqueTextures) {
          const img = t.image;
          if (img && typeof img.decode === 'function' && img.complete && img.naturalWidth > 0) {
            decodeTasks.push(img.decode().catch(() => {}));
          }
        }
        Promise.all(decodeTasks).then(() => {
          wrap.visible = true;
          actor.isRevealed = true;
          // 提前编译着色器，消除首帧出现与奔跑时的编译卡顿
          try {
            this.renderer.compile(this.scene, this.camera);
          } catch (_e) {}
          actor.standeeGroup.visible = false;
          this.loadStatus[id].state = 'ready';
          this.loadStatus[id].pct = 100;
          this.loadStatus[id].isPMX = true;
          this.loadStatus[id].decoding = false;
          this.notifyProgress();
        });
      };

      if (!tracker || tracker.texturesLoaded) {
        revealModel();
      } else {
        tracker.reveal = revealModel;
        this.loadStatus[id].pct = Math.max(this.loadStatus[id].pct, 85);
        this.loadStatus[id].decoding = true;
        this.notifyProgress();
        // 极端网络超时兜底，避免永久停留在立牌状态
        fallbackTimer = setTimeout(revealModel, 18000);
      }
    }

    setBoneEuler(actor, name, rx, ry, rz, alpha = 1.0) {
      const entry = actor.bones[name];
      if (!entry) return;
      this.tmpEuler.set(rx, ry, rz, 'YXZ');
      this.tmpQuat.setFromEuler(this.tmpEuler);
      const targetQuat = entry.targetQuat || (entry.targetQuat = new THREE.Quaternion());
      targetQuat.copy(entry.baseQuat).multiply(this.tmpQuat);
      if (alpha >= 0.999) {
        entry.bone.quaternion.copy(targetQuat);
      } else {
        entry.bone.quaternion.slerp(targetQuat, alpha);
      }
    }

    setBoneOffsetY(actor, name, dy, alpha = 1.0) {
      const entry = actor.bones[name];
      if (!entry) return;
      const targetY = entry.basePos.y + dy;
      entry.bone.position.x = entry.basePos.x;
      entry.bone.position.z = entry.basePos.z;
      if (alpha >= 0.999) {
        entry.bone.position.y = targetY;
      } else {
        entry.bone.position.y += (targetY - entry.bone.position.y) * alpha;
      }
    }

    /**
     * 关键修复：两套官方 PMX 模型的普通 leg 骨(左足/右足/左ひざ/右ひざ)绑定 0 个顶点，
     * 真正蒙皮全部腿部顶点的是 D 骨(左足D/右足D/左ひざD/右ひざD/左足首D/右足首D)！
     */
    setLegEuler(actor, side, part, rx, ry, rz, alpha = 1.0) {
      this.setBoneEuler(actor, side + part + 'D', rx, ry, rz, alpha);
      this.setBoneEuler(actor, side + part, rx, ry, rz, alpha);
    }

    /**
     * 程序化 MMD 骨骼动画（基于真实 dt 的 slerp/lerp 平滑过渡，消除状态切换抽搐）
     * - 左腕 rotation.z < 0 放下左臂；右腕 rotation.z > 0 放下右臂
     * - 腿/臂 rotation.x < 0 向前摆(+Z)；ひざD rotation.x > 0 向后屈膝(-Z)
     * - 上半身 rotation.x > 0 向前倾(+Z)
     */
    applyProceduralPose(actor, mode, moveRatio, phase, isDashing, isStunned, isChanneling, dt = 0.016, instant = false, isRiding = false) {
      if (!actor.pmxMesh) return;
      const t = this.time;
      const a = instant ? 1.0 : (1 - Math.exp(-(isDashing ? 22 : 16) * dt));
      const posA = instant ? 1.0 : (1 - Math.exp(-15 * dt));

      if (mode === 'run') {
        // 桑多涅：符合人体力学的自然跑步（后蹬滞后屈膝 + 手肘绕 Y 轴前屈！）
        const breath = Math.sin(t * 2.4) * 0.032;
        if (isRiding) {
          // 统一使用实机图一优雅坐姿（左手轻托下巴、右手轻搭膝上、双腿并拢微前伸绷脚尖）
          this.setBoneOffsetY(actor, 'センター', 0, posA);
          this.setBoneOffsetY(actor, 'グルーブ', -3.50 + Math.sin(t * 3.0) * 0.22, posA);
          this.setBoneEuler(actor, '下半身', 0.04, 0.24, 0, a);
          this.setBoneEuler(actor, '上半身', -0.04 + breath * 0.35, -0.18, 0, a);
          this.setBoneEuler(actor, '上半身2', -0.02, -0.06, 0, a);
          this.setBoneEuler(actor, '首', 0.02, -0.04, 0.05, a);
          this.setBoneEuler(actor, '頭', 0.02, -0.08, 0.08, a);
          this.setBoneEuler(actor, '左腕', -0.88, 0.22, -0.35, a);
          this.setBoneEuler(actor, '右腕', -0.42, -0.18, 0.58, a);
          this.setBoneEuler(actor, '左ひじ', 0, -1.75, 0, a);
          this.setBoneEuler(actor, '右ひじ', 0, 0.72, 0, a);
          this.setLegEuler(actor, '左', '足', -1.12, 0.08, 0.08, a);
          this.setLegEuler(actor, '右', '足', -1.02, -0.06, -0.06, a);
          this.setLegEuler(actor, '左', 'ひざ', 0.94, 0, 0, a);
          this.setLegEuler(actor, '右', 'ひざ', 1.04, 0, 0, a);
          this.setLegEuler(actor, '左', '足首', 0.44, 0, 0, a);
          this.setLegEuler(actor, '右', '足首', 0.44, 0, 0, a);
        } else if (isDashing) {
          this.setBoneOffsetY(actor, 'センター', 0.14, posA);
          this.setBoneOffsetY(actor, 'グルーブ', 0.28, posA);
          this.setBoneEuler(actor, '下半身', 0.12, 0, 0, a);
          this.setBoneEuler(actor, '上半身', 0.34, 0, 0, a);
          this.setBoneEuler(actor, '上半身2', 0.1, 0, 0, a);
          this.setBoneEuler(actor, '首', -0.2, 0, 0, a);
          this.setBoneEuler(actor, '頭', -0.1, 0, 0, a);
          this.setBoneEuler(actor, '左腕', 0.55, 0, -0.62, a);
          this.setBoneEuler(actor, '右腕', 0.55, 0, 0.62, a);
          this.setBoneEuler(actor, '左ひじ', 0, -0.45, 0, a);
          this.setBoneEuler(actor, '右ひじ', 0, 0.45, 0, a);
          this.setLegEuler(actor, '左', '足', -0.48, 0, 0, a);
          this.setLegEuler(actor, '左', 'ひざ', 0.32, 0, 0, a);
          this.setLegEuler(actor, '左', '足首', 0.16, 0, 0, a);
          this.setLegEuler(actor, '右', '足', 0.48, 0, 0, a);
          this.setLegEuler(actor, '右', 'ひざ', 0.72, 0, 0, a);
          this.setLegEuler(actor, '右', '足首', 0.35, 0, 0, a);
        } else if (moveRatio > 0.08) {
          const s = Math.sin(phase);
          const bob = Math.abs(Math.cos(phase)) * 0.28 * moveRatio;
          this.setBoneOffsetY(actor, 'センター', bob * 0.4, posA);
          this.setBoneOffsetY(actor, 'グルーブ', bob, posA);
          this.setBoneEuler(actor, '下半身', 0.04, -s * 0.08 * moveRatio, 0, a);
          this.setBoneEuler(actor, '上半身', 0.15 * moveRatio + breath * 0.3, s * 0.1 * moveRatio, 0, a);
          this.setBoneEuler(actor, '上半身2', 0.05 * moveRatio, s * 0.06 * moveRatio, 0, a);
          this.setBoneEuler(actor, '首', -0.1 * moveRatio, -s * 0.04 * moveRatio, 0, a);
          this.setBoneEuler(actor, '頭', -0.04, 0, Math.sin(phase * 0.5) * 0.025, a);

          // 手臂反向自然摆动 + 手肘绕 Y 轴正确向前弯曲
          this.setBoneEuler(actor, '左腕', s * 0.52 * moveRatio, 0, -0.72, a);
          this.setBoneEuler(actor, '右腕', -s * 0.52 * moveRatio, 0, 0.72, a);
          this.setBoneEuler(actor, '左ひじ', 0, -(0.52 + Math.max(0, -s) * 0.34) * moveRatio, 0, a);
          this.setBoneEuler(actor, '右ひじ', 0, (0.52 + Math.max(0, s) * 0.34) * moveRatio, 0, a);

          // 修正屈膝相位：前摆落地伸展，后蹬回摆（phase + 0.9）自然向后勾腿屈膝
          const lSwing = -s * 0.56 * moveRatio;
          const rSwing = s * 0.56 * moveRatio;
          const lBack = Math.max(0, -Math.sin(phase + 0.9));
          const rBack = Math.max(0, Math.sin(phase + 0.9));
          const lKnee = (0.14 + lBack * 0.74) * moveRatio;
          const rKnee = (0.14 + rBack * 0.74) * moveRatio;
          this.setLegEuler(actor, '左', '足', lSwing, 0, 0, a);
          this.setLegEuler(actor, '右', '足', rSwing, 0, 0, a);
          this.setLegEuler(actor, '左', 'ひざ', lKnee, 0, 0, a);
          this.setLegEuler(actor, '右', 'ひざ', rKnee, 0, 0, a);
          this.setLegEuler(actor, '左', '足首', -lSwing * 0.25 + lBack * 0.28, 0, 0, a);
          this.setLegEuler(actor, '右', '足首', -rSwing * 0.25 + rBack * 0.28, 0, 0, a);
        } else {
          // 优雅待机呼吸
          this.setBoneOffsetY(actor, 'センター', 0, posA);
          this.setBoneOffsetY(actor, 'グルーブ', Math.sin(t * 2.2) * 0.08, posA);
          this.setBoneEuler(actor, '下半身', 0, 0, 0, a);
          this.setBoneEuler(actor, '上半身', breath, 0, 0, a);
          this.setBoneEuler(actor, '上半身2', breath * 0.5, 0, 0, a);
          this.setBoneEuler(actor, '首', -breath * 0.4, Math.sin(t * 0.9) * 0.08, 0, a);
          this.setBoneEuler(actor, '頭', 0, Math.sin(t * 0.6) * 0.06, Math.sin(t * 1.1) * 0.04, a);
          this.setBoneEuler(actor, '左腕', Math.sin(t * 2.0) * 0.03, 0, -0.78 - breath * 0.5, a);
          this.setBoneEuler(actor, '右腕', -Math.sin(t * 2.0) * 0.03, 0, 0.78 + breath * 0.5, a);
          this.setBoneEuler(actor, '左ひじ', 0, -0.18, 0, a);
          this.setBoneEuler(actor, '右ひじ', 0, 0.18, 0, a);
          this.setLegEuler(actor, '左', '足', 0, 0, 0, a);
          this.setLegEuler(actor, '右', '足', 0, 0, 0, a);
          this.setLegEuler(actor, '左', 'ひざ', 0.04, 0, 0, a);
          this.setLegEuler(actor, '右', 'ひざ', 0.04, 0, 0, a);
          this.setLegEuler(actor, '左', '足首', 0, 0, 0, a);
          this.setLegEuler(actor, '右', '足首', 0, 0, 0, a);
        }
      } else {
        // 哥伦比娅（睁眼模型）：清晰灵动的半空交替漂浮腿姿（波浪相位延迟屈膝！）
        const fPhase = t * 2.1;
        const lWave = Math.sin(fPhase);
        const rWave = Math.sin(fPhase + Math.PI);
        const lKneeWave = Math.sin(fPhase - 0.65);
        const rKneeWave = Math.sin(fPhase + Math.PI - 0.65);
        const sway = Math.sin(t * 1.8);
        const drift = Math.cos(t * 1.35);
        const floatTargetY = MODEL_MANIFEST.columbina.yOffset + Math.sin(t * 2.4) * 0.28;
        actor.modelWrap.position.y += (floatTargetY - actor.modelWrap.position.y) * posA;

        if (isStunned) {
          this.setBoneEuler(actor, '上半身', -0.06, 0, sway * 0.12, a);
          this.setBoneEuler(actor, '頭', 0.25, sway * 0.22, drift * 0.12, a);
          this.setBoneEuler(actor, '左腕', 0.15, 0, -0.52, a);
          this.setBoneEuler(actor, '右腕', 0.15, 0, 0.52, a);
          this.setBoneEuler(actor, '左ひじ', 0, -0.35, 0, a);
          this.setBoneEuler(actor, '右ひじ', 0, 0.35, 0, a);
          this.setLegEuler(actor, '左', '足', 0.14 + lWave * 0.12, 0, -0.08, a);
          this.setLegEuler(actor, '右', '足', -0.22 + rWave * 0.12, 0, 0.08, a);
          this.setLegEuler(actor, '左', 'ひざ', 0.52 + lKneeWave * 0.18, 0, 0, a);
          this.setLegEuler(actor, '右', 'ひざ', 0.32 + rKneeWave * 0.18, 0, 0, a);
          this.setLegEuler(actor, '左', '足首', 0.42, 0, 0, a);
          this.setLegEuler(actor, '右', '足首', 0.36, 0, 0, a);
        } else if (isChanneling) {
          this.setBoneEuler(actor, '上半身', -0.12, 0, sway * 0.04, a);
          this.setBoneEuler(actor, '頭', -0.1, sway * 0.08, 0, a);
          this.setBoneEuler(actor, '左腕', -0.35, 0.15, -0.18 + sway * 0.08, a);
          this.setBoneEuler(actor, '右腕', -0.35, -0.15, 0.18 - sway * 0.08, a);
          this.setBoneEuler(actor, '左ひじ', 0, -0.45, 0, a);
          this.setBoneEuler(actor, '右ひじ', 0, 0.45, 0, a);
          this.setLegEuler(actor, '左', '足', -0.12 + lWave * 0.24, 0, -0.06, a);
          this.setLegEuler(actor, '右', '足', -0.12 + rWave * 0.24, 0, 0.06, a);
          this.setLegEuler(actor, '左', 'ひざ', 0.54 + lKneeWave * 0.28, 0, 0, a);
          this.setLegEuler(actor, '右', 'ひざ', 0.54 + rKneeWave * 0.28, 0, 0, a);
          this.setLegEuler(actor, '左', '足首', 0.52 + lKneeWave * 0.12, 0, 0, a);
          this.setLegEuler(actor, '右', '足首', 0.52 + rKneeWave * 0.12, 0, 0, a);
        } else {
          // 优雅轻倾追猎漂浮（双腿像在月光水中交替轻划，小腿滞后波浪拖曳）
          const lean = 0.18 * moveRatio;
          this.setBoneEuler(actor, '下半身', -0.04, sway * 0.06, sway * 0.04, a);
          this.setBoneEuler(actor, '上半身', lean + sway * 0.04, drift * 0.06, -sway * 0.04, a);
          this.setBoneEuler(actor, '上半身2', lean * 0.35, 0, -sway * 0.03, a);
          this.setBoneEuler(actor, '首', -lean * 0.6, sway * 0.06, 0, a);
          this.setBoneEuler(actor, '頭', -0.05, Math.sin(t * 0.9) * 0.08, sway * 0.06, a);

          // 双臂舒展飘浮（手肘绕 Y 轴柔和弯曲）
          this.setBoneEuler(actor, '左腕', 0.1 + lWave * 0.12, 0, -0.44 + drift * 0.1, a);
          this.setBoneEuler(actor, '右腕', 0.1 + rWave * 0.12, 0, 0.44 - drift * 0.1, a);
          this.setBoneEuler(actor, '左ひじ', 0, -(0.28 + drift * 0.14), 0, a);
          this.setBoneEuler(actor, '右ひじ', 0, 0.28 - drift * 0.14, 0, a);

          // 清晰飘动双腿：-0.38 ~ +0.16 rad 大腿轻摆 + 0.24 ~ 0.86 rad 滞后波浪屈膝 + 绷脚尖起伏
          this.setLegEuler(actor, '左', '足', -0.11 + lWave * 0.27, 0, -0.06, a);
          this.setLegEuler(actor, '右', '足', -0.11 + rWave * 0.27, 0, 0.06, a);
          this.setLegEuler(actor, '左', 'ひざ', 0.55 + lKneeWave * 0.31, 0, 0, a);
          this.setLegEuler(actor, '右', 'ひざ', 0.55 + rKneeWave * 0.31, 0, 0, a);
          this.setLegEuler(actor, '左', '足首', 0.5 + lKneeWave * 0.15, 0, 0, a);
          this.setLegEuler(actor, '右', '足首', 0.5 + rKneeWave * 0.15, 0, 0, a);
        }
      }
    }

    notifyProgress() {
      if (!this.onLoadStatus) return;
      const s = this.loadStatus.sandrone;
      const c = this.loadStatus.columbina;
      const allDone = s.state !== 'loading' && c.state !== 'loading';
      const anyPMX = s.isPMX || c.isPMX;
      if (allDone) {
        if (s.isPMX && c.isPMX) {
          this.onLoadStatus({ done: true, pmx: true, text: '双官方 3D 模型已就绪（滚轮可缩放赏模）' });
        } else if (anyPMX) {
          this.onLoadStatus({ done: true, pmx: true, text: '部分 3D 模型已加载，其余使用立绘立牌' });
        } else {
          this.onLoadStatus({
            done: true,
            pmx: false,
            text: '当前为直接打开模式，请运行「双击启动游戏.bat」启用双 3D PMX 模型！'
          });
        }
      } else {
        const pct = Math.round((s.pct + c.pct) * 0.5);
        const decodingAny = Boolean(s.decoding || c.decoding);
        this.onLoadStatus({
          done: false,
          pmx: false,
          text: decodingAny
            ? `正在加载与解码 3D 贴图… ${pct}%（桑多涅 ${s.pct}% / 哥伦比娅 ${c.pct}%）`
            : `正在加载官方 3D 模型… ${pct}%（桑多涅 ${s.pct}% / 哥伦比娅 ${c.pct}%）`
        });
      }
    }

    resize() {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.camera.aspect = this.width / Math.max(1, this.height);
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(this.width, this.height, false);

      if (this.overlayCanvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        this.overlayCanvas.width = Math.floor(this.width * dpr);
        this.overlayCanvas.height = Math.floor(this.height * dpr);
        this.overlayCanvas.style.width = `${this.width}px`;
        this.overlayCanvas.style.height = `${this.height}px`;
        if (this.overlayCtx) this.overlayCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    }

    screenToWorld(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const ndcX = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ndcY = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      this.raycaster.setFromCamera({ x: ndcX, y: ndcY }, this.camera);
      const hit = this.raycaster.ray.intersectPlane(this.groundPlane, this.tmpVec3);
      if (!hit) return { x: WORLD_W * 0.5, y: WORLD_H * 0.5 };
      const w = unit3DToWorld(hit.x, hit.z);
      return {
        x: Math.max(20, Math.min(WORLD_W - 20, w.x)),
        y: Math.max(20, Math.min(WORLD_H - 20, w.y))
      };
    }

    projectToScreen(x3, y3, z3) {
      this.tmpVec3.set(x3, y3, z3).project(this.camera);
      return {
        x: (this.tmpVec3.x * 0.5 + 0.5) * this.width,
        y: (-this.tmpVec3.y * 0.5 + 0.5) * this.height,
        visible: this.tmpVec3.z >= -1 && this.tmpVec3.z <= 1
      };
    }

    getActorScreenPos(worldX, worldY, heightOffset = 1.6) {
      const p3 = worldTo3D(worldX, worldY);
      return this.projectToScreen(p3.x, heightOffset, p3.z);
    }

    ensureSpiritResources() {
      if (this._spiritRes) return this._spiritRes;

      const createVertColorGrad = (geo, stops, yMin, yMax) => {
        const pos = geo.attributes.position;
        const colors = new Float32Array(pos.count * 3);
        const tmp = new THREE.Color();
        const span = Math.max(0.0001, yMax - yMin);
        for (let i = 0; i < pos.count; i++) {
          const t = Math.max(0, Math.min(1, (pos.getY(i) - yMin) / span));
          let s0 = stops[0];
          let s1 = stops[stops.length - 1];
          for (let k = 0; k < stops.length - 1; k++) {
            if (t >= stops[k].t && t <= stops[k + 1].t) {
              s0 = stops[k];
              s1 = stops[k + 1];
              break;
            }
          }
          const lt = Math.max(0, Math.min(1, (t - s0.t) / Math.max(0.0001, s1.t - s0.t)));
          tmp.copy(s0.c).lerp(s1.c, lt);
          colors[i * 3] = tmp.r;
          colors[i * 3 + 1] = tmp.g;
          colors[i * 3 + 2] = tmp.b;
        }
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        return geo;
      };

      const makeCrescentShapeGeo = (outerR, innerR, offsetY, startAng, endAng, segs = 24) => {
        const shape = new THREE.Shape();
        for (let i = 0; i <= segs; i++) {
          const a = startAng + ((endAng - startAng) * i) / segs;
          const x = Math.cos(a) * outerR;
          const y = Math.sin(a) * outerR;
          if (i === 0) shape.moveTo(x, y);
          else shape.lineTo(x, y);
        }
        for (let i = segs; i >= 0; i--) {
          const a = startAng + ((endAng - startAng) * i) / segs;
          shape.lineTo(Math.cos(a) * innerR, Math.sin(a) * innerR + offsetY);
        }
        shape.closePath();
        return new THREE.ShapeGeometry(shape);
      };

      const makeCurvedPlumeGeo = (height, maxW, curveX, segs = 10) => {
        const geo = new THREE.CylinderGeometry(0.008, 1.0, height, 6, segs, false);
        geo.translate(0, height * 0.5, 0);
        const pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const y = pos.getY(i);
          const t = Math.max(0, Math.min(1, y / height));
          const w = Math.sin(Math.pow(t, 0.58) * Math.PI) * maxW + (1 - t) * 0.025;
          const x = pos.getX(i) * w + Math.pow(t, 1.7) * curveX;
          const z = pos.getZ(i) * (maxW * 0.24 * (1 - t * 0.65));
          pos.setXYZ(i, x, y, z);
        }
        geo.computeVertexNormals();
        return createVertColorGrad(geo, [
          { t: 0.0, c: new THREE.Color(0xf8fafc) },
          { t: 0.45, c: new THREE.Color(0xe0f2fe) },
          { t: 0.82, c: new THREE.Color(0xbae6fd) },
          { t: 1.0, c: new THREE.Color(0x7dd3fc) }
        ], 0, height);
      };

      // 星空内衬裙摆 Canvas 纹理
      const sc = document.createElement('canvas');
      sc.width = 128;
      sc.height = 64;
      const sctx = sc.getContext('2d');
      const sg = sctx.createLinearGradient(0, 0, 0, 64);
      sg.addColorStop(0.0, '#0f1c47');
      sg.addColorStop(0.68, '#1e3a8a');
      sg.addColorStop(1.0, '#38bdf8');
      sctx.fillStyle = sg;
      sctx.fillRect(0, 0, 128, 64);
      for (let i = 0; i < 28; i++) {
        const sx = (i * 37.3 + 9) % 124;
        const sy = (i * 19.7 + 6) % 48;
        const sr = (i % 4 === 0) ? 1.8 : 1.0;
        sctx.fillStyle = i % 3 === 0 ? 'rgba(254, 249, 195, 0.92)' : 'rgba(224, 242, 254, 0.88)';
        sctx.beginPath();
        sctx.arc(sx, sy, sr, 0, Math.PI * 2);
        sctx.fill();
      }
      sctx.strokeStyle = 'rgba(224, 242, 254, 0.95)';
      sctx.lineWidth = 2.6;
      sctx.beginPath();
      for (let x = 0; x <= 128; x += 4) {
        const y = 58 + Math.sin((x / 128) * Math.PI * 8) * 2.5;
        if (x === 0) sctx.moveTo(x, y);
        else sctx.lineTo(x, y);
      }
      sctx.stroke();
      const starrySkirtTex = new THREE.CanvasTexture(sc);
      starrySkirtTex.encoding = THREE.sRGBEncoding;

      // 普通月灵：头顶奶油黄->冰蓝短耳
      const kTopEarGeo = createVertColorGrad(
        new THREE.LatheGeometry([
          new THREE.Vector2(0.025, 0.0),
          new THREE.Vector2(0.075, 0.08),
          new THREE.Vector2(0.095, 0.16),
          new THREE.Vector2(0.048, 0.23),
          new THREE.Vector2(0.008, 0.27)
        ], 8),
        [
          { t: 0.0, c: new THREE.Color(0xfef9c3) },
          { t: 0.55, c: new THREE.Color(0xf8fafc) },
          { t: 1.0, c: new THREE.Color(0x7dd3fc) }
        ],
        0.0, 0.27
      );
      kTopEarGeo.scale(1.0, 1.0, 0.42);

      // 普通月灵：透白 -> 淡粉紫 -> 奶油黄 -> 冰蓝尖 的水滴形超长垂耳
      const kLongEarGeo = createVertColorGrad(
        new THREE.LatheGeometry([
          new THREE.Vector2(0.036, 0.0),
          new THREE.Vector2(0.056, -0.22),
          new THREE.Vector2(0.105, -0.45),
          new THREE.Vector2(0.132, -0.62),
          new THREE.Vector2(0.095, -0.76),
          new THREE.Vector2(0.015, -0.84)
        ], 10),
        [
          { t: 0.0, c: new THREE.Color(0x7dd3fc) },
          { t: 0.20, c: new THREE.Color(0xfef3c7) },
          { t: 0.50, c: new THREE.Color(0xe9d5ff) },
          { t: 1.0, c: new THREE.Color(0xf8fafc) }
        ],
        -0.84, 0.0
      );
      kLongEarGeo.scale(1.0, 1.0, 0.34);

      // 普通月灵：半透明短尾身
      const kTailGeo = createVertColorGrad(
        new THREE.LatheGeometry([
          new THREE.Vector2(0.012, -0.48),
          new THREE.Vector2(0.068, -0.32),
          new THREE.Vector2(0.128, -0.14),
          new THREE.Vector2(0.105, -0.02),
          new THREE.Vector2(0.065, 0.04)
        ], 10),
        [
          { t: 0.0, c: new THREE.Color(0xc7d2fe) },
          { t: 0.55, c: new THREE.Color(0xe0f2fe) },
          { t: 1.0, c: new THREE.Color(0xf8fafc) }
        ],
        -0.48, 0.04
      );

      // 努昂诺塔：超长宽大丝带垂耳（大幅八字展开）
      const lLongEarGeo = createVertColorGrad(
        new THREE.LatheGeometry([
          new THREE.Vector2(0.048, 0.0),
          new THREE.Vector2(0.088, -0.32),
          new THREE.Vector2(0.148, -0.72),
          new THREE.Vector2(0.158, -0.96),
          new THREE.Vector2(0.102, -1.16),
          new THREE.Vector2(0.012, -1.28)
        ], 10),
        [
          { t: 0.0, c: new THREE.Color(0xbae6fd) },
          { t: 0.28, c: new THREE.Color(0xe0f2fe) },
          { t: 0.65, c: new THREE.Color(0xfce7f3) },
          { t: 1.0, c: new THREE.Color(0xf8fafc) }
        ],
        -1.28, 0.0
      );
      lLongEarGeo.scale(1.0, 1.0, 0.28);

      // 努昂诺塔：冰蓝叠樱粉花瓣小斗篷
      const lCloakPetalGeo = createVertColorGrad(
        new THREE.LatheGeometry([
          new THREE.Vector2(0.018, -0.46),
          new THREE.Vector2(0.11, -0.32),
          new THREE.Vector2(0.16, -0.14),
          new THREE.Vector2(0.11, -0.02),
          new THREE.Vector2(0.06, 0.03)
        ], 8),
        [
          { t: 0.0, c: new THREE.Color(0xfbcfe8) },
          { t: 0.45, c: new THREE.Color(0xe0f2fe) },
          { t: 1.0, c: new THREE.Color(0xf8fafc) }
        ],
        -0.46, 0.03
      );
      lCloakPetalGeo.scale(0.95, 1.0, 0.48);

      const createSpiritZoneTexture = (isLuonnotar) => {
        if (typeof document === 'undefined' || !document.createElement) return null;
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 256;
        const g = c.getContext && c.getContext('2d');
        if (!g) return null;
        const cx = 128;
        const cy = 128;

        // 径向柔光领地底衬
        const grad = g.createRadialGradient(cx, cy, 0, cx, cy, 123);
        if (isLuonnotar) {
          grad.addColorStop(0.0, 'rgba(253, 224, 71, 0.05)');
          grad.addColorStop(0.72, 'rgba(192, 132, 252, 0.12)');
          grad.addColorStop(0.92, 'rgba(254, 240, 138, 0.32)');
          grad.addColorStop(0.98, 'rgba(254, 249, 195, 0.46)');
          grad.addColorStop(1.0, 'rgba(254, 249, 195, 0.0)');
        } else {
          grad.addColorStop(0.0, 'rgba(56, 189, 248, 0.05)');
          grad.addColorStop(0.72, 'rgba(56, 189, 248, 0.11)');
          grad.addColorStop(0.92, 'rgba(125, 211, 252, 0.30)');
          grad.addColorStop(0.98, 'rgba(186, 230, 253, 0.42)');
          grad.addColorStop(1.0, 'rgba(186, 230, 253, 0.0)');
        }
        g.fillStyle = grad;
        g.beginPath();
        g.arc(cx, cy, 123, 0, Math.PI * 2);
        g.fill();

        // 外层实线感应边界圈
        g.strokeStyle = isLuonnotar ? 'rgba(254, 240, 138, 0.94)' : 'rgba(186, 230, 253, 0.92)';
        g.lineWidth = 4.2;
        g.beginPath();
        g.arc(cx, cy, 119, 0, Math.PI * 2);
        g.stroke();

        // 内层细符文虚线圈
        g.save();
        g.strokeStyle = isLuonnotar ? 'rgba(249, 168, 212, 0.52)' : 'rgba(224, 242, 254, 0.46)';
        g.lineWidth = 1.6;
        g.setLineDash([5, 9]);
        g.beginPath();
        g.arc(cx, cy, 106, 0, Math.PI * 2);
        g.stroke();
        g.restore();

        // 绕圈巡游轨道虚线（r=79 ≈ 0.66 * 120，严格对应 patrolRadius = detectRadius * 0.66）
        g.save();
        g.strokeStyle = isLuonnotar ? 'rgba(253, 224, 71, 0.65)' : 'rgba(125, 211, 252, 0.62)';
        g.lineWidth = 2.6;
        g.setLineDash([14, 10]);
        g.beginPath();
        g.arc(cx, cy, 79, 0, Math.PI * 2);
        g.stroke();
        g.restore();

        // 四个方位菱形星标
        g.setLineDash([]);
        g.fillStyle = isLuonnotar ? '#fef9c3' : '#f0f9ff';
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          const mx = cx + Math.cos(a) * 119;
          const my = cy + Math.sin(a) * 119;
          g.save();
          g.translate(mx, my);
          g.rotate(a + Math.PI / 4);
          g.fillRect(-4.5, -4.5, 9, 9);
          g.restore();
        }
        return new THREE.CanvasTexture(c);
      };

      this._spiritRes = {
        haloTex: createMoonHaloTexture(),
        contactTex: this.contactShadowTex || (this.contactShadowTex = createContactShadowTexture()),
        starrySkirtTex,
        zoneTexKuu: createSpiritZoneTexture(false),
        zoneTexLuon: createSpiritZoneTexture(true),
        detectRingGeo: new THREE.RingGeometry(0.955, 1.0, 48),
        detectFillGeo: new THREE.PlaneGeometry(2.0, 2.0),
        shadowGeo: new THREE.PlaneGeometry(1.35, 1.35),
        // 普通月灵
        kHeadGeo: new THREE.SphereGeometry(0.25, 20, 16),
        kCoreGeo: new THREE.SphereGeometry(0.088, 14, 12),
        kCoreHaloGeo: new THREE.PlaneGeometry(0.50, 0.50),
        kTopEarGeo,
        kCheekWingGeo: new THREE.ConeGeometry(0.056, 0.22, 6),
        kLongEarGeo,
        kCollarPetalGeo: new THREE.ConeGeometry(0.068, 0.21, 4),
        kTailGeo,
        // 努昂诺塔
        lHeadGeo: new THREE.SphereGeometry(0.37, 22, 18),
        lForeheadMoonGeo: makeCrescentShapeGeo(0.095, 0.072, 0.044, Math.PI * 1.12, Math.PI * 1.88, 16),
        lClosedEyeGeo: new THREE.TorusGeometry(0.078, 0.012, 6, 14, Math.PI * 0.72),
        lTopPlumeMainGeo: makeCurvedPlumeGeo(0.56, 0.14, -0.18, 9),
        lTopPlumeSubGeo: makeCurvedPlumeGeo(0.38, 0.095, -0.11, 8),
        lCheekTuftGeo: makeCurvedPlumeGeo(0.24, 0.068, 0.09, 6),
        lLongEarGeo,
        lEarMoonMarkGeo: makeCrescentShapeGeo(0.052, 0.038, 0.022, Math.PI * 1.1, Math.PI * 1.9, 12),
        lCloakPetalGeo,
        lPawGeo: new THREE.SphereGeometry(0.058, 10, 8),
        lStarSkirtGeo: new THREE.CylinderGeometry(0.15, 0.30, 0.38, 16, 1, false),
        lBackCrescentGeo: new THREE.TorusGeometry(0.62, 0.082, 12, 36, Math.PI * 1.38),
        lBackThinArcGeo: new THREE.TorusGeometry(0.78, 0.014, 6, 32, Math.PI * 1.55),
        lSparkStarGeo: new THREE.OctahedronGeometry(0.048, 0)
      };
      return this._spiritRes;
    }

    createMoonSpiritMesh(kind) {
      const res = this.ensureSpiritResources();
      const noOutline = { visible: false };
      const isLuonnotar = kind === 'luonnotar';
      const fadeMats = [];
      const emissiveMats = [];

      const regFade = (mat, trackEmissive = false) => {
        mat.userData.outlineParameters = noOutline;
        fadeMats.push({ mat, baseOp: mat.opacity !== undefined ? mat.opacity : 1.0 });
        if (trackEmissive && mat.emissiveIntensity !== undefined) {
          emissiveMats.push({ mat, baseEmissive: mat.emissiveIntensity });
        }
        return mat;
      };

      const root = new THREE.Group();

      // 贴地投影
      const shadowMat = new THREE.MeshBasicMaterial({
        map: res.contactTex, transparent: true, opacity: isLuonnotar ? 0.52 : 0.42, depthWrite: false
      });
      shadowMat.userData.outlineParameters = noOutline;
      const shadow = new THREE.Mesh(res.shadowGeo, shadowMat);
      shadow.rotation.x = -Math.PI * 0.5;
      shadow.position.y = 0.036;
      if (isLuonnotar) shadow.scale.setScalar(1.38);
      root.add(shadow);

      // 统一地面 3m / 3.6m 固定领地感应圈（巡游时钉死在地面 anchor 处）
      const detectRadiusUnits = isLuonnotar ? 3.6 : 3.0;
      const detectRing = new THREE.Group();
      detectRing.position.y = 0.055;
      detectRing.scale.setScalar(detectRadiusUnits);
      const detectRingMat = new THREE.MeshBasicMaterial({
        color: isLuonnotar ? 0xfef08a : 0x7dd3fc,
        transparent: true, opacity: 0.68, side: THREE.DoubleSide, depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      detectRingMat.userData.outlineParameters = noOutline;
      const detectFillMat = new THREE.MeshBasicMaterial({
        map: isLuonnotar ? res.zoneTexLuon : res.zoneTexKuu,
        color: 0xffffff,
        transparent: true, opacity: 0.80, side: THREE.DoubleSide, depthWrite: false
      });
      detectFillMat.userData.outlineParameters = noOutline;
      const dRing = new THREE.Mesh(res.detectRingGeo, detectRingMat);
      dRing.rotation.x = -Math.PI * 0.5;
      const dFill = new THREE.Mesh(res.detectFillGeo, detectFillMat);
      dFill.rotation.x = -Math.PI * 0.5;
      detectRing.add(dFill, dRing);
      root.add(detectRing);

      const bodyGroup = new THREE.Group();
      const baseHoverY = isLuonnotar ? 0.88 : 0.68;
      bodyGroup.position.y = baseHoverY;
      root.add(bodyGroup);

      const headGroup = new THREE.Group();
      const topEars = new THREE.Group();
      let leftEar = new THREE.Group();
      let rightEar = new THREE.Group();
      let haloGroup = null;
      let baseEarSplay = 0.24;

      if (!isLuonnotar) {
        // ===== 普通月灵 kuuhenki（图二，身高 ~1.15） =====
        const headMat = regFade(applyNacreFresnel(new THREE.MeshStandardMaterial({
          color: 0xe0f2fe, emissive: 0x7dd3fc, emissiveIntensity: 0.52,
          roughness: 0.24, metalness: 0.12, transparent: true, opacity: 0.88
        }), 'silvermoon-spirit-nacre'), true);
        const earMat = regFade(new THREE.MeshStandardMaterial({
          vertexColors: true, color: 0xffffff, emissive: 0x93c5fd, emissiveIntensity: 0.48,
          roughness: 0.28, metalness: 0.08, transparent: true, opacity: 0.86, side: THREE.DoubleSide
        }), true);
        const tailMat = regFade(new THREE.MeshStandardMaterial({
          vertexColors: true, color: 0xffffff, emissive: 0x818cf8, emissiveIntensity: 0.42,
          roughness: 0.3, transparent: true, opacity: 0.72
        }), true);

        headGroup.position.set(0, 0.26, 0);
        const headMesh = new THREE.Mesh(res.kHeadGeo, headMat);
        headMesh.scale.set(1.12, 0.96, 1.04);
        headGroup.add(headMesh);

        // 面部中央纯白发光光核（无眼！）
        const coreMat = regFade(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.98 }));
        const coreMesh = new THREE.Mesh(res.kCoreGeo, coreMat);
        coreMesh.position.set(0, 0.0, 0.245);
        const coreHaloMat = regFade(new THREE.MeshBasicMaterial({
          map: res.haloTex, color: 0xe0f2fe, transparent: true, opacity: 0.78,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
        }));
        const coreHalo = new THREE.Mesh(res.kCoreHaloGeo, coreHaloMat);
        coreHalo.position.set(0, 0.0, 0.28);
        headGroup.add(coreMesh, coreHalo);

        // 头顶蝴蝶结状奶油黄->冰蓝短耳
        topEars.position.set(0, 0.20, -0.02);
        const topEarL = new THREE.Mesh(res.kTopEarGeo, earMat);
        topEarL.rotation.set(0.12, 0.1, 0.88);
        const topEarR = new THREE.Mesh(res.kTopEarGeo, earMat);
        topEarR.rotation.set(0.12, -0.1, -0.88);
        topEars.add(topEarL, topEarR);
        headGroup.add(topEars);

        // 脸颊两侧短耳翼
        const cheekL = new THREE.Mesh(res.kCheekWingGeo, earMat);
        cheekL.position.set(-0.24, -0.02, 0.02);
        cheekL.scale.set(0.75, 1.0, 0.42);
        cheekL.rotation.z = 1.15;
        const cheekR = new THREE.Mesh(res.kCheekWingGeo, earMat);
        cheekR.position.set(0.24, -0.02, 0.02);
        cheekR.scale.set(0.75, 1.0, 0.42);
        cheekR.rotation.z = -1.15;
        headGroup.add(cheekL, cheekR);

        // 一对垂过下身的水滴形渐变超长垂耳
        baseEarSplay = 0.24;
        leftEar.position.set(-0.18, -0.02, -0.04);
        leftEar.rotation.z = -baseEarSplay;
        const leMesh = new THREE.Mesh(res.kLongEarGeo, earMat);
        leftEar.add(leMesh);

        rightEar.position.set(0.18, -0.02, -0.04);
        rightEar.rotation.z = baseEarSplay;
        const reMesh = new THREE.Mesh(res.kLongEarGeo, earMat);
        rightEar.add(reMesh);
        headGroup.add(leftEar, rightEar);

        // 倒 V 形半透明花瓣小领结 + 收细短尾身
        const collar = new THREE.Group();
        collar.position.set(0, 0.02, 0.02);
        for (let i = 0; i < 4; i++) {
          const ang = (i - 1.5) * 0.48;
          const petal = new THREE.Mesh(res.kCollarPetalGeo, earMat);
          petal.scale.set(0.85, 1.0, 0.36);
          petal.position.set(Math.sin(ang) * 0.10, -0.06, Math.cos(ang) * 0.08);
          petal.rotation.set(0.28, 0, Math.sin(ang) * 0.72 + Math.PI);
          collar.add(petal);
        }
        const tail = new THREE.Mesh(res.kTailGeo, tailMat);
        tail.position.set(0, 0.04, 0);

        bodyGroup.add(headGroup, collar, tail);
      } else {
        // ===== 努昂诺塔 luonnotar（图一，大头吉祥物比例，身高 ~1.65） =====
        const headMat = regFade(applyNacreFresnel(new THREE.MeshStandardMaterial({
          color: 0xeef6ff, emissive: 0x93c5fd, emissiveIntensity: 0.46,
          roughness: 0.25, metalness: 0.12, transparent: true, opacity: 0.94
        }), 'silvermoon-spirit-nacre'), true);
        const plumeMat = regFade(new THREE.MeshStandardMaterial({
          vertexColors: true, color: 0xffffff, emissive: 0x7dd3fc, emissiveIntensity: 0.50,
          roughness: 0.28, transparent: true, opacity: 0.9, side: THREE.DoubleSide
        }), true);
        const earMat = regFade(new THREE.MeshStandardMaterial({
          vertexColors: true, color: 0xffffff, emissive: 0xbae6fd, emissiveIntensity: 0.46,
          roughness: 0.28, transparent: true, opacity: 0.88, side: THREE.DoubleSide
        }), true);
        const cloakMat = regFade(new THREE.MeshStandardMaterial({
          vertexColors: true, color: 0xffffff, emissive: 0xf9a8d4, emissiveIntensity: 0.30,
          roughness: 0.32, transparent: true, opacity: 0.86, side: THREE.DoubleSide
        }), true);
        const skirtMat = regFade(new THREE.MeshStandardMaterial({
          map: res.starrySkirtTex, emissive: 0x1e3a8a, emissiveIntensity: 0.62,
          roughness: 0.42, transparent: true, opacity: 0.95, side: THREE.DoubleSide
        }), true);
        const moonGoldMat = regFade(new THREE.MeshBasicMaterial({
          color: 0xfef3c7, transparent: true, opacity: 0.96, side: THREE.DoubleSide
        }));
        const eyeMat = regFade(new THREE.MeshBasicMaterial({
          color: 0x94a3b8, transparent: true, opacity: 0.68
        }));
        const haloMat = regFade(applyNacreFresnel(new THREE.MeshStandardMaterial({
          color: 0xf8fafc, emissive: 0x7dd3fc, emissiveIntensity: 0.92,
          roughness: 0.2, metalness: 0.25, transparent: true, opacity: 0.88
        }), 'silvermoon-spirit-nacre'), true);
        const sparkMat = regFade(new THREE.MeshBasicMaterial({
          color: 0xfef9c3, transparent: true, opacity: 0.95
        }));

        // 明显放大、横向略扁的圆润团子大头
        headGroup.position.set(0, 0.34, 0.04);
        const headMesh = new THREE.Mesh(res.lHeadGeo, headMat);
        headMesh.scale.set(1.22, 0.95, 1.05);
        headGroup.add(headMesh);

        // 额头留足留白 + 奶油暖金胖弯月印记
        const foreheadMoon = new THREE.Mesh(res.lForeheadMoonGeo, moonGoldMat);
        foreheadMoon.position.set(0, 0.145, 0.388);
        headGroup.add(foreheadMoon);

        // 两只大幅拉开间距、落在下半脸的温柔向下弯弧闭眼
        const eyeL = new THREE.Mesh(res.lClosedEyeGeo, eyeMat);
        eyeL.position.set(-0.195, -0.095, 0.372);
        eyeL.rotation.set(0.08, -0.22, Math.PI * 1.14);
        const eyeR = new THREE.Mesh(res.lClosedEyeGeo, eyeMat);
        eyeR.position.set(0.195, -0.095, 0.372);
        eyeR.rotation.set(0.08, 0.22, Math.PI * 1.14);
        headGroup.add(eyeL, eyeR);

        // 头顶高挑向内弯的双层新月羽翼耳
        topEars.position.set(0, 0.30, -0.04);
        const plumeL1 = new THREE.Mesh(res.lTopPlumeMainGeo, plumeMat);
        plumeL1.position.set(-0.08, 0, 0);
        plumeL1.rotation.set(0.06, 0.15, 0.36);
        const plumeL2 = new THREE.Mesh(res.lTopPlumeSubGeo, plumeMat);
        plumeL2.position.set(-0.16, -0.02, -0.02);
        plumeL2.rotation.set(0.08, 0.22, 0.72);
        const plumeR1 = new THREE.Mesh(res.lTopPlumeMainGeo, plumeMat);
        plumeR1.position.set(0.08, 0, 0);
        plumeR1.scale.x = -1;
        plumeR1.rotation.set(0.06, -0.15, -0.36);
        const plumeR2 = new THREE.Mesh(res.lTopPlumeSubGeo, plumeMat);
        plumeR2.position.set(0.16, -0.02, -0.02);
        plumeR2.scale.x = -1;
        plumeR2.rotation.set(0.08, -0.22, -0.72);
        topEars.add(plumeL1, plumeL2, plumeR1, plumeR2);
        headGroup.add(topEars);

        // 脸颊微翘短翼
        const tuftL = new THREE.Mesh(res.lCheekTuftGeo, earMat);
        tuftL.position.set(-0.37, 0.01, 0.02);
        tuftL.rotation.z = 1.24;
        const tuftR = new THREE.Mesh(res.lCheekTuftGeo, earMat);
        tuftR.position.set(0.37, 0.01, 0.02);
        tuftR.scale.x = -1;
        tuftR.rotation.z = -1.24;
        headGroup.add(tuftL, tuftR);

        // 一对向左右大幅八字张开的超长宽大垂耳（下端嵌小月牙发光纹饰）
        baseEarSplay = 0.56;
        leftEar.position.set(-0.28, -0.04, -0.06);
        leftEar.rotation.z = -baseEarSplay;
        const lEarMesh = new THREE.Mesh(res.lLongEarGeo, earMat);
        const lMark = new THREE.Mesh(res.lEarMoonMarkGeo, moonGoldMat);
        lMark.position.set(0, -0.86, 0.048);
        leftEar.add(lEarMesh, lMark);

        rightEar.position.set(0.28, -0.04, -0.06);
        rightEar.rotation.z = baseEarSplay;
        const rEarMesh = new THREE.Mesh(res.lLongEarGeo, earMat);
        const rMark = new THREE.Mesh(res.lEarMoonMarkGeo, moonGoldMat);
        rMark.position.set(0, -0.86, 0.048);
        rightEar.add(rEarMesh, rMark);
        headGroup.add(leftEar, rightEar);

        // 胸前合十层叠花瓣斗篷 + 深蓝星空裙底
        const torso = new THREE.Group();
        torso.position.set(0, -0.06, 0.02);
        const starSkirt = new THREE.Mesh(res.lStarSkirtGeo, skirtMat);
        starSkirt.position.set(0, -0.22, -0.02);
        torso.add(starSkirt);

        const cloakFrontL = new THREE.Mesh(res.lCloakPetalGeo, cloakMat);
        cloakFrontL.position.set(-0.08, 0.02, 0.06);
        cloakFrontL.rotation.set(0.18, 0.25, -0.26);
        const cloakFrontR = new THREE.Mesh(res.lCloakPetalGeo, cloakMat);
        cloakFrontR.position.set(0.08, 0.02, 0.06);
        cloakFrontR.rotation.set(0.18, -0.25, 0.26);
        const cloakBack = new THREE.Mesh(res.lCloakPetalGeo, earMat);
        cloakBack.position.set(0, 0.02, -0.10);
        cloakBack.scale.set(1.25, 0.96, 0.72);
        const pawL = new THREE.Mesh(res.lPawGeo, headMat);
        pawL.position.set(-0.042, -0.08, 0.16);
        const pawR = new THREE.Mesh(res.lPawGeo, headMat);
        pawR.position.set(0.042, -0.08, 0.16);
        torso.add(cloakFrontL, cloakFrontR, cloakBack, pawL, pawR);

        // 后置新月圣环（留足 z=-0.46 间距不挡大头轮廓）+ 3 颗环绕十字星光点
        haloGroup = new THREE.Group();
        haloGroup.position.set(0, 0.14, -0.46);
        const mainArc = new THREE.Mesh(res.lBackCrescentGeo, haloMat);
        mainArc.rotation.z = Math.PI * 0.62;
        const thinArc = new THREE.Mesh(res.lBackThinArcGeo, moonGoldMat);
        thinArc.rotation.z = -0.35;
        const haloGlowMat = regFade(new THREE.MeshBasicMaterial({
          map: res.haloTex, color: 0xe0f2fe, transparent: true, opacity: 0.38,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
        }));
        const haloGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.75), haloGlowMat);
        haloGlow.position.z = -0.06;
        haloGroup.add(haloGlow, mainArc, thinArc);
        for (let i = 0; i < 3; i++) {
          const ang = (i * Math.PI * 2) / 3 + 0.4;
          const sp = new THREE.Mesh(res.lSparkStarGeo, sparkMat);
          sp.position.set(Math.cos(ang) * 0.86, Math.sin(ang) * 0.86, 0.04);
          sp.scale.set(0.75, 1.45, 0.75);
          haloGroup.add(sp);
        }

        bodyGroup.add(haloGroup, headGroup, torso);
      }

      return {
        root, bodyGroup, headGroup, leftEar, rightEar, topEars, detectRing, haloGroup,
        detectRingMat, detectFillMat, shadowMat, fadeMats, emissiveMats,
        baseHoverY, baseEarSplay, detectRadiusUnits,
        facingYaw: 0, kind
      };
    }

    syncMoonSpirits(spirits, dt) {
      const aliveIds = new Set();
      const t = this.time;

      for (const sp of spirits) {
        if (!sp._id) sp._id = this.nextEntityId++;
        aliveIds.add(sp._id);
        let h = this.spiritMeshes.get(sp._id);
        if (!h) {
          h = this.createMoonSpiritMesh(sp.kind || 'kuuhenki');
          this.spiritGroup.add(h.root);
          this.spiritMeshes.set(sp._id, h);
        }

        const p3 = worldTo3D(sp.x, sp.y);
        h.root.position.set(p3.x, 0, p3.z);
        const axWorld = (sp.anchorX !== undefined) ? sp.anchorX : sp.x;
        const ayWorld = (sp.anchorY !== undefined) ? sp.anchorY : sp.y;
        const a3 = worldTo3D(axWorld, ayWorld);
        const zoneRadiusUnits = sp.detectRadius ? (sp.detectRadius / PX_PER_UNIT) : h.detectRadiusUnits;

        // 平滑朝向移动方向（wobble/vanish 时轻轻面向镜头方便观赏歪头摇摆姿态）
        const spd = Math.hypot(sp.vx || 0, sp.vy || 0);
        let targetYaw = h.facingYaw;
        if (sp.state === 'wobble' || sp.state === 'bounce' || sp.state === 'vanish') {
          targetYaw = Math.atan2(this.camera.position.x - p3.x, this.camera.position.z - p3.z);
        } else if (spd > 6) {
          targetYaw = Math.atan2(sp.vx, sp.vy);
        } else {
          targetYaw = Math.atan2(this.camera.position.x - p3.x, this.camera.position.z - p3.z);
        }
        h.facingYaw = lerpAngle(h.facingYaw, targetYaw, 1 - Math.exp(-9 * dt));
        h.bodyGroup.rotation.y = h.facingYaw;

        const phase = sp.phase || 0;
        let opacityMult = 1.0;
        let emissiveMult = 1.0;
        let ringScale = zoneRadiusUnits;
        let ringOp = 0.64;
        let fillOp = 0.80;
        let ringColor = h.kind === 'luonnotar' ? 0xfef08a : 0x7dd3fc;

        if (sp.state === 'patrol') {
          const orbitDir = sp.orbitDir || 1;
          // 领地感应圈固定在地面 anchor 处，不随月灵漂移
          h.detectRing.position.set(a3.x - p3.x, 0.055, a3.z - p3.z);
          h.detectRing.rotation.y = t * 0.36 * orbitDir;
          ringScale = zoneRadiusUnits;
          ringColor = h.kind === 'luonnotar' ? 0xfef08a : 0x7dd3fc;
          ringOp = 0.64 + Math.sin(t * 2.8 + phase) * 0.12;
          fillOp = 0.80 + Math.sin(t * 2.8 + phase) * 0.08;

          h.bodyGroup.position.y = h.baseHoverY + Math.sin(t * 3.0 + phase) * 0.10;
          h.bodyGroup.rotation.x = 0.11 + 0.03 * Math.sin(t * 2.2 + phase);
          h.bodyGroup.rotation.z = -0.14 * orbitDir + 0.04 * Math.sin(t * 2.2 + phase);
          h.bodyGroup.scale.set(1, 1, 1);
          h.headGroup.rotation.z = -0.05 * orbitDir + 0.04 * Math.sin(t * 1.8 + phase);
          h.leftEar.rotation.z = -h.baseEarSplay - Math.sin(t * 2.8 + phase) * 0.09;
          h.rightEar.rotation.z = h.baseEarSplay + Math.sin(t * 2.8 + phase) * 0.09;
          h.leftEar.rotation.x = -0.14 + Math.sin(t * 2.4 + phase) * 0.06;
          h.rightEar.rotation.x = -0.14 - Math.sin(t * 2.4 + phase) * 0.06;
          h.topEars.rotation.z = Math.sin(t * 2.8 + phase) * 0.06;
        } else if (sp.state === 'chase') {
          h.detectRing.position.set(0, 0.055, 0);
          h.detectRing.rotation.y = -t * 1.4;
          h.bodyGroup.position.y = h.baseHoverY + 0.04 + Math.sin(t * 5.2 + phase) * 0.09;
          h.bodyGroup.rotation.x = 0.24;
          h.bodyGroup.rotation.z = Math.sin(t * 5.0 + phase) * 0.06;
          h.bodyGroup.scale.set(0.96, 1.05, 0.98);
          h.headGroup.rotation.z = -0.04 * Math.sin(t * 5.0 + phase);
          h.leftEar.rotation.z = -h.baseEarSplay - 0.10;
          h.rightEar.rotation.z = h.baseEarSplay + 0.10;
          h.leftEar.rotation.x = -0.34 + Math.sin(t * 7.2 + phase) * 0.08;
          h.rightEar.rotation.x = -0.34 - Math.sin(t * 7.2 + phase) * 0.08;
          h.topEars.rotation.z = Math.sin(t * 6.5 + phase) * 0.07;
          emissiveMult = 1.32;
          ringScale = 1.15 + Math.sin(t * 7.5 + phase) * 0.08;
          ringOp = 0.52 + Math.sin(t * 7.5 + phase) * 0.12;
          fillOp = 0.34;
          ringColor = (Math.sin(t * 6.0 + phase) > 0) ? 0xf9a8d4 : 0x7dd3fc;
        } else if (sp.state === 'wobble') {
          // 停止追击放弃：明显歪头大幅左右摇摆 + Q 弹挤压 + 相位滞后甩耳 + 感应圈消失
          h.detectRing.position.set(0, 0.055, 0);
          const wt = t * 7.5 + phase;
          const sway = Math.sin(wt) * 0.36;
          const earLag = Math.sin(wt - 0.85) * 0.30;
          const sq = Math.sin(wt * 2.0) * 0.12;
          h.bodyGroup.position.y = h.baseHoverY + Math.abs(Math.sin(wt)) * 0.11;
          h.bodyGroup.rotation.x = 0.08;
          h.bodyGroup.rotation.z = sway;
          h.bodyGroup.scale.set(1.0 + sq, 1.0 - sq, 1.0 + sq * 0.4);
          h.headGroup.rotation.z = sway * 0.35;
          h.leftEar.rotation.z = -h.baseEarSplay - 0.16 + earLag;
          h.rightEar.rotation.z = h.baseEarSplay + 0.16 + earLag;
          h.leftEar.rotation.x = Math.cos(wt - 0.85) * 0.14;
          h.rightEar.rotation.x = -Math.cos(wt - 0.85) * 0.14;
          h.topEars.rotation.z = Math.sin(wt - 0.35) * 0.22;
          ringScale = zoneRadiusUnits * 0.35;
          ringOp = 0.0;
          fillOp = 0.0;
          emissiveMult = 0.92;
        } else if (sp.state === 'bounce') {
          h.detectRing.position.set(0, 0.055, 0);
          const bt = Math.max(0, Math.min(1, (1.2 - (sp.stateTimer || 0)) / 1.2));
          const damp = Math.exp(-bt * 4.5);
          const boing = Math.sin(bt * 24.0) * 0.24 * damp;
          h.bodyGroup.position.y = h.baseHoverY + Math.sin(bt * Math.PI) * 0.32;
          h.bodyGroup.rotation.x = -0.18 * damp;
          h.bodyGroup.rotation.z = Math.sin(bt * 16.0) * 0.28 * damp;
          h.bodyGroup.scale.set(1.0 + boing, 1.0 - boing, 1.0 + boing * 0.4);
          h.leftEar.rotation.z = -h.baseEarSplay - 0.24 * damp;
          h.rightEar.rotation.z = h.baseEarSplay + 0.24 * damp;
          ringScale = zoneRadiusUnits * 0.42;
          ringOp = 0.0;
          fillOp = 0.0;
          emissiveMult = 1.25;
        } else if (sp.state === 'vanish') {
          h.detectRing.position.set(0, 0.055, 0);
          const vp = Math.max(0, Math.min(1, sp.vanishProgress || 0));
          opacityMult = Math.max(0, 1.0 - vp);
          const sc = 1.0 - vp * 0.72;
          h.bodyGroup.position.y = h.baseHoverY + vp * 0.65;
          h.bodyGroup.scale.setScalar(sc);
          h.bodyGroup.rotation.z = Math.sin(t * 6.0 + phase) * 0.14;
          ringScale = zoneRadiusUnits * (1.0 - vp * 0.65);
          ringOp = 0.0;
          fillOp = 0.0;
        }

        if (h.haloGroup) {
          h.haloGroup.rotation.z = Math.sin(t * 1.4 + phase) * 0.16;
          h.haloGroup.rotation.y += dt * (sp.state === 'chase' ? 1.1 : 0.45);
        }

        h.detectRing.scale.setScalar(ringScale);
        h.detectRingMat.opacity = ringOp;
        h.detectRingMat.color.setHex(ringColor);
        h.detectFillMat.opacity = fillOp;
        h.shadowMat.opacity = (h.kind === 'luonnotar' ? 0.52 : 0.42) * opacityMult;

        for (const fm of h.fadeMats) {
          fm.mat.opacity = fm.baseOp * opacityMult;
        }
        for (const em of h.emissiveMats) {
          em.mat.emissiveIntensity = em.baseEmissive * emissiveMult;
        }
      }

      // 清理已移除的月灵（仅销毁实例独立材质，保留共享几何体/纹理）
      for (const [id, h] of this.spiritMeshes.entries()) {
        if (!aliveIds.has(id)) {
          this.spiritGroup.remove(h.root);
          for (const fm of h.fadeMats) fm.mat.dispose();
          h.detectRingMat.dispose();
          h.detectFillMat.dispose();
          h.shadowMat.dispose();
          this.spiritMeshes.delete(id);
        }
      }
    }

    syncPickups(pickups) {
      const aliveIds = new Set();
      for (const item of pickups) {
        if (!item._id) item._id = this.nextEntityId++;
        aliveIds.add(item._id);
        let holder = this.pickupMeshes.get(item._id);
        if (!holder) {
          holder = new THREE.Group();
          if (!this.contactShadowTex) this.contactShadowTex = createContactShadowTexture();

          // 贴地深色接触投影，在磨砂地板上凸显掉落物立体感
          const groundShadow = new THREE.Mesh(
            new THREE.PlaneGeometry(1.5, 1.5),
            new THREE.MeshBasicMaterial({ map: this.contactShadowTex, transparent: true, opacity: 0.72, depthWrite: false })
          );
          groundShadow.rotation.x = -Math.PI * 0.5;
          groundShadow.position.y = 0.045;
          holder.add(groundShadow);

          // 贴地浅色呼吸底圈，任何角度一眼看清掉落物位置（净化铃强化为最高醒目度）
          const isCleanseItem = item.kind === 'cleanse';
          const isBenchItem = item.kind === 'bench';
          const ringColor = isCleanseItem ? 0x5eead4 : (isBenchItem ? 0xfbbf24 : 0xfde68a);
          const groundRingMat = new THREE.MeshBasicMaterial({
            color: ringColor,
            transparent: true,
            opacity: isCleanseItem ? 0.90 : (isBenchItem ? 0.82 : 0.65),
            side: THREE.DoubleSide,
            depthWrite: false,
            blending: THREE.AdditiveBlending
          });
          groundRingMat.userData.outlineParameters = { visible: false };
          const groundRing = new THREE.Mesh(
            new THREE.RingGeometry(
              isCleanseItem ? 0.90 : (isBenchItem ? 0.72 : 0.62),
              isCleanseItem ? 1.18 : (isBenchItem ? 0.92 : 0.78),
              isCleanseItem ? 32 : 28
            ),
            groundRingMat
          );
          groundRing.rotation.x = -Math.PI * 0.5;
          groundRing.position.y = 0.055;
          holder.add(groundRing);

          let beaconBeam = null;
          let pulseWave = null;
          const visual = new THREE.Group();
          if (isCleanseItem) {
            // 净化铃专属：高耸半透明青白净化光柱 + 扩散声波地环 + 双重交叉光环
            const beamMat = new THREE.MeshBasicMaterial({
              color: 0x67e8f9,
              transparent: true,
              opacity: 0.26,
              side: THREE.DoubleSide,
              depthWrite: false,
              blending: THREE.AdditiveBlending
            });
            beamMat.userData.outlineParameters = { visible: false };
            beaconBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.48, 4.8, 16, 1, true), beamMat);
            beaconBeam.position.y = 2.4;
            holder.add(beaconBeam);

            const waveMat = new THREE.MeshBasicMaterial({
              color: 0xa5f3fc,
              transparent: true,
              opacity: 0.72,
              side: THREE.DoubleSide,
              depthWrite: false,
              blending: THREE.AdditiveBlending
            });
            waveMat.userData.outlineParameters = { visible: false };
            pulseWave = new THREE.Mesh(new THREE.RingGeometry(0.52, 0.66, 28), waveMat);
            pulseWave.rotation.x = -Math.PI * 0.5;
            pulseWave.position.y = 0.06;
            holder.add(pulseWave);

            const bell = new THREE.Mesh(
              new THREE.ConeGeometry(0.54, 0.84, 14),
              new THREE.MeshStandardMaterial({ color: 0xa5f3fc, emissive: 0x22d3ee, emissiveIntensity: 1.35, metalness: 0.55, roughness: 0.16 })
            );
            const clapper = new THREE.Mesh(
              new THREE.SphereGeometry(0.16, 10, 8),
              new THREE.MeshBasicMaterial({ color: 0xffffff })
            );
            clapper.position.y = -0.38;
            const ringMat1 = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.92 });
            ringMat1.userData.outlineParameters = { visible: false };
            const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.065, 8, 28), ringMat1);
            ring1.rotation.x = Math.PI * 0.5;
            ring1.position.y = -0.35;
            const ringMat2 = new THREE.MeshBasicMaterial({ color: 0x5eead4, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending });
            ringMat2.userData.outlineParameters = { visible: false };
            const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.038, 8, 28), ringMat2);
            ring2.rotation.set(Math.PI * 0.25, 0.4, 0.25);
            visual.add(bell, clapper, ring1, ring2);
          } else if (isBenchItem) {
            // 迷你「发条浮环」奖励道具：绯红丝绒中心宝石 + 两侧香槟金半环弧 + 青蓝发光圈
            const cushion = new THREE.Mesh(
              new THREE.SphereGeometry(0.32, 16, 12),
              new THREE.MeshStandardMaterial({ color: 0x9b111e, emissive: 0x450a0a, emissiveIntensity: 0.5, roughness: 0.5, metalness: 0.1 })
            );
            cushion.scale.set(1, 0.62, 1);
            const goldMat = new THREE.MeshStandardMaterial({ color: 0xe7d2aa, emissive: 0xb45309, emissiveIntensity: 0.35, metalness: 0.8, roughness: 0.28 });
            const arcL = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.065, 8, 20, Math.PI * 0.7), goldMat);
            arcL.rotation.set(Math.PI * 0.5, 0, Math.PI * 0.65);
            const arcR = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.065, 8, 20, Math.PI * 0.7), goldMat);
            arcR.rotation.set(Math.PI * 0.5, 0, -Math.PI * 0.35);
            const halo = new THREE.Mesh(
              new THREE.TorusGeometry(0.52, 0.025, 8, 32),
              new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending })
            );
            halo.rotation.x = Math.PI * 0.35;
            visual.add(cushion, arcL, arcR, halo);
          } else {
            const gMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0xd97706, emissiveIntensity: 0.75, metalness: 0.85, roughness: 0.22 });
            const rim = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.12, 8, 16), gMat);
            for (let t = 0; t < 6; t++) {
              const ang = (t * Math.PI * 2) / 6;
              const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.18), gMat);
              tooth.position.set(Math.cos(ang) * 0.58, Math.sin(ang) * 0.58, 0);
              tooth.rotation.z = ang;
              rim.add(tooth);
            }
            visual.add(rim);
          }
          holder.add(visual);
          holder.userData = { visual, groundRing, groundRingMat, beaconBeam, pulseWave, kind: item.kind };
          this.pickupGroup.add(holder);
          this.pickupMeshes.set(item._id, holder);
        }
        const p3 = worldTo3D(item.x, item.y);
        const pulse = Math.sin(this.time * 4.2 + item.phase);
        holder.position.set(p3.x, 0, p3.z);
        const { visual, groundRing, groundRingMat, beaconBeam, pulseWave, kind } = holder.userData;
        visual.position.y = (kind === 'cleanse' ? 1.22 : 1.05) + Math.sin(this.time * 3.5 + item.phase) * 0.22;
        visual.rotation.y = this.time * (kind === 'cleanse' ? 2.8 : 2.1) + item.phase;
        const ringScale = 1.0 + pulse * (kind === 'cleanse' ? 0.18 : 0.12);
        groundRing.scale.set(ringScale, ringScale, 1);
        groundRingMat.opacity = (kind === 'cleanse' ? 0.72 : 0.5) + pulse * 0.22;
        if (beaconBeam) {
          beaconBeam.material.opacity = 0.20 + Math.sin(this.time * 5.0 + item.phase) * 0.08;
        }
        if (pulseWave) {
          const w = (this.time * 1.4 + item.phase) % 1;
          pulseWave.scale.setScalar(0.8 + w * 1.7);
          pulseWave.material.opacity = (1 - w) * 0.72;
        }
      }

      for (const [id, mesh] of this.pickupMeshes.entries()) {
        if (!aliveIds.has(id)) {
          this.pickupGroup.remove(mesh);
          this.pickupMeshes.delete(id);
        }
      }
    }

    syncCrystalTraps(traps) {
      const aliveIds = new Set();
      for (const trap of traps) {
        if (!trap._id) trap._id = this.nextEntityId++;
        aliveIds.add(trap._id);
        let g = this.trapMeshes.get(trap._id);
        if (!g) {
          g = new THREE.Group();
          const r3 = trap.radius / PX_PER_UNIT;
          const disk = new THREE.Mesh(
            new THREE.CircleGeometry(r3, 32),
            new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.24, depthWrite: false })
          );
          disk.rotation.x = -Math.PI * 0.5;
          disk.position.y = 0.05;
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(r3 * 0.92, r3, 36),
            new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
          );
          ring.rotation.x = -Math.PI * 0.5;
          ring.position.y = 0.07;

          const cryMat = new THREE.MeshStandardMaterial({
            color: 0xfbbf24,
            emissive: 0xb45309,
            emissiveIntensity: 0.55,
            transparent: true,
            opacity: 0.88,
            roughness: 0.18,
            metalness: 0.35
          });
          // 5 根破土而出的立体琥珀晶簇
          const spires = [];
          for (let i = 0; i < 5; i++) {
            const ang = (i * Math.PI * 2) / 5 + (i % 2) * 0.3;
            const dist = i === 0 ? 0.12 : r3 * 0.52;
            const h = i === 0 ? 1.5 : 0.8 + (i % 2) * 0.35;
            const spire = new THREE.Mesh(new THREE.ConeGeometry(0.28, h, 5), cryMat);
            spire.position.set(Math.cos(ang) * dist, h * 0.45, Math.sin(ang) * dist);
            spire.rotation.set((Math.random() - 0.5) * 0.35, ang, (Math.random() - 0.5) * 0.35);
            spire.castShadow = true;
            spires.push(spire);
            g.add(spire);
          }
          g.add(disk, ring);
          g.userData = { ring, disk, spires };
          this.trapGroup.add(g);
          this.trapMeshes.set(trap._id, g);
        }
        const p3 = worldTo3D(trap.x, trap.y);
        g.position.set(p3.x, 0, p3.z);
        const fade = Math.min(1, trap.remaining / 1.2);
        g.userData.ring.rotation.z = this.time * 0.8;
        g.userData.disk.material.opacity = 0.18 + Math.sin(this.time * 4 + trap.phase) * 0.06;
        g.scale.setScalar(0.95 + fade * 0.05);
      }

      for (const [id, g] of this.trapMeshes.entries()) {
        if (!aliveIds.has(id)) {
          this.trapGroup.remove(g);
          this.trapMeshes.delete(id);
        }
      }
    }

    syncTransientFX(state) {
      // 对象池复用：彻底消除每帧 new / dispose 材质与几何体带来的 GC 微卡顿
      for (let i = 0; i < this.beamPool.length; i++) {
        const cyl = this.beamPool[i];
        const b = state.beams[i];
        if (b) {
          const a3 = worldTo3D(b.fromX, b.fromY);
          const b3 = worldTo3D(b.toX, b.toY);
          this.tmpVec3.set(a3.x, 1.85, a3.z);
          this.tmpVec3B.set(b3.x, 2.05, b3.z);
          const dist = Math.max(0.1, this.tmpVec3.distanceTo(this.tmpVec3B));
          const alpha = Math.max(0, b.life / b.maxLife);
          const r = 0.18 * alpha + 0.05;
          cyl.visible = true;
          cyl.position.copy(this.tmpVec3).lerp(this.tmpVec3B, 0.5);
          this.tmpVec3C.subVectors(this.tmpVec3B, this.tmpVec3).normalize();
          cyl.quaternion.setFromUnitVectors(this.tmpUpVec, this.tmpVec3C);
          cyl.scale.set(r, dist, r);
          cyl.material.opacity = alpha;
        } else {
          cyl.visible = false;
        }
      }

      for (let i = 0; i < this.wavePool.length; i++) {
        const mesh = this.wavePool[i];
        const w = state.interferenceWaves[i];
        if (w) {
          const p3 = worldTo3D(w.x, w.y);
          const r3 = Math.max(0.15, w.r / PX_PER_UNIT);
          const alpha = Math.max(0, 1 - w.r / w.maxR);
          mesh.visible = true;
          mesh.position.set(p3.x, 0.1, p3.z);
          mesh.scale.set(r3, r3, 1);
          mesh.material.color.set(w.color);
          mesh.material.opacity = alpha * 0.85;
        } else {
          mesh.visible = false;
        }
      }

      for (let i = 0; i < this.particlePool.length; i++) {
        const m = this.particlePool[i];
        const pt = state.particles[i];
        if (pt) {
          const p3 = worldTo3D(pt.x, pt.y);
          const lifeRatio = Math.max(0, pt.life / pt.maxLife);
          m.visible = true;
          m.position.set(p3.x, 0.6 + (1 - lifeRatio) * 1.4, p3.z);
          m.scale.setScalar((pt.size / 3.0) * lifeRatio + 0.25);
          m.material.color.set(pt.color);
          m.material.opacity = lifeRatio;
        } else {
          m.visible = false;
        }
      }

      for (let i = 0; i < this.afterimagePool.length; i++) {
        const ghost = this.afterimagePool[i];
        const ai = state.afterimages[i];
        if (ai) {
          const p3 = worldTo3D(ai.x, ai.y);
          const r = Math.max(0, ai.alpha);
          ghost.visible = true;
          ghost.position.set(p3.x, 1.18, p3.z);
          ghost.material.opacity = r * 0.48;
          ghost.scale.set(0.82 + (1 - r) * 0.28, 0.5 + r * 0.5, 0.82 + (1 - r) * 0.28);
        } else {
          ghost.visible = false;
        }
      }
    }

    renderOverlay2D(state, mode = 'playing') {
      if (!this.overlayCtx) return;
      const ctx = this.overlayCtx;
      ctx.clearRect(0, 0, this.width, this.height);

      // 屏幕外掉落物边缘方向导航指示（仅战斗中显示，按 gear -> bench -> cleanse 优先级绘制，净化铃最高置顶）
      if (mode === 'playing' && state && state.player && Array.isArray(state.pickups) && state.pickups.length > 0) {
        const padX = this.isMobile ? 32 : 44;
        const padTop = this.isMobile ? 48 : 58;
        const padBottom = this.isMobile ? 32 : 42;
        if (this.width > padX * 2 + 10 && this.height > padTop + padBottom + 10) {
          const cx = this.width * 0.5;
          const cy = this.height * 0.5;
          const minX = padX;
          const maxX = this.width - padX;
          const minY = padTop;
          const maxY = this.height - padBottom;
          const inset = this.isMobile ? 15 : 18;
          const badgeFont = this.isMobile ? 10 : 11;
          const priorityOrder = ['gear', 'bench', 'cleanse'];

          for (const targetKind of priorityOrder) {
            for (const item of state.pickups) {
              if ((item.kind || 'gear') !== targetKind) continue;
              const p3 = worldTo3D(item.x, item.y);
              this.tmpVec3.set(p3.x, 1.0, p3.z).project(this.camera);
              const sx = (this.tmpVec3.x * 0.5 + 0.5) * this.width;
              const sy = (-this.tmpVec3.y * 0.5 + 0.5) * this.height;
              const inFront = this.tmpVec3.z >= -1 && this.tmpVec3.z <= 1;
              if (inFront && sx >= 18 && sx <= this.width - 18 && sy >= 18 && sy <= this.height - 18) continue;

              let dx = sx - cx;
              let dy = sy - cy;
              if (this.tmpVec3.z > 1) {
                dx = -dx;
                dy = -dy;
              }
              if (Math.hypot(dx, dy) < 1e-4) {
                dx = 0;
                dy = 1;
              }

              let tMin = Infinity;
              if (dx > 1e-6) tMin = Math.min(tMin, (maxX - cx) / dx);
              else if (dx < -1e-6) tMin = Math.min(tMin, (minX - cx) / dx);
              if (dy > 1e-6) tMin = Math.min(tMin, (maxY - cy) / dy);
              else if (dy < -1e-6) tMin = Math.min(tMin, (minY - cy) / dy);
              tMin = Math.max(0, tMin);

              const ax = cx + dx * tMin;
              const ay = cy + dy * tMin;
              const angle = Math.atan2(dy, dx);
              const isBench = targetKind === 'bench';
              const isCleanse = targetKind === 'cleanse';
              const phase = item.phase || 0;

              const mainColor = isCleanse ? '#67e8f9' : (isBench ? '#fef08a' : '#fde047');
              const glowColor = isCleanse ? '#22d3ee' : (isBench ? '#38bdf8' : '#f59e0b');
              const strokeColor = isCleanse
                ? 'rgba(94, 234, 212, 0.98)'
                : (isBench ? 'rgba(103, 232, 249, 0.94)' : 'rgba(253, 224, 71, 0.78)');
              const icon = isCleanse ? '🔔' : (isBench ? '✦' : '⚙');
              const pulse = isCleanse
                ? Math.sin(this.time * 7.2)
                : (isBench ? Math.sin(this.time * 6.0) : Math.sin(this.time * 3.4 + phase));
              const scale = (this.isMobile ? 0.92 : 1.0) * (
                isCleanse ? 1.18 + pulse * 0.16 : (isBench ? 1.04 + pulse * 0.11 : 1.0 + pulse * 0.06)
              );
              const alpha = isCleanse ? 0.92 + pulse * 0.08 : (isBench ? 0.88 + pulse * 0.12 : 0.84 + pulse * 0.12);

              // 净化铃专属：扩散声波提醒环
              if (isCleanse) {
                const wave = (this.time * 1.65) % 1;
                ctx.save();
                ctx.translate(ax, ay);
                ctx.globalAlpha = (1 - wave) * 0.78;
                ctx.strokeStyle = '#5eead4';
                ctx.lineWidth = 2.0;
                ctx.beginPath();
                ctx.arc(0, 0, 7 + wave * 15, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
              }

              // 锐利双翼箭头（Chevron / 菱形尖标）
              ctx.save();
              ctx.globalAlpha = Math.max(0.45, Math.min(1, alpha));
              ctx.translate(ax, ay);
              ctx.rotate(angle);
              ctx.scale(scale, scale);
              ctx.shadowColor = glowColor;
              ctx.shadowBlur = isCleanse ? 18 : (isBench ? 13 : 9);
              ctx.beginPath();
              ctx.moveTo(8, 0);
              ctx.lineTo(-7, 6.5);
              ctx.lineTo(-3.5, 0);
              ctx.lineTo(-7, -6.5);
              ctx.closePath();
              ctx.fillStyle = mainColor;
              ctx.fill();
              ctx.shadowBlur = 0;
              ctx.strokeStyle = '#0b1328';
              ctx.lineWidth = 1.6;
              ctx.lineJoin = 'round';
              ctx.stroke();
              if (isCleanse) {
                ctx.beginPath();
                ctx.moveTo(5.2, 0);
                ctx.lineTo(-2.6, 3.1);
                ctx.lineTo(-0.4, 0);
                ctx.lineTo(-2.6, -3.1);
                ctx.closePath();
                ctx.fillStyle = '#ffffff';
                ctx.fill();
                ctx.beginPath();
                ctx.moveTo(-4.8, 8.8);
                ctx.lineTo(-9.2, 6.2);
                ctx.moveTo(-4.8, -8.8);
                ctx.lineTo(-9.2, -6.2);
                ctx.strokeStyle = 'rgba(165, 243, 252, 0.9)';
                ctx.lineWidth = 1.4;
                ctx.stroke();
              } else if (isBench) {
                ctx.beginPath();
                ctx.moveTo(4.5, 0);
                ctx.lineTo(-2.5, 2.8);
                ctx.lineTo(-0.5, 0);
                ctx.lineTo(-2.5, -2.8);
                ctx.closePath();
                ctx.fillStyle = '#67e8f9';
                ctx.fill();
              }
              ctx.restore();

              // 箭头内侧缩进距离徽章
              const distM = Math.max(1, Math.round(Math.hypot(item.x - state.player.x, item.y - state.player.y) / PX_PER_UNIT));
              const label = isCleanse ? `🔔净化 ${distM}m` : `${icon}${distM}m`;
              ctx.save();
              ctx.globalAlpha = Math.max(0.55, Math.min(1, alpha));
              ctx.font = `700 ${badgeFont}px "PingFang SC", "Microsoft YaHei", sans-serif`;
              const textW = ctx.measureText(label).width;
              const bw = Math.ceil(textW + (isCleanse ? (this.isMobile ? 11 : 14) : (this.isMobile ? 9 : 11)));
              const bh = isCleanse ? (this.isMobile ? 18 : 20) : (this.isMobile ? 16 : 18);
              const bxRaw = ax - Math.cos(angle) * (inset + bw * 0.25);
              const byRaw = ay - Math.sin(angle) * (inset + bh * 0.35);
              const bx = Math.max(6, Math.min(this.width - bw - 6, bxRaw - bw * 0.5));
              const by = Math.max(6, Math.min(this.height - bh - 6, byRaw - bh * 0.5));
              ctx.fillStyle = isCleanse ? 'rgba(8, 28, 44, 0.92)' : 'rgba(10, 16, 36, 0.84)';
              ctx.strokeStyle = strokeColor;
              ctx.lineWidth = isCleanse ? 1.6 : 1.1;
              ctx.shadowColor = glowColor;
              ctx.shadowBlur = isCleanse ? 13 : (isBench ? 9 : 6);
              ctx.beginPath();
              ctx.roundRect(bx, by, bw, bh, bh * 0.5);
              ctx.fill();
              ctx.shadowBlur = 0;
              ctx.stroke();
              ctx.fillStyle = '#f8fafc';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(label, bx + bw * 0.5, by + bh * 0.5 + 0.5);
              ctx.restore();
            }
          }
        }
      }

      // 对白气泡（投影自 3D 头顶位置，手机端自动换行防遮挡）
      const fontSize = this.isMobile ? 11 : 13;
      const lineH = this.isMobile ? 15 : 18;
      const padX = this.isMobile ? 9 : 12;
      const padY = this.isMobile ? 5 : 6;
      const radius = this.isMobile ? 10 : 12;
      const maxBoxW = this.isMobile ? Math.min(220, this.width * 0.56) : 280;
      const maxTextW = Math.max(80, maxBoxW - padX * 2);

      for (const b of state.dialogBubbles) {
        const entity = b.who === 'player' ? state.player : state.columbina;
        const p3 = worldTo3D(entity.x, entity.y);
        const headY = b.who === 'player' ? 4.15 : 4.85;
        const sc = this.projectToScreen(p3.x, headY, p3.z);
        if (!sc.visible) continue;

        const alpha = b.remaining < 0.4 ? Math.max(0, b.remaining / 0.4) : 1;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `700 ${fontSize}px "PingFang SC", "Microsoft YaHei", sans-serif`;

        // 中文逐字自动换行
        const lines = [];
        let cur = '';
        for (const ch of String(b.text || '')) {
          const test = cur + ch;
          if (cur && ctx.measureText(test).width > maxTextW) {
            lines.push(cur);
            cur = ch;
          } else {
            cur = test;
          }
        }
        if (cur) lines.push(cur);

        let maxLineW = 0;
        for (const ln of lines) {
          const w = ctx.measureText(ln).width;
          if (w > maxLineW) maxLineW = w;
        }
        const bw = Math.min(maxBoxW, Math.ceil(maxLineW + padX * 2));
        const bh = lines.length * lineH + padY * 2;
        const bx = Math.max(8, Math.min(this.width - bw - 8, sc.x - bw * 0.5));
        const by = Math.max(8, sc.y - bh - 12);

        const grad = ctx.createLinearGradient(bx, by, bx, by + bh);
        if (b.who === 'player') {
          grad.addColorStop(0, 'rgba(18, 28, 56, 0.88)');
          grad.addColorStop(1, 'rgba(10, 16, 36, 0.82)');
        } else {
          grad.addColorStop(0, 'rgba(48, 18, 56, 0.88)');
          grad.addColorStop(1, 'rgba(28, 10, 36, 0.82)');
        }
        ctx.fillStyle = grad;
        ctx.strokeStyle = b.who === 'player' ? 'rgba(125, 211, 252, 0.78)' : 'rgba(244, 114, 182, 0.78)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, radius);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const tx = bx + bw * 0.5;
        for (let i = 0; i < lines.length; i++) {
          ctx.fillText(lines[i], tx, by + padY + lineH * (i + 0.5));
        }
        ctx.restore();
      }

      // 飘字提示
      for (const ft of state.floatingTexts) {
        const p3 = worldTo3D(ft.x, ft.y);
        const sc = this.projectToScreen(p3.x, 3.6 + (1 - ft.life / ft.maxLife) * 1.4, p3.z);
        if (!sc.visible) continue;
        ctx.save();
        ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        ctx.font = `900 ${ft.size || 14}px "PingFang SC", "Microsoft YaHei", sans-serif`;
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        ctx.lineWidth = 4;
        ctx.strokeText(ft.text, sc.x, sc.y);
        ctx.fillStyle = ft.color || '#fef08a';
        ctx.fillText(ft.text, sc.x, sc.y);
        ctx.restore();
      }
    }

    render(state, mode = 'playing', rawDt = 0.016) {
      const dt = Math.min(0.05, Math.max(0.0005, rawDt || 0.016));
      this.time += dt;
      this.zoom += (this.targetZoom - this.zoom) * (1 - Math.exp(-10 * dt));

      if (state.obstacles) this.syncObstacles(state.obstacles);

      // 旋转古月石柱虹彩新月环与月珠，并动态驱动发光蓝花海（危机染红！）
      if (this.clockworkPillars) {
        for (const p of this.clockworkPillars) {
          p.gearRing.rotation.y += dt * p.spin * 1.4;
          p.crystal.rotation.y += dt * 1.1;
          p.crystal.position.y = 3.35 + Math.sin(this.time * 2.1 + p.spin * 10) * 0.14;
        }
      }
      if (this.obstacleGroups) {
        for (const og of this.obstacleGroups) {
          if (og.halo) og.halo.rotation.z += dt * 0.9;
        }
      }
      if (this.waterShaderMat) {
        this.waterShaderMat.uniforms.uTime.value = this.time;
      }
      if (this.moonBeams) {
        for (const b of this.moonBeams) {
          b.mat.opacity = Math.max(0.03, b.baseOpacity + Math.sin(this.time * b.speed + b.phase) * 0.022);
        }
      }
      if (this.flowerPetalMat) {
        this.flowerPetalMat.emissiveIntensity = 1.02 + Math.sin(this.time * 2.4) * 0.15;
      }
      if (this.starField) this.starField.rotation.y += dt * 0.01;
      if (this.hangingVines) {
        for (const v of this.hangingVines) {
          v.group.rotation.z = Math.sin(this.time * 0.85 + v.phase) * 0.055;
          v.group.rotation.y = v.baseRotY + Math.cos(this.time * 0.55 + v.phase) * 0.08;
        }
      }
      if (this.mistPlanes) {
        for (const m of this.mistPlanes) {
          m.mesh.position.x = m.baseX + Math.sin(this.time * m.speed + m.phase) * m.amp;
        }
      }
      if (this.spiritMotes && this.moteSpeeds) {
        const pos = this.spiritMotes.geometry.attributes.position;
        for (let i = 0; i < this.moteSpeeds.length; i++) {
          let ny = pos.getY(i) + this.moteSpeeds[i] * dt;
          if (ny > 8.4) ny = 0.35;
          pos.setY(i, ny);
          pos.setX(i, pos.getX(i) + Math.sin(this.time * 0.6 + i) * 0.12 * dt);
        }
        pos.needsUpdate = true;
      }

      // 更新玩家：桑多涅
      const p = state.player;
      const p3 = worldTo3D(p.x, p.y);
      const sandActor = this.actors.sandrone;
      if (sandActor) {
        sandActor.root.position.set(p3.x, 0, p3.z);
        const speedMag = Math.hypot(p.vx || 0, p.vy || 0);
        if (speedMag > 6) {
          const targetYaw = Math.atan2(p.vx, p.vy);
          sandActor.facingAngle = lerpAngle(sandActor.facingAngle, targetYaw, 1 - Math.exp(-15 * dt));
        } else if (mode === 'title') {
          sandActor.facingAngle = lerpAngle(sandActor.facingAngle, Math.PI * 0.35, 1 - Math.exp(-5 * dt));
        }
        if (sandActor.modelWrap) {
          sandActor.modelWrap.rotation.y = sandActor.facingAngle;
          // 仅在贴图解码完毕后才允许切换可见与受击无敌闪烁，杜绝黑模闪现
          if (sandActor.isRevealed) {
            sandActor.modelWrap.visible = !(p.invulnTimer > 0 && Math.floor(this.time * 16) % 2 === 0);
          }
        }
        if (sandActor.standeeGroup.visible) {
          sandActor.standeeGroup.rotation.y = Math.atan2(this.camera.position.x - p3.x, this.camera.position.z - p3.z);
        }
        const isRiding = (p.benchTimer || 0) > 0;
        sandActor.baseRing.rotation.z = -this.time * (isRiding ? 2.1 : 0.9);
        if (sandActor.magnetRing) sandActor.magnetRing.rotation.z += dt * 0.22;

        // 驱动「发条浮环（凳子.pmx）」显隐、旋转、斜向星轨与右侧金色剩余时间弧条
        if (sandActor.benchGroup) {
          const showBench = isRiding && sandActor.isRevealed;
          sandActor.benchGroup.visible = showBench;
          if (showBench) {
            sandActor.benchGroup.rotation.y = sandActor.facingAngle;
            sandActor.benchGroup.position.y = Math.sin(this.time * 3.2) * 0.06;
            const dashBoost = p.dashActive ? 1 : 0;
            sandActor.benchGearAngle += dt * (dashBoost ? 6.5 : 1.5);
            if (sandActor.benchBones && sandActor.benchBones.Bone_GearAll01_M) {
              const gBone = sandActor.benchBones.Bone_GearAll01_M;
              this.tmpEuler.set(0, sandActor.benchGearAngle, 0, 'YXZ');
              this.tmpQuat.setFromEuler(this.tmpEuler);
              gBone.bone.quaternion.copy(gBone.baseQuat).multiply(this.tmpQuat);
            }
            if (sandActor.benchOrbit) {
              sandActor.benchOrbit.rotation.y += dt * (dashBoost ? 4.8 : 1.4);
            }
            if (sandActor.benchGauge) {
              const ratio = Math.max(0, Math.min(1, p.benchTimer / (p.benchMaxDuration || 8.0)));
              const activeCount = Math.ceil(ratio * sandActor.benchGauge.length);
              for (let i = 0; i < sandActor.benchGauge.length; i++) {
                sandActor.benchGauge[i].visible = i < activeCount;
              }
            }
          }
        }

        this.applyProceduralPose(
          sandActor, 'run',
          Math.min(1, speedMag / 260),
          p.walkPhase || 0,
          Boolean(p.dashActive),
          false,
          false,
          dt,
          false,
          isRiding
        );
      }

      // 更新追击者：哥伦比娅（睁眼模型）
      const c = state.columbina;
      const c3 = worldTo3D(c.x, c.y);
      const colActor = this.actors.columbina;
      if (colActor) {
        colActor.root.position.set(c3.x, 0, c3.z);
        const targetYaw = Math.atan2(p3.x - c3.x, p3.z - c3.z);
        colActor.facingAngle = lerpAngle(colActor.facingAngle, targetYaw, 1 - Math.exp(-10 * dt));
        if (colActor.modelWrap) {
          colActor.modelWrap.rotation.y = colActor.facingAngle;
        }
        if (colActor.standeeGroup.visible) {
          colActor.standeeGroup.rotation.y = Math.atan2(this.camera.position.x - c3.x, this.camera.position.z - c3.z);
        }
        colActor.baseRing.rotation.z = this.time * 1.1;
        this.columbinaLight.position.set(c3.x, 2.5, c3.z);

        // 驱动「哥伦比娅电光紫月矩力花海轨迹」16 槽轻量环形队列 + 池化地面电光紫水痕贴片（停留 1.8s）
        if (this.columbinaTrail) {
          for (let i = 0; i < this.columbinaTrail.length; i++) {
            if (this.columbinaTrail[i].z < 10.0) {
              this.columbinaTrail[i].z += dt;
            }
          }
          const targetWakeR = (c.channeling || Boolean(state.ambushPortal)) ? 6.2 : 4.6;
          this.trailCurRadius += (targetWakeR - this.trailCurRadius) * (1 - Math.exp(-6.0 * dt));
          this.trailSampleTimer += dt;
          const movedDist = Math.hypot(c3.x - this.trailLastX, c3.z - this.trailLastZ);
          const sampleInterval = mode === 'title' ? 0.38 : 0.09;
          if (this.trailSampleTimer >= sampleInterval || movedDist >= 0.85) {
            this.columbinaTrail[this.trailWriteIdx].set(c3.x, c3.z, 0.0, this.trailCurRadius);
            this.trailWriteIdx = (this.trailWriteIdx + 1) % 16;
            this.trailSampleTimer = 0;
            this.trailLastX = c3.x;
            this.trailLastZ = c3.z;
          }
          if (this.wakeDecalPool) {
            for (let i = 0; i < this.columbinaTrail.length; i++) {
              const tr = this.columbinaTrail[i];
              const decal = this.wakeDecalPool[i];
              if (!decal) continue;
              if (tr.z < 1.8) {
                const fade = tr.z <= 0.45 ? 1.0 : Math.pow(Math.max(0, 1.0 - (tr.z - 0.45) / 1.35), 1.6);
                const grow = 0.52 + Math.min(1.0, tr.z / 1.5) * 0.46;
                decal.visible = fade > 0.01;
                decal.position.set(tr.x, 0.032, tr.y);
                decal.scale.setScalar(tr.w * 1.15 * grow);
                decal.rotation.y = i * 0.7 + this.time * 0.25;
                decal.material.opacity = 0.42 * fade;
              } else {
                decal.visible = false;
              }
            }
          }
        }
        const cSpeed = Math.hypot(c.vx || 0, c.vy || 0);
        this.applyProceduralPose(
          colActor, 'float',
          Math.min(1, cSpeed / 240),
          this.time * 2.5,
          false,
          c.stunTimer > 0,
          Boolean(c.channeling),
          dt,
          false
        );
      }

      // 眩晕星环
      if (c.stunTimer > 0) {
        this.stunStarsGroup.visible = true;
        this.stunStarsGroup.position.set(c3.x, 4.35, c3.z);
        this.stunStarsGroup.rotation.y = this.time * 4.5;
      } else {
        this.stunStarsGroup.visible = false;
      }

      // 极星辉域（15m 大范围自适应灯光半径）
      if (state.polarDomain) {
        const d3 = worldTo3D(state.polarDomain.x, state.polarDomain.y);
        const r3 = state.polarDomain.radius / PX_PER_UNIT;
        this.domainGroup.visible = true;
        this.domainGroup.position.set(d3.x, 0, d3.z);
        this.domainGroup.scale.set(r3, 1, r3);
        this.domainRingOuter.rotation.z = this.time * 1.2;
        this.domainLight.position.set(d3.x, 2.5, d3.z);
        this.domainLight.distance = Math.max(16, r3 * 1.6);
        this.domainLight.intensity = 1.25;
      } else {
        this.domainGroup.visible = false;
        this.domainLight.intensity = 0;
      }

      // 月距力传送门
      if (state.portalPair) {
        const a3 = worldTo3D(state.portalPair.a.x, state.portalPair.a.y);
        const b3 = worldTo3D(state.portalPair.b.x, state.portalPair.b.y);
        this.portalA.visible = true;
        this.portalB.visible = true;
        this.portalA.position.set(a3.x, 0, a3.z);
        this.portalB.position.set(b3.x, 0, b3.z);
        this.portalA.userData.outer.rotation.z = this.time * 2.4;
        this.portalB.userData.outer.rotation.z = -this.time * 2.4;
        this.portalA.rotation.y = Math.atan2(this.camera.position.x - a3.x, this.camera.position.z - a3.z);
        this.portalB.rotation.y = Math.atan2(this.camera.position.x - b3.x, this.camera.position.z - b3.z);
      } else {
        this.portalA.visible = false;
        this.portalB.visible = false;
      }

      // 伏击传送门预警
      if (state.ambushPortal) {
        const f3 = worldTo3D(state.ambushPortal.fromX, state.ambushPortal.fromY);
        const t3 = worldTo3D(state.ambushPortal.toX, state.ambushPortal.toY);
        this.ambushTarget.visible = true;
        this.ambushTarget.position.set(t3.x, 0, t3.z);
        this.ambushArch.userData.outer.rotation.z = this.time * 5.0;
        const posAttr = this.ambushLine.geometry.attributes.position;
        posAttr.setXYZ(0, f3.x, 1.8, f3.z);
        posAttr.setXYZ(1, t3.x, 0.25, t3.z);
        posAttr.needsUpdate = true;
        this.ambushLine.visible = true;
      } else {
        this.ambushTarget.visible = false;
        this.ambushLine.visible = false;
      }

      // 拖拽指示圈
      if (state.pointerGuide && state.pointerGuide.active) {
        const m3 = worldTo3D(state.pointerGuide.x, state.pointerGuide.y);
        this.pointerMarker.visible = true;
        this.pointerMarker.position.set(m3.x, 0.08, m3.z);
      } else {
        this.pointerMarker.visible = false;
      }

      this.syncPickups(state.pickups || []);
      this.syncMoonSpirits(state.moonSpirits || [], dt);
      this.syncCrystalTraps(state.crystalTraps || []);
      this.syncTransientFX(state);

      // 哈迪斯式 45° 等距俯视角摄像机（基于真实 dt 的指数阻尼 + 0.82 大场地跟随 + 动态阴影追踪）
      if (mode === 'title') {
        const orbit = Math.sin(this.time * 0.24) * 6.5;
        const camDamp = 1 - Math.exp(-5.0 * dt);
        this.tmpVec3.set(0, 1.5, -1.5);
        this.tmpVec3B.set(orbit, 13.0 * this.zoom, 21.5 * this.zoom);
        this.camLook.lerp(this.tmpVec3, camDamp);
        this.camera.position.lerp(this.tmpVec3B, camDamp);
      } else {
        const maxFocusX = ARENA_W * 0.5 - 6.0;
        const maxFocusZ = ARENA_H * 0.5 - 4.0;
        const focusX = Math.max(-maxFocusX, Math.min(maxFocusX, p3.x * 0.82));
        const focusZ = Math.max(-maxFocusZ, Math.min(maxFocusZ, p3.z * 0.82));
        const camDamp = 1 - Math.exp(-7.5 * dt);
        this.tmpVec3.set(focusX, 0.9, focusZ);
        this.tmpVec3B.set(focusX, 23.5 * this.zoom, focusZ + 22.5 * this.zoom);
        this.camLook.lerp(this.tmpVec3, camDamp);
        this.camera.position.lerp(this.tmpVec3B, camDamp);
      }

      if (this.dirLight && this.dirLightOffset) {
        this.dirLight.target.position.set(this.camLook.x, 0, this.camLook.z);
        this.dirLight.position.set(
          this.camLook.x + this.dirLightOffset.x,
          this.dirLightOffset.y,
          this.camLook.z + this.dirLightOffset.z
        );
      }

      // 冲刺起手相机 FOV 拉伸（36 -> 42.0，匹配 test.html 爆发感）
      const targetFov = p.dashActive ? this.dashFov : this.baseFov;
      const fovK = p.dashActive ? 16 : 10;
      const nextFov = this.camera.fov + (targetFov - this.camera.fov) * (1 - Math.exp(-fovK * dt));
      if (Math.abs(nextFov - this.camera.fov) > 0.005) {
        this.camera.fov = nextFov;
        this.camera.updateProjectionMatrix();
      }

      // 震屏效果
      if (state.screenShake > 0) {
        const amp = state.screenShake * 0.42;
        this.camera.position.x += (Math.random() - 0.5) * amp;
        this.camera.position.y += (Math.random() - 0.5) * amp;
      }
      this.camera.lookAt(this.camLook);

      if (this.grandMoonRing) {
        this.grandMoonRing.rotation.z = Math.PI * 0.8 + Math.sin(this.time * 0.35) * 0.06;
        this.grandMoonInner.rotation.y += dt * 0.45;
      }
      if (this.grandMoonThird) {
        this.grandMoonThird.rotation.y -= dt * 0.32;
      }

      if (this.effect) {
        this.effect.render(this.scene, this.camera);
      } else {
        this.renderer.render(this.scene, this.camera);
      }
      this.renderOverlay2D(state, mode);
    }
  }

  window.GameRenderer = Hades3DRenderer;
})();
