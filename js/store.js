/* =========================================================
   NOAH MAKER — 저장/불러오기 (localStorage + JSON)
   v0.3: save version 3 — world (지역·NPC 호감도·축제), 랜덤 이벤트 기록
   ========================================================= */
(function (global) {
  'use strict';

  var NM_DATA = global.NM_DATA || {};   // data.js가 먼저 로드된다

  var SAVE_VERSION = 4;
  var GAME_VERSION = '0.6.2';
  var KEY_AUTO = 'noah-maker.save.auto';
  var KEY_SLOT = 'noah-maker.save.slot1';
  var KEY_SET = 'noah-maker.settings';
  var KEY_ARCHIVE = 'noah_maker_archive_v1';
  var ARCHIVE_VERSION = 1;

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
    var W = { aff: {}, met: {}, talkWeek: {}, talkIdx: {}, stage: {}, recent: [], festival: {}, tournament: {}, visits: {}, visitWeek: {}, outings: 0, heartWeek: 0 };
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
      if (Array.isArray(src.recent)) {
        var valid = {};
        (D.STORY_EVENTS || []).forEach(function (e) { valid[e.id] = true; });
        src.recent.forEach(function (id) { if (valid[id] && W.recent.indexOf(id) < 0) W.recent.push(id); });
        W.recent = W.recent.slice(-8);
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
    }
    d.world = W;

    d.history = Array.isArray(d.history) ? d.history : [];
    d.log = Array.isArray(d.log) ? d.log : [];
    d.slotMonthStart = d.slotMonthStart || null;
    if (typeof d.ending !== 'string') d.ending = null;
    if (typeof d.endingAt !== 'number') d.endingAt = null;
    if (!d.plus || typeof d.plus !== 'object') d.plus = null;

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
    d.album = Array.isArray(d.album) ? d.album.filter(function (c) { return c && typeof c === 'object' && c.id; }).slice(-80) : [];

    D.STATS.forEach(function (s) {
      var v = d.stats[s.key];
      d.stats[s.key] = (typeof v === 'number' && isFinite(v)) ? Math.min(100, Math.max(0, v)) : D.START_STATS[s.key];
    });
    return d;
  }

  /* =========================================================
     v0.4 — 영구 보관(도감·추억 앨범·클리어 횟수)
     새 게임·초기화를 해도 이 기록은 남는다.
     ========================================================= */
  function emptyArchive() {
    return { version: ARCHIVE_VERSION, clears: 0, endings: {}, album: [], runs: {}, updatedAt: 0 };
  }

  function loadArchive() {
    var a = read(KEY_ARCHIVE);
    if (!a || typeof a !== 'object') return emptyArchive();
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
          count: Math.max(1, parseInt(rec.count, 10) || 1)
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
    return out;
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
    /* 졸업 엔딩을 도감에 남긴다 */
    recordEnding: function (state, endingId, grade) {
      var a = loadArchive();
      var e = NM_DATA.ENDINGS[endingId];
      if (!e) return { ok: false, reason: '그런 결말이 없어요.', archive: a };
      var prev = a.endings[endingId];
      var runKey = state && state.startedAt ? String(state.startedAt) : 'run';
      var firstRun = !a.runs[runKey];
      a.endings[endingId] = {
        id: endingId, at: Date.now(), name: (state && state.name) || '노아',
        week: (state && state.week) || 144, grade: grade || null,
        stats: statSnapshot(state), count: prev ? prev.count + 1 : 1
      };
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
    }
  };

  var Store = {
    SAVE_VERSION: SAVE_VERSION,
    GAME_VERSION: GAME_VERSION,

    loadAuto: function () { return migrate(read(KEY_AUTO)); },
    saveAuto: function (state) { return write(KEY_AUTO, state); },
    clearAuto: function () { try { global.localStorage.removeItem(KEY_AUTO); } catch (e) {} },
    archive: Archive,
    ARCHIVE_KEY: KEY_ARCHIVE,

    loadSlot: function () { return migrate(read(KEY_SLOT)); },
    saveSlot: function (state) {
      var ok = write(KEY_SLOT, state);
      if (ok) write(KEY_SLOT + '.at', { at: Date.now() });
      return ok;
    },
    slotInfo: function () {
      var d = read(KEY_SLOT); var at = read(KEY_SLOT + '.at');
      if (!d) return null;
      return { name: d.name, week: d.week, at: at && at.at ? at.at : null };
    },
    clearSlot: function () {
      try { global.localStorage.removeItem(KEY_SLOT); global.localStorage.removeItem(KEY_SLOT + '.at'); } catch (e) {}
    },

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

    parseImport: function (text) {
      var data;
      try { data = JSON.parse(text); } catch (e) { return { ok: false, reason: 'JSON 형식이 아니에요.' }; }
      var m = migrate(data);
      if (!m) return { ok: false, reason: 'NOAH MAKER 저장 파일이 아니에요.' };
      return { ok: true, state: m };
    },

    migrate: migrate
  };

  global.NM_STORE = Store;
})(typeof window !== 'undefined' ? window : globalThis);
