/* ===== dating.js — 서울 배달 라이더 3D · v31 P0 💘 로테이션 소개팅 (실제 동시접속 전용 남3 · 여3 · 봇 0) =====
 *  - 실제 접속 중인 라이더 남 3 · 여 3이 모여야만 시작 (AI 봇 · 가짜 자리 채우기 0)
 *  - Supabase Realtime(chat-config.js 공유) broadcast + presence만 사용 · SQL 0 · 과금 0 · 저장 0
 *  - 채널 분리: 로비 / 방(6명) / 페어 2인(1:1 채팅·리액션) / 비밀 투표 2인(투표자+호스트)
 *  - 60초 × 3라운드 로테이션(M_i ↔ F_(i+r) mod 3 · 중복 0 · 누락 0) → 비밀 메모 → 최종 1명 선택 → 쌍방 매칭
 *  - 1:1 3D 카페 씬: 별도 THREE.Scene(도시 씬 드로우콜 영향 0) · 헬멧 벗은 헤어(setHeadHair) · 좌식 2인 · 클로즈업 카메라
 */
(function(){
'use strict';
const SR = window.SR; if(!SR) return;
const $ = id => document.getElementById(id);
const D = SR.DATA || {}, DT = D.dating;
if(!DT) return;

const A = SR.Actors || {};
const clamp = (v,a,b)=> Math.max(a, Math.min(b, v));
const esc = (s)=> String(s == null ? '' : s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mmss = (s)=> SR.U && SR.U.mmss ? SR.U.mmss(s) : ('0:' + String(Math.max(0,Math.ceil(s))).padStart(2,'0'));
const sfx = (n)=>{ try{ SR.Audio && SR.Audio.sfx && SR.Audio.sfx(n); }catch(e){} };
const haptic = (ms)=>{ try{ SR.Native && SR.Native.haptic && SR.Native.haptic(ms || 12); }catch(e){} };
const toast = (m, k, ms)=>{ try{ SR.debug && SR.debug.toast && SR.debug.toast(m, k || '', ms || 2400); }catch(e){} };

/* ---------- Supabase Realtime 설정 (chat-config.js 그대로 · 수정 0) ---------- */
const CFG = window.SR3D_CHAT_CONFIG || {};
const CFG_URL = String(CFG.supabaseUrl || '').trim().replace(/\/+$/, '');
const CFG_KEY = String(CFG.supabaseAnonKey || '').trim();
const LIVE = /^https?:\/\//i.test(CFG_URL) && CFG_KEY.length > 0;
const TP = DT.topics;
const LOBBY = 'realtime:' + TP.lobby;
const roomTopic = (id)=> 'realtime:' + TP.room + id;
const pairTopicOf = (id, r, k)=> roomTopic(id) + '-r' + r + '-p' + k;
const ballotTopicOf = (id, uid)=> 'realtime:' + TP.ballot + id + '-' + uid;
const afterTopicOf = (pid)=> 'realtime:' + TP.after + pid;
function pairHashOf(a, b){ const s = [String(a || ''), String(b || '')].sort().join('|'); return hashStr('after|' + s).toString(36).padStart(7, '0'); }

/* ---------- 신원 (기존 채팅과 동일 uid · nick) ---------- */
function myUid(){
  const C = SR.Chat && SR.Chat.state;
  if(C && typeof C.uid === 'string' && C.uid.length >= 8) return C.uid;
  try{ const v = JSON.parse(localStorage.getItem('sr3d.chat.uid') || 'null'); if(typeof v === 'string' && v.length >= 8) return v; }catch(e){}
  return 'u' + Math.random().toString(36).slice(2, 12);
}
function myNick(){
  const C = SR.Chat && SR.Chat.state;
  if(C && typeof C.nick === 'string' && C.nick.length >= 2) return C.nick;
  const p = st && st.profile;
  if(p && p.nick) return p.nick;
  try{ const v = JSON.parse(localStorage.getItem('sr3d.chat.nick') || 'null'); if(typeof v === 'string' && v.length >= 2) return v; }catch(e){}
  return '라이더' + String(1000 + (Math.abs(hashStr(myUid())) % 9000));
}
function hashStr(s){
  let h = 2166136261 >>> 0;
  s = String(s || '');
  for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
function rndRoomId(){
  const abc = 'abcdefghijklmnopqrstuvwxyz0123456789'; let out = '';
  try{ const a = new Uint8Array(12); crypto.getRandomValues(a); for(let i = 0; i < 12; i++) out += abc[a[i] % 36]; }
  catch(e){ for(let i = 0; i < 12; i++) out += abc[Math.floor(Math.random() * 36)]; }
  return out;
}
/* 후보 6명(uid 정렬 목록)에서 결정론적 방 ID — room_open 브로드캐스트 유실 시에도 모든 후보가 같은 방으로 자율 입장 */
function detRoomId(sortedUids){
  const s = sortedUids.join('|');
  const a = hashStr('r|' + s).toString(36).padStart(7, '0');
  const b = hashStr('s|' + s).toString(36).padStart(7, '0');
  return (a + b).slice(0, 12);
}
function newMsgId(){ return 'm' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); }
function realToday(){ const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

/* ====================================================================
 *  v61 — 💎 공용 다이아 지갑 단일화 (단일 원천 = main.js G.gems · 공용 창구 SR.gems)
 *  · 소개팅·피팅룸·옷장·선물·연장 모두 메인 HUD 와 같은 지갑(G.gems)을 읽고 쓴다.
 *  · sr3d.wallet 은 일일 출석·광고 횟수·이벤트 로그만 보관하는 기록부가 된다. 잔액(W.bal)은 항상 0.
 *  · v31 P2 레거시 잔액(W.bal > 0 · 미이관)은 로드 시 딱 1회 G.gems 로 합산 후 migratedToMain:true (새로고침 이중 합산 0)
 *  · 일일 무료 출석 💎10 · 보상형 광고 테스트 3초 시뮬 💎10(하루 3회) · 실제 결제/과금 0
 * ==================================================================== */
const WD = Object.assign({ v:1, initGrant:30, dailyFree:10, adReward:10, adMaxPerDay:3, adSec:3 }, (DT && DT.wallet) || {});
const W = { v:1, bal:0, init:false, migratedToMain:false, dailyDay:'', adDay:'', adCount:0, extendAdDay:'', events:{}, log:[], updatedAt:0 };
const fmtG = (n)=> (SR.U && SR.U.fmt) ? SR.U.fmt(Math.max(0, Math.floor(Number(n) || 0))) : String(Math.max(0, Math.floor(Number(n) || 0)));
/* ---------- v72 💎 지갑 잔액 변화 피드백 — 짧은 골드 팝 + +N💎 미니 플래시 ---------- */
let gemPrevBal = null, gemPending = null;
function gemFlashText(delta){ const n = Math.max(0, Math.floor(Math.abs(Number(delta) || 0))); return (delta < 0 ? '−' : '+') + fmtG(n) + '💎'; }
function setGemText(el, txt){
  if(!el) return;
  const lab = el.querySelector('.dt-gem-txt');
  if(lab){ lab.textContent = txt; return; }
  const fl = el.querySelector('.dt-gem-flash');
  el.textContent = txt;
  if(fl) el.appendChild(fl);
}
function gemPop(el, delta){
  if(!el || !Number(delta)) return;
  if(el.classList && !el.classList.contains('dt-gem-badge')) el.classList.add('dt-gem-badge');
  if(el.classList) el.classList.remove('is-pop');
  const old = el.querySelector('.dt-gem-flash'); if(old) old.parentNode.removeChild(old);
  try{ void el.offsetWidth; }catch(e){}   // 리스타트용 리플로우(짧은 간격 연속 보상도 재생)
  if(el.classList) el.classList.add('is-pop');
  try{ el.setAttribute('data-gem-delta', String(Math.floor(Number(delta) || 0))); }catch(e){}
  const fl = document.createElement('span');
  fl.className = 'dt-gem-flash' + (delta < 0 ? ' minus' : ' plus');
  fl.setAttribute('aria-hidden', 'true');
  fl.textContent = gemFlashText(delta);
  el.appendChild(fl);
  clearTimeout(el._gemPopTo);
  el._gemPopTo = setTimeout(()=>{ try{ el.classList.remove('is-pop'); if(fl.parentNode) fl.parentNode.removeChild(fl); }catch(e){} }, 760);
}
function gemPopAll(delta){
  const seen = [];
  const add = (el)=>{ if(el && seen.indexOf(el) < 0){ seen.push(el); gemPop(el, delta); } };
  document.querySelectorAll('#datingWrap .dt-gem-badge, #datingWrap [data-dt=walletOpen]').forEach(add);
  const fb = $('fitBal'); if(fb) add(fb);
}
function gemsApi(){ return (window.SR && SR.gems) ? SR.gems : null; }
function wBal(){ const g = gemsApi(); if(g) return g.get(); const G = window.SR && SR.G; return (G && Number(G.gems)) || 0; }
function wAdd(n, reason){ const g = gemsApi(); if(g) return g.add(n, reason || 'dating'); const G = window.SR && SR.G; if(G){ G.gems = Math.max(0, (Number(G.gems) || 0) + Math.floor(Number(n) || 0)); if(SR.debug && SR.debug.updateHUD) SR.debug.updateHUD(); } return wBal(); }
function wSpend(n, reason){ const g = gemsApi(); if(g) return g.spend(n, reason || 'dating'); const G = window.SR && SR.G; const v = Math.floor(Number(n) || 0); if(!G || (Number(G.gems) || 0) < v) return false; G.gems -= v; if(SR.debug && SR.debug.updateHUD) SR.debug.updateHUD(); return true; }
function wSet(n, reason){ const g = gemsApi(); if(g) return g.set(n, reason || 'dating'); const G = window.SR && SR.G; if(G){ G.gems = Math.max(0, Math.floor(Number(n) || 0)); if(SR.debug && SR.debug.updateHUD) SR.debug.updateHUD(); } return wBal(); }
function wEvents0(){ return { init_grant:0, daily_claim:0, wallet_ad_reward:0, reward_ad_test:0, gift_sent:0, gift_received:0, extend_used:0, extend_ad:0, extend_gems:0, migrate_to_main:0, avatar_buy:0 }; }
function wNorm(raw){
  const o = { v:1, bal:0, init:false, migratedToMain:false, dailyDay:'', adDay:'', adCount:0, extendAdDay:'', events:wEvents0(), log:[], updatedAt:0 };
  if(raw && typeof raw === 'object' && Number(raw.v) === 1){
    o.bal = Math.max(0, Math.floor(Number(raw.bal) || 0));
    o.init = raw.init === true;
    o.migratedToMain = raw.migratedToMain === true;
    o.dailyDay = String(raw.dailyDay || '');
    o.adDay = String(raw.adDay || '');
    o.adCount = Math.max(0, Math.min(999, Math.floor(Number(raw.adCount) || 0)));
    o.extendAdDay = String(raw.extendAdDay || '');
    const ev = Object.assign(wEvents0(), raw.events || {});
    for(const k in ev) ev[k] = Math.max(0, Math.floor(Number(ev[k]) || 0));
    o.events = ev;
    o.log = Array.isArray(raw.log) ? raw.log.slice(-40) : [];
    o.updatedAt = Number(raw.updatedAt) || 0;
  }
  return o;
}
function saveW(){ W.updatedAt = Date.now(); try{ SR.store.set('wallet', W); }catch(e){} }
function wPushLog(type, amt, ref){ W.log = (W.log || []).concat([{ t: Date.now(), type: type, amt: Number(amt) || 0, ref: ref || '' }]).slice(-40); }
function wlog(type, amt, ref){ W.events[type] = (W.events[type] || 0) + 1; wPushLog(type, amt, ref); saveW(); }
function loadW(){
  let raw = null; try{ raw = SR.store.get('wallet', null); }catch(e){}
  Object.assign(W, wNorm(raw));
  let ch = false;
  /* v61 — 레거시 테스트 지갑 잔액(W.bal) → 메인 공용 지갑(G.gems) 안전 1회 이관. migratedToMain 이후 재합산 0 */
  if(!W.migratedToMain){
    const legacy = Math.max(0, Math.floor(Number(W.bal) || 0));
    W.migratedToMain = true; W.bal = 0; W.init = true;
    if(legacy > 0){
      wAdd(legacy, 'wallet_migrate');
      W.events.migrate_to_main = (W.events.migrate_to_main || 0) + 1;
      wPushLog('migrate_to_main', legacy, 'gems');
    }
    ch = true;
  }
  if(W.bal !== 0){ W.bal = 0; ch = true; }   // 단일 원천 = G.gems — W.bal 은 항상 0
  const today = realToday();
  if(W.adDay !== today){ W.adDay = today; W.adCount = 0; ch = true; }
  if(ch) saveW();
}
function wDailyDone(){ return W.dailyDay === realToday(); }
function wAdUsed(){ return W.adDay === realToday() ? (W.adCount || 0) : 0; }
function wAdLeft(){ return Math.max(0, WD.adMaxPerDay - wAdUsed()); }
function wAdDayRoll(){ const today = realToday(); if(W.adDay !== today){ W.adDay = today; W.adCount = 0; saveW(); } }
function walletBadgeHtml(){
  const cur = wBal();
  return '<button class="dt-wallet-badge dt-gem-badge" type="button" data-dt="walletOpen" aria-label="내 다이아(공용) · 보유 ' + fmtG(cur) + '"><span class="dt-gem-txt">💎 ' + fmtG(cur) + '</span></button>';
}
function updateWalletBadges(){
  const cur = wBal(), txt = '💎 ' + fmtG(cur);
  let delta = 0;
  if(gemPrevBal != null && cur !== gemPrevBal) delta = cur - gemPrevBal;
  gemPrevBal = cur;
  const nodes = document.querySelectorAll('#datingWrap [data-dt=walletOpen]');
  for(const el of nodes){ setGemText(el, txt); el.setAttribute('aria-label', '내 다이아(공용) · 보유 ' + fmtG(cur)); }
  const gb = $('dtGiftBal'); if(gb) setGemText(gb, txt);
  const wb = $('dtWalletBal'); if(wb) setGemText(wb, txt);
  const fb = document.querySelector('#fitBal b'); if(fb) fb.textContent = fmtG(cur);
  if(delta){
    let reason = '';
    try{ const l = SR.gems && SR.gems.log; const x = l && l[l.length - 1]; reason = (x && x.reason) || ''; }catch(e){}
    gemPending = {delta:delta, at:Date.now(), reason:reason};
    gemPopAll(delta);
  }
}
/* v61 — 부족 모달에서 메인 HUD 의 💎 다이아 상점으로 막힘 없이 이동
   · 피팅룸(게임 화면): 피팅룸만 닫고 바로 상점 시트를 연다
   · 소개팅 로비/대기실: 소개팅 오버레이를 닫고 상점을 연다
   · 라운드·애프터 진행 중: 소개팅은 유지한 체 상점 시트를 위 레이어(dt-gemshop)로 띄운다 */
function jumpGemShop(){
  try{
    if(FIT.open){
      const from = FIT.from;
      fitClose();
      if(from === 'dating' && st.open) closeDating();
    } else if(st.open){
      if(st.modal) closeModal();
      if(st.screen === 'lobby' || st.screen === 'waitroom' || st.screen === 'wardrobe') closeDating();
      else document.body.classList.add('dt-gemshop');
    }
    if(SR.debug && SR.debug.openGemShop) SR.debug.openGemShop();
    return true;
  }catch(e){ return false; }
}
/* v73 — 📺 보상형 광고 3칸 도트 게이지(○○○ 0/3 → ●○○ 1/3 → ●●○ 2/3 → ●●● 3/3 · 사용 횟수 기준 · 남은 횟수는 aria/문구로 함께 안내) */
function adGaugeInfo(used, max){
  const n = Math.max(1, Math.floor(Number(max) || WD.adMaxPerDay || 3));
  const u = Math.max(0, Math.min(n, Math.floor(Number(used) || 0)));
  let dots = '';
  for(let i = 0; i < n; i++) dots += (i < u ? '●' : '○');
  return {n:n, u:u, left:n - u, dots:dots};
}
function adGaugeHtml(used, max){
  const g = adGaugeInfo(used, max);
  let cells = '';
  for(let i = 0; i < g.n; i++) cells += '<i class="' + (i < g.u ? 'on' : 'off') + '" aria-hidden="true">' + (i < g.u ? '●' : '○') + '</i>';
  return '<span class="dt-ad-gauge" data-ad-gauge="1" data-used="' + g.u + '" data-max="' + g.n + '" data-left="' + g.left + '" role="img" aria-label="오늘 보상형 광고 ' + g.u + '/' + g.n + '회 사용, ' + g.left + '회 남음">' + cells + '</span> <b class="dt-ad-gauge-n" aria-hidden="true">' + g.u + '/' + g.n + '</b>';
}
/* v75 — 지갑 시트 HTML 빌더: dtModalPop() 복원 시 최신 공용 잔액(SR.gems.get())·광고 게이지로 다시 그린다 */
function walletSheetHtml(){
  wAdDayRoll();
  const daily = wDailyDone(), used = wAdUsed(), left = wAdLeft(), ev = W.events || {}, cur = wBal();
  let h = '<div class="dt-modal-t">💎 내 다이아 (공용)</div>';
  h += '<div class="dt-testbadge">' + esc(DT.copy.walletBadge) + '</div>';
  h += '<div class="dt-wallet-bal"><span>보유 다이아</span><b id="dtWalletBal" class="dt-gem-badge"><span class="dt-gem-txt">💎 ' + fmtG(cur) + '</span></b></div>';
  h += '<div class="dt-wallet-note">' + esc(DT.copy.walletNote) + '</div>';
  h += '<button class="dt-mrow' + (daily ? ' done' : '') + '" type="button" data-dt="walletDaily"' + (daily ? ' disabled' : '') + '>📅 오늘의 무료 출석 · 💎 ' + WD.dailyFree + (daily ? ' <i>오늘 완료 · 내일 또</i>' : ' 받기 <i>하루 1회</i>') + '</button>';
  h += '<button class="dt-mrow dt-ad-row" type="button" data-dt="walletAd"' + (left <= 0 ? ' disabled' : '') + ' aria-label="📺 보상형 광고(테스트) 3초 보고 💎 ' + WD.adReward + ' 받기 · 오늘 ' + used + '/' + WD.adMaxPerDay + '회 사용 · ' + (left <= 0 ? '오늘 완료, 내일 다시' : '남은 ' + left + '회') + '">'
    + '<span class="dt-ad-row-t">📺 보상형 광고(테스트) 3초 보고 💎 ' + WD.adReward + ' 받기</span>'
    + '<span class="dt-ad-row-b">' + adGaugeHtml(used, WD.adMaxPerDay) + '<i>오늘 ' + used + '/' + WD.adMaxPerDay + (left <= 0 ? ' · 내일 다시' : ' · 남은 ' + left + '회') + '</i></span></button>';
  h += '<div class="dt-wallet-sub">실제 광고·과금 아님 · ' + WD.adSec + '초 카운트다운 테스트 모달 · 하루 ' + WD.adMaxPerDay + '회까지</div>';
  h += '<div class="dt-wallet-stats">🧪 테스트 로그 · 선물 ' + (ev.gift_sent || 0) + ' · 연장 ' + (ev.extend_used || 0) + ' · 광고 ' + (ev.reward_ad_test || 0) + ' · 출석 ' + (ev.daily_claim || 0) + '</div>';
  /* v62 — 지갑 시트 안에서도 바로 메인 💎 다이아 상점으로 (부족 모달 밖에서도 막힘 0) */
  h += '<button class="dt-mrow shop" type="button" data-dt="openGemShop" id="dtWalletShop">💎 다이아 상점 열기 <i>메인 공용 지갑 · 테스트 결제 없음</i></button>';
  h += '<button class="dt-mrow ghost" type="button" data-dt="closeModal">닫기</button>';
  return h;
}
function openWalletSheet(){
  if(gemPrevBal == null) gemPrevBal = wBal();   // v72 — 첫 보상 전 기준 잔액 확보
  openModal(walletSheetHtml(), {key:'wallet', label:'지갑 시트', rebuild: walletSheetHtml});
  /* v72 — 보상 직후 새로 그린 지갑 시트 잔액에도 같은 팝·미니 플래시를 이어서 재생 */
  const wb = $('dtWalletBal');
  if(wb && gemPending && (Date.now() - gemPending.at) < 1500) gemPop(wb, gemPending.delta);
}
function walletClaimDaily(){
  if(wDailyDone()){ toast('📅 오늘 출석 보상은 이미 받았어요 — 내일 또 받을 수 있어요', '', 2200); return; }
  W.dailyDay = realToday();
  wAdd(WD.dailyFree, 'dating_daily');
  W.events.daily_claim = (W.events.daily_claim || 0) + 1; wPushLog('daily_claim', WD.dailyFree, 'daily'); saveW();
  sfx('coin');
  toast('📅 출석 보상 💎 +' + WD.dailyFree + ' 지급! (보유 💎 ' + fmtG(wBal()) + ')', 'gold', 2400);
  openWalletSheet();
}
/* ====================================================================
 *  v31 P4 — 고퀄 2.5D 아바타 24종(v63 신규 코디 7종 포함) · 성형 초상화 6종 · 꾸미기/옷장 · 💎 다이아 샵 (sr3d.avatar v1)
 *  · 기본(female_base·male_base) 0💎 · 헤어 30💎 · 코디 40~90💎 (D.avatarShop)
 *  · 구매는 메인 공용 지갑(G.gems · SR.gems.spend) 차감(실제 결제 0) · 중복 차감 0
 *  · 착용 시 equipped[gender] 저장 + 와인바 라운지 lounge_pos.avatarId 브로드캐스트
 * ==================================================================== */
const AVSHOP = (D && D.avatarShop) || { items: [], default: { f:'female_base', m:'male_base' } };
/* v38 — SR.Avatar(actors.js)와 같은 sr3d.avatar 상태 객체 공유 (거리 라이더·실내 도보·옷장 즉시 반영) */
const AV = (window.SR && SR.Avatar && SR.Avatar.state) ? SR.Avatar.state : { v:1, owned:[], equipped:{ f:'', m:'' }, updatedAt:0 };
function avShopItems(){ return Array.isArray(AVSHOP.items) ? AVSHOP.items : []; }
function avShopItem(id){ const a = avShopItems(); for(let i = 0; i < a.length; i++){ if(a[i].id === id) return a[i]; } return null; }
function avDefaultId(g){ g = g === 'f' ? 'f' : 'm'; return (AVSHOP['default'] && AVSHOP['default'][g]) || (g === 'f' ? 'female_base' : 'male_base'); }
function avFileUrl(id){ const it = avShopItem(id); return it ? ('assets/avatars/' + it.file) : ''; }
function avItemByUrl(url){ const s = String(url || ''); if(!s) return null; const a = avShopItems(); for(let i = 0; i < a.length; i++){ if(s.slice(-a[i].file.length) === a[i].file) return a[i]; } return null; }
/* v31 P5 — 고퀄 아바타 썸네일(비율 유지 · 얼굴 안 잘림: object-fit:cover + object-position:top center)
   avatarId가 없거나 잘못되면 성별 기본(female_base/male_base)으로 폴백 */
function avThumbUrl(id, g){ const it = avShopItem(id) || avShopItem(avDefaultId(g)); return it ? ('assets/avatars/' + it.file) : ''; }
/* v65 — 내 아바타 썸네일은 [현재 착용 옷 이미지 + 성형 얼굴 패치 레이어] 합성 · 상대 썸네일은 옷 아바타 그대로
   v63 초상화 통째 교체(옷·헤어까지 바뀌던 문제) 폐지 → 옷·헤어는 그대로, 얼굴(패치)만 독립 합성 */
function avMeThumbInfo(g){
  g = g === 'm' ? 'm' : 'f';
  const f = (typeof faceFor === 'function') ? faceFor(g) : null;
  const it = avShopItem(myAvatarId()) || avShopItem(avDefaultId(g));
  const url = it ? ('assets/avatars/' + it.file) : '';
  const hasPatch = !!(f && f.patch);
  return { url, item:it, face:hasPatch ? f : null, patchUrl:hasPatch ? ('assets/avatars/' + f.patch) : '', lipsUrl:(hasPatch && f.lips) ? ('assets/avatars/' + f.lips) : '' };
}
/* v65 — .dt-avth.fc 안의 작은 캔버스를 object-fit:cover(top center)와 동일하게 맞춰 얼굴 패치 정합 유지 */
const FC_RO = (typeof ResizeObserver !== 'undefined') ? new ResizeObserver((ents)=>{
  for(const e of ents){ const box = e.target; if(box && box.querySelectorAll) box.querySelectorAll('.fc-stage').forEach(st=>fcFitStage(st)); }
}) : null;
function fcFitStage(st){
  if(!st || !st.parentNode) return;
  const box = st.parentNode, w = box.clientWidth, h = box.clientHeight;
  if(!w || !h) return;
  const g = st.getAttribute('data-g') === 'm' ? 'm' : 'f';
  const base = (typeof FIT_PATCH_BASE !== 'undefined') ? FIT_PATCH_BASE[g] : { w:g==='m'?276:540, h:720 };
  const k = Math.max(w / base.w, h / base.h), sw = base.w * k, sh = base.h * k;
  st.style.width = sw.toFixed(2) + 'px';
  st.style.height = sh.toFixed(2) + 'px';
  st.style.left = ((w - sw) / 2).toFixed(2) + 'px';
  st.style.top = '0px';
  st.setAttribute('data-box', w + 'x' + h);
}
function hydrateFaceComps(root){
  const scope = root && root.querySelectorAll ? root : document;
  scope.querySelectorAll('.dt-avth.fc').forEach(box=>{
    const st = box.querySelector('.fc-stage'); if(!st) return;
    if(FC_RO && !st.__fcObs){ FC_RO.observe(box); st.__fcObs = 1; }
    fcFitStage(st);
  });
}
if(typeof MutationObserver !== 'undefined'){
  try{
    new MutationObserver(muts=>{
      for(const m of muts){
        for(const n of m.addedNodes){
          if(!n || n.nodeType !== 1) continue;
          if(n.classList && n.classList.contains('dt-avth') && n.classList.contains('fc')) hydrateFaceComps(n.parentNode || n);
          else if(n.querySelectorAll && n.querySelectorAll('.dt-avth.fc').length) hydrateFaceComps(n);
        }
      }
    }).observe(document.body, { childList:true, subtree:true });
  }catch(e){}
}
function avThumbHtml(id, g, cls, alt, imgId, own){
  if(own){
    const og = (typeof myGender === 'function') ? myGender() : (g === 'm' ? 'm' : 'f');
    const mi = avMeThumbInfo(og);
    if(mi.face && mi.patchUrl){
      const oid = mi.item ? mi.item.id : avDefaultId(og);
      const pv = facePatchVals(oid, og, mi.face);
      const tintS = pv.tint ? ('filter:url(#' + esc(pv.tint) + ');') : '';
      const rotS = pv.rot ? ('transform:rotate(' + pv.rot + 'deg);transform-origin:' + pv.ox + '% ' + pv.oy + '%;') : '';
      return '<span class="dt-avth facecomp fc' + (cls ? ' ' + cls : '') + '" data-face="' + esc(mi.face.id) + '" data-outfit="' + esc(oid) + '" data-g="' + og + '">' +
        '<span class="fc-stage" data-g="' + og + '">' +
          '<img class="fc-base"' + (imgId ? ' id="' + esc(imgId) + '"' : '') + ' src="' + esc(mi.url) + '" alt="' + esc(alt || '') + '" draggable="false" data-face="' + esc(mi.face.id) + '" data-outfit="' + esc(oid) + '">' +
          '<img class="fc-face" src="' + esc(mi.patchUrl) + '" alt="" draggable="false" data-face="' + esc(mi.face.id) + '" style="left:' + pv.left + '%;top:' + pv.top + '%;width:' + pv.width + '%;height:' + pv.height + '%;' + tintS + rotS + '">' +
          (mi.lipsUrl ? '<img class="fc-lips" src="' + esc(mi.lipsUrl) + '" alt="" draggable="false" data-face="' + esc(mi.face.id) + '" style="left:' + pv.lleft + '%;top:' + pv.ltop + '%;width:' + pv.lwidth + '%;height:' + pv.lheight + '%;' + tintS + '">' : '') +
        '</span></span>';
    }
  }
  const it = avShopItem(id) || avShopItem(avDefaultId(g));
  return '<span class="dt-avth' + (cls ? ' ' + cls : '') + '"><img' + (imgId ? ' id="' + esc(imgId) + '"' : '') + ' src="' + esc(it ? ('assets/avatars/' + it.file) : '') + '" alt="' + esc(alt || '') + '" draggable="false"></span>';
}
function avOwned(id){ return AV.owned.indexOf(id) >= 0; }
/* v64 — 3D 의상 GLB 스왑: 코디 중 SR.Avatar3D.OUTFIT_FILES에 등록된(GLBo 있는) 아이템이면 그 id, 아니면 ''
   v68 — 남성 코디(male_outfit_navy_suit)까지 허용: OUTFIT_GENDER 성별 == 아이템 성별 일 때만 */
function avOutfitOf(id){
  try{
    const it = avShopItem(id); if(!it) return '';
    if(!(window.SR && SR.Avatar3D && SR.Avatar3D.outfitFile && SR.Avatar3D.outfitFile(id))) return '';
    const eg = (SR.Avatar3D.OUTFIT_GENDER && SR.Avatar3D.OUTFIT_GENDER[id]) || 'f';
    return (eg === it.g) ? id : '';
  }catch(e){ return ''; }
}
function fitHas3D(it){ return !!(it && avOutfitOf(it.id)); }
function avEquippedId(g){
  g = g === 'f' ? 'f' : 'm';
  const it = avShopItem(AV.equipped && AV.equipped[g]);
  if(it && it.g === g && avOwned(it.id)) return it.id;
  return avDefaultId(g);
}
function myAvatarId(){ return avEquippedId(myGender()); }
function avNorm(raw){
  const o = { v:1, owned:[], equipped:{ f:'', m:'' }, updatedAt:0 };
  const add = (id)=>{ const it = avShopItem(id); if(it && o.owned.indexOf(id) < 0) o.owned.push(id); };
  add(avDefaultId('f')); add(avDefaultId('m'));
  if(raw && typeof raw === 'object' && Number(raw.v) === 1){
    if(Array.isArray(raw.owned)) for(const id of raw.owned) add(id);
    const eq = raw.equipped || {};
    for(const g of ['f', 'm']){
      const it = avShopItem(eq[g]);
      if(it && it.g === g && o.owned.indexOf(it.id) >= 0) o.equipped[g] = it.id;
    }
    o.updatedAt = Number(raw.updatedAt) || 0;
  }
  if(!o.equipped.f) o.equipped.f = avDefaultId('f');
  if(!o.equipped.m) o.equipped.m = avDefaultId('m');
  return o;
}
function loadAV(){
  if(window.SR && SR.Avatar && SR.Avatar.load){ SR.Avatar.load(); return; }
  let raw = null; try{ raw = SR.store.get('avatar', null); }catch(e){} Object.assign(AV, avNorm(raw));
}
function saveAV(){ AV.updatedAt = Date.now(); try{ SR.store.set('avatar', AV); }catch(e){} }
/* 아바타 스프라이트 배치 — 캔버스 종횡비 그대로 유지(찌그러짐 0) · 발끝 y=0 정렬 · 보이는 키 targetH 통일 */
function avSpriteDims(g, targetH){
  if(window.SR && SR.Avatar && SR.Avatar.dims) return SR.Avatar.dims(g === 'f' ? 'f' : 'm', targetH);   // v38 공용 SR.Avatar 치수
  const cv = (AVSHOP.canvas && AVSHOP.canvas[g === 'm' ? 'm' : 'f']) || (g === 'm' ? { w:276, h:720, headTopY:6, feetY:712 } : { w:540, h:720, headTopY:66, feetY:692 });
  const figH = Math.max(1, cv.feetY - cv.headTopY);
  const sh = targetH * cv.h / figH;
  const sw = sh * cv.w / cv.h;
  const bottom = -(cv.h - cv.feetY) / cv.h * sh;
  return { w: sw, h: sh, cy: bottom + sh / 2, top: bottom + sh, bottom: bottom };
}
/* 공용 아바타 텍스처 캐시(같은 파일 1회 로드 · sRGB · 밉맵 off) — v38 SR.Avatar 캐시와 공유 */
const AVTEX = {};
function avGetTex(url, cb){
  if(window.SR && SR.Avatar && SR.Avatar.getTex){ SR.Avatar.getTex(url, cb); return; }
  if(!url || !window.THREE) return;
  let e = AVTEX[url];
  if(!e){
    e = AVTEX[url] = { tex:null, failed:false, cbs:[] };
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

/* ---------- 보상형 광고 테스트 모달 (3초 카운트다운 · 실제 광고/과금 0) ---------- */
function openAdTestModal(returnTo){
  const ret = returnTo || 'wallet';
  if(ret !== 'extend' && isAdminPreview()){ /* 미리보기에서도 로컬 지갑 테스트는 허용 */ }
  if(ret !== 'extend' && wAdLeft() <= 0){ toast('📺 오늘 광고 보상은 ' + WD.adMaxPerDay + '회 모두 받았어요 — 내일 다시', 'warn', 2400); return; }
  const h = '<div class="dt-modal-t">📺 보상형 광고 테스트</div>' +
    '<div class="dt-ad-badge">🧪 실제 과금 없음 · 테스트 보상</div>' +
    '<div class="dt-ad-ico">📺</div>' +
    '<div class="dt-ad-count" id="dtAdCd">' + WD.adSec + '</div>' +
    '<div class="dt-ad-prog"><i id="dtAdProg"></i></div>' +
    '<div class="dt-ad-note">' + WD.adSec + '초 카운트다운이 끝나면 💎 ' + WD.adReward + ' 테스트 보상이 지급돼요<br>실제 광고·과금 아님 · 닫으면 보상 없어요 (Esc)</div>' +
    '<button class="dt-mrow ghost" type="button" data-dt="adCancel">✕ 중도 닫기 (보상 없음)</button>';
  openModal(h, {key:'ad', label:'3초 광고 테스트', nested:true});
  /* v73 — 모달 접근성: role=dialog · aria-modal=true · 포커스 가능 · Esc 닫기(보상 미지급 · 횟수 미차감) */
  const card = dtModal ? dtModal.querySelector('.dt-modal-card') : null;
  if(card){ card.id = 'dtAdDialog'; card.classList.add('dt-ad-dialog'); card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-label', '📺 보상형 광고 테스트 ' + WD.adSec + '초 카운트다운'); card.setAttribute('tabindex', '-1'); }
  st.adTest = { returnTo: ret, startedAt: Date.now() };
  try{ if(card) card.focus({preventScroll:true}); }catch(e){}
  sfx('tap');
}
/* v73 — 광고 테스트 중도 닫기(버튼 · Esc 공용) — 보상 미지급 · 횟수(adCount) 미차감
   v75 — 직전 스택 부모 모달(예: 선물 → 다이아 부족 → 광고)이 있으면 그 모달로 정확히 1단계 pop
     (dtModalPop → dtModalRender 가 rebuild 로 최신 잔액·광고 게이지를 다시 그린다). 부모가 없을 때만 returnTo 루트 시트로 폴백 */
function cancelAdTest(){
  if(!st.adTest) return false;
  const ret = st.adTest.returnTo || '';
  st.adTest = null;
  toast('광고를 끝까지 보지 않아 보상이 없어요', 'warn', 2200);
  const s = dtModalStack();
  if(s.length >= 2 && s[s.length - 1].key === 'ad'){ dtModalPop(); return true; }
  if(ret === 'gift') openGiftSheet(); else if(ret === 'extend') openExtendSheet(); else if(ret === 'wardrobe'){ closeModal(); if(st.screen === 'wardrobe') renderWardrobe(); else openWalletSheet(); } else openWalletSheet();
  return true;
}
/* v74 — Esc 키: 열린 소개팅 모달을 스택 순서대로 1회당 최상단 1개만 닫기
   · 3초 광고 테스트 모달 → 보상 없이 중도 닫기(cancelAdTest → 직전 부모 모달 복귀 · 보상 0 · 횟수 0)
   · 지갑 시트 · 선물 시트 · 애프터 연장 모달 · 지난 매칭 삭제 확인 모달 · 더보기/신고 모달 등 → 최상단 pop
     (이전 모달이 있으면 rebuild/최신 값으로 복원, 없으면 closeModal)
   · v75 — 👗 피팅룸 #fitModal(구매/부족) 과 🍷 와인바 라운지 한마디 프리셋 시트(#dtLbSheet)도 Esc 1회로 닫기 통일
   · window capture listener 로 처리하고 전파를 차단해 메인 게임 시트(document keydown)가 함께 닫히지 않게 한다
   · 열린 모달·시트가 없으면 키 동작 불변(그대로 통과) */
function dtOnKeyDown(e){
  if(!e || e.key !== 'Escape') return;
  /* v75 — 피팅룸 확인/구매/부족 모달: 게임·백화점·소개팅 어디서 열렸든 Esc 1회로 이 모달만 닫는다(피팅룸·HUD 보존) */
  if(fitModal && !fitModal.classList.contains('hidden')){
    try{ e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); }catch(e2){}
    fitModalClose();
    return;
  }
  if(!st.open) return;
  /* v75 — 소개팅 모달 스택 최상단 1개 (라운지 한마디 시트보다 모달이 위) */
  if(dtModal && !dtModal.classList.contains('hidden')){
    try{ e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); }catch(e2){}
    if(st.adTest){ cancelAdTest(); return; }
    dtModalPop();
    return;
  }
  /* v75 — 🍷 와인바 라운지 💬 한마디 프리셋 시트 — Esc 1회로 이 시트만 닫기 */
  const lbSay = $('dtLbSheet');
  if(lbSay && !lbSay.classList.contains('hidden')){
    try{ e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); }catch(e2){}
    lbCloseSaySheet();
    return;
  }
}
function stopAdTest(){ st.adTest = null; }
function tickAdTest(now){
  const t = st.adTest; if(!t) return;
  const sec = Math.max(1, Number(WD.adSec) || 3);
  const elapsed = (now - t.startedAt) / 1000;
  const remain = Math.max(0, sec - elapsed);
  const cd = $('dtAdCd'), pr = $('dtAdProg');
  if(cd) cd.textContent = String(Math.ceil(remain));
  if(pr) pr.style.width = Math.min(100, Math.round(elapsed / sec * 100)) + '%';
  if(remain <= 0) finishAdTest();
}
function finishAdTest(){
  const t = st.adTest; if(!t) return;
  st.adTest = null;
  const ret = t.returnTo;
  if(ret === 'extend'){ doExtend('ad'); return; }
  wAdDayRoll();
  W.adCount = wAdUsed() + 1;
  wAdd(WD.adReward, 'dating_ad');
  W.events.wallet_ad_reward = (W.events.wallet_ad_reward || 0) + 1;
  W.events.reward_ad_test = (W.events.reward_ad_test || 0) + 1;
  wPushLog('reward_ad_test', WD.adReward, 'wallet_ad'); saveW();
  sfx('coin');
  toast('📺 테스트 광고 완료 — 💎 +' + WD.adReward + ' 지급! (보유 💎 ' + fmtG(wBal()) + ')', 'gold', 2600);
  if(ret === 'gift') openGiftSheet(); else if(ret === 'wardrobe'){ closeModal(); if(st.screen === 'wardrobe') renderWardrobe(); else openWalletSheet(); } else openWalletSheet();
}

/* ---------- 연락처·계좌·SNS 마스킹 (§3.10) ---------- */
const CONTACT_RES = [
  /01[016789][\s.-]?\d{3,4}[\s.-]?\d{4}/g,           // 휴대폰
  /\b0\d{1,2}[\s.-]?\d{3,4}[\s.-]?\d{4}\b/g,          // 유선
  /[\w.+-]+@[\w-]+\.[\w.]+/g,                          // 이메일
  /(카\s*톡|카카오\s*톡|카톡|kakao|오픈\s*채팅|kkt|insta|인스타|텔레그램|telegram|라인|라인아이디|디엠|dm|wee|위챗)/gi,
  /(계좌|입금|송금|농협|국민은행|신한|카카오뱅크|토스뱅크)\s*[\d\-]{6,}/g,
  /\b\w+\.(com|net|kr|io|me|ly|link)\b/gi
];
function maskContact(s){
  let hit = false; let t = String(s == null ? '' : s);
  for(const re of CONTACT_RES) t = t.replace(re, (m)=>{ hit = true; return '●'.repeat(Math.min(4, m.length)); });
  return {text:t, hit:hit};
}

/* ====================================================================
 *  v31 P2 — 🛠️ 관리자 테스트 (완전 로컬 미리보기 · 실제 Realtime 패킷 0)
 *  일반 유저 경로는 그대로 실제 동시접속 남3·여3만(봇 0). 이 모드는 화면 체험 전용.
 * ==================================================================== */
const ADMIN_URL = (()=>{ try{ return /[?&]admin=1\b/.test(String(location.search || '')); }catch(e){ return false; } })();
function isAdminPreview(){ return !!(st.admin && st.admin.on); }
function adminTitleTap(){
  const now = Date.now();
  st.adminTaps = (st.adminTaps || []).filter(t=> now - t < 2600);
  st.adminTaps.push(now);
  if(st.adminTaps.length >= 5){ st.adminTaps = []; adminOpenMenu(); return true; }
  return false;
}
function adminOpenMenu(){
  closeModal();
  if(!isAdminPreview()){
    st.admin = { on:true, from: st.screen || 'lobby' };
    try{ sock.disconnect(); }catch(e){}   // 로비·방 소켓 종료 → 미리보기 동안 패킷 0
    st.inLobby = false; st.lobbyRaw = {}; st.lobbyNorm = {}; st.lobbyWaves = []; st.lobbyCand = null;
    clearTimeout(st.openTimer); st.openTimer = null;
    try{ cleanupRoom(); }catch(e){}
    if(st.after){ try{ leaveAfterTopic(); }catch(e){} st.after = null; }
  }
  st.admin.screenFrom = st.screen;
  showAdminMenu();
  sfx('ok');
}
function showAdminMenu(){
  st.screen = 'admin'; setWrapMode('dt-opaque');
  let h = '<div class="dt-screen dt-admin" id="dtAdmin">';
  h += '<header class="dt-lobby-head"><div class="dt-lobby-title">🛠️ 관리자 테스트</div><button class="dt-x" type="button" data-dt="adminExit" aria-label="미리보기 종료">✕ 닫기</button></header>';
  h += '<div class="dt-admin-badge">' + esc(DT.copy.adminBadge) + '</div>';
  h += '<div class="dt-admin-note">🛠️ 로컬 미리보기 — 혼자서도 화면과 흐름을 그대로 체험해요. 이 모드에서는 실제 로비·방·다른 기기로 <b>어떤 패킷도 보내지 않아요.</b> 일반 유저의 로테이션 소개팅은 실제 동시접속 남 3 · 여 3 · AI 봇 0 그대로예요.</div>';
  h += '<button class="dt-mrow" type="button" data-dt="adminWait">🍷 3D 와인바 라운지 자유 이동 미리보기 <i>조이스틱 · 리액션 4종 · 한마디 프리셋 · ··· → 1:1 이동</i></button>';
  h += '<button class="dt-mrow" type="button" data-dt="adminRound">💬 1:1 3D 카페 대화 미리보기 <i>조명·사복·밸런스·리액션 4종·🎁 선물 4종·마스킹</i></button>';
  h += '<button class="dt-mrow" type="button" data-dt="adminResult">💖 매칭 결과 · 애프터 톡 미리보기 <i>24h · ⏳ +24h 연장</i></button>';
  h += '<button class="dt-mrow ghost" type="button" data-dt="adminExit">✕ 미리보기 종료 (로비로)</button>';
  h += '</div>';
  dtBody.innerHTML = h;
}
function adminCleanup(){
  try{ cleanupRoom(); }catch(e){}
  if(st.after){ try{ leaveAfterTopic(); }catch(e){} st.after = null; }
  st.admin = { on:false };
  try{ P.matches = (P.matches || []).filter(m=> String(m && m.uid || '').indexOf('preview-') !== 0); saveP(); }catch(e){}
  try{ const fx = $('dtFx'); if(fx) fx.innerHTML = ''; }catch(e){}
  hideScene();
}
function adminExit(){
  adminCleanup();
  closeModal();
  toast('🛠️ 미리보기 종료 — 로비로 돌아왔어요', '', 2200);
  if(st.open) enterLobby();
}
/* v44 — 관리자 미리보기 상대는 항상 "내 성별과 반대 성별" 3인 (일반 매칭·노봇 원칙 100% 불변 · 로컬 전용)
   · 내가 남자 → 상대 여자 3인(가람·나래·다온) / 내가 여자 → 상대 남자 3인(태호·지민·도윤) · 같은 성별 2명은 룸메이트 */
function adminDemoProfiles(){
  const oppG = (myGender() === 'f') ? 'm' : 'f';
  const names = oppG === 'm' ? ['태호', '지민', '도윤'] : ['가람', '나래', '다온'];
  const ages = ['20대 후반', '20대 초반', '30대 초반'];
  const mbtis = ['ENFP', 'ISTJ', 'ESFJ'];
  const jobs = oppG === 'm' ? ['IT·개발', '물류·운송', '금융·회계'] : ['IT·개발', '디자인·크리에이티브', '마케팅·광고'];
  const appeals = oppG === 'm'
    ? ['배달 끝나고 한강 라면 먹을 사람 찾아요', '주말엔 한강 러닝 🏃', '성수 카페 같이 가실 분 ☕']
    : ['배달 끝나고 한강 라면 먹을 사람 찾아요', '성수 카페 좋아해요 ☕', '주말엔 집에서 넷플릭스 ㅎㅎ'];
  const kws = [['유머 감각'], ['대화 잘 통하는'], ['다정한']];
  /* v31 P4 — 미리보기 상대 3인 각기 다른 코디 (여: 와인바 스페셜·파스텔 핑크·화이트 리본 블라우스 / 남: 와인바 셔츠·그레이 카고·화이트 후드) */
  const avs = oppG === 'm'
    ? ['male_outfit_winebar_shirt', 'male_outfit_gray_cargo', 'male_outfit_white_hoodie']
    : ['female_outfit_winebar', 'female_outfit_pink', 'female_outfit_blouse'];
  const out = [];
  for(let i = 0; i < 3; i++) out.push({ uid:'preview-' + oppG + '-' + i, nick:names[i], gender:oppG, age:ages[i], mbti:mbtis[i], job:jobs[i], appeal:appeals[i], kw:kws[i].slice(), showStats:false, pv:1, preview:true, avatarId: avs[i] });
  return out;
}
function adminTeamProfiles(){
  const myG = myGender();
  const names = myG === 'f' ? ['나래', '다온'] : ['태호', '지민'];
  const avs = myG === 'f' ? ['female_outfit_pink', 'female_outfit_blouse'] : ['male_outfit_gray_cargo', 'male_outfit_white_hoodie'];
  const jobs = myG === 'f' ? ['디자인·크리에이티브', '마케팅·광고'] : ['물류·운송', 'IT·개발'];
  return [0, 1].map(i=>({ uid:'preview-team-' + (i + 1), nick:names[i], gender:myG, age:'20대 후반', mbti:'ISTJ', job:jobs[i], appeal:'', kw:[], showStats:false, pv:1, preview:true, avatarId:avs[i] }));
}
function adminStartRoundPreview(){
  closeModal();
  cleanupRoom();
  st.admin = Object.assign({ on:true }, st.admin || {}, { on:true, mode:'round' });
  const me = myUid();
  const myG = myGender(), oppG = myG === 'f' ? 'm' : 'f';
  const demos = adminDemoProfiles();     // 3명 = 내 반대 성별 상대 후보
  const team = adminTeamProfiles();      // 2명 = 내 성별 룸메이트
  const mems = [{ uid:me, g:myG, idx:0, nick:myNick() },
    { uid:team[0].uid, g:myG, idx:1, nick:team[0].nick }, { uid:team[1].uid, g:myG, idx:2, nick:team[1].nick }]
    .concat(demos.map((d, i)=>({ uid:d.uid, g:oppG, idx:i, nick:d.nick })));
  sess = st.sess = {
    admin:true, roomId:'preview', host:me, epoch:1, members:mems, profiles:{}, acks:{}, gone:{}, present:{}, roomRaw:{},
    phase:'round', rosterSent:true, roster:null, rounds:null, joinedAt:Date.now(), joined:true,
    r:0, startTs:0, questionId:null, pairs:null, pair:null, pairTopic:null, pairJoined:false, oppUid:null, oppProfile:null,
    chat:[], lastChatAt:0, lastReactAt:0, reactUntil:{}, reactSent:0, reactIn:[], chatInTs:[],
    memos:{}, memoCur:null, memoDeadline:0, hostAdvance:null, voteDeadline:0, voted:false, myVote:undefined, votes:{}, voteFinalized:false, voteReqAt:0,
    resultApplied:false, result:null, myMatchUid:null, rewarded:false, restGranted:false, emptyChair:false, ended:false,
    pendingTakeover:false, newHost:'', takeoverAt:0, ballotJoined:{}, rejoinTries:0, lastOpenBc:0
  };
  sess.roomTopic = roomTopic('preview');
  sess.profiles[me] = myWire();
  for(const d of demos) sess.profiles[d.uid] = d;
  for(const t of team) sess.profiles[t.uid] = t;
  const roster = buildRoster();
  sess.roster = roster; sess.rounds = roster.rounds;
  const startTs = Date.now() + 1200;
  startRound({ epoch:1, r:0, startTs:startTs, questionId: questionFor('preview', 0), pairs: sess.rounds[0] });
  toast('🛠️ 관리자 테스트 미리보기 · 일반 매칭 미포함', 'gold', 2600);
}
function adminToResult(){
  if(!isAdminPreview()) return;
  closeModal();
  if(!sess) adminStartRoundPreview();
  const oppUid = sess.oppUid || (sess.members.filter(m=> m.uid !== myUid() && m.g !== myGender())[0] || {}).uid;
  if(!oppUid) return;
  sess.votes = {}; sess.votes[myUid()] = oppUid; sess.votes[oppUid] = myUid();
  for(const m of sess.members){ if(m && m.uid !== myUid() && m.uid !== oppUid) sess.votes[m.uid] = null; }
  sess.phase = 'final'; sess.voteFinalized = false; sess.voted = true; sess.myVote = oppUid; sess.resultApplied = false;
  leavePairTopic();
  finalizeVote();
}
function adminSkipNext(){
  if(!isAdminPreview() || !sess) return;
  closeModal();
  if(st.screen === 'round' || st.screen === 'memo'){
    sess.hostAdvance = null; sess.ended = true;
    if(sess.r < DT.rounds - 1) hostStartRound(sess.r + 1);
    else hostOpenVote();
    return;
  }
  if(st.screen === 'final'){ toast('상대를 골라 매칭해 보세요 — 아래 버튼!', '', 2000); }
}
function adminEcho(kind, val){
  if(!isAdminPreview()) return;
  clearTimeout(adminEcho._t);
  const lines = ['ㅎㅎ 그렇네요!', '저도 같은 생각이에요 😄', '오 그거 재밌겠어요!', '성수 카페 어때요? ☕', '맞아요 라이더 하면 그런 거 있죠 ㅋㅋ'];
  adminEcho._t = setTimeout(()=>{
    if(!isAdminPreview()) return;
    if(kind === 'chat' && sess && sess.admin && st.screen === 'round'){
      addChat({ id: newMsgId(), nick: oppNick(), body: lines[Math.floor(Math.random() * lines.length)], ts: Date.now() }, false);
      sfx('chime');
    } else if(kind === 'react' && sess && sess.admin && st.screen === 'round'){
      const kinds = ['laugh', 'heart', 'coffee', 'shy'];
      applyReactVisual(kinds[Math.floor(Math.random() * kinds.length)], 'opp');
    } else if(kind === 'gift' && sess && sess.admin && st.screen === 'round'){
      addChat({ body: '🙏 ' + oppNick() + ': 와 감사해요! 정말 고마워요 💕' }, false, true);
      applyGiftFx(val, 'opp', 'round');
    } else if(kind === 'afterChat' && st.after && st.screen === 'after'){
      st.after.msgs.push({ id:newMsgId(), mine:false, nick: st.after.nick, body: lines[Math.floor(Math.random() * lines.length)], ts: Date.now() });
      if(st.after.msgs.length > 80) st.after.msgs.splice(0, st.after.msgs.length - 80);
      saveAfterMsgs();   // v76 — 지난 대화 보관함에 저장
      renderAfterMsgs(); sfx('chime');
    } else if(kind === 'afterGift' && st.after && st.screen === 'after'){
      pushAfterSys('🙏 ' + st.after.nick + ': 와 감사해요! 정말 고마워요 💕');
      applyGiftFx(val, 'opp', 'after');
    }
  }, 1100);
}

/* ---------- 저장 (sr3d.dating v1) · sr3d.dating.ageOk ---------- */
function defaultProfile(){ return {nick:'', gender:'', age:'', mbti:'', job:'배달·물류 라이더', appeal:'', kw:[], showStats:false, pv:1}; }
const P = {v:1, profile:defaultProfile(), blocked:[], reports:{}, bonds:[], memoLast:[], matches:[], stats:{sessions:0, matches:0, dates:0}, rewardDay:{date:'', count:0, penalized:false}};
function loadP(){
  let o = null; try{ o = SR.store.get('dating', null); }catch(e){}
  if(o && typeof o === 'object'){
    if(o.profile && typeof o.profile === 'object'){ for(const k in defaultProfile()) if(o.profile[k] !== undefined) P.profile[k] = o.profile[k]; }
    if(Array.isArray(o.profile && o.profile.kw)) P.profile.kw = P.profile.kw.slice(0, 3);
    if(Array.isArray(o.blocked)) P.blocked = o.blocked.filter(x=>x && typeof x.uid === 'string').slice(-DT.blockedMax);
    if(o.reports && typeof o.reports === 'object') P.reports = o.reports;
    if(Array.isArray(o.bonds)) P.bonds = o.bonds.slice(-DT.bondsMax);
    if(Array.isArray(o.memoLast)) P.memoLast = o.memoLast.slice(-DT.memoSaveMax);
    if(Array.isArray(o.matches)) P.matches = o.matches.filter(m=>m && m.uid && m.id && m.exp).slice(-DT.after.max).map(m=>{ if(Array.isArray(m.msgs)) m.msgs = matchMsgsOf(m); else delete m.msgs; return m; });
    if(o.stats && typeof o.stats === 'object'){ P.stats.sessions = Number(o.stats.sessions)||0; P.stats.matches = Number(o.stats.matches)||0; P.stats.dates = Number(o.stats.dates)||0; P.stats.giftsSent = Number(o.stats.giftsSent)||0; P.stats.giftsReceived = Number(o.stats.giftsReceived)||0; }
    if(o.rewardDay && typeof o.rewardDay === 'object') P.rewardDay = {date:o.rewardDay.date || '', count:Number(o.rewardDay.count)||0, penalized:!!o.rewardDay.penalized};
  }
  if(!P.profile.nick) P.profile.nick = myNick();
}
function saveP(){ try{ SR.store.set('dating', P); }catch(e){} }
function ageOk(){ try{ return SR.store.get('dating.ageOk', false) === true; }catch(e){ return false; } }
function setAgeOk(v){ try{ SR.store.set('dating.ageOk', !!v); }catch(e){} }
function termsOk(){ return !!(SR.Chat && SR.Chat.terms && SR.Chat.terms.accepted()); }
function isBlockedUid(uid){ return P.blocked.some(b=>b && b.uid === uid); }

/* ---------- 상태 ---------- */
const st = {
  open:false, screen:'idle', inLobby:false, ready:false, joinTs:0,
  profile: P.profile, closeCam:false,
  ageOk:false, lvl:0,
  lobbyRaw:{}, lobbyNorm:{}, lobbyWaves:[], openTimer:null, openSeen:false, skipUntil:{},
  lastWaveAt:0, lastRotAt:0, rotIdx:0,
  lobbyCand:null, modal:null, memoDraft:null, finalPick:null,
  chatLockUntil:0, contactHits:0,
  after:null, slotToast:null, slotNearToast:null,
  adTest:null, admin:{ on:false }, adminTaps:null, wd:null, wdLockUntil:0,
  sess:null, gateStep:0, statusText:'연결 중…', connected:false
};
st.ageOk = ageOk();
let sess = st.sess = null;

/* ====================================================================
 *  DatingSocket — WS 1개 · 다중 토픽 (Phoenix Channels v1.0.0)
 * ==================================================================== */
const sock = {
  ws:null, ready:false, ref:0, retry:0, retryTimer:null, hb:null,
  topics:{},   // topic -> {onEvent, onPresence, onJoin, state, joinRef}
  connect(){
    if(!LIVE || this.ws) return;
    if(isAdminPreview()) return;   // v31 P2 — 관리자 미리보기는 완전 로컬(소켓 0 · 패킷 0)
    clearTimeout(this.retryTimer);
    const wsUrl = CFG_URL.replace(/^http/i, 'ws') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(CFG_KEY) + '&vsn=1.0.0';
    let ws; try{ ws = new WebSocket(wsUrl); }catch(e){ this.scheduleReconnect(); return; }
    this.ws = ws; this.ready = false;
    st.statusText = '연결 중…';
    ws.onopen = ()=>{
      if(this.ws !== ws) return;
      this.ready = true; this.retry = 0; st.connected = true; st.statusText = '실시간 연결';
      for(const t in this.topics) this._join(t);
      clearInterval(this.hb);
      this.hb = setInterval(()=>{ if(this.ws === ws) this._send({topic:'phoenix', event:'heartbeat', payload:{}, ref:String(++this.ref)}); }, 25000);
    };
    ws.onmessage = (ev)=>{
      if(this.ws !== ws) return;
      let m; try{ m = JSON.parse(ev.data); }catch(e){ return; }
      if(!m || !m.event) return;
      if(m.topic === 'phoenix') return;
      const t = this.topics[m.topic];
      if(m.event === 'phx_reply'){
        if(!t) return;
        if(m.ref === t.joinRef && t.state === 'joining'){
          const ok = m.payload && m.payload.status === 'ok';
          if(ok){ t.state = 'joined'; try{ t.onJoin && t.onJoin(); }catch(e){} }
          else { setTimeout(()=>{ if(this.topics[m.topic] === t) this._rejoin(m.topic); }, 1200); }
        }
        return;
      }
      if(!t) return;
      if(m.event === 'broadcast' && m.payload){
        const p = m.payload;
        if(p.event && p.payload !== undefined){ try{ t.onEvent && t.onEvent(p.event, p.payload, m.topic); }catch(e){} }
        return;
      }
      if((m.event === 'presence_state' || m.event === 'presence_diff') && m.payload){
        try{ t.onPresence && t.onPresence(m.event, m.payload, m.topic); }catch(e){}
        return;
      }
      if(m.event === 'phx_error' || m.event === 'phx_close'){
        if(t.expectClose > 0){ t.expectClose--; }            // 우리가 phx_leave로 닫은 뒤 오는 phx_close — 정상
        else if(t.state === 'joined'){ t.state = 'joining'; t.joinAt = Date.now(); }
      }
    };
    ws.onclose = ()=>{
      if(this.ws !== ws) return;
      this.ws = null; this.ready = false; st.connected = false; st.statusText = '재연결 중…';
      clearInterval(this.hb);
      for(const t in this.topics) this.topics[t].state = 'joining';
      if(LIVE) this.scheduleReconnect();
    };
    ws.onerror = ()=>{};
  },
  disconnect(){
    clearTimeout(this.retryTimer); clearInterval(this.hb);
    for(const t in this.topics) delete this.topics[t];
    this.topics = {};
    if(this.ws){ try{ this.ws.onclose = null; this.ws.close(); }catch(e){} this.ws = null; }
    this.ready = false; st.connected = false;
  },
  scheduleReconnect(){
    clearTimeout(this.retryTimer);
    const wait = Math.min(15000, Math.round(1000 * Math.pow(1.8, Math.min(this.retry, 6))));
    this.retry++;
    this.retryTimer = setTimeout(()=>this.connect(), wait);
  },
  _send(obj){
    if(this.ws && this.ws.readyState === 1){ try{ this.ws.send(JSON.stringify(obj)); }catch(e){} }
  },
  _join(topic){
    const t = this.topics[topic]; if(!t) return;
    t.joinRef = String(++this.ref); t.state = 'joining'; t.joinAt = Date.now();
    this._send({topic:topic, event:'phx_join', payload:{
      config:{broadcast:{ack:false, self:false}, presence:{key:myUid()}, private:false, postgres_changes:[]},
      access_token:CFG_KEY
    }, ref:t.joinRef});
  },
  /* v31 P1 — phx_join 응답이 간헐 유실되거나 서버가 이미 joined로 보고 중복 phx_join을 무시하면
     topic이 'joining'에 영구 고착 → phx_leave로 서버 채널을 닫고 새 phx_join 재전송(자가 치유) */
  _rejoin(topic){
    const t = this.topics[topic]; if(!t) return;
    if(this.ws && this.ws.readyState === 1){
      t.expectClose = (t.expectClose || 0) + 1;
      this._send({topic:topic, event:'phx_leave', payload:{}, ref:String(++this.ref)});
      this._join(topic);
    }
  },
  tick(){
    if(!this.ws || this.ws.readyState !== 1 || !this.ready) return;
    const now = Date.now();
    for(const topic in this.topics){
      const t = this.topics[topic];
      if(t && t.state === 'joining' && now - (t.joinAt || 0) > 2500){ this._rejoin(topic); }
    }
  },
  join(topic, opts){
    if(isAdminPreview()) return;
    opts = opts || {};
    this.topics[topic] = {onEvent:opts.onEvent || null, onPresence:opts.onPresence || null, onJoin:opts.onJoin || null, state:'joining', joinRef:'', joinAt:Date.now()};
    if(this.ws && this.ws.readyState === 1 && this.ready) this._join(topic);
    else this.connect();
  },
  leave(topic){
    const t = this.topics[topic]; if(!t) return;
    delete this.topics[topic];
    if(isAdminPreview()) return;
    if(this.ws && this.ws.readyState === 1){
      this._send({topic:topic, event:'phx_leave', payload:{}, ref:String(++this.ref)});
    }
  },
  track(topic, meta){
    if(isAdminPreview()) return false;
    const t = this.topics[topic]; if(!t || t.state !== 'joined') return false;
    this._send({topic:topic, event:'presence', payload:{type:'presence', event:'track', payload:meta}, ref:String(++this.ref)});
    return true;
  },
  send(topic, evt, payload){
    if(isAdminPreview()) return false;
    const t = this.topics[topic]; if(!t || t.state !== 'joined') return false;
    this._send({topic:topic, event:'broadcast', payload:{type:'broadcast', event:evt, payload:payload}, ref:String(++this.ref)});
    return true;
  }
};

/* ---------- presence 정규화 (같은 key의 metas 중 ts 최신 1개) ---------- */
function presApply(raw, evt, payload){
  if(evt === 'presence_state'){
    for(const k of Object.keys(raw)) delete raw[k];
    if(payload && typeof payload === 'object'){
      for(const k in payload){
        const ms = payload[k] && payload[k].metas;
        if(Array.isArray(ms) && ms.length) raw[k] = ms.slice();
      }
    }
    return;
  }
  if(evt === 'presence_diff' && payload){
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
  }
}
function presNorm(raw){
  const out = {};
  for(const k in raw){
    const arr = raw[k]; if(!arr || !arr.length) continue;
    let best = arr[0], bt = Number(arr[0].ts) || 0;
    for(let i = 1; i < arr.length; i++){
      const ts = Number(arr[i].ts) || 0;
      if(ts >= bt){ best = arr[i]; bt = ts; }
    }
    out[k] = best;
  }
  return out;
}

/* ====================================================================
 *  DOM · 화면
 * ==================================================================== */
let wrap = null, dtBody = null, dtModal = null;
function ensureDom(){
  if(wrap) return;
  wrap = document.createElement('div');
  wrap.id = 'datingWrap';
  wrap.className = 'dt-wrap hidden';
  wrap.setAttribute('aria-hidden', 'true');
  wrap.innerHTML =
    '<div class="dt-bg" id="dtBg"></div>' +
    '<div class="dt-shade" id="dtShade" aria-hidden="true"></div>' +
    '<div class="dt-body" id="dtBody"></div>' +
    '<div class="dt-fx" id="dtFx" aria-hidden="true"></div>' +
    '<div class="dt-modal hidden" id="dtModal" role="dialog" aria-modal="true"></div>';
  document.body.appendChild(wrap);
  dtBody = $('dtBody'); dtModal = $('dtModal');
  wrap.addEventListener('click', onClick);
  wrap.addEventListener('input', onInput);
  wrap.addEventListener('submit', onSubmit);
  window.addEventListener('resize', ()=>{ if(SC.built && SC.cam){ sizeCam(); } });
  window.addEventListener('keydown', lbOnKeyDown);
  window.addEventListener('keyup', lbOnKeyUp);
  window.addEventListener('blur', ()=>{ LB.keys = {}; });
  /* WebGL 컨텍스트 복구 후 캔버스 텍스처(바닥·야경·네온·러그·얼굴) 재업로드 */
  window.addEventListener('webglcontextrestored', ()=>{ lbRefreshTextures(); });
}
function setWrapMode(cls){
  wrap.classList.remove('dt-opaque', 'dt-scene', 'dt-neon', 'dt-memo', 'dt-final', 'dt-result', 'dt-wait', 'dt-lbwrap');
  if(cls){ for(const c of String(cls).split(/\s+/)) if(c) wrap.classList.add(c); }
}
function showGameInBg(on){ setWrapMode(on || null); }

/* ---------- 공용 조각 ---------- */
function avatarBadge(g){ return g === 'f' ? '👩' : '👨'; }
function genderLabel(g){ return g === 'f' ? '여자' : '남자'; }
function caseText(g, m, f){ return g === 'f' ? f : m; }

function statsText(stats){
  if(!stats) return '';
  return '<div class="dt-stats">' +
    '<span>🏠 ' + esc(stats.home || '(아직 무주택)') + '</span>' +
    '<span>🏎️ ' + esc(stats.vehicle || '🛵 스쿠터 라이더') + '</span>' +
    '<span>📦 ' + esc(stats.deliveries || '신입 라이더') + '</span>' +
    '<span>⭐ ' + esc(stats.rep || '평판 -') + '</span>' +
  '</div>';
}
function profileCardHtml(p, opt){
  opt = opt || {};
  const nick = opt.maskNick ? DT.copy.blockedUser : (p && p.nick) || '라이더';
  const g = p && p.gender;
  const age = p && p.age, mbti = p && p.mbti, job = p && p.job;
  const appeal = (p && p.appeal) || '말 걸어 주세요 😄';
  const kw = (p && Array.isArray(p.kw)) ? p.kw : [];
  let h = '<div class="dt-pcard' + (opt.cls ? ' ' + opt.cls : '') + '">';
  h += '<div class="dt-pcard-top">' + (opt.maskNick ? ('<span class="dt-pcard-av">' + avatarBadge(g) + '</span>') : avThumbHtml(p && p.avatarId, g, 'dt-pcard-av', nick, opt.avImgId, !!opt.own));
  h += '<div class="dt-pcard-nm"><b>' + esc(nick) + '</b><i>' + esc([age, mbti, job].filter(Boolean).join(' · ') || '프로필') + '</i></div></div>';
  h += '<div class="dt-pcard-appeal">"' + esc(appeal) + '"</div>';
  if(kw.length) h += '<div class="dt-pcard-kw">' + kw.map(k=>'<span>#' + esc(k) + '</span>').join('') + '</div>';
  if(p && p.showStats && p.stats) h += statsText(p.stats);
  else if(p) h += '<div class="dt-blind">' + esc(DT.copy.statsBlind) + ' · 스탯 <b>' + esc(DT.copy.statsHidden) + '</b></div>';
  h += '</div>';
  return h;
}

/* ---------- A. 입장 게이트 (만 19세 확인 + 약관 동의) ---------- */
function showGate(){
  st.screen = 'gate'; setWrapMode('dt-opaque');
  const aok = st.ageOk = ageOk(), tok = termsOk();
  let h = '<div class="dt-screen dt-gate">';
  h += '<div class="dt-brand"><span class="dt-brand-ico">💘</span><b>로테이션 소개팅</b><i>실제 동시접속 라이더 남 3 · 여 3 전용</i></div>';
  h += '<div class="dt-gate-card"><div class="dt-gate-t">🔞 만 19세 이상 확인</div>';
  if(aok) h += '<div class="dt-checked">✅ 만 19세 이상 확인 완료</div>';
  else {
    h += '<div class="dt-gate-row"><input id="dtBirth" class="dt-input dt-birth" type="tel" inputmode="numeric" maxlength="4" placeholder="출생연도 4자리" aria-label="출생연도 4자리" autocomplete="off">' +
         '<button class="dt-btn gold" type="button" data-dt="gateAge">확인하고 계속</button></div>' +
         '<div class="dt-note">본인 확인용 생년 확인이며, 만 19세 미만은 참여할 수 없어요.</div>';
  }
  h += '</div>';
  h += '<div class="dt-gate-card"><div class="dt-gate-t">📜 소개팅 이용 안내</div>' +
       '<ul class="dt-rules">' +
       '<li>실제 접속 중인 <b>남 3 · 여 3</b> 라이더가 모여야만 시작돼요. 봇·가짜 자리는 없어요.</li>' +
       '<li><b>60초 1:1 대화 × 3라운드</b> 후 한 명을 선택하고, <b>쌍방</b>이면 매칭 성사!</li>' +
       '<li>1:1 대화는 <b>그 라운드의 두 사람만</b> 받아요. 연락처·계좌·외부링크는 마스킹돼요.</li>' +
       '<li>프로필(닉네임·나이대·MBTI·직군·한 줄 어필·키워드·스탯 공개 여부)은 실시간 서버로 전송돼 <b>같은 방 6명</b>에게 표시되고, 저장되지 않아요.</li>' +
       '<li>금전 요구·사기·괴롭힘은 금지! 언제든 신고·차단·중도 퇴장할 수 있어요.</li>' +
       '</ul>';
  if(tok) h += '<div class="dt-checked">✅ 채팅 이용 규칙 동의 완료</div>';
  else h += '<button class="dt-btn mint" type="button" data-dt="gateTerms">📜 이용 규칙 확인하고 동의</button>';
  h += '</div>';
  h += '<button class="dt-btn pink big" type="button" data-dt="gateGo"' + (aok && tok ? '' : ' disabled') + '>' + (profileComplete() ? '💘 로비로 입장' : '💘 프로필 만들러 가기') + ' →</button>';
  h += '<button class="dt-btn ghost" type="button" data-dt="exitDating">✕ 나가기</button>';
  h += '</div>';
  dtBody.innerHTML = h;
}

/* ---------- B. 프로필 카드 ---------- */
function profileComplete(){
  const p = st.profile;
  return !!(p.gender && p.age && p.mbti && p.job);
}
function showProfile(){
  st.screen = 'profile'; setWrapMode('dt-opaque');
  const p = st.profile;
  if(!p.nick) p.nick = myNick();
  if(!p.job) p.job = DT.jobs[0];
  let h = '<div class="dt-screen dt-profile">';
  h += '<div class="dt-brand sm"><span class="dt-brand-ico">💘</span><b>프로필 카드 만들기</b><i>같은 방 6명에게만 보여요 · 자기 신고 정보</i></div>';
  h += '<div class="dt-formcard">';
  h += '<div class="dt-fld"><label class="dt-lbl">닉네임 <i>(채팅 닉네임 · 변경은 실시간 채팅에서)</i></label><div class="dt-nickrow">👤 <b>' + esc(myNick()) + '</b></div></div>';

  h += '<div class="dt-fld"><label class="dt-lbl">소개팅 성별 <i>(라운드 시작 후엔 바꿀 수 없어요)</i></label><div class="dt-genders">';
  h += '<button type="button" class="dt-gcard' + (p.gender === 'm' ? ' on m' : '') + '" data-dt="gender" data-g="m" aria-pressed="' + (p.gender === 'm') + '"><span class="dt-gico">👨</span><b>남자</b><i>M 자리 3</i></button>';
  h += '<button type="button" class="dt-gcard' + (p.gender === 'f' ? ' on f' : '') + '" data-dt="gender" data-g="f" aria-pressed="' + (p.gender === 'f') + '"><span class="dt-gico">👩</span><b>여자</b><i>F 자리 3</i></button>';
  h += '</div></div>';

  h += '<div class="dt-fld"><label class="dt-lbl">나이대 <b>(필수)</b></label><div class="dt-chips" id="dtChipAge">';
  for(const a of DT.ageBands) h += '<button type="button" class="dt-chip' + (p.age === a ? ' on' : '') + '" data-dt="age" data-v="' + esc(a) + '">' + esc(a) + '</button>';
  h += '</div></div>';

  h += '<div class="dt-fld"><label class="dt-lbl">MBTI</label><div class="dt-chips mbti" id="dtChipMbti">';
  for(const m of DT.mbti) h += '<button type="button" class="dt-chip' + (p.mbti === m ? ' on' : '') + '" data-dt="mbti" data-v="' + esc(m) + '">' + esc(m) + '</button>';
  h += '</div></div>';

  h += '<div class="dt-fld"><label class="dt-lbl">직군 <b>(필수)</b> <i>· 자유입력 없음(연락처 유출 원천 차단)</i></label><div class="dt-chips jobs" id="dtChipJob">';
  for(const j of DT.jobs) h += '<button type="button" class="dt-chip' + (p.job === j ? ' on' : '') + '" data-dt="job" data-v="' + esc(j) + '">' + esc(j) + '</button>';
  h += '</div></div>';

  h += '<div class="dt-fld"><label class="dt-lbl">한 줄 어필 <i>(40자 · 비우면 "말 걸어 주세요 😄")</i></label>' +
       '<input id="dtAppeal" class="dt-input" type="text" maxlength="40" placeholder="예: 배달 끝나고 한강 라면 먹으러 갈 사람 찾아요" value="' + esc(p.appeal || '') + '" aria-label="한 줄 어필 40자">' +
       '<div class="dt-cnt"><span id="dtAppealCnt">' + String((p.appeal || '').length) + '</span>/40 · 연락처·링크·금칙어 불가</div></div>';

  h += '<div class="dt-fld"><label class="dt-lbl">이상형 키워드 <i>(' + (p.kw || []).length + '/3 선택)</i></label><div class="dt-chips kw" id="dtChipKw">';
  for(const k of DT.keywords) h += '<button type="button" class="dt-chip' + ((p.kw || []).indexOf(k) >= 0 ? ' on' : '') + '" data-dt="kw" data-v="' + esc(k) + '">#' + esc(k) + '</button>';
  h += '</div></div>';

  h += '<div class="dt-fld"><button type="button" class="dt-toggle' + (p.showStats ? ' on' : '') + '" data-dt="stats" aria-pressed="' + (!!p.showStats) + '"><span class="dt-tg-dot"></span>💰 인게임 스탯 공개 <b>' + (p.showStats ? 'ON' : 'OFF · 블라인드') + '</b></button>' +
       '<div class="dt-note">' + (p.showStats ? '실제 내 게임 기록 그대로 공개돼요 (거짓 표기 없음)' : '🕶️ 블라인드 로맨스 — 스탯은 안 물어봐요') + '</div></div>';

  h += '<div class="dt-fld"><label class="dt-lbl">상대에게 보이는 내 카드 미리보기</label><div id="dtPreview">' + profileCardHtml(publicProfile(), {preview:true, own:true}) + '</div></div>';
  h += '</div>';
  h += '<button class="dt-btn pink big" type="button" data-dt="profileGo">💘 이 프로필로 입장</button>';
  h += '<button class="dt-btn ghost" type="button" data-dt="gateBack">← 이전</button>';
  h += '</div>';
  dtBody.innerHTML = h;
}
function publicProfile(){
  const p = st.profile;
  return {nick: myNick(), gender: p.gender || 'm', age: p.age, mbti: p.mbti, job: p.job, appeal: p.appeal, kw: p.kw,
    showStats: !!p.showStats, stats: p.showStats ? myStats() : null, avatarId: myAvatarId()};
}
function myStats(){
  const G = SR.G || {};
  let home = '', bestTier = -1;
  for(const id of (G.homes || [])){
    const rec = G.housing && G.housing[id]; const hm = (D.homes || []).find(x=>x.id === id);
    if(rec && hm && (hm.tier || 0) > bestTier){ bestTier = hm.tier || 0; const sn = {monthly:'월세', jeonse:'전세', own:'자가'}[rec.stage] || ''; home = (hm.ic || '🏠') + ' ' + hm.name + (sn ? ' · ' + sn : ''); }
  }
  let vehicle = '', bestStars = -1, bestGem = 0;
  for(const id of (G.vehicles || [])){
    const v = (D.vehicles || []).find(x=>x.id === id);
    if(!v) continue;
    const st2 = v.stars || 1, gem = v.gemOnly ? 1 : 0;
    if(st2 > bestStars || (st2 === bestStars && gem > bestGem)){ bestStars = st2; bestGem = gem; vehicle = v.kind === 'scooter' ? ((v.icon || '🛵') + ' ' + v.name) : ((v.icon || '🏎️') + ' ' + v.name + ' 보유'); }
  }
  const n = (G.stats && G.stats.deliveries) || 0;
  const deliveries = '배달 ' + n + '건 — ' + (n >= 300 ? '베테랑' : n >= 100 ? '고수 라이더' : n > 0 ? '성실 라이더' : '신입 라이더');
  const rep = Math.round((G.life && G.life.rep != null) ? G.life.rep : (D.life ? D.life.startRep : 60));
  return {home: home || '(아직 무주택)', vehicle: vehicle || '🛵 스쿠터 라이더', deliveries: deliveries, rep: '평판 ' + rep};
}

/* ---------- C. 대기방(로비) ---------- */
function lobbyMembers(){
  const out = [];
  for(const k in st.lobbyNorm){
    const m = st.lobbyNorm[k];
    if(m && m.uid) out.push({uid:m.uid, nick:m.nick || '라이더', g:m.g === 'f' ? 'f' : 'm', ready:m.ready !== false,
      age:m.age || '', mbti:m.mbti || '', avatarId:m.avatarId || '', joinTs:Number(m.joinTs) || 0, ts:Number(m.ts) || 0});
  }
  out.sort((a, b)=> (a.joinTs - b.joinTs) || (a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0));
  return out;
}
/* v31 P5 — 로비 내 현재 착용 아바타 썸네일 카드(탭 → 옷장) */
function myAvatarCardInnerHtml(){
  const g = myGender(), id = myAvatarId();
  const it = avShopItem(id) || avShopItem(avDefaultId(g));
  const fc = (typeof faceFor === 'function') ? faceFor(g) : null;
  return avThumbHtml(id, g, 'dt-meav-th', '내 아바타', 'dtMeAvImg', true) +
    '<span class="dt-meav-tx"><i>내 아바타 · ' + (g === 'f' ? '👩 여자' : '👨 남자') + '</i><b>' + esc(myNick()) + '</b><em>' + esc((it ? it.name : '기본 세트') + (fc && fc.file ? ' · 🙂 ' + fc.name : '')) + '</em></span>' +
    '<span class="dt-meav-cta">👗 꾸미기 ›</span>';
}
function myAvatarCardHtml(){
  return '<button class="dt-meav" type="button" data-dt="wardrobeOpen" id="dtLobbyMeAv" aria-label="내 아바타 · 꾸미기 옷장 열기">' + myAvatarCardInnerHtml() + '</button>';
}
function updateMyAvatarCard(){
  const box = $('dtLobbyMeAv'); if(!box) return;
  box.innerHTML = myAvatarCardInnerHtml();
  hydrateFaceComps(box);
}
function showLobby(){
  st.screen = 'lobby'; setWrapMode('dt-opaque'); st.inLobby = true;
  let h = '<div class="dt-screen dt-lobby" id="dtLobby">';
  h += '<header class="dt-lobby-head"><div class="dt-lobby-title">💘 로테이션 소개팅</div><div class="dt-lobby-hbtns"><button class="dt-x dt-wd-open" type="button" data-dt="wardrobeOpen" id="dtLobbyWardrobe" aria-label="꾸미기 옷장">👗 꾸미기</button>' + walletBadgeHtml() + '<button class="dt-x hidden" type="button" data-dt="openMatches" id="dtMyMatches">💬 내 매칭</button><button class="dt-x" type="button" data-dt="leaveLobby" aria-label="로비 나가기">✕ 나가기</button></div></header>';
  h += '<div class="dt-lobby-status"><span id="dtLobbyCount">🟢 실시간 연결 중…</span><span class="dt-age-badge">🔞 만 19세 이상</span></div>';
  h += myAvatarCardHtml();
  h += '<div class="dt-board"><div id="dtLobbySlots" class="dt-slots"></div><div id="dtLobbyStart" class="dt-startmsg"></div></div>';
  h += '<div class="dt-rot" id="dtLobbyRot"></div>';
  h += '<div class="dt-wavesec"><div class="dt-sec-title">💬 로비 한마디 <i>(프리셋만 · 상세 프로필은 방에서)</i></div>' +
       '<div id="dtLobbyWaves" class="dt-wave-list"></div><div class="dt-wave-btns">';
  for(let i = 0; i < DT.waves.length; i++) h += '<button class="dt-chip" type="button" data-dt="wave" data-i="' + i + '">' + esc(DT.waves[i]) + '</button>';
  h += '</div></div>';
  h += '<div class="dt-lobby-bottom"><button id="dtReadyBtn" class="dt-btn mint" type="button" data-dt="toggleReady">🛋️ 로테이션 대기실 입장 · 준비 완료</button>' +
       '<div class="dt-slot-badge" id="dtLobbySlot" aria-live="polite"><span class="dsb-ico" aria-hidden="true">⏰</span><span class="dsb-t">정각 타임 <b id="dtSlotLabel">21:00</b></span><b id="dtSlotCd" class="dsb-cd">--:--</b><span id="dtSlotNote" class="dsb-note">다 같이 모여요!</span></div>' +
       '<div class="dt-lobby-meta"><span id="dtLobbyMine"></span></div>' +
       '<button class="dt-admin-link' + (ADMIN_URL ? ' on' : '') + '" type="button" data-dt="adminTestOpen" aria-label="관리자 테스트 · 로컬 미리보기">🛠️ 관리자 테스트</button></div>';
  h += '</div>';
  dtBody.innerHTML = h;
  updateLobbyDom();
}
function updateLobbyDom(){
  const box = $('dtLobby'); if(!box) return;
  const members = lobbyMembers();
  const ms = members.filter(m=>m.g === 'm'), fs = members.filter(m=>m.g === 'f');
  const mc = Math.min(3, ms.length), fc = Math.min(3, fs.length);
  const cnt = $('dtLobbyCount');
  if(cnt) cnt.textContent = '🟢 ' + (st.connected ? '실시간 ' : '연결 중 ') + members.length + '명 접속';
  const slots = $('dtLobbySlots');
  if(slots){
    const row = (list, g)=>{
      const icon = g === 'm' ? '👨' : '👩'; const nm = g === 'm' ? '남자' : '여자';
      const c = Math.min(3, list.length);
      let s = '<div class="dt-srow ' + g + '"><div class="dt-scnt">' + icon + ' ' + nm + ' <b>' + c + ' / 3</b></div><div class="dt-scards">';
      for(let i = 0; i < 3; i++){
        const m = list[i];
        if(m) s += '<div class="dt-scard on ' + g + '"><b>' + esc(m.nick).slice(0, 8) + '</b><i>' + esc([m.age, m.mbti].filter(Boolean).join(' · ') || '프로필') + '</i></div>';
        else s += '<div class="dt-scard empty">빈 자리</div>';
      }
      s += '</div></div>';
      return s;
    };
    let lights = '<div class="dt-lights" aria-label="6칸 점등">';
    for(let i = 0; i < 6; i++){
      const on = i < 3 ? i < mc : i - 3 < fc;
      if(i === 3) lights += '<i class="dt-ldiv">|</i>';
      lights += '<span class="dt-lamp' + (on ? ' on' : '') + '">' + (on ? '●' : '○') + '</span>';
    }
    lights += '</div>';
    slots.innerHTML = lights + row(ms, 'm') + row(fs, 'f');
  }
  const stm = $('dtLobbyStart');
  if(stm){
    let txt, cls = 'dt-startmsg';
    if(mc >= 3 && fc >= 3) txt = '💘 6명이 모였어요! 시작합니다…';
    else if(mc >= 3 && fc < 3){ txt = '👨 남성 자리는 다 찼어요 · 여성 라이더 ' + (3 - fc) + '명 더 오면 시작!'; }
    else if(fc >= 3 && mc < 3){ txt = '👩 여성 자리는 다 찼어요 · 남성 라이더 ' + (3 - mc) + '명 더 오면 시작!'; }
    else if(members.length <= 1 && fc === 0 && mc === 1) txt = '지금은 조용해요. ' + DT.copy.quiet;
    else txt = '🕯️ 남성 ' + mc + '/3 · 여성 ' + fc + '/3 — 실제 접속 중인 라이더만 들어와요. 봇은 없어요 🚫🤖';
    if(mc >= 3 && fc >= 3) cls += ' hot';
    stm.className = cls; stm.textContent = txt;
  }
  const waves = $('dtLobbyWaves');
  if(waves){
    const now = Date.now();
    st.lobbyWaves = st.lobbyWaves.filter(w=> now - w.ts < 4000).slice(-6);
    if(!st.lobbyWaves.length) waves.innerHTML = '<div class="dt-wave-empty">아직 한마디가 없어요 — 아래 프리셋을 눌러 인사해 보세요 👋</div>';
    else waves.innerHTML = st.lobbyWaves.map(w=>'<div class="dt-wave ' + (w.g === 'f' ? 'f' : 'm') + '"><b>' + avatarBadge(w.g) + ' ' + esc(w.nick) + '</b> ' + esc(DT.waves[w.phrase] || '') + '</div>').join('');
  }
  const rb = $('dtReadyBtn');
  if(rb){ rb.textContent = '🛋️ 로테이션 대기실 입장 · 준비 완료'; rb.classList.remove('off'); }
  const sl = $('dtLobbySlot');
  if(sl) updateSlotBadge();
  const mine = $('dtLobbyMine');
  if(mine) mine.textContent = '내 오늘 매칭 ' + (matchingToday()) + '쌍 · 세션 ' + (P.stats.sessions || 0);
  updateMyAvatarCard();
  const mm = $('dtMyMatches');
  if(mm){ const nm = activeMatches().length, pm = expiredMatches().length; mm.classList.toggle('hidden', !(nm || pm));
  mm.classList.toggle('past-only', !nm && pm > 0);
  mm.setAttribute('data-active', String(nm)); mm.setAttribute('data-past', String(pm));
  if(nm && pm) mm.innerHTML = '<span class="dt-mmb act" data-match-badge="active">💬 내 매칭 <b>' + nm + '</b></span><span class="dt-mmb-sep">·</span><span class="dt-mmb past" data-match-badge="past">🕓 <b>' + pm + '</b></span>';
  else if(nm) mm.innerHTML = '<span class="dt-mmb act" data-match-badge="active">💬 내 매칭 <b>' + nm + '</b></span>';
  else if(pm) mm.innerHTML = '<span class="dt-mmb past" data-match-badge="past">🕓 지난 매칭 <b>' + pm + '</b></span>';
  else mm.textContent = '';
  mm.setAttribute('aria-label', (nm || pm) ? ((nm ? '진행 중인 내 매칭 ' + nm + '건' : '진행 중인 매칭 0건') + (pm ? ' · 만료된 지난 매칭 ' + pm + '건' : '') + ' — 내 매칭 목록 열기') : '내 매칭 목록 열기'); }
}
function matchingToday(){
  const rd = P.rewardDay || {};
  return (rd.date === realToday() && P.stats.matches) ? P.stats.matches : 0;
}
function nextSlot(){
  const now = new Date();
  const day = now.getDay(); const weekend = (day === 0 || day === 6);
  const list = weekend ? DT.slots.weekend : DT.slots.weekday;
  const curS = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const lab = (m)=> Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0');
  for(const m of list){
    const at = m * 60;
    if(at > curS) return {label: lab(m), mins: Math.floor((at - curS) / 60), secs: at - curS, slotMin: m};
  }
  const first = list[0]; const at = 1440 * 60 + first * 60;
  return {label: lab(first), mins: Math.floor((at - curS) / 60), secs: at - curS, slotMin: first};
}
function mmssCd(sec){ sec = Math.max(0, Math.floor(sec)); const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60; return (h > 0 ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(s).padStart(2, '0'); }
function updateSlotBadge(){
  const ns = nextSlot(); if(!ns) return;
  const lb = $('dtSlotLabel'), cd = $('dtSlotCd'), nt = $('dtSlotNote'), box = $('dtLobbySlot');
  if(lb) lb.textContent = ns.label;
  if(cd) cd.textContent = ns.secs <= 0 ? 'NOW' : mmssCd(ns.secs);
  if(nt) nt.textContent = ns.secs <= 60 ? '지금 시작!' : (ns.mins <= 10 ? '곳 다 같이 모여요!' : '다 같이 모여요!');
  if(box) box.classList.toggle('near', ns.mins <= 10);
  /* 인앱 토스트(로컬) — 브라우저 Push 권한 팝업 없이 하루 1회 + 임박 1회 */
  const today = realToday();
  if(st.slotToast !== today && ns.slotMin === 21 * 60){
    st.slotToast = today; try{ SR.store.set('dating.slotToastDay', today); }catch(e){}
    toast(DT.copy.slotToastDay, 'gold', 3400); sfx('bell');
  }
  const nkey = today + '|' + ns.label;
  if(ns.mins <= 10 && st.slotNearToast !== nkey){
    st.slotNearToast = nkey;
    toast(ns.secs <= 60 ? DT.copy.slotNow : (DT.copy.slotToastNear + ' ' + ns.label + '까지 ' + ns.mins + '분'), 'gold', 3200); sfx('bell');
  }
}
/* ====================================================================
 *  C-2. v31 P2 — 로테이션 소개팅 대기실 (준비 완료 후 착석 화면 · 따뜻한 카페 라운지)
 *  실제 동시접속 남3·여3 전용(봇 0) 그대로 · 대기실(ready) 인원만 후보
 * ==================================================================== */
function waitMembers(){
  if(isAdminPreview()){
    return [{ uid: myUid(), nick: myNick(), g: st.profile.gender === 'f' ? 'f' : 'm', age: st.profile.age || '', mbti: st.profile.mbti || '', avatarId: myAvatarId(), ready:true }];
  }
  return lobbyMembers().filter(m=> m.ready !== false);
}
function waitSlotHtml(list, g, me){
  const icon = g === 'm' ? '👨' : '👩', nm = g === 'm' ? '남자' : '여자';
  let s = '<div class="dt-wrow ' + g + '"><div class="dt-wcnt">' + icon + ' ' + nm + ' <b>' + Math.min(3, list.length) + ' / 3</b></div><div class="dt-wseats">';
  for(let i = 0; i < 3; i++){
    const m = list[i];
    if(m){
      const mine = me && m.uid === me;
      s += '<div class="dt-wseat on ' + g + (mine ? ' me' : '') + '"><span class="dt-wseat-ico">' + icon + '</span><b>' + esc(m.nick).slice(0, 8) + (mine ? ' <em>나</em>' : '') + '</b><i>' + esc([m.age, m.mbti].filter(Boolean).join(' · ') || '프로필') + '</i></div>';
    } else s += '<div class="dt-wseat empty"><span>🪑</span><i>빈 자리</i></div>';
  }
  s += '</div></div>';
  return s;
}
function enterWaitroom(reenter){
  if(isAdminPreview()){ st.screen = 'waitroom'; setWrapMode('dt-scene dt-lbwrap'); lbResetPos(); renderWaitroom(); updateWaitroomDom(); return; }
  if(!st.inLobby) return;
  st.ready = true;
  st.screen = 'waitroom'; setWrapMode('dt-scene dt-lbwrap');
  lbResetPos();
  renderWaitroom();
  lobbyTrack();
  updateWaitroomDom();
  if(!reenter){ sfx('ok'); }
}
/* v31 P3 — 대기실 = 🍷 3D 와인바 라운지 (자유 이동 · 리액션 4종 · 한마디 프리셋만 · 자유 텍스트 입력 0) */
function renderWaitroom(){
  if(st.screen !== 'waitroom') return;
  const adm = isAdminPreview();
  const reacts = (LBCFG.reacts || []);
  let h = '<div class="dt-screen dt-lounge" id="dtLounge">';
  h += '<header class="dt-lb-head"><div class="dt-lobby-title dt-lb-title">' + esc(DT.copy.loungeTitle || '🍷 와인바 라운지') + '</div><div class="dt-lobby-hbtns">';
  h += '<button class="dt-x dt-lb-wardrobe" type="button" data-dt="wardrobeOpen" id="dtLbWardrobe" aria-label="꾸미기 옷장">👗 꾸미기</button>';
  if(adm) h += '<button class="dt-lb-more" type="button" data-dt="lbMore" id="dtLbMore" aria-label="관리자 테스트 더보기">···</button>';
  if(adm) h += '<button class="dt-x dt-lb-exit" type="button" data-dt="adminExit" aria-label="미리보기 종료">✕ 나가기</button>';
  else h += '<button class="dt-x dt-lb-exit" type="button" data-dt="waitLeave" id="dtWaitLeave" aria-label="준비 취소 · 로비로 돌아가기">← 나가기</button>';
  h += '</div></header>';
  if(adm) h += '<div class="dt-admin-badge">' + esc(DT.copy.adminBadge) + '</div>';
  h += '<div class="dt-lb-top"><span class="dt-lb-cnt m" id="dtLbM">👨 남 <b>1 / 3</b></span><span class="dt-lb-cnt f" id="dtLbF">👩 여 <b>0 / 3</b></span><span class="dt-lb-live" id="dtLbLive">🟢 연결 중…</span></div>';
  h += '<div class="dt-lb-start" id="dtLbStart"></div>';
  h += '<div class="dt-lb-labels" id="dtLbLabels" aria-hidden="true"></div>';
  h += '<div class="dt-lb-free"><div class="dt-lb-joy" id="dtLbJoy" role="application" aria-label="터치 조이스틱 · 돌아다니기"><i id="dtLbKnob"></i></div>';
  h += '<div class="dt-lb-hint" id="dtLbHint">' + esc(DT.copy.loungeHint || '🕹️ 왼쪽 조이스틱 · WASD로 돌아다니기 — 자유 채팅은 1:1 테이블에서만!') + '</div></div>';
  h += '<div class="dt-lb-bar"><div class="dt-lb-reacts">';
  for(const r of reacts) h += '<button class="dt-lb-react" type="button" data-dt="lbReact" data-kind="' + esc(r.id) + '" aria-label="리액션 ' + esc(r.label) + '"><span>' + r.icon + '</span><b>' + esc(r.label) + '</b></button>';
  h += '</div><div class="dt-lb-row2"><button class="dt-lb-say" type="button" data-dt="lbSayOpen" id="dtLbSayOpen" aria-label="한마디 프리셋 열기">💬 한마디</button></div></div>';
  h += '<div class="dt-lb-sheet hidden" id="dtLbSheet" role="dialog" aria-label="한마디 프리셋"><div class="dt-lb-sheet-card"><div class="dt-lb-sheet-t">💬 한마디 <i>프리셋만 · 4초 동안 머리 위에 보여요</i></div><div class="dt-lb-sheet-list">';
  for(let i = 0; i < DT.waves.length; i++) h += '<button class="dt-lb-preset" type="button" data-dt="wave" data-i="' + i + '">' + esc(DT.waves[i]) + '</button>';
  h += '</div><button class="dt-btn ghost dt-lb-sheet-close" type="button" data-dt="lbSayClose">닫기</button></div></div>';
  h += '</div>';
  dtBody.innerHTML = h;
  if(LB.me){ LB.me.labelEl = null; LB.me.bubEl = null; LB.me.bubIcoEl = null; LB.me.bubTxEl = null; }
  for(const r of LB.remotes.values()){ r.labelEl = null; r.bubEl = null; r.bubIcoEl = null; r.bubTxEl = null; }
  lbBindJoystick();
  LB.active = ensureLounge();
  lbSnapCam();
  updateWaitroomDom();
}
function updateWaitroomDom(){
  const box = $('dtLounge'); if(!box) return;
  const adm = isAdminPreview();
  const members = waitMembers();
  const ms = members.filter(m=>m.g === 'm'), fs = members.filter(m=>m.g === 'f');
  const mc = Math.min(3, ms.length), fc = Math.min(3, fs.length);
  const mEl = $('dtLbM'), fEl = $('dtLbF'), liveEl = $('dtLbLive'), stm = $('dtLbStart');
  if(mEl) mEl.innerHTML = '👨 남 <b>' + mc + ' / 3</b>';
  if(fEl) fEl.innerHTML = '👩 여 <b>' + fc + ' / 3</b>';
  if(liveEl) liveEl.textContent = adm ? '🛠️ 로컬 미리보기 · 실시간 전송 0' : ('🟢 ' + (st.connected ? '실시간 ' : '연결 중 ') + members.length + '명 라운지');
  if(stm){
    let txt;
    if(adm) txt = '🛠️ 관리자 미리보기 — 조이스틱 · 리액션 · 한마디를 자유롭게 체험해 보세요';
    else if(mc >= 3 && fc >= 3) txt = '💘 6명이 모였어요! 잠시 후 1:1 촛불 테이블로 자동 이동합니다…';
    else if(mc >= 3 && fc < 3) txt = '👨 남성 자리는 다 찼어요 · 여성 라이더 ' + (3 - fc) + '명 더 오면 시작!';
    else if(fc >= 3 && mc < 3) txt = '👩 여성 자리는 다 찼어요 · 남성 라이더 ' + (3 - mc) + '명 더 오면 시작!';
    else txt = '🕯️ 실제 라이더 6명(남3 · 여3)이 모이면 자동 시작 · 봇 없음 🚫🤖';
    stm.className = 'dt-lb-start' + (mc >= 3 && fc >= 3 && !adm ? ' hot' : '');
    stm.textContent = txt;
  }
}

function lobbyTrack(){
  const s = sock.track(LOBBY, {uid:myUid(), nick:myNick(), g: st.profile.gender === 'f' ? 'f' : 'm', age: st.profile.age || '', mbti: st.profile.mbti || '',
    avatarId: myAvatarId(),
    joinTs: st.joinTs || (st.joinTs = Date.now()), ready: !!st.ready, ts: Date.now()});
  return s;
}
function enterLobby(){
  if(isAdminPreview()) adminCleanup();
  LB.active = false; lbStopInput();
  clearTimeout(st.openTimer); st.openTimer = null; st.openSeen = false; st.openKey = ''; st.lobbyCand = null;
  st.lobbyWaves = []; st.lobbyRaw = {}; st.lobbyNorm = {};
  st.ready = false;
  st.screen = 'lobby'; st.inLobby = true;
  if(sock.topics[LOBBY]) sock.leave(LOBBY);
  showLobby();
  sock.connect();
  sock.join(LOBBY, {
    onEvent: onLobbyEvent,
    onPresence: onLobbyPresence,
    onJoin: ()=>{ lobbyTrack(); }
  });
}
function onLobbyPresence(evt, payload){
  presApply(st.lobbyRaw, evt, payload);
  st.lobbyNorm = presNorm(st.lobbyRaw);
  onLobbyChange();
}
function onLobbyEvent(evt, payload){
  if(evt === 'lounge_pos'){ onLoungeEvent(evt, payload); return; }
  if(evt === 'lobby_wave' && payload && payload.uid){
    st.lobbyWaves.push({uid:payload.uid, nick:payload.nick || '라이더', g:payload.g === 'f' ? 'f' : 'm', phrase:Math.max(0, Math.min(DT.waves.length - 1, Number(payload.phrase) || 0)), ts:Number(payload.ts) || Date.now()});
    st.lobbyWaves = st.lobbyWaves.slice(-6);
    sfx('tap'); updateLobbyDom(); updateWaitroomDom();
    return;
  }
  if(evt === 'room_open' && payload && payload.roomId && Array.isArray(payload.members)){
    if((st.screen !== 'lobby' && st.screen !== 'waitroom') || sess) return;
    if(!payload.members.some(m=>m && m.uid === myUid())) return;
    st.openSeen = true;
    clearTimeout(st.openTimer); st.openTimer = null;
    enterRoom(payload);
  }
}
function lobbyCandidates(norm){
  const now = Date.now();
  const arr = Object.values(norm).filter(m=>m && m.uid && m.ready !== false && !(st.skipUntil[m.uid] > now));
  const sortJoin = (a, b)=> ((Number(a.joinTs) || 0) - (Number(b.joinTs) || 0)) || (a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0);
  const ms = arr.filter(m=>m.g !== 'f').sort(sortJoin);
  const fs = arr.filter(m=>m.g === 'f').sort(sortJoin);
  if(ms.length < DT.need.m || fs.length < DT.need.f) return null;
  const mm = ms.slice(0, 3).sort((a, b)=> a.uid < b.uid ? -1 : 1);
  const ff = fs.slice(0, 3).sort((a, b)=> a.uid < b.uid ? -1 : 1);
  const members = mm.map((x, i)=>({uid:x.uid, g:'m', idx:i, nick:x.nick || '라이더'})).concat(ff.map((x, i)=>({uid:x.uid, g:'f', idx:i, nick:x.nick || '라이더'})));
  return {mm:mm, ff:ff, members:members};
}
function onLobbyChange(){
  const inRoomScreen = (st.screen === 'lobby' || st.screen === 'waitroom');
  if(!inRoomScreen || !st.inLobby || sess) { updateLobbyDom(); return; }
  if(st.screen === 'waitroom') updateWaitroomDom(); else updateLobbyDom();
  const cand = lobbyCandidates(st.lobbyNorm);
  st.lobbyCand = cand;
  if(!cand) return;
  const me = myUid();
  if(!cand.members.some(m=>m.uid === me)) return;
  const sorted = cand.members.map(m=>m.uid).sort();
  const key = sorted.join(',');
  if(st.openSeen && st.openKey === key) return;
  if(st.openKey === key && st.openTimer) return;
  clearTimeout(st.openTimer); st.openTimer = null;
  st.openKey = key;
  const idx = sorted.indexOf(me);
  const host = sorted[0];
  const payload = {roomId: detRoomId(sorted), epoch:1, host:host, rounds:DT.rounds, roundSec:DT.roundSec, members:cand.members, openTs:Date.now()};
  st.openTimer = setTimeout(()=>{
    st.openTimer = null;
    if((st.screen !== 'lobby' && st.screen !== 'waitroom') || !st.inLobby || sess) return;
    sock.send(LOBBY, 'room_open', payload);
    st.openSeen = true;
    enterRoom(payload);
  }, idx * DT.hostStepMs);
}

/* ---------- D. 방(ROOM) ---------- */
function myWire(){
  const p = st.profile; const G = SR.G || {};
  const male = p.gender !== 'f';
  const gd = male ? 'male' : 'female';
  const gm = (A.GENDER && A.GENDER[gd]) || {hair: male ? 'short' : 'long', hairColor: male ? 0x1b1410 : 0x241a15};
  const of = G.outfit || {};
  /* v31 P1 — 소개팅 사복 팔레트(화사한 니트·셔츠·코트) — uid 해시로 결정론적 배정(양쪽 화면 동일) */
  const dout = dateOutfitFor(myUid(), male ? 'm' : 'f') || {};
  return {
    nick: myNick(), gender: male ? 'm' : 'f', age: p.age || '', mbti: p.mbti || '', job: p.job || '', appeal: p.appeal || '', kw: (p.kw || []).slice(0, 3), showStats: !!p.showStats,
    stats: p.showStats ? myStats() : null,
    hair: gm.hair, hairColor: gm.hairColor,
    coat: dout.coat || (of.jacket && of.jacket.color) || '#f1e3c8', jacketStyle: dout.jacketStyle || 'jacket',
    pants: dout.pants || (of.pants && of.pants.color) || '#46536e', cosmetic: G.cosmetic || null, avatarId: myAvatarId()
  };
}
function dateOutfitFor(uid, g){
  const list = (DT.dateOutfits && DT.dateOutfits[g === 'f' ? 'f' : 'm']) || [];
  if(!list.length) return null;
  return list[hashStr('datefit|' + String(uid || '') + '|' + (g === 'f' ? 'f' : 'm')) % list.length];
}
function enterRoom(payload){
  if(sess) return;
  clearTimeout(st.openTimer); st.openTimer = null;
  st.inLobby = false;
  // 호스트는 로스터 확정 전까지 로비 채널에 남아 room_open을 재방송한다(유실 대비) · 다른 멤버는 로비를 바로 떠난다
  if(payload.host !== myUid()) sock.leave(LOBBY);
  const roomId = payload.roomId;
  sess = st.sess = {
    roomId: roomId, host: payload.host || '', epoch: payload.epoch || 1,
    members: (payload.members || []).slice(), profiles: {}, acks: {}, gone: {}, present: {}, roomRaw: {},
    phase: 'joining', rosterSent: false, roster: null, rounds: null, joinedAt: 0,
    r: -1, startTs: 0, questionId: null, pairs: null, pair: null, pairTopic: null, pairJoined: false, oppUid: null, oppProfile: null,
    chat: [], lastChatAt: 0, lastReactAt: 0, reactUntil: {}, reactSent: 0, reactIn: [], chatInTs: [],
    memos: {}, memoCur: null, memoDeadline: 0,
    hostAdvance: null, voteDeadline: 0, voted: false, myVote: undefined, votes: {}, voteFinalized: false, voteReqAt: 0,
    resultApplied: false, result: null, myMatchUid: null, rewarded: false, restGranted: false, emptyChair: false, ended: false,
    pendingTakeover: false, newHost: '', takeoverAt: 0, ballotJoined: {}, rejoinTries: 0, joined: false, lastOpenBc: 0
  };
  sess.roomTopic = roomTopic(roomId);
  sess.openPayload = payload;
  sess.profiles[myUid()] = myWire();
  sock.join(sess.roomTopic, {onEvent: onRoomEvent, onPresence: onRoomPresence, onJoin: onRoomJoin});
  // 비밀 투표 토픽: 나는 내 것, 호스트는 6명 전부(투표자+호스트 2명만)
  joinBallot(myUid());
  if(sess.host === myUid()){
    for(const m of sess.members) if(m && m.uid) joinBallot(m.uid);
  }
  showJoining();
}
function joinBallot(uid){
  if(!sess || sess.ballotJoined[uid]) return;
  sess.ballotJoined[uid] = true;
  sock.join(ballotTopicOf(sess.roomId, uid), {
    onEvent: (evt, payload)=>{ if(evt === 'vote' && payload && payload.uid) hostRecordVote(payload.uid, payload.pick, payload.ts); }
  });
}
function onRoomJoin(){
  if(!sess) return;
  sess.joined = true; sess.joinedAt = Date.now();
  sock.track(sess.roomTopic, {uid: myUid(), nick: myNick(), g: st.profile.gender === 'f' ? 'f' : 'm', joinTs: st.joinTs || Date.now(), ts: Date.now()});
  sock.send(sess.roomTopic, 'room_hello', {uid: myUid(), rejoin:false, profile: myWire()});
  if(sess.host === myUid() && !sess.ballotJoined[myUid()]){ joinBallot(myUid()); for(const m of sess.members) joinBallot(m.uid); }
}
function onRoomPresence(evt, payload){
  if(!sess) return;
  presApply(sess.roomRaw, evt, payload);
  const norm = presNorm(sess.roomRaw);
  const prev = sess.present || {};
  for(const uid of Object.keys(prev)){
    if(!norm[uid] && uid !== myUid()) onMemberLeft(uid);
  }
  sess.present = {};
  for(const uid of Object.keys(norm)) sess.present[uid] = true;
}
function onMemberLeft(uid){
  if(!sess || sess.gone[uid]) return;
  sess.gone[uid] = true;
  if(uid === sess.oppUid && (sess.phase === 'round' || sess.phase === 'memo')) oppLeft();
  if(uid === sess.host && uid !== myUid()){
    const remaining = sess.members.filter(m=>m.uid !== uid && !sess.gone[m.uid]).map(m=>m.uid).sort();
    if(remaining.length){
      sess.newHost = remaining[0]; sess.takeoverAt = Date.now() + 300; sess.pendingTakeover = true;
    }
  }
}

/* ---------- ROOM 이벤트 ---------- */
function onRoomEvent(evt, p){
  if(!sess || !p) return;
  if(evt === 'room_hello'){
    if(p.uid && p.profile) sess.profiles[p.uid] = p.profile;
    if(sess.host === myUid() && sess.phase === 'joining' && !sess.rosterSent) hostTick(Date.now());
    if(sess.phase === 'round' || sess.phase === 'memo' || sess.phase === 'final') refreshOppProfile();
    return;
  }
  if(evt === 'room_roster'){
    if(sess.phase !== 'joining' && sess.phase !== 'readycheck') return;
    if((p.epoch || 1) < (sess.epoch || 1)) return;
    sess.roster = p; sess.rounds = p.rounds; sess.epoch = p.epoch || sess.epoch; sess.host = p.host || sess.host;
    if(Array.isArray(p.members)){
      sess.members = p.members.map(m=>({uid:m.uid, g:m.g, idx:m.idx, nick:m.nick}));
      for(const m of p.members) if(m && m.uid && m.profile) sess.profiles[m.uid] = m.profile;
    }
    sess.phase = 'readycheck';
    sess.ackDeadline = Date.now() + DT.warmupSec * 1000;
    sess.acked = false; sess.acks = sess.acks || {};
    showReadyCheck();
    return;
  }
  if(evt === 'ready_check'){
    if(sess.phase === 'readycheck' || sess.phase === 'joining'){ sess.ackDeadline = Number(p.deadline) || (Date.now() + DT.warmupSec * 1000); }
    return;
  }
  if(evt === 'room_ack'){
    if(p.uid){ sess.acks[p.uid] = true; }
    return;
  }
  if(evt === 'round_start'){
    if((p.epoch || 0) < (sess.epoch || 0)) return;
    if(sess.phase === 'result') return;
    startRound(p);
    return;
  }
  if(evt === 'round_end'){ return; }
  if(evt === 'vote_open'){
    if(sess.phase === 'result') return;
    startFinal(p);
    return;
  }
  if(evt === 'vote_req'){
    if(sess.voted && sess.myVote !== undefined){
      sock.send(ballotTopicOf(sess.roomId, myUid()), 'vote', {uid: myUid(), pick: sess.myVote, ts: Date.now()});
    }
    if(p.deadline) sess.voteDeadline = Number(p.deadline);
    return;
  }
  if(evt === 'vote_result'){
    applyResult(p);
    return;
  }
  if(evt === 'host_takeover'){
    if(p.host && p.host !== sess.host){ sess.host = p.host; sess.epoch = Math.max(sess.epoch || 1, Number(p.epoch) || 1); sess.pendingTakeover = false; }
    return;
  }
  if(evt === 'room_sync'){
    if(p.phase === 'final' && sess.phase !== 'final' && sess.phase !== 'result'){ startFinal({deadline: p.deadline || Date.now() + DT.voteSec * 1000, ballotTopicByUid:{}}); }
    return;
  }
  if(evt === 'room_abort'){
    const uids = Array.isArray(p.uids) ? p.uids.filter(x=>typeof x === 'string') : [];
    for(const u of uids) st.skipUntil[u] = Date.now() + 7000;
    st.readyOffUntil = Date.now() + 7000;   // v31 P2 — 누가 끊겨도 모두 7초 뒤 대기실 자동 복귀(자동 재시도)
    if(uids.indexOf(myUid()) >= 0) st.ready = false;
    const wasPhase = sess.phase;
    cleanupRoom();
    if(wasPhase === 'readycheck' || wasPhase === 'joining'){ toast('😢 한 명이 응답하지 않아 대기방으로 돌아왔어요', '', 2600); }
    if(st.open) enterLobby();
    return;
  }
  if(evt === 'room_close'){
    cleanupRoom();
    if(st.open){ if(p.reason === 'empty') toast('방이 종료됐어요', '', 2200); enterLobby(); }
    return;
  }
}

/* ---------- 방 정리 ---------- */
function leavePairTopic(){
  if(sess && sess.pairTopic){ sock.leave(sess.pairTopic); sess.pairTopic = null; sess.pairJoined = false; }
}
function cleanupRoom(){
  if(!sess) return;
  if(sess.pairTopic) sock.leave(sess.pairTopic);
  if(sess.roomTopic) sock.leave(sess.roomTopic);
  for(const uid in sess.ballotJoined) sock.leave(ballotTopicOf(sess.roomId, uid));
  sess = st.sess = null;
  st.finalPick = null; st.memoDraft = null;
  hideScene();
}
function abortRoom(uids){
  if(!sess) return;
  const list = (uids || []).slice();
  sock.send(sess.roomTopic, 'room_abort', {reason:'noshow', uids:list});
  for(const u of list) st.skipUntil[u] = Date.now() + 7000;
  st.readyOffUntil = Date.now() + 7000;   // v31 P2 — 7초 쿨다운 뒤 대기실로 자동 복귀
  if(list.indexOf(myUid()) >= 0) st.ready = false;
  cleanupRoom();
  if(st.open) enterLobby();
}
/* ---------- D-2. 준비 확인(10초) ---------- */
function showJoining(){
  st.screen = 'joining'; setWrapMode('dt-opaque');
  dtBody.innerHTML = '<div class="dt-screen dt-joining"><div class="dt-spin">💘</div><b>방에 입장하는 중…</b><i>6명의 프로필을 모으고 있어요</i></div>';
}
function showReadyCheck(){
  st.screen = 'readycheck'; setWrapMode('dt-opaque');
  const ms = sess.members.map(m=>{
    const pr = sess.profiles[m.uid] || {};
    return '<div class="dt-rcard ' + (m.g === 'f' ? 'f' : 'm') + (m.uid === myUid() ? ' me' : '') + '"><b>' + avatarBadge(m.g) + ' ' + esc((pr.nick || m.nick || '라이더')) + (m.uid === myUid() ? ' <em>나</em>' : '') + '</b><i>' + esc([pr.age, pr.mbti, pr.job].filter(Boolean).join(' · ') || '프로필') + '</i></div>';
  }).join('');
  let h = '<div class="dt-screen dt-ready" id="dtReady">';
  h += '<div class="dt-ready-title">💘 6명이 모였어요!</div><div class="dt-ready-sub">시작할게요 — 아래 버튼으로 준비를 확인해 주세요</div>';
  h += '<div class="dt-ready-cd" id="dtReadyCd">' + DT.warmupSec + '</div>';
  h += '<div class="dt-ready-list">' + ms + '</div>';
  h += '<button class="dt-btn pink big" type="button" data-dt="ack" id="dtAckBtn">네, 좋아요! 👍</button>';
  h += '<button class="dt-btn ghost" type="button" data-dt="leaveReady">나가기</button>';
  h += '</div>';
  dtBody.innerHTML = h;
  sfx('bell'); haptic(20);
}
function ackReady(){
  if(!sess || st.screen !== 'readycheck' || sess.acked) return;
  sess.acked = true; sess.acks[myUid()] = true;
  sock.send(sess.roomTopic, 'room_ack', {uid: myUid(), ok:true});
  const b = $('dtAckBtn'); if(b){ b.textContent = '✅ 준비 완료! 곧 시작해요…'; b.disabled = true; }
  sfx('ok');
  if(sess.host === myUid()) hostTick(Date.now());
}
function buildRoster(){
  const mems = sess.members.slice();
  const mm = mems.filter(m=>m.g !== 'f').sort((a, b)=>a.idx - b.idx);
  const ff = mems.filter(m=>m.g === 'f').sort((a, b)=>a.idx - b.idx);
  const rounds = [];
  for(let r = 0; r < DT.rounds; r++){
    const arr = [];
    for(let i = 0; i < 3; i++){
      arr.push({k:i, m:mm[i].uid, f:ff[(i + r) % 3].uid, topic: pairTopicOf(sess.roomId, r, i)});
    }
    rounds.push(arr);
  }
  const members = mm.map(m=>({uid:m.uid, idx:m.idx, g:'m', nick:(sess.profiles[m.uid] && sess.profiles[m.uid].nick) || m.nick || '라이더', profile: sess.profiles[m.uid] || {}}))
    .concat(ff.map(m=>({uid:m.uid, idx:m.idx, g:'f', nick:(sess.profiles[m.uid] && sess.profiles[m.uid].nick) || m.nick || '라이더', profile: sess.profiles[m.uid] || {}})));
  return {epoch: sess.epoch, host: sess.host, roomId: sess.roomId, members: members, rounds: rounds};
}
function sendRoster(){
  if(!sess || sess.rosterSent) return;
  sess.rosterSent = true;
  const roster = buildRoster();
  sess.roster = roster; sess.rounds = roster.rounds; sess.members = roster.members.map(m=>({uid:m.uid, g:m.g, idx:m.idx, nick:m.nick}));
  // host도 투표 토픽 6개 조인(로스터 확정 후)
  for(const m of roster.members) joinBallot(m.uid);
  sock.send(sess.roomTopic, 'room_roster', roster);
  if(sock.topics[LOBBY]) sock.leave(LOBBY);   // 호스트 — 로스터 확정 후 로비 채널 정리
  sess.phase = 'readycheck';
  sess.ackDeadline = Date.now() + DT.warmupSec * 1000;
  sess.acked = false;
  sock.send(sess.roomTopic, 'ready_check', {deadline: sess.ackDeadline, epoch: sess.epoch});
  showReadyCheck();
}

/* ---------- E. 라운드 ---------- */
function questionFor(roomId, r){
  const b = DT.balance[hashStr(roomId + '|q|' + r) % DT.balance.length];
  return b.id;
}
function balanceById(id){ return DT.balance.find(b=>b.id === id) || DT.balance[0]; }
function iceFor(roomId, r){
  const h = hashStr(roomId + '|ice|' + r);
  const out = [];
  for(let i = 0; i < 3; i++) out.push(DT.icebreakers[(h + i * 5) % DT.icebreakers.length]);
  return out;
}
function pairOfRound(rounds, r, uid){
  const arr = (rounds && rounds[r]) || [];
  for(const p of arr){ if(p.m === uid || p.f === uid) return p; }
  return null;
}
function hostStartRound(r){
  if(!sess) return;
  const pairs = sess.rounds[r];
  const startTs = Date.now() + DT.roundLeadSec * 1000;
  const payload = {epoch: sess.epoch, r: r, startTs: startTs, questionId: questionFor(sess.roomId, r), pairs: pairs};
  sock.send(sess.roomTopic, 'round_start', payload);
  startRound(payload);
}
function startRound(p){
  if(!sess) return;
  const roomId = sess.roomId;
  sess.r = Number(p.r) || 0; sess.startTs = Number(p.startTs) || Date.now(); sess.questionId = Number(p.questionId) || 1;
  sess.pairs = p.pairs || (sess.rounds && sess.rounds[sess.r]) || [];
  sess.phase = 'round'; sess.ended = false; sess.endedAt = 0;
  sess.chat = []; sess.reactInTs = []; sess.reactSent = 0; sess.lastReactAt = 0; sess.reactUntil = {}; sess.lastChatAt = 0; sess.chatIn = [];
  sess.memoCur = null; sess.acked = false; sess.oppLeftSeen = false;
  const pair = pairOfRound(sess.rounds, sess.r, myUid()) || (sess.pairs.find(x=>x.m === myUid() || x.f === myUid()) || null);
  leavePairTopic();
  sess.pair = pair; sess.oppUid = pair ? (pair.m === myUid() ? pair.f : pair.m) : null;
  sess.oppProfile = (sess.oppUid && sess.profiles[sess.oppUid]) || null;
  sess.emptyChair = !!(sess.oppUid && (sess.gone[sess.oppUid] || isBlockedUid(sess.oppUid)));
  if(sess.oppUid && isBlockedUid(sess.oppUid)) sess.emptyChair = true;
  if(!sess.emptyChair && pair){
    sess.pairTopic = pair.topic; sess.pairJoined = true;
    if(!sess.admin){
      const tp = pair.topic;
      sock.join(tp, {onEvent: (evt, payload)=>{ if(sess && sess.pairTopic === tp) onPairEvent(evt, payload); }, onJoin: ()=>{ /* joined */ }});
    }
  }
  showRound();
  buildOrUpdateScene();
  sfx('bell'); haptic(15);
}
function refreshOppProfile(){
  if(!sess || !sess.oppUid) return;
  const pr = sess.profiles[sess.oppUid];
  if(pr){ sess.oppProfile = pr; if(SC.oppProfile !== pr) applyOppLook(pr); syncRoundOppThumb(pr); }
}
/* v31 P5 — 1:1 상단 상대 아바타 썸네일(avatarId 변경 시 즉시 반영 · 없으면 성별 기본) */
function syncRoundOppThumb(pr){
  const img = $('dtOppThImg'); if(!img) return;
  const p = pr || (sess && sess.oppProfile) || {};
  const u = avThumbUrl(p.avatarId, p.gender);
  if(img.getAttribute('src') !== u) img.setAttribute('src', u);
  img.alt = oppNick();
}
function oppNick(){ return isBlockedUid(sess && sess.oppUid) ? DT.copy.blockedUser : ((sess && sess.oppProfile && sess.oppProfile.nick) || (sess && sess.oppUid ? '상대' : '상대')); }
function roundEl(){ return sess ? (Date.now() - sess.startTs) / 1000 : 0; }

function showRound(){
  st.screen = 'round'; setWrapMode('dt-scene');
  const opp = sess.oppProfile || {};
  const rno = sess.r + 1;
  const b = balanceById(sess.questionId);
  const ices = iceFor(sess.roomId, sess.r);
  let h = '<div class="dt-screen dt-round" id="dtRound">';
  h += '<div class="dt-topbar">' +
       '<button class="dt-more" type="button" data-dt="more" aria-label="더보기 · 신고·차단·중도 퇴장">···</button>' +
       avThumbHtml(opp.avatarId, opp.gender, 'dt-head-av', oppNick(), 'dtOppThImg') +
       '<div class="dt-head"><b id="dtRoundTitle">💘 새로운 인연</b><i id="dtRoundSub">· ' + esc(oppNick()) + '</i></div>' +
       '<div class="dt-clock" id="dtClock">' + mmss(DT.roundSec) + '</div>' +
       '</div>';
  h += '<button class="dt-closecam" type="button" data-dt="closecam" id="dtCloseCam">🔍 상대 크게</button>';
  h += '<div class="dt-safety" id="dtSafety">' + (isAdminPreview() ? '🛠️ <b>관리자 테스트 미리보기 · 일반 매칭 미포함</b> · ' : '') + esc(DT.copy.safety) + '</div>';
  h += '<div class="dt-intro" id="dtIntro">' +
       '<div class="dt-intro-n">두근두근… 오늘의 ' + rno + '번째 상대</div>' +
       '<div class="dt-intro-cd" id="dtIntroCd">3</div>' +
       '<div class="dt-intro-card" id="dtIntroCard"></div>' +
       '</div>';
  h += '<div class="dt-bal hidden" id="dtBal">' +
       '<div class="dt-bal-tag">⚖️ 오늘의 밸런스 질문</div>' +
       '<div class="dt-bal-q" id="dtBalQ">' + esc(b.topic) + '</div>' +
       '<div class="dt-bal-opts">' +
       '<button class="dt-bal-btn a" type="button" data-dt="bal" data-ab="a" id="dtBalA">A · ' + esc(b.a) + '</button>' +
       '<span class="dt-bal-vs">vs</span>' +
       '<button class="dt-bal-btn b" type="button" data-dt="bal" data-ab="b" id="dtBalB">B · ' + esc(b.b) + '</button>' +
       '</div><div class="dt-bal-hint">💬 답은 채팅으로!</div>' +
       '</div>';
  h += '<div class="dt-empty hidden" id="dtEmpty"><div class="dt-empty-ico">🪑</div><b>' + esc(DT.copy.emptyChair) + '</b><i>' + esc(DT.copy.emptyChairSub) + '</i></div>';
  h += '<div class="dt-chatzone">';
  h += '<div id="dtChat" class="dt-chat" role="log" aria-live="polite"></div>';
  h += '<div id="dtIceRow" class="dt-ice">' + ices.map((t, i)=>'<button class="dt-chip" type="button" data-dt="ice" data-i="' + i + '">' + esc(t) + '</button>').join('') + '</div>';
  h += '<div class="dt-reactrow" id="dtReactRow">';
  for(const rc of DT.reactions) h += '<button class="dt-react" type="button" data-dt="react" data-kind="' + rc.id + '" aria-label="' + esc(rc.label) + '">' + rc.icon + '</button>';
  h += '<button class="dt-gift-btn" type="button" data-dt="giftOpen" aria-label="매너 선물 보내기">🎁 선물</button>';
  h += '<span class="dt-react-hint" id="dtReactHint">리액션 무료</span></div>';
  h += '<form id="dtForm" class="dt-form" autocomplete="off">' +
       '<input id="dtInput" class="dt-input" type="text" maxlength="140" placeholder="1:1 메시지 입력 (최대 140자)" aria-label="1:1 메시지 입력">' +
       '<button type="submit" class="dt-send" id="dtSend">전송</button></form>';
  h += '</div>';
  h += '</div>';
  dtBody.innerHTML = h;
  if(st.closeCam){ st.closeCam = false; }
  updateRoundDom(roundEl());
}
function updateRoundDom(el){
  if(st.screen !== 'round' || !sess) return;
  const intro = $('dtIntro'), bal = $('dtBal'), clock = $('dtClock'), title = $('dtRoundTitle'), sub = $('dtRoundSub');
  const safety = $('dtSafety'), ice = $('dtIceRow'), empty = $('dtEmpty'), form = $('dtForm'), react = $('dtReactRow');
  if(!clock) return;
  const remain = DT.roundSec - el;
  clock.textContent = el < 0 ? mmss(Math.max(0, -el)) : mmss(Math.max(0, remain));
  clock.classList.toggle('neon', el >= 45);
  wrap.classList.toggle('dt-neon', el >= 45 && el < DT.roundSec);
  if(el < 0){
    if(title) title.textContent = '💘 ' + (sess.r + 1) + '번째 상대';
    if(sub) sub.textContent = '';
    if(intro){
      intro.classList.remove('hidden');
      const cd = $('dtIntroCd'); if(cd) cd.textContent = String(Math.max(1, Math.ceil(-el)));
      const card = $('dtIntroCard');
      if(card && card.dataset.k !== String(sess.oppUid)){
        card.dataset.k = String(sess.oppUid);
        const p = sess.oppProfile || {};
        card.innerHTML = avThumbHtml(p.avatarId, p.gender, 'dt-intro-av', oppNick()) +
          '<div class="dt-intro-nick">' + avatarBadge(p.gender) + ' ' + esc(oppNick()) + '</div>' +
          '<div class="dt-intro-meta">' + esc([p.age, p.mbti, p.job].filter(Boolean).join(' · ') || '프로필') + '</div>' +
          '<div class="dt-intro-appeal">"' + esc(p.appeal || '말 걸어 주세요 😄') + '"</div>';
      }
    }
  } else if(intro){ intro.classList.add('hidden'); }
  if(el >= 0 && title){ title.textContent = '💘 새로운 인연'; if(sub) sub.textContent = '· ' + oppNick(); }
  if(bal) bal.classList.toggle('hidden', !(el >= 20 && el < 45) || sess.emptyChair);
  if(safety) safety.classList.toggle('shrink', el >= 10);
  if(ice){
    ice.classList.toggle('hidden', !(el >= 0 && el < 20) || sess.emptyChair);
    if(el >= 20 && !ice.dataset.used) ice.dataset.used = '1';
    if(el < 20) ice.dataset.used = '';
  }
  if(empty){
    empty.classList.toggle('hidden', !sess.emptyChair);
    form && form.classList.toggle('disabled', !!sess.emptyChair);
    react && react.classList.toggle('disabled', !!sess.emptyChair);
  }
  if(el >= DT.roundSec) endRoundLocal();
}
function addChat(m, mine, sys){
  if(!sess) return;
  sess.chat.push({id:m.id || newMsgId(), nick:m.nick || (mine ? myNick() : oppNick()), body:m.body || '', ts:m.ts || Date.now(), mine:!!mine, sys:!!sys});
  if(sess.chat.length > 60) sess.chat.splice(0, sess.chat.length - 60);
  renderChat();
}
function renderChat(){
  const box = $('dtChat'); if(!box || !sess) return;
  const blocked = isBlockedUid(sess.oppUid);
  box.innerHTML = sess.chat.map(m=>{
    if(m.sys) return '<div class="dt-cmsg sys">' + esc(m.body) + '</div>';
    return '<div class="dt-cmsg ' + (m.mine ? 'mine' : 'them') + '"><b>' + esc(m.mine ? '나' : (blocked ? DT.copy.blockedUser : m.nick)) + '</b><span>' + esc(m.body) + '</span></div>';
  }).join('');
  box.scrollTop = box.scrollHeight;
}
function hint(text, ms){
  const el = $('dtReactHint'); if(el){ el.textContent = text; el.classList.add('warn');
    clearTimeout(hint._t); hint._t = setTimeout(()=>{ const e2 = $('dtReactHint'); if(e2){ e2.textContent = '리액션 무료'; e2.classList.remove('warn'); } }, ms || 2200); }
}
function canChat(){
  if(!sess || st.screen !== 'round' || sess.emptyChair) return false;
  if(isBlockedUid(sess.oppUid)) return false;
  if(Date.now() < st.chatLockUntil) return false;
  const el = roundEl(); return el >= 0 && el < DT.roundSec;
}
function sendChat(raw){
  if(!sess || st.screen !== 'round') return;
  if(sess.emptyChair){ hint('지금은 빈 의자라 보낼 수 없어요'); return; }
  if(isBlockedUid(sess.oppUid)){ hint('차단한 사용자에게는 보낼 수 없어요'); return; }
  const el = roundEl();
  if(el < 0){ hint('곧 시작해요!'); return; }
  if(el >= DT.roundSec){ hint('라운드가 끝났어요'); return; }
  if(Date.now() < st.chatLockUntil){ hint('잠시 후 다시 보내 주세요'); return; }
  const now = Date.now();
  if(now - sess.lastChatAt < DT.chatCdMs){ hint('천천히! 1.5초에 한 번만 보낼 수 있어요'); return; }
  const mc = maskContact(raw);
  let t = mc.text;
  if(mc.hit){
    st.contactHits = (st.contactHits || 0) + 1;
    toast('⚠️ 연락처·계좌·SNS는 보낼 수 없어요 — ● 처리했어요', 'warn', 2600);
    if(st.contactHits >= 3){ st.chatLockUntil = Date.now() + 10000; st.contactHits = 0; toast('🚫 연락처 유도 반복 — 10초 입력 잠금', 'warn', 2600); }
  }
  const f = (SR.Chat && SR.Chat.filterOutgoing) ? SR.Chat.filterOutgoing(t) : {ok: t.trim().length > 0, text:t.trim(), masked:false};
  if(!f.ok){ hint(f.msg || '보낼 수 없어요'); return; }
  if(f.masked) hint('⚠️ 일부 표현은 필터로 가려졌어요');
  sess.lastChatAt = now;
  const msg = {id: newMsgId(), uid: myUid(), nick: myNick(), body: f.text, ts: now};
  addChat(msg, true);
  if(sess.pairTopic) sock.send(sess.pairTopic, 'chat', msg);
  if(sess.admin) adminEcho('chat', f.text);
  const inp = $('dtInput'); if(inp){ inp.value = ''; }
  sfx('tap');
}
function onPairEvent(evt, p){
  if(!sess || !p) return;
  if(evt === 'chat'){
    if(!p.uid || p.uid === myUid()) return;
    if(isBlockedUid(p.uid)) return;
    const now = Date.now();
    sess.chatIn = (sess.chatIn || []).filter(t=> now - t < 1500);
    if(sess.chatIn.length >= 8) return;
    const mc = maskContact(p.body);
    const fin = (SR.Chat && SR.Chat.filterIncoming) ? SR.Chat.filterIncoming(mc.text) : mc.text;
    if(!fin) return;
    sess.chatIn.push(now);
    addChat({id:p.id, nick:(sess.oppProfile && sess.oppProfile.nick) || p.nick || '상대', body:fin, ts:Number(p.ts) || now}, false);
    sfx('chime');
    return;
  }
  if(evt === 'react'){
    if(!p.uid || p.uid === myUid()) return;
    if(isBlockedUid(p.uid)) return;
    applyReactVisual(p.kind, 'opp');
    if(p.kind === 'coffee') addChat({body:'☕ ' + oppNick() + '님이 아메리카노를 건넸어요!'}, false, true);
    return;
  }
  if(evt === 'gift'){
    if(!p.uid || p.uid === myUid()) return;
    if(isBlockedUid(p.uid)) return;
    receiveGift(p.giftId, p.uid, 'round', p.id);
    return;
  }
  if(evt === 'bye'){
    if(p.uid && p.uid !== myUid()) oppLeft();
    return;
  }
}
function oppLeft(){
  if(!sess || sess.emptyChair) return;
  sess.emptyChair = true; sess.oppLeftSeen = true;
  leavePairTopic();
  if(SC.opp && SC.opp.root) SC.opp.root.visible = false;
  const empty = $('dtEmpty'); if(empty) empty.classList.remove('hidden');
  const form = $('dtForm'); if(form) form.classList.add('disabled');
  const react = $('dtReactRow'); if(react) react.classList.add('disabled');
  addChat({body:'🪑 ' + DT.copy.emptyChair}, false, true);
  toast('🪑 ' + DT.copy.emptyChair, '', 2400);
  sfx('lose');
}
function sendReact(kind){
  if(!sess || st.screen !== 'round' || sess.emptyChair) return;
  if(isBlockedUid(sess.oppUid)) return;
  const el = roundEl(); if(el < 0 || el >= DT.roundSec) return;
  const now = Date.now();
  if(now - (sess.lastReactAt || 0) < DT.reactCdMs){ hint('조금만 천천히!'); return; }
  if(now < (sess.reactUntil[kind] || 0)){ hint('조금만 천천히!'); return; }
  if((sess.reactSent || 0) >= DT.reactMaxPerRound){ hint('리액션은 라운드당 12회까지!'); return; }
  sess.lastReactAt = now; sess.reactUntil[kind] = now + DT.reactKindCdMs; sess.reactSent = (sess.reactSent || 0) + 1;
  if(sess.pairTopic) sock.send(sess.pairTopic, 'react', {uid: myUid(), kind: kind, ts: now});
  applyReactVisual(kind, 'me');
  if(kind === 'coffee') addChat({body:'☕ 내가 아메리카노를 건넸어요!'}, true, true);
  if(sess.admin) adminEcho('react', kind);
  sfx(kind === 'laugh' ? 'coin' : kind === 'heart' ? 'ok' : 'tap');
}
function endRoundLocal(){
  if(!sess || sess.ended) return;
  sess.ended = true; sess.endedAt = Date.now();
  leavePairTopic();
  sess.memoCur = {stars:'', memo:''};
  sess.memoDeadline = Date.now() + DT.memoSec * 1000;
  if(sess.host === myUid() && !sess.hostAdvance){
    sess.hostAdvance = {at: sess.memoDeadline, r: sess.r};
  }
  if(sess.emptyChair && !sess.restGranted){
    sess.restGranted = true;
    addEnergy(DT.reward.restEnergy);
    toast('🧘 잠깐 휴식 보너스 · ⚡ 기력 +' + DT.reward.restEnergy, '', 2200);
  }
  showMemo();
}

/* ---------- F. 비밀 메모 (12초 · 절대 전송 안 됨) ---------- */
function showMemo(){
  st.screen = 'memo'; setWrapMode('dt-scene dt-memo');
  const oppP = (sess && sess.oppProfile) || {};
  let h = '<div class="dt-screen dt-memo" id="dtMemo">';
  h += '<div class="dt-memo-who">' + avThumbHtml(oppP.avatarId, oppP.gender, 'dt-memo-av', oppNick()) +
       '<div class="dt-memo-head">💭 방금 <b>' + esc(oppNick()) + '</b> 어땠나요?</div></div>';
  h += '<div class="dt-memo-cd" id="dtMemoCd">' + DT.memoSec + '</div>';
  h += '<div class="dt-stars">' +
       '<button class="dt-star like" type="button" data-dt="memoStar" data-v="like">👀<span>관심</span></button>' +
       '<button class="dt-star ok" type="button" data-dt="memoStar" data-v="ok">😐<span>보통</span></button>' +
       '<button class="dt-star friend" type="button" data-dt="memoStar" data-v="friend">🤝<span>친구</span></button>' +
       '</div>';
  h += '<input id="dtMemoInput" class="dt-input dt-memo-input" type="text" maxlength="20" placeholder="한 줄 메모 (선택 · 20자)" aria-label="비밀 메모 20자" autocomplete="off">';
  h += '<button class="dt-btn pink" type="button" data-dt="memoNext" id="dtMemoNext">다음 상대로 →</button>';
  h += '<div class="dt-note">🔒 메모는 <b>내 기기에만</b> 저장되고 상대에게 절대 전송되지 않아요</div>';
  h += '</div>';
  dtBody.innerHTML = h;
}
function saveMemoAndClose(auto){
  if(!sess || st.screen !== 'memo') return;
  const cur = sess.memoCur || {stars:'', memo:''};
  const stars = cur.stars || 'ok';
  let memo = cur.memo || '';
  const inp = $('dtMemoInput');
  if(inp && inp.value.trim()) memo = inp.value;
  if(memo){
    const mc = maskContact(memo);
    if(mc.hit){ toast('⚠️ 연락처·계좌는 메모에도 저장 안 돼요 — ● 처리했어요', 'warn', 2400); memo = mc.text; }
    const f = (SR.Chat && SR.Chat.filterOutgoing) ? SR.Chat.filterOutgoing(memo) : {ok:true, text:memo};
    memo = f.ok ? f.text : '';
    if(memo.length > DT.memoMax) memo = memo.slice(0, DT.memoMax);
  }
  if(sess.oppUid) sess.memos[sess.oppUid] = {stars: stars, memo: memo, nick: oppNick(), at: Date.now()};
  sess.memoDone = true;
  sfx('tap');
  showWaiting(sess.r < DT.rounds - 1 ? '다음 상대를 준비하고 있어요…' : '곧 오늘의 마지막 선택이 시작돼요…');
}
function showWaiting(text, keepScene){
  st.screen = 'waiting';
  if(keepScene === false) setWrapMode('dt-opaque'); else setWrapMode('dt-scene');
  dtBody.innerHTML = '<div class="dt-screen dt-joining"><div class="dt-spin">💘</div><b>' + esc(text || '잠시만요…') + '</b><i id="dtWaitSub"></i></div>';
}

/* ---------- G. 최종 선택 (45초) ---------- */
function startFinal(p){
  if(!sess) return;
  sess.phase = 'final'; sess.voteDeadline = Number(p.deadline) || (Date.now() + DT.voteSec * 1000);
  sess.voted = false; sess.myVote = undefined; sess.votes = sess.votes || {}; sess.voteFinalized = false;
  if(sess.r < DT.rounds - 1){ sess.r = DT.rounds - 1; }
  joinBallot(myUid());
  st.finalPick = null;
  showFinal();
  sfx('win');
}
function myOpponentsByRound(){
  const out = [];
  if(!sess || !sess.rounds) return out;
  for(let r = 0; r < DT.rounds; r++){
    const pr = pairOfRound(sess.rounds, r, myUid());
    if(!pr) continue;
    const opp = pr.m === myUid() ? pr.f : pr.m;
    out.push({r: r, uid: opp, profile: sess.profiles[opp] || {}, memo: sess.memos[opp] || null});
  }
  return out;
}
function showFinal(){
  st.screen = 'final'; setWrapMode('dt-scene dt-final');
  const opps = myOpponentsByRound();
  let h = '<div class="dt-screen dt-final" id="dtFinal">';
  h += '<div class="dt-final-head"><b>' + esc(DT.copy.finalTitle) + '</b><span class="dt-vote-cd" id="dtFinalCd">' + mmss(DT.voteSec) + '</span></div>';
  h += '<div class="dt-final-cards" id="dtFinalCards">';
  for(const o of opps){
    const p = o.profile || {};
    const memo = o.memo;
    const starIcon = memo ? ({like:'👀 관심', ok:'😐 보통', friend:'🤝 친구'}[memo.stars || 'ok']) : '';
    h += '<button type="button" class="dt-fcard' + (st.finalPick === o.uid ? ' on' : '') + '" data-dt="finalPick" data-uid="' + esc(o.uid) + '">' +
         profileCardHtml({nick:oppNickOf(o.uid, p), gender: p.gender || (st.profile.gender === 'f' ? 'm' : 'f'), age:p.age, mbti:p.mbti, job:p.job, appeal:p.appeal, kw:p.kw, showStats:p.showStats, stats:p.stats, avatarId:p.avatarId}, {cls:'sm'}) +
         '<div class="dt-fmemo">' + (memo ? ('<b>' + starIcon + '</b> ' + (memo.memo ? '"' + esc(memo.memo) + '"' : '<i>메모 없음</i>')) : '<i>메모 없음</i>') + '</div>' +
         '</button>';
  }
  h += '</div>';
  h += '<div class="dt-final-actions">' +
       '<button class="dt-btn pink big" type="button" data-dt="finalSend" id="dtFinalSend" disabled>❤️ 이 사람과 매칭되기</button>' +
       '<button class="dt-btn ghost" type="button" data-dt="finalPass">🤍 관심 없음 (패스)</button>' +
       '</div>';
  h += '<div class="dt-note">선택은 <b>정확히 1명 또는 패스</b> · 내 표와 나를 안 고른 사람은 절대 공개되지 않아요</div>';
  h += '</div>';
  dtBody.innerHTML = h;
}
function oppNickOf(uid, p){ return isBlockedUid(uid) ? DT.copy.blockedUser : ((p && p.nick) || '라이더'); }
function submitVote(pick){
  if(!sess || sess.voted) return;
  sess.voted = true; sess.myVote = (typeof pick === 'string' && pick) ? pick : null;
  if(sess.host === myUid()) hostRecordVote(myUid(), sess.myVote, Date.now());
  else sock.send(ballotTopicOf(sess.roomId, myUid()), 'vote', {uid: myUid(), pick: sess.myVote, ts: Date.now()});
  st.finalPick = null;
  showWaiting(DT.copy.waitVote);
  const w = $('dtWaitSub'); // waiting screen text is enough
}
function hostRecordVote(uid, pick, ts){
  if(!sess || sess.phase !== 'final' || sess.voteFinalized) return;
  if(!uid) return;
  sess.votes[uid] = (typeof pick === 'string' && pick) ? pick : null;
  sess.voteReqAt = Date.now();
  if(sess.admin){   // 🛠️ 미리보기 — 내 선택 상대는 쌍방으로, 나머지는 패스로 즉시 집계
    for(const m of sess.members){ if(!m || !m.uid || m.uid === myUid()) continue; if(!Object.prototype.hasOwnProperty.call(sess.votes, m.uid)) sess.votes[m.uid] = (pick && m.uid === pick) ? myUid() : null; }
  }
  const eligible = sess.members.filter(m=>m && m.uid && !sess.gone[m.uid]).map(m=>m.uid);
  const allIn = eligible.every(u=> Object.prototype.hasOwnProperty.call(sess.votes, u));
  if(allIn) finalizeVote();
}
function finalizeVote(){
  if(!sess || sess.voteFinalized) return;
  sess.voteFinalized = true;
  const memByUid = {}; for(const m of sess.members) if(m && m.uid) memByUid[m.uid] = m;
  const matched = [];
  const seen = {};
  for(const m of sess.members){
    if(!m || !m.uid || sess.gone[m.uid]) continue;
    const pick = sess.votes[m.uid];
    if(!pick || seen[m.uid]) continue;
    const other = memByUid[pick];
    if(!other || sess.gone[pick]) continue;
    if(other.g === m.g) continue;                                  // 이성만
    if(sess.votes[pick] === m.uid){ matched.push([m.uid, pick]); seen[m.uid] = true; seen[pick] = true; }
  }
  const res = {epoch: sess.epoch, matched: matched, allDone: true, ts: Date.now()};
  sock.send(sess.roomTopic, 'vote_result', res);
  applyResult(res);
}

/* ---------- H. 결과 · 익명 보호 ---------- */
function applyResult(res){
  if(!sess || sess.resultApplied) return;
  sess.resultApplied = true;
  sess.phase = 'result';
  const matched = Array.isArray(res && res.matched) ? res.matched : [];
  const me = myUid();
  let partner = null;
  for(const pair of matched){
    if(!Array.isArray(pair) || pair.length < 2) continue;
    if(pair[0] === me) partner = pair[1];
    else if(pair[1] === me) partner = pair[0];
  }
  sess.result = {matchedCount: matched.length, partner: partner, ts: Date.now()};
  sess.myMatchUid = partner;
  leavePairTopic();
  if(partner){ try{ rememberMatch(partner, sess.profiles[partner] || {}); }catch(e){} }
  let kind = 'nomatch';
  if(partner) kind = 'match';
  else if(sess.myVote === null || sess.myVote === undefined) kind = 'pass';
  const rw = applyReward(kind);
  showResult(kind, partner, matched.length, rw);
}
function healLine(){
  const hs = (D.healSpots || []);
  if(!hs.length) return '';
  const h = hs[Math.floor(Math.random() * hs.length)];
  return (h.icon || '🌙') + ' ' + (h.name || '') + ' — ' + (h.line || '');
}
function showResult(kind, partnerUid, matchedCount, rw){
  st.screen = 'result'; setWrapMode('dt-scene dt-result');
  const rwTxt = (rw && rw.preview) ? '🛠️ 관리자 테스트 미리보기 · 실제 보상·전적에 저장되지 않아요' : ((rw && !rw.capped) ? ('🧠 멘탈 ' + (rw.mental >= 0 ? '+' : '') + rw.mental + ' · ⚡ 기력 +' + rw.energy + (rw.buff ? ' · 💖 설렘 버프 ' + Math.round(rw.buff / 60) + '분' : '')) : (rw && rw.capped ? '오늘 보상 한도(3세션)를 채웠어요' : ''));
  let h = '<div class="dt-screen dt-result" id="dtResult">';
  if(kind === 'match'){
    const p = (partnerUid && sess.profiles[partnerUid]) || {};
    const memo = partnerUid ? sess.memos[partnerUid] : null;
    const pNick = oppNickOf(partnerUid, p);
    /* v31 P5 — 매칭 결과: 내 아바타 ↔ 상대 아바타 썸네일 쌍(비율 유지 · 얼굴 안 잘림) */
    h += '<div class="dt-res-pair" id="dtResPair">' +
         '<div class="dt-res-pav me">' + avThumbHtml(myAvatarId(), myGender(), 'dt-res-th', '내 아바타', 'dtResMeImg', true) + '<i>나</i></div>' +
         '<span class="dt-res-heart" aria-hidden="true">💖</span>' +
         '<div class="dt-res-pav opp">' + avThumbHtml(p.avatarId, p.gender, 'dt-res-th', pNick, 'dtResOppImg') + '<i>' + esc(pNick) + '</i></div>' +
         '</div>';
    h += '<div class="dt-res-title match">' + esc(DT.copy.match) + '</div>';
    h += '<div class="dt-res-sub">' + esc(pNick) + '님과 서로를 선택했어요!</div>';
    h += '<div class="dt-res-card">' + profileCardHtml({nick:pNick, gender:p.gender || 'f', age:p.age, mbti:p.mbti, job:p.job, appeal:p.appeal, kw:p.kw, showStats:p.showStats, stats:p.stats, avatarId:p.avatarId}, {cls:'sm'}) +
         '<div class="dt-fmemo">' + (memo ? ('내 비밀 메모 · <b>' + ({like:'👀 관심', ok:'😐 보통', friend:'🤝 친구'}[memo.stars || 'ok']) + '</b> ' + (memo.memo ? '"' + esc(memo.memo) + '"' : '')) : '') + '</div></div>';
    h += '<div class="dt-res-anon">🎉 오늘 이 방에서 ' + matchedCount + '쌍이 성사됐어요! (누가 누구와 매칭됐는지는 비공개)</div>';
    h += '<div class="dt-res-reward">' + esc(rwTxt) + '</div>';
  } else if(kind === 'pass'){
    h += '<div class="dt-res-emoji">🚶</div>';
    h += '<div class="dt-res-title">' + esc(DT.copy.passOnly) + '</div>';
    h += '<div class="dt-res-sub">오늘은 내 선택으로 마음이 편해요.</div>';
    h += (matchedCount > 0 ? '<div class="dt-res-anon">🎉 오늘 이 방에서 ' + matchedCount + '쌍이 성사됐어요! (누가 누구와 매칭됐는지는 비공개)</div>' : '');
    h += '<div class="dt-res-reward">' + esc(rwTxt) + '</div>';
  } else {
    const none = matchedCount === 0;
    h += '<div class="dt-res-emoji">🌙</div>';
    h += '<div class="dt-res-title">' + esc(none && sess.myVote !== null ? DT.copy.nobody : DT.copy.noMatch) + '</div>';
    h += '<div class="dt-res-heal">' + esc(healLine()) + '</div>';
    h += '<div class="dt-res-joke">' + esc(DT.copy.blackHumour[Math.floor(Math.random() * DT.copy.blackHumour.length)]) + '</div>';
    if(matchedCount > 0) h += '<div class="dt-res-anon">🎉 오늘 이 방에서 ' + matchedCount + '쌍이 성사됐어요! (누가 누구와 매칭됐는지는 비공개)</div>';
    h += '<div class="dt-res-reward">' + esc(rwTxt) + '</div>';
  }
  if(kind === 'match' && partnerUid){
    h += '<button class="dt-btn mint big dt-after-open" id="dtAfterBtn" type="button" data-dt="afterOpen" data-uid="' + esc(partnerUid) + '">💬 애프터 톡 · ' + esc(oppNickOf(partnerUid, (sess && sess.profiles[partnerUid]) || {})) + '님과 24시간 대화</button>';
  }
  h += '<div class="dt-res-btns"><button class="dt-btn pink" type="button" data-dt="toLobby">🔁 다시 로비 가기</button>' +
       '<button class="dt-btn ghost" type="button" data-dt="toCity">🌙 도시로 돌아가기</button></div>';
  h += '<div class="dt-note">🔒 내 표·나를 안 고른 사람은 누구에게도 공개되지 않았어요</div>';
  h += '</div>';
  dtBody.innerHTML = h;
  if(kind === 'match'){ sfx('fanfare'); haptic(30); spawnHearts(0); spawnHearts(1); }
  else { sfx('lose'); }
}

/* ---------- 보상 (하루 3세션 상한 · main.js G 연동) ---------- */
function addEnergy(v){
  const G = SR.G; if(!G) return;
  G.energy = clamp((G.energy || 0) + v, 0, 100);
  try{ if(SR.debug && SR.debug.saveProfile) SR.debug.saveProfile(); if(SR.debug && SR.debug.updateHUD) SR.debug.updateHUD(); }catch(e){}
}
function applyReward(kind){
  if(isAdminPreview()) return { mental:0, energy:0, buff:0, capped:false, preview:true };   // 🛠️ 미리보기 — 보상·전적 저장 0
  const G = SR.G; const R = DT.reward;
  const out = {mental:0, energy:0, buff:0, capped:false, penalized:false};
  if(!P.rewardDay || P.rewardDay.date !== realToday()) P.rewardDay = {date:realToday(), count:0, penalized:false};
  const withinCap = (P.rewardDay.count || 0) < R.dailyRewardCap;
  if(withinCap){
    if(kind === 'match'){ out.mental = R.matchMental; out.energy = R.matchEnergy; out.buff = R.matchBuffSec; }
    else if(kind === 'nomatch'){ out.energy = R.noMatchEnergy; if(!P.rewardDay.penalized){ out.mental = R.noMatchMental; P.rewardDay.penalized = true; out.penalized = true; } }
    else { out.energy = R.noMatchEnergy; }
    P.rewardDay.count = (P.rewardDay.count || 0) + 1;
  } else out.capped = true;
  if(G){
    if(out.mental && G.life) G.life.mental = clamp((G.life.mental == null ? D.life.startMental : G.life.mental) + out.mental, 0, 100);
    if(out.energy) G.energy = clamp((G.energy || 0) + out.energy, 0, 100);
    if(out.buff && G.buffs) G.buffs.date = Math.max(G.buffs.date || 0, out.buff);
    if(kind === 'nomatch'){
      const hs = (D.healSpots || []);
      if(hs.length && G.healPost && Array.isArray(G.healPost.log)){
        const h = hs[Math.floor(Math.random() * hs.length)];
        G.healPost.log = G.healPost.log.concat([{date: realToday(), id: h.id, name: h.name, line: h.line}]).slice(-40);
      }
    }
    try{ if(SR.debug && SR.debug.saveProfile) SR.debug.saveProfile(); if(SR.debug && SR.debug.updateHUD) SR.debug.updateHUD(); }catch(e){}
  }
  P.stats.sessions = (P.stats.sessions || 0) + 1;
  if(kind === 'match') P.stats.matches = (P.stats.matches || 0) + 1;
  // 마지막 세션 개인 메모 기록(로컬만 · 최대 20)
  try{
    for(const uid in (sess ? sess.memos : {})){
      const m = sess.memos[uid];
      P.memoLast = (P.memoLast || []).concat([{nick:m.nick || '', stars:m.stars || 'ok', memo:m.memo || '', at:m.at || Date.now()}]).slice(-DT.memoSaveMax);
    }
  }catch(e){}
  saveP();
  return out;
}

/* ====================================================================
 *  v31 P1 — 애프터 톡 (쌍방 매칭 성사 쌍 전용 1:1 채팅 · 24시간 TTL)
 *  · 토픽: realtime:seoul-rider-dating-after-<pairHash> (두 사람만 join)
 *  · 성사되지 않은 사람·다른 4명은 이 토픽을 모르고 패킷 수신 0
 * ==================================================================== */
/* v62 — 만료 매칭(exp <= now)도 자동 삭제하지 않고 보존 → '지난 매칭' 접기 구역에서 2단계 확인 후 안전 정리 */
function afterAll(){
  if(!Array.isArray(P.matches)) P.matches = [];
  let out = P.matches.filter(m=> m && m.uid && m.id && m.exp && !isBlockedUid(m.uid));
  if(out.length > DT.after.max){ out = out.slice().sort((a, b)=> (a.exp || 0) - (b.exp || 0)).slice(out.length - DT.after.max); }   // 넘치면 만료 임박·오래된 것부터 정리
  if(out.length !== P.matches.length){ P.matches = out; saveP(); }
  return P.matches;
}
function afterList(){ return afterAll().filter(m=> m.exp > Date.now()); }
function activeMatches(){ return afterList().slice().sort((a, b)=> (b.ts || 0) - (a.ts || 0)); }
function expiredMatches(){ const now = Date.now(); return afterAll().filter(m=> m.exp <= now).sort((a, b)=> (b.ts || 0) - (a.ts || 0)); }
/* v76 — 지난 매칭 읽기 전용 대화 보관: 애프터 톡 메시지를 매칭 레코드(P.matches[i].msgs)에 최대 80건 보관(새 localStorage 키 0 · sr3d.dating 그대로)
   · 만료된 매칭 카드의 '📖 대화 보기' → 저장된 대화만 읽기 전용으로 재열람(AI 봇 0 · 가짜 대화 생성 0) */
const PAST_CHAT_MAX = 80;
function matchMsgsOf(m){
  const out = [];
  if(!m || !Array.isArray(m.msgs)) return out;
  for(const x of m.msgs.slice(-PAST_CHAT_MAX)){
    if(!x || typeof x.body !== 'string' || !x.body) continue;
    out.push({ id: x.id || '', mine: !!x.mine, sys: !!x.sys, nick: x.nick || m.nick || '상대', body: String(x.body).slice(0, 240), ts: Number(x.ts) || 0 });
  }
  return out;
}
function saveAfterMsgs(){
  const a = st.after; if(!a) return false;
  const m = (P.matches || []).find(x=> x && x.uid === a.uid); if(!m) return false;
  m.msgs = (a.msgs || []).slice(-PAST_CHAT_MAX).filter(x=> x && typeof x.body === 'string' && x.body).map(x=>({
    id: x.id || '', mine: !!x.mine, sys: !!x.sys, nick: x.nick || m.nick || '', body: String(x.body).slice(0, 240), ts: Number(x.ts) || Date.now()
  }));
  saveP();
  return true;
}
function fmtPastDate(ts){
  try{ const d = new Date(Number(ts) || 0); if(!isFinite(d.getTime())) return '';
    const p = (n)=>String(n).padStart(2, '0');
    return d.getFullYear() + '.' + p(d.getMonth() + 1) + '.' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }catch(e){ return ''; }
}
function fmtLeft(exp){
  const s = Math.max(0, Math.round((exp - Date.now()) / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return (h > 0 ? h + '시간 ' : '') + m + '분';
}
function rememberMatch(uid, p){
  if(!uid || !sess) return null;
  if(isBlockedUid(uid)) return null;
  const pid = pairHashOf(myUid(), uid);
  const now = Date.now();
  const list = afterAll();
  let m = list.find(x=>x.uid === uid);
  const rec = {
    id: pid, uid: uid, nick: (p && p.nick) || (m && m.nick) || '라이더', gender: (p && p.gender) || (m && m.gender) || '',
    avatarId: (p && p.avatarId && avShopItem(p.avatarId)) ? p.avatarId : ((m && m.avatarId) || ''),
    age: (p && p.age) || '', mbti: (p && p.mbti) || '', job: (p && p.job) || '', appeal: (p && p.appeal) || '', kw: ((p && p.kw) || []).slice(0, 3),
    ts: now, exp: now + DT.after.ttlMs
  };
  /* v76 — 신규 매칭·만료 매칭 재매칭이면 이전 대화 보관함을 비운다 · 진행 중 매칭 재기록은 msgs 보존 */
  if(m){ if((m.exp || 0) <= now) m.msgs = []; Object.assign(m, rec); if(!Array.isArray(m.msgs)) m.msgs = []; }
  else { rec.msgs = []; P.matches.push(rec); }
  afterAll();                     // v62 — 넘침 정리는 만료분 우선(afterAll)
  saveP();
  return rec;
}
/* ---------- 내 매칭 목록 ---------- */
let matchesPastOpen = false;   // v62 — '지난 매칭' 접기 구역 펼침 상태(로컬 UI · 저장 x)
function showMatches(){
  st.screen = 'matches'; setWrapMode('dt-opaque');
  const list = activeMatches();
  const past = expiredMatches();
  if(!past.length) matchesPastOpen = false;
  let h = '<div class="dt-screen dt-matches" id="dtMatches">';
  h += '<header class="dt-matches-head"><div class="dt-lobby-title">💘 내 매칭</div><div class="dt-lobby-hbtns">' + walletBadgeHtml() + '<button class="dt-x" type="button" data-dt="exitDating" aria-label="소개팅 닫기">✕ 닫기</button></div></header>';
  h += '<div class="dt-m-sub">💖 쌍방 매칭된 상대와 <b>24시간</b> 동안만 둘만의 애프터 톡을 나눌 수 있어요</div>';
  if(!list.length){
    h += '<div class="dt-m-empty">💭 진행 중인 매칭이 없어요<br><span>' + (past.length ? '만료된 지난 매칭 ' + past.length + '건은 아래에서 정리할 수 있어요.' : '로비에서 실제 동접 라이더 6명과 3:3 로테이션에 도전해 보세요!') + '</span></div>';
  } else {
    h += '<div class="dt-m-list">';
    for(const m of list){
      h += '<div class="dt-mcard act" data-uid="' + esc(m.uid) + '">' +
           '<div class="dt-mcard-top"><span class="dt-mcard-pair">' + avThumbHtml(myAvatarId(), myGender(), 'dt-mcard-me', '내 아바타', null, true) + avThumbHtml(m.avatarId, m.gender, 'dt-mcard-av', m.nick) + '</span>' +
           '<div class="dt-mcard-nm"><b>' + esc(m.nick) + '</b><i>' + esc([m.age, m.mbti, m.job].filter(Boolean).join(' · ') || '프로필') + '</i></div>' +
           '<span class="dt-mcard-left" data-exp="' + Number(m.exp) + '">⏳ ' + esc(fmtLeft(m.exp)) + ' 남음</span></div>' +
           (m.appeal ? '<div class="dt-mcard-appeal">"' + esc(m.appeal) + '"</div>' : '') +
           '<div class="dt-mcard-btns">' +
           '<button class="dt-btn pink" type="button" data-dt="afterOpen" data-uid="' + esc(m.uid) + '">💬 애프터 톡 열기</button>' +
           '<button class="dt-btn ghost" type="button" data-dt="matchDrop" data-uid="' + esc(m.uid) + '">🚪 나가기</button>' +
           '</div></div>';
    }
    h += '</div>';
  }
  if(past.length){
    h += '<div class="dt-m-past" id="dtPast" data-past="' + past.length + '">';
    h += '<button class="dt-m-past-toggle" type="button" data-dt="matchesPastToggle" aria-expanded="' + (matchesPastOpen ? 'true' : 'false') + '">🕓 지난 매칭 ' + past.length + ' <i>' + (matchesPastOpen ? '접기 ▲' : '펼치기 ▼') + '</i></button>';
    if(matchesPastOpen){
      h += '<div class="dt-m-list dt-m-past-list">';
      for(const m of past){
        h += '<div class="dt-mcard past" data-uid="' + esc(m.uid) + '">' +
             '<div class="dt-mcard-top"><span class="dt-mcard-pair">' + avThumbHtml(m.avatarId, m.gender, 'dt-mcard-av', m.nick) + '</span>' +
             '<div class="dt-mcard-nm"><b>' + esc(m.nick) + '</b><i>' + esc([m.age, m.mbti, m.job].filter(Boolean).join(' · ') || '프로필') + '</i></div>' +
             '<span class="dt-mcard-expired">⌛ 만료</span></div>' +
             '<div class="dt-mcard-btns dt-past-btns">' +
             '<button class="dt-btn ghost dt-past-read" type="button" data-dt="pastRead" data-uid="' + esc(m.uid) + '" aria-label="' + esc(m.nick) + ' 지난 대화 보기 · 총 ' + matchMsgsOf(m).length + '건">📖 대화 보기</button>' +
             '<button class="dt-btn ghost dt-past-del" type="button" data-dt="pastDel" data-uid="' + esc(m.uid) + '" aria-label="' + esc(m.nick) + ' 지난 매칭 삭제">× 삭제</button>' +
             '</div></div>';
      }
      h += '</div>';
      h += '<button class="dt-btn ghost big dt-m-past-clean" type="button" data-dt="matchesPastClean">🧹 지난 매칭 ' + past.length + '개 정리</button>';
    }
    h += '</div>';
  }
  h += '<div class="dt-m-foot"><button class="dt-btn mint big" type="button" data-dt="matchesLobby">💘 새 인연 찾으러 로비 가기</button>' +
       (isAdminPreview() ? '<button class="dt-btn ghost big dt-admin-exit" type="button" data-dt="adminExit">🛠️ 미리보기 종료 (로비로)</button>' : '') + '</div>';
  h += '</div>';
  dtBody.innerHTML = h;
}
function updateMatchesDom(){
  document.querySelectorAll('.dt-mcard-left').forEach(el=>{
    const exp = Number(el.dataset.exp) || 0;
    if(exp) el.textContent = '⏳ ' + fmtLeft(exp) + ' 남음';
  });
  // v62 — 활성/지난 매칭 수가 달라졌을 때만 다시 그린다 (지난 매칭은 접혀 있어도 data-past 로 센다)
  const actDom = document.querySelectorAll('.dt-mcard.act').length;
  const pEl = document.getElementById('dtPast');
  const pastDom = pEl ? (Number(pEl.dataset.past) || 0) : 0;
  if((activeMatches().length !== actDom || expiredMatches().length !== pastDom) && st.screen === 'matches') showMatches();
}
/* ---------- 애프터 톡 대화방 ---------- */
function openAfter(uid){
  const m = activeMatches().find(x=>x.uid === uid);
  if(!m){ toast('⌛ 매칭이 만료됐어요 (24시간)', 'warn', 2400); if(st.open){ st.screen=''; showMatches(); } return; }
  if(sess) cleanupRoom();
  if(isAdminPreview()){
    const topic = afterTopicOf(m.id);
    st.after = { uid: m.uid, id: m.id, nick: m.nick, profile: m, exp: m.exp, ts: m.ts || Date.now(), topic: topic, msgs: matchMsgsOf(m), joined: true, peer: false, admin:true, lastAt: 0, lockUntil: 0, contactHits: 0, presRaw: {} };
    st.screen = 'after'; setWrapMode('dt-opaque');
    renderAfter();
    updateAfterDom();
    return;
  }
  sock.leave(LOBBY); st.inLobby = false; st.lobbyRaw = {}; st.lobbyNorm = {};
  const topic = afterTopicOf(m.id);
  st.after = { uid: m.uid, id: m.id, nick: m.nick, profile: m, exp: m.exp, ts: m.ts || Date.now(), topic: topic, msgs: matchMsgsOf(m), joined: false, peer: false, lastAt: 0, lockUntil: 0, contactHits: 0, presRaw: {} };
  st.screen = 'after'; setWrapMode('dt-opaque');
  renderAfter();
  sock.connect();
  sock.join(topic, {
    onEvent: onAfterEvent,
    onPresence: onAfterPresence,
    onJoin: ()=>{ if(st.after && st.after.topic === topic){ st.after.joined = true; afterTrack(); } }
  });
  updateAfterDom();
}
function afterTrack(){ if(st.after && st.after.joined && !isAdminPreview()) sock.track(st.after.topic, {uid: myUid(), nick: myNick(), ts: Date.now(), exp: st.after.exp}); }
function onAfterPresence(evt, payload){
  if(!st.after) return;
  presApply(st.after.presRaw, evt, payload);
  const norm = presNorm(st.after.presRaw);
  const me = myUid();
  st.after.peer = Object.keys(norm).some(k=>k !== me);
  /* v31 P2 — 상대가 연장한 만료 시각을 presence meta(exp)로도 동기화 (오프라인 후 재접속 포함) */
  for(const k in norm){
    if(k === me) continue;
    const pe = Number(norm[k] && norm[k].exp) || 0;
    if(pe > st.after.exp + 1000){ adoptExtend(pe); break; }
  }
  updateAfterDom();
}
function onAfterEvent(evt, p){
  if(!st.after || !p) return;
  if(evt === 'gift'){
    if(!p.uid || p.uid === myUid()) return;
    if(isBlockedUid(p.uid) || p.uid !== st.after.uid) return;
    receiveGift(p.giftId, p.uid, 'after', p.id);
    return;
  }
  if(evt === 'extend'){
    if(!p.uid || p.uid === myUid()) return;
    if(p.uid !== st.after.uid) return;
    adoptExtend(p.exp);
    return;
  }
  if(evt === 'chat'){
    if(!p.uid || p.uid === myUid()) return;
    if(isBlockedUid(p.uid) || p.uid !== st.after.uid) return;
    const now = Date.now();
    st.after.inTs = (st.after.inTs || []).filter(t=> now - t < 1500);
    if(st.after.inTs.length >= 8) return;
    const mc = maskContact(p.body);
    const fin = (SR.Chat && SR.Chat.filterIncoming) ? SR.Chat.filterIncoming(mc.text) : mc.text;
    if(!fin) return;
    st.after.inTs.push(now);
    st.after.msgs.push({id: p.id || newMsgId(), mine: false, nick: st.after.nick, body: fin, ts: Number(p.ts) || now});
    if(st.after.msgs.length > 80) st.after.msgs.splice(0, st.after.msgs.length - 80);
    saveAfterMsgs();   // v76 — 지난 대화 보관함에 저장
    renderAfterMsgs();
    sfx('chime');
    return;
  }
  if(evt === 'bye'){
    if(p.uid && p.uid !== myUid()){ toast(DT.copy.afterBye, '', 2400); st.after.peer = false; updateAfterDom(); }
    return;
  }
}
function renderAfter(){
  const a = st.after; if(!a) return;
  let h = '<div class="dt-screen dt-after" id="dtAfter">';
  h += '<header class="dt-after-head">' +
       '<button class="dt-back" type="button" data-dt="afterBack" aria-label="내 매칭 목록으로">←</button>' +
       '<span class="dt-after-avpair">' + avThumbHtml(myAvatarId(), myGender(), 'dt-ap-me', '내 아바타', null, true) + avThumbHtml(a.profile && a.profile.avatarId, a.profile && a.profile.gender, 'dt-ap-opp', a.nick) + '</span>' +
       '<div class="dt-after-title"><b id="dtAfterTitle">💬 ' + esc(a.nick) + '님과 애프터 톡</b><i id="dtAfterStatus">🟢 연결 중…</i></div>' +
       walletBadgeHtml() +
       '<button class="dt-more" type="button" data-dt="afterMore" aria-label="더보기 · 신고·차단·나가기">···</button>' +
       '</header>';
  h += '<div class="dt-after-ttl"><span>💞 매칭 성사</span><b id="dtAfterLeft">⏳ ' + esc(fmtLeft(a.exp)) + ' 남음</b>' +
       '<button class="dt-after-extend' + (canExtendNow(a) ? '' : ' hidden') + '" type="button" id="dtAfterExtend" data-dt="extendOpen" aria-label="애프터 톡 24시간 연장">⏳ +24h 연장</button></div>';
  h += '<div class="dt-after-safety">' + (isAdminPreview() ? '🛠️ <b>관리자 테스트 미리보기 · 일반 매칭 미포함</b> · ' : '') + esc(DT.copy.safety) + '</div>';
  h += '<div class="dt-after-chat" id="dtAfterChat" role="log" aria-live="polite"></div>';
  h += '<form id="dtAfterForm" class="dt-form" autocomplete="off">' +
       '<button type="button" class="dt-gift-btn" data-dt="giftOpen" aria-label="매너 선물 보내기">🎁 선물</button>' +
       '<input id="dtAfterInput" class="dt-input" type="text" maxlength="140" placeholder="애프터 톡 메시지 (최대 140자)" aria-label="애프터 톡 메시지 입력">' +
       '<button type="submit" class="dt-send" id="dtAfterSend">전송</button></form>';
  h += '<div class="dt-after-note">' + esc(DT.copy.afterNote) + '</div>';
  h += '<div class="dt-after-hint hidden" id="dtAfterHint"></div>';
  h += '</div>';
  dtBody.innerHTML = h;
  renderAfterMsgs();
}
function renderAfterMsgs(){
  const box = $('dtAfterChat'); if(!box || !st.after) return;
  const a = st.after;
  let h = '<div class="dt-cmsg sys">💞 매칭 성사! 24시간 동안 두 사람만의 대화예요</div>';
  if(!a.msgs.length) h += '<div class="dt-after-empty" id="dtAfterEmpty">' + esc(DT.copy.afterEmpty) + '</div>';
  h += a.msgs.map(m=>{
    if(m.sys) return '<div class="dt-cmsg sys">' + esc(m.body) + '</div>';
    return '<div class="dt-cmsg ' + (m.mine ? 'mine' : 'them') + '"><b>' + esc(m.mine ? '나' : m.nick) + '</b><span>' + esc(m.body) + '</span></div>';
  }).join('');
  box.innerHTML = h;
  box.scrollTop = box.scrollHeight;
}
function updateAfterDom(){
  const a = st.after; if(!a) return;
  const s = $('dtAfterStatus');
  if(s) s.textContent = isAdminPreview() ? '🛠️ 관리자 미리보기 상대 (로컬 전용)' : (a.peer ? '🟢 상대 접속 중' : (a.joined ? '⚪ 상대 오프라인 · 24시간 안에 답장이 와요' : '🟢 연결 중…'));
  const lf = $('dtAfterLeft');
  if(lf) lf.textContent = '⏳ ' + fmtLeft(a.exp) + ' 남음';
  const eb = $('dtAfterExtend');
  if(eb) eb.classList.toggle('hidden', !canExtendNow(a));
}
function afterHint(text, ms){
  const el = $('dtAfterHint'); if(!el) return;
  el.textContent = text; el.classList.remove('hidden');
  clearTimeout(afterHint._t);
  afterHint._t = setTimeout(()=>{ const e2 = $('dtAfterHint'); if(e2) e2.classList.add('hidden'); }, ms || 2200);
}
function sendAfterChat(raw){
  const a = st.after; if(!a || st.screen !== 'after') return;
  const now = Date.now();
  if(now >= a.exp){ expireAfter(); return; }
  if(!a.joined){ afterHint('연결 중이에요 — 잠시 후 다시 보내 주세요'); return; }
  if(now < a.lockUntil){ afterHint('잠시 후 다시 보내 주세요'); return; }
  if(now - a.lastAt < DT.after.chatCdMs){ afterHint('천천히! 1.5초에 한 번만 보낼 수 있어요'); return; }
  const mc = maskContact(raw);
  let t = mc.text;
  if(mc.hit){
    a.contactHits = (a.contactHits || 0) + 1;
    toast('⚠️ 연락처·계좌·SNS는 보낼 수 없어요 — ● 처리했어요', 'warn', 2600);
    if(a.contactHits >= 3){ a.lockUntil = Date.now() + 10000; a.contactHits = 0; toast('🚫 연락처 유도 반복 — 10초 입력 잠금', 'warn', 2600); }
  }
  const f = (SR.Chat && SR.Chat.filterOutgoing) ? SR.Chat.filterOutgoing(t) : {ok: t.trim().length > 0, text: t.trim(), masked: false};
  if(!f.ok){ afterHint(f.msg || '보낼 수 없어요'); return; }
  if(f.masked) afterHint('⚠️ 일부 표현은 필터로 가려졌어요');
  if(!f.text || !f.text.trim()) return;
  a.lastAt = now;
  const msg = {id: newMsgId(), uid: myUid(), nick: myNick(), body: f.text.slice(0, DT.after.chatMax), ts: now};
  a.msgs.push({id: msg.id, mine: true, nick: myNick(), body: msg.body, ts: now});
  if(a.msgs.length > 80) a.msgs.splice(0, a.msgs.length - 80);
  saveAfterMsgs();   // v76 — 지난 대화 보관함에 저장
  renderAfterMsgs();
  sock.send(a.topic, 'chat', msg);
  if(isAdminPreview()) adminEcho('afterChat', f.text);
  const inp = $('dtAfterInput'); if(inp) inp.value = '';
  sfx('tap');
}
function leaveAfterTopic(){
  const a = st.after; if(!a) return;
  if(a.joined) sock.send(a.topic, 'bye', {uid: myUid(), ts: Date.now()});
  sock.leave(a.topic);
}
function expireAfter(){
  const a = st.after; if(!a) return;
  try{ saveAfterMsgs(); }catch(e){}   // v76 — 만료 직전 마지막 대화 저장
  leaveAfterTopic();
  // v62 — 만료된 매칭은 자동으로 지우지 않고 '지난 매칭'에 남긴다 (사용자가 2단계 확인으로 정리)
  saveP();
  st.after = null;
  toast(DT.copy.afterExpired, 'warn', 2800);
  if(st.open){ showMatches(); }
}
function closeAfterToList(){
  if(st.after){ try{ saveAfterMsgs(); }catch(e){} leaveAfterTopic(); st.after = null; }
  if(st.open) showMatches();
}
function dropMatch(uid){
  const m = activeMatches().find(x=>x.uid === uid);
  if(!m) return;
  if(st.after && st.after.uid === uid){ leaveAfterTopic(); st.after = null; }
  P.matches = (P.matches || []).filter(x=>x.uid !== uid);
  saveP();
  sfx('tap');
  if(st.open) showMatches();
}
/* v62 — 지난 매칭(만료) 정리: 활성 매칭(exp > now)은 절대 건드리지 않는 안전 삭제 · 2단계 확인 모달 */
function openPastCleanConfirm(){
  const n = expiredMatches().length; if(!n) return;
  const act = activeMatches().length;
  openModal('<div class="dt-modal-t">🧹 지난 매칭 정리</div><div class="dt-modal-body">만료된 지난 매칭 <b>' + n + '건</b>을 목록에서 지울까요?<br>진행 중인 매칭 <b>' + act + '건</b>은 그대로 남아요.</div>' +
    '<div class="dt-modal-row"><button class="dt-btn ghost" type="button" data-dt="closeModal">취소</button><button class="dt-btn pink" type="button" data-dt="pastCleanYes">지난 매칭 정리</button></div>', {key:'pastClean', label:'지난 매칭 정리 확인'});
}
function cleanPastMatches(){
  const now = Date.now();
  const before = (P.matches || []).length;
  P.matches = (P.matches || []).filter(m=> m && m.exp > now);   // 활성 매칭만 보존
  saveP();
  const removed = before - P.matches.length;
  matchesPastOpen = false;
  sfx('ok');
  toast('🧹 지난 매칭 ' + removed + '건 정리 완료 — 진행 중 매칭은 그대로예요', 'good', 2400);
  if(st.open && st.screen === 'matches') showMatches();
  return removed;
}
/* v70 — 지난 매칭 개별 삭제: 만료된 카드 1건만 제거(활성 매칭은 절대 보존 · 1회 확인 모달 · reload 영속) */
function openPastDelConfirm(uid){
  const m = expiredMatches().find(x=>x.uid === uid); if(!m) return;
  const rest = Math.max(0, expiredMatches().length - 1);
  openModal('<div class="dt-modal-t">🗑️ 지난 매칭 삭제</div><div class="dt-modal-body"><b>' + esc(m.nick) + '</b>님의 지난 매칭 기록 <b>1건</b>을 지울까요?<br>' + (rest > 0 ? '남은 지난 매칭 <b>' + rest + '건</b>과 ' : '') + '진행 중 매칭 <b>' + activeMatches().length + '건</b>은 그대로 남아요.</div>' +
    '<div class="dt-modal-row"><button class="dt-btn ghost" type="button" data-dt="closeModal">취소</button><button class="dt-btn pink" type="button" data-dt="pastDelYes" data-uid="' + esc(uid) + '">× 삭제</button></div>', {key:'pastDel', label:'지난 매칭 삭제 확인'});
}
function removePastMatch(uid){
  if(!uid) return 0;
  const now = Date.now();
  const before = (P.matches || []).length;
  P.matches = (P.matches || []).filter(m=> !(m && m.uid === uid && m.exp <= now));   // 만료 1건만 — 활성 매칭 보호
  saveP();
  const removed = before - P.matches.length;
  if(!expiredMatches().length) matchesPastOpen = false;
  if(removed > 0){ sfx('ok'); toast('🗑️ 지난 매칭 1건 삭제 완료 — 진행 중 매칭은 그대로예요', 'good', 2200); }
  if(st.open && st.screen === 'matches') showMatches();
  return removed;
}
/* v76 — 지난 매칭 읽기 전용 대화 보관·재열람 UX
   · 만료 카드 '📖 대화 보기' → #dtModal 읽기 전용 보관 모달(dtModalStack {key:'pastChat', label:'지난 대화'} · Esc 1회 닫힘)
   · 입력창·선물·연장 없음 · 저장된 대화(matchMsgsOf)만 표시 · 빈 대화는 "남긴 대화가 없어요" */
function pastChatText(m, msgs){
  const nick = (m && m.nick) || '라이더';
  const list = msgs || matchMsgsOf(m);
  const lines = ['💌 ' + nick + '님과의 지난 대화 · ⌛ 만료 · 읽기 전용'];
  const ed = fmtPastDate(m && m.exp);
  if(ed) lines.push('만료: ' + ed);
  lines.push('총 ' + list.length + '건', '');
  if(!list.length){ lines.push('남긴 대화가 없어요'); return lines.join('\n'); }
  for(const x of list){
    const who = x.sys ? '안내' : (x.mine ? '나' : nick);
    lines.push('[' + who + '] ' + x.body);
  }
  return lines.join('\n');
}
function pastChatMsgHtml(m, x){
  if(x.sys) return '<div class="dt-pc-msg sys"><span>' + esc(x.body) + '</span></div>';
  return '<div class="dt-pc-msg ' + (x.mine ? 'mine' : 'them') + '"><b>' + esc(x.mine ? '나' : ((m && m.nick) || '상대')) + '</b><span>' + esc(x.body) + '</span></div>';
}
function pastChatHtml(uid){
  const m = expiredMatches().find(x=> x.uid === uid); if(!m) return '';
  const msgs = matchMsgsOf(m), ed = fmtPastDate(m.exp), nick = m.nick || '라이더';
  let h = '<div class="dt-pc-head">' + avThumbHtml(m.avatarId, m.gender, 'dt-pc-av', nick) +
          '<div class="dt-pc-who"><b>' + esc(nick) + '</b>' +
          '<span class="dt-pc-badge">⌛ 만료 · 읽기 전용</span>' +
          '<i class="dt-pc-meta">' + (ed ? '만료 ' + esc(ed) + ' · ' : '') + '총 ' + msgs.length + '건</i></div></div>';
  h += '<div class="dt-pc-list" id="dtPastChatList" role="log" aria-label="' + esc(nick) + '님과의 지난 대화 내역">';
  if(!msgs.length) h += '<div class="dt-pc-empty" id="dtPastChatEmpty">💭 남긴 대화가 없어요<br><span>애프터 톡에서 나눈 메시지가 없어요 · 이 매칭은 그대로 보관돼 있어요</span></div>';
  else h += msgs.map(x=> pastChatMsgHtml(m, x)).join('');
  h += '</div>';
  h += '<div class="dt-pc-note">🔒 읽기 전용 보관함 — 새 메시지·선물·연장은 할 수 없어요</div>';
  h += '<div class="dt-modal-row">' +
       '<button class="dt-btn ghost dt-pc-copy" type="button" data-dt="pastChatCopy" data-uid="' + esc(m.uid) + '" aria-label="' + esc(nick) + ' 지난 대화 텍스트 복사">📋 대화 복사</button>' +
       '<button class="dt-btn pink dt-pc-close" type="button" data-dt="closeModal">닫기</button>' +
       '</div>';
  return h;
}
function openPastChat(uid){
  const m = expiredMatches().find(x=> x.uid === uid); if(!m) return false;
  openModal(pastChatHtml(uid), {key:'pastChat', label:'지난 대화'});
  sfx('tap');
  return true;
}
/* v76 — 📋 대화 복사: clipboard → textarea 폴백 → 실패 시 안전 토스트 */
function copyPastChat(uid){
  const m = expiredMatches().find(x=> x.uid === uid); if(!m) return Promise.resolve(false);
  const msgs = matchMsgsOf(m), text = pastChatText(m, msgs), nick = m.nick || '라이더';
  const doneTxt = '📋 <b>지난 대화 복사 완료</b> · ' + esc(nick) + '님 · 총 ' + msgs.length + '건';
  const failTxt = '📋 <b>텍스트 복사 실패</b> — 클립보드 권한이 없어요<br><small>대화 목록을 길게 눌러 직접 복사해 주세요</small>';
  const fallback = ()=>{
    let ok = false;
    try{
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '1');
      ta.style.cssText = 'position:fixed; left:-9999px; top:0; width:1px; height:1px; opacity:0;';
      document.body.appendChild(ta);
      try{ ta.focus(); ta.select(); ta.setSelectionRange(0, ta.value.length); }catch(e){}
      ok = !!(document.execCommand && document.execCommand('copy'));
      if(ta.parentNode) ta.parentNode.removeChild(ta);
    }catch(e){ ok = false; }
    if(ok){ toast(doneTxt, 'good', 2600); return true; }
    toast(failTxt, 'warn', 3400);
    return false;
  };
  try{
    if(navigator.clipboard && typeof navigator.clipboard.writeText === 'function'){
      return navigator.clipboard.writeText(text).then(()=>{ toast(doneTxt, 'good', 2600); return true; }, ()=> fallback());
    }
  }catch(e){}
  try{ return Promise.resolve(fallback()); }catch(e){ return Promise.resolve(false); }
}
/* ====================================================================
 *  v31 P2 — 매너 선물 4종 (내 다이아(공용) · 현금 환전 불가 · 매너/연출 전용)
 *  · 1:1 라운드 PAIR 토픽 / 애프터 톡 AFTER 토픽으로만 전송 → 다른 4탭 수신 0
 * ==================================================================== */
function giftById(id){ return (DT.gifts || []).find(g=> g && g.id === id) || null; }
function giftCtx(){
  if(st.screen === 'round' && sess && sess.pairTopic && !sess.emptyChair && !isBlockedUid(sess.oppUid)){
    return { mode:'round', topic:sess.pairTopic, oppUid:sess.oppUid, nick:oppNick() };
  }
  if(st.screen === 'after' && st.after && st.after.joined){
    return { mode:'after', topic:st.after.topic, oppUid:st.after.uid, nick:st.after.nick };
  }
  if(isAdminPreview() && st.screen === 'round' && sess && sess.admin && !sess.emptyChair){
    return { mode:'round', topic:null, oppUid:sess.oppUid, nick:oppNick() };
  }
  return null;
}
function applyGiftMental(n){
  const G = SR.G; if(!G || !G.life) return 0;
  const before = (G.life.mental == null ? (D.life ? D.life.startMental : 70) : G.life.mental);
  G.life.mental = clamp(before + n, 0, 100);
  try{ if(SR.debug && SR.debug.saveProfile) SR.debug.saveProfile(); if(SR.debug && SR.debug.updateHUD) SR.debug.updateHUD(); }catch(e){}
  return G.life.mental - before;
}
function fxOverlay(kind){
  const box = $('dtFx'); if(!box) return;
  const sets = {
    steam: ['☕','♨️','♨️','♨️'],
    cake:  ['🍰','✨','💗','✨','🎉','✨'],
    petal: ['🌸','🌷','🌼','🌸','🌺','🌸','🌼','🌸'],
    stars: ['✨','⭐','✨','💗','✨','⭐','💫','✨']
  };
  const arr = sets[kind] || ['✨'];
  const count = (kind === 'petal' || kind === 'stars') ? 10 : 5;
  for(let i = 0; i < count; i++){
    const s = document.createElement('span');
    s.className = 'dt-fx-p dt-fx-' + kind;
    s.textContent = arr[i % arr.length];
    s.style.left = (8 + Math.random() * 84) + '%';
    s.style.animationDelay = (Math.random() * 0.45).toFixed(2) + 's';
    s.style.fontSize = (16 + Math.round(Math.random() * 14)) + 'px';
    box.appendChild(s);
    setTimeout(()=>{ try{ s.remove(); }catch(e){} }, 2700);
  }
  const hero = document.createElement('div');
  hero.className = 'dt-fx-hero dt-fx-hero-' + kind;
  hero.textContent = ({ steam:'☕', cake:'🍰', petal:'💐', stars:'🌙' })[kind] || '🎁';
  box.appendChild(hero);
  setTimeout(()=>{ try{ hero.remove(); }catch(e){} }, 1900);
}
function applyGiftFx(giftId, sender, mode){
  const g = giftById(giftId); if(!g) return;
  fxOverlay(g.fx);
  if(mode !== 'round' || !SC.active || !SC.built) return;
  const target = sender === 'me' ? 'opp' : 'me';
  const tEnt = target === 'opp' ? SC.opp : SC.me;
  const tIdx = target === 'opp' ? 1 : 0;
  const tx = target === 'opp' ? 0.2 : -0.2;
  const showProp = (sp)=>{
    if(!sp) return;
    sp.position.x = tx; sp.position.y = sp.userData.baseY; sp.userData.t = sp.userData.life; sp.visible = true; sp.material.opacity = 1;
  };
  if(g.fx === 'steam'){
    const cup = target === 'opp' ? SC.cupOpp : SC.cupMe;
    if(cup){ cup.visible = true; cup.userData.t = 3.0; }
    if(tEnt) tEnt.anim = { kind:'coffee', t:1.5 };
    bubbleShow(target, '☕', '아메리카노!');
  } else if(g.fx === 'cake'){
    showProp(SC.propCake);
    bubbleShow(target, '🍰', '케이크!');
    spawnHearts(tIdx);
  } else if(g.fx === 'petal'){
    showProp(SC.propBouquet);
    bubbleShow(target, '💐', '꽃다발!');
    spawnHearts(tIdx);
  } else if(g.fx === 'stars'){
    bubbleShow(target, '🌙', '한강 야경!');
    spawnHearts(tIdx);
    SC.moodFlash = 1.6;
  }
}
function giftLineFor(g, sender, nick){
  if(sender === 'me') return '🎁 내가 ' + g.line + ' (-' + g.gems + '💎 · 상대 🧠 멘탈 +' + g.mental + ' · 테스트)';
  return '🎁 ' + nick + '님이 ' + g.line + ' (🧠 멘탈 +' + g.mental + ')';
}
function pushAfterSys(body){
  const a = st.after; if(!a) return;
  a.msgs.push({ id:newMsgId(), sys:true, body:body, ts:Date.now() });
  if(a.msgs.length > 80) a.msgs.splice(0, a.msgs.length - 80);
  saveAfterMsgs();   // v76 — 지난 대화 보관함에 저장
  renderAfterMsgs();
}
/* v75 — 선물 시트 HTML 빌더: dtModalPop() 복원 시 최신 잔액·부족 상태·광고 남은 횟수로 다시 그린다 */
function giftSheetHtml(){
  const ctx = giftCtx();
  if(!ctx) return '';
  wAdDayRoll();
  const cur = wBal();
  let h = '<div class="dt-gift-head"><div class="dt-modal-t">🎁 매너 선물 보내기</div><span class="dt-gift-bal dt-gem-badge" id="dtGiftBal"><span class="dt-gem-txt">💎 ' + fmtG(cur) + '</span></span></div>';
  h += '<div class="dt-testbadge">' + esc(DT.copy.walletBadge) + '</div>';
  h += '<div class="dt-gift-grid">';
  for(const g of (DT.gifts || [])){
    const ok = cur >= g.gems;
    h += '<button class="dt-gift-item' + (ok ? '' : ' short') + '" type="button" data-dt="giftSend" data-gift="' + esc(g.id) + '" aria-label="' + esc(g.name + ' · ' + g.gems + ' 다이아') + '">' +
         '<span class="dt-gift-top"><span class="dt-gift-ico">' + g.icon + '</span><span class="dt-gift-cost">💎 ' + g.gems + '</span></span>' +
         '<span class="dt-gift-nm">' + esc(g.name) + '</span>' +
         '<span class="dt-gift-sub">' + esc(g.sub || '') + ' · 상대 🧠 +' + g.mental + '</span>' +
         (ok ? '' : '<span class="dt-gift-short">💎 부족 · 테스트 광고로 채우기</span>') +
         '</button>';
  }
  h += '</div>';
  h += '<div class="dt-gift-note">' + esc(DT.copy.giftNote) + '</div>';
  h += '<button class="dt-mrow" type="button" data-dt="giftAd">📺 테스트 광고(3초)로 💎 ' + WD.adReward + ' 받기 <i>오늘 ' + wAdLeft() + '/' + WD.adMaxPerDay + ' 남음</i></button>';
  h += '<button class="dt-mrow ghost" type="button" data-dt="closeModal">닫기</button>';
  return h;
}
function openGiftSheet(){
  const ctx = giftCtx();
  if(!ctx){ toast('지금은 선물을 보낼 수 없어요', 'warn', 2200); return; }
  openModal(giftSheetHtml(), {key:'gift', label:'선물 시트', rebuild: giftSheetHtml});
}
/* v75 — 다이아 부족 모달 HTML 빌더: rebuild 로 복원 시 최신 잔액·부족액·광고 남은 횟수를 다시 계산 */
function giftShortHtml(g){
  if(!g) return '';
  wAdDayRoll();
  const cur = wBal();
  const shortN = Math.max(0, g.gems - cur);
  let h = '<div class="dt-modal-t">💎 다이아가 부족해요</div>';
  h += '<div class="dt-modal-body">' + g.icon + ' ' + esc(g.name) + ' — 💎 ' + g.gems + ' 필요<br>내 다이아(공용) <b>💎 ' + fmtG(cur) + '</b> · ' + (shortN > 0 ? '<b>💎 ' + shortN + '</b> 모자라요' : '<b>💎 충분해요</b> · ← 선물 목록에서 다시 선택') + '</div>';
  h += '<div class="dt-testbadge">' + esc(DT.copy.walletBadge) + '</div>';
  h += '<button class="dt-mrow" type="button" data-dt="giftAd">📺 테스트 광고로 💎 ' + WD.adReward + ' 받기 <i>오늘 ' + wAdLeft() + '/' + WD.adMaxPerDay + ' 남음</i></button>';
  h += '<button class="dt-mrow" type="button" data-dt="openGemShop">💎 다이아 상점 열기 <i>메인 공용 지갑 · 테스트 결제 없음</i></button>';
  h += '<div class="dt-modal-row"><button class="dt-btn ghost" type="button" data-dt="giftBack">← 선물 목록</button><button class="dt-btn ghost" type="button" data-dt="closeModal">닫기</button></div>';
  return h;
}
function openGiftShortModal(g){
  openModal(giftShortHtml(g), {key:'giftShort', label:'다이아 부족', nested:true, rebuild: ()=>giftShortHtml(g)});
}
function sendGift(gid){
  const ctx = giftCtx();
  if(!ctx){ toast('지금은 선물을 보낼 수 없어요', 'warn', 2200); closeModal(); return; }
  const g = giftById(gid); if(!g) return;
  const now = Date.now();
  if(now < (st.giftLockUntil || 0)) return;
  const cur = wBal();
  if(cur < g.gems){
    openGiftShortModal(g);
    toast('💎 다이아가 부족해요 — 📺 테스트 광고 또는 💎 다이아 상점에서 채우세요', 'warn', 2400);
    return;
  }
  st.giftLockUntil = now + 700;
  if(!wSpend(g.gems, 'gift:' + g.id)){ return; }
  W.events.gift_sent = (W.events.gift_sent || 0) + 1;
  wPushLog('gift_sent', -g.gems, g.id); saveW();
  P.stats.giftsSent = (P.stats.giftsSent || 0) + 1; saveP();
  const msg = { id: newMsgId(), uid: myUid(), giftId: g.id, gems: g.gems, ts: now };
  if(ctx.mode === 'round' && sess && sess.pairTopic) sock.send(sess.pairTopic, 'gift', msg);
  else if(ctx.mode === 'after' && st.after) sock.send(st.after.topic, 'gift', msg);
  applyGiftFx(g.id, 'me', ctx.mode);
  if(ctx.mode === 'round') addChat({ body: giftLineFor(g, 'me', '') }, true, true);
  else pushAfterSys(giftLineFor(g, 'me', ''));
  closeModal();
  updateWalletBadges();
  sfx('coin');
  toast('🎁 ' + g.name + ' 선물 전송! (-' + g.gems + '💎 · 보유 💎 ' + fmtG(wBal()) + ' · 상대 멘탈 +' + g.mental + ')', 'gold', 2400);
  if(isAdminPreview()) adminEcho(ctx.mode === 'after' ? 'afterGift' : 'gift', g.id);
}
function receiveGift(gid, fromUid, mode, msgId){
  const g = giftById(gid); if(!g) return false;
  const k = String(msgId || (gid + '|' + fromUid + '|' + Date.now()));
  if(mode === 'round'){
    if(!sess) return false;
    sess.giftSeen = sess.giftSeen || {};
    if(sess.giftSeen[k]) return false;
    sess.giftSeen[k] = true;
  } else {
    if(!st.after) return false;
    st.after.giftSeen = st.after.giftSeen || {};
    if(st.after.giftSeen[k]) return false;
    st.after.giftSeen[k] = true;
  }
  const nick = mode === 'round' ? oppNick() : st.after.nick;
  applyGiftFx(gid, 'opp', mode);
  const line = giftLineFor(g, 'opp', nick);
  if(mode === 'round') addChat({ body: line }, false, true); else pushAfterSys(line);
  applyGiftMental(g.mental);
  W.events.gift_received = (W.events.gift_received || 0) + 1;
  wPushLog('gift_received', 0, g.id); saveW();
  P.stats.giftsReceived = (P.stats.giftsReceived || 0) + 1; saveP();
  sfx('chime');
  toast('🎁 ' + nick + '님이 ' + g.name + ' 선물! 🧠 멘탈 +' + g.mental, 'gold', 2600);
  return true;
}

/* ====================================================================
 *  v31 P2 — 애프터 톡 +24h 연장권 (보상형 광고 테스트 1일 1회 / 💎 20 · 최대 72h)
 *  · 연장 시 AFTER 토픽 extend 브로드캐스트 + presence meta.exp 로 양쪽 expiresAt 동기화
 * ==================================================================== */
function extendAddMs(){ return (Number(DT.extend && DT.extend.hours) || 24) * 3600 * 1000; }
function extendMaxMs(){ return (Number(DT.extend && DT.extend.maxTotalHours) || 72) * 3600 * 1000; }
function extendCapFor(m){ const ts = Number(m && m.ts) || Date.now(); return ts + extendMaxMs(); }
function myAfterMatch(){ const a = st.after; if(!a) return null; return (P.matches || []).find(x=>x.uid === a.uid) || null; }
function canExtendNow(a){
  if(!a) return false;
  const m = (P.matches || []).find(x=>x.uid === a.uid);
  const now = Date.now();
  const remain = a.exp - now;
  const cap = m ? extendCapFor(m) : (a.exp + extendMaxMs());
  return remain > 0 && remain < DT.after.ttlMs && a.exp < cap - 60000;
}
/* v75 — 애프터 연장 시트 HTML 빌더: rebuild 로 복원 시 최신 잔액·광고 사용 가능 상태로 다시 그린다 */
function extendSheetHtml(){
  const a = st.after, m = myAfterMatch(); if(!a || !m) return '';
  wAdDayRoll();
  const addMs = extendAddMs(), cap = extendCapFor(m);
  const newExp = Math.min(a.exp + addMs, cap);
  const adDone = W.extendAdDay === realToday();
  const cur = wBal();
  const gemOk = cur >= DT.extend.gems;
  const capLeftH = Math.max(0, Math.round((cap - a.exp) / 3600000));
  const capped = (newExp - a.exp) < 60000;
  let h = '<div class="dt-modal-t">⏳ 애프터 톡 +24시간 연장</div>';
  h += '<div class="dt-modal-body">지금 <b>⏳ ' + esc(fmtLeft(a.exp)) + ' 남음</b> → 연장 후 <b>⏳ ' + esc(fmtLeft(newExp)) + ' 남음</b><br><span class="dt-ext-cap">최대 72시간(매칭 시각 기준) · 남은 연장 한도 약 ' + capLeftH + '시간</span></div>';
  h += '<div class="dt-testbadge">' + esc(DT.copy.walletBadge) + '</div>';
  if(capped){
    h += '<div class="dt-ext-warn">' + esc(DT.copy.extendCap) + '</div>';
  } else {
    if(adDone) h += '<button class="dt-mrow" type="button" disabled>📺 보상형 광고(테스트)로 +24h <i>오늘 사용 완료 · 내일 다시</i></button>';
    else h += '<button class="dt-mrow" type="button" data-dt="extendAd">📺 보상형 광고(테스트)로 +24h <i>하루 1회 무료</i></button>';
    if(gemOk) h += '<button class="dt-mrow" type="button" data-dt="extendGems">💎 ' + DT.extend.gems + '으로 +24h <i>보유 💎 ' + fmtG(cur) + '</i></button>';
    else h += '<button class="dt-mrow" type="button" disabled>💎 ' + DT.extend.gems + '으로 +24h <i>보유 💎 ' + fmtG(cur) + ' · 부족</i></button>';
    if(!gemOk) h += '<button class="dt-mrow" type="button" data-dt="openGemShop">💎 다이아 상점 열기 <i>메인 공용 지갑 · 테스트 결제 없음</i></button>';
  }
  h += '<div class="dt-gift-note">💡 연장하면 두 사람 모두의 만료 시간이 함께 늘어나요 · 현금 환전 불가 · 실제 결제 없음</div>';
  h += '<button class="dt-mrow ghost" type="button" data-dt="closeModal">닫기</button>';
  return h;
}
function openExtendSheet(){
  const a = st.after, m = myAfterMatch(); if(!a || !m) return;
  openModal(extendSheetHtml(), {key:'extend', label:'애프터 연장', rebuild: extendSheetHtml});
}
function doExtend(source){
  const a = st.after, m = myAfterMatch();
  if(!a || !m) return false;
  const now = Date.now(), cap = extendCapFor(m);
  if(a.exp >= cap - 60000){ toast(DT.copy.extendCap, 'warn', 2400); return false; }
  const newExp = Math.min(a.exp + extendAddMs(), cap);
  if(newExp - a.exp < 60000){ toast(DT.copy.extendCap, 'warn', 2400); return false; }
  if(source === 'ad'){
    if(W.extendAdDay === realToday()){ toast('📺 광고 연장은 하루 1회만 가능해요', 'warn', 2400); return false; }
    W.extendAdDay = realToday();
    W.events.extend_ad = (W.events.extend_ad || 0) + 1;
    W.events.reward_ad_test = (W.events.reward_ad_test || 0) + 1;
    W.events.extend_used = (W.events.extend_used || 0) + 1;
    wPushLog('extend_ad', 0, 'after'); saveW();
  } else if(source === 'gems'){
    if(wBal() < DT.extend.gems){ toast('💎 다이아가 부족해요 (필요 💎 ' + DT.extend.gems + ' · 보유 💎 ' + fmtG(wBal()) + ')', 'warn', 2400); return false; }
    if(!wSpend(DT.extend.gems, 'after_extend')) return false;
    W.events.extend_gems = (W.events.extend_gems || 0) + 1;
    W.events.extend_used = (W.events.extend_used || 0) + 1;
    wPushLog('extend_gems', -DT.extend.gems, 'after'); saveW();
  } else return false;
  m.exp = newExp; saveP();
  a.exp = newExp;
  if(a.joined && !isAdminPreview()) sock.send(a.topic, 'extend', { uid: myUid(), exp: newExp, ts: now });
  afterTrack();
  closeModal();
  updateAfterDom(); updateWalletBadges();
  pushAfterSys('⏳ 애프터 톡이 +24시간 연장됐어요 — 두 사람 모두 ⏳ ' + fmtLeft(newExp) + ' 남음' + (source === 'ad' ? ' (테스트 광고 보상)' : ' (💎 ' + DT.extend.gems + ')'));
  sfx('ok');
  toast('⏳ +24시간 연장 완료! ⏳ ' + fmtLeft(newExp) + ' 남음', 'gold', 2600);
  return true;
}
function adoptExtend(exp){
  const a = st.after; if(!a) return;
  const m = myAfterMatch();
  const want = Number(exp) || 0;
  if(!(want > a.exp + 1000)) return;
  const cap = m ? extendCapFor(m) : want;
  const syncExp = Math.min(want, cap);
  if(!(syncExp > a.exp + 1000)) return;
  a.exp = syncExp;
  if(m){ m.exp = syncExp; saveP(); }
  pushAfterSys('⏳ 상대가 애프터 톡을 +24시간 연장했어요 — ⏳ ' + fmtLeft(syncExp) + ' 남음');
  updateAfterDom();
  sfx('chime');
  toast('⏳ 상대가 연장했어요! ⏳ ' + fmtLeft(syncExp) + ' 남음', 'gold', 2600);
}

/* ---------- 애프터 톡 ··· 메뉴 (신고/차단/나가기) ---------- */
function openAfterMoreModal(){
  if(!st.after){ return; }
  let h = '<div class="dt-modal-t">··· 애프터 톡 메뉴</div>';
  h += '<button class="dt-mrow" type="button" data-dt="afterReportOpen">🚨 이 사람 신고</button>';
  h += '<button class="dt-mrow" type="button" data-dt="afterBlock">🚫 이 사람 차단</button>';
  h += '<button class="dt-mrow" type="button" data-dt="afterLeaveOpen">🚪 대화 나가기 (매칭 삭제)</button>';
  if(isAdminPreview()) h += '<button class="dt-mrow" type="button" data-dt="adminExit">🛠️ 미리보기 종료 (로비로)</button>';
  h += '<button class="dt-mrow ghost" type="button" data-dt="closeModal">닫기</button>';
  openModal(h, {key:'afterMore', label:'애프터 메뉴'});
}
function openAfterReportModal(){
  let h = '<div class="dt-modal-t">🚨 신고 사유</div>';
  const why = [['abuse','욕설·괴롭힘'],['sexual','성적 발언'],['ad','광고·연락처 유도'],['scam','사기 의심'],['other','기타']];
  for(const w of why) h += '<button class="dt-mrow" type="button" data-dt="afterReportWhy" data-why="' + w[0] + '">' + w[1] + '</button>';
  h += '<button class="dt-mrow ghost" type="button" data-dt="afterMore">← 뒤로</button>';
  openModal(h, {key:'afterReport', label:'신고 사유', nested:true});
}
function doAfterReport(why){
  const a = st.after; if(!a) return;
  P.reports[a.uid] = {at: Date.now(), why: why || 'other'};
  const keys = Object.keys(P.reports); if(keys.length > DT.reportMax){ for(const k of keys.slice(0, keys.length - DT.reportMax)) delete P.reports[k]; }
  saveP();
  openModal('<div class="dt-modal-t">🚨 신고 접수됨</div><div class="dt-modal-body">' + esc(a.nick) + '님을 신고 기록했어요. 운영자 확인 후 조치돼요.<br>신고·문의: <a href="mailto:rkdgkrud2@gmail.com">rkdgkrud2@gmail.com</a></div><button class="dt-mrow ghost" type="button" data-dt="closeModal">닫기</button>', {key:'afterReported', label:'신고 접수'});
  toast('🚨 신고가 접수됐어요', '', 2400);
}
function doAfterBlock(){
  const a = st.after; if(!a) return;
  if(!isBlockedUid(a.uid)){
    P.blocked.push({uid: a.uid, nick: a.nick, ts: Date.now()});
    P.blocked = P.blocked.slice(-DT.blockedMax);
  }
  try{
    const C = SR.Chat && SR.Chat.state;
    if(C && Array.isArray(C.blocked) && a.nick && C.blocked.indexOf(a.nick) < 0){ C.blocked.push(a.nick); localStorage.setItem('sr3d.chat.blocked', JSON.stringify(C.blocked)); }
  }catch(e){}
  leaveAfterTopic(); st.after = null;
  P.matches = (P.matches || []).filter(x=>x.uid !== a.uid);
  saveP();
  closeModal();
  toast('🚫 차단했어요 — 이 상대와는 다시 매칭되지 않아요', '', 2600);
  if(st.open) showMatches();
}
function openAfterLeaveConfirm(){
  openModal('<div class="dt-modal-t">🚪 대화 나가기</div><div class="dt-modal-body">나가면 이 매칭과 대화창이 삭제돼요. 정말 나갈까요?</div>' +
    '<div class="dt-modal-row"><button class="dt-btn ghost" type="button" data-dt="closeModal">계속하기</button><button class="dt-btn pink" type="button" data-dt="afterLeaveYes">나가기</button></div>', {key:'afterLeave', label:'대화 나가기 확인', nested:true});
}
function openMatchDropConfirm(uid){
  const m = activeMatches().find(x=>x.uid === uid); if(!m) return;
  openModal('<div class="dt-modal-t">🚪 매칭 나가기</div><div class="dt-modal-body">' + esc(m.nick) + '님과의 매칭을 삭제할까요? 애프터 톡도 닫혀요.</div>' +
    '<div class="dt-modal-row"><button class="dt-btn ghost" type="button" data-dt="closeModal">계속하기</button><button class="dt-btn pink" type="button" data-dt="matchDropYes" data-uid="' + esc(uid) + '">나가기</button></div>', {key:'matchDrop', label:'매칭 나가기 확인'});
}

/* ====================================================================
 *  v31 P3 — 🍷 3D 와인바 라운지 (자유 이동 · 터치 조이스틱 · 실시간 위치 동기화)
 *  · 돌아다니기 O + 리액션 이모지(🥂·👋·😊·💓) / 한마디 프리셋만 — 자유 텍스트 입력 0 (자유 채팅은 1:1 테이블에서만)
 *  · 별도 THREE.Scene(도시·1:1 씬과 격리 · 공유 WebGLRenderer 재사용 · 드로우콜 ≤ 80)
 *  · Supabase Realtime: 대기실 토픽(LOBBY) 'lounge_pos' 120ms 스로틀 + 900ms 하트비트 → 다른 참여자 lerp 보간
 *  · AI 봇 0 원칙 그대로 — 대기실(ready) 실제 동시접속만 표시 · 6명(남3·여3) 도달 시 기존 room_open 자동 시작
 *  · 후속 v31 P4 아바타 교체 슬롯: SR.Dating.setAvatarImage(playerId, url) → 빌보드 스프라이트로 즉시 교체
 * ==================================================================== */
const LOUNGE_DEF = { w:6.0, d:7.2, speed:2.5, radius:0.27, broadcastMs:120, heartbeatMs:900, bubbleMs:4000, reactCdMs:450, sayCdMs:1500, fov:58,
  bounds:{x0:-2.65, x1:2.65, z0:-3.2, z1:3.15},
  spawn:[[-1.5,0.7],[-0.7,1.25],[0.1,0.95],[-1.35,1.75],[-0.5,2.05],[0.35,1.7]] };
const LBCFG = Object.assign({}, LOUNGE_DEF, (DT && DT.lounge) || {});
const LB = {
  built:false, renderer:null, scene:null, cam:null, active:false,
  me:null, meUid:'',
  remotes:new Map(),       // uid -> {uid, nick, g, root, sig, x, z, rot, tx, tz, trot, moving, bob, labelEl, bubEl, ...}
  pos:{x:-1.35, z:1.05, rot:0}, moving:0,
  joy:{active:false, id:null, dx:0, dy:0}, keys:{},
  colliders:[],
  lastSend:0, lastHeart:0, forceSend:false, _sentX:null, _sentZ:null, _sentRot:null,
  myReact:null, myPreset:null, _lastReactAt:0, _lastSayAt:0,
  camPos:null, camLook:null, fov:58, hop:0,
  avatars:{}, avatarIds:{}, remotePos:{}, seen:{}, pendingBubs:{},
  _floorTex:null, _cityTex:null, _neonTex:null, _blTex:null, _rugTex:null, _charMat:null
};
const LB_TABLES = [[-2.1,-0.9],[-0.7,-0.35],[0.75,-0.95],[1.95,0.35]];
const LB_PENDANTS = [[-1.4,-2.2],[-2.1,-0.9],[0.75,-0.95],[1.95,0.35]];
const LB_AV_H = 1.42;   // v31 P4 — 와인바 라운지 아바타 보이는 키(발끝 y=0 정렬)
const LB_AV3_H = 1.42;  // v41 — 3D GLB 아바타 보이는 키 (2.5D 빗보드와 동일 스케일)
function myGender(){ return st.profile && st.profile.gender === 'f' ? 'f' : 'm'; }
function lbBoxHit(x, z){
  const r = LBCFG.radius || 0.27;
  for(const c of LB.colliders){ if(x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r) return true; }
  return false;
}
function lbStopInput(){
  LB.keys = {}; LB.joy.active = false; LB.joy.id = null; LB.joy.dx = 0; LB.joy.dy = 0;
  if(LBCFG._joyReset){ try{ LBCFG._joyReset(); }catch(e){} }
}

/* ---------- 절차적 텍스처 (와인바 바닥·서울 야경·네온·백라이트·러그) ---------- */
function lbWoodFloorTex(){
  if(LB._floorTex) return LB._floorTex;
  const cv = SR.Tex.cnv(256, 256), c = cv.c, x = cv.x;
  x.fillStyle = '#3b2118'; x.fillRect(0, 0, 256, 256);
  const rows = 8, rh = 256 / rows;
  for(let r = 0; r < rows; r++){
    const d = (r % 2 ? 7 : 0) + Math.floor(Math.random() * 7);
    x.fillStyle = 'rgb(' + (46 + d) + ',' + (Math.floor(26 + d * 0.6)) + ',' + (Math.floor(19 + d * 0.5)) + ')';
    x.fillRect(0, r * rh, 256, rh - 2);
    x.fillStyle = 'rgba(12,6,4,0.85)'; x.fillRect(0, r * rh + rh - 2, 256, 2);
    x.fillStyle = 'rgba(12,6,4,0.6)';
    for(let k = 0; k < 3; k++){ const px = (r * 53 + k * 97) % 256; x.fillRect(px, r * rh, 2, rh - 2); }
    for(let k = 0; k < 8; k++){
      x.strokeStyle = 'rgba(20,10,6,' + (0.07 + Math.random() * 0.1) + ')'; x.lineWidth = 1;
      const gy = r * rh + Math.random() * rh; x.beginPath(); x.moveTo(0, gy); x.bezierCurveTo(80, gy + 3, 170, gy - 3, 256, gy + 2); x.stroke();
    }
  }
  const t = SR.Tex.tex(c, {repeat:[2.4, 2.9]}); LB._floorTex = t; return t;
}
function lbCityTex(){
  if(LB._cityTex) return LB._cityTex;
  const cv = SR.Tex.cnv(512, 512), c = cv.c, x = cv.x;
  const g = x.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#070d24'); g.addColorStop(0.45, '#141a44'); g.addColorStop(0.72, '#3a2452'); g.addColorStop(1, '#1a1230');
  x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  for(let i = 0; i < 70; i++){ x.fillStyle = 'rgba(255,240,220,' + (0.2 + Math.random() * 0.6) + ')'; x.fillRect(Math.random() * 512, Math.random() * 190, 1.6, 1.6); }
  /* N서울타워 실루엣 */
  x.fillStyle = '#0b0a1c';
  x.beginPath(); x.moveTo(292, 512); x.quadraticCurveTo(336, 390, 370, 302); x.lineTo(394, 302); x.quadraticCurveTo(424, 402, 464, 512); x.closePath(); x.fill();
  x.fillRect(374, 238, 14, 66); x.fillRect(364, 214, 34, 24);
  x.fillStyle = '#ff6b8a'; x.fillRect(364, 208, 34, 5);
  x.fillStyle = 'rgba(255,107,138,0.32)'; x.beginPath(); x.arc(381, 218, 24, 0, 7); x.fill();
  /* 도시 빌딩 + 불빛 창 */
  let bx = 0, seed = 7;
  const rnd = ()=> (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const pal = ['#0c1028', '#10142e', '#0a0e22', '#141a36'];
  const lit = ['#ffd98a', '#ffe9b0', '#9fe8ff', '#ffb3c8', '#fff3d0'];
  while(bx < 512){
    const bw = 22 + Math.floor(rnd() * 36), bh = 80 + Math.floor(rnd() * 220), by = 442 - bh;
    x.fillStyle = pal[Math.floor(rnd() * 4)]; x.fillRect(bx, by, bw, bh + 70);
    const cols = Math.floor(bw / 8), rows2 = Math.floor(bh / 10);
    for(let cc = 0; cc < cols; cc++) for(let rr = 0; rr < rows2; rr++){
      if(rnd() < 0.4){ x.fillStyle = lit[Math.floor(rnd() * 5)]; x.globalAlpha = 0.5 + rnd() * 0.5; x.fillRect(bx + 3 + cc * 8, by + 4 + rr * 10, 4, 5); }
    }
    x.globalAlpha = 1; bx += bw + 2;
  }
  /* 한강 반짝임 */
  x.fillStyle = 'rgba(10,12,40,0.86)'; x.fillRect(0, 442, 512, 70);
  for(let i = 0; i < 60; i++){ x.fillStyle = ['rgba(255,217,138,0.5)', 'rgba(159,232,255,0.4)', 'rgba(255,179,200,0.45)'][i % 3]; x.fillRect(Math.random() * 512, 444 + Math.random() * 60, 8 + Math.random() * 26, 2); }
  const t = SR.Tex.tex(c); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; LB._cityTex = t; return t;
}
function lbNeonTex(){
  if(LB._neonTex) return LB._neonTex;
  const cv = SR.Tex.cnv(512, 160), x = cv.x;
  x.clearRect(0, 0, 512, 160); x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '700 74px Georgia, "Times New Roman", serif';
  x.shadowColor = '#ff7a45'; x.shadowBlur = 28; x.fillStyle = '#ffd9a0'; x.fillText('WINE BAR', 256, 68);
  x.shadowBlur = 12; x.fillStyle = '#fff3d6'; x.fillText('WINE BAR', 256, 68);
  x.font = '700 26px Pretendard, "Apple SD Gothic Neo", sans-serif'; x.shadowColor = '#ff4d8d'; x.shadowBlur = 16; x.fillStyle = '#ff9fc0';
  x.fillText('서울 야경 한 잔 🍷', 256, 132);
  const t = SR.Tex.tex(cv.c); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; LB._neonTex = t; return t;
}
function lbBacklightTex(){
  if(LB._blTex) return LB._blTex;
  const cv = SR.Tex.cnv(64, 128), x = cv.x;
  const g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(255,170,80,0)'); g.addColorStop(0.35, 'rgba(255,150,70,0.55)'); g.addColorStop(0.75, 'rgba(255,120,60,0.85)'); g.addColorStop(1, 'rgba(120,40,30,0.2)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 128);
  LB._blTex = SR.Tex.tex(cv.c); return LB._blTex;
}
function lbRugTex(){
  if(LB._rugTex) return LB._rugTex;
  const cv = SR.Tex.cnv(256, 256), x = cv.x;
  x.fillStyle = '#4a1626'; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = '#c9924a'; x.lineWidth = 6; x.strokeRect(10, 10, 236, 236);
  x.strokeStyle = 'rgba(255,209,150,0.35)'; x.lineWidth = 2; x.strokeRect(22, 22, 212, 212);
  x.save(); x.beginPath(); x.rect(22, 22, 212, 212); x.clip();
  x.strokeStyle = 'rgba(201,146,74,0.34)'; x.lineWidth = 3;
  for(let i = -1; i < 6; i++){ x.beginPath(); x.moveTo(128, 12 + i * 44); x.lineTo(188, 56 + i * 44); x.lineTo(128, 100 + i * 44); x.lineTo(68, 56 + i * 44); x.closePath(); x.stroke(); }
  x.restore();
  LB._rugTex = SR.Tex.tex(cv.c); return LB._rugTex;
}

/* ---------- 지오메트리 버킷 병합 (재질별 1 드로우콜) ---------- */
function lbM4(x, y, z, sx, sy, sz, rx, ry, rz){
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0));
  return new THREE.Matrix4().compose(new THREE.Vector3(x || 0, y || 0, z || 0), q, new THREE.Vector3(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz));
}
function lbBucketAdd(buckets, key, geo, mat4, color){
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if(mat4) g.applyMatrix4(mat4);
  let b = buckets[key];
  if(!b) b = buckets[key] = { pos:[], nor:[], uv:[], col:[], uvAll:true, hasColor:!!color };
  b.pos.push(g.attributes.position.array.slice());
  b.nor.push(g.attributes.normal ? g.attributes.normal.array.slice() : null);
  if(g.attributes.uv && b.uvAll) b.uv.push(g.attributes.uv.array.slice()); else { b.uvAll = false; b.uv.length = 0; }
  if(color){
    const n = g.attributes.position.count, arr = new Float32Array(n * 3), col = new THREE.Color(color).convertSRGBToLinear();
    for(let i = 0; i < n; i++){ arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
    b.col.push(arr);
  }
  if(g.dispose) g.dispose();
}
function lbBucketMesh(buckets, key, material){
  const b = buckets[key]; if(!b || !b.pos.length) return null;
  const cat = (list)=>{ let n = 0; for(const a of list) n += a.length; const out = new Float32Array(n); let o = 0; for(const a of list){ out.set(a, o); o += a.length; } return out; };
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(cat(b.pos), 3));
  if(b.nor.length === b.pos.length && b.nor.every(Boolean)) geo.setAttribute('normal', new THREE.BufferAttribute(cat(b.nor), 3));
  if(material.map && b.uvAll && b.uv.length === b.pos.length) geo.setAttribute('uv', new THREE.BufferAttribute(cat(b.uv), 2));
  if(b.hasColor && b.col.length === b.pos.length) geo.setAttribute('color', new THREE.BufferAttribute(cat(b.col), 3));
  geo.computeBoundingSphere();
  return new THREE.Mesh(geo, material);
}

function ensureLounge(){
  if(LB.built) return true;
  if(!window.THREE) return false;
  const rnd = SR.debug && SR.debug.renderer; if(!rnd) return false;
  LB.renderer = rnd;
  const scene = new THREE.Scene(); LB.scene = scene;
  scene.background = new THREE.Color(0x110912);
  const w = window.innerWidth || 390, h = window.innerHeight || 844;
  const cam = new THREE.PerspectiveCamera(LBCFG.fov || 58, w / h, 0.08, 60); LB.cam = cam;
  LB.fov = cam.fov;
  LB.camPos = new THREE.Vector3(0, 4.8, 5.2); LB.camLook = new THREE.Vector3(0, 0.55, 0.4);
  LB.hemi = new THREE.HemisphereLight(0xffd0a0, 0x1e0d18, 0.36); scene.add(LB.hemi);
  const amb = new THREE.AmbientLight(0xffbe84, 0.10); scene.add(amb);
  const p1 = new THREE.PointLight(0xff9a48, 0.85, 9, 1.5); p1.position.set(-1.4, 2.25, -1.5); scene.add(p1);
  const p2 = new THREE.PointLight(0xffb56a, 0.62, 9, 1.5); p2.position.set(0.5, 2.4, 1.2); scene.add(p2);
  const p3 = new THREE.PointLight(0x8d5cff, 0.40, 9, 1.5); p3.position.set(1.9, 1.9, -2.6); scene.add(p3);
  LB.colliders = [
    {x0:-3.05, x1:0.2, z0:-2.95, z1:-1.98},     // 와인바 카운터
    {x0:-2.48, x1:-1.72, z0:-1.28, z1:-0.52},   // 하이테이블 1
    {x0:-1.08, x1:-0.32, z0:-0.73, z1:0.03},    // 하이테이블 2
    {x0:0.37, x1:1.13, z0:-1.33, z1:-0.57},     // 하이테이블 3
    {x0:1.57, x1:2.33, z0:-0.03, z1:0.73},      // 하이테이블 4
    {x0:2.30, x1:3.05, z0:1.00, z1:3.15},       // 벨벳 소파
    {x0:1.25, x1:1.85, z0:1.70, z1:2.30},       // 라운지 커피 테이블
    {x0:-2.66, x1:-1.96, z0:2.22, z1:2.92}      // 벨벳 암체어
  ];
  const B = {}, M = lbM4;
  const BOX = SR.GEO.box, PLANE = SR.GEO.plane, CYL = SR.GEO.cyl, SPH = SR.GEO.sphere, SPHL = SR.GEO.sphereLo, CONE = SR.GEO.cone;
  const RX = -Math.PI / 2;
  /* 바닥 */
  lbBucketAdd(B, 'floor', PLANE, M(0, 0, 0, 6.0, 7.2, 1, RX, 0, 0));
  /* 벽 (뒤쪽 창문 개구부 포함 · 앞벽 없음 — 3인칭 카메라가 밖에서 내려다봄) */
  lbBucketAdd(B, 'wall', BOX, M(-3.05, 1.45, 0, 0.1, 2.9, 7.2));
  lbBucketAdd(B, 'wall', BOX, M(3.05, 1.45, 0, 0.1, 2.9, 7.2));
  lbBucketAdd(B, 'wall', BOX, M(-1.25, 1.45, -3.65, 3.6, 2.9, 0.1));
  lbBucketAdd(B, 'wall', BOX, M(1.7, 0.175, -3.65, 2.3, 0.35, 0.1));
  lbBucketAdd(B, 'wall', BOX, M(1.7, 2.625, -3.65, 2.3, 0.55, 0.1));
  lbBucketAdd(B, 'wall', BOX, M(2.95, 1.45, -3.65, 0.2, 2.9, 0.1));
  /* 다크 우드: 웨인스코팅 · 바 카운터 · 진열 선반 · 창틀 · 테이블 기둥 · 가구 다리 */
  lbBucketAdd(B, 'wood', BOX, M(-2.99, 0.45, 0, 0.04, 0.9, 7.0));
  lbBucketAdd(B, 'wood', BOX, M(2.99, 0.45, 0, 0.04, 0.9, 7.0));
  lbBucketAdd(B, 'wood', BOX, M(-1.25, 0.45, -3.59, 3.55, 0.9, 0.04));
  lbBucketAdd(B, 'wood', BOX, M(-1.4, 0.5, -2.4, 3.10, 1.0, 0.66));          // 바 카운터 몸체
  lbBucketAdd(B, 'wood', BOX, M(-1.4, 0.5, -3.35, 3.10, 1.0, 0.42));         // 진열장 하부
  lbBucketAdd(B, 'wood', BOX, M(-1.4, 1.18, -3.34, 3.0, 0.05, 0.30));
  lbBucketAdd(B, 'wood', BOX, M(-1.4, 1.58, -3.34, 3.0, 0.05, 0.30));
  lbBucketAdd(B, 'wood', BOX, M(-1.4, 1.98, -3.34, 3.0, 0.05, 0.30));
  lbBucketAdd(B, 'wood', BOX, M(-2.86, 1.66, -3.34, 0.08, 1.10, 0.30));
  lbBucketAdd(B, 'wood', BOX, M(0.06, 1.66, -3.34, 0.08, 1.10, 0.30));
  lbBucketAdd(B, 'wood', BOX, M(-1.4, 2.24, -3.34, 3.08, 0.10, 0.34));
  /* 통유리 서울 야경 창틀 (뒤 오른쪽) */
  lbBucketAdd(B, 'wood', BOX, M(0.55, 1.35, -3.585, 0.07, 2.0, 0.07));
  lbBucketAdd(B, 'wood', BOX, M(2.85, 1.35, -3.585, 0.07, 2.0, 0.07));
  lbBucketAdd(B, 'wood', BOX, M(1.7, 2.35, -3.585, 2.30, 0.07, 0.07));
  lbBucketAdd(B, 'wood', BOX, M(1.7, 0.35, -3.585, 2.30, 0.07, 0.07));
  lbBucketAdd(B, 'wood', BOX, M(1.7, 1.35, -3.585, 0.05, 1.95, 0.06));
  lbBucketAdd(B, 'wood', BOX, M(1.7, 1.35, -3.585, 2.25, 0.05, 0.06));
  /* 하이테이블 4개 기둥·받침 */
  for(const t of LB_TABLES){
    lbBucketAdd(B, 'wood', CYL, M(t[0], 0.48, t[1], 0.055, 0.96, 0.055));
    lbBucketAdd(B, 'wood', CYL, M(t[0], 0.02, t[1], 0.20, 0.035, 0.20));
  }
  /* 커피 테이블 기둥 */
  lbBucketAdd(B, 'wood', CYL, M(1.55, 0.21, 2.0, 0.05, 0.42, 0.05));
  lbBucketAdd(B, 'wood', CYL, M(1.55, 0.02, 2.0, 0.16, 0.035, 0.16));
  /* 소파·암체어 다리 */
  for(const lx of [2.40, 2.86]) for(const lz of [1.20, 3.00]) lbBucketAdd(B, 'wood', BOX, M(lx, 0.025, lz, 0.06, 0.05, 0.06));
  for(const lx of [-2.58, -2.04]) for(const lz of [2.32, 2.82]) lbBucketAdd(B, 'wood', BOX, M(lx, 0.025, lz, 0.06, 0.05, 0.06));
  /* 대리석: 바 상판 · 테이블 상판 · 커피 테이블 상판 */
  lbBucketAdd(B, 'marble', BOX, M(-1.4, 1.035, -2.38, 3.22, 0.07, 0.84));
  for(const t of LB_TABLES) lbBucketAdd(B, 'marble', CYL, M(t[0], 0.99, t[1], 0.34, 0.05, 0.34));
  lbBucketAdd(B, 'marble', CYL, M(1.55, 0.43, 2.0, 0.30, 0.04, 0.30));
  /* 황동: 풋레일 · 펜던트 줄 · 소켓 · 촛대 받침 */
  lbBucketAdd(B, 'brass', CYL, M(-1.4, 0.18, -1.99, 0.03, 3.0, 0.03, 0, 0, Math.PI / 2));
  for(const bx of [-2.6, -1.4, -0.2]) lbBucketAdd(B, 'brass', BOX, M(bx, 0.18, -2.02, 0.05, 0.36, 0.05));
  for(const p of LB_PENDANTS){
    lbBucketAdd(B, 'brass', CYL, M(p[0], 2.58, p[1], 0.012, 0.64, 0.012));
    lbBucketAdd(B, 'brass', CYL, M(p[0], 2.30, p[1], 0.045, 0.06, 0.045));
  }
  for(const t of LB_TABLES) lbBucketAdd(B, 'brass', CYL, M(t[0], 1.02, t[1], 0.075, 0.012, 0.075));
  lbBucketAdd(B, 'brass', CYL, M(1.55, 0.455, 2.0, 0.075, 0.012, 0.075));
  /* 펜던트 갓 · 전구 */
  for(const p of LB_PENDANTS){
    lbBucketAdd(B, 'shade', CONE, M(p[0], 2.20, p[1], 0.21, 0.17, 0.21));
    lbBucketAdd(B, 'bulb', SPH, M(p[0], 2.11, p[1], 0.05, 0.05, 0.05));
  }
  /* 촛불 (하이테이블 4 + 커피 테이블 1) */
  for(const t of LB_TABLES){
    lbBucketAdd(B, 'wax', CYL, M(t[0], 1.045, t[1], 0.045, 0.08, 0.045));
    lbBucketAdd(B, 'flame', SPH, M(t[0], 1.11, t[1], 0.022, 0.038, 0.022));
  }
  lbBucketAdd(B, 'wax', CYL, M(1.55, 0.48, 2.0, 0.045, 0.08, 0.045));
  lbBucketAdd(B, 'flame', SPH, M(1.55, 0.545, 2.0, 0.022, 0.038, 0.022));
  /* 와인잔 (테이블 2잔씩 + 바 1잔 + 커피 테이블 1잔) */
  for(const t of LB_TABLES){
    for(const s of [-0.15, 0.15]){
      lbBucketAdd(B, 'glass', CYL, M(t[0] + s, 1.06, t[1] + 0.06, 0.007, 0.09, 0.007));
      lbBucketAdd(B, 'glass', CYL, M(t[0] + s, 1.135, t[1] + 0.06, 0.033, 0.08, 0.033));
    }
  }
  lbBucketAdd(B, 'glass', CYL, M(-0.55, 1.11, -2.28, 0.007, 0.09, 0.007)); lbBucketAdd(B, 'glass', CYL, M(-0.55, 1.185, -2.28, 0.033, 0.08, 0.033));
  lbBucketAdd(B, 'glass', CYL, M(1.42, 0.50, 2.0, 0.007, 0.09, 0.007)); lbBucketAdd(B, 'glass', CYL, M(1.42, 0.575, 2.0, 0.033, 0.08, 0.033));
  /* 벨벳 소파 (오른쪽 벽) + 암체어 (왼쪽 아래) */
  lbBucketAdd(B, 'velvet', BOX, M(2.63, 0.21, 2.1, 0.64, 0.42, 2.06));
  lbBucketAdd(B, 'velvet', BOX, M(2.86, 0.74, 2.1, 0.18, 0.66, 2.06));
  lbBucketAdd(B, 'velvet', BOX, M(2.63, 0.45, 1.13, 0.64, 0.56, 0.16));
  lbBucketAdd(B, 'velvet', BOX, M(2.63, 0.45, 3.07, 0.64, 0.56, 0.16));
  lbBucketAdd(B, 'velvet', BOX, M(-2.31, 0.21, 2.57, 0.68, 0.42, 0.66));
  lbBucketAdd(B, 'velvet', BOX, M(-2.31, 0.74, 2.86, 0.68, 0.64, 0.16));
  lbBucketAdd(B, 'velvet', BOX, M(-2.62, 0.45, 2.55, 0.14, 0.55, 0.66));
  lbBucketAdd(B, 'velvet', BOX, M(-2.0, 0.45, 2.55, 0.14, 0.55, 0.66));
  lbBucketAdd(B, 'cushion', BOX, M(2.55, 0.48, 1.62, 0.52, 0.14, 0.86));
  lbBucketAdd(B, 'cushion', BOX, M(2.55, 0.48, 2.56, 0.52, 0.14, 0.86));
  lbBucketAdd(B, 'cushion', BOX, M(2.70, 0.76, 1.62, 0.14, 0.38, 0.80));
  lbBucketAdd(B, 'cushion', BOX, M(2.70, 0.76, 2.56, 0.14, 0.38, 0.80));
  lbBucketAdd(B, 'cushion', BOX, M(-2.31, 0.48, 2.52, 0.54, 0.14, 0.52));
  lbBucketAdd(B, 'cushion', BOX, M(-2.31, 0.76, 2.80, 0.54, 0.38, 0.13));
  /* 러그 */
  lbBucketAdd(B, 'rug', PLANE, M(1.45, 0.012, 2.05, 2.3, 2.5, 1, RX, 0, 0));
  /* 따뜻한 글로우 (촛불 풀 · 펜던트 빛 번짐 · 벽 스콘) — 가산 혼합 1콜 */
  for(const t of LB_TABLES) lbBucketAdd(B, 'glow', PLANE, M(t[0], 1.022, t[1], 0.72, 0.72, 1, RX, 0, 0));
  lbBucketAdd(B, 'glow', PLANE, M(1.55, 0.458, 2.0, 0.66, 0.66, 1, RX, 0, 0));
  for(const p of LB_PENDANTS){
    lbBucketAdd(B, 'glow', PLANE, M(p[0], 2.12, p[1] + 0.04, 1.05, 1.05, 1));
    lbBucketAdd(B, 'glow', PLANE, M(p[0], 1.08, p[1], 1.7, 1.7, 1, RX, 0, 0));
  }
  lbBucketAdd(B, 'glow', PLANE, M(-2.965, 1.9, -0.3, 0.85, 0.85, 1, 0, Math.PI / 2, 0));
  lbBucketAdd(B, 'glow', PLANE, M(-2.965, 1.9, 1.4, 0.85, 0.85, 1, 0, Math.PI / 2, 0));
  lbBucketAdd(B, 'glow', PLANE, M(2.965, 1.9, 2.1, 0.85, 0.85, 1, 0, -Math.PI / 2, 0));
  /* 창밖 서울 야경 · 바 백라이트 · 네온 사인 (야경은 비스듬한 시야에서도 빈틈 0 — 넓게) */
  lbBucketAdd(B, 'city', PLANE, M(1.7, 1.35, -3.76, 3.4, 2.6, 1));
  lbBucketAdd(B, 'backlight', PLANE, M(-1.4, 1.55, -3.56, 2.95, 1.5, 1));
  lbBucketAdd(B, 'neon', PLANE, M(-1.4, 2.62, -3.5, 1.75, 0.52, 1));

  /* 재질 → 메시 */
  const MW = new THREE.MeshStandardMaterial({color:0x261624, roughness:0.9, metalness:0.02, emissive:0x0c060c, emissiveIntensity:0.5});
  const MWd = new THREE.MeshStandardMaterial({color:0x4e2c1a, roughness:0.7, metalness:0.05, emissive:0x120804, emissiveIntensity:0.45});
  const MM = new THREE.MeshStandardMaterial({color:0xc4b6a2, roughness:0.34, metalness:0.05, emissive:0x0e0905, emissiveIntensity:0.28});
  const MB = new THREE.MeshStandardMaterial({color:0xa8783c, roughness:0.32, metalness:0.75, emissive:0x1e1206, emissiveIntensity:0.3});
  const MS = new THREE.MeshStandardMaterial({color:0xd08a42, roughness:0.55, metalness:0.1, emissive:0x7a3f0e, emissiveIntensity:0.6, side:THREE.DoubleSide});
  const MV = new THREE.MeshStandardMaterial({color:0x5a1632, roughness:0.92, metalness:0.02, emissive:0x14060b, emissiveIntensity:0.55});
  const MC = new THREE.MeshStandardMaterial({color:0x9a3a55, roughness:0.9, metalness:0.02, emissive:0x1a0710, emissiveIntensity:0.5});
  const MG = new THREE.MeshStandardMaterial({color:0xdce8ff, roughness:0.08, metalness:0.1, transparent:true, opacity:0.34, depthWrite:false});
  const MF = new THREE.MeshBasicMaterial({color:0xffd27a, toneMapped:false});
  const MBu = new THREE.MeshBasicMaterial({color:0xffd9a0, toneMapped:false});
  const MGlow = new THREE.MeshBasicMaterial({map:SR.Tex.glow('#ffbf6e'), transparent:true, opacity:0.34, depthWrite:false, blending:THREE.AdditiveBlending, toneMapped:false});
  const MFloor = new THREE.MeshStandardMaterial({map:lbWoodFloorTex(), roughness:0.78, metalness:0.04, emissive:0x0e0705, emissiveIntensity:0.4});
  const MCity = new THREE.MeshBasicMaterial({map:lbCityTex(), toneMapped:false});
  const MNeon = new THREE.MeshBasicMaterial({map:lbNeonTex(), transparent:true, toneMapped:false, depthWrite:false});
  const MBack = new THREE.MeshBasicMaterial({map:lbBacklightTex(), transparent:true, toneMapped:false, depthWrite:false});
  const MRug = new THREE.MeshBasicMaterial({map:lbRugTex(), toneMapped:false});
  const env = new THREE.Group(); env.name = 'lbEnv';
  const put = (key, mat)=>{ const m = lbBucketMesh(B, key, mat); if(m){ m.name = 'lb-' + key; m.frustumCulled = false; env.add(m); } };
  put('floor', MFloor); put('wall', MW); put('wood', MWd); put('marble', MM); put('brass', MB); put('shade', MS);
  put('bulb', MBu); put('wax', MM); put('flame', MF); put('glass', MG); put('velvet', MV); put('cushion', MC);
  put('rug', MRug); put('glow', MGlow); put('city', MCity); put('backlight', MBack); put('neon', MNeon);
  scene.add(env);
  /* 와인병 36개 — InstancedMesh 1콜 */
  try{
    const parts = [
      {g: CYL, m: M(0, 0.11, 0, 0.052, 0.22, 0.052)},
      {g: CYL, m: M(0, 0.27, 0, 0.018, 0.11, 0.018)},
      {g: CYL, m: M(0, 0.335, 0, 0.02, 0.025, 0.02)}
    ];
    const bArr = {pos:[], nor:[]};
    for(const p of parts){ const g = p.g.index ? p.g.toNonIndexed() : p.g.clone(); g.applyMatrix4(p.m); bArr.pos.push(g.attributes.position.array.slice()); bArr.nor.push(g.attributes.normal.array.slice()); g.dispose(); }
    const cat = list=>{ let n = 0; for(const a of list) n += a.length; const out = new Float32Array(n); let o = 0; for(const a of list){ out.set(a, o); o += a.length; } return out; };
    const bgeo = new THREE.BufferGeometry();
    bgeo.setAttribute('position', new THREE.BufferAttribute(cat(bArr.pos), 3)); bgeo.setAttribute('normal', new THREE.BufferAttribute(cat(bArr.nor), 3));
    const bmat = new THREE.MeshStandardMaterial({color:0xffffff, roughness:0.25, metalness:0.15, emissive:0x140a06, emissiveIntensity:0.8});
    const rows3 = [1.0, 1.205, 1.605];
    const inst = new THREE.InstancedMesh(bgeo, bmat, 12 * rows3.length);
    const dummy = new THREE.Object3D(); const cols = [0x0c2414, 0x2e1209, 0x141c0e, 0x3a2410, 0x1e0d16, 0x0f2016, 0x4a3412, 0x141a2e];
    const tmpC = new THREE.Color(); let bi = 0;
    for(let ri = 0; ri < rows3.length; ri++){
      for(let ci = 0; ci < 12; ci++){
        const bx = -2.72 + ci * 0.235 + (ri % 2 ? 0.04 : 0);
        const s = 0.92 + ((ci * 7 + ri * 13) % 10) / 60;
        dummy.position.set(bx, rows3[ri], -3.34 + ((ci % 3) - 1) * 0.045);
        dummy.rotation.set(0, (ci * 1.3) % 1.2, 0);
        dummy.scale.set(s, 0.9 + ((ci + ri) % 5) / 14, s);
        dummy.updateMatrix(); inst.setMatrixAt(bi, dummy.matrix);
        tmpC.setHex(cols[(ci + ri * 3) % cols.length]); inst.setColorAt(bi, tmpC); bi++;
      }
    }
    inst.instanceMatrix.needsUpdate = true; if(inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.frustumCulled = false; inst.name = 'lb-bottles'; env.add(inst);
  }catch(e){ /* 인스턴스 실패 시 병만 생략 */ }
  LB.built = true;
  return true;
}

/* ---------- 와인바 캐릭터: buildChar → 재질별 구운 리지드(2콜) ---------- */
function lbDispose(root){
  if(!root) return;
  root.traverse && root.traverse(c=>{ if(c.geometry && !c.userData.__sharedGeo) c.geometry.dispose && c.geometry.dispose(); });
}
function lbLookFor(uid, g){
  if(uid === myUid()){
    const w = myWire();
    return {coat:w.coat, pants:w.pants, jacketStyle:w.jacketStyle, hair:w.hair, hairColor:w.hairColor, cosmetic:w.cosmetic};
  }
  const dout = dateOutfitFor(uid, g === 'f' ? 'f' : 'm') || {};
  const gd = (A.GENDER && A.GENDER[g === 'f' ? 'female' : 'male']) || {};
  return { coat: dout.coat || '#ecd9b6', pants: dout.pants || '#3f4c66', jacketStyle: dout.jacketStyle || 'jacket',
    hair: gd.hair || (g === 'f' ? 'long' : 'short'), hairColor: gd.hairColor == null ? 0x241a15 : gd.hairColor };
}
function lbBakeChar(look, gender){
  const g = gender === 'f' ? 'female' : 'male';
  const built = A.buildChar();
  const r = built.userData.refs;
  if(r.helmG) r.helmG.visible = false;
  if(r.shadow) r.shadow.visible = false;
  try{ A.applyCharOutfit(built, outfitOfLook(look, g)); }catch(e){}
  try{ A.applyGender(built, g); }catch(e){}
  const hg = r && r.headG;
  if(hg){
    const style = (look && look.hair) || (g === 'female' ? 'long' : 'short');
    const col = (look && look.hairColor != null) ? look.hairColor : ((A.GENDER && A.GENDER[g]) ? A.GENDER[g].hairColor : 0x241a15);
    if(A.setHeadHair) A.setHeadHair(hg, style, col);
    if(A.applyCosmeticHead) A.applyCosmeticHead(hg, (look && look.cosmetic) || null);
  }
  built.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(built.matrixWorld).invert();
  const lam = { pos:[], nor:[], col:[] }, tex = new Map();
  const walk = (o)=>{
    if(o.visible === false) return;
    if(o.isMesh && o.geometry && o.material && !Array.isArray(o.material)){
      const m = o.material;
      const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      if(m.map && geo.attributes.uv){
        let b = tex.get(m.uuid); if(!b){ b = {mat:m, pos:[], nor:[], uv:[]}; tex.set(m.uuid, b); }
        b.pos.push(geo.attributes.position.array.slice());
        b.nor.push(geo.attributes.normal ? geo.attributes.normal.array.slice() : null);
        b.uv.push(geo.attributes.uv.array.slice());
      } else {
        const c = m.color || new THREE.Color(0xffffff);
        const n = geo.attributes.position.count, arr = new Float32Array(n * 3);
        for(let i = 0; i < n; i++){ arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
        lam.pos.push(geo.attributes.position.array.slice());
        lam.nor.push(geo.attributes.normal ? geo.attributes.normal.array.slice() : null);
        lam.col.push(arr);
      }
      if(geo.dispose) geo.dispose();
    }
    if(o.children) for(const c of o.children) walk(c);
  };
  walk(built);
  const cat = list=>{ let n = 0; for(const a of list) n += a.length; const out = new Float32Array(n); let o2 = 0; for(const a of list){ out.set(a, o2); o2 += a.length; } return out; };
  const root = new THREE.Group();
  if(lam.pos.length){
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(cat(lam.pos), 3));
    if(lam.nor.length === lam.pos.length && lam.nor.every(Boolean)) geo.setAttribute('normal', new THREE.BufferAttribute(cat(lam.nor), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(cat(lam.col), 3));
    geo.computeBoundingSphere();
    if(!LB._charMat) LB._charMat = new THREE.MeshLambertMaterial({vertexColors:true});
    root.add(new THREE.Mesh(geo, LB._charMat));
  }
  for(const b of tex.values()){
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(cat(b.pos), 3));
    if(b.nor.length === b.pos.length && b.nor.every(Boolean)) geo.setAttribute('normal', new THREE.BufferAttribute(cat(b.nor), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(cat(b.uv), 2));
    geo.computeBoundingSphere();
    root.add(new THREE.Mesh(geo, b.mat));
  }
  root.userData.__lb = true;
  return root;
}
function lbApplyAvatar(ent){
  if(!ent || !ent.root) return;
  const url = LB.avatars[ent.uid] || '';
  if(ent.avatarSprite){
    try{ ent.root.remove(ent.avatarSprite); const m = ent.avatarSprite.material; if(m) m.dispose(); }catch(e){}
    ent.avatarSprite = null;
  }
  const meshes = ent.root.children.filter(c=> c.isMesh);
  if(!url){
    meshes.forEach(c=>{ c.visible = true; }); ent.avUrl = ''; ent.labelY = 2.02;
    if(ent.avatar3d && window.SR && SR.Avatar3D) SR.Avatar3D.setVisible(ent.avatar3d, false);
    return;
  }
  meshes.forEach(c=>{ c.visible = false; });
  const it = avItemByUrl(url);
  const g = it ? (it.g === 'm' ? 'm' : 'f') : (/female_/i.test(url) ? 'f' : /male_/i.test(url) ? 'm' : (ent.g === 'f' ? 'f' : 'm'));
  const dm = avSpriteDims(g, LB_AV_H);
  const mat = new THREE.SpriteMaterial({ transparent:true, depthWrite:false, fog:false, toneMapped:false, opacity:0 });
  const sp = new THREE.Sprite(mat); sp.scale.set(dm.w, dm.h, 1); sp.position.set(0, dm.cy, 0); sp.renderOrder = 2;
  ent.root.add(sp); ent.avatarSprite = sp; ent.avUrl = url; ent.labelY = dm.top + 0.14;
  avGetTex(url, (tx)=>{ if(ent.avatarSprite !== sp) return; mat.map = tx; mat.opacity = 1; mat.needsUpdate = true; });
  /* v41 — 진짜 3D GLB 아바타(성별 여/남)를 root 자식으로 배치 · 준비되면 2D 스프라이트 숨김(대기·실패 시 폴백)
     v64 — 내 캐릭터가 3D 의상 GLB(예: female_outfit_black)를 입고 있으면 그 리깅 GLB 로 교체
     v84 — 라운지 상대 참여자도 avatarId 가 3D 의상 GLB 3벌(female_outfit_black · female_outfit_red_dress · male_outfit_navy_suit)이면
           기본 여/남 리깅 GLB 대신 그 의상 GLB 로 교체 — avOutfitOf 성별 일치 가드 · 지연 로드(setOutfit) · 실패 시 기본 모델 폴백 · 안전 dispose 재사용 */
  if(window.SR && SR.Avatar3D){
    const avIt = avItemByUrl(url);
    const oidTry = avOutfitOf(avIt ? avIt.id : '');
    const ogL = SR.Avatar3D.OUTFIT_GENDER || {};
    const outfitId = (oidTry && (!ogL[oidTry] || ogL[oidTry] === g)) ? oidTry : '';   // v84 — 상대(원격) 포함 · 성별 일치 가드
    if(!ent.avatar3d){
      ent.avatar3d = SR.Avatar3D.make(ent.root, { g:g, h:LB_AV3_H, x:0, y:0, z:0, sprite:sp, outfitId:outfitId });
      ent.avatar3d.isLounge = true;
    } else {
      SR.Avatar3D.setParams(ent.avatar3d, { g:g, h:LB_AV3_H, x:0, y:0, z:0, outfitId:outfitId });   // v84 — 상대도 의상 교체 시 같은 루트에서 AV3.setOutfit 지연 로드 스왑
    }
    ent.avatar3d.sprite = sp;
    SR.Avatar3D.setVisible(ent.avatar3d, true);
    if(ent.avatar3d.ready){ SR.Avatar3D.setMotion(ent.avatar3d, 'Idle', { fade:0.20 }); try{ sp.visible = false; }catch(e){} }
  }
}
/* v31 P4 — uid의 아바타 id(아이템)를 지정 → 빌보드 스프라이트 즉시 교체 */
function lbSetAvatarId(uid, id){
  const it = avShopItem(id); if(!uid || !it) return false;
  LB.avatarIds[uid] = it.id;
  const url = avFileUrl(it.id);
  if(LB.avatars[uid] === url) return true;
  LB.avatars[uid] = url;
  if(LB.me && LB.me.uid === uid) lbApplyAvatar(LB.me);
  const r = LB.remotes.get(uid); if(r) lbApplyAvatar(r);
  return true;
}
/* v31 P4 후속 아바타 교체 슬롯: playerId(uid)의 빌보드 일러스트 URL을 설정/해제 ('' 또는 null = 3D 캐릭터로 복귀) */
function setAvatarImage(playerId, url){
  const id = String(playerId || ''); if(!id) return false;
  if(url) LB.avatars[id] = String(url); else { delete LB.avatars[id]; delete LB.avatarIds[id]; }
  if(LB.me && LB.me.uid === id) lbApplyAvatar(LB.me);
  const r = LB.remotes.get(id); if(r) lbApplyAvatar(r);
  return true;
}
function lbSetChar(ent, look, gender){
  if(!ent) return;
  const sig = 'lb|' + charSig(look, gender);
  if(ent.root && ent.sig === sig){ if(!ent.avatarSprite && LB.avatars[ent.uid]) lbApplyAvatar(ent); return; }
  if(ent.root){ try{ LB.scene.remove(ent.root); }catch(e){} if(ent.avatar3d && window.SR && SR.Avatar3D){ try{ SR.Avatar3D.dispose(ent.avatar3d); }catch(e){} ent.avatar3d = null; } lbDispose(ent.root); }
  ent.root = lbBakeChar(look, gender);
  ent.sig = sig;
  ent.root.position.set(ent.x || 0, 0, ent.z || 0);
  ent.root.rotation.y = ent.rot || 0;
  LB.scene.add(ent.root);
  lbApplyAvatar(ent);
}
function lbRoster(){
  try{ return waitMembers().map(m=>({uid:m.uid, nick:m.nick || '라이더', g:m.g === 'f' ? 'f' : 'm', av:m.avatarId || ''})); }catch(e){ return []; }
}
/* 대기실 ready 멤버 + 나를 uid 사전순 정렬한 deterministic 스폰 인덱스 — 모든 기기가 같은 자리 배정 */
function lbSpawnFor(uid){
  const ids = [], seen = {};
  try{ for(const m of waitMembers()){ if(m && m.uid && !seen[m.uid]){ seen[m.uid] = 1; ids.push(m.uid); } } }catch(e){}
  if(!seen[uid]) ids.push(uid);
  if(!seen[myUid()] && myUid() !== uid) ids.push(myUid());
  ids.sort();
  const idx = Math.max(0, ids.indexOf(uid));
  return (LBCFG.spawn && LBCFG.spawn[idx % LBCFG.spawn.length]) || [0, 1.2];
}
/* 스폰 겹침 방지 — 이미 다른 참여자가 차지한 자리(0.55m 이내)면 다음 빈 스폰으로 */
function lbKnownOthers(exceptUid){
  const out = [];
  if(myUid() !== exceptUid) out.push([LB.pos.x, LB.pos.z]);
  for(const [uid, r] of LB.remotes){ if(uid !== exceptUid) out.push([r.tx, r.tz]); }
  for(const uid in LB.remotePos){ if(uid !== exceptUid) out.push([LB.remotePos[uid].x, LB.remotePos[uid].z]); }
  return out;
}
function lbPickSpawn(uid, avoid){
  const sp = LBCFG.spawn || [[0, 1.2]];
  const pref = lbSpawnFor(uid);
  let start = 0;
  for(let i = 0; i < sp.length; i++){ if(sp[i][0] === pref[0] && sp[i][1] === pref[1]){ start = i; break; } }
  const free = (p)=>{ if(!avoid || !avoid.length) return true; for(const a of avoid){ if(Math.hypot(a[0] - p[0], a[1] - p[1]) < 0.55) return false; } return true; };
  for(let k = 0; k < sp.length; k++){ const p = sp[(start + k) % sp.length]; if(free(p)) return p; }
  return pref;
}
function lbResetPos(){
  const sp = lbPickSpawn(myUid(), lbKnownOthers(myUid()));
  LB.pos.x = sp[0]; LB.pos.z = sp[1]; LB.pos.rot = 0; LB.moving = 0;
  LB._sentX = LB._sentZ = LB._sentRot = null; LB.lastSend = 0; LB.lastHeart = 0; LB.forceSend = true;
  LB.myReact = null; LB.myPreset = null; LB.hop = 0;
  lbStopInput();
  lbSnapCam();
}
function lbSnapCam(){
  if(!LB.camPos || !LB.camLook) return;
  LB.camPos.set(clamp(LB.pos.x * 0.5, -1.15, 1.15), 4.8, clamp(LB.pos.z + 4.15, 2.2, 6.8));
  LB.camLook.set(clamp(LB.pos.x * 0.55, -1.0, 1.0), 0.55, clamp(LB.pos.z - 1.05, -2.6, 2.4));
}
function lbEnsureMe(){
  const uid = myUid(), g = myGender();
  if(!LB.me || LB.me.uid !== uid){
    LB.me = { uid:uid, isMe:true, root:null, sig:'', x:LB.pos.x, z:LB.pos.z, rot:LB.pos.rot, g:g, nick:myNick(),
      labelEl:null, bubEl:null, bubIcoEl:null, bubTxEl:null, bubUntil:0, avatarSprite:null };
    LB.meUid = uid;
  }
  LB.me.g = g; LB.me.nick = myNick();
  lbSetChar(LB.me, lbLookFor(uid, g), g);
  lbSetAvatarId(uid, myAvatarId());
  return LB.me;
}
function lbEnsureRemote(m, idx){
  let r = LB.remotes.get(m.uid);
  if(!r){
    const sp = lbPickSpawn(m.uid, lbKnownOthers(m.uid));
    const saved = LB.remotePos[m.uid];
    const x = saved ? clamp(saved.x, -2.65, 2.65) : sp[0], z = saved ? clamp(saved.z, -3.2, 3.15) : sp[1];
    r = { uid:m.uid, isMe:false, root:null, sig:'', nick:m.nick || '라이더', g:m.g === 'f' ? 'f' : 'm',
      x:x, z:z, rot: saved ? saved.rot : 0, tx:x, tz:z, trot: saved ? saved.rot : 0, moving:0, bob:Math.random() * 6,
      labelEl:null, bubEl:null, bubIcoEl:null, bubTxEl:null, bubUntil:0, avatarSprite:null };
    LB.remotes.set(m.uid, r);
  } else { r.nick = m.nick || r.nick; r.g = m.g === 'f' ? 'f' : 'm'; }
  lbSetChar(r, lbLookFor(m.uid, r.g), r.g);
  const avId = LB.avatarIds[m.uid] || (m.av && avShopItem(m.av) ? m.av : avDefaultId(r.g));
  lbSetAvatarId(m.uid, avId);
  const pb = LB.pendingBubs[m.uid];
  if(pb){ delete LB.pendingBubs[m.uid]; if(pb.until > Date.now()) lbBubble(r, pb.ico, pb.tx, pb.until - Date.now()); }
  return r;
}
function lbSyncRoster(){
  if(!LB.built) return;
  const list = lbRoster(), meId = myUid(), ids = new Set(list.map(m=>m.uid));
  for(const [uid, r] of Array.from(LB.remotes.entries())){
    if(r.demo) continue;   // v41 — QA·미리보기용 데모 원격 아바타는 로스터 정리에서 제외
    if(uid === meId || !ids.has(uid)){
      if(r.root){ try{ LB.scene.remove(r.root); }catch(e){} if(r.avatar3d && window.SR && SR.Avatar3D){ try{ SR.Avatar3D.dispose(r.avatar3d); }catch(e){} r.avatar3d = null; } lbDispose(r.root); }
      if(r.labelEl && r.labelEl.parentNode) r.labelEl.parentNode.removeChild(r.labelEl);
      LB.remotes.delete(uid);
    }
  }
  list.forEach((m, idx)=>{ if(m.uid !== meId) lbEnsureRemote(m, idx); });
}
function lbEnsureLabel(ent){
  const wrapEl = $('dtLbLabels'); if(!wrapEl || !ent) return null;
  if(ent.labelEl && ent.labelEl.parentNode === wrapEl) return ent.labelEl;
  const el = document.createElement('div');
  el.className = 'dt-lb-p ' + (ent.g === 'f' ? 'f' : 'm') + (ent.isMe ? ' me' : '');
  el.innerHTML = '<div class="dt-lb-bub"><span class="dt-lb-bub-ico"></span><em class="dt-lb-bub-tx"></em></div>' +
    '<div class="dt-lb-nm"><i>' + avatarBadge(ent.g) + '</i><b>' + esc(ent.nick) + '</b>' + (ent.isMe ? '<u>나</u>' : '') + '</div>';
  wrapEl.appendChild(el);
  ent.labelEl = el; ent.bubEl = el.querySelector('.dt-lb-bub'); ent.bubIcoEl = el.querySelector('.dt-lb-bub-ico'); ent.bubTxEl = el.querySelector('.dt-lb-bub-tx');
  return el;
}
function lbBubble(ent, ico, text, ms){
  if(!ent) return;
  lbEnsureLabel(ent);
  ent.bubUntil = Date.now() + Math.max(400, ms || LBCFG.bubbleMs || 4000);
  if(ent.bubIcoEl) ent.bubIcoEl.textContent = ico || '💬';
  if(ent.bubTxEl) ent.bubTxEl.textContent = text || '';
  if(ent.bubEl) ent.bubEl.classList.add('on');
}
function lbQueueBubble(uid, ico, tx, until){
  const r = LB.remotes.get(uid);
  if(r){ lbBubble(r, ico, tx, until - Date.now()); return; }
  LB.pendingBubs[uid] = {ico:ico, tx:tx, until:until};
}
const _lbV = { v:null };
function lbUpdateLabels(now){
  if(!_lbV.v && window.THREE) _lbV.v = new THREE.Vector3();
  if(!_lbV.v) return;
  const w = window.innerWidth || 390, h = window.innerHeight || 844, cam = LB.cam; if(!cam) return;
  const all = []; if(LB.me) all.push(LB.me); for(const r of LB.remotes.values()) all.push(r);
  for(const ent of all){
    if(!ent || !ent.root) continue;
    if(ent.bubUntil && now > ent.bubUntil){ ent.bubUntil = 0; if(ent.bubEl) ent.bubEl.classList.remove('on'); }
    const el = lbEnsureLabel(ent); if(!el) continue;
    _lbV.v.set(ent.root.position.x, (ent.labelY || 2.02), ent.root.position.z).project(cam);
    const sx = (_lbV.v.x * 0.5 + 0.5) * w, sy = (-_lbV.v.y * 0.5 + 0.5) * h;
    if(_lbV.v.z < -1 || _lbV.v.z > 1 || sx < -70 || sx > w + 70 || sy < 62 || sy > h - 150){ el.style.display = 'none'; continue; }
    if(el.style.display === 'none') el.style.display = '';
    el.style.transform = 'translate(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px) translate(-50%,-100%)';
  }
}
function lbShowShake(){
  const box = $('dtLounge'); if(!box) return;
  box.classList.remove('dt-lb-shake'); void box.offsetWidth; box.classList.add('dt-lb-shake');
}
function lbDoReact(kind){
  const def = (LBCFG.reacts || []).find(x=>x.id === kind); if(!def) return false;
  if(st.screen !== 'waitroom' || !st.open) return false;
  const now = Date.now();
  if(now - (LB._lastReactAt || 0) < (LBCFG.reactCdMs || 450)) return false;
  LB._lastReactAt = now;
  LB.myReact = {kind:kind, ts:now}; LB.forceSend = true;
  if(LB.me) lbBubble(LB.me, def.icon, def.label, LBCFG.bubbleMs || 4000);
  LB.hop = 1;
  sfx('chime'); haptic(8);
  return true;
}
function lbSplitPreset(txt){
  const s = String(txt || '💬 한마디');
  const m = s.match(/^(\S+)\s+(.*)$/);
  return m ? {ico:m[1], tx:m[2]} : {ico:'💬', tx:s};
}
function lbDoSay(phrase){
  if(st.screen !== 'waitroom' || !st.open) return false;
  const now = Date.now();
  if(now - (LB._lastSayAt || 0) < (LBCFG.sayCdMs || 1500)){ toast('한마디는 잠시 뒤에 다시 보낼 수 있어요', '', 1500); return false; }
  const i = Math.max(0, Math.min(DT.waves.length - 1, Number(phrase) || 0));
  LB._lastSayAt = now;
  LB.myPreset = {phrase:i, ts:now}; LB.forceSend = true;
  const sp = lbSplitPreset(DT.waves[i]);
  if(LB.me) lbBubble(LB.me, sp.ico, sp.tx, LBCFG.bubbleMs || 4000);
  sfx('tap');
  return true;
}
function lbPosPayload(now){
  const ms = LBCFG.bubbleMs || 4000;
  return { uid: myUid(), x: Math.round(LB.pos.x * 100) / 100, z: Math.round(LB.pos.z * 100) / 100, rot: Math.round(LB.pos.rot * 100) / 100,
    gender: myGender(), nick: myNick(), avatarId: myAvatarId(),
    reaction: (LB.myReact && now - LB.myReact.ts < ms) ? {kind:LB.myReact.kind, ts:LB.myReact.ts} : null,
    preset: (LB.myPreset && now - LB.myPreset.ts < ms) ? {phrase:LB.myPreset.phrase, ts:LB.myPreset.ts} : null,
    ts: now };
}
function onLoungeEvent(evt, payload){
  if(evt !== 'lounge_pos' || !payload || !payload.uid) return;
  if(isAdminPreview()) return;
  const uid = String(payload.uid); if(uid === myUid()) return;
  if(payload.avatarId && avShopItem(payload.avatarId)) lbSetAvatarId(uid, payload.avatarId);
  const x = Number(payload.x), z = Number(payload.z), rot = Number(payload.rot) || 0;
  if(isFinite(x) && isFinite(z)){
    const cx = clamp(x, -2.9, 2.9), cz = clamp(z, -3.4, 3.2);
    LB.remotePos[uid] = {x:cx, z:cz, rot:rot};
    const r = LB.remotes.get(uid);
    if(r){ r.tx = cx; r.tz = cz; r.trot = rot; if(payload.nick) r.nick = payload.nick; }
  }
  const seen = LB.seen[uid] || (LB.seen[uid] = {reactTs:0, presetTs:0});
  const inLounge = st.screen === 'waitroom' && LB.built;
  if(payload.reaction && Number(payload.reaction.ts) > seen.reactTs){
    seen.reactTs = Number(payload.reaction.ts);
    if(inLounge){
      const def = (LBCFG.reacts || []).find(x2=>x2.id === payload.reaction.kind) || {icon:'🥂', label:'건배'};
      lbQueueBubble(uid, def.icon, def.label, Date.now() + (LBCFG.bubbleMs || 4000));
    }
  }
  if(payload.preset && Number(payload.preset.ts) > seen.presetTs){
    seen.presetTs = Number(payload.preset.ts);
    if(inLounge){
      const i = Math.max(0, Math.min(DT.waves.length - 1, Number(payload.preset.phrase) || 0));
      const sp = lbSplitPreset(DT.waves[i]);
      lbQueueBubble(uid, sp.ico, sp.tx, Date.now() + (LBCFG.bubbleMs || 4000));
    }
  }
}
function lbUpdateCamera(dt, t){
  const cam = LB.cam; if(!cam) return;
  const px = LB.pos.x, pz = LB.pos.z;
  const tx = clamp(px * 0.5, -1.15, 1.15), ty = 4.8, tz = clamp(pz + 4.15, 2.2, 6.8);
  const lx = clamp(px * 0.55, -1.0, 1.0), ly = 0.55, lz = clamp(pz - 1.05, -2.6, 2.4);
  const k = 1 - Math.exp(-4.5 * dt);
  LB.camPos.x += (tx - LB.camPos.x) * k; LB.camPos.y += (ty - LB.camPos.y) * k; LB.camPos.z += (tz - LB.camPos.z) * k;
  LB.camLook.x += (lx - LB.camLook.x) * k; LB.camLook.y += (ly - LB.camLook.y) * k; LB.camLook.z += (lz - LB.camLook.z) * k;
  cam.position.set(LB.camPos.x + Math.sin(t * 0.4) * 0.02, LB.camPos.y + Math.sin(t * 0.6) * 0.015, LB.camPos.z);
  cam.lookAt(LB.camLook.x, LB.camLook.y, LB.camLook.z);
}
function loungeTick(dt, t, now){
  if(!LB.built || !LB.cam) return;
  if(st.screen !== 'waitroom'){ lbStopInput(); return; }
  const adm = isAdminPreview();
  /* 1) 입력 → 이동 (조이스틱 + WASD/방향키) · AABB 충돌 */
  let ix = 0, iz = 0;
  if(LB.joy.active){ ix += LB.joy.dx; iz += LB.joy.dy; }
  const K = LB.keys;
  if(K['KeyA'] || K['ArrowLeft']) ix -= 1;
  if(K['KeyD'] || K['ArrowRight']) ix += 1;
  if(K['KeyW'] || K['ArrowUp']) iz -= 1;
  if(K['KeyS'] || K['ArrowDown']) iz += 1;
  const mag = Math.hypot(ix, iz);
  if(mag > 0.12){
    const strength = Math.min(1, mag), dx = ix / mag, dz = iz / mag;
    const sp = (LBCFG.speed || 2.5) * strength;
    const b = LBCFG.bounds;
    /* 저프레임에서도 가구 앞에 딱 붙어 멈추도록 4cm 서브스텝(AABB 관통 방지) */
    const nSub = Math.max(1, Math.min(8, Math.ceil(sp * dt / 0.04)));
    const sdt = dt / nSub;
    for(let si = 0; si < nSub; si++){
      const nx = clamp(LB.pos.x + dx * sp * sdt, b.x0, b.x1);
      const nz = clamp(LB.pos.z + dz * sp * sdt, b.z0, b.z1);
      if(!lbBoxHit(nx, LB.pos.z)) LB.pos.x = nx;
      if(!lbBoxHit(LB.pos.x, nz)) LB.pos.z = nz;
    }
    const targetRot = Math.atan2(dx, dz);
    LB.pos.rot = SR.U && SR.U.dampAngle ? SR.U.dampAngle(LB.pos.rot, targetRot, 14, dt) : targetRot;
    LB.moving = strength;
  } else LB.moving = 0;
  /* 2) 참여자 동기화 + 내 캐릭터 */
  lbSyncRoster();
  const me = lbEnsureMe();
  me.x = LB.pos.x; me.z = LB.pos.z; me.rot = LB.pos.rot;
  if(LB.hop > 0) LB.hop = Math.max(0, LB.hop - dt * 3.2);
  if(me.root){
    const meA3 = (me.avatar3d && me.avatar3d.ready) ? me.avatar3d : null;
    const bobY = meA3 ? 0 : (LB.moving > 0 ? Math.abs(Math.sin(t * 11)) * 0.055 * Math.min(1, LB.moving) : Math.sin(t * 1.6 + 0.3) * 0.008);
    me.root.position.set(LB.pos.x, bobY + LB.hop * LB.hop * 0.16, LB.pos.z);
    me.root.rotation.y = LB.pos.rot;
    me.root.rotation.z = meA3 ? 0 : (LB.moving > 0 ? Math.sin(t * 11) * 0.04 * LB.moving : 0);
    me.root.rotation.x = meA3 ? 0 : (LB.moving > 0 ? 0.06 * LB.moving : 0);
    /* v43 — 리깅 GLB: 이동 중 Walking · 정지 Idle (가짜 바운싱 제거) */
    if(meA3 && window.SR && SR.Avatar3D){
      const lsp = (LBCFG.speed || 2.5) * (LB.moving || 0);
      SR.Avatar3D.setMotion(meA3, LB.moving > 0 ? (lsp >= 4.2 ? 'Running' : 'Walking') : 'Idle', { fade:0.18, timeScale: LB.moving > 0 ? LB_AV3_WALK_TS : 1 });
    }
  }
  /* 3) 다른 참여자 부드러운 lerp 보간 + 걷기 바운스 */
  for(const r of LB.remotes.values()){
    if(!r.root) continue;
    const ddx = r.tx - r.x, ddz = r.tz - r.z, d = Math.hypot(ddx, ddz);
    const k = 1 - Math.exp(-9 * dt);
    if(d > 0.003){ r.x += ddx * Math.min(1, k); r.z += ddz * Math.min(1, k); r.moving = Math.min(1, d * 4 + 0.25); }
    else { r.x = r.tx; r.z = r.tz; r.moving = 0; }
    const ad = SR.U && SR.U.angDiff ? SR.U.angDiff(r.rot, r.trot) : (r.trot - r.rot);
    r.rot += ad * Math.min(1, 1 - Math.exp(-10 * dt));
    r.bob = (r.bob || 0) + dt * (r.moving > 0 ? 10 : 1.6);
    const rA3 = (r.avatar3d && r.avatar3d.ready) ? r.avatar3d : null;
    r.root.position.set(r.x, rA3 ? 0 : (r.moving > 0 ? Math.abs(Math.sin(r.bob)) * 0.05 * r.moving : Math.sin(r.bob) * 0.008), r.z);
    r.root.rotation.y = r.rot;
    r.root.rotation.z = rA3 ? 0 : (r.moving > 0 ? Math.sin(r.bob) * 0.035 * r.moving : 0);
    if(rA3 && window.SR && SR.Avatar3D) SR.Avatar3D.setMotion(rA3, r.moving > 0 ? 'Walking' : 'Idle', { fade:0.18, timeScale: LB_AV3_WALK_TS });   // v43 — 리깅 GLB 클립
  }
  /* 4) 실시간 위치/방향 브로드캐스트 (120ms 스로틀 + 900ms 하트비트 · 관리자 미리보기는 0건) */
  if(!adm && sock.topics[LOBBY] && sock.topics[LOBBY].state === 'joined'){
    const payload = lbPosPayload(now);
    const moved = LB._sentX == null || Math.abs(payload.x - LB._sentX) > 0.008 || Math.abs(payload.z - LB._sentZ) > 0.008 || Math.abs(payload.rot - LB._sentRot) > 0.03;
    const due = now - LB.lastSend >= (LBCFG.broadcastMs || 120);
    const heart = now - LB.lastHeart >= (LBCFG.heartbeatMs || 900);
    if(LB.forceSend || (moved && due) || heart){
      LB.forceSend = false; LB.lastSend = now; LB.lastHeart = now;
      LB._sentX = payload.x; LB._sentZ = payload.z; LB._sentRot = payload.rot;
      sock.send(LOBBY, 'lounge_pos', payload);
    }
  }
  /* 5) 카메라 추적 + 라벨 투영 */
  lbUpdateCamera(dt, t);
  lbUpdateLabels(now);
}
function lbRefreshTextures(){
  const fix = (sc)=>{ if(!sc) return; sc.traverse(o=>{ if(!o.material) return; const ms = Array.isArray(o.material) ? o.material : [o.material]; for(const m of ms){ if(m && m.map) m.map.needsUpdate = true; if(m) m.needsUpdate = true; } }); };
  try{ fix(LB.scene); fix(SC && SC.scene ? SC.scene : null); }catch(e){}
  try{ for(const k of ['_floorTex', '_cityTex', '_neonTex', '_blTex', '_rugTex']) if(LB[k]) LB[k].needsUpdate = true; }catch(e){}
}
function lbOpenSaySheet(){ const s = $('dtLbSheet'); if(s) s.classList.remove('hidden'); }
function lbCloseSaySheet(){ const s = $('dtLbSheet'); if(s) s.classList.add('hidden'); }
function lbBindJoystick(){
  const joy = $('dtLbJoy'), knob = $('dtLbKnob'); if(!joy) return;
  const R = 40;
  const setKnob = (dx, dy)=>{ if(knob) knob.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)'; };
  const reset = ()=>{ LB.joy.active = false; LB.joy.id = null; LB.joy.dx = 0; LB.joy.dy = 0; setKnob(0, 0); joy.classList.remove('on'); };
  LBCFG._joyReset = reset;
  const move = (ev)=>{ if(!LB.joy.active || (LB.joy.id != null && ev.pointerId !== LB.joy.id)) return; const r = joy.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2; let dx = ev.clientX - cx, dy = ev.clientY - cy; const d = Math.hypot(dx, dy); if(d > R){ dx = dx / d * R; dy = dy / d * R; } setKnob(dx, dy); LB.joy.dx = dx / R; LB.joy.dy = dy / R; };
  joy.addEventListener('pointerdown', (ev)=>{ if(st.screen !== 'waitroom' || !st.open) return; ev.preventDefault(); LB.joy.active = true; LB.joy.id = ev.pointerId; try{ joy.setPointerCapture(ev.pointerId); }catch(e){} joy.classList.add('on'); move(ev); });
  joy.addEventListener('pointermove', move);
  joy.addEventListener('pointerup', (ev)=>{ if(LB.joy.id == null || ev.pointerId === LB.joy.id) reset(); });
  joy.addEventListener('pointercancel', (ev)=>{ if(LB.joy.id == null || ev.pointerId === LB.joy.id) reset(); });
  joy.addEventListener('lostpointercapture', ()=>{ reset(); });
}
function lbIsKey(code){ return code === 'KeyW' || code === 'KeyA' || code === 'KeyS' || code === 'KeyD' || code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight'; }
function lbOnKeyDown(e){
  if(!st.open || st.screen !== 'waitroom' || !lbIsKey(e.code)) return;
  if(st.modal) return;
  if(e.target && e.target.tagName && /INPUT|TEXTAREA/i.test(e.target.tagName)) return;
  LB.keys[e.code] = true;
  try{ e.preventDefault(); }catch(e2){}
}
function lbOnKeyUp(e){ if(lbIsKey(e.code)) LB.keys[e.code] = false; }
function openLoungeMore(){
  if(!isAdminPreview()) return;
  openModal('<div class="dt-modal-t">🛠️ 관리자 테스트 · 와인바 라운지</div>' +
    '<div class="dt-modal-body">로컬 미리보기 — 실제 로비·다른 기기로 패킷 0건</div>' +
    '<button class="dt-mrow" type="button" data-dt="adminRound">💬 1:1 촛불 테이블로 이동 <i>3D 카페 · 밸런스 · 리액션 · 🎁 선물</i></button>' +
    '<button class="dt-mrow" type="button" data-dt="adminResult">💖 매칭 결과 · 애프터 톡 미리보기 <i>24h · ⏳ +24h 연장</i></button>' +
    '<button class="dt-mrow ghost" type="button" data-dt="adminExit">✕ 미리보기 종료 (로비로)</button>', {key:'loungeAdmin', label:'관리자 테스트'});
}

/* ====================================================================
 *  3D 1:1 카페 씬 (별도 THREE.Scene · 도시 씬 드로우콜 영향 0)
 * ==================================================================== */
const SC = {
  built:false, renderer:null, scene:null, cam:null, amb:null, mood:null, rim:null,
  me:null, opp:null, chairMe:null, chairOpp:null, cupMe:null, cupOpp:null, heartG:null,
  hearts:[], bubbles:[], camPos:null, camLook:null, oppProfile:null, oppVisible:false, active:false,
  camMode:'two', camK:0, fov:54, phaseColor:new THREE.Color(0x9fd8ff),
  propCake:null, propBouquet:null, moodFlash:0
};
const SC_AV_H = 1.42;   // v31 P4 — 1:1 테이블 아바타 보이는 키(발끝 y=0 정렬)
const SC_AV3_H = 1.42;  // v41 — 1:1 테이블 3D GLB 아바타 보이는 키
const SC_AV3_SIT_Y = 0.10;  // v43 — Sitting 클립(참조 좌석 0.42m)을 카페 의자(좌판 상단 0.505m)에 정합 (1.42m 스케일 · 엉덩이=좌판, 발은 테이블 아래)
const LB_AV3_WALK_TS = 1.25;  // v43 — 와인바 라운지 도보(2.5m/s) Walking 클립 재생 배율
function disposeObj(o){
  if(!o) return;
  if(o.parent) o.parent.remove(o);
  o.traverse && o.traverse(c=>{ if(c.geometry) c.geometry.dispose && c.geometry.dispose(); if(c.material){ const ms = Array.isArray(c.material) ? c.material : [c.material]; for(const m of ms){ if(m.map && m.__ownTex) m.map.dispose(); m.dispose && m.dispose(); } } });
}
function mergeChildren(group){
  // 같은 머티리얼의 자식 메시(예: 헤어 7~11파츠)를 1개 메시로 병합 → 드로우콜 절감
  return mergeByMaterial(group);
}
function mergeByMaterial(group, skip){
  try{
    if(!group || !group.children) return;
    const byMat = new Map();
    for(const c of group.children.slice()){
      if(!c.isMesh || !c.geometry || !c.material || c.material.transparent) continue;
      if(skip && skip.indexOf(c) >= 0) continue;
      const arr = byMat.get(c.material) || []; arr.push(c); byMat.set(c.material, arr);
    }
    group.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
    for(const [mat, meshes] of byMat){
      if(meshes.length < 2) continue;
      const arrays = [], norms = [], uvs = [];
      let hasUv = true, ok = true;
      for(const m of meshes){
        let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
        if(!g.attributes.position){ ok = false; break; }
        arrays.push(g.attributes.position.array);
        norms.push(g.attributes.normal ? g.attributes.normal.array : null);
        if(g.attributes.uv) uvs.push(g.attributes.uv.array); else hasUv = false;
      }
      if(!ok) continue;
      const cat = (list)=>{ let n = 0; for(const a of list) n += a.length; const out = new Float32Array(n); let o = 0; for(const a of list){ out.set(a, o); o += a.length; } return out; };
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(cat(arrays), 3));
      if(norms.every(Boolean)) geo.setAttribute('normal', new THREE.BufferAttribute(cat(norms), 3));
      if(hasUv) geo.setAttribute('uv', new THREE.BufferAttribute(cat(uvs), 2));
      const merged = new THREE.Mesh(geo, mat);
      for(const m of meshes){ group.remove(m); }
      group.add(merged);
    }
  }catch(e){ /* 병합 실패 시 원본 유지 */ }
}
function mkGlowTex(color)
{ return SR.Tex && SR.Tex.glow ? SR.Tex.glow(color) : null; }

function mkChair(){
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({color:0x5a3a3c, roughness:0.8, metalness:0.05});
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.46), m); seat.position.set(0, 0.47, 0); g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.06), m); back.position.set(0, 0.72, -0.21); g.add(back);
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.32), m); legs.position.set(0, 0.22, 0); g.add(legs);
  mergeByMaterial(g);
  return g;
}
function mkCup(){
  /* v31 P1 — 테이블 위에 항상 놓인 따뜻한 머그컵(드로우콜 절감: 바디 1메시 + 스팀 스프라이트 1) */
  const g = new THREE.Group();
  const mugMat = new THREE.MeshStandardMaterial({color:0xf3e8d6, roughness:0.45, emissive:0x22140a, emissiveIntensity:0.06});
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.035, 0.085, 16), mugMat);
  cup.position.set(0, 0.0425, 0); g.add(cup);
  let st = null;
  if(SR.Tex && SR.Tex.glow){ st = SR.glowSprite(SR.Tex.glow('#fff4e0'), 0xfff4e0, 0.17, 0.34); st.position.set(0, 0.16, 0); g.add(st); g.userData.steam = st; }
  g.visible = true;
  return g;
}
/* v31 P1 — 테이블 위 소품: 따뜻한 펜던트 램프 + 작은 캔들 램프 (로맨틱 카페 분위기) */
function mkPendantLamp(){
  const g = new THREE.Group();
  const cordMat = new THREE.MeshStandardMaterial({color:0x7a5226, roughness:0.55, metalness:0.25});
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.75, 6), cordMat); cord.position.set(0, 2.88, -0.8); g.add(cord);
  const shadeMat = new THREE.MeshStandardMaterial({color:0xd9954f, roughness:0.55, emissive:0x6a3f10, emissiveIntensity:0.4, side:THREE.DoubleSide});
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.17, 18, 1, true), shadeMat); shade.position.set(0, 2.52, -0.8); g.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), new THREE.MeshBasicMaterial({color:0xffd79a})); bulb.position.set(0, 2.44, -0.8); g.add(bulb);
  return g;
}
function mkCandle(){
  const g = new THREE.Group();
  const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.06, 14), new THREE.MeshStandardMaterial({color:0xfff1d4, roughness:0.6, emissive:0x6a4a20, emissiveIntensity:0.45}));
  wax.position.set(0, 0.74 + 0.03, -0.1); g.add(wax);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), new THREE.MeshBasicMaterial({color:0xffd27a}));
  flame.scale.set(1, 1.7, 1); flame.position.set(0, 0.74 + 0.082, -0.1); g.add(flame);
  if(SR.Tex && SR.Tex.glow){ const glow = SR.glowSprite(SR.Tex.glow('#ffcf8a'), 0xffcf8a, 0.4, 0.55); glow.position.set(0, 0.74 + 0.09, -0.1); g.add(glow); }
  return g;
}
function heartTex(){
  if(SC._htex) return SC._htex;
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d');
  x.clearRect(0, 0, 64, 64);
  x.fillStyle = '#ff5c9a'; x.beginPath(); x.moveTo(32, 56);
  x.bezierCurveTo(6, 36, 6, 12, 20, 12); x.bezierCurveTo(28, 12, 32, 20, 32, 22);
  x.bezierCurveTo(32, 20, 36, 12, 44, 12); x.bezierCurveTo(58, 12, 58, 36, 32, 56);
  x.closePath(); x.fill();
  const tx = new THREE.CanvasTexture(c); tx.minFilter = THREE.LinearFilter; tx.generateMipmaps = false;
  SC._htex = tx; return tx;
}
function mkHeart(){
  const mat = new THREE.SpriteMaterial({map:heartTex(), transparent:true, depthWrite:false, fog:false});
  const sp = new THREE.Sprite(mat); sp.scale.set(0.14, 0.14, 1); sp.visible = false; return sp;
}
/* v31 P2 — 선물 연출 스프라이트(케이크·꽃다발) — 평소 hidden(드로우콜 0) · 선물 시 3.2초 팝 */
function mkEmojiProp(ch, size){
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d');
  x.clearRect(0, 0, 128, 128); x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '96px "Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif';
  x.fillText(ch, 64, 72);
  const tex = new THREE.CanvasTexture(c); tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, opacity: 0 });
  const sp = new THREE.Sprite(mat); sp.scale.set(size, size, 1); sp.visible = false;
  sp.userData.t = 0; sp.userData.life = 3.2; sp.userData.base = size; sp.userData.baseY = 0.82;
  return sp;
}
function charSig(look, gender){
  look = look || {};
  return [look.coat || '', look.pants || '', look.jacketStyle || '', look.hair || '', look.hairColor == null ? '' : look.hairColor, look.cosmetic || '', gender || 'm'].join('|');
}
function mkLookChar(look, gender){
  const root = A.buildChar();
  const r = root.userData.refs;
  if(r.helmG) r.helmG.visible = false;
  if(r.shadow) r.shadow.visible = false;   // 드로우콜 절감(테이블 위 인물)
  const g = gender === 'f' ? 'female' : 'male';
  try{ A.applyCharOutfit(root, outfitOfLook(look, g)); }catch(e){}
  try{ A.applyGender(root, g); }catch(e){}
  const hg = r && r.headG;
  if(hg){
    const style = (look && look.hair) || (g === 'female' ? 'long' : 'short');
    const col = (look && look.hairColor != null) ? look.hairColor : ((A.GENDER && A.GENDER[g]) ? A.GENDER[g].hairColor : 0x241a15);
    if(A.setHeadHair) A.setHeadHair(hg, style, col);
    if(A.applyCosmeticHead) A.applyCosmeticHead(hg, (look && look.cosmetic) || null);
    mergeByMaterial(hg.userData.hair);                 // 헤어 파츠 병합
    if(hg.userData._cos) mergeByMaterial(hg.userData._cos);
    mergeByMaterial(hg);                               // 귀 2개 병합 (head·hair는 재질 달라 유지)
  }
  if(r && r.body) mergeByMaterial(r.body, [r.torso, r.hips, r.coat, r.hood]);   // 어깨 2개 병합(호흡하는 torso는 보호)
  root.userData.__sig = charSig(look, gender);
  return root;
}
function ensureCharRoot(ent, look, gender, x, rotY){
  if(!ent) return;
  const sig = charSig(look, gender);
  if(ent.root && ent.root.userData.__sig === sig) return;
  if(ent.root){ try{ if(ent.avatar3d && window.SR && SR.Avatar3D){ try{ SR.Avatar3D.dispose(ent.avatar3d); }catch(e){} ent.avatar3d = null; } disposeObj(ent.root); }catch(e){} }
  const root = mkLookChar(look, gender);
  root.position.set(x, 0, 0); root.rotation.y = rotY;
  SC.scene.add(root);
  ent.root = root;
  ent.ph = ent.ph == null ? Math.random() * 6 : ent.ph;
  ent.anim = null;
  ent.avatarSprite = null;
  ent.charMeshes = null;
  scApplyAvatar(ent, ent.avId);
}
/* 1:1 캐릭터는 root 아래에 Group이 중첩돼 있어 전체 Mesh를 수집해야 숨길 수 있다 */
function scCharMeshes(ent){
  if(ent && ent.charMeshes && ent.charMeshes.length && ent.charMeshes[0].parent) return ent.charMeshes;
  const list = [];
  if(ent && ent.root) ent.root.traverse(o=>{ if(o.isMesh) list.push(o); });
  if(ent) ent.charMeshes = list;
  return list;
}
/* v31 P4 — 1:1 테이블도 동일한 고퀄 2.5D 일러스트 빌보드(3D 박스 캐릭터 숨김 · 종횡비 유지 · 발끝 바닥 정렬) */
function scApplyAvatar(ent, id){
  if(!ent || !ent.root) return;
  const url = avFileUrl(id);
  const it = avShopItem(id); const g = it && it.g === 'm' ? 'm' : 'f';
  /* v86 — 3D 의상 GLB 스왑 대상(avOutfitOf + OUTFIT_GENDER 성별 일치 가드)을 먼저 계산
     · 진입 전 호출처럼 ent.avId 가 이미 새 id 로 바뀐 뒤 불려도 의상 상태가 어긋나 있으면 건너뛰지 않고 재적용 */
  const oidTry = avOutfitOf(it ? it.id : '');
  const ogT = (window.SR && SR.Avatar3D && SR.Avatar3D.OUTFIT_GENDER) || {};
  const outfitId = (oidTry && (!ogT[oidTry] || ogT[oidTry] === g)) ? oidTry : '';
  if(ent.avatarSprite && ent.avId === id && (!ent.avatar3d || (ent.avatar3d.outfit || '') === outfitId)) return;
  if(ent.avatarSprite){
    try{ ent.root.remove(ent.avatarSprite); const m = ent.avatarSprite.material; if(m) m.dispose(); }catch(e){}
    ent.avatarSprite = null;
  }
  const meshes = scCharMeshes(ent);
  if(!url){ meshes.forEach(c=>{ c.visible = true; }); ent.avId = id || ''; return; }
  meshes.forEach(c=>{ c.visible = false; });
  const dm = avSpriteDims(g, SC_AV_H);
  const mat = new THREE.SpriteMaterial({ transparent:true, depthWrite:false, fog:false, toneMapped:false, opacity:0 });
  const sp = new THREE.Sprite(mat); sp.scale.set(dm.w, dm.h, 1); sp.position.set(0, dm.cy, -0.12); sp.renderOrder = 3;
  ent.root.add(sp); ent.avatarSprite = sp; ent.avId = id; ent.avSpriteY = dm.cy;
  avGetTex(url, (tx)=>{ if(ent.avatarSprite !== sp) return; mat.map = tx; mat.opacity = 1; mat.needsUpdate = true; });
  /* v41 — 1:1 테이블도 진짜 3D GLB 아바타(서로 마주 보도록 root 회전 그대로) · v43 Sitting 클립 + 의자 높이 Y
     v64 — 내 캐릭터(SC.me)가 3D 의상 GLB를 입고 있으면 그 리깅 GLB 로 교체
     v86 — 1:1 카페 테이블 상대(원격) 참여자도 avatarId 가 3D 의상 GLB 3벌(female_outfit_black · female_outfit_red_dress · male_outfit_navy_suit)이면
           기본 여/남 리깅 GLB 대신 그 의상 GLB 로 교체 — v84 와인바 라운지(lbApplyAvatar)와 동일 패턴: avOutfitOf + OUTFIT_GENDER 성별 일치 가드 ·
           지연 로드(setOutfit) · 실패 시 기본 성별 모델 폴백 · 안전 dispose 재사용 */
  if(window.SR && SR.Avatar3D){
    if(!ent.avatar3d){
      ent.avatar3d = SR.Avatar3D.make(ent.root, { g:g, h:SC_AV3_H, x:0, y:SC_AV3_SIT_Y, z:0, sprite:sp, outfitId:outfitId });
      ent.avatar3d.isTable = true;
    } else {
      SR.Avatar3D.setParams(ent.avatar3d, { g:g, h:SC_AV3_H, x:0, y:SC_AV3_SIT_Y, z:0, outfitId:outfitId });
    }
    ent.avatar3d.sprite = sp;
    SR.Avatar3D.setVisible(ent.avatar3d, true);
    if(ent.avatar3d.ready){ SR.Avatar3D.setMotion(ent.avatar3d, 'Sitting', { fade:0.18 }); try{ sp.visible = false; }catch(e){} }
  }
}
function outfitOfLook(look, fallbackGender){
  return {
    jacket:{color: (look && look.coat) || '#20232e', style: (look && look.jacketStyle) || 'jacket'},
    pants:{color: (look && look.pants) || '#2d4166', style:'pants'},
    helmet:{color:'#f0f2f7', style:'open'}
  };
}
function bubbleOf(idx){
  if(SC.bubbles[idx]) return SC.bubbles[idx];
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  const mat = new THREE.SpriteMaterial({map:tex, transparent:true, depthWrite:false, fog:false, opacity:0});
  const sp = new THREE.Sprite(mat); sp.scale.set(0.62, 0.31, 1); sp.position.set(0, 1.62, 0.1); sp.visible = false;
  sp.center.set(0.5, 0);
  SC.bubbles[idx] = {sprite:sp, canvas:c, ctx:x, tex:tex, t:0};
  return SC.bubbles[idx];
}
function drawBubble(b, emoji, text){
  const x = b.ctx; x.clearRect(0, 0, 256, 128);
  x.fillStyle = 'rgba(14,10,24,0.9)';
  const r = 34; x.beginPath(); x.moveTo(20 + r, 14); x.lineTo(236 - r, 14); x.quadraticCurveTo(236, 14, 236, 14 + r); x.lineTo(236, 88 - r); x.quadraticCurveTo(236, 88, 236 - r, 88); x.lineTo(140, 88); x.lineTo(128, 116); x.lineTo(116, 88); x.lineTo(20 + r, 88); x.quadraticCurveTo(20, 88, 20, 88 - r); x.lineTo(20, 14 + r); x.quadraticCurveTo(20, 14, 20 + r, 14); x.closePath(); x.fill();
  x.lineWidth = 5; x.strokeStyle = '#ffd166'; x.stroke();
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = '#fff3d6'; x.font = '800 34px Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  x.fillText(emoji + ' ' + text, 128, 52);
  b.tex.needsUpdate = true;
}
function bubbleShow(who, emoji, text){
  const idx = who === 'opp' ? 1 : 0;
  const ent = idx ? SC.opp : SC.me; if(!ent || !ent.root) return;
  const b = bubbleOf(idx);
  if(b.sprite.parent !== ent.root){ ent.root.add(b.sprite); }
  drawBubble(b, emoji, text);
  b.sprite.visible = true; b.sprite.material.opacity = 1; b.t = 1.5;
}
function spawnHearts(who){
  if(!SC.heartG) return;
  const idx = who === 1 ? 1 : 0;
  const ent = idx ? SC.opp : SC.me; if(!ent || !ent.root) return;
  const bx = ent.root.position.x, by = 1.22;
  let n = 0;
  for(const h of SC.hearts){
    if(h.userData.on) continue;
    h.userData.on = true; h.userData.t = 0; h.userData.life = 1.5;
    h.userData.vx = (Math.random() - 0.5) * 0.5; h.userData.vy = 0.5 + Math.random() * 0.5; h.userData.vz = (Math.random() - 0.5) * 0.3;
    h.position.set(bx + (Math.random() - 0.5) * 0.3, by + Math.random() * 0.15, 0.08 + Math.random() * 0.1);
    h.visible = true; h.material.opacity = 1; h.scale.setScalar(0.12 + Math.random() * 0.08);
    if(++n >= 6) break;
  }
}
function ensureScene(){
  if(SC.built) return true;
  if(!window.THREE) return false;
  const rnd = SR.debug && SR.debug.renderer; if(!rnd) return false;
  SC.renderer = rnd;
  const scene = new THREE.Scene(); SC.scene = scene;
  scene.background = new THREE.Color(0x1c1218);
  scene.fog = new THREE.Fog(0x1c1218, 4.8, 10.5);
  const cam = new THREE.PerspectiveCamera(54, 390 / 844, 0.08, 40); SC.cam = cam;
  SC.camPos = new THREE.Vector3(0, 1.30, 3.58); SC.camLook = new THREE.Vector3(0, 0.97, 0);
  /* v31 P1 — 따뜻한 카페 펜던트 조명 밸런스 (헤미스피어 + 키 + 필 + 림) → 상의가 검게 뭉개지지 않음 */
  /* v44 — 1:1 테이블 얼굴 조명 업그레이드: 웜 필/바운스 + 필 라이트 강화 → 그림자 뭉침·창백함 해소 (드로우콜 0 · 라이트만 추가) */
  SC.hemi = new THREE.HemisphereLight(0xfff0dc, 0x4a2e38, 0.68); scene.add(SC.hemi);
  SC.amb = new THREE.AmbientLight(0xffe4cc, 0.32); scene.add(SC.amb);
  const key = new THREE.PointLight(0xffbf78, 2.1, 12, 1.3); key.position.set(0, 2.3, 0.9); scene.add(key); SC.mood = key;
  const rim = new THREE.PointLight(0x9fb4ff, 0.95, 10, 1.4); rim.position.set(0, 2.0, -1.9); scene.add(rim); SC.rim = rim;
  const fill = new THREE.DirectionalLight(0xffe2cc, 0.62); fill.position.set(-1.2, 1.8, 2.6); scene.add(fill); SC.fill = fill;
  const fill2 = new THREE.DirectionalLight(0xffcfb0, 0.42); fill2.position.set(1.6, 1.7, 2.2); scene.add(fill2); SC.fill2 = fill2;
  /* v44 — 양쪽 얼굴 앞·아래 웜 바운스(테이블 캔들 반사 느낌) + 정면 웜 필 */
  SC.faceWarm = new THREE.DirectionalLight(0xffd9b8, 0.50); SC.faceWarm.position.set(0, 1.5, 3.4); scene.add(SC.faceWarm);
  SC.faceL = new THREE.PointLight(0xffd6ac, 0.62, 2.8, 1.6); SC.faceL.position.set(-0.50, 1.16, 1.05); scene.add(SC.faceL);
  SC.faceR = new THREE.PointLight(0xffd6ac, 0.62, 2.8, 1.6); SC.faceR.position.set(0.50, 1.16, 1.05); scene.add(SC.faceR);
  SC.candleBounce = new THREE.PointLight(0xffb469, 0.40, 1.7, 1.7); SC.candleBounce.position.set(0, 0.94, 0.26); scene.add(SC.candleBounce);

  const floorMat = new THREE.MeshStandardMaterial({color:0x3a2733, roughness:0.92});
  const floor = new THREE.Mesh(new THREE.CircleGeometry(3.4, 40), floorMat);
  floor.rotation.x = -Math.PI / 2;

  // 카페 테이블 (원형 · 높이 0.74) — 다리·받침 + 바닥은 같은 재질로 묶어 병합
  const wood = new THREE.MeshStandardMaterial({color:0x94643f, roughness:0.5, metalness:0.08, emissive:0x231208, emissiveIntensity:0.22});
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.055, 28), wood); top.position.set(0, 0.7125, 0); scene.add(top);
  { const lb = new THREE.Group(); const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.70, 12), floorMat); leg.position.set(0, 0.35, 0); lb.add(leg);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.03, 20), floorMat); base.position.set(0, 0.015, 0); lb.add(base);
    lb.add(floor); mergeByMaterial(lb); scene.add(lb); }

  /* v44 — 두 사람 신발이 테이블 아래서 겹치지 않도록 살짝 벌림 (0.44 → 0.52 · 안쪽 각도 0.86 → 0.76rad) */
  const chairMe = mkChair(); chairMe.position.set(-0.52, 0, 0); chairMe.rotation.y = 0.76; scene.add(chairMe); SC.chairMe = chairMe;
  const chairOpp = mkChair(); chairOpp.position.set(0.52, 0, 0); chairOpp.rotation.y = -0.76; scene.add(chairOpp); SC.chairOpp = chairOpp;

  // 배경 네온 글로우 (무드등)
  if(SR.Tex && SR.Tex.glow){
    const g1 = SR.glowSprite(SR.Tex.glow('#ff4d8d'), 0xff4d8d, 3.8, 0.30); g1.position.set(-0.85, 1.5, -2.7); scene.add(g1);
    const g2 = SR.glowSprite(SR.Tex.glow('#5ce1e6'), 0x5ce1e6, 3.0, 0.26); g2.position.set(0.95, 1.12, -2.6); scene.add(g2);
  }

  const cupMe = mkCup(); cupMe.position.set(-0.26, 0.74, 0.1); scene.add(cupMe); SC.cupMe = cupMe;
  const cupOpp = mkCup(); cupOpp.position.set(0.26, 0.74, 0.1); scene.add(cupOpp); SC.cupOpp = cupOpp;
  // v31 P1 — 따뜻한 펜던트 램프 · 테이블 캔들 소품
  SC.lamp = mkPendantLamp(); scene.add(SC.lamp);
  SC.candle = mkCandle(); scene.add(SC.candle);

  SC.me = {root:null, ph:0.3, anim:null, avId:'', avatarSprite:null, avSpriteY:0.71};
  SC.opp = {root:null, ph:1.7, anim:null, avId:'', avatarSprite:null, avSpriteY:0.71};
  ensureCharRoot(SC.me, myWire(), myWire().gender, -0.52, 0.76);
  SC.opp.root = null;

  // 하트 파티클 풀 6
  SC.heartG = new THREE.Group(); scene.add(SC.heartG);
  for(let i = 0; i < 6; i++){ const h = mkHeart(); SC.heartG.add(h); SC.hearts.push(h); }

  // v31 P2 — 선물 연출 스프라이트 (hidden 상태 = 드로우콜 0)
  SC.propCake = mkEmojiProp('🍰', 0.34); SC.propCake.position.set(0.2, 0.82, 0.18); SC.propCake.userData.baseY = 0.82; scene.add(SC.propCake);
  SC.propBouquet = mkEmojiProp('💐', 0.36); SC.propBouquet.position.set(0.2, 0.84, 0.18); SC.propBouquet.userData.baseY = 0.84; scene.add(SC.propBouquet);

  SC.built = true;
  sizeCam();
  return true;
}
function sizeCam(){
  if(SC.cam){ const w = window.innerWidth || 390, h = window.innerHeight || 844; SC.cam.aspect = w / h; SC.cam.updateProjectionMatrix(); }
  if(LB.cam){ const w2 = window.innerWidth || 390, h2 = window.innerHeight || 844; LB.cam.aspect = w2 / h2; LB.cam.updateProjectionMatrix(); }
}
function sitPose(root){
  const r = root.userData.refs;
  r.body.position.y = -0.44;
  r.legL.rotation.x = r.legR.rotation.x = -1.45;
  r.kneeL.rotation.x = r.kneeR.rotation.x = 1.45;
  r.armL.rotation.x = r.armR.rotation.x = -0.55;
  r.elbowL.rotation.x = r.elbowR.rotation.x = -1.05;
  r.armL.rotation.z = 0.10; r.armR.rotation.z = -0.10;
  r.body.rotation.x = 0; r.body.rotation.y = 0; r.body.rotation.z = 0;
  r.headPivot.rotation.x = -0.03; r.headPivot.rotation.y = 0; r.headPivot.rotation.z = 0;
}
function animSeat(ent, dt, t, lookAtOther){
  if(!ent || !ent.root) return;
  const r = ent.root.userData.refs;
  sitPose(ent.root);
  const br = Math.sin(t * 1.5 + ent.ph);
  r.body.position.y = -0.44 + br * 0.006;
  /* v31 P4 — 빌보드 아바타 스프라이트 호흡/좌우 스웨이 + 웃을 때 톡 튀기 */
  if(ent.avatarSprite){
    const sp = ent.avatarSprite;
    sp.position.y = (ent.avSpriteY != null ? ent.avSpriteY : 0.71) + br * 0.012;
    sp.position.x = Math.sin(t * 0.45 + ent.ph) * 0.012;
    if(ent.anim && ent.anim.t > 0 && ent.anim.kind === 'laugh') sp.position.y += Math.abs(Math.sin(t * 15)) * 0.02;
    if(ent.anim && ent.anim.t > 0 && ent.anim.kind === 'heart') sp.scale.set(sp.scale.x * 1.0, sp.scale.y, 1);
  }
  /* v43 — 리깅 GLB 아바타: Sitting 클립으로 실제 착석(마주 앉은 카페 테이블 · 무릎 ~90° · 가짜 바운싱 0) */
  if(ent.avatar3d && ent.avatar3d.ready && window.SR && SR.Avatar3D){
    SR.Avatar3D.setMotion(ent.avatar3d, 'Sitting', { fade:0.20 });
    SR.Avatar3D.pose(ent.avatar3d, { bobY:0, rotX:0, rotZ:0 });
  }
  r.torso.scale.y = r.baseTorsoY * (1 + br * 0.012);
  r.body.rotation.z = Math.sin(t * 0.5 + ent.ph) * 0.01;
  r.headPivot.rotation.y = Math.sin(t * 0.55 + ent.ph) * 0.10 + (lookAtOther ? Math.sin(t * 0.3 + ent.ph) * 0.06 : 0);
  r.headPivot.rotation.x = Math.sin(t * 1.1 + ent.ph) * 0.025 - 0.03;
  if(ent.anim && ent.anim.t > 0){
    ent.anim.t -= dt;
    const k = ent.anim.kind;
    if(k === 'laugh'){ r.body.position.y += Math.abs(Math.sin(t * 15)) * 0.028; r.headPivot.rotation.x -= 0.16; }
    else if(k === 'heart'){ r.headPivot.rotation.z = 0.14; r.headPivot.rotation.y *= 0.4; }
    else if(k === 'shy'){ r.headPivot.rotation.y += 0.5; r.headPivot.rotation.x += 0.2; }
    else if(k === 'coffee'){ r.armR.rotation.x = -0.95; r.elbowR.rotation.x = -0.5; }
    if(ent.anim.t <= 0) ent.anim = null;
  }
}
function buildOrUpdateScene(){
  if(!ensureScene()) return;
  SC.active = true;
  const meLook = myWire();
  SC.me.avId = myAvatarId();
  ensureCharRoot(SC.me, meLook, meLook.gender, -0.52, 0.76);
  scApplyAvatar(SC.me, SC.me.avId);
  SC.oppProfile = null;
  applyOppLook(sess && sess.oppProfile);
  SC.opp.root.visible = !(sess && sess.emptyChair);
  SC.cupMe.visible = true; SC.cupOpp.visible = true;
  for(const cup of [SC.cupMe, SC.cupOpp]){ if(cup){ cup.userData.t = 0; cup.scale.set(1, 1, 1); } }
  for(const h of SC.hearts){ h.userData.on = false; h.visible = false; }
  for(const sp of [SC.propCake, SC.propBouquet]){ if(sp){ sp.userData.t = 0; sp.visible = false; sp.material.opacity = 0; } }
  SC.moodFlash = 0;
}
function applyOppLook(pr){
  if(!SC.built) return;
  SC.oppProfile = pr || null;
  if(!pr){ if(SC.opp.root) SC.opp.root.visible = false; return; }
  const g = pr.gender === 'f' ? 'f' : 'm';
  const dout = dateOutfitFor((sess && sess.oppUid) || pr.nick || '', g) || {};
  SC.opp.avId = (pr.avatarId && avShopItem(pr.avatarId)) ? pr.avatarId : avDefaultId(g);
  ensureCharRoot(SC.opp, {coat:pr.coat || dout.coat, pants:pr.pants || dout.pants, jacketStyle:pr.jacketStyle || dout.jacketStyle, hair:pr.hair, hairColor:pr.hairColor, cosmetic:pr.cosmetic}, g, 0.52, -0.76);
  scApplyAvatar(SC.opp, SC.opp.avId);
  if(SC.opp.root) SC.opp.root.visible = !(sess && sess.emptyChair);
}
function hideScene(){ SC.active = false; SC.oppProfile = null; if(SC.opp && SC.opp.root) SC.opp.root.visible = false; lbStopInput(); }

function applyReactVisual(kind, sender){
  // 보내는 쪽 → 받는 쪽 대상
  const target = sender === 'me' ? 'opp' : 'me';
  const tEnt = target === 'opp' ? SC.opp : SC.me;
  const sEnt = sender === 'me' ? SC.me : SC.opp;
  if(!SC.active || !SC.built) return;
  if(kind === 'coffee'){
    const cup = target === 'opp' ? SC.cupOpp : SC.cupMe;
    if(cup){ cup.visible = true; cup.userData.t = 2.6; }
    if(tEnt) tEnt.anim = {kind:'coffee', t:1.4};
    bubbleShow(target, '☕', '아메리카노!');
  } else if(kind === 'laugh'){
    if(sEnt) sEnt.anim = {kind:'laugh', t:1.3};
    bubbleShow(sender, '😂', 'ㅋㅋㅋ');
  } else if(kind === 'heart'){
    if(sEnt) sEnt.anim = {kind:'heart', t:1.5};
    bubbleShow(sender, '💓', '심쿵');
    spawnHearts(sender === 'opp' ? 1 : 0);
  } else if(kind === 'shy'){
    if(sEnt) sEnt.anim = {kind:'shy', t:1.3};
    bubbleShow(sender, '🙈', '부끄');
  }
}
function updateCamera(dt, t){
  const cam = SC.cam; if(!cam) return;
  const el = st.screen === 'round' ? roundEl() : 0;
  let tx = 0, ty = 1.30, tz = 3.58, lx = 0, ly = 0.97, lz = 0, fov = 50;   // v44 — 좌석 간격 0.52m 확보에 맞춰 카메라 한 발 뒤로
  if(st.screen === 'result' || st.screen === 'final'){
    tx = 0; ty = 1.34; tz = 3.15; ly = 1.03; fov = 47;
  } else if(st.closeCam && SC.opp && SC.opp.root && SC.opp.root.visible){
    const ox = SC.opp.root.position.x;
    tx = ox * 0.55; ty = 1.30; tz = 1.5; lx = ox; ly = 1.15; lz = 0; fov = 40;
  } else if(el >= 45 && el < DT.roundSec){
    tz = 3.45; fov = 47;   // 마지막 10초 살짝 당김
  }
  const k = 1 - Math.exp(-6 * dt);
  SC.camPos.x += (tx - SC.camPos.x) * k; SC.camPos.y += (ty - SC.camPos.y) * k; SC.camPos.z += (tz - SC.camPos.z) * k;
  SC.camLook.x += (lx - SC.camLook.x) * k; SC.camLook.y += (ly - SC.camLook.y) * k; SC.camLook.z += (lz - SC.camLook.z) * k;
  SC.fov += (fov - SC.fov) * k;
  const sway = Math.sin(t * 0.5) * 0.012;
  cam.position.set(SC.camPos.x + sway, SC.camPos.y + Math.sin(t * 0.7) * 0.008, SC.camPos.z);
  cam.lookAt(SC.camLook.x, SC.camLook.y, SC.camLook.z);
  if(Math.abs(cam.fov - SC.fov) > 0.05){ cam.fov = SC.fov; cam.updateProjectionMatrix(); }
}
function updateScene(dt, t){
  if(!SC.built) return;
  SC.active = true;
  // 페이즈별 무드등
  const el = st.screen === 'round' ? roundEl() : 45;
  let colHex = 0xffb36b, inten = 1.5;
  if(st.screen === 'round' && el >= 0 && el < 20){ colHex = 0x9fd8ff; inten = 1.35; }
  else if(st.screen === 'round' && el >= 20 && el < 45){ colHex = 0xffc78a; inten = 1.45; }
  else if(st.screen === 'round' && el >= 45){ colHex = 0xffb45e; inten = 1.85; }
  if(SC.mood){
    SC.mood.color.setHex(colHex); SC.mood.intensity = inten;
    if(st.screen === 'round' && el >= 45 && (t - (SC._warnAt || 0)) > 2.5){ SC._warnAt = t; sfx('warn'); }
  }
  if(SC.moodFlash > 0){ SC.moodFlash -= dt; if(SC.mood) SC.mood.intensity = inten + Math.min(1.4, Math.max(0, SC.moodFlash) * 1.1); }
  animSeat(SC.me, dt, t, true);
  if(SC.opp && SC.opp.root && SC.opp.root.visible) animSeat(SC.opp, dt, t, true);
  if(SC.camPos && st.screen === 'round' && el >= 45 && st.closeCam !== true){ /* fov handled in updateCamera */ }
  // 컵(따뜻한 머그컵 항상 표시 · 리액션 시 살짝 톡 튀는 팝) · 버블 · 하트 수명
  for(const cup of [SC.cupMe, SC.cupOpp]){
    if(cup && cup.userData.t > 0){
      cup.userData.t -= dt;
      const pop = 1 + 0.16 * Math.sin(Math.min(1, (2.6 - cup.userData.t) / 2.6) * Math.PI);
      cup.scale.set(pop, pop, pop);
      if(cup.userData.t <= 0) cup.scale.set(1, 1, 1);
    }
  }
  for(const b of SC.bubbles){
    if(!b) continue;
    if(b.t > 0){ b.t -= dt; b.sprite.material.opacity = clamp(b.t / 0.4, 0, 1); if(b.t <= 0){ b.sprite.visible = false; b.sprite.material.opacity = 0; } }
  }
  for(const h of SC.hearts){
    if(!h.userData.on) continue;
    h.userData.t += dt;
    const p = h.userData.t / h.userData.life;
    h.position.x += h.userData.vx * dt; h.position.y += h.userData.vy * dt; h.position.z += h.userData.vz * dt;
    h.material.opacity = clamp(1 - p, 0, 1);
    if(p >= 1){ h.userData.on = false; h.visible = false; }
  }
  // v31 P2 — 선물 소품(케이크·꽃다발) 팝 애니메이션
  for(const sp of [SC.propCake, SC.propBouquet]){
    if(!sp || sp.userData.t <= 0) continue;
    sp.userData.t -= dt;
    const life = sp.userData.life || 3.2;
    const k = 1 - Math.min(1, Math.max(0, sp.userData.t) / life);
    const base = sp.userData.base || 0.34;
    const pop = 0.6 + 0.4 * Math.min(1, k * 5);
    const sc2 = base * pop * (1 + 0.05 * Math.sin(k * 14));
    sp.scale.set(sc2, sc2, 1);
    sp.position.y = (sp.userData.baseY || 0.82) + 0.07 * k;
    sp.material.opacity = Math.min(1, Math.max(0, sp.userData.t) / 0.35);
    if(sp.userData.t <= 0){ sp.visible = false; sp.material.opacity = 0; }
  }
  updateCamera(dt, t);
}

/* ====================================================================
 *  더보기(···) · 신고/차단/중도 퇴장 · 모달
 * ==================================================================== */
/* v74 — ♿ 소개팅 모달 스택(1회당 최상단 1개 · Esc 닫기 통일)
   · 루트 시트(wallet/gift/extend/pastDel/메뉴 등)는 openModal(html, {key}) 로 스택을 새로 시작
   · 그 위에 뜨는 모달(ad · giftShort · report · 확인 등)은 {key, nested:true} 로 쌓는다
   · dtModalPop(): 최상단 1개 pop → 이전 모달이 있으면 html 스냅샷 복원, 없으면 closeModal */
function dtModalStack(){ if(!Array.isArray(st.modalStack)) st.modalStack = []; return st.modalStack; }
function dtModalStackView(){ return dtModalStack().map(m=>({key:m.key, label:m.label})); }
function dtModalTopKey(){ const s = dtModalStack(); return s.length ? s[s.length - 1].key : null; }
/* v75 — 모달 복원 시 동적 값 최신화: 공용 잔액(SR.gems.get()) · 광고 게이지 · 남은 횟수 표시를 현재 값으로 동기화
   (rebuild 빌더가 있는 모달은 dtModalRender 가 html 자체를 새로 그리므로 이 함수는 안전장치) */
function dtModalSyncDynamic(){
  if(!dtModal || dtModal.classList.contains('hidden')) return false;
  const cur = wBal();
  const setBal = (sel)=>{
    const el = dtModal.querySelector(sel); if(!el) return;
    const lab = el.querySelector('.dt-gem-txt');
    if(lab) lab.textContent = '💎 ' + fmtG(cur);
    else { const fl = el.querySelector('.dt-gem-flash'); el.textContent = '💎 ' + fmtG(cur); if(fl) el.appendChild(fl); }
  };
  setBal('#dtWalletBal'); setBal('#dtGiftBal');
  dtModal.querySelectorAll('[data-dt="walletAd"]').forEach(b=>{
    wAdDayRoll();
    const used = wAdUsed(), left = wAdLeft();
    const g = b.querySelector('.dt-ad-gauge'); if(g) g.outerHTML = adGaugeHtml(used, WD.adMaxPerDay);
    const it = b.querySelector('.dt-ad-row-b > i'); if(it) it.textContent = '오늘 ' + used + '/' + WD.adMaxPerDay + (left <= 0 ? ' · 내일 다시' : ' · 남은 ' + left + '회');
    if(left <= 0) b.setAttribute('disabled', ''); else b.removeAttribute('disabled');
    b.setAttribute('aria-label', '📺 보상형 광고(테스트) 3초 보고 💎 ' + WD.adReward + ' 받기 · 오늘 ' + used + '/' + WD.adMaxPerDay + '회 사용 · ' + (left <= 0 ? '오늘 완료, 내일 다시' : '남은 ' + left + '회'));
  });
  dtModal.querySelectorAll('[data-dt="giftAd"]').forEach(b=>{
    wAdDayRoll();
    const it = b.querySelector('i'); if(it) it.textContent = '오늘 ' + wAdLeft() + '/' + WD.adMaxPerDay + ' 남음';
  });
  return true;
}
function dtModalRender(entry){
  if(!dtModal) return;
  st.adTest = null;
  /* v75 — rebuild 빌더가 있는 모달(지갑·선물·부족·연장)은 열었을 때의 html 스냅샷 대신 현재 잔액·게이지로 새로 그린다 */
  if(typeof entry.rebuild === 'function'){
    try{ const nh = entry.rebuild(); if(typeof nh === 'string' && nh) entry.html = nh; }catch(e){}
  }
  dtModal.innerHTML = '<div class="dt-modal-card">' + entry.html + '</div>';
  dtModal.classList.remove('hidden');
  st.modal = true;
  try{ dtModalSyncDynamic(); }catch(e){}
  try{ dtModal.dataset.stackKey = entry.key; dtModal.dataset.stackDepth = String(dtModalStack().length); }catch(e){}
}
function openModal(html, opts){
  if(!dtModal) return;
  const o = opts || {}, s = dtModalStack();
  const entry = {key:o.key || 'modal', label:o.label || o.key || 'modal', html:html, rebuild: (typeof o.rebuild === 'function') ? o.rebuild : null};
  if(o.nested && s.length) s.push(entry); else { s.length = 0; s.push(entry); }
  dtModalRender(entry);
}
function closeModal(){
  const s = dtModalStack(); s.length = 0;      // 닫기 버튼·확정 액션은 스택 전체 닫기
  if(!dtModal) return;
  st.adTest = null;
  dtModal.classList.add('hidden'); dtModal.innerHTML = ''; st.modal = null;
  try{ delete dtModal.dataset.stackKey; delete dtModal.dataset.stackDepth; }catch(e){}
}
function dtModalPop(){
  const s = dtModalStack();
  if(!s.length){ closeModal(); return null; }
  s.pop();
  if(s.length){ dtModalRender(s[s.length - 1]); return s[s.length - 1].key; }
  closeModal(); return null;
}
function openMoreModal(){
  if(!sess){ return; }
  const inRound = st.screen === 'round' || st.screen === 'memo';
  let h = '<div class="dt-modal-t">··· 메뉴</div>';
  if(inRound){
    h += '<button class="dt-mrow" type="button" data-dt="reportOpen">🚨 이 사람 신고</button>';
    h += '<button class="dt-mrow" type="button" data-dt="block">🚫 이 사람 차단</button>';
    h += '<button class="dt-mrow" type="button" data-dt="leaveOpen">🚪 중도 퇴장</button>';
  } else {
    h += '<button class="dt-mrow" type="button" data-dt="toCity">🌙 그만하기</button>';
  }
  if(isAdminPreview()){
    h += '<button class="dt-mrow" type="button" data-dt="adminSkip">⏭️ 다음 단계로 (미리보기)</button>';
    h += '<button class="dt-mrow" type="button" data-dt="adminResult">💖 매칭 결과 · 애프터 톡 미리보기</button>';
    h += '<button class="dt-mrow" type="button" data-dt="adminExit">🛠️ 미리보기 종료 (로비로)</button>';
  }
  h += '<button class="dt-mrow ghost" type="button" data-dt="closeModal">닫기</button>';
  openModal(h, {key:'more', label:'더보기 메뉴'});
}
function openReportModal(){
  let h = '<div class="dt-modal-t">🚨 신고 사유</div>';
  const why = [['abuse','욕설·괴롭힘'],['sexual','성적 발언'],['ad','광고·연락처 유도'],['scam','사기 의심'],['other','기타']];
  for(const w of why) h += '<button class="dt-mrow" type="button" data-dt="reportWhy" data-why="' + w[0] + '">' + w[1] + '</button>';
  h += '<button class="dt-mrow ghost" type="button" data-dt="more">← 뒤로</button>';
  openModal(h, {key:'report', label:'신고 사유', nested:true});
}
function doReport(why){
  if(!sess || !sess.oppUid) return;
  P.reports[sess.oppUid] = {at: Date.now(), why: why || 'other'};
  const keys = Object.keys(P.reports); if(keys.length > DT.reportMax){ for(const k of keys.slice(0, keys.length - DT.reportMax)) delete P.reports[k]; }
  saveP();
  const nick = oppNick();
  openModal('<div class="dt-modal-t">🚨 신고 접수됨</div><div class="dt-modal-body">' + esc(nick) + '님을 신고 기록했어요. 운영자 확인 후 조치돼요.<br>신고·문의: <a href="mailto:rkdgkrud2@gmail.com">rkdgkrud2@gmail.com</a></div><button class="dt-mrow ghost" type="button" data-dt="closeModal">닫기</button>', {key:'reported', label:'신고 접수'});
  toast('🚨 신고가 접수됐어요', '', 2400);
}
function doBlock(){
  if(!sess || !sess.oppUid) return;
  const uid = sess.oppUid; const nick = oppNick();
  if(!isBlockedUid(uid)){
    P.blocked.push({uid: uid, nick: nick, ts: Date.now()});
    P.blocked = P.blocked.slice(-DT.blockedMax);
  }
  saveP();
  // 글로벌 채팅 차단 목록(닉)과도 일관
  try{
    const C = SR.Chat && SR.Chat.state;
    if(C && Array.isArray(C.blocked) && nick && nick !== DT.copy.blockedUser && C.blocked.indexOf(nick) < 0){
      C.blocked.push(nick); localStorage.setItem('sr3d.chat.blocked', JSON.stringify(C.blocked));
    }
  }catch(e){}
  if(sess.pairTopic){ sock.send(sess.pairTopic, 'bye', {uid: myUid(), reason:'block'}); }
  leavePairTopic();
  sess.chat = []; renderChat();
  const fm = $('dtForm'); if(fm) fm.classList.add('disabled');
  const sub = $('dtRoundSub'); if(sub) sub.textContent = '· ' + DT.copy.blockedUser;
  toast('🚫 차단했어요 — 이 상대와는 다시 매칭되지 않아요', '', 2600);
  closeModal();
  st.closeCam = false;
}
function openLeaveConfirm(){
  openModal('<div class="dt-modal-t">🚪 중도 퇴장</div><div class="dt-modal-body">지금 나가면 남은 라운드가 <b>빈 의자</b>가 돼요. 정말 나갈까요?</div>' +
    '<div class="dt-modal-row"><button class="dt-btn ghost" type="button" data-dt="closeModal">계속하기</button><button class="dt-btn pink" type="button" data-dt="leaveNow">나가기</button></div>', {key:'leaveConfirm', label:'중도 퇴장 확인', nested:true});
}
function doLeaveRound(){
  if(!sess) return;
  if(sess.pairTopic) sock.send(sess.pairTopic, 'bye', {uid: myUid(), reason:'leave'});
  if(sess.oppTopicUnused){}
  cleanupRoom();
  closeModal();
  addEnergy(DT.reward.leaveEnergy);
  toast('🛵 수고했어요, 오늘은 여기까지 — ⚡ 기력 +' + DT.reward.leaveEnergy, '', 2400);
  if(st.open) enterLobby();
}

/* ====================================================================
 *  v31 P4 — 👗 꾸미기 / 옷장 (회장님 레퍼런스 레이아웃 · 44px 엄지 친화)
 *  · 상단 큰 실시간 미리보기(따뜻한 와인바 무대) + [전체 | 헤어 | 코디 | 옷장] + 💎 N
 *  · 카드: 투명 WebP 썸네일 + 이름 + 무료/보유 중/착용 중/💎 N
 *  · 하단 고정(≥52px): ✓ 착용하기 / 💎 N 구매하기(확인 → 즉시 구매·착용 + 토스트)
 * ==================================================================== */
const WDTABS = [['all','전체'], ['hair','헤어'], ['outfit','코디'], ['owned','옷장']];
function wdState(){
  if(!st.wd) st.wd = { gender:'', tab:'all', sel:'', from:'' };
  if(st.wd.gender !== 'f' && st.wd.gender !== 'm') st.wd.gender = myGender();
  if(!st.wd.tab) st.wd.tab = 'all';
  return st.wd;
}
function wdGender(){ const w = wdState(); return w.gender === 'f' ? 'f' : 'm'; }
function wdCatLabel(it){ return it.category === 'hair' ? '헤어' : it.category === 'base' ? '기본' : '코디'; }
function wdItemsFor(g, tab){
  g = g === 'f' ? 'f' : 'm'; tab = tab || 'all';
  return avShopItems().filter(it => it.g === g).filter(it => {
    if(tab === 'hair') return it.category === 'hair';
    if(tab === 'outfit') return it.category === 'outfit';
    if(tab === 'owned') return avOwned(it.id);
    return true;
  });
}
function wdBadge(it){
  if(avEquippedId(it.g === 'f' ? 'f' : 'm') === it.id) return { cls:'equip', txt:'착용 중' };
  if(avOwned(it.id)) return { cls:'own', txt:'보유 중' };
  if(!it.price) return { cls:'free', txt:'무료' };
  return { cls:'gem', txt:'💎 ' + it.price };
}
function wdActionInfo(it){
  if(!it) return { txt:'아이템을 골라 주세요', cls:'', dis:true };
  if(avEquippedId(it.g) === it.id) return { txt:'✓ 착용 중', cls:'mint', dis:false };
  if(avOwned(it.id)) return { txt:'✓ 착용하기', cls:'pink', dis:false };
  return { txt:'💎 ' + it.price + ' 구매하기', cls:'gold', dis:false };
}
function renderWardrobe(){
  if(st.screen !== 'wardrobe') return;
  const w = wdState(), g = wdGender();
  const tab = w.tab, list = wdItemsFor(g, tab);
  if(!w.sel || !avShopItem(w.sel) || avShopItem(w.sel).g !== g) w.sel = avEquippedId(g);
  if(list.length && !list.some(x=>x.id === w.sel)) w.sel = list[0].id;
  const sel = avShopItem(w.sel) || avShopItem(avEquippedId(g));
  const ai = wdActionInfo(sel);
  let h = '<div class="dt-screen dt-wd" id="dtWardrobe">';
  h += '<header class="dt-lobby-head dt-wd-head"><div class="dt-lobby-title dt-wd-title">👗 꾸미기 · 옷장</div>' +
       '<div class="dt-lobby-hbtns"><button class="dt-x dt-wd-back" type="button" data-dt="wardrobeClose" id="dtWdBack" aria-label="옷장 닫기">← 돌아가기</button></div></header>';
  h += '<div class="dt-wd-stage" id="dtWdStage">' +
       '<div class="dt-wd-spot" aria-hidden="true"></div>' +
       '<div class="dt-wd-stage-ctl">' +
         '<button class="dt-wd-gbtn f' + (g === 'f' ? ' on' : '') + '" type="button" data-dt="wdGender" data-g="f" aria-pressed="' + (g === 'f') + '">👩 여자</button>' +
         '<button class="dt-wd-gbtn m' + (g === 'm' ? ' on' : '') + '" type="button" data-dt="wdGender" data-g="m" aria-pressed="' + (g === 'm') + '">👨 남자</button>' +
       '</div>' +
       '<div class="dt-wd-figwrap"><img id="dtWdImg" class="dt-wd-fig ' + g + '" src="' + esc(avFileUrl(sel.id)) + '" alt="' + esc(sel.name) + '" draggable="false"></div>' +
       '<div class="dt-wd-floor" aria-hidden="true"></div>' +
       '<div class="dt-wd-cap"><b id="dtWdName">' + esc(sel.name) + '</b><span id="dtWdDesc">' + esc(sel.desc || '') + '</span></div>' +
       '</div>';
  h += '<div class="dt-wd-tabsrow"><div class="dt-wd-tabs" id="dtWdTabs" role="tablist">';
  for(const t of WDTABS) h += '<button class="dt-wd-tab' + (tab === t[0] ? ' on' : '') + '" type="button" role="tab" data-dt="wdTab" data-tab="' + t[0] + '" aria-selected="' + (tab === t[0]) + '">' + t[1] + '</button>';
  h += '</div>' + walletBadgeHtml() + '</div>';
  h += '<div class="dt-wd-grid" id="dtWdGrid">';
  if(!list.length) h += '<div class="dt-wd-empty">아직 보유 아이템이 없어요 — 💎로 멋진 코디를 구매해 보세요!</div>';
  for(const it of list){
    const b = wdBadge(it);
    h += '<button class="dt-wd-card' + (it.id === sel.id ? ' on' : '') + (avOwned(it.id) ? ' own' : '') + (b.cls === 'equip' ? ' eq' : '') + '" type="button" data-dt="wdPick" data-id="' + esc(it.id) + '" aria-label="' + esc(it.name + ' · ' + b.txt) + '" aria-pressed="' + (it.id === sel.id ? 'true' : 'false') + '">' +
         '<span class="dt-wd-thumb"><img src="' + esc(avFileUrl(it.id)) + '" alt="" draggable="false"></span>' +
         '<span class="dt-wd-itnm">' + esc(it.name) + '</span>' +
         '<span class="dt-wd-bdg ' + b.cls + '">' + esc(b.txt) + '</span>' +
         '</button>';
  }
  h += '</div>';
  h += '<div class="dt-wd-foot"><div class="dt-wd-sel"><b id="dtWdSelNm">' + esc(sel.name) + '</b><span id="dtWdSelCat">' + wdCatLabel(sel) + ' · ' + (g === 'f' ? '👩 여자' : '👨 남자') + '</span></div>' +
       '<button class="dt-btn ' + ai.cls + ' big dt-wd-act" type="button" data-dt="wdAction" id="dtWdAction"' + (ai.dis ? ' disabled' : '') + '>' + esc(ai.txt) + '</button></div>';
  h += '</div>';
  dtBody.innerHTML = h;
}
function updateWardrobeDom(){
  const box = $('dtWardrobe'); if(!box) return;
  const w = wdState(), g = wdGender();
  const sel = avShopItem(w.sel) || avShopItem(avEquippedId(g)); if(!sel) return;
  const img = $('dtWdImg'); if(img){ img.src = avFileUrl(sel.id); img.alt = sel.name; img.className = 'dt-wd-fig ' + (sel.g === 'f' ? 'f' : 'm'); }
  const nm = $('dtWdName'); if(nm) nm.textContent = sel.name;
  const ds = $('dtWdDesc'); if(ds) ds.textContent = sel.desc || '';
  const sn = $('dtWdSelNm'); if(sn) sn.textContent = sel.name;
  const sc = $('dtWdSelCat'); if(sc) sc.textContent = wdCatLabel(sel) + ' · ' + (sel.g === 'f' ? '👩 여자' : '👨 남자');
  const ai = wdActionInfo(sel);
  const act = $('dtWdAction');
  if(act){ act.textContent = ai.txt; act.className = 'dt-btn ' + ai.cls + ' big dt-wd-act'; act.disabled = !!ai.dis; }
  box.querySelectorAll('.dt-wd-card').forEach(c=>{
    const it = avShopItem(c.dataset.id); if(!it) return;
    const bd = wdBadge(it);
    c.classList.toggle('on', it.id === sel.id);
    c.classList.toggle('own', avOwned(it.id));
    c.classList.toggle('eq', bd.cls === 'equip');
    c.setAttribute('aria-pressed', it.id === sel.id ? 'true' : 'false');
    const be = c.querySelector('.dt-wd-bdg'); if(be){ be.className = 'dt-wd-bdg ' + bd.cls; be.textContent = bd.txt; }
  });
  const wb = box.querySelector('[data-dt=walletOpen]'); if(wb) setGemText(wb, '💎 ' + fmtG(wBal()));
}
function showWardrobe(from){
  ensureDom();
  /* v42 — 옷장·백화점 모두 실시간 3D 라이브 피팅룸으로 전면 개편 (게임 메뉴 · 백화점 매대 · 소개팅 로비/대기실 공통) */
  if(from === 'game'){ fitOpen('game'); return; }
  if(from === 'lobby' || from === 'waitroom'){ fitOpen('dating', from); return; }
  fitOpen('game');
}
function closeWardrobeLegacy(){
  const w = wdState();
  closeModal();
  lbStopInput();
  if(w.from === 'game'){
    w.from = '';
    closeDating();
    return;
  }
  if(w.from === 'waitroom' && (isAdminPreview() || st.inLobby)){
    st.screen = 'waitroom'; setWrapMode('dt-scene dt-lbwrap');
    renderWaitroom(); updateWaitroomDom(); LB.forceSend = true;
    if(st.inLobby && !isAdminPreview()) lobbyTrack();
  } else {
    st.screen = 'lobby'; showLobby();
  }
}
function wdPick(id){
  const it = avShopItem(id); if(!it) return;
  const w = wdState(); if(it.g !== wdGender()) return;
  w.sel = id; updateWardrobeDom();
}
function wdSetTab(tab){
  if(!WDTABS.some(x=>x[0] === tab)) return;
  const w = wdState(); w.tab = tab;
  const list = wdItemsFor(wdGender(), tab);
  if(list.length && !list.some(x=>x.id === w.sel)) w.sel = list[0].id;
  renderWardrobe();
}
function wdSetGender(g){
  g = g === 'f' ? 'f' : 'm';
  const w = wdState(); if(w.gender === g) return;
  w.gender = g; w.sel = avEquippedId(g);
  if(w.from === 'game' && window.SR && SR.Avatar && SR.Avatar.setHostGender) SR.Avatar.setHostGender(g);   // v38 — 게임 속 성별까지 즉시 전환
  renderWardrobe();
}
/* 착용 변경을 라운지 빌보드 · 1:1 테이블 · presence/lounge_pos 브로드캐스트에 즉시 반영 */
function applyMyAvatar(){
  try{
    const id = myAvatarId(), url = avFileUrl(id);
    if(url) setAvatarImage(myUid(), url);
    if(typeof SC !== 'undefined' && SC.built && SC.me){ SC.me.avId = id; scApplyAvatar(SC.me, id); }
    if(window.SR && SR.Avatar && SR.Avatar.notify) SR.Avatar.notify();   // v38 — 거리 라이더·실내 도보 스프라이트 즉시 갱신
    LB.forceSend = true;
    if(st.inLobby && !isAdminPreview() && sock.topics[LOBBY] && sock.topics[LOBBY].state === 'joined') lobbyTrack();
  }catch(e){}
}
function wdEquip(id, announce){
  const it = avShopItem(id); if(!it || !avOwned(id)) return false;
  const g = it.g === 'f' ? 'f' : 'm';
  const changed = avEquippedId(g) !== id;
  if(changed){
    AV.equipped[g] = id; saveAV();
    if(st.wd && st.wd.from === 'game' && window.SR && SR.Avatar && SR.Avatar.setHostGender) SR.Avatar.setHostGender(g);
    applyMyAvatar();
  }
  updateWardrobeDom(); updateWalletBadges();
  if(announce && changed){ sfx('ok'); haptic(10); toast((g === 'f' ? '👩 ' : '👨 ') + '👗 ' + it.name + ' 착용 완료!', 'gold', 2200); }
  return true;
}
function wdAction(){
  const w = wdState();
  const it = avShopItem(w.sel) || avShopItem(avEquippedId(wdGender()));
  if(!it) return;
  if(avEquippedId(it.g) === it.id){ toast('이미 착용 중이에요 — 다른 아이템을 골라 보세요 👗', '', 1800); return; }
  if(avOwned(it.id)){ wdEquip(it.id, true); return; }
  if(wBal() < it.price){ openWdBroke(it); return; }
  openWdBuyConfirm(it);
}
function openWdBuyConfirm(it){
  const g = it.g === 'f' ? 'f' : 'm';
  const cur = wBal();
  let h = '<div class="dt-modal-t">🛍️ 아바타 구매</div>';
  h += '<div class="dt-wd-buy"><span class="dt-wd-buyimg"><img src="' + esc(avFileUrl(it.id)) + '" alt=""></span><div><b>' + esc(it.name) + '</b><i>' + esc(it.desc || '') + '</i></div></div>';
  h += '<div class="dt-modal-body">' + (g === 'f' ? '👩 여자' : '👨 남자') + ' · ' + wdCatLabel(it) + '<br>보유 <b>💎 ' + fmtG(cur) + '</b> → 구매 후 <b>💎 ' + fmtG(Math.max(0, cur - it.price)) + '</b></div>';
  h += '<div class="dt-testbadge">' + esc(DT.copy.walletBadge) + '</div>';
  h += '<div class="dt-modal-row"><button class="dt-btn ghost" type="button" data-dt="closeModal">취소</button><button class="dt-btn pink" type="button" data-dt="wdBuyYes" data-id="' + esc(it.id) + '">💎 ' + it.price + ' 구매하기</button></div>';
  openModal(h, {key:'wdBuy', label:'아바타 구매 확인'});
}
function openWdBroke(it){
  const cur = wBal();
  let h = '<div class="dt-modal-t">💎 다이아가 부족해요</div>';
  h += '<div class="dt-modal-body">👗 ' + esc(it.name) + ' — 💎 ' + it.price + ' 필요<br>내 다이아(공용) <b>💎 ' + fmtG(cur) + '</b> · <b>💎 ' + Math.max(0, it.price - cur) + '</b> 모자라요</div>';
  h += '<div class="dt-testbadge">' + esc(DT.copy.walletBadge) + '</div>';
  h += '<button class="dt-mrow" type="button" data-dt="wdAd">📺 테스트 광고로 💎 ' + WD.adReward + ' 받기 <i>오늘 ' + wAdLeft() + '/' + WD.adMaxPerDay + ' 남음</i></button>';
  h += '<button class="dt-mrow" type="button" data-dt="openGemShop">💎 다이아 상점 열기 <i>메인 공용 지갑 · 테스트 결제 없음</i></button>';
  h += '<div class="dt-modal-row"><button class="dt-btn ghost" type="button" data-dt="wdBrokeBack">← 옷장으로</button><button class="dt-btn ghost" type="button" data-dt="closeModal">닫기</button></div>';
  openModal(h, {key:'wdBroke', label:'다이아 부족'});
  toast('💎 다이아가 부족해요 — 📺 테스트 광고 또는 💎 다이아 상점에서 채우세요', 'warn', 2400);
}
function doWdBuy(id){
  const now = Date.now();
  if(now < (st.wdLockUntil || 0)) return false;
  const it = avShopItem(id); if(!it) return false;
  if(avOwned(it.id)){
    closeModal(); wdEquip(it.id, false);
    toast('이미 보유 중인 아이템이에요 — 바로 착용했어요', '', 2000);
    return false;
  }
  if(wBal() < it.price){ closeModal(); openWdBroke(it); return false; }
  st.wdLockUntil = now + 500;
  if(!wSpend(it.price, 'avatar_buy')){ closeModal(); openWdBroke(it); return false; }
  W.events.avatar_buy = (W.events.avatar_buy || 0) + 1;
  wPushLog('avatar_buy', -it.price, it.id); saveW();
  AV.owned.push(it.id);
  AV.equipped[it.g === 'f' ? 'f' : 'm'] = it.id; saveAV();
  if(st.wd && st.wd.from === 'game' && window.SR && SR.Avatar && SR.Avatar.setHostGender) SR.Avatar.setHostGender(it.g === 'f' ? 'f' : 'm');
  closeModal();
  applyMyAvatar(); updateWalletBadges();
  if(st.screen === 'wardrobe') updateWardrobeDom();
  sfx('coin'); haptic(12);
  toast('🛍️ ' + it.name + ' 구매 & 착용 완료! (-💎 ' + it.price + ' · 보유 💎 ' + fmtG(wBal()) + ')', 'gold', 2600);
  return true;
}

/* ====================================================================
 *  v42 — 👗 실시간 3D 라이브 피팅룸 (옷장 + 신명백화점 공통 · 회장님 레퍼런스 #19227)
 *  · 왼쪽 44% = 실제 3D 배경(서울 거리 · 신명백화점 · 와인바) 위 실시간 3D GLB 아바타 (드래그 360°)
 *  · 오른쪽 54.5% 반투명 다크 유리 패널: 꾸미기 | 성형 | 옷장 탭 · 카테고리 가로 스크롤 행 · ✓ 적용하기
 *  · 하단 전신 코디 퀵바: 탭 즉시 왼쪽 무대에 실시간 미리보기
 *  · 2.5D 고퀄 코디·헤어 항목은 실시간 2.5D 아바타 레이어로 매끄럽게 전환(3D 배경 유지)
 *  · 적용하기 전엔 저장값·다이아 잔액 불변 · ✕ 닫기 시 원상 복구
 * ==================================================================== */
/* v63 — 성형 얼굴 초상화 6종(여 4 · 남 2, 540×720 WEBP · assets/avatars/face_*.webp)
   v42의 CSS filter 꼼수(peach/rose/cool) 폐지 → 성별별 진짜 초상화(natural 기본 + 여 f1~f4 / 남 m1~m2)
   · 기존 저장값(peach/rose/cool 등)은 그대로 natural 로 안전 폴백(오류 0) */
const FIT_FACES = [
  { id:'natural', g:'', name:'내추럴', note:'기본 얼굴 · 무보정', file:'', patch:'', lips:'' },
  { id:'f1_cat_chic', g:'f', name:'고양이 시크', note:'올라간 고양이 눈매 · 레드립 · 흑발', file:'face_f1_cat_chic.webp', patch:'face_patch_f1_cat_chic.webp', lips:'face_lips_f1_cat_chic.webp', pos:'50% 18%' },
  { id:'f2_puppy_pure', g:'f', name:'강아지 청순', note:'크고 둥근 눈 · 코랄립 · 밀크브라운', file:'face_f2_puppy_pure.webp', patch:'face_patch_f2_puppy_pure.webp', lips:'face_lips_f2_puppy_pure.webp', pos:'50% 18%' },
  { id:'f3_juicy_doll', g:'f', name:'과즙 인형', note:'애교살 · 핑크 글로스 립 · 볼 홍조', file:'face_f3_juicy_doll.webp', patch:'face_patch_f3_juicy_doll.webp', lips:'face_lips_f3_juicy_doll.webp', pos:'50% 18%' },
  { id:'f4_girlcrush_smoky', g:'f', name:'걸크러시 스모키', note:'스모키 · 두꺼운 아이라인 · 누드립 · 은발', file:'face_f4_girlcrush_smoky.webp', patch:'face_patch_f4_girlcrush_smoky.webp', lips:'face_lips_f4_girlcrush_smoky.webp', pos:'50% 18%' },
  { id:'m1_sharp_cold', g:'m', name:'날카로운 차도남', note:'올라간 차가운 눈 · 짙은 눈썹 · 흑발', file:'face_m1_sharp_cold.webp', patch:'face_patch_m1_sharp_cold.webp', lips:'face_lips_m1_sharp_cold.webp', pos:'50% 18%' },
  { id:'m2_soft_puppy', g:'m', name:'부드러운 멍뭉미', note:'둥근 눈 · 밝은 브라운 헤어 · 미소', file:'face_m2_soft_puppy.webp', patch:'face_patch_m2_soft_puppy.webp', lips:'face_lips_m2_soft_puppy.webp', pos:'50% 18%' }
];
/* v66 — 성형 얼굴은 '이목구비 미니 스탬프 2레이어' 로 재제작(얼굴 통짜 패치 폐지):
   · face_patch_<id>.webp = 눈(아이라인·속눈썹·눈동자)  → 눈동자 중점(cx,ey) · 눈동자 간격(ed) 에 앵커
   · face_lips_<id>.webp  = 입술                     → 입 중심(mx,my) · 입 폭(mw) 에 앵커
   아래 BASE 는 female_base / male_base 실측값, FIT_FACE_CAL 은 얼굴이 다른 신규 코디 7종의 실측 보정값 */
/* v67 — 입술 앵커(mx,my) = female_base / male_base 실측 입술 무게중심(f 270.35/166.15 · m 121.8/104.0)
   → 눈동자 중점(cx 270.5 / 121.75)과 0.15px · 0.05px 정합(이전 v66 은 274.5/124 로 +4px·+2.25px 오른쪽으로 치우쳐 '입술 삐뚤어짐' 원인) */
const FIT_PATCH_BASE = {
  f: { w:540, h:720, cx:270.5, ey:143.65, ed:35.8, mx:270.35, my:166.15, mw:25.0 },
  m: { w:276, h:720, cx:121.75, ey:80.5, ed:35.5, mx:121.8, my:104.0, mw:18.0 }
};
/* v67 — 입술 스케일·중앙 정합 보정 (과장된 오리입 + 삐뚤어짐 제거):
   · mw(ts = mw/base.mw): v66 은 red_dress 41(ts 1.64)·rider 30·denim 36·emerald 31·varsity/beige 28 로 입술 실폭보다 1.3~1.6배 컸다
     → 얼굴 비례 실측으로 재보정 (여 red/rider/denim 26.0 → ts 1.04 · emerald 24.0 → 0.96 · 남 navy 18.0 → 1.0 · varsity/beige 22.5 → 1.25)
   · mx/my = 각 코디 초상화의 실제 입술 무게중심(붉은기 가중 centroid) 실측값 → 입술 스탬프(중심=앵커로 재빌드)가 원래 입술 위에 1:1 정합 */
const FIT_FACE_CAL = {
  female_outfit_red_dress:    { cx:271.25, ey:138.75, ed:37.5, mx:270.1, my:164.2, mw:26.0 },
  /* v69 — 여성 신규 3종 눈·입술 정밀 실측(540×720 초상화 아이리스 중심 교차선 T=120 서브픽셀 실측 · v66 은 눈 간격 3.8~7.3px 과대)
     rider  L(254.61,142.12) R(285.84,142.14) → cx 270.22 ey 142.13 ed 31.23 (v66 38.5) · 입술 붉은기 무게중심(3창 평균 + female_base 앵커 보정) 270.85,164.54
     denim  L(254.60,149.12) R(285.77,149.12) → cx 270.19 ey 149.12 ed 31.17 (v66 37.8) · 입술 269.20,170.98
     emerald L(254.65,141.57) R(285.83,141.56) → cx 270.24 ey 141.56 ed 31.19 (v66 34.8) · 입술 269.58,164.19
     · 세 코디 모두 눈선 기울기 rot 0 (수평) · mw 는 v67 튜닝값(오리입 제거) 유지 */
  female_outfit_rider_jacket: { cx:270.22, ey:142.13, ed:31.23, mx:270.85, my:164.54, mw:26.0 },
  female_outfit_denim_y2k:    { cx:270.19, ey:149.12, ed:31.17, mx:269.2,  my:170.98, mw:26.0 },
  female_outfit_suit_emerald: { cx:270.24, ey:141.56, ed:31.19, mx:269.58, my:164.19, mw:24.0 },
  /* v68 — 남성 신규 3종 눈 캘리브레이션 정밀 실측(276×720 초상화 아이리스 중심 교차선 실측 + 6~10° 눈선 기울기 rot)
     navy   L(106.4,71.9) R(137.6,68.8) → cx 122.0 ey 70.35 ed 31.35 rot −5.67°   (v67 121.25/67.85/32.5 → 눈보다 2.5px 위·기울기 무시)
     varsity L(109.2,82.3) R(140.3,79.0) → cx 124.75 ey 80.65 ed 31.27 rot −6.06°  (v67 124.25/79.65/34.5 → 간격 10% 과대)
     beige  L(115.0,82.0) R(143.0,77.1) → cx 129.0 ey 79.55 ed 28.43 rot −9.93°   (v67 125.0/78.65/36.0 → 중심 −4px·간격 27% 과대)
     · rot = 눈선 기울기(deg, CSS 회전·음수=오른쪽 눈이 위) → 눈 레이어를 앵커(cx,ey) 축으로 회전해 좌·우 눈동자 1:1 정합
     · 머리 기울기가 큰 코디의 좌우 2.5px 위·아래 어긋남(지우침) 제거 */
  /* v69 — navy 입술 앵커 my 99.0 → 98.26 (실측 붉은기 무게중심 97.75 + male_base 캘리브레이션 오프셋 0.51 = 98.26 · 0.74px 미세 보정) */
  male_outfit_navy_suit:      { cx:122.0,  ey:70.35, ed:31.35, rot:-5.67, mx:123.2, my:98.26, mw:18.0, tint:'fitTintWarm' },
  male_outfit_varsity:        { cx:124.75, ey:80.65, ed:31.27, rot:-6.06, mx:125.8, my:104.1, mw:22.5, tint:'fitTintWarm' },
  male_outfit_beige_coat:     { cx:129.0,  ey:79.55, ed:28.43, rot:-9.93, mx:129.5, my:103.4, mw:22.5, tint:'fitTintWarm' }
};
function fitFaceCal(id, g){
  g = g === 'm' ? 'm' : 'f';
  const c = FIT_FACE_CAL[id];
  return c ? c : FIT_PATCH_BASE[g];
}
function facePatchUrl(f){ return (f && f.patch) ? ('assets/avatars/' + f.patch) : ''; }
function faceLipsUrl(f){ return (f && f.lips) ? ('assets/avatars/' + f.lips) : ''; }
/* 따뜻한 피부톤 코디(남성 신규 3종)용 패치 색 보정 — index.html 의 SVG feColorMatrix 필터 */
function fitTintCss(cal){ return (cal && cal.tint) ? ('url(#' + cal.tint + ')') : ''; }
/* 전체 캔버스 대비 레이어의 % 좌표(썸네일 · 스테이지 공용) — 눈 레이어(좌/상/폭/높) + 입술 레이어(l*). 옷·헤어는 1도 가리지 않는다 */
function facePatchVals(itemId, g, f){
  g = g === 'm' ? 'm' : 'f';
  const base = FIT_PATCH_BASE[g], cal = fitFaceCal(itemId, g);
  const tx = cal.ed / base.ed, ts = cal.mw / base.mw;
  /* v68 — rot: 눈 레이어를 앵커(눈동자 중점) 축으로 회전(deg) · ox/oy: 앵커의 레이어 내부 상대 위치(%) — 앵커가 항상 base(cx,ey)이므로 상수 */
  return { g, base, cal, tx:+tx.toFixed(4), ty:+tx.toFixed(4), ts:+ts.toFixed(4), rot:+(cal.rot || 0).toFixed(2),
    ox:+((base.cx / base.w) * 100).toFixed(3), oy:+((base.ey / base.h) * 100).toFixed(3),
    left:+((cal.cx - base.cx * tx) / base.w * 100).toFixed(3),
    top:+((cal.ey - base.ey * tx) / base.h * 100).toFixed(3),
    width:+(tx * 100).toFixed(3),
    height:+(tx * 100).toFixed(3),
    lleft:+((cal.mx - base.mx * ts) / base.w * 100).toFixed(3),
    ltop:+((cal.my - base.my * ts) / base.h * 100).toFixed(3),
    lwidth:+(ts * 100).toFixed(3),
    lheight:+(ts * 100).toFixed(3),
    tint: cal.tint || '' };
}
function fitFacesFor(g){ g = g === 'm' ? 'm' : 'f'; return FIT_FACES.filter(f => f.id === 'natural' || f.g === g); }
function faceById(id, g){ const list = g ? fitFacesFor(g) : FIT_FACES; for(const x of list){ if(x.id === id) return x; } return FIT_FACES[0]; }
function faceFor(g){ g = g === 'm' ? 'm' : 'f'; return faceById(FACE[g], g); }
function faceUrl(f){ return (f && f.file) ? ('assets/avatars/' + f.file) : ''; }
const FACE = { v:2, f:'natural', m:'natural' };
(function loadFace(){ try{ const raw = SR.store.get('avatarFace', null); if(raw && typeof raw === 'object'){
  for(const g of ['f', 'm']){ const id = raw[g]; if(fitFacesFor(g).some(x => x.id === id)) FACE[g] = id; }   // 구 저장값(peach/rose/cool)은 natural 유지 = 폴백
} }catch(e){} })();
function saveFace(){ try{ SR.store.set('avatarFace', FACE); }catch(e){} }
const FIT = { open:false, from:'', gender:'f', tab:'dress', selType:'item', previewId:'', faceId:'natural', rotY:0, modal:false, buyLock:0, savedWine:null };
const WFIT = { active:false, gender:'f', show3d:true, rot:0 };
let fitWrap = null, fitScroll = null, fitQuick = null, fitImg = null, fitFacImg = null, fitLipImg = null, fitImgWrap = null, fitCtx = null, fitModal = null;
const fitDrag = { id:null, x:0, rot:0 };

function ensureFitDom(){
  if(fitWrap) return;
  fitWrap = document.createElement('div');
  fitWrap.id = 'fitWrap';
  fitWrap.className = 'fit-wrap hidden';
  fitWrap.setAttribute('aria-hidden', 'true');
  fitWrap.innerHTML =
    '<div id="fitDrag" class="fit-drag" aria-label="아바타를 좌우로 드래그해서 360도 돌려 보세요"><span class="fit-drag-hint">↔ 드래그로 360° 돌려 보기</span></div>' +
    '<div id="fitImgWrap" class="fit-imgwrap hidden"><img id="fitImg" class="fit-img" alt="실시간 아바타 미리보기" draggable="false"><img id="fitFacImg" class="fit-facepatch" alt="성형 얼굴 레이어" draggable="false"><img id="fitLipImg" class="fit-lippatch" alt="성형 입술 레이어" draggable="false"></div>' +
    '<div class="fit-top">' +
      '<div class="fit-seg" role="group" aria-label="성별 전환 미리보기">' +
        '<button class="fit-gbtn f" type="button" data-fit="gender" data-g="f" aria-pressed="false">👩 여자</button>' +
        '<button class="fit-gbtn m" type="button" data-fit="gender" data-g="m" aria-pressed="false">👨 남자</button>' +
      '</div>' +
      '<div class="fit-bal dt-gem-badge" id="fitBal" aria-label="보유 다이아">💎 <b>0</b></div>' +
    '</div>' +
    '<div class="fit-ctx" id="fitCtx">🌃 서울 거리</div>' +
    '<button class="fit-close" id="fitClose" type="button" data-fit="close" aria-label="피팅룸 닫기 · 저장하지 않고 나가기">✕</button>' +
    '<aside class="fit-panel" id="fitPanel" role="dialog" aria-modal="true" aria-label="실시간 3D 라이브 피팅룸">' +
      '<div class="fit-tabs" role="tablist">' +
        '<button class="fit-tab" type="button" role="tab" data-fit="tab" data-tab="dress">👗 꾸미기</button>' +
        '<button class="fit-tab" type="button" role="tab" data-fit="tab" data-tab="face">🙂 성형</button>' +
        '<button class="fit-tab" type="button" role="tab" data-fit="tab" data-tab="closet">👕 옷장</button>' +
      '</div>' +
      '<div class="fit-scroll" id="fitScroll"></div>' +
      '<div class="fit-selbar"><b id="fitSelNm"></b><i id="fitSelSub"></i></div>' +
      '<button class="fit-apply" id="fitApply" type="button" data-fit="apply"><span>✓</span> 적용하기</button>' +
    '</aside>' +
    '<div class="fit-quick" id="fitQuick" aria-label="전신 코디 퀵바"></div>' +
    '<div class="fit-modal hidden" id="fitModal" role="dialog" aria-modal="true"></div>';
  document.body.appendChild(fitWrap);
  fitScroll = $('fitScroll'); fitQuick = $('fitQuick'); fitImg = $('fitImg'); fitFacImg = $('fitFacImg'); fitLipImg = $('fitLipImg'); fitImgWrap = $('fitImgWrap'); fitCtx = $('fitCtx'); fitModal = $('fitModal');
  fitWrap.addEventListener('click', onFitClick);
  fitWrap.addEventListener('pointerdown', onFitDown, {passive:false});
  fitWrap.addEventListener('pointermove', onFitMove, {passive:false});
  fitWrap.addEventListener('pointerup', onFitUp);
  fitWrap.addEventListener('pointercancel', onFitUp);
  window.addEventListener('resize', ()=>{ if(FIT.open){ const it = avShopItem(FIT.previewId); if(fitImgWrap && !fitImgWrap.classList.contains('hidden') && it){ applyFitImgPos(it); if(fitImgWrap.classList.contains('facepatch')) applyFitPatchPos(it, faceById(FIT.faceId, FIT.gender)); } } });
}
function onFitDown(e){
  if(!e.target || e.target.id !== 'fitDrag') return;
  if(e.pointerType === 'mouse' && e.button !== 0) return;
  fitDrag.id = e.pointerId; fitDrag.x = e.clientX; fitDrag.rot = FIT.rotY;
  try{ fitWrap.setPointerCapture(e.pointerId); }catch(err){}
  try{ e.preventDefault(); }catch(err){}
}
function onFitMove(e){
  if(fitDrag.id !== e.pointerId) return;
  FIT.rotY = fitDrag.rot + (e.clientX - fitDrag.x) * 0.012;
  if(FIT.from === 'dating'){ WFIT.rot = FIT.rotY; }
  else if(window.SR && SR.FitStage){ SR.FitStage.setRot(FIT.rotY); }
}
function onFitUp(e){ if(fitDrag.id === e.pointerId){ fitDrag.id = null; try{ fitWrap.releasePointerCapture(e.pointerId); }catch(err){} } }

function fitItemList(g, cat, ownedOnly){
  g = g === 'f' ? 'f' : 'm';
  let list = avShopItems().filter(it => it.g === g && (cat === 'hair' ? it.category === 'hair' : (it.category === 'outfit' || it.category === 'base')));
  if(ownedOnly) list = list.filter(it => avOwned(it.id));
  return list;
}
function fitItemCardsHtml(list, g){
  let h = '';
  for(const it of list){
    const sel = (FIT.selType === 'item' && FIT.previewId === it.id);
    const eq = avEquippedId(g) === it.id, own = avOwned(it.id);
    const b = eq ? { c:'equip', t:'착용 중' } : own ? { c:'own', t:'보유' } : (!it.price ? { c:'free', t:'무료' } : { c:'gem', t:'💎 ' + it.price });
    const is3d = fitHas3D(it);
    h += '<button class="fit-card' + (sel ? ' on' : '') + (own ? ' own' : '') + (eq ? ' eq' : '') + '" type="button" data-fit="pick" data-id="' + esc(it.id) + '" aria-label="' + esc(it.name + ' · ' + b.t + (is3d ? ' · 3D 모델' : '')) + '" aria-pressed="' + (sel ? 'true' : 'false') + '">' +
         '<span class="fit-thumb"><img src="' + esc(avFileUrl(it.id)) + '" alt="" draggable="false"></span>' +
         (is3d ? '<span class="fit-3d" aria-label="게임 속 3D 모델 적용">3D</span>' : '') +   // v64 — 어느 코디가 진짜 3D 캐릭터까지 적용되는지 한눈에 안내
         '<span class="fit-bdg ' + b.c + '">' + esc(b.t) + '</span>' +
         '<span class="fit-ck">✓</span>' +
         '</button>';
  }
  return h;
}
function fitFaceCardsHtml(g, big){
  let h = '';
  for(const f of fitFacesFor(g)){
    const sel = (FIT.selType === 'face' && FIT.faceId === f.id);
    const saved = (faceFor(g).id === f.id);
    /* v63 — 초상화 카드는 object-fit:cover + object-position(상단 18%) 크롭으로 얼굴이 큼직하게 · natural 은 기존 기본 아바타 배경 크롭 */
    const thumb = f.file
      ? '<span class="fit-thumb fit-faceth fit-faceimgw"><img class="fit-faceimg" src="' + esc(faceUrl(f)) + '" alt="" draggable="false" data-face="' + esc(f.id) + '" data-patch="' + esc(facePatchUrl(f)) + '" style="object-position:' + esc(f.pos || '50% 18%') + '"></span>'
      : '<span class="fit-thumb fit-faceth" style="background-image:url(\'' + esc(avFileUrl(avDefaultId(g))) + '\')"></span>';
    h += '<button class="fit-card face' + (sel ? ' on' : '') + (big ? ' fit-big' : '') + '" type="button" data-fit="face" data-id="' + f.id + '" aria-label="' + esc('얼굴 성형 ' + f.name + ' · ' + f.note + ' · 무료') + '" aria-pressed="' + (sel ? 'true' : 'false') + '">' +
         thumb +
         '<span class="fit-bdg ' + (saved ? 'equip' : 'free') + '">' + (saved ? '성형 중' : '무료') + '</span>' +
         '<span class="fit-ck">✓</span>' +
         '</button>';
  }
  return h;
}
function fitSecHtml(g, cat, big, ownedOnly){
  if(cat === 'face'){
    if(ownedOnly) return '';
    return '<section class="fit-sec" data-sec="face"><header><span class="fit-sec-ico">🙂</span><b>얼굴 성형</b><i>' + fitFacesFor(g).length + '종 · 얼굴만 변경 · 무료</i></header><div class="fit-row' + (big ? ' fit-big' : '') + '">' + fitFaceCardsHtml(g, big) + '</div></section>';
  }
  const all = fitItemList(g, cat, false), items = ownedOnly ? all.filter(it => avOwned(it.id)) : all;
  const label = cat === 'hair' ? '헤어' : '상의·코디';
  const ico = cat === 'hair' ? '💇' : '👗';
  let h = '<section class="fit-sec" data-sec="' + cat + '"><header><span class="fit-sec-ico">' + ico + '</span><b>' + label + '</b><i>' + all.filter(it => avOwned(it.id)).length + '/' + all.length + ' 보유</i></header>';
  if(!items.length) h += '<div class="fit-empty">아직 보유한 아이템이 없어요 — 💎로 멋진 코디를 구매해 보세요!</div>';
  else h += '<div class="fit-row">' + fitItemCardsHtml(items, g) + '</div>';
  h += '</section>';
  return h;
}
function fitQuickHtml(g){
  const list = fitItemList(g, 'outfit', false);
  let h = '<div class="fit-quick-hd"><b>전신 코디</b><i>탭하면 왼쪽 무대에서 바로 입어봐요</i></div><div class="fit-quick-row">';
  for(const it of list){
    const sel = (FIT.selType === 'item' && FIT.previewId === it.id);
    const eq = avEquippedId(g) === it.id, own = avOwned(it.id);
    const is3d = fitHas3D(it);
    h += '<button class="fit-qcard' + (sel ? ' on' : '') + (eq ? ' eq' : '') + '" type="button" data-fit="quick" data-id="' + esc(it.id) + '" aria-label="' + esc(it.name + ' · 전신 코디 미리보기' + (is3d ? ' · 3D 모델' : '')) + '" aria-pressed="' + (sel ? 'true' : 'false') + '">' +
         '<img src="' + esc(avFileUrl(it.id)) + '" alt="" draggable="false">' +
         (is3d ? '<span class="fit-3d">3D</span>' : '') +
         (own ? '' : '<span class="fit-qgem">💎 ' + it.price + '</span>') +
         '<span class="fit-qck">✓</span>' +
         '</button>';
  }
  h += '</div>';
  return h;
}
function renderFit(){
  if(!fitWrap) return;
  const g = FIT.gender;
  fitWrap.querySelectorAll('.fit-tab').forEach(b=>{ const on = b.dataset.tab === FIT.tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
  fitWrap.querySelectorAll('.fit-gbtn').forEach(b=>{ const on = b.dataset.g === g; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  const bal = fitWrap.querySelector('#fitBal b'); if(bal) bal.textContent = fmtG(wBal());
  const st0 = fitScroll ? fitScroll.scrollTop : 0;
  let h = '';
  if(FIT.tab === 'dress'){ h += fitSecHtml(g, 'hair') + fitSecHtml(g, 'face') + fitSecHtml(g, 'outfit') + '<div class="fit-note">👗 <b>얼굴만 바뀌어요 · 옷·헤어와 자유롭게 조합 가능!</b> 성형 얼굴은 다른 옷·헤어를 골라도 그대로 유지돼요 · <b>3D</b> 배지 코디는 게임 속 3D 캐릭터까지 즉시 교체</div>'; }
  else if(FIT.tab === 'face'){ h += '<div class="fit-note">🙂 <b>얼굴만 바뀌어요 · 옷·헤어와 자유롭게 조합 가능!</b> 눈·코·입·눈썹·윤곽만 교체하고 지금 입은 옷·헤어는 그대로 둬요 · 고르고 <b>✓ 적용하기</b>를 누르면 저장돼요</div>' + fitSecHtml(g, 'face', true); }
  else { h += '<div class="fit-note">👕 내 옷장 — 보유 중인 헤어·코디만 보여요 · <b>3D</b> 배지 코디는 게임 속 3D 캐릭터 즉시 교체</div>' + fitSecHtml(g, 'hair', false, true) + fitSecHtml(g, 'outfit', false, true); }
  fitScroll.innerHTML = h;
  fitScroll.scrollTop = st0;
  const ql = fitQuick ? fitQuick.scrollLeft : 0;
  fitQuick.innerHTML = fitQuickHtml(g);
  if(fitQuick) fitQuick.scrollLeft = ql;
  const nm = $('fitSelNm'), sub = $('fitSelSub');
  if(FIT.selType === 'face'){
    const f = faceById(FIT.faceId, g);
    if(nm) nm.textContent = '🙂 얼굴 성형 · ' + f.name;
    if(sub) sub.textContent = (FACE[g] === f.id ? '성형 중 · ' : '') + f.note + ' · 얼굴만 변경 · 무료';
  } else {
    const it = avShopItem(FIT.previewId) || avShopItem(avEquippedId(g));
    if(nm) nm.textContent = (g === 'f' ? '👩 ' : '👨 ') + (it ? it.name : '');
    if(sub) sub.textContent = it ? (avEquippedId(it.g) === it.id ? '착용 중' : avOwned(it.id) ? '보유 중 · 적용하면 착용' : '💎 ' + it.price + ' · 적용 시 구매 확인') + (fitHas3D(it) ? ' · 🎮 3D 모델' : '') : '';
  }
  if(fitCtx) fitCtx.textContent = fitCtxText();
}
function fitCtxText(){
  if(FIT.from === 'dating') return '🍷 와인바 라운지';
  if(window.SR && SR.FitStage && SR.FitStage.ctx){ return SR.FitStage.ctx() || '🌃 서울 거리'; }
  return '🌃 서울 거리';
}
/* 2.5D 고퀄 아바타를 3D 무대와 같은 비율(발끝 80% · 얼굴 표고 30% · 왼쪽 중앙 20.5%)로 배치 */
function applyFitImgPos(it){
  if(!fitImg || !it) return;
  const g = it.g === 'm' ? 'm' : 'f';
  const cv = (AVSHOP.canvas && AVSHOP.canvas[g]) || { w:540, h:720, centerX:271, headTopY:66, feetY:692 };
  const iw = window.innerWidth || 390, ih = window.innerHeight || 844;
  const figH = Math.max(1, cv.feetY - cv.headTopY);
  const figPx = ih * 0.50;
  const imgH = figPx * cv.h / figH;
  const imgW = imgH * cv.w / cv.h;
  const top = ih * 0.80 - (cv.feetY / cv.h) * imgH;
  const left = iw * 0.205 - (cv.centerX / cv.w) * imgW;
  fitImg.style.height = imgH.toFixed(1) + 'px';
  fitImg.style.width = imgW.toFixed(1) + 'px';
  fitImg.style.top = top.toFixed(1) + 'px';
  fitImg.style.left = left.toFixed(1) + 'px';
  FIT._geom = { g:g, left:left, top:top, imgW:imgW, imgH:imgH };
  const cx = left + (cv.centerX / cv.w) * imgW, hw = imgW * 0.225;
  FIT._imgRect = { x:+(cx - hw).toFixed(1), y:+(ih * 0.30).toFixed(1), w:+(hw * 2).toFixed(1), h:+(ih * 0.50).toFixed(1), r:+(cx + hw).toFixed(1), b:+(ih * 0.80).toFixed(1) };
}
/* v66 — 현재 옷 이미지 위에 [눈 레이어 + 입술 레이어] 를 각각 눈→눈, 입→입 앵커로 정합 합성 (옷·헤어 불변) */
function applyFitPatchPos(it, f){
  if(!fitFacImg || !fitLipImg || !it || !f || !f.patch || !FIT._geom) return false;
  const g = it.g === 'm' ? 'm' : 'f';
  const base = FIT_PATCH_BASE[g], cal = fitFaceCal(it.id, g), gm = FIT._geom;
  const sc = gm.imgH / base.h;
  const tx = cal.ed / base.ed, ts = cal.mw / base.mw;
  const tint = fitTintCss(cal);
  /* ① 눈 레이어 — 눈동자 중점(cx,ey) · 눈동자 간격(ed) */
  const ew = gm.imgW * tx, eh = gm.imgH * tx;
  const el = gm.left + (cal.cx - base.cx * tx) * sc, et = gm.top + (cal.ey - base.ey * tx) * sc;
  const src = facePatchUrl(f);
  if(fitFacImg.getAttribute('src') !== src) fitFacImg.setAttribute('src', src);
  fitFacImg.style.display = 'block';
  fitFacImg.style.width = ew.toFixed(1) + 'px';
  fitFacImg.style.height = eh.toFixed(1) + 'px';
  fitFacImg.style.left = el.toFixed(1) + 'px';
  fitFacImg.style.top = et.toFixed(1) + 'px';
  /* v68 — 눈선 기울기(rot): 앵커(눈동자 중점)는 레이어 내부 상수 좌표(base.cx/base.w · base.ey/base.h)에 있으므로
     그 지점을 transform-origin 으로 회전하면 좌·우 눈동자만 기울어 앵커는 제자리 */
  const rot = Number(cal.rot) || 0;
  if(rot){
    fitFacImg.style.transformOrigin = ((base.cx / base.w) * 100).toFixed(3) + '% ' + ((base.ey / base.h) * 100).toFixed(3) + '%';
    fitFacImg.style.transform = 'rotate(' + rot + 'deg)';
  } else {
    fitFacImg.style.transformOrigin = ''; fitFacImg.style.transform = '';
  }
  fitFacImg.style.filter = tint;
  fitFacImg.setAttribute('data-face', f.id);
  FIT._patchRect = { x:+el.toFixed(1), y:+et.toFixed(1), w:+ew.toFixed(1), h:+eh.toFixed(1), r:+(el + ew).toFixed(1), b:+(et + eh).toFixed(1) };
  /* ② 입술 레이어 — 입 중심(mx,my) · 입 폭(mw) */
  const lsrc = faceLipsUrl(f);
  if(lsrc){
    const lw = gm.imgW * ts, lh = gm.imgH * ts;
    const ll = gm.left + (cal.mx - base.mx * ts) * sc, lt = gm.top + (cal.my - base.my * ts) * sc;
    if(fitLipImg.getAttribute('src') !== lsrc) fitLipImg.setAttribute('src', lsrc);
    fitLipImg.style.display = 'block';
    fitLipImg.style.width = lw.toFixed(1) + 'px';
    fitLipImg.style.height = lh.toFixed(1) + 'px';
    fitLipImg.style.left = ll.toFixed(1) + 'px';
    fitLipImg.style.top = lt.toFixed(1) + 'px';
    fitLipImg.style.filter = tint;
    fitLipImg.setAttribute('data-face', f.id);
    FIT._lipRect = { x:+ll.toFixed(1), y:+lt.toFixed(1), w:+lw.toFixed(1), h:+lh.toFixed(1), r:+(ll + lw).toFixed(1), b:+(lt + lh).toFixed(1) };
  } else {
    fitLipImg.style.display = 'none'; fitLipImg.removeAttribute('src'); fitLipImg.removeAttribute('data-face'); fitLipImg.style.filter = ''; FIT._lipRect = null;
  }
  FIT._patchVals = { tx:+tx.toFixed(4), ty:+tx.toFixed(4), ts:+ts.toFixed(4), rot:+rot.toFixed(2), ox:+((base.cx / base.w) * 100).toFixed(3), oy:+((base.ey / base.h) * 100).toFixed(3), tint:cal.tint || '', cal:cal, base:base, g:g };
  return true;
}
function applyFitFacePos(){
  /* v63 — 성형 초상화(540×720)를 무대 왼쪽 중앙(20.5%)에 크게 배치 — 얼굴이 또렷하게 */
  if(!fitImg) return;
  const iw = window.innerWidth || 390, ih = window.innerHeight || 844;
  const cv = { w:540, h:720, centerX:270 };
  const imgH = ih * 0.56, imgW = imgH * cv.w / cv.h;
  const top = ih * 0.80 - imgH;
  const left = iw * 0.205 - (cv.centerX / cv.w) * imgW;
  fitImg.style.height = imgH.toFixed(1) + 'px';
  fitImg.style.width = imgW.toFixed(1) + 'px';
  fitImg.style.top = top.toFixed(1) + 'px';
  fitImg.style.left = left.toFixed(1) + 'px';
  const hw = imgW * 0.42, cx = left + imgW / 2;
  FIT._imgRect = { x:+(cx - hw).toFixed(1), y:+top.toFixed(1), w:+(hw * 2).toFixed(1), h:+imgH.toFixed(1), r:+(cx + hw).toFixed(1), b:+(top + imgH).toFixed(1) };
}
function applyFitPreview(){
  const it = avShopItem(FIT.previewId) || avShopItem(avEquippedId(FIT.gender));
  const fSel = faceById(FIT.faceId, FIT.gender);                        // v65 — 스테이지에 유지/미리보기할 얼굴
  const hasPatch = !!(fSel && fSel.patch);
  const show3d = !!(it && it.category === 'base' && FIT.selType !== 'face' && !hasPatch);
  if(FIT.from === 'dating'){ WFIT.active = true; WFIT.gender = FIT.gender; WFIT.show3d = show3d; WFIT.rot = FIT.rotY; }
  else if(window.SR && SR.FitStage){ SR.FitStage.setPreview({ show3d:show3d, gender:FIT.gender, rotY:FIT.rotY }); }
  if(fitImgWrap && fitImg && fitFacImg && fitLipImg){
    if(show3d || !it){
      fitImgWrap.classList.add('hidden'); fitImgWrap.classList.remove('face'); fitImgWrap.classList.remove('facepatch');
      fitImgWrap.removeAttribute('data-face'); FIT._imgRect = null; FIT._patchRect = null; FIT._lipRect = null;
      fitFacImg.style.display = 'none'; fitFacImg.removeAttribute('src'); fitFacImg.removeAttribute('data-face'); fitFacImg.style.filter = '';
      fitLipImg.style.display = 'none'; fitLipImg.removeAttribute('src'); fitLipImg.removeAttribute('data-face'); fitLipImg.style.filter = '';
    } else {
      fitImg.src = avFileUrl(it.id);
      fitImg.alt = it.name;
      fitImg.style.filter = '';
      fitImgWrap.setAttribute('data-id', it.id);
      if(hasPatch) fitImgWrap.setAttribute('data-face', fSel.id); else fitImgWrap.removeAttribute('data-face');
      fitImgWrap.classList.toggle('face', hasPatch);
      fitImgWrap.classList.toggle('facepatch', hasPatch);
      fitImgWrap.classList.remove('hidden');
      applyFitImgPos(it);
      if(hasPatch){
        applyFitPatchPos(it, fSel);
      } else {
        fitFacImg.style.display = 'none'; fitFacImg.removeAttribute('src'); fitFacImg.removeAttribute('data-face'); fitFacImg.style.filter = ''; FIT._patchRect = null; FIT._patchVals = null;
        fitLipImg.style.display = 'none'; fitLipImg.removeAttribute('src'); fitLipImg.removeAttribute('data-face'); fitLipImg.style.filter = ''; FIT._lipRect = null;
      }
    }
  }
}
function fitSetGender(g){
  g = g === 'f' ? 'f' : 'm';
  if(FIT.gender === g) return;
  FIT.gender = g; FIT.selType = 'item'; FIT.previewId = avEquippedId(g); FIT.faceId = FACE[g] || 'natural'; FIT.rotY = 0;
  sfx('tap'); haptic(8);
  renderFit(); applyFitPreview();
}
function fitSetTab(tab){
  if(tab !== 'dress' && tab !== 'face' && tab !== 'closet') return;
  FIT.tab = tab; sfx('tap'); renderFit();
}
function fitPick(id){
  const it = avShopItem(id); if(!it || it.g !== FIT.gender) return;
  FIT.selType = 'item'; FIT.previewId = id; sfx('tap'); haptic(8);
  renderFit(); applyFitPreview();
}
function fitPickFace(id){
  if(!fitFacesFor(FIT.gender).some(f=>f.id === id)) return;
  FIT.selType = 'face'; FIT.faceId = id; sfx('tap'); haptic(8);
  renderFit(); applyFitPreview();
}
function fitOpen(from, origin){
  ensureFitDom();
  if(FIT.open) return;
  from = (from === 'dept') ? 'dept' : (from === 'dating' || from === 'lobby' || from === 'waitroom') ? 'dating' : 'game';
  FIT.open = true; FIT.from = from;
  const ag = (window.SR && SR.Avatar && SR.Avatar.activeGender) ? SR.Avatar.activeGender() : (myGender() === 'f' ? 'f' : 'm');
  FIT.gender = (ag === 'f') ? 'f' : 'm';
  FIT.tab = 'dress'; FIT.selType = 'item';
  FIT.previewId = avEquippedId(FIT.gender);
  FIT.faceId = FACE[FIT.gender] || 'natural';
  FIT.rotY = 0; FIT.modal = false;
  if(from === 'dating'){
    ensureDom();
    const w = wdState();
    w.from = (origin === 'waitroom' || st.screen === 'waitroom') ? 'waitroom' : 'lobby';
    st.screen = 'wardrobe';
    if(wrap){
      wrap.classList.remove('hidden'); wrap.setAttribute('aria-hidden', 'false');
      wrap.classList.add('dt-wdfit'); setWrapMode('dt-scene dt-lbwrap');
      document.body.classList.add('dt-open');
    }
    LB.active = false; lbStopInput();
    FIT.savedWine = { x:LB.pos.x, z:LB.pos.z, rot:LB.pos.rot };
    LB.pos.x = 0; LB.pos.z = 0.2; LB.pos.rot = 0; LB.moving = 0;
    WFIT.active = true; WFIT.gender = FIT.gender; WFIT.show3d = true; WFIT.rot = 0;
    /* 로비에서 열 때도 와인바 3D 배경을 바로 준비(대기실에서 이미 만들었으면 재사용) */
    if(!LB.built){ try{ ensureLounge(); }catch(e){} }
    if(LB.built){ try{ lbEnsureMe(); }catch(e){} }
  } else {
    if(window.SR && SR.FitStage){ SR.FitStage.open({ gender:FIT.gender, show3d:true, rotY:0 }); }
  }
  fitWrap.classList.remove('hidden'); fitWrap.setAttribute('aria-hidden', 'false');
  document.body.classList.add('fit-open');
  if(fitModal){ fitModal.classList.add('hidden'); fitModal.innerHTML = ''; }
  renderFit(); applyFitPreview();
}
function wineFitRestore(){
  WFIT.active = false;
  if(FIT.savedWine){ LB.pos.x = FIT.savedWine.x; LB.pos.z = FIT.savedWine.z; LB.pos.rot = FIT.savedWine.rot; FIT.savedWine = null; }
  LB._sentX = LB._sentZ = LB._sentRot = null; LB.forceSend = true; LB.moving = 0;
  try{ lbSnapCam(); }catch(e){}
  if(LB.cam){ LB.cam.fov = LBCFG.fov || 58; LB.cam.aspect = (window.innerWidth || 390) / (window.innerHeight || 844); LB.cam.updateProjectionMatrix(); }
  try{ if(LB.me && LB.me.root) LB.me.root.visible = true; if(LB.me) lbApplyAvatar(LB.me); }catch(e){}
}
function fitClose(){
  if(!FIT.open) return;
  FIT.open = false; FIT.modal = false;
  if(fitWrap){ fitWrap.classList.add('hidden'); fitWrap.setAttribute('aria-hidden', 'true'); }
  if(fitModal){ fitModal.classList.add('hidden'); fitModal.innerHTML = ''; }
  document.body.classList.remove('fit-open');
  if(FIT.from === 'dating'){
    wineFitRestore();
    if(wrap) wrap.classList.remove('dt-wdfit');
    FIT.from = '';
    try{ closeWardrobeLegacy(); }catch(e){}
    return;
  }
  FIT.from = '';
  if(window.SR && SR.FitStage) SR.FitStage.close();
}
function fitModalClose(){ FIT.modal = false; if(fitModal){ fitModal.classList.add('hidden'); fitModal.innerHTML = ''; } }
function openFitBuyModal(it){
  FIT.modal = true;
  const cur = wBal();
  const short = cur < it.price;
  fitModal.innerHTML = '<div class="fit-modal-card">' +
    '<div class="fit-modal-t">🛍️ 구매하고 바로 입을까요?</div>' +
    '<div class="fit-modal-it"><img src="' + esc(avFileUrl(it.id)) + '" alt="" draggable="false"><div><b>' + esc(it.name) + '</b><i>' + esc(it.desc || '') + '</i></div></div>' +
    '<div class="fit-modal-bal"><span>보유 다이아</span><b>💎 ' + fmtG(cur) + '</b><span>→ 구매 후</span><b>💎 ' + fmtG(Math.max(0, cur - it.price)) + '</b></div>' +
    (short ? '<div class="fit-modal-warn">💎 ' + (it.price - cur) + ' 부족해요 — 📅 출석·📺 테스트 광고·💎 다이아 상점으로 다이아를 모아 보세요</div>' +
             '<button class="fit-mbtn shop" type="button" data-fit="gemShop" id="fitGemShopBtn">💎 다이아 상점 열기</button>' : '') +
    '<div class="fit-modal-test">실제 결제 없음 · 내 다이아(공용) · 메인 HUD 와 같은 지갑</div>' +
    '<div class="fit-modal-row"><button class="fit-mbtn ghost" type="button" data-fit="modalClose">취소</button>' +
    '<button class="fit-mbtn buy" type="button" data-fit="buyYes" id="fitBuyYes"' + (short ? ' disabled' : '') + '>💎 ' + it.price + ' 구매 &amp; 적용</button></div></div>';
  fitModal.classList.remove('hidden');
}
function fitCommitEquip(it, bought){
  const g = it.g === 'f' ? 'f' : 'm';
  AV.equipped[g] = it.id; saveAV();
  /* v63 — 성형은 성형 탭에서 ✓ 적용하기로만 저장(FACE 는 fitApply 에서 이미 저장) · 코디 적용 시 미리보기 얼굴이 섞여 저장되지 않게 유지 */
  try{ if(window.SR && SR.Avatar && SR.Avatar.setHostGender && SR.Avatar.activeGender() !== g) SR.Avatar.setHostGender(g); }catch(e){}
  try{ if(window.SR && SR.Avatar && SR.Avatar.notify) SR.Avatar.notify(); }catch(e){}
  try{ applyMyAvatar(); }catch(e){}
  try{ updateMyAvatarCard(); }catch(e){}
  updateWalletBadges();
  sfx(bought ? 'coin' : 'ok'); haptic(12);
  toast((g === 'f' ? '👩 ' : '👨 ') + '👗 ' + it.name + (bought ? ' 구매 & 착용 완료! (-💎 ' + it.price + ' · 보유 💎 ' + fmtG(wBal()) + ')' : ' 착용 완료!'), 'gold', 2400);
  fitClose();
}
function fitBuyYes(){
  if(!FIT.modal) return;
  const now = Date.now(); if(now < (FIT.buyLock || 0)) return;
  const it = avShopItem(FIT.previewId) || avShopItem(avEquippedId(FIT.gender)); if(!it) return;
  if(wBal() < it.price) return;
  FIT.buyLock = now + 500;
  if(!wSpend(it.price, 'fit_avatar_buy')) return;   // 메인 공용 지갑(G.gems) 차감 + HUD·배지 즉시 동기화
  if(!avOwned(it.id)) AV.owned.push(it.id);
  W.events.avatar_buy = (W.events.avatar_buy || 0) + 1;
  wPushLog('avatar_buy', -it.price, it.id); saveW();
  fitModalClose();
  fitCommitEquip(it, true);
}
function fitApply(){
  if(!FIT.open) return;
  if(FIT.selType === 'face'){
    const f = faceById(FIT.faceId, FIT.gender);
    FACE[FIT.gender] = f.id; saveFace();
    try{ updateMyAvatarCard(); }catch(e){}
    sfx('ok'); haptic(10);
    toast('🙂 얼굴 성형 · ' + f.name + ' 적용 완료!' + (f.file ? ' 얼굴만 교체 · 옷·헤어 유지' : ''), 'gold', 2200);
    fitClose();
    return;
  }
  const it = avShopItem(FIT.previewId) || avShopItem(avEquippedId(FIT.gender));
  if(!it) return;
  if(avOwned(it.id)){ fitCommitEquip(it, false); return; }
  openFitBuyModal(it);
}
function onFitClick(e){
  const t = e.target && e.target.closest ? e.target.closest('[data-fit]') : null;
  if(!t) return;
  const act = t.dataset.fit;
  if(act === 'close'){ sfx('tap'); fitClose(); return; }
  if(act === 'gender'){ fitSetGender(t.dataset.g); return; }
  if(act === 'tab'){ fitSetTab(t.dataset.tab); return; }
  if(act === 'pick' || act === 'quick'){ fitPick(t.dataset.id); return; }
  if(act === 'face'){ fitPickFace(t.dataset.id); return; }
  if(act === 'apply'){ fitApply(); return; }
  if(act === 'buyYes'){ fitBuyYes(); return; }
  if(act === 'gemShop'){ sfx('tap'); jumpGemShop(); return; }
  if(act === 'modalClose'){ sfx('tap'); fitModalClose(); return; }
}
/* v42 — 와인바 라운지 배경 위 실시간 피팅 렌더 (dating render() 에서 호출) */
function wineFitRender(dt, t){
  if(!WFIT.active || !LB.built || !LB.cam || !LB.me || !LB.me.root) return false;
  const g = WFIT.gender === 'f' ? 'f' : 'm';
  const a3w = LB.me.avatar3d;
  const bob = (a3w && a3w.ready) ? 0 : Math.sin(t * 1.6 + 0.3) * 0.008;   // v43 — 리깅 GLB 는 Idle 클립 호흡
  LB.me.root.position.set(0, bob, 0.2);
  LB.me.root.rotation.set(0, WFIT.rot, 0);
  LB.me.root.visible = !!WFIT.show3d;
  const a3 = LB.me.avatar3d;
  if(a3 && window.SR && SR.Avatar3D){
    if(a3.g !== g) SR.Avatar3D.setGender(a3, g);
    if(WFIT.show3d && a3.ready && a3.group && !a3.group.visible) SR.Avatar3D.setVisible(a3, true);
    if(a3.ready) SR.Avatar3D.setMotion(a3, 'Idle', { fade:0.20 });   // v43 — 피팅룸 Idle 호흡 대기(360° 드래그 회전 유지)
  }
  const W2 = window.innerWidth || 390, H2 = window.innerHeight || 844;
  const H = LB_AV3_H;
  const D = 3.15;
  const visH = H / 0.54;
  const fov = 2 * Math.atan(visH / 2 / D) * 180 / Math.PI;
  const lookY = 0.30 * visH;
  const asp = W2 / H2;
  const cam = LB.cam;
  const halfW = D * Math.tan(fov * Math.PI / 360) * asp;
  const s = (0.5 - 0.215) * 2 * halfW;
  cam.fov = fov; cam.aspect = asp;
  cam.position.set(0, lookY, 0.2 + D);
  cam.lookAt(s, lookY, 0.2);
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  LB.renderer.toneMappingExposure = 1.02;
  LB.renderer.render(LB.scene, cam);
  return true;
}
function fitDebug(){
  const rect = e => { if(!e) return null; const r = e.getBoundingClientRect(); return { x:+r.x.toFixed(1), y:+r.y.toFixed(1), w:+r.width.toFixed(1), h:+r.height.toFixed(1), r:+r.right.toFixed(1), b:+r.bottom.toFixed(1) }; };
  const q = s => document.querySelector(s);
  const btns = Array.from(document.querySelectorAll('#fitWrap button')).filter(b=>{ const cs = getComputedStyle(b), r = b.getBoundingClientRect(); return cs.visibility !== 'hidden' && r.width > 0 && r.height > 0; }).map(b=>{ const r = b.getBoundingClientRect(); return { txt:(b.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 14), w:+r.width.toFixed(1), h:+r.height.toFixed(1) }; });
  const imgV = !!(fitImgWrap && !fitImgWrap.classList.contains('hidden') && fitImg && fitImg.getAttribute('src'));
  const patchV = !!(fitImgWrap && !fitImgWrap.classList.contains('hidden') && fitFacImg && fitFacImg.style.display !== 'none' && fitFacImg.getAttribute('src'));
  const lipV = !!(fitImgWrap && !fitImgWrap.classList.contains('hidden') && fitLipImg && fitLipImg.style.display !== 'none' && fitLipImg.getAttribute('src'));
  const out = { open:FIT.open, from:FIT.from, gender:FIT.gender, tab:FIT.tab, selType:FIT.selType, previewId:FIT.previewId, faceId:FIT.faceId, rotY:+FIT.rotY.toFixed(3),
    bal:wBal(), owned:AV.owned.slice(), equipped:{ f:AV.equipped.f, m:AV.equipped.m }, hostGender:(window.SR && SR.Avatar && SR.Avatar.activeGender) ? SR.Avatar.activeGender() : '',
    faceSaved:{ f:FACE.f, m:FACE.m },
    faceList: fitFacesFor(FIT.gender).map(f=>f.id), faceFile: (function(){ const f = faceById(FIT.faceId, FIT.gender); return f.file || ''; })(),
    imgFace: fitImgWrap ? fitImgWrap.classList.contains('face') : false,
    facePatch: { visible:patchV, src:fitFacImg ? (fitFacImg.getAttribute('src') || '') : '', face:fitFacImg ? (fitFacImg.getAttribute('data-face') || '') : '', filter:fitFacImg ? (fitFacImg.style.filter || '') : '', rect:rect(fitFacImg), style:{ left:(fitFacImg && fitFacImg.style.left) || '', top:(fitFacImg && fitFacImg.style.top) || '', width:(fitFacImg && fitFacImg.style.width) || '', height:(fitFacImg && fitFacImg.style.height) || '', transform:(fitFacImg && fitFacImg.style.transform) || '', origin:(fitFacImg && fitFacImg.style.transformOrigin) || '' }, vals:FIT._patchVals || null },
    lipPatch: { visible:lipV, src:fitLipImg ? (fitLipImg.getAttribute('src') || '') : '', face:fitLipImg ? (fitLipImg.getAttribute('data-face') || '') : '', filter:fitLipImg ? (fitLipImg.style.filter || '') : '', rect:rect(fitLipImg), style:{ left:(fitLipImg && fitLipImg.style.left) || '', top:(fitLipImg && fitLipImg.style.top) || '', width:(fitLipImg && fitLipImg.style.width) || '', height:(fitLipImg && fitLipImg.style.height) || '' }, rectRef:FIT._lipRect || null },
    panel:rect(q('#fitPanel')), closeB:rect(q('#fitClose')), apply:rect(q('#fitApply')), quick:rect(q('#fitQuick')), ctx:rect(q('#fitCtx')), top:rect(q('.fit-top')), seg:rect(q('.fit-seg')), balR:rect(q('#fitBal')), hint:rect(q('.fit-drag-hint')),
    tabs:Array.from(document.querySelectorAll('#fitWrap .fit-tab')).map(b=>({ txt:(b.textContent || '').trim(), on:b.classList.contains('on'), r:rect(b) })),
    cards:Array.from(document.querySelectorAll('#fitWrap .fit-card')).map(b=>({ id:b.dataset.id || '', on:b.classList.contains('on'), r:rect(b) })),
    qcards:Array.from(document.querySelectorAll('#fitWrap .fit-qcard')).map(b=>({ id:b.dataset.id || '', on:b.classList.contains('on'), r:rect(b) })),
    btns:btns, nBtns:btns.length, minBtnH:btns.length ? Math.min.apply(null, btns.map(b=>b.h)) : 0, minBtnW:btns.length ? Math.min.apply(null, btns.map(b=>b.w)) : 0,
    modal: !!(fitModal && !fitModal.classList.contains('hidden')), modalTxt: fitModal ? (fitModal.textContent || '').slice(0, 160) : '',
    stageImg: { visible:imgV, src:fitImg ? (fitImg.getAttribute('src') || '') : '', filter:fitImg ? (fitImg.style.filter || '') : '', rect:FIT._imgRect || null, patchRect:FIT._patchRect || null, id:fitImgWrap ? (fitImgWrap.getAttribute('data-id') || '') : '', faceId:fitImgWrap ? (fitImgWrap.getAttribute('data-face') || '') : '', cls:fitImgWrap ? fitImgWrap.className : '', nw:fitImg ? fitImg.naturalWidth : 0, nh:fitImg ? fitImg.naturalHeight : 0 },
    stage: (window.SR && SR.FitStage) ? SR.FitStage.dump() : null };
  if(FIT.from === 'dating' && LB.built && LB.cam && window.THREE){
    const cam = LB.cam, w = window.innerWidth || 390, h = window.innerHeight || 844;
    const v = new THREE.Vector3(); const pts = [];
    for(const sx of [-1, 1]) for(const yy of [0, 1.42]) for(const sz of [-1, 1]){
      v.set(0.242 * sx, yy, 0.2 + 0.1 * sz).project(cam); pts.push([(v.x * 0.5 + 0.5) * w, (-v.y * 0.5 + 0.5) * h]);
    }
    let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    for(const p of pts){ if(p[0] < minX) minX = p[0]; if(p[0] > maxX) maxX = p[0]; if(p[1] < minY) minY = p[1]; if(p[1] > maxY) maxY = p[1]; }
    v.set(0, 1.30, 0.2).project(cam);
    out.wine = { active:WFIT.active, gender:WFIT.gender, show3d:WFIT.show3d, rot:+WFIT.rot.toFixed(3), built:LB.built, meRoot:!!(LB.me && LB.me.root), rootVisible:!!(LB.me && LB.me.root && LB.me.root.visible),
      av3: (LB.me && LB.me.avatar3d) ? { ready:!!LB.me.avatar3d.ready, g:LB.me.avatar3d.g, visible:!!LB.me.avatar3d.group.visible, tris:(function(){ let n = 0; try{ LB.me.avatar3d.mesh && LB.me.avatar3d.mesh.traverse(o=>{ if(o.isMesh && o.geometry){ const gm = o.geometry; n += gm.index ? Math.floor(gm.index.count / 3) : Math.floor((gm.attributes.position ? gm.attributes.position.count : 0) / 3); } }); }catch(e){} return n; })() } : null,
      cam:[+cam.position.x.toFixed(2), +cam.position.y.toFixed(2), +cam.position.z.toFixed(2)], fov:+cam.fov.toFixed(1),
      rect:{ x:+minX.toFixed(1), y:+minY.toFixed(1), w:+(maxX - minX).toFixed(1), h:+(maxY - minY).toFixed(1), r:+maxX.toFixed(1), b:+maxY.toFixed(1) }, head:{ x:+((v.x * 0.5 + 0.5) * w).toFixed(1), y:+((-v.y * 0.5 + 0.5) * h).toFixed(1) } };
  } else out.wine = null;
  return out;
}

/* ====================================================================
 *  클릭/입력 라우터
 * ==================================================================== */
function onInput(e){
  const t = e.target;
  if(!t) return;
  if(t.id === 'dtAppeal'){
    const cnt = $('dtAppealCnt'); if(cnt) cnt.textContent = String(t.value.length);
    return;
  }
  if(t.id === 'dtMemoInput'){ if(sess && sess.memoCur) sess.memoCur.memo = t.value; return; }
  if(t.id === 'dtFinalSearch'){}
}
function onSubmit(e){
  if(e.target && e.target.id === 'dtForm'){ e.preventDefault(); const inp = $('dtInput'); if(inp) sendChat(inp.value); return; }
  if(e.target && e.target.id === 'dtAfterForm'){ e.preventDefault(); const inp = $('dtAfterInput'); if(inp) sendAfterChat(inp.value); return; }
}
function onClick(e){
  if(!wrap) return;
  const ttlEl = e.target && e.target.closest ? e.target.closest('.dt-lobby-title') : null;
  if(ttlEl && adminTitleTap()) return;   // 제목 5연타 → 관리자 테스트(로컬 미리보기)
  const el = e.target.closest('[data-dt]');
  if(!el) return;
  const act = el.dataset.dt;
  if(act !== 'closeModal' && act !== 'reportWhy' && act !== 'reportOpen' && act !== 'more' && act !== 'leaveNow') sfx('tap');
  switch(act){
    case 'gateAge': {
      const inp = $('dtBirth'); const y = parseInt(String(inp ? inp.value : '').replace(/\D/g, ''), 10);
      const nowY = new Date().getFullYear();
      if(!(y > 1900 && y <= nowY)){ toast('출생연도를 4자리로 입력해 주세요', 'warn', 2200); return; }
      if(nowY - y < DT.ageGate){ toast('🔞 만 19세 이상만 참여할 수 있어요', 'warn', 2600); return; }
      setAgeOk(true); st.ageOk = true; showGate(); return;
    }
    case 'gateTerms': {
      try{ SR.Chat.terms.accept(); }catch(e2){ try{ localStorage.setItem('sr3d.chatTermsAccepted', '1'); }catch(e3){} }
      showGate(); return;
    }
    case 'gateBack': showGate(); return;
    case 'gateGo': {
      if(!ageOk() || !termsOk()) return;
      if(profileComplete()){ if(activeMatches().length) showMatches(); else enterLobby(); } else showProfile();
      return;
    }
    case 'gender': {
      const ap = $('dtAppeal'); if(ap) st.profile.appeal = ap.value.trim();
      st.profile.gender = el.dataset.g === 'f' ? 'f' : 'm'; saveP();
      showProfile();
      return;
    }
    case 'age': { st.profile.age = el.dataset.v || ''; saveP(); refreshProfileSelection(); return; }
    case 'mbti': { st.profile.mbti = el.dataset.v || ''; saveP(); refreshProfileSelection(); return; }
    case 'job': { st.profile.job = el.dataset.v || ''; saveP(); refreshProfileSelection(); return; }
    case 'kw': {
      const v = el.dataset.v || ''; const kw = st.profile.kw || (st.profile.kw = []);
      const i = kw.indexOf(v);
      if(i >= 0) kw.splice(i, 1);
      else if(kw.length >= 3){ toast('이상형 키워드는 최대 3개까지 고를 수 있어요', 'warn', 2000); return; }
      else kw.push(v);
      saveP(); refreshProfileSelection(); return;
    }
    case 'stats': { st.profile.showStats = !st.profile.showStats; saveP(); showProfile(); return; }
    case 'profileGo': {
      const inp = $('dtAppeal');
      if(inp){
        let raw = inp.value.trim();
        if(raw){
          const mc = maskContact(raw);
          if(mc.hit) toast('⚠️ 연락처·링크는 어필에 넣을 수 없어요 — ● 처리했어요', 'warn', 2600);
          const f = (SR.Chat && SR.Chat.filterOutgoing) ? SR.Chat.filterOutgoing(mc.text) : {ok:true, text:mc.text};
          if(!f.ok){ toast(f.msg || '한 줄 어필을 저장할 수 없어요', 'warn', 2400); return; }
          if(f.text.length > DT.appealMax){ toast('한 줄 어필은 40자까지예요', 'warn', 2200); return; }
          st.profile.appeal = f.text;
        } else st.profile.appeal = '';
      }
      if(!st.profile.gender){ toast('남자 / 여자 중 하나를 선택해 주세요', 'warn', 2200); return; }
      if(!st.profile.age){ toast('나이대를 선택해 주세요', 'warn', 2200); return; }
      if(!st.profile.mbti){ toast('MBTI를 선택해 주세요 (모르면 "잘 몰라요")', 'warn', 2200); return; }
      if(!st.profile.job){ toast('직군을 선택해 주세요', 'warn', 2200); return; }
      st.profile.nick = myNick(); saveP();
      sfx('ok'); if(activeMatches().length) showMatches(); else enterLobby(); return;
    }
    case 'leaveLobby': {
      sock.leave(LOBBY); st.inLobby = false; st.lobbyRaw = {}; st.lobbyNorm = {};
      closeDating(); return;
    }
    case 'wave': {
      if(st.screen === 'waitroom'){
        if(!st.inLobby && !isAdminPreview()) return;
        const i = Number(el.dataset.i) || 0;
        lbCloseSaySheet();
        lbDoSay(i);
        return;
      }
      if(!st.inLobby && !isAdminPreview()) return;
      const now = Date.now(); const i = Number(el.dataset.i) || 0;
      if(now - (st.lastWaveAt || 0) < DT.waveCdMs){ toast('한마디는 3초에 한 번만 보낼 수 있어요', '', 1800); return; }
      st.lastWaveAt = now;
      const w = {uid:myUid(), nick:myNick(), g: st.profile.gender === 'f' ? 'f' : 'm', phrase:i, ts:now};
      if(!isAdminPreview()) sock.send(LOBBY, 'lobby_wave', w);
      st.lobbyWaves.push(w); st.lobbyWaves = st.lobbyWaves.slice(-6); updateLobbyDom(); updateWaitroomDom();
      return;
    }
    case 'toggleReady': { enterWaitroom(); return; }
    case 'waitLeave': {
      st.ready = false; st.readyOffUntil = 0; lbStopInput(); LB.active = false; lbCloseSaySheet();
      if(!isAdminPreview()) lobbyTrack();
      st.screen = 'lobby'; setWrapMode('dt-opaque'); showLobby();
      return;
    }
    case 'lbReact': { lbDoReact(el.dataset.kind); return; }
    case 'lbSayOpen': { lbOpenSaySheet(); return; }
    case 'lbSayClose': { lbCloseSaySheet(); return; }
    case 'lbMore': { openLoungeMore(); return; }
    case 'walletOpen': openWalletSheet(); return;
    case 'walletDaily': walletClaimDaily(); return;
    case 'walletAd': openAdTestModal('wallet'); return;
    case 'openGemShop': jumpGemShop(); return;   // v61 — 부족 모달에서 메인 💎 다이아 상점으로 이동
    case 'adCancel': {
      cancelAdTest();
      return;
    }
    case 'wardrobeOpen': { showWardrobe(st.screen === 'waitroom' ? 'waitroom' : 'lobby'); return; }
    case 'wardrobeClose': fitClose(); return;
    case 'wdTab': wdSetTab(el.dataset.tab); return;
    case 'wdPick': wdPick(el.dataset.id); return;
    case 'wdGender': wdSetGender(el.dataset.g); return;
    case 'wdAction': wdAction(); return;
    case 'wdBuyYes': doWdBuy(el.dataset.id); return;
    case 'wdBrokeBack': closeModal(); if(st.screen === 'wardrobe') renderWardrobe(); return;
    case 'wdAd': openAdTestModal('wardrobe'); return;
    case 'giftOpen': openGiftSheet(); return;
    case 'giftBack': openGiftSheet(); return;
    case 'giftSend': sendGift(el.dataset.gift); return;
    case 'giftAd': openAdTestModal('gift'); return;
    case 'extendOpen': openExtendSheet(); return;
    case 'extendAd': openAdTestModal('extend'); return;
    case 'extendGems': doExtend('gems'); return;
    case 'adminTestOpen': adminOpenMenu(); return;
    case 'adminWait': st.admin = Object.assign({ on:true }, st.admin || {}, { on:true, mode:'wait' }); st.admin.waitPreview = true; closeModal(); st.screen = 'waitroom'; setWrapMode('dt-scene dt-lbwrap'); lbResetPos(); renderWaitroom(); updateWaitroomDom(); return;
    case 'adminRound': adminStartRoundPreview(); return;
    case 'adminResult': adminToResult(); return;
    case 'adminSkip': adminSkipNext(); return;
    case 'adminExit': adminExit(); return;
    case 'ack': ackReady(); return;
    case 'leaveReady': {
      if(sess && sess.roomTopic) sock.leave(sess.roomTopic);
      cleanupRoom(); if(st.open) enterLobby(); return;
    }
    case 'more': openMoreModal(); return;
    case 'closeModal': closeModal(); return;
    case 'reportOpen': openReportModal(); return;
    case 'reportWhy': doReport(el.dataset.why); return;
    case 'block': doBlock(); return;
    case 'leaveOpen': openLeaveConfirm(); return;
    case 'leaveNow': doLeaveRound(); return;
    case 'react': sendReact(el.dataset.kind); return;
    case 'ice': {
      const inp = $('dtInput');
      if(inp){ inp.value = el.textContent.trim(); inp.focus(); }
      return;
    }
    case 'bal': {
      const inp = $('dtInput');
      const b = balanceById(sess ? sess.questionId : 1);
      const pickTxt = el.dataset.ab === 'b' ? b.b : b.a;
      if(inp){ inp.value = '저는 ' + pickTxt + '요! '; inp.focus(); }
      return;
    }
    case 'closecam': {
      st.closeCam = !st.closeCam;
      const b2 = $('dtCloseCam'); if(b2) b2.textContent = st.closeCam ? '🔍 투샷으로' : '🔍 상대 크게';
      return;
    }
    case 'memoStar': {
      if(!sess || !sess.memoCur) return;
      sess.memoCur.stars = el.dataset.v || 'ok';
      sess.memoCur.memo = ($('dtMemoInput') && $('dtMemoInput').value) || sess.memoCur.memo || '';
      document.querySelectorAll('.dt-star').forEach(b=>b.classList.toggle('on', b === el));
      sfx('tap');
      return;
    }
    case 'memoNext': saveMemoAndClose(false); return;
    case 'finalPick': {
      if(!sess || st.screen !== 'final' || sess.voted) return;
      st.finalPick = el.dataset.uid || null;
      document.querySelectorAll('.dt-fcard').forEach(c=>c.classList.toggle('on', c.dataset.uid === st.finalPick));
      const send = $('dtFinalSend'); if(send) send.disabled = !st.finalPick;
      return;
    }
    case 'finalSend': {
      if(!sess || sess.voted || !st.finalPick) return;
      submitVote(st.finalPick); return;
    }
    case 'finalPass': {
      if(!sess || sess.voted) return;
      submitVote(null); return;
    }
    case 'toLobby': {
      cleanupRoom(); if(st.open) enterLobby(); return;
    }
    case 'toCity': {
      cleanupRoom(); closeDating(); return;
    }
    case 'afterOpen': { openAfter(el.dataset.uid); return; }
    case 'afterBack': { closeAfterToList(); return; }
    case 'afterMore': { openAfterMoreModal(); return; }
    case 'afterReportOpen': { openAfterReportModal(); return; }
    case 'afterReportWhy': { doAfterReport(el.dataset.why); return; }
    case 'afterBlock': { doAfterBlock(); return; }
    case 'afterLeaveOpen': { openAfterLeaveConfirm(); return; }
    case 'afterLeaveYes': { closeModal(); const au = st.after ? st.after.uid : ''; dropMatch(au); toast('🚪 대화를 나갔어요', '', 2200); return; }
    case 'openMatches': { sock.leave(LOBBY); st.inLobby = false; st.lobbyRaw = {}; st.lobbyNorm = {}; showMatches(); return; }
    case 'matchesLobby': { enterLobby(); return; }
    case 'matchDrop': { openMatchDropConfirm(el.dataset.uid); return; }
    case 'matchDropYes': { closeModal(); dropMatch(el.dataset.uid); toast('🚪 매칭을 정리했어요', '', 2200); return; }
    case 'matchesPastToggle': { matchesPastOpen = !matchesPastOpen; showMatches(); return; }
    case 'matchesPastClean': { openPastCleanConfirm(); return; }
    case 'pastCleanYes': { closeModal(); cleanPastMatches(); return; }
    case 'pastDel': { openPastDelConfirm(el.dataset.uid); return; }
    case 'pastDelYes': { closeModal(); removePastMatch(el.dataset.uid); return; }
    case 'pastRead': { openPastChat(el.dataset.uid); return; }
    case 'pastChatCopy': { copyPastChat(el.dataset.uid); return; }
    case 'exitDating': closeDating(); return;
    default: return;
  }
}
function refreshProfileSelection(){
  const p = st.profile;
  document.querySelectorAll('#dtChipAge .dt-chip').forEach(b=>b.classList.toggle('on', b.dataset.v === p.age));
  document.querySelectorAll('#dtChipMbti .dt-chip').forEach(b=>b.classList.toggle('on', b.dataset.v === p.mbti));
  document.querySelectorAll('#dtChipJob .dt-chip').forEach(b=>b.classList.toggle('on', b.dataset.v === p.job));
  const kw = p.kw || [];
  document.querySelectorAll('#dtChipKw .dt-chip').forEach(b=>b.classList.toggle('on', kw.indexOf(b.dataset.v) >= 0));
  const lbl = document.querySelector('#dtChipKw') && document.querySelector('#dtChipKw').parentElement.querySelector('.dt-lbl i');
  if(lbl) lbl.textContent = '(' + kw.length + '/3 선택)';
  const pv = $('dtPreview'); if(pv) pv.innerHTML = profileCardHtml(publicProfile(), {preview:true, own:true});
}

/* ====================================================================
 *  메인 update / render 훅 (main.js frame() 에서 호출)
 * ==================================================================== */
function update(dt, t){
  if(!st.open) return;
  const now = Date.now();
  if(st.adTest) tickAdTest(now);   // 🎁 v31 P2 — 보상형 광고 테스트 3초 카운트다운
  try{ if(!isAdminPreview()) sock.tick(); }catch(e){}
  /* v31 P4 — 👗 꾸미기 / 옷장 (전체 화면 · 3D 렌더젝트 중지) */
  if(st.screen === 'wardrobe') return;
  /* 노쇼 쿨다운(7초)이 끝나면 준비 상태를 자동 복귀 — 대기실로 재입장 */
  if(st.readyOffUntil && now >= st.readyOffUntil){
    st.readyOffUntil = 0; st.ready = true;
    if(st.inLobby && !isAdminPreview()){
      lobbyTrack();
      if(st.screen === 'lobby'){ enterWaitroom(true); return; }
      if(st.screen === 'waitroom'){ updateWaitroomDom(); }
    }
  }
  /* 로비 */
  if(st.screen === 'lobby'){
    if(now - st.lastRotAt > 5000){ st.lastRotAt = now; st.rotIdx = (st.rotIdx + 1) % DT.copy.lobbyRotate.length; const r = $('dtLobbyRot'); if(r) r.textContent = DT.copy.lobbyRotate[st.rotIdx]; }
    // presence 자가 치유: 5초마다 내 존재를 다시 track → 누군가 놓쳤던 join이 다시 전달됨
    if(now - (st.lastTrackAt || 0) > 5000 && sock.topics[LOBBY] && sock.topics[LOBBY].state === 'joined'){ st.lastTrackAt = now; lobbyTrack(); }
    if(now - (update._lobbyT || 0) > 700){ update._lobbyT = now; updateLobbyDom(); }
    if(st.lobbyCand && st.lobbyCand.members.some(m=>m.uid === myUid())) onLobbyChange();
    return;
  }
  /* v31 P3 — 🍷 3D 와인바 라운지 (준비 완료 후 자유 이동 · 리액션/프리셋만 · 6명 도달 시 자동 room_open) */
  if(st.screen === 'waitroom'){
    if(!isAdminPreview()){
      if(now - (st.lastTrackAt || 0) > 5000 && sock.topics[LOBBY] && sock.topics[LOBBY].state === 'joined'){ st.lastTrackAt = now; lobbyTrack(); }
      if(st.lobbyCand && st.lobbyCand.members.some(m=>m.uid === myUid())) onLobbyChange();
    }
    loungeTick(dt, t, now);
    if(now - (update._waitT || 0) > 450){ update._waitT = now; updateWaitroomDom(); }
    return;
  }
  if(st.screen === 'admin'){ return; }
  if(st.screen === 'after'){ updateAfterTick(now); return; }
  if(st.screen === 'matches'){ if(now - (update._mT || 0) > 1000){ update._mT = now; updateMatchesDom(); } return; }
  if(!sess){
    return;
  }
  /* 준비 확인 */
  if(st.screen === 'readycheck' || sess.phase === 'readycheck'){
    const cd = $('dtReadyCd');
    const remain = Math.max(0, (sess.ackDeadline - now) / 1000);
    if(cd) cd.textContent = String(Math.ceil(remain));
    if(remain <= 0 && !sess.acked && st.screen === 'readycheck'){
      // 미응답 → 자리 반납(대기방 복귀)
      if(sess.roomTopic) sock.leave(sess.roomTopic);
      fastCleanupRoom();
      st.skipUntil[myUid()] = now + 15000;
      if(st.open) enterLobby();
      return;
    }
  }
  /* 라운드 */
  if(st.screen === 'round'){
    updateRoundDom(roundEl());
    if(st.screen !== 'round') return;   // endRoundLocal may have switched to memo
  }
  /* 비밀 메모 */
  if(st.screen === 'memo'){
    const remain = Math.max(0, (sess.memoDeadline - now) / 1000);
    const cd = $('dtMemoCd'); if(cd) cd.textContent = String(Math.ceil(remain));
    if(remain <= 0) saveMemoAndClose(true);
    hostTick(now);
    return;
  }
  /* 최종 선택 */
  if(st.screen === 'final' && sess.phase === 'final'){
    const remain = Math.max(0, (sess.voteDeadline - now) / 1000);
    const cd = $('dtFinalCd'); if(cd) cd.textContent = mmss(remain);
    if(remain <= 0 && !sess.voted) submitVote(null);
    hostTick(now);
    return;
  }
  /* 호스트 승계 */
  if(sess.pendingTakeover && now >= sess.takeoverAt){
    if(sess.newHost === myUid() && sess.host !== myUid()) doTakeover();
  }
  if(sess.phase === 'joining') ensureHost(now);
  hostTick(now);
}
/* 지정 호스트가 방에 없으면(유실 등) 방에 들어온 남은 사람 중 uid 최소가 인수 */
function updateAfterTick(now){
  const a = st.after; if(!a) return;
  if(now >= a.exp){ expireAfter(); return; }
  if(now - (update._afterT || 0) > 500){ update._afterT = now; updateAfterDom(); }
  if(a.joined && now - (a.trackAt || 0) > 5000){ a.trackAt = now; afterTrack(); }
}
function ensureHost(now){
  if(!sess || sess.host === myUid()) return;
  if(sess.profiles[sess.host] || sess.roomRaw[sess.host]) return;
  if(now - (sess.joinedAt || now) < 1200) return;
  const present = sess.members.map(m=>m.uid).filter(u => u === myUid() || sess.profiles[u] || sess.roomRaw[u]).sort();
  if(present.length && present[0] === myUid()) doTakeover();
}
function fastCleanupRoom(){
  if(!sess) return;
  for(const uid in sess.ballotJoined) sock.leave(ballotTopicOf(sess.roomId, uid));
  sess = st.sess = null; hideScene();
}
function hostTick(now){
  if(!sess) return;
  if(sess.host !== myUid()) return;
  if(sess.phase === 'joining' && !sess.rosterSent){
    if(!sess.joined) return;
    // room_open 재방송(1.8초 이후에도 로스터 미확정이면 700ms 마다) — 로비 브로드캐스트 유실된 후보도 합류
    if(sess.openPayload && now - (sess.joinedAt || now) > 800 && now - (sess.lastOpenBc || 0) > 500 && sock.topics[LOBBY]){
      sess.lastOpenBc = now; sock.send(LOBBY, 'room_open', sess.openPayload);
    }
    const ids = sess.members.map(m=>m.uid);
    const all = ids.every(id=>!!sess.profiles[id]);
    if(all){ sendRoster(); return; }
    if(now - (sess.joinedAt || now) > 7000){
      const missing = ids.filter(id=>!sess.profiles[id]);
      abortRoom(missing);
    }
    return;
  }
  if(sess.phase === 'readycheck' && sess.rosterSent){
    const goneIds = sess.members.filter(m=>sess.gone[m.uid]).map(m=>m.uid);
    if(goneIds.length){ abortRoom(goneIds); return; }
    const missing = sess.members.filter(m=>!sess.gone[m.uid] && !sess.acks[m.uid]).map(m=>m.uid);
    if(missing.length === 0 && sess.acks[myUid()]){ hostStartRound(0); return; }
    if(now >= sess.ackDeadline) abortRoom(missing);
    return;
  }
  if(sess.phase === 'round'){
    const el = (now - sess.startTs) / 1000;
    if(el >= DT.roundSec && !sess.hostAdvance){ sess.hostAdvance = {at: now + DT.memoSec * 1000, r: sess.r}; }
    if(sess.hostAdvance && now >= sess.hostAdvance.at){
      const ha = sess.hostAdvance; sess.hostAdvance = null;
      if(ha.r < DT.rounds - 1) hostStartRound(ha.r + 1);
      else hostOpenVote();
    }
    return;
  }
  if(sess.phase === 'final' && !sess.voteFinalized){
    if(now >= sess.voteDeadline) finalizeVote();
    return;
  }
}
function hostOpenVote(){
  if(!sess) return;
  const deadline = Date.now() + DT.voteSec * 1000;
  const by = {};
  for(const m of sess.members) if(m && m.uid) by[m.uid] = ballotTopicOf(sess.roomId, m.uid);
  sock.send(sess.roomTopic, 'vote_open', {epoch: sess.epoch, deadline: deadline, ballotTopicByUid: by});
  startFinal({deadline: deadline, ballotTopicByUid: by});
}
function doTakeover(){
  if(!sess) return;
  sess.host = myUid(); sess.epoch = (sess.epoch || 1) + 1; sess.pendingTakeover = false;
  for(const m of sess.members) joinBallot(m.uid);
  sock.send(sess.roomTopic, 'host_takeover', {epoch: sess.epoch, host: myUid(), snapshot: {r: sess.r, startTs: sess.startTs, phase: sess.phase}});
  if(sess.phase === 'final' && !sess.voteFinalized){
    sock.send(sess.roomTopic, 'vote_req', {epoch: sess.epoch, deadline: sess.voteDeadline || (Date.now() + DT.voteSec * 1000)});
  }
  toast('👑 새 호스트가 됐어요', '', 1800);
}
function render(dt, t){
  if(!st.open) return;
  if(st.screen === 'wardrobe'){
    /* v42 — 👗 실시간 3D 라이브 피팅룸 (와인바 라운지 배경 위 실시간 아바타) */
    if(FIT.open && FIT.from === 'dating'){ wineFitRender(dt, t); }
    return;
  }
  /* v31 P3 — 🍷 3D 와인바 라운지 (대기실) */
  if(st.screen === 'waitroom'){
    if(LB.active && LB.built && LB.renderer){
      LB.renderer.toneMappingExposure = 1.02;
      LB.renderer.render(LB.scene, LB.cam);
    }
    return;
  }
  if(!SC.built) return;
  if(st.screen === 'round' || st.screen === 'memo' || st.screen === 'final' || st.screen === 'result' || st.screen === 'waiting'){
    if(!SC.renderer) return;
    updateScene(dt, t);
    SC.renderer.toneMappingExposure = 1.02;   // v31 P1 — 따뜻하고 화사한 카페 노출(과노출 방지)
    SC.renderer.render(SC.scene, SC.cam);
  }
}

/* ====================================================================
 *  열기 / 닫기
 * ==================================================================== */
function open(){
  const G = SR.G || {};
  if(G.delivery || G.call){
    toast('🛵 배달을 마치고 들어와 주세요! (도중에 나가면 상대가 빈 의자가 돼요)', 'warn', 2800);
    return;
  }
  ensureDom();
  if(st.open) return;
  st.open = true;
  if(G.speed) G.speed = 0;
  try{ if(SR.debug && SR.debug.input){ SR.debug.input.accel = false; SR.debug.input.brake = false; } }catch(e){}
  wrap.classList.remove('hidden'); wrap.setAttribute('aria-hidden', 'false');
  document.body.classList.add('dt-open');
  st.ageOk = ageOk();
  if(!st.ageOk || !termsOk()){ showGate(); return; }
  if(!profileComplete()){ showProfile(); return; }
  if(activeMatches().length){ showMatches(); return; }
  enterLobby();
}
function closeDating(){
  if(!wrap) { st.open = false; return; }
  clearTimeout(st.openTimer); st.openTimer = null;
  st.adTest = null;
  if(isAdminPreview()) adminCleanup();
  cleanupRoom();
  if(st.after){ leaveAfterTopic(); st.after = null; }
  sock.leave(LOBBY);
  sock.disconnect();
  st.inLobby = false; st.open = false; st.screen = 'idle';
  if(st.wd) st.wd.from = '';
  LB.active = false; lbStopInput();
  wrap.classList.add('hidden'); wrap.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('dt-open', 'dt-gemshop');
  closeModal();
  hideScene();
  st.lobbyRaw = {}; st.lobbyNorm = {}; st.lobbyWaves = [];
  try{ if(SR.debug && SR.debug.updateHUD) SR.debug.updateHUD(); }catch(e){}
}
function isOpen(){ return !!(wrap && !wrap.classList.contains('hidden') && st.open); }

/* ---------- 초기화 ---------- */
loadP();
loadW();
loadAV();
gemPrevBal = wBal();   // v72 — 첫 잔액 변화에서도 팝 애니메이션이 뜨도록 기준 잔액 초기화
st.profile = P.profile;
st.gateStep = 0;

/* ---------- 공개 ---------- */
SR.Dating = {
  open: open,
  close: closeDating,
  isOpen: isOpen,
  update: update,
  render: render,
  state: st,
  get sess(){ return sess; },
  DT: DT,
  wallet: ()=>W,
  gems: ()=>wBal(),                       // v61 — 메인 공용 지갑(G.gems) 잔액 · 단일 원천
  syncWallet: ()=>{ try{ updateWalletBadges(); }catch(e){} },   // SR.gems.spend/add/sync → 소개팅·피팅룸 배지 즉시 동기화
  maskContact: maskContact,
  profileComplete: profileComplete,
  publicProfile: publicProfile,
  myStats: myStats,
  myWire: myWire,
  applyReward: applyReward,
  /* v31 P4 — 고퀄 아바타 17종 · 꾸미기/옷장 */
  avatar: ()=>AV,
  avatarId: ()=>myAvatarId(),
  openWardrobe: (from)=>showWardrobe(from || 'lobby'),
  applyAvatar: ()=>{ try{ applyMyAvatar(); }catch(e){} },
  closeWardrobe: ()=>fitClose(),
  /* v31 P3 — 🍷 3D 와인바 라운지 · v31 P4 아바타 교체 슬롯 */
  setAvatarImage: setAvatarImage,
  lounge: { state: LB, setAvatarImage: setAvatarImage, config: LBCFG, reacts: LBCFG.reacts },
  debug: {
    lounge: ()=>LB,
    lbPos: ()=>({x:LB.pos.x, z:LB.pos.z, rot:LB.pos.rot, moving:LB.moving, active:LB.active, built:LB.built}),
    lbRemotes: ()=>Array.from(LB.remotes.values()).map(r=>({uid:r.uid, nick:r.nick, g:r.g, x:+r.x.toFixed(2), z:+r.z.toFixed(2), tx:r.tx, tz:r.tz, rot:+r.rot.toFixed(2), hasRoot:!!r.root, hasAvatar:!!r.avatarSprite})),
    lbBubbles: ()=>Array.from(document.querySelectorAll('#dtLbLabels .dt-lb-bub.on')).map(e=>e.textContent.trim()),
    lbReact: lbDoReact,
    lbSay: lbDoSay,
    lbResetPos: lbResetPos,
    lbSetPos: (x, z, rot)=>{ LB.pos.x = Number(x) || 0; LB.pos.z = Number(z) || 0; if(rot != null) LB.pos.rot = Number(rot) || 0; LB._sentX = null; LB._sentZ = null; LB._sentRot = null; LB.forceSend = true; lbSnapCam(); },
    lbCalls: ()=>{ try{ return SR.debug.renderer.info.render.calls; }catch(e){ return -1; } },
    lbSetKey: (code, down)=>{ if(down) LB.keys[code] = true; else delete LB.keys[code]; },
    storage: ()=>P,
    saveP: saveP,
    /* v31 P4 — 아바타 · 옷장 */
    avatar: ()=>({ owned: AV.owned.slice(), equipped: { f: AV.equipped.f, m: AV.equipped.m }, myId: myAvatarId() }),
    wd: ()=>wdState(),
    wdLegacy: { action: wdAction, confirm: openWdBuyConfirm, broke: openWdBroke, buy: doWdBuy, equip: wdEquip },   // v61 QA — 레거시 옷장 구매 경로(공용 지갑 전환 실측)
    wdItems: ()=>avShopItems(),
    avDims: (g, targetH)=>avSpriteDims(g === 'f' ? 'f' : 'm', targetH || LB_AV_H),
    lbAvatar: (uid)=>{ const id = uid || myUid(); const r = LB.remotes.get(id); const ent = (LB.me && LB.me.uid === id) ? LB.me : r; const sp = ent && ent.avatarSprite; const mp = sp && sp.material && sp.material.map; return { uid:id, hasSprite:!!sp, url: sp ? (LB.avatars[id] || '') : '', scale: sp ? [sp.scale.x, sp.scale.y] : null, pos: sp ? [sp.position.x, sp.position.y, sp.position.z] : null, labelY: ent ? (ent.labelY || 0) : 0, hasMap: !!mp, tex: (mp && mp.image) ? [mp.image.width, mp.image.height] : null, opacity: sp ? sp.material.opacity : 0, avId: LB.avatarIds[id] || '' }; },
    /* v41 — 3D GLB 아바타 상태(라운지·1:1) + QA용 데모 원격 아바타 1명 추가 */
    av3dump: (inst)=>{ if(!inst) return null; let tris = 0; if(inst.mesh){ inst.mesh.traverse(o=>{ if(o.isMesh && o.geometry){ const gm = o.geometry; tris += gm.index ? Math.floor(gm.index.count/3) : Math.floor((gm.attributes.position ? gm.attributes.position.count : 0)/3); } }); }
      let fwd = null, wp = null; try{ if(inst.mesh){ const q = new THREE.Quaternion(), v = new THREE.Vector3(); inst.mesh.updateWorldMatrix(true, false); inst.mesh.getWorldQuaternion(q); v.set(0,0,1).applyQuaternion(q); const l = Math.hypot(v.x, v.z) || 1; fwd = [+(v.x/l).toFixed(3), +v.y.toFixed(3), +(v.z/l).toFixed(3)]; const w = new THREE.Vector3().setFromMatrixPosition(inst.mesh.matrixWorld); wp = [+w.x.toFixed(2), +w.y.toFixed(2), +w.z.toFixed(2)]; } }catch(e){}
      return { ready:!!inst.ready, failed:!!inst.failed, g:inst.g, h:inst.h, visible:!!inst.group.visible, want:!!inst.visibleWant, hasMesh:!!inst.mesh, spriteVisible: inst.sprite ? !!inst.sprite.visible : null, scale: inst.mesh ? [+inst.mesh.scale.x.toFixed(3), +inst.mesh.scale.y.toFixed(3), +inst.mesh.scale.z.toFixed(3)] : null, tris:tris, fwd:fwd, worldPos:wp, motion: inst.motion || '', anim: (window.SR && SR.Avatar3D && SR.Avatar3D.motionInfo) ? SR.Avatar3D.motionInfo(inst) : null }; },
    lbBone: (uid)=>{ const id = uid || myUid(); const ent = (LB.me && LB.me.uid === id) ? LB.me : LB.remotes.get(id); return (ent && window.SR && SR.Avatar3D) ? SR.Avatar3D.boneInfo(ent.avatar3d) : null; },
    lbAvatar3d: (uid)=>{ const id = uid || myUid(); const ent = (LB.me && LB.me.uid === id) ? LB.me : LB.remotes.get(id); return ent ? SR.Dating.debug.av3dump(ent.avatar3d) : null; },
    lbDemo: (g, avId, x, z, rot, nick)=>{ if(!LB.built || !window.SR || !SR.Avatar3D) return null; g = g === 'f' ? 'f' : 'm'; const uid = 'demo-' + g;
      let r = LB.remotes.get(uid);
      if(!r){ r = { uid:uid, isMe:false, demo:true, root:null, sig:'', nick: nick || (g === 'f' ? '서아' : '민수'), g:g, x:Number(x)||0, z:Number(z)||0, rot:Number(rot)||0, tx:Number(x)||0, tz:Number(z)||0, trot:Number(rot)||0, moving:0, bob:0, labelEl:null, bubEl:null, bubIcoEl:null, bubTxEl:null, bubUntil:0, avatarSprite:null }; LB.remotes.set(uid, r); }
      r.x = r.tx = Number(x) || 0; r.z = r.tz = Number(z) || 0; r.rot = r.trot = Number(rot) || 0;
      lbSetChar(r, lbLookFor(uid, g), g);
      lbSetAvatarId(uid, avId || avDefaultId(g));
      return SR.Dating.debug.av3dump(r.avatar3d); },
    lbDemoClear: ()=>{ for(const [uid, r] of Array.from(LB.remotes.entries())){ if(!r.demo) continue; if(r.root){ try{ LB.scene.remove(r.root); }catch(e){} if(r.avatar3d && window.SR && SR.Avatar3D){ try{ SR.Avatar3D.dispose(r.avatar3d); }catch(e){} r.avatar3d = null; } lbDispose(r.root); } if(r.labelEl && r.labelEl.parentNode) r.labelEl.parentNode.removeChild(r.labelEl); LB.remotes.delete(uid); } return true; },
    lbAvatars: ()=>Array.from(LB.remotes.values()).map(r=>({ uid:r.uid, avId:LB.avatarIds[r.uid] || '', hasSprite:!!r.avatarSprite, hasMap:!!(r.avatarSprite && r.avatarSprite.material && r.avatarSprite.material.map) })),
    scAvatar: (which)=>{ const ent = which === 'opp' ? SC.opp : SC.me; const sp = ent && ent.avatarSprite; const mp = sp && sp.material && sp.material.map; return { hasSprite:!!sp, avId: ent ? ent.avId : '', scale: sp ? [sp.scale.x, sp.scale.y] : null, hasMap:!!mp, tex: (mp && mp.image) ? [mp.image.width, mp.image.height] : null, opacity: sp ? sp.material.opacity : 0 }; },
    scAvatar3d: (which)=>{ const ent = which === 'opp' ? SC.opp : SC.me; return ent ? SR.Dating.debug.av3dump(ent.avatar3d) : null; },
    scBone: (which)=>{ const ent = which === 'opp' ? SC.opp : SC.me; return (ent && window.SR && SR.Avatar3D) ? SR.Avatar3D.boneInfo(ent.avatar3d) : null; },
    /* v86 QA 훅 — 1:1 카페 테이블 상대 프로필의 avatarId 를 바꾸고 applyOppLook 재적용(의상 GLB 스왑 실측용) */
    scSetOpp: (avId)=>{ if(!sess || !sess.oppUid || !sess.profiles[sess.oppUid]) return null; const pr = Object.assign({}, sess.profiles[sess.oppUid], { avatarId: avId || '' }); sess.profiles[sess.oppUid] = pr; applyOppLook(pr); return { avId: SC.opp.avId, g: (pr.gender === 'f' ? 'f' : 'm') }; },
    avReset: ()=>{ try{ delete localStorage['sr3d.avatar']; }catch(e){} Object.assign(AV, avNorm(null)); saveAV(); },
    avGrant: (n)=>{ const v = wSet(n, 'debug_avGrant'); if(st.screen === 'wardrobe') updateWardrobeDom(); return v; },
    reloadP: ()=>{ loadP(); st.profile = P.profile; },
    lobbyMembers: lobbyMembers,
    waitMembers: waitMembers,
    lobbyNorm: ()=>st.lobbyNorm,
    sess: ()=>sess,
    scene: ()=>SC,
    socket: ()=>({ready:sock.ready, ws:sock.ws?sock.ws.readyState:-1, topics:Object.keys(sock.topics).map(t=>({t:t, len:t.length, st:sock.topics[t].state}))}),
    lobbyRaw: ()=>st.lobbyRaw,
    setProfile: (patch)=>{ Object.assign(P.profile, patch || {}); if(!P.profile.nick) P.profile.nick = myNick(); saveP(); st.profile = P.profile; },
    skipGate: ()=>{ setAgeOk(true); st.ageOk = true; },
    showScreen: (n)=>{ if(n === 'lobby') enterLobby(); else if(n === 'profile') showProfile(); else if(n === 'gate') showGate(); },
    forceLeave: ()=>{ cleanupRoom(); },
    joinLobbyNow: ()=>{ if(st.open) { if(st.inLobby) { sock.leave(LOBBY); } enterLobby(); } },
    /* v31 P2 — 공용 지갑 · 선물 · 연장 · 관리자 미리보기 (v61 — G.gems 단일화) */
    matchesDump: ()=>({ active: activeMatches().map(m=>({uid:m.uid, nick:m.nick, exp:m.exp, left:m.exp - Date.now()})), past: expiredMatches().map(m=>({uid:m.uid, nick:m.nick, exp:m.exp})), pastOpen: matchesPastOpen, raw: (P.matches || []).length }),   // v62 QA — 활성/지난 매칭 분리 확인
    cleanPast: cleanPastMatches,   // v62 QA — 지난 매칭 안전 정리(활성 보호)
    delPast: removePastMatch,      // v70 QA — 지난 매칭 개별 삭제(만료 1건 · 활성 보호)
    openPastChat: openPastChat,     // v76 QA — 지난 매칭 읽기 전용 대화 보관 모달
    copyPastChat: copyPastChat,     // v76 QA — 지난 대화 복사(clipboard → textarea 폴백 → 실패 토스트)
    pastChatText: (uid)=>{ const m = expiredMatches().find(x=> x.uid === uid); return m ? pastChatText(m) : ''; },
    pastMsgs: (uid)=>{ const m = expiredMatches().find(x=> x.uid === uid); return m ? matchMsgsOf(m) : []; },
    wallet: ()=>W,
    saveW: saveW,
    walletAdd: (n)=>{ const v = Number(n) || 0; const cur = v < 0 ? (wSpend(-v, 'debug_walletAdd') ? wBal() : wBal()) : wAdd(v, 'debug_walletAdd'); return cur; },
    gemFlash: ()=>gemPending,   // v72 QA — 마지막 잔액 변화 피드백 {delta, at, reason}
    adGauge: adGaugeHtml,       // v73 QA — 광고 게이지 HTML
    adGaugeInfo: adGaugeInfo,
    cancelAdTest: cancelAdTest,
    openAdTest: (ret)=>openAdTestModal(ret || 'wallet'),
    openWallet: openWalletSheet,
    modalStack: dtModalStackView,   // v74 QA — 모달 스택 [{key,label}] · 최상단 1개 Esc 닫기 검증
    modalTop: dtModalTopKey,
    modalPop: dtModalPop,
    modalSync: dtModalSyncDynamic,  // v75 QA — 복원 시 잔액·광고 게이지 최신 동기화
    lbSayOpen: lbOpenSaySheet,      // v75 QA — 와인바 라운지 한마디 시트
    lbSayClose: lbCloseSaySheet,
    openGift: openGiftSheet,
    openExtend: openExtendSheet,
    openReport: openReportModal,
    openMore: openMoreModal,
    doExtend: doExtend,
    adoptExtend: adoptExtend,
    afterTrack: ()=>{ afterTrack(); },
    giftById: giftById,
    canExtendNow: ()=>canExtendNow(st.after),
    admin: ()=>st.admin,
    isAdminPreview: isAdminPreview,
    adminOpenMenu: adminOpenMenu,
    adminStartRoundPreview: adminStartRoundPreview,
    adminToResult: adminToResult,
    adminExit: adminExit,
    enterWaitroom: ()=>{ enterWaitroom(); },
    openLoungeMore: openLoungeMore
  }
};
if(SR.debug) SR.debug.dating = SR.Dating;

/* v42 — 👗 실시간 3D 라이브 피팅룸 공개 API (게임 메뉴 · 신명백화점 매대 · 소개팅 로비/대기실 공통) */
SR.Fit = {
  open: (from)=>fitOpen(from || 'game'),
  close: ()=>fitClose(),
  isOpen: ()=>!!FIT.open,
  state: FIT,
  faces: FIT_FACES,
  faceList: (g)=>fitFacesFor(g),
  faceOf: (g)=>faceFor(g),
  facePatchUrl: facePatchUrl,
  faceLipsUrl: faceLipsUrl,
  facePatchVals: facePatchVals,
  fitTintCss: fitTintCss,
  faceCal: fitFaceCal,
  hydrateFaceComps: hydrateFaceComps,
  debug: fitDebug
};
if(SR.debug) SR.debug.fit = fitDebug;

/* v74 — ♿ Esc 모달 스택 닫기 · v75 — 피팅룸 #fitModal · 라운지 한마디 시트까지 통일
   · 소개팅 UI(ensureDom)를 한 번도 열지 않은 게임·백화점 피팅룸에서도 #fitModal Esc 가 동작하도록 모듈 로드 시 capture 리스너 등록 */
window.addEventListener('keydown', dtOnKeyDown, true);

})();
