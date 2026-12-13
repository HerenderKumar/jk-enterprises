import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

// Homepage hero: a real-time 3D cold room with produce, ice and cold air moving around it.
// Built into dist/cold-burst.js with `npm run build`.
// Names, temperatures and descriptions match the Storage solutions page. Keep them in step.
// ice: how much ice belongs around the product (none in a ripening room).
const PRODUCTS = [
  { id: 'apple', ice: 0.55, pick: 'Apples', name: 'Apple CA storage', temp: '0–2 °C', accent: '#ff6a55', label: '#d9483a', desc: 'Low-oxygen rooms that slow ripening right down, keeping apples crisp and fresh for months after harvest.', cards: [['0–2 °C', 'Cold enough to slow ripening right down.', 'temp'], ['90–95% humidity', 'Moist air, so fruit stays crisp.', 'drop'], ['Low-oxygen control', 'Fresh for months after harvest.', 'shield']] },
  { id: 'pea', ice: 1, pick: 'Peas', name: 'Pea chamber', temp: '−18 to −22 °C', accent: '#8fe05c', label: '#5aa836', desc: 'Year-round storage for frozen green peas and other frozen vegetables, holding colour and sweetness until dispatch.', cards: [['−18 to −22 °C', 'Holds colour and sweetness until dispatch.', 'temp'], ['Pallet racking', 'Year-round stock, stored in order.', 'rack'], ['Temperature alarms', 'You know the moment something changes.', 'shield']] },
  { id: 'banana', ice: 0, pick: 'Bananas', name: 'Banana ripening chamber', temp: '14–18 °C', accent: '#ffcf45', label: '#e0a51c', desc: 'Controlled ethylene dosing and forced airflow through every pallet, so the whole batch ripens to the same colour.', cards: [['14–18 °C', 'Steady warmth for even ripening.', 'temp'], ['Ethylene dosing', 'The whole batch ripens to one colour.', 'shield'], ['90–95% humidity', 'With airflow through every pallet.', 'drop']] },
  { id: 'onion', ice: 0.4, pick: 'Onions', name: 'Onion storage', temp: '0–2 °C', accent: '#e08bd2', label: '#a1437f', desc: 'Cold, dry air with strong circulation that keeps onions firm and holds off sprouting and rot.', cards: [['0–2 °C', 'Cold air that holds off sprouting.', 'temp'], ['65–70% humidity', 'Dry enough to keep rot away.', 'drop'], ['High air circulation', 'Keeps every onion firm.', 'rack']] },
];
const ICON = {
  temp: '<path d="M14 14.8V4a2 2 0 1 0-4 0v10.8a4 4 0 1 0 4 0Z"/>', drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z"/>',
  shield: '<path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.500 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-4"/>', rack: '<path d="M4 4v16M20 4v16M4 9h16M4 16h16M8 9V6h4v3M12 16v-3h4v3"/>',
};
const $ = (s) => document.querySelector(s);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = innerWidth < 820;
let current = 0;

/* ---------- page text ---------- */
const picker = $('#picker');
picker.innerHTML = PRODUCTS.map((p, i) => `<button type="button" data-i="${i}" style="--c:${p.accent}"><i></i>${p.pick}</button>`).join('');
function paintText(i, first) {
  const p = PRODUCTS[i];
  document.documentElement.style.setProperty('--accent', p.accent);
  if (!first) $('#cards').classList.add('fresh'), $('#cards').innerHTML = p.cards.map((c, k) => `<li style="--d:${k * 90}ms"><span><svg viewBox="0 0 24 24">${ICON[c[2]]}</svg></span><div><h3>${c[0]}</h3><p>${c[1]}</p></div></li>`).join('');
  $('#pname').textContent = p.name; $('#ptemp').textContent = p.temp; $('#ptemp').classList.toggle('long', p.temp.length > 9); $('#pdesc').textContent = p.desc;
  picker.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
}
paintText(0, true); // the first product is already in the page
picker.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) choose(+b.dataset.i); });
let choose = (i) => { current = i; paintText(i); };

/* ---------- 3D ---------- */
const canvas = $('#gl'), stage = $('#stage'), story = $('#story');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch { document.documentElement.classList.remove('gl'); }
if (renderer) start();

function start() {
  let ratio = Math.min(devicePixelRatio, small ? 1.5 : 1.75), frames = -60, spent = 0;
  renderer.setPixelRatio(ratio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.transmissionResolutionScale = 0.6;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
  const accent = new THREE.Color(PRODUCTS[0].accent), accentTo = accent.clone();
  const uTime = { value: 0 }, uAccent = { value: accent }, uSpread = { value: 0 }, uFade = { value: 1 }, uCold = { value: 1 };

  // Studio reflections: a dark room with three softboxes.
  const env = new THREE.Scene(); env.background = new THREE.Color('#06090c');
  const soft = (c, k, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
  soft('#dff1ff', 5.5, 3, 12, -9, 2, 5); soft('#bfe2ff', 5, 10, 3, 0, 10, 2); soft('#ffffff', 6, 1.2, 10, 9, 0, 4); soft('#7fb6d8', 2.2, 12, 6, 0, -2, 12);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(env, 0.03).texture;
  scene.environmentIntensity = 0.62;

  // Backdrop glow
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uAccent, uAspect: { value: 1.6 } },
    vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader: 'varying vec2 v;uniform vec3 uAccent;uniform float uAspect;void main(){vec2 p=v*vec2(uAspect,1.);float d=length(p-vec2(0.,-.04));vec3 c=vec3(.0042,.0066,.0092);c+=vec3(.02,.05,.075)*exp(-d*d*2.2);c+=uAccent*.07*exp(-d*d*5.);gl_FragColor=vec4(c,1.);}' }));
  bg.frustumCulled = false; bg.renderOrder = -10; scene.add(bg);

  const key = new THREE.SpotLight('#eaf6ff', 185, 40, 0.5, 0.7); key.position.set(-5, 7, 9); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; key.shadow.camera.near = 4; key.shadow.camera.far = 22; scene.add(key, key.target);
  const rimA = new THREE.PointLight('#58b8ff', 120, 24); rimA.position.set(-6.5, 2, -4); scene.add(rimA);
  const rimB = new THREE.PointLight(accent, 58, 26); rimB.position.set(7.5, 1.2, -3.4); scene.add(rimB);

  /* chamber */
  const steelMap = canvasTex(512, 512, (g) => { g.fillStyle = '#cfd7dc'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${Math.random() > .5 ? '255,255,255' : '70,85,95'},.035)`; g.fillRect(0, Math.random() * 512, 512, 1); } for (let x = 0; x < 512; x += 64) { g.fillStyle = '#6d7a82'; g.fillRect(x, 0, 4, 512); g.fillStyle = '#f4f8fa'; g.fillRect(x + 4, 0, 3, 512); } });
  const steel = new THREE.MeshPhysicalMaterial({ map: steelMap, metalness: 0.62, roughness: 0.34, clearcoat: 0.25, clearcoatRoughness: 0.4 });
  const smooth = new THREE.MeshStandardMaterial({ color: '#c3ccd1', metalness: 0.9, roughness: 0.24 });
  const inner = new THREE.MeshStandardMaterial({ color: '#dfe9ee', metalness: 0.15, roughness: 0.45 });
  const foam = new THREE.MeshStandardMaterial({ color: '#8d989f', roughness: 0.7 }), edgeC = new THREE.Color('#8d989f'), foamC = new THREE.Color('#e6bd5e');
  const dark = new THREE.MeshStandardMaterial({ color: '#151b1f', metalness: 0.5, roughness: 0.45 });
  const W = 2.3, H = 2.9, D = 2.1, T = 0.14;
  const box = (w, h, d, m, r = 0.02) => { const b = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m); b.castShadow = b.receiveShadow = true; return b; };
  const at = (o, x, y, z) => (o.position.set(x, y, z), o);
  // Insulated sandwich panel: steel skin, foam core, inner skin.
  const panel = (w, h) => { const g = new THREE.Group(); g.add(box(w, h, T * 0.72, foam, 0.005), at(box(w + 0.012, h + 0.012, T * 0.15, steel, 0.008), 0, 0, T * 0.42), at(box(w + 0.012, h + 0.012, T * 0.15, inner, 0.008), 0, 0, -T * 0.42)); return g; };
  const room = new THREE.Group(); scene.add(room);
  const parts = [];
  const part = (o, x, y, z, ex, ey, ez) => { o.position.set(x, y, z); parts.push({ o, home: o.position.clone(), away: new THREE.Vector3(ex, ey, ez) }); room.add(o); return o; };

  const left = panel(D, H); left.rotation.y = -Math.PI / 2; part(left, -W / 2, 0, 0, -1.15, 0, 0);
  const right = panel(D, H); right.rotation.y = Math.PI / 2; part(right, W / 2, 0, 0, 1.15, 0, 0);
  const back = panel(W, H); back.rotation.y = Math.PI; part(back, 0, 0, -D / 2, 0, 0, -1.3);
  const roof = panel(W + T, D + T); roof.rotation.x = -Math.PI / 2; part(roof, 0, H / 2 + T / 2, 0, 0, 0.75, 0);
  const base = panel(W + T, D + T); base.rotation.x = Math.PI / 2; part(base, 0, -H / 2 - T / 2, 0, 0, -0.45, 0);

  const fans = [];
  const fan = (r) => { const g = new THREE.Group(); const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.018, 10, 48), smooth); const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 40), dark); disc.position.z = -0.02; const rot = new THREE.Group(); for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(r * 0.42, r * 0.86, 0.012), smooth); b.position.set(Math.sin(i * 1.2566) * r * 0.48, Math.cos(i * 1.2566) * r * 0.48, 0.01); b.rotation.set(0.5, 0, -i * 1.2566); rot.add(b); } const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.17, r * 0.17, 0.05, 20), smooth); hub.rotation.x = Math.PI / 2; for (const k of [0.4, 0.7]) g.add(new THREE.Mesh(new THREE.TorusGeometry(r * k, 0.005, 6, 40), smooth)).children.at(-1).position.z = 0.05; fans.push(rot); g.add(disc, ring, rot, hub); return g; };
  const unit = new THREE.Group(); unit.add(box(1.35, 0.46, 0.95, smooth, 0.04), at(fan(0.17), -0.32, 0, 0.49), at(fan(0.17), 0.32, 0, 0.49)); for (const x of [-0.55, 0.55]) unit.add(at(box(0.1, 0.1, 0.9, dark), x, -0.27, 0)); part(unit, 0, H / 2 + T + 0.32, -0.1, 0, 1.3, 0);
  const evap = new THREE.Group(); evap.add(box(1.6, 0.42, 0.42, smooth, 0.04), at(fan(0.16), -0.42, 0, 0.23), at(fan(0.16), 0.42, 0, 0.23)); part(evap, 0, H / 2 - 0.3, -0.62, 0, 0.42, 0);

  // Crates of produce
  const contents = new THREE.Group(); part(contents, 0, -H / 2 + 0.04, 0.02, 0, 0, 0);
  const crateMat = new THREE.MeshStandardMaterial({ color: '#178248', roughness: 0.5 });
  const slatGeo = []; const CW = 0.92, CH = 0.4, CD = 0.8, crates = [];
  for (const y of [0, 0.56, 1.12]) for (const x of [-0.49, 0.49]) for (const z of [0.46, -0.42]) { if (y > 1 && z < 0) continue; crates.push([x, y, z]); const put = (w, h, d, px, py, pz) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x + px, y + py, z + pz); slatGeo.push(g); }; put(CW, 0.03, CD, 0, 0.02, 0); for (const k of [0.08, 0.2, 0.33]) { put(CW, 0.075, 0.03, 0, k, CD / 2); put(CW, 0.075, 0.03, 0, k, -CD / 2); put(0.03, 0.075, CD, CW / 2, k, 0); put(0.03, 0.075, CD, -CW / 2, k, 0); } for (const a of [-1, 1]) for (const b of [-1, 1]) put(0.05, CH, 0.05, a * CW / 2, CH / 2, b * CD / 2); }
  const crateMesh = new THREE.Mesh(mergeGeometries(slatGeo), crateMat); crateMesh.castShadow = crateMesh.receiveShadow = true; contents.add(crateMesh);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.03, 0.06), new THREE.MeshBasicMaterial({ color: new THREE.Color('#e4f6ff').multiplyScalar(2.6) })); strip.position.set(0, 2.72, 0.72); contents.add(strip);
  const lamp = new THREE.PointLight('#cfeeff', 4.2, 5, 1.5); lamp.position.set(0.15, 2.25, 0.3); contents.add(lamp);

  // Front frame and hinged door
  const front = new THREE.Group(); part(front, 0, 0, D / 2, 0, 0, 1.35);
  const OW = 1.72, OH = 2.5, JW = (W - OW) / 2;
  const jamb = (w, h, x, y) => { const p = panel(w, h); p.position.set(x, y, 0); front.add(p); };
  jamb(JW, H, -(OW + JW) / 2, 0); jamb(JW, H, (OW + JW) / 2, 0); jamb(OW, H - OH - 0.06, 0, H / 2 - (H - OH - 0.06) / 2); front.add(at(box(OW, 0.06, T, smooth), 0, -H / 2 + 0.03, 0));
  const hinge = new THREE.Group(); hinge.position.set(-OW / 2 - 0.02, -H / 2 + 0.06 + OH / 2, T * 0.75); front.add(hinge);
  const door = new THREE.Group(); door.position.set(OW / 2 + 0.02, 0, 0.02); hinge.add(door);
  door.add(box(OW + 0.1, OH + 0.04, 0.09, foam, 0.01), at(box(OW + 0.12, OH + 0.06, 0.035, smooth, 0.015), 0, 0, 0.055), at(box(OW + 0.1, OH + 0.04, 0.025, inner, 0.01), 0, 0, -0.055));
  const signCanvas = document.createElement('canvas'); signCanvas.width = 1024; signCanvas.height = 1480;
  const signTex = new THREE.CanvasTexture(signCanvas); signTex.colorSpace = THREE.SRGBColorSpace; signTex.anisotropy = 8;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(OW + 0.08, OH + 0.02), new THREE.MeshPhysicalMaterial({ map: signTex, metalness: 0.45, roughness: 0.3, clearcoat: 0.35, clearcoatRoughness: 0.25 })); sign.position.z = 0.0745; sign.receiveShadow = true; door.add(sign);
  door.add(at(box(0.07, 0.62, 0.06, dark, 0.03), OW / 2 - 0.12, -0.05, 0.17), at(box(0.05, 0.05, 0.12, dark), OW / 2 - 0.12, 0.18, 0.11), at(box(0.05, 0.05, 0.12, dark), OW / 2 - 0.12, -0.28, 0.11));
  for (const y of [-0.85, 0.85]) hinge.add(at(box(0.22, 0.13, 0.05, smooth, 0.02), 0.06, y, 0.115));
  const mark = new Path2D('M160 4L295.1 82L295.1 238L160 316L24.9 238L24.9 82ZM160 35.18L268.1 97.59L268.1 222.41L160 284.82L51.9 222.41L51.9 97.59Z');
  const mark2 = new Path2D('M124 246.02L124 73.98L151 58.4L151 261.6ZM67.51 213.4L67.51 146L94.5 146L94.5 228.98ZM67.51 213.4L67.51 182.22L151 230.43L151 261.6ZM169 261.6L169 58.4L196 73.98L196 246.02ZM169 153.5L229.29 93.21L252.49 106.6L252.49 109.01L169 192.5ZM169 127.5L252.49 210.99L252.49 213.4L229.29 226.79L169 166.5Z');
  function paintSign(p) {
    const g = signCanvas.getContext('2d'), w = 1024, h = 1480; g.fillStyle = '#c9d1d6'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${Math.random() > .5 ? '255,255,255' : '60,75,85'},.05)`; g.fillRect(0, Math.random() * h, w, 1); }
    g.fillStyle = p.label; g.fillRect(0, 900, w, h - 900);
    g.save(); g.translate(96, 100); g.scale(1.95, 1.95); g.fillStyle = '#10191e'; g.fill(mark, 'evenodd'); g.fill(mark2); g.restore();
    g.fillStyle = '#10191e'; g.textBaseline = 'alphabetic'; fit(g, 'JK Enterprises', 600, 108, 780, 826, 100);
    g.fillStyle = '#fff'; fit(g, p.name, 600, 92, 740, 1030, 100); fit(g, p.temp, 600, 250, 760, 1330, 94); signTex.needsUpdate = true;
  }
  function fit(g, t, weight, size, max, y, x) { do { g.font = `${weight} ${size}px Oswald, "Arial Narrow", sans-serif`; size -= 4; } while (g.measureText(t).width > max && size > 30); g.fillText(t, x, y); }
  // Controller beside the door
  const ledCanvas = document.createElement('canvas'); ledCanvas.width = 256; ledCanvas.height = 128; const ledTex = new THREE.CanvasTexture(ledCanvas); ledTex.colorSpace = THREE.SRGBColorSpace;
  front.add(at(box(0.24, 0.34, 0.07, dark, 0.02), OW / 2 + JW / 2 + 0.005, 0.28, T * 0.75)); const led = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.1), new THREE.MeshBasicMaterial({ map: ledTex, color: new THREE.Color(2.2, 2.2, 2.2) })); led.position.set(OW / 2 + JW / 2 + 0.005, 0.36, T * 0.75 + 0.037); front.add(led);
  function paintLed(p) { const g = ledCanvas.getContext('2d'); g.fillStyle = '#05080a'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#ff4a2e'; g.font = '600 104px Oswald, sans-serif'; g.textAlign = 'center'; g.fillText(p.temp.match(/^−?\d+/)[0] + '°', 128, 104); ledTex.needsUpdate = true; }

  /* produce */
  const tint = (geo, fn) => { const p = geo.attributes.position, c = new Float32Array(p.count * 3), v = new THREE.Vector3(), k = new THREE.Color(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v, k); c.set([k.r, k.g, k.b], i * 3); } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo; };
  const C = (h) => new THREE.Color(h);
  const lathe = (f) => { const pts = []; for (let i = 0; i <= 36; i++) pts.push(f(i / 36 * Math.PI)); return new THREE.LatheGeometry(pts, 40); };
  const stem = (y, l, col) => tint(new THREE.CylinderGeometry(0.013, 0.02, l, 8).translate(0, y, 0), (v, k) => k.set(col));
  const n3 = (v) => Math.sin(v.x * 19 + v.y * 7) * Math.cos(v.z * 17 - v.y * 5);
  const apple = () => { const g = lathe((a) => { const r = 0.3 * Math.sin(a) * (1 + 0.13 * Math.cos(a)); return new THREE.Vector2(Math.max(r, 0.0001), 0.27 * Math.cos(a) - (a < 1.5 ? 0.15 : -0.07) * Math.exp(-((r / 0.1) ** 2))); }); const red = C('#b80f1c'), yel = C('#e8a23a'), dk = C('#7d0714'); tint(g, (v, k) => { const s = Math.sin(Math.atan2(v.z, v.x) * 23 + v.y * 4) * 0.5 + 0.5; k.copy(red).lerp(dk, s * 0.5).lerp(yel, THREE.MathUtils.clamp(0.2 + n3(v) * 0.5 - Math.hypot(v.x, v.z) * 1.3 + Math.max(0, v.y) * 1.6, 0, 0.5)); }); return mergeGeometries([g, stem(0.2, 0.2, '#4b2d16')]); };
  const pea = () => tint(new THREE.SphereGeometry(0.19, 28, 20), (v, k) => k.set('#58b524').lerp(C('#9ee052'), THREE.MathUtils.clamp(0.35 + n3(v) * 0.3 + v.y, 0, 1)));
  const onion = () => { const g = lathe((a) => { const r = 0.28 * Math.pow(Math.sin(a), 0.85); return new THREE.Vector2(Math.max(r, 0.0001), 0.23 * Math.cos(a) + (a < 1.5 ? 0.24 : -0.05) * Math.exp(-((r / 0.075) ** 2))); }); const a = C('#8a1f5c'), b = C('#c9659b'), t = C('#c79a63'); return tint(g, (v, k) => { const s = Math.pow(Math.abs(Math.sin(Math.atan2(v.z, v.x) * 9)), 6); k.copy(a).lerp(b, s * 0.65).lerp(t, THREE.MathUtils.smoothstep(v.y, 0.2, 0.36) + THREE.MathUtils.smoothstep(-v.y, 0.21, 0.27)); }); };
  const banana = () => { const L = 34, R = 12, pos = [], idx = [], rr = 0.46; for (let i = 0; i <= L; i++) { const s = i / L, a = -1.05 + s * 2.1, cx = Math.sin(a) * rr, cy = rr - Math.cos(a) * rr - 0.12; let r = 0.098 * Math.pow(Math.sin(Math.PI * Math.min(0.97, Math.max(0.03, s))), 0.42); if (s > 0.93) r = 0.027; for (let j = 0; j <= R; j++) { const b = j / R * Math.PI * 2, q = r * (1 + 0.05 * Math.cos(b * 5)); pos.push(cx + -Math.sin(a) * Math.cos(b) * q * -1, cy + Math.cos(a) * Math.cos(b) * q, Math.sin(b) * q); if (i < L && j < R) { const o = i * (R + 1) + j; idx.push(o, o + R + 1, o + 1, o + 1, o + R + 1, o + R + 2); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); const y = C('#f4bd16'), gr = C('#b8b52a'), br = C('#4a2f12'); return tint(g, (v, k) => { const e = Math.abs(v.x) / 0.4; k.copy(y).lerp(gr, THREE.MathUtils.smoothstep(e, 0.7, 0.95) * 0.6).lerp(br, THREE.MathUtils.smoothstep(e, 0.96, 1.03) + (n3(v) > 0.93 ? 0.5 : 0)); }); };
  const geos = { apple: apple(), pea: pea(), banana: banana(), onion: onion() };
  const skin = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.46, clearcoat: 0.42, clearcoatRoughness: 0.28, side: THREE.DoubleSide });
  const rnd = mulberry(7), R = (a, b) => a + rnd() * (b - a);
  const N = small ? 34 : 62, swirl = new THREE.Group(); swirl.rotation.z = 0.2; scene.add(swirl);
  const seeds = Array.from({ length: N }, (_, i) => ({ t: (i + R(-0.4, 0.4)) / N, s: i % 2, jr: R(-0.4, 0.55) + (i % 9 === 0 ? 0.9 : 0), jy: R(-0.38, 0.38), ja: R(-0.16, 0.16), k: R(0.62, 1.16), rx: R(0, 6), ry: R(0, 6), sp: R(-1, 1), off: new THREE.Vector3(), vel: new THREE.Vector3() }));
  const sets = PRODUCTS.map((p, i) => { const m = new THREE.InstancedMesh(geos[p.id], skin, N); m.castShadow = true; m.frustumCulled = false; m.visible = i === 0; swirl.add(m); const per = p.id === 'pea' ? 22 : p.id === 'banana' ? 7 : 9; const c = new THREE.InstancedMesh(geos[p.id], skin, crates.length * per); const d = new THREE.Object3D(); let q = 0; for (const [x, y, z] of crates) for (let j = 0; j < per; j++) { d.position.set(x + R(-0.34, 0.34), y + R(0.3, 0.42), z + R(-0.28, 0.3)); d.rotation.set(R(-1, 1), R(0, 6), R(-1, 1)); d.scale.setScalar(p.id === 'pea' ? 0.62 : 0.62); d.updateMatrix(); c.setMatrixAt(q++, d.matrix); } c.visible = i === 0; contents.add(c); return { m, c, w: i === 0 ? 1 : 0 }; });

  /* ice */
  const iceGeo = new THREE.IcosahedronGeometry(0.13, 0); const ICE = small ? 26 : 74;
  const ice = new THREE.InstancedMesh(iceGeo, new THREE.MeshPhysicalMaterial(small ? { color: '#d8f1ff', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.5, flatShading: true } : { color: '#f2fbff', roughness: 0.1, transmission: 0.82, thickness: 0.12, ior: 1.31, flatShading: true, envMapIntensity: 3.2, emissive: '#2c6f92', emissiveIntensity: 0.34, specularIntensity: 1 }), ICE); ice.frustumCulled = false; swirl.add(ice);
  const iceSeeds = Array.from({ length: ICE }, (_, i) => ({ t: rnd(), s: i % 2, jr: R(-0.5, 1.1), jy: R(-0.6, 0.6), ja: R(-0.4, 0.4), sx: R(0.4, 1.2), sy: R(0.5, 1.5), sz: R(0.4, 1.1), rx: R(0, 6), ry: R(0, 6), sp: R(-1, 1) }));

  /* cold air ribbons, frost and fog */
  const HELIX = `uniform float uTime,uSpread;vec3 helix(float u,float s,float jr,float jy){float a=u*8.9+s*3.14159+.5;float r=2.12+.34*sin(u*7.+s*2.)+jr+uSpread*1.5;return vec3(cos(a)*r,-2.9+5.8*u+jy,sin(a)*r);}`;
  const addFx = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
  for (const [s, jr, w, k] of [[0, 0, 0.95, 1], [1, 0.05, 0.85, 1], [0, 0.42, 0.4, 0.7], [1, -0.3, 0.45, 0.7]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 260, 10), new THREE.ShaderMaterial({ ...addFx, uniforms: { uTime, uAccent, uSpread, uFade, s: { value: s }, jr: { value: jr }, w: { value: w }, k: { value: k } },
      vertexShader: HELIX + `uniform float s,jr,w;varying vec2 v;void main(){v=uv;float wob=sin(uv.x*22.-uTime*1.3+s*2.)*.12;vec3 p=helix(uv.x,s,jr+(uv.y-.5)*w*.45+wob,(uv.y-.5)*w+sin(uv.x*15.+uTime*.9)*.1);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec2 v;uniform float uTime,k,uFade;uniform vec3 uAccent;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){vec2 p=vec2(v.x*16.-uTime*.55,v.y*9.);float a=n(p+n(p*.6)*2.)*.6+n(p*vec2(2.,3.1))*.4;a=smoothstep(.38,.92,a);float e=sin(v.y*3.14159);float ends=smoothstep(0.,.14,v.x)*smoothstep(1.,.86,v.x);float line=pow(n(vec2(v.x*7.-uTime*.8,v.y*34.)),5.);vec3 c=mix(vec3(.5,.83,1.),uAccent,.16+.22*n(p*.35));gl_FragColor=vec4(c*(a*.46+line*.9)*e*ends*k*uFade*.56,1.);}` }));
    m.frustumCulled = false; swirl.add(m);
  }
  const PN = small ? 900 : 2600, pa = new Float32Array(PN * 4), pb = new Float32Array(PN * 3); for (let i = 0; i < PN; i++) { pa.set([rnd(), i % 2, (rnd() + rnd() + rnd() - 1.5) * 1.5 + (rnd() < .12 ? rnd() * 2 : 0), (rnd() + rnd() - 1) * 1.1], i * 4); pb.set([Math.pow(rnd(), 9) * 0.42 + 0.085, rnd(), rnd()], i * 3); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PN * 3), 3)); pg.setAttribute('a', new THREE.BufferAttribute(pa, 4)); pg.setAttribute('b', new THREE.BufferAttribute(pb, 3)); const uPx = { value: 1 };
  const frost = new THREE.Points(pg, new THREE.ShaderMaterial({ ...addFx, uniforms: { uTime, uAccent, uSpread, uFade, uPx, uCold }, vertexShader: HELIX + `attribute vec4 a;attribute vec3 b;uniform float uPx;varying float o;varying float q;void main(){float u=fract(a.x+uTime*(.025+b.y*.03));vec3 p=helix(u,a.y,a.z,a.w+sin(uTime*.7+b.z*6.28)*.12);vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=uPx*b.x*1.15/-m.z;o=smoothstep(0.,.1,u)*smoothstep(1.,.9,u)*(.45+.55*sin(uTime*2.+b.z*40.));q=b.z;}`, fragmentShader: `varying float o,q;uniform vec3 uAccent;uniform float uFade,uCold;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.0,d);gl_FragColor=vec4(mix(vec3(.72,.92,1.),uAccent,step(.86,q))*a*a*max(o,0.)*uFade*uCold*1.15,1.);}` })); frost.frustumCulled = false; swirl.add(frost);
  const FN = small ? 26 : 54, fa = new Float32Array(FN * 4); for (let i = 0; i < FN; i++) fa.set([rnd(), rnd() * 2 - 1, rnd(), rnd()], i * 4); const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FN * 3), 3)); fg.setAttribute('a', new THREE.BufferAttribute(fa, 4)); const uOpen = { value: 0.3 };
  const fogM = new THREE.Points(fg, new THREE.ShaderMaterial({ ...addFx, uniforms: { uTime, uPx, uOpen, uFade }, vertexShader: `attribute vec4 a;uniform float uTime,uPx,uOpen;varying float o;varying float r;void main(){float u=fract(a.x+uTime*(.06+a.z*.05));vec3 p=vec3(a.y*(.6+u*1.5)+u*.35,-1.25+a.w*.5*(1.-u)-u*u*1.5,1.15+u*2.1);vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=uPx*(1.6+u*3.4)/-m.z;o=sin(u*3.14159)*uOpen;r=a.z*6.28+u;}`, fragmentShader: `varying float o,r;uniform float uFade;void main(){vec2 p=gl_PointCoord-.5;float d=length(p)*2.;float a=smoothstep(1.,0.,d);gl_FragColor=vec4(vec3(.55,.8,.95)*a*a*o*.05,1.);}` })); fogM.frustumCulled = false; room.add(fogM);

  /* post */
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.addPass(new RenderPass(scene, camera)); const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.24, 0.6, 0.95); composer.addPass(bloom); composer.addPass(new OutputPass());

  function size() { const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); bg.material.uniforms.uAspect.value = w / h; uPx.value = h * renderer.getPixelRatio() * 0.32; }
  addEventListener('resize', size); size();

  choose = (i) => { current = i; paintText(i); accentTo.set(PRODUCTS[i].accent); paintSign(PRODUCTS[i]); paintLed(PRODUCTS[i]); burst = 1; };
  let burst = 0; paintSign(PRODUCTS[current]); paintLed(PRODUCTS[current]);
  document.fonts.load('600 80px Oswald').then(() => { paintSign(PRODUCTS[current]); paintLed(PRODUCTS[current]); }).catch(() => {});

  /* pointer: move to tilt, drag to turn, touch the swirl to push it */
  const ptr = new THREE.Vector2(9, 9), lean = new THREE.Vector2(); let yaw = 0, vyaw = 0, drag = null;
  stage.addEventListener('pointermove', (e) => { const r = stage.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height * 2 - 1)); if (drag !== null) { vyaw = (e.clientX - drag) * 0.0062; yaw += vyaw; drag = e.clientX; } });
  stage.addEventListener('pointerdown', (e) => { if (e.target.closest('a,button')) return; drag = e.clientX; stage.classList.add('dragging'); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) addEventListener(ev, () => { drag = null; stage.classList.remove('dragging'); });
  stage.addEventListener('pointerleave', () => ptr.set(9, 9));

  const anchors = [['#l-panel', () => right, small ? [-0.3, -1.2, 0.1] : [-0.3, -0.55, 0.1]], ['#l-cool', () => unit, [0.5, 0.15, 0.4]], ['#l-door', () => door, [0.5, -0.5, 0.1]], ['#l-evap', () => evap, [0.75, 0, 0.2]]].map(([s, o, p]) => ({ el: $(s), o: o(), p: new THREE.Vector3(...p) }));
  const ss = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp, o3 = new THREE.Object3D(), v = new THREE.Vector3(), pw = new THREE.Vector3(), inv = new THREE.Matrix4(), ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -1.6);
  let cold = PRODUCTS[current].ice, p = 0, last = performance.now(), time = 4, seen = true, shown = false;

  /* Opening the room. Scrolling on the room itself opens the gate, then the complete room.
     Scrolling anywhere else, or on a room that is already fully open, moves the page as usual. */
  const toggle = $('#room-toggle'), hint = $('#room-hint');
  let target = 0, settling; // 0 shut, 0.5 gate open, 1 complete room
  const aim = (to) => {
    target = THREE.MathUtils.clamp(to, 0, 1);
    toggle.textContent = target < 0.5 ? 'Open the gate' : target < 1 ? 'Open the complete room' : 'Close the room';
    hint.textContent = target < 1 ? 'Scroll on it to open.' : 'Scroll up on it to close.';
  };
  // A short scroll still finishes the step it started.
  const settle = (way) => aim((way > 0 ? Math.ceil((target - 0.02) * 2) : Math.floor((target + 0.02) * 2)) / 2);
  const canMove = (way) => (way > 0 ? target < 1 && scrollY < innerHeight * 0.4 : target > 0 && scrollY < 2);
  function onRoom(e) {
    if (e.target.closest?.('a,button,#cards,.dock')) return false;
    const r = stage.getBoundingClientRect(), unit = r.height / (2 * camera.position.z * Math.tan(camera.fov * Math.PI / 360)); // pixels per metre at the room
    const c = new THREE.Vector3().project(camera), x = r.left + (c.x + 1) / 2 * r.width, y = r.top + (1 - c.y) / 2 * r.height;
    return Math.abs(e.clientX - x) < (2.3 + 0.6 * p) * unit && Math.abs(e.clientY - y) < (camera.aspect < 0.8 ? 2 + p : 3) * unit;
  }
  toggle.addEventListener('click', () => aim(target < 0.5 ? 0.5 : target < 1 ? 1 : 0));

  // Wheel and trackpad: whatever a scroll starts on keeps it until the scroll ends.
  let wheelAt = -1e4, fresh = true, scrolling = 'page';
  addEventListener('wheel', (e) => { fresh = e.timeStamp - wheelAt > 180; wheelAt = e.timeStamp; if (fresh) scrolling = 'page'; }, { capture: true, passive: true });
  stage.addEventListener('wheel', (e) => {
    if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    if (fresh && canMove(e.deltaY) && onRoom(e)) scrolling = 'room';
    if (scrolling !== 'room') return;
    e.preventDefault();
    aim(target + e.deltaY * (e.deltaMode ? 30 : 1) / 1200);
    clearTimeout(settling); settling = setTimeout(settle, 180, e.deltaY);
  }, { passive: false });

  // Touch: the same, decided by where the swipe starts. Sideways swipes still turn the room.
  let swipe = null;
  stage.addEventListener('touchstart', (e) => { const t = e.touches[0]; swipe = e.touches.length === 1 && onRoom(t) ? { x: t.clientX, y: t.clientY, way: 0, mode: '' } : null; }, { passive: true });
  stage.addEventListener('touchmove', (e) => {
    if (!swipe) return;
    const t = e.touches[0], dy = swipe.y - t.clientY;
    if (!swipe.mode && (dy || t.clientX !== swipe.x)) swipe.mode = Math.abs(t.clientX - swipe.x) > Math.abs(dy) ? 'turn' : canMove(dy) ? 'room' : 'page';
    if (swipe.mode !== 'room') return;
    e.preventDefault(); swipe.y = t.clientY; if (dy) swipe.way = dy; aim(target + dy / (innerHeight * 0.75));
  }, { passive: false });
  for (const ev of ['touchend', 'touchcancel']) stage.addEventListener(ev, () => { if (swipe?.mode === 'room') settle(swipe.way); swipe = null; });

  // Out of sight, the room shuts, ready for the next visit.
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (!seen) { aim(0); p = 0; } }).observe(story);
  const panels = [...document.querySelectorAll('.burst .act')];

  function place(sd, u) { const a = u * 8.9 + sd.s * Math.PI + 0.5 + sd.ja; const r = 2.12 + 0.34 * Math.sin(u * 7 + sd.s * 2) + sd.jr + uSpread.value * 1.5 + burst * 0.9; return v.set(Math.cos(a) * r, -2.9 + 5.8 * u + sd.jy, Math.sin(a) * r); }
  function frame(now) {
    requestAnimationFrame(frame); if (!seen) { last = now; return; }
    const raw = (now - last) / 1000, dt = Math.min(0.05, raw); last = now;
    // Slower device: lower the drawing resolution until it keeps up.
    if (raw < 0.25 && ++frames > 0) { spent += raw; if (frames === 50) { if (spent / frames > 1 / 38 && ratio > 0.7) { ratio = Math.max(0.7, ratio * 0.8); renderer.setPixelRatio(ratio); size(); } frames = spent = 0; } }
    time += dt * (reduced ? 0.12 : 1); uTime.value = time;
    p += THREE.MathUtils.clamp((target - p) * (1 - Math.exp(-dt * 7)), -dt * 0.7, dt * 0.7);
    const open = ss(p, 0.2, 0.46), boom = ss(p, 0.62, 0.9); burst *= Math.exp(-dt * 2.6); cold += (PRODUCTS[current].ice - cold) * (1 - Math.exp(-dt * 4)); uCold.value = 0.3 + 0.7 * cold;
    accent.lerp(accentTo, 1 - Math.exp(-dt * 5)); rimB.color.copy(accent);
    if (drag === null) { yaw += vyaw; vyaw *= Math.exp(-dt * 4); yaw *= Math.exp(-dt * 0.35); }
    if (Math.abs(target - p) > 0.002) { yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)) * Math.exp(-dt * 5); vyaw = 0; } // opening brings the door back to face the visitor
    lean.x += ((Math.abs(ptr.x) > 1 ? 0 : ptr.x) - lean.x) * dt * 3; lean.y += ((Math.abs(ptr.y) > 1 ? 0 : ptr.y) - lean.y) * dt * 3;
    const sway = Math.sin(time * 0.35) * 0.1;
    room.rotation.y = lerp(lerp(-0.42, 0.28, open), -0.62, boom) + sway + yaw + lean.x * 0.16; room.rotation.x = lerp(0.06, 0.2, boom) - lean.y * 0.06; room.position.y = -0.16 + Math.sin(time * 0.7) * 0.05 - boom * 0.12;
    hinge.rotation.y = -lerp(lerp(0.36 + Math.sin(time * 0.5) * 0.05, 1.95, open), 0.15, boom); uOpen.value = lerp(0.75, 1.5, open) * (1 - boom * 0.8);
    for (const q of parts) q.o.position.copy(q.home).addScaledVector(q.away, boom);
    foam.color.lerpColors(edgeC, foamC, ss(boom, 0.1, 0.5)); for (const f of fans) f.rotation.z -= dt * 9;
    uSpread.value = open * 0.35 + boom * 1.3; uFade.value = 1 - boom * 0.55; swirl.rotation.y = room.rotation.y * 0.35;
    const tall = camera.aspect < 0.8; camera.position.set(0, 0, lerp(lerp(tall ? 17.5 : 11.8, tall ? 14 : 8.8, open), tall ? 25 : 15.2, boom)); camera.position.y = lerp(0, tall ? 0 : -0.1, open); camera.lookAt(0, tall ? lerp(lerp(-0.5, 0.6, open), 0.2, boom) : 0, 0); camera.setViewOffset(stage.clientWidth, stage.clientHeight, tall ? 0 : lerp(lerp(0, -stage.clientWidth * 0.02, open), -stage.clientWidth * 0.11, boom), 0, stage.clientWidth, stage.clientHeight);
    camera.updateMatrixWorld(); swirl.updateMatrixWorld();

    ray.setFromCamera(ptr, camera); const hit = Math.abs(ptr.x) <= 1 && ray.ray.intersectPlane(plane, pw); if (hit) pw.applyMatrix4(inv.copy(swirl.matrixWorld).invert());
    const flow = time * 0.032;
    sets.forEach((st, i) => { st.w += ((i === current ? 1 : 0) - st.w) * (1 - Math.exp(-dt * 6)); st.m.visible = st.w > 0.01; st.c.visible = i === current; if (!st.m.visible) return; seeds.forEach((sd, j) => { const u = (sd.t + flow) % 1; place(sd, u); if (i === current) { if (hit) { const dx = v.x + sd.off.x - pw.x, dy = v.y + sd.off.y - pw.y, dz = (v.z + sd.off.z - pw.z) * 0.6, d2 = dx * dx + dy * dy + dz * dz; if (d2 < 1.7) { const f = (1.7 - d2) * 9 * dt / (Math.sqrt(d2) + 0.15); sd.vel.x += dx * f; sd.vel.y += dy * f; sd.vel.z += dz * f; } } sd.vel.addScaledVector(sd.off, -dt * 7).multiplyScalar(Math.exp(-dt * 2.6)); sd.off.addScaledVector(sd.vel, dt); } o3.position.copy(v).add(sd.off); o3.rotation.set(sd.rx + time * sd.sp * 0.7, sd.ry + time * 0.4, sd.sp + time * sd.sp * 0.3); o3.scale.setScalar(Math.max(0.0001, sd.k * st.w * ss(u, 0, 0.1) * (1 - ss(u, 0.9, 1)) * (1 - boom * 0.45) * (1 - open * (1 - boom) * ss(v.z, -0.6, 0.5)))); o3.updateMatrix(); st.m.setMatrixAt(j, o3.matrix); }); st.m.instanceMatrix.needsUpdate = true; });
    iceSeeds.forEach((sd, j) => { const u = (sd.t + flow * 1.25) % 1; place(sd, u); o3.position.copy(v); o3.rotation.set(sd.rx + time * sd.sp, sd.ry + time * 0.5, 0); const k = Math.max(0.0001, THREE.MathUtils.clamp(cold * ICE - j, 0, 1) * ss(u, 0, 0.1) * (1 - ss(u, 0.9, 1)) * (1 - boom * 0.5) * (1 - open * (1 - boom) * ss(v.z, -0.2, 1))); o3.scale.set(sd.sx * k, sd.sy * k, sd.sz * k); o3.updateMatrix(); ice.setMatrixAt(j, o3.matrix); }); ice.instanceMatrix.needsUpdate = true;

    const show = [1 - ss(p, 0.1, 0.2), ss(p, 0.3, 0.42) * (1 - ss(p, 0.56, 0.64)), ss(p, 0.74, 0.84), ss(p, 0.82, 0.92)]; panels.forEach((el, i) => { el.style.opacity = show[i]; el.style.visibility = show[i] < 0.02 ? 'hidden' : 'visible'; el.style.setProperty('--y', (i === 3 ? 0 : 1 - show[i]) * (p > [0.1, 0.5, 2, 2][i] ? -40 : 40) + 'px'); });
    picker.style.opacity = 1 - boom; picker.style.visibility = boom > 0.95 ? 'hidden' : 'visible';
    if (show[2] > 0.02) for (const a of anchors) { v.copy(a.p); a.o.localToWorld(v).project(camera); a.el.style.transform = `translate(${((v.x + 1) / 2 * stage.clientWidth).toFixed(1)}px,${((1 - v.y) / 2 * stage.clientHeight).toFixed(1)}px)`; }
    composer.render(); if (!shown) { shown = true; canvas.classList.add('ready'); }
  }
  requestAnimationFrame(frame);

  function canvasTex(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
}
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* header */
const onScroll = () => document.body.classList.toggle('scrolled', scrollY > 20); addEventListener('scroll', onScroll, { passive: true }); onScroll();
