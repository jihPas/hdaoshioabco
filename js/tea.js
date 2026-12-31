// 标题专用悬浮茶具。尺寸以米计，原点在桌心正下方。
window.createGardenTea = function (THREE) {
  const root = new THREE.Group();
  const table = new THREE.Group();
  const service = new THREE.Group();
  const plates = new THREE.Group();
  const stool = new THREE.Group();
  const pi = Math.PI;
  function material(color, extra = {}) {
    const m = new THREE.MeshStandardMaterial({color, roughness:.74, ...extra});
    m.color.multiplyScalar(.72);
    m.userData.outlineParameters = {visible:false};
    m.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <output_fragment>',`
        float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
        vec3 reflected=reflect(-normalize(vViewPosition),normal);
        float band=pow(max(0.,1.-abs(reflected.y-.28)),9.);
        float gloss=(1.-roughnessFactor)*(1.-roughnessFactor);
        outgoingLight=outgoingLight*vec3(.83,.89,1.)+diffuseColor.rgb*vec3(.018,.043,.09)
          +vec3(.065,.15,.27)*edge*(.48+metalnessFactor)
          +vec3(.42,.63,.89)*band*gloss*(.38+metalnessFactor);
        #include <output_fragment>`);
    };
    return m;
  }
  const gold = material(0xe3ad57,{roughness:.36,metalness:.42,emissive:0x361d08});
  const gem = material(0xffbf33,{emissive:0xc57309});
  const blue = material(0x131835);
  const red = material(0x72051e,{roughness:.91});
  const china = material(0xfff2db,{roughness:.34});
  const cocoa = material(0x321321);
  function mesh(parent, geometry, mat, x,y,z) {
    const obj = new THREE.Mesh(geometry,mat);
    obj.position.set(x,y,z);
    parent.add(obj);
    return obj;
  }
  function disk(parent,mat,y,r,h,x=0,z=0) {
    return mesh(parent,new THREE.CylinderGeometry(r,r,h,r>.4?48:16),mat,x,y,z);
  }
  function ring(parent,y,r,w,x=0,z=0) {
    const obj = mesh(parent,new THREE.TorusGeometry(r,w,6,r>.4?48:20),gold,x,y,z);
    obj.rotation.x = pi/2;
    return obj;
  }
  function jewel(parent,mat,x,y,z,w,h) {
    const j = mesh(parent,new THREE.OctahedronGeometry(1),mat,x,y,z);
    j.scale.set(w,h,w);
    return j;
  }
  function curve(parent,mat,points,r) {
    const path = new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    return mesh(parent,new THREE.TubeGeometry(path,18,r,6),mat,0,0,0);
  }

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.translate(256,256);
  const velvet = ctx.createRadialGradient(0,0,0,0,0,256);
  velvet.addColorStop(0,'#af2338');
  velvet.addColorStop(1,'#6b0b20');
  ctx.fillStyle = velvet;
  ctx.fillRect(-256,-256,512,512);
  ctx.strokeStyle = '#f6cd80';
  ctx.lineWidth = 3;
  for (const r of [238,250]) {
    ctx.beginPath();
    ctx.arc(0,0,r,0,2*pi);
    ctx.stroke();
  }
  ctx.rotate(pi/4);
  for (let i=0;i<4;i++) {
    ctx.stroke(new Path2D('M0 -25 C12 -75 82 -70 0 -210 C-82 -70 -12 -75 0 -25 Z M0 -90 L14 -108 0 -126 -14 -108 Z M-20 -170 L0 -151 20 -170 M0 0 L18 -18 0 -36 -18 -18 Z'));
    ctx.rotate(pi/2);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.encoding = THREE.sRGBEncoding;
  map.anisotropy = 4;
  const cloth = mesh(table,new THREE.CircleGeometry(1.12,48),material(0xffffff,{map}),0,1.665,0);
  cloth.rotation.x = -pi/2;

  function rim(parent,r,y) {
    disk(parent,blue,y,r,.15);
    for(const dy of [-.071,.071]) ring(parent,y+dy,r,.018);
    for(let i=0;i<12;i++) {
      const a = i*pi/6;
      jewel(parent,gold,r*Math.cos(a),y,r*Math.sin(a),.042,.076);
    }
    disk(parent,blue,y-.1,r*.64,.08);
    ring(parent,y-.14,r*.64,.015);
  }
  rim(table,1.26,1.585);
  ring(table,1.666,1.13,.014);
  ring(table,1.15,.29,.032);
  for(const sign of [-1,1]) {
    curve(table,gold,[[0,1.45],[.11,1.28],[0,1.12],[.11,.93],[.22,1.01],[.33,.9],[.28,.75],[.06,.58]].map(([x,y])=>[sign*x,y,0]),.036);
  }
  jewel(table,gem,0,.63,0,.094,.27);
  jewel(table,gold,0,.28,0,.037,.075);
  rim(stool,.62,.86);
  mesh(stool,new THREE.SphereGeometry(.59,28,12),red,0,.93,0).scale.y=.31;
  jewel(stool,gold,0,1.11,0,.052,.016);
  ring(stool,.6,.22,.021);
  jewel(stool,gem,0,.43,0,.082,.22);

  // 茶壶、两只盛茶的杯子和鎏金书封。
  function porcelain(profile,x,z) {
    mesh(service,new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),20),china,x,1.67,z);
  }
  porcelain([[0,0],[.12,0],[.19,.08],[.17,.16],[.11,.26],[.14,.29],[.08,.32],[0,.33]],.57,-.45);
  ring(service,1.96,.14,.012,.57,-.45);
  ring(service,1.69,.14,.009,.57,-.45);
  jewel(service,gold,.57,2.034,-.45,.032,.055);
  curve(service,china,[[.45,1.76,-.45],[.34,1.81,-.45],[.25,1.94,-.45]],.036);
  curve(service,gold,[[.69,1.9,-.45],[.85,1.91,-.45],[.81,1.8,-.45],[.71,1.76,-.45]],.016);
  for(const x of [-.94,.94]) {
    disk(service,china,1.68,.14,.015,x,0);
    porcelain([[.055,.02],[.076,.055],[.09,.125]],x,0);
    ring(service,1.795,.09,.009,x);
    disk(service,cocoa,1.78,.083,.01,x);
    curve(service,gold,[[x,1.78,.08],[x,1.76,.137],[x,1.71,.074]],.008);
  }
  for(const [y,h,m] of [[1.68,.02,cocoa],[1.72,.06,gold],[1.76,.02,cocoa]]) {
    mesh(service,new THREE.BoxGeometry(.39,h,.29),m,.46,y,.48).rotation.y=.32;
  }
  jewel(service,gold,.46,1.773,.48,.105,.012);
  // 「茶会多重奏」：拱形提梁、红珐琅金边托盘、柠檬挞与奶油莓果挞。
  const pastry = material(0xce8939);
  const lemon = material(0xf49b08);
  const mint = material(0x64a929);
  const azure = material(0x14b7ff,{roughness:.18,emissive:0x0462bc});
  function oval(mat,x,y,z,w,h,d,tilt=0) {
    const o=mesh(table,new THREE.SphereGeometry(1,12,8),mat,x,y,z);
    o.scale.set(w,h,d);
    o.rotation.z=tilt;
    return o;
  }
  const rackZ = -.09;
  for(const sign of [-1,1]) {
    curve(table,blue,[[sign*.29,1.72,.17],[sign*.39,2.04,rackZ],[sign*.29,1.72,-.36]],.014);
  }
  const hoop = mesh(table,new THREE.TorusGeometry(.439,.015,6,48,pi*1.48),gold,0,1.987,rackZ);
  hoop.rotation.z = -.24*pi;
  for(const sign of [-1,1]) {
    jewel(table,gold,.49*sign,2.05,rackZ,.067,.039);
    jewel(table,red,.495*sign,2.05,rackZ+.035,.029,.021);
    curve(table,gold,[[0,2.33,.04],[sign*.1,2.46,.04],[sign*.15,2.4,.04],[sign*.1,2.35,.04]],.016);
  }
  for(let i=-2;i<=2;i++) {
    const a=i*.238,x=.455*Math.sin(a),y=1.987+.455*Math.cos(a);
    jewel(table,china,x,y,rackZ,.068,.097).rotation.z=-a;
    jewel(table,red,x,y,rackZ+.045,.024,.043).rotation.z=-a;
  }
  jewel(table,gold,0,2.42,.042,.061,.125);
  jewel(table,azure,0,2.37,.081,.038,.055);
  for(const y of [1.724,2.044]) {
    disk(table,blue,y,.389,.034,0,rackZ);
    disk(table,red,y+.02,.338,.01,0,rackZ);
    disk(table,china,y+.029,.302,.01,0,rackZ);
    for(const r of [.387,.337]) ring(table,y+.02,r,.008,0,rackZ);
    for(let i=0;i<5;i++) {
      const a=i*2*pi/5+(y>2 ? .28 : 0);
      const x=.201*Math.sin(a),z=rackZ+.201*Math.cos(a);
      mesh(table,new THREE.CylinderGeometry(.099,.076,.064,10),pastry,x,y+.067,z);
      oval(china,x,y+.107,z,.093,.038,.093);
      if(i%2) {
        disk(table,lemon,y+.145,.067,.012,x,z);
        for(let k=0;k<6;k++) {
          const b=k*pi/3;
          mesh(table,new THREE.BoxGeometry(.004,.003,.062),china,x+.031*Math.sin(b),y+.152,z+.031*Math.cos(b)).rotation.y=b;
        }
      } else {
        oval(china,x,y+.141,z,.061,.028,.061);
        oval(red,x,y+.174,z,.022,.021,.022);
      }
      oval(mint,x+.034,y+.163,z-.021,.055,.012,.02,.89);
      oval(red,x-.038,y+.15,z+.018,.014,.013,.014);
    }
  }

  // 双人茶会摆两只描金小碟，樱桃蛋糕置于桑多涅一侧。
  for(const x of [-.797,.797]) {
    disk(plates,blue,1.698,.247,.053,x,.14);
    disk(plates,china,1.726,.227,.012,x,.14);
    ring(plates,1.731,.231,.015,x,.14);
  }
  const filling = material(0x164646);
  for(let i=0;i<5;i++) {
    const layer=mesh(plates,new THREE.CylinderGeometry(.185,.185,.041,3),i%2 ? filling : china,.797,1.753+.041*i,.14);
    layer.rotation.y=-.84;
  }
  mesh(plates,new THREE.SphereGeometry(.05,12,8),red,.797,1.985,.14);
  curve(plates,cocoa,[[.797,2.025,.14],[.787,2.065,.14],[.751,2.088,.14]],.006);

  // 将固定装饰按材质合批，第二只圆凳共享几何与材质。
  function batch(group) {
    const parts = new Map();
    for(const obj of group.children) {
      obj.updateMatrix();
      const g = obj.geometry;
      g.applyMatrix4(obj.matrix);
      if(!parts.has(obj.material)) parts.set(obj.material,{positions:[],normals:[],uv:[],indices:[]});
      const b = parts.get(obj.material);
      const offset = b.positions.length/3;
      b.positions.push(...g.attributes.position.array);
      b.normals.push(...g.attributes.normal.array);
      b.uv.push(...g.attributes.uv.array);
      if(g.index) for(const i of g.index.array) b.indices.push(offset+i);
      else for(let i=0;i<g.attributes.position.count;i++) b.indices.push(offset+i);
      g.dispose();
    }
    group.clear();
    for(const [mat,b] of parts) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(b.positions,3));
      g.setAttribute('normal',new THREE.Float32BufferAttribute(b.normals,3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(b.uv,2));
      g.setIndex(b.indices);
      const part = mesh(group,g,mat,0,0,0);
      part.receiveShadow = true;
      part.castShadow = true;
    }
  }
  batch(table);
  batch(stool);
  batch(plates);
  batch(service);
  table.add(plates,service);
  const second = stool.clone();
  root.add(table,stool,second);
  return {root,table,stool,second,plates,service};
};
