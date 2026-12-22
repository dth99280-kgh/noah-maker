/* =========================================================
   NOAH MAKER — 게임 로직 (DOM 비의존, 시뮬레이션에서도 재사용)
   v0.2: 교육 9종·알바 8종 해금, 상점·아이템, 질병, 교감 4종
   v0.3: 지도·지역 7곳·NPC 7명·랜덤 이벤트·축제 4종·속마음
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
  function createState(name, loop) {
    var stats = {};
    D.STATS.forEach(function (s) { stats[s.key] = D.START_STATS[s.key]; });
    var loopCount = Math.floor(Number(loop));
    if (!isFinite(loopCount) || loopCount < 1) loopCount = 1;
    return {
      version: global.NM_STORE ? global.NM_STORE.SAVE_VERSION : 4,
      name: (name || '노아').trim().slice(0, 8) || '노아',
      loopCount: Math.min(99, loopCount),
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
      /* v0.9.0 — 업적: 달성 기록과 표시 중인 칭호, 누적 기록 카운터 */
      achievements: { unlocked: {}, title: null },
      counters: { turns: 0, planRuns: 0, edu: 0, job: 0, months: 0, careTalk: 0, carePraise: 0, careCounsel: 0, careGift: 0, pets: 0, bgm: 0 },
      /* v0.9.4 — 노아의 한 줄 일기 (성장 기록장) */
      diary: [],
      /* v0.9.5 — 주차별 성장 능력치 기록 (성장 그래프) */
      statHistory: [],
      /* v0.9.1 — 한 달 계획 저장 · 프리셋(최대 3개) · 지난 실행 계획 */
      monthPlan: { week: 1, actions: [] },
      monthPresets: [],
      lastMonthPlan: null,
      /* v0.9.8 — 꾸미기 프리셋 (내 코디 · 내 방 가구 각 최대 3개) */
      outfitPresets: [],
      roomPresets: [],
      world: {
        aff: {}, met: {}, talkWeek: {}, talkIdx: {}, stage: {},
        recent: [], festival: {}, visits: {}, outings: 0, heartWeek: 0
      },
      equipped: { outfit: 'outfit_basic', acc: null, furniture: [] },
      album: [],
      plus: null,
      slotMonthStart: snapshotGrowth(stats),
      ending: null,
      endingAt: null,
      startedAt: Date.now()
    };
  }

  function snapshotGrowth(stats) {
    var o = {};
    D.STATS.forEach(function (s) { if (s.group === 'growth') o[s.key] = stats[s.key]; });
    return o;
  }

  /* ---------- 2회차 계승 (New Game+) ---------- */
  var PLUS_BONUS = { gold: 100, stats: 3, reputation: 2 };

  /* v0.7.3 — 지금 시작하는 회차 (1회차=1, 계승으로 시작하면 2회차부터) */
  function loopNumber(plus) {
    if (!plus) return 1;
    var sum = (global.NM_STORE && global.NM_STORE.archive) ? global.NM_STORE.archive.summary() : null;
    var clears = sum && typeof sum.clears === 'number' ? sum.clears : 0;
    return Math.min(99, Math.max(D.BALANCE.loopUnlock || 2, clears + 1));
  }
  function loopOf(state) {
    var n = state && Math.floor(Number(state.loopCount));
    return isFinite(n) && n >= 1 ? Math.min(99, n) : 1;
  }
  function loopLabel(state) { return loopOf(state) + '회차'; }
  function isLoopRun(state) { return loopOf(state) >= (D.BALANCE.loopUnlock || 2); }

  /* v0.7.3 — 2회차 이상 1주차 시작: '이어진 인연' 축하 + 보너스 (한 번만) */
  function loopKickoff(state) {
    if (!state) return { ok: false, reason: '게임이 없어요.' };
    if (!isLoopRun(state)) return { ok: true, applied: false, loop: loopOf(state), reason: '1회차' };
    var f = state.flags || (state.flags = {});
    if (f.loopBonus) return { ok: true, applied: false, loop: loopOf(state), already: true };
    if (state.week !== 1) return { ok: true, applied: false, loop: loopOf(state), reason: '1주차가 아님' };
    var b = D.BALANCE.loopBonus || { gold: 100, reputation: 1 };
    f.loopBonus = true;
    state.gold = Math.max(0, state.gold + b.gold);
    f.reputation = clamp((f.reputation || 0) + b.reputation, 0, B.reputationMax);
    return {
      ok: true, applied: true, loop: loopOf(state), state: state,
      gold: b.gold, reputation: b.reputation,
      title: '이어진 인연',
      text: loopOf(state) + '회차가 시작됐어요. 지난 3년의 기억이 남아 있어요. 소지금 +' + b.gold + ' G · 평판 +' + b.reputation
    };
  }

  function createPlusState(name, loop) {
    var s = createState(name, loop || (D.BALANCE.loopUnlock || 2));
    s.gold = B.startGold + PLUS_BONUS.gold;
    ['intel', 'stamina', 'sense', 'creativity', 'charm', 'morality', 'social', 'confidence'].forEach(function (k) {
      s.stats[k] = clamp(s.stats[k] + PLUS_BONUS.stats, 0, 100);
    });
    s.flags.reputation = PLUS_BONUS.reputation;
    s.plus = { gold: PLUS_BONUS.gold, stats: PLUS_BONUS.stats, reputation: PLUS_BONUS.reputation };
    s.slotMonthStart = snapshotGrowth(s.stats);
    return s;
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

  /* =========================================================
     v0.8.0 — 일정 예상 미리보기 (이번 주 · 4주 계획)
     실제 executeTurn과 같은 공식(성공률·감쇠·피로·스트레스·행복 회귀·생활비·병원·자동 휴식)을
     세이브 상태를 건드리지 않고 계산한다.
     ========================================================= */
  function previewSim(state) {
    var sim = {
      stats: {}, gold: state.gold,
      illness: state.illness ? { id: state.illness.id, weeks: state.illness.weeks } : null,
      flags: { reputation: (state.flags && state.flags.reputation) || 0 }
    };
    D.STATS.forEach(function (s) { sim.stats[s.key] = state.stats[s.key]; });
    return sim;
  }
  function cloneSim(sim) {
    var o = { stats: {}, gold: sim.gold, illness: sim.illness ? { id: sim.illness.id, weeks: sim.illness.weeks } : null, flags: { reputation: sim.flags.reputation } };
    D.STATS.forEach(function (s) { o.stats[s.key] = sim.stats[s.key]; });
    return o;
  }

  /* factor: 1 = 성공, 0.35 = 아쉬움, null = 성공률로 가중한 기대값 */
  function previewStep(sim, action, factor, rate) {
    var out = { stats: {}, gold: 0 };
    var keep = factor == null ? (rate >= 1 ? 1 : rate) : factor;
    var lose = factor == null ? (rate >= 1 ? 0 : 1 - rate) : (1 - factor);
    Object.keys(action.gains).forEach(function (k) {
      if (!(k in sim.stats)) return;
      var base = action.gains[k];
      var amount;
      if (base >= 0) {
        var g = gainAmount(sim.stats, k, base);
        amount = factor == null ? g * (keep * 1 + lose * 0.35) : g * factor;
      } else {
        amount = base;
      }
      var before = sim.stats[k];
      sim.stats[k] = clamp(before + amount, 0, 100);
      var d = Math.round((sim.stats[k] - before) * 10) / 10;
      if (Math.abs(d) >= 0.1) out.stats[k] = d;
    });
    var goldDelta = 0;
    if (action.pay) {
      goldDelta += factor == null
        ? Math.round(action.pay * (keep + lose * 0.45))
        : (factor === 1 ? action.pay : Math.round(action.pay * 0.45));
    }
    if (action.cost) goldDelta -= action.cost;
    sim.gold = Math.max(0, sim.gold + goldDelta);
    out.gold = goldDelta;
    var f = addStat(sim.stats, 'fatigue', action.fatigue || 0);
    var st = addStat(sim.stats, 'stress', action.stress || 0);
    if (Math.abs(f) >= 0.1) out.stats.fatigue = Math.round(f * 10) / 10;
    if (Math.abs(st) >= 0.1) out.stats.stress = Math.round(st * 10) / 10;
    var target = clamp(30 + sim.stats.affection * 0.22 + (100 - sim.stats.stress) * 0.30 - sim.stats.fatigue * 0.18, 0, 100);
    var h = addStat(sim.stats, 'happiness', (target - sim.stats.happiness) * 0.22);
    if (Math.abs(h) >= 0.1) out.stats.happiness = Math.round(h * 10) / 10;
    return out;
  }

  function previewWarnings(state, action, rate, after, cost) {
    var w = [];
    if (rate < 0.6) w.push({ level: 'warn', text: '성공률이 ' + Math.round(rate * 100) + '%로 낮아요. 피로·스트레스를 먼저 풀면 올라가요.' });
    if (after.fatigue >= 100) w.push({ level: 'danger', text: '이대로면 피로가 100 — 다음 주는 자동으로 쉬게 돼요.' });
    else if (after.fatigue >= 90) w.push({ level: 'danger', text: '피로 ' + Math.round(after.fatigue) + ' — 다음 주에 병이 올 수 있어요.' });
    else if (after.fatigue >= 80) w.push({ level: 'warn', text: '피로 ' + Math.round(after.fatigue) + ' — 성공률이 크게 떨어져요.' });
    if (after.stress >= 100) w.push({ level: 'danger', text: '스트레스 100 — 병원비 ' + B.woundCost + ' G가 나가고 스트레스가 ' + B.woundedStress + '로 떨어져요.' });
    else if (after.stress >= 95) w.push({ level: 'danger', text: '스트레스 ' + Math.round(after.stress) + ' — 탈진으로 병이 확정이에요.' });
    else if (after.stress >= 80) w.push({ level: 'warn', text: '스트레스 ' + Math.round(after.stress) + ' — 상담이나 휴식이 필요해요.' });
    if (cost && after.gold < cost) w.push({ level: 'warn', text: '월말 생활비 ' + cost + ' G보다 소지금이 적어져요.' });
    return w;
  }

  function livingCostAt(week) {
    var d = dateOf(week);
    return B.livingCost + B.livingStep * (d.year - 1);
  }

  /* 이번 주 한 가지 일정의 예상 — 성공/아쉬움 두 갈래 + 합산 기대값 */
  function previewAction(state, actionId) {
    var chosen = D.ACTION_MAP[actionId];
    if (!chosen) return { ok: false, reason: '알 수 없는 일정이에요.' };
    var sim = previewSim(state);
    var action = chosen, forced = false;
    if (sim.stats.fatigue >= 100 && chosen.kind !== 'rest') { action = D.ACTION_MAP.rest; forced = true; }
    var rate = rateFor(sim, action);
    var okSim = cloneSim(sim), ngSim = cloneSim(sim), exSim = cloneSim(sim);
    var ok = previewStep(okSim, action, 1, rate);
    var ng = previewStep(ngSim, action, 0.35, rate);
    var ex = previewStep(exSim, action, null, rate);
    if (!action.cureAll && exSim.stats.stress >= 100) {
      var c = Math.min(exSim.gold, B.woundCost);
      exSim.gold -= c;
      exSim.stats.stress = Math.min(exSim.stats.stress, B.woundedStress);
      addStat(exSim.stats, 'fatigue', -20);
      addStat(exSim.stats, 'happiness', -8);
      ex.gold -= c;
      ex.hospital = { cost: c };
    }
    var d = dateOf(state.week);
    var monthCost = d.weekOfMonth === 4 ? livingCostAt(state.week) : 0;
    var after = {
      fatigue: Math.round(exSim.stats.fatigue), stress: Math.round(exSim.stats.stress),
      happiness: Math.round(exSim.stats.happiness), gold: exSim.gold,
      intel: Math.round(exSim.stats.intel), stamina: Math.round(exSim.stats.stamina)
    };
    var warnings = previewWarnings(state, action, rate, after, monthCost);
    if (monthCost) warnings.push({ level: 'info', text: '이번 주가 달의 마지막 주 — 생활비 ' + monthCost + ' G가 나가요.' });
    var risk = illnessRisk(exSim);
    if (risk.chance > 0) warnings.push({ level: 'danger', text: '이번 주 병에 걸릴 확률 ' + Math.round(risk.chance * 100) + '% (' + (D.ILLNESS[risk.id] ? D.ILLNESS[risk.id].name : '병') + ')' });
    return {
      ok: true, action: action, chosen: chosen, forced: forced, rate: rate,
      gold: { ok: ok.gold, fail: ng.gold, expect: ex.gold },
      stats: ok.stats, failStats: ng.stats, expectStats: ex.stats,
      after: after, monthCost: monthCost, warnings: warnings,
      unlocked: unlockInfo(state, chosen).ok
    };
  }

  /* 4주(4슬롯) 계획의 예상 — 주별 요약과 합계·누적 위험
     v0.9.2 — 칸 자리 유지: 잠겨서 비워 둔 칸(null)은 건너뛰지 않고 그 자리를 비운 채
     뒤 칸의 주차(생활비·축제 주간 등)를 그대로 계산한다. */
  function previewPlan(state, actionIds) {
    var slots = planCleanActions(actionIds);
    var filled = planFilledCount(slots);
    if (!filled) return { ok: true, empty: true, weeks: [], totals: {}, warnings: [], slots: 0, free: B.weeksPerMonth, holes: [] };
    var sim = previewSim(state);
    var startStats = {};
    D.STATS.forEach(function (s) { startStats[s.key] = sim.stats[s.key]; });
    var startGold = sim.gold;
    var weeks = [];
    var warnings = [];
    var holes = [];
    slots.forEach(function (id, i) {
      if (!id) {
        weeks[i] = null;
        holes.push(i + 1);
        warnings.push({ week: i + 1, level: 'warn', text: (i + 1) + '주차가 비어 있어요 — 그 칸을 채우면 이어서 실행할 수 있어요.' });
        return;
      }
      var week = state.week + i;
      var chosen = D.ACTION_MAP[id];
      var action = chosen, forced = false;
      if (sim.stats.fatigue >= 100 && chosen.kind !== 'rest') { action = D.ACTION_MAP.rest; forced = true; }
      var rate = rateFor(sim, action);
      var beforeGold = sim.gold;
      var res = previewStep(sim, action, null, rate);
      var hospital = null;
      if (!action.cureAll && sim.stats.stress >= 100) {
        var c = Math.min(sim.gold, B.woundCost);
        sim.gold -= c;
        sim.stats.stress = Math.min(sim.stats.stress, B.woundedStress);
        addStat(sim.stats, 'fatigue', -20);
        addStat(sim.stats, 'happiness', -8);
        hospital = c;
      }
      var monthCost = 0, short = false;
      if (dateOf(week).weekOfMonth === B.weeksPerMonth) {
        monthCost = livingCostAt(week);
        short = sim.gold < monthCost;
        sim.gold = Math.max(0, sim.gold - monthCost);
        if (short) { addStat(sim.stats, 'stress', 15); addStat(sim.stats, 'happiness', -10); }
      }
      var weekWarn = [];
      /* v0.8.2 — 한 번에 실행하면 멈추는 주간(대회·축제)을 미리 알려 준다 */
      var stopAt = null;
      var wState = state.world || {};
      (D.TOURNAMENTS || []).forEach(function (t) {
        if (t.week === week && !((wState.tournament || {})[t.id])) stopAt = 'tournament';
      });
      var festWeek = ((week - 1) % 48) + 1;
      (D.FESTIVALS || []).forEach(function (f) {
        if (f.week === festWeek) {
          var fkey = dateOf(week).year + ':' + f.id;
          if (!((wState.festival || {})[fkey])) stopAt = stopAt || 'festival';
        }
      });
      if (!unlockInfo(state, chosen).ok) weekWarn.push('지금은 잠긴 일정이에요.');
      if (forced) weekWarn.push('피로 100 — 자동 휴식으로 바뀌어요.');
      if (hospital) weekWarn.push('스트레스 100 — 병원비 ' + hospital + ' G.');
      if (short) weekWarn.push('생활비 ' + monthCost + ' G를 내지 못해 스트레스 +15.');
      if (sim.stats.fatigue >= 90) weekWarn.push('피로 ' + Math.round(sim.stats.fatigue) + ' — 병 위험.');
      if (sim.stats.stress >= 95) weekWarn.push('스트레스 ' + Math.round(sim.stats.stress) + ' — 탈진 확정.');
      if (stopAt) {
        var stopName = stopAt === 'tournament'
          ? ((D.TOURNAMENTS || []).filter(function (t) { return t.week === week; })[0] || {}).name
          : ((D.FESTIVALS || []).filter(function (f) { return f.week === festWeek; })[0] || {}).name;
        weekWarn.push((stopAt === 'tournament' ? '전국 대회' : '축제') + ' 주간' + (stopName ? ' (' + stopName + ')' : '') + ' — 한 번에 실행하면 이 주에서 멈춰요.');
      }
      weekWarn.forEach(function (t) { warnings.push({ week: i + 1, level: 'danger', text: (i + 1) + '주차 · ' + t }); });
      weeks[i] = {
        index: i + 1, week: week, actionId: action.id, name: action.name, short: action.short || action.name,
        forced: forced, rate: rate, stats: res.stats, gold: sim.gold - beforeGold, hospital: hospital,
        monthCost: monthCost, shortGold: short, stopAt: stopAt, after: { fatigue: Math.round(sim.stats.fatigue), stress: Math.round(sim.stats.stress), gold: sim.gold },
        note: weekWarn.join(' ')
      };
    });
    var totals = { stats: {}, gold: sim.gold - startGold, monthCost: 0 };
    D.STATS.forEach(function (s) {
      var v = Math.round((sim.stats[s.key] - startStats[s.key]) * 10) / 10;
      if (Math.abs(v) >= 0.1) totals.stats[s.key] = v;
    });
    weeks.forEach(function (w) { if (w) totals.monthCost += w.monthCost || 0; });
    var risk = illnessRisk(sim);
    if (risk.chance > 0) warnings.push({ week: 0, level: 'danger', text: '4주 뒤 병에 걸릴 확률 ' + Math.round(risk.chance * 100) + '%' });
    return {
      ok: true, weeks: weeks, totals: totals, warnings: warnings,
      after: { fatigue: Math.round(sim.stats.fatigue), stress: Math.round(sim.stats.stress), gold: sim.gold, happiness: Math.round(sim.stats.happiness) },
      slots: filled, free: B.weeksPerMonth - filled, holes: holes
    };
  }

  /* =========================================================
     v0.9.14 — ✨ 추천 일정 (한 달 계획 빈 칸 채우기)
     지금 상태(능력치 · 피로 · 스트레스 · 행복도 · 소지금 · 질병 · 해금 · 축제/대회 주)를
     보고 빈 칸에 넣을 활동을 고른다.
     - 난수를 쓰지 않는다: 같은 상태 · 같은 기존 칸이면 언제나 같은 추천이 나온다.
     - 기존에 고른 칸은 건드리지 않고, 빈 칸(또는 비워 둔 칸)만 고른다.
     - 한 칸 고를 때마다 그 주의 예상(성공률 가중 기대값 · 생활비 · 질병 경과)으로 상태를 굴려
       다음 칸은 그 결과를 보고 고른다.
     - 잠긴 활동 · 소지금이 모자란 활동 · 아플 때 힘쓰는 일 · 아프지 않을 때 병원은 checkAction으로 거른다.
     우선순위: 질병 → 피로 80+ → 스트레스 80+ → 축제·대회 주 → 소지금 적음 → 행복도 낮음 →
               가장 낮은 성장 능력치의 교육 → (대안) 알바 → 휴식
     ========================================================= */
  var RECOMMEND = { fatigue: 80, stress: 80, happiness: 45, minGold: 40 };

  function recState(sim, week) {
    return {
      week: week, gold: sim.gold, stats: sim.stats, illness: sim.illness,
      flags: { reputation: (sim.flags && sim.flags.reputation) || 0 }
    };
  }

  /* 한 칸을 실행한 뒤의 상태를 기대값으로 굴린다 (previewPlan과 같은 공식 + 질병 경과·생활비) */
  function recApplyStep(sim, action, week) {
    var act = action;
    if (sim.stats.fatigue >= 100 && act.kind !== 'rest') act = D.ACTION_MAP.rest;   // 피로 100이면 자동 휴식
    var rate = rateFor(recState(sim, week), act);
    previewStep(sim, act, null, rate);
    if (act.cureAll && sim.illness) { sim.illness = null; addStat(sim.stats, 'happiness', 3); }
    if (!act.cureAll && sim.stats.stress >= 100) {
      var c = Math.min(sim.gold, B.woundCost);
      sim.gold -= c;
      sim.stats.stress = Math.min(sim.stats.stress, B.woundedStress);
      addStat(sim.stats, 'fatigue', -20);
      addStat(sim.stats, 'happiness', -8);
    }
    if (sim.illness) {
      var ill = D.ILLNESS[sim.illness.id];
      if (ill) {
        addStat(sim.stats, 'fatigue', ill.fatiguePerWeek);
        addStat(sim.stats, 'happiness', ill.happinessPerWeek);
      }
      sim.illness.weeks -= (1 + (act.kind === 'rest' ? 1 : 0));   // 휴식은 회복을 앞당김
      if (sim.illness.weeks <= 0) { sim.illness = null; addStat(sim.stats, 'happiness', 3); }
    }
    if (dateOf(week).weekOfMonth === B.weeksPerMonth) {
      var cost = livingCostAt(week);
      var short = sim.gold < cost;
      sim.gold = Math.max(0, sim.gold - cost);
      if (short) { addStat(sim.stats, 'stress', 15); addStat(sim.stats, 'happiness', -10); }
    }
    return act;
  }

  /* 그 주가 축제·대회 주면 그 축제·대회 일정을 고른다 (이미 참가했거나 잠겼거나 돈이 모자라면 null) */
  function recEventPick(state, sim, week) {
    var w = state.world || {};
    var year = dateOf(week).year;
    var fw = ((week - 1) % 48) + 1;
    var st = recState(sim, week);
    for (var i = 0; i < D.FESTIVALS.length; i++) {
      var f = D.FESTIVALS[i];
      if (f.week !== fw) continue;
      if ((w.festival || {})[year + ':' + f.id]) continue;
      var fa = D.ACTION_MAP['fest_' + f.id];
      if (!fa || !checkAction(st, fa.id).ok) continue;
      return { id: fa.id, reason: 'festival', label: '축제 주라 ' + f.name };
    }
    for (var j = 0; j < D.TOURNAMENTS.length; j++) {
      var t = D.TOURNAMENTS[j];
      if (t.week !== week) continue;
      if ((w.tournament || {})[t.id]) continue;
      var ta = D.ACTION_MAP['tour_' + t.id];
      /* 대회 일정 액션에는 req가 따로 없고 대회 정보(t)의 req로 참가 조건을 본다 */
      if (!ta || !unlockInfo(st, t).ok || !checkAction(st, ta.id).ok) continue;
      return { id: ta.id, reason: 'tournament', label: '대회 주라 ' + t.name };
    }
    return null;
  }

  /* 지금 할 수 있는 알바 중 기대 급여(성공률 가중 · 실패해도 45%)가 가장 큰 것 */
  function recBestJob(st) {
    var best = null;
    D.JOB.forEach(function (a) {
      if (!checkAction(st, a.id).ok) return;
      var expect = a.pay * (0.45 + 0.55 * rateFor(st, a));
      if (!best || expect > best.expect + 1e-9) best = { action: a, expect: expect };
    });
    return best ? best.action : null;
  }

  /* 가장 낮은 성장 능력치를 올리는 교육 — 잠겼거나 돈이 모자란 교육은 건너뛴다 */
  function recBestEdu(st, sim) {
    var growth = D.STATS.filter(function (s) { return s.group === 'growth'; });
    var order = growth.map(function (s, i) { return { s: s, i: i, v: sim.stats[s.key] || 0 }; });
    order.sort(function (a, b) { return (a.v - b.v) || (a.i - b.i); });
    for (var o = 0; o < order.length; o++) {
      var key = order[o].s.key;
      var pickA = null, bestG = 0;
      for (var e = 0; e < D.EDU.length; e++) {
        var a = D.EDU[e];
        var g = a.gains[key] || 0;
        if (g <= bestG) continue;
        if (!checkAction(st, a.id).ok) continue;
        bestG = g; pickA = a;
      }
      if (pickA) return { action: pickA, key: key, statName: statName(key), gain: bestG };
    }
    return null;
  }

  function recommendPlan(state, existing) {
    if (!state || !state.stats) return { ok: false, reason: '아직 노아가 없어요.' };
    var total = planTotalWeeks();
    var wk = Math.max(1, Math.min(total + 1, parseInt(state.week, 10) || 1));
    var room = Math.max(0, total - wk + 1);
    var slots = Math.min(B.weeksPerMonth, room);
    var cur = planCleanActions(existing != null ? existing : ((state.monthPlan && state.monthPlan.actions) || []));
    if (slots <= 0) {
      return {
        ok: true, plan: cur, added: [], addedCount: 0, full: false, empty: true,
        slots: 0, room: 0, reasonLine: '', reason: '3년이 끝나 더 채울 칸이 없어요.'
      };
    }
    var plan = [];
    for (var i = 0; i < slots; i++) plan.push(cur[i] || null);
    var sim = previewSim(state);
    var added = [];
    var hadEmpty = false;
    for (var k = 0; k < slots; k++) {
      var week = wk + k;
      if (plan[k]) { recApplyStep(sim, D.ACTION_MAP[plan[k]], week); continue; }
      hadEmpty = true;
      var st = recState(sim, week);
      var pick = null;
      /* 1. 질병 — 병원(50 G)을 낼 수 있으면 병원, 아니면 휴식 */
      if (sim.illness) {
        if (checkAction(st, 'hospital').ok) pick = { id: 'hospital', reason: 'ill', label: '아파서 병원' };
        else pick = { id: 'rest', reason: 'ill', label: '아파서 휴식' };
      }
      /* 2. 피로·스트레스 80+ — 휴식 우선 */
      if (!pick && sim.stats.fatigue >= RECOMMEND.fatigue) pick = { id: 'rest', reason: 'fatigue', label: '피로가 높아 휴식' };
      if (!pick && sim.stats.stress >= RECOMMEND.stress) pick = { id: 'rest', reason: 'stress', label: '스트레스가 높아 휴식' };
      /* 3. 축제·대회 주 — 그 주의 축제·대회 일정 */
      if (!pick) pick = recEventPick(state, sim, week);
      /* 4. 소지금 적음 — 이번 달 안에 낼 생활비가 모자라거나 40 G 미만이면 알바 */
      if (!pick) {
        var needGold = 0;
        for (var h = k; h < slots; h++) {
          var hw = wk + h;
          if (dateOf(hw).weekOfMonth === B.weeksPerMonth) needGold = Math.max(needGold, livingCostAt(hw));
        }
        if (sim.gold < Math.max(needGold, RECOMMEND.minGold)) {
          var job = recBestJob(st);
          if (job) pick = { id: job.id, reason: 'money', label: '소지금이 적어 알바' };
        }
      }
      /* 5. 행복도 낮음 — 나들이(20 G), 못 가면 휴식 */
      if (!pick && sim.stats.happiness < RECOMMEND.happiness) {
        if (checkAction(st, 'outing').ok) pick = { id: 'outing', reason: 'happy', label: '행복도가 낮아 나들이' };
        else pick = { id: 'rest', reason: 'happy', label: '행복도가 낮아 휴식' };
      }
      /* 6. 가장 낮은 성장 능력치를 올리는 교육 */
      if (!pick) {
        var edu = recBestEdu(st, sim);
        if (edu) pick = { id: edu.action.id, reason: 'growth', label: edu.statName + '이 낮아 ' + edu.action.name };
      }
      /* 7. 교육을 하나도 못 고르면 알바 → 휴식 */
      if (!pick) {
        var job2 = recBestJob(st);
        if (job2) pick = { id: job2.id, reason: 'job', label: '교육 대신 알바' };
        else pick = { id: 'rest', reason: 'rest', label: '할 일이 없어 휴식' };
      }
      var act = D.ACTION_MAP[pick.id];
      if (!act) continue;
      plan[k] = act.id;
      added.push({
        slot: k, week: week, id: act.id, name: act.name, short: act.short || act.name,
        reason: pick.reason, label: pick.label
      });
      recApplyStep(sim, act, week);
    }
    var order = [], counts = {};
    added.forEach(function (x) {
      if (!counts[x.label]) { counts[x.label] = 0; order.push(x.label); }
      counts[x.label]++;
    });
    var reasonLine = order.map(function (l) { return l + ' ' + counts[l] + '칸'; }).join(', ');
    return {
      ok: true, plan: planCleanActions(plan), added: added, addedCount: added.length,
      full: !hadEmpty, empty: false, slots: slots, room: room, reasonLine: reasonLine
    };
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

  /* ---------- 꾸미기 (v0.4) ---------- */
  function equippedOf(state) {
    if (!state.equipped || typeof state.equipped !== 'object') state.equipped = {};
    var e = state.equipped;
    if (typeof e.outfit !== 'string' || !D.OUTFIT_MAP[e.outfit]) e.outfit = 'outfit_basic';
    if (e.acc != null && !D.ACC_MAP[e.acc]) e.acc = null;
    if (!Array.isArray(e.furniture)) e.furniture = [];
    var seen = {};
    e.furniture = e.furniture.filter(function (id) {
      var it = D.ITEM_MAP[id];
      if (!it || it.cat !== 'decor' || seen[id]) return false;
      seen[id] = true;
      return true;
    }).slice(0, D.FURNITURE_SLOTS);
    return e;
  }

  function owns(state, id) { return (state.inventory[id] || 0) > 0; }

  function ownsOutfit(state, id) {
    var o = D.OUTFIT_MAP[id];
    if (!o) return false;
    return !!o.owned0 || owns(state, id);
  }

  /* 홈 화면에 쓸 초상 — 장착한 옷의 전용 초상 (없으면 표정 초상) */
  function outfitPortrait(state) {
    var o = D.OUTFIT_MAP[equippedOf(state).outfit];
    return (o && o.wear) ? o.wear : null;
  }
  function portraitFor(state) {
    return outfitPortrait(state) || faceFor(state);
  }

  function equipOutfit(state, id) {
    var o = D.OUTFIT_MAP[id];
    if (!o) return { ok: false, reason: '그런 옷이 없어요.' };
    if (!ownsOutfit(state, id)) {
      return { ok: false, need: true, reason: '아직 가지고 있지 않아요. 상점 옷장에서 먼저 사 주세요.' };
    }
    equippedOf(state).outfit = id;
    return { ok: true, outfit: o, portrait: outfitPortrait(state) };
  }

  function equipAcc(state, id) {
    var e = equippedOf(state);
    if (id == null || id === '') { e.acc = null; return { ok: true, acc: null, unequipped: true }; }
    var a = D.ACC_MAP[id];
    if (!a) return { ok: false, reason: '그런 액세서리가 없어요.' };
    if (!owns(state, id)) return { ok: false, need: true, reason: '아직 가지고 있지 않아요. 상점 옷장에서 먼저 사 주세요.' };
    e.acc = id;
    return { ok: true, acc: a };
  }

  function placeFurniture(state, id) {
    var it = D.ITEM_MAP[id];
    if (!it || it.cat !== 'decor') return { ok: false, reason: '방에 놓을 수 있는 물건이 아니에요.' };
    if (!owns(state, id)) return { ok: false, need: true, reason: '아직 가지고 있지 않아요.' };
    var e = equippedOf(state);
    var i = e.furniture.indexOf(id);
    if (i >= 0) {
      e.furniture.splice(i, 1);
      return { ok: true, placed: false, item: it, furniture: e.furniture.slice() };
    }
    if (e.furniture.length >= D.FURNITURE_SLOTS) {
      return {
        ok: false, full: true, slots: D.FURNITURE_SLOTS,
        reason: '방에는 가구를 ' + D.FURNITURE_SLOTS + '개까지 놓을 수 있어요. 하나를 빼고 놓아 주세요.'
      };
    }
    e.furniture.push(id);
    return { ok: true, placed: true, item: it, furniture: e.furniture.slice() };
  }

  /* 빈 자리가 있으면 자동으로 놓는다 (구매·불러오기 직후) */
  function autoPlace(state, id) {
    var e = equippedOf(state);
    if (e.furniture.indexOf(id) >= 0) return false;
    if (e.furniture.length >= D.FURNITURE_SLOTS) return false;
    e.furniture.push(id);
    return true;
  }

  function furniturePlaced(state) {
    return equippedOf(state).furniture.map(function (id) { return D.ITEM_MAP[id]; }).filter(Boolean);
  }
  function accEquipped(state) {
    var id = equippedOf(state).acc;
    return id ? D.ACC_MAP[id] : null;
  }
  function outfitEquipped(state) {
    return D.OUTFIT_MAP[equippedOf(state).outfit] || D.OUTFIT_MAP.outfit_basic;
  }
  function dressSummary(state) {
    var e = equippedOf(state);
    var outfit = outfitEquipped(state), acc = accEquipped(state);
    var passive = {};
    [outfit, acc].forEach(function (it) {
      if (!it || !it.passive) return;
      Object.keys(it.passive).forEach(function (k) { passive[k] = Math.round(((passive[k] || 0) + it.passive[k]) * 10) / 10; });
    });
    return {
      outfit: outfit, acc: acc, furniture: furniturePlaced(state),
      slots: D.FURNITURE_SLOTS, free: Math.max(0, D.FURNITURE_SLOTS - e.furniture.length),
      portrait: outfitPortrait(state), passive: passive
    };
  }

  /* ---------- 방 꾸미기 아이템의 매주 효과 ---------- */
  function decorItems(state) {
    return D.ITEMS.filter(function (it) {
      return it.cat === 'decor' && (state.inventory[it.id] || 0) > 0;
    });
  }
  /* 매주 효과: 방에 놓은 가구 + 장착한 옷·액세서리 */
  function applyDecorPassive(state) {
    var applied = {};
    function put(it) {
      if (!it || !it.passive) return;
      Object.keys(it.passive).forEach(function (k) {
        var v = it.passive[k];
        if (k === 'fatigue' || k === 'stress' || k === 'happiness') {
          addStat(state.stats, k, v);
        } else {
          addStat(state.stats, k, v >= 0 ? gainAmount(state.stats, k, v) : v);
        }
        applied[k] = Math.round(((applied[k] || 0) + v) * 10) / 10;
      });
    }
    furniturePlaced(state).forEach(put);
    put(outfitEquipped(state));
    put(accEquipped(state));
    return applied;
  }

  /* =========================================================
     v0.9.8 — 꾸미기 프리셋 (내 코디 · 내 방 가구 각 최대 3개)
     - 내 코디: 지금 입은 의상 + 액세서리 조합 { name, outfit, acc, at }
     - 내 방: 지금 놓인 방 가구 배치 { name, furniture, at } (최대 4칸, 비어 있으면 저장 불가)
     - 이름은 12자, 빈 이름이면 「내 코디 N」·「내 방 N」 자동, 같은 이름이면 덮어쓰기
     ========================================================= */
  var OUTFIT_PRESET_MAX = 3;
  var OUTFIT_PRESET_NAME_MAX = 12;
  var ROOM_PRESET_MAX = 3;
  var ROOM_PRESET_NAME_MAX = 12;

  function presetNameClean(name, max) {
    return String(name == null ? '' : name).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max || OUTFIT_PRESET_NAME_MAX);
  }
  function presetAutoName(list, prefix) {
    var n = 1;
    while (list.some(function (p) { return p && p.name === prefix + ' ' + n; })) n++;
    return prefix + ' ' + n;
  }
  function cleanRoomFurniture(arr) {
    var out = [];
    if (!Array.isArray(arr)) return out;
    arr.forEach(function (id) {
      var it = D.ITEM_MAP[id];
      if (!it || it.cat !== 'decor') return;
      if (out.indexOf(id) >= 0) return;
      if (out.length >= D.FURNITURE_SLOTS) return;
      out.push(id);
    });
    return out;
  }
  function ensureOutfitPresets(state) {
    if (!state) return [];
    var out = [];
    var list = Array.isArray(state.outfitPresets) ? state.outfitPresets : [];
    list.forEach(function (p) {
      if (out.length >= OUTFIT_PRESET_MAX || !p || typeof p !== 'object') return;
      var nm = presetNameClean(p.name, OUTFIT_PRESET_NAME_MAX);
      if (!nm) return;
      if (typeof p.outfit !== 'string' || !D.OUTFIT_MAP[p.outfit]) return;
      var acc = (typeof p.acc === 'string' && D.ACC_MAP[p.acc]) ? p.acc : null;
      if (out.some(function (q) { return q.name === nm; })) return;
      out.push({ name: nm, outfit: p.outfit, acc: acc, at: Math.max(0, parseInt(p.at, 10) || 0) });
    });
    state.outfitPresets = out;
    return out;
  }
  function ensureRoomPresets(state) {
    if (!state) return [];
    var out = [];
    var list = Array.isArray(state.roomPresets) ? state.roomPresets : [];
    list.forEach(function (p) {
      if (out.length >= ROOM_PRESET_MAX || !p || typeof p !== 'object') return;
      var nm = presetNameClean(p.name, ROOM_PRESET_NAME_MAX);
      var furn = cleanRoomFurniture(p.furniture);
      if (!nm || !furn.length) return;
      if (out.some(function (q) { return q.name === nm; })) return;
      out.push({ name: nm, furniture: furn, at: Math.max(0, parseInt(p.at, 10) || 0) });
    });
    state.roomPresets = out;
    return out;
  }

  /* 지금 입은 옷 + 액세서리 조합을 코디 프리셋으로 보관 */
  function saveOutfitPreset(state, name) {
    if (!state) return { ok: false, reason: '게임이 없어요.' };
    var presets = ensureOutfitPresets(state);
    var nm = presetNameClean(name, OUTFIT_PRESET_NAME_MAX);
    if (!nm) nm = presetAutoName(presets, '내 코디');
    var e = equippedOf(state);
    var rec = { name: nm, outfit: e.outfit, acc: e.acc || null, at: Date.now() };
    var idx = -1;
    for (var i = 0; i < presets.length; i++) if (presets[i].name === nm) { idx = i; break; }
    if (idx >= 0) {
      presets[idx] = rec;
      return { ok: true, replaced: true, index: idx, preset: rec, presets: presets.slice() };
    }
    if (presets.length >= OUTFIT_PRESET_MAX) {
      return { ok: false, full: true, reason: '코디 프리셋은 ' + OUTFIT_PRESET_MAX + '개까지 보관할 수 있어요. 하나를 지우고 다시 저장해 주세요.' };
    }
    presets.push(rec);
    return { ok: true, replaced: false, index: presets.length - 1, preset: rec, presets: presets.slice() };
  }

  function deleteOutfitPreset(state, index) {
    if (!state) return { ok: false, reason: '게임이 없어요.' };
    var presets = ensureOutfitPresets(state);
    var i = parseInt(index, 10);
    if (!isFinite(i) || i < 0 || i >= presets.length) return { ok: false, reason: '그런 코디 프리셋이 없어요.' };
    var removed = presets.splice(i, 1)[0];
    return { ok: true, removed: removed, presets: presets.slice() };
  }

  /* v0.9.10 — 프리셋 이름 바꾸기 (공용 규칙)
     - 빈 이름 거부, 제어문자 제거·앞뒤 공백 정리·최대 12자
     - 다른 프리셋과 이름이 겹치면 덮어쓰지 않고 거부 (기존 save의 덮어쓰기와 다르다)
     - 지금 이름과 같은 이름이면 ok · changed:false로 그대로 둔다 */
  function renamePresetAt(presets, index, name, max, kindLabel) {
    var i = parseInt(index, 10);
    if (!isFinite(i) || i < 0 || i >= presets.length) {
      return { ok: false, missing: true, reason: '그런 ' + kindLabel + ' 프리셋이 없어요.' };
    }
    var nm = presetNameClean(name, max);
    if (!nm) return { ok: false, empty: true, reason: '이름을 입력해 주세요.' };
    var cur = presets[i];
    if (cur.name === nm) {
      return { ok: true, changed: false, index: i, oldName: cur.name, preset: cur, presets: presets.slice() };
    }
    for (var k = 0; k < presets.length; k++) {
      if (k !== i && presets[k].name === nm) {
        return {
          ok: false, duplicate: true, index: i, name: nm,
          reason: '「' + nm + '」 이름의 ' + kindLabel + ' 프리셋이 이미 있어요. 다른 이름을 써 주세요.'
        };
      }
    }
    var oldName = cur.name;
    cur.name = nm;
    return { ok: true, changed: true, index: i, oldName: oldName, preset: cur, presets: presets.slice() };
  }

  function renameOutfitPreset(state, index, name) {
    if (!state) return { ok: false, reason: '게임이 없어요.' };
    var presets = ensureOutfitPresets(state);
    return renamePresetAt(presets, index, name, OUTFIT_PRESET_NAME_MAX, '코디');
  }

  function renameRoomPreset(state, index, name) {
    if (!state) return { ok: false, reason: '게임이 없어요.' };
    var presets = ensureRoomPresets(state);
    return renamePresetAt(presets, index, name, ROOM_PRESET_NAME_MAX, '방');
  }

  /* 코디 프리셋 적용 — 보유 중인 옷·액세서리만 입고, 못 입은 것은 missing으로 돌려준다.
     - 옷을 아직 가지고 있지 않으면 지금 입은 옷을 그대로 둔다.
     - 액세서리가 아직 없으면 액세서리만 빼고 입는다 (프리셋의 짝을 그대로 따라간다). */
  function applyOutfitPreset(state, index) {
    if (!state) return { ok: false, reason: '게임이 없어요.' };
    var presets = ensureOutfitPresets(state);
    var i = parseInt(index, 10);
    var p = (isFinite(i) && i >= 0 && i < presets.length) ? presets[i] : null;
    if (!p) return { ok: false, reason: '그런 코디 프리셋이 없어요.' };
    var e = equippedOf(state);
    var missing = [];
    var outfitSkipped = null, accSkipped = null;
    var o = D.OUTFIT_MAP[p.outfit];
    if (o && ownsOutfit(state, p.outfit)) {
      e.outfit = p.outfit;
    } else {
      outfitSkipped = o ? o.name : '알 수 없는 옷';
      missing.push({ kind: 'outfit', id: p.outfit, name: outfitSkipped });
    }
    if (p.acc) {
      var a = D.ACC_MAP[p.acc];
      if (a && owns(state, p.acc)) {
        e.acc = p.acc;
      } else {
        e.acc = null;
        accSkipped = a ? a.name : '알 수 없는 액세서리';
        missing.push({ kind: 'acc', id: p.acc, name: accSkipped });
      }
    } else {
      e.acc = null;
    }
    return {
      ok: true, index: i, preset: p, partial: missing.length > 0, missing: missing,
      outfitSkipped: outfitSkipped, accSkipped: accSkipped,
      outfit: outfitEquipped(state), acc: accEquipped(state), portrait: outfitPortrait(state)
    };
  }

  /* 지금 놓인 방 가구 배치(최대 4칸)를 방 프리셋으로 보관 */
  function saveRoomPreset(state, name) {
    if (!state) return { ok: false, reason: '게임이 없어요.' };
    var presets = ensureRoomPresets(state);
    var furn = cleanRoomFurniture(equippedOf(state).furniture);
    if (!furn.length) return { ok: false, reason: '저장할 방 배치가 비어 있어요. 가구를 먼저 하나 이상 놓아 주세요.' };
    var nm = presetNameClean(name, ROOM_PRESET_NAME_MAX);
    if (!nm) nm = presetAutoName(presets, '내 방');
    var rec = { name: nm, furniture: furn, at: Date.now() };
    var idx = -1;
    for (var i = 0; i < presets.length; i++) if (presets[i].name === nm) { idx = i; break; }
    if (idx >= 0) {
      presets[idx] = rec;
      return { ok: true, replaced: true, index: idx, preset: rec, presets: presets.slice() };
    }
    if (presets.length >= ROOM_PRESET_MAX) {
      return { ok: false, full: true, reason: '방 프리셋은 ' + ROOM_PRESET_MAX + '개까지 보관할 수 있어요. 하나를 지우고 다시 저장해 주세요.' };
    }
    presets.push(rec);
    return { ok: true, replaced: false, index: presets.length - 1, preset: rec, presets: presets.slice() };
  }

  function deleteRoomPreset(state, index) {
    if (!state) return { ok: false, reason: '게임이 없어요.' };
    var presets = ensureRoomPresets(state);
    var i = parseInt(index, 10);
    if (!isFinite(i) || i < 0 || i >= presets.length) return { ok: false, reason: '그런 방 프리셋이 없어요.' };
    var removed = presets.splice(i, 1)[0];
    return { ok: true, removed: removed, presets: presets.slice() };
  }

  /* 방 프리셋 적용 — 보유 중인 가구만 놓는다. 보유 중인 가구가 하나도 없으면
     지금 방을 그대로 두고 ok:false로 돌려준다. */
  function applyRoomPreset(state, index) {
    if (!state) return { ok: false, reason: '게임이 없어요.' };
    var presets = ensureRoomPresets(state);
    var i = parseInt(index, 10);
    var p = (isFinite(i) && i >= 0 && i < presets.length) ? presets[i] : null;
    if (!p) return { ok: false, reason: '그런 방 프리셋이 없어요.' };
    var list = cleanRoomFurniture(p.furniture);
    var ownedIds = [], missing = [];
    list.forEach(function (id) {
      var it = D.ITEM_MAP[id];
      if (owns(state, id)) ownedIds.push(id);
      else missing.push({ kind: 'furniture', id: id, name: it ? it.name : id });
    });
    if (!ownedIds.length) {
      return {
        ok: false, none: true, index: i, preset: p, missing: missing,
        reason: '아직 가지고 있지 않은 가구라 방을 바꾸지 않았어요.'
      };
    }
    equippedOf(state).furniture = ownedIds.slice(0, D.FURNITURE_SLOTS);
    return {
      ok: true, index: i, preset: p, partial: missing.length > 0, missing: missing,
      furniture: equippedOf(state).furniture.slice(), items: furniturePlaced(state)
    };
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

    // 평판 (아르바이트 성공) — 알바로는 B.jobRepMax까지, 그 위는 축제·무대에서만
    var repCapped = false;
    if (action.kind === 'job') {
      state.flags.jobsDone = (state.flags.jobsDone || 0) + 1;
      if (success) {
        var repNow = state.flags.reputation || 0;
        if (repNow < B.jobRepMax) state.flags.reputation = clamp(repNow + 1, 0, B.reputationMax);
        else repCapped = true;
      }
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
    /* v0.9.1 — 세이브에 담아 둔 한 달 계획도 주차를 따라간다 (지난 주차 칸은 덜어 낸다) */
    if (state.monthPlan && Array.isArray(state.monthPlan.actions) && state.monthPlan.actions.length) syncMonthPlan(state);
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
      ensureCounters(state).months += 1;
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
    /* v0.9.0 — 업적 진행도용 누적 기록 */
    var acnt = ensureCounters(state);
    acnt.turns += 1;
    if (!forced && action.kind === 'edu') acnt.edu += 1;
    if (!forced && action.kind === 'job') acnt.job += 1;
    /* v0.9.4 — 노아의 한 줄 일기: 그 주의 활동·결과·컨디션·계절을 한 줄로 남긴다 */
    var diaryEntry = writeTurnDiary(state, action, { week: doneWeek, success: success, forced: forced });
    /* v0.9.5 — 주차별 성장 능력치 스냅샷 (성장 그래프) */
    var statEntry = recordStatHistory(state, doneWeek);

    // 엔딩 판정
    var ending = null;
    if (state.week > 48 * B.totalYears) {
      ending = judgeEnding(state);
      state.ending = ending.id;
    }

    return {
      ok: true, action: action, chosen: chosen, forced: forced, success: success,
      rate: rate, deltas: deltas, goldDelta: goldDelta, event: event, repCapped: repCapped,
      hospital: hospital, illness: illnessOnset, cured: cured, passive: passive,
      month: month, ending: ending, week: doneWeek, diaryEntry: diaryEntry,
      statEntry: statEntry
    };
  }

  /* =========================================================
     v0.8.2 — 한 달(4주) 계획 한 번에 실행
     한 주씩 실제 executeTurn을 그대로 연속으로 탄다. 도중에 선택이 필요한
     순간(마을 이야기·주말 이야기·대회/축제 주간·졸업/엔딩·실행 불가)에는
     그 주차에서 안전하게 멈추고, 남은 계획(remaining)을 그대로 돌려준다.
     ========================================================= */
  function runPlanStopCheck(state, actionId) {
    if (state.week > 48 * B.totalYears) {
      return { stopped: 'finished', stopReason: '3년이 이미 끝났어요.', stopText: '3년이 이미 끝났어요.' };
    }
    var tour = tournamentDue ? tournamentDue(state) : null;
    if (tour) {
      var ts = tournamentStatus(state, tour);
      if (!ts.done) {
        return {
          stopped: 'tournament', stopReason: '전국 대회 주간',
          stopText: tour.name + '가 열리는 주간이에요',
          stopObject: { kind: 'tournament', id: tour.id, name: tour.name }
        };
      }
    }
    var fes = festivalDue ? festivalDue(state) : null;
    if (fes) {
      var fs = festivalStatus(state, fes);
      if (!fs.done) {
        return {
          stopped: 'festival', stopReason: '축제 주간',
          stopText: fes.name + '가 열리는 주간이에요',
          stopObject: { kind: 'festival', id: fes.id, name: fes.name }
        };
      }
    }
    var chk = checkAction(state, actionId);
    if (!chk.ok) {
      var why = (chk.reason || '실행할 수 없어요') + (chk.need ? ' (' + chk.need + ' G 필요)' : '');
      return { stopped: 'blocked', stopReason: why, stopText: why };
    }
    return null;
  }

  function runPlan(state, actionIds, opts) {
    opts = opts || {};
    var rng = opts.rng || Math.random;
    /* v0.9.2 — 칸 자리 유지: 비워 둔 칸(null)은 그 자리에서 안전하게 멈춘다 */
    var ids = planCleanActions(actionIds);
    if (!planFilledCount(ids)) return { ok: false, reason: '계획이 비어 있어요.' };
    var ech = (typeof opts.eventChance === 'number') ? opts.eventChance : undefined;
    var wch = (typeof opts.weekendChance === 'number') ? opts.weekendChance : undefined;
    var startStats = {};
    D.STATS.forEach(function (s) { startStats[s.key] = state.stats[s.key]; });
    var startGold = state.gold;
    var startWeek = state.week;
    var out = {
      ok: true, ran: [], executed: 0, stopped: null, stopIndex: -1,
      stopReason: '', stopText: '', stopObject: null,
      pendingEvent: null, pendingWeekend: null, ending: null, month: null,
      lastRes: null, lastSnap: null,
      start: { week: startWeek, gold: startGold, stats: startStats },
      totals: { stats: {}, gold: 0, monthCost: 0, monthShort: 0 },
      after: null, remaining: []
    };
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i];
      if (!id) {
        out.stopped = 'empty'; out.stopIndex = i;
        out.stopReason = (i + 1) + '주차 칸이 비어 있어요';
        out.stopText = (i + 1) + '주차 칸이 비어 있어요 — 그 칸을 채운 뒤 이어서 실행하세요';
        break;
      }
      var stop = runPlanStopCheck(state, id);
      if (stop) {
        out.stopped = stop.stopped; out.stopIndex = i;
        out.stopReason = stop.stopReason; out.stopText = stop.stopText || stop.stopReason;
        out.stopObject = stop.stopObject || null;
        break;
      }
      var snap = { stats: {}, gold: state.gold };
      D.STATS.forEach(function (s) { snap.stats[s.key] = state.stats[s.key]; });
      var res = executeTurn(state, id, rng);
      if (!res.ok) {
        out.stopped = 'blocked'; out.stopIndex = i;
        out.stopReason = res.reason || '실행할 수 없어요';
        out.stopText = out.stopReason;
        break;
      }
      var entry = {
        index: i + 1, week: res.week, label: dateLabel(res.week),
        actionId: res.action.id, actionName: res.action.name,
        chosenId: id, chosenName: (D.ACTION_MAP[id] || res.action).name,
        forced: !!res.forced, success: !!res.success, rate: res.rate,
        deltas: res.deltas || {}, goldDelta: res.goldDelta || 0,
        event: res.event ? res.event.text : null,
        hospital: res.hospital || null, illness: res.illness || null, cured: res.cured || null,
        monthCost: res.month ? res.month.cost : 0,
        monthShort: !!(res.month && res.month.short),
        monthInfo: res.month ? {
          year: res.month.year, month: res.month.month, cost: res.month.cost,
          grade: res.month.grade, score: res.month.score, short: !!res.month.short
        } : null,
        ending: !!res.ending, notes: [], trigger: null
      };
      if (res.forced) entry.notes.push('피로 100 — 자동 휴식으로 쉬었어요.');
      if (res.event) entry.notes.push(res.event.text);
      if (res.hospital) entry.notes.push('스트레스 100 — 병원비 ' + res.hospital.cost + ' G' + (res.hospital.short ? ' (가진 돈 전부)' : ''));
      if (res.illness) entry.notes.push(res.illness.name + '에 걸렸어요 (' + res.illness.weeks + '주)');
      if (res.cured) entry.notes.push(res.cured + '이(가) 나았어요.');
      if (res.month) {
        entry.notes.push(res.month.month + '월 결산 · 생활비 ' + res.month.cost + ' G · ' + res.month.grade + '등급');
        if (res.month.short) entry.notes.push('생활비를 내지 못해 스트레스 +15 · 행복 -10');
      }
      out.ran.push(entry);
      out.executed = out.ran.length;
      out.lastRes = res;
      out.lastSnap = snap;
      if (res.ending) {
        out.ending = res.ending;
        out.stopped = 'ending'; out.stopIndex = i;
        out.stopReason = '졸업할 때가 됐어요'; out.stopText = '3년이 끝나 졸업할 때가 됐어요';
        entry.trigger = { kind: 'ending', id: res.ending.id };
        entry.notes.push('3년이 끝나 졸업할 때가 됐어요.');
        break;
      }
      var ev = rollStoryEvent(state, rng, ech);
      if (ev) {
        out.pendingEvent = ev;
        out.stopped = 'event'; out.stopIndex = i;
        out.stopReason = '마을 이야기 「' + ev.title + '」';
        out.stopText = '마을 이야기 「' + ev.title + '」가 도착했어요';
        entry.trigger = { kind: 'story', id: ev.id, title: ev.title };
        entry.notes.push('마을 이야기 「' + ev.title + '」 도착');
        break;
      }
      if (state.week <= 48 * B.totalYears) {
        var wev = rollWeekendEvent(state, rng, wch);
        if (wev) {
          state.flags.weekendPending = { id: wev.id, week: res.week };
          state.flags.weekendResult = null;
          out.pendingWeekend = wev;
          out.stopped = 'weekend'; out.stopIndex = i;
          out.stopReason = '주말 이야기 「' + wev.title + '」';
          out.stopText = '주말 이야기 「' + wev.title + '」가 열렸어요';
          entry.trigger = { kind: 'weekend', id: wev.id, title: wev.title };
          entry.notes.push('주말 이야기 「' + wev.title + '」 열림');
          break;
        }
      }
    }
    out.remaining = ids.slice(out.executed);
    out.month = (out.lastRes && out.lastRes.month) ? out.lastRes.month : null;
    D.STATS.forEach(function (s) {
      var v = Math.round((state.stats[s.key] - startStats[s.key]) * 10) / 10;
      if (Math.abs(v) >= 0.1) out.totals.stats[s.key] = v;
    });
    out.totals.gold = state.gold - startGold;
    out.ran.forEach(function (e) {
      out.totals.monthCost += e.monthCost || 0;
      if (e.monthShort) out.totals.monthShort += 1;
    });
    out.after = {
      week: state.week, label: dateLabel(state.week), gold: state.gold,
      fatigue: Math.round(state.stats.fatigue), stress: Math.round(state.stats.stress),
      happiness: Math.round(state.stats.happiness)
    };
    /* v0.9.0 — 한 달 4주를 끝까지 한 번에 실행하면 1회로 센다 */
    if (out.executed >= B.weeksPerMonth) ensureCounters(state).planRuns += 1;
    /* v0.9.1 — 이번에 실행한 계획을 '지난 계획'으로 기억한다 (지난 계획 불러오기용) */
    if (out.ran.length > 0) rememberLastMonthPlan(state, ids, startWeek);
    return out;
  }

  /* =========================================================
     v0.9.4 — 노아의 한 줄 일기 (성장 기록장)
     한 주를 실행할 때마다 그 활동·성공/실패·컨디션(피로·스트레스·행복)·계절에 맞는
     1인칭 한 줄 일기를 state.diary에 자동으로 남긴다. 문장 고르기는 rng를 쓰지 않고
     (밸런스 시뮬레이션의 난수 순서를 건드리지 않도록) 그 활동을 해 온 횟수와 주차로
     돌려 쓴다. 아르바이트·교육·휴식·병원·외출·축제·전국 대회·유적 탐험을 다룬다.
     ========================================================= */
  var DIARY_MAX = (D.DIARY && D.DIARY.max) || 144;
  var DIARY_KINDS = { edu: true, job: true, rest: true, outing: true, festival: true, tournament: true, dungeon: true };
  var DIARY_KIND_LABEL = { edu: '교육', job: '알바', rest: '휴식', outing: '외출', festival: '축제', tournament: '전국 대회', dungeon: '유적 탐험' };

  function diaryOf(state) {
    if (!state || typeof state !== 'object') return [];
    if (!Array.isArray(state.diary)) state.diary = [];
    return state.diary;
  }
  function diaryPick(pool, idx) {
    if (!pool || !pool.length) return '';
    var n = pool.length;
    idx = Math.floor(Math.abs(Number(idx) || 0)) % n;
    return pool[idx];
  }
  function diarySeasonOf(week) { return dateOf(week).season; }
  function diaryYearOf(week) { return dateOf(week).year; }
  function diaryMoodEmoji(key) {
    var m = D.DIARY && D.DIARY.moods && D.DIARY.moods[key];
    return m ? m.emoji : '🙂';
  }
  function diaryMoodLabel(key) {
    var m = D.DIARY && D.DIARY.moods && D.DIARY.moods[key];
    return m ? m.label : '차분한';
  }
  function diaryTagFor(action, kind) {
    if (!action) return '일정';
    if (action.id === 'hospital') return '병원 · 병원 가기';
    if (action.id === 'outing') return '외출 · 나들이';
    var k = kind || action.kind;
    var label = DIARY_KIND_LABEL[k] || '일정';
    return label + ' · ' + (action.name || action.short || '일정');
  }
  function diaryUsed(state, key) {
    var d = diaryOf(state), n = 0;
    for (var i = 0; i < d.length; i++) if (d[i] && d[i].key === key) n++;
    return n;
  }
  /* 그 주를 마친 뒤 컨디션에 맞는 꼬리 한 문장 (피곤 높음 · 긴장 높음 · 행복 높음) */
  function diaryTailOf(state, seq, week) {
    var T = (D.DIARY && D.DIARY.tails) || {};
    var st = (state && state.stats) || {};
    if ((st.fatigue || 0) >= 78) return diaryPick(T.tired, seq + (week || 0));
    if ((st.stress || 0) >= 72) return diaryPick(T.tense, seq + (week || 0));
    if ((st.happiness || 0) >= 72) return diaryPick(T.happy, seq + (week || 0));
    return '';
  }
  function diaryCompose(state, key, bucket, week, seq) {
    var DD = D.DIARY || {};
    var season = diarySeasonOf(week);
    var opens = (DD.opens && DD.opens[season]) || [];
    var poolObj = (DD.actions && DD.actions[key]) || null;
    var pool = poolObj ? (poolObj[bucket] || poolObj.ok || []) : [];
    var mains = pool.length ? pool : ['오늘도 하루를 무사히 보냈어요.'];
    var main = diaryPick(mains, seq);
    var open = diaryPick(opens, seq + week);
    var tail = bucket === 'ok' ? diaryTailOf(state, seq, week) : '';
    return open + main + (tail ? ' ' + tail : '');
  }
  /* 같은 활동에서 최근에 쓴 문장과 똑같아지지 않게 한 칸씩 돌려 가며 고른다 */
  function diaryUniqueText(state, key, bucket, week, seq) {
    var text = diaryCompose(state, key, bucket, week, seq);
    var d = diaryOf(state);
    var seen = {};
    for (var i = Math.max(0, d.length - 24); i < d.length; i++) if (d[i] && d[i].text) seen[d[i].text] = true;
    var attempt = 1;
    while (seen[text] && attempt <= 12) {
      text = diaryCompose(state, key, bucket, week, seq + attempt);
      attempt += 1;
    }
    return text;
  }
  function diaryPush(state, entry) {
    var d = diaryOf(state);
    d.push(entry);
    while (d.length > DIARY_MAX) d.shift();
    return entry;
  }
  function diaryWeeklyMood(state, kind, opts) {
    var st = (state && state.stats) || {};
    if (opts.forced) return 'sleepy';
    if (!opts.success) return 'down';
    if ((st.fatigue || 0) >= 78) return 'tired';
    if ((st.stress || 0) >= 72) return 'tense';
    if ((st.happiness || 0) >= 72) return 'happy';
    if (kind === 'rest' || kind === 'outing') return 'relief';
    if (kind === 'festival' || kind === 'tournament') return 'excited';
    if (kind === 'dungeon') return 'brave';
    return 'proud';
  }
  function diaryRankMood(kind, rank) {
    if (kind === 'festival') {
      if (rank === 'S') return 'excited';
      if (rank === 'A') return 'happy';
      if (rank === 'B') return 'proud';
      if (rank === 'C') return 'calm';
      return 'down';
    }
    if (rank === 1) return 'excited';
    if (rank === 2) return 'happy';
    return 'proud';
  }
  function writeTurnDiary(state, action, opts) {
    if (!action) return null;
    var week = Math.min(48 * B.totalYears, Math.max(1, opts.week || 1));
    var kind = action.id === 'outing' ? 'outing' : action.kind;
    if (!DIARY_KINDS[kind]) kind = 'rest';
    var key = action.id;
    var forced = !!opts.forced;
    var success = !!opts.success;
    var bucket = forced ? 'forced' : (success ? 'ok' : 'fail');
    var seq = diaryUsed(state, key);
    var text = diaryUniqueText(state, key, bucket, week, seq);
    var moodKey = diaryWeeklyMood(state, kind, opts);
    var entry = {
      id: 'w' + week + '-' + key + '-' + seq,
      week: week, year: diaryYearOf(week), season: diarySeasonOf(week),
      kind: kind, action: key, key: key, region: null,
      tag: diaryTagFor(action, kind),
      mood: diaryMoodEmoji(moodKey), moodKey: moodKey,
      success: success, forced: forced,
      text: text
    };
    return diaryPush(state, entry);
  }
  /* 지역 외출(executeOuting) — 지역 이름과 처음 만난 사람을 일기에 반영 */
  function refineOutingDiary(state, entry, region, meet) {
    if (!entry || !region) return entry;
    var DD = D.DIARY || {};
    var d = diaryOf(state);
    var seq = 0;
    for (var i = 0; i < d.length; i++) {
      if (d[i] && d[i] !== entry && d[i].action === 'outing' && d[i].region === region.id) seq++;
    }
    var opens = (DD.opens && DD.opens[entry.season]) || [];
    var open = diaryPick(opens, seq + entry.week);
    var lines = (DD.regions && DD.regions[region.id]) || (DD.actions && DD.actions.outing && DD.actions.outing.ok) || [];
    var main = diaryPick(lines, seq);
    var tail = diaryTailOf(state, seq, entry.week);
    var text = open + main + (tail ? ' ' + tail : '');
    if (meet && meet.npc) {
      text += meet.first
        ? ' 「' + meet.npc.name + '」라는 사람을 처음 만났어요!'
        : ' 「' + meet.npc.name + '」에게 반갑게 인사했어요.';
    }
    entry.kind = 'outing';
    entry.action = 'outing';
    entry.key = 'outing:' + region.id;
    entry.region = region.id;
    entry.tag = '외출 · ' + region.name;
    entry.text = text;
    var moodKey = diaryWeeklyMood(state, 'outing', { success: entry.success, forced: entry.forced });
    if (meet && meet.first && !entry.forced) moodKey = 'happy';
    entry.moodKey = moodKey;
    entry.mood = diaryMoodEmoji(moodKey);
    return entry;
  }
  /* 축제(participateFestival) — 등급(S~D)에 맞는 문장과 기분으로 다듬는다 */
  function refineFestivalDiary(state, entry, fest, rank) {
    if (!entry || !fest) return entry;
    var DD = D.DIARY || {};
    var key = 'fest:' + fest.id;
    var seq = diaryUsed(state, key);
    var pool = (DD.festival && DD.festival[rank]) || (DD.actions && DD.actions['fest_' + fest.id] && DD.actions['fest_' + fest.id].ok) || [];
    var main = diaryPick(pool, seq).replace(/\{name\}/g, fest.name);
    var opens = (DD.opens && DD.opens[entry.season]) || [];
    var open = diaryPick(opens, seq + entry.week);
    var moodKey = diaryRankMood('festival', rank);
    var tail = moodKey === 'down' ? '' : diaryTailOf(state, seq, entry.week);
    entry.kind = 'festival';
    entry.action = 'fest_' + fest.id;
    entry.key = key;
    entry.tag = '축제 · ' + fest.name;
    entry.rank = rank;
    entry.text = open + main + (tail ? ' ' + tail : '');
    entry.moodKey = moodKey;
    entry.mood = diaryMoodEmoji(moodKey);
    return entry;
  }
  /* 전국 대회(participateTournament) — 1~3위에 맞는 문장과 기분으로 다듬는다 */
  function refineTournamentDiary(state, entry, tour, rank) {
    if (!entry || !tour) return entry;
    var DD = D.DIARY || {};
    var key = 'tour:' + tour.id;
    var seq = diaryUsed(state, key);
    var pool = (DD.tournament && DD.tournament[String(rank)]) || (DD.actions && DD.actions['tour_' + tour.id] && DD.actions['tour_' + tour.id].ok) || [];
    var main = diaryPick(pool, seq).replace(/\{name\}/g, tour.name);
    var opens = (DD.opens && DD.opens[entry.season]) || [];
    var open = diaryPick(opens, seq + entry.week);
    var moodKey = diaryRankMood('tournament', rank);
    var tail = moodKey === 'down' ? '' : diaryTailOf(state, seq, entry.week);
    entry.kind = 'tournament';
    entry.action = 'tour_' + tour.id;
    entry.key = key;
    entry.tag = '전국 대회 · ' + tour.name;
    entry.rank = rank;
    entry.text = open + main + (tail ? ' ' + tail : '');
    entry.moodKey = moodKey;
    entry.mood = diaryMoodEmoji(moodKey);
    return entry;
  }
  /* 유적 탐험(dungeonFinish · dungeonLeave) — 정복·심층 정복·패배·후퇴를 일기에 남긴다 */
  function writeDungeonDiary(state, run, how) {
    if (!run || run.diaryLogged) return null;
    run.diaryLogged = true;
    var DD = D.DIARY || {};
    var week = Math.min(48 * B.totalYears, Math.max(1, state.week || run.startedWeek || 1));
    var key = 'dungeon:' + how;
    var seq = diaryUsed(state, key);
    var pool = (DD.dungeon && DD.dungeon[how]) || (DD.dungeon && DD.dungeon.leave) || [];
    var floor = Math.max(1, Math.min(5, run.floor || 1));
    var main = diaryPick(pool, seq).replace(/\{floor\}/g, String(floor));
    var opens = (DD.opens && DD.opens[diarySeasonOf(week)]) || [];
    var open = diaryPick(opens, seq + week);
    var moodKey = how === 'clear' ? 'brave' : how === 'deepclear' ? 'excited' : how === 'defeat' ? 'down' : 'relief';
    var tail = moodKey === 'down' ? '' : diaryTailOf(state, seq, week);
    var entry = {
      id: 'w' + week + '-dungeon-' + how + '-' + seq,
      week: week, year: diaryYearOf(week), season: diarySeasonOf(week),
      kind: 'dungeon', action: 'dungeon', key: key, region: 'ruin',
      tag: '유적 탐험',
      mood: diaryMoodEmoji(moodKey), moodKey: moodKey,
      success: how !== 'defeat', forced: false,
      text: open + main + (tail ? ' ' + tail : '')
    };
    return diaryPush(state, entry);
  }

  /* =========================================================
     v0.9.5 — 주차별 성장 능력치 기록(성장 그래프)
     한 주가 끝날 때(executeTurn · 4주 한 번에 실행의 runPlan 포함) 그 주차·연차·계절과
     성장 능력치 8종 스냅샷을 state.statHistory에 남긴다(최대 144개 — 3년 144주,
     넘으면 오래된 것부터 정리). 그래프 그리기는 UI가 맡고, 여기서는 기록·시계열 계산만 한다.
     ========================================================= */
  var STAT_HISTORY_MAX = (D.STAT_GRAPH && D.STAT_GRAPH.max) || 144;
  var GROWTH_STAT_KEYS = D.STATS.filter(function (s) { return s.group === 'growth'; }).map(function (s) { return s.key; });

  function growthStatKeys() { return GROWTH_STAT_KEYS.slice(); }
  function statHistoryOf(state) {
    if (!state || typeof state !== 'object') return [];
    if (!Array.isArray(state.statHistory)) state.statHistory = [];
    return state.statHistory;
  }
  function growthSnapshot(stats) {
    var o = {};
    GROWTH_STAT_KEYS.forEach(function (k) {
      var v = stats && typeof stats[k] === 'number' && isFinite(stats[k]) ? stats[k] : 0;
      o[k] = Math.round(Math.min(100, Math.max(0, v)) * 10) / 10;
    });
    return o;
  }
  /* 한 주 기록 추가 — 같은 주차가 마지막에 이미 있으면 바꿔 끼우고, 144개를 넘으면 오래된 것부터 뺀다 */
  function recordStatHistory(state, week) {
    var w = Math.min(48 * B.totalYears, Math.max(1, parseInt(week, 10) || 1));
    var d = dateOf(w);
    var list = statHistoryOf(state);
    var entry = { week: w, year: d.year, season: d.season, stats: growthSnapshot(state.stats) };
    if (list.length && list[list.length - 1].week === w) list[list.length - 1] = entry;
    else list.push(entry);
    while (list.length > STAT_HISTORY_MAX) list.shift();
    return entry;
  }
  /* 기간 필터(최근 12주/전체)에 맞는 점 목록.
     마지막 기록이 방금 마친 주(state.week - 1)면 그 점의 값을 지금 능력치로 맞춰,
     교감·선물처럼 주중에 바뀐 값도 그래프의 마지막 점과 「현재」가 어긋나지 않게 한다. */
  function statPointsOf(state, key, period) {
    var cfg = D.STAT_GRAPH || {};
    var recent = cfg.recentWeeks || 12;
    var all = statHistoryOf(state);
    var list = period === 'all' ? all.slice() : all.slice(-recent);
    var liveWeek = Math.min(48 * B.totalYears, Math.max(0, (parseInt(state && state.week, 10) || 1) - 1));
    var lastIdx = list.length - 1;
    return list.map(function (e, i) {
      var v = (e && e.stats) ? Number(e.stats[key]) : NaN;
      if (!isFinite(v)) v = 0;
      if (i === lastIdx && e.week === liveWeek && state.stats && typeof state.stats[key] === 'number' && isFinite(state.stats[key])) {
        v = state.stats[key];
      }
      return { week: e.week, year: e.year, season: e.season, value: Math.round(Math.min(100, Math.max(0, v)) * 10) / 10 };
    });
  }
  function statSeries(state, key, opts) {
    opts = opts || {};
    var cfg = D.STAT_GRAPH || {};
    var period = opts.period === 'all' ? 'all' : 'recent';
    var deltaWeeks = cfg.deltaWeeks || 4;
    var points = statPointsOf(state, key, period);
    var n = points.length;
    var vals = points.map(function (p) { return p.value; });
    var min = n ? Math.min.apply(null, vals) : 0;
    var max = n ? Math.max.apply(null, vals) : 0;
    var latest = n ? points[n - 1].value : null;
    var delta = null, deltaFromWeek = null, deltaSpan = 0, deltaLabel = '';
    if (n >= 2) {
      var lastWeek = points[n - 1].week;
      var base = points[0];
      for (var i = n - 2; i >= 0; i--) {
        if (points[i].week <= lastWeek - deltaWeeks) { base = points[i]; break; }
      }
      deltaSpan = lastWeek - base.week;
      delta = Math.round((latest - base.value) * 10) / 10;
      deltaFromWeek = base.week;
      deltaLabel = '최근 ' + deltaSpan + '주';
    }
    return {
      key: key, name: statName(key), color: (cfg.colors && cfg.colors[key]) || '#7452cf',
      period: period, points: points, count: n, total: statHistoryOf(state).length,
      min: min, max: max, latest: latest, first: n ? vals[0] : null,
      delta: delta, deltaFromWeek: deltaFromWeek, deltaSpan: deltaSpan, deltaLabel: deltaLabel,
      fromWeek: n ? points[0].week : null, toWeek: n ? points[n - 1].week : null
    };
  }
  /* 홈 「지난주」 카드 — 지난주에 가장 많이 오른 성장 능력치 한 줄.
     history의 마지막 주 델타에서 성장 능력치 8종만 골라 가장 큰 상승을 찾는다. 없으면 null. */
  function lastWeekTopGrowth(state) {
    if (!state || !Array.isArray(state.history) || !state.history.length) return null;
    var h = state.history[state.history.length - 1];
    var dl = (h && h.deltas) || {};
    var best = null;
    GROWTH_STAT_KEYS.forEach(function (k) {
      var v = Number(dl[k]);
      if (!isFinite(v) || v <= 0) return;
      if (!best || v > best.delta) best = { key: k, name: statName(k), delta: Math.round(v * 10) / 10 };
    });
    return best;
  }

  /* =========================================================
     v0.9.1 — 한 달 계획 저장 · 프리셋(최대 3개) · 지난 계획 불러오기
     ========================================================= */
  var MONTH_PRESET_MAX = 3;
  var MONTH_PRESET_NAME_MAX = 12;

  function planTotalWeeks() { return 48 * B.totalYears; }
  function planActionId(id) {
    return (typeof id === 'string' && D.ACTION_MAP[id] && !D.ACTION_MAP[id].travel) ? id : null;
  }
  /* v0.9.2 — 칸 자리를 지키는 정리: 잠겨서 비워 둔 칸(null)은 그대로 두고,
     최대 4칸으로 자르고 맨 끝의 빈 칸은 덜어 낸다. */
  function planCleanActions(arr) {
    var out = [];
    if (!Array.isArray(arr)) return out;
    for (var i = 0; i < arr.length && i < B.weeksPerMonth; i++) {
      out.push(planActionId(arr[i]) || null);
    }
    while (out.length && out[out.length - 1] == null) out.pop();
    return out;
  }
  function planFilledCount(arr) {
    var n = 0;
    if (!Array.isArray(arr)) return 0;
    arr.forEach(function (id) { if (planActionId(id)) n++; });
    return n;
  }

  /* 세이브의 monthPlan을 지금 주차 기준으로 맞춘다 — 지난 주차는 덜어 내고, 3년 끝을 넘는 칸은 자른다 */
  function syncMonthPlan(state) {
    if (!state) return { week: 1, actions: [] };
    var wk = Math.max(1, Math.min(planTotalWeeks() + 1, parseInt(state.week, 10) || 1));
    var raw = (state.monthPlan && typeof state.monthPlan === 'object' && !Array.isArray(state.monthPlan)) ? state.monthPlan : {};
    var arr = planCleanActions(raw.actions);
    var base = parseInt(raw.week, 10);
    if (!isFinite(base) || base < 1) base = wk;
    if (base > wk) base = wk;
    if (base < wk) { arr = planCleanActions(arr.slice(Math.min(arr.length, wk - base))); base = wk; }
    var room = Math.max(0, planTotalWeeks() - wk + 1);
    if (arr.length > room) arr = planCleanActions(arr.slice(0, room));
    state.monthPlan = { week: wk, actions: arr };
    return state.monthPlan;
  }

  /* UI에서 바꾼 계획을 세이브 형식으로 적어 둔다 */
  function setMonthPlan(state, actions) {
    if (!state) return null;
    var wk = Math.max(1, Math.min(planTotalWeeks() + 1, parseInt(state.week, 10) || 1));
    var arr = planCleanActions(actions);
    var room = Math.max(0, planTotalWeeks() - wk + 1);
    if (arr.length > room) arr = planCleanActions(arr.slice(0, room));
    state.monthPlan = { week: wk, actions: arr };
    return state.monthPlan;
  }

  /* v0.9.2 — 프리셋을 글로벌 보관함(localStorage 별도 키)에도 함께 적는다 */
  function syncPresetsToStore(state) {
    if (state && global.NM_STORE && global.NM_STORE.saveGlobalPresets) {
      global.NM_STORE.saveGlobalPresets(state.monthPresets || []);
    }
  }

  function cleanPresetName(name) {
    return String(name == null ? '' : name).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, MONTH_PRESET_NAME_MAX);
  }

  function ensureMonthPresets(state) {
    if (!state) return [];
    if (!Array.isArray(state.monthPresets)) state.monthPresets = [];
    var out = [];
    state.monthPresets.forEach(function (p) {
      if (out.length >= MONTH_PRESET_MAX || !p || typeof p !== 'object') return;
      var nm = cleanPresetName(p.name);
      var acts = planCleanActions(p.actions);
      if (!nm || !planFilledCount(acts)) return;
      if (out.some(function (q) { return q.name === nm; })) return;
      out.push({ name: nm, actions: acts, at: Math.max(0, parseInt(p.at, 10) || 0) });
    });
    state.monthPresets = out;
    return out;
  }

  /* 지금 4주 계획에 이름을 붙여 프리셋으로 보관 (최대 3개 · 같은 이름이면 덮어쓰기) */
  function saveMonthPreset(state, name, actions) {
    if (!state) return { ok: false, reason: '게임이 없어요.' };
    var presets = ensureMonthPresets(state);
    var nm = cleanPresetName(name);
    if (!nm) return { ok: false, reason: '프리셋 이름을 적어 주세요.' };
    var acts = planCleanActions(actions);
    if (!planFilledCount(acts)) return { ok: false, reason: '저장할 계획이 비어 있어요. 먼저 1~4주 칸을 채워 주세요.' };
    var idx = -1;
    for (var i = 0; i < presets.length; i++) if (presets[i].name === nm) { idx = i; break; }
    if (idx >= 0) {
      presets[idx] = { name: nm, actions: acts, at: Date.now() };
      syncPresetsToStore(state);
      return { ok: true, replaced: true, index: idx, preset: presets[idx], presets: presets.slice() };
    }
    if (presets.length >= MONTH_PRESET_MAX) {
      return { ok: false, full: true, reason: '프리셋은 ' + MONTH_PRESET_MAX + '개까지 보관할 수 있어요. 하나를 지우고 다시 저장해 주세요.' };
    }
    presets.push({ name: nm, actions: acts, at: Date.now() });
    syncPresetsToStore(state);
    return { ok: true, replaced: false, index: presets.length - 1, preset: presets[presets.length - 1], presets: presets.slice() };
  }

  function deleteMonthPreset(state, index) {
    if (!state) return { ok: false, reason: '게임이 없어요.' };
    var presets = ensureMonthPresets(state);
    var i = parseInt(index, 10);
    if (!isFinite(i) || i < 0 || i >= presets.length) return { ok: false, reason: '그런 프리셋이 없어요.' };
    var removed = presets.splice(i, 1)[0];
    syncPresetsToStore(state);
    return { ok: true, removed: removed, presets: presets.slice() };
  }

  /* 프리셋·지난 계획을 지금 상태에 맞게 불러온다.
     v0.9.2 — 잠김·병원(아프지 않을 때)·3년 밖 주차는 앞으로 당기지 않고 그 주차 자리만 비워 둔다
     (actions에 null). 소지금이 부족한 칸은 그대로 둔다 (v0.8.2 규칙: 실행할 때 그 주에서 안전하게 멈춘다). */
  function applyMonthTemplate(state, actions) {
    var src = planCleanActions(actions);
    var out = { ok: true, actions: [], locked: [], dropped: [], holes: [], shortGold: false, none: false };
    if (!state) { out.ok = false; out.reason = '게임이 없어요.'; return out; }
    if (!planFilledCount(src)) { out.ok = false; out.reason = '불러올 계획이 비어 있어요.'; return out; }
    var room = Math.max(0, planTotalWeeks() - state.week + 1);
    var result = [];
    src.forEach(function (id, i) {
      var slot = i + 1;
      if (!id) { result.push(null); return; }
      var a = D.ACTION_MAP[id];
      var name = a.short || a.name;
      if (i >= room) {
        out.dropped.push({ slot: slot, id: id, name: name, reason: '3년이 끝나 이 주에는 넣을 수 없어요.' });
        out.holes.push(slot);
        result.push(null);
        return;
      }
      var chk = checkAction(state, id);
      if (chk.ok) { result.push(id); return; }
      if (chk.need) { result.push(id); out.shortGold = true; return; }
      out.locked.push({ slot: slot, id: id, name: name, reason: chk.reason });
      out.holes.push(slot);
      result.push(null);
    });
    out.actions = planCleanActions(result);
    if (!planFilledCount(out.actions)) out.none = true;
    return out;
  }

  /* 이번에 실행한 계획을 '지난 계획'으로 기억한다. 같은 달에 멈췄던 계획의 꼬리를 이어서 실행한 경우에는
     먼저 기억한 긴 계획을 그대로 둔다. */
  function rememberLastMonthPlan(state, actions, startWeek) {
    var arr = planCleanActions(actions);
    if (!state || !planFilledCount(arr)) return null;
    var wk = Math.max(1, Math.min(planTotalWeeks(), parseInt(startWeek, 10) || state.week || 1));
    var dd = dateOf(wk);
    var mk = (dd.year - 1) * 12 + dd.month;
    var prev = (state.lastMonthPlan && typeof state.lastMonthPlan === 'object') ? state.lastMonthPlan : null;
    if (prev && prev.monthKey === mk && Array.isArray(prev.actions)
        && prev.week < wk && (prev.week + prev.actions.length) >= wk && prev.actions.length > arr.length) {
      return prev;
    }
    state.lastMonthPlan = { actions: arr, week: wk, monthKey: mk, at: Date.now() };
    return state.lastMonthPlan;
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
  /* (v0.4) 엔딩 15종 판정·선택은 아래 '엔딩 15종' 절에서 정의한다. */

  function totalGrowth(state) {
    var sum = 0;
    D.STATS.forEach(function (s) { if (s.group === 'growth') sum += state.stats[s.key] - D.START_STATS[s.key]; });
    return sum;
  }
  function gradeOf(state) {
    var t = totalGrowth(state);
    return t >= 300 ? 'S' : t >= 240 ? 'A' : t >= 180 ? 'B' : t >= 120 ? 'C' : 'D';
  }

  /* ---------- 엔딩 15종 (v0.4) ---------- */
  function endingMet(state, e) {
    var need = (e && e.need) || {};
    var w = worldOf(state);
    var keys = Object.keys(need);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i], v = need[k], has;
      if (k === 'rep') has = state.flags.reputation || 0;
      else if (k === 'npcMax') {
        has = 0;
        Object.keys(D.NPCS).forEach(function (id) { if ((w.aff[id] || 0) > has) has = w.aff[id] || 0; });
      } else if (k === 'outings') has = w.outings || 0;
      else if (k === 'festivals') has = Object.keys(w.festival || {}).length;
      else has = state.stats[k] || 0;
      if (has < v) return false;
    }
    return true;
  }

  /* 조건을 만족한 결말 목록 (배열 순서 = 우선순위) */
  function eligibleEndings(state) {
    return D.ENDING_LIST.filter(function (e) { return endingMet(state, e); });
  }

  /* 엔딩 선택 화면에 그릴 후보 전체 */
  function endingCandidates(state) {
    var s = state.stats;
    return D.ENDING_LIST.map(function (e) {
      return {
        id: e.id, title: e.title, sub: e.sub, rank: e.rank, hint: e.hint, path: e.path,
        need: e.need, ok: endingMet(state, e), body: e.body,
        stats: { charm: Math.round(s.charm), sense: Math.round(s.sense), intel: Math.round(s.intel) }
      };
    });
  }

  function judgeEnding(state) {
    var s = state.stats;
    var mScore = (s.sense + s.creativity) / 2;
    var pScore = (s.charm * 1.0 + s.affection * 0.4 + s.happiness * 0.4) / 2;
    var list = eligibleEndings(state);
    var pick = list.length ? list[0] : D.ENDINGS.ordinary;
    return {
      id: pick.id, grade: gradeOf(state),
      scores: { m: round(mScore), p: round(pScore) },
      candidates: list.map(function (e) { return e.id; })
    };
  }

  /* 플레이어가 고른 결말을 확정한다 (조건을 만족한 것만) */
  function chooseEnding(state, id) {
    var e = D.ENDINGS[id];
    if (!e) return { ok: false, reason: '그런 결말이 없어요.' };
    if (!endingMet(state, e)) return { ok: false, reason: '아직 이 결말의 조건을 채우지 못했어요.' };
    state.ending = e.id;
    state.endingAt = Date.now();
    return { ok: true, ending: e, grade: gradeOf(state), chosen: true };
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
    ensureCounters(state).careTalk += 1;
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
    ensureCounters(state).carePraise += 1;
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
    ensureCounters(state).careCounsel += 1;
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
    ensureCounters(state).careGift += 1;
    return { ok: true, kind: 'gift', item: it, effects: effects, line: pickFrom(D.CARE_LINES.gift[tier], rng) };
  }

  function talk(state, rng) { return careTalk(state, rng); }

  /* =========================================================
     v0.8.0 — 홈 쓰다듬기 · 속마음 반응 (계절 × 컨디션 × 회차)
     주 1회만 소소한 보너스(행복 +1 · 친밀도 +0.3 · 스트레스 -1)를 준다.
     ========================================================= */
  function petMood(state) {
    if (state.illness) return 'tired';
    return moodOf(state);
  }
  function petNow(state, rng, opts) {
    rng = rng || Math.random;
    opts = opts || {};
    ensureCounters(state).pets += 1;
    var d = dateOf(state.week);
    var mood = petMood(state);
    var season = d.season;
    var lines = (D.PET[season] && D.PET[season][mood]) || D.PET['봄'].neutral;
    var line = pickFrom(lines, rng);
    var kind = 'season';
    var loop = loopOf(state);
    if (loop >= 2 && rng() < 0.28) {
      line = pickFrom(D.PET_LOOP, rng);
      kind = 'loop';
    }
    var bonus = null;
    if (!opts.noBonus && state.flags.petWeek !== state.week) {
      var b = D.BALANCE.petBonus;
      var eff = {
        happiness: Math.round(addStat(state.stats, 'happiness', b.happiness) * 10) / 10,
        affection: Math.round(addStat(state.stats, 'affection', b.affection) * 10) / 10,
        stress: Math.round(addStat(state.stats, 'stress', b.stress) * 10) / 10
      };
      state.flags.petWeek = state.week;
      bonus = { effects: eff, line: pickFrom(D.PET_FIRST, rng), week: state.week };
    }
    return {
      ok: true, line: line, mood: mood, season: season, loop: loop, kind: kind,
      fx: mood === 'tired' ? 'zzz' : (mood === 'sad' ? 'spark' : 'heart'),
      bonus: bonus, firstOfWeek: !!bonus
    };
  }
  function heartWhisper(state, rng) {
    rng = rng || Math.random;
    var d = dateOf(state.week);
    var mood = petMood(state);
    var set = D.HEART_WHISPER[d.season] || D.HEART_WHISPER['봄'];
    var line = set[mood] || set.neutral;
    return {
      line: line, mood: mood, season: d.season, loop: loopOf(state),
      loopLine: isLoopRun(state) ? '지난 삶에서도 이 계절을 노아와 함께 보낸 기분이에요. 같은 바람이 부는 것 같아요.' : '',
      fx: mood === 'tired' ? 'zzz' : 'spark'
    };
  }

  /* ---------- 상점 ---------- */
  function buyItem(state, itemId) {
    var it = D.ITEM_MAP[itemId];
    if (!it) return { ok: false, reason: '그런 물건이 없어요.' };
    if ((it.cat === 'decor' || it.cat === 'outfit' || it.cat === 'acc') && (state.inventory[itemId] || 0) > 0) {
      return { ok: false, reason: '이미 가지고 있어요.' };
    }
    if (it.price > state.gold) {
      return { ok: false, reason: '소지금이 부족해요', need: it.price, gold: state.gold, missing: it.price - state.gold };
    }
    state.gold -= it.price;
    state.inventory[itemId] = (state.inventory[itemId] || 0) + 1;
    var out = { ok: true, item: it, gold: state.gold, count: state.inventory[itemId] };
    if (it.cat === 'decor') out.placed = autoPlace(state, itemId);
    if (it.cat === 'outfit') { equipOutfit(state, itemId); out.equipped = true; }
    if (it.cat === 'acc') { if (!equippedOf(state).acc) equipAcc(state, itemId); out.equipped = equippedOf(state).acc === itemId; }
    return out;
  }

  function useItem(state, itemId) {
    var it = D.ITEM_MAP[itemId];
    if (!it) return { ok: false, reason: '그런 물건이 없어요.' };
    if (it.cat === 'decor') return { ok: false, reason: '꾸미기 아이템은 방에 놓여 있어요. 가방에서 놓기·빼기를 고를 수 있어요.' };
    if (it.cat === 'outfit' || it.cat === 'acc') return { ok: false, reason: '옷과 액세서리는 꾸미기 화면에서 입어요.' };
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

  /* =========================================================
     v0.3 — 세계 확장: 지역 외출 · NPC · 랜덤 이벤트 · 축제 · 속마음
     ========================================================= */
  function worldOf(state) {
    if (!state.world || typeof state.world !== 'object') state.world = {};
    var w = state.world;
    w.aff = w.aff || {}; w.met = w.met || {}; w.talkWeek = w.talkWeek || {};
    w.talkIdx = w.talkIdx || {}; w.stage = w.stage || {};
    w.recent = Array.isArray(w.recent) ? w.recent : [];
    w.festival = w.festival || {}; w.visits = w.visits || {}; w.visitWeek = w.visitWeek || {};
    w.tournament = w.tournament || {};
    /* v0.7.3 — 인연 수첩: 사람별로 건넨 선물 수 */
    w.giftCount = w.giftCount || {};
    if (typeof w.outings !== 'number') w.outings = 0;
    if (typeof w.heartWeek !== 'number') w.heartWeek = 0;
    /* v0.8.1 — 최근 주말 이벤트 기억 (반복 방지) */
    w.weekend = Array.isArray(w.weekend) ? w.weekend : [];
    return w;
  }

  function affOf(state, npcId) { return worldOf(state).aff[npcId] || 0; }
  function addAff(state, npcId, delta) {
    var w = worldOf(state);
    var before = w.aff[npcId] || 0;
    w.aff[npcId] = clamp(before + delta, 0, B.affMax);
    return Math.round((w.aff[npcId] - before) * 10) / 10;
  }
  function affTier(a) { return a >= 66 ? 'high' : (a >= 33 ? 'mid' : 'low'); }
  function nextStageAt(aff) {
    for (var i = 0; i < B.affStages.length; i++) if (aff < B.affStages[i]) return B.affStages[i];
    return null;
  }

  /* 효과표 적용 — 능력치·소지금·평판·호감도 */
  function applyEffects(state, eff, npcId) {
    var out = { stats: {}, gold: 0, reputation: 0, aff: 0 };
    if (!eff) return out;
    Object.keys(eff).forEach(function (k) {
      var v = eff[k];
      if (!v) return;
      if (k === 'gold') {
        var b = state.gold;
        state.gold = Math.max(0, state.gold + v);
        out.gold = state.gold - b;
      } else if (k === 'reputation') {
        var rb = state.flags.reputation || 0;
        state.flags.reputation = clamp(rb + v, 0, B.reputationMax);
        out.reputation = state.flags.reputation - rb;
      } else if (k === 'aff') {
        if (npcId) out.aff = addAff(state, npcId, v);
      } else if (k in state.stats) {
        out.stats[k] = Math.round(addStat(state.stats, k, v) * 10) / 10;
      }
    });
    return out;
  }

  /* ---------- 지역 ---------- */
  function outingBaseCost() { return D.ACTION_MAP.outing ? D.ACTION_MAP.outing.cost : 20; }
  function regionCost(region) { return outingBaseCost() + ((region && region.cost) || 0); }
  function regionStatus(state, region) {
    var u = unlockInfo(state, region);
    var npc = region.npc ? D.NPCS[region.npc] : null;
    return {
      region: region, unlocked: u.ok, missing: u.missing, need: u.text,
      cost: regionCost(region), npc: npc,
      visited: (worldOf(state).visits[region.id] || 0) > 0,
      met: npc ? !!worldOf(state).met[npc.id] : false
    };
  }

  function executeOuting(state, regionId, rng) {
    rng = rng || Math.random;
    var rg = D.REGION_MAP[regionId];
    if (!rg) return { ok: false, reason: '그런 지역이 없어요.' };
    var u = unlockInfo(state, rg);
    if (!u.ok) return { ok: false, locked: true, region: rg, missing: u.missing, reason: u.text + '이(가) 필요해요' };
    var cost = regionCost(rg);
    if (state.stats.fatigue >= 100) {
      // 피로 100 — executeTurn이 자동 휴식으로 돌린다
    }
    if (state.gold < cost) {
      return { ok: false, region: rg, need: cost, gold: state.gold, missing: cost - state.gold, reason: '소지금이 부족해요' };
    }
    var before = {}, goldBefore = state.gold;
    D.STATS.forEach(function (s) { before[s.key] = state.stats[s.key]; });
    if (rg.cost) state.gold -= rg.cost;          // 지역별 추가 비용
    var res = executeTurn(state, 'outing', rng);
    if (!res.ok) { if (rg.cost) state.gold += rg.cost; return res; }

    var bonus = {};
    if (rg.bonus) {
      Object.keys(rg.bonus).forEach(function (k) {
        bonus[k] = Math.round(addStat(state.stats, k, rg.bonus[k]) * 10) / 10;
      });
    }

    var w = worldOf(state);
    var meet = null;
    if (rg.npc) {
      var npc = D.NPCS[rg.npc];
      if (!w.met[rg.npc]) {
        w.met[rg.npc] = true;
        meet = { npc: npc, first: true, aff: addAff(state, rg.npc, 4), line: pickFrom(npc.first, rng) };
      } else {
        meet = { npc: npc, first: false, aff: addAff(state, rg.npc, 2.5), line: null };
      }
    }
    w.visits[rg.id] = (w.visits[rg.id] || 0) + 1;
    w.visitWeek[rg.id] = res.week;
    w.outings += 1;

    var deltas = {};
    D.STATS.forEach(function (s) {
      var d = round((state.stats[s.key] - before[s.key]) * 10) / 10;
      if (Math.abs(d) >= 0.1) deltas[s.key] = d;
    });
    res.deltas = deltas;
    res.goldDelta = state.gold - goldBefore;
    res.region = rg;
    res.regionBonus = bonus;
    res.meet = meet;
    /* v0.9.4 — 지역 외출 일기에 지역 이름과 만난 사람을 반영 */
    if (res.diaryEntry) refineOutingDiary(state, res.diaryEntry, rg, meet);
    return res;
  }

  /* ---------- NPC ---------- */
  function stageDue(state, npcId) {
    var npc = D.NPCS[npcId];
    if (!npc) return null;
    var aff = affOf(state, npcId);
    var seen = worldOf(state).stage[npcId] || 0;
    for (var i = 0; i < npc.stages.length; i++) {
      var s = npc.stages[i];
      if (aff >= s.at && seen < s.at) return s;
    }
    return null;
  }

  /* 그 지역에 다녀온 뒤 B.npcVisitWeeks주 안인가 (NPC 대화·선물 조건) */
  function visitLeft(state, regionId) {
    var w = worldOf(state);
    var vw = w.visitWeek[regionId];
    if (typeof vw !== 'number' || vw > state.week) return 0;
    // 다녀온 다음 주부터 B.npcVisitWeeks주동안 만날 수 있다 (예: 다녀온 주 W → W+1·W+2)
    var left = B.npcVisitWeeks - (state.week - vw) + 1;
    return left > 0 ? Math.min(left, B.npcVisitWeeks) : 0;
  }
  function npcReachable(state, npcId) {
    var npc = D.NPCS[npcId];
    if (!npc) return false;
    return visitLeft(state, npc.region) > 0;
  }

  /* ---------- v0.9.13 — NPC 생일 주 · 노아 생일 ----------
     생일 주는 매년 같은 달·주(1·2·3년차 반복). 보상은 없고 배지 · 인사 · 전용 반응뿐이다. */
  function npcBirthdayInfo(npc) {
    if (!npc || !npc.birthday) return null;
    var b = npc.birthday;
    return {
      month: b.month, week: b.week,
      weekOfYear: (b.month - 1) * 4 + b.week,
      label: b.month + '월 ' + b.week + '주'
    };
  }
  function isNpcBirthdayWeek(state, npcId) {
    var npc = D.NPCS[npcId];
    var info = npcBirthdayInfo(npc);
    if (!state || !info) return false;
    if (state.week > 48 * B.totalYears) return false;
    var d = dateOf(state.week);
    return d.month === info.month && d.weekOfMonth === info.week;
  }
  function npcBirthday(state, npcId) {
    var npc = D.NPCS[npcId];
    var info = npcBirthdayInfo(npc);
    if (!npc || !info) return null;
    var d = state ? dateOf(state.week) : null;
    var met = !!(state && worldOf(state).met[npcId]);
    return {
      id: npcId, name: npc.name, job: npc.job, img: npc.img,
      month: info.month, week: info.week, weekOfYear: info.weekOfYear,
      label: info.label, text: '생일: ' + info.label,
      year: d ? d.year : 1, isNow: state ? isNpcBirthdayWeek(state, npcId) : false,
      met: met, greeting: met ? (npc.birthdayGreet || []).slice() : [],
      albumId: 'birthday:' + npcId, albumTitle: '생일 축하 · ' + npc.name
    };
  }
  function noahBirthday(state) {
    var nb = D.NOAH_BIRTHDAY;
    if (!state || !nb) return null;
    var d = dateOf(state.week);
    var inRange = state.week <= 48 * B.totalYears;
    var isNow = inRange && d.month === nb.month && d.weekOfMonth === nb.week;
    var doneYear = (state.flags && state.flags.birthdayNoahYear) || 0;
    return {
      month: nb.month, week: nb.week, weekOfYear: (nb.month - 1) * 4 + nb.week,
      label: nb.month + '월 ' + nb.week + '주', year: d.year, isNow: isNow,
      done: isNow && doneYear === d.year, doneYear: doneYear,
      title: nb.title, sub: nb.sub, button: nb.button, doneButton: nb.doneButton,
      doneTitle: nb.doneTitle, doneLine: nb.doneLine, lines: nb.lines.slice(),
      albumId: 'birthday:noah', albumTitle: nb.albumTitle, albumText: nb.albumText, albumImg: nb.albumImg
    };
  }
  function celebrateNoahBirthday(state) {
    if (!state) return { ok: false, reason: '노아가 없어요.' };
    var nb = D.NOAH_BIRTHDAY;
    if (!nb) return { ok: false, reason: '생일 정보가 없어요.' };
    var info = noahBirthday(state);
    if (!info.isNow) return { ok: false, reason: '오늘은 노아의 생일이 아니에요.' };
    if (info.done) return { ok: false, already: true, reason: '이번 생일은 이미 축하했어요.' };
    state.flags = state.flags || {};
    state.flags.birthdayNoahYear = info.year;
    return {
      ok: true, year: info.year, title: nb.doneTitle, lines: nb.lines.slice(), line: nb.doneLine,
      album: { id: 'birthday:noah', kind: 'birthday', title: nb.albumTitle, text: nb.albumText, img: nb.albumImg },
      week: state.week
    };
  }

  /* ---------- v0.9.19 — 다가오는 일정 (축제 · 전국 대회 · NPC 생일) ----------
     v0.9.20 — 줄을 누르면 갈 화면(go · target · goLabel)과 이미 참가·축하한 표시(done · rank · doneLabel),
     노아 생일(4월 1주 · NOAH_BIRTHDAY)을 더한다.
     v0.9.21 — 이번 주 축제 줄은 축제 화면(go: 'festival', target: f.id)으로 바로 보내고,
     이번 해에 이미 지나간 주차의 일정을 최근 순으로 돌려주는 pastAll(state)을 더한다.
     state.week(1~144) 기준으로 아직 지나지 않은 가장 가까운 일정을 고른다.
     D.FESTIVALS · D.TOURNAMENTS · D.NPCS.birthday · D.NOAH_BIRTHDAY 데이터와
     기존 기록(world.festival · world.tournament · flags.birthdayNoahYear)만 읽고 새 저장 필드는 쓰지 않는다.
     축제·생일은 해마다 같은 달·주에, 전국 대회는 3년 중 한 번 정해진 주에 열린다. */
  var UPCOMING_KIND_ORDER = { festival: 0, tournament: 1, birthday: 2 };
  var UPCOMING_KIND_LABEL = { festival: '축제', tournament: '대회', birthday: '생일' };
  /* 축제가 열리는 지역 — 봄꽃 축제=마을 광장 · 여름 음악회=달빛 호수 · 가을 요리 대회=꽃시장 · 겨울 마법 경연=마법학교 */
  var FESTIVAL_REGION = { spring: 'plaza', summer: 'lake', autumn: 'market', winter: 'school' };
  function festivalRegionId(f) {
    if (f && FESTIVAL_REGION[f.id] && D.REGION_MAP[FESTIVAL_REGION[f.id]]) return FESTIVAL_REGION[f.id];
    var hit = null;
    D.REGIONS.forEach(function (r) { if (!hit && f && r.img === f.img) hit = r.id; });
    return hit || 'plaza';
  }
  /* v0.9.21 — 3년(1~144주) 동안 열리는 축제·전국 대회·생일을 모두 만들어 주차 순으로 돌려준다.
     upcomingAll(아직 안 지난 일정)과 pastAll(이번 해에 지난 일정)이 같은 목록을 나눠 쓴다.
     기존 기록(world.festival · world.tournament · flags.birthdayNoahYear)만 읽는다 — state.world가 없는 {week} 객체도 안전하게. */
  function scheduleAll(state) {
    var week = parseInt(state.week, 10);
    if (!isFinite(week)) week = 1;
    var total = 48 * B.totalYears;
    var list = [];
    var wobj = state.world || {};
    var flags = state.flags || {};
    var festRec = wobj.festival || {};
    var tourRec = wobj.tournament || {};
    var noahDoneYear = parseInt(flags.birthdayNoahYear, 10) || 0;
    var seq = 0;
    function push(it) { it.seq = seq++; list.push(it); }
    function dateText(w) {
      var d = dateOf(w);
      return d.year + '년차 ' + d.month + '월 ' + d.weekOfMonth + '주';
    }
    D.FESTIVALS.forEach(function (f) {
      var rgId = festivalRegionId(f);
      var rg = D.REGION_MAP[rgId] || { id: rgId, name: '' };
      for (var y = 1; y <= B.totalYears; y++) {
        var w = (y - 1) * 48 + f.week;
        if (w < 1 || w > total) continue;
        var rec = festRec[y + ':' + f.id] || null;
        /* v0.9.21 — 이번 주에 열리는 축제는 축제 화면으로 바로 간다(참가 가능하면 「축제 참가하기」 활성). 다른 주는 기존처럼 그 지역 화면 */
        var thisWeek = w === week;
        push({
          kind: 'festival', kindLabel: UPCOMING_KIND_LABEL.festival, id: f.id, name: f.name, sub: f.sub || '',
          week: w, diff: w - week, year: dateOf(w).year, dateLabel: dateLabel(w), dateText: dateText(w),
          regionId: rg.id, regionName: rg.name, thisWeek: thisWeek,
          go: thisWeek ? 'festival' : 'region', target: thisWeek ? f.id : rg.id,
          goLabel: thisWeek ? (f.name + ' 화면 보기') : (rg.name + ' 화면 보기'),
          done: !!rec, rank: rec || null, doneLabel: '참가 완료'
        });
      }
    });
    D.TOURNAMENTS.forEach(function (t) {
      if (t.week < 1 || t.week > total) return;
      var rec = tourRec[t.id] || null;
      push({
        kind: 'tournament', kindLabel: UPCOMING_KIND_LABEL.tournament, id: t.id, name: t.name, sub: t.sub || '',
        week: t.week, diff: t.week - week, year: dateOf(t.week).year, dateLabel: dateLabel(t.week), dateText: dateText(t.week),
        regionId: null, regionName: '', thisWeek: t.week === week,
        go: 'tournament', target: t.id, goLabel: t.name + ' 대회 정보 보기',
        done: !!rec, rank: rec ? rec.rank : null, doneLabel: '참가 완료'
      });
    });
    Object.keys(D.NPCS).forEach(function (id) {
      var npc = D.NPCS[id];
      if (!npc || !npc.birthday) return;
      var b = npc.birthday;
      var woy = (b.month - 1) * 4 + b.week;
      var rg = D.REGION_MAP[npc.region] || { id: npc.region, name: '' };
      for (var y = 1; y <= B.totalYears; y++) {
        var w = (y - 1) * 48 + woy;
        if (w < 1 || w > total) continue;
        push({
          kind: 'birthday', kindLabel: UPCOMING_KIND_LABEL.birthday, id: id, name: npc.name, sub: npc.job || '',
          week: w, diff: w - week, year: dateOf(w).year, dateLabel: dateLabel(w), dateText: dateText(w),
          regionId: rg.id, regionName: rg.name, thisWeek: w === week,
          go: 'region', target: rg.id, goLabel: rg.name + ' 화면 보기',
          done: false, rank: null, doneLabel: ''
        });
      }
    });
    /* v0.9.20 — 노아 생일(4월 1주): NPC 생일과 같은 해마다 반복, 홈 생일 카드와 같은 flags.birthdayNoahYear로 축하 여부 판별 */
    if (D.NOAH_BIRTHDAY) {
      var nb = D.NOAH_BIRTHDAY;
      var nwoy = (nb.month - 1) * 4 + nb.week;
      for (var ny = 1; ny <= B.totalYears; ny++) {
        var nw = (ny - 1) * 48 + nwoy;
        if (nw < 1 || nw > total) continue;
        push({
          kind: 'birthday', kindLabel: UPCOMING_KIND_LABEL.birthday, id: 'noah', name: '노아', sub: '', isNoah: true,
          week: nw, diff: nw - week, year: dateOf(nw).year, dateLabel: dateLabel(nw), dateText: dateText(nw),
          regionId: null, regionName: '', thisWeek: nw === week,
          go: 'main', target: 'main', goLabel: '홈 생일 카드 보기',
          done: noahDoneYear === ny, rank: null, doneLabel: '축하 완료'
        });
      }
    }
    list.sort(function (a, b) {
      return (a.week - b.week) || (UPCOMING_KIND_ORDER[a.kind] - UPCOMING_KIND_ORDER[b.kind]) || (a.seq - b.seq);
    });
    return list;
  }
  function upcomingAll(state) {
    if (!state) return [];
    var week = parseInt(state.week, 10);
    if (!isFinite(week)) week = 1;
    var total = 48 * B.totalYears;
    var list = [];
    if (week > total) return list;
    list = scheduleAll(state).filter(function (it) { return it.week >= week; });
    return list;
  }
  function upcomingEvents(state, limit) {
    var list = upcomingAll(state);
    var n = (typeof limit === 'number' && limit >= 0) ? Math.floor(limit) : 3;
    return list.slice(0, n);
  }
  /* v0.9.21 — 「지난 일정」: 이번 해(현재 연차)에서 이미 지나간 주차의 축제·대회·생일을 최근 것부터.
     이번 주에 열리는 일정은 다가오는 일정에 남으므로 week보다 앞선 주차만 넣는다.
     state.week가 3년을 넘으면 3년차의 지난 일정을 그대로 보여 준다.
     v0.9.22 — 연차 인자(pastAll(state, year) · pastEvents(state, year, limit)): year를 주면 그 연차(1~3년차)의
     시작 주차 (year-1)×48+1 부터 48주 안에서 week보다 앞선 주차만 돌려준다. year를 생략하면 지금 연차(기존과 동일). */
  function pastAll(state, year) {
    if (!state) return [];
    var week = parseInt(state.week, 10);
    if (!isFinite(week)) week = 1;
    var total = 48 * B.totalYears;
    if (week <= 1) return [];
    var curYear = dateOf(Math.min(week, total)).year;
    var y = parseInt(year, 10);
    if (!isFinite(y)) y = curYear;
    if (y < 1) y = 1;
    if (y > B.totalYears) y = B.totalYears;
    var start = (y - 1) * 48 + 1;
    var end = start + 47;
    var list = scheduleAll(state).filter(function (it) {
      return it.week >= start && it.week <= end && it.week < week && it.week <= total;
    });
    list.sort(function (a, b) {
      return (b.week - a.week) || (UPCOMING_KIND_ORDER[a.kind] - UPCOMING_KIND_ORDER[b.kind]) || (a.seq - b.seq);
    });
    return list;
  }
  function pastEvents(state, year, limit) {
    var list = pastAll(state, year);
    if (typeof limit === 'number' && limit >= 0) return list.slice(0, Math.floor(limit));
    return list;
  }
  /* v0.9.22 — 선택 연차의 참가 현황 한 줄 요약: 기존 기록(world.festival['해:id'] · world.tournament[id])만 센다.
     v0.9.23 — 지금 연차의 분모는 「지금까지 열린 일정」 기준: 이번 주(이미 시작된 주)까지 포함해 state.week 이하
     주차의 축제·대회만 센다(다가오는 일정의 「이번 주」와 같은 주까지). 지난 연차는 48주 전부가 지났으므로
     연간 전체 그대로이고, 3년이 끝난 뒤(week > 144)도 연간 전체다. 지금 연차의 부분 집계면 글 앞에
     「지금까지 연 」을 붙인다(scope: 'sofar'), 아니면 예전처럼 '축제 1/4 참가 · 대회 1/2 참가'(scope: 'full').
     새 저장 필드 0 · 상태를 바꾸지 않는다. 대회가 없는 해는 축제만 적는다. */
  function pastYearSummary(state, year) {
    if (!state) return null;
    var week = parseInt(state.week, 10);
    if (!isFinite(week)) week = 1;
    var total = 48 * B.totalYears;
    var curYear = dateOf(Math.min(week, total)).year;
    var y = parseInt(year, 10);
    if (!isFinite(y)) y = curYear;
    if (y < 1) y = 1;
    if (y > B.totalYears) y = B.totalYears;
    var sofar = (y === curYear && week <= total);
    var wobj = state.world || {};
    var festRec = wobj.festival || {};
    var tourRec = wobj.tournament || {};
    var festTotal = 0, festDone = 0, tourTotal = 0, tourDone = 0;
    D.FESTIVALS.forEach(function (f) {
      var w = (y - 1) * 48 + f.week;
      if (w < 1 || w > total) return;
      if (sofar && w > week) return;
      festTotal++;
      if (festRec[y + ':' + f.id]) festDone++;
    });
    D.TOURNAMENTS.forEach(function (t) {
      if (t.week < 1 || t.week > total || dateOf(t.week).year !== y) return;
      if (sofar && t.week > week) return;
      tourTotal++;
      if (tourRec[t.id]) tourDone++;
    });
    var parts = [];
    if (festTotal > 0) parts.push('축제 ' + festDone + '/' + festTotal + ' 참가');
    if (tourTotal > 0) parts.push('대회 ' + tourDone + '/' + tourTotal + ' 참가');
    var body = parts.join(' · ');
    return {
      year: y, sofar: sofar, scope: sofar ? 'sofar' : 'full',
      festival: { done: festDone, total: festTotal },
      tournament: { done: tourDone, total: tourTotal },
      body: body,
      text: body ? (sofar ? '지금까지 연 ' + body : body) : ''
    };
  }
  /* v0.9.23 — 「지난 일정」 참가 여부 필터: 축제·대회만 참가 완료(done)/미참가(missed)로 나눈다.
     생일 줄(마을 사람 · 노아)은 참가 기록이 없어 두 필터에서 빠지고 「전체」에만 나온다(none).
     필터 선택은 화면 상태(UI.pastFilter)로만 두고 저장하지 않는다. */
  function pastFilterKey(key) {
    return (key === 'done' || key === 'missed') ? key : 'all';
  }
  function pastFilterStatus(it) {
    if (!it) return 'none';
    if (it.kind !== 'festival' && it.kind !== 'tournament') return 'none';
    return it.done ? 'done' : 'missed';
  }
  function pastFilterList(state, year, filter) {
    var list = pastAll(state, year);
    var key = pastFilterKey(filter);
    if (key === 'all') return list;
    return list.filter(function (it) { return pastFilterStatus(it) === key; });
  }
  function pastFilterCounts(state, year) {
    var list = pastAll(state, year);
    var c = { all: list.length, done: 0, missed: 0, birthday: 0 };
    list.forEach(function (it) {
      var st = pastFilterStatus(it);
      if (st === 'done') c.done++;
      else if (st === 'missed') c.missed++;
      else c.birthday++;
    });
    return c;
  }
  /* v0.9.27 — 「지난 일정」 종류별 필터(전체 all · 축제 festival · 대회 tournament · 생일 birthday).
     참가 여부 필터(pastFilterKey)와 함께 쓴다. 생일 줄은 참가 기록이 없어 종류가 생일일 때는
     참가 여부와 상관없이 생일 줄 전체를 보여 준다. 선택은 화면 상태(UI.pastKind)로만 두고 저장하지 않는다. */
  function pastKindKey(key) {
    return (key === 'festival' || key === 'tournament' || key === 'birthday') ? key : 'all';
  }
  function pastKindCounts(state, year) {
    var list = pastAll(state, year);
    var c = { all: list.length, festival: 0, tournament: 0, birthday: 0 };
    list.forEach(function (it) {
      if (it.kind === 'festival' || it.kind === 'tournament' || it.kind === 'birthday') c[it.kind]++;
    });
    return c;
  }
  function pastKindFilterList(state, year, kind, filter) {
    var list = pastAll(state, year);
    var k = pastKindKey(kind);
    var f = pastFilterKey(filter);
    if (k === 'birthday') return list.filter(function (it) { return it.kind === 'birthday'; });
    return list.filter(function (it) {
      if (k !== 'all' && it.kind !== k) return false;
      if (f === 'all') return true;
      return pastFilterStatus(it) === f;
    });
  }
  function pastKindFilterCounts(state, year, kind) {
    var list = pastAll(state, year);
    var k = pastKindKey(kind);
    var c = { all: 0, done: 0, missed: 0, birthday: 0 };
    list.forEach(function (it) {
      if (k !== 'all' && it.kind !== k) return;
      c.all++;
      var st = pastFilterStatus(it);
      if (st === 'done') c.done++;
      else if (st === 'missed') c.missed++;
      else c.birthday++;
    });
    return c;
  }

  /* ---------- v0.9.24 — 3년 회고 · 연차별 참가 배지 요약 ----------
     기존 기록(world.festival['해:id'] · world.tournament[id] · flags.birthdayNoahYear)만 읽어
     1·2·3년차의 참가 배지를 만든다. 새 저장 필드 0 · 상태를 바꾸지 않는다.
     - 축제: 그 해 축제 참가 수 n/4 와 등급 분포(S·A·B·C·D 개수). 지금 연차(sofar)는 state.week 이하에
       열린 축제만 분모에 넣는다(pastYearSummary와 같은 기준 — 이번 주 포함).
     - 대회: 그 해에 열리는 전국 대회 참가 수와 대회별 순위(1~3위). 지금 연차는 열린 대회만 센다.
     - 노아 생일: flags.birthdayNoahYear는 마지막으로 축하한 해 하나만 남는다. 그 해는 done(축하),
       그보다 뒤의 해는 축하하지 않은 것이 확실하므로(그 해에 축하했다면 flag가 그 해로 덮어썼을 것)
       생일 주가 지났으면 missed(미축하), 생일 주 전이면 before(생일 전), 그보다 앞선 해는 알 수 없어
       unknown으로 둔다(화면에서는 배지를 빼고 각주로 안내 — 추측으로 지어내지 않는다).
     - 기록(축제·대회 참가 0 · 생일 축하 0)이 하나도 없는 해는 empty — 화면에서 「아직 기록이 없어요.」. */
  var RECAP_GRADES = ['S', 'A', 'B', 'C', 'D'];
  var RECAP_TOUR_SHORT = { play: '연극제', invent: '발명 대회', dance: '무용 대회' };
  function recapGradeText(grades) {
    var out = [];
    RECAP_GRADES.forEach(function (g) { if (grades[g] > 0) out.push(g + ' ' + grades[g]); });
    return out.join(' · ');
  }
  function recapTourShort(t) {
    if (t && RECAP_TOUR_SHORT[t.id]) return RECAP_TOUR_SHORT[t.id];
    return String((t && t.name) || '').replace(/^전국\s*/, '');
  }
  function recapYear(state, y) {
    var week = parseInt(state && state.week, 10);
    if (!isFinite(week)) week = 1;
    var total = 48 * B.totalYears;
    var curYear = dateOf(Math.min(Math.max(week, 1), total)).year;
    var sofar = (y === curYear && week <= total);
    var future = y > curYear;
    var wobj = (state && state.world) || {};
    var festRec = wobj.festival || {};
    var tourRec = wobj.tournament || {};
    var flags = (state && state.flags) || {};
    var bdayYear = parseInt(flags.birthdayNoahYear, 10) || 0;
    if (bdayYear < 1 || bdayYear > B.totalYears) bdayYear = 0;

    var grades = { S: 0, A: 0, B: 0, C: 0, D: 0 };
    var festDone = 0, festTotal = 0;
    D.FESTIVALS.forEach(function (f) {
      var w = (y - 1) * 48 + f.week;
      if (w < 1 || w > total) return;
      if (sofar && w > week) return;
      festTotal++;
      var g = festRec[y + ':' + f.id];
      if (!g) return;
      festDone++;
      if (grades[g] != null) grades[g]++;
    });
    var tourTotal = 0, tourList = [];
    D.TOURNAMENTS.forEach(function (t) {
      if (t.week < 1 || t.week > total || dateOf(t.week).year !== y) return;
      if (sofar && t.week > week) return;
      tourTotal++;
      var rec = tourRec[t.id];
      if (rec) {
        var rk = parseInt(rec.rank, 10);
        tourList.push({ id: t.id, name: t.name, short: recapTourShort(t), rank: (isFinite(rk) && rk > 0) ? rk : null });
      }
    });
    var nb = D.NOAH_BIRTHDAY || { month: 4, week: 1 };
    var nw = (y - 1) * 48 + ((nb.month - 1) * 4 + nb.week);
    var passed = week >= nw;
    var bstate;
    if (bdayYear === y) bstate = 'done';
    else if (passed && bdayYear < y) bstate = 'missed';
    else if (!passed) bstate = 'before';
    else bstate = 'unknown';
    var bdayDone = (bstate === 'done');
    var records = festDone + tourList.length + (bdayDone ? 1 : 0);
    return {
      year: y, sofar: sofar, future: future, week: week,
      empty: records === 0, records: records,
      /* v0.9.25 — 그 해에 이미 지나간 일정 수(pastAll과 같은 기준). 「이 해 지난 일정 보기」 버튼을 보일지 정한다 */
      pastCount: pastAll(state, y).length,
      festival: { done: festDone, total: festTotal, grades: grades, gradeText: recapGradeText(grades) },
      tournament: {
        done: tourList.length, total: tourTotal, list: tourList,
        rankText: tourList.filter(function (x) { return x.rank; })
          .map(function (x) { return x.short + ' ' + x.rank + '위'; }).join(' · ')
      },
      birthday: { state: bstate, done: bdayDone, recordedYear: bdayYear, week: nw, passed: passed }
    };
  }
  function threeYearRecap(state) {
    if (!state) return null;
    var week = parseInt(state.week, 10);
    if (!isFinite(week)) week = 1;
    var total = 48 * B.totalYears;
    var curYear = dateOf(Math.min(Math.max(week, 1), total)).year;
    var years = [];
    for (var y = 1; y <= B.totalYears; y++) years.push(recapYear(state, y));
    var calendarFest = 0, calendarTour = 0, i;
    for (i = 0; i < B.totalYears; i++) {
      D.FESTIVALS.forEach(function (f) {
        var w = i * 48 + f.week;
        if (w >= 1 && w <= total) calendarFest++;
      });
    }
    D.TOURNAMENTS.forEach(function (t) {
      if (t.week >= 1 && t.week <= total) calendarTour++;
    });
    var festDone = 0, tourDone = 0, bdayDone = 0, bdayYear = 0, unknownBday = false;
    var grades = { S: 0, A: 0, B: 0, C: 0, D: 0 };
    var rankCount = { 1: 0, 2: 0, 3: 0 };
    var records = 0;
    years.forEach(function (yr) {
      festDone += yr.festival.done;
      tourDone += yr.tournament.done;
      records += yr.records;
      RECAP_GRADES.forEach(function (g) { grades[g] += yr.festival.grades[g] || 0; });
      yr.tournament.list.forEach(function (x) { if (x.rank && rankCount[x.rank] != null) rankCount[x.rank]++; });
      if (yr.birthday.done) { bdayDone++; bdayYear = yr.birthday.recordedYear; }
      if (yr.birthday.state === 'unknown') unknownBday = true;
    });
    var hasAny = records > 0;
    var parts = [];
    parts.push('축제 ' + festDone + '/' + calendarFest + ' 참가');
    if (calendarTour > 0) parts.push('대회 ' + tourDone + '/' + calendarTour + ' 참가');
    parts.push('노아 생일 ' + bdayDone + '/' + B.totalYears);
    var gradeText = recapGradeText(grades);
    var rparts = [];
    [1, 2, 3].forEach(function (rk) { if (rankCount[rk] > 0) rparts.push(rk + '위 ' + rankCount[rk]); });
    var rankText = rparts.join(' · ');
    var subParts = [];
    if (gradeText) subParts.push('축제 등급 ' + gradeText);
    if (rankText) subParts.push('대회 ' + rankText);
    if (unknownBday) subParts.push('노아 생일은 마지막 축하 해만 기록');
    var headParts = ['축제 ' + festDone + '/' + calendarFest];
    if (calendarTour > 0) headParts.push('대회 ' + tourDone + '/' + calendarTour);
    headParts.push('생일 ' + bdayDone + '/' + B.totalYears);
    return {
      week: week, curYear: curYear, total: total, finished: week > total,
      years: years, hasAny: hasAny, records: records,
      totals: {
        festival: { done: festDone, total: calendarFest },
        tournament: { done: tourDone, total: calendarTour },
        birthday: { done: bdayDone, total: B.totalYears, recordedYear: bdayYear },
        grades: grades, ranks: rankCount, records: records
      },
      gradeText: gradeText, rankText: rankText,
      bdayUnknown: unknownBday,
      headText: hasAny ? headParts.join(' · ') : '아직 기록이 없어요.',
      endingText: parts.join(' · '),
      endingSub: subParts.length ? subParts.join(' / ') : '축제·대회 참가 기록이 없어요.'
    };
  }

  /* v0.7.3 — 인연 수첩: 9명 전체의 현재 호감도 · 30/60/90 단계 · 지역 · 선물 힌트 */
  function bondBook(state) {
    var w = worldOf(state);
    var stagesAt = (B.affStages || [30, 60, 90]).slice();
    var rows = Object.keys(D.NPCS).map(function (id) {
      var npc = D.NPCS[id];
      var aff = Math.round(affOf(state, id) * 10) / 10;
      var rg = D.REGION_MAP[npc.region] || { id: npc.region, name: '' };
      var met = !!w.met[id];
      var talked = (w.talkIdx[id] || 0) > 0;
      var gifted = (w.giftCount[id] || 0) > 0;
      var seen = w.stage[id] || 0;
      /* 한 번이라도 대화·선물했거나 단계 이야기를 본 사람만 좋아하는 선물을 보여 준다 */
      var known = met && (talked || gifted || seen > 0);
      var stages = stagesAt.map(function (at) {
        return { at: at, done: aff >= at, seen: seen >= at };
      });
      var binfo = npcBirthdayInfo(npc);
      return {
        id: id, name: npc.name, job: npc.job, tag: npc.tag, img: npc.img,
        region: rg.id, regionName: rg.name, met: met,
        aff: aff, tier: affTier(aff), next: nextStageAt(aff),
        stages: stages, stageSeen: Math.min(90, seen),
        talked: talked, gifted: gifted, gifts: w.giftCount[id] || 0,
        giftKnown: known, likeIds: known ? (npc.likes || []).slice() : [],
        likes: known ? (npc.likes || []).map(function (k) { return D.ITEM_MAP[k] ? D.ITEM_MAP[k].name : k; }) : [],
        birthday: binfo ? { month: binfo.month, week: binfo.week, label: binfo.label, isNow: isNpcBirthdayWeek(state, id) } : null,
        visits: w.visits[npc.region] || 0, reachable: npcReachable(state, id)
      };
    });
    var cleared = {};
    stagesAt.forEach(function (at) {
      cleared[at] = rows.filter(function (r) { return r.aff >= at; }).length;
    });
    var known = rows.filter(function (r) { return r.giftKnown; }).length;
    var metCount = rows.filter(function (r) { return r.met; }).length;
    var best = rows.slice().sort(function (a, b) { return b.aff - a.aff; })[0] || null;
    return {
      rows: rows, npcTotal: rows.length, met: metCount, known: known,
      cleared: cleared, best: best, stages: stagesAt
    };
  }

  function npcStatus(state, npcId) {
    var npc = D.NPCS[npcId];
    if (!npc) return null;
    var w = worldOf(state);
    var aff = Math.round(affOf(state, npcId));
    var sd = stageDue(state, npcId);
    return {
      npc: npc, aff: aff, tier: affTier(aff), met: !!w.met[npcId],
      talked: w.talkWeek[npcId] === state.week,
      visitLeft: visitLeft(state, npc.region),
      stage: sd ? sd.at : null, stageScene: sd,
      next: nextStageAt(aff), liked: npc.likes || []
    };
  }

  function npcTalk(state, npcId, rng) {
    rng = rng || Math.random;
    var npc = D.NPCS[npcId];
    if (!npc) return { ok: false, reason: '그런 사람이 없어요.' };
    var w = worldOf(state);
    if (!w.met[npcId]) return { ok: false, reason: '아직 만나지 못했어요. 이 지역으로 외출해 보세요.' };
    if (w.talkWeek[npcId] === state.week) return { ok: false, reason: '이번 주에는 이미 이야기했어요.' };
    if (!npcReachable(state, npcId)) {
      return { ok: false, away: true, reason: '요즘은 이 지역에 가지 않았어요. 외출해서 만나고 와야 이야기할 수 있어요.' };
    }
    w.talkWeek[npcId] = state.week;
    var i = (w.talkIdx[npcId] || 0) % npc.talk.length;
    w.talkIdx[npcId] = i + 1;
    var bday = isNpcBirthdayWeek(state, npcId);
    var gain = addAff(state, npcId, 1.8 * clamp(1 - affOf(state, npcId) / B.affMax, 0.15, 1));
    var happy = addStat(state.stats, 'happiness', 1);
    return {
      ok: true, kind: 'talk', npc: npc, line: bday ? npc.birthdayTalk : npc.talk[i], aff: gain,
      total: Math.round(affOf(state, npcId)), happiness: Math.round(happy * 10) / 10,
      stage: stageDue(state, npcId), birthday: bday
    };
  }

  function npcGift(state, npcId, itemId, rng) {
    rng = rng || Math.random;
    var npc = D.NPCS[npcId];
    if (!npc) return { ok: false, reason: '그런 사람이 없어요.' };
    var it = D.ITEM_MAP[itemId];
    if (!it || it.cat !== 'gift') return { ok: false, reason: '선물할 수 없는 물건이에요.' };
    var w = worldOf(state);
    if (!w.met[npcId]) return { ok: false, reason: '아직 만나지 못했어요. 이 지역으로 외출해 보세요.' };
    if (!npcReachable(state, npcId)) {
      return { ok: false, away: true, reason: '이 지역에 다녀온 뒤에 선물할 수 있어요.' };
    }
    if ((state.inventory[itemId] || 0) <= 0) return { ok: false, reason: '가방에 그 선물이 없어요.' };
    var like = (npc.likes || []).indexOf(itemId) >= 0;
    var bad = (npc.dislike || []).indexOf(itemId) >= 0;
    var base = like ? 9 : (bad ? 1.5 : 4);
    var gain = addAff(state, npcId, base * clamp(1 - affOf(state, npcId) / B.affMax, 0.2, 1));
    w.giftCount[npcId] = (w.giftCount[npcId] || 0) + 1;
    state.inventory[itemId] -= 1;
    if (state.inventory[itemId] <= 0) delete state.inventory[itemId];
    var bdayGift = isNpcBirthdayWeek(state, npcId);
    return {
      ok: true, kind: 'gift', npc: npc, item: it, like: like, bad: bad, aff: gain,
      total: Math.round(affOf(state, npcId)),
      line: bdayGift ? npc.birthdayGift : pickFrom(like ? npc.giftLike : (bad ? npc.giftBad : npc.giftOk), rng),
      stage: stageDue(state, npcId), birthday: bdayGift
    };
  }

  function npcStageChoose(state, npcId, idx, rng) {
    rng = rng || Math.random;
    var npc = D.NPCS[npcId];
    if (!npc) return { ok: false, reason: '그런 사람이 없어요.' };
    var s = stageDue(state, npcId);
    if (!s) return { ok: false, reason: '지금은 새로 열린 이야기가 없어요.' };
    var ch = s.choices[idx] || s.choices[0];
    var eff = applyEffects(state, ch.effects, npcId);
    var w = worldOf(state);
    w.stage[npcId] = Math.max(w.stage[npcId] || 0, s.at);
    return {
      ok: true, npc: npc, scene: s, choice: ch, effects: eff, result: ch.result,
      total: Math.round(affOf(state, npcId))
    };
  }

  /* ---------- 랜덤 이벤트 ---------- */
  function rollStoryEvent(state, rng, chance, regionId) {
    rng = rng || Math.random;
    var c = typeof chance === 'number' ? chance : B.eventChance;
    if (rng() >= c) return null;
    var w = worldOf(state);
    var loopOk = isLoopRun(state);
    function allowed(e) {
      if (e.loopOnly && !loopOk) return false;      /* v0.7.3 — 2회차 전용 이벤트 */
      return w.recent.indexOf(e.id) < 0;
    }
    var pool = D.STORY_EVENTS.filter(allowed);
    if (!pool.length) { w.recent = []; pool = D.STORY_EVENTS.filter(allowed); }
    var use = pool;
    if (regionId && rng() < 0.5) {
      var rp = pool.filter(function (e) { return e.region === regionId; });
      if (rp.length) use = rp;
    }
    var pick = use[Math.floor(rng() * use.length) % use.length];
    w.recent.push(pick.id);
    while (w.recent.length > B.recentEvents) w.recent.shift();
    return pick;
  }

  function chooseEvent(state, ev, idx) {
    if (!ev || !ev.choices || !ev.choices.length) return { ok: false, reason: '이벤트가 없어요.' };
    var ch = ev.choices[idx] || ev.choices[0];
    var eff = applyEffects(state, ch.effects, null);
    return { ok: true, event: ev, choice: ch, effects: eff, result: ch.result };
  }

  /* ---------- v0.8.1 — 주말 랜덤 이벤트 ----------
     일정을 마치고 주말로 넘어갈 때 확률로 열린다. 최근에 나온 4종은 다시 뽑지 않는다.
  ------------------------------------------------------------ */
  function rollWeekendEvent(state, rng, chance) {
    rng = rng || Math.random;
    var all = D.WEEKEND_EVENTS || [];
    if (!all.length) return null;
    var c = typeof chance === 'number' ? chance
      : (typeof B.weekendChance === 'number' ? B.weekendChance : 0.3);
    if (rng() >= c) return null;
    if (pendingWeekend(state)) return null;   // 아직 고르지 않은 주말 카드가 있으면 새로 열지 않는다
    var w = worldOf(state);
    var pool = all.filter(function (e) { return w.weekend.indexOf(e.id) < 0; });
    if (!pool.length) { w.weekend = []; pool = all.slice(); }
    var pick = pool[Math.floor(rng() * pool.length) % pool.length];
    w.weekend.push(pick.id);
    while (w.weekend.length > (B.weekendRecent || 4)) w.weekend.shift();
    return pick;
  }

  /* 아직 고르지 않은 주말 이야기 (홈 카드에 뜬다) */
  function pendingWeekend(state) {
    var f = state.flags || (state.flags = {});
    var p = f.weekendPending;
    if (!p || typeof p !== 'object') return null;
    var ev = null;
    (D.WEEKEND_EVENTS || []).forEach(function (e) { if (e.id === p.id) ev = e; });
    if (!ev) { f.weekendPending = null; return null; }
    return ev;
  }

  function weekendResultOf(state) {
    var f = state.flags || {};
    var r = f.weekendResult;
    return (r && typeof r === 'object' && r.text) ? r : null;
  }

  function chooseWeekendEvent(state, ev, idx) {
    if (!ev || !ev.choices || !ev.choices.length) return { ok: false, reason: '주말 이야기가 없어요.' };
    var f = state.flags || (state.flags = {});
    var ch = ev.choices[idx] || ev.choices[0];
    var eff = applyEffects(state, ch.effects, null);
    f.weekendDone = (f.weekendDone || 0) + 1;
    f.weekendLast = ev.id;
    f.weekendPending = null;
    f.weekendResult = {
      id: ev.id, title: ev.title, week: state.week, img: ev.img || '',
      text: ch.result || '', tags: effectTagsOf(eff)
    };
    return { ok: true, event: ev, choice: ch, effects: eff, result: ch.result, total: (f.weekendDone || 0) };
  }

  /* 효과 태그 (홈 카드·결과 화면 공용) */
  function effectTagsOf(eff) {
    var out = [];
    if (!eff) return out;
    if (eff.gold) out.push({ key: 'gold', text: (eff.gold > 0 ? '+' : '') + eff.gold + ' G', good: eff.gold > 0 });
    if (eff.reputation) out.push({ key: 'reputation', text: '평판 ' + (eff.reputation > 0 ? '+' : '') + eff.reputation, good: eff.reputation > 0 });
    Object.keys(eff.stats || {}).forEach(function (k) {
      var v = eff.stats[k];
      if (!v) return;
      var good = (k === 'fatigue' || k === 'stress') ? v < 0 : v > 0;
      out.push({ key: k, text: statName(k) + ' ' + (v > 0 ? '+' : '') + (Math.round(v * 10) / 10), good: good });
    });
    return out;
  }

  /* ---------- 축제 ---------- */
  function festivalDue(state) {
    var w = (state.week - 1) % 48 + 1;
    for (var i = 0; i < D.FESTIVALS.length; i++) if (D.FESTIVALS[i].week === w) return D.FESTIVALS[i];
    return null;
  }
  function festivalKey(state, f) { return dateOf(state.week).year + ':' + f.id; }
  function festivalStatus(state, f) {
    var w = worldOf(state);
    var due = festivalDue(state);
    var key = festivalKey(state, f);
    var rank = w.festival[key] || null;
    return {
      f: f, active: !!(due && due.id === f.id), done: !!rank, rank: rank,
      key: key, due: due ? due.id : null,
      cost: (D.ACTION_MAP['fest_' + f.id] || {}).cost || f.cost
    };
  }

  function participateFestival(state, festId, accuracy, rng) {
    rng = rng || Math.random;
    var f = null;
    D.FESTIVALS.forEach(function (x) { if (x.id === festId) f = x; });
    if (!f) return { ok: false, reason: '그런 축제가 없어요.' };
    var due = festivalDue(state);
    if (!due || due.id !== f.id) return { ok: false, reason: '지금은 이 축제가 열리는 주가 아니에요.' };
    var w = worldOf(state);
    var key = festivalKey(state, f);
    if (w.festival[key]) return { ok: false, reason: '이번 해 축제에는 이미 참가했어요.' };
    var act = D.ACTION_MAP['fest_' + f.id];
    var chk = checkAction(state, act.id);
    if (!chk.ok) return chk;

    var before = {}, goldBefore = state.gold;
    D.STATS.forEach(function (s) { before[s.key] = state.stats[s.key]; });
    var res = executeTurn(state, act.id, rng);
    if (!res.ok) return res;

    var acc = clamp(typeof accuracy === 'number' ? accuracy : 0.5, 0, 1);
    var statV = clamp((state.stats[f.stat] || 0) / 100, 0, 1);
    var score = Math.round(statV * 60 + acc * 40);
    var rank = score >= 86 ? 'S' : score >= 70 ? 'A' : score >= 55 ? 'B' : score >= 40 ? 'C' : 'D';
    var reward = f.ranks[rank] || null;
    var gains = { gold: 0, reputation: 0, item: null };
    if (reward) {
      state.gold += reward.gold; gains.gold = reward.gold;
      var rb = state.flags.reputation || 0;
      state.flags.reputation = clamp(rb + reward.rep, 0, B.reputationMax);
      gains.reputation = state.flags.reputation - rb;
      if (rank !== 'C' && rank !== 'D') {
        state.inventory[f.souvenir] = (state.inventory[f.souvenir] || 0) + 1;
        gains.item = D.ITEM_MAP[f.souvenir];
      }
    }
    worldOf(state).festival[key] = rank;

    var deltas = {};
    D.STATS.forEach(function (s) {
      var d = round((state.stats[s.key] - before[s.key]) * 10) / 10;
      if (Math.abs(d) >= 0.1) deltas[s.key] = d;
    });
    res.deltas = deltas;
    res.goldDelta = state.gold - goldBefore;
    res.festival = {
      f: f, rank: rank, score: score, accuracy: Math.round(acc * 100),
      mg: f.mg || 'timing', mgName: f.mgName || '축제 미니게임',
      stat: f.stat, statName: statName(f.stat), statValue: Math.round(state.stats[f.stat]),
      reward: reward, gains: gains, item: gains.item
    };
    /* v0.9.4 — 축제 일기를 받은 등급에 맞게 다듬는다 */
    if (res.diaryEntry) refineFestivalDiary(state, res.diaryEntry, f, rank);
    return res;
  }

  /* ---------- v0.6 — 전국 대회 3종 (축제와 별개) ---------- */
  function tournamentById(id) {
    for (var i = 0; i < D.TOURNAMENTS.length; i++) if (D.TOURNAMENTS[i].id === id) return D.TOURNAMENTS[i];
    return null;
  }
  function tournamentDue(state) {
    for (var i = 0; i < D.TOURNAMENTS.length; i++) if (D.TOURNAMENTS[i].week === state.week) return D.TOURNAMENTS[i];
    return null;
  }
  function tournamentStatus(state, t) {
    var w = worldOf(state);
    var rec = w.tournament[t.id] || null;
    var u = unlockInfo(state, t);
    var due = tournamentDue(state);
    return {
      t: t, active: !!(due && due.id === t.id), done: !!rec, result: rec,
      unlocked: u.ok, missing: u.missing, need: u.text,
      cost: (D.ACTION_MAP['tour_' + t.id] || {}).cost || t.cost,
      due: due ? due.id : null
    };
  }
  /* 점수 = 두 능력치 평균 60% + 미니게임 성적 40% (0~100) */
  function tournamentScore(state, t, accuracy) {
    var a = clamp(state.stats[t.stats[0]] || 0, 0, 100);
    var b = clamp(state.stats[t.stats[1]] || 0, 0, 100);
    var acc = clamp(typeof accuracy === 'number' ? accuracy : 0.5, 0, 1);
    return clamp(Math.round(((a + b) / 2) * 0.6 + acc * 100 * 0.4), 0, 100);
  }
  function participateTournament(state, tourId, accuracy, rng) {
    rng = rng || Math.random;
    var t = tournamentById(tourId);
    if (!t) return { ok: false, reason: '그런 대회가 없어요.' };
    var due = tournamentDue(state);
    if (!due || due.id !== t.id) return { ok: false, reason: '지금은 이 대회가 열리는 주가 아니에요.' };
    var w = worldOf(state);
    if (w.tournament[t.id]) return { ok: false, reason: '이 대회에는 이미 참가했어요.' };
    var u = unlockInfo(state, t);
    if (!u.ok) return { ok: false, locked: true, missing: u.missing, reason: u.text + '이(가) 필요해요' };
    var act = D.ACTION_MAP['tour_' + t.id];
    var chk = checkAction(state, act.id);
    if (!chk.ok) return chk;

    var before = {}, goldBefore = state.gold;
    D.STATS.forEach(function (s) { before[s.key] = state.stats[s.key]; });
    var res = executeTurn(state, act.id, rng);
    if (!res.ok) return res;

    var acc = clamp(typeof accuracy === 'number' ? accuracy : 0.5, 0, 1);
    var score = tournamentScore(state, t, acc);
    var rivals = (t.rivals || []).map(function (r) {
      var jitter = Math.round((rng() * 2 - 1) * 3);
      return { name: r.name, score: clamp(r.base + jitter, 0, 100) };
    });
    var better = 0;
    rivals.forEach(function (r) { if (r.score > score) better++; });
    var rank = better + 1;                     // 경쟁자 2명 → 1~3위
    var prize = (t.prizes && t.prizes[rank - 1]) || { gold: 0, rep: 0 };
    var gains = { gold: 0, reputation: 0, item: null };
    if (prize.gold) { state.gold += prize.gold; gains.gold = prize.gold; }
    if (prize.rep) {
      var rb = state.flags.reputation || 0;
      state.flags.reputation = clamp(rb + prize.rep, 0, B.reputationMax);
      gains.reputation = state.flags.reputation - rb;
    }
    if (rank === 1 && t.trophy) {
      state.inventory[t.trophy] = (state.inventory[t.trophy] || 0) + 1;
      gains.item = D.ITEM_MAP[t.trophy];
    }
    w.tournament[t.id] = { rank: rank, score: score, accuracy: Math.round(acc * 100), week: res.week, rivals: rivals };

    var deltas = {};
    D.STATS.forEach(function (s) {
      var d = round((state.stats[s.key] - before[s.key]) * 10) / 10;
      if (Math.abs(d) >= 0.1) deltas[s.key] = d;
    });
    res.deltas = deltas;
    res.goldDelta = state.gold - goldBefore;
    res.tournament = {
      t: t, rank: rank, score: score, accuracy: Math.round(acc * 100),
      mg: t.mg, mgName: t.mgName,
      statNames: t.stats.map(statName),
      statValues: t.stats.map(function (k) { return Math.round(state.stats[k]); }),
      rivals: rivals, prize: prize, gains: gains, item: gains.item,
      winLine: rank === 1 ? t.winLine : null
    };
    /* v0.9.4 — 전국 대회 일기를 받은 순위에 맞게 다듬는다 */
    if (res.diaryEntry) refineTournamentDiary(state, res.diaryEntry, t, rank);
    return res;
  }

  /* ---------- 노아의 속마음 ---------- */
  function heartLine(state, rng) {
    rng = rng || Math.random;
    var mood = moodOf(state);
    var tier = affectionTier(state);
    var lines = (D.HEART[mood] && D.HEART[mood][tier]) || D.HEART.neutral.low;
    var main = pickFrom(lines, rng);
    var h = state.history && state.history.length ? state.history[state.history.length - 1] : null;
    var act = h ? D.ACTION_MAP[h.action] : null;
    var kind = act ? (act.travel ? 'outing' : act.kind) : null;
    var extra = (kind && D.HEART_ACT[kind]) ? pickFrom(D.HEART_ACT[kind], rng) : '';
    return { mood: mood, tier: tier, line: main, extra: extra };
  }

  /* ---------- v0.5.1 — 꿈 보드 · 노아의 제안 · 졸업 편지 · 인연 후기 ---------- */
  function needLabel(k) {
    if (k === 'rep') return '평판';
    if (k === 'npcMax') return '한 사람 호감도';
    if (k === 'outings') return '지역 외출';
    if (k === 'festivals') return '축제 참가';
    return statName(k);
  }
  function needHave(state, k) {
    var w = worldOf(state);
    if (k === 'rep') return state.flags.reputation || 0;
    if (k === 'npcMax') {
      var mx = 0;
      Object.keys(D.NPCS).forEach(function (id) { if ((w.aff[id] || 0) > mx) mx = w.aff[id] || 0; });
      return mx;
    }
    if (k === 'outings') return w.outings || 0;
    if (k === 'festivals') return Object.keys(w.festival || {}).length;
    return state.stats[k] || 0;
  }

  /* 지금 상태에서 결말별 조건 달성률 (%) — 홈·능력치의 꿈 보드가 쓴다
     v0.8.3 — 가장 가까운 엔딩 TOP 3(미달성 포함)와 가장 부족한 핵심 스탯을 함께 계산한다. */
  function dreamBoard(state) {
    var rows = [];
    D.ENDING_LIST.forEach(function (e) {
      var keys = Object.keys(e.need || {});
      var row = { id: e.id, title: e.title, rank: e.rank, hint: e.hint, path: e.path, need: e.need || {}, missing: [], pct: 100, met: true };
      if (!keys.length) { row.always = true; rows.push(row); return; }
      var sum = 0;
      keys.forEach(function (k) {
        var need = e.need[k], have = needHave(state, k);
        var ratio = need > 0 ? Math.min(1, have / need) : 1;
        sum += ratio;
        if (ratio < 1) {
          row.missing.push({
            key: k, label: needLabel(k), need: need,
            have: Math.round(have * 10) / 10, left: Math.round((need - have) * 10) / 10,
            ratio: Math.round(ratio * 1000) / 1000
          });
        }
      });
      row.pct = Math.round((sum / keys.length) * 100);
      row.met = row.missing.length === 0;
      /* 가장 부족한 핵심 스탯 — 달성률이 가장 낮은 조건부터 */
      row.gaps = row.missing.slice().sort(function (a, b) { return a.ratio - b.ratio; });
      row.key = row.gaps[0] || null;
      row.keyLine = row.gaps.slice(0, 2).map(function (m) {
        return m.label + ' ' + m.need + '까지 ' + m.left;
      }).join(' · ');
      rows.push(row);
    });
    var ordinary = null;
    var list = rows.filter(function (r) { if (r.always) { ordinary = r; return false; } return true; });
    list.sort(function (a, b) { return b.pct - a.pct; });
    list.forEach(function (r, i) {
      r.pos = i + 1;
      r.top3 = i < 3;        // 가장 가까운 엔딩 TOP 3 (미달성 포함)
      r.near = i < 3 && r.pct >= 45;
    });
    var pinId = (state.flags && state.flags.dreamPin) || null;
    var pin = null;
    if (pinId) {
      list.forEach(function (r) { if (r.id === pinId) pin = r; });
    }
    return { list: list, top3: list.slice(0, 3), top: list[0] || null, ordinary: ordinary, pin: pin, pinId: pin ? pinId : null };
  }

  /* v0.8.3 — 꿈 보드에 결말을 꽂아 둔다 (같은 결말을 다시 누르면 뺀다) */
  function setDreamPin(state, id) {
    if (!state) return { ok: false, reason: '아직 노아가 없어요.' };
    if (id == null || id === '') {
      state.flags.dreamPin = null;
      return { ok: true, pin: null, ending: null };
    }
    var e = D.ENDINGS[id];
    if (!e) return { ok: false, reason: '그런 결말이 없어요.' };
    if (!Object.keys(e.need || {}).length) {
      return { ok: false, reason: '이 결말은 조건 없이 언제나 고를 수 있어요.' };
    }
    if (state.flags.dreamPin === id) {
      state.flags.dreamPin = null;
      return { ok: true, pin: null, ending: e, removed: true };
    }
    state.flags.dreamPin = id;
    return { ok: true, pin: id, ending: e };
  }

  /* 이번 주 노아의 제안 (없으면 null) */
  function proposalFor(state) {
    if (state.week > 48 * B.totalYears) return null;
    var done = state.flags.proposals || {};
    for (var i = 0; i < D.PROPOSALS.length; i++) {
      var p = D.PROPOSALS[i];
      if (state.week < p.week || state.week > p.week + 1) continue;
      if (done[p.id]) continue;
      var actId = p.action;
      if (!checkAction(state, actId).ok) actId = p.fallback;
      if (!actId || !checkAction(state, actId).ok) continue;
      var act = D.ACTION_MAP[actId];
      return {
        id: p.id, week: p.week, title: p.title, line: p.line,
        acceptLine: p.accept, declineLine: p.decline,
        action: act, fallback: actId !== p.action,
        cost: (act.cost || 0), pay: act.pay || 0
      };
    }
    return null;
  }

  /* 수락(그 일정을 이번 주에 실행) / 설득(다른 길 권하기) */
  function answerProposal(state, accept, rng) {
    var p = proposalFor(state);
    if (!p) return { ok: false, reason: '지금은 노아의 제안이 없어요.' };
    state.flags.proposals = state.flags.proposals || {};
    if (accept) {
      var res = executeTurn(state, p.action.id, rng);
      if (!res.ok) return res;
      res.proposal = {
        p: p, accepted: true, line: p.acceptLine,
        effects: {
          affection: Math.round(addStat(state.stats, 'affection', 1.5) * 10) / 10,
          happiness: Math.round(addStat(state.stats, 'happiness', 2) * 10) / 10,
          stress: Math.round(addStat(state.stats, 'stress', -3) * 10) / 10
        }
      };
      state.flags.proposals[p.id] = 'accept';
      return res;
    }
    state.flags.proposals[p.id] = 'decline';
    return {
      ok: true, proposal: {
        p: p, accepted: false, line: p.declineLine,
        effects: {
          confidence: Math.round(addStat(state.stats, 'confidence', 1) * 10) / 10,
          affection: Math.round(addStat(state.stats, 'affection', 0.3) * 10) / 10,
          stress: Math.round(addStat(state.stats, 'stress', 2) * 10) / 10
        }
      }
    };
  }

  /* 졸업 편지 — 결말 5군데 중 하나 */
  function graduationLetter(state, endingId) {
    var L = D.GRAD_LETTER;
    var gk = (L.map && L.map[endingId]) || 'home';
    var g = L.groups[gk] || L.groups.home;
    return { key: gk, name: g.name, open: L.open, sign: L.sign, body: g.body.slice(), endingId: endingId };
  }

  /* 가장 가까운 사람의 인연 후기 */
  function bestNpc(state) {
    var w = worldOf(state);
    var best = null, bestAff = -1;
    Object.keys(D.NPCS).forEach(function (id) {
      var a = w.aff[id] || 0;
      if (w.met[id] && a > bestAff) { bestAff = a; best = D.NPCS[id]; }
    });
    if (!best) return null;
    return {
      npc: best, aff: Math.round(bestAff),
      line: (D.NPC_EPILOGUE && D.NPC_EPILOGUE[best.id]) || ''
    };
  }

  /* =========================================================
     v0.9.3 — 엔딩 15종 후일담(1년 뒤 편지) · 이번 3년의 기록 요약
     ========================================================= */
  /* 결말 id → 1년 뒤 후일담 편지 (제목 · 한 줄 근황 · 4~6문장 본문) */
  function epilogueOf(endingId) {
    var e = D.ENDINGS[endingId];
    if (!e || !e.epilogue) return null;
    var ep = e.epilogue;
    var L = D.GRAD_LETTER || {};
    return {
      id: e.id, endingTitle: e.title,
      title: ep.title, news: ep.news,
      body: (ep.body || []).slice(),
      open: '1년이 지나고, 노아가 보냈어요',
      sign: L.sign || '— 노아가',
      label: '1년 뒤 편지'
    };
  }

  /* 결말 화면 · 도감 상세의 「이번 3년의 기록」 — 이미 세이브에 있는 값만 모은다.
     칭호(표시 중) · 가장 높은 성장 능력치 · 가장 가까운 사람(호감도) · 유적 최고 층 */
  function graduationRecord(state) {
    if (!state) return null;
    var a = ensureAch(state);
    var td = a.title ? (D.ACH_MAP || {})[a.title] : null;
    var s = state.stats || {};
    var top = null;
    (D.STATS || []).forEach(function (st) {
      if (st.group !== 'growth') return;
      var v = Math.round((s[st.key] || 0) * 10) / 10;
      if (!top || v > top.value) top = { key: st.key, name: st.name, value: v };
    });
    var best = bestNpc(state);
    var mf = dungeonMaxFloor(state);
    var floorName = '';
    if (mf > 0 && D.DUNGEON && D.DUNGEON.floors && D.DUNGEON.floors[mf - 1]) {
      floorName = D.DUNGEON.floors[mf - 1].name || '';
    }
    var w = worldOf(state);
    var dn = w.dungeon || {};
    return {
      title: td ? { id: a.title, name: td.title, icon: td.icon || '🏅' } : null,
      topStat: top,
      bestNpc: best ? {
        id: best.npc.id, name: best.npc.name, job: best.npc.job,
        aff: best.aff, img: best.npc.img
      } : null,
      dungeon: {
        floor: mf, name: floorName, deep: mf >= 4,
        clears: dn.clears || 0, deepClears: dn.deepClears || 0,
        best: dn.best || 0, deepBest: dn.deepBest || 0
      },
      loop: loopOf(state)
    };
  }

  function worldSummary(state) {
    var w = worldOf(state);
    var met = 0, best = null, bestAff = -1, festivals = 0;
    Object.keys(D.NPCS).forEach(function (id) {
      if (w.met[id]) met++;
      var a = w.aff[id] || 0;
      if (a > bestAff) { bestAff = a; best = D.NPCS[id]; }
    });
    Object.keys(w.festival).forEach(function () { festivals++; });
    return {
      met: met, npcTotal: Object.keys(D.NPCS).length, regions: D.REGIONS.length,
      outings: w.outings, festivals: festivals, best: best, bestAff: Math.max(0, Math.round(bestAff))
    };
  }

  /* =========================================================
     v0.7.0 — 모험의 길 · 잊혀진 지하 유적 (3층 미니 던전)
     선택형 턴제. 상태는 state.world.dungeon에 남겨 저장·불러오기에도 이어진다.
     ========================================================= */
  function dungeonOf(state) {
    var w = worldOf(state);
    if (!w.dungeon || typeof w.dungeon !== 'object') w.dungeon = {};
    var d = w.dungeon;
    if (typeof d.runs !== 'number') d.runs = 0;
    if (typeof d.clears !== 'number') d.clears = 0;
    if (typeof d.best !== 'number') d.best = 0;
    if (typeof d.week !== 'number') d.week = 0;
    if (typeof d.deepClears !== 'number') d.deepClears = 0;
    if (typeof d.deepBest !== 'number') d.deepBest = 0;
    if (typeof d.deepFirstWeek !== 'number') d.deepFirstWeek = 0;
    if (typeof d.firstClear !== 'boolean') d.firstClear = d.clears > 0;
    if (d.run === undefined) d.run = null;
    /* v0.9.0 — 가장 깊이 내려간 층(1~5) */
    if (typeof d.maxFloor !== 'number' || !isFinite(d.maxFloor)) {
      d.maxFloor = Math.min(5, Math.max(
        d.deepClears > 0 ? 5 : 0, d.deepBest || 0, Math.min(3, d.best || 0),
        d.run ? (d.run.floor || 1) : 0, d.runs > 0 ? 1 : 0
      ));
    }
    return d;
  }

  function dungeonStatus(state) {
    var d = dungeonOf(state);
    var rg = D.REGION_MAP[D.DUNGEON.region];
    var u = rg ? unlockInfo(state, rg) : { ok: false };
    return {
      d: d, run: d.run, runs: d.runs, clears: d.clears, best: d.best,
      entry: D.DUNGEON.entry, weekDone: d.week === state.week,
      unlocked: !!u.ok, need: u.text || '', region: rg,
      regionVisited: !!(rg && worldOf(state).visits[rg.id]),
      deepClears: d.deepClears || 0, deepBest: d.deepBest || 0,
      deepUnlocked: (d.clears || 0) >= ((D.DUNGEON.deep && D.DUNGEON.deep.unlockClears) || 1),
      deepNeed: (D.DUNGEON.deep && D.DUNGEON.deep.unlockClears) || 1
    };
  }

  function dungeonHpMax(state) {
    return Math.min(D.DUNGEON.hpMax, D.DUNGEON.hpBase + Math.round((state.stats.stamina || 0) * D.DUNGEON.hpPerStamina));
  }

  function dungeonFloor(n) {
    var fs = D.DUNGEON.floors;
    return fs[Math.max(0, Math.min(fs.length - 1, (n || 1) - 1))];
  }

  /* 탐험마다 3층 구성이 조금씩 달라진다 — 어떤 길은 보물이 먼저, 어떤 길은 함정이 먼저 나온다 */
  var DUNGEON_PLANS = [
    { kinds: ['battle', 'treasure', 'boss'], w: 3 },
    { kinds: ['battle', 'trap', 'boss'], w: 4 },
    { kinds: ['treasure', 'battle', 'boss'], w: 2 },
    { kinds: ['battle', 'battle', 'boss'], w: 2 }
  ];
  /* v0.8.0 — 심층 4층 구성 (5층은 항상 수호자) */
  var DEEP_PLANS = [
    { kinds: ['vault', 'boss'], w: 3 },
    { kinds: ['altar', 'boss'], w: 3 },
    { kinds: ['battle', 'boss'], w: 2 }
  ];
  function dungeonPlan(rng) {
    var total = 0;
    DUNGEON_PLANS.forEach(function (p) { total += p.w; });
    var r = (rng || Math.random)() * total;
    for (var i = 0; i < DUNGEON_PLANS.length; i++) {
      r -= DUNGEON_PLANS[i].w;
      if (r <= 0) return DUNGEON_PLANS[i].kinds.slice();
    }
    return DUNGEON_PLANS[0].kinds.slice();
  }
  function deepPlan(rng) {
    var total = 0;
    DEEP_PLANS.forEach(function (p) { total += p.w; });
    var r = (rng || Math.random)() * total;
    for (var i = 0; i < DEEP_PLANS.length; i++) {
      r -= DEEP_PLANS[i].w;
      if (r <= 0) return DEEP_PLANS[i].kinds.slice();
    }
    return DEEP_PLANS[0].kinds.slice();
  }
  function deepGateOpen(state) {
    var d = dungeonOf(state);
    return (d.clears || 0) >= ((D.DUNGEON.deep && D.DUNGEON.deep.unlockClears) || 1);
  }

  /* 층에 들어설 때 나오는 사건 — 탐험 계획(plan)의 종류를 그대로 쓴다 */
  function dungeonEncounter(state, floorNo, rng, planKind) {
    rng = rng || Math.random;
    var f = dungeonFloor(floorNo);
    var roll = rng();
    var kind;
    if (floorNo === 3 || floorNo >= 5) kind = 'boss';
    else if (planKind) kind = planKind;
    else if (floorNo === 4) kind = roll < 0.5 ? 'vault' : 'altar';
    else if (floorNo === 1) kind = roll < 0.32 ? 'treasure' : 'battle';
    else kind = roll < 0.5 ? 'trap' : 'battle';
    var enc = { kind: kind, floor: floorNo, name: f.name, sub: f.sub, line: f.line, turn: 1, enemy: null };
    if (kind === 'battle' || kind === 'boss') {
      var id = f.enemies[Math.floor(rng() * f.enemies.length) % f.enemies.length];
      var src = D.DUNGEON.enemies[id];
      var scale = floorNo >= 4 ? 1 + (floorNo - 3) * 0.10 : 1 + (floorNo - 1) * 0.12;
      var atkScale = floorNo >= 4 ? 1 + (floorNo - 3) * 0.08 : 1 + (floorNo - 1) * 0.1;
      enc.enemy = {
        id: src.id, name: src.name, icon: src.icon, boss: !!src.boss, deep: !!src.deep,
        hp: Math.round(src.hp * scale), maxHp: Math.round(src.hp * scale),
        atk: Math.round(src.atk * atkScale * 10) / 10,
        line: src.line
      };
      enc.line = src.line;
    } else if (kind === 'treasure') {
      enc.line = D.DUNGEON.treasure.line;
    } else if (kind === 'vault') {
      enc.line = D.DUNGEON.vault.line;
    } else if (kind === 'altar') {
      enc.line = D.DUNGEON.altarEvent.line;
    } else {
      enc.line = D.DUNGEON.trap.line;
    }
    return enc;
  }

  /* 제단 뒤의 심층 문 — 3층을 정복한 뒤 보스 대신 나오는 선택지 */
  function dungeonGate(state) {
    var G2 = D.DUNGEON.gate;
    return { kind: 'gate', floor: 3, name: '제단 뒤의 계단', sub: '심층으로 이어진 길',
      line: G2.line, turn: 1, enemy: null };
  }

  function dungeonStart(state, rng) {
    rng = rng || Math.random;
    var st = dungeonStatus(state);
    if (!st.unlocked) return { ok: false, reason: '아직 이 길로 갈 수 없어요. (' + st.need + ' 필요)' };
    if (st.run && !st.run.done) return { ok: false, reason: '이어서 탐험 중이에요.', resume: true, run: st.run };
    if (st.weekDone) return { ok: false, reason: '이번 주에는 이미 유적에 다녀왔어요.', weekDone: true };
    var e = D.DUNGEON.entry;
    if (state.gold < e.gold) return { ok: false, reason: '입장료가 모자라요. (' + e.gold + ' G 필요)', need: e.gold };
    if (state.stats.fatigue >= 96) return { ok: false, reason: '너무 지쳐 있어요. 먼저 쉬어야 해요.' };

    state.gold -= e.gold;
    var d = dungeonOf(state);
    d.week = state.week;
    d.runs += 1;
    d.maxFloor = Math.min(5, Math.max(parseInt(d.maxFloor, 10) || 0, 1));
    var maxHp = dungeonHpMax(state);
    var before = {}, goldBefore = state.gold;
    D.STATS.forEach(function (k) { before[k.key] = state.stats[k.key]; });
    addStat(state.stats, 'fatigue', e.fatigue);
    addStat(state.stats, 'stress', e.stress);
    /* v0.7.3 — 보상 요약 카드용: 입장료를 낸 뒤를 기준으로 스탯 변화를 모은다 */
    var statStart = {};
    D.STATS.forEach(function (k) { statStart[k.key] = state.stats[k.key]; });
    var run = {
      hp: maxHp, maxHp: maxHp, floor: 1, turn: 1, gold: 0, drops: [],
      log: [], done: false, result: null, enc: null, startedWeek: state.week,
      plan: dungeonPlan(rng), statStart: statStart, entryGold: e.gold
    };
    run.log.push({ kind: 'sys', text: '입장료 ' + e.gold + ' G를 내고 돌계단을 내려갔어요. (피로 +' + e.fatigue + ')' });
    run.enc = dungeonEncounter(state, 1, rng, run.plan[0]);
    run.log.push({ kind: 'stage', text: run.enc.line });
    d.run = run;

    var res = { ok: true, started: true, run: run, entry: e, enc: run.enc };
    res.goldDelta = state.gold - goldBefore;
    res.deltas = statDelta(state, before);
    return res;
  }

  function statDelta(state, before) {
    var out = {};
    D.STATS.forEach(function (s) {
      var v = Math.round((state.stats[s.key] - (before[s.key] || 0)) * 10) / 10;
      if (Math.abs(v) >= 0.1) out[s.key] = v;
    });
    return out;
  }

  function dungeonDamage(state, act, rng) {
    var statV = state.stats[act.stat] || 0;
    var chance = clamp(act.hit + (statV - 35) / 400, 0.35, 0.97);
    if (rng() >= chance) return { hit: false, dmg: 0, chance: chance };
    return { hit: true, dmg: Math.round(act.flat + statV * act.pow + rng() * 4), chance: chance };
  }

  /* 한 층을 마쳤을 때 — 보상 지급 후 다음 층(또는 완료) 준비 */
  function dungeonAdvance(state, run, rng) {
    var f = dungeonFloor(run.floor);
    if (run.floor >= D.DUNGEON.floors.length) {
      run.done = true;
      run.result = 'clear';
      return { cleared: true };
    }
    run.floor += 1;
    run.turn = 1;
    /* v0.9.0 — 업적 진행도: 도달한 가장 깊은 층 */
    var ddg = dungeonOf(state);
    ddg.maxFloor = Math.min(5, Math.max(parseInt(ddg.maxFloor, 10) || 0, run.floor));
    var heal = 0;
    /* v0.8.0 — 5층 수호자의 홀에 들어설 때 별빛 수정이 기운을 조금 채워 준다 */
    if (run.floor === 5) {
      heal = Math.max(0, Math.min(16, run.maxHp - run.hp));
      run.hp += heal;
    }
    run.enc = dungeonEncounter(state, run.floor, rng, run.deepPlan ? run.deepPlan[run.floor - 4] : (run.plan ? run.plan[run.floor - 1] : null));
    run.log.push({ kind: 'stage', text: (heal > 0 ? '별빛 수정이 기운을 채워 줬어요. (기운 +' + heal + ') ' : '') + run.enc.line });
    return { next: run.floor, heal: heal };
  }

  /* v0.7.3 — 탐험 하나의 보상 요약 (획득 골드 · 스탯 변화 · 첫 정복 여부) */
  function dungeonSettle(state, run) {
    run.entryGold = typeof run.entryGold === 'number' ? run.entryGold : D.DUNGEON.entry.gold;
    run.goldNet = (run.gold || 0) - run.entryGold;
    run.statGain = run.statStart ? statDelta(state, run.statStart) : {};
    return run;
  }

  function dungeonFinish(state, run, how) {
    var d = dungeonOf(state);
    run.done = true;
    run.result = how;
    d.run = run;
    var reached = how === 'defeat' ? Math.max(1, run.floor - 1) : run.floor;
    d.best = Math.max(d.best, Math.min(reached, D.DUNGEON.floors.length));
    var wasFirst = (d.clears || 0) === 0;
    var deepFirst = false;
    if (how === 'clear' || how === 'deepclear') d.clears += 1;
    if (how === 'deepclear') {
      deepFirst = (d.deepClears || 0) === 0;
      d.deepClears = (d.deepClears || 0) + 1;
      d.deepBest = Math.max(d.deepBest || 0, run.floor);
      if (deepFirst) d.deepFirstWeek = state.week;
    }
    run.firstClear = how === 'clear' && wasFirst;
    run.deepFirst = how === 'deepclear' && deepFirst;
    run.clearsAfter = d.clears;
    run.deepClearsAfter = d.deepClears || 0;
    d.week = state.week;
    dungeonSettle(state, run);
    /* v0.9.4 — 유적 탐험 결과를 노아의 일기에 남긴다 */
    writeDungeonDiary(state, run, how);
  }

  /* 전투 한 턴 · 보물/함정 선택 한 번 */
  function dungeonAct(state, actId, rng) {
    rng = rng || Math.random;
    var d = dungeonOf(state);
    var run = d.run;
    if (!run) return { ok: false, reason: '탐험 중이 아니에요.' };
    if (run.done) return { ok: false, reason: '이미 끝난 탐험이에요.' };
    var enc = run.enc;
    var before = {}, goldBefore = state.gold;
    D.STATS.forEach(function (k) { before[k.key] = state.stats[k.key]; });
    var ev = [];
    var out = { ok: true };

    if (enc.kind === 'battle' || enc.kind === 'boss') {
      var act = null;
      D.DUNGEON.acts.forEach(function (a) { if (a.id === actId) act = a; });
      if (!act) return { ok: false, reason: '그런 행동은 할 수 없어요.' };
      var e = enc.enemy;
      var r = dungeonDamage(state, act, rng);
      if (r.hit) {
        e.hp = Math.max(0, e.hp - r.dmg);
        ev.push({ kind: 'good', text: act.name + ' — ' + e.name + '에게 ' + r.dmg + ' 피해를 줬어요.' });
      } else {
        ev.push({ kind: 'bad', text: act.name + ' — 빗나갔어요! ' + (actId === 'spell' ? '주문이 흩어졌어요.' : '자세가 무너졌어요.') });
      }
      if (e.hp <= 0) {
        ev.push({ kind: 'good', text: e.name + '이(가) 쓰러졌어요.' });
        var f = dungeonFloor(run.floor);
        var reward = e.boss ? (e.deep ? D.DUNGEON.deepBoss : D.DUNGEON.boss) : null;
        var gold = e.boss ? (reward.gold[0] + Math.floor(rng() * (reward.gold[1] - reward.gold[0] + 1)))
          : (f.gold + Math.floor(rng() * 6));
        state.gold += gold;
        run.gold += gold;
        ev.push({ kind: 'gold', text: gold + ' G를 얻었어요.' });
        if (e.boss) {
          var g = reward.gains;
          Object.keys(g).forEach(function (k) { if (k in state.stats) addStat(state.stats, k, g[k]); });
          var rb = state.flags.reputation || 0;
          state.flags.reputation = clamp(rb + reward.rep, 0, B.reputationMax);
          if (reward.gift) {
            state.inventory[reward.gift] = (state.inventory[reward.gift] || 0) + 1;
            run.drops.push(reward.gift);
            ev.push({ kind: 'item', text: '기념품 「' + D.ITEM_MAP[reward.gift].name + '」을(를) 손에 넣었어요.' });
          }
          if (e.deep) {
            /* v0.8.0 — 심층 보스(고대 수호자) — 심층 정복 */
            dungeonFinish(state, run, 'deepclear');
            ev.push({ kind: 'clear', text: '별빛 수정이 노아의 손에 내려앉았어요. 심층까지 정복했어요!' });
            out.cleared = true;
            out.deepCleared = true;
            out.deepFirst = !!run.deepFirst;
          } else if (deepGateOpen(state)) {
            /* 3층을 정복한 뒤 — 제단 뒤에 심층으로 내려가는 계단이 열린다 (선택) */
            run.enc = dungeonGate(state);
            run.turn = 1;
            run.log.push({ kind: 'gate', text: run.enc.line });
            ev.push({ kind: 'sys', text: '제단 뒤에서 아래로 이어진 계단이 드러났어요. 심층으로 내려갈 수 있어요.' });
            out.gate = true;
          } else {
            dungeonFinish(state, run, 'clear');
            ev.push({ kind: 'clear', text: '봉인된 제단의 문이 열렸어요. 유적을 정복했어요!' });
            out.cleared = true;
          }
        } else {
          addStat(state.stats, 'stamina', 0.8);
          addStat(state.stats, 'confidence', 0.4);
          var heal = Math.min(8, run.maxHp - run.hp);
          run.hp += heal;
          ev.push({ kind: 'good', text: '숨을 고르고 다음 층으로 내려가요.' + (heal > 0 ? ' (기운 +' + heal + ')' : '') });
          var adv = dungeonAdvance(state, run, rng);
          out.next = adv.next || null;
        }
      } else {
        /* 반격 — 견디며 반격은 피해를 줄이고, 주문 실패는 더 크게 맞는다 */
        var mult = act.guard;
        var bonus = 1;
        if (e.boss && run.turn % 3 === 0) {
          bonus = 1.5;
          ev.push({
            kind: 'warn',
            text: e.deep ? '수정이 울려요 — 수호자가 별빛 창을 내질렀어요!' : '제단이 울려요 — 골렘이 돌조각을 쏟아 냈어요!'
          });
        }
        var dmgTaken = Math.round(e.atk * (0.8 + rng() * 0.5) * mult * bonus);
        run.hp = Math.max(0, run.hp - dmgTaken);
        ev.push({ kind: 'bad', text: e.name + '의 반격 — ' + dmgTaken + ' 피해를 입었어요.' });
        run.turn += 1;
        if (run.hp <= 0) {
          dungeonFinish(state, run, 'defeat');
          addStat(state.stats, 'fatigue', 10);
          addStat(state.stats, 'stress', 8);
          ev.push({ kind: 'defeat', text: '무릎이 꺾였어요. 노아가 가까스로 유적을 빠져나왔어요.' });
          out.defeated = true;
        }
      }
    } else if (enc.kind === 'gate') {
      /* v0.8.0 — 제단 뒤의 심층 문: 내려가거나 정복 기록을 남기고 돌아가기 */
      var gacts = D.DUNGEON.gate.acts;
      var gpick = null;
      gacts.forEach(function (a) { if (a.id === actId) gpick = a; });
      if (!gpick) return { ok: false, reason: '그런 행동은 할 수 없어요.' };
      if (gpick.id === 'return3') {
        dungeonFinish(state, run, 'clear');
        ev.push({ kind: 'clear', text: '계단을 뒤로하고 제단을 넘었다고 기록했어요.' });
        out.cleared = true;
      } else {
        run.deep = true;
        run.floor = 4;
        run.turn = 1;
        var dgate = dungeonOf(state);
        dgate.maxFloor = Math.min(5, Math.max(parseInt(dgate.maxFloor, 10) || 0, 4));
        run.deepPlan = deepPlan(rng);
        var dheal = Math.max(0, Math.min(D.DUNGEON.deep.heal, run.maxHp - run.hp));
        run.hp += dheal;
        run.enc = dungeonEncounter(state, 4, rng, run.deepPlan[0]);
        run.log.push({ kind: 'stage', text: '계단을 내려가 심층에 들어섰어요.' + (dheal > 0 ? ' (기운 +' + dheal + ')' : '') });
        run.log.push({ kind: 'stage', text: run.enc.line });
        ev.push({ kind: 'good', text: '심층으로 내려갔어요.' + (dheal > 0 ? ' 기운 +' + dheal : '') });
        out.deep = true;
        out.next = 4;
      }
    } else if (enc.kind === 'vault' || enc.kind === 'altar') {
      /* v0.8.0 — 심층 선택지: 숨겨진 보물고 · 고대의 제단 */
      var dtbl = enc.kind === 'vault' ? D.DUNGEON.vault : D.DUNGEON.altarEvent;
      var dpick = null;
      dtbl.acts.forEach(function (a) { if (a.id === actId) dpick = a; });
      if (!dpick) return { ok: false, reason: '그런 행동은 할 수 없어요.' };
      var dhurt = 0;
      var isSafe = dpick.id === 'vault_back' || dpick.id === 'altar_leave';
      if (isSafe) {
        addStat(state.stats, 'fatigue', dpick.fatigue || 2);
        ev.push({ kind: 'sys', text: '그 자리를 뒤로하고 다음 길로 가요. (피로 +' + (dpick.fatigue || 2) + ')' });
      } else {
        var dsv = dpick.check ? (state.stats[dpick.check] || 0) : 0;
        var dchance = dpick.check ? clamp(0.5 + (dsv - dpick.dc) / 100, 0.25, 0.92) : 1;
        var dwin = dpick.id === 'vault_open' ? rng() >= (dpick.trap || 0.3) : (rng() < dchance);
        if (dwin) {
          var dgold = dpick.gold[0] + Math.floor(rng() * (dpick.gold[1] - dpick.gold[0] + 1));
          if (dgold > 0) {
            state.gold += dgold;
            run.gold += dgold;
            ev.push({ kind: 'gold', text: dgold + ' G를 얻었어요.' });
          }
          if (dpick.gain) {
            Object.keys(dpick.gain).forEach(function (k) {
              if (!(k in state.stats)) return;
              addStat(state.stats, k, gainAmount(state.stats, k, dpick.gain[k]));
            });
            ev.push({ kind: 'good', text: dpick.okLine || '깊은 곳의 기운이 노아에게 스며들었어요.' });
          }
          /* 심층 선택지를 잘 풀면 숨을 고르며 기운을 조금 되찾는다 */
          var dheal2 = Math.max(0, Math.min(8, run.maxHp - run.hp));
          if (dheal2 > 0) {
            run.hp += dheal2;
            ev.push({ kind: 'good', text: '숨을 고르며 기운을 되찾았어요. (기운 +' + dheal2 + ')' });
          }
          if (dpick.drop && rng() < (dpick.dropChance || 0)) {
            state.inventory[dpick.drop] = (state.inventory[dpick.drop] || 0) + 1;
            run.drops.push(dpick.drop);
            ev.push({ kind: 'item', text: (dpick.dropLine || '희귀한 것을 얻었어요.') + ' 「' + D.ITEM_MAP[dpick.drop].name + '」' });
          }
        } else {
          dhurt = dpick.hurt || 8;
          ev.push({ kind: 'bad', text: enc.kind === 'vault'
            ? '상자를 여는 순간 파르르 떨리더니, 뚜껑이 세게 닫혔어요! ' + dhurt + ' 피해.'
            : '수정이 시퍼렇게 번쩍이고 열기가 뿜어졌어요. ' + dhurt + ' 피해.' });
        }
      }
      if (dhurt) {
        run.hp = Math.max(0, run.hp - dhurt);
        if (run.hp <= 0) {
          dungeonFinish(state, run, 'defeat');
          addStat(state.stats, 'fatigue', 10);
          addStat(state.stats, 'stress', 8);
          ev.push({ kind: 'defeat', text: '더는 걸을 수 없어요. 노아가 가까스로 유적을 빠져나왔어요.' });
          out.defeated = true;
        }
      }
      if (!out.defeated) {
        var dadv = dungeonAdvance(state, run, rng);
        out.next = dadv.next || null;
        if (dadv.cleared) out.cleared = true;
      }
    } else if (enc.kind === 'treasure' || enc.kind === 'trap') {
      var table = enc.kind === 'treasure' ? D.DUNGEON.treasure : D.DUNGEON.trap;
      var pick = null;
      table.acts.forEach(function (a) { if (a.id === actId) pick = a; });
      if (!pick) return { ok: false, reason: '그런 행동은 할 수 없어요.' };
      var statV = pick.check ? (state.stats[pick.check] || 0) : 0;
      var chance = pick.check ? clamp(0.5 + (statV - pick.dc) / 100, 0.25, 0.92) : 1;
      var ok = pick.check ? (rng() < chance) : true;
      var hurt = 0;
      if (enc.kind === 'treasure') {
        if (pick.id === 'pass') {
          ev.push({ kind: 'sys', text: '상자를 그냥 지나쳤어요. 마음이 조금 아쉬워요.' });
        } else if (pick.id === 'open') {
          if (rng() < 0.35) {
            hurt = 12;
            ev.push({ kind: 'bad', text: '뚜껑을 여는 순간 작은 화살이 튀어나왔어요! ' + hurt + ' 피해.' });
          } else {
            var g1 = pick.gold[0] + Math.floor(rng() * (pick.gold[1] - pick.gold[0] + 1));
            state.gold += g1; run.gold += g1;
            ev.push({ kind: 'gold', text: '상자 안에서 ' + g1 + ' G를 찾았어요.' });
          }
        } else if (ok) {
          var g2 = pick.gold[0] + Math.floor(rng() * (pick.gold[1] - pick.gold[0] + 1));
          state.gold += g2; run.gold += g2;
          ev.push({ kind: 'good', text: '자물쇠의 흠집을 읽어 냈어요. 함정을 피해 ' + g2 + ' G를 꺼냈어요.' });
        } else {
          hurt = 8;
          ev.push({ kind: 'bad', text: '자물쇠를 살피다 발판을 밟았어요. ' + hurt + ' 피해.' });
        }
      } else {
        if (pick.id === 'back') {
          addStat(state.stats, 'fatigue', pick.fatigue || 4);
          ev.push({ kind: 'sys', text: '돌아서 다른 길로 갔어요. 조금 멀지만 안전해요. (피로 +' + (pick.fatigue || 4) + ')' });
        } else if (ok) {
          var g3 = pick.gold[0] + Math.floor(rng() * (pick.gold[1] - pick.gold[0] + 1));
          state.gold += g3; run.gold += g3;
          ev.push({ kind: 'good', text: '발판을 정확히 밟고 건넜어요. ' + g3 + ' G도 주웠어요.' });
        } else {
          hurt = pick.hurt || 10;
          ev.push({ kind: 'bad', text: '발판이 꺼졌어요! ' + hurt + ' 피해를 입었어요.' });
        }
      }
      if (hurt) {
        run.hp = Math.max(0, run.hp - hurt);
        if (run.hp <= 0) {
          dungeonFinish(state, run, 'defeat');
          addStat(state.stats, 'fatigue', 10);
          addStat(state.stats, 'stress', 8);
          ev.push({ kind: 'defeat', text: '더는 걸을 수 없어요. 노아가 가까스로 유적을 빠져나왔어요.' });
          out.defeated = true;
        }
      }
      if (!out.defeated) {
        var adv2 = dungeonAdvance(state, run, rng);
        out.next = adv2.next || null;
        if (adv2.cleared) out.cleared = true;
      }
    }

    ev.forEach(function (x) { run.log.push(x); });
    if (run.log.length > 40) run.log = run.log.slice(-40);
    d.run = run;
    out.run = run;
    out.enc = run.enc;
    out.events = ev;
    out.goldDelta = state.gold - goldBefore;
    out.deltas = statDelta(state, before);
    return out;
  }

  function dungeonLeave(state) {
    var d = dungeonOf(state);
    var cleared = false;
    if (d.run && !d.run.done) {
      if (d.run.enc && d.run.enc.kind === 'gate') {
        /* 제단을 넘은 뒤 심층의 문에서 그냥 나가도 3층 정복으로 기록한다 */
        dungeonFinish(state, d.run, 'clear');
        cleared = true;
      } else {
        d.run.done = true;
        d.run.result = 'leave';
        d.run.firstClear = false;
        dungeonSettle(state, d.run);
        /* v0.9.4 — 무리하지 않고 후퇴한 탐험도 일기에 남긴다 */
        writeDungeonDiary(state, d.run, 'leave');
      }
    }
    d.run = null;
    return { ok: true, cleared: cleared };
  }

  function dungeonSummary(state) {
    var d = dungeonOf(state);
    return { runs: d.runs, clears: d.clears, best: d.best, weekDone: d.week === state.week, run: d.run,
      deepClears: d.deepClears || 0, deepBest: d.deepBest || 0 };
  }

  /* =========================================================
     v0.9.0 — 업적·도전과제 (34종) · 칭호
     달성 기록은 세이브(state.achievements)와 영구 보관(archive.achievements)에 함께 남는다.
     보상은 칭호 표시뿐이라 골드·능력치 밸런스에는 영향이 없다.
     ========================================================= */
  var COUNTER_KEYS = ['turns', 'planRuns', 'edu', 'job', 'months', 'careTalk', 'carePraise', 'careCounsel', 'careGift', 'pets', 'bgm'];
  function ensureCounters(state) {
    if (!state.counters || typeof state.counters !== 'object') state.counters = {};
    var c = state.counters;
    COUNTER_KEYS.forEach(function (k) {
      var n = parseInt(c[k], 10);
      c[k] = (isFinite(n) && n >= 0) ? Math.min(999999, n) : 0;
    });
    return c;
  }
  function ensureAch(state) {
    if (!state.achievements || typeof state.achievements !== 'object') state.achievements = {};
    var a = state.achievements;
    if (!a.unlocked || typeof a.unlocked !== 'object') a.unlocked = {};
    if (a.title != null) {
      var def = (D.ACH_MAP || {})[a.title];
      if (typeof a.title !== 'string' || !def || !def.title || !a.unlocked[a.title]) a.title = null;
    }
    return a;
  }
  function achievementArchive() {
    var S = global.NM_STORE;
    if (S && S.archive && S.archive.load) {
      try { return S.archive.load(); } catch (e) {}
    }
    return { endings: {}, album: [], achievements: {}, title: null, clears: 0 };
  }
  function dungeonMaxFloor(state) {
    var w = worldOf(state);
    var d = w.dungeon;
    if (!d || typeof d !== 'object') return 0;
    var mf = Math.min(5, Math.max(0, parseInt(d.maxFloor, 10) || 0));
    if ((d.deepClears || 0) > 0) mf = Math.max(mf, 5);
    if ((d.deepBest || 0) > 0) mf = Math.max(mf, Math.min(5, d.deepBest));
    if ((d.best || 0) > 0) mf = Math.max(mf, Math.min(3, d.best));
    if (d.run && d.run.floor) mf = Math.max(mf, Math.min(5, d.run.floor));
    return mf;
  }

  /* 업적 하나의 현재 진행 값 (target과 비교해 달성 여부를 정한다) */
  function achievementValue(def, state, arch) {
    var c = ensureCounters(state);
    var w = worldOf(state);
    arch = arch || achievementArchive();
    var s = state.stats || {};
    switch (def.metric) {
      case 'turns': return c.turns;
      case 'planRuns': return c.planRuns;
      case 'edu': return c.edu;
      case 'job': return c.job;
      case 'months': return c.months;
      case 'maxGrowth': {
        var mx = 0;
        D.STATS.forEach(function (st) { if (st.group === 'growth' && (s[st.key] || 0) > mx) mx = s[st.key] || 0; });
        return Math.floor(mx);
      }
      case 'growth30': {
        var n = 0;
        D.STATS.forEach(function (st) { if (st.group === 'growth' && (s[st.key] || 0) >= 30) n += 1; });
        return n;
      }
      case 'pets': return c.pets;
      case 'careTalk': return c.careTalk;
      case 'carePraise': return c.carePraise;
      case 'careCounsel': return c.careCounsel;
      case 'careGift': return c.careGift;
      case 'met':
        return Object.keys(D.NPCS || {}).filter(function (id) { return !!(w.met && w.met[id]); }).length;
      case 'dungeonRuns': return (w.dungeon && w.dungeon.runs) || 0;
      case 'dungeonClears': return (w.dungeon && w.dungeon.clears) || 0;
      case 'dungeonFloor': return dungeonMaxFloor(state);
      case 'deepClears': return (w.dungeon && w.dungeon.deepClears) || 0;
      case 'festivalCount': return Object.keys(w.festival || {}).length;
      case 'festivalS':
        return Object.keys(w.festival || {}).filter(function (k) { return w.festival[k] === 'S'; }).length;
      case 'tournamentCount': return Object.keys(w.tournament || {}).length;
      case 'tournamentWins':
        return Object.keys(w.tournament || {}).filter(function (k) { return w.tournament[k] && w.tournament[k].rank === 1; }).length;
      case 'endingCount': return Object.keys(arch.endings || {}).length;
      case 'endingHidden':
        return Object.keys(arch.endings || {}).filter(function (id) { return D.ENDINGS[id] && D.ENDINGS[id].rank === 'hidden'; }).length;
      case 'loop': return loopOf(state);
      case 'furniture': return furniturePlaced(state).length;
      case 'bgmPreview': return c.bgm;
      case 'album': return (arch.album || []).length;
      default: return 0;
    }
  }

  function achievementRow(def, state, arch) {
    var a = ensureAch(state);
    var done = !!a.unlocked[def.id];
    var raw = achievementValue(def, state, arch);
    var val = Math.max(0, Math.min(def.target, raw));
    if (done) val = def.target;
    var rec = done ? a.unlocked[def.id] : null;
    return {
      id: def.id, cat: def.cat, icon: def.icon, name: def.name, desc: def.desc,
      target: def.target, unit: def.unit || '', metric: def.metric, title: def.title || null,
      value: val, raw: raw, done: done,
      pct: Math.round((done ? 1 : Math.min(1, raw / def.target)) * 100),
      at: rec ? (rec.at || 0) : 0, week: rec ? (rec.week || 0) : 0,
      retro: rec ? !!rec.retro : false,
      equippedTitle: a.title === def.id
    };
  }

  function achievementList(state, arch) {
    arch = arch || achievementArchive();
    return (D.ACHIEVEMENTS || []).map(function (def) { return achievementRow(def, state, arch); });
  }

  function achievementSummary(state, arch) {
    arch = arch || achievementArchive();
    var list = achievementList(state, arch);
    var done = list.filter(function (r) { return r.done; }).length;
    var cats = (D.ACH_CATS || []).map(function (c) {
      var rows = list.filter(function (r) { return r.cat === c.id; });
      return { id: c.id, name: c.name, sub: c.sub, done: rows.filter(function (r) { return r.done; }).length, total: rows.length };
    });
    var a = ensureAch(state);
    var td = a.title ? (D.ACH_MAP || {})[a.title] : null;
    return {
      done: done, total: list.length, pct: list.length ? Math.round(done / list.length * 100) : 0,
      cats: cats, title: a.title, titleName: td ? td.title : null, titleIcon: td ? td.icon : null
    };
  }

  /* 업적 판정 — 새로 달성한 것만 반환하고, 중복 지급·중복 기록을 막는다.
     state.achievements와 영구 보관(archive.achievements)을 함께 갱신한다. */
  function checkAchievements(state, opts) {
    opts = opts || {};
    if (!state) return { ok: false, newly: [] };
    var a = ensureAch(state);
    var S = global.NM_STORE;
    var arch = achievementArchive();
    var changed = false;
    /* 영구 보관(지난 회차 포함)에 이미 있는 업적을 이 세이브에 합친다 — 새 달성으로 치지 않는다 */
    Object.keys(arch.achievements || {}).forEach(function (id) {
      if (!D.ACH_MAP[id] || a.unlocked[id]) return;
      var r = arch.achievements[id];
      a.unlocked[id] = { at: r.at || 0, week: r.week || 0, loop: r.loop || 1, retro: !!r.retro };
      changed = true;
    });
    if (!a.title && arch.title && D.ACH_MAP[arch.title] && D.ACH_MAP[arch.title].title && a.unlocked[arch.title]) { a.title = arch.title; changed = true; }
    var newly = [];
    (D.ACHIEVEMENTS || []).forEach(function (def) {
      if (a.unlocked[def.id]) return;
      if (achievementValue(def, state, arch) < def.target) return;
      var rec = { at: Date.now(), week: state.week || 1, loop: loopOf(state), retro: !!opts.retro };
      a.unlocked[def.id] = rec;
      if (S && S.archive && S.archive.recordAchievement) S.archive.recordAchievement(def.id, rec);
      if (def.title && !a.title) {
        a.title = def.id;
        if (S && S.archive && S.archive.setTitle) S.archive.setTitle(def.id);
      }
      newly.push({ id: def.id, name: def.name, desc: def.desc, icon: def.icon, title: def.title || null, cat: def.cat });
      changed = true;
    });
    return { ok: true, newly: newly, changed: changed, done: Object.keys(a.unlocked).length, total: (D.ACHIEVEMENTS || []).length, title: a.title };
  }

  /* 불러오기·새 시작 때: 지난 회차·예전 세이브에 이미 쌓인 기록을 조용히 소급 달성한다 */
  function syncAchievements(state) {
    if (!state) return { ok: false, newly: [] };
    return checkAchievements(state, { retro: true });
  }

  /* 칭호 표시 바꾸기 (같은 칭호를 다시 누르면 해제) */
  function setAchievementTitle(state, id) {
    if (!state) return { ok: false, reason: '아직 노아가 없어요.' };
    var a = ensureAch(state);
    var S = global.NM_STORE;
    if (id == null || id === '' || a.title === id) {
      a.title = null;
      if (S && S.archive && S.archive.setTitle) S.archive.setTitle(null);
      return { ok: true, title: null, cleared: true };
    }
    var def = (D.ACH_MAP || {})[id];
    if (!def || !def.title) return { ok: false, reason: '칭호가 없는 업적이에요.' };
    if (!a.unlocked[id]) return { ok: false, reason: '아직 달성하지 않은 업적이에요.' };
    a.title = id;
    if (S && S.archive && S.archive.setTitle) S.archive.setTitle(id);
    return { ok: true, title: id, def: def };
  }

  /* 누적 카운터 올리기 (설정 BGM 미리 듣기 등 UI에서 일어나는 일) */
  function markCounter(state, key, delta) {
    if (!state || COUNTER_KEYS.indexOf(key) < 0) return 0;
    var c = ensureCounters(state);
    c[key] = Math.min(999999, Math.max(0, c[key] + (typeof delta === 'number' ? delta : 1)));
    return c[key];
  }

  global.NM_GAME = {
    createState: createState,
    createPlusState: createPlusState,
    PLUS_BONUS: PLUS_BONUS,
    loopNumber: loopNumber, loopOf: loopOf, loopLabel: loopLabel, isLoopRun: isLoopRun,
    loopKickoff: loopKickoff, bondBook: bondBook,
    dungeonSettle: dungeonSettle,
    dateOf: dateOf, dateLabel: dateLabel, yearLabel: yearLabel,
    rateFor: rateFor, canExecute: canExecute, checkAction: checkAction,
    unlockInfo: unlockInfo, isUnlocked: isUnlocked,
    executeTurn: executeTurn, settleMonth: settleMonth, judgeEnding: judgeEnding,
    moodOf: moodOf, affectionTier: affectionTier, pickLine: pickLine, pickFrom: pickFrom,
    statusLabel: statusLabel, faceFor: faceFor, faceForEvent: faceForEvent,
    talk: talk, careTalk: careTalk, carePraise: carePraise, careCounsel: careCounsel,
    careGift: careGift, careStatus: careStatus, giftList: giftList,
    /* v0.8.0 — 홈 쓰다듬기·속마음 · 일정 예상 미리보기 */
    petNow: petNow, heartWhisper: heartWhisper, petMood: petMood,
    previewAction: previewAction, previewPlan: previewPlan, livingCostAt: livingCostAt,
    /* v0.9.14 — ✨ 추천 일정 */
    recommendPlan: recommendPlan,
    /* v0.8.2 — 한 달 계획 한 번에 실행 */
    runPlan: runPlan, runPlanStopCheck: runPlanStopCheck,
    /* v0.9.1 — 한 달 계획 저장 · 프리셋 · 지난 계획 */
    syncMonthPlan: syncMonthPlan, setMonthPlan: setMonthPlan,
    planCleanActions: planCleanActions, planFilledCount: planFilledCount,
    saveMonthPreset: saveMonthPreset, deleteMonthPreset: deleteMonthPreset,
    applyMonthTemplate: applyMonthTemplate, rememberLastMonthPlan: rememberLastMonthPlan,
    MONTH_PRESET_MAX: MONTH_PRESET_MAX, MONTH_PRESET_NAME_MAX: MONTH_PRESET_NAME_MAX,
    buyItem: buyItem, useItem: useItem, hasItem: hasItem,
    equippedOf: equippedOf, outfitPortrait: outfitPortrait, portraitFor: portraitFor,
    equipOutfit: equipOutfit, equipAcc: equipAcc, placeFurniture: placeFurniture,
    furniturePlaced: furniturePlaced, dressSummary: dressSummary, ownsOutfit: ownsOutfit,
    endingMet: endingMet, eligibleEndings: eligibleEndings, endingCandidates: endingCandidates,
    chooseEnding: chooseEnding,
    illnessRisk: illnessRisk, rollIllness: rollIllness, cureIllness: cureIllness,
    decorItems: decorItems, applyDecorPassive: applyDecorPassive,
    /* v0.9.8 — 꾸미기 프리셋 (내 코디 · 내 방) */
    saveOutfitPreset: saveOutfitPreset, deleteOutfitPreset: deleteOutfitPreset, applyOutfitPreset: applyOutfitPreset,
    renameOutfitPreset: renameOutfitPreset,
    saveRoomPreset: saveRoomPreset, deleteRoomPreset: deleteRoomPreset, applyRoomPreset: applyRoomPreset,
    renameRoomPreset: renameRoomPreset,
    OUTFIT_PRESET_MAX: OUTFIT_PRESET_MAX, OUTFIT_PRESET_NAME_MAX: OUTFIT_PRESET_NAME_MAX,
    ROOM_PRESET_MAX: ROOM_PRESET_MAX, ROOM_PRESET_NAME_MAX: ROOM_PRESET_NAME_MAX,
    simulate: simulate, makeRng: makeRng,
    totalGrowth: totalGrowth, gradeOf: gradeOf,
    worldOf: worldOf, affOf: affOf, addAff: addAff, affTier: affTier,
    applyEffects: applyEffects, regionCost: regionCost, regionStatus: regionStatus,
    executeOuting: executeOuting,
    stageDue: stageDue, npcStatus: npcStatus, npcTalk: npcTalk, npcGift: npcGift, npcStageChoose: npcStageChoose,
    npcReachable: npcReachable, visitLeft: visitLeft,
    /* v0.9.13 — NPC 생일 주 · 노아 생일 */
    npcBirthdayInfo: npcBirthdayInfo, isNpcBirthdayWeek: isNpcBirthdayWeek, npcBirthday: npcBirthday,
    noahBirthday: noahBirthday, celebrateNoahBirthday: celebrateNoahBirthday,
    /* v0.9.19 — 지도 다가오는 일정 (v0.9.20 — 이동 대상 · 참가 완료 · 노아 생일 · v0.9.21 — 이번 주 축제 화면 · 지난 일정) */
    upcomingAll: upcomingAll, upcomingEvents: upcomingEvents, UPCOMING_KIND_LABEL: UPCOMING_KIND_LABEL,
    pastAll: pastAll, pastEvents: pastEvents, pastYearSummary: pastYearSummary, scheduleAll: scheduleAll,
    pastFilterKey: pastFilterKey, pastFilterStatus: pastFilterStatus, pastFilterList: pastFilterList, pastFilterCounts: pastFilterCounts,
    pastKindKey: pastKindKey, pastKindCounts: pastKindCounts, pastKindFilterList: pastKindFilterList, pastKindFilterCounts: pastKindFilterCounts,
    /* v0.9.24 — 3년 회고 · 연차별 참가 배지 */
    recapYear: recapYear, threeYearRecap: threeYearRecap,
    festivalRegionId: festivalRegionId,
    rollStoryEvent: rollStoryEvent, chooseEvent: chooseEvent,
    rollWeekendEvent: rollWeekendEvent, chooseWeekendEvent: chooseWeekendEvent,
    pendingWeekend: pendingWeekend, weekendResultOf: weekendResultOf, effectTagsOf: effectTagsOf,
    festivalDue: festivalDue, festivalKey: festivalKey, festivalStatus: festivalStatus, participateFestival: participateFestival,
    tournamentDue: tournamentDue, tournamentById: tournamentById, tournamentStatus: tournamentStatus,
    tournamentScore: tournamentScore, participateTournament: participateTournament,
    heartLine: heartLine, worldSummary: worldSummary,
    dreamBoard: dreamBoard, setDreamPin: setDreamPin, proposalFor: proposalFor, answerProposal: answerProposal,
    graduationLetter: graduationLetter, bestNpc: bestNpc, needHave: needHave,
    /* v0.9.3 — 1년 뒤 후일담 편지 · 이번 3년의 기록 */
    epilogueOf: epilogueOf, graduationRecord: graduationRecord,
    dungeonOf: dungeonOf, dungeonStatus: dungeonStatus, dungeonStart: dungeonStart, dungeonAct: dungeonAct,
    dungeonLeave: dungeonLeave, dungeonSummary: dungeonSummary, dungeonHpMax: dungeonHpMax, dungeonFloor: dungeonFloor,
    deepGateOpen: deepGateOpen, dungeonGate: dungeonGate, deepPlan: deepPlan,
    /* v0.9.4 — 노아의 한 줄 일기 */
    diaryOf: diaryOf, diarySeasonOf: diarySeasonOf, diaryYearOf: diaryYearOf,
    diaryMoodLabel: diaryMoodLabel, diaryTagFor: diaryTagFor, DIARY_MAX: DIARY_MAX,
    /* v0.9.5 — 주차별 성장 능력치 기록(성장 그래프) */
    statHistoryOf: statHistoryOf, recordStatHistory: recordStatHistory, statSeries: statSeries,
    growthStatKeys: growthStatKeys, growthSnapshot: growthSnapshot, lastWeekTopGrowth: lastWeekTopGrowth,
    STAT_HISTORY_MAX: STAT_HISTORY_MAX,
    /* v0.9.0 — 업적·도전과제·칭호 */
    ensureCounters: ensureCounters, ensureAch: ensureAch, dungeonMaxFloor: dungeonMaxFloor,
    achievementValue: achievementValue, achievementList: achievementList, achievementSummary: achievementSummary,
    checkAchievements: checkAchievements, syncAchievements: syncAchievements,
    setAchievementTitle: setAchievementTitle, markCounter: markCounter
  };
})(typeof window !== 'undefined' ? window : globalThis);
