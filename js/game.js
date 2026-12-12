/* =========================================================
   NOAH MAKER — 게임 로직 (DOM 비의존, 시뮬레이션에서도 재사용)
   ========================================================= */
(function (global) {
  'use strict';

  var D = global.NM_DATA;
  var B = D.BALANCE;

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function round(v) { return Math.round(v); }

  /* ---------- 날짜 ---------- */
  function dateOf(week) {
    var w = week - 1;
    var year = Math.floor(w / 48) + 1;
    var month = Math.floor((w % 48) / 4) + 1;
    var weekOfMonth = (w % 4) + 1;
    var season = month <= 3 ? '봄' : month <= 6 ? '여름' : month <= 9 ? '가을' : '겨울';
    return { year: year, month: month, weekOfMonth: weekOfMonth, season: season };
  }
  function dateLabel(week) {
    var d = dateOf(week);
    return d.month + '월 ' + d.weekOfMonth + '주';
  }
  function yearLabel(week) { return dateOf(week).year + '년차'; }

  /* ---------- 상태 ---------- */
  function createState(name) {
    var stats = {};
    D.STATS.forEach(function (s) { stats[s.key] = D.START_STATS[s.key]; });
    return {
      version: global.NM_STORE ? global.NM_STORE.SAVE_VERSION : 1,
      name: (name || '노아').trim().slice(0, 8) || '노아',
      week: 1,
      gold: B.startGold,
      stats: stats,
      flags: { talkedWeek: false, forcedRest: false, wounds: 0 },
      history: [],
      log: [],
      slotMonthStart: snapshotGrowth(stats),
      ending: null,
      startedAt: Date.now()
    };
  }

  function snapshotGrowth(stats) {
    var o = {};
    D.STATS.forEach(function (s) { if (s.group === 'growth') o[s.key] = stats[s.key]; });
    return o;
  }

  /* ---------- 성공률 ---------- */
  function rateFor(state, action) {
    var s = state.stats;
    if (action.baseRate >= 1) return 1;
    var pen = 0;
    if (s.fatigue >= 80) pen += B.fatiguePenalty.high;
    else if (s.fatigue >= 60) pen += B.fatiguePenalty.mid;
    else if (s.fatigue >= 40) pen += B.fatiguePenalty.low;
    if (s.stress >= 80) pen += B.stressPenalty.high;
    else if (s.stress >= 60) pen += B.stressPenalty.mid;
    var bonus = (s.confidence / 100) * 0.05 + (s.happiness / 100) * 0.05;
    return clamp(action.baseRate - pen + bonus, B.minRate, B.maxRate);
  }

  function canExecute(state, actionId) {
    var a = D.ACTION_MAP[actionId];
    if (!a) return { ok: false, reason: '알 수 없는 일정이에요.' };
    if (a.cost > state.gold) {
      return { ok: false, reason: '소지금이 부족해요', need: a.cost, gold: state.gold, missing: a.cost - state.gold };
    }
    return { ok: true, action: a };
  }

  /* ---------- 능력치 적용 ---------- */
  function addStat(stats, key, delta) {
    if (!(key in stats)) return 0;
    var before = stats[key];
    stats[key] = clamp(before + delta, 0, 100);
    return stats[key] - before;
  }

  function gainAmount(stats, key, base) {
    var v = stats[key] || 0;
    var dim = clamp(1 - v / B.dimStart, 0.06, 1);
    return base * dim;
  }

  function moodOf(state) {
    var s = state.stats;
    if (s.fatigue >= 75) return 'tired';
    if (s.stress >= 75 || s.happiness < 35) return 'sad';
    if (s.happiness >= 70) return 'happy';
    return 'neutral';
  }
  function affectionTier(state) {
    var a = state.stats.affection;
    return a >= 65 ? 'high' : (a >= 38 ? 'mid' : 'low');
  }
  function pickLine(state, rng) {
    var r = rng || Math.random;
    var mood = moodOf(state);
    var tier = affectionTier(state);
    var lines = (D.TALK[mood] && D.TALK[mood][tier]) || D.TALK.neutral.low;
    return lines[Math.floor(r() * lines.length) % lines.length];
  }
  function statusLabel(state) {
    var s = state.stats;
    if (s.fatigue >= 80) return '지쳐 있어요';
    if (s.stress >= 80) return '마음이 무거워요';
    if (s.happiness >= 75) return '아주 행복해요';
    if (s.happiness < 35) return '시무룩해요';
    if (s.fatigue >= 50) return '조금 피곤해요';
    return '평온해요';
  }
  function faceFor(state, moodOverride) {
    var s = state.stats;
    var m = moodOverride || moodOf(state);
    if (m === 'tired') return 'assets/face/sleep.jpg';
    if (m === 'sad') return s.stress >= 80 ? 'assets/face/sad.jpg' : 'assets/face/curious.jpg';
    if (m === 'happy') return s.affection >= 65 ? 'assets/face/joy.jpg' : 'assets/face/laugh.jpg';
    return s.affection >= 45 ? 'assets/face/shy.jpg' : 'assets/face/laugh.jpg';
  }
  // 표정 8종: joy laugh surprise curious sleep sad shy resolve
  function faceForEvent(kind, success) {
    if (kind === 'rest') return 'assets/face/sleep.jpg';
    if (kind === 'job') return success ? 'assets/face/joy.jpg' : 'assets/face/surprise.jpg';
    return success ? 'assets/face/resolve.jpg' : 'assets/face/sad.jpg';
  }

  /* ---------- 주간 이벤트 ---------- */
  function rollEvent(state, action, rng) {
    var pool = D.EVENTS.filter(function (e) { return e.kinds.indexOf(action.kind) >= 0; });
    for (var i = 0; i < pool.length; i++) {
      if (rng() < pool[i].chance) return pool[i];
    }
    return null;
  }

  function applyEventEffects(state, ev) {
    var out = { gold: 0, stats: {} };
    Object.keys(ev.effects).forEach(function (k) {
      var v = ev.effects[k];
      if (k === 'gold') {
        var before = state.gold;
        state.gold = Math.max(0, state.gold + v);
        out.gold = state.gold - before;
      } else {
        out.stats[k] = addStat(state.stats, k, v);
      }
    });
    return out;
  }

  /* ---------- 한 주 실행 ----------
     반환: { ok, action, forced, success, rate, deltas, goldDelta, event, hospital, month }
  ------------------------------------------------------------ */
  function executeTurn(state, actionId, rng) {
    rng = rng || Math.random;
    var chosen = D.ACTION_MAP[actionId];
    if (!chosen) return { ok: false, reason: '알 수 없는 일정이에요.' };

    if (state.week > 48 * B.totalYears) return { ok: false, reason: '이미 3년이 끝났어요.' };

    var forced = false;
    var action = chosen;
    if (state.stats.fatigue >= 100 && chosen.kind !== 'rest') {
      action = D.ACTION_MAP.rest;
      forced = true;
    }

    if (action.cost > state.gold) {
      return { ok: false, reason: '소지금이 부족해요', need: action.cost, gold: state.gold, missing: action.cost - state.gold };
    }

    var before = {};
    D.STATS.forEach(function (s) { before[s.key] = state.stats[s.key]; });
    var goldBefore = state.gold;

    var needHospital = state.stats.stress >= 100;
    var rate = rateFor(state, action);
    var success = rate >= 1 ? true : rng() < rate;

    // 수입/지출
    var goldDelta = 0;
    if (action.pay) {
      var pay = success ? action.pay : Math.round(action.pay * 0.45);
      state.gold += pay;
      goldDelta += pay;
    }
    if (action.cost) {
      state.gold -= action.cost;
      goldDelta -= action.cost;
    }

    // 능력치 성장
    Object.keys(action.gains).forEach(function (k) {
      var base = action.gains[k];
      var amount = base >= 0
        ? gainAmount(state.stats, k, base) * (success ? 1 : 0.35)
        : base;
      addStat(state.stats, k, amount);
    });

    // 피로/스트레스
    addStat(state.stats, 'fatigue', action.fatigue);
    addStat(state.stats, 'stress', action.stress);

    // 행복도 완만한 회귀(스트레스·피로·친밀도 영향)
    var target = clamp(30 + state.stats.affection * 0.22 + (100 - state.stats.stress) * 0.30 - state.stats.fatigue * 0.18, 0, 100);
    addStat(state.stats, 'happiness', (target - state.stats.happiness) * 0.22);

    // 랜덤 이벤트
    var event = rollEvent(state, action, rng);
    if (event) applyEventEffects(state, event);

    // 병원 이벤트 (스트레스 100 — 주 시작 시점이거나 이번 주에 도달)
    var hospital = null;
    if (needHospital || state.stats.stress >= 100) {
      var cost = Math.min(state.gold, B.woundCost);
      state.gold -= cost;
      goldDelta -= cost;
      state.stats.stress = Math.min(state.stats.stress, B.woundedStress);
      addStat(state.stats, 'fatigue', -20);
      addStat(state.stats, 'happiness', -8);
      state.flags.wounds = (state.flags.wounds || 0) + 1;
      hospital = { cost: cost, short: cost < B.woundCost };
    }

    // 날짜 진행
    var doneWeek = state.week;
    state.week += 1;
    state.flags.talkedWeek = false;
    state.flags.forcedRest = forced;

    // 월간 결산
    var month = null;
    if (doneWeek % B.weeksPerMonth === 0) {
      month = settleMonth(state);
      state.slotMonthStart = snapshotGrowth(state.stats);
    }

    // 델타 집계
    var deltas = {};
    D.STATS.forEach(function (s) {
      var d = round((state.stats[s.key] - before[s.key]) * 10) / 10;
      if (Math.abs(d) >= 0.1) deltas[s.key] = d;
    });

    // 기록
    state.history.push({ week: doneWeek, action: action.id, success: success, forced: forced, gold: goldDelta, deltas: deltas });
    if (state.history.length > 200) state.history.shift();

    // 엔딩 판정
    var ending = null;
    if (state.week > 48 * B.totalYears) {
      ending = judgeEnding(state);
      state.ending = ending.id;
    }

    return {
      ok: true, action: action, chosen: chosen, forced: forced, success: success,
      rate: rate, deltas: deltas, goldDelta: goldDelta, event: event,
      hospital: hospital, month: month, ending: ending, week: doneWeek
    };
  }

  /* ---------- 월간 결산 ---------- */
  function settleMonth(state) {
    var d = dateOf(state.week - 1); // 방금 끝난 주의 달
    var before = state.gold;
    var cost = B.livingCost + B.livingStep * (d.year - 1);
    var short = state.gold < cost;
    state.gold = Math.max(0, state.gold - cost);
    if (short) {
      addStat(state.stats, 'stress', 15);
      addStat(state.stats, 'happiness', -10);
    }

    var growth = [];
    var score = 0;
    var snap = state.slotMonthStart || snapshotGrowth(state.stats);
    D.STATS.forEach(function (s) {
      if (s.group !== 'growth') return;
      var dlt = round(state.stats[s.key] - (snap[s.key] || 0));
      if (dlt > 0) { score += dlt; growth.push({ key: s.key, name: s.name, delta: dlt }); }
    });
    growth.sort(function (a, b) { return b.delta - a.delta; });
    growth = growth.slice(0, 3);

    var grade = score >= 26 ? 'S' : score >= 20 ? 'A' : score >= 13 ? 'B' : score >= 7 ? 'C' : 'D';
    return {
      year: d.year, month: d.month, before: before, cost: cost,
      after: state.gold, short: short, growth: growth, score: score,
      grade: grade, comment: D.GRADE_COMMENT[grade]
    };
  }

  /* ---------- 엔딩 ---------- */
  function judgeEnding(state) {
    var s = state.stats;
    var mScore = (s.sense + s.creativity) / 2;
    var pScore = (s.charm * 1.0 + s.affection * 0.4 + s.happiness * 0.4) / 2;
    var mOk = s.sense >= 52 && s.creativity >= 42 && mScore >= 47;
    var pOk = s.charm >= 48 && s.affection >= 35 && pScore >= 55;

    if (mOk && (!pOk || mScore >= pScore * 0.98)) return { id: 'musician', grade: gradeOf(state), scores: { m: round(mScore), p: round(pScore) } };
    if (pOk) return { id: 'princess', grade: gradeOf(state), scores: { m: round(mScore), p: round(pScore) } };
    return { id: 'ordinary', grade: gradeOf(state), scores: { m: round(mScore), p: round(pScore) } };
  }

  function totalGrowth(state) {
    var sum = 0;
    D.STATS.forEach(function (s) { if (s.group === 'growth') sum += state.stats[s.key] - D.START_STATS[s.key]; });
    return sum;
  }
  function gradeOf(state) {
    var t = totalGrowth(state);
    return t >= 300 ? 'S' : t >= 240 ? 'A' : t >= 180 ? 'B' : t >= 120 ? 'C' : 'D';
  }

  /* ---------- 교감 ---------- */
  function talk(state, rng) {
    if (state.flags.talkedWeek) return { ok: false, reason: '이번 주에는 이미 이야기했어요.' };
    rng = rng || Math.random;
    var base = 1 + (rng() < 0.25 ? 1 : 0); // 1~2 (가끔 2)
    var dA = base * clamp(1 - state.stats.affection / B.dimStart, 0.08, 1);
    var dH = 1;
    var a = addStat(state.stats, 'affection', dA);
    var h = addStat(state.stats, 'happiness', dH);
    state.flags.talkedWeek = true;
    return { ok: true, affection: Math.round(a * 10) / 10, happiness: h };
  }

  /* ---------- 시뮬레이션 (밸런스 검증용, 실제 엔진 사용) ---------- */
  function simulate(strategy, seed) {
    var rng = makeRng(seed || 12345);
    var state = createState('노아');
    var weeks = 48 * B.totalYears;
    var restCount = 0, jobCount = 0, eduCount = 0, talkCount = 0;
    while (state.week <= weeks) {
      var pick = strategy(state);
      if (!pick) pick = 'rest';
      var check = canExecute(state, pick);
      if (!check.ok) {
        // 돈이 없으면 아르바이트 → 그것도 안 되면 휴식
        pick = pick === 'rest' ? 'rest' : 'cafe';
      }
      // 대화는 주 1회
      if (!state.flags.talkedWeek) { talk(state, rng); talkCount++; }
      var res = executeTurn(state, pick, rng);
      if (!res.ok) { res = executeTurn(state, 'rest', rng); }
      var kind = res.action.kind;
      if (kind === 'rest') restCount++; else if (kind === 'job') jobCount++; else eduCount++;
    }
    var ending = judgeEnding(state);
    return {
      state: state, ending: ending, weeks: weeks,
      mix: { rest: restCount, job: jobCount, edu: eduCount },
      stats: state.stats, gold: state.gold
    };
  }

  // 결정적 난수 (mulberry32)
  function makeRng(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  global.NM_GAME = {
    createState: createState,
    dateOf: dateOf, dateLabel: dateLabel, yearLabel: yearLabel,
    rateFor: rateFor, canExecute: canExecute,
    executeTurn: executeTurn, settleMonth: settleMonth, judgeEnding: judgeEnding,
    moodOf: moodOf, affectionTier: affectionTier, pickLine: pickLine,
    statusLabel: statusLabel, faceFor: faceFor, faceForEvent: faceForEvent,
    talk: talk, simulate: simulate, makeRng: makeRng,
    totalGrowth: totalGrowth, gradeOf: gradeOf
  };
})(typeof window !== 'undefined' ? window : globalThis);
