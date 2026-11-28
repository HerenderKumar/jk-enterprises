import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
export function createScene(container) {
  const scene=new THREE.Scene();
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.8));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
  container.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-hidden','true');
  const camera=new THREE.PerspectiveCamera(34,1,.1,100);
  camera.position.set(11,10,13);
  const controls=new OrbitControls(camera,renderer.domElement);
  controls.target.set(0,.8,0);controls.enableDamping=true;controls.dampingFactor=.06;controls.enableZoom=false;controls.enablePan=false;
  controls.minPolarAngle=.35;controls.maxPolarAngle=1.35;controls.autoRotateSpeed=.32;
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  let manuallyPaused=false;
  controls.autoRotate=!motion.matches;
  controls.touches.ONE=THREE.TOUCH.ROTATE;
  const world=new THREE.Group();scene.add(world);
  const mat=(color,props={})=>new THREE.MeshStandardMaterial({color,roughness:.75,metalness:.03,...props});
  const white=mat('#e9f2f2'), pale=mat('#c6dadd'), steel=mat('#505d68',{metalness:.52,roughness:.36}), dark=mat('#244b59'), concrete=mat('#858e92',{roughness:.92}), wood=mat('#ae8659'), crate=mat('#70a5a9');
  function box(w,h,d,x,y,z,material,parent=world){const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;}
  function cylinder(r,h,x,y,z,material,parent=world){const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,24),material);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;}
  scene.add(new THREE.HemisphereLight('#f1fcff','#a3b7b9',3));
  const sun=new THREE.DirectionalLight('#fff9e9',4);sun.position.set(-5,12,8);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-10;sun.shadow.camera.right=10;sun.shadow.camera.top=10;sun.shadow.camera.bottom=-10;sun.shadow.normalBias=.025;scene.add(sun);
  const fill=new THREE.DirectionalLight('#b8e9ff',2);fill.position.set(7,5,-6);scene.add(fill);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.ShadowMaterial({opacity:.1}));ground.rotation.x=-Math.PI/2;ground.position.y=-.33;ground.receiveShadow=true;scene.add(ground);
  // Raised architectural plinth with a loading apron.
  box(9,.3,7.7,0,-.12,.4,concrete);box(8.8,.06,7.5,0,.06,.4,pale);
  box(6.4,.25,4.6,-.65,.2,-.7,white);
  const floorMat=mat('#90bfc3');box(6.18,.04,4.38,-.65,.35,-.7,floorMat);
  const beam = mat('#c96f29',{roughness:.42,metalness:.24});
  const wallStart=world.children.length;
  // Back and side insulated panels leave the front open as a cutaway.
  box(6.4,2.6,.13,-.65,1.65,-3,white);box(.13,2.6,4.6,-3.8,1.65,-.7,white);
  box(.13,1.25,4.6,2.5,.98,-.7,pale);
  for(let x=-3.5;x<2.5;x+=.32)box(.018,2.45,.018,x,1.65,-2.918,pale);
  for(let z=-2.75;z<1.6;z+=.32)box(.018,2.45,.018,-3.718,1.65,z,pale);
  box(6.55,.14,.23,-.65,2.98,-3,steel);box(.23,.14,4.7,-3.8,2.98,-.7,steel);
  const wallParts=world.children.slice(wallStart);
  const rackStart=world.children.length;
  // Racking with individual pallet slats and cartons.
  const goods=[],payloads=[];
  for(const x of [-2.8,-.75,1.25]){
    for(const z of [-2.4,-1.25]){
      for(const dx of [-.64,.64])for(const dz of [-.45,.45])box(.055,2.22,.055,x+dx,1.49,z+dz,steel);
      for(const y of [.46,1.45,2.32])box(1.42,.065,1.04,x,y,z,beam);
      for(const y of [.57,1.56]){
        for(let i=0;i<4;i++)box(.27,.06,.89,x-.48+i*.32,y,z,wood);
        for(const dx of [-.3,.3]){
          const payloadStart=world.children.length;
          const g=box(.5,.57,.72,x+dx,y+.33,z,crate);goods.push(g);
          box(.055,.58,.725,x+dx,y+.33,z,pale);
          box(.505,.04,.725,x+dx,y+.46,z,pale);payloads.push(world.children.slice(payloadStart));
        }
      }
    }
  }
  const rackParts=world.children.slice(rackStart);
  // A clear central aisle and low front safety barriers.
  for(let x=-2.9;x<2.2;x+=.8)box(.42,.008,.045,x,.382,.8,white);
  const yellow=mat('#ecaa32');
  for(const x of [-3.5,2.23]){box(.09,.55,.09,x,.62,1.6,yellow);box(.13,.09,.13,x,.92,1.6,dark);}
  // Roof can be lowered for an exterior view.
  const roof=new THREE.Group();world.add(roof);roof.visible=false;
  box(6.65,.19,4.85,-.65,3.13,-.7,white,roof);
  for(let x=-3.6;x<2.6;x+=.35)box(.035,.045,4.8,x,3.25,-.7,pale,roof);
  const solar=mat('#416c7f',{metalness:.3,roughness:.4});
  for(let x=-2.8;x<1.5;x+=1.2){box(.98,.04,1.5,x,3.28,-1,solar,roof);for(let i=0;i<4;i++)box(.008,.01,1.49,x-.35+i*.23,3.31,-1,pale,roof);}
  const coolingStart=world.children.length;const fanBlades=[];
  // Refrigeration units mounted to the back wall.
  for(const x of [-1.8,.2]){
    box(1.35,.65,.4,x,2.43,-2.68,pale);
    for(const dx of [-.35,.35]){const ring=new THREE.Mesh(new THREE.TorusGeometry(.19,.025,8,24),steel);ring.position.set(x+dx,2.43,-2.46);world.add(ring);const disc=new THREE.Mesh(new THREE.CircleGeometry(.16,24),dark);disc.position.copy(ring.position);disc.position.z+=.005;world.add(disc);for(let i=0;i<3;i++){const blade=box(.28,.035,.02,x+dx,2.43,-2.435,pale);blade.rotation.z=i*Math.PI/3;fanBlades.push(blade);}}
  }
  const coolingParts=world.children.slice(coolingStart);
  // A branded refrigerated truck in the loading area.
  const truck=new THREE.Group();truck.position.set(1.1,0,2.8);world.add(truck);
  box(2.75,.18,1.04,0,.39,0,dark,truck);box(1.92,1.08,1.04,-.36,1.02,0,white,truck);
  box(.76,.74,1.02,1.02,.84,0,steel,truck);box(.68,.22,1.02,1.05,.55,0,steel,truck);
  const glass=mat('#9fc9d3',{metalness:.1,roughness:.3});box(.59,.35,1.035,1.03,1.05,0,glass,truck);box(.025,.36,1.05,1.0,1.05,0,steel,truck);
  box(.06,.23,1.08,1.43,.6,0,pale,truck);box(.09,.14,.2,1.43,.72,.34,yellow,truck);box(.09,.14,.2,1.43,.72,-.34,yellow,truck);
  const rubber=mat('#2e4350');for(const x of [-.94,.95])for(const z of [-.55,.55]){const wheel=cylinder(.25,.13,x,.36,z,rubber,truck);wheel.rotation.x=Math.PI/2;const hub=cylinder(.12,.14,x,.36,z,pale,truck);hub.rotation.x=Math.PI/2;}
  const signCanvas=document.createElement('canvas');signCanvas.width=512;signCanvas.height=256;const ctx=signCanvas.getContext('2d');ctx.fillStyle='#e9f2f2';ctx.fillRect(0,0,512,256);ctx.fillStyle='#244b59';ctx.font='bold 64px sans-serif';ctx.textAlign='center';ctx.fillText('J& K',256,112);ctx.font='24px sans-serif';ctx.fillText('E N T E R P R I S E S',256,158);ctx.fillStyle='#6e9898';ctx.font='20px sans-serif';ctx.fillText('FRESHNESS, PRESERVED.',256,206);
  const texture=new THREE.CanvasTexture(signCanvas);texture.colorSpace=THREE.SRGBColorSpace;
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(1.55,.8),new THREE.MeshStandardMaterial({map:texture,roughness:.8}));sign.position.set(-.35,1.04,.527);truck.add(sign);
  // Outdoor pallets and planting soften the industrial model.
  for(const [x,z] of [[-2.9,2.3],[-2.05,2.3]]){for(let i=0;i<4;i++)box(.15,.08,.65,x-.28+i*.19,.18,z,wood);box(.65,.58,.61,x,.51,z,crate);box(.65,.035,.62,x,.66,z,pale);}
  const foliage=mat('#729588');for(const [x,z] of [[3.75,-2.7],[3.75,-1.25],[3.75,.2]]){cylinder(.29,.35,x,.29,z,white);cylinder(.045,.8,x,.66,z,wood);const tree=new THREE.Mesh(new THREE.IcosahedronGeometry(.49,1),foliage);tree.position.set(x,1.15,z);tree.scale.y=1.2;tree.castShadow=true;world.add(tree);}
  for(let x=-3.7;x<4;x+=1)box(.45,.015,.045,x,.105,3.8,white);
  const palettes={chilled:{goods:'#ad845b',floor:'#94a2a8'},frozen:{goods:'#a29e93',floor:'#859aa9'},fresh:{goods:'#79854d',floor:'#a4a99c'}};
  const $=id=>document.getElementById(id);
  const announce=text=>{$('scene-announcement').textContent=text;};
  const rotationButton=$('rotate');
  let airflowOn=false, exploded=0, explodeTarget=0, deliveryTime=null, journeyStage=-1;
  let cameraGoal=null,targetGoal=null,focus='overview',visible=true,last=0,elapsed=0;
  const basePositions=new Map([...wallParts,...rackParts,...coolingParts].map(part=>[part,part.position.clone()]));
  const focusData={
    overview:{title:'A little closer. A lot more to discover.',copy:'Select a marker on the warehouse to explore how storage, cooling, and dispatch fit together.',camera:[11,10,13],target:[0,.8,0]},
    storage:{title:'A place for every pallet.',copy:'Explore the racking layout. Adjust the pallet load below to see how the model changes, or lift the structure apart with Explode view.',camera:[7,7,10],target:[-.8,1.1,-1.4]},
    cooling:{title:'Follow the cool.',copy:'Switch on Airflow to trace cool air through the warehouse. The moving particles illustrate circulation; they are not a simulation of an actual facility.',camera:[4,5,8],target:[-.7,2,-2.2]},
    dispatch:{title:'From arrival to the next mile.',copy:'Play delivery to follow a refrigerated truck into the loading bay, watch a pallet move, and see the shipment head out.',camera:[8,5,10],target:[.7,.8,2.6]}
  };
  function syncRotation(){rotationButton.textContent=controls.autoRotate?'Ⅱ':'▷';rotationButton.setAttribute('aria-label',controls.autoRotate?'Pause automatic rotation':'Resume automatic rotation');rotationButton.setAttribute('aria-pressed',String(!controls.autoRotate));rotationButton.title=controls.autoRotate?'Pause rotation':'Resume rotation';}
  rotationButton.addEventListener('click',()=>{controls.autoRotate=!controls.autoRotate;manuallyPaused=!controls.autoRotate;cameraGoal=null;syncRotation();});
  motion.addEventListener('change',()=>{controls.autoRotate=!motion.matches&&!manuallyPaused;syncRotation();});syncRotation();
  function selectFocus(key){
    focus=key;const info=focusData[key];controls.autoRotate=false;syncRotation();
    cameraGoal=new THREE.Vector3(...info.camera);targetGoal=new THREE.Vector3(...info.target);
    if(motion.matches){camera.position.copy(cameraGoal);controls.target.copy(targetGoal);cameraGoal=null;}
    $('feature-title').textContent=info.title;$('feature-copy').textContent=info.copy;
    document.querySelectorAll('[data-focus]').forEach(button=>{const active=button.dataset.focus===key;button.classList.toggle('selected',active);if(button.classList.contains('hotspot'))button.setAttribute('aria-current',String(active));else button.setAttribute('aria-pressed',String(active));});
    announce(info.title);
  }
  document.querySelectorAll('[data-focus]').forEach(button=>button.addEventListener('click',()=>selectFocus(button.dataset.focus)));
  controls.addEventListener('start',()=>{cameraGoal=null;controls.autoRotate=false;syncRotation();});
  container.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;event.preventDefault();cameraGoal=null;controls.autoRotate=false;syncRotation();const offset=camera.position.clone().sub(controls.target);const spherical=new THREE.Spherical().setFromVector3(offset);spherical.theta+=event.key==='ArrowLeft'?.12:event.key==='ArrowRight'?-.12:0;spherical.phi=THREE.MathUtils.clamp(spherical.phi+(event.key==='ArrowUp'?-.09:event.key==='ArrowDown'?.09:0),.35,1.35);camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(spherical));controls.update();});
  function syncRoof(){const shown=roof.visible;$('roof').setAttribute('aria-pressed',String(shown));$('roof').setAttribute('aria-label',shown?'Hide warehouse roof':'Show warehouse roof');$('roof').title=shown?'Hide roof':'Show roof';}
  $('roof').addEventListener('click',()=>{roof.visible=!roof.visible;syncRoof();});
  $('explode').addEventListener('click',()=>{explodeTarget=explodeTarget?0:1;roof.visible=!!explodeTarget;$('explode').setAttribute('aria-pressed',String(!!explodeTarget));$('explode').querySelector('span').textContent=explodeTarget?'Assemble view':'Explode view';syncRoof();announce(explodeTarget?'Layers lifted. Explore the structure from every angle.':'Warehouse assembled.');});
  const particleCount=130,positions=new Float32Array(particleCount*3),phases=Array.from({length:particleCount},(_,i)=>i/particleCount);
  const particleGeometry=new THREE.BufferGeometry();particleGeometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
  const particleMaterial=new THREE.PointsMaterial({color:'#4cb4c9',size:.065,transparent:true,opacity:.7,depthWrite:false});
  const particles=new THREE.Points(particleGeometry,particleMaterial);particles.visible=false;world.add(particles);
  function setAirflow(value){airflowOn=value;particles.visible=value;$('airflow').setAttribute('aria-pressed',String(value));announce(value?'Airflow shown. Illustrative circulation through the storage space.':'Airflow hidden.');}
  $('airflow').addEventListener('click',()=>setAirflow(!airflowOn));
  const parcel=box(.55,.48,.55,-2,.7,2.3,wood);parcel.visible=false;
  function setProgress(progress){$('journey-progress').textContent=`${Math.round(progress*100)}%`;$('progress-fill').style.width=`${progress*100}%`;const stage=progress<.32?0:progress<.68?1:2;const labels=['Arrival at the loading bay','Pallet handover','Ready for the next mile'];$('journey-stage').textContent=labels[stage];if(stage!==journeyStage){journeyStage=stage;announce(labels[stage]);}}
  function stopDelivery(){deliveryTime=null;truck.position.x=1.1;parcel.visible=false;$('delivery').setAttribute('aria-pressed','false');$('delivery').querySelector('span').textContent='Play delivery';}
  $('delivery').addEventListener('click',()=>{if(deliveryTime!==null){stopDelivery();announce('Delivery animation stopped.');return;}selectFocus('dispatch');deliveryTime=0;journeyStage=-1;$('delivery').setAttribute('aria-pressed','true');$('delivery').querySelector('span').textContent='Stop delivery';setProgress(0);});
  function setLoad(value){payloads.forEach((parts,i)=>parts.forEach(part=>part.visible=i<value));$('pallet-count').value=`${value} / 24 pallets`;}
  $('pallet-load').addEventListener('input',event=>setLoad(Number(event.target.value)));
  function reset(){stopDelivery();explodeTarget=0;roof.visible=false;syncRoof();$('explode').setAttribute('aria-pressed','false');$('explode').querySelector('span').textContent='Explode view';setAirflow(false);$('pallet-load').value='24';setLoad(24);selectFocus('overview');manuallyPaused=false;controls.autoRotate=!motion.matches;syncRotation();$('journey-stage').textContent='Ready for arrival';$('journey-progress').textContent='0%';$('progress-fill').style.width='0%';announce('Experience reset.');}
  $('reset').addEventListener('click',reset);$('reset-explorer').addEventListener('click',reset);
  const hotspotPositions={cooling:new THREE.Vector3(-.8,3.1,-2.5),storage:new THREE.Vector3(-2,2.5,-.6),dispatch:new THREE.Vector3(1.7,1.7,2.9)};
  const hotspotButtons=Array.from(document.querySelectorAll('.hotspot'));
  const raycaster=new THREE.Raycaster();let pointerStart=null;
  const targets=[...rackParts,...coolingParts,...truck.children];
  const coolingSet=new Set(coolingParts),rackSet=new Set(rackParts);
  renderer.domElement.addEventListener('pointerdown',event=>pointerStart={x:event.clientX,y:event.clientY});
  renderer.domElement.addEventListener('pointerup',event=>{if(!pointerStart||Math.hypot(event.clientX-pointerStart.x,event.clientY-pointerStart.y)>5)return;const rect=renderer.domElement.getBoundingClientRect();raycaster.setFromCamera(new THREE.Vector2((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1),camera);const hit=raycaster.intersectObjects(targets,false).find(hit=>hit.object.visible);if(hit)selectFocus(coolingSet.has(hit.object)?'cooling':rackSet.has(hit.object)?'storage':'dispatch');pointerStart=null;});
  const resize=()=>{const {width,height}=container.getBoundingClientRect();if(!width||!height)return;camera.aspect=width/height;camera.fov=width<420?43:34;camera.updateProjectionMatrix();renderer.setSize(width,height);};
  const observer=new ResizeObserver(resize);observer.observe(container);resize();
  const intersection=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;});intersection.observe(container);
  renderer.setAnimationLoop(time=>{
    const delta=Math.min((time-last)/1000,.05);last=time;if(!visible||document.hidden)return;elapsed+=delta;
    const smoothing=motion.matches?1:1-Math.exp(-delta*5);
    if(cameraGoal){camera.position.lerp(cameraGoal,smoothing);controls.target.lerp(targetGoal,smoothing);if(camera.position.distanceTo(cameraGoal)<.02)cameraGoal=null;}
    exploded=THREE.MathUtils.lerp(exploded,explodeTarget,smoothing);roof.position.y=exploded*1.75;
    wallParts.forEach(part=>{const base=basePositions.get(part);part.position.copy(base);if(base.z<-2.8)part.position.z-=exploded*.8;else if(base.x<-3.7)part.position.x-=exploded*.8;else part.position.x+=exploded*.8;});
    rackParts.forEach(part=>{part.position.copy(basePositions.get(part));part.position.y+=exploded*.6;});
    coolingParts.forEach(part=>{part.position.copy(basePositions.get(part));part.position.z-=exploded*.8;});
    if(airflowOn){for(let i=0;i<particleCount;i++){const phase=(phases[i]+(motion.matches?0:elapsed)*.16)%1;positions[i*3]=-3+(i%7)*.8+Math.sin(phase*6.28+i)*.13;positions[i*3+1]=2.55-phase*1.6;positions[i*3+2]=-2.4+phase*4;}particleGeometry.attributes.position.needsUpdate=true;if(!motion.matches)fanBlades.forEach(blade=>blade.rotation.z+=delta*5);}
    if(deliveryTime!==null){deliveryTime+=delta;const p=Math.min(deliveryTime/9,1);setProgress(p);if(p<.32){truck.position.x=THREE.MathUtils.lerp(-7,1.1,p/.32);parcel.visible=false;}else if(p<.68){truck.position.x=1.1;parcel.visible=true;const t=(p-.32)/.36;parcel.position.set(THREE.MathUtils.lerp(-2,.6,t),.7+Math.sin(t*Math.PI)*.8,THREE.MathUtils.lerp(2.3,2.8,t));}else{parcel.visible=false;truck.position.x=THREE.MathUtils.lerp(1.1,8,(p-.68)/.32);}if(p>=1){stopDelivery();$('journey-stage').textContent='Delivery journey complete';announce('Delivery journey complete. Play again to replay.');}}
    controls.update(delta);renderer.render(scene,camera);
    const rect=container.getBoundingClientRect(),host=container.parentElement.getBoundingClientRect();
    hotspotButtons.forEach(button=>{const key=button.dataset.focus;const point=hotspotPositions[key].clone();if(key==='storage')point.y+=exploded*.6;if(key==='cooling'){point.z-=exploded*.8;point.y+=exploded*.3;}if(key==='dispatch')point.x=truck.position.x+.6;point.project(camera);const x=(point.x*.5+.5)*rect.width+rect.left-host.left;const y=(-point.y*.5+.5)*rect.height+rect.top-host.top;button.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%)`;button.style.opacity=point.z<1&&x>15&&x<rect.width-15?'1':'0';button.style.visibility=point.z<1&&x>15&&x<rect.width-15?'visible':'hidden';});
  });
  renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();renderer.setAnimationLoop(null);container.insertAdjacentHTML('beforeend','<p class="scene-loading">The 3D view was interrupted. Reload the page to restore it.</p>');document.querySelectorAll('.lab-actions button,.scene-controls button,.hotspot,.focus-options button,#pallet-load,#reset-explorer').forEach(button=>button.disabled=true);});
  return {setZone(zone){const p=palettes[zone];crate.color.set(p.goods);floorMat.color.set(p.floor);particleMaterial.color.set(zone==='frozen'?'#709ce8':zone==='fresh'?'#84b077':'#4cb4c9');},resize};
}
