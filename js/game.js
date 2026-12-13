/* =========================================================
   NOAH MAKER — 게임 로직 (DOM 비의존, 시뮬레이션에서도 재사용)
   v0.2: 교육 9종·알바 8종 해금, 상점·아이템, 질병, 교감 4종
   ========================================================= */
(function (global) {
  'use strict';

  var D = global.NM_DATA;
  var B = D.BALANCE;

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function round(v) { return Math.round(v); }

  function statName(k) {
    for (var i = 0; i < D.STATS.length; i++) if (D.STATS[i].key === k) return D.STATS[i].name;
    return k;
  }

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
      version: global.NM_STORE ? global.NM_STORE.SAVE_VERSION : 2,
      name: (name || '노아').trim().slice(0, 8) || '노아',
      week: 1,
      gold: B.startGold,
      stats: stats,
      inventory: {},
      illness: null,
      flags: {
        talkedWeek: false, praisedWeek: false, counselWeek: false, giftsWeek: 0,
        forcedRest: false, wounds: 0, reputation: 0, jobsDone: 0, illnesses: 0
      },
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

  /* ---------- 해금 조건 ---------- */
  function unlockInfo(state, action) {
    var req = action.req;
    if (!req) return { ok: true, missing: [], text: '' };
    var missing = [];
    if (req.stats) {
      Object.keys(req.stats).forEach(function (k) {
        var need = req.stats[k];
        var has = Math.round((state.stats[k] || 0) * 10) / 10;
        if (has < need) missing.push({ name: statName(k), need: need, has: has });
      });
    }
    if (req.reputation) {
      var rep = state.flags.reputation || 0;
      if (rep < req.reputation) missing.push({ name: '평판', need: req.reputation, has: rep });
    }
    if (req.year) {
      var y = dateOf(state.week).year;
      if (y < req.year) missing.push({ name: '년차', need: req.year, has: y });
    }
    return {
      ok: missing.length === 0,
      missing: missing,
      text: missing.map(function (m) { return m.name + ' ' + m.need; }).join(' · ')
    };
  }
  function isUnlocked(state, action) { return unlockInfo(state, action).ok; }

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
    if (state.illness) {
      var ill = D.ILLNESS[state.illness.id];
      if (ill) pen += ill.ratePenalty;
    }
    var bonus = (s.confidence / 100) * 0.05 + (s.happiness / 100) * 0.05;
    return clamp(action.baseRate - pen + bonus, B.minRate, B.maxRate);
  }

  /* 한 가지 일정을 지금 할 수 있는지 (해금·질병·소지금) */
  function checkAction(state, actionId) {
    var a = D.ACTION_MAP[actionId];
    if (!a) return { ok: false, reason: '알 수 없는 일정이에요.' };
    var u = unlockInfo(state, a);
    if (!u.ok) {
      return {
        ok: false, locked: true, action: a, missing: u.missing,
        reason: u.text + '이(가) 필요해요'
      };
    }
    if (a.cureAll && !state.illness) {
      return { ok: false, action: a, reason: '지금은 아프지 않아서 병원에 갈 일이 없어요.' };
    }
    if (state.illness && a.heavy) {
      var ill = D.ILLNESS[state.illness.id];
      return {
        ok: false, action: a, sick: true,
        reason: (ill ? ill.name + ' 때문에 ' : '몸이 아파서 ') + a.name + '은(는) 할 수 없어요'
      };
    }
    if (a.cost > state.gold) {
      return {
        ok: false, action: a, need: a.cost, gold: state.gold, missing: a.cost - state.gold,
        reason: '소지금이 부족해요'
      };
    }
    return { ok: true, action: a };
  }
  function canExecute(state, actionId) { return checkAction(state, actionId); }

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
  function pickFrom(arr, rng) {
    if (!arr || !arr.length) return '';
    var r = rng || Math.random;
    return arr[Math.floor(r() * arr.length) % arr.length];
  }
  function statusLabel(state) {
    if (state.illness) {
      var ill = D.ILLNESS[state.illness.id];
      return (ill ? ill.name : '병') + ' 앓는 중';
    }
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
    if (state.illness) return 'assets/face/sleep.jpg';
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
    var out = { gold: 0, stats: {}, reputation: 0 };
    Object.keys(ev.effects).forEach(function (k) {
      var v = ev.effects[k];
      if (k === 'gold') {
        var before = state.gold;
        state.gold = Math.max(0, state.gold + v);
        out.gold = state.gold - before;
      } else if (k === 'reputation') {
        var rb = state.flags.reputation || 0;
        state.flags.reputation = clamp(rb + v, 0, B.reputationMax);
        out.reputation = state.flags.reputation - rb;
      } else {
        out.stats[k] = addStat(state.stats, k, v);
      }
    });
    return out;
  }

  /* ---------- 방 꾸미기 아이템의 매주 효과 ---------- */
  function decorItems(state) {
    return D.ITEMS.filter(function (it) {
      return it.cat === 'decor' && (state.inventory[it.id] || 0) > 0;
    });
  }
  function applyDecorPassive(state) {
    var applied = {};
    decorItems(state).forEach(function (it) {
      if (!it.passive) return;
      Object.keys(it.passive).forEach(function (k) {
        var v = it.passive[k];
        if (k === 'fatigue' || k === 'stress' || k === 'happiness') {
          addStat(state.stats, k, v);
        } else {
          // 성장 능력치는 감쇠를 적용해 과하게 오르지 않게
          addStat(state.stats, k, v >= 0 ? gainAmount(state.stats, k, v) : v);
        }
        applied[k] = Math.round(((applied[k] || 0) + v) * 10) / 10;
      });
    });
    return applied;
  }

  /* ---------- 질병 ---------- */
  function illnessRisk(state) {
    var C = B.illness;
    var f = state.stats.fatigue, s = state.stats.stress;
    if (s >= C.guaranteedStress) return { chance: 1, id: 'burnout' };
    var chance = 0;
    C.fatigue.forEach(function (t) { if (f >= t.at && t.chance > chance) chance = t.chance; });
    C.stress.forEach(function (t) { if (s >= t.at && t.chance > chance) chance = t.chance; });
    if (chance <= 0) return { chance: 0, id: null };
    var id = (s >= 80 && s >= f) ? 'gastritis' : (f >= 80 ? 'ache' : 'cold');
    return { chance: chance, id: id };
  }

  function rollIllness(state, rng) {
    if (state.illness) return null;
    var risk = illnessRisk(state);
    if (!risk.id) return null;
    if (risk.chance < 1 && rng() >= risk.chance) return null;
    var ill = D.ILLNESS[risk.id];
    state.illness = { id: ill.id, weeks: ill.weeks };
    state.flags.illnesses = (state.flags.illnesses || 0) + 1;
    addStat(state.stats, 'stress', 4);
    addStat(state.stats, 'happiness', -3);
    return { id: ill.id, name: ill.name, desc: ill.desc, weeks: ill.weeks };
  }

  function cureIllness(state) {
    if (!state.illness) return null;
    var ill = D.ILLNESS[state.illness.id];
    var name = ill ? ill.name : '병';
    state.illness = null;
    addStat(state.stats, 'happiness', 3);
    return name;
  }

  /* ---------- 한 주 실행 ----------
     반환: { ok, action, forced, success, rate, deltas, goldDelta, event,
             hospital, illness, cured, month, ending, week }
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

    var check = checkAction(state, action.id);
    if (!check.ok) return check;

    var before = {};
    D.STATS.forEach(function (s) { before[s.key] = state.stats[s.key]; });
    var goldBefore = state.gold;

    var needHospital = state.stats.stress >= 100;
    var rate = rateFor(state, action);
    var success = rate >= 1 ? true : rng() < rate;

    // 수입/지출
    var goldDelta = 0;
    if (action.pay) {
      goldDelta += success ? action.pay : Math.round(action.pay * 0.45);
    }
    if (action.cost) goldDelta -= action.cost;
    state.gold = Math.max(0, state.gold + goldDelta);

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

    // 평판 (아르바이트 성공)
    if (action.kind === 'job') {
      state.flags.jobsDone = (state.flags.jobsDone || 0) + 1;
      if (success) state.flags.reputation = clamp((state.flags.reputation || 0) + 1, 0, B.reputationMax);
    }

    // 랜덤 이벤트
    var event = rollEvent(state, action, rng);
    if (event) applyEventEffects(state, event);

    // 스트레스 100 → 병원 (v0.1 규칙 유지, 병원 진료를 받은 주는 진찰비만)
    var hospital = null;
    if (!action.cureAll && (needHospital || state.stats.stress >= 100)) {
      var cost = Math.min(state.gold, B.woundCost);
      state.gold -= cost;
      goldDelta -= cost;
      state.stats.stress = Math.min(state.stats.stress, B.woundedStress);
      addStat(state.stats, 'fatigue', -20);
      addStat(state.stats, 'happiness', -8);
      state.flags.wounds = (state.flags.wounds || 0) + 1;
      hospital = { cost: cost, short: cost < B.woundCost };
    }

    // 병원 방문 → 질병 즉시 치료
    var cured = null;
    if (action.cureAll && state.illness) cured = cureIllness(state);

    // 방 꾸미기 효과
    var passive = applyDecorPassive(state);

    // 질병 발병 (이번 주 활동 뒤, 병원 진료를 받은 주에는 새로 발병하지 않음)
    var illnessOnset = action.cureAll ? null : rollIllness(state, rng);

    // 날짜 진행
    var doneWeek = state.week;
    state.week += 1;
    state.flags.talkedWeek = false;
    state.flags.praisedWeek = false;
    state.flags.counselWeek = false;
    state.flags.giftsWeek = 0;
    state.flags.forcedRest = forced;

    // 앓는 중이면 한 주 지나며 병이 깊어지거나 낫는다 (휴식은 회복을 앞당김)
    if (state.illness) {
      var illMeta = D.ILLNESS[state.illness.id];
      if (illMeta) {
        addStat(state.stats, 'fatigue', illMeta.fatiguePerWeek);
        addStat(state.stats, 'happiness', illMeta.happinessPerWeek);
      }
      var fast = action.kind === 'rest' ? 1 : 0;
      state.illness.weeks -= (1 + fast);
      if (state.illness.weeks <= 0) {
        var curedName = cureIllness(state);
        if (!cured) cured = curedName;
      }
    }
    // 이번 주에 막 걸린 병은 남은 주수를 실제 값으로 맞춘다
    if (illnessOnset && state.illness && state.illness.id === illnessOnset.id) {
      illnessOnset.weeks = Math.max(1, state.illness.weeks);
    }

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
      hospital: hospital, illness: illnessOnset, cured: cured, passive: passive,
      month: month, ending: ending, week: doneWeek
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
  function careStatus(state) {
    return {
      talk: !state.flags.talkedWeek,
      praise: !state.flags.praisedWeek,
      counsel: !state.flags.counselWeek && state.stats.affection >= B.careCounselAffection,
      counselLocked: state.stats.affection < B.careCounselAffection,
      gift: giftList(state).length > 0
    };
  }

  function careTalk(state, rng) {
    if (state.flags.talkedWeek) return { ok: false, reason: '이번 주에는 이미 이야기했어요.' };
    rng = rng || Math.random;
    var base = 0.7 + (rng() < 0.3 ? 0.5 : 0);
    var dA = base * clamp(1 - state.stats.affection / B.dimStart, 0.08, 1);
    var a = addStat(state.stats, 'affection', dA);
    var h = addStat(state.stats, 'happiness', 1);
    state.flags.talkedWeek = true;
    return { ok: true, kind: 'talk', affection: Math.round(a * 10) / 10, happiness: h, line: pickLine(state, rng) };
  }

  function carePraise(state, rng) {
    if (state.flags.praisedWeek) return { ok: false, reason: '이번 주에는 이미 칭찬했어요.' };
    rng = rng || Math.random;
    var tier = affectionTier(state);
    var tired = state.stats.stress >= 80 || state.stats.fatigue >= 80;
    var out = { ok: true, kind: 'praise', tired: tired, effects: {} };
    if (tired) {
      out.effects.affection = Math.round(addStat(state.stats, 'affection', 0.4) * 10) / 10;
      out.effects.happiness = Math.round(addStat(state.stats, 'happiness', 1) * 10) / 10;
      out.effects.stress = Math.round(addStat(state.stats, 'stress', -1) * 10) / 10;
      out.line = pickFrom(D.CARE_LINES.praiseTired, rng);
    } else {
      out.effects.confidence = Math.round(addStat(state.stats, 'confidence', gainAmount(state.stats, 'confidence', 2)) * 10) / 10;
      out.effects.happiness = Math.round(addStat(state.stats, 'happiness', 2) * 10) / 10;
      out.effects.affection = Math.round(addStat(state.stats, 'affection', 0.3 * clamp(1 - state.stats.affection / B.dimStart, 0.08, 1)) * 10) / 10;
      out.line = pickFrom(D.CARE_LINES.praise[tier], rng);
    }
    state.flags.praisedWeek = true;
    return out;
  }

  function careCounsel(state, rng) {
    rng = rng || Math.random;
    if (state.stats.affection < B.careCounselAffection) {
      return {
        ok: false, refuse: true,
        reason: '아직 마음을 열지 않았어요 (친밀도 ' + B.careCounselAffection + ' 필요)',
        line: pickFrom(D.CARE_LINES.counselRefuse, rng)
      };
    }
    if (state.flags.counselWeek) return { ok: false, reason: '이번 주에는 이미 상담했어요.' };
    var tier = affectionTier(state);
    var out = {
      ok: true, kind: 'counsel', effects: {
        stress: Math.round(addStat(state.stats, 'stress', -18) * 10) / 10,
        happiness: Math.round(addStat(state.stats, 'happiness', 3) * 10) / 10,
        affection: Math.round(addStat(state.stats, 'affection', 0.6) * 10) / 10
      },
      line: pickFrom(D.CARE_LINES.counsel[tier], rng)
    };
    state.flags.counselWeek = true;
    return out;
  }

  function giftList(state) {
    return D.ITEMS.filter(function (it) {
      return it.cat === 'gift' && (state.inventory[it.id] || 0) > 0;
    }).map(function (it) {
      return { id: it.id, name: it.name, count: state.inventory[it.id], price: it.price };
    });
  }

  function careGift(state, itemId, rng) {
    rng = rng || Math.random;
    var it = D.ITEM_MAP[itemId];
    if (!it || it.cat !== 'gift') return { ok: false, reason: '선물할 수 없는 물건이에요.' };
    var own = state.inventory[itemId] || 0;
    if (own <= 0) return { ok: false, reason: '가방에 그 선물이 없어요.' };
    var tier = affectionTier(state);
    var effects = {};
    Object.keys(it.gains || {}).forEach(function (k) {
      var v = it.gains[k];
      var amount = v >= 0 ? (k === 'affection' ? v * clamp(1 - state.stats.affection / B.dimStart, 0.08, 1) : gainAmount(state.stats, k, v)) : v;
      effects[k] = Math.round(addStat(state.stats, k, amount) * 10) / 10;
    });
    state.inventory[itemId] = own - 1;
    if (state.inventory[itemId] <= 0) delete state.inventory[itemId];
    state.flags.giftsWeek = (state.flags.giftsWeek || 0) + 1;
    return { ok: true, kind: 'gift', item: it, effects: effects, line: pickFrom(D.CARE_LINES.gift[tier], rng) };
  }

  function talk(state, rng) { return careTalk(state, rng); }

  /* ---------- 상점 ---------- */
  function buyItem(state, itemId) {
    var it = D.ITEM_MAP[itemId];
    if (!it) return { ok: false, reason: '그런 물건이 없어요.' };
    if (it.cat === 'decor' && (state.inventory[itemId] || 0) > 0) {
      return { ok: false, reason: '이미 가지고 있어요.' };
    }
    if (it.price > state.gold) {
      return { ok: false, reason: '소지금이 부족해요', need: it.price, gold: state.gold, missing: it.price - state.gold };
    }
    state.gold -= it.price;
    state.inventory[itemId] = (state.inventory[itemId] || 0) + 1;
    return { ok: true, item: it, gold: state.gold, count: state.inventory[itemId] };
  }

  function useItem(state, itemId) {
    var it = D.ITEM_MAP[itemId];
    if (!it) return { ok: false, reason: '그런 물건이 없어요.' };
    if (it.cat === 'decor') return { ok: false, reason: '꾸미기 아이템은 방에 놓여 있어요.' };
    if (it.cat === 'gift') return { ok: false, reason: '선물은 교감 화면에서 건네요.' };
    var own = state.inventory[itemId] || 0;
    if (own <= 0) return { ok: false, reason: '가방에 없어요.' };

    var effects = {};
    Object.keys(it.gains || {}).forEach(function (k) {
      effects[k] = Math.round(addStat(state.stats, k, it.gains[k]) * 10) / 10;
    });
    if (it.fatigue) effects.fatigue = addStat(state.stats, 'fatigue', it.fatigue);
    if (it.stress) effects.stress = addStat(state.stats, 'stress', it.stress);

    var cured = null;
    if (it.cure && state.illness) {
      var ok = it.cure === 'all' || it.cure.indexOf(state.illness.id) >= 0;
      if (ok) cured = cureIllness(state);
      else return { ok: false, reason: '이 약은 ' + (D.ILLNESS[state.illness.id] || {}).name + '에 듣지 않아요.', kept: true };
    }

    state.inventory[itemId] = own - 1;
    if (state.inventory[itemId] <= 0) delete state.inventory[itemId];
    return { ok: true, item: it, effects: effects, cured: cured };
  }

  function hasItem(state, itemId) { return (state.inventory[itemId] || 0) > 0; }

  /* ---------- 시뮬레이션 (밸런스 검증용, 실제 엔진 사용) ---------- */
  function autoCare(state, rng) {
    var notes = { talk: 0, praise: 0, counsel: 0, gift: 0, items: 0, cure: 0, decor: 0 };
    if (!state.flags.talkedWeek) { if (careTalk(state, rng).ok) notes.talk++; }
    if (!state.flags.praisedWeek) { if (carePraise(state, rng).ok) notes.praise++; }
    if (!state.flags.counselWeek && state.stats.affection >= B.careCounselAffection && state.stats.stress >= 50) {
      if (careCounsel(state, rng).ok) notes.counsel++;
    }
    // 피로·스트레스가 높으면 약과 간식을 사서 쓴다
    if (state.stats.fatigue >= 72 && state.gold >= 200) {
      if (!hasItem(state, 'vitamin') && state.gold >= 200) buyItem(state, 'vitamin');
      if (hasItem(state, 'vitamin') && state.stats.fatigue >= 78) { if (useItem(state, 'vitamin').ok) notes.items++; }
    }
    if (state.stats.stress >= 72 && state.gold >= 240) {
      if (!hasItem(state, 'calm')) buyItem(state, 'calm');
      if (hasItem(state, 'calm') && state.stats.stress >= 80) { if (useItem(state, 'calm').ok) notes.items++; }
    }
    if (state.illness && state.gold >= 260) {
      var illId = state.illness.id;
      if ((illId === 'burnout' || illId === 'ache' || illId === 'gastritis') && state.gold >= 360) {
        if (!hasItem(state, 'remedy')) buyItem(state, 'remedy');
        if (hasItem(state, 'remedy')) { if (useItem(state, 'remedy').ok) notes.cure++; }
      } else if (illId === 'cold') {
        if (!hasItem(state, 'coldmed')) buyItem(state, 'coldmed');
        if (hasItem(state, 'coldmed')) { if (useItem(state, 'coldmed').ok) notes.cure++; }
      }
    }
    // 친밀도가 낮으면 가끔 선물 (돈이 넉넉할 때)
    if (state.stats.affection < 88 && state.gold >= 340) {
      if (!hasItem(state, 'bouquet')) buyItem(state, 'bouquet');
      if (hasItem(state, 'bouquet')) { if (careGift(state, 'bouquet', rng).ok) notes.gift++; }
    }
    // 남는 돈은 방 꾸미기에 쓴다 (한 주에 하나)
    if (state.gold >= 340) {
      for (var i = 0; i < D.ITEMS.length; i++) {
        var dec = D.ITEMS[i];
        if (dec.cat !== 'decor' || hasItem(state, dec.id)) continue;
        if (state.gold >= 340 + dec.price) {
          if (buyItem(state, dec.id).ok) notes.decor = (notes.decor || 0) + 1;
          break;
        }
      }
    }
    return notes;
  }

  function simulate(strategy, seed) {
    var rng = makeRng(seed || 12345);
    var state = createState('노아');
    var weeks = 48 * B.totalYears;
    var restCount = 0, jobCount = 0, eduCount = 0, talkCount = 0;
    var care = { talk: 0, praise: 0, counsel: 0, gift: 0, items: 0, cure: 0, decor: 0 };
    var illWeeks = 0, illnesses = 0, hospitals = 0;

    while (state.week <= weeks) {
      var c = autoCare(state, rng);
      Object.keys(c).forEach(function (k) { care[k] += c[k]; });
      if (state.flags.talkedWeek) talkCount++;

      var pick = strategy(state);
      if (!pick) pick = 'rest';
      var check = checkAction(state, pick);
      if (!check.ok) {
        // 잠겼거나 몸이 아프거나 돈이 없으면 → 아르바이트 → 휴식
        pick = 'cafe';
        if (!checkAction(state, pick).ok) pick = 'rest';
      }
      if (state.illness) illWeeks++;
      var res = executeTurn(state, pick, rng);
      if (!res.ok) { res = executeTurn(state, 'rest', rng); }
      if (res.illness) illnesses++;
      if (res.hospital) hospitals++;
      var kind = res.action.kind;
      if (kind === 'rest') restCount++; else if (kind === 'job') jobCount++; else eduCount++;
    }
    var ending = judgeEnding(state);
    return {
      state: state, ending: ending, weeks: weeks,
      mix: { rest: restCount, job: jobCount, edu: eduCount },
      care: care, talk: talkCount, illnesses: illnesses, sickWeeks: illWeeks, hospitals: hospitals,
      stats: state.stats, gold: state.gold, reputation: state.flags.reputation,
      inventory: state.inventory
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
    rateFor: rateFor, canExecute: canExecute, checkAction: checkAction,
    unlockInfo: unlockInfo, isUnlocked: isUnlocked,
    executeTurn: executeTurn, settleMonth: settleMonth, judgeEnding: judgeEnding,
    moodOf: moodOf, affectionTier: affectionTier, pickLine: pickLine, pickFrom: pickFrom,
    statusLabel: statusLabel, faceFor: faceFor, faceForEvent: faceForEvent,
    talk: talk, careTalk: careTalk, carePraise: carePraise, careCounsel: careCounsel,
    careGift: careGift, careStatus: careStatus, giftList: giftList,
    buyItem: buyItem, useItem: useItem, hasItem: hasItem,
    illnessRisk: illnessRisk, rollIllness: rollIllness, cureIllness: cureIllness,
    decorItems: decorItems, applyDecorPassive: applyDecorPassive,
    simulate: simulate, makeRng: makeRng,
    totalGrowth: totalGrowth, gradeOf: gradeOf
  };
})(typeof window !== 'undefined' ? window : globalThis);
