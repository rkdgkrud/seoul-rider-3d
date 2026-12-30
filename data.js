/* ===== data.js — world layout, catalog, economy data ===== */
(function(){
'use strict';
const SR = window.SR = window.SR || {};

const D = SR.DATA = {
  roads:[-120, -80, -40, 0, 40, 80, 120],
  blocks:[-100, -60, -20, 20, 60, 100],
  roadHalf:6,
  cityHalf:132,
  bound:126.8,
  startCash:2500000,
  /* 💎 다이아 인앱결제 — 테스트 결제 모드: 실제 카드 청구 없음, 웰컴 체험 100💎 지급 */
  welcomeGems:100,
  gemNotice:'테스트 결제 모드 — 실제 카드 청구 없음 · 스토어 출시 후 Google Play / RevenueCat 실결제 연동 예정',
  /* 승인 03호: 다이아 인앱결제 패키지 4종 (버튼 탭 시 체험 지급 · 실제 청구 없음) */
  gemStore:[
    {id:'starter', name:'스타터팩', price:2900, priceText:'₩2,900', gems:100, once:true, adFree:true, welcomeBadge:true, tag:'1회 한정',
      desc:'100💎 + 전면 광고 영구 제거 + 웰컴 뱃지', perks:['💎 100 다이아 즉시 지급','🚫 전면 광고 영구 제거','🎖 웰컴 뱃지']},
    {id:'g100', name:'다이아 100💎', price:1500, priceText:'₩1,500', gems:100, tag:'', desc:'가볍게 충전하는 소량 패키지', perks:[]},
    {id:'g350', name:'다이아 350💎', price:4900, priceText:'₩4,900', gems:350, tag:'인기!', desc:'가장 많이 찾는 인기 구성', perks:[]},
    {id:'g1000', name:'다이아 1,000💎', price:12000, priceText:'₩12,000', gems:1000, tag:'최고 가성비!', desc:'한 번에 넉넉하게 담는 대용량', perks:[]}
  ],
  /* 승인 04호: 7일 출석 체크 보상 (Day 3 산타 코트 · Day 7 한복 자켓) */
  attendance:[
    {day:1, type:'cash', amount:30000},
    {day:2, type:'cash', amount:50000},
    {day:3, type:'gem', amount:5, skin:'season_santa', skinNote:'연말 네온 산타 코트'},
    {day:4, type:'cash', amount:80000},
    {day:5, type:'gem', amount:10},
    {day:6, type:'cash', amount:100000},
    {day:7, type:'gem', amount:30, skin:'season_hanbok', skinNote:'설날 한복 라이더 자켓'}
  ],
  /* 기간 한정 시즌 스킨 2종 — 내 옷장(보관함)에서 착용 */
  seasonOutfits:[
    {id:'season_santa', cat:'jacket', name:'연말 네온 산타 코트', icon:'🎅', color:'#d7263d', style:'santa',
      period:'기간 한정 · 연말 시즌 (~2027.01.03)', desc:'빨간 산타 코트 · 출석 Day 3 보상'},
    {id:'season_hanbok', cat:'jacket', name:'설날 한복 라이더 자켓', icon:'🧧', color:'#ff8fa3', style:'hanbok',
      period:'기간 한정 · 설날 시즌 (~2027.03.01)', desc:'한복 저고리 라이더 자켓 · 출석 Day 7 완주 보상'}
  ],
  startPos:{x:1.5, z:25, yaw:Math.PI - 0.24},
  startHunger:78, startEnergy:86,
  clockStart:20*60+30,
  timeScale:0.34,            // 게임 분 / 실제 초

  scooterLevels:[
    {lv:1, name:'기본 스쿠터', max:14, price:0,     body:'#dfe3ea', accent:'#ff5c8a'},
    {lv:2, name:'스포츠 스쿠터', max:18, price:150000, body:'#ff4d6d', accent:'#ffd166'},
    {lv:3, name:'블랙 에디션', max:23, price:400000, body:'#1b1d27', accent:'#e9c46a'},
    {lv:4, name:'네온 하이퍼', max:29, price:900000, body:'#101a2e', accent:'#5ce1e6'}
  ],
  boxLevels:[
    {lv:1, name:'기본 배달통', mul:1.0, price:0,     size:0.58, color:'#c9a227', accent:'#7a5e12', boxBonus:0},
    {lv:2, name:'대용량 배달통', mul:1.15, price:100000, size:0.7,  color:'#ff7b54', accent:'#8c3a1c', boxBonus:0},
    {lv:3, name:'보온 배달통', mul:1.3,  price:300000, size:0.8,  color:'#4dd4ac', accent:'#1f6b57', boxBonus:0.1},
    {lv:4, name:'크리스마스 스페셜', mul:1.5,  price:700000, size:0.9, color:'#ff4d8d', accent:'#8c1f4c', boxBonus:0.2}
  ],

  /* ---- 의류/헬멧 (백화점 2~5F) ---- */
  defaultOutfit:{
    jacket:{id:'base_jacket', name:'기본 라이더 자켓', color:'#20232e', style:'jacket', price:0},
    pants:{id:'base_pants', name:'데님 팬츠', color:'#2d4166', style:'pants', price:0},
    helmet:{id:'base_helmet', name:'화이트 오픈헬름', color:'#f0f2f7', style:'open', price:0}
  },
  outfits:[
    // 2F 캐주얼
    {id:'j_cas_black', cat:'jacket', floor:'2', name:'세인트 블랙 자켓', desc:'깔끔한 데일리 블랙', color:'#16171f', style:'jacket', price:39000},
    {id:'j_cas_ivory', cat:'jacket', floor:'2', name:'아이보리 자켓', desc:'부드러운 아이보리', color:'#efe6d5', style:'jacket', price:42000},
    {id:'j_cas_burgundy', cat:'jacket', floor:'2', name:'버건디 자켓', desc:'클래식 와인 컬러', color:'#7a1f2b', style:'jacket', price:45000},
    {id:'j_cas_navy', cat:'jacket', floor:'2', name:'네이비 자켓', desc:'단정한 네이비', color:'#1f3354', style:'jacket', price:42000},
    {id:'j_cas_forest', cat:'jacket', floor:'2', name:'포레스트 자켓', desc:'깊은 숲 그린', color:'#1f4d3a', style:'jacket', price:45000},
    {id:'p_denim', cat:'pants', floor:'2', name:'데님 블루 팬츠', desc:'워싱 데님', color:'#2f4d7a', style:'pants', price:29000},
    {id:'p_khaki', cat:'pants', floor:'2', name:'카고 카키 팬츠', desc:'밀리터리 카고', color:'#6b6347', style:'pants', price:32000},
    {id:'p_black', cat:'pants', floor:'2', name:'블랙 팬츠', desc:'어디에나 블랙', color:'#17181d', style:'pants', price:29000},
    // 3F 아우터
    {id:'j_pad_black', cat:'jacket', floor:'3', name:'롱패딩 블랙', desc:'한파도 거뜬한 롱패딩', color:'#101114', style:'padding', price:129000},
    {id:'j_pad_cream', cat:'jacket', floor:'3', name:'숏패딩 크림', desc:'말랑한 크림 패딩', color:'#e8dcc8', style:'padding', price:119000},
    {id:'j_trench_beige', cat:'jacket', floor:'3', name:'트렌치 베이지', desc:'가을 겨울 클래식', color:'#b89b72', style:'trench', price:149000},
    {id:'j_hood_charcoal', cat:'jacket', floor:'3', name:'후드 자켓 차콜', desc:'후드 탈부착 스타일', color:'#3a3f4b', style:'hood', price:99000},
    {id:'h_open_burgundy', cat:'helmet', floor:'3', name:'오픈헬름 버건디', desc:'클래식 오픈 페이스', color:'#8f2436', style:'open', price:59000},
    // 4F 스트릿
    {id:'j_neon_pink', cat:'jacket', floor:'4', name:'네온 핑크 자켓', desc:'밤거리에서 확 튀는 컬러', color:'#ff3d8b', style:'jacket', price:69000},
    {id:'j_camo_hood', cat:'jacket', floor:'4', name:'카모 후드 자켓', desc:'스트릿 무드', color:'#4b5d3a', style:'hood', price:75000},
    {id:'j_purple', cat:'jacket', floor:'4', name:'퍼플 자켓', desc:'보라보라 힙한 컬러', color:'#7b2ff7', style:'jacket', price:72000},
    {id:'p_cargo_beige', cat:'pants', floor:'4', name:'카고 베이지 팬츠', desc:'와이드 카고', color:'#b3a17c', style:'pants', price:45000},
    {id:'p_jogger', cat:'pants', floor:'4', name:'조거 그레이 팬츠', desc:'편한 조거핏', color:'#565b66', style:'pants', price:42000},
    {id:'h_full_black', cat:'helmet', floor:'4', name:'풀페이스 글로스 블랙', desc:'바이크 감성 풀페이스', color:'#0e0e10', style:'full', price:89000},
    {id:'h_open_silver', cat:'helmet', floor:'4', name:'스파클 실버 헬름', desc:'반짝이는 메탈 실버', color:'#cfd6e4', style:'open', price:79000},
    // 5F 명품
    {id:'j_gold_trench', cat:'jacket', floor:'5', name:'골드 브로케이드 코트', desc:'한정판 명품 코트', color:'#c9a227', style:'trench', price:420000},
    {id:'j_silver_metal', cat:'jacket', floor:'5', name:'실버 메탈 자켓', desc:'미래적인 메탈릭', color:'#c4c9d4', style:'jacket', price:380000},
    {id:'j_royal_velvet', cat:'jacket', floor:'5', name:'로열 퍼플 벨벳', desc:'벨벳 후드 자켓', color:'#4b1d6e', style:'hood', price:450000},
    {id:'p_silk_black', cat:'pants', floor:'5', name:'터키시 블랙 실크', desc:'명품 실크 팬츠', color:'#111318', style:'pants', price:210000},
    {id:'h_gold_full', cat:'helmet', floor:'5', name:'골드 풀페이스', desc:'골드 크롬 풀페이스', color:'#d4af37', style:'full', price:300000}
  ],

  /* ---- 신명백화점 층별 안내 ---- */
  floors:{
    '-1':{label:'B1', name:'라이더 튜닝샵', short:'튜닝샵', kind:'tuning', floor:0x1b1e27, wall:0x252a37, accent:'#39d9ff', desc:'스쿠터 속도 · 배달통 업그레이드'},
    '1':{label:'1F', name:'뷰티·명품 로비', short:'뷰티·명품', kind:'lobby', floor:0x2b2118, wall:0x3d3024, accent:'#ffd166', desc:'분수대와 명품 카운터'},
    '2':{label:'2F', name:'캐주얼 의류', short:'캐주얼', kind:'clothes', floor:0x2b2530, wall:0x352a40, accent:'#ff7eb6', desc:'자켓 · 팬츠 · 헬멧'},
    '3':{label:'3F', name:'아우터·패딩', short:'아우터', kind:'clothes', floor:0x2a2620, wall:0x352f27, accent:'#ffb454', desc:'패딩 · 트렌치 · 후드'},
    '4':{label:'4F', name:'스트릿 패션', short:'스트릿', kind:'clothes', floor:0x1d2230, wall:0x262d40, accent:'#7b9bff', desc:'네온 · 카고 · 풀페이스'},
    '5':{label:'5F', name:'명품관', short:'명품관', kind:'clothes', floor:0x1a1612, wall:0x28211a, accent:'#ffd166', desc:'골드 · 실버 한정판'},
    '6':{label:'6F', name:'가전 디지털', short:'가전', kind:'electronics', floor:0x202633, wall:0x2b3445, accent:'#5ce1e6', desc:'TV · 냉장고 · 세탁기'},
    '7':{label:'7F', name:'서점·문구', short:'서점', kind:'books', floor:0x2a211a, wall:0x3b2d21, accent:'#ffcf8a', desc:'책과 문구가 가득'},
    '8':{label:'8F', name:'장난감·캐릭터', short:'장난감', kind:'toys', floor:0x2a2438, wall:0x382f4c, accent:'#ff8fd0', desc:'곰돌이와 장난감 천국'},
    '9':{label:'9F', name:'카페·베이커리', short:'카페', kind:'cafe', floor:0x2b2119, wall:0x3a2c21, accent:'#ffb86b', desc:'커피 · 케이크 · 휴식'},
    '10':{label:'10F', name:'시네마', short:'영화관', kind:'cinema', floor:0x14121a, wall:0x1d1b28, accent:'#ff4d6d', desc:'크리스마스의 서울 상영 중'},
    '11':{label:'11F', name:'다이닝 레스토랑', short:'레스토랑', kind:'dining', floor:0x1e1616, wall:0x2c1f1f, accent:'#ffb454', desc:'스테이크 · 파스타'},
    '12':{label:'12F', name:'스포츠·골프', short:'스포츠', kind:'sports', floor:0x16241e, wall:0x1e332a, accent:'#7dffb0', desc:'골프 · 러닝 · 스포츠웨어'},
    '13':{label:'13F', name:'전망대', short:'전망대', kind:'observatory', floor:0x10131f, wall:0x161b2e, accent:'#8fd3ff', desc:'서울 야경 한눈에'}
  },
  floorOrder:['-1','1','2','3','4','5','6','7','8','9','10','11','12','13'],

  /* ---- 도크(매장) 상품 ---- */
  docks:{
    cafe:[
      {id:'cafe_americano', ic:'☕', name:'아메리카노', price:6000, fx:'기력 +22'},
      {id:'cafe_latte', ic:'🥛', name:'카페라떼', price:6500, fx:'기력 +20 · 배고픔 +10'},
      {id:'cafe_cake', ic:'🍰', name:'딸기 생크림 케이크', price:9500, fx:'배고픔 +30 · 기력 +12'}
    ],
    dining:[
      {id:'din_steak', ic:'🥩', name:'시그니처 스테이크', price:45000, fx:'배고픔 +85 · 기력 +25'},
      {id:'din_pasta', ic:'🍝', name:'트러플 파스타', price:32000, fx:'배고픔 +60 · 기력 +15'},
      {id:'din_salad', ic:'🥗', name:'시저 샐러드', price:24000, fx:'배고픔 +40 · 기력 +20'}
    ],
    lobby:[
      {id:'lob_perfume', ic:'💎', name:'명동 미스트 향수', price:80000, fx:'기력 +30 · 포근한 기분'}
    ],
    books:[
      {id:'bk_best', ic:'📚', name:'베스트셀러 『크리스마스의 거리』', price:18000, fx:'기력 +12 · 마음의 여유'}
    ],
    toys:[
      {id:'toy_bear', ic:'🧸', name:'곰돌이 인형', price:12000, fx:'기력 +10 · 귀여움 충전'}
    ],
    sports:[
      {id:'sp_glove', ic:'🧤', name:'프로 골프 장갑', price:25000, fx:'기력 +10 · 프로의 마음'}
    ],
    observatory:[
      {id:'ob_view', ic:'🌃', name:'야경 감상 (무료)', price:0, fx:'기력 +15 · 서울의 밤'}
    ]
  },
  cinema:{ title:'크리스마스의 서울', price:15000, dur:11, buff:180, fx:'기력 +25 · 배고픔 +15', buffText:'🍿 영화 버프: 3분간 속도 +10% · 기력 소모 절반' },

  restaurant:{
    name:'명동칼국수', icon:'🍜',
    menu:[
      {id:'food_kal', ic:'🍜', name:'명동칼국수', price:10000, fx:'배고픔 +45 · 기력 +10', hunger:45, energy:10},
      {id:'food_bibim', ic:'🍝', name:'비빔국수', price:9000, fx:'배고픔 +40 · 기력 +8', hunger:40, energy:8},
      {id:'food_mandu', ic:'🥟', name:'고기만두 (6개)', price:8000, fx:'배고픔 +30 · 기력 +8', hunger:30, energy:8},
      {id:'food_special', ic:'🍲', name:'칼국수+만두 특식', price:16000, fx:'배고픔 +70 · 기력 +25', hunger:70, energy:25}
    ]
  },

  /* ---- 부동산 (v18 내 집 마련 계단 — ① 월세 → ② 전세 → ③ 자가) ---- */
  homes:[
    {id:'goshiwon', name:'고시원', ic:'🚪', spec:'3.4평 · 내 것이라서 좋은 방', pyeong:'3.4평', view:'🏙 작은 창 · 도시 불빛', buff:'기력 100 회복 · 아침 8시 기상', tags:['입문','가성비'], tier:0, restBonus:0,
      stages:{ monthly:{deposit:100000, rent:280000, mgmt:40000} },
      w:4.4, d:4.9, h:2.45, floor:0x3d352c, wall:0x50453a, accent:'#ffb86b', light:0xffd9a0, bright:0.44},
    {id:'oneroom', name:'원룸', ic:'🏠', spec:'7평 · 햇살 드는 원룸', pyeong:'7평', view:'🏙 큰 창 · 도심 불빛', buff:'기력 100 회복 · 아침 8시 기상', tags:['추천','실속'], tier:1, restBonus:30,
      stages:{ monthly:{deposit:500000, rent:420000, mgmt:60000}, jeonse:{deposit:6000000, mgmt:60000}, own:{price:9000000, mgmt:60000} },
      w:6.8, d:5.4, h:2.7, floor:0x6e563b, wall:0x8c7c6a, accent:'#ffcf8a', light:0xffe2b8, bright:0.54},
    {id:'officetel', name:'오피스텔', ic:'🏢', spec:'13평 · 도심 야경 뷰', pyeong:'13평', view:'🌃 도심 야경 뷰', buff:'기력 100 회복 · 아침 8시 기상', tags:['야경','도심'], tier:2, restBonus:60,
      stages:{ monthly:{deposit:1000000, rent:580000, mgmt:110000}, jeonse:{deposit:12000000, mgmt:110000}, own:{price:18000000, mgmt:110000} },
      w:9.4, d:6.4, h:2.95, floor:0x2a2d38, wall:0x363b4c, accent:'#5ce1e6', light:0xdfe8ff, bright:0.46},
    {id:'banpo', name:'반포자이', ic:'🏞️', spec:'34평 · 한강 리버뷰', pyeong:'34평', view:'🌉 한강 리버뷰 · 야경', buff:'기력 100 회복 · 한강 뷰 감상', tags:['리버뷰','가족'], tier:3, restBonus:90,
      stages:{ jeonse:{deposit:22000000, mgmt:300000}, own:{price:32000000, mgmt:300000} },
      w:12.4, d:8.2, h:3.1, floor:0xbfb5a2, wall:0xcbc2b0, accent:'#ffd166', light:0xffe9c8, bright:0.48},
    {id:'trimage', name:'성수 트리마제', ic:'👑', spec:'68평 펜트하우스 · 스카이라인', pyeong:'68평', view:'🏙 스카이라인 파노라마', buff:'기력 100 회복 · 스카이라인 감상', tags:['펜트하우스','최고급'], tier:4, restBonus:120,
      stages:{ jeonse:{deposit:45000000, mgmt:480000}, own:{price:65000000, mgmt:480000} },
      w:14.6, d:10.2, h:3.4, floor:0x22252f, wall:0x2c3040, accent:'#ffd166', light:0xffe4bd, bright:0.5}
  ],

  /* ---- 주식 (허구 8종목 · v17 한국형 뉴스 연동) ---- */
  stocks:[
    {id:'sinsung', name:'신명백화점', icon:'🏬', color:'#ff7eb6', price:48000, vol:0.012, drift:0.0007, sector:'retail', desc:'명동 대표 백화점'},
    {id:'hangang', name:'한강테크', icon:'🛰️', color:'#4dabf7', price:92000, vol:0.022, drift:0.0013, sector:'ai', desc:'AI·로봇 배달 플랫폼'},
    {id:'myeongdong', name:'명동물산', icon:'🥟', color:'#ffd43b', price:12500, vol:0.016, drift:0.0009, sector:'food', desc:'칼국수·만두 프랜차이즈'},
    {id:'rider', name:'라이더모빌리티', icon:'🛵', color:'#69db7c', price:33000, vol:0.026, drift:0.0004, sector:'mobility', desc:'전기 스쿠터 제조'},
    {id:'rudolph', name:'루돌프바이오', icon:'🦌', color:'#ff922b', price:67000, vol:0.032, drift:0.0019, sector:'bio', desc:'크리스마스 신약 개발'},
    {id:'seongsu', name:'성수엔터', icon:'🎬', color:'#b197fc', price:21500, vol:0.024, drift:-0.0002, sector:'content', desc:'K-콘텐츠 스튜디오'},
    {id:'daehan', name:'대한반도체', icon:'💾', color:'#66d9e8', price:68000, vol:0.028, drift:0.0011, sector:'chip', desc:'HBM·메모리 반도체'},
    {id:'hanbit', name:'한빛은행', icon:'🏦', color:'#ffd8a8', price:18400, vol:0.009, drift:0.0005, sector:'bank', desc:'시중은행·금리 민감주'}
  ],

  /* ---- v17 한국형 뉴스 연동 주식 2.0 · v82 밸런스 개편 ---- */
  stocks2: {
    v: 2,
    tickSec: 10,              // v82 — 시세 틱 10초(≈ 게임시간 3.4분) · 구버전 2초 → 초단위 급등락 제거
    maxTickMove: 0.02,        // v82 — 1틱 최대 등락폭 ±2% 하드 캡
    newsFrontLoad: 0.8,       // v82 — 속보 발표 순간 80% 선반영(즉시) · 나머지 20%만 여러 틱에 걸쳐 완만히 반영 → 뉴스 보고 사자마자 단타 폭리 불가
    minHoldSec: 20,           // v82 — 매수 후 20초 단타 잠금(매도 불가)
    feeRate: 0.003,           // 매수·매도 수수료 0.3%
    taxRate: 0.003,           // 매도 시 증권거래세 0.3%
    newsEveryTicks: [7, 13],  // 70~130초마다 속보 1건(10초 틱 기준)
    newsMaxTicks: 14,         // 속보 지속 최대 140초
    maxActive: 2,
    ment: { up1: 10, up2: 20, dn1: -10, dn2: -20 },   // 수익률 % 구간
    news: [
      {id:'chip_beat',     icon:'💾', tone:'up',   dur:12, head:'반도체 실적 서프라이즈',               impact:{daehan:0.06, hangang:0.03}},
      {id:'chip_glut',     icon:'📉', tone:'down', dur:12, head:'반도체 재고 과잉 경고',                 impact:{daehan:-0.06, hangang:-0.03}},
      {id:'platform_fee',  icon:'📦', tone:'mix',  dur:12, head:'배달 플랫폼 수수료 인상',                impact:{myeongdong:-0.04, rider:-0.02}, world:{fareMul:0.94}},
      {id:'oil_spike',     icon:'⛽', tone:'down', dur:12, head:'유가 급등 — 국제유가 5%↑',               impact:{rider:-0.05, myeongdong:-0.02, sinsung:-0.01}, world:{fuelMul:1.15}},
      {id:'oil_calm',      icon:'⛽', tone:'up',   dur:10, head:'유가 안정 — 원유 공급 확대',             impact:{rider:0.04, myeongdong:0.015}, world:{fuelMul:0.90}},
      {id:'rate_hold',     icon:'🏦', tone:'up',   dur:12, head:'기준금리 동결',                         impact:{hanbit:0.02, seongsu:0.03, rudolph:0.03, hangang:0.02}, world:{loanRateAdd:0}},
      {id:'rate_hike',     icon:'🏦', tone:'down', dur:12, head:'기준금리 깜짝 인상',                     impact:{hanbit:0.03, seongsu:-0.04, rudolph:-0.05, hangang:-0.03}, world:{loanRateAdd:0.005}},
      {id:'rate_cut',      icon:'🏦', tone:'up',   dur:12, head:'기준금리 전격 인하',                     impact:{hanbit:-0.02, seongsu:0.03, rudolph:0.03, hangang:0.03}, world:{loanRateAdd:-0.005}},
      {id:'tourist',       icon:'🧳', tone:'up',   dur:10, head:'명동 관광객 급증 — 주말 유동인구 역대급', impact:{sinsung:0.05, myeongdong:0.03}},
      {id:'seongsu_popup', icon:'🎪', tone:'up',   dur:10, head:'성수 팝업 대박 — MZ 성지 등극',          impact:{seongsu:0.06, sinsung:0.015}},
      {id:'bio_pass',      icon:'🧬', tone:'up',   dur:12, head:'신약 임상 3상 성공',                     impact:{rudolph:0.08}},
      {id:'ev_subsidy',    icon:'🛵', tone:'up',   dur:10, head:'전기이륜차 보조금 확대',                 impact:{rider:0.05}},
      {id:'fx_jump',       icon:'💱', tone:'mix',  dur:10, head:'원/달러 환율 급등',                     impact:{daehan:0.03, hangang:0.015, myeongdong:-0.03, sinsung:-0.02}},
      {id:'cold_wave',     icon:'🥶', tone:'mix',  dur:10, head:'한파특보 — 배달 수요 급증',               impact:{myeongdong:0.04, rider:0.03}, world:{fareMul:1.06}},
      {id:'min_wage',      icon:'💸', tone:'mix',  dur:10, head:'최저임금 인상안 발표',                   impact:{sinsung:-0.02, myeongdong:-0.03, rider:0.02}}
    ]
  },

  /* ---- 탈것 전시장 (Y 모터스) ---- */
  vehicles:[
    {id:'scooter', kind:'scooter', icon:'🛵', name:'기본 배달 스쿠터', sub:'기본 보유 · 무료', desc:'배달의 시작! B1 튜닝샵에서 속도·배달통을 업그레이드할 수 있어요.', price:0, max:14, accel:9.0, turn:2.0, brake:19, stars:1},
    {id:'bike', kind:'bike', icon:'🏍️', name:'서울 RR-1000 슈퍼바이크', sub:'스포츠 바이크 · 듀얼 헤드라이트', desc:'낮게 깔린 스포츠 포즈, 울리는 배기음! 기본 스쿠터보다 훨씬 빠른 가속과 최고속도.', price:1800000, max:38, accel:16, turn:1.75, brake:22, stars:3, color:'#e63946', accent:'#5ce1e6'},
    {id:'super', kind:'super', icon:'🏎️', name:'불로 SVJ', sub:'람보르기니 스타일 V12 슈퍼카', desc:'쐐기형 낮은 차체 · 대형 리어 윙 · 배기 불꽃! 서울 한복판을 가르는 압도적 V12 속도감.', price:12000000, max:56, accel:22, turn:1.55, brake:26, stars:5, color:'#a8e619', accent:'#d8ff3c'},
    {id:'heli', kind:'heli', icon:'🚁', name:'스카이원 H1 헬리콥터', sub:'하늘을 나는 비행 탈것', desc:'메인·테일 로터가 돌아가는 진짜 비행 헬기! ▲상승 ▼하강으로 강남·명동 야경 위를 날고, 착륙하면 하차할 수 있어요.', price:50000000, max:36, accel:13, turn:1.7, brake:18, stars:5, fly:true, color:'#1d2436', accent:'#ffd166'},
    /* ---- 💎 캐시 전용 한정판 (현금 ₩으로는 절대 구매 불가 · 오직 다이아로만!) ---- */
    {id:'sup_gold', kind:'super', gemOnly:true, gems:350, variant:'gold', icon:'🏎️', name:'골드 아벤타도르 LE', sub:'💎 캐시 전용 한정판 · 황금 크롬 + 언더글로우', desc:'전신 24K 골드 크롬 랩핑에 황금 언더글로우까지! 도로 위에서 가장 눈부신 V12 슈퍼카. 현금으로는 살 수 없고 오직 💎 다이아로만 구매할 수 있어요.', max:62, accel:24, turn:1.6, brake:28, stars:5, color:'#e6ae1f', accent:'#ffd257'},
    {id:'bike_cyber', kind:'bike', gemOnly:true, gems:220, variant:'cyber', icon:'🏍️', name:'사이버 드래곤 RR', sub:'💎 캐시 전용 한정판 · 네온 트레일 바이크', desc:'시안·마젠타 네온으로 빛나는 사이버 드래곤 슈퍼바이크. 뒤로 길게 번지는 네온 트레일이 밤거리를 수놓아요. 오직 💎 다이아로만!', max:44, accel:18, turn:1.85, brake:24, stars:5, color:'#151a33', accent:'#ff2fd0'},
    {id:'heli_royal', kind:'heli', gemOnly:true, gems:500, variant:'royal', icon:'🚁', name:'로열 크리스탈 H1', sub:'💎 캐시 전용 한정판 · 골드 로터 + 럭셔리 헬기', desc:'골드 로터와 크리스탈 장식이 반짝이는 왕실 전용 럭셔리 헬기. 하늘 위에서도 압도적인 존재감! 오직 💎 다이아로만 구매할 수 있어요.', max:40, accel:15, turn:1.8, brake:20, stars:5, fly:true, color:'#2a2150', accent:'#ffd700'}
  ],
  vehicleTrialSec:20,

  /* ---- 인형뽑기 경품: 캐릭터 얼굴·스킨 코스메틱 ---- */
  /* (시즌 한정 스킨은 D.seasonOutfits · 출석 체크로 지급) */
  cosmetics:[
    {id:'cos_pink', name:'핑크 볼터치', icon:'🌸', icon3:'', desc:'발그레 핑크 볼터치', color:'#ff7fae'},
    {id:'cos_star', name:'별빛 스티커', icon:'⭐', desc:'볼에 반짝이는 별 스티커', color:'#ffe066'},
    {id:'cos_cat', name:'고양이 귀 밴드', icon:'🐱', desc:'말랑 고양이 귀 + 수염', color:'#ffb3d1'},
    {id:'cos_ribbon', name:'핑크 리본 헤어핀', icon:'🎀', desc:'큰 리본 헤어핀', color:'#ff5c9a'},
    {id:'cos_sparkle', name:'반짝 별빛 눈', icon:'✨', desc:'눈가에 반짝이는 별빛', color:'#9ff0ff'},
    {id:'cos_halo', name:'천사 링', icon:'😇', desc:'머리 위 반짝 후광', color:'#fff2a8'}
  ],
  /* ---- 인형뽑기 경품: 아파트 랜덤 가구 ---- */
  furniture:[
    {id:'fur_neon', name:'네온 무드등', icon:'💜', desc:'핑크·시안 네온 조명', color:'#ff5c9a', kind:'neon'},
    {id:'fur_bear', name:'대형 곰인형', icon:'🧸', desc:'안아주고 싶은 대형 곰돌이', color:'#c49a6a', kind:'bear'},
    {id:'fur_rug', name:'별빛 러그', icon:'🌌', desc:'은하수 러그', color:'#5c6bd6', kind:'rug'},
    {id:'fur_plant', name:'행운의 몬스테라', icon:'🪴', desc:'싱그러운 대형 화분', color:'#2f9e6a', kind:'plant'},
    {id:'fur_chair', name:'게이밍 체어', icon:'🪑', desc:'레드 게이밍 의자', color:'#e63946', kind:'chair'},
    {id:'fur_juke', name:'레트로 주크박스', icon:'🎵', desc:'네온 주크박스', color:'#ffb454', kind:'juke'}
  ],

  /* ---- 입장 포탈 ---- */
  portals:[
    {id:'dept', x:20, z:-6.9, r:3.0, name:'신명백화점', sub:'B1 ~ 13F · 바로 입장', color:'#ffd166', labelY:7.4},
    {id:'restaurant', x:-24, z:-17.4, r:2.7, name:'명동칼국수', sub:'칼국수 · 만두', color:'#ffb454', labelY:6.4},
    {id:'realty', x:15, z:7.3, r:2.7, name:'한빛부동산', sub:'집 사기 · 모델하우스', color:'#5ce1e6', labelY:6.2},
    {id:'showroom', x:-12.5, z:-6.2, r:2.8, name:'Y 모터스 탈것 전시장', sub:'오토바이 · 슈퍼카 · 헬리콥터', color:'#c6ff4d', labelY:8.6}
  ],

  /* ---- v22 서울 10대 핫플 구역 (기존 4 + 신규 6: 종로·을지로·여의도·이태원·신림·잠실) ----
     label = 미니맵 구역명 좌표 · radar = 미니맵/폰네비 구역 색 사각형 [x1,z1,x2,z2] · radarBig = 기존 4구역(13px)
     payMul · tipMul = v21 구역별 배달 단가·팁 성향 */
  zones:[
    {id:'myeongdong', name:'명동', short:'명동', tagline:'네온 쇼핑', icon:'🏮', color:'#ffd166', accent:'#ff6b9d', lamp:'#ffdca0',
      label:{x:0, z:-30}, radar:[[-40,-40,40,40]], radarBig:true, blocks:[[-20,-20],[-20,20],[20,-20],[20,20]],
      payMul:1.00, tipMul:1.15, desc:'신명백화점 · 명동칼국수 · 크리스마스 트리'},
    {id:'seongsu', name:'성수동', short:'성수', tagline:'붉은 벽돌', icon:'🧱', color:'#ff7a45', accent:'#ffb06a', lamp:'#ffb070',
      label:{x:-56, z:-33}, radar:[[-80,-80,-40,40],[-40,-80,0,-40]], radarBig:true, blocks:[[-60,-60],[-60,-20],[-60,20],[-20,-60]],
      payMul:1.04, tipMul:1.00, desc:'소문난 성수감자탕 · 성수 소금빵 · 트리마제'},
    {id:'hongdae', name:'홍대·연남', short:'홍대', tagline:'청춘 거리', icon:'🎸', color:'#c77dff', accent:'#ff5c9a', lamp:'#ff8fd0',
      label:{x:56, z:-33}, radar:[[40,-80,80,40],[0,-80,40,-40]], radarBig:true, blocks:[[60,-60],[60,-20],[60,20],[20,-60]],
      payMul:0.96, tipMul:0.90, desc:'연남 과일모찌 · 홍대 타코 · 버스킹 광장'},
    {id:'gangnam', name:'강남·역삼', short:'강남', tagline:'테헤란로', icon:'🏙️', color:'#5ce1e6', accent:'#7fb8ff', lamp:'#9fd8ff',
      label:{x:0, z:60}, radar:[[-80,40,80,80]], radarBig:true, blocks:[[-60,60],[-20,60],[20,60],[60,60]],
      payMul:1.08, tipMul:1.20, desc:'강남 대물장어 · 강남 훠궈 · 테헤란로'},
    /* ===== v22 신규 6구역 (바깥 링) ===== */
    {id:'jongno', name:'종로', short:'종로', tagline:'빈대떡·김밥', icon:'🏯', color:'#ff4d5e', accent:'#ffd166', lamp:'#ff9a8a',
      label:{x:-78, z:-100}, radar:[[-128,-128,-40,-80],[-128,-80,-80,-40]], blocks:[[-100,-100],[-60,-100],[-100,-60]],
      payMul:0.97, tipMul:0.90, desc:'광장시장 빈대떡·마약김밥 · 익선동 한옥골목'},
    {id:'euljiro', name:'을지로', short:'을지로', tagline:'힙지로·노포', icon:'🍶', color:'#ffa94d', accent:'#5c7cfa', lamp:'#ffc27a',
      label:{x:20, z:-96}, radar:[[-40,-128,80,-80]], blocks:[[-20,-100],[20,-100],[60,-100]],
      payMul:0.98, tipMul:1.00, desc:'을지로 노포 골뱅이 · 힙지로 포차 · 인쇄골목'},
    {id:'yeouido', name:'여의도', short:'여의도', tagline:'야경 힐링', icon:'🌉', color:'#38d9a9', accent:'#9be7ff', lamp:'#8fe3d0',
      label:{x:-102, z:26}, radar:[[-128,-40,-80,128]], blocks:[[-100,-20],[-100,20],[-100,60],[-100,100]],
      payMul:1.02, tipMul:0.90, desc:'여의도 한강공원 · 한강라면 · 야경'},
    {id:'itaewon', name:'이태원', short:'이태원', tagline:'언덕 카페', icon:'🌍', color:'#e64980', accent:'#ffd43b', lamp:'#ff9ec4',
      label:{x:102, z:-62}, radar:[[80,-128,128,0]], blocks:[[100,-100],[100,-60],[100,-20]],
      payMul:1.03, tipMul:1.15, desc:'이태원 글로벌 스트리트 · 한남동 언덕 카페'},
    {id:'sillim', name:'신림', short:'신림', tagline:'순대타운', icon:'🍢', color:'#4c6ef5', accent:'#ff8787', lamp:'#9aa8ff',
      label:{x:-18, z:102}, radar:[[-80,80,40,128]], blocks:[[-60,100],[-20,100],[20,100]],
      payMul:0.92, tipMul:0.80, desc:'신림 순대타운 · 샤로수길 · 원룸촌'},
    {id:'jamsil', name:'잠실', short:'잠실', tagline:'타워 뷰', icon:'🎡', color:'#a9e34b', accent:'#74c0fc', lamp:'#c6f07a',
      label:{x:82, z:80}, radar:[[80,0,128,128],[40,80,80,128]], blocks:[[100,20],[100,60],[100,100],[60,100]],
      payMul:1.05, tipMul:1.10, desc:'잠실·송리단길 · 제이타워 뷰 · 석촌호수'}
  ],

  /* ---- v15 동네 힐링 스팟(포토 스팟) — 근처에 멈추면 은은한 토스트 + ⚡ 기력 +15 & 힐링 엽서 한 줄 (스팟당 하루 1회 · localStorage) ---- */
  healSpots:[
    {id:'md_namsan', zone:'myeongdong', name:'남산뷰 벤치', short:'남산뷰 벤치', icon:'🌌', color:'#ffd166', x:-7.6, z:21.2, r:6.5,
      line:'남산타워 불빛이 네온 거리 너머로 조용히 떠 있다'},
    {id:'ss_terrace', zone:'seongsu', name:'성수 붉은벽돌 카페 테라스', short:'카페 테라스', icon:'🧱', color:'#ff7a45', x:-50.4, z:-27.6, r:7.4,
      line:'붉은 벽돌 사이로 따뜻한 스트링 불빛이 새어 나온다'},
    {id:'hd_busking', zone:'hongdae', name:'홍대 버스킹 광장', short:'버스킹 광장', icon:'🎸', color:'#c77dff', x:66.5, z:29.2, r:7.6,
      line:'기타 소리가 밤공기에 잔잔히 번진다'},
    {id:'gn_view', zone:'gangnam', name:'강남 밤야경 전망대', short:'야경 전망대', icon:'🌃', color:'#5ce1e6', x:-50.4, z:51.2, r:7.8,
      line:'테헤란로의 불빛이 강물처럼 길게 흐른다'},
    /* ===== v22 신규 6구역 힐링 스팟 ===== */
    {id:'yd_hangang', zone:'yeouido', name:'여의도 한강공원 야경', short:'한강 야경', icon:'🌉', color:'#38d9a9', x:-100, z:100, r:9.5,
      line:'한강 위로 다리 불빛이 길게 번지고, 바람이 잠시 무거운 가방을 내려놓게 한다'},
    {id:'js_seokchon', zone:'jamsil', name:'석촌호수 야경', short:'석촌호수', icon:'🌊', color:'#a9e34b', x:52, z:104, r:7.5,
      line:'호수 수면에 타워 불빛이 흔들린다. 오늘도 서울은 반짝인다'},
    {id:'jj_hanok', zone:'jongno', name:'익선동 한옥 골목', short:'한옥 골목', icon:'🏯', color:'#ff4d5e', x:-92, z:-56, r:6.5,
      line:'기와지붕 아래 노란 전등이 한옥 골목을 데운다'},
    {id:'ej_hipjiro', zone:'euljiro', name:'힙지로 골목 네온', short:'힙지로', icon:'🍶', color:'#ffa94d', x:-12, z:-90, r:6.5,
      line:'낡은 골목에 옛 간판 불빛이 하나둘 켜진다'},
    {id:'it_namsan', zone:'itaewon', name:'이태원 언덕 남산뷰', short:'남산뷰', icon:'🌃', color:'#e64980', x:91, z:-50, r:7.0,
      line:'언덕 너머로 남산과 도심 불빛이 한눈에 내려다보인다'},
    {id:'sl_charosu', zone:'sillim', name:'샤로수길 골목 끝', short:'샤로수길', icon:'🍝', color:'#4c6ef5', x:-52, z:90, r:6.5,
      line:'대학가 원룸 불빛 사이로 맛집 간판이 하나씩 켜진다'}
  ],

  /* ---- 핫플 매장 (3D 건물 + 간판 + 어닝 + 쇼윈도 + 바닥 포탈 + 픽업지) ---- */
  hotspots:[
    // ===== 명동 =====
    {id:'gyoja', zone:'myeongdong', name:'명동교자', sub:'칼국수 · 만두 · SINCE 1966', icon:'🥟', color:'#ffd166', style:'brick', x:20, z:28.5, w:14, d:9, h:6.5, side:'S', awning:['#9b2335','#f4e9d8'], pickup:{x:20, z:36.5}},
    // ===== 성수동 =====
    {id:'gamjatang', zone:'seongsu', name:'소문난 성수감자탕', sub:'뼈해장국 · 24시 · 성수 본점', icon:'🍖', color:'#ff7a45', style:'brick', x:-51.5, z:-57, w:9, d:16, h:8.5, side:'E', awning:['#a3261b','#f4e6cc'], pickup:{x:-44.2, z:-57}},
    {id:'saltbread', zone:'seongsu', name:'성수 소금빵', sub:'SALT BREAD · 갓 구운 소금빵', icon:'🥐', color:'#ffd166', style:'shop', x:-65.5, z:-51, w:13, d:9, h:6.5, side:'S', awning:['#c98a2b','#fbf1dc'], pickup:{x:-65.5, z:-43.7}},
    {id:'specialty', zone:'seongsu', name:'성수 스페셜티 카페', sub:'SPECIALTY COFFEE · 핸드드립', icon:'☕', color:'#ffcf8a', style:'shop', x:-51.5, z:-13, w:9, d:13, h:7, side:'E', awning:['#6b4a2b','#efe2c8'], pickup:{x:-44.2, z:-13}},
    {id:'selectshop', zone:'seongsu', name:'성수 편집샵', sub:'SELECT SHOP · 팝업스토어', icon:'🛍️', color:'#ff9fc4', style:'brick', x:-64.5, z:-11, w:13, d:9, h:8, side:'S', awning:['#2c2c34','#e8e4dc'], pickup:{x:-64.5, z:-3.7}},
    {id:'pocha', zone:'seongsu', name:'을지로 골목포차', sub:'노포 포차 · 골목 안쪽', icon:'🍢', color:'#ffb454', style:'shop', x:-25, z:-51, w:15, d:9, h:5.5, side:'S', awning:['#b3401e','#f4e2c2'], pickup:{x:-25, z:-43.7}},
    {id:'popup', zone:'seongsu', name:'성수 팝업스토어', sub:'POP-UP · 성수 연무장길', icon:'🎪', color:'#ff5c8a', style:'shop', x:-51.5, z:12, w:9, d:11, h:6.5, side:'E', awning:['#1f8a94','#f2efe6'], pickup:{x:-44.2, z:12}},
    // ===== 홍대·연남 =====
    {id:'tteokbokki', zone:'hongdae', name:'신촌 떡볶이', sub:'즉석 떡볶이 · 튀김 · 순대', icon:'🌶️', color:'#ff5c5c', style:'shop', x:15, z:-51, w:13, d:9, h:6, side:'S', awning:['#b32020','#ffe9c8'], pickup:{x:15, z:-43.7}},
    {id:'izakaya', zone:'hongdae', name:'홍대 이자카야', sub:'IZAKAYA · 야키토리 · 사케', icon:'🍶', color:'#ff8a5c', style:'shop', x:11, z:-66, w:9, d:13, h:7, side:'W', awning:['#3a2233','#f0d8c0'], pickup:{x:3.7, z:-66}},
    {id:'mochi', zone:'hongdae', name:'연남 과일모찌', sub:'FRUIT MOCHI · 딸기 · 샤인머스캣 · 망고', icon:'🍑', color:'#ff7eb6', style:'shop', x:51, z:-55, w:9, d:16, h:7.5, side:'W', awning:['#e0567f','#fff0f4'], pickup:{x:43.7, z:-55}},
    {id:'strawcake', zone:'hongdae', name:'연남 딸기케이크', sub:'STRAWBERRY CAKE · 시즌 한정', icon:'🍰', color:'#ff5c8a', style:'shop', x:64, z:-51, w:12, d:9, h:6.5, side:'S', awning:['#d6336c','#fff0f0'], pickup:{x:64, z:-43.7}},
    {id:'taco', zone:'hongdae', name:'홍대 타코', sub:'TACO · 부리또 · 나초', icon:'🌮', color:'#ffd166', style:'shop', x:51, z:-14, w:9, d:13, h:6.5, side:'W', awning:['#d98a1f','#fff3c4'], pickup:{x:43.7, z:-14}},
    {id:'dessert', zone:'hongdae', name:'연남 디저트 카페', sub:'DESSERT · 푸딩 · 브라우니', icon:'🍮', color:'#c6a8ff', style:'shop', x:65, z:-11, w:12, d:9, h:7, side:'S', awning:['#6b4fa8','#f0e8ff'], pickup:{x:65, z:-3.7}},
    {id:'ramen', zone:'hongdae', name:'홍대 네온 라멘', sub:'RAMEN · 돈코츠 · 24시', icon:'🍜', color:'#ff6b9d', style:'shop', x:51, z:12, w:9, d:11, h:6.5, side:'W', awning:['#2a2340','#ffd6e6'], pickup:{x:43.7, z:12}},
    {id:'chicken', zone:'hongdae', name:'한강 치킨', sub:'CRISPY CHICKEN · 치킨 & 호프', icon:'🍗', color:'#ffcf5a', style:'shop', x:51, z:-28, w:9, d:10, h:6, side:'W', awning:['#a8322a','#f6e7c6'], pickup:{x:43.7, z:-28}},
    // ===== 강남·역삼 =====
    {id:'jangeo', zone:'gangnam', name:'강남 대물장어', sub:'JANGEO · 숯불 장어구이 · 1kg 대물', icon:'🐟', color:'#ffd166', style:'shop', x:-66, z:51, w:13, d:9, h:8, side:'N', awning:['#221a12','#e9c46a'], pickup:{x:-66, z:43.7}},
    {id:'bakery', zone:'gangnam', name:'압구정 베이커리', sub:'APGUJEONG BAKERY · 크루아상', icon:'🥖', color:'#ffe2a8', style:'shop', x:-51, z:62, w:9, d:13, h:7, side:'E', awning:['#b8892a','#fdf2dc'], pickup:{x:-43.7, z:62}},
    {id:'huoguo', zone:'gangnam', name:'강남 훠궈', sub:'HUOGUO · 마라 훠궈 · 양꼬치', icon:'🍲', color:'#ff4d4d', style:'shop', x:-25, z:51, w:15, d:9, h:8, side:'N', awning:['#9b1c1c','#ffe0c0'], pickup:{x:-25, z:43.7}},
    {id:'malatang', zone:'gangnam', name:'강남 마라탕', sub:'MALATANG · 사천 마라', icon:'🥡', color:'#ff7a45', style:'shop', x:-11, z:63, w:9, d:13, h:7, side:'E', awning:['#b3261e','#ffe6c8'], pickup:{x:-3.7, z:63}},
    {id:'gukbap', zone:'gangnam', name:'강남 24시 국밥', sub:'GUKBAP · 돼지국밥 · 24시', icon:'🍚', color:'#ffcf5a', style:'shop', x:13, z:51, w:12, d:9, h:7, side:'N', awning:['#7a3b1e','#f4e6cc'], pickup:{x:13, z:43.7}},
    {id:'donkatsu', zone:'gangnam', name:'강남 수제돈카츠', sub:'TONKATSU · 등심 · 안심', icon:'🍱', color:'#ffcf8a', style:'shop', x:51, z:56, w:9, d:13, h:7, side:'W', awning:['#3b2a1e','#f0dcb8'], pickup:{x:43.7, z:56}},
    // ===== v22 신규 6구역 — 유명 맛집 19곳 (전부 lite:true · 경량 간판) =====
    // ── 종로·광장시장 ──
    {id:'gwangjang_bindaetteok', zone:'jongno', name:'광장시장 빈대떡', sub:'BINDAETTEOK · 녹두빈대떡 · 칼국수', icon:'🥞', color:'#ff4d5e', style:'brick', x:-105, z:-104, w:13, d:9, h:6.5, side:'S', awning:['#8a1c2a','#ffe8c8'], pickup:{x:-105, z:-95}, lite:true},
    {id:'gwangjang_mayak', zone:'jongno', name:'광장시장 마약김밥', sub:'MAYAK GIMBAP · 꼬마김밥 · 튀김', icon:'🍙', color:'#ffd166', style:'shop', x:-65, z:-104, w:13, d:9, h:6, side:'S', awning:['#c98a2b','#fff3c4'], pickup:{x:-65, z:-95}, lite:true},
    {id:'jongno_hanok', zone:'jongno', name:'익선동 한옥포차', sub:'HANOK · 한옥 골목 · 전과 막걸리', icon:'🏯', color:'#ffc9a8', style:'brick', x:-104, z:-65, w:13, d:9, h:6.5, side:'E', awning:['#6b3a1e','#f6e2c4'], pickup:{x:-93.5, z:-65}, lite:true},
    // ── 을지로 (힙지로) ──
    {id:'eul_golbaengi', zone:'euljiro', name:'을지로 노포 골뱅이', sub:'GOLBAENGI · 골뱅이무침 · 24시 노포', icon:'🐚', color:'#ffa94d', style:'brick', x:-25, z:-104, w:13, d:9, h:6.5, side:'S', awning:['#8a3b1e','#f4e2c2'], pickup:{x:-25, z:-95}, lite:true},
    {id:'eul_hipbar', zone:'euljiro', name:'힙지로 골목바', sub:'HIPJIRO · 크래프트 맥주 · 노가리', icon:'🍺', color:'#ff8a3d', style:'brick', x:25, z:-104, w:13, d:9, h:7, side:'S', awning:['#2b2436','#ffb454'], pickup:{x:25, z:-95}, lite:true},
    {id:'eul_jeon', zone:'euljiro', name:'을지로 노포 전집', sub:'JEON · 해물파전 · 막걸리', icon:'🥘', color:'#ffd166', style:'shop', x:65, z:-104, w:13, d:9, h:6.5, side:'S', awning:['#b3401e','#f4e2c2'], pickup:{x:65, z:-95}, lite:true},
    // ── 여의도 한강공원 ──
    {id:'hangang_viewcafe', zone:'yeouido', name:'한강 뷰 카페', sub:'RIVER VIEW · 야경 창가석', icon:'☕', color:'#9be7ff', style:'glass', x:-105, z:-24, w:13, d:9, h:7, side:'E', awning:['#2c4a66','#e8f4ff'], pickup:{x:-93.5, z:-24}, lite:true},
    {id:'hangang_ramyeon', zone:'yeouido', name:'한강공원 편의점 라면', sub:'HANGANG RAMYEON · 즉석라면·자판기', icon:'🍜', color:'#38d9a9', style:'shop', x:-105, z:16, w:13, d:9, h:5.5, side:'E', awning:['#1f6f5e','#eafff5'], pickup:{x:-93.5, z:16}, lite:true},
    {id:'hangang_chimaek', zone:'yeouido', name:'여의도 치맥 포장마차', sub:'CHIMAEK · 한강 치킨·맥주', icon:'🍗', color:'#ffd166', style:'shop', x:-105, z:56, w:13, d:9, h:6, side:'E', awning:['#7a3b1e','#ffe8b0'], pickup:{x:-93.5, z:56}, lite:true},
    // ── 이태원·한남 ──
    {id:'itaewon_kebab', zone:'itaewon', name:'이태원 케밥집', sub:'KEBAB · 터키 케밥 · 할루미', icon:'🌯', color:'#e64980', style:'shop', x:105, z:-104, w:13, d:9, h:6, side:'W', awning:['#6b1e35','#ffe0ea'], pickup:{x:93.5, z:-104}, lite:true},
    {id:'itaewon_burger', zone:'itaewon', name:'이태원 수제버거', sub:'BURGER · 와규 버거 · 감자튀김', icon:'🍔', color:'#ff922b', style:'shop', x:105, z:-64, w:13, d:9, h:6.5, side:'W', awning:['#8a3b10','#ffedc8'], pickup:{x:93.5, z:-64}, lite:true},
    {id:'hannam_cafe', zone:'itaewon', name:'한남동 언덕 카페', sub:'HILL CAFE · 핸드드립 · 한강 뷰', icon:'☕', color:'#ffd43b', style:'glass', x:105, z:-24, w:13, d:9, h:7, side:'W', awning:['#4a3a1e','#fff3c8'], pickup:{x:93.5, z:-24}, lite:true},
    // ── 신림·샤로수길 ──
    {id:'sillim_charo', zone:'sillim', name:'샤로수길 파스타', sub:'CHAROSU-GIL · 트러플 파스타 · 와인', icon:'🍝', color:'#ff8787', style:'brick', x:-65, z:104, w:13, d:9, h:6.5, side:'N', awning:['#7a1e2a','#ffe6d8'], pickup:{x:-65, z:95}, lite:true},
    {id:'sillim_sundae', zone:'sillim', name:'신림 순대타운', sub:'SUNDAE · 찰순대 · 간 · 24시', icon:'🍢', color:'#4c6ef5', style:'shop', x:-25, z:104, w:13, d:9, h:6.5, side:'N', awning:['#2a3a7a','#e6ecff'], pickup:{x:-25, z:95}, lite:true},
    {id:'sillim_jokbal', zone:'sillim', name:'신림 원조 족발', sub:'JOKBAL · 앞발 · 막국수', icon:'🍖', color:'#ffa94d', style:'shop', x:25, z:104, w:13, d:9, h:6.5, side:'N', awning:['#6b3a1e','#ffe8c8'], pickup:{x:25, z:95}, lite:true},
    // ── 잠실·송리단길 ──
    {id:'songri_brunch', zone:'jamsil', name:'송리단길 브런치카페', sub:'BRUNCH · 팬케이크 · 라테', icon:'🥞', color:'#74c0fc', style:'glass', x:105, z:16, w:13, d:9, h:6.5, side:'W', awning:['#2f4a6b','#e8f4ff'], pickup:{x:93.5, z:16}, lite:true},
    {id:'songri_sushi', zone:'jamsil', name:'송리단길 오마카세', sub:'SUSHI · 오마카세 · 사케', icon:'🍣', color:'#a9e34b', style:'shop', x:105, z:56, w:13, d:9, h:7, side:'W', awning:['#1e2a1a','#e8ffd0'], pickup:{x:93.5, z:56}, lite:true},
    {id:'jtower_lounge', zone:'jamsil', name:'제이타워 뷰 라운지', sub:'J-TOWER VIEW · 123층 전망 · 야경', icon:'🗼', color:'#a9e34b', style:'glass', x:105, z:104, w:13, d:9, h:8, side:'W', awning:['#1e2a3a','#d8ffb0'], pickup:{x:93.5, z:104}, lite:true},
    {id:'seokchon_cafe', zone:'jamsil', name:'석촌호수 카페', sub:'LAKE VIEW · 호수 뷰 · 베이글', icon:'🥯', color:'#74c0fc', style:'shop', x:65, z:104, w:13, d:9, h:6, side:'N', awning:['#2f4a6b','#e8f4ff'], pickup:{x:65, z:95}, lite:true}
  ],

  /* ---- 배달 픽업/배달지 ---- */
  pickups:[
    {id:'kal', name:'명동칼국수', x:-24, z:-15.8, icon:'🍜', zone:'myeongdong'},
    {id:'cafe', name:'별빛카페', x:-12.5, z:-19.0, icon:'☕', zone:'myeongdong'},
    {id:'cake', name:'명동 케이크하우스', x:-26.4, z:24.2, icon:'🎂', cake:true, zone:'myeongdong'},
    {id:'foodcourt', name:'신명백화점 푸드코트', x:24.8, z:-7.2, icon:'🍱', zone:'myeongdong'}
  ],
  drops:[
    // 명동
    {id:'dept_side', name:'신명백화점 측면 입구', x:32.4, z:-20, icon:'🛍️', zone:'myeongdong'},
    {id:'plaza', name:'크리스마스 광장 트리 앞', x:-14.5, z:17, icon:'🎄', zone:'myeongdong'},
    {id:'realty', name:'한빛부동산', x:11.6, z:7.2, icon:'🏠', zone:'myeongdong'},
    {id:'food_alley', name:'명동 먹자골목', x:-24, z:-13, icon:'🥢', zone:'myeongdong'},
    // 성수동
    {id:'trimage', name:'성수 트리마제', x:-42.5, z:25, icon:'👑', zone:'seongsu'},
    {id:'arthall', name:'성수 아트홀', x:-78.5, z:-68, icon:'🎭', zone:'seongsu'},
    {id:'seongsu_stn', name:'성수역 2번 출구', x:-43, z:-3, icon:'🚇', zone:'seongsu'},
    {id:'jai', name:'한강자이 아파트', x:-25, z:-57.5, icon:'🏢', zone:'seongsu'},
    // 홍대·연남
    {id:'busking', name:'홍대 버스킹 광장', x:58.5, z:22, icon:'🎸', zone:'hongdae'},
    {id:'yeonnam_park', name:'연남 경의선숲길', x:61, z:-27.5, icon:'🌳', zone:'hongdae'},
    {id:'hongdae_stn', name:'홍대입구역 9번 출구', x:43, z:3, icon:'🚇', zone:'hongdae'},
    // 강남·역삼
    {id:'teheran', name:'테헤란로 오피스', x:25, z:57.5, icon:'🏢', zone:'gangnam'},
    {id:'gangnam_stn', name:'강남역 8번 출구', x:3, z:56, icon:'🚇', zone:'gangnam'},
    {id:'gangnam_bus', name:'강남 고속버스터미널', x:43, z:68, icon:'🚌', zone:'gangnam'},
    {id:'apgujeong', name:'압구정 로데오 거리', x:-43, z:70, icon:'🛍️', zone:'gangnam'},
    // v22 신규 6구역 배달지 18곳
    // 종로
    {id:'gwangjang_gate', name:'광장시장 입구', x:-60, z:-90, icon:'🏮', zone:'jongno'},
    {id:'jongno_jewel', name:'종로 보석거리', x:-100, z:-90, icon:'💍', zone:'jongno'},
    {id:'hanok_alley', name:'익선동 한옥골목', x:-100, z:-50, icon:'🏯', zone:'jongno'},
    // 을지로
    {id:'euljiro_hip', name:'힙지로 골목', x:-20, z:-90, icon:'🍻', zone:'euljiro'},
    {id:'euljiro_print', name:'을지로 인쇄골목', x:20, z:-90, icon:'🖨️', zone:'euljiro'},
    {id:'euljiro_3ga', name:'을지로3가역', x:60, z:-90, icon:'🚇', zone:'euljiro'},
    // 여의도
    {id:'hangang_park', name:'여의도 한강공원', x:-100, z:92, icon:'🌉', zone:'yeouido'},
    {id:'yeouido_office', name:'여의도 금융가 오피스', x:-100, z:30, icon:'🏢', zone:'yeouido'},
    {id:'yeouido_stn', name:'여의도역 5번 출구', x:-100, z:-10, icon:'🚇', zone:'yeouido'},
    // 이태원·한남
    {id:'itaewon_global', name:'이태원 글로벌 거리', x:100, z:-90, icon:'🌍', zone:'itaewon'},
    {id:'itaewon_stn', name:'이태원역 1번 출구', x:100, z:-50, icon:'🚇', zone:'itaewon'},
    {id:'hannam_hill', name:'한남동 언덕길', x:100, z:-10, icon:'🏡', zone:'itaewon'},
    // 신림·샤로수길
    {id:'sillim_stn', name:'신림역 3번 출구', x:-20, z:90, icon:'🚇', zone:'sillim'},
    {id:'charosu_gil', name:'샤로수길 입구', x:-60, z:90, icon:'🍝', zone:'sillim'},
    {id:'sillim_gosiwon', name:'신림 고시촌 원룸', x:20, z:90, icon:'🏘️', zone:'sillim'},
    // 잠실·송리단길
    {id:'jamsil_stn', name:'잠실역 8번 출구', x:100, z:28, icon:'🚇', zone:'jamsil'},
    {id:'jamsil_apt', name:'잠실 아파트 단지', x:100, z:68, icon:'🏢', zone:'jamsil'},
    {id:'seokchon_lake', name:'석촌호수 산책로', x:60, z:90, icon:'🌊', zone:'jamsil'}
  ],
  delivery:{
    base:18000, perM:100, signalBonus:5000, cakeBonus:15000, cakeTime:80,
    longMin:75, longPerM:180, superMin:150, superBonus:15000, longMax:200,
    violationFine:30000
  },
  /* ---- v82 신호위반 판정 완화 (신호등 밀도 49% 축소는 world.js W.hasSignal) ----
     redGrace: 빨간불로 바뀐 직후 관대 유예(초) — 유예 안에 교차로 진입하면 단속 0
     minViolationSpeed: 이 속도(m/s) 이하로 정지선을 살짝 밟으면 오탐 0
     cool: 위반 1회 뒤 재단속 쿨다운(초) — 연쇄 벌금 방지 */
  traffic:{ redGrace:3.5, minViolationSpeed:4.5, cool:4.0 },   // v85 — 빨간불 전환 유예 3.5초 · 단속 |속도|>4.5m/s · 쿨다운 4.0초 (구 1.8 / 3.6 / 3.0)

  /* ---- v16 현실 가계부 · 고정비/날씨 할증 ---- */
  ledger:{
    v: 1,
    kmPerM: 0.25,                 // 게임 1m = 실거리 0.25km (압축된 도시 스케일 보정)
    fuelPerKm: { scooter:45, bike:60, super:180, heli:1200 },   // 원/km (스쿠터 ~45원/km = 35km/L·1,600원/L)
    foodMinPerDay: 24000,         // 하루 최소 식비(끼니 3회 × 8,000원) — 실제 식사 지출이 적으면 차액을 '편의점·컵라면'으로 정산
    consumablesPerDay: 3000,      // 장갑·우의·배달통 세척 등 소모품
    repairPerDelivery: 1500,      // 배달 1건당 정비 적립금
    wearPerKm: 25,                // 타이어·브레이크 패드 마모 적립 (원/km)
    housing: {                    // 월 단위(원) → 일할 = round100((rent+mgmt)/30)
      none:      { name:'고시원 임시 숙소', rent:280000, mgmt:40000 },   // 무주택(homeId 없음) = 일박
      goshiwon:  { name:'고시원',   rent:280000, mgmt:40000 },
      oneroom:   { name:'원룸',     rent:420000, mgmt:60000 },
      officetel: { name:'오피스텔', rent:580000, mgmt:110000 },
      banpo:     { name:'반포자이', rent:0,      mgmt:300000 },          // 구매가=보증금 성격, 자가라 월세 0
      trimage:   { name:'성수 트리마제', rent:0,  mgmt:480000 }
    },
    peak: { windows:[[11*60, 14*60], [18*60, 22*60]], rate:0.15 },       // 점심 11:00~14:00 · 저녁 18:00~22:00
    weather: { rain: { rate:0.35 } },
    tip: { baseChance:0.12, rainChance:0.18, signalChance:0.05, normal:2000, rain:3000, longMul:1.5 },
    wet: { maxMul:0.90, accelMul:0.92, brakeMul:0.80, turnMul:0.88 },   // 비 오는 밤 주행 계수
    cancelAfterSec: { normal:240, rain:180 },                            // 수락 후 이 시간 초과 → 고객 취소
    review: { base:5.0, perViolation:-0.5, late:-1.0, min:1.0 },         // 배달 1건 리뷰 별점
    historyMax: 14                 // 최근 14게임일 보관
  },

  /* ---- v18 내 집 마련 계단 · 순자산 마일스톤 ---- */
  housing2: {
    v: 1,
    loanRate: 0.042,     // 연 4.2% (v17 rate_hike 속보 활성 시 +0.5%p)
    ltv: 0.60,           // 자가 구매 최대 대출 60%
    acqTax: 0.011,       // 취득세 1.1%
    sellFee: 0.02,       // 자가 매도 비용 2%
    restBuff: { monthly: 300, jeonse: 360, own: 420 },   // 단계별 기본 휴식 버프(초)
    milestones: [
      {v: 10000000,   name: '1천만 원',  icon: '🌱', sub: '첫 시드 완성'},
      {v: 50000000,   name: '5천만 원',  icon: '🏠', sub: '전세 보증금 한 장'},
      {v: 100000000,  name: '1억 원',    icon: '💼', sub: '내 집 마련 눈앞'},
      {v: 1000000000, name: '10억 원',   icon: '👑', sub: '서울 인생 역전'}
    ]
  },

  /* ---- v23 파킹통장 · 적금 (안전자산 1단계) ---- */
  savings: {
    v: 1,
    parking: {
      rate: 0.032,                 // 연 3.2% 일할 이자 (잔고 × 연이율 ÷ 365, 매일 자정/취침 입금)
      cap: 50000000,               // 파킹통장 한도 5,000만 원
      presets: [10000, 100000, 500000]   // 자유 입출금 1만 / 10만 / 50만 / 전액
    },
    installment: {
      rate: 0.040,                 // 연 4.0% 단리 만기 지급
      months: 6,                   // 6개월 만기
      daysPerMonth: 30,            // 게임일 30일 = 1개월
      monthlyOpts: [100000, 300000, 500000],   // 월 납입액 10만 / 30만 / 50만
      earlyPenalty: 0.5            // 중도 해지 시 이자 50% 차감
    },
    goal: { amt: 300000, mental: 3 }   // 🛟 비상금 30만 원 달성 1회 보상 (멘탈 +3)
  },

  /* ---- v24 신용점수 · 마이너스 통장 (비상금이 있으면 버티고, 없으면 빚진다) ---- */
  credit: {
    v: 1,
    startScore: 680,                       // 신용점수 시작값 (범위 0~1000)
    minScore: 0, maxScore: 1000,
    recoverCap: 850,                       // 무연체·무마통 정산 하루 +2 자연 회복 상한
    insTier: 700, insDiscount: 0.05,       // 신용 700↑ → 보험료 5% 추가 할인
    loanTier: 500, loanAdd: 0.01,          // 신용 500↓ → 주택 대출금리 +1.0%p (loanRateNow 한 곳에서만 가산)
    overdraft: { limit: 500000, apr: 0.12 },   // 한도 50만 원 · 연 12% 일할 이자 = round(잔액 × 0.12 ÷ 365)
    delta: { use: -10, fullRepay: 15, delinquent: -15, cleanDay: 2 }   // 마통 사용 1회 −10 · 전액 상환 +15 · 연체 −15 · 무연체·무마통 정산 +2
  },

  /* ---- v25 신용카드 · 할부 · 무연체 신용 회복 루틴 ---- */
  card: {
    v: 1,
    // 한도는 신용점수 연동: 700↑ 100만 / 500~699 50만 / 500↓ 25만 (creditScore 기준)
    limits: [{ min: 700, limit: 1000000 }, { min: 500, limit: 500000 }, { min: 0, limit: 250000 }],
    cycleDays: 30,                   // 30게임일마다 결제일 도래
    installmentMonths: 2,            // 무이자 2개월 할부 (100원 단위 반올림 · 마지막 회차 잔액 정산 → 합계 불일치 0)
    installmentMin: 100000,          // 카드에 올리는 금액이 10만 원 이상이면 2개월 할부 선택 가능
    penalty: 20,                     // 결제일 청구액 부족(카드 연체) → 신용 −20 · delinquencies++ · 미납 이월
    cleanDays: 30,                   // 무연체 30일 달성
    cleanBonus: 10,                  // → 신용 +10 회복 루틴 (상한 D.credit.recoverCap 850 · 절대 클램프 1000)
    historyMax: 12
  },

  /* ---- v26 차 할부 · 자동차 구매 현실화 1단계 (선수금 20% + 신용 연동 금리 + 원리금 균등 상환 + 연체 압류) ---- */
  vehicleLoan: {
    v: 1,
    downRate: 0.20,                  // 선수금 20% 즉시 현금 결제 (차값 × 20%) — 대상: 현금 구매 탈것(바이크·슈퍼카·헬기), 다이아 전용/무료 스쿠터 제외
    baseApr: 0.050,                  // 기본 연 5.0%
    goodTier: 700, goodApr: 0.045,   // 신용 700↑ → 연 4.5% (−0.5%p)
    badTier: 500, badApr: 0.090,     // 신용 500↓ → 연 9.0% (+4.0%p)
    months: 12,                      // 기본 12개월 (게임 30일 = 1개월 · 12회 완납 — 체감할 수 있게 빠른 기본값)
    monthOptions: [12, 36],          // 12개월 / 36개월 원리금 균등 상환 (100원 단위 반올림 · 마지막 회차 잔액 정산)
    cycleDays: 30,                   // 30게임일마다 결제일
    maxLoans: 1,                     // 동시 진행 할부 1건 제한
    penalty: 25,                     // 결제일 납입 부족(연체) → 신용 −25 · delinquencies++ · missCount++
    repoMiss: 3                      // 3회 연체 → 차량 압류/회수 (소유 제거 · 스쿠터 복귀 · 대출 종료)
  },

  /* ---- v27 자동차세 · 감가 · 등급별 보험 (차량 자산화 1단계) ----
     "차는 사는 순간부터 돈이 나가고(유지비·자동차세) 값이 떨어진다(감가)" — 대상은 현금 구매 탈것(bike·super·heli)만.
     무료 스쿠터·다이아 한정판(gemOnly)은 자동차세/감가/매각 제외, 스쿠터는 기존 유지비 그대로. */
  carLife: {
    v: 1,
    eligible: ['bike', 'super', 'heli'],
    depEveryDays: 30,                // 30게임일(=1개월)마다 감가
    depRate: 0.12,                   // −12% 복리 감가: value = round100(price × 0.88^monthsOwned)
    minRatio: 0.20,                  // 하한 = 차값의 20%
    taxCycleDays: 180,               // 180게임일(=6개월 · 연 2회)마다 자동차세
    tax: { bike: 15000, super: 120000, heli: 300000 },   // 등급별 세액(6개월마다)
    insDaily: { bike: 500, super: 2500, heli: 6000 },    // 등급별 보험 일할 가산(소유 최고 등급 1대만 적용 · 이중 부과 금지)
    tierRank: { bike: 1, super: 2, heli: 3 }
  },

  /* ---- v28 프리랜서 배달 라이더 세금 · 건강보험 ----
     "벌 때는 3.3% 떼이고, 한 달 뒤 지역건보 날아오고, 5월엔 종합소득세 고지서 날아온다"
     배달 완료 때 팁 제외 배달 수수료에서 3.3%(소득세 3.0% + 지방소득세 0.3%) 원천징수 → 30게임일마다 지역가입자 건강보험료 → 365게임일(연 1회)마다 종합소득세 정산(기납부 원천징수 공제). */
  taxLife: {
    v: 1,
    withholdRate: 0.033,             // 팁 제외 배달 수수료 × 3.3% 원천징수 (round100 · 기납부 세액 withheldYtd 누적)
    nhi: {                           // 🏥 지역가입자 건강보험료 — 30게임일(=1개월)마다 자동 출금
      cycleDays: 30,
      base: 15000,                   // 기본 정액
      incomeRate: 0.035,             // monthlyIncome × 3.5%
      assetRate: 0.0005,             // netAssets × 0.05% (netAssets = max(0, deposits + homeEquity + vehicleValue))
      min: 25000,                    // 하한 ₩25,000
      max: 350000,                   // 상한 ₩350,000
      penalty: 10                    // 현금 부족 미납 이월 → 신용 −10 · delinquencies++
    },
    incomeTax: {                     // 🧾 종합소득세 — 365게임일(=연 1회 · 5월 신고) 주기 간이 누진세율
      cycleDays: 365,
      expenseRate: 0.50,             // 경비율 50% 단순 적용 → 과세표준 = ytdIncome × 0.5
      bracket: 14000000,             // 1구간 상한 과세표준 ₩14,000,000
      rateLow: 0.06,                 // ≤ 14,000,000 → 6%
      rateHigh: 0.15,                // > 14,000,000 → 15% (누진: 14,000,000×6% = ₩840,000 + 초과분 × 15%)
      penalty: 15                    // 추가 납부 부족 시 unpaidTax 이월 → 신용 −15 · delinquencies++
    }
  },

  /* ---- v29 주택담보대출 원리금 상환 · 중도상환 1단계 ----
     "이자만 나가던 자가 대출 → 30게임일마다 원리금 균등 상환으로 원금이 진짜 줄고, 중도상환엔 수수료가 붙는다"
     대상: v18 자가 매수 대출(loan.p > 0). 전세·월세는 대출 없음(보증금 반환 구조 그대로).
     원리금 균등 상환(게임 30일 = 1개월) · 신용 연동 금리 700↑ 3.9% / 500~699 4.2% / 500↓ 5.2% ·
     연체 −25 · 3회 연체 경매(집 시세 85% 매각 → 대출 잔액 상환 후 차액 지급) · 중도상환수수료 1.2%. */
  mortgage: {
    v: 1,
    baseApr: 0.042,                  // 기본 연 4.2% (v18 기준)
    goodTier: 700, goodApr: 0.039,   // 신용 700↑ → −0.3%p = 연 3.9%
    badTier: 500, badApr: 0.052,     // 신용 500↓ → +1.0%p = 연 5.2%
    goodCut: 0.003,                  // 700↑ 우대 −0.3%p
    months: 240,                     // 기본 20년(240개월) — 게임 30일 = 1개월
    monthOptions: [120, 240, 360],   // 10년 / 20년 / 30년 원리금 균등 상환 (100원 단위 반올림 · 마지막 회차 잔액 정산 → 잔차 0)
    cycleDays: 30,                   // 30게임일마다 납입일
    prepayFeeRate: 0.012,            // 중도상환수수료 1.2% = 상환 원금 × 1.2% (round100)
    prepayPreset: 1000000,           // 중도상환 100만 프리셋
    penalty: 25,                     // 납입일 부족(연체) → 신용 −25 · delinquencies++ · missCount++
    auctionMiss: 3,                  // 3회 연체 → 경매(강제 매각)
    auctionRate: 0.85                // 경매가 = 집 시세 × 85% → 대출 잔액 상환 후 차액 지급 (부족분은 탕감)
  },

  /* ---- v30 주택 시세 변동 · 시세 차익 · 양도소득세 1단계 (부동산 자산화 2단계) ----
     "집값은 고정이 아니다 — 30게임일마다 오르고 내리고, 팔 때 양도세를 낸다"
     대상: stages.own이 있는 자가 매매 주택(원룸·오피스텔·반포자이·성수 트리마제 · 고시원 제외).
     index 초기 1.00 · 범위 0.75~1.65 · 매 30게임일마다 delta −4%~+6% (+ 금리 속보 편향: 인상 ↓ / 동결·호황 ↑).
     취득가 rec.boughtPrice · 현재 시세 homeMarketValue = round100(stages.own.price × index) · 평가손익 = 시세 − 취득가.
     매도 정산: 시세 − 중개수수료 2% − 양도세(1세대 1주택 & 보유 180일↑ 비과세 / 그 외 차익>0 → 22%) − 주담대 잔액. */
  homeMarket: {
    v: 1,
    cycleDays: 30,               // 30게임일(=1개월)마다 시세 갱신
    startIndex: 1.00,
    minIndex: 0.75,              // 시세 지수 하한
    maxIndex: 1.65,              // 시세 지수 상한
    minDelta: -0.04,             // 1주기 변동 폭 −4% ~ +6%
    maxDelta: 0.06,
    hikeBias: -0.03,             // 기준금리 인상 속보(rate_hike · newsFx().loanRateAdd > 0) 활성 시 하방 편향 −3%p
    goodBias: 0.02,              // 기준금리 동결(rate_hold) · 호황(관광객·성수 팝업) 활성 시 상방 편향 +2%p
    capitalTaxRate: 0.22,        // 간이 양도소득세율 22% = round100(gain × 0.22) (다주택 또는 보유 180일 미만 · gain > 0)
    exemptHoldDays: 180          // 1세대 1주택 비과세 최소 보유 게임일
  },

  /* ---- v32 보유세(재산세) 1단계 ----
     "집을 사면 매년 재산세 고지서가 날아온다 — 자가 소유 주택만, 전세·월세는 0원"
     대상: 자가 소유 주택(rec.stage === 'own')만 · 전세·월세는 보유세 0원.
     과세표준 = 현재 시세(homeMarketValue) × 공정시장가액비율(1주택 특례 0.45 · 다주택·일반 0.60).
     재산세 본세 = 간명 4구간 누진(6천만↓ 0.10% · 1.5억↓ 0.15% · 3억↓ 0.25% · 초과 0.40%) + 도시지역분 0.14% + 지방교육세(본세 20%).
     총합 산식 1개 = 본세 + 도시지역분 + 지방교육세 (round100 · 영수증과 실제 차감이 같은 금액 → 이중 차감 0).
     365게임일(=연 1회)마다 1회 부과 · settleLedgerDay ⑦ 순서 · 현금 부족 시 unpaidProp 이월 + 신용 −10. */
  propertyTax: {
    v: 1,
    cycleDays: 365,                // 365게임일(=연 1회)마다 1회 부과
    fairRatio: 0.60,               // 공정시장가액비율 — 다주택·일반
    fairRatioSingle: 0.45,         // 1주택 특례 — 자가 1채만 보유 시 0.45
    brackets: [                    // 간명한 현실 4구간 누진세율 — 상한(과세표준) · 세율
      {max: 60000000, rate: 0.0010},    // 6천만 원 이하 0.10%
      {max: 150000000, rate: 0.0015},   // 1.5억 원 이하 0.15%
      {max: 300000000, rate: 0.0025},   // 3억 원 이하 0.25%
      {max: Infinity, rate: 0.0040}     // 3억 원 초과 0.40%
    ],
    cityAreaRate: 0.0014,          // 도시지역분 0.14% (과세표준 기준)
    eduTaxRate: 0.20,              // 지방교육세 = 재산세 본세 × 20%
    penalty: 10                    // 현금 부족 미납 이월 → 신용 −10 · delinquencies++
  },

  /* ---- v33 전세보증보험(가상 HUG형) · 계약갱신 · 역전세 리스크 1단계 ----
     "전세는 2년 뒤 갱신이 오고, 집값이 내려가면 보증금을 못 돌려받는다 — 보증보험이 그걸 막아준다"
     대상: 전세 거주 주택(stage === 'jeonse')만 · 월세·자가는 해당 없음.
     전세보증보험(가상 HUG형): 보증료율 연 0.12% · 365게임일(=1년) 주기 · 가입 시 연 보증료 1회 일시 납부(일할 병기 · 이중 차감 0).
       가입 중 역전세/보증금 미반환 만기 이벤트에서 보증금 100% 보전 + 🧠 멘탈 방어.
     계약갱신: 730게임일(=2년) 주기 · 갱신 청구권 1회(renewalUsed) · 최대 +5% 보증금 상한.
     역전세 리스크: 현재 시세 × 0.85 < 전세 보증금 → ⚠️ 역전세 주의 · 미가입 만기 이벤트에서 보증금 일부(delayRate 30%) 지연 + 🧠 멘탈 −15.
     settleLedgerDay ⑧(기존 ①~⑦ 유지 · 365게임일마다 보증료 1회 자동 출금 · 멱등). */
  jeonseGuard: {
    v: 1,
    premiumRate: 0.0012,          // 보증료율 연 0.12% (연 보증료 = round100(보증금 × 0.12%))
    premiumCycleDays: 365,        // 365게임일(=1년)마다 연 1회 일시 납부 (일할 = 연 보증료 ÷ 365 병기 · 이중 차감 0)
    renewalCycleDays: 730,        // 계약갱신 주기 = 2년(730게임일)
    renewalMaxRaise: 0.05,        // 갱신 청구권 1회 — 보증금 최대 +5% 상한
    riskFactor: 0.85,             // 역전세 기준 = 현재 시세 × 85% < 전세 보증금
    delayRate: 0.30,              // 미가입 역전세 만기 이벤트 — 보증금 일부 지연(30%) 손실
    mentalPenalty: 15,            // 미가입 역전세 만기 이벤트 — 🧠 멘탈 −15 (가입 시 멘탈 방어)
    /* ---- v34 전세 퇴거·보증금 반환 2단계 ----
       중도 퇴거/이사 시 보증금 반환: 비역전세 또는 보증보험 유효 → 100% 즉시 반환.
       역전세 + 보증보험 미가입 퇴거 → 70% 즉시 입금 + 30% 반환 대기(pendingDeposit) · 30게임일 뒤 자동 회수(pendingReturnDay = day + 30).
       연체이자 없음 대신 🧠 멘탈 −10 · 실거주 목적 갱신 거절(집주인 실거주 통보) 시 이사/매수 강조 배지. */
    pendingRate: 0.30,            // 역전세+보험 미가입 퇴거 — 반환 대기(미수) 비율 30% · 즉시 반환 70%
    pendingDays: 30,              // 미수금 자동 회수까지 30게임일 (pendingReturnDay = day + 30)
    pendingMentalPenalty: 10,     // 퇴거 시 🧠 멘탈 −10 (연체이자 없는 대신)
    ownerOccupyBadge: '🏠 집주인 실거주 · 이사 준비 필요',   // 실거주 목적 갱신 거절 안내 배지
    /* ---- v39 반환 지연 이자 (역전세 임대인 반환 지연 보상) ----
       pendingDeposit 자동 회수(⑨) 시 지연 일수만큼 연 5% 일할 이자를 함께 지급(100원 반올림) — 주택임대차보호법상 지연반환 손해배상(차임 상당) 감각의 가상 보상.
       기준 일수 = pendingDays(30) + 회수일이 pendingReturnDay를 넘긴 초과 일수. 이자는 전세대출 선순위 상환 대상이 아닌 별도 현금 입금(이중 입금 0). */
    pendingInterestRate: 0.05,    // 반환 지연 이자 연 5% (일할 · 100원 반올림)
    /* ---- v40 집주인 실거주 통보·이사 D-N·이사 비용 이벤트·새 집 계약 연결 ----
       실거주 통보(ownerOccupy) → moveOutDay = 통보일 + moveOutDays(30게임일) 이사 D-N 카운트다운 · 기한 초과 시 자동 이사(패키지 선택 > 용달만 > 다운그레이드).
       이사 비용 패키지 3종: 📦 포장이사 800,000 + 입주청소 150,000 = 950,000 / 🚚 용달 250,000 + 입주청소 150,000 = 400,000 / 🧹 용달만 250,000 · 100원 반올림.
       새 전세·월세 계약 중개보수: 보증금 × 0.4%(1,000만 원 미만) / 0.3%(1,000만 원 이상) · round100 · 이사 후 첫 계약에만 1회(이중 차감 0).
       현금이 최소 패키지(용달만 250,000)에도 미치지 못하면 안전 다운그레이드: 원룸 월세(보증금 500,000) → 고시원 월세(보증금 100,000) → 반지하 임시 숙소(계약 0 · 무주택 일박) · 셀프 이사(비용 0).
       멘탈: 포장 −2 / 용달+청소 −4 / 용달만 −6 / 다운그레이드 −12 · 🗣️ 한 줄 블랙유머 토스트·가계부. */
    moveOutDays: 30,              // 실거주 통보 → 이사 기한 30게임일
    movePackingCost: 800000,      // 📦 포장이사
    moveVanCost: 250000,          // 🚚 용달이사
    moveCleanCost: 150000,        // 🧹 입주청소
    moveBrokerLow: 0.004,         // 전월세 중개보수 0.4% — 보증금 1,000만 원 미만
    moveBrokerHigh: 0.003,        // 전월세 중개보수 0.3% — 보증금 1,000만 원 이상
    moveBrokerCut: 10000000,      // 중개보수 구간 경계 보증금
    moveDowngradeMental: 12,      // 💸 현금 부족 다운그레이드 이사 🧠 멘탈 −12
    movePackages: [
      {id:'packing', ic:'📦', name:'포장이사 + 입주청소', packing:true, clean:true, mental:2,
        joke:'🗣️ "이삿짐센터 아저씨가 ‘짐이 적네요’라고 했다. 3년 살았는데 상자가 세 개다."'},
      {id:'van', ic:'🚚', name:'용달이사 + 입주청소', packing:false, clean:true, mental:4,
        joke:'🗣️ "용달 기사님이 ‘계단은 따로’라고 했다. 서울엔 공짜 계단이 없다."'},
      {id:'lite', ic:'🧹', name:'용달이사만 (청소는 직접)', packing:false, clean:false, mental:6,
        joke:'🗣️ "청소는 직접 하기로 했다. 보증금은 집주인이 돌려줬고, 허리는 내가 냈다."'}
    ],
    moveDowngradeJoke: '🗣️ "이삿짐보다 통장 잔고가 먼저 이사 갔다 — 고시원 사장님은 웃으며 예약금을 받았다."'
  },

  /* ---- v45 주거 4단계 — 이사 후 전입신고·확정일자·입주 체크리스트 (대항력·우선변제권 현실화) ----
     신규 전세·월세 입주(한빛부동산 새 계약 · v40 이사 완료 후 새 집 계약 · 다운그레이드 월세) 시 4항목 체크리스트 활성화 · 입주 D+7 마감 권장.
     ① 전입신고(주민센터/정부24) ₩0 → 대항력 확보 배지 + 🧠 멘탈 +2
     ② 확정일자 부여 ₩600(인지대) → 우선변제권 확보 배지 + 전세보증보험 가입 자격 강화(보증료 10% 할인 · jeonseGuardPremium)
     ③ 입주 하자·계량기 사진 기록 ₩0 → 퇴거 원상복구 분쟁/보증금 차감 방어 + 🧠 멘탈 +2 · 블랙유머 한 줄
     ④ 공과금·도시가스 명의 확인 ₩0 → 다음 달 관리비 깜빡임 방지
     4/4 올클리어 보너스: 💳 신용 +5 (1회 · 올클리어)
     현실 리스크: 미완료 상태로 D+7 경과 → ⚠️ 대항력 미확보 경고 배지 · 역전세/보증금 반환 분쟁 시 반환 대기 +15일 · 🧠 멘탈 −5 (v33/v34 정산에 자연 연동)
     확정일자 ₩600은 결제 시점 현금 차감 + 가계부 today.checklistCost(선불) → ledgerTotals에서 비용·prepaid 동시 반영(이중 차감 0) · netWorthParts 항등식 유지 */
  moveChecklist: {
    v: 1,
    deadlineDays: 7,             // 입주 후 D+7 마감 권장
    stampCost: 600,              // 📑 확정일자 부여 인지대
    stampDiscount: 0.10,         // 확정일자 완료 → 전세보증보험 보증료 10% 할인 (가입 자격 강화)
    residentMental: 2,           // 🏠 전입신고 완료 🧠 멘탈 +2
    snapMental: 2,               // 📷 하자·계량기 사진 기록 완료 🧠 멘탈 +2
    allClearCredit: 5,           // 🎉 4/4 올클리어 → 💳 신용 +5
    lateExtraDays: 15,           // ⚠️ D+7 미완료 + 역전세/보증금 반환 분쟁 → 반환 대기 +15게임일
    lateMental: 5,               // ⚠️ 같은 분쟁 → 🧠 멘탈 −5
    items: [
      {id:'resident', ic:'🏠', name:'전입신고', sub:'주민센터 · 정부24', cost:0, mental:2, badge:'대항력 확보',
        joke:'🗣️ "주민센터 번호표 뽑고 10분. 이 종이 한 장이 내 보증금을 지킨다 — 집주인이 아니라 법이 보증인이 된다."'},
      {id:'stamp', ic:'📑', name:'확정일자 부여', sub:'주민센터 · 인터넷등기소', cost:600, mental:0, badge:'우선변제권 확보',
        joke:'🗣️ "확정일자 600원. 커피 한 잔도 안 되는 돈이 보증금 순서를 바꾼다."'},
      {id:'snap', ic:'📷', name:'입주 하자·계량기 사진 기록', sub:'벽지·장판·수도·가스 계량기', cost:0, mental:2, badge:'원상복구 방어',
        joke:'🗣️ "찍어 둔 사진이 퇴거 날 내 통장을 지킨다 — 집주인은 기억이 아니라 사진을 본다."'},
      {id:'utility', ic:'💡', name:'공과금·도시가스 명의 확인', sub:'전기·수도·가스·관리비', cost:0, mental:0, badge:'관리비 방어',
        joke:'🗣️ "이사 온 김에 명의를 바꿨다. 안 바꿨으면 다음 달 청구서가 전 집 주인 이름으로 날아왔다."'}
    ]
  },

  /* ---- v59 이사 예약 — 포장이사 견적 3종 선택 & 입주일 D-N 예약 → D-0 자동 정산 → v45 체크리스트 자동 오픈 ----
     "이사는 날짜가 절반이다 — 손 없는 날은 비싸고, 용달은 허리가 낸다."
     ① 견적 3종: 📦 용달/반포장 ₩250,000(🧠 −3 · ⚡ −18 · 파손 35%) / 🚚 일반 포장이사 ₩750,000(🧠 −1 · ⚡ −6 · 파손 12%) /
        📅 손 없는 날 프리미엄 ₩1,100,000(🧠 +5 · ⚡ 0 · 파손 0%)
     ② 입주 희망일: 즉시 이사(0) / D-3 / D-5 / D-7 · 예약은 1건만(중복 예약 방지) · 구세이브 필드 없음 → 예약 없음 · 소급 차감 0
     ③ D-0 정산(settleLedgerDay → moveBookingSettle): 입주일 도착 시 이사비를 현금에서 1회 멱등 출금(이미 차감 → today.moveCost 선불 · 이중 차감 0)
        → 실제 계약·입주 전환(housingMoveIn) → 📋 v45 moveChecklist D+7 자동 오픈(startDay = D-0 · deadlineDay = D-0 + 7)
        · 현금 부족 시 한 단계 아래 견적(📦 용달/반포장)으로 자동 변경 · 그래도 부족하면 예약 무산(차감 0 · 위약금 0)
     ④ 취소·변경: D-2 이상 무료 · D-1 위약금 20% · 당일 위약금 30% (2단계 확인 · 블랙유머 토스트)
     ⑤ 저장: sr3d.housing.moveBooking(새 localStorage 키 0) · housingHub 마감 우선순위(EOD > 구상권 > 이사 예약 > v40 이사 기한 > 체크리스트 > 만기) */
  moveBooking: {
    v: 1,
    defaultQuoteId: 'packing',
    defaultDateId: 'd3',
    dateOptions: [
      {id:'now', days:0, label:'즉시 이사'},
      {id:'d3', days:3, label:'D-3'},
      {id:'d5', days:5, label:'D-5'},
      {id:'d7', days:7, label:'D-7'}
    ],
    freeCancelDays: 2,        // D-2 이상 남으면 무료 변경/취소
    penaltyD1: 0.20,          // D-1 취소·변경 위약금 = 견적가 × 20%
    penaltySame: 0.30,        // 당일 취소·변경 위약금 = 견적가 × 30%
    quotes: [
      {id:'van', ic:'📦', name:'용달/반포장', short:'용달/반포장', cost:250000, mental:-3, energy:-18, breakChance:0.35, breakRate:0.08,
        sub:'가장 저렴 · 사다리차 없이 손으로 — 기력·멘탈 소모',
        joke:'🗣️ "용달 아저씨는 계단에서 땀을 닦으며 말했다 — \'젊으니까 이 정도는 같이 들 수 있죠?\'"'},
      {id:'packing', ic:'🚚', name:'일반 포장이사', short:'일반 포장이사', cost:750000, mental:-1, energy:-6, breakChance:0.12, breakRate:0.05,
        sub:'무난한 기본 · 포장·운반·정리까지',
        joke:'🗣️ "포장이사 팀장이 \'깨지는 거 하나쯤은 있죠\'라고 했다. 그 하나가 내 그릇일 줄은 몰랐다."'},
      {id:'premium', ic:'📅', name:'손 없는 날 프리미엄', short:'손 없는 날', cost:1100000, mental:5, energy:0, breakChance:0, breakRate:0,
        sub:'손 없는 날 · 🧠 멘탈 +5 · 파손 0 · 기력 소모 0',
        joke:'🗣️ "손 없는 날에 이사했다. 손이 없으니 부러질 것도, 깨질 것도 없었다 — 통장만 얇아졌다."'}
    ],
    breakJokes: [
      '🗣️ "이삿짐센터가 파손 배상 동의서를 내밀었다 — 세상에 공짜 포장이사는 없다."',
      '🗣️ "그릇이 먼저 새 집에 도착했다. 조각조각해서."',
      '🗣️ "박스 하나가 취급주의를 무시했다. 반성이 안 보인다."'
    ],
    cancelFreeJokes: [
      '🗣️ "이삿짐센터 사장님이 \'네, 그럼요\'라고 했다 — 예약금도 위약금도 없이 그렇게 예약은 사라졌다."',
      '🗣️ "D-2 전 취소는 무료. 이삿짐센터도 사람 냄새가 난다."'
    ],
    cancelPenaltyJokes: [
      '🗣️ "하루 전 취소 — 이삿짐센터는 이미 마음속에서 짐을 다 쌌다. 위약금이 그 값을 청구했다."',
      '🗣️ "당일 취소는 이삿짐센터의 아침을 망쳤고, 내 통장이 그 사과를 대신했다."'
    ],
    failJoke: '🗣️ "이삿짐센터가 현장에서 발길을 돌렸다 — 잔금도 이사비도 없는데 짐은 누가 들 것인가."'
  },

  /* ---- v35 전세자금대출 1단계 (보증금 80% LTV · 신용 연동 금리 · 퇴거 선순위 상환) ----
     "전세 보증금도 빚으로 산다 — 퇴거하면 보증금에서 대출을 먼저 갚고 남은 돈만 손에 쥔다"
     대상: 전세 거주 주택(stage === 'jeonse')만 · 기존 housing rec.loan(자가 주담대)과 완전히 분리된 별도 D.jeonseLoan · sr3d.jeonseLoan (이중 차감 0).
     LTV 한도 = 보증금 × 최대 80% (100원 단위 내림) · 신용 연동 연 금리: 700↑ 3.6% / 500~699 4.2% / 500↓ 5.5%.
     이자 = round100(잔액 × 연금리 ÷ 365 × 30게임일) · 30게임일마다 1회 자동 출금(멱등) · 현금 부족 시 연체(overdueCount++ · 신용 −10).
     퇴거/해지 시 즉시 반환액에서 jeonseLoan 잔액 선순위 자동 상환 → 남은 차액만 현금 입금(v34 pendingDeposit과 정합 · 순자산 항등식 유지). */
  jeonseLoan: {
    v: 1,
    ltv: 0.80,                   // LTV 한도 — 보증금의 최대 80%
    goodTier: 700, goodApr: 0.036,   // 신용 700↑ → 연 3.6%
    baseApr: 0.042,              // 신용 500~699 → 연 4.2%
    badTier: 500, badApr: 0.055,     // 신용 500↓ → 연 5.5%
    cycleDays: 30,               // 30게임일(=1개월)마다 이자 자동 출금
    repayPreset: 1000000,       // 중도 일부 상환 100만 프리셋
    /* ---- v36 전세자금대출 2단계 (변동금리 · 저금리 대환 · 월세 전환) ----
       변동금리: 기준금리 속보(newsFx().loanRateAdd — 인상 +0.5%p / 인하 −0.5%p / 동결 0)를 계약 기준금리에 더해 납입일(30게임일)에 반영 · 하한/상한 클램프(하한 3.0% / 상한 6.5%).
       저금리 대환: 신용 개선(700↑ 3.6% 등) 또는 금리 인하 속보 시 현재 적용 금리보다 낮으면 1회 수수료(잔액 × 0.5% · 100원 반올림 · 최소 0)를 내고 즉시 전환 · 30게임일 쿨다운 · 같거나 높으면 불가. */
    varFloor: 0.030, varCap: 0.065,   // 변동금리 하한/상한 클램프
    varAddMax: 0.005,                 // 속보 가산 반영 한도(%p)
    refiFeeRate: 0.005,               // 대환 1회 수수료 = 잔액 × 0.5% (100원 반올림 · 최소 0)
    refiCooldownDays: 30,             // 대환 후 재대환까지 30게임일 쿨다운
    /* ---- v36 월세 전환: 월세 단계가 있는 집(원룸·오피스텔)은 그 월세 단계 조건 그대로, 없는 집(반포·트리마제)은 보증금 convKeepRate만 남기고 전환 차액을 전월세전환율 연 5%로 월세 산정 ---- */
    convKeepRate: 0.20,               // 월세 단계 없는 집 — 보증금 20% 유지 · 80%를 월세로 전환
    convAnnualRate: 0.05,             // 전월세전환율 연 5% (월세 = round100(전환 보증금 × 5% ÷ 12))
    /* ---- v37 전세자금대출 3단계 (변동금리 속보 알림 · 보증금 반환 지연 유예 · 같은 집 매수 전환) ----
       변동금리 속보 알림: 기준금리 인상/인하 속보(rate_hike/rate_cut) 발생 시 전세자금대출 보유자에게만 다음 이자 변동액 토스트 1회(속보 인스턴스 uid 멱등 · 동결 0).
       보증금 반환 지연 유예: pendingDeposit > 0 + 전세대출 잔액 > 0일 때 1회(30게임일) 납입 유예/만기연장 — nextPayDay +30 · 다음 1회 이자에 유예 가산금리 연 +0.5%p만 가산 · 연체/신용 하락 0 · pending 회수 시 잔여 대출 선순위 상환.
       같은 집 매수 전환: 전세 거주 중 같은 집 자가 매수 시 보증금 환급(역전세 70/30 규칙 그대로)에서 전세대출 선순위 상환 → 남은 금액만 자기자본 + 현금으로 보태 주담대(60%) 매수(housingMoveIn 'own' 재사용). */
    deferDays: 30,                    // 보증금 반환 지연 시 납입 유예 1회 = 30게임일(1 납입 주기)
    deferAprAdd: 0.005,               // 유예 가산금리 연 +0.5%p — 다음 1회 이자에만 가산(적용 금리 rate는 불변)
    deferMax: 1,                      // 납입 유예 횟수 — 대출 1건당 1회 한정
    /* ---- v39 전세 만기·갱신 2단계 (전세대출 만기 연장 · 보증금 인상분 추가 대출) ----
       만기 연장: 계약 갱신(renewalDay 730게임일) 시 전세대출 만기(maturityDay)도 새 갱신일(+730일)로 연장 · 소액 연장 수수료 = 잔액 × 0.1%(100원 반올림 · 최소 1,000원, 인지세 감각) · 갱신 1회당 1회(멱등 · 과거 소급 0).
       금리 재산정 옵션: 연장 시 현재 신용 구간 + 기준금리 속보 기준 금리(jeonseLoanRefiRate)가 현재 적용 금리보다 낮으면 재산정 선택 가능(기존 금리 유지 기본).
       보증금 인상분 추가 대출: 갱신으로 보증금이 오르면 새 보증금 기준 LTV 80% 한도를 재계산 → 추가 여력 = 새 한도 − 기존 잔액 · 인상분 중 추가 대출 = min(인상분, 추가 여력) → 기존 잔액 + 추가 대출 ≤ 새 보증금 × 80% 캡(초과 차단). */
    extFeeRate: 0.001,                // 만기 연장 수수료 = 잔액 × 0.1% (100원 단위 반올림)
    extFeeMin: 1000,                  // 만기 연장 수수료 최소 1,000원 (100원 단위)
    /* ---- v46 전세대출 연체 4단계 (v40.1 확장) — 이자 미납 → 연체 가산금리 · 신용 하락 · 보증보험 갱신 위험 · 대환/추가 대출 제한 ----
       이자 납입일(nextPayDay)에 현금이 부족하면 미납 이자(unpaidInterest)를 누적하고, 연체 기간 동안 연 +2.0%p 가산금리를 붙인다.
       연체 중에는 저금리 대환(v36)·추가 대출(v39)이 막히고, 연체 2회↑면 전세보증보험 갱신/신규 가입 경고 배지가 뜬다.
       연체 이자 1탭 완납 시 연체 상태 해제 + 가산금리 제거 + 신용 +10 회복(상한 850 · 완납 1회당 1회) · 미납 이자는 순자산에서 빚으로 차감. */
    penalty: 20,                      // v46 — 이자 출금 현금 부족(연체) → 신용 −20 (v24/v28/v29 정합) · delinquencies++
    delinqPenalty: 0.020,             // 연체 가산금리 연 +2.0%p (연체 기간 동안 잔액에 적용 · 변동금리 클램프와 별도로 가산)
    delinqMental: 6,                  // 🧠 멘탈 −6 (이자 미납 1회당)
    delinqRecoverCredit: 10,          // 연체 이자 완납 시 💳 신용 +10 회복 (상한 850 · 완납 1회당 1회)
    delinqWarnCount: 2,               // 연체 2회↑ → ⚠️ 대출 연체로 보증 갱신 위험 배지
    delinqJokes: [
      '🗣️ "은행은 30일을 기다려 주지 않는다 — 다음엔 가산금리가 대신 찾아온다."',
      '🗣️ "신용점수는 쌓는 데 1년, 연체 한 번에 하루면 충분했다."',
      '🗣️ "전세대출 이자도 압박한다 — 집주인만 바뀌었을 뿐이다."'
    ],
    /* ---- v49 전세대출 장기 연체 5단계 — 기한이익상실(EOD) 예고 · 긴급 분할상환 약정 · D-0 기한이익상실 ----
       연체가 eodCount(3회)에 이르면 🚨 기한이익상실 예고 — eodDays(15게임일) 안에 방어해야 한다.
       ① 연체 이자 일괄 완납(v46 1탭 완납 · 현금 충분 시 즉시 해제 · 신용 +10 회복)
       ② 긴급 분할상환 약정(v49 신규) — 미납 연체 이자의 20%(최소 ₩10,000) 계약금 + 🧠 멘탈 −4 → 연체 1회로 리셋 · EOD 예고 해제(D-30 약정 이행) · 보증 갱신 유예 1회(대출 1건당 1회 한정)
       ③ D-0 도달 → 기한이익상실: 💳 신용 −60 · 🧠 멘탈 −10 · 🚫 전세보증보험 365게임일 가입/갱신 거절 · 강제 퇴거(보증금에서 대출 선순위 상환 → 현금 부족 시 원룸 월세 → 고시원 월세 → 반지하 안전 이동 · 영구 게임오버·데이터 삭제 0) */
    eodCount: 3,                   // 연체 3회 누적 → 🚨 기한이익상실 예고 단계
    eodDays: 15,                   // 예고 후 D-15 → D-0 카운트다운(15게임일)
    eodCreditPenalty: 60,          // D-0 기한이익상실 시 💳 신용 대폭 하락 (−60)
    eodMental: 10,                 // D-0 시 🧠 멘탈 −10
    eodGuaranteeRefuseDays: 365,   // D-0 시 🚫 전세보증보험 가입/갱신 거절 기간(365게임일 = 1년)
    workoutRate: 0.20,             // 긴급 분할상환 약정 계약금 = 미납 연체 이자 × 20% (100원 반올림)
    workoutMin: 10000,             // 약정 계약금 최소 ₩10,000
    workoutDays: 30,               // 약정 후 약정 이행 기한 = 30게임일(1 납입 주기) — D-N 리셋
    workoutMax: 1,                 // 긴급 분할상환 약정 1회 한정(보증 갱신 유예 1회)
    workoutMental: 4,              // 약정 시 🧠 멘탈 −4
    eodJokes: [
      '🗣️ "은행은 세 번을 기다렸다 — 네 번째는 법원이 기다린다."',
      '🗣️ "기한이익상실 — 남은 빚 전부를 지금 갚으라는 뜻이다."',
      '🗣️ "보증은 종이 한 장, 신용은 1년이다."'
    ],
    workoutJoke: '🗣️ "은행은 마지막으로 \'분할\'이라는 이름의 계약서를 내밀었다 — 숨은 쉬되, 다음엔 늦지 마라."'
  },

  /* ---- v55 기한이익상실 후속 — 구상권 분할 상환 · 신용 회복 루프 ----
     월세 긴급 전환(또는 D-0 기한이익상실 강제 퇴거·이사) 시 보증금으로 전세대출을 전액 상환하고도 남는 잔여 원금(residualDebt)을
     🏦 기한이익상실 대위변제 / 구상권 상태로 이관한다(잔여 없으면 정상 종결).
     - 30게임일(1개월) 주기 원리금 균등 상환 · 기본 12개월 · 6/12/24개월 선택(첫 납입 전) · 100원 반올림 · 마지막 회차 잔액 정산 오차 0
     - 1탭 조기 상환(₩100,000 / ₩500,000 / 전액 완납) · 450ms 락 · 이중 차감 0 · 원금 직접 상환(수수료 0)
     - 3회 연속 성실 납부 또는 전액 완납 시 💳 신용 회복 보너스(상한 850) + 블랙유머 토스트 + 가계부 오늘/어제 영수증
     - 미납 시 ⚠️ 구상권 지연 경고 배지 + 💳 신용 패널티 + 🧠 멘탈 −4 (파괴적 게임오버 0 · 항상 회복 가능) */
  jeonseRecovery: {
    v: 1,
    apr: 0.065,                 // 구상권 대위변제 원리금 연 6.5% (은행 구상채권 감각)
    cycleDays: 30,              // 30게임일(1개월)마다 자동 출금
    termOptions: [6, 12, 24],   // 상환 기간 선택
    termDefault: 12,            // 기본 12개월 원리금 균등
    prepayPresets: [100000, 500000],   // 1탭 조기 상환 프리셋 (10만 / 50만 / 전액)
    streakForBonus: 3,          // 3회 연속 성실 납부
    streakCredit: 8,            // 3회 연속 성실 납부 → 💳 신용 +8 (상한 850)
    payoffCredit: 15,           // 전액 완납 → 💳 신용 +15 (상한 850)
    missCredit: 15,             // 미납(지연) → 💳 신용 −15
    missMental: 4,              // 미납 1회당 🧠 멘탈 −4
    lockMs: 450,                // 조기 상환 중복 클릭 락
    sourceLabels: {convert:'월세 긴급 전환', eod:'기한이익상실(D-0) 강제 퇴거', exit:'전세 퇴거·이사', toown:'자가 매수 전환'},
    startJoke: '🗣️ "대출은 갚았지만 은행은 잊지 않았다 — 이제 갚을 곳이 은행에서 \'구상권\'으로 바뀌었을 뿐이다."',
    streakJokes: [
      '🗣️ "은행이 처음으로 문자를 보냈다 — \'성실하시네요.\' 세상에, 칭찬이었다."',
      '🗣️ "신용점수는 냉정하지만, 세 번을 제때 내면 조금은 돌아본다."',
      '🗣️ "구상권도 사람 냄새가 난다 — 계약서대로만 갚으면 포인트가 오른다."'
    ],
    clearedJokes: [
      '🗣️ "다 갚았다. 은행은 서류 한 장을 더 보내왔다 — 이제 진짜 \'종결\'이라는 도장."',
      '🗣️ "기한이익상실로 시작한 루프가 완납으로 끝났다 — 신용은 천천히, 하지만 확실히 돌아온다."'
    ],
    missJokes: [
      '🗣️ "구상권은 잊지 않는다 — 이번 달이 밀리면 다음 달은 두 배의 마음으로 찾아온다."',
      '🗣️ "성실 납부 연속 기록이 0이 됐다. 다시 세면 된다 — 세 번이면."'
    ]
  },

  /* ---- v47 달리기 피로·숨참 체감 & 기력 회복 루프 (v44.1 폴리싱) ----
     v44에서 Running 클립(×1.35)만 붙고 기력 소모가 +0.085/s라 사실상 무한 전력질주가 가능했다.
     이제 Running 상태(도보·실내 전력질주)에서는 기력이 drain/s 씩 빠르게 소모되고,
     exhaustAt 이하로 떨어지면 강제 Walking + 숨참 잠금. 잠금은 recoverAt 이상 회복해야 풀린다(히스테리시스 · 깜빡임 0).
     잠금 중에는 걷기(restWalk/s)·제자리 휴식(restIdle/s)으로 숨을 고르고, 기존 회복 수단(아메리카노 +22 · 힐링 스팟 +15 · 식사 +8~25 · 영화 +25 · 취침 100)이
     recoverAt을 넘기면 즉시 해제된다. 설렘 버프(v31 −20%)·포만감/영화 버프(기력 소모↓)도 달리기 소모에 그대로 정합된다. */
  stamina: {
    drain: 2.2,        // 달리기(Running) 중 기력 소모 /초 — 기력 100→12(숨참)까지 약 40초 · 기본 걷기 0.045/s 대비 뚜렷한 피로
    dateMul: 0.8,      // 💖 v31 설렘 버프 — 달리기 기력 소모 −20% (2.2 → 1.76/s)
    mealMul: 0.5,      // 🍜 포만감 버프 — 기력 소모↓ ×0.5 (2.2 → 1.1/s)
    cineMul: 0.5,      // 🍿 영화 버프 — 기력 소모 절반 ×0.5 (2.2 → 1.1/s)
    exhaustAt: 12,     // 이 이하로 떨어지면 강제 Walking + 숨참 잠금(토스트)
    recoverAt: 25,     // 이 이상 회복해야 Running 재진입 가능 (히스테리시스 12↔25 · 깜빡임 0)
    restWalk: 0.9,     // 숨참 잠금 중 걸으며 숨 고르기 회복 /초 (12→25 약 14초)
    restIdle: 2.6,     // 숨참 잠금 중 제자리/탈것 휴식 회복 /초 (12→25 약 5초)
    hintCool: 2.5      // 숨참 중 달리기 재시도 안내 토스트 쿨다운(초)
  },

  /* ---- v19 현실 세태 랜덤 이벤트 · 멘탈/평판 ---- */
  life: {
    v: 1,
    startMental: 70, startRep: 60,
    lowMental: 20, lowDecayAdd: 0.015, lowSpeedMul: 0.97,   // 멘탈 ≤ 20: 기력 소모 ↑ · 최고속도 −3%
    repTipK: 0.001,                                          // 평판 100 → 팁 확률 +4%p · 0 → −6%p
    sleepMental: 5,                                          // 취침 멘탈 +5
    firstDelay: 25, gap: [24, 42], idleGap: [18, 30], logMax: 20
  },

  /* ---- v20 주유(연료 게이지 · 주유소/호출) ---- */
  fuel: {
    pricePerL: 1600,                                  // v17 oil_spike 속보 활성 시 ×1.15
    tankL: {scooter:8, bike:14, super:55},            // 헬기는 주유 없음
    kmPerL: {scooter:35, bike:26, super:9},           // 1600/35≈45.7 · /26≈61.5 · /9≈177.8 원/km (v16 fuelPerKm와 정합)
    warnPct: 20, callFee: 2000, dryMul: 0.45
  },

  /* ---- v20 정비 상태 (정비소) ---- */
  vehicleUpkeep: { condPerKm: 0.06, warnCond: 30, lowCond: 10, lowMul: 0.90, repairPerPt: 400, violationCond: 2, accidentCond: 8 },

  /* ---- v20 보험 (무사고 7일 할인 · 사고 처리) ---- */
  insurance: { monthly: 60000, discountPerLvl: 0.15, maxLvl: 3, streakDays: 7, accidentFine: 30000, accidentRep: 3, overspeedFine: 30000, overspeedRep: 1 },

  /* ---- v19 현실 세태 랜덤 이벤트 28종 (세태 22종 + 주유·정비·보험 6종) ---- */
  events: [
    /* ===== v19 — 현실 세태 22종 ===== */
    {id:'wedding', icon:'💒', title:'축의금, 얼마 내지?', w:2, cd:12,
     text:'대학 동기 결혼식 초대장이 왔다. 통장 잔고를 보니 마음이 조금 무겁다.',
     c:[{t:'10만 원 — 마음만은 진심', fx:{cash:-100000, rep:1, mental:1}, r:'축의금 10만 원. 오랜만에 웃으며 축하했다.'},
        {t:'20만 원 — 요즘 물가라 어쩔 수 없다', fx:{cash:-200000, rep:3, mental:2}, r:'20만 원. 식권과 답례품까지 챙겨 왔다. 지갑은 얇아졌지만 마음은 든든하다.'},
        {t:'못 간다 — 축하 문자만', fx:{rep:-3, mental:-2}, r:'축하 문자 한 통. 미안한 마음이 조금 남는다.'}]},
    {id:'flat_tire', icon:'🛞', title:'타이어 펑크!', cd:6, when:{minDeliveries:3, vehicle:['scooter','bike','super']},
     text:'출발하자마자 뒷바퀴가 퍽— 타이어가 펑크 났다.',
     c:[{t:'근처 수리점에 맡긴다', fx:{cash:-35000, energy:-8, mental:-3, cond:-5}, r:'때운 타이어. 정비소 아저씨가 공기압까지 봐 줬다.'},
        {t:'셀프로 임시 조치한다', fx:{cash:-12000, energy:-16, mental:-5, cond:-10}, r:'임시 조치로 버텼다. 다음 주엔 제대로 가야지.'}]},
    {id:'regular_boss', icon:'🍲', title:'단골 사장님의 서비스', cd:8, when:{minDeliveries:5},
     text:'단골집 사장님이 \'고생했어요\'라며 만두 한 접시를 건넸다.',
     c:[{t:'고맙게 먹는다', fx:{hunger:25, energy:12, mental:6, rep:2}, r:'갓 쪄 낸 만두. 이런 맛에 오늘도 달린다.'},
        {t:'다음에도 올게요', fx:{mental:4, rep:3}, r:'사장님이 웃으며 손을 흔들었다.'}]},
    {id:'stock_crash', icon:'📉', title:'주가 급락 — 멘탈 흔들림', w:2, cd:4, when:{stockDown:true},
     text:'보유 종목이 빨간 불이다. 차트를 보니 숨이 턱 막힌다.',
     c:[{t:'폰을 덮고 자러 간다', fx:{mental:5, energy:-2}, r:'빨간 불판을 닫았다. 길 위에선 차트보다 신호등이 먼저다.'},
        {t:'물타기로 불을 붙인다', fx:{cash:-80000, mental:-6}, r:'존버의 시작. …아직 아무도 모른다.'}]},
    {id:'mom_call', icon:'📞', title:'부모님 안부 전화', w:2, cd:6,
     text:'문득 휴대폰을 보니 어머니의 부재중 전화가 세 통.',
     c:[{t:'전화드린다', fx:{mental:8, rep:1, energy:-2}, r:'\'밥은 먹고 다니냐\'는 말에 괜히 코끝이 시큰했다.'},
        {t:'바쁘다고 나중에', fx:{mental:-4}, r:'나중에… 나중에. 그 나중이 잘 오지 않는다.'}]},
    {id:'rent_day', icon:'🧾', title:'월세 납부일', cd:9, when:{housingStage:['monthly','none']},
     text:'월세 낼 날이다. 통장에서 빠져나갈 생각에 한숨이 나온다.',
     c:[{t:'이번 달도 무사히 낸다', fx:{mental:-2, rep:1}, r:'월세는 어김없이 나간다. 그래도 돌아갈 방이 있다.'}]},
    {id:'utility_bill', icon:'⚡', title:'전기·가스 고지서', cd:10,
     text:'겨울 난방비 고지서가 예상보다 두툼하게 왔다.',
     c:[{t:'즉시 납부한다', fx:{cash:-28000, mental:-3}, r:'−28,000원. 내일은 양말 한 켤레 더 신고 나가자.'},
        {t:'분할 납부를 신청한다', fx:{cash:-14000, mental:-4}, r:'두 번에 나눠 내기로 했다. 다음 달은 조금 더 아껴야지.'}]},
    {id:'reunion', icon:'🥂', title:'동창 모임 회비', cd:8,
     text:'동창 모임에서 회비 5만 원을 걷는다.',
     c:[{t:'간다', fx:{cash:-50000, mental:4, rep:2, energy:-5}, r:'오랜만에 웃다 왔다. 지갑은 얇아져도 기분은 좋다.'},
        {t:'이번엔 패스', fx:{mental:-2, rep:-1}, r:'단체 사진 속 빈자리를 보며 휴대폰을 내려놓았다.'}]},
    {id:'cat_delivery', icon:'🐈', title:'배달 가방 속 손님',
     text:'배달 가방을 열었더니 고양이 간식을 시킨 손님의 편지가 들어 있었다.',
     c:[{t:'살짝 웃어 준다', fx:{mental:5, rep:1}, r:'\'우리 애가 좋아해요\'라는 문구에 피식 웃음이 났다.'}]},
    {id:'customer_thanks', icon:'🙇', title:'고객의 한마디',
     text:'엘리베이터에서 \'오늘도 감사합니다\'라는 말을 들었다.',
     c:[{t:'고개를 숙인다', fx:{mental:6, rep:2}, r:'한마디가 하루를 바꾼다.'}]},
    {id:'rain_wet', icon:'🌧️', title:'폭우 배달 — 젖은 가방', w:2, cd:5, when:{rain:true},
     text:'폭우가 쏟아진다. 배달 가방이 흠뻑 젖었다.',
     c:[{t:'우비를 챙겨 다시 달린다', fx:{energy:-8, mental:-2, rep:2}, r:'젖은 채로 달렸다. 그래도 약속은 지켰다.'},
        {t:'편의점에서 방수봉투를 산다', fx:{cash:-3000, mental:1}, r:'3,000원짜리 봉투. 오늘은 그게 제일 똑똑했다.'}]},
    {id:'safety_sms', icon:'📲', title:'라이더 안전운전 문자',
     text:'관할서에서 안전운전 캠페인 문자가 왔다.',
     c:[{t:'확인하고 안전운전한다', fx:{rep:2, mental:1}, r:'빨간 불에서는 꼭 멈추자. 오늘도 무사고.'}]},
    {id:'busking', icon:'🎸', title:'버스킹 광장', when:{zone:'hongdae'},
     text:'홍대 버스킹 광장에서 기타 소리가 흘러나온다.',
     c:[{t:'잠깐 듣는다', fx:{mental:6, energy:4}, r:'한 곡 듣고 나니 발걸음이 가벼워졌다.'},
        {t:'지나간다', fx:{mental:1}, r:'노래는 뒤에 두고 달린다.'}]},
    {id:'popup_goods', icon:'🎪', title:'성수 팝업 굿즈 유혹', when:{zone:'seongsu'},
     text:'성수 팝업스토어에서 오늘만 파는 굿즈를 판다.',
     c:[{t:'산다', fx:{cash:-30000, mental:5}, r:'가방에 붙인 굿즈 스티커. 나만 아는 작은 사치.'},
        {t:'구경만 한다', fx:{mental:1}, r:'사진만 찍고 나왔다. 충동구매는 막았다.'}]},
    {id:'pocha', icon:'🍢', title:'퇴근길 포장마차',
     text:'퇴근길 포장마차의 오뎅 국물이 유난히 땡긴다.',
     c:[{t:'오뎅 한 그릇', fx:{cash:-12000, hunger:22, energy:8, mental:4}, r:'뜨끈한 국물에 하루가 녹는다.'},
        {t:'참는다', fx:{mental:-1}, r:'참았다. 내일은 먹어도 되지.'}]},
    {id:'health_bill', icon:'📮', title:'건강보험·국민연금 고지서', w:2, cd:14, when:{minDay:26},
     text:'프리랜서로 사는 대가는 고지서로 온다.',
     c:[{t:'납부한다', fx:{cash:-45000, mental:-3, rep:1}, r:'−45,000원. 국민이 되는 값은 은근히 비싸다.'},
        {t:'분납을 신청한다', fx:{cash:-15000, mental:-2}, r:'나눠 내기로 했다. 다음 달 고지서가 조금 더 무거워졌다.'}]},
    {id:'phone_crack', icon:'📱', title:'휴대폰 액정 파손',
     text:'주머니 속에서 떨어진 휴대폰 액정에 금이 갔다.',
     c:[{t:'바꾼다', fx:{cash:-60000, mental:-2}, r:'새 액정. 내비게이션이 다시 선명해졌다.'},
        {t:'필름 붙이고 버틴다', fx:{cash:-8000, mental:-4}, r:'금 간 화면으로도 길은 보인다. 당분간 이대로.'}]},
    {id:'secondhand', icon:'📦', title:'중고 거래',
     text:'안 쓰는 물건을 동네 장터에 올려 두었더니 연락이 왔다.',
     c:[{t:'판다', fx:{cash:25000, mental:2}, r:'+25,000원. 안 쓰던 물건이 시드 머니가 됐다.'},
        {t:'그냥 둔다', fx:{mental:1}, r:'언젠가 쓸지도 모르지.'}]},
    {id:'gym_pass', icon:'🏋️', title:'헬스장 3개월권',
     text:'동네 헬스장에서 3개월권 이벤트를 한다.',
     c:[{t:'등록한다', fx:{cash:-40000, mental:8}, r:'내일부터 상체를 해 보자. 일단 등록은 했다.'},
        {t:'홈트한다', fx:{mental:1}, r:'유튜브 운동 영상 하나 구독했다.'}]},
    {id:'cold_pack', icon:'🥶', title:'한파 속 배달',
     text:'찬바람이 얼굴을 때린다. 손끝이 시리다.',
     c:[{t:'핫팩을 챙긴다', fx:{cash:-3000, energy:6, mental:2}, r:'주머니 속 핫팩. 작은 온기가 하루를 버티게 한다.'},
        {t:'그냥 간다', fx:{energy:-6}, r:'손이 곱았지만 배달은 끝냈다.'}]},
    {id:'parent_allowance', icon:'💸', title:'부모님 용돈', cd:14,
     text:'이번 달 부모님 용돈을 보낼 날이다.',
     c:[{t:'보낸다', fx:{cash:-100000, mental:7, rep:2}, r:'계좌 이체 후 걸려온 전화. "고생 많지?" 괜히 울컥했다.'},
        {t:'다음 달에 보낸다', fx:{mental:-4}, r:'미안함이 오래 남았다.'}]},
    {id:'parcel_lost', icon:'📦', title:'택배 분실 안내',
     text:'주문한 물건이 분실됐다며 보상 안내 문자가 왔다.',
     c:[{t:'문의한다', fx:{energy:-5, cash:15000}, r:'환불 15,000원 확인. 전화 한 통의 값.'},
        {t:'포기한다', fx:{mental:-3}, r:'그냥 잊었다. 기분이 조금 상한다.'}]},
    /* ===== v20 — 주유·정비·보험 6종 ===== */
    {id:'battery_dead', icon:'🔋', title:'배터리 방전', cd:8, when:{condBelow:50},
     text:'시동이 힘없이 걸린다. 배터리가 방전된 것 같다.',
     c:[{t:'점프 케이블로 시동한다', fx:{cash:-25000, cond:5, energy:-8}, r:'한 통에 다시 살아났다. 다음엔 새 배터리를 봐야지.'},
        {t:'푸시로 시동을 건다', fx:{energy:-15, cond:-5}, r:'한참을 밀고 나서야 시동이 걸렸다. 허리 조심.'}]},
    {id:'pothole', icon:'🕳️', title:'웅덩이 충격 — 핸들 떨림', cd:6, when:{vehicle:['scooter','bike','super']},
     text:'어두운 골목에서 웅덩이를 그대로 밟았다. 핸들이 떨린다.',
     c:[{t:'정비소에 점검 맡긴다', fx:{cash:-15000, cond:8}, r:'휠 점검. 다시 반듯해졌다.'},
        {t:'그냥 탄다', fx:{cond:-10, mental:-2}, r:'볼트 한 개가 빠졌는지 계속 덜컹거린다.'}]},
    {id:'chain_oil', icon:'⛓️', title:'체인 오일 보충',
     text:'체인이 뻑뻑하다. 오일을 다시 발라야 할 때다.',
     c:[{t:'셀프로 바른다', fx:{cash:-3000, cond:5, energy:-3}, r:'오일 한 통. 3,000원으로 체인이 조용해졌다.'},
        {t:'정비소에 맡긴다', fx:{cash:-12000, cond:10}, r:'정비소 오일 교환. 발걸음이 가볍다.'}]},
    {id:'speeding_cam', icon:'📸', title:'과속 단속 카메라', cd:10, when:{minDeliveries:8},
     text:'삐빅— 속도를 줄이지 못하고 단속 카메라 섬광을 맞았다.',
     c:[{t:'범칙금을 낸다', fx:{cash:-30000, rep:-1, mental:-3}, r:'−30,000원. 다음부터는 제한속도부터 본다.'}]},
    {id:'scratch_park', icon:'🚗', title:'주차 중 접촉', cd:12, when:{minDeliveries:6},
     text:'가게 앞에 세워 둔 차를 미처 못 보고 옆면을 긁고 말았다.',
     c:[{t:'연락처를 남기고 보상한다', fx:{cash:-40000, rep:2}, r:'메모를 남기고 나오니 하루가 길다. 그래도 양심은 가볍다.'},
        {t:'모른 척하고 떠난다', fx:{mental:-5, rep:-3}, r:'백미러에 남은 자국이 계속 눈에 밟힌다.'}]},
    {id:'maintenance_day', icon:'🔧', title:'무료 점검 이벤트',
     text:'단골 정비소에서 무료 점검 행사를 한다.',
     c:[{t:'점검받는다', fx:{cond:15, energy:-3, mental:2}, r:'엔진 오일부터 브레이크까지 꼼꼼히 봐 줬다.'},
        {t:'바쁘니 패스', fx:{mental:-1}, r:'다음에 가야지.'}]}
  ],

  /* ---- 💘 v31 P0 로테이션 소개팅 (실제 동시접속 전용 남3·여3 · 봇 0) ---- */
  dating: {
    v: 1,
    need: {m:3, f:3},
    roundSec:60, rounds:3, roundLeadSec:3, warmupSec:10, memoSec:12, voteSec:45, afterSec:180,
    chatCdMs:1500, chatMax:140, reactCdMs:1500, reactKindCdMs:3000, reactMaxPerRound:12,
    waveCdMs:3000, appealMax:40, memoMax:20, profileMax:600,
    hostStepMs:300, roomOpenTimeoutMs:2500, rejoinGraceMs:12000,
    ageGate:19,
    topics: { prefix:'seoul-rider-dating', lobby:'seoul-rider-dating-lobby', room:'seoul-rider-dating-room-', ballot:'seoul-rider-dating-ballot-', after:'seoul-rider-dating-after-' },
    /* v31 P1 — 애프터 톡 (쌍방 매칭 성사 쌍 전용 · 24시간 TTL) */
    after: { ttlMs: 24*60*60*1000, max: 20, chatCdMs: 1500, chatMax: 140 },
    /* v31 P2 — 다이아 지갑 · 매너 선물 4종 · 애프터 톡 +24h 연장 (v61 — 메인 G.gems 공용 지갑으로 단일화 · 실제 결제/과금/AdMob 실ID 0) */
    wallet: { v: 1, initGrant: 30, dailyFree: 10, adReward: 10, adMaxPerDay: 3, adSec: 3 },
    gifts: [
      { id:'americano', icon:'☕', name:'아메리카노 기프티콘(가상)', short:'아메리카노', gems:10, mental:5,  fx:'steam', line:'☕ 아메리카노 기프티콘(가상)을 선물했어요!', sub:'따뜻한 김 + 컵' },
      { id:'cake',      icon:'🍰', name:'조각 케이크',             short:'조각 케이크',   gems:20, mental:10, fx:'cake',  line:'🍰 조각 케이크를 선물했어요!',             sub:'케이크 팝 + 하트' },
      { id:'bouquet',   icon:'💐', name:'미니 꽃다발',             short:'미니 꽃다발',   gems:40, mental:15, fx:'petal', line:'💐 미니 꽃다발을 선물했어요!',             sub:'꽃잎 흩날림' },
      { id:'nightview', icon:'🌙', name:'한강 야경 티켓(가상)',     short:'한강 야경',     gems:60, mental:20, fx:'stars', line:'🌙 한강 야경 티켓(가상)을 선물했어요!',     sub:'별빛 + 하트' }
    ],
    extend: { hours: 24, maxTotalHours: 72, gems: 20, adFreePerDay: 1 },
    /* v31 P1 — 화사한 소개팅 사복 팔레트 (성별별 3종 · uid 해시로 결정론적 배정 → 양쪽 화면 동일) */
    dateOutfits: {
      m: [
        {name:'크림 니트',  coat:'#ecd9b6', pants:'#3f4c66', jacketStyle:'jacket'},
        {name:'네이비 셔츠', coat:'#35578c', pants:'#8b93a1', jacketStyle:'jacket'},
        {name:'베이지 코트', coat:'#cfa877', pants:'#4f4036', jacketStyle:'trench'}
      ],
      f: [
        {name:'파스텔 가디건', coat:'#f0b6c8', pants:'#e2d3bd', jacketStyle:'jacket'},
        {name:'라벤더 니트',  coat:'#b9a1dd', pants:'#4d5672', jacketStyle:'jacket'},
        {name:'아이보리 코트', coat:'#e8dcc6', pants:'#6f5f54', jacketStyle:'trench'}
      ]
    },
    ageBands: ['20대 초반','20대 후반','30대 초반','30대 중반','40대+'],
    mbti: ['ISTJ','ISFJ','INFJ','INTJ','ISTP','ISFP','INFP','INTP','ESTP','ESFP','ENFP','ENTP','ESTJ','ESFJ','ENFJ','ENTJ','잘 몰라요'],
    jobs: ['배달·물류 라이더','IT·개발','디자인·크리에이티브','마케팅·광고','금융·회계','공무원·공공','의료·바이오','교육','서비스·요식업','자영업·프리랜서','학생','기타'],
    keywords: ['웃음 많은','대화 잘 통하는','배려심 있는','유머 감각','자기관리','계획적인','즉흥적인','다정한','솔직한','잘 챙겨주는','반려동물 좋아하는','요리 잘하는','커피 좋아하는','맛집 탐방','여행 좋아하는','운동하는','음악·공연 좋아하는','조용한','경제관념 있는','주말에 집에 있는','핫플 탐험','라이더를 이해하는','서울 토박이','지방 출신'],
    reactions: [
      {id:'coffee', icon:'☕', label:'커피 건네기'}, {id:'laugh', icon:'😂', label:'빵 터짐'},
      {id:'heart',  icon:'💓', label:'심쿵'},        {id:'shy',   icon:'🙈', label:'부끄'}
    ],
    waves: ['👋 안녕하세요!','⏰ 2분만 더!','☕ 커피 충전 중','🛵 오늘 배달 어땠어요?','🌃 밤에 서울 예쁘죠','💪 6명 모이자!','🍜 라면 땡김','🎵 BGM 추천?'],
    /* v31 P3 — 🍷 3D 와인바 라운지 (자유 이동 O · 리액션 이모지/프리셋 한마디만 · 자유 텍스트 채팅 0 — 자유 채팅은 1:1 테이블에서만) */
    lounge: {
      w: 6.0, d: 7.2, speed: 2.5, radius: 0.27, fov: 60,
      broadcastMs: 120, heartbeatMs: 900, bubbleMs: 4000, reactCdMs: 450, sayCdMs: 1500,
      bounds: { x0: -2.65, x1: 2.65, z0: -3.2, z1: 3.15 },
      spawn: [[-1.5, 0.7], [-0.7, 1.25], [0.1, 0.95], [-1.35, 1.75], [-0.5, 2.05], [0.35, 1.7]],
      reacts: [
        { id:'toast', icon:'🥂', label:'건배' },
        { id:'wave',  icon:'👋', label:'인사' },
        { id:'smile', icon:'😊', label:'반가워요' },
        { id:'heart', icon:'💓', label:'두근' }
      ]
    },
    icebreakers: [
      '안녕하세요! 오늘 배달 안전하게 뛰었어요?','이 근처 자주 오세요?','오늘 한 끼 뭐 먹었어요?','요즘 빠져 있는 노래 하나만 추천해 주세요',
      '주말에 뭐 하실 거예요?','서울에서 제일 좋아하는 구역이 어디예요?','라면에 파 vs 파 없이?','반려동물 키워요?',
      '오늘 기분을 날씨로 말하면?','최근 본 영화/드라마 하나만!','배달 라이더 하면 처음 드는 생각은?','아까 오시는 길에 뭐 보였어요?'
    ],
    balance: [
      {id:1,  topic:'첫 데이트는?',              a:'더치페이', b:'번갈아 내기'},
      {id:2,  topic:'주말엔?',                   a:'집순이/집돌이', b:'핫플 투어'},
      {id:3,  topic:'주식 −30% 파란불…',          a:'물타기', b:'손절'},
      {id:4,  topic:'배달 음식은?',               a:'시켜 먹기', b:'직접 요리'},
      {id:5,  topic:'데이트 코스는?',             a:'성수 카페', b:'한강 라면'},
      {id:6,  topic:'연락 스타일은?',             a:'빠른 답장', b:'마음 담긴 느린 답장'},
      {id:7,  topic:'결혼 자금은?',               a:'같이 모으기', b:'각자 모으기'},
      {id:8,  topic:'살고 싶은 집은?',            a:'서울 오피스텔', b:'경기도 아파트(49평형)'},
      {id:9,  topic:'친구 생일 vs 애인 데이트가 겹치면?', a:'친구', b:'애인'},
      {id:10, topic:'데이트 코스 스타일은?',       a:'계획형', b:'즉흥형'},
      {id:11, topic:'반려동물은?',                a:'좋아', b:'알러지 있어 힘들어'},
      {id:12, topic:'월급날에는?',                a:'먼저 투자', b:'먼저 저축'},
      {id:13, topic:'카톡 프로필 사진은?',         a:'커플 사진', b:'혼자 사진'},
      {id:14, topic:'여행은?',                    a:'국내', b:'해외'},
      {id:15, topic:'싸우면?',                    a:'10분 안에 풀기', b:'시간 갖기'},
      {id:16, topic:'나의 생활 리듬은?',           a:'아침형 라이더', b:'야행성 라이더'},
      {id:17, topic:'첫 차는?',                   a:'슈퍼카', b:'대중교통 + 세이빙'},
      {id:18, topic:'영화는?',                    a:'집에서 넷플릭스', b:'밖에서 영화관'},
      {id:19, topic:'선물은?',                    a:'명품 선물', b:'손편지 + 실용템'},
      {id:20, topic:'명절에는?',                  a:'양가 다 방문', b:'날 나눠서'},
      {id:21, topic:'SNS 연애 공개는?',            a:'공개', b:'조용히 비밀 연애'},
      {id:22, topic:'사는 방법은?',               a:'월세 아끼며 투자', b:'전세 대출로 안정'},
      {id:23, topic:'배달 라이더 연인은?',         a:'늦은 밤 배달 끝나고 데이트', b:'정시 퇴근 약속'},
      {id:24, topic:'리더형은?',                  a:'나를 따르라', b:'다 같이 정하자'}
    ],
    spots: [
      {id:'seongsu_cafe',  zone:'seongsu',  icon:'☕', name:'성수 카페',  text:'성수 붉은벽돌 카페에서 커피 한 잔 어때요?'},
      {id:'hangang_ramen', zone:'yeouido',  icon:'🍜', name:'한강 라면',  text:'여의도 한강공원에서 라면 끓여 먹을래요?'},
      {id:'namsan_night',  zone:'myeongdong', icon:'🌃', name:'남산 야경', text:'남산뷰 벤치에서 야경 보러 갈까요?'},
      {id:'itaewon_cafe',  zone:'itaewon',  icon:'🌍', name:'이태원 카페', text:'이태원 언덕 카페에서 만나요!'}
    ],
    slots: { weekday:[21*60, 21*60+30, 22*60], weekend:[20*60, 20*60+30, 21*60, 21*60+30, 22*60] },
    dateCost: 35000,
    reward: { matchMental: 20, matchEnergy: 15, matchBuffSec: 300, noMatchMental: -5, noMatchEnergy: 5,
              datePayMental: 10, dateDutchMental: 5, leaveEnergy: 3, restEnergy: 5, dailyRewardCap: 3 },
    blockedMax: 100, bondsMax: 60, memoSaveMax: 20, reportMax: 80,
    copy: {
      lobbyRotate: [
        '지금 1분만 더 기다려 주세요! 커피 한 모금 하면서요 ☕',
        '매칭 시 실제 접속 중인 라이더만 들어와요. 봇은 없어요 🚫🤖',
        '첫 대화는 60초면 충분해요. 이름 한 번 물어보고 시작!',
        '오늘의 밸런스 질문이 준비돼 있어요 — 주식 파란불엔 물타기? 📉',
        '3명을 만나고 1명을 고르는 3라운드 코스예요 💘'
      ],
      quiet: '지금은 조용해요. 밤 9시 타임에 오면 6명이 가장 빨리 모여요!',
      safety: '🛡️ 카카오톡·전화번호·계좌·외부링크는 보낼 수 없어요. 만나기 전 금전 요구는 사기예요!',
      emptyChair: '상대가 급한 배달을 잡았어요… 🛵',
      emptyChairSub: '🪑 빈 의자 — 잠깐 휴식! 라운드가 끝나면 ⚡ 기력 +5',
      noMatch: '오늘의 인연은 여기까지… 🌙',
      passOnly: '오늘은 혼자 가는 길 🚶',
      nobody: '오늘은 아무도 서로를 고르지 않았어요… ㅋㅋㅋ 내일 다시 도전!',
      match: '💖 매칭 성사!',
      blockedUser: '차단한 사용자',
      blackHumour: ['오늘도 치킨이나 시켜 먹자… 🍗','내일은 더 잘될 거야. 배달 가자… 🛵','오늘은 라면에 계란 두 개다 🍳'],
      finalTitle: '💘 오늘의 인연을 골라 주세요',
      waitVote: '선택 완료! 상대들도 고르는 중…',
      statsBlind: '🕶️ 블라인드 로맨스 — 스탯은 안 물어봐요',
      statsHidden: '비공개',
      /* v31 P1 — 정각 타임 · 애프터 톡 */
      slotToastDay: '⏰ 오늘 밤 9시에 다 같이 모여요! 정각 타임에 6명이 가장 빨리 모여요',
      slotToastNear: '⏰ 곧 정각 타임! 다 같이 모여요!',
      slotNow: '🎉 지금 정각 타임! 다 같이 모여요!',
      afterEmpty: '💌 아직 대화가 없어요 — 먼저 인사해 볼까요?',
      afterNote: '🔒 매칭된 두 사람만 · 24시간 뒤 자동 종료 · 연락처·링크 불가',
      afterExpired: '⌛ 애프터 톡 24시간이 지나 대화가 종료됐어요',
      afterBye: '👋 상대가 대화를 나갔어요',
      /* v31 P2 — 공용 다이아 지갑(내 다이아) · 매너 선물 · +24h 연장 (v61 — 메인 G.gems 단일화) */
      walletBadge: '💎 내 다이아(공용) · 실제 결제 없음',
      walletNote: '메인 HUD의 💎 다이아와 같은 공용 지갑이에요 · 옷장·피팅룸·소개팅 선물·애프터 연장에 함께 써요. 현금 환전 불가 · 실제 결제·과금은 없어요.',
      giftNote: '💡 현금 환전 불가 · 매너 점수/연출 전용 — 대화·매칭 결과에는 영향이 없어요',
      extendCap: '⏳ 최대 72시간까지 연장할 수 있어요 (매칭 시각 기준)',
      waitTitle: '☕ 로테이션 소개팅 대기실',
      waitHint: '🕯️ 실제 라이더 6명이 모이면 자동 시작돼요 · 봇은 없어요 🚫🤖',
      loungeTitle: '🍷 와인바 라운지',
      loungeHint: '🕹️ 왼쪽 조이스틱 · WASD 이동 — 자유 채팅은 1:1에서만!',
      loungeAdminBadge: '🛠️ 관리자 미리보기 · 로컬 전용 · 실시간 전송 0',
      adminBadge: '🛠️ 관리자 테스트 · 미리보기 전용 · 일반 매칭 미포함',
      adminNote: '이 모드는 로컬 미리보기예요. 실제 로비·방·다른 기기로 어떤 패킷도 보내지 않아요.'
    }
  }
};

/* ---- v31 P4 — 고퀄 2.5D 아바타 24종(여 13 · 남 11) · 꾸미기/옷장 · 💎 다이아 샵 ----
   manifest.json(work/avatar-assets · work/avatar-assets/male)의 id/이름/카테고리/가격/파일명 그대로 등록.
   v63 — 신규 코디 7종(여 4 · 남 3, work/avatar-3d/new_concepts/out) 추가: 17종 → 24종.
   기본(base)은 0💎, 헤어 3+2종 각 30💎, 코디 10+9종 40~90💎. 파일은 assets/avatars/*.webp.
   성형 얼굴 초상화 6종(face_f1..f4 · face_m1..m2)은 dating.js FIT_FACES 에서 별도 관리. */
D.avatarShop = {
  v: 1,
  currency: 'diamond',
  default: { f: 'female_base', m: 'male_base' },
  /* 캔버스 좌표(manifest canvas) — 실제 종횡비(여 540×720=0.75 · 남 276×720=0.383) 유지, 발끝 y 정렬용 */
  canvas: {
    f: { w: 540, h: 720, centerX: 271, headTopY: 66, feetY: 692 },
    m: { w: 276, h: 720, centerX: 139.5, headTopY: 6, feetY: 712 }
  },
  items: [
    /* ---- 여자 9종 ---- */
    { id:'female_base', g:'f', name:'기본 세트 (무료)', category:'base', price:0, slot:'outfit', file:'female_base.webp',
      desc:'연회색 크롭 나시 + 오픈 라이트그레이 후드 집업 + 와이드 라이트블루 데님 + 화이트 플랫폼 스니커즈 + 블랙 체인 숄더백 / 긴 웨이브 흑갈색 헤어' },
    { id:'female_outfit_black', g:'f', name:'블랙 오프숄더 + 플리츠 미니스커트', category:'outfit', price:40, slot:'outfit', file:'female_outfit_black.webp',
      desc:'블랙 오프숄더 크롭 긴팔 + 블랙 플리츠 미니스커트 + 흰 양말 + 화이트 스니커즈' },
    { id:'female_outfit_blouse', g:'f', name:'화이트 리본 블라우스 + 블랙 미니스커트', category:'outfit', price:50, slot:'outfit', file:'female_outfit_blouse.webp',
      desc:'화이트 퍼프 소매 리본 블라우스 + 블랙 하이웨이스트 미니스커트 + 블랙 미니 숄더백 + 화이트 삭스/스니커즈' },
    { id:'female_outfit_tweed', g:'f', name:'아이보리 트위드 셋업', category:'outfit', price:70, slot:'outfit', file:'female_outfit_tweed.webp',
      desc:'아이보리/화이트 트위드 크롭 자켓 + 화이트 미니스커트 셋업 + 화이트 앵클 부츠' },
    { id:'female_outfit_pink', g:'f', name:'파스텔 핑크 크롭 후드 + 화이트 플리츠', category:'outfit', price:40, slot:'outfit', file:'female_outfit_pink.webp',
      desc:'파스텔 핑크 크롭 후드 집업 + 화이트 플리츠 미니스커트 + 화이트 플랫폼 부츠' },
    { id:'female_outfit_winebar', g:'f', name:'와인바 스페셜 (버건디 슬립 원피스)', category:'outfit', price:80, slot:'outfit', file:'female_outfit_winebar.webp',
      desc:'시크한 버건디/블랙 슬림 미니 원피스 + 진주 이어링 + 버건디 클러치백 + 블랙 힐 앵클부츠 (와인바 소개팅 시그니처)' },
    /* ---- v63 신규 여자 코디 4종 (540×720 WEBP · 기존 캔버스 좌표 동일) ---- */
    { id:'female_outfit_red_dress', g:'f', name:'레드 새틴 드레스', category:'outfit', price:90, slot:'outfit', file:'female_outfit_red_dress.webp',
      desc:'금발 웨이브 + 레드 새틴 카울넥 미니 드레스 + 블랙 롱부츠 + 골드 후프 이어링 + 레드립 (화려·글램)' },
    { id:'female_outfit_rider_jacket', g:'f', name:'블랙 레더 라이더 자켓', category:'outfit', price:70, slot:'outfit', file:'female_outfit_rider_jacket.webp',
      desc:'애쉬그레이 숏컷 + 블랙 레더 라이더 자켓 + 체크 미니스커트 + 워커 + 실버 체인 (걸크러시·시크)' },
    { id:'female_outfit_denim_y2k', g:'f', name:'Y2K 데님 & 핑크 카고', category:'outfit', price:60, slot:'outfit', file:'female_outfit_denim_y2k.webp',
      desc:'브라운 트윈테일 + 블랙 비니 + 빈티지 워싱 데님 크롭 자켓 + 핑크 카고 팬츠 (Y2K 스트리트)' },
    { id:'female_outfit_suit_emerald', g:'f', name:'에메랄드 크롭 수트', category:'outfit', price:80, slot:'outfit', file:'female_outfit_suit_emerald.webp',
      desc:'슬릭 번 + 에메랄드 크롭 수트 + 화이트 이너 + 블랙 힐 (올드머니·럭셔리)' },
    { id:'female_hair_straight', g:'f', name:'긴 생머리 (스트레이트)', category:'hair', price:30, slot:'hair', file:'female_hair_straight.webp',
      desc:'긴 생머리 흑갈색 스트레이트 + 시스루 앞머리' },
    { id:'female_hair_bun', g:'f', name:'하이 번 (똥머리)', category:'hair', price:30, slot:'hair', file:'female_hair_bun.webp',
      desc:'내추럴 하이 번 + 옆머리 애교머리 + 시스루 앞머리' },
    { id:'female_hair_ponytail', g:'f', name:'하이 포니테일', category:'hair', price:30, slot:'hair', file:'female_hair_ponytail.webp',
      desc:'풍성한 하이 포니테일 + 시스루 앞머리' },
    /* ---- 남자 8종 ---- */
    { id:'male_base', g:'m', name:'기본 세트 (무료)', category:'base', price:0, slot:'outfit', file:'male_base.webp',
      desc:'무지 블랙 오버핏 후드 집업 + 블랙 이너 티 + 차콜 워시드 와이드 데님 + 화이트 청키 스니커즈 / 시스루 흑발 가르마' },
    { id:'male_outfit_white_hoodie', g:'m', name:'화이트 후드 집업 + 연청 와이드 데님', category:'outfit', price:40, slot:'outfit', file:'male_outfit_white_hoodie.webp',
      desc:'화이트 오버핏 후드 집업(오픈) + 블랙 이너 티 + 연청 와이드 데님 + 화이트 청키 스니커즈' },
    { id:'male_outfit_puffer', g:'m', name:'블랙 숏 패딩 + 블랙 와이드 카고', category:'outfit', price:60, slot:'outfit', file:'male_outfit_puffer.webp',
      desc:'블랙 숏 패딩 점퍼(오픈, 스탠드 카라) + 블랙 와이드 카고 팬츠 + 화이트 청키 스니커즈' },
    { id:'male_outfit_allblack', g:'m', name:'올블랙 미니멀 티 + 실버 체인 벨트', category:'outfit', price:40, slot:'outfit', file:'male_outfit_allblack.webp',
      desc:'미니멀 블랙 크루넥 반소매 티 + 블랙 와이드 슬랙스 + 실버 체인 벨트 + 화이트 청키 스니커즈' },
    { id:'male_outfit_gray_cargo', g:'m', name:'라이트그레이 후드 + 다크 차콜 카고', category:'outfit', price:40, slot:'outfit', file:'male_outfit_gray_cargo.webp',
      desc:'라이트그레이 오버핏 후드 집업 + 블랙 이너 티 + 다크 차콜 와이드 카고 팬츠 + 화이트 청키 스니커즈' },
    { id:'male_outfit_winebar_shirt', g:'m', name:'와인바 셔츠·타이 (소개팅 시그니처)', category:'outfit', price:80, slot:'outfit', file:'male_outfit_winebar_shirt.webp',
      desc:'화이트 드레스 셔츠 + 블랙 슬림 넥타이 + 블랙 와이드 슬랙스 + 블랙 레더 더비 슈즈 (와인바 소개팅 시그니처)' },
    /* ---- v63 신규 남자 코디 3종 (276×720 WEBP · 기존 캔버스 좌표 동일) ---- */
    { id:'male_outfit_navy_suit', g:'m', name:'네이비 더블수트', category:'outfit', price:90, slot:'outfit', file:'male_outfit_navy_suit.webp',
      desc:'올림머리 + 네이비 더블 브레스트 수트 + 버건디 포켓치프 + 브라운 구두 (성숙·럭셔리)' },
    { id:'male_outfit_varsity', g:'m', name:'레드 바시티 자켓', category:'outfit', price:60, slot:'outfit', file:'male_outfit_varsity.webp',
      desc:'밝은 애쉬 헤어 + 레드·화이트 바시티 자켓 + 아이스 데님 + 레드 스니커즈 (청춘·스포티)' },
    { id:'male_outfit_beige_coat', g:'m', name:'베이지 캐시미어 롱코트', category:'outfit', price:80, slot:'outfit', file:'male_outfit_beige_coat.webp',
      desc:'브라운 댄디 헤어 + 베이지 롱 캐시미어 코트 + 블랙 터틀넥 + 블랙 슬랙스 + 첼시부츠 (따뜻·남친룩)' },
    { id:'male_hair_dandy', g:'m', name:'댄디 덮머리 컷', category:'hair', price:30, slot:'hair', file:'male_hair_dandy.webp',
      desc:'깔끔한 덮머리 댄디 컷 (부드러운 눈매 분위기) · 기본 코디 포함' },
    { id:'male_hair_slick', g:'m', name:'리프/애즈펌 올림 흑발', category:'hair', price:30, slot:'hair', file:'male_hair_slick.webp',
      desc:'살짝 올린 리프/애즈펌 흑발 스타일 (성숙한 분위기) · 기본 코디 포함' }
  ]
};

/* ---- 구역 판정 / 핫플 → 픽업지 연결 ---- */
D.zoneById = {};
for(const z of D.zones) D.zoneById[z.id] = z;
/* v22 — 구역 판정 v2: 사각형 표(바깥 링 신규 6구역 + 기존 4구역 경계 불변 · 북서/북동 연장 포함) */
D.zoneRects = [
  /* v22 신규 6구역 */
  [-128, -128, -40, -80, 'jongno'],   // (-100,-100),(-60,-100)
  [-128,  -80, -80, -40, 'jongno'],   // (-100,-60)
  [ -40, -128,  80, -80, 'euljiro'],  // (-20,-100),(20,-100),(60,-100)
  [  80, -128, 128,   0, 'itaewon'],  // (100,-100),(100,-60),(100,-20)
  [  80,    0, 128, 128, 'jamsil'],   // (100,20),(100,60),(100,100)
  [  40,   80,  80, 128, 'jamsil'],   // (60,100)
  [ -80,   80,  40, 128, 'sillim'],   // (-60,100),(-20,100),(20,100)
  [-128,  -40, -80, 128, 'yeouido'],  // (-100,-20),(-100,20),(-100,60),(-100,100)
  /* 기존 4구역 (경계 불변) */
  [ -80,  -80, -40,  40, 'seongsu'],
  [ -40,  -80,   0, -40, 'seongsu'],
  [  40,  -80,  80,  40, 'hongdae'],
  [   0,  -80,  40, -40, 'hongdae'],
  [ -80,   40,  80,  80, 'gangnam'],
  [ -40,  -40,  40,  40, 'myeongdong']
];
D.zoneAt = function(x, z){
  for(let i = 0; i < D.zoneRects.length; i++){
    const r = D.zoneRects[i];
    if(x >= r[0] && x < r[2] && z >= r[1] && z < r[3]) return r[4];
  }
  return 'myeongdong';
};
for(const h of D.hotspots){
  D.pickups.push({id:h.id, name:h.name, x:h.pickup.x, z:h.pickup.z, icon:h.icon, zone:h.zone, spot:h.id, color:h.color});
}
D.hotspotById = {};
for(const h of D.hotspots) D.hotspotById[h.id] = h;

})();
