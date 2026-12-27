/* ===== multiplayer.js — 서울 배달 라이더 3D · 🌐 실시간 멀티플레이 (동시접속 · 같은 위치 만남) =====
 *  - chat-config.js 의 Supabase 프로젝트를 그대로 사용 (별도 테이블/SQL 불필요)
 *  - chat.js 와 "같은 Realtime 채널(realtime:<channel>)" · "같은 id(uid)·닉네임" 공유
 *  - 6~7Hz Broadcast 로 { id, nick, x, z, ry, y, zone, zoneName, vehicle, indoor, gender, coat, pants, helmet, cosmetic, ts } 전송
 *  - 받은 위치에 다른 라이더(3D 캐릭터/탈것) + 머리 위 네온 닉네임 라벨을 보간(lerp) 표시
 *  - 10초 이상 패킷이 없는 유저는 자동 제거(메모리 누수 방지)
 *  - 상단 배지(🟢 동시접속 N명) → 접속자 목록 시트(📍 다가가기 · 👋 인사하기)
 */
(function(){
'use strict';
const SR = window.SR = window.SR || {};
const $ = (id)=>document.getElementById(id);

/* ---------- 설정 (chat-config.js 공유) ---------- */
const CFG = window.SR3D_CHAT_CONFIG || {};
const CFG_URL = String(CFG.supabaseUrl || '').trim().replace(/\/+$/, '');
const CFG_KEY = String(CFG.supabaseAnonKey || '').trim();
const CHANNEL = String(CFG.channel || 'seoul-rider-global').trim() || 'seoul-rider-global';
const LIVE = /^https?:\/\//i.test(CFG_URL) && CFG_KEY.length > 0;
const TOPIC = 'realtime:' + CHANNEL;

const SEND_MS = 150;      // ≈ 6.7Hz 브로드캐스트
const TTL_MS = 10000;     // 10초 이상 패킷 없는 유저 자동 제거
const NEAR_M = 80;        // '근처' 기준 거리

/* ---------- 상태 ---------- */
const S = {
  live: LIVE, status: LIVE ? 'connecting' : 'demo',
  ws: null, wsReady: false, wsRef: 0, joinRef: '', hbTimer: null,
  retry: 0, retryTimer: null,
  peers: {}, acc: 0, listT: 0, lastGreet: 0,
  followId: null, followUntil: 0,
  started: false
};

/* ---------- 유틸 ---------- */
function lsGet(k, def){ try{ const v = localStorage.getItem('sr3d.chat.' + k); return v == null ? def : JSON.parse(v); }catch(e){ return def; } }
function uid(){
  const C = SR.Chat && SR.Chat.state;
  if(C && typeof C.uid === 'string' && C.uid.length >= 8) return C.uid;
  let u = lsGet('uid', ''); if(typeof u !== 'string' || u.length < 8){ u = 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); try{ localStorage.setItem('sr3d.chat.uid', JSON.stringify(u)); }catch(e){} }
  return u;
}
function nick(){
  const C = SR.Chat && SR.Chat.state;
  if(C && typeof C.nick === 'string' && C.nick.length >= 2) return C.nick;
  const n = lsGet('nick', ''); return (typeof n === 'string' && n.length >= 2) ? n : '서울라이더';
}
function sanitizeNick(raw){
  let s = String(raw == null ? '' : raw).replace(/[<>\r\n]/g, '').trim().slice(0, 12);
  return s || '라이더';
}
function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function sfx(n){ try{ if(SR.Audio && SR.Audio.sfx) SR.Audio.sfx(n); }catch(e){} }
function toast(msg, kind, ms){ try{ if(SR.debug && SR.debug.toast) SR.debug.toast(msg, kind, ms); }catch(e){} }
function dist2(ax, az, bx, bz){ return Math.hypot(ax - bx, az - bz); }
function angDiff(a, b){ let d = (b - a) % (Math.PI*2); if(d > Math.PI) d -= Math.PI*2; if(d < -Math.PI) d += Math.PI*2; return d; }
function groundY(x, z){
  const D = SR.DATA;
  if(!D) return 0;
  for(const cx of D.blocks) for(const cz of D.blocks){
    if(Math.abs(x - cx) < 14 && Math.abs(z - cz) < 14) return 0.16;
  }
  return 0;
}
function clamp(v, a, b){ return Math.max(a, Math.min(b, v)); }

/* ---------- 내 현재 상태 → 패킷 ---------- */
function localState(){
  const G = SR.G, D = SR.DATA;
  let x = 0, z = 0, ry = 0, y = 0, indoor = false, vehicle = null, zoneId = '', zoneName = '';
  if(!G) return {x:0, z:0, ry:0, y:0, indoor:true, vehicle:null, zoneId:'', zoneName:''};
  if(G.mode === 'interior'){
    indoor = true;
    const lp = G.lastPortal; x = lp ? lp.x : G.pos.x; z = lp ? lp.z : G.pos.z; ry = 0;
    const a = SR.I && SR.I.active;
    zoneId = G.zone || 'myeongdong';
    if(a && a.type === 'dept') zoneName = '신명백화점' + (a.floor ? ' ' + (D.floors[a.floor] ? D.floors[a.floor].label : a.floor + 'F') : '');
    else if(a && a.type === 'home') zoneName = '내 집';
    else if(a && a.type === 'restaurant') zoneName = '명동칼국수';
    else if(a && a.type === 'realty') zoneName = '한빛부동산';
    else zoneName = '실내';
  } else if(G.mode === 'foot'){
    x = G.char.x; z = G.char.z; ry = G.char.yaw; y = groundY(x, z);
    zoneId = D.zoneAt(x, z); zoneName = (D.zoneById[zoneId] || {}).name || '';
  } else {
    x = G.pos.x; z = G.pos.z; ry = G.pos.yaw;
    const vid = (SR.debug && SR.debug.activeVehId) ? SR.debug.activeVehId() : G.vehicle;
    const v = D.vehicles.find(vv=>vv.id === vid);
    vehicle = vid || null;
    y = (v && v.kind === 'heli') ? G.alt : groundY(x, z);
    zoneId = D.zoneAt(x, z); zoneName = (D.zoneById[zoneId] || {}).name || '';
  }
  return {x:x, z:z, ry:ry, y:y, indoor:indoor, vehicle:vehicle, zoneId:zoneId, zoneName:zoneName};
}
function buildPayload(){
  const G = SR.G; if(!G) return null;
  const st = localState();
  return {
    id: uid(), nick: nick(),
    x: Math.round(st.x*100)/100, z: Math.round(st.z*100)/100, ry: Math.round(st.ry*1000)/1000,
    y: Math.round(st.y*100)/100,
    zone: st.zoneId, zoneName: st.zoneName,
    vehicle: st.indoor ? null : st.vehicle, indoor: st.indoor,
    gender: G.gender || 'male',
    coat: (G.outfit.jacket && G.outfit.jacket.color) || '#20232e', coatStyle: (G.outfit.jacket && G.outfit.jacket.style) || 'jacket',
    pants: (G.outfit.pants && G.outfit.pants.color) || '#2d4166',
    helmet: (G.outfit.helmet && G.outfit.helmet.color) || '#f0f2f7', helmetStyle: (G.outfit.helmet && G.outfit.helmet.style) || 'open',
    cosmetic: G.cosmetic || null,
    ts: Date.now()
  };
}
function sendPos(){
  if(!S.wsReady) return false;
  const p = buildPayload(); if(!p) return false;
  return broadcast('pos', p);
}

/* ---------- Supabase Realtime WebSocket (Phoenix Channels v1.0.0) ---------- */
function wsSend(obj){
  if(S.ws && S.ws.readyState === 1){ try{ S.ws.send(JSON.stringify(obj)); }catch(e){} }
}
function broadcast(event, payload){
  if(!S.live) return false;
  if(!S.wsReady || !S.ws || S.ws.readyState !== 1) return false;
  wsSend({topic:TOPIC, event:'broadcast', payload:{type:'broadcast', event:event, payload:payload}, ref:String(++S.wsRef)});
  return true;
}
function scheduleReconnect(){
  if(!LIVE) return;
  clearTimeout(S.retryTimer);
  const wait = Math.min(15000, Math.round(1000 * Math.pow(1.8, Math.min(S.retry, 6))));
  S.retry++;
  S.retryTimer = setTimeout(connect, wait);
}
function setStatus(st){
  S.status = st; S.started = true;
  renderBadge();
}
function connect(){
  if(!LIVE){ setStatus('demo'); return; }
  clearTimeout(S.retryTimer);
  if(S.ws){ try{ S.ws.onclose = null; S.ws.close(); }catch(e){} S.ws = null; }
  S.wsReady = false; setStatus(S.retry > 0 ? 'reconnecting' : 'connecting');

  const wsUrl = CFG_URL.replace(/^http/i, 'ws') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(CFG_KEY) + '&vsn=1.0.0';
  let ws; try{ ws = new WebSocket(wsUrl); }catch(e){ setStatus('error'); scheduleReconnect(); return; }
  S.ws = ws;

  ws.onopen = ()=>{
    if(S.ws !== ws) return;
    S.joinRef = String(++S.wsRef);
    wsSend({
      topic:TOPIC, event:'phx_join',
      payload:{
        config:{broadcast:{ack:false, self:false}, presence:{key:uid()}, private:false, postgres_changes:[]},
        access_token:CFG_KEY
      },
      ref:S.joinRef
    });
    // Presence track — 같은 채널에 접속 중임을 알림 (Broadcast 하트비트와 함께 이중으로 동시접속 상태 유지)
    wsSend({topic:TOPIC, event:'presence', payload:{type:'presence', event:'track', payload:{id:uid(), nick:nick()}}, ref:String(++S.wsRef)});
    clearInterval(S.hbTimer);
    S.hbTimer = setInterval(()=>{
      if(S.ws !== ws) return;
      wsSend({topic:'phoenix', event:'heartbeat', payload:{}, ref:String(++S.wsRef)});
    }, 25000);
  };
  ws.onmessage = (ev)=>{
    if(S.ws !== ws) return;
    let m; try{ m = JSON.parse(ev.data); }catch(e){ return; }
    if(!m || !m.event) return;
    if(m.topic === TOPIC && m.event === 'phx_reply' && m.ref === S.joinRef && m.payload){
      if(m.payload.status === 'ok'){ S.wsReady = true; S.retry = 0; setStatus('live'); sendPos(); }
      else setStatus('error');
      return;
    }
    if(m.topic === TOPIC && m.event === 'broadcast' && m.payload){
      const p = m.payload;
      if(p.event === 'pos' && p.payload) onPos(p.payload);
      else if(p.event === 'greet' && p.payload) onGreet(p.payload);
      else if(p.event === 'bye' && p.payload) onBye(p.payload);
      return;
    }
    if(m.event === 'phx_error' || m.event === 'phx_close'){ S.wsReady = false; setStatus('reconnecting'); }
  };
  ws.onclose = ()=>{
    if(S.ws !== ws) return;
    S.wsReady = false;
    clearInterval(S.hbTimer);
    if(LIVE){ setStatus('reconnecting'); scheduleReconnect(); }
  };
  ws.onerror = ()=>{ /* onclose 가 재연결을 맡는다 */ };
}
function disconnect(){
  try{ broadcast('bye', {id:uid()}); }catch(e){}
  clearTimeout(S.retryTimer); clearInterval(S.hbTimer);
  if(S.ws){ try{ S.ws.onclose = null; S.ws.close(); }catch(e){} S.ws = null; }
  S.wsReady = false;
  for(const id in S.peers) removePeer(id);
}

/* ---------- 3D 아바타 · 닉네임 네온 라벨 ---------- */
const LABEL_Y = {foot:2.05, scooter:2.35, bike:2.2, super:2.05, heli:3.25};
function outfitFrom(p){
  return {
    jacket:{color:p.coat || '#20232e', style:p.coatStyle || 'jacket'},
    pants:{color:p.pants || '#2d4166', style:'pants'},
    helmet:{color:p.helmet || '#f0f2f7', style:p.helmetStyle || 'open'}
  };
}
function vehKindOf(vehicleId){
  const D = SR.DATA; const v = D && vehicleId ? D.vehicles.find(vv=>vv.id === vehicleId) : null;
  return v ? v.kind : 'scooter';
}
function buildAvatar(peer){
  const A = SR.Actors, D = SR.DATA;
  const kind = peer.vk;
  let root;
  const of = outfitFrom(peer);
  if(kind === 'foot'){
    root = A.buildChar();
    A.applyCharOutfit(root, of);
    A.applyGender(root, peer.gender || 'male');
    A.applyCosmeticHead(root.userData.refs.headG, peer.cosmetic || null);
  } else {
    if(kind === 'bike') root = A.buildBike();
    else if(kind === 'super') root = A.buildSupercar();
    else if(kind === 'heli') root = A.buildHeli();
    else root = A.buildScooter();
    if(kind === 'scooter') A.applyScooterLook(root, 1, 1);
    const veh = peer.vehicle ? D.vehicles.find(v=>v.id === peer.vehicle) : null;
    if(kind !== 'scooter' && veh && A.applyVehicleVariant) A.applyVehicleVariant(root, veh);
    if(A.applyRiderOutfit) A.applyRiderOutfit(root, of);
    if(A.applyGender) A.applyGender(root, peer.gender || 'male');
    const rg = root.userData.refs.riderGroup || (root.userData.refs.rider && root.userData.refs.rider.g) || null;
    if(rg) rg.visible = true;
    const rr = root.userData.refs.rider; const hg = rr && rr.headG;
    if(hg) A.applyCosmeticHead(hg, peer.cosmetic || null);
  }
  root.userData._mpKind = kind;
  return root;
}
function roundRect(x, rx, ry, rw, rh, r){
  x.beginPath();
  x.moveTo(rx + r, ry); x.lineTo(rx + rw - r, ry); x.quadraticCurveTo(rx + rw, ry, rx + rw, ry + r);
  x.lineTo(rx + rw, ry + rh - r); x.quadraticCurveTo(rx + rw, ry + rh, rx + rw - r, ry + rh);
  x.lineTo(rx + r, ry + rh); x.quadraticCurveTo(rx, ry + rh, rx, ry + rh - r);
  x.lineTo(rx, ry + r); x.quadraticCurveTo(rx, ry, rx + r, ry); x.closePath();
}
function makeLabel(text, accent){
  const c = document.createElement('canvas'); c.width = 512; c.height = 160;
  const x = c.getContext('2d');
  const name = String(text || '라이더').slice(0, 12);
  const col = accent || '#5ce1e6';
  const font = name.length > 8 ? 42 : 54;
  x.font = '800 ' + font + 'px Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  const tw = Math.min(488, Math.max(150, x.measureText(name).width + 76));
  const x0 = 256 - tw/2, y0 = 20, w = tw, h = 104;
  roundRect(x, x0, y0, w, h, 32);
  x.fillStyle = 'rgba(6,10,26,0.84)'; x.fill();
  x.lineWidth = 5; x.strokeStyle = col; x.shadowColor = col; x.shadowBlur = 16; x.stroke();
  x.shadowBlur = 0;
  x.fillStyle = '#ffffff'; x.fillText(name, 256, y0 + h/2 + 2);
  x.beginPath(); x.moveTo(238, y0 + h - 1); x.lineTo(256, y0 + h + 20); x.lineTo(274, y0 + h - 1); x.closePath(); x.fillStyle = col; x.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  const mat = new THREE.SpriteMaterial({map:tex, transparent:true, depthWrite:false, fog:false, toneMapped:false});
  const sp = new THREE.Sprite(mat); sp.scale.set(3.0, 0.94, 1); sp.center.set(0.5, 0);
  return sp;
}
function makeBubble(){
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const x = c.getContext('2d');
  roundRect(x, 16, 10, 224, 86, 40);
  x.fillStyle = 'rgba(12,20,40,0.9)'; x.fill();
  x.lineWidth = 5; x.strokeStyle = '#ffd166'; x.shadowColor = '#ffd166'; x.shadowBlur = 14; x.stroke(); x.shadowBlur = 0;
  x.font = '800 46px Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff6d8';
  x.fillText('👋 인사!', 128, 55);
  x.beginPath(); x.moveTo(112, 96); x.lineTo(128, 116); x.lineTo(144, 96); x.closePath(); x.fillStyle = '#ffd166'; x.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  const mat = new THREE.SpriteMaterial({map:tex, transparent:true, depthWrite:false, fog:false, toneMapped:false});
  const sp = new THREE.Sprite(mat); sp.scale.set(1.55, 0.78, 1); sp.center.set(0.5, 0); sp.visible = false;
  return sp;
}
function disposeSprites(peer){
  for(const k of ['label', 'bubble']){
    const sp = peer[k]; if(!sp) continue;
    try{ if(sp.material){ if(sp.material.map) sp.material.map.dispose(); sp.material.dispose(); } }catch(e){}
    peer[k] = null;
  }
}
function metaKey(p){
  return [p.vk, p.vehicle || '', p.gender, p.coat, p.pants, p.helmet, p.coatStyle, p.helmetStyle, p.cosmetic || ''].join('|');
}
function ensurePeerAvatar(peer){
  const scene = SR.debug && SR.debug.worldScene;
  if(!scene) return;
  if(peer.root){ scene.remove(peer.root); disposeSprites(peer); }
  try{
    const root = buildAvatar(peer);
    const anchor = LABEL_Y[peer.vk] || 2.2;
    const lbl = makeLabel(peer.nick, peer.vk === 'foot' ? '#5ce1e6' : '#ffd166');
    lbl.position.set(0, anchor, 0); root.add(lbl); peer.label = lbl;
    const bub = makeBubble(); bub.position.set(0, anchor + 1.05, 0); root.add(bub); peer.bubble = bub;
    root.position.set(peer.x, peer.vk === 'heli' ? peer.y : groundY(peer.x, peer.z), peer.z);
    root.rotation.y = peer.ry;
    root.visible = !!(SR.G && SR.G.started && SR.G.mode !== 'title' && !peer.indoor);
    scene.add(root); peer.root = root;
    peer.metaKey = metaKey(peer);
    peer.labelKey = peer.nick;
  }catch(e){ peer.root = null; }
}
function removePeer(id){
  const p = S.peers[id]; if(!p) return;
  const scene = SR.debug && SR.debug.worldScene;
  if(p.root && scene){ try{ scene.remove(p.root); }catch(e){} }
  disposeSprites(p);
  delete S.peers[id];
  if(G_sheetMp()) refreshListSheet();
  renderBadge();
}
function G_sheetMp(){ return SR.G && SR.G.sheetId === 'mp' && !$('sheetWrap').classList.contains('hidden'); }

/* ---------- 패킷 수신 ---------- */
function onPos(p){
  if(!p || typeof p !== 'object') return;
  const id = String(p.id || ''); if(!id || id === uid()) return;
  if(typeof p.x !== 'number' || typeof p.z !== 'number' || !isFinite(p.x) || !isFinite(p.z)) return;
  const now = performance.now();
  const vk = p.vehicle ? vehKindOf(p.vehicle) : 'foot';
  let peer = S.peers[id];
  if(!peer){
    peer = S.peers[id] = {
      id:id, nick:sanitizeNick(p.nick),
      x:p.x, z:p.z, y:(+p.y)||0, ry:(+p.ry)||0,
      tx:p.x, tz:p.z, ty:(+p.y)||0, tryy:(+p.ry)||0,
      seen:now, sampleT:now, moved:0, speed:0,
      zoneId:p.zone||'', zoneName:String(p.zoneName||''), indoor:!!p.indoor,
      vk:vk, vehicle:p.vehicle||null, gender:p.gender||'male',
      coat:p.coat||'', pants:p.pants||'', helmet:p.helmet||'',
      coatStyle:p.coatStyle||'jacket', helmetStyle:p.helmetStyle||'open', cosmetic:p.cosmetic||null,
      root:null, label:null, bubble:null, greetT:0, metaKey:'', labelKey:''
    };
    ensurePeerAvatar(peer);
    if(!S.started){ S.started = true; }
  } else {
    peer.moved += dist2(p.x, p.z, peer.tx, peer.tz);
    peer.seen = now;
    peer.tx = p.x; peer.tz = p.z; peer.ty = (+p.y)||0; peer.tryy = (+p.ry)||0;
    peer.zoneId = p.zone||''; peer.zoneName = String(p.zoneName||''); peer.indoor = !!p.indoor;
    peer.vk = vk; peer.vehicle = p.vehicle||null; peer.gender = p.gender||'male';
    peer.coat = p.coat||''; peer.pants = p.pants||''; peer.helmet = p.helmet||'';
    peer.coatStyle = p.coatStyle||'jacket'; peer.helmetStyle = p.helmetStyle||'open'; peer.cosmetic = p.cosmetic||null;
    const nn = sanitizeNick(p.nick);
    const mk = metaKey(peer);
    if(nn !== peer.nick || mk !== peer.metaKey){ peer.nick = nn; ensurePeerAvatar(peer); }
  }
  renderBadge();
}
function onGreet(p){
  if(!p || typeof p !== 'object') return;
  if(String(p.id||'') === uid()) return;
  const peer = S.peers[String(p.id||'')];
  const nm = peer ? peer.nick : sanitizeNick(p.nick);
  if(peer) peer.greetT = 2.6;
  toast('👋 <b>' + esc(nm) + '</b> 님이 인사했어요!', 'gold', 2200);
  sfx('ok');
  if(G_sheetMp()) refreshListSheet();
}
function onBye(p){
  if(!p || typeof p !== 'object') return;
  removePeer(String(p.id || ''));
}

/* ---------- 인사 / 다가가기 / 목록 ---------- */
function greet(id){
  const p = S.peers[id]; if(!p) return false;
  const now = performance.now();
  if(now - S.lastGreet < 1200){ toast('⏳ 잠깐만요! 곧 다시 인사할 수 있어요', null, 1400); return false; }
  S.lastGreet = now;
  const st = localState();
  if(broadcast('greet', {id:uid(), nick:nick(), x:st.x, z:st.z, ts:Date.now()})){
    toast('👋 <b>' + esc(p.nick) + '</b> 님에게 인사를 보냈어요!', 'gold', 1800);
    sfx('ok');
    return true;
  }
  toast('🟠 아직 실시간 연결 중이에요… 잠시 후 다시 시도해 주세요', null, 1700);
  return false;
}
function approach(id){
  const p = S.peers[id]; if(!p) return false;
  const G = SR.G; if(!G) return false;
  if(G.mode === 'interior'){ toast('🚪 건물 밖으로 나온 뒤에 다가갈 수 있어요', null, 1900); return false; }
  const cx = G.mode === 'foot' ? G.char.x : G.pos.x, cz = G.mode === 'foot' ? G.char.z : G.pos.z;
  const d = dist2(p.tx, p.tz, cx, cz);
  if(d <= 12){ toast('📍 이미 <b>' + esc(p.nick) + '</b> 님 바로 근처에 있어요!', 'gold', 1800); return false; }
  const ang = Math.atan2(cx - p.tx, cz - p.tz);
  const o = {x:p.tx + Math.sin(ang)*2.2, z:p.tz + Math.cos(ang)*2.2};
  try{ SR.W.resolve(o, 0.85); }catch(e){}
  G.speed = 0; G.alt = 0; G.vSpeed = 0;
  if(G.mode === 'foot'){ G.char.x = o.x; G.char.z = o.z; G.char.yaw = ang + Math.PI; }
  else { G.pos.x = o.x; G.pos.z = o.z; G.pos.yaw = ang + Math.PI; }
  if(SR.debug && SR.debug.chase) SR.debug.chase.init = false;
  if(SR.debug && SR.debug.saveProfile) SR.debug.saveProfile();
  S.followId = id; S.followUntil = performance.now() + 8000;
  sfx('warp');
  toast('⚡ <b>' + esc(p.nick) + '</b> 님 옆으로 다가갔어요! (약 ' + Math.round(Math.hypot(o.x - p.tx, o.z - p.tz)) + 'm)', 'gold', 2200);
  if(SR.debug && SR.debug.closeSheet) SR.debug.closeSheet();
  return true;
}
const STATUS_LABEL = {demo:'🟡 체험 모드', connecting:'🟠 실시간 연결 중…', live:'🟢 실시간 연결됨', reconnecting:'🟠 재연결 중…', error:'🔴 연결 오류'};
function listHtml(){
  const st = localState();
  const list = Object.values(S.peers);
  const mePlace = st.indoor ? st.zoneName : ((SR.DATA.zoneById[st.zoneId] || {}).name + ' 거리');
  let h = '<div class="look-hero mp-hero"><div class="lh-nm">🌐 실시간 동시접속 라이더</div><div class="lh-sub">같은 서울(명동·성수·홍대·강남)을 달리는 라이더와 실제로 만나요!<br>내 위치 <b>' + esc(mePlace) + '</b> · <span class="mp-status ' + S.status + '">' + (STATUS_LABEL[S.status] || S.status) + '</span> · 같은 서버 <b>seoul-rider-global</b></div></div>';
  if(!list.length){
    h += '<div class="empty-line">지금은 다른 라이더가 없어요. 친구에게 링크를 보내 함께 달려 보세요!<br>두 기기에서 동시에 접속하면 서로의 3D 캐릭터와 닉네임이 보여요.</div>';
  } else {
    const cx = st.x, cz = st.z;
    list.sort((a, b)=>dist2(a.tx, a.tz, cx, cz) - dist2(b.tx, b.tz, cx, cz));
    h += '<div class="sec-title">접속 중인 라이더 · ' + list.length + '명</div>';
    for(const p of list){
      const d = Math.round(dist2(p.tx, p.tz, cx, cz));
      const v = p.vehicle ? SR.DATA.vehicles.find(vv=>vv.id === p.vehicle) : null;
      const icon = p.indoor ? '🏠' : (v ? v.icon : '🚶');
      h += '<div class="order-row mp-row"><span class="ic-big">' + icon + '</span><span class="ib"><span class="nm">' + esc(p.nick) + (v && v.gemOnly ? ' <span class="cash-badge">💎</span>' : '') + '</span><span class="sub">📍 ' + esc(p.zoneName || '서울') + ' · ' + (p.indoor ? '실내' : d + 'm 거리') + '</span></span>'
        + '<button class="btn cyan sm" data-mp-approach="' + esc(p.id) + '">📍 다가가기</button>'
        + '<button class="btn gold sm" data-mp-greet="' + esc(p.id) + '">👋 인사</button></div>';
    }
  }
  h += '<div class="note">💡 <b>다가가기</b>는 그 라이더 옆으로 빠르게 이동해요. <b>👋 인사</b>를 누르면 상대 화면에 인사 알림이 떠요.<br>같은 구역이나 근처에 라이더가 있으면 화면 오른쪽 위에 <b>🟢 동시접속 N명</b> 배지가 표시돼요.</div>';
  return h;
}
function refreshListSheet(){
  const box = $('mpList'); if(!box) return;
  box.innerHTML = listHtml();
}
function openList(){
  const G = SR.G; if(!G || !G.started) return;
  if(SR.debug && SR.debug.openSheet){
    SR.debug.openSheet('🌐 동시접속 라이더', '<div id="mpList">' + listHtml() + '</div>', 'mp');
  }
}

/* ---------- 상단 배지 ---------- */
let _badgeKey = '';
function renderBadge(){
  const b = $('mpBadge'); if(!b) return;
  const G = SR.G; if(!G) return;
  const list = Object.values(S.peers);
  const show = S.live && G.started && G.mode !== 'title' && list.length > 0;
  b.classList.toggle('hidden', !show);
  if(!show){ _badgeKey = ''; return; }
  const st = localState();
  let near = 0, sameZone = 0;
  for(const p of list){
    if(!p.indoor && dist2(p.tx, p.tz, st.x, st.z) <= NEAR_M) near++;
    if(p.zoneName && p.zoneName === st.zoneName) sameZone++;
  }
  const key = (1 + list.length) + '|' + near + '|' + sameZone;
  if(key !== _badgeKey){
    _badgeKey = key;
    const cnt = $('mpCount'); if(cnt) cnt.textContent = 1 + list.length;
    b.classList.toggle('near', near > 0 || sameZone > 0);
    b.title = '같은 구역 ' + sameZone + '명 · ' + NEAR_M + 'm 이내 ' + near + '명';
    b.setAttribute('aria-label', '동시접속 ' + (1 + list.length) + '명 · 탭해서 라이더 목록 보기');
  }
}

/* ---------- 프레임 업데이트 (main.js frame() 에서 호출) ---------- */
function update(dt, t){
  const G = SR.G; if(!G) return;
  const now = performance.now();
  // 송신 (6.7Hz)
  if(S.live && S.wsReady && G.started && !G.fading){
    S.acc += dt;
    if(S.acc >= SEND_MS/1000){ S.acc = 0; sendPos(); }
  }
  const localActive = G.started && G.mode !== 'title';
  for(const id in S.peers){
    const p = S.peers[id];
    if(now - p.seen > TTL_MS){ removePeer(id); continue; }   // 10초 무응답 → 자동 제거
    if(!p.root) continue;
    // 보간(lerp)
    const k = 1 - Math.exp(-9*dt);
    p.x += (p.tx - p.x)*k; p.z += (p.tz - p.z)*k; p.y += (p.ty - p.y)*k;
    p.ry += angDiff(p.ry, p.tryy) * (1 - Math.exp(-10*dt));
    const gy = p.vk === 'heli' ? p.y : groundY(p.x, p.z);
    p.root.position.set(p.x, gy, p.z);
    p.root.rotation.y = p.ry;
    p.root.visible = localActive && !p.indoor;
    // 이동 속도 샘플 (걷기 애니메이션 · 바퀴 회전용)
    const dp = (now - p.sampleT)/1000;
    if(dp > 0.12){ p.speed = p.moved / dp; p.moved = 0; p.sampleT = now; }
    const refs = p.root.userData.refs;
    if(p.vk === 'foot'){
      if(SR.Actors.animateChar) SR.Actors.animateChar(p.root, dt, p.speed > 0.4 ? Math.min(p.speed, 7) : 0, t);
    } else {
      if(refs){
        if(refs.wheels) for(const w of refs.wheels) w.rotation.x += (p.speed / 0.33) * dt;
        if(refs.mainRotor) refs.mainRotor.rotation.y += dt * (20 + Math.min(20, p.speed*0.3));
        if(refs.tailRotor) refs.tailRotor.rotation.x += dt * 34;
        if(refs.rotorDisc) refs.rotorDisc.material.opacity = 0.08 + 0.06 * (0.5 + 0.5*Math.sin(t*18));
      }
    }
    // 닉네임 라벨 살짝 둥둥 + 인사 말풍선
    const anchor = LABEL_Y[p.vk] || 2.2;
    if(p.label){ p.label.position.y = anchor + Math.sin(t*2.2 + p.x*0.3)*0.035; }
    if(p.bubble){
      if(p.greetT > 0){
        p.greetT -= dt;
        p.bubble.visible = true;
        p.bubble.position.y = anchor + 0.92 + Math.sin(t*9)*0.06 + Math.max(0, 0.4 - (2.6 - p.greetT)) * 0.3;
        p.bubble.material.opacity = clamp(p.greetT / 0.4, 0, 1);
      } else if(p.bubble.visible){ p.bubble.visible = false; }
    }
  }
  renderBadge();
  if(G_sheetMp()){
    S.listT += dt;
    if(S.listT >= 0.5){ S.listT = 0; refreshListSheet(); }
  }
}

/* ---------- 시작 ---------- */
function bindUI(){
  const badge = $('mpBadge');
  if(badge) badge.addEventListener('click', ()=>{ sfx('tap'); openList(); });
  const sb = $('sheetBody');
  if(sb) sb.addEventListener('click', (e)=>{
    const ap = e.target.closest('[data-mp-approach]'); if(ap){ approach(ap.dataset.mpApproach); return; }
    const gr = e.target.closest('[data-mp-greet]'); if(gr){ greet(gr.dataset.mpGreet); return; }
  });
  window.addEventListener('pagehide', ()=>{ try{ broadcast('bye', {id:uid()}); }catch(e){} });
  window.addEventListener('beforeunload', ()=>{ try{ broadcast('bye', {id:uid()}); }catch(e){} });
}
function init(){
  if(S._inited) return;
  S._inited = true;
  bindUI();
  renderBadge();
  if(LIVE) connect(); else setStatus('demo');
}

SR.MP = {
  init: init, update: update, connect: connect, disconnect: disconnect,
  state: S, uid: uid, nick: nick, localState: localState, buildPayload: buildPayload, sendPos: sendPos,
  broadcast: broadcast, greet: greet, approach: approach, openList: openList, renderBadge: renderBadge,
  onPos: onPos, removePeer: removePeer, peers: ()=>Object.values(S.peers),
  getStatus: ()=>S.status, TTL_MS: TTL_MS, SEND_MS: SEND_MS, channel: CHANNEL
};

if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();

})();
