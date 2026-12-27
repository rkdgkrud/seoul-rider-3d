/* ===== ads.js — AdMob 광고 어댑터 (테스트 모드) =====
   승인 안건 01·02·06호: 보상형 광고 4자리 + 전면 광고 피로도 제한
   - Google AdMob 공식 "테스트 광고 ID"만 사용 (실제 광고 노출/수익/과금 없음)
   - Capacitor 네이티브(window.Capacitor.Plugins.AdMob)가 있으면 실플러그인 호출
   - 웹/미니앱 환경에서는 2초 테스트 광고 시뮬레이션 모달로 안전하게 동작
   - 전면 광고: 첫 실행 후 10분간 0회 · 배달 완료 3건당 최대 1회 · 배달 실패/오락실 직후 금지 · G.adFree(과금 유저) 영구 제거
*/
(function(){
'use strict';
const SR = window.SR = window.SR || {};
const S = SR.store;

const CONFIG = {
  testMode: true,
  /* Google AdMob 공식 테스트 광고 ID — 실제 광고/과금 없음 */
  rewarded: 'ca-app-pub-3940256099942544/5224354917',      // 테스트 보상형
  interstitial: 'ca-app-pub-3940256099942544/1033173712',  // 테스트 전면
  rewardSec: 2,                 // 웹 테스트 보상형 광고 카운트(초)
  interstitialSec: 1.8,         // 웹 테스트 전면 광고 자동 닫힘(초)
  firstPlayGraceMs: 10 * 60 * 1000, // 앱 첫 실행 후 10분간 전면 광고 0회
  deliveriesPerInterstitial: 3      // 배달 완료 3건당 최대 1회 전면 광고
};

const stats = {
  rewardedCalls: 0, rewardedCompleted: 0, rewardedSkipped: 0,
  interstitialShown: 0, interstitialBlocked: {}, lastBlockReason: null, lastInterstitialReason: null,
  native: false
};

let busyReward = false, busyInter = false;
let rewardEl = null, interEl = null;

function AdMobPlugin(){
  try{
    const C = window.Capacitor;
    const P = C && C.Plugins && C.Plugins.AdMob;
    return P || null;
  }catch(e){ return null; }
}
function isNative(){ return !!AdMobPlugin(); }
function isBusy(){ return busyReward || busyInter; }

/* ---------- 웹/미니앱: 테스트 보상형 광고 시뮬레이션 모달 ---------- */
function ensureRewardEl(){
  if(rewardEl) return rewardEl;
  const el = document.createElement('div');
  el.id = 'adRewardModal';
  el.className = 'ad-modal hidden';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', '테스트 보상형 광고');
  el.innerHTML = '<div class="ad-card ad-reward">'
    + '<div class="ad-badge" id="adRewardBadge">🧪 테스트 보상형 광고 · 실제 과금/광고 없음</div>'
    + '<div class="ad-ico" id="adRewardIco">📺</div>'
    + '<div class="ad-title" id="adRewardTitle">보상형 광고</div>'
    + '<div class="ad-sub" id="adRewardBody">광고를 끝까지 보면 보상이 지급돼요!</div>'
    + '<div class="ad-prog"><i id="adRewardProg"></i></div>'
    + '<div class="ad-count" id="adRewardCount">2초 후 보상 지급…</div>'
    + '<button class="btn ghost sm ad-x" id="adRewardClose" type="button">✕ 중도 닫기 (보상 미지급)</button>'
    + '<div class="ad-testid">AdMob 테스트 광고 ID · ' + CONFIG.rewarded + '</div>'
    + '</div>';
  document.body.appendChild(el);
  rewardEl = el;
  return el;
}

function showRewardedModal(opt){
  opt = opt || {};
  return new Promise(resolve=>{
    const el = ensureRewardEl();
    const badge = el.querySelector('#adRewardBadge'), ico = el.querySelector('#adRewardIco');
    const title = el.querySelector('#adRewardTitle'), body = el.querySelector('#adRewardBody');
    const prog = el.querySelector('#adRewardProg'), count = el.querySelector('#adRewardCount');
    const close = el.querySelector('#adRewardClose');
    ico.textContent = opt.icon || '📺';
    title.textContent = opt.title || '보상형 광고';
    body.textContent = opt.body || '광고를 끝까지 보면 보상이 지급돼요!';
    badge.textContent = '🧪 테스트 보상형 광고 · 실제 과금/광고 없음';
    const sec = Math.max(0.5, Number(opt.sec) || CONFIG.rewardSec);
    let remain = sec, granted = false, done = false, timer = null, autoT = null;
    busyReward = true;
    prog.style.width = '0%';
    count.textContent = remain.toFixed(1) + '초 후 보상 지급…';
    close.disabled = false;
    close.textContent = '✕ 중도 닫기 (보상 미지급)';
    el.classList.remove('hidden');

    const shutdown = ()=>{
      if(timer){ clearInterval(timer); timer = null; }
      if(autoT){ clearTimeout(autoT); autoT = null; }
      el.classList.add('hidden');
      busyReward = false;
      done = true;
    };
    const grant = ()=>{
      if(granted) return; granted = true;
      stats.rewardedCompleted++;
      prog.style.width = '100%';
      count.innerHTML = '🎁 <b>보상 지급 완료!</b>';
      badge.textContent = '✅ 테스트 보상형 광고 완료 · 실제 과금/광고 없음';
      close.disabled = false;
      close.textContent = '확인';
      resolve(true);                       // 2초 카운트 완료 → 보상 지급
      autoT = setTimeout(()=>{ if(!done) shutdown(); }, 1100);
    };
    const stepMs = 100;
    timer = setInterval(()=>{
      remain -= stepMs / 1000;
      if(remain <= 0){
        clearInterval(timer); timer = null;
        remain = 0; prog.style.width = '100%';
        grant();
        return;
      }
      prog.style.width = Math.max(0, Math.min(100, Math.round((1 - remain / sec) * 100))) + '%';
      count.textContent = remain.toFixed(1) + '초 후 보상 지급…';
    }, stepMs);

    close.onclick = ()=>{
      if(done) return;
      if(granted){ shutdown(); resolve(true); }
      else {                              // 중도 닫기 → 보상 미지급
        stats.rewardedSkipped++;
        shutdown();
        resolve(false);
      }
    };
  });
}

/* ---------- 웹/미니앱: 테스트 전면 광고 오버레이 (자동으로 닫힘) ---------- */
function ensureInterEl(){
  if(interEl) return interEl;
  const el = document.createElement('div');
  el.id = 'adInterstitial';
  el.className = 'ad-modal ad-inter hidden';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', '테스트 전면 광고');
  el.innerHTML = '<div class="ad-card ad-inter-card">'
    + '<div class="ad-badge">🧪 테스트 전면 광고 · 실제 과금/광고 없음</div>'
    + '<div class="ad-ico">📢</div>'
    + '<div class="ad-title">잠깐! 서울 배달 라이더</div>'
    + '<div class="ad-sub">테스트 모드라 ' + CONFIG.interstitialSec + '초 뒤 자동으로 닫혀요 · 실제 광고가 아닙니다</div>'
    + '<div class="ad-prog"><i id="adInterProg"></i></div>'
    + '<button class="btn ghost sm ad-x" id="adInterSkip" type="button">건너뛰기 (테스트)</button>'
    + '<div class="ad-testid">AdMob 테스트 광고 ID · ' + CONFIG.interstitial + '</div>'
    + '</div>';
  document.body.appendChild(el);
  interEl = el;
  return el;
}

function showInterstitialTest(){
  return new Promise(resolve=>{
    const el = ensureInterEl();
    const prog = el.querySelector('#adInterProg'), skip = el.querySelector('#adInterSkip');
    const sec = CONFIG.interstitialSec;
    let remain = sec, done = false, timer = null;
    busyInter = true;
    prog.style.width = '0%';
    el.classList.remove('hidden');
    const finish = ()=>{
      if(done) return; done = true;
      if(timer){ clearInterval(timer); timer = null; }
      el.classList.add('hidden');
      busyInter = false;
      resolve(true);
    };
    skip.onclick = finish;
    timer = setInterval(()=>{
      remain -= 0.1;
      prog.style.width = Math.max(0, Math.min(100, Math.round((1 - remain / sec) * 100))) + '%';
      if(remain <= 0) finish();
    }, 100);
  });
}

/* ---------- Capacitor 네이티브(@capacitor-community/admob) 호출 ---------- */
async function nativeRewarded(){
  const P = AdMobPlugin(); if(!P) return false;
  try{
    const prep = P.prepareRewardVideoAd || P.prepareRewardAds;
    const show = P.showRewardVideoAd || P.showRewardAds;
    if(typeof prep !== 'function' || typeof show !== 'function') return false;
    await prep.call(P, {adId: CONFIG.rewarded});
    const res = await show.call(P);     // 보상 획득 시 AdMobRewardItem 반환
    return !!res;
  }catch(e){
    try{ console.warn('[Ads] 네이티브 보상형 광고 호출 실패:', e && e.message ? e.message : e); }catch(_){}
    return false;
  }
}
async function nativeInterstitial(){
  const P = AdMobPlugin(); if(!P) return false;
  try{
    const prep = P.prepareInterstitial || P.prepareInterstitialAd;
    const show = P.showInterstitial || P.showInterstitialAd;
    if(typeof prep !== 'function' || typeof show !== 'function') return false;
    await prep.call(P, {adId: CONFIG.interstitial});
    await show.call(P);
    return true;
  }catch(e){
    try{ console.warn('[Ads] 네이티브 전면 광고 호출 실패:', e && e.message ? e.message : e); }catch(_){}
    return false;
  }
}

/* ---------- 공개 API ---------- */
async function showRewarded(opt){
  opt = opt || {};
  if(busyReward || busyInter) return false;
  stats.rewardedCalls++;
  if(isNative()){
    stats.native = true;
    const ok = await nativeRewarded();
    if(ok) stats.rewardedCompleted++; else stats.rewardedSkipped++;
    return !!ok;
  }
  return await showRewardedModal(opt);
}

/* 첫 실행 시각 보장 (10분 유예용) */
function ensureFirstPlay(){
  const G = SR.G;
  if(!G) return 0;
  if(!G.firstPlayTs || !isFinite(G.firstPlayTs)){
    G.firstPlayTs = Date.now();
    S.set('firstPlayTs', G.firstPlayTs);
  }
  return G.firstPlayTs;
}

/* 배달 완료 1건 기록 (성공 배달에서만 호출) */
function noteDelivery(){
  const G = SR.G; if(!G) return 0;
  G.adDelivCount = Math.max(0, Number(G.adDelivCount) || 0) + 1;
  return G.adDelivCount;
}

/* 전면 광고 피로도 규칙 — 차단 사유가 있으면 문자열, 노출 가능하면 null */
function interstitialBlockReason(reason){
  const G = SR.G; if(!G) return 'no-state';
  if(reason === 'delivery-fail' || reason === 'arcade') return 'blocked-context'; // 배달 실패·오락실 직후 절대 금지
  if(G.adFree) return 'ad-free';                                                 // 과금 유저(스타터팩 등) 영구 제거
  const fp = ensureFirstPlay();
  if(Date.now() - fp < CONFIG.firstPlayGraceMs) return 'first-play-10min-grace'; // 첫 실행 후 10분간 0회
  if((Number(G.adDelivCount) || 0) < CONFIG.deliveriesPerInterstitial) return 'need-3-deliveries'; // 3건당 최대 1회
  return null;
}

async function tryDeliveryInterstitial(reason){
  reason = reason || 'delivery';
  const G = SR.G;
  const block = interstitialBlockReason(reason);
  if(block){
    stats.interstitialBlocked[block] = (stats.interstitialBlocked[block] || 0) + 1;
    stats.lastBlockReason = block;
    return {shown:false, reason:block};
  }
  if(busyReward || busyInter) return {shown:false, reason:'busy'};
  G.adDelivCount = 0;                 // 3건 카운터 소진 → 다음 3건까지 다시 0회
  stats.interstitialShown++;
  stats.lastInterstitialReason = reason;
  S.set('adLastInterstitialTs', Date.now());
  if(isNative()){ stats.native = true; await nativeInterstitial(); }
  else { await showInterstitialTest(); }
  return {shown:true, reason:'shown'};
}

SR.Ads = {
  CONFIG: CONFIG,
  stats: stats,
  isNative: isNative,
  isBusy: isBusy,
  showRewarded: showRewarded,
  noteDelivery: noteDelivery,
  interstitialBlockReason: interstitialBlockReason,
  tryDeliveryInterstitial: tryDeliveryInterstitial,
  ensureFirstPlay: ensureFirstPlay,
  _showRewardedModal: showRewardedModal,
  _showInterstitialTest: showInterstitialTest
};
})();
