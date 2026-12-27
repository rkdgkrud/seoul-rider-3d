/* ===== world.js — 명동 크리스마스 밤 3D 도시 ===== */
(function(){
'use strict';
const SR = window.SR, U = SR.U, G = SR.GEO, T = SR.Tex, D = SR.DATA, A = SR.Actors;

const W = SR.World = {
  colliders:[], portals:[], cars:[], peds:[],
  bound:46.8, sigHeads:[], lampCount:0, colliderCheck:0
};
let scene, cam;
const dummy = new THREE.Object3D();
const col = new THREE.Color();

function addBox(parent, mat, x,y,z, sx,sy,sz, ry){
  const m = new THREE.Mesh(G.box, mat); m.position.set(x,y,z); m.scale.set(sx,sy,sz); if(ry) m.rotation.y = ry; parent.add(m); return m;
}
function addCyl(parent, mat, x,y,z, r,h, rx,rz){
  const m = new THREE.Mesh(G.cyl, mat); m.position.set(x,y,z); m.scale.set(r,h,r); if(rx) m.rotation.x = rx; if(rz) m.rotation.z = rz; parent.add(m); return m;
}
function addCollider(cx, cz, w, d){
  W.colliders.push({x1:cx-w/2, x2:cx+w/2, z1:cz-d/2, z2:cz+d/2});
}

/* ---------- building styles ---------- */
const STYLE = {
  office:{cols:5, rows:5, ratio:0.46, base:'#0c1224', lit:['#ffd9a0','#ffc078','#9fd4ff','#ffe9c4'], seed:3},
  glass:{cols:6, rows:6, ratio:0.6, base:'#0a1730', lit:['#9fd4ff','#b9e2ff','#ffe2b0','#7fb8ff'], seed:5, frame:'rgba(4,10,24,.85)'},
  apartment:{cols:5, rows:7, ratio:0.4, base:'#101528', lit:['#ffd9a0','#ffe9c4','#ffc078'], seed:9},
  brick:{cols:4, rows:4, ratio:0.42, base:'#1c1414', lit:['#ffd9a0','#ffc078','#ffe9c4'], seed:11},
  shop:{cols:4, rows:3, ratio:0.58, base:'#151225', lit:['#ffd9a0','#ffb86b','#9fd4ff'], seed:17},
  dept:{cols:6, rows:6, ratio:0.56, base:'#171326', lit:['#ffe2a8','#ffd08a','#ffcf7a','#f0d9a8'], seed:21, frame:'rgba(18,12,24,.9)'}
};
const styleBase = {};
function baseTex(style){
  if(!styleBase[style]){
    const o = Object.assign({}, STYLE[style]); const s = o.seed; delete o.seed; o.seed = s;
    styleBase[style] = T.windows(o);
  }
  return styleBase[style];
}
function texRepeat(tex, rx, ry){
  const t = tex.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.needsUpdate = true; return t;
}

/* 쇼핑몰 어닝 (줄무늬 차양) — 벽면 앞에 부착, 로컬 +z가 바깥 방향 */
function addAwning(x, y, z, w, ry, c1, c2, depth){
  depth = depth || 1.2;
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry||0; scene.add(g);
  const tex = T.awning(c1, c2);
  const mat = new THREE.MeshLambertMaterial({map:tex, emissive:0xffffff, emissiveMap:tex, emissiveIntensity:0.3, side:THREE.DoubleSide});
  const slope = new THREE.Mesh(G.box, mat); slope.scale.set(w, 0.07, depth); slope.rotation.x = 0.3; slope.position.set(0, -0.1, depth*0.47); g.add(slope);
  const val = new THREE.Mesh(G.box, mat); val.scale.set(w, 0.22, 0.05); val.position.set(0, -0.1 - Math.sin(0.3)*depth*0.5 - 0.13, Math.cos(0.3)*depth*0.95); g.add(val);
  // warm light strip under the awning
  const strip = new THREE.Mesh(G.box, SR.matBasic(0xffe2b0, {fog:false})); strip.scale.set(w*0.9, 0.035, 0.04); strip.position.set(0, -0.2, depth*0.14); g.add(strip);
  return g;
}

/* 벽면용 판(plane) 하나 추가 */
function addSign(parent, o){
  // o: {x,y,z,w,h,ry,text,color,sub,vertical,mode:'neon'|'board',bg,size, glow}
  const tex = o.mode==='board'
    ? T.board(o.text, {color:o.color||'#ffd166', bg:o.bg||'#151024', sub:o.sub, w:o.tw||512, h:o.th||160, size:o.size})
    : T.neon(o.text, {color:o.color||'#ff4d8d', sub:o.sub, vertical:o.vertical, w:o.tw||(o.vertical?160:640), h:o.th||(o.vertical?640:160), size:o.size});
  const mat = new THREE.MeshBasicMaterial({map:tex, transparent:true, depthWrite:false, side:THREE.DoubleSide, toneMapped:false, fog:false});
  const m = new THREE.Mesh(G.plane, mat);
  m.position.set(o.x, o.y, o.z); m.scale.set(o.w, o.h, 1); m.rotation.y = o.ry||0;
  m.renderOrder = 2;
  parent.add(m);
  if(o.glow !== false){
    const gl = SR.glowSprite(T.glow(o.color||'#ff4d8d'), o.color||'#ff4d8d', Math.max(o.w, o.h)*1.35, 0.32);
    gl.position.set(o.x, o.y, o.z);
    // push outward from wall along normal
    const ry = o.ry||0; gl.position.x += Math.sin(ry)*0.35; gl.position.z += Math.cos(ry)*0.35;
    parent.add(gl);
  }
  return m;
}

/* ---------- 일반 건물 ---------- */
function addBuilding(spec){
  const {x, z, w, d, h, style} = spec;
  const st = STYLE[style] || STYLE.office;
  const base = baseTex(style);
  const rx = spec.rx || Math.max(1, Math.round((w/(st.cols*2.5))*2)/2);
  const rz = spec.rz || Math.max(1, Math.round((d/(st.cols*2.5))*2)/2);
  const ry = spec.ry || Math.max(1, Math.round(h/(st.rows*3.3)));
  const tX = texRepeat(base, rz, ry);
  const tZ = texRepeat(base, rx, ry);
  const tint = spec.tint || 0xffffff;
  const matX = new THREE.MeshLambertMaterial({map:tX, color:tint, emissive:0xffffff, emissiveMap:tX, emissiveIntensity:0.95});
  const matZ = new THREE.MeshLambertMaterial({map:tZ, color:tint, emissive:0xffffff, emissiveMap:tZ, emissiveIntensity:0.95});
  const roof = SR.mat(spec.roof || 0x12141f);
  const mats = [matX, matX, roof, roof, matZ, matZ];
  const m = new THREE.Mesh(G.box, mats);
  m.position.set(x, h/2, z); m.scale.set(w, h, d); scene.add(m);
  // roof details
  addBox(scene, SR.mat(0x171a26), x + w*0.12, h + 1.1, z - d*0.1, w*0.28, 2.2, d*0.3);
  if(h > 26){
    addCyl(scene, SR.mat(0x2a2e3d), x - w*0.2, h + 4.5, z + d*0.15, 0.08, 9);
    const beacon = SR.glowSprite(T.glow('#ff3d55'), 0xff3d55, 2.2, 0.9);
    beacon.position.set(x - w*0.2, h + 9.2, z + d*0.15); scene.add(beacon);
  }
  addCollider(x, z, w, d);
  return m;
}

/* 벽면 좌표 helper: face 'S'(+z) 'N'(-z) 'E'(+x) 'W'(-x) */
function facePos(b, face, out){
  out = out || 0.08;
  if(face==='S') return {x:b.x, z:b.z + b.d/2 + out, ry:0, span:b.w};
  if(face==='N') return {x:b.x, z:b.z - b.d/2 - out, ry:Math.PI, span:b.w};
  if(face==='E') return {x:b.x + b.w/2 + out, z:b.z, ry:Math.PI/2, span:b.d};
  return {x:b.x - b.w/2 - out, z:b.z, ry:-Math.PI/2, span:b.d};
}

/* ---------- 백화점 (신명백화점) ---------- */
function buildDept(){
  const x=20, z=-20, w=22, d=22, h=52;
  const base = baseTex('dept');
  const rx = 1.6, ry = 2.3, rz = 1.6;
  const tX = texRepeat(base, rz, ry), tZ = texRepeat(base, rx, ry);
  const matX = new THREE.MeshLambertMaterial({map:tX, color:0xffffff, emissive:0xffffff, emissiveMap:tX, emissiveIntensity:0.95});
  const matZ = new THREE.MeshLambertMaterial({map:tZ, color:0xffffff, emissive:0xffffff, emissiveMap:tZ, emissiveIntensity:0.95});
  const roof = SR.mat(0x17141f);
  const m = new THREE.Mesh(G.box, [matX,matX,roof,roof,matZ,matZ]);
  m.position.set(x, h/2, z); m.scale.set(w, h, d); scene.add(m);
  addCollider(x, z, w, d);
  // ledges & corner pillars
  const ledge = SR.mat(0x2c2536, 0x241b10, 0.5);
  [8.2, 20, 32, 44].forEach(y=> addBox(scene, ledge, x, y, z, w+0.7, 0.5, d+0.7));
  const pillar = SR.mat(0x322838, 0x2a1c0e, 0.35);
  for(const sx of [-1,1]) for(const sz of [-1,1]) addBox(scene, pillar, x+sx*(w/2-0.2), h/2, z+sz*(d/2-0.2), 1.3, h, 1.3);
  // roof crown
  addBox(scene, SR.mat(0x1b1826), x, h+1.4, z, 15, 2.8, 15);
  addCyl(scene, SR.mat(0x30344a), x, h+8, z, 0.12, 11);
  const rb = SR.glowSprite(T.glow('#ff3d55'), 0xff3d55, 3, 0.9); rb.position.set(x, h+13.8, z); scene.add(rb);

  // main sign (south face)
  const fs = facePos({x,z,w,d}, 'S', 0.12);
  addSign(scene, {x:fs.x, y:47.2, z:fs.z, w:18, h:4.5, ry:0, text:'신명백화점', color:'#ffd166', sub:'SINCE 1979 · DREAM PLAZA', tw:768, th:192});
  addSign(scene, {x:x + w/2 + 0.12, y:38, z:z + 2, w:2.6, h:13, ry:Math.PI/2, text:'크리스마스세일', color:'#ff6b9d', vertical:true, tw:160, th:768, size:98});
  addSign(scene, {x:x - w/2 - 0.12, y:38, z:z + 2, w:2.6, h:13, ry:-Math.PI/2, text:'메리크리스마스', color:'#5ce1e6', vertical:true, tw:160, th:768, size:98});

  // ground floor showcase windows (south)
  const showMat = new THREE.MeshBasicMaterial({map:T.showcase(), toneMapped:false, fog:false});
  for(const sx of [-1, 1]){
    const p = new THREE.Mesh(G.plane, showMat); p.position.set(x + sx*5.6, 2.3, z + d/2 + 0.1); p.scale.set(6.6, 3.3, 1); scene.add(p);
    addBox(scene, SR.mat(0x231c2c, 0x33261a, 0.6), x + sx*5.6, 4.15, z + d/2 + 0.18, 6.9, 0.3, 0.3);
    addBox(scene, SR.mat(0x231c2c, 0x33261a, 0.6), x + sx*5.6, 0.5, z + d/2 + 0.18, 6.9, 0.3, 0.3);
  }
  // entrance
  const gold = SR.mat(0x8a6a2a, 0x6a4a12, 0.8);
  for(const sx of [-1,1]) addBox(scene, gold, x + sx*2.5, 2.2, z + d/2 + 0.35, 0.55, 4.4, 0.7);
  addBox(scene, gold, x, 4.55, z + d/2 + 0.35, 5.6, 0.5, 0.8);
  // door (canvas warm glow)
  const dc = T.cnv(128,128); const dx = dc.x;
  const dg = dx.createLinearGradient(0,0,0,128); dg.addColorStop(0,'#fff0c8'); dg.addColorStop(0.55,'#ffc978'); dg.addColorStop(1,'#c47a3a');
  dx.fillStyle = dg; dx.fillRect(0,0,128,128);
  dx.strokeStyle='rgba(60,30,10,.65)'; dx.lineWidth=4; dx.beginPath(); dx.moveTo(64,0); dx.lineTo(64,128); dx.stroke(); dx.strokeRect(2,2,124,124);
  const doorMat = new THREE.MeshBasicMaterial({map:T.tex(dc.c), toneMapped:false, fog:false});
  const door = new THREE.Mesh(G.plane, doorMat); door.position.set(x, 2.1, z + d/2 + 0.12); door.scale.set(4.5, 3.8, 1); scene.add(door);
  // canopy + light strip
  addBox(scene, SR.mat(0x1d1824), x, 4.85, z + d/2 + 1.2, 6.6, 0.26, 2.4);
  addBox(scene, SR.matBasic(0xffe2a8, {fog:false}), x, 4.7, z + d/2 + 1.2, 6.2, 0.06, 2.0);
  // red carpet + gold trim
  const carpet = new THREE.Mesh(G.plane, SR.mat(0x7a1626, 0x3a0810, 0.5));
  carpet.rotation.x = -Math.PI/2; carpet.position.set(x, 0.17, z + d/2 + 1.9); carpet.scale.set(2.8, 3.8, 1); scene.add(carpet);
  addBox(scene, SR.matBasic(0xffd166, {fog:false}), x-1.42, 0.18, z + d/2 + 1.9, 0.06, 0.02, 3.8);
  addBox(scene, SR.matBasic(0xffd166, {fog:false}), x+1.42, 0.18, z + d/2 + 1.9, 0.06, 0.02, 3.8);
  // mini trees by door
  for(const sx of [-1,1]){
    const tx = x + sx*3.4, tz = z + d/2 + 0.6;
    addCyl(scene, SR.mat(0x3a2416), tx, 0.6, tz, 0.12, 1.0);
    const c1 = new THREE.Mesh(G.cone, SR.mat(0x0f4a30, 0x052013, 0.8)); c1.position.set(tx, 1.9, tz); c1.scale.set(0.85, 1.9, 0.85); scene.add(c1);
    const c2 = new THREE.Mesh(G.cone, SR.mat(0x0f4a30, 0x052013, 0.8)); c2.position.set(tx, 2.8, tz); c2.scale.set(0.6, 1.4, 0.6); scene.add(c2);
    const st = SR.glowSprite(T.glow('#ffe066'), 0xffe066, 0.9, 0.95); st.position.set(tx, 3.7, tz); scene.add(st);
  }
  // entrance point light
  const pl = new THREE.PointLight(0xffd9a0, 1.7, 28, 2); pl.position.set(x, 5.6, z + d/2 + 2.5); scene.add(pl);
  W.lampCount++;
  // portal ring & label
  addPortalVisual({id:'dept', x:20, z:-6.9, r:3.0, color:'#ffd166', labelY:7.6, label:'신명백화점', sub:'B1 ~ 13F · 바로 입장'});
}

function addPortalVisual(p){
  const ringMat = new THREE.MeshBasicMaterial({color:p.color, transparent:true, opacity:0.85, side:THREE.DoubleSide, depthWrite:false, blending:THREE.AdditiveBlending, fog:false, toneMapped:false});
  const ring = new THREE.Mesh(G.ring, ringMat);
  ring.rotation.x = -Math.PI/2; ring.position.set(p.x, 0.2, p.z); ring.scale.set(p.r, p.r, 1); scene.add(ring);
  const ring2 = new THREE.Mesh(new THREE.RingGeometry(0.35,0.5,32), ringMat.clone());
  ring2.rotation.x = -Math.PI/2; ring2.position.set(p.x, 0.21, p.z); ring2.scale.set(p.r, p.r, 1); scene.add(ring2);
  const glow = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:T.pool(p.color), color:p.color, transparent:true, opacity:0.5, depthWrite:false, blending:THREE.AdditiveBlending, fog:false}));
  glow.rotation.x = -Math.PI/2; glow.position.set(p.x, 0.19, p.z); glow.scale.set(p.r*2.6, p.r*2.6, 1); scene.add(glow);
  const lab = SR.glowSprite(T.label(p.label, p.sub, p.color), 0xffffff, 5.4, 1);
  lab.material.blending = THREE.NormalBlending; lab.material.depthWrite = false; lab.material.toneMapped = false; lab.material.fog = false;
  lab.scale.set(5.4, 1.8, 1);
  lab.position.set(p.x, p.labelY, p.z); scene.add(lab);
  const pl = new THREE.PointLight(new THREE.Color(p.color).getHex(), 0.9, 13, 2); pl.position.set(p.x, 2.2, p.z); scene.add(pl); W.lampCount++;
  W.portals.push({def:p, ring:ring, ring2:ring2, glow:glow, label:lab, baseY:p.labelY});
}

/* ---------- 명동칼국수 ---------- */
function buildRestaurant(){
  const b = {x:-24, z:-25, w:14, d:12, h:9, style:'brick'};
  addBuilding(Object.assign({rx:2, rz:2, ry:1.3, roof:0x1a1310}, b));
  // warm ground-floor windows
  const wc = T.cnv(128,128); const wx = wc.x;
  const wg = wx.createLinearGradient(0,0,0,128); wg.addColorStop(0,'#fff0c0'); wg.addColorStop(0.6,'#ffc070'); wg.addColorStop(1,'#b85c2a');
  wx.fillStyle=wg; wx.fillRect(0,0,128,128);
  wx.fillStyle='rgba(70,30,10,.55)'; wx.fillRect(0,84,128,8); wx.fillRect(0,40,128,4);
  wx.beginPath(); wx.arc(38,74,14,0,Math.PI*2); wx.fill(); wx.beginPath(); wx.arc(94,76,12,0,Math.PI*2); wx.fill();
  const warmMat = new THREE.MeshBasicMaterial({map:T.tex(wc.c), toneMapped:false, fog:false});
  for(const sx of [-1,1]){
    const p = new THREE.Mesh(G.plane, warmMat); p.position.set(-24 + sx*3.9, 2.1, -19 + 0.1); p.scale.set(4.2, 2.4, 1); scene.add(p);
    addBox(scene, SR.mat(0x2a1a12), -24 + sx*3.9, 3.45, -18.86, 4.5, 0.16, 0.2);
    addBox(scene, SR.mat(0x2a1a12), -24 + sx*3.9, 0.82, -18.86, 4.5, 0.16, 0.2);
  }
  // door
  const door = new THREE.Mesh(G.plane, SR.mat(0x5a3018, 0xffb060, 0.55)); door.position.set(-24, 1.55, -18.9); door.scale.set(1.7, 2.7, 1); scene.add(door);
  // awning (줄무늬 차양)
  addAwning(-24, 4.05, -18.86, 13.8, 0, '#9b2335', '#f4e9d8', 1.5);
  // sign
  addSign(scene, {x:-24, y:6.7, z:-18.86, w:11, h:2.9, ry:0, text:'명동칼국수', color:'#ffb454', sub:'SINCE 1966 · 손칼국수 · 고기만두', tw:768, th:192});
  // lantern row
  const lb = SR.matBasic(0xff5a4a, {fog:false});
  for(let i=0;i<7;i++){
    const lm = new THREE.Mesh(G.sphereLo, lb); lm.scale.set(0.2,0.25,0.2); lm.position.set(-29.5 + i*1.85, 4.75, -18.5); scene.add(lm);
    const gs = SR.glowSprite(T.glow('#ff6a4a'), 0xff6a4a, 0.9, 0.55); gs.position.copy(lm.position); scene.add(gs);
  }
  const pl = new THREE.PointLight(0xffb060, 1.5, 22, 2); pl.position.set(-24, 3.4, -16.2); scene.add(pl); W.lampCount++;
  // outdoor terrace tables
  for(const t of [[-28.4,-15.2],[-20.2,-14.6]]){
    addCyl(scene, SR.mat(0x4a2f1c), t[0], 0.72, t[1], 0.62, 0.08);
    addCyl(scene, SR.mat(0x1c1a20), t[0], 0.36, t[1], 0.07, 0.72);
    addCyl(scene, SR.mat(0x8a2a2a), t[0], 0.86, t[1], 0.16, 0.2);
    addCyl(scene, SR.mat(0x2a2a33), t[0]-0.9, 0.28, t[1], 0.24, 0.5);
    addCyl(scene, SR.mat(0x2a2a33), t[0]+0.9, 0.28, t[1], 0.24, 0.5);
  }
  addPortalVisual({id:'restaurant', x:-24, z:-17.4, r:2.7, color:'#ffb454', labelY:8.9, label:'명동칼국수', sub:'칼국수 · 만두 · 입장'});
}

/* ---------- 별빛카페 / 한빛부동산 / 갤러리 ---------- */
function buildInnerShops(){
  // 별빛카페
  const cafe = {x:-12.5, z:-26, w:7, d:10, h:7, style:'shop'};
  addBuilding(Object.assign({rx:1.5, rz:2, ry:1.6, roof:0x161320}, cafe));
  addSign(scene, {x:-12.5, y:5.3, z:-20.86, w:6.4, h:1.9, ry:0, text:'별빛카페', color:'#5ce1e6', sub:'COFFEE · DESSERT', tw:640, th:176});
  // warm window
  const win = new THREE.Mesh(G.plane, SR.mat(0xffd9a0, 0x6a4a18, 0.9)); win.position.set(-12.5, 1.9, -20.9); win.scale.set(4.4, 2.2, 1); scene.add(win);
  addBox(scene, SR.mat(0x231a28), -12.5, 3.2, -20.8, 4.8, 0.18, 0.25);
  const pl = new THREE.PointLight(0xffcf90, 1.0, 16, 2); pl.position.set(-12.5, 3.2, -18.6); scene.add(pl); W.lampCount++;
  addAwning(-12.5, 3.5, -20.9, 5.4, 0, '#1f8a94', '#f2efe6', 1.0);

  // 한빛부동산
  const b = {x:15, z:15, w:12, d:12, h:10, style:'office'};
  addBuilding(Object.assign({rx:2, rz:2, ry:1.8, roof:0x131522}, b));
  addSign(scene, {x:15, y:8.15, z:8.86, w:9.6, h:2.5, ry:Math.PI, text:'한빛부동산', color:'#5ce1e6', sub:'매매 · 전세 · 월세 · 모델하우스 투어', tw:768, th:192});
  const glass = new THREE.Mesh(G.plane, SR.mat(0xbfe9ff, 0x3a8aa8, 0.8)); glass.position.set(15, 2.1, 8.9); glass.scale.set(5.2, 2.7, 1); glass.rotation.y = Math.PI; scene.add(glass);
  addBox(scene, SR.mat(0x1d2330), 15, 3.6, 8.82, 5.6, 0.2, 0.25);
  const door = new THREE.Mesh(G.plane, SR.mat(0x2a4a60, 0x6ad4ff, 0.7)); door.position.set(15, 1.5, 8.86); door.scale.set(1.5, 2.7, 1); door.rotation.y = Math.PI; scene.add(door);
  addAwning(15, 3.78, 8.93, 6.6, Math.PI, '#2c8fb0', '#eef4f0', 1.1);
  addPortalVisual({id:'realty', x:15, z:7.3, r:2.7, color:'#5ce1e6', labelY:5.4, label:'한빛부동산', sub:'집 사기 · 모델하우스 투어'});

  // 트리마제 갤러리
  const g = {x:27, z:16, w:8, d:14, h:16, style:'glass'};
  addBuilding(Object.assign({rx:1.5, rz:2.5, ry:2.2, roof:0x101426, tint:0xcfe0ff}, g));
  addSign(scene, {x:27, y:13.6, z:8.88, w:7.4, h:2.0, ry:Math.PI, text:'트리마제 갤러리', color:'#ffd166', sub:'THE TRIMAGE', tw:640, th:160});
  addBox(scene, SR.mat(0x1c2233), 27, 1.0, 8.7, 6.6, 2.6, 0.5);
  const gwin = new THREE.Mesh(G.plane, SR.mat(0xffe2b0, 0x6a4a18, 0.9)); gwin.position.set(27, 2.4, 8.96); gwin.scale.set(5.6, 2.0, 1); gwin.rotation.y = Math.PI; scene.add(gwin);
  addAwning(27, 3.55, 8.98, 6.4, Math.PI, '#b8892a', '#16181f', 1.0);
}

/* ---------- 바깥 골목 건물들 ---------- */
function buildOuter(){
  const list = [
    // 북쪽 (앞면 z=-47)
    {x:-22, z:-52, w:16, d:10, h:46, style:'apartment', name:'한강자이 101동', color:'#ffe2a8', face:'S'},
    {x:-2,  z:-52, w:14, d:10, h:34, style:'office', name:'신명오피스', color:'#9fd4ff', face:'S'},
    {x:18,  z:-52, w:18, d:10, h:30, style:'glass', name:'명동타워', color:'#b9e2ff', face:'S'},
    // 남쪽 (앞면 z=47 → 북쪽 면)
    {x:-22, z:52, w:12, d:10, h:8,  style:'shop', name:'한강치킨', color:'#ffcf5a', face:'N'},
    {x:-7,  z:52, w:12, d:10, h:20, style:'brick', name:'성수 아트홀', color:'#ff9fc4', face:'N'},
    {x:6,   z:52, w:8,  d:10, h:26, style:'office', name:'성수 오피스', color:'#9fd4ff', face:'N'},
    {x:24,  z:52, w:16, d:10, h:58, style:'glass', name:'트리마제', color:'#ffd166', face:'N'},
    // 동쪽 (앞면 x=47 → 서쪽 면)
    {x:52, z:-28, w:10, d:16, h:28, style:'office', name:'명동 파이낸스', color:'#9fd4ff', face:'W'},
    {x:52, z:-10, w:10, d:14, h:40, style:'glass', name:'을지로 타워', color:'#b9e2ff', face:'W'},
    {x:52, z:8,   w:10, d:14, h:24, style:'brick', name:'신신 호텔', color:'#ffd166', face:'W'},
    {x:52, z:26,  w:10, d:16, h:34, style:'apartment', name:'성수 리버뷰', color:'#ffe2a8', face:'W'},
    // 서쪽 (앞면 x=-47 → 동쪽 면)
    {x:-52, z:-28, w:10, d:16, h:32, style:'apartment', name:'포일 랜드마크', color:'#ffe2a8', face:'E'},
    {x:-52, z:-10, w:10, d:14, h:22, style:'brick', name:'인덕원 빌딩', color:'#ffb454', face:'E'},
    {x:-52, z:8,   w:10, d:16, h:40, style:'glass', name:'관양 타워', color:'#5ce1e6', face:'E'},
    {x:-52, z:26,  w:10, d:14, h:26, style:'office', name:'평촌 비즈', color:'#9fd4ff', face:'E'}
  ];
  for(const b of list){
    addBuilding(b);
    const f = facePos(b, b.face, 0.1);
    const sw = Math.min(f.span*0.72, b.name.length*1.45 + 1.4);
    addSign(scene, {x:f.x, y:b.h - 2.6, z:f.z, w:sw, h:sw*0.24, ry:f.ry, text:b.name, color:b.color, tw:640, th:160, size:96, glow:true});
    // ground floor shop glow on some
    if(b.style==='shop' || b.name==='한강치킨'){
      const p = new THREE.Mesh(G.plane, SR.mat(0xffd9a0, 0x6a4a18, 0.95)); p.position.set(f.x + Math.sin(f.ry)*0.06, 1.9, f.z + Math.cos(f.ry)*0.06); p.scale.set(f.span*0.62, 2.0, 1); p.rotation.y = f.ry; scene.add(p);
      addSign(scene, {x:f.x + Math.sin(f.ry)*0.3, y:4.6, z:f.z + Math.cos(f.ry)*0.3, w:Math.min(f.span*0.7, 7), h:1.5, ry:f.ry, text:'한강 치킨', color:'#ffcf5a', tw:512, th:140, glow:true});
      addAwning(f.x + Math.sin(f.ry)*0.1, 3.75, f.z + Math.cos(f.ry)*0.1, Math.min(f.span*0.7, 8.2), f.ry, '#a8322a', '#f6e7c6', 1.1);
    }
  }
  // 트리마제 crown neon
  addSign(scene, {x:24, y:54.5, z:46.8, w:13, h:2.8, ry:Math.PI, text:'TRIMAGE', color:'#ffd166', sub:'성수 트리마제', tw:768, th:176});
}

/* ---------- 가로등 ---------- */
function addLamp(x, z, dirX, dirZ){
  const poleMat = SR.mat(0x1c2030);
  addCyl(scene, poleMat, x, 2.8, z, 0.085, 5.6);
  const armX = x + dirX*1.15, armZ = z + dirZ*1.15;
  const arm = addBox(scene, poleMat, (x+armX)/2, 5.55, (z+armZ)/2, dirX ? 1.2 : 0.1, 0.09, dirZ ? 1.2 : 0.1);
  const bulbX = x + dirX*2.0, bulbZ = z + dirZ*2.0;
  addBox(scene, SR.matBasic(0xfff0c8, {fog:false}), bulbX, 5.46, bulbZ, 0.5, 0.1, 0.26);
  const gl = SR.glowSprite(T.glow('#ffe6b0'), 0xffe6b0, 2.6, 0.62); gl.position.set(bulbX, 5.35, bulbZ); scene.add(gl);
  const pool = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:T.pool('#ffdca0'), color:0xffdca0, transparent:true, opacity:0.5, depthWrite:false, blending:THREE.AdditiveBlending, fog:false}));
  pool.rotation.x = -Math.PI/2; pool.position.set(bulbX, 0.07, bulbZ); pool.scale.set(10.5, 10.5, 1); scene.add(pool);
}
function buildLamps(){
  for(const rx of D.roads){
    for(const z of [-20, 20]){
      addLamp(rx - 7.4, z, 1, 0); addLamp(rx + 7.4, z, -1, 0);
    }
  }
  for(const rz of D.roads){
    for(const x of [-20, 20]){
      addLamp(x, rz - 7.4, 0, 1); addLamp(x, rz + 7.4, 0, -1);
    }
  }
}

/* ---------- 광장 & 크리스마스 트리 ---------- */
function buildPlaza(){
  // 광장 바닥
  const floor = new THREE.Mesh(G.plane, new THREE.MeshLambertMaterial({map:(()=>{ const t = T.paving().clone(); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(8,8); t.needsUpdate=true; return t; })(), color:0x9b8fb8}));
  floor.rotation.x = -Math.PI/2; floor.position.set(-20, 0.165, 20); floor.scale.set(27.6, 27.6, 1); scene.add(floor);
  // 트리 주변 원형 무대
  const stage = new THREE.Mesh(G.cyl, SR.mat(0x2c2440, 0x1a1030, 0.7)); stage.scale.set(9, 0.12, 9); stage.position.set(-20, 0.2, 17.5); scene.add(stage);
  const rim = new THREE.Mesh(G.torus, SR.matBasic(0xffd166, {fog:false})); rim.rotation.x = Math.PI/2; rim.scale.set(9, 9, 3); rim.position.set(-20, 0.3, 17.5); scene.add(rim);

  const tx = -20, tz = 17.5;
  // trunk
  addCyl(scene, SR.mat(0x3a2416), tx, 1.7, tz, 0.85, 3.2);
  // cones
  const green = SR.mat(0x0c3f2b, 0x03170e, 1);
  const layers = [[5.2, 5.8, 4.6],[7.9, 4.9, 4.2],[10.4, 3.9, 3.8],[12.6, 2.9, 3.4],[14.6, 1.9, 3.0]];
  for(const l of layers){
    const c = new THREE.Mesh(G.cone, green); c.position.set(tx, l[0], tz); c.scale.set(l[1], l[2], l[1]); scene.add(c);
  }
  // ornament instanced
  const palette = ['#ff4d6d','#ffd166','#5ce1e6','#ffffff','#b197fc','#ff9f1c'];
  const oGeo = new THREE.SphereGeometry(0.22, 8, 6);
  const oMesh = new THREE.InstancedMesh(oGeo, new THREE.MeshBasicMaterial({color:0xffffff, toneMapped:false, fog:false}), 84);
  let oi = 0;
  for(let i=0;i<84;i++){
    const l = layers[i % layers.length];
    const frac = Math.random();
    const rr = l[1] * (1 - frac*0.88) + 0.12;
    const ang = Math.random()*Math.PI*2;
    dummy.position.set(tx + Math.cos(ang)*rr, l[0] - l[2]/2 + frac*l[2], tz + Math.sin(ang)*rr);
    dummy.scale.set(1,1,1); dummy.updateMatrix();
    oMesh.setMatrixAt(oi, dummy.matrix); oMesh.setColorAt(oi, col.set(palette[i % palette.length])); oi++;
  }
  oMesh.instanceMatrix.needsUpdate = true; if(oMesh.instanceColor) oMesh.instanceColor.needsUpdate = true;
  scene.add(oMesh);
  // spiral fairy lights
  const fGeo = new THREE.SphereGeometry(0.085, 6, 4);
  const fMesh = new THREE.InstancedMesh(fGeo, new THREE.MeshBasicMaterial({color:0xffffff, toneMapped:false, fog:false}), 190);
  for(let i=0;i<190;i++){
    const t = i/190;
    const y = 3.1 + t*12.0;
    const rr = 6.0*(1-t) + 0.55 + Math.sin(t*40)*0.15;
    const ang = t*Math.PI*2*7.5;
    dummy.position.set(tx + Math.cos(ang)*rr, y, tz + Math.sin(ang)*rr);
    dummy.scale.set(1,1,1); dummy.updateMatrix();
    fMesh.setMatrixAt(i, dummy.matrix);
    fMesh.setColorAt(i, col.set(i%3===0 ? '#ffe9a8' : i%3===1 ? '#ffb3cf' : '#a8ecff'));
  }
  fMesh.instanceMatrix.needsUpdate = true; if(fMesh.instanceColor) fMesh.instanceColor.needsUpdate = true;
  scene.add(fMesh);
  // star
  const star = new THREE.Mesh(G.octa, new THREE.MeshBasicMaterial({color:0xffe066, toneMapped:false, fog:false}));
  star.position.set(tx, 16.6, tz); star.scale.set(0.85, 1.25, 0.85); scene.add(star);
  const starGlow = SR.glowSprite(T.glow('#ffe066'), 0xffe066, 8, 0.95); starGlow.position.set(tx, 16.6, tz); scene.add(starGlow);
  const treeLight = new THREE.PointLight(0xffd166, 2.0, 40, 2); treeLight.position.set(tx, 11, tz + 2); scene.add(treeLight); W.lampCount++;
  addCollider(tx, tz, 2.4, 2.4);

  // gifts around base
  const giftCols = [0xff4d6d, 0xffd166, 0x5ce1e6, 0xb197fc, 0x5ee6a8, 0xff9f1c];
  for(let i=0;i<9;i++){
    const ang = i/9*Math.PI*2 + 0.3;
    const rr = 6.9 + (i%2)*0.7;
    const s = 0.7 + (i%3)*0.25;
    const gx = tx + Math.cos(ang)*rr, gz = tz + Math.sin(ang)*rr;
    const c = giftCols[i % giftCols.length];
    addBox(scene, SR.mat(c, c, 0.12), gx, 0.25 + s/2, gz, s, s, s, ang);
    addBox(scene, SR.mat(0xfff4d0, 0xfff4d0, 0.4), gx, 0.25 + s/2, gz, s*1.04, s*0.16, s*1.04, ang);
    addBox(scene, SR.mat(0xfff4d0, 0xfff4d0, 0.4), gx, 0.25 + s/2, gz, s*0.16, s*1.04, s*1.04, ang);
  }

  // snowman
  const sx = -11.5, sz = 12.5;
  const snow = SR.mat(0xeef4ff, 0x334466, 0.35);
  const b1 = new THREE.Mesh(G.sphere, snow); b1.scale.set(0.62,0.62,0.62); b1.position.set(sx,0.85,sz); scene.add(b1);
  const b2 = new THREE.Mesh(G.sphere, snow); b2.scale.set(0.46,0.46,0.46); b2.position.set(sx,1.62,sz); scene.add(b2);
  const b3 = new THREE.Mesh(G.sphere, snow); b3.scale.set(0.33,0.33,0.33); b3.position.set(sx,2.16,sz); scene.add(b3);
  addCyl(scene, SR.mat(0xff8a1c), sx, 2.14, sz+0.36, 0.055, 0.34, Math.PI/2);
  addBox(scene, SR.mat(0x1a1a22), sx, 2.42, sz, 0.5, 0.06, 0.5);
  addBox(scene, SR.mat(0x1a1a22), sx, 2.62, sz, 0.3, 0.36, 0.3);
  const scarf = new THREE.Mesh(G.torus, SR.mat(0xff4d6d, 0x661020, 0.3)); scarf.rotation.x = Math.PI/2; scarf.scale.set(0.36, 0.36, 2); scarf.position.set(sx, 1.88, sz); scene.add(scarf);

  // market huts (남쪽 진입로 → 트리 시야를 가리지 않게 양옆 배치)
  buildHut(-29.6, 27.4, '#ff6b9d', '케이크하우스', Math.atan2(-20-(-29.6), 17.5-27.4));
  buildHut(-29.6, 15.0, '#ffb454', '핫초코', Math.atan2(-20-(-29.6), 17.5-15.0));
  buildHut(-10.4, 27.4, '#5ce1e6', '마켓', Math.atan2(-20-(-10.4), 17.5-27.4));

  // benches + festive poles
  for(const b of [[-24.5, 12.2, 0],[-15.5, 12.2, 0],[-18.6, 29.2, Math.PI/2]]){
    addBox(scene, SR.mat(0x3d2b1e), b[0], 0.6, b[1], 2.2, 0.12, 0.6, b[2]);
    addBox(scene, SR.mat(0x3d2b1e), b[0], 0.95, b[1] - Math.cos(b[2])*0.26, 2.2, 0.5, 0.1, b[2]);
  }
  const fcols = ['#ffd166','#ff6b9d','#5ce1e6','#b197fc'];
  for(let i=0;i<8;i++){
    const ang = i/8*Math.PI*2 + 0.4;
    const px = -20 + Math.cos(ang)*12.8, pz = 20 + Math.sin(ang)*12.8;
    addCyl(scene, SR.mat(0x252a3a), px, 2.1, pz, 0.06, 4.2);
    const c = fcols[i%4];
    const gsp = SR.glowSprite(T.glow(c), new THREE.Color(c).getHex(), 1.6, 0.85); gsp.position.set(px, 4.3, pz); scene.add(gsp);
  }
}
function buildHut(x, z, color, text, ry){
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  const wood = SR.mat(0x4a3322);
  addBox(g, wood, 0, 1.3, 0, 4.2, 2.6, 3.2);
  // roof (4-sided cone rotated)
  const rc = T.cnv(128,128); const rx = rc.x;
  for(let i=0;i<8;i++){ rx.fillStyle = i%2 ? '#f2f2f2' : color; rx.fillRect(i*16, 0, 16, 128); }
  const roofMat = new THREE.MeshLambertMaterial({map:T.tex(rc.c), emissive:0xffffff, emissiveMap:T.tex(rc.c), emissiveIntensity:0.35});
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.3, 1.5, 4), roofMat); roof.position.set(0, 3.3, 0); roof.rotation.y = Math.PI/4; g.add(roof);
  // serving window (front +z)
  const win = new THREE.Mesh(G.plane, SR.matBasic(0xfff0c8, {fog:false})); win.position.set(0, 1.55, 1.62); win.scale.set(3.0, 1.1, 1); g.add(win);
  addBox(g, SR.mat(0x2c1e14), 0, 0.98, 1.75, 3.4, 0.12, 0.4);
  // goods
  const goods = [0xff6b9d, 0xffd166, 0x8a5a3a, 0xfff4e0];
  for(let i=0;i<5;i++) addBox(g, SR.mat(goods[i%4]), -1.2 + i*0.6, 1.22, 1.8, 0.32, 0.28, 0.28);
  // string bulbs
  for(let i=0;i<5;i++){
    const gl = SR.glowSprite(T.glow(i%2?'#ffe9a8':'#ff9fc4'), i%2?0xffe9a8:0xff9fc4, 0.62, 0.9); gl.position.set(-2.0 + i*1.0, 2.72, 1.66); g.add(gl);
  }
  // sign facing front
  const tex = T.neon(text, {color:color, w:512, h:150, size:84});
  const sign = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:tex, transparent:true, depthWrite:false, toneMapped:false, fog:false, side:THREE.DoubleSide}));
  sign.position.set(0, 4.35, 0.3); sign.scale.set(4.2, 1.3, 1); g.add(sign);
  // collider (axis aligned approx)
  addCollider(x, z, 4.6, 4.6);
}

/* ---------- 도로 마킹 ---------- */
function buildRoads(){
  const asphalt = T.asphalt();
  const rough = T.asphaltRough();
  const mkWet = (rx, ry)=> new THREE.MeshStandardMaterial({
    map: texRepeat(asphalt, rx, ry), roughnessMap: texRepeat(rough, rx, ry),
    color:0xb6c2ee, roughness:0.6, metalness:0.42, envMapIntensity:1.9
  });
  const roadMat = mkWet(3, 26);
  const roadMatH = mkWet(26, 3);
  const len = 112;
  for(const r of D.roads){
    const v = new THREE.Mesh(G.plane, roadMat); v.rotation.x = -Math.PI/2; v.position.set(r, 0.02, 0); v.scale.set(12, len, 1); scene.add(v);
    const h = new THREE.Mesh(G.plane, roadMatH); h.rotation.x = -Math.PI/2; h.position.set(0, 0.021, r); h.scale.set(len, 12, 1); scene.add(h);
  }
  // intersections cover (y slightly above)
  const interMat = mkWet(2, 2);
  for(const ix of D.roads) for(const iz of D.roads){
    const p = new THREE.Mesh(G.plane, interMat); p.rotation.x = -Math.PI/2; p.position.set(ix, 0.03, iz); p.scale.set(12, 12, 1); scene.add(p);
  }
  // ---- 웅덩이 (거울 같은 반사면) ----
  const puddleMat = new THREE.MeshStandardMaterial({color:0x9db2e6, roughness:0.03, metalness:0.95, envMapIntensity:2.4, transparent:true, opacity:0.86, alphaMap:T.softMask(), depthWrite:false});
  const puddles = [
    [-38.6, 4, 2.8, 1.2, 0.4], [-41.8, -10, 1.8, 0.9, -0.5], [-39.2, 22, 2.4, 1.1, 0.2], [-40.8, 34, 2.0, 0.8, 0.9], [-42, -26, 2.2, 1.0, 0.1],
    [2.4, 10, 2.6, 1.2, -0.3], [-2.2, -12, 2.2, 1.0, 0.5], [1.2, 30, 2.8, 1.3, 0.2], [-3, -30, 2.0, 0.9, -0.6], [3.4, 44, 2.2, 1.0, 0.1], [-1.8, 20, 1.7, 0.8, 0.7],
    [38.4, -14, 2.4, 1.1, 0.3], [41.6, 12, 2.6, 1.2, -0.4], [39.4, 32, 2.0, 0.9, 0.2],
    [-20, -38.6, 2.4, 1.0, 0.1], [14, -41.6, 2.6, 1.1, -0.2], [30, -39, 2.2, 0.9, 0.4],
    [-28, 1.8, 2.4, 1.1, 0.3], [24, -2.2, 2.8, 1.2, -0.2], [-8, 0.8, 2.0, 0.9, 0.6], [36, 2.4, 2.2, 1.0, 0.1],
    [-20, 38.4, 2.4, 1.0, 0.2], [10, 41.8, 2.6, 1.1, -0.4], [32, 38.8, 2.0, 0.9, 0.3]
  ];
  const pColors = ['#ff7eb6','#ffd166','#5ce1e6','#ffb454','#b197fc','#ff9f1c'];
  for(let pi=0; pi<puddles.length; pi++){
    const pd = puddles[pi];
    const m = new THREE.Mesh(G.circle, puddleMat);
    m.rotation.set(-Math.PI/2, 0, pd[4]); m.position.set(pd[0], 0.043, pd[1]); m.scale.set(pd[2], pd[3], 1); m.renderOrder = 1; scene.add(m);
    // 웅덩이 위 네온 반사(발광 풀)
    const pc = pColors[pi % pColors.length];
    const gm = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:T.pool(pc), color:new THREE.Color(pc).getHex(), transparent:true, opacity:0.3, depthWrite:false, blending:THREE.AdditiveBlending, fog:false}));
    gm.rotation.set(-Math.PI/2, 0, pd[4] + 0.4); gm.position.set(pd[0], 0.046, pd[1]); gm.scale.set(pd[2]*2.0, pd[3]*1.9, 1); gm.renderOrder = 2; scene.add(gm);
  }
  // ---- 젖은 노면 네온 반사 데칼 ----
  const wetGlow = (x, z, w, d, color, op, rot)=>{
    const m = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:T.pool(color), color:new THREE.Color(color).getHex(), transparent:true, opacity:(op==null?0.2:op)*1.7, depthWrite:false, blending:THREE.AdditiveBlending, fog:false}));
    m.rotation.set(-Math.PI/2, 0, rot||0); m.position.set(x, 0.047, z); m.scale.set(w, d, 1); m.renderOrder = 2; scene.add(m); return m;
  };
  wetGlow(20, -5.2, 12, 6.5, '#ff4d8d', 0.15);
  wetGlow(20, -2.2, 9, 5.5, '#ffd166', 0.2);
  wetGlow(13.5, -3.5, 5, 4.2, '#ffb454', 0.14);
  wetGlow(26.5, -3.5, 5, 4.2, '#ff6b9d', 0.14);
  wetGlow(-24, -13.5, 9.5, 5.5, '#ff9f4a', 0.2);
  wetGlow(-29, -12, 4, 4, '#ffb454', 0.13);
  wetGlow(-19, -12, 4, 4, '#ffb454', 0.13);
  wetGlow(-12.5, -17.2, 5.2, 3.6, '#5ce1e6', 0.15);
  wetGlow(15, 4.4, 6.4, 4.2, '#5ce1e6', 0.15);
  wetGlow(27, 5.4, 5.8, 4.0, '#ffd166', 0.15);
  wetGlow(-20, 10.2, 12, 5.4, '#ff6b9d', 0.12);
  wetGlow(-14, 11.5, 5, 4, '#ffd166', 0.12);
  wetGlow(-26, 11.5, 5, 4, '#5ce1e6', 0.12);
  wetGlow(24, 43.8, 9, 4.4, '#ffd166', 0.14);
  wetGlow(-22, 44.6, 7, 4.2, '#ffcf5a', 0.13);
  wetGlow(-40, -20, 5.5, 9, '#ffdca0', 0.16);
  wetGlow(0, 20, 5.5, 9, '#ffdca0', 0.16);
  wetGlow(40, -20, 5.5, 9, '#ffdca0', 0.16);
  wetGlow(-20, 40, 9, 5.5, '#ffdca0', 0.16);
  wetGlow(20, -40, 9, 5.5, '#ffdca0', 0.16);
  // 간판 반사 빛기둥 (네온이 젖은 노면에 길게 늘어나는 느낌)
  wetGlow(20, -4.6, 2.2, 8.5, '#ffd166', 0.26, 0); wetGlow(18.4, -4.2, 1.4, 7.6, '#ff6b9d', 0.22, 0); wetGlow(21.7, -4.2, 1.5, 7.6, '#ff6b9d', 0.2, 0);
  wetGlow(-24, -12.8, 2.6, 8.0, '#ffb454', 0.28, 0); wetGlow(-27.4, -12.4, 1.4, 7.0, '#ffb454', 0.2, 0);
  wetGlow(-12.5, -16.4, 1.5, 6.2, '#5ce1e6', 0.24, 0);
  wetGlow(15, 4.0, 1.7, 5.8, '#5ce1e6', 0.24, 0);
  wetGlow(27, 5.0, 1.6, 5.6, '#ffd166', 0.22, 0);
  wetGlow(-22, 43.4, 1.8, 6.4, '#ffcf5a', 0.24, 0);
  wetGlow(24, 42.8, 2.0, 6.8, '#ffd166', 0.22, 0);

  // dashed center lines (instanced)
  const dashMat = SR.matBasic(0xd8d0b0, {fog:false});
  const dashGeo = new THREE.PlaneGeometry(0.16, 2.2); dashGeo.rotateX(-Math.PI/2);
  const dashes = [];
  for(const r of D.roads){
    for(let s=-52; s<=52; s+=5.2){
      if(D.roads.some(ix=>Math.abs(s-ix) < 9)) continue;
      dashes.push([r, s, 0]);      // vertical road: dash along z
      dashes.push([s, r, Math.PI/2]); // horizontal
    }
  }
  const dMesh = new THREE.InstancedMesh(dashGeo, dashMat, dashes.length);
  dashes.forEach((d,i)=>{ dummy.position.set(d[0], 0.045, d[1]); dummy.rotation.set(0, d[2], 0); dummy.scale.set(1,1,1); dummy.updateMatrix(); dMesh.setMatrixAt(i, dummy.matrix); });
  dMesh.instanceMatrix.needsUpdate = true; scene.add(dMesh);

  // crosswalks + stop lines
  const cwMat = SR.matBasic(0xdfe6ff, {fog:false});
  const cwGeo = new THREE.PlaneGeometry(0.62, 3.0); cwGeo.rotateX(-Math.PI/2);
  const cwList = [];
  const slGeo = new THREE.PlaneGeometry(5.2, 0.36); slGeo.rotateX(-Math.PI/2);
  const slList = [];
  for(const ix of D.roads) for(const iz of D.roads){
    // vertical road crossings (north & south approaches): stripes spread along x
    for(const sz of [-1, 1]){
      for(let k=-5; k<=5; k+=2.15) cwList.push([ix + k, iz + sz*7.9, 0]);
      slList.push([ix - sz*2.75, iz + sz*9.9, 0]); // stop line right lane
    }
    for(const sx of [-1, 1]){
      for(let k=-5; k<=5; k+=2.15) cwList.push([ix + sx*7.9, iz + k, Math.PI/2]);
      slList.push([ix + sx*9.9, iz + sx*2.75, Math.PI/2]);
    }
  }
  const cwMesh = new THREE.InstancedMesh(cwGeo, cwMat, cwList.length);
  cwList.forEach((d,i)=>{ dummy.position.set(d[0], 0.05, d[1]); dummy.rotation.set(0, d[2], 0); dummy.scale.set(1,1,1); dummy.updateMatrix(); cwMesh.setMatrixAt(i, dummy.matrix); });
  cwMesh.instanceMatrix.needsUpdate = true; scene.add(cwMesh);
  const slMesh = new THREE.InstancedMesh(slGeo, cwMat, slList.length);
  slList.forEach((d,i)=>{ dummy.position.set(d[0], 0.052, d[1]); dummy.rotation.set(0, d[2], 0); dummy.scale.set(1,1,1); dummy.updateMatrix(); slMesh.setMatrixAt(i, dummy.matrix); });
  slMesh.instanceMatrix.needsUpdate = true; scene.add(slMesh);

  // sidewalks (4 inner blocks) + outer strips — 약간 젖은 보도면 반사
  const pav = T.paving();
  const blockPav = new THREE.MeshStandardMaterial({map:texRepeat(pav, 7, 7), color:0xc9cfe4, roughness:0.6, metalness:0.34, envMapIntensity:1.0});
  for(const cx of [-20, 20]) for(const cz of [-20, 20]){
    if(cx < 0 && cz > 0) continue; // plaza has own floor
    const b = new THREE.Mesh(G.box, blockPav); b.position.set(cx, 0.08, cz); b.scale.set(28, 0.16, 28); scene.add(b);
  }
  const stripMat = new THREE.MeshStandardMaterial({map:texRepeat(pav, 24, 1), color:0xb9c0d8, roughness:0.62, metalness:0.3, envMapIntensity:0.9});
  const strips = [[0,-46.4,100,1.2],[0,46.4,100,1.2],[-46.4,0,1.2,100],[46.4,0,1.2,100]];
  for(const s of strips){ const b = new THREE.Mesh(G.box, stripMat); b.position.set(s[0], 0.08, s[1]); b.scale.set(s[2], 0.16, s[3]); scene.add(b); }
  // ---- 보도 연석(커브) — 턱을 또렷하게 ----
  const curbMat = SR.mat(0x7c86a8, 0x161d3a, 0.5);
  const curbGlow = SR.mat(0x8f9ac2, 0x27305c, 0.6);
  for(const cx of [-20, 20]) for(const cz of [-20, 20]){
    if(cx < 0 && cz > 0) continue;
    const h = 14.05;
    addBox(scene, curbMat, cx, 0.085, cz - h, 28.5, 0.17, 0.34);
    addBox(scene, curbMat, cx, 0.085, cz + h, 28.5, 0.17, 0.34);
    addBox(scene, curbMat, cx - h, 0.085, cz, 0.34, 0.17, 28.5);
    addBox(scene, curbMat, cx + h, 0.085, cz, 0.34, 0.17, 28.5);
    // thin reflective edge line on the road-facing edge
    addBox(scene, curbGlow, cx, 0.172, cz - h, 28.5, 0.012, 0.05);
    addBox(scene, curbGlow, cx, 0.172, cz + h, 28.5, 0.012, 0.05);
    addBox(scene, curbGlow, cx - h, 0.172, cz, 0.05, 0.012, 28.5);
    addBox(scene, curbGlow, cx + h, 0.172, cz, 0.05, 0.012, 28.5);
  }
  // SW block sidewalk ring (plaza extends to edges)
  const ring = new THREE.Mesh(G.box, blockPav); ring.position.set(-20, 0.07, 20); ring.scale.set(28, 0.14, 28); scene.add(ring);
}

/* ---------- 신호등 ---------- */
const SIG = {
  onR:new THREE.MeshBasicMaterial({color:0xff3048, fog:false, toneMapped:false}), offR:new THREE.MeshBasicMaterial({color:0x1f0609, fog:false}),
  onY:new THREE.MeshBasicMaterial({color:0xffc531, fog:false, toneMapped:false}), offY:new THREE.MeshBasicMaterial({color:0x1f1704, fog:false}),
  onG:new THREE.MeshBasicMaterial({color:0x3dff8a, fog:false, toneMapped:false}), offG:new THREE.MeshBasicMaterial({color:0x061a0e, fog:false})
};
function sigOffset(ix, iz){ return ((((ix+40)/40)*3 + ((iz+40)/40)*5) % 7 + 7) % 7; }
W.signalAt = function(ix, iz, axis, t){
  const cyc = 26, p = (((t + sigOffset(ix,iz)) % cyc) + cyc) % cyc;
  if(axis === 'NS'){
    if(p < 10) return 'green';
    if(p < 12) return 'yellow';
    return 'red';
  } else {
    if(p >= 12 && p < 22) return 'green';
    if(p >= 22 && p < 24) return 'yellow';
    return 'red';
  }
};
/* 현재 위치가 교차로 안이면 {ix, iz, key, state} 반환 */
W.signalAtPos = function(x, z, axis, t){
  let ix = null, iz = null, best = 99;
  for(const r of D.roads){ const d = Math.abs(x - r); if(d < best){ best = d; ix = r; } }
  if(best > D.roadHalf + 1.2) return null;
  best = 99;
  for(const r of D.roads){ const d = Math.abs(z - r); if(d < best){ best = d; iz = r; } }
  if(best > D.roadHalf + 1.2) return null;
  return {ix:ix, iz:iz, key:ix+','+iz, state:W.signalAt(ix, iz, axis, t)};
};
function buildSignals(){
  const poleMat = SR.mat(0x20242f);
  for(const ix of D.roads) for(const iz of D.roads){
    // 4 corner poles
    for(const sx of [-1,1]) for(const sz of [-1,1]) addCyl(scene, poleMat, ix + sx*7.4, 2.8, iz + sz*7.4, 0.09, 5.6);
    // heads: [x, z, ry, axis]
    const defs = [
      [ix + 3.2, iz + 7.0, 0, 'NS', ix + 7.4, iz + 7.4, -1, -1],
      [ix - 3.2, iz - 7.0, Math.PI, 'NS', ix - 7.4, iz - 7.4, 1, 1],
      [ix - 7.0, iz + 3.2, -Math.PI/2, 'EW', ix - 7.4, iz + 7.4, 1, -1],
      [ix + 7.0, iz - 3.2, Math.PI/2, 'EW', ix + 7.4, iz - 7.4, -1, 1]
    ];
    for(const d of defs){
      addBox(scene, poleMat, (d[4]+d[0])/2, 5.7, (d[5]+d[1])/2, Math.abs(d[0]-d[4])+0.12, 0.1, Math.abs(d[1]-d[5])+0.12);
      const hg = new THREE.Group(); hg.position.set(d[0], 4.85, d[1]); hg.rotation.y = d[2]; scene.add(hg);
      addBox(hg, SR.mat(0x0d1018), 0, 0, 0, 0.46, 1.2, 0.28);
      const bulbs = {};
      const names = ['r','y','g'], ys = [0.36, 0, -0.36];
      for(let k=0;k<3;k++){
        const bm = new THREE.Mesh(G.circle, SIG.offR);
        bm.scale.set(0.155, 0.155, 1); bm.position.set(0, ys[k], 0.15); hg.add(bm); bulbs[names[k]] = bm;
      }
      W.sigHeads.push({ix:ix, iz:iz, axis:d[3], bulbs:bulbs});
    }
  }
}
function updateSignals(t){
  for(const h of W.sigHeads){
    const st = W.signalAt(h.ix, h.iz, h.axis, t);
    h.bulbs.r.material = st==='red' ? SIG.onR : SIG.offR;
    h.bulbs.y.material = st==='yellow' ? SIG.onY : SIG.offY;
    h.bulbs.g.material = st==='green' ? SIG.onG : SIG.offG;
  }
}

/* ---------- NPC 차량 ---------- */
function buildCars(){
  const defs = [
    {axis:'z', line:-40, dir:-1, s:12, color:0xc9ced8, cruise:8.2},
    {axis:'z', line:-40, dir:1,  s:-24, color:0x8a2a35, cruise:7.8},
    {axis:'z', line:0,   dir:-1, s:-16, color:0xf2b632, cruise:8.4, taxi:true},
    {axis:'z', line:0,   dir:1,  s:30, color:0x2a3f66, cruise:8.0},
    {axis:'z', line:40,  dir:-1, s:34, color:0xdfe3ea, cruise:8.6},
    {axis:'z', line:40,  dir:1,  s:-10, color:0x1d2a22, cruise:7.6},
    {axis:'x', line:-40, dir:1,  s:-14, color:0x3a4a6a, cruise:8.2},
    {axis:'x', line:-40, dir:-1, s:22, color:0xcfd3dd, cruise:8.0},
    {axis:'x', line:0,   dir:1,  s:-32, color:0x7a1f2b, cruise:8.4},
    {axis:'x', line:0,   dir:-1, s:8, color:0xf2b632, cruise:8.0, taxi:true},
    {axis:'x', line:40,  dir:1,  s:26, color:0x2e4a3a, cruise:8.2},
    {axis:'x', line:40,  dir:-1, s:-20, color:0xd8dce6, cruise:7.8}
  ];
  for(const d of defs){
    const g = A.buildCar(d.color, d.taxi); scene.add(g);
    W.cars.push({g:g, axis:d.axis, line:d.line, dir:d.dir, s:d.s, v:d.cruise*0.6, cruise:d.cruise});
  }
}
function updateCars(dt, t){
  for(const c of W.cars){
    let next = null;
    if(c.dir > 0){ for(const r of D.roads){ if(r > c.s + 7){ next = r; break; } } }
    else { for(let k=D.roads.length-1; k>=0; k--){ if(D.roads[k] < c.s - 7){ next = D.roads[k]; break; } } }
    let target = c.cruise;
    if(next != null){
      const ix = c.axis==='z' ? c.line : next;
      const iz = c.axis==='z' ? next : c.line;
      const st = W.signalAt(ix, iz, c.axis==='z' ? 'NS' : 'EW', t);
      const stopS = next - c.dir*9.8;
      const gap = (stopS - c.s) * c.dir;
      if((st==='red' || st==='yellow') && gap > -1.2){
        target = Math.max(0, Math.min(c.cruise, gap * 1.15));
      }
    }
    c.v = U.damp(c.v, target, target < c.v ? 3.2 : 1.5, dt);
    c.s += c.dir * c.v * dt;
    if(c.s > 55){ c.s = -55; }
    if(c.s < -55){ c.s = 55; }
    let px, pz, ry;
    if(c.axis==='z'){ px = c.line - c.dir*2.25; pz = c.s; ry = c.dir > 0 ? 0 : Math.PI; }
    else { px = c.s; pz = c.line + c.dir*2.25; ry = c.dir > 0 ? Math.PI/2 : -Math.PI/2; }
    c.g.position.set(px, 0, pz); c.g.rotation.y = ry;
  }
}

/* ---------- 보행자 ---------- */
function buildPeds(){
  const coats = [0xd94f5c, 0x3f7cac, 0xe8c26a, 0x5a9e7a, 0x8a6bbf, 0xc47a4a, 0x4a4f6a, 0xbf5a8a];
  const pants = [0x20242e, 0x2a3a55, 0x3a3a42, 0x2a2a30];
  const blocks = [[-20,-20],[20,-20],[20,20],[-20,20]];
  blocks.forEach((b, bi)=>{
    for(let k=0;k<2;k++){
      const g = A.buildPed(U.pick(coats), U.pick(pants)); scene.add(g);
      const half = 12.2;
      W.peds.push({g:g, cx:b[0], cz:b[1], half:half, side:(bi+k)%4, s:U.rand(0, half*8), dir:Math.random()<0.5?1:-1, speed:U.rand(1.0,1.5), phase:Math.random()*6});
    }
  });
}
function updatePeds(dt, t){
  for(const p of W.peds){
    const h = p.half; // half width of loop
    p.s += p.dir * p.speed * dt;
    const per = h*8; if(p.s > per) p.s -= per; if(p.s < 0) p.s += per;
    // perimeter of square centered (cx,cz) from (-h,-h) clockwise
    let x, z, ry; let s = p.s;
    if(s < h*2){ x = p.cx - h + s; z = p.cz - h; ry = Math.PI/2; }
    else if(s < h*4){ s -= h*2; x = p.cx + h; z = p.cz - h + s; ry = 0; }
    else if(s < h*6){ s -= h*4; x = p.cx + h - s; z = p.cz + h; ry = -Math.PI/2; }
    else { s -= h*6; x = p.cx - h; z = p.cz + h - s; ry = Math.PI; }
    if(p.dir < 0) ry += Math.PI;
    p.g.position.set(x, 0.16, z); p.g.rotation.y = ry;
    const legs = p.g.userData.legs;
    p.phase += dt * p.speed * 3.6;
    legs[0].rotation.x = Math.sin(p.phase)*0.55; legs[1].rotation.x = -Math.sin(p.phase)*0.55;
    p.g.position.y = 0.16 + Math.abs(Math.sin(p.phase))*0.03;
  }
}

/* ---------- 눈 ---------- */
let snow, snowVel;
function buildSnow(){
  const N = 1500;
  const pos = new Float32Array(N*3);
  snowVel = new Float32Array(N*2);
  for(let i=0;i<N;i++){
    pos[i*3] = U.rand(-36,36); pos[i*3+1] = U.rand(0,28); pos[i*3+2] = U.rand(-36,36);
    snowVel[i*2] = U.rand(1.1, 2.6); snowVel[i*2+1] = U.rand(0, Math.PI*2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({map:T.dot(), size:0.24, transparent:true, opacity:0.9, depthWrite:false, color:0xe8f1ff, sizeAttenuation:true});
  snow = new THREE.Points(geo, mat); snow.frustumCulled = false; scene.add(snow);
}
function updateSnow(dt, t, cx, cz){
  if(!snow) return;
  snow.position.x = cx; snow.position.z = cz;
  const p = snow.geometry.attributes.position.array;
  for(let i=0;i<p.length/3;i++){
    p[i*3+1] -= snowVel[i*2]*dt;
    p[i*3] += Math.sin(t*0.8 + snowVel[i*2+1])*0.35*dt + 0.35*dt;
    p[i*3+2] += Math.cos(t*0.6 + snowVel[i*2+1])*0.25*dt;
    if(p[i*3+1] < 0){ p[i*3+1] += 28; snowVel[i*2+1] = U.rand(0, Math.PI*2); }
    if(p[i*3] > 36) p[i*3] -= 72; if(p[i*3] < -36) p[i*3] += 72;
    if(p[i*3+2] > 36) p[i*3+2] -= 72; if(p[i*3+2] < -36) p[i*3+2] += 72;
  }
  snow.geometry.attributes.position.needsUpdate = true;
}

/* ---------- 비컨 (배달 목표 빛기둥) ---------- */
let beacon = null;
function buildBeacon(){
  const g = new THREE.Group(); g.visible = false;
  const m1 = new THREE.MeshBasicMaterial({color:0xffd166, transparent:true, opacity:0.22, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide, fog:false, toneMapped:false});
  const c1 = new THREE.Mesh(G.cyl, m1); c1.scale.set(1.1, 70, 1.1); c1.position.y = 35; g.add(c1);
  const m2 = new THREE.MeshBasicMaterial({color:0xffd166, transparent:true, opacity:0.55, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide, fog:false, toneMapped:false});
  const c2 = new THREE.Mesh(G.cyl, m2); c2.scale.set(0.28, 70, 0.28); c2.position.y = 35; g.add(c2);
  const m3 = new THREE.MeshBasicMaterial({color:0xffd166, transparent:true, opacity:0.9, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide, fog:false, toneMapped:false});
  const ring = new THREE.Mesh(G.ring, m3); ring.rotation.x = -Math.PI/2; ring.position.y = 0.24; ring.scale.set(2.8, 2.8, 1); g.add(ring);
  const glow = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:T.pool('#ffd166'), color:0xffd166, transparent:true, opacity:0.75, depthWrite:false, blending:THREE.AdditiveBlending, fog:false}));
  glow.rotation.x = -Math.PI/2; glow.position.y = 0.22; glow.scale.set(9, 9, 1); g.add(glow);
  const spark = SR.glowSprite(T.glow('#ffd166'), 0xffd166, 4.2, 0.8); spark.position.y = 2.2; g.add(spark);
  scene.add(g);
  beacon = {g:g, m1:m1, m2:m2, m3:m3, glow:glow, spark:spark, target:null};
}
W.setBeacon = function(x, z, color){
  if(!beacon) return;
  if(x == null){ beacon.g.visible = false; beacon.target = null; return; }
  beacon.g.visible = true; beacon.g.position.set(x, 0, z); beacon.target = {x:x, z:z};
  beacon.m1.color.set(color); beacon.m2.color.set(color); beacon.m3.color.set(color); beacon.glow.material.color.set(color); beacon.spark.material.color.set(color);
};
W.updateBeacon = function(t, dt){
  if(!beacon || !beacon.g.visible) return;
  const pulse = 0.5 + Math.sin(t*4)*0.5;
  beacon.m2.opacity = 0.35 + pulse*0.35;
  beacon.m3.opacity = 0.6 + pulse*0.4;
  beacon.g.children.forEach(c=>{ if(c !== beacon.glow && c !== beacon.spark) c.rotation.y += dt*0.8; });
  beacon.glow.rotation.z += dt*0.5;
  beacon.spark.material.opacity = 0.55 + pulse*0.35;
  beacon.spark.scale.setScalar(3.4 + pulse*1.6);
};

/* ---------- Y 모터스 탈것 전시장 (오토바이 · 슈퍼카 · 옥상 헬리패드) ---------- */
let showTick = null;
function buildShowroom(){
  const cx = -12.5, cz = -11.5, w = 14, d = 9, h = 6.3;
  const steel = SR.mat(0x1a1e2a, 0x0a0c12, 0.5);
  const dark = SR.mat(0x111420);
  const lime = SR.matBasic(0xc6ff4d, {fog:false});
  const cyan = SR.matBasic(0x5ce1e6, {fog:false});
  // 바닥 슬래브 + 네온 라인
  addBox(scene, SR.mat(0x161a26, 0x0a0c14, 0.5), cx, 0.09, cz, w+0.4, 0.18, d+0.4);
  addBox(scene, lime, cx, 0.2, cz + d/2 + 0.12, w+0.3, 0.04, 0.08);
  addBox(scene, lime, cx, 6.25, cz + d/2 + 0.1, w+0.4, 0.08, 0.1);
  // 뒷벽 · 옆벽 · 지붕 캐노피
  addBox(scene, steel, cx, h/2, cz - d/2 - 0.05, w+0.4, h, 0.42);
  addBox(scene, steel, cx - w/2 - 0.02, h/2, cz - 0.9, 0.4, h, d-1.8);
  addBox(scene, steel, cx + w/2 + 0.02, h/2, cz - 0.9, 0.4, h, d-1.8);
  addBox(scene, SR.mat(0x1e2333, 0x0c0e16, 0.5), cx, h+0.12, cz, w+1.0, 0.3, d+1.0);
  addCollider(cx, cz - d/2 - 0.05, w+0.4, 0.5);
  addCollider(cx - w/2 - 0.02, cz - 0.9, 0.45, d-1.8);
  addCollider(cx + w/2 + 0.02, cz - 0.9, 0.45, d-1.8);
  // 앞쪽 기둥 2개
  for(const s of [-1, 1]){
    addBox(scene, steel, cx + s*(w/2 - 0.1), h/2, cz + d/2 - 0.25, 0.5, h, 0.5);
    addCollider(cx + s*(w/2 - 0.1), cz + d/2 - 0.25, 0.55, 0.55);
  }
  // 간판 (정면 캐노피 + 뒷벽)
  addSign(scene, {x:cx, y:h+0.95, z:cz + d/2 + 0.42, w:12.5, h:1.7, ry:0, text:'Y 모터스', color:'#c6ff4d', sub:'오토바이 · 슈퍼카 · 헬리콥터 · 무료 시승', tw:1024, th:160});
  addSign(scene, {x:cx, y:4.5, z:cz - d/2 + 0.17, w:13, h:3.4, ry:0, text:'탈것 전시장', color:'#5ce1e6', sub:'DRIVE YOUR DREAM · Y MOTORS', tw:1024, th:256});
  addSign(scene, {x:cx - w/2 - 0.26, y:3.6, z:cz - 0.6, w:4.6, h:1.3, ry:-Math.PI/2, text:'SUPERCAR', color:'#ffd166', tw:512, th:140});
  addSign(scene, {x:cx + w/2 + 0.26, y:3.6, z:cz - 0.6, w:4.6, h:1.3, ry:Math.PI/2, text:'SUPERBIKE', color:'#ff5c8a', tw:512, th:140});
  // 전시 플랫폼 (회전 턴테이블)
  const plat1 = new THREE.Group(); plat1.position.set(-16.4, 0.2, -12.0); scene.add(plat1);
  addBox(plat1, SR.mat(0x222838, 0x10121a, 0.5), 0, 0.1, 0, 2.6, 0.22, 4.4);
  addBox(plat1, cyan, 0, 0.22, 2.2, 2.5, 0.04, 0.07); addBox(plat1, cyan, 0, 0.22, -2.2, 2.5, 0.04, 0.07);
  const bikeShow = A.buildBike(0xe63946, 0x5ce1e6); bikeShow.scale.setScalar(1.25); bikeShow.position.y = 0.24; plat1.add(bikeShow);
  addCollider(-16.4, -12.0, 3.0, 4.8);
  const plat2 = new THREE.Group(); plat2.position.set(-10.2, 0.2, -11.6); scene.add(plat2);
  addBox(plat2, SR.mat(0x222838, 0x10121a, 0.5), 0, 0.1, 0, 4.6, 0.22, 5.6);
  addBox(plat2, lime, 0, 0.22, 2.8, 4.5, 0.04, 0.07); addBox(plat2, lime, 0, 0.22, -2.8, 4.5, 0.04, 0.07);
  const carShow = A.buildSupercar(0xa8e619, 0xd8ff3c); carShow.position.y = 0.24; carShow.rotation.y = 0.0; plat2.add(carShow);
  addCollider(-10.2, -11.6, 4.9, 5.9);
  // 옥상 헬리패드 + 전시 헬기
  const padY = h + 0.27;
  addCyl(scene, SR.mat(0x141822, 0x0a0c12, 0.5), cx, padY + 0.04, cz, 3.1, 0.08);
  const padRing = new THREE.Mesh(G.ring, lime); padRing.rotation.x = -Math.PI/2; padRing.position.set(cx, padY + 0.1, cz); padRing.scale.set(3.0, 3.0, 1); scene.add(padRing);
  const hTex = T.label('H', 'HELIPAD', '#c6ff4d');
  const hMat = new THREE.MeshBasicMaterial({map:hTex, transparent:true, depthWrite:false, toneMapped:false, fog:false, side:THREE.DoubleSide});
  const hp = new THREE.Mesh(G.plane, hMat); hp.rotation.x = -Math.PI/2; hp.position.set(cx, padY + 0.1, cz); hp.scale.set(4.6, 1.55, 1); scene.add(hp);
  const heliShow = A.buildHeli(0x1d2436, 0xffd166); heliShow.position.set(cx, padY + 0.1, cz); heliShow.rotation.y = 0.35; scene.add(heliShow);
  // 조명
  const pl1 = new THREE.PointLight(0xc6ff4d, 1.5, 26, 2); pl1.position.set(-12.5, 4.4, -8.4); scene.add(pl1); W.lampCount++;
  const pl2 = new THREE.PointLight(0xff5c8a, 1.1, 18, 2); pl2.position.set(-16.4, 3.0, -10.4); scene.add(pl2); W.lampCount++;
  const pl3 = new THREE.PointLight(0x5ce1e6, 1.0, 18, 2); pl3.position.set(-9.0, 3.0, -9.0); scene.add(pl3); W.lampCount++;
  // 포탈 링
  addPortalVisual({id:'showroom', x:-12.5, z:-6.2, r:2.8, color:'#c6ff4d', labelY:9.1, label:'Y 모터스 탈것 전시장', sub:'오토바이 · 슈퍼카 · 헬리콥터'});
  // 턴테이블 & 전시 로터 애니메이션
  showTick = (dt, t)=>{
    plat1.rotation.y = Math.sin(t*0.35)*0.5;
    plat2.rotation.y = Math.sin(t*0.28 + 1.2)*0.55;
    const hr = heliShow.userData.refs;
    if(hr){ hr.mainRotor.rotation.y += dt*4.5; hr.tailRotor.rotation.x += dt*9; if(hr.navLg) hr.navLg.material.opacity = 0.5 + 0.5*Math.abs(Math.sin(t*3)); if(hr.navRg) hr.navRg.material.opacity = 0.5 + 0.5*Math.abs(Math.sin(t*3 + 1)); }
    const cr = carShow.userData.refs;
    if(cr && cr.flames) for(let i=0;i<cr.flames.length;i++){ cr.flames[i].material.opacity = 0; }
  };
}

/* ---------- 초기화 ---------- */
W.build = function(sc){
  scene = sc; scene.fog = new THREE.FogExp2(0x070b1e, 0.0062);
  scene.background = new THREE.Color(0x04061a);
  scene.environment = T.envCube();

  // sky dome
  const sky = new THREE.Mesh(new THREE.SphereGeometry(240, 32, 16), new THREE.MeshBasicMaterial({map:T.sky(), side:THREE.BackSide, fog:false, depthWrite:false, toneMapped:false}));
  sky.renderOrder = -10; scene.add(sky);
  // moon
  const moon = SR.glowSprite(T.glow('#fff2cf'), 0xfff2cf, 34, 0.55); moon.position.set(-70, 86, -150); scene.add(moon);
  const moonCore = new THREE.Mesh(G.sphereLo, new THREE.MeshBasicMaterial({color:0xfff4d6, fog:false})); moonCore.scale.set(4.2,4.2,4.2); moonCore.position.set(-70,86,-150); scene.add(moonCore);

  // global lights
  scene.add(new THREE.HemisphereLight(0x6a7cff, 0x1a1424, 0.74));
  scene.add(new THREE.AmbientLight(0x39406a, 0.56));
  const dir = new THREE.DirectionalLight(0x93a4ff, 0.35); dir.position.set(-50, 90, 40); scene.add(dir);

  // ground base
  const base = new THREE.Mesh(G.plane, SR.mat(0x070a15)); base.rotation.x = -Math.PI/2; base.position.y = -0.03; base.scale.set(320, 320, 1); scene.add(base);

  buildRoads();
  buildDept();
  buildRestaurant();
  buildInnerShops();
  buildShowroom();
  buildOuter();
  buildLamps();
  buildPlaza();
  buildSignals();
  buildCars();
  buildPeds();
  buildSnow();
  buildBeacon();
  updateSignals(0);
};

W.update = function(dt, t, camPos){
  updateSignals(t);
  updateCars(dt, t);
  updatePeds(dt, t);
  if(camPos) updateSnow(dt, t, camPos.x, camPos.z);
  W.updateBeacon(t, dt);
  if(showTick) showTick(dt, t);
  // portal pulse
  for(const p of W.portals){
    const s = 1 + Math.sin(t*2.4 + p.def.x)*0.06;
    p.ring.scale.set(p.def.r*s, p.def.r*s, 1);
    p.ring.material.opacity = 0.55 + Math.sin(t*3)*0.3;
    p.ring2.scale.set(p.def.r*(1.25 - (t*0.35 % 0.6)), p.def.r*(1.25 - (t*0.35 % 0.6)), 1);
    p.ring2.material.opacity = 0.7 - (t*0.35 % 0.6);
    p.label.position.y = p.baseY + Math.sin(t*2 + p.def.x)*0.14;
  }
};

/* 원형 충돌 해결: obj {x,z} 를 제자리 보정. hit 반환 */
W.resolve = function(o, r){
  let hit = false;
  for(let i=0;i<W.colliders.length;i++){
    const c = W.colliders[i];
    if(o.x > c.x1 - r && o.x < c.x2 + r && o.z > c.z1 - r && o.z < c.z2 + r){
      const penL = o.x - (c.x1 - r), penR = (c.x2 + r) - o.x;
      const penT = o.z - (c.z1 - r), penB = (c.z2 + r) - o.z;
      const ox = Math.min(penL, penR), oz = Math.min(penT, penB);
      if(ox < oz){ o.x += (penL < penR ? -ox : ox); } else { o.z += (penT < penB ? -oz : oz); }
      hit = true;
    }
  }
  const lim = W.bound - r;
  if(o.x < -lim){ o.x = -lim; hit = true; } if(o.x > lim){ o.x = lim; hit = true; }
  if(o.z < -lim){ o.z = -lim; hit = true; } if(o.z > lim){ o.z = lim; hit = true; }
  return hit;
};
W.portalNear = function(x, z, r){
  r = r || 3;
  for(const p of W.portals){
    if(U.dist(x, z, p.def.x, p.def.z) < Math.max(p.def.r, r)) return p.def;
  }
  return null;
};
W.activeCars = function(){ return W.cars; };

})();
