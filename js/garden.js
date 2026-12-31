// Silvermoon Garden — all coordinates local to the north bank.
(() => {
  'use strict';
  const T = THREE, tau = Math.PI * 2;

  // Oval cross sections follow the spine. End taper makes a solid pointed lip.
  function sweep(points, radius, depth, flutes=0) {
    const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
    const rows = points.length * 9, sides = 24;
    const vertices=[], uv=[], indices=[];
    for (let i=0; i<=rows; i++) {
      const t=i/rows, p=path.getPoint(t), tangent=path.getTangent(t);
      const side=new T.Vector3(-tangent.y,tangent.x,0).normalize();
      const front=new T.Vector3().crossVectors(tangent,side);
      for (let j=0; j<sides; j++) {
        const a=tau*j/sides;
        const w=Math.max(0.003,radius(t))*(1+flutes*Math.cos(5*a+6*t));
        const v=p.clone().addScaledVector(side,w*Math.cos(a)).addScaledVector(front,w*depth*Math.sin(a));
        vertices.push(v.x,v.y,v.z);
        uv.push(t,j/sides);
        if(i) {
          const l=(i-1)*sides+j, r=(i-1)*sides+(j+1)%sides;
          indices.push(l,r,l+sides,r,r+sides,l+sides);
        }
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }

  function nacre(clock, core) {
    return new T.ShaderMaterial({
      clipping:true,
      uniforms:{clock, core:{value:core}},
      vertexShader:`
        #include <clipping_planes_pars_vertex>
        varying vec3 N,V,P;
        void main(){
          vec4 mvPosition=modelViewMatrix*vec4(position,1.);
          #include <clipping_planes_vertex>
          V=-mvPosition.xyz; N=normalMatrix*normal; P=position;
          gl_Position=projectionMatrix*mvPosition;
        }`,
      fragmentShader:`
        #include <clipping_planes_pars_fragment>
        varying vec3 N,V,P;
        uniform float clock;
        uniform bool core;
        float cloud(vec3 p){
          return sin(p.x+sin(p.y*1.6))+0.53*sin(p.y*2.1+sin(p.z*3.1+p.x))+
                 0.24*sin(4.7*p.x+sin(p.y*5.3)+p.z);
        }
        void main(){
          #include <clipping_planes_fragment>
          vec3 n=normalize(N),v=normalize(V);
          float rim=pow(1.-clamp(dot(n,v),0.,1.),2.4);
          float light=clamp(.46+.55*dot(n,normalize(vec3(-.45,.82,.35))),0.,1.);
          float wave=cloud(P*.62+vec3(clock*.06,0.,0.));
          vec3 color=mix(vec3(.045,.14,.43),vec3(.41,.87,1.),light);
          color+=vec3(.26,.04,.15)*smoothstep(-.85,1.5,wave);
          float line=sin(7.*length(P.xy-vec2(0.,8.3))+wave*2.);
          color+=.036*pow(max(0.,line),8.);
          if(core){
            float veil=cloud(P*1.65+vec3(wave*.85,clock*.026,wave));
            float glow=clamp(.04+light*.53+wave*.15+veil*.065,0.,1.);
            color=mix(vec3(.18,.43,.87),vec3(.82,.96,1.),glow);
            color+=vec3(.10,.11,.07)*smoothstep(.82,1.4,veil+wave*.35);
          }
          color=mix(color,vec3(.87,.98,1.),rim*.92);
          gl_FragColor=vec4(color,1.);
        }`
    });
  }

  window.buildSilverGarden = function(group,bridge,rock,haloTexture) {
    const vault=new T.SphereGeometry(105,48,24);
    const stone=new T.MeshBasicMaterial({side:T.BackSide,vertexColors:true});
    const surface=vault.attributes.position, tint=[];
    for (let i=0;i<surface.count;i++) {
      const y=surface.getY(i),x=surface.getX(i);
      const tone=.5+.5*Math.cos(x*.15+y*.12+Math.sin(x*.18));
      tint.push(.002+.004*tone,.005+.009*tone,.025+.046*tone);
    }
    vault.setAttribute('color',new T.Float32BufferAttribute(tint,3));
    mesh(group,vault,stone).scale.set(1,.86,1);
    const clock={value:0}, pearl=nacre(clock,false);
    function mesh(parent,geometry,material,x=0,y=0,z=0) {
      material.userData.outlineParameters={visible:false};
      const item=new T.Mesh(geometry,material);
      item.position.set(x,y,z);
      parent.add(item);
      return item;
    }
    const taper=t=>Math.sin(Math.PI*t)**0.72;
    const shell=[[2,1,2],[-4,1.4,1],[-8,6,0],[-7.5,12,-1],[-3,16,-1.6],
      [3.2,16.3,-1.1],[8,12,-.3],[8.6,6,.7],[6,2.5,1.8],[3.3,1.7,3]];
    mesh(group,sweep(shell,t=>taper(t)*(2.04+1.12*Math.sin(t*tau)),.83,.045),pearl);
    mesh(group,sweep([[4,1,2],[-1,1.5,1],[-4.5,5,.4],[-3,10,0],[2,12,0],[6,10,0],[7,5,1],[4,2,2]],
      t=>.67*taper(t),.84,.07),pearl);
    mesh(group,new T.SphereGeometry(4.25,48,32),nacre(clock,true),.7,6.5,.35);
    const lip=sweep([[-5,3.8,0],[-3.8,1.8,.7],[0,.85,1],[3.9,1.7,.8],[5,4,0]],
      t=>1.08*taper(t),1.28,.04);
    // 反向环绕时只淡出前方的大月牙，保留座床和靠枕。
    const crescent=nacre(clock,false);
    crescent.transparent=true;
    crescent.uniforms.cover={value:1};
    crescent.fragmentShader='uniform float cover;'+crescent.fragmentShader.replace('vec4(color,1.)','vec4(color,cover)');
    mesh(group,lip,crescent,1.2,.22,4.7).rotation.z=.09;
    const bed=mesh(group,lip,pearl,2.2,1.7,5.3);
    bed.scale.set(.34,.52,.56);
    bed.rotation.z=-.28;
    const pillow=mesh(group,new T.SphereGeometry(1,32,16),new T.MeshStandardMaterial({
      color:0x97c5ef,emissive:0x1a386a,roughness:.84
    }),2.21,2.65,6.04);
    pillow.scale.set(1.05,.30,.81);
    const halos=[];
    function haze(x,y,z,w,h,color,opacity) {
      const mat=new T.MeshBasicMaterial({map:haloTexture,color,opacity,transparent:true,
        blending:T.AdditiveBlending,depthWrite:false});
      const m=mesh(group,new T.PlaneGeometry(w,h),mat,x,y,z);
      halos.push({mat,opacity});
      m.renderOrder=1;
      return m;
    }
    haze(0,8,-3,40,37,0x8dcaff,.82);
    haze(0,3,5,56,14,0x478cff,.65);
    haze(-15,2,5.5,28,9,0x70baff,.58);
    haze(16,1.7,5.8,33,11,0x688fff,.52);
    haze(.8,6.8,4.8,14,14,0xb2faff,.32);
    const fog=[];
    for(let i=-3;i<=3;i++) fog.push(haze(i*7,1,7+Math.cos(i*3)*3,22,6,0x85baff,.48));

    // The arch sits beyond the playable north edge.
    const horn=sweep([[-5,-1,0],[-4,1,0],[-3,3,0],[-1,4.4,.1],[.9,4.6,0]],
      t=>2.1*Math.pow(1-t,.66),1.2,.13);
    mesh(bridge,horn,rock);
    mesh(bridge,horn,rock,.9,0,0).scale.set(-.91,.82,.93);
    const carving=sweep([[-1.3,-.84,0],[0,-1.22,0],[1.13,-.36,0],[.98,1,0],[-.4,1.56,0]],
      t=>.43*taper(t),.91);
    mesh(bridge,carving,pearl,0,1.72,.53);
    mesh(bridge,carving,pearl,0,1.41,.76).scale.setScalar(.41);
    mesh(group,carving,pearl,15.8,1.62,.8).rotation.z=-1.13;
    // Instanced hanging leaves, with the silhouette kept above the path.
    const leaf=new T.SphereGeometry(1,6,4);
    const pos=leaf.attributes.position;
    for(let i=0;i<pos.count;i++) {
      const y=pos.getY(i);
      pos.setXYZ(i,pos.getX(i)*(1-y*.64),y,pos.getZ(i)+y*y*.5);
    }
    const leafMat=new T.MeshStandardMaterial({color:0x182d69,emissive:0x101539,roughness:.8});
    leafMat.userData.outlineParameters={visible:false};
    const leaves=new T.InstancedMesh(leaf,leafMat,1100), d=new T.Object3D();
    let count=0;
    for(let i=0;i<36;i++) {
      const x=(i%2?1:-1)*(9.6+(i%18)*.98), z=2+Math.sin(i*7)*4;
      const length=16+Math.floor(15*(.5+.5*Math.cos(i*3.77)));
      for(let j=0;j<length;j++) {
        const size=.31*(1-.55*j/length);
        d.position.set(x+.2*Math.sin(j*.4+i)+.13*(j%2?1:-1),23-j*.49,z+.22*Math.cos(j));
        d.scale.set(size,size*1.95,size*.39);
        d.rotation.set(.26,j*2.4,(j%2?1:-1)*.52);
        d.updateMatrix();
        leaves.setMatrixAt(count++,d.matrix);
      }
    }
    leaves.count=count;
    group.add(leaves);
    return (time,title,reverse=0,party=false)=>{
      pillow.visible=!party;
      crescent.uniforms.cover.value=1-.89*reverse;
      crescent.depthWrite=reverse<.01;
      for(const {mat,opacity} of halos) mat.opacity=opacity*(title ? .54 : 1);
      clock.value=time;
      leaves.position.x=.11*Math.sin(time*.68);
      fog.forEach((m,i)=>{m.position.x=(i-3)*7+1.25*Math.sin(time*.19+i);});
    };
  };
})();
