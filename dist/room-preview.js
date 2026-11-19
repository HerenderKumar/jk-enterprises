import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { selectRefrigeration } from './installation-price.js';

const stage = document.querySelector('#preview-stage');
const placeholder = document.querySelector('#preview-placeholder');
const details = document.querySelector('#preview-details');
const selector = document.querySelector('#preview-room');
const angle = document.querySelector('#preview-angle');
const spec = document.querySelector('#preview-spec');
const summary = document.querySelector('#preview-summary');
let renderer, camera, controls, scene, model, observer;
let rooms = [], layout, thickness, topView = false;
let bounds, frame = 0;

// Generate the fan grille locally so that each appliance reads as a machine in plan view.
function fanTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#e6eeee';
  ctx.fillRect(0, 0, 160, 160);
  ctx.translate(80, 80);
  ctx.fillStyle = '#24454e';
  ctx.beginPath(); ctx.arc(0, 0, 62, 0, 2 * Math.PI); ctx.fill();
  ctx.strokeStyle = '#9fb9bb';
  ctx.lineWidth = 4;
  for (const radius of [18, 30, 42, 54]) {
    ctx.beginPath(); ctx.arc(0, 0, radius, 0, 2 * Math.PI); ctx.stroke();
  }
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(59, 0); ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
const edgeGeometry = new THREE.EdgesGeometry(boxGeometry);
const edgeMaterial = new THREE.LineBasicMaterial({color: 0x658e94, transparent:true, opacity:.62});
const floorMaterial = new THREE.MeshStandardMaterial({color:0xc5ddda});
const wallMaterial = new THREE.MeshBasicMaterial({color:0x8fbac0,transparent:true,opacity:.18,depthWrite:false});
const dividerMaterial = new THREE.MeshBasicMaterial({color:0x438c91,transparent:true,opacity:.34,depthWrite:false});
const body3 = new THREE.MeshStandardMaterial({color:0x2b7074});
const body5 = new THREE.MeshStandardMaterial({color:0x465e9b});
const topMaterial = new THREE.MeshBasicMaterial({map:fanTexture()});
const machineMats = new Map([body3,body5].map(m => [m,[m,m,topMaterial,m,m,m]]));

function block(x,y,z,width,height,depth,material,outline=false) {
  const mesh = new THREE.Mesh(boxGeometry,material);
  mesh.position.set(x,y,z);
  mesh.scale.set(width,height,depth);
  if (outline) mesh.add(new THREE.LineSegments(edgeGeometry,edgeMaterial));
  model.add(mesh);
}

function roomMarker(number,x,y,z,scale) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#234750'; ctx.fillRect(0,0,128,64);
  ctx.fillStyle = 'white'; ctx.textAlign = 'center'; ctx.textBaseline='middle';
  ctx.font = 'bold 32px sans-serif'; ctx.fillText('R'+number,64,34);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({map:texture,depthTest:false});
  const marker = new THREE.Sprite(material);
  marker.position.set(x,y,z); marker.scale.set(scale*2,scale,1); marker.renderOrder=5;
  model.add(marker);
}

function showMachines(room,start) {
  const machine = selectRefrigeration(room);
  // In unusually large installations a representative unit and the exact count remain legible.
  const displayed = machine.count > 24 ? 1 : machine.count;
  const columns = Math.min(displayed,Math.max(1,Math.ceil(Math.sqrt(displayed*room.breadth/room.length))));
  const rows = Math.ceil(displayed/columns);
  const cellWidth=room.breadth/columns, cellDepth=room.length/rows;
  const width=Math.min(cellWidth*.65,cellDepth*.85,room.height*.85,6);
  const height=width*.48,depth=width*.78;
  for (let i=0;i<displayed;i++) {
    const x=start+(i%columns+.5)*cellWidth;
    const z=(Math.floor(i/columns)+.5)*cellDepth;
    block(x,height/2,z,width,height,depth,machineMats.get(machine.tons===3?body3:body5));
  }
}

function sideWall(x, length, bottom, height, material) {
  if (height>0) block(x,bottom+height/2,length/2,thickness/304.8,height,length,material,true);
}

function buildModel(entries) {
  const gap = layout==='separate' ? Math.max(...entries.map(e=>e.room.breadth))*.22 : 0;
  let start=0,previous=null;
  for (const {room,index} of entries) {
    const {breadth:w,length:l,height:h}=room;
    const panel=thickness/304.8;
    block(start+w/2,-panel/2,l/2,w,panel,l,floorMaterial,true);
    for (const z of [0,l]) block(start+w/2,h/2,z,w,h,panel,wallMaterial,true);
    if (previous && layout==='connected') {
      const commonHeight=Math.min(previous.height,h);
      sideWall(start,Math.max(previous.length,l),0,commonHeight,dividerMaterial);
      const taller = previous.height>h ? previous : room;
      sideWall(start,taller.length,commonHeight,taller.height-commonHeight,dividerMaterial);
    } else sideWall(start,l,0,h,wallMaterial);
    if (layout==='separate' || index===entries.at(-1).index) sideWall(start+w,l,0,h,wallMaterial);
    showMachines(room,start);
    roomMarker(index+1,start+w*.5,h*.18,l,Math.min(w*.15,h*.3,l*.2));
    start+=w+gap; previous=room;
  }
}

function redraw() {
  if (!frame) frame=requestAnimationFrame(()=>{
    frame=0;
    if (rooms.length && renderer) renderer.render(scene,camera);
  });
}

function fit() {
  if (!bounds || !renderer || !rooms.length) return;
  const width=stage.clientWidth,height=stage.clientHeight;
  if (!width || !height) return;
  renderer.setSize(width,height,false);
  const center=bounds.getCenter(new THREE.Vector3());
  const radius=Math.max(bounds.getSize(new THREE.Vector3()).length()/2,1);
  const aspect=width/height;

  camera.near=.001;camera.far=radius*10;camera.zoom=1;
  const direction=topView?new THREE.Vector3(0,1,.0001):new THREE.Vector3(.58,.92,1.45).normalize();
  camera.position.copy(center).addScaledVector(direction,radius*3);
  controls.target.copy(center);
  controls.update();
  camera.updateMatrixWorld();
  let half = 0;
  for (const x of [bounds.min.x,bounds.max.x]) {
    for (const y of [bounds.min.y,bounds.max.y]) {
      for (const z of [bounds.min.z,bounds.max.z]) {
        const corner = new THREE.Vector3(x,y,z).applyMatrix4(camera.matrixWorldInverse);
        half = Math.max(half,Math.abs(corner.x)/aspect,Math.abs(corner.y));
      }
    }
  }
  half *= 1.22;
  camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;
  camera.updateProjectionMatrix();redraw();
}

function init() {
  renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  stage.prepend(renderer.domElement);
  renderer.domElement.setAttribute('role','img');
  renderer.domElement.setAttribute('aria-label','Three-dimensional cutaway of the entered rooms and refrigeration machines');
  scene=new THREE.Scene();camera=new THREE.OrthographicCamera();
  controls=new OrbitControls(camera,renderer.domElement);
  controls.enablePan=false;controls.minZoom=.5;controls.maxZoom=12;controls.maxPolarAngle=Math.PI/2.02;
  controls.addEventListener('change',redraw);
  scene.add(new THREE.HemisphereLight(0xffffff,0xb2c6c6,2));
  const light=new THREE.DirectionalLight(0xfff6e2,2.2);light.position.set(-4,8,5);scene.add(light);
  observer=new ResizeObserver(fit);observer.observe(stage);
}

function clearModel() {
  if (!model) return;
  // Meshes reuse geometry and materials. Each room number owns its own texture.
  model.children.forEach(child=>{
    if (child.isSprite) {child.material.map.dispose();child.material.dispose();}
  });
  scene.remove(model);model=null;
}

function updateView() {
  const entries=rooms.map((room,index)=>({room,index}));
  const selected=selector.value==='all'?entries:[entries[Number(selector.value)]];
  const counts=new Map();
  for (const {room} of selected) {
    const machine=selectRefrigeration(room);
    counts.set(machine.tons,(counts.get(machine.tons)||0)+machine.count);
  }
  const machines=Array.from(counts,([tons,count])=>count+' × '+tons+'-ton '+(count===1?'machine':'machines')).join(' and ');
  const first=selected[0].room;
  const dimensions=selected.length===1 ? first.length+' × '+first.breadth+' × '+first.height+' ft · ' : '';
  const grouped=selected.some(({room})=>selectRefrigeration(room).count>24);
  spec.textContent=dimensions+machines+(grouped?'. Rooms with over 24 machines show one representative unit.':'');
  try {
    if (!renderer) init();
    placeholder.hidden=true;
    clearModel();model=new THREE.Group();scene.add(model);
    buildModel(selected);
    bounds=new THREE.Box3().setFromObject(model);
    fit();
  } catch {
    placeholder.hidden=false;placeholder.textContent='3D graphics are unavailable. Room and machine details appear below.';
    angle.disabled=true;document.querySelector('#preview-fit').disabled=true;
  }
}

selector.addEventListener('change',updateView);
angle.addEventListener('click',()=>{topView=!topView;angle.textContent=topView?'Perspective view':'Top view';fit();});
document.querySelector('#preview-fit').addEventListener('click',fit);

export function showLayout(values,panel,arrangement) {
  rooms=values;thickness=panel;layout=arrangement;
  if (!rooms.length) {
    clearModel();details.hidden=true;placeholder.hidden=false;
    placeholder.textContent='Enter valid room dimensions to see your 3D layout.';
    summary.textContent='';
    if (renderer) renderer.domElement.hidden=true;
    return;
  }
  if (renderer) renderer.domElement.hidden=false;
  const last=selector.value;
  selector.replaceChildren(new Option('All rooms','all'),...rooms.map((room,i)=>new Option('Room '+(i+1),String(i))));
  selector.value=last && Array.from(selector.options).some(o=>o.value===last)?last:'all';
  details.hidden=false;
  summary.textContent=rooms.length+' '+(rooms.length===1?'room':('rooms · '+(layout==='connected'?'Shared walls':'Separate rooms')))+' · '+panel+' mm panels';
  updateView();
}
