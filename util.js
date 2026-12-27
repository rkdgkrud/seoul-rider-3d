/* ===== util.js — helpers, procedural canvas textures, WebAudio ===== */
(function(){
'use strict';
const SR = window.SR = window.SR || {};

/* ---------- math / format ---------- */
const U = SR.U = {
  clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),
  lerp:(a,b,t)=>a+(b-a)*t,
  damp:(a,b,l,dt)=>a+(b-a)*(1-Math.exp(-l*dt)),
  angDiff:(a,b)=>{let d=(b-a)%(Math.PI*2); if(d>Math.PI)d-=Math.PI*2; if(d<-Math.PI)d+=Math.PI*2; return d;},
  dampAngle:(a,b,l,dt)=>a+U.angDiff(a,b)*(1-Math.exp(-l*dt)),
  rand:(a,b)=>a+Math.random()*(b-a),
  randi:(a,b)=>Math.floor(a+Math.random()*(b-a+1)),
  pick:arr=>arr[Math.floor(Math.random()*arr.length)],
  dist:(ax,az,bx,bz)=>Math.hypot(ax-bx,az-bz),
  fmt:n=>Math.round(n).toLocaleString('ko-KR'),
  won:n=>'₩'+Math.round(n).toLocaleString('ko-KR'),
  gauss:()=>{let u=0,v=0; while(!u)u=Math.random(); while(!v)v=Math.random(); return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);},
  mmss:s=>{s=Math.max(0,Math.ceil(s)); return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');},
  hex(c){ return '#'+('000000'+c.toString(16)).slice(-6); }
};
const KFONT = 'Jua, "Noto Sans KR", "Apple SD Gothic Neo", Pretendard, sans-serif';
const BFONT = '"Barlow Condensed", "Noto Sans KR", Pretendard, sans-serif';
U.KFONT = KFONT; U.BFONT = BFONT;

/* ---------- shared geometries (memory-light) ---------- */
SR.GEO = {
  box:new THREE.BoxGeometry(1,1,1),
  plane:new THREE.PlaneGeometry(1,1),
  cyl:new THREE.CylinderGeometry(1,1,1,20),
  cyl8:new THREE.CylinderGeometry(1,1,1,8),
  sphere:new THREE.SphereGeometry(1,18,14),
  sphereLo:new THREE.SphereGeometry(1,10,8),
  cone:new THREE.ConeGeometry(1,1,20),
  circle:new THREE.CircleGeometry(1,24),
  ring:new THREE.RingGeometry(0.72,1,40),
  torus:new THREE.TorusGeometry(1,0.075,8,36),
  octa:new THREE.OctahedronGeometry(1,0)
};

/* ---------- material cache (untextured) ---------- */
const matCache = {};
SR.mat = function(color, emissive, intensity){
  const key = 'L'+color+'_'+(emissive||0)+'_'+(intensity||0);
  if(!matCache[key]){
    matCache[key] = new THREE.MeshLambertMaterial({color:color, emissive:emissive||0x000000, emissiveIntensity:intensity==null?1:intensity});
  }
  return matCache[key];
};
SR.matStd = function(color, rough, metal, emissive, intensity){
  const key = 'S'+color+'_'+rough+'_'+metal+'_'+(emissive||0)+'_'+(intensity||0);
  if(!matCache[key]){
    matCache[key] = new THREE.MeshStandardMaterial({color:color, roughness:rough==null?0.6:rough, metalness:metal||0, emissive:emissive||0x000000, emissiveIntensity:intensity==null?1:intensity});
  }
  return matCache[key];
};
SR.matBasic = function(color, opts){
  const key = 'B'+color+JSON.stringify(opts||{});
  if(!matCache[key]) matCache[key] = new THREE.MeshBasicMaterial(Object.assign({color:color}, opts||{}));
  return matCache[key];
};

/* ---------- canvas texture factory ---------- */
const T = SR.Tex = {};
T.cnv = function(w,h){ const c=document.createElement('canvas'); c.width=w; c.height=h; return {c:c, x:c.getContext('2d')}; };
T.tex = function(c, opt){
  opt = opt || {};
  const t = new THREE.CanvasTexture(c);
  if(opt.srgb !== false) t.encoding = THREE.sRGBEncoding;
  if(opt.repeat){ t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(opt.repeat[0], opt.repeat[1]); }
  t.anisotropy = 4;
  return t;
};
T.roundRect = function(x, rx, ry, w, h, r){
  x.beginPath();
  x.moveTo(rx+r, ry);
  x.arcTo(rx+w, ry, rx+w, ry+h, r);
  x.arcTo(rx+w, ry+h, rx, ry+h, r);
  x.arcTo(rx, ry+h, rx, ry, r);
  x.arcTo(rx, ry, rx+w, ry, r);
  x.closePath();
};

/* soft radial glow sprite texture */
T.glow = function(color){
  color = color || '#ffffff';
  const {c,x} = T.cnv(128,128);
  const g = x.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'rgba(255,255,255,1)');
  g.addColorStop(0.18, color);
  g.addColorStop(0.55, color+'55');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0,0,128,128);
  return T.tex(c);
};
/* tiny soft dot for snow */
T.dot = function(){
  const {c,x} = T.cnv(64,64);
  const g = x.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'rgba(255,255,255,1)');
  g.addColorStop(0.4,'rgba(255,255,255,.75)');
  g.addColorStop(1,'rgba(255,255,255,0)');
  x.fillStyle=g; x.fillRect(0,0,64,64);
  return T.tex(c);
};
/* ground light pool */
T.pool = function(color){
  const {c,x} = T.cnv(128,128);
  const g = x.createRadialGradient(64,64,4,64,64,64);
  g.addColorStop(0, color+'cc');
  g.addColorStop(0.45, color+'55');
  g.addColorStop(1, color+'00');
  x.fillStyle=g; x.fillRect(0,0,128,128);
  return T.tex(c);
};

/* neon sign — transparent background, glow text */
T.neon = function(text, opt){
  opt = opt || {};
  const color = opt.color || '#ff4d8d';
  const vertical = !!opt.vertical;
  const w = opt.w || (vertical ? 160 : 640), h = opt.h || (vertical ? 640 : 160);
  const {c,x} = T.cnv(w,h);
  const core = opt.core || '#ffffff';
  const font = opt.font || KFONT;
  const weight = opt.weight || '900';
  x.textAlign='center'; x.textBaseline='middle';
  const parts = vertical ? text.split('') : [text];
  const n = parts.length;
  let size = opt.size || (vertical ? Math.min(120, (h/n)*0.78) : Math.min(108, h*0.62));
  x.font = weight+' '+size+'px '+font;
  // fit width for horizontal
  if(!vertical){
    const m = x.measureText(text).width;
    const maxW = w - 36;
    if(m > maxW) size = Math.floor(size * maxW / m);
    x.font = weight+' '+size+'px '+font;
  }
  const draw = (blur, fill, alpha)=>{
    x.save(); x.globalAlpha = alpha; x.fillStyle = fill; x.shadowColor = color; x.shadowBlur = blur;
    for(let i=0;i<n;i++){
      const px = vertical ? w/2 : w/2;
      const py = vertical ? (i+0.5)*(h/n) : h/2 + (opt.sub ? -h*0.06 : 0);
      x.fillText(parts[i], px, py);
    }
    x.restore();
  };
  draw(28, color, 0.95);
  draw(14, color, 0.95);
  draw(6, core, 0.9);
  if(opt.sub){
    x.font = '700 '+Math.floor(size*0.30)+'px '+font;
    x.fillStyle = opt.subColor || color; x.shadowColor = color; x.shadowBlur = 10;
    x.fillText(opt.sub, w/2, h*0.86);
  }
  const t = T.tex(c);
  return t;
};

/* opaque sign board */
T.board = function(text, opt){
  opt = opt || {};
  const w = opt.w || 512, h = opt.h || 128;
  const {c,x} = T.cnv(w,h);
  x.fillStyle = opt.bg || '#151024'; T.roundRect(x, 3,3,w-6,h-6, opt.r==null?18:opt.r); x.fill();
  x.strokeStyle = opt.border || opt.color || '#ffd166'; x.lineWidth = 5; T.roundRect(x, 4,4,w-8,h-8, 16); x.stroke();
  x.textAlign='center'; x.textBaseline='middle'; x.fillStyle = opt.color || '#fff';
  x.shadowColor = opt.color || '#ffd166'; x.shadowBlur = opt.glow==null?12:opt.glow;
  let size = opt.size || h*0.5;
  x.font = '900 '+size+'px '+(opt.serif ? '"Hahmlet", ' : '')+KFONT;
  const m = x.measureText(text).width;
  if(m > w-44) size = Math.floor(size*(w-44)/m);
  x.font = '900 '+size+'px '+KFONT;
  x.fillText(text, w/2, opt.sub ? h*0.42 : h/2);
  if(opt.sub){
    x.shadowBlur = 0; x.fillStyle = opt.subColor || 'rgba(255,255,255,.72)';
    x.font = '700 '+Math.floor(size*0.34)+'px '+KFONT;
    x.fillText(opt.sub, w/2, h*0.76);
  }
  return T.tex(c);
};

/* building windows texture */
T.windows = function(opt){
  opt = opt || {};
  const cols = opt.cols || 4, rows = opt.rows || 4, W = opt.w || 256, H = opt.h || 256;
  const {c,x} = T.cnv(W,H);
  x.fillStyle = opt.base || '#0b1020'; x.fillRect(0,0,W,H);
  const cw = W/cols, ch = H/rows;
  const lits = opt.lit || ['#ffd9a0','#ffc078','#9fd4ff','#ffe9c4'];
  const ratio = opt.ratio==null ? 0.5 : opt.ratio;
  const seed = opt.seed || 7;
  let s = seed;
  const rnd = ()=>{ s = (s*9301+49297)%233280; return s/233280; };
  for(let r=0;r<rows;r++){
    for(let cc=0;cc<cols;cc++){
      const px = cc*cw + cw*0.16, py = r*ch + ch*0.18, pw = cw*0.68, ph = ch*0.58;
      const on = rnd() < ratio;
      if(on){
        const col = lits[Math.floor(rnd()*lits.length)];
        x.globalAlpha = 0.55 + rnd()*0.45;
        x.fillStyle = col; x.fillRect(px,py,pw,ph);
        x.globalAlpha = 1;
        // curtain / mullion
        if(rnd()<0.5){ x.fillStyle = 'rgba(10,10,20,.35)'; x.fillRect(px, py, pw*(0.25+rnd()*0.3), ph); }
        x.fillStyle = 'rgba(8,10,20,.55)'; x.fillRect(px+pw*0.48, py, pw*0.035, ph);
      } else {
        x.fillStyle = opt.dark || '#141b2f'; x.fillRect(px,py,pw,ph);
        if(rnd()<0.35){ x.fillStyle = 'rgba(90,120,190,.12)'; x.fillRect(px,py,pw,ph*0.45); }
      }
    }
  }
  // floor bands
  if(opt.bands !== false){
    x.fillStyle = opt.frame || 'rgba(4,6,14,.85)';
    for(let r=0;r<=rows;r++){ x.fillRect(0, r*ch-1.5, W, 3); }
    for(let cc=0;cc<=cols;cc++){ x.fillRect(cc*cw-1.5, 0, 3, H); }
  }
  return T.tex(c);
};

/* wet asphalt — fine grain + aggregate patches + hairline cracks (512) */
T.asphalt = function(){
  const S = 512;
  const {c,x} = T.cnv(S,S);
  x.fillStyle = '#0b0f1e'; x.fillRect(0,0,S,S);
  // aggregate blotches (lighter worn patches)
  for(let i=0;i<26;i++){
    const g = x.createRadialGradient(Math.random()*S, Math.random()*S, 0, Math.random()*S, Math.random()*S, 30+Math.random()*70);
    g.addColorStop(0,'rgba(34,42,70,.16)'); g.addColorStop(1,'rgba(34,42,70,0)');
    x.fillStyle = g; x.fillRect(0,0,S,S);
  }
  // fine grain speckles
  for(let i=0;i<9000;i++){
    const g = 10+Math.floor(Math.random()*46);
    x.fillStyle = 'rgba('+g+','+(g+5)+','+(g+18)+','+(0.18+Math.random()*0.42)+')';
    const s = Math.random()<0.85 ? 1 : 2;
    x.fillRect(Math.random()*S, Math.random()*S, s, s);
  }
  // bright mica flecks
  for(let i=0;i<220;i++){
    x.fillStyle = 'rgba(180,200,245,'+(0.05+Math.random()*0.12)+')';
    x.fillRect(Math.random()*S, Math.random()*S, 1, 1);
  }
  // hairline cracks
  for(let i=0;i<10;i++){
    x.strokeStyle = 'rgba(4,6,14,.55)'; x.lineWidth = 0.8+Math.random()*1.2;
    let px = Math.random()*S, py = Math.random()*S;
    x.beginPath(); x.moveTo(px,py);
    for(let k=0;k<5;k++){ px += (Math.random()-0.5)*70; py += 20+Math.random()*44; x.lineTo(px,py); }
    x.stroke();
    x.strokeStyle = 'rgba(120,140,190,.06)'; x.lineWidth = 0.8;
    x.beginPath(); x.moveTo(px+1,py); x.lineTo(px+1, py-8); x.stroke();
  }
  // wet sheen streaks
  for(let i=0;i<16;i++){
    x.strokeStyle = 'rgba(140,165,225,.045)'; x.lineWidth = 1+Math.random()*2.5;
    x.beginPath(); const sx=Math.random()*S; x.moveTo(sx,0); x.bezierCurveTo(sx+Math.random()*60-30, 170, sx+Math.random()*60-30, 340, sx+Math.random()*44-22, 512); x.stroke();
  }
  return T.tex(c, {repeat:[1,1]});
};

/* roughness map for wet asphalt: light = rough(0.55) · dark puddle = mirror-like (0.04) */
T.asphaltRough = function(){
  const S = 512;
  const {c,x} = T.cnv(S,S);
  x.fillStyle = '#9a9a9a'; x.fillRect(0,0,S,S); // base roughness ≈ 0.60
  // grain noise
  for(let i=0;i<5200;i++){
    const g = 120+Math.floor(Math.random()*70);
    x.fillStyle = 'rgba('+g+','+g+','+g+',.4)';
    x.fillRect(Math.random()*S, Math.random()*S, 1.6, 1.6);
  }
  // tyre tracks (slightly polished, smoother)
  for(const tx of [0.26*S, 0.74*S]){
    const g = x.createLinearGradient(tx-46, 0, tx+46, 0);
    g.addColorStop(0,'rgba(96,96,96,0)'); g.addColorStop(0.5,'rgba(96,96,96,.5)'); g.addColorStop(1,'rgba(96,96,96,0)');
    x.fillStyle = g; x.fillRect(tx-46, 0, 92, S);
  }
  // broad wet sheen variation (large soft patches — no hard repeated dots)
  for(let i=0;i<5;i++){
    const cx0 = Math.random()*S, cy0 = Math.random()*S, rr = 120+Math.random()*120;
    const g = x.createRadialGradient(cx0, cy0, 0, cx0, cy0, rr);
    g.addColorStop(0,'rgba(58,58,58,.42)'); g.addColorStop(0.6,'rgba(86,86,86,.22)'); g.addColorStop(1,'rgba(120,120,120,0)');
    x.fillStyle = g; x.fillRect(0,0,S,S);
  }
  const t = T.tex(c, {repeat:[1,1], srgb:false});
  return t;
};

/* soft round contact shadow (ambient occlusion decal) */
T.shadow = function(){
  const {c,x} = T.cnv(128,128);
  const g = x.createRadialGradient(64,64,4,64,64,62);
  g.addColorStop(0,'rgba(0,0,0,0.85)');
  g.addColorStop(0.42,'rgba(0,0,0,0.55)');
  g.addColorStop(0.78,'rgba(0,0,0,0.16)');
  g.addColorStop(1,'rgba(0,0,0,0)');
  x.fillStyle=g; x.fillRect(0,0,128,128);
  return T.tex(c);
};
/* soft circular alpha mask (opaque grayscale, for puddle alphaMap) */
T.softMask = function(){
  const {c,x} = T.cnv(128,128);
  x.fillStyle='#000'; x.fillRect(0,0,128,128);
  const g = x.createRadialGradient(64,64,0,64,64,62);
  g.addColorStop(0,'#ffffff'); g.addColorStop(0.55,'#e0e0e0'); g.addColorStop(0.82,'#6a6a6a'); g.addColorStop(1,'#000000');
  x.fillStyle=g; x.fillRect(0,0,128,128);
  return T.tex(c, {srgb:false});
};

/* character face — 512×512 equirect for SphereGeometry (front of face = u 0.25 → x 128) */
T.faceTex = function(opt){
  opt = opt || {};
  const S = 512, cx = 128;
  const {c,x} = T.cnv(S,S);
  const skin = opt.skin || '#f2c6a0';
  const lipC = opt.lip || '#c56f6a';
  const blushA = opt.blush == null ? 0.26 : opt.blush;
  const lashA = opt.lash == null ? 1 : opt.lash;
  const browW = opt.browW || 5.2;
  x.fillStyle = skin; x.fillRect(0,0,S,S);
  // vertical soft shading (lighter forehead → darker jaw)
  let g = x.createLinearGradient(0, 120, 0, 470);
  g.addColorStop(0, 'rgba(255,228,205,.34)');
  g.addColorStop(0.5, 'rgba(255,220,195,0)');
  g.addColorStop(0.82, 'rgba(150,85,60,.15)');
  g.addColorStop(1, 'rgba(80,42,30,.42)');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  // face contour (soft dark sides)
  g = x.createRadialGradient(cx, 262, 34, cx, 262, 128);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.62, 'rgba(190,120,90,.03)');
  g.addColorStop(1, 'rgba(120,64,46,.30)');
  x.save(); x.beginPath(); x.rect(cx-170, 60, 340, 430); x.clip();
  x.fillStyle = g; x.fillRect(cx-170, 60, 340, 430); x.restore();
  // forehead highlight (soft)
  g = x.createRadialGradient(cx, 172, 2, cx, 172, 46);
  g.addColorStop(0, 'rgba(255,240,225,.12)'); g.addColorStop(1, 'rgba(255,240,225,0)');
  x.fillStyle = g; x.fillRect(cx-52, 122, 104, 100);
  // soft blush
  for(const s of [-1, 1]){
    g = x.createRadialGradient(cx + s*44, 268, 1, cx + s*44, 268, 30);
    g.addColorStop(0, 'rgba(255,120,120,' + blushA + ')'); g.addColorStop(1, 'rgba(255,120,120,0)');
    x.fillStyle = g; x.fillRect(cx + s*44 - 32, 238, 64, 62);
  }
  // eyebrows
  for(const s of [-1, 1]){
    const ex = cx + s*27;
    x.save(); x.lineCap = 'round'; x.strokeStyle = opt.brow || '#3a2418'; x.globalAlpha = 0.9; x.lineWidth = browW;
    x.beginPath(); x.moveTo(ex - s*14, 197); x.quadraticCurveTo(ex + s*5, 186, ex + s*22, 195); x.stroke();
    x.restore();
  }
  // eyes
  for(const s of [-1, 1]){
    const ex = cx + s*28, ey = 225;
    x.save(); x.translate(ex, ey - 1); x.scale(1.26, 1.24); x.translate(-ex, -(ey - 1));
    g = x.createRadialGradient(ex, ey - 2, 2, ex, ey - 2, 22);
    g.addColorStop(0, 'rgba(130,70,55,.20)'); g.addColorStop(1, 'rgba(130,70,55,0)');
    x.fillStyle = g; x.fillRect(ex-24, ey-24, 48, 44);
    const eyePath = ()=>{
      x.beginPath();
      x.moveTo(ex - 15, ey + 1);
      x.quadraticCurveTo(ex - 1, ey - 12, ex + 14, ey);
      x.quadraticCurveTo(ex + 2, ey + 8, ex - 15, ey + 1);
      x.closePath();
    };
    x.save(); eyePath(); x.fillStyle = '#f8f4ef'; x.fill(); x.restore();
    x.save(); eyePath(); x.clip();
    g = x.createRadialGradient(ex, ey - 1, 1, ex, ey - 1, 8.5);
    g.addColorStop(0, opt.iris || '#7a5230'); g.addColorStop(0.55, opt.iris2 || '#4c2f18'); g.addColorStop(1, '#1d120b');
    x.fillStyle = g; x.beginPath(); x.arc(ex, ey - 1.2, 8.2, 0, Math.PI*2); x.fill();
    x.fillStyle = '#120b07'; x.beginPath(); x.arc(ex, ey - 1.2, 3.7, 0, Math.PI*2); x.fill();
    x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.arc(ex - 2.6, ey - 4.4, 2.0, 0, Math.PI*2); x.fill();
    x.fillStyle = 'rgba(255,255,255,.45)'; x.beginPath(); x.arc(ex + 2.4, ey + 1.6, 1.1, 0, Math.PI*2); x.fill();
    x.fillStyle = 'rgba(60,30,20,.18)'; x.fillRect(ex-16, ey-13, 32, 4.5);
    x.restore();
    // upper lash line + wing + crease + lower lash
    x.save(); x.lineCap = 'round'; x.strokeStyle = '#1e120d'; x.lineWidth = 3.1 * lashA;
    x.beginPath(); x.moveTo(ex - 16, ey + 1); x.quadraticCurveTo(ex - 1, ey - 12, ex + 15, ey - 0.5); x.stroke();
    x.lineWidth = 2.2 * lashA; x.beginPath(); x.moveTo(ex + s*14, ey - 0.5); x.lineTo(ex + s*19, ey - 3.2); x.stroke();
    x.strokeStyle = 'rgba(120,70,52,.42)'; x.lineWidth = 1.4;
    x.beginPath(); x.moveTo(ex - 13, ey - 9); x.quadraticCurveTo(ex, ey - 17, ex + 13, ey - 9); x.stroke();
    x.strokeStyle = 'rgba(60,35,25,.35)'; x.lineWidth = 1.2;
    x.beginPath(); x.moveTo(ex - 8, ey + 5.5); x.quadraticCurveTo(ex + 2, ey + 8.5, ex + 11, ey + 4); x.stroke();
    x.restore();
    x.restore();
  }
  // nose
  g = x.createLinearGradient(cx - 14, 0, cx + 14, 0);
  g.addColorStop(0, 'rgba(150,90,65,.13)'); g.addColorStop(0.5, 'rgba(255,240,225,0)'); g.addColorStop(1, 'rgba(150,90,65,.13)');
  x.fillStyle = g; x.fillRect(cx-14, 232, 28, 56);
  x.save(); x.strokeStyle = 'rgba(255,245,235,.2)'; x.lineWidth = 2.6; x.lineCap='round';
  x.beginPath(); x.moveTo(cx, 244); x.lineTo(cx, 272); x.stroke(); x.restore();
  g = x.createRadialGradient(cx, 278, 1, cx, 278, 10);
  g.addColorStop(0, 'rgba(255,245,235,.4)'); g.addColorStop(1, 'rgba(255,245,235,0)');
  x.fillStyle = g; x.fillRect(cx-10, 268, 20, 20);
  x.fillStyle = 'rgba(120,66,48,.30)';
  x.beginPath(); x.ellipse(cx, 292, 12, 3.4, 0, 0, Math.PI*2); x.fill();
  x.fillStyle = 'rgba(70,35,28,.6)';
  x.beginPath(); x.ellipse(cx - 7.5, 288.5, 3.2, 1.9, -0.25, 0, Math.PI*2); x.fill();
  x.beginPath(); x.ellipse(cx + 7.5, 288.5, 3.2, 1.9, 0.25, 0, Math.PI*2); x.fill();
  // philtrum
  x.fillStyle = 'rgba(140,80,60,.12)'; x.fillRect(cx-1.5, 296, 3, 16);
  // lips
  x.fillStyle = lipC;
  x.beginPath();
  x.moveTo(cx - 21, 322); x.quadraticCurveTo(cx - 9, 312.5, cx - 2.2, 317.5);
  x.quadraticCurveTo(cx, 319, cx + 2.2, 317.5); x.quadraticCurveTo(cx + 9, 312.5, cx + 21, 322);
  x.quadraticCurveTo(cx, 327.5, cx - 21, 322); x.closePath(); x.fill();
  const lg = x.createLinearGradient(0, 322, 0, 343);
  lg.addColorStop(0, opt.lip2 || '#d98b83'); lg.addColorStop(1, lipC);
  x.fillStyle = lg;
  x.beginPath();
  x.moveTo(cx - 19, 323); x.quadraticCurveTo(cx, 344, cx + 19, 323);
  x.quadraticCurveTo(cx, 328.5, cx - 19, 323); x.closePath(); x.fill();
  // mouth line (gentle smile)
  x.strokeStyle = 'rgba(92,40,34,.62)'; x.lineWidth = 1.8; x.lineCap = 'round';
  x.beginPath(); x.moveTo(cx - 21, 320.5); x.quadraticCurveTo(cx - 10, 324.8, cx, 324.4); x.quadraticCurveTo(cx + 10, 324.8, cx + 21, 320.5); x.stroke();
  x.strokeStyle = 'rgba(100,50,40,.35)'; x.lineWidth = 1.4;
  x.beginPath(); x.moveTo(cx - 21, 320.5); x.lineTo(cx - 23.8, 318.2); x.stroke();
  x.beginPath(); x.moveTo(cx + 21, 320.5); x.lineTo(cx + 23.8, 318.2); x.stroke();
  // lower lip highlight + under-lip shadow
  g = x.createRadialGradient(cx, 331, 1, cx, 331, 9);
  g.addColorStop(0, 'rgba(255,235,230,.5)'); g.addColorStop(1, 'rgba(255,235,230,0)');
  x.fillStyle = g; x.fillRect(cx-10, 324, 20, 14);
  x.fillStyle = 'rgba(140,80,60,.14)';
  x.beginPath(); x.ellipse(cx, 347, 13, 3, 0, 0, Math.PI*2); x.fill();
  return T.tex(c);
};

/* translucent helmet visor glass */
T.visor = function(){
  const {c,x} = T.cnv(128,128);
  let g = x.createLinearGradient(0,0,0,128);
  g.addColorStop(0,'rgba(170,225,255,.62)'); g.addColorStop(0.5,'rgba(150,205,255,.30)'); g.addColorStop(1,'rgba(140,200,255,.12)');
  x.fillStyle = g; x.fillRect(0,0,128,128);
  x.save(); x.globalCompositeOperation = 'lighter';
  x.strokeStyle = 'rgba(255,255,255,.42)'; x.lineWidth = 12;
  x.beginPath(); x.moveTo(-10, 84); x.lineTo(64, 10); x.stroke();
  x.strokeStyle = 'rgba(255,255,255,.2)'; x.lineWidth = 6;
  x.beginPath(); x.moveTo(36, 120); x.lineTo(110, 46); x.stroke();
  x.restore();
  x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(0,0,128,4);
  return T.tex(c);
};

/* wall mirror (for homes & fitting rooms) */
T.mirror = function(){
  const {c,x} = T.cnv(256,512);
  let g = x.createLinearGradient(0,0,256,512);
  g.addColorStop(0,'#dbe7f5'); g.addColorStop(0.42,'#a9bdd6'); g.addColorStop(0.72,'#7f95b2'); g.addColorStop(1,'#55678a');
  x.fillStyle = g; x.fillRect(0,0,256,512);
  x.save(); x.globalCompositeOperation = 'lighter';
  x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 34;
  x.beginPath(); x.moveTo(-20, 190); x.lineTo(170, 0); x.stroke();
  x.strokeStyle = 'rgba(255,255,255,.18)'; x.lineWidth = 14;
  x.beginPath(); x.moveTo(30, 512); x.lineTo(256, 286); x.stroke();
  x.restore();
  // reflected warm room glow at bottom
  g = x.createLinearGradient(0, 300, 0, 512);
  g.addColorStop(0,'rgba(255,214,150,0)'); g.addColorStop(1,'rgba(255,214,150,.28)');
  x.fillStyle = g; x.fillRect(0,300,256,212);
  const vg = x.createRadialGradient(128,256,120,128,256,330);
  vg.addColorStop(0,'rgba(0,0,0,0)'); vg.addColorStop(1,'rgba(8,12,26,.45)');
  x.fillStyle = vg; x.fillRect(0,0,256,512);
  return T.tex(c);
};

/* patterned rug */
T.rug = function(c1, c2, c3){
  c1 = c1 || '#5a3a4a'; c2 = c2 || '#8a5a6a'; c3 = c3 || '#e8d8c8';
  const {c,x} = T.cnv(256,256);
  x.fillStyle = c1; x.fillRect(0,0,256,256);
  x.strokeStyle = c3; x.lineWidth = 10; x.strokeRect(10,10,236,236);
  x.strokeStyle = c2; x.lineWidth = 4; x.strokeRect(26,26,204,204);
  x.fillStyle = c2;
  for(let i=0;i<5;i++) for(let j=0;j<5;j++){
    if((i+j)%2===0){ x.globalAlpha = 0.55; x.fillRect(50+i*33, 50+j*33, 22, 22); }
  }
  x.globalAlpha = 1;
  x.strokeStyle = c3; x.lineWidth = 3; x.strokeRect(76,76,104,104);
  return T.tex(c);
};

/* striped shop awning */
T.awning = function(c1, c2){
  c1 = c1 || '#9b2335'; c2 = c2 || '#f4e9d8';
  const {c,x} = T.cnv(256,64);
  x.fillStyle = c2; x.fillRect(0,0,256,64);
  x.fillStyle = c1; for(let i=0;i<8;i+=2) x.fillRect(i*32,0,32,64);
  const g = x.createLinearGradient(0,0,0,64);
  g.addColorStop(0,'rgba(0,0,0,.28)'); g.addColorStop(0.5,'rgba(0,0,0,0)'); g.addColorStop(1,'rgba(0,0,0,.22)');
  x.fillStyle = g; x.fillRect(0,0,256,64);
  return T.tex(c);
};

/* (wet asphalt roughness) */

/* sidewalk paving tiles */
T.paving = function(){
  const {c,x} = T.cnv(128,128);
  x.fillStyle = '#242a3c'; x.fillRect(0,0,128,128);
  x.strokeStyle = 'rgba(8,10,20,.75)'; x.lineWidth = 2;
  for(let i=0;i<=4;i++){ x.beginPath(); x.moveTo(i*32,0); x.lineTo(i*32,128); x.stroke(); x.beginPath(); x.moveTo(0,i*32); x.lineTo(128,i*32); x.stroke(); }
  for(let i=0;i<3;i++){ x.fillStyle='rgba(255,255,255,.035)'; x.fillRect((Math.random()*4|0)*32+2, (Math.random()*4|0)*32+2, 28, 28); }
  return T.tex(c, {repeat:[1,1]});
};

/* night sky equirect for sky dome */
T.sky = function(){
  const {c,x} = T.cnv(1024,512);
  const g = x.createLinearGradient(0,0,0,512);
  g.addColorStop(0.0,'#03051a');
  g.addColorStop(0.35,'#070b28');
  g.addColorStop(0.58,'#141238');
  g.addColorStop(0.72,'#2c1b4a');
  g.addColorStop(0.80,'#4a2a52');
  g.addColorStop(0.84,'#1a1328');
  g.addColorStop(1.0,'#060812');
  x.fillStyle=g; x.fillRect(0,0,1024,512);
  // stars
  for(let i=0;i<260;i++){
    const sy = Math.random()*330;
    x.fillStyle = 'rgba(255,255,255,'+(0.25+Math.random()*0.7)+')';
    const s = Math.random()<0.9 ? 1 : 2;
    x.fillRect(Math.random()*1024, sy, s, s);
  }
  // city glow near horizon
  for(let i=0;i<5;i++){
    const gx = 120 + i*200 + Math.random()*40;
    const rg = x.createRadialGradient(gx, 400, 0, gx, 400, 190);
    rg.addColorStop(0, i%2? 'rgba(255,140,90,.20)':'rgba(255,90,150,.16)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = rg; x.fillRect(0,200,1024,312);
  }
  const t = T.tex(c); t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
};

/* skyline backdrop for interior windows */
T.skyline = function(opt){
  opt = opt || {};
  const W = 1024, H = 384;
  const {c,x} = T.cnv(W,H);
  const mode = opt.mode || 'city';
  const g = x.createLinearGradient(0,0,0,H);
  if(mode==='dawn'){
    g.addColorStop(0,'#1a2350'); g.addColorStop(0.55,'#5a3f6e'); g.addColorStop(0.8,'#e08a6a'); g.addColorStop(1,'#ffd9a0');
  } else {
    g.addColorStop(0,'#040720'); g.addColorStop(0.55,'#151540'); g.addColorStop(0.85,'#4a2456'); g.addColorStop(1,'#2a1636');
  }
  x.fillStyle=g; x.fillRect(0,0,W,H);
  for(let i=0;i<90;i++){ x.fillStyle='rgba(255,255,255,'+(0.3+Math.random()*0.6)+')'; x.fillRect(Math.random()*W, Math.random()*H*0.5, 1.5, 1.5); }
  // moon
  x.fillStyle='#fff4cf'; x.beginPath(); x.arc(820, 86, 26, 0, Math.PI*2); x.fill();
  x.fillStyle='rgba(255,244,207,.16)'; x.beginPath(); x.arc(820, 86, 60, 0, Math.PI*2); x.fill();
  const horizon = H*0.78;
  const rnd = (()=>{ let s=opt.seed||13; return ()=>{ s=(s*9301+49297)%233280; return s/233280; }; })();
  // far skyline
  x.fillStyle='#0a0e26';
  for(let px=0; px<W; ){
    const bw = 26+Math.floor(rnd()*46), bh = 40+rnd()*150;
    x.fillRect(px, horizon-bh, bw, bh+20);
    px += bw+2;
  }
  // near skyline with windows
  for(let px= -10; px<W; ){
    const bw = 44+Math.floor(rnd()*70), bh = 60+rnd()*190;
    const by = horizon-bh;
    x.fillStyle = '#070a1b'; x.fillRect(px, by, bw, bh+40);
    const cols = Math.floor(bw/12), rows = Math.floor(bh/14);
    for(let i=0;i<cols;i++) for(let j=0;j<rows;j++){
      if(rnd()<0.36){
        x.fillStyle = ['#ffd9a0','#ffc078','#9fd4ff','#ffe9c4','#ff9fc4'][Math.floor(rnd()*5)];
        x.globalAlpha = 0.5+rnd()*0.5;
        x.fillRect(px+5+i*12, by+6+j*14, 6, 7);
      }
    }
    x.globalAlpha=1;
    // rooftop beacon
    if(rnd()<0.3){ x.fillStyle='#ff4d6d'; x.fillRect(px+bw/2-1, by-5, 3, 5); }
    px += bw + 3 + Math.floor(rnd()*10);
  }
  // N Seoul tower silhouette
  if(mode!=='river' && opt.tower !== false){
    const tx = opt.towerX || 240;
    x.fillStyle = '#0a0e26';
    x.beginPath(); x.moveTo(tx-120, horizon); x.quadraticCurveTo(tx-30, horizon-72, tx, horizon-78); x.quadraticCurveTo(tx+40, horizon-60, tx+130, horizon); x.closePath(); x.fill();
    x.fillRect(tx-4, horizon-158, 8, 84);
    x.fillRect(tx-16, horizon-148, 32, 12);
    x.fillRect(tx-10, horizon-168, 20, 8);
    x.fillStyle='rgba(255,120,150,.9)'; x.fillRect(tx-17,horizon-145,5,4); x.fillRect(tx+12,horizon-145,5,4);
    x.fillStyle='rgba(255,200,120,.85)'; x.fillRect(tx-2,horizon-184,4,16);
  }
  if(mode==='river' || mode==='han'){
    // river water bottom
    const wy = H*0.80;
    const wg = x.createLinearGradient(0,wy,0,H);
    wg.addColorStop(0,'#0a1236'); wg.addColorStop(1,'#050818');
    x.fillStyle=wg; x.fillRect(0,wy,W,H-wy);
    // bridge (반포대교 style)
    x.strokeStyle='#1a2148'; x.lineWidth=6; x.beginPath(); x.moveTo(0, wy+34); x.lineTo(W, wy+34); x.stroke();
    for(let px=40; px<W; px+=72){
      x.fillStyle='#141a3c'; x.fillRect(px-3, wy+10, 6, 44);
      x.fillStyle='rgba(255,214,140,.95)';
      for(let k=6;k<68;k+=12){ x.beginPath(); x.arc(px+k, wy+34+16, 2.2, 0, Math.PI*2); x.fill(); }
      // reflection column
      const rg = x.createLinearGradient(0,wy+42,0,H);
      rg.addColorStop(0,'rgba(255,200,120,.35)'); rg.addColorStop(1,'rgba(255,200,120,0)');
      x.fillStyle=rg; x.fillRect(px+8, wy+44, 52, H-wy-44);
    }
    // rainbow fountain (달빛무지개분수) dots
    for(let px=20; px<W; px+=26){
      x.fillStyle = ['#ff7eb6','#ffd166','#5ce1e6','#b197fc'][(px/26|0)%4];
      x.globalAlpha=0.7; x.fillRect(px, wy+70+Math.random()*30, 3, 10); x.globalAlpha=1;
    }
    // lights reflection dots
    for(let i=0;i<70;i++){
      x.fillStyle='rgba(255,220,160,'+(0.12+Math.random()*0.25)+')';
      x.fillRect(Math.random()*W, wy+50+Math.random()*(H-wy-60), 2+Math.random()*3, 8+Math.random()*16);
    }
  }
  return T.tex(c);
};

/* environment cube (wet reflections) */
T.envCube = function(){
  const faces = [];
  const mk = (kind)=>{
    const {c,x} = T.cnv(64,64);
    if(kind==='top'){ x.fillStyle='#0b1236'; x.fillRect(0,0,64,64); }
    else if(kind==='bottom'){ x.fillStyle='#04050c'; x.fillRect(0,0,64,64); }
    else {
      const g = x.createLinearGradient(0,0,0,64);
      g.addColorStop(0,'#0a1030'); g.addColorStop(0.5,'#1c1b4c'); g.addColorStop(0.72,'#5a2a5a'); g.addColorStop(1,'#0d0e20');
      x.fillStyle=g; x.fillRect(0,0,64,64);
      const blobs = [['#ff4d8d',0.2,14],['#ffd166',0.45,12],['#5ce1e6',0.7,12],['#ff9f1c',0.9,10]];
      for(const b of blobs){
        const rg = x.createRadialGradient(b[1]*64, 42, 0, b[1]*64, 42, b[2]*1.6);
        rg.addColorStop(0, b[0]); rg.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle=rg; x.fillRect(0,0,64,64);
      }
    }
    return c;
  };
  // order: +x, -x, +y, -y, +z, -z
  faces.push(mk('side'), mk('side'), mk('top'), mk('bottom'), mk('side'), mk('side'));
  const cube = new THREE.CubeTexture(faces);
  cube.needsUpdate = true;
  cube.encoding = THREE.sRGBEncoding;
  return cube;
};

/* realty wall map */
T.cityMap = function(){
  const {c,x} = T.cnv(512,384);
  x.fillStyle='#101a2c'; x.fillRect(0,0,512,384);
  x.strokeStyle='#22355a'; x.lineWidth=1;
  for(let i=0;i<16;i++){ x.beginPath(); x.moveTo(i*34,0); x.lineTo(i*34,384); x.stroke(); x.beginPath(); x.moveTo(0,i*34); x.lineTo(512,i*34); x.stroke(); }
  x.strokeStyle='#3ec6e0'; x.lineWidth=10;
  for(const p of [110,256,402]){ x.beginPath(); x.moveTo(p,0); x.lineTo(p,384); x.stroke(); x.beginPath(); x.moveTo(0,p*0.86); x.lineTo(512,p*0.86); x.stroke(); }
  const pins = [[110,256],[256,256],[402,150],[180,330],[330,90]];
  pins.forEach((p,i)=>{
    x.fillStyle = i%2? '#ff4d8d':'#ffd166';
    x.beginPath(); x.arc(p[0], p[1], 9, 0, Math.PI*2); x.fill();
    x.fillStyle='rgba(0,0,0,.5)'; x.beginPath(); x.arc(p[0],p[1],3,0,Math.PI*2); x.fill();
  });
  x.fillStyle='#e6f4ff'; x.font='700 22px '+KFONT; x.textAlign='left'; x.textBaseline='top';
  x.fillText('명동 일대 매물 지도', 16, 14);
  return T.tex(c);
};

/* bookshelf front texture */
T.books = function(){
  const {c,x} = T.cnv(256,256);
  x.fillStyle='#2a1c12'; x.fillRect(0,0,256,256);
  const palette = ['#e63946','#f1faee','#a8dadc','#457b9d','#ffb703','#fb8500','#8ecae6','#b197fc','#90be6d','#ff8fab'];
  for(let r=0;r<5;r++){
    const y0 = 8 + r*50;
    x.fillStyle='#1a1009'; x.fillRect(4, y0+40, 248, 5);
    let px = 8;
    while(px < 246){
      const bw = 5+Math.floor(Math.random()*11), bh = 26+Math.floor(Math.random()*14);
      x.fillStyle = palette[Math.floor(Math.random()*palette.length)];
      x.fillRect(px, y0+40-bh, bw, bh);
      x.fillStyle='rgba(255,255,255,.25)'; x.fillRect(px+1, y0+44-bh, bw-2, 2);
      px += bw+1;
    }
  }
  return T.tex(c);
};

/* store showcase window (department store ground floor) */
T.showcase = function(){
  const {c,x} = T.cnv(640,256);
  const g = x.createLinearGradient(0,0,0,256);
  g.addColorStop(0,'#2a1630'); g.addColorStop(0.6,'#5a2a3a'); g.addColorStop(1,'#2a1220');
  x.fillStyle=g; x.fillRect(0,0,640,256);
  // arch lights
  for(let i=0;i<8;i++){
    const rg = x.createRadialGradient(40+i*80, 30, 0, 40+i*80, 30, 60);
    rg.addColorStop(0,'rgba(255,214,140,.85)'); rg.addColorStop(1,'rgba(255,214,140,0)');
    x.fillStyle=rg; x.fillRect(0,0,640,160);
  }
  // mannequins
  const cols = ['#ff4d8d','#ffd166','#5ce1e6','#ffffff'];
  for(let i=0;i<4;i++){
    const mx = 110 + i*140;
    x.fillStyle = 'rgba(8,6,14,.82)';
    x.beginPath(); x.arc(mx, 96, 15, 0, Math.PI*2); x.fill();          // head
    T.roundRect(x, mx-24, 112, 48, 92, 14); x.fill();                 // coat
    x.fillStyle = cols[i]; x.globalAlpha = 0.9; T.roundRect(x, mx-21, 114, 42, 78, 12); x.fill(); x.globalAlpha=1;
    x.fillStyle='rgba(8,6,14,.82)'; x.fillRect(mx-15, 204, 11, 52); x.fillRect(mx+4, 204, 11, 52);
  }
  // gift boxes
  x.fillStyle='#ff4d6d'; x.fillRect(24,196,52,52);
  x.fillStyle='#fff'; x.fillRect(46,196,8,52); x.fillRect(24,218,52,7);
  x.fillStyle='#ffd166'; x.fillRect(566,186,52,62);
  x.fillStyle='#ff4d8d'; x.fillRect(588,186,8,62); x.fillRect(566,212,52,7);
  x.fillStyle='#fff3d0'; x.font='900 30px '+KFONT; x.textAlign='center'; x.fillText('MERRY CHRISTMAS', 320, 46);
  return T.tex(c);
};

/* hazard floor stripes for tuning shop */
T.hazard = function(){
  const {c,x} = T.cnv(128,128);
  x.fillStyle='#1a1d24'; x.fillRect(0,0,128,128);
  x.strokeStyle='#ffc531'; x.lineWidth=14;
  for(let i=-128;i<256;i+=48){ x.beginPath(); x.moveTo(i,128); x.lineTo(i+128,0); x.stroke(); }
  return T.tex(c,{repeat:[2,2]});
};

/* poster */
T.poster = function(title, sub, bg, fg){
  const {c,x} = T.cnv(256,360);
  x.fillStyle = bg || '#1b1440'; x.fillRect(0,0,256,360);
  x.strokeStyle = fg || '#ffd166'; x.lineWidth = 8; x.strokeRect(10,10,236,340);
  x.fillStyle = fg || '#ffd166'; x.textAlign='center'; x.font='900 52px '+KFONT;
  const words = title.split('\n');
  words.forEach((w,i)=> x.fillText(w, 128, 130+i*62));
  x.font='700 24px '+KFONT; x.fillStyle='rgba(255,255,255,.85)';
  (sub||'').split('\n').forEach((w,i)=> x.fillText(w, 128, 270+i*34));
  return T.tex(c);
};

/* floating portal label pill (sprite) */
T.label = function(text, sub, color){
  color = color || '#ffd166';
  const {c,x} = T.cnv(512,170);
  x.fillStyle='rgba(8,10,24,.86)'; T.roundRect(x, 10, 26, 492, 112, 56); x.fill();
  x.strokeStyle=color; x.lineWidth=6; T.roundRect(x, 10, 26, 492, 112, 56); x.stroke();
  x.fillStyle='#ffffff'; x.textAlign='center'; x.textBaseline='middle';
  x.font='900 50px '+KFONT;
  x.shadowColor=color; x.shadowBlur=14;
  x.fillText(text, 256, sub ? 68 : 82);
  if(sub){ x.shadowBlur=0; x.font='700 26px '+KFONT; x.fillStyle=color; x.fillText(sub, 256, 110); }
  // pointer
  x.shadowBlur=0; x.fillStyle=color; x.beginPath(); x.moveTo(232,132); x.lineTo(256,164); x.lineTo(280,132); x.closePath(); x.fill();
  return T.tex(c);
};

/* film canvas (cinema screen) — drawn each frame */
T.drawFilm = function(x, W, H, t, dur){
  const g = x.createLinearGradient(0,0,0,H);
  g.addColorStop(0,'#050a26'); g.addColorStop(0.55,'#1b1550'); g.addColorStop(1,'#4a2460');
  x.fillStyle=g; x.fillRect(0,0,W,H);
  // stars
  let s = 11;
  const rnd = ()=>{ s=(s*9301+49297)%233280; return s/233280; };
  for(let i=0;i<70;i++){
    const sx = rnd()*W, sy = rnd()*H*0.55;
    x.fillStyle='rgba(255,255,255,'+(0.35+0.6*Math.abs(Math.sin(t*1.5+i)))+')';
    x.fillRect(sx, sy, 1.6, 1.6);
  }
  // moon
  x.fillStyle='#fff2cf'; x.beginPath(); x.arc(W*0.8, H*0.22, 24, 0, Math.PI*2); x.fill();
  x.fillStyle='rgba(255,242,207,.16)'; x.beginPath(); x.arc(W*0.8, H*0.22, 52, 0, Math.PI*2); x.fill();
  // skyline layers scrolling
  const drawSky = (offset, base, col, winCol)=>{
    x.fillStyle = col;
    let px = -offset % 90 - 90;
    let k = 0;
    while(px < W+90){
      const rr = Math.abs(Math.sin(k*12.9898 + offset*0.001)*43758.5453) % 1;
      const bw = 36 + rr*46, bh = 34 + ((rr*7)%1)*84;
      x.fillRect(px, base-bh, bw, bh+80);
      for(let wy = base-bh+8; wy < base-6; wy+=13){
        for(let wx = px+5; wx < px+bw-5; wx+=10){
          const q = Math.abs(Math.sin(wx*0.37 + wy*0.13 + k)) % 1;
          if(q < 0.42){ x.fillStyle = winCol; x.globalAlpha = 0.55+q; x.fillRect(wx, wy, 5, 6); x.globalAlpha=1; x.fillStyle=col; }
        }
      }
      px += bw + 4; k++;
    }
  };
  drawSky(t*6 + 40, H*0.74, '#0b1030', '#ffcf8a');
  drawSky(t*14 + 140, H*0.86, '#070a1e', '#ffd9a0');
  drawSky(t*26 + 60, H*1.02, '#04060f', '#9fd4ff');
  // traffic light streaks
  for(let i=0;i<8;i++){
    const ly = H*0.88 + (i%3)*8;
    const lx = ((t*(40+i*11) + i*130) % (W+120)) - 60;
    x.fillStyle = i%2? 'rgba(255,80,110,.9)':'rgba(255,220,150,.9)';
    x.fillRect(lx, ly, 26, 2.5);
  }
  // snow
  for(let i=0;i<90;i++){
    const fx = (rnd()*W + Math.sin(t*0.8+i)*14 + W) % W;
    const fy = (rnd()*H + t*(14 + (i%5)*6)) % H;
    x.fillStyle='rgba(255,255,255,'+(0.35+ (i%4)*0.15)+')';
    x.beginPath(); x.arc(fx, fy, 1.2 + (i%3)*0.6, 0, Math.PI*2); x.fill();
  }
  // vignette bottom
  const bg = x.createLinearGradient(0,H*0.7,0,H);
  bg.addColorStop(0,'rgba(0,0,0,0)'); bg.addColorStop(1,'rgba(0,0,0,.72)');
  x.fillStyle=bg; x.fillRect(0,H*0.7,W,H*0.3);
  // title
  x.textAlign='center'; x.textBaseline='middle';
  if(t < 2.6){
    const a = Math.min(1, t/0.5) * Math.min(1, (2.6-t)/0.5);
    x.globalAlpha = a; x.fillStyle='#fff'; x.shadowColor='#ff6b9d'; x.shadowBlur=24;
    x.font='900 54px '+KFONT; x.fillText('크리스마스의 서울', W/2, H*0.44);
    x.shadowBlur=0; x.font='700 18px '+BFONT; x.fillStyle='#ffd166'; x.fillText('A SEOUL CHRISTMAS NIGHT', W/2, H*0.44+46);
    x.globalAlpha=1;
  } else if(t < dur-1.6){
    const lines = ['눈 내리는 명동, 오늘도 달린다', '따뜻한 칼국수 한 그릇의 기적', '올해도 메리 크리스마스 🎄'];
    const idx = Math.floor((t-2.6)/1.9) % lines.length;
    const lt = (t-2.6) % 1.9;
    const a = Math.min(1, lt/0.3) * Math.min(1, (1.9-lt)/0.3);
    x.globalAlpha = a; x.fillStyle='#fff'; x.shadowColor='#000'; x.shadowBlur=10;
    x.font='700 26px '+KFONT; x.fillText(lines[idx], W/2, H*0.86);
    x.globalAlpha=1; x.shadowBlur=0;
  } else {
    const a = Math.min(1, (t-(dur-1.6))/0.6);
    x.globalAlpha = a; x.fillStyle='#fff'; x.shadowColor='#ffd166'; x.shadowBlur=26;
    x.font='900 52px '+KFONT; x.fillText('메리 크리스마스 🎄', W/2, H*0.45);
    x.shadowBlur=0; x.font='600 17px '+KFONT; x.fillStyle='rgba(255,255,255,.8)';
    x.fillText('신명백화점 시네마 · 상영 종료', W/2, H*0.45+52);
    x.globalAlpha=1;
  }
  // film bars top/bottom
  x.fillStyle='#000'; x.fillRect(0,0,W,14); x.fillRect(0,H-14,W,14);
};

/* ---------- WebAudio ---------- */
SR.Audio = {
  ctx:null, master:null, eng:null, engGain:null, engFilter:null, muted:false, ready:false,
  init(){
    if(this.ready) return;
    try{
      const AC = window.AudioContext || window.webkitAudioContext;
      if(!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.ctx.destination);
      // engine: two oscillators → lowpass → gain
      this.engGain = this.ctx.createGain(); this.engGain.gain.value = 0;
      this.engFilter = this.ctx.createBiquadFilter(); this.engFilter.type='lowpass'; this.engFilter.frequency.value = 400;
      const o1 = this.ctx.createOscillator(); o1.type='sawtooth'; o1.frequency.value=55;
      const o2 = this.ctx.createOscillator(); o2.type='square'; o2.frequency.value=27.5;
      const g2 = this.ctx.createGain(); g2.gain.value = 0.5;
      o1.connect(this.engFilter); o2.connect(g2); g2.connect(this.engFilter);
      this.engFilter.connect(this.engGain); this.engGain.connect(this.master);
      o1.start(); o2.start();
      this.eng = {o1:o1, o2:o2};
      this.ready = true;
    }catch(e){ this.ready = false; }
  },
  resume(){ if(this.ctx && this.ctx.state==='suspended'){ try{ this.ctx.resume(); }catch(e){} } },
  setMuted(m){ this.muted = !!m; if(this.master) this.master.gain.value = this.muted ? 0 : 0.55; },
  engine(ratio, active, kind){
    if(!this.ready) return;
    const t = this.ctx.currentTime;
    const r = U.clamp(ratio, 0, 1.4);
    const K = kind || 'scooter';
    // 탈것별 엔진음 성격: 스쿠터(기본) · 바이크(높고 날카로운 배기) · 슈퍼카(V12 저음 포효) · 헬기(터빈+로터)
    const f1 = K === 'bike' ? 72 + r*210 : K === 'super' ? 42 + r*170 : K === 'heli' ? 88 + r*55 : 48 + r*110;
    const f2 = K === 'bike' ? 36 + r*105 : K === 'super' ? 21 + r*85 : K === 'heli' ? 44 + r*180 : 24 + r*55;
    const cut = K === 'bike' ? 420 + r*1700 : K === 'super' ? 220 + r*950 : K === 'heli' ? 520 + r*700 : 280 + r*1100;
    const lv = K === 'super' ? 0.055 + r*0.06 : K === 'bike' ? 0.045 + r*0.055 : K === 'heli' ? 0.035 + r*0.03 : 0.035 + r*0.045;
    try{
      this.eng.o1.frequency.setTargetAtTime(f1, t, 0.08);
      this.eng.o2.frequency.setTargetAtTime(f2, t, 0.08);
      this.engFilter.frequency.setTargetAtTime(cut, t, 0.1);
      this.engGain.gain.setTargetAtTime(active && !this.muted ? lv : 0, t, 0.12);
    }catch(e){}
  },
  tone(freq, t0, dur, type, vol, slide){
    if(!this.ready || this.muted) return;
    try{
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type || 'sine'; o.frequency.value = freq;
      if(slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t0 + dur);
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol||0.15, t0+0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0+dur);
      o.connect(g); g.connect(this.master); o.start(t0); o.stop(t0+dur+0.03);
    }catch(e){}
  },
  sfx(name){
    if(!this.ready || this.muted) return;
    const c = this.ctx.currentTime;
    if(name==='tap') this.tone(1050, c, 0.05, 'triangle', 0.07);
    else if(name==='buy'){ this.tone(880, c, 0.09, 'triangle', 0.13); this.tone(1318, c+0.08, 0.12, 'triangle', 0.13); this.tone(1760, c+0.17, 0.2, 'sine', 0.12); }
    else if(name==='cash'){ this.tone(1318, c, 0.08, 'square', 0.06); this.tone(1568, c+0.07, 0.08, 'square', 0.06); this.tone(2093, c+0.14, 0.22, 'square', 0.06); }
    else if(name==='ok'){ this.tone(660, c, 0.09, 'sine', 0.13); this.tone(990, c+0.1, 0.16, 'sine', 0.13); }
    else if(name==='err'){ this.tone(180, c, 0.16, 'sawtooth', 0.09, 110); }
    else if(name==='buzz'){ this.tone(110, c, 0.32, 'sawtooth', 0.14, 70); this.tone(92, c+0.02, 0.3, 'square', 0.08); }
    else if(name==='honk'){ this.tone(392, c, 0.16, 'square', 0.07); this.tone(330, c, 0.16, 'square', 0.07); }
    else if(name==='chime'){ this.tone(1568, c, 0.14, 'sine', 0.1); this.tone(2093, c+0.13, 0.2, 'sine', 0.1); }
    else if(name==='warp'){ this.tone(300, c, 0.25, 'sine', 0.1, 900); }
    else if(name==='drop'){ this.tone(240, c, 0.25, 'sine', 0.1, 90); }
    else if(name==='hit'){ this.tone(980, c, 0.07, 'square', 0.09, 1400); this.tone(520, c+0.04, 0.1, 'triangle', 0.08); }
    else if(name==='coin'){ this.tone(1320, c, 0.05, 'square', 0.07); this.tone(1760, c+0.05, 0.09, 'square', 0.07); }
    else if(name==='win'){ [784,988,1175,1568].forEach((f,i)=>this.tone(f, c+i*0.09, 0.2, 'triangle', 0.13)); }
    else if(name==='lose'){ this.tone(392, c, 0.18, 'sawtooth', 0.08, 220); this.tone(294, c+0.15, 0.3, 'sawtooth', 0.08, 140); }
    else if(name==='whistle'){ this.tone(1800, c, 0.5, 'sine', 0.08, 2100); }
  }
};

/* localStorage safe helpers */
SR.store = {
  get(k, def){ try{ const v = localStorage.getItem('sr3d.'+k); return v==null ? def : JSON.parse(v); }catch(e){ return def; } },
  set(k, v){ try{ localStorage.setItem('sr3d.'+k, JSON.stringify(v)); }catch(e){} },
  del(k){ try{ localStorage.removeItem('sr3d.'+k); }catch(e){} }
};

})();
