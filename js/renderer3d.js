/**
 * 《白鸽子和发条猫 v6.1》3D 俯视角渲染器（银月幻境重塑版 · 双官方 PMX 建模）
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
      fallbackImg: 'assets/sandrone_standee.png?v=6.1',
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
      fallbackImg: 'assets/columbina_avatar.png?v=6.1',
      ringColor: 0xf06595,
      emissiveTint: 0x26162c,
      emissiveIntensity: 0.24
    }
  };

  // 仅为本帧生成显示坐标，碰撞和下一步模拟始终读取逻辑坐标。
  function interpolateActor(actor, alpha) {
    if (actor.prevX == null || actor.prevY == null) return actor;
    return {
      ...actor,
      x: actor.prevX + (actor.x - actor.prevX) * alpha,
      y: actor.prevY + (actor.y - actor.prevY) * alpha
    };
  }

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

    ctx.restore();

    // Broken banks of tiny blue leaves soften the edge of the stream.
    for (let i=0;i<16000;i++) {
      const y=(i*.618034%1)*c.height, x=(i*.41421356%1)*c.width;
      const band=Math.sin(x*.016+y*.013)+Math.cos(x*.011-y*.026)+.38*Math.sin(y*.11);
      if(band<.35) continue;
      ctx.fillStyle=i%3===0?'rgba(141,216,255,.19)':'rgba(41,92,171,.28)';
      ctx.beginPath();
      ctx.ellipse(x,y,1.1,3.8,i%6,0,Math.PI*2);
      ctx.fill();
    }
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

  function createPrayerFlowerCupGeometry(soft=false) {
    // 柔和敞口祈月花铃轮廓（底部收细、花口外翻微卷，五瓣卷边）
    const pts = [
      new THREE.Vector2(0.036, -0.13),
      new THREE.Vector2(0.082, -0.05),
      new THREE.Vector2(0.172, 0.03),
      new THREE.Vector2(0.29, 0.105),
      new THREE.Vector2(0.37, 0.142),
      new THREE.Vector2(0.405, 0.132)
    ];
    const geo = new THREE.LatheGeometry(pts, soft ? 40 : 20);
    const pos = geo.attributes.position;
    for (let i=0; i<pos.count; i++) {
      const x=pos.getX(i), z=pos.getZ(i), y=pos.getY(i);
      const fold=Math.cos(5*Math.atan2(x,z)), tip=Math.min(1,Math.hypot(x,z)/0.405)**2;
      const r=1+tip*((soft ? .095 : .16)*fold-.09);
      pos.setXYZ(i,x*r,y+tip*((soft ? .046 : .074)*fold+.035),z*r);
    }
    geo.computeVertexNormals();
    return geo;
  }

  // 展示镜头只需要微风。用花冠纵向 UV 描出浅色花心和半透感的薄边，省去对局水痕采样。
  function createPortraitPetals(breeze) {
    const mat=new THREE.MeshStandardMaterial({
      color:0x124386, roughness:.78, side:THREE.DoubleSide
    });
    mat.userData.outlineParameters={visible:false};
    mat.onBeforeCompile=shader=>{
      shader.uniforms.uBreeze=breeze;
      shader.vertexShader='uniform float uBreeze; varying vec2 vPetal;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>',`
        #include <begin_vertex>
        vec2 origin=instanceMatrix[3].xz;
        float phase=dot(origin,vec2(.78,.39));
        transformed.x+=.036*uv.y*sin(uBreeze*1.7+phase);
        vPetal=vec2(uv.y,.5+.5*sin(phase*2.3));`);
      shader.fragmentShader='varying vec2 vPetal;\n'+shader.fragmentShader.replace(
        '#include <output_fragment>',`
        float lip=smoothstep(.61,1.,vPetal.x);
        float center=1.-smoothstep(.17,.72,vPetal.x);
        vec3 moon=mix(vec3(.023,.088,.30),vec3(.029,.26,.49),vPetal.y);
        outgoingLight=outgoingLight*.56+moon+vec3(.09,.18,.21)*lip;
        if(!gl_FrontFacing) outgoingLight+=vec3(.18,.46,.54)*center;
        #include <output_fragment>`);
    };
    return mat;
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
      this.isMobile = window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches;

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

      this.quality = this.isMobile ? 1 : 2;
      this.initThree();
      this.initLights();
      this.initArena();
      this.initDynamicVFX();
      this.initModels();

      this.resize();
      window.addEventListener('resize', () => this.resize());
      window.addEventListener('wheel', (e) => {
        if (e.ctrlKey || e.target.closest?.('button, select, .title-dock')) return;
        if (this.gardenView) {
          const v=this.gardenView;
          v.distance=Math.max(5,Math.min(45,v.distance+Math.sign(e.deltaY)*2));
          return;
        }
        const delta = Math.sign(e.deltaY) * 0.1;
        if (this.wasTitle && this.menuView) {
          const minZoom=5/this.menuDistance(this.previewScene,1);
          this.menuView.zoom=THREE.MathUtils.clamp(this.menuView.zoom+delta,minZoom,1.48);
          return;
        }
        this.targetZoom = Math.max(0.42, Math.min(1.48, this.targetZoom + delta));
      }, { passive: true });
    }

    pickGarden(x,y) {
      if (!this.tea?.root.visible) return null;
      const bounds=this.canvas.getBoundingClientRect();
      const ray=this.raycaster;
      ray.setFromCamera({x:2*(x-bounds.left)/bounds.width-1,y:1-2*(y-bounds.top)/bounds.height},this.camera);
      const targets=new Map();
      const include=(group,id)=>group?.traverseVisible(obj=>{
        if (obj.isMesh) targets.set(obj,id);
      });
      include(this.tea.table,'tea');
      include(this.tea.whale,'whale');
      for (const h of this.spiritMeshes.values()) include(h.bodyGroup,h);
      for (const id of ['sandrone','columbina']) include(this.actors[id].root,id);
      const hit=ray.intersectObjects([...targets.keys()],false).find(h=>h.object.material.visible!==false);
      if (hit) return targets.get(hit.object);
      // 茶架两层之间留有空隙，允许小屏点到托盘间的空处。
      const center=this.tea.table.getWorldPosition(new THREE.Vector3());
      center.y+=2.04;
      return ray.ray.intersectsSphere(new THREE.Sphere(center,.39)) ? 'tea' : null;
    }

    panTitleCamera(view,dx,dy) {
      // 按焦点深度换算每个屏幕像素的世界距离，拖动方向随镜头旋转。
      const camera=this.camera;
      const depth=camera.position.distanceTo(this.camLook);
      const scale=2*depth/(camera.projectionMatrix.elements[5]*Math.max(1,this.canvas.clientHeight));
      const pan=view.pan ??= new THREE.Vector3();
      pan.addScaledVector(this.tmpVec3.set(-dx,dy,0).applyQuaternion(camera.quaternion),scale);
    }

    menuDistance(scene,zoom) {
      return Math.max(5,(scene==='teaparty' ? 10.4 : 12.4)*zoom);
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
      this.skyLight = hemi;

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
      this.rimLight = rim;
      this.actorRim = {value:.42};
      this.portraitLight = {value:0};

      // 哥伦比娅柔和空气补光（缩小半径与强度，避免角色自身过曝发白）
      this.columbinaLight = new THREE.PointLight(0xf06595, 0.72, 7.5, 1.8);
      this.columbinaLight.position.set(10, 2.4, 0);
      this.scene.add(this.columbinaLight);

      // 极星辉域动态光柱点光源
      this.domainLight = new THREE.PointLight(0x38bdf8, 0, 14, 1.4);
      this.domainLight.position.set(0, 2.5, 0);
      this.scene.add(this.domainLight);
    }

    setQuality(level) {
      this.quality = level;
      this.updateFlowerBudget();
      const cap=[1,1.5,2,2.5][level];
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,cap));
      this.renderer.setSize(this.width, this.height, false);
      this.effect?.setSize(this.width, this.height, false);
      const shadow=this.dirLight.shadow, size=[512,1024,2048,2048][level];
      if (shadow.mapSize.x !== size) {
        if (shadow.map) shadow.map.dispose();
        shadow.map=null;
        shadow.mapSize.set(size,size);
      }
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
        color: 0x5464ae,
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
            vec2 p = vWorldPos.xz;
            // Keep the shore formula in sync with addFlowerCluster.
            float bank = abs(p.x-3.8*sin(.31*p.y+.6)) - (2.35+.55*cos(p.y*.65));
            float stream=1.-smoothstep(-.25,.35,bank);
            if (mask < 0.02 && stream < 0.01) discard;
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
            float moon = exp(-abs(p.x + 0.8*sin(p.y*2.+uTime))*.35);
            col += vec3(.22,.34,.5)*moon*(.22+.78*shimmer);
            col += vec3(.14,.22,.32)*smoothstep(.1,.38,mask)*(1.-smoothstep(.38,.72,mask));
            float ripple=sin(12.*p.y+2.*sin(p.x*1.6+uTime)+4.*w1+uTime);
            float sparkle=smoothstep(.78,.99,ripple)*smoothstep(.48,.85,w2)*smoothstep(.26,.69,w1);
            vec3 river=mix(vec3(.065,.18,.42),vec3(.22,.46,.82),.28*w1+.33*w2+.32*moon);
            river+=vec3(.52,.73,1.)*(moon*.31*sparkle+.19*exp(-abs(bank+.18)*4.));
            gl_FragColor = vec4(mix(col,river,stream), max(alpha*1.8,.84*stream));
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
        color: 0x263d7b,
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
        color: 0x090f2e,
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
      this.flowerCoreMat = new THREE.MeshBasicMaterial({ color: 0xa2fbff });
      this.flowerStemMat.userData.outlineParameters = noOutline;
      this.flowerCoreMat.userData.outlineParameters = noOutline;
      this.flowerBlueColor = new THREE.Color(0x38bdf8);

      // 哥伦比娅 16 槽月矩力花海轨迹队列：(x, z, age, radius)，仅驱动 3D 祈月花电光紫变色
      this.columbinaTrail = Array.from({ length: 16 }, () => new THREE.Vector4(9999, 9999, 99.0, 3.4));
      this.trailWriteIdx = 0;
      this.trailSampleTimer = 0;
      this.trailLastX = 9999;
      this.trailLastZ = 9999;
      this.trailCurRadius = 3.4;

      this.flowerPetalMat = new THREE.MeshStandardMaterial({
        color: 0x072c62,
        emissive: 0x0259cf,
        emissiveIntensity: 0.64,
        roughness: 0.3,
        side: THREE.DoubleSide
      });
      this.flowerPetalMat.userData.outlineParameters = noOutline;
      this.breeze = {value:0};
      this.flowerPetalMat.onBeforeCompile = (shader) => {
        shader.uniforms.uBreeze = this.breeze;
        shader.uniforms.uTrail = { value: this.columbinaTrail };
        shader.uniforms.uWakeDiffuse = { value: new THREE.Color(0xa855f7) };
        shader.uniforms.uWakeEmissive = { value: new THREE.Color(0x9333ea) };
        shader.vertexShader =
          'uniform float uBreeze; uniform vec4 uTrail[16];\nvarying float vWake;\n' +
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
             _worldBase.x += 0.044 * _rimLift * sin(uBreeze*1.7 + dot(_worldBase.xz,vec2(.78,.39)));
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
             totalEmissiveRadiance = mix(totalEmissiveRadiance, uWakeEmissive * (1.15 + 0.35 * _wAmt), _wAmt);`
          );
      };
      this.flowerPetalMat.customProgramCacheKey = () => 'silvermoon-prayer-flower-wake-v44';

      this.maxFlowers = this.isMobile ? 1500 : 2850;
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
      // Low drifts on either bank leave an open channel in the middle.
      for (let i=0; i<40; i++) {
        const z=-16+i*.84, side=i%2 ? 1 : -1;
        const x=side*(7.9+3.4*Math.cos(i*.63))+Math.sin(z*.32)*3.5;
        this.addFlowerCluster(x,z,this.isMobile?10:22,2.68,.16,.44,.52,.98);
      }
      // Bands of short flowers across the north bank; reserve slots for pillars.
      for (let i=0; i<24; i++) {
        this.addFlowerCluster(-23+i*2, -19+1.7*Math.cos(i*1.32), this.isMobile?12:23, 2.72, .21,.5,.64,1.08);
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

      // 北岸圣环、月床和拱桥共用同一个局部坐标系。
      this.northArchGroup = new THREE.Group();
      this.northArchGroup.position.set(0, 0, -24.5);

      const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x111c4b, roughness: 0.9, metalness: 0.06 });
      const rockDarkMat = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x060d29, roughness: 0.94, metalness: 0.04 });
      rockMat.userData.outlineParameters = noOutline;
      rockDarkMat.userData.outlineParameters = noOutline;

      const pearlRingMat = applyNacreFresnel(new THREE.MeshStandardMaterial({
        color: 0xe2e8f0, emissive: 0x60a5fa, emissiveIntensity: 0.62, roughness: 0.22, metalness: 0.32
      }), 'silvermoon-nacre-main');
      const innerRingMat = applyNacreFresnel(new THREE.MeshStandardMaterial({
        color: 0xe9d5ff, emissive: 0x818cf8, emissiveIntensity: 0.58, roughness: 0.24, metalness: 0.28
      }), 'silvermoon-nacre-inner');
      const bridgeGroup = new THREE.Group();
      bridgeGroup.position.set(-16.5, 0, 2.1);
      bridgeGroup.rotation.y = 0.23;
      const hornGeo = createOrganicRockGeometry(1, 5);
      // Blend face normals towards the radial normal to soften the cliff facets.
      const radial = new THREE.Vector3(), normal = new THREE.Vector3();
      const rockNormals = hornGeo.attributes.normal;
      for (let i=0; i<rockNormals.count; i++) {
        radial.fromBufferAttribute(hornGeo.attributes.position,i).normalize();
        normal.fromBufferAttribute(rockNormals,i).lerp(radial,.82).normalize();
        rockNormals.setXYZ(i,normal.x,normal.y,normal.z);
      }
      const basalt = new THREE.MeshStandardMaterial({color:0x142664,roughness:0.87});
      this.animateGarden = buildSilverGarden(this.northArchGroup,bridgeGroup,basalt,createMoonHaloTexture());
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
      const vineCount = this.isMobile ? 10 : 14;
      const vineGeo = new THREE.PlaneGeometry(1, 1);
      vineGeo.translate(0, -0.5, 0); // 以顶部为旋转枢轴
      for (let i = 0; i < vineCount; i++) {
        const frac = i / Math.max(1, vineCount - 1);
        const angle = -0.85 + frac * 1.7;
        const vx = Math.sin(angle) * 38.0 + (Math.sin(i * 3.7) * 2.5);
        const vz = 4.0 + Math.abs(Math.sin(angle)) * 18.0 - 2.0;
        // 中央圣环正前方留出开阔视野
        if (Math.abs(vx) < 9.5 && vz < 8.0) continue;
        const vy = 20.4 + (i % 4) * 1.65;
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

      // 仅裁去镜头一侧的布景。全局近裁面会连地板、花海一起切掉。
      this.sceneryClip = new THREE.Plane();
      const planes = [this.sceneryClip];
      this.northArchGroup.traverse(obj=>{
        if (obj.material && obj.material.side!==THREE.BackSide) obj.material.clippingPlanes=planes;
      });
      for (const mat of [shoreRockMat,pearlRingMat,innerRingMat,dewOrbMat,dewRingMat]) {
        mat.clippingPlanes=planes;
      }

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
      const lightDot=createMoonHaloTexture();
      const starMat = new THREE.PointsMaterial({ map:lightDot, depthWrite:false, color: 0xbae6fd, size: 0.36, transparent: true, opacity: 0.68 });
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
        map:lightDot, size: 0.32, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false
      });
      this.spiritMotes = new THREE.Points(moteGeo, moteMat);
      this.scene.add(this.spiritMotes);
    }

    addFlowerCluster(cx, cz, count = 6, spread = 1.6, hMin = 0.30, hMax = 0.68, scaleMin = 0.8, scaleMax = 1.25, minRadius = 0.0) {
      if (!this.flowerStemInst || !this.flowerCupInst || !this.flowerCoreInst) return;
      const d = this.flowerDummy;
      for (let i = 0; i < count; i++) {
        if (this.flowerCount >= this.maxFlowers) return;
        const ang = (i * 2.39996) + (cx * 0.37 + cz * 0.23);
        const rFrac = Math.sqrt((i + 0.5) / Math.max(1, count));
        const dist = minRadius + rFrac * Math.max(0.25, spread - minRadius);
        const px = cx + Math.cos(ang) * dist;
        const pz = cz + Math.sin(ang) * dist;
        if (Math.abs(px-3.8*Math.sin(.31*pz+.6)) < 2.35+.55*Math.cos(pz*.65)) continue;
        const idx = this.flowerCount++;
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
      // Keep all three buffers aligned. Each density tier samples every bank.
      const parts=[this.flowerStemInst,this.flowerCupInst,this.flowerCoreInst];
      const order=[];
      for (const offset of [0,4,2,6,1,5,3,7]) {
        for(let i=offset; i<this.flowerCount; i+=8) order.push(i);
      }
      for (const part of parts) {
        const attr=part.instanceMatrix, src=attr.array.slice();
        order.forEach((id,i)=>attr.array.set(src.subarray(id*16,id*16+16),i*16));
        attr.needsUpdate=true;
      }
      this.updateFlowerBudget();
    }

    updateFlowerBudget() {
      const fraction=[.375,.75,1,1][this.quality];
      for(const part of [this.flowerStemInst,this.flowerCupInst,this.flowerCoreInst]) {
        part.count=Math.ceil(this.flowerCount*fraction);
      }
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
      this.portalA = this.createPortalMesh();
      this.portalB = this.createPortalMesh();
      this.ambushEntry = this.createPortalMesh();
      this.ambushTarget = this.createPortalMesh();
      const linkGeo = new THREE.BufferGeometry();
      linkGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(33*3), 3));
      linkGeo.setAttribute('lineDistance', new THREE.BufferAttribute(new Float32Array(33), 1));
      const linkMat = new THREE.LineDashedMaterial({ color: 0xe9d5ff, dashSize: 0.6, gapSize: 0.23,
        transparent: true, depthWrite: false });
      linkMat.userData.outlineParameters = { visible: false };
      this.ambushLine = new THREE.Line(linkGeo, linkMat);
      this.ambushLine.frustumCulled = false;
      this.portalEcho = this.lunarPlane(createMoonHaloTexture(), 1);
      this.scene.add(this.ambushLine, this.portalEcho);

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

    lunarTexture(draw) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 384;
      const ctx = canvas.getContext('2d');
      ctx.translate(192, 192);
      ctx.scale(1.5, 1.5);
      draw(ctx, Math.PI*2);
      const tex = new THREE.CanvasTexture(canvas);
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    lunarPlane(tex, size, opacity = 1) {
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity,
        side: THREE.DoubleSide, depthWrite: false });
      mat.userData.outlineParameters = { visible: false };
      this.lunarQuad ||= new THREE.PlaneGeometry(1, 1);
      const m = new THREE.Mesh(this.lunarQuad, mat);
      m.scale.setScalar(size);
      return m;
    }

    createPortalMesh() {
      if (!this.gateMaps) {
        const orbit = (tint, outer) => this.lunarTexture((ctx, tau) => {
          ctx.shadowColor = tint; ctx.shadowBlur = 10;
          ctx.strokeStyle = tint; ctx.fillStyle = '#f8fafc';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(0,0,113,0,tau); ctx.stroke();
          for (let i=0; i<4; i++) {
            ctx.rotate(tau/4);
            ctx.beginPath();
            ctx.arc(0,0,106,0,1.48);
            ctx.quadraticCurveTo(95,92,106,0);
            if (outer) ctx.fill();
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(86,0); ctx.lineTo(111,4); ctx.lineTo(127,0); ctx.lineTo(111,-4);
            ctx.fill();
            for (let j=1; j<8; j++) {
              ctx.beginPath(); ctx.arc(119*Math.cos(j*0.19),119*Math.sin(j*0.19),1.4,0,tau); ctx.fill();
            }
          }
        });
        const core = this.lunarTexture((ctx,tau) => {
          const sky = ctx.createRadialGradient(0,0,5,0,0,122);
          sky.addColorStop(0,'#111633'); sky.addColorStop(0.72,'#344989'); sky.addColorStop(1,'#bfe9ff');
          ctx.fillStyle=sky; ctx.beginPath(); ctx.arc(0,0,122,0,tau); ctx.fill();
          for(let i=0;i<7;i++) {
            ctx.rotate(tau/7); ctx.beginPath(); ctx.moveTo(7,0);
            ctx.bezierCurveTo(54,14,85,92,0,120);
            ctx.strokeStyle='#c4b5fd99'; ctx.lineWidth=3; ctx.stroke();
          }
          ctx.fillStyle='#fff';
          for(let i=0;i<65;i++) {
            const r=115*Math.sqrt(i/65);
            ctx.fillRect(r*Math.cos(i*2.4), r*Math.sin(i*2.4), 2, 2);
          }
        });
        this.gateMaps = { core, outer: orbit('#93c5fd', true), inner: orbit('#e9d5ff', false) };
      }
      const g = new THREE.Group();
      const outer = this.lunarPlane(this.gateMaps.outer, 3.45);
      const inner = this.lunarPlane(this.gateMaps.inner, 2.83);
      const core = this.lunarPlane(this.gateMaps.core, 2.53, 0.76);
      const floor = this.lunarPlane(this.gateMaps.outer, 3.2, 0.58);
      floor.rotation.x = -Math.PI/2;
      floor.position.y = 0.09;
      for (const layer of [outer, inner, core]) layer.position.y = 1.66;
      core.renderOrder = 1; inner.renderOrder = 2; outer.renderOrder = 3;
      g.add(core, inner, outer, floor);
      g.userData = { outer, inner, floor, core };
      g.visible = false;
      this.scene.add(g);
      return g;
    }

    syncPortals(state, c3) {
      const gate = state.ambushPortal, pair = state.portalPair, trail = state.portalTrail;
      const t = this.time;
      const place = (g, pos, lock = false) => {
        g.visible = !!pos;
        if (!pos) return;
        const { outer, inner, core, floor } = g.userData;
        g.position.set(pos.x,0,pos.z);
        g.rotation.y = Math.atan2(this.camera.position.x-pos.x, this.camera.position.z-pos.z);
        outer.rotation.z = t*1.4;
        inner.rotation.z = -t*2.2;
        core.rotation.z = t*0.85;
        floor.rotation.z = -t;
        const pulse = lock ? 0.5+0.5*Math.sin(t*32) : 0;
        floor.material.opacity = lock ? 0.72+0.28*pulse : 0.43;
        floor.scale.setScalar(lock ? 4.3+pulse : 3.2);
        outer.material.color.setScalar(1+2*pulse);
        core.material.opacity = lock ? 0.55+0.45*pulse : 0.69;
      };
      place(this.portalA, pair && worldTo3D(pair.a.x,pair.a.y));
      place(this.portalB, pair && worldTo3D(pair.b.x,pair.b.y));
      place(this.ambushEntry, gate && c3);
      place(this.ambushTarget, gate && worldTo3D(gate.toX,gate.toY), gate?.locked);
      const link = gate || trail;
      const line = this.ambushLine;
      line.visible = this.portalEcho.visible = !!link;
      if (!link) return;
      const a = gate ? c3 : worldTo3D(link.fromX, link.fromY);
      const b = worldTo3D(link.toX, link.toY);
      const u = gate ? (t*1.6)%1 : trail.age/0.36;
      const attr = line.geometry.attributes.position;
      for (let i=0; i<attr.count; i++) {
        const k = i/(attr.count-1);
        attr.setXYZ(i, a.x+(b.x-a.x)*k, 1.6+Math.sin(Math.PI*k)*1.4, a.z+(b.z-a.z)*k);
      }
      attr.needsUpdate = true;
      const distance = line.geometry.attributes.lineDistance;
      const length = Math.hypot(b.x-a.x, b.z-a.z);
      for (let i=0; i<attr.count; i++) distance.setX(i, length*i/(attr.count-1) - t*3);
      distance.needsUpdate = true;
      line.material.opacity = gate ? 0.7 : 1-u;
      line.material.scale = 1+0.1*Math.sin(t*5);
      this.portalEcho.position.set(a.x+(b.x-a.x)*u, 1.6+Math.sin(Math.PI*u)*1.4, a.z+(b.z-a.z)*u);
      this.portalEcho.quaternion.copy(this.camera.quaternion);
      this.portalEcho.scale.setScalar(gate ? 1.2 : 3.8);
      this.portalEcho.material.opacity = gate ? 0.82 : 1-u;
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

      sandActor.benchMesh = mesh;
      sandActor.benchGroup.add(mesh);
    }

    createActorContainer(id) {
      const cfg = MODEL_MANIFEST[id];
      const root = new THREE.Group();

      // 仅在吸附道具时显示拾取范围。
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
        magnetRing.material.userData.outlineParameters = { visible: false };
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
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.1, depthWrite: false, side: THREE.DoubleSide });
      mat.userData.outlineParameters = { visible: false };
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 2.35), mat);
      plane.position.y = 1.5 + cfg.yOffset * 0.5;
      standeeGroup.userData.bottom = plane.position.y - plane.geometry.parameters.height / 2;
      standeeGroup.add(plane);
      root.add(standeeGroup);

      // 桑多涅专属：奖励时间「发条浮环（凳子.pmx）」容器 + 双环蓝色尾流 + 金色剩余时间弧条
      let benchGroup = null;
      let benchGauge = null;
      if (id === 'sandrone') {
        benchGroup = new THREE.Group();
        benchGroup.visible = false;

        // The PMX side gears are the emitters. Keep the seat and rider unobstructed.
        this.benchJets = this.createBenchJets();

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
        magnetRing,
        shadowDisk,
        standeeGroup,
        benchGroup,

        benchGauge,
        benchMesh: null,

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
        // PMX 的叠层材质本身不透明，遮罩在 PNG 的 alpha 通道中。
        // 贴图异步加载，不能仅靠加载时的 orig.transparent 判断。
        const overlay = orig.name === '髮+' ||
          (id === 'sandrone' && orig.name === '袜+') ||
          (id === 'columbina' && (orig.name === '肌' || orig.name === '带'));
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
          transparent: overlay || isCutout,
          depthWrite: !overlay,
          opacity,
          alphaTest: overlay ? 0.015 : isCutout ? (opacity >= 0.85 ? 0.35 : 0.02) : 0,
          roughness: 0.65,
          metalness: 0.05,
          side: THREE.DoubleSide
        });
        // 保留 OutlineEffect 所需的原 PMD/PMX 描边参数
        if (orig.userData && orig.userData.outlineParameters) {
          std.userData.outlineParameters = Object.assign({}, orig.userData.outlineParameters);
        }
        if (overlay) std.userData.outlineParameters = {visible:false};
        // 注入柔和的冷白/浅蓝 Fresnel Rim Light，使角色从银月之庭中跃然而出
        std.onBeforeCompile = (shader) => {
          shader.uniforms.uRimColor = { value: rimColor };
          shader.uniforms.uRimStrength = this.actorRim;
          shader.uniforms.uPortrait = this.portraitLight;
          shader.uniforms.uFace = {value: /^颜/.test(orig.name) ? 1 : 0};
          // 在线性空间给暗部补上贴图色，柔和压缩高光，避免白色衣料失去细节。
          shader.fragmentShader = 'uniform float uFace; uniform float uPortrait;\n' + shader.fragmentShader.replace(
            '#include <output_fragment>',
            `if (uPortrait > 0.5) {
               vec3 lit = outgoingLight + diffuseColor.rgb * vec3(.45,.38,.42);
               lit = mix(lit, outgoingLight*.69 + diffuseColor.rgb * vec3(.34,.255,.25), uFace);
               vec3 excess = max(lit - .56, vec3(0.0));
               outgoingLight = min(lit, vec3(.56)) + .43 * excess / (.43 + excess)
                 + vec3(.008,.009,.027);
             }
             #include <output_fragment>`
          );
          shader.fragmentShader =
            'uniform vec3 uRimColor;\nuniform float uRimStrength;\n' +
            shader.fragmentShader.replace(
              '#include <dithering_fragment>',
              `float _rimDot = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
               float _rimPow = pow(1.0 - _rimDot, 2.6);
               gl_FragColor.rgb += uRimColor * _rimPow * uRimStrength * (1.0-.72*uFace*uPortrait);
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
      if (id === 'columbina') actor.eyeMask = stdMats.find(mat => mat?.name === '眼罩');
      // 发条与轴尖是同一父骨下的兄弟骨。用模型局部坐标取得背部斜轴。
      const key = boneMap.KeyB02_M, tip = boneMap['KeyB02先'];
      if (key && tip && key.bone.parent === tip.bone.parent) {
        key.axis = tip.basePos.clone().sub(key.basePos).normalize();
      }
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

    animateActor(actor, state, title, party, dt) {
      const mesh=actor?.pmxMesh;
      if (!mesh) return;
      const sand=actor===this.actors.sandrone;
      const who=sand ? 'player' : 'columbina';
      const body=state[who], t=this.time+(sand ? 0 : 2.13);
      if (actor.eyeMask) actor.eyeMask.visible = !title && (body.eyeMask ?? true);
      const reaction=title ? Math.max(0,(actor.pokeUntil || 0)-this.time) : 0;
      const nodBeat=Math.sin(reaction*Math.PI);
      if (!actor.motion) {
        const chains=[];
        for (const name of Object.keys(actor.bones)) {
          // 哥伦比娅背后的两层长发实际由 F / F2 蒙皮。
          const long=name.match(/^[左右]F2?_(\d+)_1$/);
          const side=name.match(/^[左右]HairSideC_(\d+)$/);
          const skirt=name.startsWith('Bone_SkirtE') || name.startsWith('Bone_SkirtF');
          if (long || side || skirt || /^Bone_Hair[A-F0-9]+_[LR]$/.test(name)) {
            chains.push({name,long:!!long,i:Number(long?.[1] ?? side?.[1] ?? 1),
              gain:long || side ? .004 : skirt ? .021 : .033});
          }
        }
        actor.motion={chains,blinkIn:2.5+Math.random()*3,repeat:false,speed:0,
          narrowed:0,surprised:0,glance:0};
      }
      const m=actor.motion;
      const key=sand && actor.bones.KeyB02_M;
      if (key?.axis) {
        key.bone.quaternion.copy(key.baseQuat);
        const speed=body.dashActive || body.benchTimer>0 ? .75 : Math.hypot(body.vx||0,body.vy||0)>1 ? .5 : .25;
        m.keyAngle=((m.keyAngle || 0)+dt*Math.PI*speed)%(2*Math.PI);
        key.bone.rotateOnAxis(key.axis,m.keyAngle);
      }
      m.blinkIn-=dt;
      if (m.blinkIn<-.22) {
        m.repeat=!m.repeat && Math.random()<.14;
        m.blinkIn=m.repeat ? .12 : 2.4+Math.random()*2.8;
      }
      const blink=body.eyesClosed ? 1 : m.blinkIn<0 ? Math.sin(-m.blinkIn*Math.PI/.22) : 0;
      const hold=THREE.MathUtils.smoothstep(.5+.5*Math.sin(.68*t),.25,.75);
      const upset=!title && sand && (body.invulnTimer>.25 || body.spiritSlowTimer>0 || body.crystalSlowTimer>0);
      const focused=!title && sand && !upset && (body.benchTimer>0 || state.polarDomain);
      const stunned=!sand && body.stunTimer>0;
      const channeling=!title && !sand && !stunned && (body.channeling || state.ambushPortal);
      const talking=state.dialogBubbles?.some(b=>b.who===who && b.remaining>0);
      const voice=nodBeat>0 ? .6*nodBeat : talking ? .55 : title && !sand ? .34*Math.max(0,Math.sin(t*1.45))**2 : 0;
      const weights=mesh.morphTargetInfluences, dict=mesh.morphTargetDictionary;
      if (weights && dict) {
        const blend=1-Math.exp(-10*dt);
        const morph=(name,value,k=blend)=>{
          const i=dict[name];
          if (i!==undefined) weights[i]+=(value-weights[i])*k;
        };
        morph('まばたき',blink,1);
        morph('にこり',nodBeat>0 ? 1 : title ? (sand ? .65*hold : .78) : !sand && !stunned && !channeling ? .55 : 0);
        morph('口角上げ',title ? (sand ? .65*hold : .72) : !sand && !stunned && !channeling ? .55 : 0);
        morph('口角下げ',title && sand ? .45*(1-hold) : 0);
        morph('なごみ',(title && !sand ? .88*(1-hold) : channeling ? .85 : 0)*(1-blink),1);
        morph('笑い',(title && !sand ? .32*(1-hold) : 0)*(1-blink),1);
        const narrowedTarget=upset ? .30 : title && sand ? .88*(1-hold) : 0;
        m.narrowed+=(narrowedTarget-m.narrowed)*blend;
        m.surprised+=((stunned ? .95 : 0)-m.surprised)*blend;
        morph('じと目',m.narrowed*(1-blink),1);
        morph('怒り目',(upset ? .85 : 0)*(1-blink),1);
        morph('怒り',upset ? .85 : 0);
        morph('困る',stunned ? .92 : upset ? .35 : 0);
        morph('びっくり',m.surprised*(1-blink),1);
        morph('真面目',focused ? .85 : 0);
        morph('にやり',focused ? .75 : 0);
        morph('ワ',!talking && upset ? .42 : !talking && channeling ? .28 : 0);
        for (let j=0;j<4;j++) {
          const ch='あいうお'[j];
          const pulse=Math.max(0,Math.cos(t*9-j*Math.PI/2));
          const mouthBase=!talking && ch==='お' && stunned ? .55 : 0;
          const mouthVal=Math.max(mouthBase,voice*pulse*pulse*(.65+.35*Math.sin(t*21)));
          morph(ch,mouthVal,1-Math.exp(-26*dt));
        }
      }

      // 按实际座位朝向分配颈、头、眼的转角。两人的视线先后离开对方、落向茶盘。
      const other=sand ? this.actors.columbina : this.actors.sandrone;
      const here=actor.root.position, there=other.root.position;
      const delta=Math.atan2(there.x-here.x,there.z-here.z)-actor.facingAngle;
      const attention=.5+.5*Math.cos(this.time*.89+(sand ? 0 : .76));
      const nod=.068*Math.max(0,Math.cos(this.time*1.38+(sand ? 0 : 1.1)))**8;
      const yaw=THREE.MathUtils.clamp(Math.sin(delta),-.42,.42)*(.42+.38*attention);
      const pitch=(party ? -.09+.105*(1-attention) : sand ? -.11-.20*attention : .065)+nod;
      if (title) {
        m.glance=0;
        this.setBoneEuler(actor,'首',pitch*.4,yaw*.35,0);
        this.setBoneEuler(actor,'頭',pitch*.6+.16*nodBeat,yaw*.65,.052*Math.sin(t*1.18)+(sand ? -.17 : .17)*nodBeat);
      } else {
        // 把注视作为当前跑动/漂浮姿态的增量，避免四元数逐帧累积。
        const tracking=stunned || body.dashActive || body.channeling ? 0 : .10*Math.sin(delta);
        m.glance+=(tracking-m.glance)*(1-Math.exp(-7*dt));
      }
      // PMX 的両目附加变换不由静态加载器求解，直接驱动左右眼。
      const glance=title ? yaw*.28 : m.glance;
      for (const eye of ['左目','右目']) {
        this.setBoneEuler(actor,eye,title ? pitch*.26 : 0,glance+.018*Math.sin(t*3.1),0,1-Math.exp(-14*dt));
      }
      const damp=1-Math.exp(-6*dt);
      m.speed+=((title ? 0 : Math.min(1.5,Math.hypot(body.vx||0,body.vy||0)/260))-m.speed)*damp;
      for (const {name,long,i,gain} of m.chains) {
        const wave=Math.sin(t*1.75-i*.23)+m.speed*Math.sin(t*6-i*.38);
        // 发根跟随头部，发尾先沿坐面向后铺展，再顺着边缘垂下。
        let bend=0;
        if (long && title) {
          if (party) bend=i<=5 ? -.055 : i<=10 ? .032 : i<=14 ? -.09 : -.026;
          else bend=i<=4 ? -.047 : i<=9 ? .14 : i<=13 ? .018 : -.17;
        }
        this.setBoneEuler(actor,name,bend+gain*(m.speed*1.8+.45*wave),0,gain*wave,damp);
      }
    }

    setBoneEuler(actor, name, rx, ry, rz, alpha = 1.0) {
      const entry = actor.bones[name];
      if (!entry) return;
      if (name==='首') ry+=actor.motion?.glance || 0;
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

    // 坐姿按裙片的放射方向铺开，长裙越过坐垫后分段回落。
    poseSeatedSkirt(actor, mode) {
      const sand=actor===this.actors.sandrone;
      const tea=mode==='tea';
      const fold=(prefix,j,row,angle,lift)=>{
        this.setBoneEuler(actor,prefix+row+'_'+j,-Math.cos(angle)*lift,0,Math.sin(angle)*lift);
      };
      const count=sand ? 15 : 13;
      for (let j=0;j<count;j++) {
        const angle=2*Math.PI*j/count;
        const front=mode==='rest'
          ? 1-THREE.MathUtils.smoothstep(Math.min(j,count-j),1,5)
          : THREE.MathUtils.smoothstep(Math.cos(angle),.03,.89);
        const lap=tea ? (sand ? 1.03 : 1.38) : mode==='rest' ? 1.22 : 0;
        const spread=tea ? (sand ? .27 : .18)*(1-front) : 0;
        this.setBoneEuler(actor,'Q_0_'+j,
          -lap*front-Math.cos(angle)*spread,0,
          Math.sin(angle)*spread);
        const rear=sand ? Math.max(0,-Math.cos(angle)) : 0;
        fold('Q_',j,sand ? 3 : 5,angle,tea ? .34*(1-front)+.17*rear : 0);
        fold('Q_',j,sand ? 6 : 8,angle,tea ? -.24 : 0);
      }
      if (sand) {
        // 坐下时将前侧褶裙分段放长，两边衔接后裙。离座时恢复原始骨长。
        const lengths=[.06,.12,.23,.245,.21,.14,.06];
        const step=new THREE.Vector3();
        const inverse=new THREE.Quaternion();
        const scale=actor.pmxMesh.getWorldScale(step).y;
        for (let j=0;j<count;j++) {
          const length=lengths[Math.min(j,count-j)];
          if (!length) continue;
          for (let row=3;row<=8;row++) {
            const entry=actor.bones['Q_'+row+'_'+j];
            if (!entry) continue;
            const {bone,basePos}=entry;
            bone.position.copy(basePos);
            if (!tea) continue;
            // 每段的局部坐标轴随褶裙弯曲，将竖直位移转回父骨骼空间。
            bone.parent.getWorldQuaternion(inverse).invert();
            step.set(0,-length/(6*scale),0).applyQuaternion(inverse);
            bone.position.add(step);
          }
        }
      }
      for (const side of ['左','右']) {
        const sign=side==='左' ? 1 : -1;
        if (sand) {
          this.setBoneEuler(actor,side+'HemBAll_2',0,0,tea ? sign*.44 : 0);
        } else {
          // 内衬与两侧垂片有独立的蒙皮链。
          for (let j=0;j<7;j++) {
            const angle=sign*Math.PI*(1-j/6);
            fold(side+'x_',j,6,angle,tea ? .45+.82*Math.cos(angle)**2-.17*Math.cos(angle) : 0);
            fold(side+'x_',j,8,angle,tea ? .22+.16*Math.cos(angle)**2 : 0);
          }
          for (let j=0;j<3;j++) {
            const angle=sign*(1.28-.42*j);
            fold(side+'pj_',j,5,angle,tea ? .52+.14*j : 0);
            fold(side+'pj_',j,7,angle,tea ? .53 : 0);
            fold(side+'pj_',j,9,angle,tea ? -.68 : 0);
          }
        }
      }
      if (!sand) {
        for (let j=0;j<7;j++) {
          const angle=Math.PI+(3-j)*.33;
          fold('pf_',j,4,angle,tea ? .48 : 0);
          fold('pf_',j,6,angle,tea ? -.7 : 0);
        }
        return;
      }
      for (let j=0;j<12;j++) {
        const angle=Math.PI+(5-j)*.29;
        fold('後Q_',j,0,angle,tea ? .29 : 0);
        fold('後Q_',j,2,angle,tea ? .52 : 0);
        fold('後Q_',j,5,angle,tea ? -.36 : 0);
        fold('後Q_',j,6,angle,tea ? -.59 : 0);
      }
      for (const side of ['左','右']) {
        for (let j=0;j<3;j++) {
          const angle=Math.PI+(side==='左' ? -.39 : .39);
          fold(side+'Qd_',j,0,angle,tea ? .53 : 0);
          fold(side+'Qd_',j,3,angle,tea ? .3 : 0);
          fold(side+'Qd_',j,6,angle,tea ? -.49 : 0);
          fold(side+'Qd_',j,8,angle,tea ? -.66 : 0);
        }
      }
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

      const seated=mode==='tea' || mode==='rest';
      // 两套 PMX 的指节都使用全角编号。放松手指，离座时恢复原始手型。
      if (seated!==Boolean(actor.wasSeated)) {
        for (const side of ['左','右']) {
          const sign=side==='左' ? -1 : 1;
          for (const [index,finger] of [...'人中薬小'].entries()) {
            const curl=seated ? sign*(.14+.052*index) : 0;
            this.setBoneEuler(actor,side+finger+'指１',0,0,curl);
            this.setBoneEuler(actor,side+finger+'指２',0,0,1.28*curl);
            this.setBoneEuler(actor,side+finger+'指３',0,0,.62*curl);
          }
        }
      }
      if (actor.wasSeated && !seated) {
        for (const side of ['左','右']) this.setBoneEuler(actor,side+'手首',0,0,0);
      }
      const skirtPose=seated ? mode : null;
      if (skirtPose!==(actor.skirtPose ?? null)) {
        this.poseSeatedSkirt(actor,skirtPose);
        actor.skirtPose=skirtPose;
      }
      actor.wasSeated=seated;
      if (mode==='tea') {
        const hostess = actor === this.actors.sandrone;
        const breath = Math.sin(t*1.9 + (hostess ? 0 : 1.4));
        actor.modelWrap.position.y = 0;
        this.setBoneOffsetY(actor,'センター',0,1);
        this.setBoneOffsetY(actor,'グルーブ',hostess ? -2.5 : 0,1);
        this.setBoneEuler(actor,'下半身',0,hostess ? -.16 : .08,0);
        this.setBoneEuler(actor,'上半身',.08+.018*breath,0,0);
        this.setBoneEuler(actor,'上半身2',.02,0,0);
        for(const side of ['左','右']) {
          const sign = side==='左' ? 1 : -1;
          const gesture=sign===1 ? Math.max(0,Math.sin(t*.93+(hostess ? 0 : 1.7)))**6 : 0;
          this.setBoneEuler(actor,side+'腕',hostess ? -.45+.035*sign : -.25+.05*sign,.02*sign,(hostess ? -.70 : -.84)*sign);
          this.setBoneEuler(actor,side+'ひじ',-.08*gesture,(hostess ? -1.96 : -1.60+.065*sign)*sign-.075*gesture,0);
          this.setBoneEuler(actor,side+'手首',-.055*gesture,(hostess ? -.48 : -.22)*sign,.055*gesture);
          this.setLegEuler(actor,side,'足',-1.42,-.05*sign,0,1);
          this.setLegEuler(actor,side,'ひざ',1.36,0,0,1);
          this.setLegEuler(actor,side,'足首',.34,0,0,1);
        }
        return;
      }
      if (mode === 'run') {
        // 桑多涅：符合人体力学的自然跑步（后蹬滞后屈膝 + 手肘绕 Y 轴前屈！）
        const breath = Math.sin(t * 2.4) * 0.032;
        if (isRiding) {
          // 还原官方 360° 实机优雅翘腿坐姿（左手轻托下巴、右手轻搭腿上、右腿优雅叠翘在左腿上并轻绷脚尖）
          this.setBoneOffsetY(actor, 'センター', 0, posA);
          this.setBoneOffsetY(actor, 'グルーブ', -3.50 + Math.sin(t * 3.0) * 0.22, posA);
          this.setBoneEuler(actor, '下半身', 0.04, -0.14, 0, a);
          this.setBoneEuler(actor, '上半身', -0.04 + breath * 0.35, 0.10, 0, a);
          this.setBoneEuler(actor, '上半身2', -0.02, 0.04, 0, a);
          this.setBoneEuler(actor, '首', 0.02, -0.02, 0.05, a);
          this.setBoneEuler(actor, '頭', 0.02, -0.04, 0.08, a);
          this.setBoneEuler(actor, '左腕', -0.88, 0.22, -0.35, a);
          this.setBoneEuler(actor, '右腕', -0.44, -0.14, 0.56, a);
          this.setBoneEuler(actor, '左ひじ', 0, -1.75, 0, a);
          this.setBoneEuler(actor, '右ひじ', 0, 0.78, 0, a);
          this.setLegEuler(actor, '左', '足', -1.02, -0.06, -0.03, a);
          this.setLegEuler(actor, '右', '足', -1.42, 0.26, 0.12, a);
          this.setLegEuler(actor, '左', 'ひざ', 1.02, 0, 0.04, a);
          this.setLegEuler(actor, '右', 'ひざ', 1.36, 0, -0.20, a);
          this.setLegEuler(actor, '左', '足首', 0.44, 0, 0.04, a);
          this.setLegEuler(actor, '右', '足首', 0.46 + Math.sin(t * 2.6) * 0.04, 0, -0.06, a);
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
        if (mode==='rest') {
          actor.modelWrap.position.y = MODEL_MANIFEST.columbina.yOffset;
          this.setBoneEuler(actor,'下半身',0,0,0);
          this.setBoneEuler(actor,'上半身2',0,0,0);
          this.setBoneEuler(actor,'上半身',.12+.018*sway,0,.04,a);
          for(const side of ['左','右']) {
            const sign=side==='左' ? -1 : 1;
            this.setBoneEuler(actor,side+'腕',-.23,0,.85*sign,a);
            this.setBoneEuler(actor,side+'ひじ',0,1.43*sign,0,a);
            this.setBoneEuler(actor,side+'手首',0,.18*sign,0,a);
            this.setLegEuler(actor,side,'足',-1.25,.04*sign,0,a);
            this.setLegEuler(actor,side,'ひざ',1.12+.08*sign+.16*Math.sin(t*2.25+sign*1.1),0,0,a);
            this.setLegEuler(actor,side,'足首',.35,0,0,a);
          }
          return;
        }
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

      // Sweep a tapered oval along each plume. The pale rim and narrow vein
      // are baked into vertex colours so they survive the distant camera.
      function plume(points, widths, palette, depth = 0.32) {
        const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
        const colors = palette.map(c => new THREE.Color(c).convertSRGBToLinear());
        const vertices = [], indices = [], rgb = [];
        const segments = 32, sides = 16;
        for (let i = 0; i <= segments; i++) {
          const t = i / segments, p = curve.getPoint(t), d = curve.getTangent(t);
          const u = t * (widths.length - 1), j = Math.min(Math.floor(u), widths.length - 2);
          const w = Math.max(0.0001, widths[j] + (widths[j+1] - widths[j]) * (u-j));
          const v = t * (colors.length - 1), k = Math.min(Math.floor(v), colors.length - 2);
          const color = colors[k].clone().lerp(colors[k+1], v-k);
          for (let a = 0; a < sides; a++) {
            const angle = a * 2 * Math.PI / sides, x = Math.cos(angle), z = Math.sin(angle);
            vertices.push(p.x - d.y*w*x, p.y + d.x*w*x, p.z + z*w*depth);
            const rim = Math.pow(Math.abs(x), 12) * 0.88 + Math.pow(Math.abs(z), 60) * 0.36;
            const c = color.clone().lerp(new THREE.Color(0xffffff), rim);
            rgb.push(c.r,c.g,c.b);
            if (i) {
              const b = (i-1)*sides+a, n = (i-1)*sides+(a+1)%sides;
              indices.push(b,n,b+sides,n,n+sides,b+sides);
            }
          }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
        geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
        geo.setIndex(indices);
        return geo;
      }

      const pearl = [0xeef4ff,0xa4befb,0xfff9ec];
      const head = new THREE.SphereGeometry(1,40,26);
      const pos = head.attributes.position, shades = [];
      for (let i=0; i<pos.count; i++) {
        const y = pos.getY(i);
        const c = new THREE.Color(0x9db4f5).convertSRGBToLinear()
          .lerp(new THREE.Color(0xffffff), Math.min(1, 0.22 + 0.7*y*y + 0.35*Math.abs(pos.getX(i))**6));
        shades.push(c.r,c.g,c.b);
        pos.setX(i,pos.getX(i)*(1-0.13*y));
      }
      head.setAttribute('color',new THREE.Float32BufferAttribute(shades,3));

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

      const skirt = new THREE.CylinderGeometry(0.105,0.29,0.72,64);
      const hem = skirt.attributes.position;
      for (let i=0; i<hem.count; i++) {
        if (hem.getY(i)<0) hem.setY(i,-0.36 + 0.029*Math.cos(8*Math.atan2(hem.getX(i),hem.getZ(i))));
      }
      this._spiritRes = {
        haloTex: createMoonHaloTexture(),
        contactTex: this.contactShadowTex || (this.contactShadowTex = createContactShadowTexture()),
        starrySkirtTex,
        zoneTexKuu: createSpiritZoneTexture(false),
        zoneTexLuon: createSpiritZoneTexture(true),
        detectRingGeo: new THREE.RingGeometry(0.955, 1.0, 48),
        detectFillGeo: new THREE.PlaneGeometry(2.0, 2.0),
        shadowGeo: new THREE.PlaneGeometry(1.35, 1.35),
        head,
        orb: new THREE.SphereGeometry(1,16,12),
        glow: new THREE.PlaneGeometry(1,1),
        star: new THREE.OctahedronGeometry(1),
        bow: plume([[0,0,0],[0.12,0.105,0],[0.23,0.13,0],[0.32,0.2,0]], [0.02,0.078,0.086,0.052,0], [0xffedb9,0xfffeef,0x8feaff]),
        crown: plume([[0,0,0],[0.22,0.17,0],[0.39,0.48,-0.035],[0.45,0.88,-0.06]], [0.012,0.095,0.15,0.114,0], pearl),
        barb: plume([[0,0,0],[0.29,0.12,0],[0.51,0.32,0],[0.56,0.56,0]], [0.014,0.048,0.061,0.042,0], [0xffffff,0x729ff2,0xffffff]),
        cheek: plume([[0,0,0],[0.14,-0.16,0],[0.24,-0.23,0],[0.36,-0.21,0]], [0.036,0.077,0.085,0.052,0], pearl),
        drop: plume([[0,0,0],[0.03,-0.43,0],[0.07,-0.85,-0.04],[0.02,-1.23,0]], [0.035,0.048,0.089,0.144,0.17,0.123,0], [0xcceaff,0x9cb9fe,0xe4edff,0xfffbd6,0x91eaff],0.52),
        train: plume([[0,0,0],[-0.07,-0.62,0],[-0.15,-1.23,-0.06],[-0.09,-1.85,0],[0.06,-2.23,0]], [0.036,0.07,0.13,0.177,0.148,0.085,0], [0xa3b8ed,0xd6e4ff,0xfffdeb,0x92bafa,0xb2fcff]),
        petal: plume([[0,0,0],[0.09,-0.29,0.08],[0.28,-0.63,0.11],[0.52,-0.76,0.03]], [0.04,0.101,0.139,0.09,0], [0xfcfdff,0xb7dcff,0x8daefa,0xffffff]),
        stole: plume([[0,0,0],[0.2,-0.22,0],[0.38,-0.61,0],[0.56,-0.78,0]], [0.014,0.061,0.092,0.048,0], [0xffffff,0xffdbeb,0xb8cbff]),
        lid: plume([[-0.104,0.024,-0.03],[0,-0.01,0],[0.117,0.047,-0.072]], [0,0.014,0.019,0.017,0], [0xffffff,0xffffff]),
        moon: plume([[-0.12,0.065,-0.026],[-0.085,0,0],[0,-0.025,0.012],[0.085,0,0],[0.12,0.065,-0.026]], [0,0.033,0.042,0.033,0], [0xfff9db,0xffdc78,0xfff9db]),
        crescent: plume([[0.18,0.72,0],[-0.44,0.54,0],[-0.69,0,0],[-0.47,-0.46,0],[0,-0.64,0],[0.62,-0.16,0]], [0,0.091,0.143,0.121,0.062,0.025,0], [0xfffcf4,0xffedb2,0xffffff]),
        orbit: new THREE.TorusGeometry(0.87,0.006,5,70,4.7),
        skirt
      };
      return this._spiritRes;
    }

    createMoonSpiritMesh(kind) {
      const res = this.ensureSpiritResources();
      const noOutline = { visible: false };
      const isLuonnotar = kind === 'luonnotar';
      const fadeMats = [];
      const regFade = (mat) => {
        mat.userData.outlineParameters = noOutline;
        fadeMats.push({ mat, baseOp: mat.opacity !== undefined ? mat.opacity : 1.0 });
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
      const baseHoverY = isLuonnotar ? 1.16 : 0.92;
      bodyGroup.position.y = baseHoverY;
      root.add(bodyGroup);

      const headGroup = new THREE.Group();
      const topEars = new THREE.Group();
      let leftEar = new THREE.Group();
      let rightEar = new THREE.Group();
      let haloGroup = null;
      let baseEarSplay = 0.24;

      const royal = isLuonnotar;
      const satin = regFade(new THREE.MeshBasicMaterial({vertexColors:true, transparent:true, side:THREE.DoubleSide}));
      const light = regFade(new THREE.MeshBasicMaterial({color:0xfffef4, transparent:true}));
      const glow = regFade(new THREE.MeshBasicMaterial({map:res.haloTex, opacity:0.54, transparent:true, blending:THREE.AdditiveBlending, depthWrite:false}));
      function part(parent, geo, x,y,z, sx=1,sy=1,sz=1, mat=satin) {
        const m = new THREE.Mesh(res[geo],mat);
        m.position.set(x,y,z);
        m.scale.set(sx,sy,sz);
        parent.add(m);
        return m;
      }
      const figure = new THREE.Group();
      bodyGroup.add(figure);
      figure.add(headGroup,leftEar,rightEar);
      headGroup.add(topEars);
      headGroup.position.y = 0.39;
      figure.scale.setScalar(royal ? 0.94 : 0.79);
      const radius = royal ? 0.37 : 0.265;
      part(headGroup,'head',0,0,0,radius,radius*0.92,radius*0.9);
      topEars.position.y = radius*0.76;
      baseEarSplay = royal ? 0.91 : 0.28;
      for (const side of [-1,1]) {
        const ear = side < 0 ? leftEar : rightEar;
        ear.position.set(side*radius*0.8,0.36,-0.06);
        ear.rotation.z = side*baseEarSplay;
        part(ear, royal?'train':'drop',0,0,0,side);
        part(headGroup,'cheek',side*radius*0.7,0.135,0.076,side*(royal?1:0.74),royal?1:0.78);
        part(topEars,royal?'crown':'bow',0.046*side,0,0,side);
        if (royal) {
          part(topEars,'barb',side*0.06,0,0.032,side);
          part(headGroup,'lid',side*0.173,-0.106,0.293,side);
          part(ear,'moon',-0.13*side,-1.49,0.06,0.26,0.26,0.26);
        }
      }
      const dress = new THREE.Group();
      figure.add(dress);
      dress.position.y = royal ? 0.12 : 0.18;
      if (!royal) dress.scale.setScalar(0.56);
      for (let i=0;i<8;i++) {
        const panel = new THREE.Group();
        panel.rotation.y = i*Math.PI/4;
        dress.add(panel);
        part(panel,'petal',0,0,0.075,0.77,0.93,1).rotation.y = -1.18;
      }
      for (const side of [-1,1]) {
        part(dress,'stole',0,0,0.26,side);
        part(dress,'orb',side*0.056,-0.04,0.254,0.054,0.069,0.06,light);
      }
      if (royal) {
        part(headGroup,'moon',0,0.143,0.309);
        part(dress,'skirt',0,-0.415,0,1,1,1,regFade(new THREE.MeshBasicMaterial({map:res.starrySkirtTex,transparent:true})));
        haloGroup = new THREE.Group();
        figure.add(haloGroup);
        haloGroup.position.set(0,0.55,-0.43);
        part(haloGroup,'crescent',0,0,0);
        part(haloGroup,'orbit',0,0,0,1,1,1,light).rotation.z = 1.79;
        for (const angle of [2.51,2.92,3.83,5.85]) {
          part(haloGroup,'star',0.87*Math.cos(angle),0.87*Math.sin(angle),0,0.032,0.085,0.032,light);
        }
      } else {
        part(headGroup,'orb',0,0,0.216,0.083,0.083,0.06,light);
        part(headGroup,'glow',0,0,0.3,0.42,0.42,1,glow);
        part(figure,'head',0,-0.18,0,0.128,0.302,0.128);
      }

      return {
        root, bodyGroup, figure, headGroup, leftEar, rightEar, topEars, detectRing, haloGroup,
        detectRingMat, detectFillMat, shadowMat, fadeMats, glow,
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
        // Keep the face readable from the elevated camera, banking into turns.
        const cameraYaw = Math.atan2(this.camera.position.x - p3.x, this.camera.position.z - p3.z);
        const targetYaw = cameraYaw + (spd > 6 ? 0.46 * Math.sin(Math.atan2(sp.vx,sp.vy)-cameraYaw) : 0);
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
          const strength = sp.repelled ? 0.45 : 1;
          const wt = sp.repelled ? (2.6 - sp.stateTimer) * 4.6 : t * 7.5 + phase;
          const sway = Math.sin(wt) * 0.36 * strength;
          const earLag = Math.sin(wt - 0.85) * 0.30 * strength;
          const sq = Math.sin(wt * 2.0) * 0.12 * strength;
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
          const bt = Math.max(0, Math.min(1, 1 - sp.stateTimer / sp.touchDuration));
          const lift = Math.sin(bt * Math.PI);
          const tilt = Math.sin(bt * Math.PI * 2) * 0.08;
          h.bodyGroup.position.y = h.baseHoverY + lift * 0.18;
          h.bodyGroup.rotation.x = lift * 0.04;
          h.bodyGroup.rotation.z = tilt;
          h.bodyGroup.scale.setScalar(1);
          h.headGroup.rotation.z = tilt * 0.5;
          h.topEars.rotation.z = -tilt;
          h.leftEar.rotation.x = h.rightEar.rotation.x = 0;
          h.leftEar.rotation.z = -h.baseEarSplay - lift * 0.06;
          h.rightEar.rotation.z = h.baseEarSplay + lift * 0.06;
          ringScale = zoneRadiusUnits * 0.42;
          ringOp = 0.0;
          fillOp = 0.0;
          emissiveMult = 1.25;
        } else if (sp.state === 'vanish') {
          h.detectRing.position.set(0, 0.055, 0);
          const vp = Math.max(0, Math.min(1, sp.vanishProgress || 0));
          opacityMult = Math.max(0, 1.0 - vp);
          const sc = 1.0 - vp * 0.94;
          h.bodyGroup.position.y = h.baseHoverY + vp * 1.48;
          h.bodyGroup.scale.setScalar(sc);
          h.bodyGroup.rotation.z = Math.sin(t * 6.0 + phase) * 0.14;
          ringScale = zoneRadiusUnits * (1.0 - vp);
          ringOp = 0.0;
          fillOp = 0.0;
        }

        if (h.pokeUntil>this.time) {
          const left=h.pokeUntil-this.time;
          const wave=Math.sin(left*Math.PI)*Math.sin(left*6*Math.PI);
          h.bodyGroup.rotation.z+=wave*.36;
          h.bodyGroup.rotation.y+=wave*.46;
          h.bodyGroup.position.y+=Math.abs(wave)*.18;
        }
        h.figure.rotation.x = -0.61 - h.bodyGroup.rotation.x * 0.72;
        if (h.haloGroup) {
          h.haloGroup.rotation.z = Math.sin(t * 1.4 + phase) * 0.16;
          h.haloGroup.rotation.y = Math.sin(t * 1.2 + phase) * 0.12;
        }

        h.detectRing.scale.setScalar(ringScale);
        h.detectRingMat.opacity = ringOp;
        h.detectRingMat.color.setHex(ringColor);
        h.detectFillMat.opacity = fillOp;
        h.shadowMat.opacity = (h.kind === 'luonnotar' ? 0.52 : 0.42) * opacityMult;

        for (const fm of h.fadeMats) {
          fm.mat.opacity = fm.baseOp * opacityMult;
        }
        h.glow.opacity *= emissiveMult;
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

    createLunarEffects() {
      const root = this.trapGroup;
      const tau = Math.PI * 2;
      const plane = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
      const material = (color, opacity = 1, map = null) => {
        const mat = new THREE.MeshBasicMaterial({ color, map, transparent: true, opacity, depthWrite: false });
        mat.userData.outlineParameters = { visible: false };
        return mat;
      };
      const mesh = (parent, geometry, mat) => {
        const obj = new THREE.Mesh(geometry, mat);
        parent.add(obj);
        return obj;
      };
      // 烘焙同心波纹和星芒。每层投影只绘制一张平面。
      const pattern = (tint, fill = false) => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 256;
        const ctx = canvas.getContext('2d');
        ctx.translate(128, 128);
        ctx.shadowBlur = 7;
        ctx.shadowColor = tint;
        ctx.strokeStyle = tint;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 125, 0, tau);
        if (fill) {
          const wash = ctx.createRadialGradient(0, 0, 12, 0, 0, 127);
          wash.addColorStop(0, tint + '08');
          wash.addColorStop(1, tint + '70');
          ctx.fillStyle = wash;
          ctx.fill();
        }
        ctx.stroke();
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1.6;
        ctx.fillStyle = '#f8fafc';
        for (let i = 0; i < 12; i++) {
          ctx.rotate(tau / 12);
          ctx.beginPath();
          ctx.arc(0, 0, 114, 0.04, 0.47);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(0, 100);
          ctx.lineTo(4, 114);
          ctx.lineTo(0, 126);
          ctx.lineTo(-4, 114);
          ctx.fill();
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      };
      const ice = pattern('#dbeafe'), dew = pattern('#a7f3d0', true);
      const thunder = pattern('#fde68a', true);
      const ring = (map, opacity, height = 0.09) => {
        const m = mesh(root, plane, material(0xffffff, opacity, map));
        m.position.y = height;
        return m;
      };
      const glow = createMoonHaloTexture();
      // 软边云团在同一张底图中叠色，独立的星轨与月牙在云前缓慢流动。
      const storm = this.lunarTexture((ctx,tau) => {
        for (let i=0; i<42; i++) {
          const a = i*2.4, r = 78*Math.sqrt(i/42);
          const x = r*Math.cos(a), y = r*Math.sin(a)*0.46;
          const shade = y > 6 ? '#1e2942' : y > -12 ? '#2a3958' : '#334466';
          const mist = ctx.createRadialGradient(x,y,5,x,y,48);
          mist.addColorStop(0,shade); mist.addColorStop(0.58,shade+'d0'); mist.addColorStop(1,shade+'00');
          ctx.fillStyle=mist; ctx.fillRect(x-48,y-48,96,96);
        }
        ctx.fillStyle='#fde68a';
        for(let i=0;i<48;i++) {
          ctx.beginPath(); ctx.arc(94*Math.sin(i*1.7),38*Math.cos(i*3.3),0.4+i%4*0.18,0,tau); ctx.fill();
        }
      });
      const moon = this.lunarTexture((ctx,tau) => {
        ctx.fillStyle='#fde68a'; ctx.shadowBlur=14; ctx.shadowColor='#fef3c7';
        ctx.beginPath(); ctx.arc(0,0,98,0,tau); ctx.fill();
        ctx.globalCompositeOperation='destination-out';
        ctx.beginPath(); ctx.arc(21,-26,98,0,tau); ctx.fill();
      });
      const threads = this.lunarTexture((ctx) => {
        for(let i=0;i<3;i++) {
          ctx.strokeStyle=i===1?'#fff':'#fde68a';
          ctx.lineWidth=0.8; ctx.beginPath(); ctx.moveTo(-109,10+i*8);
          ctx.bezierCurveTo(-23,-81+i*24,42,18+i*14,111,-21+i*13); ctx.stroke();
        }
      });
      const cloud = new THREE.Group();
      root.add(cloud);
      const mass = this.lunarPlane(storm, 5.4);
      mass.scale.y=3.7;
      const crescent = this.lunarPlane(moon, 0.93, 0.76);
      crescent.position.set(-0.46,0.43,0.03);
      const arcs = this.lunarPlane(threads, 5.1, 0.7);
      arcs.scale.y=3.4; arcs.position.z=0.05;
      cloud.add(mass, crescent, arcs);
      const bolt = new THREE.Group();
      root.add(bolt);
      const shaft = mesh(bolt, new THREE.CylinderGeometry(0.09, 0.18, 4.6, 8), material(0x1e2942, 0.64));
      shaft.position.y = 2.3;
      const lightning = new THREE.CatmullRomCurve3(Array.from({ length: 17 }, (_, i) =>
        new THREE.Vector3(0.13*Math.sin(i*2.6), i*4.6/16, 0.13*Math.sin(i*4))));
      mesh(bolt, new THREE.TubeGeometry(lightning, 34, 0.082, 5), material(0xfde68a));
      mesh(bolt, new THREE.TubeGeometry(lightning, 34, 0.046, 5), material(0xffffff));
      const gems = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), material(0xffffff, 0.92), 64);
      gems.frustumCulled = false;
      gems.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      root.add(gems);
      const crown = this.lunarTexture(ctx => {
        ctx.shadowColor='#fde68a'; ctx.shadowBlur=9;
        for (const r of [100,81]) {
          ctx.fillStyle=r===100?'#fde68a':'#fffbea';
          ctx.beginPath(); ctx.moveTo(-r,-61);
          ctx.bezierCurveTo(-r*0.87,r*1.35,r*0.87,r*1.35,r,-61);
          ctx.bezierCurveTo(r*0.67,r*0.97,-r*0.67,r*0.97,-r,-61); ctx.fill();
          for(const x of [-r,r]) {
            ctx.beginPath(); ctx.moveTo(x,-89); ctx.lineTo(x+4,-65); ctx.lineTo(x+21,-61);
            ctx.lineTo(x+4,-57); ctx.lineTo(x,-32); ctx.lineTo(x-4,-57);
            ctx.lineTo(x-21,-61); ctx.lineTo(x-4,-65); ctx.fill();
          }
        }
      });
      const helix = new THREE.CatmullRomCurve3(Array.from({length:33}, (_,i)=>{
        const t = i/32, angle = tau*t*1.45, r = 0.04+0.13*Math.sin(t*Math.PI);
        return new THREE.Vector3(Math.cos(angle)*r, t*2.2, Math.sin(angle)*r);
      }));
      const stemGeo = new THREE.TubeGeometry(helix, 42, 0.036, 5);
      const stemMat = material(0xfff4d0, 0.8);
      const seal = pattern('#fde68a'), poolMap = this.lunarTexture((ctx,tau)=>{
        const g=ctx.createRadialGradient(0,0,4,0,0,126);
        g.addColorStop(0,'#fffbea'); g.addColorStop(0.45,'#fde047'); g.addColorStop(0.72,'#f59e0bac'); g.addColorStop(1,'#f59e0b00');
        ctx.fillStyle=g; ctx.beginPath(); ctx.arc(0,0,126,0,tau); ctx.fill();
      });
      const cages = Array.from({length:3}, () => {
        const body = new THREE.Group();
        root.add(body);
        const cup = this.lunarPlane(crown, 2.32);
        cup.position.y = 2.75;
        const pool = this.lunarPlane(poolMap, 2.35);
        pool.rotation.x = -Math.PI/2; pool.position.y = 0.13;
        body.add(cup, pool);
        const stem = mesh(body, stemGeo, stemMat);
        return { body, stem, cup, seal: ring(seal, 0.4), pulse: ring(seal, 0, 0.11) };
      });
      const petals = this.lunarTexture((ctx,tau) => {
        ctx.shadowColor='#86efac'; ctx.shadowBlur=18;
        ctx.fillStyle='#99f6e4a0'; ctx.strokeStyle='#fffde7'; ctx.lineWidth=4;
        ctx.rotate(Math.PI/4);
        for(let i=0;i<4;i++){
          ctx.rotate(tau/4);
          ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(-66,62,0,109);
          ctx.quadraticCurveTo(66,62,0,0);ctx.fill();ctx.stroke();
        }
        ctx.fillStyle='#fffde7';ctx.beginPath();ctx.arc(0,0,22,0,tau);ctx.fill();
      });
      const orb = mesh(root, new THREE.SphereGeometry(0.19,12,8), material(0xf0fdfa));
      const halo = this.lunarPlane(glow, 1.85), flash = this.lunarPlane(glow, 3.55);
      halo.material.color.setHex(0x5eead4); flash.material.color.setHex(0x99f6e4);
      root.add(halo, flash);
      return {
        cloud, arcs, bolt, cages, gems, dummy: new THREE.Object3D(), color: new THREE.Color(),
        orb, halo, flash, flower: ring(petals, 1, 0.18),
        ribbon: this.createMoonLine(18, 0x5eead4), thread: this.createMoonLine(18, 0xf8fafc),
        field: ring(ice, 0, 0.055), warning: ring(thunder, 1, 0.12), wave: ring(ice, 1, 0.13),
        thunder, dew
      };
    }

    addLunarGem(x, y, z, width, height, angle, color) {
      const { gems, dummy, color: tint } = this.lunarFX;
      dummy.position.set(x, y, z);
      dummy.scale.set(width, height, width);
      dummy.rotation.set(0, angle, 0);
      dummy.updateMatrix();
      gems.setMatrixAt(gems.count, dummy.matrix);
      gems.setColorAt(gems.count++, tint.setHex(color));
    }

    syncCrystalTraps(traps) {
      const { cages } = this.lunarFX;
      for (let i = 0; i < cages.length; i++) {
        const { seal, body, pulse, stem, cup } = cages[i], trap = traps[i];
        body.visible = seal.visible = pulse.visible = !!trap;
        if (!trap) continue;
        const { x, z } = worldTo3D(trap.x, trap.y);
        const radius = trap.radius / PX_PER_UNIT, t = trap.age;
        body.position.set(x, 0, z);
        stem.rotation.y = t + trap.phase;
        cup.rotation.y = Math.atan2(this.camera.position.x-x, this.camera.position.z-z)+0.38*Math.sin(trap.phase+t);
        cup.rotation.x = -0.32;
        cup.position.y = 2.75 + 0.07*Math.sin(3*t);
        seal.position.set(x, 0.08, z);
        seal.scale.setScalar(radius);
        for (let j=0; j<7; j++) {
          const a = trap.phase + j*Math.PI*2/7;
          this.addLunarGem(x+0.38*Math.cos(a), 0.19, z+0.38*Math.sin(a), 0.18,
            0.23 + 0.09*(j%3), a, j%2 ? 0xfde047 : 0xf59e0b);
        }
        const phase = (t % 2.5) / 1.12;
        pulse.visible = phase < 1;
        if (!pulse.visible) continue;
        pulse.position.set(x, 0.11, z);
        const r = radius * (0.12 + 0.88*phase);
        pulse.scale.setScalar(r);
        pulse.material.opacity = 1 - phase;
        for (let j = 0; j < 9; j++) {
          const a = trap.phase + t*0.3 + j*Math.PI*2/9;
          const size = 0.09*(1-phase);
          this.addLunarGem(x+r*Math.cos(a), 0.2+Math.sin(phase*Math.PI), z+r*Math.sin(a),
            size, size*2, a, j%2 ? 0xfde68a : 0xfffbea);
        }
      }
    }

    createMoonLine(count, color) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count*3), 3));
      const mat = new THREE.LineBasicMaterial({ color, transparent: true, depthWrite: false });
      mat.userData.outlineParameters = { visible: false };
      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      this.trapGroup.add(line);
      return line;
    }

    syncDew(zone, lastBloom) {
      const { orb, halo, flash, thread, ribbon, flower } = this.lunarFX;
      const flying = zone?.meta.type === 'bloom' && !zone.struck;
      orb.visible = halo.visible = flash.visible = thread.visible = ribbon.visible = !!flying;
      if (flying) {
        const a = worldTo3D(zone.fromX,zone.fromY), b = worldTo3D(zone.x,zone.y);
        const u = zone.age/zone.meta.delay;
        const dx = b.x-a.x, dz = b.z-a.z, length = Math.hypot(dx,dz) || 1;
        const tail = ribbon.geometry.attributes.position, silver = thread.geometry.attributes.position;
        for (let i=0; i<tail.count; i++) {
          const v = Math.max(0, u-0.29*(1-i/(tail.count-1)));
          const bend = Math.sin(v*Math.PI);
          const x = a.x + dx*v - dz/length*bend, z = a.z + dz*v + dx/length*bend;
          const y = 2.4*(1-v) + 2.1*bend + 0.16;
          tail.setXYZ(i,x,y,z);
          silver.setXYZ(i,x,y+0.13*Math.sin((u-v)*10),z);
        }
        tail.needsUpdate = silver.needsUpdate = true;
        orb.position.fromBufferAttribute(tail, tail.count-1);
        halo.position.copy(orb.position); halo.quaternion.copy(this.camera.quaternion);
        flash.position.set(a.x,2.3,a.z); flash.quaternion.copy(this.camera.quaternion);
        flash.material.opacity = Math.max(0,1-u*4);
      }
      const bloom = zone?.meta.type === 'bloom' && zone.struck ? zone : lastBloom;
      flower.visible = !!bloom;
      if (!bloom) return;
      const {x,z} = worldTo3D(bloom.x,bloom.y);
      const phase = Math.max(0,(bloom.age-bloom.meta.delay)/0.55);
      flower.position.set(x,0.18,z);
      flower.scale.setScalar(1.5+2.5*Math.sqrt(phase));
      flower.material.opacity = 1-phase;
      for (let j=0;j<10;j++) {
        const a = j*Math.PI/5, r = 0.6+phase*3;
        this.addLunarGem(x+r*Math.cos(a),0.3+phase*(1+j%3),z+r*Math.sin(a),
          0.055*(1-phase),0.14*(1-phase),a,j%2 ? 0xf0fdfa : 0x99f6e4);
      }
    }

    syncLunarEffects(state, p, c, dt) {
      const fx = this.lunarFX || (this.lunarFX = this.createLunarEffects());
      const { gems, field, cloud, bolt, warning, wave } = fx;
      const t = state.timeElapsed || 0, active = state.activeDebuff;
      gems.count = 0;
      this.syncCrystalTraps(state.crystalTraps);
      this.syncDew(state.lunarZone, state.lastBloom);
      field.visible = !!state.interferenceWarned;
      if (field.visible) {
        const progress = 1 - (state.interferenceInterval - state.interferenceTimer)/1.6;
        field.position.set(c.x, 0.055, c.z);
        field.scale.setScalar(2 + 3.3*progress);
        field.rotation.y = -t*0.3;
        field.material.opacity = 0.13*progress;
      }
      if (active?.type === 'electro') {
        const follow = cloud.visible ? 1 - Math.exp(-7*dt) : 1;
        cloud.visible = true;
        cloud.position.x += (p.x - cloud.position.x)*follow;
        cloud.position.z += (p.z - cloud.position.z)*follow;
        cloud.position.y = 4.6 + 0.09*Math.sin(t*4);
        cloud.quaternion.copy(this.camera.quaternion);
        cloud.scale.setScalar(Math.min(1, (active.duration-active.remaining)*4));
        fx.arcs.position.x = 0.23*Math.sin(t*2);
        fx.arcs.rotation.z = 0.1*Math.cos(t*2);
      } else cloud.visible = false;
      const zone = state.lunarZone;
      warning.visible = wave.visible = !!zone;
      bolt.visible = false;
      if (zone) {
        const { x, z } = worldTo3D(zone.x, zone.y);
        const electro = zone.meta.type === 'electro';
        const r = zone.meta.radius / PX_PER_UNIT;
        const charge = Math.min(1, zone.age / zone.meta.delay);
        const burst = Math.max(0, (zone.age - zone.meta.delay) / 0.55);
        warning.material.map = electro ? fx.thunder : fx.dew;
        warning.position.set(x, 0.12, z);
        warning.scale.setScalar(r);
        warning.rotation.y = zone.age*0.64;
        warning.material.opacity = (0.58 + 0.26*charge)*(1-burst);
        wave.position.set(x, 0.13, z);
        wave.scale.setScalar(zone.struck ? r*(0.08 + burst) : 0.5 + 4.5*(1-charge));
        wave.material.opacity = 1-burst;
        if (zone.struck && electro) {
          bolt.visible = true;
          bolt.position.set(x,0,z);
          bolt.rotation.y = burst*13;
          bolt.children[0].material.opacity = 0.55*(1-burst);
          bolt.children[1].material.opacity = 0.62*(1-burst);
          bolt.children[2].material.opacity = 1-burst;
        }
      }
      gems.visible = gems.count > 0;
      if (gems.visible) {
        gems.instanceMatrix.needsUpdate = true;
        gems.instanceColor.needsUpdate = true;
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
          const r = b.aim ? .04 : 0.18 * alpha + 0.05;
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

    createBenchJets() {
      // One dynamic strip per gear, sampled along the actual path in world coordinates.
      const segments=20, geometry=new THREE.BufferGeometry();
      const positions=new THREE.BufferAttribute(new Float32Array(2*(segments+1)*2*3),3);
      positions.setUsage(THREE.DynamicDrawUsage);
      const indices=[], uv=[];
      for(let side=0;side<2;side++) {
        for(let i=0;i<=segments;i++) {
          uv.push(0,i/segments,1,i/segments);
          const k=2*(side*(segments+1)+i);
          if(i) indices.push(k-2,k-1,k,k,k-1,k+1);
        }
      }
      geometry.setAttribute('position',positions);
      geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      geometry.setIndex(indices);
      const material=new THREE.ShaderMaterial({
        transparent:true, depthWrite:false, side:THREE.DoubleSide,
        uniforms:{power:{value:0}},
        vertexShader:`varying vec2 v;
          void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`varying vec2 v;uniform float power;
          void main(){
            float x=abs(v.x*2.-1.);
            vec3 c=mix(vec3(.04,.39,1.),vec3(.56,.98,1.),exp(-x*x*15.));
            float alpha=(1.-smoothstep(.18,1.,x))*pow(1.-v.y,1.35);
            gl_FragColor=vec4(c,power*alpha);
          }`
      });
      material.userData.outlineParameters={visible:false};
      const mesh=new THREE.Mesh(geometry,material);
      mesh.frustumCulled=false;
      mesh.visible=false;
      this.scene.add(mesh);
      return {mesh,positions,segments,history:[]};
    }

    updateBenchJets(actor,player,active,dt) {
      const {mesh,history,positions,segments}=this.benchJets;
      const {x,z}=actor.root.position;
      const speed=Math.hypot(player.vx,player.vy);
      if(!active || speed<12) {
        history.length=0;
        mesh.visible=false;
        return;
      }
      const angle=actor.facingAngle;
      const sin=Math.sin(angle), cos=Math.cos(angle);
      // Local gear centres ±5.62 PMX units, rear rim at -5.02.
      const sample={x:x-.76*sin,z:z-.76*cos,y:.8+Math.sin(this.time*3.2)*.06,sin,cos,age:0};
      const last=history[0];
      if(last && (Math.hypot(last.x-sample.x,last.z-sample.z)>2.2 ||
          last.sin*sin+last.cos*cos<.6)) history.length=0;
      const duration=player.dashActive ? .18 : .26;
      for(const h of history) h.age+=dt;
      while(history.length && history[history.length-1].age>duration) history.pop();
      history.unshift(sample);
      mesh.visible=history.length>1;
      mesh.material.uniforms.power.value=Math.min(1,speed/200);
      let j=0;
      for(let i=0;i<=segments;i++) {
        const t=i/segments;
        while(j+1<history.length && history[j+1].age<t*duration) j++;
        const a=history[j],b=history[j+1]||a;
        const f=Math.min(1,Math.max(0,(t*duration-a.age)/Math.max(.0001,b.age-a.age)));
        const width=(player.dashActive ? .31 : .22)*(1-.86*t);
        for(let side=0;side<2;side++) for(let edge=0;edge<2;edge++) {
          const offset=(side? .92:-.92)+(edge?width:-width);
          positions.setXYZ(2*(side*(segments+1)+i)+edge,
            a.x+(b.x-a.x)*f+offset*(a.cos+(b.cos-a.cos)*f),
            a.y+(b.y-a.y)*f,
            a.z+(b.z-a.z)*f-offset*(a.sin+(b.sin-a.sin)*f));
        }
      }
      positions.needsUpdate=true;
    }

    drawSpiritFeedback(ctx,state) {
      ctx.save();
      ctx.textAlign='center';
      ctx.font='bold 13px sans-serif';
      ctx.lineWidth=3;
      ctx.strokeStyle='#102343';
      const label=(point,text,color)=>{
        ctx.fillStyle=color;
        ctx.strokeText(text,point.x,point.y);
        ctx.fillText(text,point.x,point.y);
      };
      for(const sp of state.moonSpirits||[]) {
        if(sp.state==='patrol') continue;
        const pt=this.getActorScreenPos(sp.x,sp.y,sp.kind==='luonnotar'?3.3:2.45);
        if(!pt.visible) continue;
        if(sp.state==='chase') {
          const seconds=Math.max(0,sp.chaseLimit-sp.chaseTimer);
          label(pt,'追逐 '+Math.ceil(seconds-1e-9)+'s',seconds<=2?'#ffbc95':'#d9f9ff');
        } else if(sp.state==='bounce') {
          const hit=this.getActorScreenPos(sp.hitX,sp.hitY,1.3);
          const age=sp.touchDuration-sp.stateTimer;
          if(age<.55) {
            ctx.save();
            ctx.globalAlpha=.72*(1-age/.55);
            ctx.strokeStyle=sp.kind==='luonnotar'?'#ffdeef':'#bef3ff';
            ctx.beginPath();
            ctx.arc(hit.x,hit.y,10+age*24,0,Math.PI*2);
            ctx.stroke();
            ctx.restore();
          }
        } else if(sp.state==='wobble' && !sp.silentWobble && sp.stateTimer>1.4) {
          label(pt,sp.repelled ? '避让' : '追逐结束','#d9f9ff');
        } else if(sp.state==='vanish') {
          const t=sp.vanishProgress;
          const c=this.getActorScreenPos(sp.x,sp.y,1.2+t);
          ctx.save();
          ctx.globalAlpha=Math.sin(Math.PI*t);
          ctx.fillStyle='#e1faff';
          for(let i=0;i<9;i++) {
            const a=i*2.4+t;
            ctx.fillText('✦',c.x+Math.cos(a)*(9+32*t),c.y+Math.sin(a)*(8+26*t)-24*t);
          }
          ctx.restore();
        }
      }
      const p=state.player;
      if(p.spiritSlowTimer>0) {
        label(this.getActorScreenPos(p.x,p.y,-.9),'月灵减速 '+p.spiritSlowTimer.toFixed(1)+'s','#ffdf91');
      }
      ctx.restore();
    }

    renderOverlay2D(state, mode = 'playing') {
      if (!this.overlayCtx) return;
      const ctx = this.overlayCtx;
      ctx.clearRect(0, 0, this.width, this.height);
      if(mode==='playing') this.drawSpiritFeedback(ctx,state);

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
        const headY = b.who === 'player' ? (state.activeDebuff?.type === 'electro' ? 5.4 : 4.15) : 4.85;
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

    render(state, mode = 'playing', rawDt = 0.016, alpha = 1) {
      if (mode === 'whale') {
        this.time += rawDt;
        state.stage.render(state, rawDt);
        return;
      }
      if (mode === 'playing' && alpha < 1) {
        // 模型、镜头、尾流和头顶提示共用同一帧的位置。
        state = {
          ...state,
          player: interpolateActor(state.player, alpha),
          columbina: interpolateActor(state.columbina, alpha),
          moonSpirits: (state.moonSpirits || []).map(sp => interpolateActor(sp, alpha))
        };
      }
      const dt = Math.min(0.05, Math.max(0.0005, rawDt || 0.016));
      this.time += dt;
      this.zoom += (this.targetZoom - this.zoom) * (1 - Math.exp(-10 * dt));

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
        this.flowerPetalMat.emissiveIntensity = 0.65 + Math.sin(this.time * 2.4) * 0.15;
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

      const title = mode === 'title';
      const party = title && state.titleScene === 'teaparty';
      const leavingTitle = !title && this.wasTitle;
      if (this.wasTitle !== title) {
        // 茶会近景收窄阴影范围，降低轮廓高光，保留白裙与瓷器的层次。
        this.portraitLight.value = title ? 1 : 0;
        if (title) {
          this.softCup ??= createPrayerFlowerCupGeometry(true);
          this.softPetals ??= createPortraitPetals(this.breeze);
        }
        this.flowerCupInst.geometry=title ? this.softCup : this.flowerCupGeo;
        this.flowerCupInst.material=title ? this.softPetals : this.flowerPetalMat;
        this.actorRim.value = title ? .13 : .42;
        this.dirLight.intensity = title ? .85 : 2.35;
        this.skyLight.intensity = title ? .46 : .26;
        this.rimLight.intensity = title ? .52 : 1.4;
        this.columbinaLight.intensity = title ? .18 : .72;
        this.flowerGlowLight.intensity = title ? .24 : .85;
        this.dirLightOffset.set(...(title ? [10,18,25] : [18,28,20]));
        const shadow = this.dirLight.shadow.camera;
        const span = title ? 9 : 28;
        shadow.left = shadow.bottom = -span;
        shadow.right = shadow.top = span;
        shadow.updateProjectionMatrix();
      }
      this.wasTitle = title;
      this.renderer.localClippingEnabled = title;
      this.previewScene = state.titleScene;
      if (title && !this.tea) {
        this.tea = window.createGardenTea(THREE);
        this.scene.add(this.tea.root);
        const bloom=createMoonHaloTexture();
        for (let i=0;i<14;i++) {
          const mat=new THREE.SpriteMaterial({map:bloom, color:i%2 ? 0x569bff : 0x79daff,
            opacity:i<6 ? .32 : .24, transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
          mat.userData.outlineParameters={visible:false};
          const mist=new THREE.Sprite(mat);
          const a=i*2.4, r=i<6 ? 4.6 : 3.1;
          mist.position.set(Math.sin(a)*r,.34+.14*Math.cos(i),Math.cos(a)*r);
          mist.scale.set(i<6 ? 13 : 3.6,i<6 ? 3.1 : 1.24,1);
          this.tea.root.add(mist);
        }
      }
      if (this.tea) this.tea.root.visible = title;
      const teaX = party ? 0 : -.66;
      const teaZ = party ? -8.6 : -13.95;
      const seatX = party ? 1.91 : -1.91;
      const hover = Math.sin(this.time*1.7)*.025;
      if (title) {
        const {root,table,stool,second} = this.tea;
        root.position.set(teaX,0,teaZ);
        table.position.y = Math.sin(this.time*1.5)*.025;
        // 两套模型的臀腿高度不同。让软垫略微包住大腿，人物和座椅同步浮动。
        stool.position.set(seatX,.215+hover,0);
        second.visible = party;
        this.tea.plates.visible = party;
        this.tea.service.visible = !party;
        this.tea.showBirthday(this.birthday);
        this.tea.whale.rotation.z=.06*Math.sin(this.time*2);
        second.position.set(-seatX,.325-hover,0);
      }

      // 更新玩家：桑多涅
      const p = state.player;
      const p3 = worldTo3D(p.x, p.y);
      const sandActor = this.actors.sandrone;
      if (sandActor) {
        if (title) sandActor.root.position.set(teaX+seatX,hover,teaZ);
        else sandActor.root.position.set(p3.x, 0, p3.z);
        const speedMag = Math.hypot(p.vx || 0, p.vy || 0);
        if (sandActor.magnetRing) {
          sandActor.magnetRing.visible = !title && state.pickups.some(item => item.magnetized);
        }
        if (title) sandActor.facingAngle = party ? -1.23 : 1.98;
        else if (leavingTitle) sandActor.facingAngle = Math.atan2(p.facingX,p.facingY);
        else if (speedMag > 6) {
          const targetYaw = Math.atan2(p.vx, p.vy);
          sandActor.facingAngle = lerpAngle(sandActor.facingAngle, targetYaw, 1 - Math.exp(-15 * dt));
        }
        if (sandActor.modelWrap) {
          sandActor.modelWrap.rotation.y = sandActor.facingAngle;
          // 仅在贴图解码完毕后才允许切换可见与受击无敌闪烁，杜绝黑模闪现
          if (sandActor.isRevealed) {
            sandActor.modelWrap.visible = !(p.invulnTimer > 0 && Math.floor(this.time * 16) % 2 === 0);
          }
        }
        const isRiding = (p.benchTimer || 0) > 0;
        if (sandActor.magnetRing) sandActor.magnetRing.rotation.z += dt * 0.22;

        // 驱动「发条浮环（凳子.pmx）」显隐、旋转、斜向星轨与右侧金色剩余时间弧条
        if (sandActor.benchGroup) {
          const showBench = isRiding && sandActor.isRevealed;
          sandActor.benchGroup.visible = showBench;
          this.updateBenchJets(sandActor, p, showBench, dt);
          if (showBench) {
            sandActor.benchGroup.rotation.y = sandActor.facingAngle;
            sandActor.benchGroup.position.y = Math.sin(this.time * 3.2) * 0.06;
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
          sandActor, title ? 'tea' : 'run',
          Math.min(1, speedMag / 260),
          p.walkPhase || 0,
          Boolean(p.dashActive),
          false,
          false,
          dt,
          leavingTitle,
          isRiding
        );
      }

      // 更新追击者：哥伦比娅（睁眼模型）
      const c = state.columbina;
      const c3 = worldTo3D(c.x, c.y);
      if (title) { c3.x=party ? teaX-seatX : 2.26; c3.z=party ? teaZ : -18.13; }
      const colActor = this.actors.columbina;
      if (colActor) {
        colActor.root.position.set(c3.x, party ? -.36-hover : title ? .54 : 0, c3.z);
        const targetYaw = state.perspective==='columbina' && Math.hypot(c.vx,c.vy)>1
          ? Math.atan2(c.vx,c.vy) : Math.atan2(p3.x - c3.x, p3.z - c3.z);
        colActor.facingAngle = party ? 1.23 : title ? -.81 : leavingTitle || state.portalTrail?.age < 0.08 ? targetYaw : lerpAngle(colActor.facingAngle, targetYaw, 1 - Math.exp(-10 * dt));
        if (colActor.modelWrap) {
          colActor.modelWrap.rotation.y = colActor.facingAngle;
        }
        this.columbinaLight.position.set(c3.x, 2.5, c3.z);

        // 驱动「哥伦比娅电光紫月矩力花海轨迹」16 槽轻量环形队列（仅祈月花变紫，停留约 1.8s）
        if (mode === 'title' && this.trailSampleTimer !== -1) {
          for (const point of this.columbinaTrail) point.z=99;
          this.trailSampleTimer=-1;
          this.trailLastX=9999;
        }
        if (this.columbinaTrail && mode !== 'title') {
          for (let i = 0; i < this.columbinaTrail.length; i++) {
            if (this.columbinaTrail[i].z < 10.0) {
              this.columbinaTrail[i].z += dt;
            }
          }
          const targetWakeR = (c.channeling || Boolean(state.ambushPortal)) ? 5.0 : 3.4;
          this.trailCurRadius += (targetWakeR - this.trailCurRadius) * (1 - Math.exp(-6.0 * dt));
          this.trailSampleTimer += dt;
          const movedDist = Math.hypot(c3.x - this.trailLastX, c3.z - this.trailLastZ);
          const sampleInterval = 0.09;
          if (this.trailSampleTimer >= sampleInterval || movedDist >= 0.85) {
            this.columbinaTrail[this.trailWriteIdx].set(c3.x, c3.z, 0.0, this.trailCurRadius);
            this.trailWriteIdx = (this.trailWriteIdx + 1) % 16;
            this.trailSampleTimer = 0;
            this.trailLastX = c3.x;
            this.trailLastZ = c3.z;
          }
        }
        const cSpeed = Math.hypot(c.vx || 0, c.vy || 0);
        this.applyProceduralPose(
          colActor, party ? 'tea' : title ? 'rest' : 'float',
          Math.min(1, cSpeed / 240),
          this.time * 2.5,
          false,
          c.stunTimer > 0,
          Boolean(c.channeling),
          dt,
          leavingTitle
        );
      }

      this.animateActor(sandActor,state,title,party,dt);
      this.animateActor(colActor,state,title,party,dt);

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
      this.syncPortals(state, c3);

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
      this.trapGroup.visible = !title;
      if (!title) this.syncLunarEffects(state, p3, c3, dt);
      this.syncTransientFX(state);

      // 45° 斜俯视角跟随摄像机（基于真实 dt 的指数阻尼 + 0.82 大场地跟随 + 动态阴影追踪）
      if (mode === 'title') {
        const view = this.gardenView || this.menuView;
        const dist = view.distance ?? this.menuDistance(state.titleScene,view.zoom);
        if (this.orbitTarget !== view) {
          this.orbitTarget=view;
          this.orbit={yaw:view.yaw,angle:view.angle,dist};
        }
        const orbit=this.orbit, k=1-Math.exp(-16*dt);
        orbit.yaw+=(view.yaw-orbit.yaw)*k;
        orbit.angle+=(view.angle-orbit.angle)*k;
        orbit.dist+=(dist-orbit.dist)*k;
        this.camLook.set(party ? teaX : -.25,party ? 1.62 : 2.22,party ? teaZ : -15.95);
        // 在横屏菜单中把舞台略向上移，保留脚下空间。观赏时焦点回到画面正中。
        const inset=!this.gardenView && this.width>this.height ? Math.min(48,this.height*.065) : 0;
        if (inset && (this.camera.view?.offsetY!==inset || !this.camera.view.enabled ||
            this.camera.view.fullWidth!==this.width || this.camera.view.fullHeight!==this.height)) {
          this.camera.setViewOffset(this.width,this.height,0,inset,this.width,this.height);
        } else if (!inset && this.camera.view?.enabled) this.camera.clearViewOffset();
        const reverse=THREE.MathUtils.smoothstep(-Math.cos(orbit.yaw),.28,.94);
        this.reverseView=party ? 0 : reverse;
        const elevation=Math.max(orbit.angle,-.15+.49*this.reverseView);
        const radius=orbit.dist*Math.cos(elevation);
        this.camera.position.set(this.camLook.x+radius*Math.sin(orbit.yaw),
          Math.max(.85+Math.max(0,orbit.dist-13)*.21,this.camLook.y+orbit.dist*Math.sin(elevation)),
          this.camLook.z+radius*Math.cos(orbit.yaw));
        if (view.pan) {
          const offset=this.tmpVec3.copy(view.pan);
          offset.y=Math.max(offset.y,.85-this.camera.position.y);
          this.camera.position.add(offset);
          this.camLook.add(offset);
        }
        if (this.birthday) {
          const cake=this.tea.cake;
          const center=cake.getWorldPosition(this.tmpVec3);
          cake.rotation.y=Math.atan2(this.camera.position.x-center.x,this.camera.position.z-center.z);
        }
        const clip=this.sceneryClip;
        clip.normal.subVectors(this.camLook,this.camera.position).normalize();
        clip.constant=(party ? 6.5 : 4.9)-clip.normal.dot(this.camLook);
      } else {
        if (leavingTitle) {
          this.orbitTarget=null;
          this.camera.clearViewOffset();
        }
        const focus=state.perspective==='columbina' ? c3 : p3;
        const maxFocusX = ARENA_W * 0.5 - 6.0;
        const maxFocusZ = ARENA_H * 0.5 - 4.0;
        const focusX = Math.max(-maxFocusX, Math.min(maxFocusX, focus.x * 0.82));
        const focusZ = Math.max(-maxFocusZ, Math.min(maxFocusZ, focus.z * 0.82));
        const camDamp = leavingTitle ? 1 : 1 - Math.exp(-13 * dt);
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
      const targetFov = mode === 'title' ? Math.min(82,Math.max(46,52/this.camera.aspect))
        : p.dashActive ? this.dashFov : this.baseFov;
      if (mode === 'title' && this.camera.fov !== targetFov) {
        this.camera.fov=targetFov;
        this.camera.updateProjectionMatrix();
      }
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
      // 按最终相机位置转向。软凳与月床的高度均为世界坐标。
      for (const actor of [sandActor, colActor]) {
        if (!actor?.standeeGroup.visible) continue;
        const sign = actor.standeeGroup, pos = actor.root.position;
        const seat = actor === colActor && !party ? 2.96 : 1.16;
        sign.position.y = title ? seat - pos.y - sign.userData.bottom : 0;
        sign.rotation.y = Math.atan2(this.camera.position.x - pos.x, this.camera.position.z - pos.z);
      }

      for (const h of this.spiritMeshes.values()) h.detectRing.visible = mode !== 'title';
      this.pickupGroup.visible = mode !== 'title';
      this.breeze.value = this.time;
      this.animateGarden(this.time,title,title ? this.reverseView : 0,party);
      this.scene.fog.density=mode==='title' ? .016 : .0068;
      if (this.effect && this.quality >= 2 && mode !== 'title') {
        this.effect.render(this.scene, this.camera);
      } else {
        this.renderer.render(this.scene, this.camera);
      }
      if (mode === 'title') this.overlayCtx?.clearRect(0,0,this.width,this.height);
      else this.renderOverlay2D(state, mode);
    }
  }

  window.GameRenderer = Hades3DRenderer;
})();
