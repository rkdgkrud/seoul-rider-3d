/* ===== native.js — Capacitor 네이티브 브리지 (로컬 알림 · 햅틱) =====
   Google Play "단순 웹 래퍼" 반려 방지를 위한 실제 네이티브 기능 2종
   1) @capacitor/local-notifications
      - 출석 체크 리마인드: 매일 20:00 반복 로컬 알림
      - 장거리 배달 보상 대기: 매일 12:30 반복 로컬 알림
      - Android 알림 채널(seoul_rider_alerts) 생성 · 권한 요청 · 예약/취소
   2) @capacitor/haptics
      - SR.Native.haptic(ms): 네이티브에선 Haptics.impact(진짜 촉각 피드백), 웹에선 navigator.vibrate 폴백

   - 웹(GitHub Pages · 브라우저) 환경에는 window.Capacitor 가 없으므로 모든 기능이 조용히 폴백한다.
     (콘솔 오류 0 — 미지원 환경에서 reject 되는 Promise 를 만들지 않는다.)
   - Capacitor 네이티브 브리지는 window.Capacitor.PluginHeaders 로 설치된 플러그인 목록을,
     window.Capacitor.nativePromise(plugin, method, options) 로 네이티브 호출을 제공한다.
     (플러그인 JS 번들 없이 동작하도록 두 경로를 모두 지원한다.)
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

SR.Native = {
  version: '1.0.0',
  platform,
  isNative,
  haptic,
  supported: {
    localNotifications: hasPlugin('LocalNotifications'),
    haptics: hasPlugin('Haptics')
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
