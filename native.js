/* ===== native.js — Capacitor 네이티브 브리지 (로컬 알림 · 햅틱 · 풀스크린 · 뒤로가기 · 스플래시) =====
   Google Play "단순 웹 래퍼" 반려 방지를 위한 실제 네이티브 기능
   1) @capacitor/local-notifications
      - 출석 체크 리마인드: 매일 20:00 반복 로컬 알림
      - 장거리 배달 보상 대기: 매일 12:30 반복 로컬 알림
      - Android 알림 채널(seoul_rider_alerts) 생성 · 권한 요청 · 예약/취소
   2) @capacitor/haptics
      - SR.Native.haptic(ms): 네이티브에선 Haptics.impact(진짜 촉각 피드백), 웹에선 navigator.vibrate 폴백
   3) @capacitor/status-bar (v12)
      - 다크 오버레이 + DARK 아이콘 + hide() 로 네이티브 풀스크린 몰입 모드 (앱 전환 후 복귀 시 재적용)
   4) @capacitor/app (v12)
      - Android 하드웨어 뒤로가기(backButton): 열린 최상단 시트/모달을 먼저 닫고,
        아무것도 없을 때만 첫 1회 "한 번 더 누르면 종료돼요" 토스트 → 2초 내 두 번째 누름 시 App.exitApp()
   5) 브랜드 스플래시(v12) · 웹 흔적 제거(v12)
      - #splash 오버레이를 0.5~1.2초 뒤 페이드아웃(오류 시에도 2.5초 후 강제 제거)
      - contextmenu / dragstart 차단(입력칸 제외)

   - 웹(GitHub Pages · 브라우저) 환경에는 window.Capacitor 가 없으므로 모든 기능이 조용히 폴백한다.
     (콘솔 오류 0 — 미지원 환경에서 reject 되는 Promise 를 만들지 않는다.)
   - Capacitor 네이티브 브리지는 window.Capacitor.PluginHeaders 로 설치된 플러그인 목록을,
     window.Capacitor.nativePromise(plugin, method, options) / nativeCallback / addListener 로 네이티브 호출을 제공한다.
     (플러그인 JS 번들 없이 동작하도록 모든 경로를 지원한다.)
   - 알림은 기기 내부에서만 예약·표시되는 로컬 알림이며, 서버로 어떤 데이터도 전송하지 않는다.
*/
(function(){
'use strict';
const SR = window.SR = window.SR || {};

const KEY_ALERTS = 'notifyAlerts';          // localStorage: sr3d.notifyAlerts
const CHANNEL_ID = 'seoul_rider_alerts';    // Android 알림 채널 ID
const ID_ATTEND = 2001;                     // 출석 체크 리마인드
const ID_LONG_REWARD = 2002;                // 장거리 배달 보상 대기
const NOTIFY_IDS = [ID_ATTEND, ID_LONG_REWARD];

/* ---------- 저장소 (util.js SR.store 우선, 없으면 localStorage 직접) ---------- */
function storeGet(k, def){
  try{ if(SR.store && typeof SR.store.get === 'function') return SR.store.get(k, def); }catch(e){}
  try{ const v = localStorage.getItem('sr3d.' + k); return v == null ? def : JSON.parse(v); }catch(e){ return def; }
}
function storeSet(k, v){
  try{ if(SR.store && typeof SR.store.set === 'function'){ SR.store.set(k, v); return; } }catch(e){}
  try{ localStorage.setItem('sr3d.' + k, JSON.stringify(v)); }catch(e){}
}

/* ---------- Capacitor 브리지 감지 ---------- */
function bridge(){
  try{ return (typeof window !== 'undefined' && window.Capacitor) || null; }catch(e){ return null; }
}
function platform(){
  try{
    const C = bridge(); if(!C) return 'web';
    if(typeof C.getPlatform === 'function'){ const p = C.getPlatform(); if(p) return String(p); }
    if(C.isNativePlatform && C.isNativePlatform()) return 'android';
  }catch(e){}
  return 'web';
}
function isNative(){ const p = platform(); return p === 'android' || p === 'ios'; }
function hasPlugin(name){
  const C = bridge(); if(!C || !isNative()) return false;
  try{
    if(Array.isArray(C.PluginHeaders)) return C.PluginHeaders.some(h => !!(h && h.name === name));
    if(C.Plugins && C.Plugins[name]) return true;
    if(typeof C.isPluginAvailable === 'function') return !!C.isPluginAvailable(name);
  }catch(e){}
  return false;
}
function callPlugin(name, method, options){
  return new Promise((resolve, reject)=>{
    try{
      const C = bridge(); if(!C){ reject(new Error('no-capacitor')); return; }
      const P = C.Plugins && C.Plugins[name];
      if(P && typeof P[method] === 'function'){ resolve(P[method](options == null ? {} : options)); return; }
      if(typeof C.nativePromise === 'function'){ resolve(C.nativePromise(name, method, options == null ? {} : options)); return; }
      reject(new Error('no-bridge'));
    }catch(e){ reject(e); }
  });
}

/* ---------- @capacitor/haptics ---------- */
function haptic(ms){
  const dur = Math.max(1, Number(ms) || 15);
  if(isNative() && hasPlugin('Haptics')){
    const style = dur >= 60 ? 'HEAVY' : dur >= 25 ? 'MEDIUM' : 'LIGHT';
    callPlugin('Haptics', 'impact', { style }).catch(()=>{});
    return true;
  }
  try{ if(typeof navigator !== 'undefined' && navigator.vibrate){ navigator.vibrate(dur); return true; } }catch(e){}
  return false;
}

/* ---------- @capacitor/local-notifications ---------- */
function alertSupported(){ return isNative() && hasPlugin('LocalNotifications'); }
function alertsEnabled(){ return storeGet(KEY_ALERTS, false) === true; }

function buildAlerts(){
  return [
    {
      id: ID_ATTEND,
      title: '📅 출석 체크 리마인드',
      body: '오늘 출석 아직이에요! 7일 출석 보상과 시즌 한정 스킨을 받아가세요.',
      largeBody: '서울 배달 라이더 3D — 오늘의 출석 보상이 기다리고 있어요. 매일 출석하면 현금 · 💎 다이아 · 시즌 스킨을 받을 수 있어요.',
      summaryText: '출석 체크',
      schedule: { on: { hour: 20, minute: 0 }, repeats: true, allowWhileIdle: true },
      channelId: CHANNEL_ID,
      autoCancel: true,
      iconColor: '#5ce1e6',
      extra: { kind: 'attend', screen: 'attend' }
    },
    {
      id: ID_LONG_REWARD,
      title: '🛵 장거리 배달 보상 대기',
      body: '장거리 고수익 배달 콜이 기다리고 있어요! 접속해서 오늘의 보상을 확인해 보세요.',
      largeBody: '서울 배달 라이더 3D — 성수 · 홍대 · 강남까지 달리는 장거리 고수익 콜과 보상이 대기 중이에요.',
      summaryText: '장거리 배달 보상',
      schedule: { on: { hour: 12, minute: 30 }, repeats: true, allowWhileIdle: true },
      channelId: CHANNEL_ID,
      autoCancel: true,
      iconColor: '#ffd166',
      extra: { kind: 'longReward', screen: 'deliver' }
    }
  ];
}

/* Android 알림 채널 생성 (Android 에서만 동작) */
function ensureChannel(){
  if(platform() !== 'android') return Promise.resolve(true);
  return callPlugin('LocalNotifications', 'createChannel', {
    id: CHANNEL_ID,
    name: '출석·보상 알림',
    description: '출석 체크와 장거리 배달 보상 리마인드 (기기 내 로컬 알림)',
    importance: 4,
    visibility: 1,
    vibration: true,
    lights: true,
    lightColor: '#5ce1e6'
  }).then(()=>true).catch(()=>false);
}

function cancelAlerts(){
  if(!isNative() || !hasPlugin('LocalNotifications')) return Promise.resolve(false);
  return callPlugin('LocalNotifications', 'cancel', { notifications: NOTIFY_IDS.map(id => ({ id })) })
    .then(()=>true).catch(()=>false);
}

function enableAlerts(){
  if(!alertSupported()){
    return Promise.resolve({ ok: false, enabled: false, reason: isNative() ? 'unsupported' : 'web' });
  }
  return callPlugin('LocalNotifications', 'checkPermissions', {})
    .then(perm => {
      if(perm && perm.display === 'granted') return perm;
      return callPlugin('LocalNotifications', 'requestPermissions', {});
    })
    .then(perm => {
      if(!perm || perm.display !== 'granted'){
        storeSet(KEY_ALERTS, false);
        return { ok: false, enabled: false, reason: 'denied' };
      }
      return ensureChannel().then(chOk => {
        const list = buildAlerts();
        if(!chOk) list.forEach(n => { delete n.channelId; });   // 채널 생성 실패 시 기본 채널 사용
        return callPlugin('LocalNotifications', 'schedule', { notifications: list });
      }).then(()=>{
        storeSet(KEY_ALERTS, true);
        return { ok: true, enabled: true, reason: 'on' };
      });
    })
    .catch(err => ({ ok: false, enabled: false, reason: 'error', error: String((err && err.message) || err) }));
}

function disableAlerts(){
  storeSet(KEY_ALERTS, false);
  return cancelAlerts().then(() => ({ ok: true, enabled: false, reason: 'off' }));
}

function toggleAlerts(){
  if(!alertSupported()){
    return Promise.resolve({ ok: false, enabled: false, reason: isNative() ? 'unsupported' : 'web' });
  }
  if(alertsEnabled()) return disableAlerts();
  return enableAlerts();
}

/* 앱 시작 시: 설정이 켜져 있으면 권한 확인 후 다시 예약, 꺼져 있으면 남은 예약 정리 */
function syncAlerts(){
  if(!isNative() || !hasPlugin('LocalNotifications')) return Promise.resolve(false);
  if(!alertsEnabled()) return cancelAlerts().then(()=>false);
  return callPlugin('LocalNotifications', 'checkPermissions', {})
    .then(perm => {
      if(!perm || perm.display !== 'granted'){
        storeSet(KEY_ALERTS, false);
        return false;
      }
      return ensureChannel().then(chOk => {
        const list = buildAlerts();
        if(!chOk) list.forEach(n => { delete n.channelId; });
        return callPlugin('LocalNotifications', 'schedule', { notifications: list });
      }).then(()=>true);
    })
    .catch(()=>false);
}

/* =====================================================================
   v12 — 네이티브 앱 감성 폴리싱
   · @capacitor/status-bar : 다크 오버레이 + 상태바 숨김(몰입 풀스크린)
   · @capacitor/app        : Android 하드웨어 뒤로가기 (시트부터 닫기 → 2초 내 두 번이면 종료)
   · 웹 흔적 제거          : contextmenu / dragstart 차단 (입력칸 제외)
   · 브랜드 스플래시       : #splash 를 0.5~1.2초 후 페이드아웃, 오류 시 2.5초 강제 제거
   ===================================================================== */
const BACK_TOAST = '한 번 더 누르면 종료돼요';
const BACK_EXIT_WINDOW = 2000;
let backListener = null, backRegistered = false, backMode = 'none';
let backArmedUntil = 0, lastExitAt = 0;
let statusBarApplied = false;
let splashHide = null, splashState = 'pending', splashT0 = 0, splashFadeAt = 0, splashRemovedAt = 0;

function byId(id){ try{ return document.getElementById(id); }catch(e){ return null; } }
function isVisible(id){ const el = byId(id); return !!(el && !el.classList.contains('hidden')); }
function clickId(id){ const el = byId(id); if(el && typeof el.click === 'function'){ try{ el.click(); return true; }catch(e){} } return false; }
function uiToast(msg, ms){
  try{ if(SR.GameAPI && typeof SR.GameAPI.toast === 'function'){ SR.GameAPI.toast(msg, null, ms); return true; } }catch(e){}
  try{ if(SR.debug && typeof SR.debug.toast === 'function'){ SR.debug.toast(msg, null, ms); return true; } }catch(e){}
  return false;
}

/* ---------- @capacitor/status-bar : 풀스크린 몰입 모드 ---------- */
function applyStatusBar(){
  if(!isNative() || !hasPlugin('StatusBar')) return Promise.resolve(false);
  return callPlugin('StatusBar', 'setOverlaysWebView', { overlay: true })
    .then(()=>callPlugin('StatusBar', 'setStyle', { style: 'DARK' }))
    .then(()=>callPlugin('StatusBar', 'hide', {}))
    .then(()=>{ statusBarApplied = true; return true; })
    .catch(()=>false);
}

/* ---------- Android 하드웨어 뒤로가기 ---------- */
function closeTopOverlay(){
  // 1) 채팅 이용 규칙 모달 (채팅 서랍 위에 겹친 최상단)
  if(isVisible('chatTerms')){ clickId('chatTermsDecline'); return 'chatTerms'; }
  // 2) 실시간 채팅 서랍
  if(isVisible('chatWrap')){
    try{ if(SR.Chat && typeof SR.Chat.close === 'function'){ SR.Chat.close(); return 'chat'; } }catch(e){}
    clickId('chatClose'); return 'chat';
  }
  // 3) 오락실 미니게임
  if(isVisible('mgWrap')){
    try{ if(SR.MG && typeof SR.MG.close === 'function'){ SR.MG.close(); return 'arcade'; } }catch(e){}
    clickId('mgClose'); return 'arcade';
  }
  // 4) 개인정보처리방침 · 데이터 삭제 안내 모달
  if(isVisible('privacyWrap')){
    try{ if(SR.GameAPI && typeof SR.GameAPI.closePrivacyModal === 'function'){ SR.GameAPI.closePrivacyModal(); return 'privacy'; } }catch(e){}
    clickId('privacyClose'); return 'privacy';
  }
  // 5) 바텀시트 (설정 · 상점 · 차고 · 보관함 · 출석 · 퀘스트 · 길 안내 등)
  if(isVisible('sheetWrap')){
    try{ if(SR.GameAPI && typeof SR.GameAPI.closeSheet === 'function'){ SR.GameAPI.closeSheet(); return 'sheet'; } }catch(e){}
    clickId('sheetClose'); return 'sheet';
  }
  // 6) 테스트 광고 모달 (보상형 → 전면)
  if(isVisible('adRewardModal')){ clickId('adRewardClose'); return 'adReward'; }
  if(isVisible('adInterstitial')){ clickId('adInterSkip'); return 'adInterstitial'; }
  return null;
}
function exitApp(){
  lastExitAt = Date.now();
  if(isNative() && hasPlugin('App')){
    return callPlugin('App', 'exitApp', {}).then(()=>true).catch(()=>false);
  }
  try{ window.dispatchEvent(new CustomEvent('sr3d:exit-request')); }catch(e){}
  return Promise.resolve(false);
}
function handleBack(){
  const closed = closeTopOverlay();
  if(closed){
    backArmedUntil = 0;
    return { action: 'closed', target: closed, exit: false };
  }
  const now = Date.now();
  if(now <= backArmedUntil){
    backArmedUntil = 0;
    exitApp();
    return { action: 'exit', target: null, exit: true, message: BACK_TOAST };
  }
  backArmedUntil = now + BACK_EXIT_WINDOW;
  uiToast(BACK_TOAST, BACK_EXIT_WINDOW);
  return { action: 'toast', target: null, exit: false, message: BACK_TOAST };
}
function onNativeBack(){ handleBack(); }
function registerBackButton(){
  if(backRegistered) return true;
  const C = bridge(); if(!C || !isNative()) return false;
  try{
    if(hasPlugin('App')){
      if(typeof C.addListener === 'function'){
        const h = C.addListener('App', 'backButton', onNativeBack);
        if(h){ backListener = h; backRegistered = true; backMode = 'app'; return true; }
      }
      const P = C.Plugins && C.Plugins.App;
      if(P && typeof P.addListener === 'function'){
        const p = P.addListener('backButton', onNativeBack);
        if(p){ backListener = p; backRegistered = true; backMode = 'app-proxy'; return true; }
      }
      if(typeof C.nativeCallback === 'function'){
        const id = C.nativeCallback('App', 'addListener', { eventName: 'backButton' }, onNativeBack);
        if(id !== null && id !== undefined){ backRegistered = true; backMode = 'app-callback'; return true; }
      }
    }
  }catch(e){}
  // 최후 폴백: @capacitor/app 이 문서에 쏘는 backbutton 이벤트
  try{
    document.addEventListener('backbutton', onNativeBack, false);
    backRegistered = true; backMode = 'legacy-dom'; return true;
  }catch(e){ return false; }
}
function registerResumeHook(){
  const C = bridge(); if(!C || !isNative()) return false;
  try{
    if(hasPlugin('App') && typeof C.addListener === 'function'){
      C.addListener('App', 'resume', ()=>{ applyStatusBar(); });
      return true;
    }
  }catch(e){}
  return false;
}

/* ---------- 웹 흔적 제거: contextmenu · dragstart (입력칸 제외) ---------- */
function isEditableTarget(t){
  try{
    if(!t || typeof t.closest !== 'function') return false;
    if(t.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]')) return true;
    return !!t.isContentEditable;
  }catch(e){ return false; }
}
function installWebGuards(){
  try{
    document.addEventListener('contextmenu', e=>{
      if(isEditableTarget(e.target)) return;
      e.preventDefault();
    }, true);
  }catch(e){}
  try{
    document.addEventListener('dragstart', e=>{
      if(isEditableTarget(e.target)) return;
      e.preventDefault();
    }, true);
  }catch(e){}
}

/* ---------- 브랜드 스플래시 (index.html #splash) ---------- */
function initSplash(){
  const sp = byId('splash');
  if(!sp){ splashState = 'none'; return; }
  let done = false;
  const t0 = performance.now(); splashT0 = t0;
  const hide = (reason, instant)=>{
    if(done) return; done = true;
    splashState = reason || 'auto';
    splashFadeAt = performance.now() - t0;
    try{ sp.classList.add('out'); sp.setAttribute('aria-hidden', 'true'); }catch(e){}
    const rm = ()=>{ try{ if(sp.parentNode) sp.parentNode.removeChild(sp); splashRemovedAt = performance.now() - t0; }catch(e){} };
    if(instant) rm(); else setTimeout(rm, 520);
  };
  splashHide = hide;
  const loadingVisible = ()=>{
    const ld = byId('loading'); if(!ld) return false;
    if(ld.style.display === 'none') return false;
    try{ return getComputedStyle(ld).display !== 'none'; }catch(e){ return true; }
  };
  const tick = ()=>{
    if(done) return;
    const el = performance.now() - t0;
    if(el >= 1150){ hide('timeout'); return; }                 // 0.5~1.2초 안에 반드시 페이드아웃
    if(el >= 520 && !loadingVisible()){ hide('ready'); return; } // 3D 첫 프레임 준비 완료
    setTimeout(tick, 50);
  };
  tick();
  setTimeout(()=>hide('force', true), 2500);                   // 오류 시에도 2.5초 후 강제 제거
}

function initNativePolish(){
  installWebGuards();
  initSplash();
  applyStatusBar();
  registerBackButton();
  registerResumeHook();
}
if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initNativePolish);
else initNativePolish();

SR.Native = {
  version: '2.0.0',
  platform,
  isNative,
  haptic,
  supported: {
    localNotifications: hasPlugin('LocalNotifications'),
    haptics: hasPlugin('Haptics'),
    app: hasPlugin('App'),
    statusBar: hasPlugin('StatusBar')
  },
  statusBar: {
    applied: ()=>statusBarApplied,
    apply: applyStatusBar
  },
  back: {
    press: handleBack,
    message: BACK_TOAST,
    windowMs: BACK_EXIT_WINDOW,
    mode: ()=>backMode,
    isRegistered: ()=>backRegistered,
    isArmed: ()=> Date.now() <= backArmedUntil,
    lastExitAt: ()=>lastExitAt,
    exit: exitApp
  },
  splash: {
    state: ()=>splashState,
    hide: ()=>{ if(splashHide) splashHide('manual'); },
    isVisible: ()=> !!byId('splash'),
    timing: ()=>({ startedAt: splashT0, fadeAt: splashFadeAt, removedAt: splashRemovedAt })
  },
  alerts: {
    channelId: CHANNEL_ID,
    ids: NOTIFY_IDS.slice(),
    supported: alertSupported,
    isEnabled: alertsEnabled,
    enable: enableAlerts,
    disable: disableAlerts,
    toggle: toggleAlerts,
    sync: syncAlerts,
    preview: buildAlerts
  }
};
})();
