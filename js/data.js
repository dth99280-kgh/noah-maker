/* =========================================================
   NOAH MAKER — 데이터 테이블 (v0.3)
   콘텐츠와 로직을 분리한다. 교육 9종·아르바이트 10종·
   상점 아이템·질병·교감 대사가 모두 여기에 있다.
   ========================================================= */
(function (global) {
  'use strict';

  var BALANCE = {
    startGold: 250,
    livingCost: 65,          // 매달 자동 지출 (해마다 +15)
    livingStep: 15,
    weeksPerMonth: 4,
    monthsPerYear: 12,
    totalYears: 3,
    cap: 100,                // 능력치 상한
    dimStart: 100,           // 감쇠 시작점 (gain * (1 - v/dimStart))
    baseRate: 0.92,
    fatiguePenalty: { high: 0.30, mid: 0.15, low: 0.05 },  // 80/60/40 이상
    stressPenalty: { high: 0.20, mid: 0.10 },              // 80/60 이상
    maxRate: 0.97,
    minRate: 0.25,
    woundCost: 60,           // 스트레스 100 → 병원비
    woundedStress: 55,
    hospitalCost: 50,        // 병원 방문 (질병 치료)
    careCounselAffection: 30, // 상담 해금 친밀도
    careTalkCap: 1,
    carePraiseCap: 1,
    careCounselCap: 1,
    reputationMax: 30,
    jobRepMax: 12,           // 알바로 쌓을 수 있는 평판 한도 (그 위는 축제·무대에서만)
    /* v0.8.0 — 홈 쓰다듬기: 이번 주 첫 쓰다듬기에만 소소한 보너스 (밸런스 붕괴 방지) */
    petBonus: { happiness: 1, affection: 0.3, stress: -1 },
    npcVisitWeeks: 2,        // 그 지역에 다녀온 뒤 이 주수 안에만 NPC와 이야기·선물
    illness: {
      guaranteedStress: 95,   // 스트레스 95 이상이면 다음 주에 반드시 탈진
      fatigue: [
        { at: 95, chance: 0.40 },
        { at: 90, chance: 0.22 },
        { at: 80, chance: 0.12 },
        { at: 70, chance: 0.05 }
      ],
      stress: [
        { at: 90, chance: 0.30 },
        { at: 80, chance: 0.16 },
        { at: 65, chance: 0.06 }
      ]
    }
  };

  var STATS = [
    { key: 'intel',      name: '지능',     group: 'growth', note: '공부로 오른다' },
    { key: 'stamina',    name: '체력',     group: 'growth', note: '체육과 알바로 오른다' },
    { key: 'sense',      name: '감성',     group: 'growth', note: '음악·미술로 오른다' },
    { key: 'creativity', name: '창의력',   group: 'growth', note: '미술·요리로 오른다' },
    { key: 'charm',      name: '매력',     group: 'growth', note: '음악·무용·꽃집으로' },
    { key: 'morality',   name: '도덕성',   group: 'growth', note: '학문·예절로 오른다' },
    { key: 'social',     name: '사교성',   group: 'growth', note: '카페 알바·외출로' },
    { key: 'confidence', name: '자신감',   group: 'growth', note: '체육·검술·칭찬으로' },
    { key: 'happiness',  name: '행복도',   group: 'cond',   note: '스트레스가 낮아야 오른다', max: 100 },
    { key: 'affection',  name: '친밀도',   group: 'cond',   note: '대화·선물로 오른다', max: 100 },
    { key: 'fatigue',    name: '피로도',   group: 'cond',   note: '80부터 성공률 저하, 100이면 강제 휴식', max: 100 },
    { key: 'stress',     name: '스트레스', group: 'cond',   note: '95 이상이면 병이 온다. 100이면 병원비', max: 100 }
  ];

  var START_STATS = {
    intel: 12, stamina: 14, sense: 10, creativity: 10,
    charm: 12, morality: 20, social: 10, confidence: 14,
    happiness: 55, affection: 20, fatigue: 0, stress: 5
  };

  /* ---------- 교육 9종 ---------- */
  var EDU = [
    {
      id: 'study', kind: 'edu', name: '학문 공부', short: '학문',
      icon: 'assets/card/study.jpg',
      desc: '책상에 앉아 책과 씨름해요. 지능이 크게, 도덕성이 조금 올라요.',
      cost: 30, pay: 0, gains: { intel: 2.6, morality: 0.7 },
      fatigue: 16, stress: 8, baseRate: 0.93
    },
    {
      id: 'music', kind: 'edu', name: '음악 레슨', short: '음악',
      icon: 'assets/card/music.jpg',
      desc: '기타를 메고 노래를 불러요. 감성과 매력이 올라요.',
      cost: 35, pay: 0, gains: { sense: 2.4, charm: 1.0 },
      fatigue: 14, stress: 6, baseRate: 0.9
    },
    {
      id: 'art', kind: 'edu', name: '미술 교실', short: '미술',
      icon: 'assets/card/art.jpg',
      desc: '이젤 앞에서 그림을 그려요. 창의력과 감성이 올라요.',
      cost: 35, pay: 0, gains: { creativity: 2.4, sense: 0.9 },
      fatigue: 15, stress: 7, baseRate: 0.9
    },
    {
      id: 'sport', kind: 'edu', name: '체육 활동', short: '체육',
      icon: 'assets/card/scene_cheer.jpg',
      desc: '몸을 움직이며 달려요. 체력과 자신감이 오르고 스트레스가 줄어요.',
      cost: 25, pay: 0, gains: { stamina: 2.6, confidence: 1.1 },
      fatigue: 18, stress: -4, baseRate: 0.94, heavy: true
    },
    {
      id: 'dance', kind: 'edu', name: '무용 교실', short: '무용',
      icon: 'assets/char/hero2.jpg',
      desc: '거울 앞에서 몸을 풀어요. 매력과 체력, 감성이 함께 올라요.',
      cost: 40, pay: 0, gains: { charm: 2.2, stamina: 0.9, sense: 0.6 },
      fatigue: 17, stress: 7, baseRate: 0.88, heavy: true,
      req: { stats: { stamina: 20 } }
    },
    {
      id: 'cook', kind: 'edu', name: '요리 교실', short: '요리',
      icon: 'assets/card/cook.jpg',
      desc: '밀가루를 반죽하고 국을 끓여요. 창의력과 사교성이 올라요.',
      cost: 32, pay: 0, gains: { creativity: 1.3, social: 1.0, stamina: 0.7 },
      fatigue: 15, stress: 6, baseRate: 0.91
    },
    {
      id: 'etiquette', kind: 'edu', name: '예절 수업', short: '예절',
      icon: 'assets/card/book.jpg',
      desc: '인사와 말투, 자리 지키는 법을 배워요. 도덕성과 매력이 올라요.',
      cost: 38, pay: 0, gains: { morality: 1.8, charm: 1.2, confidence: 0.5 },
      fatigue: 10, stress: 8, baseRate: 0.92,
      req: { stats: { sense: 15 } }
    },
    {
      id: 'magic', kind: 'edu', name: '마법 수업', short: '마법',
      icon: 'assets/card/alchemy.jpg',
      desc: '주문과 별자리를 외워요. 지능과 창의력이 크게, 감성이 조금 올라요.',
      cost: 55, pay: 0, gains: { intel: 2.0, creativity: 1.6, sense: 0.6 },
      fatigue: 20, stress: 12, baseRate: 0.78,
      req: { stats: { intel: 30 } }
    },
    {
      id: 'sword', kind: 'edu', name: '검술 훈련', short: '검술',
      icon: 'assets/face/resolve.jpg',
      desc: '목검을 휘두르며 자세를 잡아요. 체력과 자신감이 크게 올라요.',
      cost: 45, pay: 0, gains: { stamina: 2.2, confidence: 1.4 },
      fatigue: 20, stress: 9, baseRate: 0.82, heavy: true,
      req: { stats: { stamina: 30 } }
    }
  ];

  /* ---------- 아르바이트 10종 (v0.8.1: 약초원 조수·등대지기 조수 추가) ---------- */
  var JOB = [
    {
      id: 'cafe', kind: 'job', name: '카페 알바', short: '카페',
      icon: 'assets/card/scene_mug.jpg',
      desc: '컵을 닦고 커피를 내려요. 돈을 벌고 사교성이 올라요.',
      cost: 0, pay: 112, gains: { social: 1.6, stamina: 0.7 },
      fatigue: 16, stress: 9, baseRate: 0.9
    },
    {
      id: 'flower', kind: 'job', name: '꽃집 알바', short: '꽃집',
      icon: 'assets/card/flower.jpg',
      desc: '꽃을 다듬고 다발을 묶어요. 돈을 벌고 매력과 감성이 올라요.',
      cost: 0, pay: 90, gains: { charm: 1.5, sense: 0.8 },
      fatigue: 14, stress: 6, baseRate: 0.92
    },
    {
      id: 'library', kind: 'job', name: '도서관 정리', short: '도서관',
      icon: 'assets/card/scene_cat.jpg',
      desc: '책을 제자리에 꽂고 서가를 닦아요. 조용하고 편안한 일이에요.',
      cost: 0, pay: 85, gains: { intel: 1.4, morality: 0.6 },
      fatigue: 10, stress: 5, baseRate: 0.93,
      req: { stats: { intel: 25 } }
    },
    {
      id: 'restaurant', kind: 'job', name: '식당 도우미', short: '식당',
      icon: 'assets/card/cook.jpg',
      desc: '주방을 돕고 상을 나릅니다. 보수는 좋지만 몸이 무거워요.',
      cost: 0, pay: 131, gains: { stamina: 1.2, social: 1.0 },
      fatigue: 22, stress: 12, baseRate: 0.85, heavy: true,
      req: { stats: { stamina: 25 } }
    },
    {
      id: 'boutique', kind: 'job', name: '의상점 점원', short: '의상점',
      icon: 'assets/outfit/lineup.jpg',
      desc: '옷을 골라 주고 손님을 맞아요. 매력과 사교성이 올라요.',
      cost: 0, pay: 110, gains: { charm: 1.4, social: 0.9 },
      fatigue: 14, stress: 7, baseRate: 0.89,
      req: { stats: { charm: 30 } }
    },
    {
      id: 'farm', kind: 'job', name: '농장 일손', short: '농장',
      icon: 'assets/room/autumn.jpg',
      desc: '흙을 만지고 작물을 옮겨요. 체력이 크게 오르지만 힘들어요.',
      cost: 0, pay: 102, gains: { stamina: 1.8, morality: 0.5 },
      fatigue: 24, stress: 8, baseRate: 0.88, heavy: true,
      req: { stats: { stamina: 35 } }
    },
    {
      id: 'magicshop', kind: 'job', name: '마법 상점', short: '마법 상점',
      icon: 'assets/card/alchemy.jpg',
      desc: '약병을 분류하고 손님에게 설명해요. 지능과 감성이 필요해요.',
      cost: 0, pay: 162, gains: { intel: 1.2, sense: 1.0, creativity: 0.6 },
      fatigue: 16, stress: 10, baseRate: 0.8,
      req: { stats: { intel: 40, sense: 30 } }
    },
    {
      id: 'palace', kind: 'job', name: '왕궁 보조', short: '왕궁',
      icon: 'assets/char/hero.jpg',
      desc: '궁정의 잔심부름을 맡아요. 평판이 쌓여야 들어갈 수 있어요.',
      cost: 0, pay: 200, gains: { social: 1.2, morality: 1.0, confidence: 0.8 },
      fatigue: 18, stress: 14, baseRate: 0.76,
      req: { stats: { morality: 40, social: 35 }, reputation: 10, year: 2 }
    },
    /* v0.8.1 — 중후반 선택을 넓히는 알바 2종 */
    {
      id: 'herb', kind: 'job', name: '약초원 조수', short: '약초원',
      icon: 'assets/world/forest.jpg',
      desc: '잎을 골라 말리고 약초를 묶어요. 창의력과 감성, 도덕성이 함께 올라요.',
      cost: 0, pay: 118, gains: { creativity: 1.3, sense: 1.1, morality: 0.4 },
      fatigue: 15, stress: 7, baseRate: 0.88,
      req: { stats: { sense: 26, creativity: 20 } }
    },
    {
      id: 'keeper', kind: 'job', name: '등대지기 조수', short: '등대지기',
      icon: 'assets/world/beacon.jpg',
      desc: '등대 불을 손보고 배를 기다려요. 감성과 자신감이 크게 올라요.',
      cost: 0, pay: 150, gains: { sense: 1.2, confidence: 1.3, stamina: 0.6 },
      fatigue: 17, stress: 9, baseRate: 0.83,
      req: { stats: { sense: 30, confidence: 30 }, year: 2 }
    }
  ];

  /* ---------- 휴식·외출·병원 ---------- */
  var REST = [
    {
      id: 'rest', kind: 'rest', name: '푹 쉬기', short: '휴식',
      icon: 'assets/card/scene_mug.jpg',
      desc: '이불 속에서 따뜻한 차를 마셔요. 피로와 스트레스가 크게 줄어요.',
      cost: 0, pay: 0, gains: { happiness: 3 },
      fatigue: -40, stress: -28, baseRate: 1
    },
    {
      id: 'outing', kind: 'rest', name: '나들이', short: '외출',
      icon: 'assets/card/scene_wave.jpg',
      desc: '마을을 걷고 바람을 쐬어요. 기분이 좋아지고 사교성·친밀도가 올라요.',
      cost: 20, pay: 0, gains: { happiness: 6, social: 1.5, charm: 0.8, affection: 2 },
      fatigue: 4, stress: -15, baseRate: 1
    },
    {
      id: 'hospital', kind: 'rest', name: '병원 가기', short: '병원',
      icon: 'assets/room/bedroom.jpg',
      desc: '아플 때 진료를 받아요. 병이 바로 낫고 스트레스도 조금 줄어요.',
      cost: 50, pay: 0, gains: { happiness: 2 },
      fatigue: -10, stress: -10, baseRate: 1, cureAll: true
    }
  ];

  var ACTIONS = EDU.concat(JOB, REST);
  var ACTION_MAP = {};
  ACTIONS.forEach(function (a) { ACTION_MAP[a.id] = a; });

  var KIND_LABEL = { edu: '교육', job: '아르바이트', rest: '휴식·외출', festival: '축제', tournament: '전국 대회' };

  /* ---------- 상점 아이템 16종 ---------- */
  var ITEMS = [
    /* 소모품 — 가방에서 바로 사용 */
    {
      id: 'snack', cat: 'food', name: '도시락', price: 25, icon: 'food',
      desc: '직접 싼 김밥 도시락. 든든해서 기운이 나요.',
      gains: { happiness: 3 }, fatigue: -8, stress: 0
    },
    {
      id: 'tea', cat: 'food', name: '따뜻한 홍차', price: 20, icon: 'food',
      desc: '김이 오르는 홍차 한 잔. 마음이 조금 풀려요.',
      gains: { happiness: 2 }, fatigue: 0, stress: -8
    },
    {
      id: 'vitamin', cat: 'food', name: '비타민', price: 35, icon: 'medicine',
      desc: '피로를 크게 덜어 줘요. 바쁜 주에 하나씩.',
      gains: {}, fatigue: -14, stress: 0
    },
    {
      id: 'calm', cat: 'food', name: '마음의 약', price: 60, icon: 'medicine',
      desc: '긴장을 풀어 주는 약. 스트레스가 크게 줄어요.',
      gains: { happiness: 2 }, fatigue: 0, stress: -25
    },
    /* 약 — 병을 치료 */
    {
      id: 'coldmed', cat: 'medicine', name: '감기약', price: 40, icon: 'medicine',
      desc: '감기를 바로 낫게 해요. 다른 병에는 약해요.',
      cure: ['cold'], gains: {}, fatigue: -4, stress: 0
    },
    {
      id: 'remedy', cat: 'medicine', name: '만능 약', price: 85, icon: 'medicine',
      desc: '어떤 병이든 낫게 해요. 값이 비싼 대신 확실해요.',
      cure: 'all', gains: {}, fatigue: -10, stress: 0
    },
    /* 선물 — 교감 > 선물하기에서 사용 */
    {
      id: 'letter', cat: 'gift', name: '편지지 세트', price: 30, icon: 'gift',
      desc: '노아에게 짧은 편지를 써서 건네요.',
      gains: { affection: 4, happiness: 2 }
    },
    {
      id: 'bouquet', cat: 'gift', name: '꽃다발', price: 40, icon: 'gift',
      desc: '계절 꽃을 묶은 작은 다발. 노아가 좋아해요.',
      gains: { affection: 6, happiness: 4 }
    },
    {
      id: 'hairpin', cat: 'gift', name: '리본 머리핀', price: 55, icon: 'gift',
      desc: '보랏빛 리본 핀. 머리에 꽂으면 잘 어울려요.',
      gains: { affection: 8, happiness: 3, charm: 1 }
    },
    {
      id: 'album', cat: 'gift', name: '음악 앨범', price: 70, icon: 'gift',
      desc: '노아가 좋아하는 연주곡이 담긴 앨범.',
      gains: { affection: 9, happiness: 4, sense: 2 }
    },
    {
      id: 'necklace', cat: 'gift', name: '별빛 목걸이', price: 120, icon: 'gift',
      desc: '작은 별이 달린 목걸이. 아주 특별한 날에.',
      gains: { affection: 14, happiness: 6, charm: 2 }
    },
    /* 축제 기념품 — 상점에서 팔지 않고 축제에서만 얻는다 */
    {
      id: 'wreath', cat: 'gift', souvenir: true, name: '봄꽃 화관', price: 0, icon: 'gift',
      desc: '봄꽃 축제에서 받은 화관. 향기가 오래 남아요.',
      gains: { affection: 10, happiness: 5, charm: 1 }
    },
    {
      id: 'score', cat: 'gift', souvenir: true, name: '별빛 악보', price: 0, icon: 'gift',
      desc: '여름 음악회에서 받은 악보. 노아의 이름이 적혀 있어요.',
      gains: { affection: 10, happiness: 5, sense: 1 }
    },
    {
      id: 'recipe', cat: 'gift', souvenir: true, name: '황금 레시피', price: 0, icon: 'gift',
      desc: '가을 요리 대회에서 받은 레시피. 금박이 반짝여요.',
      gains: { affection: 10, happiness: 5, creativity: 1 }
    },
    {
      id: 'crystal', cat: 'gift', souvenir: true, name: '겨울 마법 수정', price: 0, icon: 'gift',
      desc: '겨울 마법 경연에서 받은 수정. 손에 쥐면 따뜻해요.',
      gains: { affection: 10, happiness: 5, intel: 1 }
    },
    /* v0.6 전국 대회 트로피 — 대회 1위에게만 주는 기념품 */
    {
      id: 'trophy_play', cat: 'gift', souvenir: true, name: '황금 연극 트로피', price: 0, icon: 'gift',
      desc: '전국 연극제에서 받은 황금 가면 트로피. 객석의 박수가 담겨 있어요.',
      gains: { affection: 10, happiness: 5, charm: 1 }
    },
    {
      id: 'trophy_invent', cat: 'gift', souvenir: true, name: '황금 발명 트로피', price: 0, icon: 'gift',
      desc: '전국 발명 대회에서 받은 황금 톱니 트로피. 아이디어가 반짝여요.',
      gains: { affection: 10, happiness: 5, intel: 1 }
    },
    {
      id: 'trophy_dance', cat: 'gift', souvenir: true, name: '황금 무용 트로피', price: 0, icon: 'gift',
      desc: '전국 무용 대회에서 받은 황금 날개 트로피. 박자가 아직도 들려요.',
      gains: { affection: 10, happiness: 5, charm: 1 }
    },
    /* v0.7.0 유적 보스 보상 — 상점에서 팔지 않는 기념품 */
    {
      id: 'relic_moon', cat: 'gift', souvenir: true, name: '유적의 달 조각', price: 0, icon: 'gift',
      desc: '봉인된 제단에서 얻은 달 조각. 손에 쥐면 밤이 조금 밝아져요.',
      gains: { affection: 10, happiness: 5, intel: 1 }
    },
    /* v0.8.0 심층 전리품 — 상점에서 팔지 않는 희귀 기념품 */
    {
      id: 'relic_ancient', cat: 'gift', souvenir: true, name: '고대의 인장', price: 0, icon: 'gift',
      desc: '숨겨진 보물고의 봉인에서 나온 인장. 누구의 것인지는 아무도 몰라요.',
      gains: { affection: 12, happiness: 6, morality: 1.5 }
    },
    {
      id: 'relic_star', cat: 'gift', souvenir: true, name: '별의 파편', price: 0, icon: 'gift',
      desc: '고대 수호자의 홀에서 얻은 별빛 수정 조각. 손바닥 안에서 작게 반짝여요.',
      gains: { affection: 14, happiness: 8, sense: 2 }
    },
    /* 꾸미기 — 사면 방에 놓여 매주 조금씩 도움 */
    {
      id: 'rug', cat: 'decor', name: '폭신 러그', price: 90, icon: 'room',
      desc: '발끝이 따뜻해지는 러그. 매주 행복도가 조금 올라요.',
      passive: { happiness: 1 }
    },
    {
      id: 'lamp', cat: 'decor', name: '스탠드 조명', price: 80, icon: 'room',
      desc: '은은한 불빛. 매주 스트레스가 조금 줄어요.',
      passive: { stress: -1 }
    },
    {
      id: 'plant', cat: 'decor', name: '작은 화분', price: 70, icon: 'room',
      desc: '창가에 두는 화분. 매주 행복도와 감성이 조금 올라요.',
      passive: { happiness: 1, sense: 0.1 }
    },
    {
      id: 'bookshelf', cat: 'decor', name: '작은 책장', price: 110, icon: 'room',
      desc: '손 닿는 곳의 책장. 매주 지능이 아주 조금 올라요.',
      passive: { intel: 0.2 }
    },
    {
      id: 'curtain', cat: 'decor', name: '햇살 커튼', price: 65, icon: 'room',
      desc: '아침 햇살을 부드럽게 거르는 커튼. 매주 피로가 조금 줄어요.',
      passive: { fatigue: -1 }
    },
    {
      id: 'vanity', cat: 'decor', name: '화장대', price: 220, icon: 'room',
      desc: '작은 거울이 달린 화장대. 매주 매력이 조금씩 올라요.',
      passive: { charm: 0.15 }
    },
    {
      id: 'piano', cat: 'decor', name: '작은 피아노', price: 260, icon: 'room',
      desc: '방 한쪽의 작은 피아노. 매주 감성이 조금씩 올라요.',
      passive: { sense: 0.15 }
    },
    {
      id: 'desk', cat: 'decor', name: '넓은 책상', price: 300, icon: 'room',
      desc: '책과 노트를 펼쳐 두는 책상. 매주 지능이 조금씩 올라요.',
      passive: { intel: 0.15 }
    }
  ];
  /* ---------- v0.4 꾸미기 — 의상 7벌(기본 포함) ----------
     wear: 홈 화면 전용 초상 (null이면 기존 표정 초상 8종을 그대로 쓴다)
     passive: 장착하고 있는 동안 매주 붙는 효과
  -------------------------------------------------------- */
  var OUTFITS = [
    {
      id: 'outfit_basic', cat: 'outfit', kind: 'outfit', name: '기본 원피스', price: 0, icon: 'outfit',
      wear: null, owned0: true,
      desc: '처음부터 입고 있던 포근한 원피스. 표정이 그대로 보여요.',
      passive: {}
    },
    {
      id: 'outfit_school', cat: 'outfit', kind: 'outfit', name: '교복', price: 150, icon: 'outfit',
      wear: 'assets/outfit/wear_school.jpg',
      desc: '남색 자켓에 크림색 리본. 책을 안고 다니고 싶어지는 옷이에요.',
      passive: { intel: 0.2, morality: 0.2 }
    },
    {
      id: 'outfit_dress', cat: 'outfit', kind: 'outfit', name: '파티 드레스', price: 180, icon: 'outfit',
      wear: 'assets/outfit/wear_dress.jpg',
      desc: '라벤더빛 레이스 드레스. 연회장 문이 저절로 열릴 것 같아요.',
      passive: { charm: 0.3 }
    },
    {
      id: 'outfit_hanbok', cat: 'outfit', kind: 'outfit', name: '고운 한복', price: 200, icon: 'outfit',
      wear: 'assets/outfit/wear_hanbok.jpg',
      desc: '연보랏빛 치마에 꽃 머리장식. 걸음마다 치마가 부드럽게 흔들려요.',
      passive: { morality: 0.3 }
    },
    {
      id: 'outfit_robe', cat: 'outfit', kind: 'outfit', name: '마법사 로브', price: 220, icon: 'outfit',
      wear: 'assets/outfit/wear_robe.jpg',
      desc: '별과 초승달이 수놓인 로브와 뾰족모자. 지팡이 끝이 은은하게 빛나요.',
      passive: { intel: 0.3 }
    },
    {
      id: 'outfit_cape', cat: 'outfit', kind: 'outfit', name: '모험가 망토', price: 240, icon: 'outfit',
      wear: 'assets/outfit/wear_cape.jpg',
      desc: '가죽 조끼에 짧은 붉은 망토. 고글을 이마에 올리면 준비 완료예요.',
      passive: { stamina: 0.3, confidence: 0.2 }
    },
    {
      id: 'outfit_stage', cat: 'outfit', kind: 'outfit', name: '무대 의상', price: 280, icon: 'outfit',
      wear: 'assets/outfit/wear_stage.jpg',
      desc: '스팽글이 반짝이는 무대 의상. 노래 한 소절이면 조명이 켜져요.',
      passive: { sense: 0.3, charm: 0.2 }
    }
  ];
  ITEMS = ITEMS.concat(OUTFITS);

  /* ---------- v0.4 꾸미기 — 액세서리 6종 ---------- */
  var ACCESSORIES = [
    {
      id: 'acc_beret', cat: 'acc', kind: 'acc', name: '베레모', price: 50, icon: 'acc',
      desc: '살짝 기울여 쓴 베레모. 창의력이 조금 올라요.',
      passive: { creativity: 0.15 }
    },
    {
      id: 'acc_ribbon', cat: 'acc', kind: 'acc', name: '새틴 리본', price: 60, icon: 'acc',
      desc: '머리 한쪽을 묶는 보랏빛 리본. 매력이 조금 올라요.',
      passive: { charm: 0.15 }
    },
    {
      id: 'acc_cat', cat: 'acc', kind: 'acc', name: '고양이 귀', price: 70, icon: 'acc',
      desc: '말랑한 고양이 귀 머리띠. 행복도가 조금 올라요.',
      passive: { happiness: 1 }
    },
    {
      id: 'acc_flower', cat: 'acc', kind: 'acc', name: '꽃 화관', price: 80, icon: 'acc',
      desc: '계절 꽃을 엮은 화관. 감성과 행복도가 조금 올라요.',
      passive: { sense: 0.15, happiness: 0.5 }
    },
    {
      id: 'acc_headset', cat: 'acc', kind: 'acc', name: '음악 헤드폰', price: 90, icon: 'acc',
      desc: '노아가 제일 좋아하는 라벤더 헤드폰. 감성이 조금 올라요.',
      passive: { sense: 0.2 }
    },
    {
      id: 'acc_tiara', cat: 'acc', kind: 'acc', name: '별빛 티아라', price: 150, icon: 'acc',
      desc: '작은 별이 달린 티아라. 매력이 조금 크게 올라요.',
      passive: { charm: 0.25 }
    }
  ];
  ITEMS = ITEMS.concat(ACCESSORIES);

  var ITEM_MAP = {};
  ITEMS.forEach(function (it) { ITEM_MAP[it.id] = it; });
  var ITEM_CATS = { food: '소모품', medicine: '약', gift: '선물', decor: '꾸미기', outfit: '의상', acc: '액세서리' };
  var SHOP_TABS = [
    { key: 'consume', label: '소모품·약', cats: ['food', 'medicine'] },
    { key: 'gift', label: '선물', cats: ['gift'] },
    { key: 'decor', label: '꾸미기', cats: ['decor'] },
    { key: 'wear', label: '옷장', cats: ['outfit', 'acc'] }
  ];
  var OUTFIT_MAP = {};
  OUTFITS.forEach(function (o) { OUTFIT_MAP[o.id] = o; });
  var ACC_MAP = {};
  ACCESSORIES.forEach(function (a) { ACC_MAP[a.id] = a; });
  var FURNITURE_SLOTS = 4;

  /* ---------- v0.8.3 방 가구 터치 반응 ----------
     홈 화면 방에 놓인 가구를 누르면 노아가 짧게 대답한다 (연출만, 밸런스 영향 없음).
     sfx는 audio.js의 음이름(SCALE)이다. */
  var FURN_REACT = {
    rug: { name: '폭신 러그', sfx: 'do', lines: [
      '발끝이 폭신해. 이 위에 앉아 있으면 마음이 놓여.',
      '러그 결을 따라 하루가 천천히 넘어가.',
      '여기 앉아서 창밖을 보는 시간이 제일 좋아.'
    ] },
    lamp: { name: '스탠드 조명', sfx: 'mi', lines: [
      '불을 켜 두면 밤이 조금 덜 무서워.',
      '은은한 빛이라 책 읽기에 딱 좋아.',
      '이 불빛 아래 있으면 마음이 스르르 풀려.'
    ] },
    plant: { name: '작은 화분', sfx: 'sol', lines: [
      '새 잎이 하나 더 났어. 봐, 조그맣게.',
      '물을 주고 나면 나도 같이 자란 기분이야.',
      '이 화분은 오늘도 조용히 인사해.'
    ] },
    bookshelf: { name: '작은 책장', sfx: 're', lines: [
      '책장을 넘기다 보면 시간이 금방 가.',
      '여기 꽂힌 책 중에 한 권은 아직 안 읽었어.',
      '책등을 손끝으로 훑으면 마음이 정리돼.'
    ] },
    curtain: { name: '햇살 커튼', sfx: 'fa', lines: [
      '커튼 사이로 햇살이 한 줄 들어와. 예쁘지.',
      '아침엔 이 커튼이 나를 깨워.',
      '바람이 커튼을 밀면 방이 살아 있는 것 같아.'
    ] },
    vanity: { name: '화장대', sfx: 'la', lines: [
      '거울 속의 나, 오늘은 좀 괜찮아 보여.',
      '머리를 묶는 동안 하루가 시작돼.',
      '작은 거울에도 다정하게 웃어 주고 싶어.'
    ] },
    piano: { name: '작은 피아노', sfx: 'highdo', lines: [
      '한 음만 눌러도 방이 노래해.',
      '오늘은 짧은 멜로디 하나 만들어 봤어.',
      '피아노 뚜껑을 열면 손이 먼저 움직여.'
    ] },
    desk: { name: '넓은 책상', sfx: 'ti', lines: [
      '책상을 펼치면 마음도 넓어져.',
      '여기 앉아서 오늘 할 일을 하나씩 적어 볼까.',
      '노트 한 장을 다 채우면 뿌듯해.'
    ] }
  };

  /* ---------- 질병 4종 ---------- */
  var ILLNESS = {
    cold: {
      id: 'cold', name: '감기', weeks: 2, ratePenalty: 0.12,
      fatiguePerWeek: 2, happinessPerWeek: -2, heavyBlock: false,
      desc: '콧물이 나고 몸이 으슬으슬해요. 무리하지 않는 게 좋아요.',
      cureItems: ['coldmed', 'remedy']
    },
    ache: {
      id: 'ache', name: '몸살', weeks: 2, ratePenalty: 0.18,
      fatiguePerWeek: 3, happinessPerWeek: -3, heavyBlock: true,
      desc: '온몸이 쑤시고 열이 나요. 힘쓰는 일은 할 수 없어요.',
      cureItems: ['remedy']
    },
    gastritis: {
      id: 'gastritis', name: '위염', weeks: 2, ratePenalty: 0.15,
      fatiguePerWeek: 2, happinessPerWeek: -3, heavyBlock: false,
      desc: '속이 쓰리고 입맛이 없어요. 마음을 편히 먹어야 해요.',
      cureItems: ['remedy']
    },
    burnout: {
      id: 'burnout', name: '탈진', weeks: 3, ratePenalty: 0.30,
      fatiguePerWeek: 1, happinessPerWeek: -5, heavyBlock: true,
      desc: '아무것도 하기 싫고 몸이 무거워요. 오래 쉬어야 나아요.',
      cureItems: ['remedy']
    }
  };

  /* ---------- 교감 ---------- */
  var CARE = {
    talk: {
      name: '대화하기', sub: '주 1회', desc: '오늘 있었던 일을 이야기해요.',
      affection: [0.7, 1.2], happiness: 1
    },
    praise: {
      name: '칭찬하기', sub: '주 1회', desc: '잘한 점을 콕 집어 말해 줘요.',
      confidence: 2, happiness: 2, affection: 0.3
    },
    counsel: {
      name: '고민 상담', sub: '주 1회 · 친밀도 30', desc: '마음속 고민을 들어 줘요.',
      stress: -18, happiness: 3, affection: 0.6
    },
    gift: {
      name: '선물하기', sub: '아이템 사용', desc: '가방 속 선물을 건네요.'
    }
  };

  var CARE_LINES = {
    praise: {
      low: [
        '칭찬받으니까… 조금 쑥스러워요.',
        '그렇게 말해 주시니까 기분이 좋아요.'
      ],
      mid: [
        '제가 그렇게 잘했어요? 기억해 둘게요.',
        '당신에게 인정받는 게 제일 좋아요.'
      ],
      high: [
        '당신이 해 주는 말은 다 진짜 같아요.',
        '그 한마디 들으려고 오늘도 열심히 한 거예요.'
      ]
    },
    praiseTired: [
      '지금은 칭찬보다 조용히 옆에 있어 주는 게 좋아요.',
      '고마운데… 지금은 조금만 쉬고 싶어요.'
    ],
    counsel: {
      low: [
        '들어 주셔서 조금 가벼워졌어요.',
        '이런 말은 처음 해 봐요. 들어 줘서 고마워요.'
      ],
      mid: [
        '정리해서 말하고 나니 마음이 놓여요.',
        '당신에게는 다 말해도 될 것 같아요.'
      ],
      high: [
        '당신 앞에서는 약한 모습도 숨기지 않아도 돼요.',
        '이 시간이 제일 편해요. 정말로.'
      ]
    },
    counselRefuse: [
      '아직… 그런 이야기는 조금 어려워요.',
      '마음의 준비가 되면 먼저 말씀드릴게요.'
    ],
    gift: {
      low: [
        '저한테요? 고마워요, 소중히 할게요.',
        '이런 건 처음 받아 봐요. 어디에 둘까요.'
      ],
      mid: [
        '당신이 고른 거라서 더 좋아요.',
        '제 취향을 어떻게 알았어요? 신기해.'
      ],
      high: [
        '이거, 매일 보고 있을 거예요.',
        '당신과 함께라면 작은 것도 다 특별해요.'
      ]
    },
    noGift: '가방에 선물할 게 없어요. 상점에서 먼저 사 올까요?'
  };

  /* 주간 랜덤 이벤트 (v0.1 그대로 + v0.2 2종) */
  var EVENTS = [
    { id: 'coin', kinds: ['edu', 'job', 'rest'], chance: 0.07, text: '길바닥에서 반짝이는 동전을 주웠어요. +15 G', effects: { gold: 15 } },
    { id: 'friend', kinds: ['edu', 'job'], chance: 0.07, text: '옆자리 사람과 이야기를 나눴어요. 사교성 +2', effects: { social: 2 } },
    { id: 'rain', kinds: ['edu', 'job', 'rest'], chance: 0.06, text: '비가 내려 하루 종일 기분이 가라앉았어요. 행복 -3', effects: { happiness: -3 } },
    { id: 'praise', kinds: ['edu'], chance: 0.07, text: '선생님이 “잘하고 있어요”라고 말해 주셨어요. 자신감 +2', effects: { confidence: 2 } },
    { id: 'tip', kinds: ['job'], chance: 0.09, text: '단골손님이 팁을 남겼어요. +10 G', effects: { gold: 10 } },
    { id: 'cat', kinds: ['rest'], chance: 0.08, text: '고양이가 무릎에 올라와 잠들었어요. 행복 +4', effects: { happiness: 4 } },
    { id: 'letter', kinds: ['edu', 'job', 'rest'], chance: 0.05, text: '오래된 친구에게서 편지가 왔어요. 친밀도 +3', effects: { affection: 3 } },
    { id: 'ache', kinds: ['job', 'edu'], chance: 0.05, text: '무리했는지 어깨가 뻐근해요. 피로 +6', effects: { fatigue: 6 } },
    { id: 'gossip', kinds: ['job'], chance: 0.05, text: '손님들이 노아를 칭찬했어요. 평판 +1, 자신감 +1', effects: { reputation: 1, confidence: 1 } },
    { id: 'sale', kinds: ['rest'], chance: 0.05, text: '지나가던 상점에서 세일을 했어요. +12 G', effects: { gold: 12 } }
  ];

  /* =========================================================
     v0.8.1 — 주말 랜덤 이벤트 6종
     일정을 마치고 주말로 넘어갈 때(그 주에 마을 이벤트가 없었을 때) 확률로 열린다.
     선택지마다 소소한 능력치·소지금·기분 변화가 붙고, 최근 4종은 다시 나오지 않는다.
     그림은 새로 그리지 않고 기존 배경·카드 일러스트를 그대로 쓴다.
     ========================================================= */
  var WEEKEND_EVENTS = [
    {
      id: 'wk_cat', img: 'assets/card/scene_cat.jpg',
      title: '문 앞의 길고양이',
      text: '주말 아침, 문 앞에 낯선 고양이가 앉아 있어요. 꼬리를 살랑이며 노아를 올려다봐요.',
      choices: [
        { label: '우유를 조금 나눠 준다', effects: { gold: -5, happiness: 4, affection: 1 },
          result: '고양이가 우유를 다 먹고, 노아의 발등에 이마를 부볐어요. 노아가 한참 웃었습니다.' },
        { label: '한참 쓰다듬다 돌아선다', effects: { happiness: 2, stress: -3 },
          result: '부드러운 털이 손끝에 남았어요. 주말이 조금 가벼워졌습니다.' }
      ]
    },
    {
      id: 'wk_market', img: 'assets/world/market.jpg',
      title: '주말 장터',
      text: '주말 장터가 열렸어요. 좌판마다 김이 오르고, 멀리서 누가 노아를 부르는 것 같아요.',
      choices: [
        { label: '구경만 하고 돌아온다', effects: { social: 1, happiness: 2, fatigue: 2 },
          result: '사람들 사이를 천천히 걸었어요. 웃음소리가 한참 따라왔습니다.' },
        { label: '작은 과자 한 봉지를 산다', effects: { gold: -12, happiness: 4, social: 1 },
          result: '봉지를 열자 달콤한 냄새가 퍼졌어요. 나눠 먹을 사람이 떠올랐습니다.' }
      ]
    },
    {
      id: 'wk_rain', img: 'assets/world/plaza.jpg',
      title: '비 오는 날의 우산',
      text: '돌아오는 길에 비가 쏟아졌어요. 처마 밑에서 우산 하나를 든 아이가 서 있어요.',
      choices: [
        { label: '우산을 함께 쓰고 걸어간다', effects: { social: 1, morality: 1, stress: -2 },
          result: '아이는 집 앞에서 두 번 인사했어요. 어깨 한쪽이 젖었지만 기분은 좋았습니다.' },
        { label: '우산을 빌려 주고 뛰어서 온다', effects: { morality: 2, fatigue: 4, happiness: 2 },
          result: '숨이 찼지만, 돌아보니 아이가 우산을 흔들고 있었어요.' }
      ]
    },
    {
      id: 'wk_stars', img: 'assets/world/hill.jpg',
      title: '별이 잘 보이는 밤',
      text: '주말 밤, 하늘이 유난히 맑아요. 노아가 창가에 턱을 괴고 앉아 별을 세고 있어요.',
      choices: [
        { label: '같이 별자리를 찾아본다', effects: { sense: 2, stress: -3 },
          result: '손끝으로 별을 이어 보는 동안 마음이 조용해졌어요. “저건 사슴자리예요.”' },
        { label: '일찍 자 두고 내일을 준비한다', effects: { fatigue: -6, stress: -2, happiness: 1 },
          result: '이불 속이 따뜻했어요. 다음 주가 조금 덜 무서웠습니다.' }
      ]
    },
    {
      id: 'wk_bakery', img: 'assets/card/cook.jpg',
      title: '이웃이 나눠 준 빵',
      text: '옆집 아주머니가 갓 구운 빵을 나눠 주셨어요. 손에 들면 아직 따뜻해요.',
      choices: [
        { label: '바로 감사 인사를 드린다', effects: { morality: 1, social: 1, happiness: 3 },
          result: '“자라는 게 보인다”는 말에 노아가 웃었어요. 빵보다 그 말이 오래 남았습니다.' },
        { label: '가방에 넣어 두고 아껴 먹는다', effects: { happiness: 2, affection: 1 },
          result: '다음 날 아침, 노아는 빵을 반으로 갈라 두었습니다.' }
      ]
    },
    {
      id: 'wk_port', img: 'assets/world/beacon.jpg',
      title: '멀리 켜진 등대 불',
      text: '주말 저녁, 멀리 포구의 등대 불이 켜졌어요. 노아가 그 불빛을 오래 바라봐요.',
      choices: [
        { label: '불빛을 보며 한참 앉아 있는다', effects: { sense: 1, stress: -4, happiness: 1 },
          result: '멀리서도 불빛은 꺼지지 않았어요. “저기도 누가 있겠죠.” 노아가 조용히 말했습니다.' },
        { label: '가족과 짧게 이야기를 나눈다', effects: { affection: 2, happiness: 2 },
          result: '오늘 있었던 일을 몇 마디 나눴을 뿐인데, 마음이 채워졌습니다.' }
      ]
    }
  ];

  /* 터치 대사 — 기분 × 친밀도 */
  var TALK = {
    happy: {
      low: ['오늘 기분이 정말 좋아요!', '창밖에 꽃이 피었어요. 같이 볼래요?', '이런 날은 노래를 부르고 싶어요.'],
      mid: ['같이 있으니 하루가 짧아요.', '당신 덕분에 웃을 일이 많아졌어요.', '오늘 있었던 일, 들어볼래요?'],
      high: ['나 지금, 세상에서 제일 행복해.', '당신이 있어서 좋아. 진짜로.', '이 시간이 계속되었으면 좋겠어요.']
    },
    neutral: {
      low: ['...오늘은 조용한 하루였어요.', '무슨 생각 하고 있어요?', '조금 피곤하지만 괜찮아요.'],
      mid: ['같이 차 한 잔 할래요?', '내일은 뭘 할까요?', '가끔은 아무것도 안 하는 게 좋아요.'],
      high: ['옆에 있어 줘서 고마워요.', '당신 생각을 자주 해요.', '이대로만 시간이 흐르면 좋겠다.']
    },
    tired: {
      low: ['몸이 무거워요... 조금만 쉴래요.', '눈이 자꾸 감겨요.', '오늘은 일찍 잘게요.'],
      mid: ['조금 지쳤어요. 그래도 괜찮아요.', '쉬고 나면 다시 잘할 수 있어요.', '내일은 좀 가볍게 지내요.'],
      high: ['힘들 때 옆에 있어 줘서 고마워요.', '당신이 있으면 조금 덜 힘들어요.', '조금만 기대도 될까요?']
    },
    sad: {
      low: ['요즘 마음이 무거워요.', '아무것도 하기 싫은 날이에요.', '...잠깐만 조용히 있을게요.'],
      mid: ['이런 날도 있는 거겠죠?', '조금만 안아 줘도 될까요.', '당신 앞에서는 약한 모습도 보여도 되죠?'],
      high: ['힘들 때마다 당신 생각이 나요.', '당신이 있어서 버틸 수 있어요.', '내일은 꼭 웃을 거예요. 같이요.']
    }
  };

  /* ---------- v0.8.0 — 홈 쓰다듬기·속마음 반응 (계절 × 컨디션 × 회차) ----------
     홈 초상을 쓰다듬으면 그 주의 계절(봄·여름·가을·겨울)과 노아의 컨디션
     (happy/neutral/tired/sad)에 맞는 대사가 나온다. 2회차 이상은 가끔 지난 삶을 기억하는 말을 한다.
  ------------------------------------------------------------ */
  var PET = {
    '봄': {
      happy: [
        '봄바람이 부는 날엔, 노아가 유난히 웃음이 많아요.',
        '오늘 햇살 좋죠? 머리 쓰다듬어 주는 손도 따뜻하고요.',
        '창밖에 꽃이 폈어요. 같이 보러 가요, 지금 바로.'
      ],
      neutral: [
        '...머리카락이 자꾸 눈에 들어와요. 정리해 줄래요?',
        '봄이라 그런가, 이상하게 마음이 들떠요.',
        '가만히 이렇게 있어도 되는 거죠? 오늘은요.'
      ],
      tired: [
        '조금만 더 기대도 돼요? 봄이라 몸이 나른해요.',
        '따뜻해서 그런지 자꾸 졸려요. 깨워 주세요.',
        '이번 주는 정말 열심히 했어요. 쓰다듬어 주니까 다 풀려요.'
      ],
      sad: [
        '...봄인데 마음은 아직 겨울이에요. 그래도 손은 따뜻하네요.',
        '위로해 주는 말보다, 이렇게 머리만 만져 주는 게 좋아요.',
        '꽃이 피는 걸 보면 조금은 괜찮아질 것 같아요.'
      ]
    },
    '여름': {
      happy: [
        '여름 햇살만큼 기분이 좋아요. 머리, 한 번 더!',
        '이런 날은 노래를 부르면서 걸어야 해요. 같이요.',
        '손이 시원해서 좋아요. 여름엔 이게 제일 부러워요.'
      ],
      neutral: [
        '더워서 머리가 붙어요. 그래도 기분은 나쁘지 않아요.',
        '매미 소리 들려요? 밤에는 조금 시원해질 거예요.',
        '여름은 길고, 하루는 짧아요. 이상하죠.'
      ],
      tired: [
        '땀 흘린 날엔 쓰다듬어 주는 게 제일 시원해요.',
        '더워서 아무것도 하기 싫은데, 이건 좋아요.',
        '물 한 잔 마시고 조금만 쉴게요. 옆에 있어 줘요.'
      ],
      sad: [
        '더운 날엔 슬픈 것도 땀처럼 흘러나가요. 금방 괜찮아질 거예요.',
        '밤이 되면 창문 열고 이야기해요. 그럼 좀 나아질지도요.',
        '...부채질처럼, 마음도 천천히 식으면 좋겠어요.'
      ]
    },
    '가을': {
      happy: [
        '낙엽 밟는 소리가 좋아요. 같이 걸으면 더 좋고요.',
        '가을 빛이 머리카락에 앉았어요. 예쁘죠?',
        '이 계절은 왜 이렇게 금방 지나갈까요. 아쉬워요.'
      ],
      neutral: [
        '바람이 시원해졌어요. 이런 날은 조용히 있어도 좋아요.',
        '책 한 권 들고 창가에 앉고 싶어요. 둘이서요.',
        '밤이 길어졌네요. 이야기할 시간이 늘었어요.'
      ],
      tired: [
        '해가 짧아져서 그런지 자꾸 피곤해요. 머리 좀 맡겨도 돼요?',
        '가을 저녁엔 따뜻한 차가 최고예요. 같이 마셔요.',
        '조금만 쉬면 다시 잘할 수 있어요. 지금은 이렇게.'
      ],
      sad: [
        '낙엽이 지는 걸 보면 괜히 마음이 가라앉아요.',
        '가을 탓으로 해 두면 좀 가벼워질까요.',
        '...마른 잎 위를 걷는 소리만 들려요. 그래도 옆에 있어 줘서 좋아요.'
      ]
    },
    '겨울': {
      happy: [
        '손이 차가운데, 머리는 따뜻하네요. 신기해요.',
        '겨울엔 이불 속이 제일 좋아요. ...같이요.',
        '눈 온 날엔 집 앞에서 다 같이 사진 찍어요. 약속해요.'
      ],
      neutral: [
        '입김이 보여요. 겨울이네요, 진짜.',
        '방이 이렇게 따뜻한데 밖엔 눈이 와요. 이상한 기분.',
        '겨울엔 말수가 줄어요. 대신 마음은 더 가까워지는 것 같아요.'
      ],
      tired: [
        '손이 얼어서 아무것도 못 하겠어요. 붙잡아 주세요.',
        '겨울이라 그런지 자꾸만 눈이 감겨요. 조금만 잘게요.',
        '이불을 꺼낼 시간이에요. ...쓰다듬어 주는 손, 안 떼도 돼요.'
      ],
      sad: [
        '겨울 창문에 김이 서려요. 이렇게 있으면 안 보여서 좋아요.',
        '...추운 데는 마음도 같이 얼어요. 따뜻하게 해 줘서 고마워요.',
        '봄이 오면 다 풀리겠죠. 그때까지만 이렇게 있어 줘요.'
      ]
    }
  };
  /* 2회차 이상 전용 — 지난 삶을 기억하는 말 (가끔 섞인다) */
  var PET_LOOP = [
    '이 손, 전에 잡아 본 것 같아요. 이상하죠.',
    '한 번 더 살아도, 저는 또 여기서 노아를 기다릴 거예요.',
    '지난번에도 이렇게 쓰다듬어 줬었죠. 기억나요?',
    '처음부터 다시 시작해도, 지금 기분이 좋아요.',
    '지난 3년의 저보다 지금의 제가 더 용감해요.',
    '같은 계절을 두 번 넘긴다는 게 이렇게 반가울 줄 몰랐어요.'
  ];
  /* 이번 주 첫 쓰다듬기 보너스 대사 */
  var PET_FIRST = [
    '이번 주 첫 쓰다듬기! 노아의 어깨가 조금 가벼워졌어요.',
    '노아가 눈을 감고 머리를 살짝 기대 왔습니다.',
    '노아가 작게 웃으며 손을 꽉 잡았어요.',
    '노아가 “기분 좋아졌어요”라고 말했어요.'
  ];
  /* 속마음 카드를 눌렀을 때 — 계절 × 컨디션별 한 줄 더 */
  var HEART_WHISPER = {
    '봄': {
      happy: '봄에는 새것이 자꾸 생겨서 좋아요. 노아도 그중 하나예요.',
      neutral: '봄바람이 불면, 하지 못한 이야기를 하나씩 꺼내 보고 싶어져요.',
      tired: '봄은 시작하는 계절이라 조금 무서워요. 아직 준비가 덜 됐는데요.',
      sad: '꽃이 피는 속도만큼 천천히 마음이 풀릴 거예요. 급하지 않게요.'
    },
    '여름': {
      happy: '여름밤은 짧아서 아쉬워요. 노아와 있을 땐 더 그렇고요.',
      neutral: '더운데도 집에 오면 시원해지는 그 순간을 좋아해요.',
      tired: '여름엔 쉬는 것도 일 같아요. 그래도 쉬라고 해 주세요.',
      sad: '여름의 슬픔은 땀처럼 흘러가요. 오늘 밤엔 그렇게 흘려보낼게요.'
    },
    '가을': {
      happy: '가을 햇살은 노아처럼 부드러워요. 조금 다정하고요.',
      neutral: '잎이 지는 걸 매년 보면서도, 아직 익숙해지지 않아요.',
      tired: '해가 일찍 지면 마음도 일찍 닫히고 싶어져요. 그런 날이에요.',
      sad: '가을 탓이에요. 노아 탓은 아니에요. 그렇게 말해 둘게요.'
    },
    '겨울': {
      happy: '겨울 방 안은 저를 제일 안전하게 해 줘요.',
      neutral: '눈이 오면 다들 조금 다정해져요. 그게 좋아요.',
      tired: '겨울엔 마음이 자주 차가워져요. 따뜻한 말 몇 마디면 녹아요.',
      sad: '창문에 김을 서려서 밖을 안 보이게 하고 싶은 마음이에요.'
    }
  };

  var TALK_RESPONSE = [
    '노아가 조용히 고개를 끄덕였어요.',
    '노아가 웃으며 손을 흔들었어요.',
    '노아의 볼이 살짝 붉어졌어요.',
    '노아가 당신의 손을 잠깐 잡았어요.'
  ];

  /* =========================================================
     v0.3 — 세계 확장: 지역 7곳 · NPC 7명 · 랜덤 이벤트 · 축제 4종
     ========================================================= */
  BALANCE.eventChance = 0.34;   // 턴마다 랜덤 이벤트가 열릴 확률
  BALANCE.recentEvents = 8;     // 최근 이벤트 기억 수 (반복 방지)
  BALANCE.weekendChance = 0.30; // 주말 이벤트가 열릴 확률 (그 주에 마을 이벤트가 없었을 때만)
  BALANCE.weekendRecent = 4;    // 주말 이벤트 최근 기억 수 (반복 방지)
  BALANCE.affMax = 100;
  BALANCE.affStages = [30, 60, 90];   // NPC 호감도 3단계 이벤트
  /* v0.7.3 — 2회차 이상 1주차 시작 보너스 · 2회차 전용 이벤트 해금 회차 */
  BALANCE.loopBonus = { gold: 100, reputation: 1 };
  BALANCE.loopUnlock = 2;

  /* ---------- 지역 7곳 ---------- */
  var REGIONS = [
    {
      id: 'plaza', name: '마을 광장', sub: '사람과 소식이 모이는 곳',
      img: 'assets/world/plaza.jpg', at: { x: 19, y: 26 }, cost: 0, npc: 'ria',
      desc: '분수와 노점이 늘어선 광장. 우체통 옆에서 누군가 손을 흔들어요.',
      bonus: { social: 1.4, happiness: 4 }, req: null
    },
    {
      id: 'market', name: '꽃시장', sub: '향기와 흥정이 가득한 거리',
      img: 'assets/world/market.jpg', at: { x: 80, y: 73 }, cost: 15, npc: 'sera',
      desc: '꽃다발과 과일을 든 상인들이 줄지어 서 있어요. 발끝마다 꽃잎이 떨어져 있어요.',
      bonus: { charm: 1.2, sense: 0.9, happiness: 3 }, req: null
    },
    {
      id: 'forest', name: '속삭임 숲', sub: '나뭇잎이 말을 거는 곳',
      img: 'assets/world/forest.jpg', at: { x: 79, y: 20 }, cost: 10, npc: 'haru',
      desc: '햇빛이 조각조각 떨어지는 숲. 나뭇잎 소리가 사람 말처럼 들려요.',
      bonus: { stamina: 1.2, sense: 1.0, stress: -4 }, req: { stats: { stamina: 20 } }
    },
    {
      id: 'lake', name: '달빛 호수', sub: '노 젓는 소리만 들리는 곳',
      img: 'assets/world/lake.jpg', at: { x: 15, y: 49 }, cost: 10, npc: 'luka',
      desc: '해 질 무렵 호수는 분홍빛으로 물들어요. 멀리서 노 젓는 소리가 들려요.',
      bonus: { sense: 1.2, happiness: 5, stress: -5 }, req: { stats: { sense: 22 } }
    },
    {
      id: 'school', name: '마법학교', sub: '별과 주문을 배우는 탑',
      img: 'assets/world/school.jpg', at: { x: 20, y: 76 }, cost: 20, npc: 'mir',
      desc: '종탑과 유리창이 늘어선 학교. 복도마다 주문 연습 소리가 새어 나와요.',
      bonus: { intel: 1.4, creativity: 0.9 }, req: { stats: { intel: 30 } }
    },
    {
      id: 'palace', name: '왕궁', sub: '붉은 융단이 깔린 성',
      img: 'assets/world/palace.jpg', at: { x: 80, y: 45 }, cost: 30, npc: 'arin',
      desc: '분수와 계단, 그리고 붉은 융단. 말소리만 들어도 등이 펴져요.',
      bonus: { charm: 1.2, morality: 1.2, confidence: 0.8 }, req: { stats: { charm: 32 }, reputation: 6 }
    },
    {
      id: 'path', name: '모험의 길', sub: '성문 밖으로 이어지는 길',
      img: 'assets/world/path.jpg', at: { x: 52, y: 78 }, cost: 25, npc: 'kail',
      desc: '이정표가 가리키는 곳마다 이름이 지워져 있어요. 바람이 거칠어요.',
      bonus: { stamina: 1.4, confidence: 1.2, fatigue: 8 }, req: { stats: { stamina: 38, confidence: 28 } }
    },
    /* v0.6 새 지역 2곳 */
    {
      id: 'beacon', name: '등대 마을', sub: '파도와 등대가 잠든 포구',
      img: 'assets/world/beacon.jpg', at: { x: 47, y: 12 }, cost: 15, npc: 'haena',
      desc: '하얀 등대가 서 있는 작은 포구. 밀려오는 파도 소리에 마음이 잔잔해져요.',
      bonus: { sense: 1.2, happiness: 5, stress: -5 }, req: { stats: { sense: 26 } }
    },
    {
      id: 'hill', name: '별빛 언덕', sub: '밤하늘을 읽는 천문대',
      img: 'assets/world/hill.jpg', at: { x: 50, y: 47 }, cost: 20, npc: 'haram',
      desc: '풀 향이 진한 언덕 위에 작은 천문대가 있어요. 밤이 되면 별이 손에 닿을 듯 가까워져요.',
      bonus: { intel: 1.3, sense: 1.0, creativity: 0.5, stress: -4 }, req: { stats: { intel: 34, sense: 30 } }
    }
  ];
  var REGION_MAP = {};
  REGIONS.forEach(function (r) { REGION_MAP[r.id] = r; });

  /* 스케줄의 휴식·외출 칸에 생기는 「지역 외출」 카드 (누르면 지도가 열린다) */
  var TRAVEL = {
    id: 'travel', kind: 'rest', name: '지역 외출', short: '외출',
    icon: 'assets/world/plaza.jpg',
    desc: '지도에서 갈 곳을 골라요. 지역마다 다른 사람과 사건이 기다려요.',
    cost: 0, pay: 0, gains: {}, fatigue: 0, stress: 0, baseRate: 1, travel: true
  };
  REST.push(TRAVEL); ACTIONS.push(TRAVEL); ACTION_MAP[TRAVEL.id] = TRAVEL;

  /* ---------- NPC 7명 ---------- */
  var NPCS = {
    ria: {
      id: 'ria', name: '리아', job: '광장 우체부', region: 'plaza',
      tag: '밝고 수다스러운', img: 'assets/world/npc_ria.jpg',
      likes: ['letter', 'tea'], dislike: ['necklace'],
      /* v0.9.13 — 생일 주(매년 같은 달·주) · 생일 인사 3줄 · 생일 주 대화/선물 반응 */
      birthday: { month: 1, week: 3 },
      birthdayGreet: [
        '“오늘 광장 우체통에 반짝이는 편지가 쏟아졌어! …사실은 내 생일이라서 내가 몰래 꾸민 거야.”',
        '“생일인 사람은 오늘 광장을 세 번 돌아야 한다는 소문이 있던데… 같이 돌아 줄래?”',
        '“매년 이맘때면 광장 종이 유난히 크게 울려. 오늘이 내가 제일 좋아하는 날이거든!”'
      ],
      birthdayTalk: '“노아가 내 생일이라고 먼저 말해 줘서 기뻐! 오늘은 하루 종일 웃을 거야.”',
      birthdayGift: '“생일 선물까지! 이건 광장 사람들한테 자랑해도 되지? 내 보물 상자에 넣을게.”',
      first: ['“어! 노아 맞지? 우체통 앞에서 기다렸어. …농담이고, 그냥 인사하고 싶었어.”'],
      talk: [
        '오늘 편지 열두 통을 돌았어. 그중 세 통은 같은 집이야. 인기 많네, 그 집.',
        '광장 소식은 내가 제일 빨라. 궁금한 거 있으면 나한테 와.',
        '노아는 무슨 편지를 받고 싶어? 나는 아직 한 번도 못 받아 봤어.',
        '가끔은 편지 대신 직접 만나러 가고 싶어. …그러면 실직인가.',
        '너랑 이야기하면 하루가 두 배로 길어지는 기분이야. 좋은 쪽으로.'
      ],
      giftLike: ['“이거… 나한테 주는 거야? 손이 떨려. 매일 쓸 거야.”'],
      giftOk: ['“고마워! 광장 사람들한테 자랑할래.”'],
      giftBad: ['“어… 고마운데, 이건 나보다 다른 사람이 더 어울릴 것 같아.”'],
      stages: [
        {
          at: 30, title: '우체통 앞의 약속',
          text: '리아가 오늘따라 편지를 몇 번이나 만지작거려요. “노아, 이거… 내가 쓴 거야. 읽어 줄까, 아니면 그냥 가져갈래?”',
          choices: [
            { label: '읽어 달라고 한다', effects: { aff: 6, happiness: 4 }, result: '리아가 더듬더듬 자기 하루를 읽어 내려갔어요. 짧은 편지였지만 끝까지 웃고 있었어요.' },
            { label: '그냥 받아 든다', effects: { aff: 4, stress: -2 }, result: '봉투를 가방에 넣자 리아가 안도한 듯 웃었어요. “안 읽어도 돼. 쓴 걸로 충분해.”' }
          ]
        },
        {
          at: 60, title: '비 오는 광장',
          text: '갑자기 비가 쏟아져요. 리아가 자기 우산을 노아 머리 위로 밀어 줬어요. “나는 젖어도 돼! 편지는 안 젖었어!”',
          choices: [
            { label: '같이 우산을 쓴다', effects: { aff: 7, happiness: 5, charm: 1 }, result: '우산 하나에 어깨가 닿았어요. 리아가 아무 말도 못 하고 웃기만 했어요.' },
            { label: '빨리 뛰어간다', effects: { aff: 3, stress: -3 }, result: '뒤에서 “내일 봐!” 하는 소리가 들렸어요. 목소리가 젖어 있었어요.' }
          ]
        },
        {
          at: 90, title: '편지의 마지막 줄',
          text: '“노아. 나 있잖아, 네가 오는 날이면 광장을 세 번쯤 도는 버릇이 생겼어. …이런 말 처음 해 봐.”',
          choices: [
            { label: '“나도 기다렸어”', effects: { aff: 8, happiness: 8, confidence: 2 }, result: '리아가 입을 가리고 웃었어요. 그날 광장의 종소리가 유난히 길었어요.' },
            { label: '웃으며 넘긴다', effects: { aff: 4, happiness: 2 }, result: '리아도 따라 웃었지만, 손에 든 편지를 오래 놓지 못했어요.' }
          ]
        }
      ]
    },
    sera: {
      id: 'sera', name: '세라', job: '꽃시장 상인', region: 'market',
      tag: '다정하고 말수가 적은', img: 'assets/world/npc_sera.jpg',
      likes: ['bouquet', 'hairpin'], dislike: ['snack'],
      birthday: { month: 2, week: 2 },
      birthdayGreet: [
        '“오늘은 시장 문을 조금 일찍 열었어. 내 생일에 제일 먼저 피는 꽃을 보여 주고 싶어서.”',
        '“꽃은 생일을 모르지만, 오늘 눈에 띄게 많이 핀 걸 보면 알 것 같기도 해.”',
        '“네가 오늘 와 줬으면 했어. …내 생일이라서, 조금 욕심을 내 봤어.”'
      ],
      birthdayTalk: '“기억하고 있었구나. …고마워. 오늘 꽃은 네 몫으로 하나 더 챙겨 줄게.”',
      birthdayGift: '“생일까지 받다니. 이 꽃다발, 내 가게 제일 좋은 자리에 둘게.”',
      first: ['“…” 세라가 말없이 작은 꽃 한 송이를 노아 손에 쥐여 줬어요.'],
      talk: [
        '오늘은 라벤더가 좋아. 손님이 별로 없어서, 네가 처음이야.',
        '꽃은 말이 없어서 좋아. 대신 다 보여 주잖아.',
        '네 머리에 어울릴 색을 생각하고 있었어. …이상하지?',
        '시장 사람들은 나를 무뚝뚝하다고 해. 너는 어떻게 생각해?',
        '이 꽃다발, 가져가. 값은 다음에 받을게. 다음에 꼭 와.'
      ],
      giftLike: ['“…” 세라가 꽃을 만지작거리다 아주 작게 웃었어요. “이런 건 처음 받아.”'],
      giftOk: ['“고마워. 자리 맨 앞에 둘게.”'],
      giftBad: ['“이건… 내 가게엔 안 어울려. 네가 쓰는 게 좋겠어.”'],
      stages: [
        {
          at: 30, title: '가게 뒷문',
          text: '“잠깐만.” 세라가 노아를 가게 뒤편으로 데려갔어요. 온실처럼 따뜻한 곳에 아직 피지 않은 꽃들이 가득해요. “이건 아무한테도 안 보여 줘.”',
          choices: [
            { label: '같이 물을 준다', effects: { aff: 6, sense: 1, happiness: 4 }, result: '물을 주는 동안 세라가 꽃 이름을 하나씩 알려 줬어요. 목소리가 아주 낮았어요.' },
            { label: '조용히 지켜본다', effects: { aff: 4, stress: -3 }, result: '아무 말도 없었는데, 이상하게 마음이 편했어요.' }
          ]
        },
        {
          at: 60, title: '꽃의 이름',
          text: '“네 이름을 딴 꽃을 만들고 있어. 아직 이름이 없어. 네가 정해 줄래?”',
          choices: [
            { label: '“노아꽃이 좋아”', effects: { aff: 7, charm: 1, happiness: 4 }, result: '세라가 팻말에 조심스럽게 이름을 적었어요. 글씨가 떨렸어요.' },
            { label: '“세라가 정해”', effects: { aff: 6, sense: 1 }, result: '“그럼… 오늘부터 피는 꽃으로 할게.” 세라가 혼자 웃었어요.' }
          ]
        },
        {
          at: 90, title: '시장이 끝난 뒤',
          text: '“이제 가게 문을 닫을 거야. …노아, 조금만 더 있어 줄래?” 세라의 목소리가 평소보다 작았어요.',
          choices: [
            { label: '옆에 앉아 있어 준다', effects: { aff: 8, happiness: 8, stress: -4 }, result: '닫힌 가게 앞에서 둘은 한참을 앉아 있었어요. 세라가 노아 어깨에 기대어 잠들었어요.' },
            { label: '내일 다시 온다고 한다', effects: { aff: 4, happiness: 2 }, result: '“응. 내일.” 세라가 문을 닫으며 한 번 더 고개를 숙였어요.' }
          ]
        }
      ]
    },
    haru: {
      id: 'haru', name: '하루', job: '속삭임 숲의 사슴 정령', region: 'forest',
      tag: '과묵하고 조심스러운', img: 'assets/world/npc_haru.jpg',
      likes: ['snack', 'album'], dislike: ['necklace'],
      birthday: { month: 3, week: 1 },
      birthdayGreet: [
        '“숲이 오늘 일찍 깨어났어. 오늘은 내가 자란 날이거든.”',
        '“해가 가장 길게 머무는 날이야. 숲 친구들이 나무마다 작은 빛을 매달아 줬어.”',
        '“사람들은 생일을 축하한다고 하더라. …네가 와 주면 그걸로 충분해.”'
      ],
      birthdayTalk: '“축하해 줘서… 고마워. 숲 전체가 오늘 조금 더 환해졌어.”',
      birthdayGift: '“이걸 나한테 주는 거야? …숲의 샘가에 잘 둘게. 잃어버리지 않을게.”',
      first: ['사슴이 고개를 들어 노아를 봤어요. “...너, 나를 볼 수 있어?” 목소리가 나뭇잎 사이에서 났어요.'],
      talk: [
        '숲은 하루에 한 번씩 모양을 바꿔. 오늘은 네 쪽으로 길을 냈어.',
        '사람들은 숲을 무서워해. 무서운 건 사람 쪽인데.',
        '네 발소리는 다른 사람과 달라. 그래서 알았어.',
        '이끼 위에 앉아 봐. 조금 추울 거야. 대신 아무 생각도 안 나.',
        '네가 오면 숲이 조금 시끄러워져. …싫지 않아.'
      ],
      giftLike: ['“먹어 봐도 돼?” 하루가 냄새를 맡더니 아주 천천히 고개를 끄덕였어요.'],
      giftOk: ['“고마워. 나뭇가지에 걸어 둘게.”'],
      giftBad: ['“이건 반짝여. 숲에서는 길을 잃어. 네가 가지고 있어.”'],
      stages: [
        {
          at: 30, title: '숲의 초대',
          text: '“눈을 감아 봐.” 발밑에서 작은 빛들이 올라와요. 숲의 길이 처음으로 노아에게 열렸어요. “사람에게는 안 보여 주는 길이야.”',
          choices: [
            { label: '길을 따라간다', effects: { aff: 6, sense: 1, stress: -4 }, result: '빛을 밟으며 걸었더니, 어느새 처음 보는 샘이 나왔어요. 물이 아주 맑았어요.' },
            { label: '고맙다고만 한다', effects: { aff: 3, happiness: 2 }, result: '하루가 조금 아쉬운 눈으로 고개를 끄덕였어요.' }
          ]
        },
        {
          at: 60, title: '다친 사슴',
          text: '하루의 다리에서 피가 나요. “괜찮아. 숲은 원래… 아파.” 노아를 보는 눈이 조금 흔들려요.',
          choices: [
            { label: '상처를 감싸 준다', effects: { aff: 7, morality: 1, happiness: 3 }, result: '하루가 아무 말 없이 노아의 손등에 이마를 댔어요. 숲이 조용해졌어요.' },
            { label: '약초를 찾아 온다', effects: { aff: 6, intel: 1, fatigue: 6 }, result: '한참을 헤매 약초를 찾아왔더니, 하루가 아직 그 자리에 서 있었어요.' }
          ]
        },
        {
          at: 90, title: '숲의 이름',
          text: '“내 진짜 이름은 아무도 몰라. 네가 불러 줘. 그럼 그게 내 이름이 돼.”',
          choices: [
            { label: '“하루”', effects: { aff: 8, happiness: 6 }, result: '숲 전체가 한 번 숨을 들이쉬었어요. “...그래. 그럼 나는 하루야.”' },
            { label: '“숲의 친구”', effects: { aff: 6, sense: 1, happiness: 4 }, result: '하루가 아주 오래 웃었어요. 사슴이 그렇게 웃는 걸 노아는 처음 봤어요.' }
          ]
        }
      ]
    },
    luka: {
      id: 'luka', name: '루카', job: '호수의 뱃사공', region: 'lake',
      tag: '느긋하고 음악을 좋아하는', img: 'assets/world/npc_luka.jpg',
      likes: ['album', 'tea'], dislike: ['hairpin'],
      birthday: { month: 5, week: 3 },
      birthdayGreet: [
        '“오늘은 배를 호수 한가운데에 세워 두고 하루를 보낼 거야. 내 생일이니까.”',
        '“해 질 때 물이 분홍이 되면 노래를 하나 부를게. 오늘은 네가 처음 듣는 곡이야.”',
        '“생일이라고 큰일 날 건 없어. 그냥 평소처럼 물 위에 떠 있는 거지. …같이 탈래?”'
      ],
      birthdayTalk: '“내 생일을 기억하다니, 박자를 제대로 탄걸? 고마워. 오늘 물결이 유난히 잔잔해.”',
      birthdayGift: '“선물까지 들고 왔어? 이건 배 안쪽, 노를 잡는 자리 옆에 둘게.”',
      first: ['“배 탈래?” 노를 잡은 손이 굳은살투성이였어요. “값은 안 받아. 목적지도 없어.”'],
      talk: [
        '이 호수 끝은 아무도 못 가 봤어. 나도. 그래서 매일 나가.',
        '노 젓는 소리 들려? 이게 내가 아는 유일한 음악이야.',
        '해 질 때 물이 분홍이 되면, 배를 멈추고 한참 봐. 그게 내 하루야.',
        '노아는 어디로 가고 싶어? 말해 주면 그쪽으로 젓는다.',
        '혼자 타는 배는 조용해. …요즘은 조금 심심해.'
      ],
      giftLike: ['“이걸 배에 두고 틀어도 돼? 노 젓다가 웃을 것 같아.”'],
      giftOk: ['“고마워. 배 안쪽에 잘 둘게.”'],
      giftBad: ['“이건… 배에서는 다 젖어. 아까워서 안 되겠어.”'],
      stages: [
        {
          at: 30, title: '호수 한가운데',
          text: '“여기서 잠깐 눈 감아 봐.” 물 위에 별이 두 겹으로 떠 있어요. “이건 아무한테도 안 알려 줬어.”',
          choices: [
            { label: '같이 별을 센다', effects: { aff: 6, sense: 1, happiness: 4 }, result: '둘이 센 별의 수가 달라서 한참 웃었어요. 루카가 노아 쪽 별이 더 많다고 했어요.' },
            { label: '배에 기대어 쉰다', effects: { aff: 4, stress: -5 }, result: '물결 소리만 들었어요. 루카가 노를 멈추고 같이 앉아 있었어요.' }
          ]
        },
        {
          at: 60, title: '젖은 악보',
          text: '“노래를 만들었어. 부를 사람이 없어서… 네가 처음이야.” 루카가 아주 작게 흥얼거렸어요.',
          choices: [
            { label: '박자를 맞춰 준다', effects: { aff: 7, social: 1, happiness: 4 }, result: '둘의 박자가 어긋나다가 마지막에 딱 맞았어요. 루카가 크게 웃었어요.' },
            { label: '끝까지 듣는다', effects: { aff: 6, happiness: 3 }, result: '끝나고 한참 조용했어요. 루카가 “고마워” 하고 아주 작게 말했어요.' }
          ]
        },
        {
          at: 90, title: '돌아오는 길',
          text: '“노아. 이 배, 다음엔 네 이름으로 부를게. …그래도 될까?”',
          choices: [
            { label: '“그래”', effects: { aff: 8, happiness: 7, confidence: 1 }, result: '루카가 노를 놓고 한참 웃었어요. 배가 제멋대로 돌아갔어요.' },
            { label: '“같이 부르자”', effects: { aff: 8, social: 1 }, result: '“그럼 둘 다 이름을 올려야지.” 루카가 정말 그렇게 적어 두었어요.' }
          ]
        }
      ]
    },
    mir: {
      id: 'mir', name: '미르', job: '마법학교 교사', region: 'school',
      tag: '냉정하지만 다정한', img: 'assets/world/npc_mir.jpg',
      likes: ['necklace', 'album'], dislike: ['snack'],
      birthday: { month: 9, week: 1 },
      birthdayGreet: [
        '“오늘은 수업을 조금 일찍 끝낼 생각이다. …내 생일이라서가 아니라, 날이 좋아서다.”',
        '“별자리표에 오늘 표시가 하나 있지. 아무도 신경 쓰지 않는 작은 표다.”',
        '“축하를 받을 나이는 지났지만, 네가 와 준다면… 잠깐 앉아라.”'
      ],
      birthdayTalk: '“내 생일을 외우고 있었다니, 학점을 올려 줘야겠군. …고맙다.”',
      birthdayGift: '“이런 날까지 선물을 받게 될 줄은 몰랐다. 교무실 책상 가장 안쪽에 두겠다.”',
      first: ['“복도에서 뛰지 마.” 지팡이 끝이 살짝 노아의 어깨를 눌렀어요. “…넘어질까 봐.”'],
      talk: [
        '수업은 지루해도 돼. 대신 질문은 재미있어야 해.',
        '너는 별을 세는 게 빠르네. 그게 먼저인 학생은 처음이야.',
        '내가 엄격하다고 소문났지? …틀린 말은 아니야.',
        '실패한 주문도 기록해 둬. 나중에 그게 제일 쓸모 있어.',
        '오늘은 숙제 없이 가. 대신 내일, 어제 못 한 걸 해 와.'
      ],
      giftLike: ['“이런 건… 학생에게 받으면 안 되는데.” 지팡이를 내려놓고 두 손으로 받았어요.'],
      giftOk: ['“고맙다. 교무실 책상에 둘게.”'],
      giftBad: ['“이건 네가 쓰는 게 좋겠다. 나는 이런 걸 가질 자리가 없어.”'],
      stages: [
        {
          at: 30, title: '방과 후 교실',
          text: '“남아라.” 미르가 칠판에 별자리를 그렸어요. “네가 지난달에 그린 별… 틀리지 않았다.”',
          choices: [
            { label: '같이 별자리를 본다', effects: { aff: 6, intel: 1, happiness: 3 }, result: '칠판 가득 별이 그려졌어요. 미르가 조용히 “다음엔 너도 그려 봐라”라고 했어요.' },
            { label: '감사하다고 인사한다', effects: { aff: 3, morality: 1 }, result: '미르가 고개만 한 번 끄덕였어요. 하지만 문을 나설 때까지 보고 있었어요.' }
          ]
        },
        {
          at: 60, title: '실패한 주문',
          text: '“내가 너보다 못한 게 하나 있어. 사람을 기다리는 일이야.” 미르가 창밖을 봤어요.',
          choices: [
            { label: '“기다려 줄게요”', effects: { aff: 8, happiness: 4 }, result: '미르가 잠깐 굳었다가, 아주 작게 웃었어요. “그런 말은 쉽게 하지 마라.”' },
            { label: '“저도 그래요”', effects: { aff: 6, stress: -3, happiness: 3 }, result: '“그럼 우리는 같은 걸 못하는 거군.” 미르의 목소리가 조금 가벼웠어요.' }
          ]
        },
        {
          at: 90, title: '졸업식 전날',
          text: '“노아. 네가 이 학교를 떠나도, 내 수업은 계속될 거다. …네가 듣지 않아도.”',
          choices: [
            { label: '“들으러 올게요”', effects: { aff: 8, happiness: 6, confidence: 1 }, result: '미르가 지팡이를 내려놓고 노아의 머리를 한 번 쓰다듬었어요.' },
            { label: '조용히 고개를 끄덕인다', effects: { aff: 6, morality: 2 }, result: '“그거면 된다.” 미르가 칠판을 지웠어요. 아주 오래 지웠어요.' }
          ]
        }
      ]
    },
    arin: {
      id: 'arin', name: '아린', job: '왕궁 시종장', region: 'palace',
      tag: '예의 바르고 단단한', img: 'assets/world/npc_arin.jpg',
      likes: ['hairpin', 'necklace'], dislike: ['snack'],
      birthday: { month: 10, week: 3 },
      birthdayGreet: [
        '“오늘은 왕궁의 시계가 조금 느리게 가는 것 같습니다. …제 생일이라, 제가 조금 들떠서 그런가 봅니다.”',
        '“매년 이 날이면 궁 뒤편 작은 정원에 꽃을 한 송이 심습니다. 오늘도 심어 두었습니다.”',
        '“예절상 오늘은 제가 먼저 인사를 드려도 되겠습니까. 생일을 맞아, 노아 님께 감사를 드립니다.”'
      ],
      birthdayTalk: '“기억해 주셨습니까. …시종장으로서가 아니라 아린으로서, 정말 기쁩니다.”',
      birthdayGift: '“이런 생일에까지 정성을 다하시다니. 이 선물은 제 방 가장 빛나는 곳에 두겠습니다.”',
      first: ['“왕궁에서 뛰지 마세요.” 아린이 한 걸음 다가와 노아의 옷깃을 고쳐 줬어요. “차림은 예의입니다.”'],
      talk: [
        '궁정 예절은 사람을 밀어내는 법이 아니라, 지키는 법입니다.',
        '제 하루는 표와 시계로 나뉩니다. 그래서 노아 님은 조금 낯설어요.',
        '왕궁에는 소문이 많습니다. 제 이야기가 나오면… 흘려들으세요.',
        '어릴 때는 저도 계단에서 뛰었습니다. 지금은 아무도 모르죠.',
        '오늘 차는 제가 내리겠습니다. 이 정도는 예외로 두죠.'
      ],
      giftLike: ['“이런 것을 받아도 되는지…” 아린이 손끝으로 조심스럽게 만졌어요.'],
      giftOk: ['“감사히 받겠습니다. 제 방에 둘게요.”'],
      giftBad: ['“감사합니다만… 궁정에서는 어울리지 않습니다. 마음만 받겠습니다.”'],
      stages: [
        {
          at: 30, title: '작은 정원',
          text: '“잠깐만 오시겠습니까.” 아린이 궁 뒤편의 작은 정원으로 안내했어요. “제가 가꾸는 곳입니다. 아무도 모릅니다.”',
          choices: [
            { label: '같이 꽃을 심는다', effects: { aff: 6, morality: 1, happiness: 4 }, result: '아린이 장갑을 건네고 먼저 흙을 만졌어요. “이런 모습은 처음 보이시죠.”' },
            { label: '정원을 칭찬한다', effects: { aff: 4, charm: 1 }, result: '“칭찬은… 익숙하지 않습니다.” 아린이 자세를 고쳐 잡았어요.' }
          ]
        },
        {
          at: 60, title: '늦은 편지',
          text: '“노아 님께 드릴 말씀이 있습니다. …제가 실례를 범할 것 같아 미리 사과드립니다.”',
          choices: [
            { label: '“괜찮아요, 말해 주세요”', effects: { aff: 8, happiness: 3 }, result: '“제가… 노아 님을 기다리는 시간이 좋습니다.” 아린이 고개를 들지 못했어요.' },
            { label: '“다음에 들을게요”', effects: { aff: 3, stress: -2 }, result: '“알겠습니다.” 아린이 정중하게 물러났지만, 문 앞에서 한 번 돌아봤어요.' }
          ]
        },
        {
          at: 90, title: '무도회',
          text: '“한 곡만… 청해도 되겠습니까. 시종장으로서가 아니라, 아린으로서.”',
          choices: [
            { label: '손을 잡는다', effects: { aff: 8, charm: 2, happiness: 6 }, result: '아린의 손이 조금 떨렸어요. 한 곡이 끝나고도 둘은 한참 서 있었어요.' },
            { label: '크게 웃어 준다', effects: { aff: 6, happiness: 5 }, result: '“웃으시면… 저는 더 못 하겠습니다.” 아린도 결국 웃었어요.' }
          ]
        }
      ]
    },
    kail: {
      id: 'kail', name: '카일', job: '모험가 지망생', region: 'path',
      tag: '거침없고 쾌활한', img: 'assets/world/npc_kail.jpg',
      likes: ['snack', 'necklace'], dislike: ['hairpin'],
      birthday: { month: 6, week: 3 },
      birthdayGreet: [
        '“오늘은 내 생일이야! 그러니까… 지도에 없는 길을 하나 더 찾아도 되는 날이지, 아마!”',
        '“모험가한테 생일이란 새 지도를 펼치는 날이야. 오늘은 노아랑 같이 펼칠 거야.”',
        '“생일 소원은 벌써 빌었어. 다음 모험도 노아랑 같이 가게 해 달라고!”'
      ],
      birthdayTalk: '“우와, 내 생일 기억하고 있었어? 너 진짜 최고다! 오늘은 뭐든 같이 가자!”',
      birthdayGift: '“생일 선물까지! 이건 모험 가방 맨 앞주머니에 넣을게. 제일 중요한 거랑 같이!”',
      first: ['“위험해! …라고 하려 했는데, 너 꽤 튼튼해 보인다?” 고글을 올린 소년이 웃었어요.'],
      talk: [
        '나 오늘 지도에 없는 길을 하나 찾았어. 이름은 아직 안 정했어.',
        '모험은 준비가 팔할이야. 나머지 이할은… 그냥 운이고.',
        '노아가 같이 가면 좀 더 멀리 갈 수 있을 것 같아. 왜인지는 몰라.',
        '다친 데 없어? 내가 웃으니까 다들 괜찮은 줄 알더라.',
        '다음엔 성문 밖으로 나가 보자. 내가 길을 만들게.'
      ],
      giftLike: ['“이거… 나 주는 거야? 진짜? 오늘 운 좋은 날이었나 봐!”'],
      giftOk: ['“고마워! 이거 들고 다닐게.”'],
      giftBad: ['“어라, 이건 좀… 아껴서 네가 쓰는 게 낫겠다!”'],
      stages: [
        {
          at: 30, title: '첫 번째 지도',
          text: '“봐, 이게 내가 그린 지도야. 이상하지? 이 길은 아무도 없어. 내가 처음이야.”',
          choices: [
            { label: '지도에 함께 표시한다', effects: { aff: 6, creativity: 1, happiness: 4 }, result: '지도에 별이 하나 늘었어요. 카일이 그 별 옆에 노아의 이름을 적었어요.' },
            { label: '조심하라고 말한다', effects: { aff: 4, morality: 1 }, result: '“알아! …근데 그런 말 해 주는 사람은 처음이야.” 카일이 고글을 내렸어요.' }
          ]
        },
        {
          at: 60, title: '비 오는 협곡',
          text: '“발 조심해! 여기 미끄러워!” 카일이 손을 내밀었어요. 뒤에는 깊은 골짜기가 보여요.',
          choices: [
            { label: '손을 잡는다', effects: { aff: 8, confidence: 1, happiness: 4 }, result: '두 사람 다 흙투성이가 되어 건너왔어요. 카일이 한참 웃었어요.' },
            { label: '혼자 건넌다', effects: { aff: 5, stamina: 1, fatigue: 4 }, result: '“야, 진짜 대단하다!” 카일이 박수를 쳤어요. 다리는 조금 떨렸지만요.' }
          ]
        },
        {
          at: 90, title: '성문 앞',
          text: '“노아. 나 계속 모험할 거야. 그런데… 돌아올 곳이 하나 있으면 좋겠어.”',
          choices: [
            { label: '“여기 있을게”', effects: { aff: 8, happiness: 7 }, result: '카일이 대답 대신 고글을 노아에게 씌워 줬어요. “그럼 이건 네 거야.”' },
            { label: '“같이 돌아오자”', effects: { aff: 8, confidence: 2 }, result: '“좋아. 그럼 길을 둘로 만들자. 하나는 나가고, 하나는 돌아오고.”' }
          ]
        }
      ]
    },
    /* v0.6 새 NPC 2명 */
    haena: {
      id: 'haena', name: '해나', job: '등대지기', region: 'beacon',
      tag: '잔잔하고 다정한', img: 'assets/world/npc_haena.jpg',
      likes: ['album', 'letter'], dislike: ['hairpin'],
      birthday: { month: 12, week: 3 },
      birthdayGreet: [
        '“오늘은 등대 불을 조금 더 밝게 켜 두었어요. 제 생일에는 바다가 유난히 반짝이거든요.”',
        '“파도 소리를 들으며 지난 한 해를 돌아보는 날이에요. 노아도 같이 들어 줄래요?”',
        '“등대지기가 된 뒤로 생일은 늘 혼자 챙겼는데, 올해는 노아가 와 있어서 좋네요.”'
      ],
      birthdayTalk: '“제 생일을 기억해 주셨군요. …오늘 등대 불빛이 두 번 반짝인 게, 저도 기쁘다는 뜻이에요.”',
      birthdayGift: '“생일 선물이라니요. 등대 위 방 창가에 두면 매일 바다를 볼 때마다 생각날 거예요.”',
      first: ['“안개가 짙어서 못 찾으실까 봐 등대 불을 밝혀 뒀어요. …여기, 매일 이 시간에 켜요.”'],
      talk: [
        '이 등대 불은 백 년 동안 꺼진 적이 없어요. 대신 켜는 사람은 늘 혼자였고요.',
        '파도 소리를 오래 듣고 있으면 마음속 소음이 다 씻겨 내려가요.',
        '노아는 어두운 데서도 길을 잘 찾네요. 저는 불을 밝히는 사람인데.',
        '오늘은 배 한 척이 안개 속에서 돌아왔어요. 그런 날이 제일 좋아요.',
        '등대 위에 올라가면 바다 끝이 보여요. …같이 가 볼래요?'
      ],
      giftLike: ['“…이런 건 오래 품고 싶어요. 등대 위 방에 잘 둘게요.”'],
      giftOk: ['“고마워요. 파도 소리가 더 다정하게 들리네요.”'],
      giftBad: ['“이건… 바닷바람에 금방 상할 것 같아요. 노아가 쓰는 게 좋겠어요.”'],
      stages: [
        {
          at: 30, title: '등대 불을 켜는 밤',
          text: '“해가 졌어요. 노아, 오늘은 나랑 같이 등대 불을 켜 줄래요? 한 사람이 손잡이를 돌리고, 한 사람이 렌즈를 닦아야 해요.”',
          choices: [
            { label: '손잡이를 같이 돌린다', effects: { aff: 6, sense: 1, happiness: 4 }, result: '둘이 같이 손잡이를 돌리자 등대 빛이 포구를 한 바퀴 훑었어요. 해나가 조용히 웃었어요.' },
            { label: '렌즈를 닦아 준다', effects: { aff: 5, stress: -3 }, result: '렌즈가 유리처럼 맑아졌어요. “이렇게 맑은 빛은 처음이에요.”' }
          ]
        },
        {
          at: 60, title: '폭풍이 지난 아침',
          text: '밤새 바람이 거셌어요. 해나가 젖은 외투를 챙기다 손을 멈췄어요. “어젯밤 등대에 불이 꺼질 뻔했어요. …혼자였으면 무서웠을 거예요.”',
          choices: [
            { label: '“이제 같이 켜요”', effects: { aff: 7, confidence: 1, happiness: 4 }, result: '해나가 고개를 끄덕이다가, 웃으며 “그럼 내일부터 노아가 등대지기 2호예요”라고 말했어요.' },
            { label: '따뜻한 차를 건넨다', effects: { aff: 6, happiness: 3, stress: -2 }, result: '해나가 두 손으로 컵을 감싸고 김이 사라질 때까지 조용히 웃었어요.' }
          ]
        },
        {
          at: 90, title: '가장 높은 난간에서',
          text: '“노아. 나는 여기서 언제나 불을 밝히고 기다리는 사람이었어요. …근데 요즘은 노아가 오는 날이 제일 기다려져요.”',
          choices: [
            { label: '“나도 이 빛을 보러 올게”', effects: { aff: 8, happiness: 7, sense: 1 }, result: '해나가 난간 너머 바다를 한참 보다가, 노아 쪽으로 몸을 돌려 웃었어요. 등대 불이 두 번 반짝였어요.' },
            { label: '“같이 불을 켜자”', effects: { aff: 8, happiness: 5, confidence: 1 }, result: '“좋아요. 그럼 저 불은 우리 둘 거예요.” 해나가 손을 내밀었어요.' }
          ]
        }
      ]
    },
    haram: {
      id: 'haram', name: '하람', job: '별빛 천문대 지기', region: 'hill',
      tag: '엉뚱하고 호기심 많은', img: 'assets/world/npc_haram.jpg',
      likes: ['necklace', 'album'], dislike: ['bouquet'],
      birthday: { month: 7, week: 4 },
      birthdayGreet: [
        '“오늘 밤 별똥별이 유난히 많아요! 어쩌면 제가 태어난 날을 별들이 같이 축하해 주는 걸지도 몰라요.”',
        '“생일이 언제냐고 물으니까 마법사들이 놀랐어요. 별이 제일 잘 보이는 날, 이게 제 생일이에요.”',
        '“오늘은 망원경을 좀 더 오래 열어 둘게요. 제 생일은 노아랑 별을 나눠 보는 날이니까요.”'
      ],
      birthdayTalk: '“와, 노아가 제 생일을 알고 있었어요? 그럼 오늘 밤 별 하나에 노아 이름을 붙여 줄게요!”',
      birthdayGift: '“이거, 별처럼 반짝여요! 천문대 돔이 윙윙거려요. 별들이 부러워하는 것 같아요.”',
      first: ['“쉿— 방금 별이 하나 떨어졌어요. 어, 노아도 봤어요? 그럼 오늘부터 우리는 같은 별을 본 사람이에요.”'],
      talk: [
        '밤하늘은 계절마다 다른 지도를 보여 줘요. 요즘은 은하수가 제일 잘 보여요.',
        '별은 오래전에 사라졌어도, 그 빛은 한참 뒤에 우리에게 닿아요. 신기하지 않아요?',
        '노아는 별을 세는 게 빠르네요. 저는 세다가 잠들어 버리는데.',
        '천문대 돔이 오늘따라 윙윙거려요. 별이 안부를 전하나 봐요.',
        '오늘 밤 별똥별이 온대요. 놓치면 다음엔 한참 기다려야 해요.'
      ],
      giftLike: ['“우와, 이거 별처럼 반짝여요! 망원경 옆에 달아 둘게요.”'],
      giftOk: ['“고마워요! 이거 별자리 지도 사이에 끼워 둘게요.”'],
      giftBad: ['“꽃은… 밤에 시들어 버리잖아요. 차라리 노아 방에 두는 게 낫겠어요.”'],
      stages: [
        {
          at: 30, title: '천문대의 첫 초대',
          text: '“노아, 오늘 밤 천문대에 올래요? 아무에게도 안 보여 주는 거예요. …사실은, 별이 제일 잘 보이는 시간이 정해져 있거든요.”',
          choices: [
            { label: '망원경 너머를 들여다본다', effects: { aff: 6, intel: 1, happiness: 3 }, result: '렌즈 속에서 토성이 고리를 반짝였어요. 하람이 노아 어깨 너머로 조심스럽게 웃었어요.' },
            { label: '별자리 이야기를 들어 준다', effects: { aff: 5, sense: 1, stress: -3 }, result: '하람의 목소리가 처음에는 빠르다가, 점점 느긋해졌어요. 밤이 깊어 갔어요.' }
          ]
        },
        {
          at: 60, title: '흐린 밤의 별자리',
          text: '“오늘은 구름이 많아서 별이 안 보여요. …그래도 괜찮아요. 별이 없는 밤엔 제가 노아한테 별 이야기를 해 줄게요.”',
          choices: [
            { label: '우산을 같이 쓰고 지붕에 앉는다', effects: { aff: 7, happiness: 4, stress: -3 }, result: '빗소리 사이로 하람이 옛 별의 이름을 하나씩 읊어 줬어요. 이상하게 마음이 맑아졌어요.' },
            { label: '천문대의 오래된 일지를 읽어 준다', effects: { aff: 6, intel: 1, fatigue: 3 }, result: '일지 모서리에 옛 관측자의 글씨가 작게 적혀 있었어요. “별이 안 보이는 밤에도 별은 있으니까.”' }
          ]
        },
        {
          at: 90, title: '별이 지지 않는 언덕',
          text: '“노아. 저는 별이 제일 좋은 줄 알았어요. 그래서 별만 봤어요. …근데 요즘은 별을 보다가도 자꾸 노아를 찾게 돼요.”',
          choices: [
            { label: '“여기, 내가 있어”', effects: { aff: 8, happiness: 7, sense: 1 }, result: '하람이 망원경 덮개를 내리고 노아를 오래 봤어요. 그날 밤 별은 평소보다 하나 더 많았어요.' },
            { label: '“그럼 별이랑 나를 번갈아 봐”', effects: { aff: 8, happiness: 5, creativity: 1 }, result: '하람이 크게 웃었어요. “그거 좋은데요. 그럼 절반은 노아, 절반은 별이에요.”' }
          ]
        }
      ]
    }
  };

  /* ---------- v0.9.13 — 노아의 생일 (매년 같은 주: 4월 1주 = 13주차 · 61 · 109) ----------
     홈에 「오늘은 노아의 생일」 카드가 뜨고 「생일 축하하기」를 한 번 누르면
     대사 · 연출 · 앨범 카드만 남는다(능력치 · 호감도 · 소지금 보상 없음). ---------- */
  var NOAH_BIRTHDAY = {
    month: 4, week: 1,
    title: '오늘은 노아의 생일',
    sub: '4월 1주 · 노아가 태어난 날이에요. 촛불을 켜고 축하해 주세요.',
    tag: '🎂 노아의 생일',
    button: '생일 축하하기',
    doneButton: '생일 축하 완료 ✓',
    lines: [
      '촛불을 하나씩 끄자 노아가 두 손을 모으고 오래오래 소원을 빌었어요.',
      '“매년 오늘을 같이 보내 줘서 고마워요. 다음 생일에도 옆에 있어 주세요!”',
      '노아가 환하게 웃으며 생일 노래를 흥얼거렸어요. 방 안 가득 별빛이 반짝였어요.'
    ],
    doneTitle: '생일 축하해, 노아!',
    doneLine: '노아가 활짝 웃었어요. “최고의 생일이었어요!”',
    albumTitle: '생일 축하 · 노아',
    albumText: '촛불을 끄고 소원을 빈 노아가 활짝 웃었어요. “매년 오늘을 같이 보내 줘서 고마워요!”',
    albumImg: 'assets/card/scene_cheer.jpg'
  };

  /* ---------- 랜덤 이벤트 24종 (선택지) ---------- */
  var STORY_EVENTS = [
    { id: 'lost_child', region: 'plaza', title: '울고 있는 아이',
      text: '광장 구석에서 아이가 울고 있어요. 손에는 반쪽짜리 쪽지가 들려 있어요.',
      choices: [
        { label: '같이 부모님을 찾는다', effects: { morality: 2, social: 1, fatigue: 4 }, result: '한참을 돌아 아이의 어머니를 만났어요. 아이가 노아의 손을 놓지 않았어요.' },
        { label: '경비병에게 맡긴다', effects: { morality: 1, happiness: 1 }, result: '경비병이 아이를 안고 광장을 가로질렀어요. 노아는 조금 안심했어요.' }
      ] },
    { id: 'market_deal', region: 'market', title: '흥정의 달인',
      text: '과일 상인이 노아를 붙잡고 “너, 눈썰미가 있네”라며 값을 반으로 깎아 줬어요.',
      choices: [
        { label: '과일을 산다', effects: { gold: -15, happiness: 3, social: 1 }, result: '가방에 복숭아가 두 개 들어왔어요. 달았어요.' },
        { label: '값을 다시 올려 드린다', effects: { gold: -30, morality: 2, reputation: 1 }, result: '상인이 눈을 동그랗게 떴어요. “이런 손님은 처음이야.”' }
      ] },
    { id: 'forest_light', region: 'forest', title: '숲의 빛무리',
      text: '나뭇잎 사이로 빛가루가 흘러내려요. 손을 뻗으면 따뜻해요.',
      choices: [
        { label: '빛을 따라간다', effects: { sense: 2, fatigue: 5, stress: -5 }, result: '발밑에서 반딧불이 올라왔어요. 숲이 노아를 기억한 것 같았어요.' },
        { label: '조용히 앉아 본다', effects: { stress: -8, happiness: 3 }, result: '아무 일도 일어나지 않았는데 마음이 가벼워졌어요.' }
      ] },
    { id: 'lake_mirror', region: 'lake', title: '호수에 비친 얼굴',
      text: '물 위에 비친 노아의 얼굴이 조금 낯설어요. 옆에 누군가 선 것 같기도 해요.',
      choices: [
        { label: '물을 건드려 본다', effects: { sense: 1, happiness: 2 }, result: '동그라미가 퍼지고, 다시 잔잔해졌어요.' },
        { label: '한참 들여다본다', effects: { stress: -3, confidence: 1 }, result: '자기 얼굴을 오래 본 건 처음이었어요. 나쁘지 않았어요.' }
      ] },
    { id: 'school_magic', region: 'school', title: '복도의 작은 폭발',
      text: '복도 끝에서 “펑!” 소리와 함께 연기가 피어올라요. 학생들이 웃고 있어요.',
      choices: [
        { label: '같이 웃는다', effects: { social: 2, happiness: 3 }, result: '연기 속에서 누가 손을 흔들었어요. 노아도 손을 흔들었어요.' },
        { label: '불을 끄러 간다', effects: { morality: 2, fatigue: 3 }, result: '물동이를 들고 달려갔더니, 선생님이 고개를 끄덕였어요.' }
      ] },
    { id: 'palace_ball', region: 'palace', title: '연회 초대장',
      text: '왕궁 문 앞에서 하얀 초대장이 노아 앞에 떨어졌어요. 오늘 밤 연회래요.',
      choices: [
        { label: '초대장을 들고 들어간다', effects: { charm: 2, social: 2, stress: 6 }, result: '홀의 촛불이 눈부셨어요. 누군가 손을 내밀었지만, 노아는 웃기만 했어요.' },
        { label: '초대장을 돌려준다', effects: { morality: 1, happiness: 2 }, result: '문지기가 조금 놀랐어요. “…현명하시네요.”' }
      ] },
    { id: 'path_sign', region: 'path', title: '갈림길의 이정표',
      text: '이정표에 두 갈래가 적혀 있어요. 하나는 “안전”, 다른 하나는 글자가 지워졌어요.',
      choices: [
        { label: '지워진 길로 간다', effects: { confidence: 2, stamina: 1, fatigue: 8 }, result: '바위를 넘고 물을 건넜어요. 돌아보니 길이 보였어요.' },
        { label: '안전한 길로 간다', effects: { stress: -2, happiness: 2 }, result: '걸음이 가벼웠어요. 지루하다는 생각은 들지 않았어요.' }
      ] },
    { id: 'wallet', title: '골목의 지갑',
      text: '돌바닥에 지갑이 떨어져 있어요. 안에는 동전이 꽤 들어 있어요.',
      choices: [
        { label: '경찰서에 맡긴다', effects: { morality: 3, reputation: 1 }, result: '주인장이 나중에 찾아와 고개를 숙였어요. “이런 사람이 아직 있네요.”' },
        { label: '그냥 가진다', effects: { gold: 40, morality: -3, stress: 3 }, result: '돈은 생겼지만 손이 자꾸 축축해졌어요.' },
        { label: '그 자리에서 기다린다', effects: { morality: 1, fatigue: 6, happiness: 2 }, result: '한 시간 뒤 주인이 뛰어왔어요. “정말 고마워요!”' }
      ] },
    { id: 'stray_cat', title: '길고양이',
      text: '가게 앞 고양이가 노아를 보고 야옹 하고 울어요. 배가 고픈 것 같아요.',
      choices: [
        { label: '먹을 것을 준다', effects: { gold: -10, happiness: 4, sense: 1 }, result: '고양이가 다 먹고 노아 발치에 몸을 비볐어요.' },
        { label: '지나친다', effects: { happiness: -1 }, result: '몇 걸음 뒤에서 한 번 더 울었어요. 노아는 걸음을 멈추지 못했어요.' }
      ] },
    { id: 'rain', title: '갑작스러운 소나기',
      text: '하늘이 갑자기 어두워지더니 굵은 비가 쏟아져요.',
      choices: [
        { label: '비를 맞으며 뛴다', effects: { stamina: 1, happiness: 3, fatigue: 4 }, result: '옷이 다 젖었지만 이상하게 웃음이 났어요.' },
        { label: '처마 밑에서 기다린다', effects: { stress: -2, happiness: 1 }, result: '빗소리를 오래 들었어요. 머릿속이 조용해졌어요.' }
      ] },
    { id: 'book', title: '길에 떨어진 책',
      text: '누가 떨어뜨린 책이에요. 표지에는 별자리 이야기가 적혀 있어요.',
      choices: [
        { label: '끝까지 읽는다', effects: { intel: 2, fatigue: 3 }, result: '읽다 보니 해가 졌어요. 별자리 이름을 몇 개 외웠어요.' },
        { label: '서점에 맡긴다', effects: { morality: 2, social: 1 }, result: '서점 주인이 “이 책, 찾는 사람이 있었어요”라고 웃었어요.' }
      ] },
    { id: 'letter', title: '모르는 사람의 편지',
      text: '우편함에 수신인이 없는 편지가 들어 있어요. 봉투에 “아무에게나”라고 적혀 있어요.',
      choices: [
        { label: '답장을 쓴다', effects: { social: 2, happiness: 3 }, result: '한참 고민하다 짧게 답장을 썼어요. 쓰고 나니 마음이 가벼웠어요.' },
        { label: '봉투째 보관한다', effects: { sense: 1, stress: -2 }, result: '서랍에 넣어 두었어요. 언젠가 다시 꺼내 볼 것 같아요.' }
      ] },
    { id: 'bakery', title: '빵 굽는 냄새',
      text: '골목마다 갓 구운 빵 냄새가 가득해요. 발이 저절로 멈춰요.',
      choices: [
        { label: '하나 산다', effects: { gold: -12, happiness: 4 }, result: '아직 따뜻한 빵을 종이에 싸 들고 걸었어요.' },
        { label: '냄새만 맡는다', effects: { happiness: 2 }, result: '지나가면서 한 번 크게 숨을 들이쉬었어요. 그것도 좋았어요.' }
      ] },
    { id: 'street_music', title: '거리의 연주',
      text: '길모퉁이에서 누군가 바이올린을 켜고 있어요. 사람들이 잠깐씩 멈춰요.',
      choices: [
        { label: '동전을 넣는다', effects: { gold: -10, sense: 2, happiness: 3 }, result: '연주자가 노아 쪽을 보고 활을 한 번 올려 줬어요.' },
        { label: '박자를 맞춘다', effects: { sense: 1, social: 2, happiness: 2 }, result: '옆에 서 있던 사람이 같이 손뼉을 쳤어요.' }
      ] },
    { id: 'quarrel', title: '말다툼하는 두 사람',
      text: '길 한가운데서 두 사람이 크게 다투고 있어요. 사방이 조용해졌어요.',
      choices: [
        { label: '말린다', effects: { morality: 2, social: 1, stress: 4 }, result: '둘이 동시에 노아를 봤어요. 그 틈에 한 사람이 자리를 떴어요.' },
        { label: '지나간다', effects: { stress: -1 }, result: '뒤에서 목소리가 작아지는 걸 들었어요.' }
      ] },
    { id: 'old_man', title: '벤치의 노인',
      text: '벤치에 앉은 노인이 손을 흔들어요. “잠깐 앉았다 가게나.”',
      choices: [
        { label: '이야기를 듣는다', effects: { morality: 1, intel: 1, happiness: 3, fatigue: 3 }, result: '옛날이야기가 한 시간 넘게 이어졌어요. 이상하게 하나도 지루하지 않았어요.' },
        { label: '물을 드린다', effects: { morality: 2, gold: -5 }, result: '“이거, 고맙네.” 노인이 물을 두 모금에 비웠어요.' }
      ] },
    { id: 'exam', title: '예상 못 한 시험',
      text: '선생님이 오늘 갑자기 쪽지 시험을 본다고 했어요.',
      choices: [
        { label: '끝까지 푼다', effects: { intel: 2, fatigue: 8, stress: 5 }, result: '마지막 문제까지 풀었어요. 손이 아팠지만 뿌듯했어요.' },
        { label: '빈칸을 남긴다', effects: { stress: -2, happiness: 1 }, result: '빈칸을 남기고 나왔어요. 생각보다 마음이 편했어요.' }
      ] },
    { id: 'gossip', title: '수군거리는 소문',
      text: '뒤에서 노아를 두고 수군거리는 소리가 들려요.',
      choices: [
        { label: '맞선다', effects: { confidence: 2, stress: 6 }, result: '“뭐라고요?” 뒤가 조용해졌어요. 노아의 다리는 떨리고 있었지만요.' },
        { label: '흘려듣는다', effects: { stress: -1, morality: 1 }, result: '걸음을 바꿨어요. 소리가 멀어졌어요.' }
      ] },
    { id: 'night_song', title: '밤의 노래',
      text: '창밖에서 누가 낮게 노래하고 있어요. 오래전에 들은 곡 같아요.',
      choices: [
        { label: '따라 부른다', effects: { sense: 2, happiness: 4 }, result: '가사는 기억나지 않았지만 멜로디는 이상하게 정확했어요.' },
        { label: '조용히 듣는다', effects: { stress: -5, happiness: 2 }, result: '노래가 끝난 뒤에도 한참 그 자리에 서 있었어요.' }
      ] },
    { id: 'lost_ring', title: '반지 하나',
      text: '우물가에서 반지가 반짝여요. 안쪽에 글씨가 새겨져 있어요.',
      choices: [
        { label: '주인을 찾는다', effects: { morality: 3, reputation: 1, fatigue: 4 }, result: '반지 주인은 시장 상인이었어요. “이건 아버지의 반지예요.”' },
        { label: '내가 가진다', effects: { gold: 60, morality: -4, stress: 4 }, result: '반지를 팔고 나서 안쪽 글씨가 자꾸 생각났어요.' }
      ] },
    { id: 'picnic', title: '풀밭의 돗자리',
      text: '들판에 아무도 없는 돗자리가 펼쳐져 있어요. 잠깐 앉아도 될 것 같아요.',
      choices: [
        { label: '쉬어 간다', effects: { happiness: 5, stress: -6, fatigue: -10 }, result: '누워서 하늘을 봤어요. 구름이 세 번 모양을 바꾸는 동안 아무 생각도 안 했어요.' },
        { label: '그냥 지나친다', effects: {}, result: '지나치면서 한 번 돌아봤어요. 돗자리는 그대로였어요.' }
      ] },
    { id: 'storm', title: '거센 바람',
      text: '바람이 갑자기 세져서 나뭇가지가 흔들려요.',
      choices: [
        { label: '몸을 낮추고 버틴다', effects: { stamina: 1, stress: 4, fatigue: 5 }, result: '바람이 지나가고 주변이 조용해졌어요. 옷깃이 다 젖었어요.' },
        { label: '돌아간다', effects: { happiness: -2, stress: 2 }, result: '돌아오는 길이 더 길게 느껴졌어요.' }
      ] },
    { id: 'mirror', title: '상점 창의 거울',
      text: '지나가다 상점 유리창에 비친 자신과 눈이 마주쳤어요.',
      choices: [
        { label: '한참 본다', effects: { charm: 2, confidence: 1 }, result: '어제보다 나아 보였어요. 그런 생각이 조금 쑥스러웠어요.' },
        { label: '고개를 돌린다', effects: { stress: -1 }, result: '빠르게 지나갔어요. 유리창이 조금 아쉬웠어요.' }
      ] },
    { id: 'old_friend', title: '지난 계절의 친구',
      text: '지난 계절에 스쳐 지나간 사람이 노아를 알아보고 다가와요.',
      choices: [
        { label: '이야기를 나눈다', effects: { social: 2, happiness: 3, affection: 2 }, result: '짧게 안부를 주고받았어요. 그 기억이 하루 종일 남았어요.' },
        { label: '짧게 인사한다', effects: { happiness: 1 }, result: '손을 흔들고 헤어졌어요. 그것만으로 충분한 날이었어요.' }
      ] },
    /* v0.6 새 지역 전용 이벤트 6종 (등대 마을 3 · 별빛 언덕 3) */
    { id: 'beacon_bell', region: 'beacon', title: '안개 속의 등대 종',
      text: '짙은 안개가 포구를 덮었어요. 등대 위에서 낡은 종이 한 번 울려요.',
      choices: [
        { label: '종소리를 따라 올라간다', effects: { sense: 2, stress: -4, fatigue: 4 }, result: '안개 속을 더듬어 등대에 올랐어요. 종 옆에 오래된 등대지기의 쪽지가 붙어 있었어요.' },
        { label: '포구의 배들을 살핀다', effects: { morality: 2, social: 1 }, result: '밧줄을 한 번 더 묶어 줬어요. 지나가던 뱃사공이 고개를 숙였어요.' }
      ] },
    { id: 'beacon_tide', region: 'beacon', title: '밀물이 남긴 것',
      text: '물이 빠진 여울에 별 모양 조개껍데기와 반짝이는 유리병이 남아 있어요.',
      choices: [
        { label: '조개껍데기를 줍는다', effects: { sense: 2, happiness: 3 }, result: '귀에 대 보니 파도 소리가 들렸어요. 주머니에 넣어 두고 자꾸 꺼내 보게 됐어요.' },
        { label: '바다에 돌려보낸다', effects: { morality: 1, happiness: 2 }, result: '밀려온 물결이 조개를 다시 데리고 갔어요. 이상하게 후련했어요.' }
      ] },
    { id: 'beacon_angler', region: 'beacon', title: '방파제의 낚시꾼',
      text: '방파제 끝에서 노인이 낚싯대를 드리우고 있어요. “한 마리도 안 잡히네.”라고 웃어요.',
      choices: [
        { label: '이야기를 나눈다', effects: { social: 2, happiness: 3 }, result: '바다 건너 마을 이야기를 한참 들었어요. 시간 가는 줄 몰랐어요.' },
        { label: '낚싯줄을 같이 잡아 본다', effects: { stamina: 1, stress: -3, fatigue: 3 }, result: '손끝으로 물결이 느껴졌어요. 결국 한 마리도 못 잡았지만 같이 웃었어요.' }
      ] },
    { id: 'hill_meteor', region: 'hill', title: '별똥별이 떨어지는 밤',
      text: '은하수 한가운데로 별똥별이 길게 떨어져요. 주변 사람들이 작게 탄성을 질러요.',
      choices: [
        { label: '소원을 빌며 따라 본다', effects: { sense: 2, happiness: 4 }, result: '눈을 감고 소원을 하나 빌었어요. 이상하게 마음이 가벼워졌어요.' },
        { label: '궤도를 기록한다', effects: { intel: 2, fatigue: 3 }, result: '별의 방향을 손가락으로 그려 노트에 적었어요. 별이 조금 더 가까워진 기분이었어요.' }
      ] },
    { id: 'hill_scope', region: 'hill', title: '멈춰 버린 망원경',
      text: '언덕 한쪽의 작은 망원경이 낡은 렌즈 때문에 흐릿해 보여요.',
      choices: [
        { label: '렌즈를 닦아 준다', effects: { creativity: 1, intel: 1, morality: 1 }, result: '렌즈를 닦자 달 표면이 또렷하게 보였어요. 누군가 미리 맞춰 둔 방향이었어요.' },
        { label: '별자리 지도를 빌려 본다', effects: { intel: 2, sense: 1 }, result: '지도 위의 별 이름이 하나씩 손끝에 익었어요.' }
      ] },
    { id: 'hill_firefly', region: 'hill', title: '언덕의 반딧불',
      text: '풀숲에서 반딧불이 천천히 떠올라요. 발밑이 은은하게 밝아져요.',
      choices: [
        { label: '풀밭에 누워 본다', effects: { stress: -6, happiness: 2 }, result: '하늘 가득 별과 반딧불이 이어져 보였어요. 아무 생각도 나지 않았어요.' },
        { label: '반딧불을 세어 본다', effects: { sense: 1, creativity: 1, stress: -3 }, result: '스물세 마리까지 세다가 잠깐 졸았어요. 꿈에 별이 나왔어요.' }
      ] },
    /* ---------- v0.7.3 — 2회차 이상에서만 나오는 이벤트 3종 ---------- */
    { id: 'loop_memo', loopOnly: true, title: '지난날의 메모장',
      text: '가방 깊은 곳에서 접힌 종이가 나왔어요. 예전에 노아가 직접 적은 메모예요. “다음에는 이걸 먼저 해 보자.”',
      choices: [
        { label: '메모를 읽고 그대로 해 본다', effects: { intel: 2, happiness: 3, fatigue: 3 }, result: '한 번 해 본 일은 몸이 기억하고 있었어요. 손이 먼저 움직였어요.' },
        { label: '메모를 덮고 웃는다', effects: { stress: -6, confidence: 1, happiness: 2 }, result: '지난 3년이 종이 한 장에 접혀 있었어요. 그걸 읽는 마음이 이상하게 편했어요.' }
      ] },
    { id: 'loop_welcome', loopOnly: true, region: 'plaza', title: '익숙한 마을의 환대',
      text: '광장에 들어서자 빵집 주인이 손을 흔들어요. “어, 왔구나! 이번에도 잘 부탁해.” 노아를 이미 아는 얼굴이에요.',
      choices: [
        { label: '먼저 인사하고 이야기를 나눈다', effects: { social: 2, reputation: 1, happiness: 3 }, result: '광장 사람들이 하나둘 모여들었어요. 노아의 이름을 아는 사람이 이렇게 많았어요.' },
        { label: '조용히 고개만 숙인다', effects: { morality: 1, stress: -3, happiness: 2 }, result: '빵집 주인이 갓 구운 빵을 종이에 싸서 건넸어요. “값은 다음에.”' }
      ] },
    { id: 'loop_talent', loopOnly: true, title: '숨겨진 재능의 싹',
      text: '무언가를 하려는데 손이 저절로 움직여요. 예전에 배운 것이 아직 남아 있었어요.',
      choices: [
        { label: '그 느낌을 붙잡고 연습한다', effects: { creativity: 2, confidence: 2, fatigue: 5 }, result: '처음인데도 익숙했어요. 한 번 배운 것은 사라지지 않는다는 걸 알았어요.' },
        { label: '누군가에게 보여 준다', effects: { sense: 1, social: 2, happiness: 4 }, result: '“이거 어디서 배웠어?” 노아는 대답 대신 웃었어요. 이번 3년의 것이 아니었으니까요.' }
      ] }
  ];

  /* ---------- 축제 4종 ---------- */
  var FESTIVALS = [
    {
      id: 'spring', name: '봄꽃 축제', sub: '광장의 꽃마차 퍼레이드', season: '봄', week: 10,
      stat: 'charm', img: 'assets/world/plaza.jpg', cost: 20, souvenir: 'wreath',
      mg: 'timing', mgName: '꽃잎 타이밍', mgHow: '초록 구간 한가운데에 맞춰 「지금!」을 세 번 누르세요.',
      desc: '광장에 꽃마차가 늘어서요. 노아가 꽃무리 사이에 서면 사람들이 한 번씩 돌아봐요.',
      ranks: { S: { gold: 200, rep: 4 }, A: { gold: 150, rep: 3 }, B: { gold: 100, rep: 2 }, C: { gold: 60, rep: 1 }, D: { gold: 30, rep: 0 } }
    },
    {
      id: 'summer', name: '여름 음악회', sub: '호숫가 야외 무대', season: '여름', week: 22,
      stat: 'sense', img: 'assets/world/lake.jpg', cost: 20, souvenir: 'score',
      mg: 'rhythm', mgName: '음표 리듬 터치', mgHow: '도·미·솔 레인으로 내려오는 음표를 줄에 닿을 때 레인 버튼으로 치세요.',
      desc: '호수 위에 무대가 떠 있어요. 노아가 인사를 하자 물결이 한 번 크게 일었어요.',
      ranks: { S: { gold: 210, rep: 4 }, A: { gold: 160, rep: 3 }, B: { gold: 105, rep: 2 }, C: { gold: 65, rep: 1 }, D: { gold: 32, rep: 0 } }
    },
    {
      id: 'autumn', name: '가을 요리 대회', sub: '시장의 큰 부엌', season: '가을', week: 34,
      stat: 'creativity', img: 'assets/world/market.jpg', cost: 20, souvenir: 'recipe',
      mg: 'cook', mgName: '불 조절 요리', mgHow: '불을 눌러 중불 구간을 유지한 뒤, 「썰기 → 볶기 → 플레이팅」을 알맞은 타이밍에 누르세요.',
      desc: '시장 한가운데에 커다란 부엌이 차려졌어요. 심사위원들이 노아를 봐요.',
      ranks: { S: { gold: 190, rep: 4 }, A: { gold: 145, rep: 3 }, B: { gold: 95, rep: 2 }, C: { gold: 55, rep: 1 }, D: { gold: 28, rep: 0 } }
    },
    {
      id: 'winter', name: '겨울 마법 경연', sub: '마법학교 대강당', season: '겨울', week: 46,
      stat: 'intel', img: 'assets/world/school.jpg', cost: 20, souvenir: 'crystal',
      mg: 'rune', mgName: '룬 기억 마법', mgHow: '차례로 빛나는 룬 4개를 기억했다가 같은 순서로 누르세요.',
      desc: '대강당의 촛불이 모두 꺼지고, 노아의 주문만 남았어요.',
      ranks: { S: { gold: 220, rep: 5 }, A: { gold: 165, rep: 3 }, B: { gold: 110, rep: 2 }, C: { gold: 70, rep: 1 }, D: { gold: 34, rep: 0 } }
    }
  ];
  /* 축제 참가는 그 주의 일정을 쓴다 — executeTurn이 쓰는 임시 액션 */
  FESTIVALS.forEach(function (f) {
    var a = {
      id: 'fest_' + f.id, kind: 'festival', name: f.name, short: f.name, festId: f.id,
      icon: f.img, desc: f.desc, cost: f.cost, pay: 0,
      gains: { happiness: 8 }, fatigue: 10, stress: -6, baseRate: 1
    };
    ACTIONS.push(a); ACTION_MAP[a.id] = a;
  });

  /* ---------- v0.6 — 전국 대회 3종 (2·3년차에 걸쳐 한 번씩) ----------
     축제 4종과 별개. 주차는 3년(144주) 안의 절대 주차다.
     62 = 2년차 4월 2주 · 86 = 2년차 10월 2주 · 114 = 3년차 5월 2주
  ------------------------------------------------------------ */
  var TOURNAMENTS = [
    {
      id: 'play', name: '전국 연극제', sub: '왕궁 극장의 큰 무대', week: 62,
      stats: ['sense', 'charm'], img: 'assets/world/palace.jpg', cost: 20, trophy: 'trophy_play',
      mg: 'timing', mgName: '큐 사인 타이밍', mgHow: '초록 구간 한가운데에 맞춰 「지금!」을 세 번 누르세요.',
      mgTapName: '큐 사인', mgTapHint: '큐 사인이 가운데에 왔을 때 누르세요!',
      mgTapDone: '큐 사인 세 번을 모두 맞췄어요!', mgTapPerfect: '완벽해요! 조명이 반짝였어요!',
      desc: '왕국의 극단이 모두 모이는 무대예요. 노아가 대사를 읊으면 객석이 숨을 죽여요.',
      req: { stats: { sense: 35, charm: 35 } },
      rivals: [
        { name: '극단의 신성 · 벨', base: 56 },
        { name: '왕궁 극단장 · 오르', base: 70 }
      ],
      prizes: [
        { gold: 65, rep: 3, item: 'trophy_play' },
        { gold: 30, rep: 1 },
        { gold: 15, rep: 0 }
      ],
      winLine: '노아가 커튼콜에서 가장 먼저 객석의 당신을 찾았어요. “봤어요? 제가 해냈어요!”'
    },
    {
      id: 'invent', name: '전국 발명 대회', sub: '마법학교 발명관', week: 86,
      stats: ['intel', 'creativity'], img: 'assets/world/school.jpg', cost: 20, trophy: 'trophy_invent',
      mg: 'rune', mgName: '설계 도면 기억', mgHow: '차례로 빛나는 설계 기호 4개를 기억했다가 같은 순서로 누르세요.',
      mgWord: '기호', mgShow: '설계 기호가 빛나는 순서를 기억하세요…',
      mgShowEx: '설계 기호가 빛나는 순서를 기억하세요…', mgInput: '빛난 순서대로 기호를 누르세요',
      mgPerfect: '완벽한 발명품! 톱니가 힘차게 돌았어요.', mgGood: '조금 흔들렸지만 발명품은 완성됐어요.',
      desc: '왕국의 젊은 발명가들이 모여요. 노아의 설계 도면이 심사위원들의 눈을 사로잡아요.',
      req: { stats: { intel: 40, creativity: 35 } },
      rivals: [
        { name: '기계 공방 소녀 · 포피', base: 58 },
        { name: '발명가 · 다온', base: 72 }
      ],
      prizes: [
        { gold: 65, rep: 3, item: 'trophy_invent' },
        { gold: 35, rep: 1 },
        { gold: 15, rep: 0 }
      ],
      winLine: '노아가 완성한 발명품 앞에서 심사위원들이 박수를 보냈어요. “당신한테도 꼭 보여 주고 싶었어요!”'
    },
    {
      id: 'dance', name: '전국 무용 대회', sub: '별빛 언덕 야외 무대', week: 114,
      stats: ['charm', 'stamina'], img: 'assets/world/hill.jpg', cost: 20, trophy: 'trophy_dance',
      mg: 'rhythm', mgName: '박자에 맞춰 춤사위', mgHow: '도·미·솔 레인으로 내려오는 박자를 줄에 닿을 때 레인 버튼으로 치세요.',
      mgWord: '박자', mgDone: '무대 완료!',
      desc: '별이 쏟아지는 야외 무대에서 전국의 춤꾼들이 겨뤄요. 노아의 발끝에 박수가 쏟아져요.',
      req: { stats: { charm: 40, stamina: 35 } },
      rivals: [
        { name: '무용원의 별 · 리나', base: 55 },
        { name: '왕궁 무용수 · 셀린', base: 68 }
      ],
      prizes: [
        { gold: 60, rep: 3, item: 'trophy_dance' },
        { gold: 30, rep: 1 },
        { gold: 15, rep: 0 }
      ],
      winLine: '마지막 회전이 끝나자 객석이 조용해졌다가, 함성이 터졌어요. “이 무대, 평생 잊지 못할 거예요!”'
    }
  ];
  var TOURNAMENT_MAP = {};
  TOURNAMENTS.forEach(function (t) { TOURNAMENT_MAP[t.id] = t; });
  TOURNAMENTS.forEach(function (t) {
    var a = {
      id: 'tour_' + t.id, kind: 'tournament', name: t.name, short: t.name, tourId: t.id,
      icon: t.img, desc: t.desc, cost: t.cost, pay: 0,
      gains: { happiness: 6 }, fatigue: 10, stress: -4, baseRate: 1
    };
    ACTIONS.push(a); ACTION_MAP[a.id] = a;
  });


  /* ---------- v0.7.0 모험의 길 · 잊혀진 지하 유적 (3층 미니 던전) ----------
     선택형 턴제: 층마다 전투·보물상자·함정 중 하나가 나오고, 3층은 보스.
     전투는 3가지 선택지(힘·견디기·주문)로 턴을 주고받는다. */
  var DUNGEON = {
    id: 'ruin', region: 'path', name: '잊혀진 지하 유적', sub: '세 층, 그 아래 심층',
    img: 'assets/world/ruin_hall.jpg', hall: 'assets/world/ruin_hall.jpg', altar: 'assets/world/ruin_altar.jpg',
    desc: '이정표가 가리키던 이름 지워진 길 끝, 돌계단이 땅속으로 이어져 있어요. 세 층을 지나면 봉인된 제단이, 그 아래엔 심층이 기다려요.',
    deepDesc: '제단 뒤에는 아무도 말하지 않던 계단이 있어요. 3층을 한 번이라도 정복한 사람만 그 문을 열 수 있고, 그 아래에는 숨겨진 보물고와 고대 수호자의 홀이 이어져요.',
    /* v0.8.0 — 심층(4~5층): 3층 정복 1회 뒤 제단에서 내려갈 수 있다 */
    deep: { unlockClears: 1, from: 3, label: '심층', heal: 16, name: '심층 · 숨겨진 보물고' },
    entry: { gold: 15, fatigue: 12, stress: 4 },
    hpBase: 58, hpPerStamina: 0.62, hpMax: 120,
    floors: [
      {
        n: 1, name: '무너진 회랑', short: '회랑', sub: '돌기둥이 쓰러진 첫 층',
        line: '돌계단을 내려오자 무너진 회랑이 나왔어요. 발밑에서 작은 소리가 들려요.',
        enemies: ['slime', 'bat'], gold: 12
      },
      {
        n: 2, name: '버섯 동굴', short: '동굴', sub: '푸른 빛이 도는 두 번째 층',
        line: '버섯이 길을 밝히는 동굴이에요. 공기가 축축하고 어딘가 쿵, 쿵, 소리가 울려요.',
        enemies: ['beetle', 'ghoul'], gold: 20
      },
      {
        n: 3, name: '봉인된 제단', short: '제단', sub: '달빛이 새어 드는 마지막 층',
        line: '제단 앞에 거대한 그림자가 앉아 있어요. 이길 수 있을까, 하는 생각이 잠깐 들었어요.',
        enemies: ['golem'], gold: 0
      },
      {
        n: 4, name: '숨겨진 보물고', short: '보물고', sub: '금빛이 스며드는 심층 첫 칸',
        line: '계단을 내려오자 금빛 먼지가 떠 있는 넓은 방이 나왔어요. 벽마다 상자가 쌓여 있고, 하나는 조용히 숨을 쉬는 것 같아요.',
        enemies: ['mimic', 'sentinel'], gold: 34
      },
      {
        n: 5, name: '고대 수호자의 홀', short: '수호자', sub: '별빛 수정이 박힌 심층의 끝',
        line: '홀 가운데 별빛 수정이 솟아 있고, 그 앞에 갑옷을 입은 거대한 형체가 서 있어요. 이번엔 도망칠 길이 보이지 않아요.',
        enemies: ['warden'], gold: 0
      }
    ],
    enemies: {
      slime: { id: 'slime', name: '동굴 슬라임', icon: 'slime', hp: 24, atk: 6, line: '말랑한 것이 굴러와 길을 막아요.' },
      bat: { id: 'bat', name: '안개 박쥐', icon: 'bat', hp: 20, atk: 7, line: '안개 속에서 날개 소리가 가까워져요.' },
      beetle: { id: 'beetle', name: '갑옷 딱정벌레', icon: 'beetle', hp: 30, atk: 7, line: '단단한 껍질이 부딪히는 소리가 울려요.' },
      ghoul: { id: 'ghoul', name: '유적의 망령', icon: 'ghoul', hp: 28, atk: 9, line: '푸른 빛이 사람 모양으로 서 있어요.' },
      golem: { id: 'golem', name: '수호 골렘', icon: 'golem', hp: 68, atk: 11, boss: true,
        line: '돌로 된 거인이 천천히 일어나요. 제단을 지키는 마지막 문지기예요.' },
      mimic: { id: 'mimic', name: '상자 미믹', icon: 'mimic', hp: 38, atk: 9, deep: true,
        line: '상자 하나가 뚜껑을 벌리고 이를 드러내요. 보물인 척하고 있었어요.' },
      sentinel: { id: 'sentinel', name: '돌 파수꾼', icon: 'sentinel', hp: 44, atk: 10, deep: true,
        line: '벽에 붙어 있던 석상이 고개를 돌려요. 오래된 명령을 아직 지키고 있어요.' },
      warden: { id: 'warden', name: '고대 수호자', icon: 'warden', hp: 78, atk: 11, boss: true, deep: true,
        line: '갑옷 안에서 낮은 숨소리가 들려요. 별빛 수정을 지키는 마지막 수호자예요.' }
    },
    /* 전투 선택지 — stat의 값이 높을수록 잘 맞고 세게 들어간다 */
    acts: [
      { id: 'strike', name: '힘껏 벤다', stat: 'stamina', hit: 0.84, pow: 0.20, flat: 7, guard: 1.0,
        desc: '체력이 좋을수록 세게 들어가요. 대신 맞으면 그대로 아파요.' },
      { id: 'guard', name: '견디며 반격', stat: 'confidence', hit: 0.92, pow: 0.11, flat: 4, guard: 0.54,
        desc: '자신감이 받쳐 주면 안정적이에요. 들어오는 피해를 줄이지만 한 방은 약해요.' },
      { id: 'spell', name: '주문을 건다', stat: 'intel', hit: 0.80, pow: 0.30, flat: 9, guard: 1.30,
        desc: '지능이 높으면 한 방이 커요. 실패하면 크게 다칠 수 있어요.' }
    ],
    treasure: {
      line: '낡은 상자가 벽에 기대어 있어요. 뚜껑에 작은 자물쇠가 걸려 있어요.',
      acts: [
        { id: 'open', name: '바로 열어 본다', risk: '함정이면 다쳐요', gold: [18, 30] },
        { id: 'check', name: '천천히 살펴본다', risk: '지능 판정', gold: [24, 36], check: 'intel', dc: 34 },
        { id: 'pass', name: '그냥 지나친다', risk: '안전해요', gold: [0, 0] }
      ]
    },
    trap: {
      line: '바닥의 돌이 한 칸씩 꺼져 있어요. 어딘가 밟으면 떨어질 것 같아요.',
      acts: [
        { id: 'jump', name: '한 번에 뛰어넘는다', risk: '체력 판정', check: 'stamina', dc: 32, hurt: 12, gold: [8, 14] },
        { id: 'read', name: '벽의 표시를 읽는다', risk: '지능 판정', check: 'intel', dc: 32, hurt: 7, gold: [14, 22] },
        { id: 'back', name: '돌아서 다른 길로 간다', risk: '안전해요 · 시간이 걸려요', hurt: 0, gold: [0, 0], fatigue: 4 }
      ]
    },
    /* v0.8.0 — 심층 선택지: 보물고(노리는 길과 지키는 길)와 고대의 제단(무엇을 바칠까) */
    vault: {
      line: '벽을 따라 상자가 쌓여 있어요. 그중 하나는 자물쇠가 반쯤 열려 있고, 옆에는 봉인된 문이 있어요.',
      acts: [
        { id: 'vault_open', name: '빛나는 상자를 연다', risk: '함정이면 크게 다쳐요', gold: [34, 52], hurt: 14, trap: 0.3 },
        { id: 'vault_seal', name: '봉인된 문양을 읽는다', risk: '지능 판정', check: 'intel', dc: 40, gold: [46, 66], hurt: 10,
          drop: 'relic_ancient', dropChance: 0.55, gain: { intel: 1 }, dropLine: '봉인 안에서 오래된 인장 하나를 꺼냈어요.' },
        { id: 'vault_back', name: '조용히 물러난다', risk: '안전해요 · 다음 층으로', gold: [0, 0], fatigue: 3 }
      ]
    },
    altarEvent: {
      line: '작은 제단 위에 별빛 수정 세 조각이 놓여 있어요. 무엇을 바치면 길이 열릴지, 노아가 잠깐 생각해요.',
      acts: [
        { id: 'altar_mind', name: '지혜를 바친다', risk: '지능 판정 · 실패하면 다쳐요', check: 'intel', dc: 38, gold: [12, 20], hurt: 6,
          gain: { intel: 2.4, sense: 1.2 }, okLine: '수정이 노아의 머리 위로 떠올랐다가 다시 제단으로 내려앉았어요.' },
        { id: 'altar_body', name: '용기를 바친다', risk: '체력 판정 · 실패하면 다쳐요', check: 'stamina', dc: 36, gold: [12, 20], hurt: 8,
          gain: { stamina: 2.4, confidence: 1.6 }, okLine: '노아가 손바닥을 수정에 대자, 따뜻한 빛이 팔뚝을 타고 올라왔어요.' },
        { id: 'altar_leave', name: '아무것도 바치지 않는다', risk: '안전해요 · 피로만 조금', gold: [0, 0], fatigue: 2 }
      ]
    },
    /* 제단을 넘은 뒤 열리는 심층의 문 (3층 정복 후에만) */
    gate: {
      line: '제단 뒤쪽 벽이 갈라지며 아래로 이어지는 계단이 드러났어요. 아직 아무도 내려가 보지 않은 길이에요.',
      acts: [
        { id: 'descend', name: '심층으로 내려간다', risk: '4~5층 · 더 위험하고 더 큰 보상', heal: 14 },
        { id: 'return3', name: '오늘은 돌아 나간다', risk: '3층 정복 기록을 남겨요', gold: [0, 0] }
      ]
    },
    boss: { gold: [60, 80], rep: 1, gift: 'relic_moon', gains: { stamina: 1.5, confidence: 1.5, happiness: 8 } },
    /* v0.8.0 — 심층 보스(고대 수호자) 보상: 희귀 전리품과 큰 능력치 상승 */
    deepBoss: { gold: [110, 140], rep: 2, gift: 'relic_star', gains: { stamina: 3, confidence: 2, intel: 1.5, happiness: 10 } },
    clearGold: 70
  };
  var DUNGEON_MAP = { ruin: DUNGEON };

  /* ---------- 노아의 속마음 ---------- */
  var HEART = {
    tired: {
      low: ['요즘 노아가 자꾸 하품해요. 물어보고 싶은데, 더 피곤할까 봐 참았어요.', '제가 힘들 때 아무 말 안 해 주는 게 제일 좋더라고요. …그래서 저도 그러고 있어요.'],
      mid: ['같이 있으면 피곤한 것도 반은 사라져요. 나머지 반은 이불이 해 줄 거예요.', '조금만 쉬어도 괜찮다고, 노아가 그렇게 말해 줬으면 좋겠어요.'],
      high: ['노아가 쉬는 날엔 저도 같이 쉬는 기분이에요. 그게 참 이상하고 좋아요.', '힘들 때 옆에 있어 주는 사람은, 사실 그냥 있고 싶어서 있는 거예요.']
    },
    sad: {
      low: ['요즘 노아 표정이 조용해요. 제가 뭘 잘못한 걸까, 자꾸 생각하게 돼요.', '말을 걸고 싶은데, 어떤 말이 위로가 될지 모르겠어요.'],
      mid: ['노아가 마음이 무거워 보여요. 저는 그냥 옆에 앉아 있을게요.', '안 좋은 날에도 노아는 저한테 웃어 줘요. 그게 더 미안해요.'],
      high: ['노아가 힘들어할 때, 저는 노아를 안아 주고 싶어요. 제가 받은 만큼.', '노아가 슬퍼도 저는 도망가지 않아요. 그건 약속이에요.']
    },
    happy: {
      low: ['노아가 웃으면 저도 따라 웃게 돼요. 이상하게 옮아요.', '오늘 노아 목소리가 가벼워 보였어요. 그런 날은 저도 신나요.'],
      mid: ['요즘 노아랑 있으면 하루가 짧아요. 자꾸 아쉬워요.', '노아가 행복하면 저도 행복하다고 말하고 싶어요. 조금 부끄럽지만.'],
      high: ['노아랑 있는 시간이 제 하루 중 제일 좋은 부분이에요.', '이 사람과 오래 있고 싶다고, 요즘 자주 생각해요.']
    },
    neutral: {
      low: ['노아는 오늘 뭘 했을까요. 저는 창밖만 봤어요.', '같이 밥을 먹으면 좀 더 가까워질까요?'],
      mid: ['노아가 어떤 사람인지 조금씩 알게 돼요. 그게 재미있어요.', '오늘은 특별한 일이 없었어요. 그런 날도 좋아요.'],
      high: ['노아 앞에서는 말이 많아져요. 나중에 후회할 때도 있어요.', '노아가 저를 어떻게 생각하는지, 가끔 궁금해요.']
    }
  };
  var HEART_ACT = {
    edu: ['오늘 배운 거, 저한테도 조금 알려 줄래요?', '노아가 배우는 모습이 좋아요. 저도 자극받아요.'],
    job: ['일하고 온 날 노아 손이 차가워요. 그런 게 보여요.', '노아가 번 돈으로 뭘 할지 생각하는 얼굴, 좋아해요.'],
    rest: ['오늘 푹 쉰 거 맞죠? 저는 그게 제일 좋아요.', '아무것도 안 한 날도 노아는 노아예요.'],
    outing: ['어디 다녀왔어요? 이야기해 주면 저도 같이 간 기분이 들 거예요.', '바람 냄새가 나요. 좋은 데 다녀왔나 봐요.'],
    festival: ['축제 날 노아는 반짝여요. 조금 부러워요.', '오늘 노아를 본 사람들, 다 기억할 거예요.'],
    tournament: ['전국 무대라니, 노아가 정말 대단해요. 저도 손에 땀을 쥐었어요.', '큰 무대에 선 노아를 보니 괜히 제가 다 떨렸어요.']
  };

  /* ---------- 결말 15종 (v0.4 — 정규 13 + 숨겨진 2) ----------
     배열 순서가 곧 우선순위다. 앞쪽일수록 조건이 좁고 특별한 결말.
     need의 키: 능력치 이름 / rep(평판) / npcMax(가장 높은 NPC 호감도) /
                outings(지역 외출 횟수) / festivals(참가한 축제 수)
  ------------------------------------------------------------ */
  /* ---------- v0.5.1 — 졸업 편지 · NPC 인연 후기 · 노아의 제안 ----------
     기존 UI 컴포넌트·텍스트만 쓴다. 새 그림 없음.
  ---------------------------------------------------------- */
  var GRAD_LETTER = {
    open: '나를 키워 준 사람에게',
    sign: '— 노아가',
    groups: {
      stage: {
        name: '무대 위에서',
        body: [
          '처음 무대에 서던 날, 제 다리가 그렇게 떨리는 걸 알면서도 웃으셨죠. 저는 그 웃음을 오래 생각했어요.',
          '지금도 무대에 오르기 전에는 손이 차가워져요. 그때마다 누군가 집에서 저를 기다린다는 걸 떠올립니다.',
          '제가 만든 걸 누군가 알아봐 줄 때마다, 제일 먼저 알려 드리고 싶은 사람이 있었어요. 그게 당신이었습니다.'
        ]
      },
      study: {
        name: '배우는 마음',
        body: [
          '책을 펼 때마다 등 뒤에서 조용히 지나가 주셔서 고마웠어요. 말을 걸지 않아도 응원받는 기분이었어요.',
          '모르는 것을 모른다고 말할 수 있는 사람이 되라고 하셨죠. 그 말이 제일 오래 남았습니다.',
          '어른이 되어도 저는 계속 배울 거예요. 그게 제가 가장 잘하는 일이라는 걸 이제 알았으니까요.'
        ]
      },
      serve: {
        name: '지키는 사람',
        body: [
          '누군가 아플 때 옆에 있어 주는 게 그렇게 어려운 일인 줄은 몰랐어요. 집에서 배운 게 그거였나 봐요.',
          '제가 지킨 사람들보다, 저를 지켜 준 사람이 먼저 있었다는 걸 잊지 않겠습니다.',
          '돌아보면 제일 많이 다친 건 저였고, 제일 많이 위로받은 것도 저였어요. 그걸 가르쳐 주셔서 고마워요.'
        ]
      },
      world: {
        name: '길 위에서',
        body: [
          '성문을 나서는 날, 울지 마시고 손을 흔들어 주세요. 저는 그걸 보고 웃으면서 나갈 거예요.',
          '지도에 없는 길을 걷다 보면 집 생각이 나요. 이상하게도 그럴 때 제일 씩씩해집니다.',
          '어디에 있든 제 이름을 불러 주는 사람이 하나 있다는 것, 그게 저를 계속 걷게 했어요.'
        ]
      },
      home: {
        name: '우리 집',
        body: [
          '유명해지지는 못했어요. 대신 매일 아침 웃으며 눈을 뜨는 법을 배웠습니다.',
          '밥상에 앉아 오늘 있었던 일을 이야기하는 시간이 제 하루의 제일 큰 부분이에요.',
          '멋진 이름은 아니어도 괜찮아요. 저는 제 삶이 좋아요. 그렇게 만들어 주셔서 고맙습니다.'
        ]
      }
    },
    map: {
      idol: 'stage', musician: 'stage', artist: 'stage', florist: 'stage',
      scholar: 'study', mage: 'study',
      knight: 'serve', healer: 'serve', star_guardian: 'serve',
      wanderer: 'world', diplomat: 'world', merchant: 'world',
      ordinary: 'home', princess: 'home', chef: 'home'
    }
  };

  var NPC_EPILOGUE = {
    ria: '리아는 아직 광장 우체통 앞에 서 있어요. 노아에게 오는 편지를 제일 먼저 읽는 사람일지도 모르죠.',
    sera: '세라는 가게 앞에 노아 몫의 꽃을 한 다발 남겨 둡니다. 이름을 붙이지 않아도 누구 건지 다들 알아요.',
    haru: '하루는 숲에서 노아의 발소리만 듣고도 웃어요. 말이 없어진 대신 기다리는 법을 배운 사슴이에요.',
    luka: '루카의 배는 여전히 목적지가 없어요. 대신 노아가 앉을 자리를 늘 비워 둔다고 합니다.',
    mir: '미르는 교무실 책상에 노아의 옛 답안지를 넣어 두었어요. “내가 가르친 애 중에 제일 말 안 듣는 아이”라고 적어 두고요.',
    arin: '아린은 왕궁의 문 옆에 노아의 이름을 적은 방명록 페이지를 뜯어 간직하고 있어요. 예의는 기억하는 일이라는 걸 배웠다고요.',
    kail: '카일은 지도에 노아의 이름을 써 넣었어요. 아직 아무도 모르는 길의 끝에요. 거기까지 가면 마중을 나온대요.',
    haena: '해나는 등대 불을 켤 때마다 노아가 오는 길을 먼저 생각해요. 포구가 안개에 잠겨도 노아가 돌아올 불빛은 늘 켜져 있다고요.',
    haram: '하람은 천문대 일지 마지막 장에 별자리 대신 노아의 이름을 적었어요. 별이 없는 밤에도 그 쪽을 먼저 들여다본다고 합니다.'
  };

  var PROPOSALS = [
    {
      id: 'p_music', week: 26, action: 'music',
      title: '이번 주는 노래를 배우고 싶어요',
      line: '요즘 길을 걸을 때 자꾸 멜로디가 떠올라요. 음악 레슨을 들어볼 수 있을까요?',
      accept: '노아가 기타를 안고 앉았습니다. “한 번만 들어 봐 주세요.”',
      decline: '노아가 잠깐 아쉬운 얼굴을 하다가 고개를 끄덕였어요. “그럼 제가 다음에 다시 말할게요.”'
    },
    {
      id: 'p_etiquette', week: 74, action: 'etiquette', fallback: 'study',
      title: '예절 수업을 들어보고 싶어요',
      line: '누가 봐도 어른처럼 인사할 수 있었으면 좋겠어요. 예절 수업은 어때요?',
      accept: '노아가 허리를 꼿꼿이 펴고 인사를 했어요. 어설프지만 아주 진지한 얼굴이었습니다.',
      decline: '노아가 웃으며 말했어요. “지금도 충분히 예의 바른데, 굳이 그런 데 돈을 쓸 필요는 없죠.”'
    },
    {
      id: 'p_cook', week: 122, action: 'cook',
      title: '같이 먹을 걸 만들어 보고 싶어요',
      line: '요리 교실에서 오늘 배운 걸 집에서 해 보고 싶어요. 이번 주는 그걸로 해도 될까요?',
      accept: '노아가 밀가루를 잔뜩 묻힌 채 웃었어요. “맛은… 내일 다시 해 볼게요.”',
      decline: '노아가 아쉽게 웃었어요. “그럼 제가 나중에 한 번 더 말해 볼게요.”'
    }
  ];

  var ENDING_LIST = [
    {
      id: 'star_guardian', title: '별의 수호자', sub: 'Noah, the Star Guardian', rank: 'hidden',
      body: 'assets/world/lake.jpg',
      art: 'assets/ending/star_guardian.jpg',
      need: { npcMax: 70, affection: 55, intel: 30, sense: 30 },
      hint: '한 사람과 호감도 70 · 노아 친밀도 55 · 지능 30 · 감성 30',
      teaser: '한 사람과의 인연을 오래 쌓고, 그 사람의 마음을 읽는 힘을 키워 보세요.',
      path: '지역에서 만난 사람과 이야기 · 선물 → 호감도 (그 지역에 다녀온 뒤 2주 안에만 올라요)',
      desc: '누군가의 하루가 무너지지 않도록 밤마다 별을 세는 사람. 노아는 조용히 한 사람의 곁을 지키며 자기만의 별자리를 완성했습니다. 이름이 알려지지 않아도, 그 별은 지금도 그 사람 위에서 빛납니다.',
      /* v0.9.3 — 1년 뒤 후일담 편지 */
      epilogue: {
        title: '별을 세는 밤에',
        news: '지금은 호숫가의 작은 관측소에서 밤마다 별자리를 기록하며 지내요.',
        body: [
          '별이 유난히 많은 날이면, 제가 지켜 온 분이 오늘 잘 웃었는지 먼저 창밖을 살펴요.',
          '관측 일지에는 별의 이름보다 그 사람이 잘 잤는지 적어 두는 칸이 앞줄에 있어요.',
          '이름이 널리 알려지지 않아도 좋다고 생각했는데, 이렇게 편지를 쓰려니 조금 자랑하고 싶어집니다.',
          '긴 밤은 여전히 차갑지만, 제가 세는 별 하나가 누군가의 내일을 밝힌다고 믿어요.',
          '당신이 잠 못 드는 밤이 오면 창문을 열고 제가 센 별을 하나 찾아보세요.'
        ]
      }
    },
    {
      id: 'wanderer', title: '세계의 방랑자', sub: 'Noah, the Wanderer', rank: 'hidden',
      body: 'assets/world/path.jpg',
      art: 'assets/ending/wanderer.jpg',
      need: { outings: 20, stamina: 55, confidence: 55, festivals: 3 },
      hint: '지역 외출 20번 · 체력 55 · 자신감 55 · 축제 3회 참가',
      teaser: '지도 너머로 자주 나가 보고, 몸과 마음의 용기를 함께 길러 보세요.',
      path: '지도에서 지역 외출 20번 + 축제 3회 참가 (체육 · 검술로 체력과 자신감)',
      desc: '성문을 열고 나간 뒤로 노아의 이름은 길 위에서만 만날 수 있게 되었어요. 축제마다 다른 도시의 무대에 서고, 지도에 없는 길을 하나씩 자기 것으로 만들었습니다. 돌아올 곳은 언제나 발밑에 있었습니다.',
      epilogue: {
        title: '길 위의 편지',
        news: '지금은 지도에 없는 이름의 항구 도시에 머물며 다음 길을 찾고 있어요.',
        body: [
          '축제가 끝난 도시의 밤거리를 걷다 보면, 문득 우리 집 등불의 색이 떠오릅니다.',
          '지난 한 해 동안 세 도시를 더 돌았고, 이제는 낯선 말로 길을 묻는 것도 두렵지 않아요.',
          '지도에 없는 갈림길을 만날 때마다, 당신이 가르쳐 준 용기가 주머니 속에 남아 있음을 느껴요.',
          '돌아갈 곳이 있다는 건 뒤로 가라는 뜻이 아니라, 더 멀리 갈 수 있다는 뜻이더군요.',
          '다음 축제에서 제가 서는 무대에는 당신을 초대하고 싶으니, 맨 앞자리는 비워 둘게요.'
        ]
      }
    },
    {
      id: 'idol', title: '아이돌', sub: 'Noah, the Star', rank: 'regular',
      body: 'assets/outfit/wear_stage.jpg',
      art: 'assets/ending/idol.jpg',
      need: { charm: 65, social: 55, rep: 12 },
      hint: '매력 65 · 사교성 55 · 평판 12',
      teaser: '무대에 어울리는 매력과 사람들 사이의 사교성을 키워 보세요.',
      path: '무용 · 음악으로 매력, 카페 · 의상점 알바로 사교성, 알바 · 축제로 평판 12',
      desc: '무대 조명이 켜지면 노아의 이름을 부르는 목소리가 물결처럼 밀려왔어요. 노아는 화려함보다 관객 한 사람의 눈을 오래 보는 법을 배운 사람이 되었습니다.',
      epilogue: {
        title: '무대 아래에서 쓴 편지',
        news: '지금은 계절마다 전국을 도는 무대에 서고 있어요.',
        body: [
          '공연이 끝나고 조명이 꺼진 뒤, 저는 객석의 맨 끝자리를 늘 먼저 쳐다봅니다.',
          '큰 무대에 서는 날이 많아졌지만, 손끝이 차가워질 때 떠올리는 건 그때의 작은 연습실이에요.',
          '관객 한 사람의 눈을 오래 보는 법을 배웠다고 했지만, 사실은 당신이 저를 봐 주던 눈빛을 잊지 않으려는 거였어요.',
          '요즘은 새 노래를 쓰다가 창밖의 동네 길을 한 바퀴 걷고, 그러면 마음이 금방 차분해져요.',
          '다음 무대에서는 당신에게만 들려주는 한 곡을 마지막 순서에 넣어 볼게요.'
        ]
      }
    },
    {
      id: 'princess', title: '공주', sub: 'Noah, the Princess', rank: 'regular',
      body: 'assets/outfit/wear_dress.jpg',
      art: 'assets/ending/princess.jpg',
      need: { charm: 55, affection: 45, happiness: 52, rep: 8 },
      hint: '매력 55 · 친밀도 45 · 행복도 52 · 평판 8',
      teaser: '다정함과 매력, 그리고 마을에서 쌓이는 평판을 함께 키워 보세요.',
      path: '무용 · 음악 · 예절로 매력, 대화 · 선물로 친밀도, 알바 · 축제로 평판 8',
      desc: '사람들의 마음을 사로잡는 매력과 다정함으로, 노아는 왕궁의 문을 열었어요. 화려한 드레스보다 사람들을 웃게 하는 힘이 더 빛나는 사람이 되었습니다.',
      epilogue: {
        title: '왕궁의 창가에서',
        news: '지금은 왕궁의 작은 연회를 돌보며 지내요.',
        body: [
          '긴 드레스를 입는 일에는 이제 익숙해졌지만, 예절 수업 첫날 허리를 꼿꼿이 펴던 기억은 아직 생생해요.',
          '궁의 사람들이 제 말을 따르는 건 이름 때문이 아니라, 제가 먼저 웃어 주기 때문이더군요.',
          '화려한 홀에 있어도 가장 좋아하는 곳은 부엌 옆 작은 탁자라서, 거기 앉아 사람들 이야기를 듣습니다.',
          '가끔은 왕관보다 당신이 골라 준 머리핀이 더 마음에 든다고 생각해요.',
          '다음 계절 연회에는 당신을 모시고 싶으니, 초청장의 첫 줄은 제가 직접 쓰려고요.'
        ]
      }
    },
    {
      id: 'musician', title: '음악가', sub: 'Noah, the Musician', rank: 'regular',
      body: 'assets/face/joy.jpg',
      art: 'assets/ending/musician.jpg',
      need: { sense: 52, creativity: 45 },
      hint: '감성 52 · 창의력 45',
      teaser: '감성과 창의력이 함께 자라면 노래가 들립니다.',
      path: '음악 레슨으로 감성, 미술 · 요리로 창의력',
      desc: '감성과 창의력으로 자기만의 소리를 만들었어요. 작은 방에서 시작한 노래가 마을을 지나 왕궁의 홀까지 울려 퍼졌습니다.',
      epilogue: {
        title: '제 노래를 들어 주세요',
        news: '지금은 작은 음악당의 상주 연주자로 지내요.',
        body: [
          '새 악보를 펼칠 때마다 그때의 작은 방에서 흥얼거리던 음이 먼저 떠올라요.',
          '왕궁의 홀에서 연주하던 날, 박수가 쏟아질 때 저는 당신이 계신 쪽을 가장 먼저 찾았습니다.',
          '요즘은 제 노래를 누군가 따라 부르는 소리를 가끔 듣고, 그러면 하루가 통째로 좋아져요.',
          '가을에는 마을 광장에서 작은 연주회를 열 생각인데, 악기는 하나만 들고 가려고요.',
          '잠들기 어려운 밤에는 그 연주회에서 부를 곡을 조용히 따라 불러 보세요.'
        ]
      }
    },
    {
      id: 'mage', title: '마법사', sub: 'Noah, the Mage', rank: 'regular',
      body: 'assets/outfit/wear_robe.jpg',
      art: 'assets/ending/mage.jpg',
      need: { intel: 52, creativity: 30 },
      hint: '지능 52 · 창의력 30',
      teaser: '지능을 바탕으로 창의력을 함께 키우면 주문이 열립니다.',
      path: '학문으로 지능 30 → 마법 수업 (지능 30 열림) → 지능 · 창의력',
      desc: '별자리를 읽고 주문을 엮어 내는 손. 노아의 마법은 요란하지 않았지만, 아무도 풀지 못한 문제를 조용히 풀어 냈습니다. 학교의 종탑에는 노아가 남긴 주문이 아직 걸려 있어요.',
      epilogue: {
        title: '종탑에 남긴 주문',
        news: '지금은 학교 종탑의 작은 연구실에서 제자를 가르치며 지내요.',
        body: [
          '별자리를 읽는 눈은 더 밝아졌지만, 마법은 여전히 요란하지 않게 쓰려고 애쓰고 있어요.',
          '작년에 풀지 못했던 문제를 이제는 제자와 함께 풀다 보면, 설명하는 동안 제가 더 많이 배웁니다.',
          '종탑에 걸어 둔 주문은 아직 그대로라서, 바람이 불 때마다 아주 작게 종소리가 납니다.',
          '가끔 마법으로 차를 데우다가, 당신이 건네주던 따뜻한 찻잔이 그리워져요.',
          '다음에 새 비밀 주문을 하나 완성하면, 세상에서 제일 먼저 당신에게 보여 드릴게요.'
        ]
      }
    },
    {
      id: 'scholar', title: '학자', sub: 'Noah, the Scholar', rank: 'regular',
      body: 'assets/outfit/wear_school.jpg',
      art: 'assets/ending/scholar.jpg',
      need: { intel: 52, morality: 32 },
      hint: '지능 52 · 도덕성 32',
      teaser: '지능과 바른 마음을 함께 키워 보세요.',
      path: '학문 공부로 지능, 도서관 알바 · 학문으로 도덕성',
      desc: '노아의 서재에는 읽고 또 읽은 책이 층층이 쌓였어요. 노아는 아는 것을 자랑하지 않고 나누는 사람이 되었고, 그 태도가 오래 남는 이름이 되었습니다.',
      epilogue: {
        title: '서재의 창을 열고',
        news: '지금은 마을 도서관의 오래된 책을 정리하며 지내요.',
        body: [
          '서재의 책이 세 칸이나 늘었고, 요즘은 아이들에게 글을 가르치기도 해요.',
          '아는 것을 자랑하지 않는다는 약속은 아직 지키고 있고, 대신 모르는 건 솔직하게 묻습니다.',
          '오래된 책 사이에서 당신이 예전에 해 주던 말씀이 적힌 쪽지를 발견했어요.',
          '밤늦게까지 읽다가 창을 열면 마을의 불빛이 별처럼 보여서 한참 서 있게 됩니다.',
          '다음 학기에는 마을 사람들을 위한 작은 강좌를 열어 보려 하는데, 첫 번째 손님은 당신이면 좋겠어요.'
        ]
      }
    },
    {
      id: 'knight', title: '기사', sub: 'Noah, the Knight', rank: 'regular',
      body: 'assets/outfit/wear_cape.jpg',
      art: 'assets/ending/knight.jpg',
      need: { stamina: 52, confidence: 70 },
      hint: '체력 52 · 자신감 70',
      teaser: '체력과 자신감을 끝까지 밀어붙여 보세요.',
      path: '체육으로 체력 30 → 검술 훈련 (체력 30 열림) → 체력 · 자신감',
      desc: '검이 무거워도 끝까지 자세를 지킨 사람. 노아는 지키는 일이 무엇인지 몸으로 배웠습니다. 성문 앞에서 노아의 망토를 본 아이들은 저마다 자기가 지킬 것을 하나씩 찾았어요.',
      epilogue: {
        title: '성문을 지키는 밤에',
        news: '지금은 성문 경비대의 부대장으로 지내요.',
        body: [
          '요즘은 검을 들기 전에 먼저 숨을 고르는 습관이 생겼어요.',
          '성문 앞에서 만난 아이들이 제 망토를 따라 두르고 장난치는 걸 보면, 지키는 일을 다시 배웁니다.',
          '작년 겨울 눈보라 속에서는 행상들의 수레를 무사히 성 안으로 들여보냈고, 그날 처음으로 제 검을 믿었습니다.',
          '훈련이 힘든 날에도 당신이 해 주던 칭찬 한마디를 떠올리면 등이 곧게 펴져요.',
          '다음 휴일에는 성문 밖 언덕에 올라가 함께 해가 지는 걸 보고 싶어요.'
        ]
      }
    },
    {
      id: 'artist', title: '화가', sub: 'Noah, the Painter', rank: 'regular',
      body: 'assets/card/art.jpg',
      art: 'assets/ending/artist.jpg',
      need: { creativity: 42, sense: 42 },
      hint: '창의력 42 · 감성 42',
      teaser: '창의력과 감성, 두 손을 함께 써 보세요.',
      path: '미술 교실로 창의력과 감성',
      desc: '이젤 앞에 앉으면 시간이 노아를 잊어버렸어요. 노아가 그린 계절은 전시장보다 사람들의 방 벽에서 더 많이 발견되었습니다.',
      epilogue: {
        title: '벽에 걸린 계절',
        news: '지금은 마을 곳곳의 벽화를 그리며 지내요.',
        body: [
          '전시장보다 사람들의 방 벽에 제 그림이 더 많이 걸린다는 소식을 들었어요.',
          '요즘은 이젤 앞에 앉으면 밥 먹는 것까지 잊어버려서 스스로를 자주 나무랍니다.',
          '지난달에는 어느 빵집 벽에 봄 들판을 그렸는데, 주인 아주머니가 매일 그 앞에서 사진을 찍으세요.',
          '물감 묻은 손으로 편지를 쓰다 보니 종이에 노란 점이 하나 찍혔으니, 미워하지 말아 주세요.',
          '당신의 방에도 계절 하나를 그려 드리고 싶어요.',
          '당신은 어떤 계절을 가장 좋아하세요?'
        ]
      }
    },
    {
      id: 'chef', title: '요리사', sub: 'Noah, the Chef', rank: 'regular',
      body: 'assets/card/cook.jpg',
      art: 'assets/ending/chef.jpg',
      need: { creativity: 45, social: 45, stamina: 36 },
      hint: '창의력 45 · 사교성 45 · 체력 36',
      teaser: '창의력과 사교성, 그리고 든든한 체력을 함께 키워 보세요.',
      path: '요리 교실로 창의력 · 사교성, 체육으로 체력',
      desc: '노아의 부엌은 늘 따뜻했어요. 남은 재료로도 누군가를 웃게 만드는 솜씨가 노아에게는 있었습니다. 단골들은 노아의 이름보다 그 집의 냄새를 먼저 기억합니다.',
      epilogue: {
        title: '부엌에서 보낸 편지',
        news: '지금은 광장 옆 작은 식당의 주방장으로 지내요.',
        body: [
          '아침 일찍 시장에 가서 오늘 가장 좋은 채소를 고르는 게 제 하루의 시작이에요.',
          '단골들이 제 이름보다 식당 냄새를 먼저 기억한다고 해서 조금 웃었어요.',
          '지난주에는 남은 재료로 스튜를 끓였는데, 그게 그날의 제일 인기 메뉴가 됐어요.',
          '가마솥 앞에 서면 땀이 나지만, 빈 접시를 돌려받을 때면 다 괜찮아집니다.',
          '다음에 오시면 편한 옷차림으로 오세요.',
          '제가 제일 아끼는 메뉴를 대접할게요.'
        ]
      }
    },
    {
      id: 'diplomat', title: '왕실 외교관', sub: 'Noah, the Envoy', rank: 'regular',
      body: 'assets/outfit/wear_hanbok.jpg',
      art: 'assets/ending/diplomat.jpg',
      need: { social: 62, morality: 43, rep: 14 },
      hint: '사교성 62 · 도덕성 43 · 평판 14',
      teaser: '사교성과 도덕성, 평판을 고루 높여 보세요.',
      path: '카페 알바 · 외출로 사교성, 예절 수업 (감성 15 열림)으로 도덕성, 축제로 평판 14',
      desc: '서로 다른 두 나라가 노아의 말 한마디로 같은 탁자에 앉았습니다. 노아는 목소리를 높이는 대신 상대의 언어를 먼저 배우는 사람이 되었어요. 왕궁의 가장 조용한 방에 노아의 이름이 남아 있습니다.',
      epilogue: {
        title: '두 나라의 탁자에서',
        news: '지금은 왕궁의 작은 회의실에서 두 나라의 편지를 오가며 지내요.',
        body: [
          '서로 말이 통하지 않던 두 나라가 같은 탁자에 앉기까지 생각보다 오랜 시간이 걸렸어요.',
          '요즘은 회의 전에 상대 나라의 차를 먼저 마셔 보는 게 저만의 습관이에요.',
          '목소리를 높이지 않아도 마음이 전해지는 순간이 있다는 걸 이제는 믿어요.',
          '궁의 가장 조용한 방에서 편지를 쓰면, 마을 사람들과 수다 떨던 시간이 그리워집니다.',
          '다음 봄에는 두 나라가 함께 여는 장터에서 제가 맡은 통역 자리가 비어 있어요.',
          '그 자리에 당신이 앉아 주시면 좋겠어요.'
        ]
      }
    },
    {
      id: 'merchant', title: '대상인', sub: 'Noah, the Merchant', rank: 'regular',
      body: 'assets/card/scene_wave.jpg',
      art: 'assets/ending/merchant.jpg',
      need: { social: 60, rep: 10 },
      hint: '사교성 60 · 평판 10',
      teaser: '사교성을 키우고 평판을 쌓으면 수레가 굴러갑니다.',
      path: '카페 알바로 사교성, 알바 · 축제로 평판 10',
      desc: '수레 하나로 시작한 노아의 가게가 이제는 세 도시에 이름을 걸었어요. 노아가 값을 매길 때 늘 먼저 묻는 것은 “이게 이 사람에게 필요한 물건인가”였습니다.',
      epilogue: {
        title: '세 도시의 수레',
        news: '지금은 세 도시를 오가며 가게를 돌보고 있어요.',
        body: [
          '수레 한 대로 시작했는데, 이제는 저를 따라다니는 점원들이 생겼어요.',
          '물건 값을 정할 때마다 이게 이 사람에게 정말 필요한 물건인지 먼저 묻는 버릇은 아직도 그대로예요.',
          '지난달에는 비 오는 산길에서 수레바퀴가 빠져 고생했는데, 지나가던 상인들이 함께 들어 올려 줬어요.',
          '장부를 정리하다 보면 숫자보다 사람 이름이 더 많이 적혀 있는 걸 발견해요.',
          '다음에 새 도시에 가게를 열면, 첫 손님 자리는 당신께 남겨 둘게요.'
        ]
      }
    },
    {
      id: 'healer', title: '치유사', sub: 'Noah, the Healer', rank: 'regular',
      body: 'assets/face/shy.jpg',
      art: 'assets/ending/healer.jpg',
      need: { morality: 50, affection: 50 },
      hint: '도덕성 50 · 친밀도 50',
      teaser: '도덕성과 노아와의 친밀도를 함께 키워 보세요.',
      path: '예절 수업 (감성 15 열림) → 도덕성, 대화 · 선물 → 친밀도',
      desc: '낫게 하는 방법이 약에만 있는 건 아니라는 걸 노아는 일찍 알았어요. 아픈 사람 옆에 앉아 이야기를 들어 주는 시간이 노아의 가장 좋은 처방이었습니다.',
      epilogue: {
        title: '약보다 먼저 드는 말',
        news: '지금은 마을 외곽의 작은 진료소에서 지내요.',
        body: [
          '아침마다 진료소 문을 열면 어제보다 조금 나아진 얼굴로 찾아오는 분들이 있어요.',
          '낫게 하는 방법이 약에만 있지는 않다는 걸 요즘 더 자주 느낍니다.',
          '아픈 사람 옆에 앉아 이야기를 들어 주는 시간이 제일 중요한 처방이라는 생각은 변하지 않았어요.',
          '가끔은 저도 지쳐서 당신이 해 준 위로가 그리울 때가 있어요.',
          '다음에 감기라도 걸리면 꼭 오세요.',
          '약보다 따뜻한 이야기를 먼저 준비해 둘게요.'
        ]
      }
    },
    {
      id: 'florist', title: '플로리스트', sub: 'Noah, the Florist', rank: 'regular',
      body: 'assets/card/flower.jpg',
      art: 'assets/ending/florist.jpg',
      need: { sense: 45, charm: 45 },
      hint: '감성 45 · 매력 45',
      teaser: '감성과 매력을 함께 키워 보세요.',
      path: '꽃집 알바 · 음악 레슨으로 감성과 매력',
      desc: '계절마다 다른 꽃을 골라 누군가의 하루에 놓아 주는 사람. 노아의 가게 앞에는 이름을 모르는 꽃이 늘 한 다발씩 피어 있었어요. 그건 노아가 아무도 오지 않는 날에도 준비해 둔 꽃이었습니다.',
      epilogue: {
        title: '꽃 한 다발을 놓고',
        news: '지금은 시장 골목의 작은 꽃집을 혼자 꾸려 가고 있어요.',
        body: [
          '이름을 모르는 꽃이라도 계절에 맞게 한 다발 챙겨 놓는 습관은 그대로예요.',
          '누군가의 하루에 꽃을 놓아 주는 일에는 생각보다 큰 용기가 필요하다는 것을 배웠어요.',
          '얼마 전에는 슬픈 얼굴로 온 손님에게 말을 걸지 않고 노란 꽃 한 송이를 건넸어요.',
          '가게 앞에 꽃이 피어 있으면 길 가던 사람들이 한 번씩 걸음을 멈춰요.',
          '당신의 창가에 놓을 꽃을 골라 두었어요.',
          '봄이 오면 기어이 들고 갈게요.'
        ]
      }
    },
    {
      id: 'ordinary', title: '평범하지만 행복한 삶', sub: 'Noah, the Happy Ordinary', rank: 'regular',
      body: 'assets/face/laugh.jpg',
      art: 'assets/ending/ordinary.jpg',
      need: {},
      hint: '언제나 고를 수 있는 결말',
      teaser: '언제나 고를 수 있는 결말입니다. 특별한 조건이 없습니다.',
      path: '조건 없이 언제나',
      desc: '눈부신 이름은 없어도, 매일 아침 웃으며 눈을 뜨는 삶. 노아는 자기 곁의 사람들과 함께 평범한 하루를 오래오래 쌓아 갔습니다.',
      epilogue: {
        title: '매일 아침의 편지',
        news: '지금은 마을 끝자락의 작은 집에서 지내요.',
        body: [
          '눈부신 소식은 없지만, 오늘 아침에도 따뜻한 물로 세수하고 웃으며 하루를 열었어요.',
          '밥상에 앉아 어제 있었던 일을 혼잣말처럼 이야기하다 보면, 하루가 참 길고도 짧다는 생각이 들어요.',
          '가끔 길에서 저를 알아보고 인사해 주는 이웃이 생겼는데, 그거면 충분하다고 생각해요.',
          '그 시절에 칭찬해 주시던 말씀들은 지금도 제 마음을 조용히 지켜 줍니다.',
          '특별하지 않은 날이 이어지는 것, 그게 사실은 가장 어려운 소원이었다는 걸 이제서야 알았어요.'
        ]
      },
      variant: {
        intel: '서재의 책이 한 칸씩 늘어난 3년이었어요. 노아는 조용히 배우는 삶을 골랐고, 그 조용함이 노아를 지켜 주었습니다.',
        arts: '작은 방에서 시작한 취미는 끝내 노아만의 것이 되었어요. 무대에 서지 않아도 노아의 노래는 집 안을 채웠습니다.',
        social: '노아는 사람들 사이에서 웃는 법을 배웠어요. 이름을 남기진 않아도, 노아를 기억하는 이웃이 여럿 있습니다.'
      }
    }
  ];
  var ENDINGS = {};
  ENDING_LIST.forEach(function (e) { ENDINGS[e.id] = e; });

  /* ---------- v0.9.0 업적·도전과제 (34종) ----------
     기존 플레이 동작(일정·교감·외출·던전·축제·대회·졸업·꾸미기·BGM)에만 연결한다.
     target은 진행도 기준값, metric은 game.js의 achievementValue가 읽는 계산 이름이다.
     보상은 밸런스를 건드리지 않도록 칭호(title)만 준다 — 골드·능력치 변화 없음. */
  var ACH_CATS = [
    { id: 'life', name: '일정·생활', sub: '한 주 한 주 쌓이는 생활' },
    { id: 'growth', name: '성장·교감', sub: '노아와 나눈 시간과 재능' },
    { id: 'bond', name: '인연·모험', sub: '사람들과 유적 너머' },
    { id: 'stage', name: '축제·대회', sub: '무대 위의 노아' },
    { id: 'record', name: '엔딩·수집', sub: '남겨 둔 기록과 추억' }
  ];
  var ACHIEVEMENTS = [
    /* 일정·생활 (7) */
    { id: 'first_turn', cat: 'life', icon: '🌱', name: '첫걸음', desc: '첫 일정을 실행했어요', target: 1, unit: '회', metric: 'turns' },
    { id: 'plan_runs', cat: 'life', icon: '🗓️', name: '한 달 한 번에', desc: '한 달 4주 일괄 실행을 끝까지 마쳤어요', target: 1, unit: '회', metric: 'planRuns' },
    { id: 'edu_first', cat: 'life', icon: '📚', name: '배움의 시작', desc: '첫 교육을 마쳤어요', target: 1, unit: '회', metric: 'edu' },
    { id: 'edu_30', cat: 'life', icon: '🎓', name: '부지런한 학생', desc: '교육을 30회 이수했어요', target: 30, unit: '회', metric: 'edu', title: '부지런한 학생' },
    { id: 'job_first', cat: 'life', icon: '☕', name: '첫 아르바이트', desc: '첫 아르바이트를 마쳤어요', target: 1, unit: '회', metric: 'job' },
    { id: 'job_20', cat: 'life', icon: '💪', name: '일손 베테랑', desc: '아르바이트를 20회 마쳤어요', target: 20, unit: '회', metric: 'job', title: '성실한 일꾼' },
    { id: 'month_first', cat: 'life', icon: '🧾', name: '첫 월말 결산', desc: '첫 월말 결산을 맞았어요', target: 1, unit: '회', metric: 'months' },

    /* 성장·교감 (9) */
    { id: 'stat_30', cat: 'growth', icon: '✨', name: '첫 재능', desc: '성장 능력치 하나가 30에 닿았어요', target: 30, unit: '', metric: 'maxGrowth' },
    { id: 'stat_60', cat: 'growth', icon: '🌟', name: '빛나는 재능', desc: '성장 능력치 하나가 60에 닿았어요', target: 60, unit: '', metric: 'maxGrowth', title: '빛나는 재능' },
    { id: 'stat_80', cat: 'growth', icon: '👑', name: '최고의 반짝임', desc: '성장 능력치 하나가 80에 닿았어요', target: 80, unit: '', metric: 'maxGrowth', title: '반짝이는 별' },
    { id: 'all_stats_30', cat: 'growth', icon: '🎯', name: '고루고루', desc: '성장 능력치 8종을 모두 30 이상으로 키웠어요', target: 8, unit: '종', metric: 'growth30', title: '팔방미녀' },
    { id: 'pet_first', cat: 'growth', icon: '💗', name: '쓰담쓰담', desc: '노아를 한 번 쓰다듬어 주었어요', target: 1, unit: '회', metric: 'pets' },
    { id: 'care_talk_first', cat: 'growth', icon: '💬', name: '첫 대화', desc: '노아와 대화를 나눴어요', target: 1, unit: '회', metric: 'careTalk' },
    { id: 'care_praise_10', cat: 'growth', icon: '👏', name: '칭찬 요정', desc: '노아를 10번 칭찬했어요', target: 10, unit: '회', metric: 'carePraise' },
    { id: 'care_counsel_first', cat: 'growth', icon: '🍵', name: '마음 상담', desc: '노아와 처음으로 상담했어요', target: 1, unit: '회', metric: 'careCounsel' },
    { id: 'care_gift_5', cat: 'growth', icon: '🎁', name: '선물의 마음', desc: '노아에게 선물을 5번 건넸어요', target: 5, unit: '회', metric: 'careGift' },

    /* 인연·모험 (6) */
    { id: 'bonds_3', cat: 'bond', icon: '🤝', name: '첫 인연들', desc: '마을에서 3명을 만났어요', target: 3, unit: '명', metric: 'met' },
    { id: 'bonds_all', cat: 'bond', icon: '🌈', name: '마을의 인기인', desc: '마을 사람 9명을 모두 만났어요', target: 9, unit: '명', metric: 'met', title: '마을의 인기인' },
    { id: 'dungeon_enter', cat: 'bond', icon: '🕯️', name: '유적 입구', desc: '잊혀진 지하 유적에 첫 발을 들여놓았어요', target: 1, unit: '회', metric: 'dungeonRuns' },
    { id: 'ruin_clear', cat: 'bond', icon: '🗝️', name: '유적 정복', desc: '잊혀진 지하 유적 3층을 정복했어요', target: 1, unit: '회', metric: 'dungeonClears', title: '유적 탐험가' },
    { id: 'ruin_deep', cat: 'bond', icon: '🕳️', name: '심층의 문', desc: '유적 심층(4층)까지 내려갔어요', target: 4, unit: '층', metric: 'dungeonFloor' },
    { id: 'ruin_guardian', cat: 'bond', icon: '⭐', name: '별빛 수호자 격파', desc: '유적 5층 고대 수호자를 이겼어요', target: 1, unit: '회', metric: 'deepClears', title: '별빛 탐험가' },

    /* 축제·대회 (4) */
    { id: 'festival_first', cat: 'stage', icon: '🎪', name: '축제 데뷔', desc: '축제에 처음 참가했어요', target: 1, unit: '회', metric: 'festivalCount' },
    { id: 'festival_s', cat: 'stage', icon: '🎆', name: '축제 S등급', desc: '축제에서 S등급을 받았어요', target: 1, unit: '회', metric: 'festivalS', title: '무대의 별' },
    { id: 'tour_first', cat: 'stage', icon: '🎭', name: '전국 무대', desc: '전국 대회에 참가해 입상했어요', target: 1, unit: '회', metric: 'tournamentCount' },
    { id: 'tour_win', cat: 'stage', icon: '🥇', name: '전국 챔피언', desc: '전국 대회에서 1위를 차지했어요', target: 1, unit: '회', metric: 'tournamentWins', title: '전국 대회 챔피언' },

    /* 엔딩·수집 (8) */
    { id: 'ending_first', cat: 'record', icon: '🎀', name: '첫 졸업', desc: '첫 결말을 남겼어요', target: 1, unit: '종', metric: 'endingCount', title: '졸업생' },
    { id: 'ending_5', cat: 'record', icon: '🗺️', name: '다섯 갈래 길', desc: '결말을 5종 모았어요 (도감 5 / 15)', target: 5, unit: '종', metric: 'endingCount' },
    { id: 'ending_15', cat: 'record', icon: '🏆', name: '모든 결말', desc: '결말 15종을 모두 모았어요 (도감 100%)', target: 15, unit: '종', metric: 'endingCount', title: '노아의 전설' },
    { id: 'ending_hidden', cat: 'record', icon: '🌠', name: '숨겨진 결말', desc: '숨겨진 결말을 1종 해금했어요', target: 1, unit: '종', metric: 'endingHidden' },
    { id: 'loop_2', cat: 'record', icon: '🔄', name: '두 번째 3년', desc: '계승으로 2회차를 시작했어요', target: 2, unit: '회차', metric: 'loop', title: '이어진 인연' },
    { id: 'furn_4', cat: 'record', icon: '🛋️', name: '아늑한 방', desc: '방 가구를 4칸 모두 배치했어요', target: 4, unit: '칸', metric: 'furniture', title: '방 꾸미기 달인' },
    { id: 'bgm_listen', cat: 'record', icon: '🎵', name: '음악 감상', desc: '설정에서 배경음악을 미리 들어 봤어요', target: 1, unit: '회', metric: 'bgmPreview' },
    { id: 'album_10', cat: 'record', icon: '📸', name: '추억 수집가', desc: '추억 앨범에 기억을 10장 모았어요', target: 10, unit: '장', metric: 'album' }
  ];
  var ACH_MAP = {};
  ACHIEVEMENTS.forEach(function (a) { ACH_MAP[a.id] = a; });
  var ACH_TITLES = ACHIEVEMENTS.filter(function (a) { return !!a.title; });

  var GRADE_COMMENT = {
    S: '완벽에 가까운 한 달이었어요. 노아의 눈빛이 달라졌습니다.',
    A: '아주 알찬 한 달이었어요. 스스로도 뿌듯해 보여요.',
    B: '무난하게 잘 지나갔어요. 조금만 더 밀어붙여 볼까요?',
    C: '조금 아쉬운 한 달이었어요. 다음 달은 다르게 해 봐요.',
    D: '거의 쉬기만 한 달이었어요. 노아가 조금 심심해 보입니다.'
  };

  /* =========================================================
     v0.9.4 — 노아의 한 줄 일기 (성장 기록장)
     한 주를 실행할 때마다 그 활동·성공/실패·컨디션·계절에 맞는 1인칭 한 줄 일기를 남긴다.
     문장은 [계절 도입부] + [활동 본문(성공/실패/자동휴식)] + [컨디션 꼬리(피곤·긴장·행복)] 조합으로
     만들고, 같은 활동·같은 조건에서도 써 본 횟수만큼 문장을 돌려 써서 겹치지 않게 한다.
     ========================================================= */
  var DIARY = {
    max: 144,
    moods: {
      happy:   { emoji: '🥰', label: '행복한' },
      proud:   { emoji: '😊', label: '뿌듯한' },
      excited: { emoji: '🤩', label: '신난' },
      calm:    { emoji: '🙂', label: '차분한' },
      relief:  { emoji: '😌', label: '편안한' },
      brave:   { emoji: '😤', label: '씩씩한' },
      tired:   { emoji: '😪', label: '피곤한' },
      tense:   { emoji: '😣', label: '예민한' },
      down:    { emoji: '😔', label: '시무룩한' },
      sleepy:  { emoji: '😴', label: '녹초가 된' }
    },
    opens: {
      '봄': ['봄바람이 살랑이는 날, ', '꽃향기가 스치는 봄날, ', '볕이 따뜻해진 봄날, ', '봄꽃이 피어난 날, '],
      '여름': ['햇살이 눈부신 여름날, ', '매미가 노래하는 한여름, ', '뜨거운 볕이 내리쬐는 날, ', '저녁 바람이 시원한 여름날, '],
      '가을': ['하늘이 높아진 가을날, ', '낙엽이 바스락거리는 가을날, ', '선선한 바람이 부는 날, ', '가을 햇볕이 좋은 날, '],
      '겨울': ['창에 겨울 바람이 부는 날, ', '눈 소식이 들리는 겨울날, ', '손끝이 시린 추운 날, ', '따뜻한 차가 생각나는 겨울날, ']
    },
    tails: {
      tired: [
        '몸이 무겁고 피곤해요. 오늘은 일찍 자야겠어요.',
        '어깨가 뻐근해요. 푹 쉬고 싶어요.',
        '피곤이 확 몰려왔어요. 기운을 좀 내야겠어요.',
        '눈꺼풀이 천근만근이에요. 내일은 좀 쉬어야겠어요.',
        '체력이 딸려요. 따뜻한 차 한 잔 마시고 싶어요.'
      ],
      tense: [
        '가슴이 답답해요. 마음을 가라앉혀야겠어요.',
        '머릿속이 복잡해요. 잠깐 숨을 고르고 싶어요.',
        '긴장이 잘 가시지 않아요. 푹 쉬어야 할 것 같아요.',
        '스트레스가 쌓였어요. 좋아하는 걸로 기분을 풀어야겠어요.',
        '생각이 많아졌어요. 오늘은 일찍 마음의 짐을 내려놓을래요.'
      ],
      happy: [
        '기분이 몽글몽글해요. 이런 날이 계속되면 좋겠어요!',
        '입가에 미소가 떠나지 않아요. 오늘 정말 좋은 날이에요!',
        '하루가 반짝반짝 빛나요. 내일도 기대돼요!',
        '마음이 따뜻해지는 하루예요. 스스로가 자랑스러워요!',
        '행복이란 이런 거구나 싶어요. 콧노래가 절로 나와요!'
      ]
    },
    actions: {
      study: {
        ok: [
          '책상에 앉아 학문 공부를 했어요. 책 속 문장이 머리에 쏙쏙 들어왔어요.',
          '오늘은 학문 공부에 푹 빠졌어요. 어려운 문제를 풀어내서 뿌듯해요.',
          '도서관 구석에서 학문 공부를 했어요. 아는 것이 하나 늘어나는 기분이 좋아요.',
          '학문 공부를 하고 나니 머리가 맑아졌어요. 내일도 이어서 해 보고 싶어요.'
        ],
        fail: [
          '학문 공부를 하다가 자꾸 딴생각이 났어요. 오늘은 집중이 잘 안 됐어요.',
          '책을 펼쳤는데 글자가 눈에 잘 안 들어왔어요. 조금 아쉬운 날이에요.'
        ]
      },
      music: {
        ok: [
          '기타를 메고 음악 레슨을 받았어요. 손끝에서 예쁜 소리가 났어요.',
          '오늘은 음악 레슨에서 새 곡을 배웠어요. 흥이 절로 났어요.',
          '노래를 부르며 음악을 연습했어요. 마음이 환해지는 소리였어요.',
          '음을 하나하나 맞춰 가며 음악 레슨을 마쳤어요. 귀가 즐거워요.'
        ],
        fail: [
          '음악 레슨에서 박자를 자꾸 놓쳤어요. 조금 아쉬웠어요.',
          '새 곡이 손에 잘 안 익었어요. 내일 다시 연습해 봐야겠어요.'
        ]
      },
      art: {
        ok: [
          '이젤 앞에서 미술 교실을 다녀왔어요. 색이 하나씩 살아났어요.',
          '오늘은 미술 교실에서 그림을 그렸어요. 손이 저절로 움직였어요.',
          '물감을 섞어 새 색을 만들었어요. 그림이 마음에 들어요.',
          '스케치를 차분히 이어 갔어요. 미술 시간이 쏜살같이 지나갔어요.'
        ],
        fail: [
          '그림이 생각처럼 그려지지 않았어요. 붓이 자꾸 미끄러졌어요.',
          '미술 교실에서 손이 굳어 버렸어요. 다음에는 더 천천히 그려야겠어요.'
        ]
      },
      sport: {
        ok: [
          '몸을 신나게 움직이며 체육 활동을 했어요. 땀을 흘리니 시원해요.',
          '오늘은 체육 시간에 힘껏 달렸어요. 바람을 가르는 기분이 좋아요.',
          '몸을 스트레칭하고 달리기로 하루를 시작했어요. 몸이 가뿐해요.',
          '체육 활동을 마치고 나니 자신감이 샘솟아요.'
        ],
        fail: [
          '체육 활동 중에 조금 지치고 말았어요. 오늘은 컨디션이 아쉬웠어요.',
          '달리다가 호흡이 흐트러졌어요. 다음엔 페이스를 조절해 봐야겠어요.'
        ]
      },
      dance: {
        ok: [
          '거울 앞에서 무용 교실을 다녀왔어요. 발끝이 점점 가벼워져요.',
          '오늘은 무용 연습에서 새 동작을 익혔어요. 몸이 음악에 맞춰 움직였어요.',
          '회전 동작을 멋지게 해냈어요. 거울 속 내 모습이 반짝여요.',
          '무용 선생님이 리듬감이 좋아졌다고 해 주셨어요. 기분이 좋아요.'
        ],
        fail: [
          '무용 동작이 자꾸 꼬였어요. 발이 간지러울 정도로 어려웠어요.',
          '거울 속 발과 발이 따로 놀았어요. 내일은 더 잘할 수 있을 거예요.'
        ]
      },
      cook: {
        ok: [
          '요리 교실에서 반죽을 주물럭이며 빵을 만들었어요. 냄새가 끝내줘요.',
          '오늘은 요리 교실에서 국을 끓였어요. 간이 딱 맞아서 기뻐요.',
          '밀가루를 뒤집어쓰고도 요리를 완성했어요. 맛있게 먹었어요!',
          '요리 교실에서 새 레시피를 배웠어요. 집에서도 해 먹고 싶어요.'
        ],
        fail: [
          '요리를 하다가 간을 세게 해 버렸어요. 물을 조금 부어야겠어요.',
          '반죽이 자꾸 손에 달라붙었어요. 오늘은 주방이 나와 안 맞나 봐요.'
        ]
      },
      etiquette: {
        ok: [
          '예절 수업에서 인사와 말투를 배웠어요. 자세가 한결 바르게 느껴져요.',
          '오늘은 예절 수업을 듣고 앉는 법을 연습했어요. 어른스러워진 기분이에요.',
          '예절 수업에서 자리 지키는 법을 배웠어요. 마음가짐이 단정해졌어요.',
          '예절 수업에서 웃으며 인사하는 법을 익혔어요. 선생님이 고개를 끄덕여 주셨어요.'
        ],
        fail: [
          '예절 수업에서 자세가 자꾸 흐트러졌어요. 조금 부끄러웠어요.',
          '배운 인사를 깜빡했어요. 다음에는 또박또박 해 봐야겠어요.'
        ]
      },
      magic: {
        ok: [
          '주문을 외우며 마법 수업을 들었어요. 별자리가 반짝하고 빛났어요.',
          '오늘은 마법 수업에서 새 주문을 익혔어요. 손끝에 작은 불꽃이 피었어요!',
          '마법서를 따라 주문을 완성했어요. 신기해서 두 번이나 해 봤어요.',
          '별자리 지식을 배웠어요. 마법의 세계가 조금 더 가까워졌어요.'
        ],
        fail: [
          '주문이 자꾸 꼬여서 연기만 났어요. 오늘은 마법이 잘 안 통하나 봐요.',
          '마법 수업에서 집중이 흐트러졌어요. 주문을 다시 외워야겠어요.'
        ]
      },
      sword: {
        ok: [
          '목검을 휘두르며 검술 훈련을 했어요. 팔이 뻐근하지만 시원해요.',
          '오늘은 검술 자세를 잡는 데 집중했어요. 검이 손에 딱 맞게 느껴졌어요.',
          '검술 훈련을 마치고 나니 등이 곧게 펴졌어요. 자신감이 올라요.',
          '스승님과 겨눈 검술 연습이 재미있었어요. 한 걸음 앞으로 나아간 기분이에요.'
        ],
        fail: [
          '검술 목검이 자꾸 손에서 미끄러졌어요. 기본 자세부터 다시 잡아야겠어요.',
          '스승님이 팔꿈치가 굽었다고 짚어 주셨어요. 내일은 더 신경 써야지.'
        ]
      },
      cafe: {
        ok: [
          '카페 알바에서 커피 향을 가득 맡았어요. 손님도 웃으며 가셨어요.',
          '오늘은 카페 알바에서 컵을 반짝반짝 닦았어요. 사장님이 고맙다고 했어요.',
          '커피를 예쁘게 내려서 손님께 드렸어요. 머그잔이 따뜻했어요.',
          '카페 알바가 바빴지만 손님들 얼굴이 좋아하셔서 뿌듯했어요.'
        ],
        fail: [
          '카페 알바에서 주문을 한 번 잘못 받았어요. 얼른 사과드리고 다시 만들었어요.',
          '바쁜 틈에 컵을 쏟을 뻔했어요. 정신을 바짝 차려야겠어요.'
        ]
      },
      flower: {
        ok: [
          '꽃집 알바에서 다발을 예쁘게 묶었어요. 꽃향기가 하루 종일 따라다녀요.',
          '오늘은 꽃집에서 꽃을 손질했어요. 포장지를 고르는 게 제일 즐거워요.',
          '손님이 고른 꽃 다발을 완성했어요. 꽃을 보니 마음이 부드러워져요.',
          '꽃집 진열대를 봄처럼 화사하게 꾸몄어요. 지나가는 사람들이 돌아봤어요.'
        ],
        fail: [
          '꽃집 알바에서 가시에 손을 살짝 찔렸어요. 그래도 꽃은 예뻤어요.',
          '꽃 묶음이 생각보다 자꾸 풀렸어요. 손이 조금 서툴렀나 봐요.'
        ]
      },
      library: {
        ok: [
          '도서관 알바에서 책을 제자리에 꽂았어요. 서가 냄새가 좋아요.',
          '오늘은 도서관에서 조용히 서가를 닦았어요. 마음이 차분해졌어요.',
          '책 사이에 끼인 종이를 찾아 주었어요. 누군가 기뻐했으면 좋겠어요.',
          '도서관에서 새로 들어온 책을 정리했어요. 제목이 다 궁금해요.'
        ],
        fail: [
          '도서관 알바에서 책을 잘못 꽂아 한참을 다시 찾았어요.',
          '조용한 도서관에서 졸음이 몰려왔어요. 눈을 비비며 버텼어요.'
        ]
      },
      restaurant: {
        ok: [
          '식당 도우미로 바쁘게 뛰어다녔어요. 상을 나르다 보니 몸이 뜨거워요.',
          '오늘은 식당 주방에서 야채 손질을 도왔어요. 사장님이 칭찬해 주셨어요.',
          '점심시간 식당이 꽉 찼지만 재빠르게 접시를 날랐어요.',
          '식당 도우미로 손님들을 반갑게 맞았어요. 팁이라도 받은 기분이에요.'
        ],
        fail: [
          '식당에서 접시를 하나 놓칠 뻔했어요. 아슬아슬했어요.',
          '주문이 밀려서 자꾸 헷갈렸어요. 오늘은 좀 정신없었어요.'
        ]
      },
      boutique: {
        ok: [
          '의상점에서 손님께 어울리는 옷을 골라 드렸어요. 거울 앞에서 활짝 웃으셨어요.',
          '오늘은 의상점 진열을 예쁘게 바꿨어요. 리본을 달고 뿌듯해요.',
          '손님이 내가 고른 옷을 사 갔어요. 기분이 좋아졌어요.',
          '의상점 옷장을 정리하며 옷 매치는 이렇게 하는구나 배웠어요.'
        ],
        fail: [
          '의상점에서 옷 색이 생각과 달라 손님께 다시 여쭤봤어요.',
          '옷걸이가 자꾸 엉켜서 정리가 늦어졌어요. 조금 아쉬웠어요.'
        ]
      },
      farm: {
        ok: [
          '농장 일손을 도우며 흙을 만졌어요. 손에 흙 냄새가 남았어요.',
          '오늘은 농장에서 작물을 옮겼어요. 허리는 아프지만 뿌듯해요.',
          '농장에 물을 주고 잡초를 뽑았어요. 초록빛이 눈에 가득해요.',
          '농장 일손을 마치고 보니 해가 뉘엿뉘엿 넘어가고 있었어요.'
        ],
        fail: [
          '농장에서 무거운 상자를 들다 힘이 부쳤어요. 잠깐 앉아 쉬었어요.',
          '농장 흙이 질어서 자꾸 발이 빠졌어요. 오늘은 일이 더뎠어요.'
        ]
      },
      magicshop: {
        ok: [
          '마법 상점에서 약병을 분류했어요. 보랏빛 약이 반짝거려요.',
          '오늘은 마법 상점 손님께 약 효과를 설명해 드렸어요. 신기해하셨어요.',
          '약병 라벨을 정리하며 새로운 재료를 알게 됐어요.',
          '마법 상점 계산대 뒤에서 하루를 보냈어요. 향긋한 약초 냄새가 좋아요.'
        ],
        fail: [
          '마법 상점에서 약병 이름이 헷갈려 한참을 다시 봤어요.',
          '손님 질문에 대답을 못 해 당황했어요. 더 공부해야겠어요.'
        ]
      },
      palace: {
        ok: [
          '왕궁 보조로 궁정의 잔심부름을 했어요. 복도가 정말 넓었어요.',
          '오늘은 왕궁에서 편지를 나르며 예쁜 정원을 지나갔어요.',
          '왕궁 사람들이 나를 알아보고 웃어 주었어요. 단정한 걸음이 절로 났어요.',
          '왕궁 보조 일을 마치고 붉은 융단 위를 걸었어요. 등이 펴지는 기분이에요.'
        ],
        fail: [
          '왕궁 복도에서 길을 헤매다 늦었어요. 겨우 찾아가서 한숨 돌렸어요.',
          '왕궁 일을 하다가 접시 하나를 살짝 흔들었어요. 가슴이 철렁했어요.'
        ]
      },
      herb: {
        ok: [
          '약초원 조수로 잎을 골라 말렸어요. 손끝에 풀 향이 배었어요.',
          '오늘은 약초원에서 약초를 묶었어요. 이파리 하나하나가 예뻐요.',
          '약초원에서 향긋한 풀을 찾아 바구니에 담았어요.',
          '약초원 햇볕 아래에서 잎을 말리며 마음이 평화로워졌어요.'
        ],
        fail: [
          '약초원에서 비슷한 잎을 잘못 골랐어요. 다시 하나씩 확인했어요.',
          '약초가 자꾸 부러져 묶기 어려웠어요. 손이 아직 서툰가 봐요.'
        ]
      },
      keeper: {
        ok: [
          '등대지기 조수를 도와 등대 불을 손봤어요. 바다가 반짝였어요.',
          '오늘은 등대 위에서 배가 들어오길 기다렸어요. 파도 소리가 좋았어요.',
          '등대 렌즈를 닦으며 바람을 맞았어요. 가슴이 탁 트여요.',
          '등대지기 조수로 하루를 보냈어요. 멀리서 배가 손을 흔드는 것 같았어요.'
        ],
        fail: [
          '등대 계단이 너무 높아 오르다 숨이 찼어요. 한숨 쉬고 올라갔어요.',
          '등대 불이 잘 안 붙어 한참을 씨름했어요. 조금 아쉬웠어요.'
        ]
      },
      rest: {
        ok: [
          '이불 속에서 따뜻한 차를 마시며 푹 쉬었어요. 몸이 녹는 것 같아요.',
          '오늘은 아무것도 안 하고 뒹굴며 푹 쉬었어요. 마음이 편안해요.',
          '창밖을 바라보며 푹 쉬었어요. 이런 날도 있어야죠.',
          '따뜻한 물로 목욕하고 푹 쉬었어요. 피로가 스르륵 풀려요.'
        ],
        fail: [
          '쉬려고 누웠는데 오히려 잡생각이 많았어요.',
          '쉬고 있는데도 몸이 개운하지 않아요. 마음이 자꾸 초조해져요.'
        ],
        forced: [
          '너무 지쳐서 그만 이불 속으로 들어가 버렸어요. 푹 쉬어야겠어요.',
          '몸이 말을 안 들어서 결국 하루를 푹 쉬며 보냈어요.',
          '기운이 하나도 없어서 쉬었어요. 내일은 기운이 돌아오면 좋겠어요.'
        ]
      },
      outing: {
        ok: [
          '마을을 천천히 걸으며 바람을 쐬었어요. 기분이 맑아졌어요.',
          '오늘은 나들이를 다녀왔어요. 길가의 풍경이 눈에 가득 들어와요.',
          '바람을 맞으며 산책했어요. 발걸음이 가벼워졌어요.',
          '나들이 길에 예쁜 구름을 한참 올려다봤어요.'
        ],
        fail: [
          '나들이를 나갔는데 바람이 세게 불어 조금 아쉬웠어요.',
          '걷다가 발이 아파서 일찍 돌아왔어요. 그래도 바람은 좋았어요.'
        ]
      },
      hospital: {
        ok: [
          '병원에 가서 진료를 받았어요. 약을 챙겨 먹으니 마음이 놓여요.',
          '오늘은 병원에 다녀왔어요. 의사 선생님이 푹 쉬라고 했어요.',
          '병원 대기실에서 잠시 앉아 있는데 몸이 조금 가벼워졌어요.',
          '진찰을 받고 나니 아픈 게 금방 나을 것 같아요.'
        ],
        fail: [
          '병원에 갔는데 대기가 길어 지치고 말았어요.',
          '진료를 받았지만 아직 몸이 찜찜해요. 더 쉬어야겠어요.'
        ]
      },
      /* 축제·대회 기본 문장 — 실제 참가 결과가 나오면 아래 등급별 문장으로 다듬는다 */
      fest_spring: {
        ok: ['봄꽃 축제에 참가했어요! 광장이 꽃으로 가득했어요.', '꽃마차 퍼레이드가 있는 봄꽃 축제에 다녀왔어요. 설레는 하루예요.']
      },
      fest_summer: {
        ok: ['여름 음악회에 참가했어요! 호숫가 무대가 정말 멋졌어요.', '호수 위 야외 무대에서 열린 여름 음악회에 다녀왔어요.']
      },
      fest_autumn: {
        ok: ['가을 요리 대회에 참가했어요! 시장 큰 부엌이 한껏 달아올랐어요.', '가을 요리 대회에서 심사위원들 앞에 섰어요. 손이 떨렸어요.']
      },
      fest_winter: {
        ok: ['겨울 마법 경연에 참가했어요! 촛불이 꺼진 대강당이 신비로웠어요.', '겨울 마법 경연에서 주문을 선보였어요. 대강당이 숨을 죽였어요.']
      },
      tour_play: {
        ok: ['전국 연극제 무대에 올랐어요. 객석이 숨을 죽이는 게 느껴졌어요.', '왕궁 극장의 큰 무대에서 대사를 읊었어요. 조명이 눈부셨어요.']
      },
      tour_invent: {
        ok: ['전국 발명 대회에 나갔어요. 내 설계 도면이 심사위원 앞에 펼쳐졌어요.', '마법학교 발명관에서 내 발명품을 선보였어요. 톱니가 힘차게 돌았어요.']
      },
      tour_dance: {
        ok: ['전국 무용 대회 무대에 섰어요. 별빛 언덕에 박수가 쏟아졌어요.', '별빛 언덕 야외 무대에서 춤을 췄어요. 발끝이 떨렸지만 멋졌어요.']
      }
    },
    festival: {
      S: [
        '{name}에서 S등급을 받았어요! 박수가 쏟아지는 무대였어요.',
        '{name}에서 최고의 순간을 만들었어요. 상을 품에 안으니 꿈만 같아요!',
        '{name}에서 당당하게 최고 등급을 받았어요! 사람들이 내 이름을 불러 줬어요.'
      ],
      A: [
        '{name}에서 A등급을 받았어요. 무대 위에서 떨지 않고 해냈어요!',
        '{name}에서 좋은 성적을 냈어요. 오늘 무대가 정말 빛났어요.',
        '{name}에서 박수 갈채를 받았어요. 다음에는 꼭 S등급에 도전하고 싶어요!'
      ],
      B: [
        '{name}에 참가해서 무대를 즐겼어요. 다음에는 더 잘할 수 있을 것 같아요.',
        '{name}에서 내 실력을 확인했어요. 조금 아쉽지만 값진 경험이었어요.',
        '{name}에서 긴장했지만 무사히 마쳤어요. 연습을 더 해야겠어요.'
      ],
      C: [
        '{name} 무대에서 실수가 있었지만 끝까지 해냈어요. 다음엔 더 잘하고 싶어요.',
        '{name}에서 조금 떨렸어요. 그래도 무대에 선 것만으로 뿌듯해요.'
      ],
      D: [
        '{name} 무대가 생각처럼 되지 않았어요. 그래도 다음 기회를 노려 볼게요.',
        '{name}에서 준비가 부족했나 봐요. 내년에는 꼭 다시 도전할 거예요.'
      ]
    },
    tournament: {
      '1': [
        '{name}에서 1위를 차지했어요! 트로피가 손안에서 반짝여요.',
        '드디어 {name} 챔피언이 됐어요! 객석의 환호가 귀에 쟁쟁해요.',
        '{name} 무대에서 최고의 실력을 보여 줬어요. 1위라니, 아직도 믿기지 않아요!'
      ],
      '2': [
        '{name}에서 2위를 했어요. 상을 받고 내려오는 발걸음이 가벼웠어요.',
        '{name}에서 준우승을 차지했어요! 다음에는 1위를 꼭 가져오고 싶어요.',
        '{name}에서 좋은 성적을 냈어요. 노력한 만큼 빛난 무대였어요.'
      ],
      '3': [
        '{name}에서 3위로 입상했어요. 큰 무대에 선 것만으로도 값진 경험이에요.',
        '{name}에서 입상했어요! 다음 대회에서는 더 높은 곳을 노려 볼게요.'
      ]
    },
    dungeon: {
      clear: [
        '유적 {floor}층을 정복하고 돌아왔어요! 봉인된 제단의 문이 열리는 걸 봤어요.',
        '유적 깊은 곳에서 보스를 물리쳤어요. 이제 {floor}층은 무섭지 않아요!',
        '돌계단을 내려가 유적 {floor}층을 정복했어요. 손에 쥔 전리품이 반짝여요.'
      ],
      deepclear: [
        '유적 심층 {floor}층의 고대 수호자를 물리쳤어요! 별빛 수정이 내 손에 내려앉았어요.',
        '심층 {floor}층까지 내려가 수호자를 이겼어요. 유적의 가장 깊은 비밀을 찾았어요!'
      ],
      defeat: [
        '유적 {floor}층까지 갔다가 무릎이 꺾였어요. 가까스로 빠져나왔지만 다음엔 꼭 다시 도전할 거예요.',
        '유적에서 함정에 당하고 말았어요. 다음에는 더 조심해서 내려가야겠어요.',
        '유적 탐험 중 기운이 다했어요. 푹 쉬고 다시 도전해야겠어요.'
      ],
      leave: [
        '유적에 들어갔다가 무리하지 않고 나왔어요. 다음에는 꼭 끝까지 가 보고 싶어요.',
        '유적 계단을 내려가다 아쉽게 발길을 돌렸어요. 체력을 키워서 다시 오겠어요.'
      ]
    },
    regions: {
      plaza: ['마을 광장까지 나갔어요. 분수 옆에서 사람들의 웃음소리가 들렸어요.', '광장 노점을 구경하며 한 바퀴 돌았어요. 우체통 옆이 유난히 붐볐어요.'],
      market: ['꽃시장에 다녀왔어요. 발끝마다 꽃잎이 떨어져 있어서 걸음이 조심스러웠어요.', '꽃시장 상인들의 흥정 소리를 들으며 향기를 한껏 맡았어요.'],
      forest: ['속삭임 숲을 걸었어요. 나뭇잎이 사람 말처럼 소곤거렸어요.', '햇빛이 조각조각 떨어지는 숲길을 천천히 걸었어요. 마음이 차분해졌어요.'],
      lake: ['달빛 호수에 다녀왔어요. 해 질 무렵 호수가 분홍빛으로 물들었어요.', '호숫가를 걸으며 멀리서 들려오는 노 젓는 소리를 들었어요.'],
      school: ['마법학교에 다녀왔어요. 복도마다 주문 연습 소리가 새어 나왔어요.', '마법학교 종탑 아래를 거닐었어요. 유리창이 별처럼 반짝였어요.'],
      palace: ['왕궁에 다녀왔어요. 붉은 융단을 밟으니 등이 절로 펴졌어요.', '왕궁 분수 앞에서 잠시 쉬었어요. 말소리만 들어도 기품이 느껴졌어요.'],
      path: ['모험의 길을 걸었어요. 바람이 거칠었지만 가슴이 두근거렸어요.', '이정표가 가리키는 길을 따라가 봤어요. 이름이 지워진 표지가 신비로웠어요.'],
      beacon: ['등대 마을에 다녀왔어요. 하얀 등대 아래에서 파도 소리를 들었어요.', '포구를 걸으며 짭짤한 바람을 맞았어요. 마음이 잔잔해졌어요.'],
      hill: ['별빛 언덕의 천문대에 다녀왔어요. 별이 손에 닿을 듯 가까웠어요.', '풀 향이 진한 언덕을 올랐어요. 밤이 되니 하늘이 별로 가득했어요.']
    }
  };

  /* =========================================================
     v0.9.5 — 성장 그래프 (주차별 성장 능력치 기록)
     한 주가 끝날 때마다 성장 능력치 8종을 state.statHistory에 남기고(최대 144개),
     능력치 화면에서 선 그래프로 본다. 능력치별 색은 밝은 카드 위에서 구분과
     대비(흰 글자·흰 배경 기준 4.5:1 안팎)가 되도록 골랐다.
     ========================================================= */
  var STAT_GRAPH = {
    max: 144,
    recentWeeks: 12,
    deltaWeeks: 4,
    colors: {
      intel:      '#5b67d8',
      stamina:    '#c93f3a',
      sense:      '#c04a84',
      creativity: '#85740f',
      charm:      '#8e4fc9',
      morality:   '#237d5d',
      social:     '#24749f',
      confidence: '#b2551c'
    }
  };

  global.NM_DATA = {
    BALANCE: BALANCE,
    DIARY: DIARY,
    STAT_GRAPH: STAT_GRAPH,
    STATS: STATS,
    START_STATS: START_STATS,
    EDU: EDU, JOB: JOB, REST: REST,
    ACTIONS: ACTIONS, ACTION_MAP: ACTION_MAP, KIND_LABEL: KIND_LABEL,
    ITEMS: ITEMS, ITEM_MAP: ITEM_MAP, ITEM_CATS: ITEM_CATS, SHOP_TABS: SHOP_TABS,
    ILLNESS: ILLNESS,
    CARE: CARE, CARE_LINES: CARE_LINES,
    EVENTS: EVENTS, WEEKEND_EVENTS: WEEKEND_EVENTS, TALK: TALK, TALK_RESPONSE: TALK_RESPONSE,
    ENDINGS: ENDINGS, ENDING_LIST: ENDING_LIST, GRADE_COMMENT: GRADE_COMMENT,
    OUTFITS: OUTFITS, OUTFIT_MAP: OUTFIT_MAP, ACCESSORIES: ACCESSORIES, ACC_MAP: ACC_MAP,
    FURNITURE_SLOTS: FURNITURE_SLOTS, FURN_REACT: FURN_REACT,
    REGIONS: REGIONS, REGION_MAP: REGION_MAP, NPCS: NPCS, NOAH_BIRTHDAY: NOAH_BIRTHDAY,
    STORY_EVENTS: STORY_EVENTS, FESTIVALS: FESTIVALS, TOURNAMENTS: TOURNAMENTS, TOURNAMENT_MAP: TOURNAMENT_MAP,
    HEART: HEART, HEART_ACT: HEART_ACT,
    PET: PET, PET_LOOP: PET_LOOP, PET_FIRST: PET_FIRST, HEART_WHISPER: HEART_WHISPER,
    GRAD_LETTER: GRAD_LETTER, NPC_EPILOGUE: NPC_EPILOGUE, PROPOSALS: PROPOSALS,
    DUNGEON: DUNGEON, DUNGEON_MAP: DUNGEON_MAP,
    ACHIEVEMENTS: ACHIEVEMENTS, ACH_MAP: ACH_MAP, ACH_CATS: ACH_CATS, ACH_TITLES: ACH_TITLES
  };
})(typeof window !== 'undefined' ? window : globalThis);
