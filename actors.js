/* ===== actors.js — scooter, rider, walking character (face/hair), NPC cars, pedestrians ===== */
(function(){
'use strict';
const SR = window.SR, U = SR.U, G = SR.GEO, T = SR.Tex;

SR.glowSprite = function(tex, color, scale, opacity){
  const m = new THREE.SpriteMaterial({map:tex, color:color||0xffffff, transparent:true, opacity:opacity==null?1:opacity, depthWrite:false, blending:THREE.AdditiveBlending, fog:false});
  const s = new THREE.Sprite(m); s.scale.set(scale, scale, 1); return s;
};

/* ---------- soft contact shadow decal ---------- */
let SHADOW_TEX = null;
function contactShadow(w, d, op){
  if(!SHADOW_TEX) SHADOW_TEX = T.shadow();
  const mat = new THREE.MeshBasicMaterial({map:SHADOW_TEX, transparent:true, opacity:op==null?0.9:op, depthWrite:false, fog:false});
  const m = new THREE.Mesh(G.plane, mat);
  m.rotation.x = -Math.PI/2; m.scale.set(w, d, 1); m.position.y = 0.035; m.renderOrder = 1;
  return m;
}

/* v14 — 배달통 다면 텍스처 (뒷면 · 윗뚜껑 · 측면 · 앞면 · 바닥)
   텍스트는 maxWidth 로 자동 맞춤 → "서울배달" 글자 잘림 완전 해결. 바탕은 밝은 회색이라
   boxMat.color(레벨별 골드/오렌지/민트/핑크)와 곱해져 자연스럽게 물든다.
   v44 — 배달통 높이 비율(BOX_H 0.72)을 낮춰 앉은 라이더의 상체·허리가 기본 후면 카메라에서도 보이게 함.
   텍스처 캔버스도 같은 비율(S × S*BOX_H)로 그려 글자가 가로로 늘어나지 않게 정합 (서울배달 로고 가독성 유지). */
const BOX_H = 0.68;   // v44 — 배달통 세로 비율 (기존 0.95 → 0.68 · boxMesh.scale.y = size*BOX_H)
/* v57 — 배달통 후면 로고 클리어 존 (boxMesh 로컬 좌표 · 뒷면 +z).
   이 사각형 안에 뚜껑 몰딩·스트랩·버클·악센트 띠·반사띠·모서리 프로텍터가 단 1px도 들어오지 않는다(스쿠터·바이크·Lv1~Lv4 공용).
   텍스처 후면: 서울배달(잉크 ≈ y+0.32~+0.02) ↔ Y PARTNERS(잉크 ≈ y−0.07~−0.14) 사이 여백 ≥ 16px. */
const BOX_LOGO_CLEAR = { x0:-0.39, x1:0.39, y0:-0.165, y1:0.335 };
function boxTexPart(kind){
  const S = 256;
  if(kind === 'bottom'){
    const {c,x} = T.cnv(S,S);
    x.fillStyle='#3a3a42'; x.fillRect(0,0,S,S);
    x.strokeStyle='rgba(0,0,0,.5)'; x.lineWidth=8; x.strokeRect(4,4,S-8,S-8);
    return T.tex(c);
  }
  const H = Math.round(S * BOX_H);
  const {c,x} = T.cnv(S,H);
  x.fillStyle='#ececec'; x.fillRect(0,0,S,H);
  // 은은한 패널 명암 + 모서리 테두리
  const vg = x.createLinearGradient(0,0,0,H);
  vg.addColorStop(0,'rgba(255,255,255,.42)'); vg.addColorStop(.5,'rgba(255,255,255,0)'); vg.addColorStop(1,'rgba(0,0,0,.26)');
  x.fillStyle=vg; x.fillRect(0,0,S,H);
  x.strokeStyle='rgba(18,18,22,.55)'; x.lineWidth=9; x.strokeRect(5,5,S-10,H-10);
  x.textAlign='center'; x.textBaseline='middle'; x.fillStyle='#1b1b20';
  if(kind === 'rear'){
    // v57 — 로고 클리어 존: 서울배달 64→58px·위로(0.38→0.335H), Y PARTNERS 21→20px·아래로(0.58→0.615H)
    //       → 두 줄 잉크가 0px 로 맞닿아 '가로 띠'처럼 보이던 겹침 제거(잉크 여백 ≈16px = 로컬 0.09 ≈ Lv1 3.6cm)
    x.font='900 58px '+U.KFONT; x.fillText('서울배달', S/2, H*0.335, S-64);
    x.fillStyle='rgba(24,24,28,.86)'; x.font='800 20px '+U.BFONT; x.fillText('Y PARTNERS', S/2, H*0.615, S-90);
    x.fillStyle='rgba(20,20,24,.28)'; x.fillRect(40, H*0.70, S-80, 3);
  } else if(kind === 'lid'){
    // 윗뚜껑 — 여백 넉넉히, 또렷하게 한 줄
    x.font='900 54px '+U.KFONT; x.fillText('서울배달', S/2, H*0.40, S-76);
    x.fillStyle='rgba(24,24,28,.8)'; x.font='800 19px '+U.BFONT; x.fillText('Y PARTNERS · SEOUL', S/2, H*0.62, S-80);
    x.fillStyle='rgba(20,20,24,.25)'; x.fillRect(58, H*0.74, S-116, 3);
  } else if(kind === 'side'){
    x.font='900 50px '+U.KFONT; x.fillText('서울배달', S/2, H*0.42, S-66);
    x.fillStyle='rgba(24,24,28,.8)'; x.font='800 18px '+U.BFONT; x.fillText('Y PARTNERS', S/2, H*0.63, S-90);
  } else { // front
    x.font='900 44px '+U.KFONT; x.fillText('서울배달', S/2, H/2, S-74);
  }
  // 미세한 스크래치 · 사용감
  for(let i=0;i<46;i++){
    x.fillStyle='rgba(255,255,255,'+(0.025+Math.random()*0.05)+')';
    x.fillRect(Math.random()*S, Math.random()*H, 2+Math.random()*24, 1.4);
  }
  for(let i=0;i<22;i++){
    x.fillStyle='rgba(0,0,0,'+(0.03+Math.random()*0.04)+')';
    x.fillRect(Math.random()*S, Math.random()*H, 2+Math.random()*16, 1.2);
  }
  return T.tex(c);
}
let BOX_MATS = null;
function boxMats(){
  if(BOX_MATS) return BOX_MATS;
  const mk = (kind, opts)=> new THREE.MeshStandardMaterial(Object.assign({map:boxTexPart(kind), color:0xc9a227, roughness:0.46, metalness:0.16, envMapIntensity:0.9}, opts||{}));
  const side = mk('side'), rear = mk('rear'), front = mk('front');
  const lid = mk('lid', {roughness:0.4});
  const bottom = mk('bottom', {roughness:0.75, metalness:0.05});
  // BoxGeometry 머티리얼 순서: +x, -x, +y, -y, +z, -z  (boxMesh.rotation.y=π → +z 가 뒷면)
  BOX_MATS = [side, side, lid, bottom, rear, front];
  return BOX_MATS;
}
/* ============================================================
   v56 — 배달통 디테일 파츠 (스쿠터·바이크 공용 · boxMesh 로컬 좌표 1큐브 = −0.5~0.5)
   ① 뚜껑 몰딩 림(외곽 두툼 + 내부 겹 립 채널) + 뚜껑 리브 ② 상단 탄성 스트랩 2줄·후면 스트랩 꼬리
   ③ 모서리 프로텍터 8개(상단 4 + 하단 4) ④ 레벨 악센트 띠(상단 몰딩 아래 4면 + 하단 스커트) · 버클 4개
   ⑤ 기존 하단 반사띠 유지 — [dark, refl, accent] 각각 1메시로 병합(악센트 머티리얼 +1 드로우콜)
   로고 영역(후면 x ±0.39 · y 0.05~0.20)은 비워 서울배달 Y PARTNERS 시인성 유지.
   ============================================================ */
function boxDetailSpecs(){
  const dark = [], refl = [], accent = [];
  for(const sgn of [-1,1]){
    dark.push([0, 0.507, sgn*0.497, 1.05, 0.04, 0.05]);                 // 뚜껑 몰딩 림 (앞·뒤)
    dark.push([sgn*0.497, 0.507, 0, 0.05, 0.04, 1.05]);                 // 뚜껑 몰딩 림 (좌·우)
    dark.push([0, 0.522, sgn*0.402, 0.86, 0.012, 0.016]);               // 내부 몰딩 겹 립 (앞·뒤)
    dark.push([sgn*0.402, 0.522, 0, 0.016, 0.012, 0.86]);               // 내부 몰딩 겹 립 (좌·우)
  }
  // 상단 탄성 스트랩 2줄 (좌우 방향 · 뚜껑 로고 앞뒤로 비켜 z ±0.30) + 버클 4개
  for(const szd of [-1,1]){
    dark.push([0, 0.520, szd*0.30, 0.99, 0.016, 0.05]);
    accent.push([0.44, 0.530, szd*0.30, 0.07, 0.018, 0.06]);
    accent.push([-0.44, 0.530, szd*0.30, 0.07, 0.018, 0.06]);
  }
  // 모서리 프로텍터 8개 (상단 4 + 하단 4)
  for(const sx of [-1,1]) for(const szd of [-1,1]){
    dark.push([sx*0.496, 0.450, szd*0.496, 0.062, 0.105, 0.062]);
    dark.push([sx*0.496, -0.458, szd*0.496, 0.062, 0.075, 0.062]);
  }
  // 레벨 악센트 띠 (상단 몰딩 아래 슬림 핀스트라이프 4면 · 하단 스커트 띠)
  for(const sgn of [-1,1]){
    accent.push([0, 0.470, sgn*0.505, 1.04, 0.030, 0.016]);
    accent.push([sgn*0.505, 0.470, 0, 0.016, 0.030, 1.04]);
    accent.push([0, -0.474, sgn*0.503, 1.03, 0.018, 0.012]);
    accent.push([sgn*0.503, -0.474, 0, 0.012, 0.018, 1.03]);
  }
  // 기존 하단 반사띠 (뒤·좌·우 — 유지)
  refl.push([0, -0.295, 0.503, 0.86, 0.085, 0.012]);
  for(const sx of [-1,1]) refl.push([sx*0.503, -0.295, 0, 0.012, 0.085, 0.86]);
  return {dark:dark, refl:refl, accent:accent};
}
/* v56 — 배달통 레벨 악센트 머티리얼 (레벨 색은 applyScooterLook/applyBikeLook 이 동기화) */
function boxAccentMaterial(){
  return new THREE.MeshStandardMaterial({color:0xf5d76e, roughness:0.34, metalness:0.5, emissive:0xf5d76e, emissiveIntensity:0.20});
}
/* ============================================================
   v77 — 배달통 레벨별 리어 캐리어 스케일·오프셋 정합 (스쿠터·바이크 공용)
   Lv1(size 0.58 · 스쿠터 v60 / 바이크 v54 실측값) 을 기준으로 k = size / 0.58 로
   캐리어 x·z 를 확장하고, 박스는 '앞면' 이 Lv1 과 같은 z 에 머물도록 중심을 뒤로
   (size − 0.58) / 2 만큼 민다 → 큰 배달통은 뒤로만 커진다.
   · 캐리어 상단(y 0.848 스쿠터 / 0.930 바이크) ↔ 박스 바닥 전 레벨 밀착(공중 부양 0)
   · 모서리 클램프·레일·받침판은 박스 모서리 '바깥' 에서 잡는다(관통 0 · 클램프 내측 x = 0.308k > 박스 디테일 외곽 0.3057k)
   · 지지 스트럿 하단 앵커는 차체 고정(스케일 안 함) · 상단은 레일과 함께 이동
   · 강판 두께(y) 는 그대로 두고 길이(z)만 k 로 늘린다
   ============================================================ */
const BOX_BASE_SIZE = 0.58;
const PLATE_TILT = 0.26;   // v78 — 캐리어 리어 바 마운트 번호판 상향 틸트(rad ≈ 14.9° · 추격 카메라 시선에 정면)
function boxCarrierSpec(kind, boxLv){
  const D = SR.DATA;
  const lv = U.clamp(boxLv || 1, 1, 4);
  const bl = D.boxLevels[lv - 1];
  const s = bl.size, k = s / BOX_BASE_SIZE, h = s * BOX_H;
  const R = (v)=>+v.toFixed(4);
  if(kind === 'bike'){
    const z0 = -0.80 - (s - BOX_BASE_SIZE) * 0.5;
    return {
      kind:'bike', lv:lv, size:s, k:k, boxH:h, top:0.930, boxZ:R(z0), centerZ:R(z0 + 0.005*k),
      boxFront:R(z0 + s * 0.5), boxRear:R(z0 - s * 0.5),
      railX:R(0.132*k), railLen:R(0.49*k), plateW:R(0.295*k), plateLen:R(0.45*k),
      crossY:0.922, crossW:R(0.285*k), crossLen:R(0.030*k),
      crossZ:[R(-0.205*k), R(0.005*k), R(0.225*k)],
      // v78 — 4코너 박스 클램프 + 아웃리거 프레임 (스쿠터 v60/v77 규칙: y 두께·소형 하드웨어 그대로 · x·z 위치만 레벨별 k 이동)
      clampX:R(0.314*k), clampInnerX:R(0.308*k), clampOff:R(0.288*k), clampLen:R(0.052*k),
      footX:R(0.292*k), footLen:R(0.052*k), boltX:R(0.324*k),
      clampY:0.954, clampH:0.052, footY:0.924, boltY:0.960,
      sideX:R(0.314*k), sideY:0.922, sideLen:R(0.628*k), sideW:0.022, sideH:0.016,
      armX:R(0.223*k), armW:R(0.182*k), armY:0.922, armH:0.016,
      struts:[
        {a:[0.095, 0.838, -0.615], b:[R(0.132*k), 0.910, R(z0 + 0.180*k)], r:0.014},
        {a:[0.060, 0.858, -0.900], b:[R(0.132*k), 0.910, R(z0 - 0.185*k)], r:0.014}
      ]
    };
  }
  const z0 = -1.00 - (s - BOX_BASE_SIZE) * 0.5;
  const barZ = z0 - 0.302*k;
  // v78 — 번호판 후면 가시성: Lv1 은 v60 테일 브래킷 그대로 · Lv2~4 는 캐리어 리어 범퍼바 아래 마운트(배달통 하단·범퍼바에 가리지 않음)
  const plate = lv === 1
    ? { mode:'tail', y:0.495, z:-0.942, rx:0, frameY:0.495, frameZ:-0.928, frameRx:0, lampY:0.578, lampZ:-0.924 }
    : { mode:'rack', y:0.7286, z:R(barZ - 0.0475), rx:PLATE_TILT, frameY:0.725, frameZ:R(barZ - 0.034), frameRx:PLATE_TILT, lampY:0.805, lampZ:R(barZ - 0.038) };
  return {
    kind:'scooter', lv:lv, size:s, k:k, boxH:h, top:0.848, boxZ:R(z0),
    boxFront:R(z0 + s * 0.5), boxRear:R(z0 - s * 0.5),
    plateW:R(0.52*k), plateLen:R(0.54*k),
    railX:R(0.272*k), railLen:R(0.58*k),
    crossY:0.830, crossW:R(0.54*k), crossZ:[R(-0.265*k), 0, R(0.265*k)],
    barZ:R(barZ), barY:0.836, barW:R(0.56*k),
    clampX:R(0.314*k), clampInnerX:R(0.308*k), clampOff:R(0.288*k), clampLen:R(0.052*k),
    footX:R(0.292*k), footLen:R(0.052*k), boltX:R(0.324*k),
    plate:plate,
    struts:[
      {a:[0.135, 0.70, -0.80], b:[R(0.262*k), 0.826, R(z0 + 0.14*k)], r:0.013},
      {a:[0.155, 0.70, -0.895], b:[R(0.262*k), 0.826, R(z0 - 0.22*k)], r:0.012}
    ]
  };
}
const CARRIER_GEO = { scooter:{}, bike:{} };
function carrierMerge(list){
  const pos = [], nor = [], uv = [];
  for(let i=0;i<list.length;i++){
    const it = list[i], src = it.geo;
    const gg = src.index ? src.toNonIndexed() : src.clone();
    gg.applyMatrix4(it.m);
    const p = gg.attributes.position.array; for(let k=0;k<p.length;k++) pos.push(p[k]);
    const n = gg.attributes.normal ? gg.attributes.normal.array : null;
    if(n) for(let k=0;k<n.length;k++) nor.push(n[k]); else for(let k=0;k<p.length;k++) nor.push(0);
    const u = gg.attributes.uv ? gg.attributes.uv.array : null;
    const vc = p.length / 3;
    if(u) for(let k=0;k<u.length;k++) uv.push(u[k]); else for(let k=0;k<vc*2;k++) uv.push(0);
    gg.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}
const _cv1 = new THREE.Vector3(), _cv2 = new THREE.Vector3(), _cup = new THREE.Vector3(0, 1, 0);
function carrierPush(list, geo, px, py, pz, sx, sy, sz, rx, ry, rz){
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx||0, ry||0, rz||0, 'XYZ'));
  list.push({geo:geo, m:new THREE.Matrix4().compose(new THREE.Vector3(px||0, py||0, pz||0), q, new THREE.Vector3(sx==null?1:sx, sy==null?1:sy, sz==null?1:sz))});
}
function carrierStrut(list, a, b, r){
  _cv1.set(a[0], a[1], a[2]); _cv2.set(b[0], b[1], b[2]);
  const len = _cv1.distanceTo(_cv2);
  const q = new THREE.Quaternion().setFromUnitVectors(_cup, _cv2.clone().sub(_cv1).normalize());
  list.push({geo:G.cyl8, m:new THREE.Matrix4().compose(_cv1.clone().add(_cv2).multiplyScalar(0.5), q, new THREE.Vector3(r, len, r))});
}
function carrierGeo(kind, boxLv){
  const lv = U.clamp(boxLv || 1, 1, 4);
  if(CARRIER_GEO[kind][lv]) return CARRIER_GEO[kind][lv];
  const sp = boxCarrierSpec(kind, lv), k = sp.k, UBOX = G.box, UCYL = G.cyl;
  const dark = [], alloy = [];
  if(kind === 'bike'){
    for(const sx of [-1,1]) carrierPush(dark, UBOX, sx*sp.railX, 0.918, sp.centerZ, 0.022, 0.022, sp.railLen);        // 좌우 스틸 레일
    carrierPush(dark, UBOX, 0, 0.918, sp.centerZ, sp.plateW, 0.014, sp.plateLen);                                    // 받침 플레이트 (상단 0.925)
    for(const dz of sp.crossZ) carrierPush(dark, UBOX, 0, sp.crossY, sp.boxZ + dz, sp.crossW, 0.016, sp.crossLen);  // 크로스바 3열 (상단 0.930 = 배달통 바닥)
    // v78 — 아웃리거 프레임(좌우 사이드 바 + 크로스바 3열 연장 암) + 4코너 박스 클램프(수직 플레이트·풋·볼트)
    for(const sx of [-1,1]) carrierPush(dark, UBOX, sx*sp.sideX, sp.sideY, sp.boxZ, sp.sideW, sp.sideH, sp.sideLen);  // 좌우 아웃리거 사이드 바 (x ±0.314k · y 0.914~0.930 · z boxZ±0.314k)
    for(const dz of sp.crossZ) for(const sx of [-1,1]) carrierPush(dark, UBOX, sx*sp.armX, sp.armY, sp.boxZ + dz, sp.armW, sp.armH, sp.crossLen);  // 크로스바 → 사이드 바 연장 암 3×2
    for(const sx of [-1,1]) for(const sz of [-1,1]){
      const cz = sp.boxZ + sz*sp.clampOff;
      carrierPush(dark, UBOX, sx*sp.clampX, sp.clampY, cz, 0.012, sp.clampH, sp.clampLen);                          // 클램프 수직 플레이트 (x 0.308k~0.320k · y 0.928~0.980)
      carrierPush(dark, UBOX, sx*sp.footX, sp.footY, cz, 0.040, 0.010, sp.footLen);                                  // 클램프 풋 (y 0.919~0.929)
      carrierPush(dark, UCYL, sx*sp.boltX, sp.boltY, cz, 0.007, 0.008, 0.007, 0, 0, Math.PI/2);                       // 볼트 헤드 (x 0.320k~0.328k)
    }
    for(const st of sp.struts) for(const sx of [-1,1]) carrierStrut(dark, [sx*st.a[0], st.a[1], st.a[2]], [sx*st.b[0], st.b[1], st.b[2]], st.r);
    CARRIER_GEO.bike[lv] = {dark:carrierMerge(dark), alloy:null};
    return CARRIER_GEO.bike[lv];
  }
  carrierPush(dark, UBOX, 0, 0.842, sp.boxZ, sp.plateW, 0.012, sp.plateLen);                                       // 받침 플레이트 (상단 0.848)
  for(const sx of [-1,1]) carrierPush(alloy, UBOX, sx*sp.railX, 0.837, sp.boxZ, 0.024, 0.022, sp.railLen);         // 좌우 스틸 레일 (y 0.826~0.848)
  for(const dz of sp.crossZ) carrierPush(alloy, UBOX, 0, sp.crossY, sp.boxZ + dz, sp.crossW, 0.016, 0.022);        // 하부 크로스바 3열
  carrierPush(alloy, UBOX, 0, sp.barY, sp.barZ, sp.barW, 0.022, 0.022);                                            // 리어 범퍼 크로스바
  for(const sx of [-1,1]) for(const sz of [-1,1]){
    const cz = sp.boxZ + sz*sp.clampOff;
    carrierPush(alloy, UBOX, sx*sp.clampX, 0.872, cz, 0.012, 0.052, sp.clampLen);                                  // 클램프 수직 플레이트 (x 0.308k~0.320k · y 0.846~0.898)
    carrierPush(alloy, UBOX, sx*sp.footX, 0.842, cz, 0.040, 0.010, sp.footLen);                                    // 클램프 풋 (y 0.837~0.847)
    carrierPush(alloy, UCYL, sx*sp.boltX, 0.878, cz, 0.007, 0.008, 0.007, 0, 0, Math.PI/2);                        // 볼트 헤드 (x 0.320k~0.328k)
  }
  for(const st of sp.struts) for(const sx of [-1,1]) carrierStrut(alloy, [sx*st.a[0], st.a[1], st.a[2]], [sx*st.b[0], st.b[1], st.b[2]], st.r);
  // v78 — 번호판 브래킷/프레임을 레벨별 캐리어 다크 지오메트리로 편입 (Lv1 = v60 테일 좌표 그대로 · Lv2~4 = 리어 범퍼바 아래 마운트)
  const pl = sp.plate;
  if(pl.mode === 'rack'){
    carrierPush(dark, UBOX, 0, 0.812, +(sp.barZ - 0.022).toFixed(4), 0.050, 0.045, 0.022);                         // 행거 (리어 범퍼바 하단 → 프레임 상단)
    carrierPush(dark, UBOX, 0, pl.frameY, pl.frameZ, 0.29, 0.145, 0.022, pl.frameRx, 0, 0);                        // 번호판 프레임 (틸트)
  } else {
    carrierPush(dark, UBOX, 0, 0.555, -0.905, 0.055, 0.10, 0.035);                                                  // 번호판 스템 (v60 좌표)
    carrierPush(dark, UBOX, 0, 0.495, -0.928, 0.29, 0.145, 0.022);                                                  // 번호판 프레임 (v60 좌표)
  }
  CARRIER_GEO.scooter[lv] = {dark:carrierMerge(dark), alloy:carrierMerge(alloy)};
  return CARRIER_GEO.scooter[lv];
}

let SC_GEO = null;
function scGeo(){
  if(SC_GEO) return SC_GEO;
  const tire = new THREE.TorusGeometry(0.25, 0.052, 8, 22); tire.rotateY(Math.PI/2);
  const deck = new THREE.CapsuleGeometry(0.15, 0.62, 4, 12); deck.rotateX(Math.PI/2);
  const cowl = new THREE.CapsuleGeometry(0.22, 0.40, 6, 14); cowl.rotateX(Math.PI/2);
  const seat = new THREE.CapsuleGeometry(0.16, 0.42, 5, 12); seat.rotateX(Math.PI/2);
  const tailBar = new THREE.CapsuleGeometry(0.03, 0.26, 4, 8); tailBar.rotateZ(Math.PI/2);
  const muffler = new THREE.CylinderGeometry(0.07, 0.06, 0.5, 12); muffler.rotateX(Math.PI/2);
  SC_GEO = {tire:tire, deck:deck, cowl:cowl, seat:seat, tailBar:tailBar, muffler:muffler};
  return SC_GEO;
}

/* ---------- 얼굴 · 헤어 · 헬멧 ---------- */
const FACE_PRESETS = {
  woman:{skin:'#f3c8a2', lip:'#c46f6a', lip2:'#dd8d84', blush:0.26, lash:1.0, browW:4.8, brow:'#3a2418', iris:'#7c5636', iris2:'#4a2d17', skinHex:0xefbf99},
  man:  {skin:'#e8b78f', lip:'#b77d72', lip2:'#cf9386', blush:0.08, lash:0.72, browW:6.4, brow:'#2c1c12', iris:'#6a472b', iris2:'#3f2714', skinHex:0xe2ab82}
};
const FACE_MATS = {};
function faceMat(kind){
  if(!FACE_MATS[kind]){
    const p = FACE_PRESETS[kind] || FACE_PRESETS.woman;
    FACE_MATS[kind] = new THREE.MeshLambertMaterial({map:T.faceTex(p), emissive:0x140c08, emissiveIntensity:1});
  }
  return FACE_MATS[kind];
}
function skinMat(kind){ return SR.mat((FACE_PRESETS[kind]||FACE_PRESETS.woman).skinHex); }

const HEAD_GEO   = new THREE.SphereGeometry(1, 28, 20);
const HAIR_CAP   = new THREE.SphereGeometry(1, 24, 10, 0, Math.PI*2, 0, Math.PI*0.28);
const HAIR_BACK  = new THREE.SphereGeometry(1, 24, 12, Math.PI*0.84, Math.PI*1.32, Math.PI*0.26, Math.PI*0.50);
const HELM_SHELL = new THREE.SphereGeometry(1, 26, 14, Math.PI*0.733, Math.PI*1.534, 0, Math.PI*0.60);
const HELM_SHIELD= new THREE.SphereGeometry(1, 20, 10, Math.PI*0.255, Math.PI*0.49, Math.PI*0.27, Math.PI*0.29);
const HELM_PEAK  = new THREE.SphereGeometry(1, 20, 6, Math.PI*0.27, Math.PI*0.46, Math.PI*0.085, Math.PI*0.14);

function hairMaterial(color){
  return new THREE.MeshStandardMaterial({color:color==null?0x241a15:color, roughness:0.42, metalness:0.18, emissive:0x0c0705, emissiveIntensity:1});
}
function mkHair(hairMat, style){
  const hg = new THREE.Group();
  // top cap + back/side shell (face stays open)
  const cap = new THREE.Mesh(HAIR_CAP, hairMat); cap.scale.set(0.193, 0.212, 0.212); cap.position.set(0, 0.006, -0.004); hg.add(cap);
  const back = new THREE.Mesh(HAIR_BACK, hairMat); back.scale.set(0.197, 0.214, 0.214); back.position.set(0, 0, -0.006); hg.add(back);
  // bangs locks (fringe) — 눈썹을 살짝 보이게 위로
  const locks = [
    [ 0.000, 0.127, 0.148, 0.098, 0.040, 0.050, 0.30,  0.00,  0.00],
    [-0.078, 0.126, 0.126, 0.072, 0.038, 0.048, 0.22,  0.55,  0.20],
    [ 0.078, 0.126, 0.126, 0.072, 0.038, 0.048, 0.22, -0.55, -0.20],
    [-0.140, 0.094, 0.094, 0.050, 0.064, 0.052, 0.08,  0.78,  0.22],
    [ 0.140, 0.094, 0.094, 0.050, 0.064, 0.052, 0.08, -0.78, -0.22]
  ];
  if(style !== 'short'){
    for(const l of locks){
      const m = new THREE.Mesh(G.sphereLo, hairMat);
      m.position.set(l[0], l[1], l[2]); m.scale.set(l[3], l[4], l[5]);
      m.rotation.set(l[6], l[7], l[8]); hg.add(m);
    }
  }
  if(style === 'short'){
    // 남자 투블럭/숏컷: 윗머리 볼륨 + 짧은 앞머리 + 옆머리 짧게
    const top = new THREE.Mesh(G.sphereLo, hairMat); top.position.set(0, 0.118, -0.004); top.scale.set(0.186, 0.098, 0.2); hg.add(top);
    const fringe = new THREE.Mesh(G.sphereLo, hairMat); fringe.position.set(0.012, 0.086, 0.132); fringe.scale.set(0.155, 0.046, 0.062); fringe.rotation.x = 0.3; fringe.rotation.z = -0.12; hg.add(fringe);
    for(const s of [-1, 1]){
      const side = new THREE.Mesh(G.sphereLo, hairMat); side.position.set(s*0.171, 0.045, -0.012); side.scale.set(0.03, 0.068, 0.128); hg.add(side);
    }
    const backS = new THREE.Mesh(G.sphereLo, hairMat); backS.position.set(0, 0.036, -0.098); backS.scale.set(0.17, 0.1, 0.112); hg.add(backS);
  } else if(style === 'long'){
    for(const s of [-1, 1]){
      const lock = new THREE.Mesh(G.sphereLo, hairMat);
      lock.position.set(s*0.170, -0.035, 0.052); lock.scale.set(0.038, 0.14, 0.062); lock.rotation.z = s*0.06; hg.add(lock);
      const lock2 = new THREE.Mesh(G.sphereLo, hairMat);
      lock2.position.set(s*0.150, -0.10, -0.04); lock2.scale.set(0.055, 0.12, 0.075); hg.add(lock2);
    }
    const backLong = new THREE.Mesh(G.sphereLo, hairMat);
    backLong.position.set(0, -0.075, -0.112); backLong.scale.set(0.176, 0.15, 0.10); hg.add(backLong);
  } else if(style === 'bob'){
    for(const s of [-1, 1]){
      const lock = new THREE.Mesh(G.sphereLo, hairMat);
      lock.position.set(s*0.166, -0.02, 0.03); lock.scale.set(0.05, 0.105, 0.085); hg.add(lock);
    }
    const backBob = new THREE.Mesh(G.sphereLo, hairMat);
    backBob.position.set(0, -0.045, -0.09); backBob.scale.set(0.19, 0.115, 0.125); hg.add(backBob);
  }
  return hg;
}
/* 머리(얼굴 텍스처 + 귀 + 입체 헤어). 정면 = +z */
function mkHead(kind, hairColor, hairStyle){
  const hg = new THREE.Group();
  const head = new THREE.Mesh(HEAD_GEO, faceMat(kind || 'woman'));
  head.scale.set(0.178, 0.2, 0.195); hg.add(head);
  const earMat = skinMat(kind);
  for(const s of [-1, 1]){
    const ear = new THREE.Mesh(G.sphereLo, earMat);
    ear.scale.set(0.034, 0.055, 0.03); ear.position.set(s*0.176, -0.005, -0.008); hg.add(ear);
  }
  const hair = mkHair(hairMaterial(hairColor), hairStyle || 'fringe');
  hg.add(hair);
  hg.userData = {head:head, hair:hair};
  return hg;
}
/* 오픈페이스(얼굴 노출) or 풀페이스(반투명 바이저 너머 얼굴) 헬멧 */
function mkHelmet(helmetMat, visorTex){
  const g = new THREE.Group();
  const shell = new THREE.Mesh(HELM_SHELL, helmetMat); shell.scale.set(0.216, 0.222, 0.226); shell.position.set(0, 0.006, -0.008); g.add(shell);
  // raised peak visor (open-face style)
  const peak = new THREE.Mesh(HELM_PEAK, helmetMat); peak.scale.set(0.22, 0.225, 0.232); peak.position.set(0, 0.006, -0.008); peak.rotation.x = -0.16; g.add(peak);
  // chin strap (open style)
  const strapMat = SR.mat(0x15161d);
  const strap = new THREE.Group();
  for(const s of [-1, 1]){
    const st = new THREE.Mesh(G.box, strapMat); st.scale.set(0.022, 0.14, 0.03); st.position.set(s*0.172, -0.14, 0.03); st.rotation.x = 0.25; st.rotation.z = -s*0.16; strap.add(st);
  }
  const buck = new THREE.Mesh(G.box, strapMat); buck.scale.set(0.09, 0.03, 0.04); buck.position.set(0, -0.205, 0.06); strap.add(buck);
  g.add(strap);
  // translucent shield (full-face style — face visible through glass)
  const shieldMat = new THREE.MeshBasicMaterial({map:visorTex||T.visor(), transparent:true, opacity:0.92, depthWrite:false, side:THREE.DoubleSide, fog:false, toneMapped:false});
  const shield = new THREE.Mesh(HELM_SHIELD, shieldMat); shield.scale.set(0.22, 0.224, 0.230); shield.position.set(0, 0.006, -0.008); shield.renderOrder = 3; g.add(shield);
  // chin guard (full-face only)
  const chin = new THREE.Mesh(G.box, helmetMat); chin.scale.set(0.30, 0.115, 0.17); chin.position.set(0, -0.165, 0.135); chin.rotation.x = 0.18; g.add(chin);
  g.userData = {shell:shell, peak:peak, strap:strap, shield:shield, chin:chin};
  return g;
}

/* ---------- 오토바이 (정면 +z) ---------- */
SR.Actors = {};
SR.Actors.boxCarrierSpec = boxCarrierSpec;   // v77 — 레벨별 리어 캐리어 스펙(스쿠터·바이크 공용)
SR.Actors.carrierGeo = carrierGeo;           // v77 — 레벨별 리어 캐리어 지오메트리(캐시)

/* ============================================================
   캐릭터 성별 (기본 남자 · 남/여 1탭 전환)
   ============================================================ */
SR.Actors.GENDER = {
  male:  {kind:'man',   hair:'short', hairColor:0x1b1410, shMul:1.14, label:'👨 남자'},
  female:{kind:'woman', hair:'long',  hairColor:0x241a15, shMul:1.0,  label:'👩 여자'}
};
SR.Actors.setHeadGender = function(headG, gender){
  if(!headG || !headG.userData) return;
  const gd = SR.Actors.GENDER[gender] || SR.Actors.GENDER.male;
  const ud = headG.userData;
  if(ud.head) ud.head.material = faceMat(gd.kind);
  if(ud.hair){ headG.remove(ud.hair); ud.hair = null; }
  const nh = mkHair(hairMaterial(gd.hairColor), gd.hair);
  headG.add(nh); ud.hair = nh;
};
/* v31 — 소개팅 로맨스 모드: 헬멧을 벗은 헤어 스타일/색 교체(기존 mkHair 4스타일 재사용) */
SR.Actors.setHeadHair = function(headG, style, color){
  if(!headG || !headG.userData) return;
  const ud = headG.userData;
  if(ud.hair){ headG.remove(ud.hair); ud.hair = null; }
  const st = (style === 'long' || style === 'bob' || style === 'fringe' || style === 'short') ? style : 'short';
  const nh = mkHair(hairMaterial(color == null ? 0x241a15 : color), st);
  headG.add(nh); ud.hair = nh;
};
SR.Actors.applyGender = function(g, gender){
  if(!g || !g.userData || !g.userData.refs) return;
  const gd = SR.Actors.GENDER[gender] || SR.Actors.GENDER.male;
  const r = g.userData.refs;
  if(r.rider && r.rider.headG) SR.Actors.setHeadGender(r.rider.headG, gender);
  if(r.headG) SR.Actors.setHeadGender(r.headG, gender);
  const shs = r.shoulders || (r.rider && r.rider.shoulders);
  if(shs) for(const sh of shs){
    if(sh.userData.sz == null) continue;
    const m = gd.shMul;
    sh.scale.set(sh.userData.sz[0]*m, sh.userData.sz[1]*m, sh.userData.sz[2]*m);
    if(sh.userData.sx != null) sh.position.x = sh.userData.sx * (m > 1 ? 1.07 : 1);
  }
};

/* ============================================================
   핸들 스마트폰 거치대 + 실시간 라이더 네비 스크린 (공용 CanvasTexture)
   main.js 가 매 틱 SR.Phone.ctx 에 지도를 그려 tex.needsUpdate = true
   ============================================================ */
let _glossTex = null;
function phoneGlossTex(){
  if(!_glossTex){
    const g = T.cnv(64, 64), x = g.x;
    const lg = x.createLinearGradient(0, 0, 64, 64);
    lg.addColorStop(0, 'rgba(255,255,255,.55)'); lg.addColorStop(0.32, 'rgba(255,255,255,.14)'); lg.addColorStop(0.5, 'rgba(255,255,255,0)');
    lg.addColorStop(1, 'rgba(255,255,255,.08)');
    x.fillStyle = lg; x.fillRect(0, 0, 64, 64);
    _glossTex = T.tex(g.c);
  }
  return _glossTex;
}
SR.phoneScreen = function(){
  if(SR.Phone) return SR.Phone;
  const g = T.cnv(256, 448);
  g.x.fillStyle = '#0b1220'; g.x.fillRect(0, 0, 256, 448);
  g.x.fillStyle = '#5ce1e6'; g.x.font = '700 24px ' + U.KFONT; g.x.textAlign = 'center'; g.x.fillText('라이더 네비', 128, 228);
  const tex = T.tex(g.c);
  tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
  SR.Phone = {canvas:g.c, ctx:g.x, tex:tex, w:256, h:448, draw:null};
  return SR.Phone;
};
SR.Actors.buildPhoneMount = function(){
  const P = SR.phoneScreen();
  const g = new THREE.Group();
  g.rotation.order = 'YXZ';
  const dark = SR.mat(0x14151d, 0x0a0b10, 0.35);
  const chrome = SR.matStd(0xc8ccd8, 0.25, 0.9);
  // 거치대 암 · 클램프 · 볼트 (모두 폰 "뒤쪽"에 깔끔하게 깔려 1인칭 핸들 뷰에서 폰 화면을 가리지 않음)
  const arm = new THREE.Mesh(G.box, dark); arm.scale.set(0.05, 0.10, 0.05); arm.position.set(0, -0.20, -0.075); g.add(arm);
  const clamp = new THREE.Mesh(G.box, dark); clamp.scale.set(0.14, 0.05, 0.12); clamp.position.set(0, -0.25, -0.085); g.add(clamp);
  const holder = new THREE.Mesh(G.box, dark); holder.scale.set(0.28, 0.035, 0.07); holder.position.set(0, -0.085, -0.062); g.add(holder);
  for(const s of [-1, 1]){ const j = new THREE.Mesh(G.box, dark); j.scale.set(0.03, 0.12, 0.06); j.position.set(s*0.135, -0.02, -0.062); g.add(j); }
  const bolt = new THREE.Mesh(G.cyl, chrome); bolt.scale.set(0.02, 0.03, 0.02); bolt.rotation.z = Math.PI/2; bolt.position.set(0.075, -0.24, -0.07); g.add(bolt);
  // 폰 본체(베젤) · 민트 림 · 화면 · 유리 광택
  const bezel = new THREE.Mesh(G.box, SR.mat(0x0b0c12));
  bezel.scale.set(0.265, 0.475, 0.03); bezel.position.set(0, 0.14, 0); g.add(bezel);
  const rim = new THREE.Mesh(G.box, SR.matBasic(0x5ce1e6, {fog:false})); rim.scale.set(0.275, 0.022, 0.034); rim.position.set(0, -0.088, 0); g.add(rim);
  const screenMat = new THREE.MeshBasicMaterial({map:P.tex, toneMapped:false, fog:false});
  const screen = new THREE.Mesh(G.plane, screenMat);
  screen.scale.set(0.248, 0.432, 1); screen.position.set(0, 0.14, 0.0165); g.add(screen);
  const gloss = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:phoneGlossTex(), transparent:true, opacity:0.55, blending:THREE.AdditiveBlending, depthWrite:false, fog:false, toneMapped:false}));
  gloss.scale.set(0.248, 0.432, 1); gloss.position.set(0, 0.14, 0.0185); gloss.renderOrder = 3; g.add(gloss);
  // 카메라 홀
  const camDot = new THREE.Mesh(G.circle, SR.matBasic(0x07080d, {fog:false})); camDot.scale.set(0.018, 0.018, 1); camDot.position.set(0, 0.335, 0.0166); g.add(camDot);
  // 야간 발광 헤일로 (저비용 스프라이트)
  const halo = SR.glowSprite(T.glow('#8fe9ff'), 0x8fe9ff, 0.95, 0.34); halo.position.set(0, 0.14, -0.02); g.add(halo);
  g.userData.phone = {screen:screen, gloss:gloss, halo:halo, tex:P.tex};
  return g;
};

/* ---------- v53 — 위치 기준 스무드 노멀 (ExtrudeGeometry 는 비인덱스·면별 정점 → 같은 위치의 면 노멀을 면적 가중 평균) ---------- */
function smoothNormalsByPos(geo){
  const p = geo.attributes.position, n = geo.attributes.normal;
  if(!p || !n) return;
  const a=new THREE.Vector3(), b=new THREE.Vector3(), c=new THREE.Vector3(), e1=new THREE.Vector3(), e2=new THREE.Vector3(), fn=new THREE.Vector3();
  const keyOf = (i)=> (Math.round(p.getX(i)*2000) + ',' + Math.round(p.getY(i)*2000) + ',' + Math.round(p.getZ(i)*2000));
  const acc = new Map();
  for(let i=0;i+2<p.count;i+=3){
    a.fromBufferAttribute(p,i); b.fromBufferAttribute(p,i+1); c.fromBufferAttribute(p,i+2);
    e1.subVectors(b,a); e2.subVectors(c,a); fn.crossVectors(e1,e2);
    for(const k of [keyOf(i), keyOf(i+1), keyOf(i+2)]){ let v = acc.get(k); if(!v){ v = new THREE.Vector3(); acc.set(k, v); } v.add(fn); }
  }
  for(let i=0;i<p.count;i++){
    const v = acc.get(keyOf(i));
    if(v && v.lengthSq() > 1e-14){ v.normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  }
  n.needsUpdate = true;
}

/* ---------- v53 — 스쿠터 전면 일체형 페어링 쉘 (ExtrudeGeometry · 측면 프로파일 압출 + bevel + 폭 테이퍼) ----------
   v52 의 '구체 4개를 겹친 카울'(구슬 실루엣)을 대체하는 매끈한 프론트 마스크.
   측면 프로파일(z 전방, y 높이): 핸들바 아래(0.296, 0.992) → 크라운(0.468, 0.994) → 어깨(0.596, 0.930)
   → 비크 팁(0.652, 0.878) → 턱(0.462, 0.642) → 레그실드 상단(0.335, 0.760) 순환.
   X 방향 압출(depth 0.20 + bevelThickness 0.050 · bevelSize 0.032 · bevelOffset −0.032 · 5단) → 가운데가 가장 두껍고
   좌우 가장자리로 매끈하게 말리는 곡면(베개형) 일체형 쉘이 되고, ① y 에 따라 폭을 테이퍼(어깨에서 가장 넓고
   위·아래로 좁아짐) ② 비크(z>0.56)로 갈수록 더 좁혀 V자 프론트 마스크 · 마지막에 steerG 로컬(피벗 0, 0.86, 0.40)로
   이동. 캐시 1회 생성 · 드로우콜 +0(spaint 병합). */
let SC_FAIR_GEO = null;
function scFairingGeo(){
  if(SC_FAIR_GEO) return SC_FAIR_GEO;
  const sh = new THREE.Shape();
  sh.moveTo(0.335, 0.760);
  sh.quadraticCurveTo(0.315, 0.880, 0.296, 0.992);   // 뒤 모서리(핸들바 아래로)
  sh.quadraticCurveTo(0.360, 1.008, 0.468, 0.994);   // 상단 크라운
  sh.quadraticCurveTo(0.552, 0.978, 0.596, 0.930);   // 어깨
  sh.quadraticCurveTo(0.640, 0.922, 0.652, 0.878);   // 비크 상단
  sh.quadraticCurveTo(0.660, 0.856, 0.648, 0.840);   // 비크 팁(둥근 노즈)
  sh.quadraticCurveTo(0.630, 0.780, 0.590, 0.722);   // 비크 아래 → 턱 (프론트 휀더 앞까지 길게)
  sh.quadraticCurveTo(0.535, 0.662, 0.462, 0.642);   // 하단 턱
  sh.quadraticCurveTo(0.385, 0.662, 0.335, 0.760);   // 레그실드 상단으로 복귀
  const geo = new THREE.ExtrudeGeometry(sh, {depth:0.20, steps:1, curveSegments:14, bevelEnabled:true, bevelThickness:0.050, bevelSize:0.032, bevelOffset:-0.032, bevelSegments:5});
  geo.rotateY(-Math.PI/2);                            // shape x → +Z(전방) · 압출 깊이 → −X
  geo.computeBoundingBox();
  const b = geo.boundingBox; geo.translate(-(b.min.x + b.max.x) * 0.5, 0, 0);   // X 중앙 정렬
  const pos = geo.attributes.position;
  const TK = [[0.60, 0.24], [0.66, 0.36], [0.72, 0.50], [0.80, 0.72], [0.86, 0.90], [0.92, 1.04], [0.97, 0.92], [1.02, 0.62]];
  const taperY = (y)=>{
    if(y <= TK[0][0]) return TK[0][1];
    for(let i=1;i<TK.length;i++){ if(y <= TK[i][0]){ const a = TK[i-1], c = TK[i]; return a[1] + (c[1] - a[1]) * (y - a[0]) / (c[0] - a[0]); } }
    return TK[TK.length-1][1];
  };
  for(let i=0;i<pos.count;i++){
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    let k = taperY(y);
    if(z > 0.56){ const u = Math.min(1, (z - 0.56) / 0.11); k *= 1 - 0.30 * (u * u * (3 - 2 * u)); }   // 비크 V자 테이퍼
    pos.setX(i, x * k);
  }
  pos.needsUpdate = true;
  smoothNormalsByPos(geo);
  geo.translate(0, -0.86, -0.40);                     // steerG 로컬(P = 0, 0.86, 0.40)
  geo.computeBoundingSphere();
  SC_FAIR_GEO = geo;
  return geo;
}

SR.Actors.buildScooter = function(){
  const g = new THREE.Group();
  g.rotation.order = 'YXZ'; // yaw → pitch → roll (차체 로컬 피치/틸트)
  /* ============================================================
     v52 — 한국 배달 스쿠터(PCX·NMAX·슈퍼커브 감성) 실사 비율 전면 리모델링
     실측 기준: 앞바퀴 (0, 0.27, +0.66) · 뒷바퀴 (0, 0.27, -0.66) · 휠베이스 1.32m · 타이어 외경 0.54m
       · 플로어보드 상단 y 0.342 · 안장 상단 y 0.794 · 핸들바 그립 y 1.03 / x ±0.295 / z +0.17 · 미러 y 1.215
     · 정적 차체는 머티리얼별 1메시로 병합(드로우콜 절감), 조향 그룹(핸들바·그립·브레이크 레버·미러·거치대·
       프론트 카울·윈드쉴드·헤드램프·포크·프론트 휀더·앞바퀴)은 스티어링 헤드 피벗 P=(0, 0.86, 0.40) 레익축 회전
     · 거치대는 핸들바 중앙 상단 짧은 마운트에 실제 폰 크기(≈0.10×0.17m)로 장착
     ============================================================ */
  const bodyMat = new THREE.MeshStandardMaterial({color:0xdfe3ea, roughness:0.34, metalness:0.42, envMapIntensity:1.15});
  const accentMat = new THREE.MeshBasicMaterial({color:0xff5c8a});
  const darkMat = SR.mat(0x111219);
  const seatMat = SR.mat(0x15161c);
  const chromeMat = SR.matStd(0xc8ccd8, 0.25, 0.9);
  const alloyMat = new THREE.MeshStandardMaterial({color:0x2a2e3a, roughness:0.32, metalness:0.85, envMapIntensity:1.0});
  const tireMat = SR.mat(0x0a0b10);
  const rubberMat = SR.mat(0x14151b);
  const glassMat = new THREE.MeshStandardMaterial({color:0xb9d2e6, roughness:0.06, metalness:0.12, transparent:true, opacity:0.24, depthWrite:false, side:THREE.DoubleSide, envMapIntensity:1.4});
  const mirrorMat = new THREE.MeshStandardMaterial({color:0x2b3240, roughness:0.12, metalness:0.86, envMapIntensity:1.2});
  // 야간 안전 반사띠 (살짝 은은하게 발광)
  const reflMat = new THREE.MeshStandardMaterial({color:0xe8eef8, roughness:0.24, metalness:0.55, emissive:0x7f95b5, emissiveIntensity:0.5});
  const bm = boxMats();
  const boxMat = bm[4]; // 뒷면(서울배달) 머티리얼 — applyScooterLook 에서 레벨 색상 적용

  // ---------- 지오메트리 & 머지 헬퍼 ----------
  const SPH = G.sphere, SPL = G.sphereLo, UBOX = G.box, UCYL = G.cyl, CYL8 = G.cyl8, UPLANE = G.plane;
  const GEO = {
    tire: new THREE.TorusGeometry(0.215, 0.055, 10, 26).rotateY(Math.PI/2),          // 외경 0.27 · 폭 0.11 (프론트)
    rearTire: new THREE.TorusGeometry(0.205, 0.065, 10, 26).rotateY(Math.PI/2),     // 외경 0.27 · 폭 0.13 (리어 120/130 감성)
    fender: new THREE.TorusGeometry(0.300, 0.034, 6, 18, Math.PI).rotateY(Math.PI/2),
    hugger: new THREE.TorusGeometry(0.295, 0.030, 6, 14, Math.PI * 0.92).rotateY(Math.PI/2),
    bodyCowl: new THREE.CapsuleGeometry(0.17, 0.46, 6, 14),
    shieldPod: new THREE.CapsuleGeometry(0.14, 0.28, 6, 16),          // 고정 레그실드 (세로 캡슐 포드)
    lens: new THREE.CapsuleGeometry(0.028, 0.15, 4, 8).rotateZ(Math.PI/2),   // LED 헤드램프 바
    seat: new THREE.CapsuleGeometry(0.145, 0.44, 6, 14),
    tailBar: new THREE.CapsuleGeometry(0.03, 0.26, 4, 8).rotateZ(Math.PI/2),
    muffler: new THREE.CylinderGeometry(0.062, 0.052, 0.44, 14).rotateX(Math.PI/2)
  };
  const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _up = new THREE.Vector3(0,1,0);
  const push = (list, geo, px,py,pz, sx,sy,sz, rx,ry,rz)=>{
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx||0, ry||0, rz||0, 'XYZ'));
    list.push({geo:geo, m:new THREE.Matrix4().compose(new THREE.Vector3(px||0,py||0,pz||0), q, new THREE.Vector3(sx==null?1:sx, sy==null?1:sy, sz==null?1:sz))});
  };
  const strut = (list, a, b, r, geo)=>{
    _v1.set(a[0],a[1],a[2]); _v2.set(b[0],b[1],b[2]);
    const len = _v1.distanceTo(_v2);
    const q = new THREE.Quaternion().setFromUnitVectors(_up, _v2.clone().sub(_v1).normalize());
    list.push({geo:geo || CYL8, m:new THREE.Matrix4().compose(_v1.clone().add(_v2).multiplyScalar(0.5), q, new THREE.Vector3(r, len, r))});
  };
  const mergeParts = (list)=>{
    const pos=[], nor=[], uv=[];
    for(let i=0;i<list.length;i++){
      const it = list[i], src = it.geo;
      const gg = src.index ? src.toNonIndexed() : src.clone();
      gg.applyMatrix4(it.m);
      const p = gg.attributes.position.array;
      for(let k=0;k<p.length;k++) pos.push(p[k]);
      const n = gg.attributes.normal ? gg.attributes.normal.array : null;
      if(n) for(let k=0;k<n.length;k++) nor.push(n[k]); else for(let k=0;k<p.length;k++) nor.push(0);
      const u = gg.attributes.uv ? gg.attributes.uv.array : null;
      const vc = p.length / 3;
      if(u) for(let k=0;k<u.length;k++) uv.push(u[k]); else for(let k=0;k<vc*2;k++) uv.push(0);
      gg.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    out.computeBoundingSphere();
    return out;
  };
  const mkMerged = (list, mat, parent)=>{
    const m = new THREE.Mesh(mergeParts(list), mat);
    m.frustumCulled = false;
    parent.add(m);
    return m;
  };

  // ---------- 바퀴 (토러스 타이어 + 알로이 림/스포크 + 프론트 디스크) ----------
  const wheels = [];
  const mkTire = (parent, lx, ly, lz, isRear)=>{
    const pivot = new THREE.Group(); pivot.position.set(lx, ly, lz);
    const tire = new THREE.Mesh(isRear ? GEO.rearTire : GEO.tire, tireMat); pivot.add(tire);
    const rl = [];
    push(rl, UCYL, 0,0,0, 0.145, 0.062, 0.145, 0,0,Math.PI/2);           // 림
    push(rl, UCYL, 0,0,0, 0.050, 0.078, 0.050, 0,0,Math.PI/2);           // 허브
    for(let k=0;k<5;k++) push(rl, UBOX, 0,0,0, 0.016, 0.265, 0.024, k*Math.PI/5, 0, 0);   // 스포크 5
    if(!isRear){                                                           // 프론트 브레이크 디스크
      push(rl, UCYL, 0.060,0,0, 0.095, 0.008, 0.095, 0,0,Math.PI/2);
    }
    const rim = new THREE.Mesh(mergeParts(rl), alloyMat); pivot.add(rim);
    parent.add(pivot); wheels.push(pivot); return pivot;
  };
  mkTire(g, 0, 0.27, -0.66, true);                                         // 뒷바퀴 (정적 차체)

  // ---------- 정적 차체 (스티어링 그룹 밖) ----------
  const paint = [], darks = [], alloys = [], rubbers = [], seats = [];
  // 언더시트 리어 카울 (매끈한 캡슐 바디 — 폭 0.35 · 높이 0.27 · 길이 0.80)
  push(paint, GEO.bodyCowl, 0, 0.575, -0.40, 1.0, 1.0, 0.74, Math.PI/2, 0, 0);
  // 테일 카울 (뒤로 갈수록 좁아지며 살짝 들린 꼬리)
  push(paint, SPH, 0, 0.60, -0.72, 0.155, 0.118, 0.185);
  // 사이드 스컬프트 패널 (바디에 붙는 완만한 입체감)
  for(const sx of [-1,1]) push(paint, SPH, sx*0.140, 0.555, -0.37, 0.028, 0.10, 0.27);
  // 시트 앞 인너 패널
  push(paint, SPH, 0, 0.60, -0.065, 0.145, 0.155, 0.105);
  // 고정 레그실드 (앞 페어링 — 플로어보드→핸들 앞까지 매끈한 세로 포드 · 상단이 뒤로 눕는 실루엣)
  push(paint, GEO.shieldPod, 0, 0.60, 0.405, 1.22, 1.0, 0.40, -0.26, 0, 0);
  push(paint, SPH, 0, 0.385, 0.39, 0.165, 0.07, 0.05);
  // 검정 인너 판넬(무릎 쪽) · 바디 하단 록커 · 사이드 벤트 포인트
  push(darks, SPH, 0, 0.555, 0.362, 0.155, 0.20, 0.018, -0.26, 0, 0);
  push(darks, UBOX, 0, 0.452, -0.40, 0.295, 0.045, 0.66);
  for(const sx of [-1,1]) push(darks, SPH, sx*0.170, 0.535, -0.52, 0.010, 0.055, 0.16);
  // 플로어보드 슬래브 · 고무 매트 (상단 y 0.342)
  push(darks, UBOX, 0, 0.305, 0.19, 0.40, 0.05, 0.46);
  push(rubbers, UBOX, 0, 0.335, 0.16, 0.33, 0.014, 0.34);
  // 엔진/파이널 드라이브 · 스윙암 (바디 안으로 최대한 숨김)
  push(darks, UBOX, 0, 0.47, -0.42, 0.16, 0.10, 0.26);
  push(darks, UBOX, 0, 0.29, -0.53, 0.17, 0.045, 0.30);
  // 리어 허거 (뒷바퀴 위 아치) · 머드플랩
  push(darks, GEO.hugger, 0, 0.27, -0.66, 1.70, 1, 1);
  push(darks, UBOX, 0, 0.215, -0.945, 0.115, 0.085, 0.02, 0.25, 0, 0);
  // ---------- v77 — 리어 스틸 캐리어 (v60 Lv1 실측 → 레벨별 지오메트리 rackDark/rackAlloy 로 분리) ----------
  //   받침 플레이트·스틸 레일·크로스바 3열·리어 범퍼바·모서리 클램프 4·볼트·지지 스트럿 2쌍은
  //   아래 buildScooter 끝에서 carrierGeo('scooter', boxLv) 메시로 생성하고 applyScooterLook 이 레벨마다 교체한다.
  // 테일램프 하우징 (정적) · 번호판 브래킷/프레임은 v78 — carrierGeo('scooter', lv).dark 로 편입(레벨별 테일 ↔ 리어 범퍼바 마운트)
  push(darks, UBOX, 0, 0.665, -0.895, 0.30, 0.065, 0.045);
  // v78 — 이전의 고정 번호판 스템/프레임 push(darks, 0.555/-0.905 · 0.495/-0.928)는 carrierGeo 의 dark 로 이동
  // 머플러 + 팁 + 방열 가드 (라이더 오른쪽 = -x)
  push(alloys, GEO.muffler, -0.195, 0.345, -0.55, 1, 1, 1);
  push(alloys, UCYL, -0.195, 0.345, -0.79, 0.042, 0.07, 0.042, Math.PI/2, 0, 0);
  push(alloys, UBOX, -0.255, 0.375, -0.52, 0.028, 0.06, 0.28);
  // 리어 쇽업소버 (좌·우) + 스프링
  for(const sx of [-1,1]){
    strut(alloys, [sx*0.105, 0.28, -0.655], [sx*0.125, 0.565, -0.555], 0.016);
    strut(darks, [sx*0.11, 0.34, -0.633], [sx*0.12, 0.50, -0.585], 0.030);
  }
  // 슬림 안장 (상단 y 0.794) + 패신저 시트 살짝 높게
  push(seats, GEO.seat, 0, 0.71, -0.38, 1.05, 1.0, 0.58, Math.PI/2, 0, 0);
  push(seats, SPH, 0, 0.764, -0.655, 0.145, 0.038, 0.15);

  const paintMesh = mkMerged(paint, bodyMat, g);
  const darkMesh = mkMerged(darks, darkMat, g);
  const alloyMesh = mkMerged(alloys, alloyMat, g);
  const rubberMesh = mkMerged(rubbers, rubberMat, g);
  const seatMesh = mkMerged(seats, seatMat, g);
  const muffler = alloyMesh;

  // ---------- 조향 그룹 (스티어링 헤드 피벗 P = (0, 0.86, 0.40) · 레익 축) ----------
  const PX = 0, PY = 0.86, PZ = 0.40;
  const steerAxis = new THREE.Vector3(0, 0.86 - 0.27, 0.40 - 0.66).normalize();   // 아래(앞바퀴 축)→위(스티어링 헤드) 방향 레익 축
  const steerG = new THREE.Group();
  steerG.position.set(PX, PY, PZ);
  g.add(steerG);
  const S = (x,y,z)=>[x - PX, y - PY, z - PZ];
  const spaint = [], sdarks = [], salloys = [], srubbers = [], smirror = [], shead = [];
  let L;
  // v53 — 프론트 일체형 페어링 쉘 (ExtrudeGeometry · 구체 4개 카울 제거 → 매끈한 매시브 프론트 마스크)
  spaint.push({geo:scFairingGeo(), m:new THREE.Matrix4()});
  // 헤드램프 하우징(어두운 베젤) · 사이드 인테이크 슬릿 · 숄더 라인 · 하단 턱 트림
  L = S(0, 0.886, 0.630); push(sdarks, SPH, L[0], L[1], L[2], 0.145, 0.042, 0.030);
  for(const sx of [-1,1]){
    L = S(sx*0.102, 0.835, 0.515); push(sdarks, UBOX, L[0], L[1], L[2], 0.012, 0.028, 0.110, -0.15, sx*0.28, 0);
    L = S(sx*0.112, 0.925, 0.415); push(sdarks, UBOX, L[0], L[1], L[2], 0.010, 0.010, 0.160, -0.05, sx*0.24, 0);
  }
  L = S(0, 0.665, 0.520); push(sdarks, SPH, L[0], L[1], L[2], 0.050, 0.014, 0.090, -0.30, 0, 0);
  // 프론트 휀더 (앞바퀴 아치 — 블랙 플라스틱)
  L = S(0, 0.27, 0.66);   push(sdarks, GEO.fender, L[0], L[1], L[2], 1.75, 1, 1);
  // 핸들바 · 클램프 · 스템 · 스위치 박스 · 포크 슬라이더
  L = S(0, 1.03, 0.17);
  push(sdarks, UCYL, L[0], L[1], L[2], 0.016, 0.50, 0.016, 0, 0, Math.PI/2);
  push(sdarks, UCYL, L[0], L[1], L[2], 0.032, 0.13, 0.032, 0, 0, Math.PI/2);
  strut(sdarks, S(0, 0.905, 0.365), S(0, 1.015, 0.19), 0.030);
  for(const sx of [-1,1]) push(sdarks, UBOX, L[0] + sx*0.235, L[1], L[2], 0.055, 0.042, 0.062);
  for(const sx of [-1,1]) strut(sdarks, S(sx*0.075, 0.27, 0.66), S(sx*0.07, 0.57, 0.545), 0.027);
  // 포크 상단 튜브 · 트리플 클램프 · 브레이크 레버 · 프론트 액슬
  for(const sx of [-1,1]){
    strut(salloys, S(sx*0.07, 0.57, 0.545), S(sx*0.055, 0.875, 0.405), 0.017);
    L = S(sx*0.272, 1.048, 0.225); push(salloys, UBOX, L[0], L[1], L[2], 0.125, 0.013, 0.020, 0, sx*0.22, 0);
  }
  L = S(0, 0.875, 0.405); push(salloys, UBOX, L[0], L[1], L[2], 0.165, 0.032, 0.058);
  L = S(0, 0.27, 0.66);   push(salloys, UCYL, L[0], L[1], L[2], 0.018, 0.19, 0.018, 0, 0, Math.PI/2);
  // 고무 그립 (x ±0.295 · y 1.03 · z 0.17)
  for(const sx of [-1,1]){
    L = S(sx*0.295, 1.03, 0.17);
    push(srubbers, UCYL, L[0], L[1], L[2], 0.024, 0.125, 0.024, 0, 0, Math.PI/2);
  }
  // 사이드미러 (스탠드 + 미러 하우징) — 핸들 뷰에서 숨김(rMirrorParts)
  for(const sx of [-1,1]){
    strut(smirror, S(sx*0.215, 1.045, 0.17), S(sx*0.335, 1.20, 0.16), 0.009);
    L = S(sx*0.345, 1.215, 0.155); push(smirror, SPH, L[0], L[1], L[2], 0.052, 0.038, 0.012, -0.10, 0, sx*0.06);
  }
  // 헤드램프 렌즈 (전면 LED 바 — v53 페어링 프론트 면에 맞춰 이동)
  L = S(0, 0.886, 0.648); push(shead, GEO.lens, L[0], L[1], L[2], 1, 1, 1, 0, 0, 0);

  const steerPaint = mkMerged(spaint, bodyMat, steerG);
  const steerDark = mkMerged(sdarks, darkMat, steerG);
  const steerAlloy = mkMerged(salloys, alloyMat, steerG);
  const steerRubber = mkMerged(srubbers, rubberMat, steerG);
  const mirrorMesh = mkMerged(smirror, mirrorMat, steerG);
  const headMat = new THREE.MeshBasicMaterial({color:0xfff6da, fog:false});
  const headMesh = mkMerged(shead, headMat, steerG);
  // 윈드쉴드 (반투명 유리 — 카울 상단에서 매끈하게 솟음)
  const shield = new THREE.Mesh(SPH, glassMat);
  L = S(0, 1.13, 0.435); shield.position.set(L[0], L[1], L[2]); shield.scale.set(0.15, 0.17, 0.032); steerG.add(shield);
  // 그립 앵커 (IK 타깃 — 스티어링 그룹 로컬)
  const gripL = new THREE.Object3D(); L = S(0.295, 1.03, 0.17); gripL.position.set(L[0], L[1], L[2]); steerG.add(gripL);
  const gripR = new THREE.Object3D(); L = S(-0.295, 1.03, 0.17); gripR.position.set(L[0], L[1], L[2]); steerG.add(gripR);
  // 앞바퀴 (조향 그룹 자식 — 롤링은 pivot.rotation.x)
  const frontWheel = mkTire(steerG, 0, 0.27 - PY, 0.66 - PZ, false);

  // ---------- 핸들 중앙 상단 스마트폰 거치대 (실제 폰 크기 ≈ 0.10×0.17m) ----------
  const phoneMount = SR.Actors.buildPhoneMount();
  L = S(0, 1.125, 0.17);
  phoneMount.position.set(L[0], L[1], L[2]);
  phoneMount.rotation.set(-0.52, Math.PI, 0);
  phoneMount.scale.setScalar(0.36);
  steerG.add(phoneMount);
  const headGlow = SR.glowSprite(T.glow('#fff1c4'), 0xfff1c4, 0.44, 0.7);
  L = S(0, 0.886, 0.688); headGlow.position.set(L[0], L[1], L[2]); headGlow.scale.set(0.34, 0.34, 1); headGlow.material.opacity = 0.48; steerG.add(headGlow);

  // ---------- 테일램프 · 번호판 · 라이팅 ----------
  const tailMat = new THREE.MeshBasicMaterial({color:0xff2d4a, fog:false, toneMapped:false});
  const tail = new THREE.Mesh(GEO.tailBar, tailMat); tail.position.set(0, 0.665, -0.922); g.add(tail);
  const tailGlow = SR.glowSprite(T.glow('#ff2d4a'), 0xff2d4a, 0.30, 0.44); tailGlow.position.set(0, 0.665, -0.94); g.add(tailGlow);
  const tailHalo = SR.glowSprite(T.glow('#ff4d66'), 0xff4d66, 0.62, 0.13); tailHalo.position.set(0, 0.665, -0.96); g.add(tailHalo);
  // 젖은 도로 위 빨간 후미등 반사 (부드럽고 은은하게)
  const tailStreak = new THREE.Mesh(UPLANE, new THREE.MeshBasicMaterial({map:T.pool('#ff2d4a'), color:0xff2d4a, transparent:true, opacity:0.18, depthWrite:false, blending:THREE.AdditiveBlending, fog:false}));
  tailStreak.rotation.x = -Math.PI/2; tailStreak.scale.set(0.72, 4.0, 1); tailStreak.position.set(0, 0.052, -2.5); g.add(tailStreak);
  // 번호판 + 번호판 조명
  const plate = new THREE.Mesh(UPLANE, new THREE.MeshBasicMaterial({map:T.plate('3726', '서울'), fog:false}));
  plate.scale.set(0.25, 0.11, 1); plate.position.set(0, 0.495, -0.942); plate.rotation.y = Math.PI; g.add(plate);
  const plateLamp = new THREE.Mesh(UBOX, new THREE.MeshBasicMaterial({color:0xfff4d8, fog:false}));
  plateLamp.scale.set(0.07, 0.018, 0.01); plateLamp.position.set(0, 0.578, -0.924); g.add(plateLamp);

  // 헤드라이트 스포트라이트 + 지면 광원
  const spot = new THREE.SpotLight(0xfff0cf, 2.6, 42, 0.62, 0.6, 1.4);
  spot.position.set(0, 0.88, 0.70);
  const spotTarget = new THREE.Object3D(); spotTarget.position.set(0, 0.05, 14);
  g.add(spotTarget); spot.target = spotTarget; g.add(spot);
  const beamPool = new THREE.Mesh(UPLANE, new THREE.MeshBasicMaterial({map:T.pool('#ffe8b0'), color:0xffe8b0, transparent:true, opacity:0.38, depthWrite:false, blending:THREE.AdditiveBlending, fog:false}));
  beamPool.rotation.x = -Math.PI/2; beamPool.scale.set(4.6, 11, 1); beamPool.position.set(0, 0.045, 6.4); g.add(beamPool);

  // ---------- 배달통 (다면 텍스처 · v56 몰딩 림/스트랩/모서리 프로텍터/레벨 악센트 띠 — boxMesh 로컬 좌표) ----------
  const boxG = new THREE.Group(); boxG.position.set(0, 1.31, -1.00); g.add(boxG);
  const boxMesh = new THREE.Mesh(UBOX, bm); boxMesh.rotation.y = Math.PI; boxG.add(boxMesh);
  const bd = boxDetailSpecs(), bdark = [], brefl = [], bacc = [];
  for(const sp of bd.dark) push(bdark, UBOX, sp[0],sp[1],sp[2],sp[3],sp[4],sp[5],sp[6],sp[7],sp[8]);
  for(const sp of bd.refl) push(brefl, UBOX, sp[0],sp[1],sp[2],sp[3],sp[4],sp[5],sp[6],sp[7],sp[8]);
  for(const sp of bd.accent) push(bacc, UBOX, sp[0],sp[1],sp[2],sp[3],sp[4],sp[5],sp[6],sp[7],sp[8]);
  boxMesh.add(new THREE.Mesh(mergeParts(bdark), darkMat));
  boxMesh.add(new THREE.Mesh(mergeParts(brefl), reflMat));
  const boxAccentMat = boxAccentMaterial();
  boxMesh.add(new THREE.Mesh(mergeParts(bacc), boxAccentMat));

  // neon strips (Lv3+) & underglow (Lv4)
  const neonList = [];
  for(const sx of [-1,1]) push(neonList, UBOX, sx*0.172, 0.565, 0.450, 0.022, 0.30, 0.022, -0.27, 0, 0);
  const neonMesh = new THREE.Mesh(mergeParts(neonList), accentMat); neonMesh.visible = false; g.add(neonMesh);
  const neonL = [neonMesh];
  const under = new THREE.Mesh(UPLANE, new THREE.MeshBasicMaterial({map:T.pool('#5ce1e6'), color:0x5ce1e6, transparent:true, opacity:0.55, depthWrite:false, blending:THREE.AdditiveBlending, fog:false}));
  under.rotation.x = -Math.PI/2; under.scale.set(1.9, 2.7, 1); under.position.y = 0.04; g.add(under);

  // ---------- 숨김 박스 라이더 (호환용 — v38 이후 3D 리깅 아바타가 표시 · applyRiderOutfit/applyGender refs 유지) ----------
  const rider = new THREE.Group(); rider.position.set(0, 0.68, -0.30); rider.visible = false; g.add(rider);
  const rJacket = new THREE.MeshLambertMaterial({color:0x20232e});
  const rPants = new THREE.MeshLambertMaterial({color:0x2d4166});
  const rHelmet = new THREE.MeshStandardMaterial({color:0xf0f2f7, roughness:0.22, metalness:0.15, envMapIntensity:1.2});
  const rDark = SR.mat(0x191b24);
  const rTorso = new THREE.Mesh(UBOX, rJacket); rTorso.scale.set(0.44, 0.56, 0.28); rTorso.position.set(0, 0.42, 0.02); rTorso.rotation.x = 0.2; rider.add(rTorso);
  const rCoat = new THREE.Mesh(UBOX, rJacket); rCoat.scale.set(0.5, 0.44, 0.34); rCoat.position.set(0, 0.06, -0.13); rCoat.rotation.x = 0.3; rider.add(rCoat);
  const rHood = new THREE.Mesh(SPL, rJacket); rHood.scale.set(0.25, 0.2, 0.2); rHood.position.set(0, 0.68, -0.17); rider.add(rHood);
  const rStripe = new THREE.Mesh(UBOX, reflMat); rStripe.scale.set(0.38, 0.055, 0.022); rStripe.position.set(0, 0.43, -0.158); rStripe.rotation.x = 0.2; rider.add(rStripe);
  const rStripe2 = new THREE.Mesh(UBOX, reflMat); rStripe2.scale.set(0.38, 0.03, 0.02); rStripe2.position.set(0, 0.335, -0.143); rStripe2.rotation.x = 0.2; rider.add(rStripe2);
  const scShoulders = [];
  for(const sx of [-1, 1]){
    const sh = new THREE.Mesh(SPL, rJacket); sh.scale.set(0.115, 0.1, 0.125); sh.position.set(sx*0.255, 0.62, 0.08); sh.userData.sz = [0.115, 0.1, 0.125]; sh.userData.sx = sx*0.255; rider.add(sh); scShoulders.push(sh);
  }
  const rNeck = new THREE.Mesh(CYL8, skinMat('woman')); rNeck.scale.set(0.058, 0.11, 0.058); rNeck.position.set(0, 0.74, 0.045); rider.add(rNeck);
  const rHeadPivot = new THREE.Group(); rHeadPivot.position.set(0, 0.83, 0.055); rHeadPivot.rotation.x = -0.1; rider.add(rHeadPivot);
  const rHeadG = mkHead('woman', 0x241a15, 'long'); rHeadG.position.set(0, 0.105, 0.01); rHeadPivot.add(rHeadG);
  const rHelm = mkHelmet(rHelmet); rHelm.position.set(0, 0.105, 0.008); rHeadPivot.add(rHelm);
  const mkRiderArm = (sx)=>{
    const sh = new THREE.Group(); sh.position.set(sx*0.262, 0.60, 0.10); rider.add(sh);
    const up = new THREE.Mesh(UBOX, rJacket); up.scale.set(0.115, 0.30, 0.125); up.position.set(0, -0.15, 0); sh.add(up);
    const el = new THREE.Group(); el.position.set(0, -0.30, 0); sh.add(el);
    const fo = new THREE.Mesh(UBOX, rJacket); fo.scale.set(0.10, 0.28, 0.11); fo.position.set(0, -0.14, 0); el.add(fo);
    const hd = new THREE.Mesh(SPL, skinMat('woman')); hd.scale.set(0.062, 0.058, 0.066); hd.position.set(0, -0.30, 0); el.add(hd);
    sh.rotation.x = -1.12; sh.rotation.z = -sx*0.10; el.rotation.x = -0.5;
    return {sh:sh, el:el};
  };
  const rArmL = mkRiderArm(-1), rArmR = mkRiderArm(1);
  for(const sx of [-1, 1]){
    const hip = new THREE.Group(); hip.position.set(sx*0.17, 0.14, 0.02); rider.add(hip);
    const thigh = new THREE.Mesh(UBOX, rPants); thigh.scale.set(0.16, 0.16, 0.5); thigh.position.set(0, -0.01, 0.24); hip.add(thigh);
    const knee = new THREE.Group(); knee.position.set(0, -0.03, 0.5); hip.add(knee);
    const shin = new THREE.Mesh(UBOX, rPants); shin.scale.set(0.14, 0.42, 0.15); shin.position.set(0, -0.21, 0); knee.add(shin);
    const shoe = new THREE.Mesh(UBOX, rDark); shoe.scale.set(0.16, 0.12, 0.3); shoe.position.set(0, -0.44, 0.07); knee.add(shoe);
    knee.rotation.x = -0.1;
  }

  const shadow = contactShadow(1.15, 2.05, 0.95); g.add(shadow);
  const rMirrorParts = [mirrorMesh];
  // ---------- v77 — 리어 스틸 캐리어 메시 (레벨별 지오메트리 교체 · Lv1 = v60 좌표 그대로) ----------
  const rackDark = new THREE.Mesh(carrierGeo('scooter', 1).dark, darkMat); rackDark.frustumCulled = false; g.add(rackDark);
  const rackAlloy = new THREE.Mesh(carrierGeo('scooter', 1).alloy, alloyMat); rackAlloy.frustumCulled = false; g.add(rackAlloy);

  const refs = {
    g:g, bodyMat:bodyMat, accentMat:accentMat, boxMat:boxMat, boxMats:bm, boxMesh:boxMesh, boxG:boxG, boxAccentMat:boxAccentMat, boxLogoClear:BOX_LOGO_CLEAR, wheels:wheels, frontWheel:frontWheel,
    rackDark:rackDark, rackAlloy:rackAlloy, rackSpec:boxCarrierSpec('scooter', 1), v77Rack:true, plate:plate, plateLamp:plateLamp, v78Plate:true,
    neonL:neonL, under:under, beamPool:beamPool, spot:spot, headGlow:headGlow, tailGlow:tailGlow, tailHalo:tailHalo, tailMat:tailMat, tailStreak:tailStreak, shadow:shadow,
    phoneMount:phoneMount, riderGroup:rider, shoulders:scShoulders, rMirrorParts:rMirrorParts, reflMat:reflMat, muffler:muffler,
    steerG:steerG, steerAxis:steerAxis, steerAmp:0.26, gripL:gripL, gripR:gripR,
    deckTopY:0.342, seatTopY:0.794, handlebarY:1.03, gripX:0.295, wheelR:0.27, v52:true, v53:true, fairing:!!SC_FAIR_GEO,
    v60Rack:{ plate:{x:0.26, z0:-1.27, z1:-0.73, top:0.848}, railX:0.272, clampX:0.314, barZ:-1.302, barY:0.836, struts:4, boxBottom:0.848 },
    rider:{jacket:rJacket, pants:rPants, helmet:rHelmet, torso:rTorso, coat:rCoat, hood:rHood,
      helm:rHelm, dome:rHelm.userData.shell, visor:rHelm.userData.shield, chin:rHelm.userData.chin,
      peak:rHelm.userData.peak, strap:rHelm.userData.strap,
      headPivot:rHeadPivot, headG:rHeadG, armL:rArmL.sh, armR:rArmR.sh}
  };
  g.userData.refs = refs;
  SR.Actors.applyScooterLook(g, 1, 1);
  SR.Actors.applyRiderOutfit(g, SR.DATA.defaultOutfit);
  return g;
};

SR.Actors.applyScooterLook = function(g, scooterLv, boxLv){
  const r = g.userData.refs, D = SR.DATA;
  const sl = D.scooterLevels[U.clamp(scooterLv,1,4)-1];
  const lv = U.clamp(boxLv,1,4);
  const bl = D.boxLevels[lv-1];
  r.bodyMat.color.set(sl.body).convertSRGBToLinear();
  r.accentMat.color.set(sl.accent).convertSRGBToLinear();
  if(r.boxMats) for(const m of r.boxMats){ if(m && m.color) m.color.set(bl.color).convertSRGBToLinear(); }
  else r.boxMat.color.set(bl.color).convertSRGBToLinear();
  // v77 — 레벨별 리어 캐리어 스케일·오프셋 정합 (Lv1 은 v60 좌표 그대로 · Lv2~4 는 k=size/0.58 로 x·z 확장 + 박스 뒤로 이동)
  const sp = boxCarrierSpec('scooter', lv);
  if(r.rackDark && r.rackAlloy){ const cg = carrierGeo('scooter', lv); r.rackDark.geometry = cg.dark; r.rackAlloy.geometry = cg.alloy; }
  r.rackSpec = sp;
  // v78 — 번호판 후면 가시성: 위치·각도를 레벨별 스펙(sp.plate)으로 갱신 (Lv1 = 테일 v60 그대로 · Lv2~4 = 리어 범퍼바 아래 틸트 마운트)
  if(r.plate && sp.plate){ r.plate.position.set(0, sp.plate.y, sp.plate.z); r.plate.rotation.set(sp.plate.rx || 0, Math.PI, 0); }
  if(r.plateLamp && sp.plate){ r.plateLamp.position.set(0, sp.plate.lampY, sp.plate.lampZ); }
  r.boxMesh.scale.set(bl.size, bl.size*BOX_H, bl.size);   // v44 — 높이 비율 0.72 (상체·허리 시인성 · 텍스처 비율 동일)
  r.boxG.position.set(0, sp.top + bl.size*BOX_H*0.5, sp.boxZ);   // v77 — 앞면 고정(z) · 뒤로 확장 · 캐리어 상단 y 밀착(공중 부양 0)
  if(r.boxAccentMat){ const ac = bl.accent || bl.color; r.boxAccentMat.color.set(ac).convertSRGBToLinear(); if(r.boxAccentMat.emissive) r.boxAccentMat.emissive.set(ac).convertSRGBToLinear(); }
  r.neonL.forEach(n=>{ n.material = r.accentMat; n.visible = scooterLv>=3; });
  r.under.visible = scooterLv>=4;
  r.under.material.color.set(sl.accent);
};

SR.Actors.applyRiderOutfit = function(g, outfit){
  const r = g.userData.refs.rider;
  r.jacket.color.set(outfit.jacket.color).convertSRGBToLinear();
  r.pants.color.set(outfit.pants.color).convertSRGBToLinear();
  r.helmet.color.set(outfit.helmet.color).convertSRGBToLinear();
  const st = outfit.jacket.style;
  const longCoat = (st==='trench' || st==='santa' || st==='hanbok'); // 기장 긴 코트(시즌 한정 스킨 포함)
  r.torso.scale.set(st==='padding'?0.58:st==='santa'?0.52:st==='hanbok'?0.5:st==='hood'?0.5:longCoat?0.48:0.44, st==='padding'?0.64:0.56, st==='padding'?0.4:0.28);
  r.coat.visible = longCoat;
  r.hood.visible = (st==='hood');
  const hs = outfit.helmet.style;
  r.helm.visible = hs!=='none';
  r.dome.visible = hs!=='none';
  r.peak.visible = hs==='open';
  r.strap.visible = hs==='open';
  r.visor.visible = hs==='full';
  r.chin.visible = hs==='full';
};

/* ---------- 탈것 바디 컬러 · 💎 캐시 전용 한정판 연출 ---------- */
SR.Actors.applyVehicleVariant = function(g, v){
  if(!g || !v || !g.userData || !g.userData.refs) return;
  const r = g.userData.refs;
  const kind = v.kind || '';
  const color = v.color || '#ffffff', accent = v.accent || '#ffffff';
  if(r.bodyMat && r.bodyMat.color) r.bodyMat.color.set(color);
  if(r.accentMat && r.accentMat.color) r.accentMat.color.set(accent);
  if(r.accentMat && r.accentMat.emissive) r.accentMat.emissive.set(accent);   // v54 — 바이크 accent 스탠다드 머티리얼 발광 동기화
  if(r.under && r.under.material && r.under.material.color) r.under.material.color.set(accent);
  if(r.under) r.under.scale.set(kind === 'super' ? 3.4 : 2.2, kind === 'super' ? 6.4 : 3.6, 1);
  if(!g.userData._varEx) g.userData._varEx = {};
  const ex = g.userData._varEx;
  const want = v.variant || '';
  if(want && !ex[want]){
    const grp = new THREE.Group(); grp.visible = false;
    const neon = (c)=>new THREE.MeshBasicMaterial({color:c, fog:false, toneMapped:false});
    if(want === 'gold' && kind === 'super'){
      for(const w of (r.wheels || [])){
        const gl = SR.glowSprite(T.glow('#ffd76a'), 0xffd76a, 0.78, 0.5);
        gl.position.copy(w.position); gl.position.y += 0.05; grp.add(gl);
      }
      const halo = SR.glowSprite(T.glow('#ffe08a'), 0xffe08a, 1.5, 0.28); halo.position.set(0, 1.5, 0.1); grp.add(halo);
      const pool = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:T.pool('#ffcf4d'), color:0xffcf4d, transparent:true, opacity:0.26, depthWrite:false, blending:THREE.AdditiveBlending, fog:false}));
      pool.rotation.x = -Math.PI/2; pool.scale.set(4.0, 7.0, 1); pool.position.y = 0.045; grp.add(pool);
      // v60 — 골드 한정판 트림: v58 곡면 사이드 포드·스커트·리어 윙·프론트 스플리터 실측 밀착 리본 (1메시 병합 · 관통 0 · 들뜸 0)
      if(!r.goldTrimMesh){
        r.goldTrimMesh = new THREE.Mesh(superGoldTrimGeo(), new THREE.MeshBasicMaterial({color:0xffe28a, fog:false, toneMapped:false, side:THREE.DoubleSide}));
        r.goldTrimMesh.name = 'goldTrim'; r.goldTrimMesh.frustumCulled = false; r.goldTrimMesh.userData.parts = SV_GOLD_TRIM_PARTS;
      }
      grp.add(r.goldTrimMesh);
    } else if(want === 'cyber' && kind === 'bike'){
      const trail = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:T.pool('#ff2fd0'), color:0xff2fd0, transparent:true, opacity:0.6, depthWrite:false, blending:THREE.AdditiveBlending, fog:false}));
      trail.rotation.x = -Math.PI/2; trail.scale.set(1.15, 4.4, 1); trail.position.set(0, 0.05, -2.1); grp.add(trail);
      const trail2 = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:T.pool('#5ce1e6'), color:0x5ce1e6, transparent:true, opacity:0.42, depthWrite:false, blending:THREE.AdditiveBlending, fog:false}));
      trail2.rotation.x = -Math.PI/2; trail2.scale.set(0.6, 3.4, 1); trail2.position.set(0, 0.06, -1.8); grp.add(trail2);
      const tg = SR.glowSprite(T.glow('#ff2fd0'), 0xff2fd0, 1.6, 0.8); tg.position.set(0, 1.0, -1.35); grp.add(tg);
      for(const s of [-1, 1]){
        const fin = new THREE.Mesh(G.cone, neon(0x5ce1e6));
        fin.scale.set(0.06, 0.32, 0.06); fin.position.set(s*0.34, 1.02, 0.78); fin.rotation.x = -1.05; fin.rotation.z = -s*0.35; grp.add(fin);
        const stripe = new THREE.Mesh(G.box, neon(0xff2fd0));
        stripe.scale.set(0.025, 0.05, 1.2); stripe.position.set(s*0.315, 0.62, 0.15); grp.add(stripe);
      }
    } else if(want === 'royal' && kind === 'heli'){
      const crystals = [[0, 2.08, 0.38, 0.2], [0.26, 2.00, 0.38, 0.12], [-0.26, 2.00, 0.38, 0.12]];   // v80 — 새 캐노피 지붕(y 2.04/1.97) 바로 위로 재배치(유리 밖)
      for(const c of crystals){
        const cr = new THREE.Mesh(G.octa, neon(0xffe066));
        cr.scale.setScalar(c[3]); cr.position.set(c[0], c[1], c[2]); grp.add(cr);
      }
      const ring = new THREE.Mesh(G.torus, neon(0xffd700));
      ring.scale.set(0.44, 0.44, 0.12); ring.rotation.x = Math.PI/2; ring.position.set(0, 2.36, 0.05); grp.add(ring);
      const hg = SR.glowSprite(T.glow('#ffe066'), 0xffe066, 5.2, 0.5); hg.position.set(0, 2.48, 0.05); grp.add(hg);
      for(const s of [-1, 1]){
        const sk = SR.glowSprite(T.glow('#ffd700'), 0xffd700, 1.1, 0.7); sk.position.set(s*0.82, 0.22, 1.2); grp.add(sk);
        const wing = new THREE.Mesh(G.box, neon(0xffe066));
        wing.scale.set(0.03, 0.06, 2.3); wing.position.set(s*0.675, 0.60, -0.42); grp.add(wing);   // v80 — 하부 동체(x ±0.65) 측면 사이드 레일로 밀착
      }
    }
    g.add(grp); ex[want] = grp;
  }
  for(const k in ex) ex[k].visible = (k === want);
};

/* ---------- 도보 캐릭터 ---------- */
SR.Actors.buildChar = function(){
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  const jacket = new THREE.MeshLambertMaterial({color:0x20232e});
  const pants = new THREE.MeshLambertMaterial({color:0x2d4166});
  const helmet = new THREE.MeshLambertMaterial({color:0xf0f2f7});
  const skin = skinMat('woman');
  const dark = SR.mat(0x15161d);

  const hips = new THREE.Mesh(G.box, pants); hips.scale.set(0.38, 0.2, 0.24); hips.position.set(0, 0.97, 0); body.add(hips);
  const torso = new THREE.Mesh(G.box, jacket); torso.scale.set(0.46, 0.6, 0.27); torso.position.set(0, 1.32, 0); body.add(torso);
  const chShoulders = [];
  for(const sx of [-1, 1]){
    const sh = new THREE.Mesh(G.sphereLo, jacket); sh.scale.set(0.115, 0.1, 0.13); sh.position.set(sx*0.255, 1.545, 0); sh.userData.sz = [0.115, 0.1, 0.13]; sh.userData.sx = sx*0.255; body.add(sh); chShoulders.push(sh);
  }
  const coat = new THREE.Mesh(G.box, jacket); coat.scale.set(0.5, 0.56, 0.31); coat.position.set(0, 0.84, 0); body.add(coat);
  const hood = new THREE.Mesh(G.sphereLo, jacket); hood.scale.set(0.27, 0.22, 0.22); hood.position.set(0, 1.58, -0.19); body.add(hood);
  const neck = new THREE.Mesh(G.cyl8, skin); neck.scale.set(0.065, 0.11, 0.065); neck.position.set(0, 1.63, 0); body.add(neck);

  // head pivot (neck joint)
  const headPivot = new THREE.Group(); headPivot.position.set(0, 1.7, 0); body.add(headPivot);
  const headG = mkHead('woman', 0x241a15, 'long'); headG.position.set(0, 0.115, 0); headPivot.add(headG);
  const helmG = mkHelmet(helmet); helmG.position.set(0, 0.115, 0); headPivot.add(helmG);

  // arms: shoulder → elbow → hand
  const mkArm = (sx)=>{
    const sh = new THREE.Group(); sh.position.set(sx*0.285, 1.52, 0); body.add(sh);
    const up = new THREE.Mesh(G.box, jacket); up.scale.set(0.115, 0.3, 0.125); up.position.set(0, -0.15, 0); sh.add(up);
    const el = new THREE.Group(); el.position.set(0, -0.30, 0); sh.add(el);
    const fo = new THREE.Mesh(G.box, jacket); fo.scale.set(0.1, 0.28, 0.11); fo.position.set(0, -0.14, 0); el.add(fo);
    const hand = new THREE.Mesh(G.sphereLo, skin); hand.scale.set(0.062, 0.062, 0.066); hand.position.set(0, -0.30, 0); el.add(hand);
    return {sh:sh, el:el};
  };
  const aL = mkArm(-1), aR = mkArm(1);

  // legs: hip → knee → shoe
  const mkLeg = (sx)=>{
    const hip = new THREE.Group(); hip.position.set(sx*0.115, 0.92, 0); body.add(hip);
    const th = new THREE.Mesh(G.box, pants); th.scale.set(0.16, 0.42, 0.18); th.position.set(0, -0.21, 0); hip.add(th);
    const kn = new THREE.Group(); kn.position.set(0, -0.43, 0); hip.add(kn);
    const shin = new THREE.Mesh(G.box, pants); shin.scale.set(0.14, 0.42, 0.16); shin.position.set(0, -0.21, 0); kn.add(shin);
    const shoe = new THREE.Mesh(G.box, dark); shoe.scale.set(0.16, 0.12, 0.3); shoe.position.set(0, -0.42, 0.055); kn.add(shoe);
    return {hip:hip, kn:kn};
  };
  const lL = mkLeg(-1), lR = mkLeg(1);

  const shadow = contactShadow(1.05, 0.95, 0.9); shadow.position.y = 0.03; g.add(shadow);

  const refs = {g:g, body:body, jacket:jacket, pants:pants, helmet:helmet, torso:torso, coat:coat, hood:hood, shoulders:chShoulders,
    headPivot:headPivot, headG:headG, helmG:helmG, dome:helmG.userData.shell, visor:helmG.userData.shield, chin:helmG.userData.chin,
    peak:helmG.userData.peak, strap:helmG.userData.strap,
    armL:aL.sh, armR:aR.sh, elbowL:aL.el, elbowR:aR.el,
    legL:lL.hip, legR:lR.hip, kneeL:lL.kn, kneeR:lR.kn,
    shadow:shadow, phase:Math.random()*6, breath:Math.random()*6, baseTorsoY:0.6};
  g.userData.refs = refs;
  SR.Actors.applyCharOutfit(g, SR.DATA.defaultOutfit);
  return g;
};

SR.Actors.applyCharOutfit = function(g, outfit){
  const r = g.userData.refs;
  r.jacket.color.set(outfit.jacket.color).convertSRGBToLinear();
  r.pants.color.set(outfit.pants.color).convertSRGBToLinear();
  r.helmet.color.set(outfit.helmet.color).convertSRGBToLinear();
  const st = outfit.jacket.style;
  const longCoat = (st==='trench' || st==='santa' || st==='hanbok');
  const ty = st==='padding'?0.68:st==='santa'?0.68:st==='hanbok'?0.64:longCoat?0.64:0.6;
  r.baseTorsoY = ty;
  r.torso.scale.set(st==='padding'?0.6:st==='santa'?0.56:st==='hanbok'?0.52:st==='hood'?0.52:longCoat?0.5:0.46, ty, st==='padding'?0.4:longCoat?0.32:0.27);
  r.coat.visible = longCoat;
  if(longCoat){
    r.coat.scale.set(st==='santa'?0.56:st==='hanbok'?0.54:0.5, st==='santa'?0.66:st==='hanbok'?0.62:0.56, st==='santa'?0.36:st==='hanbok'?0.34:0.31);
    r.coat.position.set(0, st==='hanbok'?0.86:0.84, 0);
  }
  r.hood.visible = (st==='hood');
  // 도보 캐릭터는 헬멧을 벗은 상태 (헬멧은 스쿠터 탑승 시 라이더가 착용 — 하차 시 얼굴·헤어 풀노출)
  r.helmG.visible = false;
};

/* 걷기 · 호흡 · 대기 애니메이션: speed m/s, t 초 */
SR.Actors.animateChar = function(g, dt, speed, t){
  const r = g.userData.refs;
  const moving = speed > 0.15;
  r.phase += dt * (moving ? 2.5 + speed*1.2 : 0);
  const amp = moving ? U.clamp(0.34 + speed*0.085, 0.34, 0.78) : 0;
  const s = Math.sin(r.phase), c = Math.cos(r.phase);
  if(moving){
    r.legL.rotation.x = -s * amp;
    r.legR.rotation.x =  s * amp;
    r.kneeL.rotation.x = Math.max(0, Math.sin(r.phase - 1.45)) * amp * 1.05 + 0.07;
    r.kneeR.rotation.x = Math.max(0, -Math.sin(r.phase - 1.45)) * amp * 1.05 + 0.07;
    r.armL.rotation.x =  s * amp * 0.78;
    r.armR.rotation.x = -s * amp * 0.78;
    r.elbowL.rotation.x = -(0.28 + Math.max(0, -s) * amp * 0.5);
    r.elbowR.rotation.x = -(0.28 + Math.max(0,  s) * amp * 0.5);
    r.armL.rotation.z = 0.075; r.armR.rotation.z = -0.075;
    r.body.position.y = Math.abs(c) * 0.045 - 0.015;
    r.body.rotation.x = 0.075 + amp*0.03;
    r.body.rotation.z = s * 0.035;
    r.body.rotation.y = -s * 0.055;
    r.headPivot.rotation.x = -0.05; r.headPivot.rotation.y = s * 0.05;
    r.torso.scale.y = r.baseTorsoY;
  } else {
    const br = Math.sin(t * 1.6 + r.breath);
    r.legL.rotation.x = 0; r.legR.rotation.x = 0;
    r.kneeL.rotation.x = 0.04; r.kneeR.rotation.x = 0.04;
    r.armL.rotation.x = 0.03 + br*0.012; r.armR.rotation.x = 0.03 + br*0.012;
    r.elbowL.rotation.x = -0.16; r.elbowR.rotation.x = -0.16;
    r.armL.rotation.z = 0.09 + br*0.01; r.armR.rotation.z = -0.09 - br*0.01;
    r.body.position.y = br * 0.006;
    r.body.rotation.x = 0; r.body.rotation.z = Math.sin(t*0.8 + r.breath) * 0.012; r.body.rotation.y = Math.sin(t*0.55 + r.breath) * 0.02;
    r.headPivot.rotation.x = Math.sin(t*1.2 + r.breath) * 0.025 - 0.01; r.headPivot.rotation.y = Math.sin(t*0.6 + r.breath) * 0.06;
    r.torso.scale.y = r.baseTorsoY * (1 + br*0.012);
  }
};

/* ---------- 실내 점원·손님 NPC (정면 +z) ---------- */
SR.Actors.buildPerson = function(o){
  o = o || {};
  const g = new THREE.Group();
  const kind = o.kind || 'woman';
  const coatM = new THREE.MeshLambertMaterial({color:new THREE.Color(o.coat==null?0x2a2d3a:o.coat).getHex()});
  const pantsM = new THREE.MeshLambertMaterial({color:new THREE.Color(o.pants==null?0x1a1c26:o.pants).getHex()});
  const skin = skinMat(kind);
  const dark = SR.mat(0x15161d);
  for(const sx of [-1,1]){
    const leg = new THREE.Mesh(G.box, pantsM); leg.scale.set(0.16, 0.82, 0.18); leg.position.set(sx*0.11, 0.45, 0); g.add(leg);
    const shoe = new THREE.Mesh(G.box, dark); shoe.scale.set(0.17, 0.1, 0.28); shoe.position.set(sx*0.11, 0.05, 0.05); g.add(shoe);
  }
  const torso = new THREE.Mesh(G.box, coatM); torso.scale.set(o.wide?0.54:0.48, 0.64, 0.28); torso.position.set(0, 1.16, 0); g.add(torso);
  if(o.shirt){
    const sm = new THREE.Mesh(G.box, new THREE.MeshLambertMaterial({color:new THREE.Color(o.shirt).getHex()}));
    sm.scale.set(0.16, 0.3, 0.02); sm.position.set(0, 1.36, 0.15); g.add(sm);
  }
  if(o.apron){
    const am = new THREE.MeshLambertMaterial({color:new THREE.Color(o.apron).getHex()});
    const ap = new THREE.Mesh(G.box, am); ap.scale.set(0.4, 0.82, 0.035); ap.position.set(0, 0.98, 0.155); g.add(ap);
    const apTop = new THREE.Mesh(G.box, am); apTop.scale.set(0.24, 0.3, 0.03); apTop.position.set(0, 1.38, 0.15); g.add(apTop);
    const tie = new THREE.Mesh(G.box, am); tie.scale.set(0.42, 0.05, 0.33); tie.position.set(0, 1.02, 0); g.add(tie);
  }
  const arms = [];
  for(const sx of [-1,1]){
    const sh = new THREE.Group(); sh.position.set(sx*0.31, 1.42, 0); g.add(sh);
    const up = new THREE.Mesh(G.box, coatM); up.scale.set(0.13, 0.6, 0.15); up.position.set(0, -0.3, 0); sh.add(up);
    const hand = new THREE.Mesh(G.sphereLo, skin); hand.scale.set(0.06, 0.06, 0.065); hand.position.set(0, -0.63, 0); sh.add(hand);
    sh.rotation.z = -sx*0.06;
    arms.push(sh);
  }
  const neck = new THREE.Mesh(G.cyl8, skin); neck.scale.set(0.06, 0.1, 0.06); neck.position.y = 1.55; g.add(neck);
  const headPivot = new THREE.Group(); headPivot.position.y = 1.62; g.add(headPivot);
  const head = mkHead(kind, o.hair==null?0x241a15:o.hair, o.hairStyle || (kind==='woman'?'bob':'fringe'));
  head.position.y = 0.11; headPivot.add(head);
  if(o.cap){
    const cm = new THREE.MeshLambertMaterial({color:new THREE.Color(o.cap).getHex()});
    const crown = new THREE.Mesh(G.sphereLo, cm); crown.scale.set(0.2, 0.13, 0.2); crown.position.set(0, 0.2, -0.01); head.add(crown);
    const brim = new THREE.Mesh(G.box, cm); brim.scale.set(0.26, 0.03, 0.2); brim.position.set(0, 0.15, 0.17); head.add(brim);
  }
  if(o.chefHat){
    const wm = new THREE.MeshLambertMaterial({color:0xf4f4f0});
    const band = new THREE.Mesh(G.cyl, wm); band.scale.set(0.2, 0.12, 0.2); band.position.set(0, 0.25, 0); head.add(band);
    const puff = new THREE.Mesh(G.sphereLo, wm); puff.scale.set(0.24, 0.2, 0.24); puff.position.set(0, 0.38, 0); head.add(puff);
  }
  let tray = null;
  if(o.tray){
    tray = new THREE.Group();
    const tm = new THREE.Mesh(G.cyl, SR.matStd(0x2a2e3a, 0.5, 0.4)); tm.scale.set(0.3, 0.025, 0.3); tray.add(tm);
    const tm2 = new THREE.Mesh(G.cyl, SR.matBasic(0x4a5568)); tm2.scale.set(0.27, 0.008, 0.27); tm2.position.y = 0.02; tray.add(tm2);
    const bowl = new THREE.Mesh(G.cyl, SR.mat(0xf2ece0)); bowl.scale.set(0.13, 0.09, 0.13); bowl.position.set(0, 0.07, 0); tray.add(bowl);
    const soup = new THREE.Mesh(G.cyl, SR.mat(0xc9a26a)); soup.scale.set(0.11, 0.012, 0.11); soup.position.set(0, 0.118, 0); tray.add(soup);
    const cup = new THREE.Mesh(G.cyl, SR.mat(0xd8d2c0)); cup.scale.set(0.045, 0.1, 0.045); cup.position.set(0.16, 0.07, -0.08); tray.add(cup);
    tray.position.set(0, 1.21, 0.5); tray.visible = false;
    g.add(tray);
  }
  const shadow = contactShadow(0.95, 0.85, 0.85); shadow.position.y = 0.028; g.add(shadow);
  g.userData.refs = {arms:arms, headPivot:headPivot, torso:torso, tray:tray, phase:Math.random()*6, baseTorsoY:1.16};
  g.userData.animate = function(dt, t){
    const r = g.userData.refs; const br = Math.sin(t*1.5 + r.phase);
    r.torso.position.y = r.baseTorsoY + br*0.008;
    r.headPivot.rotation.y = Math.sin(t*0.55 + r.phase)*0.16;
    r.headPivot.rotation.x = Math.sin(t*1.1 + r.phase)*0.03;
  };
  return g;
};
SR.Actors.mkHead = mkHead;
SR.Actors.skinMat = skinMat;

/* ---------- NPC 자동차 (v13 세단/SUV 리얼리즘 바디) ---------- */
const CAR_GLASS_MAT = new THREE.MeshStandardMaterial({color:0x0c1728, roughness:0.08, metalness:0.9, envMapIntensity:1.7, emissive:0x0b1630, emissiveIntensity:0.6});
const CAR_HUB_MAT = new THREE.MeshStandardMaterial({color:0x8e97a8, roughness:0.34, metalness:0.8, envMapIntensity:1.1});
const CAR_HUBCAP_MAT = new THREE.MeshLambertMaterial({color:0x14161d});
const CAR_TIRE_MAT = new THREE.MeshLambertMaterial({color:0x0b0c11});
let CAR_CABIN_GEO = null, CAR_WHEEL_GEO = null, CAR_RIM_GEO = null, CAR_HUBCAP_GEO = null, CAR_PLATES = null, _carIdx = 0;
function carPlateTex(i){
  if(!CAR_PLATES){
    CAR_PLATES = [
      T.plate('3726','서울'), T.plate('4812','서울'), T.plate('9573','경기'), T.plate('2184','서울'), T.plate('6341','서울'), T.plate('7095','인천'),
      T.plate('1438','서울'), T.plate('8260','경기'), T.plate('3957','서울'), T.plate('5712','서울'), T.plate('6084','서울'), T.plate('2731','경기'),
      T.plate('9406','서울'), T.plate('3185','서울'), T.plate('7620','인천'), T.plate('5053','서울'), T.plate('1927','경기'), T.plate('8469','서울'), T.plate('4290','서울')
    ];
  }
  return CAR_PLATES[i % CAR_PLATES.length];
}
SR.Actors.buildCar = function(color, taxi){
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({color:new THREE.Color(color).multiplyScalar(0.78), roughness:0.28, metalness:0.55, envMapIntensity:1.35});
  const glass = CAR_GLASS_MAT, dark = SR.mat(0x0b0c12);
  // lower body + hood / trunk deck
  const body = new THREE.Mesh(G.box, paint); body.scale.set(1.86, 0.46, 4.36); body.position.y = 0.66; body.userData.lod = 0; g.add(body);
  const hood = new THREE.Mesh(G.box, paint); hood.scale.set(1.74, 0.13, 1.1); hood.position.set(0, 0.92, 1.6); hood.rotation.x = 0.045; hood.userData.lod = 0; g.add(hood);
  const trunk = new THREE.Mesh(G.box, paint); trunk.scale.set(1.74, 0.15, 0.92); trunk.position.set(0, 0.93, -1.66); trunk.userData.lod = 0; g.add(trunk);
  // tapered greenhouse cabin (4면 프러스텀 — 투톤 유리 캐빈)
  if(!CAR_CABIN_GEO){ CAR_CABIN_GEO = new THREE.CylinderGeometry(1, 1.32, 1, 4, 1); CAR_CABIN_GEO.rotateY(Math.PI/4); }
  const cabin = new THREE.Mesh(CAR_CABIN_GEO, glass); cabin.scale.set(0.90, 0.56, 1.28); cabin.position.set(0, 1.17, -0.16); cabin.userData.lod = 0; g.add(cabin);
  const roof = new THREE.Mesh(G.box, paint); roof.scale.set(1.26, 0.055, 1.8); roof.position.set(0, 1.47, -0.16); roof.userData.lod = 0; g.add(roof);
  // bumpers
  const bumpF = new THREE.Mesh(G.box, dark); bumpF.scale.set(1.88, 0.2, 0.2); bumpF.position.set(0, 0.44, 2.2); g.add(bumpF);
  const bumpR = new THREE.Mesh(G.box, dark); bumpR.scale.set(1.88, 0.2, 0.2); bumpR.position.set(0, 0.44, -2.2); g.add(bumpR);
  // wheels — v14.1: 검은 타이어 림(사이드월 포함) + 그 안쪽 작은 알로이 림 + 다크 허브캡 (예전엔 캡 전체가 회색 허브라 옆에서 평평한 흰 원처럼 보였음)
  if(!CAR_WHEEL_GEO){ CAR_WHEEL_GEO = new THREE.CylinderGeometry(0.33, 0.33, 0.22, 16); CAR_WHEEL_GEO.rotateZ(Math.PI/2); }
  if(!CAR_RIM_GEO){ CAR_RIM_GEO = new THREE.CylinderGeometry(0.195, 0.195, 0.234, 12); CAR_RIM_GEO.rotateZ(Math.PI/2); }
  if(!CAR_HUBCAP_GEO){ CAR_HUBCAP_GEO = new THREE.CylinderGeometry(0.062, 0.062, 0.242, 8); CAR_HUBCAP_GEO.rotateZ(Math.PI/2); }
  for(const sz of [-1.32, 1.34]) for(const sx of [-0.9, 0.9]){
    const w = new THREE.Mesh(CAR_WHEEL_GEO, CAR_TIRE_MAT);
    w.position.set(sx, 0.33, sz); w.userData.lod = 2; g.add(w);
    const rim = new THREE.Mesh(CAR_RIM_GEO, CAR_HUB_MAT);
    rim.position.set(sx, 0.33, sz); g.add(rim);
    const cap = new THREE.Mesh(CAR_HUBCAP_GEO, CAR_HUBCAP_MAT);
    cap.position.set(sx, 0.33, sz); g.add(cap);
  }
  // headlights: white LED strip + glow + road pool
  const hlMat = new THREE.MeshBasicMaterial({color:0xfff7e2, fog:false, toneMapped:false});
  for(const sx of [-0.6, 0.6]){
    const hl = new THREE.Mesh(G.box, hlMat); hl.scale.set(0.44, 0.11, 0.06); hl.position.set(sx, 0.8, 2.19); g.add(hl);
  }
  const hGlow = SR.glowSprite(T.glow('#fff0c8'), 0xfff0c8, 2.6, 0.72); hGlow.position.set(0, 0.82, 2.36); g.add(hGlow);
  const pool = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:T.pool('#ffe8b0'), color:0xffe8b0, transparent:true, opacity:0.32, depthWrite:false, blending:THREE.AdditiveBlending, fog:false}));
  pool.rotation.x = -Math.PI/2; pool.scale.set(3.4, 6.8, 1); pool.position.set(0, 0.052, 5.1); g.add(pool);
  // taillights: full-width red LED bar + corner clusters + strong glow + wet-road red streak
  const tlMat = new THREE.MeshBasicMaterial({color:0xff2038, fog:false, toneMapped:false});
  const tlBar = new THREE.Mesh(G.box, tlMat); tlBar.scale.set(1.5, 0.065, 0.05); tlBar.position.set(0, 0.88, -2.19); g.add(tlBar);
  for(const sx of [-0.68, 0.68]){
    const tc = new THREE.Mesh(G.box, tlMat); tc.scale.set(0.3, 0.14, 0.05); tc.position.set(sx, 0.88, -2.19); g.add(tc);
  }
  const tGlow = SR.glowSprite(T.glow('#ff2a44'), 0xff2a44, 1.9, 0.72); tGlow.position.set(0, 0.88, -2.34); g.add(tGlow);
  const streak = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:T.pool('#ff1e3c'), color:0xff1e3c, transparent:true, opacity:0.3, depthWrite:false, blending:THREE.AdditiveBlending, fog:false}));
  streak.rotation.x = -Math.PI/2; streak.scale.set(1.9, 6.2, 1); streak.position.set(0, 0.054, -4.8); g.add(streak);
  // license plate (rear)
  const plate = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:carPlateTex(_carIdx++), fog:false}));
  plate.scale.set(0.62, 0.17, 1); plate.position.set(0, 0.56, -2.246); plate.rotation.y = Math.PI; g.add(plate);
  if(taxi){
    const sign = new THREE.Mesh(G.box, SR.matBasic(0xffd166, {fog:false})); sign.scale.set(0.62, 0.16, 0.24); sign.position.set(0, 1.56, -0.1); g.add(sign);
    const sg = SR.glowSprite(T.glow('#ffd166'), 0xffd166, 1.2, 0.45); sg.position.set(0, 1.58, -0.1); g.add(sg);
  }
  const sh = contactShadow(2.1, 3.9, 0.95); sh.position.y = 0.045; g.add(sh);
  // v22.1 — 거리 LOD 태그: 0=코어(원거리까지) · 2=타이어(중거리까지) · 1=디테일(근거리만)
  g.traverse(o=>{ if((o.isMesh || o.isSprite) && o.userData.lod == null) o.userData.lod = 1; });
  return g;
};

/* ---------- 보행자 (v13 — 걷기 스윙 암 피벗 · 다양한 옷·머플러) ---------- */
const PED_HAIR = [0x1c1410, 0x2a1c14, 0x171a22, 0x3a2618, 0x0f1116];
const PED_HAIRSTYLE = ['fringe', 'bob', 'long', 'short'];
const PED_ACCENT = [0xe8c26a, 0xd94f5c, 0xf2efe6, 0x5a9e7a, 0x3f7cac, 0xbf5a8a, 0xffd166];
SR.Actors.buildPed = function(coatColor, pantsColor){
  const g = new THREE.Group();
  const kind = Math.random() < 0.5 ? 'woman' : 'man';
  const coatM = SR.mat(coatColor);
  const coat = new THREE.Mesh(G.box, coatM); coat.scale.set(0.44, 0.66, 0.28); coat.position.y = 1.16; g.add(coat);
  // 머플러 / 가방 색 포인트
  if(Math.random() < 0.45){
    const scarf = new THREE.Mesh(G.box, SR.mat(U.pick(PED_ACCENT))); scarf.scale.set(0.35, 0.1, 0.31); scarf.position.set(0, 1.47, 0); g.add(scarf);
  }
  // arms with shoulder pivots (걷기 스윙)
  const arms = [];
  for(const sx of [-1, 1]){
    const sh = new THREE.Group(); sh.position.set(sx*0.29, 1.44, 0); g.add(sh);
    const arm = new THREE.Mesh(G.box, coatM); arm.scale.set(0.12, 0.56, 0.14); arm.position.y = -0.28; sh.add(arm);
    sh.rotation.z = -sx*0.07;
    arms.push(sh);
  }
  const headG = mkHead(kind, U.pick(PED_HAIR), kind === 'man' && Math.random() < 0.55 ? 'short' : U.pick(PED_HAIRSTYLE));
  headG.position.set(0, 1.64, 0); headG.scale.setScalar(0.88);
  if(Math.random() < 0.5){
    const beanie = new THREE.Mesh(G.sphereLo, SR.mat(U.pick([0xd94f5c, 0x3f7cac, 0xe8c26a, 0x5a9e7a, 0x8a6bbf, 0xf2efe6])));
    beanie.scale.set(0.18, 0.135, 0.18); beanie.position.set(0, 0.1, -0.01); headG.add(beanie);
  }
  g.add(headG);
  const legs = [];
  for(const sx of [-1, 1]){
    const p = new THREE.Group(); p.position.set(sx*0.11, 0.86, 0); g.add(p);
    const l = new THREE.Mesh(G.box, SR.mat(pantsColor)); l.scale.set(0.15, 0.8, 0.17); l.position.y = -0.4; p.add(l);
    const shoe = new THREE.Mesh(G.box, SR.mat(0x14151c)); shoe.scale.set(0.16, 0.09, 0.27); shoe.position.set(0, -0.81, 0.04); p.add(shoe);
    legs.push(p);
  }
  g.userData.legs = legs; g.userData.arms = arms;
  const sh = contactShadow(0.85, 0.78, 0.8); sh.position.y = 0.02; g.add(sh);
  return g;
};

/* ============================================================
   얼굴·스킨 코스메틱 (인형뽑기 경품) — 머리 그룹에 3D 장식 부착
   ============================================================ */
SR.Actors.applyCosmeticHead = function(headG, id){
  if(!headG) return;
  const old = headG.userData._cos;
  if(old){ headG.remove(old); headG.userData._cos = null; }
  if(!id) return;
  const g = new THREE.Group(); g.userData.cos = id;
  const star = G.octa || new THREE.OctahedronGeometry(1, 0);
  const mk = (geo, color, x, y, z, sx, sy, sz, opacity)=>{
    const mat = new THREE.MeshBasicMaterial({color:color, transparent:opacity!=null, opacity:opacity==null?1:opacity, toneMapped:false, fog:false});
    const m = new THREE.Mesh(geo, mat); m.position.set(x,y,z); m.scale.set(sx, sy==null?sx:sy, sz==null?sx:sz); g.add(m); return m;
  };
  if(id === 'cos_pink'){
    for(const s of [-1, 1]){
      mk(G.sphereLo, 0xff6fa5, s*0.086, -0.042, 0.168, 0.046, 0.028, 0.012, 0.62);
      mk(G.sphereLo, 0xffa6c7, s*0.108, -0.052, 0.160, 0.018, 0.014, 0.010, 0.5);
    }
  } else if(id === 'cos_star'){
    for(const s of [-1, 1]){
      mk(star, 0xffe066, s*0.092, -0.046, 0.172, 0.022, 0.026, 0.010);
      mk(star, 0xff8fd0, s*0.125, -0.028, 0.150, 0.012, 0.014, 0.008);
    }
    mk(star, 0xffffff, 0.095, 0.085, 0.150, 0.012, 0.014, 0.008);
  } else if(id === 'cos_cat'){
    for(const s of [-1, 1]){
      mk(G.cone, 0xffb3d1, s*0.098, 0.192, 0.012, 0.058, 0.095, 0.05);
      mk(G.cone, 0xff7fae, s*0.098, 0.186, 0.026, 0.030, 0.055, 0.028);
      // 수염 점
      for(let k=0;k<3;k++) mk(G.sphereLo, 0x3a2a30, s*(0.075 + k*0.018), -0.042 - k*0.010, 0.170, 0.008, 0.008, 0.006);
    }
    mk(G.torus, 0xff8fb8, 0, 0.158, 0.0, 0.150, 0.150, 0.035);
  } else if(id === 'cos_ribbon'){
    const bx = 0.108, by = 0.158, bz = 0.075;
    for(const s of [-1, 1]){
      mk(G.sphereLo, 0xff5c9a, bx + s*0.045, by, bz, 0.052, 0.038, 0.024);
      mk(G.sphereLo, 0xff9cc4, bx + s*0.052, by + 0.012, bz + 0.008, 0.024, 0.016, 0.014);
    }
    mk(G.sphereLo, 0xffe066, bx, by, bz + 0.012, 0.022, 0.024, 0.02);
    for(const s of [-1, 1]) mk(G.box, 0xff5c9a, bx + s*0.030, by - 0.055, bz - 0.004, 0.016, 0.075, 0.010, 0);
  } else if(id === 'cos_sparkle'){
    for(const s of [-1, 1]){
      mk(star, 0xffffff, s*0.072, 0.036, 0.190, 0.020, 0.024, 0.010);
      mk(star, 0x9ff0ff, s*0.102, 0.062, 0.176, 0.011, 0.013, 0.008);
      const gl = SR.glowSprite(T.glow('#9ff0ff'), 0x9ff0ff, 0.085, 0.9); gl.position.set(s*0.072, 0.036, 0.205); g.add(gl);
    }
    mk(G.sphereLo, 0xff8fd0, 0, -0.058, 0.186, 0.018, 0.010, 0.008, 0.9);
  } else if(id === 'cos_halo'){
    const h = mk(G.torus, 0xfff2a8, 0, 0.285, -0.01, 0.105, 0.105, 0.026);
    h.rotation.x = Math.PI/2;
    const gl = SR.glowSprite(T.glow('#fff2a8'), 0xfff2a8, 0.36, 0.85); gl.position.set(0, 0.285, -0.01); g.add(gl);
  }
  headG.add(g); headG.userData._cos = g;
};

/* ============================================================
   탈것: 슈퍼바이크 · 슈퍼카(람보 스타일) · 헬리콥터
   ============================================================ */
function mkRiderCore(pose){
  const rider = new THREE.Group();
  const rJacket = new THREE.MeshLambertMaterial({color:0x20232e});
  const rPants = new THREE.MeshLambertMaterial({color:0x2d4166});
  const rHelmet = new THREE.MeshLambertMaterial({color:0xf0f2f7});
  const rDark = SR.mat(0x191b24);
  const rTorso = new THREE.Mesh(G.box, rJacket); rTorso.scale.set(0.44, 0.56, 0.28); rider.add(rTorso);
  const rCoat = new THREE.Mesh(G.box, rJacket); rCoat.scale.set(0.5, 0.44, 0.34); rider.add(rCoat);
  const rHood = new THREE.Mesh(G.sphereLo, rJacket); rHood.scale.set(0.25, 0.2, 0.2); rider.add(rHood);
  for(const sx of [-1, 1]){
    const sh = new THREE.Mesh(G.sphereLo, rJacket); sh.scale.set(0.115, 0.1, 0.125); rider.add(sh);
  }
  const rNeck = new THREE.Mesh(G.cyl8, skinMat('woman')); rNeck.scale.set(0.058, 0.11, 0.058); rider.add(rNeck);
  const rHeadPivot = new THREE.Group(); rider.add(rHeadPivot);
  const rHeadG = mkHead('woman', 0x241a15, 'long'); rHeadG.position.set(0, 0.105, 0.01); rHeadPivot.add(rHeadG);
  const rHelm = mkHelmet(rHelmet); rHelm.position.set(0, 0.105, 0.008); rHeadPivot.add(rHelm);
  const mkArm = (sx)=>{
    const sh = new THREE.Group(); rider.add(sh);
    const up = new THREE.Mesh(G.box, rJacket); up.scale.set(0.115, 0.30, 0.125); up.position.set(0, -0.15, 0); sh.add(up);
    const el = new THREE.Group(); el.position.set(0, -0.30, 0); sh.add(el);
    const fo = new THREE.Mesh(G.box, rJacket); fo.scale.set(0.10, 0.28, 0.11); fo.position.set(0, -0.14, 0); el.add(fo);
    const hd = new THREE.Mesh(G.sphereLo, skinMat('woman')); hd.scale.set(0.062, 0.058, 0.066); hd.position.set(0, -0.30, 0); el.add(hd);
    return {sh:sh, el:el};
  };
  const aL = mkArm(-1), aR = mkArm(1);
  const legs = [];
  for(const sx of [-1, 1]){
    const hip = new THREE.Group(); rider.add(hip);
    const th = new THREE.Mesh(G.box, rPants); th.scale.set(0.16, 0.16, 0.48); th.position.set(0, -0.01, 0.22); hip.add(th);
    const kn = new THREE.Group(); kn.position.set(0, -0.03, 0.46); hip.add(kn);
    const shin = new THREE.Mesh(G.box, rPants); shin.scale.set(0.14, 0.42, 0.15); shin.position.set(0, -0.20, 0); kn.add(shin);
    const shoe = new THREE.Mesh(G.box, rDark); shoe.scale.set(0.16, 0.12, 0.3); shoe.position.set(0, -0.43, 0.07); kn.add(shoe);
    legs.push({hip:hip, kn:kn});
  }
  if(pose === 'tuck'){
    // 스포츠 바이크: 앞으로 깊게 숙인 라이딩 포즈
    rTorso.position.set(0, 0.36, 0.14); rTorso.rotation.x = 0.66;
    rCoat.position.set(0, 0.02, -0.12); rCoat.rotation.x = 0.55;
    rHood.position.set(0, 0.60, -0.18);
    rNeck.position.set(0, 0.70, 0.30); rNeck.rotation.x = 0.5;
    rHeadPivot.position.set(0, 0.76, 0.40); rHeadPivot.rotation.x = -0.62;
    for(let i=0;i<2;i++){ const s = i ? 1 : -1; const arm = i ? aR : aL;
      arm.sh.position.set(s*0.25, 0.56, 0.40); arm.sh.rotation.x = -1.30; arm.sh.rotation.z = -s*0.08; arm.el.rotation.x = -0.32; }
    for(let i=0;i<2;i++){ const s = i ? 1 : -1; const lg = legs[i];
      lg.hip.position.set(s*0.17, 0.10, -0.12); lg.hip.rotation.x = -0.75; lg.kn.rotation.x = 1.35; }
  } else if(pose === 'car'){
    rTorso.position.set(0, 0.36, 0.12); rTorso.rotation.x = 0.32;
    rCoat.position.set(0, 0.04, -0.08); rCoat.rotation.x = 0.25;
    rHood.position.set(0, 0.60, -0.16);
    rNeck.position.set(0, 0.70, 0.20);
    rHeadPivot.position.set(0, 0.78, 0.22); rHeadPivot.rotation.x = -0.22;
    for(let i=0;i<2;i++){ const s = i ? 1 : -1; const arm = i ? aR : aL;
      arm.sh.position.set(s*0.25, 0.56, 0.26); arm.sh.rotation.x = -1.05; arm.sh.rotation.z = -s*0.10; arm.el.rotation.x = -0.55; }
    for(let i=0;i<2;i++){ const s = i ? 1 : -1; const lg = legs[i];
      lg.hip.position.set(s*0.17, 0.04, -0.05); lg.hip.rotation.x = -1.35; lg.kn.rotation.x = 1.25; }
  } else {
    // 헬기 조종석: 단정히 앉은 자세
    rTorso.position.set(0, 0.42, 0.02);
    rCoat.position.set(0, 0.06, -0.13);
    rHood.position.set(0, 0.68, -0.17);
    rNeck.position.set(0, 0.74, 0.045);
    rHeadPivot.position.set(0, 0.83, 0.055);
    for(let i=0;i<2;i++){ const s = i ? 1 : -1; const arm = i ? aR : aL;
      arm.sh.position.set(s*0.262, 0.60, 0.10); arm.sh.rotation.x = -1.05; arm.sh.rotation.z = -s*0.10; arm.el.rotation.x = -0.62; }
    for(let i=0;i<2;i++){ const s = i ? 1 : -1; const lg = legs[i];
      lg.hip.position.set(s*0.17, 0.06, 0.02); lg.hip.rotation.x = -1.45; lg.kn.rotation.x = 1.2; }
  }
  rider.userData.refs = {
    g:rider, jacket:rJacket, pants:rPants, helmet:rHelmet, torso:rTorso, coat:rCoat, hood:rHood,
    helm:rHelm, dome:rHelm.userData.shell, visor:rHelm.userData.shield, chin:rHelm.userData.chin,
    peak:rHelm.userData.peak, strap:rHelm.userData.strap, headPivot:rHeadPivot, headG:rHeadG,
    armL:aL.sh, armR:aR.sh, legs:legs};
  return { rider: rider, refs: rider.userData.refs };
}

/* ---------- 스포츠 바이크 (서울 RR-1000) — 정면 +z ---------- */
/* ============================================================
   v54 — 바이크 실사 곡면 리모델링 헬퍼 (프로파일 압출 + 테이퍼 + 스무드 노멀)
   · biExtrude : [[z,y], ...] · [cz,cy,z,y](2차 베지어) 프로파일을 X축으로 압출(+bevel)
                 → geo.userData.outline 에 곡선 샘플 외곽선(충돌 판정용) 보관
   · biTaper   : z/y 테이퍼 테이블로 X 폭을 깎아 매끈한 곡면 셸 · smoothNormalsByPos 재사용
   ============================================================ */
function biExtrude(pts, depth, bevelT, bevelS, bevelO, bevelSeg, curveSeg){
  const sh = new THREE.Shape();
  sh.moveTo(pts[0][0], pts[0][1]);
  for(let i=1;i<pts.length;i++){ const p = pts[i]; if(p.length === 4) sh.quadraticCurveTo(p[0], p[1], p[2], p[3]); else sh.lineTo(p[0], p[1]); }
  const geo = new THREE.ExtrudeGeometry(sh, {depth:depth, steps:1, curveSegments:(curveSeg || 12), bevelEnabled:true,
    bevelThickness:bevelT, bevelSize:bevelS, bevelOffset:bevelO, bevelSegments:(bevelSeg || 5)});
  geo.rotateY(-Math.PI/2);
  geo.computeBoundingBox();
  const b = geo.boundingBox;
  geo.translate(-(b.min.x + b.max.x) * 0.5, 0, 0);
  const ol = sh.getPoints(curveSeg || 12);
  geo.userData.outline = ol.map(p => [+p.x.toFixed(3), +p.y.toFixed(3)]);
  return geo;
}
function biTab(table, v){
  if(v <= table[0][0]) return table[0][1];
  for(let i=1;i<table.length;i++){ if(v <= table[i][0]){ const a = table[i-1], c = table[i]; return a[1] + (c[1] - a[1]) * (v - a[0]) / (c[0] - a[0]); } }
  return table[table.length - 1][1];
}
function biTaper(geo, kz, ky){
  const pos = geo.attributes.position;
  for(let i=0;i<pos.count;i++){
    const y = pos.getY(i), z = pos.getZ(i);
    const k = (kz ? biTab(kz, z) : 1) * (ky ? biTab(ky, y) : 1);
    pos.setX(i, pos.getX(i) * k);
  }
  pos.needsUpdate = true; smoothNormalsByPos(geo); geo.computeBoundingSphere();
  return geo;
}
function biHalfW(geo){ geo.computeBoundingBox(); const b = geo.boundingBox; return Math.max(Math.abs(b.min.x), Math.abs(b.max.x)); }

/* v54 — 바이크 곡면 지오메트리 캐시 (1회 생성 · 탱크/테일/카울) */
let BK_GEO = null;
function bikeGeo(){
  if(BK_GEO) return BK_GEO;
  // 탱크: 뒤(무릎)로 갈수록 좁아지는 물방울 — 무릎 사이로 자연스럽게 들어감 (하프 0.175 · z/y 테이퍼)
  const TK_KZ = [[0.06,0.12],[0.08,0.28],[0.10,0.38],[0.13,0.46],[0.16,0.52],[0.20,0.60],[0.24,0.69],[0.28,0.77],[0.30,0.90],[0.33,0.97],[0.37,1.00],[0.46,1.00],[0.52,0.96],[0.57,0.84],[0.62,0.62]];
  const TK_KY = [[0.62,0.42],[0.67,0.75],[0.73,0.96],[0.79,1.00],[0.85,0.94],[0.88,0.80],[0.91,0.62]];
  // 테일: 뒤로 갈수록 좁아지며 들린 꼬리
  const TL_KZ = [[-0.98,0.30],[-0.93,0.45],[-0.82,0.70],[-0.70,0.86],[-0.56,0.96],[-0.45,0.94]];
  const TL_KY = [[0.63,0.52],[0.70,0.82],[0.78,0.98],[0.84,1.00],[0.90,0.88],[0.92,0.72]];
  // 프론트 카울 (스포츠 투어러 노즈) — 노즈로 갈수록 V자로 좁아짐
  const CW_KZ = [[0.44,0.62],[0.50,0.88],[0.56,1.00],[0.62,0.95],[0.68,0.84],[0.73,0.62]];
  const CW_KY = [[0.72,0.45],[0.78,0.80],[0.86,1.00],[0.96,0.96],[1.03,0.62]];
  // v56 — 라디에이터 슈라우드: 슬림 에어로 윙 블레이드 (탱크 하단 플랭크 → 카울 하단으로 매끄럽게 이어지는 윙 비율 · 두께/높이 −26%)
  const SH_KZ = [[0.33,0.42],[0.40,0.80],[0.48,0.98],[0.56,1.00],[0.61,0.82],[0.65,0.40]];
  const SH_KY = [[0.50,0.40],[0.545,0.86],[0.60,1.00],[0.66,0.96],[0.72,0.66]];
  const SHROUD_CX = 0.150;   // v54 0.156 → v56 0.150 (탱크 플랭크 0.165 밑에 살짝 슬림하게 붙음)
  // 언더 벨리 팬 (엔진 하부 닫은 블랙 가드)
  const BL_KZ = [[0.12,0.55],[0.20,0.92],[0.34,1.00],[0.48,0.80],[0.52,0.50]];
  const BL_KY = [[0.21,0.45],[0.26,0.85],[0.33,1.00],[0.40,0.85],[0.43,0.60]];
  // 엔진 크랭크케이스 곡면 블록
  const EN_KZ = [[0.02,0.62],[0.10,0.95],[0.30,1.00],[0.42,0.85],[0.46,0.55]];
  const EN_KY = [[0.26,0.55],[0.34,0.92],[0.44,1.00],[0.52,0.75]];
  // 언더시트 사이드 커버 (공기희박기·모노쇽 가리는 블랙 플라스틱 패널)
  const CV_KZ = [[-0.45,0.70],[-0.38,0.95],[-0.20,1.00],[0.00,0.92],[0.05,0.70]];
  const CV_KY = [[0.47,0.55],[0.52,0.92],[0.60,1.00],[0.66,0.92],[0.69,0.62]];
  const tankProf = [
    [0.075, 0.655], [0.060, 0.800],
    [0.085, 0.850, 0.155, 0.878],
    [0.235, 0.906, 0.335, 0.910],
    [0.430, 0.910, 0.505, 0.885],
    [0.560, 0.845, 0.562, 0.775],
    [0.548, 0.680],
    [0.500, 0.622, 0.370, 0.614],
    [0.130, 0.628]
  ];
  const tailProf = [
    [-0.470, 0.795],
    [-0.520, 0.870, -0.610, 0.890],
    [-0.780, 0.905, -0.870, 0.898],
    [-0.950, 0.886, -0.965, 0.858],
    [-0.935, 0.815],
    [-0.870, 0.755, -0.730, 0.705],
    [-0.630, 0.672, -0.500, 0.640]
  ];
  const cowlProf = [
    [0.455, 0.745],
    [0.448, 0.870, 0.470, 0.965],
    [0.505, 1.010, 0.545, 1.020],
    [0.595, 1.020, 0.640, 1.000],
    [0.700, 0.980, 0.725, 0.920],
    [0.718, 0.840],
    [0.690, 0.800, 0.655, 0.760],
    [0.590, 0.730, 0.530, 0.725]
  ];
  // v56 — 육각 판 → 슬림 에어로 윙: 윗변은 탱크 하단 플랭크 라인, 앞은 날렵한 리딩 엣지 노즈로 뻗고 밑변은 뒤로 스윽 올라간다
  const shroudProf = [
    [0.346, 0.592],
    [0.420, 0.672, 0.492, 0.692],
    [0.545, 0.706, 0.575, 0.716],
    [0.606, 0.724, 0.626, 0.700],
    [0.646, 0.655, 0.640, 0.598],
    [0.636, 0.556, 0.612, 0.534],
    [0.560, 0.506, 0.500, 0.506],
    [0.430, 0.508, 0.372, 0.540],
    [0.352, 0.562, 0.346, 0.592]
  ];
  const bellyProf = [
    [0.140, 0.300],
    [0.160, 0.235],
    [0.300, 0.218, 0.350, 0.218],
    [0.460, 0.265, 0.495, 0.340],
    [0.500, 0.400, 0.440, 0.400],
    [0.220, 0.375, 0.140, 0.300]
  ];
  const engProf = [
    [0.030, 0.310],
    [0.050, 0.450],
    [0.200, 0.515, 0.380, 0.500],
    [0.440, 0.420, 0.420, 0.290],
    [0.300, 0.262, 0.140, 0.262]
  ];
  const coverProf = [
    [0.035, 0.585],
    [0.020, 0.665],
    [-0.020, 0.675],
    [-0.280, 0.675],
    [-0.430, 0.640],
    [-0.430, 0.565],
    [-0.250, 0.495],
    [0.000, 0.485]
  ];
  const tank = biTaper(biExtrude(tankProf, 0.24, 0.055, 0.034, -0.034, 5, 14), TK_KZ, TK_KY);
  const tail = biTaper(biExtrude(tailProf, 0.22, 0.045, 0.030, -0.030, 4, 12), TL_KZ, TL_KY);
  const cowl = biTaper(biExtrude(cowlProf, 0.16, 0.040, 0.026, -0.026, 5, 14), CW_KZ, CW_KY);
  const shroud = biTaper(biExtrude(shroudProf, 0.020, 0.011, 0.008, -0.008, 3, 12), SH_KZ, SH_KY);
  const belly = biTaper(biExtrude(bellyProf, 0.22, 0.028, 0.020, -0.020, 4, 12), BL_KZ, BL_KY);
  const eng = biTaper(biExtrude(engProf, 0.22, 0.030, 0.020, -0.020, 4, 12), EN_KZ, EN_KY);
  const cover = biTaper(biExtrude(coverProf, 0.028, 0.014, 0.010, -0.010, 3, 10), CV_KZ, CV_KY);
  const cowlOut = cowl.userData.outline;
  cowl.translate(0, -0.98, -0.44);            // steerG 로컬 (피벗 0,0.98,0.44)
  BK_GEO = { tank:tank, tail:tail, cowl:cowl, shroud:shroud, belly:belly, eng:eng, cover:cover, shroudCX:SHROUD_CX,
    info:{ tank:{ prof:tank.userData.outline, hw:+biHalfW(tank).toFixed(4), kz:TK_KZ, ky:TK_KY },
           tail:{ prof:tail.userData.outline, hw:+biHalfW(tail).toFixed(4), kz:TL_KZ, ky:TL_KY },
           cowl:{ prof:cowlOut, hw:+biHalfW(cowl).toFixed(4), kz:CW_KZ, ky:CW_KY },
           shroud:{ prof:shroud.userData.outline, hw:+biHalfW(shroud).toFixed(4), kz:SH_KZ, ky:SH_KY },
           belly:{ prof:belly.userData.outline, hw:+biHalfW(belly).toFixed(4), kz:BL_KZ, ky:BL_KY },
           eng:{ prof:eng.userData.outline, hw:+biHalfW(eng).toFixed(4), kz:EN_KZ, ky:EN_KY },
           cover:{ prof:cover.userData.outline, hw:+biHalfW(cover).toFixed(4), kz:CV_KZ, ky:CV_KY } } };
  return BK_GEO;
}

/* ---------- 스포츠 투어러/네이키드 바이크 (서울 RR-1000) — 정면 +z · v54 실사 곡면 리모델링 ---------- */
SR.Actors.buildBike = function(color, accent){
  color = color || 0xe63946; accent = accent || 0x5ce1e6;
  const g = new THREE.Group(); g.rotation.order = 'YXZ';
  /* ============================================================
     v54 — 바이크 전면 리모델링 (실사 스포츠 투어러/네이키드 비율)
     실측: 앞바퀴 (0, 0.32, +0.74) r 0.32 · 뒷바퀴 (0, 0.33, −0.70) r 0.33 (휠베이스 1.44m)
       · 안장 상단 0.82 (z −0.55~+0.07) · 그립 x ±0.30 y 1.045 z 0.355 · 미러 y 1.20 · 풋페그 y 0.334
       · steerG(피벗 0,0.98,0.44 · 레익축 (0,0.66,−0.30)): 카울·윈드스크린·헤드라이트·포크·앞바퀴·핸들바·미러·거치대
     · v53 사각 BoxGeometry 블록 → ExtrudeGeometry 베벨 + 테이퍼 + 스무드 노멀 곡면(탱크·테일·카울)
     · 머티리얼별 병합(95→약 45 메시) · 리어 스틸 캐리어 + boxMats() 배달통(BOX_H 0.68) · 거치대 폰 0.36 소형
     ============================================================ */
  const bodyMat = new THREE.MeshStandardMaterial({color:color, roughness:0.30, metalness:0.55, envMapIntensity:1.05});
  const blackMat = new THREE.MeshStandardMaterial({color:0x14151c, roughness:0.42, metalness:0.5});
  const accentMat = new THREE.MeshStandardMaterial({color:accent, roughness:0.32, metalness:0.55, emissive:accent, emissiveIntensity:0.22});
  const alloyMat = new THREE.MeshStandardMaterial({color:0x2a2e3a, roughness:0.32, metalness:0.85, envMapIntensity:1.0});
  const rimMat = new THREE.MeshStandardMaterial({color:0x565d70, roughness:0.32, metalness:0.70, envMapIntensity:0.9});
  const tireMat = SR.mat(0x0a0b10);
  const rubberMat = SR.mat(0x14151b);
  const seatMat = SR.mat(0x121318);
  const glassMat = new THREE.MeshStandardMaterial({color:0x8ea4b8, roughness:0.05, metalness:0.12, transparent:true, opacity:0.30, depthWrite:false, side:THREE.DoubleSide, envMapIntensity:0.7});
  const mirrorMat = new THREE.MeshStandardMaterial({color:0x2b3240, roughness:0.12, metalness:0.86, envMapIntensity:1.2});
  const reflMat = new THREE.MeshStandardMaterial({color:0xe8eef8, roughness:0.24, metalness:0.55, emissive:0x7f95b5, emissiveIntensity:0.5});
  const bm = boxMats();
  const boxMat = bm[4]; // 뒷면(서울배달) — applyBikeLook 에서 배달통 레벨 색상 적용
  const GV = bikeGeo();

  // ---------- 지오메트리 & 머지 헬퍼 ----------
  const SPH = G.sphere, SPL = G.sphereLo, UBOX = G.box, UCYL = G.cyl, CYL8 = G.cyl8, UPLANE = G.plane;
  const BKG = {
    fTire: new THREE.TorusGeometry(0.255, 0.065, 10, 28).rotateY(Math.PI/2),
    rTire: new THREE.TorusGeometry(0.245, 0.085, 10, 28).rotateY(Math.PI/2),
    fender: new THREE.TorusGeometry(0.352, 0.028, 6, 20, Math.PI * 0.94).rotateY(Math.PI/2),
    hugger: new THREE.TorusGeometry(0.360, 0.028, 6, 16, Math.PI * 0.86).rotateY(Math.PI/2),
    lens: new THREE.CapsuleGeometry(0.026, 0.085, 4, 8).rotateZ(Math.PI/2),
    seat: new THREE.CapsuleGeometry(0.085, 0.50, 6, 16),
    tailBar: new THREE.CapsuleGeometry(0.024, 0.15, 4, 8).rotateZ(Math.PI/2),
    screen: new THREE.CylinderGeometry(0.30, 0.30, 0.24, 16, 1, true, -0.58, 1.16)
  };
  const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _up = new THREE.Vector3(0,1,0);
  const push = (list, geo, px,py,pz, sx,sy,sz, rx,ry,rz)=>{
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx||0, ry||0, rz||0, 'XYZ'));
    list.push({geo:geo, m:new THREE.Matrix4().compose(new THREE.Vector3(px||0,py||0,pz||0), q, new THREE.Vector3(sx==null?1:sx, sy==null?1:sy, sz==null?1:sz))});
  };
  const strut = (list, a, b, r, geo)=>{
    _v1.set(a[0],a[1],a[2]); _v2.set(b[0],b[1],b[2]);
    const len = _v1.distanceTo(_v2);
    const q = new THREE.Quaternion().setFromUnitVectors(_up, _v2.clone().sub(_v1).normalize());
    list.push({geo:geo || CYL8, m:new THREE.Matrix4().compose(_v1.clone().add(_v2).multiplyScalar(0.5), q, new THREE.Vector3(r, len, r))});
  };
  const mergeParts = (list)=>{
    const pos=[], nor=[], uv=[];
    for(let i=0;i<list.length;i++){
      const it = list[i], src = it.geo;
      const gg = src.index ? src.toNonIndexed() : src.clone();
      gg.applyMatrix4(it.m);
      const p = gg.attributes.position.array;
      for(let k=0;k<p.length;k++) pos.push(p[k]);
      const n = gg.attributes.normal ? gg.attributes.normal.array : null;
      if(n) for(let k=0;k<n.length;k++) nor.push(n[k]); else for(let k=0;k<p.length;k++) nor.push(0);
      const u = gg.attributes.uv ? gg.attributes.uv.array : null;
      const vc = p.length / 3;
      if(u) for(let k=0;k<u.length;k++) uv.push(u[k]); else for(let k=0;k<vc*2;k++) uv.push(0);
      gg.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    out.computeBoundingSphere();
    return out;
  };
  const mkMerged = (list, mat, parent)=>{
    const m = new THREE.Mesh(mergeParts(list), mat);
    m.frustumCulled = false;
    parent.add(m);
    return m;
  };

  // ---------- 바퀴 (토러스 타이어 + 알로이 림/스포크/디스크) ----------
  const wheels = [];
  const mkTire = (parent, lx, ly, lz, isRear)=>{
    const pivot = new THREE.Group(); pivot.position.set(lx, ly, lz);
    const tire = new THREE.Mesh(isRear ? BKG.rTire : BKG.fTire, tireMat); pivot.add(tire);
    const rl = [];
    const rimR = isRear ? 0.200 : 0.205, rimW = isRear ? 0.085 : 0.062;
    push(rl, UCYL, 0,0,0, rimR, rimW, rimR, 0,0,Math.PI/2);              // 알로이 림
    push(rl, UCYL, 0,0,0, 0.055, rimW + 0.02, 0.055, 0,0,Math.PI/2);     // 허브
    for(let k=0;k<5;k++) push(rl, UBOX, 0,0,0, 0.022, rimR*2 - 0.02, 0.030, k*Math.PI/5, 0, 0);   // 5스포크
    if(!isRear){
      push(rl, UCYL, 0.058,0,0, 0.148, 0.007, 0.148, 0,0,Math.PI/2);     // 듀얼 프론트 디스크
      push(rl, UCYL, -0.058,0,0, 0.148, 0.007, 0.148, 0,0,Math.PI/2);
    } else {
      push(rl, UCYL, -0.062,0,0, 0.125, 0.007, 0.125, 0,0,Math.PI/2);    // 리어 디스크
      push(rl, UCYL, 0.058,0,0, 0.115, 0.010, 0.115, 0,0,Math.PI/2);     // 리어 스프로킷
    }
    const rim = new THREE.Mesh(mergeParts(rl), rimMat); pivot.add(rim);
    parent.add(pivot); wheels.push(pivot); return pivot;
  };
  mkTire(g, 0, 0.33, -0.70, true);                                       // 뒷바퀴 (정적 차체)

  // ---------- 정적 차체 (스티어링 그룹 밖) ----------
  const paint = [], darks = [], alloys = [], rubbers = [], seats = [], accents = [];
  // ① 연료 탱크 · ② 테일 카울 (ExtrudeGeometry 곡면 셸)
  paint.push({geo:GV.tank, m:new THREE.Matrix4()});
  paint.push({geo:GV.tail, m:new THREE.Matrix4()});
  // 바디컬러 라디에이터 슈라우드 (좌우 · 탱크→엔진을 잇는 사이드 패널) · 언더시트 커버
  for(const sx of [-1,1]) paint.push({geo:GV.shroud, m:new THREE.Matrix4().makeTranslation(sx*GV.shroudCX, 0, 0)});
  push(darks, UBOX, 0, 0.695, -0.24, 0.24, 0.05, 0.58);
  // 언더시트 사이드 커버 (좌우 · 모노쇽/공기희박기 가림)
  for(const sx of [-1,1]) push(darks, GV.cover, sx*0.132, 0, 0, 1, 1, 1);
  // 엔진 (곡면 크랭크케이스 + 실린더 블록) + 커버 (알로이) · 벨리 팬
  push(darks, GV.eng, 0,0,0, 1,1,1);
  push(darks, UBOX, 0, 0.52, 0.305, 0.26, 0.225, 0.19, -0.22, 0, 0);
  push(alloys, UBOX, 0, 0.626, 0.338, 0.28, 0.05, 0.205, -0.22, 0, 0);
  push(alloys, UCYL, -0.130, 0.355, 0.19, 0.072, 0.030, 0.072, 0,0,Math.PI/2);
  push(alloys, UCYL, 0.130, 0.355, 0.20, 0.076, 0.030, 0.076, 0,0,Math.PI/2);
  push(darks, GV.belly, 0,0,0, 1,1,1);
  // 라디에이터 + 사이드 탱크
  push(darks, UBOX, 0, 0.60, 0.487, 0.28, 0.215, 0.04, 0.16, 0, 0);
  for(const sx of [-1,1]) push(alloys, UBOX, sx*0.150, 0.60, 0.482, 0.026, 0.215, 0.05, 0.16, 0, 0);
  // 트윈스파 프레임 빔 (스티어링 헤드 → 스윙암 피벗 · 탱크/슈라우드에 대부분 가려짐)
  for(const sx of [-1,1]) push(alloys, UBOX, sx*0.112, 0.595, 0.175, 0.026, 0.080, 0.635, -0.583, 0, 0);
  // 배기 헤더 2가닥 → 컬렉터 → 업스윕 머플러 (오른쪽 -x)
  for(const sx of [1,-1]){
    strut(alloys, [sx*0.070, 0.545, 0.405], [sx*0.092, 0.360, 0.470], 0.019);
    strut(alloys, [sx*0.092, 0.360, 0.470], [sx*0.100, 0.215, 0.345], 0.019);
    strut(alloys, [sx*0.100, 0.215, 0.345], [sx*0.075, 0.190, 0.090], 0.019);
  }
  strut(alloys, [0.075, 0.190, 0.090], [-0.150, 0.205, -0.020], 0.024);
  strut(alloys, [-0.150, 0.205, -0.020], [-0.172, 0.255, -0.110], 0.030);
  strut(alloys, [-0.185, 0.255, -0.110], [-0.215, 0.400, -0.585], 0.060);
  strut(alloys, [-0.198, 0.330, -0.355], [-0.218, 0.415, -0.615], 0.070);
  strut(darks, [-0.218, 0.415, -0.615], [-0.221, 0.428, -0.648], 0.050);
  push(alloys, UBOX, -0.142, 0.352, -0.335, 0.014, 0.046, 0.24, -0.256, 0, 0);   // 방열 가드
  // 스윙암 · 리어 액슬 · 체인 · 모노쇽
  for(const sx of [-1,1]) push(alloys, UBOX, sx*0.128, 0.385, -0.40, 0.028, 0.060, 0.615, -0.181, 0, 0);
  push(alloys, UCYL, 0, 0.33, -0.70, 0.020, 0.30, 0.020, 0, 0, Math.PI/2);
  push(darks, UBOX, 0.132, 0.372, -0.40, 0.020, 0.036, 0.62, -0.181, 0, 0);
  strut(alloys, [0, 0.615, -0.215], [0, 0.395, -0.360], 0.016);
  strut(darks, [0, 0.585, -0.240], [0, 0.470, -0.310], 0.032);
  // 리어 허거 · 머드플랩
  push(darks, BKG.hugger, 0, 0.33, -0.70, 1.55, 1, 1);
  push(darks, UBOX, 0, 0.235, -1.025, 0.10, 0.095, 0.02, 0.28, 0, 0);
  // 풋페그 (좌·우) + 브래킷 — Sitting 클립 발(무릎 벌림 후) 아래 정확히
  for(const sx of [-1,1]){
    push(darks, UBOX, sx*0.262, 0.324, 0.238, 0.19, 0.020, 0.046);
    strut(alloys, [sx*0.118, 0.375, 0.225], [sx*0.235, 0.327, 0.238], 0.016);
  }
  // ② v77 — 리어 스틸 캐리어 (v54 Lv1 실측: 테일 위 y 0.930 · 아래 buildBike 끝 rackMesh 로 생성 · applyBikeLook 이 레벨별 교체)
  const RACK_Y = 0.930, BOX_Z = -0.80;
  const rackDark = new THREE.Mesh(carrierGeo('bike', 1).dark, blackMat); rackDark.frustumCulled = false; g.add(rackDark);
  // 번호판 브래킷 · 번호판 램프 하우징
  push(darks, UBOX, 0, 0.775, -0.965, 0.22, 0.028, 0.03);
  strut(darks, [0.07, 0.775, -0.965], [0.07, 0.705, -0.975], 0.012);
  strut(darks, [-0.07, 0.775, -0.965], [-0.07, 0.705, -0.975], 0.012);
  // 테일 accent 스트립
  push(accents, UBOX, 0, 0.884, -0.900, 0.15, 0.012, 0.025, -0.20, 0, 0);
  // 시트 (상단 0.82 · z −0.46~+0.07 · 폭 0.26) + 리어 패드
  push(seats, BKG.seat, 0, 0.765, -0.195, 1.53, 0.79, 0.65, Math.PI/2, 0, 0);
  push(seats, SPH, 0, 0.828, -0.450, 0.115, 0.030, 0.095);

  const paintMesh = mkMerged(paint, bodyMat, g);
  const darkMesh = mkMerged(darks, blackMat, g);
  const alloyMesh = mkMerged(alloys, alloyMat, g);
  const seatMesh = mkMerged(seats, seatMat, g);
  const accentMesh = mkMerged(accents, accentMat, g);

  // ---------- 조향 그룹 (스티어링 헤드 피벗 P = (0, 0.98, 0.44) · 레익 축) ----------
  const PX = 0, PY = 0.98, PZ = 0.44;
  const steerAxis = new THREE.Vector3(0, 0.66, -0.30).normalize();
  const steerG = new THREE.Group();
  steerG.position.set(PX, PY, PZ);
  g.add(steerG);
  const S = (x,y,z)=>[x - PX, y - PY, z - PZ];
  const spaint = [], sdarks = [], salloys = [], srubbers = [], smirror = [], shead = [], saccents = [];
  let L;
  // 프론트 카울 (ExtrudeGeometry 곡면 — steerG 로컬로 이동 완료)
  spaint.push({geo:GV.cowl, m:new THREE.Matrix4()});
  // 헤드라이트 베젤 · 듀얼 LED 렌즈 (공격적인 눈매)
  L = S(0, 0.898, 0.700); push(sdarks, SPH, L[0], L[1], L[2], 0.085, 0.034, 0.022, -0.12, 0, 0);
  for(const sx of [-1,1]){
    L = S(sx*0.037, 0.900, 0.711);
    push(shead, BKG.lens, L[0], L[1], L[2], 0.60, 0.60, 0.60, -0.10, sx*0.34, sx*0.16);
  }
  // 프론트 휀더
  L = S(0, 0.32, 0.74); push(sdarks, BKG.fender, L[0], L[1], L[2], 1, 1, 1);
  // 포크 (하단 슬라이더 다크 · 상단 튜브 알로이) · 트리플 클램프 · 액슬
  for(const sx of [-1,1]){
    strut(sdarks, S(sx*0.085, 0.32, 0.740), S(sx*0.085, 0.62, 0.603), 0.031);
    strut(salloys, S(sx*0.085, 0.62, 0.603), S(sx*0.085, 0.935, 0.459), 0.022);
  }
  L = S(0, 0.925, 0.462); push(salloys, UBOX, L[0], L[1], L[2], 0.225, 0.028, 0.085, -0.427, 0, 0);
  L = S(0, 0.813, 0.553); push(salloys, UBOX, L[0], L[1], L[2], 0.215, 0.026, 0.078, -0.427, 0, 0);
  L = S(0, 0.950, 0.452); push(salloys, UCYL, L[0], L[1], L[2], 0.022, 0.022, 0.022);
  L = S(0, 0.32, 0.740);  push(salloys, UCYL, L[0], L[1], L[2], 0.018, 0.20, 0.018, 0, 0, Math.PI/2);
  // 브레이크 캘리퍼 (accent)
  for(const sx of [-1,1]){ L = S(sx*0.072, 0.415, 0.792); push(saccents, UBOX, L[0], L[1], L[2], 0.028, 0.085, 0.065, 0.42, 0, 0); }
  // 핸들바 (리저 · 바 · 스위치 박스 · 그립 · 레버 · 바엔드)
  for(const sx of [-1,1]){ L = S(sx*0.055, 0.988, 0.418); push(salloys, UCYL, L[0], L[1], L[2], 0.018, 0.06, 0.018, -0.18, 0, 0); }
  L = S(0, 1.045, 0.355); push(sdarks, UCYL, L[0], L[1], L[2], 0.016, 0.20, 0.016, 0, 0, Math.PI/2);
  for(const sx of [-1,1]){
    strut(sdarks, S(sx*0.10, 1.045, 0.355), S(sx*0.26, 1.045, 0.355), 0.015);
    L = S(sx*0.225, 1.045, 0.357); push(sdarks, UBOX, L[0], L[1], L[2], 0.048, 0.046, 0.055);
    L = S(sx*0.300, 1.045, 0.355); push(srubbers, UCYL, L[0], L[1], L[2], 0.025, 0.125, 0.025, 0, 0, Math.PI/2);
    L = S(sx*0.300, 1.042, 0.398); push(salloys, UBOX, L[0], L[1], L[2], 0.105, 0.010, 0.016, 0, sx*0.12, 0);
    L = S(sx*0.368, 1.045, 0.355); push(salloys, UCYL, L[0], L[1], L[2], 0.018, 0.020, 0.018, 0, 0, Math.PI/2);
  }
  // 사이드미러 (페어링 마운트 — 카울 숄더에서 좌우로 벌어 올라감)
  for(const sx of [-1,1]){
    strut(smirror, S(sx*0.105, 0.950, 0.585), S(sx*0.275, 1.155, 0.555), 0.0075);
    L = S(sx*0.285, 1.172, 0.552); push(smirror, SPH, L[0], L[1], L[2], 0.062, 0.040, 0.014, -0.10, sx*0.18, sx*-0.10);
  }
  // 인스트루먼트 디스플레이 하우징 (카울 상단 앞)
  L = S(0, 1.018, 0.492); push(sdarks, UBOX, L[0], L[1], L[2], 0.13, 0.075, 0.028, -0.62, 0, 0);

  const steerPaint = mkMerged(spaint, bodyMat, steerG);
  const steerDark = mkMerged(sdarks, blackMat, steerG);
  const steerAlloy = mkMerged(salloys, alloyMat, steerG);
  const steerRubber = mkMerged(srubbers, rubberMat, steerG);
  const mirrorMesh = mkMerged(smirror, mirrorMat, steerG);
  const headMat = new THREE.MeshBasicMaterial({color:0xeaf6ff, fog:false});
  const headMesh = mkMerged(shead, headMat, steerG);
  const steerAccent = mkMerged(saccents, accentMat, steerG);
  // 윈드스크린 (스모크 곡면 시트 — 원통 곡면 · 뒤로 젖힌 숏 스크린)
  const screen = new THREE.Mesh(BKG.screen, glassMat);
  L = S(0, 1.075, 0.260); screen.position.set(L[0], L[1], L[2]); screen.scale.set(0.95, 1, 1); screen.rotation.x = -0.42; steerG.add(screen);
  // 헤드라이트 글로우 스프라이트
  for(const sx of [-1,1]){
    const hg = SR.glowSprite(T.glow('#dff3ff'), 0xdff3ff, 0.22, 0.42);
    L = S(sx*0.040, 0.898, 0.733); hg.position.set(L[0], L[1], L[2]); hg.scale.set(0.22, 0.22, 1); hg.material.opacity = 0.42; steerG.add(hg);
  }
  // 그립 앵커 (IK 타깃 — 스티어링 그룹 로컬)
  const gripL = new THREE.Object3D(); L = S(0.300, 1.045, 0.355); gripL.position.set(L[0], L[1], L[2]); steerG.add(gripL);
  const gripR = new THREE.Object3D(); L = S(-0.300, 1.045, 0.355); gripR.position.set(L[0], L[1], L[2]); steerG.add(gripR);
  // 앞바퀴 (조향 그룹 자식 — 롤링은 pivot.rotation.x)
  const frontWheel = mkTire(steerG, 0, 0.32 - PY, 0.74 - PZ, false);
  // ③ 핸들 중앙 스마트폰 거치대 (스쿠터와 동일한 실제 폰 크기 0.36 — 얼굴·상체 가림 0)
  const phoneMount = SR.Actors.buildPhoneMount();
  L = S(0, 1.095, 0.330);
  phoneMount.position.set(L[0], L[1], L[2]);
  phoneMount.rotation.set(-0.52, Math.PI, 0);
  phoneMount.scale.setScalar(0.36);
  steerG.add(phoneMount);

  // ---------- 테일램프 · 번호판 · 라이팅 ----------
  const tailMat = new THREE.MeshBasicMaterial({color:0xff2d4a, fog:false, toneMapped:false});
  const tl = new THREE.Mesh(BKG.tailBar, tailMat); tl.position.set(0, 0.862, -0.950); g.add(tl);
  const tailGlow = SR.glowSprite(T.glow('#ff2d4a'), 0xff2d4a, 0.38, 0.44); tailGlow.position.set(0, 0.862, -0.985); g.add(tailGlow);
  const tailHalo = SR.glowSprite(T.glow('#ff4d66'), 0xff4d66, 0.70, 0.13); tailHalo.position.set(0, 0.862, -1.010); g.add(tailHalo);
  const tailStreak = new THREE.Mesh(UPLANE, new THREE.MeshBasicMaterial({map:T.pool('#ff2d4a'), color:0xff2d4a, transparent:true, opacity:0.18, depthWrite:false, blending:THREE.AdditiveBlending, fog:false}));
  tailStreak.rotation.x = -Math.PI/2; tailStreak.scale.set(0.72, 4.0, 1); tailStreak.position.set(0, 0.052, -2.5); g.add(tailStreak);
  const plate = new THREE.Mesh(UPLANE, new THREE.MeshBasicMaterial({map:T.plate('3726', '서울'), fog:false}));
  plate.scale.set(0.25, 0.11, 1); plate.position.set(0, 0.662, -0.984); plate.rotation.y = Math.PI; g.add(plate);
  const plateLamp = new THREE.Mesh(UBOX, new THREE.MeshBasicMaterial({color:0xfff4d8, fog:false}));
  plateLamp.scale.set(0.07, 0.016, 0.01); plateLamp.position.set(0, 0.740, -0.978); g.add(plateLamp);

  // 헤드라이트 스포트라이트 + 지면 광원
  const spot = new THREE.SpotLight(0xe6f2ff, 2.8, 46, 0.6, 0.6, 1.4); spot.position.set(0, 0.94, 0.74);
  const st = new THREE.Object3D(); st.position.set(0, 0.08, 15); g.add(st); spot.target = st; g.add(spot);
  const beamPool = new THREE.Mesh(UPLANE, new THREE.MeshBasicMaterial({map:T.pool('#dff0ff'), color:0xdff0ff, transparent:true, opacity:0.3, depthWrite:false, blending:THREE.AdditiveBlending, fog:false}));
  beamPool.rotation.x = -Math.PI/2; beamPool.scale.set(4.6, 13, 1); beamPool.position.set(0, 0.045, 7.6); g.add(beamPool);
  const under = new THREE.Mesh(UPLANE, new THREE.MeshBasicMaterial({map:T.pool('#5ce1e6'), color:accent, transparent:true, opacity:0.55, depthWrite:false, blending:THREE.AdditiveBlending, fog:false}));
  under.rotation.x = -Math.PI/2; under.scale.set(2.2, 3.6, 1); under.position.y = 0.04; g.add(under);

  // ---------- 배달통 (boxMats() 재사용 · BOX_H 0.68 · 리어 캐리어 위 장착 · v56 디테일 파츠 공유) ----------
  const boxG = new THREE.Group(); boxG.position.set(0, RACK_Y + 0.58*BOX_H*0.5, BOX_Z); g.add(boxG);
  const boxMesh = new THREE.Mesh(UBOX, bm); boxMesh.rotation.y = Math.PI; boxG.add(boxMesh);
  const bd = boxDetailSpecs(), bdark = [], brefl = [], bacc = [];
  for(const sp of bd.dark) push(bdark, UBOX, sp[0],sp[1],sp[2],sp[3],sp[4],sp[5],sp[6],sp[7],sp[8]);
  for(const sp of bd.refl) push(brefl, UBOX, sp[0],sp[1],sp[2],sp[3],sp[4],sp[5],sp[6],sp[7],sp[8]);
  for(const sp of bd.accent) push(bacc, UBOX, sp[0],sp[1],sp[2],sp[3],sp[4],sp[5],sp[6],sp[7],sp[8]);
  boxMesh.add(new THREE.Mesh(mergeParts(bdark), blackMat));
  boxMesh.add(new THREE.Mesh(mergeParts(brefl), reflMat));
  const boxAccentMat = boxAccentMaterial();
  boxMesh.add(new THREE.Mesh(mergeParts(bacc), boxAccentMat));

  // ---------- 숨김 박스 라이더 (호환용 — 3D 리깅 아바타가 표시 · applyRiderOutfit/applyGender refs 유지) ----------
  const rk = mkRiderCore('tuck'); rk.rider.position.set(0, 0.72, -0.24); g.add(rk.rider);

  const shadow = contactShadow(1.12, 2.45, 0.95); g.add(shadow);
  const rMirrorParts = [mirrorMesh];

  // ---------- v54 충돌 판정용 솔리드 (QA 실측 · 라이더 정점 클리핑 0 검증) ----------
  const SOL = [];
  const sBx = (n, x0,y0,z0, x1,y1,z1)=>SOL.push({n:n, t:'box', min:[x0,y0,z0], max:[x1,y1,z1]});
  const sCy = (n, a, b, r)=>SOL.push({n:n, t:'cyl', a:a, b:b, r:r});
  const sEx = (n, info, cx)=>SOL.push({n:n, t:'ex', prof:info.prof, hw:info.hw, kz:info.kz, ky:info.ky, cx:(cx||0)});
  sEx('tank', GV.info.tank); sEx('tail', GV.info.tail); sEx('cowl', GV.info.cowl);
  sEx('shroudL', GV.info.shroud, GV.shroudCX); sEx('shroudR', GV.info.shroud, -GV.shroudCX);
  sEx('coverL', GV.info.cover, 0.132); sEx('coverR', GV.info.cover, -0.132);
  sEx('belly', GV.info.belly); sEx('eng', GV.info.eng);
  sBx('cyl', -0.13, 0.40, 0.20, 0.13, 0.655, 0.42);
  sBx('radiator', -0.165, 0.49, 0.455, 0.165, 0.71, 0.52);
  sCy('muffler1', [-0.185, 0.255, -0.110], [-0.215, 0.400, -0.585], 0.060);
  sCy('muffler2', [-0.198, 0.330, -0.355], [-0.218, 0.415, -0.615], 0.070);
  sCy('muffler3', [-0.218, 0.415, -0.615], [-0.221, 0.428, -0.648], 0.052);
  for(const sx of [1,-1]){
    const s = sx > 0 ? 'L' : 'R';
    sCy('exh1'+s, [sx*0.070, 0.545, 0.405], [sx*0.092, 0.360, 0.470], 0.021);
    sCy('exh2'+s, [sx*0.092, 0.360, 0.470], [sx*0.100, 0.215, 0.345], 0.021);
    sCy('exh3'+s, [sx*0.100, 0.215, 0.345], [sx*0.075, 0.190, 0.090], 0.021);
    sCy('frame'+s, [sx*0.112, 0.77, 0.44], [sx*0.112, 0.42, -0.09], 0.036);
    sBx('swing'+s, sx>0 ? 0.112 : -0.144, 0.30, -0.72, sx>0 ? 0.144 : -0.112, 0.47, -0.09);
    sBx('lever'+s, sx>0 ? 0.24 : -0.36, 1.030, 0.385, sx>0 ? 0.36 : -0.24, 1.056, 0.412);
    sCy('mstalk'+s, [sx*0.105, 0.950, 0.585], [sx*0.275, 1.155, 0.555], 0.010);
    sBx('mirror'+s, sx>0 ? 0.215 : -0.352, 1.125, 0.515, sx>0 ? 0.352 : -0.215, 1.218, 0.590);
  }
  sCy('collector1', [0.075, 0.190, 0.090], [-0.150, 0.205, -0.020], 0.026);
  sCy('collector2', [-0.150, 0.205, -0.020], [-0.172, 0.255, -0.110], 0.032);
  sCy('shock', [0, 0.615, -0.215], [0, 0.395, -0.360], 0.036);
  sCy('clutch', [-0.130, 0.355, 0.19], [-0.160, 0.355, 0.19], 0.072);
  sCy('stator', [0.130, 0.355, 0.20], [0.160, 0.355, 0.20], 0.076);
  sBx('rack', -0.16, 0.845, -1.04, 0.16, 0.932, -0.55);
  sBx('plate', -0.13, 0.60, -0.997, 0.13, 0.80, -0.95);
  sCy('wheelF', [-0.07, 0.32, 0.74], [0.07, 0.32, 0.74], 0.32);
  sCy('wheelR', [-0.09, 0.33, -0.70], [0.09, 0.33, -0.70], 0.33);
  sBx('fender', -0.04, 0.31, 0.37, 0.04, 0.69, 1.10);
  sBx('hugger', -0.05, 0.63, -0.86, 0.05, 0.71, -0.54);
  sCy('bar', [-0.32, 1.045, 0.355], [0.32, 1.045, 0.355], 0.024);
  sBx('phone', -0.05, 1.06, 0.305, 0.05, 1.22, 0.405);
  sBx('screen', -0.175, 0.97, 0.43, 0.175, 1.21, 0.63);
  SOL.push({n:'box', t:'box', min:[0,0,0], max:[0,0,0]});

  const refs = { g:g, bodyMat:bodyMat, accentMat:accentMat, wheels:wheels, wheelR:0.325, frontWheel:frontWheel, frontSteerY:0.42,
    steerG:steerG, steerAxis:steerAxis, steerAmp:0.30, gripL:gripL, gripR:gripR,
    seatTopY:0.82, handlebarY:1.045, gripX:0.30, v53:true, v54:true,
    tailMat:tailMat, tailGlow:tailGlow, tailHalo:tailHalo, tailStreak:tailStreak, under:under, beamPool:beamPool, spot:spot, shadow:shadow,
    phoneMount:phoneMount, riderGroup:rk.rider, rider:rk.refs, rMirrorParts:rMirrorParts,
    boxMesh:boxMesh, boxG:boxG, boxMats:bm, boxMat:boxMat, boxAccentMat:boxAccentMat, boxLogoClear:BOX_LOGO_CLEAR, rackTopY:RACK_Y, boxZ:BOX_Z,
    rackMesh:rackDark, rackSpec:boxCarrierSpec('bike', 1), v77Rack:true,
    pegs:[{x:0.262, y:0.334, z:0.238}, {x:-0.262, y:0.334, z:0.238}], solids:SOL };
  g.userData.refs = refs;
  SR.Actors.applyBikeLook(g, 1);
  SR.Actors.applyRiderOutfit(g, SR.DATA.defaultOutfit);
  return g;
};

/* v54 — 바이크 배달통 레벨 외형 (applyScooterLook 호환 · main.js applyActiveVehLook 이 호출) */
SR.Actors.applyBikeLook = function(g, boxLv){
  const r = g && g.userData && g.userData.refs; if(!r || !r.boxMesh) return;
  const D = SR.DATA; const lv = U.clamp(boxLv || 1, 1, 4); const bl = D.boxLevels[lv - 1];
  if(r.boxMats) for(const m of r.boxMats){ if(m && m.color) m.color.set(bl.color).convertSRGBToLinear(); }
  if(r.boxAccentMat){ const ac = bl.accent || bl.color; r.boxAccentMat.color.set(ac).convertSRGBToLinear(); if(r.boxAccentMat.emissive) r.boxAccentMat.emissive.set(ac).convertSRGBToLinear(); }
  // v77 — 레벨별 리어 캐리어 스케일·오프셋 정합 (Lv1 은 v54 좌표 그대로 · Lv2~4 는 k=size/0.58 로 x·z 확장 + 박스 뒤로 이동)
  const sp = boxCarrierSpec('bike', lv);
  if(r.rackMesh) r.rackMesh.geometry = carrierGeo('bike', lv).dark;
  r.rackSpec = sp; r.boxZ = sp.boxZ;
  const sz = bl.size, h = sz * BOX_H;
  r.boxMesh.scale.set(sz, h, sz);
  r.boxG.position.set(0, r.rackTopY + h * 0.5, sp.boxZ);   // v77 — 앞면 고정(z) · 뒤로 확장 · 캐리어 상단 y 밀착(공중 부양 0)
  if(r.solids) for(let i=0;i<r.solids.length;i++){
    const s = r.solids[i];
    if(s.n === 'box'){ s.min[0] = -sz/2; s.max[0] = sz/2; s.min[1] = r.rackTopY; s.max[1] = r.rackTopY + h; s.min[2] = sp.boxZ - sz/2; s.max[2] = sp.boxZ + sz/2; }
    if(s.n === 'rack'){ const k = sp.k; s.min[0] = -0.16*k; s.max[0] = 0.16*k; s.min[2] = sp.centerZ - 0.245*k; s.max[2] = sp.centerZ + 0.245*k; }
  }
};

/* ============================================================
   v58 — 슈퍼카(불로 SVJ) 실사 곡면 에어로 쿠페 — 정면 +z
   v57까지 BoxGeometry 블록이던 슈퍼카를 v53/v54 검증 헬퍼(biExtrude·biTaper·smoothNormalsByPos)로 전면 재작성.
   실측: 앞바퀴 (0,0.365,+1.42) r0.365 · 뒷바퀴 (0,0.385,−1.38) r0.385 (휠베이스 2.80m)
     · 전폭 2.02m(x ±1.00) · 전장 4.75m(z −2.39~+2.36) · 루프 상단 1.205 · 루프 underside 1.145
     · 벨트라인 0.845 · 스커트 하단 0.16 · 좌석 쿠션 상단 0.44 · 캐빈 플로어 상단 0.19
   곡면 셸 5종: 사이드 포드 L/R(폭 0.38 · x ±0.81 · 휠 아치 컷아웃) · 프론트 클립(보닛·노즈 V) · 리어 데크 ·
     글라스 캐노피(+엔진 커버 글라스) · 루프 패널. 에어로: 스플리터·스커트·사이드 인테이크·디퓨저+핀·
     에어포일 리어 윙+엔드플레이트+파일런·엔진 루버·쿼드 배기·V자 LED 테일바·헤드램프 렌즈.
   머티리얼별 1메시 병합(paint·black·glass·accent·chrome·head·tail·plate + 바퀴 4×(타이어+림)) → 메시 101→≈21.
   ============================================================ */
let SV_GEO = null;
function flatExtrude(pts, depth, bevelT, bevelS, bevelO, seg){
  const sh = new THREE.Shape();
  sh.moveTo(pts[0][0], pts[0][1]);
  for(let i=1;i<pts.length;i++){ const p = pts[i]; if(p.length === 4) sh.quadraticCurveTo(p[0], p[1], p[2], p[3]); else sh.lineTo(p[0], p[1]); }
  const g = new THREE.ExtrudeGeometry(sh, {depth:depth, steps:1, curveSegments:(seg||8), bevelEnabled:true,
    bevelThickness:bevelT, bevelSize:bevelS, bevelOffset:bevelO, bevelSegments:3});
  g.translate(0, 0, -depth * 0.5);
  smoothNormalsByPos(g); g.computeBoundingSphere();
  return g;
}
function arcPts(cx, cy, r, a0, a1, n){
  const out = [];
  for(let i=0;i<=n;i++){ const a = a0 + (a1 - a0) * i / n; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return out;
}
function superGeo(){
  if(SV_GEO) return SV_GEO;
  const FA = { z:1.42, y:0.365, r:0.43 }, RA = { z:-1.38, y:0.385, r:0.47 };
  const faLo = Math.asin((0.22 - FA.y) / FA.r);          // −0.344 (아치 앞쪽)
  const raLo = Math.asin((0.22 - RA.y) / RA.r);          // −0.359 (아치 앞쪽)
  // ① 사이드 포드 (좌/우 공용 · 원점 대칭 압출 후 x ±0.81 배치 → x 0.62~1.00 · 휠 아치 컷아웃)
  const podPts = [
    [1.90, 0.22], [1.96, 0.40], [1.94, 0.62], [1.86, 0.76], [1.42, 0.875],
    [0.90, 0.805], [-0.30, 0.800], [-0.78, 0.875], [-1.38, 0.915], [-1.95, 0.885],
    [-2.22, 0.820], [-2.24, 0.560], [-2.20, 0.340], [-1.86, 0.240]
  ].concat(arcPts(RA.z, RA.y, RA.r, Math.PI - raLo, raLo, 16))
   .concat(arcPts(FA.z, FA.y, FA.r, Math.PI - faLo, faLo, 16));
  const POD_KZ = [[-2.30,0.84],[-1.95,0.92],[-1.38,1.0],[0.0,1.0],[1.42,0.96],[1.90,0.88],[2.00,0.82]];
  const POD_KY = [[0.20,0.62],[0.30,0.80],[0.42,0.93],[0.52,0.99],[0.62,1.0],[0.74,1.0],[0.84,0.95],[0.94,0.86]];
  const pod = biTaper(biExtrude(podPts, 0.22, 0.08, 0.03, -0.03, 4, 4), POD_KZ, POD_KY);
  // ② 프론트 클립 (낮은 쐐기 보닛 · V자 노즈 테이퍼)
  const frontPts = [
    [0.78, 0.855], [0.90, 0.878], [1.42, 0.842], [1.86, 0.722], [2.10, 0.600],
    [2.28, 0.500], [2.32, 0.420], [2.28, 0.300], [1.86, 0.245], [0.78, 0.220]
  ];
  const FRONT_KZ = [[0.78,1.0],[1.42,0.95],[1.86,0.86],[2.10,0.78],[2.36,0.64]];
  const FRONT_KY = [[0.20,0.60],[0.30,0.74],[0.42,0.88],[0.56,0.97],[0.70,1.0],[0.82,1.0],[0.92,0.95]];
  const front = biTaper(biExtrude(frontPts, 1.30, 0.14, 0.06, -0.06, 5, 8), FRONT_KZ, FRONT_KY);
  // ③ 리어 데크 (엔진 커버 → 테일)
  const deckPts = [
    [-0.50, 0.850], [-0.95, 0.905], [-1.38, 0.925], [-1.95, 0.900], [-2.20, 0.845],
    [-2.26, 0.710], [-2.26, 0.620], [-2.24, 0.400], [-1.92, 0.260], [-0.50, 0.220]
  ];
  const DECK_KZ = [[-2.30,0.86],[-1.95,0.94],[-1.38,1.0],[-0.50,1.0]];
  const DECK_KY = [[0.20,0.60],[0.30,0.76],[0.44,0.88],[0.60,0.97],[0.74,1.0],[0.88,1.0],[0.95,0.94]];
  const deck = biTaper(biExtrude(deckPts, 1.24, 0.14, 0.06, -0.06, 5, 8), DECK_KZ, DECK_KY);
  // ④ 글라스 캐노피 (윈드스크린 → 루프 → 패스트백 · y 테이퍼로 캐빈 상단이 좁아지는 곡면)
  const canopyPts = [
    [0.90, 0.845], [0.86, 0.885], [0.34, 1.140], [0.05, 1.185], [-0.28, 1.185],
    [-0.62, 1.075], [-1.02, 0.925], [-1.05, 0.845], [-0.60, 0.795], [0.60, 0.795]
  ];
  const CAN_KZ = [[-1.10,0.86],[-0.60,0.94],[-0.20,1.0],[0.20,0.98],[0.60,0.93],[0.92,0.86]];
  const CAN_KY = [[0.78,1.0],[0.90,0.99],[1.00,0.94],[1.10,0.86],[1.19,0.76],[1.22,0.70]];
  const canopy = biTaper(biExtrude(canopyPts, 1.04, 0.14, 0.05, -0.05, 5, 8), CAN_KZ, CAN_KY);
  // ⑤ 루프 패널 (페인트 · underside 1.145 — 머리 정점 1.103 위 · 상단 1.205)
  const roofPts = [
    [0.34, 1.105], [0.32, 1.165], [0.05, 1.205], [-0.30, 1.205], [-0.58, 1.125],
    [-0.60, 1.075], [-0.30, 1.145], [0.20, 1.145]
  ];
  const ROOF_KZ = [[-0.64,0.84],[-0.30,0.96],[0.05,1.0],[0.36,0.86]];
  const ROOF_KY = [[1.06,1.0],[1.15,0.96],[1.21,0.86]];
  const roof = biTaper(biExtrude(roofPts, 0.76, 0.035, 0.016, -0.016, 3, 6), ROOF_KZ, ROOF_KY);
  // ⑥ 에어포일 리어 윙 + 트레일링 액센트 + 엔드플레이트 + 파일런
  const wingPts = [[-1.88,1.215], [-2.10,1.295,-2.36,1.345], [-2.39,1.315], [-2.16,1.250,-1.88,1.175]];
  const wing = biExtrude(wingPts, 1.66, 0.04, 0.012, -0.012, 3, 10);
  const wingAccPts = [[-2.14,1.318], [-2.36,1.362], [-2.385,1.336], [-2.16,1.290]];
  const wingAcc = biExtrude(wingAccPts, 1.60, 0.012, 0.006, -0.006, 2, 6);
  const wEndPts = [[-1.84,1.13], [-2.36,1.145], [-2.42,1.37], [-1.86,1.33]];
  const wingEnd = biExtrude(wEndPts, 0.03, 0.012, 0.006, -0.006, 2, 4);
  const pylonPts = [[-1.70,0.895], [-1.85,0.915], [-2.00,1.215], [-1.89,1.225]];
  const pylon = biExtrude(pylonPts, 0.05, 0.018, 0.008, -0.008, 2, 4);
  // ⑦ 프론트 스플리터 · 사이드 스커트 · 사이드 인테이크 · 디퓨저 + 핀
  const splitPts = [[1.86,0.245], [2.20,0.275], [2.36,0.300], [2.38,0.255], [2.30,0.215], [1.86,0.200]];
  const SPL_KZ = [[1.86,0.95],[2.10,0.86],[2.40,0.70]];
  const splitter = biTaper(biExtrude(splitPts, 1.50, 0.05, 0.02, -0.02, 3, 4), SPL_KZ, null);
  const skirtPts = [[0.99,0.285], [0.99,0.165], [-0.95,0.165], [-0.95,0.285]];
  const skirt = biExtrude(skirtPts, 0.10, 0.025, 0.012, -0.012, 2, 4);
  const intakePts = [[-0.20,0.74], [-0.60,0.77], [-0.90,0.58], [-0.64,0.44], [-0.24,0.50]];
  const intake = biExtrude(intakePts, 0.030, 0.014, 0.007, -0.007, 2, 6);
  const intakeAccPts = [[-0.38,0.67], [-0.60,0.70], [-0.80,0.58], [-0.60,0.51], [-0.40,0.55]];
  const intakeAcc = biExtrude(intakeAccPts, 0.025, 0.008, 0.004, -0.004, 2, 6);
  const stripePts = [[0.86,0.555], [0.86,0.520], [-0.88,0.520], [-0.88,0.555]];
  const stripe = biExtrude(stripePts, 0.02, 0.008, 0.004, -0.004, 2, 4);
  const diffPts = [[-1.90,0.36], [-2.20,0.42], [-2.26,0.30], [-2.22,0.17], [-1.88,0.17]];
  const DIFF_KY = [[0.15,0.70],[0.30,0.90],[0.46,1.0]];
  const diffuser = biTaper(biExtrude(diffPts, 1.38, 0.05, 0.02, -0.02, 3, 4), null, DIFF_KY);
  const finPts = [[-1.92,0.17], [-2.24,0.20], [-2.24,0.40], [-1.92,0.36]];
  const fin = biExtrude(finPts, 0.025, 0.008, 0.005, -0.005, 2, 4);
  // ⑧ 엔진 커버 글라스 · 번호판 그릴 · V자 테일바 · 헤드램프 렌즈
  const engGlassPts = [[-0.60,0.905], [-1.08,0.932], [-1.08,0.900], [-0.60,0.875]];
  const engGlass = biExtrude(engGlassPts, 0.52, 0.02, 0.012, -0.012, 2, 4);
  const grille = flatExtrude([[-0.60,0.74],[0.60,0.74],[0.60,0.42],[-0.60,0.42]], 0.03, 0.01, 0.008, -0.008, 4);
  const tailR = flatExtrude([[0.90,0.818],[0.90,0.778],[0.10,0.756],[0.10,0.796]], 0.05, 0.012, 0.006, -0.006, 4);
  const tailL = flatExtrude([[-0.90,0.818],[-0.10,0.796],[-0.10,0.756],[-0.90,0.778]], 0.05, 0.012, 0.006, -0.006, 4);
  const lensPts = [[1.42,0.885], [1.88,0.760], [1.93,0.700], [1.90,0.655], [1.84,0.700], [1.40,0.830]];
  const lens = biExtrude(lensPts, 0.26, 0.02, 0.012, -0.012, 2, 6);
  // A필러 · C필러 (블랙 블레이드 — 캐노피 유리 가장자리 프레임)
  const aPilPts = [[0.86,0.86], [0.34,1.145], [0.30,1.165], [0.82,0.895]];
  const aPillar = biExtrude(aPilPts, 0.05, 0.015, 0.008, -0.008, 2, 4);
  const cPilPts = [[-0.30,1.16], [-1.02,0.93], [-1.05,0.86], [-0.28,1.10]];
  const cPillar = biExtrude(cPilPts, 0.05, 0.015, 0.008, -0.008, 2, 4);
  SV_GEO = { pod:pod, front:front, deck:deck, canopy:canopy, roof:roof, wing:wing, wingAcc:wingAcc, wingEnd:wingEnd,
    pylon:pylon, splitter:splitter, skirt:skirt, intake:intake, intakeAcc:intakeAcc, stripe:stripe, diffuser:diffuser,
    fin:fin, engGlass:engGlass, grille:grille, tailR:tailR, tailL:tailL, lens:lens, aPillar:aPillar, cPillar:cPillar };
  return SV_GEO;
}

/* ============================================================
   v60 — 슈퍼카 골드 한정판 트림 리본 (v58 곡면 포드·스커트·리어 윙·프론트 스플리터 실측 밀착)
   v58 직선 박스(x±1.015 · y0.47 · z±1.8)는 곡면 포드 외곽(0.958~0.993)과 간격 0.005~0.04 로 들뜨고
   휠 아치 컷아웃 위를 가로질러 떠 보였다. v58 지오메트리에서 표면을 삼각형 투영으로 실측해
   표면 위 3mm · 두께 8mm 리본을 만들고 1메시로 병합한다 (관통 0 · 들뜸 0 · 드로우콜 2→1).
   ============================================================ */
let SV_GOLD_TRIM = null, SV_GOLD_TRIM_PARTS = null, SV_SCREEN_TEX = null;
function svSurfMax(geo, axis, u, v, wantMin){
  // axis 0:x(나머지 y,z) · 2:z(나머지 x,y) — 라인 (u,v) 가 지오메트리 표면과 만나는 가장 바깥쪽 좌표 (wantMin=뒤쪽 −z 외곽)
  const p = geo.attributes ? geo.attributes.position.array : geo;
  const iu = axis === 0 ? 1 : 0, iv = axis === 0 ? 2 : 1;
  let best = wantMin ? 1e9 : -1e9;
  for(let o = 0; o < p.length; o += 9){
    const u0 = p[o+iu], v0 = p[o+iv], u1 = p[o+3+iu], v1 = p[o+3+iv], u2 = p[o+6+iu], v2 = p[o+6+iv];
    const d = (v1-v2)*(u0-u2) + (u2-u1)*(v0-v2);
    if(Math.abs(d) < 1e-12) continue;
    const a = ((v1-v2)*(u-u2) + (u2-u1)*(v-v2)) / d;
    const b = ((v2-v0)*(u-u2) + (u0-u2)*(v-v2)) / d;
    const c = 1 - a - b;
    if(a < -1e-6 || b < -1e-6 || c < -1e-6) continue;
    const x = a*p[o+axis] + b*p[o+3+axis] + c*p[o+6+axis];
    if(wantMin ? (x < best) : (x > best)) best = x;
  }
  return wantMin ? (best < 1e8 ? best : null) : (best > -1e8 ? best : null);
}
function svRibbonPush(tri, rings){
  // rings[k] = {iA,oA,iB,oB} — 내부면(iA-iB)·외부면(oA-oB)·하단(iA-oA)·상단(iB-oB) + 양 끝 캡
  const q = (a,b,c,d)=>{ tri.push(a[0],a[1],a[2], b[0],b[1],b[2], c[0],c[1],c[2], a[0],a[1],a[2], c[0],c[1],c[2], d[0],d[1],d[2]); };
  for(let k = 0; k < rings.length - 1; k++){
    const A = rings[k], B = rings[k+1];
    q(A.iA, A.iB, B.iB, B.iA); q(A.oA, B.oA, B.oB, A.oB);
    q(A.iA, B.iA, B.oA, A.oA); q(A.iB, A.oB, B.oB, B.iB);
  }
  const F = rings[0], L = rings[rings.length-1];
  q(F.iA, F.oA, F.oB, F.iB); q(L.iA, L.iB, L.oB, L.oA);
}
function superGoldTrimGeo(){
  if(SV_GOLD_TRIM) return SV_GOLD_TRIM;
  const GV = superGeo();
  const podP = GV.pod.attributes.position.array;
  const tri = []; const parts = {};
  const GAP = 0.003, THK = 0.008;   // 표면 위 3mm · 두께 8mm
  const mark = (name, fn)=>{ const a = tri.length / 3; fn(); parts[name] = [a, tri.length / 3 - a]; };
  // ① 사이드 포드 도어 벨트라인 리본 — y 0.445~0.495 · 휠 아치 사이 솔리드 구간만 실측
  const Y0 = 0.445, Y1 = 0.495;
  let zLo = null, zHi = null;
  for(let z = -0.99; z <= 1.011; z += 0.01){
    const s0 = svSurfMax(podP, 0, Y0, z), s1 = svSurfMax(podP, 0, Y1, z);
    const ok = s0 != null && s1 != null && s0 > 0.12 && s1 > 0.12;   // 포드 캡 표면(≈0.17) · 아치 컷아웃(내벽 −0.19) 제외
    if(ok){ if(zLo == null) zLo = z; zHi = z; } else if(zLo != null) break;
  }
  const pz0 = zLo + 0.015, pz1 = zHi - 0.015, pn = Math.max(8, Math.ceil((pz1 - pz0) / 0.04));
  for(const sx of [-1, 1]){
    mark('pod' + (sx > 0 ? 'R' : 'L'), ()=>{
      const rings = [];
      for(let k = 0; k <= pn; k++){
        const z = pz0 + (pz1 - pz0) * k / pn;
        const s0 = svSurfMax(podP, 0, Y0, z) + 0.81, s1 = svSurfMax(podP, 0, Y1, z) + 0.81;
        rings.push({ iA:[sx*(s0+GAP), Y0, z], oA:[sx*(s0+GAP+THK), Y0, z], iB:[sx*(s1+GAP), Y1, z], oB:[sx*(s1+GAP+THK), Y1, z] });
      }
      svRibbonPush(tri, rings);
    });
  }
  // ② 사이드 스커트 실 (평면 외곽 x ±1.020 · y 0.21~0.24 · z −0.92~0.96)
  const skOut = 0.945 + biHalfW(GV.skirt);
  for(const sx of [-1, 1]){
    mark('skirt' + (sx > 0 ? 'R' : 'L'), ()=>{
      const yA = 0.210, yB = 0.240, zA = -0.92, zB = 0.96;
      svRibbonPush(tri, [
        { iA:[sx*(skOut+GAP), yA, zA], oA:[sx*(skOut+GAP+THK), yA, zA], iB:[sx*(skOut+GAP), yB, zA], oB:[sx*(skOut+GAP+THK), yB, zA] },
        { iA:[sx*(skOut+GAP), yA, zB], oA:[sx*(skOut+GAP+THK), yA, zB], iB:[sx*(skOut+GAP), yB, zB], oB:[sx*(skOut+GAP+THK), yB, zB] }
      ]);
    });
  }
  // ③ 리어 윙 트레일링 엣지 (뒤쪽 −z 외곽 · x −0.84~0.84 · y 1.298~1.338 5행)
  mark('wing', ()=>{
    const wp = GV.wing.attributes.position.array;
    const YS = [1.298, 1.306, 1.314, 1.322, 1.330, 1.338], nW = 28;
    const cols = [];
    for(let k = 0; k <= nW; k++){
      const x = -0.84 + 1.68 * k / nW;
      cols.push({ x:x, rows: YS.map(y=>svSurfMax(wp, 2, x, y, true)) });   // 뒤쪽 −z 외곽 = 최소 z
    }
    for(let r = 0; r < YS.length - 1; r++){
      const rings = [];
      for(const c of cols){
        const sA = c.rows[r], sB = c.rows[r+1];
        if(sA == null || sB == null) continue;
        rings.push({ iA:[c.x, YS[r], sA-GAP], oA:[c.x, YS[r], sA-GAP-THK], iB:[c.x, YS[r+1], sB-GAP], oB:[c.x, YS[r+1], sB-GAP-THK] });
      }
      if(rings.length > 1) svRibbonPush(tri, rings);
    }
  });
  // ④ 프론트 스플리터 리딩 엣지 (앞쪽 +z 외곽 · x −0.54~0.54 · y 0.228~0.296 8행)
  mark('splitter', ()=>{
    const sp = GV.splitter.attributes.position.array;
    const YS = [0.228, 0.238, 0.248, 0.258, 0.268, 0.278, 0.288, 0.296], nS = 18;
    const cols = [];
    for(let k = 0; k <= nS; k++){
      const x = -0.54 + 1.08 * k / nS;
      cols.push({ x:x, rows: YS.map(y=>svSurfMax(sp, 2, x, y)) });
    }
    for(let r = 0; r < YS.length - 1; r++){
      const rings = [];
      for(const c of cols){
        const sA = c.rows[r], sB = c.rows[r+1];
        if(sA == null || sB == null) continue;
        rings.push({ iA:[c.x, YS[r], sA+GAP], oA:[c.x, YS[r], sA+GAP+THK], iB:[c.x, YS[r+1], sB+GAP], oB:[c.x, YS[r+1], sB+GAP+THK] });
      }
      if(rings.length > 1) svRibbonPush(tri, rings);
    }
  });
  const geo3 = new THREE.BufferGeometry();
  geo3.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
  geo3.computeVertexNormals(); geo3.computeBoundingSphere();
  SV_GOLD_TRIM = geo3; SV_GOLD_TRIM_PARTS = parts;
  return geo3;
}
/* v60 — 슈퍼카 실내 스크린 아틀라스 (계기판 클러스터 640×192 · 인포테인먼트 384×152 · 1텍스처 1메시) */
function superScreenTex(){
  if(SV_SCREEN_TEX) return SV_SCREEN_TEX;
  const W = 1024, H = 256; const {c, x} = T.cnv(W, H);
  x.fillStyle = '#04070d'; x.fillRect(0, 0, W, H);
  // ① 계기판 클러스터 (0,32 · 640×192)
  { const cx = 0, cy = 32, cw = 640, ch = 192;
    const g1 = x.createLinearGradient(0, cy, 0, cy + ch); g1.addColorStop(0, '#0b1c30'); g1.addColorStop(1, '#040b14');
    x.fillStyle = g1; x.fillRect(cx, cy, cw, ch);
    x.strokeStyle = 'rgba(110,220,255,.55)'; x.lineWidth = 4; x.strokeRect(cx + 3, cy + 3, cw - 6, ch - 6);
    x.textBaseline = 'middle';
    x.textAlign = 'left'; x.fillStyle = '#8fe9ff'; x.font = '800 22px ' + U.BFONT; x.fillText('SPEED', cx + 26, cy + 30);
    x.fillStyle = '#e9fbff'; x.shadowColor = '#4fd8ff'; x.shadowBlur = 22; x.font = '900 108px ' + U.BFONT; x.fillText('287', cx + 20, cy + 104);
    x.shadowBlur = 0; x.fillStyle = '#6fd0ea'; x.font = '800 24px ' + U.BFONT; x.fillText('km/h', cx + 194, cy + 132);
    x.textAlign = 'center'; x.fillStyle = '#ffd257'; x.shadowColor = '#ffb300'; x.shadowBlur = 18; x.font = '900 100px ' + U.BFONT; x.fillText('7', cx + 360, cy + 100);
    x.shadowBlur = 0; x.fillStyle = '#8fe9ff'; x.font = '800 19px ' + U.BFONT; x.fillText('V12 · CORSA', cx + 360, cy + 162);
    x.textAlign = 'left'; x.fillStyle = '#8fe9ff'; x.font = '800 19px ' + U.BFONT; x.fillText('RPM', cx + 448, cy + 28);
    for(let i = 0; i < 16; i++){
      const on = i < 12;
      x.fillStyle = i >= 13 ? (on ? '#ff5a4a' : 'rgba(255,90,74,.22)') : (i >= 9 ? (on ? '#ffd257' : 'rgba(255,210,87,.20)') : (on ? '#5ce1e6' : 'rgba(92,225,230,.16)'));
      x.fillRect(cx + 448 + i * 10, cy + 44, 7, 70);
    }
    x.fillStyle = 'rgba(143,233,255,.26)'; x.fillRect(cx + 448, cy + 142, 160, 10);
    x.fillStyle = '#5ce1e6'; x.fillRect(cx + 448, cy + 142, 118, 10);
    x.fillStyle = '#6fd0ea'; x.font = '800 18px ' + U.BFONT; x.fillText('FUEL 74%', cx + 448, cy + 172);
  }
  // ② 센터 인포테인먼트 미니 스크린 (640,52 · 384×152)
  { const ix = 640, iy = 52, iw = 384, ih = 152;
    x.fillStyle = '#08131f'; x.fillRect(ix, iy, iw, ih);
    x.strokeStyle = 'rgba(110,220,255,.45)'; x.lineWidth = 3; x.strokeRect(ix + 2, iy + 2, iw - 4, ih - 4);
    x.strokeStyle = 'rgba(90,140,190,.30)'; x.lineWidth = 1;
    for(let i = 1; i < 5; i++){ x.beginPath(); x.moveTo(ix + 12 + i * 20, iy + 10); x.lineTo(ix + 12 + i * 20, iy + ih - 10); x.stroke(); }
    for(let i = 1; i < 4; i++){ x.beginPath(); x.moveTo(ix + 10, iy + 10 + i * 22); x.lineTo(ix + 128, iy + 10 + i * 22); x.stroke(); }
    x.strokeStyle = '#5ce1e6'; x.lineWidth = 4; x.beginPath(); x.moveTo(ix + 22, iy + 120); x.lineTo(ix + 52, iy + 84); x.lineTo(ix + 86, iy + 70); x.lineTo(ix + 110, iy + 34); x.stroke();
    x.fillStyle = '#ffd257'; x.beginPath(); x.arc(ix + 110, iy + 34, 6, 0, Math.PI * 2); x.fill();
    x.textAlign = 'left'; x.textBaseline = 'middle';
    x.fillStyle = '#8fe9ff'; x.font = '800 20px ' + U.KFONT; x.fillText('NAVI · 명동칼국수', ix + 142, iy + 34);
    x.fillStyle = '#e9fbff'; x.shadowColor = '#4fd8ff'; x.shadowBlur = 14; x.font = '900 54px ' + U.BFONT; x.fillText('2.1', ix + 142, iy + 82);
    x.shadowBlur = 0; x.fillStyle = '#6fd0ea'; x.font = '800 22px ' + U.BFONT; x.fillText('km', ix + 206, iy + 94);
    x.fillStyle = '#ffd257'; x.font = '800 20px ' + U.KFONT; x.fillText('배달 1건 · 21:40', ix + 142, iy + 122);
  }
  const tex = T.tex(c); tex.anisotropy = 4;
  SV_SCREEN_TEX = tex; return tex;
}

/* ---------- 불로 SVJ (람보르기니 스타일 V12 슈퍼카) — 정면 +z · v58 실사 곡면 에어로 쿠페 ---------- */
SR.Actors.buildSupercar = function(color, accent){
  color = color || 0xa8e619; accent = accent || 0xd8ff3c;
  const g = new THREE.Group(); g.rotation.order = 'YXZ';
  const paint = new THREE.MeshStandardMaterial({color:color, roughness:0.28, metalness:0.55, envMapIntensity:1.15});
  const blackMat = new THREE.MeshStandardMaterial({color:0x0c0d12, roughness:0.45, metalness:0.45, envMapIntensity:0.9});
  const glassMat = new THREE.MeshStandardMaterial({color:0x16273c, roughness:0.06, metalness:0.40, transparent:true, opacity:0.34, depthWrite:false, side:THREE.DoubleSide, envMapIntensity:1.3});
  const accentMat = new THREE.MeshBasicMaterial({color:accent, fog:false});
  const alloyMat = new THREE.MeshStandardMaterial({color:0x2a2e3a, roughness:0.30, metalness:0.86, envMapIntensity:1.1});
  const chromeMat = new THREE.MeshStandardMaterial({color:0xcfd4e0, roughness:0.18, metalness:0.9, envMapIntensity:1.2});
  const tireMat = SR.mat(0x0a0b10);
  const headMat = new THREE.MeshBasicMaterial({color:0xf2fbff, fog:false});
  const tailMat = new THREE.MeshBasicMaterial({color:0xff2d4a, fog:false, toneMapped:false});
  const GV = superGeo();
  const SPH = G.sphere, SPL = G.sphereLo, UBOX = G.box, UCYL = G.cyl, UPLANE = G.plane;
  const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _up = new THREE.Vector3(0,1,0);
  const push = (list, geo, px,py,pz, sx,sy,sz, rx,ry,rz)=>{
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx||0, ry||0, rz||0, 'XYZ'));
    list.push({geo:geo, m:new THREE.Matrix4().compose(new THREE.Vector3(px||0,py||0,pz||0), q, new THREE.Vector3(sx==null?1:sx, sy==null?1:sy, sz==null?1:sz))});
  };
  const strut = (list, a, b, r, geo)=>{
    _v1.set(a[0],a[1],a[2]); _v2.set(b[0],b[1],b[2]);
    const len = _v1.distanceTo(_v2);
    const q = new THREE.Quaternion().setFromUnitVectors(_up, _v2.clone().sub(_v1).normalize());
    list.push({geo:geo || UCYL, m:new THREE.Matrix4().compose(_v1.clone().add(_v2).multiplyScalar(0.5), q, new THREE.Vector3(r, len, r))});
  };
  const mergeParts = (list)=>{
    const pos=[], nor=[], uv=[];
    for(let i=0;i<list.length;i++){
      const it = list[i], src = it.geo;
      const gg = src.index ? src.toNonIndexed() : src.clone();
      gg.applyMatrix4(it.m);
      const p = gg.attributes.position.array;
      for(let k=0;k<p.length;k++) pos.push(p[k]);
      const n = gg.attributes.normal ? gg.attributes.normal.array : null;
      if(n) for(let k=0;k<n.length;k++) nor.push(n[k]); else for(let k=0;k<p.length;k++) nor.push(0);
      const u = gg.attributes.uv ? gg.attributes.uv.array : null;
      const vc = p.length / 3;
      if(u) for(let k=0;k<u.length;k++) uv.push(u[k]); else for(let k=0;k<vc*2;k++) uv.push(0);
      gg.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    out.computeBoundingSphere();
    return out;
  };
  const mkMerged = (list, mat, parent)=>{ const m = new THREE.Mesh(mergeParts(list), mat); m.frustumCulled = false; parent.add(m); return m; };

  // ---------- 바퀴 (광폭 토러스 타이어 + 10스포크 알로이 림 + 브레이크 디스크) ----------
  const wheels = [];
  const TIRE_F = new THREE.TorusGeometry(0.265, 0.10, 12, 30).rotateY(Math.PI/2);   // 외경 0.365 · 폭 0.29
  const TIRE_R = new THREE.TorusGeometry(0.275, 0.11, 12, 30).rotateY(Math.PI/2);   // 외경 0.385 · 폭 0.35
  const mkTire = (lx, ly, lz, isRear)=>{
    const sxOut = lx > 0 ? 1 : -1;
    const pivot = new THREE.Group(); pivot.position.set(lx, ly, lz);
    const tire = new THREE.Mesh(isRear ? TIRE_R : TIRE_F, tireMat);
    tire.scale.set(isRear ? 1.60 : 1.45, 1, 1); pivot.add(tire);
    const rl = [];
    const rimR = isRear ? 0.255 : 0.245, rimW = isRear ? 0.24 : 0.20;
    push(rl, UCYL, 0, 0, 0, rimR, rimW, rimR, 0, 0, Math.PI/2);                              // 림 배럴
    push(rl, UCYL, sxOut*(rimW*0.5 + 0.012), 0, 0, 0.062, 0.030, 0.062, 0, 0, Math.PI/2);     // 허브 캡 (외측)
    for(let k=0;k<5;k++) push(rl, UBOX, sxOut*(rimW*0.5 - 0.012), 0, 0, 0.030, rimR*2 - 0.055, 0.042, k*Math.PI/5, 0, 0);  // 5스포크×2 = 10스포크
    push(rl, UCYL, sxOut*(rimW*0.5 - 0.030), 0, 0, rimR - 0.070, 0.016, rimR - 0.070, 0, 0, Math.PI/2);  // 브레이크 디스크
    const rim = new THREE.Mesh(mergeParts(rl), alloyMat); pivot.add(rim);
    g.add(pivot); wheels.push(pivot); return pivot;
  };
  mkTire(-0.85, 0.365, 1.42, false); mkTire(0.85, 0.365, 1.42, false);
  mkTire(-0.845, 0.385, -1.38, true); mkTire(0.845, 0.385, -1.38, true);

  // ---------- 차체 (머티리얼별 병합) ----------
  const paints = [], blacks = [], glasses = [], accents = [], chromes = [], heads = [], tails = [];
  for(const sx of [-1,1]) push(paints, GV.pod, sx*0.81, 0, 0);
  push(paints, GV.front, 0, 0, 0);
  push(paints, GV.deck, 0, 0, 0);
  push(paints, GV.roof, 0, 0, 0);
  // 사이드 미러 (스탠드 + 곡면 하우징)
  for(const sx of [-1,1]){
    strut(blacks, [sx*0.70, 0.875, 0.70], [sx*0.835, 0.925, 0.625], 0.016);
    push(paints, SPL, sx*0.845, 0.928, 0.620, 0.125, 0.040, 0.070);
  }
  // 에어로 파츠
  push(blacks, GV.splitter, 0, 0, 0);
  push(blacks, GV.diffuser, 0, 0, 0);
  push(blacks, GV.wing, 0, 0, 0);
  push(accents, GV.wingAcc, 0, 0, 0);
  push(blacks, GV.grille, 0, 0, -2.24);
  push(blacks, GV.fin, 0, 0, 0);
  for(const sx of [-1,1]){
    push(blacks, GV.skirt, sx*0.945, 0, 0);
    push(blacks, GV.intake, sx*0.990, 0, 0);
    push(accents, GV.intakeAcc, sx*1.005, 0, 0);
    push(accents, GV.stripe, sx*1.0, 0, 0);
    push(blacks, GV.wingEnd, sx*0.90, 0, 0);
    push(blacks, GV.pylon, sx*0.50, 0, 0);
    push(blacks, GV.fin, sx*0.28, 0, 0);
    push(blacks, GV.fin, sx*0.56, 0, 0);
    push(accents, UBOX, sx*0.815, 0.475, 1.53, 0.07, 0.16, 0.11);       // 프론트 브레이크 캘리퍼
    push(accents, UBOX, sx*0.810, 0.495, -1.25, 0.07, 0.16, 0.11);      // 리어 브레이크 캘리퍼
    push(heads, GV.lens, sx*0.80, 0, 0);                                // 헤드램프 렌즈
    push(blacks, GV.aPillar, sx*0.57, 0, 0);                            // A필러 프레임
    push(blacks, GV.cPillar, sx*0.54, 0, 0);                            // C필러 버트리스
    push(chromes, UCYL, sx*0.20, 0.545, -2.29, 0.062, 0.24, 0.062, Math.PI/2, 0, 0);   // 쿼드 배기
    push(chromes, UCYL, sx*0.34, 0.545, -2.29, 0.062, 0.24, 0.062, Math.PI/2, 0, 0);
  }
  // 엔진 커버 루버 5줄
  for(let i=0;i<5;i++) push(blacks, UBOX, 0, 0.940 - i*0.006, -1.12 - i*0.105, 0.94, 0.022, 0.075, 0.30, 0, 0);
  // 글라스: 캐노피 + 엔진 커버 글라스
  push(glasses, GV.canopy, 0, 0, 0);
  push(glasses, GV.engGlass, 0, 0, 0);
  // V자 LED 테일바
  push(tails, GV.tailR, 0, 0, -2.252);
  push(tails, GV.tailL, 0, 0, -2.252);
  // 실내: 플로어·언더트레이·대시보드·콘솔·버킷시트·스티어링 휠
  push(blacks, UBOX, 0, 0.175, 0.12, 1.28, 0.030, 1.42);               // 캐빈 플로어 (상단 0.19)
  push(blacks, UBOX, 0, 0.178, 0.02, 1.24, 0.022, 4.30);               // 언더트레이 (0.167~0.189)
  push(blacks, UBOX, 0, 0.780, 0.61, 1.14, 0.16, 0.22);                // 대시보드 (z 0.50~0.72 · x ±0.57)
  push(blacks, UBOX, 0, 0.430, 0.12, 0.20, 0.14, 0.70);                // 센터 콘솔 (y 0.36~0.50)
  for(const sx of [-1,1]){
    push(blacks, UBOX, sx*0.36, 0.395, -0.01, 0.44, 0.09, 0.36);                      // 쿠션 (상단 0.44 · z −0.19~0.17 — 무릎/정강이 침범 0)
    push(blacks, UBOX, sx*0.36, 0.660, -0.225, 0.44, 0.52, 0.085, -0.18, 0, 0);       // 백레스트
    push(blacks, UBOX, sx*0.36, 0.975, -0.300, 0.24, 0.14, 0.075, -0.18, 0, 0);       // 헤드레스트
  }
  push(blacks, new THREE.TorusGeometry(0.135, 0.020, 8, 20), -0.36, 0.800, 0.50, 1, 1, 1, 0.42, 0, 0);   // 스티어링 휠
  strut(blacks, [-0.36, 0.79, 0.52], [-0.36, 0.74, 0.68], 0.022);        // 스티어링 컬럼

  // ---------- v60 — 실내 디테일: 발광 디지털 계기판 · 센터 인포테인먼트 · 패들시프트 (머티리얼 병합) ----------
  const CL = { cx:-0.36, cy:0.945, cz:0.560, tilt:0.30, w:0.25,  h:0.075 };   // 계기판 클러스터 (스티어링 휠 림 위 · 루프 underside 1.145 아래)
  const IN = { cx:0.00,  cy:0.897, cz:0.604, tilt:0.30, w:0.215, h:0.085 };  // 센터 인포테인먼트 미니 스크린
  const nCL = { y:Math.sin(CL.tilt), z:-Math.cos(CL.tilt) }, uCL = { y:Math.cos(CL.tilt), z:Math.sin(CL.tilt) };
  const nIN = { y:Math.sin(IN.tilt), z:-Math.cos(IN.tilt) };
  // ① 클러스터 베젤 + 후드 (black 병합)
  push(blacks, UBOX, CL.cx, CL.cy - nCL.y*0.011, CL.cz - nCL.z*0.011, 0.27, 0.095, 0.020, CL.tilt, 0, 0);
  push(blacks, UBOX, CL.cx, CL.cy + uCL.y*0.0495 + nCL.y*0.012, CL.cz + uCL.z*0.0495 + nCL.z*0.012, 0.28, 0.010, 0.052, CL.tilt, 0, 0);
  // ② 센터 스크린 베젤 (대시보드 상단 중앙 · black 병합)
  push(blacks, UBOX, IN.cx, IN.cy - nIN.y*0.011, IN.cz - nIN.z*0.011, 0.235, 0.105, 0.020, IN.tilt, 0, 0);
  // ③ 대시보드 후면 앰비언트 라인 (하단 · 차량 accent 색 발광 · accent 메시에 병합 — 스크린 시야 아래)
  push(accents, UBOX, 0, 0.715, 0.4975, 1.00, 0.010, 0.006);
  // ④ 스티어링 패들시프트 2개 (휠 뒤 9·3시 방향 · 크롬 메시에 병합 — 대시보드 z≥0.50 밖으로 빼고 림 안쪽 8mm 시야 확보)
  for(const sx of [-1, 1]) push(chromes, UBOX, -0.36 + sx*0.100, 0.795, 0.476, 0.048, 0.085, 0.012, 0.42, 0, sx*(-0.10));

  const paintMesh = mkMerged(paints, paint, g);
  const blackMesh = mkMerged(blacks, blackMat, g);
  const glassMesh = mkMerged(glasses, glassMat, g);
  const accentMesh = mkMerged(accents, accentMat, g);
  const chromeMesh = mkMerged(chromes, chromeMat, g);
  const headMesh = mkMerged(heads, headMat, g);
  const tailMesh = mkMerged(tails, tailMat, g);

  // ---------- v60 — 발광 스크린 1메시 (계기판 클러스터 + 센터 인포테인먼트 아틀라스 · MeshBasic 무광원 발광) ----------
  const screens = [];
  const addScr = (o, rect)=>{
    const pl = new THREE.PlaneGeometry(o.w, o.h);
    const uv = pl.attributes.uv; const u0 = rect[0], v0 = rect[1], u1 = rect[2], v1 = rect[3];
    for(let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
    screens.push({ geo:pl, m:new THREE.Matrix4().compose(new THREE.Vector3(o.cx, o.cy, o.cz), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.tilt, Math.PI, 0, 'XYZ')), new THREE.Vector3(1, 1, 1)) });
  };
  addScr(CL, [0, 0.125, 0.625, 0.875]);
  addScr(IN, [0.625, 0.203125, 1, 0.796875]);
  const screenMat = new THREE.MeshBasicMaterial({map:superScreenTex(), fog:false, toneMapped:false});
  const screenMesh = mkMerged(screens, screenMat, g); screenMesh.name = 'cockpitScreens'; screenMesh.frustumCulled = false;
  const clusterGlow = SR.glowSprite(T.glow('#6fe4ff'), 0x6fe4ff, 0.46, 0.18);
  clusterGlow.position.set(CL.cx, CL.cy + nCL.y*0.07, CL.cz + nCL.z*0.07); g.add(clusterGlow);

  // 번호판 (리어 그릴 중앙)
  const plate = new THREE.Mesh(UPLANE, new THREE.MeshBasicMaterial({map:T.plate('3726', '서울'), fog:false}));
  plate.scale.set(0.36, 0.095, 1); plate.position.set(0, 0.665, -2.262); plate.rotation.y = Math.PI; g.add(plate);

  // 헤드램프 글로우 · 테일 글로우
  for(const s of [-1,1]){ const gl = SR.glowSprite(T.glow('#eaf8ff'), 0xeaf8ff, 0.52, 0.50); gl.position.set(s*0.78, 0.74, 1.95); g.add(gl); }
  const tailGlow = SR.glowSprite(T.glow('#ff2d4a'), 0xff2d4a, 0.90, 0.40); tailGlow.position.set(0, 0.785, -2.42); g.add(tailGlow);
  const tailHalo = SR.glowSprite(T.glow('#ff4d66'), 0xff4d66, 1.55, 0.09); tailHalo.position.set(0, 0.785, -2.46); g.add(tailHalo);
  // 배기 불꽃 2개 (가속 시 타오름)
  const flames = [];
  for(const s of [-1,1]){
    const fl = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 8), new THREE.MeshBasicMaterial({color:0xff9a3c, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false, fog:false, toneMapped:false}));
    fl.scale.set(0.12, 0.7, 0.12); fl.rotation.x = -Math.PI/2; fl.position.set(s*0.27, 0.545, -2.62); g.add(fl); flames.push(fl);
    const gl = SR.glowSprite(T.glow('#ff8a3c'), 0xff8a3c, 0.9, 0); gl.position.set(s*0.27, 0.545, -2.55); g.add(gl); flames.push(gl);
  }
  // 헤드라이트 스포트 + 빔 풀
  const spot = new THREE.SpotLight(0xe8f6ff, 3.0, 52, 0.56, 0.6, 1.4); spot.position.set(0, 0.62, 2.10);
  const st = new THREE.Object3D(); st.position.set(0, 0.1, 18); g.add(st); spot.target = st; g.add(spot);
  const beamPool = new THREE.Mesh(UPLANE, new THREE.MeshBasicMaterial({map:T.pool('#e0f2ff'), color:0xe0f2ff, transparent:true, opacity:0.3, depthWrite:false, blending:THREE.AdditiveBlending, fog:false}));
  beamPool.rotation.x = -Math.PI/2; beamPool.scale.set(6.5, 16, 1); beamPool.position.set(0, 0.05, 9.2); g.add(beamPool);
  // 네온 언더글로우 (라임)
  const under = new THREE.Mesh(UPLANE, new THREE.MeshBasicMaterial({map:T.pool('#c6ff4d'), color:accent, transparent:true, opacity:0.6, depthWrite:false, blending:THREE.AdditiveBlending, fog:false}));
  under.rotation.x = -Math.PI/2; under.scale.set(3.4, 6.4, 1); under.position.y = 0.05; g.add(under);
  // 숨김 박스 라이더 (호환용 — 3D 리깅 아바타가 표시 · applyRiderOutfit/applyGender refs 유지)
  const rk = mkRiderCore('car'); rk.rider.position.set(-0.36, 0.42, -0.02); g.add(rk.rider);
  const shadow = contactShadow(2.6, 5.2, 0.98); g.add(shadow);

  // ---------- v58 QA 용 솔리드 (라이더 정점 클리핑 0 실측) ----------
  const SOL = [];
  const sBx = (n, x0,y0,z0, x1,y1,z1)=>SOL.push({n:n, t:'box', min:[x0,y0,z0], max:[x1,y1,z1]});
  sBx('podL', 0.60, 0.15, -2.26, 1.03, 0.94, 1.98);
  sBx('podR', -1.03, 0.15, -2.26, -0.60, 0.94, 1.98);
  sBx('frontClip', -0.73, 0.20, 0.80, 0.73, 0.90, 2.36);
  sBx('rearDeck', -0.74, 0.20, -2.28, 0.74, 0.93, -0.48);
  sBx('roofPanel', -0.44, 1.14, -0.62, 0.44, 1.21, 0.36);
  sBx('dash', -0.58, 0.69, 0.49, 0.58, 0.87, 0.73);
  sBx('seatLc', -0.58, 0.35, -0.19, -0.14, 0.44, 0.17); sBx('seatLb', -0.58, 0.44, -0.40, -0.14, 1.06, -0.16);
  sBx('seatRc', 0.14, 0.35, -0.19, 0.58, 0.44, 0.17);   sBx('seatRb', 0.14, 0.44, -0.40, 0.58, 1.06, -0.16);
  sBx('console', -0.11, 0.30, -0.23, 0.11, 0.51, 0.47);
  sBx('steer', -0.52, 0.64, 0.43, -0.20, 0.94, 0.58);
  sBx('floor', -0.64, 0.15, -0.60, 0.64, 0.19, 0.82);
  SOL.push({n:'wheelF', t:'cyl', a:[-0.72, 0.365, 1.42], b:[0.72, 0.365, 1.42], r:0.365});
  SOL.push({n:'wheelR', t:'cyl', a:[-0.70, 0.385, -1.38], b:[0.70, 0.385, -1.38], r:0.385});

  const refs = { g:g, bodyMat:paint, accentMat:accentMat, wheels:wheels, wheelR:0.375, frontWheel:null,
    tailMat:tailMat, tailGlow:tailGlow, tailHalo:tailHalo, flames:flames, under:under, beamPool:beamPool, spot:spot, shadow:shadow, rider:rk.refs,
    v58:true, solids:SOL, glassMesh:glassMesh, paintMesh:paintMesh, blackMesh:blackMesh, chromeMesh:chromeMesh,
    v60:true, screenMesh:screenMesh, clusterGlow:clusterGlow,
    v60Info:{ cluster:CL, info:IN, paddles:[[-0.36-0.100, 0.795, 0.476], [-0.36+0.100, 0.795, 0.476]], screenTex:[1024, 256], atlas:{ cluster:[0, 0.125, 0.625, 0.875], info:[0.625, 0.203125, 1, 0.796875] } },
    dims:{ roofUnder:1.145, roofTop:1.205, glassTop:1.185, beltY:0.845, skirtBottom:0.16, floorTop:0.19, seatTop:0.44,
           halfW:1.00, zMin:-2.39, zMax:2.36, wheelF:{x:0.85,y:0.365,z:1.42,r:0.365}, wheelR:{x:0.845,y:0.385,z:-1.38,r:0.385} } };
  g.userData.refs = refs;
  SR.Actors.applyRiderOutfit(g, SR.DATA.defaultOutfit);
  return g;
};
/* ---------- 헬리콥터 (스카이원 H1) — 정면 +z ----------
   v80 — 조종석 개방 리모델링: 동체 전면(불투명 타원체)을 낮은 엔진 하우징으로 물리고
     캐노피(반투명 유리 버블 · 중심 (0,1.30,0.38) · 반경 x0.62 y0.74 z0.82) 아래에
     좌석·계기판·조종간(cyclic)·콜렉티브·사이드 콘솔을 구성해 3D 파일럿(여/남 · Sitting · y0.72/z0.15)
     이 유리 너머로 선명하게 보이도록 개편. 파일럿 bbox x ±0.27 · y 0.712~1.852 · z -0.013~0.631
     → 캐노피 안쪽 여유(머리 정점 ~0.13m · 발끝 ~0.02m) + 바깥 돌출 0. 프레임(실·아치 3 + 스파인)은
     캐노피 단면 타원에 정확히 밀착. ------------------------------------------------------------ */
SR.Actors.buildHeli = function(color, accent){
  color = color || 0x1d2436; accent = accent || 0xffd166;
  const g = new THREE.Group(); g.rotation.order = 'YXZ';
  const bodyMat = new THREE.MeshStandardMaterial({color:color, roughness:0.32, metalness:0.68});
  const accentMat = new THREE.MeshStandardMaterial({color:accent, roughness:0.3, metalness:0.6});
  const darkMat = SR.mat(0x0c0e14);
  /* v80 — 캐노피 유리: 반투명(0.26) · depthWrite off(뒤 파일럿 가림 0) · 양면 */
  const glassMat = new THREE.MeshStandardMaterial({color:0x9cdeff, roughness:0.04, metalness:0.42, transparent:true, opacity:0.26, depthWrite:false, side:THREE.DoubleSide});
  const seatMat = SR.mat(0x2b3448);                // 조종석 좌석(짙은 슬레이트 가죽 · Lambert — envCube 반사 없음)
  const panelMat = SR.mat(0x1c2230);               // 계기판·콘솔
  const deckMat = SR.mat(0x151922);                 // 캐빈 플로어
  const CANOPY = { cx:0, cy:1.30, cz:0.38, rx:0.62, ry:0.74, rz:0.82 };
  // 후방 동체(엔진 하우징) — 앞은 z -0.06 에서 끝나 좌석 뒤에 붙고, 상면 y 1.62 로 낮아 추격 카메라에서 파일럿 머리·어깨가 보임
  const body = new THREE.Mesh(G.sphereLo, bodyMat); body.scale.set(0.90, 0.50, 0.94); body.position.set(0, 1.12, -1.00); g.add(body);
  // 하부 동체(캐빈 플로어 일체) — 상면 y 0.695 (3D 아바타 발바닥 0.712 아래)
  const belly = new THREE.Mesh(G.box, bodyMat); belly.scale.set(1.30, 0.26, 2.56); belly.position.set(0, 0.565, -0.42); g.add(belly);
  const stripe = new THREE.Mesh(G.box, accentMat); stripe.scale.set(1.32, 0.05, 2.44); stripe.position.set(0, 0.56, -0.42); g.add(stripe);
  const cowlBand = new THREE.Mesh(G.box, accentMat); cowlBand.scale.set(1.64, 0.08, 0.14); cowlBand.position.set(0, 1.08, -1.42); g.add(cowlBand);
  // 전방 노즈(캐노피 앞·아래 페어링) — 꼬리 z 0.75~1.85 · 상면 y 1.00 (앞발 z 0.631 과 겹침 0)
  const nose = new THREE.Mesh(G.sphereLo, bodyMat); nose.scale.set(0.48, 0.30, 0.55); nose.position.set(0, 0.70, 1.30); g.add(nose);
  // 캐노피 유리 버블
  const canopy = new THREE.Mesh(G.sphereLo, glassMat); canopy.name = 'canopyGlass'; canopy.scale.set(CANOPY.rx, CANOPY.ry, CANOPY.rz); canopy.position.set(CANOPY.cx, CANOPY.cy, CANOPY.cz); canopy.renderOrder = 2; g.add(canopy);
  // 캐노피 프레임 (실 링 · 윈드실드 아치 · 후방 아치 · 종방향 스파인) — 모두 캐노피 단면 타원에 밀착
  const sillRing = new THREE.Mesh(G.torus, darkMat); sillRing.rotation.x = Math.PI/2; sillRing.scale.set(0.379, 0.502, 1.2); sillRing.position.set(0, 0.715, 0.38); g.add(sillRing);
  const archF = new THREE.Mesh(G.torus, darkMat); archF.scale.set(0.541, 0.646, 0.45); archF.position.set(0, 1.30, 0.78); g.add(archF);
  const archR = new THREE.Mesh(G.torus, darkMat); archR.scale.set(0.528, 0.630, 0.45); archR.position.set(0, 1.30, -0.05); g.add(archR);
  const spine = new THREE.Mesh(G.torus, darkMat); spine.rotation.y = Math.PI/2; spine.scale.set(0.82, 0.74, 0.45); spine.position.set(0, 1.30, 0.38); g.add(spine);
  // ── 조종석 내부 ──
  const floorPlate = new THREE.Mesh(G.box, deckMat); floorPlate.scale.set(0.84, 0.03, 1.15); floorPlate.position.set(0, 0.697, 0.42); g.add(floorPlate);   // 상면 y 0.712 = 발바닥
  const seatBase = new THREE.Mesh(G.box, panelMat); seatBase.scale.set(0.34, 0.26, 0.26); seatBase.position.set(0, 0.83, 0.15); g.add(seatBase);
  const seatPan = new THREE.Mesh(G.box, seatMat); seatPan.scale.set(0.50, 0.09, 0.34); seatPan.position.set(0, 1.01, 0.16); g.add(seatPan);      // 상면 1.055 (엉덩이 하단 1.06)
  const seatBack = new THREE.Mesh(G.box, seatMat); seatBack.scale.set(0.50, 0.52, 0.07); seatBack.position.set(0, 1.29, -0.045); g.add(seatBack); // 앞면 z -0.01 (등 뒤 -0.013) · 상단 1.55(어깨 아래 — 추격 뷰 시야 확보)
  const headrest = new THREE.Mesh(G.box, seatMat); headrest.scale.set(0.24, 0.09, 0.06); headrest.position.set(0, 1.585, -0.05); g.add(headrest);
  const panelG = new THREE.Group(); panelG.position.set(0, 1.02, 0.845); panelG.rotation.x = 0.24; g.add(panelG);
  const panel = new THREE.Mesh(G.box, panelMat); panel.scale.set(0.60, 0.30, 0.09); panelG.add(panel);
  const gauge1 = new THREE.Mesh(G.cyl, SR.matBasic(0x66e3ff, {fog:false})); gauge1.rotation.x = Math.PI/2; gauge1.scale.set(0.050, 0.012, 0.050); gauge1.position.set(-0.18, 0.02, -0.052); panelG.add(gauge1);
  const gauge2 = new THREE.Mesh(G.cyl, SR.matBasic(0xffc45c, {fog:false})); gauge2.rotation.x = Math.PI/2; gauge2.scale.set(0.050, 0.012, 0.050); gauge2.position.set(-0.05, 0.02, -0.052); panelG.add(gauge2);
  const radar = new THREE.Mesh(G.box, SR.matBasic(0x7dff9a, {fog:false})); radar.scale.set(0.18, 0.10, 0.01); radar.position.set(0.14, 0.02, -0.05); panelG.add(radar);
  const centerConsole = new THREE.Mesh(G.box, panelMat); centerConsole.scale.set(0.50, 0.20, 0.16); centerConsole.position.set(0, 0.80, 0.80); g.add(centerConsole);
  const cyclic = new THREE.Mesh(G.cyl8, darkMat); cyclic.scale.set(0.014, 0.449, 0.014); cyclic.position.set(0, 0.931, 0.47); cyclic.rotation.x = -0.224; g.add(cyclic);   // 조종간(무릎 사이 x0 · 하단 0.712 → 상단 1.15)
  const cyclicGrip = new THREE.Mesh(G.box, accentMat); cyclicGrip.scale.set(0.036, 0.10, 0.036); cyclicGrip.position.set(0, 1.135, 0.423); cyclicGrip.rotation.x = -0.224; g.add(cyclicGrip);
  const collective = new THREE.Mesh(G.cyl8, darkMat); collective.scale.set(0.013, 0.372, 0.013); collective.position.set(0.31, 0.87, 0.19); collective.rotation.x = 0.633; g.add(collective);   // 콜렉티브(좌측 +x)
  const collectiveKnob = new THREE.Mesh(G.sphereLo, accentMat); collectiveKnob.scale.setScalar(0.035); collectiveKnob.position.set(0.31, 1.03, 0.305); g.add(collectiveKnob);
  const consoleL = new THREE.Mesh(G.box, panelMat); consoleL.scale.set(0.10, 0.15, 0.44); consoleL.position.set(0.34, 0.78, 0.14); g.add(consoleL);
  const consoleR = new THREE.Mesh(G.box, panelMat); consoleR.scale.set(0.10, 0.15, 0.44); consoleR.position.set(-0.34, 0.78, 0.14); g.add(consoleR);
  // 테일 붐 + 수직핀 + 테일로터
  const boom = new THREE.Mesh(G.cyl, bodyMat); boom.scale.set(0.24, 3.4, 0.24); boom.rotation.x = Math.PI/2; boom.position.set(0, 1.34, -2.6); g.add(boom);
  const boom2 = new THREE.Mesh(G.cyl, bodyMat); boom2.scale.set(0.13, 1.2, 0.13); boom2.rotation.x = Math.PI/2; boom2.position.set(0, 1.42, -4.7); g.add(boom2);
  const fin = new THREE.Mesh(G.box, accentMat); fin.scale.set(0.08, 0.86, 0.72); fin.position.set(0, 1.86, -4.92); fin.rotation.x = 0.34; g.add(fin);
  const stabilizer = new THREE.Mesh(G.box, bodyMat); stabilizer.scale.set(1.2, 0.06, 0.4); stabilizer.position.set(0, 1.42, -4.6); g.add(stabilizer);
  const tailRotor = new THREE.Group(); tailRotor.position.set(0.16, 1.76, -5.02); g.add(tailRotor);
  for(let i=0;i<2;i++){ const bl = new THREE.Mesh(G.box, darkMat); bl.scale.set(0.03, 0.66, 0.08); bl.rotation.x = i*Math.PI/2; bl.rotation.z = 0.2; tailRotor.add(bl); }
  const tailDisc = new THREE.Mesh(G.cyl, new THREE.MeshBasicMaterial({color:0xcfe6ff, transparent:true, opacity:0.16, depthWrite:false, fog:false})); tailDisc.scale.set(0.36, 0.01, 0.36); tailDisc.rotation.z = Math.PI/2; tailDisc.position.set(0.16, 1.76, -5.02); g.add(tailDisc);
  // 스키드 (착륙 발) — 스트럿 상단은 하부 동체(y 0.68)에 접속
  for(const s of [-1, 1]){
    const skid = new THREE.Mesh(G.cyl, darkMat); skid.scale.set(0.055, 2.5, 0.055); skid.rotation.x = Math.PI/2; skid.position.set(s*0.82, 0.14, 0.1); g.add(skid);
    const skidTip = new THREE.Mesh(G.sphereLo, darkMat); skidTip.scale.set(0.08, 0.08, 0.12); skidTip.position.set(s*0.82, 0.2, 1.38); g.add(skidTip);
    for(const z of [-0.6, 0.8]){ const strut = new THREE.Mesh(G.cyl, darkMat); strut.scale.set(0.04, 0.52, 0.04); strut.position.set(s*0.7, 0.42, z); strut.rotation.z = s*0.28; g.add(strut); }
  }
  // 메인 로터 (마스트 + 4블레이드 + 회전 디스크) — 마스트 하단이 캐노피 지붕(y 1.95)에 접속
  const mast = new THREE.Mesh(G.cyl, darkMat); mast.scale.set(0.1, 0.44, 0.1); mast.position.set(0, 2.17, 0.05); g.add(mast);
  const hub = new THREE.Mesh(G.cyl, accentMat); hub.scale.set(0.22, 0.1, 0.22); hub.position.set(0, 2.42, 0.05); g.add(hub);
  const mainRotor = new THREE.Group(); mainRotor.position.set(0, 2.45, 0.05); g.add(mainRotor);
  for(let i=0;i<4;i++){
    const arm = new THREE.Group(); arm.rotation.y = i*Math.PI/2; mainRotor.add(arm);
    const bl = new THREE.Mesh(G.box, darkMat); bl.scale.set(0.24, 0.035, 5.4); bl.position.set(0, 0, 2.7); bl.rotation.x = 0.04; arm.add(bl);
    const tip = new THREE.Mesh(G.box, accentMat); tip.scale.set(0.24, 0.04, 0.3); tip.position.set(0, 0, 5.35); arm.add(tip);
  }
  const rotorDisc = new THREE.Mesh(G.ring, new THREE.MeshBasicMaterial({color:0xcfe6ff, transparent:true, opacity:0.14, depthWrite:false, side:THREE.DoubleSide, fog:false, blending:THREE.AdditiveBlending}));
  rotorDisc.rotation.x = -Math.PI/2; rotorDisc.scale.set(5.6, 5.6, 1); rotorDisc.position.set(0, 2.47, 0.05); g.add(rotorDisc);
  // 항공등 (좌 적 · 우 녹 · 꼬리 스트로브) + 서치라이트 — 항공등은 후방 동체 측면(y 1.20 · z -0.85)
  const navL = new THREE.Mesh(G.sphereLo, new THREE.MeshBasicMaterial({color:0xff3b3b, fog:false})); navL.scale.setScalar(0.09); navL.position.set(-0.885, 1.20, -0.85); g.add(navL);
  const navR = new THREE.Mesh(G.sphereLo, new THREE.MeshBasicMaterial({color:0x3bff6b, fog:false})); navR.scale.setScalar(0.09); navR.position.set(0.885, 1.20, -0.85); g.add(navR);
  const navLg = SR.glowSprite(T.glow('#ff3b3b'), 0xff3b3b, 0.8, 0.9); navLg.position.copy(navL.position); g.add(navLg);
  const navRg = SR.glowSprite(T.glow('#3bff6b'), 0x3bff6b, 0.8, 0.9); navRg.position.copy(navR.position); g.add(navRg);
  const tailMat = new THREE.MeshBasicMaterial({color:0xffffff, fog:false});
  const strobe = new THREE.Mesh(G.sphereLo, tailMat); strobe.scale.setScalar(0.1); strobe.position.set(0, 2.3, -4.95); g.add(strobe);
  const tailGlow = SR.glowSprite(T.glow('#ffffff'), 0xffffff, 1.0, 0.75); tailGlow.position.copy(strobe.position); g.add(tailGlow);
  const landingMat = new THREE.MeshBasicMaterial({color:0xfff2c8, fog:false});
  for(const s of [-1, 1]){ const lg = new THREE.Mesh(G.sphereLo, landingMat); lg.scale.setScalar(0.085); lg.position.set(s*0.325, 0.70, 1.72); g.add(lg); }
  const spot = new THREE.SpotLight(0xfff0cf, 2.8, 70, 0.6, 0.65, 1.2); spot.position.set(0, 0.60, 1.65);
  const st = new THREE.Object3D(); st.position.set(0, -9, 16); g.add(st); spot.target = st; g.add(spot);
  const searchPool = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:T.pool('#fff0c8'), color:0xfff0c8, transparent:true, opacity:0.36, depthWrite:false, blending:THREE.AdditiveBlending, fog:false}));
  searchPool.rotation.x = -Math.PI/2; searchPool.scale.set(8, 14, 1); searchPool.position.set(0, 0.05, 9); g.add(searchPool);
  // 조종사(2D 박스 라이더 · 3D 미로드 폴백용 — 평소 숨김)
  const rk = mkRiderCore('seat'); rk.rider.position.set(0, 0.72, 0.15); g.add(rk.rider);
  // 그림자 (비행 고도에 따라 지면에 남도록 updateFlight에서 위치·투명도 조정)
  const shadow = contactShadow(2.6, 4.4, 0.9); shadow.position.y = 0.04; g.add(shadow);
  const refs = { g:g, bodyMat:bodyMat, accentMat:accentMat, glassMat:glassMat, wheels:[], frontWheel:null, mainRotor:mainRotor, rotorDisc:rotorDisc, tailRotor:tailRotor, tailDisc:tailDisc,
    tailMat:tailMat, tailGlow:tailGlow, navLg:navLg, navRg:navRg, strobe:strobe, searchPool:searchPool, spot:spot, shadow:shadow, rider:rk.refs, isHeli:true,
    /* v80 — 캐노피·조종석 QA 훅 */ canopy:{ spec:CANOPY, glass:canopy, sill:sillRing, archF:archF, archR:archR, spine:spine },
    cockpit:{ floor:floorPlate, seatBase:seatBase, seatPan:seatPan, seatBack:seatBack, headrest:headrest, panelG:panelG, panel:panel, gauges:[gauge1, gauge2], radar:radar,
      centerConsole:centerConsole, cyclic:cyclic, cyclicGrip:cyclicGrip, collective:collective, collectiveKnob:collectiveKnob, consoleL:consoleL, consoleR:consoleR } };
  g.userData.refs = refs;
  SR.Actors.applyRiderOutfit(g, SR.DATA.defaultOutfit);
  return g;
};

/* ---------- 아파트 가구 (인형뽑기 경품) ---------- */
SR.Actors.buildFurniture = function(f, scale){
  const g = new THREE.Group(); const s = scale || 1; g.scale.setScalar(s);
  const col = new THREE.Color(f.color || '#ffffff').getHex();
  if(f.kind === 'neon'){
    const base = new THREE.Mesh(G.cyl, SR.mat(0x1a1c26)); base.scale.set(0.32, 0.08, 0.32); base.position.y = 0.04; g.add(base);
    const pole = new THREE.Mesh(G.cyl, SR.mat(0x2a2d3a)); pole.scale.set(0.035, 1.5, 0.035); pole.position.y = 0.78; g.add(pole);
    const ring = new THREE.Mesh(G.torus, new THREE.MeshBasicMaterial({color:0xff5c9a, fog:false})); ring.position.y = 1.55; ring.scale.set(0.32, 0.32, 0.18); g.add(ring);
    const ring2 = new THREE.Mesh(G.torus, new THREE.MeshBasicMaterial({color:0x5ce1e6, fog:false})); ring2.position.y = 1.55; ring2.rotation.x = Math.PI/2; ring2.scale.set(0.32, 0.32, 0.14); g.add(ring2);
    const gl = SR.glowSprite(T.glow('#ff7ec4'), 0xff7ec4, 1.9, 0.75); gl.position.y = 1.55; g.add(gl);
  } else if(f.kind === 'bear'){
    const br = SR.mat(col), brL = SR.mat(0xd9b58a);
    const b1 = new THREE.Mesh(G.sphereLo, br); b1.scale.setScalar(0.52); b1.position.y = 0.56; g.add(b1);
    const b2 = new THREE.Mesh(G.sphereLo, br); b2.scale.setScalar(0.40); b2.position.y = 1.26; g.add(b2);
    const sn = new THREE.Mesh(G.sphereLo, brL); sn.scale.set(0.2, 0.16, 0.16); sn.position.set(0, 1.2, 0.33); g.add(sn);
    for(const x of [-1, 1]){
      const ear = new THREE.Mesh(G.sphereLo, br); ear.scale.setScalar(0.14); ear.position.set(x*0.3, 1.62, 0); g.add(ear);
      const eye = new THREE.Mesh(G.sphereLo, SR.mat(0x15120f)); eye.scale.setScalar(0.045); eye.position.set(x*0.14, 1.36, 0.34); g.add(eye);
      const arm = new THREE.Mesh(G.sphereLo, br); arm.scale.set(0.18, 0.22, 0.2); arm.position.set(x*0.5, 0.95, 0.1); g.add(arm);
      const leg = new THREE.Mesh(G.sphereLo, br); leg.scale.set(0.2, 0.18, 0.26); leg.position.set(x*0.3, 0.18, 0.35); g.add(leg);
    }
  } else if(f.kind === 'rug'){
    const m = new THREE.MeshBasicMaterial({map:T.pool('#6c7cff'), color:0x6c7cff, transparent:true, opacity:0.75, depthWrite:false, fog:false});
    const r = new THREE.Mesh(G.plane, m); r.rotation.x = -Math.PI/2; r.position.y = 0.025; r.scale.set(3.0, 2.2, 1); g.add(r);
    for(let i=0;i<10;i++){ const st = new THREE.Mesh(G.octa, new THREE.MeshBasicMaterial({color:i%2?0xffe066:0xffffff, fog:false})); st.scale.setScalar(0.06); st.position.set(-1.2 + (i*0.47)%2.4, 0.03, -0.8 + ((i*0.71)%1.6)); st.rotation.x = -Math.PI/2; g.add(st); }
  } else if(f.kind === 'plant'){
    const pot = new THREE.Mesh(G.cyl, SR.mat(0x8a5a3a)); pot.scale.set(0.3, 0.42, 0.3); pot.position.y = 0.21; g.add(pot);
    const stem = new THREE.Mesh(G.cyl, SR.mat(0x2a5a3a)); stem.scale.set(0.05, 0.9, 0.05); stem.position.y = 0.8; g.add(stem);
    for(let i=0;i<6;i++){
      const leaf = new THREE.Mesh(G.sphereLo, SR.mat(i%2?0x2f9e6a:0x3fc27a)); const a = i*1.05;
      leaf.scale.set(0.42, 0.06, 0.22); leaf.position.set(Math.cos(a)*0.3, 0.85 + i*0.12, Math.sin(a)*0.3); leaf.rotation.y = -a; leaf.rotation.z = 0.4; g.add(leaf);
    }
  } else if(f.kind === 'chair'){
    const red = SR.mat(0xe63946), dark = SR.mat(0x15161c);
    const base = new THREE.Mesh(G.cyl, dark); base.scale.set(0.34, 0.06, 0.34); base.position.y = 0.05; g.add(base);
    const post = new THREE.Mesh(G.cyl, SR.mat(0x2a2d3a)); post.scale.set(0.06, 0.42, 0.06); post.position.y = 0.3; g.add(post);
    const seat = new THREE.Mesh(G.box, red); seat.scale.set(0.58, 0.14, 0.58); seat.position.y = 0.58; g.add(seat);
    const back = new THREE.Mesh(G.box, red); back.scale.set(0.54, 0.82, 0.14); back.position.set(0, 1.04, -0.26); back.rotation.x = -0.1; g.add(back);
    for(const x of [-1, 1]){ const arm = new THREE.Mesh(G.box, dark); arm.scale.set(0.08, 0.1, 0.5); arm.position.set(x*0.33, 0.82, 0); g.add(arm); }
  } else if(f.kind === 'juke'){
    const cab = new THREE.Mesh(G.box, SR.mat(0x3a1f14)); cab.scale.set(0.85, 1.15, 0.5); cab.position.y = 0.6; g.add(cab);
    const arch = new THREE.Mesh(G.torus, new THREE.MeshBasicMaterial({color:0xffb454, fog:false})); arch.position.set(0, 1.25, 0.1); arch.scale.set(0.34, 0.34, 0.2); g.add(arch);
    for(let i=0;i<3;i++){ const strip = new THREE.Mesh(G.box, new THREE.MeshBasicMaterial({color:[0xff5c9a, 0x5ce1e6, 0xffe066][i], fog:false})); strip.scale.set(0.62, 0.07, 0.03); strip.position.set(0, 0.88 - i*0.2, 0.26); g.add(strip); }
    const gl = SR.glowSprite(T.glow('#ffb454'), 0xffb454, 1.6, 0.55); gl.position.set(0, 1.0, 0.35); g.add(gl);
  }
  return g;
};

/* ============================================================
   v38 — 전 구역 공용 고퀄 2.5D 아바타 (거리 라이더 · 실내 도보 · 옷장/소개팅 공유)
   · sr3d.avatar v1 상태의 단일 소스(SR.Avatar.state === dating.js AV)
   · 텍스처 캐시 공유(sRGB · LinearFilter · 밉맵 off) — dating.js 라운지/1:1 빌보드와 동일
   · 빌보드 스프라이트: 캔버스 종횡비 그대로(여 0.75 / 남 0.383 · 찌그러짐 0) · 발끝 y 정렬
   ============================================================ */
SR.Avatar = (function(){
  const SHOP = (SR.DATA && SR.DATA.avatarShop) || { v:1, default:{ f:'female_base', m:'male_base' }, canvas:{}, items:[] };
  const ITEMS = Array.isArray(SHOP.items) ? SHOP.items : [];
  const state = { v:1, owned:[], equipped:{ f:'', m:'' }, updatedAt:0 };
  function item(id){ for(let i=0;i<ITEMS.length;i++){ if(ITEMS[i].id === id) return ITEMS[i]; } return null; }
  function defaultId(g){ g = g === 'f' ? 'f' : 'm'; return (SHOP['default'] && SHOP['default'][g]) || (g === 'f' ? 'female_base' : 'male_base'); }
  function fileUrl(id){ const it = item(id); return it ? ('assets/avatars/' + it.file) : ''; }
  function itemByUrl(url){ const s = String(url || ''); if(!s) return null; for(let i=0;i<ITEMS.length;i++){ if(s.slice(-ITEMS[i].file.length) === ITEMS[i].file) return ITEMS[i]; } return null; }
  function owned(id){ return state.owned.indexOf(id) >= 0; }
  function equippedId(g){
    g = g === 'f' ? 'f' : 'm';
    const it = item(state.equipped && state.equipped[g]);
    if(it && it.g === g && owned(it.id)) return it.id;
    return defaultId(g);
  }
  function norm(raw){
    const o = { v:1, owned:[], equipped:{ f:'', m:'' }, updatedAt:0 };
    const add = (id)=>{ const it = item(id); if(it && o.owned.indexOf(id) < 0) o.owned.push(id); };
    add(defaultId('f')); add(defaultId('m'));
    if(raw && typeof raw === 'object' && Number(raw.v) === 1){
      if(Array.isArray(raw.owned)) for(const id of raw.owned) add(id);
      const eq = raw.equipped || {};
      for(const g of ['f', 'm']){
        const it = item(eq[g]);
        if(it && it.g === g && o.owned.indexOf(it.id) >= 0) o.equipped[g] = it.id;
      }
      o.updatedAt = Number(raw.updatedAt) || 0;
    }
    if(!o.equipped.f) o.equipped.f = defaultId('f');
    if(!o.equipped.m) o.equipped.m = defaultId('m');
    return o;
  }
  function load(){
    let raw = null; try{ raw = SR.store.get('avatar', null); }catch(e){}
    Object.assign(state, norm(raw));
    return state;
  }
  function save(){
    state.updatedAt = Date.now();
    try{ SR.store.set('avatar', state); }catch(e){}
    return state;
  }
  /* 종횡비 유지 스프라이트 치수 — 발끝이 부모 y=anchor, 보이는 키 targetH */
  function dims(g, targetH){
    g = g === 'm' ? 'm' : 'f';
    const cv = (SHOP.canvas && SHOP.canvas[g]) || (g === 'm' ? { w:276, h:720, headTopY:6, feetY:712 } : { w:540, h:720, headTopY:66, feetY:692 });
    const figH = Math.max(1, cv.feetY - cv.headTopY);
    const th = Number(targetH) || 1.72;
    const sh = th * cv.h / figH;
    const sw = sh * cv.w / cv.h;
    const bottom = -(cv.h - cv.feetY) / cv.h * sh;
    return { w: sw, h: sh, cy: bottom + sh / 2, top: bottom + sh, bottom: bottom, aspect: cv.w / cv.h };
  }
  /* 공용 아바타 텍스처 캐시(같은 파일 1회 로드 · sRGB · 밉맵 off) */
  const TEX = {};
  function getTex(url, cb){
    if(!url || !window.THREE) return;
    let e = TEX[url];
    if(!e){
      e = TEX[url] = { tex:null, failed:false, cbs:[] };
      try{
        new THREE.TextureLoader().load(url, (tx)=>{
          tx.encoding = THREE.sRGBEncoding; tx.minFilter = THREE.LinearFilter; tx.generateMipmaps = false;
          e.tex = tx; const cbs = e.cbs; e.cbs = [];
          for(const f of cbs){ try{ f(tx); }catch(err){} }
        }, undefined, ()=>{ e.failed = true; e.cbs = []; });
      }catch(err){ e.failed = true; }
    }
    if(e.tex) cb(e.tex);
    else if(!e.failed) e.cbs.push(cb);
  }
  /* 호스트(메인 게임) 연결 — G.gender ↔ 'f'/'m' · 변경 시 전 구역 반영 */
  const host = { gender:null, setGender:null };
  const listeners = [];
  function bindHost(h){ if(!h) return; if(typeof h.gender === 'function') host.gender = h.gender; if(typeof h.setGender === 'function') host.setGender = h.setGender; }
  function activeGender(){ try{ return (host.gender && host.gender() === 'f') ? 'f' : 'm'; }catch(e){ return 'm'; } }
  function setHostGender(g){
    g = g === 'f' ? 'f' : 'm';
    if(host.setGender){ try{ host.setGender(g); }catch(e){} }
    notify();
  }
  function myId(g){ return equippedId(g || activeGender()); }
  function myUrl(g){ return fileUrl(equippedId(g || activeGender())); }
  function onChange(fn){ if(typeof fn === 'function' && listeners.indexOf(fn) < 0) listeners.push(fn); }
  function notify(){ for(let i=0;i<listeners.length;i++){ try{ listeners[i](); }catch(e){} } }
  /* 빌보드 스프라이트 — 카메라 방향 자동 회전 · depthWrite off · 공용 텍스처 캐시 */
  function makeSprite(){
    const mat = new THREE.SpriteMaterial({ transparent:true, depthWrite:false, fog:false, toneMapped:false, alphaTest:0.01, opacity:0 });
    const sp = new THREE.Sprite(mat);
    sp.renderOrder = 3;
    sp.userData.av = { init:false, g:'f', h:1.72, x:0, y:0, z:0, url:'', cy:0, w:0.5, hh:1.72, flip:1, baseScale:1 };
    return sp;
  }
  /* opts: { g, h, x, y(발끝 높이), z, url } — 종횡비 유지 · 발끝 정렬 · 텍스처 교체(캐시 공유) */
  function applySprite(sp, opts){
    if(!sp || !sp.userData || !sp.userData.av) return null;
    const ud = sp.userData.av;
    const g = opts.g === 'f' ? 'f' : 'm';
    const h = Number(opts.h) || ud.h || 1.72;
    const dm = dims(g, h);
    ud.init = true; ud.g = g; ud.h = h;
    ud.x = Number(opts.x) || 0; ud.y = Number(opts.y) || 0; ud.z = Number(opts.z) || 0;
    ud.cy = dm.cy; ud.w = dm.w; ud.hh = dm.h;
    sp.scale.set(dm.w * (ud.flip || 1), dm.h, 1);
    sp.position.set(ud.x, ud.y + ud.cy, ud.z);
    const url = opts.url || fileUrl(equippedId(g));
    if(url && url !== ud.url){
      ud.url = url;
      getTex(url, (tx)=>{
        if(ud.url !== url) return;
        sp.material.map = tx;
        sp.material.opacity = 1;
        sp.material.needsUpdate = true;
      });
    }
    return dm;
  }
  /* 이미 붙은 anchor 유지 · 활성 성별/착용으로 갱신 */
  function refreshSprite(sp){
    if(!sp || !sp.userData || !sp.userData.av || !sp.userData.av.init) return;
    const ud = sp.userData.av;
    applySprite(sp, { g: activeGender(), h: ud.h, x: ud.x, y: ud.y, z: ud.z });
  }
  load();
  return { SHOP:SHOP, items:ITEMS, state:state, item:item, defaultId:defaultId, fileUrl:fileUrl, itemByUrl:itemByUrl,
    owned:owned, equippedId:equippedId, norm:norm, load:load, save:save, dims:dims, getTex:getTex,
    bindHost:bindHost, activeGender:activeGender, setHostGender:setHostGender, myId:myId, myUrl:myUrl,
    onChange:onChange, notify:notify, makeSprite:makeSprite, applySprite:applySprite, refreshSprite:refreshSprite };
})();

/* ============================================================
   v43 — Mixamo 리깅 GLB 4종 모션 아바타 (Idle · Walking · Running · Sitting)
   · 여 female_rigged.glb (33본 · 3.03MB) / 남 male_rigged.glb (65본 · 2.55MB) · 28k tris · 1024² PNG
   · GLTFLoader(r147) 로 성별별 1회 비동기 로드 + 캐시
     - 플레이어 본인(charG · direct)은 로드된 인스턴스를 그대로 사용 (가장 가볍고 빠름)
     - 탈것 라이더 · 와인바 라운지 · 1:1 테이블 등 추가 인스턴스는 SkeletonUtils 없이
       수동 스킨 클론(cloneRigged) — 본 이름 유지 + rest 스냅샷 복원 + 새 Skeleton(boneInverses 공유)
   · AnimationMixer 상태별 크로스페이드(0.18~0.22s) · SkinnedMesh frustumCulled=false
   · GLB 좌표: Y-up · 정면 +Z · 발바닥 y=0 · 키 1.70m (인스턴스별 h 로 스케일)
   · 리깅 GLB 로드 실패 → 정적 opt GLB 폴백 → 그것도 실패 시 호스트가 2.5D 스프라이트 폴백
   ============================================================ */
SR.Avatar3D = (function(){
  const FILES = { f:'assets/avatars3d/female_rigged.glb', m:'assets/avatars3d/male_rigged.glb' };
  /* v64 — 3D 의상 GLB 스왑 (Mixamo 리깅 4모션 · 여 33본 · 28k tris · 1.70m · 1024² PNG)
     새 코디 GLB가 완성될 때마다 이 맵에 1줄씩 추가하면(OUTFIT_GENDER 포함) 자동 확장된다
     v67 — 2번째 3D 의상 여성 코디 레드 새틴 드레스(41본 · 28k tris · 4모션) 추가
     v68 — 3번째 3D 의상 남성 코디 네이비 더블수트(65본 · 27,999 tris · 4모션 · 왼팔 주머니 고정 리그) 추가 */
  const OUTFIT_FILES = {
    female_outfit_black:'assets/avatars3d/female_outfit_black_rigged.glb',
    female_outfit_red_dress:'assets/avatars3d/female_outfit_red_dress_rigged.glb',
    male_outfit_navy_suit:'assets/avatars3d/male_outfit_navy_suit_rigged.glb'
  };
  const OUTFIT_GENDER = { female_outfit_black:'f', female_outfit_red_dress:'f', male_outfit_navy_suit:'m' };
  const FALLBACK = { f:'assets/models/female_opt.glb', m:'assets/models/male_opt.glb' };
  const MODEL_H = 1.70;
  const CLIP_NAMES = ['Idle', 'Walking', 'Running', 'Sitting'];
  const FADE = 0.20;
  function newModel(key){ return { key:key, state:'idle', root:null, rest:null, clips:[], clipMap:{}, cbs:[], err:'', tris:0, skinned:0, bones:0, fallback:false, directUsed:null }; }
  const models = { f:newModel('f'), m:newModel('m') };
  for(const id in OUTFIT_FILES) models[id] = newModel(id);
  function normG(g){ return g === 'f' ? 'f' : 'm'; }
  function isOutfitId(id){ return !!(id && OUTFIT_FILES[id]); }
  function outfitGender(id){ return (OUTFIT_GENDER[id] === 'm') ? 'm' : 'f'; }
  /* 의상별 GLB URL — 기본 여/남은 female_rigged/male_rigged · female_outfit_black 장착 시 코디 GLB로 진짜 모델 교체 */
  function urlFor(g, outfitId){
    g = normG(g);
    if(isOutfitId(outfitId) && outfitGender(outfitId) === g) return OUTFIT_FILES[outfitId];
    return FILES[g];
  }
  function outfitFile(id){ return isOutfitId(id) ? OUTFIT_FILES[id] : ''; }
  /* 인스턴스가 지금 사용할 모델 키 — 실패한 의상 GLB는 조용히 기본 성별 모델로 폴백 */
  function modelKeyFor(g, outfitId){
    g = normG(g);
    if(isOutfitId(outfitId) && outfitGender(outfitId) === g && models[outfitId] && models[outfitId].state !== 'failed') return outfitId;
    return g;
  }
  const instances = [];
  let loader = null;
  function getLoader(){
    if(loader) return loader;
    if(!(window.THREE && THREE.GLTFLoader)) return null;
    try{ loader = new THREE.GLTFLoader(); }catch(e){ loader = null; }
    return loader;
  }
  function failModel(key, err){
    const m = models[key]; if(!m) return;
    m.state = 'failed'; m.err = err || 'load'; m.cbs = [];
    const isBase = (key === 'f' || key === 'm');
    for(let i=0;i<instances.length;i++){
      const it = instances[i];
      if(isBase){
        if(it._mk === key && it.g === key && !it.mesh) it.failed = true;
      } else if(it._mk === key){
        /* v64 — 의상 GLB 로드 실패 → 기본 성별 리깅 모델로 자동 폴백 (아바타 깨짐 0) */
        unmount(it); it.failed = false; build(it);
      }
    }
  }
  function countTris(root){
    let n = 0;
    try{ root.traverse(function(o){ if(o.isMesh && o.geometry){ const g = o.geometry; n += g.index ? Math.floor(g.index.count / 3) : Math.floor((g.attributes.position ? g.attributes.position.count : 0) / 3); } }); }catch(e){}
    return n;
  }
  function loadModel(key, cb){
    if(key !== 'f' && key !== 'm' && !isOutfitId(key)) key = 'f';
    const m = models[key]; if(!m) return;
    if(m.state === 'ready'){ if(cb) cb(m.root); return; }
    if(m.state === 'failed') return;
    if(cb) m.cbs.push(cb);
    if(m.state === 'loading') return;
    const L = getLoader();
    if(!L){ failModel(key, 'no-loader'); return; }
    m.state = 'loading';
    const isBase = (key === 'f' || key === 'm');
    const src = isBase ? FILES[key] : OUTFIT_FILES[key];
    const tryFallback = function(){
      if(!isBase || m.fallback){ failModel(key, 'load'); return; }   // v64 — 의상 GLB 실패는 기본 성별 리깅 모델 폴백(인스턴스 재빌드)
      m.fallback = true;
      try{
        L.load(FALLBACK[key], function(gltf){ prepareModel(key, gltf, true); }, undefined, function(){ failModel(key, 'load'); });
      }catch(e){ failModel(key, 'throw'); }
    };
    try{
      L.load(src, function(gltf){ prepareModel(key, gltf, false); }, undefined, tryFallback);
    }catch(e){ tryFallback(); }
  }
  /* v64 — 의상 GLB 지연 로드(lazy): female_outfit_black 착용 시에만 호출 → 기본 진입 시 초기 로딩 부담 0 */
  function loadOutfit(id, cb){
    if(!isOutfitId(id)) return false;
    loadModel(id, cb);
    return true;
  }
  function prepareModel(key, gltf, isFallback){
    const m = models[key];
    const root = gltf && (gltf.scene || (gltf.scenes && gltf.scenes[0]));
    if(!root){ failModel(key, 'empty'); return; }
    let skinned = 0;
    root.traverse(function(o){
      if(!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for(let i=0;i<mats.length;i++){
        const mt = mats[i]; if(!mt) continue;
        mt.metalness = 0; mt.roughness = 0.85; mt.side = THREE.FrontSide;   // PBR 색감 유지 · 단면 메시 정면 렌더
        if(mt.map){ mt.map.encoding = THREE.sRGBEncoding; mt.map.anisotropy = 1; }
        mt.needsUpdate = true;
      }
      if(o.isSkinnedMesh){ skinned++; o.frustumCulled = false; }           // 스키닝 애니메이션으로 바운드가 변해도 절대 컷아웃 안 되게
      else o.frustumCulled = true;
    });
    try{ root.updateMatrixWorld(true); }catch(e){}
    const rest = [];
    root.traverse(function(o){ rest.push({ p:o.position.clone(), q:o.quaternion.clone(), s:o.scale.clone() }); });
    const clips = (!isFallback && gltf.animations) ? gltf.animations.slice() : [];
    const clipMap = {};
    for(let i=0;i<clips.length;i++){ if(clips[i] && clips[i].name) clipMap[clips[i].name] = clips[i]; }
    let bones = 0;
    root.traverse(function(o){ if(o.isSkinnedMesh && o.skeleton && o.skeleton.bones) bones = Math.max(bones, o.skeleton.bones.length); });
    m.root = root; m.rest = rest; m.clips = clips; m.clipMap = clipMap;
    m.skinned = skinned; m.bones = bones; m.tris = countTris(root);
    m.fallback = !!isFallback; m.err = ''; m.state = 'ready';
    const cbs = m.cbs; m.cbs = [];
    for(let i=0;i<cbs.length;i++){ try{ cbs[i](root); }catch(e){} }
  }
  function preload(){ loadModel('f'); loadModel('m'); }
  function modelReady(key){ return !!(models[key] && models[key].state === 'ready'); }
  /* SkeletonUtils 없이 — src→clone 노드 1:1 매핑으로 본(Skeleton) 재바인딩 + rest 스냅샷 복원 */
  function cloneRigged(m){
    const src = m.root; if(!src) return null;
    let c = null;
    try{ c = src.clone(true); }catch(e){ return null; }
    const sn = [], dn = [];
    src.traverse(function(o){ sn.push(o); });
    c.traverse(function(o){ dn.push(o); });
    const map = new Map();
    for(let i=0;i<sn.length;i++){ if(dn[i]) map.set(sn[i], dn[i]); }
    for(let i=0;i<dn.length;i++){
      const r = m.rest && m.rest[i], n = dn[i];
      if(r && n){ n.position.copy(r.p); n.quaternion.copy(r.q); n.scale.copy(r.s); }
    }
    for(let i=0;i<sn.length;i++){
      const s = sn[i], d = dn[i];
      if(!s || !d) continue;
      if(s.isSkinnedMesh && d.isSkinnedMesh && s.skeleton){
        try{
          const bones = s.skeleton.bones.map(function(b){ return map.get(b) || b; });
          d.skeleton = new THREE.Skeleton(bones, s.skeleton.boneInverses);
          d.skeleton.__v64clone = true;   // v64 — 교체 시 boneTexture WebGL 자원 정리 대상(공유 모델 루트는 제외)
          d.bindMode = s.bindMode || 'attached';
          d.bindMatrix.copy(s.bindMatrix);
          d.bindMatrixInverse.copy(s.bindMatrixInverse);
        }catch(e){}
      }
      if(d.isMesh) d.frustumCulled = d.isSkinnedMesh ? false : true;
    }
    c.position.set(0, 0, 0); c.quaternion.set(0, 0, 0, 1); c.scale.set(1, 1, 1);
    return c;
  }
  /* 인스턴스 — host(THREE.Object3D) 자식 Group. opts:{ g, h, x, y, z, ry, sprite, direct, onReady } */
  function make(host, opts){
    const o = opts || {};
    const group = new THREE.Group();
    group.name = 'avatar3d';
    group.visible = false;
    const inst = {
      isAvatar3D:true, host:host, group:group, g:(o.g === 'f' ? 'f' : 'm'), h:(Number(o.h) || 1.74),
      x:Number(o.x) || 0, y:Number(o.y) || 0, z:Number(o.z) || 0, ry:Number(o.ry) || 0,
      bobY:0, rotX:0, rotZ:0, ready:false, failed:false, mesh:null, anim:null, motion:'', direct:!!o.direct,
      sprite:o.sprite || null, visibleWant:false, onReady:o.onReady || null,
      outfit:(o.outfitId && OUTFIT_FILES[o.outfitId]) ? o.outfitId : '', _mk:null,   // v64 — 3D 의상 GLB 스왑(요청 id · 현재 모델 키)
      ride:null, _bones:null, _bonesMesh:null   // v52 — 스쿠터 핸들 그립 라이딩 IK 설정 / 본 이름 캐시
    };
    group.position.set(inst.x, inst.y, inst.z);
    group.rotation.y = inst.ry;
    host.add(group);
    instances.push(inst);
    build(inst);
    return inst;
  }
  function build(inst){
    const mk = modelKeyFor(inst.g, inst.outfit);
    inst._mk = mk;
    const m = models[mk];
    if(m.state === 'failed'){ inst.failed = true; return; }
    if(m.state === 'ready'){ mount(inst, m); return; }
    if(m.state === 'idle') loadModel(mk);
    m.cbs.push(function(){ if(!inst.dead && inst._mk === mk && !inst.mesh && models[mk].state === 'ready') mount(inst, models[mk]); });
  }
  function unmount(inst){
    stopAnim(inst);
    if(inst.mesh){
      /* v64 — 수동 클론의 스켈레톤 boneTexture(DataTexture)를 반환 → 의상왕복 스왑 시 WebGL 텍스처 누수 0 */
      try{ inst.mesh.traverse(function(o){ if(o.isSkinnedMesh && o.skeleton && o.skeleton.__v64clone && o.skeleton.dispose){ o.skeleton.dispose(); } }); }catch(e){}
      try{ inst.group.remove(inst.mesh); }catch(e){}
      const mm = models[inst._mk];
      if(mm && mm.root === inst.mesh && mm.directUsed === inst) mm.directUsed = null;
      inst.mesh = null;
    }
    inst.ready = false;
    inst.motion = '';
    inst._bones = null; inst._bonesMesh = null;
  }
  function mount(inst, m){
    if(inst.mesh) unmount(inst);
    let c = null;
    if(inst.direct && !m.directUsed){ c = m.root; m.directUsed = inst; }
    else c = cloneRigged(m);
    if(!c){ inst.failed = true; return; }
    c.position.set(0, 0, 0);
    if(c.rotation) c.rotation.set(0, 0, 0);
    c.scale.setScalar(inst.h / MODEL_H);
    inst.mesh = c;
    inst.group.add(c);
    inst.ready = true; inst.failed = false;
    setupAnimator(inst, m);
    applyPose(inst);
    inst.group.visible = !!inst.visibleWant;
    if(inst.sprite){ try{ inst.sprite.visible = false; }catch(e){} }   // 3D 준비 완료 → 2.5D 빌보드 숨김
    if(typeof inst.onReady === 'function'){ try{ inst.onReady(inst); }catch(e){} }
  }
  /* ---------- AnimationMixer 컨트롤러 ---------- */
  function defaultTimeScale(key){
    if(key === 'Walking') return 1.45;   // 1.167s 사이클 × 1.45 ≈ 활기찬 보행 (30fps 36f)
    if(key === 'Running') return 1.35;   // 0.6s 사이클 × 1.35 ≈ 전력 질주
    return 1;
  }
  function setupAnimator(inst, m){
    stopAnim(inst);
    inst.motion = 'static';
    if(!m.clips || !m.clips.length) return;
    try{
      const mixer = new THREE.AnimationMixer(inst.mesh);
      const actions = {};
      for(let i=0;i<m.clips.length;i++){
        const clip = m.clips[i]; if(!clip || !clip.name) continue;
        const a = mixer.clipAction(clip);
        a.setLoop(THREE.LoopRepeat, Infinity);
        a.clampWhenFinished = false;
        actions[clip.name] = a;
      }
      inst.anim = { mixer:mixer, actions:actions, cur:'', fade:FADE };
      playClip(inst, 'Idle', 0, 1);
    }catch(e){ inst.anim = null; }
  }
  function stopAnim(inst){
    if(inst.anim){ try{ inst.anim.mixer.stopAllAction(); }catch(e){} }
    inst.anim = null;
  }
  function pickClip(A, name){
    if(!A) return null;
    const order = (name === 'Walking') ? ['Walking','Running','Idle'] :
                  (name === 'Running') ? ['Running','Walking','Idle'] :
                  (name === 'Sitting') ? ['Sitting','Idle'] : ['Idle'];
    for(let i=0;i<order.length;i++){ if(A.actions[order[i]]) return order[i]; }
    const keys = Object.keys(A.actions); return keys.length ? keys[0] : null;
  }
  function playClip(inst, name, fade, timeScale){
    const A = inst.anim; if(!A) return false;
    const key = pickClip(A, name); if(!key) return false;
    const next = A.actions[key];
    const ts = (timeScale != null) ? timeScale : defaultTimeScale(key);
    if(A.cur === key){
      try{ next.setEffectiveTimeScale(ts); }catch(e){}
      inst.motion = key;
      return true;
    }
    const prev = A.cur ? A.actions[A.cur] : null;
    const f = (fade == null) ? A.fade : Math.max(0, Number(fade) || 0);
    try{
      if(prev && f > 0) prev.fadeOut(f);
      else if(prev) prev.stop();
      next.reset();
      next.setEffectiveTimeScale(ts);
      next.setEffectiveWeight(1);
      next.enabled = true;
      if(f > 0) next.fadeIn(f);
      next.play();
    }catch(e){ return false; }
    A.cur = key; inst.motion = key;
    return true;
  }
  function setMotion(inst, name, opts){
    if(!inst || !inst.anim || !inst.ready) return false;
    const o = opts || {};
    return playClip(inst, name || 'Idle', (o.fade != null ? o.fade : FADE), (o.timeScale != null ? o.timeScale : null));
  }
  /* 한 프레임에 한 번 — 보이는 인스턴스만 AnimationMixer.update (dt 0.05 상한) */
  function tick(dt){
    const d = Math.min(0.05, Math.max(0, Number(dt) || 0));
    if(!(d > 0)) return;
    for(let i=0;i<instances.length;i++){
      const it = instances[i];
      if(!it.ready || !it.anim || !it.mesh) continue;
      if(!it.visibleWant) continue;
      if(it.host && it.host.visible === false) continue;
      try{ it.anim.mixer.update(d); }catch(e){}
      if(it.ride && it.mesh){ try{ applyRideIK(it); }catch(e){} }   // v52 — 스쿠터 탑승(Sitting) 시 핸들 그립 IK (post-update)
    }
  }
  /* ---------- v52 — 스쿠터 핸들 그립 라이딩 IK (여 33본 · 남 65본 공용 · post-update) ----------
     AnimationMixer.update 직후 같은 프레임에서만 보정(다음 프레임 update 가 다시 클립 포즈로 덮어씀)
     · 상체(Spine/Spine1/Spine2) 앞숙임 + Neck/Head 역보정
     · 양팔 2-bone IK: Arm(상박) → ForeArm(전박) → Hand(손목) 가 스쿠터 그립 앵커(steerG 자식)에 닿도록
       월드 좌표계에서 해석 · 조향각(steerG 회전)에 따라 그립 앵커가 움직이면 자동 추종
     · 스쿠터 인스턴스에만 setRideIK 로 연결 · 도보/백화점/식당/와인바 1:1 앉기에는 절대 적용 안 됨 */
  const _ik = { A:new THREE.Vector3(), E:new THREE.Vector3(), W:new THREE.Vector3(), T:new THREE.Vector3(), Ed:new THREE.Vector3(),
    gv:new THREE.Vector3(), dir:new THREE.Vector3(), pole:new THREE.Vector3(), tmp:new THREE.Vector3(),
    rightAxis:new THREE.Vector3(), u:new THREE.Vector3(), u2:new THREE.Vector3(),
    pq:new THREE.Quaternion(), iq:new THREE.Quaternion(), dq:new THREE.Quaternion(), tq:new THREE.Quaternion(), rq:new THREE.Quaternion() };
  function bonesOf(inst){
    if(inst._bones && inst._bonesMesh === inst.mesh) return inst._bones;
    const B = {};
    inst.mesh.traverse(function(o){ if(o.isBone){ const k = String(o.name || '').replace(/^mixamorig:?/, ''); if(k && !B[k]) B[k] = o; } });
    inst._bones = B; inst._bonesMesh = inst.mesh;
    return B;
  }
  function rotBoneWorld(bone, axis, angle){
    if(!bone || !bone.parent) return;
    bone.parent.getWorldQuaternion(_ik.pq);
    _ik.iq.copy(_ik.pq).invert();
    _ik.dq.setFromAxisAngle(axis, angle);
    _ik.tq.copy(_ik.iq).multiply(_ik.dq).multiply(_ik.pq);
    bone.quaternion.premultiply(_ik.tq);
  }
  function applyDeltaWorld(bone, deltaQ){
    if(!bone || !bone.parent) return;
    bone.parent.getWorldQuaternion(_ik.pq);
    _ik.iq.copy(_ik.pq).invert();
    _ik.tq.copy(_ik.iq).multiply(deltaQ).multiply(_ik.pq);
    bone.quaternion.premultiply(_ik.tq);
  }
  function solveArm(inst, B, upper, fore, hand, gripObj, sideSign, rootQ, wristPad){
    const bU = B[upper], bF = B[fore], bH = B[hand];
    if(!bU || !bF || !bH || !gripObj) return;
    bU.getWorldPosition(_ik.A); bF.getWorldPosition(_ik.E); bH.getWorldPosition(_ik.W);
    const L1 = _ik.A.distanceTo(_ik.E), L2 = _ik.E.distanceTo(_ik.W);
    if(!(L1 > 0.01) || !(L2 > 0.01)) return;
    gripObj.getWorldPosition(_ik.gv);
    // 손목(Hand 본 원점)은 그립 중심에서 어깨 쪽으로 wristPad 만큼 물러난 지점을 목표로 (손바닥이 그립을 감쌈)
    _ik.dir.subVectors(_ik.A, _ik.gv); const dl = _ik.dir.length() || 1; _ik.dir.multiplyScalar(1/dl);
    _ik.T.copy(_ik.gv).addScaledVector(_ik.dir, wristPad);
    const dRaw = _ik.A.distanceTo(_ik.T);
    const dMin = Math.abs(L1 - L2) + 0.02, dMax = L1 + L2 - 0.004;
    const d = Math.max(dMin, Math.min(dMax, dRaw));
    _ik.dir.subVectors(_ik.T, _ik.A).normalize();
    // 폴 벡터: 팔꿈치가 아래·바깥쪽(차체 축 기준)을 향하도록
    _ik.pole.set(0, -1, 0).applyQuaternion(rootQ).multiplyScalar(1.0);
    _ik.tmp.set(sideSign, 0, 0).applyQuaternion(rootQ); _ik.pole.addScaledVector(_ik.tmp, 0.30);
    _ik.tmp.set(0, 0, -1).applyQuaternion(rootQ); _ik.pole.addScaledVector(_ik.tmp, 0.10);
    _ik.tmp.copy(_ik.dir).multiplyScalar(_ik.pole.dot(_ik.dir)); _ik.pole.sub(_ik.tmp);
    if(_ik.pole.lengthSq() < 1e-6){ _ik.pole.set(0, -1, 0); _ik.tmp.copy(_ik.dir).multiplyScalar(_ik.pole.dot(_ik.dir)); _ik.pole.sub(_ik.tmp); }
    _ik.pole.normalize();
    const cosA = Math.max(-1, Math.min(1, (L1*L1 + d*d - L2*L2) / (2*L1*d)));
    const sinA = Math.sqrt(Math.max(0, 1 - cosA*cosA));
    _ik.Ed.copy(_ik.A).addScaledVector(_ik.dir, L1*cosA).addScaledVector(_ik.pole, L1*sinA);
    // 상박: 현재 팔꿈치 방향 → 목표 팔꿈치 방향
    _ik.u.subVectors(_ik.E, _ik.A).normalize();
    _ik.u2.subVectors(_ik.Ed, _ik.A).normalize();
    _ik.dq.setFromUnitVectors(_ik.u, _ik.u2);
    applyDeltaWorld(bU, _ik.dq);
    if(bU.updateWorldMatrix) bU.updateWorldMatrix(false, true); else inst.mesh.updateWorldMatrix(true, true);
    // 전박: 현재 손목 방향 → 목표(그립) 방향
    bF.getWorldPosition(_ik.E); bH.getWorldPosition(_ik.W);
    _ik.u.subVectors(_ik.W, _ik.E).normalize();
    _ik.u2.subVectors(_ik.T, _ik.E).normalize();
    _ik.dq.setFromUnitVectors(_ik.u, _ik.u2);
    applyDeltaWorld(bF, _ik.dq);
    if(bF.updateWorldMatrix) bF.updateWorldMatrix(false, true); else inst.mesh.updateWorldMatrix(true, true);
  }
  /* v64 — 양손이 그립 목표(r)에 닿기까지 모자라는 거리(월드 m) — 0이면 도달 가능 */
  function reachGap(B, cfg, wp){
    let need = 0;
    const sides = [['LeftArm', 'LeftForeArm', 'LeftHand', 'gripL'], ['RightArm', 'RightForeArm', 'RightHand', 'gripR']];
    for(let i=0;i<sides.length;i++){
      const bU = B[sides[i][0]], bF = B[sides[i][1]], bH = B[sides[i][2]], grip = cfg[sides[i][3]];
      if(!bU || !bF || !bH || !grip) continue;
      bU.getWorldPosition(_ik.A); bF.getWorldPosition(_ik.E); bH.getWorldPosition(_ik.W);
      const L1 = _ik.A.distanceTo(_ik.E), L2 = _ik.E.distanceTo(_ik.W);
      grip.getWorldPosition(_ik.gv);
      const dRaw = _ik.A.distanceTo(_ik.gv) - wp;   // 손목 목표까지 거리(그립에서 shoulder 쪽으로 wp)
      const dMax = L1 + L2 - 0.004;
      if(dRaw > dMax) need = Math.max(need, dRaw - dMax);
    }
    return need;
  }
  /* v67 — 한쪽 팔만의 부족 거리(월드 m) — 쇄골 전방 회전 보정을 좌/우 따로 멈추기 위해 */
  function sideReachGap(B, cfg, wp, keys){
    const bU = B[keys[0]], bF = B[keys[1]], bH = B[keys[2]], grip = cfg[keys[3]];
    if(!bU || !bF || !bH || !grip) return 0;
    bU.getWorldPosition(_ik.A); bF.getWorldPosition(_ik.E); bH.getWorldPosition(_ik.W);
    const L1 = _ik.A.distanceTo(_ik.E), L2 = _ik.E.distanceTo(_ik.W);
    grip.getWorldPosition(_ik.gv);
    const dRaw = _ik.A.distanceTo(_ik.gv) - wp, dMax = L1 + L2 - 0.004;
    return dRaw > dMax ? dRaw - dMax : 0;
  }
  function applyRideIK(inst){
    const cfg = inst.ride; if(!cfg || !cfg.root) return;
    if(inst.motion !== 'Sitting') return;
    const B = bonesOf(inst);
    if(!B.Hips || !B.Spine || !B.LeftArm || !B.RightArm) return;
    inst.mesh.updateWorldMatrix(true, true);
    cfg.root.getWorldQuaternion(_ik.rq);
    _ik.rightAxis.set(1, 0, 0).applyQuaternion(_ik.rq).normalize();   // 차체 +X(라이더 왼쪽) 축 — 앞숙임 피치 축
    const st = (Number(cfg.steer) || 0);                              // 조향각(좌·우) — 상체가 조향을 살짝 따라가 손 닿는 거리 유지
    const lean = ((cfg.lean == null) ? 0.38 : cfg.lean) + Math.abs(st) * 0.085;   // v53 — 조향 풀타임에서도 먼 쪽 손이 그립에 닿도록 추가 숙임 0.055→0.085
    rotBoneWorld(B.Spine,  _ik.rightAxis, lean * 0.30);
    rotBoneWorld(B.Spine1, _ik.rightAxis, lean * 0.35);
    rotBoneWorld(B.Spine2, _ik.rightAxis, lean * 0.35);
    inst.mesh.updateWorldMatrix(true, true);
    if(Math.abs(st) > 0.01){
      _ik.tmp.set(0, 1, 0).applyQuaternion(_ik.rq).normalize();        // 차체 상방축 — 조향 방향으로 상체 살짝 트위스트
      rotBoneWorld(B.Spine1, _ik.tmp, -st * 0.15);
      rotBoneWorld(B.Spine2, _ik.tmp, -st * 0.20);
      inst.mesh.updateWorldMatrix(true, true);
    }
    const navy = (inst.outfit === 'male_outfit_navy_suit' && inst._mk === 'male_outfit_navy_suit');
    if(B.Neck) rotBoneWorld(B.Neck, _ik.rightAxis, -lean * 0.42);
    if(B.Head) rotBoneWorld(B.Head, _ik.rightAxis, -lean * 0.42);
    if(Math.abs(st) > 0.01){ _ik.tmp.set(0, 1, 0).applyQuaternion(_ik.rq).normalize(); if(B.Head) rotBoneWorld(B.Head, _ik.tmp, st * 0.19); }
    inst.mesh.updateWorldMatrix(true, true);
    const wb = (cfg.wristPad == null) ? 0.052 : cfg.wristPad;
    const wp = (inst.g === 'f') ? ((cfg.wristPadF != null) ? cfg.wristPadF : wb) : ((cfg.wristPadM != null) ? cfg.wristPadM : wb);   // v53 — 여/남 실측 wristPad
    /* v64 — 3D 의상 GLB(female_outfit_black) 대응: 의상 리그는 기본 모델보다 팔이 약 2% 짧고 어깨가 약간 높다 →
       같은 lean 으로는 스쿠터에서 양손이 그립에 닿지 않는다(우측 6cm). 닿을 때까지 상체를 0.05rad 씩 추가로 숙여 자동 보정(최대 +0.30rad).
       기본 여/남 모델은 이 블록을 타지 않아 v52~v60 실측 수치 불변. */
    /* v68 — male_outfit_navy_suit(65본)은 왼팔이 주머니 포즈로 고정된 리그다 → 왼손에 그립 IK 를 걸면 소매·재킷이 찢어진다.
       전용 가드: 왼팔은 해석하지 않고(clamp) 주머니 자세를 그대로 유지 · 몸통 숙임 보정은 오른팔 도달 여유로만 판정 · 오른손만 그립 IK.
       기본 여/남·블랙·레드 모델은 navy=false → 기존 양팔 경로 그대로(무변). */
    if(inst.outfit && inst._mk === inst.outfit){
      for(let i=0;i<6;i++){
        let need = navy ? sideReachGap(B, cfg, wp, ['RightArm', 'RightForeArm', 'RightHand', 'gripR']) : reachGap(B, cfg, wp);
        if(need <= 0.002) break;
        rotBoneWorld(B.Spine,  _ik.rightAxis, 0.05 * 0.30);
        rotBoneWorld(B.Spine1, _ik.rightAxis, 0.05 * 0.35);
        rotBoneWorld(B.Spine2, _ik.rightAxis, 0.05 * 0.35);
        if(B.Neck) rotBoneWorld(B.Neck, _ik.rightAxis, -0.05 * 0.42);
        if(B.Head) rotBoneWorld(B.Head, _ik.rightAxis, -0.05 * 0.42);
        inst.mesh.updateWorldMatrix(true, true);
      }
      /* v67 — 41본 레드 새틴 드레스 리그: 상박이 0.235m(블랙 0.273m)로 짧고 어깨가 높아 추가 숙임(최대 +0.30rad)만으로는 스쿠터 그립에
         3.8cm 모자란다 → 남은 부족분만큼 쇄골(Shoulder)을 몸통 위축·전방축으로 어깨를 그립 쪽으로 내밀어 팔 길이를 확보(0.04rad씩 최대 14회).
         기본 여/남·블랙 모델은 위 루프에서 이미 reachGap ≤ 0.002 로 끝나 이 블록을 타지 않는다 */
      const shSides = [['LeftArm', 'LeftForeArm', 'LeftHand', 'gripL', 'LeftShoulder', -1], ['RightArm', 'RightForeArm', 'RightHand', 'gripR', 'RightShoulder', 1]];
      for(let s=0;s<shSides.length;s++){
        if(navy && s === 0) continue;   // v68 — navy 왼팔(주머니)은 쇄골 보정도 하지 않는다
        const sd = shSides[s], sb = B[sd[4]]; if(!sb) continue;
        for(let i=0;i<14;i++){
          if(sideReachGap(B, cfg, wp, sd) <= 0.001) break;
          _ik.tmp.set(0, 1, 0).applyQuaternion(_ik.rq).normalize();
          rotBoneWorld(sb, _ik.tmp, 0.04 * sd[5]);
          rotBoneWorld(sb, _ik.rightAxis, -0.015);
          inst.mesh.updateWorldMatrix(true, true);
        }
      }
    }
    if(!navy) solveArm(inst, B, 'LeftArm',  'LeftForeArm',  'LeftHand',  cfg.gripL,  1, _ik.rq, wp);   // v68 — navy 왼팔은 주머니 고정(그립 IK 생략)
    solveArm(inst, B, 'RightArm', 'RightForeArm', 'RightHand', cfg.gripR, -1, _ik.rq, wp);
    /* v54 — 바이크 무릎 벌림(legSpread): hip 관절에서 허벅지를 차체 상방축(Y) 둘레로 yaw → 무릎이 탱크 양옆을 감싸고
       정강이·부츠가 탱크/머플러를 뚫지 않는다 (발은 수평 유지 · 스쿠터는 legSpread 미지정 = 0 → 영향 0) */
    const sp = Number(cfg.legSpread) || 0;
    if(sp > 0.001 && B.LeftUpLeg && B.RightUpLeg){
      _ik.tmp.set(0, 1, 0).applyQuaternion(_ik.rq).normalize();
      rotBoneWorld(B.LeftUpLeg, _ik.tmp, sp);
      rotBoneWorld(B.RightUpLeg, _ik.tmp, -sp);
    }
  }
  function setRideIK(inst, cfg){ if(!inst) return; inst.ride = cfg || null; }
  function motionInfo(inst){
    const A = inst && inst.anim;
    const out = { ready:!!(inst && inst.ready), g: inst ? inst.g : null, outfit: inst ? (inst.outfit || '') : '', mk: inst ? (inst._mk || '') : '', motion: inst ? (inst.motion || '') : '', cur: A ? A.cur : '',
      time: A ? +A.mixer.time.toFixed(3) : 0, clips: A ? Object.keys(A.actions) : [], weights: {}, duration: 0 };
    if(!A) return out;
    for(const k in A.actions){
      try{ out.weights[k] = A.actions[k].isRunning() ? +A.actions[k].getEffectiveWeight().toFixed(3) : 0; }catch(e){}
    }
    try{ if(A.cur && A.actions[A.cur] && A.actions[A.cur].getClip) out.duration = +((A.actions[A.cur].getClip().duration) || 0).toFixed(3); }catch(e){}
    return out;
  }
  /* 본 월드 좌표 + 무릎 굴곡(도) — QA 실측용 */
  function boneInfo(inst){
    if(!inst || !inst.mesh) return null;
    const B = {};
    try{
      inst.mesh.updateWorldMatrix(true, true);
      inst.mesh.traverse(function(o){
        if(!o.isBone) return;
        const k = String(o.name || '').replace(/^mixamorig:?/, '');
        if(k) B[k] = o;
      });
    }catch(e){ return null; }
    const wp = function(b){ if(!b) return null; const v = new THREE.Vector3(); b.getWorldPosition(v); return [+v.x.toFixed(3), +v.y.toFixed(3), +v.z.toFixed(3)]; };
    const get = function(k){ return B[k] || null; };
    const kneeFlex = function(side){
      const hip = get(side + 'UpLeg'), knee = get(side + 'Leg'), ankle = get(side + 'Foot');
      if(!hip || !knee || !ankle) return null;
      const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
      hip.getWorldPosition(a); knee.getWorldPosition(b); ankle.getWorldPosition(c);
      const v1 = new THREE.Vector3().subVectors(a, b), v2 = new THREE.Vector3().subVectors(c, b);
      const ang = v1.angleTo(v2) * 180 / Math.PI;
      return +(180 - ang).toFixed(1);
    };
    return {
      hips: wp(get('Hips')), head: wp(get('Head')),
      leftUpLeg: wp(get('LeftUpLeg')), leftLeg: wp(get('LeftLeg')), leftFoot: wp(get('LeftFoot')),
      rightUpLeg: wp(get('RightUpLeg')), rightLeg: wp(get('RightLeg')), rightFoot: wp(get('RightFoot')),
      leftArm: wp(get('LeftArm')), leftForeArm: wp(get('LeftForeArm')), leftHand: wp(get('LeftHand')),
      rightArm: wp(get('RightArm')), rightForeArm: wp(get('RightForeArm')), rightHand: wp(get('RightHand')),
      leftKneeFlex: kneeFlex('Left'), rightKneeFlex: kneeFlex('Right')
    };
  }
  function setGender(inst, g){
    if(!inst) return;
    g = normG(g);
    if(inst.g === g) return;
    const want = modelKeyFor(g, inst.outfit);
    inst.g = g;
    if(inst._mk === want) return;                // 같은 GLB면 리빌드 없이 유지
    unmount(inst);
    inst.failed = false; inst.group.visible = false;
    build(inst);
  }
  /* v64 — 3D 의상 GLB 스왑: 로드 전엔 기존 모델 유지 → 준비되면 같은 인스턴스를 자동 교체(IK·AnimationMixer 재바인딩) */
  function setOutfit(inst, outfitId){
    if(!inst) return;
    const nid = (isOutfitId(outfitId) && outfitGender(outfitId) === inst.g) ? outfitId : '';
    if((inst.outfit || '') === nid) return;
    inst.outfit = nid;
    const want = modelKeyFor(inst.g, nid);
    if(inst._mk === want) return;
    if(!inst.mesh){ inst.failed = false; build(inst); return; }   // 기본 모델도 아직 로드 전이면 새 키로 바로 빌드
    const m = models[want];
    if(m.state === 'ready'){ unmount(inst); inst.failed = false; build(inst); return; }
    if(m.state === 'failed') return;                              // 실패한 의상 → 기본 모델 유지
    loadModel(want, function(){
      if(inst.dead || inst._mk === want) return;
      if(modelKeyFor(inst.g, inst.outfit) !== want) return;
      unmount(inst); inst.failed = false; build(inst);
    });
  }
  function setParams(inst, o){
    if(!inst || !o) return;
    if(o.g) setGender(inst, o.g);
    if(o.outfitId !== undefined) setOutfit(inst, o.outfitId);
    if(o.h != null) inst.h = Number(o.h) || inst.h;
    if(o.x != null) inst.x = Number(o.x) || 0;
    if(o.y != null) inst.y = Number(o.y) || 0;
    if(o.z != null) inst.z = Number(o.z) || 0;
    if(o.ry != null) inst.ry = Number(o.ry) || 0;
    if(inst.mesh) inst.mesh.scale.setScalar(inst.h / MODEL_H);
    applyPose(inst);
  }
  function setVisible(inst, v){
    if(!inst) return;
    inst.visibleWant = !!v;
    inst.group.visible = !!v && inst.ready;
  }
  function applyPose(inst){
    inst.group.position.set(inst.x, inst.y + (inst.bobY || 0), inst.z);
    inst.group.rotation.set(inst.rotX || 0, inst.ry || 0, inst.rotZ || 0);
  }
  function pose(inst, o){
    if(!inst || !o) return;
    if(o.bobY != null) inst.bobY = o.bobY;
    if(o.rotX != null) inst.rotX = o.rotX;
    if(o.rotZ != null) inst.rotZ = o.rotZ;
    applyPose(inst);
  }
  function dispose(inst){
    if(!inst) return;
    unmount(inst);
    try{ if(inst.group.parent) inst.group.parent.remove(inst.group); }catch(e){}
    const i = instances.indexOf(inst); if(i >= 0) instances.splice(i, 1);
    inst.mesh = null; inst.ready = false; inst.dead = true;
  }
  function status(){
    const md = (k)=>({ key:k, state:models[k].state, err:models[k].err, tris:models[k].tris, skinned:models[k].skinned, bones:models[k].bones, fallback:models[k].fallback,
      clips: models[k].clips.map(function(c){ return { name:c.name, duration:+c.duration.toFixed(3), tracks:c.tracks.length }; }) });
    const outfits = {}; for(const id in OUTFIT_FILES) outfits[id] = md(id);
    return { files:FILES, outfitFiles:OUTFIT_FILES, modelH:MODEL_H, clipNames:CLIP_NAMES, f:md('f'), m:md('m'), outfits:outfits,
      instances: instances.map(function(i){ const mi = motionInfo(i); return { g:i.g, outfit:i.outfit || '', mk:i._mk || '', h:i.h, direct:!!i.direct, ready:i.ready, failed:i.failed, visible:!!i.group.visible, want:!!i.visibleWant, hasMesh:!!i.mesh, motion:i.motion || '', cur:mi.cur, clips:mi.clips }; }) };
  }
  return { FILES:FILES, OUTFIT_FILES:OUTFIT_FILES, OUTFIT_GENDER:OUTFIT_GENDER, MODEL_H:MODEL_H, CLIP_NAMES:CLIP_NAMES, preload:preload, loadModel:loadModel, loadOutfit:loadOutfit, modelReady:modelReady,
    urlFor:urlFor, outfitFile:outfitFile, setOutfit:setOutfit,
    make:make, setGender:setGender, setParams:setParams, setVisible:setVisible, pose:pose, setMotion:setMotion, tick:tick,
    dispose:dispose, status:status, motionInfo:motionInfo, boneInfo:boneInfo, setRideIK:setRideIK };
})();

})();
