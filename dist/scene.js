import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
export function createScene(container) {
  const scene=new THREE.Scene();
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.8));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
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
  const white=mat('#e9f2f2'), pale=mat('#c6dadd'), steel=mat('#487783'), dark=mat('#244b59'), concrete=mat('#bdd0d3'), wood=mat('#a89571'), crate=mat('#70a5a9');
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
  // Back and side insulated panels leave the front open as a cutaway.
  box(6.4,2.6,.13,-.65,1.65,-3,white);box(.13,2.6,4.6,-3.8,1.65,-.7,white);
  box(.13,1.25,4.6,2.5,.98,-.7,pale);
  for(let x=-3.5;x<2.5;x+=.32)box(.018,2.45,.018,x,1.65,-2.918,pale);
  for(let z=-2.75;z<1.6;z+=.32)box(.018,2.45,.018,-3.718,1.65,z,pale);
  box(6.55,.14,.23,-.65,2.98,-3,steel);box(.23,.14,4.7,-3.8,2.98,-.7,steel);
  // Racking with individual pallet slats and cartons.
  const goods=[];
  for(const x of [-2.8,-.75,1.25]){
    for(const z of [-2.4,-1.25]){
      for(const dx of [-.64,.64])for(const dz of [-.45,.45])box(.055,2.22,.055,x+dx,1.49,z+dz,steel);
      for(const y of [.46,1.45,2.32])box(1.42,.065,1.04,x,y,z,steel);
      for(const y of [.57,1.56]){
        for(let i=0;i<4;i++)box(.27,.06,.89,x-.48+i*.32,y,z,wood);
        for(const dx of [-.3,.3]){
          const g=box(.5,.57,.72,x+dx,y+.33,z,crate);goods.push(g);
          box(.055,.58,.725,x+dx,y+.33,z,pale);
          box(.505,.04,.725,x+dx,y+.46,z,pale);
        }
      }
    }
  }
  // A clear central aisle and low front safety barriers.
  for(let x=-2.9;x<2.2;x+=.8)box(.42,.008,.045,x,.382,.8,white);
  const yellow=mat('#d5b56f');
  for(const x of [-3.5,2.23]){box(.09,.55,.09,x,.62,1.6,yellow);box(.13,.09,.13,x,.92,1.6,dark);}
  // Roof can be lowered for an exterior view.
  const roof=new THREE.Group();world.add(roof);roof.visible=false;
  box(6.65,.19,4.85,-.65,3.13,-.7,white,roof);
  for(let x=-3.6;x<2.6;x+=.35)box(.035,.045,4.8,x,3.25,-.7,pale,roof);
  const solar=mat('#416c7f',{metalness:.3,roughness:.4});
  for(let x=-2.8;x<1.5;x+=1.2){box(.98,.04,1.5,x,3.28,-1,solar,roof);for(let i=0;i<4;i++)box(.008,.01,1.49,x-.35+i*.23,3.31,-1,pale,roof);}
  // Refrigeration units mounted to the back wall.
  for(const x of [-1.8,.2]){
    box(1.35,.65,.4,x,2.43,-2.68,pale);
    for(const dx of [-.35,.35]){const ring=new THREE.Mesh(new THREE.TorusGeometry(.19,.025,8,24),steel);ring.position.set(x+dx,2.43,-2.46);world.add(ring);const disc=new THREE.Mesh(new THREE.CircleGeometry(.16,24),dark);disc.position.copy(ring.position);disc.position.z+=.005;world.add(disc);for(let i=0;i<3;i++){const blade=box(.28,.035,.02,x+dx,2.43,-2.435,pale);blade.rotation.z=i*Math.PI/3;}}
  }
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
  const palettes={chilled:{goods:'#70a5a9',floor:'#90bfc3'},frozen:{goods:'#8099bf',floor:'#a3b8d4'},fresh:{goods:'#99ad74',floor:'#acbfa0'}};
  const rotateButton=document.getElementById('rotate');
  function syncRotation(){controls.autoRotate=!motion.matches&&!manuallyPaused;rotateButton.textContent=controls.autoRotate?'Ⅱ':'▷';rotateButton.setAttribute('aria-label',controls.autoRotate?'Pause automatic rotation':'Resume automatic rotation');rotateButton.title=controls.autoRotate?'Pause rotation':'Resume rotation';rotateButton.setAttribute('aria-pressed',String(!controls.autoRotate));}
  rotateButton.addEventListener('click',()=>{manuallyPaused=controls.autoRotate;if(motion.matches&&!controls.autoRotate){controls.autoRotate=true;rotateButton.textContent='Ⅱ';rotateButton.setAttribute('aria-label','Pause automatic rotation');rotateButton.setAttribute('aria-pressed','false');}else syncRotation();});
  motion.addEventListener('change',syncRotation);syncRotation();
  document.getElementById('roof').addEventListener('click',event=>{roof.visible=!roof.visible;event.currentTarget.setAttribute('aria-pressed',String(roof.visible));event.currentTarget.title=roof.visible?'Hide roof':'Show roof';event.currentTarget.setAttribute('aria-label',roof.visible?'Hide warehouse roof':'Show warehouse roof');});
  document.getElementById('reset').addEventListener('click',()=>{camera.position.set(11,10,13);controls.target.set(0,.8,0);roof.visible=false;document.getElementById('roof').setAttribute('aria-pressed','false');document.getElementById('roof').setAttribute('aria-label','Show warehouse roof');manuallyPaused=false;syncRotation();controls.update();});
  const resize=()=>{const {width,height}=container.getBoundingClientRect();if(!width||!height)return;camera.aspect=width/height;camera.fov=width<420?39:34;camera.updateProjectionMatrix();renderer.setSize(width,height);};
  const observer=new ResizeObserver(resize);observer.observe(container);resize();
  let visible=true;const intersection=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;});intersection.observe(container);
  let last=0;renderer.setAnimationLoop(time=>{if(!visible||document.hidden)return;const delta=Math.min((time-last)/1000,.05);last=time;controls.update(delta);renderer.render(scene,camera);});
  renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();renderer.setAnimationLoop(null);container.insertAdjacentHTML('beforeend','<p class="scene-loading">The 3D view was interrupted. Reload the page to restore it.</p>');});
  return {setZone(zone){const p=palettes[zone];crate.color.set(p.goods);floorMat.color.set(p.floor);}};
}
