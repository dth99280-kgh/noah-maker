/* =========================================================
   NOAH MAKER — 데이터 테이블 (v0.2)
   콘텐츠와 로직을 분리한다. 교육 9종·아르바이트 8종·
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

  /* ---------- 아르바이트 8종 ---------- */
  var JOB = [
    {
      id: 'cafe', kind: 'job', name: '카페 알바', short: '카페',
      icon: 'assets/card/scene_mug.jpg',
      desc: '컵을 닦고 커피를 내려요. 돈을 벌고 사교성이 올라요.',
      cost: 0, pay: 90, gains: { social: 1.6, stamina: 0.7 },
      fatigue: 18, stress: 9, baseRate: 0.9
    },
    {
      id: 'flower', kind: 'job', name: '꽃집 알바', short: '꽃집',
      icon: 'assets/card/flower.jpg',
      desc: '꽃을 다듬고 다발을 묶어요. 돈을 벌고 매력과 감성이 올라요.',
      cost: 0, pay: 72, gains: { charm: 1.5, sense: 0.8 },
      fatigue: 16, stress: 6, baseRate: 0.92
    },
    {
      id: 'library', kind: 'job', name: '도서관 정리', short: '도서관',
      icon: 'assets/card/scene_cat.jpg',
      desc: '책을 제자리에 꽂고 서가를 닦아요. 조용하고 편안한 일이에요.',
      cost: 0, pay: 68, gains: { intel: 1.4, morality: 0.6 },
      fatigue: 12, stress: 5, baseRate: 0.93,
      req: { stats: { intel: 25 } }
    },
    {
      id: 'restaurant', kind: 'job', name: '식당 도우미', short: '식당',
      icon: 'assets/card/cook.jpg',
      desc: '주방을 돕고 상을 나릅니다. 보수는 좋지만 몸이 무거워요.',
      cost: 0, pay: 105, gains: { stamina: 1.2, social: 1.0 },
      fatigue: 24, stress: 12, baseRate: 0.85, heavy: true,
      req: { stats: { stamina: 25 } }
    },
    {
      id: 'boutique', kind: 'job', name: '의상점 점원', short: '의상점',
      icon: 'assets/outfit/lineup.jpg',
      desc: '옷을 골라 주고 손님을 맞아요. 매력과 사교성이 올라요.',
      cost: 0, pay: 88, gains: { charm: 1.4, social: 0.9 },
      fatigue: 16, stress: 7, baseRate: 0.89,
      req: { stats: { charm: 30 } }
    },
    {
      id: 'farm', kind: 'job', name: '농장 일손', short: '농장',
      icon: 'assets/room/autumn.jpg',
      desc: '흙을 만지고 작물을 옮겨요. 체력이 크게 오르지만 힘들어요.',
      cost: 0, pay: 82, gains: { stamina: 1.8, morality: 0.5 },
      fatigue: 26, stress: 8, baseRate: 0.88, heavy: true,
      req: { stats: { stamina: 35 } }
    },
    {
      id: 'magicshop', kind: 'job', name: '마법 상점', short: '마법 상점',
      icon: 'assets/card/alchemy.jpg',
      desc: '약병을 분류하고 손님에게 설명해요. 지능과 감성이 필요해요.',
      cost: 0, pay: 130, gains: { intel: 1.2, sense: 1.0, creativity: 0.6 },
      fatigue: 18, stress: 10, baseRate: 0.8,
      req: { stats: { intel: 40, sense: 30 } }
    },
    {
      id: 'palace', kind: 'job', name: '왕궁 보조', short: '왕궁',
      icon: 'assets/char/hero.jpg',
      desc: '궁정의 잔심부름을 맡아요. 평판이 쌓여야 들어갈 수 있어요.',
      cost: 0, pay: 160, gains: { social: 1.2, morality: 1.0, confidence: 0.8 },
      fatigue: 20, stress: 14, baseRate: 0.76,
      req: { stats: { morality: 40, social: 35 }, reputation: 10, year: 2 }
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

  var KIND_LABEL = { edu: '교육', job: '아르바이트', rest: '휴식·외출' };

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
  var ITEM_MAP = {};
  ITEMS.forEach(function (it) { ITEM_MAP[it.id] = it; });
  var ITEM_CATS = { food: '소모품', medicine: '약', gift: '선물', decor: '꾸미기' };
  var SHOP_TABS = [
    { key: 'consume', label: '소모품·약', cats: ['food', 'medicine'] },
    { key: 'gift', label: '선물', cats: ['gift'] },
    { key: 'decor', label: '꾸미기', cats: ['decor'] }
  ];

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

  var TALK_RESPONSE = [
    '노아가 조용히 고개를 끄덕였어요.',
    '노아가 웃으며 손을 흔들었어요.',
    '노아의 볼이 살짝 붉어졌어요.',
    '노아가 당신의 손을 잠깐 잡았어요.'
  ];

  /* 결말 3종 (v0.1 — 13종은 v0.4) */
  var ENDINGS = {
    princess: {
      id: 'princess', title: '공주', sub: 'Noah, the Princess',
      desc: '사람들의 마음을 사로잡는 매력과 다정함으로, 노아는 왕궁의 문을 열었어요. 화려한 드레스보다 사람들을 웃게 하는 힘이 더 빛나는 사람이 되었습니다.',
      body: 'assets/face/shy.jpg'
    },
    musician: {
      id: 'musician', title: '음악가', sub: 'Noah, the Musician',
      desc: '감성과 창의력으로 자기만의 소리를 만들었어요. 작은 방에서 시작한 노래가 마을을 지나 왕궁의 홀까지 울려 퍼졌습니다.',
      body: 'assets/face/joy.jpg'
    },
    ordinary: {
      id: 'ordinary', title: '평범하지만 행복한 삶', sub: 'Noah, the Happy Ordinary',
      desc: '눈부신 이름은 없어도, 매일 아침 웃으며 눈을 뜨는 삶. 노아는 자기 곁의 사람들과 함께 평범한 하루를 오래오래 쌓아 갔습니다.',
      variant: {
        intel: '서재의 책이 한 칸씩 늘어난 3년이었어요. 노아는 조용히 배우는 삶을 골랐고, 그 조용함이 노아를 지켜 주었습니다.',
        arts: '작은 방에서 시작한 취미는 끝내 노아만의 것이 되었어요. 무대에 서지 않아도 노아의 노래는 집 안을 채웠습니다.',
        social: '노아는 사람들 사이에서 웃는 법을 배웠어요. 이름을 남기진 않아도, 노아를 기억하는 이웃이 여럿 있습니다.'
      },
      body: 'assets/face/laugh.jpg'
    }
  };

  var GRADE_COMMENT = {
    S: '완벽에 가까운 한 달이었어요. 노아의 눈빛이 달라졌습니다.',
    A: '아주 알찬 한 달이었어요. 스스로도 뿌듯해 보여요.',
    B: '무난하게 잘 지나갔어요. 조금만 더 밀어붙여 볼까요?',
    C: '조금 아쉬운 한 달이었어요. 다음 달은 다르게 해 봐요.',
    D: '거의 쉬기만 한 달이었어요. 노아가 조금 심심해 보입니다.'
  };

  global.NM_DATA = {
    BALANCE: BALANCE,
    STATS: STATS,
    START_STATS: START_STATS,
    EDU: EDU, JOB: JOB, REST: REST,
    ACTIONS: ACTIONS, ACTION_MAP: ACTION_MAP, KIND_LABEL: KIND_LABEL,
    ITEMS: ITEMS, ITEM_MAP: ITEM_MAP, ITEM_CATS: ITEM_CATS, SHOP_TABS: SHOP_TABS,
    ILLNESS: ILLNESS,
    CARE: CARE, CARE_LINES: CARE_LINES,
    EVENTS: EVENTS, TALK: TALK, TALK_RESPONSE: TALK_RESPONSE,
    ENDINGS: ENDINGS, GRADE_COMMENT: GRADE_COMMENT
  };
})(typeof window !== 'undefined' ? window : globalThis);
