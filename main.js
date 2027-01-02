/* ===== main.js — 서울 배달 라이더 3D: 게임 루프 · 입력 · UI · 경제 ===== */
(function(){
'use strict';
const SR = window.SR, U = SR.U, D = SR.DATA, W = SR.World, I = SR.I, A = SR.Actors, S = SR.store, T = SR.Tex;
const $ = id => document.getElementById(id);
const clamp = U.clamp;
/* 📈 v101 — 앱 버전 단일 상수(설정 시트 버전 표기 · data-app-ver 에서 공용 사용) */
const APP_VER = 'v161';

/* ============ 상태 ============ */
const G = SR.G = {
  started:false, mode:'title',
  cash:D.startCash, hunger:D.startHunger, energy:D.startEnergy,
  timeMin:D.clockStart, day:24,
  scooterLv:1, boxLv:1,
  outfit:JSON.parse(JSON.stringify(D.defaultOutfit)),
  owned:[], homes:[], homeId:null,
  tryon:null, vehicles:['scooter'], vehicle:'scooter', trial:null, alt:0, vSpeed:0,
  cosmetics:[], cosmetic:null, furniture:[], furnPlaced:null,
  gems:0, gemWelcome:true, gemTest:true, invTab:'garage', dealerTab:'show', gemShopBack:null,
  adFree:false, starterPack:false, welcomeBadge:false, firstPlayTs:0, adDelivCount:0, dailyAdGemDate:'', dailyAdBusy:false,
  receipt:null, receiptAdBusy:false, trialAdBusy:false,
  attendDay:0, attendLastDate:'',
  stats:{deliveries:0, violations:0, stops:0, earned:0, cake:0, safeStreak:0, safeBest:0},
  buffs:{cine:0, rest:0, meal:0, date:0},
  dining:null,
  sound:true,
  stocks:{}, market:null,
  delivery:null, call:null, callTimer:9,
  pos:{x:D.startPos.x, z:D.startPos.z, yaw:D.startPos.yaw},
  char:{x:0, z:0, yaw:0},
  speed:0, sigKey:null, sigCool:0, stopTimer:0, stopMark:null,
  carHitCool:0, fading:false, filmOn:false,
  receiptTimer:0, dockOn:false, sheetId:null, selStock:null, stockTick:0, tradeQty:1, tradeMode:'buy',
  lastPortal:null, homePreview:false, uiDirty:true, promptSpot:null, promptKey:'', navTarget:null, faceView:false,
  zone:null, handleView:false, popCool:0, healView:false, leanVis:0, slipVis:0,
  charMoving:false, charSprint:0, sprintLock:false, healSpotNear:null, healStopT:0, healDone:null, healPost:{date:'', ids:{}, log:[]},
  ledger:null, housing:{}, housingMeta:{peak:0, reached:{}}, housingTerm:240, refundArm:null, life:null, event:null, jgMovePkg:'', jgMoveLockUntil:0,   // 🏠 v40 이사 패키지 선택(임시) · 중복 실행 락
  moveChecklist:null, mcLockUntil:0,   // 📋 v45 입주 체크리스트(전입신고·확정일자·하자 사진·공과금 명의) · 확정일자 ₩600 중복 차감 락
  moveBooking:null, mbArm:'', mbSel:null,   // 🚚 v59 이사 예약(포장이사 견적 3종 · 입주일 D-N → D-0 자동 정산) · 2단계 확인 arm(임시) · 선택 초안(임시)
  savings:null, stocksTab:'stocks', savingsArm:false, credit:null, autoloan:null, carLife:null, resaleArm:null,
  gender:'male', settings:{bgmVol:70, sfxVol:80, haptics:true, quality:'high', mood:'bluehour', softSteer:true}, quests:null, _resetArm:false, steerSm:0   // v87 — softSteer 주행 보정(소프트 핸들링) 기본 ON · steerSm 조향 스무딩 상태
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
  const vs = S.get('vehicles', ['scooter']);
  G.vehicles = Array.isArray(vs) ? vs.filter(id=>D.vehicles.some(v=>v.id===id)) : ['scooter'];
  if(!G.vehicles.includes('scooter')) G.vehicles.unshift('scooter');
  G.vehicle = S.get('vehicle', 'scooter'); if(!G.vehicles.includes(G.vehicle)) G.vehicle = 'scooter';
  const cs = S.get('cosmetics', []); G.cosmetics = Array.isArray(cs) ? cs.filter(id=>D.cosmetics.some(c=>c.id===id)) : [];
  G.cosmetic = S.get('cosmetic', null); if(G.cosmetic && !G.cosmetics.includes(G.cosmetic)) G.cosmetic = null;
  const fr = S.get('furniture', []); G.furniture = Array.isArray(fr) ? fr.filter(id=>D.furniture.some(f=>f.id===id)) : [];
  // 🛋️ 집에 배치한 가구 (미배치 = 보관 중) — 미저장이면 보유 가구 전부 배치
  const fp = S.get('furnPlaced', null);
  G.furnPlaced = Array.isArray(fp) ? fp.filter(id=>G.furniture.includes(id)) : G.furniture.slice();
  // 💎 다이아 — 첫 실행 시 웰컴 체험 100💎 지급 (테스트 모드 · 실제 결제 없음)
  const gm = S.get('gems', null);
  if(typeof gm === 'number' && isFinite(gm) && gm >= 0){ G.gems = Math.floor(gm); G.gemWelcome = S.get('gemWelcome', false) === true; }
  else { G.gems = D.welcomeGems || 100; G.gemWelcome = true; }
  G.gemTest = true;
  // 📺 광고 · 상점 · 출석 저장값 (승인 01·02·03·04·06호)
  G.adFree = S.get('adFree', false) === true;
  G.starterPack = S.get('starterPack', false) === true;
  G.welcomeBadge = S.get('welcomeBadge', false) === true;
  G.firstPlayTs = Number(S.get('firstPlayTs', 0)) || 0;
  G.adDelivCount = Math.max(0, Math.floor(Number(S.get('adDelivCount', 0)) || 0));
  G.dailyAdGemDate = S.get('dailyAdGemDate', '') || '';
  G.attendDay = clamp(Math.floor(Number(S.get('attendDay', 0)) || 0), 0, 7);
  G.attendLastDate = S.get('attendLastDate', '') || '';
  const st = S.get('stats', null); if(st) Object.assign(G.stats, st);
  G.stats.safeStreak = Math.max(0, Math.floor(Number(G.stats.safeStreak) || 0));   // 🛡️ v89 안전운전 연속(무위반 연속 배달 · 기존 sr3d.stats 안 · 새 키 0)
  G.stats.safeBest = Math.max(Math.floor(Number(G.stats.safeBest) || 0), G.stats.safeStreak);   // 🏆 v90 안전운전 최고 연속 기록(기존 sr3d.stats 안 · safeStreak보다 작으면 보정)
  const bf = S.get('buffs', null); if(bf){ G.buffs.cine = bf.cine||0; G.buffs.rest = bf.rest||0; G.buffs.meal = bf.meal||0; G.buffs.date = bf.date||0; }
  G.sound = S.get('sound', true);
  G.gender = S.get('gender', 'male') === 'female' ? 'female' : 'male';
  G.settings.bgmVol = clamp(Number(S.get('bgmVol', 70)) || 0, 0, 100);
  G.settings.sfxVol = clamp(Number(S.get('sfxVol', 80)) || 0, 0, 100);
  G.settings.haptics = S.get('haptics', true) !== false;
  G.settings.quality = S.get('quality', 'high') === 'saver' ? 'saver' : 'high';
  G.settings.softSteer = S.get('softSteer', true) !== false;   // v87 — 주행 보정(소프트 핸들링) 기본 ON · 토글 OFF 영속
  const mdv = S.get('mood', 'bluehour');
  G.settings.mood = (mdv === 'sunset' || mdv === 'rain') ? mdv : 'bluehour';
  G.healView = S.get('healView', false) === true;
  // 📸 v15 힐링 엽서 기록 (하루 1회/스팟 — 날짜가 바뀌면 오늘 몫 ids 초기화, 지난 엽서 log는 유지)
  {
    const hp = S.get('healPost', null);
    G.healPost = {date: todayStr(), ids:{}, log: []};
    if(hp && Array.isArray(hp.log)) G.healPost.log = hp.log.slice(-40);
    if(hp && hp.date === G.healPost.date && hp.ids && typeof hp.ids === 'object') G.healPost.ids = hp.ids;
  }
  G.quests = {date:todayStr(), daily:{deliver1:0, hotplace:0, arcade:0, tryon:0, dealer:0}, claimedDaily:{}, claimed5:false};
  const qt = S.get('quests', null);
  if(qt){
    if(qt.claimed5) G.quests.claimed5 = true;
    if(qt.date === G.quests.date){
      if(qt.daily) Object.assign(G.quests.daily, qt.daily);
      if(qt.claimedDaily) G.quests.claimedDaily = qt.claimedDaily;
    }
  }
  G.day = S.get('day', 24);
  const nt = S.get('navTarget', null);
  G.navTarget = (nt && NAV_PLACE[nt]) ? nt : null;
  const pos = S.get('pos', null); if(pos && isFinite(pos.x)) G.pos = pos;
  // 주식
  for(const d of D.stocks){
    const sv = S.get('stock.'+d.id, null);
    if(sv && isFinite(sv.p) && Array.isArray(sv.hist) && sv.hist.length > 3){
      G.stocks[d.id] = {p:sv.p, open:sv.open||d.price, hist:sv.hist.slice(-60), q:sv.q||0, avg:sv.avg||0, realized:(typeof sv.realized === 'number' && isFinite(sv.realized)) ? sv.realized : 0, buyAt:(typeof sv.buyAt === 'number' && isFinite(sv.buyAt)) ? sv.buyAt : 0};
    } else {
      // 초기 히스토리 생성 (저장 안 함)
      let seed = 0; for(let i=0;i<d.id.length;i++) seed += d.id.charCodeAt(i);
      const rnd = ()=>{ seed = (seed*9301+49297)%233280; return seed/233280; };
      const hist = []; let p = d.price * (0.94 + rnd()*0.1);
      for(let i=0;i<40;i++){ p = Math.max(100, p * Math.exp(d.drift + d.vol*0.55*(rnd()*2-1))); hist.push(Math.round(p)); }
      hist[hist.length-1] = d.price;
      G.stocks[d.id] = {p:d.price, open:d.price, hist:hist, q:0, avg:0, realized:0, buyAt:0};
    }
  }
  // 📰 v17 속보 시장 상태 (sr3d.market v1) — 새로고침 후에도 활성 속보 유지
  {
    const mk = S.get('market', null);
    const m = {v:1, active:[], nextTick: 9, unseen:false, seq:0};
    if(mk && typeof mk === 'object' && Array.isArray(mk.active)){
      m.active = mk.active.filter(a => a && D.stocks2.news.some(n=>n.id===a.id))
        .map(a => ({id:a.id, left: clamp(Math.floor(Number(a.left)||0), 0, D.stocks2.newsMaxTicks)}))
        .filter(a => a.left > 0).slice(0, D.stocks2.maxActive);
      m.nextTick = Number.isFinite(mk.nextTick) ? clamp(Math.floor(mk.nextTick), 0, 99) : 9;
      m.unseen = mk.unseen === true;
      m.seq = Number.isFinite(mk.seq) ? Math.max(0, Math.floor(mk.seq)) : 0;   // 🏦 v37 속보 인스턴스 uid 시퀀스 (알림 멱등)
    }
    G.market = m;
  }
  // 🧾 v16 현실 가계부 (sr3d.ledger v1) — 첫 실행 · 구버전 세이브 마이그레이션
  {
    const sv = S.get('ledger', null);
    const today = ledgerBlankToday();
    let history = [], unseen = null;
    if(sv && typeof sv === 'object'){
      if(sv.today && typeof sv.today === 'object'){
        for(const k in today){ const v = sv.today[k]; if(typeof v === 'number' && isFinite(v)) today[k] = v; }
      }
      if(Array.isArray(sv.history)) history = sv.history.filter(r => r && typeof r === 'object' && typeof r.day === 'number' && isFinite(r.day) && typeof r.net === 'number' && isFinite(r.net)).slice(-D.ledger.historyMax);
      if(typeof sv.unseen === 'number' && isFinite(sv.unseen)) unseen = sv.unseen;
    }
    // 날짜 점프 방어: 저장된 day가 지금 게임 날짜와 다르면 현재 날짜로 맞춘다(기록은 유지)
    G.ledger = {v:1, day:G.day, today:today, history:history, unseen:unseen};
  }
  // 🏠 v18 내 집 마련 계단 (sr3d.housing v1) — 구세이브(homes 배열) 자가 마이그레이션 · v29 주담대 mortgage 확장
  {
    const hs = S.get('housing', null);
    const entries = {}; let peak = 0; const reached = {};
    const cd0 = S.get('credit', null);
    const sc0 = (cd0 && typeof cd0.score === 'number' && isFinite(cd0.score)) ? cd0.score : D.credit.startScore;
    if(hs && typeof hs === 'object' && hs.entries && typeof hs.entries === 'object'){
      for(const id of Object.keys(hs.entries)){
        const hm = D.homes.find(x => x.id === id), r = hs.entries[id];
        if(!hm || !r || typeof r !== 'object') continue;
        const stage = (r.stage === 'monthly' || r.stage === 'jeonse' || r.stage === 'own') ? r.stage : null;
        if(!stage || !hm.stages || !hm.stages[stage]) continue;
        const stg = hm.stages[stage];
        let deposit = Math.max(0, Math.round(Number(r.deposit) || 0));
        if(!deposit && stage !== 'own') deposit = stg.deposit || 0;
        const lp = (r.loan && typeof r.loan === 'object') ? r.loan : null;
        const loan = {p: Math.max(0, Math.round(Number(lp && lp.p) || 0)), rate: (Number(lp && lp.rate) > 0 ? Number(lp.rate) : D.housing2.loanRate)};
        entries[id] = {
          stage: stage, deposit: deposit, loan: loan,
          tax: Math.max(0, Math.round(Number(r.tax) || 0)),
          sinceDay: (Number.isFinite(Number(r.sinceDay)) ? Math.round(Number(r.sinceDay)) : G.day)
        };
        // 🏠 v30 취득가 — 구세이브(v18~v29: boughtPrice 없음)는 stages.own.price로 안전 마이그레이션(index 1.00 · 소급 변동 0)
        if(stage === 'own'){
          const bp = Number(r.boughtPrice);
          entries[id].boughtPrice = (isFinite(bp) && bp > 0) ? Math.round(bp) : stg.price;
        }
        // 🏠 v29 주택담보대출 — 구세이브(v18~v28: loan.p > 0인데 mortgage 없음)는 원금=loan.p · day+30 · 240개월 · 소급 청구 0
        if(stage === 'own' && loan.p > 0){
          const mg = mortgageMigrate(r.mortgage, loan.p, G.day, sc0);
          if(mg) entries[id].mortgage = mg;
        }
      }
      peak = Math.max(0, Math.round(Number(hs.peak) || 0));
      if(hs.reached && typeof hs.reached === 'object'){
        for(const k of Object.keys(hs.reached)){
          if(D.housing2.milestones.some(m => String(m.v) === String(k))) reached[k] = hs.reached[k];
        }
      }
      const tm = Number(hs.term);
      G.housingTerm = D.mortgage.monthOptions.indexOf(tm) >= 0 ? tm : D.mortgage.months;
    }
    if(!hs){                                   // 구세이브: 기존에 구매한 집은 그대로 자가로 인정
      for(const id of (Array.isArray(G.homes) ? G.homes : [])){
        const hm = D.homes.find(x => x.id === id); if(!hm || !hm.stages || !hm.stages.own) continue;
        entries[id] = {stage:'own', deposit:0, loan:{p:0, rate:D.housing2.loanRate}, tax:0, sinceDay:G.day, boughtPrice:hm.stages.own.price};
      }
    }
    G.housing = entries;
    G.housingMeta = {peak: peak, reached: reached};
    syncHomes();
    if(!G.homeId || !G.housing[G.homeId]) G.homeId = Object.keys(G.housing)[0] || null;
    try { const nw0 = netWorth(); if(nw0 > G.housingMeta.peak) G.housingMeta.peak = nw0; } catch(e){}
  }
  // 🆘 v55 구상권 분할 상환 (sr3d.housing.recovery — 새 localStorage 키 0 · 구세이브 필드 없으면 안전 기본값 residualDebt 0 · 소급 차감 0)
  {
    G.jeonseRecovery = jeonseRecoveryDefaults();
    const hsR = S.get('housing', null);
    const rc = (hsR && hsR.recovery && typeof hsR.recovery === 'object') ? hsR.recovery : null;
    if(rc){
      const R = G.jeonseRecovery, C = D.jeonseRecovery;
      R.residualDebt = Math.max(0, Math.round(Number(rc.residualDebt) || 0));
      R.originalDebt = Math.max(R.residualDebt, Math.round(Number(rc.originalDebt) || 0));
      R.termMonths = C.termOptions.indexOf(Number(rc.termMonths)) >= 0 ? Number(rc.termMonths) : C.termDefault;
      R.apr = (Number(rc.apr) > 0 && isFinite(Number(rc.apr))) ? Number(rc.apr) : C.apr;
      R.monthly = Math.max(0, Math.round(Number(rc.monthly) || 0));
      if(R.residualDebt > 0 && !(R.monthly > 0)) R.monthly = jeonseRecoveryMonthly(R.residualDebt, R.apr, R.termMonths);
      R.active = R.residualDebt > 0;
      R.nextPayDay = Math.max(0, Math.round(Number(rc.nextPayDay) || 0));
      if(R.active && !(R.nextPayDay > 0)) R.nextPayDay = G.day + C.cycleDays;
      R.startedDay = Math.max(0, Math.round(Number(rc.startedDay) || 0));
      R.paidCount = Math.max(0, Math.floor(Number(rc.paidCount) || 0));
      R.missedCount = Math.max(0, Math.floor(Number(rc.missedCount) || 0));
      R.streak = Math.max(0, Math.floor(Number(rc.streak) || 0));
      R.overdue = rc.overdue ? 1 : 0;
      R.lastPayDay = Math.max(0, Math.round(Number(rc.lastPayDay) || 0));
      R.totalPaid = Math.max(0, Math.round(Number(rc.totalPaid) || 0));
      R.totalInterest = Math.max(0, Math.round(Number(rc.totalInterest) || 0));
      R.totalPrepaid = Math.max(0, Math.round(Number(rc.totalPrepaid) || 0));
      R.creditRecovered = Math.max(0, Math.round(Number(rc.creditRecovered) || 0));
      R.bonusCount = Math.max(0, Math.floor(Number(rc.bonusCount) || 0));
      R.clearedDay = Math.max(0, Math.round(Number(rc.clearedDay) || 0));
      R.clearedType = (typeof rc.clearedType === 'string') ? rc.clearedType.slice(0, 16) : '';
      R.source = (typeof rc.source === 'string') ? rc.source.slice(0, 16) : '';
      R.sourceLabel = (typeof rc.sourceLabel === 'string') ? rc.sourceLabel.slice(0, 40) : '';
      R.homeId = (typeof rc.homeId === 'string') ? rc.homeId.slice(0, 32) : '';
      R.homeName = (typeof rc.homeName === 'string') ? rc.homeName.slice(0, 32) : '';
      // ⏳ v70 회수 시 자동 상환 토글(구세이브 없으면 기본 ON) · 최근 상환 내역(최대 20건)
      R.autoRepay = !(rc.autoRepay === 0 || rc.autoRepay === false);
      R.history = [];
      if(Array.isArray(rc.history)){
        for(const e of rc.history.slice(-20)){
          if(!e || typeof e !== 'object') continue;
          const hk = (e.kind === 'manual' || e.kind === 'auto' || e.kind === 'recovery') ? e.kind : 'manual';
          const ha = Math.max(0, Math.round(Number(e.amt) || 0));
          if(!(ha > 0)) continue;
          R.history.push({day:Math.max(0, Math.round(Number(e.day) || 0)), amt:ha, kind:hk, left:Math.max(0, Math.round(Number(e.left) || 0)), key:(typeof e.key === 'string') ? e.key.slice(0, 40) : ''});
        }
      }
    }
  }
  // 🏠 v30 주택 시세 변동 (sr3d.homeMarket v1) — 구세이브 없음: index 1.00 · 첫 갱신 = 현재 day + 30 (소급 변동 0)
  {
    const hmk = S.get('homeMarket', null);
    const HM = homeMarketDefaults();
    if(hmk && typeof hmk === 'object'){
      if(hmk.indices && typeof hmk.indices === 'object'){
        for(const id of homeMarketEligible()){
          const v = Number(hmk.indices[id]);
          if(isFinite(v) && v > 0) HM.indices[id] = clamp(Math.round(v * 10000) / 10000, D.homeMarket.minIndex, D.homeMarket.maxIndex);
        }
      }
      if(hmk.lastDelta && typeof hmk.lastDelta === 'object'){
        for(const id of homeMarketEligible()){
          const v = Number(hmk.lastDelta[id]);
          if(isFinite(v)) HM.lastDelta[id] = Math.round(v * 10000) / 10000;
        }
      }
      const nd = Number(hmk.nextCycleDay);
      if(isFinite(nd) && nd > 0) HM.nextCycleDay = Math.max(0, Math.round(nd));
    }
    for(const id of homeMarketEligible()) if(!(HM.indices[id] > 0)) HM.indices[id] = D.homeMarket.startIndex;
    while(HM.nextCycleDay <= G.day) HM.nextCycleDay += D.homeMarket.cycleDays;   // 과거 갱신일은 미래로 보정(소급 변동 없음)
    G.homeMarket = HM;
    try { const nw1 = netWorth(); if(G.housingMeta && nw1 > G.housingMeta.peak) G.housingMeta.peak = nw1; } catch(e){}
  }
  // 💳 v24 신용점수 · 마이너스 통장 (sr3d.credit v1)
  {
    const cd = S.get('credit', null);
    const CR = creditDefaults();
    if(cd && typeof cd === 'object'){
      if(typeof cd.score === 'number' && isFinite(cd.score)) CR.score = clamp(Math.round(cd.score), D.credit.minScore, D.credit.maxScore);
      if(typeof cd.overdraft === 'number' && isFinite(cd.overdraft)) CR.overdraft = Math.max(0, Math.round(cd.overdraft));
      if(typeof cd.odAccrued === 'number' && isFinite(cd.odAccrued)) CR.odAccrued = Math.max(0, Math.round(cd.odAccrued));
      if(typeof cd.delinquencies === 'number' && isFinite(cd.delinquencies)) CR.delinquencies = Math.max(0, Math.floor(cd.delinquencies));
    }
    G.credit = CR;
  }
  // 💳 v25 신용카드 · 할부 · 신용 회복 루틴 (sr3d.card v1)
  {
    const kd = S.get('card', null);
    const CD = cardDefaults();
    if(kd && typeof kd === 'object'){
      if(typeof kd.balance === 'number' && isFinite(kd.balance)) CD.balance = Math.max(0, Math.round(kd.balance));
      if(typeof kd.unpaid === 'number' && isFinite(kd.unpaid)) CD.unpaid = Math.max(0, Math.round(kd.unpaid));
      if(typeof kd.nextBillDay === 'number' && isFinite(kd.nextBillDay)) CD.nextBillDay = Math.max(0, Math.round(kd.nextBillDay));
      if(typeof kd.cleanStreakDays === 'number' && isFinite(kd.cleanStreakDays)) CD.cleanStreakDays = clamp(Math.floor(kd.cleanStreakDays), 0, D.card.cleanDays - 1);
      if(Array.isArray(kd.installments)){
        for(const it of kd.installments){
          if(!it || typeof it !== 'object') continue;
          const total = Math.max(0, Math.round(Number(it.total) || 0));
          const remaining = Math.min(total, Math.max(0, Math.round(Number(it.remaining) || 0)));
          const ml = clamp(Math.floor(Number(it.monthsLeft) || 0), 0, D.card.installmentMonths);
          if(remaining <= 0 || ml <= 0) continue;
          CD.installments.push({id:String(it.id || ('ci' + CD.installments.length)), label:String(it.label || '할부 결제').slice(0, 48), total:total, remaining:remaining,
            monthly:Math.max(100, Math.round((Number(it.monthly) || Math.round(total / D.card.installmentMonths)) / 100) * 100), monthsLeft:ml});
        }
      }
      if(Array.isArray(kd.history)){
        CD.history = kd.history.filter(h => h && typeof h === 'object' && Number.isFinite(Number(h.day))).slice(-D.card.historyMax);
      }
    }
    // 결제일은 항상 미래로 — 구세이브·날짜 점프로 지난 결제일이 남아 있으면 다음 주기로 넘긴다(소급 청구 없음)
    while(CD.nextBillDay <= G.day) CD.nextBillDay += D.card.cycleDays;
    G.card = CD;
  }
  // 🚗 v26 차량 할부 (sr3d.autoloan v1)
  {
    const ad = S.get('autoloan', null);
    const AL = autoLoanDefaults();
    if(ad && typeof ad === 'object' && ad.active === true){
      const v = vehById(String(ad.vehId || ''));
      if(v && autoLoanEligible(v)){
        const principal = Math.max(0, Math.round(Number(ad.principal) || Math.round(v.price * (1 - D.vehicleLoan.downRate))));
        const remaining = Math.min(principal, Math.max(0, Math.round(Number(ad.remaining) || 0)));
        const mt = clamp(Math.floor(Number(ad.monthsTotal) || D.vehicleLoan.months), 1, 60);
        const ml = clamp(Math.floor(Number(ad.monthsLeft) || 0), 0, mt);
        if(principal > 0 && remaining > 0 && ml > 0){
          AL.active = true; AL.vehId = v.id; AL.label = v.name;
          AL.principal = principal; AL.remaining = remaining;
          AL.monthly = Math.max(100, Math.round((Number(ad.monthly) || Math.round(principal / mt)) / 100) * 100);
          AL.apr = (Number(ad.apr) > 0 && isFinite(ad.apr)) ? Number(ad.apr) : autoLoanApr();
          AL.monthsTotal = mt; AL.monthsLeft = ml;
          AL.nextBillDay = Math.max(0, Math.round(Number(ad.nextBillDay) || (G.day + D.vehicleLoan.cycleDays)));
          AL.missCount = clamp(Math.floor(Number(ad.missCount) || 0), 0, D.vehicleLoan.repoMiss);
          AL.totalPaid = Math.max(0, Math.round(Number(ad.totalPaid) || 0));
          // 결제일은 항상 미래로 — 날짜 점프로 지난 결제일이 남아 있으면 다음 주기로 넘긴다(소급 청구 없음)
          while(AL.nextBillDay <= G.day) AL.nextBillDay += D.vehicleLoan.cycleDays;
          if(G.vehicles.indexOf(v.id) < 0) G.vehicles.push(v.id);   // 할부 차량은 소유 차량
        }
      }
    }
    G.autoloan = AL;
  }
  // 🚗 v27 자동차세·감가·중고 시세 (sr3d.carlife v1)
  {
    const cl = S.get('carlife', null);
    const CL = carLifeDefaults();
    if(cl && typeof cl === 'object'){
      if(cl.acquiredDay && typeof cl.acquiredDay === 'object'){
        for(const k of D.carLife.eligible){
          const d = Number(cl.acquiredDay[k]);
          if(cl.acquiredDay[k] != null && isFinite(d) && d >= 0) CL.acquiredDay[k] = Math.min(G.day, Math.floor(d));
        }
      }
      if(cl.nextTaxDay != null && isFinite(Number(cl.nextTaxDay)) && Number(cl.nextTaxDay) > 0) CL.nextTaxDay = Math.round(Number(cl.nextTaxDay));
      CL.lastTaxPaid = Math.max(0, Math.round(Number(cl.lastTaxPaid) || 0));
      CL.totalSold = Math.max(0, Math.round(Number(cl.totalSold) || 0));
    }
    // 보유 중인 bike·super·heli만 유지 · 기존 세이브에 이미 소유 중이면 현재 day로 마이그레이션(소급 감가·세금 없음)
    for(const k of D.carLife.eligible){
      if(G.vehicles.indexOf(k) >= 0){ if(CL.acquiredDay[k] == null) CL.acquiredDay[k] = G.day; }
      else delete CL.acquiredDay[k];
    }
    // 과거 nextTaxDay는 미래로 보정(소급 청구 없음)
    if(!(CL.nextTaxDay > G.day)) CL.nextTaxDay = G.day + D.carLife.taxCycleDays;
    G.carLife = CL;
  }
  // 🧾 v28 프리랜서 세금 · 건강보험 (sr3d.taxlife v1) — 구세이브(sr3d.taxlife 없음)는 현재 day 기준 첫 납부일(소급 0)
  {
    const tl = S.get('taxlife', null);
    const TL = taxLifeDefaults();
    if(tl && typeof tl === 'object'){
      TL.withheldYtd = Math.max(0, Math.round(Number(tl.withheldYtd) || 0));
      TL.grossYtd = Math.max(0, Math.round(Number(tl.grossYtd) || 0));
      TL.monthGross = Math.max(0, Math.round(Number(tl.monthGross) || 0));
      TL.unpaidNhi = Math.max(0, Math.round(Number(tl.unpaidNhi) || 0));
      TL.unpaidTax = Math.max(0, Math.round(Number(tl.unpaidTax) || 0));
      TL.unpaidProp = Math.max(0, Math.round(Number(tl.unpaidProp) || 0));
      TL.totalRefunded = Math.max(0, Math.round(Number(tl.totalRefunded) || 0));
      TL.totalTaxPaid = Math.max(0, Math.round(Number(tl.totalTaxPaid) || 0));
      if(tl.nextNhiDay != null && isFinite(Number(tl.nextNhiDay)) && Number(tl.nextNhiDay) > 0) TL.nextNhiDay = Math.round(Number(tl.nextNhiDay));
      if(tl.nextTaxDay != null && isFinite(Number(tl.nextTaxDay)) && Number(tl.nextTaxDay) > 0) TL.nextTaxDay = Math.round(Number(tl.nextTaxDay));
    }
    if(TL.monthGross > TL.grossYtd) TL.monthGross = TL.grossYtd;                 // 이번 달 소득은 연 누적 소득을 넘을 수 없다
    if(TL.withheldYtd > TL.grossYtd) TL.withheldYtd = TL.grossYtd;               // 기납부 3.3%는 연 누적 수수료를 넘을 수 없다
    // 과거 납부일은 미래로 보정(소급 청구 없음) — 구세이브·날짜 점프로 지난 납부일이 남아 있으면 다음 주기로 넘긴다
    if(!(TL.nextNhiDay > 0)) TL.nextNhiDay = G.day + D.taxLife.nhi.cycleDays;
    while(TL.nextNhiDay <= G.day) TL.nextNhiDay += D.taxLife.nhi.cycleDays;
    if(!(TL.nextTaxDay > 0)) TL.nextTaxDay = G.day + D.taxLife.incomeTax.cycleDays;
    while(TL.nextTaxDay <= G.day) TL.nextTaxDay += D.taxLife.incomeTax.cycleDays;
    G.taxLife = TL;
  }
  // 🏠 v32 보유세(재산세) (sr3d.propertyTax v1) — 구세이브(없음)는 현재 day 기준 첫 납부일(소급 0)
  {
    const pt = S.get('propertyTax', null);
    const PT = propertyTaxDefaults();
    if(pt && typeof pt === 'object'){
      if(pt.nextDueDay != null && isFinite(Number(pt.nextDueDay)) && Number(pt.nextDueDay) > 0) PT.nextDueDay = Math.round(Number(pt.nextDueDay));
      PT.lastPaid = Math.max(0, Math.round(Number(pt.lastPaid) || 0));
      PT.totalPaid = Math.max(0, Math.round(Number(pt.totalPaid) || 0));
    }
    // 과거 납부일은 미래로 보정(소급 청구 없음) — 구세이브·날짜 점프로 지난 납부일이 남아 있으면 다음 주기로 넘긴다
    if(!(PT.nextDueDay > 0)) PT.nextDueDay = G.day + D.propertyTax.cycleDays;
    while(PT.nextDueDay <= G.day) PT.nextDueDay += D.propertyTax.cycleDays;
    G.propertyTax = PT;
  }
  // 🛡️ v33 전세보증보험·계약갱신·역전세 (sr3d.jeonseGuard v1) — 전세 거주 주택이 없으면 초기화 · 구세이브는 계약 시작일 기준 갱신일(소급 0)
  // 🛡️ v34 pendingDeposit/pendingReturnDay/ownerOccupy 추가(구세이브 0/0/false) — 반환 대기 보증금은 전세 계약이 없어도 미수 채권으로 유지
  {
    const jg = S.get('jeonseGuard', null);
    const JG = jeonseGuardDefaults();
    if(jg && typeof jg === 'object'){
      JG.insured = jg.insured === true;
      JG.paidAt = Math.max(0, Math.round(Number(jg.paidAt) || 0));
      JG.expiresDay = Math.max(0, Math.round(Number(jg.expiresDay) || 0));
      JG.renewalDay = Math.max(0, Math.round(Number(jg.renewalDay) || 0));
      JG.renewalUsed = jg.renewalUsed === true;
      JG.lastEventDay = Math.max(0, Math.round(Number(jg.lastEventDay) || 0));
      JG.pendingDeposit = Math.max(0, Math.round(Number(jg.pendingDeposit) || 0));       // 🛡️ v34 반환 대기 보증금(미수 채권)
      JG.pendingReturnDay = Math.max(0, Math.round(Number(jg.pendingReturnDay) || 0));   // 🛡️ v34 자동 회수일
      JG.ownerOccupy = jg.ownerOccupy === true;                                          // 🛡️ v34 집주인 실거주 통보
      // 🏠 v40 이사 D-N · 이사 기록 · 중개보수 대기 (구세이브는 0/''/false · 소급 0)
      JG.moveOutDay = Math.max(0, Math.round(Number(jg.moveOutDay) || 0));
      JG.moveNoticeDay = Math.max(0, Math.round(Number(jg.moveNoticeDay) || 0));
      JG.moveDoneDay = Math.max(0, Math.round(Number(jg.moveDoneDay) || 0));
      JG.movePkg = (typeof jg.movePkg === 'string') ? jg.movePkg.slice(0, 16) : '';
      JG.moveCost = Math.max(0, Math.round(Number(jg.moveCost) || 0));
      JG.moveBrokerPending = jg.moveBrokerPending === true;
      JG.moveCount = Math.max(0, Math.floor(Number(jg.moveCount) || 0));
      JG.guaranteeRefusedDay = Math.max(0, Math.round(Number(jg.guaranteeRefusedDay) || 0));   // 🚨 v49 기한이익상실 보증 거절 시작일 (구세이브 0 승계)
      if(!(JG.pendingDeposit > 0)){ JG.pendingDeposit = 0; JG.pendingReturnDay = 0; }
      else if(!(JG.pendingReturnDay > 0)) JG.pendingReturnDay = G.day + D.jeonseGuard.pendingDays;
    }
    const jh = jeonseGuardHome();
    if(!jh){ JG.insured = false; JG.paidAt = 0; JG.expiresDay = 0; JG.renewalDay = 0; JG.renewalUsed = false; JG.lastEventDay = 0; JG.ownerOccupy = false; JG.moveOutDay = 0; JG.moveNoticeDay = 0; }
    else {
      if(!(JG.renewalDay > 0)){ const sd = Number((G.housing[jh] || {}).sinceDay); JG.renewalDay = (isFinite(sd) && sd > 0 ? Math.round(sd) : G.day) + D.jeonseGuard.renewalCycleDays; }
      if(JG.insured && !(JG.expiresDay > 0)) JG.insured = false;     // 만료일 없는 가입 상태는 정리
      // 🏠 v40 구세이브(v34~v39) — 실거주 통보 상태인데 moveOutDay가 없으면 오늘부터 30게임일 카운트다운(과거 소급 0)
      if(JG.ownerOccupy && !(JG.moveOutDay > 0)){ JG.moveOutDay = G.day + D.jeonseGuard.moveOutDays; JG.moveNoticeDay = G.day; }
      if(!JG.ownerOccupy){ JG.moveOutDay = 0; JG.moveNoticeDay = 0; }
      if(JG.moveOutDay > 0 && !(JG.moveNoticeDay > 0)) JG.moveNoticeDay = G.day;
    }
    G.jeonseGuard = JG;
  }
  // 📋 v45 입주 체크리스트 (sr3d.moveChecklist v1) — 구세이브(없음)는 비활성 · 소급 0 · 활성 상태인데 집이 전월세가 아니면 비활성 정리
  {
    const mc = S.get('moveChecklist', null);
    const MC = moveChecklistDefaults();
    if(mc && typeof mc === 'object'){
      MC.active = mc.active === true;
      MC.homeId = (typeof mc.homeId === 'string') ? mc.homeId.slice(0, 32) : '';
      MC.stage = (mc.stage === 'jeonse' || mc.stage === 'monthly') ? mc.stage : '';
      MC.name = (typeof mc.name === 'string') ? mc.name.slice(0, 40) : '';
      MC.startDay = Math.max(0, Math.round(Number(mc.startDay) || 0));
      MC.deadlineDay = Math.max(0, Math.round(Number(mc.deadlineDay) || 0));
      const dd = (mc.done && typeof mc.done === 'object') ? mc.done : {};
      MC.done = {resident:Math.max(0, Math.round(Number(dd.resident) || 0)), stamp:Math.max(0, Math.round(Number(dd.stamp) || 0)),
        snap:Math.max(0, Math.round(Number(dd.snap) || 0)), utility:Math.max(0, Math.round(Number(dd.utility) || 0))};
      MC.stampPaid = Math.max(0, Math.round(Number(mc.stampPaid) || 0));
      MC.allClearDay = Math.max(0, Math.round(Number(mc.allClearDay) || 0));
      MC.missed = mc.missed === true; MC.missedDay = Math.max(0, Math.round(Number(mc.missedDay) || 0));
      MC.disputeApplied = mc.disputeApplied === true; MC.disputeDay = Math.max(0, Math.round(Number(mc.disputeDay) || 0));
      MC.disputeCount = Math.max(0, Math.floor(Number(mc.disputeCount) || 0));
      MC.count = Math.max(0, Math.floor(Number(mc.count) || 0));
      MC.lastHomeId = (typeof mc.lastHomeId === 'string') ? mc.lastHomeId.slice(0, 32) : '';
      MC.lastStage = (mc.lastStage === 'jeonse' || mc.lastStage === 'monthly') ? mc.lastStage : '';
      MC.remindDay = Math.max(0, Math.round(Number(mc.remindDay) || 0));   // 🛎️ v72 체크리스트 D-1/D-0 리마인드 마지막 표시일
      if(MC.active){
        if(!(MC.deadlineDay > 0) && MC.startDay > 0) MC.deadlineDay = MC.startDay + D.moveChecklist.deadlineDays;
        const rec = G.housing && G.housing[MC.homeId];
        if(!rec || (rec.stage !== 'jeonse' && rec.stage !== 'monthly')){ MC.active = false; MC.lastHomeId = MC.homeId; MC.lastStage = MC.stage; }   // 계약 종료·구세이브 → 비활성(소급 0)
      }
    }
    G.moveChecklist = MC;
  }
  // 🚚 v59 이사 예약 (sr3d.housing.moveBooking — 새 localStorage 키 0 · 구세이브 필드 없으면 예약 없음 · 소급 0)
  {
    G.moveBooking = moveBookingDefaults();
    const hsB = S.get('housing', null);
    const mb = (hsB && hsB.moveBooking && typeof hsB.moveBooking === 'object') ? hsB.moveBooking : null;
    if(mb){
      const MB = G.moveBooking, C = D.moveBooking;
      MB.active = mb.active === true;
      MB.homeId = (typeof mb.homeId === 'string') ? mb.homeId.slice(0, 32) : '';
      MB.homeName = (typeof mb.homeName === 'string') ? mb.homeName.slice(0, 32) : '';
      MB.stage = (mb.stage === 'monthly' || mb.stage === 'jeonse' || mb.stage === 'own') ? mb.stage : '';
      MB.quoteId = (typeof mb.quoteId === 'string') ? mb.quoteId.slice(0, 16) : '';
      MB.quoteName = (typeof mb.quoteName === 'string') ? mb.quoteName.slice(0, 32) : '';
      MB.dateId = (typeof mb.dateId === 'string') ? mb.dateId.slice(0, 16) : '';
      MB.bookDay = Math.max(0, Math.round(Number(mb.bookDay) || 0));
      MB.moveDay = Math.max(0, Math.round(Number(mb.moveDay) || 0));
      MB.cost = Math.max(0, Math.round(Number(mb.cost) || 0));
      MB.settledDay = Math.max(0, Math.round(Number(mb.settledDay) || 0));
      MB.status = (typeof mb.status === 'string') ? mb.status.slice(0, 16) : '';
      MB.count = Math.max(0, Math.floor(Number(mb.count) || 0));
      MB.cancelCount = Math.max(0, Math.floor(Number(mb.cancelCount) || 0));
      MB.penaltyPaid = Math.max(0, Math.round(Number(mb.penaltyPaid) || 0));
      MB.damagePaid = Math.max(0, Math.round(Number(mb.damagePaid) || 0));
      MB.lastHomeId = (typeof mb.lastHomeId === 'string') ? mb.lastHomeId.slice(0, 32) : '';
      MB.lastStage = (mb.lastStage === 'monthly' || mb.lastStage === 'jeonse' || mb.lastStage === 'own') ? mb.lastStage : '';
      MB.lastQuoteId = (typeof mb.lastQuoteId === 'string') ? mb.lastQuoteId.slice(0, 16) : '';
      MB.lastMoveDay = Math.max(0, Math.round(Number(mb.lastMoveDay) || 0));
      MB.lastCost = Math.max(0, Math.round(Number(mb.lastCost) || 0));
      MB.downgraded = mb.downgraded === true;
      MB.remindDay = Math.max(0, Math.round(Number(mb.remindDay) || 0));   // 🛎️ v72 이사 예약 D-1/D-0 리마인드 마지막 표시일
      if(MB.active){
        const hmB = D.homes.find(h => h.id === MB.homeId);
        if(!C.quotes.some(q => q.id === MB.quoteId)) MB.quoteId = C.defaultQuoteId;
        if(!hmB || !hmB.stages || !hmB.stages[MB.stage] || !(MB.moveDay > 0)){ MB.active = false; MB.status = 'invalid'; }   // 깨진 예약은 안전 정리(소급 차감 0)
      }
    }
  }
  // 🏦 v35 전세자금대출 (sr3d.jeonseLoan v1) — 구세이브(없음)는 잔액 0 · 기존 housing rec.loan(자가 주담대)과 별도 관리(이중 차감 0) · 과거 납입일은 미래 보정(소급 0)
  // 🏦 v36 변동금리·대환·월세 전환 필드 추가(구세이브·v35 저장분은 baseApr=rate 승계 · refi/conv 0 · 소급 0)
  {
    const jl = S.get('jeonseLoan', null);
    const JL = jeonseLoanDefaults();
    if(jl && typeof jl === 'object'){
      JL.principal = Math.max(0, Math.round(Number(jl.principal) || 0));
      JL.rate = (Number(jl.rate) > 0 && isFinite(Number(jl.rate))) ? Number(jl.rate) : 0;
      JL.baseApr = (Number(jl.baseApr) > 0 && isFinite(Number(jl.baseApr))) ? Number(jl.baseApr) : 0;
      JL.rateType = 'var';
      JL.homeId = (typeof jl.homeId === 'string' && jl.homeId) ? jl.homeId : null;
      JL.nextPayDay = Math.max(0, Math.round(Number(jl.nextPayDay) || 0));
      JL.overdueCount = Math.max(0, Math.floor(Number(jl.overdueCount) || 0));
      JL.totalInterestPaid = Math.max(0, Math.round(Number(jl.totalInterestPaid) || 0));
      JL.refiCount = Math.max(0, Math.floor(Number(jl.refiCount) || 0));
      JL.refiCooldownDay = Math.max(0, Math.round(Number(jl.refiCooldownDay) || 0));
      JL.lastRefiDay = Math.max(0, Math.round(Number(jl.lastRefiDay) || 0));
      JL.refiFeePaid = Math.max(0, Math.round(Number(jl.refiFeePaid) || 0));
      JL.rateChangeDay = Math.max(0, Math.round(Number(jl.rateChangeDay) || 0));
      JL.ratePrev = (Number(jl.ratePrev) > 0 && isFinite(Number(jl.ratePrev))) ? Number(jl.ratePrev) : 0;
      JL.convCount = Math.max(0, Math.floor(Number(jl.convCount) || 0));
      // 🏦 v37 납입 유예 · 속보 알림 · 매수 전환 필드 (v36 구세이브는 0/빈값 승계 · 소급 0)
      JL.deferCount = Math.max(0, Math.floor(Number(jl.deferCount) || 0));
      JL.lastDeferDay = Math.max(0, Math.round(Number(jl.lastDeferDay) || 0));
      JL.deferUntilDay = Math.max(0, Math.round(Number(jl.deferUntilDay) || 0));
      JL.deferSurcharge = jl.deferSurcharge ? 1 : 0;
      JL.rateAlertUid = (typeof jl.rateAlertUid === 'string') ? jl.rateAlertUid.slice(0, 48) : '';
      JL.rateAlertDay = Math.max(0, Math.round(Number(jl.rateAlertDay) || 0));
      JL.toOwnCount = Math.max(0, Math.floor(Number(jl.toOwnCount) || 0));
      JL.lastHomeId = (typeof jl.lastHomeId === 'string' && jl.lastHomeId) ? jl.lastHomeId : null;
      // 🏦 v39 만기 연장 필드 (v38 이하 구세이브는 0 승계 · 소급 0)
      JL.maturityDay = Math.max(0, Math.round(Number(jl.maturityDay) || 0));
      JL.extCount = Math.max(0, Math.floor(Number(jl.extCount) || 0));
      JL.lastExtDay = Math.max(0, Math.round(Number(jl.lastExtDay) || 0));
      JL.extFeePaid = Math.max(0, Math.round(Number(jl.extFeePaid) || 0));
      JL.extRecalcCount = Math.max(0, Math.floor(Number(jl.extRecalcCount) || 0));
      // 🏦 v46 연체 필드 (v45 이하 구세이브는 0 승계 · 소급 0)
      JL.unpaidInterest = Math.max(0, Math.round(Number(jl.unpaidInterest) || 0));
      JL.delinquencies = Math.max(0, Math.floor(Number(jl.delinquencies) || 0));
      JL.delinqSinceDay = Math.max(0, Math.round(Number(jl.delinqSinceDay) || 0));
      JL.lastDelinqDay = Math.max(0, Math.round(Number(jl.lastDelinqDay) || 0));
      JL.delinqPaid = Math.max(0, Math.round(Number(jl.delinqPaid) || 0));
      JL.delinqPayCount = Math.max(0, Math.floor(Number(jl.delinqPayCount) || 0));
      // 🚨 v49 기한이익상실(EOD) · 긴급 분할상환 약정 필드 (v48 이하 구세이브는 0 승계 · 소급 0)
      JL.eodDay = Math.max(0, Math.round(Number(jl.eodDay) || 0));
      JL.eodNoticeDay = Math.max(0, Math.round(Number(jl.eodNoticeDay) || 0));
      JL.eodDefaultDay = Math.max(0, Math.round(Number(jl.eodDefaultDay) || 0));
      JL.eodDefaultCount = Math.max(0, Math.floor(Number(jl.eodDefaultCount) || 0));
      JL.workoutCount = Math.max(0, Math.floor(Number(jl.workoutCount) || 0));
      JL.lastWorkoutDay = Math.max(0, Math.round(Number(jl.lastWorkoutDay) || 0));
      JL.workoutUntilDay = Math.max(0, Math.round(Number(jl.workoutUntilDay) || 0));
    }
    if(JL.principal > 0){
      if(!(JL.rate > 0)) JL.rate = jeonseLoanApr();
      if(!(JL.baseApr > 0)) JL.baseApr = JL.rate;          // v35 구세이브: 실행 당시 금리를 계약 기준금리로 승계(소급 0)
      if(JL.baseApr > 0 && JL.rate <= 0) JL.rate = JL.baseApr;
      if(!JL.homeId){ const jh0 = jeonseGuardHome(); if(jh0) JL.homeId = jh0; }
      if(!(JL.nextPayDay > G.day)) JL.nextPayDay = G.day + D.jeonseLoan.cycleDays;   // 과거 납입일 미래 보정(소급 0)
      if(JL.deferCount > D.jeonseLoan.deferMax) JL.deferCount = D.jeonseLoan.deferMax;
      if(!(JL.maturityDay > 0)){ const jgL = G.jeonseGuard; JL.maturityDay = (jgL && jgL.renewalDay > 0) ? jgL.renewalDay : G.day + D.jeonseGuard.renewalCycleDays; }   // 🏦 v39 기본 만기 = 현재 전세 계약 갱신일(과거 소급 0)
      if(JL.unpaidInterest > 0){ if(!(JL.delinqSinceDay > 0)) JL.delinqSinceDay = G.day; if(!(JL.delinquencies > 0)) JL.delinquencies = 1; }
      else { JL.delinquencies = 0; JL.delinqSinceDay = 0; }   // v46 — 미납 이자 없으면 연체 상태 아님(구세이브 안전)
      // 🚨 v49 장기 연체(3회↑)인데 eodDay가 없으면(구세이브·구버전) 오늘부터 D-15 카운트다운(과거 소급 0) · 3회 미만이면 예고·약정 잔여만 정리
      if(JL.unpaidInterest > 0 && JL.delinquencies >= D.jeonseLoan.eodCount){
        if(!(JL.eodDay > 0)){ JL.eodDay = G.day + D.jeonseLoan.eodDays; JL.eodNoticeDay = G.day; }
      } else { JL.eodDay = 0; JL.eodNoticeDay = 0; }
      if(JL.workoutCount > D.jeonseLoan.workoutMax) JL.workoutCount = D.jeonseLoan.workoutMax;
    } else { jeonseLoanClear(JL); }
    G.jeonseLoan = JL;
  }
  // 🏦 v23 파킹통장·적금 (sr3d.savings v1)
  {
    const sv = S.get('savings', null);
    const SV = savingsDefaults();
    if(sv && typeof sv === 'object'){
      if(typeof sv.parkingBal === 'number' && isFinite(sv.parkingBal)) SV.parkingBal = clamp(Math.round(sv.parkingBal), 0, D.savings.parking.cap);
      if(typeof sv.parkingAccrued === 'number' && isFinite(sv.parkingAccrued)) SV.parkingAccrued = Math.max(0, Math.round(sv.parkingAccrued));
      SV.goal300k = sv.goal300k === true;
      const tm = sv.term;
      if(tm && typeof tm === 'object' && tm.active === true && D.savings.installment.monthlyOpts.indexOf(Number(tm.monthly)) >= 0){
        SV.term = {active:true,
          monthly: Number(tm.monthly),
          monthsPaid: clamp(Math.floor(Number(tm.monthsPaid) || 0), 0, D.savings.installment.months),
          totalPaid: Math.max(0, Math.round(Number(tm.totalPaid) || 0)),
          startDay: Math.max(0, Math.round(Number(tm.startDay) || G.day)),
          skipped: Math.max(0, Math.floor(Number(tm.skipped) || 0))};
        if(SV.term.monthsPaid >= D.savings.installment.months) SV.term.active = false;   // 만기 납입 완료된 잔여 세이브는 비활성 처리
      }
    }
    G.savings = SV;
  }
  // 🎭 v19 현실 세태 랜덤 이벤트 · 멘탈/평판 (sr3d.life v1)
  {
    const lf = S.get('life', null);
    const L = lifeDefaults();
    if(lf && typeof lf === 'object'){
      if(typeof lf.mental === 'number' && isFinite(lf.mental)) L.mental = clamp(lf.mental, 0, 100);
      if(typeof lf.rep === 'number' && isFinite(lf.rep)) L.rep = clamp(lf.rep, 0, 100);
      if(typeof lf.nextMin === 'number' && isFinite(lf.nextMin)) L.nextMin = lf.nextMin;
      if(lf.seen && typeof lf.seen === 'object'){
        for(const k of Object.keys(lf.seen)){
          if(D.events.some(e => e.id === k) && typeof lf.seen[k] === 'number' && isFinite(lf.seen[k])) L.seen[k] = Math.floor(lf.seen[k]);
        }
      }
      if(Array.isArray(lf.log)){
        L.log = lf.log.filter(x => x && typeof x === 'object' && typeof x.id === 'string' && D.events.some(e => e.id === x.id))
          .map(x => ({day:Number(x.day) || 0, id:x.id, choice:Math.max(0, Math.floor(Number(x.choice) || 0))})).slice(-D.life.logMax);
      }
      if(lf.fuel && typeof lf.fuel === 'object'){
        for(const k of ['scooter','bike','super']){ const v = Number(lf.fuel[k]); if(isFinite(v)) L.fuel[k] = clamp(v, 0, 100); }
      }
      L.fuelWarned = lf.fuelWarned === true;
      if(typeof lf.cond === 'number' && isFinite(lf.cond)) L.cond = clamp(lf.cond, 0, 100);
      L.condWarned = lf.condWarned === true;
      if(lf.ins && typeof lf.ins === 'object'){
        L.ins.level = clamp(Math.floor(Number(lf.ins.level) || 0), 0, 3);
        L.ins.streak = Math.max(0, Math.floor(Number(lf.ins.streak) || 0));
        L.ins.cleanToday = lf.ins.cleanToday !== false;
      }
    }
    // nextMin = 절대 게임분(G.day×1440 + G.timeMin — 자정 wrap에도 끊기지 않음) · 저장 시각이 지났으면 첫 이벤트를 다시 잡는다
    if(!(L.nextMin > gameAbsMin())) L.nextMin = Math.round(gameAbsMin() + D.life.firstDelay);
    G.life = L;
  }
  G.stats.spent = (G.stats.spent || 0);
  G.stats.net = (G.stats.net || 0);
}
function saveProfile(){
  S.set('cash', G.cash); S.set('hunger', Math.round(G.hunger)); S.set('energy', Math.round(G.energy));
  S.set('scooterLv', G.scooterLv); S.set('boxLv', G.boxLv);
  S.set('outfit', G.outfit); S.set('owned', G.owned); S.set('homes', G.homes); S.set('homeId', G.homeId);
  S.set('vehicles', G.vehicles); S.set('vehicle', G.vehicle);
  S.set('cosmetics', G.cosmetics); S.set('cosmetic', G.cosmetic); S.set('furniture', G.furniture);
  S.set('furnPlaced', Array.isArray(G.furnPlaced) ? G.furnPlaced : G.furniture.slice());
  S.set('gems', G.gems); S.set('gemWelcome', !!G.gemWelcome);
  S.set('adFree', !!G.adFree); S.set('starterPack', !!G.starterPack); S.set('welcomeBadge', !!G.welcomeBadge);
  if(G.firstPlayTs) S.set('firstPlayTs', G.firstPlayTs);
  S.set('adDelivCount', G.adDelivCount || 0);
  S.set('dailyAdGemDate', G.dailyAdGemDate || '');
  S.set('attendDay', G.attendDay || 0); S.set('attendLastDate', G.attendLastDate || '');
  S.set('stats', G.stats); S.set('buffs', {cine:Math.round(G.buffs.cine), rest:Math.round(G.buffs.rest), meal:Math.round(G.buffs.meal||0), date:Math.round(G.buffs.date||0)});
  S.set('sound', G.sound);
  S.set('day', G.day);
  S.set('pos', {x:Math.round(G.pos.x*10)/10, z:Math.round(G.pos.z*10)/10, yaw:Math.round(G.pos.yaw*100)/100});
  S.set('gender', G.gender);
  S.set('bgmVol', Math.round(G.settings.bgmVol)); S.set('sfxVol', Math.round(G.settings.sfxVol));
  S.set('haptics', !!G.settings.haptics); S.set('quality', G.settings.quality);
  S.set('softSteer', G.settings.softSteer !== false);   // v87 — 주행 보정(소프트 핸들링) ON/OFF 영속
  S.set('mood', G.settings.mood || 'bluehour'); S.set('healView', !!G.healView);
  S.set('healPost', G.healPost);
  S.set('quests', G.quests);
  // 🧾 v16 현실 가계부 저장 (kmRaw·fuelRaw는 소수 1자리 반올림)
  if(G.ledger){
    const t = G.ledger.today;
    S.set('ledger', {v:1, day:G.ledger.day, unseen:(G.ledger.unseen == null ? null : G.ledger.unseen),
      today:Object.assign({}, t, {kmRaw:Math.round((t.kmRaw||0)*10)/10, fuelRaw:Math.round((t.fuelRaw||0)*10)/10}),
      history:G.ledger.history});
  }
  // 🏠 v18 내 집 마련 계단 저장 (sr3d.housing v1) · v29 주담대 mortgage(entries 안) · v30 취득가 boughtPrice · 상환 기간 term
  if(G.housing){
    S.set('housing', {v:1, entries:G.housing, peak:(G.housingMeta && G.housingMeta.peak) || 0, reached:(G.housingMeta && G.housingMeta.reached) || {}, term: mortgageTerm(), recovery: jeonseRecoverySaveObj(), moveBooking: moveBookingSaveObj()});
  }
  // 🏠 v30 주택 시세 변동 저장 (sr3d.homeMarket v1) — nextCycleDay · indices · lastDelta
  if(G.homeMarket){
    const HM = G.homeMarket;
    S.set('homeMarket', {v:1, nextCycleDay:Math.round(HM.nextCycleDay || 0), indices:Object.assign({}, HM.indices || {}), lastDelta:Object.assign({}, HM.lastDelta || {})});
  }
  // 🏦 v23 파킹통장·적금 저장 (sr3d.savings v1)
  if(G.savings){
    const SV = G.savings, T = SV.term || {};
    S.set('savings', {v:1, parkingBal:Math.round(SV.parkingBal || 0), parkingAccrued:Math.round(SV.parkingAccrued || 0), goal300k:!!SV.goal300k,
      term:{active:!!T.active, monthly:T.monthly || 0, monthsPaid:T.monthsPaid || 0, totalPaid:T.totalPaid || 0, startDay:T.startDay || 0, skipped:T.skipped || 0}});
  }
  // 💳 v24 신용점수 · 마이너스 통장 저장 (sr3d.credit v1)
  if(G.credit){
    S.set('credit', {v:1, score:Math.round(G.credit.score), overdraft:Math.round(G.credit.overdraft || 0),
      odAccrued:Math.round(G.credit.odAccrued || 0), delinquencies:G.credit.delinquencies || 0});
  }
  // 💳 v25 신용카드 · 할부 저장 (sr3d.card v1)
  if(G.card){
    const CD = G.card;
    S.set('card', {v:1, balance:Math.round(CD.balance || 0), unpaid:Math.round(CD.unpaid || 0), nextBillDay:Math.round(CD.nextBillDay || 0),
      cleanStreakDays:CD.cleanStreakDays || 0,
      installments:CD.installments.map(it=>({id:it.id, label:it.label, total:it.total, remaining:it.remaining, monthly:it.monthly, monthsLeft:it.monthsLeft})),
      history:CD.history.slice(-D.card.historyMax)});
  }
  // 🚗 v26 차량 할부 저장 (sr3d.autoloan v1)
  if(G.autoloan){
    const AL = G.autoloan;
    S.set('autoloan', {v:1, active:!!AL.active, vehId:AL.vehId || null, label:AL.label || '',
      principal:Math.round(AL.principal || 0), remaining:Math.round(AL.remaining || 0), monthly:Math.round(AL.monthly || 0),
      apr:AL.apr || 0, monthsTotal:AL.monthsTotal || 0, monthsLeft:AL.monthsLeft || 0,
      nextBillDay:Math.round(AL.nextBillDay || 0), missCount:AL.missCount || 0, totalPaid:Math.round(AL.totalPaid || 0)});
  }
  // 🚗 v27 자동차세·감가·중고 시세 저장 (sr3d.carlife v1)
  if(G.carLife){
    const CL = G.carLife;
    S.set('carlife', {v:1, acquiredDay:Object.assign({}, CL.acquiredDay || {}), nextTaxDay:Math.round(CL.nextTaxDay || 0),
      lastTaxPaid:Math.round(CL.lastTaxPaid || 0), totalSold:Math.round(CL.totalSold || 0)});
  }
  // 🧾 v28 프리랜서 세금 · 건강보험 저장 (sr3d.taxlife v1)
  if(G.taxLife){
    const TL = G.taxLife;
    S.set('taxlife', {v:1, withheldYtd:Math.round(TL.withheldYtd || 0), grossYtd:Math.round(TL.grossYtd || 0), monthGross:Math.round(TL.monthGross || 0),
      nextNhiDay:Math.round(TL.nextNhiDay || 0), nextTaxDay:Math.round(TL.nextTaxDay || 0), unpaidNhi:Math.round(TL.unpaidNhi || 0), unpaidTax:Math.round(TL.unpaidTax || 0),
      unpaidProp:Math.round(TL.unpaidProp || 0),
      totalRefunded:Math.round(TL.totalRefunded || 0), totalTaxPaid:Math.round(TL.totalTaxPaid || 0)});
  }
  // 🏠 v32 보유세(재산세) 저장 (sr3d.propertyTax v1)
  if(G.propertyTax){
    const PT = G.propertyTax;
    S.set('propertyTax', {v:1, nextDueDay:Math.round(PT.nextDueDay || 0), lastPaid:Math.round(PT.lastPaid || 0), totalPaid:Math.round(PT.totalPaid || 0)});
  }
  // 🛡️ v33 전세보증보험·계약갱신 저장 (sr3d.jeonseGuard v1 · v34 pendingDeposit/pendingReturnDay/ownerOccupy 포함)
  if(G.jeonseGuard){
    const JG = G.jeonseGuard;
    S.set('jeonseGuard', {v:1, insured:!!JG.insured, paidAt:Math.round(JG.paidAt || 0), expiresDay:Math.round(JG.expiresDay || 0),
      renewalDay:Math.round(JG.renewalDay || 0), renewalUsed:!!JG.renewalUsed, lastEventDay:Math.round(JG.lastEventDay || 0),
      pendingDeposit:Math.round(JG.pendingDeposit || 0), pendingReturnDay:Math.round(JG.pendingReturnDay || 0), ownerOccupy:!!JG.ownerOccupy,
      moveOutDay:Math.round(JG.moveOutDay || 0), moveNoticeDay:Math.round(JG.moveNoticeDay || 0), moveDoneDay:Math.round(JG.moveDoneDay || 0),
      movePkg:(typeof JG.movePkg === 'string' ? JG.movePkg : ''), moveCost:Math.round(JG.moveCost || 0), moveBrokerPending:!!JG.moveBrokerPending, moveCount:Math.floor(JG.moveCount || 0),
      guaranteeRefusedDay:Math.round(JG.guaranteeRefusedDay || 0)});
  }
  // 📋 v45 입주 체크리스트 저장 (sr3d.moveChecklist v1 — D+7 마감 · 4항목 완료일 · 확정일자 600원 1회 · 올클리어 신용 +5)
  if(G.moveChecklist){
    const MC = G.moveChecklist, dd = MC.done || {};
    S.set('moveChecklist', {v:1, active:!!MC.active, homeId:(typeof MC.homeId === 'string' ? MC.homeId : ''), stage:(MC.stage === 'jeonse' || MC.stage === 'monthly') ? MC.stage : '',
      name:(typeof MC.name === 'string' ? MC.name : ''), startDay:Math.round(MC.startDay || 0), deadlineDay:Math.round(MC.deadlineDay || 0),
      done:{resident:Math.round(dd.resident || 0), stamp:Math.round(dd.stamp || 0), snap:Math.round(dd.snap || 0), utility:Math.round(dd.utility || 0)},
      stampPaid:Math.round(MC.stampPaid || 0), allClearDay:Math.round(MC.allClearDay || 0),
      missed:!!MC.missed, missedDay:Math.round(MC.missedDay || 0), disputeApplied:!!MC.disputeApplied, disputeDay:Math.round(MC.disputeDay || 0), disputeCount:Math.floor(MC.disputeCount || 0),
      count:Math.floor(MC.count || 0), lastHomeId:(typeof MC.lastHomeId === 'string' ? MC.lastHomeId : ''), lastStage:(MC.lastStage === 'jeonse' || MC.lastStage === 'monthly') ? MC.lastStage : '',
      remindDay:Math.max(0, Math.round(MC.remindDay || 0))});
  }
  // 🏦 v35/v36 전세자금대출 저장 (sr3d.jeonseLoan v1 — principal · rate · homeId · nextPayDay · overdueCount · totalInterestPaid · v36 baseApr/rateType/refi/conv)
  if(G.jeonseLoan){
    const JL = G.jeonseLoan;
    S.set('jeonseLoan', {v:1, principal:Math.round(JL.principal || 0), rate:JL.rate || 0, baseApr:JL.baseApr || 0, rateType:'var', homeId:JL.homeId || null,
      nextPayDay:Math.round(JL.nextPayDay || 0), overdueCount:Math.floor(JL.overdueCount || 0), totalInterestPaid:Math.round(JL.totalInterestPaid || 0),
      refiCount:Math.floor(JL.refiCount || 0), refiCooldownDay:Math.round(JL.refiCooldownDay || 0), lastRefiDay:Math.round(JL.lastRefiDay || 0), refiFeePaid:Math.round(JL.refiFeePaid || 0),
      rateChangeDay:Math.round(JL.rateChangeDay || 0), ratePrev:JL.ratePrev || 0, convCount:Math.floor(JL.convCount || 0),
      deferCount:Math.floor(JL.deferCount || 0), lastDeferDay:Math.round(JL.lastDeferDay || 0), deferUntilDay:Math.round(JL.deferUntilDay || 0), deferSurcharge:(JL.deferSurcharge ? 1 : 0),
      rateAlertUid:(typeof JL.rateAlertUid === 'string' ? JL.rateAlertUid : ''), rateAlertDay:Math.round(JL.rateAlertDay || 0), toOwnCount:Math.floor(JL.toOwnCount || 0), lastHomeId:JL.lastHomeId || null,
      maturityDay:Math.round(JL.maturityDay || 0), extCount:Math.floor(JL.extCount || 0), lastExtDay:Math.round(JL.lastExtDay || 0), extFeePaid:Math.round(JL.extFeePaid || 0), extRecalcCount:Math.floor(JL.extRecalcCount || 0),
      unpaidInterest:Math.round(JL.unpaidInterest || 0), delinquencies:Math.floor(JL.delinquencies || 0), delinqSinceDay:Math.round(JL.delinqSinceDay || 0), lastDelinqDay:Math.round(JL.lastDelinqDay || 0), delinqPaid:Math.round(JL.delinqPaid || 0), delinqPayCount:Math.floor(JL.delinqPayCount || 0),
      eodDay:Math.round(JL.eodDay || 0), eodNoticeDay:Math.round(JL.eodNoticeDay || 0), eodDefaultDay:Math.round(JL.eodDefaultDay || 0), eodDefaultCount:Math.floor(JL.eodDefaultCount || 0), workoutCount:Math.floor(JL.workoutCount || 0), lastWorkoutDay:Math.round(JL.lastWorkoutDay || 0), workoutUntilDay:Math.round(JL.workoutUntilDay || 0)});   // 🏦 v46 연체 필드 · 🚨 v49 EOD·약정 필드
  }
  // 📰 v17 속보 시장 상태 저장
  if(G.market){
    S.set('market', {v:1, active:G.market.active.map(a=>({id:a.id, left:a.left})), nextTick:G.market.nextTick, unseen:!!G.market.unseen, seq:Math.floor(G.market.seq || 0)});
  }
  // 🎭 v19 현실 세태 이벤트 · 멘탈/평판 저장 (sr3d.life v1)
  if(G.life){
    const L = G.life;
    S.set('life', {v:1, mental:Math.round(L.mental*10)/10, rep:Math.round(L.rep*10)/10, nextMin:Math.round(L.nextMin),
      seen:L.seen, log:L.log.slice(-D.life.logMax),
      fuel:{scooter:Math.round(L.fuel.scooter*10)/10, bike:Math.round(L.fuel.bike*10)/10, super:Math.round(L.fuel.super*10)/10},
      fuelWarned:!!L.fuelWarned, cond:Math.round(L.cond*10)/10, condWarned:!!L.condWarned, ins:L.ins});
  }
}
function saveStock(id){
  const s = G.stocks[id]; if(!s) return;
  S.set('stock.'+id, {p:Math.round(s.p*10)/10, open:s.open, hist:s.hist.map(v=>Math.round(v*10)/10), q:s.q, avg:s.avg, realized:s.realized||0, buyAt:s.buyAt||0});   // v82 — buyAt(단타 잠금 시각)
}
function saveAllStocks(){ for(const d of D.stocks) saveStock(d.id); }
function saveAll(){ saveProfile(); saveAllStocks(); }

/* ============ 💎 v61 공용 다이아 지갑 (단일 원천 = G.gems) ============
   main.js(HUD·상점·탈것·퀘스트·출석·광고) + dating.js(3D 피팅룸·옷장·소개팅 선물·애프터 연장)가
   모두 이 창구(SR.gems)로만 다이아를 읽고 쓴다.
   · spend/add/set → saveProfile() + updateHUD() + dating.js 배지(syncWallet) 즉시 반영
   · reason 은 G.stats.gemsLog(영속 집계) 와 SR.gems.log(최근 40건 메모리)에 남긴다 (새 저장 키 0) */
function gemSyncDating(){ try{ if(window.SR && SR.Dating && SR.Dating.syncWallet) SR.Dating.syncWallet(); }catch(e){} }
const GEMS_API = {
  log: [],
  get(){ return G.gems; },
  has(amount){ return G.gems >= Math.max(0, Math.floor(Number(amount) || 0)); },
  spend(amount, reason){
    const n = Math.floor(Number(amount) || 0);
    if(!isFinite(n) || n < 0 || G.gems < n) return false;
    G.gems -= n;
    if(n > 0){ const k = 'spend:' + (reason || 'unknown'); G.stats.gemsLog = (G.stats.gemsLog && typeof G.stats.gemsLog === 'object') ? G.stats.gemsLog : {}; G.stats.gemsLog[k] = (Math.floor(G.stats.gemsLog[k]) || 0) + n; GEMS_API.log.push({t:Date.now(), op:'spend', n:n, reason:reason || '', bal:G.gems}); if(GEMS_API.log.length > 40) GEMS_API.log.shift(); }
    saveProfile(); updateHUD(); gemSyncDating();
    return true;
  },
  add(amount, reason){
    const n = Math.floor(Number(amount) || 0);
    if(!isFinite(n) || n <= 0) return G.gems;
    G.gems += n;
    const k = 'add:' + (reason || 'unknown'); G.stats.gemsLog = (G.stats.gemsLog && typeof G.stats.gemsLog === 'object') ? G.stats.gemsLog : {}; G.stats.gemsLog[k] = (Math.floor(G.stats.gemsLog[k]) || 0) + n; GEMS_API.log.push({t:Date.now(), op:'add', n:n, reason:reason || '', bal:G.gems}); if(GEMS_API.log.length > 40) GEMS_API.log.shift();
    saveProfile(); updateHUD(); gemSyncDating();
    return G.gems;
  },
  set(amount, reason){
    const n = Math.max(0, Math.floor(Number(amount) || 0));
    if(!isFinite(n)) return G.gems;
    G.gems = n;
    GEMS_API.log.push({t:Date.now(), op:'set', n:n, reason:reason || '', bal:G.gems}); if(GEMS_API.log.length > 40) GEMS_API.log.shift();
    saveProfile(); updateHUD(); gemSyncDating();
    return G.gems;
  },
  sync(){ G.gems = Math.max(0, Math.floor(Number(G.gems) || 0)); updateHUD(); gemSyncDating(); return G.gems; }
};
SR.gems = GEMS_API;

/* ============ 🏆 v83 주간 배달 랭킹 (KST ISO 주 · 실제 접속 라이더 기준 · 1·2·3위 다이아 50·30·10) ============
   · 저장: localStorage sr3d.weeklyRank — {v, weekKey, weeklyDeliveries, weeklyUpdatedAt, board[], lastWeekResult, claimedWeeks{}}
   · weekKey = ISO 주(KST 월요일 00:00 ~ 일요일 23:59 · 예 2026-W53). 주가 바뀌면 지난주 보드를 스냅샷해 lastWeekResult 로 확정하고 이번 주 카운터 0 으로 롤오버.
   · 랭킹 참가자 = 나(이번 주 weeklyDeliveries) + multiplayer.js 로 실제 동기화된 접속 라이더(board · rank_sync / pos / presence). 가짜 봇·더미 0.
   · 정렬: count 내림차순 → 동점 시 updatedAt 오름차순(먼저 그 건수에 도달=선달성) → 닉네임 사전순 → id.
   · 보상: 지난주 1위 50💎 · 2위 30💎 · 3위 10💎 — 지난주에 실제 배달 1건 이상 기록한 참가자만 순위 포함.
     수령 1회만(SR.gems.add → 단일 다이아 지갑 · claimedWeeks[weekKey]=true 로 중복 차단). */
const WR_KEY = 'weeklyRank';
const WR_REWARDS = [50, 30, 10];
const WR_TZ_MS = 9 * 3600 * 1000;   // KST
let WR_STATE = null;
let WR_REFRESH_RAF = 0;
function wrPad2(n){ return (n < 10 ? '0' : '') + n; }
/* ISO 주 번호 — KST 기준. ms 는 epoch(ms). 예: 2026-12-30 KST → '2026-W53' */
function wrIsoWeek(ms){
  const t = (ms == null ? Date.now() : Number(ms));
  const d = new Date(t + WR_TZ_MS);
  const thu = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dow = (thu.getUTCDay() + 6) % 7;                 // Mon=0 … Sun=6
  thu.setUTCDate(thu.getUTCDate() - dow + 3);              // 이 주의 목요일
  const yr = thu.getUTCFullYear();
  const jan4 = new Date(Date.UTC(yr, 0, 4));
  const jan4Dow = (jan4.getUTCDay() + 6) % 7;
  const w1 = Date.UTC(yr, 0, 4 - jan4Dow);                 // 1주차 월요일
  const wk = Math.round((thu.getTime() - w1) / (7 * 86400000)) + 1;
  return yr + '-W' + wrPad2(wk);
}
/* KST ISO 주 범위(월요일 00:00 ~ 일요일 23:59:59.999) + 표시 라벨 */
function wrWeekRangeByKey(key){
  const m = /^(\d{4})-W(\d{2})$/.exec(String(key || '')); if(!m) return null;
  const yr = Number(m[1]), wk = Number(m[2]);
  const jan4 = new Date(Date.UTC(yr, 0, 4));
  const jan4Dow = (jan4.getUTCDay() + 6) % 7;
  const monUtc = Date.UTC(yr, 0, 4 - jan4Dow) + (wk - 1) * 7 * 86400000;
  const sunUtc = monUtc + 6 * 86400000;
  const mon = new Date(monUtc), sun = new Date(sunUtc);
  const mm = mon.getUTCMonth() + 1, md = mon.getUTCDate(), sm = sun.getUTCMonth() + 1, sd = sun.getUTCDate();
  return {key:key, startMs:(monUtc - WR_TZ_MS), endMs:(sunUtc + 86400000 - 1 - WR_TZ_MS),
    label:mm + '월 ' + md + '일(월) ~ ' + sm + '월 ' + sd + '일(일)', compact:mm + '/' + md + '~' + sm + '/' + sd,
    start:mon.getUTCFullYear() + '-' + wrPad2(mm) + '-' + wrPad2(md), end:sun.getUTCFullYear() + '-' + wrPad2(sm) + '-' + wrPad2(sd)};
}
function wrWeekInfo(ms){
  const t = (ms == null ? Date.now() : Number(ms));
  return wrWeekRangeByKey(wrIsoWeek(t));
}
function wrMyId(){
  try{ if(window.SR && SR.MP && SR.MP.uid){ const u = SR.MP.uid(); if(typeof u === 'string' && u.length >= 4) return u; } }catch(e){}
  try{ const v = S.get('chat.uid', ''); if(typeof v === 'string' && v.length >= 4) return v; }catch(e){}
  return 'rider-local';
}
function wrMyNick(){
  try{ if(window.SR && SR.MP && SR.MP.nick){ const n = SR.MP.nick(); if(typeof n === 'string' && n.length >= 1) return n; } }catch(e){}
  try{ const v = S.get('chat.nick', ''); if(typeof v === 'string' && v.length >= 1) return v; }catch(e){}
  return '서울라이더';
}
function wrMyGender(){ return (G.gender === 'female') ? 'f' : 'm'; }
function wrDefaults(){ return {v:1, weekKey:'', weeklyDeliveries:0, weeklyUpdatedAt:0, board:[], lastWeekResult:null, claimedWeeks:{}}; }
function wrNormalize(w){
  const d = wrDefaults();
  if(!w || typeof w !== 'object') return d;
  d.weekKey = (typeof w.weekKey === 'string' && /^\d{4}-W\d{2}$/.test(w.weekKey)) ? w.weekKey : '';
  d.weeklyDeliveries = Math.max(0, Math.min(99999, Math.floor(Number(w.weeklyDeliveries) || 0)));
  d.weeklyUpdatedAt = Math.max(0, Math.round(Number(w.weeklyUpdatedAt) || 0));
  d.board = [];
  if(Array.isArray(w.board)) for(const r of w.board){
    if(!r || typeof r !== 'object') continue;
    const id = String(r.id || ''); if(!id) continue;
    d.board.push({id:id, nick:String(r.nick == null ? '라이더' : r.nick).slice(0, 12), gender:(r.gender === 'f' ? 'f' : 'm'),
      weekKey:(typeof r.weekKey === 'string' ? r.weekKey : ''), count:Math.max(0, Math.min(99999, Math.floor(Number(r.count) || 0))),
      updatedAt:Math.max(0, Math.round(Number(r.updatedAt) || 0))});
  }
  d.lastWeekResult = null;
  if(w.lastWeekResult && typeof w.lastWeekResult === 'object' && typeof w.lastWeekResult.weekKey === 'string'){
    const L = w.lastWeekResult, rows = [];
    if(Array.isArray(L.rows)) for(const r of L.rows){
      if(!r || !r.id) continue;
      rows.push({id:String(r.id), nick:String(r.nick == null ? '라이더' : r.nick).slice(0, 12), gender:(r.gender === 'f' ? 'f' : 'm'),
        count:Math.max(0, Math.floor(Number(r.count) || 0)), rank:Math.max(1, Math.floor(Number(r.rank) || 0))});
    }
    d.lastWeekResult = {weekKey:L.weekKey, start:(typeof L.start === 'string' ? L.start : ''), end:(typeof L.end === 'string' ? L.end : ''),
      label:(typeof L.label === 'string' ? L.label : ''), compact:(typeof L.compact === 'string' ? L.compact : ''), rows:rows,
      total:Math.max(0, Math.floor(Number(L.total) || rows.length)), meId:(typeof L.meId === 'string' ? L.meId : ''),
      meRank:Math.max(0, Math.floor(Number(L.meRank) || 0)), meCount:Math.max(0, Math.floor(Number(L.meCount) || 0)),
      reward:Math.max(0, Math.floor(Number(L.reward) || 0)), claimed:!!L.claimed, claimedAt:Math.max(0, Math.round(Number(L.claimedAt) || 0)),
      at:Math.max(0, Math.round(Number(L.at) || 0))};
  }
  d.claimedWeeks = {};
  if(w.claimedWeeks && typeof w.claimedWeeks === 'object') for(const k in w.claimedWeeks) if(w.claimedWeeks[k]) d.claimedWeeks[k] = true;
  return d;
}
function wrState(){
  if(!WR_STATE){ let raw = null; try{ raw = S.get(WR_KEY, null); }catch(e){} WR_STATE = wrNormalize(raw); }
  return WR_STATE;
}
function wrSave(){ try{ S.set(WR_KEY, WR_STATE); }catch(e){} }
function wrEsc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
/* 정렬: 배달 건수 내림차순 → 동점 시 updatedAt 오름차순(먼저 달성=선달성) → 닉네임 사전순 → id */
function wrSortCmp(a, b){
  const ca = Number(a.count) || 0, cb = Number(b.count) || 0;
  if(cb !== ca) return cb - ca;
  const ta = Number(a.updatedAt) || 0, tb = Number(b.updatedAt) || 0;
  if(ta !== tb) return ta - tb;
  const na = String(a.nick || ''), nb = String(b.nick || '');
  if(na !== nb) return na < nb ? -1 : 1;
  const ia = String(a.id || ''), ib = String(b.id || '');
  return ia < ib ? -1 : (ia > ib ? 1 : 0);
}
function wrBoardSig(st){
  let s = ''; for(const r of (st.board || [])) s += r.id + ':' + r.count + ':' + r.updatedAt + ':' + r.nick + ':' + r.gender + '|';
  return s;
}
/* v83 — 참여 라이더(실제 접속·동기화) 목록에서 나 + 기록된 라이더만 순위로 병합 */
function wrRows(){
  const st = wrState(); const meId = wrMyId(); const rows = [];
  rows.push({id:meId, nick:wrMyNick(), gender:wrMyGender(), count:Math.max(0, Math.floor(st.weeklyDeliveries || 0)),
    updatedAt:Number(st.weeklyUpdatedAt) || 0, me:true});
  for(const r of (st.board || [])){
    if(!r || !r.id || r.id === meId) continue;
    if(r.weekKey && r.weekKey !== st.weekKey) continue;
    if((Number(r.count) || 0) <= 0) continue;
    rows.push({id:r.id, nick:r.nick || '라이더', gender:(r.gender === 'f' ? 'f' : 'm'), count:Math.floor(r.count),
      updatedAt:Number(r.updatedAt) || 0, me:false});
  }
  rows.sort(wrSortCmp);
  for(let i = 0; i < rows.length; i++) rows[i].rank = i + 1;
  return rows;
}
function wrPrevSnapshot(st, prevKey){
  const meId = wrMyId(); const rows = [];
  const myCount = Math.max(0, Math.floor(st.weeklyDeliveries || 0));
  if(myCount > 0) rows.push({id:meId, nick:wrMyNick(), gender:wrMyGender(), count:myCount, updatedAt:Number(st.weeklyUpdatedAt) || 0});
  for(const r of (st.board || [])){
    if(!r || !r.id || r.id === meId) continue;
    if(r.weekKey && r.weekKey !== prevKey) continue;
    const c = Math.max(0, Math.floor(Number(r.count) || 0));
    if(c > 0) rows.push({id:r.id, nick:r.nick || '라이더', gender:(r.gender === 'f' ? 'f' : 'm'), count:c, updatedAt:Number(r.updatedAt) || 0});
  }
  rows.sort(wrSortCmp);
  for(let i = 0; i < rows.length; i++) rows[i].rank = i + 1;
  const mi = rows.findIndex(r => r.id === meId);
  const meRank = mi >= 0 ? (mi + 1) : 0;
  const reward = (meRank >= 1 && meRank <= 3) ? WR_REWARDS[meRank - 1] : 0;
  const rg = wrWeekRangeByKey(prevKey);
  return {weekKey:prevKey, start:rg ? rg.start : '', end:rg ? rg.end : '', label:rg ? rg.label : '', compact:rg ? rg.compact : '',
    rows:rows.map(r=>({id:r.id, nick:r.nick, gender:r.gender, count:r.count, rank:r.rank})), total:rows.length,
    meId:meId, meRank:meRank, meCount:myCount, reward:reward, claimed:false, claimedAt:0, at:Date.now()};
}
/* 주간 롤오버: 저장된 weekKey 와 현재 KST ISO 주가 다르면 지난주 결과를 lastWeekResult 로 확정하고 이번 주 0 으로 초기화 */
function wrEnsureWeek(nowMs){
  const st = wrState();
  const t = (nowMs == null ? Date.now() : Number(nowMs));
  const wk = wrIsoWeek(t);
  if(!st.weekKey){
    st.weekKey = wk; st.weeklyDeliveries = 0; st.weeklyUpdatedAt = 0; st.board = [];
    wrSave();
    return false;
  }
  if(st.weekKey === wk) return false;
  st.lastWeekResult = wrPrevSnapshot(st, st.weekKey);
  st.weekKey = wk; st.weeklyDeliveries = 0; st.weeklyUpdatedAt = 0; st.board = [];
  wrSave();
  return true;
}
/* v83 — 멀티플레이(rank_sync · pos · presence)에서 받은 실제 라이더 주간 기록 병합 (봇·더미 0) */
function wrOnPeer(e){
  if(!e || typeof e !== 'object') return false;
  const id = String(e.id || ''); if(!id) return false;
  if(id === wrMyId()) return false;
  const st = wrState();
  const wk = wrIsoWeek(Date.now());
  if(st.weekKey !== wk) wrEnsureWeek();
  if(typeof e.weekKey !== 'string' || e.weekKey !== st.weekKey) return false;
  const count = Math.max(0, Math.min(99999, Math.floor(Number(e.count) || 0)));
  const updatedAt = Math.max(0, Math.round(Number(e.updatedAt) || 0));
  const nick = String(e.nick == null ? '' : e.nick).replace(/[<>\r\n]/g, '').trim().slice(0, 12) || '라이더';
  const gender = (e.gender === 'f' || e.gender === 'female') ? 'f' : 'm';
  const before = wrBoardSig(st);
  let row = null;
  for(const r of st.board) if(r.id === id){ row = r; break; }
  if(!row){
    if(count <= 0) return false;
    st.board.push({id:id, nick:nick, gender:gender, weekKey:st.weekKey, count:count, updatedAt:updatedAt || Date.now()});
  } else {
    if(count > row.count){ row.count = count; row.updatedAt = updatedAt || Date.now(); }
    else if(count === row.count && updatedAt > 0 && (!row.updatedAt || updatedAt < row.updatedAt)) row.updatedAt = updatedAt;   // 선달성 시각(더 이른 쪽) 보존
    row.nick = nick; row.gender = gender;
    if(row.count <= 0){ st.board = st.board.filter(r => r !== row); }
  }
  st.board.sort(wrSortCmp);
  if(wrBoardSig(st) !== before){ wrSave(); wrRefreshSheetIfOpen(); }
  return true;
}
/* 내가 보낼 주간 기록 {id, nick, gender, weekKey, count, updatedAt} */
function wrMyEntry(){
  const st = wrState(); wrEnsureWeek();
  return {id:wrMyId(), nick:wrMyNick(), gender:wrMyGender(), weekKey:st.weekKey,
    count:Math.max(0, Math.floor(st.weeklyDeliveries || 0)), updatedAt:Number(st.weeklyUpdatedAt) || 0};
}
/* 배달 완료 시 +1 (주가 바뀌었으면 먼저 롤오버) */
function wrOnDelivery(){
  const st = wrState(); wrEnsureWeek();
  st.weeklyDeliveries = Math.min(99999, Math.max(0, Math.floor(st.weeklyDeliveries || 0)) + 1);
  st.weeklyUpdatedAt = Date.now();
  wrSave();
  try{ if(window.SR && SR.MP && SR.MP.sendRankSync) SR.MP.sendRankSync(); }catch(e){}
  wrRefreshSheetIfOpen();
  return st.weeklyDeliveries;
}
/* 지난주 확정 보상 수령 — 1회만 · SR.gems(단일 다이아 지갑) · claimedWeeks[weekKey]=true 로 중복 차단 */
function wrClaimLastReward(){
  wrEnsureWeek();
  const st = wrState();
  const L = st.lastWeekResult;
  if(!L || !L.weekKey) return {ok:false, reason:'no_result'};
  if(st.claimedWeeks[L.weekKey] || L.claimed) return {ok:false, reason:'already', weekKey:L.weekKey};
  const rank = Math.max(0, Math.floor(Number(L.meRank) || 0));
  const reward = (rank >= 1 && rank <= 3) ? WR_REWARDS[rank - 1] : 0;
  if(reward <= 0) return {ok:false, reason:'not_top3', rank:rank, weekKey:L.weekKey};
  st.claimedWeeks[L.weekKey] = true;
  L.claimed = true; L.claimedAt = Date.now();
  wrSave();
  updateWeeklyRankBadge();   // v84 — 수령 즉시 ☰ 메뉴 '🏆 주간 랭킹' 타일 미수령 보상 배지 숨김
  const bal = GEMS_API.add(reward, 'weekly_rank:' + L.weekKey);
  try{ SR.Audio.sfx('coin'); }catch(e){}
  toast('🏆 지난주 ' + rank + '위 보상 <b>+' + reward + '💎</b> 수령 완료! (보유 💎 ' + bal + ')', 'gold', 3200);
  wrRefreshNow();   // 수령 직후 시트를 즉시 다시 그려 버튼 → 수령 완료 카드로 바꿈
  return {ok:true, reward:reward, rank:rank, weekKey:L.weekKey, bal:bal};
}
/* ============ 🏆 v84 주간 랭킹 지난주 미수령 보상 알림 배지 ============
   · hasUnclaimed() — lastWeekResult 가 있고 · 지난주 1·2·3위이고 · claimedWeeks[lastWeekKey] 가 아직 false 일 때만 true
   · ☰ 메뉴 '🏆 주간 랭킹' 타일 우상단에 +50💎/+30💎/+10💎 작은 골드·레드 배지 — 수령 즉시 사라짐 (신규 HUD 버튼 0) */
function wrUnclaimedInfo(){
  wrEnsureWeek();
  const st = wrState(), L = st.lastWeekResult;
  if(!L || !L.weekKey) return null;
  if((st.claimedWeeks && st.claimedWeeks[L.weekKey]) || L.claimed) return null;
  const rank = Math.max(0, Math.floor(Number(L.meRank) || 0));
  if(rank < 1 || rank > 3) return null;
  return {rank:rank, reward:WR_REWARDS[rank - 1], weekKey:L.weekKey};
}
function wrHasUnclaimed(){ return !!wrUnclaimedInfo(); }
const WR_TILE_ARIA = '주간 배달 랭킹 · 이번 주 배달 건수 1·2·3위 다이아 50·30·10 보상';
function updateWeeklyRankBadge(){
  const el = $('weeklyRankBadge'), tile = $('bWeeklyRank');
  const u = wrUnclaimedInfo();
  if(el){
    if(u){
      const txt = '+' + u.reward + '💎';
      if(el.textContent !== txt) el.textContent = txt;
      el.setAttribute('data-wr-reward', String(u.reward));
      el.setAttribute('data-wr-rank', String(u.rank));
      el.setAttribute('data-wr-week', u.weekKey);
      el.classList.remove('hidden');
    } else {
      el.classList.add('hidden');
      if(el.textContent) el.textContent = '';
      el.removeAttribute('data-wr-reward'); el.removeAttribute('data-wr-rank'); el.removeAttribute('data-wr-week');
    }
  }
  if(tile){
    const aria = u ? (WR_TILE_ARIA + ' · 지난주 ' + u.rank + '위 보상 +' + u.reward + ' 다이아 미수령') : WR_TILE_ARIA;
    if(tile.getAttribute('aria-label') !== aria) tile.setAttribute('aria-label', aria);
  }
  return u;
}
function wrMedal(rank){ return rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : (rank + '위'); }
function wrSheetHtml(){
  wrEnsureWeek();
  const st = wrState();
  const info = wrWeekInfo();
  const rows = wrRows();
  const meId = wrMyId();
  const active = rows.filter(r => r.count > 0).length;
  const myCount = Math.floor(st.weeklyDeliveries || 0);
  let h = '';
  h += '<div class="wr-hero" data-wr-hero="1">'
    +   '<div class="wr-hero-top"><span class="wr-week" data-wr-week="' + wrEsc(info.key) + '">' + wrEsc(info.key) + '</span>'
    +     '<span class="wr-period" data-wr-period="1">' + wrEsc(info.label) + '</span></div>'
    +   '<div class="wr-hero-sub">이번 주 내 배달 <b data-wr-mycount="1">' + myCount + '</b>건 · 참여 라이더 <b data-wr-participants="1">' + active + '</b>명 · ⏳ 일요일 23:59 마감</div>'
    +   (()=>{ const sn = safeStreakNow(), sb = safeBestNow(); const sa = '안전운전 ' + sn + '연속 · 최고 ' + sb + '연속' + (safeStreakNext(sn) ? ' · ' + safeStreakNextText(sn) : '');
            const bt = sb > 0 ? safeBestTargetText(sb) : '';   // 🏆 v91 — 최고 M연속 배지에 다음 보너스 목표(남은 건수) 툴팁/aria 보강
            const btg = bt ? safeBestNextTarget(sb) : null;
            const recPop = safeRecordPopNow() > 0 && safeRecordPopNow() === sb;   // 🏆 v92 — 신기록 직후 1회성 축하 연출
            const recHint = recPop ? ' · 🎉 신기록!' : '';
            const ba = '안전운전 최고 기록 ' + sb + '연속' + recHint + (bt ? ' · ' + bt : '');
            return '<div class="wr-safe-row"><span class="wr-safe" data-wr-safe="1" data-wr-safe-n="' + sn + '" role="status" aria-label="' + wrEsc(sa) + '" title="' + wrEsc(safeStreakNextText(sn)) + '"><span class="wr-safe-ico" aria-hidden="true">🛡️</span> 안전운전 <b data-wr-safe-count="1">' + sn + '</b>연속</span><span class="wr-safe-best' + (recPop ? ' is-record' : '') + '" data-wr-safe-best="' + sb + '"' + (recPop ? ' data-wr-record="1"' : '') + (btg ? ' data-wr-safe-target="' + btg.at + '" data-wr-safe-left="' + btg.left + '"' : '') + ' role="status" aria-label="' + wrEsc(ba) + '"' + (bt || recPop ? ' title="' + wrEsc('최고 ' + sb + '연속' + recHint + (bt ? ' · ' + bt : '')) + '"' : '') + '><span aria-hidden="true">🏆</span> 최고 <b data-wr-safe-best-count="1">' + sb + '</b>연속</span></div>' + (()=>{ const sp = safeProgInfo(sn); const spTxt = sp.cur + '/' + sp.next + ' · 다음 ' + sp.bonus.title + ' +' + U.won(sp.bonus.cash) + (sp.bonus.gems ? ' · 💎' + sp.bonus.gems : ''); const spAria = '안전운전 다음 보너스까지 ' + sp.cur + '/' + sp.next + ' (' + sp.pct + '%) · ' + spTxt; return '<div class="wr-safe-prog" data-safe-cur="' + sp.cur + '" data-safe-next="' + sp.next + '" data-safe-pct="' + sp.pct + '" role="progressbar" aria-valuemin="0" aria-valuemax="' + sp.next + '" aria-valuenow="' + sp.cur + '" aria-valuetext="' + wrEsc(spTxt) + '" aria-label="' + wrEsc(spAria) + '" title="' + wrEsc(spTxt) + '"><span class="wr-safe-prog-txt" data-safe-prog-txt="1">' + wrEsc(spTxt) + '</span><span class="wr-safe-prog-track" aria-hidden="true"><i class="wr-safe-prog-fill" style="width:' + sp.pct + '%"></i></span></div>'; })(); })()   // 🛡️ v89 안전운전 연속 배지(신규 HUD 버튼 0 · 비버튼 44px↑) · 🏆 v90 최고 기록 · v91 다음 목표 툴팁 · v92 신기록 축하 연출 · 🔔 v93 다음 보너스 미니 진행 바(.wr-safe-prog)
    +   '<div class="wr-rewards" role="list" aria-label="주간 보상: 1위 50 다이아, 2위 30 다이아, 3위 10 다이아">'
    +     '<span class="wr-rw gold" role="listitem"><i>🥇</i>1위 <b>50💎</b></span>'
    +     '<span class="wr-rw silver" role="listitem"><i>🥈</i>2위 <b>30💎</b></span>'
    +     '<span class="wr-rw bronze" role="listitem"><i>🥉</i>3위 <b>10💎</b></span>'
    +   '</div>'
    + '</div>';
  h += '<div class="sec-title">🏆 이번 주 실시간 순위 · ' + rows.length + '명</div>';
  h += '<div class="wr-list" data-wr-list="1" role="list">';
  for(const r of rows){
    const me = !!r.me, rank = r.rank, ranked = r.count > 0;
    const rw = (ranked && rank >= 1 && rank <= 3) ? '<span class="wr-rwchip" data-wr-rw="' + WR_REWARDS[rank - 1] + '">+' + WR_REWARDS[rank - 1] + '💎</span>' : '';
    h += '<div class="wr-row' + (me ? ' wr-me' : '') + (ranked && rank <= 3 ? ' wr-top' : '') + '" role="listitem" data-wr-row="' + wrEsc(r.id) + '" data-wr-rank="' + rank + '"' + (me ? ' data-wr-me="1"' : '') + '>'
      +   '<span class="wr-rank' + (ranked && rank <= 3 ? ' top' : '') + '">' + (ranked ? wrMedal(rank) : '–') + '</span>'
      +   '<span class="wr-who"><span class="wr-nick">' + wrEsc(r.nick) + (me ? ' <em class="wr-me-badge">나</em>' : '') + '</span>'
      +     '<span class="wr-sub">' + (r.gender === 'f' ? '👩' : '👨') + ' 라이더 · ' + (r.count > 0 ? r.count + '건 기록' : '아직 기록 없음') + '</span></span>'
      +   '<span class="wr-count"><b>' + r.count + '</b>건</span>'
      +   rw
      + '</div>';
  }
  h += '</div>';
  h += '<div class="wr-note">📡 실제 접속·동기화된 라이더의 이번 주 배달 기록만 표시해요 (AI 봇·가짜 순위 0). 같은 서버에 접속한 라이더끼리 기록이 실시간으로 합쳐져요.</div>';
  const L = st.lastWeekResult;
  h += '<div class="wr-last" data-wr-last="1">';
  if(!L || !L.weekKey){
    h += '<div class="wr-last-head">🏁 지난주 확정 보상</div>'
      +  '<div class="wr-last-empty" data-wr-empty="1">아직 지난주 랭킹 기록이 없어요. 이번 주가 첫 주간 랭킹이에요 — 일요일 밤까지 1·2·3위를 노려보세요!</div>';
  } else {
    const claimed = !!(st.claimedWeeks && st.claimedWeeks[L.weekKey]) || !!L.claimed;
    const rank = Math.max(0, Math.floor(Number(L.meRank) || 0));
    const reward = (rank >= 1 && rank <= 3) ? WR_REWARDS[rank - 1] : 0;
    h += '<div class="wr-last-head">🏁 지난주 확정 보상 <span class="wr-last-week" data-wr-last-week="' + wrEsc(L.weekKey) + '">' + wrEsc(L.weekKey) + (L.compact ? ' · ' + wrEsc(L.compact) : '') + '</span></div>';
    if(L.rows && L.rows.length){
      h += '<div class="wr-last-podium">';
      for(const r of L.rows.slice(0, 3)){
        h += '<span class="wr-podium' + (r.id === meId ? ' me' : '') + '">' + wrMedal(r.rank) + ' ' + wrEsc(r.nick) + ' <b>' + r.count + '건</b></span>';
      }
      h += '</div>';
    }
    if(rank >= 1 && rank <= 3){
      if(claimed){
        h += '<div class="wr-last-done" data-wr-claimed="1">✅ 지난주 ' + rank + '위 보상 수령 완료 <b>+' + reward + '💎</b></div>';
      } else {
        h += '<div class="wr-last-me">🎉 지난주 <b>' + rank + '위</b> · 내 기록 <b>' + (L.meCount || 0) + '건</b></div>'
          +  '<button class="btn gold wr-claim" type="button" data-wr-claim="1" data-wr-reward="' + reward + '" aria-label="지난주 ' + rank + '위 다이아 보상 받기, ' + reward + ' 다이아">💎 보상 받기 (+' + reward + ')</button>';
      }
    } else if(rank <= 0){
      h += '<div class="wr-last-none" data-wr-none="1">지난주에 배달 기록이 없어 보상 대상이 아니에요.</div>';
    } else {
      h += '<div class="wr-last-none" data-wr-none="1">지난주 ' + rank + '위 · 보상은 1·2·3위에게만 지급돼요 (내 기록 ' + (L.meCount || 0) + '건)</div>';
    }
  }
  h += '</div>';
  return h;
}
function wrRefreshNow(){
  if(G.sheetId !== 'weeklyRank' || !baseSheetOpen()) return;
  const sb = $('sheetBody'); if(!sb) return;
  const stt = sb.scrollTop;
  sb.innerHTML = wrSheetHtml();
  sb.scrollTop = stt;
}
function wrRefreshSheetIfOpen(){
  if(WR_REFRESH_RAF) return;
  try{
    WR_REFRESH_RAF = requestAnimationFrame(()=>{ WR_REFRESH_RAF = 0; wrRefreshNow(); });
  }catch(e){ WR_REFRESH_RAF = 0; }
}
function openWeeklyRank(){
  if(!G.started || G.fading) return false;
  wrEnsureWeek();
  openSheet('🏆 주간 배달 랭킹', wrSheetHtml(), 'weeklyRank');
  if(safeRecordPopNow() > 0) setTimeout(()=>{ safeRecordPopDone = true; }, 1300);   // 🏆 v92 — 신기록 축하 연출은 첫 렌더 1회만
  return true;
}
SR.WeekRank = {
  REWARDS: WR_REWARDS, KEY: WR_KEY,
  isoWeek: wrIsoWeek, weekInfo: wrWeekInfo, rangeByKey: wrWeekRangeByKey,
  state: ()=>wrState(), ensureWeek: wrEnsureWeek, save: wrSave,
  myId: wrMyId, myNick: wrMyNick, myGender: wrMyGender, myEntry: wrMyEntry,
  weekKey: ()=>{ wrEnsureWeek(); return wrState().weekKey; },
  myCount: ()=>wrState().weeklyDeliveries || 0,
  myUpdatedAt: ()=>wrState().weeklyUpdatedAt || 0,
  onPeer: wrOnPeer, onDelivery: wrOnDelivery, rows: wrRows, lastResult: ()=>wrState().lastWeekResult,
  claim: wrClaimLastReward, sheetHtml: wrSheetHtml, open: openWeeklyRank, refreshIfOpen: wrRefreshSheetIfOpen,
  hasUnclaimed: wrHasUnclaimed, unclaimed: wrUnclaimedInfo, updateBadge: updateWeeklyRankBadge
};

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
/* v31 P1 — WebGL 컨텍스트 유실 대비: 브라우저가 캔버스에 그리는 '깨진 이미지' 자리표시(좌상단 X눈 아이콘)를 숨기고 폴백 배경으로 대체 */
try{
  canvas.addEventListener('webglcontextlost', ()=>{ document.body.classList.add('gl-lost'); }, false);
  canvas.addEventListener('webglcontextrestored', ()=>{ document.body.classList.remove('gl-lost'); }, false);
  if(renderer.getContext && renderer.getContext().isContextLost && renderer.getContext().isContextLost()) document.body.classList.add('gl-lost');
}catch(e){}

const worldScene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(66, window.innerWidth/window.innerHeight, 0.1, 420);
const titleCam = new THREE.PerspectiveCamera(60, window.innerWidth/window.innerHeight, 0.1, 420);
const camInt = I.cam;

W.build(worldScene);
const scooter = A.buildScooter(); worldScene.add(scooter);
const bike = A.buildBike(); worldScene.add(bike); bike.visible = false;
const supercar = A.buildSupercar(); worldScene.add(supercar); supercar.visible = false;
const heli = A.buildHeli(); worldScene.add(heli); heli.visible = false;
const VROOT = {scooter:scooter, bike:bike, super:supercar, heli:heli};
const charG = A.buildChar(); worldScene.add(charG); charG.visible = false;

/* ===== v38 — 전 구역 고퀄 2.5D 아바타 빌보드 (거리 라이더 · 실내 도보 · 탈것) =====
   sr3d.avatar 착용 상태·텍스처 캐시를 dating.js 옷장/라운지와 공유(SR.Avatar) · 3D 박스 캐릭터는 숨김 */
const AVA = SR.Avatar;
const AV3 = SR.Avatar3D;   // v43 — Mixamo 리깅 3D GLB 아바타 (여 female_rigged.glb · 남 male_rigged.glb · 4모션)
const AVCHAR_H = 1.78;
const AV_VEH = {
  scooter: { h:1.34, x:0,     y:0.76, z:-0.24 },
  bike:    { h:1.20, x:0,     y:0.96, z:-0.34 },
  super:   { h:1.08, x:-0.36, y:0.56, z:-0.02 },
  heli:    { h:1.04, x:0,     y:0.70, z:0.15 }
};
/* v43 — 리깅 GLB 아바타 배치(정면 +Z · 발바닥 y=0 기준 · 탈것도 진행 방향 +Z 정면)
   탈것: Sitting 클립(참조 좌석 높이 0.42m · 허벅지 수평·무릎 ~90° · 발 z +0.39)의 엉덩이/발을 실제 안장·발판에 정합
   · 스쿠터 안장 상단 y 0.984 z -0.22 → y 0.55 z -0.18 (발은 데크 패드 y 0.56 위 · 무릎은 핸들 뒤) */
const AV3_CHAR = { h:1.76, x:0, y:0, z:0 };
const AV3_RUN_SPEED = 4.2;   // v43 — 도보 속도 ≥ 4.2m/s 이면 Running 클립, 그 미만은 Walking
const AV3_SIT_DY = 0.025;    // v43 — 식당 의자(좌판 상단 0.495m)에 Sitting 클립 엉덩이 정합(Y 오프셋)
let avCharSpeedMul = 1;      // v43 — QA/디버그 훅(도보 속도 배율 · Running 전환 검증)
const AV3_VEH = {
  scooter: { h:1.74, x:0,     y:0.34,  z:-0.30, tilt:0.04 },   // v52 — 실사 스쿠터(안장 0.794 · 플로어보드 0.342) 기준 재정렬
  bike:    { h:1.72, x:0,     y:0.372, z:-0.127, tilt:0.06 },  // v54 — 실사 바이크(안장 0.82 · 그립 1.045) 기준 재정렬 + 무릎 벌림 legSpread
  super:   { h:1.13, x:-0.36, y:0.21,  z:0.02,  tilt:0.05 },   // v57 — 지붕 underside 1.115 아래로 머리 정점 1.10/1.09(여/남) · 발 0.193(스커트 0.19 위) → 지붕 뚫음 0 (기존 h1.40/y0.22 = 머리 정점 1.31/1.33 → 지붕 0.21 관통)
  heli:    { h:1.45, x:0,     y:0.72,  z:0.15,  tilt:0.02 }   // v80 — 캐노피(반투명 유리 버블) 개방 + 조종석 내부(좌석·계기판·조종간) 구성 → 3D 파일럿 상시 노출(v57 탑승 숨김 해제)
};
(function bindGlobalAvatars(){
  try{ charG.userData.refs.body.visible = false; }catch(e){}   // 3D 박스 도보 캐릭터 숨김 (refs·포즈 구조 유지)
  const cr = charG.userData.refs;
  if(!cr.avatarSprite){ cr.avatarSprite = AVA.makeSprite(); charG.add(cr.avatarSprite); }
  if(!cr.avatar3d) cr.avatar3d = AV3.make(charG, { g:'f', h:AV3_CHAR.h, x:AV3_CHAR.x, y:AV3_CHAR.y, z:AV3_CHAR.z, sprite:cr.avatarSprite, direct:true });   // v43 — 플레이어 본인은 로드 인스턴스 직접 사용
  for(const k in VROOT){
    const r = VROOT[k].userData.refs; if(!r) continue;
    const rg = r.riderGroup || (r.rider && r.rider.g);
    if(rg) rg.visible = false;                                 // 3D 박스 라이더 숨김
    if(!r.avatarSprite){ r.avatarSprite = AVA.makeSprite(); VROOT[k].add(r.avatarSprite); }
    if(!r.avatar3d){
      const an = AV3_VEH[k];
      r.avatar3d = AV3.make(VROOT[k], { g:'f', h:an.h, x:an.x, y:an.y, z:an.z, sprite:r.avatarSprite });
    }
    // v52 — 스쿠터 라이더 핸들 그립 라이딩 IK · v53 — 바이크 클립온 그립 IK 확장 + 여/남 실측 wristPad 미세 튜닝
    if((k === 'scooter' || k === 'bike') && r.gripL && r.gripR && AV3.setRideIK){
      const isBike = (k === 'bike');
      AV3.setRideIK(r.avatar3d, { root:VROOT[k], gripL:r.gripL, gripR:r.gripR, lean:(isBike ? 0.72 : 0.40), wristPadF:(isBike ? 0.040 : 0.038), wristPadM:(isBike ? 0.040 : 0.040), legSpread:(isBike ? 0.28 : 0) });   // v54 — 바이크 legSpread 0.28
    }
  }
  AV3.preload();   // 여/남 GLB 1회 비동기 로드(준비 전엔 2.5D 빗보드 폴백)
})();
/* v64 — 3D 의상 GLB 스왑: 현재 성별의 착용 아이템이 3D 의상 GLB(OUTFIT_FILES)를 가진 경우 그 id · 아니면 ''(기본 리깅 모델)
   v68 — 남성 3D 코디(male_outfit_navy_suit)까지 허용: OUTFIT_GENDER 성별과 현재 성별이 같을 때만 */
function activeOutfitId(g){
  try{
    g = (g === 'f') ? 'f' : 'm';
    const id = AVA.equippedId(g);
    if(!(AV3.outfitFile && AV3.outfitFile(id))) return '';
    const eg = (AV3.OUTFIT_GENDER && AV3.OUTFIT_GENDER[id]) || 'f';
    return (eg === g) ? id : '';
  }catch(e){ return ''; }
}
function refreshGlobalAvatars(){
  const g = (G.gender === 'female') ? 'f' : 'm';
  const outfitId = activeOutfitId(g);   // v64/v67/v68 — 3D 의상 GLB(블랙 오프숄더·레드 새틴 드레스·네이비 더블수트) 장착 시 캐릭터·탈것 3D 아바타를 코디 리깅 GLB로 진짜 교체
  const cr = charG.userData.refs;
  if(cr.avatarSprite) AVA.applySprite(cr.avatarSprite, { g:g, h:AVCHAR_H, x:0, y:0, z:0 });
  if(cr.avatar3d) AV3.setParams(cr.avatar3d, { g:g, h:AV3_CHAR.h, x:AV3_CHAR.x, y:AV3_CHAR.y, z:AV3_CHAR.z, outfitId:outfitId });
  for(const k in VROOT){
    const r = VROOT[k].userData.refs, an = AV_VEH[k];
    if(r && r.avatarSprite && an) AVA.applySprite(r.avatarSprite, { g:g, h:an.h, x:an.x, y:an.y, z:an.z });
    if(r && r.avatar3d && AV3_VEH[k]){
      const a3 = AV3_VEH[k];
      AV3.setParams(r.avatar3d, { g:g, h:a3.h, x:a3.x, y:a3.y, z:a3.z, outfitId:outfitId });
      AV3.pose(r.avatar3d, { rotX:a3.tilt || 0 });
    }
  }
}
AVA.bindHost({
  gender: ()=> (G.gender === 'female' ? 'f' : 'm'),
  setGender: (g)=>{ const ng = (g === 'f') ? 'female' : 'male'; if(G.gender === ng) return; G.gender = ng; refreshLooks(); try{ S.set('gender', G.gender); }catch(e){} }
});
AVA.onChange(()=>{ try{ refreshGlobalAvatars(); }catch(e){} });
let avWalkPh = 0, avFlipCur = 1;
function updateCharAvatar(dt, t, moving, sit, speed){
  const cr = charG.userData.refs;
  const sp = cr.avatarSprite, a3 = cr.avatar3d;
  avWalkPh += dt * (moving ? 9.4 : 1.7);
  if(sp && sp.userData.av && sp.userData.av.init){
    sp.visible = !(a3 && a3.ready);   // v41 — 3D GLB 준비되면 2.5D 빗보드 숨김(대기·실패 시 폴백)
    if(!(a3 && a3.ready)){
      const ud = sp.userData.av;
      const bob = moving ? Math.abs(Math.sin(avWalkPh)) * 0.05 : Math.sin(avWalkPh) * 0.007;
      sp.position.y = ud.y + ud.cy + bob + (sit ? -0.40 : 0);
      // 이동 방향이 카메라 오른쪽/왼쪽인지에 따라 좌우 반전(flipX) — 자연스러운 방향 대응
      let want = 1;
      if(moving){
        const c3 = (G.mode === 'interior') ? camInt : cam;
        const e = c3.matrixWorld.elements;
        const dot = Math.sin(G.char.yaw) * e[0] + Math.cos(G.char.yaw) * e[2];
        if(Math.abs(dot) > 0.30) want = dot > 0 ? -1 : 1;
      }
      if(want !== avFlipCur){ avFlipCur = want; ud.flip = want; sp.scale.x = Math.abs(ud.w) * want; }
      sp.material.rotation = moving ? Math.sin(avWalkPh) * 0.035 : Math.sin(avWalkPh * 0.5) * 0.007;
    }
  }
  /* v43 — 리깅 GLB 아바타: 실제 클립(Idle · Walking · Running · Sitting) 으로 이동·정지·착석 표현
     · 이동: 속도 < 4.2m/s Walking · ≥ 4.2m/s Running · 멈추면 Idle 로 부드럽게(fade 0.18~0.22s)
     · 가짜 position.y 바운싱 제거(클립이 발·다리·몸통을 실제로 움직임) · 착석(Sitting)만 의자 높이 Y 오프셋 */
  if(a3 && a3.ready){
    AV3.setVisible(a3, true);
    let bob = 0;
    if(sit){
      AV3.setMotion(a3, 'Sitting', { fade:0.18 });
      bob = AV3_SIT_DY;
    } else if(moving){
      const spd = (Number(speed) || 3.4) * avCharSpeedMul;
      const run = spd >= AV3_RUN_SPEED;
      AV3.setMotion(a3, run ? 'Running' : 'Walking', { fade:0.18, timeScale: run ? 1.35 : clamp(spd / 2.3, 1.15, 1.55) });
    } else {
      AV3.setMotion(a3, 'Idle', { fade:0.22 });
    }
    AV3.pose(a3, { bobY:bob, rotX:0, rotZ:0 });
  }
}

function vehById(id){ return D.vehicles.find(v=>v.id===id); }
function activeVehId(){ return G.trial ? G.trial.id : G.vehicle; }
function vehKind(id){ const v = vehById(id); return v ? v.kind : 'scooter'; }
function activeVeh(){ return VROOT[vehKind(activeVehId())] || scooter; }
/* 현재 탑승(또는 시승) 중인 탈것의 바디 컬러 · 💎 캐시 전용 한정판 연출 반영 */
function applyActiveVehLook(){
  const v = vehById(activeVehId()) || D.vehicles[0];
  if(v.kind === 'scooter'){ A.applyScooterLook(scooter, G.scooterLv, G.boxLv); return; }
  if(v.kind === 'bike' && A.applyBikeLook) A.applyBikeLook(VROOT.bike, G.boxLv);   // v54 — 바이크 배달통 레벨 외형(공용 boxLevels)
  const g = VROOT[v.kind]; if(g && A.applyVehicleVariant) A.applyVehicleVariant(g, v);
}

/* 입어보기(미구매 피팅) 상태를 반영한 실착용 옷 조합 */
function effectiveOutfit(){
  if(!G.tryon || !G.tryon.items) return G.outfit;
  return {
    jacket: G.tryon.items.jacket || G.outfit.jacket,
    pants:  G.tryon.items.pants  || G.outfit.pants,
    helmet: G.tryon.items.helmet || G.outfit.helmet
  };
}
function applyCosmeticAll(){
  const heads = [charG.userData.refs.headG];
  for(const k in VROOT){ const r = VROOT[k].userData.refs; if(r && r.rider && r.rider.headG) heads.push(r.rider.headG); }
  for(const h of heads) A.applyCosmeticHead(h, G.cosmetic);
}
function refreshLooks(){
  const of = effectiveOutfit();
  applyActiveVehLook();
  for(const k in VROOT) A.applyRiderOutfit(VROOT[k], of);
  A.applyCharOutfit(charG, of);
  // 캐릭터 성별 (기본 남자 · 남/여 전환) — 라이더·도보 캐릭터 헤어/얼굴/어깨 비율
  for(const k in VROOT) A.applyGender(VROOT[k], G.gender || 'male');
  A.applyGender(charG, G.gender || 'male');
  applyCosmeticAll();
  refreshGlobalAvatars();   // v38 — 거리 라이더·실내 도보 고퀄 2.5D 빌보드 스프라이트 갱신
}
/* 현재 탑승 중인(또는 세워 둔) 탈것만 보이게 */
function syncVehicleVisual(){
  const id = vehKind(activeVehId()), cur = VROOT[id] || scooter;
  for(const k in VROOT){
    VROOT[k].visible = (k === id) && G.mode !== 'interior';
    const vr = VROOT[k].userData.refs;   // v38 — 탑승(주행) 중에만 탈것 위 고퀄 아바타 표시 (하차 시 도보 아바타로 이동)
    const avShow = (G.mode === 'drive' && k === id);   // v80 — 헬기도 탑승 중 3D 파일럿 표시(캐노피 유리 너머 · v57 탑승 숨김 해제)
    if(vr && vr.avatarSprite) vr.avatarSprite.visible = avShow && !(vr.avatar3d && vr.avatar3d.ready);   // v41 — 3D 준비되면 2.5D 숨김
    if(vr && vr.avatar3d){ AV3.setVisible(vr.avatar3d, avShow); if(avShow) AV3.setMotion(vr.avatar3d, 'Sitting', { fade:0.18 }); }   // v43 — 탑승 중 Sitting 클립
  }
  const scRefs = VROOT.scooter.userData.refs;
  if(scRefs.rMirrorParts) for(const rm of scRefs.rMirrorParts) rm.visible = !(G.handleView && G.mode === 'drive' && id === 'scooter');
  if(G.mode === 'interior') return;
  if(G.mode === 'foot' || G.mode === 'title'){
    cur.position.set(G.pos.x, groundY(G.pos.x, G.pos.z), G.pos.z);
    cur.rotation.set(0, G.pos.yaw, 0);
    const r = cur.userData.refs; if(r && r.shadow) r.shadow.position.y = 0.04;
  }
}

/* 카메라 상태 */
const chase = {x:0, y:4, z:30, yaw:Math.PI, init:false};
const icam = {x:0, y:2.4, z:8, yaw:0, lastDrag:-9, init:false};
const orbit = {yaw:0, lastDrag:-9}; // 도시 카메라 자유 시점 (화면 드래그)

function onResize(){
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  for(const c of [cam, titleCam, camInt]){ c.aspect = w/h; c.updateProjectionMatrix(); }
  try{ if(G.mode === 'interior') layoutModePill(); }catch(e){}
}
window.addEventListener('resize', onResize);

/* ============ UI 헬퍼 ============ */
/* v62 — 토스트 동시 스택 캡: 최대 3장 + 좌하단 채팅 FAB(#chatFab) 침범 시 가장 오래된 것부터 자연 페이드 제거 → 390×844 겹침 0px */
const TOAST_MAX = 3;
function toastDismiss(el){
  if(!el || el.classList.contains('capped')) return;
  el.classList.add('capped');   // .toast.capped — 레이아웃에서 즉시 접히며 opacity 페이드 아웃 → 380ms 뒤 DOM 제거
  setTimeout(()=>{ if(el.parentNode) el.parentNode.removeChild(el); }, 380);
}
/* 🏆 v92 — 보호 토스트(data-toast-keep="1" · 신기록 등) 우선 보호: 캡·채팅 FAB 정리 때 일반 토스트를 먼저 접고 보호 토스트는 마지막까지 유지 */
function toastIsKeep(el){ return !!(el && el.getAttribute && el.getAttribute('data-toast-keep') === '1'); }
function toastCapVictim(arr){ for(let i=0;i<arr.length;i++){ if(!toastIsKeep(arr[i])) return arr[i]; } return arr[0]; }   // 전부 보호 토스트면 가장 오래된 것부터(안전장치)
function toastCap(box){
  /* v62 — 우측 3버튼(#hudActions) 하단 + 11px 밴드 유지: 동시접속 배지(#mpBadge) 등으로 버튼이 내려오면 토스트 밴드도 같이 내린다 */
  const ha = document.getElementById('hudActions');
  if(ha){
    const hr = ha.getBoundingClientRect();
    if(hr.height > 4){
      const want = Math.round(hr.bottom + 11);
      if(Math.abs(box.getBoundingClientRect().top - want) > 1) box.style.top = want + 'px';
    }
  }
  const live = ()=> Array.from(box.children).filter(c=> c.classList && c.classList.contains('toast') && !c.classList.contains('capped'));
  while(live().length > TOAST_MAX) toastDismiss(toastCapVictim(live()));   // 🏆 v92 — 일반 토스트 우선 · 보호 토스트 마지막 유지
  const fab = document.getElementById('chatFab');
  if(!fab) return;
  const fr = fab.getBoundingClientRect();
  if(!(fr.width > 4 && fr.height > 4)) return;      // 숨김(display:none) 상태면 무시
  const limit = fr.top - 6;                         // 채팅 FAB 상단 - 6px 안전 간격
  const boxTop = box.getBoundingClientRect().top;   // 🏆 v92 — toastIn transform(translateY/scale)에 흔들리지 않는 레이아웃 기준 하단
  let arr = live();
  while(arr.length > 1){
    const last = arr[arr.length - 1];
    if(boxTop + last.offsetTop + last.offsetHeight <= limit) break;
    toastDismiss(toastCapVictim(arr));             // 🏆 v92 — 일반 토스트 우선 정리 · 전부 보호 토스트일 때만 가장 오래된 것부터
    arr = live();
  }
}
function toast(msg, kind, ms, opts){
  const box = $('toasts'); if(!box) return;
  const el = document.createElement('div');
  el.className = 'toast' + (kind ? ' '+kind : '');
  el.innerHTML = msg;
  el.setAttribute('data-toast', '1'); el.setAttribute('role', 'status');
  if(opts && opts.keep) el.setAttribute('data-toast-keep', '1');   // 🏆 v92 — 보호 토스트(TOAST_MAX 캡·채팅 FAB 정리에서 우선 유지)
  el.setAttribute('tabindex', '-1');              // ♿ v147 토스트 비버튼 탭 스톱 정리 — 상태 알림(role=status)은 Tab 순서 제외(탭·클릭 닫기 · 프로그램 포커스 Enter/Space/Escape 닫기 = v71 유지)
  /* ⏳ v70 토스트 개별 탭 닫기 — 토스트 본문을 탭하면 즉시 DOM 제거 (#toasts 밴드는 pointer-events:none 유지 · .toast 본문에만 auto) */
  let gone = false;
  const tapClose = (ev)=>{
    if(gone) return; gone = true;
    try{ if(ev){ ev.preventDefault(); ev.stopPropagation(); } }catch(e){}
    clearTimeout(el._to);
    if(el.parentNode) el.parentNode.removeChild(el);
  };
  el.addEventListener('pointerdown', tapClose);   // pointerdown 한 번만 — 탭 후 뒤 토스트로 튀는 ghost click 방지
  el.addEventListener('keydown', (ev)=>{          // ♿ v71 키보드 접근성 — 포커스된 토스트에서 Enter/Space/Escape 로 닫기
    const k = ev && ev.key;
    if(k === 'Enter' || k === ' ' || k === 'Spacebar' || k === 'Escape') tapClose(ev);
  });
  box.appendChild(el);
  toastCap(box);
  el._to = setTimeout(()=>{ el.classList.add('out'); setTimeout(()=>{ if(el.parentNode) el.parentNode.removeChild(el); }, 380); }, ms || 2300);
}
function flash(){
  const f = $('flash'); f.classList.add('on');
  setTimeout(()=>f.classList.remove('on'), 380);
}
function openSheet(title, html, sheetId){
  const wasOpen = baseSheetOpen();               // ♿ v140 — #sheet 재렌더(이미 열림)와 첫 열림을 구분해 포커스 복원 대상 보존(전 시트 공용)
  closeHudSheets();                              // v29.1 — 이동/메뉴 시트가 열려 있으면 자동으로 먼저 닫는다
  $('sheetTitle').textContent = title;
  $('sheetBody').innerHTML = html;
  $('sheetWrap').classList.remove('hidden');
  syncModalInert();                             // ♿ v157 — 모달 배경 inert 동기화(최상위 #sheetWrap)
  G.sheetId = sheetId || null;
  $('sheetBody').scrollTop = 0;
  const s = SR.Audio; s.sfx('tap');
  sheetFocusIn(wasOpen);                         // ♿ v140 — #sheet 모달 열림 시 다이얼로그로 포커스 진입(가계부 한정 v139 → 전 시트 공용 · 새 노드/버튼 0)
}
function closeSheet(){
  const wasOpen = baseSheetOpen();              // ♿ v140 — 열려 있던 시트만 닫힘 복원(전 시트 공용 · G.sheetId 를 비우기 전에)
  $('sheetWrap').classList.add('hidden');
  syncModalInert();                              // ♿ v157 — 시트 닫힘 inert 해제(위 개인정보 모달이 남아 있으면 그 루트 유지)
  try { closeJrHistSheet(); } catch(e){}   // ⏳ v71 바텀시트가 닫히면 전체 상환 내역 시트도 함께 닫힘
  if(document.body.classList.contains('dt-gemshop')) document.body.classList.remove('dt-gemshop');   // v61 — 소개팅 위에 띄운 메인 다이아 상점 레이어 해제
  if(G.sheetId === 'event') G.event = null;   // 🎭 v19 선택하지 않고 닫은 이벤트는 버린다
  safeRecordPopN = 0; safeRecordPopDone = false;   // 🏆 v92 — 시트를 닫으면 신기록 축하 연출 상태 정리
  G.sheetId = null;
  G.savingsArm = false;                        // 🏦 v23 적금 중도해지 2단계 확인 리셋
  G.resaleArm = null;                          // 🔁 v27 중고차 매각 2단계 확인 리셋
  // 시트를 닫으면 미구매 피팅 옷은 자동으로 원래 소유 옷으로 복원
  clearTryOn(true);
  if(wasOpen) sheetFocusRestore();               // ♿ v140 — 닫은 뒤 직전 포커스(없으면 ☰ 메뉴) 로 복원(전 시트 공용)
}
/* ♿ v157 — 모달 배경 inert 단일 동기화(syncModalInert): 최상위 열린 모달 루트 1개만 남기고 나머지 body 자식 inert(스크린리더·키보드로 배경 HUD 노출 차단 · #toasts 는 유지)
   · 우선순위(z-index): 개인정보 #privacyWrap(300) → 구상권 내역 #jrHistWrap(240) → 시트 #sheetWrap(60/80) → 오락실 #mgWrap(66) → 이동 #moveWrap → 메뉴 #menuWrap(60) → 채팅 #chatWrap(58)
   · #chatTerms(채팅 위 이용 규칙 모달)가 떠 있으면 #chatPanel 의 나머지 형제도 inert · 열림/닫힘 경로에서 포커스 복원 전에 동기 호출(겹침 해제 시 자동 복원) · 새 노드/버튼/저장 키 0 · style.css 무수정 */
const MODAL_INERT_ROOTS = ['privacyWrap', 'jrHistWrap', 'sheetWrap', 'mgWrap', 'moveWrap', 'menuWrap', 'chatWrap'];
function syncModalInert(){
  let top = null;
  for(const id of MODAL_INERT_ROOTS){ const el = $(id); if(el && !el.classList.contains('hidden')){ top = el; break; } }
  for(const el of document.body.children){
    if(el.tagName === 'SCRIPT' || el.tagName === 'STYLE' || el.id === 'toasts') continue;
    const want = !!top && el !== top;
    if(el.hasAttribute('inert') !== want){ if(want) el.setAttribute('inert', ''); else el.removeAttribute('inert'); }
  }
  const terms = $('chatTerms');
  const termsOn = !!(top && top.id === 'chatWrap' && terms && !terms.classList.contains('hidden'));
  if(terms && terms.parentElement){ for(const sib of terms.parentElement.children){ if(sib !== terms && sib.hasAttribute('inert') !== termsOn){ if(termsOn) sib.setAttribute('inert', ''); else sib.removeAttribute('inert'); } } }
  const chatBg = $('chatBg');   // ♿ v158 — 약관 모달 위에서 채팅 배경(#chatBg)까지 inert(배경 탭으로 채팅·약관이 함께 닫히던 누수 차단 · 닫힘 시 해제)
  if(chatBg && chatBg.hasAttribute('inert') !== termsOn){ if(termsOn) chatBg.setAttribute('inert', ''); else chatBg.removeAttribute('inert'); }
}
SR.syncModalInert = syncModalInert;   // ♿ v157 — chat.js/minigames.js(IIFE) 에서 호출용
/* ♿ v140 — #sheet 공용 모달 포커스 관리 단일 소스(v139 가계부 전용 → base 시트 전체로 확대 · #sheet role="dialog" aria-modal="true" aria-labelledby="sheetTitle" tabindex="-1")
   · 열림: 다이얼로그(#sheet)로 포커스 진입(첫 열림에서만 직전 포커스 기억 · preventScroll) · 재렌더(이미 열림) 시엔 기억 보존
   · Tab/Shift+Tab: 시트 안의 보이는 활성 컨트롤(닫기 ✕ → 상단 버튼 → 막대 7 → ‹ › → 주간 토글 → 🏆/📉 점프 → 어제 토글) 안에서만 순환(끝→처음 · 처음→끝) · 시트 밖(배경 HUD)으로 새지 않음
   · Esc: 시트 닫기(전역 핸들러 baseSheetOpen 분기) · 닫힘: 직전 포커스(숨겨졌으면 #openMenu) 로 복원 · 전체 상환 내역 오버레이(jrHistWrap)가 위에 떠 있으면 양보
   · 대상은 base 시트 전체(#sheet) — 이동·메뉴 시트는 기존 그대로 · 새 저장 키 0 · 새 버튼 0 · 새 노드 0 · style.css +2줄(민트 링) */
let sheetReturnFocus = null;
/* ♿ v141 — 다이얼로그 공용 포커스 후보 필터(#sheet · #menuWrap · #moveWrap 단일 소스 · v140 시트 필터 그대로) */
function dialogFocusables(root){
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
function sheetFocusables(){
  return dialogFocusables(document.getElementById('sheet'));
}
function sheetFocusIn(wasOpen){
  const sec = document.getElementById('sheet'); if(!sec) return false;
  if(!wasOpen){
    const a = document.activeElement;
    sheetReturnFocus = (a && a !== document.body && a !== document.documentElement && typeof a.focus === 'function' && !sec.contains(a)) ? a : null;
  }
  try { sec.focus({preventScroll:true}); } catch(e){ try { sec.focus(); } catch(e2){} }
  return document.activeElement === sec;
}
function sheetFocusTrap(e){
  const sec = document.getElementById('sheet'); if(!sec) return;
  const jhw = document.getElementById('jrHistWrap'); if(jhw && !jhw.classList.contains('hidden')) return;   // 위에 뜬 전체 상환 내역 오버레이에 양보
  const list = sheetFocusables(); if(!list.length) return;
  const first = list[0], last = list[list.length - 1], a = document.activeElement;
  if(!sec.contains(a)){ e.preventDefault(); (e.shiftKey ? last : first).focus(); return; }
  if(e.shiftKey && (a === first || a === sec)){ e.preventDefault(); last.focus(); return; }
  if(!e.shiftKey && a === last){ e.preventDefault(); first.focus(); return; }
}
function sheetFocusRestore(){
  const r = sheetReturnFocus; sheetReturnFocus = null;
  const vis = el => { if(!el || !document.contains(el)) return false; const cs = getComputedStyle(el); if(cs.display === 'none' || cs.visibility === 'hidden') return false; return el.getClientRects().length > 0; };
  const om = $('openMenu');
  const target = vis(r) ? r : (vis(om) ? om : null);
  if(target){ try { target.focus({preventScroll:true}); } catch(e){ try { target.focus(); } catch(e2){} } }
}
function baseSheetOpen(){ return !$('sheetWrap').classList.contains('hidden'); }
function datingOpen(){ return !!(window.SR && SR.Dating && SR.Dating.isOpen && SR.Dating.isOpen()); }   // 💘 v31 소개팅 오버레이 — 열려 있으면 다른 시트와 동일하게 이벤트·콜·힐링 정지
function sheetOpen(){ return baseSheetOpen() || moveSheetOpen() || menuSheetOpen() || datingOpen(); }

/* ============ 🗺️ v29.1 엄지 친화 HUD — 큰 '이동' 시트 · '메뉴' 시트 ============ */
function moveSheetOpen(){ const w = $('moveWrap'); return !!(w && !w.classList.contains('hidden')); }
function menuSheetOpen(){ const w = $('menuWrap'); return !!(w && !w.classList.contains('hidden')); }
/* ♿ v141 — ☰ 메뉴(#menuWrap)·🗺️ 이동(#moveWrap) HUD 시트 포커스 관리(#sheet 바깥 · #menuWrap/#moveWrap = role=dialog tabindex=-1)
   · 열림: 다이얼로그(#menuWrap/#moveWrap)로 포커스 진입(preventScroll) · Tab/Shift+Tab: 시트 안 컨트롤만 순환(끝→처음 · 처음→끝)
   · 닫힘: 열려 있던 시트만 opener(#openMove/#openMenu) 복원 · 기존 자체 Esc·우선순위 무변경 · 새 노드 0 · 새 저장 키 0 */
function hudSheetRoot(){ const m = $('menuWrap'); if(m && !m.classList.contains('hidden')) return m; const v = $('moveWrap'); if(v && !v.classList.contains('hidden')) return v; return null; }
function hudSheetFocusIn(w){
  if(!w) return false;
  try { w.focus({preventScroll:true}); } catch(e){ try { w.focus(); } catch(e2){} }
  return document.activeElement === w;
}
function hudSheetFocusTrap(e){
  const w = hudSheetRoot(); if(!w) return;
  const list = dialogFocusables(w); if(!list.length) return;
  const first = list[0], last = list[list.length - 1], a = document.activeElement;
  if(!w.contains(a)){ e.preventDefault(); (e.shiftKey ? last : first).focus(); return; }
  if(e.shiftKey && (a === first || a === w)){ e.preventDefault(); last.focus(); return; }
  if(!e.shiftKey && a === last){ e.preventDefault(); first.focus(); return; }
}
function hudSheetFocusRestore(id){
  const el = $(id); if(!el) return false;
  const cs = getComputedStyle(el);
  if(cs.display === 'none' || cs.visibility === 'hidden' || el.getClientRects().length === 0) return false;
  try { el.focus({preventScroll:true}); } catch(e){ try { el.focus(); } catch(e2){} }
  return document.activeElement === el;
}
function closeMoveSheet(){ const w = $('moveWrap'); const was = !!(w && !w.classList.contains('hidden')); if(w) w.classList.add('hidden'); if(was){ syncModalInert(); const ob = $('openMove'); if(ob) ob.setAttribute('aria-expanded', 'false'); hudSheetFocusRestore('openMove'); } }   // ♿ v143 — opener aria-expanded 동기화 · ♿ v157 — 닫힘 inert 해제(포커스 복원 전)
function closeMenuSheet(){ const w = $('menuWrap'); const was = !!(w && !w.classList.contains('hidden')); if(w) w.classList.add('hidden'); if(was){ syncModalInert(); const ob = $('openMenu'); if(ob) ob.setAttribute('aria-expanded', 'false'); hudSheetFocusRestore('openMenu'); } }   // ♿ v143 — opener aria-expanded 동기화 · ♿ v157 — 닫힘 inert 해제(포커스 복원 전)
function closeHudSheets(){ closeMoveSheet(); closeMenuSheet(); }
function openMoveSheet(){
  if(!G.started || G.fading || baseSheetOpen()) return;
  closeMenuSheet();
  const w = $('moveWrap'); if(!w) return;
  SR.Audio.unlock(); SR.Audio.sfx('tap');
  w.classList.remove('hidden');
  syncModalInert();                               // ♿ v157 — 모달 배경 inert 동기화(최상위 #moveWrap)
  const ob = $('openMove'); if(ob) ob.setAttribute('aria-expanded', 'true');   // ♿ v143 — opener aria-expanded 동기화
  updateMoveSheetState();
  hudSheetFocusIn(w);                             // ♿ v141 — 이동 시트 다이얼로그로 포커스 진입
}
function openMenuSheet(){
  if(!G.started || G.fading || baseSheetOpen()) return;
  closeMoveSheet();
  const w = $('menuWrap'); if(!w) return;
  SR.Audio.unlock(); SR.Audio.sfx('tap');
  w.classList.remove('hidden');
  syncModalInert();                               // ♿ v157 — 모달 배경 inert 동기화(최상위 #menuWrap)
  const ob = $('openMenu'); if(ob) ob.setAttribute('aria-expanded', 'true');   // ♿ v143 — opener aria-expanded 동기화
  updateMenuSheetState();
  hudSheetFocusIn(w);                             // ♿ v141 — 메뉴 시트 다이얼로그로 포커스 진입
}
function updateSoundState(){
  const on = !!G.sound;
  const ico = $('sndIco'); if(ico) ico.textContent = on ? '🔊' : '🔇';
  const bs = $('bSound'); if(bs){ bs.classList.toggle('on', !on); bs.setAttribute('aria-pressed', on ? 'true' : 'false'); }   // ♿ v142 — 사운드 토글 상태 aria-pressed 동기화(시각 .on 규칙 무수정)
  const st = $('sndState'); if(st) st.textContent = on ? '켜짐 · 탭해서 끄기' : '꺼짐 · 탭해서 켜기';
}
function updateMenuSheetState(){ updateSoundState(); updateWeeklyRankBadge(); }   // v84 — 메뉴 열 때마다 지난주 미수령 보상 배지 갱신
function updateMoveSheetState(){
  for(const id in NAV_BTN){ const nb = $(NAV_BTN[id]); if(nb){ const on = G.navTarget === id; nb.classList.toggle('on', on); const pv = on ? 'true' : 'false'; if(nb.getAttribute('aria-pressed') !== pv) nb.setAttribute('aria-pressed', pv); } }   // ♿ v142 — 길 안내 토글 상태 aria-pressed 동기화(시각 .on 무수정)
}

/* ============ HUD ============ */
const hudEls = {
  clock:$('hClock'), date:$('hDate'), cash:$('hCash'), gems:$('hGems'), sub:$('hSub'), hunger:$('gHunger'), energy:$('gEnergy'),
  call:$('callCard'), route:$('routeChip'), receipt:$('receipt'), buffs:$('buffs'), modePill:$('modePill'), modeLabel:$('modeLabel'),
  mcDest:$('mcDest'), speedo:$('speedo'), spVal:$('spVal'), spFill:$('spFill')
};
/* v13 — 우하단 디지털 속도계 (매 프레임 부드럽게 갱신) */
let _spKmh = -1, _spRatio = -1;
function updateSpeedo(){
  const el = hudEls.speedo; if(!el) return;
  // v13.1 — 주행 중(속도 > 1.2 m/s)에만 표시: 정지 시 속도계가 바로가기 바(🍜 식당 등)를 덮지 않도록
  const show = G.started && G.mode === 'drive' && !G.fading && Math.abs(G.speed) > 1.2;
  if(el.classList.contains('hidden') === show) el.classList.toggle('hidden', !show);
  // v14.1 — 주행 중에는 바로가기 바를 접어 시야 확보 · 정지하면 다시 나타남 (early return보다 먼저 처리해야 정지 시에도 풀림)
  const qb = $('quickBar');
  if(qb){ const driving = !!(show && G.mode === 'drive' && Math.abs(G.speed) > 1.2); if(qb.classList.contains('driving') !== driving) qb.classList.toggle('driving', driving); }
  if(!show) return;
  const vid = activeVehId(), V = vehById(vid) || D.vehicles[0];
  // v16 — 빗길 감속(×0.90)을 속도계 비율에도 반영 (updateDrive와 같은 공용 driveMaxSpeed 사용)
  const wetNow = !!(W.moodCfg && W.moodCfg.rain === 1) && V.kind !== 'heli';
  const maxS = Math.max(1, driveMaxSpeed(V) * (wetNow ? D.ledger.wet.maxMul : 1));
  const kmh = Math.abs(G.speed) < 0.05 ? 0 : Math.round(Math.abs(G.speed) * 3.6);
  if(kmh !== _spKmh){ _spKmh = kmh; if(hudEls.spVal) hudEls.spVal.textContent = kmh; }
  const ratio = clamp(Math.abs(G.speed) / maxS, 0, 1);
  if(Math.abs(ratio - _spRatio) > 0.008){ _spRatio = ratio; if(hudEls.spFill) hudEls.spFill.style.width = Math.round(ratio * 100) + '%'; }
  el.classList.toggle('fast', ratio > 0.85);
}
/* v86 — 🚦 교차로 접근 중 신호등 남은 시간 칩 (#sigChip · 내비 클러스터 맨 아래 · updateHUD 8Hz 에서 갱신)
   · 표시 조건: 도로 주행(drive · 배달/자유주행 모두) · 시작 후 · 페이드 아웃 아님 · 힐링 뷰 아님 · 헬기 아님 + 전방 ≤45m 신호 교차로
   · 숨김: 교차로를 지났거나 멈어짐(앞 신호 없음) · 살내 · 힐링 뷰 · 도보 → 자동 숨김(자리 유지 · 레이아웃 점프 0)
   v88 — 🚦 남은 초 옆에 앞 교차로까지 거리(Xm) 병기 + 신호 임박(data-warn="1") 은은한 맥동
   · 거리 = 교차로 중심까지 직선거리 반올림(m · sigAheadInfo().dist) · aria-label 에도 '· Xm 앞' 포함
   · data-warn="1" = 앞 교차로 ≤25m 이고 (노란불 || 초록불 && sec ≤ 3) 일 때만 · 빨간불(정지 |speed|<1.5 포함)은 맥동 없이 차분하게 */
let _sigChipKey = '', _sigChipOn = false, _sigChipPct = -1;
function sigWarnState(info){
  if(!info) return false;
  if(info.dist > 25) return false;
  if(info.state === 'yellow') return true;
  if(info.state === 'green' && info.sec <= 3) return true;
  return false;
}
function updateSigChip(){
  const el = $('sigChip'); if(!el) return;
  let info = null;
  if(G.started && !G.fading && G.mode === 'drive' && !G.healView && vehKind(activeVehId()) !== 'heli'){
    const fx = Math.sin(G.pos.yaw), fz = Math.cos(G.pos.yaw);
    info = sigAheadInfo(G.pos.x, G.pos.z, fx, fz, nowT);
  }
  const show = !!info;
  if(_sigChipOn !== show){
    _sigChipOn = show;
    el.classList.toggle('off', !show);
    if(show) el.removeAttribute('aria-hidden'); else el.setAttribute('aria-hidden', 'true');
  }
  if(!show){ if(_sigChipKey){ _sigChipKey = ''; el.removeAttribute('data-state'); el.removeAttribute('data-axis'); el.removeAttribute('data-warn'); el.removeAttribute('aria-label'); } return; }
  const ico = info.state === 'green' ? '🟢' : info.state === 'yellow' ? '🟡' : '🔴';
  const nm = info.state === 'green' ? '초록' : info.state === 'yellow' ? '노랑' : '빨강';
  const distM = Math.max(1, Math.round(info.dist));   // v88 — 앞 교차로까지 남은 거리(m)
  const warn = sigWarnState(info);                     // v88 — 신호 임박 펄스(≤25m · 노란불 / 초록 ≤3초 · 빨간불은 0)
  const key = info.axis + '|' + info.state + '|' + info.sec + '|' + distM + '|' + (warn ? 'w' : '') + '|' + info.ix + ',' + info.iz;
  if(key !== _sigChipKey){
    _sigChipKey = key;
    $('sigIco').textContent = ico; $('sigSec').textContent = info.sec;
    const sd = $('sigDist'); if(sd) sd.textContent = distM;
    el.dataset.state = info.state; el.dataset.axis = info.axis;
    if(warn) el.dataset.warn = '1'; else el.removeAttribute('data-warn');
    el.setAttribute('aria-label', '앞 교차로 신호등 ' + nm + ' · ' + info.sec + '초 남음 · ' + distM + 'm 앞');
  }
  const pct = Math.max(0, Math.min(100, Math.round(info.remain / Math.max(0.1, info.total) * 100)));
  if(pct !== _sigChipPct){ _sigChipPct = pct; const f = $('sigFill'); if(f) f.style.width = pct + '%'; }
}
function updateHUD(){
  const tm = Math.floor(G.timeMin) % 1440;
  hudEls.clock.textContent = String(Math.floor(tm/60)).padStart(2,'0') + ':' + String(tm%60).padStart(2,'0');
  hudEls.date.textContent = dayLabel(G.day);
  hudEls.cash.textContent = U.won(G.cash);
  if(hudEls.gems) hudEls.gems.textContent = U.fmt(G.gems);
  const rating = Math.max(3.5, 5 - G.stats.violations*0.1).toFixed(1);
  hudEls.sub.textContent = (G.welcomeBadge ? '🎖 ' : '') + '배달 ' + G.stats.deliveries + '건 · ★' + rating;
  if(G.mode === 'interior') layoutModePill();   // v38.1 — 현금/다이아 표기 폭이 바뀌면 배너 폭도 따라 갱신
  hudEls.hunger.style.width = clamp(G.hunger,0,100) + '%';
  hudEls.energy.style.width = clamp(G.energy,0,100) + '%';
  /* v47 — 🏃 달리기 피로 시각 피드백: 달리기 중 기력 바 앰버 호흡 펄스 · 숨참(잠금) 중 붉은 펄스 + 버프 스트립 미니 뱃지(신규 HUD 버튼 0) */
  const runNow = !!G.charSprint && !G.sprintLock && (G.mode === 'foot' || G.mode === 'interior');
  if(hudEls.energy.classList.contains('running') !== runNow) hudEls.energy.classList.toggle('running', runNow);
  if(hudEls.energy.classList.contains('exhausted') !== !!G.sprintLock) hudEls.energy.classList.toggle('exhausted', !!G.sprintLock);
  // buffs
  let bh = '';
  if(G.sprintLock) bh += '<div class="buff breath">😮‍💨 숨참 · 숨 고르는 중</div>';
  else if(runNow) bh += '<div class="buff run">🏃 전력질주</div>';
  if(G.buffs.cine > 0) bh += '<div class="buff">🍿 영화 버프 ' + U.mmss(G.buffs.cine) + ' · 속도+10%</div>';
  if(G.buffs.rest > 0) bh += '<div class="buff">🌅 휴식 버프 ' + U.mmss(G.buffs.rest) + ' · 속도+5%</div>';
  if(G.buffs.meal > 0) bh += '<div class="buff">🍜 포만감 버프 ' + U.mmss(G.buffs.meal) + ' · 기력 소모↓</div>';
  if(G.buffs.date > 0) bh += '<div class="buff">💖 설렘 버프 ' + U.mmss(G.buffs.date) + ' · 기력 소모 −20%</div>';
  const bkey = Math.ceil(G.buffs.cine) + '|' + Math.ceil(G.buffs.rest) + '|' + Math.ceil(G.buffs.meal||0) + '|' + Math.ceil(G.buffs.date||0) + '|' + (G.sprintLock ? 'x' : (runNow ? 'r' : ''));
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
    // v13 — GTA풍 미션 카드 둘째 줄 (임무 설명)
    if(hudEls.mcDest){
      const dd2 = G.delivery; let line;
      if(dd2 && dd2.stage === 'pickup') line = '🏪 ' + dd2.store.name + '에서 픽업 → ' + dd2.drop.name;
      else if(dd2) line = '📦 ' + dd2.drop.name + ' 고객에게 배달' + (dd2.dist ? ' (' + Math.round(dd2.dist) + 'm)' : '');
      else if(G.call) line = '📞 새 배달 콜이 왔어요 — 확인해 주세요';
      else if(G.navTarget) line = '📍 ' + tg.name + '까지 ' + rem + 'm 이동';
      else line = '🛵 자유주행 중 · 콜 대기';
      if(hudEls.mcDest.textContent !== line) hudEls.mcDest.textContent = line;
    }
  } else {
    hudEls.route.classList.add('hidden');
  }
  // GPS 미니맵 바로 아래 초슬림 안내 바 (다음 회전 / 목적지·남은 거리)
  const naviStep = $('naviStep'), naviDest = $('naviDest');
  if(naviStep){
    if(G.mode !== 'interior' && G.started){
      naviStep.classList.remove('hidden'); naviDest.classList.remove('hidden');
      const gd = navGuide();
      $('naviTurn').textContent = gd.turnIcon; $('naviTurnTxt').textContent = gd.turnTxt; $('naviTurnDist').textContent = gd.turnDist + 'm';
      // v85 — 회전(또는 도착) 임박 60m 이내: 큰 방향 아이콘 + 거리 배지로 강조 · 25m 이내 맥동
      const nearTurn = gd.turnDist <= 60 && (gd.turnTxt === '좌회전' || gd.turnTxt === '우회전' || gd.turnTxt === '유턴' || gd.turnTxt === '도착');
      naviStep.classList.toggle('turn-now', nearTurn);
      naviStep.classList.toggle('turn-imminent', nearTurn && gd.turnDist <= 25);
      $('naviDestIco').textContent = gd.destIcon; $('naviDestName').textContent = gd.name; $('naviRemain').textContent = gd.remain + 'm';
    } else {
      naviStep.classList.add('hidden'); naviDest.classList.add('hidden');
    }
  }
  updateSigChip();   // v86 — 🚦 접근 중 교차로 신호등 남은 시간 칩 (내비 바로 아래)
  // 콜 카드가 뜬 상태면 네비 칩·버프를 아래로 내려 겹침 방지
  const callOn = !hudEls.call.classList.contains('hidden');
  if(document.body.classList.contains('call-on') !== callOn) document.body.classList.toggle('call-on', callOn);
  // v29.1 — 🗺️ 이동 버튼은 도시(외부) 화면에서만 표시 (실내에선 ☰ 메뉴 · 🧘 힐링만) + 선택된 네비 목적지 하이라이트
  const om = $('openMove'); if(om){ const omHid = G.mode === 'interior'; if(om.classList.contains('hidden') !== omHid) om.classList.toggle('hidden', omHid); }
  const qr = $('qRealty');
  if(qr){ const label = G.homes.length ? '내 집' : '집'; const k = label + G.homes.length;
    if(qr.dataset.k !== k){ qr.dataset.k = k; qr.innerHTML = '<i>🏠</i>' + label; qr.setAttribute('aria-label', G.homes.length ? '내 집 열기' : '한빛부동산 매물 열기'); } }
  for(const id in NAV_BTN){ const nb = $(NAV_BTN[id]); if(nb){ const on = G.navTarget === id; nb.classList.toggle('on', on); const pv = on ? 'true' : 'false'; if(nb.getAttribute('aria-pressed') !== pv) nb.setAttribute('aria-pressed', pv); } }   // ♿ v142 — 길 안내 토글 상태 aria-pressed 동기화(시각 .on 무수정)
  // 시승 배너 카운트다운 갱신 (+ 종료 직전/종료 시 📺 광고 +20초 연장 버튼)
  if(G.trial){
    const tb = $('trialTime'); if(tb && !G.trial.ended) tb.textContent = Math.max(0, Math.ceil(G.trial.t)) + '초';
    const tb2 = $('trialBar');
    if(tb2) tb2.classList.toggle('hidden', G.mode === 'interior' || !G.started);
    const tex = $('trialAdExt');
    if(tex) tex.classList.toggle('hidden', !(G.trial.ended || G.trial.t <= 10));
  }
  // 🗺️ 구역 배지 (명동 · 성수동 · 홍대·연남 · 강남·역삼)
  const zb = $('zoneBadge');
  if(zb){
    const z = D.zoneById[G.zone || 'myeongdong'];
    if(z && zb.dataset.z !== z.id){
      zb.dataset.z = z.id;
      $('zoneIco').textContent = z.icon; $('zoneNm').textContent = z.name; $('zoneTag').textContent = z.tagline;
      zb.style.setProperty('--zc', z.color); zb.style.setProperty('--zc2', z.accent);
    }
    zb.classList.toggle('hidden', !G.started || G.mode === 'interior' || G.mode === 'title');
  }
  // 🌙 v14 힐링 무드 칩 (상단 작은 칩 — 탭하면 블루아워 → 노을 → 비 오는 밤 순환)
  const mc = $('moodChip');
  if(mc){
    mc.classList.toggle('hidden', !G.started || G.mode === 'interior' || G.mode === 'title');
    const md = W.moodCfg || {id:'bluehour', name:'블루아워', icon:'🌃'};
    const mk = md.id + '|' + md.name;
    if(mc.dataset.k !== mk){
      mc.dataset.k = mk; mc.dataset.mood = md.id;
      const mi = mc.querySelector('.mc-ico'), mt = mc.querySelector('.mc-tx');
      if(mi) mi.textContent = md.icon || '🌃'; if(mt) mt.textContent = md.name || '블루아워';
    }
  }
  // 📱 핸들 뷰 버튼은 두바퀴 탈것 주행 중에만
  if(G.mode !== 'drive') setHandleBtn(false);
  // 📜 퀘스트 보상 알림 점 · 📅 출석 알림 점 · 🧾 가계부 정산 알림 점
  updateQuestBadge();
  updateAttendBadge();
  const ldot = $('ledgerDot'); if(ldot) ldot.classList.toggle('hidden', !(G.ledger && G.ledger.unseen != null));
  const sdot = $('stockDot'); if(sdot) sdot.classList.toggle('hidden', !(G.market && G.market.unseen));
}

/* ============ GPS 미니맵 (GTA풍 · 256px 캔버스 / 122px 글래스 — 서울 10구역 전체맵 · v22) ============ */
const radar = $('radar'), rctx = radar.getContext('2d');
let radarT = 0;
const RADAR_RANGE = D.cityHalf + 5;   // v22 — 10구역(±137m) 전체 표시
const LANDMARKS = [
  {id:'dept', icon:'🏬', label:'백화점', x:20, z:-6.9, color:'#ffd166', dy:-16},
  {id:'realty', icon:'🏠', label:'집', x:15, z:7.3, color:'#5ce1e6', dy:17},
  {id:'restaurant', icon:'🍜', label:'식당', x:-24, z:-17.4, color:'#ffb454', dy:17},
  {id:'showroom', icon:'🏎️', label:'전시장', x:-12.5, z:-7.2, color:'#c6ff4d', dy:17},
  {id:'tree', icon:'🎄', label:'트리', x:-14.5, z:17, color:'#5ee6a8', dy:17},
  // 구역 대표 핫플 (작은 아이콘)
  {id:'gamjatang', icon:'🍖', x:-44.2, z:-57, color:'#ff7a45', small:true, dy:-12},
  {id:'trimage', icon:'👑', x:-42.5, z:25, color:'#ffd166', small:true, dy:13},
  {id:'mochi', icon:'🍑', x:43.7, z:-55, color:'#ff7eb6', small:true, dy:-12},
  {id:'busking', icon:'🎸', x:58.5, z:22, color:'#c77dff', small:true, dy:13},
  {id:'huoguo', icon:'🍲', x:-25, z:43.7, color:'#ff5c5c', small:true, dy:-12},
  {id:'teheran', icon:'🏢', x:25, z:57.5, color:'#5ce1e6', small:true, dy:13},
  // v22 신규 6구역 대표 아이콘
  {id:'jongno_hanok', icon:'🏯', x:-93.5, z:-65, color:'#ff4d5e', small:true, dy:-12},
  {id:'eul_golbaengi', icon:'🍶', x:-25, z:-95, color:'#ffa94d', small:true, dy:-12},
  {id:'hangang', icon:'🌉', x:-100, z:100, color:'#38d9a9', small:true, dy:13},
  {id:'itaewon', icon:'🌍', x:93.5, z:-104, color:'#e64980', small:true, dy:-12},
  {id:'sundae', icon:'🍢', x:25, z:95, color:'#4c6ef5', small:true, dy:13},
  {id:'jtower', icon:'🎡', x:93.5, z:104, color:'#a9e34b', small:true, dy:13}
];
// v22 — RADAR_ZONE_LABEL 삭제: 구역별 좌표는 D.zones[].label · 유무는 z.radarBig
function rrect(ctx, x, y, w, h, r){
  ctx.beginPath();
  ctx.moveTo(x+r, y); ctx.lineTo(x+w-r, y); ctx.quadraticCurveTo(x+w, y, x+w, y+r);
  ctx.lineTo(x+w, y+h-r); ctx.quadraticCurveTo(x+w, y+h, x+w-r, y+h);
  ctx.lineTo(x+r, y+h); ctx.quadraticCurveTo(x, y+h, x, y+h-r);
  ctx.lineTo(x, y+r); ctx.quadraticCurveTo(x, y, x+r, y); ctx.closePath();
}
function drawRadar(){
  const SZ = 256, cx = 128, cy = 128;
  const S1 = SZ / (RADAR_RANGE*2); // 서울 10구역 전체(±137m) 표시
  rctx.clearRect(0,0,SZ,SZ);
  rctx.save();
  rrect(rctx, 0, 0, SZ, SZ, 50); rctx.clip();
  const bgGrad = rctx.createLinearGradient(0,0,0,SZ);
  bgGrad.addColorStop(0,'rgba(12,20,44,.94)'); bgGrad.addColorStop(1,'rgba(6,10,24,.96)');
  rctx.fillStyle = bgGrad; rctx.fillRect(0,0,SZ,SZ);
  const sx = x => cx + x*S1, sz = z => cy + z*S1;
  // ---- 10구역 색감 (v22 — D.zones[].radar 사각형 순회) ----
  const zr = (x1, z1, x2, z2, color, alpha)=>{
    rctx.fillStyle = color; rctx.globalAlpha = alpha;
    rctx.fillRect(sx(x1), sz(z1), (x2-x1)*S1, (z2-z1)*S1);
    rctx.globalAlpha = 1;
  };
  for(const z of D.zones) for(const r of (z.radar || [])) zr(r[0], r[1], r[2], r[3], z.color, z.radarBig ? 0.12 : 0.10);
  // 도시 경계
  rctx.strokeStyle = 'rgba(120,150,230,.2)'; rctx.lineWidth = 1.5;
  rctx.strokeRect(sx(-D.cityHalf), sz(-D.cityHalf), D.cityHalf*2*S1, D.cityHalf*2*S1);
  // 건물 블록
  for(const c of W.colliders){
    rctx.fillStyle = 'rgba(130,160,255,.15)';
    rctx.fillRect(sx(c.x1), sz(c.z1), (c.x2-c.x1)*S1, (c.z2-c.z1)*S1);
    rctx.strokeStyle = 'rgba(150,180,255,.22)'; rctx.lineWidth = 0.8;
    rctx.strokeRect(sx(c.x1)+0.4, sz(c.z1)+0.4, (c.x2-c.x1)*S1-0.8, (c.z2-c.z1)*S1-0.8);
  }
  // 도로 그리드
  const RW = Math.max(3.2, D.roadHalf*2*S1);
  for(const r of D.roads){
    rctx.fillStyle = 'rgba(52,68,120,.94)';
    rctx.fillRect(sx(r)-RW/2, 0, RW, SZ);
    rctx.fillRect(0, sz(r)-RW/2, SZ, RW);
  }
  rctx.save();
  rctx.strokeStyle = 'rgba(255,220,140,.36)'; rctx.lineWidth = 1; rctx.setLineDash([4,5]);
  for(const r of D.roads){
    rctx.beginPath(); rctx.moveTo(sx(r), 0); rctx.lineTo(sx(r), SZ); rctx.stroke();
    rctx.beginPath(); rctx.moveTo(0, sz(r)); rctx.lineTo(SZ, sz(r)); rctx.stroke();
  }
  rctx.restore();
  // 교차로 횡단보도
  rctx.fillStyle = 'rgba(235,242,255,.42)';
  for(const ix of D.roads) for(const iz of D.roads){
    for(let k=-1;k<=1;k++){
      const o = k*2.6*S1*0.7;
      rctx.fillRect(sx(ix)+o-1, sz(iz)-RW/2-3.4, 2, 2.6);
      rctx.fillRect(sx(ix)+o-1, sz(iz)+RW/2+0.8, 2, 2.6);
      rctx.fillRect(sx(ix)-RW/2-3.4, sz(iz)+o-1, 2.6, 2);
      rctx.fillRect(sx(ix)+RW/2+0.8, sz(iz)+o-1, 2.6, 2);
    }
  }
  // 광장 트리 zone
  rctx.fillStyle = 'rgba(94,230,168,.18)'; rctx.beginPath(); rctx.arc(sx(-20), sz(17.5), 4.2, 0, Math.PI*2); rctx.fill();
  // 차량
  rctx.fillStyle = 'rgba(255,255,255,.42)';
  for(const c of W.cars){ rctx.beginPath(); rctx.arc(sx(c.g.position.x), sz(c.g.position.z), 1.5, 0, Math.PI*2); rctx.fill(); }
  // ---- 구역 이름 ----
  rctx.textAlign = 'center'; rctx.textBaseline = 'middle';
  for(const z of D.zones){
    const L = z.label; if(!L) continue;
    const fs = z.radarBig ? 13 : 11;
    rctx.font = '900 ' + fs + 'px Pretendard, "Apple SD Gothic Neo", sans-serif';
    rctx.lineWidth = z.radarBig ? 3.5 : 3;
    rctx.strokeStyle = 'rgba(4,6,14,.95)'; rctx.lineJoin = 'round';
    const nm = z.short || z.name;
    rctx.strokeText(nm, sx(L.x), sz(L.z));
    rctx.fillStyle = z.color; rctx.fillText(nm, sx(L.x), sz(L.z));
    // 구역 색 양옆 점
    const dw = z.radarBig ? 26 : 21;
    rctx.fillStyle = z.color; rctx.beginPath(); rctx.arc(sx(L.x) - dw, sz(L.z), 2.4, 0, Math.PI*2); rctx.fill();
    rctx.beginPath(); rctx.arc(sx(L.x) + dw, sz(L.z), 2.4, 0, Math.PI*2); rctx.fill();
  }
  // ---- 랜드마크 아이콘 ----
  for(const lm of LANDMARKS){
    const X = sx(lm.x), Z = sz(lm.z);
    const R = lm.small ? 6.4 : 8.2;
    rctx.save(); rctx.shadowColor = lm.color; rctx.shadowBlur = 6;
    rctx.fillStyle = lm.color; rctx.beginPath(); rctx.arc(X, Z, R, 0, Math.PI*2); rctx.fill();
    rctx.restore();
    rctx.fillStyle = '#0a0e1e'; rctx.beginPath(); rctx.arc(X, Z, R-1.8, 0, Math.PI*2); rctx.fill();
    rctx.font = (lm.small ? 9 : 12) + 'px "Apple Color Emoji","Noto Color Emoji",sans-serif';
    rctx.fillText(lm.icon, X, Z + 0.5);
  }
  // 배달 목적지 (v85 — 256px 캔버스가 119px로 줄어 보이므로 크기·대비 확대)
  if(G.delivery && G.mode !== 'interior'){
    const d = G.delivery, tx = d.stage==='pickup' ? d.store.x : d.drop.x, tz = d.stage==='pickup' ? d.store.z : d.drop.z;
    const colr = d.stage==='pickup' ? '#ffd166' : (d.cake ? '#ff7eb6' : '#5ee6a8');
    const pulse = 9 + Math.sin(nowT*6)*4;
    rctx.save(); rctx.shadowColor = colr; rctx.shadowBlur = 8;
    rctx.strokeStyle = colr; rctx.lineWidth = 3.2;
    rctx.beginPath(); rctx.arc(sx(tx), sz(tz), pulse, 0, Math.PI*2); rctx.stroke();
    rctx.fillStyle = colr; rctx.beginPath(); rctx.arc(sx(tx), sz(tz), 5.2, 0, Math.PI*2); rctx.fill();
    rctx.restore();
  }
  // v85 — 네비 경로: 네온 글로우 3겹 + 흐르는 점선 + 목적지 핀(플레이어 화살표와 확실히 구분)
  if((G.mode === 'drive' || G.mode === 'foot') && nav.path.length > 1){
    const tg = nav.target || navTarget();
    const ncol = tg.color || '#5ce1e6';
    rctx.save();
    rctx.lineJoin = 'round'; rctx.lineCap = 'round';
    rctx.beginPath();
    for(let i=0;i<nav.path.length;i++){
      const X = sx(nav.path[i].x), Z = sz(nav.path[i].z);
      if(i === 0) rctx.moveTo(X, Z); else rctx.lineTo(X, Z);
    }
    rctx.strokeStyle = ncol; rctx.shadowColor = ncol; rctx.shadowBlur = 9;
    rctx.globalAlpha = 0.30; rctx.lineWidth = 14; rctx.stroke();
    rctx.globalAlpha = 1; rctx.lineWidth = 6.0; rctx.stroke();
    rctx.shadowBlur = 0;
    rctx.lineWidth = 2.4; rctx.strokeStyle = 'rgba(255,255,255,.96)';
    rctx.setLineDash([7, 8]); rctx.lineDashOffset = -(nowT * 30) % 15; rctx.stroke();
    rctx.setLineDash([]);
    // 목적지 핀 (원형 헤드 + 아래 꼬리 + 흰 코어 + 맥동 링)
    const DX = sx(tg.x), DZ = sz(tg.z);
    const pr = 12 + Math.sin(nowT*6) * 3;
    rctx.shadowColor = ncol; rctx.shadowBlur = 10;
    rctx.strokeStyle = ncol; rctx.lineWidth = 3.2; rctx.globalAlpha = 0.9;
    rctx.beginPath(); rctx.arc(DX, DZ - 2, pr, 0, Math.PI*2); rctx.stroke();
    rctx.globalAlpha = 1;
    rctx.fillStyle = ncol;
    rctx.beginPath(); rctx.arc(DX, DZ - 5, 8.6, 0, Math.PI*2); rctx.fill();
    rctx.beginPath(); rctx.moveTo(DX - 6.2, DZ + 1.5); rctx.lineTo(DX + 6.2, DZ + 1.5); rctx.lineTo(DX, DZ + 12.5); rctx.closePath(); rctx.fill();
    rctx.shadowBlur = 0;
    rctx.fillStyle = '#ffffff'; rctx.beginPath(); rctx.arc(DX, DZ - 5, 3.6, 0, Math.PI*2); rctx.fill();
    rctx.strokeStyle = 'rgba(6,12,24,.85)'; rctx.lineWidth = 1.6; rctx.beginPath(); rctx.arc(DX, DZ - 5, 8.6, 0, Math.PI*2); rctx.stroke();
    rctx.restore();
  }
  // 도보 중 주차된 스쿠터
  if(G.mode === 'foot'){
    rctx.fillStyle = '#5ce1e6'; rctx.strokeStyle = '#06121a'; rctx.lineWidth = 1.2;
    rctx.beginPath(); rctx.arc(sx(G.pos.x), sz(G.pos.z), 3.2, 0, Math.PI*2); rctx.fill(); rctx.stroke();
  }
  // 플레이어 화살표 + 시야 부채꼴
  let px, pz, pyaw;
  if(G.mode === 'drive'){ px = G.pos.x; pz = G.pos.z; pyaw = G.pos.yaw; }
  else if(G.mode === 'foot'){ px = G.char.x; pz = G.char.z; pyaw = G.char.yaw; }
  else if(G.mode === 'interior' && I.active){
    px = G.lastPortal ? G.lastPortal.x : 0; pz = G.lastPortal ? G.lastPortal.z : 0; pyaw = 0;
  }
  if(px != null){
    const PX = sx(px), PZ = sz(pz);
    const ang = Math.PI/2 - pyaw;
    const cone = rctx.createRadialGradient(PX, PZ, 1.5, PX, PZ, 26);
    cone.addColorStop(0, 'rgba(92,225,230,.55)'); cone.addColorStop(1, 'rgba(92,225,230,0)');
    rctx.save(); rctx.fillStyle = cone;
    rctx.beginPath(); rctx.moveTo(PX, PZ); rctx.arc(PX, PZ, 26, ang - 0.55, ang + 0.55); rctx.closePath(); rctx.fill();
    rctx.restore();
    rctx.save(); rctx.translate(PX, PZ); rctx.rotate(Math.PI - pyaw);
    // v85 — 먼저 네온 테두리+글로우를 그리고(그림자) 그 위에 흰 채움 → 흰 코어가 쌔아지지 않게
    rctx.shadowColor = '#ff4d8d'; rctx.shadowBlur = 10;
    rctx.strokeStyle = '#ff2e7e'; rctx.lineWidth = 3.6;
    rctx.beginPath(); rctx.moveTo(0,-16.5); rctx.lineTo(11.2,12.0); rctx.lineTo(0,6.6); rctx.lineTo(-11.2,12.0); rctx.closePath(); rctx.stroke();
    rctx.shadowBlur = 0; rctx.fillStyle = '#ffffff'; rctx.fill();
    rctx.restore();
  }
  rctx.restore();
  // 내부 테두리 하이라이트
  rctx.strokeStyle = 'rgba(160,220,255,.3)'; rctx.lineWidth = 3;
  rrect(rctx, 3, 3, SZ-6, SZ-6, 48); rctx.stroke();
}

/* ============ 도크 (실내 매장 하단 바) ============ */
function hideDock(){
  $('dock').classList.add('hidden'); document.body.classList.remove('dock-on'); G.dockOn = false;
}
function showDock(){
  const a = I.active; if(!a || !a.dock) return hideDock();
  const dk = a.dock;
  let cards = [];
  let dockHint = '탭해서 바로 구매';   // ♿ v157 — 도크 종류별 헤더 힌트(#dockHint 고정 문구가 '무료 입어보기'·'미니게임 참여'·'주문'·'관람'·'무료' 도크와 모순)
  const cashNow = ()=>G.cash;
  const outfitLabel = {jacket:'자켓', pants:'팬츠', helmet:'헬멧'};
  if(dk.kind === 'clothes'){
    const items = D.outfits.filter(o=>o.floor===dk.floor);
    const eff = effectiveOutfit();
    $('dockTitle').textContent = '🛍 ' + D.floors[dk.floor].label + ' ' + D.floors[dk.floor].short + ' — 탭하면 무료 입어보기';
    dockHint = '탭 = 피팅 후 구매';   // ♿ v157
    for(const it of items){
      const fitting = !!(G.tryon && G.tryon.items && G.tryon.items[it.cat] && G.tryon.items[it.cat].id === it.id);
      const using = eff[it.cat].id === it.id && !fitting;
      const owned = G.owned.includes(it.id);
      cards.push('<button class="dcard' + (using?' using':fitting?' fitting':owned?' owned':'') + '" data-act="tryon" data-id="' + it.id + '">'
        + '<div class="dc-top"><span class="sw" style="background:' + it.color + '"></span><span class="nm">' + it.name + '</span></div>'
        + '<div class="fx">' + outfitLabel[it.cat] + ' · ' + it.desc + '</div>'
        + '<div class="pr">' + (using ? '착용 중' : fitting ? '피팅 중' : owned ? '보유 · 무료로 입기' : U.won(it.price)) + '</div></button>');
    }
  } else if(dk.kind === 'toys'){
    $('dockTitle').textContent = '🎮 8F 장난감·오락실 — 탭해서 미니게임 시작';
    dockHint = '탭 = 미니게임 참여';   // ♿ v157
    const arc = [
      {id:'claw', ic:'🧸', name:'인형뽑기', fx:'1회 ₩10,000 · 스킨/가구', price:10000},
      {id:'shoot', ic:'🎯', name:'사격 게임', fx:'1회 ₩20,000 · 14초 12/12 → ₩100만', price:20000},
      {id:'basket', ic:'🏀', name:'농구 게임', fx:'1회 ₩15,000 · 30점 → ₩100만', price:15000},
      {id:'ride', ic:'🏍', name:'아케이드 라이딩', fx:'1회 ₩15,000 · 30초 무충돌 → ₩100만', price:15000}
    ];
    for(const g of arc){
      cards.push('<button class="dcard arc' + (G.cash < g.price ? ' poor' : '') + '" data-act="mg" data-id="' + g.id + '">'
        + '<div class="dc-top"><span class="ic">' + g.ic + '</span><span class="nm">' + g.name + '</span></div>'
        + '<div class="fx">' + g.fx + '</div>'
        + '<div class="pr">' + U.won(g.price) + '<small>참여</small></div></button>');
    }
    for(const it of (D.docks.toys || [])){
      cards.push('<button class="dcard' + (G.cash < it.price ? ' poor' : '') + '" data-act="consume" data-id="' + it.id + '" data-kind="toys">'
        + '<div class="dc-top"><span class="ic">' + it.ic + '</span><span class="nm">' + it.name + '</span></div>'
        + '<div class="fx">' + it.fx + '</div>'
        + '<div class="pr">' + (it.price === 0 ? '무료' : U.won(it.price)) + '</div></button>');
    }
  } else if(dk.kind === 'tuning'){
    $('dockTitle').textContent = '🔧 라이더 튜닝샵 — 업그레이드';
    dockHint = '탭 = 업그레이드';   // ♿ v157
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
    dockHint = '탭 = 관람권 구매';   // ♿ v157
    const c = D.cinema;
    cards.push('<button class="dcard' + (G.cash < c.price ? ' poor' : '') + '" style="width:160px" data-act="film">'
      + '<div class="dc-top"><span class="ic">🎟️</span><span class="nm">' + c.title + '<br><small style="opacity:.65;font-weight:600">상영시간 ' + c.dur + '초 · 팝콘+콜라</small></span></div>'
      + '<div class="fx">' + c.fx + '<br>' + c.buffText + '</div>'
      + '<div class="pr">' + U.won(c.price) + '</div></button>');
  } else if(dk.kind === 'restaurant'){
    $('dockTitle').textContent = '🍜 명동칼국수 — 메뉴 (탭해서 주문)';
    dockHint = '탭 = 주문';   // ♿ v157
    for(const it of D.restaurant.menu){
      cards.push('<button class="dcard' + (G.cash < it.price ? ' poor' : '') + '" data-act="eat" data-id="' + it.id + '">'
        + '<div class="dc-top"><span class="ic">' + it.ic + '</span><span class="nm">' + it.name + '</span></div>'
        + '<div class="fx">' + it.fx + '</div>'
        + '<div class="pr">' + U.won(it.price) + '</div></button>');
    }
  } else {
    const list = D.docks[dk.kind] || [];
    const freeDock = (dk.kind === 'observatory');   // ♿ v157 — 13F 전망대는 카드가 '야경 감상 (무료)' 뿐인데 제목이 '탭해서 구매'
    $('dockTitle').textContent = '🛍 ' + D.floors[a.floor].label + ' ' + D.floors[a.floor].short + (freeDock ? ' — 탭하면 무료 관람' : ' — 탭해서 구매');
    if(freeDock) dockHint = '무료 감상';   // ♿ v157
    for(const it of list){
      cards.push('<button class="dcard' + (G.cash < it.price ? ' poor' : '') + '" data-act="consume" data-id="' + it.id + '" data-kind="' + dk.kind + '">'
        + '<div class="dc-top"><span class="ic">' + it.ic + '</span><span class="nm">' + it.name + '</span></div>'
        + '<div class="fx">' + it.fx + '</div>'
        + '<div class="pr">' + (it.price === 0 ? '무료' : U.won(it.price)) + '</div></button>');
    }
  }
  $('dockHint').textContent = dockHint;   // ♿ v157 — 도크 종류별 힌트(구매 도크는 기존 '탭해서 바로 구매' 그대로)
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
  h += '</div><div class="note">🛗 가고 싶은 층을 누르면 바로 이동해요. 2~5F 의류 매장에서 옷을 <b>무료로 입어 보고</b> 구매하고, 8F 오락실에서 인형뽑기·사격·농구·라이딩 미니게임을 즐기고, 10F 영화관에서 영화도 보고, B1에서 스쿠터를 튜닝하세요!</div>';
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
/* 안내 데스크 — 층별 볼거리 안내 */
function openInfo(){
  let h = '<div class="look-hero"><div class="lh-nm">ℹ️ 신명백화점 안내 데스크</div><div class="lh-sub">층을 누르면 바로 그 층으로 이동해요. 구경하고 싶은 층을 골라 보세요!</div></div><div class="elev-grid">';
  for(const f of D.floorOrder){
    const fl = D.floors[f];
    h += '<button class="elev-b" data-floor="' + f + '"><b>' + fl.label + '</b><span>' + fl.short + '</span></button>';
  }
  h += '</div><div class="sec-title">층별 볼거리</div><div class="look-list">';
  for(const f of D.floorOrder){ const fl = D.floors[f]; h += '<div class="look-item"><span><b>' + fl.label + ' ' + fl.name + '</b> — ' + fl.desc + '</span></div>'; }
  h += '</div>';
  openSheet('ℹ️ 안내 데스크 · 층별 안내', h, 'info');
}
/* 층별 살펴보기 콘텐츠 */
const LOOK_INFO = {
  '1': {lines:['분수대와 반짝이는 크리스마스 트리 조형물이 로비 한가운데에 있어요.','양쪽 벽 6개 명품 부티크 쇼윈도에 마네킹·진열 케이스가 전시돼 있어요.','안내 데스크(ℹ️)에서 층별 안내를 받을 수 있어요.'], points:['🏛 중앙 분수대 & 크리스마스 트리 조형물','👜 좌측 부티크 — MAISON OR · NOIR PARIS · ETOILE','💎 우측 부티크 — LUMIERE · VELVET · AURUM','ℹ️ 안내 데스크 · 안내원 상주']},
  '2': {lines:['행거 랙 6개와 마네킹 4대, 유리 진열 케이스가 매장을 채우고 있어요.','테이블 위 접힌 옷을 구경하고 아래 도크나 [👕 입어보기]로 입어 보세요.'], points:['🧥 행거 레일 6개 (자켓·팬츠·니트 6~8벌씩)','🧍 마네킹 4대 — 서로 다른 코디','👜 가방·신발·향수·워치 진열 케이스','🧾 카운터 · 점원 상주','🪞 전신 거울 스팟']},
  '3': {lines:['한파 대비 롱패딩·숏패딩·트렌치·후드가 한자리에!','입구 앞 마네킹이 패딩 코디를 입고 서 있어요.'], points:['🧥 패딩 · 트렌치 · 후드 행거 6개','🧍 마네킹 4대 — 패딩/후드/헬멧 코디','👟 부츠·가방·향수 진열 케이스','🧾 카운터 · 점원 상주']},
  '4': {lines:['네온 컬러 스트릿 무드! 카고·조거·풀페이스 헬멧이 전시돼 있어요.'], points:['🟣 네온 핑크·퍼플·카모 컬렉션','🧍 마네킹 4대 — 스트릿 풀코디','👜 셀럽 무드 가방·주얼리 케이스','🧾 카운터 · 점원 상주']},
  '5': {lines:['골드·실버·벨벳 한정판 명품 컬렉션. 매장 곳곳이 금장 조명으로 빛나요.'], points:['👑 한정판 골드/실버/벨벳 컬렉션','🧍 마네킹 4대 — 명품 코디','💎 주얼리·워치·향수 진열 케이스','🧾 카운터 · 점원 상주']},
  '6': {lines:['TV 월 6대와 냉장고·세탁기 체험 코너, 모바일 체험 카운터가 있어요.'], points:['📺 TV 월 6대 (백월)','🧊 냉장고 3대 · 세탁기 3대','📱 모바일 체험 카운터 · 점원 상주','🔊 사운드 타워 & 💻 노트북 체험대']},
  '7': {lines:['양면 책장 곤돌라와 베스트셀러 월, 북카페 소파와 독서 테이블이 있어요.'], points:['📚 베스트셀러·소설 곤돌라 2열','🛋️ 북카페 소파 & 독서 테이블','📰 잡지 진열대 · 지구본','🧾 계산대 · 점원 상주']},
  '8': {lines:['거대한 곰돌이 인형과 블록 놀이존, 그리고 미니게임 4종이 있는 오락실이 있어요!','인형뽑기 기계 2대와 사격·농구·라이딩 게임기가 뒤쪽 벽에 나란히 있어요. 기계 앞에서 [🎮 참여하기]를 누르거나 아래 도크에서 바로 시작하세요.'], points:['🧸 대형 곰돌이 인형 (3m) · 블록 놀이존','🕹 🧸 인형뽑기 (₩10,000) — 스킨·내 집 가구 경품! (정중앙 ±6px 확정)','🎯 사격 게임 (₩20,000) — 14초·12표적, 무감점 12/12 시 ₩1,000,000! (폭탄 -1점·-1.5초)','🏀 농구 게임 (₩15,000) — 20초, 30점 시 ₩1,000,000! (20점 ₩200,000 · 12점 ₩50,000)','🏍 아케이드 라이딩 (₩15,000) — 30초 무충돌 완주 시 ₩1,000,000! (1회 충돌 ₩80,000 · 2회 ₩20,000)','🚂 장난감 기차 테이블 · 카운터 점원 상주']},
  '9': {lines:['에스프레소 머신에서 김이 모락모락, 케이크 쇼케이스와 바 스툴이 있어요.','바리스타가 카운터에 있어요. 아래 도크에서 커피·케이크를 주문해 보세요.'], points:['☕ 에스프레소 머신 · 바리스타 상주','🍰 딸기 생크림 케이크 진열 쇼케이스','🪑 카페 테이블 4개 · 바 스툴 3개','🌿 감성 펜던트 조명']},
  '10': {lines:['계단식 좌석 5열과 대형 스크린 · 붉은 커튼이 있는 상영관이에요.','매표소(🎟️)와 팝콘 매점(🍿)에 점원이 있어요. 좌석 앞에서 [🎬 좌석에 앉아 관람]!'], points:['🎬 계단식 좌석 5열 · 통로 미등','🍿 팝콘 매점 — 팝콘 머신 & 점원','🎟️ 매표소 — 점원 상주','🖼️ 대기 포스터 월 3종']},
  '11': {lines:['오픈 키친에서 셰프가 요리 중! 테이블마다 촛불과 와인잔이 세팅돼 있어요.','아래 도크에서 스테이크·파스타·샐러드를 주문하세요.'], points:['👨‍🍳 오픈 키친 · 셰프 상주','🕯️ 테이블 5개 — 촛불 · 와인잔','🍷 와인 선반 · 바 카운터']},
  '12': {lines:['퍼팅 그린과 홀컵 깃발, 골프백·클럽, 신발 월, 러닝머신 2대가 있어요.'], points:['⛳ 퍼팅 그린 & 홀컵 깃발','🏌️ 골프백 · 골프채 거치대','👟 신발 월 28켤레','🏃 러닝머신 2대 · 🏋️ 덤벨 랙','🧾 프로숍 카운터 · 점원 상주']},
  '13': {lines:['사방이 통유리로 둘러싸인 서울 야경 전망대. 망원경 4대와 유리 난간이 있어요.','아래 도크에서 야경 감상(무료)으로 기력을 회복하세요.'], points:['🌃 270° 통유리 서울 야경','🔭 망원경 4대','🪟 유리 난간 · 카페 테이블 4개','✨ 별이 반짝이는 천장']}
};
function openLook(fk){
  const fl = D.floors[fk]; if(!fl) return;
  const info = LOOK_INFO[fk] || {lines:[fl.desc], points:[]};
  G.lookFloor = fk;
  let h = '<div class="look-hero"><div class="lh-nm">' + fl.label + ' ' + fl.name + '</div><div class="lh-sub">' + info.lines.join('<br>') + '</div></div>';
  h += '<div class="sec-title">👀 이 층에서 볼 수 있는 것</div><div class="look-list">';
  for(const p of info.points) h += '<div class="look-item"><span>' + p + '</span></div>';
  h += '</div>';
  const items = D.outfits.filter(o=>o.floor===fk).concat(fk === '1' ? [] : []);
  if(items.length){
    const eff = effectiveOutfit();
    h += '<div class="sec-title">🛍 이 층 컬렉션 · 탭하면 무료로 입어보기</div><div class="look-list">';
    for(const it of items){
      const fitting = !!(G.tryon && G.tryon.items && G.tryon.items[it.cat] && G.tryon.items[it.cat].id === it.id);
      const using = eff[it.cat].id === it.id && !fitting, owned = G.owned.includes(it.id);
      h += '<button class="look-item" data-act="tryon" data-id="' + it.id + '" style="text-align:left;cursor:pointer"><span class="sw" style="background:' + it.color + '"></span><span class="li-nm">' + it.name + '<div class="li-sub">' + it.desc + '</div></span><span class="li-pr">' + (using ? '착용 중' : fitting ? '피팅 중' : owned ? '보유' : U.won(it.price)) + '</span></button>';
    }
    h += '</div>';
  }
  const dk = D.docks[fl.kind];
  if(!items.length && dk && dk.length){
    h += '<div class="sec-title">🛍 이 층 매장에서 살 수 있는 것</div><div class="look-list">';
    for(const it of dk) h += '<div class="look-item"><span class="li-nm">' + it.ic + ' ' + it.name + '<div class="li-sub">' + it.fx + '</div></span><span class="li-pr">' + (it.price === 0 ? '무료' : U.won(it.price)) + '</span></div>';
    h += '</div>';
  }
  h += '<div class="note">🪞 매장 안 전신 거울 스팟에서 거울 보기로 내 얼굴·옷을 확인할 수 있어요.</div>';
  openSheet('👀 ' + fl.label + ' ' + fl.name + ' 살펴보기', h, 'look');
}
function openTryOn(floor){
  const fl = D.floors[floor]; if(!fl) return;
  const items = D.outfits.filter(o=>o.floor===floor);
  G.tryonFloor = floor;
  let h = '<div class="look-hero"><div class="lh-nm">👕 ' + fl.label + ' ' + fl.name + ' — 입어보기</div><div class="lh-sub">먼저 무료로 입어 보고, 마음에 들면 구매하세요! 피팅 중에는 잔액이 차감되지 않고 소유 목록에도 들어가지 않아요. 거울 스팟에서 확인해 보세요.</div></div>';
  // 👤 캐릭터 성별 1탭 전환 (입어보기 시트 상단)
  h += '<div class="set-row gender-top"><span class="sr-tx"><b>👤 캐릭터 성별</b><i>입어보는 내 캐릭터 · 남/여 즉시 전환</i></span>'
    + '<button class="btn sm ' + (G.gender === 'male' ? 'gold' : 'ghost') + ' set-toggle" data-gender="male">👨 남자</button>'
    + '<button class="btn sm ' + (G.gender === 'female' ? 'gold' : 'ghost') + ' set-toggle" data-gender="female">👩 여자</button></div>';
  const eff = effectiveOutfit();
  for(const it of items){
    const fitting = !!(G.tryon && G.tryon.items && G.tryon.items[it.cat] && G.tryon.items[it.cat].id === it.id);
    const using = eff[it.cat].id === it.id && !fitting, owned = G.owned.includes(it.id);
    const lbl = it.cat === 'jacket' ? '자켓' : (it.cat === 'pants' ? '팬츠' : '헬멧');
    h += '<button class="order-row' + (using ? ' using' : fitting ? ' fitting' : '') + '" data-act="tryon" data-id="' + it.id + '"><span class="ic-big"><span style="width:22px;height:22px;border-radius:7px;background:' + it.color + ';display:block;border:2px solid rgba(255,255,255,.4);box-shadow:0 2px 8px rgba(0,0,0,.4)"></span></span><span class="ib"><span class="nm">' + it.name + '</span><span class="sub">' + lbl + ' · ' + it.desc + (owned ? ' · 보유' : '') + '</span></span><span class="pr">' + (using ? '착용 중' : fitting ? '피팅 중' : owned ? '무료 입기' : U.won(it.price)) + '</span></button>';
  }
  // ✨ 인형뽑기 코스메틱 (얼굴·스킨 꾸미기)
  const cosOwned = D.cosmetics.filter(c=>G.cosmetics.includes(c.id));
  h += '<div class="sec-title">✨ 내 코스메틱 · 얼굴 꾸미기</div>';
  if(!cosOwned.length){
    h += '<div class="look-item"><span>아직 보유한 코스메틱이 없어요. <b>8F 오락실 인형뽑기</b>에서 캐릭터 얼굴·스킨을 뽑아 보세요! 🧸</span></div>';
  } else {
    for(const c of cosOwned){
      const on = G.cosmetic === c.id;
      h += '<button class="order-row cos-row' + (on ? ' using' : '') + '" data-act="cosmetic" data-id="' + c.id + '"><span class="ic-big">' + c.icon + '</span><span class="ib"><span class="nm">' + c.name + '</span><span class="sub">' + c.desc + '</span></span><span class="pr">' + (on ? '착용 중' : '착용하기') + '</span></button>';
    }
  }
  h += '<div class="note">💡 <b>먼저 무료로 입어 보고, 마음에 들면 구매하세요!</b> 옷을 탭하면 잔액 차감 없이 3D 캐릭터·거울에 바로 반영돼요. 화면 위 <b>[💳 구매하기]</b>로 구매하거나 <b>[↩ 원래 옷으로]</b>로 돌아갈 수 있어요.<br>현금: <b>' + U.won(G.cash) + '</b> · 구매한 옷은 ' + fl.label + '에서 언제든 다시 입을 수 있어요.</div>';
  openSheet('👕 입어보기 · ' + fl.label + ' ' + fl.name, h, 'tryon');
}
/* GPS 미니맵 목적지 선택 시트 — 서울 10구역(명동·성수·홍대/연남·강남/역삼 + 종로·을지로·여의도·이태원·신림·잠실) 핫플 40곳 + 길 안내 / 바로(빠른 이동) */
function openNavSheet(){
  if(!G.started || G.fading) return;
  SR.Audio.sfx('tap');
  const DL = D.delivery;
  const px = G.mode === 'drive' ? G.pos.x : (G.mode === 'foot' ? G.char.x : (G.lastPortal ? G.lastPortal.x : 0));
  const pz = G.mode === 'drive' ? G.pos.z : (G.mode === 'foot' ? G.char.z : (G.lastPortal ? G.lastPortal.z : 0));
  const curZone = D.zoneAt(px, pz);
  let h = '<div class="look-hero"><div class="lh-nm">🧭 서울 10구역 · GPS 목적지</div><div class="lh-sub">'
    + (G.mode === 'interior' ? '건물 밖으로 나가면 길 안내가 시작돼요.' : '📍 <b>안내</b>는 3D 바닥 네비+미니맵 경로, <b>바로</b>는 그 구역으로 즉시 빠른 이동!')
    + (G.delivery ? '<br>🚚 배달 중엔 픽업/배달지 안내가 우선!' : '') + '</div></div>';
  const rowHtml = (id, icon, name, sub, color, canQuick)=>{
    const p = NAV_PLACE[id]; if(!p) return '';
    const dd = Math.round(U.dist(px, pz, p.x, p.z));
    const on = G.navTarget === id;
    return '<div class="order-row nav-row' + (on ? ' on' : '') + '" style="cursor:default">'
      + '<span class="ic-big">' + icon + '</span>'
      + '<span class="ib"><span class="nm">' + name + (on ? ' <small style="color:var(--gold)">안내 중</small>' : '') + '</span>'
      + '<span class="sub">' + sub + ' · ' + dd + 'm</span></span>'
      + '<button class="btn ' + (on ? 'gold' : 'cyan') + ' sm" data-setnav="' + id + '">' + (on ? '해제' : '📍 안내') + '</button>'
      + (canQuick ? '<button class="btn ghost sm" data-quicknav="' + id + '">바로</button>' : '')
      + '</div>';
  };
  for(const z of D.zones){
    // 이 구역 요약: 장거리 콜 최대 예상 수익 (v22 — 최대 배달 거리 DL.longMax 200m 상한 · v21 — 구역 단가 payMul 반영)
    let maxEst = 0, cnt = 0;
    for(const hh of D.hotspots){
      if(hh.zone !== z.id) continue; cnt++;
      for(const dr of D.drops){
        if(dr.zone === z.id) continue;
        const dd = U.dist(hh.pickup.x, hh.pickup.z, dr.x, dr.z);
        if(dd >= 82 && dd <= DL.longMax && dd > maxEst) maxEst = dd;
      }
    }
    h += '<div class="nav-zone-head" style="--zc:' + z.color + '"><span class="nz-ico">' + z.icon + '</span><span class="nz-tx"><b>' + z.name + '</b><i>' + z.tagline + '</i></span>'
      + (z.id === curZone ? '<span class="nz-here">현재 구역</span>' : '')
      + (cnt && maxEst ? '<span class="nz-pay">장거리 콜 ~' + U.won(callPayBreakdown(maxEst, false, false, z.id).subtotal) + '</span>' : '') + '</div>';
    if(z.id === 'myeongdong'){
      for(const id of ['dept','showroom','restaurant','realty']) h += rowHtml(id, NAV_PLACE[id].icon, NAV_PLACE[id].name, '입장 · ' + z.name, z.color, true);
      h += rowHtml('tree', '🎄', '크리스마스 트리 광장', z.name, z.color, false);
    }
    for(const hh of D.hotspots){
      if(hh.zone !== z.id) continue;
      // 이 매장에서 가장 먼 다른 구역 배달지 거리 → 장거리 콜 예상액 (v22 — longMax 200m 이내 · 82m 이상)
      let far = 0, farDrop = null;
      for(const dr of D.drops){ if(dr.zone === z.id) continue; const dd = U.dist(hh.pickup.x, hh.pickup.z, dr.x, dr.z); if(dd >= 82 && dd <= DL.longMax && dd > far){ far = dd; farDrop = dr; } }
      const est = farDrop ? callPayBreakdown(far, false, false, hh.zone).subtotal : 0;
      h += rowHtml(hh.id, hh.icon, hh.name, '픽업 매장' + (est ? ' · 장거리 ~' + U.won(est) : ''), hh.color, true);
    }
  }
  h += '<div class="note">📍 미니맵의 🏬 백화점 · 🏠 집 · 🍜 식당 · 🎄 트리와 구역별 대표 핫플을 탭하면 목적지를 고를 수 있어요. 길 안내 중이라도 배달을 수락하면 픽업/배달지가 우선돼요. 멀리 다른 구역으로 가는 <b>장거리 콜</b>은 ₩4만~₩10만대 수익!</div>';
  openSheet('🧭 GPS 목적지 · 서울 10구역', h, 'nav');
}
function openOrderSheet(tableIdx){
  if(G.dining) return;
  let h = '<div class="look-hero"><div class="lh-nm">🪑 테이블 ' + (tableIdx + 1) + '번 · 주문하기</div><div class="lh-sub">주문하면 자리에 앉아 종업원이 음식을 가져다드려요! (선불)</div></div>';
  for(const it of D.restaurant.menu){
    h += '<button class="order-row' + (G.cash < it.price ? ' poor' : '') + '" data-order="' + it.id + '" data-table="' + tableIdx + '"><span class="ic-big">' + it.ic + '</span><span class="ib"><span class="nm">' + it.name + '</span><span class="sub">' + it.fx + ' · 포만감 버프 3분</span></span><span class="pr">' + U.won(it.price) + '</span></button>';
  }
  h += '<div class="note">💡 현금 <b>' + U.won(G.cash) + '</b> · 식사 후 <b>포만감 버프</b>로 3분간 기력 소모가 줄어요. 냄비에서 갓 나온 김이 모락모락~</div>';
  openSheet('🍜 주문하기 · 명동칼국수', h, 'order');
  G.orderTable = tableIdx;
}

/* ============ 시트: 부동산 · 내 집 (v18 내 집 마련 계단) ============ */
/* ---- v18 내 집 마련 계단 · 순자산 마일스톤 헬퍼 ---- */
function loanRateNow(){
  let add = 0;
  try { if(typeof newsFx === 'function') add = (newsFx().loanRateAdd || 0); } catch(e){}
  return mortgageApr() + add;                // 🏠 v29 — 신용 연동 700↑ 3.9% / 500~699 4.2% / 500↓ 5.2% + 금리 속보(rate_hike)
}
/* ---- 🏠 v30 주택 시세 변동 · 시세 차익 · 양도소득세 1단계 ----
   "집값은 고정이 아니다 — 30게임일마다 오르내리고, 팔 때 차익과 양도세가 생긴다"
   index 초기 1.00 · 범위 0.75~1.65 · 매 30일 delta −4%~+6% (+ 금리 속보 편향) · sr3d.homeMarket v1
   매도 정산 = 현재 시세 − 중개수수료 2% − 양도세(1세대 1주택 180일↑ 비과세 / 그 외 차익 22%) − 주담대 잔액. */
function homeMarketDefaults(){
  const day = (typeof G.day === 'number' && isFinite(G.day)) ? G.day : 0;
  return {v:1, nextCycleDay: day + D.homeMarket.cycleDays, indices:{}, lastDelta:{}};
}
function homeMarketEligible(){ return D.homes.filter(hm => hm.stages && hm.stages.own).map(hm => hm.id); }
function homeMarketIndex(id){                       // 시세 지수 (0.75 ~ 1.65 · 기본 1.00)
  const H = D.homeMarket, HM = G.homeMarket;
  const v = HM && HM.indices ? Number(HM.indices[id]) : NaN;
  if(!isFinite(v) || v <= 0) return H.startIndex;
  return clamp(v, H.minIndex, H.maxIndex);
}
function homeMarketValue(id){                      // 현재 시세 = round100(매매가 × index)
  const hm = D.homes.find(x => x.id === id), st = hm && hm.stages && hm.stages.own;
  if(!st) return 0;
  return r100(st.price * homeMarketIndex(id));
}
function homeBoughtPrice(id){                      // 취득가 (구세이브 → stages.own.price 안전 마이그레이션)
  const rec = G.housing && G.housing[id];
  if(rec && rec.stage === 'own' && typeof rec.boughtPrice === 'number' && isFinite(rec.boughtPrice) && rec.boughtPrice > 0) return Math.round(rec.boughtPrice);
  const hm = D.homes.find(x => x.id === id), st = hm && hm.stages && hm.stages.own;
  return st ? st.price : 0;
}
function homeMarketDelta(id){ const HM = G.homeMarket; const v = HM && HM.lastDelta ? Number(HM.lastDelta[id]) : NaN; return isFinite(v) ? v : 0; }
function homeMarketBias(){                         // 금리 속보 연동: 인상(rate_hike) → 하방 · 동결·호황 → 상방
  const H = D.homeMarket; let bias = 0;
  let add = 0; try { add = (newsFx().loanRateAdd || 0); } catch(e){}
  if(add > 0) bias += H.hikeBias;
  else {
    const act = (G.market && G.market.active) || [];
    if(act.some(a => a.id === 'rate_hold')) bias += H.goodBias;
    if(act.some(a => a.id === 'tourist' || a.id === 'seongsu_popup')) bias += H.goodBias / 2;
  }
  return bias;
}
function homeMarketTick(newDay, opts){             // 30게임일마다 시세 갱신 (멱등: nextCycleDay 기준 · 하루 정산에서 1회)
  if(!G.homeMarket) G.homeMarket = homeMarketDefaults();
  const H = D.homeMarket, HM = G.homeMarket;
  if(newDay == null) newDay = G.day;
  if(!(newDay >= HM.nextCycleDay)) return false;
  let cycles = 0;
  while(newDay >= HM.nextCycleDay && cycles < 24){
    const bias = homeMarketBias();
    const lo = H.minDelta + Math.min(0, bias), hi = H.maxDelta + Math.max(0, bias);
    for(const id of homeMarketEligible()){
      let d = clamp(U.rand(H.minDelta, H.maxDelta) + bias, lo, hi);
      d = Math.round(d * 10000) / 10000;
      const prev = homeMarketIndex(id);
      HM.indices[id] = clamp(Math.round(prev * (1 + d) * 10000) / 10000, H.minIndex, H.maxIndex);
      HM.lastDelta[id] = d;
    }
    HM.nextCycleDay += H.cycleDays; cycles++;
  }
  if(HM.nextCycleDay <= newDay) HM.nextCycleDay = newDay + H.cycleDays;
  saveProfile();
  if(G.started && !(opts && opts.silent)){
    const parts = [];
    for(const id of homeMarketEligible()){
      const rec = G.housing && G.housing[id];
      if(!rec || rec.stage !== 'own') continue;
      const hm = D.homes.find(x => x.id === id), d = homeMarketDelta(id);
      parts.push((hm ? hm.name : id) + ' ' + (d > 0 ? '+' : d < 0 ? '−' : '') + Math.abs(d * 100).toFixed(1) + '% ' + (d > 0 ? '▲' : d < 0 ? '▼' : '·'));
    }
    if(parts.length) toast('🏠 주택 시세 갱신 · <b>' + parts.join(' · ') + '</b><br><small>' + H.cycleDays + '일마다 시세 등락 · 현재 시세가 순자산에 반영돼요</small>', 'gold', 3800);
  }
  return true;
}
function homeSaleQuote(homeId){                    // 매도 정산 견적 — 시세 − 중개수수료 2% − 양도세(1세대 1주택 180일↑ 비과세 · 그 외 차익 22%) − 주담대 잔액
  const rec = G.housing && G.housing[homeId], hm = D.homes.find(x => x.id === homeId);
  if(!rec || rec.stage !== 'own' || !hm || !hm.stages || !hm.stages.own) return null;
  const H = D.homeMarket;
  const value = homeMarketValue(homeId), bought = homeBoughtPrice(homeId), gain = value - bought;
  const holdDays = Math.max(0, Math.round(G.day - (Number.isFinite(Number(rec.sinceDay)) ? Number(rec.sinceDay) : G.day)));
  const ownCount = Object.keys(G.housing || {}).filter(id => G.housing[id] && G.housing[id].stage === 'own').length;
  const exempt = ownCount <= 1 && holdDays >= H.exemptHoldDays;   // 1세대 1주택 + 보유 180게임일 이상 → 비과세
  const fee = r100(value * D.housing2.sellFee);
  const tax = (exempt || gain <= 0) ? 0 : r100(gain * H.capitalTaxRate);   // 손실 매도 → 양도세 0
  const loanRem = Math.round((rec.loan && rec.loan.p) || 0);
  const net = value - fee - tax - loanRem;
  const reason = exempt ? 'exempt' : (gain <= 0 ? 'loss' : (ownCount > 1 ? 'multi' : 'short'));
  return {id:homeId, value:value, bought:bought, gain:gain, gainPct: bought > 0 ? gain / bought * 100 : 0,
    holdDays:holdDays, ownCount:ownCount, exempt:exempt, reason:reason, fee:fee, tax:tax, loanRem:loanRem, net:net,
    exemptLeft: Math.max(0, H.exemptHoldDays - holdDays)};
}
function homeStageCost(homeId, stage){
  const hm = D.homes.find(x => x.id === homeId), st = hm && hm.stages && hm.stages[stage];
  if(!st) return null;
  if(stage === 'monthly') return {stage:stage, due: st.deposit, deposit: st.deposit, loan: 0, tax: 0, rent: st.rent, mgmt: st.mgmt};
  if(stage === 'jeonse')  return {stage:stage, due: st.deposit, deposit: st.deposit, loan: 0, tax: 0, rent: 0, mgmt: st.mgmt};
  const price = homeMarketValue(homeId);            // 🏠 v30 — 매수는 고정 매매가가 아니라 현재 시세로
  const loan = Math.floor(price * D.housing2.ltv);
  const tax = r100(price * D.housing2.acqTax);
  return {stage:stage, due: price - loan + tax, deposit: 0, loan: loan, tax: tax, rent: 0, mgmt: st.mgmt, price: price};
}
function syncHomes(){ G.homes = Object.keys(G.housing || {}); }
function housingRefundAmount(homeId){             // 해지/매도 시 돌려받는 금액 (보증금 또는 매도 정산액)
  const rec = G.housing && G.housing[homeId]; if(!rec) return 0;
  const hm = D.homes.find(x => x.id === homeId);
  if(rec.stage === 'own' && hm && hm.stages && hm.stages.own){
    const q = homeSaleQuote(homeId);
    return q ? Math.max(0, q.net) : 0;
  }
  if(rec.stage === 'jeonse'){
    const ex = jeonseExitSplit(homeId); const imm = ex ? ex.immediate : (rec.deposit || 0);   // 🛡️ v34 역전세 + 보증보험 미가입 → 즉시 70%만 (30%는 반환 대기)
    return Math.max(0, imm - jeonseLoanPayoffPreview(homeId, imm));   // 🏦 v35 전세자금대출 선순위 상환 후 실제 현금 입금액
  }
  return rec.deposit || 0;
}
function housingRefund(homeId, silent){          // 계약 해지/매도 — 보증금 환급 · 자가 매도(시세 − 중개수수료 2% − 양도세 − 주담대 잔액)
  JR_REFUND_LAST = null;   // ⏳ v71 마지막 즉시 반환 자동 상환 내역 초기화
  const rec = G.housing[homeId]; if(!rec) return 0;
  const hm = D.homes.find(x => x.id === homeId);
  let back = 0, quote = null, short = 0, exSplit = null, jlRepay = null;
  if(rec.stage === 'own' && hm && hm.stages && hm.stages.own){
    quote = homeSaleQuote(homeId); if(!quote) return 0;
    if(quote.net < 0){                            // 역마진(정산액 < 0) — 현금 부족 시 매도 차단 · 충분 시 부족분 차감 완납
      short = -quote.net;
      if(G.cash < short){
        if(!silent){
          toast('⚠️ 매도 불가 · 역마진 ' + U.won(short) + ' 부족<br><small>시세 ' + U.won(quote.value) + ' − 중개수수료 2% ' + U.won(quote.fee) + ' − 양도세 ' + U.won(quote.tax) + ' − 주담대 ' + U.won(quote.loanRem) + ' = ' + wonS(quote.net) + ' · 보유 현금 ' + U.won(G.cash) + '</small>', 'warn', 4000);
          SR.Audio.sfx('err');
        }
        return 0;
      }
      G.cash -= short; back = 0;
    } else back = quote.net;
  } else if(rec.stage === 'jeonse'){
    exSplit = jeonseExitSplit(homeId);            // 🛡️ v34 전세 퇴거 정산 — 비역전세·보증보험 유효 100% 즉시 / 역전세+미가입 70% 즉시 + 30% 반환 대기
    back = exSplit ? exSplit.immediate : (rec.deposit || 0);
  } else back = rec.deposit || 0;
  if(rec.stage === 'jeonse'){                     // 🏦 v35 전세자금대출 선순위 자동 상환 — 반환 보증금(즉시 반환액)에서 잔액 먼저 상환 → 남은 차액만 현금 입금
    jlRepay = jeonseLoanRepayAtExit(homeId, back, G._jrSrc || 'exit');
    back = jlRepay.cashBack;
  }
  if(quote && quote.tax > 0 && G.ledger && G.ledger.today) G.ledger.today.capTax = Math.round((G.ledger.today.capTax || 0) + quote.tax);   // 🏠 v30 양도세 → 오늘 가계부 영수증
  delete G.housing[homeId];
  G.cash += back;
  if(G.refundArm === homeId) G.refundArm = null;
  if(G.homeId === homeId){ G.homeId = Object.keys(G.housing)[0] || null; }
  syncHomes();
  if(exSplit && exSplit.pending > 0){             // 🛡️ v34 30% 미수 → pendingDeposit 이관 · pendingReturnDay = day + 30 · 🧠 멘탈 −10 (연체이자 없음)
    const JGx = jeonseGuardOf();
    JGx.pendingDeposit = Math.round((JGx.pendingDeposit || 0) + exSplit.pending);
    let dpen = null; try { dpen = moveChecklistPenaltyApply('exit'); } catch(e){}   // 📋 v45 대항력 미확보(D+7 경과·미완료) → 반환 대기 +15일 · 🧠 멘탈 −5 (계약당 1회)
    JGx.pendingReturnDay = G.day + D.jeonseGuard.pendingDays + (dpen ? dpen.extraDays : 0);
    const Lx = lifeOf(); Lx.mental = clamp(Lx.mental - D.jeonseGuard.pendingMentalPenalty - (dpen ? dpen.mental : 0), 0, 100);
  }
  try { jeonseGuardOnHousingChange(homeId, null); } catch(e){}      // 🛡️ v33 전세 계약 해지/매도 → 전세 보증 상태 동기화 (v34 반환 대기 보증금은 유지)
  try { moveChecklistOnHousingGone(homeId); } catch(e){}             // 📋 v45 집 계약 종료 → 입주 체크리스트 비활성(기록 누적은 유지)
  saveProfile(); updateHUD();
  if(!silent){
    if(quote){
      const gTxt = quote.gain > 0 ? ' · 차익 +' + U.won(quote.gain) : quote.gain < 0 ? ' · 손실 −' + U.won(-quote.gain) : ' · 차익 0';
      const taxTxt = quote.exempt ? '🏠 1세대 1주택 비과세 (보유 ' + quote.holdDays + '일)' : (quote.tax > 0 ? (quote.reason === 'multi' ? '다주택 과세 · ' : quote.reason === 'short' ? '보유 ' + quote.holdDays + '일(<' + D.homeMarket.exemptHoldDays + ') · ' : '') + '양도세 22% ' + U.won(quote.tax) : '손실 매도 · 양도세 0');
      if(short > 0) toast('🏠 매도 완료 · <b>' + hm.name + '</b> · 역마진 ' + U.won(short) + ' 현금 차감 완납<br><small>시세 ' + U.won(quote.value) + gTxt + ' · ' + taxTxt + ' · 중개수수료 2% ' + U.won(quote.fee) + ' · 주담대 상환 ' + U.won(quote.loanRem) + '</small>', 'warn', 4400);
      else toast('🏠 매도 완료 · <b>' + hm.name + '</b> · 정산 ' + U.won(back) + '<br><small>시세 ' + U.won(quote.value) + gTxt + ' · ' + taxTxt + ' · 중개수수료 2% ' + U.won(quote.fee) + (quote.loanRem > 0 ? ' · 주담대 상환 ' + U.won(quote.loanRem) : '') + '</small>', 'gold', 4400);
    } else if(exSplit){
      const P = D.jeonseGuard;
      const jlTxt = ((jlRepay && jlRepay.repaid > 0) ? ' · 🏦 전세자금대출 선순위 상환 ' + U.won(jlRepay.repaid) + (jlRepay.residualDebt > 0 ? ' · 🆘 잔여 원금 ' + U.won(jlRepay.residualDebt) + ' → 구상권 분할 상환' : (jlRepay.left > 0 ? ' · 남은 대출 ' + U.won(jlRepay.left) : ' 완납')) : '') + jrRefundTxt(jlRepay);   // ⏳ v71 즉시 반환 잉여 → 기존 구상권 자동 상환 기록
      if(exSplit.pending > 0){                     // 역전세 + 보증보험 미가입 → 70% 즉시 / 30% 반환 대기 + 🧠 멘탈 −10
        const JGp = jeonseGuardOf();
        toast('⚠️ <b>역전세 전세 퇴거</b> · ' + hm.name + ' · 보증금 70% 즉시 반환 ' + U.won(exSplit.immediate) + ' + 30% ' + U.won(exSplit.pending) + ' 지연<br><small>현재 시세 ' + U.won(exSplit.market) + ' × ' + Math.round(P.riskFactor * 100) + '% = ' + U.won(exSplit.safeLine) + ' &lt; 보증금 ' + U.won(exSplit.deposit) + ' · 보증보험 미가입 · ⏳ 반환 대기 보증금 Day ' + JGp.pendingReturnDay + ' 자동 회수(이자 없음) · 🧠 멘탈 −' + P.pendingMentalPenalty + jlTxt + '</small>', 'warn', 5000);
      } else if(exSplit.risk && exSplit.covered){
        toast('🛡️ <b>전세보증보험 보전 · 전세 퇴거 완료</b> · ' + hm.name + ' · 보증금 100% 즉시 반환 ' + U.won(exSplit.deposit) + '<br><small>역전세 위험(현재 시세 ' + U.won(exSplit.market) + ' × ' + Math.round(P.riskFactor * 100) + '% = ' + U.won(exSplit.safeLine) + ' &lt; 보증금)이지만 보증보험 가입으로 100% 보전' + jlTxt + '</small>', 'gold', 4600);
      } else {
        toast('🏠 <b>전세 퇴거 완료</b> · ' + hm.name + ' · 보증금 100% 즉시 반환 ' + U.won(exSplit.deposit) + '<br><small>✅ 비역전세 — 정상 반환 (현재 시세 ' + U.won(exSplit.market) + ' × ' + Math.round(P.riskFactor * 100) + '% = ' + U.won(exSplit.safeLine) + ' ≥ 보증금)' + jlTxt + '</small>', 'gold', 4000);
      }
    } else toast('🏠 계약 정리 · <b>' + hm.name + '</b> · 환급 ' + U.won(back), 'gold', 2600);
    SR.Audio.sfx('cash'); haptic(20);
    try { checkMilestones(); } catch(e){}
  }
  return back;
}
function housingMoveIn(homeId, stage, opt){      // opt.cash=true → 자가 전액 현금 · opt.months → 주담대 상환 기간(120/240/360)
  const hm = D.homes.find(x => x.id === homeId); const cost = homeStageCost(homeId, stage);
  if(!hm || !cost) return false;
  const prev = G.housing[homeId] || null;
  const toOwnQ = (prev && prev.stage === 'jeonse' && stage === 'own') ? jeonseLoanToOwnQuote(homeId) : null;   // 🏦 v37 잔여 전세자금대출 → 같은 집 매수 전환 견적(환급 → 선순위 상환 → 자기자본)
  let loan = cost.loan, due = cost.due;
  if(stage === 'own' && opt && opt.cash){ loan = 0; due = cost.price + cost.tax; }
  const backPool = prev ? housingRefundAmount(homeId) : 0;   // 같은 집 갈아타기 → 이전 계약 환급분을 보탠다
  const back = Math.max(0, backPool - (prev ? jeonseRecoveryRefundPreview(backPool, jeonseRecoveryRefundKey(G._jrSrc || 'exit', homeId)) : 0));   // ⏳ v71 즉시 반환 잉여 자동 상환 미리보기 반영(현금 부족으로 음수 현금 방지)
  const bq = prev ? null : jeonseMoveBrokerQuote(stage, cost.deposit);   // 🏠 v40 이사 후 첫 전월세 계약 중개보수(1회 · 보증금 0.4%/0.3% · 100원 반올림)
  const brokerFee = (bq && bq.fee > 0) ? bq.fee : 0;
  if(G.cash + back < due + brokerFee){ toast('💸 현금이 부족해요 · ' + U.won(due + brokerFee - G.cash - back) + ' 부족' + (brokerFee > 0 ? ' (보증금 ' + U.won(due) + ' + 🏷️ 중개보수 ' + U.won(brokerFee) + ')' : ''), 'warn', 2800); SR.Audio.sfx('err'); return false; }
  let jrfPrev = null;
  if(prev){ JR_REFUND_LAST = null; housingRefund(homeId, true); jrfPrev = JR_REFUND_LAST; }   // 이전 계약 먼저 정리 (⏳ v71 즉시 반환 자동 상환 내역 캡처)
  G.cash -= due;
  if(brokerFee > 0){                                     // 🏠 중개보수 — 새 계약 때 1회 · 이미 현금 차감 → 가계부 선불(이중 차감 0)
    G.cash -= brokerFee;
    if(G.ledger && G.ledger.today){
      const LTb = G.ledger.today;
      (LTb.moveBroker = LTb.moveBroker || []).push({homeId:homeId, name:hm.name, stage:stage, deposit:cost.deposit, rate:bq.rate, fee:brokerFee, day:G.day});
      LTb.moveCost = Math.round((LTb.moveCost || 0) + brokerFee);
    }
  }
  const rec = {stage:stage, deposit: cost.deposit, loan:{p:loan, rate:D.housing2.loanRate}, tax: cost.tax, sinceDay: G.day};
  if(stage === 'own') rec.boughtPrice = cost.price;      // 🏠 v30 취득가 = 매수 시점 현재 시세 (평가손익 0에서 출발)
  let mq = null;
  if(stage === 'own' && loan > 0){                       // 🏠 v29 주택담보대출 — 30일 주기 원리금 균등 상환
    const months = (opt && D.mortgage.monthOptions.indexOf(Number(opt.months)) >= 0) ? Number(opt.months) : mortgageTerm();
    const apr = loanRateNow(), sch = mortgageSchedule(loan, apr, months);
    rec.mortgage = {active:true, principal:loan, monthly:sch.monthly, apr:apr, monthsTotal:months, monthsLeft:months,
      nextPayDay:G.day + D.mortgage.cycleDays, missCount:0, totalPaid:0};
    mq = {apr:apr, months:months, sch:sch};
  }
  G.housing[homeId] = rec;
  G.homeId = homeId; syncHomes();
  try { jeonseGuardOnHousingChange(homeId, stage); } catch(e){}    // 🛡️ v33 전세 신규 계약 → 갱신일 day+730 · 보험 초기화
  try { moveChecklistStart(homeId, stage); } catch(e){}            // 📋 v45 전세·월세 신규 입주 → 입주 체크리스트 4항목 활성화 (D+7 마감)
  if(toOwnQ){                                           // 🏦 v37 전세 → 자가 매수 전환 — 가계부 기록 + 전환 횟수
    if(G.jeonseLoan) G.jeonseLoan.toOwnCount = Math.floor(G.jeonseLoan.toOwnCount || 0) + 1;
    if(G.ledger && G.ledger.today){
      const LT = G.ledger.today;
      (LT.jlToOwn = LT.jlToOwn || []).push({homeId:homeId, name:toOwnQ.name, deposit:toOwnQ.deposit, immediate:toOwnQ.immediate, pending:toOwnQ.pending,
        repaid:toOwnQ.repaid, equity:toOwnQ.equity, loanLeft:toOwnQ.loanLeft, price:cost.price, mortgage:loan, tax:cost.tax, due:due,
        jrRepaid:(jrfPrev ? jrfPrev.jrRepaid : 0), jrCleared:!!(jrfPrev && jrfPrev.jrCleared), jrCredit:(jrfPrev ? jrfPrev.jrCredit : 0), jrLeft:(jrfPrev ? jrfPrev.jrLeft : (toOwnQ ? toOwnQ.jrRepayPreview : 0)),
        monthly:(mq ? mq.sch.monthly : 0), months:(mq ? mq.months : 0), apr:(mq ? mq.apr : 0), cashAfter:Math.round(G.cash), day:G.day});
    }
  }
  saveProfile(); updateHUD();
  SR.Audio.sfx('cash'); SR.Audio.sfx('buy'); haptic(25);
  const nm = {monthly:'월세', jeonse:'전세', own:'자가'}[stage];
  if(toOwnQ){
    toast('🏠 <b>' + hm.name + '</b> 전세 → 자가 매수 전환 완료!<br><small>보증금 ' + U.won(toOwnQ.deposit) + (toOwnQ.pending > 0 ? ' 중 ⏳ ' + U.won(toOwnQ.pending) + ' 반환 대기 · 즉시 ' + U.won(toOwnQ.immediate) : ' 환급') + ' → 🏦 전세자금대출 선순위 상환 ' + U.won(toOwnQ.repaid) + (toOwnQ.loanLeft > 0 ? ' (남은 대출 ' + U.won(toOwnQ.loanLeft) + ')' : (toOwnQ.repaid > 0 ? ' 완납' : '')) + jrRefundTxt(jrfPrev) + ' → 자기자본 ' + U.won(toOwnQ.equity) + ' 보탬 · 매매가 ' + U.won(cost.price) + ' − 주담대 60% ' + U.won(loan) + ' + 취득세 ' + U.won(cost.tax) + ' = 필요 자기자본 ' + U.won(due) + ' · 잔여 현금 ' + U.won(G.cash) + (mq ? ' · 월 원리금 ' + U.won(mq.sch.monthly) + ' × ' + mq.months + '회 (연 ' + (mq.apr * 100).toFixed(1) + '%)' : '') + '</small>', 'gold', 5600);
  } else {
    toast('🏠 <b>' + hm.name + '</b> ' + nm + ' 계약 완료!' + (brokerFee > 0 ? ' <small>🏷️ 중개보수 ' + U.won(brokerFee) + ' (' + (bq.rate * 100).toFixed(1) + '% · 이사 후 첫 계약)</small>' : '') + (mq ? ' <small>대출 ' + U.won(loan) + ' · 월 원리금 ' + U.won(mq.sch.monthly) + ' × ' + mq.months + '회 · 연 ' + (mq.apr * 100).toFixed(1) + '% · 첫 납입일 Day ' + rec.mortgage.nextPayDay + '</small>' : '') + (jrfPrev && jrfPrev.jrRepaid > 0 ? ' <small>' + jrRefundTxt(jrfPrev) + '</small>' : ''), 'gold', 3800);
  }
  setTimeout(() => { try { checkMilestones(); } catch(e){} }, 60);
  refreshHousingSheet();
  refreshSavingsSheet();   // 🏦 v37 예적금 탭 🏦 전세자금대출 카드도 즉시 갱신
  return true;
}
function refreshHousingSheet(){
  if(G.sheetId === 'homes') openHomes();
  else if(G.sheetId === 'myhome') openMyHome();
  else if(G.sheetId === 'inventory') openInventory();
}
function netWorthParts(){                        // 현금 + 주식 평가금 + 예적금 + 보증금 + 자가(대출 차감) − 대출 − 마이너스 통장 = 순자산
  let cash = Math.round(G.cash), stocks = 0, savings = 0, deposits = 0, homeEquity = 0, loan = 0;
  for(const d of D.stocks){ const s = G.stocks[d.id]; if(s) stocks += Math.round((s.q || 0) * s.p); }
  savings = savingsNetWorth();                   // 🏦 v23 파킹통장 잔고 + 적금 납입 원금
  for(const id in (G.housing || {})){
    const r = G.housing[id], hm = D.homes.find(x => x.id === id);
    deposits += r.deposit || 0;
    if(r.stage === 'own' && hm && hm.stages && hm.stages.own){
      homeEquity += homeMarketValue(id);          // 🏠 v30 — 고정 매매가 → 현재 시세 (index 반영)
      loan += (r.loan ? r.loan.p : 0);
    }
  }
  const overdraft = Math.round((G.credit && G.credit.overdraft) || 0);   // 💳 v24 마이너스 통장 잔액은 빚 — 순자산에서 차감
  const cardDebt = (typeof cardDebtAmt === 'function') ? cardDebtAmt() : 0;   // 💳 v25 신용카드 부채 = 일시불 + 미납 이월 + 남은 할부 원금 — 순자산에서 차감
  const autoLoan = Math.round((G.autoloan && G.autoloan.active ? (G.autoloan.remaining || 0) : 0) || 0);   // 🚗 v26 차량 할부 남은 원금 — 순자산에서 차감
  const vehicleVal = vehicleValue();             // 🚗 v27 보유 중인 bike·super·heli의 현재 중고 시세 합 — 자산으로 합산해 autoLoan과 상계
  const unpaidTax = (typeof unpaidTaxDebt === 'function') ? unpaidTaxDebt() : 0;   // 🧾 v28 미납 건강보험료 + 미납 종합소득세 — 빚으로 차감
  const pendingDeposit = Math.round((G.jeonseGuard && G.jeonseGuard.pendingDeposit) || 0);   // ⏳ 🛡️ v34 반환 대기 보증금 — 미수 채권이라 순자산에 포함
  const jeonseLoan = Math.round((G.jeonseLoan && G.jeonseLoan.principal) || 0);   // 🏦 v35 전세자금대출 잔액 — 빚으로 차감 (자가 주담대 loan과 별도)
  const jeonseUnpaid = Math.round((G.jeonseLoan && G.jeonseLoan.unpaidInterest) || 0);   // 🏦 v46 전세대출 연체 이자 미납 — 빚으로 차감(연체 상태 = unpaidInterest > 0)
  const jeonseResidual = Math.round((G.jeonseRecovery && G.jeonseRecovery.residualDebt) || 0);   // 🆘 v55 기한이익상실 대위변제/구상권 잔여 원금 — 빚으로 차감 (이관 시 jeonseLoan/jeonseUnpaid 0 → 중복 차감 0)
  return {cash:cash, stocks:stocks, savings:savings, deposits:deposits, homeEquity:homeEquity, loan:loan, jeonseLoan:jeonseLoan, jeonseUnpaid:jeonseUnpaid, jeonseResidual:jeonseResidual, overdraft:overdraft, cardDebt:cardDebt, autoLoan:autoLoan, vehicleValue:vehicleVal, unpaidTaxDebt:unpaidTax, pendingDeposit:pendingDeposit,
          total: cash + stocks + savings + deposits + homeEquity + vehicleVal + pendingDeposit - loan - jeonseLoan - jeonseUnpaid - jeonseResidual - overdraft - cardDebt - autoLoan - unpaidTax};
}
function netWorth(){ return netWorthParts().total; }
function checkMilestones(){
  if(!G.housingMeta || !G.housing) return;
  const nw = netWorth(), HM = G.housingMeta;
  if(!HM.reached) HM.reached = {};
  let changed = false;
  if(nw > (HM.peak || 0)){ HM.peak = nw; changed = true; }
  for(const m of D.housing2.milestones){
    if(!HM.reached[m.v] && nw >= m.v){
      HM.reached[m.v] = G.day;
      changed = true;
      toast('🏆 순자산 <b>' + m.name + '</b> 달성!<br><small>' + m.sub + ' · Day ' + G.day + '</small>', 'gold', 3600);
      SR.Audio.sfx('complete'); haptic(30);
    }
  }
  if(changed) saveProfile();
}
function homeMarketChgText(d){ d = Number(d) || 0; return (d > 0 ? '+' : d < 0 ? '−' : '') + Math.abs(d * 100).toFixed(1) + '% ' + (d > 0 ? '▲' : d < 0 ? '▼' : '·'); }
function homeMarketChgHtml(d){
  d = Number(d) || 0;
  return '<em class="hm-chg' + (d > 0 ? ' up' : d < 0 ? ' down' : '') + '">' + homeMarketChgText(d) + '</em>';
}
function homeTaxBadgeHtml(q){                      // 매도 예상 양도세 / 1세대 1주택 비과세 뱃지
  if(!q) return '';
  if(q.exempt) return '<span class="hm-exempt">🏠 1세대 1주택 비과세</span>';
  if(q.reason === 'loss') return '<b class="hm-tax zero">₩0</b><small>손실 매도 · 양도세 없음</small>';
  const why = q.reason === 'multi' ? '다주택' : ('보유 ' + q.holdDays + '일 · 비과세까지 D-' + q.exemptLeft);
  return '<b class="hm-tax">' + U.won(q.tax) + ' (22%)</b><small>' + why + '</small>';
}
function homeCardMarketHtml(hm){                  // 한빛부동산 · 내 집 카드 — v30 현재 시세 · 등락률 · 평가손익 · 양도세/비과세
  const q = homeSaleQuote(hm.id); if(!q) return '';
  const gainCls = q.gain > 0 ? ' up' : q.gain < 0 ? ' down' : '';
  const gainTxt = (q.gain > 0 ? '+' : q.gain < 0 ? '−' : '') + U.won(Math.abs(q.gain));
  const pctTxt = (q.gainPct > 0 ? '+' : q.gainPct < 0 ? '−' : '') + Math.abs(q.gainPct).toFixed(1) + '%';
  return '<div class="hm-box">'
    + '<div class="hm-row"><span>📈 현재 시세</span><b>' + U.won(q.value) + '</b>' + homeMarketChgHtml(homeMarketDelta(hm.id)) + '</div>'
    + '<div class="hm-row"><span>취득가 ' + U.won(q.bought) + '</span><b class="hm-gain' + gainCls + '">평가손익 ' + gainTxt + ' (' + pctTxt + ')</b></div>'
    + '<div class="hm-row"><span>매도 양도세</span>' + homeTaxBadgeHtml(q) + '</div>'
    + '</div>';
}
function homeStageRow(hm, key, label, stg){
  const cur = G.housing[hm.id] || null;
  const on = !!cur && cur.stage === key;
  const here = on && G.homeId === hm.id;
  if(!stg && on && cur.convFrom === 'jeonse' && cur.rent != null) stg = {deposit:cur.deposit, rent:cur.rent, mgmt:cur.mgmt};   // 🏦 v36 월세 단계가 없는 집의 전세→월세 전환 계약
  if(!stg) return '<div class="hs-row off"><span class="hs-k">' + label + '</span><span class="hs-s">— 이 집은 ' + (key === 'monthly' ? '월세' : key === 'jeonse' ? '전세' : '매매') + '가 없어요</span></div>';
  const c = homeStageCost(hm.id, key);
  const rate = loanRateNow();
  const daily = r100(((key === 'monthly' ? stg.rent : 0) + stg.mgmt) / 30);   // 🏠 v29 — 자가는 관리비만 일할, 주담대 원리금은 30일마다 상환
  const equity = c.due - (c.tax || 0);
  const mq = key === 'own' && c.loan > 0 ? mortgageSchedule(c.loan, rate, mortgageTerm()) : null;
  const mktD = key === 'own' ? homeMarketDelta(hm.id) : 0;
  const mktTxt = key === 'own' && mktD ? ' · 시세 ' + homeMarketChgText(mktD) : '';
  const desc = key === 'monthly' ? ('보증금 ' + U.won(stg.deposit) + ' · 월 ' + U.won(stg.rent) + ' + 관리비 ' + U.won(stg.mgmt))
             : key === 'jeonse' ? ('보증금 ' + U.won(stg.deposit) + ' · 관리비 ' + U.won(stg.mgmt) + '/월')
             : ('매매 ' + U.won(c.price) + mktTxt + ' · 대출 60% ' + U.won(c.loan) + ' · 자기자본 ' + U.won(equity) + ' + 취득세 ' + U.won(c.tax));
  const bq = on ? null : jeonseMoveBrokerQuote(key, c.deposit);          // 🏠 v40 이사 후 첫 전월세 계약 중개보수(보증금 0.4%/0.3% · 100원 반올림 · 1회 · 이미 계약 중인 집은 제외)
  const brokerFee = bq ? bq.fee : 0;
  const brokerTxt = brokerFee > 0 ? ' · 🏷️ 중개보수 ' + U.won(brokerFee) + ' (' + (bq.rate * 100).toFixed(1) + '% · 이사 후 첫 계약)' : '';
  const poor = G.cash + (cur ? housingRefundAmount(hm.id) : 0) < c.due + brokerFee;
  return '<div class="hs-row' + (on ? ' on' : '') + '"><span class="hs-k">' + label + '</span><span class="hs-s"><b>' + desc + brokerTxt + '</b>'
    + '<i>일 ' + U.won(daily) + (mq ? ' · 주담대 월 원리금 ' + U.won(mq.monthly) + ' × ' + mortgageTerm() + '회 (연 ' + (rate * 100).toFixed(1) + '% · 총 이자 ' + U.won(mq.totalInterest) + ')' : '') + '</i></span>'
    + (on ? '<span class="hs-on">' + (here ? '거주 중' : '계약 중') + '</span>'
          : '<button class="btn sm ' + (key === 'own' ? 'buy' : key === 'jeonse' ? 'cyan' : 'mint') + '" data-home-stage="' + hm.id + ':' + key + '"' + (poor ? ' disabled' : '') + '>' + (poor ? '현금 부족' : (key === 'monthly' ? '월세 입주' : key === 'jeonse' ? '전세 입주' : '매수')) + '</button>')
    + '</div>';
}
function homeCard(hm){
  const cur = G.housing[hm.id] || null;
  const here = !!cur && G.homeId === hm.id;
  const desc = hm.spec.split('·').slice(1).join('·').trim() || hm.spec;
  const badge = here ? '<span class="hbadge cur">거주 중</span>'
    : cur ? '<span class="hbadge owned">' + ({monthly:'월세', jeonse:'전세', own:'자가'}[cur.stage] || '계약') + ' 계약 중</span>'
    : '<span class="hbadge no">미계약</span>';
  const hd = cur ? housingDailyFor(hm.id) : null;
  const right = cur && hd ? '<span class="h-price-sm' + (here ? '' : ' muted') + '">일 ' + U.won(hd.daily) + '</span>' : '<span class="h-price-sm muted">입주 전</span>';
  let btns = '';
  if(cur){
    btns += '<button class="btn ' + (here ? 'gold' : 'mint') + '" data-home-enter="' + hm.id + '">🚪 내 집 들어가기</button>';
    if(!here) btns += '<button class="btn ghost" data-home-set="' + hm.id + '">🏠 거주지로 설정</button>';
    const armed = cur.stage === 'own' && G.refundArm === hm.id;
    if(cur.stage === 'own'){
      const q = homeSaleQuote(hm.id);
      if(q && q.net < 0) btns += '<button class="btn ghost refund' + (armed ? ' armed' : '') + '" data-home-refund="' + hm.id + '">' + (armed ? '⚠️ 정말 매도할까요? · 역마진 ' + U.won(-q.net) : '↩ 매도 · 역마진 ' + U.won(-q.net)) + '</button>';
      else btns += '<button class="btn ghost refund' + (armed ? ' armed' : '') + '" data-home-refund="' + hm.id + '">' + (armed ? '⚠️ 정말 매도할까요? · 정산 ' + U.won(housingRefundAmount(hm.id)) : '↩ 매도 · 환급 ' + U.won(housingRefundAmount(hm.id))) + '</button>';
    } else {
      const ex = cur.stage === 'jeonse' ? jeonseExitSplit(hm.id) : null;
      btns += '<button class="btn ghost refund' + (armed ? ' armed' : '') + '" data-home-refund="' + hm.id + '">' + (ex && ex.pending > 0 ? '↩ 해지 · 즉시 70% ' + U.won(ex.immediate) + ' (+30% ' + U.won(ex.pending) + ' 30일 후)' : '↩ 해지 · 환급 ' + U.won(housingRefundAmount(hm.id))) + '</button>';
    }
  } else {
    btns += '<button class="btn ghost" data-home-preview="' + hm.id + '">🏠 모델하우스 보기</button>';
  }
  const restChip = (hm.restBonus || 0) > 0 ? '<span class="hchip">🛏 수면 버프 +' + hm.restBonus + '초</span>' : '';
  return '<div class="home-card' + (here ? ' current' : cur ? ' owned' : '') + '">'
    + '<div class="h-top"><span class="h-ic">' + hm.ic + '</span><div style="flex:1;min-width:0">'
    + '<div class="h-nm">' + hm.name + ' ' + badge + '</div>'
    + '<div class="h-spec">' + hm.pyeong + ' · ' + desc + '</div></div>'
    + '<div class="h-price">' + right + '</div></div>'
    + '<div class="h-chips"><span class="hchip">' + hm.view + '</span><span class="hchip">🛏 ' + hm.buff + '</span>' + restChip
    + (hm.tags||[]).map(t=>'<span class="htag">#' + t + '</span>').join('') + '</div>'
    + '<div class="hs-list">' + homeStageRow(hm, 'monthly', '① 월세', hm.stages && hm.stages.monthly) + homeStageRow(hm, 'jeonse', '② 전세', hm.stages && hm.stages.jeonse) + homeStageRow(hm, 'own', '③ 자가', hm.stages && hm.stages.own) + '</div>'
    + (cur && cur.stage === 'own' ? homeCardMarketHtml(hm) : '')
    + (cur && cur.stage === 'jeonse' ? jeonseLoanInlineHtml(hm.id) : '')   // 🏦 v35 한빛부동산 전세 보유 카드 — 전세자금대출 실행/상환
    + (cur && cur.stage === 'jeonse' ? jeonseMoveInlineHtml(hm.id) : '')   // 🏠 v40 집주인 실거주 통보 · 이사 D-N 카운트다운 · 이사 비용 패키지
    + (cur && (cur.stage === 'jeonse' || cur.stage === 'monthly') ? moveChecklistInlineHtml(hm.id) : '')   // 📋 v45 입주 체크리스트 (한빛부동산 · 내 집 시트 공용)
    + '<div class="h-btns">' + btns + '</div></div>';
}
function openHomes(){
  const owned = G.homes.length, nwp = netWorthParts();
  let h = '<div class="realty-top"><div><b>현금 ' + U.won(G.cash) + '</b><span>순자산 ' + U.won(nwp.total) + ' · 보유 ' + owned + '/' + D.homes.length + '채</span></div>'
    + '<div class="realty-hint">🏢 한빛부동산 · 월세 → 전세 → 자가, 한 계단씩!</div></div>';
  h += housingHubHtml();                           // 🏠 v50 주거 현황 한눈에 허브 (한빛부동산 시트 상단)
  h += moveBookingHtml();                          // 🚚 v59 이사 예약 — 포장이사 견적 3종 · 입주일 D-N → D-0 자동 정산 · v45 체크리스트 자동 오픈
  h += jeonseRecoveryHtml('sec-title');            // 🆘 v55 구상권 분할 상환 (한빛부동산 상단 · 잔여 원금 > 0 또는 완납 기록 있을 때)
  h += '<div class="mt-term-row"><span>🏠 주담대 상환 기간</span>' + D.mortgage.monthOptions.map(m => '<button class="mt-term' + (mortgageTerm() === m ? ' on' : '') + '" type="button" data-mterm="' + m + '">' + (m / 12) + '년<small>' + m + '회</small></button>').join('') + '</div>';
  if(jeonseMoveBrokerActive()) h += '<div class="mv-banner">🏠 <b>이사 완료 — 새 집 계약</b> · 이번 전세·월세 계약에 중개보수(보증금 × ' + (D.jeonseGuard.moveBrokerLow * 100).toFixed(1) + '% (' + U.won(D.jeonseGuard.moveBrokerCut) + ' 미만) / ' + (D.jeonseGuard.moveBrokerHigh * 100).toFixed(1) + '% (' + U.won(D.jeonseGuard.moveBrokerCut) + ' 이상) · 100원 반올림)가 보증금과 함께 1회 나가요 · 자가 매수는 취득세로 대체</div>';
  h += '<div class="sec-title">매물 5곳 — 고시원부터 성수 트리마제까지</div>';
  for(const hm of D.homes) h += homeCard(hm);
  h += '<div class="note">🏠 같은 집에서 월세 → 전세 → 자가로 갈아탈 때는 이전 보증금이 환급되어 새 계약에 보태져요. 전세·자가는 월세 0 — 관리비만 일할로 나가고, <b>자가 주택담보대출(매매가 60%)</b>은 30일마다 <b>원리금 균등 상환</b>(신용 연동 연 ' + (D.mortgage.goodApr * 100).toFixed(1) + '~' + (D.mortgage.badApr * 100).toFixed(1) + '% · ' + D.mortgage.monthOptions.join('/') + '개월 · 기본 ' + D.mortgage.months + '개월)으로 원금이 진짜 줄어요. ' + D.homeMarket.cycleDays + '일마다 <b>주택 시세</b>가 −' + Math.round(-D.homeMarket.minDelta * 100) + '%~+' + Math.round(D.homeMarket.maxDelta * 100) + '% 변동(지수 ' + D.homeMarket.minIndex + '~' + D.homeMarket.maxIndex + ' · 금리 속보 연동)하고, 팔 때 시세 − 중개수수료 2% − <b>양도세</b>(1세대 1주택 ' + D.homeMarket.exemptHoldDays + '일↑ 비과세 / 그 외 차익 22%) − 주담대 잔액으로 정산해요. 연체 1회 신용 −' + D.mortgage.penalty + ' · ' + D.mortgage.auctionMiss + '회 연체 시 경매(시세 ' + Math.round(D.mortgage.auctionRate * 100) + '%) · 중도상환수수료 ' + (D.mortgage.prepayFeeRate * 100).toFixed(1) + '%. 보유 집은 실제 3D 인테리어로 들어가 침대에서 <b>휴식</b>하면 기력이 100까지 차고, 집 등급·계약 단계마다 <b>수면 속도 버프</b>가 길어져요. 🏦 전세 카드의 <b>전세자금대출</b>은 기준금리 속보 연동 <b>변동금리</b>·<b>저금리 대환</b>(잔액 0.5% 수수료)·<b>월세 전환</b>(보증금 차액 반환 → 대출 선순위 상환)까지 한 카드에서 처리해요.</div>';
  openSheet('🏢 한빛부동산', h, 'homes');
}
/* 🏠 v56 다음 시세·납부일 표기 가드 — 자가 미보유 센티널 등 비현실적 미래 날짜(>= DAY_SANE_MAX)를 UI에 노출하지 않는다 */
const DAY_SANE_MAX = 9999;
function daySane(d){ const n = Number(d); return isFinite(n) && n > 0 && n < DAY_SANE_MAX; }
function dayDN(day, dLeft){ return 'Day ' + Math.round(Number(day)) + ' (D-' + Math.max(0, Math.round(dLeft)) + ')'; }
/* 🏠 v30 보유 부동산 평가 — 예적금 탭 · 가계부 공용 (시세 합계·평가손익·다음 시세 갱신 D-N·양도세/비과세) */
function homeMarketHtml(secCls){
  const H = D.homeMarket, HM = G.homeMarket || homeMarketDefaults(), won = U.won;
  const ids = Object.keys(G.housing || {}).filter(id => G.housing[id] && G.housing[id].stage === 'own');
  const dLeft = Math.max(0, (HM.nextCycleDay || 0) - G.day);
  const cycleSane = daySane(HM.nextCycleDay);
  let h = '<div class="' + (secCls || 'sec-title') + '">🏠 보유 부동산 평가</div>';
  if(!ids.length){
    return h + '<div class="hm-card off"><div class="hm-off-tx">보유 중인 자가 없음</div><div class="hm-note">한빛부동산에서 자가 매수(매매가 60% 대출) → 자가 시세가 ' + H.cycleDays + '게임일마다 −' + Math.round(-H.minDelta * 100) + '%~+' + Math.round(H.maxDelta * 100) + '% 변동해요 · <b>자가 매수 후 ' + H.cycleDays + '게임일마다 갱신</b></div></div>';
  }
  let valSum = 0, boughtSum = 0, rows = '';
  for(const id of ids){
    const q = homeSaleQuote(id), hm = D.homes.find(x => x.id === id);
    if(!q) continue;
    valSum += q.value; boughtSum += q.bought;
    const gainCls = q.gain > 0 ? 'up' : q.gain < 0 ? 'down' : '';
    const gainTxt = (q.gain > 0 ? '+' : q.gain < 0 ? '−' : '') + won(Math.abs(q.gain));
    const pctTxt = (q.gainPct > 0 ? '+' : q.gainPct < 0 ? '−' : '') + Math.abs(q.gainPct).toFixed(1) + '%';
    rows += '<div class="hm-item"><div class="hm-item-top"><span>' + (hm ? hm.ic + ' ' + hm.name : id) + '</span><b>' + won(q.value) + '</b>' + homeMarketChgHtml(homeMarketDelta(id)) + '</div>'
      + '<div class="hm-item-sub">취득가 ' + won(q.bought) + ' · 평가손익 <b class="' + gainCls + '">' + gainTxt + ' (' + pctTxt + ')</b> · 보유 ' + q.holdDays + '일</div>'
      + '<div class="hm-item-tax">매도 예상 양도세 ' + homeTaxBadgeHtml(q) + ' · 정산 예상 ' + wonS(q.net) + '</div></div>';
  }
  const gainSum = valSum - boughtSum, sumPct = boughtSum > 0 ? gainSum / boughtSum * 100 : 0;
  const sumCls = gainSum > 0 ? 'up' : gainSum < 0 ? 'down' : '';
  const sumTxt = (gainSum > 0 ? '+' : gainSum < 0 ? '−' : '') + won(Math.abs(gainSum)) + ' (' + (sumPct > 0 ? '+' : sumPct < 0 ? '−' : '') + Math.abs(sumPct).toFixed(1) + '%)';
  h += '<div class="hm-card"><div class="hm-top"><span class="hm-ic">🏠</span><b>보유 자가 ' + ids.length + '채</b><em>' + (cycleSane ? '다음 시세 갱신 ' + dayDN(HM.nextCycleDay, dLeft) : '시세 갱신 대기') + ' · ' + H.cycleDays + '일마다</em></div>'
    + '<div class="hm-total"><b>' + won(valSum) + '</b><small>현재 시세 합계 · 평가손익 <b class="' + sumCls + '">' + sumTxt + '</b></small></div>'
    + rows
    + '<div class="hm-note">' + H.cycleDays + '게임일마다 시세가 −' + Math.round(-H.minDelta * 100) + '%~+' + Math.round(H.maxDelta * 100) + '% 변동(금리 인상 속보 ↓ · 동결·호황 ↑). 매도 정산 = 시세 − 중개수수료 ' + Math.round(D.housing2.sellFee * 100) + '% − 양도세(1세대 1주택 ' + H.exemptHoldDays + '일↑ 비과세 / 그 외 차익 ' + Math.round(H.capitalTaxRate * 100) + '%) − 주담대 잔액. 현재 시세가 순자산의 <b>자가 시세</b>에 반영돼요.</div></div>';
  return h;
}
function openMyHome(){
  const cur = G.homes.includes(G.homeId) ? G.homeId : G.homes[0];
  const nwp = netWorthParts();
  let h = '<div class="realty-top"><div><b>내 집 ' + G.homes.length + '채</b><span>현금 ' + U.won(G.cash) + ' · 순자산 ' + U.won(nwp.total) + '</span></div>'
    + '<div class="realty-hint">🏠 들어가고 싶은 집을 고르거나 다음 계단으로 올라가세요</div></div>';
  h += housingHubHtml();                           // 🏠 v50 주거 현황 한눈에 허브 (내 집 시트 상단)
  if(cur){
    const ch = D.homes.find(x=>x.id===cur);
    h += '<button class="btn gold big" data-home-enter="' + cur + '">🚪 ' + ch.ic + ' ' + ch.name + ' 바로 입장</button>';
  }
  h += mortgageHtml();                             // 🏠 v29 주택담보대출 현황 (내 집 시트)
  h += '<div class="sec-title">계약 중인 집</div>';
  for(const hm of D.homes) if(G.homes.includes(hm.id)) h += homeCard(hm);
  h += '<div class="h-more"><button class="btn cyan" data-home-sheet="1">🏢 한빛부동산 매물 보기 · 다음 계단</button></div>';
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
  if(G.sheetId === 'myhome') openMyHome(); else if(G.sheetId === 'inventory') openInventory(); else openHomes();
}
function enterHome(homeId, owned){
  const meta = I.show('home:' + homeId);
  if(!meta) return;
  G.speed = 0;
  G.homePreview = !owned;
  meta.scene.add(charG);
  enterInteriorCommon(meta);
  closeSheet();
  toast((owned ? '🏠 ' : '🏡 모델하우스 · ') + D.homes.find(x=>x.id===homeId).name + (owned ? ' 입장!' : ' 구경 중 (휴식은 계약 후)'), owned ? 'good' : 'gold');
}

/* ============ 🏠 v29 주택담보대출 원리금 상환 · 중도상환 1단계 ============
   "이자만 매일 나가던 자가 대출 → 30게임일마다 원리금 균등 상환으로 원금이 진짜 줄고, 중도상환엔 수수료 1.2%"
   대출 기록은 자가 housing 레코드의 rec.mortgage · 잔액은 기존 rec.loan.p를 그대로 쓴다(하위 호환 · 순자산 loan 항등식 유지). */
function mortgageDefaults(){
  return {active:false, principal:0, monthly:0, apr:0, monthsTotal:D.mortgage.months, monthsLeft:0, nextPayDay:0, missCount:0, totalPaid:0};
}
function mortgageTerm(){ const t = Number(G.housingTerm); return D.mortgage.monthOptions.indexOf(t) >= 0 ? t : D.mortgage.months; }
function mortgageApr(sc){                           // 신용 연동 금리: 700↑ 3.9% / 500~699 4.2% / 500↓ 5.2%
  sc = (sc == null ? creditScore() : sc);
  const M = D.mortgage;
  if(sc >= M.goodTier) return M.goodApr;
  if(sc < M.badTier) return M.badApr;
  return M.baseApr;
}
function mortgageMonthly(principal, apr, months){   // 원리금 균등 상환 · 100원 단위 반올림 (마지막 회차는 잔액 전액 정산 → 잔차 0)
  principal = Math.max(0, Math.round(Number(principal) || 0));
  months = Math.max(1, Math.round(Number(months) || D.mortgage.months));
  if(principal <= 0) return 0;
  const r = (Number(apr) || 0) / 12;
  if(r <= 0) return Math.max(100, Math.round((principal / months) / 100) * 100);
  const f = Math.pow(1 + r, months);
  return Math.max(100, Math.round((principal * r * f / (f - 1)) / 100) * 100);
}
function mortgageSchedule(principal, apr, months){   // 회차별 상환표 시뮬 — 마지막 회차는 잔액 + 이자 전액 정산(반올림 잔차 0 · 100원 올림 반올림으로 조기 완납되면 그 회차가 마지막)
  principal = Math.max(0, Math.round(Number(principal) || 0));
  months = Math.max(1, Math.round(Number(months) || D.mortgage.months));
  const monthly = mortgageMonthly(principal, apr, months), r = (Number(apr) || 0) / 12;
  let bal = principal, totalPay = 0, totalInterest = 0, lastDue = 0, cycles = 0;
  for(let i = 1; i <= months && bal > 0; i++){
    const interest = Math.round(bal * r);
    const due = (i === months) ? (bal + interest) : Math.min(monthly, bal + interest);
    const pp = Math.max(0, due - interest);
    bal = Math.max(0, bal - pp);
    totalPay += due; totalInterest += interest; lastDue = due; cycles = i;
  }
  return {monthly:monthly, lastDue:lastDue, totalPay:totalPay, totalInterest:totalInterest, finalBalance:bal, cycles:cycles};
}
function mortgageQuote(principal, months, sc){     // 견적: 금리·월 원리금·마지막 회차·총 이자
  principal = Math.max(0, Math.round(Number(principal) || 0));
  months = (D.mortgage.monthOptions.indexOf(Number(months)) >= 0) ? Number(months) : D.mortgage.months;
  const apr = mortgageApr(sc), sch = mortgageSchedule(principal, apr, months);
  return {principal:principal, months:months, apr:apr, monthly:sch.monthly, lastDue:sch.lastDue, totalPay:sch.totalPay, totalInterest:sch.totalInterest, finalBalance:sch.finalBalance};
}
function mortgageMigrate(m, principal, day, sc){   // 저장된 mortgage 정규화 + 구세이브 안전 마이그레이션 (소급 청구 0)
  const M = D.mortgage, d0 = (Number.isFinite(Number(day)) ? Number(day) : 0);
  principal = Math.max(0, Math.round(Number(principal) || 0));
  if(principal <= 0) return null;
  if(m && typeof m === 'object' && m.active === true && Number(m.monthsLeft) > 0 && Number(m.monthly) > 0){
    const mt = clamp(Math.floor(Number(m.monthsTotal) || M.months), 1, 600);
    const apr = (Number(m.apr) > 0 && isFinite(Number(m.apr))) ? Number(m.apr) : mortgageApr(sc);
    const mg = {active:true, principal: Math.max(principal, Math.round(Number(m.principal) || principal)),
      monthly: Math.max(100, Math.round(Number(m.monthly) || mortgageMonthly(principal, apr, M.months))), apr: apr,
      monthsTotal: mt, monthsLeft: clamp(Math.floor(Number(m.monthsLeft) || 0), 1, mt),
      nextPayDay: Math.max(0, Math.round(Number(m.nextPayDay) || (d0 + M.cycleDays))),
      missCount: clamp(Math.floor(Number(m.missCount) || 0), 0, M.auctionMiss),
      totalPaid: Math.max(0, Math.round(Number(m.totalPaid) || 0))};
    while(mg.nextPayDay <= d0) mg.nextPayDay += M.cycleDays;   // 과거 납입일은 미래로 보정(소급 청구 없음)
    return mg;
  }
  if(m && typeof m === 'object' && m.active === false) return null;   // 이미 완납 처리된 잔여 기록
  // 구세이브(v18~v28): loan.p → principal · day + 30 → nextPayDay · 240개월 · 소급 청구 없음
  const apr = mortgageApr(sc), sch = mortgageSchedule(principal, apr, M.months);
  return {active:true, principal:principal, monthly:sch.monthly, apr:apr, monthsTotal:M.months, monthsLeft:M.months,
    nextPayDay:d0 + M.cycleDays, missCount:0, totalPaid:0};
}
function mortgageDueParts(rec){                    // 이번 회차: 납입액 · 이자 · 원금 상환분 (마지막 회차는 잔액 + 이자 전액)
  const mg = rec && rec.mortgage; if(!mg || !mg.active) return {due:0, interest:0, principalPart:0};
  const r = (mg.apr || 0) / 12, bal = Math.max(0, Math.round(rec.loan ? rec.loan.p : 0));
  const interest = Math.round(bal * r);
  if(mg.monthsLeft <= 1) return {due: bal + interest, interest: interest, principalPart: bal};
  const due = Math.min(Math.round(mg.monthly), bal + interest);
  return {due: due, interest: interest, principalPart: Math.max(0, Math.min(bal, due - interest))};
}
function mortgageRemainingInterest(rec){           // 남은 회차 이자 합계(현재 월 원리금 그대로 시뮬)
  const mg = rec && rec.mortgage; if(!mg || !mg.active) return 0;
  const r = (mg.apr || 0) / 12; let bal = Math.max(0, Math.round(rec.loan ? rec.loan.p : 0)), tot = 0;
  let n = Math.max(1, mg.monthsLeft || 1);
  for(let i = 1; i <= n && bal > 0; i++){
    const it = Math.round(bal * r); tot += it;
    const due = (i === n) ? (bal + it) : Math.min(mg.monthly, bal + it);
    bal = Math.max(0, bal - Math.max(0, due - it));
  }
  return tot;
}
function mortgageMonthsRemaining(bal, apr, monthly){   // 같은 월 원리금으로 남은 회차 수(중도상환 후 기간 단축)
  bal = Math.max(0, Math.round(bal)); monthly = Math.max(100, Math.round(monthly)); const r = (Number(apr) || 0) / 12;
  let n = 0;
  while(bal > 0 && n < 600){
    const it = Math.round(bal * r), due = Math.min(monthly, bal + it), pp = due - it;
    if(pp <= 0) break;
    bal = Math.max(0, bal - pp); n++;
  }
  return n;
}
function mortgageActiveList(){                     // 진행 중인 주담대 목록(보통 1채)
  const out = [];
  for(const id of Object.keys(G.housing || {})){
    const rec = G.housing[id], mg = rec && rec.mortgage;
    if(rec && rec.stage === 'own' && mg && mg.active && rec.loan && rec.loan.p > 0) out.push({id:id, rec:rec, mg:mg});
  }
  return out;
}
function mortgagePrepayFee(amt){ return r100(Math.max(0, Math.round(Number(amt) || 0)) * D.mortgage.prepayFeeRate); }   // 중도상환수수료 1.2% (round100)
function mortgagePrepay(homeId, mode){            // mode '100'(중도상환 100만) | 'all'(전액 완납) — 수수료 1.2% 포함 · 현금 부족 가드
  const rec = G.housing && G.housing[homeId], mg = rec && rec.mortgage;
  if(!rec || rec.stage !== 'own' || !mg || !mg.active || !(rec.loan && rec.loan.p > 0)){ toast('🏠 상환할 주택담보대출이 없어요', null, 1800); return 0; }
  const bal = Math.round(rec.loan.p);
  const amt = mode === 'all' ? bal : Math.min(D.mortgage.prepayPreset, bal);
  if(amt <= 0) return 0;
  const fee = mortgagePrepayFee(amt), total = amt + fee, hm = D.homes.find(x => x.id === homeId);
  if(G.cash < total){
    toast('💸 중도상환 현금이 부족해요 · ' + U.won(total - G.cash) + ' 부족<br><small>상환 ' + U.won(amt) + ' + 수수료 ' + U.won(fee) + ' = ' + U.won(total) + ' / 보유 ' + U.won(G.cash) + '</small>', 'warn', 3000);
    SR.Audio.sfx('err'); return 0;
  }
  G.cash -= total;
  rec.loan.p = Math.max(0, Math.round(bal - amt));
  mg.totalPaid = Math.round((mg.totalPaid || 0) + amt);
  if(rec.loan.p <= 0){                             // 전액 완납
    mg.active = false; mg.monthsLeft = 0;
    toast('🎉 내 집 대출 완납! <b>' + (hm ? hm.name : '내 집') + '</b> <small>원금 ' + U.won(amt) + ' + 수수료 ' + U.won(fee) + ' = ' + U.won(total) + ' · 남은 기간 이자 면제 · 이제 정말 내 집이에요</small>', 'gold', 3800);
    SR.Audio.sfx('complete'); haptic(25);
  } else {
    mg.monthsLeft = Math.max(1, mortgageMonthsRemaining(rec.loan.p, mg.apr, mg.monthly));   // 월 원리금 유지 · 기간 단축
    toast('🏠 주택담보대출 중도상환 ' + U.won(amt) + ' <small>수수료 ' + (D.mortgage.prepayFeeRate * 100).toFixed(1) + '% ' + U.won(fee) + ' 포함 ' + U.won(total) + ' · 남은 잔액 ' + U.won(rec.loan.p) + ' · ' + mg.monthsLeft + '회 남음</small>', 'gold', 3600);
    SR.Audio.sfx('cash'); haptic(20);
  }
  saveProfile(); updateHUD(); refreshSavingsSheet(); refreshHousingSheet();
  if(G.sheetId === 'ledger') openLedger();
  try { if(typeof checkMilestones === 'function') checkMilestones(); } catch(e){}
  return amt;
}
/* 주택담보대출 결제일 정산 — settleLedgerDay의 ⑥ 순서(① 생활비 → ② 지역건보 → ③ 카드 → ④ 차 할부 → ⑤ 종소세 → ⑥ 주담대).
   ■ 회계 규칙(이중 차감 0): 자가 housing 일할 비용에는 관리비만 넣고(대출이자 제외), 이 회차의 '이자'는 정산 당일 비용(rec.cost)에 포함 · '원금'은 빚 갚기(비용 아님 · rec.loan.p 감소 → 순자산 −loan 항등식 유지).
   현금 충분 → due 전액 출금(이자 우선 → 원금 차감) · monthsLeft-- · 마지막 회차 잔액 전액 정산 · 완납 토스트.
   현금 부족 → 가능한 만큼 출금 · missCount++ · 연체(신용 −25 · delinquencies++)는 settleLedgerDay에서 · missCount >= 3 → 경매. */
function mortgageSettle(newDay){
  if(!G.housing) return null;
  const M = D.mortgage, ids = Object.keys(G.housing);
  let any = false, primary = null;
  const out = {due:0, paid:0, interest:0, principalPart:0, missed:false, missCount:0, auction:false, completed:false,
    homeId:null, homeName:'', left:0, nextPayDay:0, cycles:0, auctionAmt:0, auctionCash:0, auctionShort:0, auctionHome:'', auctionHomeId:'', auctions:[]};
  for(const id of ids){
    const rec = G.housing[id], mg = rec && rec.mortgage;
    if(!rec || rec.stage !== 'own' || !mg || !mg.active) continue;
    if(!(rec.loan && rec.loan.p > 0)){ mg.active = false; continue; }
    any = true;
    const hm = D.homes.find(x => x.id === id);
    let broke = false;
    while(newDay >= mg.nextPayDay){
      const part = mortgageDueParts(rec);
      const paid = Math.min(Math.max(0, Math.floor(G.cash)), part.due);
      G.cash -= paid;
      const intPaid = Math.min(paid, part.interest);
      const prinPaid = Math.max(0, Math.min(part.principalPart, paid - intPaid));
      rec.loan.p = Math.max(0, Math.round(rec.loan.p - prinPaid));
      mg.totalPaid = Math.round((mg.totalPaid || 0) + paid);
      mg.monthsLeft = Math.max(0, (mg.monthsLeft || 0) - 1);
      out.due += part.due; out.paid += paid; out.interest += intPaid; out.principalPart += prinPaid; out.cycles++;
      out.homeId = id; out.homeName = hm ? hm.name : id;
      if(paid < part.due){ mg.missCount = (mg.missCount || 0) + 1; out.missed = true; }
      if(rec.loan.p > 0 && mg.monthsLeft <= 0) mg.monthsLeft = 1;   // 마지막 회차 미납 잔액은 다음 납입일에 재청구
      mg.nextPayDay += M.cycleDays;
      out.nextPayDay = mg.nextPayDay; out.missCount = mg.missCount || 0; out.left = rec.loan.p;
      if(rec.loan.p <= 0){                         // 🎉 완납
        mg.active = false; mg.monthsLeft = 0; out.completed = true; out.left = 0;
        if(G.started){
          toast('🎉 내 집 대출 완납! <b>' + (hm ? hm.name : '내 집') + '</b> <small>총 납입 ' + U.won(mg.totalPaid) + ' · 마지막 회차까지 빠짐없이 · 이제 정말 내 집이에요</small>', 'gold', 3800);
          SR.Audio.sfx('complete'); haptic(25);
        }
        broke = true; break;
      }
      if((mg.missCount || 0) >= M.auctionMiss){ mortgageAuction(id, out, hm); broke = true; break; }
    }
    if(!primary && out.homeId === id) primary = id;
    if(broke) continue;
  }
  if(!any) return null;
  const pr = out.homeId && G.housing[out.homeId];
  if(pr && pr.mortgage) out.missCount = pr.mortgage.missCount || 0;
  return out;
}
/* 3회 연체 → 경매(강제 매각): 경매가 = 집 시세 × 85% → 대출 잔액 상환 → 차액 지급(부족분은 탕감) · 거주지 상실(남은 집 또는 무주택 임시 숙소) */
function mortgageAuction(id, out, hm){
  const rec = G.housing[id]; if(!rec) return out;
  hm = hm || D.homes.find(x => x.id === id);
  const price = (hm && hm.stages && hm.stages.own) ? homeMarketValue(id) : 0;   // 🏠 v30 — 경매가도 현재 시세 기준
  const auctionAmt = r100(price * D.mortgage.auctionRate);
  const loanRem = Math.round(rec.loan ? rec.loan.p : 0);
  const cashBack = Math.max(0, auctionAmt - loanRem), short = Math.max(0, loanRem - auctionAmt);
  G.cash = Math.round(G.cash + cashBack);
  delete G.housing[id];
  if(G.homeId === id) G.homeId = Object.keys(G.housing)[0] || null;
  syncHomes();
  out.auction = true; out.auctionAmt = auctionAmt; out.auctionCash = cashBack; out.auctionShort = short;
  out.auctionHome = hm ? hm.name : id; out.auctionHomeId = id; out.left = 0;
  out.auctions.push({id:id, name: out.auctionHome, price:price, auctionAmt:auctionAmt, loanRem:loanRem, cashBack:cashBack, short:short});
  if(G.started){
    const nextHome = G.homeId ? (D.homes.find(x => x.id === G.homeId) || {}).name : null;
    toast('🏠🔨 <b>' + out.auctionHome + '</b> 경매!<br><small>주담대 ' + D.mortgage.auctionMiss + '회 연체 — 경매가 ' + U.won(auctionAmt) + ' (시세 ' + Math.round(D.mortgage.auctionRate * 100) + '%)에서 대출 잔액 ' + U.won(loanRem) + ' 상환' + (cashBack > 0 ? ' · 차액 ' + U.won(cashBack) + ' 지급' : ' · 부족분 ' + U.won(short) + ' 탕감') + ' · 거주지 → ' + (nextHome || '무주택(임시 숙소)') + '</small>', 'warn', 5200);
    SR.Audio.sfx('err'); haptic(40);
  }
  return out;
}
function refreshMortgageSheets(){ if(G.sheetId === 'myhome' || G.sheetId === 'homes') refreshHousingSheet(); }
/* 🏠 주택담보대출 현황 — 예적금 탭 하단(세금·건강보험 아래) · 내 집 시트 — 잔액·원금·금리·회차·진행바·D-N·연체 + 44px 중도상환 100만 / 전액 완납 */
function mortgageHtml(){
  const M = D.mortgage, won = U.won;
  let h = '<div class="sec-title">🏠 주택담보대출 현황</div>';
  const list = mortgageActiveList();
  if(!list.length){
    h += '<div class="mt-card off"><div class="mt-off-tx">진행 중인 주택담보대출 없음</div>'
      + '<div class="mt-sub">한빛부동산에서 자가 매수(매매가 60% 대출) → 신용 연동 연 ' + (M.goodApr * 100).toFixed(1) + '%(신용 ' + M.goodTier + '↑) / ' + (M.baseApr * 100).toFixed(1) + '% / ' + (M.badApr * 100).toFixed(1) + '%(신용 ' + M.badTier + '↓) · ' + M.monthOptions.join('/') + '개월 원리금 균등 상환 · 지금 신용 ' + creditScore() + '점 → 연 ' + (mortgageApr() * 100).toFixed(1) + '%</div></div>';
    return h;
  }
  for(const it of list){
    const id = it.id, rec = it.rec, mg = it.mg, hm = D.homes.find(x => x.id === id);
    const part = mortgageDueParts(rec);
    const pct = mg.principal > 0 ? clamp(Math.round((mg.principal - rec.loan.p) / mg.principal * 100), 0, 100) : 0;
    const dleft = Math.max(0, (mg.nextPayDay || 0) - G.day);
    const paidInt = Math.max(0, Math.round((mg.totalPaid || 0) - (mg.principal - rec.loan.p)));
    const restInt = mortgageRemainingInterest(rec);
    const preset = Math.min(M.prepayPreset, Math.round(rec.loan.p));
    const fee100 = mortgagePrepayFee(preset), cost100 = preset + fee100;
    const feeAll = mortgagePrepayFee(rec.loan.p), costAll = Math.round(rec.loan.p) + feeAll;
    const can100 = G.cash >= cost100, canAll = G.cash >= costAll;
    h += '<div class="mt-card' + (mg.missCount ? ' warn' : '') + '">'
      + '<div class="mt-top"><span class="mt-ic">' + (hm ? hm.ic : '🏠') + '</span><b>' + (hm ? hm.name : id) + '</b><em>연 ' + (mg.apr * 100).toFixed(1) + '% · ' + mg.monthsTotal + '개월</em></div>'
      + '<div class="mt-bal"><b>−' + won(rec.loan.p) + '</b><small>/ 원금 ' + won(mg.principal) + ' · ' + mg.monthsLeft + '회 남음</small></div>'
      + '<div class="mt-bar"><i style="width:' + pct + '%"></i></div>'
      + '<div class="mt-grid">'
        + '<span>다음 납입일 <b>Day ' + mg.nextPayDay + ' (D-' + dleft + ')</b></span>'
        + '<span>월 원리금 <b>' + won(part.due) + '</b></span>'
        + '<span>이번 회차 원금 <b>' + won(part.principalPart) + '</b></span>'
        + '<span>이번 회차 이자 <b>' + won(part.interest) + '</b></span>'
        + '<span>지금까지 납입 <b>' + won(mg.totalPaid || 0) + '</b></span>'
        + '<span>납입한 이자 <b>' + won(paidInt) + '</b></span>'
        + '<span>남은 이자 <b>' + won(restInt) + '</b></span>'
        + '<span>연체 <b' + (mg.missCount ? ' class="bad"' : '') + '>' + (mg.missCount || 0) + '/' + M.auctionMiss + '회</b></span>'
      + '</div>'
      + (mg.missCount ? '<div class="mt-warn">⚠️ 연체가 쌓였어요 — ' + M.auctionMiss + '회 연체 시 경매 (시세 ' + Math.round(M.auctionRate * 100) + '% 매각 → 대출 잔액 상환 후 차액 지급 · 거주지 상실) · 연체 1회마다 신용 −' + M.penalty + '</div>'
                      : '<div class="mt-sub">납입일마다 정산 순서 ① 생활비 → ② 지역건보 → ③ 카드 → ④ 차 할부 → ⑤ 종소세 → ⑥ 주담대 순서로 자동 출금 · 연체 1회 신용 −' + M.penalty + ' · ' + M.auctionMiss + '회 연체 시 경매</div>')
      + '<div class="mt-ops">'
        + '<button class="mt-pay" type="button" data-mt-pay="' + id + ':100"' + (can100 ? '' : ' disabled') + '>' + (can100 ? '🏠 중도상환 100만 · 합계 ' + won(cost100) + ' (수수료 ' + won(fee100) + ' 포함)' : '🏠 중도상환 100만 불가 · ' + won(Math.max(0, cost100 - G.cash)) + ' 부족') + '</button>'
        + '<button class="mt-pay ghost" type="button" data-mt-pay="' + id + ':all"' + (canAll ? '' : ' disabled') + '>' + (canAll ? '🏠 전액 완납 · 합계 ' + won(costAll) + ' (수수료 ' + won(feeAll) + ' 포함)' : '🏠 전액 완납 불가 · ' + won(Math.max(0, costAll - G.cash)) + ' 부족') + '</button>'
      + '</div>'
      + '<div class="mt-note">중도상환수수료 ' + (M.prepayFeeRate * 100).toFixed(1) + '% = 상환 원금 × ' + (M.prepayFeeRate * 100).toFixed(1) + '% (100원 단위 · 100만 원 수수료 ' + won(M.prepayPreset * M.prepayFeeRate) + '). 이자 우선 → 원금 차감이라 원금이 줄면 순자산의 대출 잔액도 함께 줄어요.</div>'
      + '</div>';
  }
  return h;
}

/* ============ 🏦 v23 파킹통장 · 적금 (안전자산 1단계) ============ */
function savingsDefaults(){
  return {v:1, parkingBal:0, parkingAccrued:0, goal300k:false,
    term:{active:false, monthly:0, monthsPaid:0, totalPaid:0, startDay:0, skipped:0}};
}
function parkingDailyInterest(bal){              // 연 3.2% 일할 = 잔고 × 연이율 ÷ 365 (원 단위 반올림)
  bal = Number(bal) || 0; if(bal <= 0) return 0;
  return Math.round(bal * D.savings.parking.rate / 365);
}
function termInterestFor(monthly, months){       // 적금 단리 이자 — 납입 회차별 경과 개월 합(1+2+…+n) × 월납입 × 연이율 ÷ 12
  const C = D.savings.installment;
  const m = clamp(Math.floor(Number(months) || 0), 0, C.months);
  return Math.round((Number(monthly) || 0) * C.rate * (m * (m + 1) / 2) / 12);
}
function termAccruedInterest(term){ return (term && term.active) ? termInterestFor(term.monthly, term.monthsPaid) : 0; }
function termFullInterest(term){ return (term && term.active) ? termInterestFor(term.monthly, D.savings.installment.months) : 0; }
function savingsTermQuote(term){                 // 중도 해지 견적 — 이자 50% 차감
  const C = D.savings.installment;
  const principal = term ? (term.totalPaid || 0) : 0;
  const accrued = term ? termInterestFor(term.monthly, term.monthsPaid) : 0;
  const penalty = Math.round(accrued * C.earlyPenalty);
  const keep = accrued - penalty;
  return {principal:principal, accrued:accrued, penalty:penalty, keep:keep, payout:principal + keep};
}
function savingsNetWorth(){                      // 순자산 합산 — 파킹통장 잔고 + 적금 납입 원금
  const SV = G.savings; if(!SV) return 0;
  return (SV.parkingBal || 0) + ((SV.term && SV.term.active) ? (SV.term.totalPaid || 0) : 0);
}
function refreshSavingsSheet(){ if(G.sheetId === 'stocks' && G.stocksTab === 'savings') renderStocks(); }
function setStocksTab(tab){
  G.stocksTab = tab === 'savings' ? 'savings' : 'stocks';
  G.savingsArm = false;
  SR.Audio.sfx('tap');
  if(G.sheetId === 'stocks') renderStocks();
}
function checkSavingsGoal(){                     // 🛟 비상금 30만 원 달성 — 1회 토스트 + 멘탈 +3
  const SV = G.savings, GOAL = D.savings.goal;
  if(!SV || SV.goal300k || SV.parkingBal < GOAL.amt) return false;
  SV.goal300k = true;
  if(G.life) G.life.mental = clamp(G.life.mental + GOAL.mental, 0, 100);
  toast('🛟 비상금 30만 원 달성! <small>파킹통장 ' + U.won(SV.parkingBal) + ' · 🧠 멘탈 +' + GOAL.mental + '</small>', 'gold', 3400);
  SR.Audio.sfx('complete'); haptic(25);
  saveProfile();
  return true;
}
function savingsDeposit(amt){
  const SV = G.savings; if(!SV) return 0;
  const P = D.savings.parking, room = Math.max(0, P.cap - SV.parkingBal);
  if(amt === 'all') amt = Math.min(G.cash, room);
  amt = Math.floor(Number(amt) || 0);
  if(amt <= 0){ toast(SV.parkingBal >= P.cap ? '🏦 파킹통장 한도 ' + U.won(P.cap) + '까지 꽉 찼어요' : '💸 입금할 현금이 없어요', 'warn', 2200); SR.Audio.sfx('err'); return 0; }
  if(amt > room){ toast('🏦 파킹통장 한도 ' + U.won(P.cap) + ' · 여유 ' + U.won(room) + '만 입금할 수 있어요', 'warn', 2600); SR.Audio.sfx('err'); return 0; }
  if(amt > G.cash){ toast('💸 현금이 부족해요 · ' + U.won(amt - G.cash) + ' 부족', 'warn', 2400); SR.Audio.sfx('err'); return 0; }
  G.cash -= amt; SV.parkingBal += amt; G.savingsArm = false;
  toast('🏦 파킹통장 입금 ' + U.won(amt) + ' · 잔고 ' + U.won(SV.parkingBal), 'good', 2200);
  SR.Audio.sfx('coin'); haptic(15);
  checkSavingsGoal();
  saveProfile(); updateHUD();
  try { checkMilestones(); } catch(e){}
  refreshSavingsSheet();
  return amt;
}
function savingsWithdraw(amt){
  const SV = G.savings; if(!SV) return 0;
  if(amt === 'all') amt = SV.parkingBal;
  amt = Math.floor(Number(amt) || 0);
  if(amt <= 0 || SV.parkingBal <= 0){ toast('🏦 출금할 파킹통장 잔고가 없어요', 'warn', 2000); SR.Audio.sfx('err'); return 0; }
  if(amt > SV.parkingBal){ toast('🏦 파킹통장 잔고가 부족해요 · 잔고 ' + U.won(SV.parkingBal), 'warn', 2200); SR.Audio.sfx('err'); return 0; }
  SV.parkingBal -= amt; G.cash += amt; G.savingsArm = false;
  toast('🏦 파킹통장 출금 ' + U.won(amt) + ' · 잔고 ' + U.won(SV.parkingBal), 'good', 2200);
  SR.Audio.sfx('cash'); haptic(15);
  saveProfile(); updateHUD(); refreshSavingsSheet();
  return amt;
}
function savingsOpen(monthly){
  const SV = G.savings, C = D.savings.installment;
  if(!SV) return false;
  if(SV.term.active){ toast('🏦 이미 적금에 가입되어 있어요 · 만기 또는 해지 후 다시 가입', 'warn', 2400); SR.Audio.sfx('err'); return false; }
  monthly = Number(monthly) || 0;
  if(C.monthlyOpts.indexOf(monthly) < 0) return false;
  SV.term = {active:true, monthly:monthly, monthsPaid:0, totalPaid:0, startDay:G.day, skipped:0};
  G.savingsArm = false;
  toast('🏦 적금 가입! 월 ' + U.won(monthly) + ' × ' + C.months + '개월 · 연 ' + (C.rate * 100).toFixed(1) + '% 단리 <small>첫 자동이체 Day ' + (G.day + C.daysPerMonth) + '</small>', 'gold', 3400);
  SR.Audio.sfx('ok'); haptic(15);
  saveProfile(); refreshSavingsSheet();
  return true;
}
function savingsCancel(){                        // 중도 해지 — 이자 50% 차감 후 원금+이자 입금
  const SV = G.savings;
  if(!SV || !SV.term.active) return null;
  const T = SV.term, q = savingsTermQuote(T);
  G.cash += q.payout;
  if(G.ledger && G.ledger.today && q.keep > 0) G.ledger.today.interest = (G.ledger.today.interest || 0) + q.keep;
  // 🏦 v97 — 차감 금액(−₩) nowrap 보호(문구·수치·로직 불변)
  toast('🏦 적금 중도 해지 · 원금 ' + U.won(q.principal) + ' + 이자 ' + U.won(q.keep) + ' <small><span style="white-space:nowrap">이자 50% 차감 −' + U.won(q.penalty) + '</span></small>', 'warn', 3600);
  SV.term = {active:false, monthly:0, monthsPaid:0, totalPaid:0, startDay:0, skipped:0};
  G.savingsArm = false;
  SR.Audio.sfx('cash'); haptic(20);
  saveProfile(); updateHUD();
  try { checkMilestones(); } catch(e){}
  refreshSavingsSheet();
  return q;
}
/* 하루 정산용 — settleLedgerDay에서 L.day 멱등 가드를 통과한 뒤 하루 1회만 호출 */
function settleSavingsDay(newDay){
  const SV = G.savings; if(!SV) return null;
  const L = G.ledger;
  const out = {day:newDay, interest:0, termPay:0, termSkipped:0, matured:0};
  // 1) 파킹통장 일할 이자 — 매일 잔고에 입금(복리) + 가계부 수입 기록
  if(SV.parkingBal > 0){
    const int = parkingDailyInterest(SV.parkingBal);
    if(int > 0){
      SV.parkingBal += int; SV.parkingAccrued = (SV.parkingAccrued || 0) + int; out.interest += int;
      if(L && L.today) L.today.interest = (L.today.interest || 0) + int;
      if(G.started) toast('🏦 파킹통장 이자 +' + U.won(int) + ' <small>연 3.2% 일할 · 잔고 ' + U.won(SV.parkingBal) + '</small>', 'good', 3000);
    }
    checkSavingsGoal();
  }
  // 2) 적금 자동 납입 (30게임일마다) · 현금 부족 시 그 달 건너뜀 · 6회 납입 시 만기 지급
  const T = SV.term, C = D.savings.installment;
  if(T && T.active){
    for(let guard = 0; guard < 12 && T.active && T.monthsPaid < C.months; guard++){
      const dueDay = T.startDay + C.daysPerMonth * (T.monthsPaid + (T.skipped || 0) + 1);
      if(newDay < dueDay) break;
      if(G.cash >= T.monthly){
        G.cash -= T.monthly; T.totalPaid += T.monthly; T.monthsPaid++;
        out.termPay += T.monthly;
        if(T.monthsPaid >= C.months){
          const interest = termFullInterest(T), payout = T.totalPaid + interest;
          G.cash += payout; out.matured = payout;
          if(L && L.today) L.today.interest = (L.today.interest || 0) + interest;
          out.interest += interest;
          if(G.started){
            toast('🏦 적금 만기! 원금 ' + U.won(T.totalPaid) + ' + 이자 ' + U.won(interest) + ' = ' + U.won(payout) + ' 입금', 'gold', 3800);
            SR.Audio.sfx('complete'); haptic(30);
          }
          SV.term = {active:false, monthly:0, monthsPaid:0, totalPaid:0, startDay:0, skipped:0};
        } else if(G.started){
          toast('🏦 적금 자동 납입 ' + U.won(T.monthly) + ' <small>' + T.monthsPaid + '/' + C.months + '개월 · 원금 ' + U.won(T.totalPaid) + '</small>', 'good', 2800);
          SR.Audio.sfx('coin');
        }
      } else {
        T.skipped = (T.skipped || 0) + 1; out.termSkipped++;
        if(G.started) toast('🏦 적금 자동 납입 건너뜀 — 현금 부족 <small>월 ' + U.won(T.monthly) + ' · 다음 달에 다시 시도</small>', 'warn', 3200);
      }
    }
  }
  return out;
}
function savingsHtml(){
  const SV = G.savings || savingsDefaults();
  const P = D.savings.parking, C = D.savings.installment, GOAL = D.savings.goal;
  const won = U.won, bal = SV.parkingBal || 0;
  const daily = parkingDailyInterest(bal), room = Math.max(0, P.cap - bal);
  const gPct = clamp(Math.round(bal / GOAL.amt * 100), 0, 100);
  let h = '';
  // ── 파킹통장
  h += '<div class="sv-hero">'
    + '<div class="sv-hero-top"><span class="sv-ic">🏦</span><b>파킹통장</b><em>연 ' + (P.rate * 100).toFixed(1) + '% 일할</em></div>'
    + '<div class="sv-bal"><b>' + won(bal) + '</b><small>잔고</small></div>'
    + '<div class="sv-sub">오늘 예상 일할 이자 <b>+' + won(daily) + '</b> · 누적 이자 ' + won(SV.parkingAccrued || 0) + '</div>'
    + '<div class="sv-sub">매일 자정·취침 때 잔고에 자동 입금 · 한도 ' + won(P.cap) + ' <small>(여유 ' + won(room) + ')</small></div>'
    + '<div class="sv-goal' + (SV.goal300k ? ' done' : '') + '">'
      + '<div class="sv-goal-top"><span>🛟 비상금 30만 원' + (SV.goal300k ? ' ✓ 달성' : '') + '</span><b>' + gPct + '%</b></div>'
      + '<div class="sv-bar"><i style="width:' + gPct + '%"></i></div>'
      + '<div class="sv-goal-sub">' + (SV.goal300k ? '달성 보상 🧠 멘탈 +' + GOAL.mental + ' 지급 완료' : '잔고 ' + won(Math.max(0, GOAL.amt - bal)) + ' 더 모으면 🧠 멘탈 +' + GOAL.mental) + '</div>'
    + '</div></div>';
  // ── 입출금 (1만 / 10만 / 50만 / 전액)
  const btn = (kind, label, val, dis) => '<button class="sv-btn ' + kind + '" type="button" data-sv-' + kind + '="' + val + '"' + (dis ? ' disabled' : '') + '>' + label + '</button>';
  const depBtn = a => btn('dep', Math.round(a / 10000) + '만', a, !(a <= G.cash && a <= room));
  const wdBtn = a => btn('wd', Math.round(a / 10000) + '만', a, !(a <= bal));
  h += '<div class="sv-ops">'
    + '<div class="sv-op"><span class="sv-op-l">입금</span><div class="sv-op-b">'
      + P.presets.map(depBtn).join('') + btn('dep', '전액', 'all', !(Math.min(G.cash, room) > 0))
    + '</div></div>'
    + '<div class="sv-op"><span class="sv-op-l">출금</span><div class="sv-op-b">'
      + P.presets.map(wdBtn).join('') + btn('wd', '전액', 'all', !(bal > 0))
    + '</div></div>'
    + '<div class="sv-note">현금 ' + won(G.cash) + ' · 파킹통장 ' + won(bal) + ' — 입출금은 현금과 통장 사이를 오갈 뿐 순자산은 그대로예요.</div>'
    + '</div>';
  // ── 청년·자유적금 6개월
  const T = SV.term || savingsDefaults().term;
  h += '<div class="sec-title">청년·자유적금 6개월 — 연 ' + (C.rate * 100).toFixed(1) + '% 단리</div>';
  if(T.active){
    const accr = termAccruedInterest(T), fullInt = termFullInterest(T);
    const nextDue = T.startDay + C.daysPerMonth * (T.monthsPaid + (T.skipped || 0) + 1);
    const pct = Math.round(T.monthsPaid / C.months * 100), q = savingsTermQuote(T), armed = !!G.savingsArm;
    h += '<div class="sv-term on">'
      + '<div class="sv-term-top"><b>월 ' + won(T.monthly) + ' · ' + T.monthsPaid + '/' + C.months + '개월 납입</b><span>' + pct + '%</span></div>'
      + '<div class="sv-bar"><i style="width:' + pct + '%"></i></div>'
      + '<div class="sv-term-grid">'
        + '<span>납입 원금 <b>' + won(T.totalPaid) + '</b></span>'
        + '<span>지금까지 이자 <b>' + won(accr) + '</b></span>'
        + '<span>만기 예상 이자 <b>+' + won(fullInt) + '</b></span>'
        + '<span>다음 납입 <b>Day ' + nextDue + '</b> (' + Math.max(0, nextDue - G.day) + '일 뒤)</span>'
      + '</div>'
      + '<div class="sv-term-note">게임 30일 = 1개월 · 6개월 만기 일시 지급 · 현금이 부족하면 그 달 자동 납입은 건너뛰어요.</div>'
      + '<div class="sv-term-btns"><button class="sv-cancel' + (armed ? ' armed' : '') + '" type="button" data-sv-cancel="' + (armed ? 'confirm' : 'arm') + '">'
        + (armed ? '⚠️ 정말 해지할까요? · 돌려받기 ' + won(q.payout) : '↩ 중도 해지 · 이자 50% 차감') + '</button></div>'
      + (armed ? '<div class="sv-term-note warn">지금 해지하면 원금 ' + won(q.principal) + ' + 이자 ' + won(q.keep) + ' (약속 이자 ' + won(q.accrued) + '의 50% 차감 −' + won(q.penalty) + ')이 입금돼요.</div>' : '')
      + '</div>';
  } else {
    h += '<div class="sv-term off">'
      + '<div class="sv-term-note">월 납입액을 고르면 바로 가입 — 게임 30일마다 자동이체, 6개월(180일) 만기 · 연 ' + (C.rate * 100).toFixed(1) + '% 단리 · 중도 해지 시 이자 50% 차감</div>'
      + '<div class="sv-open-row">'
        + C.monthlyOpts.map(m => '<button class="sv-open" type="button" data-sv-open="' + m + '">월 ' + Math.round(m / 10000) + '만 가입<small>만기 이자 +' + won(termInterestFor(m, C.months)) + '</small></button>').join('')
      + '</div>'
      + '<div class="sv-term-note">예: 월 30만 × 6개월 → 원금 ' + won(300000 * C.months) + ' + 이자 ' + won(termInterestFor(300000, C.months)) + ' = ' + won(300000 * C.months + termInterestFor(300000, C.months)) + '</div>'
      + '</div>';
  }
  h += '<div class="note" style="padding:8px 2px 0">🏦 파킹통장은 언제든 자유 입출금(한도 ' + won(P.cap) + ') · 적금은 6개월 만기까지 묶이는 대신 금리가 더 높아요. 예적금 잔고는 <b>순자산</b>에도 그대로 합산돼요.</div>';
  h += creditHtml();                               // 💳 v24 신용점수 & 마이너스 통장 (예적금 탭 하단)
  h += cardHtml();                                 // 💳 v25 신용카드 & 할부 (신용·마통 아래)
  h += autoLoanHtml();                             // 🚗 v26 차량 할부 현황 (신용카드 아래 · 중도 완납)
  h += taxLifeHtml();                              // 🧾 v28 세금·건강보험 현황 (차량 할부 아래)
  h += propertyTaxHtml();                          // 🏠 v32 보유세 안내 & 예상액 (세금·건강보험 아래)
  h += housingHubHtml();                           // 🏠 v50 주거 현황 한눈에 허브 (부동산 섹션 상단 — 전세보증보험 카드 위 1~2줄 스트립)
  h += jeonseGuardHtml();                          // 🛡️ v33 전세보증보험 & 계약갱신 (부동산 섹션)
  h += jeonseLoanHtml();                           // 🏦 v35 전세자금대출 현황 (🛡️ 카드 바로 아래)
  h += jeonseRecoveryHtml();                       // 🆘 v55 구상권 분할 상환 (🏦 카드 바로 아래 · 잔여 원금 > 0 또는 완납 기록 있을 때)
  h += mortgageHtml();                             // 🏠 v29 주택담보대출 현황 (세금·건강보험 아래)
  h += homeMarketHtml();                           // 🏠 v30 보유 부동산 평가 (시세 변동·평가손익·양도세)
  return h;
}

/* ============ 💳 v24 신용점수 · 마이너스 통장 (비상금이 있으면 버티고, 없으면 빚진다) ============ */
function creditDefaults(){
  return {v:1, score:D.credit.startScore, overdraft:0, odAccrued:0, delinquencies:0};
}
function creditAddScore(delta){                  // 신용점수 변동 — 0~1000 클램프, 실제 반영분 반환
  const CR = G.credit; if(!CR || !delta) return 0;
  const before = CR.score;
  CR.score = clamp(Math.round(before + delta), D.credit.minScore, D.credit.maxScore);
  return CR.score - before;
}
function creditScore(){ return (G.credit && typeof G.credit.score === 'number') ? G.credit.score : D.credit.startScore; }
function creditHasInsDiscount(sc){ return (sc == null ? creditScore() : sc) >= D.credit.insTier; }    // 700↑ → 보험료 5% 추가 할인
function creditHasLoanPenalty(sc){ return (sc == null ? creditScore() : sc) < D.credit.loanTier; }     // 500↓ → 주택 대출금리 +1.0%p
function creditInsDiscount(){ return creditHasInsDiscount() ? D.credit.insDiscount : 0; }
function creditLoanAdd(){ return Math.round((mortgageApr() - D.housing2.loanRate) * 10000) / 10000; }   // 🏠 v29 — 신용 연동 주담대 가산폭 (700↑ −0.3%p · 500↓ +1.0%p)
function creditGrade(sc){
  sc = (sc == null ? creditScore() : sc);
  if(sc >= 850) return {name:'최상위', tone:'best'};
  if(sc >= D.credit.insTier) return {name:'양호', tone:'good'};
  if(sc >= D.credit.loanTier) return {name:'보통', tone:'mid'};
  return {name:'주의', tone:'low'};
}
function creditHint(){
  const sc = creditScore(), M = D.mortgage;
  if(sc >= D.credit.insTier) return '신용 양호 — 보험료 5% 추가 할인 · 주택담보대출 −' + (M.goodCut * 100).toFixed(1) + '%p (연 ' + (M.goodApr * 100).toFixed(1) + '%) 적용 중';
  if(sc < D.credit.loanTier) return '신용 주의 — 주택담보대출 +' + ((M.badApr - M.baseApr) * 100).toFixed(1) + '%p (연 ' + (M.badApr * 100).toFixed(1) + '%) 적용 중 · 마통 사용·연체 시 추가 하락';
  return '무연체·무마통 정산 하루 +2 (최대 850) · 700↑ 보험료 5% 할인 + 주담대 연 ' + (M.goodApr * 100).toFixed(1) + '% · 500↓ 주담대 연 ' + (M.badApr * 100).toFixed(1) + '%';
}
function overdraftDailyInterest(bal){             // 연 12% 일할 = round(잔액 × 0.12 ÷ 365)
  bal = Number(bal) || 0; if(bal <= 0) return 0;
  return Math.round(bal * D.credit.overdraft.apr / 365);
}
function overdraftRoom(){ return Math.max(0, D.credit.overdraft.limit - ((G.credit && G.credit.overdraft) || 0)); }
function overdraftRepay(amt){                     // 마통 상환 — 1만 / 10만 / 전액 · 0원 복귀 시 신용 +15
  const CR = G.credit; if(!CR) return 0;
  const od0 = CR.overdraft || 0;
  if(od0 <= 0){ toast('💳 상환할 마이너스 통장 잔액이 없어요', null, 1800); return 0; }
  if(amt === 'all') amt = Math.min(G.cash, od0);
  amt = Math.floor(Number(amt) || 0);
  if(amt <= 0){ toast('💸 상환할 현금이 없어요', 'warn', 2200); SR.Audio.sfx('err'); return 0; }
  if(amt > od0) amt = od0;                        // 남은 잔액까지만
  if(amt > G.cash){ toast('💸 현금이 부족해요 · ' + U.won(amt - G.cash) + ' 부족', 'warn', 2400); SR.Audio.sfx('err'); return 0; }
  G.cash -= amt; CR.overdraft = od0 - amt;
  if(CR.overdraft === 0){
    const d = creditAddScore(D.credit.delta.fullRepay);   // 0원 복귀 → +15
    toast('💳 마이너스 통장 전액 상환! <small>' + U.won(amt) + ' 상환 · 💳 신용 ' + (d > 0 ? '+' : '') + d + ' → ' + CR.score + '점</small>', 'gold', 3400);
    SR.Audio.sfx('complete'); haptic(25);
  } else {
    toast('💳 마이너스 통장 상환 ' + U.won(amt) + ' <small>남은 잔액 ' + U.won(CR.overdraft) + ' / 한도 ' + U.won(D.credit.overdraft.limit) + '</small>', 'good', 2600);
    SR.Audio.sfx('cash'); haptic(15);
  }
  saveProfile(); updateHUD(); refreshSavingsSheet();
  try { checkMilestones(); } catch(e){}
  return amt;
}
function creditHtml(){
  const CR = G.credit || creditDefaults(), C = D.credit, won = U.won;
  const sc = CR.score, od = CR.overdraft || 0, limit = C.overdraft.limit, room = Math.max(0, limit - od);
  const g = creditGrade(sc), intToday = overdraftDailyInterest(od);
  const pct = clamp(Math.round(sc / C.maxScore * 100), 0, 100);
  let h = '<div class="sec-title">💳 신용점수 & 마이너스 통장</div>';
  h += '<div class="cr-hero ' + g.tone + '">'
    + '<div class="cr-top"><span class="cr-ic">💳</span><b>신용점수 ' + sc + '점</b><em>' + g.name + '</em></div>'
    + '<div class="cr-bar"><i style="width:' + pct + '%"></i></div>'
    + '<div class="cr-sub">' + creditHint() + '</div>'
    + '<div class="cr-tiers">'
      + '<span class="' + (creditHasInsDiscount(sc) ? 'on' : '') + '">🛡️ 700↑ 보험료 5% 할인' + (creditHasInsDiscount(sc) ? ' ✓' : '') + '</span>'
      + '<span class="' + (creditHasLoanPenalty(sc) ? 'on bad' : '') + '">🏠 500↓ 대출금리 +1.0%p' + (creditHasLoanPenalty(sc) ? ' 적용 중' : '') + '</span>'
    + '</div></div>';
  h += '<div class="cr-od">'
    + '<div class="cr-od-top"><b>📉 마이너스 통장</b><em>연 ' + Math.round(C.overdraft.apr * 100) + '% 일할</em></div>'
    + '<div class="cr-od-bal"><b>' + won(od) + '</b><small>/ 한도 ' + won(limit) + ' · 여유 ' + won(room) + '</small></div>'
    + '<div class="cr-od-sub">' + (od > 0
        ? '오늘 예상 이자 +' + won(intToday) + ' (정산 때 잔액 가산) · 누적 이자 ' + won(CR.odAccrued || 0) + (CR.delinquencies ? ' · 연체 ' + CR.delinquencies + '회' : '')
        : '사용 없음 — 이자 0 · 무연체·무마통 정산 하루 신용 +' + C.delta.cleanDay + ' (최대 ' + C.recoverCap + ')') + '</div>'
    + '<div class="cr-od-btns">';
  const pay1 = Math.min(10000, od), pay10 = Math.min(100000, od), allAmt = Math.min(Math.max(0, G.cash), od);
  h += '<button class="cr-repay" type="button" data-cr-repay="10000"' + ((od <= 0 || pay1 <= 0 || G.cash < pay1) ? ' disabled' : '') + '>1만 상환</button>'
    + '<button class="cr-repay" type="button" data-cr-repay="100000"' + ((od <= 0 || pay10 <= 0 || G.cash < pay10) ? ' disabled' : '') + '>10만 상환</button>'
    + '<button class="cr-repay all" type="button" data-cr-repay="all"' + ((od <= 0 || allAmt <= 0) ? ' disabled' : '') + '>전액 상환' + (allAmt > 0 && allAmt < od ? ' <small>' + won(allAmt) + '</small>' : '') + '</button>';
  h += '</div>'
    + '<div class="cr-od-note">마통 사용 1회 신용 −' + Math.abs(C.delta.use) + ' · 전액 상환 +' + C.delta.fullRepay + ' · 정산 연체 −' + Math.abs(C.delta.delinquent) + ' — 현금이 모자란 이벤트는 ① 비상금 → ② 마통 순서로 막아요.</div>'
    + '</div>';
  return h;
}

/* ============ 💳 v25 신용카드 · 할부 · 무연체 신용 회복 루틴 ============ */
function cardDefaults(){
  return {v:1, balance:0, unpaid:0, nextBillDay:30, cleanStreakDays:0, installments:[], history:[]};
}
function cardLimit(sc){                           // 신용점수 연동 한도: 700↑ 100만 / 500~699 50만 / 500↓ 25만
  sc = (sc == null ? creditScore() : sc);
  for(const t of D.card.limits){ if(sc >= t.min) return t.limit; }
  return D.card.limits[D.card.limits.length - 1].limit;
}
function cardInstRemain(){ let s = 0; const CD = G.card; if(CD) for(const it of (CD.installments || [])) s += (it.remaining || 0); return Math.round(s); }
function cardDebtAmt(){ const CD = G.card || cardDefaults(); return Math.round((CD.balance || 0) + (CD.unpaid || 0) + cardInstRemain()); }
function cardRoomAmt(){ return Math.max(0, cardLimit() - cardDebtAmt()); }
function cardInstallmentMonthly(total, months){   // 100원 단위 반올림 · 마지막 회차는 잔액(min(monthly, remaining)) 정산 → 합계 불일치 0
  months = months || D.card.installmentMonths;
  return Math.max(100, Math.round((total / months) / 100) * 100);
}
function cardInstDue(it){ return it.monthsLeft <= 1 ? it.remaining : Math.min(it.monthly, it.remaining); }   // 마지막 회차는 남은 잔액 전액 정산(100원 반올림 잔차까지 → 합계 불일치 0)
/* 다음 결제일 청구 예정액 = 일시불 잔액 + 도래 할부 회차(마지막 회차는 잔액) + 이전 미납 이월 */
function cardBillPreview(){
  const CD = G.card || cardDefaults();
  let instSum = 0, instDue = 0;
  for(const it of CD.installments){ const due = cardInstDue(it); instSum += due; if(due > 0) instDue++; }
  return {balance:Math.round(CD.balance || 0), instSum:Math.round(instSum), instDue:instDue, unpaid:Math.round(CD.unpaid || 0),
    bill: Math.round((CD.balance || 0) + instSum + (CD.unpaid || 0)), dueDay: CD.nextBillDay, dLeft: Math.max(0, (CD.nextBillDay || 0) - G.day)};
}
/* 결제일 청구 정산 — settleLedgerDay가 L.day 멱등 가드를 통과한 뒤 newDay >= nextBillDay일 때만 호출.
   ■ 단일 회계 규칙(이중 차감 금지): 카드 '사용'(지출)은 쓴 날 가계부 eventPay(선불)로 이미 비용 처리됐다 → 결제일 청구액은 '현금 → 카드 부채' 상환(현금 유출)일 뿐 cost/cashDue에 다시 넣지 않는다.
   정산 현금 순서: ① 오늘 생활비 cashDue → ② 남은 현금으로 카드 청구서(cardBillDue). 부족분은 unpaid로 이월(다음 결제일에 재청구). */
function cardBillSettle(newDay){
  const CD = G.card || (G.card = cardDefaults());
  const instDue = CD.installments.map(it => cardInstDue(it));
  const instSum = instDue.reduce((a, b) => a + b, 0);
  const bill = Math.round((CD.balance || 0) + instSum + (CD.unpaid || 0));
  const paid = Math.min(Math.max(0, Math.round(G.cash)), bill);
  G.cash -= paid;
  const carry = bill - paid;
  // 이번 회차는 청구액에 합산했으므로 항상 차감 — 못 낸 몫은 unpaid로 넘어가 이중 계상 없음
  for(let i = 0; i < CD.installments.length; i++){
    const it = CD.installments[i];
    it.remaining = Math.max(0, it.remaining - instDue[i]);
    it.monthsLeft = Math.max(0, it.monthsLeft - 1);
  }
  CD.installments = CD.installments.filter(it => it.remaining > 0 && it.monthsLeft > 0);
  CD.balance = 0; CD.unpaid = carry;
  while(CD.nextBillDay <= newDay) CD.nextBillDay += D.card.cycleDays;
  const out = {bill:bill, paid:paid, unpaid:carry, instSum:instSum, instDueN:instDue.filter(v => v > 0).length,
    delinq: carry > 0, nextBillDay:CD.nextBillDay, debtLeft:cardDebtAmt()};
  if(bill > 0){
    CD.history.push({day:newDay, bill:bill, paid:paid, unpaid:carry, instSum:instSum});
    if(CD.history.length > D.card.historyMax) CD.history.shift();
  }
  return out;
}
function cardPrepay(amt){                         // 선결제 1만 / 전액 — ① 미납 이월 → ② 일시불 → ③ 할부 남은 원금(조기 완납)
  const CD = G.card; if(!CD) return 0;
  const debt = cardDebtAmt();
  if(debt <= 0){ toast('💳 선결제할 카드 대금이 없어요', null, 1800); return 0; }
  if(amt === 'all') amt = Math.min(G.cash, debt);
  amt = Math.floor(Number(amt) || 0);
  if(amt <= 0){ toast('💸 결제할 현금이 없어요', 'warn', 2200); SR.Audio.sfx('err'); return 0; }
  if(amt > debt) amt = debt;
  if(amt > G.cash){ toast('💸 현금이 부족해요 · ' + U.won(amt - G.cash) + ' 부족', 'warn', 2400); SR.Audio.sfx('err'); return 0; }
  G.cash -= amt;
  let left = amt;
  const pay = v => { const t = Math.min(v, left); left -= t; return t; };
  CD.unpaid = (CD.unpaid || 0) - pay(CD.unpaid || 0);
  CD.balance = (CD.balance || 0) - pay(CD.balance || 0);
  if(left > 0){
    for(const it of CD.installments){ if(left <= 0) break; it.remaining -= pay(it.remaining); if(it.remaining <= 0) it.monthsLeft = 0; }
    CD.installments = CD.installments.filter(it => it.remaining > 0 && it.monthsLeft > 0);
  }
  const leftDebt = cardDebtAmt();
  toast('💳 신용카드 선결제 ' + U.won(amt) + ' <small>남은 카드 대금 ' + U.won(leftDebt) + ' / 한도 ' + U.won(cardLimit()) + '</small>', 'good', 2600);
  SR.Audio.sfx('cash'); haptic(15);
  saveProfile(); updateHUD(); refreshSavingsSheet();
  try { if(typeof checkMilestones === 'function') checkMilestones(); } catch(e){}
  return amt;
}
function cardHtml(){
  const CD = G.card || cardDefaults(), C = D.card, won = U.won;
  const sc = creditScore(), lim = cardLimit(sc), debt = cardDebtAmt(), room = Math.max(0, lim - debt);
  const dleft = Math.max(0, (CD.nextBillDay || 0) - G.day);
  const pv = cardBillPreview();
  const streak = CD.cleanStreakDays || 0, spct = clamp(Math.round(streak / C.cleanDays * 100), 0, 100);
  const upct = lim > 0 ? clamp(Math.round(debt / lim * 100), 0, 100) : 0;
  let h = '<div class="sec-title">💳 신용카드 & 할부</div>';
  h += '<div class="cd-card">'
    + '<div class="cd-top"><span class="cd-ic">💳</span><b>신용카드</b><em>' + (daySane(CD.nextBillDay) ? '결제일 Day ' + Math.round(Number(CD.nextBillDay)) + ' · D-' + dleft : '결제일 —') + '</em></div>'
    + '<div class="cd-lim"><b>한도 ' + won(lim) + '</b><small>신용 ' + sc + '점 연동 · 700↑ ₩100만 / 500↑ ₩50만 / 그 밑 ₩25만</small></div>'
    + '<div class="cd-bar"><i style="width:' + upct + '%"></i></div>'
    + '<div class="cd-sub">사용액 <b>' + won(debt) + '</b> · 여유 <b>' + won(room) + '</b></div>'
    + '<div class="cd-lines">'
      + '<span>일시불 <b>' + won(CD.balance || 0) + '</b></span>'
      + '<span>할부 남은 원금 <b>' + won(cardInstRemain()) + '</b></span>'
      + '<span>미납 이월 <b' + ((CD.unpaid || 0) > 0 ? ' class="bad"' : '') + '>' + won(CD.unpaid || 0) + '</b></span>'
    + '</div>'
    + '<div class="cd-bill"><span>다음 결제일 예상 청구액</span><b>' + won(pv.bill) + '</b></div>'
    + '<div class="cd-bill-sub">일시불 ' + won(pv.balance) + ' + 할부 회차 ' + won(pv.instSum) + ' + 미납 ' + won(pv.unpaid) + ' · ' + (daySane(CD.nextBillDay) ? 'Day ' + Math.round(Number(CD.nextBillDay)) + ' 정산 때 자동 출금' : '결제일 도래 시 정산 때 자동 출금') + '</div>';
  if(CD.installments.length){
    h += '<div class="cd-inst-title">진행 중 할부 ' + CD.installments.length + '건</div>';
    for(const it of CD.installments){
      const ipct = it.total > 0 ? clamp(Math.round((it.total - it.remaining) / it.total * 100), 0, 100) : 0;
      h += '<div class="cd-inst on"><div class="cd-inst-top"><b>' + it.label + '</b><em>' + it.monthsLeft + '개월 남음</em></div>'
        + '<div class="cd-bar small"><i style="width:' + ipct + '%"></i></div>'
        + '<div class="cd-inst-sub">남은 원금 ' + won(it.remaining) + ' / ' + won(it.total) + ' · 월 ' + won(it.monthly) + ' × ' + it.monthsLeft + '회</div></div>';
    }
  } else {
    h += '<div class="cd-inst off">진행 중인 할부 없음 — 10만 원 이상 이벤트는 2개월 무이자 할부를 고를 수 있어요</div>';
  }
  h += '<div class="cd-clean"><div class="cd-clean-top"><span>🛡️ 무연체 회복 진행</span><b>' + streak + '/' + C.cleanDays + '일</b></div>'
    + '<div class="cd-bar clean"><i style="width:' + spct + '%"></i></div>'
    + '<div class="cd-clean-sub">' + C.cleanDays + '일 연속 연체 없이 넘기면 <b>💳 신용 +' + C.cleanBonus + '</b> (상한 ' + D.credit.recoverCap + ') · 카드 연체 시 진행 리셋·신용 −' + C.penalty + '</div></div>';
  const p10 = Math.min(10000, debt), pall = Math.min(Math.max(0, G.cash), debt);
  h += '<div class="cd-ops"><button class="cd-pay" type="button" data-card-pay="10000"' + ((debt <= 0 || p10 <= 0 || G.cash < p10) ? ' disabled' : '') + '>선결제 1만</button>'
    + '<button class="cd-pay all" type="button" data-card-pay="all"' + ((debt <= 0 || pall <= 0) ? ' disabled' : '') + '>' + (debt <= 0 ? '선결제할 카드 대금 없음' : '전액 선결제' + (pall > 0 && pall < debt ? ' <small>' + won(pall) + '</small>' : '')) + '</button></div>'
    + '<div class="cd-note">선결제는 ① 미납 이월 → ② 일시불 → ③ 할부 남은 원금 순서로 갚아요. 카드 사용액은 순자산에서 빚으로 차감돼요.</div>'
    + '</div>';
  return h;
}

/* ============ 🚗 v26 차량 할부 · 자동차 구매 현실화 1단계 ============ */
function autoLoanDefaults(){
  return {v:1, active:false, vehId:null, label:'', principal:0, remaining:0, monthly:0, apr:0, monthsTotal:12, monthsLeft:0, nextBillDay:0, missCount:0, totalPaid:0};
}
function autoLoanEligible(v){ return !!v && !v.gemOnly && v.id !== 'scooter' && v.price > 0; }   // 현금 구매 탈것(바이크·슈퍼카·헬기)만 · 다이아 전용/무료 스쿠터 제외
function autoLoanApr(sc){                          // 신용 연동 금리: 700↑ 4.5% / 500~699 5.0% / 500↓ 9.0%
  sc = (sc == null ? creditScore() : sc);
  const L = D.vehicleLoan;
  if(sc >= L.goodTier) return L.goodApr;
  if(sc < L.badTier) return L.badApr;
  return L.baseApr;
}
function autoLoanMonthly(principal, apr, months){    // 원리금 균등 상환 · 100원 단위 반올림 (마지막 회차는 잔액 전액 정산 → 합계 불일치 0)
  principal = Math.max(0, Math.round(Number(principal) || 0));
  months = Math.max(1, Math.round(Number(months) || D.vehicleLoan.months));
  if(principal <= 0) return 0;
  const r = (Number(apr) || 0) / 12;
  if(r <= 0) return Math.max(100, Math.round((principal / months) / 100) * 100);
  const f = Math.pow(1 + r, months);
  return Math.max(100, Math.round((principal * r * f / (f - 1)) / 100) * 100);
}
function autoLoanSchedule(principal, apr, months){   // 회차별 상환표 시뮬 — 마지막 회차는 잔액 + 이자 전액 정산(반올림 잔차 0)
  principal = Math.max(0, Math.round(Number(principal) || 0));
  months = Math.max(1, Math.round(Number(months) || D.vehicleLoan.months));
  const monthly = autoLoanMonthly(principal, apr, months), r = (Number(apr) || 0) / 12;
  let bal = principal, totalPay = 0, totalInterest = 0, lastDue = 0;
  for(let i = 1; i <= months; i++){
    const interest = Math.round(bal * r);
    const due = (i === months) ? (bal + interest) : Math.min(monthly, bal + interest);
    const pp = Math.max(0, due - interest);
    bal = Math.max(0, bal - pp);
    totalPay += due; totalInterest += interest; lastDue = due;
  }
  return {monthly:monthly, lastDue:lastDue, totalPay:totalPay, totalInterest:totalInterest, finalBalance:bal};
}
function autoLoanQuote(v, months, sc){              // 견적: 선수금 20% · 원금 · 월 납입액 · 금리 · 총 이자 · 마지막 회차
  if(typeof v === 'string') v = vehById(v);
  if(!v) return null;
  const L = D.vehicleLoan;
  months = (L.monthOptions.indexOf(Number(months)) >= 0) ? Number(months) : L.months;
  const price = Math.max(0, Math.round(v.price || 0));
  const down = Math.round(price * L.downRate);
  const principal = price - down;
  const apr = autoLoanApr(sc);
  const sch = autoLoanSchedule(principal, apr, months);
  return {vehId:v.id, name:v.name, icon:v.icon, price:price, months:months, apr:apr, down:down, principal:principal,
    monthly:sch.monthly, lastDue:sch.lastDue, totalPay:sch.totalPay, totalInterest:sch.totalInterest};
}
function autoLoanDueParts(AL){                      // 이번 회차: 납입액 · 이자 · 원금 상환분 (마지막 회차는 잔액 + 이자 전액)
  if(!AL || !AL.active) return {due:0, interest:0, principalPart:0};
  const r = (AL.apr || 0) / 12, bal = Math.max(0, Math.round(AL.remaining || 0));
  const interest = Math.round(bal * r);
  if(AL.monthsLeft <= 1) return {due: bal + interest, interest: interest, principalPart: bal};
  const due = Math.min(Math.round(AL.monthly), bal + interest);
  return {due: due, interest: interest, principalPart: Math.max(0, Math.min(bal, due - interest))};
}
function autoLoanNextDue(AL){ return autoLoanDueParts(AL).due; }
function autoLoanRemainingInterest(AL){             // 남은 회차 이자 합계(현재 월 납입액 그대로 시뮬)
  if(!AL || !AL.active) return 0;
  const r = (AL.apr || 0) / 12; let bal = Math.max(0, AL.remaining || 0), tot = 0;
  const n = Math.max(1, AL.monthsLeft || 1);
  for(let i = 1; i <= n; i++){
    const it = Math.round(bal * r); tot += it;
    const due = (i === n) ? (bal + it) : Math.min(AL.monthly, bal + it);
    bal = Math.max(0, bal - Math.max(0, due - it));
  }
  return tot;
}
function autoLoanInfo(){
  const AL = G.autoloan || autoLoanDefaults();
  return {active:!!AL.active, vehId:AL.vehId, label:AL.label || '', remaining:AL.remaining || 0, monthly:AL.monthly || 0,
    monthsLeft:AL.monthsLeft || 0, missCount:AL.missCount || 0, nextBillDay:AL.nextBillDay || 0};
}
/* 할부 구매 — 선수금 20% 즉시 현금 결제 · 동시 진행 1건(maxLoans) · 승인 즉시 내 차고·탑승 */
function buyVehicleLoan(vehId, months){
  const v = (typeof vehId === 'string') ? vehById(vehId) : vehId;
  if(!v || !autoLoanEligible(v)){ toast('🏦 이 탈것은 할부 구매 대상이 아니에요', 'warn', 2200); SR.Audio.sfx('err'); return false; }
  if(G.vehicles.includes(v.id)){ toast('🚗 이미 보유한 탈것이에요', null, 1800); return false; }
  const AL = G.autoloan || (G.autoloan = autoLoanDefaults());
  if(AL.active){
    toast('🏦 이미 진행 중인 차 할부 1건 — <b>' + AL.label + '</b> 잔액 ' + U.won(AL.remaining) + '<br><small>동시 할부 ' + D.vehicleLoan.maxLoans + '건 제한 · 중도 완납 후 다시 시도하세요</small>', 'warn', 3000);
    SR.Audio.sfx('err'); return false;
  }
  const q = autoLoanQuote(v, months);
  if(!q) return false;
  if(G.cash < q.down){
    toast('💸 선수금이 부족해요 · ' + U.won(q.down - G.cash) + ' 부족<br><small>선수금 20% = ' + U.won(q.down) + ' / 보유 ' + U.won(G.cash) + '</small>', 'warn', 2800);
    SR.Audio.sfx('err'); return false;
  }
  const nextBill = G.day + D.vehicleLoan.cycleDays;
  G.cash -= q.down;
  G.autoloan = {v:1, active:true, vehId:v.id, label:v.name, principal:q.principal, remaining:q.principal,
    monthly:q.monthly, apr:q.apr, monthsTotal:q.months, monthsLeft:q.months, nextBillDay:nextBill, missCount:0, totalPaid:0};
  G.vehicles.push(v.id); G.vehicle = v.id;
  carAcquire(v.id);                                // 🚗 v27 취득일 기록 — 감가·자동차세 시작
  if(G.trial && G.trial.id === v.id) G.trial = null;
  renderTrialBar(); refreshLooks(); syncVehicleVisual(); saveProfile(); updateHUD();
  SR.Audio.sfx('buy'); SR.Audio.sfx('cash'); haptic(20);
  toast('🏦🚗 <b>' + v.name + '</b> 할부 구매 완료!<br><small>선수금 ' + U.won(q.down) + ' · 월 ' + U.won(q.monthly) + ' × ' + q.months + '회 · 연 ' + (q.apr * 100).toFixed(1) + '% · 총 이자 ' + U.won(q.totalInterest) + ' · 첫 결제일 Day ' + nextBill + '</small>', 'gold', 4400);
  if(G.mode === 'drive'){ G.speed = 0; G.alt = 0; G.vSpeed = 0; }
  if(G.sheetId === 'dealer') openDealer();
  try { checkMilestones(); } catch(e){}
  return true;
}
/* 차 할부 결제일 정산 — settleLedgerDay의 ① 생활비 → ② 카드 청구서 → ③ 차 할부 순서에서 호출.
   ■ 단일 회계 규칙(이중 차감 금지): 할부 상환은 '현금 → 할부 부채' 상환(현금 유출)일 뿐 cost/cashDue에 넣지 않는다(선수금도 자산 구매 대금 — cost 아님).
   현금 충분 → due 전액 출금 · 이자 먼저 · 나머지 원금 차감 · monthsLeft-- · 마지막 회차 잔액 전액 정산.
   현금 부족 → 가능한 만큼 출금(이자 먼저) · missCount++ · delinquencies++ · 신용 −25 · 경고. missCount >= 3 → 차량 압류/회수(소유 제거 · 스쿠터 복귀 · 대출 종료). */
function autoLoanSettle(newDay){
  const AL = G.autoloan; if(!AL || !AL.active) return null;
  const out = {due:0, paid:0, interest:0, principalPaid:0, missed:false, missCount:AL.missCount || 0, repo:false, completed:false,
    label:AL.label || '', vehId:AL.vehId || null, left:Math.round(AL.remaining || 0), nextBillDay:AL.nextBillDay || 0, cycles:0};
  while(newDay >= AL.nextBillDay){
    const part = autoLoanDueParts(AL);
    const paid = Math.min(Math.max(0, Math.floor(G.cash)), part.due);
    G.cash -= paid;
    const intPaid = Math.min(paid, part.interest);
    const prinPaid = Math.max(0, Math.min(part.principalPart, paid - intPaid));
    AL.remaining = Math.max(0, Math.round(AL.remaining - prinPaid));
    AL.totalPaid = Math.round((AL.totalPaid || 0) + paid);
    AL.monthsLeft = Math.max(0, AL.monthsLeft - 1);
    out.due += part.due; out.paid += paid; out.interest += part.interest; out.principalPaid += prinPaid; out.cycles++;
    if(paid < part.due){ AL.missCount = (AL.missCount || 0) + 1; out.missed = true; }
    if(AL.remaining > 0 && AL.monthsLeft <= 0) AL.monthsLeft = 1;   // 마지막 회차 미납 잔액은 다음 결제일에 재청구
    AL.nextBillDay += D.vehicleLoan.cycleDays;
    if(AL.remaining <= 0){ AL.remaining = 0; out.completed = true; break; }
    if(AL.missCount >= D.vehicleLoan.repoMiss){ out.repo = true; break; }
  }
  out.left = Math.round(AL.remaining || 0);
  out.missCount = AL.missCount || 0;
  out.nextBillDay = AL.nextBillDay;
  if(out.completed){
    const nm = AL.label, tot = AL.totalPaid;
    AL.active = false; AL.remaining = 0; AL.monthsLeft = 0; AL.missCount = 0;
    G.autoloan = autoLoanDefaults();
    if(G.started){
      toast('🎉🚗 <b>' + nm + '</b> 차 할부 완납! <small>총 납입 ' + U.won(tot) + ' · 내 차가 완전히 내 것이 됐어요</small>', 'gold', 3600);
      SR.Audio.sfx('complete'); haptic(25);
    }
  } else if(out.repo){
    autoLoanRepossess(out);
  }
  return out;
}
/* 3회 연체 → 차량 압류/회수: 소유 회수 · 스쿠터 복귀 · 대출 종료 · 기록(out 반환 → 가계부 rec) */
function autoLoanRepossess(out){
  const AL = G.autoloan; if(!AL || !AL.active) return out;
  const vid = AL.vehId, v = vehById(vid), nm = AL.label || (v ? v.name : '차량');
  out.repo = true; out.repoVehId = vid; out.repoLabel = nm; out.left = Math.round(AL.remaining || 0);
  const i = G.vehicles.indexOf(vid);
  if(i >= 0) G.vehicles.splice(i, 1);
  carRelease(vid);                                 // 🚗 v27 압류 회수 — 취득일 삭제(재구매 시 새 감가 시작)
  if(G.trial && G.trial.id === vid) G.trial = null;
  if(G.vehicle === vid) G.vehicle = 'scooter';
  if(G.vehicles.indexOf('scooter') < 0) G.vehicles.unshift('scooter');
  G.autoloan = autoLoanDefaults();
  out.afterVeh = G.vehicle; out.afterVehicles = G.vehicles.slice();
  if(G.mode === 'drive'){ G.speed = 0; G.alt = 0; G.vSpeed = 0; }
  try { renderTrialBar(); refreshLooks(); syncVehicleVisual(); } catch(e){}
  if(G.started){
    toast('🚗💥 <b>' + nm + '</b> 차량 압류!<br><small>차 할부 ' + D.vehicleLoan.repoMiss + '회 연체 — 차량이 회수되고 스쿠터로 복귀했어요 · 남은 잔액 ' + U.won(out.left) + ' 탕감 · 대출 종료</small>', 'warn', 4800);
    SR.Audio.sfx('err'); haptic(40);
  }
  return out;
}
function autoLoanPrepayAll(){                       // 중도 완납 — 잔액 전액 상환 · 남은 기간 이자 면제 · 현금 부족 가드
  const AL = G.autoloan; if(!AL || !AL.active){ toast('🚗 완납할 차 할부가 없어요', null, 1800); return 0; }
  const amt = Math.round(AL.remaining || 0);
  if(amt <= 0) return 0;
  if(G.cash < amt){ toast('💸 중도 완납 현금이 부족해요 · ' + U.won(amt - G.cash) + ' 부족 <small>잔액 ' + U.won(amt) + ' / 보유 ' + U.won(G.cash) + '</small>', 'warn', 2600); SR.Audio.sfx('err'); return 0; }
  const nm = AL.label || '차량';
  G.cash -= amt;
  AL.totalPaid = Math.round((AL.totalPaid || 0) + amt);
  AL.remaining = 0; AL.monthsLeft = 0; AL.missCount = 0; AL.active = false;
  G.autoloan = autoLoanDefaults();
  toast('🚗🏦 <b>' + nm + '</b> 차 할부 중도 완납! <small>' + U.won(amt) + ' 상환 · 남은 기간 이자 면제</small>', 'gold', 3400);
  SR.Audio.sfx('complete'); haptic(20);
  saveProfile(); updateHUD(); refreshSavingsSheet();
  try { checkMilestones(); } catch(e){}
  return amt;
}
/* 🚗 차량 할부 현황 — 예적금 탭 하단(신용카드 아래) · 중도 완납 버튼 */
function autoLoanHtml(){
  const AL = G.autoloan || autoLoanDefaults(), L = D.vehicleLoan, won = U.won;
  let h = '<div class="sec-title">🚗 차량 할부 현황</div>';
  if(!AL.active){
    h += '<div class="al-card off"><div class="al-off-tx">진행 중인 차 할부 없음</div>'
      + '<div class="al-sub">Y 모터스 전시장에서 현금 구매 옆 <b>🏦 할부 구매 (선수금 20%)</b> — 신용 연동 연 ' + (L.goodApr * 100).toFixed(1) + '~' + (L.badApr * 100).toFixed(1) + '% · ' + L.monthOptions.join('/') + '개월 원리금 균등 상환 · 동시 ' + L.maxLoans + '건</div></div>';
    return h;
  }
  const v = vehById(AL.vehId), title = AL.label || (v ? v.name : '차량');
  const pct = AL.principal > 0 ? clamp(Math.round((AL.principal - AL.remaining) / AL.principal * 100), 0, 100) : 0;
  const dleft = Math.max(0, (AL.nextBillDay || 0) - G.day);
  const part = autoLoanDueParts(AL);
  const paidInt = Math.max(0, Math.round((AL.totalPaid || 0) - (AL.principal - AL.remaining)));
  const restInt = autoLoanRemainingInterest(AL);
  const vq = (v && carEligible(v)) ? resaleQuote(v.id) : null;   // 🚗 v27 현재 중고 시세·감가·순차량가치(시세 − 잔액)
  const vNetTxt = vq ? ((vq.net > 0 ? '+' : vq.net < 0 ? '−' : '') + won(Math.abs(vq.net))) : '';
  h += '<div class="al-card' + (AL.missCount ? ' warn' : '') + '">'
    + '<div class="al-top"><span class="al-ic">' + (v ? v.icon : '🚗') + '</span><b>' + title + '</b><em>연 ' + (AL.apr * 100).toFixed(1) + '% · ' + AL.monthsTotal + '개월</em></div>'
    + '<div class="al-bal"><b>−' + won(AL.remaining) + '</b><small>/ 원금 ' + won(AL.principal) + ' · ' + AL.monthsLeft + '회 남음</small></div>'
    + '<div class="al-bar"><i style="width:' + pct + '%"></i></div>'
    + '<div class="al-grid">'
      + '<span>다음 결제일 <b>Day ' + AL.nextBillDay + ' (D-' + dleft + ')</b></span>'
      + '<span>월 납입액 <b>' + won(AL.monthly) + '</b></span>'
      + '<span>이번 회차 <b>' + won(part.due) + '</b> <small>(이자 ' + won(part.interest) + ')</small></span>'
      + '<span>지금까지 납입 <b>' + won(AL.totalPaid || 0) + '</b> <small>· 이자 ' + won(paidInt) + '</small></span>'
      + '<span>남은 이자 <b>' + won(restInt) + '</b></span>'
      + '<span>연체 <b' + (AL.missCount ? ' class="bad"' : '') + '>' + (AL.missCount || 0) + '/' + L.repoMiss + '회</b></span>'
    + '</div>'
    + (AL.missCount ? '<div class="al-warn">⚠️ 연체가 쌓였어요 — ' + L.repoMiss + '회 연체 시 차량 압류·회수(소유 상실 · 스쿠터 복귀) · 연체 1회마다 신용 −' + L.penalty + '</div>'
                    : '<div class="al-sub">결제일마다 정산 순서 ① 생활비 → ② 카드 청구서 → ③ 차 할부 순서로 자동 출금 · 연체 1회 신용 −' + L.penalty + ' · ' + L.repoMiss + '회 연체 시 차량 압류</div>')
    + (vq ? '<div class="al-car' + (vq.net < 0 ? ' neg' : '') + '">'
        + '<div class="al-car-row"><span>🔁 현재 중고 시세 <b>' + won(vq.value) + '</b></span><em>감가 −' + vq.depPct + '% · ' + vq.months + '개월</em></div>'
        + '<div class="al-car-row"><span>순차량가치 (시세 − 잔액)</span><b class="' + (vq.net < 0 ? 'bad' : '') + '">' + vNetTxt + '</b>' + (vq.net < 0 ? ' <span class="al-neg">⚠️ 역마진</span>' : '') + '</div>'
        + '<div class="al-car-sub">' + (vq.net < 0 ? '시세가 할부 잔액보다 ' + won(vq.shortfall) + ' 낮아요 — 지금 팔면 역마진(깡통차량)' : '시세가 잔액보다 ' + won(Math.max(0, vq.net)) + ' 높아요 — 팔면 차액을 돌려받아요') + '</div>'
      + '</div>' : '')
    + '<div class="al-ops"><button class="al-pay" type="button" data-al-pay="all"' + ((AL.remaining <= 0 || G.cash < AL.remaining) ? ' disabled' : '') + '>'
      + (G.cash >= AL.remaining ? '🚗 중도 완납 · ' + won(AL.remaining) : '🚗 중도 완납 불가 · ' + won(Math.max(0, G.cash)) + ' / ' + won(AL.remaining) + ' 부족') + '</button></div>'
    + '<div class="al-note">중도 완납은 남은 원금 전액을 한 번에 갚아요(남은 기간 이자 면제 · 남은 잔액이 현금보다 많으면 버튼 잠금). 할부 상환은 비용이 아니라 빚 갚기라 가계부 비용에 안 잡히고 순자산의 <b>차 할부 −' + won(AL.remaining) + '</b>으로 반영돼요.</div>'
    + '</div>';
  return h;
}

/* ============ 🚗 v27 자동차세 · 감가 · 중고차 시세 (차량 자산화 1단계) ============ */
function carLifeDefaults(){
  const day = (typeof G.day === 'number' && isFinite(G.day)) ? G.day : 0;
  return {v:1, acquiredDay:{}, nextTaxDay:day + D.carLife.taxCycleDays, lastTaxPaid:0, totalSold:0};
}
function carEligible(v){ return !!v && !v.gemOnly && D.carLife.eligible.indexOf(v.id) >= 0; }   // bike·super·heli만 — 무료 스쿠터·다이아 한정판 제외
function carOwnedEligible(){ return D.carLife.eligible.filter(id => G.vehicles.indexOf(id) >= 0); }
function carMonthsOwned(vehId){
  const CL = G.carLife, acq = (CL && CL.acquiredDay && CL.acquiredDay[vehId] != null) ? CL.acquiredDay[vehId] : G.day;
  return Math.max(0, Math.floor((G.day - acq) / D.carLife.depEveryDays));
}
function carValueOn(vehId, day){                 // 30일마다 −12% 복리 감가 · 하한 차값의 20% · round100
  const v = vehById(vehId); if(!carEligible(v)) return 0;
  const CL = G.carLife, acq = (CL && CL.acquiredDay && CL.acquiredDay[vehId] != null) ? CL.acquiredDay[vehId] : G.day;
  const m = Math.max(0, Math.floor((day - acq) / D.carLife.depEveryDays));
  const raw = r100(v.price * Math.pow(1 - D.carLife.depRate, m)), floor = r100(v.price * D.carLife.minRatio);
  return Math.max(floor, raw);
}
function carValue(vehId){ return carValueOn(vehId, G.day); }
function carDepPct(vehId){ const v = vehById(vehId); if(!carEligible(v)) return 0; return Math.round((1 - carValue(vehId) / v.price) * 100); }
function vehicleValue(){ let s = 0; for(const id of D.carLife.eligible) if(G.vehicles.indexOf(id) >= 0) s += carValue(id); return s; }
function carTaxDue(){ let s = 0; for(const id of carOwnedEligible()) s += (D.carLife.tax[id] || 0); return s; }
function vehicleInsTopId(){ let best = null; for(const id of carOwnedEligible()) if(!best || (D.carLife.tierRank[id] || 0) > (D.carLife.tierRank[best] || 0)) best = id; return best; }
function vehicleInsDaily(){ const id = vehicleInsTopId(); return id ? (D.carLife.insDaily[id] || 0) : 0; }   // 소유 최고 등급 1대만 적용(이중 부과 금지)
function carAcquire(vehId){                      // 구매(현금/할부) 시 취득일 기록 · 첫 차면 취득일 기준 6개월 뒤 첫 자동차세
  const v = vehById(vehId); if(!carEligible(v)) return;
  const CL = G.carLife || (G.carLife = carLifeDefaults());
  const others = D.carLife.eligible.filter(id => id !== vehId && G.vehicles.indexOf(id) >= 0);
  CL.acquiredDay[vehId] = G.day;
  if(!others.length || !(CL.nextTaxDay > G.day)) CL.nextTaxDay = G.day + D.carLife.taxCycleDays;
}
function carRelease(vehId){ if(G.carLife && G.carLife.acquiredDay) delete G.carLife.acquiredDay[vehId]; }
function resaleQuote(vehId){                      // 중고차 매각 견적 — 시세 · 감가율 · 할부 잔액 우선 상환 · 차액/부족분
  const v = vehById(vehId);
  if(!v || !carEligible(v) || G.vehicles.indexOf(vehId) < 0) return null;
  const value = carValue(vehId), months = carMonthsOwned(vehId), depPct = carDepPct(vehId);
  const AL = G.autoloan;
  const hasLoan = !!(AL && AL.active && AL.vehId === vehId);
  const loanRem = hasLoan ? Math.round(AL.remaining || 0) : 0;
  const net = value - loanRem;                    // +면 차액 지급 · −면 현금에서 부족분 차감
  const payout = Math.max(0, net), shortfall = Math.max(0, -net);
  const cashNow = Math.max(0, Math.floor(G.cash));
  const canSell = !hasLoan || shortfall === 0 || cashNow >= shortfall;
  const reason = (hasLoan && shortfall > 0 && cashNow < shortfall)
    ? ('역마진 — 시세 ' + U.won(value) + ' < 할부 잔액 ' + U.won(loanRem) + ' · 부족분 ' + U.won(shortfall) + ' 중 ' + U.won(shortfall - cashNow) + ' 부족 (현금 ' + U.won(cashNow) + ')')
    : '';
  return {vehId:vehId, name:v.name, icon:v.icon, price:v.price, value:value, months:months, depPct:depPct,
    hasLoan:hasLoan, loanRem:loanRem, net:net, payout:payout, shortfall:shortfall, canSell:canSell, reason:reason};
}
/* 🔁 내 차고 카드 — 현재 시세 · 감가율 · 매각 예상 수령액 + 44px 매각 버튼(2단계 인라인 확인) */
function resaleHtml(v){
  if(!carEligible(v) || G.vehicles.indexOf(v.id) < 0) return '';
  const q = resaleQuote(v.id); if(!q) return '';
  const armed = G.resaleArm === v.id, won = U.won;
  const netTxt = q.net < 0 ? '−' + won(q.shortfall) : '+' + won(q.payout);
  return '<div class="rs-box' + (q.canSell ? '' : ' off') + '">'
    + '<div class="rs-top"><span>🔁 중고 시세 <b>' + won(q.value) + '</b></span><em class="rs-dep">감가 −' + q.depPct + '% · ' + q.months + '개월</em></div>'
    + '<div class="rs-net"><span>' + (q.hasLoan ? (q.net >= 0 ? '매각 예상 수령액 (할부 상환 후 차액)' : '매각 시 부족분 (현금에서 차감)') : '매각 예상 수령액') + '</span><b class="' + (q.net < 0 ? 'neg' : '') + '">' + netTxt + '</b></div>'
    + (q.hasLoan
        ? '<div class="rs-sub">🏦 할부 잔액 ' + won(q.loanRem) + ' 우선 상환 → ' + (q.net >= 0 ? '차액 ' + won(q.net) + ' 지급 · 할부 종료' : '부족분 ' + won(q.shortfall) + ' 현금 차감 · 할부 종료') + '</div>'
        : '<div class="rs-sub">할부 없음 — 시세 전액 입금 · 매각 후 스쿠터로 복귀</div>')
    + (q.hasLoan && q.net < 0 ? '<div class="rs-why">⚠️ ' + (q.canSell ? ('역마진(깡통차량) — 시세 ' + won(q.value) + ' < 할부 잔액 ' + won(q.loanRem) + ' · 현금에서 부족분 ' + won(q.shortfall) + ' 차감하면 상환 완료') : q.reason) + '</div>' : '')
    + '<button class="btn sm rs-btn ' + (armed ? 'buy' : 'ghost') + '" type="button" data-veh-sell="' + v.id + '"' + (q.canSell ? '' : ' disabled') + '>'
      + (armed ? '⚠️ 정말 매각할까요? ' + netTxt : '🔁 중고차 매각 · ' + netTxt) + '</button>'
    + '</div>';
}
function refreshGarageSheet(){
  const b = $('sheetBody'); const st = b ? b.scrollTop : 0;
  if(G.sheetId === 'dealer') openDealer('show');
  else if(G.sheetId === 'inventory') openInventory('garage');
  if(b) b.scrollTop = st;
}
/* 🔁 중고차 매각 — 무할부: 시세 입금 · 할부: 잔액 우선 상환 후 차액 지급 · 역마진: 부족분 현금 차감 가능할 때만 상환 완료 */
function sellVehicle(vehId){
  const q = resaleQuote(vehId);
  if(!q){ toast('🔁 매각할 수 있는 차량이 아니에요', null, 1800); return false; }
  if(!q.canSell){ toast('🔁 매각 불가 — <b>' + q.name + '</b><br><small>' + q.reason + '</small>', 'warn', 3200); SR.Audio.sfx('err'); return false; }
  const CL = G.carLife || (G.carLife = carLifeDefaults());
  let cashDelta = 0, loanTxt = '';
  if(q.hasLoan){
    if(q.net >= 0){ cashDelta = q.net; loanTxt = '할부 잔액 ' + U.won(q.loanRem) + ' 상환 후 차액 ' + U.won(q.net) + ' 입금 · 할부 종료'; }
    else { cashDelta = -q.shortfall; loanTxt = '할부 잔액 ' + U.won(q.loanRem) + ' 상환 — 시세 ' + U.won(q.value) + ' 부족분 ' + U.won(q.shortfall) + ' 현금 차감 · 할부 종료'; }
    G.autoloan = autoLoanDefaults();
  } else { cashDelta = q.value; loanTxt = '시세 ' + U.won(q.value) + ' 입금'; }
  G.cash = Math.max(0, Math.round(G.cash + cashDelta));
  const i = G.vehicles.indexOf(vehId); if(i >= 0) G.vehicles.splice(i, 1);
  if(G.vehicles.indexOf('scooter') < 0) G.vehicles.unshift('scooter');
  if(G.trial && G.trial.id === vehId) G.trial = null;
  const wasActive = (G.vehicle === vehId);
  if(wasActive) G.vehicle = 'scooter';
  if(wasActive && G.mode === 'drive'){ G.speed = 0; G.alt = 0; G.vSpeed = 0; }
  delete CL.acquiredDay[vehId];
  CL.totalSold = Math.round((CL.totalSold || 0) + q.value);
  G.resaleArm = null;
  try { renderTrialBar(); refreshLooks(); syncVehicleVisual(); } catch(e){}
  saveProfile(); updateHUD();
  SR.Audio.sfx('cash'); haptic(25);
  toast('🔁 <b>' + q.name + '</b> 중고차 매각 완료!<br><small>' + loanTxt + (wasActive ? ' · 스쿠터로 복귀' : '') + '</small>', 'gold', 3600);
  if(G.sheetId === 'dealer') openDealer('show');
  else if(G.sheetId === 'inventory') openInventory('garage');
  else if(G.sheetId === 'stocks' && G.stocksTab === 'savings') renderStocks();
  try { if(typeof checkMilestones === 'function') checkMilestones(); } catch(e){}
  return true;
}

/* ============ 🧾 v28 프리랜서 배달 라이더 세금 · 건강보험 ============
   "벌 때는 3.3% 떼이고, 한 달 뒤 지역건보 날아오고, 5월엔 종합소득세 고지서 날아온다" */
function taxLifeDefaults(){
  const day = (typeof G.day === 'number' && isFinite(G.day)) ? G.day : 0;
  return {v:1, withheldYtd:0, grossYtd:0, monthGross:0,
    nextNhiDay:day + D.taxLife.nhi.cycleDays, nextTaxDay:day + D.taxLife.incomeTax.cycleDays,
    unpaidNhi:0, unpaidTax:0, unpaidProp:0, totalRefunded:0, totalTaxPaid:0};
}
function taxOf(){ return G.taxLife || (G.taxLife = taxLifeDefaults()); }
function taxWithhold(basePay){ return r100(Math.max(0, Number(basePay) || 0) * D.taxLife.withholdRate); }   // 3.3% · round100
function taxNetAssets(){ const n = netWorthParts(); return Math.max(0, Math.round((n.deposits || 0) + (n.homeEquity || 0) + (n.vehicleValue || 0))); }
function nhiAmount(monthlyIncome, netAssets){     // 지역가입자 건강보험료 = round100(clamp(min, max, base + 월소득×3.5% + 재산×0.05%))
  const N = D.taxLife.nhi;
  monthlyIncome = Math.max(0, Number(monthlyIncome) || 0);
  netAssets = Math.max(0, Number(netAssets) || 0);
  return r100(clamp(N.base + monthlyIncome * N.incomeRate + netAssets * N.assetRate, N.min, N.max));
}
function nhiPreview(){ const TL = taxOf(), na = taxNetAssets(); return {amount:nhiAmount(TL.monthGross, na), monthGross:TL.monthGross || 0, netAssets:na, dueDay:TL.nextNhiDay, dLeft:Math.max(0, (TL.nextNhiDay || 0) - G.day)}; }
function incomeTaxGross(ytdIncome){               // 간이 누진세율 — 과세표준 = 연 수수료 × 50%(경비율 50%) · 6% / 15% 누진
  const T = D.taxLife.incomeTax;
  const taxable = Math.max(0, Number(ytdIncome) || 0) * T.expenseRate;
  if(taxable <= 0) return 0;
  const low = T.bracket * T.rateLow;              // 14,000,000 × 6% = ₩840,000
  return r100(taxable <= T.bracket ? taxable * T.rateLow : low + (taxable - T.bracket) * T.rateHigh);
}
function incomeTaxPreview(){                      // 예상 종합소득세 정산 = 산출세액 − 기납부 원천징수(3.3%) → −면 환급 · +면 추가 납부
  const TL = taxOf(), T = D.taxLife.incomeTax;
  const taxable = Math.round((TL.grossYtd || 0) * T.expenseRate);
  const gross = incomeTaxGross(TL.grossYtd || 0), withheld = Math.round(TL.withheldYtd || 0);
  const settle = gross - withheld;
  return {taxable:taxable, gross:gross, withheld:withheld, settle:settle, refund:Math.max(0, -settle), due:Math.max(0, settle),
    dueDay:TL.nextTaxDay, dLeft:Math.max(0, (TL.nextTaxDay || 0) - G.day)};
}
function unpaidTaxDebt(){ const TL = G.taxLife; return TL ? Math.round((TL.unpaidNhi || 0) + (TL.unpaidTax || 0) + (TL.unpaidProp || 0)) : 0; }
/* 배달 완료 3.3% 원천징수 — 팁 제외 배달 수수료에서 떼서 기납부 세액으로 누적 (YTD · 이번 달 · 오늘 영수증 today.withheld) */
function taxWithholdDelivery(feePay){
  const TL = taxOf();
  feePay = Math.max(0, Math.round(feePay || 0));
  const w = taxWithhold(feePay);
  TL.grossYtd = Math.round((TL.grossYtd || 0) + feePay);
  TL.monthGross = Math.round((TL.monthGross || 0) + feePay);
  TL.withheldYtd = Math.round((TL.withheldYtd || 0) + w);
  const L = G.ledger; if(L && L.today) L.today.withheld = (L.today.withheld || 0) + w;
  return w;
}
/* 🏥 지역 건강보험료 정산 — settleLedgerDay ② 순서(생활비 → 지역건보 → 카드 → 차 할부 → 종소세).
   newDay >= nextNhiDay → 30일 주기로 1회 부과 · 이번 달 소득(monthGross) 확정 후 0으로 리셋 · 미납 이월분 합산 · 부족분 unpaidNhi 이월 */
function nhiSettle(newDay){
  const TL = taxOf(), N = D.taxLife.nhi;
  if(!(newDay >= TL.nextNhiDay)) return null;
  const amt = nhiAmount(TL.monthGross, taxNetAssets());
  const carryFrom = Math.round(TL.unpaidNhi || 0);
  const due = amt + carryFrom;
  const paid = Math.min(Math.max(0, Math.floor(G.cash)), due);
  G.cash -= paid;
  TL.unpaidNhi = due - paid;
  const missed = TL.unpaidNhi > 0;
  TL.monthGross = 0;                               // 이번 달 소득 확정 → 다음 달은 0부터 다시 누적
  while(TL.nextNhiDay <= newDay) TL.nextNhiDay += N.cycleDays;   // 큰 날짜 점프에도 1회만 부과(소급 다회 없음)
  return {amount:amt, carryFrom:carryFrom, due:due, paid:paid, unpaid:TL.unpaidNhi, missed:missed, nextNhiDay:TL.nextNhiDay};
}
/* 🧾 종합소득세 정산 — 365일(연 1회) 주기 · 산출세액 − 기납부 3.3% 원천징수 = 정산액
   < 0 → 환급 즉시 입금(+골드 토스트) / > 0 → 추가 납부(현금 출금 · 부족 시 unpaidTax 이월) · 정산 후 과세 연도 초기화 */
function incomeTaxSettle(newDay){
  const TL = taxOf(), T = D.taxLife.incomeTax;
  if(!(newDay >= TL.nextTaxDay)) return null;
  const gross = incomeTaxGross(TL.grossYtd || 0), withheld = Math.round(TL.withheldYtd || 0);
  const settle = gross - withheld;
  const out = {day:newDay, gross:gross, withheld:withheld, settle:settle, paid:0, refund:0, unpaid:0, missed:false, nextTaxDay:TL.nextTaxDay};
  if(settle < 0){
    out.refund = -settle;
    G.cash += out.refund;
    TL.totalRefunded = Math.round((TL.totalRefunded || 0) + out.refund);
    if(G.started) toast('💰 <b>종합소득세 환급</b> +' + U.won(out.refund) + '<br><small>산출세액 ' + U.won(gross) + ' − 기납부 원천징수 ' + U.won(withheld) + ' = 환급 · 5월 종합소득세 신고 완료</small>', 'gold', 4400);
    if(G.started){ SR.Audio.sfx('complete'); haptic(30); }
  } else if(settle > 0){
    const due = settle + Math.round(TL.unpaidTax || 0);
    const paid = Math.min(Math.max(0, Math.floor(G.cash)), due);
    G.cash -= paid;
    TL.totalTaxPaid = Math.round((TL.totalTaxPaid || 0) + paid);
    TL.unpaidTax = due - paid;
    out.paid = paid; out.unpaid = TL.unpaidTax; out.missed = TL.unpaidTax > 0;
    if(G.started){
      if(out.missed) toast('🧾 <b>종합소득세 ' + U.won(due) + '</b> 납부 · 현금 부족으로 ' + U.won(TL.unpaidTax) + ' 미납 이월 (신용 −' + T.penalty + ')', 'warn', 4200);
      else { toast('🧾 <b>종합소득세 ' + U.won(paid) + ' 납부 완료</b><br><small>산출세액 ' + U.won(gross) + ' − 기납부 원천징수 ' + U.won(withheld) + ' = 추가 납부 ' + U.won(settle) + '</small>', 'gold', 4000); SR.Audio.sfx('cash'); }
    }
  } else if(G.started && gross > 0){
    toast('🧾 종합소득세 정산 완료 — 산출세액 = 기납부 원천징수 ' + U.won(withheld) + ' · 추가 납부·환급 없음', null, 3000);
  }
  while(TL.nextTaxDay <= newDay) TL.nextTaxDay += T.cycleDays;
  TL.grossYtd = 0; TL.withheldYtd = 0;             // 과세 연도 초기화 (기납부는 이번 정산에서 모두 공제됐다)
  out.nextTaxDay = TL.nextTaxDay;
  return out;
}
/* 🧾 미납금 납부 — 미납 건강보험 먼저 → 미납 종합소득세 → 미납 재산세 (현금 가능한 만큼 · 순자산 불변: 현금↓ 빚↓) */
function payUnpaidTax(){
  const TL = G.taxLife; if(!TL) return 0;
  const debt = unpaidTaxDebt();
  if(debt <= 0){ toast('🧾 납부할 미납 세금·건보가 없어요', null, 1800); return 0; }
  const amt = Math.min(Math.max(0, Math.floor(G.cash)), debt);
  if(amt <= 0){ toast('💸 납부할 현금이 없어요', 'warn', 2200); SR.Audio.sfx('err'); return 0; }
  G.cash -= amt;
  let left = amt;
  const pay = v => { const t = Math.min(v, left); left -= t; return t; };
  const paidNhi = pay(TL.unpaidNhi || 0); TL.unpaidNhi = (TL.unpaidNhi || 0) - paidNhi;
  const paidTax = pay(TL.unpaidTax || 0); TL.unpaidTax = (TL.unpaidTax || 0) - paidTax;
  const paidProp = pay(TL.unpaidProp || 0); TL.unpaidProp = (TL.unpaidProp || 0) - paidProp;
  const remains = unpaidTaxDebt();
  toast('🧾 미납금 납부 ' + U.won(amt) + ' <small>건보 ' + U.won(paidNhi) + ' · 종소세 ' + U.won(paidTax) + ' · 재산세 ' + U.won(paidProp) + (remains > 0 ? ' · 남은 미납 ' + U.won(remains) : ' 완납') + '</small>', 'good', 2800);
  SR.Audio.sfx('cash'); haptic(15);
  saveProfile(); updateHUD(); refreshSavingsSheet();
  try { if(typeof checkMilestones === 'function') checkMilestones(); } catch(e){}
  return amt;
}
/* 🧾 세금 · 건강보험 현황 — 예적금 탭 하단(차량 할부 아래) */
function taxLifeHtml(){
  const TL = G.taxLife || taxLifeDefaults(), T = D.taxLife, won = U.won;
  const pv = incomeTaxPreview(), nv = nhiPreview();
  const unpaid = unpaidTaxDebt();
  const nightNhi = (G.day + 1 >= TL.nextNhiDay), nightTax = (G.day + 1 >= TL.nextTaxDay);
  let h = '<div class="sec-title">🧾 세금 · 건강보험 현황</div>';
  h += '<div class="tx-card' + (unpaid > 0 ? ' warn' : '') + '">'
    + '<div class="tx-top"><span class="tx-ic">🧾</span><b>프리랜서 3.3% · 지역건보 · 종합소득세</b></div>'
    + '<div class="tx-lines">'
      + '<span>기납부 3.3%<b>' + won(TL.withheldYtd || 0) + '</b></span>'
      + '<span>연 누적 수수료<b>' + won(TL.grossYtd || 0) + '</b></span>'
      + '<span>이번 달 소득<b>' + won(TL.monthGross || 0) + '</b></span>'
    + '</div>'
    + '<div class="tx-rows">'
      + '<div class="tx-row"><span>🏥 지역 건강보험료 (다음 납부)</span><b>' + won(nv.amount) + '</b></div>'
      + '<div class="tx-sub">' + (daySane(TL.nextNhiDay) ? '납부일 ' + dayDN(TL.nextNhiDay, nv.dLeft) + ' · ' : '') + T.nhi.cycleDays + '일마다(월 1회) · 기본 ' + won(T.nhi.base) + ' + 월소득 3.5% + 재산 0.05% (하한 ' + won(T.nhi.min) + ' · 상한 ' + won(T.nhi.max) + ')</div>'
      + (nightNhi ? '<div class="tx-warn">⏰ 오늘 자정 정산 때 지역 건강보험료 ' + won(nv.amount) + '도 자동 출금돼요 (생활비 다음 순서 · 카드 청구서 전)</div>' : '')
      + '<div class="tx-row"><span>🧾 종합소득세 ' + (pv.settle < 0 ? '예상 환급' : pv.settle > 0 ? '예상 추가 납부' : '예상 정산') + '</span><b class="' + (pv.settle < 0 ? 'good' : pv.settle > 0 ? 'bad' : '') + '">' + (pv.settle < 0 ? '+' + won(pv.refund) : won(pv.due)) + '</b></div>'
      + '<div class="tx-sub">' + (daySane(TL.nextTaxDay) ? '납부일 ' + dayDN(TL.nextTaxDay, pv.dLeft) + ' · ' : '') + T.incomeTax.cycleDays + '일마다(연 1회 · 5월) · 산출세액 ' + won(pv.gross) + ' (과세표준 ' + won(pv.taxable) + ' × 6%/15%) − 기납부 ' + won(pv.withheld) + '</div>'
      + (nightTax ? '<div class="tx-warn">⏰ 오늘 자정 정산 때 종합소득세 정산이 들어와요 (' + (pv.settle < 0 ? '환급 +' + won(pv.refund) : '추가 납부 ' + won(pv.due)) + ')</div>' : '')
    + '</div>'
    + '<div class="tx-unpaid">' + (unpaid > 0
        ? '<div class="tx-unpaid-top"><span>⚠️ 미납 세금·건보</span><b>' + won(unpaid) + '</b></div>'
          + '<div class="tx-sub">미납 건강보험 ' + won(TL.unpaidNhi || 0) + ' · 미납 종합소득세 ' + won(TL.unpaidTax || 0) + ' · 미납 재산세 ' + won(TL.unpaidProp || 0) + ' — 다음 고지에 합산되고 순자산에서 빚으로 차감돼요</div>'
        : '<div class="tx-none">✅ 미납 건강보험·종합소득세·재산세 없음</div>')
    + '<button class="tx-pay" type="button" data-tax-pay="all"' + ((unpaid <= 0 || G.cash <= 0) ? ' disabled' : '') + '>'
      + (unpaid <= 0 ? '납부할 미납금 없음' : (G.cash > 0 ? '🧾 미납금 납부 · ' + won(Math.min(G.cash, unpaid)) : '🧾 미납금 납부 불가 — 현금 0원')) + '</button>'
    + '</div>'
    + '<div class="tx-note">배달 완료 때 <b>팁 제외 배달 수수료의 3.3%</b>가 자동 원천징수돼요(소득세 3.0% + 지방소득세 0.3% · 기납부 세액으로 누적). 30일마다 <b>지역가입자 건강보험료</b>가 나가고(현금 부족 시 미납 이월 + 신용 −' + T.nhi.penalty + '), 365일마다 <b>종합소득세</b>를 정산해요 — 산출세액보다 원천징수가 많으면 <b>환급</b> 입금, 적으면 추가 납부(부족 시 미납 이월 + 신용 −' + T.incomeTax.penalty + ').</div>'
    + '</div>';
  return h;
}

/* ============ 🏠 v32 보유세(재산세) 1단계 ============
   "집을 사면 매년 재산세 고지서가 날아온다 — 자가 소유 주택만, 전세·월세는 0원"
   과세표준 = 현재 시세 × 공정시장가액비율(1주택 특례 0.45 · 다주택 0.60)
   본세 = 4구간 누진(6천만↓ 0.10% · 1.5억↓ 0.15% · 3억↓ 0.25% · 초과 0.40%) + 도시지역분 0.14% + 지방교육세(본세 20%)
   총합 = 본세 + 도시지역분 + 지방교육세 (round100) — 영수증과 차감 금액이 같은 1개 산식 · 365게임일마다 1회 부과 · sr3d.propertyTax v1 */
function propertyTaxDefaults(){
  const day = (typeof G.day === 'number' && isFinite(G.day)) ? G.day : 0;
  return {v:1, nextDueDay:day + D.propertyTax.cycleDays, lastPaid:0, totalPaid:0};
}
function propertyTaxOf(){ return G.propertyTax || (G.propertyTax = propertyTaxDefaults()); }
function propertyTaxOwnedIds(){ return Object.keys(G.housing || {}).filter(id => G.housing[id] && G.housing[id].stage === 'own'); }
function propertyTaxBase(taxable){                // 재산세 본세 — 간명 4구간 누진(직전 구간 세액 + 초과분 × 세율) · round100
  const P = D.propertyTax;
  taxable = Math.max(0, Number(taxable) || 0);
  if(taxable <= 0) return 0;
  let base = 0, prev = 0;
  for(const b of P.brackets){
    if(taxable <= b.max) return r100(base + (taxable - prev) * b.rate);
    base += (b.max - prev) * b.rate;
    prev = b.max;
  }
  return r100(base);
}
function propertyTaxQuote(homeId){                // 집 1채 보유세 견적 — 전세·월세·미보유 → null (보유세 0원)
  const rec = G.housing && G.housing[homeId];
  const hm = D.homes.find(x => x.id === homeId);
  const P = D.propertyTax;
  if(!rec || rec.stage !== 'own' || !hm || !hm.stages || !hm.stages.own) return null;
  const ownCount = propertyTaxOwnedIds().length;
  const single = ownCount <= 1;                        // 1주택 특례
  const fairRatio = single ? P.fairRatioSingle : P.fairRatio;
  const value = homeMarketValue(homeId);               // 과세 기준 = 현재 시세 (v30 시세 연동)
  const taxable = r100(value * fairRatio);             // 과세표준 = 현재 시세 × 공정시장가액비율
  const base = propertyTaxBase(taxable);               // 재산세 본세 (4구간 누진)
  const cityArea = r100(taxable * P.cityAreaRate);     // 도시지역분 0.14%
  const edu = r100(base * P.eduTaxRate);               // 지방교육세 = 본세 × 20%
  const total = base + cityArea + edu;                 // 총합 산식 1개 — 영수증·차감 동일 금액(이중 차감 0)
  return {id:homeId, name:hm.name, ic:hm.ic, value:value, ownCount:ownCount, single:single, fairRatio:fairRatio,
    taxable:taxable, base:base, cityArea:cityArea, edu:edu, total:total};
}
function propertyTaxPreview(){                    // 보유 자가 전체 합산 — 예상 연세액 · 다음 납부 D-N
  const PT = propertyTaxOf(), P = D.propertyTax;
  const ids = propertyTaxOwnedIds();
  const items = ids.map(id => propertyTaxQuote(id)).filter(Boolean);
  const sum = k => items.reduce((a, q) => a + (q[k] || 0), 0);
  const single = ids.length <= 1;
  return {items:items, count:items.length, single:single, fairRatio:(single ? P.fairRatioSingle : P.fairRatio),
    value:sum('value'), taxable:sum('taxable'), base:sum('base'), cityArea:sum('cityArea'), edu:sum('edu'), total:sum('total'),
    unpaid:Math.round((G.taxLife && G.taxLife.unpaidProp) || 0),
    dueDay:PT.nextDueDay, dLeft:Math.max(0, (PT.nextDueDay || 0) - G.day), cycleDays:P.cycleDays,
    lastPaid:PT.lastPaid || 0, totalPaid:PT.totalPaid || 0};
}
/* 🏠 재산세 정산 — settleLedgerDay ⑦ 순서(생활비 → 건보 → 카드 → 차 할부 → 종소세 → 주담대 → 재산세).
   365게임일마다 1회 부과 · 자가 소유 시에만 과세(전세·월세 0원) · 현금 차감 · 부족 시 unpaidProp 이월(기존 unpaidTaxDebt에 합산 · 신용 −10) */
function propertyTaxSettle(newDay){
  const PT = propertyTaxOf(), P = D.propertyTax, TL = taxOf();
  if(!(newDay >= PT.nextDueDay)) return null;
  const pv = propertyTaxPreview();
  const carryFrom = Math.round(TL.unpaidProp || 0);
  const due = pv.total + carryFrom;
  const out = {day:newDay, amount:pv.total, taxable:pv.taxable, base:pv.base, cityArea:pv.cityArea, edu:pv.edu,
    carryFrom:carryFrom, due:due, paid:0, unpaid:0, missed:false, homes:pv.count, single:pv.single, nextDueDay:PT.nextDueDay};
  if(due > 0){
    const paid = Math.min(Math.max(0, Math.floor(G.cash)), due);
    G.cash -= paid;
    TL.unpaidProp = due - paid;
    PT.lastPaid = paid; PT.totalPaid = Math.round((PT.totalPaid || 0) + paid);
    out.paid = paid; out.unpaid = TL.unpaidProp; out.missed = TL.unpaidProp > 0;
    if(G.started){
      const brk = '과세표준 ' + U.won(pv.taxable) + ' (시세 ' + U.won(pv.value) + ' × ' + Math.round(pv.fairRatio * 100) + '%' + (pv.single ? ' 1주택 특례' : ' 다주택') + ') · 본세 ' + U.won(pv.base) + ' + 도시지역분 ' + U.won(pv.cityArea) + ' + 지방교육세 ' + U.won(pv.edu);
      if(out.missed) toast('🏠 <b>재산세 ' + U.won(due) + '</b> 납부 · 현금 부족으로 ' + U.won(TL.unpaidProp) + ' 미납 이월 (신용 −' + P.penalty + ')<br><small>' + brk + '</small>', 'warn', 4400);
      else { toast('🏠 <b>재산세 ' + U.won(paid) + ' 납부 완료</b><br><small>자동 출금 · ' + brk + '</small>', 'gold', 4400); SR.Audio.sfx('cash'); }
    }
  }
  while(PT.nextDueDay <= newDay) PT.nextDueDay += P.cycleDays;   // 큰 날짜 점프에도 1회만 부과(소급 다회 없음)
  out.nextDueDay = PT.nextDueDay;
  return out;
}
/* 🏠 보유세 안내 & 예상액 — 예적금 탭 세금 섹션(세금·건강보험 현황 아래) */
function propertyTaxHtml(){
  const PT = propertyTaxOf(), P = D.propertyTax, won = U.won, pv = propertyTaxPreview();
  const night = (G.day + 1 >= PT.nextDueDay);
  let h = '<div class="tx-card pt-card' + (pv.unpaid > 0 ? ' warn' : '') + '">'
    + '<div class="tx-top"><span class="tx-ic">🏠</span><b>보유세 안내 & 예상액 — 재산세</b></div>';
  if(!pv.count){
    h += '<div class="tx-row"><span>🏠 예상 연세액 (자가 없음)</span><b>₩0</b></div>'
      + '<div class="tx-sub">보유 중인 자가 없어요 — <b>전세·월세는 보유세 0원</b>. 자가를 매수하면 매년 1회(365일) 재산세가 부과돼요.</div>'
      + '<div class="tx-sub">공정시장가액비율 · 1주택 특례 ' + Math.round(P.fairRatioSingle * 100) + '% / 다주택 ' + Math.round(P.fairRatio * 100) + '% · 세율 0.10~0.40% 누진' + (daySane(PT.nextDueDay) ? ' · 다음 납부일 ' + dayDN(PT.nextDueDay, pv.dLeft) : '') + '</div>';
  } else {
    h += '<div class="tx-row"><span>🏠 예상 연세액 (' + (pv.single ? '1주택 특례 ' + Math.round(P.fairRatioSingle * 100) + '%' : '다주택 ' + Math.round(P.fairRatio * 100) + '%') + ')</span><b>' + won(pv.total) + '</b></div>'
      + '<div class="tx-sub">' + (daySane(PT.nextDueDay) ? '납부일 ' + dayDN(PT.nextDueDay, pv.dLeft) + ' · ' : '') + P.cycleDays + '일마다(연 1회) · 자가 ' + pv.count + '채' + (pv.unpaid > 0 ? ' · 미납 이월 ' + won(pv.unpaid) : '') + '</div>'
      + '<div class="tx-rows">'
        + '<div class="tx-row"><span>과세표준 (시세 ' + won(pv.value) + ' × ' + Math.round(pv.fairRatio * 100) + '%)</span><b>' + won(pv.taxable) + '</b></div>'
        + '<div class="tx-row"><span>재산세 본세 (0.10~0.40% 누진)</span><b>' + won(pv.base) + '</b></div>'
        + '<div class="tx-row"><span>도시지역분 0.14%</span><b>' + won(pv.cityArea) + '</b></div>'
        + '<div class="tx-row"><span>지방교육세 (본세 20%)</span><b>' + won(pv.edu) + '</b></div>'
      + '</div>';
    for(const q of pv.items){
      h += '<div class="pt-item"><span>' + q.ic + ' ' + q.name + ' <small>과표 ' + won(q.taxable) + '</small></span><b>' + won(q.total) + '</b></div>';
    }
    if(night) h += '<div class="tx-warn">⏰ 오늘 자정 정산 때 재산세 ' + won(pv.total + pv.unpaid) + '도 자동 출금돼요 (주담대 다음 ⑦ 순서)</div>';
  }
  h += '<div class="tx-note">자가 소유 주택에만 과세(<b>전세·월세 0원</b>). 과세표준 = 현재 시세 × <b>공정시장가액비율 0.60</b>(1주택 특례 0.45) · 세율 6천만↓ 0.10% / 1.5억↓ 0.15% / 3억↓ 0.25% / 초과 0.40% 누진 + <b>도시지역분 0.14%</b> + <b>지방교육세</b>(본세 20%)를 합친 총액 1회만 차감해요(이중 차감 0). 365게임일마다 1회 · 현금 부족 시 미납 이월 + 신용 −' + P.penalty + '.</div>'
    + '</div>';
  return h;
}

/* ============ 🛡️ v33 전세보증보험(가상 HUG형) · 계약갱신 · 역전세 리스크 1단계 ============
   "전세는 2년 뒤 갱신이 오고, 집값이 내려가면 보증금을 못 돌려받는다" — 대상은 전세 거주 주택(stage === 'jeonse')만.
   보증료율 연 0.12% · 365게임일(=1년)마다 연 1회 일시 납부(일할 병기 · 이중 차감 0) · 가입 시 역전세/보증금 미반환 100% 보전 + 🧠 멘탈 방어
   계약갱신 730게임일(=2년) 주기 · 갱신 청구권 1회(renewalUsed) · 최대 +5% 보증금 상한
   역전세 기준: 현재 시세(homeMarketValue) × 0.85 < 전세 보증금 → ⚠️ 역전세 주의 · 미가입 만기 이벤트: 보증금 30% 지연 + 🧠 멘탈 −15 */
function jeonseGuardDefaults(){
  return {v:1, insured:false, paidAt:0, expiresDay:0, renewalDay:0, renewalUsed:false, lastEventDay:0,
    pendingDeposit:0, pendingReturnDay:0, ownerOccupy:false,
    moveOutDay:0, moveNoticeDay:0, moveDoneDay:0, movePkg:'', moveCost:0, moveBrokerPending:false, moveCount:0,
    guaranteeRefusedDay:0};   // 🛡️ v34 반환 대기 보증금 · 자동 회수일 · 집주인 실거주 통보 / 🏠 v40 이사 D-N · 이사 기록 · 중개보수 대기 / 🚨 v49 기한이익상실 보증 거절 시작일
}
function jeonseGuardOf(){ return G.jeonseGuard || (G.jeonseGuard = jeonseGuardDefaults()); }
/* 🚨 v49 전세보증보험 가입/갱신 거절 — 기한이익상실(EOD) 발생 후 eodGuaranteeRefuseDays(365게임일) 동안 거절 */
function jeonseGuardRefusal(){
  const JG = G.jeonseGuard; if(!JG) return null;
  const day = Math.max(0, Math.round(JG.guaranteeRefusedDay || 0));
  if(!(day > 0)) return null;
  const until = day + D.jeonseLoan.eodGuaranteeRefuseDays;
  if(G.day >= until) return null;
  return {day:day, until:until, dLeft:until - G.day};
}
function jeonseGuardHome(){                        // 전세 거주 주택 — 거주지가 전세면 거주지, 아니면 전세 계약 중인 집(월세·자가는 null)
  const H = G.housing || {};
  if(G.homeId && H[G.homeId] && H[G.homeId].stage === 'jeonse') return G.homeId;
  for(const id of Object.keys(H)){ if(H[id] && H[id].stage === 'jeonse') return id; }
  return null;
}
function jeonseGuardPremium(deposit){
  const base = r100(Math.max(0, Number(deposit) || 0) * D.jeonseGuard.premiumRate);   // 연 보증료 = round100(보증금 × 0.12%)
  const MC = G.moveChecklist, jh = jeonseGuardHome();
  if(MC && MC.active && jh && MC.homeId === jh && MC.done && MC.done.stamp > 0) return r100(base * (1 - D.moveChecklist.stampDiscount));   // 📋 v45 확정일자 완료 → 전세보증보험 가입 자격 강화(보증료 10% 할인)
  return base;
}
function jeonseGuardReset(){                     // 전세 계약 없음/해지 → 계약·보험 상태 초기화 (🛡️ v34 반환 대기 보증금 · 🏠 v40 이사 기록 누적 · 🚨 v49 보증 거절 기간은 유지)
  const cur = G.jeonseGuard || {};
  const pd = Math.max(0, Math.round(cur.pendingDeposit || 0)), prd = Math.max(0, Math.round(cur.pendingReturnDay || 0));
  const mv = {moveDoneDay:Math.max(0, Math.round(cur.moveDoneDay || 0)), movePkg:(typeof cur.movePkg === 'string' ? cur.movePkg : ''),
    moveCost:Math.max(0, Math.round(cur.moveCost || 0)), moveCount:Math.max(0, Math.floor(cur.moveCount || 0)),
    guaranteeRefusedDay:Math.max(0, Math.round(cur.guaranteeRefusedDay || 0))};   // 🏠 v40 이사 기록 누적 · 🚨 v49 보증 거절은 계약이 바뀌어도 남는다
  G.jeonseGuard = jeonseGuardDefaults();
  G.jeonseGuard.pendingDeposit = pd; G.jeonseGuard.pendingReturnDay = (pd > 0 ? prd : 0);
  Object.assign(G.jeonseGuard, mv);
}
function jeonseGuardStartContract(){               // 새 전세 계약 시작 — 갱신일 = 오늘 + 730일 · 갱신 청구권 미사용 (🛡️ v34 반환 대기 보증금 · 🏠 v40 이사 기록 유지 · 중개보수 대기 해제)
  const cur = G.jeonseGuard || {};
  const pd = Math.max(0, Math.round(cur.pendingDeposit || 0)), prd = Math.max(0, Math.round(cur.pendingReturnDay || 0));
  const mv = {moveDoneDay:Math.max(0, Math.round(cur.moveDoneDay || 0)), movePkg:(typeof cur.movePkg === 'string' ? cur.movePkg : ''),
    moveCost:Math.max(0, Math.round(cur.moveCost || 0)), moveCount:Math.max(0, Math.floor(cur.moveCount || 0)),
    guaranteeRefusedDay:Math.max(0, Math.round(cur.guaranteeRefusedDay || 0))};
  G.jeonseGuard = jeonseGuardDefaults();
  G.jeonseGuard.renewalDay = G.day + D.jeonseGuard.renewalCycleDays;
  G.jeonseGuard.pendingDeposit = pd; G.jeonseGuard.pendingReturnDay = (pd > 0 ? prd : 0);
  Object.assign(G.jeonseGuard, mv);
}
/* 🛡️ v34 전세 퇴거 정산 분해 — 비역전세·보증보험 유효: 100% 즉시 반환 / 역전세 + 보증보험 미가입: 70% 즉시 + 30% 반환 대기(pendingDeposit · 30게임일 뒤 자동 회수 · 이자 없음 · 🧠 멘탈 −10) */
function jeonseExitSplit(homeId){
  const rec = G.housing && G.housing[homeId]; if(!rec || rec.stage !== 'jeonse') return null;
  const JG = jeonseGuardOf(), P = D.jeonseGuard;
  const deposit = Math.max(0, Math.round(rec.deposit || 0));
  const market = homeMarketValue(homeId), safeLine = r100(market * P.riskFactor), risk = safeLine < deposit;   // 역전세 기준: 시세×85% < 보증금
  const covered = !!(JG.insured && (JG.expiresDay || 0) > G.day);                                             // 보증보험 유효
  const pending = (risk && !covered) ? Math.min(deposit, r100(deposit * P.pendingRate)) : 0;
  return {homeId:homeId, deposit:deposit, market:market, safeLine:safeLine, risk:risk, covered:covered,
    immediate:deposit - pending, pending:pending, pendingRate:P.pendingRate, pendingDays:P.pendingDays,
    mentalPenalty: pending > 0 ? P.pendingMentalPenalty : 0};
}
/* ⏳ 🛡️ v34 지연 보증금 회수 — settleLedgerDay ⑨ 순서(⑧ 전세보증보험 다음) · pendingReturnDay 도달 시 pendingDeposit 회수 · 멱등(이중 입금 0)
   🏦 v37: 회수 금액은 남은 전세자금대출 잔액 선순위 상환 → 남은 금액만 현금 입금(퇴거 정산과 같은 원칙 · 이중 입금 0 · 순자산 항등식 유지) */
function jeonsePendingInterest(pd, extraDays){   // ⏳ v39 반환 지연 이자 — 연 5% 일할(기준 30게임일 + due 초과 지연일) · 100원 반올림
  return r100(Math.max(0, Math.round(Number(pd) || 0)) * D.jeonseGuard.pendingInterestRate / 365 * (D.jeonseGuard.pendingDays + Math.max(0, Math.round(Number(extraDays) || 0))));
}
function jeonsePendingSettle(newDay){
  const JG = G.jeonseGuard; if(!JG) return null;
  const pd = Math.max(0, Math.round(JG.pendingDeposit || 0));
  if(!(pd > 0) || !(JG.pendingReturnDay > 0) || newDay < JG.pendingReturnDay) return null;
  const due = Math.round(JG.pendingReturnDay);
  const lateDays = D.jeonseGuard.pendingDays + Math.max(0, Math.round(newDay - due));     // ⏳ v39 지연 일수 = 30일 + 회수일 초과분
  const interest = jeonsePendingInterest(pd, lateDays - D.jeonseGuard.pendingDays);         // 연 5% 일할 · 100원 반올림
  JG.pendingDeposit = 0; JG.pendingReturnDay = 0;
  let jlRepaid = 0, cashIn = pd;
  const JL = G.jeonseLoan;
  const bal = JL ? Math.max(0, Math.round(JL.principal || 0)) : 0;
  const unpaid = JL ? Math.max(0, Math.round(JL.unpaidInterest || 0)) : 0;
  if(JL && (bal + unpaid) > 0){
    jlRepaid = Math.min(bal + unpaid, pd);       // v37: 원금은 선순위 상환 · v46: 연체 이자를 원금보다 먼저 상환 · v39 지연이자는 별도 현금 입금
    const payUnpaid = Math.min(unpaid, jlRepaid);
    JL.unpaidInterest = unpaid - payUnpaid;
    if(JL.unpaidInterest <= 0){ JL.unpaidInterest = 0; JL.delinquencies = 0; JL.delinqSinceDay = 0; }
    JL.principal = bal - (jlRepaid - payUnpaid);
    cashIn = pd - jlRepaid;
    if(!(JL.principal > 0) && !(JL.unpaidInterest > 0)) jeonseLoanClear(JL);
  }
  // ⏳ v70 반환 대기 보증금 회수금 → 구상권 자동 상환 (토글 ON · 잔여 원금까지만 · 1회 멱등 · 남은 금액만 현금 입금)
  const recPool = Math.max(0, cashIn);                       // 전세대출 선순위 상환 후 보증금 몫
  const jrAuto = jeonseRecoveryOnRecovery(recPool, {key:'pending:' + due});
  const jrRepaid = jrAuto.applied;
  cashIn = Math.max(0, recPool - jrRepaid) + interest;       // 남은 금액 + 지연이자만 현금 입금 (이중 입금 0)
  G.cash += cashIn;
  return {amt:pd, interest:interest, total:pd + interest, lateDays:lateDays, rate:D.jeonseGuard.pendingInterestRate, dueDay:due, jlRepaid:jlRepaid, jrRepaid:jrRepaid, jrCleared:jrAuto.cleared, jrCredit:jrAuto.credit, jrLeft:jrAuto.left, jrSkipped:jrAuto.skipped, cashIn:cashIn, loanLeft:(JL ? Math.max(0, Math.round(JL.principal || 0)) : 0)};
}
function jeonseGuardOnHousingChange(homeId, newStage){   // 입주/해지/매수 직후 동기화
  if(newStage === 'jeonse'){ jeonseGuardStartContract(); return; }
  if(!jeonseGuardHome()){ jeonseGuardReset(); return; }
  const JG = jeonseGuardOf(), id = jeonseGuardHome();
  if(!(JG.renewalDay > 0)){ const sd = Number((G.housing[id] || {}).sinceDay); JG.renewalDay = (isFinite(sd) && sd > 0 ? Math.round(sd) : G.day) + D.jeonseGuard.renewalCycleDays; }
}
function jeonseGuardQuote(){
  const id = jeonseGuardHome(); if(!id) return null;
  const rec = G.housing && G.housing[id], hm = D.homes.find(x => x.id === id);
  if(!rec || rec.stage !== 'jeonse' || !hm) return null;
  const JG = jeonseGuardOf(), P = D.jeonseGuard;
  const deposit = Math.max(0, Math.round(rec.deposit || 0));
  const market = homeMarketValue(id);                       // 현재 시세 = 매매가 × 시세 지수(v30)
  const safeLine = r100(market * P.riskFactor);             // 시세 × 85%
  const risk = safeLine < deposit;                          // 역전세 리스크: 시세 × 0.85 < 보증금
  const gap = Math.max(0, deposit - safeLine);
  const premium = jeonseGuardPremium(deposit);
  const renewalDue = G.day >= (JG.renewalDay || 0);
  const nextDeposit = r100(deposit * (1 + P.renewalMaxRaise));
  const raiseAmt = Math.max(0, nextDeposit - deposit);
  const ownerOccupy = !!JG.ownerOccupy || !!JG.renewalUsed;   // 🛡️ v34 이미 갱신 청구권 사용(재계약 불가) 또는 집주인 실거주 통보 → 이사 준비 강조
  const extQ = jeonseLoanExtendQuote();                        // 🏦 v39 계약 갱신 시 전세대출 만기 연장 견적(잔액 있을 때만 수수료)
  const extFee = (extQ && extQ.needsExt) ? extQ.fee : 0;
  const pdNow = Math.max(0, Math.round(JG.pendingDeposit || 0));
  const rf = jeonseGuardRefusal();                                                   // 🚨 v49 전세대출 기한이익상실 → 보증보험 가입/갱신 거절 중
  return {homeId:id, name:hm.name, ic:hm.ic, deposit:deposit, market:market, safeLine:safeLine, risk:risk, gap:gap,
    jeonseRate: market > 0 ? deposit / market : 0,
    insured:!!JG.insured, covered:!!(JG.insured && (JG.expiresDay || 0) > G.day),
    premium:premium, premiumDaily:Math.round(premium / P.premiumCycleDays),
    paidAt:JG.paidAt || 0, expiresDay:JG.expiresDay || 0, insuredDLeft:Math.max(0, (JG.expiresDay || 0) - G.day),
    renewalDay:JG.renewalDay || 0, renewalDLeft:Math.max(0, (JG.renewalDay || 0) - G.day), renewalUsed:!!JG.renewalUsed, renewalDue:renewalDue,
    renewalReady:renewalDue && !JG.renewalUsed, nextDeposit:nextDeposit, raiseAmt:raiseAmt, raiseRate:P.renewalMaxRaise,
    extFee:extFee, ext:extQ, canRaise:G.cash >= (raiseAmt + extFee), lastEventDay:JG.lastEventDay || 0, delayRate:P.delayRate, mentalPenalty:P.mentalPenalty,
    ownerOccupy:ownerOccupy, ownerOccupyNoticed:!!JG.ownerOccupy, ownerOccupyBadge:P.ownerOccupyBadge,
    pendingDeposit:pdNow, pendingReturnDay:JG.pendingReturnDay || 0,
    pendingDLeft:Math.max(0, (JG.pendingReturnDay || 0) - G.day), pendingRate:P.pendingRate, pendingDays:P.pendingDays, pendingMentalPenalty:P.pendingMentalPenalty,
    pendingInterestRate:P.pendingInterestRate, pendingInterest:(pdNow > 0 ? jeonsePendingInterest(pdNow, 0) : 0),
    /* 🏠 v40 이사 D-N 카운트다운 · 중개보수 대기 */
    moveOutDay:Math.max(0, Math.round(JG.moveOutDay || 0)), moveNoticeDay:Math.max(0, Math.round(JG.moveNoticeDay || 0)),
    moveDLeft:Math.max(0, Math.round((JG.moveOutDay || 0) - G.day)), moveDoneDay:Math.max(0, Math.round(JG.moveDoneDay || 0)),
    movePkg:(typeof JG.movePkg === 'string' ? JG.movePkg : ''), moveCost:Math.max(0, Math.round(JG.moveCost || 0)), moveCount:Math.max(0, Math.floor(JG.moveCount || 0)),
    moveBrokerPending:!!JG.moveBrokerPending,
    refused:!!rf, guaranteeRefusedDay:(rf ? rf.day : 0), refusedUntil:(rf ? rf.until : 0), guaranteeDLeft:(rf ? rf.dLeft : 0)};   // 🚨 v49 보증 거절
}
/* 🛡️ 전세보증보험 가입 — 연 보증료 1회 일시 납부(365게임일) · 현금 부족 시 불가 · 가입 중 역전세/보증금 미반환 100% 보전 */
function jeonseGuardJoin(){
  const q = jeonseGuardQuote(); if(!q) return false;
  const JG = jeonseGuardOf();
  if(JG.insured){ toast('🛡️ 이미 전세보증보험에 가입되어 있어요', 'warn', 2200); return false; }
  const rf = jeonseGuardRefusal();   // 🚨 v49 기한이익상실 이력 → 보증 가입/갱신 거절 (365게임일)
  if(rf){ toast('🚫 <b>전세보증보험 가입 거절</b> · 기한이익상실 이력<br><small>전세대출 장기 연체(기한이익상실 Day ' + rf.day + ')로 <b>Day ' + rf.until + ' (D-' + rf.dLeft + ')</b>까지 가입·갱신이 거절돼요 — 보증 없이 계약을 이어가야 해요</small>', 'warn', 3800); SR.Audio.sfx('err'); return false; }
  if(G.cash < q.premium){ toast('💸 보증료 ' + U.won(q.premium) + ' 부족 · 현금 ' + U.won(G.cash), 'warn', 2600); SR.Audio.sfx('err'); return false; }
  G.cash -= q.premium;
  JG.insured = true; JG.paidAt = G.day; JG.expiresDay = G.day + D.jeonseGuard.premiumCycleDays;
  toast('🛡️ <b>전세보증보험 가입 완료</b> · ' + q.name + '<br><small>보증료 ' + U.won(q.premium) + ' (연 ' + (D.jeonseGuard.premiumRate * 100).toFixed(2) + '%) · 보증 만료 Day ' + JG.expiresDay + ' · 역전세/보증금 미반환 100% 보전 + 🧠 멘탈 방어</small>', 'gold', 3800);
  SR.Audio.sfx('cash'); haptic(15);
  saveProfile(); updateHUD(); refreshSavingsSheet();
  try { if(typeof checkMilestones === 'function') checkMilestones(); } catch(e){}
  return true;
}
/* 🛡️ 전세보증보험 해지 — 남은 기간 보증료 환불 없음(가상) · 이후 역전세/미반환 위험은 직접 부담 */
function jeonseGuardCancel(){
  const JG = jeonseGuardOf();
  if(!JG.insured) return false;
  JG.insured = false; JG.paidAt = 0; JG.expiresDay = 0;
  toast('🛡️ 전세보증보험 해지 — 보증료 환불 없음(가상) · 이제 역전세 위험을 직접 부담해요', 'warn', 3000);
  SR.Audio.sfx('tap'); haptic(10);
  saveProfile(); updateHUD(); refreshSavingsSheet();
  return true;
}
/* 🔄 계약갱신 청구 — 갱신 시점 도달 + 청구권 미사용(renewalUsed false) + 현금으로 +5% 추가 보증금 납입(cash→deposit · 순자산 불변)
   🏦 v39: 갱신 시 전세대출도 함께 만기 연장(수수료 잔액 × 0.1% · 100원 반올림 · 최소 1,000원) · recalc=true면 현재 신용/속보 기준 금리 재산정 옵션 */
function jeonseGuardRenew(recalc){
  const JG = jeonseGuardOf(), q = jeonseGuardQuote();
  if(!q || !JG) return false;
  if(JG.renewalUsed){ toast('🔄 갱신 청구권은 이미 사용했어요 (계약당 1회)', 'warn', 2400); SR.Audio.sfx('err'); return false; }
  if(G.day < (JG.renewalDay || 0)){ toast('🔄 갱신 시기는 Day ' + JG.renewalDay + ' (D-' + Math.max(0, JG.renewalDay - G.day) + ') — 아직 도래하지 않았어요', 'warn', 2400); SR.Audio.sfx('err'); return false; }
  const extFee = q.extFee || 0;
  if(G.cash < q.raiseAmt + extFee){
    const rq0 = jeonseLoanRaiseQuote();
    const hint = (rq0 && rq0.canWithLoan) ? ' · 🔄 인상분 추가 대출(최대 ' + U.won(rq0.addBorrow) + ')로 메울 수 있어요' : '';
    toast('💸 갱신 추가 보증금 ' + U.won(q.raiseAmt) + (extFee > 0 ? ' + 🏦 만기 연장 수수료 ' + U.won(extFee) : '') + ' 부족 · 현금 ' + U.won(G.cash) + hint, 'warn', 3200); SR.Audio.sfx('err'); return false;
  }
  const nowMs = Date.now();
  if(G.jlRenewLockUntil && nowMs < G.jlRenewLockUntil) return false;   // 중복 클릭 방지
  G.jlRenewLockUntil = nowMs + 450;
  const rec = G.housing[q.homeId];
  G.cash -= q.raiseAmt; rec.deposit = q.nextDeposit;
  JG.renewalUsed = true;
  JG.renewalDay = (JG.renewalDay || G.day) + D.jeonseGuard.renewalCycleDays;
  const ext = jeonseLoanExtendOnRenew(q.homeId, !!recalc);            // 🏦 v39 전세대출 만기 연장 (수수료·금리 재산정 옵션 · 멱등)
  jeonseRenewLog(q, {deposit:q.deposit, newDeposit:q.nextDeposit, raiseAmt:q.raiseAmt, addBorrow:0, cashPay:q.raiseAmt, extFee:(ext ? ext.fee : 0),
    newLimit:jeonseLoanLimit(q.nextDeposit), principalAfter:(G.jeonseLoan ? Math.round(G.jeonseLoan.principal || 0) : 0), rate:(G.jeonseLoan && G.jeonseLoan.principal > 0 ? G.jeonseLoan.rate : 0),
    recalcApplied:!!(ext && ext.recalcApplied), rateFrom:(ext ? ext.rateFrom : 0), rateTo:(ext ? ext.rateTo : 0), withLoan:false, extCount:(ext ? ext.extCount : 0),
    matFrom:(ext ? ext.from : 0), matTo:(ext ? ext.to : 0)});
  const extTxt = ext ? ' · 🏦 전세자금대출 만기 연장 Day ' + ext.from + ' → <b>Day ' + ext.to + '</b> (수수료 ' + U.won(ext.fee) + ' · 연 ' + (ext.rateTo * 100).toFixed(1) + '%' + (ext.recalcApplied ? ' 재산정 ' + (ext.rateFrom * 100).toFixed(1) + '% → ' + (ext.rateTo * 100).toFixed(1) + '%' : ' 유지') + ' · 연장 ' + ext.extCount + '회)' : '';
  toast('🔄 <b>전세 계약 갱신 완료</b> · ' + q.name + '<br><small>보증금 +' + Math.round(q.raiseRate * 100) + '% 상한 ' + U.won(q.deposit) + ' → ' + U.won(q.nextDeposit) + ' (추가 보증금 ' + U.won(q.raiseAmt) + ') · 갱신 청구권 사용 완료 · 다음 만기 Day ' + JG.renewalDay + extTxt + '</small>', 'gold', 4600);
  SR.Audio.sfx('cash'); haptic(15);
  saveProfile(); updateHUD(); refreshSavingsSheet(); refreshHousingSheet();
  try { if(typeof checkMilestones === 'function') checkMilestones(); } catch(e){}
  return true;
}
/* ============ 🏦 v39 ① 전세대출 만기 연장 · ② 보증금 인상분 추가 대출 ============
   "2년 뒤 갱신 — 보증금이 오르고, 대출 만기도 같이 늘어난다. 오른 보증금만큼 LTV 한도도 다시 계산된다"
   ① 만기 연장: 계약 갱신(renewalDay 730게임일) 시 대출 만기(maturityDay)도 새 갱신일로 연장 · 연장 수수료 = 잔액 × 0.1% (100원 반올림 · 최소 1,000원)
      · 갱신 주기당 1회(멱등: maturityDay ≥ 새 갱신일이면 0 · 과거 소급 0) · 금리 재산정 옵션 = 현재 신용 + 속보 기준 금리가 현재보다 낮을 때만(baseApr·rate 교체)
   ② 인상분 추가 대출: 새 보증금 × LTV 80% 한도 재계산 → 추가 여력 = 새 한도 − 기존 잔액 · 추가 대출 = min(인상분, 여력)
      → 기존 잔액 + 추가 대출 ≤ 새 보증금 × 80% 캡 · 한도 여력 없음/현금 부족 차단 · 이중 차감 0 · netWorthParts 항등식 유지 */
function jeonseRenewLog(q, o){
  if(!(G.ledger && G.ledger.today)) return;
  const LT = G.ledger.today;
  (LT.jlRenew = LT.jlRenew || []).push(Object.assign({homeId:(q.homeId || ''), name:(q.name || ''), day:G.day}, o));
}
function jeonseLoanExtFee(principal){ const L = D.jeonseLoan; return Math.max(L.extFeeMin, r100(Math.max(0, Math.round(Number(principal) || 0)) * L.extFeeRate)); }
function jeonseLoanExtendQuote(){
  const JL = G.jeonseLoan, JG = G.jeonseGuard;
  const bal = JL ? Math.max(0, Math.round(JL.principal || 0)) : 0;
  const active = bal > 0;
  const homeId = jeonseGuardHome();
  const linked = active && (!JL.homeId || !homeId || JL.homeId === homeId);
  const renewalDay = JG ? Math.max(0, Math.round(JG.renewalDay || 0)) : 0;
  const renewalReady = !!(JG && renewalDay > 0 && G.day >= renewalDay && !JG.renewalUsed);
  const maturityDay = active ? Math.max(0, Math.round(JL.maturityDay || 0)) : 0;
  const newRenewalDay = renewalDay > 0 ? renewalDay + D.jeonseGuard.renewalCycleDays : 0;
  const alreadyExtended = !!(active && JG && JG.renewalUsed && renewalDay > 0 && maturityDay >= renewalDay);   // 이번 갱신으로 이미 만기 연장됨(멱등)
  const needsExt = !!(active && linked && renewalReady && !alreadyExtended);
  const fee = active ? jeonseLoanExtFee(bal) : 0;
  const rate = active ? (JL.rate || jeonseLoanApr()) : jeonseLoanApr();
  const recalcRate = jeonseLoanRefiRate();
  return {active:active, linked:linked, homeId:homeId, principal:bal, renewalDay:renewalDay, renewalReady:renewalReady, newRenewalDay:newRenewalDay,
    maturityDay:maturityDay, maturityDLeft:active ? Math.max(0, maturityDay - G.day) : 0, needsExt:needsExt, alreadyExtended:alreadyExtended,
    fee:fee, rate:rate, recalcRate:recalcRate, recalcLower:active && (recalcRate + 1e-9 < rate),
    extCount:(JL ? Math.max(0, Math.floor(JL.extCount || 0)) : 0), extFeePaid:(JL ? Math.max(0, Math.round(JL.extFeePaid || 0)) : 0),
    recalcCount:(JL ? Math.max(0, Math.floor(JL.extRecalcCount || 0)) : 0)};
}
function jeonseLoanExtendOnRenew(homeId, recalc){
  const JL = G.jeonseLoan; if(!JL) return null;
  const bal = Math.max(0, Math.round(JL.principal || 0)); if(!(bal > 0)) return null;
  if(JL.homeId && homeId && JL.homeId !== homeId) return null;
  const JG = jeonseGuardOf();
  const newDay = Math.max(0, Math.round(JG.renewalDay || 0)); if(!(newDay > 0)) return null;
  const curMat = Math.max(0, Math.round(JL.maturityDay || 0));
  if(curMat >= newDay) return null;                    // 멱등 — 이번 갱신 주기까지 이미 연장됨 (이중 수수료 0)
  const fee = jeonseLoanExtFee(bal);
  G.cash -= fee;
  JL.extFeePaid = Math.round((JL.extFeePaid || 0) + fee);
  JL.extCount = Math.floor(JL.extCount || 0) + 1;
  JL.lastExtDay = G.day;
  JL.maturityDay = newDay;
  let recalcApplied = false, rateFrom = JL.rate, rateTo = JL.rate;
  if(recalc){
    const nr = jeonseLoanRefiRate();
    if(nr + 1e-9 < JL.rate){                          // 재산정 금리가 현재보다 낮을 때만 교체(역재산정 0)
      JL.ratePrev = JL.rate; JL.rateChangeDay = G.day;
      JL.baseApr = jeonseLoanApr();
      JL.rate = nr; rateTo = nr; recalcApplied = true;
      JL.extRecalcCount = Math.floor(JL.extRecalcCount || 0) + 1;
    }
  }
  return {extended:true, fee:fee, from:curMat, to:newDay, rateFrom:rateFrom, rateTo:rateTo, recalcApplied:recalcApplied, extCount:JL.extCount};
}
function jeonseLoanRaiseQuote(){
  const q = jeonseGuardQuote(); if(!q) return null;
  const JL = G.jeonseLoan;
  const principal = JL ? Math.max(0, Math.round(JL.principal || 0)) : 0;
  const linked = principal <= 0 ? true : (!JL.homeId || JL.homeId === q.homeId);
  const newDeposit = q.nextDeposit, raiseAmt = q.raiseAmt;
  const oldLimit = jeonseLoanLimit(q.deposit), newLimit = jeonseLoanLimit(newDeposit);
  const roomBase = linked ? principal : 0;
  const extraRoom = Math.max(0, newLimit - roomBase);
  const addBorrow = Math.min(extraRoom, raiseAmt);
  const extQ = jeonseLoanExtendQuote();
  const extFee = (extQ && extQ.needsExt) ? extQ.fee : 0;
  const cashPay = Math.max(0, raiseAmt - addBorrow);
  const cashDue = cashPay + extFee;
  const renewalReady = !!q.renewalReady;
  const del = jeonseLoanDelinqOf(JL);
  const reason = !renewalReady ? (q.renewalUsed ? 'used' : 'notDue') : !linked ? 'otherHome' : del.delinquent ? 'delinquent' : !(addBorrow > 0) ? 'noRoom' : G.cash < cashDue ? 'cash' : '';
  return {homeId:q.homeId, name:q.name, ic:q.ic, deposit:q.deposit, newDeposit:newDeposit, raiseAmt:raiseAmt, oldLimit:oldLimit, newLimit:newLimit,
    principal:principal, extraRoom:extraRoom, addBorrow:addBorrow, cashPay:cashPay, extFee:extFee, cashDue:cashDue, renewalReady:renewalReady, delinquent:del.delinquent, unpaidInterest:del.unpaidInterest,
    ltv:D.jeonseLoan.ltv, canWithLoan:reason === '', reason:reason, principalAfter:roomBase + addBorrow, capLeft:Math.max(0, newLimit - (roomBase + addBorrow))};
}
function jeonseGuardRenewWithLoan(recalc){
  const JG = jeonseGuardOf(), q = jeonseGuardQuote(), rq = jeonseLoanRaiseQuote();
  if(!q || !JG || !rq) return false;
  if(JG.renewalUsed){ toast('🔄 갱신 청구권은 이미 사용했어요 (계약당 1회)', 'warn', 2400); SR.Audio.sfx('err'); return false; }
  if(G.day < (JG.renewalDay || 0)){ toast('🔄 갱신 시기는 Day ' + JG.renewalDay + ' (D-' + Math.max(0, JG.renewalDay - G.day) + ') — 아직 도래하지 않았어요', 'warn', 2400); SR.Audio.sfx('err'); return false; }
  if(rq.reason === 'delinquent'){ toast('⚠️ <b>연체 중 인상분 추가 대출 불가</b> · 미납 연체 이자 ' + U.won(rq.unpaidInterest || 0) + ' 완납 후 가능<br><small>연체 기간에는 추가 대출·저금리 대환이 모두 막혀요 — 갱신은 현금으로만 진행할 수 있어요</small>', 'warn', 3200); SR.Audio.sfx('err'); return false; }
  if(rq.reason === 'noRoom'){ toast('🏦 추가 대출 여력 없음 · 새 LTV ' + Math.round(rq.ltv * 100) + '% 한도 ' + U.won(rq.newLimit) + ' − 기존 잔액 ' + U.won(rq.principal) + ' = 여력 ₩0<br><small>인상분 ' + U.won(rq.raiseAmt) + '은 현금으로 내야 해요</small>', 'warn', 3000); SR.Audio.sfx('err'); return false; }
  if(rq.reason === 'otherHome'){ toast('🏦 다른 집 전세대출이 있어 인상분 추가 대출을 실행할 수 없어요', 'warn', 2600); SR.Audio.sfx('err'); return false; }
  if(G.cash < rq.cashDue){ toast('💸 인상분 추가 대출로도 부족 · 현금 ' + U.won(rq.cashDue - G.cash) + ' 부족<br><small>인상분 ' + U.won(rq.raiseAmt) + ' − 추가 대출 ' + U.won(rq.addBorrow) + ' (새 한도 ' + U.won(rq.newLimit) + ' − 기존 잔액 ' + U.won(rq.principal) + ') = 현금 ' + U.won(rq.cashPay) + (rq.extFee > 0 ? ' + 만기 연장 수수료 ' + U.won(rq.extFee) : '') + ' · 보유 현금 ' + U.won(G.cash) + '</small>', 'warn', 3400); SR.Audio.sfx('err'); return false; }
  const nowMs = Date.now();
  if(G.jlRenewLockUntil && nowMs < G.jlRenewLockUntil) return false;
  G.jlRenewLockUntil = nowMs + 450;
  const wasActive = !!(G.jeonseLoan && G.jeonseLoan.principal > 0);
  let JL = G.jeonseLoan;
  const rec = G.housing[q.homeId];
  G.cash -= rq.cashPay;                               // 인상분 중 추가 대출로 못 메우는 현금 부분
  rec.deposit = rq.newDeposit;
  if(!JL) JL = G.jeonseLoan = jeonseLoanDefaults();
  if(!wasActive){                                     // 기존 대출 없음 → 신규 전세대출(현재 신용 기준금리 · 변동금리)
    JL.baseApr = jeonseLoanApr(); JL.rateType = 'var'; JL.homeId = q.homeId;
    JL.rate = jeonseLoanVarRate(JL);
    if(!(JL.nextPayDay > G.day)) JL.nextPayDay = G.day + D.jeonseLoan.cycleDays;
  }
  JG.renewalUsed = true;
  JG.renewalDay = (JG.renewalDay || G.day) + D.jeonseGuard.renewalCycleDays;
  let ext = null;
  if(wasActive){
    ext = jeonseLoanExtendOnRenew(q.homeId, !!recalc);       // 만기 연장 수수료는 기존 잔액 기준 (견적 extFee와 일치)
    JL.principal = Math.round((JL.principal || 0) + rq.addBorrow);   // 추가 대출은 연장 수수료 계산 뒤에 더합니다
  } else {
    JL.principal = Math.round(rq.addBorrow);
    JL.maturityDay = JG.renewalDay;                          // 신규 대출은 이번 갱신일이 첫 만기 — 연장 수수료 0
  }
  // 주의: 추가 대출금은 임대인에게 바로 가는 보증금 인상분 — 현금으로 다시 더하지 않는다 (현금 유출 = cashPay뿐 · netWorthParts 항등식 유지)
  const exFee = ext ? ext.fee : 0;
  jeonseRenewLog(q, {deposit:q.deposit, newDeposit:rq.newDeposit, raiseAmt:rq.raiseAmt, addBorrow:rq.addBorrow, cashPay:rq.cashPay, extFee:exFee,
    newLimit:rq.newLimit, principalAfter:Math.round(JL.principal || 0), rate:JL.rate, recalcApplied:!!(ext && ext.recalcApplied),
    rateFrom:(ext ? ext.rateFrom : JL.rate), rateTo:JL.rate, withLoan:true, extCount:(ext ? ext.extCount : Math.floor(JL.extCount || 0)),
    matFrom:(ext ? ext.from : 0), matTo:JL.maturityDay});
  const extTxt = ext ? ' · 🏦 만기 연장 Day ' + ext.from + ' → <b>Day ' + ext.to + '</b> (수수료 ' + U.won(ext.fee) + ' · 연 ' + (ext.rateTo * 100).toFixed(1) + '%' + (ext.recalcApplied ? ' 재산정 ' + (ext.rateFrom * 100).toFixed(1) + '% → ' + (ext.rateTo * 100).toFixed(1) + '%' : ' 유지') + ')' : ' · 🏦 신규 전세대출 만기 Day ' + JL.maturityDay;
  toast('🔄 <b>전세 계약 갱신 + 인상분 추가 대출</b> · ' + q.name + '<br><small>보증금 ' + U.won(q.deposit) + ' → ' + U.won(rq.newDeposit) + ' (+' + U.won(rq.raiseAmt) + ') · 🏦 추가 대출 ' + U.won(rq.addBorrow) + ' + 현금 ' + U.won(rq.cashPay) + ' (새 LTV ' + Math.round(rq.ltv * 100) + '% 한도 ' + U.won(rq.newLimit) + ' − 기존 잔액 ' + U.won(rq.principal) + ' = 여력 ' + U.won(rq.extraRoom) + ') · 잔액 ' + U.won(JL.principal) + extTxt + ' · 갱신 청구권 사용 완료 · 다음 만기 Day ' + JG.renewalDay + '</small>', 'gold', 5200);
  SR.Audio.sfx('cash'); haptic(18);
  saveProfile(); updateHUD(); refreshSavingsSheet(); refreshHousingSheet();
  try { if(typeof checkMilestones === 'function') checkMilestones(); } catch(e){}
  return true;
}
/* 🛡️ ⑧ 전세보증보험·역전세 정산 — settleLedgerDay ⑦ 재산세 다음 순서(①~⑦ 순서 유지).
   A) 보증 가입 중 expiresDay 도달 → 연 보증료 1회 자동 출금(365게임일 · 멱등 · 이중 차감 0) · 현금 부족 시 효력 상실
   B) 만기(renewalDay) 도달 + 역전세 위험(시세×85% < 보증금) → 가입·보증 유효 시 100% 보전(+🧠 멘탈 방어) / 미가입 시 보증금 delayRate 지연 + 🧠 멘탈 −15 · lastEventDay로 주기당 1회 */
function jeonseGuardSettle(newDay){
  const jh = jeonseGuardHome(); if(!jh) return null;
  const JG = jeonseGuardOf(), q = jeonseGuardQuote(); if(!q) return null;
  const P = D.jeonseGuard;
  const out = {homeId:jh, home:q.name, fee:0, feePaid:0, feeLapsed:false, risk:q.risk, protected:false, loss:0, mental:0, eventDay:0, handled:false, ownerOccupy:false, checklistPenalty:0};
  // A) 연 보증료 자동 갱신 (365게임일마다 1회 · 멱등)
  if(JG.insured && (JG.expiresDay || 0) > 0 && newDay >= JG.expiresDay){
    const fee = jeonseGuardPremium(q.deposit);
    out.fee = fee;
    if(G.cash >= fee){
      G.cash -= fee; out.feePaid = fee;
      JG.paidAt = newDay; JG.expiresDay = newDay + P.premiumCycleDays;
      if(G.started) toast('🛡️ <b>전세보증보험 연장</b> · 보증료 ' + U.won(fee) + ' 자동 출금<br><small>연 ' + (P.premiumRate * 100).toFixed(2) + '% · 보증 만료 Day ' + JG.expiresDay + ' · 역전세/보증금 미반환 100% 보전</small>', 'gold', 3600);
    } else {
      JG.insured = false; JG.paidAt = 0; JG.expiresDay = 0; out.feeLapsed = true;
      if(G.started) toast('🛡️ <b>전세보증보험 효력 상실</b> · 연장 보증료 ' + U.won(fee) + ' 현금 부족<br><small>보증이 해지돼 역전세/보증금 미반환 위험을 직접 부담해요</small>', 'warn', 3800);
    }
  }
  // B) 만기(renewalDay) 역전세 이벤트 — 계약 주기마다 1회 · lastEventDay 멱등
  if((JG.renewalDay || 0) > 0 && newDay >= JG.renewalDay && !(JG.lastEventDay >= JG.renewalDay)){
    out.eventDay = newDay; out.handled = true;
    if(q.risk){
      const coveredNow = !!(JG.insured && (JG.expiresDay || 0) > newDay);
      if(coveredNow){
        out.protected = true;
        if(G.started) toast('🛡️ <b>전세보증보험 보전</b> — 역전세 위험 ' + U.won(q.gap) + ' · 보증금 100% 보전<br><small>' + q.name + ' · 현재 시세 ' + U.won(q.market) + ' × 85% &lt; 보증금 ' + U.won(q.deposit) + ' · 🧠 멘탈 방어</small>', 'gold', 4400);
      } else {
        const rec = G.housing[jh], before = Math.max(0, Math.round(rec.deposit || 0));
        const loss = Math.min(before, r100(before * P.delayRate));
        rec.deposit = before - loss;
        const L = lifeOf(); L.mental = clamp(L.mental - P.mentalPenalty, 0, 100);
        out.loss = loss; out.mental = P.mentalPenalty;
        let mcPen = null; try { mcPen = moveChecklistPenaltyApply('maturity', newDay); } catch(e){}   // 📋 v45 대항력 미확보 → 🧠 멘탈 −5 추가
        if(mcPen){ L.mental = clamp(L.mental - mcPen.mental, 0, 100); out.mental += mcPen.mental; out.checklistPenalty = mcPen.mental; }
        if(G.started) toast('⚠️ <b>역전세 보증금 미반환</b> · 보증금 일부 ' + U.won(loss) + ' 지연<br><small>' + q.name + ' · 현재 시세 ' + U.won(q.market) + ' × 85% = ' + U.won(q.safeLine) + ' &lt; 보증금 ' + U.won(before) + ' · 보증보험 미가입 · 🧠 멘탈 −' + P.mentalPenalty + (mcPen ? ' · 📋 대항력 미확보 페널티 🧠 멘탈 −' + mcPen.mental : '') + '</small>', 'warn', 4600);
      }
    }
    JG.lastEventDay = newDay;
  }
  // C) 🏠 v34/v40 집주인 실거주 통보 — 재계약 시점(renewalDay)에 갱신 청구권을 이미 사용했으면 집주인 실거주 통보 → 이사/매수 준비 강조 + 이사 기한(moveOutDay) 30게임일 카운트다운
  if((JG.renewalDay || 0) > 0 && newDay >= JG.renewalDay && !JG.ownerOccupy && JG.renewalUsed){
    JG.ownerOccupy = true; out.ownerOccupy = true;
    if(!(JG.moveOutDay > 0)){ JG.moveOutDay = newDay + P.moveOutDays; JG.moveNoticeDay = newDay; }   // 🏠 v40 이사 D-30 카운트다운 시작
    out.moveOutDay = JG.moveOutDay;
    if(G.started) toast('🏠 <b>집주인 실거주 통보</b> · ' + q.name + '<br><small>재계약 시점 Day ' + newDay + ' · 갱신 청구권 사용 완료로 재계약 불가 · ' + P.ownerOccupyBadge + ' · 이사 기한 <b>Day ' + JG.moveOutDay + ' (D-' + P.moveOutDays + ')</b> — 한빛부동산·예적금 카드에서 이사 실행</small>', 'warn', 4600);
  }
  return out;
}
/* ============ 🏠 v40 집주인 실거주 통보 후 이사 D-N 카운트다운 · 이사 비용 이벤트 · 새 집 계약 연결 ============
   "집주인이 들어오겠다고 했다. 30일 안에 나가야 하고, 이사엔 돈이 든다 — 포장이사인지 용달인지, 청소까지 할지."
   ① 이사 D-N: ownerOccupy 통보 시 moveOutDay = 통보일 + 30게임일 · 기한 초과 시 settleLedgerDay 시작에서 자동 이사(패키지 → 용달만 → 다운그레이드)
   ② 이사 비용 패키지 3종: 포장이사 800,000 + 입주청소 150,000 = 950,000 / 용달 250,000 + 입주청소 150,000 = 400,000 / 용달만 250,000 (100원 반올림)
      · 퇴거 정산은 housingRefund 재사용(v34 역전세 70/30·pending · v35 전세대출 선순위 상환 · v39 지연이자 정합 유지)
      · 현금이 최소 패키지에도 못 미치면 안전 다운그레이드: 원룸 월세 → 고시원 월세 → 반지하 임시 숙소(무계약) · 셀프 이사(비용 0)
   ③ 새 전세·월세 계약 중개보수: 보증금 × 0.4%(1,000만 미만) / 0.3%(1,000만 이상) · round100 · 이사 후 첫 계약 1회만(moveBrokerPending)
      · 이사 비용·중개보수는 결제 시점 현금 차감 + 가계부 today.moveCost(선불) → ledgerTotals에서 비용엔 더하고 prepaid에도 더해 이중 차감 0
      · netWorthParts 항등식: 현금 감소만 반영 → 오차 0 · 이중 실행 0(450ms 락 + 퇴거 후 전세 계약 없음) */
function jeonseMoveBrokerRate(deposit){
  const P = D.jeonseGuard;
  return (Math.max(0, Math.round(Number(deposit) || 0)) >= P.moveBrokerCut) ? P.moveBrokerHigh : P.moveBrokerLow;
}
function jeonseMoveBrokerFee(deposit){ return r100(Math.max(0, Math.round(Number(deposit) || 0)) * jeonseMoveBrokerRate(deposit)); }
function jeonseMoveBrokerActive(){ return !!(G.jeonseGuard && G.jeonseGuard.moveBrokerPending); }
function jeonseMovePkgById(id){
  const list = D.jeonseGuard.movePackages;
  return list.find(p => p.id === id) || list.find(p => p.id === 'van') || list[0];   // 기본 추천 = 🚚 용달이사 + 입주청소
}
function jeonseMovePkgCost(p){
  const P = D.jeonseGuard; if(!p) return 0;
  return Math.max(0, Math.round((p.packing ? P.movePackingCost : P.moveVanCost) + (p.clean ? P.moveCleanCost : 0)));
}
/* 🏠 새 전세·월세 계약 중개보수 견적 — 이사(move-out) 후 첫 전월세 계약에만 1회 · 자가 매수는 취득세가 있어 해당 없음 */
function jeonseMoveBrokerQuote(stage, deposit){
  if(!jeonseMoveBrokerActive()) return null;
  if(stage !== 'monthly' && stage !== 'jeonse') return null;
  const dep = Math.max(0, Math.round(Number(deposit) || 0));
  const rate = jeonseMoveBrokerRate(dep);
  return {fee:r100(dep * rate), rate:rate, deposit:dep};
}
/* 💸 현금 부족 안전 다운그레이드 — 원룸 월세(보증금 50만) → 고시원 월세(보증금 10만) → 반지하 임시 숙소(계약 0 · 무주택 일박) */
function jeonseMoveDowngradePlan(available, spent){
  const avail = Math.max(0, Math.round((Number(available) || 0) - (Number(spent) || 0)));
  const one = homeStageCost('oneroom', 'monthly'), gos = homeStageCost('goshiwon', 'monthly'), none = D.ledger.housing.none;
  if(one && avail >= one.due) return {to:'oneroom', stage:'monthly', ic:'🏠', name:'원룸 월세', label:'원룸 월세', due:one.due, deposit:one.deposit, rent:one.rent, mgmt:one.mgmt};
  if(gos && avail >= gos.due) return {to:'goshiwon', stage:'monthly', ic:'🚪', name:'고시원 월세', label:'고시원 월세', due:gos.due, deposit:gos.deposit, rent:gos.rent, mgmt:gos.mgmt};
  return {to:'banjiha', stage:'none', ic:'🕳️', name:'반지하 임시 숙소', label:'반지하 임시 숙소', due:0, deposit:0, rent:none.rent, mgmt:none.mgmt};
}
/* 🏠 이사 견적 — 보증금 반환(즉시/30% 대기 · 대출 선순위 상환) → 패키지 비용 → 잔여 현금 · 현금 부족 시 다운그레이드 플랜 */
function jeonseMoveQuote(pkgId){
  const id = jeonseGuardHome(); if(!id) return null;
  const rec = G.housing && G.housing[id]; if(!rec || rec.stage !== 'jeonse') return null;
  const hm = D.homes.find(x => x.id === id), JG = jeonseGuardOf(), P = D.jeonseGuard;
  const ex = jeonseExitSplit(id);
  const deposit = Math.max(0, Math.round(rec.deposit || 0));
  const immediate = ex ? ex.immediate : deposit, pending = ex ? ex.pending : 0;
  const jlRepaid = jeonseLoanPayoffPreview(id, immediate);
  const cashPool = Math.max(0, immediate - jlRepaid);
  const jrRepayPreview = jeonseRecoveryRefundPreview(cashPool, jeonseRecoveryRefundKey(G._jrSrc || 'exit', id));   // ⏳ v71 즉시 반환 잉여 → 기존 구상권 자동 상환 미리보기
  const cashIn = Math.max(0, cashPool - jrRepayPreview);
  const available = Math.round(G.cash) + cashIn;
  const vanP = jeonseMovePkgById('van'), liteP = jeonseMovePkgById('lite');
  const want = (typeof pkgId === 'string' && pkgId !== 'downgrade') ? pkgId : (G.jgMovePkg || '');
  let pkg = want ? D.jeonseGuard.movePackages.find(p => p.id === want) : null;
  if(!pkg){ pkg = (available >= jeonseMovePkgCost(vanP)) ? vanP : (available >= jeonseMovePkgCost(liteP) ? liteP : vanP); }   // 선택 전 기본 = 용달+청소 → 감당 가능한 가장 좋은 패키지 → 불가 시 용달(다운그레이드 안내)
  const pkgCost = jeonseMovePkgCost(pkg);
  const affordable = available >= pkgCost;
  const anyAffordable = available >= jeonseMovePkgCost(liteP);
  const moveOutDay = Math.max(0, Math.round(JG.moveOutDay || 0));
  return {homeId:id, name:hm ? hm.name : id, ic:hm ? hm.ic : '🏠', deposit:deposit, immediate:immediate, pending:pending,
    jlRepaid:jlRepaid, cashPool:cashPool, jrRepayPreview:jrRepayPreview, cashIn:cashIn, available:available, pkg:pkg, pkgCost:pkgCost, affordable:affordable, anyAffordable:anyAffordable,
    short:Math.max(0, pkgCost - available), liteCost:jeonseMovePkgCost(liteP),
    moveOutDay:moveOutDay, moveDLeft:Math.max(0, moveOutDay - G.day), moveNoticeDay:Math.max(0, Math.round(JG.moveNoticeDay || 0)),
    brokerRate:jeonseMoveBrokerRate(deposit), brokerEst:jeonseMoveBrokerFee(deposit),
    downgrade:jeonseMoveDowngradePlan(available, 0), mental:pkg.mental, joke:pkg.joke};
}
/* 🏠 이사 실행 — 퇴거 정산(housingRefund 재사용) → 패키지 비용 또는 다운그레이드 → 가계부 기록 · 멘탈 · 토스트 → 한빛부동산(새 집 계약) 연결
   opts.auto=true면 정산 중 기한 초과 자동 이사(시트 강제 열기 없음) · 이중 실행 0 */
function jeonseMoveOut(pkgId, opts){
  opts = opts || {};
  const id = jeonseGuardHome(); if(!id) return null;
  const rec = G.housing && G.housing[id]; if(!rec || rec.stage !== 'jeonse') return null;
  const JG = jeonseGuardOf();
  if(!JG.ownerOccupy && !opts.force) return null;         // 실거주 통보(또는 기한 초과 자동)에만 실행
  const nowMs = Date.now();
  if(!opts.auto){ if(G.jgMoveLockUntil && nowMs < G.jgMoveLockUntil) return null; G.jgMoveLockUntil = nowMs + 450; }
  const P = D.jeonseGuard, hm = D.homes.find(x => x.id === id);
  const mvDay = (opts.newDay != null ? Math.round(opts.newDay) : G.day);   // 🏠 정산 중 자동 이사는 정산일(newDay)로 기록
  const q = jeonseMoveQuote(pkgId); if(!q) return null;
  const wantPkg = (typeof pkgId === 'string' && pkgId && pkgId !== 'downgrade') ? jeonseMovePkgById(pkgId) : q.pkg;
  const wantCost = jeonseMovePkgCost(wantPkg);
  const useDowngrade = (pkgId === 'downgrade') || !q.affordable || (G.cash + q.cashIn < wantCost);
  // 1) 보증금 반환 정산 — v34 역전세 70/30·pending · v35 전세대출 선순위 상환 · v39 지연이자 정합 그대로
  const mcBefore = (G.ledger && G.ledger.today && Array.isArray(G.ledger.today.mcDispute)) ? G.ledger.today.mcDispute.length : 0;
    JR_REFUND_LAST = null;
    const back = housingRefund(id, true);
    const jrf = JR_REFUND_LAST;   // ⏳ v71 즉시 반환 잉여 → 기존 구상권 자동 상환 내역
    // 🆘 v55 잔여 원금 → 기한이익상실 대위변제/구상권 이관 (전세대출 잔액 0으로 정리 → 중복 차감 0 · 순자산 항등식 유지)
    const jrNow = (G.jeonseRecovery && G.jeonseRecovery.residualDebt > 0 && G.jeonseRecovery.startedDay === G.day) ? G.jeonseRecovery : null;
  const mcPen = (G.ledger && G.ledger.today && Array.isArray(G.ledger.today.mcDispute) && G.ledger.today.mcDispute.length > mcBefore) ? G.ledger.today.mcDispute[G.ledger.today.mcDispute.length - 1] : null;   // 📋 v45 대항력 미확보 페널티(있으면 토스트·가계부에 표시)
  let pkg = wantPkg, cost = 0, downgraded = false, dg = null, dgDue = 0;
  if(!useDowngrade){
    cost = wantCost; G.cash -= cost;
  } else {
    downgraded = true; pkg = null; cost = 0;
    dg = jeonseMoveDowngradePlan(G.cash, 0);
    if(dg.to === 'oneroom' || dg.to === 'goshiwon'){
      const ok = housingMoveIn(dg.to, 'monthly');         // 안전 다운그레이드 월세 계약 (보증금은 자산 · 비용 아님)
      if(ok) dgDue = dg.due; else { dg = jeonseMoveDowngradePlan(0, 0); dgDue = 0; }
    }
    if(dg.to === 'banjiha'){ G.homeId = null; }          // 반지하 임시 숙소 — 계약 없음(무주택 일박 생활비)
  }
  const mentalPen = downgraded ? P.moveDowngradeMental : pkg.mental;
  const joke = downgraded ? P.moveDowngradeJoke : pkg.joke;
  const Lf = lifeOf(); Lf.mental = clamp(Lf.mental - mentalPen, 0, 100);
  // 2) 이사 기록 누적 (jeonseGuardReset 뒤에도 유지)
  const JGf = jeonseGuardOf();
  JGf.moveOutDay = 0; JGf.moveNoticeDay = 0; JGf.ownerOccupy = false;
  JGf.moveDoneDay = mvDay; JGf.movePkg = downgraded ? 'downgrade' : pkg.id;
  JGf.moveCost = Math.round((JGf.moveCost || 0) + cost);
  JGf.moveCount = Math.floor(JGf.moveCount || 0) + 1;
  JGf.moveBrokerPending = true;                          // 🏠 새 전세·월세 계약 때 중개보수 1회(첫 계약 시 해제)
  const mvRec = {homeId:id, name:(hm ? hm.name : id), day:mvDay, auto:!!opts.auto,
    pkg:(downgraded ? 'downgrade' : pkg.id), pkgName:(downgraded ? '다운그레이드 이사' : pkg.name),
    packing:(!downgraded && !!pkg.packing), van:(!downgraded && !pkg.packing), clean:(!downgraded && !!pkg.clean),
    packingCost:(!downgraded && pkg.packing ? P.movePackingCost : 0), vanCost:(!downgraded && !pkg.packing ? P.moveVanCost : 0), cleanCost:(!downgraded && pkg.clean ? P.moveCleanCost : 0),
    cost:cost, downgraded:downgraded, downgradeTo:(downgraded ? dg.to : ''), downgradeLabel:(downgraded ? dg.label : ''), downgradeDue:(downgraded ? dgDue : 0),
    downgradeRent:(downgraded ? dg.rent : 0), downgradeMgmt:(downgraded ? dg.mgmt : 0),
    deposit:q.deposit, immediate:q.immediate, pending:q.pending, jlRepaid:q.jlRepaid, cashBack:back, cashAfter:Math.round(G.cash),
    jrRepaid:(jrf ? jrf.jrRepaid : 0), jrCleared:!!(jrf && jrf.jrCleared), jrCredit:(jrf ? jrf.jrCredit : 0), jrLeft:(jrf ? jrf.jrLeft : 0),
    residualDebt:(jrNow ? Math.round(jrNow.residualDebt) : 0), jrMonthly:(jrNow ? Math.round(jrNow.monthly) : 0), jrTerm:(jrNow ? Math.floor(jrNow.termMonths) : 0),
    mental:mentalPen, joke:joke, checklistPenalty:(mcPen ? {extraDays:mcPen.extraDays, mental:mcPen.mental, kind:mcPen.kind} : null)};
  if(G.ledger && G.ledger.today){
    const LT = G.ledger.today;
    (LT.moveOut = LT.moveOut || []).push(mvRec);
    LT.moveCost = Math.round((LT.moveCost || 0) + cost);   // 이미 현금 차감 → ledgerTotals 선불 처리(이중 차감 0)
  }
  // 3) 토스트
  if(G.started){
    const base = '보증금 ' + U.won(q.deposit) + ' → 즉시 반환 ' + U.won(q.immediate) + (q.pending > 0 ? ' (⏳ 30% ' + U.won(q.pending) + ' 반환 대기)' : '')
      + (q.jlRepaid > 0 ? ' · 🏦 전세자금대출 선순위 상환 ' + U.won(q.jlRepaid) : '') + jrRefundTxt(jrf) + ' · 현금 입금 ' + U.won(q.cashIn)
      + (jrNow ? ' · 🆘 잔여 원금 ' + U.won(jrNow.residualDebt) + ' → 기한이익상실 대위변제·구상권 분할 상환(월 ' + U.won(jrNow.monthly) + ' · ' + jrNow.termMonths + '개월)' : '');
    if(!downgraded){
      toast('🏠 <b>이사 완료</b> · ' + mvRec.name + ' · ' + pkg.ic + ' ' + pkg.name + ' ' + U.won(cost) + '<br><small>' + base + ' → 이사 비용 ' + U.won(cost) + ' 차감 · 잔여 현금 ' + U.won(G.cash) + ' · 🧠 멘탈 −' + mentalPen + ' · ' + joke + (mcPen ? ' · 📋 대항력 미확보 페널티: 반환 대기 +' + mcPen.extraDays + '일 · 🧠 멘탈 −' + mcPen.mental : '') + ' · 한빛부동산에서 새 집 계약하기</small>', 'gold', 5600);
    } else {
      toast('🏚️ <b>현금 부족 — 다운그레이드 이사</b> · ' + mvRec.name + ' → ' + dg.ic + ' ' + dg.label + '<br><small>' + base + ' · 용달비도 없어 셀프 이사(비용 ₩0)' + (dgDue > 0 ? ' · 보증금 ' + U.won(dgDue) + ' · 월세 ' + U.won(dg.rent) + ' + 관리비 ' + U.won(dg.mgmt) : ' · 계약 없이 임시 숙소(월 ' + U.won(dg.rent + dg.mgmt) + ' 일박)') + ' · 잔여 현금 ' + U.won(G.cash) + ' · 🧠 멘탈 −' + mentalPen + ' · ' + joke + (mcPen ? ' · 📋 대항력 미확보 페널티: 반환 대기 +' + mcPen.extraDays + '일 · 🧠 멘탈 −' + mcPen.mental : '') + '</small>', 'warn', 5600);
    }
  }
  SR.Audio.sfx('cash'); haptic(20);
  saveProfile(); updateHUD();
  try { if(typeof checkMilestones === 'function') checkMilestones(); } catch(e){}
  if(G.sheetId === 'ledger') openLedger();
  if(opts.openHomes !== false && !opts.auto){ try { openHomes(); } catch(e){} }   // 🏠 새 집 계약 화면으로 자연스럽게 연결
  else { refreshHousingSheet(); }
  return mvRec;
}
/* 🏠 이사 기한 초과 자동 이사 — settleLedgerDay 시작(ledgerTotals 이전)에서 호출 · moveOutDay 도달 시 1회 · 멱등 */
function jeonseMoveAutoSettle(newDay){
  const JG = G.jeonseGuard; if(!JG) return null;
  const due = Math.max(0, Math.round(JG.moveOutDay || 0));
  if(!(due > 0) || newDay < due) return null;
  if(!JG.ownerOccupy){ JG.moveOutDay = 0; return null; }
  if(!jeonseGuardHome()){ JG.moveOutDay = 0; JG.ownerOccupy = false; return null; }
  return jeonseMoveOut('', {auto:true, openHomes:false, force:true, newDay:newDay});   // 기한 초과 자동 — 감당 가능한 패키지 자동 선택(최소 미달 시 다운그레이드)
}
/* 🏠 이사 카운트다운 박스 — 예적금 🛡️ 카드 · 한빛부동산 인라인 공용 (신규 HUD 버튼 0 · 44px) */
function jeonseMoveBoxHtml(q){
  if(!q || !q.ownerOccupyNoticed || !(q.moveOutDay > 0)) return '';
  const won = U.won, P = D.jeonseGuard, mq = jeonseMoveQuote(G.jgMovePkg || '');
  if(!mq) return '';
  const liteCost = mq.liteCost;
  let h = '<div class="jg-box jg-move" data-jg-movebox="' + q.moveOutDay + '">'
    + '<div class="jg-btop"><span>🏠 집주인 실거주 통보 · 이사 카운트다운</span><em class="due">D-' + q.moveDLeft + '</em></div>'
    + '<div class="jg-sub">이사 기한 <b>Day ' + q.moveOutDay + '</b> (D-' + q.moveDLeft + ') · 통보일 Day ' + q.moveNoticeDay + ' · 기한이 지나면 자동으로 이사해요(감당 가능한 패키지 → 용달만 → 다운그레이드).</div>'
    + '<div class="jg-sub">보증금 ' + won(mq.deposit) + ' → 즉시 반환 ' + won(mq.immediate) + (mq.pending > 0 ? ' (⏳ 30% ' + won(mq.pending) + ' 반환 대기)' : '')
      + (mq.jlRepaid > 0 ? ' → 🏦 전세대출 선순위 상환 ' + won(mq.jlRepaid) : '') + ' → 현금 <b>' + won(mq.cashIn) + '</b> · 보유 현금 ' + won(G.cash) + ' → 합계 <b>' + won(mq.available) + '</b></div>'
    + '<div class="jg-mpkg">' + P.movePackages.map(p => {
        const c = jeonseMovePkgCost(p), on = mq.pkg.id === p.id, ok = mq.available >= c;
        const detail = (p.packing ? '포장이사 ' + won(P.movePackingCost) : '용달 ' + won(P.moveVanCost)) + (p.clean ? ' + 입주청소 ' + won(P.moveCleanCost) : ' · 청소 생략');
        return '<button class="jg-pkg' + (on ? ' on' : '') + '" type="button" data-jg-movepkg="' + p.id + '"' + (!ok ? ' disabled' : '') + '>' + p.ic + ' ' + p.name + ' <b>' + won(c) + '</b> <small>' + detail + ' · 🧠 −' + p.mental + '</small>' + (!ok ? ' <small>현금 부족</small>' : '') + '</button>';
      }).join('') + '</div>';
  if(mq.affordable){
    h += '<button class="jg-btn urgent" type="button" data-jg-movego="' + mq.pkg.id + '">🏠 이사 실행 · ' + mq.pkg.ic + ' ' + mq.pkg.name + ' ' + won(mq.pkgCost) + ' <small>보유 현금 ' + won(G.cash) + ' + 반환 ' + won(mq.cashIn) + ' → 잔여 ' + won(mq.available - mq.pkgCost) + ' · 실행하면 새 집 계약 화면으로 이동</small></button>';
  } else {
    h += '<div class="jg-warn">💸 현금 부족 — 보유 ' + won(G.cash) + ' + 반환 ' + won(mq.cashIn) + ' = ' + won(mq.available) + ' · ' + (mq.anyAffordable
        ? '선택한 ' + mq.pkg.name + ' ' + won(mq.pkgCost) + '에 ' + won(mq.short) + ' 부족 → 더 저렴한 패키지를 고르거나 <b>안전 다운그레이드</b>'
        : '최소 패키지(용달만 ' + won(liteCost) + ')에도 ' + won(Math.max(0, liteCost - mq.available)) + ' 부족 → <b>안전 다운그레이드</b>로 이사해요') + '</div>'
      + '<button class="jg-btn urgent" type="button" data-jg-movego="downgrade">🏚️ 다운그레이드 이사 · ' + mq.downgrade.ic + ' ' + mq.downgrade.label + (mq.downgrade.due > 0 ? ' <small>보증금 ' + won(mq.downgrade.due) + ' · 월세 ' + won(mq.downgrade.rent) + ' + 관리비 ' + won(mq.downgrade.mgmt) + ' · 셀프 이사 ₩0</small>' : ' <small>계약 0 · 월 ' + won(mq.downgrade.rent + mq.downgrade.mgmt) + ' 임시 숙소 · 셀프 이사 ₩0</small>') + ' <small>🧠 −' + P.moveDowngradeMental + '</small></button>';
  }
  h += '<div class="jg-sub">📎 새 전세·월세 계약 중개보수 별도 — 보증금 × <b>' + (P.moveBrokerLow * 100).toFixed(1) + '%</b>(' + won(P.moveBrokerCut) + ' 미만) / <b>' + (P.moveBrokerHigh * 100).toFixed(1) + '%</b>(' + won(P.moveBrokerCut) + ' 이상) · 100원 반올림 · 예: 보증금 ' + won(mq.deposit) + ' → 약 ' + won(mq.brokerEst) + ' · 이사 후 첫 계약 1회만</div>'
    + '<div class="jg-sub">🚚 <b>v59 이사 예약</b> — 포장이사 견적 3종(📦 용달/반포장 · 🚚 일반 포장이사 · 📅 손 없는 날 프리미엄)과 입주 희망일(D-3/5/7)을 한빛부동산 상단 <b>🚚 이사 예약</b>에서 미리 잡을 수 있어요 · D-0 자동 정산 → 📋 입주 체크리스트 D+7 자동 오픈</div>'
    + '</div>';
  return h;
}
/* 🏠 한빛부동산 전세 보유 카드 인라인 — 이사 카운트다운 박스 (해당 전세 집에만) */
function jeonseMoveInlineHtml(homeId){
  const q = jeonseGuardQuote(); if(!q || q.homeId !== homeId) return '';
  return jeonseMoveBoxHtml(q);
}
/* ============ 📋 v45 주거 4단계 — 이사 후 전입신고·확정일자·입주 체크리스트 (대항력·우선변제권 현실화) ============
   "이사 왔으면 전입신고부터. 그 종이 한 장이 보증금의 순서를 바꾼다 — 600원짜리 확정일자, 하자 사진, 공과금 명의."
   ① 신규 전세·월세 입주(housingMoveIn) → 4항목 체크리스트 활성화 · 입주 D+7 마감(deadlineDay = startDay + 7)
   ② 항목 1탭 완료: 전입신고(₩0 · 대항력 확보 · 🧠 +2) / 확정일자(₩600 1회 · 우선변제권 확보 · 보증보험 보증료 10% 할인) /
      하자·계량기 사진(₩0 · 원상복구 방어 · 🧠 +2) / 공과금·가스 명의(₩0 · 관리비 방어) → 4/4 올클리어 💳 신용 +5
   ③ D+7 미완료 경과 → ⚠️ 대항력 미확보 경고 · 역전세/보증금 반환 분쟁(v33/v34) 시 반환 대기 +15일 · 🧠 멘탈 −5 (계약당 1회 멱등)
   ④ 확정일자 ₩600은 결제 시점 현금 차감 + 가계부 today.checklistCost(선불) → ledgerTotals 비용·prepaid 동시 반영(이중 차감 0) · netWorthParts 항등식 유지 */
function moveChecklistDefaults(){
  return {v:1, active:false, homeId:'', stage:'', name:'', startDay:0, deadlineDay:0,
    done:{resident:0, stamp:0, snap:0, utility:0}, stampPaid:0, allClearDay:0,
    missed:false, missedDay:0, disputeApplied:false, disputeDay:0, disputeCount:0,
    count:0, lastHomeId:'', lastStage:'', remindDay:0};
}
function moveChecklistOf(){ return G.moveChecklist || (G.moveChecklist = moveChecklistDefaults()); }
function moveChecklistDoneCount(MC){
  const P = D.moveChecklist, d = (MC && MC.done) || {};
  let n = 0; for(const it of P.items) if(d[it.id] > 0) n++;
  return n;
}
function moveChecklistQuote(){
  const MC = G.moveChecklist; if(!MC || !MC.active) return null;
  const P = D.moveChecklist;
  const done = MC.done || {};
  const doneCount = moveChecklistDoneCount(MC);
  const allDone = doneCount === P.items.length;
  const dLeft = Math.max(0, Math.round((MC.deadlineDay || 0) - G.day));
  const overdue = G.day > (MC.deadlineDay || 0);
  const missed = !!MC.missed || (overdue && !allDone);
  return {active:true, homeId:MC.homeId, name:MC.name, stage:MC.stage, stageName:(MC.stage === 'jeonse' ? '전세' : '월세'),
    startDay:Math.round(MC.startDay || 0), deadlineDay:Math.round(MC.deadlineDay || 0), dLeft:dLeft, overdue:overdue, missed:missed,
    done:done, doneCount:doneCount, total:P.items.length, allDone:allDone, allClearDay:Math.round(MC.allClearDay || 0),
    stampPaid:Math.round(MC.stampPaid || 0), stampDone:done.stamp > 0,
    disputeApplied:!!MC.disputeApplied, disputeCount:Math.floor(MC.disputeCount || 0), count:Math.floor(MC.count || 0)};
}
/* 📋 입주(전세·월세 신규 계약) → 4항목 체크리스트 활성화 (자가 매수 제외 · 구세이브 소급 0) */
function moveChecklistStart(homeId, stage){
  if(stage !== 'jeonse' && stage !== 'monthly') return null;
  const hm = D.homes.find(h => h.id === homeId);
  const P = D.moveChecklist, cur = moveChecklistOf();
  const MC = moveChecklistDefaults();
  MC.active = true; MC.homeId = homeId; MC.stage = stage; MC.name = hm ? hm.name : homeId;
  MC.startDay = G.day; MC.deadlineDay = G.day + P.deadlineDays;
  MC.count = Math.floor(cur.count || 0) + 1;
  MC.lastHomeId = cur.homeId || cur.lastHomeId || ''; MC.lastStage = cur.stage || cur.lastStage || '';
  G.moveChecklist = MC;
  if(G.started) toast('📋 <b>입주 체크리스트 시작</b> · ' + MC.name + ' (' + (stage === 'jeonse' ? '전세' : '월세') + ')<br><small>전입신고 · 확정일자(₩600) · 하자 사진 · 공과금 명의 — <b>D+' + P.deadlineDays + ' (Day ' + MC.deadlineDay + '까지)</b> 안에 끝내세요. 예적금 🛡️ 카드 · 한빛부동산의 📋 입주 체크리스트에서 1탭 완료</small>', 'gold', 4600);
  return MC;
}
function moveChecklistOnHousingGone(homeId){
  const MC = G.moveChecklist; if(!MC || !MC.active) return false;
  if(MC.homeId !== homeId) return false;
  MC.active = false; MC.lastHomeId = homeId; MC.lastStage = MC.stage;
  return true;
}
/* 📋 항목 1탭 완료 — 확정일자 ₩600은 1회만·450ms 락(이중 차감 0) · 4/4 올클리어 시 💳 신용 +5 (1회) */
function moveChecklistComplete(itemId){
  const MC = G.moveChecklist; if(!MC || !MC.active) return null;
  const P = D.moveChecklist;
  const item = P.items.find(i => i.id === itemId); if(!item) return null;
  if(MC.done[itemId] > 0){ toast('📋 이미 완료한 항목이에요 · ' + item.name, null, 1800); return null; }
  let paid = 0;
  if(item.cost > 0){
    if(MC.stampPaid > 0) return null;
    const nowMs = Date.now();
    if(G.mcLockUntil && nowMs < G.mcLockUntil) return null;
    G.mcLockUntil = nowMs + 450;
    if(G.cash < item.cost){
      toast('💸 확정일자 인지대 ' + U.won(item.cost) + ' 부족 · 현금 ' + U.won(G.cash) + ' — 배달 한 건이면 채워요', 'warn', 2800);
      SR.Audio.sfx('err'); return null;
    }
    G.cash -= item.cost; paid = item.cost; MC.stampPaid = item.cost;
    if(G.ledger && G.ledger.today){
      const LT = G.ledger.today;
      LT.checklistCost = Math.round((LT.checklistCost || 0) + item.cost);
      (LT.checklist = LT.checklist || []).push({homeId:MC.homeId, name:MC.name, item:itemId, label:item.name, cost:item.cost, day:G.day});
    }
  }
  MC.done[itemId] = G.day;
  let mentalGain = 0;
  if(item.mental > 0){ const Lf = lifeOf(); Lf.mental = clamp(Lf.mental + item.mental, 0, 100); mentalGain = item.mental; }
  const doneCount = moveChecklistDoneCount(MC);
  let allClear = false, creditGain = 0;
  if(doneCount === P.items.length && !(MC.allClearDay > 0)){
    MC.allClearDay = G.day; allClear = true;
    creditGain = creditAddScore(P.allClearCredit);
  }
  if(G.started){
    toast('📋 <b>' + item.ic + ' ' + item.name + ' 완료</b>' + (item.badge ? ' · <b>' + item.badge + '</b> 배지' : '') + (paid > 0 ? ' · 인지대 ' + U.won(paid) : '')
      + (mentalGain ? ' · 🧠 멘탈 +' + mentalGain : '') + ' (' + doneCount + '/' + P.items.length + ')<br><small>' + item.joke + '</small>', 'gold', 3800);
    if(allClear){
      toast('🎉 <b>입주 체크리스트 4/4 올클리어</b> · 대항력 + 우선변제권 확보!<br><small>💳 신용 +' + creditGain + ' → ' + creditScore() + '점 · 전세보증보험 보증료 ' + Math.round(P.stampDiscount * 100) + '% 할인 자격 적용 · 이제 이 집 보증금은 법이 지켜요</small>', 'gold', 4800);
      SR.Audio.sfx('complete'); haptic(25);
    } else { SR.Audio.sfx('cash'); haptic(15); }
  }
  saveProfile(); updateHUD(); refreshSavingsSheet(); refreshHousingSheet();
  if(G.sheetId === 'ledger') openLedger();
  try { if(typeof checkMilestones === 'function') checkMilestones(); } catch(e){}
  return {item:itemId, paid:paid, doneCount:doneCount, allClear:allClear, creditGain:creditGain, mentalGain:mentalGain};
}
/* ⚠️ D+7 미완료(대항력 미확보) + 역전세/보증금 반환 분쟁 → 반환 대기 +15일 · 🧠 멘탈 −5 (계약당 1회 멱등) */
function moveChecklistPenaltyApply(kind, day){
  const MC = G.moveChecklist; if(!MC || !MC.active) return null;
  const P = D.moveChecklist, dc = moveChecklistDoneCount(MC);
  const d = (day != null ? day : G.day);
  const missed = (!!MC.missed || d > (MC.deadlineDay || 0)) && dc < P.items.length;
  if(!missed || MC.disputeApplied) return null;
  MC.disputeApplied = true; MC.disputeDay = d; MC.disputeCount = Math.floor(MC.disputeCount || 0) + 1;
  const rec = {homeId:MC.homeId, name:MC.name, kind:(kind || 'exit'), extraDays:P.lateExtraDays, mental:P.lateMental, day:d};   // 🧠 멘탈 −lateMental 감산은 호출부(v33/v34 정산)에서 1회만 부과
  if(G.ledger && G.ledger.today) (G.ledger.today.mcDispute = G.ledger.today.mcDispute || []).push(rec);
  return rec;
}
/* 📋 D+7 마감 정산 — settleLedgerDay 시작(ledgerTotals 이전)에서 1회 · 멱등 · 소급 0 */
function moveChecklistSettle(newDay){
  const MC = G.moveChecklist; if(!MC || !MC.active) return null;
  const P = D.moveChecklist;
  const rec = G.housing && G.housing[MC.homeId];
  if(!rec || (rec.stage !== 'jeonse' && rec.stage !== 'monthly')){ MC.active = false; return null; }
  const dc = moveChecklistDoneCount(MC), allDone = dc === P.items.length;
  const due = Math.max(0, Math.round(MC.deadlineDay || 0));
  if(!MC.missed && !allDone && due > 0 && newDay > due){
    MC.missed = true; MC.missedDay = newDay;
    if(G.started) toast('⚠️ <b>대항력 미확보 경고</b> · ' + (MC.name || '내 집') + '<br><small>입주 D+' + P.deadlineDays + ' 마감(Day ' + due + ')이 지났는데 체크리스트 ' + dc + '/' + P.items.length + '예요. 이 상태로 역전세·보증금 반환 분쟁이 나면 반환 대기 +' + P.lateExtraDays + '일 · 🧠 멘탈 −' + P.lateMental + ' — 지금 완료하면 대항력·우선변제권은 살 수 있어요. 예적금 🛡️ 카드의 📋 입주 체크리스트</small>', 'warn', 5200);
    return {missed:true, missedDay:newDay, doneCount:dc};
  }
  return null;
}
/* 📋 입주 체크리스트 박스 — 예적금 🛡️ 카드 · 한빛부동산 · 내 집 시트 공용 (신규 HUD 버튼 0 · 44px) */
function moveChecklistBoxHtml(q){
  q = q || moveChecklistQuote();
  if(!q || !q.active) return '';
  const won = U.won, P = D.moveChecklist;
  const cls = q.allDone ? ' done' : q.missed ? ' overdue' : '';
  const stateTxt = q.allDone ? '4/4 · 완료' : (q.dLeft > 0 ? q.doneCount + '/' + q.total + ' · D-' + q.dLeft : (q.overdue ? q.doneCount + '/' + q.total + ' · D+7 경과' : q.doneCount + '/' + q.total + ' · D-0'));
  let h = '<div class="jg-box jg-mc' + cls + '" data-mc-box="' + q.homeId + '">'
    + '<div class="jg-btop"><span>📋 입주 체크리스트 (' + stateTxt + ')</span><em class="' + (q.allDone ? 'on' : 'due') + '">' + (q.allDone ? '올클리어' : (q.missed ? '⚠️ 대항력 미확보' : '진행 중')) + '</em></div>'
    + '<div class="jg-sub">' + q.stageName + ' 입주 · <b>' + q.name + '</b> · Day ' + q.startDay + ' 입주 → <b>D+' + P.deadlineDays + ' 마감 Day ' + q.deadlineDay + '</b>' + (q.allDone ? ' (완료)' : (q.dLeft > 0 ? ' (D-' + q.dLeft + ')' : (q.overdue ? ' (경과)' : ' (D-0)'))) + ' · 항목 1탭 완료 · 확정일자 인지대 ' + U.won(P.stampCost) + ' 1회</div>';
  if(q.missed && !q.allDone){
    h += '<div class="jg-warn">⚠️ <b>대항력 미확보 경고</b> — D+7 마감(Day ' + q.deadlineDay + ')이 지났는데 ' + q.doneCount + '/' + q.total + '예요. 이 상태로 역전세·보증금 반환 분쟁이 나면 반환 대기 <b>+' + P.lateExtraDays + '일</b> · 🧠 멘탈 <b>−' + P.lateMental + '</b> 페널티. 지금 완료하면 대항력·우선변제권은 살 수 있어요.</div>';
  }
  h += '<div class="mc-list">';
  for(const it of P.items){
    const done = q.done[it.id] > 0;
    const costTxt = it.cost > 0 ? won(it.cost) : '₩0';
    const meta = it.sub + ' · ' + costTxt + (it.mental ? ' · 🧠 +' + it.mental : '') + (done ? ' · ✓ Day ' + q.done[it.id] : '');
    h += '<button class="mc-item' + (done ? ' done' : '') + (q.missed && !done ? ' overdue' : '') + '" type="button" data-mc-do="' + it.id + '" aria-pressed="' + (done ? 'true' : 'false') + '">'
      + '<span class="mc-ic">' + it.ic + '</span>'
      + '<span class="mc-tx"><b>' + it.name + '</b><small>' + meta + '</small></span>'
      + '<span class="mc-st">' + (done ? '✓ 완료' : (it.cost > 0 ? won(it.cost) + ' 완료' : '완료하기')) + '</span>'
      + '</button>';
  }
  h += '</div>';
  const badges = [];
  if(q.done.resident > 0) badges.push('<span class="mc-badge">🏠 대항력 확보</span>');
  if(q.done.stamp > 0) badges.push('<span class="mc-badge">📑 우선변제권 확보</span>');
  if(q.done.snap > 0) badges.push('<span class="mc-badge">📷 원상복구 방어</span>');
  if(q.done.utility > 0) badges.push('<span class="mc-badge">💡 공과금 명의 완료</span>');
  if(q.missed && !q.allDone) badges.push('<span class="mc-badge warn">⚠️ 대항력 미확보</span>');
  if(badges.length) h += '<div class="mc-badges">' + badges.join('') + '</div>';
  if(q.allClearDay > 0){
    h += '<div class="mc-clear">🎉 <b>4/4 올클리어</b> · 대항력 + 우선변제권 확보 · <b>💳 신용 +' + P.allClearCredit + '</b> (Day ' + q.allClearDay + ') · 📑 확정일자 완료 — 전세보증보험 보증료 ' + Math.round(P.stampDiscount * 100) + '% 할인 적용 중</div>';
  } else if(q.done.stamp > 0){
    h += '<div class="jg-sub">📑 확정일자 완료 — 🛡️ 전세보증보험 가입 자격 강화: 보증료 <b>' + Math.round(P.stampDiscount * 100) + '% 할인</b> 적용 중.</div>';
  }
  if(q.done.snap > 0) h += '<div class="mc-joke">' + ((P.items.find(i => i.id === 'snap') || {}).joke || '') + '</div>';
  h += '</div>';
  return h;
}
function moveChecklistHtml(){ return moveChecklistBoxHtml(); }
function moveChecklistInlineHtml(homeId){
  const q = moveChecklistQuote(); if(!q || !q.active || q.homeId !== homeId) return '';
  return moveChecklistBoxHtml(q);
}
/* ============ 🚚 v59 이사 예약 — 포장이사 견적 3종 선택 · 입주일 D-N 예약 → D-0 멱등 정산 → v45 체크리스트 자동 오픈 ============
   "이사는 날짜가 절반이다 — 손 없는 날은 비싸고, 용달은 허리가 낸다."
   ① 견적 3종(D.moveBooking.quotes): 📦 용달/반포장 ₩250,000(🧠 −3 · ⚡ −18 · 파손 35%) / 🚚 일반 포장이사 ₩750,000(🧠 −1 · ⚡ −6 · 파손 12%) /
      📅 손 없는 날 프리미엄 ₩1,100,000(🧠 +5 · ⚡ 0 · 파손 0%)
   ② 입주 희망일(D.moveBooking.dateOptions): 즉시 이사(0) / D-3 / D-5 / D-7 · 예약은 1건만(중복 예약 방지) · 구세이브 필드 없음 → 예약 없음 · 소급 0
   ③ 입주일(D-0) 정산: settleLedgerDay 시작에서 moveBookingSettle(newDay) 1회 멱등 —
      이사비를 현금에서 1회 출금(이미 차감 → today.moveCost 선불 · 이중 차감 0) → 실제 계약·입주 전환(housingMoveIn) → 📋 v45 moveChecklist D+7 자동 오픈
      · 현금 부족 시 한 단계 아래 견적(📦 용달/반포장)으로 자동 변경 · 그래도 부족하면 예약 무산(차감 0 · 위약금 0)
   ④ 취소·변경: D-2 이상 무료 · D-1 위약금 20% · 당일 위약금 30% (2단계 확인 · 블랙유머 토스트)
   ⑤ 저장: sr3d.housing.moveBooking (새 localStorage 키 0) · housingHub 마감 우선순위(EOD > 구상권 > 이사 예약 > v40 이사 기한 > 체크리스트 > 만기) */
function moveBookingDefaults(){
  return {v:1, active:false, homeId:'', homeName:'', stage:'', quoteId:'', quoteName:'', dateId:'',
    bookDay:0, moveDay:0, cost:0, settledDay:0, status:'', count:0, cancelCount:0,
    penaltyPaid:0, damagePaid:0, lastHomeId:'', lastStage:'', lastQuoteId:'', lastMoveDay:0, lastCost:0, downgraded:false, remindDay:0};
}
function moveBookingOf(){ return G.moveBooking || (G.moveBooking = moveBookingDefaults()); }
function moveBookingSaveObj(){
  const M = G.moveBooking || moveBookingDefaults();
  return {v:1, active:!!M.active, homeId:(typeof M.homeId === 'string' ? M.homeId : ''), homeName:(typeof M.homeName === 'string' ? M.homeName : ''), stage:(M.stage || ''),
    quoteId:(typeof M.quoteId === 'string' ? M.quoteId : ''), quoteName:(typeof M.quoteName === 'string' ? M.quoteName : ''), dateId:(typeof M.dateId === 'string' ? M.dateId : ''),
    bookDay:Math.round(M.bookDay || 0), moveDay:Math.round(M.moveDay || 0), cost:Math.round(M.cost || 0),
    settledDay:Math.round(M.settledDay || 0), status:(typeof M.status === 'string' ? M.status : ''), count:Math.floor(M.count || 0), cancelCount:Math.floor(M.cancelCount || 0),
    penaltyPaid:Math.round(M.penaltyPaid || 0), damagePaid:Math.round(M.damagePaid || 0),
    lastHomeId:(typeof M.lastHomeId === 'string' ? M.lastHomeId : ''), lastStage:(M.lastStage || ''), lastQuoteId:(typeof M.lastQuoteId === 'string' ? M.lastQuoteId : ''),
    lastMoveDay:Math.round(M.lastMoveDay || 0), lastCost:Math.round(M.lastCost || 0), downgraded:!!M.downgraded, remindDay:Math.max(0, Math.round(M.remindDay || 0))};
}
function moveBookingStageName(stage){ return stage === 'jeonse' ? '전세' : stage === 'own' ? '자가' : '월세'; }
function moveBookingQuoteById(id){
  const C = D.moveBooking;
  return C.quotes.find(q => q.id === id) || C.quotes.find(q => q.id === C.defaultQuoteId) || C.quotes[0];
}
function moveBookingDateById(id){
  const C = D.moveBooking;
  return C.dateOptions.find(d => d.id === id) || C.dateOptions.find(d => d.id === C.defaultDateId) || C.dateOptions[0];
}
/* 🎲 파손 판정 — 결정적 해시(같은 날·집·견적 → 같은 결과 · QA 재현 가능) 0.00~0.99 */
function moveBookingRoll(day, homeId, quoteId){
  const s = String(homeId || '') + '|' + String(quoteId || '');
  let h = (Math.round(Number(day) || 0) * 131 + 7) % 997;
  for(let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 997;
  return (h % 100) / 100;
}
/* 🏠 입주 대상 견적 — 계약 필요금(보증금·자기자본 + 중개보수 − 기존 계약 환급) · 이미 같은 집·단계 계약 중이면 sameStage */
function moveBookingTarget(homeId, stage){
  const hm = D.homes.find(h => h.id === homeId);
  if(!hm || !hm.stages || !hm.stages[stage]) return null;
  const cost = homeStageCost(homeId, stage); if(!cost) return null;
  const prev = G.housing && G.housing[homeId];
  const sameStage = !!(prev && prev.stage === stage);
  const back = (prev && prev.stage !== stage) ? Math.max(0, Math.round(housingRefundAmount(homeId))) : 0;
  const bq = (!prev) ? jeonseMoveBrokerQuote(stage, cost.deposit) : null;
  const brokerFee = bq ? bq.fee : 0;
  const due = Math.max(0, Math.round(cost.due || 0));
  const need = Math.max(0, due + brokerFee - back);
  return {homeId:homeId, homeName:hm.name, ic:hm.ic, stage:stage, stageName:moveBookingStageName(stage),
    due:due, brokerFee:brokerFee, back:back, need:need, sameStage:sameStage, livingHere:(sameStage && G.homeId === homeId)};
}
function moveBookingQuote(){
  const MB = G.moveBooking; if(!MB || !MB.active) return null;
  const C = D.moveBooking;
  const quote = moveBookingQuoteById(MB.quoteId), hm = D.homes.find(h => h.id === MB.homeId);
  const moveDay = Math.max(0, Math.round(MB.moveDay || 0));
  const dLeft = moveDay - G.day;
  const free = dLeft >= C.freeCancelDays;
  const rate = free ? 0 : (dLeft >= 1 ? C.penaltyD1 : C.penaltySame);
  return {active:true, homeId:MB.homeId, name:hm ? hm.name : (MB.homeName || MB.homeId), ic:hm ? hm.ic : '🏠',
    stage:MB.stage, stageName:moveBookingStageName(MB.stage), quote:quote, dateId:MB.dateId,
    bookDay:Math.max(0, Math.round(MB.bookDay || 0)), moveDay:moveDay, dLeft:dLeft, cost:quote.cost,
    freeCancel:free, penalty:(free ? 0 : r100(quote.cost * rate)), penaltyRate:rate, overdue:(G.day > moveDay)};
}
function moveBookingPreview(homeId, stage, quoteId, dateId){
  const tgt = moveBookingTarget(homeId, stage); if(!tgt) return null;
  const quote = moveBookingQuoteById(quoteId), date = moveBookingDateById(dateId);
  const days = Math.max(0, Math.round(date.days));
  const total = tgt.need + quote.cost;
  return {target:tgt, quote:quote, date:date, days:days, moveDay:G.day + days, total:total, cash:Math.round(G.cash), short:Math.max(0, total - Math.round(G.cash))};
}
/* 📅 이사 예약 — 입주 희망일 D-N(즉시 이사는 지금 바로 정산) · 예약은 1건만(중복 예약 방지) */
function moveBookingBook(homeId, stage, quoteId, dateId){
  const MB = moveBookingOf(), C = D.moveBooking, won = U.won;
  if(MB.active){
    toast('🚚 이미 이사 예약이 있어요 · ' + (MB.homeName || MB.homeId) + ' ' + moveBookingStageName(MB.stage) + ' D-' + Math.max(0, Math.round(MB.moveDay || 0) - G.day) + ' <small>변경·취소 후 다시 예약하세요</small>', 'warn', 2600);
    SR.Audio.sfx('err'); return null;
  }
  const tgt = moveBookingTarget(homeId, stage);
  if(!tgt){ SR.Audio.sfx('err'); return null; }
  if(tgt.sameStage){
    toast('🏠 이미 계약 중인 집·단계예요 · ' + tgt.ic + ' ' + tgt.homeName + ' ' + tgt.stageName, 'warn', 2400);
    SR.Audio.sfx('err'); return null;
  }
  const quote = moveBookingQuoteById(quoteId), date = moveBookingDateById(dateId);
  const days = Math.max(0, Math.round(date.days));
  const moveDay = G.day + days;
  if(days === 0) return moveBookingDoSettle(moveDay, {immediate:true, homeId:homeId, stage:stage, quote:quote, date:date});   // 즉시 이사 = 지금 바로 계약·입주·이사비 정산
  MB.active = true; MB.homeId = homeId; MB.homeName = tgt.homeName; MB.stage = stage;
  MB.quoteId = quote.id; MB.quoteName = quote.name; MB.cost = quote.cost;
  MB.dateId = date.id; MB.bookDay = G.day; MB.moveDay = moveDay; MB.settledDay = 0; MB.status = 'booked'; MB.remindDay = 0;
  G.mbArm = '';
  saveProfile(); updateHUD(); SR.Audio.sfx('ok'); haptic(15);
  if(G.started){
    toast('🚚 <b>이사 예약 완료</b> · ' + tgt.ic + ' ' + tgt.homeName + ' ' + tgt.stageName + ' · ' + quote.ic + ' ' + quote.name + ' <b>' + won(quote.cost) + '</b>'
      + '<br><small>입주일 <b>Day ' + moveDay + ' (D-' + days + ')</b> · D-0 정산 때 이사비 자동 출금 → 계약·입주 전환 + 📋 입주 체크리스트 D+' + D.moveChecklist.deadlineDays + ' 자동 오픈 · D-' + C.freeCancelDays + ' 이상 무료 변경/취소 · D-1 위약금 ' + Math.round(C.penaltyD1 * 100) + '% · 당일 ' + Math.round(C.penaltySame * 100) + '%</small>', 'gold', 4600);
  }
  refreshHousingSheet(); refreshSavingsSheet();
  return {booked:true, homeId:homeId, stage:stage, quoteId:quote.id, dateId:date.id, moveDay:moveDay, days:days, cost:quote.cost};
}
/* 🚚 입주일(D-0) 정산 — 이사비 1회 멱등 출금 → 계약·입주 전환(housingMoveIn) → 📋 v45 체크리스트 D+7 자동 오픈
   opt.immediate=true: '즉시 이사' — 예약 없이 지금 바로 같은 정산을 실행
   · 이중 차감 0: MB.settledDay 가드(1회) · 이사비는 이미 현금 차감 → today.moveCost 선불 · 중개보수는 housingMoveIn이 1회 */
function moveBookingDoSettle(day, opt){
  opt = opt || {};
  const MB = G.moveBooking || moveBookingOf(), C = D.moveBooking, won = U.won;
  if(MB.settledDay > 0) return null;                                  // 멱등 — 이미 정산한 예약은 다시 차감하지 않는다
  const dd = Math.round(Number(day) || 0);
  const homeId = opt.homeId || MB.homeId, stage = opt.stage || MB.stage;
  const hm = D.homes.find(h => h.id === homeId);
  const tgt = moveBookingTarget(homeId, stage);
  const q0 = opt.quote || moveBookingQuoteById(MB.quoteId);
  if(!hm || !tgt){ MB.active = false; MB.status = 'invalid'; MB.settledDay = dd; saveProfile(); return null; }
  const curRec = G.housing && G.housing[homeId];
  const alreadySigned = !!(curRec && curRec.stage === stage);           // 같은 집·단계가 이미 계약 중이면 계약 전환 생략(방어)
  const needNow = alreadySigned ? 0 : tgt.need;
  const vanQ = moveBookingQuoteById('van');
  let quote = q0, downgraded = false;
  // 1) 현금 부족 시 안전 다운그레이드(📦 용달/반포장) 또는 예약 무산 — 차감 0 · 위약금 0
  if(Math.max(0, G.cash) < needNow + quote.cost){
    if(quote.id !== 'van' && Math.max(0, G.cash) >= needNow + vanQ.cost){ quote = vanQ; downgraded = true; }
    else {
      MB.active = false; MB.status = 'failed'; MB.settledDay = dd;
      const LTf = G.ledger && G.ledger.today;
      if(LTf) (LTf.moveBooking = LTf.moveBooking || []).push({kind:'failed', homeId:homeId, name:tgt.homeName, stage:stage, stageName:tgt.stageName, quoteName:quote.name, quoteCost:quote.cost, need:needNow, cash:Math.round(G.cash), cost:0, day:dd, joke:C.failJoke});
      if(G.started) toast('💸 <b>이사 예약 무산</b> · ' + tgt.ic + ' ' + tgt.homeName + ' ' + tgt.stageName + '<br><small>필요 ' + won(needNow + quote.cost) + ' (계약 필요금 ' + won(needNow) + ' + 이사비 ' + won(quote.cost) + ') · 보유 현금 ' + won(G.cash) + ' → 위약금 없이 예약만 취소됐어요 · 📦 용달/반포장 ' + won(vanQ.cost) + '이면 이사비를 ' + won(quote.cost - vanQ.cost) + ' 아껴요 · ' + C.failJoke + '</small>', 'warn', 5600);
      saveProfile(); updateHUD(); refreshHousingSheet();
      return {failed:true, homeId:homeId, stage:stage, day:dd};
    }
  }
  // 2) 계약·입주 전환 — 계약금·중개보수 1회 차감 + rec + 거주지 전환 + 📋 v45 moveChecklistStart(오늘 D-0 · D+7 마감)
  let ok = true;
  if(!alreadySigned) ok = housingMoveIn(homeId, stage);
  if(!ok){
    MB.active = false; MB.status = 'failed'; MB.settledDay = dd;
    if(G.started) toast('💸 <b>이사 예약 무산</b> · ' + tgt.ic + ' ' + tgt.homeName + ' ' + tgt.stageName + '<br><small>계약금이 부족해 입주를 진행할 수 없었어요 — 차감 0 · 위약금 0 · ' + C.failJoke + '</small>', 'warn', 5200);
    saveProfile(); updateHUD(); return {failed:true, homeId:homeId, stage:stage, day:dd};
  }
  if(alreadySigned){
    G.homeId = homeId; syncHomes();
    const MCx = G.moveChecklist;
    if(!(MCx && MCx.active && MCx.homeId === homeId)) moveChecklistStart(homeId, stage);
  }
  // 3) 이사비 정산 — 1회 · 이미 현금 차감 → today.moveCost 선불(이중 차감 0)
  const mentalD = quote.mental || 0, energyD = quote.energy || 0;
  const Lf = lifeOf(); Lf.mental = clamp(Lf.mental + mentalD, 0, 100);
  G.energy = clamp(G.energy + energyD, 0, 100);
  let broke = false, damage = 0;
  if(quote.breakChance > 0 && moveBookingRoll(dd, homeId, quote.id) < quote.breakChance){ broke = true; damage = r100(quote.cost * quote.breakRate); }
  const total = quote.cost + damage;
  const paid = Math.min(Math.max(0, G.cash), total);
  G.cash -= paid;
  const damagePaid = Math.max(0, paid - quote.cost);
  const dmgShort = Math.max(0, damage - damagePaid);
  const LT = G.ledger && G.ledger.today;
  const MCnow = (G.moveChecklist && G.moveChecklist.active && G.moveChecklist.homeId === homeId) ? G.moveChecklist : null;
  const rec = {kind:'settle', homeId:homeId, name:tgt.homeName, stage:stage, stageName:tgt.stageName,
    quoteId:quote.id, quoteName:quote.name, ic:quote.ic, quoteCost:quote.cost, downgraded:downgraded, originalQuote:q0.name, originalCost:q0.cost,
    broke:broke, damage:damage, damagePaid:damagePaid, damageShort:dmgShort,
    cost:paid, mental:mentalD, energy:energyD, day:dd, moveDay:dd, bookDay:(opt.immediate ? dd : Math.round(MB.bookDay || 0)), immediate:!!opt.immediate,
    alreadySigned:alreadySigned, checklistDay:(MCnow ? Math.round(MCnow.startDay || dd) : dd), checklistDeadline:(MCnow ? Math.round(MCnow.deadlineDay || 0) : 0),
    cashAfter:Math.round(G.cash), joke:quote.joke, joke2:(broke ? C.breakJokes[Math.abs(dd + homeId.length) % C.breakJokes.length] : '')};
  if(LT){
    LT.moveCost = Math.round((LT.moveCost || 0) + paid);
    (LT.moveBooking = LT.moveBooking || []).push(rec);
  }
  try { const JGf = jeonseGuardOf(); JGf.moveDoneDay = dd; JGf.movePkg = quote.id; JGf.moveCost = Math.round((JGf.moveCost || 0) + paid); JGf.moveCount = Math.floor(JGf.moveCount || 0) + 1; } catch(e){}
  MB.active = false; MB.settledDay = dd; MB.status = 'done';
  MB.count = Math.floor(MB.count || 0) + 1;
  MB.lastHomeId = homeId; MB.lastStage = stage; MB.lastQuoteId = quote.id; MB.lastMoveDay = dd; MB.lastCost = paid; MB.downgraded = downgraded;
  MB.damagePaid = Math.round((MB.damagePaid || 0) + damagePaid);
  G.mbArm = '';
  // 4) 토스트
  if(G.started){
    const t = '🚚 <b>이사 정산 완료</b> · ' + tgt.ic + ' ' + tgt.homeName + ' ' + tgt.stageName + ' 입주 · ' + quote.ic + ' ' + quote.name + ' <b>' + won(quote.cost) + '</b>'
      + (downgraded ? ' <small>(현금 부족 → ' + q0.ic + ' ' + q0.name + ' ' + won(q0.cost) + '에서 자동 변경)</small>' : '')
      + '<br><small>' + (broke ? '💥 파손 발생 — 배상 ' + won(damagePaid) + (dmgShort > 0 ? ' (미납 ' + won(dmgShort) + ')' : '') + ' · ' + rec.joke2 + ' · ' : '파손 0 · ')
      + (mentalD ? '🧠 ' + (mentalD > 0 ? '+' + mentalD : '−' + (-mentalD)) + ' · ' : '') + (energyD ? '⚡ −' + (-energyD) + ' · ' : '')
      + '📋 입주 체크리스트 D+' + D.moveChecklist.deadlineDays + ' 오픈' + (rec.checklistDeadline ? ' (Day ' + rec.checklistDeadline + ' 마감)' : '') + ' · 잔여 현금 ' + won(G.cash) + ' · ' + quote.joke + '</small>';
    toast(t, 'gold', 5600);
  }
  SR.Audio.sfx('cash'); haptic(20);
  saveProfile(); updateHUD();
  try { if(typeof checkMilestones === 'function') checkMilestones(); } catch(e){}
  try { refreshHousingSheet(); refreshSavingsSheet(); } catch(e){}
  if(G.sheetId === 'ledger'){ try { openLedger(); } catch(e){} }
  return rec;
}
/* 🚚 입주일 도래 정산 — settleLedgerDay 시작(ledgerTotals 이전)에서 호출 · moveDay 도달 시 1회 멱등 */
function moveBookingSettle(newDay){
  const MB = G.moveBooking; if(!MB || !MB.active) return null;
  const due = Math.max(0, Math.round(MB.moveDay || 0));
  if(!(due > 0) || newDay < due) return null;
  if(MB.settledDay > 0) return null;
  return moveBookingDoSettle(newDay, {});
}
/* ============ 🛎️ v72 이사 예약 D-1/D-0 · 입주 체크리스트 D-1/D-0 리마인드 ============
   settleLedgerDay 하루 전환 때 1회 멱등(같은 날 중복 0) · D-0 이사 예약은 moveBookingSettle 직전에 안내
   · 토스트는 기존 toast() 사용 → v70 탭 닫기 · v71 Enter/Space/Escape 닫기 · 최대 3장 캡 그대로 */
function moveBookingReminderOnDay(newDay){
  const MB = G.moveBooking; if(!MB || !MB.active) return null;
  const moveDay = Math.max(0, Math.round(MB.moveDay || 0)); if(!(moveDay > 0)) return null;
  const dayKey = Math.max(0, Math.round(Number(newDay) || 0));
  const dLeft = moveDay - dayKey;
  if(dLeft !== 1 && dLeft !== 0) return null;
  if(MB.remindDay === dayKey) return null;   // 같은 날 재호출 중복 0
  const C = D.moveBooking, cost = Math.max(0, Math.round(MB.cost || 0));
  const rate = dLeft >= 1 ? C.penaltyD1 : C.penaltySame;
  const penalty = r100(cost * rate);
  const home = MB.homeName || MB.homeId || '새 집';
  const stage = moveBookingStageName(MB.stage);
  MB.remindDay = dayKey;
  let msg;
  if(dLeft === 1){
    msg = '🚚 내일 이사 예정! 무료 취소·변경 마감 확인<br><small>' + home + ' ' + stage + ' · 입주일 Day ' + moveDay + ' (내일) · 지금 변경·취소하면 위약금 ' + Math.round(rate * 100) + '%' + (penalty > 0 ? ' · ' + U.won(penalty) : '') + ' · 한빛부동산에서 예약·무료 취소 마감 확인</small>';
  } else {
    msg = '🚚 오늘 이사 예정! 이사비 정산·입주 체크리스트 자동 오픈<br><small>' + home + ' ' + stage + ' · Day ' + moveDay + ' · 오늘 정산 때 이사비 ' + U.won(cost) + ' 자동 출금 → 계약·입주 전환 + 📋 입주 체크리스트 D+' + D.moveChecklist.deadlineDays + ' 시작 · 변경·취소 위약금 ' + Math.round(rate * 100) + '%</small>';
  }
  if(G.started) toast(msg, dLeft === 1 ? 'gold' : 'warn', 5200);
  return {kind:'moveBooking', dLeft:dLeft, day:dayKey, moveDay:moveDay, penalty:penalty};
}
function moveChecklistReminderOnDay(newDay){
  const MC = G.moveChecklist; if(!MC || !MC.active) return null;
  const P = D.moveChecklist;
  const doneCount = moveChecklistDoneCount(MC), total = P.items.length;
  if(doneCount >= total) return null;   // 전체 완료 시 미노출
  const rec = G.housing && G.housing[MC.homeId];
  if(!rec || (rec.stage !== 'jeonse' && rec.stage !== 'monthly')) return null;
  const due = Math.max(0, Math.round(MC.deadlineDay || 0)); if(!(due > 0)) return null;
  const dayKey = Math.max(0, Math.round(Number(newDay) || 0));
  const dLeft = due - dayKey;
  if(dLeft !== 1 && dLeft !== 0) return null;
  if(MC.remindDay === dayKey) return null;   // 같은 날 재호출 중복 0
  const left = total - doneCount;
  const leftNames = P.items.filter(it => !(MC.done && MC.done[it.id] > 0)).map(it => it.name).join(' · ');
  MC.remindDay = dayKey;
  const msg = '📋 입주 체크리스트 마감 임박! 미완료 ' + left + '건<br><small>' + (MC.name || '내 집') + ' · ' + (dLeft === 1 ? '내일 D-1' : '오늘 D-0') + ' 마감 (Day ' + due + ') · 미완료: ' + leftNames + ' · 예적금 🛡️ 카드·한빛부동산에서 1탭 완료 (확정일자 ' + U.won(P.stampCost) + ')</small>';
  if(G.started) toast(msg, 'warn', 5200);
  return {kind:'checklist', dLeft:dLeft, day:dayKey, deadlineDay:due, left:left};
}
function moveRemindersOnDay(newDay){
  const out = {day:Math.max(0, Math.round(Number(newDay) || 0)), booking:null, checklist:null};
  try{ out.booking = moveBookingReminderOnDay(newDay); }catch(e){}
  try{ out.checklist = moveChecklistReminderOnDay(newDay); }catch(e){}
  return out;
}
/* 🗑️ 예약 해제 공통 — D-2 이상 무료 · D-1 위약금 20% · 당일 30% (이미 현금 차감 → today.moveCost 선불 · 이중 차감 0) */
function moveBookingRelease(mode){
  const MB = G.moveBooking, C = D.moveBooking, won = U.won;
  if(!MB || !MB.active) return null;
  const q = moveBookingQuote(); if(!q) return null;
  const dLeft = q.dLeft, free = dLeft >= C.freeCancelDays;
  const rate = free ? 0 : (dLeft >= 1 ? C.penaltyD1 : C.penaltySame);
  const pen = free ? 0 : r100(q.cost * rate);
  let paid = 0;
  if(pen > 0){
    paid = Math.min(Math.max(0, G.cash), pen);
    G.cash -= paid;
    const LTx = G.ledger && G.ledger.today;
    const cjoke = C.cancelPenaltyJokes[Math.abs(G.day + (MB.homeId || '').length) % C.cancelPenaltyJokes.length];
    if(LTx && paid > 0){
      LTx.moveCost = Math.round((LTx.moveCost || 0) + paid);
      (LTx.moveBooking = LTx.moveBooking || []).push({kind:(mode === 'change' ? 'change' : 'cancel'), homeId:MB.homeId, name:MB.homeName, stage:MB.stage, stageName:moveBookingStageName(MB.stage),
        quoteName:q.quote.name, cost:paid, penalty:pen, rate:rate, dLeft:dLeft, day:G.day, joke:cjoke});
    }
    MB.penaltyPaid = Math.round((MB.penaltyPaid || 0) + paid);
  }
  const out = {mode:mode, homeId:MB.homeId, stage:MB.stage, quoteId:MB.quoteId, dateId:MB.dateId, name:MB.homeName, stageName:moveBookingStageName(MB.stage), quote:q.quote, dLeft:dLeft, free:free, rate:rate, penalty:pen, paid:paid};
  MB.active = false; MB.status = (mode === 'change' ? 'changing' : 'cancelled');
  if(mode !== 'change') MB.cancelCount = Math.floor(MB.cancelCount || 0) + 1;
  G.mbArm = '';
  if(G.started){
    const cj = free ? C.cancelFreeJokes[Math.abs(G.day) % C.cancelFreeJokes.length] : C.cancelPenaltyJokes[Math.abs(G.day + (MB.homeId || '').length) % C.cancelPenaltyJokes.length];
    if(mode === 'change'){
      toast('✏️ <b>이사 예약 변경</b> · ' + (free ? '무료 (D-' + Math.max(0, dLeft) + ')' : 'D-' + Math.max(0, dLeft) + ' 위약금 <b>' + won(paid) + '</b> (' + Math.round(rate * 100) + '%)') + '<br><small>' + (free ? '아래에서 집·견적·입주 희망일을 다시 고르고 예약하세요' : cj) + '</small>', free ? 'gold' : 'warn', 4200);
    } else if(pen > 0){
      toast('🗑️ <b>이사 예약 취소</b> · D-' + Math.max(0, dLeft) + ' · 위약금 <b>' + won(paid) + '</b> (' + Math.round(rate * 100) + '%' + (paid < pen ? ' · 현금 부족 미납 ' + won(pen - paid) : '') + ')<br><small>' + cj + '</small>', 'warn', 4600);
    } else {
      toast('🗑️ <b>이사 예약 취소</b> · 무료 (D-' + Math.max(0, dLeft) + ' · 위약금 0)<br><small>' + cj + '</small>', 'gold', 3600);
    }
  }
  SR.Audio.sfx('tap'); saveProfile(); updateHUD(); refreshHousingSheet(); refreshSavingsSheet();
  return out;
}
/* 🗑️ 이사 예약 취소 — D-1/당일은 2단계 확인(arm) 후 위약금 차감 */
function moveBookingCancel(){
  const MB = G.moveBooking, C = D.moveBooking, won = U.won;
  if(!MB || !MB.active) return null;
  const q = moveBookingQuote(); if(!q) return null;
  if(q.penalty > 0 && G.mbArm !== 'cancel'){
    G.mbArm = 'cancel';
    toast('⚠️ <b>D-' + Math.max(0, q.dLeft) + ' 취소 위약금 ' + won(q.penalty) + '</b> (' + Math.round(q.penaltyRate * 100) + '%)<br><small>' + C.cancelPenaltyJokes[0] + ' · 한 번 더 누르면 예약이 취소되고 위약금이 차감돼요</small>', 'warn', 4200);
    SR.Audio.sfx('tap'); refreshHousingSheet(); refreshSavingsSheet();
    return {armed:true, penalty:q.penalty};
  }
  return moveBookingRelease('cancel');
}
/* ✏️ 이사 예약 변경 — D-2 이상 무료(폼으로 되돌려 재예약) · D-1/당일은 위약금 안내 후 변경(2단계 확인) */
function moveBookingChange(){
  const MB = G.moveBooking, C = D.moveBooking, won = U.won;
  if(!MB || !MB.active) return null;
  const q = moveBookingQuote(); if(!q) return null;
  if(q.penalty > 0 && G.mbArm !== 'change'){
    G.mbArm = 'change';
    toast('⚠️ <b>D-' + Math.max(0, q.dLeft) + ' 변경은 취소 후 재예약</b> — 위약금 ' + won(q.penalty) + ' (' + Math.round(q.penaltyRate * 100) + '%)<br><small>' + C.cancelPenaltyJokes[1] + ' · 한 번 더 누르면 위약금 차감 후 아래에서 다시 고를 수 있어요</small>', 'warn', 4200);
    SR.Audio.sfx('tap'); refreshHousingSheet(); refreshSavingsSheet();
    return {armed:true, penalty:q.penalty};
  }
  const r = moveBookingRelease('change');
  if(r){ G.mbSel = {homeId:r.homeId, stage:r.stage, quoteId:r.quoteId, dateId:r.dateId}; refreshHousingSheet(); refreshSavingsSheet(); }
  return r;
}
/* 🚚 예약 선택 초안(임시 · 저장 안 함) — 견적·날짜 기본값, 유효하지 않은 선택은 정리 */
function moveBookingUiState(){
  const C = D.moveBooking;
  const sel = (G.mbSel && typeof G.mbSel === 'object') ? G.mbSel : (G.mbSel = {});
  if(!sel.quoteId || !C.quotes.some(q => q.id === sel.quoteId)) sel.quoteId = C.defaultQuoteId;
  if(!sel.dateId || !C.dateOptions.some(d => d.id === sel.dateId)) sel.dateId = C.defaultDateId;
  if(sel.homeId){
    const hm = D.homes.find(h => h.id === sel.homeId);
    if(!hm) { sel.homeId = ''; sel.stage = ''; }
    else if(sel.stage && !(hm.stages && hm.stages[sel.stage])) sel.stage = '';
  } else sel.stage = '';
  return sel;
}
/* 🚚 이사 예약 카드 재렌치 — 시트 스크롤 위치 유지 */
function refreshMoveBookingSheet(){ const sb = document.getElementById('sheetBody'); const st = sb ? sb.scrollTop : 0; refreshHousingSheet(); refreshSavingsSheet(); if(sb) sb.scrollTop = st; }
/* 🚚 한빛부동산 상단 — 이사 예약 카드 (예약 중이면 카운트다운·변경/취소, 없으면 견적 3종·입주 희망일 폼) · 44px */
function moveBookingHtml(){
  const MB = moveBookingOf(), C = D.moveBooking, mbq = moveBookingQuote(), won = U.won;
  if(mbq){
    const q = mbq.quote;
    let h = '<div class="mb-card active" data-mb-card="1" data-mb-active="1" data-mb-due="' + mbq.dLeft + '">'
      + '<div class="mb-top"><span>🚚 이사 예약 · ' + mbq.ic + ' ' + mbq.name + ' ' + mbq.stageName + '</span><em class="mb-badge">D-' + Math.max(0, mbq.dLeft) + '</em></div>'
      + '<div class="mb-sub">입주일 <b>Day ' + mbq.moveDay + ' (D-' + Math.max(0, mbq.dLeft) + ')</b> · ' + q.ic + ' ' + q.name + ' <b>' + won(q.cost) + '</b> · 예약일 Day ' + mbq.bookDay + '</div>'
      + '<div class="mb-sub">D-0 정산 때 이사비 자동 출금 → 계약·입주 전환 + 📋 입주 체크리스트 D+' + D.moveChecklist.deadlineDays + ' 자동 오픈 · ' + (mbq.freeCancel ? 'D-' + C.freeCancelDays + ' 이상 무료 변경/취소' : '⚠️ D-' + Math.max(0, mbq.dLeft) + ' — ' + (mbq.dLeft >= 1 ? 'D-1' : '당일') + ' 위약금 ' + Math.round(mbq.penaltyRate * 100) + '% (' + won(mbq.penalty) + ')') + '</div>';
    if(mbq.dLeft <= 1){
      h += '<div class="mb-warn">⚠️ <b>D-' + Math.max(0, mbq.dLeft) + ' 변경·취소는 위약금 ' + Math.round(mbq.penaltyRate * 100) + '% (' + won(mbq.penalty) + ')</b> — 이삿짐센터는 이미 마음속에서 짐을 쌌다 · 2단계 확인 후 실행</div>';
    }
    h += '<div class="mb-btns">'
      + '<button class="mb-btn" type="button" data-mb-change="1">' + (G.mbArm === 'change' ? '⚠️ 한 번 더 누르면 변경 · 위약금 ' + won(mbq.penalty) : '✏️ 예약 변경 <small>' + (mbq.freeCancel ? '무료' : '위약금 ' + Math.round(mbq.penaltyRate * 100) + '%') + '</small>') + '</button>'
      + '<button class="mb-btn danger" type="button" data-mb-cancel="1">' + (G.mbArm === 'cancel' ? '⚠️ 한 번 더 누르면 취소 · 위약금 ' + won(mbq.penalty) : '🗑️ 예약 취소 <small>' + (mbq.freeCancel ? '무료' : '위약금 ' + Math.round(mbq.penaltyRate * 100) + '%') + '</small>') + '</button>'
      + '</div></div>';
    return h;
  }
  const sel = moveBookingUiState();
  const tgt = (sel.homeId && sel.stage) ? moveBookingTarget(sel.homeId, sel.stage) : null;
  const quote = moveBookingQuoteById(sel.quoteId), date = moveBookingDateById(sel.dateId);
  let h = '<div class="mb-card" data-mb-card="1" data-mb-active="0">'
    + '<div class="mb-top"><span>🚚 이사 예약 · 포장이사 견적 3종</span><em class="mb-badge off">예약 없음</em></div>'
    + '<div class="mb-sub">입주할 집·단계를 고르고 견적과 입주 희망일을 골라 예약하세요 — D-0 정산 때 계약·이사비 자동 출금 → 입주 + 📋 입주 체크리스트 D+' + D.moveChecklist.deadlineDays + ' 자동 오픈</div>'
    + '<div class="mb-lbl">① 입주할 집</div><div class="mb-chips">'
    + D.homes.map(hm => '<button class="mb-chip' + (sel.homeId === hm.id ? ' on' : '') + '" type="button" data-mb-home="' + hm.id + '">' + hm.ic + ' ' + hm.name + '</button>').join('') + '</div>';
  if(sel.homeId){
    const hmc = D.homes.find(x => x.id === sel.homeId);
    h += '<div class="mb-lbl">② 단계</div><div class="mb-chips">'
      + ['monthly','jeonse','own'].filter(st => hmc.stages && hmc.stages[st]).map(st => {
          const tg = moveBookingTarget(hmc.id, st);
          const blocked = !!(tg && tg.sameStage);
          return '<button class="mb-chip' + (sel.stage === st ? ' on' : '') + '" type="button" data-mb-stage="' + st + '"' + (blocked ? ' disabled' : '') + '>' + moveBookingStageName(st) + ' <small>' + won(tg ? tg.due : 0) + (blocked ? ' · 계약 중' : '') + '</small></button>';
        }).join('') + '</div>';
  }
  h += '<div class="mb-lbl">③ 이사 견적</div><div class="mb-pkgs">'
    + C.quotes.map(q => { const on = sel.quoteId === q.id;
        const mTxt = q.mental > 0 ? '🧠 +' + q.mental : (q.mental < 0 ? '🧠 −' + (-q.mental) : '');
        const eTxt = q.energy < 0 ? '⚡ −' + (-q.energy) : '';
        return '<button class="mb-pkg' + (on ? ' on' : '') + '" type="button" data-mb-quote="' + q.id + '">'
          + '<span class="mb-pkg-ic">' + q.ic + '</span><b>' + q.name + '</b><span class="mb-pkg-cost">' + won(q.cost) + '</span>'
          + '<small>' + (q.breakChance > 0 ? '파손 ' + Math.round(q.breakChance * 100) + '%' : '파손 0') + (mTxt ? ' · ' + mTxt : '') + (eTxt ? ' · ' + eTxt : '') + '</small></button>';
      }).join('') + '</div>'
    + '<div class="mb-lbl">④ 입주 희망일</div><div class="mb-chips mb-dates">'
    + C.dateOptions.map(d => '<button class="mb-chip' + (sel.dateId === d.id ? ' on' : '') + '" type="button" data-mb-date="' + d.id + '">' + d.label + '</button>').join('') + '</div>';
  if(tgt){
    const days = Math.max(0, Math.round(date.days)), moveDay = G.day + days, total = tgt.need + quote.cost, short = Math.max(0, total - Math.round(G.cash));
    h += '<div class="mb-sum">계약 필요금 ' + won(tgt.need) + (tgt.brokerFee > 0 ? ' (보증금·자기자본 + 중개보수 ' + won(tgt.brokerFee) + (tgt.back > 0 ? ' − 기존 계약 환급 ' + won(tgt.back) : '') + ')' : (tgt.back > 0 ? ' (기존 계약 환급 ' + won(tgt.back) + ' 반영)' : '')) + ' + 이사비 ' + won(quote.cost) + ' = <b>' + won(total) + '</b> · 현금 ' + won(G.cash) + (short > 0 ? ' · ⚠️ ' + won(short) + ' 부족' : '') + '</div>'
      + '<div class="mb-sub">' + date.label + ' → 입주 <b>Day ' + moveDay + (days > 0 ? ' (D-' + days + ')' : ' (오늘 바로)') + '</b> · D-0 정산 때 자동 출금' + (short > 0 ? ' · 부족하면 D-0에 예약 무산(위약금 0)' : '') + '</div>';
  } else {
    h += '<div class="mb-sum">① 입주할 집과 ② 단계를 선택하세요</div>';
  }
  h += '<button class="mb-go" type="button" data-mb-book="1"' + (!tgt ? ' disabled' : '') + '>' + (date.days === 0 ? '🚚 지금 바로 이사 실행 · ' : '📅 이사 예약하기 · ') + (tgt ? quote.ic + ' ' + quote.name + ' ' + won(quote.cost) : '집·단계 선택') + '</button>'
    + '<div class="mb-note">💡 D-0(입주일) 정산 때 이사비 1회 자동 출금 → 실제 계약·입주 전환 → 📋 입주 체크리스트 D+' + D.moveChecklist.deadlineDays + ' 자동 오픈 · D-' + C.freeCancelDays + ' 이상 무료 변경/취소 · D-1 위약금 ' + Math.round(C.penaltyD1 * 100) + '% · 당일 ' + Math.round(C.penaltySame * 100) + '% · 중복 예약 불가(1건)</div>'
    + '</div>';
  return h;
}
/* ⏳ 🛡️ v34 반환 대기 보증금 행 — 예적금 탭 카드 상단 · pendingDeposit > 0일 때만 노출 (전세 계약이 없어도 미수 채권으로 표시) */
function jeonsePendingHtml(){
  const JG = jeonseGuardOf(), won = U.won;
  const pd = Math.max(0, Math.round(JG.pendingDeposit || 0));
  if(!(pd > 0)) return '';
  const day = JG.pendingReturnDay || 0, dLeft = Math.max(0, day - G.day);
  const P = D.jeonseGuard, intEst = jeonsePendingInterest(pd, 0);
  return '<div class="jg-pending" data-jg-pending="' + pd + '"><span>⏳ 반환 대기 보증금</span><b>' + won(pd) + '</b><em>D-' + dLeft + '</em></div>'
    + '<div class="jg-sub">역전세 임대인 반환 지연 미수금 · Day ' + day + ' 자동 회수 → 🏦 전세대출 선순위 상환 후 남은 금액 현금 입금 + ⏳ <b>지연이자 약 ' + won(intEst) + '</b> (연 ' + (P.pendingInterestRate * 100).toFixed(1) + '% 일할 ' + P.pendingDays + '일 · 100원 반올림 · 지연반환 손해배상 감각 · 회수일 지날수록 일할 가산)</div>';
}
/* ============ 🏠 v50 주거 현황 한눈에 허브 — 현재 주거 형태 · 월 고정비(이자+월세+관리비) · 다음 핵심 마감 1개 · 보증 상태 배지 ============
   예적금 부동산 섹션(🛡️ 전세보증보험 카드 상단) · 한빛부동산 · 내 집 시트 상단에 1~2줄 압축 스트립(신규 HUD 버튼 0 · 44px 불변).
   다음 핵심 마감은 우선순위 EOD(기한이익상실 예고) > 이사 D-N > 입주 체크리스트 D+7 > 만기(전세 계약 갱신 · 전세대출 만기) 중 가장 급한 1개만 — 정보 과부하 방지. */
function housingHubQuote(){
  const hd = housingDaily();
  const hq = jeonseGuardQuote();                 // 전세 거주가 아니면 null
  const jlq = jeonseLoanQuote();
  const jrq = jeonseRecoveryQuote();             // 🆘 v55 구상권 분할 상환 (잔여 원금 0이면 비활성)
  const mbq = moveBookingQuote();                // 🚚 v59 이사 예약 (예약 없으면 null)
  const mcq = moveChecklistQuote();              // 입주 체크리스트 비활성이면 null
  const stage = hd.stage;                        // monthly · jeonse · own · none
  const hm = (stage !== 'none') ? D.homes.find(x => x.id === hd.id) : null;
  // 월 고정비 = 월세 + 관리비 + 대출 이자 (자가 주담대는 이자 · 원리금은 참고 병기)
  let loanInt = 0, mortgageDue = 0;
  if(stage === 'own'){ loanInt = hd.mortgage ? hd.mortgageInt : (hd.loanInt || 0); mortgageDue = hd.mortgage ? hd.mortgageDue : 0; }
  else if(jlq.active) loanInt = jlq.cycleInterest;     // 전세자금대출 30게임일 이자(월 이자)
  const rent = hd.rent || 0, mgmt = hd.mgmt || 0;
  const monthly = rent + mgmt + loanInt;
  // 보증 상태 배지 — 전세보증보험 가입/거절/역전세 위험
  let insTone = 'none', insTxt = '보증 해당 없음';
  if(stage === 'jeonse' && hq){
    if(hq.refused){ insTone = 'refused'; insTxt = '🚫 보증 거절 D-' + hq.guaranteeDLeft; }
    else if(hq.covered){ insTone = 'safe'; insTxt = '🛡️ 보증 가입 D-' + hq.insuredDLeft; }
    else if(hq.risk){ insTone = 'risk'; insTxt = '⚠️ 역전세 주의 · 보증 미가입'; }
    else { insTone = 'off'; insTxt = '🛡️ 보증 미가입'; }
  } else if(stage === 'own') insTxt = '자가 · 보증 해당 없음';
  else if(stage === 'monthly') insTxt = '월세 · 보증 해당 없음';
  // 다음 핵심 마감 — 우선순위 EOD > 구상권 분할 상환 > 이사 D-N > 입주 체크리스트 D+7 > 만기 (1개만)
  let deadline = null;
  if(jlq.eodActive){
    deadline = {kind:'eod', tone:'eod', dLeft:jlq.eodDLeft, day:jlq.eodDay, label:'🚨 기한이익상실 예고',
      sub:'Day ' + jlq.eodDay + ' · 활성 연체 ' + jlq.delinquencies + '회(누적 ' + jlq.overdueCount + '회) · 미납 ' + U.won(jlq.unpaidInterest)};
  } else if(jrq && jrq.active){
    deadline = {kind:'recovery', tone:(jrq.overdue ? 'overdue' : (jrq.dLeft <= 3 ? 'warn' : 'normal')), dLeft:jrq.dLeft, day:jrq.nextPayDay,
      label:(jrq.overdue ? '⚠️ 구상권 분할 상환 연체' : '🏦 구상권 분할 상환'),
      sub:'Day ' + jrq.nextPayDay + ' · 잔여 ' + U.won(jrq.debt) + ' · 월 ' + U.won(jrq.due) + ' · ' + jrq.paidCount + '/' + jrq.termMonths + '회' + (jrq.overdue ? ' · 지연 ' + jrq.missedCount + '회' : '')};
  } else if(mbq && mbq.active){
    deadline = {kind:'booking', tone:(mbq.dLeft <= 1 ? 'warn' : 'move'), dLeft:mbq.dLeft, day:mbq.moveDay, label:'🚚 이사 예약',
      sub:'Day ' + mbq.moveDay + ' · ' + mbq.quote.ic + ' ' + mbq.quote.name + ' ' + U.won(mbq.quote.cost) + ' · ' + mbq.name + ' ' + mbq.stageName + ' 입주'};
  } else if(hq && hq.ownerOccupyNoticed && hq.moveOutDay > 0){
    deadline = {kind:'move', tone:'move', dLeft:hq.moveDLeft, day:hq.moveOutDay, label:'🏠 이사 기한',
      sub:'Day ' + hq.moveOutDay + ' · 집주인 실거주 통보 · 이사 비용 패키지 선택 필요'};
  } else if(mcq && mcq.active && !mcq.allDone){
    deadline = {kind:'checklist', tone:(mcq.missed ? 'overdue' : (mcq.dLeft <= 3 ? 'warn' : 'normal')), dLeft:(mcq.deadlineDay - G.day), day:mcq.deadlineDay,
      label:(mcq.missed ? '⚠️ 입주 체크리스트 미완료' : '📋 입주 체크리스트'),
      sub:(mcq.missed ? '대항력 미확보 · ' : 'D+' + D.moveChecklist.deadlineDays + ' 마감 Day ' + mcq.deadlineDay + ' · ') + mcq.doneCount + '/' + mcq.total + ' · ' + mcq.name};
  } else {
    const cands = [];
    if(hq && hq.renewalDay > 0 && !hq.renewalUsed) cands.push({kind:'renewal', tone:(hq.renewalDLeft <= 7 ? 'warn' : 'normal'), dLeft:hq.renewalDLeft, day:hq.renewalDay, label:'📅 전세 계약 만기',
      sub:'Day ' + hq.renewalDay + ' · 갱신 청구권 1회 · 갱신 시 +' + Math.round(D.jeonseGuard.renewalMaxRaise * 100) + '% 상한'});
    if(jlq.active && jlq.ext && jlq.ext.maturityDay > 0) cands.push({kind:'maturity', tone:(jlq.ext.maturityDLeft <= 7 ? 'warn' : 'normal'), dLeft:jlq.ext.maturityDLeft, day:jlq.ext.maturityDay, label:'🏦 전세대출 만기',
      sub:'Day ' + jlq.ext.maturityDay + ' · 잔액 ' + U.won(jlq.principal) + ' · 계약 갱신 시 함께 연장'});
    if(cands.length){ cands.sort((a, b) => a.dLeft - b.dLeft); deadline = cands[0]; }
  }
  return {stage:stage, stageName:hd.stageName, homeId:hd.id, name:hd.name, ic:(hm ? hm.ic : '🏠'), hasHome:stage !== 'none',
    rent:rent, mgmt:mgmt, loanInt:loanInt, mortgageDue:mortgageDue, monthly:monthly,
    insTone:insTone, insTxt:insTxt, deadline:deadline};
}
function housingHubDueTxt(n){ return n > 0 ? 'D-' + n : (n === 0 ? 'D-0' : 'D+' + Math.abs(n) + ' 경과'); }
function housingHubHtml(){
  const q = housingHubQuote(), won = U.won, dl = q.deadline;
  const bits = [];
  if(q.rent > 0) bits.push('월세 ' + won(q.rent));
  if(q.mgmt > 0) bits.push('관리비 ' + won(q.mgmt));
  if(q.loanInt > 0) bits.push('이자 ' + won(q.loanInt));
  if(!bits.length) bits.push('고정비 없음');
  const typeTxt = q.stage === 'none' ? '무주택 · <b>' + q.name + '</b>' : q.ic + ' <b>' + q.name + '</b> ' + q.stageName;
  const cls = (dl && (dl.kind === 'eod' || dl.tone === 'overdue')) ? ' urgent' : (dl && (dl.kind === 'move' || dl.kind === 'booking') ? ' move' : '');
  let h = '<div class="hh-card' + cls + '" data-hh-card="1" data-hh-stage="' + q.stage + '" data-hh-deadline="' + (dl ? dl.kind : 'none') + '">'
    + '<div class="hh-row1"><span class="hh-type">' + typeTxt + '</span>'
      + '<span class="hh-cost">월 고정비 <b>' + won(q.monthly) + '</b> <small>' + bits.join(' · ') + (q.mortgageDue > 0 ? ' · 주담대 원리금 ' + won(q.mortgageDue) + ' 별도' : '') + '</small></span>'
      + '<span class="hh-badge ' + q.insTone + '">' + q.insTxt + '</span></div>'
    + '<div class="hh-row2">';
  if(dl){
    h += '<span class="hh-due ' + dl.tone + '">다음 마감 · ' + dl.label + ' <b>' + housingHubDueTxt(dl.dLeft) + '</b> <small>' + dl.sub + '</small></span>';
  } else {
    h += '<span class="hh-due none">다음 마감 없음 <small>전세·대출·이사·입주 일정이 없어요</small></span>';
  }
  h += '</div></div>';
  return h;
}
/* 🛡️ 전세보증보험 & 계약갱신 카드 — 예적금 탭 부동산 섹션 (신규 HUD 버튼 0) */
function jeonseGuardHtml(secCls){
  const won = U.won, P = D.jeonseGuard, q = jeonseGuardQuote();
  const pend = jeonsePendingHtml();
  let h = '<div class="' + (secCls || 'sec-title') + '">🛡️ 전세보증보험 & 계약갱신</div>';
  if(!q){
    const rf0 = jeonseGuardRefusal();   // 🚨 v49 기한이익상실 → 보증 가입/갱신 거절 중
    return h + '<div class="jg-card off">' + pend + '<div class="jg-off-tx">전세 거주 주택 없음</div>'
      + (rf0 ? '<div class="jg-warn eod">🚫 <b>전세보증보험 가입/갱신 거절</b> — 전세대출 기한이익상실(Day ' + rf0.day + ') 이력 · Day ' + rf0.until + ' (D-' + rf0.dLeft + ')까지 새 전세 계약의 보증보험 가입이 거절돼요</div>' : '')
      + '<div class="jg-note">전세보증보험·계약갱신은 <b>전세 거주(stage jeonse)</b>일 때만 적용돼요 — 월세·자가는 해당 없음. 전세로 입주하면 보증료 연 ' + (P.premiumRate * 100).toFixed(2) + '% 보증보험 가입과 ' + P.renewalCycleDays + '일(2년) 주기 계약갱신 안내가 열려요.</div></div>'
      + moveChecklistHtml();                         // 📋 v45 월세 입주 체크리스트 (전세가 아니어도 주거/전세보증 영역에 표시)
  }
  const riskBadge = q.risk ? '<span class="jg-badge risk">⚠️ 역전세 주의</span>' : '<span class="jg-badge safe">✅ 안전</span>';
  const JLw = G.jeonseLoan;
  const jlDelW = JLw ? jeonseLoanDelinqOf(JLw) : null;
  const jlEodWarn = !!(JLw && (JLw.principal || 0) > 0 && jlDelW && jlDelW.eodActive);   // 🚨 v49 연체 3회↑ → 기한이익상실 예고
  const jlDelinqWarn = !!(JLw && (JLw.principal || 0) > 0 && (JLw.unpaidInterest || 0) > 0 && Math.floor(JLw.delinquencies || 0) >= D.jeonseLoan.delinqWarnCount);   // 🏦 v46 연체 2회↑ → 보증 갱신/신규 가입 경고
  const delinqBadge = (jlEodWarn ? '<span class="jg-badge eod">🚨 기한이익상실 예고 (D-' + jlDelW.eodDLeft + ')</span>' : '') + (jlDelinqWarn ? '<span class="jg-badge delinq">⚠️ 대출 연체로 보증 갱신 위험</span>' : '');
  const moveBtn = q.ownerOccupy
    ? '<div class="jg-occupy">' + P.ownerOccupyBadge + '</div><button class="jg-btn urgent" type="button" data-jg-move="1">🏢 이사/매수 알아보기 <small>집주인 실거주 통보 · 이사 준비</small></button>'
    : '<button class="jg-btn ghost" type="button" data-jg-move="1">🏢 이사/매수 알아보기</button>';
  h += '<div class="jg-card' + (q.risk || jlDelinqWarn ? ' warn' : '') + '" data-jg-card="' + q.homeId + '">'
    + '<div class="jg-top"><span class="jg-ic">🛡️</span><b>' + q.ic + ' ' + q.name + '</b>' + riskBadge + delinqBadge + '</div>'
    + pend
    + '<div class="jg-rows">'
      + '<div class="jg-row"><span>전세 보증금</span><b>' + won(q.deposit) + '</b><small>전세가율 ' + (q.jeonseRate * 100).toFixed(1) + '%</small></div>'
      + '<div class="jg-row"><span>현재 시세 ' + won(q.market) + ' × ' + Math.round(P.riskFactor * 100) + '%</span><b>' + won(q.safeLine) + '</b><small>' + (q.risk ? '보증금보다 ' + won(q.gap) + ' 낮음' : '보증금보다 ' + won(q.safeLine - q.deposit) + ' 여유') + '</small></div>'
    + '</div>'
    + (q.risk
        ? '<div class="jg-warn">⚠️ <b>역전세 주의</b> — 현재 시세 × ' + Math.round(P.riskFactor * 100) + '% (' + won(q.safeLine) + ') &lt; 전세 보증금 ' + won(q.deposit) + '. 만기 때 보증금 일부가 지연될 수 있어요 — 미가입이면 보증금 ' + Math.round(q.delayRate * 100) + '% 지연 + 🧠 멘탈 −' + q.mentalPenalty + ', 보증보험 가입 중이면 <b>100% 보전 + 🧠 멘탈 방어</b>.</div>'
        : '<div class="jg-ok">✅ 안전 — 현재 시세 × ' + Math.round(P.riskFactor * 100) + '% (' + won(q.safeLine) + ')가 전세 보증금 ' + won(q.deposit) + ' 이상이에요.</div>')
    + (jlDelinqWarn
        ? '<div class="jg-warn">⚠️ <b>대출 연체로 보증 갱신 위험</b> — 전세자금대출 활성 연체 ' + Math.max(1, Math.floor(JLw.delinquencies || 0)) + '회(누적 ' + Math.max(0, Math.floor(JLw.overdueCount || 0)) + '회 · ' + D.jeonseLoan.delinqWarnCount + '회↑) · 미납 연체 이자 ' + won(Math.round(JLw.unpaidInterest || 0)) + ' · 전세보증보험 갱신/신규 가입 심사에 불리해요 — 예적금 🏦 전세대출 카드의 [연체 이자 완납] 1탭으로 연체를 해제하세요.</div>'
        : '')
    + (jlEodWarn
        ? '<div class="jg-warn eod">🚨 <b>전세대출 기한이익상실 예고 (D-' + jlDelW.eodDLeft + ')</b> — 활성 연체 ' + jlDelW.delinquencies + '회(누적 ' + Math.max(0, Math.floor(JLw.overdueCount || 0)) + '회 · ' + D.jeonseLoan.eodCount + '회↑) · 기한 Day ' + jlDelW.eodDay + ' · 미납 연체 이자 ' + won(jlDelW.unpaidInterest) + ' · 기한 도과 시 💳 신용 −' + D.jeonseLoan.eodCreditPenalty + ' · 🚫 전세보증보험 가입/갱신 거절 · 🏚️ 강제 퇴거 — 예적금 🏦 카드에서 [기한이익상실 방어]</div>'
        : '')
    + '<div class="jg-box">'
      + '<div class="jg-btop"><span>🛡️ 전세보증보험 (가상 HUG형)</span><em class="' + (q.covered ? 'on' : 'off') + '">' + (q.covered ? '가입 중' : '미가입') + '</em></div>'
      + '<div class="jg-sub">보증료 연 ' + (P.premiumRate * 100).toFixed(2) + '% = <b>' + won(q.premium) + '</b> · 일 약 ' + won(q.premiumDaily) + ' · ' + P.premiumCycleDays + '일(=1년)마다 1회 일시 납부(이중 차감 0)</div>'
      + (q.refused
          ? '<div class="jg-warn eod">🚫 <b>전세보증보험 가입/갱신 거절</b> — 전세대출 기한이익상실(Day ' + q.guaranteeRefusedDay + ') 이력 · <b>Day ' + q.refusedUntil + ' (D-' + q.guaranteeDLeft + ')</b>까지 가입·갱신이 거절돼요</div>'
            + '<button class="jg-btn" type="button" data-jg-insure="on" disabled>🚫 전세보증보험 가입 거절 (D-' + q.guaranteeDLeft + ')</button>'
          : q.covered
          ? '<div class="jg-sub">보증 만료 Day ' + q.expiresDay + ' (D-' + q.insuredDLeft + ') · 다음 보증료 자동 출금 · 역전세/보증금 미반환 <b>100% 보전 + 🧠 멘탈 방어</b></div>'
            + '<button class="jg-btn ghost" type="button" data-jg-insure="off">🛡️ 보증보험 해지 <small>보증료 환불 없음</small></button>'
          : '<div class="jg-sub">가입하면 역전세·보증금 미반환 만기 이벤트에서 <b>보증금 100% 보전 + 🧠 멘탈 방어</b> (미가입 시 보증금 ' + Math.round(q.delayRate * 100) + '% 지연 + 🧠 멘탈 −' + q.mentalPenalty + ')</div>'
            + '<button class="jg-btn" type="button" data-jg-insure="on"' + (G.cash < q.premium ? ' disabled' : '') + '>🛡️ 전세보증보험 가입 · ' + won(q.premium) + (G.cash < q.premium ? ' <small>현금 부족</small>' : '') + '</button>')
    + '</div>'
    + '<div class="jg-box">'
      + '<div class="jg-btop"><span>🔄 계약갱신 (' + P.renewalCycleDays + '일 = 2년 주기)</span><em class="' + (q.renewalReady ? 'due' : q.renewalUsed ? 'off' : 'on') + '">' + (q.renewalUsed ? '청구권 사용 완료' : q.renewalReady ? '🔄 갱신 시기 도래' : 'D-' + q.renewalDLeft) + '</em></div>'
      + '<div class="jg-sub">다음 갱신일 Day ' + q.renewalDay + (q.renewalUsed ? '' : ' (D-' + q.renewalDLeft + ')') + ' · 갱신 청구권 <b>1회 보장</b> · 최대 +' + Math.round(P.renewalMaxRaise * 100) + '% 보증금 상한</div>';
  if(q.renewalReady){
    const extQ = q.ext || jeonseLoanExtendQuote();
    const extOn = !!(extQ && extQ.active && extQ.needsExt);
    const extFee = extOn ? extQ.fee : 0;
    const recalcOn = !!(G.jlExtRecalc && extOn && extQ.recalcLower);
    const canNormal = G.cash >= (q.raiseAmt + extFee);
    const rq = jeonseLoanRaiseQuote();
    h += '<div class="jg-sub">갱신 청구 시 보증금 <b>+' + Math.round(P.renewalMaxRaise * 100) + '%</b> ' + won(q.deposit) + ' → <b>' + won(q.nextDeposit) + '</b> · 추가 보증금 ' + won(q.raiseAmt) + ' (현금 ' + won(G.cash) + ')</div>';
    if(extOn){
      h += '<div class="jg-sub">🏦 <b>전세자금대출 만기 연장</b> — 잔액 ' + won(extQ.principal) + ' · 만기 Day ' + extQ.maturityDay + ' → <b>Day ' + extQ.newRenewalDay + '</b> (+' + P.renewalCycleDays + '일) · 연장 수수료 <b>' + won(extFee) + '</b> (잔액 × ' + (D.jeonseLoan.extFeeRate * 100).toFixed(1) + '% · 100원 반올림 · 최소 ' + won(D.jeonseLoan.extFeeMin) + ') · 연장 ' + (extQ.extCount + 1) + '회차</div>';
      if(extQ.recalcLower){
        h += '<button class="jg-btn ghost" type="button" data-jg-extrecalc="1">' + (G.jlExtRecalc ? '📈 만기 연장 금리 재산정: <b>켜짐</b>' : '📈 만기 연장 금리 재산정: 꺼짐') + ' <small>현재 연 ' + (extQ.rate * 100).toFixed(1) + '% → 재산정 연 ' + (extQ.recalcRate * 100).toFixed(1) + '% (현재 신용 ' + creditScore() + '점 + 기준금리 속보 · 켜면 갱신 때 적용)</small></button>';
      } else {
        h += '<div class="jg-sub">📈 금리 재산정 시 연 ' + (extQ.recalcRate * 100).toFixed(1) + '% — 현재 연 ' + (extQ.rate * 100).toFixed(1) + '%보다 낮지 않아 기존 금리 유지가 유리해요.</div>';
      }
    }
    h += '<div class="jg-btns">'
      + '<button class="jg-btn" type="button" data-jg-renew="1"' + (!canNormal ? ' disabled' : '') + '>🔄 갱신 청구 · +' + Math.round(P.renewalMaxRaise * 100) + '% (' + won(q.raiseAmt) + (extFee > 0 ? ' + 🏦 수수료 ' + won(extFee) : '') + ')' + (recalcOn ? ' <small>금리 재산정 연 ' + (extQ.recalcRate * 100).toFixed(1) + '%</small>' : '') + (!canNormal ? ' <small>현금 부족</small>' : '') + '</button>';
    if(rq && rq.addBorrow > 0 && rq.reason !== 'otherHome'){
      const rReason = ({cash:'현금 부족', noRoom:'한도 여력 없음', used:'사용 완료', notDue:'시기 전', delinquent:'⚠️ 연체 중 추가 대출 불가'})[rq.reason] || '';
      h += '<button class="jg-btn ghost" type="button" data-jg-renew-loan="1"' + (!rq.canWithLoan ? ' disabled' : '') + '>🔄 갱신 + 인상분 추가 대출 · 대출 ' + won(rq.addBorrow) + ' + 현금 ' + won(rq.cashPay) + (rq.extFee > 0 ? ' + 수수료 ' + won(rq.extFee) : '') + ' <small>새 LTV ' + Math.round(rq.ltv * 100) + '% 한도 ' + won(rq.newLimit) + ' − 기존 잔액 ' + won(rq.principal) + ' = 여력 ' + won(rq.extraRoom) + ' · 인상분 ' + won(rq.raiseAmt) + ' 중 한도 내만 · 잔액 ' + won(rq.principalAfter) + ' ≤ 한도</small>' + (rReason ? ' <small>' + rReason + '</small>' : '') + '</button>';
    }
    h += moveBtn + '</div>';
  } else {
    if(q.ownerOccupy && !q.ownerOccupyNoticed) h += '<div class="jg-sub">갱신 청구권을 이미 사용했어요 — 다음 만기는 재계약 불가, <b>이사/매수를 준비</b>하세요.</div>';
    else if(q.ownerOccupyNoticed) h += '<div class="jg-sub"><b>집주인 실거주 통보</b> — 재계약이 거절됐어요. 이사/매수를 준비하세요.</div>';
    h += '<div class="jg-btns">' + moveBtn + '</div>';
  }
  h += '</div>'
    + jeonseMoveBoxHtml(q)                           // 🏠 v40 집주인 실거주 통보 · 이사 D-N 카운트다운 · 이사 비용 패키지
    + moveChecklistHtml()                            // 📋 v45 입주 체크리스트 (전입신고 · 확정일자 ₩600 · 하자 사진 · 공과금 명의 · D+7)
    + '<div class="jg-note">🛡️ 보증료율 연 ' + (P.premiumRate * 100).toFixed(2) + '% · ' + P.premiumCycleDays + '게임일(=1년)마다 연 1회 일시 납부(일할 약 ' + won(q.premiumDaily) + ' 병기 · 이중 차감 0) · 가입 시 역전세/보증금 미반환 100% 보전 + 🧠 멘탈 방어 · 미가입 만기 이벤트 = 보증금 ' + Math.round(q.delayRate * 100) + '% 지연 + 🧠 멘탈 −' + q.mentalPenalty + '. ⏳ 중도 퇴거 시: 비역전세·보증보험 유효 → <b>100% 즉시 반환</b> / 역전세 + 미가입 → <b>' + Math.round((1 - q.pendingRate) * 100) + '% 즉시 + ' + Math.round(q.pendingRate * 100) + '% 반환 대기</b>(' + q.pendingDays + '게임일 뒤 자동 회수 · ⏳ 지연이자 연 ' + (P.pendingInterestRate * 100).toFixed(1) + '% 일할 ' + q.pendingDays + '일(100원 반올림 · 회수일 지나면 일할 가산) · 🧠 멘탈 −' + q.pendingMentalPenalty + '). 🔄 계약갱신은 ' + P.renewalCycleDays + '게임일(2년) 주기 · 갱신 청구권 1회 · 최대 +' + Math.round(P.renewalMaxRaise * 100) + '% 상한(추가 보증금은 현금→보증금 · 순자산 불변). 역전세 기준 = 현재 시세 × ' + Math.round(P.riskFactor * 100) + '% &lt; 전세 보증금. 🏦 계약 갱신 시 <b>전세자금대출 만기 연장</b>(수수료 잔액 × ' + (D.jeonseLoan.extFeeRate * 100).toFixed(1) + '% · 100원 반올림 · 현재 신용/속보 기준 금리 재산정 옵션) + 인상분 한도 내 <b>추가 대출</b>(새 보증금 × ' + Math.round(D.jeonseLoan.ltv * 100) + '% 한도 − 기존 잔액)까지.</div>'
    + '</div>';
  return h;
}

/* ============ 🏦 v35 전세자금대출 1단계 + v36 전세자금대출 2단계 (기준금리 속보 변동금리 · 저금리 대환 · 월세 전환) ============
   "전세 보증금도 빚으로 산다 — 퇴거하면 보증금에서 대출을 먼저 갚고 남은 돈만 손에 쥔다. 금리가 오르면 이자가 오르고, 신용이 오르면 갈아탄다"
   대상: 전세 거주 주택(stage === 'jeonse')만 · 자가 주담대(housing rec.loan/rec.mortgage)와 완전히 별도 관리(D.jeonseLoan · sr3d.jeonseLoan) → 이중 차감 0.
   LTV 한도 = 보증금 × 80% (100원 단위 내림) · 신용 연동 연 3.6% / 4.2% / 5.5%
   이자 = round100(잔액 × 연금리 ÷ 365 × 30게임일) · 30게임일마다 1회 자동 출금(멱등) · 현금 부족 시 연체(overdueCount++ · 신용 −10)
   퇴거/해지: 즉시 반환액에서 jeonseLoan 잔액 선순위 자동 상환 → 남은 차액만 현금 입금(v34 pendingDeposit과 정합 · 순자산 항등식 유지)
   v36 ① 변동금리: 기준금리 속보(newsFx().loanRateAdd — 인상 +0.5%p / 인하 −0.5%p / 동결 0)를 계약 기준금리(baseApr)에 더해 납입일마다 반영 · 하한 3.0% / 상한 6.5% 클램프 · 표시는 실시간
   v36 ② 저금리 대환: 신용 개선(700↑ 3.6% 등) 또는 금리 인하 속보로 신규 금리 < 현재 적용 금리일 때만 1회 수수료(잔액 × 0.5% · 100원 반올림 · 최소 0) 후 즉시 전환 · 30게임일 쿨다운 · 같거나 높으면 불가
   v36 ③ 월세 전환: 전세 계약을 월세로 — 월세 단계가 있는 집은 그 조건 그대로, 없는 집은 보증금 20%만 남기고 전환 차액을 전월세전환율 연 5%로 월세 산정 · 반환 차액은 퇴거와 동일하게 대출 선순위 상환(역전세+미가입 70/30 정합 · 이중 차감 0 · 항등식 유지) */
function jeonseLoanDefaults(){
  return {v:1, principal:0, rate:0, baseApr:0, rateType:'var', homeId:null, nextPayDay:0, overdueCount:0, totalInterestPaid:0,
    refiCount:0, refiCooldownDay:0, lastRefiDay:0, refiFeePaid:0, rateChangeDay:0, ratePrev:0, convCount:0,
    deferCount:0, lastDeferDay:0, deferUntilDay:0, deferSurcharge:0, rateAlertUid:'', rateAlertDay:0, toOwnCount:0, lastHomeId:null,
    maturityDay:0, extCount:0, lastExtDay:0, extFeePaid:0, extRecalcCount:0,
    unpaidInterest:0, delinquencies:0, delinqSinceDay:0, lastDelinqDay:0, delinqPaid:0, delinqPayCount:0,
    eodDay:0, eodNoticeDay:0, eodDefaultDay:0, eodDefaultCount:0, workoutCount:0, lastWorkoutDay:0, workoutUntilDay:0};   // 🏦 v37 유예 · 속보 알림 · 매수 전환 / 🏦 v39 만기 연장 / 🏦 v46 연체(미납 이자 · 연체 횟수 · 가산금리 · 완납 기록) / 🚨 v49 기한이익상실 예고·D-N · 긴급 분할상환 약정
}
function jeonseLoanOf(){ return G.jeonseLoan || (G.jeonseLoan = jeonseLoanDefaults()); }
function jeonseLoanClear(JL){                     // 🏦 완납/소멸 — 잔액·금리·유예·연체 상태 초기화 (누적 이자·대환/전환/매수/연장/연체 완납 기록은 유지)
  JL.principal = 0; JL.homeId = null; JL.nextPayDay = 0; JL.rate = 0; JL.baseApr = 0; JL.refiCooldownDay = 0;
  JL.deferSurcharge = 0; JL.deferUntilDay = 0; JL.deferCount = 0; JL.lastDeferDay = 0;
  JL.maturityDay = 0;                              // 🏦 v39 대출 만기 — 완납 시 0 (extCount·extFeePaid 누적 기록은 유지)
  JL.unpaidInterest = 0; JL.delinquencies = 0; JL.delinqSinceDay = 0;   // 🏦 v46 연체 상태 종료(미납 이자는 상환·선순위 정산으로 해소 · 완납 기록 delinqPaid/delinqPayCount는 유지)
  JL.eodDay = 0; JL.eodNoticeDay = 0; JL.workoutCount = 0; JL.workoutUntilDay = 0;   // 🚨 v49 기한이익상실 예고·약정 상태 종료(eodDefaultDay/Count 기록은 유지)
}
function jeonseLoanDelinqOf(JL){                  // 🏦 v46 연체 상태 — 미납 연체 이자 > 0이면 연체 중 (가산금리 +2.0%p · 대환/추가 대출 제한 · 보증 경고)
  const j = JL || G.jeonseLoan;
  const unpaid = j ? Math.max(0, Math.round(j.unpaidInterest || 0)) : 0;
  const cnt = j ? Math.max(0, Math.floor(j.delinquencies || 0)) : 0;
  const L = D.jeonseLoan;
  const cntEff = (unpaid > 0 ? Math.max(1, cnt) : 0);
  const eodActive = unpaid > 0 && cntEff >= L.eodCount;                        // 🚨 v49 장기 연체 — 기한이익상실 예고
  const eodDay = eodActive ? Math.max(0, Math.round((j && j.eodDay) || 0)) : 0;
  return {unpaidInterest:unpaid, delinquent:unpaid > 0, delinquencies:cntEff, sinceDay:(j ? Math.max(0, Math.round(j.delinqSinceDay || 0)) : 0),
    addRate:(unpaid > 0 ? L.delinqPenalty : 0), warn:(unpaid > 0 && cntEff >= L.delinqWarnCount),
    eodActive:eodActive, eodCount:L.eodCount, eodDay:eodDay, eodDLeft:(eodActive ? Math.max(0, eodDay - G.day) : 0)};
}
function jeonseLoanDeferFee(principal){ return Math.max(0, r100(Math.max(0, Math.round(Number(principal) || 0)) * D.jeonseLoan.deferAprAdd / 365 * D.jeonseLoan.deferDays)); }   // 유예 가산금리 = round100(잔액 × 연 0.5% ÷ 365 × 30게임일 · 1회)
function jeonseLoanApr(sc){                       // 신용 연동 금리: 700↑ 3.6% / 500~699 4.2% / 500↓ 5.5%
  const L = D.jeonseLoan; sc = (sc == null ? creditScore() : sc);
  if(sc >= L.goodTier) return L.goodApr;
  if(sc >= L.badTier) return L.baseApr;
  return L.badApr;
}
/* 🏦 v36 변동금리 — 기준금리 속보(newsFx().loanRateAdd: 인상 +0.5%p / 인하 −0.5%p / 동결 0)를 계약 기준금리에 더하고 하한/상한(3.0%~6.5%)으로 클램프 */
function jeonseLoanNewsAdd(){
  let add = 0; try { add = Number((newsFx().loanRateAdd) || 0); } catch(e){ add = 0; }
  const m = D.jeonseLoan.varAddMax;
  return clamp(Math.round(add * 10000) / 10000, -m, m);
}
function jeonseLoanVarClamp(r){
  const L = D.jeonseLoan;
  return Math.round(clamp(Number(r) || 0, L.varFloor, L.varCap) * 10000) / 10000;
}
function jeonseLoanContractApr(JL){               // 계약 기준금리 (신용 구간 — 실행/대환 시점 확정 · 없으면 적용 금리)
  const j = JL || jeonseLoanOf();
  if(j.baseApr > 0) return j.baseApr;
  if(j.rate > 0) return j.rate;
  return jeonseLoanApr();
}
function jeonseLoanVarRate(JL){                   // 다음 납입일(30게임일) 변동금리 = clamp(계약 기준금리 + 속보 가산)
  return jeonseLoanVarClamp(jeonseLoanContractApr(JL) + jeonseLoanNewsAdd());
}
function jeonseLoanRefiRate(){ return jeonseLoanVarClamp(jeonseLoanApr() + jeonseLoanNewsAdd()); }   // 대환 신규 금리 = 현재 신용 구간 + 속보(클램프)
function jeonseLoanRefiFee(bal){ return Math.max(0, r100(Math.max(0, Math.round(Number(bal) || 0)) * D.jeonseLoan.refiFeeRate)); }   // 대환 1회 수수료 = 잔액 × 0.5% (100원 반올림 · 최소 0)
function jeonseLoanTargetHome(){                  // 대상 주택 — 대출이 묶인 전세 계약이 살아 있으면 그 집, 아니면 현재 전세 거주 주택
  const H = G.housing || {}, JL = jeonseLoanOf();
  if(JL.principal > 0 && JL.homeId && H[JL.homeId] && H[JL.homeId].stage === 'jeonse') return JL.homeId;
  return jeonseGuardHome();
}
function jeonseLoanLimit(deposit){ return Math.floor(Math.max(0, Number(deposit) || 0) * D.jeonseLoan.ltv / 100) * 100; }   // LTV 80% 한도 (100원 단위 내림)
function jeonseLoanDailyInterest(principal, rate){ return Math.round(Math.max(0, Number(principal) || 0) * (Number(rate) || 0) / 365); }   // 일할 = 잔액 × 연금리 ÷ 365
function jeonseLoanCycleInterest(principal, rate){ return r100(Math.max(0, Number(principal) || 0) * (Number(rate) || 0) / 365 * D.jeonseLoan.cycleDays); }   // 30게임일 이자 = round100(잔액 × 연금리 ÷ 365 × 30)
function jeonseLoanQuote(){
  const JL = jeonseLoanOf(), id = jeonseLoanTargetHome();
  const rec = id ? (G.housing && G.housing[id]) : null, hm = id ? D.homes.find(x => x.id === id) : null;
  const jrec = (rec && rec.stage === 'jeonse') ? rec : null;
  const deposit = jrec ? Math.max(0, Math.round(jrec.deposit || 0)) : 0;
  const limit = jeonseLoanLimit(deposit);
  const principal = Math.max(0, Math.round(JL.principal || 0));
  const active = principal > 0;
  const room = jrec ? Math.max(0, limit - principal) : 0;
  const rateNow = jeonseLoanApr();
  const rate = active ? (JL.rate || rateNow) : rateNow;                               // 현재 적용 금리(납입일 기준 잠김)
  const newsAdd = jeonseLoanNewsAdd();
  const varRate = jeonseLoanVarClamp((active ? jeonseLoanContractApr(JL) : rateNow) + newsAdd);   // 다음 납입일 변동금리(실시간 예상 · 클램프)
  const refiRate = jeonseLoanRefiRate();                                              // 대환 신규 금리(현재 신용 + 속보)
  const refiFee = active ? jeonseLoanRefiFee(principal) : 0;
  const refiCooldownLeft = active ? Math.max(0, Math.round((JL.refiCooldownDay || 0) - G.day)) : 0;
  const refiLower = active && (refiRate + 1e-9 < rate);                               // 신규 금리가 현재보다 낮을 때만 대환 가능(역대환 차단)
  const del = jeonseLoanDelinqOf(JL);                                                 // 🏦 v46 연체 상태(미납 이자 > 0)
  const delinqAdd = del.addRate;                                                      // 연체 가산금리 연 +2.0%p (연체 기간 동안)
  const effRate = active ? Math.round((varRate + delinqAdd) * 10000) / 10000 : rateNow;   // 적용 금리 = 변동금리 + 연체 가산(비연체면 변동금리와 동일)
  const baseCycle = active ? jeonseLoanCycleInterest(principal, varRate) : 0;          // 이번 회차 기본 이자(변동금리)
  const penaltyCycle = active && del.delinquent ? jeonseLoanCycleInterest(principal, delinqAdd) : 0;   // 🏦 v46 연체 가산금리분(연 +2.0%p)
  const refiReason = !active ? 'noLoan' : del.delinquent ? 'delinquent' : !refiLower ? 'lowest' : refiCooldownLeft > 0 ? 'cooldown' : (G.cash < refiFee ? 'cash' : '');   // 🏦 v46 연체 중 대환 제한
  const nextPayDay = active ? Math.max(0, Math.round(JL.nextPayDay || 0)) : 0;
  const defer = jeonseLoanDeferQuote();                                            // 🏦 v37 보증금 반환 지연 시 1회 납입 유예
  const toOwn = jrec ? jeonseLoanToOwnQuote(id) : null;                           // 🏦 v37 같은 집 자가 매수 전환 견적
  const ext = jeonseLoanExtendQuote();                                            // 🏦 v39 전세대출 만기 연장 견적
  const raise = jrec ? jeonseLoanRaiseQuote() : null;                             // 🏦 v39 보증금 인상분 추가 대출 견적
  return {homeId:id, name:hm ? hm.name : '', ic:hm ? hm.ic : '🏠', hasJeonse:!!jrec,
    defer:defer, toOwn:toOwn, ext:ext, raise:raise,
    deposit:deposit, ltv:D.jeonseLoan.ltv, limit:limit, principal:principal, room:room, active:active,
    rate:rate, rateNow:rateNow, credit:creditScore(), rateType:'var', newsAdd:newsAdd, varRate:varRate, effRate:effRate,
    varChanged:active && Math.abs(varRate - rate) > 1e-9, varFloor:D.jeonseLoan.varFloor, varCap:D.jeonseLoan.varCap,
    refiRate:refiRate, refiFee:refiFee, refiCooldownLeft:refiCooldownLeft, refiLower:refiLower, refiReason:refiReason,
    canRefi:active && refiReason === '', refiCount:Math.max(0, Math.floor(JL.refiCount || 0)), refiFeePaid:Math.max(0, Math.round(JL.refiFeePaid || 0)),
    dailyInterest:active ? jeonseLoanDailyInterest(principal, effRate) : jeonseLoanDailyInterest(room, varRate),
    cycleInterest:active ? (baseCycle + penaltyCycle) : 0,
    penaltyInterest:penaltyCycle,
    nextPayDay:nextPayDay, dLeft:active ? Math.max(0, nextPayDay - G.day) : 0,
    overdueCount:Math.max(0, Math.floor(JL.overdueCount || 0)), totalInterestPaid:Math.max(0, Math.round(JL.totalInterestPaid || 0)),
    /* 🏦 v46 연체 — 미납 이자 · 연체 횟수 · 가산금리 · 완납 조건 */
    unpaidInterest:del.unpaidInterest, delinquent:del.delinquent, delinquencies:del.delinquencies, delinqSinceDay:del.sinceDay, delinqWarn:del.warn,
    delinqAdd:delinqAdd, delinqPenaltyRate:D.jeonseLoan.delinqPenalty, delinqMental:D.jeonseLoan.delinqMental, delinqCredit:D.jeonseLoan.penalty,
    delinqRecoverCredit:D.jeonseLoan.delinqRecoverCredit, delinqWarnCount:D.jeonseLoan.delinqWarnCount,
    delinqPaid:Math.max(0, Math.round(JL.delinqPaid || 0)), delinqPayCount:Math.max(0, Math.floor(JL.delinqPayCount || 0)),
    delinqCanPay:del.delinquent && G.cash >= del.unpaidInterest, payoff:principal + del.unpaidInterest,
    /* 🚨 v49 장기 연체 — 기한이익상실 예고(D-N) · 긴급 분할상환 약정 */
    eodActive:del.eodActive, eodCount:D.jeonseLoan.eodCount, eodDays:D.jeonseLoan.eodDays,
    eodDay:del.eodDay, eodNoticeDay:Math.max(0, Math.round(JL.eodNoticeDay || 0)), eodDLeft:del.eodDLeft,
    eodDefaultDay:Math.max(0, Math.round(JL.eodDefaultDay || 0)), eodDefaultCount:Math.max(0, Math.floor(JL.eodDefaultCount || 0)),
    eodCreditPenalty:D.jeonseLoan.eodCreditPenalty, eodMental:D.jeonseLoan.eodMental, eodGuaranteeRefuseDays:D.jeonseLoan.eodGuaranteeRefuseDays,
    workoutCount:Math.max(0, Math.floor(JL.workoutCount || 0)), workoutMax:D.jeonseLoan.workoutMax,
    workoutUntilDay:Math.max(0, Math.round(JL.workoutUntilDay || 0)), workoutDLeft:Math.max(0, Math.round((JL.workoutUntilDay || 0) - G.day)),
    workoutActive:!!(JL.workoutUntilDay > G.day), workout:jeonseLoanWorkoutQuote(JL),
    preset:Math.min(D.jeonseLoan.repayPreset, principal),
    canBorrow:!!jrec && room > 0 && !del.delinquent, borrowReason:del.delinquent ? 'delinquent' : (!!jrec && room > 0 ? '' : 'noRoom'),
    can100:active && Math.min(D.jeonseLoan.repayPreset, principal) > 0 && G.cash >= Math.min(D.jeonseLoan.repayPreset, principal),
    canAll:active && G.cash >= (principal + del.unpaidInterest)};
}
/* ============ 🚨 v49 긴급 분할상환 약정 견적 — 기한이익상실 예고(EOD) 마지막 방어선 ============
   대상: EOD 예고 상태(연체 3회↑ · 미납 연체 이자 > 0) · 대출 1건당 1회(workoutMax)
   계약금 = max(workoutMin ₩10,000, round100(미납 연체 이자 × 20%)) · 미납 연체 이자를 넘지 않음 · 계약금은 미납 이자에 충당(빚 감소 → 순자산 항등식 유지) */
function jeonseLoanWorkoutQuote(JL){
  const j = JL || G.jeonseLoan, L = D.jeonseLoan;
  if(!j) return null;
  const del = jeonseLoanDelinqOf(j);
  const unpaid = del.unpaidInterest;
  const used = Math.max(0, Math.floor(j.workoutCount || 0));
  const fee = Math.min(unpaid, Math.max(L.workoutMin, r100(unpaid * L.workoutRate)));
  const reason = !del.eodActive ? 'notEod' : used >= L.workoutMax ? 'used' : (G.cash < fee ? 'cash' : '');
  return {active:del.eodActive, used:used, max:L.workoutMax, fee:fee, unpaidBefore:unpaid, unpaidAfter:Math.max(0, unpaid - fee),
    canDo:reason === '', reason:reason, days:L.workoutDays, mental:L.workoutMental, rate:L.workoutRate, min:L.workoutMin,
    untilDay:G.day + L.workoutDays, eodDLeft:del.eodDLeft, lastWorkoutDay:Math.max(0, Math.round(j.lastWorkoutDay || 0))};
}
/* 🛠️ 긴급 분할상환 약정 — 계약금 납부 → 연체 1회로 리셋 · 🚨 EOD 예고 해제(D-30 약정 이행) · 보증 갱신 유예 1회 · 🧠 멘탈 −4 · 450ms 략 · 이중 차감 0 */
function jeonseLoanWorkout(){
  const JL = G.jeonseLoan, L = D.jeonseLoan;
  if(!JL) return 0;
  const wq = jeonseLoanWorkoutQuote(JL);
  if(!wq || !wq.active){ toast('🛠️ 긴급 분할상환 약정은 기한이익상실 예고(연체 ' + L.eodCount + '회↑) 상태에서만 쓸 수 있어요', 'warn', 2600); SR.Audio.sfx('err'); return 0; }
  if(wq.reason === 'used'){ toast('🛠️ <b>긴급 분할상환 약정 사용 완료 (' + wq.used + '/' + wq.max + '회)</b><br><small>약정 유예는 대출 1건당 1회뿐이에요 — 남은 미납 연체 이자 ' + U.won(wq.unpaidBefore) + ' 는 [연체 이자 일괄 완납]으로 해제하세요</small>', 'warn', 3200); SR.Audio.sfx('err'); return 0; }
  const nowMs = Date.now();
  if(G.jlWorkoutLockUntil && nowMs < G.jlWorkoutLockUntil) return 0;   // 중복 클릭 방지(이중 차감 0)
  if(wq.reason === 'cash'){ toast('💸 긴급 분할상환 약정 계약금 부족 · ' + U.won(wq.fee - G.cash) + ' 부족<br><small>계약금 ' + U.won(wq.fee) + ' (미납 연체 이자 ' + U.won(wq.unpaidBefore) + ' × ' + Math.round(L.workoutRate * 100) + '% · 최소 ' + U.won(L.workoutMin) + ') · 보유 현금 ' + U.won(G.cash) + '</small>', 'warn', 3000); SR.Audio.sfx('err'); return 0; }
  G.jlWorkoutLockUntil = nowMs + 450;
  const fee = wq.fee, cnt0 = Math.max(1, Math.floor(JL.delinquencies || 0));
  G.cash -= fee;
  JL.unpaidInterest = Math.max(0, wq.unpaidBefore - fee);               // 계약금은 미납 연체 이자에 충당(빚 감소 · 순자산 항등식 유지)
  JL.workoutCount = Math.floor(JL.workoutCount || 0) + 1;
  JL.lastWorkoutDay = G.day; JL.workoutUntilDay = G.day + L.workoutDays;
  JL.eodDay = 0; JL.eodNoticeDay = 0;                                   // 🚨 기한이익상실 예고 해제 · D-N 리셋
  JL.delinquencies = (JL.unpaidInterest > 0 ? 1 : 0);                  // 연체 1회로 리셋(보증 갱신 위험 배지 해제 · 보증 갱신 유예 1회)
  if(JL.unpaidInterest <= 0){ JL.delinquencies = 0; JL.delinqSinceDay = 0; }
  const Lf = lifeOf(); Lf.mental = clamp(Lf.mental - L.workoutMental, 0, 100);   // 🧠 멘탈 −4
  if(G.ledger && G.ledger.today) G.ledger.today.jlWorkoutPay = Math.round((G.ledger.today.jlWorkoutPay || 0) + fee);   // 영수증 기록(비용 아님 · 미납 이자 충당 · 이중 차감 0)
  toast('🛠️ <b>긴급 분할상환 약정 체결</b> · 계약금 ' + U.won(fee) + '<br><small>활성 연체 ' + cnt0 + '회 → 1회 리셋(누적 ' + (JL.overdueCount || 0) + '회) · 🚨 기한이익상실 예고 해제 → 약정 이행 기한 <b>Day ' + JL.workoutUntilDay + ' (D-' + L.workoutDays + ')</b> · 약정 유예 ' + JL.workoutCount + '/' + L.workoutMax + '회 사용(보증 갱신) · 미납 연체 이자 ' + U.won(wq.unpaidBefore) + ' → ' + U.won(JL.unpaidInterest) + ' · 🧠 멘탈 −' + L.workoutMental + ' · ' + L.workoutJoke + '</small>', 'gold', 5600);
  SR.Audio.sfx('complete'); haptic(22);
  saveProfile(); updateHUD(); refreshSavingsSheet(); refreshHousingSheet();
  if(G.sheetId === 'ledger') openLedger();
  return {paid:fee, unpaidBefore:wq.unpaidBefore, unpaidAfter:JL.unpaidInterest, count0:cnt0, untilDay:JL.workoutUntilDay, mental:L.workoutMental, workoutCount:JL.workoutCount};
}
/* 🏦 전세자금대출 실행 — LTV 80% 한도까지(보증금×80% − 잔액) · 현금 입금 + 대출 잔액 증가(순자산 불변) · v36 변동금리(기준금리 속보 반영) */
function jeonseLoanBorrow(){
  const JL = jeonseLoanOf(), q = jeonseLoanQuote(), L = D.jeonseLoan;
  if(!q.hasJeonse){ toast('🏦 전세 거주 주택이 없어요 — 전세자금대출은 전세 입주 시에만 실행할 수 있어요', 'warn', 2600); SR.Audio.sfx('err'); return 0; }
  if(q.delinquent){ toast('⚠️ <b>연체 중 추가 대출 불가</b> · 미납 연체 이자 ' + U.won(q.unpaidInterest) + ' 완납 후 가능<br><small>연체 ' + q.delinquencies + '회 · 연체 기간에는 추가 대출·저금리 대환이 모두 막혀요</small>', 'warn', 3200); SR.Audio.sfx('err'); return 0; }
  if(!(q.room > 0)){ toast('🏦 전세자금대출 한도 소진 · LTV ' + Math.round(L.ltv * 100) + '% 한도 ' + U.won(q.limit) + ' (잔액 ' + U.won(q.principal) + ')', 'warn', 2600); SR.Audio.sfx('err'); return 0; }
  const amt = q.room;
  const firstLoan = !(JL.principal > 0) || !(JL.baseApr > 0);
  if(firstLoan) JL.baseApr = jeonseLoanApr();     // 신규 대출(또는 v35 구세이브)만 현재 신용 구간을 계약 기준금리로 — 추가 실행은 기존 계약금리 유지(무료 재조정 방지)
  JL.principal = q.principal + amt;
  JL.rateType = 'var';
  JL.rate = jeonseLoanVarRate(JL);
  JL.homeId = q.homeId;
  if(!(JL.nextPayDay > G.day)) JL.nextPayDay = G.day + L.cycleDays;   // 첫 이자 납부일 = 오늘 + 30게임일
  if(!(JL.maturityDay > G.day)){ const jgB = G.jeonseGuard; JL.maturityDay = (jgB && jgB.renewalDay > G.day) ? Math.round(jgB.renewalDay) : G.day + D.jeonseGuard.renewalCycleDays; }   // 🏦 v39 대출 만기 = 전세 계약 갱신일
  G.cash += amt;
  toast('🏦 <b>전세자금대출 실행</b> · ' + U.won(amt) + ' 입금<br><small>' + q.ic + ' ' + q.name + ' · 보증금 ' + U.won(q.deposit) + ' × LTV ' + Math.round(L.ltv * 100) + '% = 한도 ' + U.won(q.limit) + ' · 잔액 ' + U.won(JL.principal) + ' · 연 ' + (JL.rate * 100).toFixed(1) + '% (신용 ' + creditScore() + '점 · 변동금리 하한 ' + (L.varFloor * 100).toFixed(1) + '% / 상한 ' + (L.varCap * 100).toFixed(1) + '%) · 첫 이자 Day ' + JL.nextPayDay + ' (' + U.won(jeonseLoanCycleInterest(JL.principal, JL.rate)) + ')</small>', 'gold', 4200);
  SR.Audio.sfx('cash'); haptic(20);
  saveProfile(); updateHUD(); refreshSavingsSheet(); refreshHousingSheet();
  try { if(typeof checkMilestones === 'function') checkMilestones(); } catch(e){}
  return amt;
}
/* 🏦 중도 일부(mode '100' = 100만 프리셋) / 전액 상환 — 현금 → 대출 잔액 감소(순자산 불변 · 수수료 0) */
function jeonseLoanRepay(mode){
  const JL = jeonseLoanOf(), bal = Math.round(JL.principal || 0), L = D.jeonseLoan;
  if(!(bal > 0)){ toast('🏦 상환할 전세자금대출이 없어요', null, 1800); return 0; }
  const unpaid0 = Math.max(0, Math.round(JL.unpaidInterest || 0));      // 🏦 v46 전액 상환 시 미납 연체 이자도 먼저 갚는다
  const amt = mode === 'all' ? (bal + unpaid0) : Math.min(L.repayPreset, bal);
  if(amt <= 0) return 0;
  if(G.cash < amt){ toast('💸 상환 현금이 부족해요 · ' + U.won(amt - G.cash) + ' 부족<br><small>상환 ' + U.won(amt) + (mode === 'all' && unpaid0 > 0 ? ' (대출 ' + U.won(bal) + ' + 연체 이자 ' + U.won(unpaid0) + ')' : '') + ' / 보유 현금 ' + U.won(G.cash) + '</small>', 'warn', 2600); SR.Audio.sfx('err'); return 0; }
  G.cash -= amt;
  if(mode === 'all'){
    JL.unpaidInterest = 0; JL.delinquencies = 0; JL.delinqSinceDay = 0;
    JL.principal = 0;
  } else {
    JL.principal = Math.max(0, Math.round(bal - amt));
  }
  if(JL.principal <= 0){
    if(JL.homeId) JL.lastHomeId = JL.homeId;
    jeonseLoanClear(JL);
    toast('🎉 <b>전세자금대출 완납!</b> <small>상환 ' + U.won(amt) + (unpaid0 > 0 ? ' (대출 ' + U.won(bal) + ' + 연체 이자 ' + U.won(unpaid0) + ')' : '') + ' · 남은 잔액 ₩0 · 이제 보증금 100% 내 몫</small>', 'gold', 3400);
    SR.Audio.sfx('complete'); haptic(25);
  } else {
    toast('🏦 전세자금대출 ' + (mode === 'all' ? '전액' : '중도') + '상환 ' + U.won(amt) + ' <small>남은 잔액 ' + U.won(JL.principal) + ' · 다음 이자 ' + U.won(jeonseLoanCycleInterest(JL.principal, jeonseLoanVarRate(JL))) + '</small>', 'gold', 3200);
    SR.Audio.sfx('cash'); haptic(15);
  }
  saveProfile(); updateHUD(); refreshSavingsSheet(); refreshHousingSheet();
  if(G.sheetId === 'ledger') openLedger();
  return amt;
}
/* 🏦 v36 저금리 대환(갈아타기) — 신규 금리(현재 신용 구간 + 기준금리 속보)가 현재 적용 금리보다 낮을 때만 · 1회 수수료 잔액×0.5%(100원 반올림 · 최소 0) · 30게임일 쿨다운 · 멱등 */
function jeonseLoanRefinance(){
  const JL = jeonseLoanOf(), q = jeonseLoanQuote(), L = D.jeonseLoan;
  if(!q.active){ toast('🏦 대환할 전세자금대출이 없어요', null, 1800); return 0; }
  if(q.delinquent){ toast('⚠️ <b>연체 중 저금리 대환 불가</b> · 미납 연체 이자 ' + U.won(q.unpaidInterest) + ' 완납 후 가능<br><small>연체 ' + q.delinquencies + '회 · 연체 기간에는 대환·추가 대출이 막히고 가산금리 연 +' + (L.delinqPenalty * 100).toFixed(1) + '%p가 붙어요</small>', 'warn', 3200); SR.Audio.sfx('err'); return 0; }
  if(!q.refiLower){ toast('🔄 <b>대환 불필요</b> — 현재 적용 연 ' + (q.rate * 100).toFixed(1) + '% ≤ 신규 연 ' + (q.refiRate * 100).toFixed(1) + '%<br><small>신규 금리가 현재보다 낮아야 대환할 수 있어요(역대환 차단) · 신용 ' + q.credit + '점 → 연 ' + (q.rateNow * 100).toFixed(1) + '%</small>', 'warn', 3000); SR.Audio.sfx('err'); return 0; }
  if(q.refiCooldownLeft > 0){ toast('⏳ <b>대환 쿨다운</b> · D-' + q.refiCooldownLeft + ' 후 가능<br><small>대환은 ' + L.refiCooldownDays + '게임일마다 1회 · 현재 적용 연 ' + (q.rate * 100).toFixed(1) + '% → 신규 연 ' + (q.refiRate * 100).toFixed(1) + '%</small>', 'warn', 2800); SR.Audio.sfx('err'); return 0; }
  if(G.cash < q.refiFee){ toast('💸 대환 수수료 부족 · ' + U.won(q.refiFee - G.cash) + ' 부족<br><small>수수료 = 잔액 ' + U.won(q.principal) + ' × ' + (L.refiFeeRate * 100).toFixed(1) + '% = ' + U.won(q.refiFee) + ' · 보유 현금 ' + U.won(G.cash) + '</small>', 'warn', 2800); SR.Audio.sfx('err'); return 0; }
  const nowMs = Date.now();
  if(G.jlRefiLockUntil && nowMs < G.jlRefiLockUntil) return 0;   // 중복 클릭 방지
  G.jlRefiLockUntil = nowMs + 450;
  const prev = q.rate, next = q.refiRate, fee = q.refiFee;
  G.cash -= fee;
  JL.baseApr = jeonseLoanApr();                    // 신용 회복 반영 — 계약 기준금리를 현재 신용 구간으로
  JL.rate = next;
  JL.rateType = 'var';
  JL.refiCount = Math.floor(JL.refiCount || 0) + 1;
  JL.lastRefiDay = G.day;
  JL.refiCooldownDay = G.day + L.refiCooldownDays;
  JL.refiFeePaid = Math.round((JL.refiFeePaid || 0) + fee);
  if(G.ledger && G.ledger.today) G.ledger.today.refiFee = Math.round((G.ledger.today.refiFee || 0) + fee);   // 가계부 오늘 대환 수수료(이미 현금 결제 → 선불 처리 · 이중 차감 0)
  toast('🔄 <b>저금리 대환 완료</b> · 연 ' + (prev * 100).toFixed(1) + '% → <b>연 ' + (next * 100).toFixed(1) + '%</b><br><small>잔액 ' + U.won(q.principal) + ' · 수수료 ' + U.won(fee) + ' (0.5% · 100원 반올림) · 이번 이자 ' + U.won(jeonseLoanCycleInterest(q.principal, next)) + ' (기존 ' + U.won(jeonseLoanCycleInterest(q.principal, prev)) + ') · 다음 대환 가능 Day ' + JL.refiCooldownDay + ' · 신용 ' + q.credit + '점</small>', 'gold', 4400);
  SR.Audio.sfx('cash'); haptic(18);
  saveProfile(); updateHUD(); refreshSavingsSheet(); refreshHousingSheet();
  if(G.sheetId === 'ledger') openLedger();
  try { if(typeof checkMilestones === 'function') checkMilestones(); } catch(e){}
  return {fee:fee, from:prev, rate:next, left:q.principal};
}
/* ============ 🏦 v37 ② 보증금 반환 지연 시 납입 유예(만기연장) ============
   pendingDeposit > 0(역전세 퇴거·월세 전환 후 30% 반환 대기) + 전세대출 잔액 > 0일 때 1회(30게임일) 납입 유예.
   nextPayDay +30 · 연체/신용 하락 0 · 다음 1회 이자에 유예 가산금리 연 +0.5%p(round100(잔액×0.5%÷365×30))만 가산(적용 금리 rate 불변 · 복리 누적 0).
   pendingDeposit 자동 회수(⑨) 시 잔여 전세대출 선순위 상환 → 남은 금액만 현금(이중 입금 0). */
function jeonseLoanDeferQuote(){
  const JL = jeonseLoanOf(), L = D.jeonseLoan, JG = jeonseGuardOf();
  const principal = Math.max(0, Math.round(JL.principal || 0));
  const active = principal > 0;
  const pending = Math.max(0, Math.round(JG.pendingDeposit || 0));
  const pendingReturnDay = pending > 0 ? Math.max(0, Math.round(JG.pendingReturnDay || 0)) : 0;
  const used = Math.max(0, Math.floor(JL.deferCount || 0));
  const left = Math.max(0, L.deferMax - used);
  const reason = !active ? 'noLoan' : !(pending > 0) ? 'noPending' : left <= 0 ? 'used' : '';
  const nextPayDay = active ? Math.max(0, Math.round(JL.nextPayDay || 0)) : 0;
  const from = nextPayDay > 0 ? nextPayDay : G.day;
  const hid = JL.homeId || JL.lastHomeId || jeonseLoanTargetHome();
  const hm = hid ? D.homes.find(x => x.id === hid) : null;
  return {active:active, principal:principal, homeId:hid || null, name:hm ? hm.name : '', ic:hm ? hm.ic : '🏦',
    pending:pending, pendingReturnDay:pendingReturnDay, pendingDLeft:Math.max(0, pendingReturnDay - G.day),
    nextPayDay:nextPayDay, dLeft:active ? Math.max(0, nextPayDay - G.day) : 0, from:from, to:from + L.deferDays, days:L.deferDays,
    deferAprAdd:L.deferAprAdd, surcharge:active ? jeonseLoanDeferFee(principal) : 0,
    deferCount:used, deferLeft:left, deferMax:L.deferMax, usedDay:Math.max(0, Math.round(JL.lastDeferDay || 0)),
    surchargePending:!!(JL.deferSurcharge), canDefer:reason === '', reason:reason};
}
function jeonseLoanDefer(){
  const JL = jeonseLoanOf(), q = jeonseLoanDeferQuote(), L = D.jeonseLoan;
  if(!q.active){ toast('🏦 유예할 전세자금대출이 없어요', null, 1800); SR.Audio.sfx('err'); return 0; }
  if(q.reason === 'noPending'){ toast('⏳ 보증금 반환 지연이 없어요 — 반환 대기 보증금이 있을 때만 납입 유예를 신청할 수 있어요', 'warn', 2600); SR.Audio.sfx('err'); return 0; }
  if(q.reason === 'used'){ toast('⏳ 납입 유예는 1회만 가능해요 · 이미 사용 (Day ' + q.usedDay + ')', 'warn', 2600); SR.Audio.sfx('err'); return 0; }
  const nowMs = Date.now();
  if(G.jlDeferLockUntil && nowMs < G.jlDeferLockUntil) return 0;   // 중복 클릭 방지
  G.jlDeferLockUntil = nowMs + 450;
  const from = q.from, to = q.to, fee = q.surcharge;
  JL.nextPayDay = to;
  JL.deferCount = Math.floor(JL.deferCount || 0) + 1;
  JL.lastDeferDay = G.day;
  JL.deferUntilDay = to;
  JL.deferSurcharge = 1;
  if(G.ledger && G.ledger.today){
    const LT = G.ledger.today;
    (LT.jlDefer = LT.jlDefer || []).push({homeId:q.homeId || '', name:q.name, from:from, to:to, days:L.deferDays, surcharge:fee, pending:q.pending, pendingReturnDay:q.pendingReturnDay, day:G.day});
  }
  toast('⏳ <b>전세자금대출 납입 유예 완료</b> · ' + L.deferDays + '게임일<br><small>' + (q.name ? q.name + ' · ' : '') + '이자 납입일 Day ' + from + ' → <b>Day ' + to + '</b> · 연체·신용 하락 없음 · ⏳ 반환 대기 보증금 ' + U.won(q.pending) + ' (Day ' + q.pendingReturnDay + ' 회수 → 🏦 선순위 상환) · 다음 1회 이자에 유예 가산금리 연 +' + (L.deferAprAdd * 100).toFixed(1) + '%p (' + U.won(fee) + ') · 유예 ' + JL.deferCount + '/' + L.deferMax + '회</small>', 'gold', 4800);
  SR.Audio.sfx('cash'); haptic(18);
  saveProfile(); updateHUD(); refreshSavingsSheet(); refreshHousingSheet();
  if(G.sheetId === 'ledger') openLedger();
  return {from:from, to:to, surcharge:fee};
}
/* ============ 🏦 v37 ③ 잔여 전세대출 → 같은 집 매수(주담대) 전환 ============
   전세 거주 중 같은 집을 자가로 매수할 때: 보증금 환급(역전세+보증보험 미가입은 v34 70/30 규칙 그대로 → 즉시 환급분만)
   → 🏦 전세자금대출 선순위 상환(jeonseLoanRepayAtExit) → 남은 금액만 자기자본에 보탬 → 주담대(매매가 60%) + 취득세 1.1% (housingMoveIn 'own' 재사용).
   이중 차감 0 · netWorthParts 항등식 유지(취득세만 비용) · UI 2단계 인라인 확인(G.jlToOwnArm) */
function jeonseLoanToOwnQuote(homeId){
  const rec = G.housing && G.housing[homeId]; const hm = D.homes.find(x => x.id === homeId);
  if(!rec || rec.stage !== 'jeonse' || !hm || !(hm.stages && hm.stages.own)) return null;
  const cost = homeStageCost(homeId, 'own'); if(!cost) return null;
  const ex = jeonseExitSplit(homeId);
  const deposit = Math.max(0, Math.round(rec.deposit || 0));
  const immediate = ex ? ex.immediate : deposit;
  const pending = ex ? ex.pending : 0;
  const JL = G.jeonseLoan;
  const loanBal = Math.max(0, Math.round((JL && ((JL.principal || 0) + (JL.unpaidInterest || 0))) || 0));   // 🏦 v46 연체 이자 포함
  const loanLink = (loanBal > 0 && (!JL.homeId || JL.homeId === homeId));
  const repaid = loanLink ? Math.min(loanBal, immediate) : 0;
  const cashPool = Math.max(0, immediate - repaid);
  const jrRepayPreview = jeonseRecoveryRefundPreview(cashPool, jeonseRecoveryRefundKey(G._jrSrc || 'exit', homeId));   // ⏳ v71 즉시 반환 잉여 → 기존 구상권 자동 상환 미리보기
  const equity = Math.max(0, cashPool - jrRepayPreview);
  const loanLeft = loanLink ? loanBal - repaid : loanBal;
  const price = cost.price, mortgage = cost.loan, tax = cost.tax, due = cost.due;
  const cashNeed = Math.max(0, due - equity);
  const canBuy = (G.cash + equity) >= due;
  const apr = loanRateNow(), months = mortgageTerm();
  const sch = mortgage > 0 ? mortgageSchedule(mortgage, apr, months) : null;
  return {homeId:homeId, name:hm.name, ic:hm.ic, price:price, mortgage:mortgage, tax:tax, due:due,
    deposit:deposit, immediate:immediate, pending:pending, repaid:repaid, cashPool:cashPool, jrRepayPreview:jrRepayPreview, equity:equity, loanLeft:loanLeft,
    risk:!!(ex && ex.risk), covered:!!(ex && ex.covered), cashNeed:cashNeed, canBuy:canBuy, cash:Math.round(G.cash),
    monthly:(sch ? sch.monthly : 0), months:months, apr:apr, totalInterest:(sch ? sch.totalInterest : 0)};
}
function jeonseLoanToOwn(homeId){
  JR_REFUND_LAST = null;
  const q = jeonseLoanToOwnQuote(homeId);
  if(!q){ toast('🏠 전세 거주 중인 집만 자가로 매수 전환할 수 있어요', 'warn', 2400); SR.Audio.sfx('err'); return 0; }
  if(!q.canBuy){
    toast('💸 매수 전환 자기자본 부족 · ' + U.won(q.cashNeed - G.cash) + ' 부족<br><small>필요 자기자본 ' + U.won(q.due) + ' = 보증금 환급 자기자본 ' + U.won(q.equity) + ' + 현금 ' + U.won(G.cash) + ' · 매매가 ' + U.won(q.price) + ' − 주담대 60% ' + U.won(q.mortgage) + ' + 취득세 ' + U.won(q.tax) + '</small>', 'warn', 3200); SR.Audio.sfx('err'); return 0;
  }
  G.jlToOwnArm = null;
  const ok = housingMoveIn(homeId, 'own');
  return ok ? q : 0;
}
/* ============ 🏦 v37 ① 변동금리 속보 알림 — spawnNews()에서 호출 ============
   rate_hike(+0.5%p) / rate_cut(−0.5%p) 속보 발생 시 전세자금대출 보유자(principal>0)에게만 다음 납입일 예상 이자 변동액 토스트 1회.
   멱등: 속보 인스턴스 uid(M.seq) → JL.rateAlertUid · 비보유자·동결(rate_hold) 0. */
function jeonseLoanRateAlert(n, uid){
  if(!n || (n.id !== 'rate_hike' && n.id !== 'rate_cut')) return null;
  const JL = G.jeonseLoan; if(!JL) return null;
  const principal = Math.max(0, Math.round(JL.principal || 0));
  if(!(principal > 0)) return null;
  const key = String(n.id) + '#' + (uid != null ? uid : ((G.market && G.market.seq) || 0));
  if(JL.rateAlertUid === key) return null;        // 같은 속보 인스턴스 1회만
  const from = JL.rate || jeonseLoanApr();
  const to = jeonseLoanVarRate(JL);
  const cycleFrom = jeonseLoanCycleInterest(principal, from);
  const cycleTo = jeonseLoanCycleInterest(principal, to);
  const delta = cycleTo - cycleFrom;
  JL.rateAlertUid = key; JL.rateAlertDay = G.day;
  const ahid = JL.homeId || JL.lastHomeId;
  const hm = ahid ? D.homes.find(x => x.id === ahid) : null;
  const name = hm ? hm.name : '전세자금대출';
  const hike = n.id === 'rate_hike';
  const dTxt = delta === 0 ? '변동 없음 (한도 도달)' : (delta > 0 ? '+' : '−') + U.won(Math.abs(delta));
  toast((hike ? '📈' : '📉') + ' <b>기준금리 ' + (hike ? '인상' : '인하') + ' 속보</b> · 내 전세자금대출 다음 이자 <b>' + dTxt + '</b><br><small>' + name + ' · 연 ' + (from * 100).toFixed(1) + '% → ' + (to * 100).toFixed(1) + '% · 이번 ' + U.won(cycleFrom) + ' → 다음 ' + U.won(cycleTo) + ' (30게임일) · 납입일 Day ' + (JL.nextPayDay || 0) + ' 반영 · 하한 ' + (D.jeonseLoan.varFloor * 100).toFixed(1) + '% / 상한 ' + (D.jeonseLoan.varCap * 100).toFixed(1) + '% 클램프</small>', hike ? 'warn' : 'gold', 4600);
  return {id:n.id, key:key, from:from, to:to, cycleFrom:cycleFrom, cycleTo:cycleTo, delta:delta, principal:principal};
}
/* 🏦 ⑩ 전세자금대출 이자 정산 — settleLedgerDay ⑨ 지연 보증금 회수 다음 순서(①~⑨ 유지).
   30게임일마다 1회 이자 자동 출금(멱등 · 큰 날짜 점프에도 1회만 · 소급 0) · v36 납입일 기준 변동금리(기준금리 속보 반영 · 하한/상한 클램프) 반영 · 현금 부족 시 가능한 만큼 출금 후 연체(overdueCount++ · 신용 −10은 settleLedgerDay) */
function jeonseLoanSettle(newDay){
  const JL = G.jeonseLoan; if(!JL) return null;
  const bal = Math.round(JL.principal || 0);
  if(!(bal > 0)) return null;
  if(!(JL.nextPayDay > 0)) JL.nextPayDay = newDay + D.jeonseLoan.cycleDays;
  if(newDay < JL.nextPayDay) return null;
  const L = D.jeonseLoan, hm = JL.homeId ? D.homes.find(x => x.id === JL.homeId) : null;
  const prevRate = JL.rate || jeonseLoanApr();
  const rate = jeonseLoanVarRate(JL);              // 🏦 v36 변동금리 — 납입일 기준 기준금리 속보 반영 + 하한/상한 클램프
  const rateChanged = Math.abs(rate - prevRate) > 1e-9;
  if(rateChanged){ JL.ratePrev = prevRate; JL.rateChangeDay = newDay; }
  JL.rate = rate;
  const unpaidBefore = Math.max(0, Math.round(JL.unpaidInterest || 0));
  const delinqBefore = unpaidBefore > 0;
  const penaltyRate = delinqBefore ? L.delinqPenalty : 0;                  // 🏦 v46 연체 기간 동안 연 +2.0%p 가산금리
  const baseInterest = jeonseLoanCycleInterest(bal, rate);
  const penaltyInterest = penaltyRate > 0 ? jeonseLoanCycleInterest(bal, penaltyRate) : 0;
  const deferSurcharge = JL.deferSurcharge ? jeonseLoanDeferFee(bal) : 0;   // 🏦 v37 유예 가산금리(연 +0.5%p) — 다음 1회 이자에만 가산 · 적용 금리 불변
  if(JL.deferSurcharge) JL.deferSurcharge = 0;
  const interest = baseInterest + penaltyInterest + deferSurcharge;
  const paid = Math.min(Math.max(0, Math.floor(G.cash)), interest);
  G.cash -= paid;
  JL.totalInterestPaid = Math.round((JL.totalInterestPaid || 0) + paid);
  const missed = paid < interest;
  const due = JL.nextPayDay;
  let unpaidAdded = 0, mentalPenalty = 0, joke = '', eodStarted = false;
  if(missed){
    unpaidAdded = interest - paid;
    JL.unpaidInterest = unpaidBefore + unpaidAdded;                     // 🏦 v46 미납 이자 누적(순자산 — 연체 이자 빚)
    JL.delinquencies = Math.floor(JL.delinquencies || 0) + 1;           // 연체 횟수↑ (연체 2회↑ → 보증 갱신 경고)
    JL.overdueCount = Math.floor(JL.overdueCount || 0) + 1;
    if(!(JL.delinqSinceDay > 0)) JL.delinqSinceDay = due;
    JL.lastDelinqDay = newDay;
    const Lf = lifeOf(); Lf.mental = clamp(Lf.mental - L.delinqMental, 0, 100);   // 🧠 멘탈 −6
    mentalPenalty = L.delinqMental;
    joke = L.delinqJokes[(Math.max(1, JL.delinquencies) - 1) % L.delinqJokes.length] || '';
    // 🚨 v49 장기 연체 — 연체 3회(eodCount)↑ 누적 → 기한이익상실 예고 (D-eodDays 카운트다운 시작)
    if(JL.delinquencies >= L.eodCount && !(JL.eodDay > 0)){
      JL.eodDay = newDay + L.eodDays; JL.eodNoticeDay = newDay; eodStarted = true;
    }
  } else if(unpaidBefore > 0){
    JL.unpaidInterest = unpaidBefore;                                   // 이번 회차만 납부 — 미납 잔액은 완납 버튼/상환으로 정리
  } else {
    JL.delinquencies = 0; JL.delinqSinceDay = 0;
  }
  JL.nextPayDay = due + L.cycleDays;
  while(JL.nextPayDay <= newDay) JL.nextPayDay += L.cycleDays;   // 큰 날짜 점프에도 1회만 청구(소급 0)
  return {homeId:JL.homeId, homeName:(hm ? hm.name : ''), principal:bal, rate:rate, ratePrev:prevRate, rateChanged:rateChanged, newsAdd:jeonseLoanNewsAdd(),
    interest:interest, baseInterest:baseInterest, penaltyRate:penaltyRate, penaltyInterest:penaltyInterest, deferSurcharge:deferSurcharge, paid:paid, missed:missed,
    overdueCount:JL.overdueCount || 0, dueDay:due, nextPayDay:JL.nextPayDay,
    unpaidBefore:unpaidBefore, unpaidAdded:unpaidAdded, unpaidInterest:Math.max(0, Math.round(JL.unpaidInterest || 0)),
    delinquent:((JL.unpaidInterest || 0) > 0), delinquencies:((JL.unpaidInterest || 0) > 0 ? Math.max(1, Math.floor(JL.delinquencies || 0)) : 0),
    delinqSinceDay:Math.max(0, Math.round(JL.delinqSinceDay || 0)), mentalPenalty:mentalPenalty, joke:joke,
    eodStarted:eodStarted, eodDay:Math.max(0, Math.round(JL.eodDay || 0)), eodDLeft:(JL.eodDay > 0 ? Math.max(0, Math.round(JL.eodDay) - newDay) : 0), eodCount:L.eodCount, eodDays:L.eodDays};
}
/* ============ 🏦 v46 연체 이자 1탭 완납 ============
   미납 연체 이자(unpaidInterest)를 현금으로 한 번에 완납 → 연체 상태 해제 + 가산금리(+2.0%p) 제거 + 💳 신용 +10 회복(상한 850 · 완납 1회당 1회).
   450ms 중복 클릭 락 + unpaidInterest 0 재확인으로 이중 차감 0 · 가계부 today.jlDelinqPay(비용·선불 동시 반영 → cashDue 불변 · 이중 차감 0) */
function jeonseLoanDelinqPay(){
  const JL = G.jeonseLoan, L = D.jeonseLoan;
  if(!JL) return 0;
  const unpaid = Math.max(0, Math.round(JL.unpaidInterest || 0));
  if(!(unpaid > 0)){ toast('🏦 완납할 연체 이자가 없어요', null, 1800); return 0; }
  const nowMs = Date.now();
  if(G.jlDelinqLockUntil && nowMs < G.jlDelinqLockUntil) return 0;   // 중복 클릭 방지(이중 차감 0)
  if(G.cash < unpaid){
    toast('💸 연체 이자 완납 현금 부족 · ' + U.won(unpaid - G.cash) + ' 부족<br><small>미납 연체 이자 ' + U.won(unpaid) + ' · 연체 ' + Math.max(1, Math.floor(JL.delinquencies || 0)) + '회 · 보유 현금 ' + U.won(G.cash) + '</small>', 'warn', 3000);
    SR.Audio.sfx('err'); return 0;
  }
  G.jlDelinqLockUntil = nowMs + 450;
  const cnt = Math.max(1, Math.floor(JL.delinquencies || 0));
  const since = Math.max(0, Math.round(JL.delinqSinceDay || 0));
  const eodDefended = !!(JL.eodDay > 0);   // 🚨 v49 기한이익상실 예고 상태에서 일괄 완납 → 예고 해제
  G.cash -= unpaid;
  JL.unpaidInterest = 0; JL.delinquencies = 0; JL.delinqSinceDay = 0;   // 연체 상태 해제 · 가산금리 제거
  JL.eodDay = 0; JL.eodNoticeDay = 0;                                    // 🚨 v49 기한이익상실 예고·D-N 해제
  JL.delinqPaid = Math.round((JL.delinqPaid || 0) + unpaid);
  JL.delinqPayCount = Math.floor(JL.delinqPayCount || 0) + 1;
  // 💳 신용 +10 회복 (상한 850 · 완납 1회당 1회)
  const CR = G.credit || (G.credit = creditDefaults());
  let creditGain = 0;
  if(CR.score < D.credit.recoverCap) creditGain = creditAddScore(Math.min(L.delinqRecoverCredit, D.credit.recoverCap - CR.score));
  if(G.ledger && G.ledger.today){
    const LT = G.ledger.today;
    LT.jlDelinqPay = Math.round((LT.jlDelinqPay || 0) + unpaid);          // 이미 현금 결제 → ledgerTotals 비용·선불 동시 반영(이중 차감 0)
    LT.jlDelinqCredit = Math.round((LT.jlDelinqCredit || 0) + creditGain);
  }
  const rateAfter = jeonseLoanVarRate(JL);
  toast((eodDefended ? '🚨 <b>기한이익상실 방어 — 전세자금대출 연체 이자 일괄 완납</b> · ' : '✅ <b>전세자금대출 연체 이자 완납</b> · ') + U.won(unpaid) + '<br><small>연체 ' + cnt + '회 해소(Day ' + since + '~' + G.day + ')' + (eodDefended ? ' · 🚨 기한이익상실 예고(D-0) 해제' : '') + ' · 연체 가산금리 연 +' + (L.delinqPenalty * 100).toFixed(1) + '%p 제거 → 적용 연 ' + (rateAfter * 100).toFixed(1) + '% · 💳 신용 ' + (creditGain > 0 ? '+' + creditGain + ' → ' + CR.score + '점' : '이미 상한 ' + CR.score + '점 — 추가 회복 없음') + ' · 🗣️ "연체 이자는 갚았다 — 사라진 신용점수는 천천히 돌아올 뿐이다."</small>', 'gold', 4800);
  SR.Audio.sfx('complete'); haptic(22);
  saveProfile(); updateHUD(); refreshSavingsSheet(); refreshHousingSheet();
  if(G.sheetId === 'ledger') openLedger();
  return {paid:unpaid, creditGain:creditGain, count:cnt, rateAfter:rateAfter, eodDefended:eodDefended};
}
/* ============ 🚨 v49 전세대출 기한이익상실(EOD) D-0 — 비파괴 강제 퇴거 ============
   연체 3회↑ 장기 연체 → 🚨 기한이익상실 예고(D-15) → 기한(D-0) 도달 시:
   ① 💳 신용 −60 대폭 하락 (CR.delinquencies++) · 🧠 멘탈 −10
   ② 🚫 전세보증보험 가입/갱신 거절 365게임일 (jeonseGuard.guaranteeRefusedDay = newDay · 보증 즉시 무효)
   ③ 강제 퇴거 — 보증금 반환에서 전세대출(연체 이자 우선) 선순위 상환 → 현금 부족 시 원룸 월세 → 고시원 월세 → 반지하 안전 이동
   영구 게임오버·데이터 삭제 0 · 멱등(eodDay=0 · eodDefaultDay) · settleLedgerDay 시작(ledgerTotals 이전)에서 실행 → 이사·비용 선불 정합 */
function jeonseLoanEodSettle(newDay){
  const JL = G.jeonseLoan; if(!JL) return null;
  const due = Math.max(0, Math.round(JL.eodDay || 0));
  if(!(due > 0) || newDay < due) return null;
  const unpaid = Math.max(0, Math.round(JL.unpaidInterest || 0));
  const cnt = Math.max(0, Math.floor(JL.delinquencies || 0));
  const L = D.jeonseLoan;
  if(!(unpaid > 0) || cnt < L.eodCount){ JL.eodDay = 0; JL.eodNoticeDay = 0; return null; }   // 이미 해제된 예고 — 정리만
  const hid = jeonseGuardHome();
  JL.eodDay = 0; JL.eodNoticeDay = 0;
  JL.eodDefaultDay = newDay; JL.eodDefaultCount = Math.floor(JL.eodDefaultCount || 0) + 1;
  const Lf = lifeOf(); Lf.mental = clamp(Lf.mental - L.eodMental, 0, 100);   // 🧠 멘탈 −10
  const JG0 = jeonseGuardOf(); JG0.insured = false; JG0.paidAt = 0; JG0.expiresDay = 0;   // 🚫 보증 즉시 무효
  // 🏚️ 강제 퇴거 — 보증금 반환에서 대출 선순위 상환 → 현금 부족 시 안전 다운그레이드(원룸 월세 → 고시원 월세 → 반지하)
  let mv = null;
  if(hid){ G._jrSrc = 'eod'; try { mv = jeonseMoveOut('downgrade', {auto:true, openHomes:false, force:true, newDay:newDay}); } catch(e){ mv = null; } G._jrSrc = ''; }
  const JG = jeonseGuardOf(); JG.guaranteeRefusedDay = newDay;              // 🚫 보증 가입/갱신 거절 시작 (지워진 보증 상태 뒤에 다시 기록)
  const out = {day:newDay, dueDay:due, homeId:hid, move:mv, mentalPenalty:L.eodMental, creditPenalty:L.eodCreditPenalty,
    refusedUntil:newDay + L.eodGuaranteeRefuseDays, downgradeTo:(mv ? mv.downgradeTo : ''), downgradeLabel:(mv ? mv.downgradeLabel : ''), residualDebt:(mv ? (mv.residualDebt || 0) : 0),
    joke:L.eodJokes[Math.max(0, (Math.floor(JL.eodDefaultCount || 1) - 1)) % L.eodJokes.length] || ''};
  if(G.started){
    toast('🚨 <b>기한이익상실(EOD) — 강제 퇴거</b> · ' + (mv ? mv.name : '전세') + ' · 연체 ' + cnt + '회<br><small>기한 Day ' + due + ' 도과 · 💳 신용 −' + L.eodCreditPenalty + ' · 🧠 멘탈 −' + L.eodMental + ' · 🚫 전세보증보험 가입/갱신 거절 (Day ' + out.refusedUntil + '까지) · 보증금에서 🏦 전세대출 선순위 상환' + (mv && mv.downgraded ? ' → 💸 현금 부족 · ' + mv.downgradeLabel + ' 안전 이동(월세 ' + U.won((mv.downgradeRent || 0) + (mv.downgradeMgmt || 0)) + ')' : '') + (out.residualDebt > 0 ? ' · 🆘 잔여 원금 ' + U.won(out.residualDebt) + ' → 기한이익상실 대위변제·구상권 분할 상환(월 ' + U.won((G.jeonseRecovery && G.jeonseRecovery.monthly) || 0) + ')' : '') + ' · 영구 게임오버 없음 — 다시 일어서면 돼요 · ' + out.joke + '</small>', 'warn', 6400);
  }
  return out;
}
function jeonseLoanPayoffPreview(homeId, amount){  // 퇴거 시 선순위 상환될 전세자금대출 금액 (미리보기 · housingRefundAmount 공용)
  const JL = G.jeonseLoan; if(!JL) return 0;
  const bal = Math.max(0, Math.round(JL.principal || 0));
  const unpaid = Math.max(0, Math.round(JL.unpaidInterest || 0));
  if(!(bal + unpaid > 0)) return 0;
  if(JL.homeId && JL.homeId !== homeId) return 0;
  return Math.min(bal + unpaid, Math.max(0, Math.round(Number(amount) || 0)));
}
let JR_REFUND_LAST = null;   // ⏳ v71 마지막 즉시 반환 자동 상환 내역 (퇴거·이사 기록용 · 저장 안 함)
function jeonseLoanRepayAtExit(homeId, immediate, src){   // 🏠 퇴거/해지 정산 — 즉시 반환액에서 대출 잔액(＋v46 연체 이자) 선순위 자동 상환 → 남은 차액만 현금 입금
  const bal = Math.max(0, Math.round((G.jeonseLoan && G.jeonseLoan.principal) || 0));
  const unpaid = Math.max(0, Math.round((G.jeonseLoan && G.jeonseLoan.unpaidInterest) || 0));
  const amt = Math.max(0, Math.round(Number(immediate) || 0));
  const key = jeonseRecoveryRefundKey(src, homeId);
  JR_REFUND_LAST = null;
  const applyJr = (pool)=>{   // ⏳ v71 즉시 반환 보증금 잉여 → 기존 구상권 자동 상환(토글 ON · 1회 멱등 · 남은 금액만 현금)
    const jr = jeonseRecoveryOnRecovery(pool, {key:key, clearedType:'refund'});
    if(jr.applied > 0){
      JR_REFUND_LAST = {homeId:homeId || '', src:src || 'exit', key:key, day:G.day, jrRepaid:jr.applied, jrCleared:jr.cleared, jrCredit:jr.credit, jrLeft:jr.left};
      if(G.ledger && G.ledger.today){ const LT = G.ledger.today; LT.jrRefundPay = Math.round((LT.jrRefundPay || 0) + jr.applied); LT.jrRefundCount = Math.floor((LT.jrRefundCount || 0) + 1); if(jr.cleared) LT.jrRefundCleared = Math.floor((LT.jrRefundCleared || 0) + 1); if(jr.credit > 0) LT.jrRefundCredit = Math.round((LT.jrRefundCredit || 0) + jr.credit); }
    }
    return {jrRepaid:jr.applied, jrCleared:jr.cleared, jrCredit:jr.credit, jrLeft:jr.left, jrSkipped:jr.skipped, cashOut:Math.max(0, pool - jr.applied)};
  };
  if(!G.jeonseLoan || !(bal + unpaid > 0) || (G.jeonseLoan.homeId && G.jeonseLoan.homeId !== homeId)){
    const jr0 = applyJr(amt);        // 🏦 대출 lien 없음 — 즉시 반환액 전체가 잉여 (기존 구상권만 안전 상환 · 새 구상권 0)
    return {repaid:0, cashBack:jr0.cashOut, cashBackBeforeJr:amt, left:bal, residualDebt:0, movedToRecovery:false, unpaidPaid:0, unpaidLeft:unpaid,
      jrRepaid:jr0.jrRepaid, jrCleared:jr0.jrCleared, jrCredit:jr0.jrCredit, jrLeft:jr0.jrLeft, jrKey:key};
  }
  const JL = G.jeonseLoan;
  const repaid = Math.min(bal + unpaid, amt), cashBack = amt - repaid;
  const payUnpaid = Math.min(unpaid, repaid);                        // 🏦 v46 연체 이자 먼저 → 나머지 원금 상환
  JL.unpaidInterest = unpaid - payUnpaid;
  if(JL.unpaidInterest <= 0){ JL.unpaidInterest = 0; JL.delinquencies = 0; JL.delinqSinceDay = 0; }
  const payPrincipal = repaid - payUnpaid;
  JL.principal = bal - payPrincipal;
  const left = JL.principal;
  if(JL.homeId === homeId || !JL.homeId){ if(homeId) JL.lastHomeId = homeId; JL.homeId = null; }
  const unpaidLeft = Math.max(0, Math.round(JL.unpaidInterest || 0));
  if(left > 0 || unpaidLeft > 0){
    // 🆘 v55 보증금으로도 다 못 갚은 잔여 원금 → 기한이익상실 대위변제/구상권으로 이관 (전세대출 잔액 0으로 정리 → 중복 차감 0 · 순자산 항등식 유지)
    const residual = Math.round(left + unpaidLeft);
    if(homeId) JL.lastHomeId = homeId;
    JL.principal = 0; JL.unpaidInterest = 0; JL.delinquencies = 0; JL.delinqSinceDay = 0; JL.eodDay = 0; JL.eodNoticeDay = 0; JL.homeId = null;
    jeonseLoanClear(JL);
    const hm = homeId ? D.homes.find(x => x.id === homeId) : null;
    const rec = jeonseRecoveryStart(residual, {source: src || 'exit', homeId: homeId || '', homeName: hm ? hm.name : ''});
    // ⏳ v71 새 구상권을 발생시키는 거래 자체에서는 자동 상환 미실행 (cashBack 0 · 자기 이중 차감 0 · 기존 구상권도 건드리지 않음)
    return {repaid:repaid, cashBack:cashBack, cashBackBeforeJr:cashBack, left:0, residualDebt:residual, movedToRecovery:true, recovery:rec, unpaidPaid:payUnpaid, unpaidLeft:0,
      jrRepaid:0, jrCleared:false, jrCredit:0, jrLeft:(rec ? Math.round(rec.residualDebt || 0) : residual), jrKey:key};
  }
  if(left <= 0 && unpaidLeft <= 0){ jeonseLoanClear(JL); }
  const jr = applyJr(cashBack);     // ⏳ v71 대출 전액 상환 후 남은 즉시 반환 보증금 잉여에서 기존 구상권 자동 상환 (새 구상권 생성 거래는 위에서 cashBack 0 → 여기 도달 안 함)
  return {repaid:repaid, cashBack:jr.cashOut, cashBackBeforeJr:cashBack, left:left, residualDebt:0, movedToRecovery:false, unpaidPaid:payUnpaid, unpaidLeft:unpaidLeft,
    jrRepaid:jr.jrRepaid, jrCleared:jr.jrCleared, jrCredit:jr.jrCredit, jrLeft:jr.jrLeft, jrKey:key};
}
/* ============ 🏦 v36 월세 전환 (전세 → 월세 다운그레이드) ============
   같은 집 전세 계약을 월세로: 월세 단계가 있는 집(원룸·오피스텔)은 그 월세 조건 그대로, 없는 집(반포·트리마제)은 보증금 convKeepRate(20%)만 남기고 전환 차액을 전월세전환율 연 5%로 월세 산정.
   반환 차액 = 보증금 − 새 보증금 → 퇴거와 동일하게 역전세+보증보험 미가입이면 70% 즉시 / 30% 반환 대기(+🧠 멘탈 −10) · 대출은 선순위 자동 상환(jeonseLoanRepayAtExit 재사용 · 이중 차감 0 · netWorthParts 항등식 유지) */
function jeonseLoanConvertQuote(homeId){
  const rec = G.housing && G.housing[homeId]; const hm = D.homes.find(x => x.id === homeId);
  if(!rec || rec.stage !== 'jeonse' || !hm) return null;
  const L = D.jeonseLoan, P = D.jeonseGuard;
  const deposit = Math.max(0, Math.round(rec.deposit || 0));
  const mstage = hm.stages && hm.stages.monthly;
  const jstage = hm.stages && hm.stages.jeonse || {};
  let newDeposit, rent, mgmt, mode;
  if(mstage){                                      // 월세 단계가 있는 집 → 그 월세 조건 그대로
    newDeposit = Math.max(0, Math.round(mstage.deposit || 0));
    rent = Math.max(0, Math.round(mstage.rent || 0));
    mgmt = Math.max(0, Math.round(mstage.mgmt != null ? mstage.mgmt : (jstage.mgmt || 0)));
    mode = 'stage';
  } else {                                         // 월세 단계 없는 집 → 보증금 20% 유지 + 전월세전환율 연 5%
    newDeposit = Math.max(0, r100(deposit * L.convKeepRate));
    rent = Math.max(0, r100(Math.max(0, deposit - newDeposit) * L.convAnnualRate / 12));
    mgmt = Math.max(0, Math.round(jstage.mgmt || 0));
    mode = 'rate';
  }
  if(newDeposit >= deposit){ newDeposit = 0; rent = Math.max(rent, 0); }   // 보증금이 월세 보증금보다 작은 예외 → 보증금 0으로 전환
  const returned = Math.max(0, deposit - newDeposit);                        // 반환 차액
  const JG = jeonseGuardOf();
  const market = homeMarketValue(homeId), safeLine = r100(market * P.riskFactor), risk = safeLine < deposit;
  const covered = !!(JG.insured && (JG.expiresDay || 0) > G.day);
  const pending = (risk && !covered && returned > 0) ? Math.min(returned, r100(returned * P.pendingRate)) : 0;   // v34와 정합: 역전세+미가입 → 반환 차액의 30% 지연
  const immediate = returned - pending;
  const loanBal = Math.max(0, Math.round((G.jeonseLoan && ((G.jeonseLoan.principal || 0) + (G.jeonseLoan.unpaidInterest || 0))) || 0));   // 🏦 v46 연체 이자 포함
  const loanLink = (loanBal > 0 && (!G.jeonseLoan.homeId || G.jeonseLoan.homeId === homeId));
  const repaid = loanLink ? Math.min(loanBal, immediate) : 0;
  const cashPool = Math.max(0, immediate - repaid);
  const jrRepayPreview = jeonseRecoveryRefundPreview(cashPool, jeonseRecoveryRefundKey('convert', homeId));   // ⏳ v71 즉시 반환 잉여 → 기존 구상권 자동 상환 미리보기
  const cashBack = Math.max(0, cashPool - jrRepayPreview);
  const loanLeft = loanLink ? loanBal - repaid : loanBal;
  return {homeId:homeId, name:hm.name, ic:hm.ic, mode:mode, deposit:deposit, newDeposit:newDeposit, rent:rent, mgmt:mgmt,
    returned:returned, immediate:immediate, pending:pending, repaid:repaid, cashPool:cashPool, jrRepayPreview:jrRepayPreview, cashBack:cashBack, loanLeft:loanLeft,
    risk:risk, covered:covered, daily:r100((rent + mgmt) / 30), mentalPenalty:(pending > 0 ? P.pendingMentalPenalty : 0),
    canConvert: returned > 0};
}
function jeonseLoanConvertToMonthly(homeId){
  JR_REFUND_LAST = null;
  const q = jeonseLoanConvertQuote(homeId);
  if(!q){ toast('🏠 전세 계약 중인 집만 월세로 전환할 수 있어요', 'warn', 2400); SR.Audio.sfx('err'); return 0; }
  if(!q.canConvert){ toast('🏠 전환할 보증금 차액이 없어요', 'warn', 2200); return 0; }
  G.jlConvArm = null;
  // 1) 반환 차액에서 전세자금대출 선순위 자동 상환 (퇴거와 같은 함수 재사용 · 이중 차감 0 · v55 잔여 원금은 구상권 분할 상환으로 이관)
  const jlRepay = jeonseLoanRepayAtExit(homeId, q.immediate, 'convert');
  // 2) 계약을 월세 단계로 갱신 (rec.rent/rec.mgmt = 월세 단계 없는 집도 일할 계산에 반영)
  const rec = G.housing[homeId];
  rec.stage = 'monthly'; rec.deposit = q.newDeposit; rec.rent = q.rent; rec.mgmt = q.mgmt;
  rec.convFrom = 'jeonse'; rec.convDay = G.day;
  if(G.jeonseLoan) G.jeonseLoan.convCount = Math.floor(G.jeonseLoan.convCount || 0) + 1;
  // 3) 즉시 반환 차액 입금(선순위 상환 후 차액) · 30% 지연분은 pendingDeposit 이관 + 🧠 멘탈 −10 (v34 정합)
  G.cash += jlRepay.cashBack;
  let mcPen = null;
  if(q.pending > 0){
    const JGx = jeonseGuardOf();
    JGx.pendingDeposit = Math.round((JGx.pendingDeposit || 0) + q.pending);
    try { mcPen = moveChecklistPenaltyApply('convert'); } catch(e){}   // 📋 v45 대항력 미확보 → 반환 대기 +15일 · 🧠 멘탈 −5
    JGx.pendingReturnDay = G.day + D.jeonseGuard.pendingDays + (mcPen ? mcPen.extraDays : 0);
    const Lx = lifeOf(); Lx.mental = clamp(Lx.mental - D.jeonseGuard.pendingMentalPenalty - (mcPen ? mcPen.mental : 0), 0, 100);
  }
  try { jeonseGuardOnHousingChange(homeId, 'monthly'); } catch(e){}
  try { moveChecklistOnHousingGone(homeId); } catch(e){}   // 📋 v45 전세 계약 → 월세 전환: 전세 입주 체크리스트 종료(새 월세 계약 체크리스트는 새 입주 시)
  // 4) 가계부 오늘 전환 내역
  if(G.ledger && G.ledger.today){
    const LH = G.ledger.today;
    (LH.jlConv = LH.jlConv || []).push({homeId:homeId, name:q.name, deposit:q.deposit, newDeposit:q.newDeposit, returned:q.returned, immediate:q.immediate,
      pending:q.pending, repaid:jlRepay.repaid, cashBack:jlRepay.cashBack, loanLeft:jlRepay.left, residualDebt:(jlRepay.residualDebt || 0),
      jrRepaid:(jlRepay.jrRepaid || 0), jrCleared:!!jlRepay.jrCleared, jrCredit:(jlRepay.jrCredit || 0), jrLeft:(jlRepay.jrLeft || 0), rent:q.rent, mgmt:q.mgmt, daily:q.daily, day:G.day, mode:q.mode});
  }
  const pendTxt = q.pending > 0 ? ' · ⏳ 30% ' + U.won(q.pending) + ' 반환 대기(Day ' + jeonseGuardOf().pendingReturnDay + ') · 🧠 멘탈 −' + (q.mentalPenalty + (mcPen ? mcPen.mental : 0)) + (mcPen ? ' · 📋 대항력 미확보 +' + mcPen.extraDays + '일' : '') : '';
  const jrRec = jlRepay.movedToRecovery ? (G.jeonseRecovery || null) : null;
  const repTxt = jlRepay.repaid > 0 ? ' · 🏦 대출 선순위 상환 ' + U.won(jlRepay.repaid) + (jlRepay.residualDebt > 0 ? ' (전액 상환 후 잔여 ' + U.won(jlRepay.residualDebt) + ')' : ' 완납') : '';
  const jrTxt = ((jrRec && jrRec.residualDebt > 0) ? ' · 🆘 <b>잔여 원금 ' + U.won(jrRec.residualDebt) + ' → 기한이익상실 대위변제·구상권 분할 상환 시작</b> (월 ' + U.won(jrRec.monthly) + ' · ' + jrRec.termMonths + '개월 원리금 균등 · 6/12/24 선택 가능)' : '') + jrRefundTxt(jlRepay);
  toast('🔄 <b>전세 → 월세 전환 완료</b> · ' + q.name + '<br><small>보증금 ' + U.won(q.deposit) + ' → ' + U.won(q.newDeposit) + ' · 반환 ' + U.won(q.returned) + (q.pending > 0 ? ' (즉시 ' + U.won(q.immediate) + ')' : '') + ' → 현금 입금 ' + U.won(jlRepay.cashBack) + repTxt + pendTxt + ' · 월세 ' + U.won(q.rent) + ' + 관리비 ' + U.won(q.mgmt) + ' (일 ' + U.won(q.daily) + ')' + jrTxt + '</small>', q.pending > 0 ? 'warn' : 'gold', (jrRec || jlRepay.jrRepaid > 0) ? 6000 : 5000);
  SR.Audio.sfx('cash'); haptic(20);
  saveProfile(); updateHUD(); refreshSavingsSheet(); refreshHousingSheet();
  if(G.sheetId === 'ledger') openLedger();
  try { if(typeof checkMilestones === 'function') checkMilestones(); } catch(e){}
  return jlRepay;
}
/* 🏦 전세자금대출 현황 카드 — 예적금 탭 🛡️ 전세보증보험 & 계약갱신 카드 바로 아래 (신규 HUD 버튼 0) */
function jeonseLoanHtml(secCls){
  const won = U.won, L = D.jeonseLoan, q = jeonseLoanQuote();
  let h = '<div class="' + (secCls || 'sec-title') + '">🏦 전세자금대출 현황</div>';
  if(!q.active && !q.hasJeonse){
    return h + '<div class="jl-card off"><div class="jl-off-tx">전세 거주 주택 없음</div>'
      + '<div class="jl-note">전세자금대출은 <b>전세 거주(stage jeonse)</b>일 때만 실행돼요 — 보증금의 최대 ' + Math.round(L.ltv * 100) + '%(LTV) · 신용 연동 연 ' + (L.goodApr * 100).toFixed(1) + '%(신용 ' + L.goodTier + '↑) / ' + (L.baseApr * 100).toFixed(1) + '% / ' + (L.badApr * 100).toFixed(1) + '%(신용 ' + L.badTier + '↓) · 변동금리(기준금리 속보 반영 · 하한 ' + (L.varFloor * 100).toFixed(1) + '% / 상한 ' + (L.varCap * 100).toFixed(1) + '%) · 저금리 대환 수수료 잔액 ' + (L.refiFeeRate * 100).toFixed(1) + '% · 월세 전환 · 보증금 반환 지연 시 1회 납입 유예 · 같은 집 매수 전환 · 계약 갱신 시 만기 연장(수수료 잔액 × ' + (L.extFeeRate * 100).toFixed(1) + '% · 금리 재산정 옵션) · 인상분 추가 대출 가능. 지금 신용 ' + q.credit + '점 → 연 ' + (q.rateNow * 100).toFixed(1) + '%.</div></div>';
  }
  const pct = (q.hasJeonse && q.limit > 0) ? clamp(Math.round(q.principal / q.limit * 100), 0, 100) : 0;
  const rateShown = q.active ? q.effRate : q.rateNow;   // 🏦 v46 연체 중에는 가산금리(+2.0%p) 포함 적용 금리
  const newsTxt = q.newsAdd === 0 ? '0%p' : (q.newsAdd > 0 ? '+' : '−') + Math.abs(q.newsAdd * 100).toFixed(1) + '%p';
  const cq = q.hasJeonse ? jeonseLoanConvertQuote(q.homeId) : null;
  const arm = !!(cq && cq.canConvert && G.jlConvArm === q.homeId);
  const dq = q.defer || jeonseLoanDeferQuote();                    // 🏦 v37 보증금 반환 지연 시 1회 납입 유예
  const oq = q.toOwn || null;                                      // 🏦 v37 같은 집 매수(주담대) 전환 견적
  const toArm = !!(oq && oq.canBuy && G.jlToOwnArm === q.homeId);
  const ex = q.ext || jeonseLoanExtendQuote();                      // 🏦 v39 전세대출 만기 연장 견적
  const rq = q.raise || (q.hasJeonse ? jeonseLoanRaiseQuote() : null);   // 🏦 v39 보증금 인상분 추가 대출 견적
  let refiBtn = '';
  if(q.active){
    if(q.canRefi) refiBtn = '<button class="jl-btn ghost" type="button" data-jl-refi="1">🔄 저금리 대환 · 연 ' + (q.refiRate * 100).toFixed(1) + '% <small>(현재 연 ' + (q.rate * 100).toFixed(1) + '% → 수수료 ' + won(q.refiFee) + ' · 1회)</small></button>';
    else if(q.refiReason === 'delinquent') refiBtn = '<button class="jl-btn ghost" type="button" data-jl-refi="1" disabled>⚠️ 연체 중 대환 불가 <small>미납 연체 이자 ' + won(q.unpaidInterest) + ' 완납 후 가능 · 연체 ' + q.delinquencies + '회</small></button>';
    else if(q.refiReason === 'lowest') refiBtn = '<button class="jl-btn ghost" type="button" data-jl-refi="1" disabled>🔄 대환 불필요 · 이미 최저 금리 <small>(현재 연 ' + (q.rate * 100).toFixed(1) + '% ≤ 신규 연 ' + (q.refiRate * 100).toFixed(1) + '%)</small></button>';
    else if(q.refiReason === 'cooldown') refiBtn = '<button class="jl-btn ghost" type="button" data-jl-refi="1" disabled>⏳ 대환 쿨다운 D-' + q.refiCooldownLeft + ' <small>(신규 연 ' + (q.refiRate * 100).toFixed(1) + '% · ' + L.refiCooldownDays + '게임일마다 1회)</small></button>';
    else refiBtn = '<button class="jl-btn ghost" type="button" data-jl-refi="1" disabled>💸 대환 수수료 ' + won(q.refiFee) + ' 부족 <small>(보유 ' + won(G.cash) + ')</small></button>';
  }
  const convBtn = (cq && cq.canConvert)
    ? '<button class="jl-btn ' + (arm ? 'ghost urgent' : 'ghost') + '" type="button" data-jl-convert="' + q.homeId + '">' + (arm
        ? '⚠️ 정말 월세 전환? · 보증금 반환 ' + won(cq.returned) + ' · 월세 ' + won(cq.rent) + '/월'
        : '🏠 월세 전환 <small>보증금 ' + won(cq.newDeposit) + ' 유지 · 월세 ' + won(cq.rent) + ' + 관리비 ' + won(cq.mgmt) + '</small>') + '</button>'
    : '';
  const deferBtn = (dq && dq.active && (dq.canDefer || dq.reason === 'used'))
    ? (dq.canDefer
        ? '<button class="jl-btn ghost" type="button" data-jl-defer="1">⏳ 보증금 반환 지연 · 납입 유예 <small>이자 납입일 Day ' + dq.from + ' → Day ' + dq.to + ' (' + dq.days + '게임일) · 유예 가산 연 +' + (L.deferAprAdd * 100).toFixed(1) + '%p (' + won(dq.surcharge) + ') 1회 · 연체/신용 하락 0</small></button>'
        : '<button class="jl-btn ghost" type="button" data-jl-defer="1" disabled>⏳ 납입 유예 사용 완료 (1/1회) <small>Day ' + dq.usedDay + ' · 다음 이자 Day ' + dq.nextPayDay + '</small></button>')
    : '';
  const toOwnBtn = oq
    ? (toArm
        ? '<button class="jl-btn ghost urgent" type="button" data-jl-toown="' + q.homeId + '">⚠️ 정말 자가 매수 전환? · 전세대출 상환 ' + won(oq.repaid) + ' · 주담대 ' + won(oq.mortgage) + ' · 자기자본 ' + won(oq.equity) + ' + 현금 ' + won(oq.cashNeed) + '</button>'
        : (oq.canBuy
            ? '<button class="jl-btn ghost" type="button" data-jl-toown="' + q.homeId + '">🏠 같은 집 매수 전환 <small>전세대출 상환 ' + won(oq.repaid) + ' → 자기자본 ' + won(oq.equity) + ' · 주담대 ' + won(oq.mortgage) + ' · 취득세 ' + won(oq.tax) + '</small></button>'
            : '<button class="jl-btn ghost" type="button" data-jl-toown="' + q.homeId + '" disabled>💸 매수 전환 자기자본 ' + won(oq.cashNeed - G.cash) + ' 부족 <small>필요 ' + won(oq.due) + ' = 자기자본 ' + won(oq.equity) + ' + 현금 ' + won(G.cash) + '</small></button>'))
    : '';
  const repays = q.active
    ? '<button class="jl-btn ghost" type="button" data-jl-repay="100"' + (q.can100 ? '' : ' disabled') + '>' + (q.can100 ? '💸 100만 상환 · 잔액 ' + won(q.principal - q.preset) : '💸 100만 상환 불가 · ' + won(Math.max(0, q.preset - G.cash)) + ' 부족') + '</button>'
      + '<button class="jl-btn ghost" type="button" data-jl-repay="all"' + (q.canAll ? '' : ' disabled') + '>' + (q.canAll ? '💸 전액 상환 · ' + won(q.payoff) + ' 완납' + (q.unpaidInterest > 0 ? ' <small>(대출 ' + won(q.principal) + ' + 연체 이자 ' + won(q.unpaidInterest) + ')</small>' : '') : '💸 전액 상환 불가 · ' + won(Math.max(0, q.payoff - G.cash)) + ' 부족' + (q.unpaidInterest > 0 ? ' <small>(대출 ' + won(q.principal) + ' + 연체 이자 ' + won(q.unpaidInterest) + ')</small>' : '')) + '</button>'
    : '';
  const delinqBtn = q.delinquent   // 🏦 v46 연체 이자 1탭 완납 (44px · 이중 차감 방지 락) · 🚨 v49 EOD 예고 시 '기한이익상실 방어'로 승격
    ? (q.delinqCanPay
        ? '<button class="jl-btn urgent" type="button" data-jl-delinq-pay="1">' + (q.eodActive ? '🚨 기한이익상실 방어 · 연체 이자 일괄 완납' : '⚠️ 연체 이자 완납') + ' · ' + won(q.unpaidInterest) + ' <small>연체 ' + q.delinquencies + '회 해소' + (q.eodActive ? ' · 🚨 EOD 예고 해제' : '') + ' · 가산금리 연 +' + (L.delinqPenalty * 100).toFixed(1) + '%p 제거 · 💳 신용 +' + L.delinqRecoverCredit + ' 회복(상한 ' + D.credit.recoverCap + ' · 1회)</small></button>'
        : '<button class="jl-btn urgent" type="button" data-jl-delinq-pay="1" disabled>💸 ' + (q.eodActive ? '기한이익상실 방어 · ' : '') + '연체 이자 완납 불가 · ' + won(q.unpaidInterest - G.cash) + ' 부족 <small>미납 연체 이자 ' + won(q.unpaidInterest) + ' · 보유 ' + won(G.cash) + '</small></button>')
    : '';
  const wq = q.workout;   // 🚨 v49 긴급 분할상환 약정 — 기한이익상실 예고 마지막 방어선
  const workoutBtn = (q.eodActive && wq)
    ? (wq.canDo
        ? '<button class="jl-btn workout" type="button" data-jl-workout="1">🛠️ 긴급 분할상환 약정 · 계약금 ' + won(wq.fee) + ' <small>연체 ' + q.delinquencies + '회 → 1회 리셋 · 🚨 EOD 예고 해제 → 약정 이행 기한 Day ' + wq.untilDay + ' (D-' + wq.days + ') · 약정 유예 ' + (wq.used + 1) + '/' + wq.max + '회 · 🧠 멘탈 −' + wq.mental + '</small></button>'
        : (wq.reason === 'used'
            ? '<button class="jl-btn workout" type="button" data-jl-workout="1" disabled>🛠️ 긴급 분할상환 약정 사용 완료 (' + wq.used + '/' + wq.max + '회) <small>약정 유예는 대출 1건당 1회 — 남은 방어는 연체 이자 일괄 완납뿐</small></button>'
            : '<button class="jl-btn workout" type="button" data-jl-workout="1" disabled>💸 분할상환 약정 계약금 ' + won(wq.fee) + ' 부족 · ' + won(Math.max(0, wq.fee - G.cash)) + ' 부족 <small>계약금 = 미납 연체 이자 × ' + Math.round(wq.rate * 100) + '% (최소 ' + won(wq.min) + ') · 보유 ' + won(G.cash) + '</small></button>'))
    : '';
  const eodBox = q.eodActive
    ? '<div class="jl-eod">🚨 <b>기한이익상실 예고 (EOD)</b> — <b>Day ' + q.eodDay + ' (D-' + q.eodDLeft + ')</b>까지 방어하지 않으면 기한이익상실<br>'
      + '전세대출 활성 연체 <b>' + q.delinquencies + '회</b>(누적 ' + q.overdueCount + '회 · ' + q.eodCount + '회↑) · 미납 연체 이자 <b>' + won(q.unpaidInterest) + '</b> · 예고일 Day ' + q.eodNoticeDay + ' · 적용 연 ' + (q.effRate * 100).toFixed(1) + '%<br>'
      + '기한 도과 시 → 💳 신용 −' + L.eodCreditPenalty + ' · 🧠 멘탈 −' + L.eodMental + ' · 🚫 전세보증보험 ' + L.eodGuaranteeRefuseDays + '게임일 가입/갱신 거절 · 🏚️ 강제 퇴거(보증금에서 대출 선순위 상환 → 현금 부족 시 원룸/고시원 월세 안전 이동)<br>'
      + '<b>방어 ①</b> 연체 이자 일괄 완납 <b>' + won(q.unpaidInterest) + '</b> (현금 충분 시 즉시 해제 · 💳 신용 +' + L.delinqRecoverCredit + ' 회복) · <b>방어 ②</b> 긴급 분할상환 약정 — 계약금 <b>' + won(wq ? wq.fee : 0) + '</b> + 🧠 멘탈 −' + L.workoutMental + ' → 연체 1회 리셋 · 약정 유예 1회(대출 1건당 1회)'
      + (wq && wq.used > 0 ? ' <b>(약정 ' + wq.used + '/' + wq.max + '회 사용 완료)</b>' : '') + '</div>'
    : '';
  const workoutNote = (!q.eodActive && q.workoutActive)
    ? '<div class="jl-workout-note">🛠️ <b>긴급 분할상환 약정 이행 중</b> — 약정 기한 <b>Day ' + q.workoutUntilDay + ' (D-' + q.workoutDLeft + ')</b> · 활성 연체 ' + q.delinquencies + '회(누적 ' + q.overdueCount + '회)로 리셋 · 약정 유예 ' + q.workoutCount + '/' + q.workoutMax + '회 사용 · 남은 미납 연체 이자 <b>' + won(q.unpaidInterest) + '</b> — [연체 이자 완납]으로 모두 해제</div>'
    : '';
  h += '<div class="jl-card' + (q.active ? '' : ' off') + (q.delinquent ? ' warn' : '') + '" data-jl-card="' + (q.homeId || '') + '">'
    + '<div class="jl-top"><span class="jl-ic">🏦</span><b>' + (q.hasJeonse ? q.ic + ' ' + q.name : '전세 계약 종료 · 남은 대출') + '</b>'
    + '<span class="jl-badge' + (q.delinquent ? ' delinq' : '') + (q.eodActive ? ' eod' : '') + '">' + (q.eodActive ? '🚨 기한이익상실 예고 (D-' + q.eodDLeft + ')' : (q.delinquent ? '⚠️ 연체 중' : '📈 변동')) + '</span>'
    + (q.delinqWarn ? '<span class="jl-badge delinq">⚠️ 보증 갱신 위험</span>' : '')
    + '<em>' + (q.active ? '연 ' + (rateShown * 100).toFixed(1) + '%' : '미실행 · 연 ' + (rateShown * 100).toFixed(1) + '%') + '</em></div>'
    + (q.active
        ? '<div class="jl-bal"><b>−' + won(q.principal) + '</b><small>' + (q.hasJeonse ? '/ 한도 ' + won(q.limit) + ' (보증금 ' + Math.round(L.ltv * 100) + '%) · 사용률 ' + pct + '%' : '/ 전세 계약 종료 · 남은 대출 잔액') + '</small></div>'
          + (q.hasJeonse ? '<div class="jl-bar"><i style="width:' + pct + '%"></i></div>' : '')
        : '<div class="jl-bal"><b>₩0</b><small>/ 전세 보증금 ' + won(q.deposit) + ' · LTV ' + Math.round(L.ltv * 100) + '% 한도 ' + won(q.limit) + '</small></div>')
    + '<div class="jl-grid">'
      + '<span>적용 금리 <b>연 ' + (rateShown * 100).toFixed(1) + '%</b>' + (q.delinquent ? ' <small>(기본 연 ' + (q.varRate * 100).toFixed(1) + '% + 연체 가산 +' + (L.delinqPenalty * 100).toFixed(1) + '%p)</small>' : '') + '</span>'
      + '<span>신용 ' + q.credit + '점 → 연 ' + (q.rateNow * 100).toFixed(1) + '%</span>'
      + '<span>📈 변동금리 <b>연 ' + (q.varRate * 100).toFixed(1) + '%</b> <small>기준금리 속보 ' + newsTxt + (q.varChanged ? ' · 다음 납입일 반영' : '') + '</small></span>'
      + '<span>하한/상한 <b>' + (L.varFloor * 100).toFixed(1) + '% ~ ' + (L.varCap * 100).toFixed(1) + '%</b></span>'
      + (q.active
          ? '<span>다음 이자 납부일 <b>Day ' + q.nextPayDay + ' (D-' + q.dLeft + ')</b></span>'
            + '<span>이번 이자 <b>' + won(q.cycleInterest) + '</b> <small>(일 약 ' + won(q.dailyInterest) + ')</small></span>'
            + '<span>누적 이자 <b>' + won(q.totalInterestPaid) + '</b></span>'
            + '<span>연체 <b' + (q.delinquent ? ' class="bad"' : '') + '>활성 ' + q.delinquencies + '회</b>(누적 ' + q.overdueCount + '회) · 대환 ' + q.refiCount + '회 · 지연 유예 ' + dq.deferCount + '/' + dq.deferMax + '회' + (q.workoutCount > 0 ? ' · 약정 유예 ' + q.workoutCount + '/' + q.workoutMax + '회' : '') + '</span>'
            + (q.delinquent ? '<span>⚠️ 미납 연체 이자 <b class="bad">' + won(q.unpaidInterest) + '</b> <small>활성 연체 ' + q.delinquencies + '회 · 누적 ' + q.overdueCount + '회 · Day ' + q.delinqSinceDay + '~ · 연체분 이자 ' + won(q.penaltyInterest) + '</small></span>' : '')
            + '<span>🏦 대출 만기 <b>Day ' + ex.maturityDay + ' (D-' + ex.maturityDLeft + ')</b> <small>연장 ' + ex.extCount + '회 · 수수료 누적 ' + won(ex.extFeePaid) + ' · 계약 갱신 시 +' + D.jeonseGuard.renewalCycleDays + '일 연장</small></span>'
            + (dq.pending > 0 ? '<span>⏳ 반환 대기 <b>' + won(dq.pending) + '</b> <small>Day ' + dq.pendingReturnDay + ' 회수 → 선순위 상환</small></span>' : '')
          : '<span>실행 가능 한도 <b>' + won(q.room) + '</b> <small>(보증금의 ' + Math.round(L.ltv * 100) + '%)</small></span>'
            + '<span>첫 이자 예상 <b>' + won(jeonseLoanCycleInterest(q.room, q.varRate)) + '</b> <small>(30게임일 · 일 약 ' + won(jeonseLoanDailyInterest(q.room, q.varRate)) + ')</small></span>')
    + '</div>'
    + (q.delinquent && !q.eodActive
        ? '<div class="jl-delinq">⚠️ <b>전세대출 이자 연체 중</b> — 미납 연체 이자 <b>' + won(q.unpaidInterest) + '</b> (활성 연체 ' + q.delinquencies + '회 · 누적 ' + q.overdueCount + '회 · Day ' + q.delinqSinceDay + '~) · 연체 가산금리 연 +' + (L.delinqPenalty * 100).toFixed(1) + '%p 적용(적용 연 ' + (q.effRate * 100).toFixed(1) + '% · 다음 이자 연체분 ' + won(q.penaltyInterest) + ') · 💳 신용 −' + L.penalty + ' · 🧠 멘탈 −' + L.delinqMental + ' · 연체 중 저금리 대환·추가 대출 불가 · 아래 <b>연체 이자 완납</b> 1탭으로 해제(💳 신용 +' + L.delinqRecoverCredit + ' 회복 · 상한 ' + D.credit.recoverCap + ' · 1회)'
          + (q.delinqWarn ? '<br>⚠️ <b>대출 연체로 보증 갱신 위험</b> — 활성 연체 ' + q.delinquencies + '회(누적 ' + q.overdueCount + '회 · ' + L.delinqWarnCount + '회↑) · 전세보증보험 갱신/신규 가입 심사에 불리해요.' : '') + '</div>'
        : '')
    + eodBox
    + workoutNote
    + (q.hasJeonse
        ? '<div class="jl-ops">'
          + (q.delinquent
              ? delinqBtn + workoutBtn + '<button class="jl-btn" type="button" data-jl-borrow="1" disabled>' + (q.borrowReason === 'delinquent' ? '⚠️ 연체 중 추가 대출 불가 <small>미납 연체 이자 ' + won(q.unpaidInterest) + ' 완납 후 가능 · 연체 ' + q.delinquencies + '회</small>' : '🏦 대출 한도 소진 · LTV ' + Math.round(L.ltv * 100) + '% ' + won(q.limit)) + '</button>' + refiBtn + repays + convBtn + deferBtn + toOwnBtn
              : '<button class="jl-btn" type="button" data-jl-borrow="1"' + (!q.canBorrow ? ' disabled' : '') + '>' + (q.canBorrow ? '🏦 전세자금대출 실행 · 최대 ' + won(q.room) + ' <small>(보증금 ' + Math.round(L.ltv * 100) + '% LTV' + (q.active ? ' · 추가 실행' : '') + ')</small>' : '🏦 대출 한도 소진 · LTV ' + Math.round(L.ltv * 100) + '% ' + won(q.limit)) + '</button>' + repays + refiBtn + convBtn + deferBtn + toOwnBtn)
        + '</div>'
        : (q.active ? '<div class="jl-ops">' + delinqBtn + workoutBtn + repays + refiBtn + deferBtn + '</div>' : ''))
    + (cq && cq.canConvert
        ? '<div class="jl-var">🏠 월세 전환 견적 — 보증금 ' + won(cq.deposit) + ' → <b>' + won(cq.newDeposit) + '</b> · 월세 <b>' + won(cq.rent) + '</b> + 관리비 ' + won(cq.mgmt) + ' (일 ' + won(cq.daily) + ') · 반환 차액 ' + won(cq.returned) + (cq.pending > 0 ? ' (⏳ 30% ' + won(cq.pending) + ' 지연)' : '') + ' → 🏦 대출 선순위 상환 <b>' + won(cq.repaid) + '</b>' + (cq.loanLeft > 0 ? ' <b>· 🆘 잔여 ' + won(cq.loanLeft) + ' → 구상권 분할 상환</b>' : '') + ' · 현금 <b>' + won(cq.cashBack) + '</b></div>'
        : '')
    + (dq && dq.active && dq.pending > 0
        ? '<div class="jl-defer">⏳ <b>보증금 반환 지연 중</b> — 반환 대기 ' + won(dq.pending) + ' · Day ' + dq.pendingReturnDay + ' (D-' + dq.pendingDLeft + ') 회수 → <b>🏦 전세대출 선순위 상환</b> 후 남은 금액만 현금 · ' + (dq.canDefer ? '지금 1회 납입 유예(Day ' + dq.from + ' → Day ' + dq.to + ' · ' + dq.days + '게임일 · 유예 가산 연 +' + (L.deferAprAdd * 100).toFixed(1) + '%p ' + won(dq.surcharge) + ' 1회) 가능 · 연체/신용 하락 0' : '납입 유예 사용 완료 (Day ' + dq.usedDay + ' · 다음 이자 Day ' + dq.nextPayDay + ')') + '</div>'
        : '')
    + (oq
        ? '<div class="jl-own">🏠 <b>같은 집 매수 전환 견적</b> — 보증금 ' + won(oq.deposit) + (oq.pending > 0 ? ' (⏳ 30% ' + won(oq.pending) + ' 반환 대기 · 즉시 ' + won(oq.immediate) + ')' : ' 환급') + ' → 🏦 전세대출 선순위 상환 <b>' + won(oq.repaid) + '</b>' + (oq.loanLeft > 0 ? ' (남은 대출 ' + won(oq.loanLeft) + ')' : '') + ' → 자기자본 <b>' + won(oq.equity) + '</b> · 매매가 ' + won(oq.price) + ' − 주담대 60% ' + won(oq.mortgage) + ' + 취득세 ' + won(oq.tax) + ' = 필요 자기자본 <b>' + won(oq.due) + '</b>' + (oq.canBuy ? ' (현금 ' + won(oq.cashNeed) + ' 보탬)' : ' (현금 ' + won(oq.cashNeed - G.cash) + ' 부족)') + ' · 월 원리금 ' + won(oq.monthly) + ' × ' + oq.months + '회 (연 ' + (oq.apr * 100).toFixed(1) + '%)</div>'
        : '')
    + (rq && rq.renewalReady
        ? '<div class="jl-raise">🔄 <b>계약 갱신 · 보증금 인상분 추가 대출 견적</b> — 보증금 ' + won(rq.deposit) + ' → <b>' + won(rq.newDeposit) + '</b> (+' + won(rq.raiseAmt) + ') · 새 LTV ' + Math.round(rq.ltv * 100) + '% 한도 <b>' + won(rq.newLimit) + '</b>(기존 ' + won(rq.oldLimit) + ') − 기존 잔액 ' + won(rq.principal) + ' = 추가 여력 <b>' + won(rq.extraRoom) + '</b> → 인상분 중 추가 대출 <b>' + won(rq.addBorrow) + '</b> + 현금 <b>' + won(rq.cashPay) + '</b>' + (rq.extFee > 0 ? ' + 🏦 만기 연장 수수료 ' + won(rq.extFee) : '') + ' · 갱신 후 잔액 ' + won(rq.principalAfter) + ' ≤ 한도 ' + won(rq.newLimit) + (rq.canWithLoan ? '' : ' · <b>' + ({cash:'현금 ' + won(rq.cashDue - G.cash) + ' 부족', noRoom:'한도 여력 없음', used:'갱신 청구권 사용 완료', notDue:'갱신 시기 전', delinquent:'연체 중 추가 대출 불가'}[rq.reason] || '') + '</b>') + ' — 🛡️ 카드의 <b>🔄 갱신 + 인상분 추가 대출</b> 버튼으로 실행</div>'
        : '')
    + '<div class="jl-note">🏦 LTV ' + Math.round(L.ltv * 100) + '% = 보증금 × ' + Math.round(L.ltv * 100) + '% 한도(100원 단위 내림) · 신용 연동 연 ' + (L.goodApr * 100).toFixed(1) + '%(700↑) / ' + (L.baseApr * 100).toFixed(1) + '%(500~699) / ' + (L.badApr * 100).toFixed(1) + '%(500↓). '
      + L.cycleDays + '게임일마다 이자(잔액 × 연금리 ÷ 365 × ' + L.cycleDays + '일 · 100원 반올림) 자동 출금 · 현금 부족 시 연체 + 신용 −' + L.penalty + ' · 연체 이자 누적·가산금리 연 +' + (L.delinqPenalty * 100).toFixed(1) + '%p·저금리 대환/추가 대출 제한·연체 ' + L.delinqWarnCount + '회↑ 보증 갱신 경고·연체 이자 완납 1탭 시 신용 +' + L.delinqRecoverCredit + ' 회복(상한 ' + D.credit.recoverCap + ' · 1회). 전세 퇴거/해지 시 <b>반환 보증금에서 대출 잔액 선순위 자동 상환</b> → 남은 차액만 현금 입금(수수료 0). '
      + '📈 <b>변동금리</b> — 기준금리 속보(인상 +0.5%p / 인하 −0.5%p / 동결 0)를 계약 기준금리에 더해 <b>납입일마다</b> 반영하고 하한 ' + (L.varFloor * 100).toFixed(1) + '% / 상한 ' + (L.varCap * 100).toFixed(1) + '%로 클램프해요(소급 0) · 속보 발생 시 보유자에게 다음 이자 변동액 1회 알림. 🔄 <b>저금리 대환</b> — 신용 개선(700↑ 3.6%)이나 금리 인하 속보로 신규 금리(' + (q.refiRate * 100).toFixed(1) + '%)가 현재 적용 금리(' + (rateShown * 100).toFixed(1) + '%)보다 낮을 때만 1회 수수료 <b>잔액 × ' + (L.refiFeeRate * 100).toFixed(1) + '%</b>(100원 반올림 · 최소 0)로 즉시 전환 · ' + L.refiCooldownDays + '게임일 쿨다운 · 같거나 높으면 불가. 🏠 <b>월세 전환</b> — 월세 단계가 있는 집은 그 조건 그대로, 없는 집은 보증금 ' + Math.round(L.convKeepRate * 100) + '%만 남기고 전환 차액을 전월세전환율 연 ' + Math.round(L.convAnnualRate * 100) + '%로 월세 산정 · 반환 차액은 대출 선순위 상환(역전세+보증보험 미가입은 ' + Math.round((1 - D.jeonseGuard.pendingRate) * 100) + '% 즉시 / ' + Math.round(D.jeonseGuard.pendingRate * 100) + '% 반환 대기). '
      + '⏳ <b>납입 유예</b> — 보증금 반환 지연(반환 대기 보증금) 중 1회 ' + L.deferDays + '게임일 유예(다음 1회 이자에 유예 가산금리 연 +' + (L.deferAprAdd * 100).toFixed(1) + '%p만 가산 · 연체/신용 하락 0 · 회수 시 잔여 전세대출 선순위 상환). 🏠 <b>같은 집 매수 전환</b> — 보증금 환급(역전세 70/30 그대로)에서 전세대출을 선순위 상환하고 남은 자기자본 + 현금으로 주담대 60% 매수(취득세 1.1% · 2단계 확인). 🏦 <b>만기 연장</b> — 계약 갱신 때 대출 만기도 새 갱신일(+' + D.jeonseGuard.renewalCycleDays + '일)로 연장 · 연장 수수료 = 잔액 × ' + (L.extFeeRate * 100).toFixed(1) + '%(100원 반올림 · 최소 ' + won(L.extFeeMin) + ') · 금리 재산정 옵션(현재 신용 + 속보 기준 금리가 현재보다 낮을 때만). 🔄 <b>인상분 추가 대출</b> — 새 보증금 × ' + Math.round(L.ltv * 100) + '% 한도 재계산 → 추가 대출 = min(인상분, 새 한도 − 기존 잔액) · 기존 잔액 + 추가 대출 ≤ 새 보증금 × ' + Math.round(L.ltv * 100) + '% 캠.</div>'
    + '</div>';
  return h;
}
/* 🏦 한빛부동산 · 내 집 전세 카드 인라인 — 전세자금대출 실행 / 중도·전액 상환 / v36 저금리 대환 · 월세 전환 / v37 납입 유예 · 같은 집 매수 전환 (44px 버튼) */
function jeonseLoanInlineHtml(homeId){
  const q = jeonseLoanQuote(); if(!q || q.homeId !== homeId || !q.hasJeonse) return '';
  const won = U.won, L = D.jeonseLoan;
  const cq = jeonseLoanConvertQuote(homeId);
  const arm = !!(cq && cq.canConvert && G.jlConvArm === homeId);
  const dq = q.defer || jeonseLoanDeferQuote();
  const oq = q.toOwn || jeonseLoanToOwnQuote(homeId);
  const toArm = !!(oq && oq.canBuy && G.jlToOwnArm === homeId);
  const ex = q.ext || jeonseLoanExtendQuote();
  const rq = q.raise || jeonseLoanRaiseQuote();
  let refiBtn = '';
  if(q.active){
    if(q.canRefi) refiBtn = '<button class="jl-btn sm ghost" type="button" data-jl-refi="1">🔄 대환 연 ' + (q.refiRate * 100).toFixed(1) + '% <small>' + won(q.refiFee) + '</small></button>';
    else if(q.refiReason === 'delinquent') refiBtn = '<button class="jl-btn sm ghost" type="button" data-jl-refi="1" disabled>⚠️ 연체 중 대환 불가</button>';
    else if(q.refiReason === 'lowest') refiBtn = '<button class="jl-btn sm ghost" type="button" data-jl-refi="1" disabled>🔄 대환 불필요</button>';
    else if(q.refiReason === 'cooldown') refiBtn = '<button class="jl-btn sm ghost" type="button" data-jl-refi="1" disabled>⏳ 대환 D-' + q.refiCooldownLeft + '</button>';
    else refiBtn = '<button class="jl-btn sm ghost" type="button" data-jl-refi="1" disabled>💸 대환 수수료 부족</button>';
  }
  const delinqBtn = q.delinquent
    ? (q.delinqCanPay
        ? '<button class="jl-btn sm urgent" type="button" data-jl-delinq-pay="1">' + (q.eodActive ? '🚨 기한이익상실 방어 · 일괄 완납' : '⚠️ 연체 이자 완납') + ' <small>' + won(q.unpaidInterest) + '</small></button>'
        : '<button class="jl-btn sm urgent" type="button" data-jl-delinq-pay="1" disabled>💸 ' + (q.eodActive ? 'EOD 방어 · ' : '') + '연체 이자 완납 불가</button>')
    : '';
  const wqS = q.workout;
  const workoutBtn = (q.eodActive && wqS)
    ? (wqS.canDo
        ? '<button class="jl-btn sm workout" type="button" data-jl-workout="1">🛠️ 긴급 분할상환 약정 <small>계약금 ' + won(wqS.fee) + ' · 🧠 −' + wqS.mental + '</small></button>'
        : '<button class="jl-btn sm workout" type="button" data-jl-workout="1" disabled>🛠️ 분할상환 약정 ' + (wqS.reason === 'used' ? '사용 완료 (' + wqS.used + '/' + wqS.max + ')' : '계약금 ' + won(wqS.fee) + ' 부족') + '</button>')
    : '';
  const convBtn = (cq && cq.canConvert)
    ? '<button class="jl-btn sm ghost' + (arm ? ' urgent' : '') + '" type="button" data-jl-convert="' + homeId + '">' + (arm ? '⚠️ 정말 월세 전환?' : '🏠 월세 전환 <small>' + won(cq.rent) + '</small>') + '</button>'
    : '';
  const deferBtn = (dq && dq.canDefer)
    ? '<button class="jl-btn sm ghost" type="button" data-jl-defer="1">⏳ 납입 유예 <small>' + dq.days + '일 · 가산 ' + won(dq.surcharge) + '</small></button>'
    : '';
  const toOwnBtn = oq
    ? (toArm
        ? '<button class="jl-btn sm ghost urgent" type="button" data-jl-toown="' + homeId + '">⚠️ 정말 매수?</button>'
        : '<button class="jl-btn sm ghost" type="button" data-jl-toown="' + homeId + '"' + (oq.canBuy ? '' : ' disabled') + '>🏠 같은 집 매수 <small>' + won(oq.equity) + '</small></button>')
    : '';
  return '<div class="jl-inline' + (q.active ? '' : ' off') + (q.delinquent ? ' warn' : '') + '" data-jl-inline="' + homeId + '">'
    + '<div class="jl-itop"><span>🏦 전세자금대출 <i class="jl-badge' + (q.delinquent ? ' delinq' : '') + (q.eodActive ? ' eod' : '') + '">' + (q.eodActive ? '🚨 기한이익상실 예고 (D-' + q.eodDLeft + ')' : (q.delinquent ? '⚠️ 연체 중' : '📈 변동')) + '</i>' + (q.delinqWarn ? ' <i class="jl-badge delinq">⚠️ 보증 갱신 위험</i>' : '') + '</span><b>' + (q.active ? won(q.principal) + ' · 연 ' + (q.effRate * 100).toFixed(1) + '%' : '미실행 · 한도 ' + won(q.room)) + '</b></div>'
    + (q.active
        ? '<div class="jl-isub">' + (q.overdueCount > 0 ? (q.delinquent ? '⚠️ 활성 연체 ' + q.delinquencies + '회(누적 ' + q.overdueCount + '회) · ' : '📋 누적 연체 ' + q.overdueCount + '회(해소) · ') : '') + '다음 이자 Day ' + q.nextPayDay + ' (D-' + q.dLeft + ') · ' + won(q.cycleInterest) + ' (변동 연 ' + (q.varRate * 100).toFixed(1) + '%) · 🏦 만기 Day ' + ex.maturityDay + ' (D-' + ex.maturityDLeft + ') · 연장 ' + ex.extCount + '회 · 퇴거 시 선순위 상환</div>'
        : '<div class="jl-isub">보증금 ' + won(q.deposit) + ' × LTV ' + Math.round(L.ltv * 100) + '% = 최대 ' + won(q.room) + ' · 신용 ' + q.credit + '점 연 ' + (q.rateNow * 100).toFixed(1) + '% (변동 ' + (q.varRate * 100).toFixed(1) + '%)</div>')
    + (q.delinquent ? '<div class="jl-isub">⚠️ <b>연체 이자 미납 ' + won(q.unpaidInterest) + '</b> (활성 연체 ' + q.delinquencies + '회 · 누적 ' + q.overdueCount + '회 · Day ' + q.delinqSinceDay + '~) · 연체 가산금리 연 +' + (L.delinqPenalty * 100).toFixed(1) + '%p (적용 연 ' + (q.effRate * 100).toFixed(1) + '%) · 대환·추가 대출 제한 · 💳 신용 −' + L.penalty + ' · 🧠 멘탈 −' + L.delinqMental + ' · <b>연체 이자 완납</b> 1탭(예적금 🏦 카드)으로 해제</div>' : '')
    + (q.eodActive ? '<div class="jl-isub eod">🚨 <b>기한이익상실 예고 — Day ' + q.eodDay + ' (D-' + q.eodDLeft + ')</b> · 방어 ① 일괄 완납 ' + won(q.unpaidInterest) + ' ② 긴급 분할상환 약정 계약금 ' + won(wqS ? wqS.fee : 0) + ' → 연체 1회 리셋 · 약정 유예 1회 · 도과 시 💳 신용 −' + L.eodCreditPenalty + ' · 보증 거절 · 강제 퇴거</div>' : '')
    + (!q.eodActive && q.workoutActive ? '<div class="jl-isub">🛠️ 긴급 분할상환 약정 이행 중 — 기한 Day ' + q.workoutUntilDay + ' (D-' + q.workoutDLeft + ') · 활성 연체 ' + q.delinquencies + '회(누적 ' + q.overdueCount + '회) · 약정 유예 ' + q.workoutCount + '/' + q.workoutMax + '회 · 미납 ' + won(q.unpaidInterest) + '</div>' : '')
    + '<div class="jl-ibtn">'
      + delinqBtn + workoutBtn
      + (q.canBorrow ? '<button class="jl-btn sm" type="button" data-jl-borrow="1">🏦 대출 실행 <small>' + won(q.room) + '</small></button>' : (q.delinquent && q.hasJeonse ? '<button class="jl-btn sm" type="button" data-jl-borrow="1" disabled>⚠️ 연체 중 추가 대출 불가</button>' : ''))
      + (q.active ? '<button class="jl-btn sm ghost" type="button" data-jl-repay="100"' + (q.can100 ? '' : ' disabled') + '>💸 100만 상환</button><button class="jl-btn sm ghost" type="button" data-jl-repay="all"' + (q.canAll ? '' : ' disabled') + '>💸 전액 상환</button>' : '')
      + refiBtn + convBtn + deferBtn + toOwnBtn
    + '</div>'
    + (cq && cq.canConvert ? '<div class="jl-isub">🏠 월세 전환 시 보증금 ' + won(cq.newDeposit) + ' · 월세 ' + won(cq.rent) + ' · 반환 ' + won(cq.returned) + ' → 대출 상환 ' + won(cq.repaid) + (cq.loanLeft > 0 ? ' (🆘 잔여 ' + won(cq.loanLeft) + ' → 구상권 분할)' : '') + ' · 현금 ' + won(cq.cashBack) + (cq.pending > 0 ? ' · ⏳ 30% ' + won(cq.pending) : '') + '</div>' : '')
    + (dq && dq.active && dq.pending > 0 ? '<div class="jl-isub">⏳ 반환 대기 ' + won(dq.pending) + ' (Day ' + dq.pendingReturnDay + ' 회수 → 대출 선순위 상환) · ' + (dq.canDefer ? '납입 유예 Day ' + dq.from + ' → ' + dq.to + ' (' + dq.days + '일 · 가산 ' + won(dq.surcharge) + ' · 연체 0)' : '유예 사용 완료 (Day ' + dq.usedDay + ')') + '</div>' : '')
    + (oq ? '<div class="jl-isub">🏠 같은 집 매수 전환 시 — 보증금 ' + won(oq.deposit) + (oq.pending > 0 ? ' (⏳ 30% ' + won(oq.pending) + ')' : '') + ' → 🏦 전세대출 상환 ' + won(oq.repaid) + (oq.loanLeft > 0 ? ' (남은 ' + won(oq.loanLeft) + ')' : '') + ' → 자기자본 ' + won(oq.equity) + ' · 주담대 ' + won(oq.mortgage) + ' + 취득세 ' + won(oq.tax) + ' = 필요 ' + won(oq.due) + (oq.canBuy ? '' : ' (현금 ' + won(oq.cashNeed - G.cash) + ' 부족)') + '</div>' : '')
    + (rq && rq.renewalReady ? '<div class="jl-isub">🔄 갱신 시 보증금 ' + won(rq.newDeposit) + ' · 새 한도 ' + won(rq.newLimit) + ' · 인상분 추가 대출 ' + won(rq.addBorrow) + ' + 현금 ' + won(rq.cashPay) + (rq.extFee > 0 ? ' · 🏦 만기 연장 수수료 ' + won(rq.extFee) : '') + ' (예적금 🛡️ 카드에서 실행)</div>' : '')
    + '</div>';
}

/* ============ 🆘 v55 기한이익상실 후속 — 잔여 원금 구상권 분할 상환 · 신용 회복 루프 ============
   월세 긴급 전환(또는 D-0 기한이익상실 강제 퇴거·이사) 시 보증금으로 전세대출을 전액 상환하고도 남는 잔여 원금(residualDebt)을
   🏦 기한이익상실 대위변제 / 구상권으로 이관 — 30게임일 주기 원리금 균등(기본 12개월 · 6/12/24 선택 · 100원 반올림 · 마지막 회차 잔액 정산 오차 0).
   1탭 조기 상환(10만/50만/전액 · 450ms 락 · 이중 차감 0) · 3회 연속 성실 납부 또는 전액 완납 시 💳 신용 회복(상한 850) ·
   미납 시 ⚠️ 구상권 지연 경고 + 신용 패널티(파괴적 게임오버 0 · 항상 회복 가능) · 저장은 sr3d.housing.recovery(새 localStorage 키 0). */
function jeonseRecoveryDefaults(){
  const C = D.jeonseRecovery;
  return {v:1, active:false, residualDebt:0, originalDebt:0, termMonths:C.termDefault, apr:C.apr, monthly:0,
    nextPayDay:0, startedDay:0, paidCount:0, missedCount:0, streak:0, overdue:0, lastPayDay:0,
    totalPaid:0, totalInterest:0, totalPrepaid:0, creditRecovered:0, bonusCount:0,
    clearedDay:0, clearedType:'', source:'', sourceLabel:'', homeId:'', homeName:'',
    autoRepay:true, history:[]};   // ⏳ v70 회수 시 자동 상환 토글(기본 ON) · 최근 상환 내역[{day,amt,kind,left,key}]
}
function jeonseRecoveryOf(){ return G.jeonseRecovery || (G.jeonseRecovery = jeonseRecoveryDefaults()); }
function jeonseRecoveryMonthly(principal, apr, months){   // 원리금 균등 · 100원 반올림
  const P = Math.max(0, Math.round(Number(principal) || 0)), n = Math.max(1, Math.round(Number(months) || 1)), r = (Number(apr) || 0) / 12;
  if(P <= 0) return 0;
  if(r <= 0) return Math.max(100, r100(P / n));
  return Math.max(100, r100(P * r / (1 - Math.pow(1 + r, -n))));
}
function jeonseRecoveryInterest(debt, apr){ return r100(Math.max(0, Math.round(debt || 0)) * (Number(apr) || 0) / 12); }   // 월 이자 = 잔액 × 연금리 ÷ 12 (100원 반올림)
function jeonseRecoverySaveObj(){
  const R = G.jeonseRecovery || jeonseRecoveryDefaults();
  return {v:1, active:!!R.active, residualDebt:Math.round(R.residualDebt || 0), originalDebt:Math.round(R.originalDebt || 0), termMonths:Math.floor(R.termMonths || D.jeonseRecovery.termDefault), apr:R.apr || D.jeonseRecovery.apr, monthly:Math.round(R.monthly || 0),
    nextPayDay:Math.round(R.nextPayDay || 0), startedDay:Math.round(R.startedDay || 0), paidCount:Math.floor(R.paidCount || 0), missedCount:Math.floor(R.missedCount || 0), streak:Math.floor(R.streak || 0), overdue:R.overdue ? 1 : 0, lastPayDay:Math.round(R.lastPayDay || 0),
    totalPaid:Math.round(R.totalPaid || 0), totalInterest:Math.round(R.totalInterest || 0), totalPrepaid:Math.round(R.totalPrepaid || 0), creditRecovered:Math.round(R.creditRecovered || 0), bonusCount:Math.floor(R.bonusCount || 0),
    clearedDay:Math.round(R.clearedDay || 0), clearedType:(R.clearedType || ''), source:(R.source || ''), sourceLabel:(R.sourceLabel || ''), homeId:(R.homeId || ''), homeName:(R.homeName || ''),
    autoRepay:(R.autoRepay === false ? 0 : 1), history:(Array.isArray(R.history) ? R.history.slice(-20).map(h => ({day:Math.round(h.day || 0), amt:Math.round(h.amt || 0), kind:(h.kind || 'manual'), left:Math.round(h.left || 0), key:(h.key || '')})) : [])};
}
function jeonseRecoveryQuote(){
  const R = jeonseRecoveryOf(), C = D.jeonseRecovery;
  const debt = Math.max(0, Math.round(R.residualDebt || 0));
  const active = debt > 0;
  const term = C.termOptions.indexOf(Number(R.termMonths)) >= 0 ? Number(R.termMonths) : C.termDefault;
  const paidCount = Math.max(0, Math.floor(R.paidCount || 0));
  const monthsLeft = Math.max(0, term - paidCount);
  const apr = (Number(R.apr) > 0 && isFinite(Number(R.apr))) ? Number(R.apr) : C.apr;
  const monthly = Math.max(0, Math.round(R.monthly || 0));
  const interest = active ? jeonseRecoveryInterest(debt, apr) : 0;
  const lastNow = active && ((paidCount + 1 >= term) || debt <= monthly);
  const due = active ? (lastNow ? debt + interest : monthly) : 0;
  const nextPayDay = Math.max(0, Math.round(R.nextPayDay || 0));
  const dLeft = active ? Math.max(0, nextPayDay - G.day) : 0;
  const streak = Math.max(0, Math.floor(R.streak || 0));
  const canTerm = active && !(paidCount > 0) && !(Math.floor(R.missedCount || 0) > 0) && !(Math.round(R.totalPrepaid || 0) > 0);
  const originalDebt = Math.max(0, Math.round(R.originalDebt || 0));
  return {active:active, debt:debt, originalDebt:originalDebt, termMonths:term, termOptions:C.termOptions.slice(), apr:apr, monthly:monthly, due:due, interest:interest,
    paidCount:paidCount, monthsLeft:monthsLeft, nextPayDay:nextPayDay, dLeft:dLeft, startedDay:Math.max(0, Math.round(R.startedDay || 0)), lastPayDay:Math.max(0, Math.round(R.lastPayDay || 0)),
    streak:streak, streakForBonus:C.streakForBonus, streakCredit:C.streakCredit, payoffCredit:C.payoffCredit, missCredit:C.missCredit, missMental:C.missMental,
    streakForBonusLeft:Math.max(0, C.streakForBonus - (streak % C.streakForBonus)), missedCount:Math.max(0, Math.floor(R.missedCount || 0)), overdue:!!R.overdue,
    totalPaid:Math.max(0, Math.round(R.totalPaid || 0)), totalInterest:Math.max(0, Math.round(R.totalInterest || 0)), totalPrepaid:Math.max(0, Math.round(R.totalPrepaid || 0)),
    creditRecovered:Math.max(0, Math.round(R.creditRecovered || 0)), bonusCount:Math.max(0, Math.floor(R.bonusCount || 0)),
    clearedDay:Math.max(0, Math.round(R.clearedDay || 0)), clearedType:(R.clearedType || ''), source:(R.source || ''), sourceLabel:(R.sourceLabel || ''), homeId:(R.homeId || ''), homeName:(R.homeName || ''),
    autoRepay:(R.autoRepay !== false), hist:(Array.isArray(R.history) ? R.history.slice(-3).reverse() : []), histCount:(Array.isArray(R.history) ? R.history.length : 0),   // ⏳ v70 회수 시 자동 상환 · 최근 상환 내역 3건(최신순)
    canTerm:canTerm, canAll:active && G.cash >= debt, presets:C.prepayPresets.map(a => ({amt:a, pay:Math.min(a, debt), can:G.cash >= Math.min(a, debt)})),
    pct: originalDebt > 0 ? clamp(Math.round((1 - debt / originalDebt) * 100), 0, 100) : (active ? 0 : 100)};
}
/* 🆘 잔여 원금 → 기한이익상실 대위변제/구상권 이관 (잔여 0이면 null) · 이미 진행 중인 구상권이 있으면 원금 합산 */
function jeonseRecoveryStart(residual, opts){
  opts = opts || {};
  const C = D.jeonseRecovery;
  const debt = Math.max(0, Math.round(Number(residual) || 0));
  if(!(debt > 0)) return null;
  let R = jeonseRecoveryOf();
  const prevAuto = (R.autoRepay !== false);                      // ⏳ v70 사용자 자동 상환 토글 설정 유지
  const prevHist = (Array.isArray(R.history) ? R.history.slice(-20) : []);   // 최근 상환 내역 보존
  if(R.residualDebt > 0){                               // 기존 구상권 진행 중 — 잔여 원금에 합산(기간·월 납입 유지 · 월 납입보다 잔액이 작아지면 마지막 회차 정산)
    R.residualDebt = Math.round(R.residualDebt + debt); R.originalDebt = Math.round((R.originalDebt || 0) + debt);
    R.active = true;
  } else {
    Object.assign(R, jeonseRecoveryDefaults());
    R.autoRepay = prevAuto; R.history = prevHist;
    R.active = true; R.residualDebt = debt; R.originalDebt = debt;
    R.termMonths = C.termDefault; R.apr = C.apr;
    R.monthly = jeonseRecoveryMonthly(debt, R.apr, R.termMonths);
    R.startedDay = G.day; R.nextPayDay = G.day + C.cycleDays;
    R.source = opts.source || 'exit'; R.sourceLabel = (C.sourceLabels && C.sourceLabels[R.source]) || '전세 퇴거·이사';
    R.homeId = opts.homeId || ''; R.homeName = opts.homeName || '';
    R.paidCount = 0; R.missedCount = 0; R.streak = 0; R.overdue = 0; R.lastPayDay = 0;
    R.totalPaid = 0; R.totalInterest = 0; R.totalPrepaid = 0; R.creditRecovered = 0; R.bonusCount = 0;
    R.clearedDay = 0; R.clearedType = '';
  }
  if(G.ledger && G.ledger.today){
    const LT = G.ledger.today;
    (LT.jrStart = LT.jrStart || []).push({debt:debt, total:R.residualDebt, termMonths:R.termMonths, monthly:R.monthly, nextPayDay:R.nextPayDay, source:R.source, sourceLabel:R.sourceLabel, homeId:R.homeId, homeName:R.homeName, day:G.day});
  }
  return R;
}
/* 🏦 구상권 상환 기간 선택 (첫 납입 전에만 · 6/12/24개월 원리금 균등 재계산) */
function jeonseRecoverySetTerm(months){
  const R = jeonseRecoveryOf(), C = D.jeonseRecovery, q = jeonseRecoveryQuote();
  const m = Number(months);
  if(C.termOptions.indexOf(m) < 0) return 0;
  if(!q.active){ toast('🏦 상환할 구상권 잔여 원금이 없어요', null, 1800); return 0; }
  if(!q.canTerm){ toast('🏦 <b>상환 기간 변경 불가</b><br><small>기간 선택은 첫 납입 전에만 — 이미 ' + q.paidCount + '회 납입 · 남은 ' + q.monthsLeft + '회 · 조기 상환 ' + U.won(q.totalPrepaid) + '</small>', 'warn', 2600); SR.Audio.sfx('err'); return 0; }
  if(R.termMonths === m) return 0;
  const prev = R.termMonths;
  R.termMonths = m; R.apr = C.apr;
  R.monthly = jeonseRecoveryMonthly(R.residualDebt, R.apr, m);
  if(!(R.startedDay > 0)) R.startedDay = G.day;
  if(!(R.nextPayDay > G.day)) R.nextPayDay = G.day + C.cycleDays;
  toast('🏦 <b>구상권 상환 기간 변경</b> · ' + prev + '개월 → <b>' + m + '개월</b><br><small>잔여 원금 ' + U.won(R.residualDebt) + ' · 월 납입 ' + U.won(R.monthly) + ' (원리금 균등 · 연 ' + (R.apr * 100).toFixed(1) + '% · 100원 반올림) · 다음 납입일 Day ' + R.nextPayDay + ' · 마지막 회차 잔액 정산 오차 0</small>', 'gold', 3400);
  SR.Audio.sfx('tap'); saveProfile(); refreshSavingsSheet(); refreshHousingSheet();
  return R.monthly;
}
/* ⏳ v70 최근 상환 내역 기록 (최대 20건 · kind: manual 수동 / auto 자동 / recovery 회수금) */
const JR_KIND_LABEL = {manual:'수동', auto:'자동', recovery:'회수금'};
function jeonseRecoveryLog(entry){
  const R = jeonseRecoveryOf();
  if(!Array.isArray(R.history)) R.history = [];
  const amt = Math.max(0, Math.round(Number(entry && entry.amt) || 0));
  if(!(amt > 0)) return null;
  const rec = {day:Math.max(0, Math.round(Number(entry.day != null ? entry.day : G.day) || 0)), amt:amt,
    kind:(entry.kind === 'auto' || entry.kind === 'recovery') ? entry.kind : 'manual',
    left:Math.max(0, Math.round(Number(entry.left) || 0)), key:(entry.key ? String(entry.key).slice(0, 40) : '')};
  R.history.push(rec);
  if(R.history.length > 20) R.history = R.history.slice(-20);
  return rec;
}
/* ⏳ v71 구상권 전체 상환 내역 시트(최대 20건 · 요약 · 경로별 집계 · 텍스트 복사) */
function jeonseRecoveryHistAll(){
  const R = jeonseRecoveryOf();
  const src = Array.isArray(R.history) ? R.history.slice(-20) : [];
  return src.slice().reverse().map(e => {
    const kd = (e && (e.kind === 'auto' || e.kind === 'recovery')) ? e.kind : 'manual';
    return {day:Math.max(0, Math.round((e && e.day) || 0)), amt:Math.max(0, Math.round((e && e.amt) || 0)), kind:kd, left:Math.max(0, Math.round((e && e.left) || 0)), key:(e && e.key) ? String(e.key) : ''};
  });
}
function jeonseRecoveryHistSummary(){
  const list = jeonseRecoveryHistAll();
  const kinds = {manual:{n:0, sum:0}, auto:{n:0, sum:0}, recovery:{n:0, sum:0}};
  let total = 0;
  for(const e of list){ total += e.amt; kinds[e.kind].n++; kinds[e.kind].sum += e.amt; }
  return {list:list, count:list.length, total:total, kinds:kinds};
}
function jeonseRecoveryHistText(){
  const s = jeonseRecoveryHistSummary(), won = U.won;
  const out = ['🧾 구상권 상환 내역 · 총 ' + s.count + '건 · 합계 ' + won(s.total)];
  out.push('수동 ' + s.kinds.manual.n + '건 ' + won(s.kinds.manual.sum) + ' · 자동 ' + s.kinds.auto.n + '건 ' + won(s.kinds.auto.sum) + ' · 회수금 ' + s.kinds.recovery.n + '건 ' + won(s.kinds.recovery.sum));
  out.push('────────────');
  for(const e of s.list){ out.push('Day ' + e.day + ' · −' + won(e.amt) + ' · ' + (JR_KIND_LABEL[e.kind] || '수동') + ' · ' + (e.left > 0 ? '잔액 ' + won(e.left) : '완납')); }
  return out.join('\n');
}
function jeonseRecoveryHistSheetHtml(){
  const s = jeonseRecoveryHistSummary(), won = U.won;
  const kt = (k) => '<span class="jr-hs-kindtag" data-kind="' + k + '">' + (JR_KIND_LABEL[k] || '수동') + ' <b>' + s.kinds[k].n + '건</b> <em>' + won(s.kinds[k].sum) + '</em></span>';
  let h = '<div class="jr-hs-card jr-hs-sum" data-jr-hs-count="' + s.count + '" data-jr-hs-total="' + s.total + '">'
    + '<div class="jr-hs-kv"><span>총 상환 건수</span><b class="jr-hs-count">' + s.count + '건</b></div>'
    + '<div class="jr-hs-kv"><span>총 상환 원금 합계</span><b class="jr-hs-total">' + won(s.total) + '</b></div>'
    + '<div class="jr-hs-kinds">' + kt('manual') + kt('auto') + kt('recovery') + '</div>'
    + '<div class="jr-hs-note">최신순 최대 20건 · 수동(조기 상환) / 자동(30일 출금) / 회수금(보증금 반환·회수 자동 상환)</div>'
    + '</div>';
  if(!s.count) return h + '<div class="jr-hs-empty">아직 상환 내역이 없어요</div>';
  h += '<div class="jr-hs-list" data-jr-hs-list="' + s.count + '">';
  for(const e of s.list){
    h += '<div class="jr-hs-item" data-kind="' + e.kind + '"><span class="jr-hs-day">Day ' + e.day + '</span>'
      + '<b class="jr-hs-amt">−' + won(e.amt) + '</b>'
      + '<em class="jr-hs-kind">' + (JR_KIND_LABEL[e.kind] || '수동') + '</em>'
      + '<span class="jr-hs-left' + (e.left <= 0 ? ' done' : '') + '">' + (e.left > 0 ? '잔액 ' + won(e.left) : '완납') + '</span></div>';
  }
  h += '</div>';
  h += '<button class="jr-hs-copy" type="button" data-jr-hist-copy="1">📋 텍스트 복사 <small>영수증 형식으로 복사</small></button>';
  return h;
}
function jeonseRecoveryCopyHist(){
  const s = jeonseRecoveryHistSummary(), text = jeonseRecoveryHistText(), won = U.won;
  const doneTxt = '📋 <b>상환 내역 복사 완료</b> · ' + s.count + '건 · 합계 ' + won(s.total) + ' · 영수증 형식';
  const failTxt = '📋 <b>텍스트 복사 실패</b> — 클립보드 권한이 없어요<br><small>총 ' + s.count + '건 · 합계 ' + won(s.total) + ' · 화면의 내역을 길게 눌러 직접 복사해 주세요</small>';
  const fallback = ()=>{
    let ok = false;
    try{
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '1');
      ta.style.cssText = 'position:fixed; left:-9999px; top:0; width:1px; height:1px; opacity:0;';
      document.body.appendChild(ta);
      try { ta.focus(); ta.select(); ta.setSelectionRange(0, ta.value.length); } catch(e){}
      ok = !!(document.execCommand && document.execCommand('copy'));
      if(ta.parentNode) ta.parentNode.removeChild(ta);
    }catch(e){ ok = false; }
    if(ok){ toast(doneTxt, 'good', 2600); return true; }
    toast(failTxt, 'warn', 3400);
    return false;
  };
  try{
    if(navigator.clipboard && typeof navigator.clipboard.writeText === 'function'){
      return navigator.clipboard.writeText(text).then(()=>{ toast(doneTxt, 'good', 2600); return true; }, ()=>fallback());
    }
  }catch(e){}
  try{ return Promise.resolve(fallback()); }catch(e){ return Promise.resolve(false); }
}
function ensureJrHistSheet(){
  let w = document.getElementById('jrHistWrap');
  if(w) return w;
  w = document.createElement('div');
  w.id = 'jrHistWrap';
  w.className = 'jr-hist-wrap hidden';
  w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'jrHistTitle');
  w.innerHTML = '<div id="jrHistBg" class="jr-hist-bg"></div>'
    + '<section class="jr-hist-sheet" aria-label="구상권 전체 상환 내역">'
    + '<header class="jr-hist-head"><h3 id="jrHistTitle">📋 구상권 전체 상환 내역</h3><button id="jrHistClose" class="xbtn" type="button" aria-label="구상권 전체 상환 내역 닫기" data-jr-hist-close="1">✕</button></header>'
    + '<div id="jrHistBody" class="jr-hist-body"></div></section>';
  document.body.appendChild(w);
  w.addEventListener('click', (ev)=>{
    const t = ev.target;
    if(t && t.id === 'jrHistBg'){ closeJrHistSheet(); return; }
    const cl = t && t.closest ? t.closest('[data-jr-hist-close]') : null; if(cl){ closeJrHistSheet(); return; }
    const cp = t && t.closest ? t.closest('[data-jr-hist-copy]') : null; if(cp){ jeonseRecoveryCopyHist(); return; }
  });
  return w;
}
function openJrHistSheet(){
  const w = ensureJrHistSheet();
  const body = document.getElementById('jrHistBody');
  if(body){ body.innerHTML = jeonseRecoveryHistSheetHtml(); body.scrollTop = 0; }
  w.classList.remove('hidden');
  syncModalInert();   // ♿ v157 — 구상권 내역 열림(최상위 #jrHistWrap · 아래 시트 inert)
  document.body.classList.add('jr-hist-open');
  try { SR.Audio.sfx('tap'); } catch(e){}
}
function closeJrHistSheet(){
  const w = document.getElementById('jrHistWrap');
  if(w) w.classList.add('hidden');
  if(w) syncModalInert();   // ♿ v157 — 닫힘 inert 해제(아래 시트가 남아 있으면 그 루트로 복원)
  document.body.classList.remove('jr-hist-open');
}
/* ⏳ v71 즉시 반환 보증금(퇴거·월세 전환·단계 이동) 잉여 → 기존 구상권 자동 상환 (1회 멱등 키 · 미리보기) */
function jeonseRecoveryRefundKey(src, homeId){ return (src || 'exit') + ':' + (homeId || '') + ':' + Math.max(0, Math.round(G.day || 0)); }
function jeonseRecoveryRefundPreview(pool, key){
  const R = G.jeonseRecovery;
  if(!R || R.autoRepay === false) return 0;
  const debt = Math.max(0, Math.round(R.residualDebt || 0));
  const want = Math.max(0, Math.round(Number(pool) || 0));
  if(!(debt > 0) || !(want > 0)) return 0;
  if(key && Array.isArray(R.history) && R.history.some(h => h && h.key === key)) return 0;
  return Math.min(debt, want);
}
function jrRefundTxt(r){
  if(!r || !(r.jrRepaid > 0)) return '';
  return ' · 🆘 구상권 자동 상환 ' + U.won(r.jrRepaid) + (r.jrCleared ? ' (🎉 전액 완납' + ((r.jrCredit || 0) > 0 ? ' · 💳 신용 +' + r.jrCredit : '') + ')' : ' · 남은 잔여 원금 ' + U.won(r.jrLeft || 0));
}
/* ⏳ v70 회수 시 자동 상환 ON/OFF 토글 (44px↑ · sr3d.housing.recovery.autoRepay — 새 localStorage 키 0) */
function jeonseRecoverySetAuto(on){
  const R = jeonseRecoveryOf();
  const want = (on === undefined || on === null) ? (R.autoRepay === false) : !!on;
  R.autoRepay = want;
  toast(want ? '⏳ <b>회수 시 자동 상환 ON</b><br><small>지연 보증금이 회수되어 입금되면 구상권 잔여 원금부터 자동 상환하고 남은 금액만 현금으로 입금돼요 (1회 멱등 · 이중 상환 0)</small>'
    : '⏳ <b>회수 시 자동 상환 OFF</b><br><small>지연 보증금 회수금은 구상권 상환 없이 전액 현금으로 입금돼요 · 구상권 잔여 원금은 그대로 유지</small>', want ? 'gold' : null, 2600);
  SR.Audio.sfx('tap');
  saveProfile(); updateHUD(); refreshSavingsSheet(); refreshHousingSheet();
  return want;
}
/* ⏳ v70 보증금 회수금 → 구상권 자동 상환 (토글 ON · 잔여 원금까지만 · 같은 회수 건 1회 멱등 · 남은 금액만 현금 입금)
   반환: {applied, cleared, credit, left, skipped} — credit 은 이 함수에서 실제 적용된 💳 신용 회복 점수(상한 850) */
function jeonseRecoveryOnRecovery(pool, meta){
  const R = jeonseRecoveryOf(), C = D.jeonseRecovery, want = Math.max(0, Math.round(Number(pool) || 0));
  const debt = Math.max(0, Math.round(R.residualDebt || 0));
  const out = {applied:0, cleared:false, credit:0, left:debt, skipped:''};
  if(!(debt > 0)){ out.skipped = 'nodebt'; return out; }
  if(R.autoRepay === false){ out.skipped = 'off'; return out; }
  if(!(want > 0)){ out.skipped = 'empty'; return out; }
  const key = (meta && meta.key) ? String(meta.key).slice(0, 40) : '';
  if(!Array.isArray(R.history)) R.history = [];
  if(key && R.history.some(h => h && h.key === key)){ out.skipped = 'dup'; return out; }   // 1회 멱등 — 같은 회수 건 이중 상환 0
  const amt = Math.min(debt, want);
  if(!(amt > 0)){ out.skipped = 'empty'; return out; }
  R.residualDebt = Math.max(0, Math.round(debt - amt));
  R.totalPrepaid = Math.max(0, Math.round((R.totalPrepaid || 0) + amt));   // 원금 직접 상환 — 누적 상환에 포함
  out.applied = amt; out.left = R.residualDebt;
  if(R.residualDebt <= 0){                                                 // 전액 완납 → 정상 종결 + 💳 신용 회복(상한 850 · 수동 전액 완납과 동일)
    out.cleared = true;
    R.residualDebt = 0; R.active = false; R.overdue = 0;
    R.clearedDay = G.day; R.clearedType = ((meta && meta.clearedType) || 'pending');
    const CR = G.credit || (G.credit = creditDefaults());
    if(CR.score < D.credit.recoverCap) out.credit = creditAddScore(Math.min(C.payoffCredit, D.credit.recoverCap - CR.score));
    R.creditRecovered = Math.max(0, Math.round((R.creditRecovered || 0) + out.credit));
  }
  jeonseRecoveryLog({day:G.day, amt:amt, kind:'recovery', left:R.residualDebt, key:key});
  if(G.ledger && G.ledger.today){
    const LT = G.ledger.today;
    LT.jrRecoverPay = Math.round((LT.jrRecoverPay || 0) + amt);
    if(out.credit > 0) LT.jrCredit = Math.round((LT.jrCredit || 0) + out.credit);
  }
  return out;
}
/* 💸 1탭 조기 상환 (10만 / 50만 / 전액 완납 · 450ms 락 · 이중 차감 0 · 원금 직접 상환 수수료 0) */
function jeonseRecoveryPrepay(mode){
  const R = jeonseRecoveryOf(), C = D.jeonseRecovery, q = jeonseRecoveryQuote();
  if(!q.active){ toast('🏦 상환할 구상권 잔여 원금이 없어요', null, 1800); return 0; }
  const debt = q.debt;
  const amt = mode === 'all' ? debt : Math.min(parseInt(mode, 10) || C.prepayPresets[0], debt);
  if(!(amt > 0)) return 0;
  const nowMs = Date.now();
  if(G.jrLockUntil && nowMs < G.jrLockUntil) return 0;               // 중복 클릭 방지(이중 차감 0)
  if(G.cash < amt){ toast('💸 조기 상환 현금 부족 · ' + U.won(amt - G.cash) + ' 부족<br><small>조기 상환 ' + U.won(amt) + ' / 보유 현금 ' + U.won(G.cash) + ' · 잔여 원금 ' + U.won(debt) + '</small>', 'warn', 2800); SR.Audio.sfx('err'); return 0; }
  G.jrLockUntil = nowMs + C.lockMs;
  G.cash -= amt;
  R.residualDebt = Math.max(0, Math.round(debt - amt));
  R.totalPrepaid = Math.round((R.totalPrepaid || 0) + amt);
  let cleared = false, gain = 0;
  if(R.residualDebt <= 0){
    cleared = true; R.residualDebt = 0; R.active = false; R.overdue = 0;
    R.clearedDay = G.day; R.clearedType = (mode === 'all' ? 'full' : 'prepay');
    const CR = G.credit || (G.credit = creditDefaults());
    if(CR.score < D.credit.recoverCap) gain = creditAddScore(Math.min(C.payoffCredit, D.credit.recoverCap - CR.score));
    R.creditRecovered = Math.round((R.creditRecovered || 0) + gain);
  }
  if(G.ledger && G.ledger.today){
    const LT = G.ledger.today;
    LT.jrPrepay = Math.round((LT.jrPrepay || 0) + amt);
    if(gain > 0) LT.jrCredit = Math.round((LT.jrCredit || 0) + gain);
  }
  if(cleared){
    toast('🎉 <b>구상권 전액 완납!</b> · <span style="white-space:nowrap">−' + U.won(amt) + '</span><br><small>잔여 원금 ₩0 · <b>정상 종결</b> · 💳 신용 ' + (gain > 0 ? '+' + gain + ' → ' + creditScore() + '점' : '이미 상한 ' + creditScore() + '점') + ' (상한 ' + D.credit.recoverCap + ' · 전액 완납 1회) · ' + C.clearedJokes[G.day % C.clearedJokes.length] + '</small>', 'gold', 4800);
    SR.Audio.sfx('complete'); haptic(25);
  } else {
    toast('💸 <b>구상권 조기 상환</b> · <span style="white-space:nowrap">−' + U.won(amt) + '</span><br><small>남은 잔여 원금 ' + U.won(R.residualDebt) + ' · 월 납입 ' + U.won(R.monthly) + ' 유지(마지막 회차 잔액 정산) · 다음 납입일 Day ' + R.nextPayDay + ' (D-' + q.dLeft + ') · 원금 직접 상환 수수료 0 · 💳 신용 변동 없음</small>', 'gold', 3600);
    SR.Audio.sfx('cash'); haptic(16);
  }
  jeonseRecoveryLog({day:G.day, amt:amt, kind:'manual', left:R.residualDebt});   // ⏳ v70 최근 상환 내역(수동)
  saveProfile(); updateHUD(); refreshSavingsSheet(); refreshHousingSheet();
  if(G.sheetId === 'ledger') openLedger();
  try { if(typeof checkMilestones === 'function') checkMilestones(); } catch(e){}
  return {amt:amt, left:R.residualDebt, cleared:cleared, credit:gain};
}
/* 🏦 ⑪ 구상권 분할 상환 자동 출금 — settleLedgerDay ⑩ 전세자금대출 다음 · 30게임일마다 원리금 균등 · 마지막 회차 잔액 정산 오차 0 · 현금 부족 시 지연(파괴적 게임오버 0) */
function jeonseRecoverySettle(newDay){
  const R = G.jeonseRecovery; if(!R) return null;
  let debt = Math.max(0, Math.round(R.residualDebt || 0));
  if(!(debt > 0)) return null;
  const C = D.jeonseRecovery;
  if(!(R.nextPayDay > 0)) R.nextPayDay = newDay + C.cycleDays;
  if(newDay < R.nextPayDay) return null;
  const apr = (Number(R.apr) > 0 && isFinite(Number(R.apr))) ? Number(R.apr) : C.apr;
  const term = Math.max(1, Math.floor(R.termMonths || C.termDefault));
  const out = {due:0, paid:0, interest:0, principalPart:0, missed:false, missCount:Math.max(0, Math.floor(R.missedCount || 0)), completed:false, cycles:0,
    left:debt, nextPayDay:R.nextPayDay, homeName:R.homeName || '', streakCredit:0, payoffCredit:0, bonusCredit:0, streakAwarded:false, completedPayoff:false, clearedType:'', mentalPenalty:0};
  let guard = 0;
  while(newDay >= R.nextPayDay && guard < 24 && debt > 0){
    guard++;
    const monthly = Math.max(0, Math.round(R.monthly || 0));
    const interest = jeonseRecoveryInterest(debt, apr);
    const last = (Math.floor(R.paidCount || 0) + 1 >= term) || debt <= monthly;
    const due = last ? debt + interest : monthly;
    const paid = Math.min(Math.max(0, Math.floor(G.cash)), due);
    G.cash -= paid;
    const intPaid = Math.min(paid, interest);
    const prinPaid = Math.max(0, Math.min(debt, paid - intPaid));
    debt = Math.max(0, debt - prinPaid);
    R.residualDebt = debt;
    if(prinPaid > 0){ jeonseRecoveryLog({day:Math.round(R.nextPayDay), amt:prinPaid, kind:'auto', left:debt}); }   // ⏳ v70 최근 상환 내역(자동 · 30일 납입일 기준)
    R.totalPaid = Math.round((R.totalPaid || 0) + paid);
    R.totalInterest = Math.round((R.totalInterest || 0) + intPaid);
    out.due += due; out.paid += paid; out.interest += intPaid; out.principalPart += prinPaid; out.cycles++;
    if(paid < due){
      R.missedCount = Math.floor(R.missedCount || 0) + 1; R.streak = 0; R.overdue = 1;
      out.missed = true; out.missCount = R.missedCount;
      try { const Lf = lifeOf(); Lf.mental = clamp(Lf.mental - C.missMental, 0, 100); out.mentalPenalty += C.missMental; } catch(e){}
    } else {
      R.streak = Math.floor(R.streak || 0) + 1; R.overdue = 0;
      R.paidCount = Math.floor(R.paidCount || 0) + 1;
      R.lastPayDay = Math.max(0, Math.round(R.nextPayDay));
      if(R.streak % C.streakForBonus === 0){ out.streakCredit += C.streakCredit; out.streakAwarded = true; R.bonusCount = Math.floor(R.bonusCount || 0) + 1; }
    }
    R.nextPayDay = Math.round(R.nextPayDay) + C.cycleDays;
    out.left = debt; out.nextPayDay = R.nextPayDay;
    if(debt <= 0){
      R.residualDebt = 0; R.active = false; R.overdue = 0; R.clearedDay = newDay; R.clearedType = 'paid';
      out.completed = true; out.completedPayoff = true; out.clearedType = 'paid';
      out.payoffCredit += C.payoffCredit;
      break;
    }
  }
  out.bonusCredit = out.streakCredit + out.payoffCredit;
  return out;
}
/* 🆘 구상권 분할 상환 카드 — 예적금 🏦 전세자금대출 카드 아래 · 한빛부동산 상단 (신규 HUD 버튼 0 · 인라인 버튼 44px) */
/* ⏳ v70 최근 상환 내역 3건 — 일자 · 금액 · 경로[수동/자동/회수금] */
function jeonseRecoveryHistHtml(q){
  const won = U.won;
  const list = (q && Array.isArray(q.hist)) ? q.hist : [];
  const Rr = G.jeonseRecovery;
  const totalN = (q && q.histCount > 0) ? q.histCount : ((Rr && Array.isArray(Rr.history)) ? Rr.history.length : 0);
  const moreBtn = totalN > 0 ? '<button class="jr-hist-more" type="button" data-jr-hist-open="1" aria-label="구상권 전체 상환 내역 보기 ' + totalN + '건">📋 전체 상환 내역 보기 (' + totalN + '건)</button>' : '';
  let h = '<div class="jr-hist" data-jr-hist="' + list.length + '" data-jr-hist-total="' + totalN + '"><div class="jr-hist-t">🧾 최근 상환 내역 <small>' + (list.length ? '일자 · 금액 · 경로(수동/자동/회수금)' : '') + '</small></div>';
  if(!list.length) return h + '<div class="jr-hist-empty">아직 상환 내역이 없어요 — 조기 상환 · 자동 출금 · 회수금 상환이 기록돼요</div>' + moreBtn + '</div>';
  for(const e of list){
    const kd = (e.kind === 'auto' || e.kind === 'recovery') ? e.kind : 'manual';
    h += '<div class="jr-hist-row" data-kind="' + kd + '"><span class="jr-hist-day">Day ' + Math.max(0, Math.round(e.day || 0)) + '</span>'
      + '<b class="jr-hist-amt">−' + won(e.amt || 0) + '</b>'
      + '<em class="jr-hist-kind">' + (JR_KIND_LABEL[kd] || '수동') + '</em></div>';
  }
  return h + moreBtn + '</div>';
}
function jeonseRecoveryHtml(secCls){
  const q = jeonseRecoveryQuote(), R = jeonseRecoveryOf(), won = U.won, C = D.jeonseRecovery;
  if(!(q.debt > 0) && !(q.originalDebt > 0)) return '';
  let h = '<div class="' + (secCls || 'sec-title') + '">🆘 구상권 분할 상환</div>';
  if(!q.active){
    const clrTxt = q.clearedType === 'paid' ? '기한 내 완납' : (q.clearedType === 'pending' ? '지연 보증금 회수 상환' : (q.clearedType === 'refund' ? '즉시 반환 보증금 상환' : (q.clearedType === 'full' ? '전액 완납' : '조기 완납')));
    return h + '<div class="jr-card cleared" data-jr-card="1" data-jr-active="0" data-jr-debt="0">'
      + '<div class="jr-top"><span class="jr-ic">🏦</span><b>구상권 분할 상환 완납</b><span class="jr-badge done">✅ 완납 · Day ' + q.clearedDay + '</span><em>연 ' + (q.apr * 100).toFixed(1) + '%</em></div>'
      + '<div class="jr-bal"><b>₩0</b><small>/ 원금 ' + won(q.originalDebt) + ' · ' + clrTxt + ' · 💳 신용 회복 +' + q.creditRecovered + '</small></div>'
      + '<div class="jr-bar"><i style="width:100%"></i></div>'
      + '<div class="jr-note">✅ <b>정상 종결</b> — 기한이익상실 이후 남은 전세대출 잔여 원금을 모두 갚았어요. 💳 신용 ' + creditScore() + '점 · 누적 상환 ' + won(q.totalPaid + q.totalPrepaid) + '(이자 ' + won(q.totalInterest) + ') · ' + C.clearedJokes[Math.max(0, G.day) % C.clearedJokes.length] + '</div>'
      + jeonseRecoveryHistHtml(q)
      + '</div>';
  }
  const presetBtns = q.presets.map(p => {
    const tag = Math.round(p.amt / 10000) + '만 조기 상환';
    return '<button class="jr-btn ghost" type="button" data-jr-prepay="' + p.amt + '"' + (p.can ? '' : ' disabled') + '>💸 ' + tag + ' <small>원금 −' + won(p.pay) + (p.can ? ' · 남은 ' + won(q.debt - p.pay) : ' · ' + won(p.pay - G.cash) + ' 부족') + '</small></button>';
  }).join('');
  const allBtn = '<button class="jr-btn" type="button" data-jr-prepay="all"' + (q.canAll ? '' : ' disabled') + '>💸 전액 완납 · ' + won(q.debt) + ' <small>💳 신용 +' + C.payoffCredit + ' (상한 ' + D.credit.recoverCap + ')' + (q.canAll ? '' : ' · ' + won(q.debt - G.cash) + ' 부족') + '</small></button>';
  const termBtns = q.canTerm
    ? '<div class="jr-term"><span>상환 기간</span>' + C.termOptions.map(m => '<button class="jr-termbtn' + (q.termMonths === m ? ' on' : '') + '" type="button" data-jr-term="' + m + '">' + m + '개월<small>월 ' + won(jeonseRecoveryMonthly(q.debt, q.apr, m)) + '</small></button>').join('') + '</div>'
    : '<div class="jr-term off"><span>상환 기간</span><b>' + q.termMonths + '개월</b><small>첫 납입 후에는 기간을 바꿀 수 없어요 — 조기 상환은 언제든 가능</small></div>';
  return h + '<div class="jr-card' + (q.overdue ? ' warn' : '') + '" data-jr-card="1" data-jr-active="1" data-jr-debt="' + q.debt + '" data-jr-overdue="' + (q.overdue ? '1' : '0') + '">'
    + '<div class="jr-top"><span class="jr-ic">🏦</span><b>기한이익상실 대위변제 · 구상권</b>'
      + (q.overdue ? '<span class="jr-badge over">⚠️ 구상권 지연 경고 · ' + q.missedCount + '회</span>' : '<span class="jr-badge">📆 분할 상환 중 · ' + q.paidCount + '/' + q.termMonths + '회</span>')
      + '<em>연 ' + (q.apr * 100).toFixed(1) + '%</em></div>'
    + '<div class="jr-bal"><b>−' + won(q.debt) + '</b><small>/ 원금 ' + won(q.originalDebt) + ' · ' + q.sourceLabel + (q.homeName ? ' · ' + q.homeName : '') + '</small></div>'
    + '<div class="jr-bar"><i style="width:' + q.pct + '%"></i></div>'
    + '<div class="jr-grid">'
      + '<span>월 납입 <b>' + won(q.monthly) + '</b> <small>원리금 균등 · 이번 회차 ' + won(q.due) + '(이자 ' + won(q.interest) + ')</small></span>'
      + '<span>다음 납입일 <b>Day ' + q.nextPayDay + ' (D-' + q.dLeft + ')</b> <small>30게임일 주기 자동 출금</small></span>'
      + '<span>연속 성실 납부 <b>' + q.streak + '회</b> <small>' + q.streakForBonus + '회마다 💳 신용 +' + q.streakCredit + ' · 다음 보너스까지 ' + q.streakForBonusLeft + '회</small></span>'
      + '<span>납입 <b>' + q.paidCount + '/' + q.termMonths + '회</b> · 남은 <b>' + q.monthsLeft + '회</b></span>'
      + '<span>누적 상환 <b>' + won(q.totalPaid + q.totalPrepaid) + '</b> <small>이자 ' + won(q.totalInterest) + '</small></span>'
      + '<span>누적 신용 회복 <b>+' + q.creditRecovered + '</b> <small>상한 ' + D.credit.recoverCap + ' · 전액 완납 +' + q.payoffCredit + '</small></span>'
    + '</div>'
    + '<div class="jr-auto-row">'
      + '<button class="jr-auto' + (q.autoRepay ? ' on' : '') + '" type="button" role="switch" aria-checked="' + (q.autoRepay ? 'true' : 'false') + '" data-jr-auto="1">'
        + '<span class="jr-auto-lab">⏳ 회수 시 자동 상환</span>'
        + '<span class="jr-auto-state">' + (q.autoRepay ? 'ON' : 'OFF') + '</span>'
      + '</button>'
      + '<div class="jr-auto-sub">⏳ 반환 대기 보증금 회수금이 입금되면 구상권 잔여 원금부터 자동 상환 → 남은 금액만 현금 입금 (같은 회수 건 1회 멱등 · 이중 상환 0)</div>'
    + '</div>'
    + (q.overdue ? '<div class="jr-warn">⚠️ <b>구상권 지연 경고</b> — 마지막 납입이 밀려 연속 성실 납부가 0회로 초기화됐어요. 💳 신용 −' + q.missCredit + ' · 🧠 멘탈 −' + q.missMental + ' · 지금 조기 상환하거나 다음 납입일에 갚으면 다시 성실 납부가 쌓여요 · 파괴적 게임오버 없음 — 언제든 회복 가능! · ' + C.missJokes[Math.max(0, q.missedCount - 1) % C.missJokes.length] + '</div>' : '')
    + termBtns
    + '<div class="jr-ops">' + presetBtns + allBtn + '</div>'
    + jeonseRecoveryHistHtml(q)
    + '<div class="jr-note">🆘 기한이익상실 대위변제 <b>구상권</b> — 월세 전환/강제 퇴거 때 보증금으로 전세대출을 다 갚고도 남은 잔여 원금이에요. 30게임일마다 원리금 균등 자동 출금(100원 반올림 · 마지막 회차 잔액 정산 오차 0) · <b>' + q.streakForBonus + '회 연속 성실 납부</b>마다 💳 신용 +' + q.streakCredit + ' · <b>전액 완납</b> 시 💳 신용 +' + q.payoffCredit + ' (상한 ' + D.credit.recoverCap + ') · 미납 시 💳 신용 −' + q.missCredit + ' · 🧠 멘탈 −' + q.missMental + ' · 조기 상환은 원금 직접 상환(수수료 0 · 이미 결제 · 이중 차감 0) · 영구 게임오버 없음 — 언제든 갚으면 회복!</div>'
    + '</div>';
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
/* ---- v17 주식 2.0 헬퍼 ---- */
function stockFee(amount){ return Math.max(1, Math.round(amount * D.stocks2.feeRate)); }   // 0.25%
function stockTax(amount){ return Math.round(amount * D.stocks2.taxRate); }               // 0.18% (매도)
function newsById(id){ return D.stocks2.news.find(n => n.id === id) || null; }
function newsFx(){                                   // 활성 속보의 월드 효과 집계
  let fareMul = 1, fuelMul = 1, loanRateAdd = 0;
  const M = G.market; if(!M) return {fareMul, fuelMul, loanRateAdd};
  for(const a of M.active){ const n = newsById(a.id); if(!n || !n.world) continue;
    if(n.world.fareMul) fareMul *= n.world.fareMul;
    if(n.world.fuelMul) fuelMul *= n.world.fuelMul;
    if(n.world.loanRateAdd) loanRateAdd += n.world.loanRateAdd;
  }
  return {fareMul: Math.round(fareMul*1000)/1000, fuelMul: Math.round(fuelMul*1000)/1000, loanRateAdd};
}
function newsTailMul(){ return clamp(1 - (Number(D.stocks2.newsFrontLoad) || 0), 0, 1); }   // v82 — 속보 잔여 반영 비율(1 − 선반영 0.8 = 0.2)
function newsBias(stockId){                          // 틱당 bias (소수) · v82 — 선반영 후 남은 20%만 여러 틱에 걸쳐 완만히 반영
  const M = G.market; if(!M || !M.active.length) return 0;
  let b = 0; const tm = newsTailMul();
  for(const a of M.active){ const n = newsById(a.id); if(!n || !n.impact) continue;
    const v = n.impact[stockId]; if(v) b += v * tm / n.dur; }
  return b;
}
/* v82 — 속보 선반영: 발표 순간 impact 의 newsFrontLoad(80%)를 즉시 가격에 반영(단타 폭리 차단) */
function applyNewsFrontLoad(n){
  const out = {}; if(!n || !n.impact || !G.stocks) return out;
  const fl = clamp(Number(D.stocks2.newsFrontLoad) || 0, 0, 1);
  if(fl <= 0) return out;
  for(const id in n.impact){
    const s = G.stocks[id]; const v = n.impact[id]; if(!s || !v) continue;
    const before = s.p;
    s.p = Math.max(500, Math.round(s.p * Math.exp(v * fl)));
    s.hist.push(s.p); if(s.hist.length > 60) s.hist.shift();
    out[id] = {before:before, after:s.p};
    saveStock(id);
  }
  return out;
}
function spawnNews(forceId){
  const M = G.market; if(!M) return null;
  const pool = D.stocks2.news.filter(n => !M.active.some(a => a.id === n.id) && n.id !== forceId);
  const n = forceId ? newsById(forceId) : U.pick(pool);
  if(!n || M.active.some(a => a.id === n.id)) return null;   // 중복 속보 금지
  M.seq = (Math.floor(M.seq) || 0) + 1;
  M.active.push({id:n.id, left:n.dur, uid:M.seq}); M.unseen = true; M.nextTick = U.randi(D.stocks2.newsEveryTicks[0], D.stocks2.newsEveryTicks[1]);
  applyNewsFrontLoad(n);   // v82 — 발표 순간 80% 선반영(뉴스 보고 사자마자 단타 불가)
  const md = $('stockDot'); if(md) md.classList.remove('hidden');
  try { jeonseLoanRateAlert(n, M.seq); } catch(e){}   // v37 rate-shock alert — holders only, once per news uid
  saveProfile();
  toast('📰 <b>속보</b> · ' + n.head + (n.tone === 'up' ? ' <small>호재</small>' : n.tone === 'down' ? ' <small>악재</small>' : ' <small>혼조</small>'), 'gold', 3200);
  return n;
}
function updateMarketTicks(){                        // tickStocks() 맨 앞에서 호출
  const M = G.market; if(!M) return;
  for(const a of M.active) a.left--;
  M.active = M.active.filter(a => a.left > 0);
  if(M.nextTick > 0) M.nextTick--;
  if(M.nextTick <= 0 && M.active.length < D.stocks2.maxActive) spawnNews();
}
function stockMent(rate){                            // 손절/익절 멘탈 한 줄
  const M = D.stocks2.ment;
  if(rate >= M.up2) return {lv:2, tone:'hot', text:'🚀 +' + rate.toFixed(1) + '% — 계좌에 불이 붙었다. …언제 팔지? 욕심은 금물.'};
  if(rate >= M.up1) return {lv:1, tone:'up',  text:'📈 +' + rate.toFixed(1) + '% 수익권 — 익절할까, 더 갈까? 기준을 정해 두자.'};
  if(rate <= M.dn2) return {lv:-2, tone:'ice', text:'🧊 ' + rate.toFixed(1) + '% — 물타기 유혹이 온다. 오늘은 폰을 덮자.'};
  if(rate <= M.dn1) return {lv:-1, tone:'dn',  text:'📉 ' + rate.toFixed(1) + '% 손실권 — 손절도 투자다. 버티는 것도 투자다.'};
  return null;
}
function stocksTabsHtml(tab){
  return '<div class="inv-tabs fin-tabs" role="tablist">'
    + '<button class="inv-tab' + (tab === 'stocks' ? ' on' : '') + '" type="button" role="tab" aria-selected="' + (tab === 'stocks') + '" data-fin-tab="stocks">📈 주식</button>'
    + '<button class="inv-tab' + (tab === 'savings' ? ' on' : '') + '" type="button" role="tab" aria-selected="' + (tab === 'savings') + '" data-fin-tab="savings">🏦 예적금</button></div>';
}
function openStocks(){
  if(G.market && G.market.unseen){ G.market.unseen = false; const d = $('stockDot'); if(d) d.classList.add('hidden'); saveProfile(); }
  if(!G.selStock) G.selStock = D.stocks[0].id;
  if(G.stocksTab !== 'savings') G.stocksTab = 'stocks';
  openSheet(G.stocksTab === 'savings' ? '🏦 예적금 · 파킹통장' : '📈 주식 앱', '<div id="finTabs">' + stocksTabsHtml(G.stocksTab) + '</div><div id="finPane"></div>', 'stocks');
  renderStocks();
  // 700ms 시세 갱신은 주식 탭에서만 — 예적금 탭은 조작 중 화면이 바뀌지 않게 멈춘다
  if(!stockTimerId) stockTimerId = setInterval(()=>{ if(G.sheetId === 'stocks' && G.stocksTab !== 'savings') renderStocks(); }, 700);
}
let stockTimerId = null;
function renderStocks(){
  if(G.sheetId !== 'stocks') return;
  const body = $('sheetBody');
  // 🏦 v23 재테크 탭 — [📈 주식 | 🏦 예적금] (HUD 버튼 추가 없음 · 48쌍 겹침 0 유지). 탭 바는 고정, 내용만 #finPane에 그린다
  if(!$('finPane')) body.innerHTML = '<div id="finTabs">' + stocksTabsHtml(G.stocksTab) + '</div><div id="finPane"></div>';
  const pane = $('finPane');
  const tab = G.stocksTab === 'savings' ? 'savings' : 'stocks';
  const stEl = $('sheetTitle'); if(stEl) stEl.textContent = tab === 'savings' ? '🏦 예적금 · 파킹통장' : '📈 주식 앱';
  const tabsEl = $('finTabs');
  if(tabsEl) for(const b of tabsEl.querySelectorAll('[data-fin-tab]')){ const on = b.dataset.finTab === tab; if(b.classList.contains('on') !== on){ b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); } }
  if(tab === 'savings'){ pane.innerHTML = savingsHtml(); return; }
  const M = G.market || {active:[]};
  const cur = M.active.length ? newsById(M.active[Math.floor(Date.now() / 3500) % M.active.length].id) : null;
  let h = '<div class="mkt-ticker' + (cur ? ' on tone-' + cur.tone : '') + '"><span class="mt-lbl">📰 속보</span>'
    + '<span class="mt-txt">' + (cur ? cur.head : '장중 속보 없음 — 차분한 장세') + '</span>'
    + (M.active.length > 1 ? '<span class="mt-cnt">+' + (M.active.length - 1) + '</span>' : '') + '</div>';
  // v82 — 주식 완화 규칙 1줄 안내(시세 주기·수수료·세금·단타 잠금·속보 선반영)
  const S2 = D.stocks2;
  const feePct = +(S2.feeRate * 100).toFixed(2), taxPct = +(S2.taxRate * 100).toFixed(2);
  const tickSecTxt = S2.tickSec || 10, holdSecTxt = S2.minHoldSec != null ? S2.minHoldSec : 20;
  const frontPct = Math.round((S2.newsFrontLoad || 0) * 100);
  h += '<div class="mkt-rule" data-mkt-rule="1">⏱ ' + tickSecTxt + '초 시세 · 수수료 ' + feePct + '%+세금 ' + taxPct + '% · 매수 후 ' + holdSecTxt + '초 매도 잠금 · 속보 즉시 반영</div>';
  h += '<div class="sec-title">실시간 허구 종목 ' + D.stocks.length + '선 · 내 현금 <b style="color:var(--gold)">' + U.won(G.cash) + '</b></div>';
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
  const rate = ss.q > 0 && ss.avg > 0 ? (ss.p - ss.avg) / ss.avg * 100 : 0;
  const ment = ss.q > 0 ? stockMent(rate) : null;
  const lockLeft = stockLockLeft(ss);
  const rl = ss.realized || 0;
  const pnlTxt = (pnl >= 0 ? '+' : '−') + U.won(Math.abs(pnl));
  const rlTxt = (rl >= 0 ? '+' : '−') + U.won(Math.abs(rl));
  h += '<div class="stock-detail">'
    + '<div class="sd-head"><div><div class="nm">' + sel.icon + ' ' + sel.name + '</div><div style="font-size:10.5px;color:var(--muted)">' + sel.desc + '</div></div>'
    + '<div style="text-align:right"><div class="px">' + U.fmt(ss.p) + '<small style="font-size:13px;color:var(--muted)">원</small></div><div class="sd-ch ' + cls + '">' + (ch>=0?'▲ +':'▼ ') + ch.toFixed(2) + '%</div></div></div>'
    + '<canvas id="sdChart"></canvas>'
    + '<div class="sd-hold"><span>보유 <b>' + ss.q + '주</b> · 평단(수수료 포함) <b>' + (ss.q>0?U.fmt(ss.avg)+'원':'-') + '</b></span><span>평가손익 <b class="' + (pnl>=0?'up':'down') + '">' + pnlTxt + '</b></span></div>'
    + '<div class="sd-hold2"><span>수익률 <b class="' + (rate >= 0 ? 'up' : 'down') + '">' + (rate >= 0 ? '+' : '') + rate.toFixed(2) + '%</b></span>'
    + '<span>실현손익 <b class="' + (rl >= 0 ? 'up' : 'down') + '">' + rlTxt + '</b></span></div>'
    + (lockLeft > 0 ? '<div class="sd-hold2" data-sd-lock="1"><span>⏳ 단타 잠금 <b class="down">' + lockLeft + '초</b> 남음 · 매도 불가</span></div>' : '')
    + (ment ? '<div class="sd-ment tone-' + ment.tone + '">' + ment.text + '</div>' : '')
    + '<div class="qty-row">'
    + [1,5,10,'max'].map(q=>'<button class="qty-chip' + (G.tradeQty===q?' on':'') + '" data-qty="' + q + '">' + (q==='max'?'최대':q+'주') + '</button>').join('')
    + '</div>'
    + '<div class="trade-row"><button class="btn buy" id="btnBuy">매수</button><button class="btn gold" id="btnSell">매도</button></div>'
    + '<div class="note" style="padding:8px 2px 0">총 보유 주식 평가액 <b style="color:var(--txt)">' + U.won(totalVal) + '</b> · 수수료 ' + feePct + '%(매수·매도) · 매도 시 증권거래세 ' + taxPct + '% · 매수 후 ' + holdSecTxt + '초 매도 잠금 · 평단은 수수료를 포함해 계산돼요.<br>시세는 ' + tickSecTxt + '초마다 갱신 · 속보는 ' + ((S2.newsEveryTicks[0]) * tickSecTxt) + '~' + ((S2.newsEveryTicks[1]) * tickSecTxt) + '초마다 1건, 발표 순간 ' + frontPct + '%가 즉시 반영되고 나머지는 약 ' + (Math.min.apply(null, S2.news.map(n=>n.dur)) * tickSecTxt) + '~' + (Math.max.apply(null, S2.news.map(n=>n.dur)) * tickSecTxt) + '초에 걸쳐 완만히 반영돼요. 1틱 최대 등락폭 ±' + +(S2.maxTickMove * 100).toFixed(1) + '%.</div>'
    + '</div>';
  pane.innerHTML = h;
  // sparklines + big chart
  for(const d of D.stocks){ const cv = body.querySelector('canvas[data-spark="' + d.id + '"]'); if(cv) drawSpark(cv, G.stocks[d.id].hist, d.color); }
  const big = $('sdChart'); if(big) drawBigChart(big, ss.hist, sel.color, ss.q>0 ? ss.avg : 0);
}
function getQty(id, mode){
  const s = G.stocks[id];
  const maxBuy = Math.floor(G.cash / (s.p * (1 + D.stocks2.feeRate)));   // 수수료까지 감안한 최대 수량
  if(G.tradeQty === 'max') return mode === 'buy' ? Math.max(0, maxBuy) : s.q;
  return Math.max(0, Math.min(G.tradeQty, mode === 'buy' ? maxBuy : s.q));
}
/* v82 — 매수 후 minHoldSec(20초) 단타 잠금: 남은 잠금 시간(초) */
function stockLockLeft(s){
  const holdMs = Math.max(0, Number(D.stocks2.minHoldSec) || 0) * 1000;
  if(!s || !s.buyAt || holdMs <= 0) return 0;
  const left = s.buyAt + holdMs - Date.now();
  return left > 0 ? Math.ceil(left / 1000) : 0;
}
function tradeStock(id, mode){
  const s = G.stocks[id], d = D.stocks.find(x => x.id === id);
  const qty = getQty(id, mode);
  if(qty <= 0){ toast(mode === 'buy' ? '현금이 부족해 1주도 못 사요' : '보유한 주식이 없어요', 'warn'); SR.Audio.sfx('err'); return; }
  const amount = Math.round(qty * s.p);
  if(mode === 'sell'){
    const lockLeft = stockLockLeft(s);
    if(lockLeft > 0){
      toast('⏳ 단타 방지 — 매수 후 ' + Math.round(Number(D.stocks2.minHoldSec) || 0) + '초 동안은 매도할 수 없어요 <small>(' + lockLeft + '초 남음)</small>', 'warn', 1900);
      SR.Audio.sfx('err'); return;
    }
  }
  if(mode === 'buy'){
    const fee = stockFee(amount), total = amount + fee;
    if(total > G.cash){ toast('💸 수수료까지 합치면 현금이 부족해요', 'warn'); SR.Audio.sfx('err'); return; }
    G.cash -= total;
    const newQ = s.q + qty;
    s.avg = (s.avg * s.q + total) / newQ;      // 평단에 수수료 포함 → 실질 손익분기
    s.q = newQ;
    s.buyAt = Date.now();                      // v82 — 매수 시각(20초 단타 잠금 시작)
    if(G.ledger) G.ledger.today.investFee += fee;
    toast('📈 ' + d.name + ' ' + qty + '주 매수 · ' + U.won(total) + ' <small>수수료 ' + U.won(fee) + '</small>', 'good');
    SR.Audio.sfx('buy');
  } else {
    const fee = stockFee(amount), tax = stockTax(amount), net = amount - fee - tax;
    const realized = net - s.avg * qty;
    G.cash += net; s.realized = (s.realized || 0) + Math.round(realized);
    G.stats.stockRealized = (G.stats.stockRealized || 0) + Math.round(realized);
    if(G.ledger){ G.ledger.today.investFee += fee; G.ledger.today.tax += tax; }
    s.q -= qty; if(s.q <= 0){ s.q = 0; s.avg = 0; s.buyAt = 0; }
    toast('💰 ' + d.name + ' ' + qty + '주 매도 · +' + U.won(net) + ' <small>수수료 ' + U.won(fee) + ' · 세금 ' + U.won(tax) + '</small>', 'gold');
    SR.Audio.sfx('cash');
  }
  saveProfile(); saveStock(id); renderStocks(); updateHUD();
  if(typeof checkMilestones === 'function') checkMilestones();  // v18 훅
}
function tickStocks(){
  updateMarketTicks();                              // v17 속보 틱
  const maxMove = clamp(Number(D.stocks2.maxTickMove) || 0.02, 0.002, 0.1);   // v82 — 1틱 최대 등락폭 캡
  for(const d of D.stocks){
    const s = G.stocks[d.id];
    let ret = d.drift + newsBias(d.id) + d.vol * 0.55 * U.gauss();
    if(Math.random() < 0.009) ret += (Math.random() < 0.5 ? -1 : 1) * d.vol * 1.6;
    ret = clamp(ret, -maxMove, maxMove);             // v82 — 초단위 급등락 방지(±2% 캡)
    s.p = Math.max(500, Math.round(s.p * Math.exp(ret)));
    s.hist.push(s.p); if(s.hist.length > 60) s.hist.shift();
    if(s.q > 0 && s.avg > 0){                        // 손절/익절 멘탈 크로싱 토스트
      const m = stockMent((s.p - s.avg) / s.avg * 100);
      const lv = m ? m.lv : 0;
      if(lv !== (s.mentLv || 0)){
        s.mentLv = lv;
        if(m && Math.abs(lv) >= 1) toast(d.icon + ' <b>' + d.name + '</b> ' + m.text, lv > 0 ? 'gold' : 'warn', 2900);
      }
    }
  }
  saveAllStocks();
  try { if(typeof checkMilestones === 'function') checkMilestones(); } catch(e){}   // v18 순자산 마일스톤
}

/* ============ 모드 전환 ============ */
function showHUD(on){ $('hud').classList.toggle('hidden', !on); $('controls').classList.toggle('hidden', !on); }
/* v38.1 — 실내 상단 배너가 우측 현금/다이아 박스와 겹치지 않도록 가용 폭을 실측 (겹침 0px) */
function layoutModePill(){
  const pill = hudEls.modePill, cashEl = document.querySelector('.hud-cash');
  if(!pill || !cashEl) return;
  const cr = cashEl.getBoundingClientRect(), pr = pill.getBoundingClientRect();
  const avail = Math.floor(cr.left - pr.left - 8);
  const px = Math.max(90, avail) + 'px';
  if(pill.style.maxWidth !== px) pill.style.maxWidth = px;
}
function enterInteriorCommon(meta){
  resetDining();
  clearTryOn(true); // 실내로 들어가면 진행 중인 미구매 피팅은 원래 옷으로 복원
  G.mode = 'interior';
  if(charG.parent !== meta.scene){ if(charG.parent) charG.parent.remove(charG); meta.scene.add(charG); }
  charG.visible = true;
  const sp = meta.spawn;
  charG.position.set(sp.x, 0, sp.z); charG.rotation.y = sp.yaw;
  G.char.x = sp.x; G.char.z = sp.z; G.char.yaw = sp.yaw;
  // v79 — 입장 스폰 안전 보정: 구조물/배치 가구/실내 NPC 몸과 겹쳐 시작하지 않도록(정상 스폰은 변화 0)
  if(I.resolve){ const rs0 = I.resolve(meta, G.char.x, G.char.z, I.COL_R); G.char.x = rs0.x; G.char.z = rs0.z; }
  if(I.npcSep){ const ns0 = I.npcSep(meta, G.char.x, G.char.z, I.COL_R, null); G.char.x = ns0.x; G.char.z = ns0.z; }
  charG.position.set(G.char.x, 0, G.char.z);
  icam.init = false; icam.yaw = sp.yaw + Math.PI; icam.lastDrag = -9;
  setFaceView(false);
  orbit.yaw = 0;
  G.handleView = false; setHandleBtn(false);
  syncVehicleVisual();
  W.setBeacon(null);
  SR.Audio.sfx('bell'); // 매장/백화점 입장 벨 "띵!"
  hudEls.modePill.classList.remove('hidden');
  closeHudSheets();
  hudEls.modeLabel.textContent = meta.title;
  layoutModePill();   // v38.1 — 배너 최대 폭 실측 (우측 현금/다이아 박스와 0px 겹침)
  $('bAccel').classList.add('hidden'); $('bBrake').classList.add('hidden');
  $('bAction').classList.add('hidden');
  $('bShop').classList.toggle('hidden', !meta.shop);
  if(meta.shop) $('bShop').textContent = meta.shop.label;
  $('bElev').classList.toggle('hidden', !(meta.type === 'dept'));
  hudEls.receipt.classList.add('hidden'); G.receiptTimer = 0; G.receipt = null;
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
  else if(def.id === 'showroom'){ openDealer(); toast('🏎️ Y 모터스 탈것 전시장 · 무료 시승 & 구매!', 'gold'); }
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
  else if(id === 'showroom'){ openDealer(); toast('🏎️ Y 모터스 탈것 전시장 · 무료 시승 & 구매!', 'gold'); }
  saveProfile();
}
function exitInterior(){
  const meta = I.active; if(!meta) return;
  resetDining();
  clearTryOn(true); // 백화점을 나가면 미구매 피팅 옷은 자동 복원
  if(I.film.on){ I.stopFilm(); $('filmBar').classList.add('hidden'); G.filmOn = false; }
  document.body.classList.remove('filming');
  I.hide();
  meta.scene.remove(charG);
  worldScene.add(charG);
  hideDock(); closeSheet();
  setFaceView(false); orbit.yaw = 0;
  hudEls.modePill.classList.add('hidden');
  $('bShop').classList.add('hidden'); $('bRest').classList.add('hidden'); $('bElev').classList.add('hidden');
  $('bAction').classList.remove('hidden');
  $('bAccel').classList.remove('hidden'); $('bBrake').classList.remove('hidden');
  const ex = meta.exit || {x:15, z:8.6, yaw:0};
  G.mode = 'foot';
  G.alt = 0; G.vSpeed = 0;
  G.char.x = ex.x; G.char.z = ex.z; G.char.yaw = ex.yaw;
  charG.position.set(ex.x, groundY(ex.x, ex.z), ex.z); charG.rotation.y = ex.yaw;
  chase.yaw = ex.yaw; chase.init = false;
  $('bInterior').classList.add('hidden');
  // 탈것이 멀리 있으면 근처로 가져와 둔다 (건물 밖)
  if(U.dist(G.pos.x, G.pos.z, ex.x, ex.z) > 30){
    G.pos.x = ex.x + Math.sin(ex.yaw)*2.2; G.pos.z = ex.z + Math.cos(ex.yaw)*2.2; G.pos.yaw = ex.yaw; G.speed = 0;
    // 충돌 보정
    const o = {x:G.pos.x, z:G.pos.z}; W.resolve(o, 0.7); G.pos.x = o.x; G.pos.z = o.z;
  }
  syncVehicleVisual();
  SR.Audio.sfx('tap');
  saveProfile();
}

/* 🎮 바로가기: 신명백화점 8F 장난감·오락실로 바로 이동 */
function quickArcade(){
  if(!G.started || G.fading) return;
  SR.Audio.sfx('warp');
  if(G.mode === 'interior'){
    const a = I.active;
    if(a && a.type === 'dept'){ if(a.floor === '8'){ openInfo(); return; } goFloor('8'); return; }
    exitInterior();
  }
  G.speed = 0; G.lastPortal = D.portals.find(p=>p.id==='dept');
  enterInteriorCommon(I.show('dept:8'));
  toast('🎮 8F 장난감·오락실 도착! 인형뽑기 · 사격 · 농구 · 라이딩', 'gold', 2600);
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
  if(G.dining){
    if(G.dining.stage === 'done'){
      G.promptSpot = {action:'stand', label:'🧾 일어나기 (계산 완료)'};
      if(G.promptKey !== '_stand'){ G.promptKey = '_stand'; btn.textContent = '🧾 일어나기 (계산 완료)'; btn.classList.remove('hidden'); }
    } else {
      G.promptSpot = null;
      if(G.promptKey !== '_dining'){ G.promptKey = '_dining'; btn.classList.add('hidden'); }
    }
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
  else if(sp.action === 'rest') restBedTap();   // 🛏 v152 — 1탭 오탭 수면(하루 넘어감·정산) 방지 2탭 가드 경유
  else if(sp.action === 'mirror') setFaceView(true);
  else if(sp.action === 'look'){ if(I.active && I.active.type === 'dept') openLook(I.active.floor); }
  else if(sp.action === 'info') openInfo();
  else if(sp.action === 'tryon'){ if(I.active && I.active.floor) openTryOn(I.active.floor); }
  else if(sp.action === 'fitting'){ if(window.SR && SR.Fit){ hideDock(); SR.Fit.open('dept'); } }
  else if(sp.action === 'sit') openOrderSheet(sp.table != null ? sp.table : 0);
  else if(sp.action === 'stand') standUp();
  else if(sp.action === 'film') startFilm();
  else if(sp.action === 'snack') buySnack();
  else if(sp.action === 'mg'){ if(window.SR && SR.MG) SR.MG.open(sp.game); }
}
/* 🛏 v152 — 집 침대 '🛏 휴식하기' 2탭 가드(사전 프로브 실측: 1탭 → 페이드 → Day+1 · 20:30→08:00 · 하루 정산 −₩39,700 = 오탭으로 하루가 사라짐)
   · UI 경로(#bInterior → doSpotAction 'rest' · #bRest)만 restBedTap() 경유: 2.5초 안 두 번째 탭에만 restAtHome()(기존 수면 로직 무수정)
   · 첫 탭 = warn 토스트만(수면·정산·페이드 0) · 미보유 모델하우스는 기존 경고 토스트 경로 그대로(arm 안 함) · SR.debug.restAtHome() 즉시 호출은 기존 그대로 */
let restArmAt = 0;
function restBedTap(){
  const a = I.active; if(!a || a.type !== 'home' || G.fading) return;
  if(!G.homes.includes(a.homeId)){ restAtHome(); return; }
  const now = performance.now();
  if(now - restArmAt > 2500){
    restArmAt = now;
    toast('⚠️ 한 번 더 누르면 잠들어요 · 하루가 지나가고 오늘 정산돼요', 'warn', 2400);
    return;
  }
  restArmAt = 0;
  restAtHome();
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
    // v18 — 집 등급(restBonus)·계약 단계(전세 +60 · 자가 +120)만큼 수면 속도 버프가 길어져요
    const rec = G.housing && G.housing[a.homeId];
    const hm = D.homes.find(x => x.id === a.homeId);
    const stageAdd = (rec && rec.stage === 'jeonse') ? 60 : (rec && rec.stage === 'own') ? 120 : 0;
    const buff = 300 + stageAdd + ((hm && hm.restBonus) || 0);
    G.energy = 100; G.hunger = clamp(G.hunger + 12, 0, 100);
    if(G.life) G.life.mental = clamp(G.life.mental + D.life.sleepMental, 0, 100);   // 🎭 v19 취침 멘탈 +5
    G.buffs.rest = buff; G.timeMin = 8*60; G.day += 1;
    if(G.life) G.life.nextMin = Math.round(gameAbsMin() + U.rand(15, 25));          // 자고 일어난 직후엔 이벤트를 잠시 쉬어 간다
    settleLedgerDay(G.day);
    saveProfile();
    setTimeout(()=>{
      fade.classList.remove('on');
      G.fading = false;
      toast('🌅 푹 잤다! 기력 100 · ' + Math.round(buff / 60) + '분간 이동속도 +5% · 🧠 멘탈 +' + D.life.sleepMental, 'good', 3200);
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
  layoutModePill();   // v38.1 — 영화 종료 후 배너 폭 재실측
  $('bShop').classList.toggle('hidden', !(I.active && I.active.shop));
  if(I.active && I.active.dock) showDock();
  charG.visible = true;
  G.energy = clamp(G.energy + 25, 0, 100); G.hunger = clamp(G.hunger + 15, 0, 100);
  G.buffs.cine = D.cinema.buff;
  saveProfile();
  SR.Audio.sfx('chime');
  toast(D.cinema.buffText, 'gold', 3600);
  toast('🍿 영화 관람 완료! 기력 +25 · 배고픔 +15', 'good', 3200);
  charG.position.set(0, 0, 3.4); G.char.x = 0; G.char.z = 3.4; G.char.yaw = Math.PI; icam.yaw = G.char.yaw + Math.PI; icam.init = false;
  updateInteriorPrompt(true);
}

/* ============ 입어보기(무료 피팅) vs 구매 ============ */
function refreshShopSheet(){
  if(G.sheetId === 'tryon') openTryOn(G.tryonFloor);
  else if(G.sheetId === 'look' && G.lookFloor) openLook(G.lookFloor);
  else if(G.sheetId === 'dealer') openDealer();
  else if(G.sheetId === 'inventory') openInventory();
}
function refitOutfit(){ refreshLooks(); showDock(); refreshShopSheet(); }
/* 👕 입어보기: 잔액 차감 0원 · 소유 목록 미추가 · 임시 피팅만 */
function tryOnOutfit(id){
  const it = D.outfits.find(o=>o.id===id); if(!it) return;
  questEvent('tryon');
  if(G.owned.includes(id)){
    if(G.outfit[it.cat].id === id && !(G.tryon && G.tryon.items && G.tryon.items[it.cat])) return;
    if(G.tryon && G.tryon.items) delete G.tryon.items[it.cat];
    G.outfit[it.cat] = {id:it.id, name:it.name, color:it.color, style:it.style, price:it.price};
    cleanupTryon();
    refreshLooks(); saveProfile(); showDock(); SR.Audio.sfx('ok'); refreshShopSheet();
    toast('👕 내 옷 <b>' + it.name + '</b> 착용! (무료)', 'good');
    return;
  }
  if(!G.tryon) G.tryon = {items:{}, last:null};
  G.tryon.items[it.cat] = {id:it.id, name:it.name, color:it.color, style:it.style, price:it.price, cat:it.cat};
  G.tryon.last = id;
  refreshLooks(); refitOutfit(); renderTryonBar(); SR.Audio.sfx('tap');
  toast('👕 <b>' + it.name + '</b> 입어보는 중 · 아직 구매 전이에요 (잔액 차감 없음)', 'gold', 2400);
}
/* 💳 구매하기: 잔액 차감 + 소유 저장 + 즉시 착용 */
function buyOutfit(id){
  const it = D.outfits.find(o=>o.id===id); if(!it) return;
  if(G.owned.includes(id)){ tryOnOutfit(id); return; }
  if(G.cash < it.price){ toast('💸 현금이 부족해요! 배달을 뛰어서 모아 보세요', 'warn'); SR.Audio.sfx('err'); return; }
  G.cash -= it.price; G.owned.push(id);
  G.outfit[it.cat] = {id:it.id, name:it.name, color:it.color, style:it.style, price:it.price};
  if(G.tryon && G.tryon.items) delete G.tryon.items[it.cat];
  cleanupTryon();
  refreshLooks(); saveProfile(); updateHUD(); showDock(); SR.Audio.sfx('buy'); refitOutfit(); renderTryonBar();
  toast('👕 <b>' + it.name + '</b> 구매 완료 & 착용! (-' + U.won(it.price) + ')', 'good', 2600);
}
function cleanupTryon(){
  if(!G.tryon) return;
  if(!G.tryon.items || !Object.keys(G.tryon.items).length) G.tryon = null;
  else { const ids = Object.keys(G.tryon.items); if(!ids.includes(G.tryon.last)) G.tryon.last = ids[ids.length-1]; }
}
function clearTryOn(silent){
  if(!G.tryon) return;
  G.tryon = null; refreshLooks(); renderTryonBar();
  if(!silent) toast('↩ 원래 입고 있던 옷으로 되돌렸어요 (구매하지 않은 피팅 옷은 해제)', null, 2000);
}
function renderTryonBar(){
  const bar = $('tryonBar'); if(!bar) return;
  const t = G.tryon;
  if(!t || !t.items || !Object.keys(t.items).length){ bar.classList.add('hidden'); return; }
  const ids = Object.keys(t.items);
  const lastIt = t.items[ids.find(c=>t.items[c].id === t.last) || ids[0]];
  $('tryonName').textContent = lastIt.name + (ids.length > 1 ? ' 외 ' + (ids.length - 1) + '벌' : '');
  $('tryonPrice').textContent = U.won(lastIt.price);
  bar.classList.remove('hidden');
}
/* (구버전 호환) */
function buyOrWearOutfit(id){ tryOnOutfit(id); }
/* ✨ 코스메틱 착용/해제 */
function toggleCosmetic(id){
  if(!G.cosmetics.includes(id)){ toast('아직 없는 코스메틱이에요. 8F 오락실 인형뽑기에서 뽑아 보세요!', null, 2000); return; }
  G.cosmetic = (G.cosmetic === id) ? null : id;
  refreshLooks(); saveProfile(); SR.Audio.sfx('ok'); refreshShopSheet();
  const c = D.cosmetics.find(x=>x.id===id);
  toast(G.cosmetic ? '✨ <b>' + (c ? c.name : '') + '</b> 착용! 거울에서 확인해 보세요' : '✨ 코스메틱 해제', 'good');
}
/* ============ 탈것 전시장 · 내 차고 · 무료 시승 ============ */
function vehSpecHtml(v){
  if(v.id === 'scooter'){
    const sl = D.scooterLevels[G.scooterLv-1];
    return '<span class="vchip">최고속도 ' + Math.round(sl.max*3.6) + ' km/h</span><span class="vchip">Lv.' + sl.lv + ' ' + sl.name + '</span><span class="vchip">🔧 B1 튜닝 가능</span>';
  }
  return (v.gemOnly ? '<span class="vchip gem">💎 캐시 전용</span>' : '') + '<span class="vchip">최고속도 ' + Math.round(v.max*3.6) + ' km/h</span><span class="vchip">가속 ' + '★'.repeat(v.stars) + '☆'.repeat(Math.max(0, 5 - v.stars)) + '</span>' + (v.fly ? '<span class="vchip">✈️ 비행 · ▲상승 ▼하강</span>' : '');
}
function openDealer(tab){
  if(!G.started) return;
  SR.Audio.sfx('tap');
  questEvent('dealer');
  if(tab === 'cash' || tab === 'show') G.dealerTab = tab;
  const tb = G.dealerTab === 'cash' ? 'cash' : 'show';
  const cur = activeVehId();
  const gemVehs = D.vehicles.filter(v=>v.gemOnly);
  let h = '<div class="look-hero dealer-hero"><div class="lh-nm">🏎️ Y 모터스 탈것 전시장</div><div class="lh-sub">명동 대로변 전시장 · 기본 배달 스쿠터는 무료 보유! 오토바이 · 슈퍼카 · 헬리콥터를 <b>무료 시승</b>해 보고, 마음에 들면 구매하세요.<br>💰 현금 <b>' + U.won(G.cash) + '</b> · 💎 다이아 <b>' + U.fmt(G.gems) + '</b> · 보유 탈것 ' + G.vehicles.length + '/' + D.vehicles.length + '</div></div>';
  h += '<div class="inv-tabs dealer-tabs" role="tablist">'
    + '<button class="inv-tab' + (tb === 'show' ? ' on' : '') + '" data-dealer-tab="show" role="tab" aria-selected="' + (tb === 'show') + '">💰 현금 전시장</button>'
    + '<button class="inv-tab gem' + (tb === 'cash' ? ' on' : '') + '" data-dealer-tab="cash" role="tab" aria-selected="' + (tb === 'cash') + '">💎 캐시 전용 <i>' + gemVehs.length + '</i></button>'
    + '</div>';
  if(tb === 'show'){
    const ALnow = G.autoloan || autoLoanDefaults();
    h += '<div class="sec-title">🚗 내 차고 · 탑승할 탈것</div><div class="veh-list">';
    for(const v of D.vehicles){
      if(!G.vehicles.includes(v.id)) continue;
      const on = (cur === v.id) && !G.trial;
      const al = (ALnow.active && ALnow.vehId === v.id) ? ALnow : null;
      h += '<div class="veh-card' + (on ? ' using' : ' owned') + (v.gemOnly ? ' cash' : '') + '"><div class="vc-top"><span class="vc-ic">' + v.icon + '</span><div class="vc-tt"><div class="vc-nm">' + v.name + (v.gemOnly ? ' <span class="cash-badge">💎 캐시 전용</span>' : '') + (al ? ' <span class="hbadge loan">🏦 할부</span>' : '') + (on ? ' <span class="hbadge cur">탑승 중</span>' : ' <span class="hbadge owned">보유</span>') + '</div><div class="vc-sub">' + v.sub + '</div></div></div>'
        + '<div class="vc-spec">' + vehSpecHtml(v) + '</div>'
        + (al ? '<div class="vc-loan">🏦 할부 진행 중 · 잔액 ' + U.won(al.remaining) + ' · ' + al.monthsLeft + '/' + al.monthsTotal + '회 남음 · 월 ' + U.won(al.monthly) + ' · 연 ' + (al.apr * 100).toFixed(1) + '% · 다음 결제일 Day ' + al.nextBillDay + '</div>' : '')
        + '<div class="vc-btns">' + (on ? '<button class="btn gold sm" disabled>✓ 지금 탑승 중</button>' : '<button class="btn mint sm" data-veh-ride="' + v.id + '">' + v.icon + ' 탑승하기</button>') + '</div>' + resaleHtml(v) + '</div>';
    }
    h += '</div>';
    h += '<div class="sec-title">✨ 현금 전시장 · 무료 시승 & 구매</div><div class="veh-list">';
    for(const v of D.vehicles){
      if(v.id === 'scooter' || v.gemOnly || G.vehicles.includes(v.id)) continue;
      const afford = G.cash >= v.price;
      const trialing = G.trial && G.trial.id === v.id;
      const q12 = autoLoanQuote(v, 12), q36 = autoLoanQuote(v, 36);
      const loanLock = ALnow.active ? ('이미 진행 중인 차 할부 1건 — ' + ALnow.label + ' 잔액 ' + U.won(ALnow.remaining) + ' (동시 ' + D.vehicleLoan.maxLoans + '건 제한 · 중도 완납 후 가능)') : '';
      const downPoor = G.cash < q12.down;
      const loanOff = !!loanLock || downPoor;
      const loanWhy = loanLock ? loanLock : (downPoor ? ('선수금 20% ' + U.won(q12.down) + ' 부족 — 보유 ' + U.won(G.cash) + ' (' + U.won(q12.down - G.cash) + ' 부족)') : '');
      h += '<div class="veh-card show"><div class="vc-top"><span class="vc-ic">' + v.icon + '</span><div class="vc-tt"><div class="vc-nm">' + v.name + '</div><div class="vc-sub">' + v.sub + '</div></div><span class="vc-price">' + U.won(v.price) + '</span></div>'
        + '<div class="vc-desc">' + v.desc + '</div>'
        + '<div class="vc-spec">' + vehSpecHtml(v) + '</div>'
        + '<div class="vc-btns">'
        + '<button class="btn cyan sm" data-veh-trial="' + v.id + '">' + (trialing ? '🏁 시승 중…' : '🏁 무료 시승 ' + D.vehicleTrialSec + '초') + '</button>'
        + '<button class="btn buy sm" data-veh-buy="' + v.id + '"' + (afford ? '' : ' disabled') + '>' + (afford ? '💳 구매하기' : U.won(v.price - G.cash) + ' 부족') + '</button>'
        + '</div>'
        + '<div class="ln-box' + (loanOff ? ' off' : '') + '">'
          + '<div class="ln-head"><span>🏦 할부 구매 (선수금 20%)</span><em>신용 ' + creditScore() + '점 · 연 ' + (q12.apr * 100).toFixed(1) + '%</em></div>'
          + '<div class="ln-price">선수금 지금 <b>' + U.won(q12.down) + '</b> · 원금 ' + U.won(q12.principal) + '</div>'
          + '<div class="ln-line"><span>12개월</span><b>' + U.won(q12.monthly) + ' × 12회</b> <small>월 납입 · 총 이자 ' + U.won(q12.totalInterest) + ' · 마지막 회차 ' + U.won(q12.lastDue) + '</small></div>'
          + '<div class="ln-line"><span>36개월</span><b>' + U.won(q36.monthly) + ' × 36회</b> <small>월 납입 · 총 이자 ' + U.won(q36.totalInterest) + ' · 마지막 회차 ' + U.won(q36.lastDue) + '</small></div>'
          + '<div class="ln-btns">'
            + '<button class="btn buy sm ln-btn" data-veh-loan="' + v.id + ':12"' + (loanOff ? ' disabled' : '') + '>🏦 할부 구매 (선수금 20%)</button>'
            + '<button class="btn ghost sm ln-btn" data-veh-loan="' + v.id + ':36"' + (loanOff ? ' disabled' : '') + '>36개월 할부</button>'
          + '</div>'
          + (loanOff ? '<div class="ln-reason">' + loanWhy + '</div>'
                     : '<div class="ln-reason ok">첫 결제일 Day ' + (G.day + D.vehicleLoan.cycleDays) + ' · 승인 즉시 탑승 · 연체 ' + D.vehicleLoan.repoMiss + '회 시 차량 압류</div>')
        + '</div></div>';
    }
    h += '</div>';
    h += '<div class="gem-strip"><span>💎 캐시 전용 한정판은 <b>오직 다이아로만</b> 구매할 수 있어요!</span><button class="btn sm gold" data-dealer-tab="cash">💎 캐시 전용 보기</button></div>';
    h += '<div class="note">💡 구매한 탈것은 <b>🎒 내 보관함 · 🚗 내 차고</b>에서 언제든 갈아탈 수 있어요. 시승은 <b>무료 ' + D.vehicleTrialSec + '초</b>이고, 시승 중에는 구매 전이라 ' + D.vehicleTrialSec + '초가 지나면 자동으로 내 탈것으로 돌아가요.<br>🚁 헬리콥터는 <b>▲상승 / ▼하강</b>(또는 Space / Shift)으로 날아 다니고, 착륙한 뒤 하차! 신호등·지상 차량 충돌도 무시해요.<br>🏦 <b>할부 구매</b>는 차값의 <b>선수금 20%</b>를 지금 내고 나머지를 <b>12/36개월 원리금 균등 상환</b> — 금리는 신용점수 연동 <b>700↑ 연 ' + (D.vehicleLoan.goodApr * 100).toFixed(1) + '% / 기본 ' + (D.vehicleLoan.baseApr * 100).toFixed(1) + '% / 500↓ 연 ' + (D.vehicleLoan.badApr * 100).toFixed(1) + '%</b> · 동시 1건 · 정산 순서 ① 생활비 → ② 카드 → ③ 차 할부 · 연체 1회 신용 −' + D.vehicleLoan.penalty + ' · <b>' + D.vehicleLoan.repoMiss + '회 연체 시 차량 압류</b>.</div>';
    openSheet('🏎️ Y 모터스 탈것 전시장', h, 'dealer');
  } else {
    h += '<div class="gem-notice"><b>💎 캐시 전용 한정판</b> — 일반 현금(₩)으로는 <b>절대 구매할 수 없어요.</b> 오직 <b>💎 다이아</b>로만 구매 가능! 시승은 무료 ' + D.vehicleTrialSec + '초.<br>보유 다이아 <b>💎 ' + U.fmt(G.gems) + '</b> <button class="btn sm gold" data-open-gems="1">💎 다이아 상점</button> <span class="testbadge">테스트 모드 · 실제 결제 없음</span></div>';
    h += '<div class="veh-list">';
    for(const v of gemVehs){
      const owned = G.vehicles.includes(v.id), on = cur === v.id, trialing = G.trial && G.trial.id === v.id;
      const afford = G.gems >= v.gems;
      let btns = '';
      if(on) btns += '<button class="btn gold sm" disabled>✓ 지금 탑승 중</button>';
      else if(owned) btns += '<button class="btn mint sm" data-veh-ride="' + v.id + '">' + v.icon + ' 타기</button>';
      else btns += '<button class="btn buy sm gem' + (afford ? '' : ' short') + '" data-veh-buy="' + v.id + '">💎 구매 · ' + U.fmt(v.gems) + ' 다이아</button>';
      if(!owned) btns += '<button class="btn cyan sm" data-veh-trial="' + v.id + '">' + (trialing ? '🏁 시승 중…' : '🏁 무료 시승 ' + D.vehicleTrialSec + '초') + '</button>';
      h += '<div class="veh-card cash' + (on ? ' using' : owned ? ' owned' : '') + '"><div class="vc-top"><span class="vc-ic">' + v.icon + '</span><div class="vc-tt"><div class="vc-nm">' + v.name + ' <span class="cash-badge">💎 캐시 전용</span>' + (on ? ' <span class="hbadge cur">탑승 중</span>' : owned ? ' <span class="hbadge owned">보유</span>' : '') + '</div><div class="vc-sub">' + v.sub + '</div></div><span class="vc-price gem">💎 ' + U.fmt(v.gems) + '</span></div>'
        + '<div class="vc-desc">' + v.desc + '</div>'
        + '<div class="vc-spec">' + vehSpecHtml(v) + '</div>'
        + '<div class="vc-btns">' + btns + '</div></div>';
    }
    h += '</div>';
    h += '<div class="note">💎 캐시 전용 탈것은 구매 버튼에 <b>💎 구매</b>만 표시되고 <b>현금(₩) 결제 버튼은 없어요.</b> 다이아가 부족하면 <b>💎 다이아 상점</b>(테스트 모드 · 실제 결제 없음)에서 체험 충전하거나, 퀘스트 보상으로 조금씩 모아 보세요!</div>';
    openSheet('🏎️ Y 모터스 · 💎 캐시 전용', h, 'dealer');
  }
}
function buyVehicle(id){
  const v = vehById(id); if(!v || v.id === 'scooter') return;
  if(G.vehicles.includes(id)){ setVehicle(id); return; }
  if(v.gemOnly){
    // 💎 캐시 전용 한정판 — 현금으로는 절대 구매 불가, 오직 다이아로만!
    if(G.gems < v.gems){
      toast('💎 다이아가 부족해요! (보유 💎 ' + U.fmt(G.gems) + ' / 필요 💎 ' + U.fmt(v.gems) + ')<br><small>다이아 상점에서 체험 충전(테스트 모드)으로 채울 수 있어요</small>', 'warn', 2800);
      SR.Audio.sfx('err');
      return;
    }
    G.stats.gemSpent = (G.stats.gemSpent || 0) + v.gems;
    SR.gems.spend(v.gems, 'vehicle:' + v.id);
    G.vehicles.push(id); G.vehicle = id;
    if(G.trial && G.trial.id === id) G.trial = null;
    renderTrialBar(); refreshLooks(); syncVehicleVisual(); saveProfile(); updateHUD();
    SR.Audio.sfx('buy'); SR.Audio.sfx('chime');
    toast('🎉 <b>' + v.name + '</b> 💎 구매 완료! 캐시 전용 한정판이 내 차고에 들어왔어요', 'gold', 3400);
    if(G.mode === 'drive'){ G.speed = 0; G.alt = 0; G.vSpeed = 0; }
    if(G.sheetId === 'dealer') openDealer('cash');
    return;
  }
  if(G.cash < v.price){ toast('💸 현금이 부족해요! <b>🏁 무료 시승</b>으로 먼저 체험해 보세요', 'warn'); SR.Audio.sfx('err'); return; }
  G.cash -= v.price; G.vehicles.push(id); G.vehicle = id;
  carAcquire(id);                                  // 🚗 v27 취득일 기록 — 감가·자동차세 시작
  if(G.trial && G.trial.id === id) G.trial = null;
  renderTrialBar(); refreshLooks(); syncVehicleVisual(); saveProfile(); updateHUD();
  SR.Audio.sfx('buy'); SR.Audio.sfx('cash');
  toast('🎉 <b>' + v.name + '</b> 구매 완료! 이제 내 탈것이에요', 'gold', 3200);
  if(G.mode === 'drive'){ G.speed = 0; G.alt = 0; G.vSpeed = 0; }
  if(G.sheetId === 'dealer') openDealer();
}
function setVehicle(id){
  if(!G.vehicles.includes(id)) return;
  const v = vehById(id); if(!v) return;
  const wasInterior = G.mode === 'interior';
  G.trial = null; G.vehicle = id; renderTrialBar();
  if(wasInterior){ closeSheet(); exitInterior(); }
  else closeSheet();
  G.speed = 0; G.alt = 0; G.vSpeed = 0;
  if(G.mode === 'foot'){
    G.pos.x = G.char.x; G.pos.z = G.char.z; G.pos.yaw = G.char.yaw;
    const o = {x:G.pos.x, z:G.pos.z}; W.resolve(o, 1.2); G.pos.x = o.x; G.pos.z = o.z;
    mountIfNear();
  }
  refreshLooks(); syncVehicleVisual(); saveProfile(); updateHUD();
  SR.Audio.sfx('ok');
  if(!wasInterior) toast(v.icon + ' <b>' + v.name + '</b> 탑승! ' + (v.fly ? '▲상승 ▼하강으로 날아 보세요' : '출발~'), 'gold', 2200);
}
function startTrial(id){
  const v = vehById(id); if(!v) return;
  if(G.vehicles.includes(id)){ openDealer(); toast(v.icon + ' 이미 내 탈것이에요 · [🚗 내 차고]에서 탑승하세요', null, 2000); return; }
  const wasInterior = G.mode === 'interior';
  if(wasInterior){ closeSheet(); exitInterior(); }
  else closeSheet();
  G.trial = {id:id, t:D.vehicleTrialSec, ended:false, extCount:0};
  G.speed = 0; G.alt = 0; G.vSpeed = 0;
  if(G.mode === 'foot'){
    G.pos.x = G.char.x; G.pos.z = G.char.z; G.pos.yaw = G.char.yaw;
    const o = {x:G.pos.x, z:G.pos.z}; W.resolve(o, 1.2); G.pos.x = o.x; G.pos.z = o.z;
    mountIfNear();
  }
  refreshLooks(); syncVehicleVisual(); renderTrialBar(); SR.Audio.sfx('warp');
  questEvent('dealer');
  toast('🏁 <b>' + v.name + '</b> 무료 시승 시작! ' + D.vehicleTrialSec + '초 체험 · 아직 구매 전이에요', 'gold', 3000);
}
function endTrial(silent){
  if(!G.trial) return;
  const v = vehById(G.trial.id);
  G.trial = null; renderTrialBar();
  G.speed = 0; G.alt = 0; G.vSpeed = 0;
  refreshLooks(); syncVehicleVisual(); saveProfile(); updateHUD();
  $('bUp').classList.add('hidden'); $('bDown').classList.add('hidden');
  if(!silent) toast('⏰ 시승 종료! ' + (v ? v.icon + ' ' + v.name : '') + ' 구매 전이라 내 탈것으로 돌아왔어요', 'gold', 2800);
}
function renderTrialBar(){
  const bar = $('trialBar'); if(!bar) return;
  if(!G.trial || !G.started){ bar.classList.add('hidden'); return; }
  const v = vehById(G.trial.id); if(!v){ bar.classList.add('hidden'); return; }
  $('trialName').textContent = v.icon + ' ' + v.name;
  const tb = $('trialBuy');
  if(tb) tb.innerHTML = v.gemOnly ? ('💎 구매하기 · <b id="trialPrice">💎 ' + U.fmt(v.gems) + '</b>') : ('💳 구매하기 · <b id="trialPrice">' + U.won(v.price) + '</b>');
  const ended = !!G.trial.ended;
  const note = bar.querySelector('.fb-note');
  if(note) note.innerHTML = ended ? '시승 <b>종료!</b> · 아직 구매 전' : ('남은 시간 <b id="trialTime">' + Math.max(0, Math.ceil(G.trial.t)) + '초</b> · 무료');
  bar.classList.toggle('ended', ended);
  const badge = bar.querySelector('.fb-badge'); if(badge) badge.textContent = ended ? '⏰ 시승 종료 · 아직 구매 전' : '🏁 시승 중 · 아직 구매 전';
  const ext = $('trialAdExt');
  if(ext){
    ext.classList.toggle('hidden', !(ended || G.trial.t <= 10));
    ext.disabled = !!G.trialAdBusy;
    ext.innerHTML = G.trialAdBusy ? '📺 광고 준비 중…' : '📺 광고 보고 +20초 연장';
  }
  bar.classList.toggle('hidden', G.mode === 'interior');
}
/* 📺 보상형 광고 ②: 탈것 무료 시승 종료 직전(10초 이내)/종료 배너에서 +20초 연장 */
function claimTrialAdExt(){
  if(!G.trial || G.trialAdBusy || !SR.Ads) return;
  if(!(G.trial.ended || G.trial.t <= 10)){ toast('⏰ 시승 종료 직전(10초 이내)에 연장할 수 있어요', null, 1800); return; }
  SR.Audio.unlock(); SR.Audio.sfx('tap');
  G.trialAdBusy = true; renderTrialBar();
  SR.Ads.showRewarded({title:'무료 시승 +20초 연장', body:'광고를 끝까지 보면 시승 시간이 20초 늘어나요!'}).then(ok=>{
    G.trialAdBusy = false;
    if(!G.trial) return;
    if(!ok){ renderTrialBar(); toast('📺 광고를 끝까지 봐야 연장돼요', null, 2000); return; }
    G.trial.ended = false; G.trial.t = Math.max(0, G.trial.t || 0) + 20; G.trial.extCount = (G.trial.extCount || 0) + 1;
    renderTrialBar(); updateHUD(); saveProfile();
    SR.Audio.sfx('ok'); haptic(25);
    toast('📺 광고 보상! <b>무료 시승 +20초 연장</b> · 남은 시간 ' + Math.ceil(G.trial.t) + '초', 'gold', 2400);
  });
}

/* ============ 📺 보상형 광고 ①·④ + 전면 광고 피로도 (승인 01·02·06호) ============ */
function claimReceiptAdDouble(){
  if(!G.receipt || G.receipt.doubled || G.receiptAdBusy || !SR.Ads) return;
  SR.Audio.unlock(); SR.Audio.sfx('tap');
  const btn = $('rcAdDouble');
  G.receiptAdBusy = true; if(btn) btn.disabled = true;
  SR.Ads.showRewarded({title:'배달 완료 보상 2배', body:'광고를 끝까지 보면 이 배달의 배달료를 2배로 드려요!', icon:'💰'}).then(ok=>{
    G.receiptAdBusy = false;
    const rc = G.receipt;
    if(!ok){
      if(btn && rc && !rc.doubled) btn.disabled = false;
      toast('📺 광고를 끝까지 봐야 보상을 받을 수 있어요', null, 2200);
      return;
    }
    if(!rc || rc.doubled) return;
    rc.doubled = true;
    const bonus = rc.total;
    G.cash += bonus; G.stats.earned += bonus; G.stats.adBonus = (G.stats.adBonus || 0) + bonus;
    ledgerOnAdBonus(bonus);
    saveProfile(); updateHUD();
    const rows = $('rcRows'); if(rows) rows.insertAdjacentHTML('beforeend', '<div class="row ad"><span>📺 광고 보상 2배</span><b>+' + U.won(bonus) + '</b></div>');
    $('rcTotal').textContent = U.won(rc.total * 2);
    if(btn){ btn.disabled = true; btn.innerHTML = '✓ 2배 보상 받음'; }
    const note = $('rcAdNote'); if(note) note.textContent = '광고 보상 2배 적용 완료 · 테스트 광고(실제 광고 없음)';
    SR.Audio.sfx('cash'); SR.Audio.sfx('complete'); haptic(30);
    toast('📺 광고 보상! <b>배달료 2배 +' + U.won(bonus) + '</b> 입금', 'gold', 2600);
    if(hudEls.receipt && !hudEls.receipt.classList.contains('hidden')) G.receiptTimer = Math.max(G.receiptTimer, 4);
  });
}
/* 🧾 v153 — 영수증 8초 자동 닫힘 완화(사전 프로브 실측: 포커스·호버 중에도 타이머 감소 · 타이머 0 자동 닫힘 시 포커스 BODY 낙하 · 제목은 '🧾 배달 완료!' 고정)
   · 읽는 중 = 마우스 호버(pointerenter/leave · pointerType==='mouse') 또는 #receipt 안 키보드 포커스(:focus-visible) → 남은 시간 정지(벗어나면 남은 시간부터 재개 · 터치 pointerenter 는 정지 안 함)
   · 제목(.rc-title) 기존 텍스트 노드만 '🧾 배달 완료! · N초 후 닫힘' / '🧾 배달 완료! · ⏸ 읽는 중' — 값이 바뀔 때만 DOM 쓰기(새 노드 0 · 타이머 상수 8초·hideReceipt 경로 무수정) */
let rcHover = false, rcTouchPause = false, rcTitleTxt = '';
let rcHintTxt = '';   // 🧾 v156 — #rcHint 표시 문구 캐시(같은 텍스트 노드 인플레이스 · 값 변경 시에만 DOM 쓰기)
function rcReading(){
  const rc = hudEls.receipt; if(!rc || rc.classList.contains('hidden')) return false;
  if(rcHover || rcTouchPause) return true;
  const a = document.activeElement;
  if(!a || !rc.contains(a)) return false;
  try { return a.matches(':focus-visible'); } catch(e){ return false; }
}
function syncReceiptSec(){
  const rc = hudEls.receipt; if(!rc || rc.classList.contains('hidden')) return;
  const t = rc.querySelector('.rc-title'); if(!t) return;
  const txt = rcTouchPause ? '⏸ 읽는 중 · 카드를 탭하면 재개' : (rcReading() ? '🧾 배달 완료! · ⏸ 읽는 중' : ('🧾 배달 완료! · ' + Math.max(1, Math.ceil(G.receiptTimer)) + '초 후 닫힘'));   // 🧾 v154 — 터치 탭 일시정지는 재개 안내 문구
  if(txt !== rcTitleTxt){
    rcTitleTxt = txt;
    let done = false;
    for(const n of t.childNodes){ if(n.nodeType === 3){ n.nodeValue = txt; done = true; break; } }
    if(!done) t.textContent = txt;
  }
  // 🧾 v156 — 터치 일시정지 중에는 #rcHint 도 '⏸ 일시정지 · 남은 N초' 로 전환(평소엔 v155 발견성 문구 그대로 · 같은 텍스트 노드 인플레이스)
  const hint = $('rcHint');
  if(hint){
    const htxt = rcTouchPause ? ('⏸ 일시정지 · 남은 ' + Math.max(1, Math.ceil(G.receiptTimer)) + '초') : '👆 카드를 탭하면 일시정지 · 다시 탭하면 재개';
    if(htxt !== rcHintTxt){
      rcHintTxt = htxt;
      let hdone = false;
      for(const n of hint.childNodes){ if(n.nodeType === 3){ n.nodeValue = htxt; hdone = true; break; } }
      if(!hdone) hint.textContent = htxt;
    }
  }
}
function hideReceipt(){
  const wasOpen = !!G.receipt;
  hudEls.receipt.classList.add('hidden'); G.receiptTimer = 0; G.receipt = null;
  rcHover = false; rcTouchPause = false; rcTitleTxt = '';   // 🧾 v153/v154 — 다음 영수증은 남은 초 표시부터 다시 시작
  if(wasOpen) maybeDeliveryInterstitial();
}
function maybeDeliveryInterstitial(){
  if(!SR.Ads || !SR.Ads.tryDeliveryInterstitial) return;
  SR.Ads.tryDeliveryInterstitial('delivery').then(res=>{
    saveProfile();
    if(res && res.shown){ toast('📺 테스트 전면 광고 · 실제 광고/과금 없음', null, 1800); }
  });
}
function dailyAdClaimed(){ return G.dailyAdGemDate === todayStr(); }
function dailyAdBtnHtml(){
  const done = dailyAdClaimed();
  return '<button class="ad-daily-btn' + (done ? ' done' : '') + '" type="button" data-ad-daily="1"' + (done ? ' disabled' : '') + '>'
    + '<span class="adb-ico">📺</span>'
    + '<span class="adb-tx"><b>일일 무료 광고 +5💎</b><i>' + (done ? '오늘 수령 완료 · 내일 다시 받을 수 있어요' : '광고를 끝까지 보면 다이아 5개 · 1일 1회 · 테스트 광고(실제 광고 없음)') + '</i></span>'
    + '<span class="adb-go">' + (done ? '✓ 오늘 완료' : '광고 보기') + '</span></button>';
}
function renderDailyAdButtonState(){
  const done = dailyAdClaimed();
  document.querySelectorAll('#sheetBody [data-ad-daily]').forEach(b=>{
    b.disabled = done || !!G.dailyAdBusy;
    b.classList.toggle('done', done);
    const go = b.querySelector('.adb-go'); if(go) go.textContent = G.dailyAdBusy ? '광고 준비…' : (done ? '✓ 오늘 완료' : '광고 보기');
    const sub = b.querySelector('.adb-tx i'); if(sub) sub.textContent = done ? '오늘 수령 완료 · 내일 다시 받을 수 있어요' : '광고를 끝까지 보면 다이아 5개 · 1일 1회 · 테스트 광고(실제 광고 없음)';
  });
}
function claimDailyAdGem(){
  if(!G.started) return;
  if(dailyAdClaimed()){ toast('📺 오늘의 무료 광고 보상은 이미 받았어요 · 내일 다시 오세요!', null, 2200); return; }
  if(G.dailyAdBusy || !SR.Ads) return;
  SR.Audio.unlock(); SR.Audio.sfx('tap');
  G.dailyAdBusy = true; renderDailyAdButtonState();
  SR.Ads.showRewarded({title:'일일 무료 광고 보상 +5💎', body:'광고를 끝까지 보면 다이아 5개를 드려요! (1일 1회)'}).then(ok=>{
    G.dailyAdBusy = false;
    if(!ok){ toast('📺 광고를 끝까지 봐야 보상을 받을 수 있어요', null, 2200); renderDailyAdButtonState(); return; }
    if(dailyAdClaimed()){ renderDailyAdButtonState(); return; }
    G.dailyAdGemDate = todayStr(); G.stats.adGems = (G.stats.adGems || 0) + 5; SR.gems.add(5, 'daily_ad');
    saveProfile(); updateHUD(); SR.Audio.sfx('cash'); haptic(25);
    toast('📺 일일 무료 광고 보상 <b>+5💎</b> 지급! <small>(오늘 1회 완료 · 테스트 광고)</small>', 'gold', 2600);
    renderDailyAdButtonState();
  });
}

/* ============ 📅 7일 출석 체크 (승인 04호) ============ */
function attendClaimedToday(){ return G.attendLastDate === todayStr(); }
function attendNextDay(){ return G.attendDay >= 7 ? 1 : (G.attendDay || 0) + 1; }
function attendDayState(day){
  if(attendClaimedToday()) return day <= G.attendDay ? 'claimed' : 'locked';
  return day === attendNextDay() ? 'today' : 'locked';
}
function updateAttendBadge(){
  const dot = $('attendDot'); if(!dot) return;
  dot.classList.toggle('hidden', !G.started || attendClaimedToday());
}
function claimAttendance(){
  if(!G.started) return;
  if(attendClaimedToday()){ toast('📅 오늘 출석 보상은 이미 받았어요! 내일 다시 오세요', null, 2200); return; }
  const day = attendNextDay();
  const rw = (D.attendance || []).find(a=>a.day === day); if(!rw) return;
  const parts = [];
  if(rw.type === 'cash'){ G.cash += rw.amount; G.stats.attendEarned = (G.stats.attendEarned || 0) + rw.amount; parts.push('+' + U.won(rw.amount)); }
  else if(rw.type === 'gem'){ G.stats.attendGems = (G.stats.attendGems || 0) + rw.amount; SR.gems.add(rw.amount, 'attendance'); parts.push('+' + rw.amount + '💎'); }
  let skinGot = null;
  if(rw.skin){
    const sk = (D.seasonOutfits || []).find(s=>s.id === rw.skin);
    if(sk && !G.owned.includes(sk.id)){ G.owned.push(sk.id); skinGot = sk; parts.push('🎁 ' + sk.name); }
  }
  G.attendDay = day; G.attendLastDate = todayStr(); G.attendsTotal = (G.attendsTotal || 0) + 1;
  saveProfile(); updateHUD(); updateAttendBadge(); SR.Audio.sfx('cash'); SR.Audio.sfx('complete'); haptic(30);
  toast('📅 <b>' + day + '일차 출석 보상!</b> ' + parts.join(' · ') + (skinGot ? ' <small>🎒 내 옷장에서 바로 착용할 수 있어요</small>' : ''), 'gold', 3200);
  openAttendance();
}
function openAttendance(){
  if(!G.started) return;
  SR.Audio.sfx('tap');
  const claimed = attendClaimedToday(), next = attendNextDay();
  let h = '<div class="look-hero attend-hero"><div class="lh-nm">📅 7일 출석 체크</div><div class="lh-sub">매일 1회 출석하면 현금 · 💎 다이아 · <b>시즌 한정 스킨</b>까지! '
    + (claimed ? '오늘 출석 완료 ✓ · 내일 <b>' + next + '일차</b> 보상이 기다려요' : '오늘 <b>' + next + '일차</b> 보상을 받을 수 있어요!') + '</div></div>';
  h += '<div class="attend-grid">';
  for(const a of D.attendance){
    const st = attendDayState(a.day);
    const sk = a.skin ? (D.seasonOutfits || []).find(s=>s.id === a.skin) : null;
    h += '<div class="attend-card ' + st + (a.day === 7 ? ' grand' : '') + '" data-attend-day="' + a.day + '">'
      + '<div class="ac-day">Day ' + a.day + '</div>'
      + '<div class="ac-ico">' + (a.type === 'cash' ? '💰' : '💎') + '</div>'
      + '<div class="ac-rw">' + (a.type === 'cash' ? U.won(a.amount) : '+' + a.amount + '💎') + '</div>'
      + (sk ? '<div class="ac-skin">' + sk.icon + ' ' + sk.name + '<i>기간 한정 스킨</i></div>' : '')
      + '<div class="ac-state">' + (st === 'claimed' ? '✓ 수령 완료' : st === 'today' ? '🎁 오늘 받기' : '🔒') + '</div></div>';
  }
  h += '</div>';
  h += claimed
    ? '<button class="btn ghost big" type="button" disabled>✓ 오늘 출석 완료 · 내일 다시 오세요</button>'
    : '<button class="btn gold big" type="button" data-attend-claim="1">🎁 오늘 ' + next + '일차 출석 보상 받기</button>';
  h += '<div class="note">💡 출석은 매일 1회, 7일을 모두 채우면 다음 날부터 새 사이클이 시작돼요.<br>🎅 <b>연말 네온 산타 코트</b>는 Day 3, 🧧 <b>설날 한복 라이더 자켓</b>은 Day 7 완주 보상! 받은 스킨은 <b>🎒 내 옷장</b>에서 바로 입을 수 있어요.<br>📅 상단 출석 버튼의 빨간 점은 오늘 보상을 아직 안 받았을 때 표시돼요.</div>';
  openSheet('📅 출석 체크', h, 'attend');
  $('sheetBody').scrollTop = 0;
}

/* ============ 💎 다이아 상점 (승인 03호 — 스토어형 패키지 4종 · 테스트 결제 모드) ============ */
function reopenAfterStore(){
  if(G.sheetId === 'inventory') openInventory();
  else if(G.sheetId === 'dealer') openDealer();
  else if(G.sheetId === 'quests') openQuests();
  else if(G.sheetId === 'attend') openAttendance();
  else if(G.sheetId === 'settings') openSettings();
}
function openGemShop(keepBack){
  if(!G.started) return;
  if(!keepBack && G.sheetId && G.sheetId !== 'gemshop') G.gemShopBack = G.sheetId;
  SR.Audio.sfx('tap');
  const gemVehs = D.vehicles.filter(v=>v.gemOnly);
  let h = '<div class="look-hero gem-hero"><div class="lh-nm">💎 다이아 상점 <span class="testbadge">테스트 결제 모드</span></div>'
    + '<div class="lh-sub">보유 다이아 <b>💎 ' + U.fmt(G.gems) + '</b>'
    + (G.welcomeBadge ? ' · 🎖 웰컴 뱃지' : '') + (G.adFree ? ' · 🚫 전면 광고 영구 제거 적용 중' : '')
    + '<br>' + D.gemNotice + '</div></div>';
  h += '<div class="gem-notice">⚠️ <b>테스트 결제 모드 — 실제 카드 청구 없음.</b><br>지금 구매 버튼을 눌러도 <b>실제 돈은 청구되지 않고</b> 체험용 혜택만 지급돼요. 스토어 출시 후 <b>Google Play / RevenueCat 실결제</b>가 연동될 예정이에요.</div>';
  h += dailyAdBtnHtml();
  h += '<div class="sec-title">🛍 다이아 패키지 4종 · 테스트 결제</div><div class="store-list">';
  for(const pk of D.gemStore){
    const bought = !!pk.once && G.starterPack;
    const cls = pk.id === 'starter' ? ' starter' : pk.id === 'g350' ? ' hot' : pk.id === 'g1000' ? ' best' : '';
    h += '<div class="store-card' + cls + (bought ? ' bought' : '') + '" data-store-card="' + pk.id + '">'
      + '<div class="sc-top"><span class="sc-ico">' + (pk.id === 'starter' ? '🎁' : '💎') + '</span>'
      + '<span class="sc-tt"><b>' + pk.name + (pk.tag ? ' <em class="sc-tag">' + pk.tag + '</em>' : '') + '</b><i>' + pk.desc + '</i></span>'
      + '<b class="sc-price">' + pk.priceText + '</b></div>';
    if(pk.perks && pk.perks.length) h += '<ul class="sc-perks">' + pk.perks.map(p=>'<li>' + p + '</li>').join('') + '</ul>';
    h += '<button class="btn ' + (pk.id === 'starter' ? 'buy' : pk.id === 'g350' ? 'gold' : pk.id === 'g1000' ? 'buy gem' : 'cyan') + ' sm sc-buy" type="button" data-gem-buy="' + pk.id + '"' + (bought ? ' disabled' : '') + '>'
      + (bought ? '✓ 구매 완료 · 1회 한정 적용됨' : ('테스트 구매 · ' + pk.priceText + ' → ' + (pk.adFree ? '+100💎 · 전면 광고 영구 제거' : '+' + U.fmt(pk.gems) + '💎')))
      + '</button></div>';
  }
  h += '</div>';
  h += '<div class="sec-title">💎 캐시 전용 한정판</div><div class="inv-grid">';
  for(const v of gemVehs){
    h += '<div class="inv-card gem"><div class="ic-card-top"><span class="ic-emoji">' + v.icon + '</span><span class="ic-name">' + v.name + '</span></div>'
      + '<div class="ic-sub">' + v.sub + '</div><div class="ic-row"><b class="ic-price gem">💎 ' + U.fmt(v.gems) + '</b><button class="btn sm gold" data-inv-goto="dealer-cash">전시장 가기</button></div></div>';
  }
  h += '</div>';
  h += '<div class="note">💡 다이아는 <b>📅 출석 체크</b> · <b>📜 퀘스트</b> · <b>📺 일일 무료 광고</b>로도 모을 수 있어요. 캐시 전용 탈것은 <b>현금(₩)으로는 절대 구매할 수 없고 오직 💎 다이아로만</b> 구매돼요.<br>🧪 지금은 테스트 결제 모드예요 — 실제 스토어 출시 후 <b>Google Play 인앱결제 · RevenueCat 영수증 검증</b>이 붙을 예정이에요.</div>';
  if(G.gemShopBack) h += '<div class="h-more" style="margin-top:8px"><button class="btn ghost" data-gem-back="1">↩ 이전 화면으로</button></div>';
  openSheet('💎 다이아 상점', h, 'gemshop');
  $('sheetBody').scrollTop = 0;
}
function buyGemStore(id){
  const pk = (D.gemStore || []).find(p=>p.id === id); if(!pk) return;
  if(pk.once && G.starterPack){ toast('🎁 스타터팩은 1회 한정이에요 · 이미 구매 완료!', null, 2200); return; }
  SR.Audio.unlock();
  // 🧪 테스트 결제 모드: 실제 카드 청구 없음 — 체험 지급만
  G.stats.gemTestCharged = (G.stats.gemTestCharged || 0) + pk.gems;
  G.stats.testPurchases = (G.stats.testPurchases || 0) + 1;
  SR.gems.add(pk.gems, 'gemstore:' + pk.id);
  if(pk.adFree){ G.adFree = true; G.starterPack = true; }
  if(pk.welcomeBadge) G.welcomeBadge = true;
  saveProfile(); updateHUD(); SR.Audio.sfx('cash'); SR.Audio.sfx('buy'); haptic(30);
  if(pk.adFree) toast('🎁 <b>스타터팩</b> 테스트 구매 완료! +100💎 · <b>전면 광고 영구 제거</b> · 🎖 웰컴 뱃지 <small>(실제 청구 없음)</small>', 'gold', 3400);
  else toast('💎 <b>' + pk.name + '</b> 테스트 구매 완료! +' + U.fmt(pk.gems) + '💎 <small>(실제 청구 없음)</small>', 'gold', 2600);
  if(G.sheetId === 'gemshop') openGemShop(true); else reopenAfterStore();
}
function chargeGemTest(amount){
  amount = parseInt(amount, 10);
  if(!(amount > 0)) return;
  G.stats.gemTestCharged = (G.stats.gemTestCharged || 0) + amount;
  SR.gems.add(amount, 'test_charge');
  saveProfile(); updateHUD(); SR.Audio.sfx('cash');
  toast('🧪 <b>체험용 +' + amount + '💎</b> 충전 완료! <small>(테스트 모드 · 실제 결제 없음)</small>', 'gold', 2400);
  if(G.sheetId === 'gemshop') openGemShop(true); else reopenAfterStore();
}

/* ============ 🎒 내 보관함 (차고 · 옷장 · 가구 · 내 집) ============ */
function invOutfitCount(){ return G.owned.filter(id=>D.outfits.some(o=>o.id===id) || (D.seasonOutfits||[]).some(o=>o.id===id)).length; }
function invTabBtn(id, icon, label, n){
  const on = G.invTab === id;
  return '<button class="inv-tab' + (on ? ' on' : '') + '" data-inv-tab="' + id + '" role="tab" aria-selected="' + on + '"><span>' + icon + '</span>' + label + '<i>' + n + '</i></button>';
}
function invGarageHtml(){
  const cur = activeVehId();
  let h = '<div class="sec-title">🚗 보유 탈것 · ' + G.vehicles.length + '대</div><div class="veh-list">';
  for(const v of D.vehicles){
    if(!G.vehicles.includes(v.id)) continue;
    const on = (cur === v.id) && !G.trial;
    const al = (G.autoloan && G.autoloan.active && G.autoloan.vehId === v.id) ? G.autoloan : null;
    h += '<div class="veh-card' + (on ? ' using' : ' owned') + (v.gemOnly ? ' cash' : '') + '">'
      + '<div class="vc-top"><span class="vc-ic">' + v.icon + '</span><div class="vc-tt"><div class="vc-nm">' + v.name
      + (v.gemOnly ? ' <span class="cash-badge">💎 캐시 전용</span>' : '')
      + (al ? ' <span class="hbadge loan">🏦 할부</span>' : '')
      + (on ? ' <span class="hbadge cur">탑승 중</span>' : ' <span class="hbadge owned">보유</span>') + '</div><div class="vc-sub">' + v.sub + '</div></div></div>'
      + '<div class="vc-spec">' + vehSpecHtml(v) + '</div>'
      + (al ? '<div class="vc-loan">🏦 할부 진행 중 · 잔액 ' + U.won(al.remaining) + ' · ' + al.monthsLeft + '/' + al.monthsTotal + '회 남음 · 월 ' + U.won(al.monthly) + ' · 다음 결제일 Day ' + al.nextBillDay + '</div>' : '')
      + '<div class="vc-btns">' + (on ? '<button class="btn gold sm" disabled>✓ 지금 타고 있어요</button>' : '<button class="btn mint sm" data-inv-ride="' + v.id + '">' + v.icon + ' 타기 · 꺼내기</button>') + '</div>' + resaleHtml(v) + '</div>';
  }
  h += '</div>';
  const un = D.vehicles.filter(v=>v.id !== 'scooter' && !G.vehicles.includes(v.id));
  if(un.length){
    h += '<div class="sec-title">🛒 아직 없는 탈것 · 미보유</div><div class="veh-list">';
    for(const v of un){
      h += '<div class="veh-card show' + (v.gemOnly ? ' cash' : '') + '"><div class="vc-top"><span class="vc-ic">' + v.icon + '</span><div class="vc-tt"><div class="vc-nm">' + v.name + (v.gemOnly ? ' <span class="cash-badge">💎 캐시 전용</span>' : '') + '</div><div class="vc-sub">' + v.sub + '</div></div><span class="vc-price' + (v.gemOnly ? ' gem' : '') + '">' + (v.gemOnly ? '💎 ' + U.fmt(v.gems) : U.won(v.price)) + '</span></div>'
        + '<div class="vc-btns"><button class="btn ghost sm" data-inv-goto="' + (v.gemOnly ? 'dealer-cash' : 'dealer-show') + '">🏎️ 전시장 가기</button></div></div>';
    }
    h += '</div>';
  }
  h += '<div class="note">💡 <b>타기 · 꺼내기</b>를 누르면 바로 그 탈것으로 탑승해요. 💎 캐시 전용 한정판은 <b>오직 다이아로만</b> 구매할 수 있어요.</div>';
  return h;
}
function invClosetHtml(){
  const catLabel = {jacket:'자켓', pants:'팬츠', helmet:'헬멧'};
  let h = '<div class="sec-title">🎄 시즌 한정 스킨 · 기간 한정</div>';
  for(const s of (D.seasonOutfits || [])){
    const owned = G.owned.includes(s.id);
    const wore = G.outfit.jacket && G.outfit.jacket.id === s.id;
    h += '<div class="order-row inv-row' + (wore ? ' using' : '') + '"><span class="ic-big"><span class="sw" style="background:' + s.color + '"></span></span>'
      + '<span class="ib"><span class="nm">' + s.icon + ' ' + s.name + ' <span class="hbadge ' + (owned ? 'cur' : 'no') + '">' + (owned ? '시즌 보유' : '기간 한정 잠금') + '</span></span>'
      + '<span class="sub">' + s.period + ' · ' + s.desc + '</span></span>'
      + (owned
          ? (wore ? '<button class="btn ghost sm" data-inv-unequip="jacket">해제</button>' : '<button class="btn cyan sm" data-inv-wear="' + s.id + '">착용</button>')
          : '<button class="btn gold sm" data-open-attend="1">📅 출석</button>') + '</div>';
  }
  h += '<div class="sec-title">👕 의상 · 보유 의상 착용/해제</div>';
  for(const cat of ['jacket','pants','helmet']){
    const base = D.defaultOutfit[cat];
    const list = [{id:base.id, name:base.name, desc:'기본 지급', color:base.color, cat:cat, base:true}].concat(D.outfits.filter(o=>o.cat === cat && G.owned.includes(o.id)));
    for(const it of list){
      const wore = G.outfit[cat] && G.outfit[cat].id === it.id;
      h += '<div class="order-row inv-row' + (wore ? ' using' : '') + '"><span class="ic-big"><span class="sw" style="background:' + it.color + '"></span></span><span class="ib"><span class="nm">' + it.name + (it.base ? ' <span class="hbadge owned">기본</span>' : '') + '</span><span class="sub">' + catLabel[cat] + ' · ' + it.desc + '</span></span>'
        + (wore ? (it.base ? '<span class="inv-state">착용 중</span>' : '<button class="btn ghost sm" data-inv-unequip="' + cat + '">해제</button>')
                : '<button class="btn cyan sm" data-inv-wear="' + it.id + '">착용</button>') + '</div>';
    }
  }
  h += '<div class="sec-title">✨ 내 코스메틱 · 인형뽑기 경품</div>';
  if(!G.cosmetics.length) h += '<div class="empty-line">아직 보유한 코스메틱이 없어요.</div>';
  else for(const c of D.cosmetics.filter(c=>G.cosmetics.includes(c.id))){
    const on = G.cosmetic === c.id;
    h += '<div class="order-row inv-row' + (on ? ' using' : '') + '"><span class="ic-big">' + c.icon + '</span><span class="ib"><span class="nm">' + c.name + '</span><span class="sub">' + c.desc + '</span></span>'
      + '<button class="btn ' + (on ? 'ghost' : 'cyan') + ' sm" data-inv-cos="' + c.id + '">' + (on ? '해제' : '착용') + '</button></div>';
  }
  const unOutfits = D.outfits.filter(o=>!G.owned.includes(o.id));
  if(unOutfits.length){
    h += '<div class="sec-title">🛒 아직 없는 의상 · 미보유 (' + unOutfits.length + '벌)</div><div class="inv-grid">';
    for(const it of unOutfits){
      h += '<div class="inv-card"><div class="ic-card-top"><span class="ic-swatch" style="background:' + it.color + '"></span><span class="ic-name">' + it.name + '</span></div>'
        + '<div class="ic-sub">' + catLabel[it.cat] + ' · ' + it.desc + '</div>'
        + '<div class="ic-row"><b class="ic-price">' + U.won(it.price) + '</b><button class="btn sm cyan" data-inv-goto="dept-' + it.floor + '">🏬 백화점 가기</button></div></div>';
    }
    h += '</div>';
  }
  const unCos = D.cosmetics.filter(c=>!G.cosmetics.includes(c.id));
  if(unCos.length){
    h += '<div class="sec-title">🧸 아직 없는 코스메틱 · 미보유</div><div class="inv-grid">';
    for(const c of unCos){
      h += '<div class="inv-card"><div class="ic-card-top"><span class="ic-emoji">' + c.icon + '</span><span class="ic-name">' + c.name + '</span></div>'
        + '<div class="ic-sub">' + c.desc + '</div><div class="ic-row"><b class="ic-price">인형뽑기 경품</b><button class="btn sm gold" data-inv-goto="arcade">🎮 인형뽑기</button></div></div>';
    }
    h += '</div>';
  }
  h += '<div class="note">💡 <b>착용</b>을 누르면 3D 캐릭터·거울에 바로 반영되고, <b>해제</b>를 누르면 기본 아이템으로 돌아가요. 미보유 의상은 <b>🏬 백화점 가기</b>로 해당 층 매장에 바로 입장해요.</div>';
  return h;
}
function invFurnHtml(){
  const placed = Array.isArray(G.furnPlaced) ? G.furnPlaced : G.furniture.slice();
  const curHome = G.homes.includes(G.homeId) ? G.homeId : (G.homes[0] || null);
  const homeName = curHome ? ((D.homes.find(x=>x.id===curHome) || {}).name || '내 집') : '';
  let h = '';
  if(curHome) h += '<div class="inv-cta"><button class="btn gold big" data-inv-enter="' + curHome + '">🏠 ' + homeName + '으로 이동</button></div>';
  else h += '<div class="inv-cta"><button class="btn cyan big" data-inv-goto="homes">🏢 내 집 마련 · 한빛부동산 가기</button></div>';
  h += '<div class="sec-title">🛋️ 보유 가구 · ' + G.furniture.length + '개 (배치 ' + G.furniture.filter(f=>placed.includes(f)).length + ')</div>';
  if(!G.furniture.length) h += '<div class="empty-line">아직 보유한 가구가 없어요. 8F 오락실 인형뽑기에서 가구를 뽑아 보세요!</div>';
  else {
    h += '<div class="inv-grid">';
    for(const fid of G.furniture){
      const f = D.furniture.find(x=>x.id === fid); if(!f) continue;
      const on = placed.includes(fid);
      h += '<div class="inv-card' + (on ? ' on' : '') + '"><div class="ic-card-top"><span class="ic-emoji">' + f.icon + '</span><span class="ic-name">' + f.name + '</span>' + (on ? '<span class="hbadge cur">배치됨</span>' : '<span class="hbadge no">보관 중</span>') + '</div>'
        + '<div class="ic-sub">' + f.desc + '</div>'
        + '<div class="ic-row"><button class="btn ' + (on ? 'ghost' : 'mint') + ' sm" data-inv-furn="' + f.id + '">' + (on ? '집에서 치우기' : '집에 배치하기') + '</button></div></div>';
    }
    h += '</div>';
  }
  const unFur = D.furniture.filter(f=>!G.furniture.includes(f.id));
  if(unFur.length){
    h += '<div class="sec-title">🧸 아직 없는 가구 · 미보유</div><div class="inv-grid">';
    for(const f of unFur){
      h += '<div class="inv-card"><div class="ic-card-top"><span class="ic-emoji">' + f.icon + '</span><span class="ic-name">' + f.name + '</span></div>'
        + '<div class="ic-sub">' + f.desc + '</div><div class="ic-row"><b class="ic-price">인형뽑기 경품</b><button class="btn sm gold" data-inv-goto="arcade">🎮 인형뽑기</button></div></div>';
    }
    h += '</div>';
  }
  h += '<div class="note">💡 <b>집에 배치하기</b>를 누르면 내 집 3D 인테리어에 실제로 놓이고, <b>집에서 치우기</b>는 보관함으로 되돌리는 거예요. 가구는 언제든 다시 배치할 수 있어요.</div>';
  return h;
}
function invHomeHtml(){
  const owned = D.homes.filter(hm=>G.housing && G.housing[hm.id]);
  let h = '';
  if(!owned.length){
    h += '<div class="look-hero inv-sub-hero"><div class="lh-nm">🏠 아직 내 집이 없어요</div><div class="lh-sub">한빛부동산에서 고시원 월세부터 성수 트리마제 자가까지 — 월세 → 전세 → 자가 계단으로 올라갈 수 있어요.</div></div>'
      + '<button class="btn cyan big" data-inv-goto="homes">🏢 한빛부동산 가기 · 매물 보기</button>';
  } else {
    const curId = (G.housing && G.housing[G.homeId]) ? G.homeId : Object.keys(G.housing)[0];
    const ch = D.homes.find(x=>x.id === curId) || owned[0];
    h += '<div class="inv-cta"><button class="btn gold big" data-inv-enter="' + curId + '">🏠 ' + ch.ic + ' ' + ch.name + '으로 이동</button></div>';
    h += '<div class="sec-title">🏠 계약 중인 집 · ' + owned.length + '/' + D.homes.length + '채</div>';
    for(const hm of owned){
      const r = G.housing[hm.id] || {};
      const cur = hm.id === curId;
      const desc = hm.spec.split('·').slice(1).join('·').trim() || hm.spec;
      const hd = housingDailyFor(hm.id) || {daily:0, stageName:''};
      h += '<div class="home-card' + (cur ? ' current' : ' owned') + '" style="margin-bottom:8px"><div class="h-top"><span class="h-ic">' + hm.ic + '</span><div style="flex:1;min-width:0"><div class="h-nm">' + hm.name + (cur ? ' <span class="hbadge cur">거주 중</span>' : ' <span class="hbadge owned">계약 중</span>') + ' <span class="hchip">' + hd.stageName + '</span></div><div class="h-spec">' + hm.pyeong + ' · ' + desc + '</div></div><div class="h-price"><span class="h-price-sm">일 ' + U.won(hd.daily) + '</span></div></div>'
        + '<div class="h-btns"><button class="btn ' + (cur ? 'gold' : 'mint') + '" data-inv-enter="' + hm.id + '">🏠 내 집 이동</button>' + (cur ? '' : '<button class="btn ghost" data-home-set="' + hm.id + '">거주지로 설정</button>') + '</div></div>';
    }
  }
  const un = D.homes.filter(hm=>!(G.housing && G.housing[hm.id]));
  if(un.length){
    h += '<div class="sec-title">🛒 아직 계약 전인 집 · 미보유</div><div class="inv-grid">';
    for(const hm of un){
      const ownP = hm.stages && hm.stages.own ? homeMarketValue(hm.id) : null;   // 🏠 v30 현재 시세
      const fromP = ownP || (hm.stages && hm.stages.jeonse ? hm.stages.jeonse.deposit : (hm.stages && hm.stages.monthly ? hm.stages.monthly.deposit : 0));
      h += '<div class="inv-card"><div class="ic-card-top"><span class="ic-emoji">' + hm.ic + '</span><span class="ic-name">' + hm.name + '</span></div>'
        + '<div class="ic-sub">' + hm.pyeong + ' · ' + hm.view + '</div><div class="ic-row"><b class="ic-price">' + (ownP ? '매매 ' + U.won(ownP) : '보증금 ' + U.won(fromP)) + '</b><button class="btn sm cyan" data-inv-goto="homes">🏢 부동산 가기</button></div></div>';
    }
    h += '</div>';
  }
  h += '<div class="note">💡 내 집에 들어가면 침대에서 휴식(기력 100 회복 · 계약 단계·집 등급만큼 속도 버프 연장)하고 거울로 내 얼굴·옷을 확인할 수 있어요. 보유 가구는 <b>🛋️ 내 가구</b> 탭에서 배치/치우기를 바꿀 수 있어요.</div>';
  return h;
}
function openInventory(tab){
  if(!G.started) return;
  if(tab === 'garage' || tab === 'closet' || tab === 'furn' || tab === 'home') G.invTab = tab;
  if(!G.invTab) G.invTab = 'garage';
  SR.Audio.sfx('tap');
  const tb = G.invTab;
  let h = '<div class="look-hero inv-hero"><div class="lh-nm">🎒 내 보관함</div><div class="lh-sub">내 차고 · 옷장 · 가구 · 집을 한곳에서! 💰 <b>' + U.won(G.cash) + '</b> · 💎 <b>' + U.fmt(G.gems) + '</b> <button class="gem-inline" data-open-gems="1">💎 다이아 상점</button><br>보유 탈것 ' + G.vehicles.length + '대 · 의상 ' + invOutfitCount() + '벌 · 코스메틱 ' + G.cosmetics.length + ' · 가구 ' + G.furniture.length + ' · 집 ' + G.homes.length + '채</div></div>';
  h += '<div class="inv-tabs" role="tablist">'
    + invTabBtn('garage', '🚗', '내 차고', G.vehicles.length)
    + invTabBtn('closet', '👕', '내 옷장', invOutfitCount() + G.cosmetics.length)
    + invTabBtn('furn', '🛋️', '내 가구', G.furniture.length)
    + invTabBtn('home', '🏠', '내 집', G.homes.length) + '</div>';
  h += '<div class="inv-panel inv-panel-' + tb + '">' + (tb === 'closet' ? invClosetHtml() : tb === 'furn' ? invFurnHtml() : tb === 'home' ? invHomeHtml() : invGarageHtml()) + '</div>';
  openSheet('🎒 내 보관함', h, 'inventory');
  $('sheetBody').scrollTop = 0;
}
function wearOutfitInv(id){
  let it = D.outfits.find(o=>o.id === id), item = null, cat = null;
  if(!it){ const s = (D.seasonOutfits || []).find(o=>o.id === id); if(s) it = s; }
  if(it){
    if(!G.owned.includes(id)) return;
    item = {id:it.id, name:it.name, color:it.color, style:it.style, price:it.price}; cat = it.cat;
  } else {
    for(const c of ['jacket','pants','helmet']){
      const b = D.defaultOutfit[c];
      if(b.id === id){ it = b; item = {id:b.id, name:b.name, color:b.color, style:b.style, price:b.price}; cat = c; break; }
    }
  }
  if(!it || !item || !cat) return;
  if(G.tryon && G.tryon.items) delete G.tryon.items[cat];
  cleanupTryon();
  G.outfit[cat] = item;
  refreshLooks(); saveProfile(); SR.Audio.sfx('ok');
  toast('👕 <b>' + it.name + '</b> 착용!', 'good', 1800);
  openInventory();
}
function unequipOutfitInv(cat){
  const b = D.defaultOutfit[cat]; if(!b) return;
  if(G.outfit[cat] && G.outfit[cat].id === b.id) return;
  if(G.tryon && G.tryon.items) delete G.tryon.items[cat];
  cleanupTryon();
  G.outfit[cat] = {id:b.id, name:b.name, color:b.color, style:b.style, price:b.price};
  refreshLooks(); saveProfile(); SR.Audio.sfx('tap');
  toast('👕 <b>' + b.name + '</b> 해제 · 기본 아이템으로 돌아왔어요', null, 2000);
  openInventory();
}
function toggleFurniturePlace(id){
  const f = D.furniture.find(x=>x.id === id); if(!f || !G.furniture.includes(id)) return;
  if(!Array.isArray(G.furnPlaced)) G.furnPlaced = G.furniture.slice();
  const i = G.furnPlaced.indexOf(id);
  if(i >= 0){ G.furnPlaced.splice(i, 1); toast('🛋️ <b>' + f.name + '</b> 집에서 치웠어요 (보관 중)', null, 2000); }
  else { G.furnPlaced.push(id); toast('🛋️ <b>' + f.name + '</b> 집에 배치했어요!' + (G.homes.length ? '' : ' <small>집을 사면 바로 보여요</small>'), 'good', 2400); }
  saveProfile(); if(I.refreshFurniture) I.refreshFurniture(); SR.Audio.sfx('ok');
  openInventory();
}
function quickDeptFloor(fl){
  fl = String(fl);
  if(!D.floors[fl]) return;
  closeSheet();
  if(!G.started || G.fading) return;
  SR.Audio.sfx('warp');
  if(G.mode === 'interior' && I.active && I.active.type === 'dept'){ if(I.active.floor === fl) return; goFloor(fl); return; }
  if(G.mode === 'interior') exitInterior();
  G.speed = 0; G.lastPortal = D.portals.find(p=>p.id === 'dept');
  enterInteriorCommon(I.show('dept:' + fl));
  toast('🏬 신명백화점 ' + D.floors[fl].label + ' ' + D.floors[fl].name + ' 도착!', 'gold', 2200);
}
function invGoto(key){
  if(key === 'dealer-cash'){ openDealer('cash'); return; }
  if(key === 'dealer-show'){ openDealer('show'); return; }
  if(key === 'arcade'){ closeSheet(); quickArcade(); return; }
  if(key === 'homes'){ SR.Audio.sfx('tap'); openHomes(); return; }
  if(key && key.indexOf('dept-') === 0){ quickDeptFloor(key.slice(5)); return; }
}

/* (v16) 음식 지출 훅 — consumeItem의 cafe_·din_ 접두 / eatFood / startDining / buySnack에서 호출 */

function consumeItem(kind, id){
  const it = (D.docks[kind] || []).find(x=>x.id===id); if(!it) return;
  if(G.cash < it.price){ toast('💸 현금이 부족해요', 'warn'); SR.Audio.sfx('err'); return; }
  if(it.price === 0 && G.energy >= 100 && id === 'ob_view'){ toast('⚡ 이미 기력이 가득해요!', 'gold'); return; }
  G.cash -= it.price;
  if(/^(cafe_|din_)/.test(id)) ledgerAddFood(it.price);
  const fx = {
    cafe_americano:[0,22], cafe_latte:[10,20], cafe_cake:[30,12],
    din_steak:[85,25], din_pasta:[60,15], din_salad:[40,20],
    lob_perfume:[0,30], bk_best:[0,12], toy_bear:[0,10], sp_glove:[0,10], ob_view:[0,15]
  }[id] || [0,10];
  G.hunger = clamp(G.hunger + fx[0], 0, 100); G.energy = clamp(G.energy + fx[1], 0, 100);
  saveProfile(); showDock(); SR.Audio.sfx('buy');
  toast((it.ic||'') + ' ' + it.name + ' 완료! ' + it.fx, 'good');
}
/* ============ 식당: 착석 → 종업원 서빙 → 식사 연출 ============ */
function eatFood(id){
  const it = D.restaurant.menu.find(x=>x.id===id); if(!it) return;
  const a = I.active;
  if(a && a.type === 'restaurant' && a.tables){ pickFreeTableAndDine(it); return; }
  if(G.cash < it.price){ toast('💸 현금이 부족해요', 'warn'); SR.Audio.sfx('err'); return; }
  G.cash -= it.price;
  ledgerAddFood(it.price);
  G.hunger = clamp(G.hunger + it.hunger, 0, 100); G.energy = clamp(G.energy + it.energy, 0, 100);
  saveProfile(); showDock(); SR.Audio.sfx('buy');
  toast('🍜 ' + it.name + ' 냠냠! ' + it.fx, 'good');
}
function pickFreeTableAndDine(item){
  const a = I.active; if(!a || !a.tables) return;
  let idx = -1;
  for(let i=0;i<a.tables.length;i++){ if(!a.tables[i].dish.g.visible){ idx = i; break; } }
  if(idx < 0){ idx = 0; for(let i=0;i<a.tables.length;i++) if(a.tables[i].dish.g.visible) a.tables[i].dish.g.visible = false; }
  startDining(idx, item);
}
function startDining(tableIdx, item){
  const a = I.active; if(!a || !a.tables) return;
  if(G.dining) return;
  const tb = a.tables[tableIdx]; if(!tb) return;
  if(G.cash < item.price){ toast('💸 현금이 부족해요! 배달을 뛰어서 모아 보세요', 'warn'); SR.Audio.sfx('err'); return; }
  G.cash -= item.price;
  ledgerAddFood(item.price);
  saveProfile(); updateHUD();
  closeSheet(); hideDock();
  $('bShop').classList.add('hidden');
  G.dining = {tableIdx:tableIdx, item:item, stage:'waiting', t:0, eatDur:4.2};
  // 캐릭터를 실제 의자에 착석
  G.char.x = tb.seatX; G.char.z = tb.seatZ; G.char.yaw = tb.seatYaw;
  charG.position.set(tb.seatX, 0, tb.seatZ); charG.rotation.y = tb.seatYaw;
  icam.init = false;
  setFaceView(false);
  // 주방에서 종업원이 쟁반을 들고 출발
  I.configureDish(tb.dish, item.id);
  tb.dish.g.visible = false;
  const w = a.waiter;
  w.dish = tb.dish;
  w.path = [{x:0, z:-3.15}, {x:0, z:tb.z + 1.05}, {x:tb.x, z:tb.z + 1.05}];
  w.pi = 0; w.state = 'toTable';
  w.g.position.set(0, 0, -3.4); w.g.rotation.y = 0;
  SR.Audio.sfx('bell'); SR.Audio.sfx('ok');
  toast('🪑 착석! <b>' + item.ic + ' ' + item.name + '</b> 주문 완료 · 종업원이 가져다드려요', 'gold', 2600);
  updateInteriorPrompt(true);
}
function poseSit(t, eating){
  const r = charG.userData.refs;
  r.body.position.y = -0.40;
  r.body.rotation.set(0, 0, 0);
  r.torso.scale.y = r.baseTorsoY;
  r.legL.rotation.x = -1.5; r.legR.rotation.x = -1.5;
  r.kneeL.rotation.x = 1.5; r.kneeR.rotation.x = 1.5;
  r.armL.rotation.z = 0.16; r.armR.rotation.z = -0.16;
  const br = Math.sin(t*1.7)*0.025;
  if(eating){
    const cyc = Math.sin(t*5.2);
    r.armR.rotation.x = -1.45 + cyc*0.14; r.elbowR.rotation.x = -1.95 - Math.max(0, cyc)*0.28;
    r.armL.rotation.x = -0.85; r.elbowL.rotation.x = -1.1;
    r.headPivot.rotation.x = 0.13 + Math.max(0, cyc)*0.14; r.headPivot.rotation.y = 0;
  } else {
    r.armL.rotation.x = -0.85 + br; r.armR.rotation.x = -0.85 + br;
    r.elbowL.rotation.x = -1.1; r.elbowR.rotation.x = -1.1;
    r.headPivot.rotation.x = 0.03 + br*0.5; r.headPivot.rotation.y = Math.sin(t*0.7)*0.12;
  }
}
function updateDining(dt, t, a){
  const d = G.dining; if(!d) return;
  const tb = a.tables[d.tableIdx]; if(!tb) return;
  d.t += dt;
  if(d.stage === 'waiting'){
    if(tb.dish.g.visible){
      d.stage = 'served'; d.t = 0;
      toast('🍜 종업원: 주문하신 <b>' + d.item.name + '</b> 나왔습니다! 맛있게 드세요~', 'good', 2400);
      SR.Audio.sfx('ok');
    }
  } else if(d.stage === 'served'){
    if(d.t > 0.7){ d.stage = 'eating'; d.t = 0; $('eatLabel').textContent = d.item.ic + ' ' + d.item.name + ' 냠냠 먹는 중…'; $('eatFill').style.width = '0%'; $('eatBar').classList.remove('hidden'); }
  } else if(d.stage === 'eating'){
    const prog = clamp(d.t / d.eatDur, 0, 1);
    $('eatFill').style.width = (prog*100).toFixed(0) + '%';
    // 면과 만두가 점점 줄어드는 연출
    if(tb.dish.noodles.visible){ const ns = 0.155 * (1 - prog*0.75) + 0.02; tb.dish.noodles.scale.set(ns, ns, 0.16); }
    if(tb.dish.dumplings[0] && tb.dish.dumplings[0].visible){ for(let i=0;i<tb.dish.dumplings.length;i++) tb.dish.dumplings[i].visible = (i / tb.dish.dumplings.length) >= prog; }
    if(d.t >= d.eatDur) finishEating(d, tb);
  }
  // 의자에 앉은 자세 + 카메라 (테이블 건너편 3/4 정면)
  charG.position.set(G.char.x, 0, G.char.z); charG.rotation.y = G.char.yaw; charG.visible = true;
  poseSit(t, d.stage === 'eating');
  updateCharAvatar(dt, t, false, true);   // v38 — 착석 시 아바타 스프라이트 낮춤
  const fx = Math.sin(G.char.yaw), fz = Math.cos(G.char.yaw);
  const rx = Math.cos(G.char.yaw), rz = -Math.sin(G.char.yaw);
  let tx = G.char.x + fx*3.35 + rx*0.95, tz = G.char.z + fz*3.35 + rz*0.95;
  tx = clamp(tx, -a.w/2 + 0.5, a.w/2 - 0.5); tz = clamp(tz, -a.d/2 + 0.5, a.d/2 - 0.5);
  const ty = 1.95;
  if(!icam.init){ icam.x = tx; icam.y = ty; icam.z = tz; icam.init = true; }
  icam.x = U.damp(icam.x, tx, 4, dt); icam.y = U.damp(icam.y, ty, 4, dt); icam.z = U.damp(icam.z, tz, 4, dt);
  camInt.position.set(icam.x, icam.y, icam.z);
  camInt.lookAt(G.char.x, 1.0, G.char.z);
  camInt.fov = U.damp(camInt.fov, 56, 4, dt); camInt.updateProjectionMatrix();
}
function finishEating(d, tb){
  d.stage = 'done'; d.t = 0;
  $('eatBar').classList.add('hidden');
  if(tb && tb.dish){ for(const s of tb.dish.steams) s.s.material.opacity = 0; tb.dish.noodles.visible = false; if(tb.dish.dumplings[0]) for(const dm of tb.dish.dumplings) dm.visible = false; }
  G.hunger = clamp(G.hunger + d.item.hunger, 0, 100);
  G.energy = clamp(G.energy + d.item.energy, 0, 100);
  G.buffs.meal = 180;
  G.stats.meals = (G.stats.meals || 0) + 1;
  saveProfile(); updateHUD();
  SR.Audio.sfx('chime');
  toast('😋 맛있다! 기력·따뜻함 회복 · <b>포만감 버프 3분</b>', 'gold', 3400);
  toast('🧾 아래 <b>[일어나기]</b> 버튼으로 자리에서 일어나세요', null, 2600);
  updateInteriorPrompt(true);
}
function standUp(){
  const d = G.dining; if(!d) return;
  const a = I.active, tb = a && a.tables ? a.tables[d.tableIdx] : null;
  G.dining = null;
  $('eatBar').classList.add('hidden');
  const r = charG.userData.refs;
  r.body.position.y = 0; r.body.rotation.set(0,0,0);
  r.legL.rotation.x = 0; r.legR.rotation.x = 0; r.kneeL.rotation.x = 0.04; r.kneeR.rotation.x = 0.04;
  r.armL.rotation.x = 0.03; r.armR.rotation.x = 0.03; r.elbowL.rotation.x = -0.16; r.elbowR.rotation.x = -0.16;
  r.headPivot.rotation.x = -0.01; r.headPivot.rotation.y = 0;
  if(tb && a){
    const px = clamp(tb.x + (tb.x > 0 ? -0.2 : 0.2), a.bounds.x1, a.bounds.x2), pz = clamp(tb.z + 1.3, a.bounds.z1, a.bounds.z2);
    G.char.x = px; G.char.z = pz;
    charG.position.set(px, 0, pz);
    icam.yaw = G.char.yaw + Math.PI; icam.init = false;
  }
  if(a && a.dock) showDock(); else hideDock();
  $('bShop').classList.toggle('hidden', !(a && a.shop));
  SR.Audio.sfx('chime');
  toast('🧾 계산 완료! 맛있게 드셨나요? 또 오세요~', 'gold', 2600);
  G.promptKey = ''; G.promptSpot = null; updateInteriorPrompt(true); saveProfile();
}
function resetDining(){
  if(!G.dining) return;
  G.dining = null;
  const eb = $('eatBar'); if(eb) eb.classList.add('hidden');
  const r = charG.userData.refs;
  if(r){
    r.body.position.y = 0; r.body.rotation.set(0,0,0);
    r.legL.rotation.x = 0; r.legR.rotation.x = 0; r.kneeL.rotation.x = 0.04; r.kneeR.rotation.x = 0.04;
    r.armL.rotation.x = 0.03; r.armR.rotation.x = 0.03; r.armL.rotation.z = 0.09; r.armR.rotation.z = -0.09;
    r.elbowL.rotation.x = -0.16; r.elbowR.rotation.x = -0.16;
    r.headPivot.rotation.x = -0.01; r.headPivot.rotation.y = 0;
  }
  const a = I.cache['restaurant'];
  if(a && a.waiter){ a.waiter.state = 'idle'; a.waiter.g.position.set(0, 0, -3.4); a.waiter.g.rotation.y = 0; a.waiter.r.tray.visible = false; }
  $('bShop').classList.toggle('hidden', !(I.active && I.active.shop));
  G.promptKey = '';
}
function buySnack(){
  if(G.cash < 5000){ toast('💸 현금이 부족해요', 'warn'); SR.Audio.sfx('err'); return; }
  G.cash -= 5000; ledgerAddFood(5000); G.hunger = clamp(G.hunger + 15, 0, 100); G.energy = clamp(G.energy + 5, 0, 100);
  saveProfile(); updateHUD(); SR.Audio.sfx('buy');
  toast('🍿 달콤한 팝콘 한 통! 배고픔 +15 · 기력 +5', 'good', 2400);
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

/* ============ 🧾 v16 현실 가계부 — 하루 정산 영수증 · 고정비 · 폭우 할증 · 빗길 물리 ============ */
function r100(v){ return Math.round(v / 100) * 100; }
function wonS(v){ return (v < 0 ? '−' : '') + U.won(Math.abs(v)); }
function ledgerBlankToday(){
  return { gross:0, base:0, distPay:0, longPay:0, superPay:0, cakePay:0, zonePay:0, signalPay:0, boxPay:0,
    weatherPay:0, peakPay:0, tipPay:0, adBonus:0, safePay:0, withheld:0, fines:0, accidentFines:0,
    kmRaw:0, fuelRaw:0, food:0, foodPaid:0, investFee:0, tax:0, eventPay:0, eventGain:0, interest:0, odInterest:0,
    fuelPaid:0, repairPaid:0, insurance:0, autoLoanPaid:0, carTax:0, capTax:0, refiFee:0, jlConv:[], jlRenew:[],
    moveCost:0, moveOut:[], moveBroker:[], checklistCost:0, checklist:[], mcDispute:[], moveBooking:[], jlDelinqPay:0, jlDelinqCredit:0, jlWorkoutPay:0,
    jrPay:0, jrInterest:0, jrPrepay:0, jrCredit:0, jrStart:[], jrRefundPay:0, jrRefundCount:0, jrRefundCleared:0, jrRefundCredit:0,
    deliveries:0, rainDeliveries:0, peakDeliveries:0, late:0, violations:0, cancelled:0,
    starSum:0, starN:0 };
}
/* 주거비 일할(日割) — v18: 월세 + 관리비 + 전세/자가 대출이자 (연 4.2% + 금리 속보) */
function housingDailyFor(homeId){
  const rec = G.housing && G.housing[homeId]; if(!rec) return null;
  const hm = D.homes.find(x => x.id === homeId);
  const st = (hm && hm.stages && hm.stages[rec.stage]) || {};
  const rent = rec.stage === 'monthly' ? (rec.rent != null ? Math.max(0, Math.round(rec.rent)) : (st.rent || 0)) : 0;   // 🏦 v36 월세 전환: 단계 월세가 없는 집도 rec.rent/rec.mgmt 사용
  const mgmt = rec.mgmt != null ? Math.max(0, Math.round(rec.mgmt)) : (st.mgmt || 0);
  const mg = rec.mortgage;
  const hasMort = !!(mg && mg.active && rec.loan && rec.loan.p > 0);   // 🏠 v29 주담대는 30일 주기 원리금 균등 상환으로 통합
  const rate = hasMort ? mg.apr : loanRateNow();
  let loanInt = 0, mortgageDue = 0, mortgageInt = 0;
  if(rec.stage === 'own' && rec.loan && rec.loan.p > 0){
    if(hasMort){
      const dp = mortgageDueParts(rec);                               // 일일 이자 이중 차감 0 — 이자는 30일마다 원리금으로
      mortgageDue = dp.due; mortgageInt = dp.interest;
    } else {
      loanInt = Math.round(rec.loan.p * rate / 12);                   // 주담대 기록 없는 예외만 기존 일할 이자
    }
  }
  const daily = r100((rent + mgmt + loanInt) / 30);
  return {id:homeId, name:hm ? hm.name : homeId, stage:rec.stage,
    stageName:{monthly:'월세', jeonse:'전세', own:'자가'}[rec.stage] || rec.stage,
    daily:daily, rent:rent, mgmt:mgmt, loanInt:loanInt, rate:rate, mortgage:hasMort, mortgageDue:mortgageDue, mortgageInt:mortgageInt};
}
function housingDaily(){
  const hd = (G.homeId && G.housing && G.housing[G.homeId]) ? housingDailyFor(G.homeId) : null;
  if(hd) return hd;
  const h = D.ledger.housing.none;                  // 무주택 = 고시원 임시 숙소 일박
  return {id:'none', name:h.name, stage:'none', stageName:'임시 숙소', daily:r100((h.rent + h.mgmt) / 30), rent:h.rent, mgmt:h.mgmt, loanInt:0, rate:D.housing2.loanRate, mortgage:false, mortgageDue:0, mortgageInt:0};
}
function housingBreakdownText(){
  const hd = housingDaily(), rec = (G.housing && G.housing[hd.id]) || {};
  if(hd.stage === 'none') return '무주택 · 임시 숙소 월세 ' + U.won(hd.rent) + ' + 관리비 ' + U.won(hd.mgmt) + ' ÷ 30일';
  if(hd.stage === 'monthly') return (rec.convFrom === 'jeonse' ? '🔄 전세→월세 전환 · ' : '') + '월세 ' + U.won(hd.rent) + ' + 관리비 ' + U.won(hd.mgmt) + ' ÷ 30일';
  if(hd.stage === 'jeonse') return '전세 보증금 ' + U.won(rec.deposit || 0) + ' · 월세 0 — 관리비 ' + U.won(hd.mgmt) + ' ÷ 30일';
  if(hd.mortgage) return '자가 · 월세 0 — 관리비 ' + U.won(hd.mgmt) + ' ÷ 30일 · 🏠 주담대 원리금 ' + U.won(hd.mortgageDue) + '/월 (이자 ' + U.won(hd.mortgageInt) + ' 포함 · 대출 ' + U.won(rec.loan ? rec.loan.p : 0) + ' · 연 ' + (hd.rate * 100).toFixed(1) + '%)은 30일마다 상환 — 매일 이자 차감 없음';
  return '자가 · 월세 0 — 관리비 ' + U.won(hd.mgmt) + ' + 대출이자 ' + U.won(hd.loanInt) + ' (대출 ' + U.won(rec.loan ? rec.loan.p : 0) + ' · 연 ' + (hd.rate * 100).toFixed(1) + '% ÷ 12) ÷ 30일';
}
/* 오늘 원시 누적값 → 매출·현실 비용 4줄·진짜 순수익 (시트 열 때마다 미리보기, 정산 때 같은 함수 사용) */
function ledgerTotals(t){
  const LG = D.ledger;
  t = t || ledgerBlankToday();
  const km = t.kmRaw || 0;
  const fuel = r100(t.fuelRaw || 0);
  const foodActual = t.food || 0;
  const foodShort = Math.max(0, LG.foodMinPerDay - foodActual);
  const food = foodActual + foodShort;
  const hd = housingDaily();
  const housing = hd.daily;
  const repair = r100(LG.consumablesPerDay + (t.deliveries || 0) * LG.repairPerDelivery + km * LG.wearPerKm);
  const investFee = Math.round(t.investFee || 0);   // v17 주식 매매 수수료 0.25%
  const tax = Math.round(t.tax || 0);               // v17 매도 시 증권거래세 0.18%
  const eventPay = Math.round(t.eventPay || 0);     // 🎭 v19 현실 이벤트 지출 (선택 시 이미 현금 결제)
  const eventGain = Math.round(t.eventGain || 0);   // 🎭 v19 현실 이벤트 수입 (중고 거래·환불 등)
  const interest = Math.round(t.interest || 0);     // 🏦 v23 예적금 이자 수입 (파킹 일할 + 적금)
  const odInterest = Math.round(t.odInterest || 0); // 💳 v24 마이너스 통장 일할 이자 (정산 때 잔액에 가산 — 현금 차감 없음)
  // v20 — 주유·정비·보험 + 선불(이미 현금에서 빠진 돈) 통합: 정산 때 다시 차감하지 않는다
  const insurance = policyDaily();                                   // 🛡️ 보험료 일할 (무사고 등급 할인 + 신용 700↑ 5% + 🚗 v27 차량 등급별 가산)
  const carTax = Math.round(t.carTax || 0);                          // 🚗 v27 자동차세 (180일마다 1회 · 생활비와 동일하게 현금 차감)
  const withheld = Math.round(t.withheld || 0);                      // 🧾 v28 원천징수 3.3% — 배달 완료 때 이미 떼었다(선불 처리 · 비용에는 포함·정산 때 이중 차감 금지)
  const capTax = Math.round(t.capTax || 0);                          // 🏠 v30 양도소득세 — 매도 정산에서 이미 차감(선불 처리 · 비용에는 포함·정산 때 이중 차감 금지)
  const refiFee = Math.round(t.refiFee || 0);
  const moveCost = Math.round(t.moveCost || 0);   // 🏠 v40 이사 비용(패키지·청소·중개보수) — 이미 현금 차감 → 선불 처리(이중 차감 0)                        // 🏦 v36 전세자금대출 대환 수수료 — 대환 시 이미 현금 차감(선불 처리 · 비용 포함 · 이중 차감 0)
  const checklistCost = Math.round(t.checklistCost || 0);   // 📋 v45 확정일자 인지대 ₩600 — 이미 현금 차감 → 선불 처리(비용 포함·정산 때 이중 차감 0)
  const jlDelinqPay = Math.round(t.jlDelinqPay || 0);   // 🏦 v46 전세대출 연체 이자 완납 — 이미 현금 차감 → 선불 처리(비용 포함·정산 때 이중 차감 0)
  const fines = Math.max(0, Math.round(Number(t.fines) || 0));   // 🚨 v105 신호위반 벌금 — 위반 즉시 현금 차감 → 선불 처리(비용 포함·정산 때 이중 차감 0 · 구세이브 fines 없음 → 0)
  const accidentFines = Math.max(0, Math.round(Number(t.accidentFines) || 0));   // 💥 v106 접촉사고 처리비 — 사고 즉시 현금 차감 → 선불 처리(비용 포함·정산 때 이중 차감 0 · 구세이브 accidentFines 없음 → 0)
  const jlDelinqCredit = Math.round(t.jlDelinqCredit || 0);   // 🏦 v46 연체 이자 완납 시 신용 회복량(기록용 · 원장 기록)
  const fuelPaid = Math.round(t.fuelPaid || 0);                     // ⛽ 주유 선불 (호출 수수료 제외한 기름값)
  const repairPaid = Math.round(t.repairPaid || 0);                 // 🔧 정비 선불
  const foodPaid = Math.min(foodActual, Math.max(0, Math.round(t.foodPaid || 0)));   // 🍚 식사 실제 결제분 (v19 이중 차감 버그 수정)
  const prepaid = eventPay + fuelPaid + repairPaid + foodPaid + withheld + capTax + refiFee + moveCost + checklistCost + jlDelinqPay + fines + accidentFines;      // 선불 합계 = eventPay + 주유 + 정비 + 식사 + 원천징수 + 양도세 + 대환 수수료 + 이사 + 확정일자 + 연체이자 + 🚨 v105 신호위반 벌금 + 💥 v106 접촉사고 처리비
  const cost = fuel + food + housing + repair + investFee + tax + eventPay + insurance + odInterest + carTax + withheld + capTax + refiFee + moveCost + checklistCost + jlDelinqPay + fines + accidentFines;
  const gross = (t.gross || 0) + eventGain + interest;
  const cashDue = Math.max(0, cost - prepaid - odInterest);          // 💳 마통 이자는 잔액 가산이라 현금 차감 제외
  return { km: Math.round(km), fuel: fuel, food: food, foodActual: foodActual, foodShort: foodShort,
    housing: housing, housingId: hd.id, housingName: hd.name, housingStage: hd.stage, housingStageName: hd.stageName || '', housingLoanInt: hd.loanInt || 0,
    repair: repair, investFee: investFee, tax: tax, eventPay: eventPay, eventGain: eventGain, interest: interest, odInterest: odInterest,
    insurance: insurance, fuelPaid: fuelPaid, repairPaid: repairPaid, foodPaid: foodPaid, carTax: carTax, withheld: withheld, capTax: capTax, refiFee: refiFee, moveCost: moveCost, checklistCost: checklistCost,
    jlDelinqPay: jlDelinqPay, jlDelinqCredit: jlDelinqCredit, fines: fines, accidentFines: accidentFines,
    prepaid: prepaid, cashDue: cashDue,
    cost: cost, gross: gross, net: gross - cost };
}
/* 하루 정산 — 자정 wrap·취침 두 곳에서만 호출. L.day === newDay면 즉시 리턴(멱등) */
function settleLedgerDay(newDay){
  const L = G.ledger; if(!L) return null;
  if(L.day === newDay) return null;              // 멱등: 같은 날 두 번 정산하지 않음
  const t = L.today;
  // 🏠 v30 주택 시세 — 30게임일마다 시세 갱신 (멱등: nextCycleDay · 하루 정산에서 1회만)
  try { homeMarketTick(newDay); } catch(e){}
  // 💳 v24 마이너스 통장 일할 이자 — 잔액 > 0이면 잔액에 가산(복리)하고 오늘 비용(today.odInterest)에 기록. 현금 차감 없음(이중 차감 금지)
  const CR = G.credit || (G.credit = creditDefaults());
  const odInt = CR.overdraft > 0 ? overdraftDailyInterest(CR.overdraft) : 0;
  if(odInt > 0){
    t.odInterest = (t.odInterest || 0) + odInt;
    CR.overdraft += odInt; CR.odAccrued = (CR.odAccrued || 0) + odInt;
  }
  // 🚗 v27 자동차세 — newDay >= nextTaxDay면 소유 중인 bike·super·heli 합산 세액을 오늘 비용(t.carTax)에 반영(생활비와 동일 · 180일마다 1회 멱등)
  const CLv = G.carLife || (G.carLife = carLifeDefaults());
  let carTaxCharged = 0;
  if(newDay >= CLv.nextTaxDay){
    for(const id of carOwnedEligible()) carTaxCharged += (D.carLife.tax[id] || 0);
    if(carTaxCharged > 0){
      t.carTax = (t.carTax || 0) + carTaxCharged;
      CLv.lastTaxPaid = Math.round((CLv.lastTaxPaid || 0) + carTaxCharged);
    }
    while(CLv.nextTaxDay <= newDay) CLv.nextTaxDay += D.carLife.taxCycleDays;   // 다음 주기로 — 소급 다회 청구 없음
  }
  // 🏠 v40 이사 기한 초과 자동 이사 — moveOutDay 도달 시 정산 시작 전에 퇴거·이사 비용 처리(t.moveOut·t.moveCost 기록 → ledgerTotals 선불 반영 · 멱등)
  try { jeonseMoveAutoSettle(newDay); } catch(e){}
  // 🚨 v49 전세대출 기한이익상실(EOD) D-0 — 기한 도과 시 강제 퇴거(비파괴 · ledgerTotals 이전이라 이사·비용 선불 정합 · 멱등)
  let eodRes = null; try { eodRes = jeonseLoanEodSettle(newDay); } catch(e){ eodRes = null; }
  // 🛎️ v72 이사 예약 D-1/D-0 · 입주 체크리스트 D-1/D-0 리마인드 — 하루 전환 1회 멱등 · D-0 이사 정산 안내 직전
  let remRes = null; try { remRes = moveRemindersOnDay(newDay); } catch(e){ remRes = null; }
  // 🚚 v59 이사 예약 입주일(D-0) 정산 — 이사비 1회 멱등 출금 → 계약·입주 전환 → 📋 v45 체크리스트 자동 오픈 (ledgerTotals 이전 · 선불 정합)
  let mbRes = null; try { mbRes = moveBookingSettle(newDay); } catch(e){ mbRes = null; }
  // 📋 v45 입주 체크리스트 D+7 마감 — 미완료 상태로 경과하면 ⚠️ 대항력 미확보 경고(1회 멱등 · 소급 0)
  let mcRes = null; try { mcRes = moveChecklistSettle(newDay); } catch(e){}
  const tot = ledgerTotals(t);
  const line = ledgerLine(tot, t);
  const prepaid = tot.prepaid || 0;              // 🎭 v19 이벤트 + v20 주유·정비·식사 선불은 이미 현금에서 빠졌다 — 정산 때 다시 차감 금지
  const cashDue = Math.max(0, tot.cost - prepaid - (tot.odInterest || 0));   // 💳 마통 이자는 잔액 가산이라 현금 차감 제외
  const paid = Math.min(Math.max(0, G.cash), cashDue);
  G.cash -= paid;
  const shortfall = cashDue - paid;              // 현금 부족분은 미납(이월 없음) → 💳 v24 연체로 신용점수 하락
  G.stats.spent = (G.stats.spent || 0) + paid;
  G.stats.net = (G.stats.earned || 0) - (G.stats.spent || 0);
  // 🏥 v28 지역가입자 건강보험료 — ② 순서(① 생활비 → ② 지역건보 → ③ 카드 청구서 → ④ 차 할부 → ⑤ 종합소득세): 30게임일 주기 · 생활비 낸 뒤 남은 현금에서 출금 · 부족 시 미납 이월
  const TL = G.taxLife || (G.taxLife = taxLifeDefaults());
  const nhiRes = (newDay >= TL.nextNhiDay) ? nhiSettle(newDay) : null;
  const nhiMiss = !!(nhiRes && nhiRes.missed);
  // 💳 v25 카드 결제일 청구 — newDay >= nextBillDay면 이번 달 청구액을 '생활비를 내고 남은 현금'에서 자동 출금(현금 → 카드 부채 상환 · cost 아님). 부족분은 unpaid 이월.
  const CD = G.card || (G.card = cardDefaults());
  let cardBill = null;
  if(newDay >= CD.nextBillDay) cardBill = cardBillSettle(newDay);
  const cardDelinq = !!(cardBill && cardBill.unpaid > 0);
  // 🚗 v26 차 할부 결제일 — newDay >= nextBillDay면 '생활비 → 카드 청구서를 내고 남은 현금'에서 월 납입액 자동 출금(현금 → 할부 부채 상환 · cost 아님)
  const AL = G.autoloan || (G.autoloan = autoLoanDefaults());
  let autoRes = null;
  if(AL.active && newDay >= AL.nextBillDay) autoRes = autoLoanSettle(newDay);
  const autoMiss = !!(autoRes && autoRes.missed);
  const autoRepo = !!(autoRes && autoRes.repo);
  if(autoRes && autoRes.paid > 0) t.autoLoanPaid = (t.autoLoanPaid || 0) + autoRes.paid;   // 오늘 차 할부 납입액 기록(비용 아님 — 현금 → 부채 상환)
  // 🧾 v28 종합소득세 — ⑤ 순서(차 할부 다음 · 365게임일 주기 · 환급은 즉시 입금 · 추가 납부 부족 시 unpaidTax 이월)
  const incomeRes = incomeTaxSettle(newDay);
  const taxMiss = !!(incomeRes && incomeRes.missed);
  // 🏠 v29 주택담보대출 원리금 — ⑥ 순서(생활비 → 건보 → 카드 → 차 할부 → 종소세 다음 · 30게임일 주기 · 이자 우선 → 원금 차감 · 부족 시 연체 · 3회 연체 경매)
  const mortRes = mortgageSettle(newDay);
  const mortMiss = !!(mortRes && mortRes.missed);
  const mortAuction = !!(mortRes && mortRes.auction);
  const mortInt = mortRes ? (mortRes.interest || 0) : 0;   // 이 회차 이자 = 정산 당일 비용(rec.cost) · 원금은 빚 깊기(비용 아님 · rec.loan.p 감소)
  // 🏠 v32 재산세 — ⑦ 순서(생활비 → 건보 → 카드 → 차 할부 → 종소세 → 주담대 다음 · 365게임일 주기 · 자가 소유 시에만 과세 · 부족 시 unpaidProp 이월 + 신용 −10)
  const propRes = propertyTaxSettle(newDay);
  const propMiss = !!(propRes && propRes.missed);
  // 🛡️ v33 전세보증보험·역전세 — ⑧ 순서(⑦ 재산세 다음 · ①~⑦ 순서 유지 · 365게임일마다 연 보증료 1회 자동 출금 · 현금 부족 시 효력 상실 · 만기 역전세 이벤트 1회)
  const jgRes = jeonseGuardSettle(newDay);
  // ⏳ 🛡️ v34 지연 보증금 회수 — ⑨ 순서(⑧ 전세보증보험 다음) · pendingReturnDay 도달 시 pendingDeposit 전액 현금 입금 · 이중 입금 0
  const jpRes = jeonsePendingSettle(newDay);
  if(jpRes && G.started){
    const jpInt = jpRes.interest || 0;
    const jpIntTxt = jpInt > 0 ? ' · ⏳ <b>지연이자 +' + U.won(jpInt) + '</b> (연 ' + ((jpRes.rate || D.jeonseGuard.pendingInterestRate) * 100).toFixed(1) + '% 일할 ' + jpRes.lateDays + '일 · 100원 반올림)' : '';
    const jpJoke = jpInt > 0 ? ' · 🗣️ "집주인이 이자까지 얹어 돌려줬다" — 세상에 이런 일도 있네' : '';
    const jpJr = jpRes.jrRepaid || 0;
    const jpJrTxt = jpJr > 0 ? ' → 🆘 <b>구상권 자동 상환 ' + U.won(jpJr) + '</b>' + (jpRes.jrCleared ? ' (🎉 전액 완납' + ((jpRes.jrCredit || 0) > 0 ? ' · 💳 신용 +' + jpRes.jrCredit + ' → ' + creditScore() + '점' : '') + ')' : ' (남은 잔여 원금 ' + U.won(jpRes.jrLeft || 0) + ')') : '';
    const jpCash = Math.max(0, jpRes.cashIn - jpInt);
    const jpAutoNote = jpJr > 0 ? ' · ⏳ 회수 시 자동 상환 ON' : '';
    if(jpRes.jlRepaid > 0) toast('⏳ <b>지연 보증금 회수</b> · ' + U.won(jpRes.amt) + ' → 🏦 전세자금대출 선순위 상환 ' + U.won(jpRes.jlRepaid) + (jpRes.loanLeft > 0 ? ' (남은 대출 ' + U.won(jpRes.loanLeft) + ')' : ' 완납') + jpJrTxt + (jpCash > 0 ? ' · 현금 입금 ' + U.won(jpCash) : '') + jpIntTxt + '<br><small>역전세 임대인 반환 지연 미수금 · Day ' + jpRes.dueDay + ' 자동 회수 완료 · 이중 입금 0 · 지연반환 손해배상 감각(가상)' + jpAutoNote + jpJoke + '</small>', 'gold', 4800);
    else toast('⏳ <b>지연 보증금 회수</b> · ' + U.won(jpRes.amt) + jpJrTxt + ((jpCash > 0 || jpInt > 0) ? (jpJr > 0 ? ' · 잔여 현금 입금 ' + U.won(jpCash + jpInt) : ' 전액 현금 입금') : '') + jpIntTxt + '<br><small>역전세 임대인 반환 지연 미수금 · Day ' + jpRes.dueDay + ' 자동 회수 완료 · 지연반환 손해배상 감각(가상)' + jpAutoNote + jpJoke + '</small>', 'gold', 4600);
  }
  // 🏦 v35 전세자금대출 이자 — ⑩ 순서(⑨ 지연 보증금 회수 다음 · 30게임일마다 1회 자동 출금 · 현금 부족 시 연체 + 신용 −10)
  const jlRes = jeonseLoanSettle(newDay);
  const jlMiss = !!(jlRes && jlRes.missed);
  if(jlRes && G.started){
    if(jlRes.missed) toast('🏦 <b>전세자금대출 이자 연체</b> · 이자 ' + U.won(jlRes.interest) + ' 중 ' + U.won(jlRes.paid) + ' 출금<br><small>현금 부족 ' + U.won(jlRes.interest - jlRes.paid) + ' → 미납 연체 이자 누적 <b>' + U.won(jlRes.unpaidInterest) + '</b> · 연체 ' + jlRes.delinquencies + '회 · 💳 신용 −' + D.jeonseLoan.penalty + ' · 🧠 멘탈 −' + jlRes.mentalPenalty + ' · 연체 가산금리 연 +' + (D.jeonseLoan.delinqPenalty * 100).toFixed(1) + '%p (다음 납입일부터) · 저금리 대환·추가 대출 제한' + (jlRes.delinquencies >= D.jeonseLoan.delinqWarnCount ? ' · ⚠️ 대출 연체로 보증 갱신 위험' : '') + ' · ' + jlRes.joke + (jlRes.eodStarted ? ' · 🚨 기한이익상실 예고 D-' + jlRes.eodDays + ' (Day ' + jlRes.eodDay + ') — 예적금 🏦 카드에서 방어하세요' : '') + '</small>', 'warn', 5400);
    else toast('🏦 <b>전세자금대출 이자 ' + U.won(jlRes.interest) + ' 자동 출금</b><br><small>잔액 ' + U.won(jlRes.principal) + ' · 연 ' + ((jlRes.rate + jlRes.penaltyRate) * 100).toFixed(1) + '%' + (jlRes.penaltyInterest > 0 ? ' (연체 가산 +' + (D.jeonseLoan.delinqPenalty * 100).toFixed(1) + '%p 포함 ' + U.won(jlRes.penaltyInterest) + ')' : '') + ' 일할 · 다음 이자 Day ' + jlRes.nextPayDay + (jlRes.deferSurcharge > 0 ? ' · ⏳ 유예 가산금리 ' + U.won(jlRes.deferSurcharge) + ' 포함(연 +' + (D.jeonseLoan.deferAprAdd * 100).toFixed(1) + '%p · 1회)' : '') + (jlRes.unpaidInterest > 0 ? ' · ⚠️ 미납 연체 이자 ' + U.won(jlRes.unpaidInterest) + ' (' + jlRes.delinquencies + '회) — 연체 이자 완납 필요' : '') + '</small>', (jlRes.unpaidInterest > 0 ? 'warn' : 'gold'), 3800);
  }
  // 🆘 v55 구상권 분할 상환 자동 출금 — ⑪ 순서(⑩ 전세자금대출 다음 · 30게임일 주기 원리금 균등 · 마지막 회차 잔액 정산 오차 0 · 현금 부족 시 지연 경고)
  const jrRes = jeonseRecoverySettle(newDay);
  const jrMiss = !!(jrRes && jrRes.missed);
  if(jrRes){
    if(jrRes.paid > 0) t.jrPay = Math.round((t.jrPay || 0) + jrRes.paid);          // 오늘 구상권 자동 출금(이자만 비용 · 원금은 빚 감소)
    if(jrRes.interest > 0) t.jrInterest = Math.round((t.jrInterest || 0) + jrRes.interest);
  }
  if(jrRes && G.started){
    if(jrRes.missed){
      toast('🆘 <b>구상권 분할 상환 지연 경고</b> · 납입 ' + U.won(jrRes.paid) + ' / 청구 ' + U.won(jrRes.due) + '<br><small>현금 부족 ' + U.won(Math.max(0, jrRes.due - jrRes.paid)) + ' → 잔여 원금 <b>' + U.won(jrRes.left) + '</b> 유지 · 연속 성실 납부 0회 리셋 · 💳 신용 −' + D.jeonseRecovery.missCredit + ' · 🧠 멘탈 −' + D.jeonseRecovery.missMental + ' · 연체 ' + jrRes.missCount + '회 · 파괴적 게임오버 없음 — 조기 상환하거나 다음 납입일에 갚으면 회복 · ' + D.jeonseRecovery.missJokes[Math.max(0, (jrRes.missCount || 1) - 1) % D.jeonseRecovery.missJokes.length] + '</small>', 'warn', 5600);
    } else {
      toast('🆘 <b>구상권 분할 상환 ' + U.won(jrRes.paid) + ' 자동 출금</b><br><small>원금 ' + U.won(jrRes.principalPart) + ' + 이자 ' + U.won(jrRes.interest) + ' (연 ' + ((G.jeonseRecovery && G.jeonseRecovery.apr != null ? G.jeonseRecovery.apr : D.jeonseRecovery.apr) * 100).toFixed(1) + '% ÷ 12 · 100원 반올림) · 남은 잔여 원금 <b>' + U.won(jrRes.left) + '</b> · 연속 성실 납부 ' + (G.jeonseRecovery ? G.jeonseRecovery.streak : 0) + '회 · 다음 납입일 Day ' + jrRes.nextPayDay + (jrRes.completed ? ' · 🎉 <b>전액 완납! 정상 종결</b> · 💳 신용 +' + D.jeonseRecovery.payoffCredit + ' · ' + D.jeonseRecovery.clearedJokes[Math.max(0, G.day) % D.jeonseRecovery.clearedJokes.length] : (jrRes.streakAwarded ? ' · 🎉 ' + D.jeonseRecovery.streakForBonus + '회 연속 성실 납부 💳 신용 +' + D.jeonseRecovery.streakCredit + ' · ' + D.jeonseRecovery.streakJokes[Math.max(0, Math.floor((G.jeonseRecovery ? G.jeonseRecovery.bonusCount : 1) - 1)) % D.jeonseRecovery.streakJokes.length] : '')) + '</small>', 'gold', jrRes.completed || jrRes.streakAwarded ? 5200 : 3800);
    }
  }
  // 💳 v24/v25/v26/v28 신용점수 정산 — 현금 부족 연체 −15 · 카드 연체 −20(미납 이월) · 차 할부 연체 −25 · 건강보험 미납 −10 · 종합소득세 미납 −15 · 재산세 미납 −10 · 무연체·무마통 정상 정산 +2 (상한 850)
  let creditDelta = 0; const why = [];
  if(shortfall > 0){
    CR.delinquencies = (CR.delinquencies || 0) + 1;
    creditDelta += creditAddScore(D.credit.delta.delinquent);
    why.push('delinquent');
  }
  if(cardDelinq){
    CR.delinquencies = (CR.delinquencies || 0) + 1;
    creditDelta += creditAddScore(-D.card.penalty);
    why.push('cardDelinquent');
  }
  if(autoMiss){
    CR.delinquencies = (CR.delinquencies || 0) + 1;
    creditDelta += creditAddScore(-D.vehicleLoan.penalty);
    why.push('autoDelinq');
  }
  if(nhiMiss){
    CR.delinquencies = (CR.delinquencies || 0) + 1;
    creditDelta += creditAddScore(-D.taxLife.nhi.penalty);
    why.push('nhiDelinq');
  }
  if(taxMiss){
    CR.delinquencies = (CR.delinquencies || 0) + 1;
    creditDelta += creditAddScore(-D.taxLife.incomeTax.penalty);
    why.push('taxDelinq');
  }
  if(mortMiss){
    CR.delinquencies = (CR.delinquencies || 0) + 1;
    creditDelta += creditAddScore(-D.mortgage.penalty);
    why.push('mortgageDelinq');
  }
  if(propMiss){
    CR.delinquencies = (CR.delinquencies || 0) + 1;
    creditDelta += creditAddScore(-D.propertyTax.penalty);
    why.push('propDelinq');
  }
  if(jlMiss){
    CR.delinquencies = (CR.delinquencies || 0) + 1;
    creditDelta += creditAddScore(-D.jeonseLoan.penalty);
    why.push('jeonseLoanDelinq');
  }
  if(eodRes){   // 🚨 v49 기한이익상실 — 💳 신용 대폭 하락 (−60 · 상한/하한 클램프)
    CR.delinquencies = (CR.delinquencies || 0) + 1;
    creditDelta += creditAddScore(-D.jeonseLoan.eodCreditPenalty);
    why.push('jeonseLoanEod');
  }
  if(jrMiss){   // 🆘 v55 구상권 분할 상환 지연 — 💳 신용 −15 (파괴적 게임오버 0)
    CR.delinquencies = (CR.delinquencies || 0) + 1;
    creditDelta += creditAddScore(-D.jeonseRecovery.missCredit);
    why.push('jeonseRecoveryMiss');
  }
  if(jrRes && jrRes.bonusCredit > 0 && CR.score < D.credit.recoverCap){   // 🆘 v55 3회 연속 성실 납부 · 전액 완납 — 💳 신용 회복 보너스(상한 850)
    const d = creditAddScore(Math.min(jrRes.bonusCredit, D.credit.recoverCap - CR.score));
    if(d){ creditDelta += d; why.push('jeonseRecoveryBonus'); jrRes.bonusApplied = d; const RRc = G.jeonseRecovery; if(RRc) RRc.creditRecovered = Math.round((RRc.creditRecovered || 0) + d); if(G.ledger && G.ledger.today) G.ledger.today.jrCredit = Math.round((G.ledger.today.jrCredit || 0) + d); }
  }
  if(jpRes && jpRes.jrCredit > 0){ creditDelta += jpRes.jrCredit; why.push('jeonseRecoveryBonus'); }   // ⏳ v70 회수금 자동 상환 전액 완납 — 💳 신용 회복(jeonseRecoveryOnRecovery 가 이미 적용 · 가계부 표기용)
  if(shortfall === 0 && !cardDelinq && !autoMiss && !nhiMiss && !taxMiss && !mortMiss && !propMiss && !jlMiss && !eodRes && !jrMiss && CR.overdraft === 0){
    if(CR.score < D.credit.recoverCap){
      const d = creditAddScore(Math.min(D.credit.delta.cleanDay, D.credit.recoverCap - CR.score));
      creditDelta += d;
      if(d) why.push('clean');
    }
  }
  // 💳 v25 무연체 신용 회복 루틴 — newDay에 연체가 없으면 cleanStreakDays++, 30일 달성 시 0으로 리셋 + 신용 +10 (상한 850 · 절대 클램프 1000)
  let cardCleanBonus = 0;
  if(shortfall > 0 || cardDelinq || autoMiss || nhiMiss || taxMiss || mortMiss || propMiss || jlMiss || eodRes || jrMiss){
    CD.cleanStreakDays = 0;
  } else {
    CD.cleanStreakDays = (CD.cleanStreakDays || 0) + 1;
    if(CD.cleanStreakDays >= D.card.cleanDays){
      CD.cleanStreakDays = 0;
      if(CR.score < D.credit.recoverCap){
        cardCleanBonus = creditAddScore(Math.min(D.card.cleanBonus, D.credit.recoverCap - CR.score));
        if(cardCleanBonus){ creditDelta += cardCleanBonus; why.push('cardClean'); }
      }
      if(G.started) toast('💳 무연체 ' + D.card.cleanDays + '일 달성! ' + (cardCleanBonus > 0 ? '신용 +' + cardCleanBonus + ' → ' + CR.score + '점' : '이미 상한 ' + D.credit.recoverCap + ' 도달 — 추가 가점 없음'), 'gold', 3400);
      if(cardCleanBonus > 0){ SR.Audio.sfx('complete'); haptic(25); }
    }
  }
  const creditWhy = why.join('+');
  const jlInt = jlRes ? (jlRes.paid || 0) : 0;     // 🏦 v35 전세자금대출 이자 = 그날 비용(실제 출금액 · 원금 상환은 빚 깊기)
  const jrInt = jrRes ? (jrRes.interest || 0) : 0;     // 🆘 v55 구상권 분할 상환 이자 = 그날 비용(원금 상환은 빚 깊기)
  const recCost = tot.cost + mortInt + jlInt + jrInt;      // 🏠 v29 주담대 이자 + 🏦 v35 전세자금대출 이자 + 🆘 v55 구상권 이자 = 그날 비용(원금 상환은 빚 깊기 · 이중 차감 0)
  const recNet = tot.gross - recCost;
  const rec = { day:L.day, gross:tot.gross,
    base:t.base, distPay:t.distPay, longPay:t.longPay, superPay:t.superPay, cakePay:t.cakePay, zonePay:t.zonePay || 0,
    signalPay:t.signalPay, boxPay:t.boxPay, weatherPay:t.weatherPay, peakPay:t.peakPay, tipPay:t.tipPay, adBonus:t.adBonus,
    km:tot.km, fuel:tot.fuel, food:tot.food, foodActual:tot.foodActual, foodShort:tot.foodShort,
    housing:tot.housing, housingId:tot.housingId, housingName:tot.housingName, housingStage:tot.housingStage, housingLoanInt:tot.housingLoanInt, repair:tot.repair,
    investFee:tot.investFee, tax:tot.tax, eventPay:tot.eventPay, eventGain:tot.eventGain, interest:tot.interest, odInterest:tot.odInterest,
    insurance:tot.insurance, fuelPaid:tot.fuelPaid, repairPaid:tot.repairPaid, foodPaid:tot.foodPaid, carTax:tot.carTax, taxWithheld:tot.withheld, capTax:tot.capTax,
    prepaid:prepaid, cashDue:cashDue, refiFee:tot.refiFee || 0, moveCost:tot.moveCost || 0, moveOut:Array.isArray(t.moveOut) ? t.moveOut.slice() : [], moveBroker:Array.isArray(t.moveBroker) ? t.moveBroker.slice() : [], checklistCost:tot.checklistCost || 0, checklist:Array.isArray(t.checklist) ? t.checklist.slice() : [], mcDispute:Array.isArray(t.mcDispute) ? t.mcDispute.slice() : [], moveBooking:Array.isArray(t.moveBooking) ? t.moveBooking.slice() : [], moveChecklistMiss:!!(mcRes && mcRes.missed), jlConv:Array.isArray(t.jlConv) ? t.jlConv.slice() : [], jlDefer:Array.isArray(t.jlDefer) ? t.jlDefer.slice() : [], jlToOwn:Array.isArray(t.jlToOwn) ? t.jlToOwn.slice() : [], jlRenew:Array.isArray(t.jlRenew) ? t.jlRenew.slice() : [],
    cost:recCost, net:recNet, shortfall:shortfall, fines:(tot.fines || 0), accidentFines:(tot.accidentFines || 0),
    nhiDue:(nhiRes ? nhiRes.due : 0), nhiAmt:(nhiRes ? nhiRes.amount : 0), nhiPaid:(nhiRes ? nhiRes.paid : 0), nhiUnpaid:(nhiRes ? nhiRes.unpaid : 0), nhiMiss:nhiMiss,
    incomeTaxGross:(incomeRes ? incomeRes.gross : 0), incomeTaxWithheld:(incomeRes ? incomeRes.withheld : 0), incomeTaxSettle:(incomeRes ? incomeRes.settle : 0),
    incomeTaxPaid:(incomeRes ? incomeRes.paid : 0), incomeTaxRefund:(incomeRes ? incomeRes.refund : 0), incomeTaxUnpaid:(incomeRes ? incomeRes.unpaid : 0), incomeTaxMiss:taxMiss,
    creditDelta:creditDelta, creditScore:CR.score, creditWhy:creditWhy, overdraft:CR.overdraft || 0,
    cardBill:(cardBill ? cardBill.bill : 0), cardPaid:(cardBill ? cardBill.paid : 0), cardUnpaid:(cardBill ? cardBill.unpaid : 0), cardInstSum:(cardBill ? cardBill.instSum : 0),
    cardDelinq:cardDelinq, cardDebt:cardDebtAmt(), cardCleanBonus:cardCleanBonus, cardStreak:CD.cleanStreakDays || 0,
    autoLoanDue:(autoRes ? autoRes.due : 0), autoLoanPaid:(autoRes ? autoRes.paid : 0), autoLoanInterest:(autoRes ? autoRes.interest : 0),
    autoLoanMiss:autoMiss, autoLoanMissCount:(autoRes ? autoRes.missCount : (AL.active ? (AL.missCount || 0) : 0)), autoLoanRepo:autoRepo,
    autoLoanLeft:(autoRes ? autoRes.left : (AL.active ? Math.round(AL.remaining || 0) : 0)), autoLoanVeh:(autoRes ? (autoRes.label || '') : ''),
    autoLoanCompleted:!!(autoRes && autoRes.completed),
    mortgageDue:(mortRes ? mortRes.due : 0), mortgagePaid:(mortRes ? mortRes.paid : 0), mortgageInterest:(mortRes ? mortRes.interest : 0),
    mortgagePrincipal:(mortRes ? mortRes.principalPart : 0), mortgageMiss:mortMiss, mortgageMissCount:(mortRes ? (mortRes.missCount || 0) : 0),
    mortgageAuction:mortAuction, mortgageAuctionAmt:(mortRes ? (mortRes.auctionAmt || 0) : 0), mortgageAuctionCash:(mortRes ? (mortRes.auctionCash || 0) : 0),
    mortgageAuctionHome:(mortRes ? (mortRes.auctionHome || '') : ''), mortgageAuctionShort:(mortRes ? (mortRes.auctionShort || 0) : 0),
    mortgageLeft:(mortRes ? (mortRes.left || 0) : 0), mortgageHome:(mortRes ? (mortRes.homeName || '') : ''), mortgageCompleted:!!(mortRes && mortRes.completed),
    propertyTaxDue:(propRes ? propRes.due : 0), propertyTaxAmount:(propRes ? propRes.amount : 0), propertyTaxPaid:(propRes ? propRes.paid : 0),
    propertyTaxUnpaid:(propRes ? propRes.unpaid : 0), propertyTaxMiss:propMiss, propertyTaxHomes:(propRes ? propRes.homes : 0),
    propertyTaxTaxable:(propRes ? propRes.taxable : 0), propertyTaxBase:(propRes ? propRes.base : 0), propertyTaxCity:(propRes ? propRes.cityArea : 0), propertyTaxEdu:(propRes ? propRes.edu : 0),
    jeonseGuardHome:(jgRes ? jgRes.home : ''), jeonseGuardFee:(jgRes ? jgRes.fee : 0), jeonseGuardFeePaid:(jgRes ? jgRes.feePaid : 0), jeonseGuardFeeLapsed:!!(jgRes && jgRes.feeLapsed),
    jeonseGuardRisk:!!(jgRes && jgRes.risk), jeonseGuardProtected:!!(jgRes && jgRes.protected), jeonseGuardLoss:(jgRes ? jgRes.loss : 0), jeonseGuardMental:(jgRes ? jgRes.mental : 0),
    jeonseGuardOwnerOccupy:!!(jgRes && jgRes.ownerOccupy), jeonseGuardMoveOutDay:(jgRes ? (jgRes.moveOutDay || 0) : 0), jeonsePendingRecovered:(jpRes ? jpRes.amt : 0), jeonsePendingDueDay:(jpRes ? jpRes.dueDay : 0),
    jeonsePendingRepaid:(jpRes ? (jpRes.jlRepaid || 0) : 0), jeonsePendingCash:(jpRes ? (jpRes.cashIn != null ? jpRes.cashIn : jpRes.amt) : 0),
    jeonsePendingInterest:(jpRes ? (jpRes.interest || 0) : 0), jeonsePendingLateDays:(jpRes ? (jpRes.lateDays || 0) : 0),
    jeonseLoanHome:(jlRes ? jlRes.homeName : ''), jeonseLoanInterest:(jlRes ? jlRes.interest : 0), jeonseLoanPaid:(jlRes ? jlRes.paid : 0), jeonseLoanDeferSurcharge:(jlRes ? (jlRes.deferSurcharge || 0) : 0),
    jeonseLoanPenaltyInterest:(jlRes ? (jlRes.penaltyInterest || 0) : 0), jeonseLoanPenaltyRate:(jlRes ? (jlRes.penaltyRate || 0) : 0),
    jeonseLoanUnpaid:(jlRes ? (jlRes.unpaidInterest || 0) : (G.jeonseLoan ? Math.round(G.jeonseLoan.unpaidInterest || 0) : 0)),
    jeonseLoanDelinq:(jlRes ? (jlRes.delinquencies || 0) : (G.jeonseLoan ? Math.floor(G.jeonseLoan.delinquencies || 0) : 0)), jeonseLoanMental:(jlRes ? (jlRes.mentalPenalty || 0) : 0), jeonseLoanJoke:(jlRes ? (jlRes.joke || '') : ''),
    jlDelinqPay:(tot.jlDelinqPay || 0), jlDelinqCredit:(tot.jlDelinqCredit || 0),
    jeonseLoanMiss:jlMiss, jeonseLoanOverdue:(jlRes ? jlRes.overdueCount : (G.jeonseLoan ? (G.jeonseLoan.overdueCount || 0) : 0)),
    jeonseLoanLeft:(G.jeonseLoan ? Math.round(G.jeonseLoan.principal || 0) : 0), jeonseLoanRate:(jlRes ? jlRes.rate : 0),
    jeonseLoanRatePrev:(jlRes ? jlRes.ratePrev : 0), jeonseLoanRateChanged:!!(jlRes && jlRes.rateChanged), jeonseLoanNewsAdd:(jlRes ? jlRes.newsAdd : 0),
    jeonseLoanEodStarted:!!(jlRes && jlRes.eodStarted), jeonseLoanEodSetDay:(jlRes ? (jlRes.eodDay || 0) : (G.jeonseLoan ? Math.round(G.jeonseLoan.eodDay || 0) : 0)),
    jeonseLoanEod:!!eodRes, jeonseLoanEodDay:(eodRes ? eodRes.day : 0), jeonseLoanEodDue:(eodRes ? eodRes.dueDay : 0),
    jeonseLoanEodCredit:(eodRes ? D.jeonseLoan.eodCreditPenalty : 0), jeonseLoanEodMental:(eodRes ? eodRes.mentalPenalty : 0),
    jeonseLoanEodRefusedUntil:(eodRes ? eodRes.refusedUntil : 0), jeonseLoanEodHome:(eodRes && eodRes.move ? eodRes.move.name : ''),
    jeonseLoanEodTo:(eodRes ? eodRes.downgradeTo : ''), jeonseLoanEodDowngrade:(eodRes && eodRes.move ? eodRes.move.downgradeLabel : ''), jeonseLoanEodJoke:(eodRes ? eodRes.joke : ''),
    jeonseLoanEodResidual:(eodRes ? (eodRes.residualDebt || 0) : 0), jeonsePendingJrRepaid:(jpRes ? (jpRes.jrRepaid || 0) : 0), jeonsePendingJrCleared:!!(jpRes && jpRes.jrCleared), jeonsePendingJrCredit:(jpRes ? (jpRes.jrCredit || 0) : 0),
    jlWorkoutPay:Math.round(t.jlWorkoutPay || 0),
    jrPaid:(jrRes ? jrRes.paid : 0), jrDue:(jrRes ? jrRes.due : 0), jrInterest:(jrRes ? jrRes.interest : 0), jrPrincipal:(jrRes ? jrRes.principalPart : 0), jrCycles:(jrRes ? jrRes.cycles : 0),
    jrMiss:jrMiss, jrMissCount:(jrRes ? jrRes.missCount : (G.jeonseRecovery ? Math.floor(G.jeonseRecovery.missedCount || 0) : 0)),
    jrLeft:(G.jeonseRecovery ? Math.max(0, Math.round(G.jeonseRecovery.residualDebt || 0)) : 0), jrCompleted:!!(jrRes && jrRes.completed),
    jrCredit:((jrRes ? (jrRes.bonusApplied || 0) : 0) + (jpRes ? (jpRes.jrCredit || 0) : 0)), jrStreak:(G.jeonseRecovery ? Math.floor(G.jeonseRecovery.streak || 0) : 0),
    jrPrepay:Math.round(t.jrPrepay || 0), jrStart:Array.isArray(t.jrStart) ? t.jrStart.slice() : [],
    jrRefundPay:Math.round(t.jrRefundPay || 0), jrRefundCount:Math.floor(t.jrRefundCount || 0), jrRefundCleared:Math.floor(t.jrRefundCleared || 0), jrRefundCredit:Math.round(t.jrRefundCredit || 0),
    deliveries:t.deliveries, rainDeliveries:t.rainDeliveries, peakDeliveries:t.peakDeliveries, late:t.late, violations:t.violations, cancelled:t.cancelled,
    stars: t.starN ? +(t.starSum / t.starN).toFixed(1) : null, starN: t.starN || 0, line:line };
  L.history.push(rec);
  if(L.history.length > D.ledger.historyMax) L.history.shift();
  // 🛡️ v20 무사고 스트릭 — 사고·신호위반·과속 없이 보낸 날 streak++, 7일마다 보험료 15% 할인 (Lv.0~3)
  if(G.life && G.life.ins){
    const ins = G.life.ins, I = D.insurance;
    if(ins.cleanToday){
      ins.streak++;
      if(ins.streak >= I.streakDays){
        if(ins.level < I.maxLvl){
          ins.level++;
          toast('🛡️ 무사고 ' + I.streakDays + '일 달성! 보험료 ' + Math.round(I.discountPerLvl * 100) + '% 할인 (Lv.' + ins.level + ')', 'gold', 3200);
          SR.Audio.sfx('complete');
        }
        ins.streak = 0;
      }
    } else { ins.streak = 0; }
    ins.cleanToday = true;
  }
  L.day = newDay; L.today = ledgerBlankToday(); L.unseen = rec.day;
  // 🏦 v23 예적금 일일 정산 — 파킹통장 일할 이자 + 적금 자동 납입·만기 (위 L.day 멱등 가드를 통과한 뒤라 하루 1회만 지급)
  try { settleSavingsDay(newDay); } catch(e){}
  saveProfile(); updateHUD();
  if(G.started) toast(ledgerSettleToast(rec), rec.net >= 0 ? 'gold' : 'warn', 4200);
  try { if(typeof checkMilestones === 'function') checkMilestones(); } catch(e){}   // v18 순자산 마일스톤
  try { refreshLedgerKpi(); } catch(e){}   // 🔄 v104 — 가계부 시트가 열려 있으면 정산 전환(비교 기준일·증감·오늘 0건) 즉시 갱신(닫혀 있으면 무부하)
  try { refreshLedgerDetail(); } catch(e){}   // 🧾 v109 — 시트 연 채 정산(날짜 전환) 즉시 상세(어제 정산·7일 막대·선불 박스·초기화 행·현금·순자산)까지 새로 연 openLedger 와 100% 일치 in-place 갱신(닫혀 있으면 무부하)
  return rec;
}
function ledgerSettleToast(rec){
  let s = '🧾 하루 정산 · 매출 ' + U.won(rec.gross) + ' − 현실 비용 ' + U.won(rec.cost) + ' = 순수익 ' + wonS(rec.net);
  if(rec.shortfall > 0) s += '<br><small>현금이 부족해 ' + U.won(rec.shortfall) + '은 미납이에요</small>';
  if((rec.fines || 0) > 0) s += '<br><small>🚨 신호위반 벌금 ' + U.won(rec.fines) + ' · 위반 즉시 차감(오늘 현실 비용에 포함)</small>';
  if((rec.accidentFines || 0) > 0) s += '<br><small>💥 접촉사고 처리비 ' + U.won(rec.accidentFines) + ' · 사고 즉시 차감(오늘 현실 비용에 포함)</small>';
  if((rec.carTax || 0) > 0) s += '<br><small>🚗 자동차세 ' + U.won(rec.carTax) + ' 부과 (6개월마다 연 2회 · 다음 납부 Day ' + ((G.carLife && G.carLife.nextTaxDay) || 0) + ')</small>';
  if(rec.odInterest > 0) s += '<br><small>💳 마통 이자 ' + U.won(rec.odInterest) + ' 잔액 가산 (연 12% 일할 · 잔액 ' + U.won(rec.overdraft || 0) + ')</small>';
  if((rec.cardBill || 0) > 0) s += '<br><small>💳 카드 청구서 ' + U.won(rec.cardBill) + ' → 자동 출금 ' + U.won(rec.cardPaid || 0) + ((rec.cardUnpaid || 0) > 0 ? ' · 미납 ' + U.won(rec.cardUnpaid) + ' 이월 · 신용 −' + D.card.penalty : ' 완납') + '</small>';
  if((rec.autoLoanDue || 0) > 0) s += '<br><small>🚗 차 할부 ' + U.won(rec.autoLoanDue) + ' → 자동 출금 ' + U.won(rec.autoLoanPaid || 0) + (rec.autoLoanMiss ? ' · 연체 ' + (rec.autoLoanMissCount || 0) + '/' + D.vehicleLoan.repoMiss + ' (신용 −' + D.vehicleLoan.penalty + ')' : ((rec.autoLoanLeft || 0) > 0 ? ' · 남은 잔액 ' + U.won(rec.autoLoanLeft) : ' 완납')) + '</small>';
  if(rec.autoLoanRepo) s += '<br><small>🚗💥 차 할부 ' + D.vehicleLoan.repoMiss + '회 연체 — 차량 압류·회수 · 스쿠터로 복귀</small>';
  if((rec.nhiDue || 0) > 0) s += '<br><small>🏥 지역 건강보험료 ' + U.won(rec.nhiAmt) + ' → 자동 출금 ' + U.won(rec.nhiPaid || 0) + ((rec.nhiUnpaid || 0) > 0 ? ' · 미납 ' + U.won(rec.nhiUnpaid) + ' 이월 · 신용 −' + D.taxLife.nhi.penalty : ' 완납') + '</small>';
  if((rec.incomeTaxRefund || 0) > 0) s += '<br><small>💰 종합소득세 환급 +' + U.won(rec.incomeTaxRefund) + ' (산출세액 ' + U.won(rec.incomeTaxGross) + ' − 기납부 ' + U.won(rec.incomeTaxWithheld) + ')</small>';
  else if((rec.incomeTaxSettle || 0) > 0) s += '<br><small>🧾 종합소득세 ' + U.won(rec.incomeTaxSettle) + ' → 자동 출금 ' + U.won(rec.incomeTaxPaid || 0) + ((rec.incomeTaxUnpaid || 0) > 0 ? ' · 미납 ' + U.won(rec.incomeTaxUnpaid) + ' 이월 · 신용 −' + D.taxLife.incomeTax.penalty : ' 완납') + '</small>';
  if((rec.mortgageDue || 0) > 0) s += '<br><small>🏠 주담대 원리금 ' + U.won(rec.mortgageDue) + ' → 자동 출금 ' + U.won(rec.mortgagePaid || 0) + ' (원금 ' + U.won(rec.mortgagePrincipal || 0) + ' + 이자 ' + U.won(rec.mortgageInterest || 0) + ')' + (rec.mortgageMiss ? ' · 연체 ' + (rec.mortgageMissCount || 0) + '/' + D.mortgage.auctionMiss + ' (신용 −' + D.mortgage.penalty + ')' : ((rec.mortgageLeft || 0) > 0 ? ' · 남은 잔액 ' + U.won(rec.mortgageLeft) : ' 완납')) + '</small>';
  if(rec.mortgageAuction) s += '<br><small>🏠🔨 주담대 ' + D.mortgage.auctionMiss + '회 연체 — 경매 ' + U.won(rec.mortgageAuctionAmt || 0) + ' (시세 ' + Math.round(D.mortgage.auctionRate * 100) + '%) · 대출 상환 후 차액 ' + U.won(rec.mortgageAuctionCash || 0) + ' 지급 · ' + (rec.mortgageAuctionHome || '') + ' 상실</small>';
  if((rec.capTax || 0) > 0) s += '<br><small>🏠 양도소득세 ' + U.won(rec.capTax) + ' (매도 정산에서 차감 · 간이 22%)</small>';
  if((rec.propertyTaxDue || 0) > 0) s += '<br><small>🏠 재산세 ' + U.won(rec.propertyTaxDue) + ' → 자동 출금 ' + U.won(rec.propertyTaxPaid || 0) + ((rec.propertyTaxUnpaid || 0) > 0 ? ' · 미납 ' + U.won(rec.propertyTaxUnpaid) + ' 이월 · 신용 −' + D.propertyTax.penalty : ' 완납') + (rec.propertyTaxHomes ? ' · 자가 ' + rec.propertyTaxHomes + '채 과세표준 ' + U.won(rec.propertyTaxTaxable || 0) : '') + '</small>';
  if((rec.jeonseGuardFee || 0) > 0) s += '<br><small>🛡️ 전세보증보험 보증료 ' + U.won(rec.jeonseGuardFee) + (rec.jeonseGuardFeeLapsed ? ' · 현금 부족으로 효력 상실' : ' → 자동 출금 ' + U.won(rec.jeonseGuardFeePaid || 0) + ' 완납 · 보증 연장') + '</small>';
  if(rec.jeonseGuardProtected) s += '<br><small>🛡️ 전세보증보험 보전 — 역전세 위험에도 보증금 100% 보전 · 🧠 멘탈 방어' + (rec.jeonseGuardHome ? ' (' + rec.jeonseGuardHome + ')' : '') + '</small>';
  if((rec.jeonseGuardLoss || 0) > 0) s += '<br><small>⚠️ 역전세 보증금 미반환 ' + U.won(rec.jeonseGuardLoss) + ' 지연 · 🧠 멘탈 −' + (rec.jeonseGuardMental || D.jeonseGuard.mentalPenalty) + ' (보증보험 미가입)</small>';
  if(rec.jeonseGuardOwnerOccupy) s += '<br><small>🏠 집주인 실거주 통보 — 갱신 청구권 사용 완료 · ' + D.jeonseGuard.ownerOccupyBadge + (rec.jeonseGuardMoveOutDay ? ' · 이사 기한 Day ' + rec.jeonseGuardMoveOutDay + ' (D-' + D.jeonseGuard.moveOutDays + ') — 이사 비용 패키지 준비' : '') + '</small>';
  if((rec.moveCost || 0) > 0) s += '<br><small>🏠 이사 비용 ' + U.won(rec.moveCost) + ' (이사 패키지·중개보수 · 선불 결제 · 오늘 가계부)</small>';
  if(Array.isArray(rec.moveBooking)) for(const bk of rec.moveBooking){
    if(bk.kind === 'settle') s += '<br><small>🚚 이사 정산 · ' + bk.quoteName + ' ' + U.won(bk.quoteCost) + (bk.damage > 0 ? ' + 💥 파손 배상 ' + U.won(bk.damagePaid || 0) : '') + ' → ' + (bk.name || bk.homeId) + ' ' + bk.stageName + ' 입주' + (bk.downgraded ? ' (현금 부족 → 자동 변경)' : '') + ' · 📋 체크리스트 D+' + D.moveChecklist.deadlineDays + ' 오픈' + (bk.checklistDeadline ? ' (Day ' + bk.checklistDeadline + ' 마감)' : '') + ' · ' + (bk.joke || '') + '</small>';
    else if(bk.kind === 'cancel' || bk.kind === 'change') s += '<br><small>🚚 이사 예약 ' + (bk.kind === 'change' ? '변경' : '취소') + ' 위약금 ' + U.won(bk.cost) + ' (' + Math.round((bk.rate || 0) * 100) + '% · D-' + Math.max(0, bk.dLeft || 0) + ') · ' + (bk.joke || '') + '</small>';
    else if(bk.kind === 'failed') s += '<br><small>💸 이사 예약 무산 · ' + (bk.name || bk.homeId) + ' ' + bk.stageName + ' — 현금 부족 · 차감 0 · 위약금 0</small>';
  }
  if((rec.checklistCost || 0) > 0) s += '<br><small>📋 확정일자 인지대 ' + U.won(rec.checklistCost) + ' (선불 결제 · 우선변제권 확보 · 오늘 가계부)</small>';
  if(rec.moveChecklistMiss) s += '<br><small>⚠️ 입주 체크리스트 D+7 경과 — 대항력 미확보 경고 (예적금 🛡️ 카드의 📋 입주 체크리스트)</small>';
  if(Array.isArray(rec.mcDispute) && rec.mcDispute.length) s += '<br><small>📋 대항력 미확보 분쟁 페널티 — ' + rec.mcDispute.map(dp => (dp.kind === 'maturity' ? '🧠 멘탈 −' + dp.mental : '반환 대기 +' + dp.extraDays + '일 · 🧠 멘탈 −' + dp.mental)).join(' · ') + '</small>';
  if((rec.jeonsePendingRecovered || 0) > 0) s += '<br><small>⏳ 지연 보증금 회수 +' + U.won(rec.jeonsePendingRecovered) + ((rec.jeonsePendingRepaid || 0) > 0 ? ' → 🏦 전세대출 선순위 상환 ' + U.won(rec.jeonsePendingRepaid) : '') + ((rec.jeonsePendingJrRepaid || 0) > 0 ? ' → 🆘 구상권 자동 상환 ' + U.won(rec.jeonsePendingJrRepaid) + (rec.jeonsePendingJrCleared ? ' (🎉 전액 완납' + ((rec.jeonsePendingJrCredit || 0) > 0 ? ' · 💳 신용 +' + rec.jeonsePendingJrCredit : '') + ')' : ' · 남은 잔여 원금 ' + U.won(rec.jrLeft || 0)) : (((rec.jeonsePendingRepaid || 0) > 0) ? '' : ' 현금 입금')) + ((rec.jeonsePendingInterest || 0) > 0 ? ' · ⏳ 지연이자 +' + U.won(rec.jeonsePendingInterest) + ' (연 ' + (D.jeonseGuard.pendingInterestRate * 100).toFixed(1) + '% 일할 ' + (rec.jeonsePendingLateDays || D.jeonseGuard.pendingDays) + '일)' : '') + '</small>';
  if((rec.jeonseLoanInterest || 0) > 0) s += '<br><small>🏦 전세자금대출 이자 ' + U.won(rec.jeonseLoanInterest) + ' → 자동 출금 ' + U.won(rec.jeonseLoanPaid || 0) + (rec.jeonseLoanMiss ? ' · ⚠️ 연체 ' + (rec.jeonseLoanOverdue || 0) + '회 · 미납 연체 이자 +' + U.won(rec.jeonseLoanUnpaid || 0) + ' 누적 (신용 −' + D.jeonseLoan.penalty + ' · 🧠 멘탈 −' + (rec.jeonseLoanMental || D.jeonseLoan.delinqMental) + ' · 연체 가산 연 +' + (D.jeonseLoan.delinqPenalty * 100).toFixed(1) + '%p · 대환·추가 대출 제한' + ((rec.jeonseLoanDelinq || 0) >= D.jeonseLoan.delinqWarnCount ? ' · ⚠️ 대출 연체로 보증 갱신 위험' : '') + ') · ' + (rec.jeonseLoanJoke || '') : ((rec.jeonseLoanLeft || 0) > 0 ? ' · 남은 잔액 ' + U.won(rec.jeonseLoanLeft) : ' 완납')) + ((rec.jeonseLoanPenaltyInterest || 0) > 0 ? ' · 연체 가산 포함 ' + U.won(rec.jeonseLoanPenaltyInterest) : '') + ((rec.jeonseLoanUnpaid || 0) > 0 && !rec.jeonseLoanMiss ? ' · ⚠️ 미납 연체 이자 ' + U.won(rec.jeonseLoanUnpaid) + ' (' + (rec.jeonseLoanDelinq || 0) + '회) — 연체 이자 완납 필요' : '') + (rec.jeonseLoanRateChanged ? ' · 📈 변동금리 연 ' + ((rec.jeonseLoanRatePrev || 0) * 100).toFixed(1) + '% → ' + ((rec.jeonseLoanRate || 0) * 100).toFixed(1) + '%' : '') + '</small>';
  if(rec.jeonseLoanEodStarted) s += '<br><small>🚨 전세대출 연체 ' + (rec.jeonseLoanDelinq || D.jeonseLoan.eodCount) + '회 누적 — 기한이익상실 예고 (Day ' + (rec.jeonseLoanEodSetDay || 0) + ' · D-' + D.jeonseLoan.eodDays + ') — 예적금 🏦 카드에서 [연체 이자 일괄 완납] 또는 [긴급 분할상환 약정]으로 방어</small>';
  if(rec.jeonseLoanEod) s += '<br><small>🚨 기한이익상실(EOD) — 강제 퇴거 · 💳 신용 −' + (rec.jeonseLoanEodCredit || D.jeonseLoan.eodCreditPenalty) + ' · 🧠 멘탈 −' + (rec.jeonseLoanEodMental || D.jeonseLoan.eodMental) + ' · 🚫 전세보증보험 가입/갱신 거절 (Day ' + rec.jeonseLoanEodRefusedUntil + '까지) · 보증금에서 🏦 전세대출 선순위 상환' + (rec.jeonseLoanEodDowngrade ? ' → 💸 현금 부족 · ' + rec.jeonseLoanEodDowngrade + ' 안전 이동' : '') + ' · 영구 게임오버 없음' + (rec.jeonseLoanEodJoke ? ' · ' + rec.jeonseLoanEodJoke : '') + '</small>';
  if((rec.jlWorkoutPay || 0) > 0) s += '<br><small>🛠️ 긴급 분할상환 약정 계약금 ' + U.won(rec.jlWorkoutPay) + ' → 미납 연체 이자에 충당(비용 아님 · 이중 차감 0)</small>';
  if((rec.jrPaid || 0) > 0) s += '<br><small>🆘 구상권 분할 상환 ' + U.won(rec.jrPaid) + ' → 자동 출금(원금 ' + U.won(rec.jrPrincipal || 0) + ' + 이자 ' + U.won(rec.jrInterest || 0) + ') · 남은 잔여 원금 ' + U.won(rec.jrLeft || 0) + (rec.jrMiss ? ' · ⚠️ 구상권 지연 경고 · 💳 신용 −' + D.jeonseRecovery.missCredit : '') + (rec.jrCompleted ? ' · 🎉 전액 완납! 정상 종결' : '') + '</small>';
  if(rec.jrMiss && !(rec.jrPaid > 0)) s += '<br><small>🆘 구상권 분할 상환 지연 경고 — 납입 0 · 잔여 원금 ' + U.won(rec.jrLeft || 0) + ' · 💳 신용 −' + D.jeonseRecovery.missCredit + ' · 🧠 멘탈 −' + D.jeonseRecovery.missMental + ' · 언제든 조기 상환 가능</small>';
  if((rec.jrPrepay || 0) > 0) s += '<br><small>🆘 구상권 조기 상환 ' + U.won(rec.jrPrepay) + ' (원금 직접 상환 · 이미 결제 · 이중 차감 0)</small>';
  if((rec.jrRefundPay || 0) > 0) s += '<br><small>🆘 구상권 즉시 반환 자동 상환 ' + U.won(rec.jrRefundPay) + ' (' + (rec.jrRefundCount || 0) + '건 · 즉시 반환 보증금 잉여에서 · 이중 차감 0)' + ((rec.jrRefundCleared || 0) > 0 ? ' (🎉 전액 완납 ' + rec.jrRefundCleared + '건' + ((rec.jrRefundCredit || 0) > 0 ? ' · 💳 신용 +' + rec.jrRefundCredit : '') + ')' : ' · 남은 잔여 원금 ' + U.won(rec.jrLeft || 0)) + '</small>';
  if(rec.jeonseLoanEodResidual > 0) s += '<br><small>🆘 잔여 원금 ' + U.won(rec.jeonseLoanEodResidual) + ' → 기한이익상실 대위변제·구상권 분할 상환 이관</small>';
  if(rec.creditDelta || rec.creditWhy === 'delinquent') s += '<br><small>💳 신용점수 ' + (rec.creditDelta > 0 ? '+' : rec.creditDelta < 0 ? '−' : '±') + Math.abs(rec.creditDelta || 0) + ' → ' + rec.creditScore + '점'
    + (rec.creditWhy ? ' · ' + rec.creditWhy.split('+').map(k => ({delinquent:'현금 부족 연체', clean:'무연체·무마통 정상 정산', cardDelinquent:'카드 연체', cardClean:'무연체 30일 회복', autoDelinq:'차 할부 연체', nhiDelinq:'건강보험 미납', taxDelinq:'종합소득세 미납', mortgageDelinq:'주담대 연체', propDelinq:'재산세 미납', jeonseLoanDelinq:'전세자금대출 연체', jeonseLoanEod:'전세대출 기한이익상실', jeonseRecoveryMiss:'구상권 분할 상환 연체', jeonseRecoveryBonus:'구상권 성실 상환·완납 회복'}[k] || k)).join(' · ') : '') + '</small>';
  return s;
}
/* 배달 1건 완료 → 오늘 매출 항목별 누적 (total = 매출 합계) */
function ledgerOnDelivery(pay, sigPay, boxPay, tip, d, stars, total){
  const L = G.ledger; if(!L) return;
  const t = L.today;
  t.gross += total;
  t.base += pay.base; t.distPay += pay.distPay; t.longPay += pay.longPay; t.superPay += pay.superPay; t.cakePay += pay.cakePay;
  t.zonePay = (t.zonePay || 0) + (pay.zonePay || 0);   // v21 — 구역 단가 보정
  t.signalPay += sigPay; t.boxPay += boxPay;
  t.weatherPay += pay.weatherPay; t.peakPay += pay.peakPay; t.tipPay += tip;
  t.deliveries++;
  if(pay.rain) t.rainDeliveries++;
  if(pay.peak) t.peakDeliveries++;
  if(d.late) t.late++;
  // 🧾 v100 — t.violations(오늘 신호위반)는 redLightViolation()에서 위반 즉시 +1 실시간 반영 · 여기서 다시 더하지 않음(중복 계상 0)
  t.starSum += stars; t.starN++;
}
/* 📺 광고 보상 2배 — 매출 합계에는 더하되 항목별 합산과 구분해 adBonus로 따로 기록 */
function ledgerOnAdBonus(bonus){
  const L = G.ledger; if(!L || !(bonus > 0)) return;
  L.today.gross += bonus; L.today.adBonus += bonus;
}
/* 실제 식사 지출(카페·식당 도크 · 식당 메뉴 · 착석 주문 · 팝콘) → 오늘 식비 누적 (정산 때는 부족분만 추가 차감) */
function ledgerAddFood(amt){
  if(!G.ledger || !(amt > 0)) return;
  G.ledger.today.food += amt;
  G.ledger.today.foodPaid = (G.ledger.today.foodPaid || 0) + amt;   // v20 — 실제 현금 결제분(정산 때 이중 차감 금지)
}
/* 주행 거리 · 기름값 실시간 누적 (게임 m × 0.25km × 탈것별 원/km) */
function ledgerAddKm(dt){
  const L = G.ledger; if(!L || !G.started || G.fading) return;
  const distM = Math.abs(G.speed || 0) * dt;
  if(distM <= 0) return;
  const kind = vehKind(activeVehId());
  const km = distM * D.ledger.kmPerM;
  const rate = (D.ledger.fuelPerKm[kind] != null ? D.ledger.fuelPerKm[kind] : D.ledger.fuelPerKm.scooter) * newsFx().fuelMul;
  L.today.kmRaw += km;
  L.today.fuelRaw += km * rate;
  fuelBurn(km);                                                                // ⛽ v20 연료 게이지 소모
  if(G.life) G.life.cond = clamp(G.life.cond - km * D.vehicleUpkeep.condPerKm, 0, 100);   // 🔧 v20 정비 상태 마모
}
/* 🙏 고객 팁 — 기본 12% + 폭우 +18%p + 신호준수 +5%p · 2,000/3,000 · 90m↑ ×1.5 · 지연 0 · v21 구역 팁 성향 tipMul */
function rollTip(d, sigOk, rain){
  const T = D.ledger.tip;
  if(d.late) return 0;
  const zn = D.zoneById[(d.store && d.store.zone) || ''];
  const tipMul = (zn && zn.tipMul) || 1;                                                  // 강남 1.20 · 명동·이태원 1.15 · 신림 0.80 …
  let ch = (T.baseChance + (rain ? T.rainChance : 0) + (sigOk ? T.signalChance : 0)) * tipMul;
  ch += (((G.life ? G.life.rep : D.life.startRep) - D.life.startRep) * D.life.repTipK);   // 🎭 v19 평판 → 팁 확률 (100 → +4%p · 0 → −6%p)
  ch = clamp(ch, 0, 1);
  if(Math.random() >= ch) return 0;
  let amt = rain ? T.rain : T.normal;
  if(d.dist >= 90) amt = Math.round(amt * T.longMul / 100) * 100;
  return amt;
}
/* ⭐ 고객 리뷰 별점 (배달 1건) — HUD 별점(5 − 위반×0.1)과 별개 지표 */
function reviewStars(d){
  const R = D.ledger.review;
  const s = R.base + (d.violations || 0) * R.perViolation + (d.late ? R.late : 0);
  return Math.round(clamp(s, R.min, R.base) * 10) / 10;
}
/* 오늘의 한 줄 — 담담한 사실 + 힐링 마무리 (비하·과장·보장 표현 금지) */
function ledgerLine(tot, t){
  if((t.deliveries || 0) === 0){
    if((t.gross || 0) > 0 && tot.net < 0) return '쉬어 가는 날. 세상에 공짜 방은 없으니 내일은 달려야지.';
    return '오늘은 배달 0건. 그래도 밥값과 관리비는 어김없이 나갔다. 내일은 피크에 올인해 보자.';
  }
  if(tot.net < 0) return '일했는데 마이너스라니. 그래도 오늘도 달렸다. 내일은 폭우 할증을 노려 볼까.';
  if((t.rainDeliveries || 0) >= 1 && ((t.late || 0) + (t.cancelled || 0)) >= 1) return '빗길은 늦다. 늦으면 별점이 깎인다. 다음엔 우산보다 속도다 — 안전하게.';
  if((t.rainDeliveries || 0) >= 1) return '비 오는 밤엔 단가도 오르고 발도 미끄러진다. 오늘은 그래도 흑자.';
  if((t.peakDeliveries || 0) >= 3) return '저녁 6시, 도시가 가장 배고픈 시간. 단가도 같이 올랐다.';
  if(tot.housingId === 'goshiwon' || tot.housingId === 'none') return '3.4평에도 관리비는 나간다. 그래도 돌아갈 내 방이 있다.';
  return '오늘도 12시 넘어 퇴근. 수고했어요, 라이더.';
}
/* 공용 최고속도 — updateDrive · updateFlight · updateSpeedo가 같은 식을 쓴다 (빗길 계수는 호출부에서) */
function driveMaxSpeed(V){
  const kind = (V && V.kind) || 'scooter';
  const baseMax = kind === 'scooter' ? D.scooterLevels[Math.max(0, (G.scooterLv || 1) - 1)].max : ((V && V.max) || 14);
  let maxS = baseMax * (G.buffs.cine > 0 ? 1.10 : 1) * (G.buffs.rest > 0 ? 1.05 : 1);
  if(G.hunger <= 0) maxS *= 0.85;
  if(G.energy <= 0) maxS *= 0.9;
  if(G.life && G.life.mental <= D.life.lowMental) maxS *= D.life.lowSpeedMul;   // 🎭 v19 멘탈 ≤ 20 → 최고속도 −3%
  if(kind !== 'heli' && fuelPct(kind) <= 0) maxS *= D.fuel.dryMul;              // ⛽ v20 연료 0 → 최고속도 ×0.45
  if(G.life && G.life.cond <= D.vehicleUpkeep.lowCond) maxS *= D.vehicleUpkeep.lowMul;   // 🔧 v20 정비 ≤ 10% → ×0.90
  return maxS;
}
/* 📊 v73 구상권 주간 상환 영수증 합계 — 최근 7일(오늘 포함) 수동 조기 · 자동 월납 · 회수/즉시반환 자동을 1줄 요약.
   원천 ① sr3d.housing.recovery.history(결제 1건당 1회 기록 · 수동 manual / 자동 auto / 회수·즉시반환 recovery)를 day 창으로 합산 — 이중 집계 0.
   원천 ② 구버전 세이브(내역 없음)는 가계부 일별 기록(jrPrepay · jrPrincipal · jrRefundPay · jeonsePendingJrRepaid + 오늘 jrPrepay/jrRefundPay)으로 폴백. */
function jrWeeklyWindow(){ return {from:Math.max(0, Math.round(G.day) - 6), to:Math.round(G.day)}; }
function jrWeeklySummary(){
  const win = jrWeeklyWindow(), from = win.from, to = win.to;
  const R = G.jeonseRecovery || null, hist = (R && Array.isArray(R.history)) ? R.history : [];
  const out = {from:from, to:to, total:0, count:0, manual:0, auto:0, recovery:0, src:'history'};
  let anyHist = false;
  for(const e of hist){
    if(!e) continue;
    const amt = Math.max(0, Math.round(Number(e.amt) || 0)); if(!(amt > 0)) continue;
    anyHist = true;
    const d = Math.max(0, Math.round(Number(e.day) || 0));
    if(d < from || d > to) continue;
    const k = (e.kind === 'auto' || e.kind === 'recovery') ? e.kind : 'manual';
    out[k] += amt; out.total += amt; out.count++;
  }
  if(!anyHist){                                        // 구버전 세이브 폴백 — 가계부 일별 기록(이미 정산된 6일 + 오늘)
    out.src = 'ledger';
    const L = G.ledger || null;
    const recs = (L && Array.isArray(L.history)) ? L.history.slice(-6) : [];
    for(const r of recs){
      if(!r) continue;
      const d = Math.round(Number(r.day) || 0);
      if(d < from || d > to) continue;
      out.manual += Math.max(0, Math.round(Number(r.jrPrepay) || 0));
      out.auto += Math.max(0, Math.round(Number(r.jrPrincipal) || 0));
      out.recovery += Math.max(0, Math.round(Number(r.jrRefundPay) || 0)) + Math.max(0, Math.round(Number(r.jeonsePendingJrRepaid) || 0));
    }
    const t = (L && L.today) || null;
    if(t){
      out.manual += Math.max(0, Math.round(Number(t.jrPrepay) || 0));
      out.recovery += Math.max(0, Math.round(Number(t.jrRefundPay) || 0));
    }
    out.total = out.manual + out.auto + out.recovery;
  }
  return out;
}
/* 📊 v73 가계부 주간 영수증 요약(최근 7일 = 정산 6일 + 오늘) — 매출·비용·순수익·배달·별점 + 구상권 상환 합계 */
function weeklySummary(){
  const L = G.ledger; if(!L) return null;
  const t = L.today || ledgerBlankToday(), tot = ledgerTotals(t);
  const todayRec = {day:G.day, gross:tot.gross, cost:tot.cost, net:tot.net, deliveries:t.deliveries || 0, rainDeliveries:t.rainDeliveries || 0,
    stars: t.starN ? +(t.starSum / t.starN).toFixed(1) : null, starN: t.starN || 0};
  const arr = (Array.isArray(L.history) ? L.history.slice(-6) : []).concat([todayRec]);
  const gross = arr.reduce((a, d) => a + (d.gross || 0), 0), cost = arr.reduce((a, d) => a + (d.cost || 0), 0), net = arr.reduce((a, d) => a + (d.net || 0), 0);
  const deliveries = arr.reduce((a, d) => a + (d.deliveries || 0), 0), rainDeliveries = arr.reduce((a, d) => a + (d.rainDeliveries || 0), 0);
  const starNum = arr.reduce((a, d) => a + ((d.stars || 0) * (d.starN || 0)), 0), starN = arr.reduce((a, d) => a + (d.starN || 0), 0);
  return {days:arr.length, fromDay:arr[0].day, toDay:G.day, gross:gross, cost:cost, net:net, deliveries:deliveries, rainDeliveries:rainDeliveries,
    starN:starN, stars: starN > 0 ? +(starNum / starN).toFixed(1) : null, jr:jrWeeklySummary()};
}
/* 🧾 v104 — 가계부 상단 KPI·비교 서브 힌트·안전운전 요약 단일 계산 헬퍼(openLedger · refreshLedgerKpi 공용 · DOM 무관 순수 계산 · 중복 0) */
function ledgerKpiInfo(t, tot){
  // 📈 v101 — 가계부 상단 1줄 3칸 KPI(배달 · 순수익 · 신호위반 · 실제 오늘 값만)
  const kDel = Math.max(0, Math.floor(Number(t.deliveries) || 0));
  const kNet = Math.round(Number(tot.net) || 0);
  const kVio = Math.max(0, Math.floor(Number(t.violations) || 0));
  const kAria = '오늘 요약 · 배달 ' + kDel + '건 · 순수익 ' + wonS(kNet) + ' · 신호위반 ' + kVio + '회';
  return {kDel:kDel, kNet:kNet, kVio:kVio, kAria:kAria,
    cells:[{key:'del', label:'배달', txt:kDel + '건', tone:(kDel > 0 ? '' : 'zero')},
      {key:'net', label:'순수익', txt:wonS(kNet), tone:(kNet < 0 ? 'warn' : (kNet === 0 ? 'zero' : ''))},
      {key:'vio', label:'신호위반', txt:kVio + '회', tone:(kVio > 0 ? 'warn' : 'zero')}]};
}
function ledgerKpiStripHtml(k){
  let h = '<div class="lg-kpi-strip" data-lg-kpi-strip="1" role="region" aria-label="' + wrEsc(k.kAria) + '" title="' + wrEsc(k.kAria) + '">';
  for(const c of k.cells){
    h += '<span class="lg-kpi" data-lg-kpi="' + c.key + '"' + (c.tone === 'warn' ? ' data-kpi-warn="1"' : (c.tone === 'zero' ? ' data-kpi-zero="1"' : '')) + '><span class="lg-kpi-l">' + c.label + '</span> <b data-lg-kpi-txt="' + c.key + '">' + c.txt + '</b></span>';
  }
  return h + '</div>';
}
/* 📉 v102 — 어제 정산 대비 순수익 증감 1줄 서브 힌트 계산(비버튼 · history 마지막 스냅샷 net vs 오늘 kNet)
   📅 v103 — 비교 기준일 정확도: prev.day === day-1 이면 '어제', 건너뛴 스냅샷이면 'Day N', day 없으면 '지난 정산' 폴백 */
function ledgerDeltaInfo(kNet, hist, day){
  const dHist = Array.isArray(hist) ? hist : [];
  const dPrev = dHist.length ? dHist[dHist.length - 1] : null;
  let dDir = 'none', dDelta = 0, dTxt = '첫날 기록 · 배달 완료 시 실시간 반영', dAria = '첫날 기록 · 어제 정산 기록 없음';
  let dRefDay = '', dRefMode = 'none';
  if(dPrev){
    const dPrevNet = Math.round(Number(dPrev.net) || 0);
    const dPrevDay = Number(dPrev.day);
    const dHasDay = isFinite(dPrevDay) && dPrevDay > 0 && Math.floor(dPrevDay) === dPrevDay;
    const dIsYday = dHasDay && dPrevDay === day - 1;
    dRefMode = dIsYday ? 'yesterday' : (dHasDay ? 'day' : 'prev');
    if(dHasDay) dRefDay = String(dPrevDay);
    const dRef = dIsYday ? '어제' : (dHasDay ? 'Day ' + dPrevDay : '지난 정산');
    const dRefAria = dIsYday ? '어제(Day ' + dPrevDay + ') 정산 ' : (dHasDay ? 'Day ' + dPrevDay + ' 정산 ' : '지난 정산 ');
    dDelta = kNet - dPrevNet;
    if(dDelta > 0){ dDir = 'up'; dTxt = dRef + ' 대비 ▲ +' + U.won(dDelta); }
    else if(dDelta < 0){ dDir = 'down'; dTxt = dRef + ' 대비 ▼ −' + U.won(-dDelta); }
    else { dDir = 'flat'; dTxt = dRef + (dIsYday ? '와 동일 · ₩0' : '과 동일 · ₩0'); }
    dAria = '비교 기준: ' + dRefAria + wonS(dPrevNet) + ' → 오늘 순수익 ' + wonS(kNet) + ' · ' + (dDelta > 0 ? '+' + U.won(dDelta) : (dDelta < 0 ? '−' + U.won(-dDelta) : '₩0'));
  }
  return {delta:dDelta, dir:dDir, txt:dTxt, aria:dAria, refDay:dRefDay, refMode:dRefMode};
}
function ledgerSubHtml(d){
  return '<div class="lg-kpi-sub" data-lg-kpi-sub="1" data-lg-delta="' + d.delta + '" data-lg-delta-dir="' + d.dir + '" data-lg-ref-day="' + d.refDay + '" data-lg-ref-mode="' + d.refMode + '" role="note" aria-label="' + wrEsc(d.aria) + '" title="' + wrEsc(d.aria) + '">' + d.txt + '</div>';
}
/* 🛵 v123/v124 — 오늘 '건당 실수령' 현실 체크 1줄: deliveries > 0 이면 per = Math.round(net / deliveries) + 매출 > 0 이면 건당 단가(perGross) 병기 · 0건은 나누기 방어
   · 배달 0건인데 벌금/사고 처리비/주유/정비(선불)가 있으면 dir 'penalty' 경고 1줄(🚨 배달 0건 · 벌금/사고 처리비/주유/정비/병기 라벨 −₩X 합계) · 0건·0원은 on:false 미노출
   · dir up(민트)/down(살몬)/zero/penalty(살몬) — 마이너스면 '뛴 만큼 손해' 꼬리말 · DOM 무관 순수 헬퍼(openLedger · refreshLedgerKpi · refreshLedgerUpkeep 공용 · 출력 단일 소스) */
function ledgerPerDelInfo(t, tot){
  const pDel = Math.max(0, Math.floor(Number(t && t.deliveries) || 0));
  const pNet = Math.round(Number(tot && tot.net) || 0);
  const pGross = Math.round(Number(tot && tot.gross) || 0);
  if(pDel <= 0){
    const pF = Math.max(0, Math.round(Number(tot && tot.fines) || 0)), pA = Math.max(0, Math.round(Number(tot && tot.accidentFines) || 0));
    const pFu = Math.max(0, Math.round(Number(tot && tot.fuelPaid) || 0)), pR = Math.max(0, Math.round(Number(tot && tot.repairPaid) || 0));
    const pPen = pF + pA + pFu + pR;
    if(pPen <= 0) return {on:false, del:0, net:pNet, per:0, gross:0, perGross:0, dir:'none', txt:'', aria:''};
    const pSegs = [];
    if(pF > 0) pSegs.push(['벌금', '신호위반 벌금', pF]);
    if(pA > 0) pSegs.push(['사고', '접촉사고 처리비', pA]);
    if(pFu > 0) pSegs.push(['주유', '주유', pFu]);
    if(pR > 0) pSegs.push(['정비', '정비', pR]);
    const pOne = pSegs.length === 1;
    const pLbl = pOne ? (pSegs[0][0] === '사고' ? '사고 처리비' : pSegs[0][0]) : pSegs.map(x => x[0]).join('·');
    const pAriaAmt = pOne ? (pSegs[0][1] + ' −' + U.won(pSegs[0][2])) : (pLbl + ' −' + U.won(pPen) + ' (' + pSegs.map(x => x[1] + ' ' + U.won(x[2])).join(' · ') + ')');
    const txt = '🚨 배달 0건 · ' + pLbl + ' −' + U.won(pPen);
    const aria = '오늘 배달 0건 · ' + pAriaAmt + ' · 배달 없이 나간 돈';
    // 🛵 v125 — 2개 이상 항목이면 항목별 미니 내역(주유 ₩7,680 · 정비 ₩16,000)을 compact 2번째 줄로 분해 표시(1개 단독은 기존 1줄 유지 · aria 는 괄호 내역 그대로)
    const pSub = (pSegs.length >= 2) ? pSegs.map(x => x[0] + ' ' + U.won(x[2])).join(' · ') : '';
    return {on:true, del:0, net:pNet, per:0, gross:0, perGross:0, penalty:pPen, dir:'penalty', txt:txt, aria:aria, hasSub:(pSub !== ''), subTxt:pSub, subN:(pSub ? pSegs.length : 0)};
  }
  const per = Math.round(pNet / pDel);
  const perGross = (pGross > 0) ? Math.round(pGross / pDel) : 0;
  const dir = (per > 0) ? 'up' : (per < 0 ? 'down' : 'zero');
  const amtTxt = (per > 0) ? '+' + U.won(per) : (per < 0 ? '−' + U.won(-per) : '₩0');
  const txt = '🛵 건당 실수령 ' + amtTxt + (perGross > 0 ? ' (단가 ' + U.won(perGross) + ')' : '') + (per < 0 ? ' · 뛴 만큼 손해' : '');
  const aria = '오늘 배달 ' + pDel + '건 · 순수익 ' + wonS(pNet) + ' 기준 건당 실수령 ' + (per > 0 ? '+' : '') + wonS(per) + (perGross > 0 ? ' · 건당 매출 단가 ' + U.won(perGross) : '') + (per < 0 ? ' · 배달 뛰었는데 오히려 손해' : '');
  return {on:true, del:pDel, net:pNet, per:per, gross:pGross, perGross:perGross, dir:dir, txt:txt, aria:aria};
}
function ledgerPerDelHtml(p){
  if(!p || !p.on) return '';
  return '<div data-lg-per-del="1" data-lg-per-dir="' + p.dir + '" data-lg-per="' + p.per + '" data-lg-per-n="' + p.del + '" data-lg-per-gross="' + p.perGross + '" role="note" aria-label="' + wrEsc(p.aria) + '" title="' + wrEsc(p.aria) + '">' + p.txt + '</div>' + ledgerPerDelSubHtml(p);
}
/* 🛵 v125 — 배달 0건 선불 경고의 항목별 미니 내역(2번째 줄 · 2개 이상 항목일 때만 · class 없는 리프 span + aria-hidden → 바로 위 정보 줄의 aria-label 괄호 내역으로 이미 낭독) */
function ledgerPerDelSubHtml(p){
  if(!p || !p.on || !p.hasSub || !p.subTxt) return '';
  return '<span data-lg-per-del-sub="1" data-lg-per-del-sub-n="' + (p.subN || 0) + '" aria-hidden="true">' + p.subTxt + '</span>';
}
/* 🛡️ v99 — 📊 오늘의 장부 안전운전 요약: 연속 보너스 합계 행(0원도 표시) + 연속·최고·오늘 신호위반 1줄 메타 계산·마크업(기존 safePay 행 흡수 · 중복 0) */
function ledgerSafeInfo(t){
  const spPay = Math.max(0, Math.round(Number(t.safePay) || 0));
  const spCur = safeStreakNow(), spBest = safeBestNow(), spVio = Math.max(0, Math.floor(Number(t.violations) || 0));
  const spAria = '안전운전 ' + spCur + '연속 · 최고 ' + spBest + '연속 · 오늘 신호위반 ' + spVio + '회 · 오늘 보너스 ' + U.won(spPay);
  return {pay:spPay, cur:spCur, best:spBest, vio:spVio, aria:spAria, payTxt:(spPay > 0 ? '+' : '') + U.won(spPay)};
}
function ledgerSafeRowHtml(s){
  return '<div class="lg-row sub lg-safe-row' + (s.pay > 0 ? '' : ' zero') + '" data-safe-sum="1" data-safe-pay="' + s.pay + '" data-safe-streak="' + s.cur + '" data-safe-best="' + s.best + '" data-safe-vio="' + s.vio + '"><span>🛡️ 안전운전 연속 보너스</span><b data-safe-pay-txt="1">' + s.payTxt + '</b></div>';
}
function ledgerSafeMetaHtml(s){
  return '<div class="lg-safe-meta" data-safe-meta="1"' + (s.cur > 0 ? '' : ' data-safe-zero="1"') + ' role="status" aria-label="' + wrEsc(s.aria) + '" title="' + wrEsc(s.aria) + '">'
    + '<span class="lg-safe-seg" data-safe-seg="cur"' + (s.cur > 0 ? '' : ' data-zero="1"') + '><span aria-hidden="true">🛡️</span> <b data-safe-cur-txt="1">' + s.cur + '</b>연속<span class="lg-safe-dot" aria-hidden="true"> · </span></span>'
    + '<span class="lg-safe-seg" data-safe-seg="best"' + (s.best > 0 ? '' : ' data-zero="1"') + '><span aria-hidden="true">🏆</span> 최고 <b data-safe-best-txt="1">' + s.best + '</b>연속<span class="lg-safe-dot" aria-hidden="true"> · </span></span>'
    + '<span class="lg-safe-seg" data-safe-seg="vio"' + (s.vio > 0 ? ' data-vio-warn="1"' : ' data-zero="1"') + '><span aria-hidden="true">🚨</span> 오늘 신호위반 <b data-safe-vio-txt="1">' + s.vio + '</b>회</span>'
    + '</div>';
}
/* 🛵 v124 — 건당 실수령/배달 0건 경고 1줄 in-place 동기화(등장: 델타 서브 뒤 insertAdjacentHTML · 갱신·penalty↔up|down|zero 전환: 텍스트/속성만 · 소멸: remove · 전체 재렌더 0 · refreshLedgerKpi · refreshLedgerUpkeep 공용 단일 소스) */
function ledgerPerDelSync(body, pd){
  if(!body) return false;
  const setAttr = (el, name, val) => { const v = String(val); if(el.getAttribute(name) !== v) el.setAttribute(name, v); };
  const setTxt = (el, val) => { if(el.textContent !== val) el.textContent = val; };
  let pdEl = body.querySelector('[data-lg-per-del="1"]');
  let subEl = body.querySelector('[data-lg-per-del-sub="1"]');
  if(pd && pd.on){
    if(pdEl){
      setAttr(pdEl, 'data-lg-per-dir', pd.dir); setAttr(pdEl, 'data-lg-per', pd.per); setAttr(pdEl, 'data-lg-per-n', pd.del); setAttr(pdEl, 'data-lg-per-gross', pd.perGross);
      setAttr(pdEl, 'aria-label', pd.aria); setAttr(pdEl, 'title', pd.aria); setTxt(pdEl, pd.txt);
    } else {
      const sub = body.querySelector('[data-lg-kpi-sub="1"]');
      if(sub) sub.insertAdjacentHTML('afterend', ledgerPerDelHtml(pd));
      pdEl = body.querySelector('[data-lg-per-del="1"]'); subEl = body.querySelector('[data-lg-per-del-sub="1"]');
    }
    // 🛵 v125 — 2개 이상 항목 penalty 의 항목별 미니 내역 2번째 줄: 등장(바로 뒤 삽입) · 갱신(텍스트/속성만) · 1개로 줄면 제거(노드 교체 0)
    if(pd.hasSub && pd.subTxt){
      if(subEl){ setAttr(subEl, 'data-lg-per-del-sub-n', pd.subN || 0); setTxt(subEl, pd.subTxt); }
      else if(pdEl) pdEl.insertAdjacentHTML('afterend', ledgerPerDelSubHtml(pd));
    } else if(subEl){ subEl.remove(); }
  } else {
    if(pdEl) pdEl.remove();
    if(subEl) subEl.remove();
  }
  return true;
}
/* 🔄 v104 — 가계부 시트가 열려 있을 때만 KPI 3칸 · 서브 힌트 · 안전운전 요약을 in-place 갱신(전체 재렌더 0 · 스크롤 보존 · 닫혀 있으면 첫 줄 return) */
function refreshLedgerKpi(){
  if(!G.ledger || G.sheetId !== 'ledger' || !baseSheetOpen()) return false;
  const body = $('sheetBody'); if(!body) return false;
  const strip = body.querySelector('.lg-kpi-strip[data-lg-kpi-strip="1"]'); if(!strip) return false;
  const t = G.ledger.today, tot = ledgerTotals(t), k = ledgerKpiInfo(t, tot), d = ledgerDeltaInfo(k.kNet, G.ledger.history, G.day), s = ledgerSafeInfo(t), pd = ledgerPerDelInfo(t, tot);
  const setAttr = (el, name, val) => { if(!el) return; const v = String(val); if(el.getAttribute(name) !== v) el.setAttribute(name, v); };
  const setFlag = (el, name, on) => { if(!el) return; if(on){ if(el.getAttribute(name) !== '1') el.setAttribute(name, '1'); } else if(el.hasAttribute(name)) el.removeAttribute(name); };
  const setTxt = (el, val) => { if(el && el.textContent !== val) el.textContent = val; };
  setAttr(strip, 'aria-label', k.kAria); setAttr(strip, 'title', k.kAria);
  for(const c of k.cells){
    const cell = strip.querySelector('[data-lg-kpi="' + c.key + '"]'); if(!cell) continue;
    setFlag(cell, 'data-kpi-warn', c.tone === 'warn'); setFlag(cell, 'data-kpi-zero', c.tone === 'zero');
    setTxt(cell.querySelector('[data-lg-kpi-txt]'), c.txt);
  }
  const sub = body.querySelector('[data-lg-kpi-sub="1"]');
  if(sub){
    setAttr(sub, 'data-lg-delta', d.delta); setAttr(sub, 'data-lg-delta-dir', d.dir); setAttr(sub, 'data-lg-ref-day', d.refDay); setAttr(sub, 'data-lg-ref-mode', d.refMode);
    setAttr(sub, 'aria-label', d.aria); setAttr(sub, 'title', d.aria); setTxt(sub, d.txt);
  }
  // 🛵 v124 — 오늘 건당 실수령/배달 0건 경고 1줄 in-place 동기화(공용 헬퍼 · refreshLedgerUpkeep 과 단일 소스 · 등장/갱신/penalty↔up|down|zero 전환/소멸 노드 교체 0 · 전체 재렌더 0)
  ledgerPerDelSync(body, pd);
  const row = body.querySelector('.lg-safe-row[data-safe-sum="1"]');
  if(row){
    const cls = 'lg-row sub lg-safe-row' + (s.pay > 0 ? '' : ' zero'); if(row.className !== cls) row.className = cls;
    setAttr(row, 'data-safe-pay', s.pay); setAttr(row, 'data-safe-streak', s.cur); setAttr(row, 'data-safe-best', s.best); setAttr(row, 'data-safe-vio', s.vio);
    setTxt(row.querySelector('[data-safe-pay-txt="1"]'), s.payTxt);
  }
  const meta = body.querySelector('.lg-safe-meta[data-safe-meta="1"]');
  if(meta){
    setFlag(meta, 'data-safe-zero', s.cur <= 0); setAttr(meta, 'aria-label', s.aria); setAttr(meta, 'title', s.aria);
    const segCur = meta.querySelector('[data-safe-seg="cur"]'), segBest = meta.querySelector('[data-safe-seg="best"]'), segVio = meta.querySelector('[data-safe-seg="vio"]');
    setFlag(segCur, 'data-zero', s.cur <= 0); setTxt(segCur && segCur.querySelector('[data-safe-cur-txt="1"]'), String(s.cur));
    setFlag(segBest, 'data-zero', s.best <= 0); setTxt(segBest && segBest.querySelector('[data-safe-best-txt="1"]'), String(s.best));
    setFlag(segVio, 'data-vio-warn', s.vio > 0); setFlag(segVio, 'data-zero', s.vio <= 0); setTxt(segVio && segVio.querySelector('[data-safe-vio-txt="1"]'), String(s.vio));
  }
  return true;
}
/* ⛽🔧 v107 — '이미 결제한 선불' 파츠 계산·마크업 단일 헬퍼(openLedger · refreshLedgerUpkeep 공용 · 중복 0 · 출력 v106 과 byte-identical) */
function ledgerPrepaidInfo(tot){
  const pp = [];
  if(tot.foodPaid > 0) pp.push('🍚 식사 ' + U.won(tot.foodPaid));
  if(tot.fuelPaid > 0) pp.push('⛽ 주유 ' + U.won(tot.fuelPaid));
  if(tot.repairPaid > 0) pp.push('🔧 정비 ' + U.won(tot.repairPaid));
  if(tot.eventPay > 0) pp.push('🎭 이벤트 ' + U.won(tot.eventPay));
  if(tot.withheld > 0) pp.push('💰 원천징수 ' + U.won(tot.withheld));
  if(tot.capTax > 0) pp.push('🏠 양도소득세 ' + U.won(tot.capTax));
  if(tot.refiFee > 0) pp.push('🏦 대환 수수료 ' + U.won(tot.refiFee));
  if(tot.moveCost > 0) pp.push('🏠 이사 ' + U.won(tot.moveCost));
  if(tot.checklistCost > 0) pp.push('📋 확정일자 ' + U.won(tot.checklistCost));
  if(tot.jlDelinqPay > 0) pp.push('🏦 연체이자 ' + U.won(tot.jlDelinqPay));
  if(tot.fines > 0) pp.push('🚨 신호위반 벌금 ' + U.won(tot.fines));
  if(tot.accidentFines > 0) pp.push('💥 접촉사고 처리비 ' + U.won(tot.accidentFines));
  return {on: tot.prepaid > 0, prepaid: tot.prepaid, parts: pp.join(' · ')};
}
function ledgerPrepaidHtml(tot){
  const pi = ledgerPrepaidInfo(tot); if(!pi.on) return '';
  return '<div class="lg-prepaid"><div class="lg-pp-top"><span>이미 결제한 선불 (정산 때 다시 차감 안 함)</span><b>−' + U.won(pi.prepaid) + '</b></div>'
    + '<div class="lg-pp-parts">' + pi.parts + '</div></div>';
}
/* ⛽🔧 v107 — 가계부 시트가 열려 있을 때 주유·정비 성공 직후 실제로 바뀌는 부분만 in-place 갱신(전체 재렌더 0 · innerHTML 0 · 노드 동일 · 스크롤 보존 · 닫혀 있으면 첫 줄 return)
   → 히어로 '현금 잔액' · 유지비 상태 줄 '⛽ 연료 % · 🔧 정비 %' · '이미 결제한 선불' 박스(나타남/갱신) · '정산 때 현금으로 나갈 돈'(cashDue). 순수익·증감은 선불 회계라 불변(refreshLedgerKpi 가 정합 유지). */
function refreshLedgerUpkeep(){
  if(!G.ledger || G.sheetId !== 'ledger' || !baseSheetOpen()) return false;
  const body = $('sheetBody'); if(!body) return false;
  if(!body.querySelector('.lg-kpi-strip[data-lg-kpi-strip="1"]')) return false;
  const t = G.ledger.today, tot = ledgerTotals(t);
  const setTxt = (el, val) => { if(el && el.textContent !== val) el.textContent = val; };
  setTxt(body.querySelector('.lg-hero .lh-sub b'), U.won(G.cash));               // 현금 잔액(첫 b) — 오늘 순수익 b 는 불변
  const kind = vehKind(activeVehId()), LV = G.life || lifeDefaults();
  const st = body.querySelector('.lg-st-line');
  if(st){
    const bs = st.querySelectorAll('b');
    if(bs[0] && kind !== 'heli') setTxt(bs[0], Math.round(fuelPct(kind)) + '%');
    if(bs[1]) setTxt(bs[1], Math.round(LV.cond) + '%');
  }
  const ppEl = body.querySelector('.lg-prepaid');
  if(tot.prepaid > 0){
    const pi = ledgerPrepaidInfo(tot);
    if(ppEl){
      setTxt(ppEl.querySelector('.lg-pp-top b'), '−' + U.won(pi.prepaid));
      setTxt(ppEl.querySelector('.lg-pp-parts'), pi.parts);
    } else {
      const hn = Array.from(body.querySelectorAll('.lg-hnote')).find(x => (x.textContent || '').indexOf('주유·🔧 정비는 결제할 때') >= 0);
      if(hn) hn.insertAdjacentHTML('beforebegin', ledgerPrepaidHtml(tot));
    }
  } else if(ppEl){ ppEl.remove(); }
  setTxt(body.querySelector('.lg-cashdue b'), U.won(tot.cashDue));
  // 💸 v118 — 접힌 오늘 영수증 헤더 미니 칩(cashDue > 0 일 때만) — 주유·정비 선불로 cashDue 가 바뀔 때 in-place 등장/갱신/소멸(토글 노드·포커스 보존 · 전체 재렌더 0)
  const tgDue = body.querySelector('[data-lg-today-toggle]');
  if(tgDue){
    const dueEl = tgDue.querySelector('[data-lg-td-due]');
    if(tot.cashDue > 0){
      if(dueEl) setTxt(dueEl.querySelector('b'), U.won(tot.cashDue));
      else { const trEl = tgDue.querySelector('.lg-td-r'); if(trEl) trEl.insertAdjacentHTML('beforebegin', '<span class="lg-td-due" data-lg-td-due="1" title="정산 시 현금에서 나갈 돈">💸 <b>' + U.won(tot.cashDue) + '</b></span>'); }
    } else if(dueEl){ dueEl.remove(); }
  }
  // 💰 v120 — 정산 전 오늘 막대 title/aria-label 과 선택 요약(.lg-bar-detail)에 오늘 비용(주유·정비·벌금·처리비 >0 항목만) 반영
  //   주유·정비는 v107 규칙상 시트 상세 전체 재빌드를 부르지 않으므로 여기서 in-place 패치(노드/포커스/스크롤 보존 · 새로 연 openLedger 와 100% 일치)
  const tCol = body.querySelector('.lg-bars .lg-bar-col.is-today[data-bar-today="1"]');
  if(tCol){
    const tRec = {day:G.day, gross:tot.gross, cost:tot.cost, net:tot.net, deliveries:t.deliveries, fuelPaid:tot.fuelPaid, repairPaid:tot.repairPaid, fines:tot.fines, accidentFines:tot.accidentFines};
    // ♿ v136 — 빌더와 같은 arr(history 최근 6일 + 오늘 tRec)로 SPK 를 다시 만들어 오늘 막대 aria-label 에도 '· 이번 주 최고/최저' 꼬리 유지(live==fresh · 순수 헬퍼라 회계 무변)
    const tSpk = ledgerPerDelSparkInfo(G.ledger.history.slice(-6).concat([tRec]), ledgerBarSelDay);
    const tBt = ledgerBarTitle(tRec, true), tSel = (ledgerBarSelDay != null && Number(G.day) === ledgerBarSelDay);
    // ♿ v129 — 주유·정비 in-place 패치에서도 같은 '· 건당 ±₩X' 꼬리 유지(빌더와 같은 ledgerBarPerAria(ledgerBarDotInfo(tRec)) 단일 소스 · 0건이면 '')
    // ♿ v130 — 빌더와 같은 tRec 을 넘겨 gross > 0 이면 '(단가 ₩Y)' 까지 유지(live==fresh)
    const tAl = tBt + ' · ' + (tSel ? '선택됨 · 다시 누르면 요약 닫기' : '눌러서 그날 정산 요약') + ledgerBarPerAria(ledgerBarDotInfo(tRec, 0, 0, false), tRec, tSpk);
    if(tCol.getAttribute('title') !== tBt) tCol.setAttribute('title', tBt);
    if(tCol.getAttribute('aria-label') !== tAl) tCol.setAttribute('aria-label', tAl);
    const det = tSel ? body.querySelector('[data-lg-bar-detail]') : null;
    const sdi = det ? ledgerBarDetailInfo(tRec) : null;
    if(sdi){
      const l1 = det.querySelector('[data-lg-bd-line="1"]'), l2 = det.querySelector('[data-lg-bd-line="2"]');
      if(l1) setTxt(l1, sdi.line1);
      if(sdi.hasLine2){
        if(l2) setTxt(l2, sdi.line2);
        else if(l1) l1.insertAdjacentHTML('afterend', '<span class="lg-bd-line sub" data-lg-bd-line="2">' + sdi.line2 + '</span>');
      } else if(l2){ l2.remove(); }
      // 🛵 v124 — 선택 막대 '건당 실수령' 비교 1줄 in-place 패치(등장 시 nav 앞 삽입 · 속성/텍스트만 갱신 · 0건이면 제거 · 노드 보존)
      const pdD = det.querySelector('[data-lg-bd-perdel="1"]'), navD = det.querySelector('[data-lg-bar-nav="1"]');
      if(sdi.hasPerDel){
        if(pdD){ const setAttr2 = (el, name, val) => { const v = String(val); if(el.getAttribute(name) !== v) el.setAttribute(name, v); }; setAttr2(pdD, 'data-lg-bd-perdel-dir', sdi.perDelDir); setTxt(pdD, sdi.perDelText); }
        else if(navD){ navD.insertAdjacentHTML('beforebegin', '<span data-lg-bd-perdel="1" data-lg-bd-perdel-dir="' + sdi.perDelDir + '">' + sdi.perDelText + '</span>'); }
      } else if(pdD){ pdD.remove(); }
    }
  }
  // 🛵 v124 — 배달 0건 + 주유·정비 선불 단독/병기 경고도 같은 슬롯에 in-place 동기화(선불이라 순수익 불변 · 이중 계상 0)
  ledgerPerDelSync(body, ledgerPerDelInfo(t, tot));
  // 🏆 인생 목표 — 순자산(현금 감소분 반영) · v107 단일 헬퍼
  const nw = body.querySelector('.lg-receipt.lg-nw');
  if(nw){
    const nwp = netWorthParts(), HM = G.housingMeta || {peak:0, reached:{}};
    setTxt(nw.querySelector('.lg-net.lg-nw-top b'), wonS(nwp.total));
    setTxt(nw.querySelector('.lg-nw-parts'), ledgerNwPartsText(nwp));
    const rows = nw.querySelectorAll('.lg-ms:not(.lg-mgoal)');
    for(let i = 0; i < rows.length && i < D.housing2.milestones.length; i++){
      const m = D.housing2.milestones[i], mi = ledgerMsInfo(m, nwp, HM), row = rows[i];
      const head = row.querySelector('span'); if(head && head.firstChild && head.firstChild.nodeType === 3) head.firstChild.nodeValue = mi.head;
      const bar = row.querySelector('.lg-ms-bar i'); if(bar && bar.getAttribute('style') !== 'width:' + mi.width) bar.setAttribute('style', 'width:' + mi.width);
      const cls = 'lg-ms' + (mi.done ? ' done' : ''); if(row.className !== cls) row.className = cls;
    }
  }
  return true;
}
/* 🧾 v108 — 가계부 시트가 열려 있을 때 영수증 상세까지 '새로 연 openLedger()' 와 100% 일치하도록 in-place DOM 동기화
   · 전체 재렌더 0(살아있는 sheetBody 는 그대로 두고 DOMParser 로 fresh HTML 파싱해 필요한 노드만 패치) · 컨테이너 노드 참조 보존 · 스크롤 보존 · 닫혀 있으면 첫 줄 return
   · 빌더는 openLedger 와 같은 ledgerSheetHtml() 단일 헬퍼 · 호출: redLightViolation() · onAccident() · completeDelivery() 성공 경로 끝 */
function ledgerNodeKey(n){
  if(n.nodeType === 3) return '#t';
  if(n.nodeType !== 1) return '#' + n.nodeType;
  let mark = '';
  // 📈 v131 — 스파크라인 리프 div[data-lg-wk-spark] 도 mark 에 추가(in-place morph 시 노드 교체 0)
  // 📈 v133 — 스파크라인 선택 값 캡션 리프 div[data-lg-wk-spark-cap] 도 mark 에 추가(선택 전환·해제 시 같은 노드 유지)
  // 📈 v134 — 스파크라인 추세 1줄 요약 리프 div[data-lg-wk-spark-trend] 도 mark 에 추가(주유·정비·배달·정산 시 같은 노드 유지)
  // 📈 v137 — 직전 주 대비 증감 1줄 리프 div[data-lg-wk-prev] 도 mark 에 추가(in-place morph 시 같은 노드 유지)
  for(const a of ['data-lg-kpi-strip', 'data-lg-kpi-sub', 'data-lg-kpi', 'data-safe-sum', 'data-safe-meta', 'data-refuel', 'data-repair', 'data-lg-bd-perdel', 'data-lg-bd-perdel-avg', 'data-lg-per-del-sub', 'data-lg-bar-dot', 'data-lg-wk-perdel', 'data-lg-wk-prev', 'data-lg-wk-spark', 'data-lg-wk-spark-cap', 'data-lg-wk-spark-trend']) if(n.hasAttribute(a)) mark += '[' + a + '=' + n.getAttribute(a) + ']';
  const cls = String(n.className || '').split(/\s+/).filter(c => c && !/^(zero|neg|warn|done|on|rain|active|is-record|is-today)$/.test(c)).join(' ');   // 톤 클래스(zero/neg/warn/done/is-today)는 키에서 제외 → 값이 바뀌어도 같은 노드 유지
  let own = '';
  for(let c = n.firstChild; c; c = c.nextSibling) if(c.nodeType === 3) own += c.nodeValue;
  own = own.replace(/\s+/g, ' ').trim();
  if(!n.firstElementChild) return n.tagName + '|' + mark + '|' + cls + '|' + (cls ? own.slice(0, 24) : '');   // 리프(b·span 등)는 텍스트가 값이라 키에 넣지 않는다
  const sp = n.firstElementChild;
  const lbl = (sp.tagName === 'SPAN' ? (sp.textContent || '') : '').replace(/[0-9][0-9,.\s]*/g, '#').replace(/\s+/g, ' ').trim().slice(0, 24);
  return n.tagName + '|' + mark + '|' + cls + '|' + own.slice(0, 24) + '|' + lbl;
}
function ledgerMorphNode(live, next){
  if(live.nodeType !== next.nodeType || (live.nodeType === 1 && live.tagName !== next.tagName)){
    live.parentNode.replaceChild(next.cloneNode(true), live); return;
  }
  if(live.nodeType === 3){ if(live.nodeValue !== next.nodeValue) live.nodeValue = next.nodeValue; return; }
  if(live.nodeType !== 1) return;
  const la = live.attributes, na = next.attributes;
  for(let i = la.length - 1; i >= 0; i--){ const nm = la[i].name; if(!next.hasAttribute(nm)) live.removeAttribute(nm); }
  for(let i = 0; i < na.length; i++){ const nm = na[i].name, v = na[i].value; if(live.getAttribute(nm) !== v) live.setAttribute(nm, v); }
  ledgerMorphChildren(live, next);
}
function ledgerMorphChildren(liveParent, nextParent){
  let l = liveParent.firstChild, n = nextParent.firstChild;
  while(n){
    const nk = ledgerNodeKey(n);
    if(!l){ liveParent.appendChild(n.cloneNode(true)); n = n.nextSibling; continue; }
    if(ledgerNodeKey(l) === nk){ const lnext = l.nextSibling; ledgerMorphNode(l, n); l = lnext; n = n.nextSibling; continue; }
    let m = l.nextSibling, found = null;
    while(m){ if(ledgerNodeKey(m) === nk){ found = m; break; } m = m.nextSibling; }
    if(found){
      while(l !== found){ const x = l.nextSibling; liveParent.removeChild(l); l = x; }
      const lnext = l.nextSibling; ledgerMorphNode(l, n); l = lnext; n = n.nextSibling;
    } else {
      liveParent.insertBefore(n.cloneNode(true), l);
      n = n.nextSibling;
    }
  }
  while(l){ const x = l.nextSibling; liveParent.removeChild(l); l = x; }
}
function refreshLedgerDetail(){
  if(!G.ledger || G.sheetId !== 'ledger' || !baseSheetOpen()) return false;
  const body = $('sheetBody'); if(!body) return false;
  if(!body.querySelector('.lg-kpi-strip[data-lg-kpi-strip="1"]')) return false;
  const doc = new DOMParser().parseFromString(ledgerSheetHtml(), 'text/html');
  const st = body.scrollTop;
  ledgerMorphChildren(body, doc.body);
  if(body.scrollTop !== st) body.scrollTop = st;
  return true;
}
/* 🏆 v107 — 인생 목표 순자산 파츠 1줄 · 마일스톤 행 계산 단일 헬퍼(openLedger · refreshLedgerUpkeep 공용 · 출력 v106 과 byte-identical) */
function ledgerNwPartsText(nwp){
  return '현금 ' + U.won(nwp.cash) + ' · 주식 ' + U.won(nwp.stocks) + ' · 예적금 ' + U.won(nwp.savings || 0) + ' · 보증금 ' + U.won(nwp.deposits)
    + (nwp.pendingDeposit ? ' · ⏳ 반환 대기 보증금 +' + U.won(nwp.pendingDeposit) : '')
    + ' · 자가 시세 ' + U.won(nwp.homeEquity) + (nwp.vehicleValue ? ' · 차량 시세 +' + U.won(nwp.vehicleValue) : '') + (nwp.loan ? ' · 대출 −' + U.won(nwp.loan) : '') + (nwp.jeonseLoan ? ' · 🏦 전세자금대출 −' + U.won(nwp.jeonseLoan) : '') + (nwp.jeonseUnpaid ? ' · 🏦 전세대출 연체이자 −' + U.won(nwp.jeonseUnpaid) : '') + (nwp.jeonseResidual ? ' · 🆘 구상권 분할 상환 −' + U.won(nwp.jeonseResidual) : '') + (nwp.overdraft ? ' · 마통 −' + U.won(nwp.overdraft) : '') + (nwp.cardDebt ? ' · 카드 −' + U.won(nwp.cardDebt) : '') + (nwp.autoLoan ? ' · 차 할부 −' + U.won(nwp.autoLoan) : '') + (nwp.unpaidTaxDebt ? ' · 미납 세금/건보 −' + U.won(nwp.unpaidTaxDebt) : '') + ' · 💳 신용 ' + creditScore() + '점';
}
function ledgerMsInfo(m, nwp, HM){
  const done = !!HM.reached[m.v], pct = clamp(Math.round(nwp.total / m.v * 100), 0, 100);
  return {done:done, pct:pct, head:m.icon + ' ' + m.name + (done ? ' ✓ Day ' + HM.reached[m.v] : ' · ' + pct + '%') + ' ', width:(done ? 100 : Math.max(0, pct)) + '%'};
}
/* 🔢 v129 — 표본 숫자 천단위 콤마 단일 헬퍼: 정수 & |n| ≥ 1000 일 때만 ko-KR toLocaleString(1000000003 → 1,000,000,003) · 미만/비정수/NaN/Infinity/문자열은 원문 그대로(v128 방어 유지)
   · 주간 상세 행 라벨과 선택 막대 요약 비교 줄이 이 헬퍼 하나만 쓴다 */
function ledgerCntFmt(n){
  if(typeof n !== 'number' || !isFinite(n) || !Number.isInteger(n)) return String(n);
  return (Math.abs(n) >= 1000) ? n.toLocaleString('ko-KR') : String(n);
}
/* ♿ v129 — 최근 7일 막대 aria-label 끝 '· 건당 ±₩X' 조각 단일 헬퍼(도트와 같은 ledgerBarDotInfo().per 재사용 · 새 계산 0)
   · deliveries 0(bd.on 없음)이면 '' = v128 aria-label 그대로 · '+' + U.won(p) / '−' + U.won(-p) / '₩0' · 비유한 per 방어 ''
   ♿ v130 — 선택적 2번째 인자 rec(그날 기록)의 gross > 0 이고 deliveries > 0 이면 매출 단가(Math.round(gross ÷ deliveries) ≥ 1원)를 '(단가 ₩Y)' 로 병기(ledgerPerDelInfo·ledgerBarDetailInfo 와 같은 공식·문구)
   · rec 없음 / gross 0 / 단가 반올림 0원 / deliveries 0 이면 v129 문자열 그대로
   ♿ v136 — 선택적 3번째 인자 spk(스파크라인 SPK · ledgerPerDelSparkInfo 반환 · 단일 소스)의 유효 도트 값 기준: 그날 per === spk.max ' · 이번 주 최고' / === spk.min ' · 이번 주 최저'
   · spk.show && !spk.flat 일 때만(단독 1일·flat 없음) · 중간값·0건(bd.on 없음)·arr 밖 날 → 덧붙임 없음 · spk 없으면 v135 문자열 그대로(하위호환) · 동점도 같은 값이면 각각
   ♿ v137 — 동점(같은 최고/최저값 유효 도트 2일 이상 · spk.tieMax/tieMin)이면 ' · 이번 주 공동 최고' / ' · 이번 주 공동 최저' · 단독 극값은 v136 그대로(tie 플래그 없는 spk 는 v136 문자열) */
function ledgerBarPerAria(bd, rec, spk){
  if(!bd || !bd.on) return '';
  const p = Number(bd.per);
  if(!isFinite(p)) return '';
  const r = Math.round(p);
  let s = ' · 건당 ' + (r > 0 ? '+' : (r < 0 ? '−' : '')) + U.won(Math.abs(r));
  const g = Math.max(0, Math.round(Number(rec && rec.gross) || 0));
  const dG = Math.max(0, Math.floor(Number(bd.del) || 0));
  if(g > 0 && dG > 0){
    const pg = Math.round(g / dG);
    if(pg > 0) s += ' (단가 ' + U.won(pg) + ')';
  }
  if(spk && spk.show === true && spk.flat !== true && rec && rec.day != null && Array.isArray(spk.pts)){
    const dN = Number(rec.day);
    for(const q of spk.pts){
      if(q && q.ok && q.day != null && Number(q.day) === dN){
        if(q.per === spk.max) s += (spk.tieMax === true ? ' · 이번 주 공동 최고' : ' · 이번 주 최고');
        else if(q.per === spk.min) s += (spk.tieMin === true ? ' · 이번 주 공동 최저' : ' · 이번 주 최저');
        break;
      }
    }
  }
  return s;
}
/* 🛵 v126 — 최근 7일 '주간 건당 평균' 단일 소스: arr 중 deliveries > 0 인 기록만 가중 Σnet / Σdeliveries (Math.round)
   · 배달 기록 2일 이상 && Σdeliveries > 0 일 때만 show(1일뿐이면 미노출 · 0 나누기 방어 · v125 선택 요약 비교 줄과 같은 공식)
   · 주간 상세 행(v126)과 선택 막대 비교 줄(v125)이 이 헬퍼 하나만 쓴다 */
function ledgerWeekPerDelInfo(arr){
  const a = Array.isArray(arr) ? arr : [];
  let wpNet = 0, wpDel = 0, wpDays = 0;
  for(const d of a){ const wdd = Math.max(0, Math.floor(Number(d && d.deliveries) || 0)); if(wdd > 0){ wpNet += Math.round(Number(d && d.net) || 0); wpDel += wdd; wpDays++; } }
  const wpShow = (wpDays >= 2 && wpDel > 0);
  const wpAvg = wpShow ? Math.round(wpNet / wpDel) : 0;
  return {net:wpNet, del:wpDel, days:wpDays, show:wpShow, avg:wpAvg, tone:(wpAvg > 0) ? 'up' : (wpAvg < 0 ? 'down' : 'same'), txt:wonS(wpAvg)};
}
/* 📈 v137 — 직전 주(최근 8일째~14일째) 건당 평균 대비 증감 단일 순수 헬퍼(새 회계 공식 0 · ledgerWeekPerDelInfo 재사용 · DOM 0 · 저장 키 0)
   · 직전 주 = 이번 주 7일 창(history 최근 6일 + 오늘) 바로 앞 최대 7일 = history.slice(-13, -6) — historyMax 14 안에서 8일째~14일째 기록
   · 이번 주(cur = ledgerWeekPerDelInfo(arr)) 와 직전 주 모두 배달 2일 이상(show)일 때만 show — 최근 7일 이하 기록이면 false = 기존 화면 그대로(행·문구 100% 불변)
   · diff = cur.avg − prev.avg · dir up/down/same · pct 는 v122 와 같은 4중 방어(prev.avg ≠ 0 · |prev.avg| ≥ 100 · 0.1 ≤ pct ≤ 999.9 · 소수 1자리)
   · txt = '전주 +₩Y 대비 ▲ +₩X (+N%)' → '전주 대비 ▲ +₩X (+N%)' → '전주 대비 ▲ +₩X' → '▲ +₩X' (ledgerCapW ≤ 300 첫 통과 · 같으면 '전주와 동일 · ₩0')
   📈 v138 — 직전 주 표본(N일 · M건) 병기: '전주(6일 · 15건) ₩14,533 대비 ▼ −₩1,380 (−9.5%)' → '전주(6일) ₩14,533 대비 …' → 표본 없음(v137 4단 그대로) 순 6단 축약(ledgerCapW ≤ 300 · 긴 값에서는 표본부터 축약 · 같으면 '전주(6일 · 15건)와 동일 · ₩0' → '전주와 동일 · ₩0') · 표본은 이미 반환하는 prev.days·prev.del(ledgerCntFmt) 재사용 — 새 키 0
   · 반환 {show, avg, days, del, diff, dir, pct, pctText, txt, color, title} */
function ledgerPrevWeekPerDelInfo(hist, cur){
  const off = {show:false, avg:0, days:0, del:0, diff:0, dir:'same', pct:null, pctText:'', txt:'', color:'var(--muted)', title:''};
  if(!Array.isArray(hist) || !cur || cur.show !== true) return off;
  const prev = ledgerWeekPerDelInfo(hist.slice(-13, -6));
  if(!prev.show) return off;
  const cA = Math.round(Number(cur.avg) || 0), pA = Math.round(Number(prev.avg) || 0);
  const dRaw = cA - pA;
  if(!isFinite(dRaw)) return off;
  const dir = (dRaw > 0) ? 'up' : (dRaw < 0 ? 'down' : 'same');
  const sg = v => (v > 0 ? '+' + U.won(v) : (v < 0 ? '−' + U.won(-v) : '₩0'));
  let pct = null, pctText = '';
  const pAb = Math.abs(pA);
  if(dRaw !== 0 && pAb >= 100){
    const pRaw = Math.round(Math.abs(dRaw) / pAb * 1000) / 10;
    if(pRaw >= 0.1 && pRaw <= 999.9){ pct = (dRaw > 0 ? 1 : -1) * pRaw; pctText = '(' + (dRaw > 0 ? '+' : '−') + pRaw.toFixed(1) + '%)'; }
  }
  const head = (dRaw > 0) ? '▲ ' : (dRaw < 0 ? '▼ ' : '');
  const tail = head + sg(dRaw) + (pctText ? ' ' + pctText : '');
  // 📈 v138 — 직전 주 표본(N일 · M건) 병기(긴 값에서는 표본부터 축약: (N일 · M건) → (N일) → 표본 없음 = v137 4단 그대로 · 같음 문구도 표본 병기)
  const smpD = ledgerCntFmt(prev.days) + '일', smpN = ledgerCntFmt(prev.del) + '건';
  const cand = (dRaw === 0)
    ? ['전주(' + smpD + ' · ' + smpN + ')와 동일 · ₩0', '전주(' + smpD + ')와 동일 · ₩0', '전주와 동일 · ₩0']
    : ['전주(' + smpD + ' · ' + smpN + ') ' + wonS(pA) + ' 대비 ' + tail, '전주(' + smpD + ') ' + wonS(pA) + ' 대비 ' + tail, '전주 ' + wonS(pA) + ' 대비 ' + tail, '전주 대비 ' + tail, '전주 대비 ' + head + sg(dRaw), head + sg(dRaw)];
  let txt = '';
  for(let i = 0; i < cand.length; i++){ if(ledgerCapW(cand[i]) <= 300){ txt = cand[i]; break; } }
  if(!txt) txt = (dRaw === 0) ? '전주와 동일 · ₩0' : (head + sg(dRaw));
  const color = (dir === 'up') ? '#7ef0b5' : (dir === 'down' ? '#ff8a9a' : 'var(--muted)');
  const title = '직전 주 ' + ledgerCntFmt(prev.days) + '일 · ' + ledgerCntFmt(prev.del) + '건 가중 평균 ' + wonS(pA) + ' 대비 ' + (dRaw === 0 ? '변동 없음' : (sg(dRaw) + (pctText ? ' ' + pctText : '')));
  return {show:true, avg:pA, days:prev.days, del:prev.del, diff:dRaw, dir:dir, pct:pct, pctText:pctText, txt:txt, color:color, title:title};
}
/* 📈 v137 — 직전 주 대비 증감 1줄 마크업 빌더(단일 소스 · div[data-lg-wk-prev] · 비대화형 리프 · 11px 한 줄 · CSS 0줄 인라인 style · show 아니면 '' = 기존 화면 그대로) */
function ledgerPrevWeekPerDelHtml(pv){
  if(!pv || !pv.show) return '';
  return '<div data-lg-wk-prev="1" data-lg-wk-prev-dir="' + pv.dir + '" title="' + pv.title + '" style="padding:0 2px 1px; font-size:11px; line-height:14px; color:' + pv.color + '; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">' + pv.txt + '</div>';
}
/* 📍 v126 — 최근 7일 막대 '건당 흑자/적자' 미니 도트 1개(deliveries > 0 인 막대만 · 0건 미노출 · aria-hidden · 순수 헬퍼)
   · dir up(건당 > 0 민트)/down(건당 < 0 살몬)/zero(0원) · 위치는 64px 박스 안(0선 오른쪽 끝: 양수 bottom:2 · 음수 top:2)
   · 오늘 pill(양수 top:0 · 음수 bottom:0 · 가로 중앙)과는 세로 44px↑ — 라벨(left:0 · 13px)은 avgPx 에 따라 세로 전 구간을 훑으므로
     도트 밴드(4px)와 겹치면 라벨 바로 위/아래 옆 레인으로 비켜 배치(라벨·pill·날짜 라벨과 겹침 0) */
function ledgerBarDotInfo(rec, avgNet, avgPx, showAvg){
  const bdDel = Math.max(0, Math.floor(Number(rec && rec.deliveries) || 0));
  if(bdDel <= 0) return {on:false};
  const bdNet = Math.round(Number(rec && rec.net) || 0);
  const bdPer = Math.round(bdNet / bdDel);
  const bdDir = (bdPer > 0) ? 'up' : (bdPer < 0 ? 'down' : 'zero');
  const bdNeg = (bdNet < 0), DOT = 4, PAD = 2;
  let bdLo = bdNeg ? (64 - PAD - DOT) : PAD;   // 도트 밴드(아래에서부터 px)
  if(showAvg){
    const lLo = (avgNet >= 0) ? (avgPx <= 50 ? avgPx + 1 : avgPx - 14) : (avgPx <= 50 ? 50 - avgPx : 65 - avgPx);
    const lHi = lLo + 13;
    if(bdLo <= lHi && lLo <= bdLo + DOT) bdLo = (lHi + 1 + DOT <= 64) ? (lHi + 1) : Math.max(0, lLo - 1 - DOT);
  }
  return {on:true, dir:bdDir, per:bdPer, del:bdDel, lo:bdLo, pos:bdNeg ? ('top:' + (64 - bdLo - DOT) + 'px') : ('bottom:' + bdLo + 'px')};
}
/* 📈 v134 — 한 줄 캡션 폭 근사(px) 단일 헬퍼: 캡션 314px(좌우 패딩 8+8 → 가용 298px) 한 줄에 잘리지 않고 들어가는지 판단(순수 계산 · DOM 0)
   · 브라우저 Pretendard 11px 실측으로 보정한 보수적(실측 대비 +4~5%) 글자 폭: 한글 10.6 · 이모지 14.2 · 화살표 14 · ₩ 10.4 · − 5.6 · 가운뎃점 4.3 · 공백 3.8 · 그 외 5.0
   · 한글 음절(가~힣)과 호환 자모, 서로게이트 쌍 이모지(codePointAt)도 한 글자로 센다 */
function ledgerCapW(t){
  let w = 0;
  for(const ch of String(t == null ? '' : t)){
    const c = ch.codePointAt(0);
    w += (c === 32) ? 3.8 : (c === 8361) ? 10.4 : (c === 183) ? 4.3 : ((c >= 44032 && c <= 55203) || (c >= 12592 && c <= 12687)) ? 10.6 : ((c >= 9728 && c <= 10175) || c >= 127744) ? 14.2 : (c === 8599 || c === 8600 || c === 8594) ? 14.0 : (c === 8722) ? 5.6 : 5.0;
  }
  return w;
}
/* 📈 v131 — 주간 건당 실수령 7일 추이 미니 스파크라인 단일 소스(순수 헬퍼 · 새 회계 공식 0 · ledgerBarDotInfo().per 재사용)
   · arr(최근 7일 표시 대상) 각 날 deliveries > 0 일 때만 점: per = ledgerBarDotInfo(d, 0, 0, false).per · 0건 날은 결측(선 끊김)
   · 배달 기록 2일 이상 && arr 2개 이상일 때만 show · 0 포함 시 0원 점선(zeroY) · 점 색 up 민트/down 살몬/zero 골드 · flat(전부 같은 값)은 중앙 정렬
   · 비유한 per·스팬 비유한·NaN/Infinity 방어(0..1 클램프 · 폴백 중앙) · 15자리 큰 수도 정규화 · 반환 {show, n, w, h, pts, segs, zero, zeroY, min, max, flat, title, trend, trendColor, trendArrow, sel, selIdx}
   📈 v132 — 선택적 2번째 인자 selDay(선택 막대 날짜): 유효 도트(ok) 중 day === Number(selDay) 인 점 1개만 pts[i].sel = true(선택 강조 링 · 없음/결측/0건 날이면 강조 0 = v131 동일 · 1인자 호출 하위호환)
   · 추세 톤: 유효 첫 점(on[0]) vs 마지막 점(on[on.length-1]) per 비교 — 상승 up 민트 #7ef0b5 / 하락 down 살몬 #ff8a9a / 보합·flat gold #ffeec2 · title 끝에 '↗ 상승' / '↘ 하락' / '→ 보합' 병기
   📈 v133 — 추세 강도: trendDiff = last.per − first.per(원) · trendPct = first.per ≠ 0 일 때 Math.round(trendDiff / |first.per| * 1000) / 10(소수 1자리 %) · first.per === 0 · 반올림 0% · 비유한 diff 면 null(% 생략)
   · trendText = '↗ 상승 +₩5,000 (+100%)' / '↘ 하락 −₩5,000 (−25%)'(보합·flat 은 '→ 보합' 그대로) → title 끝에 병기 · 선택 값 캡션 selCap = '📍 Day 4 · 건당 실수령 +₩13,750'(유효 선택 도트 1개일 때만 · 없으면 '') · 반환 키 추가(trendDiff, trendPct, trendPctText, trendText, selCap)
   📈 v134 — 도트마다 그날 값(del 배달건수 · net 순수익) 유지 → 선택 캡션 selCap 을 '📍 Day 4 · 건당 +₩13,750 (4건 · 순 +₩55,000)' 로 확장(건수 ledgerCntFmt 천단위 콤마 · 순수익은 그날 net)
   · 314px 한 줄 예산: ledgerCapW() 로 폭을 재어 완전 표기가 예산(300px)을 넘으면 단계적으로 축약 — '📍 Day D · 건당 ±₩P (N건 · 순 ±₩N)' → '📍 Day D · 건당 ±₩P (N건)' → '📍 Day D · 건당 ±₩P' (잘림 0 · 15자리 극단값도 안전)
   · trendVis = 화면용 컴팩트 추세 1줄 '최근 N일 추세 · ↗ 상승 +₩5,000 (+100%)'(터치에서도 추세 강도가 보이게 · 예산 초과 시 접두 → % → 화살표 순으로 축약) · 반환 키 추가(trendVis, pts[].del, pts[].net)
   📈 v135 — 선택 캡션에 이번 주 최고/최저 위치 배지: 유효 도트 값 기준(flat 이면 없음 · 동점도 같은 값이면 각각 표기) — per === max ' · ★ 최고' / per === min ' · ▼ 최저' · 배지를 붙인 단계부터 먼저 시도(완전+배지 → 건수만+배지 → 건당만+배지 → 배지 없이 건당만 · selExt '' 이면 v134 와 동일)
   · ariaLabel = 스크린리더용 차트 요약 '최근 N일 건당 실수령 추이 그래프 · 최고 ±₩X · 최저 ±₩Y'(role=img aria-label · 추세 강도는 추세 1줄 div 를 aria-describedby 로 참조) · 반환 키 추가(ariaLabel)
   📈 v136 — 직전 유효 기록일 대비 증감: 선택 도트 앞쪽 가장 가까운 유효 도트(ok · 0건 날 건너뜀) per 와 비교 — prevDiff = pts[selIdx].per − prevOk.per · selPrev = ' · 직전 대비 ' + sgn(prevDiff)(첫 유효일이면 prevDiff null · selPrev '') · 캡션 5단 축약(완전+배지+직전 → 건수만+배지+직전 → 건당만+배지+직전 → 건당만+배지 → 건당만 · selPrev '' 이면 v135 와 동일) · 반환 키 추가(prevDiff, selPrev)
   ♿ v138 — 스파크 차트 ariaLabel(role=img 이름)에 동점 '공동' 반영: v137 tieMax 면 '공동 최고 ±₩X' · tieMin 이면 '공동 최저 ±₩Y' (flat '매일 ±₩X' · 단독 극값 · 단일일 불변 · title 은 v135 문구 그대로 · 새 키 0)
   📈 v139 — title 툴팁도 ariaLabel 과 같은 식(tieMax → '공동 최고' · tieMin → '공동 최저')으로 동기화(데스크톱 호버 ↔ ariaLabel 문구 일치 · flat·단독 극값·단일일 불변) */
function ledgerPerDelSparkInfo(arr, selDay){
  const W = 314, H = 28, PX = 8, PY = 4, IN = H - PY * 2;
  const a = Array.isArray(arr) ? arr : [];
  const n = a.length;
  const pts = [];
  for(let i = 0; i < n; i++){
    const d = a[i];
    const bd = ledgerBarDotInfo(d, 0, 0, false);
    const ok = !!(bd && bd.on) && isFinite(Number(bd.per));
    const pNet = Math.round(Number(d && d.net) || 0);
    pts.push({i:i, day:(d && d.day != null) ? d.day : null, ok:ok, per:ok ? Math.round(Number(bd.per)) : 0, dir:ok ? bd.dir : 'none', del:ok ? Math.round(Number(bd.del) || 0) : 0, net:(ok && isFinite(pNet)) ? pNet : 0, x:0, y:H / 2});
  }
  const on = pts.filter(p => p.ok);
  const show = (on.length >= 2 && n >= 2);
  if(!show) return {show:false, n:n, w:W, h:H, pts:pts, segs:[], zero:false, zeroY:H / 2, min:0, max:0, flat:false, title:'', trend:'flat', trendColor:'#ffeec2', trendArrow:'', trendDiff:0, trendPct:null, trendPctText:'', trendText:'', trendVis:'', ariaLabel:'', sel:false, selIdx:-1, selCap:'', prevDiff:null, selPrev:'', mxN:0, mnN:0, tieMax:false, tieMin:false};
  let mn = on[0].per, mx = on[0].per;
  for(const p of on){ if(p.per < mn) mn = p.per; if(p.per > mx) mx = p.per; }
  const span = mx - mn, flat = (span === 0), spanOk = isFinite(span) && span > 0;
  // 📈 v137 — 동점 구분: 유효 도트 중 최고값(mx)·최저값(mn)이 2일 이상이면 공동 최고/최저(flat 이면 둘 다 없음 · 단독 극값은 v135 그대로)
  let mxN = 0, mnN = 0;
  if(!flat){ for(const p of on){ if(p.per === mx) mxN++; if(p.per === mn) mnN++; } }
  const tieMax = (!flat && mxN >= 2), tieMin = (!flat && mnN >= 2);
  const xAt = i => (n > 1) ? Math.round((PX + i * (W - PX * 2) / (n - 1)) * 100) / 100 : W / 2;
  const yAt = per => {
    if(flat) return H / 2;
    const r = spanOk ? (per - mn) / span : 0.5;
    const rr = isFinite(r) ? Math.max(0, Math.min(1, r)) : 0.5;
    return Math.round((PY + (1 - rr) * IN) * 100) / 100;
  };
  for(let i = 0; i < n; i++){ const p = pts[i]; p.x = xAt(i); if(p.ok) p.y = yAt(p.per); }
  const segs = []; let cur = null;
  for(let i = 0; i < n; i++){ const p = pts[i]; if(p.ok){ if(!cur){ cur = []; segs.push(cur); } cur.push(p); } else cur = null; }
  const zero = (mn <= 0 && mx >= 0), zeroY = zero ? yAt(0) : H / 2;
  // 📈 v132 — 추세 톤(유효 첫 점 ↔ 마지막 점 per 비교 · 보합/flat 은 기존 골드)
  const first = on[0], last = on[on.length - 1];
  const trend = (last.per > first.per) ? 'up' : (last.per < first.per ? 'down' : 'flat');
  const trendColor = (trend === 'up') ? '#7ef0b5' : (trend === 'down' ? '#ff8a9a' : '#ffeec2');
  const trendArrow = (trend === 'up') ? '↗ 상승' : (trend === 'down' ? '↘ 하락' : '→ 보합');
  // 📈 v133 — 추세 강도(증감 원 + 변동률 %): first.per === 0 이면 % 생략 · 반올림 0% 도 생략 · 비유한 diff 방어 · 보합은 화살표만
  const sgn = v => (v > 0 ? '+' + U.won(v) : (v < 0 ? '−' + U.won(-v) : '₩0'));
  const dRaw = last.per - first.per, diffOk = isFinite(dRaw);
  const trendDiff = diffOk ? dRaw : 0;
  let trendPct = null;
  if(diffOk && first.per !== 0){
    const pRaw = Math.round(dRaw / Math.abs(first.per) * 1000) / 10;
    if(isFinite(pRaw) && pRaw !== 0) trendPct = pRaw;
  }
  const trendPctText = (trendPct === null) ? '' : ((trendPct > 0 ? '+' : '−') + Math.abs(trendPct) + '%');
  const trendText = (trend === 'flat' || !diffOk) ? trendArrow : (trendArrow + ' ' + sgn(trendDiff) + (trendPctText ? ' (' + trendPctText + ')' : ''));
  // 📈 v132 — 선택 막대 연동: 유효 도트 중 그날(day === selDay) 1개만 선택 강조(없음·NaN·문자열 ''·결측/0건 날·arr 밖 날짜 → 강조 0)
  let selIdx = -1;
  const selOn = !(selDay === undefined || selDay === null || selDay === '' || typeof selDay === 'boolean');
  const selN = selOn ? Number(selDay) : NaN;
  if(selOn && isFinite(selN)){ for(let i = 0; i < n; i++){ const p = pts[i]; if(p.ok && p.day != null && Number(p.day) === selN){ selIdx = i; break; } } }
  if(selIdx >= 0) pts[selIdx].sel = true;
  // 📈 v135 — 이번 주 최고/최저 위치 배지(유효 도트 값 기준 · flat 이면 없음 · 동점도 같은 값이면 각각 표기): per === max → '★ 최고' · per === min → '▼ 최저'
  let selExt = '';
  if(selIdx >= 0 && !flat){ const e0 = pts[selIdx].per; if(e0 === mx) selExt = tieMax ? ' · ★ 공동 최고' : ' · ★ 최고'; else if(e0 === mn) selExt = tieMin ? ' · ▼ 공동 최저' : ' · ▼ 최저'; }
  // 📈 v136 — 직전 유효 기록일 대비 증감: 선택 도트 앞쪽에서 가장 가까운 유효 도트(ok · 0건 날은 건너뜀)의 per 와 비교 · 앞에 유효 도트가 없으면(첫 유효일) null = 증감 없음
  let selPrev = '', prevDiff = null;
  if(selIdx >= 0){
    for(let i = selIdx - 1; i >= 0; i--){ if(pts[i].ok){ prevDiff = pts[selIdx].per - pts[i].per; break; } }
    if(prevDiff !== null && !isFinite(prevDiff)) prevDiff = null;
    if(prevDiff !== null) selPrev = ' · 직전 대비 ' + sgn(prevDiff);
  }
  // 📈 v133 — 선택 도트의 정확 값 캡션(유효 선택 도트 1개일 때만 · 없으면 '' → 캡션 미출력 = 기존 높이 유지)
  // 📈 v134 — 그날 배달 건수·순수익 병기(pts[selIdx].del·net) + 314px 한 줄 예산(ledgerCapW ≤ 300) 안에서 단계적 축약(완전 → 건수만 → 건당만)
  // 📈 v135 — 배지(selExt)를 붙인 단계부터 먼저 시도: 완전+배지 → 건수만+배지 → 건당만+배지 → 배지 없이 건당만(극단값 방어 · selExt '' 이면 v134 와 동일)
  // 📈 v136 — 직전 대비(selPrev)를 배지와 함께 앞세우고 5단 축약: 완전+배지+직전 → 건수만+배지+직전 → 건당만+배지+직전 → 건당만+배지 → 건당만(selPrev '' 이면 v135 와 동일)
  let selCap = '';
  if(selIdx >= 0){
    const s0 = pts[selIdx];
    const sTag = '📍 Day ' + s0.day + ' · 건당 ' + sgn(s0.per), sCnt = ledgerCntFmt(s0.del) + '건';
    const sFull = sTag + ' (' + sCnt + ' · 순 ' + sgn(s0.net) + ')', sMid = sTag + ' (' + sCnt + ')';
    const cand = [sFull + selExt + selPrev, sMid + selExt + selPrev, sTag + selExt + selPrev, sTag + selExt, sTag];
    for(let i = 0; i < cand.length; i++){ if(ledgerCapW(cand[i]) <= 300){ selCap = cand[i]; break; } }
    if(!selCap) selCap = sTag;
  }
  // 📈 v134 — 터치(모바일)에서도 추세 강도가 보이도록 스파크라인 아래 컴팩트 1줄: '최근 N일 추세 · ↗ 상승 +₩X (+N%)' · 폭 예산 초과 시 접두 → % → 화살표 순으로 축약
  let trendVis = '최근 ' + n + '일 추세 · ' + trendText;
  if(ledgerCapW(trendVis) > 300){
    const tNoPct = (trend === 'flat' || !diffOk) ? trendArrow : (trendArrow + ' ' + sgn(trendDiff));
    trendVis = (ledgerCapW(trendText) <= 300) ? trendText : ((ledgerCapW(tNoPct) <= 300) ? tNoPct : trendArrow);
  }
  // 📈 v139 — title 툴팁(데스크톱 호버)도 ariaLabel 과 같은 동점 '공동' 문구(말·시각 100% 일치 · flat·단독 극값 불변)
  const title = '최근 ' + n + '일 건당 실수령 추이 · ' + (flat ? ('매일 ' + sgn(mx)) : ((tieMax ? '공동 최고 ' : '최고 ') + sgn(mx) + ' · ' + (tieMin ? '공동 최저 ' : '최저 ') + sgn(mn))) + ' · ' + trendText;
  // 📈 v135 — 스크린리더용 차트 요약(role=img aria-label · 화살표 기호 없이 최고·최저만 · 추세 강도는 추세 1줄 div 를 aria-describedby 로 참조해 낭독)
  // ♿ v138 — 동점(tieMax/tieMin)이면 '공동 최고 ±₩X' / '공동 최저 ±₩Y' (flat·단독 극값·단일일 불변 = v135 문구 그대로)
  const ariaLabel = '최근 ' + n + '일 건당 실수령 추이 그래프 · ' + (flat ? ('매일 ' + sgn(mx)) : ((tieMax ? '공동 최고 ' : '최고 ') + sgn(mx) + ' · ' + (tieMin ? '공동 최저 ' : '최저 ') + sgn(mn)));
  return {show:true, n:n, w:W, h:H, pts:pts, segs:segs, zero:zero, zeroY:zeroY, min:mn, max:mx, flat:flat, title:title, trend:trend, trendColor:trendColor, trendArrow:trendArrow, trendDiff:trendDiff, trendPct:trendPct, trendPctText:trendPctText, trendText:trendText, trendVis:trendVis, ariaLabel:ariaLabel, sel:(selIdx >= 0), selIdx:selIdx, selCap:selCap, prevDiff:prevDiff, selPrev:selPrev, mxN:mxN, mnN:mnN, tieMax:tieMax, tieMin:tieMin};
}
/* 📈 v131 — 주간 건당 실수령 스파크라인 마크업 빌더(단일 소스 · div[data-lg-wk-spark] > svg · ariaHidden · pointer-events none 비대화형 리프 · CSS 0줄: 인라인 style + SVG 표현 속성)
   · 0원 점선 #cfd6e6(범위에 0 포함 시) · 흑자 민트 #7ef0b5 / 적자 살몬 #ff8a9a / 0원 골드 #ffeec2 도트 · 추세선 polyline(0건 날에서 끊김 · 1점 구간은 도트만)
   📈 v132 — 추세선 stroke = sp.trendColor(상승 민트/하락 살몬/보합 gold) · stroke-opacity ".65" · 선택 도트(p.sel) 1개는 r 3.4 + 외곽 stroke #fff3c4 + data-lg-spark-sel="1"(다른 도트 r 2.2 그대로 · 노드 수 변화 0)
   📈 v133 — 선택 값 캡션 div[data-lg-wk-spark-cap] 을 스파크라인 바로 아래 형제로 출력(선택 유효 도트 1개일 때만 · 314px 한 줄 11px · aria 숨김 비대화형 · 없으면 '' → 스파크 div 자식/높이 변화 0)
   📈 v134 — 추세 1줄 요약 div[data-lg-wk-spark-trend] 을 스파크라인 바로 아래 형제로 항상 출력(sp.show 일 때 · 314px 한 줄 11px · aria 숨김 비대화형 · 글자색 = sp.trendColor) · 선택 캡션은 그 다음 형제로 공존
   📈 v135 — 스파크라인을 role="img" + aria-label(sp.ariaLabel · 최고·최저 차트 요약) 로 승격(스파크 div 의 숨김 해제) · 추세 1줄 div 에 id="lgWkSparkTrend" 를 주고 aria-describedby 로 연결 → 스크린리더 name=차트 요약 · description=추세 1줄(강도 포함 · 숨긴 노드라도 referenced 면 계산됨) · 추세 1줄은 시각 전용 유지(중복 낭독 0) · title 은 데스크톱 툴팁용 유지 */
function ledgerPerDelSparkHtml(sp){
  if(!sp || !sp.show) return '';
  const col = {up:'#7ef0b5', down:'#ff8a9a', zero:'#ffeec2'};
  const lineCol = sp.trendColor || '#ffeec2';
  let g = '';
  if(sp.zero) g += '<line x1="8" y1="' + sp.zeroY + '" x2="306" y2="' + sp.zeroY + '" stroke="#cfd6e6" stroke-opacity=".6" stroke-width="1" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"></line>';
  for(const seg of sp.segs) if(seg.length >= 2) g += '<polyline points="' + seg.map(p => p.x + ',' + p.y).join(' ') + '" fill="none" stroke="' + lineCol + '" stroke-opacity=".65" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"></polyline>';
  for(const p of sp.pts) if(p.ok) g += (p.sel ? '<circle cx="' + p.x + '" cy="' + p.y + '" r="3.4" fill="' + (col[p.dir] || '#cfd6e6') + '" stroke="#fff3c4" stroke-width="1.2" vector-effect="non-scaling-stroke" data-lg-spark-sel="1"></circle>' : '<circle cx="' + p.x + '" cy="' + p.y + '" r="2.2" fill="' + (col[p.dir] || '#cfd6e6') + '"></circle>');
  // 📈 v133 — 선택 도트 정확 값 미니 캡션(스파크라인 바로 아래 형제 · sp.sel 일 때만 · 텍스트만 담은 리프 div → ledgerNodeKey mark 로 같은 노드 유지)
  const cap = sp.sel ? '<div data-lg-wk-spark-cap="1" aria-hidden="true" style="pointer-events:none; width:100%; box-sizing:border-box; padding:1px 8px 2px; font-size:11px; line-height:14px; color:#fff3c4; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">' + (sp.selCap || '') + '</div>' : '';
  // 📈 v134 — 터치에서도 보이는 추세 1줄 요약(스파크라인 바로 아래 형제 · 항상 · 글자색 = 추세 톤 · 선택 캡션과 나란히 공존)
  const tr = '<div id="lgWkSparkTrend" data-lg-wk-spark-trend="1" aria-hidden="true" style="pointer-events:none; width:100%; box-sizing:border-box; padding:1px 8px 2px; font-size:11px; line-height:14px; color:' + (sp.trendColor || '#ffeec2') + '; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">' + (sp.trendVis || '') + '</div>';
  // 📈 v135 — role="img" + aria-label + aria-describedby(#lgWkSparkTrend) · 스파크 div 의 숨김 해제(낭독 대상) · pointer-events none · title 은 툴팁 전용(description 은 aria-describedby 가 우선)
  return '<div data-lg-wk-spark="1" role="img" aria-label="' + (sp.ariaLabel || '') + '" aria-describedby="lgWkSparkTrend" style="pointer-events:none; height:28px; width:100%;" title="' + sp.title + '"><svg viewBox="0 0 314 28" width="100%" height="28" preserveAspectRatio="none" style="display:block; width:100%; height:28px;" focusable="false">' + g + '</svg></div>' + tr + cap;
}
/* 📅 v109 — 최근 7일 막대 title/aria-label 단일 헬퍼: 'Day N 순수익' + 실제 기록된 비용 항목(>0 인 항목만 · 0원 생략 · 구세이브 필드 없음 → 안전 폴백 · 하드코딩 0)
   ♿ v119 — isToday(기본 false) 인자 추가: 오늘 막대 1개에만 앞에 '오늘 · ' 접두(인자 없이 호출하면 v118 출력과 byte-identical) */
function ledgerBarTitle(rec, isToday){
  let s = (isToday ? '오늘 · ' : '') + 'Day ' + rec.day + ' ' + wonS(rec.net || 0);
  const parts = [['주유', rec.fuelPaid], ['정비', rec.repairPaid], ['벌금', rec.fines], ['처리비', rec.accidentFines]];
  for(const [label, v] of parts){
    const amt = Math.max(0, Math.round(Number(v) || 0));
    if(amt > 0) s += ' · ' + label + ' ' + U.won(amt);
  }
  return s;
}
/* 📈 v119 — 최근 7일 막대 높이(px) 단일 스케일 함수: 막대(.lg-bar)와 일평균 점선(.lg-bar-avg) 공용 · 64px 박스 · 최소 3px */
function ledgerBarHpx(net, maxAbs){
  return Math.max(3, Math.round(Math.abs(net) / maxAbs * 64));
}
/* 📊 v110 — 최근 7일 막대 선택 상태(모듈 지역 · 새 localStorage 키 0) + 선택한 날 정산 요약 1~2줄 계산 단일 헬퍼
   · Day N · 매출 · 현실 비용 · 순수익 + 주유·정비·벌금·처리비(>0 인 항목만 · 1줄에 들어가게 이모지 없이 · 실제 기록값만 · 하드코딩 0 · 구세이브 필드 없음 0 폴백)
   · 막대와 같은 rec(정산 스냅샷 · 오늘은 todayRec)만 사용 → v107 refuel/repair 경로(refreshLedgerDetail 미호출)에서도 live==fresh 유지 */
let ledgerBarSelDay = null;
function ledgerBarDetailInfo(rec, avgInfo){
  if(!rec || rec.day == null) return null;
  const g = Math.max(0, Math.round(Number(rec.gross) || 0));
  const c = Math.max(0, Math.round(Number(rec.cost) || 0));
  const n = Math.round(Number(rec.net) || 0);
  const parts = [];
  for(const [label, v] of [['주유', rec.fuelPaid], ['정비', rec.repairPaid], ['벌금', rec.fines], ['처리비', rec.accidentFines]]){
    const amt = Math.max(0, Math.round(Number(v) || 0));
    if(amt > 0) parts.push(label + ' ' + U.won(amt));
  }
  const out = {day:rec.day, line1:'Day ' + rec.day + ' · 매출 ' + U.won(g) + ' · 현실 비용 ' + U.won(c) + ' · 순수익 ' + wonS(n), line2:parts.join(' · '), hasLine2:parts.length > 0};
  // 📈 v121 — 평균 대비 델타(선택적 2번째 인자 {avgNet, show} · 점선과 같은 showAvg 일 때만 · 인자 없으면 v120 출력 그대로 = 하위호환)
  if(avgInfo && avgInfo.show === true && typeof avgInfo.avgNet === 'number' && isFinite(avgInfo.avgNet)){
    const avgR = Math.round(avgInfo.avgNet);
    const dlt = n - avgR;
    out.delta = dlt; out.hasDelta = true;
    out.deltaTone = (dlt > 0) ? 'up' : (dlt < 0 ? 'down' : 'same');
    out.deltaText = (dlt > 0) ? '▲ 평균 +' + U.won(dlt) : (dlt < 0 ? '▼ 평균 −' + U.won(Math.abs(dlt)) : '평균 동일');
    // 📊 v122 — 평균 대비 % 병기(같은 data-lg-bd-delta span 텍스트에 ' (+N.N%)' 덧붙임 · avgNet 0 나누기 · |avgNet|<100 · |pct|>999.9 · 반올림 0.0% 4중 방어 · 방어 발동 시 ±₩X 만)
    const pAb = Math.abs(avgR), pPct = (dlt !== 0 && pAb >= 100) ? Math.round(Math.abs(dlt) / pAb * 1000) / 10 : 0;
    if(pPct >= 0.1 && pPct <= 999.9){
      out.deltaPct = (dlt > 0 ? 1 : -1) * pPct;
      out.hasDeltaPct = true;
      out.deltaPctText = (dlt > 0 ? '+' : '−') + pPct.toFixed(1) + '%';
      out.deltaText += ' (' + out.deltaPctText + ')';
    }
  }
  // 🛵 v124 — 선택 막대 '건당 실수령' 비교 1줄(오늘 KPI ledgerPerDelInfo 와 같은 공식 · rec.deliveries > 0 일 때만 · 0건은 나누기 방어로 미노출 · 1인자 호출은 line1/line2/hasLine2 그대로 하위호환)
  const dDel = Math.max(0, Math.floor(Number(rec.deliveries) || 0));
  if(dDel > 0){
    const dPer = Math.round(n / dDel);
    const dPerGross = (g > 0) ? Math.round(g / dDel) : 0;
    out.hasPerDel = true; out.perDel = dPer; out.perDelGross = dPerGross;
    out.perDelDir = (dPer > 0) ? 'up' : (dPer < 0 ? 'down' : 'zero');
    const dAmt = (dPer > 0) ? '+' + U.won(dPer) : (dPer < 0 ? '−' + U.won(-dPer) : '₩0');
    out.perDelText = '🛵 건당 실수령 ' + dAmt + (dPerGross > 0 ? ' (단가 ' + U.won(dPerGross) + ')' : '') + (dPer < 0 ? ' · 뛴 만큼 손해' : '');
  }
  // 🛵 v125 — 주간 건당 평균(최근 7일 표시 대상 중 deliveries > 0 기록만 가중 Σnet / Σdeliveries · 배달 기록 2일 이상일 때만) 대비 델타 · 선택적 avgInfo.weekPerDel + showWeekPerDel === true 일 때만(인자 없으면 v124 출력 그대로 = 하위호환)
  if(out.hasPerDel && avgInfo && avgInfo.showWeekPerDel === true && typeof avgInfo.weekPerDel === 'number' && isFinite(avgInfo.weekPerDel)){
    const wR = Math.round(avgInfo.weekPerDel), wDlt = out.perDel - wR;
    out.weekPerDel = wR; out.hasWeekPerDelDelta = true;
    out.weekPerDelTone = (wDlt > 0) ? 'up' : (wDlt < 0 ? 'down' : 'same');
    out.weekPerDelText = (wDlt > 0) ? '▲ 주간 건당 평균 +' + U.won(wDlt) : (wDlt < 0 ? '▼ 주간 건당 평균 −' + U.won(Math.abs(wDlt)) : '주간 건당 평균 동일');
    // 📊 v128 — 주간 평균 비교 줄에도 표본(N일 · M건) 병기(선택 필드 weekPerDelDays · weekPerDelCount 둘 다 양의 정수일 때만 · 없으면 v127 그대로 = 하위호환)
    if(Number.isInteger(avgInfo.weekPerDelDays) && avgInfo.weekPerDelDays > 0 && Number.isInteger(avgInfo.weekPerDelCount) && avgInfo.weekPerDelCount > 0) out.weekPerDelText += ' (' + ledgerCntFmt(avgInfo.weekPerDelDays) + '일 · ' + ledgerCntFmt(avgInfo.weekPerDelCount) + '건)';
  }
  return out;
}
/* 📊 v110 — 막대 탭/키보드(Enter·Space) 선택 토글(같은 막대 다시 누르면 해제) · 시트 연 채 in-place 로만 갱신(전체 재렌더 0 · 스크롤 보존)
   ⌨️ v111 — keepSel=true(방향키 이동)이면 토글하지 않고 그 날짜를 선택 고정 */
function ledgerBarSelect(day, keepSel){
  const n = Number(day);
  if(!isFinite(n)) return false;
  ledgerBarSelDay = keepSel ? n : ((ledgerBarSelDay === n) ? null : n);
  try { SR.Audio.sfx('tap'); } catch(e){}
  if(G.sheetId === 'ledger' && baseSheetOpen()) return refreshLedgerDetail();
  return true;
}
/* ⌨️ v111 — 최근 7일 막대 ArrowLeft/ArrowRight 이동: 포커스된 막대에서 이전/다음 날짜 막대를 선택 고정 + 새 .lg-bar-col 로 포커스 이동
   · 끝단은 clamp(제자리 무시) · 새 노드/재렌더 0(refreshLedgerDetail in-place morph 만) · 저장 키 0 */
function ledgerBarMove(barEl, dir){
  const sb = document.getElementById('sheetBody');
  if(!sb || !barEl) return false;
  const cols = Array.from(sb.querySelectorAll('.lg-bars .lg-bar-col[data-bar-day]'));
  const i = cols.indexOf(barEl);
  if(i < 0) return false;
  const j = Math.max(0, Math.min(cols.length - 1, i + (dir < 0 ? -1 : 1)));
  if(j === i) return false;   // 끝단 clamp — 변화 없음(안전 무시)
  const day = cols[j].getAttribute('data-bar-day');
  ledgerBarSelect(day, true);
  const nb = sb.querySelector('.lg-bars .lg-bar-col[data-bar-day="' + day + '"]');
  if(nb) { try { nb.focus(); } catch(e){} }
  return true;
}
/* ⏮️⏭️ v112 — 최근 7일 막대 Home/End 점프: 첫(Home)/마지막(End) 날짜 막대로 즉시 이동·선택 고정·포커스(이미 그 끝에 선택·포커스면 무시)
   · ledgerBarSelect(day, true) → refreshLedgerDetail() in-place morph · 새 노드/저장 키 0 */
function ledgerBarJump(barEl, end){
  const sb = document.getElementById('sheetBody');
  if(!sb || !barEl) return false;
  const cols = Array.from(sb.querySelectorAll('.lg-bars .lg-bar-col[data-bar-day]'));
  const i = cols.indexOf(barEl);
  if(!cols.length || i < 0) return false;
  const j = end ? cols.length - 1 : 0;
  const day = cols[j].getAttribute('data-bar-day');
  if(j === i && ledgerBarSelDay === Number(day)) return false;   // 이미 그 끝 막대에 선택·포커스 — 변화 없음
  ledgerBarSelect(day, true);
  const nb = sb.querySelector('.lg-bars .lg-bar-col[data-bar-day="' + day + '"]');
  if(nb) { try { nb.focus(); } catch(e){} }
  return true;
}
/* 👆 v112 — 요약 패널 좌우 스와이프 이동: 선택된 날 기준 ±1 날(좌 스와이프=다음 · 우 스와이프=이전 · 선택 없음/끝단 clamp 면 무동작 · 저장 키 0) */
function ledgerBarSwipeMove(dir){
  const sb = document.getElementById('sheetBody');
  if(!sb || ledgerBarSelDay == null) return false;
  const cols = Array.from(sb.querySelectorAll('.lg-bars .lg-bar-col[data-bar-day]'));
  const i = cols.findIndex(c => Number(c.getAttribute('data-bar-day')) === ledgerBarSelDay);
  if(i < 0) return false;
  const j = Math.max(0, Math.min(cols.length - 1, i + (dir < 0 ? -1 : 1)));
  if(j === i) return false;   // 끝단 clamp — 변화 없음
  const day = cols[j].getAttribute('data-bar-day');
  ledgerBarSelect(day, true);
  const nb = sb.querySelector('.lg-bars .lg-bar-col[data-bar-day="' + day + '"]');
  if(nb) { try { nb.focus({preventScroll:true}); } catch(e){ try { nb.focus(); } catch(e2){} } }   // v112 — 새 날짜 막대로 포커스도 이동(스크롤 점프 0)
  return true;
}
let ledgerBarSwipe = null;
/* 🧾 v114 — 어제 정산 영수증 접기/펼치기 상태(모듈 지역 · 저장 키 0 · 기본 접힘)
   · 시트를 새로 열 때만 false 로 리셋 · 시트가 열려 있는 동안의 in-place 갱신(refreshLedgerDetail/Kpi/Upkeep)·재렌더에서는 현재 상태 유지 */
let ledgerPrevOpen = false;
/* 🧾 v114 — 어제 정산 영수증 접기/펼치기: 상태 반전(또는 open 지정) → 시트 열려 있으면 refreshLedgerDetail() in-place morph(전체 재렌더 0 · 스크롤/노드 보존 · aria-expanded/▾▴/hidden 동기화) */
function ledgerPrevToggle(open){
  const cur = !!ledgerPrevOpen, want = (open === undefined) ? !cur : !!open;
  if(want === cur) return false;
  ledgerPrevOpen = want;
  try { SR.Audio.sfx('tap'); } catch(e){}
  if(G.sheetId === 'ledger' && baseSheetOpen()) return refreshLedgerDetail();
  return true;
}
/* 📅 v115 — 최근 7일 합계 접기/펼치기 상태(모듈 지역 · 저장 키 0 · 기본 접힘)
   · 시트를 새로 열 때만 false 로 리셋 · 시트가 열려 있는 동안의 in-place 갱신(refreshLedgerDetail/Kpi/Upkeep)·재렌더에서는 현재 상태 유지 */
let ledgerWeekOpen = false;
/* 📅 v115 — 최근 7일 합계 접기/펼치기: 상태 반전(또는 open 지정) → 시트 열려 있으면 refreshLedgerDetail() in-place morph(전체 재렌더 0 · 스크롤/노드 보존 · aria-expanded/▾▴/hidden 동기화) */
function ledgerWeekToggle(open){
  const cur = !!ledgerWeekOpen, want = (open === undefined) ? !cur : !!open;
  if(want === cur) return false;
  ledgerWeekOpen = want;
  try { SR.Audio.sfx('tap'); } catch(e){}
  if(G.sheetId === 'ledger' && baseSheetOpen()) return refreshLedgerDetail();
  return true;
}
/* 💵 v117 — 오늘 영수증 접기/펼치기 상태(모듈 지역 · 저장 키 0 · 기본 접힘 = 3라운드 토론 결론: 상단 KPI 스트립이 핵심 숫자 노출 + 접힌 헤더에 순수익 1줄 요약)
   · 시트를 새로 열 때만 false 로 리셋 · 시트가 열려 있는 동안의 in-place 갱신(refreshLedgerDetail/Kpi/Upkeep)·재렌더에서는 현재 상태 유지 */
let ledgerTodayOpen = false;
/* 💵 v117 — 오늘 영수증 접기/펼치기: 상태 반전(또는 open 지정) → 시트 열려 있으면 refreshLedgerDetail() in-place morph(전체 재렌더 0 · 스크롤/노드 보존 · aria-expanded/▾▴/hidden 동기화) */
function ledgerTodayToggle(open){
  const cur = !!ledgerTodayOpen, want = (open === undefined) ? !cur : !!open;
  if(want === cur) return false;
  ledgerTodayOpen = want;
  try { SR.Audio.sfx('tap'); } catch(e){}
  if(G.sheetId === 'ledger' && baseSheetOpen()) return refreshLedgerDetail();
  return true;
}
/* 📅 v115 — 최근 7일 상세 요약 계산 단일 순수 헬퍼(최근 7일 표시 대상 = 정산 스냅샷 최근 6일 + 오늘 · 하드코딩 0)
   · 총매출 · 총 현실 비용 · 총 순수익 · 일평균 순수익 · 최고/최저 순수익 일 · 신호위반 합계 · 접촉사고 합계(건당 처리비 D.insurance.accidentFine 로 환산) */
function ledgerWeekDetailInfo(arr, t, tot){
  const a = Array.isArray(arr) ? arr : [];
  const n = a.length;
  let gross = 0, cost = 0, net = 0, hi = null, lo = null, vio = 0, acc = 0;
  const accUnit = Math.max(1, Math.round(Number((D.insurance && D.insurance.accidentFine) || 0)));
  for(let i = 0; i < n; i++){
    const d = a[i] || {}, isToday = (i === n - 1);
    const g = Math.max(0, Math.round(Number(d.gross) || 0)), c = Math.max(0, Math.round(Number(d.cost) || 0)), v = Math.round(Number(d.net) || 0);
    gross += g; cost += c; net += v;
    if(!hi || v > hi.net) hi = {day:d.day, net:v};
    if(!lo || v < lo.net) lo = {day:d.day, net:v};
    vio += Math.max(0, Math.floor(Number(isToday && t ? t.violations : d.violations) || 0));
    const af = Math.max(0, Math.round(Number(isToday && tot ? tot.accidentFines : d.accidentFines) || 0));
    acc += Math.round(af / accUnit);
  }
  return {days:n, gross:gross, cost:cost, net:net, avg:(n ? Math.round(net / n) : 0), hi:hi, lo:lo, vio:vio, acc:acc, hasVio:(vio > 0), hasAcc:(acc > 0)};
}
/* 🏆 v116 — 주간 상세 🏆 최고 / 📉 최저 순수익 행 탭 → 해당 날 최근 7일 막대 즉시 선택·포커스
   · ledgerBarSelect(day, true) — 시트 열려 있으면 refreshLedgerDetail() in-place morph 포함 · 이미 그 날이 선택돼 있어도 선택 고정
   · 새 .lg-bar-col 로 scrollIntoView({block:'nearest'}) + focus({preventScroll:true}) · 최근 7일 밖(막대 없음)이면 무변화 · 저장 키 0 */
function ledgerWeekJump(day){
  const sb = document.getElementById('sheetBody');
  const n = Number(day);
  if(!sb || !isFinite(n)) return false;
  const sel = '.lg-bars .lg-bar-col[data-bar-day="' + n + '"]';
  if(!sb.querySelector(sel)) return false;   // 그 날 막대가 최근 7일에 없음 — 안전 무시
  ledgerBarSelect(n, true);
  const nb = sb.querySelector(sel);
  if(!nb) return false;
  try { nb.scrollIntoView({block:'nearest'}); } catch(e){}
  try { nb.focus({preventScroll:true}); } catch(e){ try { nb.focus(); } catch(e2){} }
  return true;
}
/* 🧾 현실 가계부 시트 — 오늘 영수증 + 최근 7일 막대 + 최근 정산 영수증 */
function ledgerSheetHtml(){
  const L = G.ledger, t = L.today, tot = ledgerTotals(t);
  const rain = !!(W.moodCfg && W.moodCfg.rain === 1);
  const dateOf = dayLabel;   // v19 — 12/31 다음은 1/1 (월 경계 표기 수정)
  const row = (label, val, cls) => '<div class="lg-row' + (cls ? ' ' + cls : '') + '"><span>' + label + '</span><b>' + val + '</b></div>';
  const LV = G.life || lifeDefaults();
  const kind = vehKind(activeVehId());
  let h = '';
  // 📈 v101 — 가계부 상단 1줄 3칸 KPI 스트립(배달 · 순수익 · 신호위반 · 실제 오늘 값만 · 비버튼) · v104 단일 헬퍼
  {
    const kInfo = ledgerKpiInfo(t, tot);
    h += ledgerKpiStripHtml(kInfo);
    // 📉 v102 · 📅 v103 — 어제(비교 기준일) 정산 대비 순수익 증감 1줄 서브 힌트 · v104 ledgerDeltaInfo() 단일 헬퍼(실시간 갱신 공용)
    h += ledgerSubHtml(ledgerDeltaInfo(kInfo.kNet, L.history, G.day));
    // 🛵 v123/v124 — 오늘 건당 실수령 현실 체크 1줄(배달 > 0 · 매출 > 0 이면 건당 단가 병기 / 배달 0건 + 벌금·사고·주유·정비 선불 > 0 이면 penalty 경고 1줄 · class 없는 리프 div + data-lg-per-del → 노드 키 안정)
    h += ledgerPerDelHtml(ledgerPerDelInfo(t, tot));
  }
  h += '<div class="look-hero lg-hero"><div class="lh-nm">🧾 ' + dateOf(G.day) + ' (Day ' + G.day + ') · 오늘의 영수증</div>'
    + '<div class="lh-sub">아직 정산 전 · 밤 12시 넘김 또는 집에서 취침 때 정산돼요<br>현금 잔액 <b>' + U.won(G.cash) + '</b> · 오늘 순수익 <b>' + wonS(tot.net) + '</b></div>'
    + '<div class="lh-sub lg-life"><span>🧠 멘탈 <b>' + Math.round(LV.mental) + '</b></span><span>⭐ 평판 <b>' + Math.round(LV.rep) + '</b></span></div>'
    + '<div class="lh-sub lg-life lg-credit"><span>💳 신용 <b>' + creditScore() + '점</b> <small>' + creditGrade().name + '</small></span>'
      + '<span>📉 마통 ' + (((G.credit && G.credit.overdraft) || 0) > 0 ? '<b>−' + U.won(G.credit.overdraft) + '</b>' : '<b>0원</b>') + '</span>'
      + '<span>💳 카드 ' + (cardDebtAmt() > 0 ? '<b>−' + U.won(cardDebtAmt()) + '</b>' : '<b>0원</b>') + '</span>'
      + '<span>🚗 차 할부 ' + ((G.autoloan && G.autoloan.active) ? '<b>−' + U.won(G.autoloan.remaining) + '</b>' : '<b>0원</b>') + '</span></div>'
    + '<div class="lg-life-hint">' + lifeHint(LV) + '</div>'
    + '<div class="lg-life-hint lg-credit-hint">' + creditHint() + '</div></div>';
  // ── ⛽🔧🛡️ v20 유지비 상태 카드 — 주유 · 호출 주유 · 정비 (새 HUD 버튼 없이 이 시트에서만)
  h += '<div class="lg-status"><span class="lg-st-line">⛽ 연료 <b>' + (kind === 'heli' ? '—' : Math.round(fuelPct(kind)) + '%') + '</b>' + (kind === 'heli' ? ' <small>(헬기 제외)</small>' : '')
    + ' · 🔧 정비 <b>' + Math.round(LV.cond) + '%</b> · 🛡️ 무사고 <b>' + LV.ins.streak + '/' + D.insurance.streakDays + '일</b> · Lv.' + LV.ins.level + '</span>'
    + '<span class="lg-st-btns"><button class="btn sm cyan" data-refuel="1">⛽ 주유</button>'
    + (kind !== 'heli' ? '<button class="btn sm ghost" data-refuel="call">📞 호출 +' + U.won(D.fuel.callFee) + '</button>' : '')
    + '<button class="btn sm mint" data-repair="1">🔧 정비</button></span></div>';
  // ── 💵 v117 오늘 영수증: 44px↑ 접기/펼치기 헤더 버튼(접혀도 순수익 1줄 요약 · 본문 .lg-today-body[hidden]) → 배달 매출 → 현실 비용 → 진짜 순수익
  const tOpen = !!ledgerTodayOpen;
  // 💸 v118 — 접힌 오늘 영수증 헤더 미니 칩: 정산 때 현금으로 나갈 돈(cashDue) > 0 일 때만 '💸 ₩X' (0이면 미노출 · 좌/우 요약 밖 별도 자식 span → 등장/소멸에도 토글 노드·포커스 보존)
  const tdDue = (tot.cashDue > 0) ? '<span class="lg-td-due" data-lg-td-due="1" title="정산 시 현금에서 나갈 돈">💸 <b>' + U.won(tot.cashDue) + '</b></span>' : '';
  h += '<button type="button" class="lg-today-toggle" id="lgTodayToggle" data-lg-today-toggle="1" aria-expanded="' + (tOpen ? 'true' : 'false') + '" aria-controls="lgTodayBody">'
    + '<span class="lg-td-l"><span class="lg-td-t">💵 오늘 영수증</span> <span class="lg-td-d">(Day ' + G.day + ')</span></span>'
    + tdDue
    + '<span class="lg-td-r">순수익 <b' + (tot.net < 0 ? ' class="neg"' : '') + '>' + wonS(tot.net) + '</b> <span data-lg-td-chev="1" aria-hidden="true">' + (tOpen ? '▴' : '▾') + '</span></span>'
    + '</button><div class="lg-today-body" id="lgTodayBody" data-lg-today-body="1"' + (tOpen ? '' : ' hidden') + '><div class="lg-receipt">';
  h += row('<b>매출 합계</b>', U.won(tot.gross), 'plus');
  h += row('기본 배달료', U.won(t.base), 'sub');
  if(t.distPay > 0) h += row('거리 보상 (배달 ' + t.deliveries + '건)', U.won(t.distPay), 'sub');
  if(t.longPay > 0) h += row('🚀 장거리 할증', '+' + U.won(t.longPay), 'sub');
  if(t.superPay > 0) h += row('🚀 초장거리 보너스', '+' + U.won(t.superPay), 'sub');
  if(t.cakePay > 0) h += row('🎂 케이크 보너스', '+' + U.won(t.cakePay), 'sub');
  if(t.zonePay) h += row('🏷️ 구역 단가 보정 (v21)', wonS(t.zonePay), 'sub');
  if(t.signalPay > 0) h += row('신호 준수 보너스', '+' + U.won(t.signalPay), 'sub');
  if(t.boxPay > 0) h += row('배달통 Lv.' + G.boxLv + ' 보너스', '+' + U.won(t.boxPay), 'sub');
  if(t.weatherPay > 0) h += row('🌧️ 폭우 할증 (+35%)', '+' + U.won(t.weatherPay), 'sub');
  if(t.peakPay > 0) h += row('⏰ 피크타임 할증 (+15%)', '+' + U.won(t.peakPay), 'sub');
  if(t.tipPay > 0) h += row('🙏 고객 팁', '+' + U.won(t.tipPay), 'sub');
  if(t.adBonus > 0) h += row('📺 광고 보상 2배', '+' + U.won(t.adBonus), 'sub');
  // 🛡️ v99 — 📊 오늘의 장부 안전운전 요약: 연속 보너스 합계 행(0원도 표시) + 연속·최고·오늘 신호위반 1줄 메타(기존 safePay 행 흡수 · 중복 0) · v104 단일 헬퍼
  {
    const sInfo = ledgerSafeInfo(t);
    h += ledgerSafeRowHtml(sInfo);
    h += ledgerSafeMetaHtml(sInfo);
  }
  if(tot.eventGain > 0) h += row('🎭 현실 이벤트 수입', '+' + U.won(tot.eventGain), 'sub');
  if(tot.interest > 0) h += row('🏦 예적금 이자 (파킹·적금)', '+' + U.won(tot.interest), 'sub');
  const fuelRate = (D.ledger.fuelPerKm[kind] != null ? D.ledger.fuelPerKm[kind] : D.ledger.fuelPerKm.scooter) * newsFx().fuelMul;
  const foodDetail = tot.foodShort > 0 ? '식사 ' + U.won(tot.foodActual) + ' + 컵라면 ' + U.won(tot.foodShort) : '식사 ' + U.won(tot.foodActual);
  h += '<div class="lg-sum"><span>현실 비용</span><b>' + U.won(tot.cost) + '</b></div>';
  h += row('🛵 기름·충전 (' + tot.km + 'km × ₩' + (Math.round(fuelRate*100)/100).toLocaleString('ko-KR') + ')', U.won(tot.fuel), 'sub');
  h += row('🍚 식비 (' + foodDetail + ')', U.won(tot.food), 'sub');
  h += row('🏠 주거비 (' + tot.housingName + (tot.housingStage && tot.housingStage !== 'none' ? ' ' + tot.housingStageName : '') + ' 일할)', U.won(tot.housing), 'sub');
  h += '<div class="lg-hnote">' + housingBreakdownText() + (housingDaily().mortgage ? ' · 전세·자가는 월세 0 — 관리비만 일할, 주담대 원리금은 30일마다 상환돼요.' : ' · 전세·자가는 월세 0 — 관리비와 대출이자만 나가요.') + '</div>';
  h += row('🔧 소모품·수리비 (' + t.deliveries + '건 + ' + tot.km + 'km)', U.won(tot.repair), 'sub');
  if(tot.investFee > 0) h += row('📈 주식 매매 수수료 (0.25%)', U.won(tot.investFee), 'sub');
  if(tot.tax > 0) h += row('📈 증권거래세 (0.18%)', U.won(tot.tax), 'sub');
  if(tot.eventPay > 0) h += row('🎭 현실 이벤트 지출 (이미 결제)', U.won(tot.eventPay), 'sub');
  if(tot.odInterest > 0) h += row('💳 마통 이자 (잔액 가산 · 연 12% 일할)', U.won(tot.odInterest), 'sub');
  else if(((G.credit && G.credit.overdraft) || 0) > 0) h += row('💳 마통 이자 (오늘 예상 · 정산 때 잔액 가산)', '+' + U.won(overdraftDailyInterest(G.credit.overdraft)), 'sub');
  const vInsD = vehicleInsDaily(), vInsId = vehicleInsTopId(), vInsV = vInsId ? vehById(vInsId) : null;
  h += row('🛡️ 보험료 (무사고 Lv.' + LV.ins.level + (LV.ins.level ? ' · ' + Math.round(LV.ins.level * D.insurance.discountPerLvl * 100) + '% 할인' : '') + (creditInsDiscount() ? ' · 신용 5% 할인' : '') + (vInsD ? ' · 차량 ' + U.won(vInsD) + '/일' : '') + ')', U.won(tot.insurance), 'sub');
  if(vInsD) h += '<div class="lg-hnote">🚗 차량 등급 보험 — 소유 최고 등급 ' + (vInsV ? vInsV.icon + ' ' + vInsV.name : '') + ' +' + U.won(vInsD) + '/일 (최고 등급 1대만 적용 · 무사고·신용 할인은 기본 보험료에 적용)</div>';
  if(tot.carTax > 0) h += row('🚗 자동차세 (180일마다 연 2회)', U.won(tot.carTax), 'sub');
  if(tot.withheld > 0) h += row('💰 원천징수 3.3% (기납부 세액 · 이미 차감)', U.won(tot.withheld), 'sub');
  if(tot.capTax > 0) h += row('🏠 양도소득세 (매도 정산 차감 · 간이 22%)', U.won(tot.capTax), 'sub');
  if(tot.refiFee > 0) h += row('🏦 전세자금대출 대환 수수료 (잔액 0.5% · 이미 결제)', U.won(tot.refiFee), 'sub');
  if(tot.moveCost > 0) h += row('🏠 이사 비용 (이사 패키지·중개보수 · 이미 결제)', U.won(tot.moveCost), 'sub');
  if(tot.checklistCost > 0) h += row('📋 확정일자 인지대 (주민센터 · 이미 결제)', U.won(tot.checklistCost), 'sub');
  if(tot.jlDelinqPay > 0) h += row('🏦 전세자금대출 연체 이자 완납 (이미 결제)', U.won(tot.jlDelinqPay), 'sub');
  if(tot.fines > 0) h += row('🚨 신호위반 벌금 (이미 차감)', U.won(tot.fines), 'sub');   // 🚨 v105 — 0원이면 숨김(기존 변동 비용 행 패턴)
  if(tot.accidentFines > 0) h += row('💥 접촉사고 처리비 (이미 차감)', U.won(tot.accidentFines), 'sub');   // 💥 v106 — 0원이면 숨김(신호위반 벌금 행과 별도 · 명확히 구분)
  // v20 — 선불 합산 표시: 주유·정비·식사·이벤트는 결제할 때 이미 현금에서 빠졌다 (정산 때 이중 차감 0) · ⛽🔧 v107 단일 헬퍼
  h += ledgerPrepaidHtml(tot);
  h += '<div class="lg-hnote">🎭 이벤트·🍚 식사·⛽ 주유·🔧 정비는 결제할 때 현금에서 바로 빠졌어요 — 정산 때는 현실 비용에서 선불을 뺀 금액만 차감해요.</div>';
  // 💳 v25 카드 청구서 — 다음 결제일 예상 청구액 · 진행 중 할부 · 무연체 회복 진행률 (비용 아님: 이미 쓴 날 eventPay로 비용 처리됨)
  {
    const CDc = G.card || cardDefaults(), pv = cardBillPreview(), dleft = Math.max(0, CDc.nextBillDay - G.day);
    const tonight = (G.day + 1 >= CDc.nextBillDay), stk = CDc.cleanStreakDays || 0;
    h += '<div class="lg-cb"><div class="lg-cb-top"><span>💳 카드 청구서</span><b>' + U.won(pv.bill) + '</b></div>'
      + '<div class="lg-cb-sub">일시불 ' + U.won(pv.balance) + ' + 할부 회차 ' + U.won(pv.instSum) + ' + 미납 ' + U.won(pv.unpaid) + ' · ' + (daySane(CDc.nextBillDay) ? '결제일 ' + dayDN(CDc.nextBillDay, dleft) : '결제일 —') + '</div>'
      + (CDc.installments.length ? '<div class="lg-cb-sub">진행 중 할부 ' + CDc.installments.length + '건 · 남은 원금 ' + U.won(cardInstRemain()) + '</div>' : '')
      + '<div class="lg-cb-clean"><span>🛡️ 무연체 회복 <b>' + stk + '/' + D.card.cleanDays + '일</b></span><div class="lg-cb-bar"><i style="width:' + Math.round(stk / D.card.cleanDays * 100) + '%"></i></div><small>30일 달성 시 신용 +' + D.card.cleanBonus + '</small></div>'
      + (tonight && pv.bill > 0 ? '<div class="lg-cb-warn">⏰ 오늘 자정 정산 때 카드 청구서 ' + U.won(pv.bill) + '도 함께 자동 출금돼요 (생활비 정산 후 남은 현금에서)</div>' : '')
      + '</div>';
  }
  // 🚗 v26 차 할부 — 결제일 D-N · 잔액·회차 · 연체 경고 (비용 아님: 현금 → 할부 부채 상환 · 생활비 → 카드 → 차 할부 순서)
  {
    const ALo = G.autoloan || autoLoanDefaults();
    if(ALo.active){
      const dl = Math.max(0, (ALo.nextBillDay || 0) - G.day), ap = autoLoanDueParts(ALo);
      const apct = ALo.principal > 0 ? clamp(Math.round((ALo.principal - ALo.remaining) / ALo.principal * 100), 0, 100) : 0;
      const alTonight = (G.day + 1 >= ALo.nextBillDay), av = vehById(ALo.vehId);
      h += '<div class="lg-al' + (ALo.missCount ? ' warn' : '') + '"><div class="lg-al-top"><span>🚗 차 할부 · ' + (av ? av.icon + ' ' : '') + ALo.label + '</span><b>−' + U.won(ALo.remaining) + '</b></div>'
        + '<div class="lg-al-sub">연 ' + (ALo.apr * 100).toFixed(1) + '% · ' + ALo.monthsLeft + '/' + ALo.monthsTotal + '회 남음 · 월 ' + U.won(ALo.monthly) + ' · 이번 회차 ' + U.won(ap.due) + ' (이자 ' + U.won(ap.interest) + ') · 결제일 Day ' + ALo.nextBillDay + ' (D-' + dl + ')</div>'
        + '<div class="lg-al-bar"><i style="width:' + apct + '%"></i></div>'
        + (ALo.missCount ? '<div class="lg-al-warn">⚠️ 연체 ' + ALo.missCount + '/' + D.vehicleLoan.repoMiss + '회 — ' + D.vehicleLoan.repoMiss + '회 연체 시 차량 압류·회수 (스쿠터 복귀)</div>' : '')
        + (alTonight ? '<div class="lg-al-warn">⏰ 오늘 자정 정산 때 차 할부 ' + U.won(ap.due) + '도 자동 출금 (생활비 → 카드 청구서 다음 순서)</div>' : '')
        + '</div>';
    }
  }
  // 🏠 v29 주담대 원리금 — 납입일 D-N · 잔액·회차 · 원금/이자 분해 · 연체 경고 (원금은 빚 깊기 · 이자만 비용 · ⑥ 순서)
  {
    for(const it of mortgageActiveList()){
      const rec = it.rec, mg = it.mg, hm = D.homes.find(x => x.id === it.id);
      const dl = Math.max(0, (mg.nextPayDay || 0) - G.day), mp = mortgageDueParts(rec);
      const mpct = mg.principal > 0 ? clamp(Math.round((mg.principal - rec.loan.p) / mg.principal * 100), 0, 100) : 0;
      const mtTonight = (G.day + 1 >= mg.nextPayDay);
      h += '<div class="lg-mt' + (mg.missCount ? ' warn' : '') + '"><div class="lg-ct-top"><span>🏠 주담대 원리금 · ' + (hm ? hm.ic + ' ' + hm.name : it.id) + '</span><b>−' + U.won(rec.loan.p) + '</b></div>'
        + '<div class="lg-ct-sub">연 ' + (mg.apr * 100).toFixed(1) + '% · ' + mg.monthsLeft + '/' + mg.monthsTotal + '회 남음 · 월 원리금 ' + U.won(mp.due) + ' (원금 ' + U.won(mp.principalPart) + ' + 이자 ' + U.won(mp.interest) + ') · 납입일 Day ' + mg.nextPayDay + ' (D-' + dl + ')</div>'
        + '<div class="lg-mt-bar"><i style="width:' + mpct + '%"></i></div>'
        + (mg.missCount ? '<div class="lg-ct-warn">⚠️ 연체 ' + mg.missCount + '/' + D.mortgage.auctionMiss + '회 — ' + D.mortgage.auctionMiss + '회 연체 시 경매 (시세 ' + Math.round(D.mortgage.auctionRate * 100) + '% 매각 · 대출 상환 후 차액 지급 · 거주지 상실)</div>' : '')
        + (mtTonight ? '<div class="lg-ct-warn">⏰ 오늘 자정 정산 때 주담대 원리금 ' + U.won(mp.due) + '도 자동 출금 (생활비 → 건보 → 카드 → 차 할부 → 종소세 다음 ⑥ 순서 · 이자 우선 → 원금 차감)</div>' : '')
        + '</div>';
    }
  }
  // 🚗 v27 다음 자동차세 D-N & 금액 (보유 bike·super·heli 합산 · 180일마다 연 2회)
  {
    const CLt = G.carLife || carLifeDefaults(), tdue = carTaxDue();
    if(tdue > 0){
      const dl = Math.max(0, (CLt.nextTaxDay || 0) - G.day), ctTonight = (G.day + 1 >= CLt.nextTaxDay);
      const parts = D.carLife.eligible.filter(id => G.vehicles.indexOf(id) >= 0 && (D.carLife.tax[id] || 0) > 0).map(id => { const vv = vehById(id); return (vv ? vv.icon + ' ' : '') + U.won(D.carLife.tax[id]); });
      h += '<div class="lg-ct"><div class="lg-ct-top"><span>🚗 다음 자동차세</span><b>' + U.won(tdue) + '</b></div>'
        + '<div class="lg-ct-sub">' + (daySane(CLt.nextTaxDay) ? '납부일 ' + dayDN(CLt.nextTaxDay, dl) + ' · ' : '') + D.carLife.taxCycleDays + '일마다(연 2회) · ' + parts.join(' + ') + '</div>'
        + (ctTonight ? '<div class="lg-ct-warn">⏰ 오늘 자정 정산 때 자동차세 ' + U.won(tdue) + '도 함께 부과돼요 (생활비 정산과 같은 단계 · 현금에서 차감)</div>' : '')
        + '</div>';
    }
  }
  // 🧾 v28 지역 건강보험 D-N · 종합소득세 D-N (원천징수 3.3% 기납부 현황)
  {
    const TLl = G.taxLife || taxLifeDefaults(), nv = nhiPreview(), pvT = incomeTaxPreview();
    const dN = nv.dLeft, dT = pvT.dLeft, nTonight = (G.day + 1 >= TLl.nextNhiDay), tTonight = (G.day + 1 >= TLl.nextTaxDay);
    h += '<div class="lg-tx"><div class="lg-ct-top"><span>🏥 지역 건강보험료</span><b>' + U.won(nv.amount) + '</b></div>'
      + '<div class="lg-ct-sub">' + (daySane(TLl.nextNhiDay) ? '납부일 ' + dayDN(TLl.nextNhiDay, dN) + ' · ' : '') + D.taxLife.nhi.cycleDays + '일마다 · 기본 ' + U.won(D.taxLife.nhi.base) + ' + 월소득 3.5% + 재산 0.05% (하한 ' + U.won(D.taxLife.nhi.min) + ' · 상한 ' + U.won(D.taxLife.nhi.max) + ')</div>'
      + (nTonight ? '<div class="lg-ct-warn">⏰ 오늘 자정 정산 때 지역 건강보험료 ' + U.won(nv.amount) + '도 자동 출금 (생활비 다음 → 카드 청구서 전)</div>' : '')
      + '</div>';
    h += '<div class="lg-tx"><div class="lg-ct-top"><span>🧾 종합소득세 (' + (pvT.settle < 0 ? '예상 환급' : pvT.settle > 0 ? '예상 추가 납부' : '예상 정산') + ')</span><b class="' + (pvT.settle < 0 ? 'good' : '') + '">' + (pvT.settle < 0 ? '+' : '') + U.won(Math.abs(pvT.settle)) + '</b></div>'
      + '<div class="lg-ct-sub">' + (daySane(TLl.nextTaxDay) ? '납부일 ' + dayDN(TLl.nextTaxDay, dT) + ' · ' : '') + D.taxLife.incomeTax.cycleDays + '일마다(연 1회) · 산출세액 ' + U.won(pvT.gross) + ' (과세표준 ' + U.won(pvT.taxable) + ' × 6%/15%) − 기납부 원천징수 3.3% ' + U.won(pvT.withheld) + '</div>'
      + (tTonight ? '<div class="lg-ct-warn">⏰ 오늘 자정 정산 때 종합소득세 정산 (' + (pvT.settle < 0 ? '환급 +' + U.won(pvT.refund) : '추가 납부 ' + U.won(pvT.due)) + ') 들어와요</div>' : '')
      + '</div>';
    // 🏠 v32 재산세 (연 1회) — 다음 납부 D-N · 예상 연세액 · 공시비율/1주택 특례
    {
      const PTl = propertyTaxOf(), pvp = propertyTaxPreview(), dP = pvp.dLeft, pTonight = (G.day + 1 >= PTl.nextDueDay);
      h += '<div class="lg-tx"><div class="lg-ct-top"><span>🏠 재산세 (연 1회)</span><b>' + U.won(pvp.total + pvp.unpaid) + '</b></div>'
        + '<div class="lg-ct-sub">' + (daySane(PTl.nextDueDay) ? '납부일 ' + dayDN(PTl.nextDueDay, dP) + ' · ' : '') + D.propertyTax.cycleDays + '일마다(연 1회) · '
        + (pvp.count ? '자가 ' + pvp.count + '채 시세 ' + U.won(pvp.value) + ' × 공정시장가액비율 ' + Math.round(pvp.fairRatio * 100) + '%' + (pvp.single ? ' (1주택 특례)' : ' (다주택)') + ' = 과세표준 ' + U.won(pvp.taxable) + ' · 본세 ' + U.won(pvp.base) + ' + 도시지역분 ' + U.won(pvp.cityArea) + ' + 지방교육세 ' + U.won(pvp.edu) : '자가 없음 — 보유세 0원 (전세·월세는 0원)')
        + (pvp.unpaid > 0 ? ' · 미납 이월 ' + U.won(pvp.unpaid) : '') + '</div>'
        + (pTonight ? '<div class="lg-ct-warn">⏰ 오늘 자정 정산 때 재산세 ' + U.won(pvp.total + pvp.unpaid) + '도 자동 출금' + (pvp.count ? ' (주담대 다음 ⑦ 순서)' : '') + '</div>' : '')
        + '</div>';
    }
    // 🛡️ v33 전세 보증금 보호 상태 (1줄) — 전세 거주 시 안전/역전세 주의 · 보험 · 갱신 D-N
    {
      const jq = jeonseGuardQuote();
      h += '<div class="lg-tx' + (jq && jq.risk ? ' warn' : '') + '"><div class="lg-ct-top"><span>🛡️ 전세 보증금 보호</span><b>' + (jq ? (jq.risk ? '⚠️ 역전세 주의' : '✅ 안전') : '— 전세 없음') + '</b></div>'
        + '<div class="lg-ct-sub">' + (!jq
            ? '전세 거주 주택 없음 — 월세·자가는 해당 없음 (보증보험·계약갱신은 전세 전용)'
            : '전세 보증금 ' + U.won(jq.deposit) + ' · 시세 ' + U.won(jq.market) + ' × ' + Math.round(D.jeonseGuard.riskFactor * 100) + '% = ' + U.won(jq.safeLine) + (jq.risk ? ' &lt; 보증금 (부족 ' + U.won(jq.gap) + ')' : ' ≥ 보증금')
              + ' · 보증보험 ' + (jq.covered ? '가입 중 (만료 D-' + jq.insuredDLeft + ')' : '미가입')
              + ' · ' + (jq.renewalUsed ? '갱신 청구권 사용 완료' : jq.renewalReady ? '🔄 갱신 시기 도래' : '갱신 Day ' + jq.renewalDay + ' (D-' + jq.renewalDLeft + ')'))
        + '</div></div>';
    }
    // 🏠 v40 집주인 실거주 이사 D-N 카운트다운 1줄 — moveOutDay > 0일 때만
    {
      const JGm = G.jeonseGuard;
      if(JGm && JGm.ownerOccupy && (JGm.moveOutDay || 0) > 0){
        const md = Math.round(JGm.moveOutDay), mdl = Math.max(0, md - G.day), Pmv = D.jeonseGuard;
        h += '<div class="lg-tx warn"><div class="lg-ct-top"><span>🏠 집주인 실거주 · 이사 카운트다운</span><b>D-' + mdl + '</b></div>'
          + '<div class="lg-ct-sub">이사 기한 Day ' + md + ' (D-' + mdl + ' · 통보일 Day ' + (JGm.moveNoticeDay || 0) + ' · ' + Pmv.moveOutDays + '게임일) · 기한이 지나면 자동 이사 · 이사 비용 패키지 📦 포장이사 ' + U.won(Pmv.movePackingCost) + ' / 🚚 용달 ' + U.won(Pmv.moveVanCost) + ' · 🧹 입주청소 ' + U.won(Pmv.moveCleanCost) + ' · 새 전월세 계약 중개보수 보증금 × ' + (Pmv.moveBrokerLow * 100).toFixed(1) + '% (' + U.won(Pmv.moveBrokerCut) + ' 미만) / ' + (Pmv.moveBrokerHigh * 100).toFixed(1) + '% (' + U.won(Pmv.moveBrokerCut) + ' 이상) — 예적금 🛡️ 카드·한빛부동산에서 이사 실행</div></div>';
      }
    }
    // 🏠 v40 오늘 이사 완료 내역 (이사 실행 시 1회 기록 · 비용은 선불 처리)
    {
      const mvs = Array.isArray(t.moveOut) ? t.moveOut : [];
      for(const mv of mvs){
        const sub = mv.downgraded
          ? '💸 현금 부족 → 안전 다운그레이드 · ' + mv.downgradeLabel + (mv.downgradeDue > 0 ? ' (보증금 ' + U.won(mv.downgradeDue) + ' · 월세 ' + U.won(mv.downgradeRent) + ' + 관리비 ' + U.won(mv.downgradeMgmt) + ')' : ' (계약 0 · 월 ' + U.won((mv.downgradeRent || 0) + (mv.downgradeMgmt || 0)) + ' 임시 숙소)') + ' · 셀프 이사 ₩0 · 잔여 현금 ' + U.won(mv.cashAfter)
          : (mv.packing ? '📦 포장이사 ' + U.won(mv.packingCost) : '🚚 용달 ' + U.won(mv.vanCost)) + (mv.clean ? ' + 🧹 입주청소 ' + U.won(mv.cleanCost) : ' · 청소 생략') + ' = ' + U.won(mv.cost) + ' · 잔여 현금 ' + U.won(mv.cashAfter);
        h += '<div class="lg-tx"><div class="lg-ct-top"><span>🏠 이사 완료 · ' + (mv.name || mv.homeId) + ' → ' + mv.pkgName + '</span><b>' + (mv.cost > 0 ? '−' + U.won(mv.cost) : '₩0') + '</b></div>'
          + '<div class="lg-ct-sub">보증금 ' + U.won(mv.deposit) + ' → 즉시 반환 ' + U.won(mv.immediate) + (mv.pending > 0 ? ' (⏳ 30% ' + U.won(mv.pending) + ' 반환 대기)' : '') + (mv.jlRepaid > 0 ? ' → 🏦 전세대출 선순위 상환 ' + U.won(mv.jlRepaid) : '') + (mv.jrRepaid > 0 ? ' → 🆘 구상권 자동 상환 ' + U.won(mv.jrRepaid) + (mv.jrCleared ? ' (🎉 전액 완납' + ((mv.jrCredit || 0) > 0 ? ' · 💳 신용 +' + mv.jrCredit : '') + ')' : ' · 남은 잔여 원금 ' + U.won(mv.jrLeft || 0)) : '') + ' → 현금 ' + U.won(mv.cashBack) + ' · ' + sub + ' · 🧠 멘탈 −' + mv.mental + ' · ' + mv.joke + '</div></div>';
      }
      const brs = Array.isArray(t.moveBroker) ? t.moveBroker : [];
      for(const bm of brs){
        h += '<div class="lg-tx"><div class="lg-ct-top"><span>🏷️ 새 집 계약 중개보수 · ' + (bm.name || bm.homeId) + ' (' + (bm.stage === 'jeonse' ? '전세' : '월세') + ')</span><b>−' + U.won(bm.fee) + '</b></div>'
          + '<div class="lg-ct-sub">보증금 ' + U.won(bm.deposit) + ' × ' + (bm.rate * 100).toFixed(1) + '% = ' + U.won(bm.fee) + ' (100원 반올림) · 이사 후 첫 전월세 계약 1회 · 중개보수는 이사 비용에 선불 합산</div></div>';
      }
    }
    // 🚚 v59 이사 예약 정산·취소·무산 내역 (선불 처리 · 이중 차감 0)
    {
      const mbs = Array.isArray(t.moveBooking) ? t.moveBooking : [];
      for(const bk of mbs){
        if(bk.kind === 'settle'){
          const sub = (bk.downgraded ? '💸 현금 부족 → ' + (bk.originalQuote || '') + ' ' + U.won(bk.originalCost || 0) + '에서 자동 변경 · ' : '') + (bk.quoteId ? bk.quoteName : '') + ' ' + U.won(bk.quoteCost || bk.cost)
            + (bk.damage > 0 ? ' + 💥 파손 배상 ' + U.won(bk.damagePaid || 0) + (bk.damageShort > 0 ? ' (미납 ' + U.won(bk.damageShort) + ')' : '') + ' (파손 ' + U.won(bk.damage) + ') · ' + (bk.joke2 || '') : ' · 파손 0')
            + ' = ' + U.won(bk.cost) + ' (선불 처리 · 이중 차감 0) · D-0 입주일 정산 → ' + (bk.name || bk.homeId) + ' ' + bk.stageName + ' 입주'
            + (bk.mental ? ' · 🧠 ' + (bk.mental > 0 ? '+' + bk.mental : '−' + (-bk.mental)) : '') + (bk.energy ? ' · ⚡ −' + (-bk.energy) : '')
            + ' · 📋 입주 체크리스트 D+' + D.moveChecklist.deadlineDays + ' 오픈' + (bk.checklistDeadline ? ' (Day ' + bk.checklistDeadline + ' 마감)' : '') + ' · 잔여 현금 ' + U.won(bk.cashAfter || 0) + ' · ' + (bk.joke || '');
          h += '<div class="lg-tx"><div class="lg-ct-top"><span>🚚 이사 정산 · ' + (bk.name || bk.homeId) + ' ' + bk.stageName + ' · ' + bk.quoteName + '</span><b>−' + U.won(bk.cost) + '</b></div>'
            + '<div class="lg-ct-sub">' + sub + '</div></div>';
        } else if(bk.kind === 'cancel' || bk.kind === 'change'){
          h += '<div class="lg-tx warn"><div class="lg-ct-top"><span>🚚 이사 예약 ' + (bk.kind === 'change' ? '변경' : '취소') + ' 위약금 · ' + (bk.name || bk.homeId) + ' ' + bk.stageName + '</span><b>−' + U.won(bk.cost) + '</b></div>'
            + '<div class="lg-ct-sub">D-' + Math.max(0, bk.dLeft || 0) + ' ' + (bk.kind === 'change' ? '변경' : '취소') + ' 위약금 ' + Math.round((bk.rate || 0) * 100) + '% = ' + U.won(bk.penalty || bk.cost) + ' (' + (bk.quoteName || '') + ') · D-2 이상 무료 · 선불 처리(이중 차감 0) · ' + (bk.joke || '') + '</div></div>';
        } else if(bk.kind === 'failed'){
          h += '<div class="lg-tx warn"><div class="lg-ct-top"><span>💸 이사 예약 무산 · ' + (bk.name || bk.homeId) + ' ' + bk.stageName + '</span><b>₩0</b></div>'
            + '<div class="lg-ct-sub">D-0 정산 때 현금 부족 — 필요 ' + U.won((bk.need || 0) + (bk.quoteCost || 0)) + ' · 보유 현금 ' + U.won(bk.cash || 0) + ' · 차감 0 · 위약금 0 · ' + (bk.joke || '') + '</div></div>';
        }
      }
    }
    // 📋 v45 입주 체크리스트 현황 · 오늘 완료 · 대항력 미확보 분쟁 페널티 (활성·기록 있을 때만)
    {
      const mcq = moveChecklistQuote();
      if(mcq){
        const itemTxt = D.moveChecklist.items.map(it => (mcq.done[it.id] > 0 ? '✓' : '○') + ' ' + it.name).join(' · ');
        const stTxt = mcq.allDone ? '4/4 완료' : (mcq.dLeft > 0 ? mcq.doneCount + '/' + mcq.total + ' · D-' + mcq.dLeft : (mcq.overdue ? mcq.doneCount + '/' + mcq.total + ' · D+7 경과' : mcq.doneCount + '/' + mcq.total + ' · D-0'));
        h += '<div class="lg-tx' + (mcq.missed && !mcq.allDone ? ' warn' : '') + '"><div class="lg-ct-top"><span>📋 입주 체크리스트 (' + stTxt + ')</span><b>' + (mcq.allDone ? '올클리어' : (mcq.missed ? '⚠️ 대항력 미확보' : mcq.doneCount + '/' + mcq.total)) + '</b></div>'
          + '<div class="lg-ct-sub">' + mcq.stageName + ' 입주 · ' + mcq.name + ' · Day ' + mcq.startDay + ' → D+' + D.moveChecklist.deadlineDays + ' 마감 Day ' + mcq.deadlineDay + ' · ' + itemTxt + ' · 확정일자 인지대 ' + U.won(D.moveChecklist.stampCost) + ' 1회 · 예적금 🛡️ 카드·한빛부동산에서 1탭 완료'
          + (mcq.missed && !mcq.allDone ? ' · ⚠️ D+7 경과 — 역전세/보증금 반환 분쟁 시 반환 대기 +' + D.moveChecklist.lateExtraDays + '일 · 🧠 멘탈 −' + D.moveChecklist.lateMental : '') + '</div></div>';
      }
      const mcs = Array.isArray(t.checklist) ? t.checklist : [];
      for(const mc of mcs){
        h += '<div class="lg-tx"><div class="lg-ct-top"><span>📋 확정일자 인지대 · ' + (mc.name || mc.homeId) + '</span><b>' + (mc.cost > 0 ? '−' + U.won(mc.cost) : '₩0') + '</b></div>'
          + '<div class="lg-ct-sub">주민센터·인터넷등기소 확정일자 부여 인지대 ' + U.won(mc.cost) + ' · 우선변제권 확보 · 1회 결제 · 이미 결제(이중 차감 0)</div></div>';
      }
      const mcds = Array.isArray(t.mcDispute) ? t.mcDispute : [];
      for(const dp of mcds){
        h += '<div class="lg-tx warn"><div class="lg-ct-top"><span>📋 대항력 미확보 분쟁 페널티</span><b>' + (dp.kind === 'maturity' ? '🧠 멘탈 −' + dp.mental : '반환 대기 +' + dp.extraDays + '일 · 🧠 멘탈 −' + dp.mental) + '</b></div>'
          + '<div class="lg-ct-sub">입주 체크리스트 D+7 미완료 상태에서 역전세/보증금 반환 분쟁 발생 · ' + (dp.name || dp.homeId || '') + ' · 전입신고·확정일자를 미리 끝냈으면 피할 수 있었어요</div></div>';
      }
    }
    // ⏳ 🛡️ v34 반환 대기 보증금 1줄 — 역전세 퇴거 30% 미수금 (pendingDeposit > 0일 때만)
    {
      const JGp = G.jeonseGuard; const pd = JGp ? Math.max(0, Math.round(JGp.pendingDeposit || 0)) : 0;
      if(pd > 0){
        const prd = JGp.pendingReturnDay || 0, pdl = Math.max(0, prd - G.day);
        h += '<div class="lg-tx warn"><div class="lg-ct-top"><span>⏳ 반환 대기 보증금</span><b>' + U.won(pd) + '</b></div>'
          + '<div class="lg-ct-sub">역전세 임대인 반환 지연 미수금 · Day ' + prd + ' (D-' + pdl + ') 정산 때 자동 회수 → 🏦 전세대출 선순위 상환 후 현금 입금 + ⏳ 지연이자 약 ' + U.won(jeonsePendingInterest(pd, 0)) + ' (연 ' + (D.jeonseGuard.pendingInterestRate * 100).toFixed(1) + '% 일할 ' + D.jeonseGuard.pendingDays + '일 · 회수일 지나면 일할 가산) · 미수 채권이라 순자산에 포함</div></div>';
      }
    }
    // 🏦 v35/v36/v37 전세자금대출 1줄 — 잔액 > 0일 때만 (30일 주기 이자 · 변동금리 예고 · 유예 · 퇴거 선순위 상환)
    {
      const JLl = G.jeonseLoan, jlBal = JLl ? Math.max(0, Math.round(JLl.principal || 0)) : 0;
      if(jlBal > 0){
        const jlq = jeonseLoanQuote(), jlr = JLl.rate || jeonseLoanApr(), jlP = JLl.nextPayDay || 0, jlD = Math.max(0, jlP - G.day);
        const jlVar = jlq.varRate, jlNews = jlq.newsAdd;
        const cycNow = jeonseLoanCycleInterest(jlBal, jlr), cycNext = jlq.cycleInterest, cycDiff = cycNext - cycNow;
        const varChg = Math.abs(jlVar - jlr) > 1e-9;
        h += '<div class="lg-tx' + (jlq.delinquent ? ' warn' : '') + '"><div class="lg-ct-top"><span>🏦 전세자금대출 <i class="jl-badge">📈 변동</i>' + (jlq.eodActive ? ' <i class="jl-badge eod">🚨 기한이익상실 예고 (D-' + jlq.eodDLeft + ')</i>' : (jlq.delinquent ? ' <i class="jl-badge delinq">⚠️ 연체 중</i>' : '')) + '</span><b>−' + U.won(jlBal) + '</b></div>'
          + '<div class="lg-ct-sub">연 ' + (jlr * 100).toFixed(1) + '% · 📈 변동금리 다음 납입일 연 ' + (jlVar * 100).toFixed(1) + '% (기준금리 속보 ' + (jlNews === 0 ? '0' : (jlNews > 0 ? '+' : '−') + Math.abs(jlNews * 100).toFixed(1) + '%p') + ' · 하한 ' + (D.jeonseLoan.varFloor * 100).toFixed(1) + '% / 상한 ' + (D.jeonseLoan.varCap * 100).toFixed(1) + '% 클램프) · 이자 납부일 Day ' + jlP + ' (D-' + jlD + ') · 이번 이자 ' + U.won(cycNext) + ' (일 약 ' + U.won(jeonseLoanDailyInterest(jlBal, jlq.effRate)) + ')' + ((jlq.delinquent || (JLl.overdueCount || 0) > 0) ? ' · ⚠️ 연체 활성 ' + jlq.delinquencies + '회(누적 ' + (JLl.overdueCount || 0) + '회)' : '') + ' · 대환 ' + (jlq.refiCount || 0) + '회 · 지연 유예 ' + (jlq.defer ? jlq.defer.deferCount : 0) + '/' + D.jeonseLoan.deferMax + '회' + (jlq.workoutCount > 0 ? ' · 약정 유예 ' + jlq.workoutCount + '/' + jlq.workoutMax + '회' : '') + ' · 🏦 만기 Day ' + ((jlq.ext && jlq.ext.maturityDay) || 0) + ' (D-' + ((jlq.ext && jlq.ext.maturityDLeft) || 0) + ') · 연장 ' + ((jlq.ext && jlq.ext.extCount) || 0) + '회 · 30게임일마다 자동 출금 · 전세 퇴거 시 반환 보증금에서 선순위 상환</div>'
          + (jlq.delinquent ? '<div class="lg-ct-warn">⚠️ 연체 이자 미납 ' + U.won(jlq.unpaidInterest) + ' (활성 연체 ' + jlq.delinquencies + '회 · 누적 ' + (JLl.overdueCount || 0) + '회 · Day ' + jlq.delinqSinceDay + '~) — 연체 기간 동안 가산금리 연 +' + (D.jeonseLoan.delinqPenalty * 100).toFixed(1) + '%p (적용 연 ' + (jlq.effRate * 100).toFixed(1) + '% · 연체분 ' + U.won(jlq.penaltyInterest) + ') · 💳 신용 −' + D.jeonseLoan.penalty + ' · 🧠 멘탈 −' + D.jeonseLoan.delinqMental + ' · 저금리 대환·추가 대출 제한 · 예적금 🏦 카드에서 [연체 이자 완납] 1탭' + (jlq.delinqWarn ? ' · ⚠️ 대출 연체로 보증 갱신 위험 (' + jlq.delinqWarnCount + '회↑)' : '') + '</div>' : '')
          + (jlq.eodActive ? '<div class="lg-ct-warn">🚨 <b>기한이익상실 예고 (EOD)</b> — 기한 Day ' + jlq.eodDay + ' (D-' + jlq.eodDLeft + ') · 활성 연체 ' + jlq.delinquencies + '회(누적 ' + (JLl.overdueCount || 0) + '회 · ' + jlq.eodCount + '회↑) · 미납 연체 이자 ' + U.won(jlq.unpaidInterest) + ' · 방어 ① 연체 이자 일괄 완납 ' + U.won(jlq.unpaidInterest) + '(현금 ' + U.won(G.cash) + ') ② 긴급 분할상환 약정 계약금 ' + U.won(jlq.workout ? jlq.workout.fee : 0) + '(' + (jlq.workout ? jlq.workout.used : 0) + '/' + jlq.workoutMax + '회) · 기한 도과 시 💳 신용 −' + jlq.eodCreditPenalty + ' · 🧠 멘탈 −' + jlq.eodMental + ' · 🚫 보증 거절 · 강제 퇴거</div>' : '')
          + (varChg ? '<div class="lg-ct-warn">📈 변동금리 예고 — 기준금리 속보(' + (jlNews > 0 ? '인상 +' : '인하 −') + Math.abs(jlNews * 100).toFixed(1) + '%p)로 다음 납입일(Day ' + jlP + ') 연 ' + (jlr * 100).toFixed(1) + '% → ' + (jlVar * 100).toFixed(1) + '% · 이자 ' + U.won(cycNow) + ' → ' + U.won(cycNext) + ' (' + (cycDiff >= 0 ? '+' : '−') + U.won(Math.abs(cycDiff)) + ') · 납입일 반영(소급 0)</div>' : '')
          + (JLl.deferSurcharge ? '<div class="lg-ct-warn">⏳ 납입 유예 적용 중 — 다음 이자(Day ' + jlP + ')에 유예 가산금리 연 +' + (D.jeonseLoan.deferAprAdd * 100).toFixed(1) + '%p 1회 (' + U.won(jeonseLoanDeferFee(jlBal)) + ') 가산 예정</div>' : '')
          + (jlq.defer && jlq.defer.pending > 0 ? '<div class="lg-ct-sub">⏳ 반환 대기 보증금 ' + U.won(jlq.defer.pending) + ' · Day ' + jlq.defer.pendingReturnDay + ' (D-' + jlq.defer.pendingDLeft + ') 회수 → 🏦 전세대출 선순위 상환 후 남은 금액 현금 · ' + (jlq.defer.canDefer ? '납입 유예 1회 가능' : '유예 사용 완료') + '</div>' : '')
          + '</div>';
      }
      if((t.jlDelinqPay || 0) > 0){
        h += '<div class="lg-tx"><div class="lg-ct-top"><span>🏦 전세자금대출 연체 이자 완납</span><b>−' + U.won(t.jlDelinqPay) + '</b></div>'
          + '<div class="lg-ct-sub">연체 상태 해제 · 연체 가산금리 연 +' + (D.jeonseLoan.delinqPenalty * 100).toFixed(1) + '%p 제거 · 💳 신용 +' + (t.jlDelinqCredit || 0) + ' 회복 → ' + creditScore() + '점 · 이미 결제(이중 차감 0) · 현재 미납 연체 이자 ' + U.won(G.jeonseLoan ? (G.jeonseLoan.unpaidInterest || 0) : 0) + ' · 남은 연체 횟수 ' + (G.jeonseLoan ? (G.jeonseLoan.delinquencies || 0) : 0) + '회</div></div>';
      }
      if((t.jlWorkoutPay || 0) > 0){
        h += '<div class="lg-tx"><div class="lg-ct-top"><span>🛠️ 긴급 분할상환 약정 계약금</span><b>−' + U.won(t.jlWorkoutPay) + '</b></div>'
          + '<div class="lg-ct-sub">계약금이 미납 연체 이자에 충당(빚 감소 · 비용 아님 · 이미 결제 · 이중 차감 0) · 활성 연체 1회(누적 ' + (G.jeonseLoan ? (G.jeonseLoan.overdueCount || 0) : 0) + '회)로 리셋 · 🚨 기한이익상실 예고 해제 · 약정 유예 ' + ((G.jeonseLoan && G.jeonseLoan.workoutCount) || 1) + '/' + D.jeonseLoan.workoutMax + '회 · 🧠 멘탈 −' + D.jeonseLoan.workoutMental + ' · 현재 미납 연체 이자 ' + U.won(G.jeonseLoan ? (G.jeonseLoan.unpaidInterest || 0) : 0) + '</div></div>';
      }
    }
    // 🆘 v55 구상권 분할 상환 — 오늘 자동 출금 · 조기 상환 · 이관 내역 (이미 현금 차감 · 이자만 비용 · 이중 차감 0)
    {
      if((t.jrPay || 0) > 0 || (t.jrInterest || 0) > 0){
        const rqT = jeonseRecoveryQuote();
        h += '<div class="lg-tx' + (rqT.overdue ? ' warn' : '') + '"><div class="lg-ct-top"><span>🆘 구상권 분할 상환 (30일 자동 출금)</span><b>−' + U.won(t.jrPay || 0) + '</b></div>'
          + '<div class="lg-ct-sub">원금 ' + U.won(Math.max(0, (t.jrPay || 0) - (t.jrInterest || 0))) + ' + 이자 ' + U.won(t.jrInterest || 0) + ' (연 ' + (rqT.apr * 100).toFixed(1) + '% ÷ 12 · 100원 반올림 · 이자만 비용 · 원금은 구상권 잔액 차감) · 남은 잔여 원금 ' + U.won(rqT.debt) + ' · 연속 성실 납부 ' + rqT.streak + '회 · 다음 납입일 Day ' + rqT.nextPayDay + ' (D-' + rqT.dLeft + ')' + (rqT.overdue ? ' · ⚠️ 구상권 지연 경고' : '') + (t.jrCredit ? ' · 💳 신용 +' + t.jrCredit + ' 회복 → ' + creditScore() + '점' : '') + '</div></div>';
      }
      if((t.jrPrepay || 0) > 0){
        h += '<div class="lg-tx"><div class="lg-ct-top"><span>🆘 구상권 조기 상환</span><b>−' + U.won(t.jrPrepay) + '</b></div>'
          + '<div class="lg-ct-sub">원금 직접 상환(수수료 0 · 비용 아님 · 이미 결제 · 이중 차감 0) · 남은 잔여 원금 ' + U.won(G.jeonseRecovery ? (G.jeonseRecovery.residualDebt || 0) : 0) + ((t.jrCredit || 0) > 0 ? ' · 💳 신용 +' + t.jrCredit + ' 회복 → ' + creditScore() + '점' : '') + (G.jeonseRecovery && G.jeonseRecovery.clearedDay === G.day && !(G.jeonseRecovery.residualDebt > 0) ? ' · 🎉 전액 완납 정상 종결' : '') + '</div></div>';
      }
      if((t.jrRefundPay || 0) > 0){
        h += '<div class="lg-tx"><div class="lg-ct-top"><span>🆘 구상권 즉시 반환 자동 상환</span><b>−' + U.won(t.jrRefundPay) + '</b></div>'
          + '<div class="lg-ct-sub">전세 퇴거·월세 전환·단계 이동 즉시 반환 보증금 잉여에서 자동 상환(' + (t.jrRefundCount || 0) + '건 · 회수 시 자동 상환 ON · 비용 아님 · 이미 차감 · 이중 차감 0) · 남은 잔여 원금 ' + U.won(G.jeonseRecovery ? (G.jeonseRecovery.residualDebt || 0) : 0) + ((t.jrRefundCleared || 0) > 0 ? ' · 🎉 전액 완납 ' + t.jrRefundCleared + '건' : '') + ((t.jrRefundCredit || 0) > 0 ? ' · 💳 신용 +' + t.jrRefundCredit + ' 회복 → ' + creditScore() + '점' : '') + '</div></div>';
      }
      const jrStarts = Array.isArray(t.jrStart) ? t.jrStart : [];
      for(const js of jrStarts){
        h += '<div class="lg-tx"><div class="lg-ct-top"><span>🆘 기한이익상실 대위변제 → 구상권 이관' + (js.homeName ? ' · ' + js.homeName : '') + '</span><b>' + U.won(js.total || js.debt) + '</b></div>'
          + '<div class="lg-ct-sub">' + (js.sourceLabel || '') + ' · 잔여 원금 ' + U.won(js.debt) + ' → 30게임일 주기 원리금 균등 · ' + js.termMonths + '개월 · 월 ' + U.won(js.monthly) + ' · 첫 납입일 Day ' + js.nextPayDay + ' · 연 ' + (D.jeonseRecovery.apr * 100).toFixed(1) + '% · 빚으로 차감(순자산 항등식) · 6/12/24개월 선택 · 조기 상환 가능</div></div>';
      }
    }
    // 🔄 🏦 v36 오늘 전세 → 월세 전환 내역 (전환 시 1회 기록 · 비용 아님)
    {
      const convs = Array.isArray(t.jlConv) ? t.jlConv : [];
      for(const cv of convs){
        h += '<div class="lg-tx"><div class="lg-ct-top"><span>🔄 전세 → 월세 전환 · ' + (cv.name || cv.homeId) + '</span><b>' + U.won(cv.rent) + '/월</b></div>'
          + '<div class="lg-ct-sub">보증금 ' + U.won(cv.deposit) + ' → ' + U.won(cv.newDeposit) + ' · 반환 차액 ' + U.won(cv.returned) + (cv.pending > 0 ? ' (⏳ 30% ' + U.won(cv.pending) + ' 지연)' : '') + ' → 🏦 대출 선순위 상환 ' + U.won(cv.repaid) + (cv.residualDebt > 0 ? ' · 🆘 잔여 원금 ' + U.won(cv.residualDebt) + ' → 구상권 분할 상환 이관' : (cv.loanLeft > 0 ? ' (남은 대출 ' + U.won(cv.loanLeft) + ')' : '')) + (cv.jrRepaid > 0 ? ' → 🆘 구상권 자동 상환 ' + U.won(cv.jrRepaid) + (cv.jrCleared ? ' (🎉 전액 완납' + ((cv.jrCredit || 0) > 0 ? ' · 💳 신용 +' + cv.jrCredit : '') + ')' : ' · 남은 잔여 원금 ' + U.won(cv.jrLeft || 0)) : '') + ' · 현금 입금 ' + U.won(cv.cashBack) + ' · 월세 ' + U.won(cv.rent) + ' + 관리비 ' + U.won(cv.mgmt) + ' (일 ' + U.won(cv.daily) + ')</div></div>';
      }
    }
    // ⏳ 🏦 v37 오늘 전세자금대출 납입 유예 내역 (유예 시 1회 기록 · 비용 아님)
    {
      const defs = Array.isArray(t.jlDefer) ? t.jlDefer : [];
      for(const df of defs){
        h += '<div class="lg-tx"><div class="lg-ct-top"><span>⏳ 전세자금대출 납입 유예 · ' + (df.name || df.homeId) + '</span><b>Day ' + df.from + ' → ' + df.to + '</b></div>'
          + '<div class="lg-ct-sub">보증금 반환 지연 대응 · ' + df.days + '게임일 유예 · 연체/신용 하락 없음 · ⏳ 반환 대기 ' + U.won(df.pending) + ' (Day ' + df.pendingReturnDay + ' 회수 → 🏦 선순위 상환) · 다음 1회 이자에 유예 가산 연 +' + (D.jeonseLoan.deferAprAdd * 100).toFixed(1) + '%p (' + U.won(df.surcharge) + ') · 1회 한정</div></div>';
      }
    }
    // 🏠 🏦 v37 오늘 전세 → 자가 매수 전환 내역 (전환 시 1회 기록 · 비용 아님)
    {
      const tos = Array.isArray(t.jlToOwn) ? t.jlToOwn : [];
      for(const tw of tos){
        h += '<div class="lg-tx"><div class="lg-ct-top"><span>🏠 전세 → 자가 매수 전환 · ' + (tw.name || tw.homeId) + '</span><b>' + U.won(tw.price) + '</b></div>'
          + '<div class="lg-ct-sub">보증금 ' + U.won(tw.deposit) + ' 환급' + (tw.pending > 0 ? ' (⏳ 30% ' + U.won(tw.pending) + ' 반환 대기)' : '') + ' → 🏦 전세자금대출 선순위 상환 ' + U.won(tw.repaid) + ' → 자기자본 ' + U.won(tw.equity) + ' → 매매가 − 주담대 ' + U.won(tw.mortgage) + ' + 취득세 ' + U.won(tw.tax) + ' = 필요 자기자본 ' + U.won(tw.due) + ' · 잔여 현금 ' + U.won(tw.cashAfter) + (tw.monthly ? ' · 월 원리금 ' + U.won(tw.monthly) + ' × ' + tw.months + '회 (연 ' + (tw.apr * 100).toFixed(1) + '%)' : '') + '</div></div>';
      }
    }
    // 🔄 🏦 v39 오늘 전세 계약 갱신(대출 만기 연장 · 인상분 추가 대출) 내역 (갱신 시 1회 기록 · 비용 아님 · 연장 수수료는 선불)
    {
      const rens = Array.isArray(t.jlRenew) ? t.jlRenew : [];
      for(const rn of rens){
        h += '<div class="lg-tx"><div class="lg-ct-top"><span>🔄 전세 계약 갱신' + (rn.withLoan ? ' + 인상분 추가 대출' : '') + ' · ' + (rn.name || rn.homeId) + '</span><b>' + U.won(rn.newDeposit) + '</b></div>'
          + '<div class="lg-ct-sub">보증금 ' + U.won(rn.deposit) + ' → ' + U.won(rn.newDeposit) + ' (+' + U.won(rn.raiseAmt) + (rn.addBorrow > 0 ? ' · 🏦 추가 대출 ' + U.won(rn.addBorrow) + ' + 현금 ' + U.won(rn.cashPay) : ' 전액 현금') + ') · 🏦 만기 연장 ' + (rn.matFrom > 0 ? 'Day ' + rn.matFrom + ' → ' : '') + 'Day ' + rn.matTo + (rn.extFee > 0 ? ' (수수료 ' + U.won(rn.extFee) + ')' : '') + ' · 연 ' + ((rn.rate || 0) * 100).toFixed(1) + '%' + (rn.recalcApplied ? ' (재산정 ' + ((rn.rateFrom || 0) * 100).toFixed(1) + '% → ' + ((rn.rateTo || 0) * 100).toFixed(1) + '%)' : '') + ' · LTV 한도 ' + U.won(rn.newLimit) + ' · 잔액 ' + U.won(rn.principalAfter) + '</div></div>';
      }
    }
    if(unpaidTaxDebt() > 0) h += '<div class="lg-tx warn"><div class="lg-ct-top"><span>⚠️ 미납 세금·건보</span><b>' + U.won(unpaidTaxDebt()) + '</b></div><div class="lg-ct-sub">미납 건강보험 ' + U.won(TLl.unpaidNhi || 0) + ' · 미납 종합소득세 ' + U.won(TLl.unpaidTax || 0) + ' · 미납 재산세 ' + U.won(TLl.unpaidProp || 0) + ' — 예적금 탭 세금·건강보험 현황에서 납부</div></div>';
  }
  h += '<div class="lg-cashdue"><span>정산 때 현금으로 나갈 돈</span><b>' + U.won(tot.cashDue) + '</b></div>';
  h += '<div class="lg-net' + (tot.net < 0 ? ' neg' : '') + '"><span>진짜 순수익</span><b>' + wonS(tot.net) + '</b></div>';
  h += '</div>';
  h += '<div class="lg-risk' + (rain ? ' rain' : '') + '">⚠️ 폭우·피크엔 단가가 오르지만, 지연 180초 초과 시 주문 취소 · 신호위반 1회 ★-0.5 · 지연 ★-1.0</div>';
  h += '<div class="lg-line">' + ledgerLine(tot, t) + '</div>';
  h += '</div>';
  // ── 최근 7일 막대 (history 최근 6일 + 오늘)
  // 💰 v120 — 정산 전 오늘 막대 title/aria-label·요약 패널에 오늘 비용(>0 항목만) 표시용 4필드 추가 · 화면 전용이라 정산·회계 계산(ledgerTotals/settleLedgerDay)에는 쓰이지 않는다(이중 계상 0)
  const todayRec = { day:G.day, gross:tot.gross, cost:tot.cost, net:tot.net, deliveries:t.deliveries, rainDeliveries:t.rainDeliveries,
    stars: t.starN ? +(t.starSum / t.starN).toFixed(1) : null, starN:t.starN,
    fuelPaid:tot.fuelPaid, repairPaid:tot.repairPaid, fines:tot.fines, accidentFines:tot.accidentFines };
  const arr = L.history.slice(-6).concat([todayRec]);
  // 🛵 v126 — 주간 건당 평균 단일 소스 헬퍼(v125 가중 집계와 100% 동일 공식 · Σnet/Σdeliveries · 배달 2일 이상) → 선택 막대 비교 줄 + 주간 상세 행 공용
  const WPD = ledgerWeekPerDelInfo(arr);
  // 📈 v131 — 주간 건당 실수령 7일 추이 스파크라인(같은 arr · 표시 문턱은 배달 기록 2일 이상)
  // 📈 v132 — 선택 막대 날짜(ledgerBarSelDay)를 넘겨 선택 강조 링 + 추세 톤 반영(선택 없으면 v131 과 시각 동일 · 노드/키/버튼 변화 0)
  // 📈 v133 — 추세 강도(title) 와 선택 값 캡션은 헬퍼·빌더가 그대로 출력(배선 추가 0 · 캡션은 선택 유효 도트 1개일 때만 스파크라인 바로 아래 형제로 등장)
  const SPK = ledgerPerDelSparkInfo(arr, ledgerBarSelDay);
  // 📈 v137 — 직전 주(최근 8일째~14일째 기록) 건당 평균 대비 증감 · 최근 7일 이하 기록이면 미노출(기존 화면 그대로)
  const PV = ledgerPrevWeekPerDelInfo(L.history, WPD);
  const showWdAvg = WPD.show;
  const wdAvg = WPD.avg;
  // 📊 v127 — 주간 상세 '🛵 주간 건당 평균' 라벨에 표본(N일 · M건) 병기(터치에서도 title 없이 표본 보이게 · 헬퍼 반환·계산식 무변경)
  h += '<div class="lg-sec">📅 최근 7일</div><div class="lg-receipt">';
  if(L.history.length === 0) h += '<div class="note" style="padding:2px 0">아직 기록이 없어요 — 첫 배달을 완료해 보세요</div>';
  const maxAbs = Math.max(1, arr.reduce((a, d) => Math.max(a, Math.abs(d.net || 0)), 0));
  // 📈 v119 — 최근 7일 막대 일평균 순수익(0원 포함) + 막대와 같은 스케일 함수(ledgerBarHpx)로 점선 위치 계산
  const avgNet = arr.length ? Math.round(arr.reduce((a, d) => a + (Number(d.net) || 0), 0) / arr.length) : 0;
  const showAvg = (arr.length >= 2 && arr.some(d => (Number(d.net) || 0) !== 0));
  const avgPx = (avgNet === 0) ? 0 : ledgerBarHpx(avgNet, maxAbs);
  const avgPos = (avgNet < 0 ? 'top:' : 'bottom:') + avgPx + 'px';
  // 📈 v120 — 일평균 점선 미니 라벨(평균 ±₩X): 13px 높이 칩이 64px 박스 안에 들어가는 쪽(점선 위/아래) · 좌측 정렬이라 오른쪽 끝 '오늘' pill 과 겹치지 않음 · class 없는 리프 span → ledgerNodeKey 안정(in-place morph)
  const avgLblTxt = '평균 ' + wonS(avgNet);
  const avgLblPos = (avgNet < 0) ? (avgPx <= 50 ? 'top:' + (avgPx + 1) + 'px' : 'top:' + (avgPx - 14) + 'px')
    : (avgPx <= 50 ? 'bottom:' + (avgPx + 1) + 'px' : 'bottom:' + (avgPx - 14) + 'px');
  // ♿ v121 — .lg-bars 스크린리더 그룹 요약(접힌 주간 상세 없이 일평균을 들을 수 있게 · 미니 라벨은 aria-hidden 유지 = 중복 낭독 0)
  const barsAria = '최근 ' + arr.length + '일 순수익 막대' + (showAvg ? ', 일평균 순수익 ' + wonS(avgNet) : '');
  h += '<div class="lg-bars" role="group" aria-label="' + barsAria + '">' + arr.map((d, di) => {
    const n = d.net || 0;
    const hpx = ledgerBarHpx(n, maxAbs);
    // 📊 v110 — 막대별 role=button · tabindex=0 · aria-pressed(선택) · 44px↑ 터치 영역(.lg-bar-col) · 시각 막대(.lg-bar)는 그대로
    // 💸 v118 — 최근 7일 막대의 마지막(오늘) 칸에만 .is-today + 작은 '오늘' 라벨(data-lg-bar-today · aria-hidden · 44px↑ 터치 영역 유지)
    // ♿ v119 — 오늘 막대 1개에만 title/aria-label 앞에 '오늘 · ' 접두(정산 후 막대가 이동하면 새 오늘 1개로 접두 이동 · 나머지 접두 제거)
    const isToday = (di === arr.length - 1);
    const bt = ledgerBarTitle(d, isToday);   // 📅 v109 — 비용 >0 항목만 요약 덧붙임(읽기 전용 · 레이아웃 변화 0)
    const sel = (ledgerBarSelDay != null && Number(d.day) === ledgerBarSelDay);
    const bd = ledgerBarDotInfo(d, avgNet, avgPx, showAvg);   // 📍 v126 — deliveries > 0 인 막대만 건당 흑자/적자 미니 도트(0건 미노출 · 라벨·pill 겹침 0)
    // ♿ v129 — deliveries > 0 인 막대 aria-label 끝에 '· 건당 ±₩X' 덧붙임(도트와 같은 bd.per 단일 소스 · 0건이면 ledgerBarPerAria(bd) '' → v128 aria-label 그대로)
    // ♿ v130 — 그날 기록 d 도 넘겨 gross > 0 이면 '(단가 ₩Y)' 병기(선택 요약과 같은 단가 공식)
    // ♿ v136 — 스파크라인 요약 정보도 넘겨 그날이 이번 주 최고/최저면 '· 이번 주 최고'/'· 이번 주 최저' 꼬리(개별 막대 포커스 시 낭독 · flat·단독 1일·중간값·0건 불변)
    const bl = bt + ' · ' + (sel ? '선택됨 · 다시 누르면 요약 닫기' : '눌러서 그날 정산 요약') + ledgerBarPerAria(bd, d, SPK);
    return '<div class="lg-bar-col' + (n < 0 ? ' neg' : '') + (sel ? ' active' : '') + (isToday ? ' is-today' : '') + '" role="button" tabindex="0" aria-pressed="' + (sel ? 'true' : 'false') + '" data-lg-bar-hit="1"' + (isToday ? ' data-bar-today="1"' : '') + ' data-bar-day="' + d.day + '" title="' + bt + '" aria-label="' + bl + '"><div class="lg-bar' + (n < 0 ? ' neg' : '') + '" style="height:' + hpx + 'px" aria-hidden="true"></div>' + (isToday ? '<span class="lg-bar-today" data-lg-bar-today="1" aria-hidden="true">오늘</span>' : '') + (bd.on ? '<span data-lg-bar-dot="1" data-lg-bar-dot-dir="' + bd.dir + '" aria-hidden="true" style="' + bd.pos + '"></span>' : '') + '</div>';
  }).join('') + (showAvg ? '<div class="lg-bar-avg" data-lg-bar-avg="1" aria-hidden="true" style="' + avgPos + '" title="최근 ' + arr.length + '일 일평균 순수익 ' + wonS(avgNet) + '"></div><span data-lg-avg-lbl="1" aria-hidden="true" style="' + avgLblPos + '">' + avgLblTxt + '</span>' : '') + '</div>';
  h += '<div class="lg-daylbls">' + arr.map((d, di) => '<span class="lg-daylbl' + (di === arr.length - 1 ? ' is-today' : '') + '"' + (di === arr.length - 1 ? ' data-day-today="1"' : '') + '>' + dateOf(d.day) + '</span>').join('') + '</div>';
  // 📊 v110 — 선택한 막대의 그날 정산 요약 1~2줄 프리뷰(role=status · 새 모달/시트/HUD 버튼 0 · 다시 탭하면 사라짐)
  if(ledgerBarSelDay != null){
    const selRec = arr.find(x => Number(x.day) === ledgerBarSelDay);
    // 📊 v128 — 주간 평균 비교 줄 표본(N일 · M건)으로 WPD.days·WPD.del 그대로 전달
    const sdi = ledgerBarDetailInfo(selRec, {avgNet: avgNet, show: showAvg, weekPerDel: wdAvg, showWeekPerDel: showWdAvg, weekPerDelDays: WPD.days, weekPerDelCount: WPD.del});
    if(sdi){
      // 🔢 v113 — 요약 패널 하단에 위치(n/total) + ‹ › 이전/다음 날 버튼(44px↑ · 양끝 disabled · 짧은 탭 = ledgerBarSwipeMove 재사용)
      const selIdx = arr.findIndex(x => Number(x.day) === ledgerBarSelDay);
      const posN = selIdx >= 0 ? selIdx + 1 : 0, totN = arr.length;
      h += '<div class="lg-bar-detail" role="status" aria-live="polite" data-lg-bar-detail="1" data-bar-day="' + sdi.day + '">'
        + '<span class="lg-bd-line" data-lg-bd-line="1">' + sdi.line1 + '</span>'
        + (sdi.hasLine2 ? '<span class="lg-bd-line sub" data-lg-bd-line="2">' + sdi.line2 + '</span>' : '')
        + (sdi.hasDelta ? '<span data-lg-bd-delta="' + sdi.deltaTone + '">' + sdi.deltaText + '</span>' : '')
        + (sdi.hasPerDel ? '<span data-lg-bd-perdel="1" data-lg-bd-perdel-dir="' + sdi.perDelDir + '">' + sdi.perDelText + '</span>' : '')
        + (sdi.hasWeekPerDelDelta ? '<span data-lg-bd-perdel-avg="1" data-lg-bd-perdel-avg-dir="' + sdi.weekPerDelTone + '">' + sdi.weekPerDelText + '</span>' : '')
        + '<div class="lg-bar-nav" data-lg-bar-nav="1">'
        + '<button type="button" class="lg-bn-btn" data-bar-nav="-1" aria-label="이전 날"' + (selIdx <= 0 ? ' disabled aria-disabled="true"' : '') + '>‹</button>'
        + '<span class="lg-bar-pos" data-lg-bar-pos="1"><b>' + posN + '/' + totN + '</b></span>'
        + '<button type="button" class="lg-bn-btn" data-bar-nav="1" aria-label="다음 날"' + (selIdx >= totN - 1 ? ' disabled aria-disabled="true"' : '') + '>›</button>'
        + '</div>'
        + '</div>';
    }
  }
  const WS = weeklySummary();
  const wG = WS.gross, wC = WS.cost, wN = WS.net, wD = WS.deliveries, wR = WS.rainDeliveries;
  const wOpen = !!ledgerWeekOpen, WK = ledgerWeekDetailInfo(arr, t, tot);
  // 🏆 v116 — 접힌 주간 요약에 위반/사고 미니 배지(>0 일 때만 · 0이면 미노출 · 좌/우 요약 사이 별도 span 으로 두어 토글 노드 키 안정 유지)
  // 🔢 v130 — 주간/요약 블록의 건수·일수 표시(배지 title·회·건·일수·배달·폭우·구상권 건수)를 ledgerCntFmt() 로 통일(≤999 는 원문과 100% 동일)
  const wkBadge = (WK.hasVio ? '<span class="lg-wk-badge vio" data-lg-wk-badge="vio" title="신호위반 ' + ledgerCntFmt(WK.vio) + '회">🚨 ' + ledgerCntFmt(WK.vio) + '</span>' : '')
    + (WK.hasAcc ? '<span class="lg-wk-badge acc" data-lg-wk-badge="acc" title="접촉사고 ' + ledgerCntFmt(WK.acc) + '건">💥 ' + ledgerCntFmt(WK.acc) + '</span>' : '');
  // 📅 v115 — 최근 7일 합계 행 → 44px↑ 접기/펼치기 버튼(접혀도 주간 순수익 1줄 요약 유지) · 본문 .lg-week-body[hidden] 에 상세 2열 행
  // 🏆 v116 — 최고/최저 순수익 행 → 44px↑ 탭 버튼(data-week-jump-day · aria-label) · 탭/Enter/Space = ledgerWeekJump → 해당 날 막대 선택·포커스
  h += '<button type="button" class="lg-week-toggle" id="lgWeekToggle" data-lg-week-toggle="1" aria-expanded="' + (wOpen ? 'true' : 'false') + '" aria-controls="lgWeekBody">'
    + '<span class="lg-wk-l"><span class="lg-wk-t">📅 최근 7일 합계</span> <span class="lg-wk-d">(Day ' + WS.fromDay + '~' + WS.toDay + ')</span></span>'
    + wkBadge
    + '<span class="lg-wk-r">순수익 <b' + (wN < 0 ? ' class="neg"' : '') + '>' + wonS(wN) + '</b> <span data-lg-wk-chev="1" aria-hidden="true">' + (wOpen ? '▴' : '▾') + '</span></span>'
    + '</button><div class="lg-week-body" id="lgWeekBody" data-lg-week-body="1"' + (wOpen ? '' : ' hidden') + '>'
    + row('총매출', U.won(WK.gross), 'sub')
    + row('총 현실 비용', U.won(WK.cost), 'sub')
    + row('총 순수익', wonS(WK.net), WK.net < 0 ? 'minus' : 'plus')
    + row('일평균 순수익 (' + ledgerCntFmt(WK.days) + '일)', wonS(WK.avg), 'sub')
    + (WPD.show ? '<div class="lg-row sub lg-wk-perdel" data-lg-wk-perdel="1" data-lg-wk-perdel-dir="' + WPD.tone + '" data-lg-wk-perdel-val="' + WPD.avg + '" title="최근 7일 중 배달한 ' + ledgerCntFmt(WPD.days) + '일 · ' + ledgerCntFmt(WPD.del) + '건 가중 평균(순수익 ÷ 배달건수)"><span>🛵 주간 건당 평균 (' + ledgerCntFmt(WPD.days) + '일 · ' + ledgerCntFmt(WPD.del) + '건)</span><b>' + WPD.txt + '</b></div>' : '')
    + ledgerPrevWeekPerDelHtml(PV)
    + ledgerPerDelSparkHtml(SPK)
    + (WK.hi ? '<button type="button" class="lg-row sub lg-week-jump" data-week-jump-day="' + WK.hi.day + '" aria-label="최고 순수익 Day ' + WK.hi.day + ' 막대 보기"><span>🏆 최고 순수익 · Day ' + WK.hi.day + '</span><b>' + wonS(WK.hi.net) + '</b></button>' : '')
    + (WK.lo ? '<button type="button" class="lg-row sub lg-week-jump" data-week-jump-day="' + WK.lo.day + '" aria-label="최저 순수익 Day ' + WK.lo.day + ' 막대 보기"><span>📉 최저 순수익 · Day ' + WK.lo.day + '</span><b>' + wonS(WK.lo.net) + '</b></button>' : '')
    + (WK.hasVio ? row('🚨 신호위반', ledgerCntFmt(WK.vio) + '회', 'sub') : '')
    + (WK.hasAcc ? row('💥 접촉사고', ledgerCntFmt(WK.acc) + '건', 'sub') : '')
    + row('배달', ledgerCntFmt(wD) + '건' + (wR > 0 ? ' · 폭우 ' + ledgerCntFmt(wR) + '건' : '') + (WS.starN > 0 ? ' · ★' + WS.stars.toFixed(1) : ''), 'sub')
    + '</div>';
  /* v73 — 📊 구상권 주간 상환 합계 1줄(수동 조기 + 자동 월납 + 회수/즉시반환 자동 · 0원이면 숨김 · 이중 집계 0)
     v74 — ♿ 3분류를 v71 .jr-hs-kindtag 와 통일된 플렉스 랩 칩(.lg-jr-chip · white-space:nowrap)으로 — 라벨↔금액 분리 줄바꿈 0 · 0원 항목은 흐리게 컴팩트(.zero) */
  const wjr = WS.jr;
  if(wjr && wjr.total > 0){
    const jrChip = (kind, shortLbl, fullLbl, amt) => {
      const a = Math.max(0, Math.round(Number(amt) || 0)), zero = !(a > 0);
      return '<span class="lg-jr-chip' + (zero ? ' zero' : '') + '" role="listitem" data-kind="' + kind + '" data-amt="' + a + '"' + (zero ? ' data-zero="1"' : '')
        + ' aria-label="' + fullLbl + ' 상환 ' + U.won(a) + (zero ? ' · 이번 주 없음' : '') + '"><span class="lg-jr-chip-l">' + shortLbl + '</span> <b>' + U.won(a) + '</b></span>';
    };
    h += '<div class="lg-week lg-week-jr" data-lg-week-jr="1"><span>🆘 구상권 상환 <b>' + U.won(wjr.total) + '</b> <small>최근 7일' + (wjr.count > 0 ? ' · ' + ledgerCntFmt(wjr.count) + '건' : '') + '</small></span>'
      + '<div class="lg-jr-chips" data-lg-jr-chips="1" role="list" aria-label="구상권 상환 3분류">'
      + jrChip('manual', '수동', '수동 조기', wjr.manual)
      + jrChip('auto', '자동', '자동 월납', wjr.auto)
      + jrChip('recovery', '회수·반환', '회수·즉시반환', wjr.recovery)
      + '</div></div>';
  }
  // v17 — 이번 주 순수익으로 살 수 있는 주식
  {
    let cheap = null;
    for(const d of D.stocks){ const s = G.stocks[d.id]; if(!s) continue; if(!cheap || s.p < cheap.p) cheap = {d:d, p:s.p}; }
    if(cheap){
      if(wN > 0){
        const n = Math.floor(wN / cheap.p);
        h += '<div class="lg-stocktip">📈 이번 주 순수익 <b>' + U.won(wN) + '</b>으로 '
          + (n >= 1 ? '<b>' + cheap.d.name + ' ' + U.fmt(n) + '주</b>를 살 수 있어요 <small>(현재가 ' + U.won(cheap.p) + ')</small>'
                    : '아직 1주도 못 사요 · 최저가 ' + cheap.d.name + ' ' + U.won(cheap.p)) + '</div>';
      } else {
        h += '<div class="lg-stocktip">📈 이번 주 순수익이 마이너스예요 — 주식은 다음 주에.</div>';
      }
    }
  }
  h += '</div>';
  // ── v18 🏆 인생 목표 — 순자산 마일스톤 (7일 막대 아래 · 어제 영수증 위)
  {
    const nwp = netWorthParts(), HM = G.housingMeta || {peak:0, reached:{}};
    h += '<div class="lg-sec">🏆 인생 목표 — 순자산</div><div class="lg-receipt lg-nw">';
    h += '<div class="lg-net lg-nw-top"><span>현재 순자산</span><b>' + wonS(nwp.total) + '</b></div>';
    h += '<div class="lg-nw-parts">' + ledgerNwPartsText(nwp) + '</div>';
    if(HM.peak) h += '<div class="lg-nw-peak">최고 순자산 ' + U.won(HM.peak) + '</div>';
    for(const m of D.housing2.milestones){
      const mi = ledgerMsInfo(m, nwp, HM);
      h += '<div class="lg-ms' + (mi.done ? ' done' : '') + '"><span>' + mi.head + '<small>' + m.sub + '</small></span>'
        + '<div class="lg-ms-bar"><i style="width:' + mi.width + '"></i></div></div>';
    }
    // 🏦 v23 비상금 30만 원 마이크로 목표 (파킹통장 잔고)
    {
      const SVm = G.savings || savingsDefaults(), gAmt = D.savings.goal.amt, gDone = !!SVm.goal300k;
      const gPct = clamp(Math.round((SVm.parkingBal || 0) / gAmt * 100), 0, 100);
      h += '<div class="lg-ms lg-mgoal' + (gDone ? ' done' : '') + '"><span>🛟 비상금 30만 원 <small>파킹통장' + (gDone ? ' ✓ 달성 · 🧠 멘탈 +' + D.savings.goal.mental : ' · ' + gPct + '%') + '</small></span>'
        + '<div class="lg-ms-bar"><i style="width:' + (gDone ? 100 : gPct) + '%"></i></div></div>';
    }
    h += '</div>';
  }
  // ── 🏠 v30 보유 부동산 평가 — 현재 시세 · 평가손익 · 다음 시세 갱신 D-N · 양도세/비과세
  h += homeMarketHtml('lg-sec');
  // ── 최근 정산 영수증 (history 마지막 1건)
  const last = L.history[L.history.length - 1];
  if(last){
    // 🧾 v114 — 어제 영수증 섹션 헤더 = 44px↑ 접기/펼치기 버튼(data-lg-prev-toggle · aria-expanded · aria-controls) · 접혀 있어도 날짜 + 순수익 + ▾/▴ 1줄 요약은 항상 보임
    const prevOpen = !!ledgerPrevOpen;
    h += '<button type="button" class="lg-prev-toggle" id="lgPrevToggle" data-lg-prev-toggle="1" aria-expanded="' + (prevOpen ? 'true' : 'false') + '" aria-controls="lgPrevBody">'
      + '<span class="lg-pt-l"><span class="lg-pt-t">🧾 어제 정산 영수증</span> <span class="lg-pt-d">(Day ' + last.day + ' · ' + dateOf(last.day) + ')</span></span>'
      + '<span class="lg-pt-r">순수익 <b' + ((last.net || 0) < 0 ? ' class="neg"' : '') + '>' + wonS(last.net || 0) + '</b> <span data-lg-pt-chev="1" aria-hidden="true">' + (prevOpen ? '▴' : '▾') + '</span></span>'
      + '</button><div class="lg-receipt lg-prev-body" id="lgPrevBody" data-lg-prev-body="1"' + (prevOpen ? '' : ' hidden') + '>'
      + row('매출', U.won(last.gross || 0), 'sub')
      + row('현실 비용', U.won(last.cost || 0), 'sub')
      + ((Number(last.fines) || 0) > 0 ? row('🚨 신호위반 벌금', U.won(last.fines), 'sub') : '')
      + ((Number(last.accidentFines) || 0) > 0 ? row('💥 접촉사고 처리비', U.won(last.accidentFines), 'sub') : '')
      + ((Number(last.fuelPaid) || 0) > 0 ? row('⛽ 주유비 (선불)', U.won(last.fuelPaid), 'sub') : '')   // ⛽ v111 — 주유 선불 비용(이미 차감 · >0 일 때만 · 구세이브 필드 없음 숨김)
      + ((Number(last.repairPaid) || 0) > 0 ? row('🔧 정비비 (선불)', U.won(last.repairPaid), 'sub') : '')   // 🔧 v111 — 정비 선불 비용(이미 차감 · >0 일 때만 · 구세이브 필드 없음 숨김)
      + ((last.zonePay || 0) !== 0 ? row('🏷️ 구역 단가 보정 (v21)', wonS(last.zonePay || 0), 'sub') : '')
      + ((last.investFee || 0) > 0 ? row('📈 주식 수수료', U.won(last.investFee), 'sub') : '')
      + ((last.tax || 0) > 0 ? row('📈 증권거래세', U.won(last.tax), 'sub') : '')
      + ((last.eventGain || 0) > 0 ? row('🎭 현실 이벤트 수입', U.won(last.eventGain), 'sub') : '')
      + ((last.interest || 0) > 0 ? row('🏦 예적금 이자', '+' + U.won(last.interest), 'sub') : '')
      + ((last.odInterest || 0) > 0 ? row('💳 마통 이자 (잔액 가산)', U.won(last.odInterest), 'sub') : '')
      + ((last.cardBill || 0) > 0 ? row('💳 카드 청구서 (자동 출금)', U.won(last.cardPaid || 0) + ((last.cardUnpaid || 0) > 0 ? ' · 미납 이월 ' + U.won(last.cardUnpaid) : ' 완납'), 'sub') : '')
      + ((last.autoLoanDue || 0) > 0 ? row('🚗 차 할부 (자동 출금)', U.won(last.autoLoanPaid || 0) + (last.autoLoanMiss ? ' · 연체 ' + (last.autoLoanMissCount || 0) + '/' + D.vehicleLoan.repoMiss : ((last.autoLoanLeft || 0) > 0 ? ' · 남은 잔액 ' + U.won(last.autoLoanLeft) : ' 완납')), 'sub') : '')
      + (last.autoLoanRepo ? row('🚗 차 할부 차량 압류·회수', '연체 ' + D.vehicleLoan.repoMiss + '회 · 스쿠터 복귀', 'minus sub') : '')
      + ((last.creditDelta || last.creditWhy) ? row('💳 신용점수 변동', (last.creditDelta > 0 ? '+' : last.creditDelta < 0 ? '−' : '±') + Math.abs(last.creditDelta || 0) + ' → ' + (last.creditScore != null ? last.creditScore + '점' : '—') + (last.creditWhy ? ' (' + last.creditWhy.split('+').map(k => ({delinquent:'현금 부족 연체', clean:'무연체·무마통 정상 정산', cardDelinquent:'카드 연체', cardClean:'무연체 30일 회복', autoDelinq:'차 할부 연체', nhiDelinq:'건강보험 미납', taxDelinq:'종합소득세 미납', mortgageDelinq:'주담대 연체', propDelinq:'재산세 미납', jeonseLoanDelinq:'전세자금대출 연체', jeonseLoanEod:'전세대출 기한이익상실', jeonseRecoveryMiss:'구상권 분할 상환 연체', jeonseRecoveryBonus:'구상권 성실 상환·완납 회복'}[k] || k)).join(' · ') + ')' : ''), 'sub') : '')
      + ((last.eventPay || 0) > 0 ? row('🎭 현실 이벤트 지출', U.won(last.eventPay), 'sub') : '')
      + ((last.insurance || 0) > 0 ? row('🛡️ 보험료', U.won(last.insurance), 'sub') : '')
      + ((last.carTax || 0) > 0 ? row('🚗 자동차세', U.won(last.carTax), 'sub') : '')
      + ((last.capTax || 0) > 0 ? row('🏠 양도소득세 (매도 정산)', U.won(last.capTax), 'sub') : '')
      + ((last.taxWithheld || 0) > 0 ? row('💰 원천징수 3.3% (기납부)', U.won(last.taxWithheld), 'sub') : '')
      + ((last.nhiDue || 0) > 0 ? row('🏥 지역 건강보험료 (자동 출금)', U.won(last.nhiPaid || 0) + ((last.nhiUnpaid || 0) > 0 ? ' · 미납 이월 ' + U.won(last.nhiUnpaid) : ' 완납'), 'sub') : '')
      + ((last.incomeTaxRefund || 0) > 0 ? row('💰 종합소득세 환급', '+' + U.won(last.incomeTaxRefund), 'sub') : ((last.incomeTaxSettle || 0) > 0 ? row('🧾 종합소득세 (자동 출금)', U.won(last.incomeTaxPaid || 0) + ((last.incomeTaxUnpaid || 0) > 0 ? ' · 미납 이월 ' + U.won(last.incomeTaxUnpaid) : ' 완납'), 'sub') : ''))
      + ((last.mortgageDue || 0) > 0 ? row('🏠 주담대 원리금 (자동 출금)', U.won(last.mortgagePaid || 0) + (last.mortgageMiss ? ' · 연체 ' + (last.mortgageMissCount || 0) + '/' + D.mortgage.auctionMiss : ((last.mortgageLeft || 0) > 0 ? '' : ' 완납')), 'sub') : '')
      + ((last.mortgageDue || 0) > 0 ? '<div class="lg-hnote">원금 ' + U.won(last.mortgagePrincipal || 0) + ' + 이자 ' + U.won(last.mortgageInterest || 0) + ' (이자만 그날 비용 · 원금은 대출 잔액 차감)' + ((last.mortgageLeft || 0) > 0 ? ' · 남은 잔액 ' + U.won(last.mortgageLeft) : ' · 대출 완납') + '</div>' : '')
      + (last.mortgageAuction ? row('🏠 주담대 경매 (강제 매각)', '경매 ' + U.won(last.mortgageAuctionAmt || 0) + ' · 차액 ' + U.won(last.mortgageAuctionCash || 0) + ' · ' + (last.mortgageAuctionHome || ''), 'minus sub') : '')
      + ((last.propertyTaxDue || 0) > 0 ? row('🏠 재산세 (연 1회 자동 출금)', U.won(last.propertyTaxPaid || 0) + ((last.propertyTaxUnpaid || 0) > 0 ? ' · 미납 이월 ' + U.won(last.propertyTaxUnpaid) : ' 완납') + (last.propertyTaxHomes ? ' · 자가 ' + last.propertyTaxHomes + '채' : ''), 'sub') : '')
      + ((last.propertyTaxDue || 0) > 0 && (last.propertyTaxAmount || 0) > 0 ? '<div class="lg-hnote">' + (last.propertyTaxHomes ? '자가 ' + last.propertyTaxHomes + '채 · ' : '') + '과세표준 ' + U.won(last.propertyTaxTaxable || 0) + ' · 본세 ' + U.won(last.propertyTaxBase || 0) + ' + 도시지역분 ' + U.won(last.propertyTaxCity || 0) + ' + 지방교육세 ' + U.won(last.propertyTaxEdu || 0) + ' = ' + U.won(last.propertyTaxAmount || 0) + ' (총액 1회 차감 · 이중 차감 0)</div>' : '')
      + ((last.jeonseGuardFee || 0) > 0 ? row('🛡️ 전세보증보험 보증료 (연 1회 자동 출금)', U.won(last.jeonseGuardFeePaid || 0) + (last.jeonseGuardFeeLapsed ? ' · 현금 부족 효력 상실' : ' 완납 · 보증 연장'), 'sub') : '')
      + (last.jeonseGuardProtected ? row('🛡️ 전세보증보험 보전', '역전세 위험 · 보증금 100% 보전 · 🧠 멘탈 방어' + (last.jeonseGuardHome ? ' · ' + last.jeonseGuardHome : ''), 'sub') : '')
      + ((last.jeonseGuardLoss || 0) > 0 ? row('⚠️ 역전세 보증금 미반환 지연', U.won(last.jeonseGuardLoss) + ' · 🧠 멘탈 −' + (last.jeonseGuardMental || D.jeonseGuard.mentalPenalty), 'minus sub') : '')
      + ((last.jeonsePendingRecovered || 0) > 0 ? row('⏳ 지연 보증금 회수', '+' + U.won(last.jeonsePendingCash != null ? last.jeonsePendingCash : last.jeonsePendingRecovered), 'sub')
        + '<div class="lg-hnote">역전세 임대인 반환 지연 미수금 ' + U.won(last.jeonsePendingRecovered) + ((last.jeonsePendingRepaid || 0) > 0 ? ' → 🏦 전세자금대출 선순위 상환 ' + U.won(last.jeonsePendingRepaid) : '') + ((last.jeonsePendingJrRepaid || 0) > 0 ? ' → 🆘 구상권 자동 상환 ' + U.won(last.jeonsePendingJrRepaid) + (last.jeonsePendingJrCleared ? ' (🎉 전액 완납' + ((last.jeonsePendingJrCredit || 0) > 0 ? ' · 💳 신용 +' + last.jeonsePendingJrCredit : '') + ')' : ' · 남은 잔여 원금 ' + U.won(last.jrLeft || 0)) + ' · 회수 시 자동 상환 ON' : '') + ((last.jeonsePendingInterest || 0) > 0 ? ' · ⏳ 지연이자 +' + U.won(last.jeonsePendingInterest) + ' = 미수금 × 연 ' + (D.jeonseGuard.pendingInterestRate * 100).toFixed(1) + '% ÷ 365 × ' + (last.jeonsePendingLateDays || D.jeonseGuard.pendingDays) + '일 (100원 반올림 · 회수일 지나면 일할 가산 · 지연반환 손해배상 감각)' : ' · 이자 없음') + '</div>' : '')
      + ((last.jeonseLoanInterest || 0) > 0 ? row('🏦 전세자금대출 이자 (30일 자동 출금)', U.won(last.jeonseLoanPaid || 0) + (last.jeonseLoanMiss ? ' · ⚠️ 연체 ' + (last.jeonseLoanDelinq || last.jeonseLoanOverdue || 0) + '회 · 미납 이자 +' + U.won(last.jeonseLoanUnpaid || 0) : ((last.jeonseLoanLeft || 0) > 0 ? ' · 잔액 ' + U.won(last.jeonseLoanLeft) : ' 완납')), last.jeonseLoanMiss ? 'minus sub' : 'sub') : '')
      + ((last.jeonseLoanInterest || 0) > 0 ? '<div class="lg-hnote">전세자금대출 이자 = 잔액 × 연 ' + ((last.jeonseLoanRate || 0) * 100).toFixed(1) + '% ÷ 365 × 30게임일 (일할 · 100원 반올림 · 이자만 비용 · 원금 상환은 대출 잔액 차감)' + (last.jeonseLoanRateChanged ? ' · 📈 변동금리 반영: 연 ' + ((last.jeonseLoanRatePrev || 0) * 100).toFixed(1) + '% → 연 ' + ((last.jeonseLoanRate || 0) * 100).toFixed(1) + '% (기준금리 속보 ' + ((last.jeonseLoanNewsAdd || 0) === 0 ? '0' : ((last.jeonseLoanNewsAdd || 0) > 0 ? '+' : '−') + Math.abs((last.jeonseLoanNewsAdd || 0) * 100).toFixed(1) + '%p') + ' · 하한/상한 클램프)' : '') + ((last.jeonseLoanDeferSurcharge || 0) > 0 ? ' · ⏳ 유예 가산금리 ' + U.won(last.jeonseLoanDeferSurcharge) + ' 포함(연 +' + (D.jeonseLoan.deferAprAdd * 100).toFixed(1) + '%p · 1회)' : '') + ((last.jeonseLoanPenaltyInterest || 0) > 0 ? ' · ⚠️ 연체 가산금리 연 +' + ((last.jeonseLoanPenaltyRate || 0) * 100).toFixed(1) + '%p ' + U.won(last.jeonseLoanPenaltyInterest) + ' 포함' : '') + (last.jeonseLoanMiss ? ' · 연체 ' + (last.jeonseLoanDelinq || 0) + '회 · 🧠 멘탈 −' + (last.jeonseLoanMental || 0) + ' · 💳 신용 −' + D.jeonseLoan.penalty + ' · ' + (last.jeonseLoanJoke || '') : '') + '</div>' : '')
      + ((last.jlDelinqPay || 0) > 0 ? row('🏦 전세자금대출 연체 이자 완납 (선불 · 이중 차감 0)', U.won(last.jlDelinqPay), 'sub') + '<div class="lg-hnote">연체 이자 완납 → 연체 상태 해제 · 가산금리 연 +' + (D.jeonseLoan.delinqPenalty * 100).toFixed(1) + '%p 제거 · 💳 신용 +' + (last.jlDelinqCredit || 0) + ' 회복(상한 ' + D.credit.recoverCap + ' · 완납 1회당 1회) · 이미 결제(이중 차감 0)</div>' : '')
      + ((last.jlWorkoutPay || 0) > 0 ? row('🛠️ 긴급 분할상환 약정 계약금 (미납 이자 충당 · 이미 결제)', U.won(last.jlWorkoutPay), 'sub') + '<div class="lg-hnote">계약금 = 미납 연체 이자 × ' + Math.round(D.jeonseLoan.workoutRate * 100) + '%(최소 ' + U.won(D.jeonseLoan.workoutMin) + ') → 미납 연체 이자에 충당(빚 감소 · 비용 아님 · 이중 차감 0) · 활성 연체 1회(누적 ' + (G.jeonseLoan ? (G.jeonseLoan.overdueCount || 0) : 0) + '회)로 리셋 · 🚨 EOD 예고 해제 · 약정 유예 1회 · 🧠 멘탈 −' + D.jeonseLoan.workoutMental + '</div>' : '')
      + ((last.jeonseLoanEodResidual || 0) > 0 ? row('🆘 기한이익상실 대위변제 → 구상권 분할 상환 이관', U.won(last.jeonseLoanEodResidual), 'sub') + '<div class="lg-hnote">보증금으로 전세대출을 전액 상환하고도 남은 잔여 원금 → 은행 구상권으로 이관 · 30게임일 주기 원리금 균등 · 기본 12개월(6/12/24 선택) · 100원 반올림 · 마지막 회차 잔액 정산 오차 0 · 1탭 조기 상환(10만/50만/전액) · 3회 연속 성실 납부/전액 완납 시 💳 신용 회복(상한 ' + D.credit.recoverCap + ') · 미납 시 구상권 지연 경고(파괴적 게임오버 0) · 순자산 −jeonseResidual 반영</div>' : '')
      + ((last.jrPaid || 0) > 0 ? row('🆘 구상권 분할 상환 (30일 자동 출금)', U.won(last.jrPaid) + (last.jrMiss ? ' · ⚠️ 구상권 지연 경고 · 연체 ' + (last.jrMissCount || 0) + '회' : ((last.jrLeft || 0) > 0 ? ' · 남은 잔여 원금 ' + U.won(last.jrLeft) : ' · 🎉 전액 완납!')), last.jrMiss ? 'minus sub' : 'sub')
        + '<div class="lg-hnote">원금 ' + U.won(last.jrPrincipal || 0) + ' + 이자 ' + U.won(last.jrInterest || 0) + ' (이자만 그날 비용 · 원금은 구상권 잔액 차감 · 연 ' + (D.jeonseRecovery.apr * 100).toFixed(1) + '% ÷ 12 · 100원 반올림 · 마지막 회차 잔액 정산 오차 0) · 연속 성실 납부 ' + (last.jrStreak || 0) + '회' + ((last.jrCredit || 0) > 0 ? ' · 💳 신용 +' + last.jrCredit + ' 회복(' + ((last.jrCompleted) ? '전액 완납' : D.jeonseRecovery.streakForBonus + '회 연속 성실 납부') + ' · 상한 ' + D.credit.recoverCap + ')' : '') + (last.jrMiss ? ' · 💳 신용 −' + D.jeonseRecovery.missCredit + ' · 🧠 멘탈 −' + D.jeonseRecovery.missMental : '') + '</div>' : '')
      + (last.jrMiss && !(last.jrPaid > 0) ? row('🆘 구상권 분할 상환 지연 경고', '납입 0 · 잔여 ' + U.won(last.jrLeft || 0) + ' · 💳 신용 −' + D.jeonseRecovery.missCredit, 'minus sub') + '<div class="lg-hnote">현금 부족으로 이번 회차 납입이 밀렸어요 · 연속 성실 납부 0회 리셋 · 🧠 멘탈 −' + D.jeonseRecovery.missMental + ' · 파괴적 게임오버 없음 — 조기 상환하거나 다음 납입일에 갚으면 다시 성실 납부가 쌓여요 · ' + D.jeonseRecovery.missJokes[Math.max(0, (last.jrMissCount || 1) - 1) % D.jeonseRecovery.missJokes.length] + '</div>' : '')
      + ((last.jrPrepay || 0) > 0 ? row('🆘 구상권 조기 상환 (선불 · 이중 차감 0)', U.won(last.jrPrepay), 'sub') + '<div class="lg-hnote">원금 직접 상환(수수료 0 · 비용 아님 · 이미 결제 · 이중 차감 0) · 남은 잔여 원금 ' + U.won(last.jrLeft || 0) + ((last.jrCredit || 0) > 0 ? ' · 💳 신용 +' + last.jrCredit + ' 회복(전액 완납 · 상한 ' + D.credit.recoverCap + ')' : '') + '</div>' : '')
      + ((last.jrRefundPay || 0) > 0 ? row('🆘 구상권 즉시 반환 자동 상환 (이중 차감 0)', U.won(last.jrRefundPay), 'sub') + '<div class="lg-hnote">전세 퇴거·월세 전환·단계 이동 즉시 반환 보증금 잉여에서 자동 상환 ' + (last.jrRefundCount || 0) + '건 · 회수 시 자동 상환 ON' + ((last.jrRefundCleared || 0) > 0 ? ' · 🎉 전액 완납 ' + last.jrRefundCleared + '건' : '') + ((last.jrRefundCredit || 0) > 0 ? ' · 💳 신용 +' + last.jrRefundCredit + ' 회복(상한 ' + D.credit.recoverCap + ')' : '') + ' · 남은 잔여 원금 ' + U.won(last.jrLeft || 0) + '</div>' : '')
      + (Array.isArray(last.jrStart) ? last.jrStart.map(js => row('🆘 기한이익상실 대위변제 → 구상권 이관' + (js.homeName ? ' · ' + js.homeName : ''), U.won(js.total || js.debt), 'sub') + '<div class="lg-hnote">' + (js.sourceLabel || '') + ' · 잔여 원금 ' + U.won(js.debt) + ' → 30게임일 주기 원리금 균등 · ' + js.termMonths + '개월 · 월 ' + U.won(js.monthly) + ' · 첫 납입일 Day ' + js.nextPayDay + ' · 연 ' + (D.jeonseRecovery.apr * 100).toFixed(1) + '% · 6/12/24개월 선택 · 1탭 조기 상환(10만/50만/전액) · 3회 연속 성실 납부/전액 완납 시 💳 신용 회복</div>').join('') : '')
      + (last.jeonseLoanEod ? row('🚨 기한이익상실(EOD) — 강제 퇴거 · ' + (last.jeonseLoanEodHome || ''), '💳 신용 −' + (last.jeonseLoanEodCredit || 0) + ' · 🧠 멘탈 −' + (last.jeonseLoanEodMental || 0), 'minus sub') + '<div class="lg-hnote">기한 Day ' + (last.jeonseLoanEodDue || 0) + ' 도과 → 보증금에서 🏦 전세대출 선순위 상환' + (last.jeonseLoanEodDowngrade ? ' · 💸 현금 부족 → ' + last.jeonseLoanEodDowngrade + ' 안전 이동' : '') + ' · 🚫 전세보증보험 가입/갱신 거절 (Day ' + (last.jeonseLoanEodRefusedUntil || 0) + '까지) · 영구 게임오버 없음 · ' + (last.jeonseLoanEodJoke || '') + '</div>' : '')
      + ((last.refiFee || 0) > 0 ? row('🏦 전세자금대출 대환 수수료 (잔액 0.5% · 이미 결제)', U.won(last.refiFee), 'sub') : '')
      + (Array.isArray(last.jlConv) ? last.jlConv.map(cv => row('🔄 전세 → 월세 전환 · ' + (cv.name || cv.homeId), '월세 ' + U.won(cv.rent) + ' · 대출 상환 ' + U.won(cv.repaid), 'sub') + '<div class="lg-hnote">보증금 ' + U.won(cv.deposit) + ' → ' + U.won(cv.newDeposit) + ' · 반환 ' + U.won(cv.returned) + (cv.pending > 0 ? ' (⏳ 30% ' + U.won(cv.pending) + ' 지연)' : '') + ' → 🏦 대출 상환 ' + U.won(cv.repaid) + (cv.residualDebt > 0 ? ' · 🆘 잔여 원금 ' + U.won(cv.residualDebt) + ' → 기한이익상실 대위변제·구상권 분할 상환 이관' : '') + (cv.jrRepaid > 0 ? ' → 🆘 구상권 자동 상환 ' + U.won(cv.jrRepaid) + (cv.jrCleared ? ' (🎉 전액 완납' + ((cv.jrCredit || 0) > 0 ? ' · 💳 신용 +' + cv.jrCredit : '') + ')' : ' · 남은 잔여 원금 ' + U.won(cv.jrLeft || 0)) : '') + '</div>').join('') : '')
      + (Array.isArray(last.jlDefer) ? last.jlDefer.map(df => row('⏳ 전세자금대출 납입 유예 · ' + (df.name || df.homeId), '이자 납입일 Day ' + df.from + ' → ' + df.to + ' (유예 가산 ' + U.won(df.surcharge) + ')', 'sub')).join('') : '')
      + (Array.isArray(last.jlToOwn) ? last.jlToOwn.map(tw => row('🏠 전세 → 자가 매수 전환 · ' + (tw.name || tw.homeId), '주담대 ' + U.won(tw.mortgage), 'sub') + '<div class="lg-hnote">보증금 ' + U.won(tw.deposit) + ' 환급' + (tw.pending > 0 ? ' (⏳ 30% ' + U.won(tw.pending) + ' 반영 대기)' : '') + ' → 🏦 전세대출 선순위 상환 ' + U.won(tw.repaid) + ' → 자기자본 ' + U.won(tw.equity) + ' · 매매가 ' + U.won(tw.price) + ' · 취득세 ' + U.won(tw.tax) + ' · 필요 자기자본 ' + U.won(tw.due) + ' · 잔여 현금 ' + U.won(tw.cashAfter) + '</div>').join('') : '')
      + (Array.isArray(last.jlRenew) ? last.jlRenew.map(rn => row('🔄 전세 계약 갱신' + (rn.withLoan ? ' + 추가 대출' : '') + ' · ' + (rn.name || rn.homeId), U.won(rn.newDeposit), 'sub') + '<div class="lg-hnote">보증금 ' + U.won(rn.deposit) + ' → ' + U.won(rn.newDeposit) + ' (+' + U.won(rn.raiseAmt) + ') · 현금 ' + U.won(rn.cashPay) + ' + 🏦 추가 대출 ' + U.won(rn.addBorrow) + ' ≤ 새 LTV 한도 ' + U.won(rn.newLimit) + ' · 🏦 대출 만기 ' + (rn.matFrom > 0 ? 'Day ' + rn.matFrom + ' → ' : '') + 'Day ' + rn.matTo + ((rn.extFee || 0) > 0 ? ' · 연장 수수료 ' + U.won(rn.extFee) + ' (선불 · 이중 차감 0)' : '') + ' · 연 ' + ((rn.rate || 0) * 100).toFixed(1) + '%' + (rn.recalcApplied ? ' (금리 재산정 ' + ((rn.rateFrom || 0) * 100).toFixed(1) + '% → ' + ((rn.rateTo || 0) * 100).toFixed(1) + '%)' : '') + '</div>').join('') : '')
      + (Array.isArray(last.moveOut) ? last.moveOut.map(mv => row('🏠 이사 완료 · ' + (mv.name || mv.homeId) + ' → ' + mv.pkgName, mv.cost > 0 ? '−' + U.won(mv.cost) : '₩0', 'sub') + '<div class="lg-hnote">' + (mv.downgraded ? '💸 현금 부족 → 안전 다운그레이드 · ' + mv.downgradeLabel + (mv.downgradeDue > 0 ? ' (보증금 ' + U.won(mv.downgradeDue) + ' · 월세 ' + U.won(mv.downgradeRent) + ' + 관리비 ' + U.won(mv.downgradeMgmt) + ')' : ' (계약 0 · 반지하 임시 숙소)') + ' · 셀프 이사 ₩0' : (mv.packing ? '📦 포장이사 ' + U.won(mv.packingCost) : '🚚 용달 ' + U.won(mv.vanCost)) + (mv.clean ? ' + 🧹 입주청소 ' + U.won(mv.cleanCost) : ' · 청소 생략') + ' = ' + U.won(mv.cost) + ' (선불 · 이중 차감 0)') + ' · 보증금 ' + U.won(mv.deposit) + ' → 즉시 ' + U.won(mv.immediate) + (mv.pending > 0 ? ' + ⏳ ' + U.won(mv.pending) : '') + (mv.jlRepaid > 0 ? ' → 🏦 전세대출 상환 ' + U.won(mv.jlRepaid) : '') + (mv.jrRepaid > 0 ? ' → 🆘 구상권 자동 상환 ' + U.won(mv.jrRepaid) + (mv.jrCleared ? ' (🎉 전액 완납' + ((mv.jrCredit || 0) > 0 ? ' · 💳 신용 +' + mv.jrCredit : '') + ')' : ' · 남은 잔여 원금 ' + U.won(mv.jrLeft || 0)) : '') + ' · 잔여 현금 ' + U.won(mv.cashAfter) + ' · 🧠 멘탈 −' + mv.mental + ' · ' + mv.joke + '</div>').join('') : '')
      + (Array.isArray(last.moveBroker) ? last.moveBroker.map(bm => row('🏷️ 새 집 계약 중개보수 · ' + (bm.name || bm.homeId), U.won(bm.fee), 'sub') + '<div class="lg-hnote">보증금 ' + U.won(bm.deposit) + ' × ' + (bm.rate * 100).toFixed(1) + '% = ' + U.won(bm.fee) + ' (100원 반올림 · 이사 후 첫 전월세 계약 1회 · 선불 처리 · 이중 차감 0)</div>').join('') : '')
      + (Array.isArray(last.moveBooking) ? last.moveBooking.map(bk => bk.kind === 'settle'
          ? row('🚚 이사 정산 · ' + (bk.name || bk.homeId) + ' ' + bk.stageName + ' · ' + bk.quoteName, U.won(bk.cost), 'sub') + '<div class="lg-hnote">' + (bk.quoteName || '') + ' ' + U.won(bk.quoteCost || 0) + (bk.damage > 0 ? ' + 💥 파손 배상 ' + U.won(bk.damagePaid || 0) : ' · 파손 0') + (bk.downgraded ? ' · 💸 현금 부족 → ' + (bk.originalQuote || '') + '에서 자동 변경' : '') + ' = ' + U.won(bk.cost) + ' (선불 · 이중 차감 0) · D-0 입주일 정산 → 📋 입주 체크리스트 D+' + D.moveChecklist.deadlineDays + ' 오픈' + (bk.checklistDeadline ? ' (Day ' + bk.checklistDeadline + ' 마감)' : '') + (bk.mental ? ' · 🧠 ' + (bk.mental > 0 ? '+' + bk.mental : '−' + (-bk.mental)) : '') + (bk.energy ? ' · ⚡ −' + (-bk.energy) : '') + ' · ' + (bk.joke || '') + '</div>'
          : (bk.kind === 'cancel' || bk.kind === 'change')
          ? row('🚚 이사 예약 ' + (bk.kind === 'change' ? '변경' : '취소') + ' 위약금 · ' + (bk.name || bk.homeId) + ' ' + bk.stageName, U.won(bk.cost), 'sub') + '<div class="lg-hnote">D-' + Math.max(0, bk.dLeft || 0) + ' ' + Math.round((bk.rate || 0) * 100) + '% · ' + (bk.quoteName || '') + ' · 선불 처리(이중 차감 0) · ' + (bk.joke || '') + '</div>'
          : row('💸 이사 예약 무산 · ' + (bk.name || bk.homeId) + ' ' + bk.stageName, '₩0 · 차감 0 · 위약금 0', 'sub') + '<div class="lg-hnote">D-0 정산 때 현금 부족 — 필요 ' + U.won((bk.need || 0) + (bk.quoteCost || 0)) + ' · 보유 현금 ' + U.won(bk.cash || 0) + ' · ' + (bk.joke || '') + '</div>').join('') : '')
      + ((last.checklistCost || 0) > 0 ? row('📋 확정일자 인지대 (선불 · 이중 차감 0)', U.won(last.checklistCost), 'sub') + '<div class="lg-hnote">주민센터·인터넷등기소 확정일자 부여 인지대 ' + U.won(last.checklistCost) + ' · 우선변제권 확보 · 1회 결제 · 이중 차감 0</div>' : '')
      + (Array.isArray(last.mcDispute) ? last.mcDispute.map(dp => row('📋 대항력 미확보 분쟁 페널티', (dp.kind === 'maturity' ? '🧠 멘탈 −' + dp.mental : '반환 대기 +' + dp.extraDays + '일 · 🧠 멘탈 −' + dp.mental), 'minus sub')).join('') : '')
      + (last.moveChecklistMiss ? row('⚠️ 대항력 미확보 경고', '입주 체크리스트 D+7 경과 · 미완료', 'minus sub') : '')
      + (last.jeonseGuardOwnerOccupy ? row('🏠 집주인 실거주 통보', D.jeonseGuard.ownerOccupyBadge + ' · 갱신 청구권 사용 완료', 'sub') : '')
      + ((last.prepaid || 0) > 0 ? row('이미 결제한 선불 (차감 제외)', '−' + U.won(last.prepaid), 'sub') : '')
      + '<div class="lg-net' + ((last.net || 0) < 0 ? ' neg' : '') + '"><span>진짜 순수익</span><b>' + wonS(last.net || 0) + '</b></div>'
      + ((last.shortfall || 0) > 0 ? row('현금 부족 미납', U.won(last.shortfall), 'minus sub') : '')
      + '<div class="lg-line">' + (last.line || '') + '</div>'
      + '</div>';
  }
  h += '<div class="note">💡 현실 비용은 게임 날짜가 바뀔 때(밤 12시 넘김 또는 집에서 취침) 한 번에 정산돼요. 현금이 부족하면 남은 금액은 미납으로 남고 💳 신용점수 −' + Math.abs(D.credit.delta.delinquent) + ' 연체로 기록돼요. 마통 이자는 정산 때 잔액에 가산돼요. 💳 카드는 결제일(30일마다)에 생활비 정산 후 남은 현금에서 자동 출금되고, 부족하면 미납 이월 + 신용 −' + D.card.penalty + ' 카드 연체 — 무연체 ' + D.card.cleanDays + '일을 넘기면 신용 +' + D.card.cleanBonus + ' 회복. 🚗 차 할부는 카드 청구서 다음 순서로 자동 출금되고, 부족하면 연체 + 신용 −' + D.vehicleLoan.penalty + ' · ' + D.vehicleLoan.repoMiss + '회 연체 시 차량 압류·회수(스쿠터 복귀). 🚗 자동차세는 ' + D.carLife.taxCycleDays + '일마다(연 2회) 소유 중인 바이크·슈퍼카·헬기에 부과되고, 중고 시세는 ' + D.carLife.depEveryDays + '일마다 −' + Math.round(D.carLife.depRate * 100) + '% 감가(하한 차값의 ' + Math.round(D.carLife.minRatio * 100) + '%)돼요. 🧾 배달 완료 때 팁 제외 배달 수수료의 3.3%가 원천징수(기납부 세액)되고, ' + D.taxLife.nhi.cycleDays + '일마다 지역 건강보험료(기본 ' + U.won(D.taxLife.nhi.base) + ' + 월소득 3.5% + 재산 0.05% · ' + U.won(D.taxLife.nhi.min) + '~' + U.won(D.taxLife.nhi.max) + ' · 미납 시 신용 −' + D.taxLife.nhi.penalty + '), ' + D.taxLife.incomeTax.cycleDays + '일마다 종합소득세(과세표준 = 연 수수료 × 50% × 6%/15% 누진 − 기납부 원천징수 · 환급이면 입금 · 미납 시 신용 −' + D.taxLife.incomeTax.penalty + ')가 정산돼요. 🏠 자가 주택담보대출은 30일마다 원리금 균등 상환(이자 우선 → 원금 차감 · 이자만 그날 비용 · 부족 시 연체 신용 −' + D.mortgage.penalty + ' · ' + D.mortgage.auctionMiss + '회 연체 시 경매)으로 정산되고, 중도상환수수료는 ' + (D.mortgage.prepayFeeRate * 100).toFixed(1) + '%예요. 🏠 자가 시세는 ' + D.homeMarket.cycleDays + '게임일마다 −' + Math.round(-D.homeMarket.minDelta * 100) + '%~+' + Math.round(D.homeMarket.maxDelta * 100) + '% 변동(금리 인상 속보 ↓ · 동결·호황 ↑)하고, 매도 정산은 시세 − 중개수수료 ' + Math.round(D.housing2.sellFee * 100) + '% − 양도세(1세대 1주택 ' + D.homeMarket.exemptHoldDays + '일↑ 비과세 / 그 외 차익 ' + Math.round(D.homeMarket.capitalTaxRate * 100) + '%) − 주담대 잔액이에요. 🏠 보유세(재산세)는 자가 소유 주택만 ' + D.propertyTax.cycleDays + '일마다(연 1회) 부과되고(전세·월세는 0원), 과세표준 = 현재 시세 × 공정시장가액비율 ' + Math.round(D.propertyTax.fairRatio * 100) + '%(1주택 특례 ' + Math.round(D.propertyTax.fairRatioSingle * 100) + '%) · 누진 0.10~0.40% + 도시지역분 0.14% + 지방교육세(본세 20%)를 합친 총액 1회만 차감돼요(부족 시 미납 이월 + 신용 −' + D.propertyTax.penalty + '). 🛡️ 전세보증보험(가상 HUG형)은 전세 거주 주택만 보증료율 연 ' + (D.jeonseGuard.premiumRate * 100).toFixed(2) + '%(365게임일마다 1회 일시 납부 · 이중 차감 0)이고, 가입 중이면 역전세/보증금 미반환 만기 이벤트에서 보증금 100% 보전 + 🧠 멘탈 방어, 미가입이면 보증금 ' + Math.round(D.jeonseGuard.delayRate * 100) + '% 지연 + 🧠 멘탈 −' + D.jeonseGuard.mentalPenalty + '예요. 🔄 계약갱신은 ' + D.jeonseGuard.renewalCycleDays + '게임일(2년) 주기 · 갱신 청구권 1회 · 최대 +' + Math.round(D.jeonseGuard.renewalMaxRaise * 100) + '% 보증금 상한이고, 역전세 기준은 현재 시세 × ' + Math.round(D.jeonseGuard.riskFactor * 100) + '% < 전세 보증금이에요. ⏳ 전세 중도 퇴거·이사 시: 비역전세이거나 보증보험 유효면 <b>100% 즉시 반환</b>, 역전세 + 보증보험 미가입이면 <b>' + Math.round((1 - D.jeonseGuard.pendingRate) * 100) + '% 즉시 + ' + Math.round(D.jeonseGuard.pendingRate * 100) + '% 반환 대기</b>(' + D.jeonseGuard.pendingDays + '게임일 뒤 자동 회수 · ⏳ 지연이자 연 ' + (D.jeonseGuard.pendingInterestRate * 100).toFixed(1) + '% 일할 30일(100원 반올림 · 회수일 지나면 일할 가산) · 🧠 멘탈 −' + D.jeonseGuard.pendingMentalPenalty + ' · 반환 대기 보증금은 순자산에 채권으로 포함)예요. 🏠 집주인 실거주 통보(갱신 청구권 사용 완료 후 재계약 시점)가 오면 이사/매수를 준비하세요. 🏠 <b>이사 D-N</b> — 실거주 통보 후 ' + D.jeonseGuard.moveOutDays + '게임일 카운트다운(기한 초과 시 자동 이사) · 이사 비용 패키지 📦 포장이사 ' + U.won(D.jeonseGuard.movePackingCost) + ' / 🚚 용달 ' + U.won(D.jeonseGuard.moveVanCost) + ' · 🧹 입주청소 ' + U.won(D.jeonseGuard.moveCleanCost) + '(100원 반올림) · 현금 부족 시 안전 다운그레이드(원룸 월세 → 고시원 월세 → 반지하 임시 숙소 · 셀프 이사) · 새 전세·월세 계약 중개보수 = 보증금 × ' + (D.jeonseGuard.moveBrokerLow * 100).toFixed(1) + '%(' + U.won(D.jeonseGuard.moveBrokerCut) + ' 미만) / ' + (D.jeonseGuard.moveBrokerHigh * 100).toFixed(1) + '%(이상) 1회 · 이사·중개보수는 결제 때 선불 처리(이중 차감 0). 🏦 전세자금대출은 전세 보증금의 최대 ' + Math.round(D.jeonseLoan.ltv * 100) + '%(LTV · 100원 단위 내림)까지 실행(신용 연동 연 ' + (D.jeonseLoan.goodApr * 100).toFixed(1) + '%/700↑ · ' + (D.jeonseLoan.baseApr * 100).toFixed(1) + '% · ' + (D.jeonseLoan.badApr * 100).toFixed(1) + '%/500↓)되고, ' + D.jeonseLoan.cycleDays + '게임일마다 이자(잔액 × 연금리 ÷ 365 × ' + D.jeonseLoan.cycleDays + '일 · 100원 반올림)가 자동 출금(현금 부족 시 연체 · 신용 −' + D.jeonseLoan.penalty + ')되며, 전세 퇴거 시 즉시 반환 보증금에서 대출 잔액이 <b>선순위로 자동 상환</b>돼 남은 차액만 현금 입금돼요. 전세자금대출 잔액은 순자산에서 빚으로 차감돼요. 📈 변동금리는 기준금리 속보(인상 +0.5%p / 인하 −0.5%p / 동결 0)를 계약 기준금리에 더해 납입일마다 반영하고 하한 ' + (D.jeonseLoan.varFloor * 100).toFixed(1) + '% / 상한 ' + (D.jeonseLoan.varCap * 100).toFixed(1) + '%로 클램프해요. 🔄 저금리 대환은 신규 금리(현재 신용 구간 + 속보)가 현재 적용 금리보다 낮을 때만 1회 수수료 잔액 × ' + (D.jeonseLoan.refiFeeRate * 100).toFixed(1) + '%(100원 반올림 · 최소 0 · ' + D.jeonseLoan.refiCooldownDays + '게임일 쿨다운 · 대환 수수료는 이미 결제한 선불 비용)로 전환할 수 있어요. 🏠 월세 전환은 전세 계약을 월세로 바꾸며 반환 보증금 차액에서 대출을 선순위 상환하고(역전세+보증보험 미가입은 70% 즉시 / 30% 반환 대기), 월세 단계가 없는 집은 보증금 ' + Math.round(D.jeonseLoan.convKeepRate * 100) + '%만 남기고 전월세전환율 연 ' + Math.round(D.jeonseLoan.convAnnualRate * 100) + '%로 월세를 산정해요. ⏳ 납입 유예는 보증금 반환 지연(pendingDeposit) 중 1회 30게임일(유예 가산금리 연 +0.5%p 1회 가산 · 연체/신용 하락 0 · pending 회수 시 잔여 전세대출 선순위 상환)이고, 🏠 같은 집 매수 전환은 보증금 환급(역전세 70/30 그대로)에서 전세대출을 선순위 상환하고 남은 자기자본 + 현금으로 주담대 60% 매수(취득세 1.1% · 2단계 확인)예요. 🏦 <b>만기 연장</b> — 계약 갱신 때 전세자금대출 만기도 새 갱신일(+' + D.jeonseGuard.renewalCycleDays + '일)로 연장되고 연장 수수료 = 잔액 × ' + (D.jeonseLoan.extFeeRate * 100).toFixed(1) + '%(100원 반올림 · 최소 ' + U.won(D.jeonseLoan.extFeeMin) + ')· 금리 재산정 옵션(현재 신용 + 속보 기준 금리가 현재보다 낮을 때만) · 🔄 <b>인상분 추가 대출</b> — 새 보증금 × ' + Math.round(D.jeonseLoan.ltv * 100) + '% 한도 재계산 → 추가 대출 = min(인상분, 새 한도 − 기존 잔액)로 기존 잔액 + 추가 대출 ≤ 새 보증금 × ' + Math.round(D.jeonseLoan.ltv * 100) + '% 캡.</div>';
  return h;
}
/* 🧾 v108 — 가계부 시트 열기(단일 빌더 ledgerSheetHtml 재사용 · 출력 v107 과 byte-identical · 부수효과는 여기서만) */
function openLedger(){
  if(!G.ledger) return;
  if(G.sheetId !== 'ledger'){ ledgerTodayOpen = false; ledgerPrevOpen = false; ledgerWeekOpen = false; }   // 🧾 v114 · 📅 v115 · 💵 v117 — 새로 열 때 오늘 영수증·어제 정산 영수증·최근 7일 합계는 기본 접힘(닫힘→열림만 리셋 · 시트 열린 채 재렌더는 현재 상태 유지)
  SR.Audio.sfx('tap');
  const L = G.ledger;
  if(L.unseen != null){ L.unseen = null; saveProfile(); updateHUD(); }
  openSheet('🧾 현실 가계부', ledgerSheetHtml(), 'ledger');
}

/* ============ 🎭 v19 현실 세태 랜덤 이벤트 28종 · 멘탈/평판 ============ */
/* 날짜 표기: Day 24 = 12/24 기준 · 12/31 다음은 1/1 (v18까지 `d % 31`이라 12/31이 12/1로 보이던 월 경계 버그 수정) */
function dayLabel(d){
  d = Math.floor(Number(d) || 24);
  if(d <= 31) return '12/' + Math.max(1, d);          // 12/24 ~ 12/31
  let rem = d - 31;                                    // Day 32 = 1/1 · 2027년(2월 28일)
  const months = [['1',31],['2',28],['3',31],['4',30],['5',31],['6',30],['7',31],['8',31],['9',30],['10',31],['11',30],['12',31]];
  for(const m of months){ if(rem <= m[1]) return m[0] + '/' + rem; rem -= m[1]; }
  return '12/31';
}
function lifeDefaults(){
  return {v:D.life.v, mental:D.life.startMental, rep:D.life.startRep, nextMin:0, seen:{}, log:[],
    fuel:{scooter:100, bike:100, super:100}, fuelWarned:false, cond:100, condWarned:false,
    ins:{level:0, streak:0, cleanToday:true}};
}
function gameAbsMin(){ return G.day * 1440 + G.timeMin; }
function lifeOf(){ return G.life || (G.life = lifeDefaults()); }
function lifeHint(L){
  const low = D.life.lowMental;
  if(L.mental <= low) return '멘탈 바닥 — 기력 소모 ↑ · 최고속도 −3%';
  const p = Math.round((L.rep - D.life.startRep) * D.life.repTipK * 1000) / 10;
  if(p > 0) return '평판 좋음 → 고객 팁 확률 +' + p + '%p';
  if(p < 0) return '평판 낮음 → 고객 팁 확률 ' + p + '%p';
  return '취침 멘탈 +' + D.life.sleepMental + ' · 멘탈 ≤ ' + low + '이면 기력 소모 ↑·속도 −3%';
}
/* 이벤트 조건 판정 (when · once · cd) — v20 연료/정비 조건은 함수 가드로 순서 독립 */
function eventCond(ev){
  if(!ev) return false;
  const w = ev.when, L = G.life || {seen:{}, cond:100};
  const tm = Math.floor(G.timeMin) % 1440;
  if(w){
    if(w.minDay != null && G.day < w.minDay) return false;
    if(w.minDeliveries != null && (G.stats.deliveries || 0) < w.minDeliveries) return false;
    if(w.zone && [].concat(w.zone).indexOf(G.zone) < 0) return false;
    if(w.rain != null && (!!(W.moodCfg && W.moodCfg.rain === 1)) !== w.rain) return false;
    if(w.vehicle && [].concat(w.vehicle).indexOf(vehKind(activeVehId())) < 0) return false;
    if(w.housingStage && [].concat(w.housingStage).indexOf(housingDaily().stage) < 0) return false;
    if(w.condBelow != null && (L.cond != null ? L.cond : 100) >= w.condBelow) return false;
    if(w.fuelBelow != null && (typeof fuelPct === 'function' ? fuelPct() : 100) >= w.fuelBelow) return false;
    if(w.timeMin && !(tm >= w.timeMin[0] && tm < w.timeMin[1])) return false;
    if(w.stockDown && !D.stocks.some(d => { const s = G.stocks[d.id]; return s && s.q > 0 && s.avg > 0 && (s.p - s.avg) / s.avg * 100 <= -10; })) return false;
  }
  const last = L.seen[ev.id];
  if(ev.once && last != null) return false;
  if(ev.cd && last != null && G.day - last < ev.cd) return false;
  return true;
}
function updateEvents(dt){
  if(!G.started || G.fading || G.mode === 'interior' || sheetOpen() || G.delivery || G.call || G.healView) return;
  const L = lifeOf();
  if(gameAbsMin() >= (L.nextMin || 0)) tryTriggerEvent();
}
/* 💳 v24 이벤트 결제 자금 계획 — 현금이 모자랄 때 ① 파킹통장 비상금(부족분만 자동 출금) → ② 마이너스 통장(한도 50만·연 12%) */
function eventFundPlan(c){
  const need = (c && c.fx && c.fx.cash < 0) ? -c.fx.cash : 0;
  const short = Math.max(0, need - Math.max(0, G.cash));
  const park = (G.savings && G.savings.parkingBal) || 0;
  const CR = G.credit || creditDefaults();
  const limit = D.credit.overdraft.limit;
  const fromPark = Math.min(park, short);
  const rest = short - fromPark;                    // 현금 + 파킹통장을 다 곳고도 남는 부족분 → 마통
  const room = Math.max(0, limit - (CR.overdraft || 0));
  // 💳 v25 ③ 신용카드 — 한도 여유 내 일시불, 카드로 올리는 부족분이 10만 원 이상이면 2개월 무이자 할부 선택 가능
  const cardLim = cardLimit(), cardRoom = cardRoomAmt();
  const canCard = short > 0 && short <= cardRoom;
  return {need:need, short:short, park:park, fromPark:fromPark, rest:rest, room:room,
    canPark: short > 0 && park >= short,
    parkShort: short > 0 && park < short,
    canOd: short > 0 && park < short && rest <= room,
    overLimit: short > 0 && park < short && rest > room,
    cardLim:cardLim, cardRoom:cardRoom, canCard:canCard, cardOver: short > 0 && short > cardRoom,
    cardInstOk: short >= D.card.installmentMin, canCardInst: canCard && short >= D.card.installmentMin,
    cardMonthly: cardInstallmentMonthly(short, D.card.installmentMonths)};
}
function eventCardHtml(ev){
  let h = '<div class="ev-hero"><div class="ev-ic">' + ev.icon + '</div><div class="ev-tx"><b>' + ev.title + '</b><i>' + ev.text + '</i></div></div><div class="ev-choices">';
  ev.c.forEach((c, i) => {
    const p = eventFundPlan(c);
    if(!p.short){
      h += '<button class="btn ev-btn' + (i === 0 ? ' cyan' : ' ghost') + '" data-evt-choice="' + i + '">' + c.t + '</button>';
      return;
    }
    // 현금 부족 — 선택지 잠금 + 자금원 버튼 (① 비상금 → ② 마이너스 통장)
    h += '<button class="btn ev-btn ghost" data-evt-choice="' + i + '" disabled>' + c.t + ' <small>현금 ' + U.won(p.short) + ' 부족</small></button><div class="ev-fund">';
    if(p.park > 0){
      h += '<button class="ev-fbtn park" type="button" data-evt-fund="parking" data-evt-idx="' + i + '"' + (p.canPark ? '' : ' disabled') + '>'
        + '🏦 비상금에서 부족분 빼기 <small>' + (p.canPark
            ? '파킹통장에서 ' + U.won(p.short) + ' 자동 출금 · 잔고 ' + U.won(p.park) + ' → ' + U.won(p.park - p.short)
            : '파킹통장 잔고 ' + U.won(p.park) + ' 부족 — 부족분 ' + U.won(p.short)) + '</small></button>';
    } else {
      h += '<button class="ev-fbtn park" type="button" data-evt-fund="parking" data-evt-idx="' + i + '" disabled>🏦 비상금에서 부족분 빼기 <small>파킹통장 잔고 0원</small></button>';
    }
    if(p.parkShort){
      h += '<button class="ev-fbtn od" type="button" data-evt-fund="overdraft" data-evt-idx="' + i + '"' + (p.canOd ? '' : ' disabled') + '>'
        + '📉 마이너스 통장으로 긁기 <small>' + (p.canOd
            ? U.won(p.rest) + ' · 연 12% 일할 · 신용 ' + D.credit.delta.use + ' · 한도 여유 ' + U.won(p.room)
            : '한도 초과 — 필요 ' + U.won(p.rest) + ' / 여유 ' + U.won(p.room)) + '</small></button>';
    }
    // 💳 v25 ③ 신용카드 — 한도 여유 내 일시불 · 부족분 10만 원↑ 이면 2개월 무이자 할부
    const dueDay = ((G.card || cardDefaults()).nextBillDay || 0);
    h += '<button class="ev-fbtn card" type="button" data-evt-fund="card" data-evt-idx="' + i + '"' + (p.canCard ? '' : ' disabled') + '>'
      + '💳 신용카드로 긁기 (일시불) <small>' + (p.canCard
          ? U.won(p.short) + ' · 한도 여유 ' + U.won(p.cardRoom) + ' · 결제일 Day ' + dueDay + ' 청구'
          : '한도 초과 — 필요 ' + U.won(p.short) + ' / 여유 ' + U.won(p.cardRoom)) + '</small></button>';
    if(p.cardInstOk){
      h += '<button class="ev-fbtn card inst" type="button" data-evt-fund="card_inst" data-evt-idx="' + i + '"' + (p.canCardInst ? '' : ' disabled') + '>'
        + '💳 2개월 무이자 할부 <small>' + (p.canCardInst
            ? '월 ' + U.won(p.cardMonthly) + ' × ' + D.card.installmentMonths + '회 · 이자 0원 · 첫 회차 결제일 Day ' + dueDay
            : '한도 초과 — 필요 ' + U.won(p.short) + ' / 여유 ' + U.won(p.cardRoom)) + '</small></button>';
    }
    h += '</div>';
  });
  h += '</div><div class="note">선택에 따라 현금 · 기력 · 멘탈 · 평판이 바뀌어요. 현금이 모자란 지출은 ① 파킹통장 비상금(부족분만 자동 출금) → ② 마이너스 통장(한도 50만 · 연 12% 일할 · 신용 하락) → ③ 신용카드(결제일 청구 · 10만 원↑ 2개월 무이자 할부) 순서로 막아요.</div>';
  return h;
}
function tryTriggerEvent(forceId){
  const L = lifeOf();
  const pool = forceId ? D.events.filter(e => e.id === forceId) : D.events.filter(eventCond);
  if(!pool.length){ L.nextMin = Math.round(gameAbsMin() + U.rand(D.life.idleGap[0], D.life.idleGap[1])); return null; }
  let tot = 0; for(const e of pool) tot += (e.w || 1);
  let r = Math.random() * tot, ev = pool[pool.length - 1];
  for(const e of pool){ r -= (e.w || 1); if(r <= 0){ ev = e; break; } }
  G.event = ev; L.seen[ev.id] = G.day;
  L.nextMin = Math.round(gameAbsMin() + U.rand(D.life.gap[0], D.life.gap[1]));   // 선택 전에 닫아도 연속 트리거 방지
  openSheet(ev.icon + ' ' + ev.title, eventCardHtml(ev), 'event');
  SR.Audio.sfx('call');
  return ev;
}
function fxChips(fx){
  if(!fx) return '';
  const chips = [], sgn = v => (v > 0 ? '+' : '−') + Math.abs(v);
  const chip = (v, cls) => '<span class="fx-chip ' + (v > 0 ? 'up' : 'down') + '">' + cls + '</span>';
  if(fx.cash) chips.push(chip(fx.cash, '💵 ' + (fx.cash > 0 ? '+' : '−') + U.won(Math.abs(fx.cash))));
  if(fx.energy) chips.push(chip(fx.energy, '⚡ 기력 ' + sgn(fx.energy)));
  if(fx.hunger) chips.push(chip(fx.hunger, '🍚 허기 ' + sgn(fx.hunger)));
  if(fx.mental) chips.push(chip(fx.mental, '🧠 멘탈 ' + sgn(fx.mental)));
  if(fx.rep) chips.push(chip(fx.rep, '⭐ 평판 ' + sgn(fx.rep)));
  if(fx.cond) chips.push(chip(fx.cond, '🔧 정비 ' + sgn(fx.cond)));
  if(fx.rest) chips.push('<span class="fx-chip up">🌅 휴식 버프 +' + fx.rest + '초</span>');
  return chips.join('');
}
/* 선택지 효과 적용 — 현금은 0 미만 불가 · 멘탈/평판/기력/허기/정비 0~100 클램프 · 이벤트 현금은 가계부(오늘)에 지출/수입으로 기록 */
function applyEventFx(fx){
  if(!fx) return;
  const L = lifeOf();
  if(fx.cash){
    const before = G.cash;
    G.cash = Math.max(0, G.cash + fx.cash);
    const delta = G.cash - before;
    if(G.ledger && G.ledger.today && delta){
      if(delta < 0) G.ledger.today.eventPay = (G.ledger.today.eventPay || 0) - delta;
      else G.ledger.today.eventGain = (G.ledger.today.eventGain || 0) + delta;
    }
  }
  if(fx.energy) G.energy = clamp(G.energy + fx.energy, 0, 100);
  if(fx.hunger) G.hunger = clamp(G.hunger + fx.hunger, 0, 100);
  if(fx.mental) L.mental = clamp(L.mental + fx.mental, 0, 100);
  if(fx.rep) L.rep = clamp(L.rep + fx.rep, 0, 100);
  if(fx.cond) L.cond = clamp(L.cond + fx.cond, 0, 100);
  if(fx.rest) G.buffs.rest = (G.buffs.rest || 0) + fx.rest;
}
function applyEventChoice(i, fund){
  const ev = G.event; if(!ev) return false;
  const c = ev.c[i]; if(!c) return false;
  const p = eventFundPlan(c);
  let funding = null;
  if(p.short > 0){
    const CR = G.credit || (G.credit = creditDefaults());
    if(fund === 'parking'){
      if(!p.canPark){ toast('🏦 파킹통장 비상금이 부족해요 · 잔고 ' + U.won(p.park), 'warn', 2400); SR.Audio.sfx('err'); return false; }
      G.savings.parkingBal -= p.short; G.cash += p.short;            // 부족분만 자동 출금
      funding = {type:'parking', park:p.short, bal:G.savings.parkingBal};
      // 🏦 v97 — 차감 금액(−₩) nowrap 보호(문구·수치·로직 불변)
      toast('🏦 비상금 자동 출금 <span style="white-space:nowrap">−' + U.won(p.short) + '</span> <small>파킹통장 잔고 ' + U.won(G.savings.parkingBal) + '</small>', 'gold', 3200);
      SR.Audio.sfx('cash');
    } else if(fund === 'overdraft'){
      if(!p.canOd){ toast('📉 마이너스 통장 한도 초과 · 여유 ' + U.won(p.room) + ' / 필요 ' + U.won(p.rest), 'warn', 2600); SR.Audio.sfx('err'); return false; }
      let parkUse = 0;
      if(p.park > 0){ parkUse = p.park; G.savings.parkingBal = 0; G.cash += parkUse; }   // 비상금을 다 곳고도 모자라면 마통으로
      G.cash += p.rest;
      CR.overdraft = (CR.overdraft || 0) + p.rest;
      const d = creditAddScore(D.credit.delta.use);                  // 마통 사용 1회 −10
      funding = {type:'overdraft', park:parkUse, od:p.rest, delta:d, score:CR.score, bal:CR.overdraft};
      toast('📉 마이너스 통장 ' + U.won(p.rest) + ' 사용 <small>잔액 ' + U.won(CR.overdraft) + ' / 한도 ' + U.won(D.credit.overdraft.limit) + ' · 💳 신용 ' + (d < 0 ? '−' : '+') + Math.abs(d) + ' → ' + CR.score + '점</small>', 'warn', 3800);
      SR.Audio.sfx('err');
    } else if(fund === 'card' || fund === 'card_inst'){
      const CDc = G.card || (G.card = cardDefaults());
      if(fund === 'card_inst' && p.short < D.card.installmentMin){ toast('💳 할부는 10만 원 이상부터 고를 수 있어요', 'warn', 2400); SR.Audio.sfx('err'); return false; }
      if(!p.canCard){ toast('💳 신용카드 한도 초과 · 여유 ' + U.won(p.cardRoom) + ' / 필요 ' + U.won(p.short), 'warn', 2600); SR.Audio.sfx('err'); return false; }
      G.cash += p.short;                                           // applyEventFx가 필요액 전액을 현금에서 빼도록 부족분을 카드로 충당
      if(fund === 'card'){
        CDc.balance = (CDc.balance || 0) + p.short;                // 일시불 잔액 누적 → 다음 결제일 청구
        funding = {type:'card', card:p.short, bal:CDc.balance, debt:cardDebtAmt(), limit:cardLimit(), dueDay:CDc.nextBillDay};
        toast('💳 신용카드 일시불 ' + U.won(p.short) + ' <small>카드 사용액 ' + U.won(cardDebtAmt()) + ' / 한도 ' + U.won(cardLimit()) + ' · 결제일 Day ' + CDc.nextBillDay + ' 청구</small>', 'gold', 3400);
        SR.Audio.sfx('cash');
      } else {
        const monthly = cardInstallmentMonthly(p.short, D.card.installmentMonths);
        CDc.installments.push({id:'ci' + G.day + '-' + CDc.installments.length + '-' + (p.short % 997), label:String(ev.title || '할부 결제').slice(0, 48), total:p.short, remaining:p.short, monthly:monthly, monthsLeft:D.card.installmentMonths});
        funding = {type:'card_inst', card:p.short, monthly:monthly, months:D.card.installmentMonths, debt:cardDebtAmt(), dueDay:CDc.nextBillDay};
        toast('💳 2개월 무이자 할부 ' + U.won(p.short) + ' <small>월 ' + U.won(monthly) + ' × ' + D.card.installmentMonths + '회 · 첫 회차 결제일 Day ' + CDc.nextBillDay + '</small>', 'gold', 3600);
        SR.Audio.sfx('cash');
      }
    } else {
      toast('💸 현금이 부족해요 — ① 비상금 출금 또는 ② 마이너스 통장으로 결제해 주세요', 'warn', 2400);
      SR.Audio.sfx('err'); return false;
    }
  }
  applyEventFx(c.fx);
  const L = lifeOf();
  L.log.push({day:G.day, id:ev.id, choice:i}); if(L.log.length > D.life.logMax) L.log.shift();
  L.nextMin = Math.round(gameAbsMin() + U.rand(D.life.gap[0], D.life.gap[1]));   // 다음 이벤트 24~42게임분(≈70~125초)
  G.event = null; saveProfile(); updateHUD();
  SR.Audio.sfx(c.fx && c.fx.cash > 0 ? 'cash' : 'ok');
  let fundChips = '';
  if(funding && funding.type === 'parking'){
    fundChips = '<span class="fx-chip down">🏦 비상금 자동 출금 −' + U.won(funding.park) + '</span><span class="fx-chip down">파킹통장 잔고 ' + U.won(funding.bal) + '</span>';
  } else if(funding && funding.type === 'overdraft'){
    if(funding.park > 0) fundChips += '<span class="fx-chip down">🏦 비상금 소진 −' + U.won(funding.park) + '</span>';
    fundChips += '<span class="fx-chip down">📉 마통 사용 +' + U.won(funding.od) + ' (잔액 ' + U.won(funding.bal) + ')</span>'
      + '<span class="fx-chip down">💳 신용 ' + (funding.delta < 0 ? '−' : '+') + Math.abs(funding.delta) + ' → ' + funding.score + '점</span>';
  } else if(funding && funding.type === 'card'){
    fundChips = '<span class="fx-chip down">💳 신용카드 일시불 +' + U.won(funding.card) + ' (누적 ' + U.won(funding.bal) + ')</span><span class="fx-chip down">💳 카드 여유 ' + U.won(Math.max(0, funding.limit - funding.debt)) + '</span>';
  } else if(funding && funding.type === 'card_inst'){
    fundChips = '<span class="fx-chip down">💳 2개월 무이자 할부 +' + U.won(funding.card) + ' (월 ' + U.won(funding.monthly) + ' × ' + funding.months + ')</span><span class="fx-chip down">💳 카드 결제일 Day ' + funding.dueDay + '</span>';
  }
  const fundLine = !funding ? '' : funding.type === 'parking'
    ? '🏦 <b>비상금 자동 출금</b> · 파킹통장에서 부족분 ' + U.won(funding.park) + ' 출금 · 잔고 ' + U.won(funding.bal)
    : funding.type === 'overdraft'
    ? '📉 <b>마이너스 통장</b>' + (funding.park > 0 ? ' · 비상금 ' + U.won(funding.park) + ' 소진 후' : '') + ' 부족분 ' + U.won(funding.od) + ' 사용 · 잔액 ' + U.won(funding.bal) + ' / 한도 ' + U.won(D.credit.overdraft.limit) + ' · 💳 신용 ' + funding.score + '점'
    : funding.type === 'card'
    ? '💳 <b>신용카드 일시불</b> · 부족분 ' + U.won(funding.card) + ' 결제 · 카드 사용액 ' + U.won(funding.debt) + ' / 한도 ' + U.won(funding.limit) + ' · 결제일 Day ' + funding.dueDay + ' 청구'
    : '💳 <b>2개월 무이자 할부</b> · ' + U.won(funding.card) + ' → 월 ' + U.won(funding.monthly) + ' × ' + funding.months + '회 · 총 이자 0원 · 첫 회차 결제일 Day ' + funding.dueDay;
  const t = '<div class="ev-result"><div class="ev-ic">' + ev.icon + '</div><div class="ev-tx"><b>' + c.r + '</b></div></div><div class="ev-fx">' + fxChips(c.fx) + fundChips + '</div>'
    + (funding ? '<div class="ev-fundline">' + fundLine + '</div>' : '')
    + '<div class="note">🧠 멘탈 ' + Math.round(L.mental) + ' · ⭐ 평판 ' + Math.round(L.rep) + ' · 💳 신용 ' + creditScore() + '점 — 가계부(🧾) 헤더에서 계속 볼 수 있어요.</div>';
  openSheet(ev.title, t, 'event');                    // 결과 카드 — #sheetClose(44px)로 닫기
  try { if(typeof checkMilestones === 'function') checkMilestones(); } catch(e){}
  updateHUD();
  return true;
}

/* ============ ⛽ v20 주유 · 🔧 정비 · 🛡️ 보험 유지비 ============ */
function fuelPct(kind){
  kind = kind || vehKind(activeVehId());
  return (G.life && G.life.fuel && G.life.fuel[kind] != null) ? G.life.fuel[kind] : 100;
}
function fuelBurn(km){
  const kind = vehKind(activeVehId()); if(kind === 'heli' || !G.life || !G.life.fuel) return;
  const F = D.fuel, tank = F.tankL[kind], kpl = F.kmPerL[kind]; if(!tank || !kpl) return;
  G.life.fuel[kind] = clamp(fuelPct(kind) - (km / kpl) / tank * 100, 0, 100);
}
function refuel(call){                               // call=true → 호출 주유 (+₩2,000)
  const L = lifeOf();
  const kind = vehKind(activeVehId());
  if(kind === 'heli') return toast('🚁 헬기는 주유소가 없어요', null, 1800);
  const F = D.fuel, pct = fuelPct(kind);
  if(pct >= 99.5) return toast('⛽ 기름이 가득해요', null, 1600);
  const liters = F.tankL[kind] * (100 - pct) / 100;
  const fuelCost = Math.round(F.pricePerL * liters * ((typeof newsFx === 'function' ? newsFx().fuelMul : 1) || 1));
  const price = fuelCost + (call ? F.callFee : 0);
  if(G.cash < price){ toast('💸 현금이 부족해요', 'warn'); SR.Audio.sfx('err'); return; }
  G.cash -= price;
  if(G.ledger) G.ledger.today.fuelPaid = (G.ledger.today.fuelPaid || 0) + fuelCost;   // v20 선불 회계 — 기름값만 (호출 수수료는 비용)
  L.fuel[kind] = 100; L.fuelWarned = false; L.dryWarned = false;
  saveProfile(); updateHUD(); SR.Audio.sfx('cash');
  // ⛽ v97 — 주유 금액·호출 수수료 금액/부호 nowrap 보호 · v98 호출 수수료도 U.won() 천 단위 콤마(호출 +₩2,000)
  toast('⛽ 주유 완료 · ' + liters.toFixed(1) + 'L · <span style="white-space:nowrap">' + U.won(price) + '</span>' + (call ? ' <small><span style="white-space:nowrap">호출 +' + U.won(F.callFee) + '</span></small>' : ''), 'gold', 2600);
  try { refreshLedgerKpi(); } catch(e){}   // 🔄 v107 — 가계부 시트가 열려 있으면 KPI 정합 유지(선불 회계라 순수익 불변 · 닫혀 있으면 무부하)
  try { refreshLedgerUpkeep(); } catch(e){}   // ⛽🔧 v107 — 시트 연 채 주유 즉시 현금 잔액·연료 %·선불 박스·정산 때 나갈 돈 in-place 갱신
}
function repairVehicle(){
  const L = lifeOf(), c = L.cond, cost = r100((100 - c) * D.vehicleUpkeep.repairPerPt);
  if(cost <= 0) return toast('🔧 정비 상태가 최고예요', null, 1600);
  if(G.cash < cost){ toast('💸 현금이 부족해요', 'warn'); SR.Audio.sfx('err'); return; }
  G.cash -= cost;
  if(G.ledger) G.ledger.today.repairPaid = (G.ledger.today.repairPaid || 0) + cost;   // v20 선불 회계
  L.cond = 100; L.condWarned = false;
  saveProfile(); updateHUD(); SR.Audio.sfx('buy');
  toast('🔧 정비 완료 · ' + U.won(cost) + ' <small>정비 상태 100%</small>', 'gold', 2400);
  try { refreshLedgerKpi(); } catch(e){}   // 🔄 v107 — 가계부 시트가 열려 있으면 KPI 정합 유지(선불 회계라 순수익 불변 · 닫혀 있으면 무부하)
  try { refreshLedgerUpkeep(); } catch(e){}   // ⛽🔧 v107 — 시트 연 채 정비 즉시 현금 잔액·정비 %·선불 박스·정산 때 나갈 돈 in-place 갱신
}
function policyDaily(){ const I = D.insurance, L = (G.life && G.life.ins) ? G.life.ins : {level:0};
  return r100(I.monthly * (1 - I.discountPerLvl * L.level) * (1 - creditInsDiscount()) / 30) + vehicleInsDaily(); }   // 💳 v24 신용 700↑ 보험료 5% 추가 할인 · 🚗 v27 차량 등급별 보험 일할 가산(최고 등급 1대만)
function onAccident(){
  const I = D.insurance, L = lifeOf(); if(!L) return;
  const hadClean = !!L.ins.cleanToday;   // 💥 v98 — 직전 무사고 기록만(실제 리셋 변수 L.ins.cleanToday 와 1:1 · safeStreak 는 건드리지 않음)
  const fine = I.accidentFine;   // 💥 v106 — 현금 차감·가계부 누적·토스트가 같은 변수 하나를 쓴다(하드코딩 0)
  L.ins.cleanToday = false;
  G.cash = Math.max(0, G.cash - fine);
  if(G.ledger && G.ledger.today) G.ledger.today.accidentFines = Math.max(0, Math.round(Number(G.ledger.today.accidentFines) || 0)) + Math.max(0, Math.round(Number(fine) || 0));   // 💥 v106 — 접촉사고 처리비 가계부 오늘 현실 비용에 누적(현금 차감과 동일 변수 fine · 중복 가산 0)
  L.rep = clamp(L.rep - I.accidentRep, 0, 100);
  L.cond = clamp(L.cond - D.vehicleUpkeep.accidentCond, 0, 100);
  // 💥 v97 — v96 신호위반 토스트와 같은 문체·규칙으로 390px 1줄 압축 + 각 수치 블록(구분자 `·` 포함) nowrap 보호 · 실제 차감 변수 그대로(하드코딩 0)
  toast('<span style="white-space:nowrap">💥 접촉사고 ·</span> <span style="white-space:nowrap">−' + U.won(fine) + ' ·</span> <span style="white-space:nowrap">⭐ −' + I.accidentRep + ' ·</span> <span style="white-space:nowrap">🔧 −' + D.vehicleUpkeep.accidentCond + '</span>', 'warn', 3200);
  // 🛡️ v98 — 무사고 기록이 실제로 리셋될 때만 짧은 보조 1줄 토스트(실제 상태 변화 L.ins.cleanToday true→false 와 100% 일치 · safeStreak 는 변경하지 않으므로 조건 제외)
  if(hadClean) toast('<span style="white-space:nowrap">🛡️ 무사고 기록 리셋</span>', 'warn', 2600);
  saveProfile(); updateHUD();
  try { refreshLedgerKpi(); } catch(e){}   // 🔄 v106 — 가계부 시트가 열려 있으면 접촉사고 즉시 순수익·어제 대비 증감·안전운전 요약 in-place 갱신(닫혀 있으면 무부하)
  try { refreshLedgerDetail(); } catch(e){}   // 🧾 v108 — 시트 연 채 영수증 상세(처리비 행·현실 비용·선불·히어로·cashDue·순자산)까지 새로 연 openLedger 와 100% 일치 in-place 갱신
}
/* ⛽🔧 연료 · 정비 경고 토스트 (1회씩) — frame()에서 호출 */
function updateUpkeepWarn(){
  const L = G.life; if(!L || !G.started || G.fading || sheetOpen()) return;
  if(G.mode === 'drive'){
    const kind = vehKind(activeVehId());
    if(kind !== 'heli'){
      const fp = fuelPct(kind);
      if(fp <= 0 && !L.dryWarned){ L.dryWarned = true; toast('⛽ 시동이 꺼질 듯… 🧾 가계부에서 주유하세요', 'warn', 3200); SR.Audio.sfx('err'); }
      else if(fp > 0 && fp <= D.fuel.warnPct && !L.fuelWarned){ L.fuelWarned = true; toast('⛽ 연료 부족 (' + Math.round(fp) + '%) — 🧾 가계부 → 주유하기', 'warn', 3200); }
    }
  }
  if(L.cond <= D.vehicleUpkeep.warnCond && !L.condWarned){ L.condWarned = true; toast('🔧 정비 상태 ' + Math.round(L.cond) + '% — 🧾 가계부 → 정비하기', 'warn', 3200); }
}

/* ============ 배달 ============ */
/* 배달료: 기본 + 거리 + 🚀장거리 할증(75m~) + 🚀초장거리 보너스(150m~) + 케이크 + 신호 준수 + (v16) 🌧️폭우 +35% + ⏰피크 +15% + (v21) 🏙️구역 단가 payMul */
function callPayBreakdown(dist, cake, late, zoneId){
  const DL = D.delivery, LG = D.ledger;
  const base = r100(DL.base * newsFx().fareMul);
  const distPay = r100(dist * DL.perM);
  const longPay = dist >= DL.longMin ? r100(dist * DL.longPerM) : 0;
  const superPay = dist >= DL.superMin ? DL.superBonus : 0;
  const cakePay = (cake && !late) ? DL.cakeBonus : 0;
  const preZone = base + distPay + longPay + superPay + cakePay;
  const zn = zoneId ? D.zoneById[zoneId] : null;
  const zoneMul = (zn && zn.payMul) || 1;                                  // v21 — 구역별 배달 단가 성향
  const zonePay = zoneMul !== 1 ? r100(preZone * (zoneMul - 1)) : 0;      // 강남 +8% · 잠실 +5% · … · 신림 −8%
  const subtotal = preZone + zonePay;
  const rain = !!(W.moodCfg && W.moodCfg.rain === 1);
  const tm = Math.floor(G.timeMin) % 1440;
  const peak = LG.peak.windows.some(w => tm >= w[0] && tm < w[1]);
  const weatherPay = rain ? r100(subtotal * LG.weather.rain.rate) : 0; // 🌧️ 폭우 +35%
  const peakPay = peak ? r100(subtotal * LG.peak.rate) : 0;            // ⏰ 피크 +15%
  return {base:base, distPay:distPay, longPay:longPay, superPay:superPay, cakePay:cakePay, long:longPay>0,
    zoneId:zn ? zn.id : null, zoneName:zn ? zn.name : null, zoneMul:zoneMul, zonePay:zonePay,
    subtotal:subtotal, weatherPay:weatherPay, peakPay:peakPay, rain:rain, peak:peak,
    total: subtotal + weatherPay + peakPay};
}
function makeCall(){
  // 픽업지는 현재 구역 위주(65%) — 가끔 다른 구역 픽업도 등장
  const px0 = G.mode === 'drive' ? G.pos.x : (G.mode === 'foot' ? G.char.x : (G.lastPortal ? G.lastPortal.x : 0));
  const pz0 = G.mode === 'drive' ? G.pos.z : (G.mode === 'foot' ? G.char.z : (G.lastPortal ? G.lastPortal.z : 0));
  const pzone = D.zoneAt(px0, pz0);
  let pool = D.pickups.filter(s => (s.zone || D.zoneAt(s.x, s.z)) === pzone);
  if(!pool.length || Math.random() < 0.32) pool = D.pickups;
  const store = U.pick(pool);
  const sz = store.zone || D.zoneAt(store.x, store.z);
  // 58% 확률로 다른 구역까지 가는 장거리 고수익 콜!
  const longCall = Math.random() < 0.58;
  let cands = [];
  if(longCall){
    cands = D.drops.filter(x => {
      const dz = x.zone || D.zoneAt(x.x, x.z);
      const dd = U.dist(store.x, store.z, x.x, x.z);
      return dz !== sz && dd >= 82 && dd <= D.delivery.longMax;   // v22 — 최대 200m 상한(여의도↔잠실 250m+ 이상치 방지)
    });
  }
  if(!cands.length){
    cands = D.drops.filter(x => { const dd = U.dist(store.x, store.z, x.x, x.z); return dd >= 26 && dd <= 92; });
  }
  if(!cands.length) cands = D.drops;
  const drop = U.pick(cands);
  const dist = U.dist(store.x, store.z, drop.x, drop.z);
  const pay = callPayBreakdown(dist, !!store.cake, false, sz);   // v21 — 픽업 매장 구역 단가 payMul 반영
  G.call = {store:store, drop:drop, dist:dist, est:pay.total, cake:!!store.cake, long:pay.long, super:pay.superPay>0, rain:pay.rain, peak:pay.peak, t:0, life:25};
  callSecShown = -1; syncCallSec();   // ⏳ v152 — 콜 카드 머리에 남은 수락 시간 숫자(호출 직후 25초)
  $('callFrom').textContent = store.icon + ' ' + store.name;
  $('callTo').textContent = drop.name;
  $('callInfo').textContent = (pay.superPay > 0 ? '🚀 초장거리 ' : pay.longPay > 0 ? '🚀 장거리 ' : '')
    + '픽업 ' + Math.round(U.dist(G.pos.x, G.pos.z, store.x, store.z)) + 'm · 배달 ' + Math.round(dist) + 'm' + (store.cake ? ' · ⏱80초' : '')
    + (pay.rain ? ' · 🌧️ 폭우 +35% · 취소 위험 ↑' : '') + (pay.peak ? ' · ⏰ 피크 +15%' : '');
  $('callPay').textContent = '~' + U.won(pay.total);
  hudEls.call.classList.toggle('long', !!pay.longPay);
  hudEls.call.classList.toggle('rain', !!pay.rain);
  hudEls.call.classList.remove('hidden');
  SR.Audio.sfx('call');
}
/* ⏳ v152 — 배달콜 카드 수락 남은 시간 숫자 카운트다운(사전 프로브 실측: 3px 막대만 scaleX 로 줄어 숫자·문구·aria 0 → 남은 초를 알 수 없음)
   · 기존 .call-head 텍스트 노드("새 배달 콜")만 "새 배달 콜 · N초 남음" 으로 교체(새 노드·새 CSS·새 버튼·새 저장 키 0) · 1초 단위로 바뀔 때만 DOM 쓰기 · 막대(#callTimer scaleX)는 그대로
   · life 25초(기존) · 시트가 열려 있는 동안 기존 규칙대로 G.call.t 가 멈추므로 카운트다운도 함께 멈춤 · SR.debug.makeCall()/dismissCall() 기존 경로 그대로 */
let callSecShown = -1;
function syncCallSec(){
  const c = G.call, h = hudEls.call ? hudEls.call.querySelector('.call-head') : null; if(!c || !h) return;
  const sec = Math.max(1, Math.ceil(c.life - c.t));
  if(sec === callSecShown) return;
  callSecShown = sec;
  for(let n = h.firstChild; n; n = n.nextSibling){
    if(n.nodeType === 3 && n.nodeValue && n.nodeValue.trim()){ n.nodeValue = '새 배달 콜 · ' + sec + '초 남음'; return; }
  }
}
function dismissCall(){ G.call = null; callSecShown = -1; hudEls.call.classList.add('hidden'); G.callTimer = 9; }
function acceptCall(){
  const c = G.call; if(!c) return;
  G.delivery = {store:c.store, drop:c.drop, dist:c.dist, stage:'pickup', compliant:true, violations:0, cake:c.cake, deadline:null, late:false, acceptT:nowT};
  G.call = null; hudEls.call.classList.add('hidden');
  toast('🛵 콜 수락! <b>' + c.store.name + '</b>로 픽업 출발' + (c.long ? ' · 🚀 장거리 고수익 콜!' : ''), 'gold');
  SR.Audio.sfx('ok');
  if(G.mode === 'interior') toast('건물 밖으로 나가서 출발하세요!', 'gold');
}
/* ============ 🛡️ v89 안전운전 연속 보너스(무사고·신호 준수 콤보) ============
   · 저장: 기존 G.stats.safeStreak (sr3d.stats 안 · 새 localStorage 키 0)
   · completeDelivery(): 이번 배달 신호위반 0회면 safeStreak +1, 1회 이상이면 0으로 리셋
   · 단계 보너스(단계 배타 — 10배수 > 5배수 > 3배수 중 하나만):
       3의 배수(5·10 배수 제외) 안전운전 팁        +₩15,000
       5의 배수(10 배수 제외)   모범 라이더 보너스  +₩30,000 + 💎2 (SR.gems.add · 'safe_streak_5')
       10의 배수               무사고 마스터        +₩60,000 + 💎5 (SR.gems.add · 'safe_streak_10') — 이후 매 10배수마다 반복
   · 보너스 현금은 팁처럼 원천징수 대상 밖(받은 금액 그대로) · 완료 영수증·토스트에 표시
   · 신호위반(redLightViolation) 시 즉시 초기화 + v94 '🚦 신호 위반! 안전운전 N연속 초기화 · 3연속 시 +₩15,000' 토스트 1줄(prev 1은 간결 · prev 0은 생략) → v95 '🚦 N연속 초기화 · 다시 3연속 시 +₩15,000' 1줄(390px 에서 금액 고아 줄바꿈 0) */
const SAFE_TIER = { tipAt:3, tipCash:15000, modelAt:5, modelCash:30000, modelGems:2, masterAt:10, masterCash:60000, masterGems:5 };
function safeStreakNow(){ return Math.max(0, Math.floor(Number(G.stats && G.stats.safeStreak) || 0)); }
function safeBestNow(){ return Math.max(0, Math.floor(Number(G.stats && G.stats.safeBest) || 0)); }   // 🏆 v90 최고 연속 기록(위반 초기화에도 유지)
/* 🏆 v92 — 신기록 직후 주간 랭킹 시트 '최고 M연속' 배지 1회성 축하 연출 플래그(메모리 전용 · 새 localStorage 키 0) */
let safeRecordPopN = 0, safeRecordPopDone = false;
function safeRecordPopNow(){ return (safeRecordPopN > 0 && !safeRecordPopDone) ? safeRecordPopN : 0; }
function safeStreakBonus(n){
  n = Math.floor(Number(n) || 0);
  if(n <= 0) return null;
  if(n % SAFE_TIER.masterAt === 0) return {kind:'master', title:'무사고 마스터', short:'무사고 마스터', cash:SAFE_TIER.masterCash, gems:SAFE_TIER.masterGems, reason:'safe_streak_10'};
  if(n % SAFE_TIER.modelAt === 0) return {kind:'model', title:'모범 라이더 보너스', short:'모범 라이더', cash:SAFE_TIER.modelCash, gems:SAFE_TIER.modelGems, reason:'safe_streak_5'};
  if(n % SAFE_TIER.tipAt === 0) return {kind:'tip', title:'안전운전 팁', short:'안전운전 팁', cash:SAFE_TIER.tipCash, gems:0, reason:'safe_streak_3'};
  return null;
}
function safeStreakNext(n){
  n = Math.max(0, Math.floor(Number(n) || 0));
  for(let k=1;k<=SAFE_TIER.masterAt;k++){ const b = safeStreakBonus(n + k); if(b) return {left:k, at:n + k, bonus:b}; }
  return null;
}
function safeStreakNextText(n){
  const nx = safeStreakNext(n);
  return nx ? ('다음 보너스: ' + nx.at + '연속 ' + nx.bonus.title + ' +' + U.won(nx.bonus.cash) + (nx.bonus.gems ? ' + 다이아 ' + nx.bonus.gems : '') + ' (' + nx.left + '건 남음)') : '';
}
/* 🏆 v91 — 최고 기록(safeBest) 기준 다음 보너스 마일스톤까지 남은 배달 건수 (3/5/10연속 · 이후 10배수) */
function safeBestNextTarget(best){
  best = Math.max(0, Math.floor(Number(best) || 0));
  for(let k=1;k<=SAFE_TIER.masterAt;k++){ const b = safeStreakBonus(best + k); if(b) return {left:k, at:best + k, bonus:b}; }
  return null;
}
function safeBestTargetText(best){
  const nx = safeBestNextTarget(best);
  return nx ? ('다음 보너스 목표: ' + nx.at + '연속 ' + nx.bonus.title + ' +' + U.won(nx.bonus.cash) + (nx.bonus.gems ? ' + 다이아 ' + nx.bonus.gems : '') + ' (' + nx.left + '건 남음)') : '';
}
/* 🔔 v93 — 다음 안전운전 보너스 마일스톤(3 / 5 / 10 · 10 이상은 다음 10의 배수)까지의 미니 진행 바 정보 */
function safeProgInfo(n){
  n = Math.max(0, Math.floor(Number(n) || 0));
  let next;
  if(n < SAFE_TIER.tipAt) next = SAFE_TIER.tipAt;
  else if(n < SAFE_TIER.modelAt) next = SAFE_TIER.modelAt;
  else if(n < SAFE_TIER.masterAt) next = SAFE_TIER.masterAt;
  else next = (Math.floor(n / SAFE_TIER.masterAt) + 1) * SAFE_TIER.masterAt;
  let bonus = safeStreakBonus(next);
  if(!bonus){ const nx = safeStreakNext(n); next = nx ? nx.at : next; bonus = nx ? nx.bonus : {kind:'tip', title:'안전운전 팁', cash:0, gems:0}; }
  const pct = Math.max(0, Math.min(100, Math.round(n / next * 100)));
  return { cur:n, next:next, pct:pct, bonus:bonus };
}
/* 🔔 v93 — 안전운전 신기록·마일스톤 사운드/햅틱 (외부 오디오 파일 0 · 기존 SR.Audio WebAudio 컨텍스트/톤 재사용 · 메모리 기록만 · 새 localStorage 키 0)
   kind 'record'    : 신기록 달성(safeN > safeBestPrev && safeBestPrev >= 3) → 맑은 상승 3음 아르페지오 + 🎉 가벼운 햅틱 [18,30,28]
   kind 'milestone' : 3/5/10연속 보너스 달성 → 따뜻한 2음 벨 + 햅틱 22ms (신기록과 동시면 record 1회만 재생해 겹침 방지)
   음소거·SFX 꺼짐·오디오 컨텍스트 잠김 시 에러 없이 조용히 스킵 */
let safeSfxLast = null;
function safeHapticPattern(kind){
  if(!G.settings || G.settings.haptics === false) return false;
  const rec = kind === 'record';
  try{ if(SR.Native && typeof SR.Native.isNative === 'function' && SR.Native.isNative() && typeof SR.Native.haptic === 'function') return !!SR.Native.haptic(rec ? 28 : 22); }catch(e){}
  try{ if(typeof navigator !== 'undefined' && navigator.vibrate){ const r = navigator.vibrate(rec ? [18, 30, 28] : 22); return r !== false; } }catch(e){}
  return false;
}
function playSafeChime(kind){
  kind = kind === 'record' ? 'record' : 'milestone';
  const nowMs = (typeof performance !== 'undefined' && performance.now) ? Math.round(performance.now()) : Date.now();
  const rec = { kind:kind, seq:(safeSfxLast ? (safeSfxLast.seq || 0) + 1 : 1), t:nowMs, played:false, reason:'', haptic:false };
  try{
    const A = SR.Audio;
    if(!A || !A.ready || !A.ctx || A.ctx.state !== 'running'){ rec.reason = 'locked'; }
    else if(A.muted || A.sfxOn === false || (G.settings && G.settings.sfxVol === 0)){ rec.reason = 'muted'; }
    else {
      const c = A.ctx.currentTime + 0.004;
      if(kind === 'record'){
        [784, 987.8, 1318.5].forEach((f, i)=> A.tone(f, c + i * 0.085, 0.30, 'triangle', 0.11));
        A.tone(1975.5, c + 0.255, 0.45, 'sine', 0.05);
      } else {
        A.tone(1046.5, c, 0.22, 'sine', 0.11);
        A.tone(1318.5, c + 0.13, 0.42, 'sine', 0.10);
      }
      rec.played = true;
    }
  }catch(e){ rec.reason = 'error'; }
  if(rec.played){
    try{ rec.haptic = safeHapticPattern(kind); }catch(e){ rec.haptic = false; }
  }
  safeSfxLast = rec;
  return rec;
}
function completeDelivery(){
  const d = G.delivery; if(!d) return;
  const DL = D.delivery;
  const pay = callPayBreakdown(d.dist, d.cake, d.late, d.store && d.store.zone);   // v21 — 구역 단가 반영
  const sigOk = d.violations === 0;
  const sigPay = sigOk ? DL.signalBonus : 0;
  // 🛡️ v89 안전운전 연속 — 무위반이면 +1, 이번 배달에 위반이 1회 이상이면 0으로 리셋 후 다시 시작
  const safePrev = safeStreakNow();
  const safeBestPrev = safeBestNow();   // 🏆 v91 — 신기록 경신 판정용(갱신 전 최고 기록)
  G.stats.safeStreak = sigOk ? (safePrev + 1) : 0;
  const safeN = safeStreakNow();
  if(safeN > safeBestNow()) G.stats.safeBest = safeN;   // 🏆 v90 안전운전 최고 기록 갱신(신호위반 초기화에도 유지)
  const safeNewRecord = safeN > safeBestPrev;   // 🏆 v91 — 이전 최고 기록 경신 여부
  safeRecordPopN = safeNewRecord ? safeN : 0;   // 🏆 v92 — 신기록 직후 1회성 랭킹 축하 연출 플래그(다음 일반 배달 시 해제)
  safeRecordPopDone = false;
  const safeBonus = sigOk ? safeStreakBonus(safeN) : null;
  const safeCash = safeBonus ? safeBonus.cash : 0;
  const safeGems = safeBonus ? safeBonus.gems : 0;
  const boxMul = D.boxLevels[G.boxLv-1].mul;
  const preTotal = pay.total + sigPay;
  const boxPay = Math.round(preTotal * (boxMul - 1) / 100) * 100;
  const tip = rollTip(d, sigOk, pay.rain);          // 🙏 팁은 배달통 배수 밖 · 마지막에 가산
  const total = preTotal + boxPay + tip + safeCash;   // 🛡️ v89 안전운전 연속 보너스 가산
  const feePay = total - tip - safeCash;              // 🧾 v28 원천징수 대상 = 팁·연속 보너스 제외 배달 수수료(기본+거리+할증+보너스·배달통)
  const withhold = taxWithholdDelivery(feePay);      // 3.3% 원천징수 · withheldYtd/grossYtd/monthGross 누적 · today.withheld
  const netPay = total - withhold;                   // 실제 입금액 (세후)
  const stars = reviewStars(d);
  G.cash += netPay;
  G.stats.deliveries++; G.stats.earned += total; if(d.cake && !d.late) G.stats.cake++;
  if(safeGems > 0) SR.gems.add(safeGems, safeBonus.reason);   // 🛡️ v89 연속 보너스 다이아 — SR.gems 단일 지갑 경유
  wrOnDelivery();   // 🏆 v83 주간 배달 건수 +1 (sr3d.weeklyRank · 주가 바뀜 시 롤오버 · rank_sync 즉시 송신)
  ledgerOnDelivery(pay, sigPay, boxPay, tip, d, stars, total);
  if(G.ledger && safeCash > 0) G.ledger.today.safePay = (G.ledger.today.safePay || 0) + safeCash;   // 🛡️ v89 가계부 — 매출 합계 포함 · 항목 별도 표기
  questEvent('delivery'); if(d.store && d.store.spot) questEvent('hotplace');
  // 📺 전면 광고 피로도 카운터: "배달 완료" 성공 1건만 기록 (실패·오락실 직후는 기록/노출 안 함)
  if(SR.Ads && SR.Ads.noteDelivery) SR.Ads.noteDelivery();
  saveProfile(); updateQuestBadge(); haptic(30);
  // 영수증
  let h = '<div class="row"><span>기본 배달료</span><b>' + U.won(pay.base) + '</b></div>'
    + '<div class="row"><span>거리 보상 (' + Math.round(d.dist) + 'm × ' + U.won(DL.perM) + ')</span><b>' + U.won(pay.distPay) + '</b></div>'
    + (pay.longPay > 0 ? '<div class="row"><span>🚀 장거리 할증 (' + Math.round(d.dist) + 'm × ' + U.won(DL.longPerM) + ')</span><b>+' + U.won(pay.longPay) + '</b></div>' : '')
    + (pay.superPay > 0 ? '<div class="row"><span>🚀 초장거리 보너스 (' + DL.superMin + 'm+)</span><b>+' + U.won(pay.superPay) + '</b></div>' : '')
    + (sigOk
        ? '<div class="row"><span>신호 준수 보너스</span><b>+' + U.won(sigPay) + '</b></div>'
        : '<div class="row neg"><span>신호위반 ' + d.violations + '회 (보너스 없음)</span><b>-</b></div>')
    + (sigOk
        ? '<div class="row" data-safe-row="streak"><span>🛡️ 안전운전 연속</span><b data-safe-streak="' + safeN + '">' + safeN + '연속</b></div>'
          + (safeBonus ? '<div class="row plus" data-safe-bonus="' + safeBonus.kind + '" data-safe-cash="' + safeCash + '" data-safe-gems="' + safeGems + '" title="' + safeBonus.title + ' (' + safeN + '연속)"><span>🛡️ ' + safeBonus.short + ' (' + safeN + '연속)</span><b>+' + U.won(safeCash) + (safeGems ? ' · 💎' + safeGems : '') + '</b></div>' : '')
        : '<div class="row neg" data-safe-row="reset"><span>🛡️ 안전운전 초기화 (신호위반 ' + d.violations + '회)</span><b>0연속</b></div>')
    + (d.cake ? (d.late ? '<div class="row neg"><span>🎂 케이크 시간 초과</span><b>₩0</b></div>' : '<div class="row"><span>🎂 케이크 보너스</span><b>+' + U.won(pay.cakePay) + '</b></div>') : '')
    + (pay.zonePay ? '<div class="row"><span>🏷️ ' + pay.zoneName + ' 구역 단가 (' + (pay.zoneMul >= 1 ? '+' : '−') + Math.round(Math.abs(pay.zoneMul - 1) * 100) + '%)</span><b>' + wonS(pay.zonePay) + '</b></div>' : '')
    + (boxPay > 0 ? '<div class="row"><span>배달통 Lv.' + G.boxLv + ' 보너스</span><b>+' + U.won(boxPay) + '</b></div>' : '')
    + (pay.weatherPay > 0 ? '<div class="row"><span>🌧️ 폭우 할증 (+35%)</span><b>+' + U.won(pay.weatherPay) + '</b></div>' : '')
    + (pay.peakPay > 0 ? '<div class="row"><span>⏰ 피크타임 할증 (+15%)</span><b>+' + U.won(pay.peakPay) + '</b></div>' : '')
    + (tip > 0 ? '<div class="row plus"><span>🙏 고객 팁</span><b>+' + U.won(tip) + '</b></div>' : '')
    + '<div class="row neg rc-tax" data-rc-tax="1" title="원천징수 = 팁·연속 보너스 제외 배달 수수료의 3.3% (소득세 3.0% + 지방소득세 0.3%)"><span>💰 원천징수 3.3%</span><b>−' + U.won(withhold) + '</b></div>'
    + '<div class="rc-taxsub" aria-hidden="true">소득세 3.0% + 지방소득세 0.3%</div>'
    + '<div class="row"><span>⭐ 고객 리뷰' + (d.violations > 0 ? ' (신호위반 ' + d.violations + '회)' : '') + (d.late ? ' (지연)' : '') + '</span><b>★' + stars.toFixed(1) + '</b></div>'
    + (()=>{   // 🛡️ v94 — 배달 완료 영수증 하단 안전운전 다음 보너스 1줄 안내(.rc-safe-next · 390px 1줄 유지)
        const sp = safeProgInfo(safeN);
        const left = Math.max(0, sp.next - safeN);
        const reset = (safeN <= 0);
        let txt, aria;
        if(reset){
          const tipB = safeStreakBonus(SAFE_TIER.tipAt) || {title:'안전운전 팁', cash:SAFE_TIER.tipCash, gems:0};
          txt = '🛡️ 안전운전 초기화 · 다시 ' + SAFE_TIER.tipAt + '연속 시 +' + U.won(tipB.cash);
          aria = '안전운전 초기화 · 다시 ' + SAFE_TIER.tipAt + '연속 시 ' + tipB.title + ' +' + U.won(tipB.cash);
        } else {
          txt = '🛡️ 안전운전 ' + safeN + '연속 · ' + left + '건 더 → +' + U.won(sp.bonus.cash) + (sp.bonus.gems ? ' · 💎' + sp.bonus.gems : '');
          aria = '안전운전 ' + safeN + '연속 · 다음 ' + sp.bonus.title + ' +' + U.won(sp.bonus.cash) + (sp.bonus.gems ? ' · 💎' + sp.bonus.gems : '') + '까지 ' + left + '건 남음';
        }
        return '<div class="rc-safe-next" data-rc-safe="1" data-rc-safe-reset="' + (reset ? '1' : '0') + '" data-rc-safe-cur="' + safeN + '" data-rc-safe-next="' + sp.next + '" data-rc-safe-left="' + left + '" role="status" aria-label="' + wrEsc(aria) + '" title="' + wrEsc(aria) + '"><span class="rc-safe-next-txt" data-rc-safe-txt="1">' + wrEsc(txt) + '</span></div>';
      })();
  $('rcRows').innerHTML = h; $('rcTotal').textContent = U.won(netPay);
  hudEls.receipt.classList.remove('hidden');
  { const rr = $('rcRows'); if(rr){ rr.classList.remove('rc-end'); rr.classList.toggle('rc-more', rr.scrollHeight > rr.clientHeight + 1); } }   // 🧾 v160 — 행이 넘쳐 스크롤될 때만 아래 페이드 스크롤 힌트(.rc-more)
  G.receiptTimer = 8;
  rcHover = false; rcTouchPause = false; rcTitleTxt = ''; syncReceiptSec();   // 🧾 v153 — 제목에 남은 초 표시 시작('🧾 배달 완료! · 8초 후 닫힘') · v154 터치 일시정지 초기화
  // 📺 보상형 광고 ①: 영수증 [광고 보고 보상 2배] (배달 1건당 1회)
  G.receipt = {total: total, doubled: false};
  G.receiptAdBusy = false;
  const rcAd = $('rcAdDouble'); if(rcAd){ rcAd.disabled = false; rcAd.innerHTML = '📺 광고 보고 보상 2배'; }
  const rcNote = $('rcAdNote'); if(rcNote) rcNote.textContent = '테스트 광고 · 실제 광고/과금 없음 (1회)';
  G.delivery = null; G.callTimer = 11;
  W.setBeacon(null);
  SR.Audio.sfx('complete'); SR.Audio.sfx('cash');
  // 💰 v97 — 자주 뜨는 배달·금융 토스트 금액/부호 nowrap 보호(문구·수치·로직 불변 · 줄바꿈 보호 태그만)
  toast('🧾 배달 완료! <span style="white-space:nowrap"><b>' + U.won(netPay) + '</b> 입금 ·</span>' + (withhold > 0 ? ' <span style="white-space:nowrap">원천징수 3.3% −' + U.won(withhold) + ' ·</span>' : '') + (pay.longPay > 0 ? ' <span style="white-space:nowrap">🚀 장거리 할증 포함 ·</span>' : '') + (sigOk ? ' <span style="white-space:nowrap">🛡️ ' + safeN + '연속</span>' : ' <span style="white-space:nowrap">🛡️ 연속 초기화</span>'), 'gold');
  if(safeBonus) toast('🛡️ ' + safeBonus.title + '! <b>' + safeN + '연속</b> <span style="white-space:nowrap">보너스 <b>+' + U.won(safeCash) + '</b></span>' + (safeGems ? ' · 💎 +' + safeGems : ''), 'gold', 3200);   // 🛡️ v89 연속 달성 보너스 안내 · v97 금액 nowrap
  if(safeNewRecord && safeBestPrev >= 3) toast('🏆 안전운전 신기록! <b>' + safeN + '연속</b> 달성', 'gold', 2800, {keep:true});   // 🏆 v91 — 이전 최고 3연속 이상을 경신했을 때만 1줄 신기록 안내 · v92 보호 토스트
  // 🔔 v93 — 안전운전 신기록·마일스톤 사운드/햅틱 (동시 달성이면 record 1회만 재생해 겹침 방지)
  if(safeNewRecord && safeBestPrev >= 3) playSafeChime('record');
  else if(sigOk && safeBonus) playSafeChime('milestone');
  try { if(typeof checkMilestones === 'function') checkMilestones(); } catch(e){}   // v18 순자산 마일스톤
  try { refreshLedgerKpi(); } catch(e){}   // 🔄 v104 — 가계부 시트가 열려 있으면 배달·순수익·서브 힌트·안전운전 즉시 갱신(닫혀 있으면 무부하)
  try { refreshLedgerDetail(); } catch(e){}   // 🧾 v108 — 시트 연 채 영수증 상세(매출·수수료·안전운전 보너스·배달 건수·현금·cashDue·순자산)까지 새로 연 openLedger 와 100% 일치 in-place 갱신
}
function updateDelivery(dt, t){
  const d = G.delivery;
  if(!d || G.mode === 'interior'){ if(G.mode==='interior') W.setBeacon(null); return; }
  // ⏰ v16 지연 취소: 수락 후 240초(폭우 180초) 초과 → 고객이 주문 취소 · 보상 0 · 평판 별점은 그대로
  const cancelLimit = (W.moodCfg && W.moodCfg.rain === 1) ? D.ledger.cancelAfterSec.rain : D.ledger.cancelAfterSec.normal;
  if(d.acceptT != null && t - d.acceptT > cancelLimit){
    if(G.ledger) G.ledger.today.cancelled++;
    toast('😤 고객이 주문을 취소했어요 · 배달이 늦어졌어요 (' + Math.round(cancelLimit) + '초 초과)', 'warn', 2800);
    G.delivery = null; G.callTimer = 12; W.setBeacon(null);
    saveProfile(); updateHUD(); return;
  }
  const tx = d.stage==='pickup' ? d.store.x : d.drop.x, tz = d.stage==='pickup' ? d.store.z : d.drop.z;
  const cx = G.mode==='drive' ? G.pos.x : G.char.x, cz = G.mode==='drive' ? G.pos.z : G.char.z;
  const dist = U.dist(cx, cz, tx, tz);
  W.setBeacon(tx, tz, d.stage==='pickup' ? '#ffd166' : (d.cake ? '#ff7eb6' : '#5ee6a8'));
  if(dist < 5.2){
    if(d.stage === 'pickup'){
      d.stage = 'drop';
      d.deadline = d.cake ? t + D.delivery.cakeTime : null;
      toast('📦 픽업 완료! <b>' + d.drop.name + '</b>(으)로 출발' + (d.cake ? ' · ⏱ ' + D.delivery.cakeTime + '초 안에!' : ''), 'good');
      SR.Audio.sfx('bell'); SR.Audio.sfx('ok');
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
const input = {jx:0, jy:0, accel:false, brake:false, up:false, down:false, keys:{}};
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
  hold($('bUp'), ()=>{ input.up = true; }, ()=>{ input.up = false; });
  hold($('bDown'), ()=>{ input.down = true; }, ()=>{ input.down = false; });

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
    const rng = !!(e.target && e.target.matches && e.target.matches('input[type="range"]'));   // ♿ v141 — 설정 볼륨 슬라이더 포커스 중에는 Arrow/Space 기본 조작(값 변경·input 이벤트)을 가로채지 않는다
    const rcScr = !!(e.target && e.target.closest && e.target.closest('#rcRows'));   // 🧾 v161 — 최대 영수증 행 스크롤(.rc-rows)에 키보드 포커스가 있으면 Arrow/Space 는 스크롤 기본 동작에 맡긴다(주행 입력·가로채기 제외)
    if(!rng && !rcScr) input.keys[e.code] = true;
    if(window.SR && SR.MG && SR.MG.isOpen && SR.MG.isOpen()){ if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].indexOf(e.code) >= 0) e.preventDefault(); return; }
    if(e.code === 'KeyF' && G.mode === 'drive') dismount();
    else if(e.code === 'KeyF' && G.mode === 'foot') mountIfNear();
    else if(e.code === 'KeyE' || e.code === 'Enter'){
      if(G.mode === 'foot' && G.nearPortal) enterPortal(G.nearPortal);
      else if(G.mode === 'interior' && G.promptSpot) doSpotAction(G.promptSpot);
    }
    if(!rng && !rcScr && ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].indexOf(e.code) >= 0) e.preventDefault();
  });
  window.addEventListener('keyup', e=>{ input.keys[e.code] = false; });
}
function moveAxes(){
  if(window.SR && SR.MG && SR.MG.isOpen && SR.MG.isOpen()) return {x:0, y:0}; // 미니게임 중에는 캐릭터 이동 잠금
  const k = input.keys;
  let mx = input.jx + (k.KeyD||k.ArrowRight?1:0) - (k.KeyA||k.ArrowLeft?1:0);
  let my = input.jy + (k.KeyW||k.ArrowUp?1:0) - (k.KeyS||k.ArrowDown?1:0);
  mx = clamp(mx, -1, 1); my = clamp(my, -1, 1);
  return {x:mx, y:my};
}

/* ============ 하차 / 탑승 ============ */
function dismount(){
  if(G.mode !== 'drive') return;
  G.handleView = false; $('bHandle').classList.remove('on'); setHandleBtn(false);
  const vid = activeVehId();
  if(vehKind(vid) === 'heli'){
    const sY = surfY(G.pos.x, G.pos.z);
    if(G.alt > sY + 0.45){ toast('🛬 먼저 <b>▼ 하강</b>으로 착륙한 뒤 하차하세요!', null, 1700); return; }
    if(sY > 0.5){ toast('🏙 옥상에는 내릴 수 없어요. 지상(바닥)에 착륙한 뒤 하차하세요', null, 2200); return; }
  }
  const fx = Math.sin(G.pos.yaw), fz = Math.cos(G.pos.yaw);
  // 왼쪽 옆에 세우기
  const o = {x:G.pos.x - fz*1.25, z:G.pos.z + fx*1.25};
  W.resolve(o, 0.5);
  G.char.x = o.x; G.char.z = o.z; G.char.yaw = G.pos.yaw;
  charG.position.set(G.char.x, groundY(G.char.x, G.char.z), G.char.z); charG.rotation.y = G.char.yaw;
  charG.visible = true;
  G.speed = 0; G.alt = 0; G.vSpeed = 0;
  G.mode = 'foot';
  chase.yaw = G.pos.yaw; chase.init = false; orbit.yaw = 0;
  $('bAccel').classList.add('hidden'); $('bBrake').classList.add('hidden');
  $('bUp').classList.add('hidden'); $('bDown').classList.add('hidden');
  const v = vehById(vid);
  $('bAction').textContent = (v ? v.icon : '🛵') + ' 탑승'; $('bAction').classList.remove('hidden');
  syncVehicleVisual();
  SR.Audio.engine(0, false); SR.Audio.sfx('tap');
  toast('🅿️ 하차! 조이스틱으로 걸어 다니고, 건물 앞에서 [입장]을 누르세요', null, 2800);
  saveProfile();
}
function mountIfNear(){
  if(G.mode !== 'foot') return;
  if(U.dist(G.char.x, G.char.z, G.pos.x, G.pos.z) > 4.2) return;
  G.mode = 'drive';
  G.alt = 0; G.vSpeed = 0;
  charG.visible = false;
  chase.init = false; chase.yaw = G.pos.yaw; orbit.yaw = 0;
  const vid = activeVehId(), v = vehById(vid), vkind = (v && v.kind) || 'scooter';
  $('bAction').textContent = '🅿️ 하차';
  $('bAccel').classList.remove('hidden'); $('bBrake').classList.remove('hidden');
  $('bUp').classList.toggle('hidden', vkind !== 'heli'); $('bDown').classList.toggle('hidden', vkind !== 'heli');
  $('bInterior').classList.add('hidden');
  syncVehicleVisual();
  SR.Audio.sfx('ok');
  toast((v ? v.icon : '🛵') + ' <b>' + (v ? v.name : '탑승') + '</b> 탑승! ' + (vkind === 'heli' ? '▲상승 ▼하강으로 날아 보세요' : '안전운전하세요'), null, 1900);
  saveProfile();
}

/* ============ 주행 물리 ============ */
function groundY(x, z){
  for(const cx of D.blocks) for(const cz of D.blocks){
    if(Math.abs(x-cx) < 14 && Math.abs(z-cz) < 14) return 0.16;
  }
  return 0;
}
function nearestSigAhead(x, z, fx, fz, t){
  let best = null, bd = 1e9;
  for(const ix of D.roads) for(const iz of D.roads){
    if(!W.hasSignal(ix, iz)) continue;   // v82 — 신호 없는 교차로는 정지선 안내·판정 제외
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
/* v86 — 🚦 신호등이 있는 교차로에 전방 ≤45m 접근 중일 때: 그 교차로(내 진행 축)의 신호 상태·남은 시간·거리
   · 진행 방향 축(NS: z축 주행/EW: x축 주행)을 먼저 정하고, 내가 달리고 있는 도로 근처(lane · roadHalf+1)일 때만
   · 교차로 상자(±5.6m) 안에 들어오면 그 교차로는 제외(− 이미 통과) → 다음 교차로 또는 null
   · 선호하는 순서: 전방 진행 거리(along)가 가장 가까운 W.hasSignal 교차로 · 남은 시간은 W.sigRemain */
const SIG_CHIP_RANGE = 45;
function sigAheadInfo(x, z, fx, fz, t){
  const ns = Math.abs(fz) >= Math.abs(fx);
  let lane = null, best = 1e9;
  if(ns){ for(const r of D.roads){ const d = Math.abs(x - r); if(d < best){ best = d; lane = r; } } }
  else { for(const r of D.roads){ const d = Math.abs(z - r); if(d < best){ best = d; lane = r; } } }
  if(lane == null || best > D.roadHalf + 1.0) return null;   // 도로 밖(건물·인도)
  let ix = null, iz = null, bd = 1e9;
  for(const r of D.roads){
    const ixT = ns ? lane : r, izT = ns ? r : lane;
    if(!W.hasSignal(ixT, izT)) continue;
    const along = ns ? (r - z) * (fz >= 0 ? 1 : -1) : (r - x) * (fx >= 0 ? 1 : -1);   // 전방 진행 거리(m)
    if(along < 5.6 || along > SIG_CHIP_RANGE) continue;                                  // 교차로 상자 안·사거리 밖 제외
    const dist = Math.hypot(ixT - x, izT - z);
    if(dist > SIG_CHIP_RANGE) continue;
    if(along < bd){ bd = along; ix = ixT; iz = izT; }
  }
  if(ix == null) return null;
  const sr = W.sigRemain ? W.sigRemain(ix, iz, ns ? 'NS' : 'EW', t) : null;
  if(!sr) return null;
  return { ix:ix, iz:iz, axis: ns ? 'NS' : 'EW', state:sr.state, remain:sr.remain, total:sr.total, sec:sr.sec, dist:Math.hypot(ix - x, iz - z) };
}
function redLightViolation(){
  const DL = D.delivery;
  const hadSafe = safeStreakNow();   // 🛡️ v89 — 위반 시 연속 안전운전 초기화 안내용
  const fine = DL.violationFine, repLoss = 1, maintLoss = D.vehicleUpkeep.violationCond;   // 🚨 v96 — 실제 차감값과 토스트 수치가 같은 변수를 쓰도록 단일화(하드코딩 0)
  G.stats.violations++;
  if(G.ledger && G.ledger.today) G.ledger.today.violations = Math.max(0, Math.floor(Number(G.ledger.today.violations) || 0)) + 1;   // 🧾 v100 — 오늘의 장부 '오늘 신호위반' 실시간 +1(배달 완료 전에도 openLedger에 즉시 반영 · ledgerOnDelivery 중복 가산 제거)
  G.cash = Math.max(0, G.cash - fine);
  if(G.ledger && G.ledger.today) G.ledger.today.fines = Math.max(0, Math.round(Number(G.ledger.today.fines) || 0)) + Math.max(0, Math.round(Number(fine) || 0));   // 🚨 v105 — 가계부 오늘 현실 비용에 신호위반 벌금 누적(현금 차감과 동일 변수 fine · 배달 완료 때 중복 가산 0)
  if(G.delivery){ G.delivery.violations++; G.delivery.compliant = false; }
  G.sigCool = Math.max(0, Number(D.traffic && D.traffic.cool) || 0);   // v85 — 연쇄 벌금 방지 쿨다운(4.0초)
  flash(); SR.Audio.sfx('buzz');
  if(G.life){ G.life.ins.cleanToday = false; G.life.rep = clamp(G.life.rep - repLoss, 0, 100); G.life.cond = clamp(G.life.cond - maintLoss, 0, 100); }   // v20 신호위반 → 무사고 기록 리셋 · 평판 −1 · 정비 −2
  // 🚨 v96 — 주행 중 한눈에 읽히는 1줄 문구 + 수치 블록(−₩30,000 · ⭐ −1 · 🔧 −2)을 구분자 `·` 와 함께 nowrap span 으로 묶어 부호/숫자 고아 줄바꿈 0(넓은 화면 1줄 · 좁아지면 `·` 뒤에서만 줄바꿈)
  toast('<span style="white-space:nowrap">🚨 신호위반 ·</span> <span style="white-space:nowrap">−' + U.won(fine) + ' ·</span> <span style="white-space:nowrap">⭐ −' + repLoss + ' ·</span> <span style="white-space:nowrap">🔧 −' + maintLoss + '</span>', 'warn', 2800);
  if(hadSafe > 0){   // 🛡️ v89 — 현재 연속이 있었으면 즉시 0으로 초기화 + 1줄 안내 · v94 — 2연속 이상은 잃은 연속 수와 재도전 보너스 힌트
    G.stats.safeStreak = 0;
    if(hadSafe >= 2){
      const tipB = safeStreakBonus(SAFE_TIER.tipAt) || {cash:SAFE_TIER.tipCash};
      // 🧾 v95 — 390px 토스트(내용 폭 ~311px)에서 금액만 다음 줄에 고아로 떨어지지 않도록 짧은 1줄 문구로 압축 · 재도전 구절은 한 덩어리 nowrap(넓은 화면 1줄 · 좁아지면 구절 단위 줄바꿈)
      toast('🚦 ' + hadSafe + '연속 초기화 · <span style="white-space:nowrap">다시 ' + SAFE_TIER.tipAt + '연속 시 +' + U.won(tipB.cash) + '</span>', 'warn', 2600);
    } else {
      toast('🚦 신호 위반! 안전운전 연속 초기화', 'warn', 2600);
    }
  }
  saveProfile();
  try { refreshLedgerKpi(); } catch(e){}   // 🔄 v104 — 가계부 시트가 열려 있으면 신호위반·안전운전 요약 즉시 갱신(닫혀 있으면 무부하)
  try { refreshLedgerDetail(); } catch(e){}   // 🧾 v108 — 시트 연 채 영수증 상세(벌금 행·현실 비용·선불·히어로·cashDue·순자산)까지 새로 연 openLedger 와 100% 일치 in-place 갱신
}
/* v85 — 신호위반 판정 단일 규칙(3D 신호등 상태·유예·저속 오탐·쿨다운 · v82 기반 대폭 완화)
   · 빨간불이 아니면 0 (초록·황색·신호 없음)
   · 빨간불 전환 후 redGrace(3.5초) 안에는 단속 0 — 노란불 3초 예고 + 빨간불 직후 3.5초 관대
   · |속도| ≤ minViolationSpeed(4.5m/s) 서행·정지 중 오탐 0
   · 쿨다운(4.0초) 중 재진입은 0 — 한 교차로 연쇄 벌금 방지 */
function sigViolation(sig, speed, cool){
  const T = D.traffic || {};
  if(!sig || sig.state !== 'red') return false;
  if((Number(sig.redAge) || 0) < (T.redGrace != null ? T.redGrace : 3.5)) return false;
  if(Math.abs(Number(speed) || 0) <= (T.minViolationSpeed != null ? T.minViolationSpeed : 4.5)) return false;
  if(cool > 0) return false;
  return true;
}
let scooterSteerVisual = 0, scooterPrevSpeed = 0;
/* 헬리콥터가 착륙할 수 있는 지면/옥상 높이 (신명백화점 옥상 · 탈것 전시장 지붕) */
function surfY(x, z){
  if(x > 9.2 && x < 30.8 && z > -30.8 && z < -9.2){
    const dx = Math.abs(x - 20), dz = Math.abs(z + 20);
    return (dx < 7.8 && dz < 7.8) ? 54.1 : 52.1;
  }
  if(x > -19.6 && x < -5.4 && z > -16.1 && z < -6.9) return 6.46;
  return 0;
}
/* ============ v87 🛞 소프트 핸들링 · 약한 방향 보정 (설정 '주행 보정' ON/OFF · 기본 ON) ============
   · 조향 곡선: sign(x) · ((|x| − dead) / (1 − dead))^exp — 살짝 민 조이스틱(0.3)은 0.141(구 0.30 대비 −53%), 풀 틸트(1.0)는 1.0 그대로(최대 회전력 유지)
   · 중앙 복귀 댐핑: 미는 동안 attack(18/s) · 놓거나 중앙으로 돌아올 때 release(7/s) — 직진 복귀가 부드럽다
   · 약한 방향 보정(어시스트): |steer| < 0.12 로 거의 직진 중일 때만 · 경로 안내 중이면 다음 경유지 방향과 각도 차 ≤ 35° 일 때 ·
     직선 도로 위면 지금 달리는 도로 축과 차 ≤ 35° 일 때 · 도로 가장자리 1.2m 안쪽이면 안쪽 10° 편향 —
     최대 보정 0.30 rad/s(풀 조향 2.0 rad/s 의 약 15%) · 완전 자동 주행 절대 금지 · 큰 조향(|steer| ≥ 0.5)·유턴은 유저 100% 우선(OFF 시 보정 0) */
const SOFT_TUNE = { exp:1.50, dead:0.04, attack:18, release:7,
  assistSteerMax:0.12, assistMaxDeg:35, assistRate:0.75, assistMaxRate:0.30,
  edgeMargin:1.2, edgeAngle:10 * Math.PI / 180 };
let softLast = { mode:'', w:0, diff:0, targetYaw:null, rate:0, dyaw:0 };
function softSteerCurve(x){
  const c = clamp(Number(x) || 0, -1, 1), a = Math.abs(c);
  if(a <= SOFT_TUNE.dead) return 0;
  const u = (a - SOFT_TUNE.dead) / (1 - SOFT_TUNE.dead);
  return (c < 0 ? -1 : 1) * Math.pow(u, SOFT_TUNE.exp);
}
function softRoadInfo(x, z){
  const R = D.roads, RH = D.roadHalf || 6;
  let vI = 0, vD = 1e9, hI = 0, hD = 1e9;
  for(let i=0;i<R.length;i++){
    const dv = Math.abs(x - R[i]); if(dv < vD){ vD = dv; vI = i; }
    const dh = Math.abs(z - R[i]); if(dh < hD){ hD = dh; hI = i; }
  }
  return { vI:vI, vD:vD, hI:hI, hD:hD, RH:RH };
}
function softAssistCalc(x, z, yaw, speed, steerMag, dt){
  const T = SOFT_TUNE, out = { mode:'', w:0, diff:0, targetYaw:null, rate:0, dyaw:0 };
  if(!(speed > 0.8)) return out;                                   // 정지·후진 중 보정 0
  const w = clamp((T.assistSteerMax - Math.abs(steerMag)) / T.assistSteerMax, 0, 1);   // |steer| ≥ 0.12 → 0 (유저 우선)
  if(w <= 0) return out;
  out.w = w;
  const maxRad = T.assistMaxDeg * Math.PI / 180;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  let tY = null, mode = '';
  // 1) 경로 안내 중: 다음 경유지 방향과 각도 차 ≤ 35° 일 때만 아주 약하게 정렬
  if(nav.floorOn && nav.path && nav.path.length >= 2){
    const dx = nav.nextX - x, dz = nav.nextZ - z;
    if(Math.hypot(dx, dz) > 0.8){
      const ty = Math.atan2(dx, dz);
      if(Math.abs(U.angDiff(yaw, ty)) <= maxRad){ tY = ty; mode = 'route'; }
    }
  }
  // 2) 직선 도로: 지금 달리는 도로 축(교차로 밖 한 도로 위)과 차 ≤ 35° → 약하게 정렬 · 가장자리 1.2m 안쪽이면 안쪽 10° 편향
  if(tY == null){
    const ri = softRoadInfo(x, z), RH = ri.RH;
    const onV = ri.vD <= RH, onH = ri.hD <= RH;
    if(onV !== onH){
      const edgeStart = RH - T.edgeMargin;
      if(onV){
        const ay = fz >= 0 ? 0 : Math.PI;                           // 수직(남북) 도로 축
        const off = x - D.roads[ri.vI];
        let ty = ay, m = 'road';
        if(Math.abs(off) > edgeStart){
          const lat = off * (-Math.cos(ay));                        // 도로 오른쪽이 +
          const inAng = clamp((Math.abs(off) - edgeStart) / T.edgeMargin, 0, 1) * T.edgeAngle;
          ty = ay + Math.sign(lat) * inAng; m = 'road+edge';
        }
        if(Math.abs(U.angDiff(yaw, ty)) <= maxRad){ tY = ty; mode = m; }
      } else {
        const ay = fx >= 0 ? Math.PI/2 : -Math.PI/2;                // 수평(동서) 도로 축
        const off = z - D.roads[ri.hI];
        let ty = ay, m = 'road';
        if(Math.abs(off) > edgeStart){
          const lat = off * Math.sin(ay);
          const inAng = clamp((Math.abs(off) - edgeStart) / T.edgeMargin, 0, 1) * T.edgeAngle;
          ty = ay + Math.sign(lat) * inAng; m = 'road+edge';
        }
        if(Math.abs(U.angDiff(yaw, ty)) <= maxRad){ tY = ty; mode = m; }
      }
    }
  }
  if(tY == null) return out;
  const diff = U.angDiff(yaw, tY);
  const rate = clamp(diff * T.assistRate, -T.assistMaxRate, T.assistMaxRate) * w;   // rad/s
  out.mode = mode; out.diff = diff; out.targetYaw = tY; out.rate = rate;
  out.dyaw = (dt != null) ? rate * Math.max(0, Number(dt) || 0) : 0;
  return out;
}
function updateDrive(dt, t){
  const vid = activeVehId();
  const V = vehById(vid) || D.vehicles[0];
  const kind = V.kind || 'scooter';
  if(kind === 'heli') return updateFlight(dt, t);
  const vg = activeVeh();
  const ax = moveAxes();
  const k = input.keys;
  const throttle = clamp(Math.max(ax.y, 0) + (input.accel?1:0) + (k.Space?0:0), 0, 1);
  const braking = input.brake || (k.KeyS && !k.KeyW) || k.Space ? 1 : 0;
  const steerRaw = clamp(ax.x, -1, 1);
  const softOn = !!G.settings.softSteer;                          // v87 — 주행 보정(소프트 핸들링) ON/OFF
  let steer = softOn ? softSteerCurve(steerRaw) : steerRaw;       // v87 — 곡선 조향(살짝은 미세하게 · 풀 틸트 1.0 유지)
  if(softOn){
    const prevSm = Number(G.steerSm) || 0;
    G.steerSm = U.damp(prevSm, steer, Math.abs(steer) >= Math.abs(prevSm) ? SOFT_TUNE.attack : SOFT_TUNE.release, dt);   // v87 — 밀 때 빠르게 / 놓을 때 부드러운 직진 복귀 댐핑
    steer = G.steerSm;
  } else { G.steerSm = steerRaw; }
  const accelRate = V.accel || 9.0, brakeRate = V.brake || 19, turnRate = V.turn || 2.0;
  // v16 — 비 오는 밤 빗길 물리 (최고속도 ×0.90 · 가속 ×0.92 · 제동 ×0.80 · 코너 ×0.88) · 좌표 이동은 그대로
  const wet = !!(W.moodCfg && W.moodCfg.rain === 1);
  const WK = D.ledger.wet;
  let maxS = driveMaxSpeed(V);
  if(wet) maxS *= WK.maxMul;

  if(throttle > 0) G.speed += accelRate * (wet ? WK.accelMul : 1) * throttle * dt;
  if(braking) G.speed -= brakeRate * (wet ? WK.brakeMul : 1) * dt;
  // drag
  G.speed -= G.speed * (kind === 'scooter' ? 0.5 : 0.42) * dt;
  if(throttle <= 0 && !braking){
    const dec = Math.min(Math.abs(G.speed), 2.4 * dt);
    G.speed -= Math.sign(G.speed) * dec;
  }
  G.speed = clamp(G.speed, -3.5, maxS);
  if(Math.abs(G.speed) < 0.02) G.speed = 0;
  // 📸 v20 과속 단속 — 최고속도 95% 이상으로 5초 넘게 달리면 단속 (확률 50% · 쿨다운 120초)
  G.overCool = Math.max(0, (G.overCool || 0) - dt);
  if(Math.abs(G.speed) > maxS * 0.95 && kind !== 'heli'){ G.overT = (G.overT || 0) + dt; } else G.overT = 0;
  if(G.overT > 5 && G.overCool <= 0 && Math.random() < 0.5){
    G.overT = 0; G.overCool = 120;
    G.cash = Math.max(0, G.cash - D.insurance.overspeedFine);
    const oL = lifeOf(); oL.rep = clamp(oL.rep - D.insurance.overspeedRep, 0, 100); oL.ins.cleanToday = false;
    // 🚨 v96 — 범칙금·평판 수치 블록 nowrap 보호(390px 1줄 · 좁아지면 `·` 뒤에서만 줄바꿈)
    toast('<span style="white-space:nowrap">📸 과속 단속! 범칙금 ' + U.won(D.insurance.overspeedFine) + ' ·</span> <span style="white-space:nowrap">평판 −' + D.insurance.overspeedRep + '</span>', 'warn', 2800);
    saveProfile(); updateHUD();
  }

  const ratio = clamp(Math.abs(G.speed) / (kind === 'super' ? 40 : kind === 'bike' ? 24 : 14), 0, 1.4);
  const turn = turnRate * clamp(Math.abs(G.speed) / (kind === 'super' ? 8.5 : 5.5), 0, 1) * (wet ? WK.turnMul : 1) * Math.sign(G.speed || 1);
  G.pos.yaw -= steer * turn * dt;
  if(softOn){
    const sa = softAssistCalc(G.pos.x, G.pos.z, G.pos.yaw, G.speed, Math.abs(steer), dt);   // v87 — 아주 약한 경로·도로 방향 보정
    if(sa.dyaw) G.pos.yaw += sa.dyaw;
    softLast = sa;
  } else softLast = { mode:'', w:0, diff:0, targetYaw:null, rate:0, dyaw:0 };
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
  ledgerAddKm(dt);   // v16 — 실시간 주행거리·기름값 누적

  // NPC 차 충돌
  G.carHitCool -= dt;
  for(const c of W.cars){
    const gp = c.g.position;
    const dd = U.dist(G.pos.x, G.pos.z, gp.x, gp.z);
    if(dd < 2.55 && G.carHitCool <= 0 && Math.abs(G.speed) > 1){
      const hardHit = Math.abs(G.speed) > 6;                        // v20 — 속도 > 6 이면 접촉사고 처리
      const dx = G.pos.x - gp.x, dz = G.pos.z - gp.z, l = Math.hypot(dx,dz) || 1;
      const oo = {x:gp.x + dx/l*2.7, z:gp.z + dz/l*2.7}; W.resolve(oo, 0.7);
      G.pos.x = oo.x; G.pos.z = oo.z; G.speed *= 0.25; G.carHitCool = 1.5;
      SR.Audio.sfx('honk');
      if(hardHit) onAccident();                                     // 💥 v20 접촉사고 — 합의금·평판·정비·무사고 기록 리셋
      else toast('💥 쿵! 차량 조심하세요', 'warn', 1500);
    }
  }

  // 신호위반 & 정지선 준수
  G.sigCool -= dt;
  const axis = Math.abs(fx) > Math.abs(fz) ? 'EW' : 'NS';
  const sig = W.signalAtPos(G.pos.x, G.pos.z, axis, t);
  if(sig){
    if(G.sigKey !== sig.key){
      G.sigKey = sig.key;
      if(sigViolation(sig, G.speed, G.sigCool)) redLightViolation();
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

  // 시각 반영 (코너링 틸트 · 가감속 피치 · 핸들 꺾임 · 브레이크등 · 배기 불꽃)
  const gy = groundY(G.pos.x, G.pos.z);
  for(const kk in VROOT) if(kk !== kind) VROOT[kk].visible = false;
  vg.visible = true;
  // v14 — 미세한 노면 서스펜션 바운스 (속도 비례 · 물리에는 영향 없음)
  const spdN = clamp(Math.abs(G.speed) / 12, 0, 1.15);
  const bounce = (Math.sin(t*17.0 + G.pos.x*0.7) * 0.55 + Math.sin(t*9.4 + G.pos.z*0.5) * 0.45) * 0.009 * spdN;
  vg.position.set(G.pos.x, gy + bounce, G.pos.z);
  vg.rotation.y = G.pos.yaw;
  // v14 — 주행 코너 틸트 (부드럽게 감쇠) + 미세한 차체 롤 흔들림
  const leanT = scooterSteerVisual * (kind === 'super' ? 0.15 : 0.42) * clamp(Math.abs(G.speed)/11, 0, 1) + Math.sin(t*5.3) * 0.006 * spdN;
  G.leanVis = U.damp(G.leanVis || 0, leanT, 6.5, dt);
  const lean = G.leanVis;
  // v16 — 빗길 미끄머짐 체감: 위치는 그대로, 차체 롤만 살짝 기운다
  G.slipVis = U.damp(G.slipVis || 0, (wet && steer !== 0) ? steer * 0.10 : 0, 5, dt);
  vg.rotation.z = lean + (G.slipVis || 0);
  const accel = (G.speed - scooterPrevSpeed) / Math.max(dt, 0.001); scooterPrevSpeed = G.speed;
  vg.rotation.x = U.damp(vg.rotation.x, clamp(-accel * 0.0045, -0.05, 0.055) + Math.sin(t*13.0) * 0.003 * spdN, 7, dt);
  const refs = vg.userData.refs;
  if(refs.wheels){
    const wheelR = refs.wheelR || (kind === 'scooter' ? 0.27 : 0.315);   // v52 — 스쿠터 실사 타이어 반경 0.27m · v54 바이크 0.325
    for(const w of refs.wheels) w.rotation.x += (G.speed / wheelR) * dt;
  }
  if(refs.steerG){                                                          // v52/v53 — 조향 그룹(스쿠터 핸들바·카울·앞바퀴 · 바이크 클립온/그립) 레익축 회전
    const sa = (refs.steerAxis && refs.steerAxis.isVector3) ? refs.steerAxis : new THREE.Vector3(0,1,0);
    refs.steerG.quaternion.setFromAxisAngle(sa, -scooterSteerVisual * (refs.steerAmp || 0.26));
  }
  if(refs.frontWheel && refs.frontSteerY != null) refs.frontWheel.rotation.y = scooterSteerVisual * refs.frontSteerY;
  if(refs.avatar3d && refs.avatar3d.ride) refs.avatar3d.ride.steer = scooterSteerVisual;   // v52/v53 — 조향에 따른 상체 트위스트·그립 추종
  if(refs.rider){
    if(refs.rider.torso) refs.rider.torso.rotation.z = -lean * 0.45;
    if(refs.rider.headPivot) refs.rider.headPivot.rotation.z = lean * 0.5;
  }
  if(refs.tailGlow) refs.tailGlow.material.opacity = braking ? 0.9 : 0.44;
  if(refs.tailHalo) refs.tailHalo.material.opacity = braking ? 0.3 : 0.13;
  const wetK = (W.moodCfg && W.moodCfg.wetK) || 1;
  if(refs.tailStreak) refs.tailStreak.material.opacity = Math.min(0.75, (braking ? 0.34 : 0.16) * wetK);
  if(refs.tailMat) refs.tailMat.color.setHex(braking ? 0xff1738 : 0xff2d4a);
  if(refs.under) refs.under.material.opacity = 0.35 + clamp(Math.abs(G.speed)/(maxS||1), 0, 1)*0.35;
  if(refs.flames){
    const fl = throttle > 0 ? clamp((G.speed - 6) / 26, 0.18, 1) : 0;
    for(let i=0;i<refs.flames.length;i++){
      const f = refs.flames[i];
      const on = fl > 0 && Math.sin(t*37 + i*2.3) > -0.25;
      f.material.opacity = on ? (f.isSprite ? 0.5*fl : 0.85*fl) : 0;
      if(!f.isSprite) f.scale.set(0.13 + 0.05*fl, 0.45 + fl*1.15 + Math.sin(t*41 + i)*0.16, 0.13 + 0.05*fl);
      else f.scale.setScalar(0.7 + fl*0.8);
    }
  }
  charG.visible = false;

  // 📱 핸들 거치대: 3인칭은 라이더 표시, 핸들 뷰(1인칭)는 라이더 몸 숨김 + 폰 발광 숨쉬기
  const twoWheel = (kind === 'scooter' || kind === 'bike');
  const refs2 = vg.userData.refs;
  if(refs2.riderGroup) refs2.riderGroup.visible = false;   // v38 — 3D 박스 라이더 대신 고퀄 2.5D 아바타 빌보드
  if(refs2.avatarSprite) refs2.avatarSprite.visible = !(twoWheel && G.handleView) && !(refs2.avatar3d && refs2.avatar3d.ready);   // v41 — 3D 준비되면 2.5D 숨김
  if(refs2.avatar3d){ AV3.setVisible(refs2.avatar3d, !(twoWheel && G.handleView)); if(!(twoWheel && G.handleView)) AV3.setMotion(refs2.avatar3d, 'Sitting', { fade:0.18 }); }   // v43 — 핸들 뷰(1인칭)에선 숨김 · 주행 내내 Sitting 클립
  if(refs2.rMirrorParts) for(const rm of refs2.rMirrorParts) rm.visible = !(kind === 'scooter' && G.handleView);
  if(refs.phoneMount && refs.phoneMount.userData.phone){
    refs.phoneMount.userData.phone.halo.material.opacity = 0.26 + 0.12 * Math.sin(t*3.1);
  }
  // 📱 핸들 뷰 버튼은 두바퀴 탈것 주행 중에만 표시
  setHandleBtn(twoWheel);

  // 추격 카메라 (GTA 시네마틱) 또는 📱 핸들 뷰(1인칭 — 거치대 폰 지도 + 서울 야경)
  const ratioN = clamp(Math.abs(G.speed) / (kind === 'super' ? 42 : kind === 'bike' ? 28 : 24), 0, 1.25);
  if(Math.abs(G.speed) > 0.8 && (nowT - orbit.lastDrag) > 0.7) orbit.yaw = U.dampAngle(orbit.yaw, 0, 3.0, dt);
  else if(Math.abs(G.speed) < 0.4 && (nowT - orbit.lastDrag) > 12) orbit.yaw = U.dampAngle(orbit.yaw, 0, 0.7, dt);
  const heal = !!G.healView;
  const targetFov = (heal ? 68 : 56) + ratioN*(kind === 'super' ? 22 : 20) + (braking ? 1.5 : 0);   // v14 힐링 뷰: 더 넓은 영화 같은 화각
  if(twoWheel && G.handleView){
    // v52 — 실사 스쿠터 좌석(0.794) 기준 라이더 눈높이 1.50 · 거치대 폰(y≈1.17, z≈0.17)이 화면 하단에 보이도록 살짝 아래 시선
    const isSc = (kind === 'scooter');
    const eyeY = isSc ? 1.43 : 1.42, eyeZ = isSc ? -0.04 : (kind === 'bike' ? -0.02 : -0.06);
    const yawOff = kind === 'bike' ? 0.08 : (isSc ? 0.06 : 0.28), pit = kind === 'bike' ? 1.85 : (isSc ? 2.0 : 0.6);
    const lookYaw = G.pos.yaw + orbit.yaw + yawOff;
    const ex = G.pos.x + Math.sin(G.pos.yaw)*eyeZ, ez = G.pos.z + Math.cos(G.pos.yaw)*eyeZ;
    cam.position.set(ex, gy + eyeY, ez);
    cam.lookAt(ex + Math.sin(lookYaw)*10, gy + eyeY - pit, ez + Math.cos(lookYaw)*10);
    cam.rotateZ(-lean * 0.55);
    cam.fov = U.damp(cam.fov, (heal ? 92 : 84) + ratioN*12 + (braking ? 1 : 0), 8, dt); cam.updateProjectionMatrix();
    chase.init = false; chase.x = cam.position.x; chase.y = cam.position.y; chase.z = cam.position.z;
  } else {
    const camAng = G.pos.yaw + Math.PI + orbit.yaw;
    // v14 — 힐링 뷰: 살짝 더 멀고 낮게 + 느린 시네마틱 카메라 감쇠
    // v44 — 기본 정후면(orbit 0) 스쿠터 카메라: 높이 2.92→3.22 · 거리 6.0→6.30 · 약한 3/4 오프셋(0.34m) + 시선 살짝 낮춤(lookAhead 2.9→2.65 · lookAt y 1.86→1.50)
    //        → 배달통(상단 ~1.41m) 뒤에 가리던 라이더 상체·허리까지 보임 (핸들 뷰·충돌·안장 정합은 불변 · 드로우콜 예산 유지)
    // v52 — 실사 스쿠터 비율(안장 0.794 · 머리 ~1.45 · 배달통 상단 ~1.24)에 맞춰 추격 카메라도 재정렬
    const dist = (kind === 'super' ? 7.4 : kind === 'bike' ? 5.05 : 4.90) + ratioN*1.00 + (heal ? 1.4 : 0);
    const height = (kind === 'super' ? 3.15 : kind === 'bike' ? 2.46 : 2.58) + ratioN*0.32 - (heal ? 0.62 : 0);
    const orbK = clamp(1 - Math.abs(orbit.yaw)/Math.PI, 0, 1); // 1=뒤(추격), 0=앞(얼굴)
    const shOff = (kind === 'scooter') ? 0.34 * (heal ? 0.4 : 1) * orbK : 0;   // v44 — 스쿠터만 약한 3/4 어깨 너머 오프셋(바이크·슈퍼카 기존 유지)
    const rgtX = -fz, rgtZ = fx;   // 차량 오른쪽(화면 오른쪽)
    const tx = G.pos.x + Math.sin(camAng)*dist + rgtX*shOff, ty = gy + height, tz = G.pos.z + Math.cos(camAng)*dist + rgtZ*shOff;
    if(!chase.init){ chase.x = tx; chase.y = ty; chase.z = tz; chase.yaw = G.pos.yaw; chase.init = true; }
    const dXZ = heal ? 3.8 : 5.5, dY = heal ? 3.0 : 4.5;
    chase.x = U.damp(chase.x, tx, dXZ, dt); chase.y = U.damp(chase.y, ty, dY, dt); chase.z = U.damp(chase.z, tz, dXZ, dt);
    cam.position.set(chase.x, chase.y, chase.z);
    const lookAhead = (heal ? 3.8 : (kind === 'scooter' ? 2.15 : (kind === 'bike' ? 2.45 : 2.9)))*orbK + 0.3;
    cam.lookAt(G.pos.x + fx*lookAhead + (-fz)*scooterSteerVisual*0.5*orbK, gy + U.lerp(1.3, kind === 'super' ? 0.9 : (kind === 'scooter' ? 1.16 : (kind === 'bike' ? 1.38 : 1.86)), 1-orbK) + (kind === 'super' ? 0.15 : 0) - (heal ? 0.22 : 0), G.pos.z + fz*lookAhead + fx*scooterSteerVisual*0.5*orbK);
    cam.rotateZ(-scooterSteerVisual * (heal ? 0.035 : 0.055) * clamp(Math.abs(G.speed)/14, 0, 1));
    cam.fov = U.damp(cam.fov, targetFov, 3.4, dt); cam.updateProjectionMatrix();
  }

  // 엔진음 (탈것별 배기음 차이) + 고유 배기 퍼퍼링/팝콘
  SR.Audio.engine(ratio, true, vid);
  G.popCool -= dt;
  if(G.popCool <= 0 && throttle > 0.6 && Math.abs(G.speed) > 2){
    if(kind === 'super' && G.speed > 12){ SR.Audio.pop(); G.popCool = 0.42 + Math.random()*0.45; }
    else if(kind === 'bike' && G.speed > 6){ SR.Audio.puff('bike'); G.popCool = 0.3 + Math.random()*0.4; }
    else if(kind === 'scooter' && G.speed > 2){ SR.Audio.puff('scooter'); G.popCool = 0.26 + Math.random()*0.3; }
  }

  // 버튼/프롬프트
  $('bAction').textContent = Math.abs(G.speed) < 0.5 ? '🅿️ 하차' : '🅿️ 서행 후 하차';
  $('bInterior').classList.add('hidden');
  $('bUp').classList.add('hidden'); $('bDown').classList.add('hidden');
}

/* ============ 헬리콥터 비행 (▲상승 / ▼하강) ============ */
function updateFlight(dt, t){
  const vg = heli, V = vehById(activeVehId()) || vehById('heli'), refs = vg.userData.refs;
  const ax = moveAxes();
  const k = input.keys;
  const throttle = clamp(Math.max(ax.y, 0) + (input.accel?1:0), 0, 1);
  const braking = (input.brake || (k.KeyS && !k.KeyW)) ? 1 : 0;
  const steer = clamp(ax.x, -1, 1);
  const wantUp = (input.up || k.Space) ? 1 : 0;
  const wantDown = (input.down || k.ShiftLeft || k.ShiftRight) ? 1 : 0;
  const sY = surfY(G.pos.x, G.pos.z);
  if(G.alt < sY){ G.alt = sY; G.vSpeed = 0; }
  let maxS = driveMaxSpeed(V);   // v16 — 공용 최고속도 (헬기는 빗길 계수 없음)
  if(throttle > 0) G.speed += V.accel * throttle * dt;
  if(braking) G.speed -= V.brake * dt;
  G.speed -= G.speed * 0.45 * dt;
  if(throttle <= 0 && !braking){ const dec = Math.min(Math.abs(G.speed), 1.8 * dt); G.speed -= Math.sign(G.speed) * dec; }
  G.speed = clamp(G.speed, -4, maxS);
  if(Math.abs(G.speed) < 0.02) G.speed = 0;
  const ratio = clamp(Math.abs(G.speed) / 22, 0, 1.3);
  const turn = V.turn * clamp(Math.abs(G.speed) / 6, 0, 1) * Math.sign(G.speed || 1);
  G.pos.yaw -= steer * turn * dt;
  scooterSteerVisual = U.damp(scooterSteerVisual, steer, 6, dt);
  // 수직 비행
  G.vSpeed += (wantUp - wantDown) * 15 * dt;
  G.vSpeed *= Math.max(0, 1 - 1.9 * dt);
  G.vSpeed = clamp(G.vSpeed, -9, 8.5);
  if(G.vSpeed < 0 && G.alt + G.vSpeed*dt <= sY){ G.alt = sY; G.vSpeed = 0; }
  else G.alt = clamp(G.alt + G.vSpeed*dt, sY, 86);
  const flying = G.alt > sY + 1.4 || G.alt > 2.5;

  const fx = Math.sin(G.pos.yaw), fz = Math.cos(G.pos.yaw);
  const nx = G.pos.x + fx*G.speed*dt, nz = G.pos.z + fz*G.speed*dt;
  const o = {x:nx, z:nz};
  if(!flying && sY < 0.2){
    const hit = W.resolve(o, 1.3);
    if(hit){ const pen = Math.hypot(o.x-nx, o.z-nz); if(pen > 0.03){ if(Math.abs(G.speed) > 4) SR.Audio.sfx('err'); G.speed *= 0.35; } }
  } else {
    // 비행 중에는 신호등·지상 차량·건물 충돌을 무시하고 도시 경계(확장)만 제한
    o.x = clamp(o.x, -D.bound + 1.2, D.bound - 1.2); o.z = clamp(o.z, -D.bound + 1.2, D.bound - 1.2);
  }
  G.pos.x = o.x; G.pos.z = o.z;
  G.pos.yaw = ((G.pos.yaw + Math.PI) % (Math.PI*2) + Math.PI*2) % (Math.PI*2) - Math.PI;
  ledgerAddKm(dt);   // v16 — 헬기 주행거리도 가계부에 누적 (기름 1,200원/km)

  // 시각 반영
  for(const kk in VROOT) if(kk !== 'heli') VROOT[kk].visible = false;
  vg.visible = true;
  if(refs.avatar3d){ AV3.setVisible(refs.avatar3d, true); AV3.setMotion(refs.avatar3d, 'Sitting', { fade:0.18 }); }   // v43 — 헬기 조종석 Sitting 클립 · v80 — 캐노피 개방으로 3D 파일럿 상시 표시(v57 탑승 숨김 해제)
  vg.position.set(G.pos.x, G.alt, G.pos.z);
  vg.rotation.y = G.pos.yaw;
  const lean = scooterSteerVisual * 0.26 * clamp(Math.abs(G.speed)/12, 0, 1);
  vg.rotation.z = U.damp(vg.rotation.z, -lean, 5, dt);
  vg.rotation.x = U.damp(vg.rotation.x, clamp(G.speed * 0.0065 + (wantDown ? 0.05 : 0), -0.12, 0.16), 5, dt);
  refs.mainRotor.rotation.y += dt * (26 + Math.abs(G.speed)*0.35 + Math.abs(G.vSpeed)*0.6);
  refs.tailRotor.rotation.x += dt * 40;
  refs.rotorDisc.material.opacity = 0.08 + 0.06 * (0.5 + 0.5*Math.sin(t*18));
  refs.shadow.position.y = (sY - G.alt) + 0.07;
  const altAbove = G.alt - sY;
  refs.shadow.material.opacity = clamp(0.9 - altAbove * 0.022, 0.08, 0.9);
  const shSc = clamp(1 + altAbove * 0.025, 1, 2.4); refs.shadow.scale.set(2.6 * shSc, 4.4 * shSc, 1);
  refs.searchPool.position.y = (sY - G.alt) + 0.08;
  refs.searchPool.material.opacity = clamp(0.4 - altAbove * 0.006, 0.05, 0.4);
  refs.searchPool.position.z = 8 + G.speed * 0.25;
  if(refs.navLg) refs.navLg.material.opacity = 0.45 + 0.55 * Math.abs(Math.sin(t*3.2));
  if(refs.navRg) refs.navRg.material.opacity = 0.45 + 0.55 * Math.abs(Math.sin(t*3.2 + 1.1));
  if(refs.strobe) refs.strobe.visible = Math.sin(t*8) > 0.55;
  if(refs.tailGlow) refs.tailGlow.material.opacity = (Math.sin(t*8) > 0.55) ? 0.9 : 0.15;
  if(refs.tailMat) refs.tailMat.color.setHex(braking ? 0xff1738 : 0xfff2c8);
  charG.visible = false;

  // 추격 카메라 (하늘에서 도시 야경이 보이도록)
  const ratioN = clamp(Math.abs(G.speed) / 34, 0, 1.2);
  if(Math.abs(G.speed) > 0.8 && (nowT - orbit.lastDrag) > 0.7) orbit.yaw = U.dampAngle(orbit.yaw, 0, 3.0, dt);
  else if(Math.abs(G.speed) < 0.4 && (nowT - orbit.lastDrag) > 12) orbit.yaw = U.dampAngle(orbit.yaw, 0, 0.7, dt);
  const camAng = G.pos.yaw + Math.PI + orbit.yaw;
  const dist = 11.5 + ratioN*3.2, height = 3.6 + ratioN*0.9;
  const tx = G.pos.x + Math.sin(camAng)*dist, ty = G.alt + height, tz = G.pos.z + Math.cos(camAng)*dist;
  if(!chase.init){ chase.x = tx; chase.y = ty; chase.z = tz; chase.yaw = G.pos.yaw; chase.init = true; }
  chase.x = U.damp(chase.x, tx, 4.5, dt); chase.y = U.damp(chase.y, ty, 3.6, dt); chase.z = U.damp(chase.z, tz, 4.5, dt);
  cam.position.set(chase.x, chase.y, chase.z);
  const orbK = clamp(1 - Math.abs(orbit.yaw)/Math.PI, 0, 1);
  const lookAhead = 3.4*orbK + 0.4;
  cam.lookAt(G.pos.x + fx*lookAhead, G.alt + U.lerp(1.6, 1.4, 1-orbK), G.pos.z + fz*lookAhead);
  cam.rotateZ(-scooterSteerVisual * 0.03 * clamp(Math.abs(G.speed)/16, 0, 1));
  cam.fov = U.damp(cam.fov, 62 + ratioN*15 + (wantUp ? 1.5 : 0), 3.2, dt); cam.updateProjectionMatrix();
  SR.Audio.engine(clamp(ratioN*0.7 + (wantUp?0.25:0) + (wantDown?0.1:0), 0, 1.4), true, 'heli');

  // 버튼/프롬프트
  const onGround = G.alt <= sY + 0.08;
  $('bUp').classList.remove('hidden'); $('bDown').classList.remove('hidden');
  $('bUp').classList.toggle('active', !!wantUp); $('bDown').classList.toggle('active', !!wantDown);
  $('bAction').textContent = onGround ? (sY > 0.5 ? '🏙 옥상 착륙 중' : (Math.abs(G.speed) < 1 ? '🅿️ 하차' : '🅿️ 서행 후 하차')) : '🛬 착륙 후 하차';
  $('bInterior').classList.add('hidden');
}

/* ============ 도보 (도시) ============ */
/* v44 — 달리기(Running) 자연 진입: 메인 HUD 3버튼 불변 · 조이스틱을 끝까지 밀어 0.35s↑ 유지하거나 PC Shift 키를 누르면 달리기
   · 속도 ×1.35 (도보 3.5 → 4.725m/s · 실내 3.3 → 4.455m/s ≥ AV3_RUN_SPEED 4.2 → Running 클립)
   · 키보드 WASD 만으로는 달리지 않음(Shift 필요) — 기존 도보 QA·조작감 유지
   v47 — 달리기 피로·숨참 체감: Running 중에만 기력 소모(D.stamina.drain/s) · 기력 ≤ exhaustAt → 강제 Walking + 숨참 잠금
     · 잠금은 recoverAt 이상 회복해야 해제(히스테리시스 · 깜빡임 0) · 잠금 중 걷기/휴식으로 숨 고르기 회복 */
const SPRINT_MAG = 0.90, SPRINT_HOLD = 0.35, SPRINT_MUL = 1.35;
const sprintS = { hold:0, on:false };
let sprintHintTs = -99, sprintHintArmed = true;
function engageSprintLock(){
  if(G.sprintLock) return;
  G.sprintLock = true; sprintS.on = false; G.charSprint = 0;
  sprintHintTs = nowT; sprintHintArmed = false;   // 방금 잠긴 트리거 입력으로는 재시도 안내를 바로 띄우지 않는다
  toast('😮‍💨 <b>헉헉… 숨이 차요.</b> 잠깐 걸으며 숨 고르기!<br><small>걷거나 제자리에서 숨 고르기 · 아메리카노(+22)·힐링 스팟(+15)으로도 회복</small>', 'warn', 3000);
  updateHUD();
}
function releaseSprintLock(){
  if(!G.sprintLock) return;
  G.sprintLock = false; sprintHintArmed = true;
  toast('😮‍💨 <b>숨 고르기 완료</b> — 이제 다시 달릴 수 있어요', 'good', 1900);
  updateHUD();
}
function footSprintMul(dt, moving){
  if(!moving){ sprintS.hold = 0; sprintS.on = false; G.charSprint = 0; if(G.sprintLock) sprintHintArmed = true; return 1; }
  const ST = D.stamina;
  const k = input.keys || {};
  const shift = !!(k.ShiftLeft || k.ShiftRight);
  const joyFull = Math.hypot(input.jx || 0, input.jy || 0) >= SPRINT_MAG;   // 터치 조이스틱을 끝까지 민 상태
  // v47 — 숨참 잠금(히스테리시스): 기력이 회복 임계치(recoverAt) 이상이 될 때까지 Running 재진입 금지
  if(G.sprintLock){
    sprintS.hold = 0; sprintS.on = false; G.charSprint = 0;
    const pressing = shift || joyFull;
    if(!pressing) sprintHintArmed = true;
    else if(sprintHintArmed && nowT - sprintHintTs > ST.hintCool){ sprintHintArmed = false; sprintHintTs = nowT; toast('😮‍💨 아직 숨이 차요 · ⚡ 기력 ' + Math.ceil(ST.recoverAt) + '% 넘으면 다시 달릴 수 있어요', null, 1600); }
    if(G.energy >= ST.recoverAt) releaseSprintLock();
    return 1;
  }
  if(shift || joyFull) sprintS.hold += dt; else sprintS.hold = 0;
  const want = shift || sprintS.hold >= SPRINT_HOLD;
  if(want && G.energy <= ST.exhaustAt){ engageSprintLock(); return 1; }   // v47 — 기력 바닥이면 달리기 시작 불가 → 숨참 잠금
  sprintS.on = want;
  G.charSprint = sprintS.on ? 1 : 0;
  return sprintS.on ? SPRINT_MUL : 1;
}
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
  const moving = mag > 0.08;
  const sprintMul = footSprintMul(dt, moving);   // v44 — 조이스틱 풀파워 0.35s↑ 또는 Shift → 달리기(Running 클립)
  let speed = 3.5 * (G.buffs.rest > 0 ? 1.05 : 1) * (G.hunger <= 0 ? 0.9 : 1) * sprintMul;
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
  G.charMoving = moving;
  // 카메라 yaw는 캐릭터 뒤를 천천히 따라감
  if(moving) chase.yaw = U.dampAngle(chase.yaw, G.char.yaw, 2.6, dt);
  const gy = groundY(G.char.x, G.char.z);
  charG.position.set(G.char.x, gy, G.char.z);
  charG.rotation.y = G.char.yaw;
  charG.visible = true;
  A.animateChar(charG, dt, moving ? speed*mag : 0, t);
  updateCharAvatar(dt, t, moving, false, moving ? speed*mag : 0);   // v43 — 리깅 GLB Walking/Running/Idle 클립

  // GTA 3인칭 카메라 (어깨 너머 · 가깝게 · 드래그로 360° 궤도)
  const camAng = chase.yaw + orbit.yaw + Math.PI;
  const camDist = 4.5, camH = 2.42;
  const tx = G.char.x + Math.sin(camAng)*camDist + right.x*0.42, ty = gy + camH, tz = G.char.z + Math.cos(camAng)*camDist + right.z*0.42;
  if(!chase.init){ chase.x = tx; chase.y = ty; chase.z = tz; chase.init = true; }
  chase.x = U.damp(chase.x, tx, 6, dt); chase.y = U.damp(chase.y, ty, 5, dt); chase.z = U.damp(chase.z, tz, 6, dt);
  cam.position.set(chase.x, chase.y, chase.z);
  cam.lookAt(G.char.x, gy + 1.36, G.char.z);
  cam.fov = U.damp(cam.fov, 58, 3, dt); cam.updateProjectionMatrix();

  // 세워둔 탈것 시각 반영 (현재 탑승 중인 탈것만)
  syncVehicleVisual();
  SR.Audio.engine(0, false);

  // 근처 상호작용
  const nearScoot = U.dist(G.char.x, G.char.z, G.pos.x, G.pos.z) < 4.2;
  const nearPortal = W.portalNear(G.char.x, G.char.z, 2.2);
  G.nearPortal = nearPortal;
  const actin = $('bAction'), bin = $('bInterior');
  const av = vehById(activeVehId());
  if(nearScoot){ actin.textContent = (av ? av.icon : '🛵') + ' 탑승'; actin.classList.remove('hidden'); }
  else actin.classList.add('hidden');
  if(nearPortal){
    const names = {dept:'🏬 신명백화점 입장', restaurant:'🍜 명동칼국수 입장', realty:'🏢 한빛부동산 입장', showroom:'🏎️ 탈것 전시장 입장'};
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
    G.charMoving = false;   // v47 — 영화 관람 중 = 제자리 휴식(숨참 회복 판정)
    // 좌석에 앉아 스크린을 바라보는 시점 (계단식 좌석 사이 통로 위)
    camInt.position.set(0, 2.05, 4.4);
    camInt.lookAt(0, 3.0, -a.d/2 + 0.3);
    camInt.fov = 57; camInt.updateProjectionMatrix();
    I.update(dt, t);
    if(I.film.t >= I.film.dur) finishFilm();
    return;
  }
  // 식당 테이블 착석 → 종업원 서빙 → 식사 연출
  if(G.dining && a.type === 'restaurant'){
    G.charMoving = false;   // v47 — 식사 착석 중 = 제자리 휴식
    updateDining(dt, t, a);
    I.update(dt, t, nowT);
    updateInteriorPrompt(false);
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
      updateCharAvatar(dt, t, false, false);
      G.charMoving = false;   // v47 — 거울 뷰 = 제자리
      camInt.position.set(icam.x, icam.y, icam.z);
      camInt.lookAt(G.char.x, 1.58, G.char.z);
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
  const moving = mag > 0.08 && !G.fading;
  G.charMoving = moving;   // v47 — 숨참 잠금 중 걷기(restWalk)/제자리(restIdle) 회복 판정
  const speed = 3.3 * (G.buffs.rest > 0 ? 1.05 : 1) * footSprintMul(dt, moving);   // v44 — 실내 달리기(Running 클립 · ×1.35 → 4.455m/s)
  if(moving){
    const l = Math.hypot(vx, vz) || 1; vx /= l; vz /= l;
    const yaw = Math.atan2(vx, vz);
    G.char.yaw = U.dampAngle(G.char.yaw, yaw, 12, dt);
    // v48 — 실내 장애물 충돌: 방 경계 클램프 + 원/회전 박스 충돌체(반경 0.30m push-out 슬라이딩)
    const nx = G.char.x + vx*speed*mag*dt, nz = G.char.z + vz*speed*mag*dt;
    const cres = I.resolve ? I.resolve(a, nx, nz, I.COL_R) : {x:clamp(nx, a.bounds.x1, a.bounds.x2), z:clamp(nz, a.bounds.z1, a.bounds.z2)};
    // v79 — resolve 가 배치 가구(meta.furCols)까지 처리 · 실내 NPC 몸 겹침은 소프트 분리(벽에 막히면 밀지 않고 탈출 여유 보장)
    let chx = cres.x, chz = cres.z;
    if(I.npcSep){ const nres = I.npcSep(a, chx, chz, I.COL_R, {x:G.char.x, z:G.char.z}); chx = nres.x; chz = nres.z; }
    G.char.x = chx; G.char.z = chz;
  }
  charG.position.set(G.char.x, 0, G.char.z);
  charG.rotation.y = G.char.yaw;
  charG.visible = true;
  A.animateChar(charG, dt, moving ? speed*mag : 0, t);
  updateCharAvatar(dt, t, moving, false, moving ? speed*mag : 0);   // v43 — 실내 전 공간(백화점·식당·집·카페 등) 리깅 GLB Walking/Running/Idle 클립
  // 이동 중 & 최근 드래그 없었으면 카메라가 천천히 등 뒤로
  if(moving && (nowT - icam.lastDrag) > 1.2) icam.yaw = U.dampAngle(icam.yaw, G.char.yaw + Math.PI, 2.2, dt);
  // GTA 3인칭 궤도 카메라 (방 크기에 맞춰 · 어깨 너머 살짝 치우침)
  // v38.1 — 실내 전신 프레이밍: 카메라를 높이고(천장 −0.3) 시선을 낮춰 머리~발끝이 하단 카드 위로 깔끔하게,
  //         벽에 막혀 카메라가 가까워지면 FOV를 넓혀 아바타가 화면을 덮지 않고 실내가 시원하게 보이게
  // v51 — 실내 카메라 시야 보정(드로우콜 0 · 2D 계산만):
  //   ① 카메라를 벽 여백 0.34m 안쪽 + 시선(캐릭터→카메라)이 높은 구조물(camObs)을 관통하지 않는 최대 거리로 뻗는다
  //   ② 뒤가 막히면(벽에 등짐·분수대·기둥) 가까운 각도부터 살짝 돌아(최대 ±3.2rad · 직전 회피 방향 유지) 거리 2.6m 이상이 되는 첫 각도 채택,
  //      없으면 가장 먼 각도 — 그래도 안 되면 벽 안쪽 클램프 폴백(벽 밖으로는 절대 나가지 않음)
  //   ③ 남은 거리 배율 k 에 비례해 카메라 높이를 낮춘다(0.58+0.42k · 하한 1.55m) → 벽에 등져도 머리 위 탑뷰가 되지 않음
  const cdist = clamp(a.d*0.62 + 0.4, 3.4, 5.6);
  const cheight = Math.min(a.h - 0.30, clamp(a.h*0.70 + 0.30, 2.0, 3.0));
  const cEdgeX = a.w/2 - 0.34, cEdgeZ = a.d/2 - 0.34;
  let tx = G.char.x, tz = G.char.z + cdist, tk = 1;
  {
    const needK = Math.min(1, 2.6 / cdist);
    const side = (icam.avS || 1) >= 0 ? 1 : -1;
    let bestK = -1, bestX = 0, bestZ = 0, bestS = 0, done = false;
    for(let si=0; si<=20 && !done; si++){
      for(let sg=0; sg<2 && !done; sg++){
        if(si === 0 && sg === 1) continue;
        const sgn = si === 0 ? 0 : (sg === 0 ? side : -side);
        const cy = icam.yaw + sgn * si * 0.16;
        const ox = Math.sin(cy)*cdist + Math.cos(cy)*0.36, oz = Math.cos(cy)*cdist - Math.sin(cy)*0.36;
        let k = 1;
        for(; k > 0.10; k -= 0.04){
          const px = G.char.x + ox*k, pz = G.char.z + oz*k;
          if(px >= -cEdgeX && px <= cEdgeX && pz >= -cEdgeZ && pz <= cEdgeZ && (!I.camSegFree || I.camSegFree(a, G.char.x, G.char.z, px, pz))) break;
        }
        if(k <= 0.10) k = 0;
        if(k > bestK + 1e-9){ bestK = k; bestX = G.char.x + ox*k; bestZ = G.char.z + oz*k; bestS = sgn; }
        if(k >= needK){ bestK = k; bestX = G.char.x + ox*k; bestZ = G.char.z + oz*k; bestS = sgn; done = true; }
      }
    }
    if(bestK > 0){
      tx = bestX; tz = bestZ; tk = bestK;
      if(bestS) icam.avS = bestS;
    } else {
      tx = clamp(G.char.x + Math.sin(icam.yaw)*cdist + Math.cos(icam.yaw)*0.36, -cEdgeX, cEdgeX);
      tz = clamp(G.char.z + Math.cos(icam.yaw)*cdist - Math.sin(icam.yaw)*0.36, -cEdgeZ, cEdgeZ);
      tk = clamp(Math.hypot(tx - G.char.x, tz - G.char.z) / cdist, 0.12, 1);
    }
  }
  const ch = Math.min(a.h - 0.30, Math.max(1.55, cheight * (0.58 + 0.42 * tk)));
  if(!icam.init){ icam.x = tx; icam.y = ch; icam.z = tz; icam.init = true; }
  icam.x = U.damp(icam.x, tx, 6, dt); icam.y = U.damp(icam.y, ch, 5, dt); icam.z = U.damp(icam.z, tz, 6, dt);
  camInt.position.set(icam.x, icam.y, icam.z);
  camInt.lookAt(G.char.x, 1.15, G.char.z);
  const ird = Math.hypot(icam.x - G.char.x, icam.z - G.char.z);
  const fovT = clamp(2 * Math.atan(Math.tan(31 * Math.PI/180) * 3.1 / Math.max(1.4, ird)) * 180 / Math.PI, 58, 84);
  camInt.fov = U.damp(camInt.fov, fovT, 4, dt); camInt.updateProjectionMatrix();
  I.update(dt, t);
  updateInteriorPrompt(false);
}

/* ============ v42 — 👗 실시간 3D 라이브 피팅룸 무대 (옷장 + 신명백화점 공통) ============
   · 왼쪽 44% = 실제 3D 배경(서울 거리 · 신명백화점/실내) 그대로 + 실시간 3D GLB 아바타
   · 오른쪽 54.5% = 유리 패널(꾸미기 | 성형 | 옷장 · ✓ 적용하기) — 카메라 프레이밍을 왼쪽으로 시프트
   · 드래그(터치) → 아바타 360° 회전 · 2.5D 코디 미리보기 시엔 3D 아바타 숨김 + DOM 아바타 레이어
   · 게임 시간·콜·경제 정지 · 적용하기 전엔 저장값 불변 · 닫기 시 원상 복구 */
const fitS = { active:false, source:'world', ax:0, az:0, avatarY:0, yawBase:0, rotY:0, show3d:true, gender:'f', D:4.0, ctx:'', cam:null };
const FIT_CX = 0.215, FIT_FRAC = 0.54, FIT_AVH = 1.76;
function fitSpotFor(){
  if(G.mode === 'interior' && I.active){
    const a = I.active, b = a.bounds || {z1:-4, z2:4};
    const az = clamp(0.6, b.z1 + 1.6, b.z2 - 2.6);
    const dist = clamp(b.z2 - az - 0.15, 2.6, 4.0);
    let ctx = a.title || '🏠 실내';
    if(a.type === 'dept'){ const fl = D.floors && D.floors[a.floor]; ctx = '🏬 신명백화점 ' + (fl ? (fl.label + ' ' + fl.name) : (a.floor + 'F')); }
    return { source:'interior', ax:0, az:az, avatarY:0, yawBase:0, D:dist, ctx:ctx };
  }
  if(G.mode === 'drive'){
    const yaw = Number(G.pos.yaw) || 0;
    return { source:'world', ax:G.pos.x, az:G.pos.z, avatarY:groundY(G.pos.x, G.pos.z), yawBase:yaw + Math.PI, D:4.0, ctx:'🌃 서울 거리' };
  }
  const yaw = Number(G.char.yaw) || 0;
  return { source:'world', ax:G.char.x, az:G.char.z, avatarY:groundY(G.char.x, G.char.z), yawBase:yaw + Math.PI, D:4.0, ctx:'🌃 서울 거리' };
}
function fitStageOpen(opts){
  const o = opts || {};
  if(!fitS.active){
    const sp = fitSpotFor();
    fitS.active = true; fitS.source = sp.source; fitS.ax = sp.ax; fitS.az = sp.az; fitS.avatarY = sp.avatarY;
    fitS.yawBase = sp.yawBase; fitS.D = sp.D; fitS.ctx = sp.ctx; fitS.rotY = 0; fitS.show3d = true;
    try{ input.accel = false; input.brake = false; input.jx = 0; input.jy = 0; input.keys = {}; }catch(e){}
    if(G.mode === 'drive'){ G.speed = 0; G.alt = 0; G.vSpeed = 0; }
    for(const k in VROOT) VROOT[k].visible = false;   // 탈것 숨김 — 피팅 무대엔 아바타만
    document.body.classList.add('fit-open');
  }
  if(o.gender) fitS.gender = (o.gender === 'f') ? 'f' : 'm';
  if(o.rotY != null) fitS.rotY = Number(o.rotY) || 0;
  if(o.show3d != null) fitS.show3d = !!o.show3d;
  return fitStageDump();
}
function fitStageSetPreview(o){
  if(!fitS.active || !o) return;
  if(o.gender) fitS.gender = (o.gender === 'f') ? 'f' : 'm';
  if(o.rotY != null) fitS.rotY = Number(o.rotY) || 0;
  if(o.show3d != null) fitS.show3d = !!o.show3d;
}
function fitStageSetRot(r){ fitS.rotY = Number(r) || 0; }
function fitStageClose(){
  if(!fitS.active) return;
  fitS.active = false; fitS.rotY = 0; fitS.show3d = true; fitS.cam = null;
  document.body.classList.remove('fit-open');
  try{ refreshGlobalAvatars(); }catch(e){}
  try{ syncVehicleVisual(); }catch(e){}
  try{ if(G.mode === 'interior'){ icam.init = false; } else { chase.init = false; } }catch(e){}
  try{ if(SR.debug && SR.debug.updateHUD) SR.debug.updateHUD(); }catch(e){}
}
function fitStageFrame(dt, t){
  const fs = fitS; if(!fs.active) return;
  const W_ = window.innerWidth || 390, H_ = window.innerHeight || 844;
  let scene, camera;
  const cr = charG.userData.refs, a3 = cr && cr.avatar3d;
  if(fs.source === 'interior' && I.active){
    scene = I.active.scene; camera = camInt;
    charG.position.set(fs.ax, fs.avatarY, fs.az);
    charG.rotation.y = fs.yawBase + fs.rotY;
    if(a3 && a3.g !== fs.gender) AV3.setGender(a3, fs.gender);
    updateCharAvatar(dt, t, false, false);
    charG.visible = fs.show3d;
    I.update(dt, t);
    renderer.toneMappingExposure = 0.98;
  } else {
    scene = worldScene; camera = cam;
    charG.position.set(fs.ax, fs.avatarY, fs.az);
    charG.rotation.y = fs.yawBase + fs.rotY;
    if(a3 && a3.g !== fs.gender) AV3.setGender(a3, fs.gender);
    updateCharAvatar(dt, t, false, false);
    charG.visible = fs.show3d;
    W.update(dt, t, camera.position);
    if(SR.MP && SR.MP.update) SR.MP.update(dt, t);
    renderer.toneMappingExposure = W.exposure ? W.exposure() : 1.02;
  }
  const visibleH = FIT_AVH / FIT_FRAC;
  const dist = fs.D;
  const fov = 2 * Math.atan(visibleH / 2 / dist) * 180 / Math.PI;
  const fx = Math.sin(fs.yawBase), fz = Math.cos(fs.yawBase);
  const camX = fs.ax + fx * dist, camZ = fs.az + fz * dist;
  const lookY = fs.avatarY + 0.30 * visibleH;
  const asp = W_ / H_;
  const halfW = dist * Math.tan(fov * Math.PI / 360) * asp;
  const s = (0.5 - FIT_CX) * 2 * halfW;
  camera.position.set(camX, lookY, camZ);
  camera.fov = fov; camera.aspect = asp;
  camera.updateProjectionMatrix();
  camera.lookAt(fs.ax + fz * s, lookY, fs.az - fx * s);
  camera.updateMatrixWorld();
  fs.cam = camera;
  renderer.render(scene, camera);
}
function fitStageDump(){
  const fs = fitS;
  const a3 = charG.userData.refs && charG.userData.refs.avatar3d;
  let tris = 0; if(a3 && a3.mesh){ a3.mesh.traverse(o=>{ if(o.isMesh && o.geometry){ const gm = o.geometry; tris += gm.index ? Math.floor(gm.index.count/3) : Math.floor((gm.attributes.position ? gm.attributes.position.count : 0)/3); } }); }
  const d = { active:fs.active, source:fs.source, gender:fs.gender, show3d:fs.show3d, rotY:+fs.rotY.toFixed(3), D:fs.D, ctx:fs.ctx, mode:G.mode,
    charVisible:!!charG.visible, charParent:(charG.parent === worldScene) ? 'world' : 'interior',
    char3d: a3 ? { ready:!!a3.ready, g:a3.g, visible:!!a3.group.visible, hostVisible:!!charG.visible, tris:tris } : null,
    sceneKey: (fs.source === 'interior' && I.active) ? (I.active.key || '') : 'world', floor: (I.active && I.active.floor) || '', floorLabel: (I.active && I.active.type === 'dept' && D.floors[I.active.floor]) ? D.floors[I.active.floor].label : '' };
  if(fs.active && fs.cam){
    const cam = fs.cam, w = window.innerWidth || 390, h = window.innerHeight || 844;
    const ry = fs.yawBase + fs.rotY, fx = Math.sin(ry), fz = Math.cos(ry), rx = fz, rz = -fx, hw = 0.30;
    const v = new THREE.Vector3(); const pts = [];
    for(const sx of [-1, 1]) for(const yy of [fs.avatarY, fs.avatarY + FIT_AVH]) for(const sz of [-1, 1]){
      v.set(fs.ax + rx*hw*sx + fx*0.1*sz, yy, fs.az + rz*hw*sx + fz*0.1*sz).project(cam);
      pts.push([(v.x*0.5+0.5)*w, (-v.y*0.5+0.5)*h]);
    }
    let minX=1e9, minY=1e9, maxX=-1e9, maxY=-1e9;
    for(const p of pts){ if(p[0]<minX) minX=p[0]; if(p[0]>maxX) maxX=p[0]; if(p[1]<minY) minY=p[1]; if(p[1]>maxY) maxY=p[1]; }
    d.rect = { x:+minX.toFixed(1), y:+minY.toFixed(1), w:+(maxX-minX).toFixed(1), h:+(maxY-minY).toFixed(1), r:+maxX.toFixed(1), b:+maxY.toFixed(1) };
    v.set(fs.ax, fs.avatarY + 1.62, fs.az).project(cam);
    d.head = { x:+((v.x*0.5+0.5)*w).toFixed(1), y:+((-v.y*0.5+0.5)*h).toFixed(1) };
    d.camPos = [+cam.position.x.toFixed(2), +cam.position.y.toFixed(2), +cam.position.z.toFixed(2)];
    d.fov = +cam.fov.toFixed(1);
  }
  return d;
}
SR.FitStage = { open:fitStageOpen, close:fitStageClose, setPreview:fitStageSetPreview, setRot:fitStageSetRot, isOpen:()=>fitS.active, dump:fitStageDump, ctx:()=>fitS.ctx };

/* ============ 시트 클릭 위임 ============ */
function setupUI(){
  // 시작
  $('bStart').addEventListener('click', ()=>{
    SR.Audio.init(); SR.Audio.resume(); SR.Audio.unlock(); SR.Audio.setMuted(!G.sound);
    $('start').classList.add('hidden');
    $('hud').classList.remove('hidden'); $('controls').classList.remove('hidden');
    G.started = true; G.mode = 'drive';
    // 📺 전면 광고 피로도: 앱 첫 실행 시각 기록 (첫 10분간 전면 광고 0회)
    if(!G.firstPlayTs){ G.firstPlayTs = Date.now(); S.set('firstPlayTs', G.firstPlayTs); }
    if(G.pos.x === D.startPos.x && G.pos.z === D.startPos.z){ G.pos = Object.assign({}, D.startPos); }
    syncVehicleVisual();
    chase.init = false; chase.yaw = G.pos.yaw;
    charG.visible = false;
    $('bAction').textContent = '🅿️ 하차';
    SR.Audio.sfx('ok');
    toast('🎄 메리 크리스마스! <b>명동 한복판</b>에서 배달을 시작해요', 'gold', 3200);
    setTimeout(()=>{ if(!G.delivery && !G.call) toast('🛵 서울 10개 구역(명동·성수·홍대·강남·종로·을지로·여의도·이태원·신림·잠실)! <b>10초 뒤 첫 콜</b>이 와요', null, 3000); }, 1200);
    updateHUD();
  });

  // HUD 버튼 (v29.1 — 우측 핵심 3버튼: 🗺️ 이동 · ☰ 메뉴 · 🧘 힐링 / 나머지는 시트 안 타일)
  $('radarBtn').addEventListener('click', openNavSheet);
  if($('openMove')) $('openMove').addEventListener('click', ()=>{ closeMenuSheet(); if(moveSheetOpen()) closeMoveSheet(); else openMoveSheet(); });
  if($('openMenu')) $('openMenu').addEventListener('click', ()=>{ closeMoveSheet(); if(menuSheetOpen()) closeMenuSheet(); else openMenuSheet(); });
  if($('moveClose')) $('moveClose').addEventListener('click', ()=>{ SR.Audio.sfx('tap'); closeMoveSheet(); });
  if($('moveBg')) $('moveBg').addEventListener('click', closeMoveSheet);
  if($('menuClose')) $('menuClose').addEventListener('click', ()=>{ SR.Audio.sfx('tap'); closeMenuSheet(); });
  if($('menuBg')) $('menuBg').addEventListener('click', closeMenuSheet);
  $('bStocks').addEventListener('click', ()=>{ SR.Audio.sfx('tap'); closeMenuSheet(); openStocks(); });
  if($('bLedger')) $('bLedger').addEventListener('click', ()=>{ SR.Audio.unlock(); closeMenuSheet(); openLedger(); });
  $('bElev').addEventListener('click', ()=>{ SR.Audio.sfx('tap'); closeMenuSheet(); openElevator(); });
  if($('bInv')) $('bInv').addEventListener('click', ()=>{ SR.Audio.unlock(); closeMenuSheet(); openInventory(); });
  if($('bAttend')) $('bAttend').addEventListener('click', ()=>{ SR.Audio.unlock(); closeMenuSheet(); openAttendance(); });
  if($('bWeeklyRank')) $('bWeeklyRank').addEventListener('click', ()=>{ SR.Audio.unlock(); closeMenuSheet(); openWeeklyRank(); });   // 🏆 v83 주간 배달 랭킹
  if($('bGems')) $('bGems').addEventListener('click', ()=>{ SR.Audio.unlock(); openGemShop(); });
  if($('bHandle')) $('bHandle').addEventListener('click', ()=>{ closeMenuSheet(); toggleHandleView(); });
  if($('bHeal')) $('bHeal').addEventListener('click', ()=>{ SR.Audio.unlock(); toggleHealView(); });
  if($('healExit')) $('healExit').addEventListener('click', ()=>{ toggleHealView(false); });
  if($('moodChip')) $('moodChip').addEventListener('click', ()=>{ SR.Audio.unlock(); cycleMood(); });
  if($('bSettings')) $('bSettings').addEventListener('click', ()=>{ SR.Audio.unlock(); closeMenuSheet(); openSettings(); });
  if($('bDating')) $('bDating').addEventListener('click', ()=>{ SR.Audio.unlock(); closeMenuSheet(); if(SR.Dating) SR.Dating.open(); });   // 💘 v31 로테이션 소개팅
  // 👗 v42 — ☰ 메뉴 → 아바타 옷장 = 실시간 3D 라이브 피팅룸 (서울 거리/실내 배경 + 3D 아바타 · 드래그 회전)
  if($('bWardrobe')) $('bWardrobe').addEventListener('click', ()=>{
    SR.Audio.unlock(); closeMenuSheet();
    if(G.mode === 'drive'){ G.speed = 0; G.alt = 0; G.vSpeed = 0; }
    if(!G.started) return;
    if(window.SR && SR.Fit) SR.Fit.open('game');
    else if(SR.Dating && SR.Dating.openWardrobe && !(SR.Dating.isOpen && SR.Dating.isOpen())) SR.Dating.openWardrobe('game');
  });
  // 📄 개인정보처리방침 · 데이터 삭제 안내 인앱 모달
  if($('privacyClose')) $('privacyClose').addEventListener('click', closePrivacyModal);
  if($('privacyWrap')) $('privacyWrap').addEventListener('click', e=>{ if(e.target === $('privacyWrap')) closePrivacyModal(); });
  // iframe 로드 완료 후 앵커 위치(#delete)로 확실히 이동
  if($('privacyFrame')) $('privacyFrame').addEventListener('load', ()=>{
    const pw = $('privacyWrap'); if(!pw || pw.classList.contains('hidden')) return;
    const ext = $('privacyExt'); const href = (ext && ext.getAttribute('href')) || '';
    scrollPrivacyFrame(href.indexOf('#delete') >= 0 ? 'delete' : 'top');
    privacyFrameBind();   // ♿ v150 — 로드된 iframe 문서에 Tab 경계(첫 링크 ← #privacyClose · 마지막 링크 → #privacyExt)·Esc 닫기 리스너 부착
  });
  document.addEventListener('keydown', e=>{ if(e.key === 'Tab' && privacyOpen()){ privacyFocusTrap(e); e.stopImmediatePropagation(); } });   // ♿ v150 — 개인정보처리방침 모달 포커스 트랩(#sheet 위에 뜰 때 v140 시트 트랩보다 우선 — stopImmediatePropagation 으로 시트 트랩 차단 · iframe 안 경계는 privacyFrameBind 리스너가 처리)
  document.addEventListener('keydown', e=>{ if(e.key === 'Tab' && baseSheetOpen()){ sheetFocusTrap(e); return; } });   // ♿ v140 — #sheet 공용 모달 포커스 트랩(전 시트 · Tab/Shift+Tab 이 시트 밖 배경 HUD 로 새지 않게)
  document.addEventListener('keydown', e=>{ if(e.key === 'Tab' && !baseSheetOpen() && hudSheetRoot()){ hudSheetFocusTrap(e); return; } });   // ♿ v141 — ☰ 메뉴·🗺️ 이동 시트 Tab 트랩(#sheet 열림 시에는 위 v140 트랩이 우선 · 기존 Esc 우선순위 무변경)
  document.addEventListener('keydown', e=>{ if(e.key === 'Escape'){
    const jhw = $('jrHistWrap'); if(jhw && !jhw.classList.contains('hidden')){ closeJrHistSheet(); return; }   // ⏳ v71 전체 상환 내역 시트 Esc 닫기
    if(moveSheetOpen()){ closeMoveSheet(); return; }
    if(menuSheetOpen()){ closeMenuSheet(); return; }
    const pw = $('privacyWrap'); if(pw && !pw.classList.contains('hidden')){ closePrivacyModal(); return; }
    if(baseSheetOpen() && G.sheetId === 'weeklyRank'){ closeSheet(); return; }   // 🏆 v83 주간 랭킹 시트 Esc 1회 닫기 (v75 Esc 통일과 동일 접근성)
    if(baseSheetOpen()){ closeSheet(); return; }   // ♿ v140 — #sheet 공용 Esc 닫기(가계부 한정 v139 → 전 시트 · 닫힘 시 포커스 복원 · weeklyRank 위 줄과 중복 무해)
  } });
  if($('bQuest')) $('bQuest').addEventListener('click', ()=>{ SR.Audio.unlock(); closeMenuSheet(); openQuests(); });
  $('bSound').addEventListener('click', ()=>{
    G.sound = !G.sound; if(G.sound) SR.Audio.unlock(); SR.Audio.setMuted(!G.sound); updateSoundState();
    S.set('sound', G.sound);
  });
  updateSoundState();

  // 바로가기 버튼 (v29.1 — 🗺️ 이동 시트 안 52px 큰 카드 행: 누르면 시트가 닫히고 이동/안내 실행)
  $('qDept').addEventListener('click', ()=>{ closeMoveSheet(); quickEnter('dept'); });
  $('qRealty').addEventListener('click', ()=>{ closeMoveSheet(); if(G.mode === 'interior'){ toast('🏠 건물 밖으로 나가면 바로 열 수 있어요', null, 1700); return; } quickHome(); });
  $('qRest').addEventListener('click', ()=>{ closeMoveSheet(); quickEnter('restaurant'); });
  $('qShow').addEventListener('click', ()=>{ closeMoveSheet(); if(G.started && !G.fading) openDealer(); });
  $('qArcade').addEventListener('click', ()=>{ closeMoveSheet(); quickArcade(); });
  // 네비 목적지 선택(📍 안내)
  $('nDept').addEventListener('click', ()=>{ closeMoveSheet(); toggleNav('dept'); });
  $('nRealty').addEventListener('click', ()=>{ closeMoveSheet(); toggleNav('realty'); });
  $('nRest').addEventListener('click', ()=>{ closeMoveSheet(); toggleNav('restaurant'); });
  $('nShow').addEventListener('click', ()=>{ closeMoveSheet(); toggleNav('showroom'); });
  // 👕 피팅 배너 버튼
  $('tryonBuy').addEventListener('click', ()=>{ if(G.tryon && G.tryon.last) buyOutfit(G.tryon.last); });
  $('tryonRevert').addEventListener('click', ()=>{ clearTryOn(); if(G.sheetId === 'tryon') refreshShopSheet(); });
  // 🏁 시승 배너 버튼
  $('trialBuy').addEventListener('click', ()=>{ if(G.trial) buyVehicle(G.trial.id); });
  $('trialRevert').addEventListener('click', ()=>{ endTrial(true); toast('↩ 시승을 끝내고 내 탈것으로 돌아왔어요', null, 2000); });
  if($('trialAdExt')) $('trialAdExt').addEventListener('click', claimTrialAdExt);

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
  $('bRest').addEventListener('click', restBedTap);   // 🛏 v152 — 2탭 가드 경유

  // 콜 카드
  $('callAccept').addEventListener('click', acceptCall);
  $('callDecline').addEventListener('click', ()=>{ SR.Audio.sfx('tap'); dismissCall(); });
  $('rcClose').addEventListener('click', hideReceipt);
  if($('rcAdDouble')) $('rcAdDouble').addEventListener('click', claimReceiptAdDouble);
  const rcEl = $('receipt');   // 🧾 v153 — 마우스 호버 중 자동 닫힘 타이머 정지(터치 pointerenter 는 무시)
  const rcRowsEl = $('rcRows');   // 🧾 v160 — 영수증 행 스크롤이 끝에 닿으면 페이드 힌트(.rc-end) 해제
  if(rcRowsEl) rcRowsEl.addEventListener('scroll', ()=>{ rcRowsEl.classList.toggle('rc-end', rcRowsEl.scrollHeight > rcRowsEl.clientHeight + 1 && rcRowsEl.scrollTop + rcRowsEl.clientHeight >= rcRowsEl.scrollHeight - 2); });
  if(rcEl){
    rcEl.addEventListener('pointerenter', e=>{ if(e.pointerType === 'mouse') rcHover = true; });
    rcEl.addEventListener('pointerleave', ()=>{ rcHover = false; });
    // 🧾 v154 — 터치 탭(버튼 제외)으로 읽는 중 정지 ↔ 다시 탭하면 재개 · 마우스 클릭은 v153 호버 그대로
    rcEl.addEventListener('click', e=>{
      if(hudEls.receipt.classList.contains('hidden')) return;
      const btn = e.target && e.target.closest ? e.target.closest('button') : null;
      if(btn){ if(rcTouchPause){ rcTouchPause = false; syncReceiptSec(); } return; }
      if(e.pointerType === 'mouse') return;
      rcTouchPause = !rcTouchPause; syncReceiptSec();
    });
  }
  $('sheetClose').addEventListener('click', closeSheet);
  $('sheetBg').addEventListener('click', closeSheet);
  $('filmSkip').addEventListener('click', ()=>{ if(I.film.on) I.skipFilm(); });

  // 도크 클릭
  $('dockList').addEventListener('click', e=>{
    const b = e.target.closest('[data-act]'); if(!b) return;
    const act = b.dataset.act;
    if(act === 'tryon' || act === 'outfit') tryOnOutfit(b.dataset.id);
    else if(act === 'mg'){ if(window.SR && SR.MG) SR.MG.open(b.dataset.id); }
    else if(act === 'upSpeed') upgradeSpeed();
    else if(act === 'upBox') upgradeBox();
    else if(act === 'film') startFilm();
    else if(act === 'eat') eatFood(b.dataset.id);
    else if(act === 'consume') consumeItem(b.dataset.kind, b.dataset.id);
  });

  // 시트 클릭 위임
  $('sheetBody').addEventListener('click', e=>{
    const t = e.target;
    // 🏆 v83 주간 랭킹 — 지난주 1·2·3위 다이아 보상 수령 (1회 · SR.gems 단일 지갑)
    const wrc = t.closest('[data-wr-claim]'); if(wrc){ if(wrc.disabled) return; wrClaimLastReward(); return; }
    // 📊 v110 최근 7일 막대 탭 — 그날 정산 요약 토글(같은 막대 다시 누르면 해제 · in-place)
    const lgbar = t.closest('[data-lg-bar-hit]'); if(lgbar){ ledgerBarSelect(lgbar.dataset.barDay); return; }
    // 🔢 v113 최근 7일 막대 요약 패널 ‹ › 이전/다음 날 버튼 — 짧은 탭 = ledgerBarSwipeMove 재사용(양끝 disabled · 스와이프와 무충돌)
    const lbn = t.closest('[data-bar-nav]'); if(lbn){ if(lbn.disabled) return; ledgerBarSwipeMove(parseInt(lbn.dataset.barNav, 10)); return; }
    // 💵 v117 오늘 영수증 접기/펼치기 헤더 버튼 — 탭 = 상태 토글(in-place morph · 스크롤/노드 보존)
    const lgd = t.closest('[data-lg-today-toggle]'); if(lgd){ ledgerTodayToggle(); return; }
    // 🧾 v114 어제 정산 영수증 접기/펼치기 헤더 버튼 — 탭 = 상태 토글(in-place morph · 스크롤/노드 보존)
    const lgp = t.closest('[data-lg-prev-toggle]'); if(lgp){ ledgerPrevToggle(); return; }
    // 📅 v115 최근 7일 합계 접기/펼치기 헤더 버튼 — 탭 = 상태 토글(in-place morph · 스크롤/노드 보존)
    const lgw = t.closest('[data-lg-week-toggle]'); if(lgw){ ledgerWeekToggle(); return; }
    // 🏆 v116 주간 상세 최고/최저 순수익 행 탭 — 그 날 막대 선택·포커스(ledgerWeekJump → ledgerBarSelect(day, true) + refreshLedgerDetail + scroll/focus)
    const wkj = t.closest('[data-week-jump-day]'); if(wkj){ ledgerWeekJump(wkj.dataset.weekJumpDay); return; }
    // 🏦 v23 예적금 탭 · 파킹통장 입출금 · 적금 가입 / 중도해지(2단계 확인)
    const ftb = t.closest('[data-fin-tab]'); if(ftb){ setStocksTab(ftb.dataset.finTab); return; }
    const sdp = t.closest('[data-sv-dep]'); if(sdp){ savingsDeposit(sdp.dataset.svDep === 'all' ? 'all' : parseInt(sdp.dataset.svDep, 10)); return; }
    const swd = t.closest('[data-sv-wd]'); if(swd){ savingsWithdraw(swd.dataset.svWd === 'all' ? 'all' : parseInt(swd.dataset.svWd, 10)); return; }
    const sop = t.closest('[data-sv-open]'); if(sop){ savingsOpen(parseInt(sop.dataset.svOpen, 10)); return; }
    const scn = t.closest('[data-sv-cancel]'); if(scn){
      if(scn.dataset.svCancel === 'arm'){ G.savingsArm = true; SR.Audio.sfx('tap'); renderStocks(); }
      else { G.savingsArm = false; savingsCancel(); renderStocks(); }
      return;
    }
    // 💳 v24 마이너스 통장 상환 (1만 / 10만 / 전액)
    const crp = t.closest('[data-cr-repay]'); if(crp){ overdraftRepay(crp.dataset.crRepay === 'all' ? 'all' : parseInt(crp.dataset.crRepay, 10)); return; }
    // 💳 v25 신용카드 선결제 (1만 / 전액)
    const crdp = t.closest('[data-card-pay]'); if(crdp){ cardPrepay(crdp.dataset.cardPay === 'all' ? 'all' : parseInt(crdp.dataset.cardPay, 10)); return; }
    // 🚗 v26 차 할부 중도 완납 · 전시장 할부 구매
    const alp = t.closest('[data-al-pay]'); if(alp){ autoLoanPrepayAll(); return; }
    // 🏠 v29 주택담보대출 중도상환 (100만 / 전액) · 상환 기간 선택
    const mtp = t.closest('[data-mt-pay]'); if(mtp){ const mp = String(mtp.dataset.mtPay).split(':'); mortgagePrepay(mp[0], mp[1]); return; }
    const mtm = t.closest('[data-mterm]'); if(mtm){ G.housingTerm = parseInt(mtm.dataset.mterm, 10); saveProfile(); SR.Audio.sfx('tap'); refreshHousingSheet(); refreshSavingsSheet(); return; }
    // 🧾 v28 미납 세금·건보 납부
    const txp = t.closest('[data-tax-pay]'); if(txp){ payUnpaidTax(); return; }
    // 🛡️ v33 전세보증보험 가입/해지 · 계약갱신 청구 · 이사/매수 알아보기
    const jgi = t.closest('[data-jg-insure]'); if(jgi){ if(jgi.dataset.jgInsure === 'on') jeonseGuardJoin(); else jeonseGuardCancel(); return; }
    const jgr = t.closest('[data-jg-renew]'); if(jgr){ if(jgr.disabled) return; jeonseGuardRenew(!!G.jlExtRecalc); return; }           // 🏦 v39 갱신 + 만기 연장(금리 재산정 옵션)
    const jgrl = t.closest('[data-jg-renew-loan]'); if(jgrl){ if(jgrl.disabled) return; jeonseGuardRenewWithLoan(!!G.jlExtRecalc); return; }   // 🏦 v39 갱신 + 인상분 추가 대출
    const jger = t.closest('[data-jg-extrecalc]'); if(jger){ G.jlExtRecalc = !G.jlExtRecalc; SR.Audio.sfx('tap'); refreshSavingsSheet(); return; }   // 📈 만기 연장 금리 재산정 옵션 토글
    const jgm = t.closest('[data-jg-move]'); if(jgm){ SR.Audio.sfx('tap'); openHomes(); return; }
    // 🏠 v40 이사 패키지 선택 · 이사 실행(기한 전 수동) — 패키지 선택 1탭 + 실행 1탭(오조작 방지)
    const jgmp = t.closest('[data-jg-movepkg]'); if(jgmp){ if(jgmp.disabled) return; G.jgMovePkg = jgmp.dataset.jgMovepkg; SR.Audio.sfx('tap'); refreshSavingsSheet(); refreshHousingSheet(); return; }
    const jgmg = t.closest('[data-jg-movego]'); if(jgmg){ if(jgmg.disabled) return; jeonseMoveOut(jgmg.dataset.jgMovego === 'downgrade' ? 'downgrade' : jgmg.dataset.jgMovego); return; }
    // 📋 v45 입주 체크리스트 항목 1탭 완료 (전입신고·확정일자 ₩600 1회·하자 사진·공과금 명의 · 이중 차감 0)
    const mcd = t.closest('[data-mc-do]'); if(mcd){ if(mcd.disabled) return; moveChecklistComplete(mcd.dataset.mcDo); return; }
    // 🚚 v59 이사 예약 — 집·단계·견적·입주 희망일 선택 · 예약 · 변경 · 취소(2단계 확인)
    const mbh = t.closest('[data-mb-home]'); if(mbh){ if(mbh.disabled) return; const s = moveBookingUiState(); s.homeId = (s.homeId === mbh.dataset.mbHome) ? '' : mbh.dataset.mbHome; s.stage = ''; G.mbArm = ''; SR.Audio.sfx('tap'); refreshMoveBookingSheet(); return; }
    const mbs = t.closest('[data-mb-stage]'); if(mbs){ if(mbs.disabled) return; const s = moveBookingUiState(); s.stage = mbs.dataset.mbStage; G.mbArm = ''; SR.Audio.sfx('tap'); refreshMoveBookingSheet(); return; }
    const mbq = t.closest('[data-mb-quote]'); if(mbq){ if(mbq.disabled) return; const s = moveBookingUiState(); s.quoteId = mbq.dataset.mbQuote; G.mbArm = ''; SR.Audio.sfx('tap'); refreshMoveBookingSheet(); return; }
    const mbd = t.closest('[data-mb-date]'); if(mbd){ if(mbd.disabled) return; const s = moveBookingUiState(); s.dateId = mbd.dataset.mbDate; G.mbArm = ''; SR.Audio.sfx('tap'); refreshMoveBookingSheet(); return; }
    const mbb = t.closest('[data-mb-book]'); if(mbb){ if(mbb.disabled) return; const s = moveBookingUiState(); if(s.homeId && s.stage) moveBookingBook(s.homeId, s.stage, s.quoteId, s.dateId); return; }
    const mbc = t.closest('[data-mb-cancel]'); if(mbc){ if(mbc.disabled) return; moveBookingCancel(); return; }
    const mbch = t.closest('[data-mb-change]'); if(mbch){ if(mbch.disabled) return; moveBookingChange(); return; }
    // 🏦 v35/v36 전세자금대출 실행 · 중도/전액 상환 · 저금리 대환 · 월세 전환(2단계 인라인 확인)
    const jlb = t.closest('[data-jl-borrow]'); if(jlb){ jeonseLoanBorrow(); return; }
    const jlr = t.closest('[data-jl-repay]'); if(jlr){ jeonseLoanRepay(jlr.dataset.jlRepay === 'all' ? 'all' : '100'); return; }
    const jldp = t.closest('[data-jl-delinq-pay]'); if(jldp){ if(jldp.disabled) return; jeonseLoanDelinqPay(); return; }   // 🏦 v46 연체 이자 1탭 완납
    const jlwk = t.closest('[data-jl-workout]'); if(jlwk){ if(jlwk.disabled) return; jeonseLoanWorkout(); return; }   // 🚨 v49 긴급 분할상환 약정 (EOD 마지막 방어선)
    const jrt = t.closest('[data-jr-term]'); if(jrt){ if(jrt.disabled) return; jeonseRecoverySetTerm(parseInt(jrt.dataset.jrTerm, 10)); return; }   // 🆘 v55 구상권 상환 기간 6/12/24개월
    const jrp = t.closest('[data-jr-prepay]'); if(jrp){ if(jrp.disabled) return; jeonseRecoveryPrepay(jrp.dataset.jrPrepay === 'all' ? 'all' : parseInt(jrp.dataset.jrPrepay, 10)); return; }   // 🆘 v55 1탭 조기 상환(10만/50만/전액)
    const jra = t.closest('[data-jr-auto]'); if(jra){ if(jra.disabled) return; jeonseRecoverySetAuto(); return; }   // ⏳ v70 회수 시 자동 상환 ON/OFF 토글
    const jrho = t.closest('[data-jr-hist-open]'); if(jrho){ openJrHistSheet(); return; }   // ⏳ v71 구상권 전체 상환 내역 시트(최대 20건 · 요약 · 경로별 집계 · 텍스트 복사)
    const jlf = t.closest('[data-jl-refi]'); if(jlf){ if(jlf.disabled) return; jeonseLoanRefinance(); return; }
    const jlc = t.closest('[data-jl-convert]'); if(jlc){
      const hid = jlc.dataset.jlConvert, rc = G.housing && G.housing[hid];
      if(rc && rc.stage === 'jeonse' && G.jlConvArm !== hid){ G.jlConvArm = hid; SR.Audio.sfx('tap'); refreshSavingsSheet(); refreshHousingSheet(); return; }
      G.jlConvArm = null; jeonseLoanConvertToMonthly(hid); return;
    }
    // ⏳ 🏦 v37 납입 유예 · 같은 집 매수 전환(2단계 인라인 확인)
    const jldf = t.closest('[data-jl-defer]'); if(jldf){ if(jldf.disabled) return; jeonseLoanDefer(); return; }
    const jlto = t.closest('[data-jl-toown]'); if(jlto){
      if(jlto.disabled) return;
      const hid2 = jlto.dataset.jlToown, rc2 = G.housing && G.housing[hid2];
      if(rc2 && rc2.stage === 'jeonse' && G.jlToOwnArm !== hid2){ G.jlToOwnArm = hid2; SR.Audio.sfx('tap'); refreshSavingsSheet(); refreshHousingSheet(); return; }
      G.jlToOwnArm = null; jeonseLoanToOwn(hid2); return;
    }
    const vln = t.closest('[data-veh-loan]'); if(vln){ const lp = String(vln.dataset.vehLoan).split(':'); buyVehicleLoan(lp[0], parseInt(lp[1], 10)); return; }
    // 🔁 v27 중고차 매각 (2단계 인라인 확인 — 첫 탭: 확인 표시, 두 번째 탭: 매각 실행)
    const vsl = t.closest('[data-veh-sell]'); if(vsl){
      const sid = vsl.dataset.vehSell;
      if(G.resaleArm !== sid){ G.resaleArm = sid; SR.Audio.sfx('tap'); refreshGarageSheet(); return; }
      G.resaleArm = null; sellVehicle(sid); return;
    }
    // 🎭 v19 현실 세태 이벤트 선택지 · 💳 v24 현금 부족 자금원(비상금/마통)
    const evf = t.closest('[data-evt-fund]'); if(evf){ applyEventChoice(parseInt(evf.dataset.evtIdx, 10), evf.dataset.evtFund); return; }
    const evb = t.closest('[data-evt-choice]'); if(evb){ applyEventChoice(parseInt(evb.dataset.evtChoice, 10)); return; }
    // ⛽🔧 v20 가계부 유지비 버튼 (주유 · 호출 주유 · 정비)
    const rf = t.closest('[data-refuel]'); if(rf){ refuel(rf.dataset.refuel === 'call'); return; }   // ⛽ v107 — 전체 재렌더(openLedger) 대신 성공 시 in-place 갱신(스크롤 보존 · 실패 시 무변화)
    const rp = t.closest('[data-repair]'); if(rp){ repairVehicle(); return; }   // 🔧 v107 — 정비도 in-place 갱신
    // 🎒 내 보관함 · 💎 다이아/캐시 전용 · 전시장 탭
    const dtab = t.closest('[data-dealer-tab]'); if(dtab){ openDealer(dtab.dataset.dealerTab); return; }
    const itab = t.closest('[data-inv-tab]'); if(itab){ openInventory(itab.dataset.invTab); return; }
    const gop = t.closest('[data-open-gems]'); if(gop){ openGemShop(); return; }
    const gbuy = t.closest('[data-gem-buy]'); if(gbuy){ buyGemStore(gbuy.dataset.gemBuy); return; }
    const gpk = t.closest('[data-gem-pack]'); if(gpk){ chargeGemTest(parseInt(gpk.dataset.gemPack, 10)); return; }
    const add = t.closest('[data-ad-daily]'); if(add){ claimDailyAdGem(); return; }
    const atc = t.closest('[data-attend-claim]'); if(atc){ claimAttendance(); return; }
    const ato = t.closest('[data-open-attend]'); if(ato){ openAttendance(); return; }
    const gbak = t.closest('[data-gem-back]'); if(gbak){ const bk = G.gemShopBack; G.gemShopBack = null;
      if(bk === 'dealer') openDealer(); else if(bk === 'inventory') openInventory(); else if(bk === 'quests') openQuests(); else if(bk === 'attend') openAttendance(); else if(bk === 'settings') openSettings(); else closeSheet(); return; }
    const ird = t.closest('[data-inv-ride]'); if(ird){ setVehicle(ird.dataset.invRide); return; }
    const iwr = t.closest('[data-inv-wear]'); if(iwr){ wearOutfitInv(iwr.dataset.invWear); return; }
    const iun = t.closest('[data-inv-unequip]'); if(iun){ unequipOutfitInv(iun.dataset.invUnequip); return; }
    const ics = t.closest('[data-inv-cos]'); if(ics){ toggleCosmetic(ics.dataset.invCos); return; }
    const ifu = t.closest('[data-inv-furn]'); if(ifu){ toggleFurniturePlace(ifu.dataset.invFurn); return; }
    const ien = t.closest('[data-inv-enter]'); if(ien){ enterHome(ien.dataset.invEnter, true); return; }
    const igo = t.closest('[data-inv-goto]'); if(igo){ invGoto(igo.dataset.invGoto); return; }
    const elev = t.closest('[data-floor]'); if(elev){ SR.Audio.sfx('tap'); goFloor(elev.dataset.floor); return; }
    const ord = t.closest('[data-order]'); if(ord){ const item = D.restaurant.menu.find(x=>x.id===ord.dataset.order); if(item) startDining(parseInt(ord.dataset.table, 10) || 0, item); return; }
    const oact = t.closest('[data-act="tryon"],[data-act="outfit"]'); if(oact){ tryOnOutfit(oact.dataset.id); return; }
    const cact = t.closest('[data-act="cosmetic"]'); if(cact){ toggleCosmetic(cact.dataset.id); return; }
    const vbuy = t.closest('[data-veh-buy]'); if(vbuy){ buyVehicle(vbuy.dataset.vehBuy); return; }
    const vtr = t.closest('[data-veh-trial]'); if(vtr){ startTrial(vtr.dataset.vehTrial); return; }
    const vrd = t.closest('[data-veh-ride]'); if(vrd){ setVehicle(vrd.dataset.vehRide); return; }
    const qst = t.closest('[data-quest]'); if(qst){ claimQuest(qst.dataset.quest); return; }
    const gnd = t.closest('[data-gender]'); if(gnd){ setGender(gnd.dataset.gender); if(G.sheetId === 'settings') openSettings(); else if(G.sheetId === 'tryon') openTryOn(G.tryonFloor || '2'); return; }
    const prv = t.closest('[data-open-privacy]'); if(prv){ SR.Audio.sfx('tap'); openPrivacyModal(prv.dataset.openPrivacy === 'delete' ? 'delete' : 'top'); return; }
    const tgl = t.closest('[data-toggle]'); if(tgl){
      const k = tgl.dataset.toggle;
      if(k === 'haptics'){ G.settings.haptics = !G.settings.haptics; haptic(25); }
      else if(k === 'notify'){
        SR.Audio.sfx('tap');
        const NA = SR.Native && SR.Native.alerts;
        if(!NA){ toast('📱 출석·보상 알림은 Android 앱 버전에서만 켤 수 있어요', null, 2400); return; }
        NA.toggle().then(res=>{
          if(res && res.ok){
            toast(res.enabled ? '🔔 출석·보상 알림 ON · 매일 20:00 출석 체크, 매일 12:30 장거리 배달 보상 알림' : '🔕 출석·보상 알림 OFF · 예약된 알림을 취소했어요', 'gold', 2600);
          } else if(res && res.reason === 'denied'){
            toast('🔕 알림 권한이 허용되지 않았어요 · 기기 설정 > 알림에서 허용해 주세요', 'warn', 2800);
          } else if(res && res.reason === 'web'){
            toast('📱 출석·보상 알림은 Android 앱 버전에서만 켤 수 있어요', null, 2400);
          } else {
            toast('⚠️ 알림 설정을 바꾸지 못했어요 · 잠시 후 다시 시도해 주세요', 'warn', 2400);
          }
          if(G.sheetId === 'settings') openSettings();
        }).catch(()=>{ if(G.sheetId === 'settings') openSettings(); });
        return;
      }
      else if(k === 'bgm'){ SR.Audio.unlock(); SR.Audio.setBgmOn(!SR.Audio.bgmOn); }
      else if(k === 'sfx'){ SR.Audio.unlock(); SR.Audio.setSfxOn(!SR.Audio.sfxOn); if(SR.Audio.sfxOn) SR.Audio.sfx('ok'); }
      else if(k === 'amb'){ SR.Audio.unlock(); SR.Audio.setAmbOn(!SR.Audio.ambOn); }
      saveProfile(); SR.Audio.sfx('tap'); openSettings(); return;
    }
    const mdb = t.closest('[data-mood]'); if(mdb){ setMood(mdb.dataset.mood, true); return; }
    const hlb = t.closest('[data-heal]'); if(hlb){ toggleHealView(); openSettings(); return; }
    const sst = t.closest('[data-softsteer]'); if(sst){
      G.settings.softSteer = !(G.settings.softSteer !== false);   // v87 — 주행 보정(소프트 핸들링) ON/OFF 토글
      saveProfile(); SR.Audio.sfx('tap');
      toast(G.settings.softSteer !== false ? '🛞 <b>주행 보정 ON</b> · 살짝 미는 조이스틱은 미세하게, 직진 중엔 경로 방향을 약하게 보정해요' : '🛞 <b>주행 보정 OFF</b> · 기존 조향 그대로', 'gold', 2200);
      if(G.sheetId === 'settings') openSettings();
      return;
    }
    const qua = t.closest('[data-quality]'); if(qua){ applyQuality(qua.dataset.quality); SR.Audio.sfx('tap'); toast(qua.dataset.quality === 'saver' ? '🔋 절약 그래픽 · 눈·네온 반사 최소화' : '✨ 높음 그래픽', 'gold', 1700); openSettings(); return; }
    const rst = t.closest('[data-reset]'); if(rst){
      if(rst.dataset.reset === 'arm'){ G._resetArm = true; openSettings(); }
      else if(rst.dataset.reset === 'cancel'){ G._resetArm = false; openSettings(); }
      else if(rst.dataset.reset === 'confirm'){ resetAllData(); }
      return;
    }
    const snav = t.closest('[data-setnav]'); if(snav){ toggleNav(snav.dataset.setnav); closeSheet(); return; }
    const qnav = t.closest('[data-quicknav]'); if(qnav){ const qid = qnav.dataset.quicknav; closeSheet(); if(qid === 'realty') quickHome(); else if(D.portals.some(p=>p.id===qid)) quickEnter(qid); else quickGoto(qid); return; }
    const st = t.closest('[data-stock]'); if(st){ G.selStock = st.dataset.stock; SR.Audio.sfx('tap'); renderStocks(); return; }
    const q = t.closest('[data-qty]'); if(q){ G.tradeQty = q.dataset.qty === 'max' ? 'max' : parseInt(q.dataset.qty, 10); SR.Audio.sfx('tap'); renderStocks(); return; }
    if(t.closest('#btnBuy')){ tradeStock(G.selStock, 'buy'); return; }
    if(t.closest('#btnSell')){ tradeStock(G.selStock, 'sell'); return; }
    const hb = t.closest('[data-home-buy]'); if(hb){ buyHome(hb.dataset.homeBuy); return; }
    const hstg = t.closest('[data-home-stage]'); if(hstg){ const hsp = hstg.dataset.homeStage.split(':'); housingMoveIn(hsp[0], hsp[1]); return; }
    const hrf = t.closest('[data-home-refund]'); if(hrf){
      const rid = hrf.dataset.homeRefund; const rrec = G.housing[rid];
      if(rrec && rrec.stage === 'own' && G.refundArm !== rid){ G.refundArm = rid; SR.Audio.sfx('tap'); refreshHousingSheet(); return; }
      G.refundArm = null; housingRefund(rid); refreshHousingSheet(); return;
    }
    const he = t.closest('[data-home-enter]'); if(he){ enterHome(he.dataset.homeEnter, true); return; }
    const hp = t.closest('[data-home-preview]'); if(hp){ enterHome(hp.dataset.homePreview, G.homes.includes(hp.dataset.homePreview)); return; }
    const hset = t.closest('[data-home-set]'); if(hset){ setHomeId(hset.dataset.homeSet); return; }
    const hsheet = t.closest('[data-home-sheet]'); if(hsheet){ SR.Audio.sfx('tap'); openHomes(); return; }
  });

  // 📊 v110 최근 7일 막대 키보드 접근성 — 포커스된 막대에서 Enter/Space 로 선택·해제 토글 · ⌨️ v111 ArrowLeft/ArrowRight 로 이전/다음 날짜 막대 이동
  $('sheetBody').addEventListener('keydown', e=>{
    // 💵 v117 — 오늘 영수증 접기/펼치기 헤더 버튼 Enter/Space 키보드 활성(전역 window Space preventDefault 보다 먼저 처리)
    const lgdk = e.target && e.target.closest ? e.target.closest('[data-lg-today-toggle]') : null;
    if(lgdk){ if(e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar' || e.code === 'Space'){ e.preventDefault(); ledgerTodayToggle(); } return; }
    // 📅 v115 — 최근 7일 합계 접기/펼치기 헤더 버튼 Enter/Space 키보드 활성(전역 window Space preventDefault 보다 먼저 처리)
    const lgwk = e.target && e.target.closest ? e.target.closest('[data-lg-week-toggle]') : null;
    if(lgwk){ if(e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar' || e.code === 'Space'){ e.preventDefault(); ledgerWeekToggle(); } return; }
    // 🧾 v114 — 어제 정산 영수증 접기/펼치기 헤더 버튼 Enter/Space 키보드 활성(전역 window Space preventDefault 보다 먼저 처리)
    // 🏆 v116 — 주간 상세 최고/최저 순수익 행 버튼 Enter/Space 키보드 활성(전역 window Space preventDefault 보다 먼저 처리)
    const wkj = e.target && e.target.closest ? e.target.closest('[data-week-jump-day]') : null;
    if(wkj){ if(e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar' || e.code === 'Space'){ e.preventDefault(); ledgerWeekJump(wkj.dataset.weekJumpDay); } return; }
    const lgpk = e.target && e.target.closest ? e.target.closest('[data-lg-prev-toggle]') : null;
    if(lgpk){ if(e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar' || e.code === 'Space'){ e.preventDefault(); ledgerPrevToggle(); } return; }
    // 🔢 v113 — ‹ › 버튼 키보드 활성(전역 window Space preventDefault 보다 먼저 처리 · disabled 무시 · ledgerBarSwipeMove 재사용)
    const lbnk = e.target && e.target.closest ? e.target.closest('[data-bar-nav]') : null;
    if(lbnk){ if(e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar' || e.code === 'Space'){ e.preventDefault(); if(!lbnk.disabled) ledgerBarSwipeMove(parseInt(lbnk.dataset.barNav, 10)); } return; }
    const b = e.target && e.target.closest ? e.target.closest('[data-lg-bar-hit]') : null; if(!b) return;
    if(e.key === 'ArrowLeft' || e.key === 'ArrowRight'){ e.preventDefault(); ledgerBarMove(b, e.key === 'ArrowLeft' ? -1 : 1); return; }
    if(e.key === 'Home' || e.key === 'End'){ e.preventDefault(); ledgerBarJump(b, e.key === 'End'); return; }
    if(e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar' && e.code !== 'Space') return;
    e.preventDefault(); ledgerBarSelect(b.dataset.barDay);
  });
  // 👆 v112 최근 7일 막대 요약 패널(.lg-bar-detail) 좌우 스와이프 — 가로 |dx| ≥ 40 && |dx| > |dy| * 1.4 일 때만 날짜 이동(좌=다음 · 우=이전 · 세로 스크롤/짧은 이동/선택 없음/끝단 무시 · 저장 0)
  $('sheetBody').addEventListener('pointerdown', e=>{
    const d = e.target && e.target.closest ? e.target.closest('[data-lg-bar-detail]') : null; if(!d) return;
    if(e.target.closest('[data-bar-nav]')) return;   // 🔢 v113 — ‹ › 버튼 위 터치는 스와이프 시작점으로 잡지 않음(짧은 탭=버튼 · 스와이프 무충돌)
    ledgerBarSwipe = {id:e.pointerId, x:e.clientX, y:e.clientY};
  });
  $('sheetBody').addEventListener('pointerup', e=>{
    const s = ledgerBarSwipe; if(!s || s.id !== e.pointerId) return; ledgerBarSwipe = null;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if(Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.4) ledgerBarSwipeMove(dx < 0 ? 1 : -1);
  });
  $('sheetBody').addEventListener('pointercancel', e=>{ if(ledgerBarSwipe && ledgerBarSwipe.id === e.pointerId) ledgerBarSwipe = null; });
  // ⚙️ 설정 슬라이더 (BGM · SFX 볼륨)
  $('sheetBody').addEventListener('input', e=>{
    const r = e.target && e.target.closest ? e.target.closest('[data-range]') : null; if(!r) return;
    const k = r.dataset.range; if(k !== 'bgmVol' && k !== 'sfxVol') return;
    const v = Number(r.value); if(!isFinite(v)) return;
    G.settings[k] = clamp(v, 0, 100);
    applyAudioSettings(); saveProfile();
    const lbl = $(k === 'bgmVol' ? 'vBgm' : 'vSfx'); if(lbl) lbl.textContent = Math.round(v) + '%';
    r.setAttribute('aria-valuetext', Math.round(G.settings[k]) + '%');   // ♿ v141 — 슬라이더 조작 시 aria-valuetext 실시간 동기화(예 "70%")
  });
  // 페이지 숨김 시 저장 (v16 — 초기화 직후 리로드 때 pagehide 저장으로 지운 키가 되살아나지 않게 _resetting 가드)
  const onHide = ()=>{ if(G.started && !G._resetting) saveAll(); };
  document.addEventListener('visibilitychange', ()=>{ if(document.hidden) onHide(); });
  window.addEventListener('pagehide', onHide);
  window.addEventListener('blur', onHide);
}
function buyHome(id){                    // v18 — 기존 디버그/버튼 호환: 자가 매수(대출 60%)
  housingMoveIn(id, 'own');
}

/* ============ 기본 3D 네비게이션 (길 안내) ============ */
const NAV_BTN = {dept:'nDept', realty:'nRealty', restaurant:'nRest', showroom:'nShow'};
const NAV_PLACE = {};
for(const p of D.portals){
  NAV_PLACE[p.id] = {id:p.id, name:p.name, x:p.x, z:p.z, color:p.color, zone:'myeongdong', portal:true,
    icon: p.id === 'dept' ? '🏬' : (p.id === 'realty' ? '🏠' : (p.id === 'showroom' ? '🏎️' : '🍜'))};
}
NAV_PLACE.tree = {id:'tree', name:'크리스마스 트리 광장', short:'트리 광장', x:-14.5, z:17, color:'#5ee6a8', icon:'🎄', zone:'myeongdong'};
// 서울 10구역 핫플 매장 40곳 — 목적지 안내 & 빠른 이동 대상
for(const h of D.hotspots){
  NAV_PLACE[h.id] = {id:h.id, name:h.name, short:h.name, x:h.pickup.x, z:h.pickup.z, color:h.color, icon:h.icon, zone:h.zone, spot:h.id};
}
function navTarget(){
  const d = G.delivery;
  if(d){
    if(d.stage === 'pickup') return {kind:'pickup', name:d.store.name, x:d.store.x, z:d.store.z, icon:d.store.icon || '📦', color:'#ffd166'};
    return {kind:'drop', name:d.drop.name, x:d.drop.x, z:d.drop.z, cake:!!d.cake, icon:d.cake ? '🎂' : '📍', color:d.cake ? '#ff7eb6' : '#5ee6a8'};
  }
  const p = (G.navTarget && NAV_PLACE[G.navTarget]) || NAV_PLACE.dept;
  return {kind:'portal', id:p.id, name:p.name, short:p.short, x:p.x, z:p.z, icon:p.icon, color:p.color, isDefault:!(G.navTarget && NAV_PLACE[G.navTarget])};
}
function navProject(x, z){
  const R = D.roads, LIM = D.bound - 1.5; let best = null;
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

/* ============ v85 🧭 길 안내 3D 시인성 전면 개편 ============
   · 도로 위 발광 경로 리본 3겹(넓은 글로우 + 본선 + 흰 코어) — MeshBasic toneMapped:false · AdditiveBlending
   · 목적지까지 일정 간격으로 흐르는(애니메이션) 방향 셰브론(최대 40개 · 3.6m 간격 · 6.5m/s 전진 흐름)
   · 목적지 바닥 비콘(세로 광선 + 맥동 링 2겹)
   · 표시 조건: 배달(픽업/드롭) 또는 목적지 안내 중 + 도착 전(남은 거리 > 4.5m) · 미션 없음/도착 시 숨김 */
const NAV_MAX = 40;
const NAV_LINE_MAX = 80;
const NAV_FLOW_SPEED = 6.5;
const NAV_SPACING = 3.6;
const NAV_ARRIVE_R = 4.5;
const navGroup = new THREE.Group(); navGroup.visible = false; worldScene.add(navGroup);
const navTex = (function(){
  const c = SR.Tex.cnv(128, 128), x = c.x;
  x.clearRect(0,0,128,128);
  x.lineCap = 'round'; x.lineJoin = 'round';
  // v85 — 굵은 네온 셰브론(외곽 글로우 + 흰 코어 2패스)
  x.strokeStyle = 'rgba(255,255,255,.55)'; x.shadowColor = '#ffffff'; x.shadowBlur = 24; x.lineWidth = 34;
  x.beginPath(); x.moveTo(16, 100); x.lineTo(64, 34); x.lineTo(112, 100); x.stroke();
  x.shadowBlur = 10; x.strokeStyle = '#ffffff'; x.lineWidth = 20;
  x.beginPath(); x.moveTo(16, 100); x.lineTo(64, 34); x.lineTo(112, 100); x.stroke();
  x.shadowBlur = 0;
  return SR.Tex.tex(c.c);
})();
function navLineGeom(){
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NAV_LINE_MAX * 2 * 3), 3));
  const idx = [];
  for(let i=0;i<NAV_LINE_MAX-1;i++){ const a = i*2; idx.push(a, a+1, a+2, a+1, a+3, a+2); }
  g.setIndex(idx);
  g.setDrawRange(0, 0);
  return g;
}
const navRibbonGlow = new THREE.Mesh(navLineGeom(), new THREE.MeshBasicMaterial({color:0x5ce1e6, transparent:true, opacity:0.16,
  depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide, fog:false, toneMapped:false}));
const navRibbon = new THREE.Mesh(navLineGeom(), new THREE.MeshBasicMaterial({color:0x5ce1e6, transparent:true, opacity:0.86,
  depthWrite:false, side:THREE.DoubleSide, fog:false, toneMapped:false}));
const navRibbonCore = new THREE.Mesh(navLineGeom(), new THREE.MeshBasicMaterial({color:0xffffff, transparent:true, opacity:0.88,
  depthWrite:false, side:THREE.DoubleSide, fog:false, toneMapped:false}));
for(const m of [navRibbonGlow, navRibbon, navRibbonCore]){ m.frustumCulled = false; m.renderOrder = 2; m.visible = false; navGroup.add(m); }
const navChevrons = [];
for(let i=0;i<NAV_MAX;i++){
  // v85 — NormalBlending(낮에도 안 날아가는 선명한 네온) · texture 흰 셰브론 × 목적지 색깔
  const mat = new THREE.MeshBasicMaterial({map:navTex, color:0x5ce1e6, transparent:true, opacity:0.95, depthWrite:false,
    side:THREE.DoubleSide, fog:false, toneMapped:false});
  const mesh = new THREE.Mesh(SR.GEO.plane, mat);
  mesh.rotation.x = -Math.PI/2; mesh.renderOrder = 4; mesh.visible = false;
  navGroup.add(mesh); navChevrons.push(mesh);
}
/* 목적지 바닥 비콘 — 세로 광선 1 + 맥동 링 2 */
const navBeacon = new THREE.Group(); navBeacon.visible = false; navGroup.add(navBeacon);
const navBeamMat = new THREE.MeshBasicMaterial({color:0x5ce1e6, transparent:true, opacity:0.26, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide, fog:false, toneMapped:false});
const navBeam = new THREE.Mesh(SR.GEO.cyl, navBeamMat); navBeam.scale.set(0.55, 16, 0.55); navBeam.position.y = 8; navBeam.renderOrder = 3; navBeacon.add(navBeam);
const navRingMat = new THREE.MeshBasicMaterial({color:0x5ce1e6, transparent:true, opacity:0.7, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide, fog:false, toneMapped:false});
const navRingMat2 = new THREE.MeshBasicMaterial({color:0x5ce1e6, transparent:true, opacity:0.35, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide, fog:false, toneMapped:false});
const navRing = new THREE.Mesh(SR.GEO.ring, navRingMat); navRing.rotation.x = -Math.PI/2; navRing.position.y = 0.09; navRing.renderOrder = 3; navBeacon.add(navRing);
const navRing2 = new THREE.Mesh(SR.GEO.ring, navRingMat2); navRing2.rotation.x = -Math.PI/2; navRing2.position.y = 0.09; navRing2.renderOrder = 3; navBeacon.add(navRing2);
const _navCol = new THREE.Color(0x5ce1e6);
const _navWhite = new THREE.Color(0xffffff);
const _navChevCol = new THREE.Color(0xffffff);
function navRibbonBuild(mesh, path, halfW, yOff){
  const g = mesh.geometry, pos = g.attributes.position.array;
  const n = Math.min(path.length, NAV_LINE_MAX);
  if(n < 2){ mesh.visible = false; g.setDrawRange(0, 0); return; }
  for(let i=0;i<n;i++){
    const p = path[i];
    const pa = path[Math.max(0, i-1)], pb = path[Math.min(n-1, i+1)];
    let dx = pb.x - pa.x, dz = pb.z - pa.z; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    let nx = -dz, nz = dx, ms = 1;
    if(i > 0 && i < n-1){
      const d1x = p.x - path[i-1].x, d1z = p.z - path[i-1].z, l1 = Math.hypot(d1x, d1z) || 1;
      const d2x = path[i+1].x - p.x, d2z = path[i+1].z - p.z, l2 = Math.hypot(d2x, d2z) || 1;
      const n1x = -d1z/l1, n1z = d1x/l1, n2x = -d2z/l2, n2z = d2x/l2;
      let ax = n1x + n2x, az = n1z + n2z; const al = Math.hypot(ax, az);
      if(al > 1e-4){ ax /= al; az /= al; nx = ax; nz = az; ms = Math.min(2.2, 1 / Math.max(0.45, ax*n1x + az*n1z)); }
    }
    const hw = halfW * ms;
    const lx = p.x + nx*hw, lz = p.z + nz*hw, rx = p.x - nx*hw, rz = p.z - nz*hw;
    const k = i*6;
    pos[k] = lx; pos[k+1] = groundY(lx, lz) + yOff; pos[k+2] = lz;
    pos[k+3] = rx; pos[k+4] = groundY(rx, rz) + yOff; pos[k+5] = rz;
  }
  g.attributes.position.needsUpdate = true;
  g.setDrawRange(0, (n-1)*6);
  mesh.visible = true;
}
const nav = {target:null, path:[], cum:[], total:0, remain:0, nextX:0, nextZ:0, calcT:0, key:'', floorOn:false, hasMission:false, arrived:false, chevOn:0, ribbonN:0};
function navUpdate(dt, t){
  nav.tNow = t;
  const ext = (G.mode === 'drive' || G.mode === 'foot');
  if(!ext){ navGroup.visible = false; nav.floorOn = false; nav.hasMission = false; nav.arrived = false; nav.chevOn = 0; nav.ribbonN = 0; return; }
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
  // v85 — 바닥 안내 표시 조건: 배달(픽업/드롭) 또는 목적지 안내 중 + 도착 전
  const hasMission = !!G.delivery || !!(G.navTarget && NAV_PLACE[G.navTarget]);
  const arrived = U.dist(px, pz, tg.x, tg.z) <= NAV_ARRIVE_R;   // 직선 거리 기준(매장이 도로 밖이라도 정확)
  const floorOn = hasMission && !arrived && nav.path.length > 1 && nav.total > 1.2;
  nav.hasMission = hasMission; nav.arrived = arrived; nav.floorOn = floorOn;
  navGroup.visible = floorOn;
  if(!floorOn){ for(let i=0;i<navChevrons.length;i++) navChevrons[i].visible = false; navRibbonGlow.visible = navRibbon.visible = navRibbonCore.visible = false; navBeacon.visible = false; nav.chevOn = 0; nav.ribbonN = 0; return; }
  const tc = nav.target || tg;
  _navCol.set(tc.color || '#5ce1e6');
  _navChevCol.copy(_navCol).lerp(_navWhite, 0.70);   // v85 — 셰브론은 목적지 색의 밝은 톤(리본과 대비되어 화실표가 또렷)
  // 1) 발광 경로 리본 3겹 (도로 바닥에 깔린 네온 라인 — 본선·코어는 NormalBlending 으로 일광에서도 번지지 않게)
  navRibbonGlow.material.color.copy(_navCol); navRibbon.material.color.copy(_navCol);
  navRibbonGlow.material.opacity = 0.12 + 0.08 * Math.sin(t*4.0);
  navRibbon.material.opacity = 0.80 + 0.14 * Math.sin(t*4.0);
  navRibbonBuild(navRibbonGlow, nav.path, 1.35, 0.075);
  navRibbonBuild(navRibbon, nav.path, 0.50, 0.085);
  navRibbonBuild(navRibbonCore, nav.path, 0.12, 0.095);
  nav.ribbonN = Math.min(nav.path.length, NAV_LINE_MAX);
  // 2) 흐르는 방향 셰브론 (플레이어 쪽에서 목적지 쪽으로 전진)
  const spacing = NAV_SPACING;
  const flow = (((t * NAV_FLOW_SPEED) % spacing) + spacing) % spacing;
  nav.flow = flow; nav.spacing = spacing;
  let ci = 0;
  for(let d = 1.4 + flow; d < nav.total - 0.4 && ci < navChevrons.length; d += spacing){
    let seg = 1;
    while(seg < nav.cum.length - 1 && nav.cum[seg] < d) seg++;
    const a = nav.path[seg-1], b = nav.path[seg];
    const L = (nav.cum[seg] - nav.cum[seg-1]) || 1;
    const f = (d - nav.cum[seg-1]) / L;
    const x = a.x + (b.x - a.x)*f, z = a.z + (b.z - a.z)*f;
    const yaw = Math.atan2(b.x - a.x, b.z - a.z);
    const m = navChevrons[ci];
    m.visible = true;
    m.position.set(x, groundY(x, z) + 0.16, z);
    m.rotation.set(-Math.PI/2, 0, yaw + Math.PI);
    const wave = 0.5 + 0.5 * Math.sin(t*5.5 - ci*0.85);
    const fade = clamp((nav.total - d) / 2.5, 0, 1);
    m.material.opacity = fade * (0.68 + 0.32 * wave);
    m.scale.setScalar(1.85 + 0.22 * wave);
    m.material.color.copy(_navChevCol);
    ci++;
  }
  nav.chevOn = ci;
  for(; ci < navChevrons.length; ci++) navChevrons[ci].visible = false;
  // 3) 목적지 바닥 비콘 (세로 광선 + 맥동 링 2겹)
  const bp = 0.5 + 0.5 * Math.sin(t*4.2);
  navBeacon.visible = true;
  navBeacon.position.set(tg.x, groundY(tg.x, tg.z), tg.z);
  navBeamMat.color.copy(_navCol); navRingMat.color.copy(_navCol); navRingMat2.color.copy(_navCol);
  navBeamMat.opacity = 0.10 + 0.08 * bp;
  navRing.scale.setScalar(1.9 + bp * 0.9); navRingMat.opacity = 0.45 + 0.45 * (1 - bp);
  navRing2.scale.setScalar(2.9 + bp * 1.5); navRingMat2.opacity = 0.10 + 0.30 * (1 - bp);
}
/* GPS 안내 바용 다음 회전/도착 안내 계산 */
function navGuide(){
  const tg = nav.target || navTarget();
  const px = G.mode === 'drive' ? G.pos.x : (G.mode === 'foot' ? G.char.x : (G.lastPortal ? G.lastPortal.x : 0));
  const pz = G.mode === 'drive' ? G.pos.z : (G.mode === 'foot' ? G.char.z : (G.lastPortal ? G.lastPortal.z : 0));
  const heading = G.mode === 'drive' ? G.pos.yaw : (G.mode === 'foot' ? G.char.yaw : 0);
  const remain = Math.max(0, Math.round(nav.remain || 0));
  let turnIcon = '⬆', turnTxt = '직진', turnDist = remain;
  const p = nav.path;
  if(p && p.length >= 2){
    let found = false;
    // 지금 진행방향 기준으로 첫 구간부터 크게 틀어야 하면 즉시 회전 안내
    const d0 = U.dist(px, pz, p[1].x, p[1].z);
    const firstYaw = Math.atan2(p[1].x - p[0].x, p[1].z - p[0].z);
    const rel0 = U.angDiff(heading, firstYaw);
    if(d0 > 0.6 && Math.abs(rel0) > 0.5){
      if(Math.abs(rel0) > 2.3){ turnIcon = '🔄'; turnTxt = '유턴'; }
      else { turnIcon = rel0 > 0 ? '↖' : '↗'; turnTxt = rel0 > 0 ? '좌회전' : '우회전'; }
      turnDist = Math.round(d0);
      found = true;
    }
    for(let i = 1; i < p.length - 1 && !found; i++){
      const inYaw = Math.atan2(p[i].x - p[i-1].x, p[i].z - p[i-1].z);
      const outYaw = Math.atan2(p[i+1].x - p[i].x, p[i+1].z - p[i].z);
      const turn = U.angDiff(inYaw, outYaw);
      if(Math.abs(turn) > 0.5){
        if(Math.abs(turn) > 2.3){ turnIcon = '🔄'; turnTxt = '유턴'; }
        else { turnIcon = turn > 0 ? '↖' : '↗'; turnTxt = turn > 0 ? '좌회전' : '우회전'; }
        turnDist = Math.round(nav.cum && nav.cum[i] != null ? nav.cum[i] : U.dist(px, pz, p[i].x, p[i].z));
        found = true; break;
      }
    }
    if(!found){ turnDist = remain; turnIcon = remain < 6 ? '📍' : '⬆'; turnTxt = remain < 6 ? '도착' : '직진'; }
  } else if(remain < 6){ turnIcon = '📍'; turnTxt = '도착'; }
  return {turnIcon:turnIcon, turnTxt:turnTxt, turnDist:turnDist, destIcon:(tg && tg.icon) || '📍', name:(tg && (tg.short || tg.name)) || '', remain:remain};
}
function toggleNav(id){
  if(!G.started || !NAV_PLACE[id]) return;
  if(G.mode === 'interior'){ toast('📍 건물 밖으로 나가면 길 안내를 켤 수 있어요', null, 1900); return; }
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

/* ============ ⚙️ 설정(옵션) · 📜 퀘스트 · 캐릭터 성별 · 햅틱 ============ */
function todayStr(){
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
}
function ensureQuestDay(){
  if(!G.quests) return;
  const td = todayStr();
  if(G.quests.date !== td){
    G.quests.date = td;
    G.quests.daily = {deliver1:0, hotplace:0, arcade:0, tryon:0, dealer:0};
    G.quests.claimedDaily = {};
    saveProfile();
  }
}
const QUEST_DEFS = [
  {id:'deliver1', icon:'🛵', name:'오늘의 배달 1건 완료', desc:'배달을 1건 완료하면 보상! (+소량 다이아)', reward:50000, gem:5, daily:true, goal:1},
  {id:'hotplace', icon:'🍖', name:'핫플 매장 배달 완료', desc:'성수감자탕 · 과일모찌 등 핫플 매장에서 픽업해 배달 완료!', reward:100000, gem:5, daily:true, goal:1},
  {id:'arcade', icon:'🎮', name:'8F 오락실 미니게임 1회 도전', desc:'신명백화점 8F 오락실 미니게임에 도전!', reward:30000, gem:5, daily:true, goal:1},
  {id:'tryon', icon:'👕', name:'백화점 옷 무료 피팅 체험', desc:'백화점 의류층에서 무료로 입어보기!', reward:20000, gem:3, daily:true, goal:1},
  {id:'dealer', icon:'🏎️', name:'Y 모터스 전시장 방문 · 시승', desc:'탈것 전시장을 열거나 무료 시승을 시작!', reward:30000, gem:3, daily:true, goal:1},
  {id:'deliver5', icon:'🏆', name:'누적 배달 5건 달성', desc:'지금까지 배달 완료 5건을 달성!', reward:200000, gem:30, daily:false, goal:5}
];
function questValue(q){
  if(q.id === 'deliver5') return Math.min(q.goal, G.stats.deliveries || 0);
  return Math.min(q.goal, (G.quests && G.quests.daily && G.quests.daily[q.id]) || 0);
}
function questClaimed(q){
  if(q.id === 'deliver5') return !!(G.quests && G.quests.claimed5);
  return !!(G.quests && G.quests.claimedDaily && G.quests.claimedDaily[q.id]);
}
function questClaimable(q){ return questValue(q) >= q.goal && !questClaimed(q); }
function questEvent(name){
  if(!G.quests) return;
  ensureQuestDay();
  const add = {delivery:'deliver1', hotplace:'hotplace', arcade:'arcade', tryon:'tryon', dealer:'dealer'};
  const key = add[name] || name;
  if(key in G.quests.daily){
    G.quests.daily[key] = Math.min(1, (G.quests.daily[key] || 0) + 1);
    saveProfile(); updateQuestBadge();
  }
}
function updateQuestBadge(){
  const dot = $('questDot'); if(!dot) return;
  let any = false;
  try{ if(G.quests) any = QUEST_DEFS.some(q => questClaimable(q)); }catch(e){}
  dot.classList.toggle('hidden', !any);
}
function claimQuest(id){
  const q = QUEST_DEFS.find(x=>x.id===id); if(!q) return;
  ensureQuestDay();
  if(!questClaimable(q)) return;
  if(q.daily) G.quests.claimedDaily[id] = true; else G.quests.claimed5 = true;
  G.cash += q.reward; G.stats.questEarned = (G.stats.questEarned || 0) + q.reward;
  const gem = q.gem || 0;
  if(gem){ G.stats.questGems = (G.stats.questGems || 0) + gem; SR.gems.add(gem, 'quest:' + id); }
  saveProfile(); updateHUD(); updateQuestBadge();
  SR.Audio.sfx('cash'); SR.Audio.sfx('complete'); haptic(25);
  toast('📜 퀘스트 보상! <b>' + q.name + '</b> +' + U.won(q.reward) + (gem ? ' + 💎' + gem : ''), 'gold', 2600);
  try { if(typeof checkMilestones === 'function') checkMilestones(); } catch(e){}   // v18 순자산 마일스톤
  openQuests();
}
function openQuests(){
  if(!G.started) return;
  ensureQuestDay();
  SR.Audio.sfx('tap');
  const claimable = QUEST_DEFS.filter(questClaimable).length;
  let h = '<div class="look-hero"><div class="lh-nm">📜 퀘스트 · 일일 미션</div><div class="lh-sub">자동으로 진행돼요! 조건을 달성하면 <b>[보상 받기]</b>로 현금과 소량의 💎 다이아를 받으세요. 일일 미션은 매일 자정에 새로 시작돼요.'
    + (claimable ? '<br>🎁 받을 수 있는 보상 <b>' + claimable + '개</b>!' : '') + '</div></div>';
  h += dailyAdBtnHtml();
  for(const q of QUEST_DEFS){
    const val = questValue(q), done = val >= q.goal, claimed = questClaimed(q);
    const pct = Math.round(val / q.goal * 100);
    h += '<div class="quest-row' + (claimed ? ' claimed' : done ? ' done' : '') + '">'
      + '<div class="qr-top"><span class="qr-ic">' + q.icon + '</span><span class="qr-tx"><b>' + q.name + '</b><i>' + q.desc + '</i></span>'
      + '<span class="qr-rw">+' + U.won(q.reward) + (q.gem ? ' <i class="qr-gem">💎' + q.gem + '</i>' : '') + '</span></div>'
      + '<div class="qr-bar"><i style="width:' + pct + '%"></i></div>'
      + '<div class="qr-bot"><span class="qr-prog">' + (q.daily ? '오늘 ' : '누적 ') + val + ' / ' + q.goal + (q.daily ? ' · 매일 초기화' : '') + '</span>'
      + (claimed ? '<span class="qr-done">✓ 보상 완료</span>'
        : done ? '<button class="btn gold sm" data-quest="' + q.id + '">🎁 보상 받기</button>'
        : '<span class="qr-wait">진행 중</span>') + '</div></div>';
  }
  h += '<div class="note">💡 퀘스트 보상은 즉시 현금과 소량의 💎 다이아로 입금돼요. 상단 <b>📜</b> 버튼에 받을 보상이 생기면 빨간 점이 표시돼요!</div>';
  openSheet('📜 퀘스트 · 일일 미션', h, 'quests');
}

/* ---------- ⚙️ 설정: 볼륨 · 햅틱 · 그래픽 품질 · 캐릭터 성별 · 초기화 ---------- */
function haptic(ms){
  if(!G.settings || !G.settings.haptics) return;
  // 📳 Capacitor 네이티브: @capacitor/haptics Haptics.impact / 웹: navigator.vibrate 폴백
  try{ if(SR.Native && typeof SR.Native.haptic === 'function' && SR.Native.haptic(ms)) return; }catch(e){}
  try{ if(navigator.vibrate) navigator.vibrate(ms || 15); }catch(e){}
}
function applyAudioSettings(){
  SR.Audio.setBgmVol(G.settings.bgmVol / 100);
  SR.Audio.setSfxVol(G.settings.sfxVol / 100);
}
function applyQuality(q){
  G.settings.quality = q === 'saver' ? 'saver' : 'high';
  const saver = G.settings.quality === 'saver';
  try{
    renderer.setPixelRatio(saver ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  }catch(e){}
  if(W.setQuality) W.setQuality(G.settings.quality);
  saveProfile();
}
function setGender(g){
  G.gender = g === 'female' ? 'female' : 'male';
  refreshLooks();
  S.set('gender', G.gender);
  SR.Audio.sfx('ok');
  toast(G.gender === 'male' ? '👨 <b>남자 라이더</b>로 변경!' : '👩 <b>여자 라이더</b>로 변경!', 'gold', 1700);
}
function openSettings(){
  if(!G.started) return;
  SR.Audio.sfx('tap');
  const st = G.settings, g = G.gender, Au = SR.Audio;
  let h = '<div class="look-hero"><div class="lh-nm">⚙️ 설정 · 옵션</div><div class="lh-sub">볼륨 · 진동 · 그래픽 · 캐릭터 성별을 내 마음대로! 모든 설정은 자동 저장돼요.</div></div>';
  // 🔈 소리
  h += '<div class="set-sec">🔊 소리 · 볼륨</div>';
  h += '<div class="set-row"><span class="sr-ic">🎵</span><span class="sr-tx"><b>BGM 볼륨</b><i>야간 드라이브 · 오락실 음악</i></span><b class="sr-val" id="vBgm">' + Math.round(st.bgmVol) + '%</b></div>'
    + '<div class="set-slider"><input type="range" min="0" max="100" step="5" value="' + Math.round(st.bgmVol) + '" data-range="bgmVol" aria-label="BGM 볼륨" aria-valuetext="' + Math.round(st.bgmVol) + '%"></div>'
    + '<div class="set-row"><button class="btn sm ' + (Au.bgmOn !== false ? 'cyan' : 'ghost') + ' set-toggle" data-toggle="bgm">' + (Au.bgmOn !== false ? '🎵 BGM 켜짐' : '🔇 BGM 꺼짐') + '</button><span class="sr-hint">탭해서 BGM 켜기/끄기</span></div>';
  h += '<div class="set-row"><span class="sr-ic">🔈</span><span class="sr-tx"><b>효과음 · 엔진음 볼륨</b><i>배달 알림 · 엔진 · 오락실 효과음</i></span><b class="sr-val" id="vSfx">' + Math.round(st.sfxVol) + '%</b></div>'
    + '<div class="set-slider"><input type="range" min="0" max="100" step="5" value="' + Math.round(st.sfxVol) + '" data-range="sfxVol" aria-label="효과음 볼륨" aria-valuetext="' + Math.round(st.sfxVol) + '%"></div>'
    + '<div class="set-row"><button class="btn sm ' + (Au.sfxOn !== false ? 'cyan' : 'ghost') + ' set-toggle" data-toggle="sfx">' + (Au.sfxOn !== false ? '🔊 SFX 켜짐' : '🔇 SFX 꺼짐') + '</button>'
    + '<button class="btn sm ' + (Au.ambOn !== false ? 'cyan' : 'ghost') + ' set-toggle" data-toggle="amb">' + (Au.ambOn !== false ? '🌃 앰비언스 켜짐' : '🌃 앰비언스 꺼짐') + '</button></div>';
  // 📳 진동
  h += '<div class="set-sec">📳 진동 · 햅틱</div><div class="set-row"><span class="sr-tx"><b>진동(햅틱)</b><i>배달 완료 · 보상 받을 때 짧게 울림 (지원 기기)</i></span>'
    + '<button class="btn sm ' + (st.haptics ? 'cyan' : 'ghost') + ' set-toggle" data-toggle="haptics">' + (st.haptics ? 'ON' : 'OFF') + '</button></div>';
  // 🔔 알림 · 리마인드 (Capacitor 로컬 알림 — Android 앱 전용)
  const NT = (SR.Native && SR.Native.alerts) ? SR.Native.alerts : null;
  const ntOn = !!(NT && NT.isEnabled && NT.isEnabled());
  const ntOk = !!(NT && NT.supported && NT.supported());
  const ntSub = ntOk
    ? '매일 20:00 출석 체크 리마인드 · 12:30 장거리 배달 보상 알림 (기기 내 로컬 알림)'
    : (SR.Native && SR.Native.isNative && SR.Native.isNative()
      ? '이 기기에서는 로컬 알림 플러그인을 사용할 수 없어요'
      : 'Android 앱 버전에서만 켤 수 있어요 · 웹에서는 알림이 예약되지 않아요');
  h += '<div class="set-sec">🔔 알림 · 리마인드</div><div class="set-row"><span class="sr-ic">🔔</span><span class="sr-tx"><b>출석·보상 알림</b><i>' + ntSub + '</i></span>'
    + '<button class="btn sm ' + (ntOn ? 'cyan' : 'ghost') + ' set-toggle" data-toggle="notify" type="button" aria-pressed="' + (ntOn ? 'true' : 'false') + '">' + (ntOn ? 'ON' : 'OFF') + '</button></div>'
    + '<div class="sr-hint" style="padding:0 4px 6px">🔒 알림은 기기 안에서만 예약·표시되고 서버로 정보를 보내지 않아요. (Android 13+ 알림 권한 사용)</div>';
  // 🌙 힐링 무드 · 🧘 힐링 뷰
  const mds = [['bluehour','🌃 블루아워'],['sunset','🌇 노을'],['rain','🌧️ 비 오는 밤']];
  h += '<div class="set-sec">🌙 힐링 무드 · 분위기</div><div class="set-row set-moods">'
    + mds.map(m=>'<button class="btn sm ' + (st.mood === m[0] ? 'gold' : 'ghost') + ' set-toggle" data-mood="' + m[0] + '" type="button">' + m[1] + '</button>').join('')
    + '</div><div class="sr-hint" style="padding:0 4px 6px">노을 · 블루아워 · 비 오는 밤 분위기를 바꿔요. <b>비 오는 밤</b>에는 거리 물결과 빗소리, 그리고 <b>폭우 배달 할증 +35% · 빗길 감속</b>이 함께 켜져요. 상단 작은 칩으로도 바로 전환할 수 있어요.</div>';
  h += '<div class="set-row"><span class="sr-ic">🧘</span><span class="sr-tx"><b>힐링 뷰 (클린 드라이브)</b><i>정보 카드·아이콘 레일을 숨기고 더 넓고 낮은 영화 같은 화각으로 서울 밤거리를 감상해요</i></span>'
    + '<button class="btn sm ' + (G.healView ? 'gold' : 'ghost') + ' set-toggle" data-heal="toggle" type="button">' + (G.healView ? 'ON' : 'OFF') + '</button></div>';
  // 🛞 v87 주행 보정 (소프트 핸들링) — 기본 ON · localStorage sr3d.softSteer 영속
  {
    const softOn = st.softSteer !== false;
    h += '<div class="set-sec">🛞 주행 보정 · 소프트 핸들링</div>'
      + '<div class="set-row"><span class="sr-ic">🛞</span><span class="sr-tx"><b>주행 보정 (소프트 핸들링)</b><i>살짝 민 조이스틱은 미세하게 꺾이고 · 직진 중엔 경로·도로 방향을 아주 약하게 보정해요. 큰 조향·유턴은 그대로!</i></span>'
      + '<button class="btn sm ' + (softOn ? 'gold' : 'ghost') + ' set-toggle" data-softsteer="toggle" type="button" aria-pressed="' + (softOn ? 'true' : 'false') + '">' + (softOn ? 'ON' : 'OFF') + '</button></div>'
      + '<div class="sr-hint" style="padding:0 4px 6px">ON: 조이스틱 30% → 회전력 약 47%(부드럽게)·100% → 기존 최대 회전력 그대로 · 경로 안내 중 다음 경로와 35° 이내일 때만 초당 최대 0.30rad 보정 · OFF: 기존 조향 그대로</div>';
  }
  // 📮 v15 오늘의 힐링 엽서 (구역별 힐링 스팟 4곳 — 멈춰 설 때 한 줄 기록)
  {
    const hps = D.healSpots || [];
    const todayIds = (G.healPost && G.healPost.date === todayStr() && G.healPost.ids) ? Object.keys(G.healPost.ids) : [];
    const done = hps.filter(s=>todayIds.includes(s.id));
    h += '<div class="set-sec">📮 오늘의 힐링 엽서 ' + done.length + '/' + hps.length + '</div>'
      + '<div class="set-row"><span class="sr-ic">📸</span><span class="sr-tx"><b>' + (done.length ? done.map(s=>s.icon + ' ' + s.name).join(' · ') : '아직 남긴 엽서가 없어요') + '</b><i>'
      + (done.length ? done.map(s=>'“' + s.line + '”').join(' ') : '각 구역 힐링 스팟(📸) 앞에 멈춰 서면 ⚡ 기력 +15와 한 줄 엽서를 남겨요 (스팟당 하루 1회)') + '</i></span></div>';
  }
  // 🎨 그래픽 품질
  h += '<div class="set-sec">🎨 그래픽 품질</div><div class="set-row">'
    + '<button class="btn sm ' + (st.quality === 'high' ? 'gold' : 'ghost') + ' set-toggle" data-quality="high">✨ 높음 (눈 + 네온)</button>'
    + '<button class="btn sm ' + (st.quality === 'saver' ? 'gold' : 'ghost') + ' set-toggle" data-quality="saver">🔋 절약 (배터리·발열)</button></div>';
  // 👤 성별
  h += '<div class="set-sec">👤 캐릭터 성별</div><div class="set-row">'
    + '<button class="btn sm ' + (g === 'male' ? 'gold' : 'ghost') + ' set-toggle" data-gender="male">👨 남자 (기본)</button>'
    + '<button class="btn sm ' + (g === 'female' ? 'gold' : 'ghost') + ' set-toggle" data-gender="female">👩 여자</button></div>'
    + '<div class="sr-hint" style="padding:0 4px 6px">입어보기 시트 상단에서도 바꿀 수 있어요. 의상·헬멧은 그대로 유지돼요.</div>';
  // 📺 광고 · 광고 제거
  h += '<div class="set-sec">📺 광고 · 광고 제거</div><div class="set-row"><span class="sr-ic">📺</span><span class="sr-tx"><b>전면 광고 피로도 제한</b><i>'
    + (G.adFree ? '스타터팩 구매(테스트) · 전면 광고 영구 제거 적용 중' : '첫 실행 후 10분간 0회 · 배달 완료 3건당 최대 1회 · 배달 실패/오락실 직후 금지')
    + '</i></span><button class="btn sm ' + (G.adFree ? 'gold' : 'cyan') + ' set-toggle" data-open-gems="1">' + (G.adFree ? '🚫 광고 제거됨' : '💎 다이아 상점') + '</button></div>';
  // 📄 개인정보 · 데이터 삭제 안내 (앱 안에서 바로 열림)
  h += '<div class="set-sec">📄 개인정보 · 데이터</div>'
    + '<div class="set-row"><button class="btn sm cyan set-toggle" type="button" data-open-privacy="top">📄 개인정보처리방침 보기</button>'
    + '<button class="btn sm ghost set-toggle" type="button" data-open-privacy="delete">🗑 데이터 삭제 안내</button></div>'
    + '<div class="sr-hint" style="padding:0 4px 6px">앱을 나가지 않고 바로 열려요 · 열린 화면 오른쪽 위 <b>↗ 새 창에서 열기</b>로 브라우저에서도 볼 수 있어요.</div>';
  // 🔄 초기화
  h += '<div class="set-sec">🔄 저장 데이터</div>';
  if(G._resetArm){
    h += '<div class="set-warn">⚠️ <b>정말 초기화할까요?</b> 현금 · 집 · 탈것 · 옷 · 퀘스트 기록이 모두 삭제돼요. 되돌릴 수 없어요.</div>'
      + '<div class="set-row"><button class="btn sm ghost set-toggle" data-reset="cancel">취소</button><button class="btn sm buy set-toggle" data-reset="confirm">🗑 초기화 확인</button></div>';
  } else {
    h += '<div class="set-row"><button class="btn sm ghost set-toggle" data-reset="arm">🗑 저장 데이터 초기화…</button><span class="sr-hint">2단계 확인 후 진행</span></div>';
  }
  h += '<div class="note">⏸ <b>일시정지 안내</b>: 시트를 열면 배달 콜 타이머와 콜 생성이 멈춰요. 시트를 닫으면 다시 이어져요.<br>💡 현재 현금 <b>' + U.won(G.cash) + '</b> · 배달 <b>' + G.stats.deliveries + '건</b> · 캐릭터 <b>' + (g === 'male' ? '👨 남자' : '👩 여자') + '</b></div>';
  // 📈 v101 — 설정 시트 하단 앱 버전 1줄(단일 상수 APP_VER · 작은 회색 · 새 버튼 0)
  h += '<div class="set-ver" data-app-ver="' + APP_VER + '" role="note">서울 배달 라이더 3D · ' + APP_VER + '</div>';
  openSheet('⚙️ 설정 · 옵션', h, 'settings');
}
function resetAllData(){
  G._resetting = true; G.started = false;   // v16 — location.reload() 직전 pagehide 저장(saveAll)이 지운 sr3d.* 키를 되살리지 않도록
  try{
    const keys = [];
    for(let i=0;i<localStorage.length;i++){ const k = localStorage.key(i); if(k && k.indexOf('sr3d.') === 0) keys.push(k); }
    for(const k of keys) localStorage.removeItem(k);
  }catch(e){}
  location.reload();
}

/* ---------- 📄 개인정보처리방침 · 🗑 데이터 삭제 안내 (인앱 모달 — 앱을 나가지 않고 바로 열림) ---------- */
function scrollPrivacyFrame(anchor){
  const frame = $('privacyFrame'); if(!frame) return;
  try{
    const d = frame.contentDocument, w = frame.contentWindow; if(!d || !w) return;
    if(anchor === 'delete'){
      const el = d.getElementById('delete');
      if(el && el.scrollIntoView) el.scrollIntoView({block:'start', behavior:'instant'});
    } else if(w.scrollTo){ w.scrollTo({top:0, left:0, behavior:'instant'}); }
  }catch(e){}
}
/* ♿ v150 — 개인정보처리방침·데이터 삭제 모달(#privacyWrap role=dialog tabindex="-1") 포커스 관리(main.js 단일 소스)
   · 열림: 다이얼로그(#privacyWrap)로 포커스 진입(첫 열림에서만 직전 컨트롤 기억 · preventScroll · 재열림 앵커 전환 시 기억 보존)
   · Tab/Shift+Tab: #privacyExt → #privacyClose → #privacyFrame(iframe) 순환 · iframe 안은 로드된 문서 리스너(privacyFrameBind)가 경계 처리(마지막 링크 → #privacyExt · 첫 링크 Shift+Tab → #privacyClose · iframe 안 Esc → 닫기)
   · Esc: 전역 핸들러 개인정보 분기(그대로) → closePrivacyModal · 닫힘: 직전 컨트롤(없으면 설정 시트 열려 있을 때 #sheetClose → #openMenu) 복원 · #sheet 위에 뜰 때 v140 시트 트랩보다 우선
   · 새 노드 0 · 새 저장 키 0 · style.css 무수정 */
let privacyReturnFocus = null;
function privacyOpen(){ const w = $('privacyWrap'); return !!(w && !w.classList.contains('hidden')); }
function privacyFocusables(){
  const w = $('privacyWrap'); if(!w) return [];
  const list = dialogFocusables(w);
  const fr = $('privacyFrame'); if(fr && fr.getClientRects().length > 0) list.push(fr);   // DOM 순서상 마지막(privacyExt → privacyClose → iframe)
  return list;
}
function privacyFocusIn(){
  const w = $('privacyWrap'); if(!w) return false;
  const a = document.activeElement;
  privacyReturnFocus = (a && a !== document.body && a !== document.documentElement && typeof a.focus === 'function' && !w.contains(a)) ? a : null;
  try { w.focus({preventScroll:true}); } catch(e){ try { w.focus(); } catch(e2){} }
  return document.activeElement === w;
}
function privacyFocusTrap(e){
  const w = $('privacyWrap'); if(!w) return;
  const list = privacyFocusables(); if(!list.length) return;
  const first = list[0], last = list[list.length - 1], a = document.activeElement;
  if(!w.contains(a)){ e.preventDefault(); (e.shiftKey ? last : first).focus(); return; }
  if(e.shiftKey && (a === first || a === w)){ e.preventDefault(); last.focus(); return; }
  if(!e.shiftKey && a === last){ e.preventDefault(); first.focus(); return; }
}
function privacyFocusRestore(){
  const r = privacyReturnFocus; privacyReturnFocus = null;
  const vis = el => { if(!el || !document.contains(el)) return false; const cs = getComputedStyle(el); if(cs.display === 'none' || cs.visibility === 'hidden') return false; return el.getClientRects().length > 0; };
  let target = vis(r) ? r : null;
  if(!target && baseSheetOpen()){ const sc = $('sheetClose'); if(vis(sc)) target = sc; }
  if(!target){ const om = $('openMenu'); if(vis(om)) target = om; }
  if(target){ try { target.focus({preventScroll:true}); } catch(e){ try { target.focus(); } catch(e2){} } }
}
function privacyFrameBind(){
  const fr = $('privacyFrame'); if(!fr) return;
  let d = null; try { d = fr.contentDocument; } catch(e){ return; }
  if(!d || d.__sr3dPrivKey) return;
  d.__sr3dPrivKey = true;
  d.addEventListener('keydown', e=>{
    if(!privacyOpen()) return;
    if(e.key === 'Escape'){ e.preventDefault(); closePrivacyModal(); return; }   // ♿ v150 — iframe 안 포커스에서 Esc 닫기(부모 문서로 keydown 이 전달되지 않아 별도 처리)
    if(e.key !== 'Tab') return;
    const list = Array.from(d.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]')).filter(el=>{
      const ti = el.getAttribute('tabindex'); if(ti !== null && Number(ti) < 0) return false;
      const cs = d.defaultView.getComputedStyle(el); if(cs.display === 'none' || cs.visibility === 'hidden') return false;
      return el.getClientRects().length > 0;
    });
    const a = d.activeElement || d.body;
    const pf = dialogFocusables($('privacyWrap'));
    if(e.shiftKey && (!list.length || a === list[0] || a === d.body)){ e.preventDefault(); if(pf.length) pf[pf.length - 1].focus(); return; }
    if(!e.shiftKey && (!list.length || a === list[list.length - 1])){ e.preventDefault(); if(pf.length) pf[0].focus(); return; }
  });
}
function openPrivacyModal(anchor){
  const wrap = $('privacyWrap'); if(!wrap) return;
  const wasOpen = !wrap.classList.contains('hidden');   // ♿ v150 — 첫 열림만 opener 기억(재열림 앵커 전환 시 보존)
  const frame = $('privacyFrame'), title = $('privacyTitle'), ext = $('privacyExt');
  const isDelete = anchor === 'delete';
  const url = 'privacy.html' + (isDelete ? '#delete' : '');
  if(title) title.textContent = isDelete ? '🗑 데이터 삭제 안내' : '📄 개인정보처리방침';
  if(ext) ext.setAttribute('href', url);
  wrap.classList.remove('hidden'); wrap.setAttribute('aria-hidden', 'false');
  syncModalInert();   // ♿ v157 — 개인정보 모달 열림(최상위 #privacyWrap · 아래 시트/배경 inert)
  if(frame){
    if(frame.getAttribute('src') !== url){ frame.setAttribute('src', url); }
    else { setTimeout(()=>scrollPrivacyFrame(isDelete ? 'delete' : 'top'), 30); }
  }
  if(!wasOpen) privacyFocusIn();   // ♿ v150 — 열림 시 #privacyWrap 다이얼로그로 포커스 진입
}
function closePrivacyModal(){
  const wrap = $('privacyWrap'); if(!wrap) return;
  const wasOpen = !wrap.classList.contains('hidden');
  wrap.classList.add('hidden'); wrap.setAttribute('aria-hidden', 'true');
  syncModalInert();   // ♿ v157 — 닫힘 inert 해제(아래 시트/배경 복원 · 포커스 복원 전)
  const frame = $('privacyFrame'); if(frame && frame.getAttribute('src')) frame.setAttribute('src', 'about:blank');
  if(wasOpen) privacyFocusRestore();   // ♿ v150 — 닫힘 시 직전 컨트롤 복원
}

/* ============ 📱 핸들 뷰 토글 · 구역 배지/배너 · 빠른 이동 · 거치대 폰 네비 ============ */
function setHandleBtn(on){
  const b = $('bHandle'); if(!b) return;
  const usable = !!on && G.mode === 'drive' && G.started;
  // v29.1 — 📱 배달콜 타일은 메뉴 시트 안에 항상 보이고, 사용 가능 상태를 서브텍스트로 안내
  const k = (usable ? '1' : '0') + '|' + (G.handleView ? '1' : '0');
  if(b.dataset.k !== k){
    b.dataset.k = k;
    if(b.classList.contains('on') !== !!G.handleView) b.classList.toggle('on', !!G.handleView);
    b.setAttribute('aria-pressed', G.handleView ? 'true' : 'false');   // ♿ v142 — 핸들 뷰 토글 상태 aria-pressed 동기화
    const sub = $('handleSub');
    if(sub) sub.textContent = G.handleView ? '1인칭 ON · 탭해서 끄기' : (usable ? '핸들 폰 네비 · 1인칭' : '스쿠터·바이크 주행 중');
  }
}
function toggleHandleView(){
  const vid = activeVehId(), vkind = vehKind(vid);
  if(G.mode !== 'drive'){ toast('🛵 탈것을 타고 달릴 때 쓸 수 있어요', null, 1600); return; }
  if(vkind !== 'scooter' && vkind !== 'bike'){ toast('📱 핸들 뷰는 배달 스쿠터 · 서울 RR-1000 슈퍼바이크에서 사용할 수 있어요', null, 2200); return; }
  G.handleView = !G.handleView;
  chase.init = false; orbit.yaw = 0;
  SR.Audio.sfx('tap');
  toast(G.handleView ? '📱 <b>핸들 뷰 ON</b> · 거치대 폰 네비와 서울 야경을 1인칭으로!' : '🎥 3인칭 추격 카메라로 복귀', 'gold', 2100);
  $('bHandle').classList.toggle('on', G.handleView);
  if(SR.Phone && SR.Phone.draw) SR.Phone.draw();
}
/* ============ 🌙 v14 힐링 무드 · 🧘 힐링 뷰 (클린 드라이브 모드) ============ */
function setMood(id, announce){
  const M = (W.MOODS && (id === 'sunset' || id === 'rain' || id === 'bluehour')) ? W.MOODS[id] : null;
  if(!M) return;
  G.settings.mood = id;
  if(W.setMood) W.setMood(id);
  if(SR.Audio && SR.Audio.setMood) SR.Audio.setMood(id);
  S.set('mood', id);
  const mc = $('moodChip');
  if(mc){ mc.dataset.k = M.id + '|' + M.name; mc.dataset.mood = M.id;
    const mi = mc.querySelector('.mc-ico'), mt = mc.querySelector('.mc-tx');
    if(mi) mi.textContent = M.icon; if(mt) mt.textContent = M.name; }
  if(G.sheetId === 'settings') openSettings();
  if(announce){
    SR.Audio.sfx('ok');
    const sub = id === 'rain' ? ' · 잔잔한 빗소리와 젖은 밤거리 · 폭우 할증 +35%' : (id === 'sunset' ? ' · 따뜻한 노을빛 드라이브' : ' · 차분한 서울 저녁 공기');
    toast(M.icon + ' <b>' + M.name + '</b> 무드' + sub, 'gold', 2200);
  }
}
function cycleMood(){
  const ks = ['bluehour', 'sunset', 'rain'];
  const cur = ks.indexOf(G.settings.mood);
  setMood(ks[(cur + 1) % ks.length], true);
}
/* ♿ v144 — 힐링 뷰 중 v14 body.heal 규칙으로 opacity 0 이 돼 화면에 안 보이는 무드 칩(#moodChip)을 Tab 순서에서 제외하고 해제 시 원복(tabindex·숨김 상태 동기화 · 새 노드·저장 키 0) */
function syncHealMoodChip(on){
  const mc = $('moodChip'); if(!mc) return;
  if(on){ mc.setAttribute('tabindex', '-1'); mc.setAttribute('aria-hidden', 'true'); }
  else { mc.removeAttribute('tabindex'); mc.removeAttribute('aria-hidden'); }
}
/* ♿ v145 — 힐링 뷰 중 v14 body.heal 규칙으로 opacity 0(페이드아웃)이 되는 .hud-top/.hud-right·채팅 FAB 6개(#bGems·#radarBtn·#openMove·#openMenu·#bHeal·#chatFab)를 Tab 순서·보조기술 트리에서 제외하고 해제 시 원복(포커스가 그 안에 있으면 #healExit 로 먼저 옮김 · 새 노드·저장 키 0) */
/* ♿ v146 — 힐링 뷰 중 .hud-right opacity 0 에 함께 묻히는 동시접속 배지(#mpBadge · 멀티 표시 시)도 같은 규칙으로 Tab 순서·보조기술 트리에서 제외(ids 7개 · 새 함수·새 노드·새 리스너·저장 키 0) */
function syncHealHiddenHud(on){
  const ids = ['bGems', 'radarBtn', 'openMove', 'openMenu', 'bHeal', 'chatFab', 'mpBadge'];
  if(on){ const a = document.activeElement; if(a && ids.indexOf(a.id) >= 0){ const hx = $('healExit'); if(hx) hx.focus({preventScroll:true}); } }
  for(const id of ids){
    const e = $(id); if(!e) continue;
    if(on){ e.setAttribute('tabindex', '-1'); e.setAttribute('aria-hidden', 'true'); }
    else { e.removeAttribute('tabindex'); e.removeAttribute('aria-hidden'); }
  }
}
function toggleHealView(force){
  const on = (force == null) ? !G.healView : !!force;
  if(G.healView === on) return;
  G.healView = on;
  document.body.classList.toggle('heal', on);
  syncHealMoodChip(on);   // ♿ v144 — 힐링 뷰 진입/해제 시 무드 칩 Tab 순서·숨김 상태 동기화
  if(on) closeHudSheets();          // v29.1 — 힐링 뷰 진입 시 이동/메뉴 시트도 닫아 완전히 클린 화면
  if(on && G.call) dismissCall();   // v14.1 — 힐링 뷰 중에는 콜 카드가 클린 화면을 가리지 않도록
  if(on && G.sheetId === 'event') closeSheet();   // 🎭 v19 힐링 뷰 중에는 이벤트 카드도 숨긴다 (updateEvents도 정지)
  syncHealHiddenHud(on);   // ♿ v145 — 힐링 뷰 중 안 보이는 HUD 6컨트롤 Tab 순서·숨김 상태 동기화(시트 닫힘·포커스 복원 뒤)
  const bh = $('bHeal'); if(bh){ bh.classList.toggle('on', on); bh.setAttribute('aria-pressed', on ? 'true' : 'false'); }   // ♿ v142 — 힐링 뷰 토글 상태 aria-pressed 동기화
  S.set('healView', on);
  SR.Audio.sfx('tap');
  if(G.started) toast(on ? '🧘 <b>힐링 뷰 ON</b> · 화면을 비우고 서울 밤거리를 감상해요' : '🧘 힐링 뷰 OFF · HUD 복귀', on ? 'gold' : null, 1900);
}
/* ============ 📸 v15 동네 힐링 스팟 — 근처에 멈추면 ⚡ 기력 +15 & 힐링 엽서 한 줄 (스팟당 하루 1회 · localStorage) ============ */
function updateHealSpots(dt){
  if(!G.started || G.fading || G.mode === 'interior' || sheetOpen()){ G.healStopT = 0; G.healSpotNear = null; G.healDone = null; return; }
  if(!D.healSpots || !D.healSpots.length) return;
  const px = G.mode === 'drive' ? G.pos.x : (G.mode === 'foot' ? G.char.x : null);
  const pz = G.mode === 'drive' ? G.pos.z : (G.mode === 'foot' ? G.char.z : null);
  if(px == null) return;
  let near = null, best = 1e9;
  for(const h of D.healSpots){ const dd = U.dist(px, pz, h.x, h.z); if(dd <= h.r && dd < best){ best = dd; near = h; } }
  if(!near){ G.healSpotNear = null; G.healStopT = 0; G.healDone = null; return; }
  if(!G.healSpotNear || G.healSpotNear.id !== near.id){ G.healSpotNear = near; G.healStopT = 0; G.healDone = null; }
  const stopped = G.mode === 'foot' ? !G.charMoving : (Math.abs(G.speed) < 0.55 && (G.alt || 0) < 1.5);
  if(stopped) G.healStopT += dt; else G.healStopT = 0;
  if(G.healStopT >= 0.6 && G.healDone !== near.id){
    G.healDone = near.id; G.healStopT = 0;
    claimHealSpot(near);
  }
}
function claimHealSpot(h){
  const today = todayStr();
  if(!G.healPost || G.healPost.date !== today) G.healPost = {date: today, ids: {}, log: (G.healPost && G.healPost.log) || []};
  if(G.healPost.ids && G.healPost.ids[h.id]){
    toast('📮 오늘의 힐링 엽서 완료 · <b>' + h.name + '</b><br><small>여기서 잠시 쉬어가도 좋아요</small>', null, 1800);
    return;
  }
  if(!G.healPost.ids) G.healPost.ids = {};
  const gain = clamp(15, 0, Math.max(0, 100 - G.energy));
  G.energy = clamp(G.energy + 15, 0, 100);
  G.healPost.ids[h.id] = true;
  G.healPost.log = (G.healPost.log || []).concat([{date: today, id: h.id, name: h.name, line: h.line}]).slice(-40);
  S.set('healPost', G.healPost);
  saveProfile(); updateHUD();
  SR.Audio.sfx('ok'); haptic(20);
  toast((h.icon || '📸') + ' <b>힐링 엽서</b> · ' + h.name + '<br><small>“' + h.line + '” · ' + (gain > 0 ? '⚡ 기력 +' + Math.round(gain) : '⚡ 기력 가득') + '</small>', 'good', 3000);
}
function showZoneBanner(z, announce){
  if(!z) return;
  const el = $('zoneBanner');
  if(el){
    el.style.setProperty('--zc', z.color);
    el.innerHTML = '<span class="zb-ico">' + z.icon + '</span><span class="zb-tx"><b>' + z.name + '</b><i>' + z.tagline + '</i></span>';
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    clearTimeout(showZoneBanner._t);
    showZoneBanner._t = setTimeout(()=>el.classList.remove('show'), 2400);
  }
  if(announce){ toast(z.icon + ' <b>' + z.name + '</b> 진입 · ' + z.tagline, 'gold', 2000); SR.Audio.sfx('chime'); }
}
/* ⚡ 빠른 이동: 목적지 가장 가까운 도로 차선으로 순간이동 + 길 안내 시작 */
function quickGoto(id){
  const p = NAV_PLACE[id]; if(!p) return;
  if(!G.started || G.fading) return;
  if(G.mode === 'interior'){ toast('📍 건물 밖으로 나가면 빠른 이동을 쓸 수 있어요', null, 1900); return; }
  const q = navProject(p.x, p.z);
  const o = {x:q.x, z:q.z}; W.resolve(o, 0.7);
  const yaw = Math.atan2(p.x - o.x, p.z - o.z);
  G.speed = 0; G.alt = 0; G.vSpeed = 0;
  G.pos.x = o.x; G.pos.z = o.z; G.pos.yaw = yaw;
  if(G.mode === 'foot'){ G.char.x = o.x; G.char.z = o.z; G.char.yaw = yaw; }
  G.navTarget = id; S.set('navTarget', id);
  nav.key = ''; nav.calcT = 0;
  chase.init = false; orbit.yaw = 0;
  SR.Audio.sfx('warp');
  const z = D.zoneById[p.zone || D.zoneAt(p.x, p.z)];
  toast('⚡ 빠른 이동 · <b>' + p.name + '</b>' + (z ? ' · ' + z.icon + ' ' + z.name : ''), 'gold', 2000);
  saveProfile();
}

/* 📱 핸들 거치대 스마트폰 — 동적 CanvasTexture 실시간 라이더 네비 */
let phoneAcc = 0;
function fitTxt(x, txt, maxW, font){
  x.font = font;
  if(x.measureText(txt).width <= maxW) return txt;
  let t = txt;
  while(t.length > 2 && x.measureText(t + '…').width > maxW) t = t.slice(0, -1);
  return t + '…';
}
function initPhoneNavi(){
  const P = SR.phoneScreen();
  P.draw = function(){
    const x = P.ctx, CW = 256, CH = 448;
    const d = G.delivery;
    const tg = (nav.target && nav.target.name) ? nav.target : navTarget();
    const gd = navGuide();
    P._dbg = {gd:gd, remain:nav.remain, mode:G.mode, speed:G.speed};
    let accent = '#4da3ff', modeTag = '길 안내';
    if(d){
      if(d.stage === 'pickup'){ accent = '#ffd166'; modeTag = '🚚 픽업 가는 중'; }
      else { accent = d.cake ? '#ff7eb6' : '#5ee6a8'; modeTag = d.cake ? '🎂 케이크 배달' : '🚚 배달 가는 중'; }
    } else if(tg.kind === 'portal'){ accent = '#4da3ff'; }
    else accent = tg.color || '#4da3ff';
    x.textBaseline = 'middle';
    // 배경
    x.fillStyle = '#08101f'; x.fillRect(0, 0, CW, CH);
    // ---- 상단 상태바 ----
    x.fillStyle = '#0b1730'; x.fillRect(0, 0, CW, 26);
    const tm = Math.floor(G.timeMin) % 1440;
    x.fillStyle = '#dff2ff'; x.font = '700 15px "Barlow Condensed", Pretendard, sans-serif'; x.textAlign = 'left';
    x.fillText(String(Math.floor(tm/60)).padStart(2,'0') + ':' + String(tm%60).padStart(2,'0'), 12, 14);
    x.textAlign = 'center'; x.fillStyle = '#5ce1e6'; x.font = '800 13px Pretendard, sans-serif';
    x.fillText('SR NAVI', CW/2, 14);
    x.strokeStyle = '#8fb6e6'; x.lineWidth = 1.5; x.strokeRect(CW-38, 8, 24, 11); x.fillStyle = '#8fb6e6'; x.fillRect(CW-14, 11, 2.5, 5);
    x.fillStyle = '#5ee6a8'; x.fillRect(CW-36, 10, 15, 7);
    // ---- 회전 안내 배너 ----
    x.fillStyle = '#12213d'; x.fillRect(0, 26, CW, 70);
    x.fillStyle = accent; x.fillRect(0, 26, 6, 70);
    x.textAlign = 'left'; x.fillStyle = accent; x.font = '800 15px Pretendard, sans-serif'; x.fillText(modeTag, 16, 42);
    x.fillStyle = '#ffffff'; x.font = '900 34px Pretendard, "Apple SD Gothic Neo", sans-serif';
    x.fillText(fitTxt(x, gd.turnTxt, 150, '900 34px Pretendard, sans-serif'), 16, 74);
    x.textAlign = 'right'; x.fillStyle = accent; x.font = '900 32px "Barlow Condensed", Pretendard, sans-serif';
    x.fillText(gd.turnDist + 'm', CW - 12, 70);
    // ---- 남은 거리 / 속도 줄 ----
    x.fillStyle = '#0e1c36'; x.fillRect(0, 96, CW, 28);
    x.textAlign = 'left'; x.fillStyle = '#cfe6ff'; x.font = '700 14px Pretendard, sans-serif';
    const spd = Math.abs(G.speed);
    const etaSec = spd > 2 ? (nav.remain || 0) / spd : 0;
    x.fillText('남은 거리 ' + Math.round(nav.remain || 0) + 'm' + (etaSec > 0 ? ' · 약 ' + Math.max(1, Math.round(etaSec)) + '초' : ''), 12, 111);
    x.textAlign = 'right'; x.fillStyle = accent; x.font = '800 14px Pretendard, sans-serif';
    if(d && d.cake && d.stage === 'drop' && d.deadline != null) x.fillText('⏱ ' + U.mmss(d.deadline - nowT), CW - 12, 111);
    else x.fillText('🛵 ' + Math.round(spd * 3.6) + ' km/h', CW - 12, 111);
    // ---- 지도 영역 ----
    const mx = 0, my = 124, mw = CW, mh = 250;
    x.save(); x.beginPath(); x.rect(mx, my, mw, mh); x.clip();
    try{
    x.fillStyle = '#0c1830'; x.fillRect(mx, my, mw, mh);
    const px = (G.mode === 'drive' ? G.pos.x : (G.mode === 'foot' ? G.char.x : (G.lastPortal ? G.lastPortal.x : 0)));
    const pz = (G.mode === 'drive' ? G.pos.z : (G.mode === 'foot' ? G.char.z : (G.lastPortal ? G.lastPortal.z : 0)));
    const cx = mx + mw/2, cy = my + mh/2, S = 2.05;
    const SX = X => cx + (X - px) * S, SZ = Z => cy + (Z - pz) * S;
    // 구역 색 띠 (v22 — 10구역 radar 사각형 순회)
    for(const z of D.zones) for(const r of (z.radar || [])){ x.fillStyle = z.color + '12'; x.fillRect(SX(r[0]), SZ(r[1]), (r[2]-r[0])*S, (r[3]-r[1])*S); }
    // 건물 (콜라이더)
    x.fillStyle = 'rgba(120,150,230,0.16)';
    for(const c of W.colliders){
      const w = (c.x2 - c.x1) * S, h = (c.z2 - c.z1) * S;
      const X = SX(c.x1), Z = SZ(c.z1);
      if(X > mx - w && X < mx + mw && Z > my - h && Z < my + mh) x.fillRect(X, Z, w, h);
    }
    // 도로
    x.fillStyle = '#22355f';
    for(const r of D.roads){
      x.fillRect(SX(r) - 6*S, my, 12*S, mh);
      x.fillRect(mx, SZ(r) - 6*S, mw, 12*S);
    }
    // 경로선
    if(nav.path.length > 1){
      x.lineJoin = 'round'; x.lineCap = 'round';
      x.beginPath();
      for(let i=0;i<nav.path.length;i++){ const X = SX(nav.path[i].x), Z = SZ(nav.path[i].z); if(i===0) x.moveTo(X,Z); else x.lineTo(X,Z); }
      x.strokeStyle = accent; x.globalAlpha = 0.35; x.lineWidth = 13; x.stroke();
      x.globalAlpha = 1; x.lineWidth = 6; x.stroke();
      x.strokeStyle = 'rgba(255,255,255,0.85)'; x.lineWidth = 2; x.setLineDash([7,8]); x.lineDashOffset = -(nowT*30)%15; x.stroke(); x.setLineDash([]);
      x.globalAlpha = 1;
    }
    // 핀
    const pin = (X, Z, color, ico)=>{
      const a = SX(X), b = SZ(Z);
      if(a < mx-14 || a > mx+mw+14 || b < my-14 || b > my+mh+14) return;
      x.fillStyle = color; x.beginPath(); x.arc(a, b - 14, 11, 0, Math.PI*2); x.fill();
      x.beginPath(); x.moveTo(a - 7, b - 7); x.lineTo(a, b + 3); x.lineTo(a + 7, b - 7); x.closePath(); x.fill();
      x.fillStyle = '#0a1020'; x.font = '13px "Apple Color Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.fillText(ico || '📍', a, b - 14);
      x.strokeStyle = color; x.lineWidth = 2; x.beginPath(); x.arc(a, b, 5 + Math.sin(nowT*6)*2, 0, Math.PI*2); x.stroke();
    };
    if(d){
      pin(d.store.x, d.store.z, '#ffd166', d.store.icon || '🏪');
      pin(d.drop.x, d.drop.z, d.cake ? '#ff7eb6' : '#5ee6a8', d.drop.icon || '📍');
    } else {
      pin(tg.x, tg.z, tg.color || '#4da3ff', tg.icon || '📍');
    }
    // 내 위치 화살표 (지도 중심)
    x.save(); x.translate(cx, cy); x.rotate(Math.PI - (G.mode === 'drive' ? G.pos.yaw : (G.mode === 'foot' ? G.char.yaw : 0)));
    x.shadowColor = accent; x.shadowBlur = 10;
    x.fillStyle = '#ffffff'; x.strokeStyle = accent; x.lineWidth = 2.5;
    x.beginPath(); x.moveTo(0,-12); x.lineTo(9,10); x.lineTo(0,5.5); x.lineTo(-9,10); x.closePath(); x.fill(); x.stroke();
    x.restore();
    // N 표시 + 구역명
    x.fillStyle = 'rgba(8,16,32,0.8)'; x.beginPath(); x.arc(22, my+20, 11, 0, Math.PI*2); x.fill();
    x.fillStyle = '#bfe9ff'; x.font = '800 13px "Barlow Condensed", sans-serif'; x.textAlign = 'center'; x.fillText('N', 22, my+20);
    const zobj = D.zoneById[D.zoneAt(px, pz)];
    if(zobj){ x.textAlign = 'left'; x.fillStyle = 'rgba(8,16,32,0.78)'; T.roundRect(x, mx+8, my+mh-32, 132, 24, 11); x.fill(); x.fillStyle = zobj.color; x.font = '800 14px Pretendard, sans-serif'; x.fillText(zobj.icon + ' ' + zobj.name, mx+18, my+mh-20); }
    } finally { x.restore(); }
    // ---- 하단 카드 ----
    x.fillStyle = '#0b1830'; x.fillRect(0, 374, CW, 74);
    x.fillStyle = accent; x.fillRect(0, 374, CW, 3);
    x.textAlign = 'left';
    if(d){
      const line1 = d.stage === 'pickup' ? '🏪 픽업 → ' + d.store.name : '📦 배달 → ' + d.drop.name;
      x.fillStyle = '#ffffff'; x.fillText(fitTxt(x, line1, 232, '900 18px Pretendard, "Apple SD Gothic Neo", sans-serif'), 12, 396);
      x.fillStyle = accent;
      const line2 = d.stage === 'pickup' ? '배달지: ' + d.drop.name + ' (' + Math.round(U.dist(d.store.x, d.store.z, d.drop.x, d.drop.z)) + 'm)' : '픽업 완료 · ' + Math.round(d.dist) + 'm 배달 · ' + U.won(callPayBreakdown(d.dist, d.cake, d.late, d.store && d.store.zone).subtotal);
      x.fillText(fitTxt(x, line2, 232, '700 15px Pretendard, sans-serif'), 12, 422);
      x.fillStyle = '#7fa8d8'; x.fillText('서울 배달 라이더 · 배달 콜 진행 중', 12, 441);
    } else {
      x.fillStyle = '#ffffff'; x.fillText(fitTxt(x, '📍 ' + (tg.name || '목적지'), 232, '900 18px Pretendard, "Apple SD Gothic Neo", sans-serif'), 12, 396);
      x.fillStyle = accent; x.fillText('자유주행 · 남은 거리 ' + Math.round(nav.remain || 0) + 'm', 12, 422);
      x.fillStyle = '#7fa8d8'; x.fillText(G.trial ? '🏁 무료 시승 중 · ' + (G.trial.name || '') : (G.navTarget ? '길 안내 중' : '서울 10구역 자유주행'), 12, 441);
    }
    P.tex.needsUpdate = true;
  };
  initPhoneNavi._init = true;
}
function updatePhoneNavi(dt){
  const P = SR.Phone; if(!P || !P.draw) return;
  phoneAcc += dt;
  if(phoneAcc < 0.16) return;
  phoneAcc = 0;
  if(G.mode === 'interior') return;
  P.draw();
}
initPhoneNavi();

/* ============ 메인 루프 ============ */
let nowT = 0, lastT = 0, hudAcc = 0, radarAcc = 0, simT = 0;   // v87 — simT: 게임 시뮬레이션 시간(dt 상한 0.08 적용 누적 · QA 실측용)
let titleA = 0.55;

function frame(ms){
  requestAnimationFrame(frame);
  const t = ms / 1000;
  let dt = Math.min(0.08, Math.max(0.001, t - lastT));
  lastT = t; nowT = t; simT += dt;

  // 🎵 BGM: 도시 주행 = 로파이 시티팝 / 오락실 미니게임 = 칩튠 (타이틀은 끔)
  // v43 — SR.Avatar3D 리깅 아바타 AnimationMixer 단일 틱 (보이는 인스턴스만 · dt 0.05 상한)
  if(SR.Avatar3D && SR.Avatar3D.tick) SR.Avatar3D.tick(dt);
  const mgOpen = !!(window.SR && SR.MG && SR.MG.isOpen && SR.MG.isOpen());
  SR.Audio.setBgm(G.mode === 'title' ? 'none' : (mgOpen ? 'arcade' : 'city'));

  // 👗 v42 — 실시간 3D 라이브 피팅룸 무대 (게임 일시정지 · 왼쪽 44% 실시간 3D 아바타 · 드래그 360° 회전)
  if(fitS.active){ fitStageFrame(dt, t); return; }

  // 타이틀 화면
  if(G.mode === 'title'){
    renderer.toneMappingExposure = W.exposure ? W.exposure() : 1.02;
    const sway = Math.sin(t*0.13)*2.4;
    titleCam.position.set(-20 + sway, 12.2 + Math.sin(t*0.3)*0.6, 35.5 + Math.sin(t*0.07)*1.8);
    titleCam.lookAt(-20 + sway*0.5, 9.6, 12);
    if(SR.MP && SR.MP.update) SR.MP.update(dt, t);
    W.update(dt, t, titleCam.position);
    renderer.render(worldScene, titleCam);
    return;
  }

  // 경제/시간
  if(!G.fading){
    G.timeMin += dt * D.timeScale; if(G.timeMin >= 1440){ G.timeMin -= 1440; G.day++; settleLedgerDay(G.day); }
    let hDecay = 0.07, eDecay = 0.045;
    if(G.life && G.life.mental <= D.life.lowMental) eDecay += D.life.lowDecayAdd;   // 🎭 v19 멘탈 바닥 — 기력 소모 ↑
    if(G.buffs.cine > 0) eDecay *= 0.5;
    if(G.buffs.meal > 0){ hDecay *= 0.5; eDecay *= 0.5; }
    if(G.buffs.date > 0) eDecay *= 0.8;   // 💖 v31 설렘 버프 5분 — 이동 중 기력 소모 −20%
    if(G.mode === 'drive' && Math.abs(G.speed) > 12) eDecay += 0.02;
    if(G.hunger <= 0) eDecay += 0.05;
    /* v47 — 🏃 달리기 피로: Running 상태(도보·실내 전력질주)에서만 기력 소모 · 설렘(−20%)·포만감·영화 버프 정합 */
    let runDrain = 0;
    if(G.charSprint && !G.sprintLock && (G.mode === 'foot' || G.mode === 'interior')){
      runDrain = D.stamina.drain;
      if(G.buffs.date > 0) runDrain *= D.stamina.dateMul;   // 💖 v31 설렘 버프 −20%
      if(G.buffs.meal > 0) runDrain *= D.stamina.mealMul;   // 🍜 포만감 버프 — 기력 소모↓
      if(G.buffs.cine > 0) runDrain *= D.stamina.cineMul;   // 🍿 영화 버프 — 기력 소모 절반
      eDecay += runDrain;
    }
    G.hunger = clamp(G.hunger - hDecay*dt, 0, 100);
    G.energy = clamp(G.energy - eDecay*dt, 0, 100);
    /* v47 — 히스테리시스: 기력 ≤ exhaustAt → 강제 Walking + 숨참 잠금 · 잠금 중 걷기/휴식 회복 → recoverAt↑ 해제(깜빡임 0) */
    if(runDrain > 0 && G.energy <= D.stamina.exhaustAt) engageSprintLock();
    if(G.sprintLock){
      if(G.energy < D.stamina.recoverAt){
        const resting = !(G.charMoving && (G.mode === 'foot' || G.mode === 'interior'));
        G.energy = clamp(G.energy + (resting ? D.stamina.restIdle : D.stamina.restWalk) * dt, 0, 100);
      }
      if(G.energy >= D.stamina.recoverAt) releaseSprintLock();
    }
    if(G.buffs.cine > 0) G.buffs.cine = Math.max(0, G.buffs.cine - dt);
    if(G.buffs.rest > 0) G.buffs.rest = Math.max(0, G.buffs.rest - dt);
    if(G.buffs.meal > 0) G.buffs.meal = Math.max(0, G.buffs.meal - dt);
    if(G.buffs.date > 0) G.buffs.date = Math.max(0, G.buffs.date - dt);
  }
  // 주식 틱 — v82: 2초 → 10초 주기(초단위 급등락 제거 · data.js stocks2.tickSec)
  const stockTickSec = Math.max(2, Number(D.stocks2.tickSec) || 10);
  G.stockTick += dt;
  if(G.stockTick >= stockTickSec){ G.stockTick -= stockTickSec; tickStocks(); }

  // 🎭 v19 현실 세태 랜덤 이벤트 — 시간이 되면 선택 카드 (배달·콜·시트·실내·힐링 뷰 중엔 멈춤)
  updateEvents(dt);
  updateUpkeepWarn();   // ⛽🔧 v20 연료 부족 · 정비 상태 경고 (1회씩)

  // 콜 생성 / 타이머
  if(G.started && !G.fading){
    if(G.call){
      if(!sheetOpen()) G.call.t += dt;
      $('callTimer').style.transform = 'scaleX(' + clamp(1 - G.call.t / G.call.life, 0, 1) + ')';
      syncCallSec();   // ⏳ v152 — 남은 수락 시간 숫자(1초 단위 변경 시에만 DOM 갱신)
      if(G.call.t >= G.call.life) dismissCall();
    } else if(!G.delivery && G.mode !== 'interior' && !sheetOpen() && !G.healView && !rcTouchPause){   // 🧾 v154 — 영수증 터치 일시정지 중에는 콜 타이머도 멈춤
      G.callTimer -= dt;
      if(G.callTimer <= 0 && !(G.receipt && G.receiptTimer > 0)) makeCall();   // 🧾 v154 — 영수증이 열려 있으면 닫힌 뒤 새 콜
    }
  }
  const adBusy = !!(SR.Ads && SR.Ads.isBusy && SR.Ads.isBusy());
  if(!adBusy && G.receiptTimer > 0 && !rcReading()){ G.receiptTimer -= dt; if(G.receiptTimer <= 0){ hideReceipt(); } }   // 🧾 v153 — 읽는 중(호버/키보드 포커스)에는 남은 시간 정지
  if(G.receiptTimer > 0) syncReceiptSec();   // 🧾 v153 — 제목 남은 초/읽는 중 표시(변경 시에만 DOM 쓰기)
  // 무료 시승 타이머 (광고 시청 중에는 잠시 멈춤 · 종료 시 📺 광고 +20초 연장 배너)
  if(G.started && !G.fading && G.trial && !adBusy && !G.trial.ended){
    G.trial.t -= dt;
    if(G.trial.t <= 0){
      G.trial.t = 0; G.trial.ended = true;
      renderTrialBar(); updateHUD();
      SR.Audio.sfx('bell');
      toast('⏰ <b>무료 시승 시간 종료!</b> 📺 광고 보고 +20초 연장하거나 구매해 보세요', 'gold', 3400);
    }
  }

  // 💘 v31 로테이션 소개팅 — 열려 있는 동안은 전용 3D 카페 씬만 렌더(도시 업데이트·렌더 정지 · HUD 갱신은 계속)
  if(SR.Dating && SR.Dating.isOpen && SR.Dating.isOpen()){
    SR.Dating.update(dt, t);
    SR.Dating.render(dt, t);
    if(SR.MP && SR.MP.update) SR.MP.update(dt, t);
    hudAcc += dt;
    if(hudAcc > 0.12){ hudAcc = 0; updateHUD(); }
    return;
  }

  // 모드별 업데이트
  if(G.mode === 'drive') updateDrive(dt, t);
  else if(G.mode === 'foot') updateFoot(dt, t);
  else if(G.mode === 'interior') updateInterior(dt, t);
  navUpdate(dt, t);

  // 🗺️ 구역 추적: 진입 시 네온 배지 + 배너 + 구역 앰비언스 전환
  if(G.started && !G.fading){
    let zx = 0, zz = 0;
    if(G.mode === 'drive'){ zx = G.pos.x; zz = G.pos.z; }
    else if(G.mode === 'foot'){ zx = G.char.x; zz = G.char.z; }
    else if(G.lastPortal){ zx = G.lastPortal.x; zz = G.lastPortal.z; }
    const zid = G.mode === 'interior' ? (G.zone || 'myeongdong') : D.zoneAt(zx, zz);
    if(zid !== G.zone){
      const prev = G.zone;
      G.zone = zid;
      showZoneBanner(D.zoneById[zid], prev != null);
    }
    SR.Audio.setAmbience(G.mode === 'interior' ? 'interior' : G.zone);
    updatePhoneNavi(dt);
    // 📸 v15 힐링 스팟: 스팟 근처에서 멈추면 ⚡ 기력 +15 · 힐링 엽서 한 줄 (하루 1회/스팟 · 설정 시트·실내에서는 동작 안 함)
    if(G.mode !== 'interior' && !sheetOpen()) updateHealSpots(dt);
  }
  // 🌐 실시간 멀티플레이(동시접속): 다른 라이더 3D 아바타·닉네임 라벨 보간 갱신
  if(SR.MP && SR.MP.update) SR.MP.update(dt, t);

  if(G.mode !== 'interior'){
    updateDelivery(dt, t);
    W.update(dt, t, cam.position);
    renderer.toneMappingExposure = W.exposure ? W.exposure() : 1.02;
    if(SR.debug && SR.debug._photoCam){ const pc = SR.debug._photoCam; cam.position.set(pc.p[0], pc.p[1], pc.p[2]); cam.lookAt(pc.t[0], pc.t[1], pc.t[2]); cam.fov = pc.fov || 40; cam.updateProjectionMatrix(); }   // v52 QA 전용 포토 카메라(기본 null · 게임 동작 영향 0)
    renderer.render(worldScene, cam);
  } else {
    renderer.toneMappingExposure = G.filmOn ? 1.05 : 0.98;
    renderer.render(I.active.scene, camInt);
  }

  // HUD 갱신 (8Hz)
  hudAcc += dt;
  if(hudAcc > 0.12){ hudAcc = 0; updateHUD(); }
  updateSpeedo();   // v13 — 속도계는 매 프레임 부드럽게
  radarAcc += dt;
  if(radarAcc > 0.1){ radarAcc = 0; drawRadar(); }
}

/* ============ 부팅 ============ */
function boot(){
  loadState();
  try{ wrEnsureWeek(); }catch(e){}   // 🏆 v83 주간 배달 랭킹 — 부팅 시 KST ISO 주 롤오버 점검
  refreshLooks();
  applyAudioSettings();
  // 🌙 v14 힐링 무드 · 🧘 힐링 뷰 복원
  if(W.setMood) W.setMood(G.settings.mood);
  if(SR.Audio && SR.Audio.setMood) SR.Audio.setMood(G.settings.mood);
  document.body.classList.toggle('heal', !!G.healView);
  syncHealMoodChip(!!G.healView);   // ♿ v144 — 저장된 힐링 뷰 복원 시에도 무드 칩 Tab 순서·숨김 상태 동기화
  syncHealHiddenHud(!!G.healView);   // ♿ v145 — 저장된 힐링 뷰 복원 시에도 숨김 HUD 6컨트롤 Tab 순서·숨김 상태 동기화
  if($('bHeal')){ $('bHeal').classList.toggle('on', !!G.healView); $('bHeal').setAttribute('aria-pressed', G.healView ? 'true' : 'false'); }   // ♿ v142 — 복원된 힐링 뷰 상태 aria-pressed 동기화
  if(W.setQuality) W.setQuality(G.settings.quality);
  try{ renderer.setPixelRatio(G.settings.quality === 'saver' ? 1 : Math.min(window.devicePixelRatio || 1, 1.5)); }catch(e){}
  setupInput();
  setupUI();
  // 🔔 설정이 켜져 있으면 로컬 알림(출석·보상) 재예약, 꺼져 있으면 남은 예약 정리 (네이티브 전용 · 웹은 무동작)
  try{ if(SR.Native && SR.Native.alerts && SR.Native.alerts.sync) SR.Native.alerts.sync(); }catch(e){}
  onResize();
  // 초기 위치
  syncVehicleVisual();
  charG.visible = false;
  $('loading').style.display = 'none';
  updateHUD();
  try{ updateWeeklyRankBadge(); }catch(e){}   // v84 — 부팅 시 지난주 미수령 보상 배지 반영(롤오버 직후 포함)
  try{ if(SR.Phone && SR.Phone.draw) SR.Phone.draw(); }catch(e){}
  // 🎮 미니게임(오락실) 보상·차감 연동 API
  SR.GameAPI = {
    charge(price){
      if(G.cash < price) return false;
      G.cash -= price; G.stats.arcadeSpent = (G.stats.arcadeSpent || 0) + price;
      questEvent('arcade');
      saveProfile(); updateHUD(); return true;
    },
    grant(amount){
      if(!amount) return;
      G.cash += amount; G.stats.arcadeWon = (G.stats.arcadeWon || 0) + amount;
      saveProfile(); updateHUD();
    },
    grantCosmetic(id){ if(id && D.cosmetics.some(c=>c.id===id) && !G.cosmetics.includes(id)) G.cosmetics.push(id); saveProfile(); },
    equipCosmetic(id){ G.cosmetic = (id && G.cosmetics.includes(id)) ? id : null; refreshLooks(); saveProfile(); updateHUD(); },
    grantFurniture(id){ if(id && D.furniture.some(f=>f.id===id) && !G.furniture.includes(id)){ G.furniture.push(id); if(!Array.isArray(G.furnPlaced)) G.furnPlaced = G.furniture.slice(0, -1); G.furnPlaced.push(id); } saveProfile(); if(I.refreshFurniture) I.refreshFurniture(); },
    toast:toast, sfx(n){ SR.Audio.sfx(n); }, cash(){ return G.cash; },
    save(){ saveProfile(); }, refreshLooks:refreshLooks
  };
  requestAnimationFrame(ms=>{ lastT = ms/1000; frame(ms); });
  // 디버그/테스트 훅
  SR.debug = {G:G, I:I, W:W, gems:GEMS_API, worldScene:worldScene, openStocks:openStocks, openElevator:openElevator, openHomes:openHomes, enterPortal:enterPortal, exitInterior:exitInterior,
    openInventory:openInventory, openGemShop:openGemShop, chargeGemTest:chargeGemTest, invGoto:invGoto, wearOutfitInv:wearOutfitInv, unequipOutfitInv:unequipOutfitInv, toggleFurniturePlace:toggleFurniturePlace, quickDeptFloor:quickDeptFloor, closeSheet:closeSheet, openSheet:openSheet, toast:toast, groundY:groundY, vehKind:vehKind, applyActiveVehLook:applyActiveVehLook, saveProfile:saveProfile,
    goFloor:goFloor, enterHome:enterHome, dismount:dismount, mountIfNear:mountIfNear, makeCall:makeCall, acceptCall:acceptCall, completeDelivery:completeDelivery, updateDelivery:updateDelivery, dismissCall:dismissCall,
    buyOrWearOutfit:buyOrWearOutfit, tryOnOutfit:tryOnOutfit, buyOutfit:buyOutfit, clearTryOn:clearTryOn, toggleCosmetic:toggleCosmetic,
    openDealer:openDealer, buyVehicle:buyVehicle, setVehicle:setVehicle, startTrial:startTrial, endTrial:endTrial, activeVehId:activeVehId, VROOT:VROOT, surfY:surfY,
    buyHome:buyHome, upgradeSpeed:upgradeSpeed, upgradeBox:upgradeBox, startFilm:startFilm,
    loanRateNow:loanRateNow, homeStageCost:homeStageCost, syncHomes:syncHomes, housingRefundAmount:housingRefundAmount, housingRefund:housingRefund, housingMoveIn:housingMoveIn,
    netWorthParts:netWorthParts, netWorth:netWorth, checkMilestones:checkMilestones, housingDailyFor:housingDailyFor, housingBreakdownText:housingBreakdownText, homeCard:homeCard,
    restAtHome:restAtHome, tradeStock:tradeStock, showDock:showDock, renderStocks:renderStocks, enterInteriorCommon:enterInteriorCommon, quickEnter:quickEnter,
    stockFee:stockFee, stockTax:stockTax, stockMent:stockMent, newsById:newsById, newsFx:newsFx, newsBias:newsBias, spawnNews:spawnNews, updateMarketTicks:updateMarketTicks, tickStocks:tickStocks, getQty:getQty,
    // v82 — QA 훅: 주식 단타 잠금·속보 선반영 · 신호위반 규칙 · 정지선 판정
    applyNewsFrontLoad:applyNewsFrontLoad, stockLockLeft:stockLockLeft, sigViolation:sigViolation, nearestSigAhead:nearestSigAhead, redLightViolation:redLightViolation,
    // 🏆 v83 — QA 훅: 주간 배달 랭킹 (ISO 주 · 실시간 병합 · 지난주 확정 보상)
    weeklyRank:SR.WeekRank, weeklyRankOpen:openWeeklyRank, weeklyRankClaim:wrClaimLastReward, weeklyRankOnPeer:wrOnPeer, weeklyRankOnDelivery:wrOnDelivery,
    weeklyRankRows:wrRows, weeklyRankSheetHtml:wrSheetHtml, weeklyRankEnsureWeek:wrEnsureWeek, weeklyRankIsoWeek:wrIsoWeek, weeklyRankWeekInfo:wrWeekInfo,
    weeklyRankState:()=>wrState(), weeklyRankMyEntry:wrMyEntry,
    weeklyRankHasUnclaimed:wrHasUnclaimed, weeklyRankUnclaimed:wrUnclaimedInfo, weeklyRankBadge:updateWeeklyRankBadge,
    quickArcade:quickArcade, quickHome:quickHome, openMyHome:openMyHome, setFaceView:setFaceView, toggleFaceView:()=>setFaceView(), setHomeId:setHomeId, orbit:orbit, icam:icam, chase:chase, input:input,
    // v79 — QA 훅: 현재 실내의 NPC 분리·가구 충돌체 조회
    npcSep:(x,z,r,prev)=>I.active ? I.npcSep(I.active, x, z, r, prev) : null, furnCols:()=>I.active ? (I.active.furCols || []) : [],
    cam:cam, camInt:camInt, titleCam:titleCam, renderer:renderer, saveAll:saveAll, nav:nav, navUpdate:navUpdate, toggleNav:toggleNav, navPath:navPath,
    // v85 — QA 훅: 3D 바닥 길안내(리본·셰브론·비콘) 객체와 튜닝 상수
    navGroup:navGroup, navChevrons:navChevrons, navRibbon:navRibbon, navRibbonGlow:navRibbonGlow, navRibbonCore:navRibbonCore,
    navBeacon:navBeacon, navBeam:navBeam, navRing:navRing, navRing2:navRing2, navTex:navTex,
    navTune:{max:NAV_MAX, lineMax:NAV_LINE_MAX, flow:NAV_FLOW_SPEED, spacing:NAV_SPACING, arriveR:NAV_ARRIVE_R},
    // v86 — QA 훅: 신호등 남은 시간 칩(전방 신호 교차로 탐색 · 남은 시간 · 칩 상태)
    sigAheadInfo:sigAheadInfo, sigRemain:(ix,iz,axis,t)=>W.sigRemain(ix,iz,axis,t), sigChipRange:SIG_CHIP_RANGE, updateSigChip:updateSigChip, sigWarnState:sigWarnState,
    // 🛡️ v89 — QA 훅: 안전운전 연속 보너스(무위반 연속 배달 · 3/5/10연속 단계 · 신호위반 초기화)
    safeStreakNow:safeStreakNow, safeBestNow:safeBestNow, safeStreakBonus:safeStreakBonus, safeStreakNext:safeStreakNext, safeStreakNextText:safeStreakNextText, safeTier:SAFE_TIER,
    safeBestNextTarget:safeBestNextTarget, safeBestTargetText:safeBestTargetText,   // 🏆 v91 — 최고 기록 다음 보너스 목표 훅
    safeRecordPopNow:safeRecordPopNow, safeRecordPopReset:()=>{ safeRecordPopN = 0; safeRecordPopDone = false; },   // 🏆 v92 — 신기록 축하 연출 상태 훅(메모리 전용)
    lastSafeSfx:()=>safeSfxLast, safeSfxReset:()=>{ safeSfxLast = null; }, safeProgInfo:safeProgInfo, playSafeChime:playSafeChime,   // 🔔 v93 — 안전운전 사운드/햅틱·진행 바 QA 훅(메모리 전용)
    // v87 — QA 훅: 소프트 핸들링(조향 곡선·중앙 복귀 감쇠·약한 방향 보정)
    softSteerCurve:softSteerCurve, softAssist:softAssistCalc, softRoadInfo:softRoadInfo, softTune:SOFT_TUNE,
    softState:()=>({ on:!!G.settings.softSteer, steerSm:+(Number(G.steerSm)||0).toFixed(4), t:+nowT.toFixed(4), simT:+simT.toFixed(4),
      mode:softLast.mode, w:+softLast.w.toFixed(3), diff:+(softLast.diff||0).toFixed(4), targetYaw:softLast.targetYaw, rate:+(softLast.rate||0).toFixed(4), dyaw:+(softLast.dyaw||0).toFixed(5) }),
    openLook:openLook, openTryOn:openTryOn, openNavSheet:openNavSheet, openInfo:openInfo, openOrderSheet:openOrderSheet,
    startDining:startDining, standUp:standUp, buySnack:buySnack, openStocksSheet:openStocks, drawRadar:drawRadar, navGuide:navGuide,
    quickGoto:quickGoto, toggleHandleView:toggleHandleView, showZoneBanner:showZoneBanner, callPayBreakdown:callPayBreakdown,
    setMood:setMood, cycleMood:cycleMood, toggleHealView:toggleHealView,
    openLedger:openLedger, settleLedgerDay:settleLedgerDay, ledgerTotals:ledgerTotals, ledgerAddFood:ledgerAddFood, ledgerAddKm:ledgerAddKm, ledgerBlankToday:ledgerBlankToday,
    refreshLedgerKpi:refreshLedgerKpi, ledgerKpiInfo:ledgerKpiInfo, ledgerDeltaInfo:ledgerDeltaInfo, ledgerSafeInfo:ledgerSafeInfo,   // 🔄 v104 — 실시간 KPI 갱신·단일 계산 헬퍼 QA 훅
    refreshLedgerUpkeep:refreshLedgerUpkeep, ledgerPrepaidInfo:ledgerPrepaidInfo, ledgerPrepaidHtml:ledgerPrepaidHtml, ledgerNwPartsText:ledgerNwPartsText, ledgerMsInfo:ledgerMsInfo,   // ⛽🔧 v107 — 주유·정비 in-place 갱신·선불/순자산 헬퍼 QA 훅
    refreshLedgerDetail:refreshLedgerDetail, ledgerSheetHtml:ledgerSheetHtml, ledgerNodeKey:ledgerNodeKey,   // 🧾 v108 — 영수증 상세 in-place 동기화·단일 빌더·키 QA 훅
    sheetFocusables:sheetFocusables, sheetFocusIn:sheetFocusIn, sheetFocusTrap:sheetFocusTrap, sheetFocusRestore:sheetFocusRestore, sheetReturnFocus:()=>sheetReturnFocus,   // ♿ v140 — #sheet 공용 포커스 진입/트랩/복원 헬퍼 QA 훅
    dialogFocusables:dialogFocusables, hudSheetRoot:hudSheetRoot, hudSheetFocusIn:hudSheetFocusIn, hudSheetFocusTrap:hudSheetFocusTrap, hudSheetFocusRestore:hudSheetFocusRestore,   // ♿ v141 — ☰ 메뉴·🗺️ 이동 시트 포커스 관리 헬퍼 QA 훅
    privacyOpen:privacyOpen, privacyFocusables:privacyFocusables, privacyFocusIn:privacyFocusIn, privacyFocusTrap:privacyFocusTrap, privacyFocusRestore:privacyFocusRestore, privacyReturnFocus:()=>privacyReturnFocus,   // ♿ v150 — 개인정보처리방침 모달 포커스 관리 헬퍼 QA 훅
    ledgerFocusables:sheetFocusables, ledgerFocusIn:sheetFocusIn, ledgerFocusTrap:sheetFocusTrap, ledgerFocusRestore:sheetFocusRestore, ledgerReturnFocus:()=>sheetReturnFocus,   // ♿ v139 이름 호환 별칭
    ledgerBarTitle:ledgerBarTitle,   // 📅 v109 — 최근 7일 막대 title/aria-label 비용 요약 헬퍼 QA 훅
    ledgerBarHpx:ledgerBarHpx,   // 📈 v119 — 막대·일평균 점선 공용 64px 스케일 함수 QA 훅
    ledgerPerDelInfo:ledgerPerDelInfo, ledgerPerDelHtml:ledgerPerDelHtml, ledgerPerDelSubHtml:ledgerPerDelSubHtml, ledgerPerDelSync:ledgerPerDelSync, ledgerWeekPerDelInfo:ledgerWeekPerDelInfo, ledgerBarDotInfo:ledgerBarDotInfo, ledgerCntFmt:ledgerCntFmt, ledgerBarPerAria:ledgerBarPerAria, ledgerPerDelSparkInfo:ledgerPerDelSparkInfo, ledgerPerDelSparkHtml:ledgerPerDelSparkHtml, ledgerPrevWeekPerDelInfo:ledgerPrevWeekPerDelInfo, ledgerPrevWeekPerDelHtml:ledgerPrevWeekPerDelHtml,   // 🛵 v123~v126 · 📈 v131 · 📈 v137 직전 주 대비 증감 헬퍼 QA 훅 — 오늘 건당 실수령·건당 단가·배달 0건 비용(벌금·사고·주유·정비) 경고·주간 건당 평균·막대 도트·주간 건당 실수령 스파크라인 헬퍼 QA 훅
    ledgerBarDetailInfo:ledgerBarDetailInfo, ledgerBarSelect:ledgerBarSelect, ledgerBarSel:()=>ledgerBarSelDay,   // 📊 v110 — 최근 7일 막대 선택/요약 헬퍼 QA 훅
    ledgerBarMove:ledgerBarMove,   // ⌨️ v111 — 최근 7일 막대 ArrowLeft/ArrowRight 이동 헬퍼 QA 훅
    ledgerBarJump:ledgerBarJump, ledgerBarSwipeMove:ledgerBarSwipeMove, ledgerBarSwipe:()=>ledgerBarSwipe,   // ⏮️⏭️👆 v112 — 최근 7일 막대 Home/End 점프·요약 패널 스와이프 헬퍼 QA 훅
    ledgerTodayToggle:ledgerTodayToggle, ledgerTodayOpen:()=>ledgerTodayOpen,   // 💵 v117 — 오늘 영수증 접기/펼치기 토글·상태 QA 훅
    ledgerPrevToggle:ledgerPrevToggle, ledgerPrevOpen:()=>ledgerPrevOpen,   // 🧾 v114 — 어제 정산 영수증 접기/펼치기 토글·상태 QA 훅
    ledgerWeekToggle:ledgerWeekToggle, ledgerWeekOpen:()=>ledgerWeekOpen, ledgerWeekDetailInfo:ledgerWeekDetailInfo,   // 📅 v115 — 최근 7일 합계 접기/펼치기 토글·상태·상세 계산 QA 훅
    ledgerWeekJump:ledgerWeekJump,   // 🏆 v116 — 주간 상세 최고/최저 순수익 행 → 해당 날 막대 선택·포커스 QA 훅
    weeklySummary:weeklySummary, jrWeeklySummary:jrWeeklySummary, jrWeeklyWindow:jrWeeklyWindow,
    savingsDefaults:savingsDefaults, parkingDailyInterest:parkingDailyInterest, termInterestFor:termInterestFor, termAccruedInterest:termAccruedInterest, termFullInterest:termFullInterest, savingsTermQuote:savingsTermQuote, savingsNetWorth:savingsNetWorth,
    settleSavingsDay:settleSavingsDay, savingsDeposit:savingsDeposit, savingsWithdraw:savingsWithdraw, savingsOpen:savingsOpen, savingsCancel:savingsCancel, checkSavingsGoal:checkSavingsGoal, setStocksTab:setStocksTab, savingsHtml:savingsHtml,
    creditDefaults:creditDefaults, creditAddScore:creditAddScore, creditScore:creditScore, creditGrade:creditGrade, creditHint:creditHint, creditHtml:creditHtml, creditInsDiscount:creditInsDiscount, creditLoanAdd:creditLoanAdd, overdraftDailyInterest:overdraftDailyInterest, overdraftRoom:overdraftRoom, overdraftRepay:overdraftRepay, eventFundPlan:eventFundPlan,
    cardDefaults:cardDefaults, cardLimit:cardLimit, cardDebtAmt:cardDebtAmt, cardRoomAmt:cardRoomAmt, cardInstRemain:cardInstRemain, cardInstallmentMonthly:cardInstallmentMonthly, cardInstDue:cardInstDue, cardBillPreview:cardBillPreview, cardBillSettle:cardBillSettle, cardPrepay:cardPrepay, cardHtml:cardHtml,
    autoLoanDefaults:autoLoanDefaults, autoLoanEligible:autoLoanEligible, autoLoanApr:autoLoanApr, autoLoanMonthly:autoLoanMonthly, autoLoanSchedule:autoLoanSchedule, autoLoanQuote:autoLoanQuote, autoLoanDueParts:autoLoanDueParts, autoLoanNextDue:autoLoanNextDue, autoLoanRemainingInterest:autoLoanRemainingInterest, autoLoanInfo:autoLoanInfo, buyVehicleLoan:buyVehicleLoan, autoLoanSettle:autoLoanSettle, autoLoanRepossess:autoLoanRepossess, autoLoanPrepayAll:autoLoanPrepayAll, autoLoanHtml:autoLoanHtml,
    carLifeDefaults:carLifeDefaults, carEligible:carEligible, carOwnedEligible:carOwnedEligible, carMonthsOwned:carMonthsOwned, carValueOn:carValueOn, carValue:carValue, carDepPct:carDepPct, vehicleValue:vehicleValue, carTaxDue:carTaxDue, vehicleInsTopId:vehicleInsTopId, vehicleInsDaily:vehicleInsDaily, carAcquire:carAcquire, carRelease:carRelease, resaleQuote:resaleQuote, resaleHtml:resaleHtml, sellVehicle:sellVehicle,
    taxLifeDefaults:taxLifeDefaults, taxOf:taxOf, taxWithhold:taxWithhold, taxNetAssets:taxNetAssets, nhiAmount:nhiAmount, nhiPreview:nhiPreview, incomeTaxGross:incomeTaxGross, incomeTaxPreview:incomeTaxPreview, unpaidTaxDebt:unpaidTaxDebt, taxWithholdDelivery:taxWithholdDelivery, nhiSettle:nhiSettle, incomeTaxSettle:incomeTaxSettle, payUnpaidTax:payUnpaidTax, taxLifeHtml:taxLifeHtml,
    propertyTaxDefaults:propertyTaxDefaults, propertyTaxOf:propertyTaxOf, propertyTaxOwnedIds:propertyTaxOwnedIds, propertyTaxBase:propertyTaxBase, propertyTaxQuote:propertyTaxQuote, propertyTaxPreview:propertyTaxPreview, propertyTaxSettle:propertyTaxSettle, propertyTaxHtml:propertyTaxHtml,
    jeonseGuardDefaults:jeonseGuardDefaults, jeonseGuardOf:jeonseGuardOf, jeonseGuardHome:jeonseGuardHome, jeonseGuardPremium:jeonseGuardPremium, jeonseGuardQuote:jeonseGuardQuote, jeonseGuardJoin:jeonseGuardJoin, jeonseGuardCancel:jeonseGuardCancel, jeonseGuardRenew:jeonseGuardRenew, jeonseGuardSettle:jeonseGuardSettle, jeonseGuardHtml:jeonseGuardHtml, jeonseGuardReset:jeonseGuardReset, jeonseGuardStartContract:jeonseGuardStartContract, jeonseGuardOnHousingChange:jeonseGuardOnHousingChange, jeonseExitSplit:jeonseExitSplit, jeonsePendingSettle:jeonsePendingSettle, jeonsePendingHtml:jeonsePendingHtml,
    jeonseLoanDefaults:jeonseLoanDefaults, jeonseLoanOf:jeonseLoanOf, jeonseLoanApr:jeonseLoanApr, jeonseLoanTargetHome:jeonseLoanTargetHome, jeonseLoanLimit:jeonseLoanLimit, jeonseLoanDailyInterest:jeonseLoanDailyInterest, jeonseLoanCycleInterest:jeonseLoanCycleInterest, jeonseLoanQuote:jeonseLoanQuote, jeonseLoanBorrow:jeonseLoanBorrow, jeonseLoanRepay:jeonseLoanRepay, jeonseLoanSettle:jeonseLoanSettle, jeonseLoanPayoffPreview:jeonseLoanPayoffPreview, jeonseLoanRepayAtExit:jeonseLoanRepayAtExit, jeonseLoanHtml:jeonseLoanHtml, jeonseLoanInlineHtml:jeonseLoanInlineHtml,
    jeonseLoanNewsAdd:jeonseLoanNewsAdd, jeonseLoanVarClamp:jeonseLoanVarClamp, jeonseLoanContractApr:jeonseLoanContractApr, jeonseLoanVarRate:jeonseLoanVarRate, jeonseLoanRefiRate:jeonseLoanRefiRate, jeonseLoanRefiFee:jeonseLoanRefiFee, jeonseLoanRefinance:jeonseLoanRefinance, jeonseLoanConvertQuote:jeonseLoanConvertQuote, jeonseLoanConvertToMonthly:jeonseLoanConvertToMonthly,
    jeonseLoanClear:jeonseLoanClear, jeonseLoanDelinqOf:jeonseLoanDelinqOf, jeonseLoanDelinqPay:jeonseLoanDelinqPay, jeonseLoanWorkoutQuote:jeonseLoanWorkoutQuote, jeonseLoanWorkout:jeonseLoanWorkout, jeonseLoanEodSettle:jeonseLoanEodSettle, jeonseGuardRefusal:jeonseGuardRefusal, jeonseLoanDeferFee:jeonseLoanDeferFee, jeonseLoanDeferQuote:jeonseLoanDeferQuote, jeonseLoanDefer:jeonseLoanDefer, jeonseLoanToOwnQuote:jeonseLoanToOwnQuote, jeonseLoanToOwn:jeonseLoanToOwn, jeonseLoanRateAlert:jeonseLoanRateAlert,
    jeonseLoanExtFee:jeonseLoanExtFee, jeonseLoanExtendQuote:jeonseLoanExtendQuote, jeonseLoanExtendOnRenew:jeonseLoanExtendOnRenew, jeonseLoanRaiseQuote:jeonseLoanRaiseQuote, jeonseGuardRenewWithLoan:jeonseGuardRenewWithLoan, jeonsePendingInterest:jeonsePendingInterest, jeonseRenewLog:jeonseRenewLog,
    housingHubQuote:housingHubQuote, housingHubHtml:housingHubHtml, housingHubDueTxt:housingHubDueTxt,
    jeonseRecoveryDefaults:jeonseRecoveryDefaults, jeonseRecoveryOf:jeonseRecoveryOf, jeonseRecoveryQuote:jeonseRecoveryQuote, jeonseRecoveryStart:jeonseRecoveryStart, jeonseRecoverySettle:jeonseRecoverySettle, jeonseRecoverySetTerm:jeonseRecoverySetTerm, jeonseRecoveryPrepay:jeonseRecoveryPrepay, jeonseRecoveryMonthly:jeonseRecoveryMonthly, jeonseRecoveryInterest:jeonseRecoveryInterest, jeonseRecoveryHtml:jeonseRecoveryHtml, jeonseRecoverySaveObj:jeonseRecoverySaveObj, jeonseRecoverySetAuto:jeonseRecoverySetAuto, jeonseRecoveryOnRecovery:jeonseRecoveryOnRecovery, jeonseRecoveryLog:jeonseRecoveryLog, jeonseRecoveryHistHtml:jeonseRecoveryHistHtml,
    jeonseRecoveryHistAll:jeonseRecoveryHistAll, jeonseRecoveryHistSummary:jeonseRecoveryHistSummary, jeonseRecoveryHistText:jeonseRecoveryHistText, jeonseRecoveryHistSheetHtml:jeonseRecoveryHistSheetHtml, jeonseRecoveryCopyHist:jeonseRecoveryCopyHist, openJrHistSheet:openJrHistSheet, closeJrHistSheet:closeJrHistSheet, jeonseRecoveryRefundKey:jeonseRecoveryRefundKey, jeonseRecoveryRefundPreview:jeonseRecoveryRefundPreview, jeonseRecoveryRefundLast:()=>JR_REFUND_LAST,
    jeonseMoveBrokerRate:jeonseMoveBrokerRate, jeonseMoveBrokerFee:jeonseMoveBrokerFee, jeonseMoveBrokerActive:jeonseMoveBrokerActive, jeonseMovePkgById:jeonseMovePkgById, jeonseMovePkgCost:jeonseMovePkgCost, jeonseMoveBrokerQuote:jeonseMoveBrokerQuote, jeonseMoveDowngradePlan:jeonseMoveDowngradePlan, jeonseMoveQuote:jeonseMoveQuote, jeonseMoveOut:jeonseMoveOut, jeonseMoveAutoSettle:jeonseMoveAutoSettle, jeonseMoveBoxHtml:jeonseMoveBoxHtml, jeonseMoveInlineHtml:jeonseMoveInlineHtml,
    moveChecklistDefaults:moveChecklistDefaults, moveChecklistOf:moveChecklistOf, moveChecklistQuote:moveChecklistQuote, moveChecklistStart:moveChecklistStart, moveChecklistComplete:moveChecklistComplete, moveChecklistPenaltyApply:moveChecklistPenaltyApply, moveChecklistOnHousingGone:moveChecklistOnHousingGone, moveChecklistSettle:moveChecklistSettle, moveChecklistBoxHtml:moveChecklistBoxHtml, moveChecklistHtml:moveChecklistHtml, moveChecklistInlineHtml:moveChecklistInlineHtml,
    moveRemindersOnDay:moveRemindersOnDay, moveBookingReminderOnDay:moveBookingReminderOnDay, moveChecklistReminderOnDay:moveChecklistReminderOnDay,
    moveBookingDefaults:moveBookingDefaults, moveBookingOf:moveBookingOf, moveBookingSaveObj:moveBookingSaveObj, moveBookingStageName:moveBookingStageName, moveBookingQuoteById:moveBookingQuoteById, moveBookingDateById:moveBookingDateById, moveBookingRoll:moveBookingRoll, moveBookingTarget:moveBookingTarget, moveBookingQuote:moveBookingQuote, moveBookingPreview:moveBookingPreview, moveBookingBook:moveBookingBook, moveBookingDoSettle:moveBookingDoSettle, moveBookingSettle:moveBookingSettle, moveBookingRelease:moveBookingRelease, moveBookingCancel:moveBookingCancel, moveBookingChange:moveBookingChange, moveBookingUiState:moveBookingUiState, moveBookingHtml:moveBookingHtml, moveBookingCfg:()=>D.moveBooking,
    mortgageDefaults:mortgageDefaults, mortgageTerm:mortgageTerm, mortgageApr:mortgageApr, mortgageMonthly:mortgageMonthly, mortgageSchedule:mortgageSchedule, mortgageQuote:mortgageQuote, mortgageMigrate:mortgageMigrate, mortgageDueParts:mortgageDueParts, mortgageRemainingInterest:mortgageRemainingInterest, mortgageMonthsRemaining:mortgageMonthsRemaining, mortgageActiveList:mortgageActiveList, mortgagePrepayFee:mortgagePrepayFee, mortgagePrepay:mortgagePrepay, mortgageSettle:mortgageSettle, mortgageAuction:mortgageAuction, mortgageHtml:mortgageHtml,
    homeMarketDefaults:homeMarketDefaults, homeMarketEligible:homeMarketEligible, homeMarketIndex:homeMarketIndex, homeMarketValue:homeMarketValue, homeBoughtPrice:homeBoughtPrice, homeMarketDelta:homeMarketDelta, homeMarketBias:homeMarketBias, homeMarketTick:homeMarketTick, homeSaleQuote:homeSaleQuote, homeMarketHtml:homeMarketHtml, homeCardMarketHtml:homeCardMarketHtml, homeMarketChgText:homeMarketChgText,
    dayLabel:dayLabel, lifeDefaults:lifeDefaults, lifeHint:lifeHint, eventCond:eventCond, updateEvents:updateEvents, tryTriggerEvent:tryTriggerEvent, eventCardHtml:eventCardHtml, fxChips:fxChips, applyEventFx:applyEventFx, applyEventChoice:applyEventChoice, gameAbsMin:gameAbsMin,
    rollTip:rollTip, housingDaily:housingDaily, driveMaxSpeed:driveMaxSpeed, reviewStars:reviewStars, ledgerLine:ledgerLine,
    fuelPct:fuelPct, fuelBurn:fuelBurn, refuel:refuel, repairVehicle:repairVehicle, policyDaily:policyDaily, onAccident:onAccident, updateUpkeepWarn:updateUpkeepWarn, redLightViolation:redLightViolation,
    healSpots:D.healSpots, updateHealSpots:updateHealSpots, claimHealSpot:claimHealSpot,
    openSettings:openSettings, openQuests:openQuests, claimQuest:claimQuest, setGender:setGender, questEvent:questEvent, questValue:questValue, applyQuality:applyQuality, QUEST_DEFS:QUEST_DEFS,
    openPrivacyModal:openPrivacyModal, closePrivacyModal:closePrivacyModal, haptic:haptic,
    zoneAt:D.zoneAt, phoneNavi:()=>SR.Phone, updatePhoneNavi:updatePhoneNavi, setHandleBtn:setHandleBtn,
    openAttendance:openAttendance, claimAttendance:claimAttendance, attendNextDay:attendNextDay, attendClaimedToday:attendClaimedToday, updateAttendBadge:updateAttendBadge,
    updateSpeedo:updateSpeedo, openMoveSheet:openMoveSheet, closeMoveSheet:closeMoveSheet, openMenuSheet:openMenuSheet, closeMenuSheet:closeMenuSheet, closeHudSheets:closeHudSheets, moveSheetOpen:moveSheetOpen, menuSheetOpen:menuSheetOpen, updateSoundState:updateSoundState,
    buyGemStore:buyGemStore, claimDailyAdGem:claimDailyAdGem, dailyAdClaimed:dailyAdClaimed, claimReceiptAdDouble:claimReceiptAdDouble, claimTrialAdExt:claimTrialAdExt, renderTrialBar:renderTrialBar, hideReceipt:hideReceipt, maybeDeliveryInterstitial:maybeDeliveryInterstitial, updateHUD:updateHUD,
    avatar3d: ()=>{
      const cr = charG.userData.refs, sp = cr.avatarSprite;
      const vid = vehKind(activeVehId()), vg = VROOT[vid] || scooter, vr = vg && vg.userData ? vg.userData.refs : null, vsp = vr && vr.avatarSprite;
      const dump = (s, grp)=>{ if(!s) return null; const m = s.material || {}; const ud = s.userData.av || {};
        return { hasSprite:true, visible:!!s.visible, parentVisible:grp ? !!grp.visible : null, hasMap:!!m.map, tex:(m.map && m.map.image) ? [m.map.image.width, m.map.image.height] : null,
          opacity:+(m.opacity || 0).toFixed(2), scale:[+s.scale.x.toFixed(3), +s.scale.y.toFixed(3)], pos:[+s.position.x.toFixed(3), +s.position.y.toFixed(3), +s.position.z.toFixed(3)],
          rot:+(m.rotation || 0).toFixed(3), av:{ init:!!ud.init, g:ud.g, h:ud.h, x:ud.x, y:ud.y, z:ud.z, cy:+((ud.cy || 0)).toFixed(3), w:+((ud.w || 0)).toFixed(3), hh:+((ud.hh || 0)).toFixed(3), flip:ud.flip || 1, url:ud.url || '' },
          aspect: Math.abs(s.scale.x) / Math.max(0.0001, s.scale.y) }; };
      const _v = new THREE.Vector3(0, 0, 1), _q = new THREE.Quaternion(), _w = new THREE.Vector3();
      const dump3 = (inst)=>{ if(!inst) return null; let tris = 0;
        if(inst.mesh){ inst.mesh.traverse(o=>{ if(o.isMesh && o.geometry){ const gm = o.geometry; tris += gm.index ? Math.floor(gm.index.count/3) : Math.floor((gm.attributes.position ? gm.attributes.position.count : 0)/3); } }); }
        let fwd = null, wp = null;
        try{ if(inst.mesh){ inst.mesh.updateWorldMatrix(true, false); inst.mesh.getWorldQuaternion(_q); _v.set(0,0,1).applyQuaternion(_q); const l = Math.hypot(_v.x, _v.z) || 1; fwd = [+(_v.x/l).toFixed(3), +(_v.y).toFixed(3), +(_v.z/l).toFixed(3)]; _w.setFromMatrixPosition(inst.mesh.matrixWorld); wp = [+_w.x.toFixed(2), +_w.y.toFixed(2), +_w.z.toFixed(2)]; } }catch(e){}
        return { ready:!!inst.ready, failed:!!inst.failed, g:inst.g, outfit:inst.outfit || '', mk:inst._mk || '', h:inst.h, x:inst.x, y:inst.y, z:inst.z, ry:inst.ry, rotX:+(inst.rotX||0).toFixed(3), rotZ:+(inst.rotZ||0).toFixed(3), bobY:+(inst.bobY||0).toFixed(3),
          visible:!!inst.group.visible, want:!!inst.visibleWant, hasMesh:!!inst.mesh, hostVisible: inst.host ? !!inst.host.visible : null,
          scale: inst.mesh ? [+inst.mesh.scale.x.toFixed(3), +inst.mesh.scale.y.toFixed(3), +inst.mesh.scale.z.toFixed(3)] : null, tris:tris, fwd:fwd, worldPos:wp,
          motion: inst.motion || '', anim: SR.Avatar3D.motionInfo ? SR.Avatar3D.motionInfo(inst) : null };
      };
      const boxes = { charBody: !!(cr.body && cr.body.visible) };
      for(const k in VROOT){ const r = VROOT[k].userData.refs; const rg = r.riderGroup || (r.rider && r.rider.g); boxes['rider_' + k] = rg ? !!rg.visible : null; }
      const veh3d = {}; for(const k in VROOT){ const r = VROOT[k].userData.refs; veh3d[k] = dump3(r && r.avatar3d); }
      return { mode:G.mode, gender:G.gender, activeVeh:vid, charVisible:!!charG.visible, charParent:(charG.parent === worldScene) ? 'world' : 'interior', charPos:[+charG.position.x.toFixed(2), +charG.position.y.toFixed(2), +charG.position.z.toFixed(2)],
        charDump:dump(sp, charG), charBodyVisible: !!(cr.body && cr.body.visible), vehVisible: vg ? !!vg.visible : null, vehDump:dump(vsp, vg), boxes:boxes,
        char3d:dump3(cr.avatar3d), veh3d:veh3d, av3status: SR.Avatar3D.status(),
        activeUrl: SR.Avatar.fileUrl(SR.Avatar.equippedId(SR.Avatar.activeGender())), myId: SR.Avatar.myId() };
    },
    /* v43 — 리깅 모션 실측 훅: 인스턴스 별 현재 클립·가중치 + 본 월드 좌표·무릎 굴곡도 */
    avatar3dProbe: (which)=>{ let inst = null;
      if(which === 'char') inst = charG.userData.refs.avatar3d;
      else if(which === 'veh'){ const vid = vehKind(activeVehId()); const r = (VROOT[vid] && VROOT[vid].userData.refs) || null; inst = r ? r.avatar3d : null; }
      else if(which && which.indexOf('veh_') === 0){ const k = which.slice(4); const r = (VROOT[k] && VROOT[k].userData.refs) || null; inst = r ? r.avatar3d : null; }
      if(!inst) return null;
      return { info: SR.Avatar3D.motionInfo(inst), bones: SR.Avatar3D.boneInfo(inst), x:inst.x, y:inst.y, z:inst.z, tilt:+(inst.rotX||0).toFixed(3), h:inst.h, g:inst.g, outfit:inst.outfit || '', mk:inst._mk || '', visible:!!inst.group.visible, hostVisible: inst.host ? !!inst.host.visible : null };
    },
    setCharSpeedMul: (x)=>{ avCharSpeedMul = Number(x) || 1; return avCharSpeedMul; },
    avatar3dRide: (which)=>{ let inst = null;
      if(which === 'char') inst = charG.userData.refs.avatar3d;
      else if(which === 'veh'){ const vid = vehKind(activeVehId()); const r = (VROOT[vid] && VROOT[vid].userData.refs) || null; inst = r ? r.avatar3d : null; }
      else if(which && which.indexOf('veh_') === 0){ const k = which.slice(4); const r = (VROOT[k] && VROOT[k].userData.refs) || null; inst = r ? r.avatar3d : null; }
      if(!inst) return null;
      return { hasRideIK: !!inst.ride, steer: inst.ride ? +(inst.ride.steer || 0).toFixed(3) : 0, motion: inst.motion || '', visibleWant: !!inst.visibleWant, visible: !!inst.group.visible }; },
    photoCam: (spec)=>{ SR.debug._photoCam = spec || null; return SR.debug._photoCam; },   // v52 QA 전용
    sprint: ()=>({ on:!!sprintS.on, hold:+sprintS.hold.toFixed(3), mul: sprintS.on ? SPRINT_MUL : 1, charSprint: Number(G.charSprint) || 0, mag: SPRINT_MAG, holdSec: SPRINT_HOLD, lock:!!G.sprintLock }),
    /* v47 — 달리기 피로·숨참 상태 실측 훅 */
    stamina: ()=>({ energy:+G.energy.toFixed(2), lock:!!G.sprintLock, runOn:!!(G.charSprint && !G.sprintLock && (G.mode === 'foot' || G.mode === 'interior')), mode:G.mode,
      drain:D.stamina.drain, dateMul:D.stamina.dateMul, mealMul:D.stamina.mealMul, cineMul:D.stamina.cineMul, exhaustAt:D.stamina.exhaustAt, recoverAt:D.stamina.recoverAt, restWalk:D.stamina.restWalk, restIdle:D.stamina.restIdle,
      barClass:hudEls.energy.className, buffs:(hudEls.buffs.textContent || '').trim() }),
    avatar3dTimeScale: (which, s)=>{ let inst = null;
      if(which === 'char') inst = charG.userData.refs.avatar3d;
      else if(which === 'veh'){ const vid = vehKind(activeVehId()); const r = (VROOT[vid] && VROOT[vid].userData.refs) || null; inst = r ? r.avatar3d : null; }
      if(!inst || !inst.anim || !inst.anim.mixer) return null;
      inst.anim.mixer.timeScale = Number(s); return inst.anim.mixer.timeScale;
    },
    avatar3dFrustum: (which)=>{ let inst = null;
      if(which === 'char') inst = charG.userData.refs.avatar3d;
      else if(which === 'veh'){ const vid = vehKind(activeVehId()); const r = (VROOT[vid] && VROOT[vid].userData.refs) || null; inst = r ? r.avatar3d : null; }
      if(!inst || !inst.mesh) return null;
      let skinned = 0, culled = 0;
      inst.mesh.traverse(o=>{ if(o.isSkinnedMesh){ skinned++; if(o.frustumCulled) culled++; } });
      return { skinned:skinned, culled:culled };
    },
    /* v69 — QA 전용: 지정 정점 인덱스의 스킨 적용 월드 좌표 (네이비 수트 오른손목 스파이크 제거 실측) */
    avatar3dSkin: (which, idxs)=>{ let inst = null;
      if(which === 'char') inst = charG.userData.refs.avatar3d;
      else if(which === 'veh'){ const vid = vehKind(activeVehId()); const r = (VROOT[vid] && VROOT[vid].userData.refs) || null; inst = r ? r.avatar3d : null; }
      else if(which && which.indexOf('veh_') === 0){ const k = which.slice(4); const r = (VROOT[k] && VROOT[k].userData.refs) || null; inst = r ? r.avatar3d : null; }
      if(!inst || !inst.mesh) return null;
      let sk = null; inst.mesh.updateWorldMatrix(true, true);
      inst.mesh.traverse(o=>{ if(o.isSkinnedMesh && !sk) sk = o; });
      if(!sk || !sk.boneTransform) return null;
      const pos = sk.geometry.attributes.position, v = new THREE.Vector3(), out = [];
      for(let q = 0; q < idxs.length; q++){ const i = idxs[q]; v.fromBufferAttribute(pos, i); sk.boneTransform(i, v); v.applyMatrix4(sk.matrixWorld); out.push([+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4)]); }
      return out;
    },
    openMinigame(id){ if(SR.MG) SR.MG.open(id); }, layoutModePill };
}
window.addEventListener('error', e=>{
  const l = $('loading'); if(l && l.style.display !== 'none'){ l.style.display = 'flex'; l.textContent = '오류: ' + e.message; }
});
boot();

})();
