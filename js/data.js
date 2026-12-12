/* =========================================================
   NOAH MAKER — 데이터 테이블 (v0.1)
   콘텐츠와 로직을 분리해 두어 v0.2에서 확장하기 쉽게 한다.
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
    woundedStress: 55
  };

  var STATS = [
    { key: 'intel',      name: '지능',     group: 'growth', note: '공부로 오른다' },
    { key: 'stamina',    name: '체력',     group: 'growth', note: '체육과 알바로 오른다' },
    { key: 'sense',      name: '감성',     group: 'growth', note: '음악·미술로 오른다' },
    { key: 'creativity', name: '창의력',   group: 'growth', note: '미술로 오른다' },
    { key: 'charm',      name: '매력',     group: 'growth', note: '음악·꽃집으로 오른다' },
    { key: 'morality',   name: '도덕성',   group: 'growth', note: '학문으로 조금씩' },
    { key: 'social',     name: '사교성',   group: 'growth', note: '카페 알바·외출로' },
    { key: 'confidence', name: '자신감',   group: 'growth', note: '체육·성공 경험으로' },
    { key: 'happiness',  name: '행복도',   group: 'cond',   note: '스트레스가 낮아야 오른다', max: 100 },
    { key: 'affection',  name: '친밀도',   group: 'cond',   note: '대화와 외출로 오른다', max: 100 },
    { key: 'fatigue',    name: '피로도',   group: 'cond',   note: '80부터 성공률 저하, 100이면 강제 휴식', max: 100 },
    { key: 'stress',     name: '스트레스', group: 'cond',   note: '100이면 병원 이벤트', max: 100 }
  ];

  var START_STATS = {
    intel: 12, stamina: 14, sense: 10, creativity: 10,
    charm: 12, morality: 20, social: 10, confidence: 14,
    happiness: 55, affection: 20, fatigue: 0, stress: 5
  };

  /* 교육 4종 */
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
      fatigue: 18, stress: -4, baseRate: 0.94
    }
  ];

  /* 아르바이트 2종 */
  var JOB = [
    {
      id: 'cafe', kind: 'job', name: '카페 알바', short: '카페',
      icon: 'assets/card/cook.jpg',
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
    }
  ];

  /* 휴식·외출 */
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
    }
  ];

  var ACTIONS = EDU.concat(JOB, REST);
  var ACTION_MAP = {};
  ACTIONS.forEach(function (a) { ACTION_MAP[a.id] = a; });

  var KIND_LABEL = { edu: '교육', job: '아르바이트', rest: '휴식·외출' };

  /* 주간 랜덤 이벤트 (v0.1 최소) */
  var EVENTS = [
    { id: 'coin', kinds: ['edu', 'job', 'rest'], chance: 0.07, text: '길바닥에서 반짝이는 동전을 주웠어요. +15 G', effects: { gold: 15 } },
    { id: 'friend', kinds: ['edu', 'job'], chance: 0.07, text: '옆자리 사람과 이야기를 나눴어요. 사교성 +2', effects: { social: 2 } },
    { id: 'rain', kinds: ['edu', 'job', 'rest'], chance: 0.06, text: '비가 내려 하루 종일 기분이 가라앉았어요. 행복 -3', effects: { happiness: -3 } },
    { id: 'praise', kinds: ['edu'], chance: 0.07, text: '선생님이 “잘하고 있어요”라고 말해 주셨어요. 자신감 +2', effects: { confidence: 2 } },
    { id: 'tip', kinds: ['job'], chance: 0.09, text: '단골손님이 팁을 남겼어요. +10 G', effects: { gold: 10 } },
    { id: 'cat', kinds: ['rest'], chance: 0.08, text: '고양이가 무릎에 올라와 잠들었어요. 행복 +4', effects: { happiness: 4 } },
    { id: 'letter', kinds: ['edu', 'job', 'rest'], chance: 0.05, text: '오래된 친구에게서 편지가 왔어요. 친밀도 +3', effects: { affection: 3 } },
    { id: 'ache', kinds: ['job', 'edu'], chance: 0.05, text: '무리했는지 어깨가 뻐근해요. 피로 +6', effects: { fatigue: 6 } }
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

  /* 결말 3종 (v0.1) */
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
    EVENTS: EVENTS, TALK: TALK, TALK_RESPONSE: TALK_RESPONSE,
    ENDINGS: ENDINGS, GRADE_COMMENT: GRADE_COMMENT
  };
})(typeof window !== 'undefined' ? window : globalThis);
