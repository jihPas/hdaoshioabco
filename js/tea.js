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
  const book=new THREE.Group();
  service.add(book);
  for(const [y,h,m] of [[1.68,.02,cocoa],[1.72,.06,gold],[1.76,.02,cocoa]]) {
    mesh(book,new THREE.BoxGeometry(.39,h,.29),m,.46,y,.48).rotation.y=.32;
  }
  jewel(book,gold,.46,1.773,.48,.105,.012);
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
  const archY=2.044, radius=.456, keyY=2.228;
  // 提梁绕两侧卡扣后倾，花冠随梁转动。发条悬浮在盘心上方。
  const handle=new THREE.Group();
  handle.position.set(0,archY,rackZ);
  handle.rotation.x=-19*pi/180;
  const band=new THREE.Shape();
  band.absarc(0,0,radius+.012,0,pi,false);
  band.absarc(0,0,radius-.012,pi,0,true);
  band.closePath();
  mesh(handle,new THREE.ExtrudeGeometry(band,{depth:.062,bevelEnabled:false,curveSegments:32}),blue,0,0,-.031);
  for(const face of [-1,1]) {
    mesh(handle,new THREE.TorusGeometry(radius,.014,8,56,pi),gold,0,0,face*.032);
  }
  const petal=new THREE.Shape();
  petal.moveTo(0,0);
  petal.bezierCurveTo(-.115,.006,-.088,.104,0,.179);
  petal.bezierCurveTo(.088,.104,.115,.006,0,0);
  for(let i=-2;i<=2;i++) {
    const a=i*.27, r=radius-.009;
    const x=r*Math.sin(a), y=r*Math.cos(a);
    const size=1-Math.abs(i)*.135;
    const frame=mesh(handle,new THREE.ExtrudeGeometry(petal,{depth:.026,bevelSize:.005,
      bevelThickness:.004,bevelSegments:2}),gold,x,y,-.013);
    frame.scale.set(1,size,1);
    frame.rotation.z=-a;
    for(const face of [-1,1]) {
      const enamel=mesh(handle,new THREE.ShapeGeometry(petal),china,x,y,face*.018);
      enamel.scale.set(.85,size*.9,1);
      enamel.rotation.set(0,face<0 ? pi : 0,-a,'ZYX');
      const dist=r+.071*size;
      const ruby=jewel(handle,red,dist*Math.sin(a),dist*Math.cos(a),face*.02,.026,.046*size);
      ruby.scale.z=.013;
      ruby.rotation.z=-a;
    }
  }
  // 批处理前烘焙提梁的整体倾角。
  for(const part of [...handle.children]) table.attach(part);
  for(const side of [-1,1]) {
    const x=side*radius;
    for(const face of [-1,1]) {
      const footX=side*.304, footZ=rackZ+face*.254;
      curve(table,gold,[[footX,1.69,footZ],[side*.421,1.86,rackZ+face*.156],[x,archY,rackZ]],.017);
      disk(table,gold,1.685,.032,.036,footX,footZ);
      jewel(table,red,side*.524,archY,rackZ+face*.035,.036,.03);
    }
    curve(table,gold,[[side*.52,archY,rackZ],[side*.38,archY,rackZ]],.018);
    jewel(table,gold,side*.524,archY,rackZ,.068,.052);
    mesh(table,new THREE.CylinderGeometry(.037,.037,.093,12),gold,x,archY,rackZ).rotation.x=pi/2;
  }
  // 桑多涅背部发条侧视轮廓，局部坐标以轴头为原点，按茶架比例缩放。
  function keyPart(shape,mat,depth,bevel,side) {
    const g=new THREE.ExtrudeGeometry(shape,{depth,bevelThickness:bevel,bevelSize:bevel,
      bevelSegments:3,curveSegments:12});
    g.translate(0,0,-depth/2);
    const part=mesh(table,g,mat,0,keyY,rackZ);
    part.scale.setScalar(.0011);
    part.rotation.y=side<0 ? pi : 0;
  }
  const wing=new THREE.Shape();
  wing.moveTo(62,50);
  wing.bezierCurveTo(97,64,124,197,64,166);
  wing.quadraticCurveTo(45,157,55,125);
  wing.bezierCurveTo(6,149,29,220,133,222);
  wing.bezierCurveTo(174,135,118,73,62,50);
  const lining=new THREE.Shape();
  lining.moveTo(62,50);
  lining.bezierCurveTo(99,83,105,180,58,159);
  lining.bezierCurveTo(143,240,139,87,62,50);
  const leaf=new THREE.Shape();
  leaf.moveTo(13,0);
  leaf.bezierCurveTo(60,26,6,39,80,70);
  leaf.quadraticCurveTo(135,103,188,149);
  leaf.bezierCurveTo(153,60,66,73,59,40);
  leaf.quadraticCurveTo(57,13,13,0);
  const curl=new THREE.Shape();
  curl.moveTo(40,111);
  curl.quadraticCurveTo(-8,136,17,192);
  curl.lineTo(60,210);
  curl.quadraticCurveTo(9,163,40,111);
  const arch=new THREE.Shape();
  arch.moveTo(0,285);
  arch.quadraticCurveTo(47,246,57,199);
  arch.lineTo(32,196);
  arch.quadraticCurveTo(23,233,0,257);
  arch.lineTo(0,285);
  for(const side of [-1,1]) {
    keyPart(arch,gold,29,2,side);
    keyPart(curl,gold,38,3,side);
    keyPart(wing,gold,47,5,side);
    keyPart(lining,azure,59,1,side);
    keyPart(leaf,gold,56,3,side);
    jewel(table,gold,side*.027,keyY-.029,rackZ,.019,.047).rotation.z=-side*.7;
  }
  jewel(table,gold,0,keyY,rackZ,.022,.025);
  jewel(table,azure,0,keyY+.081,rackZ,.036,.076);
  for(const y of [1.724,2.044]) {
    disk(table,blue,y,.389,.034,0,rackZ);
    disk(table,red,y+.02,.338,.01,0,rackZ);
    disk(table,china,y+.029,.302,.01,0,rackZ);
    for(const r of [.387,.337]) ring(table,y+.02,r,.008,0,rackZ);
    for(let i=0;i<8;i++) {
      const a=i*pi/4,x=.362*Math.sin(a),z=rackZ+.362*Math.cos(a);
      jewel(table,gold,x,y+.023,z,.029,.01).rotation.y=a;
      jewel(table,red,x,y+.031,z,.018,.006).rotation.y=a;
    }
    const count=y>2 ? 4 : 5;
    for(let i=0;i<count;i++) {
      const a=i*2*pi/count+(y>2 ? pi/4 : 0);
      const x=.201*Math.sin(a),z=rackZ+.201*Math.cos(a);
      mesh(table,new THREE.CylinderGeometry(.099,.076,.064,10),pastry,x,y+.067,z);
      oval(china,x,y+.107,z,.093,.038,.093);
      if(i%2) {
        const sliceY=y+.146, sliceZ=z-.025;
        disk(table,lemon,sliceY,.055,.015,x,sliceZ).rotation.x=pi/2;
        for(let k=0;k<6;k++) {
          const b=k*pi/3;
          mesh(table,new THREE.BoxGeometry(.003,.048,.017),china,
            x-.024*Math.sin(b),sliceY+.024*Math.cos(b),sliceZ).rotation.z=b;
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
  service.remove(book);
  batch(service);
  service.add(book);
  table.add(plates,service);
  const second = stool.clone();
  root.add(table,stool,second);
  // 桌缘的霜鳍鲸和双层蛋糕分开合批，便于单独拾取、显隐。
  const whale=new THREE.Group(), cake=new THREE.Group();
  const plush=material(0x69ddd9,{roughness:1});
  const belly=material(0xfff6e1,{roughness:1});
  const finBlue=material(0x639ddc,{roughness:1});
  const thread=material(0x19203a,{roughness:1});
  const ice=material(0x92eaff,{emissive:0x115184});
  function bead(group,mat,x,y,z,w,h,d) {
    const part=mesh(group,new THREE.SphereGeometry(1,16,10),mat,x,y,z);
    part.scale.set(w,h,d);
    return part;
  }
  disk(whale,blue,.025,.23,.05);
  ring(whale,.05,.225,.012);
  // 上圆下扁的布偶轮廓，腹部与头部共用同一圈接缝。
  const profile=[[0,.044],[.131,.044],[.175,.058],[.213,.086],[.236,.126],
    [.245,.165],[.245,.208],[.236,.264],[.217,.318],[.184,.366],
    [.142,.399],[.092,.421],[.045,.431],[0,.434]];
  function panel(points,mat) {
    const shape=new THREE.LatheGeometry(points.map(([r,y])=>new THREE.Vector2(r,y)),48);
    shape.scale(1,1,1.04);
    mesh(whale,shape,mat,0,0,0);
  }
  panel(profile.slice(0,6),belly);
  panel(profile.slice(5),plush);

  // 沿纬圈算出每针的深度，使侧看时眼睛和咬合线也紧贴曲面。
  function stitch(points,width) {
    const path=[];
    for(let i=1;i<points.length;i++) {
      const [ax,ay]=points[i-1], [bx,by]=points[i];
      const steps=Math.ceil(Math.hypot(bx-ax,by-ay)/.012);
      for(let j=i===1 ? 0 : 1;j<=steps;j++) {
        const x=ax+(bx-ax)*j/steps, y=ay+(by-ay)*j/steps;
        const k=profile.findIndex(p=>p[1]>=y);
        const [r0,y0]=profile[k-1], [r1,y1]=profile[k];
        const r=r0+(r1-r0)*(y-y0)/(y1-y0);
        path.push(new THREE.Vector3(x,y,1.04*Math.sqrt(r*r-x*x)));
      }
    }
    const curve=new THREE.CatmullRomCurve3(path);
    mesh(whale,new THREE.TubeGeometry(curve,path.length*2,width,8,false),thread,0,0,0);
    for(const p of [path[0],path[path.length-1]]) bead(whale,thread,p.x,p.y,p.z,width,width,width);
  }
  // 鳍根饱满，向鳍尖收窄并回弯。
  function fin(x,y,z,length,w,d,tilt,bend,sweep) {
    const g=new THREE.SphereGeometry(1,20,16);
    const pos=g.attributes.position;
    for(let i=0;i<pos.count;i++) {
      const t=(pos.getY(i)+1)/2, taper=1.36-.84*t;
      pos.setXYZ(i,pos.getX(i)*w*taper+bend*t*t,t*length,pos.getZ(i)*d*taper-sweep*t*t);
    }
    g.computeVertexNormals();
    mesh(whale,g,finBlue,x,y,z).rotation.z=tilt;
  }
  fin(-.024,.39,-.044,.161,.052,.068,-.19,.076,.082);
  for(const sign of [-1,1]) {
    fin(sign*.137,.35,-.023,.111,.026,.041,-sign*.51,sign*.014,.038);
    fin(sign*.193,.127,.008,.194,.044,.074,-sign*1.19,-sign*.042,.055);
    stitch([[sign*.157,.293],[sign*.111,.252],[sign*.16,.238]],.011);
  }
  const teeth=[[.106,.163],[.132,.193],[.155,.169],[.177,.199],[.193,.184]];
  stitch([...teeth.map(([x,y])=>[-x,y]).reverse(),[0,.147],...teeth],.007);
  // 尾柄从身体后下方收窄，再向上翘起，尾叶向两侧展开。
  const tail=new THREE.SphereGeometry(1,24,20);
  const tailPos=tail.attributes.position;
  for(let i=0;i<tailPos.count;i++) {
    const t=(tailPos.getY(i)+1)/2;
    const r=(1-.67*t);
    tailPos.setXYZ(i,tailPos.getX(i)*.131*r,.159+.149*t*t+tailPos.getZ(i)*.116*r,-.122-.289*t);
  }
  tail.computeVertexNormals();
  mesh(whale,tail,plush,0,0,0);
  for(const sign of [-1,1]) {
    fin(sign*.003,.25,-.356,.176,.051,.04,-sign*.95,-sign*.036,.112);
  }
  batch(whale);
  whale.position.set(-.53,1.67,.72);
  whale.rotation.y=.13;
  table.add(whale);

  disk(cake,china,.02,.317,.04);
  ring(cake,.042,.31,.011);
  for(const [y,r] of [[.14,.265],[.335,.183]]) {
    disk(cake,china,y,r,.19);
    disk(cake,ice,y-.023,r+.002,.033);
    ring(cake,y-.066,r,.007);
    for(let i=0;i<16;i++) {
      const a=i*pi/8;
      bead(cake,china,Math.cos(a)*r,y+.078,Math.sin(a)*r,.036,.032,.036);
    }
  }
  for(const a of [0,2.1,4.2]) {
    const x=.147*Math.sin(a),z=.147*Math.cos(a);
    for(let j=0;j<5;j++) {
      const b=j*pi*.4;
      bead(cake,ice,x+.042*Math.sin(b),.45,z+.042*Math.cos(b),.026,.02,.049).rotation.y=b;
    }
    bead(cake,gem,x,.468,z,.024,.024,.024);
  }
  // 中央奶油托住插牌，让底边高过前排花心。
  bead(cake,china,0,.431,0,.096,.071,.072);
  batch(cake);
  const portraits=new Map();
  const topper=mesh(cake,new THREE.PlaneGeometry(.24,.24),new THREE.MeshBasicMaterial({
    transparent:true,alphaTest:.08,side:THREE.DoubleSide
  }),0,.615,0);
  topper.material.userData.outlineParameters={visible:false};
  function showBirthday(day) {
    cake.visible=!!day;
    book.visible=!day;
    if (!day) return;
    if (!portraits.has(day)) {
      const name=day===13 ? 'sandrone' : 'columbina';
      const map=new THREE.TextureLoader().load('assets/bday_'+name+'.png?v=6.0');
      map.encoding=THREE.sRGBEncoding;
      portraits.set(day,map);
    }
    topper.material.map=portraits.get(day);
  }
  cake.position.set(.44,1.67,.675);
  table.add(cake);
  return {root,table,stool,second,plates,service,book,whale,cake,showBirthday};
};
