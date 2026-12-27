/* ===== data.js — world layout, catalog, economy data ===== */
(function(){
'use strict';
const SR = window.SR = window.SR || {};

const D = SR.DATA = {
  roads:[-40, 0, 40],
  roadHalf:6,
  cityHalf:53,
  startCash:2500000,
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
    {lv:1, name:'기본 배달통', mul:1.0, price:0,     size:0.58, color:'#c9a227', boxBonus:0},
    {lv:2, name:'대용량 배달통', mul:1.15, price:100000, size:0.7,  color:'#ff7b54', boxBonus:0},
    {lv:3, name:'보온 배달통', mul:1.3,  price:300000, size:0.8,  color:'#4dd4ac', boxBonus:0.1},
    {lv:4, name:'크리스마스 스페셜', mul:1.5, price:700000, size:0.9, color:'#ff4d8d', boxBonus:0.2}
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

  /* ---- 부동산 ---- */
  homes:[
    {id:'goshiwon', name:'고시원', ic:'🚪', spec:'3.4평 · 내 것이라서 좋은 방', pyeong:'3.4평', view:'🏙 작은 창 · 도시 불빛', buff:'기력 100 회복 · 아침 8시 기상', tags:['입문','가성비'], price:300000, w:4.4, d:4.9, h:2.45, floor:0x3d352c, wall:0x50453a, accent:'#ffb86b', light:0xffd9a0, bright:0.44},
    {id:'oneroom', name:'원룸', ic:'🏠', spec:'7평 · 햇살 드는 원룸', pyeong:'7평', view:'🏙 큰 창 · 도심 불빛', buff:'기력 100 회복 · 아침 8시 기상', tags:['추천','실속'], price:900000, w:6.8, d:5.4, h:2.7, floor:0x6e563b, wall:0x8c7c6a, accent:'#ffcf8a', light:0xffe2b8, bright:0.54},
    {id:'officetel', name:'오피스텔', ic:'🏢', spec:'13평 · 도심 야경 뷰', pyeong:'13평', view:'🌃 도심 야경 뷰', buff:'기력 100 회복 · 아침 8시 기상', tags:['야경','도심'], price:1800000, w:9.4, d:6.4, h:2.95, floor:0x2a2d38, wall:0x363b4c, accent:'#5ce1e6', light:0xdfe8ff, bright:0.46},
    {id:'banpo', name:'반포자이', ic:'🏞️', spec:'34평 · 한강 리버뷰', pyeong:'34평', view:'🌉 한강 리버뷰 · 야경', buff:'기력 100 회복 · 한강 뷰 감상', tags:['리버뷰','가족'], price:3200000, w:12.4, d:8.2, h:3.1, floor:0xbfb5a2, wall:0xcbc2b0, accent:'#ffd166', light:0xffe9c8, bright:0.48},
    {id:'trimage', name:'성수 트리마제', ic:'👑', spec:'68평 펜트하우스 · 스카이라인', pyeong:'68평', view:'🏙 스카이라인 파노라마', buff:'기력 100 회복 · 스카이라인 감상', tags:['펜트하우스','최고급'], price:6500000, w:14.6, d:10.2, h:3.4, floor:0x22252f, wall:0x2c3040, accent:'#ffd166', light:0xffe4bd, bright:0.5}
  ],

  /* ---- 주식 (허구 6종목) ---- */
  stocks:[
    {id:'sinsung', name:'신명백화점', icon:'🏬', color:'#ff7eb6', price:48000, vol:0.012, drift:0.0007, desc:'명동 대표 백화점'},
    {id:'hangang', name:'한강테크', icon:'🛰️', color:'#4dabf7', price:92000, vol:0.022, drift:0.0013, desc:'AI·로봇 배달 플랫폼'},
    {id:'myeongdong', name:'명동물산', icon:'🥟', color:'#ffd43b', price:12500, vol:0.016, drift:0.0009, desc:'칼국수·만두 프랜차이즈'},
    {id:'rider', name:'라이더모빌리티', icon:'🛵', color:'#69db7c', price:33000, vol:0.026, drift:0.0004, desc:'전기 스쿠터 제조'},
    {id:'rudolph', name:'루돌프바이오', icon:'🦌', color:'#ff922b', price:67000, vol:0.032, drift:0.0019, desc:'크리스마스 신약 개발'},
    {id:'seongsu', name:'성수엔터', icon:'🎬', color:'#b197fc', price:21500, vol:0.024, drift:-0.0002, desc:'K-콘텐츠 스튜디오'}
  ],

  /* ---- 탈것 전시장 (Y 모터스) ---- */
  vehicles:[
    {id:'scooter', kind:'scooter', icon:'🛵', name:'기본 배달 스쿠터', sub:'기본 보유 · 무료', desc:'배달의 시작! B1 튜닝샵에서 속도·배달통을 업그레이드할 수 있어요.', price:0, max:14, accel:9.0, turn:2.0, brake:19, stars:1},
    {id:'bike', kind:'bike', icon:'🏍️', name:'서울 RR-1000 슈퍼바이크', sub:'스포츠 바이크 · 듀얼 헤드라이트', desc:'낮게 깔린 스포츠 포즈, 울리는 배기음! 기본 스쿠터보다 훨씬 빠른 가속과 최고속도.', price:1800000, max:38, accel:16, turn:1.75, brake:22, stars:3, color:'#e63946', accent:'#5ce1e6'},
    {id:'super', kind:'super', icon:'🏎️', name:'불로 SVJ', sub:'람보르기니 스타일 V12 슈퍼카', desc:'쐐기형 낮은 차체 · 대형 리어 윙 · 배기 불꽃! 서울 한복판을 가르는 압도적 V12 속도감.', price:12000000, max:56, accel:22, turn:1.55, brake:26, stars:5, color:'#a8e619', accent:'#d8ff3c'},
    {id:'heli', kind:'heli', icon:'🚁', name:'스카이원 H1 헬리콥터', sub:'하늘을 나는 비행 탈것', desc:'메인·테일 로터가 돌아가는 진짜 비행 헬기! ▲상승 ▼하강으로 강남·명동 야경 위를 날고, 착륙하면 하차할 수 있어요.', price:50000000, max:36, accel:13, turn:1.7, brake:18, stars:5, fly:true, color:'#1d2436', accent:'#ffd166'}
  ],
  vehicleTrialSec:20,

  /* ---- 인형뽑기 경품: 캐릭터 얼굴·스킨 코스메틱 ---- */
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

  /* ---- 배달 픽업/배달지 ---- */
  pickups:[
    {id:'kal', name:'명동칼국수', x:-24, z:-15.8, icon:'🍜'},
    {id:'cafe', name:'별빛카페', x:-12.5, z:-19.0, icon:'☕'},
    {id:'cake', name:'명동 케이크하우스', x:-26.4, z:24.2, icon:'🎂', cake:true},
    {id:'foodcourt', name:'신명백화점 푸드코트', x:24.8, z:-7.2, icon:'🍱'},
    {id:'chicken', name:'한강 치킨', x:-22, z:45.0, icon:'🍗'}
  ],
  drops:[
    {id:'jai', name:'한강자이 아파트', x:-18, z:44.6, icon:'🏢'},
    {id:'trimage', name:'성수 트리마제', x:20, z:44.6, icon:'👑'},
    {id:'dept_side', name:'신명백화점 측면 입구', x:32.4, z:-20, icon:'🛍️'},
    {id:'plaza', name:'크리스마스 광장 트리 앞', x:-14.5, z:17, icon:'🎄'},
    {id:'realty', name:'한빛부동산', x:11.6, z:7.2, icon:'🏠'},
    {id:'food_alley', name:'명동 먹자골목', x:-24, z:-13, icon:'🥢'},
    {id:'arthall', name:'성수 아트홀', x:-6, z:45.2, icon:'🎭'}
  ],
  delivery:{
    base:18000, perM:100, signalBonus:5000, cakeBonus:15000, cakeTime:80,
    violationFine:30000
  }
};

})();
