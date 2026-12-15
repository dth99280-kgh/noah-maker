/* =========================================================
   NOAH MAKER — 저장/불러오기 (localStorage + JSON)
   v0.3: save version 3 — world (지역·NPC 호감도·축제), 랜덤 이벤트 기록
   ========================================================= */
(function (global) {
  'use strict';

  var SAVE_VERSION = 3;
  var GAME_VERSION = '0.3.0';
  var KEY_AUTO = 'noah-maker.save.auto';
  var KEY_SLOT = 'noah-maker.save.slot1';
  var KEY_SET = 'noah-maker.settings';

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
    var W = { aff: {}, met: {}, talkWeek: {}, talkIdx: {}, stage: {}, recent: [], festival: {}, visits: {}, outings: 0, heartWeek: 0 };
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
      if (src.visits && typeof src.visits === 'object') {
        Object.keys(src.visits).forEach(function (id) {
          var n = parseInt(src.visits[id], 10);
          if (D.REGION_MAP && D.REGION_MAP[id] && isFinite(n) && n > 0) W.visits[id] = Math.min(999, n);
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

    D.STATS.forEach(function (s) {
      var v = d.stats[s.key];
      d.stats[s.key] = (typeof v === 'number' && isFinite(v)) ? Math.min(100, Math.max(0, v)) : D.START_STATS[s.key];
    });
    return d;
  }

  var Store = {
    SAVE_VERSION: SAVE_VERSION,
    GAME_VERSION: GAME_VERSION,

    loadAuto: function () { return migrate(read(KEY_AUTO)); },
    saveAuto: function (state) { return write(KEY_AUTO, state); },
    clearAuto: function () { try { global.localStorage.removeItem(KEY_AUTO); } catch (e) {} },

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
