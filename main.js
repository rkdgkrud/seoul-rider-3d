/* ===== main.js — 서울 배달 라이더 3D: 게임 루프 · 입력 · UI · 경제 ===== */
(function(){
'use strict';
const SR = window.SR, U = SR.U, D = SR.DATA, W = SR.World, I = SR.I, A = SR.Actors, S = SR.store;
const $ = id => document.getElementById(id);
const clamp = U.clamp;

/* ============ 상태 ============ */
const G = SR.G = {
  started:false, mode:'title',
  cash:D.startCash, hunger:D.startHunger, energy:D.startEnergy,
  timeMin:D.clockStart, day:24,
  scooterLv:1, boxLv:1,
  outfit:JSON.parse(JSON.stringify(D.defaultOutfit)),
  owned:[], homes:[], homeId:null,
  stats:{deliveries:0, violations:0, stops:0, earned:0, cake:0},
  buffs:{cine:0, rest:0},
  sound:true,
  stocks:{},
  delivery:null, call:null, callTimer:9,
  pos:{x:D.startPos.x, z:D.startPos.z, yaw:D.startPos.yaw},
  char:{x:0, z:0, yaw:0},
  speed:0, sigKey:null, sigCool:0, stopTimer:0, stopMark:null,
  carHitCool:0, fading:false, filmOn:false,
  receiptTimer:0, dockOn:false, sheetId:null, selStock:null, stockTick:0, tradeQty:1, tradeMode:'buy',
  lastPortal:null, homePreview:false, uiDirty:true, promptSpot:null, promptKey:'', navTarget:null, faceView:false
};

/* ============ 저장/불러오기 ============ */
function loadState(){
  G.cash = S.get('cash', D.startCash);
  G.hunger = S.get('hunger', D.startHunger);
  G.energy = S.get('energy', D.startEnergy);
  G.scooterLv = clamp(S.get('scooterLv', 1), 1, 4);
  G.boxLv = clamp(S.get('boxLv', 1), 1, 4);
  const o = S.get('outfit', null);
  if(o){
    for(const c of ['jacket','pants','helmet']) if(o[c]) G.outfit[c] = o[c];
  }
  G.owned = S.get('owned', []);
  G.homes = S.get('homes', []);
  G.homeId = S.get('homeId', null);
  const st = S.get('stats', null); if(st) Object.assign(G.stats, st);
  const bf = S.get('buffs', null); if(bf){ G.buffs.cine = bf.cine||0; G.buffs.rest = bf.rest||0; }
  G.sound = S.get('sound', true);
  G.day = S.get('day', 24);
  const nt = S.get('navTarget', null);
  G.navTarget = (nt && D.portals.some(p=>p.id===nt)) ? nt : null;
  const pos = S.get('pos', null); if(pos && isFinite(pos.x)) G.pos = pos;
  // 주식
  for(const d of D.stocks){
    const sv = S.get('stock.'+d.id, null);
    if(sv && isFinite(sv.p) && Array.isArray(sv.hist) && sv.hist.length > 3){
      G.stocks[d.id] = {p:sv.p, open:sv.open||d.price, hist:sv.hist.slice(-60), q:sv.q||0, avg:sv.avg||0};
    } else {
      // 초기 히스토리 생성 (저장 안 함)
      let seed = 0; for(let i=0;i<d.id.length;i++) seed += d.id.charCodeAt(i);
      const rnd = ()=>{ seed = (seed*9301+49297)%233280; return seed/233280; };
      const hist = []; let p = d.price * (0.94 + rnd()*0.1);
      for(let i=0;i<40;i++){ p = Math.max(100, p * Math.exp(d.drift + d.vol*0.55*(rnd()*2-1))); hist.push(Math.round(p)); }
      hist[hist.length-1] = d.price;
      G.stocks[d.id] = {p:d.price, open:d.price, hist:hist, q:0, avg:0};
    }
  }
}
function saveProfile(){
  S.set('cash', G.cash); S.set('hunger', Math.round(G.hunger)); S.set('energy', Math.round(G.energy));
  S.set('scooterLv', G.scooterLv); S.set('boxLv', G.boxLv);
  S.set('outfit', G.outfit); S.set('owned', G.owned); S.set('homes', G.homes); S.set('homeId', G.homeId);
  S.set('stats', G.stats); S.set('buffs', {cine:Math.round(G.buffs.cine), rest:Math.round(G.buffs.rest)});
  S.set('sound', G.sound);
  S.set('day', G.day);
  S.set('pos', {x:Math.round(G.pos.x*10)/10, z:Math.round(G.pos.z*10)/10, yaw:Math.round(G.pos.yaw*100)/100});
}
function saveStock(id){
  const s = G.stocks[id]; if(!s) return;
  S.set('stock.'+id, {p:Math.round(s.p*10)/10, open:s.open, hist:s.hist.map(v=>Math.round(v*10)/10), q:s.q, avg:s.avg});
}
function saveAllStocks(){ for(const d of D.stocks) saveStock(d.id); }
function saveAll(){ saveProfile(); saveAllStocks(); }

/* ============ 렌더러 · 씬 ============ */
const canvas = $('gl');
let renderer;
let lastErr = null;
const glOpts = [
  {canvas:canvas, antialias:true, powerPreference:'high-performance'},
  {canvas:canvas, antialias:false, powerPreference:'default'},
  {canvas:canvas, antialias:false, preserveDrawingBuffer:false},
];
for(const opt of glOpts){
  try{
    renderer = new THREE.WebGLRenderer(opt);
    break;
  }catch(e){ lastErr = e; }
}
if(!renderer){
  try{
    const gl1 = canvas.getContext('webgl', {antialias:false}) || canvas.getContext('experimental-webgl', {antialias:false});
    if(gl1) renderer = new THREE.WebGLRenderer({canvas:canvas, context:gl1});
  }catch(e){ lastErr = e; }
}
if(!renderer){
  $('loading').textContent = '이 기기(앱 화면)에서는 WebGL 3D가 차단돼 있어요. Safari로 열어 보시거나 캡처를 보내 주세요! (' + (lastErr ? lastErr.message : 'no context') + ')';
  throw lastErr || new Error('WebGL unavailable');
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;

const worldScene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(66, window.innerWidth/window.innerHeight, 0.1, 420);
const titleCam = new THREE.PerspectiveCamera(60, window.innerWidth/window.innerHeight, 0.1, 420);
const camInt = I.cam;

W.build(worldScene);
const scooter = A.buildScooter(); worldScene.add(scooter);
const charG = A.buildChar(); worldScene.add(charG); charG.visible = false;

function refreshLooks(){
  A.applyScooterLook(scooter, G.scooterLv, G.boxLv);
  A.applyRiderOutfit(scooter, G.outfit);
  A.applyCharOutfit(charG, G.outfit);
}

/* 카메라 상태 */
const chase = {x:0, y:4, z:30, yaw:Math.PI, init:false};
const icam = {x:0, y:2.4, z:8, yaw:0, lastDrag:-9, init:false};
const orbit = {yaw:0, lastDrag:-9}; // 도시 카메라 자유 시점 (화면 드래그)

function onResize(){
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  for(const c of [cam, titleCam, camInt]){ c.aspect = w/h; c.updateProjectionMatrix(); }
}
window.addEventListener('resize', onResize);

/* ============ UI 헬퍼 ============ */
function toast(msg, kind, ms){
  const box = $('toasts');
  const el = document.createElement('div');
  el.className = 'toast' + (kind ? ' '+kind : '');
  el.innerHTML = msg;
  box.appendChild(el);
  while(box.children.length > 4) box.removeChild(box.firstChild);
  setTimeout(()=>{ el.classList.add('out'); setTimeout(()=>{ if(el.parentNode) el.parentNode.removeChild(el); }, 380); }, ms || 2300);
}
function flash(){
  const f = $('flash'); f.classList.add('on');
  setTimeout(()=>f.classList.remove('on'), 380);
}
function openSheet(title, html, sheetId){
  $('sheetTitle').textContent = title;
  $('sheetBody').innerHTML = html;
  $('sheetWrap').classList.remove('hidden');
  G.sheetId = sheetId || null;
  $('sheetBody').scrollTop = 0;
  const s = SR.Audio; s.sfx('tap');
}
function closeSheet(){
  $('sheetWrap').classList.add('hidden');
  G.sheetId = null;
}
function sheetOpen(){ return !$('sheetWrap').classList.contains('hidden'); }

/* ============ HUD ============ */
const hudEls = {
  clock:$('hClock'), date:$('hDate'), cash:$('hCash'), sub:$('hSub'), hunger:$('gHunger'), energy:$('gEnergy'),
  call:$('callCard'), route:$('routeChip'), receipt:$('receipt'), buffs:$('buffs'), modePill:$('modePill'), modeLabel:$('modeLabel')
};
function updateHUD(){
  const tm = Math.floor(G.timeMin) % 1440;
  hudEls.clock.textContent = String(Math.floor(tm/60)).padStart(2,'0') + ':' + String(tm%60).padStart(2,'0');
  hudEls.date.textContent = (G.day===24?'12/24':'12/'+(G.day%31||1));
  hudEls.cash.textContent = U.won(G.cash);
  const rating = Math.max(3.5, 5 - G.stats.violations*0.1).toFixed(1);
  hudEls.sub.textContent = '배달 ' + G.stats.deliveries + '건 · ★' + rating;
  hudEls.hunger.style.width = clamp(G.hunger,0,100) + '%';
  hudEls.energy.style.width = clamp(G.energy,0,100) + '%';
  // buffs
  let bh = '';
  if(G.buffs.cine > 0) bh += '<div class="buff">🍿 영화 버프 ' + U.mmss(G.buffs.cine) + ' · 속도+10%</div>';
  if(G.buffs.rest > 0) bh += '<div class="buff">🌅 휴식 버프 ' + U.mmss(G.buffs.rest) + ' · 속도+5%</div>';
  const bkey = Math.ceil(G.buffs.cine) + '|' + Math.ceil(G.buffs.rest);
  if(hudEls.buffs.dataset.k !== bkey){ hudEls.buffs.innerHTML = bh; hudEls.buffs.dataset.k = bkey; }
  // 네비 안내 칩 (도시 화면에서 항상 표시)
  if(G.mode !== 'interior'){
    hudEls.route.classList.remove('hidden');
    const tg = nav.target || navTarget();
    const tag = $('routeTag');
    if(tg.kind === 'pickup'){ tag.textContent = '픽업'; tag.className = 'route-tag'; }
    else if(tg.kind === 'drop' && tg.cake){ tag.textContent = '🎂 케이크'; tag.className = 'route-tag cake'; }
    else if(tg.kind === 'drop'){ tag.textContent = '배달'; tag.className = 'route-tag drop'; }
    else { tag.textContent = '📍 안내'; tag.className = 'route-tag nav'; }
    $('routeName').textContent = tg.name;
    const rem = Math.max(0, Math.round(nav.remain || 0));
    const dd = G.delivery;
    if(dd && dd.cake && dd.stage === 'drop' && dd.deadline != null){
      $('routeDist').textContent = rem + 'm · ⏱' + U.mmss(dd.deadline - nowT);
    } else {
      $('routeDist').textContent = rem + 'm';
    }
    const cx = G.mode === 'drive' ? G.pos.x : G.char.x, cz = G.mode === 'drive' ? G.pos.z : G.char.z;
    const bearing = Math.atan2(nav.nextX - cx, nav.nextZ - cz);
    const camYaw = G.mode === 'drive' ? G.pos.yaw : chase.yaw;
    const rel = U.angDiff(camYaw, bearing);
    $('routeArrow').style.transform = 'rotate(' + (-(rel + Math.PI/2)) + 'rad)';
  } else {
    hudEls.route.classList.add('hidden');
  }
  // 콜 카드가 뜬 상태면 네비 칩·버프를 아래로 내려 겹침 방지
  const callOn = !hudEls.call.classList.contains('hidden');
  if(document.body.classList.contains('call-on') !== callOn) document.body.classList.toggle('call-on', callOn);
  // 바로가기 바: 도시(외부) 화면에서만 표시 + 선택된 네비 목적지 하이라이트
  const qb = $('quickBar'); if(qb) qb.classList.toggle('hidden', G.mode === 'interior');
  const qr = $('qRealty');
  if(qr){ const label = G.homes.length ? '내 집' : '집'; const k = label + G.homes.length;
    if(qr.dataset.k !== k){ qr.dataset.k = k; qr.innerHTML = '<i>🏠</i>' + label; qr.setAttribute('aria-label', G.homes.length ? '내 집 열기' : '한빛부동산 매물 열기'); } }
  for(const id in NAV_BTN){ const nb = $(NAV_BTN[id]); if(nb) nb.classList.toggle('on', G.navTarget === id); }
}

/* ============ 미니맵 레이더 ============ */
const radar = $('radar'), rctx = radar.getContext('2d');
let radarT = 0;
function drawRadar(){
  const S1 = 168/108, cx = 84, cy = 84;
  rctx.clearRect(0,0,168,168);
  rctx.save();
  rctx.beginPath(); rctx.arc(84,84,82,0,Math.PI*2); rctx.clip();
  rctx.fillStyle = 'rgba(6,10,24,0.5)'; rctx.fillRect(0,0,168,168);
  const sx = x => cx + x*S1, sz = z => cy + z*S1;
  // roads
  rctx.strokeStyle = 'rgba(120,150,230,0.34)'; rctx.lineWidth = D.roadHalf*2*S1;
  for(const r of D.roads){
    rctx.beginPath(); rctx.moveTo(sx(r), 0); rctx.lineTo(sx(r), 168); rctx.stroke();
    rctx.beginPath(); rctx.moveTo(0, sz(r)); rctx.lineTo(168, sz(r)); rctx.stroke();
  }
  // buildings
  rctx.fillStyle = 'rgba(160,180,255,0.13)';
  for(const c of W.colliders){
    rctx.fillRect(sx(c.x1), sz(c.z1), (c.x2-c.x1)*S1, (c.z2-c.z1)*S1);
  }
  // dept highlight
  rctx.fillStyle = 'rgba(255,209,102,0.35)'; rctx.fillRect(sx(9), sz(-31), 22*S1, 22*S1);
  // plaza tree
  rctx.fillStyle = 'rgba(94,230,168,0.55)'; rctx.beginPath(); rctx.arc(sx(-20), sz(17.5), 4.5, 0, Math.PI*2); rctx.fill();
  // portals
  for(const p of D.portals){ rctx.fillStyle = p.color; rctx.beginPath(); rctx.arc(sx(p.x), sz(p.z), 3.2, 0, Math.PI*2); rctx.fill(); }
  // cars
  rctx.fillStyle = 'rgba(255,255,255,0.5)';
  for(const c of W.cars){ rctx.beginPath(); rctx.arc(sx(c.g.position.x), sz(c.g.position.z), 1.8, 0, Math.PI*2); rctx.fill(); }
  // delivery target
  if(G.delivery && G.mode !== 'interior'){
    const d = G.delivery, tx = d.stage==='pickup' ? d.store.x : d.drop.x, tz = d.stage==='pickup' ? d.store.z : d.drop.z;
    const colr = d.stage==='pickup' ? '#ffd166' : (d.cake ? '#ff7eb6' : '#5ee6a8');
    const pulse = 5 + Math.sin(nowT*6)*2.5;
    rctx.strokeStyle = colr; rctx.lineWidth = 2;
    rctx.beginPath(); rctx.arc(sx(tx), sz(tz), pulse, 0, Math.PI*2); rctx.stroke();
    rctx.fillStyle = colr; rctx.beginPath(); rctx.arc(sx(tx), sz(tz), 3.4, 0, Math.PI*2); rctx.fill();
  }
  // 네비 경로: 발광 점선
  if((G.mode === 'drive' || G.mode === 'foot') && nav.path.length > 1){
    const tg = nav.target || navTarget();
    const ncol = tg.color || '#5ce1e6';
    rctx.save();
    rctx.lineJoin = 'round'; rctx.lineCap = 'round'; rctx.lineWidth = 2.4;
    rctx.strokeStyle = ncol; rctx.globalAlpha = 0.95;
    rctx.setLineDash([4.5, 3.5]); rctx.lineDashOffset = -(nowT * 16) % 8;
    rctx.beginPath();
    for(let i=0;i<nav.path.length;i++){
      const X = sx(nav.path[i].x), Z = sz(nav.path[i].z);
      if(i === 0) rctx.moveTo(X, Z); else rctx.lineTo(X, Z);
    }
    rctx.stroke();
    rctx.setLineDash([]);
    if(tg.kind === 'portal'){
      const pulse = 4.5 + Math.sin(nowT*6) * 1.7;
      rctx.lineWidth = 2; rctx.beginPath(); rctx.arc(sx(tg.x), sz(tg.z), pulse, 0, Math.PI*2); rctx.stroke();
      rctx.fillStyle = ncol; rctx.beginPath(); rctx.arc(sx(tg.x), sz(tg.z), 3, 0, Math.PI*2); rctx.fill();
    }
    rctx.restore();
  }
  // parked scooter when on foot
  if(G.mode === 'foot'){
    rctx.fillStyle = '#5ce1e6'; rctx.beginPath(); rctx.arc(sx(G.pos.x), sz(G.pos.z), 3.2, 0, Math.PI*2); rctx.fill();
  }
  // player
  let px, pz, pyaw;
  if(G.mode === 'drive'){ px = G.pos.x; pz = G.pos.z; pyaw = G.pos.yaw; }
  else if(G.mode === 'foot'){ px = G.char.x; pz = G.char.z; pyaw = G.char.yaw; }
  else if(G.mode === 'interior' && I.active){
    px = G.lastPortal ? G.lastPortal.x : 0; pz = G.lastPortal ? G.lastPortal.z : 0; pyaw = 0;
  }
  if(px != null){
    rctx.save(); rctx.translate(sx(px), sz(pz)); rctx.rotate(Math.PI - pyaw);
    rctx.fillStyle = '#ffffff'; rctx.strokeStyle = '#ff4d8d'; rctx.lineWidth = 2;
    rctx.beginPath(); rctx.moveTo(0,-7); rctx.lineTo(5,6); rctx.lineTo(0,3); rctx.lineTo(-5,6); rctx.closePath(); rctx.fill(); rctx.stroke();
    rctx.restore();
  }
  rctx.restore();
  // N marker
  rctx.fillStyle = 'rgba(255,255,255,.55)'; rctx.font = '700 15px "Barlow Condensed", sans-serif'; rctx.textAlign='center'; rctx.fillText('N', 84, 16);
}

/* ============ 도크 (실내 매장 하단 바) ============ */
function hideDock(){
  $('dock').classList.add('hidden'); document.body.classList.remove('dock-on'); G.dockOn = false;
}
function showDock(){
  const a = I.active; if(!a || !a.dock) return hideDock();
  const dk = a.dock;
  let cards = [];
  const cashNow = ()=>G.cash;
  const outfitLabel = {jacket:'자켓', pants:'팬츠', helmet:'헬멧'};
  if(dk.kind === 'clothes'){
    const items = D.outfits.filter(o=>o.floor===dk.floor);
    $('dockTitle').textContent = '🛍 ' + D.floors[dk.floor].label + ' ' + D.floors[dk.floor].short + ' — 탭해서 바로 입어보기';
    for(const it of items){
      const using = G.outfit[it.cat].id === it.id;
      const owned = G.owned.includes(it.id);
      const poor = !owned && G.cash < it.price;
      cards.push('<button class="dcard' + (using?' using':owned?' owned':'') + (poor?' poor':'') + '" data-act="outfit" data-id="' + it.id + '">'
        + '<div class="dc-top"><span class="sw" style="background:' + it.color + '"></span><span class="nm">' + it.name + '</span></div>'
        + '<div class="fx">' + outfitLabel[it.cat] + ' · ' + it.desc + '</div>'
        + '<div class="pr">' + (using ? '착용 중' : owned ? '보유 · 탭해서 착용' : U.won(it.price)) + '</div></button>');
    }
  } else if(dk.kind === 'tuning'){
    $('dockTitle').textContent = '🔧 라이더 튜닝샵 — 업그레이드';
    const sl = D.scooterLevels[G.scooterLv-1], ns = D.scooterLevels[G.scooterLv];
    cards.push('<button class="dcard' + (ns && G.cash < ns.price ? ' poor' : '') + (ns?'':' using') + '" data-act="upSpeed">'
      + '<div class="dc-top"><span class="ic">⚡</span><span class="nm">스쿠터 속도 Lv.' + sl.lv + (ns ? ' → Lv.' + ns.lv : ' MAX') + '</span></div>'
      + '<div class="fx">' + (ns ? ('최고속도 ' + sl.max + ' → ' + ns.max + ' m/s<br>' + ns.name) : ('최고속도 ' + sl.max + ' m/s · 최고 등급!')) + '</div>'
      + '<div class="pr">' + (ns ? U.won(ns.price) : 'MAX') + '</div></button>');
    const bl = D.boxLevels[G.boxLv-1], nb = D.boxLevels[G.boxLv];
    cards.push('<button class="dcard' + (nb && G.cash < nb.price ? ' poor' : '') + (nb?'':' using') + '" data-act="upBox">'
      + '<div class="dc-top"><span class="ic">📦</span><span class="nm">배달통 Lv.' + bl.lv + (nb ? ' → Lv.' + nb.lv : ' MAX') + '</span></div>'
      + '<div class="fx">' + (nb ? ('배달 보상 +' + Math.round((nb.mul-1)*100) + '%<br>' + nb.name) : ('보상 +' + Math.round((bl.mul-1)*100) + '% · 최고 등급!')) + '</div>'
      + '<div class="pr">' + (nb ? U.won(nb.price) : 'MAX') + '</div></button>');
  } else if(dk.kind === 'cinema'){
    $('dockTitle').textContent = '🎬 10F 시네마 — 상영 중';
    const c = D.cinema;
    cards.push('<button class="dcard' + (G.cash < c.price ? ' poor' : '') + '" style="width:160px" data-act="film">'
      + '<div class="dc-top"><span class="ic">🎟️</span><span class="nm">' + c.title + '<br><small style="opacity:.65;font-weight:600">상영시간 ' + c.dur + '초 · 팝콘+콜라</small></span></div>'
      + '<div class="fx">' + c.fx + '<br>' + c.buffText + '</div>'
      + '<div class="pr">' + U.won(c.price) + '</div></button>');
  } else if(dk.kind === 'restaurant'){
    $('dockTitle').textContent = '🍜 명동칼국수 — 메뉴 (탭해서 주문)';
    for(const it of D.restaurant.menu){
      cards.push('<button class="dcard' + (G.cash < it.price ? ' poor' : '') + '" data-act="eat" data-id="' + it.id + '">'
        + '<div class="dc-top"><span class="ic">' + it.ic + '</span><span class="nm">' + it.name + '</span></div>'
        + '<div class="fx">' + it.fx + '</div>'
        + '<div class="pr">' + U.won(it.price) + '</div></button>');
    }
  } else {
    const list = D.docks[dk.kind] || [];
    $('dockTitle').textContent = '🛍 ' + D.floors[a.floor].label + ' ' + D.floors[a.floor].short + ' — 탭해서 구매';
    for(const it of list){
      cards.push('<button class="dcard' + (G.cash < it.price ? ' poor' : '') + '" data-act="consume" data-id="' + it.id + '" data-kind="' + dk.kind + '">'
        + '<div class="dc-top"><span class="ic">' + it.ic + '</span><span class="nm">' + it.name + '</span></div>'
        + '<div class="fx">' + it.fx + '</div>'
        + '<div class="pr">' + (it.price === 0 ? '무료' : U.won(it.price)) + '</div></button>');
    }
  }
  $('dockList').innerHTML = cards.join('');
  $('dock').classList.remove('hidden');
  document.body.classList.add('dock-on'); G.dockOn = true;
}

/* ============ 시트: 엘리베이터 ============ */
function openElevator(){
  if(!I.active || I.active.type !== 'dept') return;
  const cur = I.active.floor;
  let h = '<div class="sec-title">신명백화점 · 1F~13F · B1</div><div class="elev-grid">';
  for(const f of D.floorOrder){
    const fl = D.floors[f];
    h += '<button class="elev-b' + (f===cur?' now':'') + '" data-floor="' + f + '"><b>' + fl.label + '</b><span>' + fl.short + '</span></button>';
  }
  h += '</div><div class="note">🛗 가고 싶은 층을 누르면 바로 이동해요. 2~5F 의류 매장에서 옷을 사서 바로 갈아입고, 10F 영화관에서 영화도 보고, B1에서 스쿠터를 튜닝하세요!</div>';
  openSheet('🛗 엘리베이터', h, 'elevator');
}
function goFloor(f){
  const oldA = I.active; if(!oldA || oldA.type !== 'dept') return;
  if(f === oldA.floor) return closeSheet();
  SR.Audio.sfx('warp');
  oldA.scene.remove(charG);
  const meta = I.show('dept:' + f);
  meta.scene.add(charG);
  enterInteriorCommon(meta);
  closeSheet();
  toast('🛗 ' + D.floors[f].label + ' ' + D.floors[f].name + ' 도착!', 'gold');
}

/* ============ 시트: 부동산 · 내 집 ============ */
function homeCard(hm){
  const owned = G.homes.includes(hm.id), cur = G.homeId === hm.id;
  const afford = G.cash >= hm.price;
  const need = hm.price - G.cash;
  const desc = hm.spec.split('·').slice(1).join('·').trim() || hm.spec;
  const badge = cur ? '<span class="hbadge cur">거주 중</span>'
    : owned ? '<span class="hbadge owned">보유</span>'
    : afford ? '<span class="hbadge ok">지금 구매 가능</span>'
    : '<span class="hbadge no">' + U.won(need) + ' 부족</span>';
  let btns = '';
  if(owned){
    btns += '<button class="btn ' + (cur ? 'gold' : 'mint') + '" data-home-enter="' + hm.id + '">🚪 내 집 들어가기</button>';
    if(!cur) btns += '<button class="btn ghost" data-home-set="' + hm.id + '">🏠 거주지로 설정</button>';
  } else {
    btns += '<button class="btn buy" data-home-buy="' + hm.id + '"' + (afford ? '' : ' disabled') + '>💰 ' + U.won(hm.price) + ' 구매하기</button>';
    btns += '<button class="btn ghost" data-home-preview="' + hm.id + '">🏠 모델하우스 보기</button>';
  }
  return '<div class="home-card' + (cur?' current':owned?' owned':'') + '">'
    + '<div class="h-top"><span class="h-ic">' + hm.ic + '</span><div style="flex:1;min-width:0">'
    + '<div class="h-nm">' + hm.name + ' ' + badge + '</div>'
    + '<div class="h-spec">' + hm.pyeong + ' · ' + desc + '</div></div>'
    + '<div class="h-price">' + (owned ? '보유' : U.won(hm.price)) + '</div></div>'
    + '<div class="h-chips"><span class="hchip">' + hm.view + '</span><span class="hchip">🛏 ' + hm.buff + '</span>'
    + (hm.tags||[]).map(t=>'<span class="htag">#' + t + '</span>').join('') + '</div>'
    + '<div class="h-btns">' + btns + '</div></div>';
}
function openHomes(){
  const owned = G.homes.length;
  let h = '<div class="realty-top"><div><b>현금 ' + U.won(G.cash) + '</b><span>보유 ' + owned + '/' + D.homes.length + '채</span></div>'
    + '<div class="realty-hint">🏢 한빛부동산 · 구매하면 바로 입주!</div></div>';
  h += '<div class="sec-title">매물 5곳 — 고시원부터 성수 트리마제까지</div>';
  for(const hm of D.homes) h += homeCard(hm);
  h += '<div class="note">🏠 보유한 집은 실제 3D 인테리어로 들어가 <b>🪞 거울</b>로 내 얼굴·옷을 확인하고, 침대에서 <b>휴식</b>하면 기력이 100까지 회복되고 아침이 돼요. 구매 전에도 <b>모델하우스 보기</b>로 모든 집을 미리 구경할 수 있어요.</div>';
  openSheet('🏢 한빛부동산', h, 'homes');
}
function openMyHome(){
  const cur = G.homes.includes(G.homeId) ? G.homeId : G.homes[0];
  let h = '<div class="realty-top"><div><b>내 집 ' + G.homes.length + '채</b><span>현금 ' + U.won(G.cash) + '</span></div>'
    + '<div class="realty-hint">🏠 들어가고 싶은 집을 고르세요</div></div>';
  if(cur){
    const ch = D.homes.find(x=>x.id===cur);
    h += '<button class="btn gold big" data-home-enter="' + cur + '">🚪 ' + ch.ic + ' ' + ch.name + ' 바로 입장</button>';
  }
  h += '<div class="sec-title">보유한 집</div>';
  for(const hm of D.homes) if(G.homes.includes(hm.id)) h += homeCard(hm);
  h += '<div class="h-more"><button class="btn cyan" data-home-sheet="1">🏢 한빛부동산 매물 보기 · 새 집 사기</button></div>';
  openSheet('🏠 내 집', h, 'myhome');
}
/* 🏠 바로가기: 보유 집이 없으면 매물 시트 바로열기, 있으면 내 집 선택·입장 시트 */
function quickHome(){
  if(!G.started || G.mode === 'interior' || G.fading) return;
  SR.Audio.sfx('tap');
  if(G.homes.length === 0){ openHomes(); return; }
  openMyHome();
}
function setHomeId(id){
  if(!G.homes.includes(id)) return;
  G.homeId = id; saveProfile(); updateHUD(); SR.Audio.sfx('ok');
  const hm = D.homes.find(x=>x.id===id);
  toast('🏠 거주지를 <b>' + hm.name + '</b>(으)로 설정했어요', 'gold');
  if(G.sheetId === 'myhome') openMyHome(); else openHomes();
}
function enterHome(homeId, owned){
  const meta = I.show('home:' + homeId);
  if(!meta) return;
  G.speed = 0;
  G.homePreview = !owned;
  meta.scene.add(charG);
  enterInteriorCommon(meta);
  closeSheet();
  toast((owned ? '🏠 ' : '🏡 모델하우스 · ') + D.homes.find(x=>x.id===homeId).name + (owned ? ' 입장!' : ' 구경 중 (휴식은 구매 후)'), owned ? 'good' : 'gold');
}

/* ============ 시트: 주식 ============ */
function stockChg(id){ const s = G.stocks[id]; return (s.p - s.open) / s.open * 100; }
function drawSpark(cv, hist, color){
  const dpr = Math.min(window.devicePixelRatio||1, 2);
  const W0 = 128, H0 = 60;
  if(cv.width !== W0*dpr){ cv.width = W0*dpr; cv.height = H0*dpr; }
  const x = cv.getContext('2d'); x.setTransform(dpr,0,0,dpr,0,0); x.clearRect(0,0,W0,H0);
  if(!hist || hist.length < 2) return;
  let mn = Math.min.apply(null, hist), mx = Math.max.apply(null, hist); const pad = (mx-mn)*0.12 || 1; mn -= pad; mx += pad;
  x.beginPath();
  hist.forEach((v,i)=>{ const px = i/(hist.length-1)*W0, py = H0 - (v-mn)/(mx-mn)*(H0-6) - 3; if(i===0) x.moveTo(px,py); else x.lineTo(px,py); });
  x.strokeStyle = color; x.lineWidth = 1.8; x.lineJoin='round'; x.stroke();
  x.lineTo(W0, H0); x.lineTo(0, H0); x.closePath();
  x.fillStyle = color + '22'; x.fill();
}
function drawBigChart(cv, hist, color, avg){
  const cw = cv.clientWidth || 320, ch = 132, dpr = Math.min(window.devicePixelRatio||1, 2);
  cv.width = cw*dpr; cv.height = ch*dpr;
  const x = cv.getContext('2d'); x.setTransform(dpr,0,0,dpr,0,0); x.clearRect(0,0,cw,ch);
  if(!hist || hist.length < 2) return;
  let mn = Math.min.apply(null, hist), mx = Math.max.apply(null, hist);
  if(avg && avg>0){ mn = Math.min(mn, avg); mx = Math.max(mx, avg); }
  const pad = (mx-mn)*0.12 || 1; mn -= pad; mx += pad;
  // grid
  x.strokeStyle = 'rgba(255,255,255,.07)'; x.lineWidth = 1;
  for(let i=0;i<4;i++){ const gy = 8 + i*(ch-16)/3; x.beginPath(); x.moveTo(0,gy); x.lineTo(cw,gy); x.stroke(); }
  // avg line
  if(avg && avg>0){ const ay = ch - (avg-mn)/(mx-mn)*(ch-10) - 5; x.strokeStyle='rgba(255,209,102,.55)'; x.setLineDash([5,4]); x.beginPath(); x.moveTo(0,ay); x.lineTo(cw,ay); x.stroke(); x.setLineDash([]); x.fillStyle='rgba(255,209,102,.85)'; x.font='600 10px Pretendard, sans-serif'; x.fillText('내 평균 '+U.fmt(avg)+'원', 4, ay-3); }
  // area + line
  const pts = hist.map((v,i)=>[i/(hist.length-1)*cw, ch - (v-mn)/(mx-mn)*(ch-10) - 5]);
  x.beginPath(); pts.forEach((p,i)=> i===0?x.moveTo(p[0],p[1]):x.lineTo(p[0],p[1]));
  x.strokeStyle = color; x.lineWidth = 2.4; x.lineJoin = 'round'; x.stroke();
  x.lineTo(cw, ch); x.lineTo(0, ch); x.closePath();
  const gr = x.createLinearGradient(0,0,0,ch); gr.addColorStop(0, color+'44'); gr.addColorStop(1, color+'00'); x.fillStyle = gr; x.fill();
  const last = pts[pts.length-1];
  x.fillStyle = color; x.beginPath(); x.arc(last[0]-3, last[1], 4, 0, Math.PI*2); x.fill();
  x.fillStyle='#fff'; x.beginPath(); x.arc(last[0]-3, last[1], 1.8, 0, Math.PI*2); x.fill();
  // price range labels
  x.fillStyle='rgba(255,255,255,.4)'; x.font='600 10px "Barlow Condensed", Pretendard, sans-serif';
  x.fillText(U.fmt(mx), 4, 12); x.fillText(U.fmt(mn), 4, ch-4);
}
function openStocks(){
  if(!G.selStock) G.selStock = D.stocks[0].id;
  openSheet('📈 주식 앱', '(주식 시세를 불러오는 중...)', 'stocks');
  renderStocks();
  if(!stockTimerId) stockTimerId = setInterval(()=>{ if(G.sheetId === 'stocks') renderStocks(); }, 700);
}
let stockTimerId = null;
function renderStocks(){
  if(G.sheetId !== 'stocks') return;
  const body = $('sheetBody');
  let h = '<div class="sec-title">실시간 허구 종목 6선 · 내 현금 <b style="color:var(--gold)">' + U.won(G.cash) + '</b></div>';
  let totalVal = 0;
  for(const d of D.stocks){
    const s = G.stocks[d.id]; const ch = stockChg(d.id); const cls = ch >= 0 ? 'up' : 'down';
    totalVal += s.p * s.q;
    h += '<div class="stock-row' + (G.selStock===d.id?' sel':'') + '" data-stock="' + d.id + '">'
      + '<div class="s-ic" style="background:' + d.color + '33;color:' + d.color + '">' + d.icon + '</div>'
      + '<div class="s-mid"><div class="s-nm">' + d.name + (s.q>0?' <small style="color:var(--gold);font-weight:700;font-size:10px">' + s.q + '주 보유</small>':'') + '</div><div class="s-sub">' + d.desc + '</div></div>'
      + '<canvas class="spark" data-spark="' + d.id + '"></canvas>'
      + '<div><div class="s-px">' + U.fmt(s.p) + '</div><div class="s-ch ' + cls + '">' + (ch>=0?'▲ +':'▼ ') + ch.toFixed(2) + '%</div></div></div>';
  }
  // detail
  const sel = D.stocks.find(x=>x.id===G.selStock) || D.stocks[0];
  const ss = G.stocks[sel.id]; const ch = stockChg(sel.id); const cls = ch>=0?'up':'down';
  const pnl = ss.q>0 ? (ss.p - ss.avg) * ss.q : 0;
  const qtyLabel = G.tradeMode==='buy' ? '매수' : '매도';
  h += '<div class="stock-detail">'
    + '<div class="sd-head"><div><div class="nm">' + sel.icon + ' ' + sel.name + '</div><div style="font-size:10.5px;color:var(--muted)">' + sel.desc + '</div></div>'
    + '<div style="text-align:right"><div class="px">' + U.fmt(ss.p) + '<small style="font-size:13px;color:var(--muted)">원</small></div><div class="sd-ch ' + cls + '">' + (ch>=0?'▲ +':'▼ ') + ch.toFixed(2) + '%</div></div></div>'
    + '<canvas id="sdChart"></canvas>'
    + '<div class="sd-hold"><span>보유 <b>' + ss.q + '주</b> · 평균단가 <b>' + (ss.q>0?U.fmt(ss.avg)+'원':'-') + '</b></span><span>평가손익 <b class="' + (pnl>=0?'up':'down') + '">' + (pnl>=0?'+':'') + U.won(pnl) + '</b></span></div>'
    + '<div class="qty-row">'
    + [1,5,10,'max'].map(q=>'<button class="qty-chip' + (G.tradeQty===q?' on':'') + '" data-qty="' + q + '">' + (q==='max'?'최대':q+'주') + '</button>').join('')
    + '</div>'
    + '<div class="trade-row"><button class="btn buy" id="btnBuy">매수</button><button class="btn gold" id="btnSell">매도</button></div>'
    + '<div class="note" style="padding:8px 2px 0">총 보유 주식 평가액 <b style="color:var(--txt)">' + U.won(totalVal) + '</b> · 주식은 허구 종목이며 2초마다 시세가 변해요.</div>'
    + '</div>';
  body.innerHTML = h;
  // sparklines + big chart
  for(const d of D.stocks){ const cv = body.querySelector('canvas[data-spark="' + d.id + '"]'); if(cv) drawSpark(cv, G.stocks[d.id].hist, d.color); }
  const big = $('sdChart'); if(big) drawBigChart(big, ss.hist, sel.color, ss.q>0 ? ss.avg : 0);
}
function getQty(id, mode){
  const s = G.stocks[id];
  if(G.tradeQty === 'max') return mode==='buy' ? Math.floor(G.cash / s.p) : s.q;
  return G.tradeQty;
}
function tradeStock(id, mode){
  const s = G.stocks[id], d = D.stocks.find(x=>x.id===id);
  const qty = getQty(id, mode);
  if(qty <= 0){ toast(mode==='buy' ? '현금이 부족해 1주도 못 사요' : '보유한 주식이 없어요', 'warn'); SR.Audio.sfx('err'); return; }
  const amount = Math.round(qty * s.p);
  if(mode === 'buy'){
    G.cash -= amount; const newQ = s.q + qty; s.avg = (s.avg*s.q + amount) / newQ; s.q = newQ;
    toast('📈 ' + d.name + ' ' + qty + '주 매수 · ' + U.won(amount), 'good'); SR.Audio.sfx('buy');
  } else {
    G.cash += amount; s.q -= qty; if(s.q <= 0){ s.q = 0; s.avg = 0; }
    toast('💰 ' + d.name + ' ' + qty + '주 매도 · +' + U.won(amount), 'gold'); SR.Audio.sfx('cash');
  }
  saveProfile(); saveStock(id);
  renderStocks();
}
function tickStocks(){
  for(const d of D.stocks){
    const s = G.stocks[d.id];
    let ret = d.drift + d.vol * 0.55 * U.gauss();
    if(Math.random() < 0.018) ret += (Math.random()<0.5?-1:1) * d.vol * 2.4;
    s.p = Math.max(500, Math.round(s.p * Math.exp(ret)));
    s.hist.push(s.p); if(s.hist.length > 60) s.hist.shift();
  }
}

/* ============ 모드 전환 ============ */
function showHUD(on){ $('hud').classList.toggle('hidden', !on); $('controls').classList.toggle('hidden', !on); }
function enterInteriorCommon(meta){
  G.mode = 'interior';
  if(charG.parent !== meta.scene){ if(charG.parent) charG.parent.remove(charG); meta.scene.add(charG); }
  charG.visible = true;
  const sp = meta.spawn;
  charG.position.set(sp.x, 0, sp.z); charG.rotation.y = sp.yaw;
  G.char.x = sp.x; G.char.z = sp.z; G.char.yaw = sp.yaw;
  icam.init = false; icam.yaw = sp.yaw + Math.PI; icam.lastDrag = -9;
  setFaceView(false);
  orbit.yaw = 0;
  scooter.visible = false;
  W.setBeacon(null);
  hudEls.modePill.classList.remove('hidden');
  $('quickBar').classList.add('hidden');
  hudEls.modeLabel.textContent = meta.title;
  $('bAccel').classList.add('hidden'); $('bBrake').classList.add('hidden');
  $('bAction').classList.add('hidden');
  $('bShop').classList.toggle('hidden', !meta.shop);
  if(meta.shop) $('bShop').textContent = meta.shop.label;
  $('bElev').classList.toggle('hidden', !(meta.type === 'dept'));
  hudEls.receipt.classList.add('hidden'); G.receiptTimer = 0;
  G.promptSpot = null; G.promptKey = '';
  if(meta.dock) showDock(); else hideDock();
  G.filmOn = false; $('filmBar').classList.add('hidden');
  if(meta.autoSheet === 'homes') setTimeout(()=>{ if(G.mode==='interior' && I.active === meta) openHomes(); }, 350);
  SR.Audio.engine(0, false);
  updateInteriorPrompt(true);
}
function enterPortal(def){
  if(G.mode !== 'foot') return;
  SR.Audio.sfx('warp');
  G.lastPortal = def;
  if(def.id === 'dept'){ const meta = I.show('dept:1'); enterInteriorCommon(meta); toast('🏬 신명백화점 1F 로비 · 🛗 버튼으로 13층까지!', 'gold'); }
  else if(def.id === 'restaurant'){ enterInteriorCommon(I.show('restaurant')); toast('🍜 명동칼국수에 오신 걸 환영해요!', 'gold'); }
  else if(def.id === 'realty'){ enterInteriorCommon(I.show('realty')); toast('🏢 한빛부동산 · 매물을 둘러보세요', 'gold'); }
  saveProfile();
}
/* 상단 바로가기 버튼: 주행/도보 어디서든 해당 장소로 즉시 이동 */
function quickEnter(id){
  if(!G.started || G.mode === 'interior' || G.fading) return;
  const def = D.portals.find(p=>p.id===id); if(!def) return;
  SR.Audio.sfx('warp');
  G.speed = 0;
  G.lastPortal = def;
  if(id === 'dept'){ enterInteriorCommon(I.show('dept:1')); toast('🏬 신명백화점 1F 로비 · 🛗 버튼으로 13층까지!', 'gold'); }
  else if(id === 'restaurant'){ enterInteriorCommon(I.show('restaurant')); toast('🍜 명동칼국수에 오신 걸 환영해요!', 'gold'); }
  else if(id === 'realty'){ enterInteriorCommon(I.show('realty')); toast('🏢 한빛부동산 · 매물을 둘러보세요', 'gold'); }
  saveProfile();
}
function exitInterior(){
  const meta = I.active; if(!meta) return;
  if(I.film.on){ I.stopFilm(); $('filmBar').classList.add('hidden'); G.filmOn = false; }
  document.body.classList.remove('filming');
  I.hide();
  meta.scene.remove(charG);
  worldScene.add(charG);
  scooter.visible = true;
  hideDock(); closeSheet();
  setFaceView(false); orbit.yaw = 0;
  hudEls.modePill.classList.add('hidden');
  $('quickBar').classList.remove('hidden');
  $('bShop').classList.add('hidden'); $('bRest').classList.add('hidden'); $('bElev').classList.add('hidden');
  $('bAction').classList.remove('hidden');
  $('bAccel').classList.remove('hidden'); $('bBrake').classList.remove('hidden');
  const ex = meta.exit || {x:15, z:8.6, yaw:0};
  G.mode = 'foot';
  G.char.x = ex.x; G.char.z = ex.z; G.char.yaw = ex.yaw;
  charG.position.set(ex.x, groundY(ex.x, ex.z), ex.z); charG.rotation.y = ex.yaw;
  chase.yaw = ex.yaw; chase.init = false;
  $('bInterior').classList.add('hidden');
  // 스쿠터가 멀리 있으면 근처로 가져와 둔다 (건물 밖)
  if(U.dist(G.pos.x, G.pos.z, ex.x, ex.z) > 30){
    G.pos.x = ex.x + Math.sin(ex.yaw)*2.2; G.pos.z = ex.z + Math.cos(ex.yaw)*2.2; G.pos.yaw = ex.yaw; G.speed = 0;
    // 충돌 보정
    const o = {x:G.pos.x, z:G.pos.z}; W.resolve(o, 0.7); G.pos.x = o.x; G.pos.z = o.z;
  }
  SR.Audio.sfx('tap');
  saveProfile();
}

/* ============ 실내 걷기 & 영화 · 거울 뷰 ============ */
function setFaceView(on){
  const want = on===undefined ? !G.faceView : !!on;
  if(want && (!I.active || G.mode !== 'interior')) return;
  G.faceView = want;
  const mf = $('mirrorFx'); if(mf) mf.classList.toggle('on', want);
  if(I.active){
    if(want){ icam.init = false; }
    else { icam.yaw = G.char.yaw + Math.PI; icam.lastDrag = -9; icam.init = false; }
  }
  SR.Audio.sfx(want ? 'chime' : 'tap');
  updateInteriorPrompt(true);
}
function updateInteriorPrompt(force){
  const a = I.active; if(!a || G.mode !== 'interior') return;
  const btn = $('bInterior');
  if(G.faceView){
    G.promptSpot = null;
    if(G.promptKey !== '_mirror'){ G.promptKey = '_mirror'; btn.textContent = '↩ 거울에서 나가기'; btn.classList.remove('hidden'); }
    return;
  }
  const sp = I.nearestSpot(G.char.x, G.char.z);
  const key = sp ? sp.action + '|' + sp.label : '';
  if(!force && key === G.promptKey) return;
  G.promptKey = key;
  if(sp && !I.film.on){
    btn.textContent = sp.label; btn.classList.remove('hidden');
  } else btn.classList.add('hidden');
  G.promptSpot = sp;
}
function doSpotAction(sp){
  if(!sp) return;
  SR.Audio.sfx('tap');
  if(sp.action === 'elev') openElevator();
  else if(sp.action === 'homes') openHomes();
  else if(sp.action === 'dock'){ if(G.dockOn){ hideDock(); } else showDock(); }
  else if(sp.action === 'rest') restAtHome();
  else if(sp.action === 'mirror') setFaceView(true);
}
function restAtHome(){
  const a = I.active; if(!a || a.type !== 'home') return;
  if(!G.homes.includes(a.homeId)){
    toast('🏡 모델하우스에서는 쉴 수 없어요. 마음에 들면 구매 후 입주하세요!', 'warn');
    return;
  }
  if(G.fading) return;
  G.fading = true;
  const fade = $('fade'), ft = $('fadeText');
  ft.innerHTML = a.homeId === 'goshiwon' ? '💤 좁아도 내 침대…<br>꿈나라로' : (a.homeId === 'trimage' ? '👑 펜트하우스의 밤…<br>꿈나라로' : '💤 꿈나라로…');
  fade.classList.add('on');
  SR.Audio.sfx('chime');
  setTimeout(()=>{
    G.energy = 100; G.hunger = clamp(G.hunger + 12, 0, 100);
    G.buffs.rest = 300; G.timeMin = 8*60; G.day += 1;
    saveProfile();
    setTimeout(()=>{
      fade.classList.remove('on');
      G.fading = false;
      toast('🌅 푹 잤다! 기력 100 · 5분간 이동속도 +5%', 'good', 3200);
    }, 900);
  }, 1100);
}
function startFilm(){
  if(G.cash < D.cinema.price){ toast('현금이 부족해요', 'warn'); SR.Audio.sfx('err'); return; }
  if(!I.active || !I.active.film) return;
  G.cash -= D.cinema.price; saveProfile();
  G.filmOn = true;
  I.startFilm();
  hideDock(); closeSheet();
  document.body.classList.add('filming');
  $('filmBar').classList.remove('hidden');
  hudEls.modePill.classList.add('hidden');
  $('bInterior').classList.add('hidden'); $('bShop').classList.add('hidden');
  $('controls').classList.add('hidden');
  SR.Audio.sfx('tap');
}
function finishFilm(){
  if(!G.filmOn) return;
  G.filmOn = false;
  I.stopFilm();
  document.body.classList.remove('filming');
  $('filmBar').classList.add('hidden');
  $('controls').classList.remove('hidden');
  hudEls.modePill.classList.remove('hidden');
  $('bShop').classList.toggle('hidden', !(I.active && I.active.shop));
  if(I.active && I.active.dock) showDock();
  charG.visible = true;
  G.energy = clamp(G.energy + 25, 0, 100); G.hunger = clamp(G.hunger + 15, 0, 100);
  G.buffs.cine = D.cinema.buff;
  saveProfile();
  SR.Audio.sfx('chime');
  toast(D.cinema.buffText, 'gold', 3600);
  toast('🍿 영화 관람 완료! 기력 +25 · 배고픔 +15', 'good', 3200);
  charG.position.set(0, 0, 4.2); G.char.x = 0; G.char.z = 4.2; G.char.yaw = Math.PI; icam.yaw = G.char.yaw + Math.PI; icam.init = false;
  updateInteriorPrompt(true);
}

/* ============ 구매/장착 ============ */
function buyOrWearOutfit(id){
  const it = D.outfits.find(o=>o.id===id); if(!it) return;
  if(G.owned.includes(id)){
    if(G.outfit[it.cat].id === id) return;
    G.outfit[it.cat] = {id:it.id, name:it.name, color:it.color, style:it.style, price:it.price};
    refreshLooks(); saveProfile(); showDock(); SR.Audio.sfx('buy');
    toast('👕 ' + it.name + ' 착용! 거울에서 확인해 보세요', 'good'); return;
  }
  if(G.cash < it.price){ toast('💸 현금이 부족해요! 배달을 뛰어서 모아 보세요', 'warn'); SR.Audio.sfx('err'); return; }
  G.cash -= it.price; G.owned.push(id);
  G.outfit[it.cat] = {id:it.id, name:it.name, color:it.color, style:it.style, price:it.price};
  refreshLooks(); saveProfile(); showDock(); SR.Audio.sfx('buy');
  toast('👕 ' + it.name + ' 구매 & 즉시 착용!', 'good');
  updateHUD();
}
function consumeItem(kind, id){
  const it = (D.docks[kind] || []).find(x=>x.id===id); if(!it) return;
  if(G.cash < it.price){ toast('💸 현금이 부족해요', 'warn'); SR.Audio.sfx('err'); return; }
  if(it.price === 0 && G.energy >= 100 && id === 'ob_view'){ toast('⚡ 이미 기력이 가득해요!', 'gold'); return; }
  G.cash -= it.price;
  const fx = {
    cafe_americano:[0,22], cafe_latte:[10,20], cafe_cake:[30,12],
    din_steak:[85,25], din_pasta:[60,15], din_salad:[40,20],
    lob_perfume:[0,30], bk_best:[0,12], toy_bear:[0,10], sp_glove:[0,10], ob_view:[0,15]
  }[id] || [0,10];
  G.hunger = clamp(G.hunger + fx[0], 0, 100); G.energy = clamp(G.energy + fx[1], 0, 100);
  saveProfile(); showDock(); SR.Audio.sfx('buy');
  toast((it.ic||'') + ' ' + it.name + ' 완료! ' + it.fx, 'good');
}
function eatFood(id){
  const it = D.restaurant.menu.find(x=>x.id===id); if(!it) return;
  if(G.cash < it.price){ toast('💸 현금이 부족해요', 'warn'); SR.Audio.sfx('err'); return; }
  G.cash -= it.price;
  G.hunger = clamp(G.hunger + it.hunger, 0, 100); G.energy = clamp(G.energy + it.energy, 0, 100);
  saveProfile(); showDock(); SR.Audio.sfx('buy');
  toast('🍜 ' + it.name + ' 냠냠! ' + it.fx, 'good');
}
function upgradeSpeed(){
  const next = D.scooterLevels[G.scooterLv]; if(!next) return toast('⚡ 이미 최고 등급이에요!', 'gold');
  if(G.cash < next.price){ toast('💸 현금이 부족해요', 'warn'); SR.Audio.sfx('err'); return; }
  G.cash -= next.price; G.scooterLv = next.lv; refreshLooks(); saveProfile(); showDock(); SR.Audio.sfx('buy');
  toast('⚡ ' + next.name + ' 장착! 최고속도 ' + next.max + ' m/s', 'good');
}
function upgradeBox(){
  const next = D.boxLevels[G.boxLv]; if(!next) return toast('📦 이미 최고 등급이에요!', 'gold');
  if(G.cash < next.price){ toast('💸 현금이 부족해요', 'warn'); SR.Audio.sfx('err'); return; }
  G.cash -= next.price; G.boxLv = next.lv; refreshLooks(); saveProfile(); showDock(); SR.Audio.sfx('buy');
  toast('📦 ' + next.name + ' 장착! 배달 보상 +' + Math.round((next.mul-1)*100) + '%', 'good');
}

/* ============ 배달 ============ */
function makeCall(){
  const stores = D.pickups;
  let store = U.pick(stores), drop = null;
  // 거리 28m 이상인 배달지 고르기
  const cands = D.drops.filter(x => U.dist(store.x, store.z, x.x, x.z) >= 28 && U.dist(store.x, store.z, x.x, x.z) <= 92);
  drop = U.pick(cands.length ? cands : D.drops);
  const dist = U.dist(store.x, store.z, drop.x, drop.z);
  const est = D.delivery.base + Math.round(dist*D.delivery.perM/100)*100 + (store.cake ? D.delivery.cakeBonus : 0);
  G.call = {store:store, drop:drop, dist:dist, est:est, cake:!!store.cake, t:0, life:25};
  $('callFrom').textContent = store.icon + ' ' + store.name;
  $('callTo').textContent = drop.name;
  $('callInfo').textContent = '픽업 ' + Math.round(U.dist(G.pos.x, G.pos.z, store.x, store.z)) + 'm · 배달 ' + Math.round(dist) + 'm' + (store.cake ? ' · ⏱80초' : '');
  $('callPay').textContent = '~' + U.won(est);
  hudEls.call.classList.remove('hidden');
  SR.Audio.sfx('honk');
}
function dismissCall(){ G.call = null; hudEls.call.classList.add('hidden'); G.callTimer = 9; }
function acceptCall(){
  const c = G.call; if(!c) return;
  G.delivery = {store:c.store, drop:c.drop, dist:c.dist, stage:'pickup', compliant:true, violations:0, cake:c.cake, deadline:null, late:false};
  G.call = null; hudEls.call.classList.add('hidden');
  toast('🛵 콜 수락! <b>' + c.store.name + '</b>로 픽업 출발', 'gold');
  SR.Audio.sfx('ok');
  if(G.mode === 'interior') toast('건물 밖으로 나가서 출발하세요!', 'gold');
}
function completeDelivery(){
  const d = G.delivery; if(!d) return;
  const DL = D.delivery;
  const distPay = Math.round(d.dist * DL.perM / 100) * 100;
  const sigOk = d.violations === 0;
  const sigPay = sigOk ? DL.signalBonus : 0;
  const cakePay = (d.cake && !d.late) ? Math.round(DL.cakeBonus * (1 + D.boxLevels[G.boxLv-1].boxBonus) / 100) * 100 : 0;
  const boxMul = D.boxLevels[G.boxLv-1].mul;
  const boxPay = Math.round((DL.base + distPay + sigPay + cakePay) * (boxMul - 1) / 100) * 100;
  const total = DL.base + distPay + sigPay + cakePay + boxPay;
  G.cash += total;
  G.stats.deliveries++; G.stats.earned += total; if(d.cake && !d.late) G.stats.cake++;
  saveProfile();
  // 영수증
  let h = '<div class="row"><span>기본 배달료</span><b>' + U.won(DL.base) + '</b></div>'
    + '<div class="row"><span>거리 보상 (' + Math.round(d.dist) + 'm × ₩' + DL.perM + ')</span><b>' + U.won(distPay) + '</b></div>'
    + (sigOk
        ? '<div class="row"><span>신호 준수 보너스</span><b>+' + U.won(sigPay) + '</b></div>'
        : '<div class="row neg"><span>신호위반 ' + d.violations + '회 (보너스 없음)</span><b>-</b></div>')
    + (d.cake ? (d.late ? '<div class="row neg"><span>🎂 케이크 시간 초과</span><b>₩0</b></div>' : '<div class="row"><span>🎂 케이크 보너스</span><b>+' + U.won(cakePay) + '</b></div>') : '')
    + (boxPay > 0 ? '<div class="row"><span>배달통 Lv.' + G.boxLv + ' 보너스</span><b>+' + U.won(boxPay) + '</b></div>' : '');
  $('rcRows').innerHTML = h; $('rcTotal').textContent = U.won(total);
  hudEls.receipt.classList.remove('hidden');
  G.receiptTimer = 8;
  G.delivery = null; G.callTimer = 11;
  W.setBeacon(null);
  SR.Audio.sfx('cash');
  toast('🧾 배달 완료! <b>' + U.won(total) + '</b> 입금', 'gold');
}
function updateDelivery(dt, t){
  const d = G.delivery;
  if(!d || G.mode === 'interior'){ if(G.mode==='interior') W.setBeacon(null); return; }
  const tx = d.stage==='pickup' ? d.store.x : d.drop.x, tz = d.stage==='pickup' ? d.store.z : d.drop.z;
  const cx = G.mode==='drive' ? G.pos.x : G.char.x, cz = G.mode==='drive' ? G.pos.z : G.char.z;
  const dist = U.dist(cx, cz, tx, tz);
  W.setBeacon(tx, tz, d.stage==='pickup' ? '#ffd166' : (d.cake ? '#ff7eb6' : '#5ee6a8'));
  if(dist < 5.2){
    if(d.stage === 'pickup'){
      d.stage = 'drop';
      d.deadline = d.cake ? t + D.delivery.cakeTime : null;
      toast('📦 픽업 완료! <b>' + d.drop.name + '</b>(으)로 출발' + (d.cake ? ' · ⏱ ' + D.delivery.cakeTime + '초 안에!' : ''), 'good');
      SR.Audio.sfx('ok');
    } else {
      completeDelivery();
    }
  }
  if(d && d.cake && d.stage === 'drop' && d.deadline != null && t > d.deadline && !d.late){
    d.late = true;
    toast('⏰ 케이크 시간 초과! 보너스가 사라졌어요', 'warn');
  }
}

/* ============ 입력 ============ */
const input = {jx:0, jy:0, accel:false, brake:false, keys:{}};
function setupInput(){
  const joy = $('joy'), knob = $('joyKnob');
  let pid = null, cx = 0, cy = 0;
  const R = 46;
  const setKnob = (dx, dy)=>{ knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; };
  const start = e=>{
    if(pid !== null) return;
    pid = e.pointerId; const r = joy.getBoundingClientRect(); cx = r.left + r.width/2; cy = r.top + r.height/2;
    try{ joy.setPointerCapture(pid); }catch(err){}
    move(e);
  };
  const move = e=>{
    if(e.pointerId !== pid) return;
    let dx = e.clientX - cx, dy = e.clientY - cy;
    const len = Math.hypot(dx, dy);
    if(len > R){ dx = dx/len*R; dy = dy/len*R; }
    input.jx = dx / R; input.jy = -dy / R;
    setKnob(dx, dy);
  };
  const end = e=>{
    if(e.pointerId !== pid) return;
    pid = null; input.jx = 0; input.jy = 0; setKnob(0,0);
  };
  joy.addEventListener('pointerdown', start);
  joy.addEventListener('pointermove', move);
  joy.addEventListener('pointerup', end);
  joy.addEventListener('pointercancel', end);
  joy.addEventListener('lostpointercapture', ()=>{ pid = null; input.jx = 0; input.jy = 0; setKnob(0,0); });

  const hold = (el, on, off)=>{
    el.addEventListener('pointerdown', e=>{ e.preventDefault(); on(); el.classList.add('pressed'); });
    el.addEventListener('pointerup', e=>{ off(); el.classList.remove('pressed'); });
    el.addEventListener('pointercancel', ()=>{ off(); el.classList.remove('pressed'); });
    el.addEventListener('pointerleave', ()=>{ off(); el.classList.remove('pressed'); });
  };
  hold($('bAccel'), ()=>{ input.accel = true; }, ()=>{ input.accel = false; });
  hold($('bBrake'), ()=>{ input.brake = true; }, ()=>{ input.brake = false; });

  // 화면 드래그 = 카메라 궤도 회전 (도시: 정지·도보 중 얼굴 확인 / 실내: 자유 시점 + 얼굴)
  const cv = $('gl');
  let dragId = null, lastPX = 0;
  cv.addEventListener('pointerdown', e=>{
    if(dragId !== null) return;
    dragId = e.pointerId; lastPX = e.clientX;
    try{ cv.setPointerCapture(dragId); }catch(err){}
  });
  cv.addEventListener('pointermove', e=>{
    if(dragId === null || e.pointerId !== dragId) return;
    const dx = e.clientX - lastPX; lastPX = e.clientX;
    if(!dx) return;
    if(G.mode === 'interior'){
      if(G.faceView){ setFaceView(false); return; }
      icam.yaw -= dx * 0.0075; icam.lastDrag = nowT;
    } else if(G.mode === 'drive' || G.mode === 'foot'){
      orbit.yaw = clamp(orbit.yaw - dx * 0.0075, -Math.PI, Math.PI); orbit.lastDrag = nowT;
    }
  });
  const endDrag = e=>{ if(e.pointerId === dragId) dragId = null; };
  cv.addEventListener('pointerup', endDrag);
  cv.addEventListener('pointercancel', endDrag);

  window.addEventListener('keydown', e=>{
    input.keys[e.code] = true;
    if(e.code === 'KeyF' && G.mode === 'drive') dismount();
    else if(e.code === 'KeyF' && G.mode === 'foot') mountIfNear();
    else if(e.code === 'KeyE' || e.code === 'Enter'){
      if(G.mode === 'foot' && G.nearPortal) enterPortal(G.nearPortal);
      else if(G.mode === 'interior' && G.promptSpot) doSpotAction(G.promptSpot);
    }
    if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].indexOf(e.code) >= 0) e.preventDefault();
  });
  window.addEventListener('keyup', e=>{ input.keys[e.code] = false; });
}
function moveAxes(){
  const k = input.keys;
  let mx = input.jx + (k.KeyD||k.ArrowRight?1:0) - (k.KeyA||k.ArrowLeft?1:0);
  let my = input.jy + (k.KeyW||k.ArrowUp?1:0) - (k.KeyS||k.ArrowDown?1:0);
  mx = clamp(mx, -1, 1); my = clamp(my, -1, 1);
  return {x:mx, y:my};
}

/* ============ 하차 / 탑승 ============ */
function dismount(){
  if(G.mode !== 'drive') return;
  const fx = Math.sin(G.pos.yaw), fz = Math.cos(G.pos.yaw);
  // 왼쪽 옆에 세우기
  const sx = G.pos.x + fz*1.3 * -1, sz = G.pos.z + (-fx)*1.3 * -1;
  const o = {x:G.pos.x - fz*1.25, z:G.pos.z + fx*1.25};
  W.resolve(o, 0.5);
  G.char.x = o.x; G.char.z = o.z; G.char.yaw = G.pos.yaw;
  charG.position.set(G.char.x, groundY(G.char.x, G.char.z), G.char.z); charG.rotation.y = G.char.yaw;
  charG.visible = true;
  G.speed = 0;
  G.mode = 'foot';
  chase.yaw = G.pos.yaw; chase.init = false; orbit.yaw = 0;
  $('bAccel').classList.add('hidden'); $('bBrake').classList.add('hidden');
  $('bAction').textContent = '🛵 탑승'; $('bAction').classList.remove('hidden');
  SR.Audio.engine(0, false); SR.Audio.sfx('tap');
  toast('🅿️ 하차! 조이스틱으로 걸어 다니고, 건물 앞에서 [입장]을 누르세요', null, 2800);
  saveProfile();
}
function mountIfNear(){
  if(G.mode !== 'foot') return;
  if(U.dist(G.char.x, G.char.z, G.pos.x, G.pos.z) > 4.2) return;
  G.mode = 'drive';
  charG.visible = false;
  chase.init = false; chase.yaw = G.pos.yaw; orbit.yaw = 0;
  $('bAction').textContent = '🅿️ 하차';
  $('bAccel').classList.remove('hidden'); $('bBrake').classList.remove('hidden');
  $('bInterior').classList.add('hidden');
  SR.Audio.sfx('ok');
  toast('🛵 탑승! 안전운전하세요', null, 1600);
  saveProfile();
}

/* ============ 주행 물리 ============ */
function groundY(x, z){
  for(const cx of [-20, 20]) for(const cz of [-20, 20]){
    if(Math.abs(x-cx) < 14 && Math.abs(z-cz) < 14) return 0.16;
  }
  return 0;
}
function nearestSigAhead(x, z, fx, fz, t){
  let best = null, bd = 1e9;
  for(const ix of D.roads) for(const iz of D.roads){
    const dx = x - ix, dz = z - iz;
    if(Math.abs(dx) < 5.6 && Math.abs(dz) >= 5.6 && Math.abs(dz) < 14){
      const approaching = (dz > 0 && fz < -0.3) || (dz < 0 && fz > 0.3);
      if(approaching && Math.abs(dz) < bd){ bd = Math.abs(dz); best = {ix:ix, iz:iz, key:'S'+ix+','+iz, axis:'NS', state:W.signalAt(ix, iz, 'NS', t)}; }
    }
    if(Math.abs(dz) < 5.6 && Math.abs(dx) >= 5.6 && Math.abs(dx) < 14){
      const approaching = (dx > 0 && fx < -0.3) || (dx < 0 && fx > 0.3);
      if(approaching && Math.abs(dx) < bd){ bd = Math.abs(dx); best = {ix:ix, iz:iz, key:'S'+ix+','+iz, axis:'EW', state:W.signalAt(ix, iz, 'EW', t)}; }
    }
  }
  return best;
}
function redLightViolation(){
  const DL = D.delivery;
  G.stats.violations++;
  G.cash = Math.max(0, G.cash - DL.violationFine);
  if(G.delivery){ G.delivery.violations++; G.delivery.compliant = false; }
  G.sigCool = 1.6;
  flash(); SR.Audio.sfx('buzz');
  toast('🚨 신호위반! 벌금 <b>' + U.won(DL.violationFine) + '</b> 차감', 'warn', 2800);
  saveProfile();
}
let scooterSteerVisual = 0, scooterPrevSpeed = 0;
function updateDrive(dt, t){
  const ax = moveAxes();
  const k = input.keys;
  const throttle = clamp(Math.max(ax.y, 0) + (input.accel?1:0) + (k.Space?0:0), 0, 1);
  const braking = input.brake || (k.KeyS && !k.KeyW) || k.Space ? 1 : 0;
  const steer = clamp(ax.x, -1, 1);
  const sl = D.scooterLevels[G.scooterLv-1];
  let maxS = sl.max * (G.buffs.cine > 0 ? 1.10 : 1) * (G.buffs.rest > 0 ? 1.05 : 1);
  if(G.hunger <= 0) maxS *= 0.85;
  if(G.energy <= 0) maxS *= 0.9;

  if(throttle > 0) G.speed += 9.0 * throttle * dt;
  if(braking) G.speed -= 19 * dt;
  // drag
  G.speed -= G.speed * 0.5 * dt;
  if(throttle <= 0 && !braking){
    const dec = Math.min(Math.abs(G.speed), 2.4 * dt);
    G.speed -= Math.sign(G.speed) * dec;
  }
  G.speed = clamp(G.speed, -3.5, maxS);
  if(Math.abs(G.speed) < 0.02) G.speed = 0;

  const ratio = clamp(Math.abs(G.speed) / 14, 0, 1.4);
  const turn = 2.0 * clamp(Math.abs(G.speed) / 5.5, 0, 1) * Math.sign(G.speed || 1);
  G.pos.yaw -= steer * turn * dt;
  scooterSteerVisual = U.damp(scooterSteerVisual, steer, 8, dt);

  const fx = Math.sin(G.pos.yaw), fz = Math.cos(G.pos.yaw);
  const nx = G.pos.x + fx*G.speed*dt, nz = G.pos.z + fz*G.speed*dt;
  const o = {x:nx, z:nz};
  const hit = W.resolve(o, 0.7);
  if(hit){
    const pen = Math.hypot(o.x-nx, o.z-nz);
    if(pen > 0.03){ if(Math.abs(G.speed) > 4) SR.Audio.sfx('err'); G.speed *= 0.3; }
  }
  G.pos.x = o.x; G.pos.z = o.z;

  // NPC 차 충돌
  G.carHitCool -= dt;
  for(const c of W.cars){
    const gp = c.g.position;
    const dd = U.dist(G.pos.x, G.pos.z, gp.x, gp.z);
    if(dd < 2.55 && G.carHitCool <= 0 && Math.abs(G.speed) > 1){
      const dx = G.pos.x - gp.x, dz = G.pos.z - gp.z, l = Math.hypot(dx,dz) || 1;
      const oo = {x:gp.x + dx/l*2.7, z:gp.z + dz/l*2.7}; W.resolve(oo, 0.7);
      G.pos.x = oo.x; G.pos.z = oo.z; G.speed *= 0.25; G.carHitCool = 1.5;
      toast('💥 쿵! 차량 조심하세요', 'warn', 1500); SR.Audio.sfx('honk');
    }
  }

  // 신호위반 & 정지선 준수
  G.sigCool -= dt;
  const axis = Math.abs(fx) > Math.abs(fz) ? 'EW' : 'NS';
  const sig = W.signalAtPos(G.pos.x, G.pos.z, axis, t);
  if(sig){
    if(G.sigKey !== sig.key){
      G.sigKey = sig.key;
      if(sig.state === 'red' && G.speed > 3.2 && G.sigCool <= 0) redLightViolation();
    }
  } else {
    G.sigKey = null;
    const ahead = nearestSigAhead(G.pos.x, G.pos.z, fx, fz, t);
    if(ahead){
      if(ahead.state === 'red' && Math.abs(G.speed) < 1.0){
        G.stopTimer += dt;
        if(G.stopTimer > 0.45 && G.stopMark !== ahead.key){
          G.stopMark = ahead.key; G.stats.stops++; saveProfile();
          toast('⏸ 정지선 준수! 안전운전 중 · 배달 보너스 유지', 'good', 1900);
          SR.Audio.sfx('ok');
        }
      } else if(ahead.state === 'green'){ G.stopTimer = 0; G.stopMark = null; }
      else if(Math.abs(G.speed) > 1.5){ G.stopTimer = 0; }
    } else { G.stopTimer = 0; }
  }

  // 시각 반영 (코너링 틸트 · 가감속 피치 · 핸들 꺾임 · 브레이크등)
  const gy = groundY(G.pos.x, G.pos.z);
  scooter.position.set(G.pos.x, gy, G.pos.z);
  scooter.rotation.y = G.pos.yaw;
  const lean = scooterSteerVisual * 0.36 * clamp(Math.abs(G.speed)/11, 0, 1);
  scooter.rotation.z = lean;
  const accel = (G.speed - scooterPrevSpeed) / Math.max(dt, 0.001); scooterPrevSpeed = G.speed;
  scooter.rotation.x = U.damp(scooter.rotation.x, clamp(-accel * 0.0045, -0.05, 0.055), 7, dt);
  const refs = scooter.userData.refs;
  for(const w of refs.wheels) w.rotation.x += (G.speed / 0.315) * dt;
  refs.frontWheel.rotation.y = scooterSteerVisual * 0.42;
  refs.rider.torso.rotation.z = -lean * 0.45;
  if(refs.rider.headPivot) refs.rider.headPivot.rotation.z = lean * 0.5;
  if(refs.tailGlow) refs.tailGlow.material.opacity = braking ? 1.0 : 0.55;
  if(refs.tailMat) refs.tailMat.color.setHex(braking ? 0xff1738 : 0xff2d4a);
  charG.visible = false;

  // 추격 카메라 (GTA 시네마틱: 속도에 따른 FOV·거리 + 코너링 롤, 드래그 시 궤도)
  const ratioN = clamp(Math.abs(G.speed) / 24, 0, 1.25);
  if(Math.abs(G.speed) > 0.8 && (nowT - orbit.lastDrag) > 0.7) orbit.yaw = U.dampAngle(orbit.yaw, 0, 3.0, dt);
  else if(Math.abs(G.speed) < 0.4 && (nowT - orbit.lastDrag) > 12) orbit.yaw = U.dampAngle(orbit.yaw, 0, 0.7, dt);
  const camAng = G.pos.yaw + Math.PI + orbit.yaw;
  const dist = 6.0 + ratioN*1.15, height = 2.92 + ratioN*0.42;
  const tx = G.pos.x + Math.sin(camAng)*dist, ty = gy + height, tz = G.pos.z + Math.cos(camAng)*dist;
  if(!chase.init){ chase.x = tx; chase.y = ty; chase.z = tz; chase.yaw = G.pos.yaw; chase.init = true; }
  chase.x = U.damp(chase.x, tx, 5.5, dt); chase.y = U.damp(chase.y, ty, 4.5, dt); chase.z = U.damp(chase.z, tz, 5.5, dt);
  cam.position.set(chase.x, chase.y, chase.z);
  const orbK = clamp(1 - Math.abs(orbit.yaw)/Math.PI, 0, 1); // 1=뒤(추격), 0=앞(얼굴)
  const lookAhead = 2.4*orbK + 0.3;
  cam.lookAt(G.pos.x + fx*lookAhead + (-fz)*scooterSteerVisual*0.5*orbK, gy + U.lerp(1.3, 1.52, 1-orbK), G.pos.z + fz*lookAhead + fx*scooterSteerVisual*0.5*orbK);
  cam.rotateZ(-scooterSteerVisual * 0.055 * clamp(Math.abs(G.speed)/14, 0, 1));
  const targetFov = 60 + ratioN*16 + (braking ? 1.5 : 0);
  cam.fov = U.damp(cam.fov, targetFov, 3.4, dt); cam.updateProjectionMatrix();

  // 엔진음
  SR.Audio.engine(ratio, true);

  // 버튼/프롬프트
  $('bAction').textContent = Math.abs(G.speed) < 0.5 ? '🅿️ 하차' : '🅿️ 서행 후 하차';
  $('bInterior').classList.add('hidden');
}

/* ============ 도보 (도시) ============ */
function updateFoot(dt, t){
  const ax = moveAxes();
  const inputOn = Math.abs(ax.x) + Math.abs(ax.y) > 0.08;
  if(inputOn && (nowT - orbit.lastDrag) > 0.5) orbit.yaw = U.dampAngle(orbit.yaw, 0, 2.6, dt);
  // 카메라 방향 기준 이동 (드래그 궤도 반영)
  const viewYaw = chase.yaw + orbit.yaw;
  const fwd = {x:Math.sin(viewYaw), z:Math.cos(viewYaw)};
  const right = {x:-fwd.z, z:fwd.x};
  let vx = fwd.x * ax.y + right.x * ax.x;
  let vz = fwd.z * ax.y + right.z * ax.x;
  const mag = Math.min(1, Math.hypot(vx, vz));
  let speed = 3.5 * (G.buffs.rest > 0 ? 1.05 : 1) * (G.hunger <= 0 ? 0.9 : 1);
  if(mag > 0.08){
    vx /= Math.hypot(vx, vz) || 1; vz /= Math.hypot(vx, vz) || 1;
    const targetYaw = Math.atan2(vx, vz);
    G.char.yaw = U.dampAngle(G.char.yaw, targetYaw, 12, dt);
    G.char.x += vx * speed * mag * dt;
    G.char.z += vz * speed * mag * dt;
    const o = {x:G.char.x, z:G.char.z};
    W.resolve(o, 0.42);
    G.char.x = o.x; G.char.z = o.z;
  }
  const moving = mag > 0.08;
  // 카메라 yaw는 캐릭터 뒤를 천천히 따라감
  if(moving) chase.yaw = U.dampAngle(chase.yaw, G.char.yaw, 2.6, dt);
  const gy = groundY(G.char.x, G.char.z);
  charG.position.set(G.char.x, gy, G.char.z);
  charG.rotation.y = G.char.yaw;
  charG.visible = true;
  A.animateChar(charG, dt, moving ? speed*mag : 0, t);

  // GTA 3인칭 카메라 (어깨 너머 · 가깝게 · 드래그로 360° 궤도)
  const camAng = chase.yaw + orbit.yaw + Math.PI;
  const camDist = 4.5, camH = 2.42;
  const tx = G.char.x + Math.sin(camAng)*camDist + right.x*0.42, ty = gy + camH, tz = G.char.z + Math.cos(camAng)*camDist + right.z*0.42;
  if(!chase.init){ chase.x = tx; chase.y = ty; chase.z = tz; chase.init = true; }
  chase.x = U.damp(chase.x, tx, 6, dt); chase.y = U.damp(chase.y, ty, 5, dt); chase.z = U.damp(chase.z, tz, 6, dt);
  cam.position.set(chase.x, chase.y, chase.z);
  cam.lookAt(G.char.x, gy + 1.36, G.char.z);
  cam.fov = U.damp(cam.fov, 58, 3, dt); cam.updateProjectionMatrix();

  // 스쿠터를 세워둔 위치 시각 반영
  scooter.position.set(G.pos.x, groundY(G.pos.x, G.pos.z), G.pos.z);
  scooter.rotation.y = G.pos.yaw; scooter.rotation.z = 0; scooter.visible = true;
  SR.Audio.engine(0, false);

  // 근처 상호작용
  const nearScoot = U.dist(G.char.x, G.char.z, G.pos.x, G.pos.z) < 4.2;
  const nearPortal = W.portalNear(G.char.x, G.char.z, 2.2);
  G.nearPortal = nearPortal;
  const actin = $('bAction'), bin = $('bInterior');
  if(nearScoot){ actin.textContent = '🛵 탑승'; actin.classList.remove('hidden'); }
  else actin.classList.add('hidden');
  if(nearPortal){
    const names = {dept:'🏬 신명백화점 입장', restaurant:'🍜 명동칼국수 입장', realty:'🏢 한빛부동산 입장'};
    bin.textContent = names[nearPortal.id] || '🚪 입장';
    bin.classList.remove('hidden');
  } else bin.classList.add('hidden');
}

/* ============ 실내 ============ */
function updateInterior(dt, t){
  const a = I.active; if(!a) return;
  // 영화 상영 중
  if(G.filmOn && I.film.on){
    I.film.t += dt;
    const prog = clamp(I.film.t / I.film.dur, 0, 1);
    $('filmProg').style.width = (prog*100).toFixed(1) + '%';
    charG.visible = false;
    camInt.position.set(0, 2.55, 4.6);
    camInt.lookAt(0, 3.25, -a.d/2 + 0.3);
    camInt.fov = 64; camInt.updateProjectionMatrix();
    I.update(dt, t);
    if(I.film.t >= I.film.dur) finishFilm();
    return;
  }
  const ax = moveAxes();
  const mag = Math.min(1, Math.hypot(ax.x, ax.y));
  // 거울 뷰: 캐릭터 정면 얼굴 클로즈업 (이동하거나 [돌아가기]로 종료)
  if(G.faceView){
    if(mag > 0.35){ setFaceView(false); }
    else {
      const hfx = Math.sin(G.char.yaw), hfz = Math.cos(G.char.yaw);
      let tx2 = G.char.x + hfx*2.32, tz2 = G.char.z + hfz*2.32;
      tx2 = clamp(tx2, -a.w/2 + 0.28, a.w/2 - 0.28); tz2 = clamp(tz2, -a.d/2 + 0.28, a.d/2 - 0.28);
      const ty2 = Math.min(a.h - 0.32, 1.7);
      if(!icam.init){ icam.x = tx2; icam.y = ty2; icam.z = tz2; icam.init = true; }
      icam.x = U.damp(icam.x, tx2, 6, dt); icam.y = U.damp(icam.y, ty2, 6, dt); icam.z = U.damp(icam.z, tz2, 6, dt);
      charG.position.set(G.char.x, 0, G.char.z);
      charG.rotation.y = G.char.yaw; charG.visible = true;
      A.animateChar(charG, dt, 0, t);
      camInt.position.set(icam.x, icam.y, icam.z);
      camInt.lookAt(G.char.x, 1.76, G.char.z);
      // 벽에 막혀 카메라가 가까워지면 FOV를 넓혀 구도를 일정하게 유지
      const rd = Math.max(0.9, Math.hypot(tx2 - G.char.x, tz2 - G.char.z));
      const fovT = clamp(2 * Math.atan(Math.tan(19 * Math.PI/180) * 2.32 / rd) * 180 / Math.PI, 22, 74);
      camInt.fov = U.damp(camInt.fov, fovT, 5, dt); camInt.updateProjectionMatrix();
      I.update(dt, t);
      updateInteriorPrompt(false);
      return;
    }
  }
  // 걷기: 카메라 시선 기준 이동 (드래그로 궤도 회전)
  const fwd = {x:-Math.sin(icam.yaw), z:-Math.cos(icam.yaw)};
  const right = {x:-fwd.z, z:fwd.x};
  let vx = fwd.x*ax.y + right.x*ax.x, vz = fwd.z*ax.y + right.z*ax.x;
  const speed = 3.3 * (G.buffs.rest > 0 ? 1.05 : 1);
  const moving = mag > 0.08 && !G.fading;
  if(moving){
    const l = Math.hypot(vx, vz) || 1; vx /= l; vz /= l;
    const yaw = Math.atan2(vx, vz);
    G.char.yaw = U.dampAngle(G.char.yaw, yaw, 12, dt);
    G.char.x = clamp(G.char.x + vx*speed*mag*dt, a.bounds.x1, a.bounds.x2);
    G.char.z = clamp(G.char.z + vz*speed*mag*dt, a.bounds.z1, a.bounds.z2);
  }
  charG.position.set(G.char.x, 0, G.char.z);
  charG.rotation.y = G.char.yaw;
  charG.visible = true;
  A.animateChar(charG, dt, moving ? speed*mag : 0, t);
  // 이동 중 & 최근 드래그 없었으면 카메라가 천천히 등 뒤로
  if(moving && (nowT - icam.lastDrag) > 1.2) icam.yaw = U.dampAngle(icam.yaw, G.char.yaw + Math.PI, 2.2, dt);
  // GTA 3인칭 궤도 카메라 (방 크기에 맞춰 · 어깨 너머 살짝 치우침)
  const cdist = clamp(a.d*0.58, 3.0, 5.2), cheight = clamp(a.h*0.64 + 0.35, 1.85, 2.6);
  let tx = G.char.x + Math.sin(icam.yaw)*cdist + right.x*0.36, tz = G.char.z + Math.cos(icam.yaw)*cdist + right.z*0.36;
  tx = clamp(tx, -a.w/2 + 0.22, a.w/2 - 0.22); tz = clamp(tz, -a.d/2 + 0.22, a.d/2 - 0.22);
  if(!icam.init){ icam.x = tx; icam.y = cheight; icam.z = tz; icam.init = true; }
  icam.x = U.damp(icam.x, tx, 6, dt); icam.y = U.damp(icam.y, cheight, 5, dt); icam.z = U.damp(icam.z, tz, 6, dt);
  camInt.position.set(icam.x, icam.y, icam.z);
  camInt.lookAt(G.char.x, 1.42, G.char.z);
  camInt.fov = U.damp(camInt.fov, 64, 4, dt); camInt.updateProjectionMatrix();
  I.update(dt, t);
  updateInteriorPrompt(false);
}

/* ============ 시트 클릭 위임 ============ */
function setupUI(){
  // 시작
  $('bStart').addEventListener('click', ()=>{
    SR.Audio.init(); SR.Audio.resume(); SR.Audio.setMuted(!G.sound);
    $('start').classList.add('hidden');
    $('hud').classList.remove('hidden'); $('controls').classList.remove('hidden');
    G.started = true; G.mode = 'drive';
    if(G.pos.x === D.startPos.x && G.pos.z === D.startPos.z){ G.pos = Object.assign({}, D.startPos); }
    scooter.position.set(G.pos.x, 0, G.pos.z); scooter.rotation.y = G.pos.yaw;
    chase.init = false; chase.yaw = G.pos.yaw;
    charG.visible = false;
    $('bAction').textContent = '🅿️ 하차';
    SR.Audio.sfx('ok');
    toast('🎄 메리 크리스마스! <b>명동 한복판</b>에서 배달을 시작해요', 'gold', 3200);
    setTimeout(()=>{ if(!G.delivery && !G.call) toast('🛵 조이스틱으로 달리고, <b>10초 뒤 첫 콜</b>이 와요', null, 3000); }, 1200);
    updateHUD();
  });

  // HUD 버튼
  $('bStocks').addEventListener('click', ()=>{ SR.Audio.sfx('tap'); openStocks(); });
  $('bElev').addEventListener('click', ()=>{ SR.Audio.sfx('tap'); openElevator(); });
  $('bSound').addEventListener('click', ()=>{
    G.sound = !G.sound; SR.Audio.setMuted(!G.sound); $('sndIco').textContent = G.sound ? '🔊' : '🔇'; $('bSound').classList.toggle('on', !G.sound);
    S.set('sound', G.sound);
  });
  if(!G.sound){ $('sndIco').textContent = '🔇'; $('bSound').classList.add('on'); }

  // 바로가기 버튼
  $('qDept').addEventListener('click', ()=>quickEnter('dept'));
  $('qRealty').addEventListener('click', ()=>quickHome());
  $('qRest').addEventListener('click', ()=>quickEnter('restaurant'));
  // 네비 목적지 선택(📍)
  $('nDept').addEventListener('click', ()=>toggleNav('dept'));
  $('nRealty').addEventListener('click', ()=>toggleNav('realty'));
  $('nRest').addEventListener('click', ()=>toggleNav('restaurant'));

  // 액션 버튼
  $('bAction').addEventListener('click', ()=>{
    if(G.mode === 'drive'){
      if(Math.abs(G.speed) > 0.8){ toast('🛑 먼저 브레이크로 세운 뒤 하차하세요!', null, 1400); return; }
      dismount();
    } else if(G.mode === 'foot') mountIfNear();
  });
  $('bInterior').addEventListener('click', ()=>{
    if(G.faceView){ setFaceView(false); return; }
    if(G.mode === 'foot' && G.nearPortal) enterPortal(G.nearPortal);
    else if(G.mode === 'interior' && G.promptSpot) doSpotAction(G.promptSpot);
  });
  $('bExit').addEventListener('click', ()=>{ if(!G.fading) exitInterior(); });
  $('bShop').addEventListener('click', ()=>{
    const a = I.active; if(!a || !a.shop) return;
    SR.Audio.sfx('tap');
    if(a.shop.action === 'homes') openHomes();
    else if(a.shop.action === 'dock') showDock();
  });
  $('bRest').addEventListener('click', restAtHome);

  // 콜 카드
  $('callAccept').addEventListener('click', acceptCall);
  $('callDecline').addEventListener('click', ()=>{ SR.Audio.sfx('tap'); dismissCall(); });
  $('rcClose').addEventListener('click', ()=>{ hudEls.receipt.classList.add('hidden'); G.receiptTimer = 0; });
  $('sheetClose').addEventListener('click', closeSheet);
  $('sheetBg').addEventListener('click', closeSheet);
  $('filmSkip').addEventListener('click', ()=>{ if(I.film.on) I.skipFilm(); });

  // 도크 클릭
  $('dockList').addEventListener('click', e=>{
    const b = e.target.closest('[data-act]'); if(!b) return;
    const act = b.dataset.act;
    if(act === 'outfit') buyOrWearOutfit(b.dataset.id);
    else if(act === 'upSpeed') upgradeSpeed();
    else if(act === 'upBox') upgradeBox();
    else if(act === 'film') startFilm();
    else if(act === 'eat') eatFood(b.dataset.id);
    else if(act === 'consume') consumeItem(b.dataset.kind, b.dataset.id);
  });

  // 시트 클릭 위임
  $('sheetBody').addEventListener('click', e=>{
    const t = e.target;
    const elev = t.closest('[data-floor]'); if(elev){ SR.Audio.sfx('tap'); goFloor(elev.dataset.floor); return; }
    const st = t.closest('[data-stock]'); if(st){ G.selStock = st.dataset.stock; SR.Audio.sfx('tap'); renderStocks(); return; }
    const q = t.closest('[data-qty]'); if(q){ G.tradeQty = q.dataset.qty === 'max' ? 'max' : parseInt(q.dataset.qty, 10); SR.Audio.sfx('tap'); renderStocks(); return; }
    if(t.closest('#btnBuy')){ tradeStock(G.selStock, 'buy'); return; }
    if(t.closest('#btnSell')){ tradeStock(G.selStock, 'sell'); return; }
    const hb = t.closest('[data-home-buy]'); if(hb){ buyHome(hb.dataset.homeBuy); return; }
    const he = t.closest('[data-home-enter]'); if(he){ enterHome(he.dataset.homeEnter, true); return; }
    const hp = t.closest('[data-home-preview]'); if(hp){ enterHome(hp.dataset.homePreview, G.homes.includes(hp.dataset.homePreview)); return; }
    const hset = t.closest('[data-home-set]'); if(hset){ setHomeId(hset.dataset.homeSet); return; }
    const hsheet = t.closest('[data-home-sheet]'); if(hsheet){ SR.Audio.sfx('tap'); openHomes(); return; }
  });

  // 페이지 숨김 시 저장
  const onHide = ()=>{ if(G.started) saveAll(); };
  document.addEventListener('visibilitychange', ()=>{ if(document.hidden) onHide(); });
  window.addEventListener('pagehide', onHide);
  window.addEventListener('blur', onHide);
}
function buyHome(id){
  const hm = D.homes.find(h=>h.id===id); if(!hm) return;
  if(G.homes.includes(id)) return;
  if(G.cash < hm.price){ toast('💸 현금이 부족해요', 'warn'); SR.Audio.sfx('err'); return; }
  G.cash -= hm.price; G.homes.push(id); if(!G.homeId) G.homeId = id;
  saveProfile(); SR.Audio.sfx('cash'); SR.Audio.sfx('buy');
  toast('🎉 <b>' + hm.name + '</b> 구매 완료! 이제 내 집이에요', 'gold', 3200);
  updateHUD();
  // 구매 즉시 내 집 입장 제안
  const h = '<div class="bought-card"><div class="bought-ic">' + hm.ic + '</div>'
    + '<div class="bought-nm">' + hm.name + ' <span class="hbadge owned">보유</span>' + (G.homeId===id ? ' <span class="hbadge cur">거주 중</span>' : '') + '</div>'
    + '<div class="bought-spec">' + hm.pyeong + ' · ' + hm.view + '</div>'
    + '<div class="bought-fx">🛏 ' + hm.buff + '</div>'
    + '<div class="bought-note">열쇠를 받았어요! 지금 바로 우리 집에 들어가 볼까요?</div></div>'
    + '<div class="h-btns" style="margin-top:12px"><button class="btn gold big" data-home-enter="' + id + '">🚪 지금 내 집 들어가기</button>'
    + '<button class="btn ghost" data-home-sheet="1">🏢 매물 더 보기</button></div>';
  openSheet('🎉 축하합니다! 내 집이 생겼어요', h, 'homeBought');
}

/* ============ 기본 3D 네비게이션 (길 안내) ============ */
const NAV_BTN = {dept:'nDept', realty:'nRealty', restaurant:'nRest'};
const NAV_PLACE = {};
for(const p of D.portals){
  NAV_PLACE[p.id] = {id:p.id, name:p.name, x:p.x, z:p.z, color:p.color,
    icon: p.id === 'dept' ? '🏬' : (p.id === 'realty' ? '🏠' : '🍜')};
}
function navTarget(){
  const d = G.delivery;
  if(d){
    if(d.stage === 'pickup') return {kind:'pickup', name:d.store.name, x:d.store.x, z:d.store.z, icon:d.store.icon || '📦', color:'#ffd166'};
    return {kind:'drop', name:d.drop.name, x:d.drop.x, z:d.drop.z, cake:!!d.cake, icon:d.cake ? '🎂' : '📍', color:d.cake ? '#ff7eb6' : '#5ee6a8'};
  }
  const p = (G.navTarget && NAV_PLACE[G.navTarget]) || NAV_PLACE.dept;
  return {kind:'portal', id:p.id, name:p.name, x:p.x, z:p.z, icon:p.icon, color:p.color, isDefault:!(G.navTarget && NAV_PLACE[G.navTarget])};
}
function navProject(x, z){
  const R = D.roads, LIM = 46.8; let best = null;
  const cl = v => clamp(v, -LIM, LIM);
  for(let i=0;i<R.length;i++){
    let dd = Math.abs(x - R[i]);
    if(!best || dd < best.d) best = {x:R[i], z:cl(z), line:'v', idx:i, d:dd};
    dd = Math.abs(z - R[i]);
    if(dd < best.d) best = {x:cl(x), z:R[i], line:'h', idx:i, d:dd};
  }
  return best;
}
/* 도로 그리드를 따르는 네비 경로 (도로 교차점 9개 + 출발/도착 투영점) */
function navPath(sx, sz, tx, tz){
  const R = D.roads, N = R.length, M = N*N, S = M, E = M+1, V = M+2, INF = 1e9;
  const q1 = navProject(sx, sz), q2 = navProject(tx, tz);
  const nodeX = [], nodeZ = [];
  for(let i=0;i<N;i++) for(let j=0;j<N;j++){ nodeX.push(R[i]); nodeZ.push(R[j]); }
  nodeX.push(q1.x); nodeZ.push(q1.z); nodeX.push(q2.x); nodeZ.push(q2.z);
  const adj = []; for(let i=0;i<V;i++) adj.push([]);
  const link = (a,b,w)=>{ adj[a].push([b,w]); adj[b].push([a,w]); };
  for(let i=0;i<N;i++) for(let j=0;j<N;j++){
    const id = i*N + j;
    if(i+1 < N) link(id, (i+1)*N + j, R[i+1] - R[i]);
    if(j+1 < N) link(id, i*N + (j+1), R[j+1] - R[j]);
  }
  const attach = (node, q)=>{
    if(q.line === 'v'){ for(let j=0;j<N;j++) link(node, q.idx*N + j, Math.abs(q.z - R[j])); }
    else { for(let i=0;i<N;i++) link(node, i*N + q.idx, Math.abs(q.x - R[i])); }
  };
  attach(S, q1); attach(E, q2);
  if(q1.line === q2.line && q1.idx === q2.idx){
    link(S, E, q1.line === 'v' ? Math.abs(q1.z - q2.z) : Math.abs(q1.x - q2.x));
  }
  const dist = new Array(V).fill(INF), prev = new Array(V).fill(-1), done = new Array(V).fill(false);
  dist[S] = 0;
  for(let it=0; it<V; it++){
    let u = -1, bd = INF;
    for(let i=0;i<V;i++) if(!done[i] && dist[i] < bd){ bd = dist[i]; u = i; }
    if(u < 0) break; done[u] = true;
    for(const e of adj[u]){ const nd = dist[u] + e[1]; if(nd < dist[e[0]]){ dist[e[0]] = nd; prev[e[0]] = u; } }
  }
  if(prev[E] < 0) return [{x:sx, z:sz}, {x:tx, z:tz}];
  const seq = [];
  for(let u=E; u>=0; u=prev[u]){ seq.push(u); if(u === S) break; }
  seq.reverse();
  const pts = [{x:sx, z:sz}];
  for(const u of seq) pts.push({x:nodeX[u], z:nodeZ[u]});
  pts.push({x:tx, z:tz});
  const out = [pts[0]];
  for(let i=1;i<pts.length;i++){
    const a = out[out.length-1], p = pts[i];
    if(U.dist(a.x, a.z, p.x, p.z) < 0.3) continue;
    out.push(p);
  }
  for(let i=out.length-2; i>=1; i--){
    const a = out[i-1], b = out[i], c = out[i+1];
    const cross = (b.x - a.x)*(c.z - b.z) - (b.z - a.z)*(c.x - b.x);
    const dot = (b.x - a.x)*(c.x - b.x) + (b.z - a.z)*(c.z - b.z);
    if(Math.abs(cross) < 0.5 && dot >= 0) out.splice(i, 1);
  }
  return out;
}

/* 바닥 셰브론(이동하는 네온 길안내) */
const NAV_MAX = 26;
const navGroup = new THREE.Group(); navGroup.visible = false; worldScene.add(navGroup);
const navTex = (function(){
  const c = SR.Tex.cnv(128, 128), x = c.x;
  x.clearRect(0,0,128,128);
  x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = 20;
  x.strokeStyle = '#ffffff'; x.shadowColor = '#ffffff'; x.shadowBlur = 16;
  x.beginPath(); x.moveTo(24, 94); x.lineTo(64, 40); x.lineTo(104, 94); x.stroke();
  x.shadowBlur = 0; x.lineWidth = 8; x.strokeStyle = '#ffffff';
  x.beginPath(); x.moveTo(24, 94); x.lineTo(64, 40); x.lineTo(104, 94); x.stroke();
  return SR.Tex.tex(c.c);
})();
const navChevrons = [];
for(let i=0;i<NAV_MAX;i++){
  const mat = new THREE.MeshBasicMaterial({map:navTex, color:0x5ce1e6, transparent:true, opacity:0.8, depthWrite:false,
    blending:THREE.AdditiveBlending, side:THREE.DoubleSide, fog:false, toneMapped:false});
  const mesh = new THREE.Mesh(SR.GEO.plane, mat);
  mesh.rotation.x = -Math.PI/2; mesh.renderOrder = 3; mesh.visible = false;
  navGroup.add(mesh); navChevrons.push(mesh);
}
const nav = {target:null, path:[], cum:[], total:0, remain:0, nextX:0, nextZ:0, calcT:0, key:''};
function navUpdate(dt, t){
  const ext = (G.mode === 'drive' || G.mode === 'foot');
  navGroup.visible = ext;
  if(!ext) return;
  const px = G.mode === 'drive' ? G.pos.x : G.char.x;
  const pz = G.mode === 'drive' ? G.pos.z : G.char.z;
  const tg = navTarget();
  const key = tg.kind + '|' + tg.name + '|' + Math.round(tg.x*10) + ',' + Math.round(tg.z*10);
  nav.calcT -= dt;
  if(key !== nav.key || nav.calcT <= 0 || nav.path.length < 2){
    nav.key = key; nav.calcT = 0.3;
    nav.target = tg;
    nav.path = navPath(px, pz, tg.x, tg.z);
  }
  // 출발점을 현재 위치로 계속 앵커링 + 이미 지나친 경유점은 건너뛰기
  nav.path[0].x = px; nav.path[0].z = pz;
  while(nav.path.length > 2){
    const b = nav.path[1], c = nav.path[2];
    const dx = c.x - b.x, dz = c.z - b.z, L = Math.hypot(dx, dz) || 1;
    if(((px - b.x)*dx + (pz - b.z)*dz) / L > 0.2) nav.path.shift();
    else break;
  }
  nav.cum = [0];
  for(let i=1;i<nav.path.length;i++) nav.cum.push(nav.cum[i-1] + U.dist(nav.path[i-1].x, nav.path[i-1].z, nav.path[i].x, nav.path[i].z));
  nav.total = nav.cum[nav.cum.length-1] || 0;
  nav.remain = nav.total;
  // 방향 화살표는 다음 경유지 기준
  let nx = nav.path[nav.path.length-1].x, nz = nav.path[nav.path.length-1].z;
  for(let i=1;i<nav.path.length;i++){
    if(U.dist(px, pz, nav.path[i].x, nav.path[i].z) >= 2.2){ nx = nav.path[i].x; nz = nav.path[i].z; break; }
  }
  nav.nextX = nx; nav.nextZ = nz;
  // 셰브론 배치 (플레이어 앞쪽으로 흐르는 네온)
  const spacing = 2.7;
  let ci = 0;
  for(let d = 1.9; d < nav.total - 0.4 && ci < navChevrons.length; d += spacing){
    let seg = 1;
    while(seg < nav.cum.length - 1 && nav.cum[seg] < d) seg++;
    const a = nav.path[seg-1], b = nav.path[seg];
    const L = (nav.cum[seg] - nav.cum[seg-1]) || 1;
    const f = (d - nav.cum[seg-1]) / L;
    const x = a.x + (b.x - a.x)*f, z = a.z + (b.z - a.z)*f;
    const yaw = Math.atan2(b.x - a.x, b.z - a.z);
    const m = navChevrons[ci];
    m.visible = true;
    m.position.set(x, groundY(x, z) + 0.12, z);
    m.rotation.set(-Math.PI/2, 0, yaw + Math.PI);
    const wave = 0.5 + 0.5 * Math.sin(t*5.5 - ci*0.85);
    m.material.opacity = 0.28 + 0.62 * wave;
    m.scale.setScalar(1.75 + 0.35 * wave);
    m.material.color.set(tg.color);
    ci++;
  }
  for(; ci < navChevrons.length; ci++) navChevrons[ci].visible = false;
}
function toggleNav(id){
  if(!G.started || G.mode === 'interior' || !NAV_PLACE[id]) return;
  if(G.navTarget === id){
    G.navTarget = null; SR.Audio.sfx('tap');
    toast('📍 기본 안내로 변경 · ' + NAV_PLACE.dept.name, null, 1700);
  } else {
    G.navTarget = id; SR.Audio.sfx('tap');
    toast('📍 길 안내 목적지 · <b>' + NAV_PLACE[id].name + '</b>' + (G.delivery ? ' (배달 중엔 픽업/배달지 우선)' : ''), 'gold', 1900);
  }
  S.set('navTarget', G.navTarget);
  nav.key = '';
}

/* ============ 메인 루프 ============ */
let nowT = 0, lastT = 0, hudAcc = 0, radarAcc = 0;
let titleA = 0.55;

function frame(ms){
  requestAnimationFrame(frame);
  const t = ms / 1000;
  let dt = Math.min(0.08, Math.max(0.001, t - lastT));
  lastT = t; nowT = t;

  // 타이틀 화면
  if(G.mode === 'title'){
    renderer.toneMappingExposure = 1.12;
    const sway = Math.sin(t*0.13)*2.4;
    titleCam.position.set(-20 + sway, 12.2 + Math.sin(t*0.3)*0.6, 35.5 + Math.sin(t*0.07)*1.8);
    titleCam.lookAt(-20 + sway*0.5, 9.6, 12);
    W.update(dt, t, titleCam.position);
    renderer.render(worldScene, titleCam);
    return;
  }

  // 경제/시간
  if(!G.fading){
    G.timeMin += dt * D.timeScale; if(G.timeMin >= 1440){ G.timeMin -= 1440; G.day++; }
    let hDecay = 0.07, eDecay = 0.045;
    if(G.buffs.cine > 0) eDecay *= 0.5;
    if(G.mode === 'drive' && Math.abs(G.speed) > 12) eDecay += 0.02;
    if(G.hunger <= 0) eDecay += 0.05;
    G.hunger = clamp(G.hunger - hDecay*dt, 0, 100);
    G.energy = clamp(G.energy - eDecay*dt, 0, 100);
    if(G.buffs.cine > 0) G.buffs.cine = Math.max(0, G.buffs.cine - dt);
    if(G.buffs.rest > 0) G.buffs.rest = Math.max(0, G.buffs.rest - dt);
  }
  // 주식 틱
  G.stockTick += dt;
  if(G.stockTick >= 2){ G.stockTick -= 2; tickStocks(); }

  // 콜 생성 / 타이머
  if(G.started && !G.fading){
    if(G.call){
      G.call.t += dt;
      $('callTimer').style.transform = 'scaleX(' + clamp(1 - G.call.t / G.call.life, 0, 1) + ')';
      if(G.call.t >= G.call.life) dismissCall();
    } else if(!G.delivery && G.mode !== 'interior' && !sheetOpen()){
      G.callTimer -= dt;
      if(G.callTimer <= 0) makeCall();
    }
  }
  if(G.receiptTimer > 0){ G.receiptTimer -= dt; if(G.receiptTimer <= 0){ hudEls.receipt.classList.add('hidden'); } }

  // 모드별 업데이트
  if(G.mode === 'drive') updateDrive(dt, t);
  else if(G.mode === 'foot') updateFoot(dt, t);
  else if(G.mode === 'interior') updateInterior(dt, t);
  navUpdate(dt, t);

  if(G.mode !== 'interior'){
    updateDelivery(dt, t);
    W.update(dt, t, cam.position);
    renderer.toneMappingExposure = G.mode === 'foot' ? 1.15 : 1.15;
    renderer.render(worldScene, cam);
  } else {
    renderer.toneMappingExposure = G.filmOn ? 1.05 : 0.98;
    renderer.render(I.active.scene, camInt);
  }

  // HUD 갱신 (8Hz)
  hudAcc += dt;
  if(hudAcc > 0.12){ hudAcc = 0; updateHUD(); }
  radarAcc += dt;
  if(radarAcc > 0.1){ radarAcc = 0; drawRadar(); }
}

/* ============ 부팅 ============ */
function boot(){
  loadState();
  refreshLooks();
  setupInput();
  setupUI();
  onResize();
  // 초기 위치
  scooter.position.set(G.pos.x, 0, G.pos.z); scooter.rotation.y = G.pos.yaw;
  charG.visible = false;
  $('loading').style.display = 'none';
  updateHUD();
  requestAnimationFrame(ms=>{ lastT = ms/1000; frame(ms); });
  // 디버그/테스트 훅
  SR.debug = {G:G, I:I, W:W, openStocks:openStocks, openElevator:openElevator, openHomes:openHomes, enterPortal:enterPortal, exitInterior:exitInterior,
    goFloor:goFloor, enterHome:enterHome, dismount:dismount, mountIfNear:mountIfNear, makeCall:makeCall, acceptCall:acceptCall,
    buyOrWearOutfit:buyOrWearOutfit, buyHome:buyHome, upgradeSpeed:upgradeSpeed, upgradeBox:upgradeBox, startFilm:startFilm,
    restAtHome:restAtHome, tradeStock:tradeStock, showDock:showDock, renderStocks:renderStocks, enterInteriorCommon:enterInteriorCommon, quickEnter:quickEnter,
    quickHome:quickHome, openMyHome:openMyHome, setFaceView:setFaceView, toggleFaceView:()=>setFaceView(), setHomeId:setHomeId, orbit:orbit, icam:icam, chase:chase, input:input,
    cam:cam, camInt:camInt, titleCam:titleCam, renderer:renderer, saveAll:saveAll, nav:nav, navUpdate:navUpdate, toggleNav:toggleNav, navPath:navPath};
}
window.addEventListener('error', e=>{
  const l = $('loading'); if(l && l.style.display !== 'none'){ l.style.display = 'flex'; l.textContent = '오류: ' + e.message; }
});
boot();

})();
