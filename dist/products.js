import * as THREE from 'three';

export function createProductScenes(){
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  document.querySelectorAll('.service-card').forEach(card=>{
    const container=card.querySelector('.service-art');
    const type=card.dataset.service;
    try{
      const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
      renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.outputColorSpace=THREE.SRGBColorSpace;
      renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
      renderer.domElement.className='product-canvas';renderer.domElement.setAttribute('aria-hidden','true');
      const scene=new THREE.Scene();const camera=new THREE.PerspectiveCamera(31,1,.1,30);camera.position.set(0,1,6.5);camera.lookAt(0,.15,0);
      const group=new THREE.Group();scene.add(group);
      scene.add(new THREE.HemisphereLight('#ffffff','#718796',2.7));
      const key=new THREE.DirectionalLight('#fff8e7',3.5);key.position.set(-3,5,6);scene.add(key);
      const rim=new THREE.DirectionalLight('#a9d8ff',2);rim.position.set(4,3,-3);scene.add(rim);
      const material=(color,options={})=>new THREE.MeshStandardMaterial({color,roughness:.38,...options});
      function mesh(geometry,mat,x=0,y=0,z=0){const m=new THREE.Mesh(geometry,mat);m.position.set(x,y,z);group.add(m);return m;}
      if(type==='fresh'){
        const geo=new THREE.SphereGeometry(.85,64,40);const pos=geo.attributes.position;
        for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);const angle=Math.atan2(z,x);const yn=y/.85;const lobes=1+.055*Math.cos(angle*5)*(Math.abs(yn)*.5+.5);const width=(1+.11*yn)*lobes;pos.setXYZ(i,x*width,y*.92-.13*Math.exp(-(x*x+z*z)*15)*(y>0?1:-1),z*width);}
        geo.computeVertexNormals();mesh(geo,new THREE.MeshPhysicalMaterial({color:'#84a447',roughness:.26,clearcoat:.7,clearcoatRoughness:.3}));
        const stemCurve=new THREE.CatmullRomCurve3([new THREE.Vector3(0,.65,0),new THREE.Vector3(-.04,.95,.03),new THREE.Vector3(.03,1.13,.02)]);
        mesh(new THREE.TubeGeometry(stemCurve,16,.045,8,false),material('#79523a'));
        const leafShape=new THREE.Shape();leafShape.moveTo(0,0);leafShape.bezierCurveTo(.13,.44,.51,.5,.65,.45);leafShape.bezierCurveTo(.56,.12,.23,-.05,0,0);
        const leaf=mesh(new THREE.ExtrudeGeometry(leafShape,{depth:.025,bevelEnabled:true,bevelSize:.025,bevelThickness:.015,bevelSegments:2,steps:1}),material('#346c48'),.02,.93,.04);leaf.rotation.set(.25,-.2,-.25);
        const veinCurve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(.04,.96,.08),new THREE.Vector3(.34,1.08,.15),new THREE.Vector3(.65,1.23,.17));mesh(new THREE.TubeGeometry(veinCurve,12,.008,4,false),material('#8fac6d'));
        group.position.y=-.12;
      }else if(type==='chilled'){
        mesh(new THREE.BoxGeometry(1.12,1.48,.9),material('#eaf5f1'),0,-.15,0);
        const shape=new THREE.Shape();shape.moveTo(-.56,0);shape.lineTo(.56,0);shape.lineTo(.15,.43);shape.lineTo(-.15,.43);shape.closePath();
        mesh(new THREE.ExtrudeGeometry(shape,{depth:.9,bevelEnabled:false}),material('#b4d1d0'),0,.59,-.45);
        mesh(new THREE.BoxGeometry(.32,.18,.94),material('#eaf5f1'),0,1.09,0);
        mesh(new THREE.BoxGeometry(.325,.035,.95),material('#5b8d92'),0,1.15,0);
        const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;const ctx=canvas.getContext('2d');ctx.fillStyle='#598a90';ctx.fillRect(0,0,256,256);ctx.fillStyle='#ecf8f5';ctx.textAlign='center';ctx.font='16px sans-serif';ctx.fillText('KEEP IT',128,40);ctx.font='bold 32px sans-serif';ctx.fillText('CHILLED',128,78);ctx.beginPath();ctx.moveTo(128,106);ctx.bezierCurveTo(105,140,85,160,98,181);ctx.bezierCurveTo(115,208,156,203,162,178);ctx.bezierCurveTo(169,156,147,132,128,106);ctx.fill();ctx.font='12px sans-serif';ctx.fillText('FRESHNESS, PRESERVED.',128,235);
        const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
        mesh(new THREE.PlaneGeometry(.97,.97),new THREE.MeshStandardMaterial({map:texture,roughness:.65}),0,-.16,.456);
        for(const y of [-.7,-.6,-.5])mesh(new THREE.BoxGeometry(.007,.025,.65),material('#7da7a8'),.566,y,0);
        group.rotation.y=-.35;
      }else{
        const ice=new THREE.MeshPhysicalMaterial({color:'#8fbedf',roughness:.12,metalness:.15,transparent:true,opacity:.72,clearcoat:1,clearcoatRoughness:.06,side:THREE.DoubleSide,depthWrite:false});
        const rounded=new THREE.Shape();const r=.12,w=.56;rounded.moveTo(-w+r,-w);rounded.lineTo(w-r,-w);rounded.quadraticCurveTo(w,-w,w,-w+r);rounded.lineTo(w,w-r);rounded.quadraticCurveTo(w,w,w-r,w);rounded.lineTo(-w+r,w);rounded.quadraticCurveTo(-w,w,-w,w-r);rounded.lineTo(-w,-w+r);rounded.quadraticCurveTo(-w,-w,-w+r,-w);
        const geometry=new THREE.ExtrudeGeometry(rounded,{depth:.85,bevelEnabled:true,bevelSize:.07,bevelThickness:.07,bevelSegments:4,steps:1});geometry.center();
        const a=mesh(geometry,ice,-.32,-.34,.15);a.rotation.set(.1,-.25,-.13);
        const b=mesh(geometry,ice,.35,.48,-.05);b.rotation.set(.2,.38,.17);
        for(const cube of [a,b]){const lines=new THREE.LineSegments(new THREE.EdgesGeometry(geometry,35),new THREE.LineBasicMaterial({color:'#ecfbff',transparent:true,opacity:.75}));cube.add(lines);for(let i=0;i<7;i++){const bubble=new THREE.Mesh(new THREE.SphereGeometry(.025+(i%3)*.014,10,8),new THREE.MeshBasicMaterial({color:'#e7f7ff',transparent:true,opacity:.7}));bubble.position.set(Math.sin(i*5)*.32,Math.cos(i*3)*.32,Math.sin(i*2)*.27);cube.add(bubble);}}
        group.rotation.y=.2;
      }
      // Soft contact shadow uses a generated texture, so no remote images are needed.
      const shadowCanvas=document.createElement('canvas');shadowCanvas.width=128;shadowCanvas.height=128;const shadowCtx=shadowCanvas.getContext('2d');const gradient=shadowCtx.createRadialGradient(64,64,3,64,64,62);gradient.addColorStop(0,'rgba(30,60,70,.2)');gradient.addColorStop(1,'rgba(30,60,70,0)');shadowCtx.fillStyle=gradient;shadowCtx.fillRect(0,0,128,128);
      const shadow=new THREE.Mesh(new THREE.PlaneGeometry(3.2,1.3),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=-1.02;scene.add(shadow);
      container.append(renderer.domElement);container.classList.add('has-3d');
      const hint=document.createElement('span');hint.className='product-3d-hint';hint.textContent='3D · MOVE TO EXPLORE';container.append(hint);
      let visible=false,hover=false,pointerX=0,pointerY=0,last=0,elapsed=0;
      const baseY=group.position.y,baseRotation=group.rotation.y;
      const resize=()=>{const rect=container.getBoundingClientRect();renderer.setSize(rect.width,rect.height);camera.aspect=rect.width/rect.height;camera.updateProjectionMatrix();};new ResizeObserver(resize).observe(container);resize();
      new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;}).observe(container);
      card.addEventListener('pointermove',event=>{if(event.pointerType==='touch')return;hover=true;const rect=card.getBoundingClientRect();pointerX=(event.clientX-rect.left)/rect.width-.5;pointerY=(event.clientY-rect.top)/rect.height-.5;});
      card.addEventListener('pointerleave',()=>{hover=false;pointerX=0;pointerY=0;});card.addEventListener('focus',()=>hover=true);card.addEventListener('blur',()=>hover=false);
      renderer.setAnimationLoop(time=>{const delta=Math.min((time-last)/1000,.05);last=time;if(!visible||document.hidden)return;elapsed+=delta;const ambient=motion.matches?0:Math.sin(elapsed*.6)*.12;const targetY=baseRotation+(hover?pointerX*1.7:ambient);const targetX=hover?-pointerY*.5:0;const factor=motion.matches?1:1-Math.exp(-delta*5);group.rotation.y=THREE.MathUtils.lerp(group.rotation.y,targetY,factor);group.rotation.x=THREE.MathUtils.lerp(group.rotation.x,targetX,factor);group.position.y=baseY+(motion.matches?0:Math.sin(elapsed*1.2)*.035);renderer.render(scene,camera);});
      renderer.domElement.addEventListener('webglcontextlost',()=>{renderer.setAnimationLoop(null);container.classList.remove('has-3d');renderer.domElement.hidden=true;hint.remove();});
    }catch(error){console.warn('Product illustration uses fallback:',error);}
  });
}
