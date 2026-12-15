// 램프 조립 모션그래픽 (1:1, 글자 없음, 자동 반복 재생). 타임라인 T: 0 ~ TOTAL.
// 단위: mm. 브레드보드 윗면이 y=0, 1번 줄이 -Z(화면 안쪽), 30번 줄이 +Z(USB 쪽).
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/RoundedBoxGeometry.js';
import {RoomEnvironment} from 'three/addons/RoomEnvironment.js';

const qs = new URLSearchParams(location.search);
const STILL = qs.has('t');
const ALPHA = qs.get('alpha') === '1';
const TOTAL = 14;


// ---------- helpers ----------
const P = 2.54;
const X = k => (k - 5.5) * P;          // 열 인덱스 → x
const Z = r => (r - 15.5) * P;         // 줄 번호 → z
const COL = {a:0,b:1,c:2,d:3,e:4,f:7,g:8,h:9,i:10,j:11, Lm:-3, Lp:-2, Rm:13, Rp:14};
const V = (x,y,z) => new THREE.Vector3(x,y,z);
const hole = (k,r) => V(X(k),0,Z(r));
const clamp = (v,a=0,b=1) => Math.min(b,Math.max(a,v));
const lerp = (a,b,t) => a+(b-a)*t;
const smooth = t => t*t*(3-2*t);
const easeOut = t => 1-Math.pow(1-t,3);
const easeInOut = t => t<.5 ? 4*t*t*t : 1-Math.pow(-2*t+2,3)/2;
const prog = (T,a,b) => clamp((T-a)/(b-a));

// ---------- renderer / scene ----------
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:ALPHA, preserveDrawingBuffer:STILL});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const BG_LIGHT = new THREE.Color(qs.get('bg') ? '#'+qs.get('bg').replace(/[^0-9a-f]/gi,'').slice(0,6) : '#f5f5f7'), BG_DARK = new THREE.Color(0x060607);
scene.background = ALPHA ? null : BG_LIGHT.clone();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(30, 1, 1, 4000);

const key = new THREE.DirectionalLight(0xffffff, 2.0);
key.position.set(70, 170, 110);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, {left:-140, right:140, top:140, bottom:-140, near:20, far:500});
key.shadow.bias = -0.0004; key.shadow.normalBias = 0.25;
scene.add(key, key.target);
const hemi = new THREE.HemisphereLight(0xffffff, 0xe4e4e4, 0.5);
scene.add(hemi);

const TABLE_Y = -8.5;
const shadowMat = new THREE.ShadowMaterial({opacity:0.13});
const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000,3000).rotateX(-Math.PI/2), shadowMat);
ground.position.y = TABLE_Y; ground.receiveShadow = true;
scene.add(ground);

const maxAniso = renderer.capabilities.getMaxAnisotropy();
function canvasTex(w, d, cx, cz, ppm, draw){
  const c = document.createElement('canvas');
  c.width = Math.round(w*ppm); c.height = Math.round(d*ppm);
  const g = c.getContext('2d');
  g.scale(ppm, ppm); g.translate(w/2 - cx, d/2 - cz);
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
  return t;
}
function topPlane(w, d, cx, y, cz, tex, opts={}){
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w,d).rotateX(-Math.PI/2),
    new THREE.MeshStandardMaterial({map:tex, roughness:0.55, ...opts}));
  m.position.set(cx, y, cz); m.receiveShadow = true;
  return m;
}
function mesh(geo, mat, x=0,y=0,z=0, cast=true){
  const m = new THREE.Mesh(geo, mat); m.position.set(x,y,z);
  m.castShadow = cast; m.receiveShadow = true; return m;
}
const FONT = 'Helvetica Neue, Helvetica, Arial, sans-serif';

const M = {
  board: new THREE.MeshStandardMaterial({color:0xf2f2ef, roughness:0.62}),
  pcbBlack: new THREE.MeshStandardMaterial({color:0x1a1b1e, roughness:0.5, metalness:0.1}),
  pcbBlue: new THREE.MeshStandardMaterial({color:0x1f58b5, roughness:0.5, metalness:0.1}),
  header: new THREE.MeshStandardMaterial({color:0x161616, roughness:0.7}),
  gold: new THREE.MeshStandardMaterial({color:0xdcb862, metalness:1, roughness:0.28}),
  tin: new THREE.MeshStandardMaterial({color:0xd2d4d8, metalness:1, roughness:0.3}),
  chip: new THREE.MeshStandardMaterial({color:0x151515, roughness:0.38}),
  ceramic: new THREE.MeshStandardMaterial({color:0xb59a70, roughness:0.5}),
  whitePlastic: new THREE.MeshStandardMaterial({color:0xf8f8f6, roughness:0.35}),
  btnBase: new THREE.MeshStandardMaterial({color:0xa9abb0, metalness:0.8, roughness:0.35}),
};

// ---------- rig: everything that tilts ----------
const rig = new THREE.Group(); scene.add(rig);
const assembly = new THREE.Group(); rig.add(assembly);   // 브레드보드 + 꽂히는 것들

// ---------- breadboard ----------
const BW = 54, BD = 83, BH = 8.5;
{
  const body = mesh(new RoundedBoxGeometry(BW, BH, BD, 4, 1.1), M.board, 0, -BH/2, 0);
  assembly.add(body);
  const tex = canvasTex(BW-1.6, BD-1.6, 0, 0, 22, g => {
    g.fillStyle = '#f4f4f1'; g.fillRect(-BW/2, -BD/2, BW, BD);
    // centre channel
    const gr = g.createLinearGradient(-1.2,0,1.2,0);
    gr.addColorStop(0,'#c9c9c4'); gr.addColorStop(.5,'#dadad6'); gr.addColorStop(1,'#c9c9c4');
    g.fillStyle = gr; g.fillRect(-1.2, Z(1)-2.2, 2.4, Z(30)-Z(1)+4.4);
    // rail stripes
    const stripe = (x,c) => { g.fillStyle=c; g.fillRect(x-0.25, Z(1)-1.8, 0.5, Z(30)-Z(1)+3.6); };
    stripe(X(-3)-1.45,'#3a78de'); stripe(X(-2)+1.3,'#e2463f');
    stripe(X(13)-1.3,'#3a78de'); stripe(X(14)+1.45,'#e2463f');
    // holes
    const h = (x,z) => {
      g.fillStyle='#d3d3cf'; g.fillRect(x-0.78,z-0.78,1.56,1.56);
      g.fillStyle='#2a2a2a'; g.fillRect(x-0.55,z-0.55,1.1,1.1);
      g.fillStyle='#0d0d0d'; g.fillRect(x-0.32,z-0.32,0.64,0.64);
    };
    for (let r=1;r<=30;r++){
      for (const k of [0,1,2,3,4,7,8,9,10,11]) h(X(k),Z(r));
      for (const k of [-3,-2,13,14]) h(X(k),Z(r));
    }
    // letters + numbers
    g.textAlign='center'; g.textBaseline='middle';
    g.font = `500 1.5px ${FONT}`; g.fillStyle='#8e8e93';
    'abcdefghij'.split('').forEach((ch,i)=>{ const k=[0,1,2,3,4,7,8,9,10,11][i]; g.fillText(ch, X(k), Z(1)-2.2); g.fillText(ch, X(k), Z(30)+2.2); });
    g.font = `500 1.15px ${FONT}`;
    for (const r of [1,5,10,15,20,25,30]){ g.fillText(String(r), X(-0.72), Z(r)); g.fillText(String(r), X(11.72), Z(r)); }
    g.font = `700 2px ${FONT}`;
    for (const [k,s,c] of [[-3,'−','#3a78de'],[-2,'+','#e2463f'],[13,'−','#3a78de'],[14,'+','#e2463f']]){
      g.fillStyle=c; g.fillText(s, X(k), Z(1)-2.3); g.fillText(s, X(k), Z(30)+2.3);
    }
  });
  assembly.add(topPlane(BW-1.6, BD-1.6, 0, 0.015, 0, tex, {roughness:0.62}));
}

// header strip with pins, along local z
function header(n, x, mat=M.header){
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(2.5, 2.5, n*P), mat, x, 1.25, 0));
  const pins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.64, 11.6, 0.64), M.gold, n);
  const m4 = new THREE.Matrix4();
  for (let i=0;i<n;i++){ m4.makeTranslation(x, -0.3, (i-(n-1)/2)*P); pins.setMatrixAt(i, m4); }
  pins.castShadow = true;
  g.add(pins);
  return g;
}

// ---------- ESP32 DevKitC (38 pin) ----------
const L_LABELS = ['3V3','EN','VP','VN','G34','G35','G32','G33','G25','G26','G27','G14','G12','GND','G13','SD2','SD3','CMD','V5'];
const R_LABELS = ['GND','G23','G22','TX','RX','G21','GND','G19','G18','G5','G17','G16','G4','G0','G2','G15','SD1','SD0','CLK'];
const esp = new THREE.Group();
let espLED;
{
  const zA = -25.4, zB = 28.6, cz = (zA+zB)/2, len = zB-zA;
  const yHdr = new THREE.MeshStandardMaterial({color:0xf3d23a, roughness:0.55});
  esp.add(header(19,-12.7,yHdr), header(19,12.7,yHdr));
  esp.add(mesh(new THREE.BoxGeometry(28,1.6,len), M.pcbBlack, 0, 3.3, cz));
  const silk = canvasTex(28, len, 0, cz, 26, g => {
    g.fillStyle='#18191c'; g.fillRect(-14, zA, 28, len);
    g.strokeStyle='rgba(255,255,255,.05)'; g.lineWidth=0.25;
    for (let i=0;i<9;i++){ g.beginPath(); g.moveTo(-6+i*1.5, 2); g.lineTo(-6+i*1.5, 9); g.lineTo(-2+i*0.8, 14); g.stroke(); }
    for (let i=0;i<19;i++){
      const z=(i-9)*P;
      for (const x of [-12.7,12.7]){
        g.fillStyle='#d8b45c'; g.beginPath(); g.arc(x,z,0.9,0,7); g.fill();
        g.fillStyle='#3a3a3a'; g.beginPath(); g.arc(x,z,0.42,0,7); g.fill();
      }
      g.fillStyle='#f1f1f1'; g.font=`600 0.95px ${FONT}`; g.textBaseline='middle';
      g.textAlign='left'; g.fillText(L_LABELS[i], -11.5, z);
      g.textAlign='right'; g.fillText(R_LABELS[i], 11.5, z);
    }
    g.textAlign='center'; g.font=`600 1.25px ${FONT}`; g.fillStyle='#f1f1f1';
    g.fillText('ESP32-DevKitC', 0, 3.2);
    g.font=`600 0.9px ${FONT}`;
    g.fillText('EN', -8.4, 25.4); g.fillText('BOOT', 8.4, 25.4);
  });
  esp.add(topPlane(28, len, 0, 4.115, cz, silk, {roughness:0.45}));
  // module
  const modTex = canvasTex(18, 25.4, 0, -12.7, 26, g => {
    g.fillStyle='#141822'; g.fillRect(-9,-25.4,18,25.4);
    g.strokeStyle='#c9a44f'; g.lineWidth=0.45; g.beginPath();
    let x=-7, z=-20.4; g.moveTo(x, -19.4);
    g.lineTo(x, z);
    for (let i=0;i<6;i++){ g.lineTo(x, -24.4); x+=1.25; g.lineTo(x,-24.4); g.lineTo(x,-21); x+=1.25; g.lineTo(x,-21); }
    g.lineTo(x,-24.4); g.lineTo(7.5,-24.4);
    g.stroke();
  });
  esp.add(mesh(new THREE.BoxGeometry(18,0.8,25.4), M.pcbBlack, 0, 4.5, -12.7));
  esp.add(topPlane(18, 25.4, 0, 4.905, -12.7, modTex, {roughness:0.45}));
  const canTex = canvasTex(16, 18, 0, 0, 30, g => {
    const gr=g.createLinearGradient(-8,-9,8,9); gr.addColorStop(0,'#d9dadd'); gr.addColorStop(1,'#bfc0c4');
    g.fillStyle=gr; g.fillRect(-8,-9,16,18);
    g.fillStyle='#5c5d62'; g.textAlign='center'; g.textBaseline='middle';
    g.font=`700 1.55px ${FONT}`; g.fillText('ESP32-WROOM-32', 0, -2.4);
    g.font=`500 1.05px ${FONT}`; g.fillText('Wi-Fi · Bluetooth', 0, 0.2);
    g.strokeStyle='#76777c'; g.lineWidth=0.18; g.strokeRect(-2.4, 2.6, 4.8, 4.8);
    g.beginPath(); g.arc(0,5,1.3,0,7); g.stroke();
  });
  const can = mesh(new RoundedBoxGeometry(16, 2.4, 18, 2, 0.35), M.tin, 0, 6.1, -10.2);
  esp.add(can);
  const canTop = topPlane(15.4, 17.4, 0, 7.305, -10.2, canTex, {metalness:0.9, roughness:0.38});
  canTop.material.map = canTex; esp.add(canTop);
  // USB-C
  esp.add(mesh(new RoundedBoxGeometry(9, 3.2, 7.4, 3, 1.3), M.tin, 0, 5.7, 26.3));
  // buttons
  for (const x of [-8.4, 8.4]){
    esp.add(mesh(new THREE.BoxGeometry(4.2,1.4,3.4), M.btnBase, x, 4.8, 22.4));
    esp.add(mesh(new THREE.CylinderGeometry(0.95,0.95,0.9,24), M.chip, x, 5.9, 22.4));
  }
  esp.add(mesh(new RoundedBoxGeometry(5,1,5,2,0.15), M.chip, 2.5, 4.6, 12.5));
  esp.add(mesh(new THREE.BoxGeometry(3.4,1.2,2.6), M.chip, -6, 4.7, 9));
  for (const [x,z] of [[-6,13],[-3,16.5],[6.5,8],[7,15],[-7,17.5],[3,18]])
    esp.add(mesh(new THREE.BoxGeometry(1.6,0.8,0.8), M.ceramic, x, 4.5, z));
  espLED = mesh(new THREE.BoxGeometry(1.6,0.6,0.8), new THREE.MeshStandardMaterial({color:0xf2f2f2, roughness:0.3, emissive:0xff2a1a, emissiveIntensity:0}), 5.5, 4.4, 19.5);
  esp.add(espLED);
}
const ESP_HOME = V(X(6), 0, Z(21));
assembly.add(esp);

// ---------- GY-521 ----------
const GY_LABELS = ['INT','AD0','XCL','XDA','SDA','SCL','GND','VCC'];
const gy = new THREE.Group();
let gyLED;
{
  gy.add(header(8, 0));
  gy.add(mesh(new THREE.BoxGeometry(16,1.6,21.2), M.pcbBlue, 6.4, 3.3, 0));
  const silk = canvasTex(16, 21.2, 6.4, 0, 30, g => {
    g.fillStyle='#1d56b8'; g.fillRect(-1.6,-10.6,16,21.2);
    for (let i=0;i<8;i++){
      const z=(i-3.5)*P;
      g.fillStyle='#d8b45c'; g.beginPath(); g.arc(0,z,0.9,0,7); g.fill();
      g.fillStyle='#2e2e2e'; g.beginPath(); g.arc(0,z,0.42,0,7); g.fill();
      g.fillStyle='#f4f4f4'; g.font=`600 1.1px ${FONT}`; g.textBaseline='middle'; g.textAlign='left';
      g.fillText(GY_LABELS[i], 1.3, z);
    }
    for (const z of [-8.1, 8.1]){
      g.fillStyle='#d8b45c'; g.beginPath(); g.arc(12.6,z,1.6,0,7); g.fill();
      g.fillStyle='#0f0f10'; g.beginPath(); g.arc(12.6,z,1.05,0,7); g.fill();
    }
    g.fillStyle='#f4f4f4'; g.font=`700 1.7px ${FONT}`; g.textAlign='center';
    g.save(); g.translate(11.6,0); g.rotate(-Math.PI/2); g.fillText('GY-521',0,0); g.restore();
    g.strokeStyle='rgba(255,255,255,.75)'; g.lineWidth=0.15; g.strokeRect(5.6,-3,4.8,4.8);
    // axis marks
    g.beginPath(); g.moveTo(6,5.2); g.lineTo(9,5.2); g.moveTo(6,5.2); g.lineTo(6,8.2); g.stroke();
    g.font=`600 0.8px ${FONT}`; g.fillText('X',9.6,5.2); g.fillText('Y',6,8.8);
  });
  gy.add(topPlane(16, 21.2, 6.4, 4.115, 0, silk, {roughness:0.45}));
  gy.add(mesh(new RoundedBoxGeometry(4,0.9,4,2,0.12), M.chip, 8, 4.55, -0.6));
  gy.add(mesh(new THREE.BoxGeometry(2.9,1.1,1.5), M.chip, 4.2, 4.65, 6.6));
  for (const [x,z] of [[4,-6],[4,-3.5],[4,3],[10.5,-6.5],[10.5,5]])
    gy.add(mesh(new THREE.BoxGeometry(0.8,0.7,1.6), M.ceramic, x, 4.45, z));
  gyLED = mesh(new THREE.BoxGeometry(0.8,0.5,1.6), new THREE.MeshStandardMaterial({color:0xf2f2f2, roughness:0.3, emissive:0x2bff4a, emissiveIntensity:0}), 3.6, 4.4, -8);
  gy.add(gyLED);
}
const GY_HOME = V(X(4), 0, Z(6.5));
assembly.add(gy);

// ---------- rigid jumper wires (짧은형 수-수) ----------
function filletedPath(pts, rad){
  const path = new THREE.CurvePath();
  let prev = pts[0].clone();
  for (let i=1;i<pts.length-1;i++){
    const p=pts[i], a=pts[i-1], b=pts[i+1];
    const da=p.clone().sub(a), db=b.clone().sub(p);
    const r=Math.min(rad, da.length()/2, db.length()/2);
    const p1=p.clone().sub(da.normalize().multiplyScalar(r));
    const p2=p.clone().add(db.normalize().multiplyScalar(r));
    if (prev.distanceTo(p1)>1e-4) path.add(new THREE.LineCurve3(prev.clone(), p1));
    path.add(new THREE.QuadraticBezierCurve3(p1, p.clone(), p2));
    prev=p2;
  }
  path.add(new THREE.LineCurve3(prev, pts[pts.length-1].clone()));
  return path;
}
// 수-수 듀폰 점퍼: 양 끝 검은 하우징이 세로로 꽂히고, 선은 위로 둥글게 아치를 그립니다
function jumper(A, B, color, lean=V(0,0,0), extra=0){
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({color, roughness:0.42});
  for (const p of [A,B]){ const d = dupont(); d.position.copy(p); g.add(d); }
  const k = 14 + 0.45*A.distanceTo(B) + extra;
  const tA = A.clone().setY(12), tB = B.clone().setY(12);
  const curve = new THREE.CubicBezierCurve3(tA, tA.clone().add(V(0,k,0)).add(lean), tB.clone().add(V(0,k,0)).add(lean), tB);
  g.add(mesh(new THREE.TubeGeometry(curve, 120, 0.75, 12, false), mat));
  return g;
}
const a = COL.a;
const WIRES = {
  vcc:  jumper(hole(a,12), hole(a,10), 0xd3232c, V(-4,0,0), 0),
  scl:  jumper(hole(a,18), hole(a,8),  0x4f2a9c, V(-9,0,0), 3),
  sda:  jumper(hole(a,19), hole(a,7),  0xf3c516, V(-13,0,0), 6),
  gnd1: jumper(hole(a,9),  hole(COL.Lm,9), 0xf2f2f0, V(-3,0,-9), 4),
  v5:   jumper(hole(a,30), hole(COL.Lp,30), 0xd3232c, V(-6,0,5), 4),
  gnd2: jumper(hole(a,25), hole(COL.Lm,25), 0x18181a, V(-6,0,3), 0),
};
Object.values(WIRES).forEach(w=>assembly.add(w));

// ---------- NeoPixel 16 ring ----------
const ring = new THREE.Group(); rig.add(ring);
const RING_R_OUT = 34, RING_R_IN = 26.5;
const leds = [];
{
  const shape = new THREE.Shape(); shape.absarc(0,0,RING_R_OUT,0,Math.PI*2,false);
  const holeP = new THREE.Path(); holeP.absarc(0,0,RING_R_IN,0,Math.PI*2,true); shape.holes.push(holeP);
  const geo = new THREE.ExtrudeGeometry(shape, {depth:1.6, bevelEnabled:true, bevelSize:0.2, bevelThickness:0.2, bevelSegments:2, curveSegments:96});
  geo.rotateX(Math.PI/2); geo.translate(0,1.6,0);
  ring.add(mesh(geo, M.pcbBlack));
  const glowTex = (() => {
    const c=document.createElement('canvas'); c.width=c.height=128; const g=c.getContext('2d');
    const gr=g.createRadialGradient(64,64,0,64,64,64);
    gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(.25,'rgba(255,255,255,.45)'); gr.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=gr; g.fillRect(0,0,128,128); const t=new THREE.CanvasTexture(c); return t;
  })();
  ring.add(mesh(new RoundedBoxGeometry(11, 2.6, 7.8, 2, 0.3), M.header, RING_R_OUT+4.5, 1.3, 0));
  for (let i=0;i<16;i++){
    const ang = (i+0.5)/16*Math.PI*2;
    const r = (RING_R_OUT+RING_R_IN)/2;
    const g = new THREE.Group();
    g.position.set(Math.cos(ang)*r, 1.6, Math.sin(ang)*r);
    g.rotation.y = -ang;
    g.add(mesh(new THREE.BoxGeometry(5,1.5,5), M.whitePlastic, 0, 0.75, 0));
    const lensMat = new THREE.MeshStandardMaterial({color:0xfafafa, roughness:0.2, emissive:0x000000, emissiveIntensity:1});
    const lens = mesh(new THREE.CircleGeometry(1.9, 32).rotateX(-Math.PI/2), lensMat, 0, 1.51, 0, false);
    g.add(lens);
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex, color:0xffffff, blending:THREE.AdditiveBlending, transparent:true, depthWrite:false, opacity:0}));
    spr.position.set(0, 3, 0); spr.scale.setScalar(16);
    g.add(spr);
    ring.add(g);
    leds.push({lensMat, spr, ang});
  }
}
const ringLight = new THREE.PointLight(0xffffff, 0, 0, 1.2);
ringLight.position.set(0, 14, 0); ring.add(ringLight);

const RING_HOME = V(-104, TABLE_Y, 18);
const RING_PADS = [ {name:'IN', off:-2.54, color:0xf3c516, to:hole(a,20)},
                    {name:'GND',off:0,     color:0x18181a, to:hole(COL.Lm,22)},
                    {name:'5V', off:2.54,  color:0xd3232c, to:hole(COL.Lp,24)} ];
// dupont male end, origin = pin base, +Y = up the housing
function dupont(){
  const g=new THREE.Group();
  g.add(mesh(new RoundedBoxGeometry(2.5,12,2.5,2,0.25), M.header, 0, 6, 0));
  g.add(mesh(new THREE.BoxGeometry(0.64,6,0.64), M.gold, 0, -3, 0));
  return g;
}
for (const p of RING_PADS){
  p.end = dupont(); assembly.add(p.end);
  p.mat = new THREE.MeshStandardMaterial({color:p.color, roughness:0.45});
  p.tube = new THREE.Mesh(new THREE.BufferGeometry(), p.mat); p.tube.castShadow = true;
  scene.add(p.tube);
}

// ---------- housing shell (finale) ----------
const shellMat = new THREE.MeshPhysicalMaterial({color:0xffffff, roughness:0.35, transparent:true, opacity:0, depthWrite:false, side:THREE.DoubleSide, emissive:0xffe6c4, emissiveIntensity:0});
const shell = new THREE.Mesh(new THREE.CylinderGeometry(50, 50, 110, 96, 1, true), shellMat);
shell.position.set(0, TABLE_Y+55, 0); scene.add(shell);
const capMat = shellMat.clone();
const shellCap = new THREE.Mesh(new THREE.CircleGeometry(50, 96).rotateX(-Math.PI/2), capMat);
shellCap.position.set(0, TABLE_Y+110, 0); scene.add(shellCap);

// ---------- ripples ----------
const ripples = [];
function addRipple(t, pos, r){
  const mat = new THREE.MeshBasicMaterial({color:0x0071e3, transparent:true, opacity:0, depthWrite:false});
  const m = new THREE.Mesh(new THREE.RingGeometry(0.93,1,96).rotateX(-Math.PI/2), mat);
  m.position.copy(pos).setY(0.12); m.visible=false; assembly.add(m);
  ripples.push({t, m, r});
}

// ---------- timeline ----------
// 0..0.62 다가옴 → 0.72까지 멈춤 → 0.8에 '탁' → 반동
const SNAP_AT = 0.8;
function snapY(p, H, hover){
  if (p < 0.62) return lerp(H, hover, easeOut(p/0.62));
  if (p < 0.72) return hover;
  if (p < SNAP_AT){ const q=(p-0.72)/(SNAP_AT-0.72); return hover*(1-q*q); }
  const q=(p-SNAP_AT)/(1-SNAP_AT); return 0.45*Math.sin(Math.PI*q)*Math.pow(1-q,1.5);
}
const EV = {
  esp:  [1.05, 1.95], gy: [2.2, 2.95],
  vcc:  [3.35, 3.85], scl: [3.85, 4.35], sda: [4.35, 4.85], gnd1: [4.85, 5.35],
  v5:   [5.7, 6.2], gnd2: [6.2, 6.7],
  ringIn: [7.0, 7.6],
  p5V:  [7.7, 8.15], pGND: [8.15, 8.6], pIN: [8.6, 9.05],
};
RING_PADS.forEach(p => p.ev = EV['p'+p.name]);
const snapTime = ([s,e]) => s + SNAP_AT*(e-s);

addRipple(snapTime(EV.esp), ESP_HOME.clone().add(V(0,0,1.5)), 34);
addRipple(snapTime(EV.gy), GY_HOME.clone().add(V(5,0,0)), 16);
const wireEnds = {vcc:[[a,12],[a,10]], scl:[[a,18],[a,8]], sda:[[a,19],[a,7]], gnd1:[[a,9],[COL.Lm,9]], v5:[[a,30],[COL.Lp,30]], gnd2:[[a,25],[COL.Lm,25]]};
for (const k in wireEnds) for (const [c,r] of wireEnds[k]) addRipple(snapTime(EV[k]), hole(c,r), 4);
for (const p of RING_PADS) addRipple(snapTime(p.ev), p.to, 4);
const SNAPS = [...new Set(ripples.map(r=>r.t))].sort((x,y)=>x-y);

// camera keyframes: [T, position, target]
const CAM = [
  [0,    V(95,175,185),  V(0,-6,2)],
  [0.95, V(80,150,165),  V(0,-2,6)],
  [1.95, V(62,118,138),  V(2,0,12)],
  [2.75, V(72,128,92),   V(2,0,-12)],
  [3.35, V(-120,82,100), V(-8,14,-6)],
  [5.3,  V(-125,88,135), V(-8,14,6)],
  [6.6,  V(-112,95,165), V(-10,14,16)],
  [7.35, V(-74,185,205), V(-48,0,14)],
  [9.0,  V(-62,190,200), V(-44,0,12)],
  [10.9, V(-52,215,210), V(-44,0,8)],
  [12.4, V(70,80,300),   V(0,42,0)],
  [14,   V(160,115,255), V(0,42,0)],
];
function cameraAt(T){
  let i=0; while (i<CAM.length-2 && T>CAM[i+1][0]) i++;
  const [t0,p0,q0]=CAM[i], [t1,p1,q1]=CAM[i+1];
  const s = smooth(clamp((T-t0)/(t1-t0)));
  const pos = p0.clone().lerp(p1,s), tgt = q0.clone().lerp(q1,s);
  const aspect = camera.aspect;
  const f = 1;
  pos.sub(tgt).multiplyScalar(f).add(tgt);
  return {pos, tgt};
}

// ---------- still renders: 보이는 것에 맞춰 가운데 정렬 ----------
const FRAME = false;
const FIT = 0.92;
function frameVisible(pos, tgt){
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3(), b = new THREE.Box3();
  const walk = o => { if (!o.visible || o === ground) return;
    if (o.isMesh && !(o.material && o.material.isMeshBasicMaterial)) { if (o.geometry.boundingBox===null || o.geometry.attributes.position) o.geometry.computeBoundingBox(); b.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); box.union(b); }
    o.children.forEach(walk); };
  walk(rig); RING_PADS.forEach(p => walk(p.tube)); if (shell.visible) walk(shell);
  const sph = box.getBoundingSphere(new THREE.Sphere());
  const dir = pos.clone().sub(tgt).normalize();
  const vf = THREE.MathUtils.degToRad(camera.fov)/2, hf = Math.atan(Math.tan(vf)*camera.aspect);
  const d = sph.radius / Math.sin(Math.min(vf,hf)) * FIT;
  tgt.copy(sph.center); pos.copy(tgt).addScaledVector(dir, d);
}

// ---------- update(T) ----------
const tmpQ = new THREE.Quaternion(), restQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0,0,Math.PI/2));
const upY = V(0,1,0);
const WARM = new THREE.Color(0xffd29a);
let darkMix = 0;

function placeSnap(obj, home, [s,e], T, H, hover){
  const p = prog(T,s,e);
  obj.visible = T > s;
  obj.position.copy(home); obj.position.y += snapY(p, H, hover);
}

function update(T){
  // parts
  placeSnap(esp, ESP_HOME, EV.esp, T, 70, 7.2);
  placeSnap(gy, GY_HOME, EV.gy, T, 60, 7.2);
  for (const k in WIRES) placeSnap(WIRES[k], V(0,0,0), EV[k], T, 45, 6.6);

  // finale: board stands up, ring moves under it
  const up = easeInOut(prog(T, 11.0, 12.1));
  assembly.rotation.x = up*Math.PI/2;
  assembly.position.set(0, up*41.5, up*4.25);
  const rIn = easeOut(prog(T, EV.ringIn[0], EV.ringIn[1]));
  const rUnder = easeInOut(prog(T, 11.5, 12.5));
  ring.visible = T > EV.ringIn[0];
  ring.position.set(lerp(RING_HOME.x-140, RING_HOME.x, rIn), TABLE_Y, RING_HOME.z).lerp(V(0,TABLE_Y,0), rUnder);
  ring.rotation.y = (1-rIn)*0.6;

  // tilt demo
  const tq = prog(T, 9.95, 10.95);
  const tilt = 0.17*Math.sin(tq*Math.PI*2)*Math.sin(tq*Math.PI);
  rig.rotation.z = tilt; rig.rotation.x = 0.06*Math.sin(tq*Math.PI*2+1)*Math.sin(tq*Math.PI);
  rig.position.y = 6*Math.sin(tq*Math.PI);

  // dupont ends (in assembly space)
  rig.updateMatrixWorld(true);
  for (const [i,p] of RING_PADS.entries()){
    const [s,e]=p.ev; const q=prog(T,s,e);
    const rest = ring.position.clone().add(V(68, 1.25, (i-1)*8));
    const hover = p.to.clone().setY(7.5);
    p.end.visible = ring.visible;
    if (q < 0.62){
      const m = easeInOut(q/0.62);
      p.end.position.copy(rest).lerp(hover, m); p.end.position.y += 16*Math.sin(Math.PI*m);
      p.end.quaternion.copy(restQ).slerp(tmpQ.identity(), smooth(clamp(m*1.4)));
    } else {
      p.end.quaternion.identity();
      p.end.position.copy(p.to); p.end.position.y = snapY(q, 0, 7.5);
    }
  }
  rig.updateMatrixWorld(true);
  for (const p of RING_PADS){
    if (!ring.visible){ p.tube.visible=false; continue; }
    p.tube.visible = true;
    const p0 = ring.localToWorld(V(RING_R_OUT+9.9, 1.3, p.off));
    const p1 = ring.localToWorld(V(RING_R_OUT+17, 1.3+lerp(0,6,clamp(T-p.ev[0])), p.off*1.6));
    const top = p.end.localToWorld(V(0,12,0));
    const axis = upY.clone().applyQuaternion(p.end.getWorldQuaternion(tmpQ));
    const p3 = top.clone().addScaledVector(axis, 7);
    const lift = 3 + 30*clamp(p1.distanceTo(p3)/90);
    const p2 = p1.clone().add(p3).multiplyScalar(0.5).add(V(0,lift,0)).addScaledVector(axis, lift*0.3).add(V(0,0,p.off*3));
    const curve = new THREE.CatmullRomCurve3([p0,p1,p2,p3,top], false, 'centripetal');
    p.tube.geometry.dispose();
    p.tube.geometry = new THREE.TubeGeometry(curve, 70, 0.72, 10, false);
  }

  // ripples
  for (const r of ripples){
    const q = (T - r.t)/0.32;
    r.m.visible = q>0 && q<1 && !FRAME;
    if (r.m.visible){ r.m.scale.setScalar(r.r*(0.75+0.6*easeOut(q))); r.m.material.opacity = 0.55*(1-q); }
  }

  // darkness + light
  darkMix = smooth(prog(T, 8.95, 9.45));
  if (!ALPHA) scene.background.copy(BG_LIGHT).lerp(BG_DARK, darkMix);
  document.body.style.background = '#' + (ALPHA ? BG_LIGHT : scene.background).getHexString();
  shadowMat.opacity = 0.13*(1-darkMix);
  scene.environmentIntensity = lerp(1, 0.22, darkMix);
  key.intensity = lerp(2.0, 0.35, darkMix);
  hemi.intensity = lerp(0.5, 0.06, darkMix);
  espLED.material.emissiveIntensity = T>9.2 ? 3 : 0;
  gyLED.material.emissiveIntensity = T>9.25 ? 3 : 0;

  const wipe = prog(T, 9.3, 9.95);
  const warm = smooth(prog(T, 12.2, 13.2));
  let sum = new THREE.Color(0,0,0), tot=0;
  for (const [i,l] of leds.entries()){
    const on = clamp(wipe*16 - i);
    const hue = (i/16 + T*0.05) % 1;
    const c = new THREE.Color().setHSL(hue, 0.85, 0.55);
    // 기울기: 아래쪽으로 기운 LED가 더 밝아짐
    const gx = Math.cos(l.ang), lower = -gx*Math.sign(tilt||1e-6);
    const tiltW = 1 + Math.abs(tilt)/0.17 * 0.9 * lower;
    c.lerp(WARM, warm);
    const k = on * clamp(tiltW, 0.15, 2);
    l.lensMat.emissive.copy(c); l.lensMat.emissiveIntensity = 2.2*k;
    l.spr.material.color.copy(c); l.spr.material.opacity = 0.75*k*(0.35+0.65*darkMix);
    sum.add(c.clone().multiplyScalar(on)); tot+=on;
  }
  ringLight.color.copy(tot ? sum.multiplyScalar(1/tot) : sum);
  ringLight.intensity = 900*(tot/16);

  const sh = smooth(prog(T, 12.3, 13.3));
  shellMat.opacity = 0.16*sh; shellMat.emissiveIntensity = 0.18*sh;
  capMat.opacity = 0.1*sh; capMat.emissiveIntensity = 0.12*sh;
  shell.visible = shellCap.visible = sh>0;

  // camera
  const {pos,tgt} = cameraAt(T);
  const drift = 0;
  if (FRAME) frameVisible(pos, tgt);
  camera.position.copy(pos).add(V(drift,0,0)); camera.lookAt(tgt); camera.updateMatrixWorld();
}


// ---------- 정사각형에 꽉 차게: 각 장면의 부품들에 맞춰 카메라 거리를 미리 계산 ----------
function resize(){
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w/h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
camera.aspect = 1; camera.updateProjectionMatrix();
for (const k of CAM){
  update(Math.min(TOTAL, k[0] + 0.02));
  const pos = k[1].clone(), tgt = k[2].clone();
  frameVisible(pos, tgt);
  k[1] = pos; k[2] = tgt;
}
resize();

if (STILL){
  const T = clamp(parseFloat(qs.get('t')), 0, TOTAL);
  update(T); renderer.render(scene, camera);
  window.__ready = true;
} else if (qs.has('scrub')){
  // 스크롤 구동: 부모 페이지가 {type:'levit-t', t:0~1}을 보내면 그 지점으로 부드럽게 따라감.
  // 배경색이 바뀌면 {type:'levit-bg', hex}로 알려서 부모가 페이지 배경을 맞춤.
  let target = 0, T = 0, sentBg = '';
  addEventListener('message', e => {
    if (e.data && e.data.type === 'levit-t') target = clamp(+e.data.t || 0) * TOTAL;
  });
  renderer.setAnimationLoop(() => {
    T += (target - T) * 0.12;
    if (Math.abs(target - T) < 0.001) T = target;
    update(T);
    renderer.render(scene, camera);
    const hex = '#' + scene.background.getHexString();
    if (hex !== sentBg && parent !== window){ sentBg = hex; parent.postMessage({type:'levit-bg', hex}, '*'); }
  });
} else {
  // 자동 재생: 약 18초 조립 → 2.5초 정지 → 페이드 후 처음부터
  const SPEED = 1/1.3, HOLD = 2.5, FADE = 0.5;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let T = reduce ? TOTAL : 0, held = 0, last = performance.now();
  renderer.setAnimationLoop(now => {
    const dt = Math.min(0.05, (now-last)/1000); last = now;
    if (!reduce){
      if (T < TOTAL) T = Math.min(TOTAL, T + dt*SPEED);
      else { held += dt; if (held > HOLD + FADE*2){ T = 0; held = 0; } }
      const fade = held > HOLD ? clamp((held-HOLD)/FADE) : (T < FADE*SPEED ? 1 - T/(FADE*SPEED) : 0);
      canvas.style.opacity = (1 - fade).toFixed(3);
    }
    update(T);
    renderer.render(scene, camera);
  });
}
