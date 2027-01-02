/* ===== chat.js — 서울 배달 라이더 3D · 실시간 채팅 (외부 라이브러리 0개) =====
 *  - chat-config.js 에 Supabase URL / anon key 가 있으면
 *      WebSocket(Phoenix Channels v1.0.0 프로토콜, wss://.../realtime/v1/websocket) +
 *      REST(/rest/v1/chat_messages) 로 다른 기기끼리 진짜 실시간 채팅
 *  - 비어 있으면 '체험 채팅 모드': localStorage 저장 + 20~40초마다 NPC 라이더 4명이 대화
 */
(function(){
'use strict';
const SR = window.SR = window.SR || {};
const $ = (id)=>document.getElementById(id);

/* ---------- 설정 ---------- */
const CFG = window.SR3D_CHAT_CONFIG || {};
const CFG_URL = String(CFG.supabaseUrl || '').trim().replace(/\/+$/, '');
const CFG_KEY = String(CFG.supabaseAnonKey || '').trim();
const CHANNEL = String(CFG.channel || 'seoul-rider-global').trim() || 'seoul-rider-global';
const LIVE = /^https?:\/\//i.test(CFG_URL) && CFG_KEY.length > 0;
const LIVE_TOPIC = 'realtime:' + CHANNEL;

const MAX_LEN = 140, COOLDOWN_MS = 1500, STORE_MAX = 80, MEM_MAX = 120;

/* ---------- 구역 ---------- */
const ZONES = {
  street:     {id:'street',     name:'명동 거리',  icon:'🏙️'},
  dept:       {id:'dept',       name:'신명백화점', icon:'🏬'},
  restaurant: {id:'restaurant', name:'명동칼국수', icon:'🍜'},
  realty:     {id:'realty',     name:'부동산',     icon:'🏠'},
  home:       {id:'home',       name:'내 집',      icon:'🏡'}
};
const ZONE_ORDER = ['street','dept','restaurant','realty','home'];

function zoneByName(name){
  const n = String(name == null ? '' : name).trim().slice(0, 24);
  for(const id of ZONE_ORDER) if(ZONES[id].name === n) return ZONES[id];
  if(!n) return ZONES.street;
  return {id:'z:' + n, name:n, icon:'📍'};
}
function zoneOfId(id){ return ZONES[id] || ZONES.street; }

/* 절대 좌표 기반 현재 구역 감지 (실내는 I.active.type, 도시는 포탈 거리) */
function currentZone(){
  const G = SR.G, I = SR.I;
  if(G && G.mode === 'interior' && I && I.active){
    const t = I.active.type;
    if(t === 'dept') return ZONES.dept;
    if(t === 'restaurant') return ZONES.restaurant;
    if(t === 'realty') return ZONES.realty;
    if(t === 'home') return ZONES.home;
  }
  let x = 0, z = 0;
  if(G){
    if(G.mode === 'drive' && G.pos){ x = G.pos.x; z = G.pos.z; }
    else if(G.char && (G.mode === 'foot' || G.mode === 'drive')){ x = G.char.x; z = G.char.z; }
  }
  const dist = (SR.U && SR.U.dist) ? SR.U.dist : (ax,az,bx,bz)=>Math.hypot(ax-bx, az-bz);
  if(dist(x, z, 20, -6.9) <= 15) return ZONES.dept;        // 신명백화점
  if(dist(x, z, -24, -17.4) <= 13) return ZONES.restaurant; // 명동칼국수
  if(dist(x, z, 15, 7.3) <= 11) return ZONES.realty;        // 한빛부동산
  return ZONES.street;
}
function gameReady(){
  const G = SR.G;
  return !!(G && G.started && G.mode !== 'title');
}

/* ---------- localStorage ---------- */
function lsGet(k, def){ try{ const v = localStorage.getItem('sr3d.chat.' + k); return v == null ? def : JSON.parse(v); }catch(e){ return def; } }
function lsSet(k, v){ try{ localStorage.setItem('sr3d.chat.' + k, JSON.stringify(v)); }catch(e){} }

/* ---------- 상태 ---------- */
const S = {
  open:false, tab:'all',
  uid:'', nick:'', termsAccepted:false, blocked:[], reports:{}, messages:[], seen:{}, unread:0,
  lastSent:0, lastZoneId:'',
  status: LIVE ? 'connecting' : 'demo',
  ws:null, wsReady:false, retry:0, retryTimer:null, hbTimer:null, wsRef:0,
  npcTimer:null, tickerTimer:null, hintTimer:null, silentSeen:0
};

function newId(){
  try{ if(window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID(); }catch(e){}
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c)=>{
    const r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}
function randNick(){ return '명동라이더' + (10 + Math.floor(Math.random() * 90)); }

/* ---------- 📜 채팅 이용 규칙 동의 (첫 전송 전 1회 모달 · Google Play UGC 정책) ---------- */
const TERMS_KEY = 'sr3d.chatTermsAccepted';
let pendingSend = null;
/* ♿ v149 — 채팅 다이얼로그(#chatPanel) · 이용 규칙 모달(#chatTerms) 포커스 관리(진입 · Tab 트랩 · Esc · 복원)
   · main.js dialogFocusables 와 같은 필터(보이는 활성 컨트롤만) — chat.js 는 자체 IIFE 라 자체 헬퍼로 둔다 · 새 저장 키 0 · 새 노드 0 · 새 버튼 0
   · 열림: 다이얼로그로 포커스 진입(#chatPanel/#chatTerms tabindex="-1") · Tab/Shift+Tab: 활성 루트(#chatTerms 가 위에 떠 있으면 그 안에서만) 안에서만 순환
   · Esc: 포커스가 패널 안이면 stopKey(약관 모달만 닫기 → 닉네임 편집 → 채팅 닫기) · 바깥이면 문서 핸들러가 채팅 닫기(다른 상위 모달이 있으면 양보)
   · 닫힘: 연 자리(없으면 #chatFab) 복원 · 약관 모달은 직전 컨트롤(없으면 #chatInput → #chatTermsOpen) 복원 */
let chatReturnFocus = null, termsReturnFocus = null;
function chatVisible(el){ if(!el || !document.contains(el)) return false; const cs = getComputedStyle(el); if(cs.display === 'none' || cs.visibility === 'hidden') return false; return el.getClientRects().length > 0; }
function chatFocus(el){ if(!el) return false; try{ el.focus({preventScroll:true}); }catch(e){ try{ el.focus(); }catch(e2){ return false; } } return document.activeElement === el; }
function chatDialogFocusables(root){
  if(!root) return [];
  return Array.from(root.querySelectorAll('button, [href], input, select, textarea, [tabindex], [role="button"]')).filter(el => {
    if(el.disabled === true) return false;
    const ti = el.getAttribute('tabindex');
    if(ti !== null && Number(ti) < 0) return false;
    if(el.closest('[hidden]')) return false;
    const cs = getComputedStyle(el); if(cs.display === 'none' || cs.visibility === 'hidden') return false;
    return el.getClientRects().length > 0;
  });
}
function chatFocusRoot(){ const t = $('chatTerms'); return (t && !t.classList.contains('hidden')) ? t : $('chatPanel'); }
function chatFocusTrap(e){
  const root = chatFocusRoot(); if(!root) return;
  const list = chatDialogFocusables(root); if(!list.length) return;
  const first = list[0], last = list[list.length - 1], a = document.activeElement;
  if(!root.contains(a)){ e.preventDefault(); (e.shiftKey ? last : first).focus(); return; }
  if(e.shiftKey && (a === first || a === root)){ e.preventDefault(); last.focus(); return; }
  if(!e.shiftKey && a === last){ e.preventDefault(); first.focus(); return; }
}
function chatReturnRestore(){
  const r = chatReturnFocus; chatReturnFocus = null;
  const fab = $('chatFab');
  const target = (r && r !== document.body && r !== document.documentElement && chatVisible(r)) ? r : (chatVisible(fab) ? fab : null);
  if(target) chatFocus(target);
}
function termsReturnRestore(){
  let r = termsReturnFocus; termsReturnFocus = null;
  const inp = $('chatInput'), open = $('chatTermsOpen');
  if(r && (r === document.body || r === document.documentElement || !chatVisible(r))) r = null;
  if(r && r.id === 'chatInput' && (r.readOnly || r.disabled)) r = null;   // ♿ v149 — 미동의 readOnly 입력으로 되돌아가면 focus 리스너가 모달을 다시 연다
  let target = r;
  if(!target && inp && !inp.readOnly && !inp.disabled && chatVisible(inp)) target = inp;
  if(!target && chatVisible(open)) target = open;
  if(target) chatFocus(target);
}
function readTermsAccepted(){ try{ const v = localStorage.getItem(TERMS_KEY); return v === '1' || v === 'true' || v === '"1"'; }catch(e){ return false; } }
function acceptTerms(){ S.termsAccepted = true; try{ localStorage.setItem(TERMS_KEY, '1'); }catch(e){} applyTermsGate(); }
function openTermsModal(pending){
  pendingSend = pending || null;
  const m = $('chatTerms'); if(!m) return;
  const wasHidden = m.classList.contains('hidden');
  if(wasHidden){ const a = document.activeElement; termsReturnFocus = (a && a !== document.body && a !== document.documentElement && !m.contains(a)) ? a : null; }   // ♿ v149 — 닫힘 복원 대상(첫 열림만)
  m.classList.remove('hidden'); m.setAttribute('aria-hidden', 'false');
  SR.syncModalInert();   // ♿ v157 — 약관 모달 위에서 #chatPanel 나머지 형제 inert
  try{ const inp = $('chatInput'); if(inp && document.activeElement === inp) inp.blur(); }catch(e){}
  chatFocus(m);   // ♿ v149 — 약관 모달로 포커스 진입
}
function closeTermsModal(restore){
  const m = $('chatTerms'); if(!m || m.classList.contains('hidden')) return;
  m.classList.add('hidden'); m.setAttribute('aria-hidden', 'true');
  SR.syncModalInert();   // ♿ v157 — 약관 모달 닫힘 inert 해제(복원 전)
  if(restore) termsReturnRestore(); else termsReturnFocus = null;   // ♿ v149 — 사용자 닫기(동의·거부·Esc)만 복원 · closeChat 은 채팅 복원에 맡긴다
}
function applyTermsGate(){
  const ok = !!S.termsAccepted;
  const inp = $('chatInput'), btn = $('chatSend'), bar = $('chatTermsBar');
  if(inp){ inp.readOnly = !ok; inp.setAttribute('aria-readonly', ok ? 'false' : 'true'); inp.placeholder = ok ? '메시지 입력 (최대 140자)' : '📜 채팅 이용 규칙에 동의하면 입력할 수 있어요'; }
  if(btn){ btn.disabled = !ok; btn.classList.toggle('locked', !ok); }
  if(bar){
    bar.classList.toggle('hidden', ok);
    if(!ok){
      bar.textContent = '';
      const span = document.createElement('span'); span.textContent = '📜 첫 채팅 전 이용 규칙 동의가 필요해요 · 욕설·불법·광고·개인정보 금지';
      const b = document.createElement('button'); b.type = 'button'; b.id = 'chatTermsOpen'; b.textContent = '이용 규칙 보기 · 동의';
      b.addEventListener('click', ()=>{ sfx('tap'); openTermsModal(null); });
      bar.append(span, b);
    }
  }
}
function onTermsAgree(){
  const p = pendingSend; pendingSend = null;
  acceptTerms(); closeTermsModal(true); sfx('ok');   // ♿ v149 — 동의 후 #chatInput(또는 직전 컨트롤) 로 복원
  if(p && typeof p.raw === 'string' && p.raw.trim()){
    if(sendMessage(p.raw)){
      const inp = $('chatInput');
      if(inp && p.fromInput && inp.value === p.raw){ inp.value = ''; inp.dispatchEvent(new Event('input')); }
    }
  } else {
    flashHint('✅ 채팅 이용 규칙에 동의했어요. 이제 메시지를 보낼 수 있어요.', 2200);
  }
}
function onTermsDecline(){
  pendingSend = null;
  closeTermsModal(true);   // ♿ v149 — 거부 후 약관 열기 버튼으로 복원
  flashHint('📜 채팅 이용 규칙에 동의하지 않으면 메시지를 보낼 수 없어요.', 2600);
}
function loadNick(){
  let n = lsGet('nick', '');
  if(typeof n !== 'string' || n.length < 2){ n = randNick(); lsSet('nick', n); }
  return n;
}
/* 실시간 멀티플레이(multiplayer.js)와 공유하는 라이더 고유 ID — 채팅 닉네임과 함께 같은 id·nick 사용 */
function loadUid(){
  let u = lsGet('uid', '');
  if(typeof u !== 'string' || u.length < 8){ u = newId(); lsSet('uid', u); }
  return u;
}

/* ---------- 필터 (욕설 · 스팸) ---------- */
const BAD_WORDS = ['시발','씨발','ㅅㅂ','ㅆㅂ','병신','븅신','개새끼','개색끼','새끼','좆','좃','지랄','닥쳐','꺼져','미친놈','미친년','엠창','느금마','애미','애비','썅놈','썅년','존나','졸라','fuck','shit','bitch','asshole','faggot'];
function escRe(s){ return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
const BAD_RE = new RegExp(BAD_WORDS.slice().sort((a,b)=>b.length-a.length).map(escRe).join('|'), 'gi');
const LINK_RE = /(https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(com|net|org|kr|io|xyz|shop|me|app|link)\b/i;

function cleanText(raw){
  return String(raw == null ? '' : raw)
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_LEN);
}
function maskBad(text){
  let hit = false;
  const out = String(text).replace(BAD_RE, (m)=>{ hit = true; return '*'.repeat(Math.min(m.length, 3)); });
  return {text:out, hit:hit};
}
function filterOutgoing(raw){
  let t = cleanText(raw);
  if(!t) return {ok:false, reason:'empty', msg:'메시지를 입력해 주세요.'};
  if(LINK_RE.test(t)) return {ok:false, reason:'link', msg:'🚫 링크는 채팅에 보낼 수 없어요.'};
  let masked = false;
  t = t.replace(/(.)\1{7,}/g, (m, c)=>{ masked = true; return c + c + c; });
  const mb = maskBad(t);
  if(mb.hit){ masked = true; t = mb.text; }
  if(!t.replace(/\*/g, '').trim()) return {ok:false, reason:'bad', msg:'🚫 사용할 수 없는 표현이에요.'};
  return {ok:true, text:t, masked:masked};
}
function filterIncoming(raw){
  let t = cleanText(raw);
  if(!t) return null;
  const mb = maskBad(t);
  t = mb.text.replace(/(.)\1{12,}/g, '$1$1$1');
  return t || null;
}
function filterNick(raw){
  const t = cleanText(raw).replace(/[<>]/g, '');
  if(t.length < 2) return {ok:false, msg:'닉네임은 2자 이상으로 정해 주세요.'};
  if(t.length > 12) return {ok:false, msg:'닉네임은 12자까지 쓸 수 있어요.'};
  if(LINK_RE.test(t)) return {ok:false, msg:'🚫 닉네임에 링크는 넣을 수 없어요.'};
  if(maskBad(t).hit) return {ok:false, msg:'🚫 닉네임에 사용할 수 없는 표현이 있어요.'};
  return {ok:true, text:t};
}

/* ---------- 메시지 저장/추가 ---------- */
function isBlocked(m){ return !m.mine && S.blocked.indexOf(m.nickname) >= 0; }

function normalizeMsg(raw, opts){
  opts = opts || {};
  if(!raw || typeof raw !== 'object') return null;
  const body = filterIncoming(raw.body);
  if(!body) return null;
  const z = zoneByName(raw.zone);
  let ts = Number(raw.ts);
  if(!isFinite(ts) || ts <= 0){ ts = Date.parse(raw.created_at || '') || Date.now(); }
  return {
    id: String(raw.id || newId()),
    created_at: raw.created_at || new Date(ts).toISOString(),
    ts: ts,
    nickname: (String(raw.nickname == null ? '' : raw.nickname).trim().slice(0, 16)) || '라이더',
    body: body,
    zoneId: z.id,
    zone: z.name,
    mine: !!raw.mine,
    demo: !!raw.demo,
    failed: false
  };
}

function addMessage(msg, opts){
  opts = opts || {};
  if(!msg) return false;
  if(S.seen[msg.id]) return false;
  S.seen[msg.id] = true;
  S.messages.push(msg);
  if(S.messages.length > MEM_MAX){
    const drop = S.messages.splice(0, S.messages.length - MEM_MAX);
    for(const d of drop) delete S.seen[d.id];
  }
  S.messages.sort((a,b)=> a.ts - b.ts);

  const own = !!msg.mine;
  if(opts.silent) return true;

  if(own){
    if(S.open) renderList(true);
    return true;
  }
  if(isBlocked(msg)) return true;

  if(S.open){
    const cur = currentZone();
    if(S.tab === 'all' || msg.zoneId === cur.id){ renderList(false); }
    else {
      const ta = $('chatTabAll'); if(ta) ta.classList.add('has-new');
    }
  } else {
    S.unread++;
    updateBadge();
    showTicker();
  }
  return true;
}

/* ---------- 체험 모드: NPC 라이더 대화 ---------- */
const NPCS = [
  {nick:'을지로번개7',    zone:'street'},
  {nick:'남대문질주9',    zone:'dept'},
  {nick:'충무로라이더23', zone:'restaurant'},
  {nick:'한빛부동산러버', zone:'realty'}
];
const NPC_SCRIPTS = [
  [{n:0, z:'street',     t:'명동 사거리 신호등 방금 바뀌었어요! 다들 천천히 달려요 🛵'},
   {n:1, z:'street',     t:'ㅋㅋ 방금 하나 건너갔는데 고마워요'}],
  [{n:2, z:'restaurant', t:'명동칼국수 앞에 주문 3개 밀렸어요 ㅠㅠ'},
   {n:0, z:'street',     t:'헐 지금 그쪽 가는 길인데 금방 풀리겠네요!'}],
  [{n:1, z:'dept',       t:'신명백화점 1F 뷰티 로비에 사람 엄청 많아요'},
   {n:3, z:'realty',     t:'연말이라 그렇죠 ㅎㅎ 매물 문의도 늘었어요'}],
  [{n:3, z:'realty',     t:'한빛부동산 옆 골목 공사 중이에요. 우회하세요!'},
   {n:0, z:'street',     t:'앗 정보 감사합니다 🙏'}],
  [{n:0, z:'street',     t:'크리스마스 트리 앞에서 배달 하나 완료! 사진 찍고 싶다 🎄'},
   {n:2, z:'restaurant', t:'트리 근처면 칼국수도 한 그릇 들러요 ㅋㅋ'}],
  [{n:2, z:'restaurant', t:'칼국수 맛집 인정! 만두도 꼭 드셔 보세요 🥟'},
   {n:1, z:'dept',       t:'오늘 저녁은 거기로 정했어요 ㅋㅋ'}],
  [{n:1, z:'dept',       t:'백화점 9F 카페 라떼 괜찮아요. 기력 회복할 때 추천 ☕'},
   {n:3, z:'realty',     t:'라이더들한테는 커피가 국룰이죠'}],
  [{n:0, z:'street',     t:'한강자이 쪽 바람 엄청 불어요. 따뜻하게 입고 나오세요'},
   {n:2, z:'restaurant', t:'그쪽 아파트 배달은 밤에 특히 추워요 ㅠㅠ'}],
  [{n:3, z:'realty',     t:'이번 주 신명백화점 세일한다던데 지갑 조심하세요 ㅋㅋ'},
   {n:1, z:'dept',       t:'벌써 사람들 줄 서 있어요 ㅋㅋ'}],
  [{n:0, z:'street',     t:'신호 지키면서 달리면 평점 오르는 거 아셨어요?'},
   {n:3, z:'realty',     t:'안전운전이 최고의 배달비죠 👍'}],
  [{n:2, z:'restaurant', t:'칼국수 한 그릇 먹고 기력 충전 완료 🍜'},
   {n:0, z:'street',     t:'그거 진리죠. 저도 저녁에 들를게요'}],
  [{n:1, z:'dept',       t:'백화점 13F 전망대에서 서울 야경 진짜 예뻐요'},
   {n:0, z:'street',     t:'배달 끝나고 가볼까 ㅎㅎ'}]
];
let scriptCursor = Math.floor(Math.random() * NPC_SCRIPTS.length);

function npcMessage(npc, zid, text, ts){
  const z = zoneOfId(zid);
  return normalizeMsg({
    id: newId(), created_at: new Date(ts).toISOString(), ts: ts,
    nickname: npc.nick, body: text, zone: z.name, mine: false, demo: true
  });
}
function nextScript(){
  scriptCursor = (scriptCursor + 1 + Math.floor(Math.random() * (NPC_SCRIPTS.length - 1))) % NPC_SCRIPTS.length;
  return NPC_SCRIPTS[scriptCursor];
}
function seedDemo(){
  const now = Date.now();
  const script = NPC_SCRIPTS[scriptCursor % NPC_SCRIPTS.length];
  script.forEach((line, i)=>{
    const npc = NPCS[line.n % NPCS.length];
    const m = npcMessage(npc, line.z, line.t, now - (95 - i * 32) * 1000);
    if(m) addMessage(m, {silent:true});
  });
  saveLocal();
}
function runNpcExchange(instant){
  if(LIVE) return;
  const script = nextScript();
  const step = instant ? 60 : 1800;
  script.forEach((line, i)=>{
    const delay = instant ? i * step : i * step;
    setTimeout(()=>{
      if(LIVE) return;
      const npc = NPCS[line.n % NPCS.length];
      const now = Date.now();
      const m = npcMessage(npc, line.z, line.t, now);
      if(m){
        addMessage(m, {});
        saveLocal();
      }
    }, delay);
  });
}
function scheduleNpc(){
  clearTimeout(S.npcTimer);
  if(LIVE) return;
  const wait = 20000 + Math.random() * 20000; // 20~40초
  S.npcTimer = setTimeout(()=>{ runNpcExchange(false); scheduleNpc(); }, wait);
}

function saveLocal(){
  if(LIVE) return;
  const arr = S.messages.slice(-STORE_MAX).map((m)=>({
    id:m.id, created_at:m.created_at, ts:m.ts, nickname:m.nickname, body:m.body,
    zone:m.zone, mine:!!m.mine, demo:!!m.demo
  }));
  lsSet('msgs', arr);
}

/* ---------- 배지 · 티커 ---------- */
function updateBadge(){
  const b = $('chatBadge'), fab = $('chatFab');
  if(!b) return;
  b.textContent = S.unread > 99 ? '99+' : String(S.unread);
  b.classList.toggle('hidden', S.unread <= 0);
  if(fab) fab.setAttribute('aria-label', '실시간 채팅 열기' + (S.unread > 0 ? ' · 안 읽은 메시지 ' + S.unread + '개' : ''));
}
function hideTicker(){
  clearTimeout(S.tickerTimer);
  const t = $('chatTicker'); if(!t) return;
  t.classList.remove('on'); t.classList.add('out', 'hidden');
}
function showTicker(){
  if(S.open || !gameReady()) return;
  if(document.body.classList.contains('filming')) return;
  const t = $('chatTicker'); if(!t) return;
  const recent = S.messages.filter((m)=>!isBlocked(m)).slice(-2);
  if(!recent.length) return;
  t.textContent = '';
  for(const m of recent){
    const line = document.createElement('div'); line.className = 'tk-line';
    const n = document.createElement('b'); n.textContent = (zoneOfId(m.zoneId).icon || '📍') + ' ' + m.nickname;
    const b = document.createElement('span'); b.textContent = m.body;
    line.append(n, b);
    t.append(line);
  }
  t.classList.remove('hidden', 'out');
  void t.offsetWidth;
  t.classList.add('on');
  clearTimeout(S.tickerTimer);
  S.tickerTimer = setTimeout(()=>{
    t.classList.remove('on'); t.classList.add('out');
    setTimeout(()=>{ if(!t.classList.contains('on')) t.classList.add('hidden'); }, 600);
  }, 4000);
}

/* ---------- 렌더 ---------- */
function fmtTime(ts){
  const d = new Date(ts); if(isNaN(d.getTime())) return '';
  const hh = String(d.getHours()).padStart(2, '0'), mm = String(d.getMinutes()).padStart(2, '0');
  const now = new Date();
  if(d.toDateString() === now.toDateString()) return hh + ':' + mm;
  return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + hh + ':' + mm;
}

function msgRow(m){
  const row = document.createElement('div');
  row.className = 'chat-msg' + (m.mine ? ' mine' : '');
  row.dataset.id = m.id;

  const top = document.createElement('div'); top.className = 'cm-top';
  const nick = document.createElement('span'); nick.className = 'cm-nick';
  nick.textContent = m.mine ? ('나 · ' + m.nickname) : m.nickname;
  top.append(nick);

  const z = zoneOfId(m.zoneId);
  const zb = document.createElement('span'); zb.className = 'cm-zone';
  zb.textContent = (z.icon || '📍') + ' ' + (m.zone || z.name);
  top.append(zb);

  const tm = document.createElement('span'); tm.className = 'cm-time'; tm.textContent = fmtTime(m.ts);
  top.append(tm);

  if(!m.mine){
    const more = document.createElement('button');
    more.type = 'button'; more.className = 'cm-more'; more.dataset.act = 'menu';
    more.setAttribute('aria-label', '신고 · 차단 메뉴'); more.textContent = '···';
    top.append(more);
  }

  const bubble = document.createElement('div'); bubble.className = 'cm-bubble'; bubble.textContent = m.body;
  row.append(top, bubble);

  if(S.reports[m.id]){
    const note = document.createElement('div'); note.className = 'cm-note'; note.textContent = '✓ 신고 접수됨 · 이 기기에 기록';
    row.append(note);
  }
  if(m.failed){
    const fail = document.createElement('div'); fail.className = 'cm-fail'; fail.textContent = '⚠️ 서버 저장 실패 — 실시간으로만 전송됨';
    row.append(fail);
  }
  if(!m.mine){
    const acts = document.createElement('div'); acts.className = 'cm-acts';
    const rep = document.createElement('button'); rep.type = 'button'; rep.dataset.act = 'report'; rep.textContent = '🚨 신고';
    const blk = document.createElement('button'); blk.type = 'button'; blk.dataset.act = 'block'; blk.textContent = '🚫 차단';
    acts.append(rep, blk);
    row.append(acts);
  }
  return row;
}

function renderList(forceBottom){
  const list = $('chatList'); if(!list) return;
  const nearBottomNow = (list.scrollHeight - list.scrollTop - list.clientHeight) < 70;
  const stick = forceBottom === true || (forceBottom !== false && nearBottomNow);
  const cur = currentZone();
  const items = S.messages.filter((m)=> !isBlocked(m) && (S.tab === 'all' || m.zoneId === cur.id));

  list.textContent = '';
  if(!items.length){
    const em = document.createElement('div'); em.className = 'chat-empty';
    em.textContent = S.tab === 'zone'
      ? cur.icon + ' ' + cur.name + ' 구역에는 아직 대화가 없어요.\n첫 인사를 건네 보세요!'
      : '아직 대화가 없어요.\n첫 메시지를 보내 보세요 🛵';
    list.append(em);
  } else {
    const frag = document.createDocumentFragment();
    for(const m of items) frag.append(msgRow(m));
    list.append(frag);
  }
  if(stick) requestAnimationFrame(()=>{ list.scrollTop = list.scrollHeight; });
  updateBlockedBar();
  const z = $('chatZoneTab'); if(z) z.textContent = cur.name;
  const here = $('chatHere'); if(here) here.textContent = '📍 내 위치: ' + cur.name;
  if(S.tab === 'zone'){ const ta = $('chatTabAll'); if(ta) ta.classList.remove('has-new'); }
}

function updateBlockedBar(){
  const bar = $('chatBlockedBar'); if(!bar) return;
  if(!S.blocked.length){ bar.classList.add('hidden'); bar.textContent = ''; return; }
  bar.textContent = '';
  const txt = document.createElement('span');
  txt.textContent = '🚫 차단한 사용자 ' + S.blocked.length + '명 — 이 기기에만 적용돼요';
  const btn = document.createElement('button');
  btn.type = 'button'; btn.id = 'chatUnblockAll'; btn.textContent = '모두 해제';
  bar.append(txt, btn);
  bar.classList.remove('hidden');
}

/* ---------- 힌트 ---------- */
function flashHint(text, ms){
  const h = $('chatHint'); if(!h) return;
  h.textContent = text;
  h.classList.remove('hidden');
  clearTimeout(S.hintTimer);
  S.hintTimer = setTimeout(()=>{ h.classList.add('hidden'); }, ms || 2400);
}

/* ---------- 상태 칩 ---------- */
const STATUS_TEXT = {
  demo: '🟡 체험 채팅 모드 — Supabase 연결 대기',
  connecting: '🟠 실시간 연결 중…',
  live: '🟢 실시간 연결됨',
  reconnecting: '🟠 연결 끊김 — 자동 재연결 중…',
  error: '🔴 연결 오류 — 다시 시도 중…'
};
function setStatus(st){
  S.status = st;
  const el = $('chatStatus'); if(!el) return;
  el.textContent = STATUS_TEXT[st] || STATUS_TEXT.demo;
  el.className = 'chat-status ' + (st === 'live' ? 'live' : st === 'demo' ? 'demo' : st === 'error' ? 'err' : 'wait');
  el.dataset.status = st;
}

function updateHeader(){
  const n = $('chatNick'); if(n) n.textContent = S.nick;
  const z = currentZone();
  S.lastZoneId = z.id;
  const zt = $('chatZoneTab'); if(zt) zt.textContent = z.name;
  const here = $('chatHere'); if(here) here.textContent = '📍 내 위치: ' + z.name;
  setStatus(S.status);
  applyTermsGate();
  updateBadge();
  updateBlockedBar();
}

/* ---------- 열기 / 닫기 ---------- */
function sfx(name){ try{ if(SR.Audio && SR.Audio.sfx) SR.Audio.sfx(name); }catch(e){} }

function openChat(){
  if(S.open) return;
  if(!gameReady()) return;
  const opener = document.activeElement;   // ♿ v149 — 닫힘 복원 대상(키보드로 #chatFab 에서 열면 #chatFab)
  S.open = true; S.unread = 0; updateBadge();
  hideTicker();
  const w = $('chatWrap');
  w.classList.remove('hidden'); w.setAttribute('aria-hidden', 'false');
  SR.syncModalInert();   // ♿ v157 — 채팅 열림 동안 배경 루트 inert(#chatWrap 최상위 · #toasts 유지)
  $('chatFab').classList.add('hidden');
  closeNickEdit(true);   // ♿ v161 — 열기 시에는 포커스 복원 없이(뒤에서 #chatPanel 로 진입)
  const h = $('chatHint'); if(h) h.classList.add('hidden');
  updateHeader();
  renderList(true);
  const list = $('chatList'); if(list) list.scrollTop = list.scrollHeight;
  if(LIVE && S.wsReady) fetchRecent();
  sfx('tap');
  chatReturnFocus = (opener && opener !== document.body && opener !== document.documentElement && opener !== w && !w.contains(opener)) ? opener : null;   // ♿ v149 — 열기 직전 포커스 기억
  chatFocus($('chatPanel'));   // ♿ v149 — 채팅 다이얼로그로 포커스 진입
}
function closeChat(){
  if(!S.open) return;
  S.open = false;
  closeNickEdit(true);   // ♿ v161 — 닫힘 시에는 포커스 복원 없이(뒤에서 chatReturnRestore 가 연 자리로 복원)
  closeTermsModal(); pendingSend = null;
  hideReportNotice();
  const w = $('chatWrap');
  w.classList.add('hidden'); w.setAttribute('aria-hidden', 'true');
  SR.syncModalInert();   // ♿ v157 — 닫힘 inert 해제(포커스 복원 전)
  sync();
  chatReturnRestore();   // ♿ v149 — 닫힘 시 연 자리(없으면 #chatFab) 로 포커스 복원
  sfx('tap');
}

/* ---------- 닉네임 편집 ---------- */
function openNickEdit(){
  const f = $('chatNickForm'), inp = $('chatNickInput'), btn = $('chatNickBtn');
  if(!f) return;
  btn.classList.add('hidden');
  f.classList.remove('hidden');
  inp.value = S.nick;
  try{ inp.focus(); inp.select(); }catch(e){}
}
function closeNickEdit(noFocus){
  const f = $('chatNickForm'), btn = $('chatNickBtn');
  if(!f) return;
  const wasOpen = !f.classList.contains('hidden');   // ♿ v161 — 편집 중이었을 때만 저장·취소·Esc 후 #chatNickBtn 로 포커스 복원(채팅 열기·닫기 호출은 noFocus=true 로 건너뜀)
  f.classList.add('hidden');
  if(btn) btn.classList.remove('hidden');
  if(wasOpen && noFocus !== true && btn){ try{ btn.focus({preventScroll:true}); }catch(e){} }
}

/* ---------- 신고 / 차단 ---------- */
function findMsg(id){ for(const m of S.messages) if(m.id === id) return m; return null; }
function toggleMenu(row){
  const wasOpen = row.classList.contains('menu');
  const all = document.querySelectorAll('#chatList .chat-msg.menu');
  for(const r of all) r.classList.remove('menu');
  if(!wasOpen) row.classList.add('menu');
}
function reportMsg(m){
  if(!m || m.mine) return;
  S.reports[m.id] = Date.now();
  lsSet('reports', S.reports);
  renderList(false);
  showReportNotice();
  // ♿ v159 — 같은 문구가 #chatHint 와 #chatReportNotice 두 곳에 겹쳐 보이던 중복 힌트 제거(안내 상자 role=status 가 표시·낭독 담당)
  sfx('tap');
}
/* 🚨 신고 안내 — 이메일 링크 포함 명확 노출 */
function showReportNotice(){
  const box = $('chatReportNotice'); if(!box) return;
  box.textContent = '';
  const ic = document.createElement('span'); ic.className = 'crn-ic'; ic.textContent = '🚨';
  const tx = document.createElement('span'); tx.className = 'crn-tx';
  tx.append(document.createTextNode('신고가 접수됐습니다. 추가 조치가 필요하면 '));
  const a = document.createElement('a');
  const subj = '[서울 배달 라이더 3D] 채팅 신고 추가 조치 요청';
  const body = '안녕하세요. 채팅 신고와 관련해 추가 조치를 요청합니다.\n\n- 신고한 닉네임: \n- 문제 메시지 내용: \n- 대략적 시각: \n';
  a.href = 'mailto:rkdgkrud2@gmail.com?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(body);
  a.textContent = 'rkdgkrud2@gmail.com';
  tx.append(a, document.createTextNode(' 으로 알려 주세요.'));
  const x = document.createElement('button'); x.type = 'button'; x.className = 'crn-x'; x.setAttribute('aria-label', '신고 안내 닫기'); x.textContent = '✕';
  x.addEventListener('click', hideReportNotice);
  box.append(ic, tx, x);
  box.classList.remove('hidden');
}
function hideReportNotice(){ const box = $('chatReportNotice'); if(box){ box.classList.add('hidden'); box.textContent = ''; } }
function blockUser(nick){
  if(!nick || nick === S.nick) return;
  if(S.blocked.indexOf(nick) < 0){ S.blocked.push(nick); lsSet('blocked', S.blocked); }
  flashHint('🚫 ' + nick + ' 님을 차단했어요. 이 기기에서만 안 보여요.', 2600);
  renderList(false);
}

/* ---------- 보내기 ---------- */
function sendMessage(raw){
  if(!S.termsAccepted){
    const inp = $('chatInput');
    openTermsModal({raw: raw, fromInput: !!(typeof raw === 'string' && inp && inp.value === raw)});
    flashHint('📜 채팅 이용 규칙에 동의한 뒤 메시지를 보낼 수 있어요.', 2400);
    return false;
  }
  const res = filterOutgoing(raw);
  if(!res.ok){ flashHint(res.msg || '보낼 수 없어요.'); return false; }
  const now = Date.now();
  const left = COOLDOWN_MS - (now - S.lastSent);
  if(left > 0){ flashHint('⏳ 너무 빨라요! ' + Math.ceil(left / 1000) + '초 후에 보낼 수 있어요.'); return false; }
  S.lastSent = now;

  const z = currentZone();
  const msg = normalizeMsg({
    id: newId(), created_at: new Date(now).toISOString(), ts: now,
    nickname: S.nick, body: res.text, zone: z.name, mine: true, demo: !LIVE
  });
  if(!msg) return false;
  addMessage(msg, {});
  if(res.masked) flashHint('⚠️ 일부 표현은 필터로 가려졌어요.', 2200);
  if(LIVE){
    liveSend(msg);
  } else {
    saveLocal();
  }
  return true;
}

/* ====================================================================
 *  Supabase Realtime (Phoenix Channels v1.0.0) + REST — 순수 JS
 * ==================================================================== */
function restHeaders(extra){
  const h = {'apikey': CFG_KEY, 'Content-Type': 'application/json'};
  if(/^eyJ/.test(CFG_KEY) && CFG_KEY.split('.').length === 3) h['Authorization'] = 'Bearer ' + CFG_KEY;
  if(extra) for(const k in extra) h[k] = extra[k];
  return h;
}
function wsSend(obj){
  if(S.ws && S.ws.readyState === 1){
    try{ S.ws.send(JSON.stringify(obj)); }catch(e){}
  }
}
function scheduleReconnect(){
  if(!LIVE) return;
  clearTimeout(S.retryTimer);
  const wait = Math.min(15000, Math.round(1000 * Math.pow(1.8, Math.min(S.retry, 6))));
  S.retry++;
  S.retryTimer = setTimeout(liveConnect, wait);
}
function liveConnect(){
  if(!LIVE) return;
  clearTimeout(S.retryTimer);
  if(S.ws){ try{ S.ws.onclose = null; S.ws.close(); }catch(e){} S.ws = null; }
  S.wsReady = false;
  setStatus(S.retry > 0 ? 'reconnecting' : 'connecting');

  const wsUrl = CFG_URL.replace(/^http/i, 'ws') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(CFG_KEY) + '&vsn=1.0.0';
  let ws;
  try{ ws = new WebSocket(wsUrl); }catch(e){ setStatus('error'); scheduleReconnect(); return; }
  S.ws = ws;

  ws.onopen = ()=>{
    if(S.ws !== ws) return;
    wsSend({
      topic: LIVE_TOPIC, event: 'phx_join',
      payload: {
        config: {broadcast:{ack:false, self:false}, presence:{key:''}, private:false, postgres_changes:[]},
        access_token: CFG_KEY
      },
      ref: String(++S.wsRef)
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
    if(m.topic === LIVE_TOPIC && m.event === 'phx_reply' && m.payload){
      if(m.payload.status === 'ok'){
        S.wsReady = true; S.retry = 0; setStatus('live'); fetchRecent();
      } else {
        setStatus('error');
      }
      return;
    }
    if(m.topic === LIVE_TOPIC && m.event === 'broadcast' && m.payload){
      const p = m.payload;
      if(p.event === 'chat' && p.payload){
        const msg = normalizeMsg(p.payload, {});
        if(msg){ msg.mine = false; addMessage(msg, {}); }
      }
      return;
    }
    if(m.event === 'phx_error' || m.event === 'phx_close'){ setStatus('reconnecting'); }
  };
  ws.onclose = ()=>{
    if(S.ws !== ws) return;
    S.wsReady = false;
    clearInterval(S.hbTimer);
    if(LIVE){ setStatus('reconnecting'); scheduleReconnect(); }
  };
  ws.onerror = ()=>{ /* 뒤이어 onclose 가 재연결을 맡는다 */ };
}

async function fetchRecent(){
  if(!LIVE) return;
  try{
    const r = await fetch(CFG_URL + '/rest/v1/chat_messages?select=id,created_at,nickname,body,zone&order=created_at.desc&limit=50', {headers: restHeaders()});
    if(!r.ok) return;
    const rows = await r.json();
    if(!Array.isArray(rows)) return;
    rows.reverse();
    let added = 0;
    for(const row of rows){
      if(!row || typeof row !== 'object') continue;
      const msg = normalizeMsg(row, {});
      if(!msg) continue;
      msg.mine = (row.nickname === S.nick);
      if(addMessage(msg, {silent:true})) added++;
    }
    if(added && S.open) renderList(false);
  }catch(e){ /* 네트워크 오류는 재연결 루프가 처리 */ }
}

function liveSend(msg){
  const payload = {id: msg.id, created_at: msg.created_at, nickname: msg.nickname, body: msg.body, zone: msg.zone};
  /* ref 를 꼭 붙여야 Supabase Realtime 서버가 broadcast 를 다른 클라이언트로 릴레이한다 (ref 없으면 조용히 버려짐) */
  wsSend({topic: LIVE_TOPIC, event: 'broadcast', payload: {type:'broadcast', event:'chat', payload: payload}, ref: String(++S.wsRef)});
  fetch(CFG_URL + '/rest/v1/chat_messages', {
    method: 'POST',
    headers: restHeaders({'Prefer':'return=minimal'}),
    body: JSON.stringify({id: msg.id, nickname: msg.nickname, body: msg.body, zone: msg.zone})
  }).then((r)=>{ if(!r.ok) throw new Error('HTTP ' + r.status); })
    .catch(()=>{
      msg.failed = true;
      if(S.open) renderList(false);
      flashHint('⚠️ 서버 저장 실패 — 실시간 브로드캐스트로만 전송했어요', 3000);
    });
}

/* ---------- UI 이벤트 ---------- */
function stopKey(e){
  if(e.type === 'keydown' && e.code === 'Tab'){ chatFocusTrap(e); e.stopPropagation(); return; }   // ♿ v149 — 패널 안 Tab 트랩(경계에서 순환 · stopPropagation 이 문서 트랩을 막으므로 여기서 처리)
  e.stopPropagation();
  if(e.type === 'keydown' && e.code === 'Escape'){
    const tm = $('chatTerms'); if(tm && !tm.classList.contains('hidden')){ closeTermsModal(true); return; }   // ♿ v149 — 약관 모달만 닫기(채팅 유지 · 복원)
    if(!$('chatNickForm').classList.contains('hidden')) closeNickEdit();
    else closeChat();
  }
}
function bindUI(){
  const fab = $('chatFab'); if(fab) fab.addEventListener('click', openChat);
  const close = $('chatClose'); if(close) close.addEventListener('click', closeChat);
  const bg = $('chatBg'); if(bg) bg.addEventListener('click', closeChat);
  const panel = $('chatPanel');
  if(panel){ panel.addEventListener('keydown', stopKey); panel.addEventListener('keyup', stopKey); }
  // ♿ v149 — 채팅 열림 중 문서 키다운(capture · 패널 안 키는 stopKey 가 처리): Tab 트랩(약관 모달 우선 · 시트가 위에 있으면 양보) · 바깥 포커스 Esc 로 채팅 닫기(다른 상위 모달이 있으면 양보)
  document.addEventListener('keydown', e=>{
    if(!S.open) return;
    const w = $('chatWrap'); if(!w || w.classList.contains('hidden')) return;
    if(panel && e.target && panel.contains(e.target)) return;
    if(e.key === 'Tab'){
      for(const id of ['sheetWrap', 'menuWrap', 'moveWrap']){ const m = $(id); if(m && !m.classList.contains('hidden')) return; }
      chatFocusTrap(e);
    } else if(e.key === 'Escape'){
      for(const id of ['jrHistWrap', 'menuWrap', 'moveWrap', 'privacyWrap', 'sheetWrap', 'mgWrap']){ const m = $(id); if(m && !m.classList.contains('hidden')) return; }
      closeChat();
    }
  }, true);

  for(const tab of document.querySelectorAll('.chat-tab')){
    tab.addEventListener('click', ()=>{
      S.tab = tab.dataset.tab === 'zone' ? 'zone' : 'all';
      for(const t of document.querySelectorAll('.chat-tab')){
        const on = t === tab;
        t.classList.toggle('on', on); t.setAttribute('aria-selected', on ? 'true' : 'false');
      }
      if(S.tab === 'all'){ tab.classList.remove('has-new'); }
      sfx('tap');
      renderList(true);
    });
  }

  const nickBtn = $('chatNickBtn'); if(nickBtn) nickBtn.addEventListener('click', openNickEdit);
  // 📜 이용 규칙 동의 모달 버튼 + 미동의 시 입력 잠금
  const tAgree = $('chatTermsAgree'), tDecline = $('chatTermsDecline');
  if(tAgree) tAgree.addEventListener('click', onTermsAgree);
  if(tDecline) tDecline.addEventListener('click', onTermsDecline);
  const chatInp = $('chatInput');
  if(chatInp){
    chatInp.addEventListener('focus', ()=>{ if(!S.termsAccepted){ chatInp.blur(); openTermsModal(null); } });
    chatInp.addEventListener('click', ()=>{ if(!S.termsAccepted){ openTermsModal(null); } });
  }
  const nickCancel = $('chatNickCancel'); if(nickCancel) nickCancel.addEventListener('click', closeNickEdit);
  const nickForm = $('chatNickForm');
  if(nickForm) nickForm.addEventListener('submit', (e)=>{
    e.preventDefault();
    const res = filterNick($('chatNickInput').value);
    if(!res.ok){ flashHint(res.msg); try{ $('chatNickInput').focus(); }catch(err){} return; }
    S.nick = res.text; lsSet('nick', S.nick);
    updateHeader(); closeNickEdit();
    flashHint('✅ 닉네임을 ' + S.nick + '(으)로 바꿨어요');
    sfx('ok');
  });

  const form = $('chatForm'), inp = $('chatInput');
  if(form) form.addEventListener('submit', (e)=>{
    e.preventDefault();
    if(sendMessage(inp.value)){
      inp.value = '';
      inp.dispatchEvent(new Event('input'));
    }
  });
  if(inp) inp.addEventListener('input', ()=>{
    const n = inp.value.length, c = $('chatCount');
    if(c){ c.textContent = n + '/' + MAX_LEN; c.classList.toggle('near', n >= 120); }
  });

  const quick = $('chatQuick');
  if(quick) quick.addEventListener('click', (e)=>{
    const b = e.target.closest('[data-q]'); if(!b) return;
    sendMessage(b.dataset.q);
  });

  const list = $('chatList');
  if(list){
    list.addEventListener('click', (e)=>{
      const btn = e.target.closest('[data-act]');
      if(!btn) return;
      const row = btn.closest('.chat-msg'); if(!row) return;
      const m = findMsg(row.dataset.id);
      const act = btn.dataset.act;
      if(act === 'menu'){ toggleMenu(row); }
      else if(act === 'report'){ row.classList.remove('menu'); reportMsg(m); }
      else if(act === 'block'){ row.classList.remove('menu'); if(m) blockUser(m.nickname); }
    });
    let lpTimer = null, lpRow = null, lpX = 0, lpY = 0;
    const cancelLp = ()=>{ clearTimeout(lpTimer); lpTimer = null; lpRow = null; };
    list.addEventListener('pointerdown', (e)=>{
      const row = e.target.closest('.chat-msg');
      if(!row || row.classList.contains('mine')) return;
      if(e.target.closest('[data-act]')) return;
      lpRow = row; lpX = e.clientX; lpY = e.clientY;
      clearTimeout(lpTimer);
      lpTimer = setTimeout(()=>{
        if(lpRow && lpRow.parentNode) toggleMenu(lpRow);
        cancelLp();
      }, 550);
    });
    list.addEventListener('pointermove', (e)=>{
      if(!lpTimer) return;
      if(Math.abs(e.clientX - lpX) > 12 || Math.abs(e.clientY - lpY) > 12) cancelLp();
    });
    list.addEventListener('pointerup', cancelLp);
    list.addEventListener('pointercancel', cancelLp);
    list.addEventListener('pointerleave', cancelLp);
    list.addEventListener('contextmenu', (e)=> e.preventDefault());
  }

  const bar = $('chatBlockedBar');
  if(bar) bar.addEventListener('click', (e)=>{
    if(!e.target.closest('#chatUnblockAll')) return;
    S.blocked = []; lsSet('blocked', S.blocked);
    flashHint('차단을 모두 해제했어요.');
    renderList(false);
  });
}

/* ---------- 주기 동기화 (게임 상태 → 채팅 UI) ---------- */
function sync(){
  const on = gameReady() && !document.body.classList.contains('filming');
  const fab = $('chatFab');
  if(fab) fab.classList.toggle('hidden', !on || S.open);
  if(!on && S.open) closeChat();
  const z = currentZone();
  if(z.id !== S.lastZoneId){
    S.lastZoneId = z.id;
    const zt = $('chatZoneTab'); if(zt) zt.textContent = z.name;
    const here = $('chatHere'); if(here) here.textContent = '📍 내 위치: ' + z.name;
    if(S.open && S.tab === 'zone') renderList(true);
  }
  if(!on) hideTicker();
}

/* ---------- 시작 ---------- */
function init(){
  S.nick = loadNick();
  S.uid = loadUid();
  S.termsAccepted = readTermsAccepted();
  const bl = lsGet('blocked', []);
  S.blocked = Array.isArray(bl) ? bl.filter((x)=>typeof x === 'string').slice(0, 50) : [];
  const rp = lsGet('reports', {});
  S.reports = (rp && typeof rp === 'object' && !Array.isArray(rp)) ? rp : {};

  const saved = lsGet('msgs', []);
  if(Array.isArray(saved)){
    for(const raw of saved){
      const m = normalizeMsg(raw, {});
      if(m && !S.seen[m.id]){ S.seen[m.id] = true; S.messages.push(m); }
    }
    S.messages.sort((a,b)=> a.ts - b.ts);
  }
  if(!LIVE && !S.messages.length) seedDemo();

  bindUI();
  updateHeader();
  if(LIVE){ setStatus(S.retry > 0 ? 'reconnecting' : 'connecting'); liveConnect(); }
  else { setStatus('demo'); scheduleNpc(); }
  setInterval(sync, 350);
  sync();
}

/* ---------- 공개 훅 (디버그/테스트) ---------- */
SR.Chat = {
  state: S,
  live: LIVE,
  channel: CHANNEL,
  zones: ZONES,
  open: openChat,
  close: closeChat,
  send: sendMessage,
  setTab: (t)=>{ S.tab = t === 'zone' ? 'zone' : 'all';
    for(const el of document.querySelectorAll('.chat-tab')){
      const on = el.dataset.tab === S.tab; el.classList.toggle('on', on); el.setAttribute('aria-selected', on ? 'true' : 'false');
    }
    if(S.tab === 'all'){ const ta = $('chatTabAll'); if(ta) ta.classList.remove('has-new'); }
    renderList(true);
  },
  currentZone: currentZone,
  debugNpc: (instant)=>{ runNpcExchange(instant !== false); },
  render: ()=>renderList(true),
  filterOutgoing: filterOutgoing,
  filterNick: filterNick,
  getStatus: ()=>S.status,
  terms: {accepted: ()=>!!S.termsAccepted, accept: acceptTerms, open: openTermsModal, key: TERMS_KEY},
  report: reportMsg
};

if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();

})();
