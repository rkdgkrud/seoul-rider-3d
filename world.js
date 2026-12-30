/* ===== world.js — 명동 크리스마스 밤 3D 도시 ===== */
(function(){
'use strict';
const SR = window.SR, U = SR.U, G = SR.GEO, T = SR.Tex, D = SR.DATA, A = SR.Actors;

const W = SR.World = {
  colliders:[], portals:[], cars:[], peds:[],
  bound:D.bound, sigHeads:[], lampCount:0, colliderCheck:0, shopRings:[]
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
/* v22.1 — 반복값 텍스처 캐시(건물·도로가 같은 (텍스처·rx·ry)면 공유) */
const _repCache = {};
function texRepeat(tex, rx, ry){
  const k = tex.uuid + '|' + rx + '|' + ry;
  if(_repCache[k]) return _repCache[k];
  const t = tex.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.needsUpdate = true;
  _repCache[k] = t; return t;
}
/* v22.1 — 같은 (텍스처·틴트) 건물 벽 머티리얼 공유 */
const _lamTexMatCache = {};
function lamTexMat(tex, tint){
  const k = tex.uuid + '|' + tint;
  if(!_lamTexMatCache[k]) _lamTexMatCache[k] = new THREE.MeshLambertMaterial({map:tex, color:tint, emissive:0xffffff, emissiveMap:tex, emissiveIntensity:0.95});
  return _lamTexMatCache[k];
}
/* v22.1 — 박스 6면을 3그룹(±x / ±y / ±z)으로 묶은 공용 지오메트리: 건물 드로우콜 6→3 */
let _box3Geo = null;
function box3Geo(){
  if(!_box3Geo){
    const g = new THREE.BoxGeometry(1,1,1);
    g.groups.length = 0;
    g.addGroup(0, 12, 0); g.addGroup(12, 12, 1); g.addGroup(24, 12, 2);
    _box3Geo = g;
  }
  return _box3Geo;
}
/* v22.1 — 발광 풀/데칼 머티리얼 캐시 (같은 색·불투명도 공유 → 정적 배칭 대상) */
const _poolMatCache = {};
function poolMat(color, op){
  const hex = (typeof color === 'string') ? new THREE.Color(color).getHex() : color;
  const cs = (typeof color === 'string') ? color : ('#' + ('000000' + hex.toString(16)).slice(-6));
  const k = hex + '|' + op;
  if(!_poolMatCache[k]) _poolMatCache[k] = new THREE.MeshBasicMaterial({map:T.pool(cs), color:hex, transparent:true, opacity:op, depthWrite:false, blending:THREE.AdditiveBlending, fog:false});
  return _poolMatCache[k];
}
/* v22.1 — 간판 머티리얼/차양 머티리얼 캐시 */
const _signMatCache = {};
function signMat(tex){
  if(!_signMatCache[tex.uuid]) _signMatCache[tex.uuid] = new THREE.MeshBasicMaterial({map:tex, transparent:true, depthWrite:false, side:THREE.DoubleSide, toneMapped:false, fog:false});
  return _signMatCache[tex.uuid];
}
const _awnMatCache = {};
function awnMat(tex){
  if(!_awnMatCache[tex.uuid]) _awnMatCache[tex.uuid] = new THREE.MeshLambertMaterial({map:tex, emissive:0xffffff, emissiveMap:tex, emissiveIntensity:0.3, side:THREE.DoubleSide});
  return _awnMatCache[tex.uuid];
}

/* 쇼핑몰 어닝 (줄무늬 차양) — 벽면 앞에 부착, 로컬 +z가 바깥 방향 */
function addAwning(x, y, z, w, ry, c1, c2, depth){
  depth = depth || 1.2;
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry||0; scene.add(g);
  const tex = T.awning(c1, c2);
  const mat = awnMat(tex);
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
  const mat = signMat(tex);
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
  const matX = lamTexMat(tX, tint);
  const matZ = lamTexMat(tZ, tint);
  const roof = SR.mat(spec.roof || 0x12141f);
  const mats = [matX, roof, matZ];
  const m = new THREE.Mesh(box3Geo(), mats);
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
  const matX = lamTexMat(tX, 0xffffff);
  const matZ = lamTexMat(tZ, 0xffffff);
  const roof = SR.mat(0x17141f);
  const m = new THREE.Mesh(box3Geo(), [matX, roof, matZ]);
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
  const glow = new THREE.Mesh(G.plane, poolMat(p.color, 0.5));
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

/* ---------- 확장 서울: 4개 구역 핫플 매장 · 배경 건물 · 구역 아치 · 랜드마크 ---------- */
let SHOWCASE_MAT = null;
function showcaseMat(){
  if(!SHOWCASE_MAT) SHOWCASE_MAT = new THREE.MeshBasicMaterial({map:T.showcase(), toneMapped:false, fog:false});
  return SHOWCASE_MAT;
}
function warmWindowTex(){
  if(!W._warmTex){
    const wc = T.cnv(128,128); const wx = wc.x;
    const wg = wx.createLinearGradient(0,0,0,128); wg.addColorStop(0,'#fff0c0'); wg.addColorStop(0.6,'#ffc070'); wg.addColorStop(1,'#b85c2a');
    wx.fillStyle=wg; wx.fillRect(0,0,128,128);
    wx.fillStyle='rgba(70,30,10,.5)'; wx.fillRect(0,84,128,7); wx.fillRect(0,42,128,4); wx.fillRect(62,0,4,128);
    wx.beginPath(); wx.arc(34,70,12,0,Math.PI*2); wx.fill(); wx.beginPath(); wx.arc(96,72,10,0,Math.PI*2); wx.fill();
    W._warmTex = T.tex(wc.c);
  }
  return W._warmTex;
}

/* 상점 정면(front) 기준 배치 헬퍼 — 반환: 정면 중심 좌표/회전/바깥 법선 */
function frontOf(b, side){
  const f = facePos(b, side, 0.08);
  const nx = Math.sin(f.ry), nz = Math.cos(f.ry);
  return {x:f.x, z:f.z, ry:f.ry, span:f.span, nx:nx, nz:nz};
}

/* 핫플 매장: 3D 건물 + 유리 쇼윈도 + 문 + 어닝 + 네온 간판 + 바닥 포탈 링(발광) */
function buildHotspot(h){
  const b = {x:h.x, z:h.z, w:h.w, d:h.d, h:h.h, style:h.style || 'shop',
    tint: h.tint || 0xffffff, roof: h.roof || 0x161320};
  addBuilding(b);
  const f = frontOf(b, h.side);
  const span = f.span;
  const along = h.side === 'E' || h.side === 'W'; // 정면의 가로축이 z인지
  const px = (off)=> f.x + (along ? 0 : off) + f.nx * 0.06;
  const pz = (off)=> f.z + (along ? off : 0) + f.nz * 0.06;
  const P = (off, y, out)=> ({x: f.x + (along ? 0 : off) + f.nx*(out||0), y:y, z: f.z + (along ? off : 0) + f.nz*(out||0)});

  // 1) 유리 쇼윈도 (좌우 2개) + 따뜻한 조명
  const winW = Math.min(4.6, span*0.30), winH = Math.min(2.3, h.h*0.38);
  const winY = 1.95;
  for(const s of [-1, 1]){
    const p = P(s*(span*0.27), winY, 0.07);
    const m = new THREE.Mesh(G.plane, showcaseMat());
    m.position.set(p.x, p.y, p.z); m.scale.set(winW, winH, 1); m.rotation.y = f.ry; scene.add(m);
    const p2 = P(s*(span*0.27), winY+winH/2+0.12, 0.12);
    addBox(scene, SR.mat(0x231c2c, 0x2a2018, 0.4), p2.x, p2.y, p2.z, along ? 0.18 : winW+0.25, 0.14, along ? winW+0.25 : 0.18);
  }
  // 2) 문 (따뜻한 발광) + 문틀 — v22.1 문 머티리얼 공유
  const doorW = 1.55, doorH = 2.5;
  const dp = P(0, doorH/2 + 0.08, 0.09);
  if(!W._warmMat) W._warmMat = new THREE.MeshBasicMaterial({map:warmWindowTex(), toneMapped:false, fog:false});
  const doorMat = W._warmMat;
  const door = new THREE.Mesh(G.plane, doorMat);
  door.position.set(dp.x, dp.y, dp.z); door.scale.set(doorW, doorH, 1); door.rotation.y = f.ry; scene.add(door);
  for(const s of [-1, 1]){
    const fp = P(s*(doorW/2+0.08), doorH/2+0.08, 0.14);
    addBox(scene, SR.mat(0x3a2c22, 0x2a1c12, 0.4), fp.x, fp.y, fp.z, along ? 0.16 : 0.16, doorH+0.1, along ? 0.16 : 0.16);
  }
  // 3) 어닝 (줄무늬 차양)
  const aw = h.awning || ['#9b2335', '#f4e9d8'];
  addAwning(f.x, doorH + 0.18, f.z, span*0.92, f.ry, aw[0], aw[1], 1.35);
  // 4) 메인 네온 간판 (정면 상단)
  const signY = Math.min(h.h - 1.15, doorH + 1.55);
  const sp = P(0, signY, 0.14);
  const signW = Math.min(span*0.9, 9.0), signH = signW * 0.27;
  addSign(scene, {x:sp.x, y:signY, z:sp.z, w:signW, h:signH, ry:f.ry, text:h.name, color:h.color, sub:h.sub, tw:768, th:196, size:104});
  // 5) 작은 수직 사이드 간판(핫플 감성) — v22 lite 매장은 생략(성능)
  if(!h.lite){
    const sideSign = P(span*0.5, signY - 0.4, 0.2);
    const zShort = (D.zoneById[h.zone] || {}).short || (D.zoneById[h.zone] || {}).name || '명동';
    addSign(scene, {x:sideSign.x, y:sideSign.y, z:sideSign.z, w:1.15, h:3.4, ry:f.ry, text:h.icon + ' ' + zShort, color:h.color, vertical:true, tw:128, th:384, size:74, glow:false});
  }
  // 6) 입구 앞 바닥 포탈 링 + 발광 풀 (라이트 추가 없이 저비용)
  const pk = h.pickup;
  const ringMat = new THREE.MeshBasicMaterial({color:h.color, transparent:true, opacity:0.8, side:THREE.DoubleSide, depthWrite:false, blending:THREE.AdditiveBlending, fog:false, toneMapped:false});
  const ring = new THREE.Mesh(G.ring, ringMat); ring.rotation.x = -Math.PI/2; ring.position.set(pk.x, 0.2, pk.z); ring.scale.set(2.3, 2.3, 1); scene.add(ring);
  const pool = new THREE.Mesh(G.plane, poolMat(h.color, 0.42));
  pool.rotation.x = -Math.PI/2; pool.position.set(pk.x, 0.185, pk.z); pool.scale.set(6.2, 6.2, 1); scene.add(pool);
  W.shopRings.push({ring:ring, pool:pool, base:2.3, phase:h.x*0.13 + h.z*0.07});
  // 7) 가게 앞 작은 입간판 (메뉴 보드) — v22 lite 매장은 생략
  if(!h.lite){
    const bp = P(span*0.36, 0.75, 1.1);
    addBox(scene, SR.mat(0x1c1a24, 0x201810, 0.5), bp.x, bp.y, bp.z, 0.1, 1.1, 0.62, f.ry);
    const btex = T.board(h.icon + ' ' + h.name.split(' ').pop(), {color:h.color, bg:'#141020', w:256, h:128, size:44});
    const bmat = new THREE.MeshBasicMaterial({map:btex, toneMapped:false, fog:false});
    const bboard = new THREE.Mesh(G.plane, bmat); bboard.position.set(bp.x + f.nx*0.06, 0.95, bp.z + f.nz*0.06); bboard.scale.set(0.56, 0.44, 1); bboard.rotation.y = f.ry; scene.add(bboard);
  }
  // 8) 가게 앞 네온 라인 (바닥 띠) — v22 lite 매장은 생략
  if(!h.lite){
    const st = P(0, 0.24, 1.2);
    addBox(scene, SR.matBasic(new THREE.Color(h.color).getHex(), {fog:false}), st.x, st.y, st.z, along ? 0.06 : span*0.8, 0.04, along ? span*0.8 : 0.06);
  }
}

/* 구역 배경 건물 (간판만, 핫플 외곽 채움) */
function buildBackdrop(list){
  for(const b of list){
    addBuilding(b);
    const f = facePos(b, b.side, 0.1);
    const sw = Math.min(f.span*0.74, b.name.length*1.35 + 1.4);
    addSign(scene, {x:f.x, y:b.h - 2.4, z:f.z, w:sw, h:sw*0.24, ry:f.ry, text:b.name, color:b.color, tw:640, th:160, size:96, glow:true});
    if(b.ground){
      const g = new THREE.Mesh(G.plane, SR.mat(b.glowCol || 0xffd9a0, 0x6a4a18, 0.9));
      g.position.set(f.x + Math.sin(f.ry)*0.07, 1.9, f.z + Math.cos(f.ry)*0.07);
      g.scale.set(f.span*0.6, 2.0, 1); g.rotation.y = f.ry; scene.add(g);
    }
    if(b.neon){
      addBox(scene, SR.matBasic(new THREE.Color(b.color).getHex(), {fog:false}), f.x + Math.sin(f.ry)*0.2, b.h - 0.3, f.z + Math.cos(f.ry)*0.2, Math.abs(Math.sin(f.ry))>0.5 ? 0.08 : sw*0.9, 0.08, Math.abs(Math.sin(f.ry))>0.5 ? sw*0.9 : 0.08);
    }
  }
  // 트리마제 왕관 네온
  const tri = list.find(x=>x.crown);
  if(tri){
    addSign(scene, {x:tri.x, y:tri.h + 3.2, z:tri.z + tri.d/2 - 0.3, w:12, h:2.6, ry:0, text:'TRIMAGE', color:'#ffd166', sub:'성수 트리마제', tw:768, th:176});
    addSign(scene, {x:tri.x + tri.w/2 + 0.2, y:tri.h*0.62, z:tri.z, w:2.2, h:11, ry:Math.PI/2, text:'트리마제', color:'#ffd166', vertical:true, tw:128, th:512, size:96});
  }
}

/* 구역 진입 네온 아치 게이트 (대로 위에 세워진 표지판) */
function buildArch(ax, az, across, name, sub, color, icon){
  // across: 'x' → 도로가 x축 방향(가로 도로)이라 아치가 x를 가로지름, 'z' → 도로가 z축 방향
  const g = new THREE.Group(); g.position.set(ax, 0, az); scene.add(g);
  const gate = SR.mat(0x1a1d2a, 0x0c0e16, 0.5);
  const glow = SR.matBasic(new THREE.Color(color).getHex(), {fog:false});
  const W2 = 8.2, H = 7.4;
  // 기둥 2개 + 상단 빔
  for(const s of [-1, 1]){
    if(across === 'x'){ addBox(g, gate, s*W2, H/2, 0, 0.65, H, 0.65); addBox(g, glow, s*W2, 0.25, 0, 0.72, 0.08, 0.72); addCollider(ax + s*W2, az, 0.8, 0.8); }
    else { addBox(g, gate, 0, H/2, s*W2, 0.65, H, 0.65); addBox(g, glow, 0, 0.25, s*W2, 0.72, 0.08, 0.72); addCollider(ax, az + s*W2, 0.8, 0.8); }
  }
  if(across === 'x'){ addBox(g, gate, 0, H+0.35, 0, W2*2+1.4, 1.1, 0.8); addBox(g, glow, 0, H+0.95, 0, W2*2+1.5, 0.1, 0.12); addBox(g, glow, 0, H-0.22, 0, W2*2+1.5, 0.1, 0.12); }
  else { addBox(g, gate, 0, H+0.35, 0, 0.8, 1.1, W2*2+1.4); addBox(g, glow, 0, H+0.95, 0, 0.12, 0.1, W2*2+1.5); addBox(g, glow, 0, H-0.22, 0, 0.12, 0.1, W2*2+1.5); }
  const tex = T.neon(icon + ' ' + name, {color:color, sub:sub, w:1024, h:256, size:104});
  const smat = signMat(tex);   // v22.1 같은 문구 아치는 머티리얼 공유 → 인스턴싱
  for(const s of [0, Math.PI]){
    const m = new THREE.Mesh(G.plane, smat);
    m.position.set(0, H+0.34, 0); m.scale.set(11.5, 2.9, 1);
    m.rotation.y = (across === 'x' ? 0 : Math.PI/2) + s;
    m.position.x += (across === 'x' ? 0 : Math.sin(Math.PI/2)*0.5) * (s ? 1 : -1);
    m.position.z += (across === 'x' ? 0.5 : 0) * (s ? 1 : -1);
    g.add(m);
  }
  const gl = SR.glowSprite(T.glow(color), new THREE.Color(color).getHex(), 13, 0.35); gl.position.set(0, H+0.4, 0); g.add(gl);
  if(across === 'x'){ const pl = new THREE.Mesh(G.plane, poolMat(color, 0.32)); pl.rotation.x = -Math.PI/2; pl.position.set(0, 0.06, 0); pl.scale.set(20, 9, 1); g.add(pl); }
  else { const pl = new THREE.Mesh(G.plane, poolMat(color, 0.32)); pl.rotation.x = -Math.PI/2; pl.position.set(0, 0.06, 0); pl.scale.set(9, 20, 1); g.add(pl); }
}

/* 구역별 바닥 표지 · 랜드마크 (홍대 버스킹 광장 · 연남 숲길 공원 · 버스킹 스테이지) */
function buildZoneDecor(){
  // --- 홍대 버스킹 광장 (block 60,20) : 무대 + 네온 아치 + 조명 ---
  const sx = 66.5, sz = 24.5;
  addBox(scene, SR.mat(0x24203a, 0x1a1030, 0.5), sx, 0.42, sz, 7.2, 0.52, 5.2);
  addBox(scene, SR.matBasic(0xff5c9a, {fog:false}), sx, 0.7, sz + 2.62, 7.2, 0.06, 0.08);
  addBox(scene, SR.matBasic(0x5ce1e6, {fog:false}), sx, 0.7, sz - 2.62, 7.2, 0.06, 0.08);
  addCollider(sx, sz, 7.2, 5.2);
  // 무대 아치
  const archMat = SR.matBasic(0xc77dff, {fog:false});
  for(const s of [-1, 1]){
    addCyl(scene, SR.mat(0x1c1c2c), sx + s*3.4, 2.5, sz - 2.2, 0.09, 4.2);
    const gl = SR.glowSprite(T.glow('#c77dff'), 0xc77dff, 1.4, 0.8); gl.position.set(sx + s*3.4, 4.7, sz - 2.2); scene.add(gl);
  }
  addBox(scene, archMat, sx, 4.7, sz - 2.2, 7.0, 0.12, 0.12);
  addSign(scene, {x:sx, y:5.75, z:sz - 2.2, w:7.4, h:1.9, ry:0, text:'홍대 버스킹 광장', color:'#c77dff', sub:'HONGDAE BUSKING · 매일 밤 라이브', tw:768, th:192, size:88});
  // 마이크 스탠드 + 스피커 박스
  addCyl(scene, SR.mat(0x15161d), sx - 1.2, 1.3, sz - 0.4, 0.03, 1.7);
  addBox(scene, SR.mat(0x15161d), sx - 1.2, 2.2, sz - 0.4, 0.12, 0.12, 0.12);
  for(const s of [-1, 1]) addBox(scene, SR.mat(0x18181f), sx + s*2.2, 1.15, sz + 0.6, 0.62, 1.0, 0.5);
  // 바닥 네온 링
  const bring = new THREE.Mesh(G.ring, new THREE.MeshBasicMaterial({color:0xc77dff, transparent:true, opacity:0.55, side:THREE.DoubleSide, depthWrite:false, blending:THREE.AdditiveBlending, fog:false, toneMapped:false}));
  bring.rotation.x = -Math.PI/2; bring.position.set(59.5, 0.2, 22); bring.scale.set(3.6, 3.6, 1); scene.add(bring);
  W.shopRings.push({ring:bring, pool:null, base:3.6, phase:1.7});
  const bpool = new THREE.Mesh(G.plane, poolMat('#c77dff', 0.4));
  bpool.rotation.x = -Math.PI/2; bpool.position.set(59.5, 0.19, 22); bpool.scale.set(10, 10, 1); scene.add(bpool);

  // --- 연남 경의선숲길 공원 (block 60,-20 북쪽) ---
  const px = 65, pz = -27.5;
  const grass = new THREE.Mesh(G.plane, SR.mat(0x143a2a, 0x082014, 0.4)); grass.rotation.x = -Math.PI/2; grass.position.set(px, 0.17, pz); grass.scale.set(12, 8, 1); scene.add(grass);
  for(const t of [[62.5,-29.5,1.0],[68.5,-29.0,1.25],[67.5,-25.3,0.9]]){
    addCyl(scene, SR.mat(0x3a2416), t[0], 0.9, t[1], 0.11, 1.5);
    const c1 = new THREE.Mesh(G.cone, SR.mat(0x125a38, 0x062616, 0.7)); c1.position.set(t[0], 2.7, t[1]); c1.scale.set(t[2], 2.2, t[2]); scene.add(c1);
    const c2 = new THREE.Mesh(G.cone, SR.mat(0x125a38, 0x062616, 0.7)); c2.position.set(t[0], 3.9, t[1]); c2.scale.set(t[2]*0.72, 1.5, t[2]*0.72); scene.add(c2);
    addCollider(t[0], t[1], 0.6, 0.6);
  }
  for(const b of [[63.6,-25.0],[69.4,-26.4]]){ addBox(scene, SR.mat(0x4a3322), b[0], 0.5, b[1], 2.0, 0.1, 0.5); addBox(scene, SR.mat(0x4a3322), b[0], 0.82, b[1]-0.22, 2.0, 0.44, 0.08); }
  // 공원 입구 아치 간판
  addSign(scene, {x:63.0, y:3.9, z:-23.6, w:6.2, h:1.65, ry:0, text:'연남 경의선숲길', color:'#7dffb0', sub:'YEONNAM FOREST PARK', tw:640, th:176, size:84});
  for(const s of [-1,1]) addCyl(scene, SR.mat(0x1c2030), 63.0 + s*3.0, 1.6, -23.6, 0.06, 3.2);
  const pr = new THREE.Mesh(G.ring, new THREE.MeshBasicMaterial({color:0x7dffb0, transparent:true, opacity:0.5, side:THREE.DoubleSide, depthWrite:false, blending:THREE.AdditiveBlending, fog:false, toneMapped:false}));
  pr.rotation.x = -Math.PI/2; pr.position.set(61, 0.2, -27.5); pr.scale.set(3.0, 3.0, 1); scene.add(pr);
  W.shopRings.push({ring:pr, pool:null, base:3.0, phase:2.9});

  // --- 구역별 은은한 바닥 네온 띠 (구역 색감) : 도로 가장자리 라인 ---
  const zoneLine = (x, z, w, d, color, op)=>{
    const m = new THREE.Mesh(G.plane, poolMat(color, op));
    m.rotation.x = -Math.PI/2; m.position.set(x, 0.052, z); m.scale.set(w, d, 1); scene.add(m);
  };
  zoneLine(-40, -60, 1.2, 34, '#ff7a45', 0.30); zoneLine(-40, 20, 1.2, 34, '#ff7a45', 0.26);
  zoneLine(40, -60, 1.2, 34, '#c77dff', 0.30); zoneLine(40, 20, 1.2, 34, '#c77dff', 0.26);
  zoneLine(-40, 60, 1.2, 34, '#5ce1e6', 0.30); zoneLine(40, 60, 1.2, 34, '#5ce1e6', 0.28);
  zoneLine(-20, 40, 34, 1.2, '#5ce1e6', 0.24); zoneLine(20, 40, 34, 1.2, '#5ce1e6', 0.24);
  zoneLine(-60, -40, 26, 1.2, '#ff7a45', 0.24); zoneLine(-20, -40, 26, 1.2, '#ff7a45', 0.22);
  zoneLine(20, -40, 26, 1.2, '#c77dff', 0.24); zoneLine(60, -40, 26, 1.2, '#c77dff', 0.22);

  // --- v22 신규 6구역 경계 네온 띠 (콘내 구역 ↔ 바깥 링 구역, ±80 도로 가장자리) ---
  zoneLine(-80, -60, 1.2, 34, '#ff4d5e', 0.26);                                   // 종로 ↔ 성수
  zoneLine(-60, -80, 34, 1.2, '#ff4d5e', 0.28);                                   // 종로 ↔ 성수 연장
  zoneLine(-20, -80, 34, 1.2, '#ffa94d', 0.26); zoneLine(20, -80, 34, 1.2, '#ffa94d', 0.26); zoneLine(60, -80, 34, 1.2, '#ffa94d', 0.26);   // 을지로 ↔ 명동·홍대
  zoneLine(80, -60, 1.2, 34, '#e64980', 0.27); zoneLine(80, -20, 1.2, 34, '#e64980', 0.24);   // 이태원 ↔ 홍대
  zoneLine(80, 20, 1.2, 34, '#a9e34b', 0.24); zoneLine(80, 60, 1.2, 34, '#a9e34b', 0.26);   // 잠실 ↔ 홍대·강남
  zoneLine(-80, 60, 1.2, 34, '#38d9a9', 0.26);                                    // 여의도 ↔ 강남
  zoneLine(-60, 80, 34, 1.2, '#38d9a9', 0.26);                                    // 여의도 ↔ 신림
  zoneLine(-20, 80, 34, 1.2, '#4c6ef5', 0.26); zoneLine(20, 80, 34, 1.2, '#4c6ef5', 0.26);   // 신림 ↔ 강남
  zoneLine(60, 80, 34, 1.2, '#a9e34b', 0.26);                                     // 잠실 ↔ 강남

  // --- v22 여의도 한강공원 — 잔디 · 벤치 2 · 산책 소품 (블록 -100,100 은 건물 없이 공원) ---
  {
    const grass = new THREE.Mesh(G.plane, SR.mat(0x0b2a1f, 0x03120c, 0.30)); grass.rotation.x = -Math.PI/2; grass.position.set(-100, 0.17, 100); grass.scale.set(26, 26, 1); scene.add(grass);
    // 잔디 포인트 소형 조명 (바닥 네온 포인트)
    const dotMat = poolMat('#38d9a9', 0.16);
    for(const p of [[-107,95],[-94,105],[-106,108]]){ const dm = new THREE.Mesh(G.plane, dotMat); dm.rotation.x = -Math.PI/2; dm.position.set(p[0], 0.175, p[1]); dm.scale.set(4, 4, 1); scene.add(dm); }
    // 벤칭 2개
    for(const b of [[-104.5, 96.5], [-95.5, 103.5]]){
      addBox(scene, SR.mat(0x4a3322), b[0], 0.55, b[1], 2.4, 0.1, 0.6);
      addBox(scene, SR.mat(0x4a3322), b[0], 0.92, b[1]-0.26, 2.4, 0.44, 0.08);
    }
    // 공원 이정표 간판
    addSign(scene, {x:-100, y:2.6, z:88.6, w:7.6, h:1.8, ry:0, text:'여의도 한강공원', color:'#38d9a9', sub:'YEOUIDO HANGANG PARK · 야경 힐링', tw:768, th:184, size:88});
    for(const s of [-1,1]) addCyl(scene, SR.mat(0x1c2030), -100 + s*3.6, 1.3, 88.6, 0.07, 2.6);
  }
}

/* ---------- v22 외곽 스카이라인 — 인스턴싱 1 드로우콜 (공용 office 텍스처 재사용 · 텍스처 0추가) ---------- */
function buildOuterSkyline(){
  // [x, z, w, d, h] — 외곽 블록 안쪽 빈 모서리(블록 경계 ±114 안) 타입
  const list = [
    [-92,-108, 9, 9, 34], [-52,-108, 8, 8, 22], [-12,-108, 8, 8, 18], [ 12,-108, 8, 8, 30], [ 52,-108, 9, 9, 26], [ 92,-108, 9, 9, 46],
    [ 92, -68, 9, 9, 30], [ 92, -28, 8, 8, 24], [ 92,  12, 8, 8, 30], [ 92,  52, 9, 9, 44], [ 92, 108, 9, 9, 28],
    [ 52, 108, 8, 8, 22], [ 12, 108, 8, 8, 32], [-12, 108, 8, 8, 24], [-52, 108, 8, 8, 28], [-91, -68, 8, 8, 22],
    [-92,  52, 9, 9, 36], [-92,  12, 8, 8, 28], [-92, -28, 8, 8, 26]
  ];
  const tex = baseTex('office');
  const mat = new THREE.MeshLambertMaterial({map:tex, color:0xffffff, emissive:0xffffff, emissiveMap:tex, emissiveIntensity:0.85});
  const mesh = new THREE.InstancedMesh(G.box, mat, list.length);
  const d = new THREE.Object3D(), col = new THREE.Color();
  list.forEach((t, i)=>{
    d.position.set(t[0], t[4]/2, t[1]); d.scale.set(t[2], t[4], t[3]); d.rotation.set(0,0,0); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix);
    col.setHex([0xbfd4ff, 0xffe0b8, 0xb8c8e8, 0xe8d8c8][i % 4]); mesh.setColorAt(i, col); addCollider(t[0], t[1], t[2], t[3]);
  });
  mesh.instanceMatrix.needsUpdate = true; if(mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.frustumCulled = false; scene.add(mesh);
}

/* ---------- v22 여의도 한강 (서쪽 외곽 물결 + 다리 불빛) — 드로우콜 최소 ---------- */
function buildHangangRiver(){
  const water = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({color:0x0d2442}));
  water.rotation.x = -Math.PI/2; water.position.set(-198, 0.01, 0); water.scale.set(128, 520, 1); scene.add(water);
  // 물결 반짝임 (발광 풀 데칼)
  const sparkCols = ['#38d9a9', '#ffd166', '#9be7ff', '#ffb454'];
  const sp = [[-140,60],[-152,88],[-168,104],[-145,116],[-160,48],[-176,72],[-142,20],[-164,-6],[-150,-36],[-172,-52],[-138,-14],[-184,132],[-158,138],[-136,96]];
  sp.forEach((p, i)=>{
    const c = sparkCols[i % sparkCols.length];
    const m = new THREE.Mesh(G.plane, poolMat(c, 0.26));
    m.rotation.x = -Math.PI/2; m.position.set(p[0], 0.03, p[1]); m.scale.set(15, 4.6, 1); scene.add(m);
  });
  // 한강 다리 (서쪽으로 뻠은 다리 데크 + 네온 라인 + 글로우)
  addBox(scene, SR.mat(0x1a2032, 0x0a0e18, 0.4), -196, 3.4, 123, 128, 0.55, 6.4);
  addBox(scene, SR.matBasic(0x38d9a9, {fog:false}), -196, 3.75, 119.8, 128, 0.07, 0.1);
  addBox(scene, SR.matBasic(0xffd166, {fog:false}), -196, 3.75, 126.2, 128, 0.07, 0.1);
  for(const bx of [-150, -176, -202, -228, -254]){
    const gl = SR.glowSprite(T.glow('#ffd166'), 0xffd166, 4.4, 0.55); gl.position.set(bx, 5.6, 123); scene.add(gl);
    addCyl(scene, SR.mat(0x1c2030), bx, 4.5, 123, 0.12, 2.6);
  }
}

function buildZones(){
  // 1) 핫플 매장 40곳 (v22 신규 19곳은 lite 경량)
  for(const h of D.hotspots) buildHotspot(h);
  // 2) 구역 배경 건물 (기존 외곽 건물 이름 재배치 + 새 랜드마크)
  buildBackdrop([
    // --- 성수동 ---
    {x:-68.5, z:-67.5, w:11, d:11, h:14, style:'brick', name:'성수 아트홀', color:'#ff9fc4', side:'S', ground:true},
    {x:-68.5, z:-27, w:11, d:10, h:18, style:'apartment', name:'성수 리버뷰', color:'#ffe2a8', side:'E', ground:false, tint:0xffe9d6},
    {x:-67.5, z:25, w:10, d:13, h:58, style:'glass', name:'트리마제', color:'#ffd166', side:'E', crown:true, tint:0xfff0d0},
    {x:-25, z:-66, w:14, d:12, h:40, style:'apartment', name:'한강자이 101동', color:'#ffe2a8', side:'S'},
    {x:-11.5, z:-66, w:10, d:12, h:24, style:'office', name:'성수 오피스', color:'#9fd4ff', side:'S'},
    // --- 홍대·연남 ---
    {x:25.5, z:-66, w:13, d:13, h:20, style:'shop', name:'홍대 스튜디오', color:'#c77dff', side:'W', neon:true},
    {x:64, z:-68, w:12, d:10, h:22, style:'office', name:'홍대 오피스', color:'#ffb3d1', side:'S'},
    // --- 강남·역삼 ---
    {x:-68, z:67, w:11, d:12, h:36, style:'glass', name:'강남 파이낸스', color:'#9fd4ff', side:'E', tint:0xdff2ff},
    {x:-25, z:66, w:13, d:14, h:42, style:'apartment', name:'반포자이 101동', color:'#ffe2a8', side:'N'},
    {x:25, z:66, w:14, d:11, h:46, style:'glass', name:'테헤란로 오피스', color:'#5ce1e6', side:'N', neon:true, tint:0xdff6ff},
    {x:65.5, z:66, w:12, d:12, h:42, style:'glass', name:'강남 타워', color:'#b9e2ff', side:'W', neon:true}
  ]);
  // 3) 구역 진입 네온 아치 (대로 입구)
  buildArch(-40, -52, 'z', '성수동', 'SEONGSU · 붉은 벽돌 골목', '#ff7a45', '🧱');
  buildArch(-40, 21, 'z', '성수동', 'SEONGSU · 붉은 벽돌 골목', '#ff7a45', '🧱');
  // v15 — 아치 문구를 구역 배지 태그라인과 같은 결로 정리 (홍대·연남 중복 제거 · 성수 '붉은 벽돌 골목' · 강남 '테헤란로')
  buildArch(40, -52, 'z', '홍대·연남', 'HONGDAE · 청춘 거리', '#c77dff', '🎸');
  buildArch(40, 21, 'z', '홍대·연남', 'HONGDAE · 청춘 거리', '#c77dff', '🎸');
  buildArch(-57, -40, 'x', '성수동', 'SEONGSU · 붉은 벽돌 골목', '#ff7a45', '🧱');
  buildArch(57, -40, 'x', '홍대·연남', 'HONGDAE · 청춘 거리', '#c77dff', '🎸');
  buildArch(-57, 40, 'x', '강남·역삼', 'GANGNAM · 테헤란로 오피스', '#5ce1e6', '🏙️');
  buildArch(57, 40, 'x', '강남·역삼', 'GANGNAM · 테헤란로 오피스', '#5ce1e6', '🏙️');
  buildArch(-20, 40, 'x', '강남·역삼', 'GANGNAM · 테헤란로 오피스', '#5ce1e6', '🏙️');
  buildArch(20, 40, 'x', '강남·역삼', 'GANGNAM · 테헤란로 오피스', '#5ce1e6', '🏙️');
  // v22 — 신규 6구역 아치 (구역당 1개) + 선택 3개
  buildArch(-100, -80, 'x', '종로',   'JONGNO · 빈대떡 골목',         '#ff4d5e', '🏯');  // 성수→종로 (E-W z=-80)
  buildArch(-20,  -80, 'x', '을지로', 'EULJIRO · 힙지로 노포',        '#ffa94d', '🍶');  // 명동→을지로 (z=-80)
  buildArch(-80,   20, 'z', '여의도', 'YEOUIDO · 한강공원 야경',      '#38d9a9', '🌉');  // 성수→여의도 (x=-80)
  buildArch( 80, -100, 'z', '이태원', 'ITAEWON · 언덕 카페',          '#e64980', '🌍');  // 홍대→이태원 (x=80)
  buildArch(-40,   80, 'x', '신림',   'SILLIM · 순대타운',            '#4c6ef5', '🍢');  // 강남→신림 (z=80)
  buildArch( 80,   60, 'z', '잠실',   'JAMSIL · 제이타워 뷰',        '#a9e34b', '🎡');  // 강남→잠실 (x=80)
  buildArch( 80,  -20, 'z', '이태원', 'ITAEWON · 언덕 카페',          '#e64980', '🌍');
  buildArch( 20,   80, 'x', '신림',   'SILLIM · 순대타운',            '#4c6ef5', '🍢');
  buildArch( 60,   80, 'x', '잠실',   'JAMSIL · 제이타워 뷰',        '#a9e34b', '🎡');
  // 4) 구역 데코 (버스킹 광장 · 연남 숲길 · 구역 네온 라인 · 여의도 한강공원)
  buildZoneDecor();
  // 5) v22 — 외곽 스카이라인(인스턴싱 1) + 여의도 한강
  buildOuterSkyline();
  buildHangangRiver();
}

/* ---------- 가로등 (InstancedMesh + Points 글로우 — 확장 맵 80개 저비용 렌더) ---------- */
function buildLamps(){
  const poleMat = SR.mat(0x1c2030);
  const lamps = [];
  const push = (x, z, dirX, dirZ)=>{ lamps.push({x:x, z:z, dirX:dirX, dirZ:dirZ}); };
  for(const rx of D.roads){
    for(const z of D.blocks){ push(rx - 7.4, z, 1, 0); push(rx + 7.4, z, -1, 0); }
  }
  for(const rz of D.roads){
    for(const x of D.blocks){ push(x, rz - 7.4, 0, 1); push(x, rz + 7.4, 0, -1); }
  }
  const N = lamps.length;
  const dummy = new THREE.Object3D();
  const poles = new THREE.InstancedMesh(G.cyl, poleMat, N);
  const arms = new THREE.InstancedMesh(G.box, poleMat, N);
  const hoods = new THREE.InstancedMesh(G.cone, poleMat, N);   // v14 — 등갓
  const bulbs = new THREE.InstancedMesh(G.box, new THREE.MeshBasicMaterial({color:0xffffff, fog:false, toneMapped:false}), N);
  const poolMat = new THREE.MeshBasicMaterial({map:T.pool('#ffffff'), transparent:true, opacity:0.40, depthWrite:false, blending:THREE.AdditiveBlending, fog:false, toneMapped:false});
  const pools = new THREE.InstancedMesh(G.plane, poolMat, N);
  const gpos = new Float32Array(N*3), gcol = new Float32Array(N*3);
  const col = new THREE.Color();
  // v14 — 따뜻한 오렌지 / 백색 2톤 가로등
  const LAMP_TONES = ['#ffb264', '#fff1d4'];
  for(let i=0;i<N;i++){
    const L = lamps[i];
    const armX = L.x + L.dirX*1.15, armZ = L.z + L.dirZ*1.15;
    const bulbX = L.x + L.dirX*2.0, bulbZ = L.z + L.dirZ*2.0;
    dummy.matrixAutoUpdate = true; dummy.rotation.set(0,0,0);
    dummy.position.set(L.x, 2.8, L.z); dummy.scale.set(0.085, 5.6, 0.085); dummy.updateMatrix(); poles.setMatrixAt(i, dummy.matrix);
    dummy.position.set((L.x+armX)/2, 5.55, (L.z+armZ)/2); dummy.scale.set(L.dirX ? 1.2 : 0.1, 0.09, L.dirZ ? 1.2 : 0.1); dummy.updateMatrix(); arms.setMatrixAt(i, dummy.matrix);
    dummy.position.set(bulbX, 5.62, bulbZ); dummy.scale.set(0.34, 0.20, 0.34); dummy.updateMatrix(); hoods.setMatrixAt(i, dummy.matrix);
    dummy.position.set(bulbX, 5.46, bulbZ); dummy.scale.set(0.5, 0.1, 0.26); dummy.updateMatrix(); bulbs.setMatrixAt(i, dummy.matrix);
    dummy.position.set(bulbX, 0.07, bulbZ); dummy.rotation.set(-Math.PI/2, 0, 0); dummy.scale.set(10.5, 10.5, 1); dummy.updateMatrix(); pools.setMatrixAt(i, dummy.matrix);
    col.set(LAMP_TONES[i % 2]);
    bulbs.setColorAt(i, col);
    pools.setColorAt(i, col);
    gpos[i*3] = bulbX; gpos[i*3+1] = 5.42; gpos[i*3+2] = bulbZ;
    gcol[i*3] = col.r; gcol[i*3+1] = col.g; gcol[i*3+2] = col.b;
  }
  poles.instanceMatrix.needsUpdate = true; arms.instanceMatrix.needsUpdate = true; hoods.instanceMatrix.needsUpdate = true;
  bulbs.instanceMatrix.needsUpdate = true; pools.instanceMatrix.needsUpdate = true;
  if(bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
  if(pools.instanceColor) pools.instanceColor.needsUpdate = true;
  scene.add(poles); scene.add(arms); scene.add(hoods); scene.add(bulbs); scene.add(pools);
  // 램프 헤일로 (Points — 한 번의 드로우 콜)
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(gpos, 3));
  pg.setAttribute('color', new THREE.BufferAttribute(gcol, 3));
  const pm = new THREE.PointsMaterial({map:T.glow('#ffffff'), size:3.0, transparent:true, opacity:0.5, depthWrite:false, blending:THREE.AdditiveBlending, vertexColors:true, sizeAttenuation:true, fog:false, toneMapped:false});
  const pts = new THREE.Points(pg, pm); pts.frustumCulled = false; scene.add(pts);
  W.lampGlowPts = pts;
  W._lampPoolMat = poolMat;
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
  const starGlow = SR.glowSprite(T.glow('#ffe066'), 0xffe066, 5.5, 0.62); starGlow.position.set(tx, 16.6, tz); scene.add(starGlow);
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
  W._wetGlows = []; W._puddleGlows = [];
  const mkWet = (rx, ry)=> new THREE.MeshStandardMaterial({
    map: texRepeat(asphalt, rx, ry), roughnessMap: texRepeat(rough, rx, ry),
    color:0x8d9bc0, roughness:0.52, metalness:0.36, envMapIntensity:1.35
  });
  const roadMat = mkWet(3, 62);
  const roadMatH = mkWet(62, 3);
  const len = D.cityHalf*2 + 8;
  for(const r of D.roads){
    const v = new THREE.Mesh(G.plane, roadMat); v.rotation.x = -Math.PI/2; v.position.set(r, 0.02, 0); v.scale.set(12, len, 1); scene.add(v);
    const h = new THREE.Mesh(G.plane, roadMatH); h.rotation.x = -Math.PI/2; h.position.set(0, 0.021, r); h.scale.set(len, 12, 1); scene.add(h);
  }
  // intersections cover (y slightly above)
  const interMat = mkWet(2, 2);
  W._roadMats = [roadMat, roadMatH, interMat];
  for(const ix of D.roads) for(const iz of D.roads){
    const p = new THREE.Mesh(G.plane, interMat); p.rotation.x = -Math.PI/2; p.position.set(ix, 0.03, iz); p.scale.set(12, 12, 1); scene.add(p);
  }
  // ---- 웅덩이 (거울 같은 반사면) ----
  const puddleMat = new THREE.MeshStandardMaterial({color:0x8094c4, roughness:0.04, metalness:0.9, envMapIntensity:1.7, transparent:true, opacity:0.82, alphaMap:T.softMask(), depthWrite:false});
  W._puddleMat = puddleMat;
  const puddles = [
    [-38.6, 4, 2.8, 1.2, 0.4], [-41.8, -10, 1.8, 0.9, -0.5], [-39.2, 22, 2.4, 1.1, 0.2], [-40.8, 34, 2.0, 0.8, 0.9], [-42, -26, 2.2, 1.0, 0.1],
    // 확장 구역 외곽 도로 웅덩이
    [-78.6, -14, 2.4, 1.0, 0.3], [-81.2, 18, 2.8, 1.2, -0.4], [-38.4, -58, 2.6, 1.1, 0.2], [-41.6, -70, 2.0, 0.9, -0.3],
    [38.4, -52, 2.4, 1.0, 0.4], [41.2, -16, 2.8, 1.2, -0.2], [78.6, 24, 2.2, 1.0, 0.3], [81.0, -58, 2.6, 1.1, -0.5],
    [-24, 41.4, 2.6, 1.1, 0.2], [22, 38.6, 2.4, 1.0, -0.3], [-62, 41.8, 2.2, 0.9, 0.4], [64, 38.8, 2.6, 1.1, -0.2],
    [2.4, -64, 2.4, 1.0, 0.5], [-1.6, 60, 2.8, 1.2, -0.3], [-60, 78.6, 2.2, 0.9, 0.2], [58, 81.2, 2.4, 1.0, 0.3],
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
    W._puddleGlows.push(gm);
  }
  // ---- 젖은 노면 네온 반사 데칼 ----
  const wetGlow = (x, z, w, d, color, op, rot)=>{
    const base = Math.min(0.95, (op==null?0.2:op)*1.5);
    const m = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:T.pool(color), color:new THREE.Color(color).getHex(), transparent:true, opacity:base, depthWrite:false, blending:THREE.AdditiveBlending, fog:false}));
    m.rotation.set(-Math.PI/2, 0, rot||0); m.position.set(x, 0.047, z); m.scale.set(w, d, 1); m.renderOrder = 2; scene.add(m);
    W._wetGlows.push({m:m, base:base});
    return m;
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

  // ---- 구역별 네온 반사 데칼 (성수 붉은 벽돌 · 홍대 퍼플 · 강남 시안 · 명동 골드) ----
  wetGlow(-44, -57, 6.5, 5.0, '#ff7a45', 0.22, 0);  wetGlow(-51, -41, 7.5, 5.0, '#ff7a45', 0.20, 0);
  wetGlow(-44, -13, 6.0, 5.0, '#ffb06a', 0.20, 0);  wetGlow(-60, -44, 8.0, 5.0, '#ffd166', 0.18, 0);
  wetGlow(-44, 12, 6.0, 5.0, '#ff5c8a', 0.20, 0);   wetGlow(-43, 25, 8.0, 5.5, '#ffd166', 0.20, 0);
  wetGlow(-25, -41, 8.0, 5.0, '#ffb454', 0.20, 0); wetGlow(-64, 0, 8.0, 4.5, '#ffb454', 0.16, 0);
  wetGlow(42, -55, 5.5, 6.5, '#ff7eb6', 0.24, 0);  wetGlow(60, -41, 8.5, 5.0, '#ff5c8a', 0.20, 0);
  wetGlow(42, -14, 5.5, 6.5, '#ffd166', 0.20, 0);  wetGlow(42, 12, 5.5, 6.0, '#ff6b9d', 0.22, 0);
  wetGlow(56, 0, 8.0, 4.5, '#c77dff', 0.18, 0);   wetGlow(42, -55, 2.2, 8.5, '#ff7eb6', 0.26, 0);
  wetGlow(2, -66, 6.5, 5.5, '#ff8a5c', 0.18, 0);  wetGlow(15, -41, 8.0, 4.8, '#ff5c5c', 0.18, 0);
  wetGlow(63, -27, 9.0, 7.0, '#7dffb0', 0.13, 0); wetGlow(60, 22, 9.0, 7.0, '#c77dff', 0.16, 0);
  wetGlow(-66, 41, 8.0, 5.0, '#ffd166', 0.22, 0);  wetGlow(-44, 62, 6.0, 7.0, '#ffe2a8', 0.18, 0);
  wetGlow(-25, 41, 8.5, 5.0, '#ff4d4d', 0.22, 0);  wetGlow(-4, 63, 6.5, 6.5, '#ff7a45', 0.20, 0);
  wetGlow(13, 41, 7.5, 5.0, '#ffcf5a', 0.18, 0);   wetGlow(42, 56, 6.0, 7.0, '#ffcf8a', 0.20, 0);
  wetGlow(-66, 43.4, 1.8, 6.4, '#ffcf5a', 0.24, 0);
  wetGlow(-22, 43.4, 1.8, 6.4, '#5ce1e6', 0.18, 0);
  wetGlow(24, 42.8, 2.0, 6.8, '#5ce1e6', 0.20, 0);

  // ---- v14 — 가로등 반사 스트립: 각지고 과하게 밝던 스트립을 더 좁고 은은한 보케형 반사로 다듬음 (v22 — D.blocks 순회) ----
  W._wetStreaks = [];
  for(const z of D.blocks){
    W._wetStreaks.push(wetGlow( 5.2, z, 1.55, 9.5, '#ffc98a', 0.085, 0));
    W._wetStreaks.push(wetGlow(-5.2, z, 1.55, 9.5, '#ffc98a', 0.085, 0));
  }
  for(const x of D.blocks){
    W._wetStreaks.push(wetGlow(x,  5.2, 9.5, 1.55, '#ffd9a0', 0.075, 0));
    W._wetStreaks.push(wetGlow(x, -5.2, 9.5, 1.55, '#ffd9a0', 0.075, 0));
  }

  // ---- v13 — 노란 중앙선 + 흰 차선 점선 (마모된 페인트 · 인스턴싱) ----
  const centerMat = new THREE.MeshBasicMaterial({map:T.paintWear('#f4c94a'), transparent:true, opacity:0.82});
  const centerGeo = new THREE.PlaneGeometry(0.18, 2.4); centerGeo.rotateX(-Math.PI/2);
  const centerList = [];
  for(const r of D.roads){
    for(let s=-D.cityHalf+2; s<=D.cityHalf-2; s+=5.2){
      if(D.roads.some(ix=>Math.abs(s-ix) < 9)) continue;
      centerList.push([r, s, 0]);
      centerList.push([s, r, Math.PI/2]);
    }
  }
  const cMesh = new THREE.InstancedMesh(centerGeo, centerMat, centerList.length);
  centerList.forEach((d,i)=>{ dummy.position.set(d[0], 0.045, d[1]); dummy.rotation.set(0, d[2], 0); dummy.scale.set(1,1,1); dummy.updateMatrix(); cMesh.setMatrixAt(i, dummy.matrix); });
  cMesh.instanceMatrix.needsUpdate = true; scene.add(cMesh);
  // 흰 차선 구분 점선 (대로 중심 ±3.05m)
  const laneMat = new THREE.MeshBasicMaterial({map:T.paintWear('#e8eefc'), transparent:true, opacity:0.68});
  const laneGeo = new THREE.PlaneGeometry(0.14, 2.0); laneGeo.rotateX(-Math.PI/2);
  const laneList = [];
  for(const r of D.roads){
    for(const off of [-3.05, 3.05]){
      for(let s=-D.cityHalf+2; s<=D.cityHalf-2; s+=5.2){
        if(D.roads.some(ix=>Math.abs(s-ix) < 9)) continue;
        laneList.push([r + off, s, 0]);
        laneList.push([s, r + off, Math.PI/2]);
      }
    }
  }
  const lMesh = new THREE.InstancedMesh(laneGeo, laneMat, laneList.length);
  laneList.forEach((d,i)=>{ dummy.position.set(d[0], 0.044, d[1]); dummy.rotation.set(0, d[2], 0); dummy.scale.set(1,1,1); dummy.updateMatrix(); lMesh.setMatrixAt(i, dummy.matrix); });
  lMesh.instanceMatrix.needsUpdate = true; scene.add(lMesh);

  // crosswalks + stop lines — 선명한 횡단보도 (마모된 흰 페인트)
  const cwMat = new THREE.MeshBasicMaterial({map:T.paintWear('#eef3ff'), transparent:true, opacity:0.78});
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
  const blockPav = new THREE.MeshStandardMaterial({map:texRepeat(pav, 7, 7), color:0xa6b0cc, roughness:0.6, metalness:0.3, envMapIntensity:0.8});
  for(const cx of D.blocks) for(const cz of D.blocks){
    if(cx === -20 && cz === 20) continue; // plaza has own floor
    const b = new THREE.Mesh(G.box, blockPav); b.position.set(cx, 0.08, cz); b.scale.set(28, 0.16, 28); scene.add(b);
  }
  const stripMat = new THREE.MeshStandardMaterial({map:texRepeat(pav, 34, 1), color:0x99a3be, roughness:0.62, metalness:0.28, envMapIntensity:0.75});
  const sEdge = D.cityHalf - 5.6, sLen = D.cityHalf*2 - 8;
  const strips = [[0,-sEdge,sLen,1.2],[0,sEdge,sLen,1.2],[-sEdge,0,1.2,sLen],[sEdge,0,1.2,sLen]];
  for(const s of strips){ const b = new THREE.Mesh(G.box, stripMat); b.position.set(s[0], 0.08, s[1]); b.scale.set(s[2], 0.16, s[3]); scene.add(b); }
  // ---- 보도 연석(커브) — 턱을 또렷하게 ----
  const curbMat = SR.mat(0x7c86a8, 0x161d3a, 0.5);
  const curbGlow = SR.mat(0x8f9ac2, 0x27305c, 0.6);
  for(const cx of D.blocks) for(const cz of D.blocks){
    if(cx === -20 && cz === 20) continue;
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
/* v82 — 신호등 밀도 완화: 7×7=49개 교차로 중 체커보드 25곳(약 49% 축소)만 신호 운영.
   교차로 격자 인덱스 i=(ix+120)/40 · j=(iz+120)/40 의 (i+j) 짝수 = 주요 교차로.
   → 도로별 신호 간격 40m → 80m (짧은 연속 교차로 제거) · 3D 신호등(sigHeads)·시세 위반 판정 모두 이 함수 하나만 본다(1:1 정합) */
W.hasSignal = function(ix, iz){
  const i = Math.round((ix + 120) / 40), j = Math.round((iz + 120) / 40);
  return (((i + j) % 2) + 2) % 2 === 0;
};
function sigOffset(ix, iz){ return ((((ix+120)/40)*3 + ((iz+120)/40)*5) % 7 + 7) % 7; }
/* v85 — 🚦 신호등 주행 쾌적화: 초록 19초(구 10초의 1.9배) · 노란불 3.0초 예고(구 2초) · 전환 후 전방향 all-red 1초 · 주기 46초
   · NS: 0~19 green / 19~22 yellow / 22~46 red(24초, 22~23 all-red)
   · EW: 23~42 green / 42~45 yellow / 45~46 + 0~23 red(24초, 45~46 all-red)
   · redAge 는 빨간불이 시작된 뒤 흐른 시간(초) — 단속 유예 D.traffic.redGrace(3.5초) 판정에 그대로 쓰인다 */
const SIG_T = { green:19, yellow:3, allRed:1, cycle:46 };
W.sigTiming = SIG_T;
const SIG_CYC = SIG_T.cycle;                                          // 46
const SIG_NS_RED = SIG_T.green + SIG_T.yellow;                        // 22
const SIG_EW_G = SIG_NS_RED + SIG_T.allRed;                           // 23
const SIG_EW_Y = SIG_EW_G + SIG_T.green;                              // 42
const SIG_EW_R = SIG_EW_Y + SIG_T.yellow;                             // 45
W.signalInfo = function(ix, iz, axis, t){
  if(!W.hasSignal(ix, iz)) return null;
  const p = (((t + sigOffset(ix,iz)) % SIG_CYC) + SIG_CYC) % SIG_CYC;
  if(axis === 'NS'){
    if(p < SIG_T.green) return {state:'green', redAge:0, phase:p};
    if(p < SIG_NS_RED) return {state:'yellow', redAge:0, phase:p};
    return {state:'red', redAge:p - SIG_NS_RED, phase:p};
  } else {
    if(p >= SIG_EW_G && p < SIG_EW_Y) return {state:'green', redAge:0, phase:p};
    if(p >= SIG_EW_Y && p < SIG_EW_R) return {state:'yellow', redAge:0, phase:p};
    return {state:'red', redAge:(p >= SIG_EW_R ? p - SIG_EW_R : p + SIG_T.allRed), phase:p};   // 45~46 red → wrap 후 0~23 도 red (빨간불 경과 = p+1)
  }
};
W.signalAt = function(ix, iz, axis, t){
  const s = W.signalInfo(ix, iz, axis, t);
  return s ? s.state : null;
};
/* 현재 위치가 교차로 안이면 {ix, iz, key, state, redAge} 반환 · 신호 없는 교차로는 null */
W.signalAtPos = function(x, z, axis, t){
  let ix = null, iz = null, best = 99;
  for(const r of D.roads){ const d = Math.abs(x - r); if(d < best){ best = d; ix = r; } }
  if(best > D.roadHalf + 1.2) return null;
  best = 99;
  for(const r of D.roads){ const d = Math.abs(z - r); if(d < best){ best = d; iz = r; } }
  if(best > D.roadHalf + 1.2) return null;
  const si = W.signalInfo(ix, iz, axis, t);
  if(!si) return null;
  return {ix:ix, iz:iz, key:ix+','+iz, state:si.state, redAge:si.redAge};
};
/* v86 — 🚦 신호등 남은 시간: 현재 표시(초록/노랑/빨강)가 끝나고 다음 표시로 바뀌기까지 남은 시간(초)
   · NS 초록→노랑까지 SIG_T.green−p / 노랑→빨강까지 SIG_NS_RED−p / 빨강→초록까지 cycle−p
   · EW 초록→노랑까지 SIG_EW_Y−p / 노랑→빨강까지 SIG_EW_R−p / 빨강→초록까지(p<EW_G) EW_G−p 아니면 cycle−p+EW_G
   · sec = 표시용 정수 초(1 이상 · 남은 시간이 0에 가까우면 1) · total = 현재 표시의 전체 길이(진행 바 비율용) */
W.sigRemain = function(ix, iz, axis, t){
  const si = W.signalInfo(ix, iz, axis, t);
  if(!si) return null;
  const p = si.phase;
  let remain, total;
  if(axis === 'NS'){
    if(si.state === 'green'){ remain = SIG_T.green - p; total = SIG_T.green; }
    else if(si.state === 'yellow'){ remain = SIG_NS_RED - p; total = SIG_T.yellow; }
    else { remain = SIG_CYC - p; total = SIG_CYC - SIG_NS_RED; }
  } else {
    if(si.state === 'green'){ remain = SIG_EW_Y - p; total = SIG_T.green; }
    else if(si.state === 'yellow'){ remain = SIG_EW_R - p; total = SIG_T.yellow; }
    else { remain = (p < SIG_EW_G) ? (SIG_EW_G - p) : (SIG_CYC - p + SIG_EW_G); total = SIG_CYC - SIG_T.green - SIG_T.yellow; }
  }
  remain = Math.max(0, remain);
  return { state:si.state, redAge:si.redAge, phase:p, remain:remain, total:total, sec:Math.max(1, Math.ceil(remain - 1e-6)) };
};
function buildSignals(){
  // v82 — 신호 운영 교차로(체커보드 25곳)만 신호등 생성 · InstancedMesh(공용 지오메트리·머티리얼)로 저비용 렌더
  const poleMat = SR.mat(0x20242f);
  const headMat = SR.mat(0x0d1018);
  const bulbMat = new THREE.MeshBasicMaterial({color:0xffffff, fog:false, toneMapped:false});
  const R = D.roads, N = R.length;
  const sigList = []; for(const ix of R) for(const iz of R) if(W.hasSignal(ix, iz)) sigList.push([ix, iz]);
  W.sigCount = sigList.length; W.sigTotal = N*N;
  const poleN = sigList.length*4, headN = sigList.length*4;
  const poles = new THREE.InstancedMesh(G.cyl, poleMat, poleN);
  const arms = new THREE.InstancedMesh(G.box, poleMat, headN);
  const houses = new THREE.InstancedMesh(G.box, headMat, headN);
  const bR = new THREE.InstancedMesh(G.circle, bulbMat, headN);
  const bY = new THREE.InstancedMesh(G.circle, bulbMat, headN);
  const bG = new THREE.InstancedMesh(G.circle, bulbMat, headN);
  for(const m of [poles, arms, houses, bR, bY, bG]) m.frustumCulled = false;
  const d = new THREE.Object3D();
  let pi = 0, hi = 0;
  const cOn = {r:new THREE.Color(0xff3048), y:new THREE.Color(0xffc531), g:new THREE.Color(0x3dff8a)};
  const cOff = {r:new THREE.Color(0x1f0609), y:new THREE.Color(0x1f1704), g:new THREE.Color(0x061a0e)};
  for(const sg of sigList){
    const ix = sg[0], iz = sg[1];
    for(const sx of [-1,1]) for(const sz of [-1,1]){
      d.position.set(ix + sx*7.4, 2.8, iz + sz*7.4); d.rotation.set(0,0,0); d.scale.set(0.09, 5.6, 0.09); d.updateMatrix(); poles.setMatrixAt(pi++, d.matrix);
    }
    const defs = [
      [ix + 3.2, iz + 7.0, 0, 'NS', ix + 7.4, iz + 7.4],
      [ix - 3.2, iz - 7.0, Math.PI, 'NS', ix - 7.4, iz - 7.4],
      [ix - 7.0, iz + 3.2, -Math.PI/2, 'EW', ix - 7.4, iz + 7.4],
      [ix + 7.0, iz - 3.2, Math.PI/2, 'EW', ix + 7.4, iz - 7.4]
    ];
    for(const dd of defs){
      d.rotation.set(0,0,0); d.scale.set(1,1,1);
      d.position.set((dd[4]+dd[0])/2, 5.7, (dd[5]+dd[1])/2); d.scale.set(Math.abs(dd[0]-dd[4])+0.12, 0.1, Math.abs(dd[1]-dd[5])+0.12); d.updateMatrix(); arms.setMatrixAt(hi, d.matrix);
      d.position.set(dd[0], 4.85, dd[1]); d.rotation.set(0, dd[2], 0); d.scale.set(0.46, 1.2, 0.28); d.updateMatrix(); houses.setMatrixAt(hi, d.matrix);
      const ys = [0.36, 0, -0.36], nx = Math.sin(dd[2])*0.15, nz = Math.cos(dd[2])*0.15;
      const setB = (mesh, k, c)=>{ d.position.set(dd[0] + nx, 4.85 + ys[k], dd[1] + nz); d.rotation.set(0, dd[2], 0); d.scale.set(0.155, 0.155, 1); d.updateMatrix(); mesh.setMatrixAt(hi, d.matrix); mesh.setColorAt(hi, c); };
      setB(bR, 0, cOff.r); setB(bY, 1, cOff.y); setB(bG, 2, cOff.g);
      W.sigHeads.push({ix:ix, iz:iz, axis:dd[3], idx:hi, state:''});
      hi++;
    }
  }
  for(const m of [poles, arms, houses, bR, bY, bG]){ m.instanceMatrix.needsUpdate = true; scene.add(m); }
  for(const m of [bR, bY, bG]) if(m.instanceColor) m.instanceColor.needsUpdate = true;
  W.sigBulbs = {r:bR, y:bY, g:bG};
  W.sigColors = {on:cOn, off:cOff};
  W.sigPoles = {poles:poles, arms:arms, houses:houses};
}
function updateSignals(t){
  const B = W.sigBulbs; if(!B) return;
  let dirty = false;
  const C = W.sigColors;
  for(const h of W.sigHeads){
    const st = W.signalAt(h.ix, h.iz, h.axis, t);
    if(!st || st === h.state) continue;
    h.state = st;
    B.r.setColorAt(h.idx, st === 'red' ? C.on.r : C.off.r);
    B.y.setColorAt(h.idx, st === 'yellow' ? C.on.y : C.off.y);
    B.g.setColorAt(h.idx, st === 'green' ? C.on.g : C.off.g);
    dirty = true;
  }
  if(dirty){ B.r.instanceColor.needsUpdate = true; B.y.instanceColor.needsUpdate = true; B.g.instanceColor.needsUpdate = true; }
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
    {axis:'x', line:40,  dir:-1, s:-20, color:0xd8dce6, cruise:7.8},
    // 확장 외곽 도로 (성수 · 홍대 · 강남)
    {axis:'z', line:-80, dir:1,  s:-40, color:0xe8e2d2, cruise:8.4},
    {axis:'z', line:-80, dir:-1, s:30,  color:0x5a2a3a, cruise:7.8},
    {axis:'z', line:80,  dir:-1, s:-30, color:0x2a4a5a, cruise:8.6},
    {axis:'z', line:80,  dir:1,  s:44,  color:0xf2b632, cruise:8.0, taxi:true},
    {axis:'x', line:-80, dir:-1, s:36,  color:0xd8dce6, cruise:8.2},
    {axis:'x', line:80,  dir:1,  s:-44, color:0x3a2a5a, cruise:8.4},
    {axis:'x', line:80,  dir:-1, s:14,  color:0xcfd3dd, cruise:8.0},
    // v22 확장 외곽 도로(±120)
    {axis:'z', line:-120, dir:1,  s:-70, color:0xd8cfe8, cruise:8.6},
    {axis:'z', line:-120, dir:-1, s:60,  color:0x3a5a6a, cruise:8.0},
    {axis:'z', line:120,  dir:1,  s:-56, color:0x7a2a3a, cruise:8.4},
    {axis:'z', line:120,  dir:-1, s:74,  color:0xf2b632, cruise:8.0, taxi:true},
    {axis:'x', line:-120, dir:1,  s:-60, color:0xcfd3dd, cruise:8.2},
    {axis:'x', line:120,  dir:-1, s:66,  color:0x2a3a5a, cruise:8.4}
  ];
  for(const d of defs){
    const g = A.buildCar(d.color, d.taxi); scene.add(g);
    // v22.1 — 거리 LOD 버킷: near(근거리 디테일) / mid(타이어) / core(차체·유리)
    const near = [], mid = [];
    g.traverse(o=>{ if(!(o.isMesh || o.isSprite)) return; const t = o.userData.lod; if(t === 1) near.push(o); else if(t === 2) mid.push(o); });
    W.cars.push({g:g, axis:d.axis, line:d.line, dir:d.dir, s:d.s, v:d.cruise*0.6, cruise:d.cruise, near:near, mid:mid, lod:-1});
  }
}
function updateCars(dt, t, camPos){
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
    if(c.s > D.bound + 16){ c.s = -(D.bound + 16); }
    if(c.s < -(D.bound + 16)){ c.s = D.bound + 16; }
    let px, pz, ry;
    if(c.axis==='z'){ px = c.line - c.dir*2.25; pz = c.s; ry = c.dir > 0 ? 0 : Math.PI; }
    else { px = c.s; pz = c.line + c.dir*2.25; ry = c.dir > 0 ? Math.PI/2 : -Math.PI/2; }
    c.g.position.set(px, 0, pz); c.g.rotation.y = ry;
    // v22.1 거리 LOD — 42m↓ 전체 · 70m↓ 차체+타이어 · 115m↓ 차체만 · 그 밖은 그리지 않음
    if(camPos){
      const dx = px - camPos.x, dz = pz - camPos.z, d2 = dx*dx + dz*dz;
      const st = d2 > 115*115 ? 0 : (d2 > 70*70 ? 1 : (d2 > 42*42 ? 2 : 3));
      if(st !== c.lod){
        c.lod = st;
        c.g.visible = st > 0;
        for(let i=0;i<c.near.length;i++) c.near[i].visible = st >= 3;
        for(let i=0;i<c.mid.length;i++) c.mid[i].visible = st >= 2;
      }
    }
  }
}

/* ---------- 보행자 ---------- */
function buildPeds(){
  const coats = [0xd94f5c, 0x3f7cac, 0xe8c26a, 0x5a9e7a, 0x8a6bbf, 0xc47a4a, 0x4a4f6a, 0xbf5a8a, 0xe8e4dc, 0x2c3340, 0xe07a5f, 0x4f9fa8, 0x1f2a44, 0xf0d9b8];
  const pants = [0x20242e, 0x2a3a55, 0x3a3a42, 0x2a2a30, 0x4a4038, 0x1a2030];
  // v13 — 명동 4개 블록은 3명씩, 새 구역 12개 블록은 1명씩 (블록 순회)
  let bi = 0;
  for(const cx of D.blocks) for(const cz of D.blocks){
    const inner = Math.abs(cx) === 20 && Math.abs(cz) === 20;
    const outer = Math.abs(cx) > 80 || Math.abs(cz) > 80;   // v22 — 바깥 링 블록
    const n = inner ? 3 : 1;
    // v22 — 외곽 링은 절반만 배치 (기존 24명 + 10명)
    if(outer && (bi % 2 === 0)){ bi++; continue; }
    // 명동역 8번 출구(지하철 입구) 쪽 인도는 건물 벽 가까이 붙어 통행
    const half = (cx === 20 && cz === -20) ? 11.15 : 12.2;
    for(let k=0;k<n;k++){
      const g = A.buildPed(U.pick(coats), U.pick(pants)); scene.add(g);
      W.peds.push({g:g, cx:cx, cz:cz, half:half, side:(bi+k)%4, s:U.rand(0, half*8), dir:Math.random()<0.5?1:-1, speed:U.rand(1.0,1.55), phase:Math.random()*6});
    }
    bi++;
  }
  // v13 — 대로 양측 인도 산책 행인 (왕복) : 주행샷에서 인도 위 행인이 자연스럽게 보이도록
  const walkers = [
    [ 8.15, 33, -27.2, 1, 1.25], [-8.25, 32, -27.5, -1, 1.15], [ 8.05, -26.8, -7.5, -1, 1.05], [-8.2, 6.5, 33.5, 1, 1.3],
    [ 8.2, 6.5, 22.5, -1, 1.1], [-8.1, 33.5, 8.0, -1, 1.2], [-8.15, -22.0, -33.0, -1, 1.22], [ 8.15, 30.0, 7.0, -1, 1.12]
  ];
  for(const a of walkers){
    const g = A.buildPed(U.pick(coats), U.pick(pants)); scene.add(g);
    W.peds.push({g:g, kind:'line', x:a[0], z1:a[1], z2:a[2], z:a[1] + (a[2]-a[1])*Math.random(), dir:a[3], speed:a[4]*U.rand(0.9, 1.1), phase:Math.random()*6});
  }
}
function updatePeds(dt, t, camPos){
  for(const p of W.peds){
    let x, z, ry;
    if(p.kind === 'line'){
      p.z += p.dir * p.speed * dt;
      if(p.z > p.z1){ p.z = p.z1; p.dir = -1; }
      else if(p.z < p.z2){ p.z = p.z2; p.dir = 1; }
      x = p.x; z = p.z; ry = p.dir > 0 ? 0 : Math.PI;
    } else {
      const h = p.half; // half width of loop
      p.s += p.dir * p.speed * dt;
      const per = h*8; if(p.s > per) p.s -= per; if(p.s < 0) p.s += per;
      // perimeter of square centered (cx,cz) from (-h,-h) clockwise
      let s = p.s;
      if(s < h*2){ x = p.cx - h + s; z = p.cz - h; ry = Math.PI/2; }
      else if(s < h*4){ s -= h*2; x = p.cx + h; z = p.cz - h + s; ry = 0; }
      else if(s < h*6){ s -= h*4; x = p.cx + h - s; z = p.cz + h; ry = -Math.PI/2; }
      else { s -= h*6; x = p.cx - h; z = p.cz + h - s; ry = Math.PI; }
      if(p.dir < 0) ry += Math.PI;
    }
    p.g.position.set(x, 0.16, z); p.g.rotation.y = ry;
    const ud = p.g.userData;
    const legs = ud.legs, arms = ud.arms;
    p.phase += dt * p.speed * 3.7;
    const sw = Math.sin(p.phase);
    if(legs){ legs[0].rotation.x = sw*0.58; legs[1].rotation.x = -sw*0.58; }
    if(arms){ arms[0].rotation.x = -sw*0.42; arms[1].rotation.x = sw*0.42; }
    p.g.position.y = 0.16 + Math.abs(Math.sin(p.phase))*0.035;
    if(ud.armL) ud.armL.rotation.x = -sw*0.45;
    // v22.1 거리 컬링 — 62m 밖 행인은 그리지 않음 (작은 실루엣 · 드로우콜 절감)
    if(camPos){
      const dx = x - camPos.x, dz = z - camPos.z;
      p.g.visible = (dx*dx + dz*dz) <= 62*62;
    }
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
  W._snow = snow;
}
function updateSnow(dt, t, cx, cz){
  if(!snow || !snow.visible) return;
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

/* ---------- v14 — 비 오는 밤 빗방울 (LineSegments 1 드로우콜) ---------- */
let rain = null, rainData = null;
function buildRain(){
  const N = 780;
  const pos = new Float32Array(N*6);
  rainData = new Float32Array(N*3); // speed, phase, len
  for(let i=0;i<N;i++){
    const x = U.rand(-28,28), y = U.rand(0,22), z = U.rand(-28,28);
    const len = U.rand(0.45, 0.95);
    pos[i*6]=x; pos[i*6+1]=y; pos[i*6+2]=z;
    pos[i*6+3]=x+0.05; pos[i*6+4]=y+len; pos[i*6+5]=z;
    rainData[i*3]=U.rand(16,25); rainData[i*3+1]=U.rand(0,6.28); rainData[i*3+2]=len;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.LineBasicMaterial({color:0xc4d8f2, transparent:true, opacity:0.36, depthWrite:false, blending:THREE.AdditiveBlending, fog:false, toneMapped:false});
  rain = new THREE.LineSegments(geo, mat); rain.frustumCulled = false; rain.visible = false; rain.renderOrder = 3;
  scene.add(rain); W._rain = rain;
}
function updateRain(dt, t, cx, cz){
  if(!rain || !rain.visible) return;
  rain.position.x = cx; rain.position.z = cz;
  const p = rain.geometry.attributes.position.array;
  for(let i=0;i<p.length/6;i++){
    const sp = rainData[i*3], ph = rainData[i*3+1], len = rainData[i*3+2];
    let y = p[i*6+1] - sp*dt;
    let x = p[i*6] + (1.4 + Math.sin(t*0.8 + ph)*0.6)*dt;
    if(y < 0){ y += 22; x = U.rand(-28, 28); }
    if(x > 28) x -= 56; if(x < -28) x += 56;
    p[i*6] = x; p[i*6+1] = y;
    p[i*6+3] = x + 0.05; p[i*6+4] = y + len;
  }
  rain.geometry.attributes.position.needsUpdate = true;
}

/* ---------- v14 — 인도 디테일: 카페 테라스 · 스트링 불빛 · 벤치 · 버스정류장 유리 셸터 ---------- */
/* ---------- v15 — 전 구역(성수·홍대·강남) 인도 힐링 소품 확장: 회전 지원 · 인스턴싱 유지 ---------- */
function buildStreetLife(){
  const d = new THREE.Object3D();
  const woodMat = SR.mat(0x4a3323, 0x120c08, 0.25);
  const darkMetal = SR.mat(0x23283a, 0x0a0d16, 0.4);
  const warmBulbMat = new THREE.MeshBasicMaterial({color:0xffffff, toneMapped:false, fog:false});
  const warmPoolMat = new THREE.MeshBasicMaterial({map:T.pool('#ffcf8a'), color:0xffcf8a, transparent:true, opacity:0.28, depthWrite:false, blending:THREE.AdditiveBlending, fog:false, toneMapped:false});
  const cBulb = new THREE.Color(0xffd898).convertSRGBToLinear();
  const cBulbCool = new THREE.Color(0xbfd9ff).convertSRGBToLinear();
  const cos = Math.cos, sin = Math.sin;

  // --- 카페 테라스 (명동 4곳 + v15 성수·홍대·강남 확장) — {x, z, ry?, cool?} ---
  const terraces = [
    // 명동 대로 양측 인도 (v14 · v15 — 인도 폭에 맞게 보정: 백화점 벽면·교차로 도로 위에 걸쳐 있던 두 곳을 인도 안으로)
    {x: 7.55, z: -11.6}, {x: 7.70, z: 7.2},
    {x: -9.30, z: 13.4}, {x: -9.20, z: -7.4},
    // v15 성수동 — 붉은 벽돌 팝업 골목 · 카페 테라스 광장 · 포차 골목 · 북쪽 포켓
    {x: -49.9, z: 23.0}, {x: -49.9, z: 28.4},
    {x: -51.6, z: -30.4}, {x: -51.6, z: -25.6},
    {x: -29.5, z: -58.1}, {x: -22.5, z: -58.1},
    {x: -55.0, z: -70.4},
    // v15 홍대·연남 — 떡볶이 옆 포켓 · 연남 골목 포켓 · 버스킹 광장
    {x: 29.4, z: -50.6}, {x: 65.2, z: -59.4},
    {x: 60.0, z: 32.0, ry: Math.PI/2},
    // v15 강남·역삼 (모던 쿨톤 테라스)
    {x: -12.2, z: 47.6, cool:1}, {x: -12.2, z: 50.4, cool:1},
    {x: 25.3, z: 49.6, cool:1}, {x: 25.3, z: 53.2, cool:1},
    {x: 71.0, z: 52.2, cool:1}
  ];
  const NT = terraces.length;
  const tTop = new THREE.InstancedMesh(G.cyl, woodMat, NT);
  const tLeg = new THREE.InstancedMesh(G.cyl, darkMetal, NT);
  const stools = new THREE.InstancedMesh(G.box, woodMat, NT*2);
  const backs = new THREE.InstancedMesh(G.box, woodMat, NT*2);
  const poles = new THREE.InstancedMesh(G.cyl, darkMetal, NT*2);
  const tPool = new THREE.InstancedMesh(G.plane, warmPoolMat, NT);

  // --- 스트링 라이트 라인 (기둥 2개 + 전구 n개) : [x1,z1,x2,z2,높이,전구수,처짐] ---
  const stringLines = [
    // 성수 팝업 골목 — 골목 위를 가로지르는 따뜻한 스트링 3줄
    [-57.6, 22.4, -48.4, 22.4, 3.35, 9, 0.42],
    [-57.6, 26.5, -48.4, 26.5, 3.35, 9, 0.42],
    [-57.6, 30.6, -48.4, 30.6, 3.35, 9, 0.42],
    // 성수 카페 테라스 광장
    [-57.9, -28.0, -46.6, -28.0, 3.35, 8, 0.40],
    // 성수 감자탕 뒤 골목 (북쪽 포켓)
    [-61.4, -70.9, -47.4, -67.6, 3.20, 9, 0.42],
    // 성수 포차 골목 (을지로 골목포차 옆 좁은 골목)
    [-30.6, -59.1, -30.6, -56.9, 3.00, 4, 0.16],
    [-26.0, -59.1, -26.0, -56.9, 3.00, 4, 0.16],
    [-21.4, -59.1, -21.4, -56.9, 3.00, 4, 0.16],
    // 홍대 버스킹 광장 (관객석 위 스트링 2줄)
    [60.4, 29.8, 72.6, 29.8, 3.30, 9, 0.40],
    [60.4, 32.1, 72.6, 32.1, 3.30, 9, 0.40],
    // 홍대 떡볶이 옆 포켓
    [23.5, -50.4, 33.5, -50.4, 3.20, 8, 0.36],
    // 강남 24시 국밥 옆 인도
    [20.8, 47.3, 33.2, 47.3, 3.20, 8, 0.36],
    // 강남 타워 옆 인도
    [57.8, 56.8, 72.8, 48.6, 3.25, 9, 0.42]
  ];
  const NP = stringLines.length * 2;
  const sPoles = new THREE.InstancedMesh(G.cyl, darkMetal, NP);
  const bulbTotal = NT*5 + stringLines.reduce((s,l)=>s+l[5], 0);
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 6, 5), warmBulbMat, bulbTotal);
  const bp = new Float32Array(bulbTotal*3), bc = new Float32Array(bulbTotal*3);
  let bi = 0;
  const setBulb = (px, py, pz, col)=>{
    d.position.set(px, py, pz); d.rotation.set(0,0,0); d.scale.set(1,1,1); d.updateMatrix();
    bulbs.setMatrixAt(bi, d.matrix); bulbs.setColorAt(bi, col);
    bp[bi*3] = px; bp[bi*3+1] = py; bp[bi*3+2] = pz;
    bc[bi*3] = col.r; bc[bi*3+1] = col.g; bc[bi*3+2] = col.b;
    bi++;
  };
  for(let i=0;i<NT;i++){
    const tr = terraces[i]; const ry = tr.ry||0; const c0 = cos(ry), s0 = sin(ry);
    const P = (ox, oz)=> ({ x: tr.x + ox*c0 + oz*s0, z: tr.z - ox*s0 + oz*c0 });
    const colB = tr.cool ? cBulbCool : cBulb;
    // 테이블
    let q = P(0, 0);
    d.rotation.set(0,0,0);
    d.position.set(q.x, 0.86, q.z); d.scale.set(0.38, 0.055, 0.38); d.updateMatrix(); tTop.setMatrixAt(i, d.matrix);
    d.position.set(q.x, 0.58, q.z); d.scale.set(0.045, 0.52, 0.045); d.updateMatrix(); tLeg.setMatrixAt(i, d.matrix);
    // 스툴 2개 (대로 쪽 / 건물 쪽)
    for(let k=0;k<2;k++){
      const ox = k ? -0.62 : 0.55;
      q = P(ox, 0);
      d.position.set(q.x, 0.68, q.z); d.rotation.set(0, ry, 0); d.scale.set(0.34, 0.07, 0.34); d.updateMatrix(); stools.setMatrixAt(i*2+k, d.matrix);
      q = P(ox + (k ? -0.14 : 0.14), 0);
      d.position.set(q.x, 0.93, q.z); d.rotation.set(0, ry, 0); d.scale.set(0.06, 0.46, 0.34); d.updateMatrix(); backs.setMatrixAt(i*2+k, d.matrix);
    }
    // 스트링 라이트 기둥 2개
    for(let k=0;k<2;k++){
      q = P(-0.58, k ? 1.15 : -1.15);
      d.rotation.set(0,0,0);
      d.position.set(q.x, 1.18, q.z); d.scale.set(0.035, 2.10, 0.035); d.updateMatrix(); poles.setMatrixAt(i*2+k, d.matrix);
    }
    // 스트링 전구 5개 (기둥 사이 처진 곡선)
    for(let k=0;k<5;k++){
      const tt = (k+0.5)/5;
      const qq = P(-0.58, -1.15 + tt*2.30);
      const py = 2.16 - Math.sin(tt*Math.PI)*0.16;
      setBulb(qq.x, py, qq.z, colB);
    }
    // 바닥 따뜻한 불빛 풀
    d.rotation.set(-Math.PI/2, 0, 0);
    d.position.set(q.x, 0.178, q.z); d.scale.set(3.6, 4.4, 1); d.updateMatrix(); tPool.setMatrixAt(i, d.matrix);
    d.rotation.set(0,0,0);
  }
  let spi = 0;
  for(const L of stringLines){
    const x1=L[0], z1=L[1], x2=L[2], z2=L[3], H=L[4], n=L[5], sag=L[6];
    for(const e of [[x1,z1],[x2,z2]]){
      d.rotation.set(0,0,0);
      d.position.set(e[0], 0.16 + H/2, e[1]); d.scale.set(0.048, H, 0.048); d.updateMatrix(); sPoles.setMatrixAt(spi++, d.matrix);
    }
    for(let k=0;k<n;k++){
      const tt = (k+0.5)/n;
      const px = x1 + (x2-x1)*tt, pz = z1 + (z2-z1)*tt;
      const py = 0.16 + H - 0.12 - Math.sin(tt*Math.PI)*sag;
      setBulb(px, py, pz, cBulb);
    }
  }
  tTop.instanceMatrix.needsUpdate = true; tLeg.instanceMatrix.needsUpdate = true; stools.instanceMatrix.needsUpdate = true;
  backs.instanceMatrix.needsUpdate = true; poles.instanceMatrix.needsUpdate = true; tPool.instanceMatrix.needsUpdate = true;
  sPoles.instanceMatrix.needsUpdate = true;
  bulbs.instanceMatrix.needsUpdate = true; if(bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
  scene.add(tTop); scene.add(tLeg); scene.add(stools); scene.add(backs); scene.add(poles); scene.add(tPool); scene.add(sPoles); scene.add(bulbs);
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.BufferAttribute(bp, 3));
  bg.setAttribute('color', new THREE.BufferAttribute(bc, 3));
  const bglow = new THREE.Points(bg, new THREE.PointsMaterial({map:T.glow('#ffffff'), size:1.15, transparent:true, opacity:0.95, depthWrite:false, blending:THREE.AdditiveBlending, vertexColors:true, sizeAttenuation:true, fog:false, toneMapped:false}));
  bglow.frustumCulled = false; scene.add(bglow);
  W._streetGlow = bglow; W._streetPoolMat = warmPoolMat; W._streetBulbCount = bulbTotal;

  // --- 벤치 (명동 2 + v15 구역별 벤치) : {x, z, ry} — ry=0이면 로컬 -x 방향을 바라봄 ---
  const benches = [
    {x:-9.25, z:23.6, ry:Math.PI}, {x:9.15, z:-6.4, ry:0},
    // v15 명동 — 남산뷰 벤치 (대로 북쪽 남산타워를 바라봄)
    {x:-7.6, z:22.2, ry:-Math.PI/2},
    // 성수동
    {x:-53.6, z:-47.1, ry:Math.PI/2}, {x:-55.4, z:21.2, ry:Math.PI}, {x:-56.4, z:-23.4, ry:Math.PI/2},
    // 홍대·연남 (버스킹 광장 관객석 + 포켓)
    {x:64.2, z:31.8, ry:-Math.PI/2}, {x:68.8, z:31.8, ry:-Math.PI/2},
    {x:31.8, z:-47.4, ry:Math.PI/2}, {x:69.8, z:-58.0, ry:0},
    // 강남·역삼 (캐노피 아래 · 전망대 · 각 인도 포켓)
    {x:-53.4, z:48.2, ry:Math.PI/2}, {x:-50.6, z:48.2, ry:Math.PI/2},
    {x:-48.4, z:53.6, ry:Math.PI},
    {x:-7.9, z:54.2, ry:Math.PI}, {x:32.0, z:51.5, ry:Math.PI}, {x:60.2, z:54.5, ry:0}
  ];
  const NB = benches.length;
  const bSeat = new THREE.InstancedMesh(G.box, woodMat, NB);
  const bBack = new THREE.InstancedMesh(G.box, woodMat, NB);
  const bLegs = new THREE.InstancedMesh(G.box, darkMetal, NB*2);
  for(let i=0;i<NB;i++){
    const b = benches[i], ry = b.ry||0, c = cos(ry), s = sin(ry);
    const P = (ox, oz)=> ({ x: b.x + ox*c + oz*s, z: b.z - ox*s + oz*c });
    let p = P(0, 0);
    d.rotation.set(0, ry, 0);
    d.position.set(p.x, 0.56, p.z); d.scale.set(0.46, 0.07, 1.9); d.updateMatrix(); bSeat.setMatrixAt(i, d.matrix);
    p = P(0.20, 0);
    d.position.set(p.x, 0.90, p.z); d.scale.set(0.06, 0.52, 1.9); d.updateMatrix(); bBack.setMatrixAt(i, d.matrix);
    for(let k=0;k<2;k++){
      p = P(0, k ? 0.75 : -0.75);
      d.position.set(p.x, 0.38, p.z); d.scale.set(0.42, 0.42, 0.07); d.updateMatrix(); bLegs.setMatrixAt(i*2+k, d.matrix);
    }
  }
  bSeat.instanceMatrix.needsUpdate = true; bBack.instanceMatrix.needsUpdate = true; bLegs.instanceMatrix.needsUpdate = true;
  scene.add(bSeat); scene.add(bBack); scene.add(bLegs);
  for(const b of benches){
    const alongZ = Math.abs(cos(b.ry||0)) > 0.5;   // ry 0/π → 긴 축이 z
    if(alongZ) addCollider(b.x, b.z, 0.5, 1.9); else addCollider(b.x, b.z, 1.9, 0.5);
  }

  // --- 버스정류장 유리 셸터 (명동 1 + v15 성수·홍대·강남) : {x, z, ry} — 열린 면이 로컬 -x, ry로 방향 회전 ---
  const shelters = [
    {x:7.60, z:21.5, ry:0},
    {x:-47.9, z:-32.8, ry:-Math.PI/2},   // 성수 (북쪽 도로 쪽)
    {x:55.4, z:32.4, ry:Math.PI/2},      // 홍대 버스킹 광장 남쪽
    {x:-8.4, z:50.2, ry:Math.PI},        // 강남 대로 서쪽 인도
    {x:66.0, z:47.6, ry:-Math.PI/2}      // 강남 타워 앞
  ];
  const W2 = 1.35, L2 = 3.4;
  const steel = SR.mat(0x39404f, 0x10141e, 0.35);
  const glassMat = new THREE.MeshBasicMaterial({color:0xa9c9e8, transparent:true, opacity:0.20, depthWrite:false, side:THREE.DoubleSide});
  for(const sh of shelters){
    const ry = sh.ry||0, g = new THREE.Group();
    g.position.set(sh.x, 0, sh.z); g.rotation.y = ry; scene.add(g);
    // 지붕 (반투명 유리 + 철제 테두리)
    const roof = new THREE.Mesh(G.box, glassMat); roof.scale.set(W2, 0.05, L2); roof.position.set(0, 2.52, 0); g.add(roof);
    for(const sz of [-1, 1]) addBox(g, steel, 0, 2.55, sz*(L2/2 - 0.05), W2 + 0.08, 0.10, 0.10);
    addBox(g, steel, W2/2 - 0.05, 2.55, 0, 0.10, 0.10, L2 + 0.08);
    // 뒷유리 (건물 쪽) + 프레임
    const back = new THREE.Mesh(G.plane, glassMat); back.position.set(W2/2 - 0.08, 1.32, 0); back.rotation.y = -Math.PI/2; back.scale.set(L2 - 0.16, 2.25, 1); g.add(back);
    addBox(g, steel, W2/2 - 0.08, 2.47, 0, 0.08, 0.08, L2);
    addBox(g, steel, W2/2 - 0.08, 0.20, 0, 0.08, 0.08, L2);
    // 기둥 3개 (대로 쪽 모서리)
    for(const dz of [-L2/2 + 0.08, 0, L2/2 - 0.08]) addBox(g, steel, -W2/2 + 0.08, 1.28, dz, 0.075, 2.46, 0.075);
    addBox(g, steel, -W2/2 + 0.08, 2.46, 0, 0.075, 0.075, L2 - 0.10);
    // 벤치 (셸터 안쪽) + 다리
    addBox(g, woodMat, 0.28, 0.66, 0, 0.42, 0.07, 2.3);
    for(const dz of [-0.85, 0.85]) addBox(g, darkMetal, 0.28, 0.42, dz, 0.34, 0.44, 0.06);
    // 지붕 아래 따뜻한 스트립 조명 + 은은한 글로우
    addBox(g, SR.matBasic(0xfff0d0, {fog:false}), 0, 2.44, 0, 0.14, 0.04, L2 - 0.7);
    const glow = SR.glowSprite(T.glow('#ffe6b8'), 0xffe6b8, 4.2, 0.42); glow.position.set(0, 2.1, 0); g.add(glow);
    // 정류장 표지판 (대로 쪽 기둥 위)
    const signTex = T.label('버스', 'BUS STOP', '#7fd8ff');
    const sign = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:signTex, transparent:true, depthWrite:false, side:THREE.DoubleSide, toneMapped:false, fog:false}));
    sign.position.set(-W2/2 - 0.02, 2.86, -L2/2 + 0.5); sign.rotation.y = -Math.PI/2; sign.scale.set(1.55, 0.52, 1); g.add(sign);
    addBox(g, steel, -W2/2 + 0.08, 2.96, -L2/2 + 0.5, 0.06, 0.5, 0.06);
    // 바닥 불빛 풀
    const pool = new THREE.Mesh(G.plane, poolMat('#ffd59a', 0.26));
    pool.rotation.x = -Math.PI/2; pool.position.set(0, 0.176, 0); pool.scale.set(4.2, 5.4, 1); g.add(pool);
    // 뒷유리 벽 충돌체 (회전 반영)
    const bx = sh.x + (W2/2 - 0.08)*cos(ry), bz = sh.z - (W2/2 - 0.08)*sin(ry);
    if(Math.abs(cos(ry)) > 0.5) addCollider(bx, bz, 0.28, L2); else addCollider(bx, bz, L2, 0.28);
  }
  W._streetProps = {terraces: terraces, benches: benches, stringLines: stringLines, shelters: shelters};
}

/* ---------- v15 — 구역 개성 포인트: 성수 붉은벽돌 팝업·테라스 · 홍대 버스킹 앰프/조명 · 강남 유리 캐노피/전망대 ---------- */
function brickTex(){
  if(W._brickTex) return W._brickTex;
  const cc = T.cnv(128, 128); const x = cc.x;
  x.fillStyle = '#2e1611'; x.fillRect(0, 0, 128, 128);
  const bw = 32, bh = 16;
  for(let row=0; row<8; row++){
    const off = (row % 2) * (bw/2);
    for(let col=-1; col<4; col++){
      const bx = col*bw + off + 2, by = row*bh + 2;
      const v = 0.80 + ((row*7 + col*13) % 5) * 0.055;
      x.fillStyle = 'rgb(' + Math.round(122*v) + ',' + Math.round(56*v) + ',' + Math.round(40*v) + ')';
      x.fillRect(bx, by, bw - 3, bh - 3);
      x.fillStyle = 'rgba(255,205,160,.10)'; x.fillRect(bx, by, bw - 3, 2);
    }
  }
  const t = T.tex(cc.c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); t.needsUpdate = true;
  W._brickTex = t;
  return t;
}
/* 성수 붉은 벽돌 미니 팝업 키오스크 (로컬 +z가 정면) */
function addBrickKiosk(x, z, ry, w, label, color){
  const g = new THREE.Group(); g.position.set(x, 0.16, z); g.rotation.y = ry; scene.add(g);
  const brickMat = new THREE.MeshLambertMaterial({map:brickTex(), color:0xffffff, emissive:0x2a120c, emissiveIntensity:0.28});
  const body = new THREE.Mesh(G.box, brickMat); body.scale.set(w, 2.75, 0.5); body.position.set(0, 1.375, 0); g.add(body);
  // 따뜻한 발광 창문 + 창틀
  const win = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:warmWindowTex(), toneMapped:false, fog:false}));
  win.position.set(0, 1.44, 0.26); win.scale.set(w*0.5, 1.12, 1); g.add(win);
  addBox(g, SR.mat(0x241512, 0x120908, 0.3), 0, 2.06, 0.27, w*0.56, 0.08, 0.08);
  addBox(g, SR.mat(0x241512, 0x120908, 0.3), 0, 0.82, 0.27, w*0.56, 0.08, 0.08);
  addBox(g, SR.mat(0x2a1a16, 0x140b09, 0.3), 0, 2.86, 0.02, w + 0.14, 0.14, 0.66);
  // 작은 네온 간판 + 받침
  const tex = T.neon(label, {color:color, w:512, h:150, size:72});
  const sign = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:tex, transparent:true, depthWrite:false, side:THREE.DoubleSide, toneMapped:false, fog:false}));
  sign.position.set(0, 3.30, 0.18); sign.scale.set(2.9, 0.85, 1); g.add(sign);
  addBox(g, SR.mat(0x1a100e, 0x0a0606, 0.3), 0, 3.30, 0.08, 3.0, 0.95, 0.10);
  const gl = SR.glowSprite(T.glow(color), new THREE.Color(color).getHex(), 3.2, 0.32); gl.position.set(0, 1.5, 0.55); g.add(gl);
  // 바닥 웜풀
  const pool = new THREE.Mesh(G.plane, poolMat('#ffcf8a', 0.24));
  pool.rotation.x = -Math.PI/2; pool.position.set(0, 0.03, 0.95); pool.scale.set(4.8, 4.2, 1); g.add(pool);
  // 충돌체 (회전 반영)
  if(Math.abs(Math.cos(ry)) > 0.5) addCollider(x, z, w + 0.1, 0.62); else addCollider(x, z, 0.62, w + 0.1);
  return g;
}
function addBuskingProps(){
  const steel = SR.mat(0x1c1c2c, 0x0a0a14, 0.4);
  // 앰프 2대 (무대 앞 양쪽)
  for(const s of [-1, 1]){
    const ax = 66.5 + s*3.75, az = 28.35;
    const g = new THREE.Group(); g.position.set(ax, 0.16, az); scene.add(g);
    addBox(g, SR.mat(0x14141a, 0x08080c, 0.3), 0, 0.55, 0, 0.95, 1.06, 0.56);
    const grille = new THREE.Mesh(G.plane, SR.mat(0x5a4526, 0x1c1408, 0.35)); grille.position.set(0, 0.52, 0.285); grille.scale.set(0.82, 0.78, 1); g.add(grille);
    addBox(g, SR.mat(0x2a1f10, 0x140d05, 0.3), 0, 1.0, 0.288, 0.82, 0.10, 0.04);
    for(let k=0;k<4;k++){
      const kn = new THREE.Mesh(G.cyl, SR.matBasic(0xffd166, {fog:false}));
      kn.rotation.x = Math.PI/2; kn.position.set(-0.27 + k*0.18, 1.0, 0.315); kn.scale.set(0.035, 0.02, 0.035); g.add(kn);
    }
    // 스피커 콘 2개 (원형)
    for(let k=0;k<2;k++){
      const ring = new THREE.Mesh(G.circle, SR.mat(0x3a3226, 0x18120a, 0.3)); ring.position.set(0, k ? 0.24 : 0.60, 0.288); ring.scale.set(0.30, 0.30, 1); g.add(ring);
      const cone = new THREE.Mesh(G.circle, SR.mat(0x0e0e13, 0x050508, 0.3)); cone.position.set(0, k ? 0.24 : 0.60, 0.29); cone.scale.set(0.22, 0.22, 1); g.add(cone);
    }
    addCollider(ax, az, 1.0, 0.6);
  }
  // 무대 조명 스탠드 2개 (퍼플/시안)
  for(const sp of [[61.4, 28.1, '#c77dff', 0xc77dff], [71.6, 28.1, '#5ce1e6', 0x5ce1e6]]){
    addCyl(scene, steel, sp[0], 0.16 + 1.3, sp[1], 0.035, 2.6);
    addCyl(scene, steel, sp[0], 0.16 + 0.03, sp[1], 0.26, 0.06);
    addBox(scene, SR.mat(0x121219, 0x06060a, 0.3), sp[0], 0.16 + 2.66, sp[1], 0.24, 0.24, 0.3);
    const gl = SR.glowSprite(T.glow(sp[2]), sp[3], 1.7, 0.8); gl.position.set(sp[0], 0.16 + 2.7, sp[1]); scene.add(gl);
    const pool = new THREE.Mesh(G.plane, poolMat(sp[3], 0.34));
    pool.rotation.x = -Math.PI/2; pool.position.set(sp[0], 0.185, sp[1] + 1.4); pool.scale.set(4.8, 4.8, 1); scene.add(pool);
  }
  // 무대 앞 모니터 스피커 2개
  for(const s of [-1.6, 1.6]) addBox(scene, SR.mat(0x16161d, 0x08080c, 0.3), 66.5 + s, 0.16 + 0.22, 27.7, 0.5, 0.42, 0.36, s*0.3);
}
function addGangnamModern(){
  // 1) 모던 유리 캐노피 (강남 대물장어 옆 인도 포켓)
  {
    const cx = -52.0, cz = 48.4, hw = 2.6, hd = 1.5, hy = 3.12;
    const steel = SR.mat(0x59637a, 0x1c2333, 0.45);
    const steelD = SR.mat(0x2a3142, 0x10141e, 0.4);
    const glass = new THREE.MeshBasicMaterial({color:0xbcd8f0, transparent:true, opacity:0.20, depthWrite:false, side:THREE.DoubleSide});
    const g = new THREE.Group(); g.position.set(cx, 0.16, cz); scene.add(g);
    for(const sx of [-1, 1]) for(const sz of [-1, 1]){
      addBox(g, steelD, sx*(hw - 0.10), 1.55, sz*(hd - 0.10), 0.12, 3.1, 0.12);
      addCollider(cx + sx*(hw - 0.10), cz + sz*(hd - 0.10), 0.24, 0.24);
    }
    const roof = new THREE.Mesh(G.box, glass); roof.scale.set(hw*2, 0.05, hd*2); roof.position.set(0, hy, 0); g.add(roof);
    for(const sz of [-1, 1]) addBox(g, steel, 0, hy + 0.03, sz*(hd - 0.05), hw*2 + 0.12, 0.10, 0.10);
    for(const sx of [-1, 1]) addBox(g, steel, sx*(hw - 0.05), hy + 0.03, 0, 0.10, 0.10, hd*2 + 0.12);
    addBox(g, steel, 0, hy + 0.03, 0, hw*2 + 0.02, 0.07, 0.08);
    // 쿨 화이트 LED 스트립 + 웜 액센트 + 글로우
    addBox(g, SR.matBasic(0xd8ecff, {fog:false}), 0, hy - 0.10, hd - 0.22, hw*1.86, 0.05, 0.08);
    addBox(g, SR.matBasic(0xd8ecff, {fog:false}), 0, hy - 0.10, -(hd - 0.22), hw*1.86, 0.05, 0.08);
    addBox(g, SR.matBasic(0xffd9a0, {fog:false}), 0, hy - 0.10, 0, hw*0.9, 0.05, 0.07);
    const gl = SR.glowSprite(T.glow('#cfe6ff'), 0xcfe6ff, 5.2, 0.30); gl.position.set(0, hy - 0.2, 0); g.add(gl);
    const pool = new THREE.Mesh(G.plane, poolMat('#cfe6ff', 0.22));
    pool.rotation.x = -Math.PI/2; pool.position.set(0, 0.03, 0); pool.scale.set(6.4, 4.6, 1); g.add(pool);
  }
  // 2) 밤야경 전망대 — 유리 난간 + 황동 망원경
  {
    const rx = -47.0, z1 = 50.6, z2 = 55.2;
    const steel = SR.mat(0x4a5468, 0x161c2a, 0.45);
    const glass = new THREE.MeshBasicMaterial({color:0xa9c9e8, transparent:true, opacity:0.22, depthWrite:false, side:THREE.DoubleSide});
    for(const z of [z1, (z1+z2)/2, z2]) addCyl(scene, steel, rx, 0.16 + 0.62, z, 0.045, 1.24);
    addBox(scene, steel, rx, 0.16 + 1.24, (z1+z2)/2, 0.07, 0.07, z2 - z1 + 0.1);
    const gp = new THREE.Mesh(G.plane, glass); gp.position.set(rx + 0.02, 0.16 + 0.72, (z1+z2)/2); gp.rotation.y = Math.PI/2; gp.scale.set(z2 - z1 - 0.1, 0.95, 1); scene.add(gp);
    addCollider(rx, (z1+z2)/2, 0.22, z2 - z1 + 0.2);
    const brass = SR.mat(0xb18a3a, 0x4a3410, 0.55);
    addCyl(scene, SR.mat(0x2a3142), rx + 0.65, 0.16 + 0.62, 51.6, 0.05, 1.24);
    const tube = new THREE.Mesh(G.cyl, brass); tube.position.set(rx + 0.65, 0.16 + 1.44, 51.6); tube.scale.set(0.085, 0.62, 0.085); tube.rotation.set(1.15, 0, 0.55); scene.add(tube);
    addCyl(scene, brass, rx + 0.65, 0.16 + 1.30, 51.6, 0.07, 0.16);
    addCollider(rx + 0.65, 51.6, 0.3, 0.3);
  }
  // 3) 오피스 빌딩 불빛 디테일 (차분한 쿨/웜 라인)
  const towers = [
    {x:-68, z:67, w:11, d:12, h:36, side:'E', col:'#6fa8d8', warm:'#e8c896'},
    {x:25, z:66, w:14, d:11, h:46, side:'N', col:'#62b8c4', warm:'#e8d2ac'},
    {x:65.5, z:66, w:12, d:12, h:42, side:'W', col:'#7fb0dc', warm:'#e8c896'}
  ];
  for(const t of towers){
    const cm = SR.matBasic(new THREE.Color(t.col).getHex(), {fog:false});
    const crown = SR.matBasic(new THREE.Color(t.warm).getHex(), {fog:false});
    if(t.side === 'E'){
      for(const sz of [-1,1]) addBox(scene, cm, t.x + t.w/2 + 0.05, t.h*0.55, t.z + sz*(t.d/2 - 0.25), 0.12, t.h*0.82, 0.12);
      addBox(scene, crown, t.x, 4.6, t.z + t.d/2 + 0.05, t.w*0.72, 0.14, 0.10);
    } else if(t.side === 'W'){
      for(const sz of [-1,1]) addBox(scene, cm, t.x - t.w/2 - 0.05, t.h*0.55, t.z + sz*(t.d/2 - 0.25), 0.12, t.h*0.82, 0.12);
      addBox(scene, crown, t.x, 4.6, t.z - t.d/2 - 0.05, t.w*0.72, 0.14, 0.10);
    } else {
      for(const sx of [-1,1]) addBox(scene, cm, t.x + sx*(t.w/2 - 0.25), t.h*0.55, t.z - t.d/2 - 0.05, 0.12, t.h*0.82, 0.12);
      addBox(scene, crown, t.x, 4.6, t.z - t.d/2 - 0.05, t.w*0.72, 0.14, 0.10);
    }
    for(const s of [-1, 1]){
      addBox(scene, crown, t.x, t.h + 0.22, t.z + s*(t.d/2 + 0.04), t.w + 0.1, 0.10, 0.10);
      addBox(scene, crown, t.x + s*(t.w/2 + 0.04), t.h + 0.22, t.z, 0.10, 0.10, t.d + 0.1);
    }
  }
}
function buildZoneLife(){
  // 성수동 — 붉은 벽돌 팝업 키오스크 (팝업 골목 + 카페 테라스 광장)
  addBrickKiosk(-59.7, 24.6, Math.PI/2, 3.6, '성수 팝업', '#ff5c8a');
  addBrickKiosk(-58.6, -28.4, Math.PI/2, 3.6, '성수 카페', '#ffcf8a');
  // 홍대·연남 — 버스킹 광장 앰프·조명·모니터
  addBuskingProps();
  // 강남·역삼 — 모던 유리 캐노피 · 야경 전망대 · 오피스 불빛 디테일
  addGangnamModern();
  W._zoneProps = {kiosks:[[-59.7,24.6],[-58.6,-28.4]], amps:[[62.75,28.35],[70.25,28.35]], canopyPosts:[[-54.5,47.0],[-49.5,47.0],[-54.5,49.8],[-49.5,49.8]], rail:[-47.0,52.9], telescope:[-47.65,51.6]};
}

/* ---------- v15 — 소문난 성수감자탕 앞 은은한 김(스팀) 파티클 (Points 1 드로우콜) ---------- */
let steam = null, steamData = null;
function buildSteam(){
  const emitters = [[-45.2, -62.3], [-45.2, -57.2], [-45.2, -51.9]];
  const per = 30, N = emitters.length * per;
  const pos = new Float32Array(N*3), col = new Float32Array(N*3);
  steamData = new Float32Array(N*4); // emitter idx, phase, speed, drift phase
  for(let i=0;i<N;i++){
    const e = emitters[i % emitters.length];
    steamData[i*4] = i % emitters.length; steamData[i*4+1] = (i / N) * 1.0 + Math.random()*0.3; steamData[i*4+2] = 0.16 + Math.random()*0.10; steamData[i*4+3] = Math.random()*6.28;
    pos[i*3] = e[0]; pos[i*3+1] = 1.0; pos[i*3+2] = e[1];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({map:T.dot(), size:1.28, transparent:true, opacity:0.46, depthWrite:false, blending:THREE.AdditiveBlending, vertexColors:true, sizeAttenuation:true, fog:false, toneMapped:false});
  steam = new THREE.Points(geo, mat); steam.frustumCulled = false; steam.renderOrder = 4; scene.add(steam);
  W._steam = steam; W._steamEmitters = emitters; W._steamData = steamData;
  updateSteam(0);
}
function updateSteam(t){
  if(!steam || !steam.visible) return;
  const p = steam.geometry.attributes.position.array, c = steam.geometry.attributes.color.array;
  const em = W._steamEmitters;
  for(let i=0;i<steamData.length/4;i++){
    const e = em[steamData[i*4]], ph = steamData[i*4+1], sp = steamData[i*4+2], dr = steamData[i*4+3];
    const u = (ph + t*sp) % 1;
    const sway = 0.10 + u*0.55;
    p[i*3] = e[0] + 0.05 + u*0.95 + Math.sin(t*0.8 + dr)*sway*0.55;
    p[i*3+1] = 0.35 + u*3.9;
    p[i*3+2] = e[1] + Math.cos(t*0.6 + dr)*sway*0.65;
    const a = Math.sin(Math.min(1, u*1.15) * Math.PI) * (1 - u*0.35);
    c[i*3] = 0.86*a; c[i*3+1] = 0.80*a; c[i*3+2] = 0.72*a;
  }
  steam.geometry.attributes.position.needsUpdate = true;
  steam.geometry.attributes.color.needsUpdate = true;
}

/* ---------- v15 — 비 오는 밤 젖은 아스팔트 빗방울 물결(리플) — InstancedMesh 24개 1 드로우콜 ---------- */
let ripples = null, rippleData = null;
const RIPPLE_N = 24;
const _ripPos = new THREE.Vector3(), _ripScl = new THREE.Vector3(), _ripQ = new THREE.Quaternion(), _ripE = new THREE.Euler(-Math.PI/2, 0, 0), _ripM = new THREE.Matrix4();
const _ripBase = new THREE.Color(0xbcd6f5).convertSRGBToLinear();
const _ripCol = new THREE.Color();
function rippleTex(){
  if(W._rippleTex) return W._rippleTex;
  const cc = T.cnv(128, 128); const x = cc.x;
  x.clearRect(0, 0, 128, 128);
  const ring = (r0, r1, a)=>{
    const g = x.createRadialGradient(64,64,r0,64,64,r1);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,' + a + ')');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(64,64,r1,0,Math.PI*2); x.fill();
  };
  ring(36, 54, 0.95);
  ring(10, 25, 0.55);
  W._rippleTex = T.tex(cc.c);
  return W._rippleTex;
}
function roadDist(x, z){
  let d = 99;
  for(const r of D.roads){ d = Math.min(d, Math.abs(x - r)); d = Math.min(d, Math.abs(z - r)); }
  return d;
}
function spawnRipple(i, cx, cz){
  const dd = rippleData;
  let x = cx, z = cz;
  for(let k=0;k<8;k++){
    const a = Math.random()*Math.PI*2, rr = 2.0 + Math.random()*12.5;
    const tx = cx + Math.cos(a)*rr, tz = cz + Math.sin(a)*rr;
    if(Math.abs(tx) > D.bound - 4 || Math.abs(tz) > D.bound - 4) continue;
    if(roadDist(tx, tz) < 5.6 || k === 7){ x = tx; z = tz; break; }
  }
  dd[i*5] = x; dd[i*5+1] = z; dd[i*5+2] = 0;
  dd[i*5+3] = 1.05 + Math.random()*0.85;
  dd[i*5+4] = 0.95 + Math.random()*1.35;
}
function buildRipples(){
  const geo = new THREE.PlaneGeometry(1, 1);
  const mat = new THREE.MeshBasicMaterial({map:rippleTex(), color:0xffffff, transparent:true, opacity:0.85, depthWrite:false, blending:THREE.AdditiveBlending, fog:false, toneMapped:false, side:THREE.DoubleSide});
  ripples = new THREE.InstancedMesh(geo, mat, RIPPLE_N);
  ripples.frustumCulled = false; ripples.renderOrder = 5; ripples.visible = false;
  rippleData = new Float32Array(RIPPLE_N*5);
  for(let i=0;i<RIPPLE_N;i++){
    rippleData[i*5+2] = Math.random() * 1.4;
    rippleData[i*5+3] = 1.05 + Math.random()*0.85;
    rippleData[i*5+4] = 0.85 + Math.random()*1.35;
    rippleData[i*5] = 0; rippleData[i*5+1] = 0;
    ripples.setColorAt(i, _ripCol.copy(_ripBase).multiplyScalar(0.01));
  }
  if(ripples.instanceColor) ripples.instanceColor.needsUpdate = true;
  scene.add(ripples); W._ripples = {mesh:ripples, data:rippleData, count:RIPPLE_N};
  for(let i=0;i<RIPPLE_N;i++) spawnRipple(i, 0, 0);
}
function updateRipples(dt, t, cx, cz){
  if(!ripples || !ripples.visible) return;
  const dd = rippleData;
  // 플레이어가 순간이동 등으로 멀어지면 물결을 근처로 재배치
  const fdx = dd[0] - cx, fdz = dd[1] - cz;
  if(fdx*fdx + fdz*fdz > 60*60){ for(let i=0;i<RIPPLE_N;i++) spawnRipple(i, cx, cz); }
  for(let i=0;i<RIPPLE_N;i++){
    let age = dd[i*5+2] + dt; const life = dd[i*5+3];
    if(age >= life){ spawnRipple(i, cx, cz); age = 0; }
    dd[i*5+2] = age;
    const u = age / life;
    const r = 0.22 + u * dd[i*5+4];
    const fade = Math.sin(Math.min(1, u) * Math.PI);
    const onRoad = roadDist(dd[i*5], dd[i*5+1]) < 6.0;
    _ripPos.set(dd[i*5], onRoad ? 0.058 : 0.176, dd[i*5+1]);
    _ripScl.set(r, r, 1);
    _ripM.compose(_ripPos, _ripQ.setFromEuler(_ripE), _ripScl);
    ripples.setMatrixAt(i, _ripM);
    _ripCol.copy(_ripBase).multiplyScalar(fade * 0.98);
    ripples.setColorAt(i, _ripCol);
  }
  ripples.instanceMatrix.needsUpdate = true;
  if(ripples.instanceColor) ripples.instanceColor.needsUpdate = true;
}

/* ---------- v15 — 동네 힐링 스팟(포토 스팟) 표식 ---------- */
function buildHealSpots(){
  const spots = D.healSpots || [];
  W._healSpots = [];
  for(let i=0;i<spots.length;i++){
    const h = spots[i];
    const cHex = new THREE.Color(h.color).getHex();
    const ring = new THREE.Mesh(G.ring, new THREE.MeshBasicMaterial({color:cHex, transparent:true, opacity:0.5, side:THREE.DoubleSide, depthWrite:false, blending:THREE.AdditiveBlending, fog:false, toneMapped:false}));
    ring.rotation.x = -Math.PI/2; ring.position.set(h.x, 0.182, h.z); ring.scale.set(2.1, 2.1, 1); scene.add(ring);
    W.shopRings.push({ring:ring, pool:null, base:2.1, phase:i*1.9 + 0.6});
    const pool = new THREE.Mesh(G.plane, poolMat(h.color, 0.26));
    pool.rotation.x = -Math.PI/2; pool.position.set(h.x, 0.178, h.z); pool.scale.set(6.8, 6.8, 1); scene.add(pool);
    const lab = SR.glowSprite(T.label((h.icon || '📸') + ' ' + (h.short || h.name), '힐링 스팟 · 기력 +15', h.color), 0xffffff, 3.8, 1);
    lab.material.blending = THREE.NormalBlending; lab.material.depthWrite = false; lab.material.toneMapped = false; lab.material.fog = false;
    lab.scale.set(3.25, 1.08, 1);
    lab.position.set(h.x, 3.05, h.z);
    scene.add(lab);
    W._healSpots.push({def:h, ring:ring, pool:pool, label:lab, baseY:3.05});
  }
}

/* ---------- 비컨 (배달 목표 빛기둥) ---------- */
let beacon = null;
function buildBeacon(){
  const g = new THREE.Group(); g.visible = false; g.userData.noBatch = true;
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
  const plat1 = new THREE.Group(); plat1.position.set(-16.4, 0.2, -12.0); scene.add(plat1); plat1.userData.noBatch = true;
  addBox(plat1, SR.mat(0x222838, 0x10121a, 0.5), 0, 0.1, 0, 2.6, 0.22, 4.4);
  addBox(plat1, cyan, 0, 0.22, 2.2, 2.5, 0.04, 0.07); addBox(plat1, cyan, 0, 0.22, -2.2, 2.5, 0.04, 0.07);
  const bikeShow = A.buildBike(0xe63946, 0x5ce1e6); bikeShow.scale.setScalar(1.25); bikeShow.position.y = 0.24; plat1.add(bikeShow);
  addCollider(-16.4, -12.0, 3.0, 4.8);
  const plat2 = new THREE.Group(); plat2.position.set(-10.2, 0.2, -11.6); scene.add(plat2); plat2.userData.noBatch = true;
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
  // v22.1 — 헬기 동체는 정적 배칭 대상, 회전부(로터·등)·스프라이트만 배칭 제외
  { const hr0 = heliShow.userData.refs || {}; for(const k of ['mainRotor','tailRotor','navLg','navRg']){ const o = hr0[k]; if(o){ if(o.traverse) o.traverse(x=>{ x.userData.noBatch = true; }); else o.userData.noBatch = true; } } }
  // v22.1 — 회전 턴테이블 전시물은 거리 컬링(60m 밖 숨김)
  W._dynCull = W._dynCull || [];
  W._dynCull.push({g:plat1, x:-16.4, z:-12.0, d2:60*60}, {g:plat2, x:-10.2, z:-11.6, d2:60*60});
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

/* ============================================================
   v13 — GTA 명동 리얼리즘 업그레이드
   (남산·N서울타워 원경 · 가로수 · 명동8길 표지판 · 명동역 8번 출구 · 커튼월 빌딩 · LED 전광판)
   ============================================================ */

/* ---------- 남산 능선 + N서울타워 원경 랜드마크 ---------- */
function buildNamsanTower(){
  const g = new THREE.Group(); g.position.set(2, 0, -252); scene.add(g);
  const hillMat = new THREE.MeshLambertMaterial({color:0x16243c});
  const hillMat2 = new THREE.MeshLambertMaterial({color:0x13203a});
  // 남산 능선 — 겹치는 봉우리들이 완만하게 이어지는 산 실루엣
  const hills = [
    [4, 0, 0, 58, 36, 46, hillMat],
    [-36, 0, 6, 52, 28, 36, hillMat],
    [50, -1, 5, 46, 25, 36, hillMat],
    [-78, -5, -6, 62, 20, 40, hillMat2],
    [86, -5, -4, 58, 18, 40, hillMat2],
    [-18, 0, 12, 34, 29, 26, hillMat]
  ];
  for(const s of hills){
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), s[6]);
    m.position.set(s[0], s[1], s[2]); m.scale.set(s[3], s[4], s[5]); g.add(m);
  }
  // 산자락 도시 불빛 (아주 작은 점들)
  const dustGeo = new THREE.BufferGeometry();
  const dn = 90, dpos = new Float32Array(dn*3), dcol = new Float32Array(dn*3);
  const dc = new THREE.Color();
  for(let i=0;i<dn;i++){
    const dx = (Math.random()*2-1)*120, dy = 1.5 + Math.random()*9 + (1 - Math.abs(dx)/140)*13, dz2 = 18 + Math.random()*22;
    dpos[i*3] = dx; dpos[i*3+1] = dy; dpos[i*3+2] = dz2;
    dc.set(Math.random()<0.5 ? '#ffd08a' : (Math.random()<0.5 ? '#ffe9c4' : '#9fd4ff'));
    const k = 0.55 + Math.random()*0.45; dcol[i*3] = dc.r*k; dcol[i*3+1] = dc.g*k; dcol[i*3+2] = dc.b*k;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  dustGeo.setAttribute('color', new THREE.BufferAttribute(dcol, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({size:1.25, vertexColors:true, transparent:true, opacity:0.85, depthWrite:false, blending:THREE.AdditiveBlending, sizeAttenuation:true, fog:false, toneMapped:false}));
  g.add(dust);

  // N서울타워 — 기둥 · 전망대 원통 · 조명 안테나 · 항공장애등
  const tx = 4, tz = 4, baseY = 32.5;
  const towerMat = new THREE.MeshBasicMaterial({color:0x33446b, fog:true});
  const deckLit = new THREE.MeshBasicMaterial({color:0xdbe9ff, fog:true});
  const warmLit = new THREE.MeshBasicMaterial({color:0xffe0b0, fog:true});
  addCyl(g, towerMat, tx, baseY + 1.0, tz, 4.4, 2.0);
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 2.4, 11, 14), towerMat); pillar.position.set(tx, baseY + 2.0 + 5.5, tz); g.add(pillar);
  addCyl(g, deckLit, tx, baseY + 13.9, tz, 4.3, 2.4);      // 전망대 원통 (조명 밴드)
  addCyl(g, towerMat, tx, baseY + 15.35, tz, 4.75, 0.7);    // 전망대 상판
  addCyl(g, warmLit, tx, baseY + 16.55, tz, 3.1, 1.7);      // 상부 원통
  const mast = new THREE.Mesh(G.cyl8, towerMat); mast.scale.set(0.42, 8.2, 0.42); mast.position.set(tx, baseY + 21.2, tz); g.add(mast);
  const mast2 = new THREE.Mesh(G.cyl8, towerMat); mast2.scale.set(0.2, 3.4, 0.2); mast2.position.set(tx, baseY + 26.4, tz); g.add(mast2);
  // 전망대 글로우 + 항공장애등 (깜빡임은 W.update)
  const deckGlow = SR.glowSprite(T.glow('#bfe0ff'), 0xbfe0ff, 20, 0.55); deckGlow.position.set(tx, baseY + 14.6, tz + 1.2); g.add(deckGlow);
  W._towerDeckGlow = deckGlow;
  W._towerBeacons = [];
  const beacons = [[tx, baseY + 28.3, tz, 7.5], [tx, baseY + 15.9, tz, 3.6], [tx, baseY + 22.5, tz, 2.8]];
  for(const b of beacons){
    const sp = SR.glowSprite(T.glow('#ff3d4f'), 0xff3d4f, b[3], 0.9); sp.position.set(b[0], b[1], b[2] + 0.5); sp.userData.base = b[3]; g.add(sp); W._towerBeacons.push(sp);
  }
  const tip = new THREE.Mesh(G.sphereLo, new THREE.MeshBasicMaterial({color:0xff5566, fog:false})); tip.scale.set(0.8, 0.8, 0.8); tip.position.set(tx, baseY + 28.0, tz); g.add(tip);
  // 산 정상 송신탑 2기(작은 실루엣)
  for(const s of [-16, 15]){
    const m = new THREE.Mesh(G.cyl8, towerMat); m.scale.set(0.35, 6, 0.35); m.position.set(s, 31.6, tz - 2); g.add(m);
    const bl = SR.glowSprite(T.glow('#ff5566'), 0xff5566, 2.4, 0.8); bl.position.set(s, 34.8, tz - 2); g.add(bl); W._towerBeacons.push(bl); bl.userData.base = 2.4;
  }
}

/* ---------- v14 — 가로수 (어두운 수피 줄기 + 가지 + 다층 올리브/딥그린 수관 + 따뜻한 꼬마전구) ---------- */
function buildStreetTrees(){
  // [x, z, scale] — 명동 대로 양측 인도 + 북쪽 대로 (v15 — 성수·홍대·강남 주요 인도 확장)
  const spots = [
    // 명동 (v14)
    [-7.75, -30.5, 1.00], [-7.75, -23.6, 0.90], [-7.75, -17.2, 0.95], [-7.75, 8.4, 1.05], [-7.75, 17.9, 0.95], [-7.75, 30.6, 1.00],
    [7.60, 8.7, 1.00], [7.60, 15.8, 0.92], [7.60, 26.6, 1.02], [7.60, 32.2, 0.95],
    // v15 성수동 — 감자탕 뒤 인도 · 카페 테라스 광장 · 팝업 골목 · 북쪽 포켓
    [-57.0, -47.0, 0.95], [-48.6, -47.0, 0.90],
    [-48.4, -22.8, 0.95], [-57.2, -32.8, 0.90],
    [-57.8, 19.9, 0.90], [-47.0, 31.6, 0.95], [-60.6, 20.4, 0.88],
    [-59.0, -71.8, 0.95], [-48.4, -70.9, 0.90],
    // v15 홍대·연남 — 버스킹 광장 · 연남 숲길 · 떡볶이 옆 포켓 · 연남 골목 포켓
    [58.2, 20.4, 0.95], [72.4, 20.6, 0.95], [52.0, 20.4, 0.90],
    [59.0, -32.0, 0.95], [72.6, -31.6, 0.90],
    [24.2, -48.0, 0.90], [32.6, -54.6, 0.95],
    [60.0, -60.8, 0.90], [71.8, -57.2, 0.95],
    // v15 강남·역삼 — 캐노피 포켓 · 대로 서쪽 인도 · 국밥 옆 포켓 · 강남 타워 옆 포켓
    [-47.6, 47.2, 0.92], [-56.3, 54.9, 0.95], [-57.2, 58.2, 0.88],
    [-14.8, 53.2, 0.95], [-7.2, 46.9, 0.90],
    [22.0, 56.6, 0.95], [32.4, 57.0, 0.90],
    [58.4, 47.6, 0.92], [72.4, 57.2, 0.95], [68.8, 47.2, 0.88],
    // v22 신규 6구역 인도·모서리 가로수 24그루
    [-105.0, -88.5, 0.92], [-90.0, -104.0, 0.95], [-65.0, -88.6, 0.90], [-90.0, -65.0, 0.94],
    [-25.0, -88.4, 0.92], [-10.0, -104.0, 0.90], [25.0, -88.6, 0.94], [50.0, -104.0, 0.90], [65.0, -88.4, 0.92],
    [-90.0, -24.0, 0.92], [-105.0, 30.6, 0.95], [-90.0, 56.0, 0.90], [-108.0, 94.0, 0.94], [-94.0, 108.0, 0.90],
    [90.0, -104.0, 0.92], [90.0, -64.0, 0.95], [90.0, -24.0, 0.90],
    [-65.0, 88.4, 0.92], [-25.0, 88.6, 0.94], [-10.0, 104.0, 0.90], [25.0, 88.4, 0.92],
    [90.0, 16.0, 0.90], [90.0, 56.0, 0.95], [90.0, 104.0, 0.92], [65.0, 88.4, 0.90]
  ];
  const nT = spots.length;
  const trunkMat = new THREE.MeshLambertMaterial({color:0x140f0c});
  const trunkMat2 = new THREE.MeshLambertMaterial({color:0x211812});
  const leafMat = new THREE.MeshLambertMaterial({color:0xffffff, flatShading:true});
  const trunksLo = new THREE.InstancedMesh(G.cyl, trunkMat, nT);
  const trunksHi = new THREE.InstancedMesh(G.cyl, trunkMat2, nT);
  const BR = 4;
  const branches = new THREE.InstancedMesh(G.cyl, trunkMat2, nT*BR);
  const leafGeo = new THREE.IcosahedronGeometry(1, 1);
  const BPO = 12;
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, nT*BPO);
  for(const m of [trunksLo, trunksHi, branches, leaves]) m.frustumCulled = false;

  const d = new THREE.Object3D(), c = new THREE.Color();
  const UP = new THREE.Vector3(0, 1, 0), DIR = new THREE.Vector3();
  // 올리브·딥그린 톤 (sRGB→linear 변환 — 어둡고 차분한 잎색, 민트 블롭 제거)
  const leafTones = [0x33472a, 0x3a5030, 0x273a22, 0x445a33, 0x1f3020, 0x3d5230, 0x2c4026].map(h=>new THREE.Color(h).convertSRGBToLinear());
  // 12개 클러스터: [dx, dy, dz, sx, sy, sz, toneIdx] — 크기·위치를 고루 흩어 자연스러운 수관
  const clusters = [
    [ 0.00, 5.20, 0.00, 1.22, 1.05, 1.22, 0],
    [ 1.00, 4.52, 0.46, 0.82, 0.72, 0.82, 1],
    [-0.94, 4.60, 0.36, 0.80, 0.70, 0.80, 2],
    [ 0.30, 4.64, -0.98, 0.86, 0.74, 0.84, 3],
    [-0.44, 5.46, 0.60, 0.72, 0.62, 0.72, 4],
    [ 0.58, 5.74, -0.32, 0.68, 0.60, 0.68, 5],
    [-0.18, 4.02, -0.56, 0.66, 0.56, 0.66, 6],
    [ 0.82, 5.06, 0.92, 0.58, 0.52, 0.58, 2],
    [-0.72, 5.12, -0.74, 0.60, 0.54, 0.60, 1],
    [ 0.92, 5.60, 0.28, 0.56, 0.50, 0.56, 4],
    [-0.96, 5.50, -0.18, 0.54, 0.48, 0.54, 0],
    [ 0.02, 6.02, 0.34, 0.60, 0.52, 0.60, 3]
  ];
  const bDefs = [[0.98,4.55,0.45],[-0.92,4.62,0.38],[0.30,4.68,-0.96],[-0.42,5.45,0.58]];
  const budPos = [], budCols = [];
  const budPalette = ['#ffd28a', '#ffe7b8', '#ffb768', '#fff2cc', '#ffc078'];
  let li = 0, bi = 0;
  for(let i=0;i<nT;i++){
    const s = spots[i], sc = s[2], x = s[0], z = s[1];
    // 아래 줄기 (굵게) · 위 줄기 (가늘게 살짝 기울임)
    const h1 = 2.0*sc;
    d.position.set(x, h1/2 + 0.15, z); d.rotation.set(0,0,0); d.scale.set(0.19*sc, h1, 0.19*sc); d.updateMatrix(); trunksLo.setMatrixAt(i, d.matrix);
    const tilt = (i%2 ? 0.05 : -0.04);
    d.position.set(x + Math.sin(tilt)*0.9, h1 + 0.9*sc + 0.15, z); d.rotation.set(tilt*0.6, 0, tilt); d.scale.set(0.115*sc, 2.0*sc, 0.115*sc); d.updateMatrix(); trunksHi.setMatrixAt(i, d.matrix);
    // 가지 4개
    for(let k=0;k<BR;k++){
      const bd = bDefs[k];
      const bx = x + bd[0]*sc*0.62, by = (3.55 + k*0.22)*sc + 0.15, bz = z + bd[2]*sc*0.62;
      const tx = x + bd[0]*sc, ty = bd[1]*sc, tz = z + bd[2]*sc;
      const dx = tx-bx, dy = ty-by, dz = tz-bz;
      const len = Math.sqrt(dx*dx+dy*dy+dz*dz);
      d.position.set((bx+tx)/2, (by+ty)/2, (bz+tz)/2);
      d.scale.set(0.055*sc, len, 0.055*sc);
      DIR.set(dx, dy, dz).normalize();
      d.quaternion.setFromUnitVectors(UP, DIR);
      d.updateMatrix(); branches.setMatrixAt(bi++, d.matrix);
    }
    // 잎 클러스터
    for(let k=0;k<BPO;k++){
      const cl = clusters[k];
      const jr = Math.sin(i*12.9898 + k*78.233)*43758.5453; const jf = jr - Math.floor(jr);
      const jr2 = Math.sin(i*4.71 + k*31.7)*1274.3; const jf2 = jr2 - Math.floor(jr2);
      d.position.set(x + (cl[0] + (jf-0.5)*0.35)*sc, cl[1]*sc + 0.15 + (jf2-0.5)*0.25, z + (cl[2] + (jf2-0.5)*0.35)*sc);
      d.rotation.set(jf*1.4, jf2*6.28, jf*0.9);
      d.scale.set(cl[3]*sc*(0.88+jf*0.3), cl[4]*sc*(0.86+jf2*0.3), cl[5]*sc*(0.88+jf*0.3));
      d.updateMatrix(); leaves.setMatrixAt(li, d.matrix);
      c.copy(leafTones[(cl[6] + (k%3)) % leafTones.length]); leaves.setColorAt(li, c); li++;
    }
    // 꼬마전구 (페어리 라이트) — 수관 표면을 따라 감도는 따뜻한 점들
    for(let k=0;k<20;k++){
      const cl = clusters[k % clusters.length];
      const a = k * 2.399 + i*1.3;
      const rr = 1.0 + ((k*37 + i*13) % 5) * 0.035;
      const px = x + (cl[0] + Math.cos(a)*cl[3]*rr)*sc;
      const py = (cl[1] + Math.sin(a*1.7)*cl[4]*rr*0.86)*sc + 0.15;
      const pz = z + (cl[2] + Math.sin(a)*cl[5]*rr)*sc;
      budPos.push(px, py, pz);
      budCols.push(budPalette[(k + i) % budPalette.length]);
    }
  }
  trunksLo.instanceMatrix.needsUpdate = true; trunksHi.instanceMatrix.needsUpdate = true; branches.instanceMatrix.needsUpdate = true;
  leaves.instanceMatrix.needsUpdate = true; if(leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
  scene.add(trunksLo); scene.add(trunksHi); scene.add(branches); scene.add(leaves);

  // 꼬마전구 불빛 (작은 구체 + 소프트 글로우 Points — 각 1 드로우콜)
  const nB = budPos.length/3;
  const budGeo = new THREE.SphereGeometry(0.055, 6, 5);
  const budSphere = new THREE.InstancedMesh(budGeo, new THREE.MeshBasicMaterial({color:0xffffff, toneMapped:false, fog:false}), nB);
  const bp = new Float32Array(nB*3), bc = new Float32Array(nB*3);
  const cc = new THREE.Color();
  for(let i=0;i<nB;i++){
    d.position.set(budPos[i*3], budPos[i*3+1], budPos[i*3+2]); d.rotation.set(0,0,0); d.scale.set(1,1,1); d.updateMatrix();
    budSphere.setMatrixAt(i, d.matrix);
    cc.set(budCols[i]).convertSRGBToLinear();
    budSphere.setColorAt(i, cc);
    bp[i*3] = budPos[i*3]; bp[i*3+1] = budPos[i*3+1]; bp[i*3+2] = budPos[i*3+2];
    bc[i*3] = cc.r; bc[i*3+1] = cc.g; bc[i*3+2] = cc.b;
  }
  budSphere.instanceMatrix.needsUpdate = true; if(budSphere.instanceColor) budSphere.instanceColor.needsUpdate = true;
  budSphere.frustumCulled = false; scene.add(budSphere);
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.BufferAttribute(bp, 3));
  bg.setAttribute('color', new THREE.BufferAttribute(bc, 3));
  const bpts = new THREE.Points(bg, new THREE.PointsMaterial({map:T.glow('#ffffff'), size:1.05, transparent:true, opacity:0.95, depthWrite:false, blending:THREE.AdditiveBlending, vertexColors:true, sizeAttenuation:true, fog:false, toneMapped:false}));
  bpts.frustumCulled = false; scene.add(bpts);
  W._trees = {trunks:trunksLo, trunksHi:trunksHi, branches:branches, leaves:leaves, bulbs:budSphere, bulbGlow:bpts, budCount:nB};
  W._treeSpots = spots;
}

/* ---------- v13 — 명동 상징 구조물 ---------- */
let _ledPink = null, _ledBeauty = null, _ledSale = null;
function billboardMat(kind){
  const cache = {beauty:_ledBeauty, mascot:_ledPink, studio:_ledSale, sale:_ledSale};
  let m = cache[kind];
  if(!m){ m = new THREE.MeshBasicMaterial({map:T.billboard(kind), toneMapped:false}); if(kind==='beauty') _ledBeauty=m; else if(kind==='mascot') _ledPink=m; else _ledSale=m; }
  return m;
}
/* 파란 도로 이정표 (철제 오버헤드 암 + 사이드 폴) */
function buildRoadSignAt(x, z, poleX, signW, signH, y, ko, en){
  const steel = SR.mat(0x2b3242, 0x0d1220, 0.4);
  const steelLt = SR.mat(0x4a556c, 0x161d2c, 0.5);
  addCyl(scene, steel, poleX, 3.15, z, 0.115, 6.3);
  addCyl(scene, steelLt, poleX, 0.38, z, 0.24, 0.76);
  // 가로 암 (폴 → 표지판)
  const armEnd = x + (poleX > x ? signW*0.5 - 0.15 : -signW*0.5 + 0.15);
  const armLen = Math.abs(poleX - armEnd);
  addBox(scene, steel, (poleX + armEnd)/2, y + signH/2 + 0.22, z, armLen, 0.11, 0.11);
  addBox(scene, steel, poleX, y + signH/2 + 0.05, z, 0.09, 0.45, 0.09);
  addBox(scene, steel, armEnd, y + signH/2 + 0.05, z, 0.09, 0.45, 0.09);
  // 표지판 몸체(뒤판) + 앞면 캔버스 텍스처
  addBox(scene, SR.mat(0x333c4c, 0x0b0f18, 0.3), x, y, z - 0.05, signW + 0.08, signH + 0.08, 0.08);
  const m = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:T.roadSign(ko, en), toneMapped:false}));
  m.position.set(x, y, z + 0.005); m.scale.set(signW, signH, 1); scene.add(m);
  // 밑면 집광등 두 개
  for(const sx of [-signW*0.28, signW*0.28]){
    addBox(scene, SR.matBasic(0xdfe8ff, {fog:false}), x + sx, y + signH/2 + 0.2, z + 0.22, 0.32, 0.07, 0.16);
  }
  return m;
}

/* 명동역 8번 출구 (유리 캐노피 · 계단 · 노란 출구 번호 사인 · 4호선 블루) */
function buildSubwayExit(cx, cz, w, len){
  w = w || 2.9; len = len || 5.6;
  const steel = SR.mat(0x39404f, 0x10141e, 0.35);
  const steelLt = SR.mat(0x8b97ab, 0x1a2130, 0.5);
  const glass = new THREE.MeshBasicMaterial({color:0x9fc8ee, transparent:true, opacity:0.2, depthWrite:false, side:THREE.DoubleSide});
  // 인도 패드
  addBox(scene, SR.mat(0x2b3142, 0x111624, 0.3), cx, 0.168, cz, w + 0.34, 0.03, len + 0.34);
  // 계단 (지면 아래로 내려가는 깊이감)
  const st = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:T.stairs(), toneMapped:false}));
  st.rotation.x = -Math.PI/2; st.position.set(cx, 0.19, cz + 0.3); st.scale.set(w - 0.56, len - 0.62, 1); scene.add(st);
  // 낮은 측면 커브 + 유리 측벽 · 프레임 기둥
  for(const sx of [-1, 1]){
    const wx = cx + sx*(w/2 - 0.07);
    addBox(scene, steel, wx, 0.45, cz, 0.16, 0.9, len);
    const gp = new THREE.Mesh(G.plane, glass); gp.position.set(wx, 1.62, cz); gp.rotation.y = Math.PI/2; gp.scale.set(len - 0.06, 2.4, 1); scene.add(gp);
    for(const dz of [-len/2 + 0.08, -len/6, len/6, len/2 - 0.08]) addBox(scene, steelLt, wx, 1.55, cz + dz, 0.09, 2.75, 0.09);
    addBox(scene, steelLt, wx, 2.9, cz, 0.1, 0.1, len);
  }
  // 유리 캐노피 지붕 + 철제 테두리
  addBox(scene, steel, cx, 2.98, cz, w + 0.2, 0.12, len + 0.2);
  const roofGlass = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({color:0xbfd8f4, transparent:true, opacity:0.26, depthWrite:false}));
  roofGlass.rotation.x = -Math.PI/2; roofGlass.position.set(cx, 3.06, cz); roofGlass.scale.set(w - 0.24, len - 0.24, 1); scene.add(roofGlass);
  // 캐노피 아래 조명 스트립 + 은은한 온기
  addBox(scene, SR.matBasic(0xfff0d0, {fog:false}), cx, 2.86, cz, w - 0.7, 0.04, len - 1.3);
  const glow = SR.glowSprite(T.glow('#ffe9c0'), 0xffe9c0, 3.6, 0.45); glow.position.set(cx, 2.0, cz); scene.add(glow);
  // 앞면 출구 사인 박스 (남쪽 +z, 진입 방향)
  const signW = w + 0.7, signH = signW * (256/768);
  const signY = 3.02 + 0.14 + signH/2;
  const sz = cz + len/2 - 0.02;
  addBox(scene, SR.mat(0x171a22, 0x090b11, 0.4), cx, signY, sz, signW, signH, 0.18);
  const sm = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:T.subwaySign(), toneMapped:false}));
  sm.position.set(cx, signY, sz + 0.095); sm.scale.set(signW, signH, 1); scene.add(sm);
  // 대로 쪽(서쪽) 측면 사인
  const ss = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:T.subwaySign(), toneMapped:false}));
  ss.position.set(cx - w/2 - 0.03, 1.95, cz + 0.55); ss.rotation.y = -Math.PI/2; ss.scale.set(2.3, 0.77, 1); scene.add(ss);
  addBox(scene, SR.mat(0x171a22, 0x090b11, 0.4), cx - w/2 + 0.02, 1.95, cz + 0.55, 0.12, 0.86, 2.4);
  // 4호선 블루 포인트 (전면 기둥)
  const lc = T.cnv(128, 128); const lx = lc.x;
  lx.fillStyle = '#2aa7e0'; lx.beginPath(); lx.arc(64, 64, 60, 0, 6.3); lx.fill();
  lx.strokeStyle = 'rgba(255,255,255,.85)'; lx.lineWidth = 6; lx.beginPath(); lx.arc(64, 64, 56, 0, 6.3); lx.stroke();
  lx.fillStyle = '#ffffff'; lx.textAlign = 'center'; lx.textBaseline = 'middle'; lx.font = '900 68px '+U.BFONT; lx.fillText('4', 64, 54);
  lx.font = '700 20px '+U.BFONT; lx.fillText('호선', 64, 100);
  const l4Mat = new THREE.MeshBasicMaterial({map:T.tex(lc.c), transparent:true, toneMapped:false});
  const l4 = new THREE.Mesh(G.plane, l4Mat); l4.position.set(cx - w/2 - 0.07, 2.55, cz + len/2 - 0.3); l4.rotation.y = -Math.PI/2; l4.scale.set(0.62, 0.62, 1); scene.add(l4);
  const l4b = new THREE.Mesh(G.plane, l4Mat); l4b.position.set(cx - w*0.3, signY + signH/2 + 0.42, sz + 0.02); l4b.scale.set(0.62, 0.62, 1); scene.add(l4b);
  addCollider(cx, cz, w + 0.12, len + 0.12);
  return sm;
}

/* 유리 커튼월 대형 빌딩 (원형 타워 · 1층 밝은 쇼윈도 · LED 전광판 · 옥상 사인) */
function buildGlassTower(cx, cz, r, h, opts){
  opts = opts || {};
  const t = T.curtainWall({cols:4, rows:6, seed:opts.seed || 17, lit:opts.lit == null ? 0.22 : opts.lit});
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(opts.rx || Math.round(r*2/6.4), opts.ry || Math.round(h/19.2)); t.needsUpdate = true;
  const mat = new THREE.MeshLambertMaterial({map:t, color:0xffffff, emissive:0xffffff, emissiveMap:t, emissiveIntensity:0.55});
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 28, 1, true), mat);
  body.position.set(cx, h/2, cz); scene.add(body);
  const cap = new THREE.Mesh(G.cyl, SR.mat(0x1b2440, 0x0e1528, 0.5)); cap.position.set(cx, h + 0.2, cz); cap.scale.set(r + 0.25, 0.6, r + 0.25); scene.add(cap);
  const crown = new THREE.Mesh(G.torus, SR.matBasic(0x9fd0ff, {fog:false})); crown.rotation.x = Math.PI/2; crown.position.set(cx, h + 0.55, cz); crown.scale.set(r*0.96, r*0.96, 2.2); scene.add(crown);
  // 1층 밝은 쇼윈도 유리 (앞쪽 반원을 따라)
  const sfMat = new THREE.MeshBasicMaterial({map:T.storefront(opts.store || '올리브그린', opts.accent || '#4fb04a'), toneMapped:false});
  const segW = r * 2 * Math.sin(0.36) * 1.02;
  for(const a of [0, 0.7, -0.7, 1.35, -1.35]){
    const px = cx + Math.sin(a)*(r + 0.08), pz = cz + Math.cos(a)*(r + 0.08);
    const m = new THREE.Mesh(G.plane, sfMat); m.position.set(px, 2.55, pz); m.rotation.y = a; m.scale.set(segW, 4.5, 1); scene.add(m);
  }
  // 쇼윈도 위 어두운 띠 + 밝은 캐노피 라인
  const band = new THREE.Mesh(G.torus, SR.matBasic(0xffe2b0, {fog:false})); band.rotation.x = Math.PI/2; band.position.set(cx, 4.95, cz); band.scale.set(r + 0.05, r + 0.05, 1.4); scene.add(band);
  // 대형 LED 전광판 (정면 +z)
  const adY = opts.adY || 9.4;
  const bbW = 5.6, bbH = 3.15;
  const adX = cx + 1.0;
  addBox(scene, SR.mat(0x0d111e, 0x06080f, 0.3), adX, adY, cz + r + 0.02, bbW + 0.28, bbH + 0.28, 0.2);
  const bb = new THREE.Mesh(G.plane, billboardMat(opts.ad || 'beauty'));
  bb.position.set(adX, adY, cz + r + 0.14); bb.scale.set(bbW, bbH, 1); scene.add(bb);
  const bbGlow = SR.glowSprite(T.glow(opts.adGlow || '#ff9fd0'), 0xffffff, 8.5, 0.2); bbGlow.position.set(adX, adY, cz + r + 0.4); scene.add(bbGlow);
  // 코너 마운트 캐릭터 LED 전광판 (대로 쪽으로 살짝 틀어 장착)
  if(opts.cornerAd){
    const ang = 0.42, crx = cx + Math.sin(ang)*(r + 0.12), crz = cz + Math.cos(ang)*(r + 0.12), cry = opts.cornerAdY || 12.4;
    const cb = new THREE.Mesh(G.plane, billboardMat(opts.cornerAd));
    cb.position.set(crx, cry, crz); cb.rotation.y = ang; cb.scale.set(4.4, 2.5, 1); scene.add(cb);
    addBox(scene, SR.mat(0x0d111e, 0x06080f, 0.3), crx - Math.sin(ang)*0.12, cry, crz - Math.cos(ang)*0.12, 4.6, 2.7, 0.18, ang);
    const cg = SR.glowSprite(T.glow('#ff8fc0'), 0xffffff, 6.5, 0.16); cg.position.set(crx, cry, crz + 0.2); scene.add(cg);
  }
  // 'Myeongdong SEOUL' 사인 — 코너 사각 전광판 위에 장착
  const mc = T.cnv(512, 160); const mx = mc.x;
  mx.textAlign = 'center'; mx.fillStyle = '#ffffff'; mx.font = '700 74px "Helvetica Neue", Arial, sans-serif'; mx.fillText('Myeongdong', 256, 74);
  mx.font = '700 30px "Helvetica Neue", Arial, sans-serif'; mx.fillStyle = 'rgba(255,255,255,.88)'; mx.fillText('S E O U L', 256, 124);
  const sign = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:T.tex(mc.c), transparent:true, depthWrite:false, toneMapped:false}));
  if(opts.cornerAd){
    const a2 = 0.42;
    sign.position.set(cx + Math.sin(a2)*(r + 0.2), (opts.cornerAdY || 12.4) + 2.7, cz + Math.cos(a2)*(r + 0.2)); sign.rotation.y = a2; sign.scale.set(6.0, 1.88, 1);
  } else {
    sign.position.set(cx, h - 3.0, cz + r + 0.06); sign.scale.set(6.3, 1.97, 1);
  }
  scene.add(sign);
  addCollider(cx, cz, r*1.8, r*1.8);
  return body;
}

function buildMyeongdongLandmarks(){
  // 1) 명동8길 ↑ 파란 도로 이정표 — 대로 우측 인도 폴 + 오버헤드 암
  buildRoadSignAt(1.8, -19.5, 6.78, 3.4, 1.7, 5.5, '명동8길', 'Myeongdong 8-gil');
  // 2) 명동역 8번 출구 — 대로 우측(신명백화점 앞 인도)
  buildSubwayExit(7.3, -31.7, 2.6, 5.6);
  // 3) 서쪽 커튼월 대형 빌딩 (대로 북쪽 서편 모퉁이) — 1층 쇼윈도 · LED 전광판 · Myeongdong SEOUL
  buildGlassTower(-11.5, -53.0, 5.1, 34, {seed:23, lit:0.24, store:'올리브그린', accent:'#3fa34d', ad:'beauty', adY:9.6, adGlow:'#ff9fd0', cornerAd:'mascot', cornerAdY:12.6, rx:5, ry:9});
  // 4) 대로 우측(떡볶이 매장 서쪽 벽) — 핑크 캐릭터 LED 전광판
  {
    const bx = 8.41, bz = -51.2, by = 3.55, bw = 5.4, bh = 3.1;
    addBox(scene, SR.mat(0x0d111e, 0x06080f, 0.3), bx + 0.06, by, bz, 0.18, bh + 0.26, bw + 0.26);
    const bb = new THREE.Mesh(G.plane, billboardMat('mascot'));
    bb.position.set(bx - 0.05, by, bz); bb.rotation.y = -Math.PI/2; bb.scale.set(bw, bh, 1); scene.add(bb);
    const gl = SR.glowSprite(T.glow('#ff8fc0'), 0xffffff, 7.5, 0.18); gl.position.set(bx - 0.6, by, bz); scene.add(gl);
  }
  // 5) 신명백화점 서쪽 벽면 (대로 쪽) — 커튼월 유리 + 대형 LED 전광판 + 1층 밝은 쇼윈도
  {
    const cwT = T.curtainWall({cols:4, rows:6, seed:41, lit:0.3});
    cwT.wrapS = cwT.wrapT = THREE.RepeatWrapping; cwT.repeat.set(3.4, 1.35); cwT.needsUpdate = true;
    const cwMat = new THREE.MeshLambertMaterial({map:cwT, color:0xffffff, emissive:0xffffff, emissiveMap:cwT, emissiveIntensity:0.6});
    const cw = new THREE.Mesh(G.plane, cwMat); cw.position.set(8.93, 15.8, -20); cw.rotation.y = -Math.PI/2; cw.scale.set(21.4, 21.4, 1); scene.add(cw);
    // 대형 LED 전광판 (서쪽 벽 중간 높이)
    addBox(scene, SR.mat(0x0d111e, 0x06080f, 0.3), 8.78, 13.5, -20, 0.22, 4.3, 8.0);
    const bb = new THREE.Mesh(G.plane, billboardMat('studio')); bb.position.set(8.62, 13.5, -20); bb.rotation.y = -Math.PI/2; bb.scale.set(7.7, 4.1, 1); scene.add(bb);
    // 1층 쇼윈도 (올리브그린 · 모아뷰티)
    const sfA = new THREE.MeshBasicMaterial({map:T.storefront('모아뷰티', '#d6336c'), toneMapped:false});
    const sfB = new THREE.MeshBasicMaterial({map:T.storefront('올리브그린', '#3fa34d'), toneMapped:false});
    const segs = [[-14.2, sfB, 5.0], [-19.4, sfA, 5.0], [-24.6, sfB, 5.0]];
    for(const sg of segs){
      const m = new THREE.Mesh(G.plane, sg[1]); m.position.set(8.9, 2.5, sg[0]); m.rotation.y = -Math.PI/2; m.scale.set(sg[2], 4.2, 1); scene.add(m);
    }
  }
}

/* ---------- 초기화 ---------- */
/* ============================================================
   v22.1 — 정적 메시 인스턴싱 배칭 (외곽 구역 드로우콜 최적화)
   같은 지오메트리+머티리얼(+렌더순서)의 정적 메시를 InstancedMesh 1콜로 합친다.
   애니메이션되는 것(포탈·상점 링·차량·행인·턴테이블·전시 탈것·타워 비컨·웨트글로우 등)은 제외.
   ============================================================ */
function batchStatic(){
  scene.updateMatrixWorld(true);
  const skip = new Set();
  const mark = (o)=>{ if(o) o.traverse(x=>skip.add(x)); };
  for(const r of W.shopRings){ skip.add(r.ring); }   // pool은 정적 → 배칭 후 참조 remap
  for(const p of W.portals){ skip.add(p.ring); skip.add(p.ring2); skip.add(p.glow); skip.add(p.label); }
  for(const c of W.cars) mark(c.g);
  for(const p of W.peds) mark(p.g);
  if(W._healSpots) for(const hs of W._healSpots){ skip.add(hs.ring); skip.add(hs.label); }
  if(W._towerBeacons) for(const bb of W._towerBeacons) skip.add(bb);
  if(W._towerDeckGlow) skip.add(W._towerDeckGlow);
  if(W._skyBeam) skip.add(W._skyBeam);
  if(W._wetGlows) for(const w of W._wetGlows) skip.add(w.m);
  if(W._puddleGlows) for(const g of W._puddleGlows) skip.add(g);
  if(beacon) mark(beacon.g);
  // 1) 거리 기반 글로우 스프라이트 컬링 목록 (128×128 글로우 텍스처만 — 라벨·타워 비컨·동적 그룹 제외)
  W._glowFar = [];
  const _wp = new THREE.Vector3();
  scene.traverse(o=>{
    if(!o.isSprite) return;
    const tx = o.material && o.material.map;
    if(!tx || !tx.image || tx.image.width !== 128 || tx.image.height !== 128) return;
    if(skip.has(o)) return;
    let a = o.parent, sk = false;
    while(a){ if(a.userData && a.userData.noBatch){ sk = true; break; } a = a.parent; }
    if(sk) return;
    o.getWorldPosition(_wp);
    const sc = Math.max(o.scale.x, o.scale.y);
    const cd = Math.min(90, Math.max(42, 38 + sc * 9));
    W._glowFar.push({s:o, x:_wp.x, z:_wp.z, d2:cd*cd});
  });
  // 2) 정적 메시 버킷 수집
  const buckets = new Map();
  scene.traverse(o=>{
    if(!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh) return;
    if(skip.has(o)) return;
    let a = o.parent, nb = !!o.userData.noBatch;
    while(a && !nb){ if((a.userData && a.userData.noBatch) || skip.has(a)) nb = true; a = a.parent; }
    if(nb) return;
    const mat = o.material;
    let k;
    if(Array.isArray(mat)){
      k = 'M|' + o.geometry.uuid + '|' + mat.map(m=>m.uuid).join(',') + '|' + o.renderOrder;
    } else {
      if(!mat) return;
      if(mat.transparent && mat.depthWrite) return;   // 깊이 쓰는 투명체는 정렬 의존 → 제외
      k = 'S|' + o.geometry.uuid + '|' + mat.uuid + '|' + o.renderOrder;
    }
    let b = buckets.get(k);
    if(!b){ b = {geo:o.geometry, mat:mat, ro:o.renderOrder, list:[]}; buckets.set(k, b); }
    b.list.push(o);
  });
  // 3) 2개 이상인 버킷만 InstancedMesh로 교체
  const remap = new Map();
  let conv = 0, groups = 0;
  for(const b of buckets.values()){
    if(b.list.length < 2) continue;
    const im = new THREE.InstancedMesh(b.geo, b.mat, b.list.length);
    im.renderOrder = b.ro || 0;
    for(let i=0;i<b.list.length;i++){
      const m = b.list[i];
      im.setMatrixAt(i, m.matrixWorld);
      remap.set(m, im);
    }
    im.instanceMatrix.needsUpdate = true;
    // r149 Frustum은 공유 geometry.boundingSphere만 보므로, 배치 전용 복제 지오메트리에 인스턴스 전체 AABB 구체를 설정 → 정상 프러스텀 컬링
    const src = b.geo;
    if(!src.boundingBox) src.computeBoundingBox();
    if(src.boundingBox){
      const bb = src.boundingBox;
      const mn = new THREE.Vector3(Infinity,Infinity,Infinity), mx = new THREE.Vector3(-Infinity,-Infinity,-Infinity);
      const corners = [];
      for(const cx of [bb.min.x, bb.max.x]) for(const cy of [bb.min.y, bb.max.y]) for(const cz of [bb.min.z, bb.max.z]) corners.push(new THREE.Vector3(cx, cy, cz));
      const v = new THREE.Vector3();
      for(const m of b.list){
        for(let j=0;j<8;j++){
          v.copy(corners[j]).applyMatrix4(m.matrixWorld);
          if(v.x<mn.x) mn.x=v.x; if(v.x>mx.x) mx.x=v.x;
          if(v.y<mn.y) mn.y=v.y; if(v.y>mx.y) mx.y=v.y;
          if(v.z<mn.z) mn.z=v.z; if(v.z>mx.z) mx.z=v.z;
        }
      }
      const ctr = new THREE.Vector3().addVectors(mn, mx).multiplyScalar(0.5);
      const rad = Math.hypot(mx.x-mn.x, mx.y-mn.y, mx.z-mn.z) * 0.5;
      const gc = src.clone();
      gc.boundingSphere = new THREE.Sphere(ctr, rad);
      im.geometry = gc;
      im.frustumCulled = true;
    } else {
      im.frustumCulled = false;
    }
    for(const m of b.list){ if(m.parent) m.parent.remove(m); }
    scene.add(im);
    conv += b.list.length; groups++;
  }
  // 4) 배칭된 메시를 참조하던 핸들 remap (그래픽 품질 토글용 상점 풀)
  for(const r of W.shopRings){ if(r.pool && remap.has(r.pool)) r.pool = remap.get(r.pool); }
  if(W._healSpots) for(const hs of W._healSpots){ if(hs.pool && remap.has(hs.pool)) hs.pool = remap.get(hs.pool); }
  W._batch = {converted:conv, groups:groups, glowFar:W._glowFar.length};
}

W.build = function(sc){
  scene = sc;
  // v13 — 블루아워(해질녘) 대기 원근: 남색 안개 + 해질녘 하늘
  scene.fog = new THREE.FogExp2(0x1a2440, 0.0034);
  scene.background = new THREE.Color(0x1a2747);
  scene.environment = T.envCube();

  // sky dome (v14 — 힐링 무드별 sky: bluehour / sunset / rain)
  const sky = new THREE.Mesh(new THREE.SphereGeometry(240, 32, 16), new THREE.MeshBasicMaterial({map:T.sky(), side:THREE.BackSide, fog:false, depthWrite:false, toneMapped:false}));
  sky.renderOrder = -10; scene.add(sky);
  W._sky = sky;

  // 은은한 주광 (청백색 키라이트) + 따뜻한 가로등·상점 반사광 (Hemisphere + warm fill)
  const hemi = new THREE.HemisphereLight(0x9db4ff, 0x3c3450, 0.62); scene.add(hemi);
  const amb = new THREE.AmbientLight(0x3f4f80, 0.3); scene.add(amb);
  const dir = new THREE.DirectionalLight(0xb9cbff, 0.44); dir.position.set(-60, 80, -110); scene.add(dir);
  const warmDir = new THREE.DirectionalLight(0xffc79a, 0.16); warmDir.position.set(40, 16, 60); scene.add(warmDir);
  W._lights = {hemi:hemi, amb:amb, dir:dir, warm:warmDir};

  // ground base
  const base = new THREE.Mesh(G.plane, SR.mat(0x0d1322)); base.rotation.x = -Math.PI/2; base.position.y = -0.03; base.scale.set(520, 520, 1); scene.add(base);

  buildRoads();
  buildDept();
  buildRestaurant();
  buildInnerShops();
  buildShowroom();
  buildZones();
  buildLamps();
  buildPlaza();
  buildSignals();
  buildNamsanTower();
  buildStreetTrees();
  buildMyeongdongLandmarks();
  buildCars();
  buildPeds();
  buildSnow();
  buildRain();
  buildStreetLife();
  buildZoneLife();     // v15 — 성수 붉은벽돌 팝업·홍대 버스킹·강남 유리 캐노피/전망대
  buildSteam();        // v15 — 성수감자탕 앞 김(스팀)
  buildRipples();      // v15 — 비 오는 밤 빗방울 물결
  buildHealSpots();    // v15 — 동네 힐링 스팟 표식
  buildBeacon();
  updateSignals(0);
  batchStatic();      // v22.1 — 정적 메시 인스턴싱 + 글로우 스프라이트 거리 컬링 목록
};

W.update = function(dt, t, camPos){
  updateSignals(t);
  updateCars(dt, t, camPos);
  updatePeds(dt, t, camPos);
  // v22.1 거리 기반 글로우 스프라이트 컬링
  if(camPos && W._glowFar){
    const gx = camPos.x, gz = camPos.z;
    for(let i=0;i<W._glowFar.length;i++){
      const g = W._glowFar[i];
      const dx = g.x - gx, dz = g.z - gz;
      g.s.visible = (dx*dx + dz*dz) <= g.d2;
    }
  }
  // v22.1 거리 기반 동적 그룹 컬링 (전시장 회전 턴테이블 전시물)
  if(camPos && W._dynCull){
    for(let i=0;i<W._dynCull.length;i++){
      const d = W._dynCull[i]; if(!d.g) continue;
      const dx = d.x - camPos.x, dz = d.z - camPos.z;
      d.g.visible = (dx*dx + dz*dz) <= d.d2;
    }
  }
  if(camPos){ updateSnow(dt, t, camPos.x, camPos.z); updateRain(dt, t, camPos.x, camPos.z); updateRipples(dt, t, camPos.x, camPos.z); }
  updateSteam(t);
  if(W._healSpots) for(let i=0;i<W._healSpots.length;i++){ const hs = W._healSpots[i]; hs.label.position.y = hs.baseY + Math.sin(t*1.5 + i*1.3)*0.08; }
  // v13 — 스카이돔이 카메라를 따라가 지평선 그라데이션이 항상 자연스럽게 유지
  if(W._sky && camPos){ W._sky.position.x = camPos.x; W._sky.position.z = camPos.z; }
  // v13 — N서울타워 항공장애등 깜빡임 · 전망대 글로우 미세 호흡
  if(W._towerBeacons){
    for(let i=0;i<W._towerBeacons.length;i++){
      const b = W._towerBeacons[i];
      const s = Math.sin(t*2.1 + i*1.7);
      const on = s > 0.1;
      b.material.opacity = on ? (0.55 + 0.45*Math.abs(s)) : 0.06;
      b.scale.setScalar(b.userData.base * (on ? (1 + 0.08*Math.sin(t*9 + i)) : 0.75));
    }
  }
  if(W._towerDeckGlow) W._towerDeckGlow.material.opacity = 0.5 + 0.1*Math.sin(t*1.3);
  if(W._skyBeam) W._skyBeam.material.opacity = 0.10 + 0.06*Math.sin(t*0.7);
  W.updateBeacon(t, dt);
  if(showTick) showTick(dt, t);
  // 핫플 매장 바닥 포탈 링 숨쉬는 발광
  for(const r of W.shopRings){
    const s = 1 + Math.sin(t*2.6 + r.phase)*0.07;
    r.ring.scale.set(r.base*s, r.base*s, 1);
    r.ring.material.opacity = 0.5 + Math.sin(t*3.2 + r.phase)*0.28;
  }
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
/* ============================================================
   v14 — 힐링 무드 3종 (bluehour 기본 · sunset 노을 · rain 비 오는 밤)
   ============================================================ */
const MOODS = {
  bluehour: {
    id:'bluehour', name:'블루아워', icon:'🌃',
    fog:0x1a2440, fogD:0.0034, bg:0x1a2747, exposure:1.02,
    hemi:[0x9db4ff, 0x3c3450, 0.62], amb:[0x3f4f80, 0.30], dir:[0xb9cbff, 0.44], warm:[0xffc79a, 0.16],
    road:{color:0x8d9bc0, rough:0.52, metal:0.36, env:1.35},
    puddle:{op:0.82, env:1.7, glowOp:0.30}, wetK:1.0,
    lampHalo:{size:3.0, op:0.50}, lampPool:0.40,
    rain:0, snow:1
  },
  sunset: {
    id:'sunset', name:'노을', icon:'🌇',
    fog:0x4a3040, fogD:0.0027, bg:0x5a3a4c, exposure:1.05,
    hemi:[0xffc08a, 0x4d3a52, 0.74], amb:[0x7a5568, 0.34], dir:[0xffb07a, 0.78], warm:[0xffd2a0, 0.30],
    road:{color:0xa896a6, rough:0.46, metal:0.42, env:1.5},
    puddle:{op:0.80, env:1.6, glowOp:0.26}, wetK:0.9,
    lampHalo:{size:2.7, op:0.40}, lampPool:0.28,
    rain:0, snow:1
  },
  rain: {
    id:'rain', name:'비 오는 밤', icon:'🌧️',
    fog:0x101a2a, fogD:0.0048, bg:0x0b1220, exposure:1.04,
    hemi:[0x7890c2, 0x1e2840, 0.54], amb:[0x2c3c5c, 0.30], dir:[0x95acdc, 0.30], warm:[0xffb878, 0.12],
    road:{color:0x66759a, rough:0.26, metal:0.58, env:2.0},
    puddle:{op:0.95, env:2.4, glowOp:0.52}, wetK:1.5,
    lampHalo:{size:4.4, op:0.84}, lampPool:0.52,
    rain:1, snow:0
  }
};
W.MOODS = MOODS;
W.mood = 'bluehour';
W.moodCfg = MOODS.bluehour;
W.exposure = function(){ return (W.moodCfg || MOODS.bluehour).exposure; };
function applyMoodVisibility(){
  const M = W.moodCfg || MOODS.bluehour;
  const saver = W.quality === 'saver';
  if(rain) rain.visible = !!M.rain && !saver;
  if(snow) snow.visible = !!M.snow && !saver;
  if(W._trees && W._trees.bulbGlow) W._trees.bulbGlow.visible = !saver;
  if(W._streetGlow) W._streetGlow.visible = !saver;
  if(W.lampGlowPts) W.lampGlowPts.visible = !saver;
  if(W._steam) W._steam.visible = !saver;   // v15 — 감자탕 김(스팀)
  if(W._ripples) W._ripples.mesh.visible = !!M.rain && !saver;   // v15 — 비 오는 밤에만 빗방울 물결
}
W.setMood = function(id){
  const M = MOODS[id] || MOODS.bluehour;
  W.mood = M.id; W.moodCfg = M;
  if(!scene) return W.mood;
  // 대기 · 안개 · 환경 반사
  scene.fog.color.setHex(M.fog); scene.fog.density = M.fogD;
  scene.background.setHex(M.bg);
  scene.environment = T.envCube(M.id);
  if(W._sky){ W._sky.material.map = T.sky(M.id); W._sky.material.needsUpdate = true; }
  // 조명
  const L = W._lights;
  if(L){
    L.hemi.color.setHex(M.hemi[0]); L.hemi.groundColor.setHex(M.hemi[1]); L.hemi.intensity = M.hemi[2];
    L.amb.color.setHex(M.amb[0]); L.amb.intensity = M.amb[1];
    L.dir.color.setHex(M.dir[0]); L.dir.intensity = M.dir[1];
    L.warm.color.setHex(M.warm[0]); L.warm.intensity = M.warm[1];
  }
  // 젖은 아스팔트 · 웅덩이 반사
  if(W._roadMats) for(const m of W._roadMats){ m.color.setHex(M.road.color); m.roughness = M.road.rough; m.metalness = M.road.metal; m.envMapIntensity = M.road.env; }
  if(W._puddleMat){ W._puddleMat.opacity = M.puddle.op; W._puddleMat.envMapIntensity = M.puddle.env; }
  if(W._puddleGlows) for(const g of W._puddleGlows) g.material.opacity = M.puddle.glowOp;
  if(W._wetGlows) for(const w of W._wetGlows) w.m.material.opacity = Math.min(0.95, w.base * M.wetK);
  // 가로등 헤일로 · 바닥 불빛 풀
  if(W.lampGlowPts){ W.lampGlowPts.material.size = M.lampHalo.size; W.lampGlowPts.material.opacity = M.lampHalo.op; }
  if(W._lampPoolMat) W._lampPoolMat.opacity = M.lampPool;
  applyMoodVisibility();
  return W.mood;
};

/* 그래픽 품질: 높음(눈·비 + 네온 반사) / 절약(배터리·발열 절약 — 파티클·글로우·바닥 반사 끔) */
W.setQuality = function(q){
  const saver = q === 'saver';
  W.quality = saver ? 'saver' : 'high';
  for(const r of W.shopRings){ if(r.pool) r.pool.visible = !saver; }
  if(beacon) beacon.g.visible = !saver && !!beacon.target;
  if(W._wetStreaks) for(const m of W._wetStreaks) m.visible = !saver;
  applyMoodVisibility();
};

})();
