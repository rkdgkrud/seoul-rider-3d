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

/* ===== v48 — 실내 장애물 충돌체 (원형 c · 회전 박스 b) =====
   · 각 실내 3D 메시 좌표에서 그대로 유도한 가벼운 2D 충돌체 목록(meta.cols) — 그리기 비용 0
   · 플레이어 반경 COL_R 0.30m 를 더해 밀어내기(push-out) → 구조물을 따라 자연스럽게 미끄러지는 슬라이딩
   · 스폰 · 문 · 엘리베이터 · 스팟 진입점은 절대 막지 않음 (QA 전 실내 전수 BFS 검증) */
const COL_R = 0.30;
function colC(meta, x, z, r){ (meta.cols || (meta.cols = [])).push({t:'c', x:x, z:z, r:r}); }
function colB(meta, x, z, hx, hz, ry){
  ry = ry || 0;
  (meta.cols || (meta.cols = [])).push({t:'b', x:x, z:z, hx:hx, hz:hz, ry:ry, cs:Math.cos(ry), sn:Math.sin(ry)});
}
function pushCols(cols, x, z, r){
  let hit = 0;
  for(let i=0;i<cols.length;i++){
    const c = cols[i];
    if(c.t === 'c'){
      const dx = x - c.x, dz = z - c.z, rr = c.r + r, d2 = dx*dx + dz*dz;
      if(d2 < rr*rr){
        const d = Math.sqrt(d2);
        if(d > 1e-6){ const k = (rr - d) / d; x += dx * k; z += dz * k; }
        else { z += rr; }
        hit++;
      }
    } else {
      const dx = x - c.x, dz = z - c.z;
      let lx, lz;
      if(c.ry){ lx = dx*c.cs - dz*c.sn; lz = dx*c.sn + dz*c.cs; } else { lx = dx; lz = dz; }
      const qx = lx < -c.hx ? -c.hx : (lx > c.hx ? c.hx : lx);
      const qz = lz < -c.hz ? -c.hz : (lz > c.hz ? c.hz : lz);
      const ex = lx - qx, ez = lz - qz, d2 = ex*ex + ez*ez;
      if(d2 < r*r){
        let nx, nz, push;
        if(d2 > 1e-10){ const d = Math.sqrt(d2); nx = ex / d; nz = ez / d; push = r - d; }
        else {
          const px = c.hx + r - Math.abs(lx), pz = c.hz + r - Math.abs(lz);
          if(px < pz){ nx = lx >= 0 ? 1 : -1; nz = 0; push = px; }
          else { nx = 0; nz = lz >= 0 ? 1 : -1; push = pz; }
        }
        lx += nx * push; lz += nz * push;
        if(c.ry){ x = c.x + lx*c.cs + lz*c.sn; z = c.z - lx*c.sn + lz*c.cs; }
        else { x = c.x + lx; z = c.z + lz; }
        hit++;
      }
    }
  }
  return {x:x, z:z, hit:hit};
}
I.COL_R = COL_R;
/* ===== v79 — 집 가구 배치(🛋️) 충돌체 · 실내 NPC 겹침 방지(소프트 분리) =====
   · 배치 가구: decorateHome 이 meta.furCols 를 채우고 resolve 가 meta.cols 뒤에 이어서 밀어낸다(같은 슬라이딩 규칙 · 그리기 비용 0)
     - meta.cols(방 구조물)는 그대로 · 가구 충돌체는 별도 목록이라 배치/치우기(G.furnPlaced) 즉시 갱신
   · NPC 분리: meta.npcs 몸 반경 NPC_R(0.30m) + 플레이어 COL_R(0.30m) = 0.60m 안으로 겹치면 바깥(막히면 접선) 방향으로 밀어낸다
     - 벽·충돌체에 막혀 밀어낼 자리가 없으면 밀지 않는다 → 구석에 갇히지 않고 빠져나갈 탈출 여백 보장
     - 들어온 쪽(prev) 반대로 되돌려 보내므로 어느 프레임률에서도 NPC 몸을 뚫고 지나가지 않는다 */
const NPC_R = 0.30;
I.NPC_R = NPC_R;
/* 가구 kind 별 최소 충돌 반경(m · scale 1 기준) — 몸통 핵심만 막는다 · rug 는 밟고 다니는 평면이라 0 */
const FUR_COL = { neon: 0.26, bear: 0.42, rug: 0, plant: 0.26, chair: 0.32, juke: 0 };
const FUR_BOX = { juke: [0.425, 0.25] };   // 주크박스 캐비닛(0.85 × 0.50) 회전 박스
I.FUR_COL = FUR_COL; I.FUR_BOX = FUR_BOX;
function pointBlocked(meta, x, z, r){
  const b = meta.bounds, EPS = 1e-4;   // 경계에 딱 붙은 후보(부동소수 잡음)는 막힘으로 치지 않는다
  if(x < b.x1 - EPS || x > b.x2 + EPS || z < b.z1 - EPS || z > b.z2 + EPS) return true;
  if((meta.cols || []).length){ const p = pushCols(meta.cols, x, z, r); if(Math.hypot(p.x - x, p.z - z) > EPS) return true; }
  if((meta.furCols || []).length){ const p = pushCols(meta.furCols, x, z, r); if(Math.hypot(p.x - x, p.z - z) > EPS) return true; }
  return false;
}
I.pointBlocked = pointBlocked;
// meta.npcs 유효 좌표 — 종업원(waiter)은 서빙 중 실제 waiter.g 위치를 따라간다
function npcSpot(meta, n){
  if(n.role === 'waiter' && meta.waiter && meta.waiter.g) return {x:meta.waiter.g.position.x, z:meta.waiter.g.position.z};
  return n;
}
I.npcSep = function(meta, x, z, r, prev){
  const npcs = meta.npcs;
  if(!npcs || !npcs.length) return {x:x, z:z, hit:0, blocked:0};
  r = (r == null) ? COL_R : r;
  const rr = NPC_R + r;
  let hit = 0, blocked = 0;
  for(let i=0;i<npcs.length;i++){
    const n = npcSpot(meta, npcs[i]);
    const dx = x - n.x, dz = z - n.z, d2 = dx*dx + dz*dz;
    if(d2 >= rr*rr - 1e-9) continue;
    const d = Math.sqrt(d2);
    let ux, uz;
    if(d > 0.08){ ux = dx/d; uz = dz/d; }
    else {
      // 너무 깊거나 정중앙 — 들어온 쪽(prev) 반대로 되돌린다
      let px = prev ? (prev.x - n.x) : 0, pz = prev ? (prev.z - n.z) : -1, pd = Math.hypot(px, pz);
      if(pd > 1e-4){ ux = px/pd; uz = pz/pd; } else if(d > 1e-5){ ux = dx/d; uz = dz/d; } else { ux = 0; uz = 1; }
    }
    // ① 바깥 경계(rr)로 완전 분리 → ② 50% → ③ 접선 좌/우(벽·충돌체에 막혔을 때 미끄러지듯 옆으로 · 50%) — 막힌 후보는 버린다
    const tx = -uz, tz = ux;
    const cands = [[n.x + ux*rr, n.z + uz*rr], [x + ux*(rr - d)*0.5, z + uz*(rr - d)*0.5],
                   [x + tx*0.08, z + tz*0.08], [x - tx*0.08, z - tz*0.08]];
    let ok = false;
    for(let c=0;c<cands.length;c++){
      if(pointBlocked(meta, cands[c][0], cands[c][1], r)) continue;
      const ndx = cands[c][0] - n.x, ndz = cands[c][1] - n.z;
      if(ndx*ndx + ndz*ndz < d2 + 1e-9) continue;   // 겹침을 키우는 후보는 버린다
      x = cands[c][0]; z = cands[c][1]; ok = true; break;
    }
    if(ok) hit++; else blocked++;
  }
  return {x:x, z:z, hit:hit, blocked:blocked};
};
/* 방 경계 클램프 + 충돌체 밀어내기 반복(최대 12회) → 어떤 위치에서도 구조물 안으로 들어가지 않음 */
I.resolve = function(meta, x, z, r){
  r = (r == null) ? COL_R : r;
  const b = meta.bounds; if(!b) return {x:x, z:z, hit:0};
  const cols = meta.cols || [], fur = meta.furCols || [];
  let hit = 0;
  for(let it=0; it<12; it++){
    x = U.clamp(x, b.x1, b.x2); z = U.clamp(z, b.z1, b.z2);
    if(!cols.length && !fur.length) break;
    const res = pushCols(cols, x, z, r);
    let nx = res.x, nz = res.z, fh = 0;
    if(fur.length){ const rf = pushCols(fur, nx, nz, r); nx = rf.x; nz = rf.z; fh = rf.hit; }   // v79 — 배치 가구 충돌체
    if(!res.hit && !fh) break;
    x = nx; z = nz; hit += res.hit + fh;
  }
  x = U.clamp(x, b.x1, b.x2); z = U.clamp(z, b.z1, b.z2);
  return {x:x, z:z, hit:hit};
};
/* ===== v51 — 실내 카메라 시선 장애물(camObs) 검사 =====
   · 높은 구조물(1F 분수대·트리·기둥, 7F 뒷벽 책장, 8F 대형 곰돌이)만 등록 — 낮은 테이블·진열대는 카메라가 위를 지나간다
   · 캐릭터→카메라 선분이 camObs(원/회전박스 + 여유 0.24m)을 관통하면 막힌 것 → main.js updateInterior 가 가까운 각도부터 돌아(avoid)
   · 드로우콜·메시 추가 0 (2D 해석 계산만) */
const CAM_OBS_PAD = 0.24;
I.CAM_OBS_PAD = CAM_OBS_PAD;
I.camSegFree = function(meta, x1, z1, x2, z2){
  const obs = meta.camObs; if(!obs || !obs.length) return true;
  const vx = x2 - x1, vz = z2 - z1, L2 = vx*vx + vz*vz || 1e-9;
  for(let i=0;i<obs.length;i++){
    const o = obs[i];
    if(o.t === 'b'){
      const cs = o.cs == null ? Math.cos(o.ry||0) : o.cs, sn = o.sn == null ? Math.sin(o.ry||0) : o.sn;
      const ax = (x1-o.x)*cs - (z1-o.z)*sn, az = (x1-o.x)*sn + (z1-o.z)*cs;
      const bx = (x2-o.x)*cs - (z2-o.z)*sn, bz = (x2-o.x)*sn + (z2-o.z)*cs;
      const hx = o.hx + CAM_OBS_PAD, hz = o.hz + CAM_OBS_PAD, dx = bx - ax, dz = bz - az;
      let t0 = 0, t1 = 1;
      for(let a=0; a<2; a++){
        const p = a ? az : ax, dd = a ? dz : dx, hh = a ? hz : hx;
        if(Math.abs(dd) < 1e-9){ if(p < -hh || p > hh){ t0 = 2; break; } continue; }
        let ta = (-hh - p)/dd, tb = (hh - p)/dd; if(ta > tb){ const tt = ta; ta = tb; tb = tt; }
        if(ta > t0) t0 = ta; if(tb < t1) t1 = tb; if(t0 > t1){ t0 = 2; break; }
      }
      if(t0 <= 1) return false;
    } else {
      let t = ((o.x-x1)*vx + (o.z-z1)*vz)/L2; t = t < 0 ? 0 : (t > 1 ? 1 : t);
      const ex = x1 + vx*t - o.x, ez = z1 + vz*t - o.z, rr = o.r + CAM_OBS_PAD;
      if(ex*ex + ez*ez < rr*rr) return false;
    }
  }
  return true;
};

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
  // v51 — 오른쪽 뒤 구석 보조광(1F 로비·2~5F 의류층만 · cfg.fill3>0 일 때만 생성 → 다른 층 라이트 수 불변 · 드로우콜 0)
  let p3 = null;
  if(cfg.fill3){ p3 = new THREE.PointLight(cfg.light || 0xffe2b8, cfg.fill3, Math.max(w, d)*1.2, 2); p3.position.set(w*0.28, h-0.6, -d*0.28); sc.add(p3); }
  return {w:w, d:d, h:h, amb:amb, hemi:hemi, p1:p1, p2:p2, p3:p3, fm:fm};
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

/* 옷걸이 랙 — 행거 레일 + 옷걸이 + 자켓/접힌 옷 6~8벌 */
function rack(sc, x, z, ry, colors){
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; sc.add(g);
  const dark = m(0x22242e), metal = SR.matStd(0xb8bec8, 0.3, 0.85), hanger = m(0xd8d2c0);
  for(const sx of [-0.98, 0.98]){
    cylp(g, metal, sx, 0.85, 0, 0.03, 1.7);
    bx(g, dark, sx, 0.04, 0, 0.52, 0.06, 0.52);
  }
  bx(g, metal, 0, 1.68, 0, 2.02, 0.035, 0.035);
  const n = Math.min(8, Math.max(6, colors.length));
  for(let i=0;i<n;i++){
    const cx = n === 1 ? 0 : (-0.82 + i*(1.64/(n-1)));
    const c = colors[i % colors.length];
    const cm = m(new THREE.Color(c).getHex());
    // 옷걸이 고리 + 삼각 행거
    bx(g, metal, cx, 1.63, 0, 0.013, 0.085, 0.013);
    bx(g, hanger, cx, 1.585, 0, 0.34, 0.022, 0.03);
    if(i % 3 === 2){
      // 접힌 니트/바지 (선반 진열)
      bx(g, cm, cx, 1.25, 0, 0.2, 0.6, 0.075);
      bx(g, m(0xffffff, 0x1a1a1a, 0.2), cx, 1.5, 0, 0.22, 0.035, 0.09);
    } else {
      // 걸린 자켓: 몸판 + 양소매 + 라펠 + 단추
      bx(g, cm, cx, 1.2, 0, 0.2, 0.78, 0.1);
      bx(g, cm, cx - 0.135, 1.24, 0, 0.07, 0.62, 0.085);
      bx(g, cm, cx + 0.135, 1.24, 0, 0.07, 0.62, 0.085);
      bx(g, m(0x16171e), cx, 1.1, 0.052, 0.018, 0.62, 0.012);
      bx(g, m(0xe8e2d2, 0x222222, 0.25), cx, 1.51, 0, 0.14, 0.09, 0.085);
      bx(g, m(0xd8d2c0), cx + 0.04, 1.28, 0.054, 0.022, 0.022, 0.01);
      bx(g, m(0xd8d2c0), cx + 0.04, 1.16, 0.054, 0.022, 0.022, 0.01);
    }
  }
  return g;
}
/* 옷 입은 마네킹 (실제 도자기 피부·머리·몸통·옷·신발) */
function mannequin(sc, x, z, ry, jacket, pants, helmet, opt){
  opt = opt || {};
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; sc.add(g);
  cylp(g, m(0x1c1d26, 0x0a0b12, 0.3), 0, 0.04, 0, 0.44, 0.08);
  cylp(g, SR.matStd(0xb8bec8, 0.3, 0.8), 0, 0.13, 0, 0.03, 0.18);
  const pj = m(new THREE.Color(pants).getHex()), jm = m(new THREE.Color(jacket).getHex());
  const skin = m(0xe8c8a8, 0x2a1c12, 0.4);
  for(const sx of [-0.12, 0.12]){
    bx(g, pj, sx, 0.62, 0, 0.16, 0.88, 0.18);
    bx(g, m(0x15161d), sx, 0.13, 0.045, 0.17, 0.1, 0.27);
  }
  const st = opt.style || 'jacket';
  bx(g, jm, 0, 1.42, 0, 0.48, 0.7, 0.28);
  if(st === 'padding') bx(g, jm, 0, 1.40, 0, 0.56, 0.78, 0.35);
  if(st === 'trench'){ bx(g, jm, 0, 0.92, 0, 0.5, 0.56, 0.31); bx(g, m(0x1a1b22), 0, 1.38, 0.146, 0.02, 0.68, 0.012); }
  bx(g, m(0xf2efe8, 0x222222, 0.25), 0, 1.68, 0.055, 0.2, 0.09, 0.15);
  for(const sx of [-1, 1]){
    const arm = bx(g, jm, sx*0.33, 1.38, 0, 0.12, 0.68, 0.15);
    arm.rotation.z = sx*0.08;
    sphP(g, skin, sx*0.37, 1.0, 0.02, 0.052, 0.06);
  }
  cylp(g, skin, 0, 1.80, 0, 0.055, 0.1);
  const head = SR.Actors.mkHead(opt.kind || 'woman', opt.hair == null ? 0x241a15 : opt.hair, opt.hairStyle || 'long');
  head.position.set(0, 2.0, 0.01); head.scale.setScalar(0.95); g.add(head);
  if(helmet){
    const hm = m(new THREE.Color(helmet).getHex());
    const h1 = new THREE.Mesh(G.sphere, hm); h1.position.set(0, 2.05, 0); h1.scale.set(0.23, 0.2, 0.24); g.add(h1);
    bx(g, m(0x111218), 0, 2.0, 0.2, 0.3, 0.1, 0.07);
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
function glowP(parent, color, x,y,z, s, op){
  const g = SR.glowSprite(T.glow(color), new THREE.Color(color).getHex(), s, op==null?0.8:op); g.position.set(x,y,z); parent.add(g); return g;
}
/* 점원 NPC 등록 (meta.tickers에 유휴 애니메이션 등록) */
function addNpc(sc, meta, x, z, ry, opts){
  const p = SR.Actors.buildPerson(opts || {});
  p.position.set(x, 0, z); p.rotation.y = ry || 0; sc.add(p);
  // v51 — NPC 배치 감사용 기록(충돌체 겹침·경계 밖 0 검증을 위해 좌표 보존 · 렌더 비용 0)
  (meta.npcs || (meta.npcs = [])).push({x:x, z:z, ry:ry || 0});
  meta.tickers.push((dt, t)=>{ p.userData.animate(dt, t); });
  return p;
}
function brandPlate(sc, text, color, x, y, z, w, h, ry){
  const tex = T.board(text, {color:color, bg:'#0e0c14', border:color, w:512, h:128, size:52, glow:14});
  const mat = new THREE.MeshBasicMaterial({map:tex, toneMapped:false, fog:false});
  const o = new THREE.Mesh(G.plane, mat); o.position.set(x,y,z); o.scale.set(w,h,1); if(ry) o.rotation.y = ry; sc.add(o); return o;
}
/* 진열 케이스 안 소품 (가방·신발·향수·시계·쥬얼리·모자·케이크) */
function showcaseItem(parent, it, x, y, z){
  const c = it.c == null ? 0xffd166 : it.c;
  const cm = m(new THREE.Color(c).getHex()), cmB = mb(new THREE.Color(c).getHex());
  if(it.t === 'bag'){
    bx(parent, cm, x, y+0.16, z, 0.3, 0.24, 0.12);
    bx(parent, m(0x2a1a10, 0x0a0604, 0.3), x, y+0.3, z, 0.3, 0.045, 0.13);
    const hd = new THREE.Mesh(G.torus, cm); hd.position.set(x, y+0.4, z); hd.scale.set(0.11, 0.1, 0.35); parent.add(hd);
  } else if(it.t === 'shoe'){
    bx(parent, cm, x, y+0.075, z, 0.32, 0.12, 0.13);
    bx(parent, cm, x+0.03, y+0.15, z-0.02, 0.2, 0.08, 0.12);
    bx(parent, m(0xf2f2f2, 0x222222, 0.2), x, y+0.015, z, 0.34, 0.03, 0.15);
  } else if(it.t === 'perfume'){
    cylp(parent, cmB, x, y+0.11, z, 0.055, 0.22);
    cylp(parent, m(0xffe2a8), x, y+0.25, z, 0.035, 0.07);
    glowP(parent, U.hex(c), x, y+0.16, z, 0.55, 0.4);
  } else if(it.t === 'watch'){
    const w = new THREE.Mesh(G.torus, cmB); w.position.set(x, y+0.1, z); w.scale.set(0.06, 0.06, 0.3); parent.add(w);
    bx(parent, m(0x11131a), x, y+0.1, z, 0.07, 0.07, 0.025);
  } else if(it.t === 'jewel'){
    const j = new THREE.Mesh(G.octa, cmB); j.position.set(x, y+0.1, z); j.scale.setScalar(0.09); parent.add(j);
    glowP(parent, U.hex(c), x, y+0.1, z, 0.6, 0.55);
  } else if(it.t === 'hat'){
    cylp(parent, cm, x, y+0.04, z, 0.19, 0.03);
    cylp(parent, cm, x, y+0.12, z, 0.11, 0.14);
  } else if(it.t === 'cake'){
    cylp(parent, m(0xfff2e2, 0x2a2218, 0.3), x, y+0.06, z, 0.12, 0.12);
    cylp(parent, cm, x, y+0.14, z, 0.125, 0.05);
    sphP(parent, m(0xe63946, 0x330b0b, 0.4), x, y+0.2, z, 0.035, 0.04);
    glowP(parent, '#ffb0c0', x, y+0.15, z, 0.5, 0.3);
  } else {
    bx(parent, cm, x, y+0.1, z, 0.24, 0.2, 0.12);
  }
}
/* 유리 진열 케이스 (가방·신발·향수·악세사리) */
function displayCase(sc, x, z, ry, w, d, h, tiers, baseH){
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; sc.add(g);
  baseH = baseH == null ? 0.72 : baseH;
  bx(g, m(0x15161e, 0x0a0a12, 0.25), 0, baseH/2, 0, w, baseH, d);
  bx(g, m(0x2a2c38), 0, baseH+0.02, 0, w+0.06, 0.05, d+0.06);
  bx(g, mb(0xffe2a8), 0, baseH+0.07, d/2-0.05, w-0.2, 0.025, 0.03);
  const glassM = new THREE.MeshBasicMaterial({color:0xaad8ff, transparent:true, opacity:0.12, depthWrite:false, side:THREE.DoubleSide, fog:false});
  bx(g, glassM, 0, baseH + h/2 + 0.05, 0, w-0.04, h, d-0.04);
  bx(g, m(0x2a2c38), 0, baseH + h + 0.05, 0, w+0.04, 0.05, d+0.04);
  const fm = m(0x8a8f9c, 0x11131a, 0.3);
  for(const sx of [-1,1]) for(const sz of [-1,1]) bx(g, fm, sx*(w/2-0.03), baseH + h/2 + 0.05, sz*(d/2-0.03), 0.045, h, 0.045);
  const sheen = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({color:0xbfe3ff, transparent:true, opacity:0.07, depthWrite:false, fog:false, side:THREE.DoubleSide}));
  sheen.position.set(-w*0.18, baseH + h/2 + 0.06, d/2 - 0.005); sheen.scale.set(w*0.26, h*0.9, 1); sheen.rotation.z = -0.35; g.add(sheen);
  const list = tiers || [];
  const n = list.length;
  for(let i=0;i<n;i++){
    const tx = n === 1 ? 0 : (-w/2 + 0.26 + i*(w-0.52)/(n-1));
    const shelf = i % 2 === 1;
    if(shelf) bx(g, m(0x3a3d4a), tx, baseH + h*0.48, 0, 0.022, 0.022, d-0.14);
    showcaseItem(g, list[i], tx, baseH + 0.08 + (shelf ? h*0.5 : 0), 0);
  }
  glow(sc, '#ffe2a8', x + Math.sin(ry||0)*0.2, baseH + 0.9, z + Math.cos(ry||0)*0.2, Math.max(w,h)*1.15, 0.15);
  return g;
}
/* 명품 부티크 쇼윈도 (벽면 alcove + 마네킹 2 + 진열 케이스) */
function boutiqueWindow(sc, x, z, ry, brand, c1, c2, items){
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; sc.add(g);
  const w = 3.4, h = 2.9, d = 0.95;
  bx(g, m(0x141019, 0x060409, 0.3), 0, 0.4 + h/2, -d/2, w, h, 0.12);
  bx(g, m(0x2a2018, 0x120c08, 0.4), 0, 0.22, 0.1, w, 0.44, d);
  bx(g, mb(0xffe2a8), 0, 0.46, d/2 - 0.12, w-0.24, 0.03, 0.04);
  const gm = m(0xc9a227, 0x5a4210, 0.5);
  bx(g, gm, 0, 0.42, d/2, w+0.12, 0.1, 0.1);
  bx(g, gm, 0, 0.4 + h + 0.04, d/2, w+0.12, 0.1, 0.1);
  for(const sx of [-1,1]) bx(g, gm, sx*(w/2+0.02), 0.4 + h/2, d/2, 0.1, h, 0.1);
  const glassM = new THREE.MeshBasicMaterial({color:0xcfe8ff, transparent:true, opacity:0.1, depthWrite:false, side:THREE.DoubleSide, fog:false});
  bx(g, glassM, 0, 0.4 + h/2, d/2 + 0.02, w-0.1, h-0.08, 0.02);
  const m1 = mannequin(g, -0.95, 0.05, 0.25, c1, 0x15161c, null, {style:'trench'});
  m1.position.y = 0.44; m1.scale.setScalar(0.7);
  const m2 = mannequin(g, 0.02, 0.05, -0.28, c2, 0x1a1a22, null, {kind:'man', hairStyle:'fringe', style:'jacket'});
  m2.position.y = 0.44; m2.scale.setScalar(0.7);
  displayCase(g, 1.05, 0.02, 0, 1.1, 0.66, 1.2, items || [{t:'perfume',c:0xffd166},{t:'jewel',c:0xff7eb6}]);
  const tex = T.board(brand, {color:'#ffe2a8', bg:'#0e0b12', border:'#c9a227', w:512, h:108, size:50, glow:10});
  const sm = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:tex, toneMapped:false, fog:false}));
  sm.position.set(0, 0.4 + h + 0.42, d/2 - 0.02); sm.scale.set(w*0.8, 0.5, 1); g.add(sm);
  glow(sc, '#ffe2a8', x + Math.sin(ry||0)*0.7, 3.0, z + Math.cos(ry||0)*0.7, 2.4, 0.2);
  return g;
}
/* 오락실 게임기 캐비닛 (사격 · 농구 · 라이딩) */
function arcadeCab(sc, x, z, ry, color, title, sub){
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; sc.add(g);
  const body = m(new THREE.Color(color).getHex(), 0x111111, 0.3);
  const dark = m(0x161a26);
  bx(g, body, 0, 1.0, 0, 1.5, 2.0, 0.86);
  bx(g, dark, 0, 2.06, 0.02, 1.56, 0.2, 0.92);
  bx(g, m(0x0c0e16), 0, 1.34, 0.44, 1.3, 0.78, 0.06);
  const tex = T.board(title, {color:'#fff', bg:'#0a0c18', border:color, sub:sub, w:512, h:256, size:58, glow:10});
  const scr = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:tex, toneMapped:false, fog:false})); scr.position.set(0, 1.36, 0.48); scr.scale.set(1.2, 0.66, 1); g.add(scr);
  // 마퀴 간판
  const mq = T.board(title, {color:'#fff', bg:'#1a1030', border:color, w:512, h:96, size:46, glow:10});
  const mqm = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:mq, toneMapped:false, fog:false})); mqm.position.set(0, 2.06, 0.5); mqm.scale.set(1.32, 0.26, 1); g.add(mqm);
  // 조작대 · 조이스틱 · 버튼
  bx(g, dark, 0, 0.98, 0.56, 1.3, 0.12, 0.38);
  cylp(g, m(0x101218), -0.32, 1.12, 0.58, 0.03, 0.24);
  sph(g, mb(0xff4d6d), -0.32, 1.27, 0.58, 0.075);
  sph(g, mb(0xffd166), 0.18, 1.07, 0.58, 0.065);
  sph(g, mb(0x5ce1e6), 0.38, 1.07, 0.58, 0.065);
  // 사이드 네온 스트립
  for(const sx of [-1, 1]) bx(g, mb(new THREE.Color(color).getHex()), sx*0.72, 1.1, 0.1, 0.04, 1.5, 0.06);
  glow(sc, U.hex(color), x + Math.sin(ry||0)*0.6, 1.5, z + Math.cos(ry||0)*0.6, 2.2, 0.3);
  return g;
}
/* 인형뽑기 기계 */
function clawMachine(sc, x, z, ry, color){
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; sc.add(g);
  const cm = m(new THREE.Color(color).getHex(), 0x111111, 0.25);
  bx(g, cm, 0, 0.42, 0, 1.5, 0.84, 1.0);
  bx(g, m(0x1a2030), 0, 0.86, 0.2, 1.3, 0.05, 0.55);
  const glassM = new THREE.MeshBasicMaterial({color:0xbfe3ff, transparent:true, opacity:0.12, depthWrite:false, side:THREE.DoubleSide, fog:false});
  bx(g, glassM, 0, 1.45, 0, 1.4, 1.15, 0.92);
  bx(g, cm, 0, 2.06, 0, 1.54, 0.16, 1.04);
  bx(g, mb(0xffe2a8), 0, 1.98, 0.53, 1.2, 0.05, 0.02);
  const fm = m(0x8a8f9c, 0x11131a, 0.3);
  for(const sx of [-1,1]) for(const sz of [-1,1]) bx(g, fm, sx*0.68, 1.45, sz*0.46, 0.05, 1.15, 0.05);
  const cc = [0xff7eb6, 0x5ce1e6, 0xffd166, 0xb197fc, 0x5ee6a8, 0xff9f1c];
  for(let i=0;i<10;i++){
    const s = sphP(g, m(cc[i%6], cc[i%6], 0.18), -0.48 + (i%5)*0.24, 1.0 + Math.floor(i/5)*0.16, -0.2 + (i%2)*0.3, 0.13, 0.14);
    s.scale.y = 0.14;
  }
  // 집게
  cylp(g, SR.matStd(0xc8ccd8, 0.3, 0.9), 0, 1.82, 0, 0.02, 0.4);
  bx(g, SR.matStd(0xc8ccd8, 0.3, 0.9), 0, 1.6, 0, 0.24, 0.04, 0.04);
  for(const sx of [-1,1]) bx(g, SR.matStd(0xc8ccd8, 0.3, 0.9), sx*0.11, 1.52, 0, 0.03, 0.16, 0.03, 0, 0, -sx*0.35);
  const tex = T.board('인형뽑기', {color:'#fff', bg:'#3a1230', border:color, w:256, h:64, size:32, glow:8});
  const sm = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:tex, toneMapped:false, fog:false}));
  sm.position.set(0, 2.3, 0.5); sm.scale.set(1.2, 0.3, 1); g.add(sm);
  glow(sc, U.hex(color), x, 2.0, z + Math.cos(ry||0)*0.5, 1.6, 0.3);
  return g;
}
/* 쇼케이스용 스쿠터 (B1 튜닝샵 전시) */
function showScooter(sc, color, accent){
  const g = new THREE.Group();
  const body = m(new THREE.Color(color).getHex(), 0x111111, 0.25), acc = mb(new THREE.Color(accent).getHex());
  const dark = m(0x101218), tire = m(0x090a0e);
  bx(g, body, 0, 0.72, 0.05, 0.42, 0.3, 1.5);
  bx(g, body, 0, 0.92, 0.55, 0.46, 0.66, 0.16, 0, -0.16);
  bx(g, m(0x17181f), 0, 1.02, -0.35, 0.4, 0.14, 0.78);
  bx(g, dark, 0, 1.3, 0.5, 0.7, 0.05, 0.05);
  cylp(g, dark, 0, 1.08, 0.5, 0.04, 0.5, 0.16);
  cylp(g, tire, 0, 0.36, 0.68, 0.32, 0.13, 0, Math.PI/2);
  cylp(g, tire, 0, 0.36, -0.62, 0.32, 0.13, 0, Math.PI/2);
  bx(g, acc, 0.225, 0.88, 0.55, 0.03, 0.5, 0.06, 0, -0.16);
  bx(g, acc, -0.225, 0.88, 0.55, 0.03, 0.5, 0.06, 0, -0.16);
  bx(g, m(new THREE.Color(accent).getHex(), 0x222222, 0.3), 0, 1.42, -0.68, 0.56, 0.5, 0.56);
  return g;
}
/* 식당 테이블 위 서빙 그릇 세트 (숨김 상태로 생성 → 서빙 시 표시) */
function buildDish(parent, x, z){
  const g = new THREE.Group(); g.position.set(x, 0.80, z); g.scale.setScalar(0.62); g.visible = false; parent.add(g);
  const bowl = new THREE.Mesh(G.cyl, new THREE.MeshLambertMaterial({color:0xf2ece0, emissive:0x1a1814, emissiveIntensity:0.4})); bowl.scale.set(0.25, 0.11, 0.25); bowl.position.y = 0.055; g.add(bowl);
  const rim = new THREE.Mesh(G.torus, new THREE.MeshLambertMaterial({color:0xfaf6ee})); rim.position.y = 0.11; rim.rotation.x = Math.PI/2; rim.scale.set(0.23, 0.23, 0.3); g.add(rim);
  const soup = new THREE.Mesh(G.cyl, new THREE.MeshLambertMaterial({color:0xc9a26a, emissive:0x2a1e0c, emissiveIntensity:0.5})); soup.scale.set(0.215, 0.012, 0.215); soup.position.y = 0.108; g.add(soup);
  const noodles = new THREE.Mesh(G.torus, new THREE.MeshLambertMaterial({color:0xf0dcae, emissive:0x2a2412, emissiveIntensity:0.4})); noodles.position.y = 0.118; noodles.rotation.x = Math.PI/2; noodles.scale.set(0.155, 0.155, 0.16); g.add(noodles);
  const dumplings = [];
  for(let i=0;i<5;i++){
    const d = new THREE.Mesh(G.sphereLo, new THREE.MeshLambertMaterial({color:0xf2e4c4, emissive:0x2a2212, emissiveIntensity:0.4}));
    d.scale.set(0.06, 0.045, 0.075); d.position.set(-0.13 + i*0.065, 0.14, (i%2)*0.05 - 0.02); dumplings.push(d); g.add(d);
  }
  const cs = m(0x7a5230);
  bx(g, cs, 0.32, 0.02, 0.02, 0.014, 0.014, 0.34, 0.25);
  bx(g, cs, 0.35, 0.02, 0.02, 0.014, 0.014, 0.34, 0.32);
  cylp(g, m(0xf2ece0), -0.34, 0.03, 0.16, 0.09, 0.05);
  cylp(g, m(0xd64532, 0x3a0c08, 0.4), -0.34, 0.062, 0.16, 0.072, 0.03);
  bx(g, SR.matStd(0xc8ccd8, 0.25, 0.9), 0.3, 0.02, -0.2, 0.03, 0.015, 0.26);
  const steams = [];
  for(let i=0;i<4;i++){
    const s = SR.glowSprite(T.glow('#ffffff'), 0xffffff, 0.35, 0.0); s.position.set(U.rand(-0.1,0.1), 0.2, U.rand(-0.1,0.1)); g.add(s);
    steams.push({s:s, off:U.rand(0,1), x:s.position.x, z:s.position.z});
  }
  return {g:g, soup:soup, noodles:noodles, dumplings:dumplings, steams:steams};
}
function configureDish(dish, itemId){
  const isBibim = itemId === 'food_bibim', isMandu = itemId === 'food_mandu', isSpecial = itemId === 'food_special';
  dish.soup.visible = !isMandu;
  dish.soup.material.color.setHex(isBibim ? 0xb8381f : 0xc9a26a);
  dish.noodles.visible = !isMandu;
  dish.noodles.material.color.setHex(isBibim ? 0xf2d49a : 0xf0dcae);
  dish.noodles.scale.set(isBibim ? 0.17 : 0.155, isBibim ? 0.17 : 0.155, 0.16);
  for(const d of dish.dumplings) d.visible = (isMandu || isSpecial);
  dish.g.visible = true;
}

/* ============================================================
   백화점 층
   ============================================================ */
function buildDeptFloor(fk){
  const cfg = D.floors[fk], kind = cfg.kind;
  const sc = new THREE.Scene();
  const isCinema = kind==='cinema';
  const w = isCinema ? 16 : 22, d = isCinema ? 18 : 19, h = isCinema ? 6.0 : 4.4;
  const R = makeRoom(sc, {w:w, d:d, h:h, floor:cfg.floor, wall:cfg.wall, accent:cfg.accent, bright:isCinema?0.32:(kind==='observatory'?0.34:0.74), light:(kind==='observatory'?0xbfd6ff:0xffe4c0), gloss:kind==='lobby'||kind==='observatory'?0.22:0.5, metal:kind==='lobby'||kind==='observatory'?0.55:0.15, ceilLight:(!isCinema && kind!=='observatory'), fill3:(kind==='lobby'||kind==='clothes')?0.60:0});
  // v51 — 1F 분수대·트리 & 2~5F 진열대 주변 최소 앰비언트 균형(어두운 구석 뭉침 완화 · 라이트 1기 추가뿐 · 드로우콜 0)
  if(kind==='lobby'){ R.hemi.intensity = 0.50; R.amb.intensity *= 1.10; }
  else if(kind==='clothes'){ R.hemi.intensity = 0.42; R.amb.intensity *= 1.05; }
  const meta = {key:'dept:'+fk, type:'dept', floor:fk, kind:kind, scene:sc, w:w, d:d, h:h,
    bounds:{x1:-w/2+0.7, x2:w/2-0.7, z1:-d/2+0.7, z2:d/2-0.6},
    spawn:{x:0, z:d/2-3.2, yaw:Math.PI}, exit:{x:20, z:2.2, yaw:0},
    spots:[], dock:null, shop:null, room:R, film:null, tickers:[],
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
    const BRAND = {'2':'CASUAL 21', '3':'WINTER OUTER', '4':'STREET LAB', '5':'MAISON LUXE'};
    const LUXE = fk === '5';
    // 중앙 진열 테이블 + 접힌 옷
    table(sc, 0, -1.8, 0, 4.4, 2.2, 0.86, 0x3a3340, 0x1c1a22);
    for(let i=0;i<8;i++){
      const c = colors[i % colors.length];
      box(sc, m(new THREE.Color(c).getHex()), -1.7 + (i%4)*1.1, 0.99 + Math.floor(i/4)*0.14, -1.8 + (Math.floor(i/4)?0.35:-0.35), 0.7, 0.14, 0.5);
    }
    boardPlane(sc, 'NEW ARRIVAL · ' + cfg.name, {color:cfg.accent, bg:'#0e0c18', border:cfg.accent, w:640, h:96, size:36, glow:8}, 0, 0.46, -0.67, 3.4, 0.42, 0);
    // 행거 랙 4 + 입구 쪽 추가 2
    rack(sc, -4.7, -3.2, Math.PI/2, colors);
    rack(sc, 4.7, -3.2, -Math.PI/2, colors);
    rack(sc, -2.1, -7.3, 0, colors);
    rack(sc, 2.1, -7.3, 0, colors);
    rack(sc, -8.5, 2.3, Math.PI/2, colors);
    rack(sc, 5.2, 8.4, 0, colors);
    // 마네킹 4대 (뒤 2 + 앞 2, 서로 다른 코디)
    mannequin(sc, -3.5, -5.7, 0.3, jacket, pants, helmet, {style: items.find(o=>o.cat==='jacket').style || 'jacket'});
    mannequin(sc, 3.5, -5.7, -0.3, items[1] ? items[1].color : jacket, pants, helmet, {style: (items[1]&&items[1].style)||'hood', hairStyle:'fringe'});
    const altJ = items[2] ? items[2].color : jacket;
    const altP = (items.find(o=>o.cat==='pants'&&o.color!==pants)||{color:pants}).color;
    mannequin(sc, -1.9, 2.35, 0.28, altJ, altP, null, {style:'padding', hairStyle:'bob', hairColor:0x2a1c14});
    mannequin(sc, 1.9, 2.35, -0.28, colors[Math.min(colors.length-1, 3)], pants, helmet, {style:'jacket', kind:'man', hairStyle:'fringe'});
    // 유리 진열 케이스 (가방·신발·향수·악세사리)
    displayCase(sc, -9.15, -2.6, Math.PI/2, 3.6, 1.15, 1.45, [
      {t:'bag', c: colors[0]}, {t:'shoe', c: colors[Math.min(2, colors.length-1)]}, {t:'perfume', c: 0xffd166}, {t:'watch', c: 0xd8dde8}, {t:'jewel', c: colors[1]}, {t:'hat', c: colors[Math.min(3, colors.length-1)]}
    ]);
    displayCase(sc, 9.15, -2.6, -Math.PI/2, 3.6, 1.15, 1.45, [
      {t:'bag', c: colors[Math.min(1, colors.length-1)]}, {t:'jewel', c: 0xff7eb6}, {t:'shoe', c: colors[colors.length-1]}, {t:'hat', c: 0x2a2a33}, {t:'perfume', c: 0xffd166}, {t:'watch', c: 0xd8dde8}
    ]);
    // 사이드 진열대
    for(const sx of [-7.2, 7.2]){
      table(sc, sx, 0.8, 0, 2.6, 1.6, 0.82, 0x3a3340, 0x1c1a22);
      for(let k=0;k<3;k++) box(sc, m(new THREE.Color(colors[(k+ (sx>0?3:0)) % colors.length]).getHex()), sx, 0.95 + (k===1?0.1:0), 0.3 + k*0.45, 0.6, 0.14, 0.4);
    }
    // 브랜드 간판 (양쪽 벽)
    brandPlate(sc, BRAND[fk], cfg.accent, -10.9, 3.2, -2.6, 3.6, 0.62, Math.PI/2);
    brandPlate(sc, BRAND[fk] + ' COLLECTION', '#ffffff', 10.9, 3.2, -2.6, 3.8, 0.56, -Math.PI/2);
    // 카운터 + 점원 NPC
    curryTable(sc, 8.3, 6.6, 2.8, 1.0, 1.0, LUXE ? 0x3a2e1a : 0x3a3340, LUXE ? 0x1c150c : 0x1c1a22);
    box(sc, m(0x1a1d26), 9.2, 1.16, 6.5, 0.4, 0.28, 0.3);
    pl(sc, mb(0x8fe9ff), 9.2, 1.17, 6.34, 0.3, 0.18, 0);
    box(sc, m(LUXE ? 0xd4af37 : 0xffffff), 7.6, 1.13, 6.5, 0.5, 0.2, 0.34, 0.2);
    addNpc(sc, meta, 8.3, 7.55, Math.PI, {kind:'woman', coat: LUXE ? 0x14110e : cfg.accent, pants:0x191b24, shirt:0xf2efe8, hairStyle:'bob', hair:0x241a15});
    addNpc(sc, meta, -5.4, 4.9, 2.4, {kind:'woman', coat: colors[Math.min(3, colors.length-1)], pants:0x1f2430, hairStyle:'long', hair:0x2a1c14});
    // 거울 (전신 거울 — 🪞 거울 보기)
    mirrorPanel(sc, 10.94, 1.9, 2.2, 2.9, 2.7, -Math.PI/2, 0xb8a070);
    meta.spots.push({x:9.7, z:2.2, r:1.9, label:'🪞 거울 보기', action:'mirror'});
    plant(sc, -9.9, 5.9, 1.15);
    plant(sc, 9.9, 5.8, 1.05);
    neon(sc, 'SALE', '#ff4d8d', -10.86, 2.9, 2.5, 2.2, 2.4, Math.PI/2, {vertical:true, tw:160, th:512, size:120});
    // 👀 살펴보기 / 👕 입어보기 인터랙션
    meta.spots.push({x:0, z:0.75, r:1.5, label:'👀 살펴보기', action:'look'});
    meta.spots.push({x:2.5, z:3.6, r:1.35, label:'👕 입어보기', action:'tryon'});
    meta.spots.push({x:-2.6, z:4.2, r:1.5, label:'👗 피팅룸', action:'fitting'});   // v42 — 실시간 3D 라이브 피팅룸
    // v48 — 충돌체: 중앙 진열 테이블 · 행거 랙 6 · 사이드 진열대 2 · 진열 케이스 2 · 카운터
    colB(meta, 0, -1.8, 2.2, 1.1);
    colB(meta, -4.7, -3.2, 1.05, 0.30, Math.PI/2);
    colB(meta, 4.7, -3.2, 1.05, 0.30, -Math.PI/2);
    colB(meta, -2.1, -7.3, 1.05, 0.30);
    colB(meta, 2.1, -7.3, 1.05, 0.30);
    colB(meta, -8.5, 2.3, 1.05, 0.30, Math.PI/2);
    colB(meta, 5.2, 8.5, 1.05, 0.40);   // 입구 쪽 랙 — 벽(z2)까지 닿게 해 0.2m 틈 포켓 제거
    for(const sx of [-7.2, 7.2]) colB(meta, sx, 0.8, 1.3, 0.8);
    colB(meta, -9.15, -2.6, 1.8, 0.58, Math.PI/2);
    colB(meta, 9.15, -2.6, 1.8, 0.58, -Math.PI/2);
    colB(meta, 8.3, 6.6, 1.4, 0.5);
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
    // 크리스마스 트리 조형물 (분수 뒤 중앙)
    const treeX = 0, treeZ = -6.6;
    cyl(sc, m(0x3a2a1c), treeX, 0.3, treeZ, 0.5, 0.6);
    cyl(sc, m(0x5a3a22), treeX, 0.62, treeZ, 0.42, 0.12);
    const tG1 = m(0x145a36, 0x06200f, 0.8), tG2 = m(0x1a6e44, 0x082a14, 0.8), tG3 = m(0x208a56, 0x0a3418, 0.8);
    const c1 = new THREE.Mesh(G.cone, tG1); c1.position.set(treeX, 1.15, treeZ); c1.scale.set(1.25, 1.3, 1.25); sc.add(c1);
    const c2 = new THREE.Mesh(G.cone, tG2); c2.position.set(treeX, 1.95, treeZ); c2.scale.set(0.95, 1.2, 0.95); sc.add(c2);
    const c3 = new THREE.Mesh(G.cone, tG3); c3.position.set(treeX, 2.7, treeZ); c3.scale.set(0.65, 1.0, 0.65); sc.add(c3);
    const star = new THREE.Mesh(G.octa, mb(0xffe066)); star.position.set(treeX, 3.42, treeZ); star.scale.setScalar(0.22); sc.add(star);
    glow(sc, '#ffe066', treeX, 3.42, treeZ, 2.2, 0.7);
    const ornC = [0xff4d6d, 0xffd166, 0x5ce1e6, 0xb197fc, 0x5ee6a8];
    for(let i=0;i<22;i++){
      const a = i*2.399, rr = 0.35 + (i%5)*0.16, yy = 1.0 + (i%7)*0.3;
      sph(sc, mb(ornC[i%5]), treeX + Math.cos(a)*rr, yy, treeZ + Math.sin(a)*rr, 0.075, 0.075);
    }
    glow(sc, '#ffb86b', treeX, 2.0, treeZ, 3.4, 0.22);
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
    // 안내 데스크 + 안내원 NPC
    curryTable(sc, -6.9, 4.5, 3.0, 1.0, 1.0, 0x3a2c1c, 0x1e1712);
    bx(sc, m(0x1a1d26), -6.3, 1.16, 4.45, 0.42, 0.28, 0.3);
    pl(sc, mb(0x8fe9ff), -6.3, 1.17, 4.29, 0.32, 0.18, 0);
    cylp(sc, SR.matStd(0xd4af37, 0.3, 0.85), -7.7, 1.1, 4.5, 0.09, 0.1);
    boardPlane(sc, 'ℹ INFORMATION · 안내 데스크', {color:'#ffe2a8', bg:'#141018', border:'#ffd166', w:768, h:96, size:38, glow:8}, -6.9, 2.35, 5.02, 3.2, 0.42, 0);
    addNpc(sc, meta, -6.9, 5.55, Math.PI, {kind:'woman', coat:0x2a2030, pants:0x191b24, shirt:0xffd166, hairStyle:'bob', hair:0x241a15});
    meta.spots.push({x:-6.9, z:3.35, r:1.6, label:'ℹ️ 안내 데스크', action:'info'});
    // 양옆 명품 부티크 쇼윈도 (좌 3 · 우 3)
    boutiqueWindow(sc, -10.42, -4.5, Math.PI/2, 'MAISON OR', 0xc9a227, 0x16171f, [{t:'bag', c:0xd4af37}, {t:'perfume', c:0xffd166}, {t:'jewel', c:0xff7eb6}]);
    boutiqueWindow(sc, -10.42, -0.1, Math.PI/2, 'NOIR PARIS', 0x16171f, 0xefe6d5, [{t:'bag', c:0x16171f}, {t:'watch', c:0xd8dde8}, {t:'shoe', c:0x16171f}]);
    boutiqueWindow(sc, -10.42, 4.0, Math.PI/2, 'ETOILE', 0x7a1f2b, 0xc4c9d4, [{t:'jewel', c:0x5ce1e6}, {t:'perfume', c:0xff7eb6}, {t:'hat', c:0xefe6d5}]);
    boutiqueWindow(sc, 10.42, -4.5, -Math.PI/2, 'LUMIERE', 0x1f3354, 0xb89b72, [{t:'shoe', c:0x8a5a2b}, {t:'bag', c:0xb89b72}, {t:'watch', c:0xd4af37}]);
    boutiqueWindow(sc, 10.42, -0.1, -Math.PI/2, 'VELVET', 0x4b1d6e, 0x7b2ff7, [{t:'bag', c:0x4b1d6e}, {t:'jewel', c:0xb197fc}, {t:'perfume', c:0xb197fc}]);
    boutiqueWindow(sc, 10.42, 4.0, -Math.PI/2, 'AURUM', 0xd4af37, 0x101114, [{t:'watch', c:0xd4af37}, {t:'bag', c:0xd4af37}, {t:'jewel', c:0xffd166}]);
    meta.spots.push({x:0, z:0.82, r:1.55, label:'👀 로비 구경', action:'look'});
    meta.spots.push({x:0, z:5.0, r:1.7, label:'👗 피팅룸', action:'fitting'});   // v42 — 1F 입구 피팅룸 (실시간 3D 라이브 피팅룸)
    plant(sc, -9.8, 5.8, 1.2); plant(sc, 9.8, 5.8, 1.2);
    // v48 — 충돌체: 중앙 분수대 원형(반경 2.0 · 슬라이딩) · 트리 조형물 · 기둥 4 · 명품 카운터 2 · 안내 데스크
    colC(meta, 0, -2.2, 2.0);
    colC(meta, treeX, treeZ, 1.05);
    for(const cx of [-7.4, 7.4]) for(const cz of [-2.5, -6.5]) colC(meta, cx, cz, 0.44);
    for(const cx of [-4.8, 4.8]) colB(meta, cx, -5.8, 1.6, 0.55);
    colB(meta, -6.9, 4.5, 1.5, 0.5);
    // v51 — 카메라 시선 장애물: 분수대(물보라 콘)·트리 조형물·기둥 4 — 분수대에 등져도 카메라가 분수대 뒤로 넘어가 캐릭터가 하얗게 씻기지 않게
    meta.camObs = [{x:0, z:-2.2, r:2.0}, {x:treeX, z:treeZ, r:1.05}];
    for(const cx of [-7.4, 7.4]) for(const cz of [-2.5, -6.5]) meta.camObs.push({x:cx, z:cz, r:0.44});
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
    // 정비사 NPC
    addNpc(sc, meta, -2.9, -1.1, Math.PI/2, {kind:'man', coat:0x2b4a6a, pants:0x16202c, apron:0x1a3350, cap:0x14243a, hairStyle:'fringe'});
    // 작업대 (공구·부품)
    curryTable(sc, -6.1, 5.4, 3.2, 1.2, 0.95, 0x3a3f4c, 0x1a1d26);
    for(let i=0;i<6;i++) bx(sc, m([0xc8ccd8, 0xff9f1c, 0xff4d8d, 0x5ce1e6][i%4]), -7.2 + i*0.42, 1.04, 5.3, 0.3, 0.07, 0.12, i*0.4);
    glow(sc, '#39d9ff', -6.1, 1.4, 5.2, 1.8, 0.3);
    // 공구 월 (뒷벽 페그보드)
    box(sc, m(0x232833), 4.6, 1.9, -8.85, 4.6, 2.0, 0.08);
    for(let i=0;i<7;i++){
      const tx = 2.7 + i*0.62;
      bx(sc, m(0xb8bec8, 0x222222, 0.3), tx, 2.25 + (i%3)*0.14, -8.76, 0.07, 0.5 - (i%3)*0.1, 0.05, 0, 0, i*0.3 - 0.4);
      bx(sc, m(i%2 ? 0xff9f1c : 0x39d9ff), tx, 2.53 + (i%3)*0.14, -8.75, 0.14, 0.1, 0.06);
    }
    boardPlane(sc, 'PIT CREW · TUNING LAB', {color:'#39d9ff', bg:'#0f1420', border:'#39d9ff', w:640, h:88, size:34}, 4.6, 3.15, -8.78, 3.8, 0.5, 0);
    // 오일 드럼
    for(let i=0;i<3;i++){
      cyl(sc, m([0x263140, 0x7a2230, 0x2a3a2e][i]), -9.1, 0.5, 1.2 + i*0.72, 0.32, 1.0);
      cyl(sc, m(0x8a929e), -9.1, 1.02, 1.2 + i*0.72, 0.33, 0.05);
    }
    // 타이어 랙 (벽면 수직 진열)
    box(sc, m(0x1c2028), 8.2, 1.0, -4.0, 1.5, 2.0, 0.28);
    for(let r=0;r<2;r++) for(let c=0;c<2;c++) cyl(sc, m(0x0c0d12), 7.8 + c*0.8, 0.55 + r*0.9, -3.8, 0.35, 0.22, Math.PI/2);
    // 회전 쇼케이스 스쿠터 (튜닝 전시)
    const pedG = new THREE.Group(); pedG.position.set(-6.1, 0, 1.0); sc.add(pedG);
    cylp(pedG, m(0x14161f, 0x06070c, 0.3), 0, 0.13, 0, 1.15, 0.26);
    const ring = new THREE.Mesh(G.torus, mb(0x39d9ff)); ring.position.y = 0.27; ring.rotation.x = Math.PI/2; ring.scale.set(1.08, 1.08, 0.25); pedG.add(ring);
    const spin = new THREE.Group(); spin.position.y = 0.26; pedG.add(spin);
    const scShow = showScooter(spin, 0x101a2e, 0x5ce1e6); scShow.rotation.y = 0.6; spin.add(scShow);
    glow(sc, '#39d9ff', -6.1, 0.5, 1.0, 3.0, 0.3);
    meta.tickers.push((dt)=>{ spin.rotation.y += dt*0.45; });
    boardPlane(sc, 'TUNED BY Y PARTNERS', {color:'#39d9ff', bg:'#0e1420', border:'#39d9ff', w:640, h:90, size:34}, -6.1, 2.4, 2.2, 2.6, 0.4, 0);
    meta.spots.push({x:-4.4, z:1.0, r:1.6, label:'👀 튜닝 쇼케이스', action:'look'});
    // v48 — 충돌체: 리프트 플랫폼 · 공구함 · 타이어 더미 · 부품 진열대 · 작업대 · 오일 드럼 · 회전 쇼케이스 · 타이어 랙
    colB(meta, 0, -2.4, 1.3, 2.3);
    colB(meta, -7.6, -7.2, 1.3, 0.4);
    colC(meta, 7.4, -7.2, 0.6);
    colB(meta, 7.6, 6.2, 1.0, 0.6);
    colB(meta, -6.1, 5.4, 1.6, 0.6);
    colB(meta, -9.1, 1.92, 0.35, 1.08);
    colC(meta, -6.1, 1.0, 1.15);
    colB(meta, 8.2, -4.0, 0.75, 0.14);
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
    // 모바일 체험 카운터 + 점원 NPC
    curryTable(sc, -7.0, 1.4, 3.4, 1.1, 1.02, 0x3a3340, 0x1c1a22);
    for(let i=0;i<5;i++){
      bx(sc, m(0x16181f), -8.4 + i*0.62, 1.09, 1.25, 0.26, 0.03, 0.4);
      bx(sc, mb([0x4dabf7,0xff7eb6,0x5ee6a8,0xffd166,0xb197fc][i]), -8.4 + i*0.62, 1.1, 1.25, 0.23, 0.02, 0.36);
      glow(sc, ['#4dabf7','#ff7eb6','#5ee6a8','#ffd166','#b197fc'][i], -8.4 + i*0.62, 1.25, 1.25, 0.6, 0.35);
    }
    addNpc(sc, meta, -7.0, 2.55, Math.PI, {kind:'man', coat:0x263a52, pants:0x161b26, shirt:0xdde6f2, hairStyle:'fringe'});
    // 사운드 타워 (스피커)
    for(const sz of [-0.6, 0.6]){
      bx(sc, m(0x101218, 0x06080c, 0.3), 8.9, 1.2, sz, 0.55, 2.4, 0.55);
      for(const dy of [0.55, 1.15, 1.75]){
        const spk = new THREE.Mesh(G.torus, mb(0x39d9ff)); spk.position.set(8.9, dy, sz + 0.29); spk.scale.set(0.17, 0.17, 0.25); sc.add(spk);
        const core = new THREE.Mesh(G.cyl, m(0x1a1d26)); core.position.set(8.9, dy, sz + 0.27); core.rotation.x = Math.PI/2; core.scale.set(0.13, 0.04, 0.13); sc.add(core);
      }
    }
    boardPlane(sc, 'DIGITAL 6F · TV · 생활가전 · 모바일', {color:'#5ce1e6', bg:'#0e1420', border:'#5ce1e6', w:1024, h:96, size:38, glow:8}, 4.6, 4.05, -7.5, 7.2, 0.5, 0);
    // 구경하는 손님 NPC
    addNpc(sc, meta, 5.4, -3.2, Math.PI, {kind:'woman', coat:0x5a3a6a, pants:0x1a1c26, hairStyle:'long', hair:0x2a1c14});
    meta.spots.push({x:0, z:4.3, r:1.7, label:'👀 가전 매장 구경', action:'look'});
    // v48 — 충돌체: 냉장고 3 · 세탁기 3 · 노트북 테이블 · 모바일 체험 카운터 · 사운드 타워
    colB(meta, -6.25, -6.4, 1.95, 0.45);
    colB(meta, 6.8, 3.3, 0.5, 1.8);
    colB(meta, -1.5, 1.5, 2.2, 0.9);
    colB(meta, -7.0, 1.4, 1.7, 0.55);
    colB(meta, 8.9, 0, 0.30, 0.88);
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
    // 양면 책장 곤돌라 2열 + 카테고리 팻말
    for(const gx of [-8.2, -5.6]){
      box(sc, m(0x2a1c12), gx, 1.15, 2.0, 0.42, 2.3, 3.4);
      const bkS = T.books();
      for(const s of [-1, 1]){
        pl(sc, new THREE.MeshLambertMaterial({map:bkS, emissive:0xffffff, emissiveMap:bkS, emissiveIntensity:0.5}), gx + s*0.22, 1.15, 2.0, 3.2, 2.1, s*Math.PI/2);
      }
      boardPlane(sc, gx < -7 ? 'BEST' : 'NOVEL', {color:'#ffcf8a', bg:'#1c140e', border:'#ffcf8a', w:256, h:64, size:34}, gx, 2.48, 2.0, 1.2, 0.3, 0);
    }
    // 계산대 + 점원
    curryTable(sc, 8.8, -2.6, 1.4, 2.8, 1.0, 0x5a3e2a, 0x2c1e14);
    box(sc, m(0x1a1d26), 8.8, 1.16, -3.3, 0.36, 0.3, 0.4);
    pl(sc, mb(0x8fe9ff), 8.6, 1.17, -3.3, 0.24, 0.2, Math.PI/2);
    for(let i=0;i<4;i++) box(sc, m([0xe63946,0x457b9d,0xffb703,0x90be6d][i]), 8.8, 1.1, -2.2 + i*0.22, 0.3, 0.1, 0.18, i*0.3);
    addNpc(sc, meta, 9.90, -2.6, -Math.PI/2, {kind:'woman', coat:0x4a3a2a, pants:0x1a1c26, shirt:0xffcf8a, hairStyle:'bob', hair:0x2a1c14});   // v51 — 계산대(충돌체 x≤9.5) 안에 0.05m 파고들던 점원을 뒤쪽 통로(x 9.90 · 여유 0.40m)로 미세 이동
    // 잡지 진열대 + 바닥 책더미 + 지구본
    box(sc, m(0x3a281a), 6.6, 0.5, 4.6, 2.2, 1.0, 0.5);
    for(let i=0;i<6;i++) box(sc, m([0xe63946,0x457b9d,0xffb703,0x90be6d,0xb197fc,0xff8fab][i]), 5.8 + i*0.32, 1.08, 4.45, 0.26, 0.36, 0.06, -0.2 + i*0.08);
    for(let i=0;i<5;i++) box(sc, m([0xe63946,0x457b9d,0xffb703,0x90be6d,0xb197fc][i]), 4.4, 0.08 + i*0.08, 1.2, 0.5, 0.08, 0.36, i*0.3);
    const globe = new THREE.Mesh(G.sphereLo, m(0x3a7a9a, 0x0a2230, 0.5)); globe.position.set(3.8, 1.08, -1.2); globe.scale.setScalar(0.2); sc.add(globe);
    cyl(sc, m(0x2a1c12), 3.8, 0.94, -1.2, 0.07, 0.16);
    addNpc(sc, meta, -4.6, 4.2, 2.2, {kind:'woman', coat:0x6a4a3a, pants:0x1f2430, hairStyle:'long', hair:0x241a15});
    meta.spots.push({x:0, z:3.7, r:1.7, label:'👀 베스트셀러 구경', action:'look'});
    // v48 — 충돌체: 독서 테이블 · 양면 책장 곤돌라 2 · 계산대 · 잡지 진열대 · 소파 · 뒷벽 책장 월
    colB(meta, 1.2, -1.2, 1.8, 0.9);
    colB(meta, -8.2, 2.0, 0.25, 1.75);
    colB(meta, -5.6, 2.0, 0.25, 1.75);
    colB(meta, 8.8, -2.6, 0.7, 1.4);
    colB(meta, 6.6, 4.6, 1.1, 0.25);
    colB(meta, 6.2, 2.4, 1.1, 0.45, -Math.PI/2);
    colB(meta, 0, -7.3, 9.4, 0.25);
    // v51 — 카메라 시선 장애물: 뒷벽 책장 월(높이 3.0m) 뒤로 카메라가 숨지 않게
    meta.camObs = [{t:'b', x:0, z:-7.3, hx:9.4, hz:0.25, ry:0}];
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
    // 인형뽑기 기계 2대
    clawMachine(sc, -7.6, 1.4, Math.PI/2, 0xff4d8d);
    clawMachine(sc, -7.6, 3.8, Math.PI/2, 0x5ce1e6);
    // 장난감 기차 테이블 (기차가 계속 달려요)
    table(sc, 6.2, 4.9, 0, 3.0, 1.6, 0.82, 0x4a3a5e, 0x241c30);
    const track = new THREE.Mesh(G.torus, m(0x3a3f4c)); track.position.set(6.2, 0.905, 4.9); track.rotation.x = Math.PI/2; track.scale.set(0.85, 0.85, 0.06); sc.add(track);
    const track2 = new THREE.Mesh(G.torus, m(0x8a6a4a)); track2.position.set(6.2, 0.91, 4.9); track2.rotation.x = Math.PI/2; track2.scale.set(0.7, 0.7, 0.05); sc.add(track2);
    const train = new THREE.Group(); sc.add(train);
    const eng = box(train, m(0xe63946, 0x3a0a0a, 0.3), 0, 0.12, 0, 0.26, 0.2, 0.34);
    box(train, m(0xffd166, 0x3a2a08, 0.3), 0, 0.25, -0.02, 0.16, 0.12, 0.16);
    const car1 = box(train, m(0x5ce1e6), 0, 0.08, 0.34, 0.2, 0.12, 0.24);
    const car2 = box(train, m(0xffd166), 0, 0.08, 0.62, 0.2, 0.12, 0.24);
    meta.tickers.push((dt, t)=>{
      const a = t*0.8;
      train.position.set(6.2 + Math.cos(a)*0.78, 0.9, 4.9 + Math.sin(a)*0.78);
      train.rotation.y = -a + Math.PI/2;
    });
    // 점원 + 손님
    addNpc(sc, meta, 6.2, 0.0, 0, {kind:'woman', coat:0xff7eb6, pants:0x2a2440, apron:0xffd166, cap:0xff4d8d, hairStyle:'bob', hair:0x241a15});
    addNpc(sc, meta, -4.2, 0.9, -2.2, {kind:'man', coat:0x3a6a9a, pants:0x1f2430, hairStyle:'fringe'});
    // 선물상자 더미 & 풍선
    for(let i=0;i<3;i++){
      const bxS = [0.7, 0.55, 0.45][i];
      box(sc, m([0xff4d6d, 0xffd166, 0x5ce1e6][i], 0x222222, 0.25), 8.2, bxS/2 + (i===2?0.55:0), -1.8 + (i===2?0.1:-1.2 + i*0.9), bxS, bxS, bxS, i*0.3);
      box(sc, m(0xffffff), 8.2, bxS/2 + (i===2?0.55:0), -1.8 + (i===2?0.1:-1.2 + i*0.9), bxS*1.02, bxS*0.14, bxS*1.02, i*0.3);
    }
    meta.spots.push({x:0, z:0.55, r:1.65, label:'👀 장난감 구경', action:'look'});
    // 🎮 오락실 미니게임 4종: 인형뽑기 2대(기존) + 사격 · 농구 · 라이딩 캐비닛 추가
    arcadeCab(sc, 2.2, -7.15, 0, '#ff4d6d', '사격', 'SHOOTING · 12/12 → ₩1M');
    arcadeCab(sc, 4.4, -7.15, 0, '#ff9f1c', '농구', 'BASKET · 30점 → ₩1M');
    arcadeCab(sc, 6.6, -7.15, 0, '#5ce1e6', '라이딩', 'RIDING · 무충돌 → ₩1M');
    meta.spots.push({x:-6.3, z:2.6, r:1.9, label:'🧸 인형뽑기 참여', action:'mg', game:'claw'});
    meta.spots.push({x:2.2, z:-6.0, r:1.45, label:'🎯 사격 게임 참여', action:'mg', game:'shoot'});
    meta.spots.push({x:4.4, z:-6.0, r:1.45, label:'🏀 농구 게임 참여', action:'mg', game:'basket'});
    meta.spots.push({x:6.6, z:-6.0, r:1.45, label:'🏍 라이딩 게임 참여', action:'mg', game:'ride'});
    // v48 — 충돌체: 대형 곰돌이 · 컬러 블록 · 장난감 선반 · 인형뽑기 2 · 테이블 2 · 아케이드 캐비닛 3
    colC(meta, 0, -2.4, 1.25);
    colB(meta, 5.8, -4.7, 1.55, 0.48);
    colB(meta, -5.2, -7.3, 3.25, 0.25);
    colB(meta, -7.6, 1.4, 0.75, 0.5, Math.PI/2);
    colB(meta, -7.6, 3.8, 0.75, 0.5, Math.PI/2);
    colB(meta, 6.2, 1.4, 1.5, 0.9);
    colB(meta, 6.2, 4.9, 1.5, 0.8);
    colB(meta, 2.2, -7.15, 0.78, 0.5);
    colB(meta, 4.4, -7.15, 0.78, 0.5);
    colB(meta, 6.6, -7.15, 0.78, 0.5);
    // v51 — 카메라 시선 장애물:대형 곰돌이(높이 3.1m)
    meta.camObs = [{x:0, z:-2.4, r:1.25}];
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
    // 바리스타 NPC + 에스프레소 머신 김
    addNpc(sc, meta, 0, -7.1, 0, {kind:'woman', coat:0x3a2a1e, pants:0x1c1a20, apron:0x6a4a30, cap:0x2a1c12, hairStyle:'bob', hair:0x2a1c14});
    box(sc, m(0xc8ccd8, 0x222222, 0.3), -1.6, 1.0, -6.55, 1.1, 0.9, 0.7);
    cyl(sc, m(0x2a2c36), -1.6, 1.5, -6.55, 0.16, 0.3);
    const cafeSteams = [];
    for(let i=0;i<4;i++){
      const s = SR.glowSprite(T.glow('#ffffff'), 0xffffff, 0.3, 0); s.position.set(-1.6 + U.rand(-0.2,0.2), 1.6, -6.3 + U.rand(-0.1,0.1)); sc.add(s);
      cafeSteams.push({s:s, off:U.rand(0,1), x:s.position.x, z:s.position.z});
    }
    meta.tickers.push((dt, t)=>{
      for(const s of cafeSteams){ const k = (t*0.5 + s.off)%1; s.s.position.y = 1.6 + k*1.1; s.s.scale.setScalar(0.3 + k*0.6); s.s.material.opacity = 0.3*(1-k); }
    });
    // 케이크 진열 쇼케이스
    displayCase(sc, 5.6, -5.8, 0, 2.4, 0.9, 0.95, [{t:'cake', c:0xffd6e0}, {t:'cake', c:0xfff0c8}, {t:'cake', c:0x8a5230}, {t:'cake', c:0xffb0c4}]);
    // 카운터 앞 바 스툴
    for(const sx of [-1.6, 0, 1.6]){ stool(sc, sx, -4.1, 0x5a3e2a); }
    addNpc(sc, meta, 1.9, -3.5, Math.PI, {kind:'woman', coat:0x8a4a6a, pants:0x1f2430, hairStyle:'long', hair:0x241a15});
    boardPlane(sc, 'CAFE 9F · FRESH BAKERY', {color:'#ffb86b', bg:'#1c1410', border:'#ffb86b', w:640, h:90, size:36}, -6.0, 3.6, -9.42, 4.6, 0.4, 0);
    meta.spots.push({x:0, z:2.0, r:1.75, label:'☕ 카페 메뉴 구경', action:'look'});
    // v48 — 충돌체: 카운터 · 케이크 쇼케이스 · 라운드 테이블 4
    colB(meta, 0, -5.6, 4.0, 0.75);
    colB(meta, 5.6, -5.8, 1.2, 0.45);
    for(const t of [[-5.4, -1.2], [5.4, -1.2], [-5.4, 2.6], [5.4, 2.6]]) colC(meta, t[0], t[1], 0.85);
    meta.dock = {kind:'cafe'};
  }
  else if(kind === 'cinema'){
    meta.spawn = {x:0, z:6.6, yaw:Math.PI};
    // 스크린 + 붉은 커튼 + 무대
    const cv = T.cnv(640, 360);
    I.film.cv = cv.c; I.film.cx = cv.x;
    T.drawFilm(cv.x, 640, 360, 0, D.cinema.dur);
    const tex = T.tex(cv.c); I.film.tex = tex;
    const scrMat = new THREE.MeshBasicMaterial({map:tex, toneMapped:false, fog:false});
    I.film.mat = scrMat;
    const scr = new THREE.Mesh(G.plane, scrMat); scr.position.set(0, 3.3, -d/2 + 0.32); scr.scale.set(7.3, 4.1, 1); sc.add(scr);
    box(sc, m(0x08090f), 0, 3.3, -d/2 + 0.18, 7.9, 4.6, 0.2);
    box(sc, mb(0x2a0d18), 0, 1.0, -d/2 + 0.35, 8.2, 0.5, 0.8);
    for(const sx of [-4.25, 4.25]){
      box(sc, m(0x5a0d1c, 0x1a0508, 0.5), sx, 3.3, -d/2 + 0.42, 0.8, 4.4, 0.1);
      box(sc, m(0x3a0812, 0x100306, 0.5), sx + (sx>0?0.34:-0.34), 3.3, -d/2 + 0.45, 0.4, 4.2, 0.08);
    }
    // 계단식 좌석 5열 (뒤로 갈수록 한 단씩 높아짐 · 가운데 통로 비움 · 통로 미등)
    const rowZ = [-5.2, -3.7, -2.2, -0.7, 0.8];
    const seatM = m(0x7a1f30), seatB = m(0x3a0d16), stepM = m(0x241018, 0x0a0408, 0.45);
    for(let r=0;r<5;r++){
      const tier = r*0.16, z = rowZ[r];
      box(sc, stepM, 0, Math.max(0.04, tier)/2, z + 0.05, 9.6, Math.max(0.04, tier), 1.5);
      box(sc, mb(0x5a2030), 0, tier + 0.035, z + 0.79, 9.6, 0.045, 0.06);
      for(const side of [-1, 1]){
        glow(sc, '#ffb86b', side*1.16, tier + 0.16, z + 0.66, 0.45, 0.6);
        for(let k=0;k<3;k++){
          const x = side * (1.6 + k*1.05);
          box(sc, seatM, x, tier + 0.52, z, 0.86, 0.22, 0.8);
          box(sc, seatB, x, tier + 0.88, z - 0.34, 0.86, 0.72, 0.16);
          box(sc, seatM, x, tier + 0.72, z + 0.3, 0.86, 0.5, 0.12);
          box(sc, m(0x11131a), x + 0.46, tier + 0.66, z, 0.06, 0.1, 0.66);
          box(sc, mb(0x8a929e), x + 0.46, tier + 0.73, z + 0.22, 0.09, 0.08, 0.09);
        }
      }
    }
    // 벽 조명
    for(let i=0;i<5;i++){
      glow(sc, '#ff6b8a', -w/2+0.2, 2.4, -5 + i*2.8, 0.9, 0.55);
      glow(sc, '#ff6b8a', w/2-0.2, 2.4, -5 + i*2.8, 0.9, 0.55);
    }
    neon(sc, 'CINEMA 10F', '#ff4d6d', w/2 - 0.1 + 0.01, 4.9, 2.6, 2.4, 1.1, -Math.PI/2);
    boardPlane(sc, '🎬 크리스마스의 서울 · 상영 중', {color:'#ffd166', bg:'#120a12', w:768, h:96, size:40}, -w/2 + 0.12, 4.4, 1.2, 5.4, 0.62, Math.PI/2);
    // 상영관 입장 로프 (가운데 통로는 열어둠)
    for(const sx of [-1, 1]){
      for(const px of [1.3, 4.5]) {
        cyl(sc, m(0xc9a227, 0x5a4210, 0.4), sx*px, 0.48, 2.05, 0.06, 0.96);
        sph(sc, mb(0xffd166), sx*px, 1.0, 2.05, 0.075);
      }
      box(sc, m(0x8a1f30, 0x2a0810, 0.4), sx*2.9, 0.86, 2.05, 3.15, 0.06, 0.06);
    }
    // 매표소
    curryTable(sc, -5.6, 5.6, 3.2, 1.0, 1.0, 0x2a1420, 0x160b12);
    box(sc, m(0x1a1d26), -6.3, 1.16, 5.55, 0.42, 0.28, 0.3);
    pl(sc, mb(0xffb86b), -6.3, 1.17, 5.39, 0.32, 0.18, 0);
    for(let i=0;i<3;i++) box(sc, m([0xffd166,0xff4d6d,0x5ce1e6][i]), -5.0 + i*0.34, 1.1, 5.55, 0.26, 0.14, 0.2, i*0.2);
    boardPlane(sc, '🎟️ TICKETS · 매표소', {color:'#ffd166', bg:'#1c0d14', border:'#ff4d6d', w:640, h:96, size:38, glow:8}, -5.6, 2.75, 5.64, 3.0, 0.46, 0);
    addNpc(sc, meta, -5.6, 6.65, Math.PI, {kind:'woman', coat:0x3a1420, pants:0x1a1c26, shirt:0xff4d6d, cap:0xff4d6d, hairStyle:'bob', hair:0x241a15});
    // 팝콘 매점 + 팝콘 머신 + 점원
    curryTable(sc, 5.2, 5.6, 3.2, 1.0, 1.0, 0xd8b25a, 0x7a1f2e);
    box(sc, m(0xff4d6d, 0x3a0a12, 0.3), 4.3, 1.28, 5.82, 0.9, 0.42, 0.5);
    box(sc, new THREE.MeshBasicMaterial({color:0xcfe8ff, transparent:true, opacity:0.14, depthWrite:false}), 4.3, 1.76, 5.82, 0.78, 0.52, 0.42);
    for(let i=0;i<12;i++) sph(sc, m(0xffe066, 0x6a5410, 0.45), 4.0 + (i%4)*0.2, 1.58 + Math.floor(i/4)*0.13, 5.74 + (i%2)*0.16, 0.085, 0.08);
    box(sc, m(0xffffff), 4.3, 2.05, 5.82, 0.94, 0.07, 0.54);
    for(let i=0;i<4;i++){ cyl(sc, m([0xff4d6d,0x5ce1e6,0xffd166,0x5ee6a8][i]), 5.55 + i*0.28, 1.22, 5.6, 0.09, 0.3); cyl(sc, m(0xf2f2f2), 5.55 + i*0.28, 1.38, 5.6, 0.095, 0.03); }
    glow(sc, '#ffd166', 4.3, 1.8, 5.5, 2.0, 0.45);
    boardPlane(sc, '🍿 POPCORN 5,000 · COLA 3,000', {color:'#ffe2a8', bg:'#1c0d14', border:'#ffd166', w:768, h:96, size:36, glow:8}, 5.2, 2.75, 5.64, 3.2, 0.46, 0);
    addNpc(sc, meta, 5.2, 6.65, Math.PI, {kind:'woman', coat:0x7a1f2e, pants:0x1a1c26, apron:0xff4d6d, cap:0xff4d6d, hairStyle:'bob', hair:0x241a15});
    // 대기 포스터 월 (오른쪽 벽)
    const posterData = [
      ['크리스마스\n의 서울', 'NOW SHOWING', '#1b1440', '#ffd166'],
      ['한강의\n밤', 'COMING SOON', '#0e1c38', '#8fd3ff'],
      ['명동\n연가', '12.24 개봉', '#3a1220', '#ff8fb0']
    ];
    for(let i=0;i<3;i++){
      const pz = 2.6 + i*2.1;
      box(sc, m(0x1a141c), w/2 - 0.04, 2.3, pz, 0.08, 2.3, 1.7);
      texPlane(sc, T.poster(posterData[i][0], posterData[i][1], posterData[i][2], posterData[i][3]), w/2 - 0.1, 2.3, pz, 1.4, 2.0, -Math.PI/2);
      glow(sc, '#ffe2a8', w/2 - 0.3, 2.7, pz, 1.9, 0.22);
    }
    // 좌석 착석 스팟 · 매표소 스팟 · 팝콘 스팟
    meta.spots.push({x:0, z:2.45, r:1.35, label:'🎬 좌석에 앉아 관람', action:'film'});
    meta.spots.push({x:-5.6, z:4.35, r:1.5, label:'🎟️ 매표하기', action:'film'});
    meta.spots.push({x:5.2, z:4.35, r:1.5, label:'🍿 팝콘 사기', action:'snack'});
    // v48 — 충돌체: 계단식 좌석 좌/우 블록(가운데 통로 비움) · 입장 로프 2 · 매표소 · 팝콘 매점
    colB(meta, -2.65, -2.23, 1.5, 3.40);
    colB(meta, 2.65, -2.23, 1.5, 3.40);
    colB(meta, -2.9, 2.05, 1.6, 0.06);
    colB(meta, 2.9, 2.05, 1.6, 0.06);
    colB(meta, -5.6, 5.6, 1.6, 0.5);
    colB(meta, 5.2, 5.6, 1.6, 0.5);
    meta.dock = {kind:'cinema'};
    // 상영 상태
    I.film.on = false; I.film.t = 0; I.film.dur = D.cinema.dur; I.film.last = -1;
    meta.film = {setDim:(dim)=>{
      R.amb.intensity = dim ? 0.035 : 0.26;
      R.hemi.intensity = dim ? 0.04 : 0.26;
      R.p1.intensity = dim ? 0.06 : 0.6;
      R.p2.intensity = dim ? 0.05 : 0.42;
      scrMat.color.set(dim ? 0xffffff : 0x8a8a96);
    }};
    meta.update = (dt, t, now)=>{
      if(I.film.on){
        const fr = Math.floor(I.film.t * 10);
        if(fr !== I.film.last){
          I.film.last = fr;
          T.drawFilm(I.film.cx, 640, 360, I.film.t, I.film.dur);
          I.film.tex.needsUpdate = true;
        }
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
    // 테이블 촛불 + 와인잔
    for(const t of tp){
      cyl(sc, m(0xfff2cc, 0x6a4a18, 0.4), t[0] + 0.46, 0.92, t[1] - 0.36, 0.03, 0.16);
      glow(sc, '#ffcf8a', t[0] + 0.46, 1.04, t[1] - 0.36, 0.7, 0.55);
      cyl(sc, m(0xdfe8ff, 0x222a3a, 0.4), t[0] - 0.42, 0.92, t[1] + 0.3, 0.045, 0.18);
    }
    // 오픈 키친 (오른쪽 갠드라이 닝) + 셰프 NPC
    curryTable(sc, 8.6, -2.6, 1.7, 6.4, 1.0, 0x8a8f9c, 0x2a1c1c);
    box(sc, m(0x101218, 0x06060a, 0.4), 8.6, 1.1, -3.0, 1.2, 0.12, 1.6);
    for(let i=0;i<3;i++){ cyl(sc, m(0x2a2c36), 8.2, 1.2, -3.6 + i*0.6, 0.2, 0.06); glow(sc, '#ff7a45', 8.2, 1.28, -3.6 + i*0.6, 0.7, 0.5); }
    cyl(sc, m(0x2a2c36), 8.9, 1.18, -0.6, 0.28, 0.14);
    box(sc, m(0x5a4230), 8.9, 1.26, -0.6, 0.5, 0.06, 0.08);
    box(sc, m(0x1a1414), 10.86, 2.1, -2.6, 0.1, 1.6, 5.2);
    for(let i=0;i<6;i++){ cyl(sc, m([0x8a5a2a, 0x3a3f4c, 0x7a2a1a][i%3], 0x222222, 0.3), 10.78, 2.2, -4.8 + i*0.86, 0.19, 0.12, 0, Math.PI/2); }
    addNpc(sc, meta, 9.9, -2.2, -Math.PI/2, {kind:'man', coat:0xf2f2ee, pants:0x1a1c26, shirt:0xdfe8f2, chefHat:true, hairStyle:'fringe'});
    const kitchenSteams = [];
    for(let i=0;i<5;i++){
      const s = SR.glowSprite(T.glow('#ffffff'), 0xffffff, 0.35, 0); s.position.set(8.2 + U.rand(-0.3,0.3), 1.3, -3.3 + U.rand(-0.5,0.5)); sc.add(s);
      kitchenSteams.push({s:s, off:U.rand(0,1), x:s.position.x, z:s.position.z});
    }
    meta.tickers.push((dt, t)=>{
      for(const s of kitchenSteams){ const k = (t*0.6 + s.off)%1; s.s.position.y = 1.3 + k*1.5; s.s.scale.setScalar(0.3 + k*0.9); s.s.material.opacity = 0.28*(1-k); }
    });
    boardPlane(sc, 'OPEN KITCHEN · CHEF\'S TABLE', {color:'#ffb454', bg:'#1c1010', border:'#ffb454', w:768, h:92, size:36}, 8.6, 3.2, -5.9, 4.2, 0.46, 0);
    addNpc(sc, meta, 3.4, 4.4, 2.6, {kind:'woman', coat:0x6a2a3a, pants:0x1f2430, hairStyle:'long', hair:0x241a15});
    meta.spots.push({x:0, z:2.6, r:1.7, label:'👀 레스토랑 구경', action:'look'});
    // v48 — 충돌체: 바 카운터 · 테이블 5 · 오픈 키친
    colB(meta, 0, -6.4, 4.5, 0.65);
    for(const t of [[-5.2, -0.6], [0, -1.4], [5.2, -0.6], [-5.2, 2.8], [5.2, 2.8]]) colC(meta, t[0], t[1], 0.9);
    colB(meta, 8.6, -2.6, 0.85, 3.2);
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
    // 홀컵 기 + 깃발
    cyl(sc, SR.matStd(0xdfe3ea, 0.3, 0.8), 3.6, 0.5, -2.6, 0.02, 1.0);
    bx(sc, mb(0xff4d6d), 3.82, 0.9, -2.6, 0.4, 0.24, 0.03);
    glow(sc, '#7dffb0', 3.6, 0.5, -2.6, 1.2, 0.35);
    // 프로숍 카운터 + 점원
    curryTable(sc, -8.2, 4.6, 2.8, 1.0, 1.0, 0x243a30, 0x121e18);
    box(sc, m(0x1a1d26), -7.6, 1.16, 4.55, 0.42, 0.28, 0.3);
    pl(sc, mb(0x7dffb0), -7.6, 1.17, 4.39, 0.32, 0.18, 0);
    for(let i=0;i<3;i++) sph(sc, m(0xffffff, 0x222222, 0.3), -8.7 + i*0.32, 1.12, 4.55, 0.1, 0.1);
    addNpc(sc, meta, -8.2, 5.55, Math.PI, {kind:'man', coat:0x1f4a36, pants:0x16202c, shirt:0xf2f2ee, cap:0x142a20, hairStyle:'fringe'});
    // 러닝머신 2대 (오른쪽 벽)
    for(const tz of [0.9, 3.3]){
      box(sc, m(0x20242e), 8.9, 0.12, tz, 0.95, 0.24, 1.9);
      box(sc, m(0x11131a), 8.9, 0.255, tz, 0.75, 0.03, 1.6);
      box(sc, m(0x2a2e3a), 8.9, 0.75, tz - 0.85, 0.9, 1.2, 0.1);
      pl(sc, mb(0x7dffb0), 8.9, 1.05, tz - 0.79, 0.44, 0.26, 0);
      for(const sx of [-0.4, 0.4]) bx(sc, m(0xc8ccd8, 0x222222, 0.3), 8.9 + sx, 0.9, tz + 0.35, 0.045, 0.06, 0.9);
    }
    // 덤벨 랙
    box(sc, m(0x1a2420), 8.2, 0.45, -6.6, 2.0, 0.9, 0.6);
    for(let i=0;i<5;i++){
      cyl(sc, m(0x2a2e3a), 7.45 + i*0.36, 0.96, -6.6, 0.09, 0.28, 0, Math.PI/2);
      cyl(sc, m([0xff4d6d,0xffd166,0x5ce1e6,0x5ee6a8,0xb197fc][i]), 7.45 + i*0.36, 0.96, -6.6, 0.12, 0.06, 0, Math.PI/2);
    }
    // 골프채 거치대
    for(let i=0;i<4;i++) cyl(sc, m(0xcfd6e4, 0x222222, 0.3), 3.0 + i*0.14, 1.0, 3.9, 0.018, 1.3, 0, (i-1.5)*0.05);
    addNpc(sc, meta, 2.4, 1.2, 2.4, {kind:'woman', coat:0x7dffb0, pants:0x1a1c26, hairStyle:'long', hair:0x241a15});
    meta.spots.push({x:0, z:0.4, r:1.7, label:'👀 스포츠 매장 구경', action:'look'});
    // v48 — 충돌체: 진열 테이블 · 러닝머신 2 · 덤벨 랙 · 프로숍 카운터
    colB(meta, 0.6, 2.6, 1.8, 0.8);
    colB(meta, 8.9, 0.9, 0.48, 0.95);
    colB(meta, 8.9, 3.3, 0.48, 0.95);
    colB(meta, 8.2, -6.6, 1.0, 0.3);
    colB(meta, -8.2, 4.6, 1.4, 0.5);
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
    // 유리 난간 (통창 앞)
    for(let i=-5;i<=5;i++){
      cyl(sc, SR.matStd(0xb8bec8, 0.3, 0.85), i*1.85, 0.55, -7.9, 0.035, 1.1);
    }
    box(sc, SR.matStd(0xb8bec8, 0.3, 0.85), 0, 1.1, -7.9, 18.7, 0.05, 0.06);
    box(sc, SR.matStd(0xb8bec8, 0.3, 0.85), 0, 0.55, -7.9, 18.7, 0.03, 0.04);
    const railGlass = new THREE.MeshBasicMaterial({color:0x9fc8ff, transparent:true, opacity:0.1, depthWrite:false, side:THREE.DoubleSide, fog:false});
    box(sc, railGlass, 0, 0.56, -7.9, 18.6, 0.95, 0.02);
    // 추가 망원경 (외각 2대)
    for(const tx0 of [-7.6, 7.6]){
      cyl(sc, m(0x2a2e3a), tx0, 0.7, -5.2, 0.04, 1.4);
      cyl(sc, m(0xdfe3ea), tx0, 1.65, -5.1, 0.13, 1.5, 1.05);
      cyl(sc, m(0x1a1d26), tx0, 2.28, -4.52, 0.16, 0.22, 1.05);
      glow(sc, '#8fd3ff', tx0, 2.2, -4.5, 0.9, 0.4);
    }
    // 카페 테이블 4개 + 촛불
    for(const t of [[-6.9, 1.6], [6.9, 1.6], [-6.9, 5.1], [6.9, 5.1]]){
      roundTable(sc, t[0], t[1], 0.68, 0.76, 0x2a3040);
      cyl(sc, m(0xffe2b0, 0x6a4a18, 0.4), t[0], 0.87, t[1], 0.07, 0.14);
      glow(sc, '#ffd9a0', t[0], 0.98, t[1], 1.2, 0.5);
      stool(sc, t[0] - 0.95, t[1], 0x2a3550); stool(sc, t[0] + 0.95, t[1], 0x2a3550);
    }
    // 별이 반짝이는 천장
    for(let i=0;i<26;i++){
      const st = SR.glowSprite(T.glow('#cfe4ff'), 0xcfe4ff, 0.42 + (i%3)*0.12, 0.55);
      st.position.set(-9 + (i*3.7)%18, 4.15, -7 + (i*5.3)%14); sc.add(st);
    }
    addNpc(sc, meta, -7.4, -3.0, 2.5, {kind:'woman', coat:0x3a4a6a, pants:0x1a1c26, hairStyle:'long', hair:0x241a15});
    meta.spots.push({x:4.5, z:-3.9, r:1.7, label:'🔭 망원경으로 야경 보기', action:'look'});
    // v48 — 충돌체: 소파 벤치 · 카페 테이블 4 · 망원경 4 · 유리 난간(벽까지 막아 뒤쪽 포켓 방지)
    colB(meta, 0, -3.6, 1.7, 0.45);
    for(const t of [[-6.9, 1.6], [6.9, 1.6], [-6.9, 5.1], [6.9, 5.1]]) colC(meta, t[0], t[1], 0.68);
    for(const tx0 of [-4.5, 4.5, -7.6, 7.6]) colC(meta, tx0, -5.2, 0.28);
    colB(meta, 0, -7.9, 10.3, 0.08);
    meta.dock = {kind:'observatory'};
  }

  // 티커(점원·회전 진열·기차 등) + 기존 update 래핑
  const baseUpd = meta.update;
  meta.update = function(dt, t, now){
    for(const f of meta.tickers) f(dt, t, now);
    if(baseUpd) baseUpd(dt, t, now);
  };
  return meta;
}

/* ============================================================
   명동칼국수 식당 (테이블 6개 · 종업원 서빙 · 식사)
   ============================================================ */
function buildRestaurant(){
  const sc = new THREE.Scene();
  const w=14, d=11, h=3.5;
  const R = makeRoom(sc, {w:w, d:d, h:h, floor:0x4f3320, wall:0xbfa982, accent:'#ffb454', bright:0.74, light:0xffd29a, gloss:0.65, metal:0.05, ceil:0x2a1e16, ceilLight:true});
  const meta = {key:'restaurant', type:'restaurant', kind:'restaurant', scene:sc, w:w, d:d, h:h,
    bounds:{x1:-w/2+0.7, x2:w/2-0.7, z1:-d/2+0.9, z2:d/2-0.6},
    spawn:{x:0, z:2.2, yaw:Math.PI}, spots:[{x:0, z:-3.05, r:1.5, label:'🍜 카운터 주문', action:'dock'}],
    dock:{kind:'restaurant'}, shop:{label:'🍜 메뉴 보기', action:'dock'}, exit:{x:-24, z:-10.6, yaw:0},
    title:'🍜 명동칼국수', update:null, tickers:[], tables:[], waiter:null};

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
  boardPlane(sc, '칼국수 10,000 · 비빔국수 9,000 · 만두 8,000 · 특식 16,000', {color:'#ffe2b0', bg:'#23140c', w:1024, h:120, size:36}, 0, 3.0, -d/2 + 0.08, 9.0, 0.68, 0);
  neon(sc, '명동칼국수', '#ffb454', -4.6, 2.65, -d/2 + 0.07, 4.4, 0.95, 0, {sub:'SINCE 1966', tw:512, th:128, size:84});
  // 종업원 NPC (앞치마 + 쟁반)
  const waiter = SR.Actors.buildPerson({kind:'woman', coat:0xf2ede4, pants:0x1c1e28, apron:0xb23a2e, shirt:0xf2ede4, hair:0x241a15, hairStyle:'bob', tray:true});
  waiter.position.set(0, 0, -3.4); waiter.rotation.y = 0; sc.add(waiter);
  (meta.npcs || (meta.npcs = [])).push({x:0, z:-3.4, ry:0, role:'waiter'});   // v51 — 종업원도 NPC 감사 대상에 포함(대기 위치 여유 0.30m)
  const wr = waiter.userData.refs;
  const W = meta.waiter = {g:waiter, r:wr, state:'idle', path:[], pi:0, t:0, dish:null};
  // 테이블 6개 + 의자 + 서빙 그릇 세트 + 스팟
  const tableSpecs = [
    {x:-2.55, z:1.1, side:1}, {x:2.55, z:1.1, side:-1},
    {x:-2.55, z:-1.9, side:1}, {x:2.55, z:-1.9, side:-1},
    {x:-4.9, z:2.95, side:1}, {x:4.9, z:2.95, side:-1}
  ];
  for(const ts of tableSpecs){
    roundTable(sc, ts.x, ts.z, 0.82, 0.76, 0x6e4a2e);
    cyl(sc, m(0xf2ece0), ts.x + 0.5, 0.86, ts.z - 0.24, 0.085, 0.14);
    cyl(sc, m(0x8a5230), ts.x + 0.56, 0.9, ts.z + 0.26, 0.05, 0.16);
    cyl(sc, m(0x2a1c10), ts.x + 0.56, 0.99, ts.z + 0.26, 0.025, 0.04);
    const seatX = ts.x + ts.side * 1.05;
    const seatYaw = ts.side > 0 ? -Math.PI/2 : Math.PI/2;
    chair(sc, seatX, ts.z, seatYaw, 0x6b4a2e);
    chair(sc, ts.x - ts.side * 1.05, ts.z, -seatYaw, 0x6b4a2e);
    const dish = buildDish(sc, ts.x, ts.z);
    meta.tables.push({x:ts.x, z:ts.z, seatX:seatX, seatZ:ts.z, seatYaw:seatYaw, dish:dish});
    meta.spots.push({x:ts.x, z:ts.z, r:1.2, label:'🪑 앉아서 주문하기', action:'sit', table:meta.tables.length-1});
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
  // 다른 손님 1명 (창가 자리 대기)
  addNpc(sc, meta, 4.6, 1.1, -1.8, {kind:'man', coat:0x3a4a6a, pants:0x1f2430, hairStyle:'fringe'});

  function updateWaiter(dt, t){
    waiter.userData.animate(dt, t);
    const st = W.state;
    if(st === 'idle'){
      wr.arms[0].rotation.x = 0.03; wr.arms[1].rotation.x = 0.03;
      wr.arms[0].rotation.z = 0.07; wr.arms[1].rotation.z = -0.07;
      wr.tray.visible = false; return;
    }
    if(st === 'toTable' || st === 'back'){
      const target = W.path[W.pi];
      if(!target){ W.state = st === 'toTable' ? 'serving' : 'idle'; return; }
      const dx = target.x - waiter.position.x, dz = target.z - waiter.position.z;
      const dd = Math.hypot(dx, dz);
      const sp = st === 'back' ? 2.1 : 1.55;
      if(dd < 0.08){
        W.pi++;
        if(W.pi >= W.path.length){
          if(st === 'toTable'){ W.state = 'serving'; W.t = 0; waiter.rotation.y = Math.PI; }
          else { W.state = 'idle'; waiter.position.set(0, 0, -3.4); waiter.rotation.y = 0; }
        }
      } else {
        const ux = dx/dd, uz = dz/dd;
        waiter.position.x += ux*sp*dt; waiter.position.z += uz*sp*dt;
        waiter.rotation.y = U.dampAngle(waiter.rotation.y, Math.atan2(ux, uz), 10, dt);
        const ph = Math.sin(t*10)*0.04;
        wr.torso.position.y = 1.16 + Math.abs(Math.sin(t*9))*0.025;
        wr.arms[0].rotation.x = -1.22 + ph; wr.arms[1].rotation.x = -1.22 - ph;
        wr.arms[0].rotation.z = 0.14; wr.arms[1].rotation.z = -0.14;
        wr.tray.visible = (st === 'toTable');
      }
    } else if(st === 'serving'){
      W.t += dt;
      wr.tray.visible = W.t < 0.3;
      const k = Math.sin(U.clamp(W.t/0.6, 0, 1) * Math.PI);
      wr.arms[0].rotation.x = -1.22 - k*0.35; wr.arms[1].rotation.x = -1.22 - k*0.35;
      if(W.t >= 0.45 && W.dish){ W.dish.g.visible = true; }
      if(W.t >= 0.75){
        W.state = 'back'; W.pi = 0;
        W.path = [{x:0, z:waiter.position.z}, {x:0, z:-3.4}];
        wr.tray.visible = false;
      }
    }
  }

  meta.update = (dt, t)=>{
    for(const s of steams){
      const k = (t*s.sp + s.off) % 1;
      s.s.position.y = 1.95 + k*1.3;
      s.s.position.x = s.base + Math.sin(t*1.2 + s.off*6)*0.18;
      s.s.scale.setScalar(0.35 + k*0.9);
      s.s.material.opacity = 0.26 * (1-k);
    }
    for(const tb of meta.tables){
      const ds = tb.dish;
      if(!ds.g.visible) continue;
      for(const s of ds.steams){
        const k = (t*0.6 + s.off) % 1;
        s.s.position.y = 0.16 + k*0.72;
        s.s.position.x = s.x + Math.sin(t*1.2 + s.off*5)*0.06;
        s.s.scale.setScalar(0.16 + k*0.44);
        s.s.material.opacity = 0.26 * (1-k);
      }
    }
    for(const f of meta.tickers) f(dt, t);
    updateWaiter(dt, t);
  };
  // v48 — 충돌체: 카운터 · 라운드 테이블 6(반경 0.78 — 앉기 스팟 r1.2 안에서 닿도록) 
  colB(meta, 0, -4.3, 4.8, 0.6);
  for(const tb of meta.tables) colC(meta, tb.x, tb.z, 0.78);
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
    spawn:{x:0, z:1.6, yaw:Math.PI}, spots:[{x:2, z:-0.6, r:2.1, label:'🏠 매물 목록', action:'homes'}],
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
  // v48 — 충돌체: 상담 책상 · 소파 · 라운드 탁자 · 서류 캐비닛 2
  colB(meta, 2.6, -1.4, 1.6, 0.7);
  colB(meta, -4.0, 1.6, 1.3, 0.45, Math.PI);
  colC(meta, -4.0, 2.3, 0.55);
  colB(meta, 5.0, -3.75, 0.45, 1.0);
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
    // v48 — 충돌체: 침대 · 책상 · 미니 냉장고
    colB(meta, -1.35, -0.5, 0.54, 1.06);
    colB(meta, 1.3, -1.85, 0.55, 0.28);
    colB(meta, 1.75, 1.3, 0.28, 0.28);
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
    // v48 — 충돌체: 침대 · 간이 주방 냉장고 · 책상 · TV 장
    colB(meta, -2.2, -1.1, 0.72, 1.03);
    colB(meta, 2.55, -2.0, 0.30, 0.30);
    colB(meta, 2.4, 0.9, 0.85, 0.33);
    colB(meta, -2.3, 1.6, 0.75, 0.23);
    colC(meta, 2.4, 1.7, 0.28);   // v79 — 책상 의자 충돌체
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
    // v48 — 충돌체: 침대 · 소파 · 라운드 테이블 · 주방 아일랜드 · 책상
    colB(meta, -3.1, -1.0, 0.82, 1.07);
    colB(meta, -2.6, 2.0, 1.2, 0.45, Math.PI);
    colC(meta, -2.6, 1.2, 0.5);
    colB(meta, 3.3, -2.2, 0.9, 0.45);
    colB(meta, 3.4, 1.9, 0.9, 0.33);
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
    // v48 — 충돌체: L 소파 2 · 라운드 테이블 · 다이닝 테이블 · TV 선반 · 책장 · 침대
    colB(meta, -2.8, -1.4, 1.7, 0.45);
    colB(meta, -4.5, 0.3, 1.2, 0.45, Math.PI/2);
    colC(meta, -2.6, 0.2, 0.75);
    colB(meta, 3.6, 0.6, 1.1, 0.55, 90);
    colB(meta, 5.6, 2.6, 0.25, 1.2);
    colB(meta, -5.4, 2.6, 0.25, 1.1);
    colB(meta, 1.5, 2.95, 0.87, 1.07);
    // v79 — 다이닝 의자 2 · 협탁 충돌체 보강
    colC(meta, 2.3, 0.6, 0.28);
    colC(meta, 4.9, 0.6, 0.28);
    colB(meta, 2.62, 3.62, 0.23, 0.22);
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
    // v48 — 충돌체: 그랜드 피아노 · 소파 2 · 라운드 테이블 · 바 카운터 · 자쿠지 · 침대
    colB(meta, -3.6, -0.8, 1.1, 0.75, 0.3);
    colB(meta, 2.2, 1.4, 1.8, 0.45, Math.PI);
    colB(meta, 4.8, 2.6, 1.1, 0.45, -Math.PI/2);
    colC(meta, 2.2, 2.6, 0.85);
    colB(meta, -5.4, 3.2, 1.5, 0.45);
    colC(meta, 4.8, -3.0, 1.15);
    colB(meta, -2.0, 3.25, 1.0, 1.08, Math.PI);
    // v79 — 피아노 스툴 · 협탁 충돌체 보강
    colC(meta, -2.2, 0.4, 0.28);
    colB(meta, -0.72, 4.15, 0.25, 0.22);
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
  decorateHome(meta);
  return meta;
}

/* ---------- 인형뽑기 경품 가구를 내 집에 실제 배치 ---------- */
const HOME_FUR_ANCHORS = {
  goshiwon:[{x:-1.55,z:1.6,s:0.5,ry:0.3},{x:0.55,z:1.7,s:0.46,ry:0.5},{x:1.7,z:0.35,s:0.46,ry:-0.6},{x:-0.55,z:-1.6,s:0.46,ry:0.1},{x:0.4,z:-0.85,s:0.44,ry:0.2},{x:1.7,z:-1.0,s:0.46,ry:-0.3}],
  oneroom:[{x:0.35,z:-2.1,s:0.72,ry:0.2},{x:-0.4,z:1.85,s:0.72,ry:0.4},{x:1.0,z:2.05,s:0.72,ry:-0.4},{x:0.9,z:-0.8,s:0.7,ry:0.1},{x:-3.0,z:0.5,s:0.7,ry:0.5},{x:3.0,z:-0.7,s:0.7,ry:-0.5}],
  officetel:[{x:0.8,z:-0.9,s:0.85,ry:0.2},{x:1.2,z:1.2,s:0.85,ry:-0.3},{x:-0.2,z:2.55,s:0.85,ry:0.1},{x:1.3,z:-2.5,s:0.85,ry:0.4},{x:4.0,z:-0.5,s:0.85,ry:-0.5},{x:-4.2,z:0.4,s:0.85,ry:0.5}],
  banpo:[{x:0.3,z:-0.7,s:1.0,ry:0.2},{x:1.5,z:2.0,s:1.0,ry:-0.4},{x:-1.0,z:2.6,s:1.0,ry:0.3},{x:0.7,z:-2.6,s:1.0,ry:0.1},{x:5.6,z:-1.4,s:1.0,ry:-0.5},{x:5.5,z:-0.1,s:1.0,ry:-0.6}],
  trimage:[{x:0.7,z:-2.1,s:1.1,ry:0.2},{x:0.8,z:2.3,s:1.1,ry:-0.3},{x:3.2,z:-1.2,s:1.1,ry:0.4},{x:1.6,z:3.6,s:1.1,ry:-0.2},{x:6.3,z:-1.0,s:1.1,ry:-0.5},{x:6.5,z:1.5,s:1.1,ry:-0.6}]
};
function decorateHome(meta){
  if(!meta || meta.type !== 'home') return;
  const ST = SR.G; if(!ST) return;
  // 🎒 내 보관함의 '집에 배치하기' 상태(G.furnPlaced)를 반영 — 미배치 가구는 집에서 치움
  const owned = Array.isArray(ST.furnPlaced) ? ST.furnPlaced : (ST.furniture || []);
  const anchors = HOME_FUR_ANCHORS[meta.homeId] || HOME_FUR_ANCHORS.oneroom;
  meta._fur = meta._fur || {};
  for(const fid in meta._fur){
    if(!owned.includes(fid)){ meta.scene.remove(meta._fur[fid]); delete meta._fur[fid]; }
  }
  for(const fid of owned){
    if(meta._fur[fid]) continue;
    const f = D.furniture.find(x=>x.id===fid); if(!f) continue;
    const a = anchors[D.furniture.indexOf(f) % anchors.length];
    const g = SR.Actors.buildFurniture(f, a.s || 1);
    g.position.set(a.x, 0.02, a.z); g.rotation.y = a.ry || 0;
    meta.scene.add(g); meta._fur[fid] = g;
  }
  meta.furCols = furCollidersFor(meta);   // v79 — 배치된 가구 최소 충돌체(치우면 즉시 빠짐 · 러그는 밟고 다니는 평면이라 제외)
}
/* v79 — 배치 가구(인형뽑기 경품 6종) 최소 충돌체 — 원형(neon·bear·plant·chair) · 회전 박스(juke) · rug 0 */
function furCollidersFor(meta){
  const ST = SR.G; const out = [];
  if(!ST || !meta || meta.type !== 'home') return out;
  const owned = Array.isArray(ST.furnPlaced) ? ST.furnPlaced : (ST.furniture || []);
  const anchors = HOME_FUR_ANCHORS[meta.homeId] || HOME_FUR_ANCHORS.oneroom;
  for(const fid of owned){
    if(!meta._fur || !meta._fur[fid]) continue;
    const f = D.furniture.find(x=>x.id===fid); if(!f) continue;
    const a = anchors[D.furniture.indexOf(f) % anchors.length];
    const s = a.s || 1, kind = f.kind;
    if(FUR_BOX[kind]){
      const ry = a.ry || 0;
      out.push({t:'b', x:a.x, z:a.z, hx:FUR_BOX[kind][0]*s, hz:FUR_BOX[kind][1]*s, ry:ry, cs:Math.cos(ry), sn:Math.sin(ry), fur:fid});
    } else {
      const rr = (FUR_COL[kind] || 0) * s;
      if(rr > 0) out.push({t:'c', x:a.x, z:a.z, r:rr, fur:fid});
    }
  }
  return out;
}
I.furCollidersFor = furCollidersFor;
I.decorateHome = decorateHome;
I.refreshFurniture = function(){
  for(const k in I.cache){ const mm = I.cache[k]; if(mm && mm.type === 'home') decorateHome(mm); }
};

/* ============================================================
   열기 / 영화 / 업데이트
   ============================================================ */
I.configureDish = configureDish;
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
