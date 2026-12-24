/* ===== interiors.js — 백화점 14개 층 · 식당 · 부동산 · 집 5종 실내 3D 씬 ===== */
(function(){
'use strict';
const SR = window.SR, U = SR.U, G = SR.GEO, T = SR.Tex, D = SR.DATA;

const I = SR.I = {
  cache:{}, active:null, cam:null,
  film:{on:false, t:0, dur:11, cv:null, cx:null, tex:null, mat:null, last:-1}
};
I.cam = new THREE.PerspectiveCamera(60, 1, 0.05, 300);

/* ---------- 기본 헬퍼 ---------- */
function m(c, e, i){ return SR.mat(c, e, i); }
function mb(c){ return SR.matBasic(c, {fog:false}); }
function box(sc, mat, x,y,z, w,h,d, ry, rx, rz){
  const o = new THREE.Mesh(G.box, mat); o.position.set(x,y,z); o.scale.set(w,h,d);
  if(ry) o.rotation.y = ry; if(rx) o.rotation.x = rx; if(rz) o.rotation.z = rz;
  sc.add(o); return o;
}
function bx(parent, mat, x,y,z, w,h,d, ry, rx, rz){
  const o = new THREE.Mesh(G.box, mat); o.position.set(x,y,z); o.scale.set(w,h,d);
  if(ry) o.rotation.y = ry; if(rx) o.rotation.x = rx; if(rz) o.rotation.z = rz;
  parent.add(o); return o;
}
function cyl(sc, mat, x,y,z, r,h, rx, rz){
  const o = new THREE.Mesh(G.cyl, mat); o.position.set(x,y,z); o.scale.set(r,h,r);
  if(rx) o.rotation.x = rx; if(rz) o.rotation.z = rz;
  sc.add(o); return o;
}
function cylp(parent, mat, x,y,z, r,h, rx, rz){
  const o = new THREE.Mesh(G.cyl, mat); o.position.set(x,y,z); o.scale.set(r,h,r);
  if(rx) o.rotation.x = rx; if(rz) o.rotation.z = rz;
  parent.add(o); return o;
}
function sph(sc, mat, x,y,z, r, sy){
  const o = new THREE.Mesh(G.sphere, mat); o.position.set(x,y,z); o.scale.set(r, sy||r, r); sc.add(o); return o;
}
function sphP(parent, mat, x,y,z, r, sy){
  const o = new THREE.Mesh(G.sphere, mat); o.position.set(x,y,z); o.scale.set(r, sy||r, r); parent.add(o); return o;
}
function pl(sc, mat, x,y,z, w,h, ry, rx){
  const o = new THREE.Mesh(G.plane, mat); o.position.set(x,y,z); o.scale.set(w,h,1);
  if(ry) o.rotation.y = ry; if(rx) o.rotation.x = rx;
  sc.add(o); return o;
}
function glow(sc, color, x,y,z, s, op){
  const g = SR.glowSprite(T.glow(color), new THREE.Color(color).getHex(), s, op==null?0.8:op); g.position.set(x,y,z); sc.add(g); return g;
}
function neon(sc, text, color, x,y,z, w,h, ry, opts){
  opts = opts || {};
  const tex = T.neon(text, {color:color, sub:opts.sub, vertical:opts.vertical, w:opts.tw||(opts.vertical?160:640), h:opts.th||(opts.vertical?640:160), size:opts.size});
  const mat = new THREE.MeshBasicMaterial({map:tex, transparent:true, depthWrite:false, toneMapped:false, fog:false, side:THREE.DoubleSide});
  const o = new THREE.Mesh(G.plane, mat); o.position.set(x,y,z); o.scale.set(w,h,1); if(ry) o.rotation.y = ry; o.renderOrder = 2; sc.add(o);
  if(opts.glow !== false) glow(sc, color, x + Math.sin(ry||0)*0.3, y, z + Math.cos(ry||0)*0.3, Math.max(w,h)*0.95, 0.14);
  return o;
}
function boardPlane(sc, text, opts, x,y,z, w,h, ry){
  const tex = T.board(text, opts||{});
  const mat = new THREE.MeshBasicMaterial({map:tex, toneMapped:false, fog:false});
  const o = new THREE.Mesh(G.plane, mat); o.position.set(x,y,z); o.scale.set(w,h,1); if(ry) o.rotation.y = ry; sc.add(o); return o;
}
function texPlane(sc, tex, x,y,z, w,h, ry, rx, basic){
  const mat = basic===false ? new THREE.MeshLambertMaterial({map:tex}) : new THREE.MeshBasicMaterial({map:tex, toneMapped:false, fog:false});
  const o = new THREE.Mesh(G.plane, mat); o.position.set(x,y,z); o.scale.set(w,h,1); if(ry) o.rotation.y = ry; if(rx) o.rotation.x = rx; sc.add(o); return o;
}

/* 공통 방: 바닥·벽·천장·네온 몰딩·조명 */
function autoMul(c){ const l = (new THREE.Color(c).r + new THREE.Color(c).g + new THREE.Color(c).b) / 3; return l > 0.5 ? 1.04 : (l > 0.25 ? 1.45 : 1.95); }
function lin(c, mul){ const cc = new THREE.Color(c).convertSRGBToLinear(); if(mul) cc.multiplyScalar(mul); return cc; }
function makeRoom(sc, cfg){
  const w = cfg.w, d = cfg.d, h = cfg.h;
  sc.background = new THREE.Color(0x04050c);
  // floor
  const fm = new THREE.MeshStandardMaterial({color:lin(cfg.floor, autoMul(cfg.floor)), roughness:cfg.gloss==null?0.5:cfg.gloss, metalness:cfg.metal==null?0.15:cfg.metal});
  const fl = new THREE.Mesh(G.plane, fm); fl.rotation.x = -Math.PI/2; fl.scale.set(w, d, 1); sc.add(fl);
  // walls
  const wallLin = lin(cfg.wall, autoMul(cfg.wall));
  const wm = new THREE.MeshLambertMaterial({color:wallLin});
  const wmDark = new THREE.MeshLambertMaterial({color:wallLin.clone().multiplyScalar(0.72)});
  pl(sc, wmDark, 0, h/2, -d/2, w, h, 0);
  pl(sc, wm, -w/2, h/2, 0, d, h, Math.PI/2);
  pl(sc, wm, w/2, h/2, 0, d, h, -Math.PI/2);
  pl(sc, wmDark, 0, h/2, d/2, w, h, Math.PI);
  // ceiling
  const ceil = new THREE.Mesh(G.plane, new THREE.MeshLambertMaterial({color:lin(cfg.ceil || 0x0c0e18, 1.5)})); ceil.rotation.x = Math.PI/2; ceil.position.y = h; ceil.scale.set(w, d, 1); sc.add(ceil);
  // accent trims (neon baseboard + cove)
  const ac = mb(new THREE.Color(cfg.accent).getHex());
  box(sc, ac, 0, 0.06, -d/2+0.05, w, 0.07, 0.05);
  box(sc, ac, 0, 0.06, d/2-0.05, w, 0.07, 0.05);
  box(sc, ac, -w/2+0.05, 0.06, 0, 0.05, 0.07, d);
  box(sc, ac, w/2-0.05, 0.06, 0, 0.05, 0.07, d);
  // lights
  // 천장 조명 스트립
  if(cfg.ceilLight){
    const lm = new THREE.MeshBasicMaterial({color:0xfff0d2, toneMapped:false, fog:false});
    const lw = Math.min(w*0.56, 8.5);
    box(sc, lm, 0, h-0.03, -d*0.2, lw, 0.05, 0.32);
    box(sc, lm, 0, h-0.03, d*0.14, lw, 0.05, 0.32);
  }
  const amb = new THREE.AmbientLight(0xffffff, (cfg.bright==null?0.7:cfg.bright) * 1.18); sc.add(amb);
  const hemi = new THREE.HemisphereLight(0xffffff, cfg.floor, 0.32); sc.add(hemi);
  const p1 = new THREE.PointLight(cfg.light || 0xffe2b8, 0.85, Math.max(w, d)*1.3, 2); p1.position.set(0, h-0.5, 1.5); sc.add(p1);
  const p2 = new THREE.PointLight(cfg.light || 0xffe2b8, 0.6, Math.max(w, d)*1.2, 2); p2.position.set(-w*0.28, h-0.6, -d*0.28); sc.add(p2);
  return {w:w, d:d, h:h, amb:amb, hemi:hemi, p1:p1, p2:p2, fm:fm};
}

/* 엘리베이터 장식 (뒷벽) */
function elevator(sc, x, z, label){
  const g = new THREE.Group(); g.position.set(x, 0, z); sc.add(g);
  const metal = new THREE.MeshStandardMaterial({color:0x394156, roughness:0.3, metalness:0.85});
  const gold = m(0x8a6a2a, 0x6a4a12, 0.9);
  bx(g, gold, 0, 1.55, 0.02, 2.1, 3.0, 0.12);
  bx(g, metal, -0.46, 1.42, 0.1, 0.86, 2.6, 0.08);
  bx(g, metal, 0.46, 1.42, 0.1, 0.86, 2.6, 0.08);
  bx(g, mb(0x0d1018), 0, 1.42, 0.11, 0.045, 2.6, 0.09);
  // indicator
  bx(g, m(0x0b0d14), 0, 3.22, 0.12, 1.3, 0.34, 0.08);
  bx(g, mb(0x5effa8), -0.35, 3.22, 0.17, 0.14, 0.08, 0.02);
  bx(g, mb(0x5effa8), -0.35+0.001, 3.24, 0.17, 0.14, 0.08, 0.02, 0, 0, 0);
  const dn = bx(g, mb(0xffd166), 0.35, 3.22, 0.17, 0.14, 0.14, 0.02);
  // call button
  bx(g, m(0x1a1e2a), 1.42, 1.3, 0.12, 0.26, 0.42, 0.1);
  const btn = bx(g, mb(0x8fe9ff), 1.42, 1.3, 0.19, 0.14, 0.14, 0.04);
  glow(sc, '#8fe9ff', x + 1.42, 1.3, z + 0.3, 0.9, 0.65);
  if(label) boardPlane(sc, label, {color:'#ffd166', bg:'#12101c', w:256, h:96, size:54}, x, 3.75, z + 0.1, 1.5, 0.56, 0);
  return g;
}

/* 옷걸이 랙 */
function rack(sc, x, z, ry, colors){
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; sc.add(g);
  const dark = m(0x22242e);
  for(const sx of [-0.95, 0.95]){
    cylp(g, dark, sx, 0.85, 0, 0.035, 1.7);
    bx(g, dark, sx, 0.04, 0, 0.5, 0.06, 0.5);
  }
  bx(g, dark, 0, 1.68, 0, 2.0, 0.05, 0.05);
  const n = 8;
  for(let i=0;i<n;i++){
    const cx = -0.8 + i*0.225;
    const c = colors[i % colors.length];
    bx(g, m(new THREE.Color(c).getHex()), cx, 1.14 + (i%2)*0.05, 0, 0.2, 0.9, 0.11);
    bx(g, m(0xd8d2c0), cx, 1.61, 0, 0.02, 0.12, 0.02);
  }
  return g;
}
/* 옷 입은 마네킹 */
function mannequin(sc, x, z, ry, jacket, pants, helmet){
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; sc.add(g);
  cylp(g, m(0x1c1d26), 0, 0.05, 0, 0.5, 0.1);
  const skin = m(0xe8c8a8), pj = m(new THREE.Color(pants).getHex()), jm = m(new THREE.Color(jacket).getHex());
  bx(g, pj, -0.13, 0.55, 0, 0.17, 0.9, 0.18); bx(g, pj, 0.13, 0.55, 0, 0.17, 0.9, 0.18);
  bx(g, jm, 0, 1.34, 0, 0.52, 0.68, 0.3);
  bx(g, jm, -0.34, 1.34, 0, 0.13, 0.66, 0.15); bx(g, jm, 0.34, 1.34, 0, 0.13, 0.66, 0.15);
  sphP(g, skin, 0, 1.86, 0, 0.19, 0.21);
  if(helmet){
    const hm = m(new THREE.Color(helmet).getHex());
    const h1 = new THREE.Mesh(G.sphere, hm); h1.position.set(0, 1.92, 0); h1.scale.set(0.23, 0.2, 0.24); g.add(h1);
    bx(g, m(0x111218), 0, 1.88, 0.19, 0.3, 0.1, 0.07);
  }
  return g;
}
function table(sc, x, z, ry, w, d, h, topColor, legColor){
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry||0; sc.add(g);
  bx(g, m(topColor==null?0x6b4a2e:topColor), 0, h, 0, w, 0.09, d);
  const lm = m(legColor==null?0x26242c:legColor);
  for(const sx of [-1,1]) for(const sz of [-1,1]) bx(g, lm, sx*(w/2-0.1), h/2, sz*(d/2-0.1), 0.08, h, 0.08);
  return g;
}
function roundTable(sc, x, z, r, h, topColor){
  cyl(sc, m(topColor==null?0x6b4a2e:topColor), x, h, z, r, 0.08);
  cyl(sc, m(0x22232b), x, h/2, z, 0.06, h);
  return {x:x, z:z};
}
function stool(sc, x, z, color){
  cyl(sc, m(color==null?0x3a2a1e:color), x, 0.45, z, 0.24, 0.08);
  cyl(sc, m(0x22232b), x, 0.22, z, 0.05, 0.45);
}
function chair(sc, x, z, ry, color){
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry||0; sc.add(g);
  const cm = m(color==null?0x6b4a2e:color);
  bx(g, cm, 0, 0.46, 0, 0.48, 0.07, 0.48);
  bx(g, cm, 0, 0.82, -0.21, 0.48, 0.66, 0.07);
  for(const sx of [-1,1]) for(const sz of [-1,1]) bx(g, m(0x22232b), sx*0.19, 0.22, sz*0.19, 0.05, 0.44, 0.05);
  return g;
}
function plant(sc, x, z, s, potColor){
  s = s || 1;
  cyl(sc, m(potColor==null?0x2a2622:potColor), x, 0.3*s, z, 0.26*s, 0.6*s);
  const gm = m(0x1e5a3a, 0x08210f, 0.8);
  const l1 = new THREE.Mesh(G.sphereLo, gm); l1.position.set(x, 0.95*s, z); l1.scale.set(0.46*s, 0.5*s, 0.46*s); sc.add(l1);
  const l2 = new THREE.Mesh(G.cone, gm); l2.position.set(x, 1.5*s, z); l2.scale.set(0.3*s, 0.8*s, 0.3*s); sc.add(l2);
  const l3 = new THREE.Mesh(G.cone, gm); l3.position.set(x+0.2*s, 1.15*s, z+0.1*s); l3.scale.set(0.22*s, 0.6*s, 0.22*s); sc.add(l3);
}
function pendant(sc, x, y, z, color){
  cyl(sc, m(0x1a1b22), x, (y + 4.4)/2 + 0.2, z, 0.012, 4.4 - y);
  cyl(sc, m(new THREE.Color(color).getHex(), 0x332211, 0.3), x, y, z, 0.3, 0.26);
  const b = new THREE.Mesh(G.sphereLo, mb(new THREE.Color(color).getHex())); b.position.set(x, y-0.14, z); b.scale.set(0.13,0.13,0.13); sc.add(b);
  glow(sc, color, x, y-0.14, z, 1.7, 0.6);
}
function windowSky(sc, tex, x, y, z, w, h, ry, frameColor){
  pl(sc, new THREE.MeshBasicMaterial({map:tex, toneMapped:false, fog:false}), x, y, z, w, h, ry);
  const fm = m(frameColor==null?0x14161e:frameColor);
  const cy = Math.cos(ry||0), sy = Math.sin(ry||0);
  // frame bars along wall plane
  const bar = (lx, ly, lw, lh)=>{
    const wx = x + Math.cos(ry||0)*lx, wz = z - Math.sin(ry||0)*lx;
    box(sc, fm, wx, ly, wz, lw, lh, 0.12, ry);
  };
  bar(0, y + h/2, w+0.3, 0.14); bar(0, y - h/2, w+0.3, 0.18);
  bar(-w/2, y, 0.14, h); bar(w/2, y, 0.14, h);
  bar(0, y, 0.07, h);
  if(w > 3){ bar(-w/4, y, 0.07, h); bar(w/4, y, 0.07, h); }
}
/* 전신 거울 (벽면 부착 · 로컬 +z가 방 안쪽) */
function mirrorPanel(sc, x, y, z, w, h, ry, frameColor){
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry||0; sc.add(g);
  const fm = m(frameColor==null?0xb8a070:frameColor, 0x3a2c10, 0.25);
  bx(g, fm, 0, 0, 0.0, w+0.16, h+0.16, 0.07);
  const mat = new THREE.MeshBasicMaterial({map:T.mirror(), color:0xd6e4ff, toneMapped:false, fog:false});
  const p = new THREE.Mesh(G.plane, mat); p.position.set(0, 0, 0.045); p.scale.set(w, h, 1); g.add(p);
  // gold inner trim
  bx(g, mb(0xffd166), 0, h/2 + 0.04, 0.05, w + 0.06, 0.03, 0.02);
  bx(g, mb(0xffd166), 0, -h/2 - 0.04, 0.05, w + 0.06, 0.03, 0.02);
  return g;
}
/* ceil cove indirect light strips */
function coveLights(sc, w, d, h, color, inset){
  inset = inset==null?0.32:inset;
  const y = h - 0.14;
  const c = color || '#ffd9a0';
  const cm = mb(new THREE.Color(c).getHex());
  bx(sc, cm, 0, y, -d/2 + inset, w - inset*2, 0.035, 0.05);
  bx(sc, cm, 0, y, d/2 - inset, w - inset*2, 0.035, 0.05);
  bx(sc, cm, -w/2 + inset, y, 0, 0.05, 0.035, d - inset*2);
  bx(sc, cm, w/2 - inset, y, 0, 0.05, 0.035, d - inset*2);
  for(const gx of [-w*0.3, 0, w*0.3]){
    glow(sc, c, gx, y - 0.06, -d/2 + inset + 0.16, 2.8, 0.16);
    glow(sc, c, gx, y - 0.06, d/2 - inset - 0.16, 2.8, 0.16);
  }
  for(const gz of [-d*0.25, d*0.25]){
    glow(sc, c, -w/2 + inset + 0.16, y - 0.06, gz, 2.8, 0.16);
    glow(sc, c, w/2 - inset - 0.16, y - 0.06, gz, 2.8, 0.16);
  }
}
function rug(sc, x, z, w, d, c1, c2, c3, ry){
  const mat = new THREE.MeshLambertMaterial({map:T.rug(c1, c2, c3), color:0xffffff});
  const p = new THREE.Mesh(G.plane, mat); p.rotation.set(-Math.PI/2, 0, ry||0); p.position.set(x, 0.024, z); p.scale.set(w, d, 1); sc.add(p); return p;
}
function floorLamp(sc, x, z, color){
  const c = color || '#ffe2b0';
  cyl(sc, m(0x1a1c24), x, 0.03, z, 0.24, 0.05);
  cyl(sc, m(0x2a2c36), x, 0.85, z, 0.028, 1.65);
  const shade = new THREE.Mesh(G.cone, m(new THREE.Color(c).getHex(), 0x6a4a18, 0.75)); shade.position.set(x, 1.8, z); shade.scale.set(0.32, 0.36, 0.32); sc.add(shade);
  glow(sc, c, x, 1.7, z, 2.0, 0.55);
  const pl = new THREE.PointLight(new THREE.Color(c).getHex(), 0.5, 7.5, 2); pl.position.set(x, 1.55, z); sc.add(pl);
}
function bed(sc, x, z, ry, w, l, blanketColor, headColor){
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry||0; sc.add(g);
  bx(g, m(headColor==null?0x3a2a20:headColor), 0, 0.5, -l/2 + 0.06, w+0.12, 1.0, 0.12);
  bx(g, m(0x2a2a33), 0, 0.22, 0, w+0.06, 0.3, l);
  bx(g, m(0xe8e4dc), 0, 0.46, 0, w, 0.2, l-0.08);
  bx(g, m(new THREE.Color(blanketColor==null?0x8a3a4a:blanketColor).getHex()), 0, 0.52, l*0.16, w+0.02, 0.16, l*0.66);
  bx(g, m(0xf4f1ea), 0, 0.6, -l/2 + 0.42, w*0.62, 0.14, 0.42);
  return g;
}
function sofa(sc, x, z, ry, w, color){
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry||0; sc.add(g);
  const cm = m(new THREE.Color(color).getHex());
  bx(g, cm, 0, 0.34, 0, w, 0.34, 0.9);
  bx(g, cm, 0, 0.7, -0.38, w, 0.62, 0.18);
  bx(g, cm, -w/2+0.1, 0.56, 0, 0.2, 0.48, 0.9);
  bx(g, cm, w/2-0.1, 0.56, 0, 0.2, 0.48, 0.9);
  for(const sx of [-1,1]) bx(g, m(0x1a1a20), sx*(w/2-0.15), 0.07, 0, 0.12, 0.14, 0.8);
  return g;
}
function tv(sc, x, y, z, ry, w, h, color){
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry||0; sc.add(g);
  bx(g, m(0x0a0b10), 0, 0, 0, w+0.12, h+0.12, 0.1);
  const scr = new THREE.Mesh(G.plane, mb(color==null?0x2a4a7a:new THREE.Color(color).getHex())); scr.position.set(0,0,0.06); scr.scale.set(w, h, 1); g.add(scr);
  return g;
}
function curryTable(sc, x, z, w, d, h, top, body){
  bx(sc, m(body==null?0x4a3524:body), x, h/2, z, w, h, d);
  bx(sc, m(top==null?0x8a8f9c:top), x, h+0.03, z, w+0.1, 0.06, d+0.1);
}

/* ============================================================
   백화점 층
   ============================================================ */
function buildDeptFloor(fk){
  const cfg = D.floors[fk], kind = cfg.kind;
  const sc = new THREE.Scene();
  const isCinema = kind==='cinema';
  const w = isCinema ? 16 : 22, d = isCinema ? 18 : 19, h = isCinema ? 6.0 : 4.4;
  const R = makeRoom(sc, {w:w, d:d, h:h, floor:cfg.floor, wall:cfg.wall, accent:cfg.accent, bright:isCinema?0.32:(kind==='observatory'?0.34:0.74), light:(kind==='observatory'?0xbfd6ff:0xffe4c0), gloss:kind==='lobby'||kind==='observatory'?0.22:0.5, metal:kind==='lobby'||kind==='observatory'?0.55:0.15, ceilLight:(!isCinema && kind!=='observatory')});
  const meta = {key:'dept:'+fk, type:'dept', floor:fk, kind:kind, scene:sc, w:w, d:d, h:h,
    bounds:{x1:-w/2+0.7, x2:w/2-0.7, z1:-d/2+0.7, z2:d/2-0.6},
    spawn:{x:0, z:d/2-3.2, yaw:Math.PI}, exit:{x:20, z:2.2, yaw:0},
    spots:[], dock:null, shop:null, room:R, film:null,
    title:'🏬 신명백화점 ' + cfg.label + ' · ' + cfg.name,
    update:null};

  // 공통: 뒷벽 큰 간판 + 엘리베이터
  const sx = isCinema ? -7.3 : -8.9;
  elevator(sc, sx, -d/2 + 0.12, cfg.label);
  meta.spots.push({x:sx + 0.4, z:-d/2 + 2.0, r:2.2, label:'🛗 엘리베이터', action:'elev'});
  if(!isCinema){
    neon(sc, cfg.label + ' ' + cfg.name, cfg.accent, 1.6, 3.85, -d/2 + 0.1, 10.5, 1.05, 0, {size:84, tw:1024, th:128, glow:true});
    boardPlane(sc, cfg.desc, {color:'#ffffff', subColor:'#ffffff', bg:'rgba(0,0,0,0)', border:'rgba(255,255,255,.16)', w:768, h:96, size:34, glow:0}, 1.6, 3.02, -d/2 + 0.09, 7.2, 0.52, 0);
  }
  // 바닥 매트 (입구)
  box(sc, m(cfg.accent, new THREE.Color(cfg.accent).getHex(), 0.15), 0, 0.03, d/2 - 2.4, 4.2, 0.02, 1.6);

  if(kind === 'clothes'){
    const items = D.outfits.filter(o=>o.floor===fk);
    const colors = items.map(o=>o.color);
    const jacket = (items.find(o=>o.cat==='jacket')||items[0]).color;
    const pants = (items.find(o=>o.cat==='pants')||D.outfits.find(o=>o.cat==='pants')).color;
    const helmet = (items.find(o=>o.cat==='helmet')||{}).color;
    // 중앙 진열 테이블
    table(sc, 0, -1.8, 0, 4.4, 2.2, 0.86, 0x3a3340, 0x1c1a22);
    for(let i=0;i<8;i++){
      const c = colors[i % colors.length];
      box(sc, m(new THREE.Color(c).getHex()), -1.7 + (i%4)*1.1, 0.99 + Math.floor(i/4)*0.14, -1.8 + (Math.floor(i/4)?0.35:-0.35), 0.7, 0.14, 0.5);
    }
    // 랙들 (세로 화면 중앙에 잘 보이게 배치)
    rack(sc, -4.7, -3.2, Math.PI/2, colors);
    rack(sc, 4.7, -3.2, -Math.PI/2, colors);
    rack(sc, -2.1, -7.3, 0, colors);
    rack(sc, 2.1, -7.3, 0, colors);
    mannequin(sc, -3.5, -5.7, 0.35, jacket, pants, helmet);
    mannequin(sc, 3.5, -5.7, -0.35, jacket, pants, helmet);
    // 사이드 진열대
    for(const sx of [-7.2, 7.2]){ table(sc, sx, 0.8, 0, 2.6, 1.6, 0.82, 0x3a3340, 0x1c1a22); for(let k=0;k<3;k++) box(sc, m(new THREE.Color(colors[(k+ (sx>0?3:0)) % colors.length]).getHex()), sx, 0.95 + (k===1?0.1:0), 0.3 + k*0.45, 0.6, 0.14, 0.4); }
    // 거울 (전신 거울 — 🪞 거울 보기)
    mirrorPanel(sc, 10.94, 1.9, 2.2, 2.9, 2.7, -Math.PI/2, 0xb8a070);
    meta.spots.push({x:9.7, z:2.2, r:1.9, label:'🪞 거울 보기', action:'mirror'});
    plant(sc, -9.8, 5.6, 1.15);
    plant(sc, 9.8, 5.6, 1.15);
    neon(sc, 'SALE', '#ff4d8d', -10.86, 2.9, 2.5, 2.2, 2.4, Math.PI/2, {vertical:true, tw:160, th:512, size:120});
    meta.dock = {kind:'clothes', floor:fk};
  }
  else if(kind === 'lobby'){
    // 분수대
    cyl(sc, m(0x2a2430, 0x1a1420, 0.3), 0, 0.28, -2.2, 2.0, 0.56);
    cyl(sc, mb(0x5ce1e6), 0, 0.58, -2.2, 1.8, 0.04);
    cyl(sc, m(0x3a3240), 0, 0.95, -2.2, 0.34, 0.8);
    cyl(sc, m(0x3a3444, 0x2a2030, 0.3), 0, 1.36, -2.2, 0.95, 0.1);
    cyl(sc, mb(0x9ff0ff), 0, 1.42, -2.2, 0.8, 0.03);
    const sp = new THREE.Mesh(G.cone, new THREE.MeshBasicMaterial({color:0xbfefff, transparent:true, opacity:0.3})); sp.position.set(0, 1.9, -2.2); sp.scale.set(0.6, 1.0, 0.6); sc.add(sp);
    glow(sc, '#5ce1e6', 0, 1.6, -2.2, 2.3, 0.3);
    // 기둥
    for(const cx of [-7.4, 7.4]) for(const cz of [-2.5, -6.5]){
      cyl(sc, m(0x3a2c1c, 0x2a1c08, 0.5), cx, h/2, cz, 0.36, h);
      cyl(sc, mb(0xffd166), cx, 0.12, cz, 0.44, 0.1);
    }
    // 명품 카운터
    for(const cx of [-4.8, 4.8]){
      box(sc, m(0x241c18), cx, 0.5, -5.8, 3.2, 1.0, 1.1);
      box(sc, mb(0xffe2a8), cx, 1.02, -5.8, 3.0, 0.04, 1.0);
      box(sc, m(0x3a2e20), cx, 1.25, -6.3, 2.6, 0.5, 0.08);
      glow(sc, '#ffd166', cx, 1.4, -5.8, 1.7, 0.2);
    }
    // 샹들리에
    cyl(sc, m(0x2a2418), 0, h-0.5, -2.2, 0.02, 0.9);
    const ch = new THREE.Mesh(G.torus, mb(0xffd166)); ch.position.set(0, h-1.1, -2.2); ch.rotation.x = Math.PI/2; ch.scale.set(1.3, 1.3, 0.5); sc.add(ch);
    glow(sc, '#ffe2a8', 0, h-1.1, -2.2, 3.2, 0.34);
    plant(sc, -9.8, 5.8, 1.2); plant(sc, 9.8, 5.8, 1.2);
    meta.dock = {kind:'lobby'};
  }
  else if(kind === 'tuning'){
    // 위험 표시 바닥
    const hz = T.hazard().clone(); hz.wrapS=hz.wrapT=THREE.RepeatWrapping; hz.repeat.set(3,2); hz.needsUpdate = true;
    pl(sc, new THREE.MeshLambertMaterial({map:hz}), 0, 0.02, -2.4, 12, 7, 0, -Math.PI/2);
    // 리프트 + 스쿠터
    box(sc, m(0x1a1d26), 0, 0.3, -2.4, 2.6, 0.5, 4.6);
    box(sc, mb(0x39d9ff), 0, 0.56, -2.4, 2.4, 0.04, 0.1);
    box(sc, mb(0x39d9ff), 0, 0.56, -2.4, 0.1, 0.04, 4.4);
    // 간단 스쿠터 모형
    const bodyM = m(0xdfe3ea), darkM = m(0x101218), tireM = m(0x090a0e);
    box(sc, bodyM, 0, 1.28, -2.4, 0.5, 0.3, 1.7);
    box(sc, bodyM, 0, 1.66, -1.75, 0.5, 0.75, 0.18);
    box(sc, darkM, 0, 1.66, -2.95, 0.44, 0.14, 0.85);
    box(sc, darkM, 0, 2.0, -1.72, 0.7, 0.06, 0.06);
    cyl(sc, tireM, 0, 0.98, -1.55, 0.33, 0.14, 0, Math.PI/2);
    cyl(sc, tireM, 0, 0.98, -3.1, 0.33, 0.14, 0, Math.PI/2);
    // 배달통
    box(sc, m(0xff4d8d, 0x551020, 0.35), 0, 2.05, -3.1, 0.7, 0.66, 0.7);
    // 공구함
    box(sc, m(0x9a2230), -7.6, 0.8, -7.2, 2.6, 1.6, 0.8);
    for(let i=0;i<5;i++) box(sc, m(0x1a1d24), -7.6, 0.28 + i*0.3, -6.78, 2.3, 0.03, 0.04);
    // 타이어 더미
    for(let i=0;i<3;i++) cyl(sc, m(0x0c0d12), 7.4, 0.22 + i*0.42, -7.2, 0.55, 0.36);
    // 네온
    neon(sc, 'SPEED UP', '#39d9ff', 8.4, 2.9, -7.0, 3.6, 2.6, -0.5, {vertical:false, tw:512, th:256, size:96});
    box(sc, m(0x20242e), 7.6, 1.0, 6.2, 2.0, 0.9, 1.2); // 타이어/부품 진열대
    for(let i=0;i<4;i++) cyl(sc, m([0xffd166,0x5ce1e6,0xff4d8d,0x5ee6a8][i]), 6.9 + i*0.45, 1.55, 6.2, 0.18, 0.4);
    meta.dock = {kind:'tuning'};
  }
  else if(kind === 'electronics'){
    // TV 월
    const tvCols = [0x2a5a9a, 0x8a2a5a, 0x2a7a6a, 0x9a7a2a, 0x4a3a8a, 0x2a4a6a];
    for(let r=0;r<2;r++) for(let c=0;c<3;c++){
      tv(sc, 2.2 + c*3.3, 3.15 - r*1.45, -7.1, 0, 2.5, 1.3, tvCols[(r*3+c)%6]);
      box(sc, m(0x11131a), 2.2 + c*3.3, 3.15 - r*1.45, -7.22, 2.7, 1.5, 0.1);
    }
    // 냉장고
    for(let i=0;i<3;i++){
      box(sc, m(0xcfd4de), -7.6 + i*1.35, 1.15, -6.4, 1.2, 2.2, 0.9);
      box(sc, m(0x9aa2b2), -7.6 + i*1.35, 1.25, -5.93, 0.05, 1.4, 0.05);
      box(sc, mb(0x9fd4ff), -7.6 + i*1.35, 1.8, -5.9, 0.5, 0.3, 0.02);
    }
    // 세탁기
    for(let i=0;i<3;i++){
      box(sc, m(0xe4e7ee), 6.8, 0.6, 2.0 + i*1.3, 1.0, 1.1, 1.0);
      const d = pl(sc, mb(0x243a55), 6.28, 0.62, 2.0 + i*1.3, 0.62, 0.62, -Math.PI/2);
      const dm = new THREE.Mesh(G.torus, m(0x9aa2b2)); dm.position.set(6.28, 0.62, 2.0 + i*1.3); dm.rotation.y = Math.PI/2; dm.scale.set(0.36,0.36,0.6); sc.add(dm);
    }
    // 노트북 테이블
    table(sc, -1.5, 1.5, 0, 4.4, 1.8, 0.86, 0x3a3340, 0x1c1a22);
    for(let i=0;i<3;i++){
      box(sc, m(0x9aa2b2), -3.2 + i*1.6, 0.95, 1.5, 0.9, 0.04, 0.6);
      box(sc, mb([0x4dabf7,0xff7eb6,0x5ee6a8][i]), -3.2 + i*1.6, 1.24, 1.16, 0.86, 0.52, 0.03, 0, -0.25);
    }
    meta.dock = null;
  }
  else if(kind === 'books'){
    const bk = T.books();
    for(let i=0;i<4;i++){
      const bx0 = -7.4 + i*4.9;
      box(sc, m(0x2a1c12), bx0, 1.6, -7.3, 3.9, 3.0, 0.5);
      pl(sc, new THREE.MeshLambertMaterial({map:bk, emissive:0xffffff, emissiveMap:bk, emissiveIntensity:0.55}), bx0, 1.6, -7.04, 3.7, 2.8, 0);
    }
    box(sc, m(0x2a1c12), -10.7, 1.6, -1.0, 0.5, 3.0, 5.0);
    pl(sc, new THREE.MeshLambertMaterial({map:bk, emissive:0xffffff, emissiveMap:bk, emissiveIntensity:0.55}), -10.44, 1.6, -1.0, 4.7, 2.8, Math.PI/2);
    // 독서 테이블 & 의자
    table(sc, 1.2, -1.2, 0, 3.6, 1.8, 0.86, 0x5a3e2a, 0x2c1e14);
    chair(sc, -0.6, 0.6, Math.PI, 0x3a5a7a); chair(sc, 1.2, 0.6, Math.PI, 0x3a5a7a); chair(sc, 3.0, 0.6, Math.PI, 0x3a5a7a);
    for(let i=0;i<4;i++) box(sc, m([0xe63946,0x457b9d,0xffb703,0x90be6d][i]), -0.4 + i*0.5, 0.95, -1.2, 0.34, 0.08 + (i%2)*0.06, 0.46, i*0.2);
    sofa(sc, 6.2, 2.4, -Math.PI/2, 2.2, 0x7a3a3a);
    pendant(sc, -2.5, 2.9, -1.2, '#ffcf8a'); pendant(sc, 1.2, 2.9, -1.2, '#ffcf8a'); pendant(sc, 4.8, 2.9, -1.2, '#ffcf8a');
    plant(sc, 9.4, -6.4, 1.1);
    neon(sc, 'BOOK CAFE', '#ffcf8a', 9.9, 2.9, 4.0, 2.4, 1.3, -Math.PI/2);
    meta.dock = {kind:'books'};
  }
  else if(kind === 'toys'){
    // 곰돌이
    const br = m(0x7a5230), brL = m(0xc49a6a);
    sph(sc, br, 0, 1.05, -2.4, 1.05, 1.05);
    sph(sc, brL, 0, 1.0, -1.75, 0.62, 0.62);
    sph(sc, br, 0, 2.35, -2.4, 0.72, 0.7);
    sph(sc, brL, 0, 2.22, -1.78, 0.3, 0.26);
    sph(sc, br, -0.55, 2.86, -2.4, 0.24); sph(sc, br, 0.55, 2.86, -2.4, 0.24);
    sph(sc, m(0x15120f), -0.24, 2.46, -1.76, 0.07); sph(sc, m(0x15120f), 0.24, 2.46, -1.76, 0.07);
    sph(sc, br, -1.05, 1.2, -2.4, 0.38); sph(sc, br, 1.05, 1.2, -2.4, 0.38);
    sph(sc, br, -0.5, 0.25, -1.95, 0.42, 0.36); sph(sc, br, 0.5, 0.25, -1.95, 0.42, 0.36);
    // 컬러 블록
    const cc = [0xff4d6d, 0xffd166, 0x5ce1e6, 0xb197fc, 0x5ee6a8, 0xff9f1c];
    for(let i=0;i<11;i++) box(sc, m(cc[i%6], cc[i%6], 0.2), 4.6 + (i%4)*0.8, 0.42 + Math.floor(i/4)*0.8, -4.8 + Math.floor((i%4)/2)*0.2, 0.75, 0.75, 0.75, i*0.4);
    // 장난감 선반
    for(let i=0;i<3;i++){
      box(sc, m(0x3a2c4a), -7.4 + i*2.2, 1.5, -7.3, 2.0, 3.0, 0.5);
      for(let r=0;r<4;r++) for(let k=0;k<3;k++){
        const c = cc[(i*5+r*3+k)%6];
        if((i+r+k)%2) sph(sc, m(c, c, 0.15), -8.05 + i*2.2 + k*0.65, 0.45 + r*0.7, -6.95, 0.22);
        else box(sc, m(c, c, 0.15), -8.05 + i*2.2 + k*0.65, 0.45 + r*0.7, -6.95, 0.4, 0.36, 0.36, 0.3);
      }
    }
    // 풍선
    for(let i=0;i<8;i++){
      const c = cc[i%6];
      sph(sc, mb(c), -8.5 + i*2.4, 3.5 + (i%3)*0.18, 2.0 + (i%2)*2.0, 0.3, 0.36);
      cyl(sc, m(0xcfd6e4), -8.5 + i*2.4, 2.1, 2.0 + (i%2)*2.0, 0.008, 2.6);
    }
    table(sc, 6.2, 1.4, 0, 3.0, 1.8, 0.8, 0x4a3a5e, 0x241c30);
    for(let i=0;i<5;i++) box(sc, m(cc[i%6]), 5.2 + i*0.5, 0.92, 1.4, 0.34, 0.22, 0.34, i*0.5);
    meta.dock = {kind:'toys'};
  }
  else if(kind === 'cafe'){
    // 카운터
    curryTable(sc, 0, -5.6, 8.0, 1.5, 1.05, 0x7a5238, 0x3a2a1e);
    box(sc, m(0x9aa0aa), -1.6, 1.42, -5.8, 1.0, 0.7, 0.6);
    box(sc, m(0x6a4a30), 1.0, 1.34, -5.8, 2.2, 0.5, 0.62);
    for(let i=0;i<4;i++) box(sc, m([0xffd6e0,0xfff0c8,0x8a5230,0xffb0c4][i]), 0.25 + i*0.42, 1.68, -5.8, 0.32, 0.18, 0.36);
    glow(sc, '#ffb86b', 0, 1.9, -5.4, 3.6, 0.45);
    // 메뉴보드
    boardPlane(sc, 'AMERICANO 6,000 · LATTE 6,500 · CAKE 9,500', {color:'#ffe2b0', bg:'#1c1410', w:1024, h:120, size:40}, 4.2, 3.5, -9.4, 9.5, 0.85, 0);
    // 테이블
    const tpos = [[-5.4, -1.2], [5.4, -1.2], [-5.4, 2.6], [5.4, 2.6]];
    for(const t of tpos){
      roundTable(sc, t[0], t[1], 0.85, 0.78, 0x6e4a2e);
      cyl(sc, m(0xffe2b0), t[0], 0.86, t[1], 0.11, 0.14);
      glow(sc, '#ffb86b', t[0], 0.94, t[1], 1.1, 0.5);
      stool(sc, t[0]-1.1, t[1], 0x5a3e2a); stool(sc, t[0]+1.1, t[1], 0x5a3e2a);
    }
    pendant(sc, -4, 3.2, 0.8, '#ffb86b'); pendant(sc, 0, 3.3, 0.8, '#ffb86b'); pendant(sc, 4, 3.2, 0.8, '#ffb86b');
    plant(sc, -9.7, 5.6, 1.15); plant(sc, 9.7, 5.6, 1.15);
    meta.dock = {kind:'cafe'};
  }
  else if(kind === 'cinema'){
    // 스크린
    const cv = T.cnv(640, 360);
    I.film.cv = cv.c; I.film.cx = cv.x;
    T.drawFilm(cv.x, 640, 360, 0, D.cinema.dur);
    const tex = T.tex(cv.c); I.film.tex = tex;
    const scrMat = new THREE.MeshBasicMaterial({map:tex, toneMapped:false, fog:false});
    I.film.mat = scrMat;
    const scr = new THREE.Mesh(G.plane, scrMat); scr.position.set(0, 3.3, -d/2 + 0.32); scr.scale.set(7.3, 4.1, 1); sc.add(scr);
    box(sc, m(0x08090f), 0, 3.3, -d/2 + 0.18, 7.9, 4.6, 0.2);
    box(sc, mb(0x2a0d18), 0, 1.0, -d/2 + 0.35, 8.2, 0.5, 0.8);
    // 좌석 (가운데 통로 비움)
    const seatM = m(0x6e1a2a), seatB = m(0x3a0d16);
    for(let r=0;r<5;r++){
      for(const side of [-1, 1]){
        for(let k=0;k<3;k++){
          const x = side * (1.5 + k*1.08);
          const z = -4.2 + r*1.85;
          box(sc, seatM, x, 0.52, z, 0.86, 0.22, 0.8);
          box(sc, seatB, x, 0.86, z-0.34, 0.86, 0.7, 0.16);
          box(sc, seatM, x, 0.72, z+0.3, 0.86, 0.5, 0.14);
        }
      }
    }
    // 벽 조명
    for(let i=0;i<5;i++){
      glow(sc, '#ff6b8a', -w/2+0.2, 2.4, -5 + i*2.8, 0.9, 0.55);
      glow(sc, '#ff6b8a', w/2-0.2, 2.4, -5 + i*2.8, 0.9, 0.55);
    }
    neon(sc, 'CINEMA 10F', '#ff4d6d', w/2 - 0.1 + 0.01, 4.6, 3.0, 2.4, 1.2, -Math.PI/2);
    boardPlane(sc, '🎬 크리스마스의 서울 · 상영 중', {color:'#ffd166', bg:'#120a12', w:768, h:96, size:40}, -w/2 + 0.12, 4.4, 1.0, 5.6, 0.62, Math.PI/2);
    meta.dock = {kind:'cinema'};
    // 상영 상태
    I.film.on = false; I.film.t = 0; I.film.dur = D.cinema.dur; I.film.last = -1;
    const scrBasePos = {x:0, y:3.3, z:-d/2 + 0.25};
    meta.film = {setDim:(dim)=>{
      R.amb.intensity = dim ? 0.035 : 0.26;
      R.hemi.intensity = dim ? 0.04 : 0.26;
      R.p1.intensity = dim ? 0.06 : 0.6;
      R.p2.intensity = dim ? 0.05 : 0.42;
      scrMat.color.set(dim ? 0xffffff : 0x8a8a96);
    }};
    meta.update = (dt, t, now)=>{
      if(!I.film.on) return;
      const fr = Math.floor(I.film.t * 10);
      if(fr !== I.film.last){
        I.film.last = fr;
        T.drawFilm(I.film.cx, 640, 360, I.film.t, I.film.dur);
        I.film.tex.needsUpdate = true;
      }
    };
  }
  else if(kind === 'dining'){
    // 테이블 세팅
    const tp = [[-5.2, -0.6], [0, -1.4], [5.2, -0.6], [-5.2, 2.8], [5.2, 2.8]];
    for(const t of tp){
      roundTable(sc, t[0], t[1], 0.9, 0.78, 0x2a1c1c);
      cyl(sc, m(0xf2ece0), t[0], 0.84, t[1], 0.68, 0.03);
      cyl(sc, m(0xffe2b0), t[0], 0.95, t[1], 0.07, 0.16);
      glow(sc, '#ffb454', t[0], 1.02, t[1], 1.2, 0.55);
      chair(sc, t[0]-1.25, t[1], Math.PI/2, 0x3a2020); chair(sc, t[0]+1.25, t[1], -Math.PI/2, 0x3a2020);
    }
    // 바 & 와인 선반
    curryTable(sc, 0, -6.4, 9.0, 1.3, 1.05, 0x3a2626, 0x1e1414);
    for(let r=0;r<3;r++) for(let i=0;i<11;i++){
      const c = [0x7a1f2b, 0x2a5a3a, 0xd4af37, 0x4a2a6a][(i+r)%4];
      cyl(sc, m(c, c, 0.25), -3.6 + i*0.72, 2.3 + r*0.5, -8.6, 0.08, 0.44);
    }
    box(sc, m(0x2a1a1a), 0, 2.9, -8.72, 9.2, 0.08, 0.2);
    boardPlane(sc, 'STEAK 45,000 · PASTA 32,000 · SALAD 24,000', {color:'#ffe2b0', bg:'#1c1010', w:1024, h:110, size:38}, 0, 3.7, -9.42, 9.6, 0.8, 0);
    pendant(sc, -4.2, 3.0, 0.6, '#ffb454'); pendant(sc, 4.2, 3.0, 0.6, '#ffb454'); pendant(sc, 0, 3.1, 0.6, '#ffb454');
    plant(sc, -9.7, 5.8, 1.2); plant(sc, 9.7, 5.8, 1.2);
    meta.dock = {kind:'dining'};
  }
  else if(kind === 'sports'){
    // 퍼팅 그린
    pl(sc, m(0x1f6b42, 0x0a2a18, 0.6), 0, 0.025, -2.6, 12, 4.4, 0, -Math.PI/2);
    cyl(sc, m(0x0a0c10), 3.6, 0.03, -2.6, 0.14, 0.02);
    cyl(sc, m(0xf2f2f2), 0.5, 0.03, -2.2, 0.04, 0.02);
    // 골프백
    for(const gx of [-7.8, -7.0]){
      cyl(sc, m(0x1a1d26), gx, 0.55, -7.4, 0.16, 1.1);
      for(let i=0;i<4;i++) cyl(sc, m(0xcfd6e4), gx + (i-1.5)*0.04, 1.32, -7.4 + (i%2)*0.04, 0.02, 0.55);
    }
    // 신발 벽
    for(let r=0;r<4;r++) for(let i=0;i<7;i++){
      const c = [0xff4d6d, 0xffffff, 0x3a7a9a, 0xffd166, 0x2a2a33, 0x5ee6a8, 0xff9f1c][(i+r)%7];
      box(sc, m(c), 3.4 + i*0.62, 1.1 + r*0.62, -8.6, 0.46, 0.22, 0.34);
    }
    box(sc, m(0x1a2a22), 3.3, 2.4, -8.78, 4.9, 3.0, 0.2);
    mannequin(sc, -5.6, 2.0, 0.5, '#2a7a9a', '#1a1d26', null);
    mannequin(sc, 5.8, 2.2, -0.5, '#5ee6a8', '#2a2a33', null);
    table(sc, 0.6, 2.6, 0, 3.6, 1.6, 0.85, 0x243a30, 0x121e18);
    for(let i=0;i<4;i++) box(sc, m([0xffffff,0xffd166,0xff4d6d,0x5ee6a8][i]), -0.7 + i*0.85, 0.95, 2.6, 0.5, 0.16, 0.36);
    neon(sc, 'GOLF & SPORTS', '#7dffb0', 8.0, 3.1, -8.7, 4.2, 1.2, 0);
    meta.dock = {kind:'sports'};
  }
  else if(kind === 'observatory'){
    // 통유리 야경
    const sky = T.skyline({mode:'city', tower:true, seed:31});
    pl(sc, new THREE.MeshBasicMaterial({map:sky, toneMapped:false, fog:false}), 0, 2.15, -d/2 + 0.06, w-1.0, h-0.5);
    const sky2 = T.skyline({mode:'city', tower:true, seed:47, towerX:800});
    pl(sc, new THREE.MeshBasicMaterial({map:sky2, toneMapped:false, fog:false}), -w/2 + 0.06, 2.15, 0, d-1.0, h-0.5, Math.PI/2);
    pl(sc, new THREE.MeshBasicMaterial({map:sky2, toneMapped:false, fog:false}), w/2 - 0.06, 2.15, 0, d-1.0, h-0.5, -Math.PI/2);
    // 창틀
    const fm = m(0x0c0e16);
    for(let i=-5;i<=5;i++) box(sc, fm, i*2.0, 2.15, -d/2 + 0.14, 0.1, h-0.4, 0.14);
    box(sc, fm, 0, 2.7, -d/2 + 0.14, w-0.8, 0.1, 0.14);
    box(sc, fm, 0, 1.2, -d/2 + 0.14, w-0.8, 0.1, 0.14);
    for(const sx of [-1,1]){
      for(let i=-4;i<=4;i++) box(sc, fm, sx*(w/2-0.14), 2.15, i*2.0, 0.14, h-0.4, 0.1);
      box(sc, fm, sx*(w/2-0.14), 2.7, 0, 0.14, 0.1, d-0.8);
    }
    // 망원경 2대
    for(const tx0 of [-4.5, 4.5]){
      cyl(sc, m(0x2a2e3a), tx0, 0.7, -5.2, 0.04, 1.4);
      cyl(sc, m(0x2a2e3a), tx0-0.3, 0.6, -5.2, 0.03, 1.3, 0, 0.4);
      cyl(sc, m(0x2a2e3a), tx0+0.3, 0.6, -5.2, 0.03, 1.3, 0, -0.4);
      cyl(sc, m(0xdfe3ea), tx0, 1.65, -5.1, 0.13, 1.5, 1.05);
      cyl(sc, m(0x1a1d26), tx0, 2.28, -4.52, 0.16, 0.22, 1.05);
    }
    // 벤치 & 안내판
    sofa(sc, 0, -3.6, 0, 3.4, 0x2a3550);
    neon(sc, 'SEOUL 360°', '#8fd3ff', 0, 3.8, -d/2 + 0.35, 7.2, 1.35, 0, {sub:'13F OBSERVATORY · 명동 야경'});
    meta.dock = {kind:'observatory'};
  }

  return meta;
}

/* ============================================================
   명동칼국수 식당
   ============================================================ */
function buildRestaurant(){
  const sc = new THREE.Scene();
  const w=14, d=11, h=3.5;
  const R = makeRoom(sc, {w:w, d:d, h:h, floor:0x4f3320, wall:0xbfa982, accent:'#ffb454', bright:0.74, light:0xffd29a, gloss:0.65, metal:0.05, ceil:0x2a1e16, ceilLight:true});
  const meta = {key:'restaurant', type:'restaurant', kind:'restaurant', scene:sc, w:w, d:d, h:h,
    bounds:{x1:-w/2+0.7, x2:w/2-0.7, z1:-d/2+0.9, z2:d/2-0.6},
    spawn:{x:0, z:3.9, yaw:Math.PI}, spots:[{x:0, z:-2.9, r:2.0, label:'🍜 메뉴 보기', action:'dock'}],
    dock:{kind:'restaurant'}, shop:{label:'🍜 메뉴 보기', action:'dock'}, exit:{x:-24, z:-10.6, yaw:0},
    title:'🍜 명동칼국수', update:null};

  // 카운터 & 오픈키친
  curryTable(sc, 0, -4.3, 9.6, 1.2, 1.02, 0x7a4a28, 0x5a3420);
  box(sc, m(0x9aa0aa), 0, 1.24, -4.95, 10.2, 0.06, 0.7);
  // 냄비 + 김
  const steels = m(0xb8bec8);
  cyl(sc, steels, -1.7, 1.54, -4.95, 0.42, 0.55); cyl(sc, m(0x2a1c10), -1.7, 1.83, -4.95, 0.38, 0.02);
  cyl(sc, steels, 1.7, 1.54, -4.95, 0.42, 0.55); cyl(sc, m(0x2a1c10), 1.7, 1.83, -4.95, 0.38, 0.02);
  const steams = [];
  for(const px of [-1.7, 1.7]) for(let i=0;i<5;i++){
    const s = SR.glowSprite(T.glow('#ffffff'), 0xffffff, 1, 0.22); s.position.set(px + U.rand(-0.2,0.2), 1.95, -4.95 + U.rand(-0.1,0.1)); sc.add(s);
    steams.push({s:s, base:px, off:U.rand(0,1), sp:U.rand(0.35,0.6)});
  }
  // 그릇 선반
  for(let i=0;i<9;i++) cyl(sc, m(0xf2ece0), -3.8 + i*0.95, 2.5, -5.32, 0.17, 0.12);
  box(sc, m(0x4a2f1a), 0, 2.28, -5.33, 9.6, 0.08, 0.26);
  // 메뉴판
  boardPlane(sc, '칼국수 10,000 · 만두 8,000 · 특식 16,000', {color:'#ffe2b0', bg:'#23140c', w:1024, h:120, size:40}, 0, 3.0, -d/2 + 0.08, 9.0, 0.78, 0);
  neon(sc, '명동칼국수', '#ffb454', -4.6, 2.65, -d/2 + 0.07, 4.4, 0.95, 0, {sub:'SINCE 1966', tw:512, th:128, size:84});
  // 테이블 4개
  const tpos = [[-2.55, 1.0], [2.55, 1.0], [-2.55, -2.0], [2.55, -2.0]];
  for(const t of tpos){
    roundTable(sc, t[0], t[1], 0.82, 0.76, 0x6e4a2e);
    cyl(sc, m(0xf2ece0), t[0]-0.3, 0.86, t[1], 0.19, 0.07);
    cyl(sc, m(0x2a1c10), t[0]-0.3, 0.9, t[1], 0.15, 0.02);
    cyl(sc, m(0xf2ece0), t[0]+0.32, 0.86, t[1]+0.1, 0.15, 0.06);
    stool(sc, t[0]-1.05, t[1], 0x6b3a24); stool(sc, t[0]+1.05, t[1], 0x6b3a24);
  }
  pendant(sc, -2.2, 2.65, 0.9, '#ffc070'); pendant(sc, 2.2, 2.65, 0.9, '#ffc070'); pendant(sc, 0, 2.78, 0.9, '#ffc070');
  // 창문(바깥 거리 느낌)
  const door = pl(sc, new THREE.MeshBasicMaterial({color:0x1a2a44, toneMapped:false, fog:false}), 0, 1.5, d/2 - 0.05, 3.0, 2.6, Math.PI);
  box(sc, m(0x3a2414), 0, 2.92, d/2 - 0.1, 3.4, 0.12, 0.12);
  box(sc, m(0x3a2414), 0, 0.2, d/2 - 0.1, 3.4, 0.12, 0.12);
  // 화분 & 포스터
  plant(sc, -6.2, -4.6, 0.9); plant(sc, 6.2, -4.6, 0.9);
  const p1 = texPlane(sc, T.poster('오늘의\n특식', '칼국수+만두\n16,000', '#3a1a10', '#ffcf8a'), 6.94, 1.9, -1.6, 1.5, 2.1, -Math.PI/2);
  const p2 = texPlane(sc, T.poster('MERRY\nX-MAS', '메리 크리스마스', '#1a2a20', '#ff6b9d'), -6.94, 1.9, -1.6, 1.5, 2.1, Math.PI/2);

  meta.update = (dt, t)=>{
    for(const s of steams){
      const k = (t*s.sp + s.off) % 1;
      s.s.position.y = 1.95 + k*1.3;
      s.s.position.x = s.base + Math.sin(t*1.2 + s.off*6)*0.18;
      s.s.scale.setScalar(0.35 + k*0.9);
      s.s.material.opacity = 0.26 * (1-k);
    }
  };
  return meta;
}

/* ============================================================
   한빛부동산 사무실
   ============================================================ */
function buildRealty(){
  const sc = new THREE.Scene();
  const w=12, d=10, h=3.2;
  makeRoom(sc, {w:w, d:d, h:h, floor:0x5a4632, wall:0xd6ceb8, accent:'#5ce1e6', bright:0.76, light:0xffe6c4, gloss:0.55, ceilLight:true});
  const meta = {key:'realty', type:'realty', kind:'realty', scene:sc, w:w, d:d, h:h,
    bounds:{x1:-w/2+0.7, x2:w/2-0.7, z1:-d/2+0.8, z2:d/2-0.6},
    spawn:{x:-0.5, z:3.4, yaw:Math.PI}, spots:[{x:2, z:-0.6, r:2.1, label:'🏠 매물 목록', action:'homes'}],
    dock:null, shop:{label:'🏠 매물 목록', action:'homes'}, exit:{x:15, z:3.4, yaw:0}, autoSheet:'homes',
    title:'🏢 한빛부동산', update:null};
  // 뒷벽 매물 지도
  texPlane(sc, T.cityMap(), -2.4, 1.95, -d/2 + 0.08, 5.2, 3.0, 0);
  box(sc, m(0x3a2c1c), -2.4, 1.95, -d/2 + 0.05, 5.5, 3.2, 0.08);
  // 간판
  neon(sc, '한빛부동산', '#5ce1e6', 3.4, 2.75, -d/2 + 0.1, 4.6, 1.0, 0, {sub:'매매 · 전세 · 월세', tw:640, th:140, size:84});
  // 책상 & 모니터
  curryTable(sc, 2.6, -1.4, 3.2, 1.4, 0.78, 0x6e5238, 0x3a2c1e);
  box(sc, m(0x1a1d26), 2.4, 0.99, -1.7, 1.05, 0.62, 0.06);
  pl(sc, mb(0x6fd4ff), 2.4, 0.99, -1.66, 0.94, 0.52, 0);
  box(sc, m(0x1a1d26), 2.4, 0.82, -1.7, 0.3, 0.3, 0.08);
  box(sc, m(0xd8d2c0), 3.5, 0.86, -1.2, 0.4, 0.06, 0.3, 0.4);
  chair(sc, 2.6, 0.2, 0, 0x2a3440);
  // 소파 & 탁자
  sofa(sc, -4.0, 1.6, Math.PI, 2.6, 0x2a4a5a);
  roundTable(sc, -4.0, 2.3, 0.55, 0.5, 0x6e5238);
  box(sc, m(0xcfd6e4), -4.0, 0.56, 2.3, 0.3, 0.04, 0.4);
  // 서류 캐비닛
  for(let i=0;i<2;i++){
    box(sc, m(0x4a5a6a), 5.0, 0.95, -4.3 + i*1.1, 0.9, 1.9, 0.9);
    for(let k=0;k<4;k++) box(sc, m(0x1a2028), 4.54, 0.4 + k*0.42, -4.3 + i*1.1, 0.02, 0.05, 0.6);
  }
  plant(sc, -5.4, -4.0, 1.15); plant(sc, 5.3, 4.0, 1.1);
  pendant(sc, 0, 2.7, 0.5, '#ffe2c0'); pendant(sc, -3.4, 2.7, -1.5, '#ffe2c0');
  return meta;
}

/* ============================================================
   집 5종 (고시원 → 원룸 → 오피스텔 → 반포자이 → 트리마제)
   ============================================================ */
function buildHome(homeId){
  const cfg = D.homes.find(h=>h.id===homeId);
  const sc = new THREE.Scene();
  const w = cfg.w, d = cfg.d, h = cfg.h;
  const brightHomes = homeId==='oneroom' || homeId==='banpo';
  const R = makeRoom(sc, {w:w, d:d, h:h, floor:cfg.floor, wall:cfg.wall, accent:cfg.accent, bright:cfg.bright, light:cfg.light, gloss:homeId==='banpo'||homeId==='trimage'?0.24:0.5, metal:homeId==='banpo'||homeId==='trimage'?0.4:0.1, ceil: brightHomes?0x9a9080:0x0d0e16, ceilLight:homeId!=='trimage'});
  const meta = {key:'home:'+homeId, type:'home', kind:'home', homeId:homeId, scene:sc, w:w, d:d, h:h,
    bounds:{x1:-w/2+0.6, x2:w/2-0.6, z1:-d/2+0.6, z2:d/2-0.6},
    spawn:{x:0, z:d/2 - Math.min(2.6, d*0.42), yaw:Math.PI}, spots:[], dock:null, shop:null, exit:{x:15, z:3.4, yaw:0},
    title:'🏠 ' + cfg.name + ' · ' + cfg.spec, update:null};
  const skyCity = T.skyline({mode:'city', tower:true, seed:12});
  const skyHan = T.skyline({mode:'han', tower:false, seed:24});
  const skyCity2 = T.skyline({mode:'city', tower:true, seed:38, towerX:760});

  if(homeId === 'goshiwon'){
    // 작은 창
    windowSky(sc, skyCity, 0, 1.85, -d/2 + 0.06, 1.5, 1.0, 0, 0x2a221a);
    // 벙커침대/침대
    bed(sc, -1.35, -0.5, 0, 0.95, 2.0, 0x9a5a2a, 0x2a1e14);
    // 책상
    table(sc, 1.3, -1.85, 0, 1.1, 0.55, 0.72, 0x5a4028, 0x2a1c12);
    box(sc, m(0x1a1d26), 1.3, 0.98, -2.02, 0.55, 0.36, 0.04);
    pl(sc, mb(0x6fd4ff), 1.3, 0.98, -1.99, 0.48, 0.3, 0);
    cyl(sc, m(0x2a2e3a), 0.98, 0.88, -1.9, 0.03, 0.32);
    sph(sc, mb(0xffe2a8), 0.98, 1.06, -1.9, 0.09);
    glow(sc, '#ffcf8a', 0.98, 1.06, -1.9, 1.4, 0.6);
    box(sc, m(0xe8e2d2), 1.5, 0.78, -1.8, 0.3, 0.06, 0.4, 0.15);
    // 미니 냉장고
    box(sc, m(0xcfd4de), 1.75, 0.42, 1.3, 0.55, 0.84, 0.55);
    box(sc, m(0x8a92a2), 1.47, 0.5, 1.3, 0.03, 0.4, 0.04);
    // 포스터 & 옷걸이
    texPlane(sc, T.poster('SEOUL\nNIGHT', '명동 크리스마스', '#1a1440', '#ff6b9d'), -2.14, 1.7, 0.6, 0.75, 1.05, Math.PI/2);
    texPlane(sc, T.poster('배달\n라이더', '오늘도 달린다', '#3a1a10', '#ffd166'), 2.14, 1.7, 0.4, 0.75, 1.05, -Math.PI/2);
    box(sc, m(0x3a2a1c), -2.1, 1.55, -1.4, 0.06, 0.06, 0.9);
    for(let i=0;i<3;i++) box(sc, m([0x3a4a6a, 0x7a2a2a, 0x2a3a2a][i]), -1.95, 1.1, -1.7 + i*0.3, 0.4, 0.75, 0.14, 0.1);
    // 러그
    pl(sc, m(0x5a3a4a), 0.4, 0.02, 0.8, 1.8, 1.3, 0, -Math.PI/2);
    pendant(sc, 0.4, 2.0, 0.8, '#ffcf8a');
    mirrorPanel(sc, 2.15, 1.52, -0.55, 0.5, 0.82, -Math.PI/2, 0x8a7a6a);
    meta.spots.push({x:1.5, z:-0.55, r:1.15, label:'🪞 거울 보기', action:'mirror'});
    meta.spots.push({x:-1.0, z:0.6, r:1.7, label:'🛏 휴식하기', action:'rest'});
  }
  else if(homeId === 'oneroom'){
    // 큰 창 (도시)
    windowSky(sc, skyCity, 1.1, 1.75, -d/2 + 0.06, 3.2, 1.7, 0, 0xf2efe8);
    // 침대
    bed(sc, -2.2, -1.1, 0, 1.35, 2.0, 0x4a6a8a, 0x3a2a20);
    // 간이 주방
    curryTable(sc, 2.55, -2.65, 2.4, 0.62, 0.9, 0xd8d4cc, 0xe8e4dc);
    cyl(sc, m(0x8a92a2), 2.55, 0.93, -2.65, 0.2, 0.03);
    box(sc, m(0xcfd4de), 2.55, 1.25, -2.92, 0.7, 0.45, 0.3);
    box(sc, m(0xcfd4de), 2.55, 0.45, -2.0, 0.6, 0.9, 0.6);
    box(sc, m(0x8a92a2), 2.55, 0.6, -1.69, 0.5, 0.03, 0.03);
    // 책상 & TV
    table(sc, 2.4, 0.9, 0, 1.7, 0.65, 0.74, 0x6e5238, 0x3a2c1e);
    box(sc, m(0x1a1d26), 2.4, 1.0, 0.72, 0.6, 0.38, 0.04);
    pl(sc, mb(0xff9fc4), 2.4, 1.0, 0.75, 0.52, 0.3, 0);
    chair(sc, 2.4, 1.7, Math.PI, 0x3a4a5a);
    box(sc, m(0x2a2620), -2.3, 0.35, 1.6, 1.5, 0.7, 0.45);
    tv(sc, -2.3, 1.2, 1.6, Math.PI*0.5, 1.3, 0.75, 0x2a4a8a);
    // 러그, 화분
    rug(sc, 0.3, 0.6, 2.4, 1.7, '#5a4a3a', '#7a664a', '#e8dcc4');
    plant(sc, 2.9, 2.0, 0.85, 0x8a7a68);
    pendant(sc, 0, 2.45, 1.2, '#ffe2b8');
    texPlane(sc, T.poster('HOME\nSWEET', '나만의 원룸', '#2a3a2a', '#ffd166'), -3.36, 1.65, -1.2, 0.8, 1.1, Math.PI/2);
    coveLights(sc, w, d, h, '#ffe2b8');
    mirrorPanel(sc, 3.36, 1.48, 0.15, 0.85, 1.9, -Math.PI/2, 0xd8c8b0);
    floorLamp(sc, -3.0, -2.2, '#ffe2b8');
    meta.spots.push({x:2.55, z:0.15, r:1.3, label:'🪞 거울 보기', action:'mirror'});
    meta.spots.push({x:-1.9, z:0.3, r:1.9, label:'🛏 휴식하기', action:'rest'});
  }
  else if(homeId === 'officetel'){
    windowSky(sc, skyCity, 1.4, 1.85, -d/2 + 0.06, 4.4, 2.3, 0, 0x14161e);
    // 침대
    bed(sc, -3.1, -1.0, 0, 1.55, 2.05, 0x3a4a6a, 0x1a1c24);
    // 소파 + 커피 테이블
    sofa(sc, -2.6, 2.0, Math.PI, 2.4, 0x3a4a5e);
    roundTable(sc, -2.6, 1.2, 0.5, 0.42, 0x2a2e38);
    // TV 벽
    tv(sc, 0, 1.55, -d/2 + 0.12, 0, 2.3, 1.3, 0x35508a);
    box(sc, m(0x1c1f28), 0, 0.35, -d/2 + 0.35, 2.6, 0.5, 0.5);
    // 주방 아일랜드
    curryTable(sc, 3.3, -2.2, 1.8, 0.9, 0.92, 0xe8ebf2, 0x30343e);
    cyl(sc, m(0x8a92a2), 3.3, 0.94, -2.2, 0.22, 0.02);
    box(sc, m(0x30343e), 3.3, 0.87, -2.2, 1.9, 0.05, 1.0);
    // 책상
    table(sc, 3.4, 1.9, 0, 1.8, 0.65, 0.74, 0x2e323c, 0x1a1c24);
    box(sc, m(0x1a1d26), 3.4, 1.0, 1.72, 0.62, 0.38, 0.04); pl(sc, mb(0x5ce1e6), 3.4, 1.0, 1.75, 0.54, 0.3, 0);
    chair(sc, 3.4, 2.65, Math.PI, 0x2a3440);
    // LED 스트립 + 코브 간접조명
    box(sc, mb(0x5ce1e6), 0, h-0.08, -d/2 + 0.1, w-1.4, 0.04, 0.05);
    coveLights(sc, w, d, h, '#bfe9ff');
    rug(sc, -2.4, 1.3, 3.4, 2.4, '#222a3a', '#3a4a66', '#8fa8c8');
    plant(sc, -4.2, 2.7, 0.9, 0x2a2e38);
    pendant(sc, 1.4, 2.55, -1.2, '#dfe8ff'); pendant(sc, 1.4, 2.55, 1.6, '#dfe8ff');
    texPlane(sc, T.poster('NIGHT\nVIEW', '도심 야경 뷰', '#101a2c', '#5ce1e6'), 4.64, 1.7, -0.4, 0.85, 1.15, -Math.PI/2);
    mirrorPanel(sc, 4.66, 1.5, 1.5, 1.0, 2.1, -Math.PI/2, 0x9aa4b8);
    floorLamp(sc, -4.0, -2.2, '#dfe8ff');
    meta.spots.push({x:3.35, z:1.5, r:1.35, label:'🪞 거울 보기', action:'mirror'});
    meta.spots.push({x:-2.8, z:0.6, r:1.9, label:'🛏 휴식하기', action:'rest'});
  }
  else if(homeId === 'banpo'){
    // 한강 뷰 대형 창
    windowSky(sc, skyHan, 0, 1.85, -d/2 + 0.06, 7.6, 2.7, 0, 0x2a2620);
    // L 소파
    sofa(sc, -2.8, -1.4, 0, 3.4, 0xcfc6b4);
    sofa(sc, -4.5, 0.3, Math.PI/2, 2.4, 0xcfc6b4);
    roundTable(sc, -2.6, 0.2, 0.75, 0.4, 0x6a5a48);
    cyl(sc, m(0xd4af37), -2.6, 0.52, 0.2, 0.1, 0.2);
    // 다이닝
    table(sc, 3.6, 0.6, 90, 2.2, 1.1, 0.78, 0x4a3a2c, 0x2a2018);
    chair(sc, 3.6, -0.5, 0, 0x4a3a2c); chair(sc, 3.6, 1.7, Math.PI, 0x4a3a2c);
    chair(sc, 2.3, 0.6, Math.PI/2, 0x4a3a2c); chair(sc, 4.9, 0.6, -Math.PI/2, 0x4a3a2c);
    // 샹들리에
    cyl(sc, m(0x2a2418), 0, h-0.5, 0.5, 0.02, 0.9);
    const ch = new THREE.Mesh(G.torus, mb(0xffd166)); ch.position.set(0, h-1.0, 0.5); ch.rotation.x = Math.PI/2; ch.scale.set(1.1, 1.1, 0.4); sc.add(ch);
    glow(sc, '#ffe2a8', 0, h-1.0, 0.5, 3.2, 0.32);
    // TV 벽 / 책장
    tv(sc, 5.4, 1.6, 2.6, -Math.PI/2, 2.2, 1.25, 0x3a5a8a);
    box(sc, m(0x3a2e22), 5.6, 0.3, 2.6, 0.5, 0.6, 2.4);
    box(sc, m(0x3a2e22), -5.4, 1.5, 2.6, 0.5, 2.8, 2.2);
    texPlane(sc, T.books(), -5.12, 1.5, 2.6, 2.0, 2.6, Math.PI/2, undefined, false);
    // 커튼
    box(sc, m(0xb8a888), -3.95, 1.85, -d/2 + 0.22, 0.5, 2.9, 0.2); box(sc, m(0xb8a888), 3.95, 1.85, -d/2 + 0.22, 0.5, 2.9, 0.2);
    plant(sc, 5.2, 3.2, 1.3, 0x4a4038); plant(sc, -5.2, -3.0, 1.1, 0x4a4038);
    pendant(sc, 3.6, 2.5, 0.6, '#ffe2b8');
    // 침실 코너 (부부 침대 · 협탁 조명)
    bed(sc, 1.5, 2.95, Math.PI, 1.7, 2.05, 0x8a6a4a, 0x3a2e22);
    box(sc, m(0x4a3a2c), 2.62, 0.3, 3.62, 0.46, 0.56, 0.44);
    sph(sc, mb(0xffe2a8), 2.62, 0.68, 3.62, 0.1, 0.14); glow(sc, '#ffe2a8', 2.62, 0.7, 3.62, 1.2, 0.5);
    // 거실 러그 · 간접조명 코브 · 전신 거울 · 플로어 램프
    rug(sc, -3.0, 0.4, 4.8, 3.3, '#5a4a3a', '#7a6a52', '#e0d4bc');
    coveLights(sc, w, d, h, '#ffe2b8');
    mirrorPanel(sc, 6.16, 1.58, 3.1, 1.15, 2.3, -Math.PI/2, 0xc9a227);
    floorLamp(sc, 5.5, -3.45, '#ffe2b8');
    // 아트 포스터
    texPlane(sc, T.poster('HANGANG\nVIEW', '반포자이 34평', '#16243a', '#ffd166'), -6.14, 1.96, -1.2, 1.1, 1.6, Math.PI/2);
    meta.spots.push({x:5.1, z:3.1, r:1.55, label:'🪞 거울 보기', action:'mirror'});
    meta.spots.push({x:-3.4, z:-2.7, r:2.0, label:'🛏 휴식하기', action:'rest'});
    meta.spots.push({x:0.6, z:-3.4, r:2.0, label:'🌉 한강 뷰 감상', action:'rest'});
  }
  else { // trimage
    // 파노라마 창 (뒷벽 + 오른쪽 벽)
    windowSky(sc, skyCity2, 0, 2.0, -d/2 + 0.06, 9.2, 2.9, 0, 0x0c0e16);
    windowSky(sc, skyCity, w/2 - 0.06, 2.0, -0.6, 6.4, 2.9, -Math.PI/2, 0x0c0e16);
    // 그랜드 피아노
    const pw = m(0xf2f2f2);
    box(sc, pw, -3.6, 1.15, -0.8, 2.4, 0.32, 1.5, 0.3);
    box(sc, pw, -3.9, 1.42, -0.6, 2.0, 0.06, 1.15, 0.3, -0.5, 0, 0.16);
    box(sc, m(0x0b0c10), -2.5, 1.02, -0.55, 0.3, 0.1, 1.2, 0.3);
    for(const l of [[-4.4,-1.2],[-2.8,-1.5],[-4.2,0.1]]) cyl(sc, pw, l[0], 0.55, l[1], 0.07, 1.1);
    stool(sc, -2.2, 0.4, 0x1a1c24);
    // 소파 세트
    sofa(sc, 2.2, 1.4, Math.PI, 3.6, 0x6a5a4a);
    sofa(sc, 4.8, 2.6, -Math.PI/2, 2.2, 0x6a5a4a);
    roundTable(sc, 2.2, 2.6, 0.85, 0.4, 0x1a1c24);
    // 바 카운터 + 샴페인
    curryTable(sc, -5.4, 3.2, 3.0, 0.9, 1.05, 0x1a1c24, 0x2a2a33);
    for(let i=0;i<5;i++) cyl(sc, m([0xd4af37, 0x7a1f2b, 0x5ce1e6, 0xffd166, 0x5ee6a8][i], [0xd4af37, 0x7a1f2b, 0x5ce1e6, 0xffd166, 0x5ee6a8][i], 0.4), -6.4 + i*0.5, 1.35, 3.2, 0.06, 0.36);
    // 자쿠지
    cyl(sc, m(0xe8ebf2), 4.8, 0.45, -3.0, 1.15, 0.9);
    cyl(sc, mb(0x5ce1e6), 4.8, 0.76, -3.0, 0.95, 0.04);
    glow(sc, '#5ce1e6', 4.8, 0.95, -3.0, 1.8, 0.24);
    // 샹들리에 + LED
    cyl(sc, m(0x2a2418), 0.4, h-0.5, 0.6, 0.02, 0.9);
    const ch = new THREE.Mesh(G.torus, mb(0xffd166)); ch.position.set(0.4, h-1.0, 0.6); ch.rotation.x = Math.PI/2; ch.scale.set(1.5, 1.5, 0.4); sc.add(ch);
    glow(sc, '#ffe2a8', 0.4, h-1.0, 0.6, 3.8, 0.34);
    box(sc, mb(0xffd166), 0, h-0.08, -d/2 + 0.12, 9.2, 0.04, 0.04);
    // 아트
    texPlane(sc, T.poster('SEOUL\nLIGHT', 'Limited Edition', '#141018', '#ffd166'), -w/2 + 0.08, 1.9, -2.4, 1.3, 1.8, Math.PI/2);
    texPlane(sc, T.poster('MERRY\nX-MAS', '트리마제 펜트하우스', '#2a1020', '#ff6b9d'), 1.2, 1.9, -d/2 + 0.1, 1.3, 1.8, 0);
    plant(sc, 6.4, 4.2, 1.3, 0x1a1c24);
    // 침실 · 러그 · 코브 간접조명 · 전신 거울 · 플로어 램프
    bed(sc, -2.0, 3.25, Math.PI, 1.95, 2.15, 0x6a4a3a, 0x1a1c24);
    box(sc, m(0x2a2c36), -0.72, 0.3, 4.15, 0.5, 0.56, 0.44);
    sph(sc, mb(0xffd9a0), -0.72, 0.68, 4.15, 0.1, 0.14); glow(sc, '#ffd9a0', -0.72, 0.7, 4.15, 1.2, 0.5);
    rug(sc, 2.6, 1.9, 5.2, 3.2, '#33261f', '#5a4436', '#e0c070');
    coveLights(sc, w, d, h, '#ffd9a0');
    mirrorPanel(sc, -7.16, 1.62, 0.6, 1.3, 2.4, Math.PI/2, 0xc9a227);
    floorLamp(sc, -6.7, 2.6, '#ffd9a0');
    texPlane(sc, T.poster('PENT\nHOUSE', '성수 트리마제 68평', '#1a1410', '#ffd166'), 6.4, 1.95, -2.4, 1.2, 1.7, -Math.PI/2);
    meta.spots.push({x:-6.1, z:0.6, r:1.6, label:'🪞 거울 보기', action:'mirror'});
    meta.spots.push({x:-3.4, z:-2.8, r:2.0, label:'🛏 휴식하기', action:'rest'});
    meta.spots.push({x:0.6, z:-3.8, r:2.0, label:'👑 스카이라인 감상', action:'rest'});
    // 자쿠지 김
    const steams = [];
    for(let i=0;i<5;i++){
      const s = SR.glowSprite(T.glow('#ffffff'), 0xffffff, 1, 0.2); s.position.set(4.8 + U.rand(-0.5,0.5), 1.0, -3.0 + U.rand(-0.5,0.5)); sc.add(s);
      steams.push({s:s, off:U.rand(0,1), x:s.position.x, z:s.position.z});
    }
    meta.update = (dt, t)=>{
      for(const s of steams){
        const k = (t*0.4 + s.off) % 1;
        s.s.position.y = 1.0 + k*1.5; s.s.scale.setScalar(0.4 + k*1.2); s.s.material.opacity = 0.2*(1-k);
      }
    };
  }
  return meta;
}

/* ============================================================
   열기 / 영화 / 업데이트
   ============================================================ */
I.get = function(key){
  if(I.cache[key]) return I.cache[key];
  let meta;
  if(key.indexOf('dept:') === 0) meta = buildDeptFloor(key.slice(5));
  else if(key === 'restaurant') meta = buildRestaurant();
  else if(key === 'realty') meta = buildRealty();
  else if(key.indexOf('home:') === 0) meta = buildHome(key.slice(5));
  else return null;
  I.cache[key] = meta;
  return meta;
};
I.show = function(key){
  const meta = I.get(key);
  if(!meta) return null;
  // 영화 상태 정리
  if(I.film.on){ I.film.on = false; }
  if(I.active && I.active.film && I.active.film.setDim) I.active.film.setDim(false);
  I.active = meta;
  return meta;
};
I.hide = function(){
  if(I.active && I.active.film && I.active.film.setDim) I.active.film.setDim(false);
  I.film.on = false;
  I.active = null;
};

/* 영화 시작/종료 */
I.startFilm = function(){
  if(!I.active || !I.active.film) return;
  I.film.on = true; I.film.t = 0; I.film.last = -1;
  I.active.film.setDim(true);
};
I.stopFilm = function(){
  I.film.on = false;
  if(I.active && I.active.film && I.active.film.setDim) I.active.film.setDim(false);
};
I.skipFilm = function(){
  if(I.film.on) I.film.t = Math.max(I.film.t, I.film.dur);
};

I.update = function(dt, t){
  const a = I.active; if(!a) return;
  if(a.update) a.update(dt, t, performance.now());
};
I.nearestSpot = function(x, z){
  const a = I.active; if(!a) return null;
  let best = null, bd = 99;
  for(const s of a.spots){
    const dd = U.dist(x, z, s.x, s.z);
    if(dd < s.r && dd < bd){ bd = dd; best = s; }
  }
  return best;
};

})();
