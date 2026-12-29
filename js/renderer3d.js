/**
 * 《发条与空月之歌 v3.0》哈迪斯风格 3D 俯视角渲染器（Three.js + 双官方 PMX 建模）
 * - 桑多涅：models/sandrone/桑多涅.pmx（奔跑型程序化骨骼动画）
 * - 预留道具：models/sandrone/凳子.pmx（环形小板凳，供后续奖励时间快速移动道具使用）
 * - 哥伦比娅：models/columbina/少女.pmx（睁眼模型 · 空灵悬浮追猎型程序化骨骼动画）
 * - 坐标系：逻辑战场 1440×864 px <=> 3D 世界 48.0×28.8（1m = 30px = 1.0 3D 单位）
 * - 若直接双击 file:// 打开导致浏览器阻止加载 PMX，会自动降级为 3D 立绘立牌并提示运行 `双击启动游戏.bat`
 */
(function () {
  'use strict';

  const WORLD_W = 1440;
  const WORLD_H = 864;
  const PX_PER_UNIT = 30; // 1m = 30px = 1.0 3D unit
  const ARENA_W = WORLD_W / PX_PER_UNIT; // 48
  const ARENA_H = WORLD_H / PX_PER_UNIT; // 28.8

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
    c.width = 1024;
    c.height = 614;
    const ctx = c.getContext('2d');

    // 银月之庭：温润磨砂毛玻璃/雾面月石基底（拉开与亮色掉落物的明度反差）
    const bg = ctx.createRadialGradient(512, 307, 24, 512, 307, 560);
    bg.addColorStop(0, '#6a82ad');
    bg.addColorStop(0.28, '#4a6494');
    bg.addColorStop(0.62, '#2b3f6b');
    bg.addColorStop(1, '#182442');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, c.width, c.height);

    // 细腻月光石砖纹理
    ctx.strokeStyle = 'rgba(219, 234, 254, 0.08)';
    ctx.lineWidth = 1.4;
    const tile = 64;
    for (let x = 0; x <= c.width; x += tile) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, c.height); ctx.stroke();
    }
    for (let y = 0; y <= c.height; y += tile) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(c.width, y); ctx.stroke();
    }
    for (let ix = 0; ix < Math.ceil(c.width / tile); ix++) {
      for (let iy = 0; iy < Math.ceil(c.height / tile); iy++) {
        if ((ix + iy) % 2 === 0) {
          ctx.fillStyle = 'rgba(224, 242, 254, 0.025)';
          ctx.fillRect(ix * tile + 2, iy * tile + 2, tile - 4, tile - 4);
        }
      }
    }

    // 蜿蜒柔和的幽蓝月光浅溪（低透明柔光，不抢掉落物辨识度）
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 420);
    ctx.bezierCurveTo(220, 340, 390, 455, 560, 320);
    ctx.bezierCurveTo(720, 200, 860, 270, c.width, 190);
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.12)';
    ctx.lineWidth = 54;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.06)';
    ctx.lineWidth = 22;
    ctx.stroke();
    ctx.restore();

    // 中心浅水池（压低高光透明度至 0.15 以下，保留柔和月相质感不刺眼）
    const cx = 512, cy = 307;
    ctx.save();
    ctx.translate(cx, cy);
    const pool = ctx.createRadialGradient(0, 0, 12, 0, 0, 210);
    pool.addColorStop(0, 'rgba(186, 230, 253, 0.14)');
    pool.addColorStop(0.55, 'rgba(96, 165, 250, 0.08)');
    pool.addColorStop(0.88, 'rgba(129, 140, 248, 0.04)');
    pool.addColorStop(1, 'rgba(129, 140, 248, 0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.arc(0, 0, 210, 0, Math.PI * 2);
    ctx.fill();

    // 银白月相石庭同心纹路
    [262, 224, 164, 96].forEach((r, idx) => {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.strokeStyle = idx % 2 === 0 ? 'rgba(226, 238, 255, 0.36)' : 'rgba(165, 180, 252, 0.22)';
      ctx.lineWidth = idx === 0 ? 3.8 : 1.8;
      ctx.stroke();
    });

    // 八方银月花纹与月相圆点
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * 96, Math.sin(ang) * 96);
      ctx.lineTo(Math.cos(ang) * 262, Math.sin(ang) * 262);
      ctx.strokeStyle = 'rgba(219, 234, 254, 0.13)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      const mx = Math.cos(ang) * 194;
      const my = Math.sin(ang) * 194;
      ctx.beginPath();
      ctx.arc(mx, my, 9, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(224, 242, 254, 0.26)' : 'rgba(196, 181, 253, 0.22)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // 中心新月浮雕图案
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0.25 * Math.PI, 1.75 * Math.PI);
    ctx.arc(16, 0, 44, 1.65 * Math.PI, 0.35 * Math.PI, true);
    ctx.closePath();
    ctx.fillStyle = 'rgba(224, 242, 254, 0.18)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(240, 249, 255, 0.45)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();

    // 银白霜月边框
    ctx.strokeStyle = 'rgba(219, 234, 254, 0.56)';
    ctx.lineWidth = 9;
    ctx.strokeRect(10, 10, c.width - 20, c.height - 20);
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.32)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(24, 24, c.width - 48, c.height - 48);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.generateMipmaps = true;
    return tex;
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
      this.scene.background = new THREE.Color(0x0c1328);
      this.scene.fog = new THREE.FogExp2(0x0c1328, 0.0092);

      this.camera = new THREE.PerspectiveCamera(36, this.width / this.height, 0.4, 240);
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

      // 主光：右前上方 45° 强月光（略偏暖白，与冷蓝庭院形成鲜明冷暖对比）
      this.dirLight = new THREE.DirectionalLight(0xfff4e6, 2.35);
      this.dirLight.position.set(18, 28, 20);
      this.dirLight.castShadow = true;
      const shadowRes = this.isMobile ? 1024 : 2048;
      this.dirLight.shadow.mapSize.set(shadowRes, shadowRes);
      this.dirLight.shadow.camera.near = 6;
      this.dirLight.shadow.camera.far = 90;
      const d = 30;
      this.dirLight.shadow.camera.left = -d;
      this.dirLight.shadow.camera.right = d;
      this.dirLight.shadow.camera.top = d;
      this.dirLight.shadow.camera.bottom = -d;
      this.dirLight.shadow.bias = -0.0003;
      this.dirLight.shadow.normalBias = 0.02;
      this.scene.add(this.dirLight);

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
      // 银月之庭主石台面（温润磨砂毛玻璃/雾面石材质感，消除刺眼反光）
      const floorTex = createArenaFloorTexture();
      floorTex.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
      const floorGeo = new THREE.BoxGeometry(ARENA_W, 1.6, ARENA_H);
      const sideMat = new THREE.MeshStandardMaterial({
        color: 0x3b486b,
        roughness: 0.62,
        metalness: 0.22
      });
      const topMat = new THREE.MeshStandardMaterial({
        map: floorTex,
        color: 0xc2d1e8,
        roughness: 0.88,
        metalness: 0.04
      });
      const floorMesh = new THREE.Mesh(floorGeo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
      floorMesh.position.y = -0.8;
      floorMesh.receiveShadow = true;
      this.scene.add(floorMesh);

      // 底部厚重银白古石基座
      const subBase = new THREE.Mesh(
        new THREE.BoxGeometry(ARENA_W - 2.4, 3.4, ARENA_H - 2.4),
        new THREE.MeshStandardMaterial({ color: 0x1b2542, roughness: 0.8, metalness: 0.16 })
      );
      subBase.position.y = -3.3;
      this.scene.add(subBase);

      // 银白霜月边框与四角新月灯柱
      const trimMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.28, metalness: 0.72 });
      const cornerOffsets = [
        [-ARENA_W * 0.5 + 0.6, -ARENA_H * 0.5 + 0.6],
        [ARENA_W * 0.5 - 0.6, -ARENA_H * 0.5 + 0.6],
        [-ARENA_W * 0.5 + 0.6, ARENA_H * 0.5 - 0.6],
        [ARENA_W * 0.5 - 0.6, ARENA_H * 0.5 - 0.6]
      ];
      for (const [cx, cz] of cornerOffsets) {
        const pillar = new THREE.Group();
        pillar.position.set(cx, 0, cz);
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 3.4, 12), sideMat);
        body.position.y = 1.7;
        body.castShadow = true;
        body.receiveShadow = true;
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.58, 0.4, 12), trimMat);
        cap.position.y = 3.55;
        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(0.36, 16, 12),
          new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x60a5fa, emissiveIntensity: 1.5, roughness: 0.1 })
        );
        orb.position.y = 4.55;
        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(0.58, 0.055, 8, 28),
          new THREE.MeshBasicMaterial({ color: 0xc4b5fd, transparent: true, opacity: 0.85 })
        );
        halo.position.y = 4.55;
        halo.rotation.x = Math.PI * 0.35;
        pillar.add(body, cap, orb, halo);
        this.scene.add(pillar);
        this.obstacleGroups.push({ type: 'corner_orb', orb, halo });
      }

      // 细银石边栏
      const railGeoH = new THREE.BoxGeometry(ARENA_W, 0.24, 0.28);
      const railGeoV = new THREE.BoxGeometry(0.28, 0.24, ARENA_H);
      [-ARENA_H * 0.5 + 0.14, ARENA_H * 0.5 - 0.14].forEach((z) => {
        const r = new THREE.Mesh(railGeoH, trimMat);
        r.position.set(0, 0.12, z);
        this.scene.add(r);
      });
      [-ARENA_W * 0.5 + 0.14, ARENA_W * 0.5 - 0.14].forEach((x) => {
        const r = new THREE.Mesh(railGeoV, trimMat);
        r.position.set(x, 0.12, 0);
        this.scene.add(r);
      });

      // 银月之庭边缘 3D 荧光冰蓝喇叭花海（危机/干涉时动态染红！）
      this.silverFlowers = [];
      this.flowerStemGeo = new THREE.CylinderGeometry(0.025, 0.045, 1, 5);
      this.flowerCupGeo = new THREE.CylinderGeometry(0.36, 0.06, 0.28, 7, 1, true);
      this.flowerCoreGeo = new THREE.SphereGeometry(0.08, 6, 6);
      this.flowerStemMat = new THREE.MeshStandardMaterial({ color: 0x3b608c, roughness: 0.72 });
      this.flowerCoreMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
      this.flowerBlueColor = new THREE.Color(0x38bdf8);
      this.flowerRedColor = new THREE.Color(0xf43f5e);
      this.flowerPetalMat = new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.05,
        roughness: 0.3,
        side: THREE.DoubleSide
      });
      this.flowerAlertBlend = 0;

      const flowerCoords = [];
      // 镜头核心视野：围绕中心浅水池外环（半径 6.0 ~ 8.8）种植醒目的荧光喇叭花海！
      for (let i = 0; i < 12; i++) {
        const ang = (i * Math.PI * 2) / 12 + 0.12;
        const r = i % 2 === 0 ? 6.4 : 8.4;
        flowerCoords.push([Math.cos(ang) * r, Math.sin(ang) * r * 0.72]);
      }
      // 庭院四周边缘花带
      for (let x = -21; x <= 21; x += 3.5) {
        if (Math.abs(x) < 3) continue;
        flowerCoords.push([x + (Math.random() - 0.5) * 1.1, -13.1 + (Math.random() - 0.5) * 0.6]);
        flowerCoords.push([x + (Math.random() - 0.5) * 1.1, 13.1 + (Math.random() - 0.5) * 0.6]);
      }
      for (let z = -10.5; z <= 10.5; z += 3.5) {
        flowerCoords.push([-22.5 + (Math.random() - 0.5) * 0.7, z + (Math.random() - 0.5) * 1.0]);
        flowerCoords.push([22.5 + (Math.random() - 0.5) * 0.7, z + (Math.random() - 0.5) * 1.0]);
      }
      for (const [fx, fz] of flowerCoords) {
        this.spawnFlowerCluster(fx, fz, 3 + Math.floor(Math.random() * 2));
      }

      // 花海边缘点缀 8 颗暖白色微光月露光珠（还原实景截图）
      const dewOrbGeo = new THREE.SphereGeometry(0.22, 12, 10);
      const dewOrbMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfde68a, emissiveIntensity: 0.9, roughness: 0.2 });
      const dewRingGeo = new THREE.TorusGeometry(0.32, 0.03, 6, 20, Math.PI * 1.35);
      const dewRingMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.72 });
      const dewCoords = [
        [-9.8, -6.2], [10.4, -5.8], [-12.5, 4.8], [11.8, 6.4],
        [-5.2, -11.4], [6.4, -11.8], [-18.2, -1.5], [18.5, 2.2]
      ];
      for (const [dx, dz] of dewCoords) {
        const dg = new THREE.Group();
        dg.position.set(dx, 0.36, dz);
        const orb = new THREE.Mesh(dewOrbGeo, dewOrbMat);
        const r = new THREE.Mesh(dewRingGeo, dewRingMat);
        r.rotation.set(Math.PI * 0.35, 0.4, -0.5);
        dg.add(orb, r);
        this.scene.add(dg);
      }

      // 中心花海柔和月蓝辉光点光源
      this.flowerGlowLight = new THREE.PointLight(0x60a5fa, 0.85, 22, 1.4);
      this.flowerGlowLight.position.set(0, 1.2, 0);
      this.scene.add(this.flowerGlowLight);

      // 北侧实景版「银月之庭」洞窟：虹彩双层新月圣环 + 冰蓝满月光球 + 幽蓝岩壁 + 淡紫发光垂藤
      this.northArchGroup = new THREE.Group();
      this.northArchGroup.position.set(0, 0, -15.4);

      const rockMat = new THREE.MeshStandardMaterial({ color: 0x263156, roughness: 0.88, metalness: 0.08 });
      const pearlRingMat = new THREE.MeshStandardMaterial({
        color: 0xdbeafe, emissive: 0x60a5fa, emissiveIntensity: 0.65, roughness: 0.22, metalness: 0.35
      });
      const innerRingMat = new THREE.MeshStandardMaterial({
        color: 0xe9d5ff, emissive: 0x818cf8, emissiveIntensity: 0.58, roughness: 0.25, metalness: 0.3
      });

      // 1) 一整个闭合的珍珠白虹彩大环 + 倾斜内新月环 + 中央冰蓝满月光球 + 底部托瓣 + 哥伦比娅的小弯月床（猫爬架）
      this.grandMoonRing = new THREE.Mesh(
        new THREE.TorusGeometry(6.2, 0.72, 18, 64),
        pearlRingMat
      );
      this.grandMoonRing.position.set(0, 6.8, -1.6);
      this.grandMoonRing.rotation.z = Math.PI * 0.8;

      this.grandMoonInner = new THREE.Mesh(
        new THREE.TorusGeometry(4.4, 0.38, 16, 56, Math.PI * 1.4),
        innerRingMat
      );
      this.grandMoonInner.position.set(0, 6.8, -1.4);
      this.grandMoonInner.rotation.set(0.25, -0.35, -0.4);

      const moonCore = new THREE.Mesh(
        new THREE.SphereGeometry(2.65, 28, 24),
        new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 1.0, roughness: 0.18 })
      );
      moonCore.position.set(0, 6.8, -1.6);

      const cradle = new THREE.Mesh(
        new THREE.TorusGeometry(3.8, 0.42, 10, 32, Math.PI),
        pearlRingMat
      );
      cradle.position.set(0, 2.5, -1.2);
      cradle.rotation.z = Math.PI;

      // 哥伦比娅的珍珠白小弯月床（红框处常坐/躺的“猫爬架”）
      const moonBed = new THREE.Mesh(
        new THREE.TorusGeometry(1.05, 0.16, 10, 28, Math.PI * 1.08),
        new THREE.MeshStandardMaterial({
          color: 0xf8fafc, emissive: 0xbae6fd, emissiveIntensity: 0.75, roughness: 0.2, metalness: 0.25
        })
      );
      moonBed.position.set(1.6, 2.55, -0.25);
      moonBed.rotation.z = Math.PI * 0.96;
      this.northArchGroup.add(this.grandMoonRing, this.grandMoonInner, moonCore, cradle, moonBed);

      // 2) 左右两侧天然幽蓝暗紫洞窟岩壁斜坡 + 低矮发光新月石雕
      const cliffSpecs = [
        [-17.5, 4.2, 1.2, 7.5, 11.5, 5.2, 0.25, -0.32],
        [-12.2, 1.6, 0.8, 5.0, 4.6, 4.2, -0.15, -0.48],
        [17.5, 4.6, 1.0, 8.2, 12.2, 5.4, -0.22, 0.34],
        [12.4, 1.8, 0.7, 5.2, 4.8, 4.2, 0.18, 0.50]
      ];
      const cliffGeo = new THREE.DodecahedronGeometry(1, 0);
      for (const [cx, cy, cz, sx, sy, sz, ry, rz] of cliffSpecs) {
        const rock = new THREE.Mesh(cliffGeo, rockMat);
        rock.position.set(cx, cy, cz);
        rock.scale.set(sx, sy, sz);
        rock.rotation.set(0.12, ry, rz);
        this.northArchGroup.add(rock);
      }

      const miniCrescentGeo = new THREE.TorusGeometry(1.15, 0.18, 8, 24, Math.PI * 1.45);
      for (const [mx, my, mz, rz] of [[-9.8, 1.6, 0.9, 0.9], [9.6, 1.8, 0.5, -0.8]]) {
        const mc = new THREE.Mesh(miniCrescentGeo, pearlRingMat);
        mc.position.set(mx, my, mz);
        mc.rotation.z = rz;
        this.northArchGroup.add(mc);
      }

      // 3) 后上方 10 缕淡紫蓝色发光垂藤
      const vineMat = new THREE.MeshStandardMaterial({
        color: 0xa5b4fc, emissive: 0x6366f1, emissiveIntensity: 0.45, roughness: 0.6
      });
      const vineGeo = new THREE.CylinderGeometry(0.12, 0.03, 1, 5);
      const vineSpecs = [
        [-19.5, 11.5, 2.2, 6.2], [-16.2, 12.2, 1.6, 5.0], [-13.5, 12.8, 1.2, 4.2],
        [-10.4, 13.0, 0.8, 3.6], [-7.6, 13.2, 0.4, 3.2],
        [7.4, 13.0, 0.5, 3.4], [10.8, 12.8, 0.9, 4.4], [13.8, 12.4, 1.4, 5.2],
        [16.8, 11.8, 1.9, 6.0], [19.8, 11.2, 2.3, 6.8]
      ];
      for (const [vx, vy, vz, vh] of vineSpecs) {
        const vine = new THREE.Mesh(vineGeo, vineMat);
        vine.position.set(vx, vy - vh * 0.5, vz);
        vine.scale.set(1, vh, 1);
        this.northArchGroup.add(vine);
      }
      this.scene.add(this.northArchGroup);

      // 飘浮月灵微光与蓝银星尘
      const starCount = 460;
      const starPos = new Float32Array(starCount * 3);
      for (let i = 0; i < starCount; i++) {
        starPos[i * 3] = (Math.random() - 0.5) * 140;
        starPos[i * 3 + 1] = (Math.random() - 0.5) * 40 - 1;
        starPos[i * 3 + 2] = (Math.random() - 0.5) * 110;
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      const starMat = new THREE.PointsMaterial({ color: 0xbae6fd, size: 0.34, transparent: true, opacity: 0.78 });
      this.starField = new THREE.Points(starGeo, starMat);
      this.scene.add(this.starField);
    }

    spawnFlowerCluster(cx, cz, count = 3) {
      const cluster = new THREE.Group();
      cluster.position.set(cx, 0, cz);
      for (let i = 0; i < count; i++) {
        const ang = (i * Math.PI * 2) / count + Math.random() * 0.6;
        const dist = 0.22 + Math.random() * 0.52;
        const h = 0.38 + Math.random() * 0.36;
        const sx = Math.cos(ang) * dist;
        const sz = Math.sin(ang) * dist;
        const stem = new THREE.Mesh(this.flowerStemGeo, this.flowerStemMat);
        stem.scale.set(1, h, 1);
        stem.position.set(sx, h * 0.5, sz);

        // 柔和敞口荧光冰蓝喇叭花冠 + 亮白花芯
        const cup = new THREE.Mesh(this.flowerCupGeo, this.flowerPetalMat);
        cup.position.set(sx, h + 0.08, sz);
        cup.rotation.set((Math.random() - 0.5) * 0.32, ang, (Math.random() - 0.5) * 0.32);
        const core = new THREE.Mesh(this.flowerCoreGeo, this.flowerCoreMat);
        core.position.set(sx, h + 0.06, sz);
        cluster.add(stem, cup, core);
      }
      this.scene.add(cluster);
      this.silverFlowers.push(cluster);
    }

    syncObstacles(obstacles) {
      if (this.clockworkPillars) return;
      this.clockworkPillars = [];
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0x3b4875, roughness: 0.78, metalness: 0.14 });
      const baseMat = new THREE.MeshStandardMaterial({ color: 0x263156, roughness: 0.86, metalness: 0.1 });
      const ringMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, emissive: 0x60a5fa, emissiveIntensity: 0.72, roughness: 0.22, metalness: 0.45 });
      const coreMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfde68a, emissiveIntensity: 1.15, roughness: 0.15 });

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
        const moonHalo = new THREE.Mesh(
          new THREE.TorusGeometry(r3 * 0.62, 0.045, 8, 28),
          new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.82 })
        );
        moonHalo.rotation.x = -Math.PI * 0.35;
        gearRing.add(moonHalo);

        // 月珠核心
        const crystal = new THREE.Mesh(new THREE.SphereGeometry(r3 * 0.32, 16, 12), coreMat);
        crystal.position.y = 3.35;
        crystal.castShadow = true;

        g.add(base, col, gearRing, crystal);
        this.scene.add(g);
        this.clockworkPillars.push({ group: g, gearRing, crystal, spin: obs.spin || 0.4 });

        // 在石柱脚下种两簇发光蓝花
        this.spawnFlowerCluster(p3.x + r3 + 0.35, p3.z + 0.35, 2);
        this.spawnFlowerCluster(p3.x - r3 - 0.35, p3.z - 0.25, 2);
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
      this.fxGroup = new THREE.Group();
      this.scene.add(this.pickupGroup, this.trapGroup, this.fxGroup);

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

          // 贴地浅色呼吸底圈，任何角度一眼看清掉落物位置
          const ringColor = item.kind === 'cleanse' ? 0x7dd3fc : (item.kind === 'bench' ? 0xfbbf24 : 0xfde68a);
          const groundRingMat = new THREE.MeshBasicMaterial({
            color: ringColor,
            transparent: true,
            opacity: item.kind === 'bench' ? 0.82 : 0.65,
            side: THREE.DoubleSide,
            depthWrite: false,
            blending: THREE.AdditiveBlending
          });
          const groundRing = new THREE.Mesh(
            new THREE.RingGeometry(item.kind === 'bench' ? 0.72 : 0.62, item.kind === 'bench' ? 0.92 : 0.78, 28),
            groundRingMat
          );
          groundRing.rotation.x = -Math.PI * 0.5;
          groundRing.position.y = 0.055;
          holder.add(groundRing);

          const visual = new THREE.Group();
          if (item.kind === 'cleanse') {
            const bell = new THREE.Mesh(
              new THREE.ConeGeometry(0.46, 0.72, 12),
              new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x0284c7, emissiveIntensity: 0.9, metalness: 0.6, roughness: 0.2 })
            );
            const ring = new THREE.Mesh(
              new THREE.TorusGeometry(0.55, 0.06, 8, 24),
              new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
            );
            ring.rotation.x = Math.PI * 0.5;
            ring.position.y = -0.35;
            visual.add(bell, ring);
          } else if (item.kind === 'bench') {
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
          holder.userData = { visual, groundRing, groundRingMat };
          this.pickupGroup.add(holder);
          this.pickupMeshes.set(item._id, holder);
        }
        const p3 = worldTo3D(item.x, item.y);
        const pulse = Math.sin(this.time * 4.2 + item.phase);
        holder.position.set(p3.x, 0, p3.z);
        const { visual, groundRing, groundRingMat } = holder.userData;
        visual.position.y = 1.05 + Math.sin(this.time * 3.5 + item.phase) * 0.22;
        visual.rotation.y = this.time * 2.1 + item.phase;
        const ringScale = 1.0 + pulse * 0.12;
        groundRing.scale.set(ringScale, ringScale, 1);
        groundRingMat.opacity = 0.5 + pulse * 0.22;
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

    renderOverlay2D(state) {
      if (!this.overlayCtx) return;
      const ctx = this.overlayCtx;
      ctx.clearRect(0, 0, this.width, this.height);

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
      if (this.flowerPetalMat) {
        const alertTarget = (state.activeDebuff || (state.columbina && state.columbina.channeling)) ? 1 : 0;
        this.flowerAlertBlend += (alertTarget - this.flowerAlertBlend) * (1 - Math.exp(-5.5 * dt));
        this.flowerPetalMat.color.copy(this.flowerBlueColor).lerp(this.flowerRedColor, this.flowerAlertBlend);
        this.flowerPetalMat.emissive.copy(this.flowerBlueColor).lerp(this.flowerRedColor, this.flowerAlertBlend);
        this.flowerPetalMat.emissiveIntensity = 1.0 + Math.sin(this.time * 2.6) * 0.25 + this.flowerAlertBlend * 0.55;
      }
      if (this.starField) this.starField.rotation.y += dt * 0.014;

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
      this.syncCrystalTraps(state.crystalTraps || []);
      this.syncTransientFX(state);

      // 哈迪斯式 45° 等距俯视角摄像机（基于真实 dt 的指数阻尼 + 冲刺 FOV 拉伸）
      if (mode === 'title') {
        const orbit = Math.sin(this.time * 0.24) * 5.5;
        const camDamp = 1 - Math.exp(-5.0 * dt);
        this.tmpVec3.set(0, 1.35, 0);
        this.tmpVec3B.set(orbit, 12.5 * this.zoom, 19.5 * this.zoom);
        this.camLook.lerp(this.tmpVec3, camDamp);
        this.camera.position.lerp(this.tmpVec3B, camDamp);
      } else {
        const focusX = p3.x * 0.68;
        const focusZ = p3.z * 0.68;
        const camDamp = 1 - Math.exp(-7.5 * dt);
        this.tmpVec3.set(focusX, 0.9, focusZ);
        this.tmpVec3B.set(focusX, 23.0 * this.zoom, focusZ + 22.0 * this.zoom);
        this.camLook.lerp(this.tmpVec3, camDamp);
        this.camera.position.lerp(this.tmpVec3B, camDamp);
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
      if (this.flowerGlowLight) {
        this.flowerGlowLight.color.copy(this.flowerBlueColor).lerp(this.flowerRedColor, this.flowerAlertBlend);
      }

      if (this.effect) {
        this.effect.render(this.scene, this.camera);
      } else {
        this.renderer.render(this.scene, this.camera);
      }
      this.renderOverlay2D(state);
    }
  }

  window.GameRenderer = Hades3DRenderer;
})();
