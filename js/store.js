/* =========================================================
   NOAH MAKER — 저장/불러오기 (localStorage + JSON)
   v0.3: save version 3 — world (지역·NPC 호감도·축제), 랜덤 이벤트 기록
   ========================================================= */
(function (global) {
  'use strict';

  var NM_DATA = global.NM_DATA || {};   // data.js가 먼저 로드된다

  var SAVE_VERSION = 4;
  var GAME_VERSION = '0.9.36';
  var KEY_AUTO = 'noah-maker.save.auto';
  /* v0.9.7 — 수동 저장 슬롯 3개. 슬롯 1은 기존 키(noah-maker.save.slot1)를 그대로 이어받는다. */
  var SLOT_COUNT = 3;
  var KEY_SLOT_BASE = 'noah-maker.save.slot';
  var KEY_SET = 'noah-maker.settings';
  var KEY_ARCHIVE = 'noah_maker_archive_v1';
  var ARCHIVE_VERSION = 1;
  /* v0.9.2 — 한 달 계획 프리셋(최대 3개) 글로벌 보관 키 (진행 세이브와 별도) */
  var KEY_PRESETS = 'noah_maker_plan_presets_v1';
  var PRESETS_VERSION = 1;
  var MONTH_PRESET_MAX = 3;
  var MONTH_PRESET_NAME_MAX = 12;
  /* v0.9.11 — 전체 기록 백업(진행 + 영구 기록 + 슬롯 + 설정) · 저장 슬롯 이름 */
  var BACKUP_FORMAT = 'noah-maker-full-backup';
  var BACKUP_VERSION = 1;
  var SLOT_NAME_MAX = 12;
  /* v0.9.12 — 이 기기에서 마지막으로 전체 백업을 내보낸 기록(날짜·크기·파일명) */
  var KEY_LAST_BACKUP = 'noah-maker.backup.last';

  var DEFAULT_SETTINGS = { bgm: 35, sfx: 60, vibrate: true };

  function read(key) {
    try {
      var raw = global.localStorage.getItem(key);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      console.warn('[store] 읽기 실패', key, e);
      return null;
    }
  }

  function write(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.warn('[store] 쓰기 실패', key, e);
      return false;
    }
  }

  /* --- v0.9.2: 한 달 계획 칸·프리셋 정리 ---
     한 달 계획은 1~4주 칸의 '자리'가 중요하다. 잠겨서 비워 둔 칸은 null로 남겨
     뒤 칸이 앞으로 당겨지지 않게 한다. 맨 끝의 빈 칸은 잘라 낸다. */
  function cleanPlanSlotActions(arr) {
    var out = [];
    if (!Array.isArray(arr)) return out;
    var max = (NM_DATA.BALANCE && NM_DATA.BALANCE.weeksPerMonth) || 4;
    for (var i = 0; i < arr.length && i < max; i++) {
      var id = arr[i];
      var ok = typeof id === 'string' && NM_DATA.ACTION_MAP && NM_DATA.ACTION_MAP[id] && !NM_DATA.ACTION_MAP[id].travel;
      out.push(ok ? id : null);
    }
    while (out.length && out[out.length - 1] == null) out.pop();
    return out;
  }
  function planFilledCount(arr) {
    var n = 0;
    if (!Array.isArray(arr) || !NM_DATA.ACTION_MAP) return 0;
    arr.forEach(function (id) {
      if (typeof id === 'string' && NM_DATA.ACTION_MAP[id] && !NM_DATA.ACTION_MAP[id].travel) n++;
    });
    return n;
  }
  function cleanPresetName(name) {
    return String(name == null ? '' : name).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, MONTH_PRESET_NAME_MAX);
  }
  function cleanPresetList(list) {
    var presets = [];
    if (!Array.isArray(list)) return presets;
    list.forEach(function (p) {
      if (presets.length >= MONTH_PRESET_MAX || !p || typeof p !== 'object') return;
      var nm = cleanPresetName(p.name);
      var acts = cleanPlanSlotActions(p.actions);
      if (!nm || !planFilledCount(acts)) return;
      if (presets.some(function (q) { return q.name === nm; })) return;
      presets.push({ name: nm, actions: acts, at: Math.max(0, parseInt(p.at, 10) || 0) });
    });
    return presets;
  }
  function clonePresets(list) {
    return (list || []).map(function (p) {
      return { name: p.name, actions: p.actions.slice(), at: Math.max(0, parseInt(p.at, 10) || 0) };
    });
  }

  /* --- v0.9.8: 꾸미기 프리셋(내 코디 · 내 방 가구) 정리 ---
     진행 세이브(state)에 함께 담긴다. v0.9.7 이전 세이브에는 없으므로 빈 배열로 채운다.
     이름은 12자 · 중복 이름은 먼저 것만 · 모르는 옷/액세서리/가구와 빈 방은 거른다. */
  var OUTFIT_PRESET_MAX = 3;
  var OUTFIT_PRESET_NAME_MAX = 12;
  var ROOM_PRESET_MAX = 3;
  var ROOM_PRESET_NAME_MAX = 12;
  function cleanDressPresetName(name) {
    return String(name == null ? '' : name).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, OUTFIT_PRESET_NAME_MAX);
  }
  function cleanOutfitPresetList(list) {
    var out = [];
    if (!Array.isArray(list)) return out;
    list.forEach(function (p) {
      if (out.length >= OUTFIT_PRESET_MAX || !p || typeof p !== 'object') return;
      var nm = cleanDressPresetName(p.name);
      if (!nm || typeof p.outfit !== 'string' || !NM_DATA.OUTFIT_MAP || !NM_DATA.OUTFIT_MAP[p.outfit]) return;
      var acc = (typeof p.acc === 'string' && NM_DATA.ACC_MAP && NM_DATA.ACC_MAP[p.acc]) ? p.acc : null;
      if (out.some(function (q) { return q.name === nm; })) return;
      out.push({ name: nm, outfit: p.outfit, acc: acc, at: Math.max(0, parseInt(p.at, 10) || 0) });
    });
    return out;
  }
  function cleanRoomPresetList(list) {
    var out = [];
    if (!Array.isArray(list)) return out;
    var slots = NM_DATA.FURNITURE_SLOTS || 4;
    list.forEach(function (p) {
      if (out.length >= ROOM_PRESET_MAX || !p || typeof p !== 'object') return;
      var nm = cleanDressPresetName(p.name);
      var furn = [];
      if (Array.isArray(p.furniture)) {
        p.furniture.forEach(function (id) {
          var it = NM_DATA.ITEM_MAP && NM_DATA.ITEM_MAP[id];
          if (!it || it.cat !== 'decor' || furn.indexOf(id) >= 0 || furn.length >= slots) return;
          furn.push(id);
        });
      }
      if (!nm || !furn.length) return;
      if (out.some(function (q) { return q.name === nm; })) return;
      out.push({ name: nm, furniture: furn, at: Math.max(0, parseInt(p.at, 10) || 0) });
    });
    return out;
  }

  /* v0.9.2 — 프리셋 글로벌 보관함 (localStorage 별도 키) */
  function readGlobalPresets() {
    try {
      var raw = global.localStorage.getItem(KEY_PRESETS);
      if (!raw) return null;                 // 키 자체가 없음
      var parsed = JSON.parse(raw);
      var list = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.presets) ? parsed.presets : []);
      return cleanPresetList(list);
    } catch (e) {
      console.warn('[store] 프리셋 읽기 실패', e);
      return null;
    }
  }
  function writeGlobalPresets(list) {
    var cleaned = cleanPresetList(list);
    write(KEY_PRESETS, { version: PRESETS_VERSION, presets: cleaned, updatedAt: Date.now() });
    return clonePresets(cleaned);
  }
  function clearGlobalPresets() {
    try { global.localStorage.removeItem(KEY_PRESETS); } catch (e) {}
  }
  /* 세이브와 글로벌 보관함을 맞춘다.
     - 글로벌 키가 비어 있고 세이브에 프리셋이 있으면 자동 이관(유실 방지)
     - 글로벌 키에 프리셋이 있으면 그 목록을 세이브에도 채운다 (새 게임·2회차도 유지)
     - preferState=true면 불러온 세이브(JSON 복원)의 프리셋을 글로벌로 올린다 */
  function adoptGlobalPresets(state, preferState) {
    if (!state || typeof state !== 'object') return [];
    var fromState = cleanPresetList(state.monthPresets);
    var g = readGlobalPresets();
    if (preferState && fromState.length) {
      g = writeGlobalPresets(fromState);
    } else if (!g || !g.length) {
      if (fromState.length) g = writeGlobalPresets(fromState);
      else g = [];
    }
    state.monthPresets = clonePresets(g);
    return state.monthPresets;
  }

  /* --- v0.9.4: 노아의 한 줄 일기 정리 ---
     v0.9.3 이전 세이브에는 diary가 없으므로 빈 배열([])로 채운다.
     모르는 kind·3년 밖 주차·빈 문장은 걸러 내고 최근 144편만 남긴다. */
  function cleanDiaryList(list) {
    var out = [];
    if (!Array.isArray(list)) return out;
    var B = NM_DATA.BALANCE || {};
    var totalYears = B.totalYears || 3;
    var maxWeek = 48 * totalYears;
    var kinds = { edu: true, job: true, rest: true, outing: true, festival: true, tournament: true, dungeon: true };
    var moodKeys = {};
    Object.keys((NM_DATA.DIARY && NM_DATA.DIARY.moods) || {}).forEach(function (k) { moodKeys[k] = true; });
    function seasonOf(week) {
      var m = Math.floor(((week - 1) % 48) / 4) + 1;
      return m <= 3 ? '봄' : m <= 6 ? '여름' : m <= 9 ? '가을' : '겨울';
    }
    list.forEach(function (e) {
      if (!e || typeof e !== 'object' || Array.isArray(e)) return;
      var week = parseInt(e.week, 10);
      if (!isFinite(week) || week < 1 || week > maxWeek) return;
      var text = typeof e.text === 'string' ? e.text.replace(/\s+/g, ' ').trim().slice(0, 240) : '';
      if (!text) return;
      var kind = kinds[e.kind] ? e.kind : 'rest';
      var moodKey = (typeof e.moodKey === 'string' && moodKeys[e.moodKey]) ? e.moodKey : 'calm';
      var def = NM_DATA.DIARY && NM_DATA.DIARY.moods && NM_DATA.DIARY.moods[moodKey];
      var mood = (typeof e.mood === 'string' && e.mood.trim()) ? e.mood.trim().slice(0, 8) : (def ? def.emoji : '🙂');
      out.push({
        id: typeof e.id === 'string' && e.id ? e.id.slice(0, 40) : ('d' + week),
        week: week,
        year: Math.min(totalYears, Math.max(1, Math.floor((week - 1) / 48) + 1)),
        season: seasonOf(week),
        kind: kind,
        action: typeof e.action === 'string' ? e.action.slice(0, 24) : kind,
        key: typeof e.key === 'string' ? e.key.slice(0, 32) : (typeof e.action === 'string' ? e.action.slice(0, 24) : kind),
        region: (typeof e.region === 'string' && NM_DATA.REGION_MAP && NM_DATA.REGION_MAP[e.region]) ? e.region : null,
        tag: (typeof e.tag === 'string' && e.tag.trim()) ? e.tag.trim().slice(0, 40) : '일정',
        mood: mood,
        moodKey: moodKey,
        success: e.success !== false,
        forced: !!e.forced,
        text: text
      });
    });
    return out.slice(-144);
  }

  /* --- v0.9.5: 주차별 성장 능력치 기록(성장 그래프) 정리 ---
     항목은 { week, year, season, stats:{성장 능력치 8종} }. 주차는 1~144(3년),
     연차·계절은 주차에서 다시 계산하고, 능력치는 0~100 숫자(소수 1자리)로 맞춘다.
     숫자가 아니거나 빠진 능력치는 현재 능력치(fallback)로 채우고, 최근 144개만 남긴다. */
  var STAT_HISTORY_MAX = 144;
  function growthStatKeys() {
    return (NM_DATA.STATS || []).filter(function (s) { return s.group === 'growth'; }).map(function (s) { return s.key; });
  }
  function seasonOfWeek(week) {
    var m = Math.floor(((week - 1) % 48) / 4) + 1;
    return m <= 3 ? '봄' : m <= 6 ? '여름' : m <= 9 ? '가을' : '겨울';
  }
  function statSnapshotGrowth(stats) {
    var o = {};
    growthStatKeys().forEach(function (k) {
      var v = stats && typeof stats[k] === 'number' && isFinite(stats[k]) ? stats[k] : 0;
      o[k] = Math.round(Math.min(100, Math.max(0, v)) * 10) / 10;
    });
    return o;
  }
  function makeStatHistoryEntry(week, stats) {
    var B = NM_DATA.BALANCE || {};
    var totalYears = B.totalYears || 3;
    var w = Math.min(48 * totalYears, Math.max(1, parseInt(week, 10) || 1));
    return {
      week: w,
      year: Math.min(totalYears, Math.max(1, Math.floor((w - 1) / 48) + 1)),
      season: seasonOfWeek(w),
      stats: statSnapshotGrowth(stats)
    };
  }
  function cleanStatHistory(list, fallbackStats) {
    var out = [];
    if (!Array.isArray(list)) return out;
    var B = NM_DATA.BALANCE || {};
    var totalYears = B.totalYears || 3;
    var maxWeek = 48 * totalYears;
    var keys = growthStatKeys();
    list.forEach(function (e) {
      if (!e || typeof e !== 'object' || Array.isArray(e)) return;
      var week = parseInt(e.week, 10);
      if (!isFinite(week) || week < 1 || week > maxWeek) return;
      var src = (e.stats && typeof e.stats === 'object' && !Array.isArray(e.stats)) ? e.stats : null;
      var stats = {};
      keys.forEach(function (k) {
        var v = src ? Number(src[k]) : NaN;
        if (!isFinite(v)) v = (fallbackStats && isFinite(fallbackStats[k])) ? Number(fallbackStats[k]) : 0;
        stats[k] = Math.round(Math.min(100, Math.max(0, v)) * 10) / 10;
      });
      out.push({
        week: week,
        year: Math.min(totalYears, Math.max(1, Math.floor((week - 1) / 48) + 1)),
        season: seasonOfWeek(week),
        stats: stats
      });
    });
    out.sort(function (a, b) { return a.week - b.week; });
    var dedup = [];
    out.forEach(function (e) {
      if (dedup.length && dedup[dedup.length - 1].week === e.week) dedup[dedup.length - 1] = e;
      else dedup.push(e);
    });
    return dedup.slice(-STAT_HISTORY_MAX);
  }

  /* --- 마이그레이션: 예전/손상 세이브를 현재 형식으로 올린다 --- */
  function migrate(data) {
    if (!data || typeof data !== 'object' || !data.stats) return null;
    var d = JSON.parse(JSON.stringify(data));
    var D = global.NM_DATA;
    var B = D.BALANCE;

    if (typeof d.version !== 'number') d.version = 0;
    // v0 → v1: 필수 필드 보충 / v1 → v2: 상점·질병·교감 필드 보충
    d.version = SAVE_VERSION;

    if (typeof d.name !== 'string' || !d.name.trim()) d.name = '노아';
    d.name = d.name.slice(0, 8);
    d.week = Math.min(Math.max(parseInt(d.week, 10) || 1, 1), 145);
    d.gold = Math.max(0, parseInt(d.gold, 10) || 0);
    d.flags = d.flags || {};
    if (typeof d.flags.talkedWeek !== 'boolean') d.flags.talkedWeek = false;
    if (typeof d.flags.praisedWeek !== 'boolean') d.flags.praisedWeek = false;
    if (typeof d.flags.counselWeek !== 'boolean') d.flags.counselWeek = false;
    if (typeof d.flags.giftsWeek !== 'number') d.flags.giftsWeek = 0;
    if (typeof d.flags.forcedRest !== 'boolean') d.flags.forcedRest = false;
    if (typeof d.flags.wounds !== 'number') d.flags.wounds = 0;
    if (typeof d.flags.reputation !== 'number' || !isFinite(d.flags.reputation)) d.flags.reputation = 0;
    d.flags.reputation = Math.min(B.reputationMax, Math.max(0, d.flags.reputation));
    if (typeof d.flags.jobsDone !== 'number') d.flags.jobsDone = 0;
    if (typeof d.flags.illnesses !== 'number') d.flags.illnesses = 0;
    if (typeof d.flags.travels !== 'number') d.flags.travels = 0;
    /* v0.7.3 — 2회차 보너스 지급 기록 (한 번만) */
    if (typeof d.flags.loopBonus !== 'boolean') d.flags.loopBonus = false;
    /* v0.8.1 — 주말 이벤트 카드 (아직 고르지 않은 이야기 · 돌아보기) */
    var WEV = {};
    (D.WEEKEND_EVENTS || []).forEach(function (e) { WEV[e.id] = true; });
    if (!d.flags.weekendPending || typeof d.flags.weekendPending !== 'object'
        || !WEV[d.flags.weekendPending.id]) d.flags.weekendPending = null;
    if (!d.flags.weekendResult || typeof d.flags.weekendResult !== 'object'
        || !WEV[d.flags.weekendResult.id] || typeof d.flags.weekendResult.text !== 'string') d.flags.weekendResult = null;
    else d.flags.weekendResult.text = String(d.flags.weekendResult.text).slice(0, 200);
    if (typeof d.flags.weekendDone !== 'number' || !isFinite(d.flags.weekendDone)) d.flags.weekendDone = 0;
    /* v0.8.3 — 꿈 보드에 꽂아 둔 결말 (없거나 모르는 결말이면 비운다) */
    if (typeof d.flags.dreamPin !== 'string' || !D.ENDINGS[d.flags.dreamPin]
        || !Object.keys(D.ENDINGS[d.flags.dreamPin].need || {}).length) d.flags.dreamPin = null;
    // v0.5.1: 노아의 제안 응답 기록
    if (!d.flags.proposals || typeof d.flags.proposals !== 'object') d.flags.proposals = {};

    // 인벤토리: { itemId: 개수 }
    var inv = {};
    if (d.inventory && typeof d.inventory === 'object') {
      Object.keys(d.inventory).forEach(function (id) {
        var it = D.ITEM_MAP[id];
        var n = parseInt(d.inventory[id], 10);
        if (!it || !isFinite(n) || n <= 0) return;
        inv[id] = Math.min(99, n);
      });
    }
    d.inventory = inv;

    // 질병
    if (d.illness && typeof d.illness === 'object' && D.ILLNESS[d.illness.id]) {
      var w = parseInt(d.illness.weeks, 10);
      d.illness = { id: d.illness.id, weeks: isFinite(w) && w > 0 ? Math.min(6, w) : D.ILLNESS[d.illness.id].weeks };
    } else {
      d.illness = null;
    }

    // v2 → v3: 세계(지역·NPC 호감도·축제·최근 이벤트) 필드 보충
    var W = { aff: {}, met: {}, talkWeek: {}, talkIdx: {}, stage: {}, recent: [], weekend: [], festival: {}, tournament: {}, visits: {}, visitWeek: {}, giftCount: {}, dungeon: null, outings: 0, heartWeek: 0 };
    var NPCS = D.NPCS || {};
    if (d.world && typeof d.world === 'object') {
      var src = d.world;
      if (src.aff && typeof src.aff === 'object') {
        Object.keys(src.aff).forEach(function (id) {
          var n = parseFloat(src.aff[id]);
          if (NPCS[id] && isFinite(n)) W.aff[id] = Math.min(B.affMax || 100, Math.max(0, n));
        });
      }
      if (src.met && typeof src.met === 'object') {
        Object.keys(src.met).forEach(function (id) { if (NPCS[id] && src.met[id]) W.met[id] = true; });
      }
      if (src.talkWeek && typeof src.talkWeek === 'object') {
        Object.keys(src.talkWeek).forEach(function (id) {
          var n = parseInt(src.talkWeek[id], 10);
          if (NPCS[id] && isFinite(n)) W.talkWeek[id] = n;
        });
      }
      if (src.talkIdx && typeof src.talkIdx === 'object') {
        Object.keys(src.talkIdx).forEach(function (id) {
          var n = parseInt(src.talkIdx[id], 10);
          if (NPCS[id] && isFinite(n)) W.talkIdx[id] = n;
        });
      }
      if (src.stage && typeof src.stage === 'object') {
        Object.keys(src.stage).forEach(function (id) {
          var n = parseInt(src.stage[id], 10);
          if (NPCS[id] && isFinite(n)) W.stage[id] = Math.min(90, Math.max(0, n));
        });
      }
      /* v0.7.3 — 인연 수첩: 사람별로 건넨 선물 수 */
      if (src.giftCount && typeof src.giftCount === 'object') {
        Object.keys(src.giftCount).forEach(function (id) {
          var n = parseInt(src.giftCount[id], 10);
          if (NPCS[id] && isFinite(n) && n > 0) W.giftCount[id] = Math.min(999, n);
        });
      }
      if (Array.isArray(src.recent)) {
        var valid = {};
        (D.STORY_EVENTS || []).forEach(function (e) { valid[e.id] = true; });
        src.recent.forEach(function (id) { if (valid[id] && W.recent.indexOf(id) < 0) W.recent.push(id); });
        W.recent = W.recent.slice(-8);
      }
      /* v0.8.1 — 주말 이벤트 기억 */
      if (Array.isArray(src.weekend)) {
        var wvalid = {};
        (D.WEEKEND_EVENTS || []).forEach(function (e) { wvalid[e.id] = true; });
        src.weekend.forEach(function (id) { if (wvalid[id] && W.weekend.indexOf(id) < 0) W.weekend.push(id); });
        W.weekend = W.weekend.slice(-4);
      }
      if (src.festival && typeof src.festival === 'object') {
        var fvalid = {};
        (D.FESTIVALS || []).forEach(function (f) { fvalid[f.id] = true; });
        Object.keys(src.festival).forEach(function (k) {
          var parts = String(k).split(':');
          if (parts.length === 2 && fvalid[parts[1]] && /^[SABCD]$/.test(src.festival[k])) W.festival[parts[0] + ':' + parts[1]] = src.festival[k];
        });
      }
      // v0.6: 전국 대회 결과 (대회 3종 · 1~3위)
      if (src.tournament && typeof src.tournament === 'object' && D.TOURNAMENT_MAP) {
        Object.keys(src.tournament).forEach(function (id) {
          var rec = src.tournament[id];
          if (!D.TOURNAMENT_MAP[id] || !rec || typeof rec !== 'object') return;
          var rk = parseInt(rec.rank, 10);
          if (!(rk >= 1 && rk <= 3)) return;
          W.tournament[id] = {
            rank: rk,
            score: Math.max(0, Math.min(100, parseInt(rec.score, 10) || 0)),
            accuracy: Math.max(0, Math.min(100, parseInt(rec.accuracy, 10) || 0)),
            week: Math.max(0, parseInt(rec.week, 10) || 0),
            rivals: Array.isArray(rec.rivals) ? rec.rivals.filter(function (x) { return x && typeof x === 'object'; }).slice(0, 4).map(function (x) {
              return { name: String(x.name || '').slice(0, 30), score: Math.max(0, Math.min(100, parseInt(x.score, 10) || 0)) };
            }) : []
          };
        });
      }
      if (src.visits && typeof src.visits === 'object') {
        Object.keys(src.visits).forEach(function (id) {
          var n = parseInt(src.visits[id], 10);
          if (D.REGION_MAP && D.REGION_MAP[id] && isFinite(n) && n > 0) W.visits[id] = Math.min(999, n);
        });
      }
      if (src.visitWeek && typeof src.visitWeek === 'object') {
        Object.keys(src.visitWeek).forEach(function (id) {
          var n = parseInt(src.visitWeek[id], 10);
          if (D.REGION_MAP && D.REGION_MAP[id] && isFinite(n) && n > 0) W.visitWeek[id] = Math.min(200, n);
        });
      }
      W.outings = Math.max(0, parseInt(src.outings, 10) || 0);
      W.heartWeek = Math.max(0, parseInt(src.heartWeek, 10) || 0);

      /* v0.7.3 — 유적(모험의 길) 기록과 진행 중 탐험 보존.
         v0.7.0~0.7.2 마이그레이션에서 이 블록이 빠져 불러올 때마다 기록이 지워졌다. */
      if (src.dungeon && typeof src.dungeon === 'object') {
        var sd = src.dungeon;
        var dg = {
          runs: Math.min(99999, Math.max(0, parseInt(sd.runs, 10) || 0)),
          clears: Math.min(99999, Math.max(0, parseInt(sd.clears, 10) || 0)),
          best: Math.min(5, Math.max(0, parseInt(sd.best, 10) || 0)),
          maxFloor: Math.min(5, Math.max(0, parseInt(sd.maxFloor, 10) || 0)),
          week: Math.min(10000, Math.max(0, parseInt(sd.week, 10) || 0)),
          deepClears: Math.min(99999, Math.max(0, parseInt(sd.deepClears, 10) || 0)),
          deepBest: Math.min(5, Math.max(0, parseInt(sd.deepBest, 10) || 0)),
          deepFirstWeek: Math.min(10000, Math.max(0, parseInt(sd.deepFirstWeek, 10) || 0)),
          firstClear: false,
          run: null
        };
        dg.firstClear = !!sd.firstClear || dg.clears > 0;
        var sr = sd.run;
        if (sr && typeof sr === 'object') {
          var okEnc = sr.enc && typeof sr.enc === 'object' && typeof sr.enc.kind === 'string';
          var okNums = typeof sr.hp === 'number' && typeof sr.floor === 'number' && typeof sr.maxHp === 'number';
          if (okNums && (sr.done || okEnc)) {
            var num = function (v, lo, hi, dflt) {
              var n = Number(v);
              if (!isFinite(n)) return dflt;
              return Math.min(hi, Math.max(lo, n));
            };
            dg.run = {
              hp: Math.round(num(sr.hp, 0, 9999, 0)),
              maxHp: Math.round(num(sr.maxHp, 1, 9999, 60)),
              floor: Math.round(num(sr.floor, 1, 5, 1)),
              turn: Math.round(num(sr.turn, 1, 9999, 1)),
              deep: !!sr.deep,
              deepPlan: Array.isArray(sr.deepPlan) ? sr.deepPlan.filter(function (k) { return typeof k === 'string'; }).slice(0, 2) : null,
              gold: Math.round(num(sr.gold, 0, 99999, 0)),
              drops: Array.isArray(sr.drops) ? sr.drops.filter(function (id) { return D.ITEM_MAP && D.ITEM_MAP[id]; }).slice(0, 8) : [],
              log: Array.isArray(sr.log) ? sr.log.filter(function (l) { return l && typeof l === 'object' && typeof l.text === 'string'; })
                .slice(-40).map(function (l) { return { kind: String(l.kind || 'sys').slice(0, 10), text: String(l.text).slice(0, 300) }; }) : [],
              done: !!sr.done,
              result: typeof sr.result === 'string' ? sr.result.slice(0, 12) : null,
              enc: okEnc ? sr.enc : null,
              startedWeek: Math.round(num(sr.startedWeek, 0, 10000, dg.week || 0)),
              plan: Array.isArray(sr.plan) ? sr.plan.filter(function (k) { return typeof k === 'string'; }).slice(0, 3) : null,
              statStart: (sr.statStart && typeof sr.statStart === 'object') ? sr.statStart : null,
              entryGold: Math.round(num(sr.entryGold, 0, 9999, 15)),
              statGain: (sr.statGain && typeof sr.statGain === 'object') ? sr.statGain : {},
              goldNet: Math.round(num(sr.goldNet, -99999, 99999, (sr.gold || 0) - 15)),
              firstClear: !!sr.firstClear,
              deepFirst: !!sr.deepFirst,
              clearsAfter: Math.round(num(sr.clearsAfter, 0, 99999, dg.clears)),
              deepClearsAfter: Math.round(num(sr.deepClearsAfter, 0, 99999, dg.deepClears))
            };
            if (!dg.run.done && !dg.run.enc) dg.run = null;   // 사건 정보가 깨진 진행은 버린다
          }
        }
        /* v0.9.0 — 가장 깊이 내려간 층(1~5). 예전 세이브는 남은 기록에서 안전하게 추정한다 */
        dg.maxFloor = Math.min(5, Math.max(
          dg.maxFloor, dg.deepClears > 0 ? 5 : 0, dg.deepBest || 0,
          Math.min(3, dg.best || 0), dg.run ? Math.min(5, dg.run.floor || 1) : 0, 1
        ));
        W.dungeon = dg;
      }
    }
    d.world = W;

    d.history = Array.isArray(d.history) ? d.history : [];
    d.log = Array.isArray(d.log) ? d.log : [];
    d.slotMonthStart = d.slotMonthStart || null;
    if (typeof d.ending !== 'string') d.ending = null;
    if (typeof d.endingAt !== 'number') d.endingAt = null;
    if (!d.plus || typeof d.plus !== 'object') d.plus = null;

    /* v0.7.3 — 회차(loopCount). 계승으로 시작한 예전 세이브는 2회차로 읽는다.
       이미 계승 보너스를 받은 세이브에 1주차 보너스가 한 번 더 붙지 않도록
       지난 세이브는 '지급 완료'로 표시한다. */
    var lc = Math.floor(Number(d.loopCount));
    if (!isFinite(lc) || lc < 1) lc = d.plus ? 2 : 1;
    d.loopCount = Math.min(99, lc);
    if (d.loopCount >= 2 && d.week > 1 && d.flags.loopBonus !== true) d.flags.loopBonus = true;

    // v3 → v4: equipped(의상·액세서리·방 가구 슬롯) · album 기본값
    var eq = { outfit: 'outfit_basic', acc: null, furniture: [] };
    var src = (d.equipped && typeof d.equipped === 'object') ? d.equipped : {};
    if (D.OUTFIT_MAP && D.OUTFIT_MAP[src.outfit]) eq.outfit = src.outfit;
    if (D.ACC_MAP && D.ACC_MAP[src.acc]) eq.acc = src.acc;
    var slots = D.FURNITURE_SLOTS || 4;
    if (Array.isArray(src.furniture)) {
      src.furniture.forEach(function (id) {
        var it = D.ITEM_MAP[id];
        if (it && it.cat === 'decor' && eq.furniture.indexOf(id) < 0 && eq.furniture.length < slots) eq.furniture.push(id);
      });
    }
    // 예전 세이브: 이미 사 둔 방 꾸미기 아이템을 빈 자리에 자동으로 놓아 준다
    Object.keys(inv).forEach(function (id) {
      var it = D.ITEM_MAP[id];
      if (!it || it.cat !== 'decor') return;
      if (eq.furniture.indexOf(id) >= 0 || eq.furniture.length >= slots) return;
      eq.furniture.push(id);
    });
    d.equipped = eq;
    /* v0.9.8 — 꾸미기 프리셋(내 코디 · 내 방 · 최대 3개). 없던 세이브는 빈 배열로 채운다 */
    d.outfitPresets = cleanOutfitPresetList(d.outfitPresets);
    d.roomPresets = cleanRoomPresetList(d.roomPresets);
    d.album = Array.isArray(d.album) ? d.album.filter(function (c) { return c && typeof c === 'object' && c.id; }).slice(-80) : [];
    /* v0.9.4 — 노아의 한 줄 일기. v0.9.3 이전 세이브에는 없으므로 빈 배열로 채운다 */
    d.diary = cleanDiaryList(d.diary);

    /* v0.9.0 — 업적·칭호와 누적 기록 카운터.
       v0.8.3 이전 세이브에는 업적·카운터 필드가 없다 — 있던 기록(history·flags·week)에서
       최대한 복원하고, 없는 값은 0으로 둔다. 소급 달성 판정은 game.js의 syncAchievements가 맡는다. */
    var amap = {};
    (D.ACHIEVEMENTS || []).forEach(function (a) { amap[a.id] = a; });
    var ach = { unlocked: {}, title: null };
    var rawAch = (d.achievements && typeof d.achievements === 'object') ? d.achievements : {};
    var rawUn = (rawAch.unlocked && typeof rawAch.unlocked === 'object') ? rawAch.unlocked : {};
    Object.keys(rawUn).forEach(function (id) {
      var def = amap[id]; if (!def) return;
      var rec = rawUn[id] && typeof rawUn[id] === 'object' ? rawUn[id] : {};
      ach.unlocked[id] = {
        at: Math.max(0, parseInt(rec.at, 10) || 0),
        week: Math.min(999, Math.max(0, parseInt(rec.week, 10) || 0)),
        loop: Math.min(99, Math.max(1, parseInt(rec.loop, 10) || 1)),
        retro: !!rec.retro
      };
    });
    if (typeof rawAch.title === 'string' && amap[rawAch.title] && amap[rawAch.title].title && ach.unlocked[rawAch.title]) {
      ach.title = rawAch.title;
    }
    d.achievements = ach;

    function cntNum(v, hi) {
      var n = parseInt(v, 10);
      if (!isFinite(n) || n < 0) return 0;
      return Math.min(hi || 999999, n);
    }
    var rc = (d.counters && typeof d.counters === 'object') ? d.counters : {};
    var hist = Array.isArray(d.history) ? d.history : [];
    var hEdu = 0, hJob = 0;
    hist.forEach(function (h) {
      if (!h || typeof h !== 'object') return;
      var act = (D.ACTION_MAP) ? D.ACTION_MAP[h.action] : null;
      if (!act || h.forced) return;
      if (act.kind === 'edu') hEdu++;
      if (act.kind === 'job') hJob++;
    });
    d.counters = {
      turns: Math.max(cntNum(rc.turns), hist.length),
      planRuns: cntNum(rc.planRuns),
      edu: Math.max(cntNum(rc.edu), hEdu),
      job: Math.max(cntNum(rc.job), hJob, d.flags.jobsDone || 0),
      months: Math.max(cntNum(rc.months), Math.floor((d.week - 1) / (B.weeksPerMonth || 4))),
      careTalk: Math.max(cntNum(rc.careTalk), d.flags.talkedWeek ? 1 : 0),
      carePraise: Math.max(cntNum(rc.carePraise), d.flags.praisedWeek ? 1 : 0),
      careCounsel: Math.max(cntNum(rc.careCounsel), d.flags.counselWeek ? 1 : 0),
      careGift: Math.max(cntNum(rc.careGift), d.flags.giftsWeek || 0),
      pets: Math.max(cntNum(rc.pets), d.flags.petWeek === d.week ? 1 : 0),
      bgm: cntNum(rc.bgm)
    };

    /* v0.9.1 — 한 달 계획 · 프리셋(최대 3개) · 지난 계획.
       v0.9.0 이전 세이브에는 없던 필드라 안전한 기본값으로 채운다.
       v0.9.2 — 잠겨서 비워 둔 칸(null)은 자리를 지키고, 모르는 일정·외출·3년 밖 주차·
       빈 이름·중복 이름·이상한 값은 정리한다. */
    var rawPlan = (d.monthPlan && typeof d.monthPlan === 'object' && !Array.isArray(d.monthPlan)) ? d.monthPlan : {};
    var mpWeek = parseInt(rawPlan.week, 10);
    if (!isFinite(mpWeek) || mpWeek < 1) mpWeek = d.week;
    mpWeek = Math.min(48 * B.totalYears + 1, mpWeek);
    var mpActs = cleanPlanSlotActions(rawPlan.actions);
    if (mpWeek > d.week) mpWeek = d.week;                 // 미래 주차로 적힌 비정상 값은 지금 주차로
    if (mpWeek < d.week) { mpActs = cleanPlanSlotActions(mpActs.slice(Math.min(mpActs.length, d.week - mpWeek))); mpWeek = d.week; }
    var mpRoom = Math.max(0, 48 * B.totalYears - d.week + 1);
    if (mpActs.length > mpRoom) mpActs = cleanPlanSlotActions(mpActs.slice(0, mpRoom));
    d.monthPlan = { week: mpWeek, actions: mpActs };

    d.monthPresets = cleanPresetList(d.monthPresets);

    var rawLast = (d.lastMonthPlan && typeof d.lastMonthPlan === 'object' && !Array.isArray(d.lastMonthPlan)) ? d.lastMonthPlan : null;
    if (rawLast) {
      var lastActs = cleanPlanSlotActions(rawLast.actions);
      var lastWeek = Math.min(48 * B.totalYears, Math.max(1, parseInt(rawLast.week, 10) || d.week));
      if (planFilledCount(lastActs)) {
        d.lastMonthPlan = {
          actions: lastActs, week: lastWeek,
          monthKey: Math.max(0, parseInt(rawLast.monthKey, 10) || 0),
          at: Math.max(0, parseInt(rawLast.at, 10) || 0)
        };
      } else d.lastMonthPlan = null;
    } else d.lastMonthPlan = null;

    D.STATS.forEach(function (s) {
      var v = d.stats[s.key];
      d.stats[s.key] = (typeof v === 'number' && isFinite(v)) ? Math.min(100, Math.max(0, v)) : D.START_STATS[s.key];
    });
    /* v0.9.5 — 주차별 성장 기록(성장 그래프).
       statHistory가 없던 구버전 세이브는 마지막으로 마친 주차(현재 주차 - 1)의 현재 수치를
       점 1개로 남겨 그래프가 완전히 비어 보이지 않게 한다. 이미 진행한 주가 없으면 빈 배열. */
    var hadStatHistory = Object.prototype.hasOwnProperty.call(d, 'statHistory');
    d.statHistory = cleanStatHistory(d.statHistory, d.stats);
    if (!hadStatHistory && d.week > 1) {
      d.statHistory = [makeStatHistoryEntry(Math.min(48 * B.totalYears, d.week - 1), d.stats)];
    }
    return d;
  }

  /* =========================================================
     v0.4 — 영구 보관(도감·추억 앨범·클리어 횟수)
     v0.9.0 — 업적·칭호도 같이 영구 보관한다
     새 게임·초기화를 해도 이 기록은 남는다.
     ========================================================= */
  function emptyArchive() {
    return { version: ARCHIVE_VERSION, clears: 0, endings: {}, album: [], runs: {}, achievements: {}, title: null, updatedAt: 0 };
  }

  /* v0.9.6 — 결말 카드에 쓰는 「이번 3년의 기록」 스냅샷(칭호·가장 가까운 인연·유적 최고 층).
     예전 도감 기록에는 없으므로 null이면 그 줄만 안전하게 안내 문구로 채운다. */
  function cleanEndingRecord(r) {
    if (!r || typeof r !== 'object') return null;
    var out = { title: null, bestNpc: null, dungeon: null };
    if (r.title && typeof r.title === 'object' && r.title.name) {
      out.title = { name: String(r.title.name).slice(0, 30), icon: String(r.title.icon || '★').slice(0, 4) };
    }
    if (r.bestNpc && typeof r.bestNpc === 'object' && r.bestNpc.name) {
      out.bestNpc = {
        name: String(r.bestNpc.name).slice(0, 20), job: String(r.bestNpc.job || '').slice(0, 20),
        aff: Math.max(0, Math.min(100, Math.round(parseFloat(r.bestNpc.aff) || 0)))
      };
    }
    if (r.dungeon && typeof r.dungeon === 'object') {
      out.dungeon = {
        floor: Math.max(0, Math.min(5, parseInt(r.dungeon.floor, 10) || 0)),
        name: String(r.dungeon.name || '').slice(0, 20)
      };
    }
    return (out.title || out.bestNpc || out.dungeon) ? out : null;
  }

  function cleanArchive(a) {
    if (!a || typeof a !== 'object' || Array.isArray(a)) return emptyArchive();
    var out = emptyArchive();
    out.version = ARCHIVE_VERSION;
    out.clears = Math.max(0, parseInt(a.clears, 10) || 0);
    out.updatedAt = parseInt(a.updatedAt, 10) || 0;
    if (a.endings && typeof a.endings === 'object') {
      Object.keys(a.endings).forEach(function (id) {
        var rec = a.endings[id];
        if (!NM_DATA.ENDINGS[id] || !rec || typeof rec !== 'object') return;
        out.endings[id] = {
          id: id, at: parseInt(rec.at, 10) || 0, name: String(rec.name || '노아').slice(0, 8),
          week: parseInt(rec.week, 10) || 144, grade: rec.grade || null,
          stats: (rec.stats && typeof rec.stats === 'object') ? rec.stats : null,
          count: Math.max(1, parseInt(rec.count, 10) || 1),
          record: cleanEndingRecord(rec.record)
        };
      });
    }
    if (Array.isArray(a.album)) {
      a.album.forEach(function (c) {
        if (!c || typeof c !== 'object' || !c.id) return;
        out.album.push({
          id: String(c.id).slice(0, 40), kind: String(c.kind || 'moment'), title: String(c.title || ''),
          text: String(c.text || ''), img: typeof c.img === 'string' ? c.img : '',
          at: parseInt(c.at, 10) || 0, name: String(c.name || '노아').slice(0, 8),
          week: parseInt(c.week, 10) || 0
        });
      });
      out.album = out.album.slice(-80);
    }
    if (a.runs && typeof a.runs === 'object') {
      Object.keys(a.runs).forEach(function (k) {
        var r = a.runs[k];
        if (!r || typeof r !== 'object') return;
        out.runs[k] = { at: parseInt(r.at, 10) || 0, ending: r.ending || null };
      });
    }
    out.clears = Math.max(out.clears, Object.keys(out.runs).length);
    /* v0.9.0 — 업적 · 표시 중인 칭호 (도감·앨범처럼 영구 보관) */
    out.achievements = {};
    var defs = NM_DATA.ACH_MAP || {};
    if (a.achievements && typeof a.achievements === 'object') {
      Object.keys(a.achievements).forEach(function (id) {
        var def = defs[id], rec = a.achievements[id];
        if (!def || !rec || typeof rec !== 'object') return;
        out.achievements[id] = {
          id: id, at: Math.max(0, parseInt(rec.at, 10) || 0),
          week: Math.min(999, Math.max(0, parseInt(rec.week, 10) || 0)),
          loop: Math.min(99, Math.max(1, parseInt(rec.loop, 10) || 1)),
          name: String(rec.name || '노아').slice(0, 8), retro: !!rec.retro
        };
      });
    }
    out.title = null;
    if (typeof a.title === 'string' && defs[a.title] && defs[a.title].title && out.achievements[a.title]) out.title = a.title;
    return out;
  }
  function loadArchive() {
    return cleanArchive(read(KEY_ARCHIVE));
  }

  function saveArchive(a) {
    a.updatedAt = Date.now();
    return write(KEY_ARCHIVE, a);
  }

  function statSnapshot(state) {
    var o = {};
    if (!state || !state.stats) return o;
    NM_DATA.STATS.forEach(function (s) { o[s.key] = Math.round(state.stats[s.key] * 10) / 10; });
    return o;
  }

  var Archive = {
    KEY: KEY_ARCHIVE,
    load: loadArchive,
    save: saveArchive,
    endings: function () { return Object.keys(loadArchive().endings); },
    hasEnding: function (id) { return !!(loadArchive().endings[id]); },
    cleared: function () { return Object.keys(loadArchive().endings).length > 0; },
    summary: function () {
      var a = loadArchive();
      return {
        endings: Object.keys(a.endings).length,
        total: (NM_DATA.ENDING_LIST || []).length,
        clears: a.clears,
        album: a.album.length,
        hidden: (NM_DATA.ENDING_LIST || []).filter(function (e) { return e.rank === 'hidden' && a.endings[e.id]; }).length
      };
    },
    /* 졸업 엔딩을 도감에 남긴다 (v0.9.6 — 결말 카드용 기록 스냅샷도 함께) */
    recordEnding: function (state, endingId, grade, record) {
      var a = loadArchive();
      var e = NM_DATA.ENDINGS[endingId];
      if (!e) return { ok: false, reason: '그런 결말이 없어요.', archive: a };
      var prev = a.endings[endingId];
      var runKey = state && state.startedAt ? String(state.startedAt) : 'run';
      var firstRun = !a.runs[runKey];
      var recOut = {
        id: endingId, at: Date.now(), name: (state && state.name) || '노아',
        week: (state && state.week) || 144, grade: grade || null,
        stats: statSnapshot(state), count: prev ? prev.count + 1 : 1
      };
      var snap = cleanEndingRecord(record);
      if (snap) recOut.record = snap;
      a.endings[endingId] = recOut;
      a.runs[runKey] = { at: Date.now(), ending: endingId };
      a.clears = Object.keys(a.runs).length;
      saveArchive(a);
      return { ok: true, first: !prev, firstRun: firstRun, archive: a };
    },
    /* 추억 앨범 카드 — 같은 id는 한 번만 */
    addAlbum: function (card) {
      if (!card || !card.id) return { ok: false, reason: '카드가 없어요.' };
      var a = loadArchive();
      if (a.album.some(function (c) { return c.id === card.id; })) return { ok: false, dup: true, archive: a };
      a.album.push({
        id: String(card.id).slice(0, 40), kind: card.kind || 'moment',
        title: card.title || '', text: card.text || '', img: card.img || '',
        at: Date.now(), name: card.name || '노아', week: card.week || 0
      });
      a.album = a.album.slice(-80);
      saveArchive(a);
      return { ok: true, archive: a };
    },
    /* 엔딩 도감·앨범 지우기 (진행 중 세이브는 건드리지 않는다) */
    clear: function () {
      try { global.localStorage.removeItem(KEY_ARCHIVE); } catch (e) {}
      return true;
    },
    /* v0.9.0 — 업적 영구 보관 · 칭호 */
    achievements: function () { return loadArchive().achievements; },
    hasAchievement: function (id) { return !!loadArchive().achievements[id]; },
    recordAchievement: function (id, rec) {
      var a = loadArchive();
      var def = (NM_DATA.ACH_MAP || {})[id];
      if (!def) return { ok: false, added: false, archive: a };
      if (a.achievements[id]) return { ok: true, added: false, archive: a };
      rec = rec && typeof rec === 'object' ? rec : {};
      a.achievements[id] = {
        id: id, at: Math.max(0, parseInt(rec.at, 10) || Date.now()),
        week: Math.min(999, Math.max(0, parseInt(rec.week, 10) || 0)),
        loop: Math.min(99, Math.max(1, parseInt(rec.loop, 10) || 1)),
        name: String(rec.name || '노아').slice(0, 8), retro: !!rec.retro
      };
      if (!a.title && def.title) a.title = id;
      saveArchive(a);
      return { ok: true, added: true, archive: a };
    },
    setTitle: function (id) {
      var a = loadArchive();
      var def = id ? (NM_DATA.ACH_MAP || {})[id] : null;
      if (def && def.title && a.achievements[id]) a.title = id;
      else a.title = null;
      saveArchive(a);
      return { ok: true, title: a.title };
    }
  };

  /* =========================================================
     v0.9.7 — 수동 저장 슬롯 3개
     슬롯 1: noah-maker.save.slot1 (+ .at) — v0.9.6 이전 수동 슬롯을 그대로 이어받음
     슬롯 2: noah-maker.save.slot2 (+ .at)
     슬롯 3: noah-maker.save.slot3 (+ .at)
     진행 자동 저장(noah-maker.save.auto)과 따로 보관한다.
     ========================================================= */
  function slotIndex(i) {
    var idx = Math.floor(Number(i));
    if (!isFinite(idx) || idx < 0 || idx >= SLOT_COUNT) idx = 0;
    return idx;
  }
  function slotKey(i) {
    return KEY_SLOT_BASE + (slotIndex(i) + 1);
  }
  function readSlotAt(key) {
    var at = read(key + '.at');
    var n = (at && typeof at === 'object') ? Number(at.at) : NaN;
    return (isFinite(n) && n > 0) ? Math.floor(n) : null;
  }
  /* v0.9.11 — 저장 슬롯 이름(최대 12자). 슬롯 내용과 별도 키(slotN.name)에 둔다.
     비워 두면(null) 카드에는 진행 세이브의 노아 이름이 그대로 보인다. */
  function cleanSlotName(name) {
    return String(name == null ? '' : name).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, SLOT_NAME_MAX);
  }
  function slotNameKey(i) { return slotKey(i) + '.name'; }
  function readSlotName(i) {
    var raw = read(slotNameKey(i));
    if (!raw) return null;
    var nm = (raw && typeof raw === 'object') ? raw.name : raw;
    var c = cleanSlotName(nm);
    return c || null;
  }
  function writeSlotName(i, name) {
    var c = cleanSlotName(name);
    if (!c) {
      try { global.localStorage.removeItem(slotNameKey(i)); } catch (e) {}
      return null;
    }
    write(slotNameKey(i), { name: c, updatedAt: Date.now() });
    return c;
  }
  function renameSlotAt(i, name) {
    var idx = slotIndex(i);
    var info = slotInfoOf(idx);
    if (!info) return { ok: false, missing: true, slot: idx + 1, reason: '이 슬롯은 비어 있어 이름을 붙일 수 없어요.' };
    var nm = cleanSlotName(name);
    if (!nm) return { ok: false, empty: true, slot: idx + 1, reason: '이름을 입력해 주세요.' };
    var oldName = readSlotName(idx);
    if (oldName === nm) {
      return { ok: true, changed: false, slot: idx + 1, slotName: nm, oldName: oldName, label: nm, charName: info.name };
    }
    writeSlotName(idx, nm);
    return { ok: true, changed: true, slot: idx + 1, slotName: nm, oldName: oldName, label: nm, charName: info.name };
  }
  function clearSlotNameAt(i) {
    var idx = slotIndex(i);
    var info = slotInfoOf(idx);
    if (!info) return { ok: false, missing: true, slot: idx + 1, reason: '이 슬롯은 비어 있어요.' };
    var oldName = readSlotName(idx);
    if (!oldName) return { ok: true, changed: false, slot: idx + 1, oldName: null, label: info.name, charName: info.name };
    try { global.localStorage.removeItem(slotNameKey(idx)); } catch (e) {}
    return { ok: true, changed: true, slot: idx + 1, oldName: oldName, label: info.name, charName: info.name };
  }
  /* 슬롯 요약용 — 표시 중인 칭호(업적 id → 이름·아이콘) */
  function slotTitleOf(d) {
    var a = d && d.achievements;
    var id = (a && typeof a.title === 'string') ? a.title : null;
    var def = (id && NM_DATA.ACH_MAP) ? NM_DATA.ACH_MAP[id] : null;
    if (!def || !def.title) return null;
    return { id: id, name: String(def.title), icon: def.icon || '🏅' };
  }
  /* 슬롯 요약용 — 성장 능력치 상위 3개 (값 내림차순, 같으면 기본 순서) */
  function slotTopStats(stats, count) {
    var out = [];
    (NM_DATA.STATS || []).forEach(function (s) {
      if (s.group !== 'growth') return;
      var v = (stats && typeof stats[s.key] === 'number' && isFinite(stats[s.key])) ? stats[s.key] : 0;
      out.push({ key: s.key, name: s.name, value: Math.round(Math.min(100, Math.max(0, v)) * 10) / 10 });
    });
    out.sort(function (a, b) { return b.value - a.value; });
    return out.slice(0, count || 3);
  }
  /* 손상되었거나 비어 있는 슬롯은 null (빈 슬롯으로 취급) */
  function slotInfoOf(i) {
    var idx = slotIndex(i);
    var key = slotKey(idx);
    var raw = read(key);
    if (!raw || typeof raw !== 'object') return null;
    var d = null;
    try { d = migrate(raw); } catch (e) { d = null; }
    if (!d) return null;
    return {
      index: idx + 1,
      name: d.name,
      week: d.week,
      loop: d.loopCount,
      gold: d.gold,
      ending: (typeof d.ending === 'string' && d.ending) ? d.ending : null,
      at: readSlotAt(key),
      title: slotTitleOf(d),
      slotName: readSlotName(idx),
      topStats: slotTopStats(d.stats, 3)
    };
  }
  function loadSlotAt(i) {
    var key = slotKey(i);
    var raw = read(key);
    if (!raw) return null;
    var m = null;
    try { m = migrate(raw); } catch (e) { m = null; }
    if (m) adoptGlobalPresets(m);
    return m;
  }
  function saveSlotAt(state, i) {
    if (!state || typeof state !== 'object') return false;
    var key = slotKey(i);
    var ok = write(key, state);
    if (ok) write(key + '.at', { at: Date.now() });
    return ok;
  }
  function clearSlotAt(i) {
    var key = slotKey(i);
    try {
      global.localStorage.removeItem(key);
      global.localStorage.removeItem(key + '.at');
      global.localStorage.removeItem(key + '.name');
    } catch (e) {}
  }
  function clearAllSlots() {
    for (var i = 0; i < SLOT_COUNT; i++) clearSlotAt(i);
  }
  function slotSizeOf(i) {
    try {
      var raw = global.localStorage.getItem(slotKey(i));
      return raw ? raw.length : 0;
    } catch (e) { return 0; }
  }

  /* =========================================================
     v0.9.11 — 전체 기록 백업(내보내기·가져오기)
     진행 세이브(auto)만 담던 exportJson과 달리, 영구 보관(도감·앨범·업적·칭호) ·
     계획 프리셋 · 슬롯 3개(이름·시각 포함) · 설정까지 한 파일에 담는다.
     예전 진행 전용 JSON도 그대로 가져올 수 있다(parseImport가 형식을 가린다).
     ========================================================= */
  function backupSettingsOf(rawSet) {
    var s = (rawSet && typeof rawSet === 'object') ? rawSet : {};
    return {
      bgm: (typeof s.bgm === 'number' && isFinite(s.bgm)) ? Math.min(100, Math.max(0, Math.round(s.bgm))) : DEFAULT_SETTINGS.bgm,
      sfx: (typeof s.sfx === 'number' && isFinite(s.sfx)) ? Math.min(100, Math.max(0, Math.round(s.sfx))) : DEFAULT_SETTINGS.sfx,
      vibrate: typeof s.vibrate === 'boolean' ? s.vibrate : DEFAULT_SETTINGS.vibrate
    };
  }

  function buildFullBackup(state) {
    var arch = loadArchive();
    var gPresets = readGlobalPresets();
    var presets = clonePresets(gPresets && gPresets.length ? gPresets : cleanPresetList(state && state.monthPresets));
    var slots = [];
    for (var i = 0; i < SLOT_COUNT; i++) {
      var raw = read(slotKey(i));
      var st = null;
      if (raw && typeof raw === 'object') { try { st = migrate(raw); } catch (e) { st = null; } }
      if (st) {
        slots.push({ index: i + 1, name: readSlotName(i), at: readSlotAt(slotKey(i)), state: st });
      } else {
        slots.push({ index: i + 1, name: null, at: null, state: null });
      }
    }
    var progress = null;
    if (state && typeof state === 'object') {
      try { progress = JSON.parse(JSON.stringify(state)); } catch (e) { progress = null; }
    }
    return {
      format: BACKUP_FORMAT,
      backupVersion: BACKUP_VERSION,
      gameVersion: GAME_VERSION,
      saveVersion: SAVE_VERSION,
      exportedAt: Date.now(),
      progress: progress,
      archive: arch,
      planPresets: presets,
      slots: slots,
      settings: backupSettingsOf(read(KEY_SET))
    };
  }

  /* 복원할 기록이 하나라도 있는지 (빈 껍데기 백업 거르기) */
  function hasAnyRecord(b) {
    if (!b || typeof b !== 'object') return false;
    if (b.progress) return true;
    var a = b.archive || {};
    if (Object.keys(a.endings || {}).length) return true;
    if ((a.album || []).length) return true;
    if (Object.keys(a.achievements || {}).length) return true;
    if (a.runs && Object.keys(a.runs).length) return true;
    if ((b.planPresets || []).length) return true;
    var sl = b.slots || [];
    for (var i = 0; i < sl.length; i++) { if (sl[i] && sl[i].state) return true; }
    return false;
  }

  function parseFullBackup(data) {
    if (data.format !== BACKUP_FORMAT) {
      return { ok: false, kind: 'foreign', reason: 'NOAH MAKER 전체 백업 파일이 아니에요.' };
    }
    var bv = data.backupVersion;
    if (typeof bv !== 'number' || !isFinite(bv) || Math.floor(bv) !== bv || bv < 1) {
      return { ok: false, kind: 'damaged', reason: '백업 파일이 손상됐어요. (백업 형식 번호가 없어요)' };
    }
    if (bv > BACKUP_VERSION) {
      return {
        ok: false, kind: 'too-new', tooNew: true, backupVersion: bv,
        reason: '이 백업은 더 새로운 버전(v' + bv + ')에서 만들어졌어요. 앱을 최신 버전으로 올린 뒤 다시 시도해 주세요.'
      };
    }
    /* 진행 세이브 — null이면 진행 중인 게임이 없는 백업(도감·슬롯만 있는 경우) */
    var progress = null;
    if (data.progress != null) {
      if (typeof data.progress !== 'object' || Array.isArray(data.progress)) {
        return { ok: false, kind: 'damaged', reason: '백업 안의 진행 세이브가 손상됐어요.' };
      }
      try { progress = migrate(data.progress); } catch (e) { progress = null; }
      if (!progress) return { ok: false, kind: 'damaged', reason: '백업 안의 진행 세이브가 손상됐어요.' };
    }
    /* 영구 보관(도감·앨범·업적·칭호) */
    var archive = emptyArchive();
    if (data.archive != null) {
      if (typeof data.archive !== 'object' || Array.isArray(data.archive)) {
        return { ok: false, kind: 'damaged', reason: '백업 안의 도감 기록이 손상됐어요.' };
      }
      archive = cleanArchive(data.archive);
    }
    /* 계획 프리셋 — 목록 또는 { presets: [...] } 둘 다 받는다 */
    var presets = [];
    if (data.planPresets != null) {
      var rawP = Array.isArray(data.planPresets) ? data.planPresets
        : (data.planPresets && typeof data.planPresets === 'object' && Array.isArray(data.planPresets.presets) ? data.planPresets.presets : null);
      if (!rawP) return { ok: false, kind: 'damaged', reason: '백업 안의 계획 프리셋이 손상됐어요.' };
      presets = cleanPresetList(rawP);
    }
    /* 저장 슬롯 3개 — 손상된 슬롯 하나는 건너뛰고 나머지를 살린다 */
    var slots = [];
    for (var i = 0; i < SLOT_COUNT; i++) slots.push(null);
    var skippedSlots = 0;
    if (data.slots != null) {
      if (!Array.isArray(data.slots)) {
        return { ok: false, kind: 'damaged', reason: '백업 안의 저장 슬롯이 손상됐어요.' };
      }
      for (var j = 0; j < SLOT_COUNT; j++) {
        var rec = data.slots[j];
        if (rec == null) continue;
        if (typeof rec !== 'object' || Array.isArray(rec)) { skippedSlots++; continue; }
        if (rec.state == null) {
          if (rec.name && cleanSlotName(rec.name)) skippedSlots++;
          continue;
        }
        var st = null;
        try { st = migrate(rec.state); } catch (e) { st = null; }
        if (!st) { skippedSlots++; continue; }
        var atN = parseInt(rec.at, 10);
        slots[j] = {
          index: j + 1,
          name: cleanSlotName(rec.name) || null,
          at: (isFinite(atN) && atN > 0) ? atN : null,
          state: st
        };
      }
    }
    /* 설정(배경음악·효과음·진동) */
    var settings = null;
    if (data.settings != null) {
      if (typeof data.settings !== 'object' || Array.isArray(data.settings)) {
        return { ok: false, kind: 'damaged', reason: '백업 안의 설정이 손상됐어요.' };
      }
      settings = backupSettingsOf(data.settings);
    }
    if (!presets.length && progress) presets = cleanPresetList(progress.monthPresets);
    /* 알 수 없는 도감 항목은 cleanArchive가 거른다 — 몇 개를 걸렀는지 세어 둔다 */
    var dropped = 0;
    if (data.archive && typeof data.archive === 'object') {
      var rawEnd = (data.archive.endings && typeof data.archive.endings === 'object') ? data.archive.endings : {};
      Object.keys(rawEnd).forEach(function (id) { if (!NM_DATA.ENDINGS[id]) dropped++; });
      var rawAch = (data.archive.achievements && typeof data.archive.achievements === 'object') ? data.archive.achievements : {};
      Object.keys(rawAch).forEach(function (id) { if (!NM_DATA.ACH_MAP || !NM_DATA.ACH_MAP[id]) dropped++; });
    }
    var parsed = {
      ok: true, kind: 'full', backupVersion: bv,
      gameVersion: typeof data.gameVersion === 'string' ? data.gameVersion.slice(0, 20) : '',
      exportedAt: (typeof data.exportedAt === 'number' && isFinite(data.exportedAt) && data.exportedAt > 0) ? Math.floor(data.exportedAt) : 0,
      progress: progress, archive: archive, planPresets: presets, slots: slots, settings: settings,
      skippedSlots: skippedSlots, dropped: dropped
    };
    if (!hasAnyRecord(parsed)) return { ok: false, kind: 'empty', reason: '백업에 복원할 기록이 없어요.' };
    return parsed;
  }

  function applyFullBackup(parsed) {
    if (!parsed || parsed.kind !== 'full') return { ok: false, reason: '전체 백업이 아니에요.' };
    /* 1) 영구 보관 */
    var arch = cleanArchive(parsed.archive);
    arch.updatedAt = Date.now();
    write(KEY_ARCHIVE, arch);
    /* 2) 계획 프리셋 글로벌 보관함 */
    var presets = cleanPresetList(parsed.planPresets);
    if (!presets.length && parsed.progress) presets = cleanPresetList(parsed.progress.monthPresets);
    if (presets.length) write(KEY_PRESETS, { version: PRESETS_VERSION, presets: clonePresets(presets), updatedAt: Date.now() });
    else { try { global.localStorage.removeItem(KEY_PRESETS); } catch (e) {} }
    /* 3) 저장 슬롯 3개(내용·시각·이름) — 백업에 없는 슬롯은 비운다 */
    for (var i = 0; i < SLOT_COUNT; i++) {
      var rec = parsed.slots && parsed.slots[i];
      clearSlotAt(i);
      if (rec && rec.state) {
        var st = null;
        try { st = migrate(rec.state); } catch (e) { st = null; }
        if (st) {
          write(slotKey(i), st);
          if (rec.at) write(slotKey(i) + '.at', { at: rec.at });
          if (rec.name) writeSlotName(i, rec.name);
        }
      }
    }
    /* 4) 설정 */
    if (parsed.settings) write(KEY_SET, parsed.settings);
    /* 5) 진행 세이브(자동 저장) */
    var stateOut = parsed.progress ? migrate(parsed.progress) : null;
    if (stateOut) {
      adoptGlobalPresets(stateOut);
      write(KEY_AUTO, stateOut);
    } else {
      try { global.localStorage.removeItem(KEY_AUTO); } catch (e) {}
    }
    return {
      ok: true, state: stateOut, archive: arch, planPresets: presets,
      slotCount: (parsed.slots || []).filter(function (s) { return s && s.state; }).length,
      skippedSlots: parsed.skippedSlots || 0, dropped: parsed.dropped || 0
    };
  }

  var Store = {
    SAVE_VERSION: SAVE_VERSION,
    GAME_VERSION: GAME_VERSION,
    SLOT_COUNT: SLOT_COUNT,
    SLOT_NAME_MAX: SLOT_NAME_MAX,
    BACKUP_FORMAT: BACKUP_FORMAT,
    BACKUP_VERSION: BACKUP_VERSION,
    LAST_BACKUP_KEY: KEY_LAST_BACKUP,
    slotKey: slotKey,
    slotName: function (i) { return readSlotName(slotIndex(i)); },
    renameSlot: function (i, name) { return renameSlotAt(i, name); },
    clearSlotName: function (i) { return clearSlotNameAt(i); },
    slotSize: slotSizeOf,
    slotInfo: function (i) { return slotInfoOf(i); },
    slotInfos: function () {
      var out = [];
      for (var i = 0; i < SLOT_COUNT; i++) out.push(slotInfoOf(i));
      return out;
    },
    STAT_HISTORY_MAX: STAT_HISTORY_MAX,
    cleanStatHistory: function (list, fallback) { return cleanStatHistory(list, fallback); },

    loadAuto: function () { var m = migrate(read(KEY_AUTO)); if (m) adoptGlobalPresets(m); return m; },
    saveAuto: function (state) { return write(KEY_AUTO, state); },
    clearAuto: function () { try { global.localStorage.removeItem(KEY_AUTO); } catch (e) {} },
    archive: Archive,
    ARCHIVE_KEY: KEY_ARCHIVE,
    /* v0.9.2 — 프리셋 글로벌 보관함 (진행 세이브와 별도 키) */
    GLOBAL_PRESETS_KEY: KEY_PRESETS,
    globalPresets: function () { return clonePresets(readGlobalPresets() || []); },
    saveGlobalPresets: function (list) { return writeGlobalPresets(list); },
    clearGlobalPresets: clearGlobalPresets,
    adoptGlobalPresets: adoptGlobalPresets,

    loadSlot: function (i) { return loadSlotAt(i); },
    saveSlot: function (state, i) { return saveSlotAt(state, i); },
    clearSlot: clearSlotAt,
    clearSlots: clearAllSlots,

    loadSettings: function () {
      var s = read(KEY_SET) || {};
      return {
        bgm: typeof s.bgm === 'number' ? s.bgm : DEFAULT_SETTINGS.bgm,
        sfx: typeof s.sfx === 'number' ? s.sfx : DEFAULT_SETTINGS.sfx,
        vibrate: typeof s.vibrate === 'boolean' ? s.vibrate : DEFAULT_SETTINGS.vibrate
      };
    },
    saveSettings: function (s) { return write(KEY_SET, s); },

    exportJson: function (state) {
      return JSON.stringify(state, null, 2);
    },

    downloadJson: function (state) {
      var text = Store.exportJson(state);
      var blob = new Blob([text], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      var d = new Date();
      var stamp = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
      a.href = url;
      a.download = 'noah-maker-save-' + stamp + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    },

    /* v0.9.11 — 전체 기록 백업(진행 + 영구 기록 + 슬롯 + 설정) */
    buildFullBackup: function (state) { return buildFullBackup(state); },
    hasAnyRecord: function (backup) { return hasAnyRecord(backup); },
    exportFullJson: function (state) { return JSON.stringify(buildFullBackup(state), null, 2); },
    downloadFullBackup: function (state, prebuiltText) {
      var text = (typeof prebuiltText === 'string') ? prebuiltText : Store.exportFullJson(state);
      var blob = new Blob([text], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      var d = new Date();
      var stamp = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
      a.href = url;
      a.download = 'noah-maker-backup-' + stamp + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    },
    applyFullBackup: function (parsed) { return applyFullBackup(parsed); },
    /* v0.9.12 — 마지막 전체 백업 내보내기 기록(날짜·바이트 크기·파일명) */
    recordFullBackup: function (info) {
      info = info || {};
      var at = parseInt(info.at, 10);
      if (!isFinite(at) || at <= 0) at = Date.now();
      var size = parseInt(info.size, 10);
      if (!isFinite(size) || size < 0) size = 0;
      var rec = { at: at, size: size, name: typeof info.name === 'string' ? info.name.slice(0, 60) : '' };
      return write(KEY_LAST_BACKUP, rec) ? rec : null;
    },
    lastFullBackup: function () {
      var v = read(KEY_LAST_BACKUP);
      if (!v || typeof v !== 'object') return null;
      var at = parseInt(v.at, 10);
      var size = parseInt(v.size, 10);
      if (!isFinite(at) || at <= 0) return null;
      return { at: at, size: (isFinite(size) && size > 0) ? size : 0, name: typeof v.name === 'string' ? v.name.slice(0, 60) : '' };
    },
    clearLastFullBackup: function () { try { global.localStorage.removeItem(KEY_LAST_BACKUP); } catch (e) {} },

    parseImport: function (text) {
      var data;
      try { data = JSON.parse(text); } catch (e) { return { ok: false, kind: 'invalid', reason: 'JSON 형식이 아니에요.' }; }
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        if (data.format === BACKUP_FORMAT) return parseFullBackup(data);
        if (typeof data.format === 'string' || typeof data.backupVersion === 'number') {
          return { ok: false, kind: 'foreign', reason: 'NOAH MAKER 전체 백업 파일이 아니에요.' };
        }
      }
      var m = migrate(data);
      if (!m) return { ok: false, kind: 'invalid', reason: 'NOAH MAKER 저장 파일이 아니에요.' };
      return { ok: true, kind: 'progress', state: m };
    },

    migrate: migrate
  };

  global.NM_STORE = Store;
})(typeof window !== 'undefined' ? window : globalThis);
