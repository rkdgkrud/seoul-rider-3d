/* ===== actors.js — scooter, rider, walking character, NPC cars, pedestrians ===== */
(function(){
'use strict';
const SR = window.SR, U = SR.U, G = SR.GEO, T = SR.Tex;

SR.glowSprite = function(tex, color, scale, opacity){
  const m = new THREE.SpriteMaterial({map:tex, color:color||0xffffff, transparent:true, opacity:opacity==null?1:opacity, depthWrite:false, blending:THREE.AdditiveBlending, fog:false});
  const s = new THREE.Sprite(m); s.scale.set(scale, scale, 1); return s;
};
function blobShadow(w, d){
  const m = new THREE.Mesh(G.circle, new THREE.MeshBasicMaterial({color:0x000000, transparent:true, opacity:0.42, depthWrite:false, fog:false}));
  m.rotation.x = -Math.PI/2; m.scale.set(w, d, 1); m.position.y = 0.035; return m;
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

/* ---------- 오토바이 (정면 +z) ---------- */
SR.Actors = {};

SR.Actors.buildScooter = function(){
  if(!BOX_TEX) BOX_TEX = boxTex();
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({color:0xdfe3ea, roughness:0.38, metalness:0.35});
  const accentMat = new THREE.MeshBasicMaterial({color:0xff5c8a});
  const darkMat = SR.mat(0x111219);
  const seatMat = SR.mat(0x17181f);
  const chromeMat = SR.matStd(0xc8ccd8, 0.25, 0.9);
  const tireMat = SR.mat(0x0a0b10);
  const boxMat = new THREE.MeshLambertMaterial({map:BOX_TEX, color:0xc9a227});

  // wheels
  const wheels = [];
  const mkTire = (z)=>{
    const pivot = new THREE.Group(); pivot.position.set(0, 0.32, z);
    const tire = new THREE.Mesh(G.cyl, tireMat); tire.scale.set(0.315, 0.13, 0.315); tire.rotation.z = Math.PI/2; pivot.add(tire);
    const hub = new THREE.Mesh(G.cyl, chromeMat); hub.scale.set(0.13, 0.14, 0.13); hub.rotation.z = Math.PI/2; pivot.add(hub);
    const spoke = new THREE.Mesh(G.box, chromeMat); spoke.scale.set(0.05, 0.14, 0.52); spoke.rotation.x = 0; pivot.add(spoke);
    g.add(pivot); wheels.push(pivot); return pivot;
  };
  mkTire(0.74); mkTire(-0.66);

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

  // ---------- rider (seated) ----------
  const rider = new THREE.Group(); rider.position.set(0, 0.88, -0.26); g.add(rider);
  const rJacket = new THREE.MeshLambertMaterial({color:0x20232e});
  const rPants = new THREE.MeshLambertMaterial({color:0x2d4166});
  const rHelmet = new THREE.MeshLambertMaterial({color:0xf0f2f7});
  const rSkin = SR.mat(0xf0c39c);
  const rDark = SR.mat(0x191b24);
  const rTorso = new THREE.Mesh(G.box, rJacket); rTorso.scale.set(0.46, 0.6, 0.3); rTorso.position.set(0, 0.44, 0); rTorso.rotation.x = 0.24; rider.add(rTorso);
  const rCoat = new THREE.Mesh(G.box, rJacket); rCoat.scale.set(0.5, 0.44, 0.34); rCoat.position.set(0, 0.06, -0.13); rCoat.rotation.x = 0.3; rider.add(rCoat);
  const rHood = new THREE.Mesh(G.sphereLo, rJacket); rHood.scale.set(0.25, 0.2, 0.2); rHood.position.set(0, 0.72, -0.17); rider.add(rHood);
  const rHead = new THREE.Mesh(G.sphere, rSkin); rHead.scale.set(0.18, 0.2, 0.18); rHead.position.set(0, 0.95, 0.07); rider.add(rHead);
  const rHelm = new THREE.Group(); rHelm.position.set(0, 1.0, 0.05); rider.add(rHelm);
  const helmDome = new THREE.Mesh(G.sphere, rHelmet); helmDome.scale.set(0.235, 0.215, 0.245); rHelm.add(helmDome);
  const helmVisor = new THREE.Mesh(G.box, rDark); helmVisor.scale.set(0.3, 0.1, 0.07); helmVisor.position.set(0, 0.0, 0.2); rHelm.add(helmVisor);
  const helmChin = new THREE.Mesh(G.box, rHelmet); helmChin.scale.set(0.3, 0.14, 0.22); helmChin.position.set(0, -0.1, 0.1); rHelm.add(helmChin);
  for(const sx of [-1, 1]){
    const arm = new THREE.Mesh(G.box, rJacket); arm.scale.set(0.13, 0.62, 0.14); arm.position.set(sx*0.29, 0.46, 0.3); arm.rotation.x = -1.02; rider.add(arm);
    const leg = new THREE.Mesh(G.box, rPants); leg.scale.set(0.17, 0.17, 0.66); leg.position.set(sx*0.18, 0.06, 0.3); rider.add(leg);
    const shoe = new THREE.Mesh(G.box, rDark); shoe.scale.set(0.17, 0.13, 0.28); shoe.position.set(sx*0.18, 0.03, 0.68); rider.add(shoe);
  }

  const shadow = blobShadow(1.15, 2.0); g.add(shadow);

  const refs = {
    g:g, bodyMat:bodyMat, accentMat:accentMat, boxMat:boxMat, boxMesh:boxMesh, boxG:boxG, wheels:wheels,
    neonL:neonL, under:under, beamPool:beamPool, spot:spot, headGlow:headGlow, tailGlow:tailGlow, shadow:shadow,
    rider:{jacket:rJacket, pants:rPants, helmet:rHelmet, torso:rTorso, coat:rCoat, hood:rHood, helm:rHelm, dome:helmDome, visor:helmVisor, chin:helmChin}
  };
  g.userData.refs = refs;
  SR.Actors.applyScooterLook(g, 1, 1);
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
  r.torso.scale.set(st==='padding'?0.58:st==='hood'?0.5:0.46, st==='padding'?0.66:0.6, st==='padding'?0.4:0.3);
  r.coat.visible = (st==='trench');
  r.hood.visible = (st==='hood');
  const hs = outfit.helmet.style;
  r.dome.visible = hs!=='none';
  r.visor.visible = hs!=='none';
  r.chin.visible = hs==='full';
};

/* ---------- 도보 캐릭터 ---------- */
SR.Actors.buildChar = function(){
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  const jacket = new THREE.MeshLambertMaterial({color:0x20232e});
  const pants = new THREE.MeshLambertMaterial({color:0x2d4166});
  const helmet = new THREE.MeshLambertMaterial({color:0xf0f2f7});
  const skin = SR.mat(0xf0c39c);
  const hair = SR.mat(0x1c140f);
  const dark = SR.mat(0x15161d);

  const hips = new THREE.Mesh(G.box, pants); hips.scale.set(0.4, 0.24, 0.25); hips.position.set(0, 0.95, 0); body.add(hips);
  const torso = new THREE.Mesh(G.box, jacket); torso.scale.set(0.48, 0.62, 0.28); torso.position.set(0, 1.33, 0); body.add(torso);
  const coat = new THREE.Mesh(G.box, jacket); coat.scale.set(0.52, 0.56, 0.31); coat.position.set(0, 0.84, -0.01); body.add(coat);
  const hood = new THREE.Mesh(G.sphereLo, jacket); hood.scale.set(0.27, 0.22, 0.22); hood.position.set(0, 1.58, -0.19); body.add(hood);
  const neck = new THREE.Mesh(G.cyl8, skin); neck.scale.set(0.07, 0.1, 0.07); neck.position.set(0, 1.66, 0); body.add(neck);

  const headG = new THREE.Group(); headG.position.set(0, 1.83, 0); body.add(headG);
  const head = new THREE.Mesh(G.sphere, skin); head.scale.set(0.18, 0.2, 0.19); headG.add(head);
  const hairM = new THREE.Mesh(G.sphere, hair); hairM.scale.set(0.19, 0.16, 0.2); hairM.position.set(0, 0.07, -0.03); headG.add(hairM);
  const helmG = new THREE.Group(); helmG.position.set(0, 0.04, 0); headG.add(helmG);
  const dome = new THREE.Mesh(G.sphere, helmet); dome.scale.set(0.225, 0.2, 0.235); dome.position.set(0, 0.03, 0); helmG.add(dome);
  const visor = new THREE.Mesh(G.box, dark); visor.scale.set(0.3, 0.1, 0.07); visor.position.set(0, 0.01, 0.19); helmG.add(visor);
  const chin = new THREE.Mesh(G.box, helmet); chin.scale.set(0.3, 0.15, 0.22); chin.position.set(0, -0.08, 0.1); helmG.add(chin);

  const mkArm = (sx)=>{
    const p = new THREE.Group(); p.position.set(sx*0.31, 1.52, 0); body.add(p);
    const a = new THREE.Mesh(G.box, jacket); a.scale.set(0.13, 0.6, 0.14); a.position.set(0, -0.3, 0); p.add(a);
    const h = new THREE.Mesh(G.sphereLo, skin); h.scale.set(0.075, 0.075, 0.075); h.position.set(0, -0.63, 0); p.add(h);
    return p;
  };
  const armL = mkArm(-1), armR = mkArm(1);

  const mkLeg = (sx)=>{
    const p = new THREE.Group(); p.position.set(sx*0.125, 0.88, 0); body.add(p);
    const l = new THREE.Mesh(G.box, pants); l.scale.set(0.17, 0.82, 0.19); l.position.set(0, -0.4, 0); p.add(l);
    const s = new THREE.Mesh(G.box, dark); s.scale.set(0.18, 0.12, 0.32); s.position.set(0, -0.81, 0.05); p.add(s);
    return p;
  };
  const legL = mkLeg(-1), legR = mkLeg(1);

  const shadow = blobShadow(0.7); shadow.position.y = 0.03; g.add(shadow);

  const refs = {g:g, body:body, jacket:jacket, pants:pants, helmet:helmet, torso:torso, coat:coat, hood:hood,
    helmG:helmG, dome:dome, visor:visor, chin:chin, armL:armL, armR:armR, legL:legL, legR:legR, shadow:shadow, phase:0};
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
  r.torso.scale.set(st==='padding'?0.6:st==='hood'?0.52:st==='trench'?0.5:0.48, st==='padding'?0.68:st==='trench'?0.66:0.62, st==='padding'?0.4:st==='trench'?0.32:0.28);
  r.coat.visible = (st==='trench');
  r.hood.visible = (st==='hood');
  const hs = outfit.helmet.style;
  r.helmG.visible = hs!=='none';
  r.dome.visible = hs!=='none';
  r.visor.visible = hs!=='none';
  r.chin.visible = hs==='full';
};

/* 걷기 애니메이션: moving 0..1, speed 비례 */
SR.Actors.animateChar = function(g, dt, speed, t){
  const r = g.userData.refs;
  const moving = speed > 0.15;
  r.phase += dt * (moving ? 2.4 + speed*1.15 : 0);
  const amp = moving ? U.clamp(0.35 + speed*0.09, 0.35, 0.75) : 0;
  const s = Math.sin(r.phase);
  r.legL.rotation.x = s * amp;
  r.legR.rotation.x = -s * amp;
  r.armL.rotation.x = -s * amp * 0.75;
  r.armR.rotation.x = s * amp * 0.75;
  r.armL.rotation.z = moving ? 0.05 : (0.06 + Math.sin(t*1.6)*0.02);
  r.armR.rotation.z = -r.armL.rotation.z;
  r.body.position.y = moving ? Math.abs(Math.cos(r.phase))*0.045 : Math.sin(t*1.8)*0.008;
  r.body.rotation.x = moving ? 0.07 : 0;
  r.body.rotation.z = moving ? s*0.03 : 0;
};

/* ---------- NPC 자동차 ---------- */
SR.Actors.buildCar = function(color, taxi){
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({color:color, roughness:0.35, metalness:0.45});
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
  const sh = blobShadow(1.5, 2.6); sh.position.y = 0.04; g.add(sh);
  return g;
};

/* ---------- 보행자 ---------- */
SR.Actors.buildPed = function(coatColor, pantsColor){
  const g = new THREE.Group();
  const coat = new THREE.Mesh(G.box, SR.mat(coatColor)); coat.scale.set(0.44, 0.66, 0.28); coat.position.y = 1.14; g.add(coat);
  const head = new THREE.Mesh(G.sphere, SR.mat(0xf0c39c)); head.scale.set(0.17, 0.19, 0.17); head.position.y = 1.62; g.add(head);
  const beanie = new THREE.Mesh(G.sphereLo, SR.mat(U.pick([0xd94f5c, 0x3f7cac, 0xe8c26a, 0x5a9e7a, 0x8a6bbf])));
  beanie.scale.set(0.19, 0.14, 0.19); beanie.position.set(0, 1.72, -0.01); g.add(beanie);
  const legs = [];
  for(const sx of [-1, 1]){
    const p = new THREE.Group(); p.position.set(sx*0.11, 0.82, 0); g.add(p);
    const l = new THREE.Mesh(G.box, SR.mat(pantsColor)); l.scale.set(0.15, 0.78, 0.17); l.position.y = -0.39; p.add(l);
    legs.push(p);
  }
  g.userData.legs = legs;
  return g;
};

})();
