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

function boxTex(){
  const {c,x} = T.cnv(128,128);
  x.fillStyle='#d9d9d9'; x.fillRect(0,0,128,128);
  x.fillStyle='#ffffff'; x.fillRect(0,84,128,14);
  x.fillStyle='#262626'; x.font='900 34px '+U.KFONT; x.textAlign='center'; x.textBaseline='middle';
  x.fillText('서울배달', 64, 48);
  x.font='700 15px '+U.KFONT; x.fillText('Y PARTNERS', 64, 108);
  x.strokeStyle='#333'; x.lineWidth=6; x.strokeRect(3,3,122,122);
  return T.tex(c);
}
let BOX_TEX = null;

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
  for(const l of locks){
    const m = new THREE.Mesh(G.sphereLo, hairMat);
    m.position.set(l[0], l[1], l[2]); m.scale.set(l[3], l[4], l[5]);
    m.rotation.set(l[6], l[7], l[8]); hg.add(m);
  }
  if(style === 'long'){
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

SR.Actors.buildScooter = function(){
  if(!BOX_TEX) BOX_TEX = boxTex();
  const g = new THREE.Group();
  g.rotation.order = 'YXZ'; // yaw → pitch → roll (차체 로컬 피치/틸트)
  const bodyMat = new THREE.MeshStandardMaterial({color:0xdfe3ea, roughness:0.36, metalness:0.4});
  const accentMat = new THREE.MeshBasicMaterial({color:0xff5c8a});
  const darkMat = SR.mat(0x111219);
  const seatMat = SR.mat(0x17181f);
  const chromeMat = SR.matStd(0xc8ccd8, 0.25, 0.9);
  const tireMat = SR.mat(0x0a0b10);
  const boxMat = new THREE.MeshLambertMaterial({map:BOX_TEX, color:0xc9a227});

  // wheels (front pivot steers)
  const wheels = [];
  const mkTire = (z)=>{
    const pivot = new THREE.Group(); pivot.position.set(0, 0.32, z);
    const tire = new THREE.Mesh(G.cyl, tireMat); tire.scale.set(0.315, 0.13, 0.315); tire.rotation.z = Math.PI/2; pivot.add(tire);
    const hub = new THREE.Mesh(G.cyl, chromeMat); hub.scale.set(0.13, 0.14, 0.13); hub.rotation.z = Math.PI/2; pivot.add(hub);
    const spoke = new THREE.Mesh(G.box, chromeMat); spoke.scale.set(0.05, 0.14, 0.52); pivot.add(spoke);
    g.add(pivot); wheels.push(pivot); return pivot;
  };
  const frontWheel = mkTire(0.74); mkTire(-0.66);

  // body
  const deck = new THREE.Mesh(G.box, bodyMat); deck.scale.set(0.44, 0.3, 1.5); deck.position.set(0, 0.5, 0.02); g.add(deck);
  const rear = new THREE.Mesh(G.box, bodyMat); rear.scale.set(0.48, 0.42, 0.86); rear.position.set(0, 0.64, -0.52); g.add(rear);
  const fairing = new THREE.Mesh(G.box, bodyMat); fairing.scale.set(0.5, 0.72, 0.18); fairing.position.set(0, 0.88, 0.64); fairing.rotation.x = -0.16; g.add(fairing);
  const fender = new THREE.Mesh(G.box, bodyMat); fender.scale.set(0.22, 0.1, 0.56); fender.position.set(0, 0.6, 0.76); g.add(fender);
  const seat = new THREE.Mesh(G.box, seatMat); seat.scale.set(0.44, 0.14, 0.82); seat.position.set(0, 0.88, -0.34); g.add(seat);

  // handlebar & mirrors
  const stem = new THREE.Mesh(G.cyl, darkMat); stem.scale.set(0.045, 0.55, 0.045); stem.position.set(0, 1.2, 0.58); stem.rotation.x = 0.18; g.add(stem);
  const bar = new THREE.Mesh(G.box, darkMat); bar.scale.set(0.74, 0.06, 0.06); bar.position.set(0, 1.44, 0.54); g.add(bar);
  const gripL = new THREE.Mesh(G.cyl, darkMat); gripL.scale.set(0.05, 0.16, 0.05); gripL.rotation.z = Math.PI/2; gripL.position.set(-0.33, 1.44, 0.54); g.add(gripL);
  const gripR = gripL.clone(); gripR.position.x = 0.33; g.add(gripR);
  for(const sx of [-1, 1]){
    const mstem = new THREE.Mesh(G.cyl, darkMat); mstem.scale.set(0.016, 0.24, 0.016); mstem.position.set(sx*0.26, 1.55, 0.54); g.add(mstem);
    const mirror = new THREE.Mesh(G.box, chromeMat); mirror.scale.set(0.14, 0.09, 0.03); mirror.position.set(sx*0.3, 1.68, 0.54); g.add(mirror);
  }

  // lights
  const headMat = new THREE.MeshBasicMaterial({color:0xfff6da, fog:false});
  const head = new THREE.Mesh(G.sphereLo, headMat); head.scale.set(0.12, 0.12, 0.08); head.position.set(0, 1.08, 0.76); g.add(head);
  const headGlow = SR.glowSprite(T.glow('#fff1c4'), 0xfff1c4, 0.85, 0.8); headGlow.position.set(0, 1.08, 0.82); g.add(headGlow);

  const tailMat = new THREE.MeshBasicMaterial({color:0xff2d4a, fog:false});
  const tail = new THREE.Mesh(G.box, tailMat); tail.scale.set(0.3, 0.09, 0.05); tail.position.set(0, 0.76, -0.97); g.add(tail);
  const tailGlow = SR.glowSprite(T.glow('#ff2d4a'), 0xff2d4a, 0.42, 0.6); tailGlow.position.set(0, 0.76, -1.02); g.add(tailGlow);

  // headlight (spot) + ground pool
  const spot = new THREE.SpotLight(0xfff0cf, 2.6, 42, 0.62, 0.6, 1.4);
  spot.position.set(0, 1.15, 0.8);
  const spotTarget = new THREE.Object3D(); spotTarget.position.set(0, 0.1, 14);
  g.add(spotTarget); spot.target = spotTarget; g.add(spot);
  const beamPool = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:T.pool('#ffe8b0'), color:0xffe8b0, transparent:true, opacity:0.32, depthWrite:false, blending:THREE.AdditiveBlending, fog:false}));
  beamPool.rotation.x = -Math.PI/2; beamPool.scale.set(5.5, 13, 1); beamPool.position.set(0, 0.045, 7.2); g.add(beamPool);

  // delivery box
  const boxG = new THREE.Group(); boxG.position.set(0, 1.2, -0.78); g.add(boxG);
  const boxMesh = new THREE.Mesh(G.box, boxMat); boxMesh.scale.set(0.58, 0.55, 0.58); boxMesh.rotation.y = Math.PI; boxG.add(boxMesh);
  const rack = new THREE.Mesh(G.box, darkMat); rack.scale.set(0.5, 0.05, 0.6); rack.position.set(0, -0.31, 0.02); boxG.add(rack);

  // neon strips & underglow (Lv3+/Lv4)
  const neonL = [];
  for(const sx of [-1, 1]){
    const n = new THREE.Mesh(G.box, accentMat); n.scale.set(0.03, 0.5, 0.04); n.position.set(sx*0.255, 0.86, 0.64); n.rotation.x = -0.16; g.add(n); neonL.push(n);
  }
  const under = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:T.pool('#5ce1e6'), color:0x5ce1e6, transparent:true, opacity:0.55, depthWrite:false, blending:THREE.AdditiveBlending, fog:false}));
  under.rotation.x = -Math.PI/2; under.scale.set(2.6, 3.4, 1); under.position.y = 0.04; g.add(under);

  // ---------- rider (seated · 얼굴·헤어·오픈페이스 헬멧) ----------
  const rider = new THREE.Group(); rider.position.set(0, 0.86, -0.26); g.add(rider);
  const rJacket = new THREE.MeshLambertMaterial({color:0x20232e});
  const rPants = new THREE.MeshLambertMaterial({color:0x2d4166});
  const rHelmet = new THREE.MeshLambertMaterial({color:0xf0f2f7});
  const rDark = SR.mat(0x191b24);
  const rTorso = new THREE.Mesh(G.box, rJacket); rTorso.scale.set(0.44, 0.56, 0.28); rTorso.position.set(0, 0.42, 0.02); rTorso.rotation.x = 0.2; rider.add(rTorso);
  const rCoat = new THREE.Mesh(G.box, rJacket); rCoat.scale.set(0.5, 0.44, 0.34); rCoat.position.set(0, 0.06, -0.13); rCoat.rotation.x = 0.3; rider.add(rCoat);
  const rHood = new THREE.Mesh(G.sphereLo, rJacket); rHood.scale.set(0.25, 0.2, 0.2); rHood.position.set(0, 0.68, -0.17); rider.add(rHood);
  for(const sx of [-1, 1]){
    const sh = new THREE.Mesh(G.sphereLo, rJacket); sh.scale.set(0.115, 0.1, 0.125); sh.position.set(sx*0.255, 0.62, 0.08); rider.add(sh);
  }
  const rNeck = new THREE.Mesh(G.cyl8, skinMat('woman')); rNeck.scale.set(0.058, 0.11, 0.058); rNeck.position.set(0, 0.74, 0.045); rider.add(rNeck);

  // head pivot (looks ahead)
  const rHeadPivot = new THREE.Group(); rHeadPivot.position.set(0, 0.83, 0.055); rHeadPivot.rotation.x = -0.1; rider.add(rHeadPivot);
  const rHeadG = mkHead('woman', 0x241a15, 'long'); rHeadG.position.set(0, 0.105, 0.01); rHeadPivot.add(rHeadG);
  const rHelm = mkHelmet(rHelmet); rHelm.position.set(0, 0.105, 0.008); rHeadPivot.add(rHelm);

  // arms (shoulder → elbow → hand on grips)
  const mkRiderArm = (sx)=>{
    const sh = new THREE.Group(); sh.position.set(sx*0.262, 0.60, 0.10); rider.add(sh);
    const up = new THREE.Mesh(G.box, rJacket); up.scale.set(0.115, 0.30, 0.125); up.position.set(0, -0.15, 0); sh.add(up);
    const el = new THREE.Group(); el.position.set(0, -0.30, 0); sh.add(el);
    const fo = new THREE.Mesh(G.box, rJacket); fo.scale.set(0.10, 0.28, 0.11); fo.position.set(0, -0.14, 0); el.add(fo);
    const hd = new THREE.Mesh(G.sphereLo, skinMat('woman')); hd.scale.set(0.062, 0.058, 0.066); hd.position.set(0, -0.30, 0); el.add(hd);
    sh.rotation.x = -1.12; sh.rotation.z = -sx*0.10;
    el.rotation.x = -0.5;
    return {sh:sh, el:el};
  };
  const rArmL = mkRiderArm(-1), rArmR = mkRiderArm(1);

  // legs (hip → knee → shoe)
  for(const sx of [-1, 1]){
    const hip = new THREE.Group(); hip.position.set(sx*0.17, 0.14, 0.02); rider.add(hip);
    const thigh = new THREE.Mesh(G.box, rPants); thigh.scale.set(0.16, 0.16, 0.5); thigh.position.set(0, -0.01, 0.24); hip.add(thigh);
    const knee = new THREE.Group(); knee.position.set(0, -0.03, 0.5); hip.add(knee);
    const shin = new THREE.Mesh(G.box, rPants); shin.scale.set(0.14, 0.42, 0.15); shin.position.set(0, -0.21, 0); knee.add(shin);
    const shoe = new THREE.Mesh(G.box, rDark); shoe.scale.set(0.16, 0.12, 0.3); shoe.position.set(0, -0.44, 0.07); knee.add(shoe);
    knee.rotation.x = -0.1;
  }

  const shadow = contactShadow(1.35, 2.3, 0.95); g.add(shadow);

  const refs = {
    g:g, bodyMat:bodyMat, accentMat:accentMat, boxMat:boxMat, boxMesh:boxMesh, boxG:boxG, wheels:wheels, frontWheel:frontWheel,
    neonL:neonL, under:under, beamPool:beamPool, spot:spot, headGlow:headGlow, tailGlow:tailGlow, tailMat:tailMat, shadow:shadow,
    rider:{jacket:rJacket, pants:rPants, helmet:rHelmet, torso:rTorso, coat:rCoat, hood:rHood,
      helm:rHelm, dome:rHelm.userData.shell, visor:rHelm.userData.shield, chin:rHelm.userData.chin,
      peak:rHelm.userData.peak, strap:rHelm.userData.strap,
      headPivot:rHeadPivot, armL:rArmL.sh, armR:rArmR.sh}
  };
  g.userData.refs = refs;
  SR.Actors.applyScooterLook(g, 1, 1);
  SR.Actors.applyRiderOutfit(g, SR.DATA.defaultOutfit);
  return g;
};

SR.Actors.applyScooterLook = function(g, scooterLv, boxLv){
  const r = g.userData.refs, D = SR.DATA;
  const sl = D.scooterLevels[U.clamp(scooterLv,1,4)-1];
  const bl = D.boxLevels[U.clamp(boxLv,1,4)-1];
  r.bodyMat.color.set(sl.body).convertSRGBToLinear();
  r.accentMat.color.set(sl.accent).convertSRGBToLinear();
  r.boxMat.color.set(bl.color).convertSRGBToLinear();
  r.boxMesh.scale.set(bl.size, bl.size*0.95, bl.size);
  r.boxG.position.y = 1.02 + bl.size*0.5;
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
  r.torso.scale.set(st==='padding'?0.58:st==='hood'?0.5:st==='trench'?0.48:0.44, st==='padding'?0.64:0.56, st==='padding'?0.4:0.28);
  r.coat.visible = (st==='trench');
  r.hood.visible = (st==='hood');
  const hs = outfit.helmet.style;
  r.helm.visible = hs!=='none';
  r.dome.visible = hs!=='none';
  r.peak.visible = hs==='open';
  r.strap.visible = hs==='open';
  r.visor.visible = hs==='full';
  r.chin.visible = hs==='full';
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
  for(const sx of [-1, 1]){
    const sh = new THREE.Mesh(G.sphereLo, jacket); sh.scale.set(0.115, 0.1, 0.13); sh.position.set(sx*0.255, 1.545, 0); body.add(sh);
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

  const refs = {g:g, body:body, jacket:jacket, pants:pants, helmet:helmet, torso:torso, coat:coat, hood:hood,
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
  const ty = st==='padding'?0.68:st==='trench'?0.64:0.6;
  r.baseTorsoY = ty;
  r.torso.scale.set(st==='padding'?0.6:st==='hood'?0.52:st==='trench'?0.5:0.46, ty, st==='padding'?0.4:st==='trench'?0.32:0.27);
  r.coat.visible = (st==='trench');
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

/* ---------- NPC 자동차 ---------- */
SR.Actors.buildCar = function(color, taxi){
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({color:color, roughness:0.32, metalness:0.5});
  const glass = SR.mat(0x111c30, 0x0a1226, 0.5);
  const dark = SR.mat(0x0b0c12);
  const body = new THREE.Mesh(G.box, paint); body.scale.set(1.86, 0.6, 4.1); body.position.y = 0.62; g.add(body);
  const cabin = new THREE.Mesh(G.box, glass); cabin.scale.set(1.66, 0.56, 2.1); cabin.position.set(0, 1.16, -0.18); g.add(cabin);
  const roof = new THREE.Mesh(G.box, paint); roof.scale.set(1.6, 0.08, 1.8); roof.position.set(0, 1.46, -0.18); g.add(roof);
  if(taxi){
    const sign = new THREE.Mesh(G.box, SR.matBasic(0xffd166)); sign.scale.set(0.6, 0.16, 0.24); sign.position.set(0, 1.6, -0.1); g.add(sign);
  }
  const wheelMat = SR.mat(0x08090d);
  for(const sz of [-1.28, 1.3]) for(const sx of [-0.9, 0.9]){
    const w = new THREE.Mesh(G.cyl, wheelMat); w.scale.set(0.33, 0.2, 0.33); w.rotation.z = Math.PI/2; w.position.set(sx, 0.33, sz); g.add(w);
  }
  const hMat = new THREE.MeshBasicMaterial({color:0xfff4d6, fog:false});
  const tMat = new THREE.MeshBasicMaterial({color:0xff2d4a, fog:false});
  for(const sx of [-0.58, 0.58]){
    const hl = new THREE.Mesh(G.sphereLo, hMat); hl.scale.set(0.13, 0.1, 0.06); hl.position.set(sx, 0.68, 2.06); g.add(hl);
    const tl = new THREE.Mesh(G.box, tMat); tl.scale.set(0.32, 0.09, 0.04); tl.position.set(sx, 0.72, -2.06); g.add(tl);
  }
  const pool = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({map:T.pool('#ffe8b0'), color:0xffe8b0, transparent:true, opacity:0.26, depthWrite:false, blending:THREE.AdditiveBlending, fog:false}));
  pool.rotation.x = -Math.PI/2; pool.scale.set(3.2, 6.4, 1); pool.position.set(0, 0.05, 4.9); g.add(pool);
  const sh = contactShadow(2.1, 3.9, 0.95); sh.position.y = 0.045; g.add(sh);
  return g;
};

/* ---------- 보행자 (얼굴 텍스처 + 헤어) ---------- */
const PED_HAIR = [0x1c1410, 0x2a1c14, 0x171a22, 0x3a2618, 0x0f1116];
const PED_HAIRSTYLE = ['fringe', 'bob', 'long'];
SR.Actors.buildPed = function(coatColor, pantsColor){
  const g = new THREE.Group();
  const kind = Math.random() < 0.5 ? 'woman' : 'man';
  const coat = new THREE.Mesh(G.box, SR.mat(coatColor)); coat.scale.set(0.44, 0.66, 0.28); coat.position.y = 1.16; g.add(coat);
  for(const sx of [-1, 1]){
    const arm = new THREE.Mesh(G.box, SR.mat(coatColor)); arm.scale.set(0.12, 0.56, 0.14); arm.position.set(sx*0.29, 1.18, 0); arm.rotation.z = -sx*0.06; g.add(arm);
  }
  const headG = mkHead(kind, U.pick(PED_HAIR), U.pick(PED_HAIRSTYLE));
  headG.position.set(0, 1.64, 0); headG.scale.setScalar(0.88);
  if(Math.random() < 0.55){
    const beanie = new THREE.Mesh(G.sphereLo, SR.mat(U.pick([0xd94f5c, 0x3f7cac, 0xe8c26a, 0x5a9e7a, 0x8a6bbf])));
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
  g.userData.legs = legs;
  const sh = contactShadow(0.85, 0.78, 0.8); sh.position.y = 0.02; g.add(sh);
  return g;
};

})();
