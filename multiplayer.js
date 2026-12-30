/* ===== multiplayer.js — 서울 배달 라이더 3D · 🌐 실시간 멀티플레이 (동시접속 · 같은 위치·같은 실내 만남) =====
 *  - chat-config.js 의 Supabase 프로젝트를 그대로 사용 (별도 테이블/SQL 불필요)
 *  - chat.js 와 "같은 Realtime 채널(realtime:<channel>)" · "같은 id(uid)·닉네임" 공유
 *  - 6~7Hz Broadcast 로 { id, nick, x, z, ry, y, zone, zoneName, vehicle, indoor, roomKey, outfitId, sit, sp, gender, coat, pants, helmet, cosmetic, ts } 전송
 *  - 받은 위치에 다른 라이더(3D 리깅 GLB 아바타 SR.Avatar3D + 탈것) + 머리 위 네온 닉네임 라벨을 보간(lerp) 표시
 *  - v81 — 🌐 멀티플레이 대개편
 *      ① 상대 라이더 3D 리깅 GLB 아바타(SR.Avatar3D) — 도보(foot)·탈것(scooter/bike/super/heli) 전부 구버전 네모 캐릭터 대신 리깅 모델
 *      ② 착용 3D 의상(outfitId) — female_outfit_black / female_outfit_red_dress / male_outfit_navy_suit 지연 로드 후 자동 스왑 · 실패/미지원 시 기본 성별 모델 폴백
 *      ③ 4모션 실시간 동기화 — Idle / Walking / Running / Sitting (payload sp + 위치 델타 실측 · 매 프레임 AnimationMixer)
 *      ④ 실내 같은 층/매장 동시 걷기 — roomKey(야외 '' · dept:1 · restaurant · realty · home:<id>) 일치 시 그 실내 scene 에 상대를 표시
 *      ⑤ presence_state / presence_diff + pos 이중 동기화 — 5초 주기 self-heal track · 접속자 목록·배지 안정 유지
 *      ⑥ 상대 퇴장·아웃핏 변경·씬 이동 시 안전 dispose (스켈레톤 boneTexture · 피어 전용 지오메트리/머티리얼/캔버스 텍스처 반환)
 *  - 구버전(안드로이드 1.0.0(2) · outfitId/roomKey/sp 없음) 패킷도 3D 리깅 모델 + 4모션으로 하위호환 표시
 *  - 10초 이상 패킷이 없는 유저는 자동 제거(메모리 누수 방지) · presence 가 살아있으면 접속자로 유지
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

const SEND_MS = 150;         // ≈ 6.7Hz 브로드캐스트
const TTL_MS = 10000;        // 10초 이상 패킷 없는 유저 자동 제거
const STALE_POS_MS = 20000;  // presence 는 살아있는데 pos 만 20초 끊기면 스텁으로 강등(아바타 반환)
const TRACK_MS = 5000;       // presence self-heal 재-track 주기
const RANK_MS = 10000;       // v83 — 주간 랭킹 rank_sync 주기 브로드캐스트(배달 완료 시 즉시 송신 + 10초 하트비트)
const NEAR_M = 80;           // '근처' 기준 거리

/* v81 — 상대 3D 리깅 아바타 배치 (main.js AV3_CHAR / AV3_VEH 와 동일 실측값) */
const AV3_CHAR_H = 1.76;
const AV3_FOOT_DY = 0.025;   // 식당 의자 착석(Sitting) 엉덩이 정합 오프셋
const AV3_RUN_SPEED = 4.2;   // 도보 ≥ 4.2m/s → Running · 미만 Walking
const AV3_VEH = {
  scooter: { h:1.74, x:0,     y:0.34,  z:-0.30, tilt:0.04 },
  bike:    { h:1.72, x:0,     y:0.372, z:-0.127, tilt:0.06 },
  super:   { h:1.13, x:-0.36, y:0.21,  z:0.02,  tilt:0.05 },
  heli:    { h:1.45, x:0,     y:0.72,  z:0.15,  tilt:0.02 }
};

/* ---------- 상태 ---------- */
const S = {
  live: LIVE, status: LIVE ? 'connecting' : 'demo',
  ws: null, wsReady: false, wsRef: 0, joinRef: '', hbTimer: null,
  retry: 0, retryTimer: null,
  peers: {}, acc: 0, listT: 0, lastGreet: 0,
  followId: null, followUntil: 0,
  started: false,
  pres: {}, presNow: {}, lastTrack: 0,   // v81 — presence_state/diff 원본 + 정규화 캐시 + self-heal 시각
  lastRankSync: 0,                        // v83 — 마지막 rank_sync 송신 시각
  loc: null                               // v81 — 내 이동 속도 샘플(위치 델타)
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
function worldSceneOf(){ return (SR.debug && SR.debug.worldScene) || null; }

/* ---------- v81 — 내 공간 식별자 · 3D 의상 · 착석 · 이동 속도 ---------- */
function currentRoomKey(){
  const G = SR.G; if(!G || G.mode !== 'interior') return '';
  const a = SR.I && SR.I.active;
  return (a && a.key) ? String(a.key) : '';
}
function localOutfitId(g){
  try{
    const A3 = SR.Avatar3D, AVA = SR.Avatar;
    if(!A3 || !AVA || !AVA.equippedId) return '';
    const id = AVA.equippedId(g);
    if(!id || !(A3.outfitFile && A3.outfitFile(id))) return '';
    const eg = (A3.OUTFIT_GENDER && A3.OUTFIT_GENDER[id]) || 'f';
    return (eg === g) ? id : '';
  }catch(e){ return ''; }
}
function localSit(){
  const G = SR.G || {};
  return !!(G.mode === 'interior' && G.dining);
}
function localSpeed(st){
  const now = performance.now();
  const L = S.loc;
  let sp = 0;
  if(L && L.room === st.roomKey && now > L.t){
    const dt = (now - L.t) / 1000;
    const d = dist2(st.x, st.z, L.x, L.z);
    if(dt > 0.03 && d > 0){ sp = d / dt; if(sp > 9) sp = 0; }   // 순간이동·다가가기 워프 스파이크 제거
  }
  S.loc = { x: st.x, z: st.z, t: now, room: st.roomKey };
  return sp;
}

/* ---------- 내 현재 상태 → 패킷 ---------- */
function localState(){
  const G = SR.G, D = SR.DATA;
  let x = 0, z = 0, ry = 0, y = 0, indoor = false, vehicle = null, zoneId = '', zoneName = '', roomKey = '';
  if(!G) return {x:0, z:0, ry:0, y:0, indoor:true, vehicle:null, zoneId:'', zoneName:'', roomKey:''};
  if(G.mode === 'interior'){
    indoor = true;
    const a = SR.I && SR.I.active;
    roomKey = (a && a.key) ? String(a.key) : '';
    // v81 — 같은 실내(roomKey) 동시 걷기: 실내 씬 좌표를 그대로 송신 (야외 좌표 아님)
    x = Number(G.char && G.char.x) || 0; z = Number(G.char && G.char.z) || 0; ry = Number(G.char && G.char.yaw) || 0;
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
  return {x:x, z:z, ry:ry, y:y, indoor:indoor, vehicle:vehicle, zoneId:zoneId, zoneName:zoneName, roomKey:roomKey};
}
function buildPayload(){
  const G = SR.G; if(!G) return null;
  const st = localState();
  const g = (G.gender === 'female') ? 'f' : 'm';
  return {
    id: uid(), nick: nick(),
    x: Math.round(st.x*100)/100, z: Math.round(st.z*100)/100, ry: Math.round(st.ry*1000)/1000,
    y: Math.round(st.y*100)/100,
    zone: st.zoneId, zoneName: st.zoneName,
    vehicle: st.indoor ? null : st.vehicle, indoor: st.indoor,
    roomKey: st.roomKey,                        // v81 — 실내 룸 식별자 (야외 '')
    outfitId: localOutfitId(g),                 // v81 — 3D 의상 GLB 스왑
    sit: localSit(),                            // v81 — 착석(Sitting 클립)
    sp: Math.round(localSpeed(st) * 10) / 10,   // v81 — 이동 속도(m/s) → Idle/Walking/Running
    gender: G.gender || 'male',
    weekKey: (SR.WeekRank && SR.WeekRank.weekKey) ? SR.WeekRank.weekKey() : '',   // v83 — 주간 랭킹 (구버전 클라이언트는 이 필드를 무시 = 하위호환)
    count: (SR.WeekRank && SR.WeekRank.myCount) ? SR.WeekRank.myCount() : 0,
    updatedAt: (SR.WeekRank && SR.WeekRank.myUpdatedAt) ? SR.WeekRank.myUpdatedAt() : 0,   // 배달 건수가 마지막으로 바뀐 시각(선달성 정렬용)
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
/* v81 — presence track (5초 주기 self-heal · join 직후 1회)
   v83 — metas 에 주간 랭킹 {weekKey, count, updatedAt, gender} 도 실어 위치 패킷 전 접속자(스텁)도 주간 기록을 공유 */
function trackPresence(){
  if(!S.live || !S.wsReady || !S.ws || S.ws.readyState !== 1) return false;
  const meta = {id:uid(), nick:nick(), ts:Date.now()};
  if(SR.WeekRank && SR.WeekRank.weekKey){
    meta.weekKey = SR.WeekRank.weekKey(); meta.count = SR.WeekRank.myCount(); meta.updatedAt = SR.WeekRank.myUpdatedAt();
    meta.gender = (SR.G && SR.G.gender === 'female') ? 'f' : 'm';
  }
  wsSend({topic:TOPIC, event:'presence', payload:{type:'presence', event:'track', payload:meta}, ref:String(++S.wsRef)});
  S.lastTrack = performance.now();
  return true;
}
/* v83 — 주간 랭킹 rank_sync 송신 (배달 완료 즉시 · join 직후 · 10초 주기) */
function sendRankSync(){
  if(!S.live || !S.wsReady || !S.ws || S.ws.readyState !== 1) return false;
  if(!SR.WeekRank || !SR.WeekRank.myEntry) return false;
  let e = null; try{ e = SR.WeekRank.myEntry(); }catch(err){ e = null; }
  if(!e) return false;
  S.lastRankSync = performance.now();
  return broadcast('rank_sync', e);
}
/* v83 — 상대 rank_sync 수신 → SR.WeekRank.onPeer (서버 테이블 없이 로컬+실시간 병합) */
function onRankSync(q){
  if(!q || typeof q !== 'object') return;
  const id = String(q.id || ''); if(!id || id === uid()) return;
  if(typeof q.weekKey !== 'string' || typeof q.count !== 'number' || !isFinite(q.count)) return;
  const WR = SR.WeekRank; if(!WR || !WR.onPeer) return;
  const g = (q.gender === 'female' || q.gender === 'f') ? 'f' : 'm';
  WR.onPeer({id:id, nick:sanitizeNick(q.nick), gender:g, weekKey:q.weekKey, count:Math.max(0, Math.floor(q.count)), updatedAt:Number(q.updatedAt) || 0});
}
function connect(){
  if(!LIVE){ setStatus('demo'); return; }
  clearTimeout(S.retryTimer);
  if(S.ws){ try{ S.ws.onclose = null; S.ws.close(); }catch(e){} S.ws = null; }
  S.wsReady = false; setStatus(S.retry > 0 ? 'reconnecting' : 'connecting');
  S.pres = {}; S.presNow = {}; S.lastTrack = 0;   // 새 세션의 presence_state 로 재정렬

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
      if(m.payload.status === 'ok'){ S.wsReady = true; S.retry = 0; setStatus('live'); sendPos(); trackPresence(); sendRankSync(); }   // join 완료 후 presence track + 주간 랭킹 동기화
      else setStatus('error');
      return;
    }
    if(m.topic === TOPIC && m.event === 'broadcast' && m.payload){
      const p = m.payload;
      if(p.event === 'pos' && p.payload) onPos(p.payload);
      else if(p.event === 'greet' && p.payload) onGreet(p.payload);
      else if(p.event === 'bye' && p.payload) onBye(p.payload);
      else if(p.event === 'rank_sync' && p.payload) onRankSync(p.payload);   // v83 — 주간 랭킹 동기화
      return;
    }
    // v81 — presence_state / presence_diff (접속자 목록·배지 이중 동기화)
    if(m.topic === TOPIC && (m.event === 'presence_state' || m.event === 'presence_diff') && m.payload){
      try{ presApply(m.event, m.payload); }catch(e){}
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

/* ---------- v81 — presence 정규화 (같은 key 의 metas 중 ts 최신 1개) ---------- */
function presNorm(){
  const out = {};
  for(const k in S.pres){
    const arr = S.pres[k]; if(!arr || !arr.length) continue;
    let best = arr[0], bt = Number(arr[0] && arr[0].ts) || 0;
    for(let i = 1; i < arr.length; i++){
      const ts = Number(arr[i] && arr[i].ts) || 0;
      if(ts >= bt){ best = arr[i]; bt = ts; }
    }
    out[k] = best || {};
  }
  return out;
}
function presApply(evt, payload){
  const raw = S.pres;
  if(evt === 'presence_state'){
    for(const k in raw) delete raw[k];
    if(payload && typeof payload === 'object'){
      for(const k in payload){
        const ms = payload[k] && payload[k].metas;
        if(Array.isArray(ms) && ms.length) raw[k] = ms.slice();
      }
    }
  } else if(evt === 'presence_diff' && payload){
    const apply = (group, add)=>{
      if(!group || typeof group !== 'object') return;
      for(const k in group){
        const ms = (group[k] && group[k].metas) || [];
        const arr = raw[k] || (raw[k] = []);
        for(const meta of ms){
          const i = meta && meta.phx_ref ? arr.findIndex(x=>x && x.phx_ref === meta.phx_ref) : -1;
          if(add){ if(i >= 0) arr[i] = meta; else arr.push(meta); }
          else {
            if(i >= 0) arr.splice(i, 1);
            else { const j = arr.indexOf(meta); if(j >= 0) arr.splice(j, 1); }
          }
        }
        if(!arr.length) delete raw[k];
      }
    };
    apply(payload.joins, true);
    apply(payload.leaves, false);
  } else return;
  reconcilePresence();
}
function reconcilePresence(){
  const now = performance.now();
  const P = presNorm(); S.presNow = P;
  const me = uid();
  for(const id in P){
    if(id === me) continue;
    const meta = P[id] || {};
    // v83 — presence 메타의 주간 랭킹 기록도 병합 (위치 패킷 전 스텁 접속자 포함)
    if(meta.weekKey && typeof meta.count === 'number' && SR.WeekRank && SR.WeekRank.onPeer){
      try{ SR.WeekRank.onPeer({id:id, nick:sanitizeNick(meta.nick), gender:(meta.gender === 'f' || meta.gender === 'female') ? 'f' : 'm',
        weekKey:String(meta.weekKey), count:Math.max(0, Math.floor(meta.count)), updatedAt:Number(meta.updatedAt) || 0}); }catch(e){}
    }
    let p = S.peers[id];
    if(!p){ p = S.peers[id] = stubPeer(id, meta.nick); p.pres = true; }
    else { p.pres = true; if(!p.hasPos && meta.nick) p.nick = sanitizeNick(meta.nick); }
  }
  for(const id in S.peers){
    const p = S.peers[id];
    if(P[id]) continue;
    if(p.pres){
      p.pres = false;
      if(!p.hasPos){ removePeer(id); continue; }   // 위치 패킷 없이 presence 만 있던 스텁은 즉시 정리
    }
    if(!p.pres && now - p.seen > TTL_MS) removePeer(id);
  }
  renderBadge();
  if(G_sheetMp()) refreshListSheet();
}

/* ---------- 3D 아바타 · 닉네임 네온 라벨 ---------- */
const LABEL_Y = {foot:2.05, scooter:2.35, bike:2.2, super:2.05, heli:3.25};
/* v82 — 상대 닉네임 라벨 컴팩트화: 1024×256(4:1 POT · 밉맵) 고해상도 캔버스 + 1.36×0.34m 스프라이트
   (구 v81: 512×160 · 3.0×0.94m — 화면 상단 잘림·배경 가림·픽셀 거침 해소) */
const LABEL_W = 1.36, LABEL_H = 0.34, LABEL_CW = 1024, LABEL_CH = 256;
function vehKindOf(vehicleId){
  const D = SR.DATA; const v = D && vehicleId ? D.vehicles.find(vv=>vv.id === vehicleId) : null;
  return v ? v.kind : 'scooter';
}
/* v81 — 상대 아바타는 SR.Avatar3D 리깅 GLB (도보·탈것 공통). 구버전 박스 캐릭터는 더 이상 만들지 않는다 */
function metaKey(p){ return [p.vk, p.vehicle || '', p.g, p.outfitId || ''].join('|'); }
function baseKey(p){ return [p.vk, p.vehicle || ''].join('|'); }

function roundRect(x, rx, ry, rw, rh, r){
  x.beginPath();
  x.moveTo(rx + r, ry); x.lineTo(rx + rw - r, ry); x.quadraticCurveTo(rx + rw, ry, rx + rw, ry + r);
  x.lineTo(rx + rw, ry + rh - r); x.quadraticCurveTo(rx + rw, ry + rh, rx + rw - r, ry + rh);
  x.lineTo(rx + r, ry + rh); x.quadraticCurveTo(rx, ry + rh, rx, ry + rh - r);
  x.lineTo(rx, ry + r); x.quadraticCurveTo(rx, ry, rx + r, ry); x.closePath();
}
function makeLabel(text, accent){
  const c = document.createElement('canvas'); c.width = LABEL_CW; c.height = LABEL_CH;   // v82 — 1024×256 고해상도(구 512×160)
  const x = c.getContext('2d');
  const name = String(text || '라이더').slice(0, 12);
  const col = accent || '#5ce1e6';
  const FONT = '800 %dpx Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  let font = name.length > 8 ? 86 : 100;
  x.font = FONT.replace('%d', font);
  const maxTw = 960, padX = 128;
  const mw0 = x.measureText(name).width;
  if(mw0 > maxTw - padX){ font = Math.max(54, Math.floor(font * (maxTw - padX) / mw0)); x.font = FONT.replace('%d', font); }
  x.textAlign = 'center'; x.textBaseline = 'middle';
  const tw = Math.min(maxTw, Math.max(240, x.measureText(name).width + padX));
  const x0 = 512 - tw/2, y0 = 16, w = tw, h = 168;
  roundRect(x, x0, y0, w, h, 56);
  x.fillStyle = 'rgba(6,10,26,0.86)'; x.fill();
  x.lineWidth = 10; x.strokeStyle = col; x.shadowColor = col; x.shadowBlur = 26; x.stroke();
  x.shadowBlur = 0;
  // 꼬리(아래 중앙)
  x.beginPath(); x.moveTo(486, y0 + h - 2); x.lineTo(512, y0 + h + 44); x.lineTo(538, y0 + h - 2); x.closePath(); x.fillStyle = col; x.fill();
  x.fillStyle = '#ffffff'; x.shadowColor = 'rgba(0,0,0,.8)'; x.shadowBlur = 8; x.shadowOffsetY = 3;
  x.fillText(name, 512, y0 + h/2 + 4);
  x.shadowBlur = 0; x.shadowOffsetY = 0;
  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true;   // POT 1024×256 · 밉맵으로 원거리 선명
  tex.anisotropy = 4;
  const mat = new THREE.SpriteMaterial({map:tex, transparent:true, depthWrite:false, fog:false, toneMapped:false});
  const sp = new THREE.Sprite(mat); sp.scale.set(LABEL_W, LABEL_H, 1); sp.center.set(0.5, 0);
  sp.userData.v82Label = {w:LABEL_W, h:LABEL_H, cw:LABEL_CW, ch:LABEL_CH, font:font};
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
function disposeSprite(sp){
  if(!sp) return;
  try{ if(sp.parent) sp.parent.remove(sp); }catch(e){}
  try{ if(sp.material){ if(sp.material.map) sp.material.map.dispose(); sp.material.dispose(); } }catch(e){}
}
function disposeSprites(peer){
  for(const k of ['label', 'bubble']){
    if(peer[k]){ disposeSprite(peer[k]); peer[k] = null; }
  }
}

/* v81 — 공용 리소스 스냅샷(월드·플레이어 탈것·본인 아바타가 쓰는 지오메트리/머티리얼/텍스처)은 절대 dispose 하지 않는다 */
let _sharedRes = null;
function sharedResourceSet(){
  if(_sharedRes) return _sharedRes;
  const S0 = {geo:new Set(), mat:new Set(), tex:new Set()};
  const roots = [];
  try{
    if(SR.debug && SR.debug.worldScene) roots.push(SR.debug.worldScene);
    if(SR.debug && SR.debug.VROOT){ for(const k in SR.debug.VROOT) if(SR.debug.VROOT[k]) roots.push(SR.debug.VROOT[k]); }
  }catch(e){}
  for(const r of roots){
    try{
      r.traverse(o=>{
        if(!(o.isMesh || o.isSprite)) return;
        if(o.geometry) S0.geo.add(o.geometry);
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        for(const m of ms){
          if(!m) continue;
          S0.mat.add(m);
          for(const k of ['map','normalMap','roughnessMap','metalnessMap','emissiveMap','alphaMap','envMap']) if(m[k]) S0.tex.add(m[k]);
        }
      });
    }catch(e){}
  }
  _sharedRes = S0; return S0;
}
/* v81 — 상대 아바타 안전 dispose: AV3 인스턴스(스켈레톤 boneTexture 반환·instances 제거) + 라벨/말풍선 + 피어 전용 차량 리소스 */
function disposePeerAvatar(peer){
  const root = peer.root; if(!root) { disposeSprites(peer); peer.inst = null; return; }
  const inst = peer.inst;
  if(inst && SR.Avatar3D && SR.Avatar3D.dispose){ try{ SR.Avatar3D.dispose(inst); }catch(e){} }
  disposeSprites(peer);
  try{
    const S0 = sharedResourceSet();
    const skip = inst ? inst.group : null;   // GLB 클론의 지오메트리·머티리얼은 모델 원본과 공유 → 건드리지 않음
    const stack = [root];
    while(stack.length){
      const o = stack.pop();
      if(o === skip) continue;
      if(o.isMesh){
        const g = o.geometry;
        if(g && !S0.geo.has(g)){ S0.geo.add(g); try{ g.dispose(); }catch(e){} }
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        for(const m of ms){
          if(!m || S0.mat.has(m)) continue;
          S0.mat.add(m);
          for(const k of ['map','normalMap','roughnessMap','metalnessMap','emissiveMap','alphaMap']){
            const tx = m[k];
            if(tx && !S0.tex.has(tx)){ S0.tex.add(tx); try{ tx.dispose(); }catch(e){} }
          }
          try{ m.dispose(); }catch(e){}
        }
      }
      for(let i = 0; i < o.children.length; i++) stack.push(o.children[i]);
    }
  }catch(e){}
  try{ if(root.parent) root.parent.remove(root); }catch(e){}
  peer.root = null; peer.inst = null; peer.baseKey = ''; peer.metaKey = '';
}

/* v81 — 상대 3D 리깅 GLB 아바타 생성 (도보 root=Group · 탈것 root=A.build*) */
function ensurePeerAvatar(peer){
  const wScene = worldSceneOf();
  const A = SR.Actors, A3 = SR.Avatar3D, D = SR.DATA;
  if(!wScene || !A3 || !THREE) return;
  if(peer.root) disposePeerAvatar(peer);
  sharedResourceSet();
  try{
    const kind = peer.vk;
    const g = (peer.g === 'f') ? 'f' : 'm';
    const outfitId = peer.outfitId || '';
    let root, inst;
    if(kind === 'foot'){
      root = new THREE.Group(); root.name = 'mpPeerFoot';
      inst = A3.make(root, { g:g, h:AV3_CHAR_H, x:0, y:0, z:0, outfitId:outfitId });
    } else {
      if(kind === 'bike') root = A.buildBike();
      else if(kind === 'super') root = A.buildSupercar();
      else if(kind === 'heli') root = A.buildHeli();
      else root = A.buildScooter();
      if(kind === 'scooter') A.applyScooterLook(root, 1, 1);
      const vehId = peer.vehicle;
      const veh = vehId ? D.vehicles.find(v=>v.id === vehId) : null;
      if(kind !== 'scooter' && veh && A.applyVehicleVariant) A.applyVehicleVariant(root, veh);
      const refs = root.userData.refs || {};
      const rg = refs.riderGroup || (refs.rider && refs.rider.g) || null;
      if(rg) rg.visible = false;                 // 구버전 네모 라이더 숨김
      if(refs.avatarSprite) refs.avatarSprite.visible = false;
      const an = AV3_VEH[kind] || AV3_VEH.scooter;
      inst = A3.make(root, { g:g, h:an.h, x:an.x, y:an.y, z:an.z, outfitId:outfitId });
      A3.pose(inst, { rotX: an.tilt || 0 });
      if((kind === 'scooter' || kind === 'bike') && refs.gripL && refs.gripR && A3.setRideIK){
        const isBike = (kind === 'bike');
        A3.setRideIK(inst, { root:root, gripL:refs.gripL, gripR:refs.gripR, lean:(isBike ? 0.72 : 0.40), wristPadF:(isBike ? 0.040 : 0.038), wristPadM:0.040, legSpread:(isBike ? 0.28 : 0) });
      }
    }
    const anchor = LABEL_Y[kind] || 2.2;
    const lbl = makeLabel(peer.nick, kind === 'foot' ? '#5ce1e6' : '#ffd166');
    lbl.position.set(0, anchor, 0); root.add(lbl); peer.label = lbl; peer.labelKey = peer.nick;
    const bub = makeBubble(); bub.position.set(0, anchor + 0.50, 0); root.add(bub); peer.bubble = bub;   // v82 — 컴팩트 라벨(0.34m) 위로 말풍선 간격 조정
    root.visible = false;
    root.position.set(peer.x, peer.vk === 'heli' ? peer.y : groundY(peer.x, peer.z), peer.z);
    root.rotation.y = peer.ry;
    wScene.add(root);
    peer.root = root; peer.inst = inst;
    peer.metaKey = metaKey(peer); peer.baseKey = baseKey(peer);
  }catch(e){ peer.root = null; peer.inst = null; }
}

function stubPeer(id, nickRaw){
  const now = performance.now();
  return {
    id:id, nick:sanitizeNick(nickRaw),
    x:0, z:0, y:0, ry:0, tx:0, tz:0, ty:0, tryy:0,
    seen:now, sampleT:now, moved:0, meas:0, spd:0, sp:null, hasSp:false, hasPos:false, pres:false,
    zoneId:'', zoneName:'', indoor:false, vk:'foot', vehicle:null,
    gender:'male', g:'m', outfitId:'', roomKey:'', sit:false,
    coat:'', pants:'', helmet:'', coatStyle:'jacket', helmetStyle:'open', cosmetic:null,
    root:null, inst:null, label:null, bubble:null, greetT:0, metaKey:'', baseKey:'', labelKey:''
  };
}
function removePeer(id){
  const p = S.peers[id]; if(!p) return;
  disposePeerAvatar(p);
  delete S.peers[id];
  if(S.pres[id]) delete S.pres[id];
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
  const g = (p.gender === 'female' || p.gender === 'f') ? 'f' : 'm';
  const A3 = SR.Avatar3D;
  const oid = (typeof p.outfitId === 'string' && A3 && A3.OUTFIT_FILES && A3.OUTFIT_FILES[p.outfitId]) ? p.outfitId : '';
  // v81 — 구버전(안드로이드 1.0.0(2))은 roomKey 필드 자체가 없다 → indoor:true 는 알 수 없는 실내('#legacy' · 숨김) 로 처리
  const legacy = !Object.prototype.hasOwnProperty.call(p, 'roomKey');
  const roomKey = legacy ? (p.indoor ? '#legacy' : '') : String(p.roomKey || '').slice(0, 48);
  const sp = (typeof p.sp === 'number' && isFinite(p.sp)) ? Math.max(0, Math.min(12, p.sp)) : null;

  let peer = S.peers[id];
  const wasPos = !!(peer && peer.hasPos);
  if(!peer){ peer = S.peers[id] = stubPeer(id, p.nick); }
  else if(wasPos){ peer.moved += dist2(p.x, p.z, peer.tx, peer.tz); }
  if(!wasPos){   // 첫 위치 패킷(스텁 승격 포함) — (0,0) 에서 슬라이드하지 않고 목표 지점에 바로 배치
    peer.x = p.x; peer.z = p.z; peer.y = (+p.y) || 0; peer.ry = (+p.ry) || 0;
    peer.sampleT = now; peer.moved = 0; peer.meas = 0; peer.spd = 0;
  }
  peer.nick = sanitizeNick(p.nick);
  peer.seen = now; peer.hasPos = true;
  peer.tx = p.x; peer.tz = p.z; peer.ty = (+p.y) || 0; peer.tryy = (+p.ry) || 0;
  peer.zoneId = p.zone || ''; peer.zoneName = String(p.zoneName || ''); peer.indoor = !!p.indoor;
  peer.vk = vk; peer.vehicle = p.vehicle || null;
  peer.gender = (g === 'f') ? 'female' : 'male'; peer.g = g;
  peer.outfitId = oid; peer.roomKey = roomKey; peer.sit = !!p.sit;
  peer.sp = sp; peer.hasSp = (sp != null);
  peer.coat = p.coat || ''; peer.pants = p.pants || ''; peer.helmet = p.helmet || '';
  peer.coatStyle = p.coatStyle || 'jacket'; peer.helmetStyle = p.helmetStyle || 'open'; peer.cosmetic = p.cosmetic || null;
  // v83 — pos 패킷에 실린 주간 랭킹 기록도 병합 (구버전 패킷: 필드 없음 → 무시 = 하위호환)
  if(typeof p.weekKey === 'string' && p.weekKey && typeof p.count === 'number' && isFinite(p.count) && SR.WeekRank && SR.WeekRank.onPeer){
    try{ SR.WeekRank.onPeer({id:id, nick:peer.nick, gender:(g === 'f' ? 'f' : 'm'), weekKey:p.weekKey, count:Math.max(0, Math.floor(p.count)), updatedAt:Number(p.updatedAt) || 0}); }catch(e){}
  }

  if(!peer.root && !peer.inst){
    ensurePeerAvatar(peer);
  } else {
    const mk = metaKey(peer);
    if(mk !== peer.metaKey){
      if(peer.inst && baseKey(peer) === peer.baseKey){
        // 탈것 외형은 그대로 · 성별/3D 의상만 교체 (AV3 가 지연 로드 후 같은 인스턴스에서 자동 스왑)
        try{ A3.setParams(peer.inst, { g: peer.g, outfitId: peer.outfitId }); }catch(e){}
        peer.metaKey = mk;
      } else ensurePeerAvatar(peer);
    }
    if(peer.label && peer.labelKey !== peer.nick){
      disposeSprite(peer.label); peer.label = null;
      const anchor = LABEL_Y[peer.vk] || 2.2;
      const nl = makeLabel(peer.nick, peer.vk === 'foot' ? '#5ce1e6' : '#ffd166');
      nl.position.set(0, anchor, 0); peer.root.add(nl); peer.label = nl; peer.labelKey = peer.nick;
    }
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
  if(!p.hasPos){ toast('📍 아직 위치 정보를 받지 못했어요. 잠시 후 다시 시도해 주세요', null, 1700); return false; }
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
      const sameRoom = !!(st.roomKey && p.roomKey === st.roomKey);
      const icon = !p.hasPos ? '🟢' : (p.indoor ? '🏠' : (v ? v.icon : '🚶'));
      const sub = !p.hasPos ? '접속 중 · 위치 확인 중'
        : ('📍 ' + esc(p.zoneName || '서울') + ' · ' + (p.indoor ? (sameRoom ? '같은 공간' : '실내') : d + 'm 거리'));
      h += '<div class="order-row mp-row"><span class="ic-big">' + icon + '</span><span class="ib"><span class="nm">' + esc(p.nick) + (v && v.gemOnly ? ' <span class="cash-badge">💎</span>' : '') + '</span><span class="sub">' + sub + '</span></span>'
        + (p.hasPos ? '<button class="btn cyan sm" data-mp-approach="' + esc(p.id) + '">📍 다가가기</button>' : '')
        + '<button class="btn gold sm" data-mp-greet="' + esc(p.id) + '">👋 인사</button></div>';
    }
  }
  h += '<div class="note">💡 <b>다가가기</b>는 그 라이더 옆으로 빠르게 이동해요. <b>👋 인사</b>를 누르면 상대 화면에 인사 알림이 떠요.<br>같은 구역·같은 매장(같은 층)에 있으면 서로의 3D 캐릭터가 보이고, 화면 오른쪽 위에 <b>🟢 동시접속 N명</b> 배지가 표시돼요.</div>';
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
  let near = 0, sameZone = 0, sameRoom = 0;
  for(const p of list){
    if(p.hasPos && !p.indoor && dist2(p.tx, p.tz, st.x, st.z) <= NEAR_M) near++;
    if(p.zoneName && p.zoneName === st.zoneName) sameZone++;
    if(st.roomKey && p.roomKey === st.roomKey) sameRoom++;
  }
  const key = (1 + list.length) + '|' + near + '|' + sameZone + '|' + sameRoom;
  if(key !== _badgeKey){
    _badgeKey = key;
    const cnt = $('mpCount'); if(cnt) cnt.textContent = 1 + list.length;
    b.classList.toggle('near', near > 0 || sameZone > 0 || sameRoom > 0);
    b.title = '같은 구역 ' + sameZone + '명 · ' + NEAR_M + 'm 이내 ' + near + '명' + (st.roomKey ? ' · 같은 공간 ' + sameRoom + '명' : '');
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
  // presence self-heal — 5초마다 내 존재를 다시 track (놓친 join 재전달)
  if(S.live && S.wsReady && now - S.lastTrack >= TRACK_MS) trackPresence();
  // v83 — 주간 랭킹 하트비트 (10초마다 rank_sync · 배달 완료 시 wrOnDelivery 가 즉시 송신)
  if(S.live && S.wsReady && G.started && now - (S.lastRankSync || 0) >= RANK_MS) sendRankSync();

  const localActive = G.started && G.mode !== 'title';
  const myRoom = localActive ? currentRoomKey() : '';
  const intMeta = (myRoom && SR.I && SR.I.active) ? SR.I.active : null;
  const intScene = intMeta ? intMeta.scene : null;
  const wScene = worldSceneOf();
  const A3 = SR.Avatar3D;

  for(const id in S.peers){
    const p = S.peers[id];
    // ① 이중 유지: presence 가 살아있는데 pos 만 20초 끊기면 스텁으로 강등(아바타 반환) · presence 없이 10초 무응답 → 제거
    if(p.hasPos && now - p.seen > STALE_POS_MS){ p.hasPos = false; disposePeerAvatar(p); }
    if(!p.pres && now - p.seen > TTL_MS){ removePeer(id); continue; }
    if(!p.hasPos || !p.root || !p.inst) continue;

    // ② 보간(lerp)
    const k = 1 - Math.exp(-9*dt);
    p.x += (p.tx - p.x)*k; p.z += (p.tz - p.z)*k; p.y += (p.ty - p.y)*k;
    p.ry += angDiff(p.ry, p.tryy) * (1 - Math.exp(-10*dt));

    // ③ 이동 속도 — payload sp 우선 · 없으면(구버전) 위치 델타 실측
    const dp = (now - p.sampleT)/1000;
    if(dp > 0.12){ const mm = p.moved / dp; p.meas = (mm > 9) ? 0 : mm; p.moved = 0; p.sampleT = now; }   // 순간이동 스파이크 제거
    const rawSpd = p.hasSp ? p.sp : p.meas;
    p.spd += (rawSpd - p.spd) * (1 - Math.exp(-12*dt));
    if(p.spd < 0.05) p.spd = 0;

    // ④ 같은 공간일 때만 표시 — 야외('' ↔ '') · 같은 실내 roomKey(예: dept:1) 만. 다른 층/다른 실내/실내↔야외는 숨김
    const sameRoom = (p.roomKey === myRoom);
    let vis = localActive && sameRoom;
    let sc = null;
    if(vis){ sc = myRoom ? intScene : wScene; if(!sc) vis = false; }
    if(!vis){
      if(p.root.visible) p.root.visible = false;
      A3.setVisible(p.inst, false);
      continue;
    }
    if(p.root.parent !== sc) sc.add(p.root);   // 같은 실내로 들어오면 그 실내 scene 으로 이동
    p.root.visible = true;

    const gy = (p.vk === 'heli') ? p.y : (myRoom ? 0 : groundY(p.x, p.z));
    p.root.position.set(p.x, gy, p.z);
    p.root.rotation.y = p.ry;

    // ⑤ 4모션 실시간 동기화 — Sitting(탈것·식사) / Running(≥4.2m/s) / Walking / Idle
    A3.setVisible(p.inst, true);
    if(p.vk !== 'foot'){
      A3.setMotion(p.inst, 'Sitting', { fade:0.18 });
    } else if(p.sit){
      A3.setMotion(p.inst, 'Sitting', { fade:0.18 });
      A3.pose(p.inst, { bobY:AV3_FOOT_DY });
    } else if(p.spd > 0.4){
      const run = p.spd >= AV3_RUN_SPEED;
      A3.setMotion(p.inst, run ? 'Running' : 'Walking', { fade:0.18, timeScale: run ? 1.35 : clamp(p.spd / 2.3, 1.15, 1.55) });
      A3.pose(p.inst, { bobY:0 });
    } else {
      A3.setMotion(p.inst, 'Idle', { fade:0.22 });
      A3.pose(p.inst, { bobY:0 });
    }

    // ⑥ 탈것 바퀴·로터 회전
    if(p.vk !== 'foot'){
      const refs = p.root.userData.refs;
      if(refs){
        if(refs.wheels) for(const w of refs.wheels) w.rotation.x += (p.spd / 0.33) * dt;
        if(refs.mainRotor) refs.mainRotor.rotation.y += dt * (20 + Math.min(20, p.spd*0.3));
        if(refs.tailRotor) refs.tailRotor.rotation.x += dt * 34;
        if(refs.rotorDisc) refs.rotorDisc.material.opacity = 0.08 + 0.06 * (0.5 + 0.5*Math.sin(t*18));
      }
    }

    // ⑦ 닉네임 라벨 살짝 둥둥 + 인사 말풍선
    const anchor = LABEL_Y[p.vk] || 2.2;
    if(p.label){ p.label.position.y = anchor + Math.sin(t*2.2 + p.x*0.3)*0.035; }
    if(p.bubble){
      if(p.greetT > 0){
        p.greetT -= dt;
        p.bubble.visible = true;
        p.bubble.position.y = anchor + 0.50 + Math.sin(t*9)*0.05 + Math.max(0, 0.4 - (2.6 - p.greetT)) * 0.3;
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
  getStatus: ()=>S.status, TTL_MS: TTL_MS, SEND_MS: SEND_MS, channel: CHANNEL,
  /* v81 — QA/디버그 훅 */
  onPresence: presApply, presence: ()=>S.presNow, trackPresence: trackPresence, roomKey: currentRoomKey,
  AV3_VEH: AV3_VEH, AV3_CHAR_H: AV3_CHAR_H, TRACK_MS: TRACK_MS, STALE_POS_MS: STALE_POS_MS,
  LABEL: {w:LABEL_W, h:LABEL_H, cw:LABEL_CW, ch:LABEL_CH, y:LABEL_Y},   // v82 — QA/디버그 훅
  /* v83 — 주간 랭킹 동기화 훅 */
  sendRankSync: sendRankSync, onRankSync: onRankSync, RANK_MS: RANK_MS
};

if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();

})();
