/* =========================================================
   NOAH MAKER — 앱 연결 (화면 전환·이벤트 처리)
   ========================================================= */
(function () {
  'use strict';

  var D = window.NM_DATA;
  var G = window.NM_GAME;
  var UI = window.NM_UI;
  var S = window.NM_STORE;
  var A = window.NM_AUDIO;

  var state = null;
  /* 테스트/시뮬레이션용 자동 플레이 전략 (실제 턴 로직만 사용) */
  var STRATEGIES = {
    study: function (s) {
      if (s.stats.fatigue >= 75) return 'rest';
      if (s.gold < 110) return 'cafe';
      return 'study';
    },
    work: function (s) {
      if (s.stats.fatigue >= 85) return 'rest';
      if (s.gold > 600) return 'flower';
      return 'cafe';
    },
    balanced: function (s) {
      if (s.stats.fatigue >= 70) return 'rest';
      if (s.gold < 130) return 'cafe';
      var keys = ['intel', 'sense', 'creativity'];
      var map = { intel: 'study', sense: 'music', creativity: 'art' };
      keys.sort(function (a, b) { return s.stats[a] - s.stats[b]; });
      return map[keys[0]];
    },
    music: function (s) {
      if (s.stats.fatigue >= 75) return 'rest';
      if (s.gold < 100) return 'cafe';
      return s.stats.creativity < s.stats.sense - 8 ? 'art' : 'music';
    }
  };

  var settings = S.loadSettings();
  var pending = { month: null, ending: null };
  var lastScreenBeforeSettings = 'main';

  function $(s) { return document.querySelector(s); }

  /* ---------- 공통 ---------- */
  function save() {
    if (state) S.saveAuto(state);
  }
  function refreshTitle() {
    var auto = S.loadAuto();
    $('#btn-continue').disabled = !auto;
    $('#title-version').textContent = S.GAME_VERSION;
  }
  function go(name) {
    UI.show(name);
    if (name === 'main') UI.renderHome(state);
    if (name === 'schedule') { UI.selAction = null; UI.renderSchedule(state); }
    if (name === 'stats') UI.renderStats(state);
    if (name === 'bag') UI.renderBag(state);
    if (name === 'settings') UI.renderSettings(state, settings);
  }

  function bootAudio() {
    A.setVolumes(settings.bgm / 100, settings.sfx / 100);
    A.startBgm();
  }
  document.addEventListener('pointerdown', function once() {
    bootAudio();
    document.removeEventListener('pointerdown', once);
  }, { once: true, passive: true });

  /* ---------- title ---------- */
  $('#btn-new-game').addEventListener('click', function () {
    A.click(); UI.vibrate();
    UI.show('new');
    $('#input-name').value = '노아';
    setTimeout(function () { $('#input-name').focus(); }, 120);
  });

  $('#btn-continue').addEventListener('click', function () {
    A.click();
    var saved = S.loadAuto();
    if (!saved) { UI.toast('불러올 저장이 없어요.'); refreshTitle(); return; }
    state = saved;
    UI.lastLine = G.pickLine(state);
    go('main');
    UI.toast(G.dateLabel(state.week) + '부터 이어서 시작해요.');
  });

  $('#btn-title-settings').addEventListener('click', function () {
    A.click();
    lastScreenBeforeSettings = state ? 'main' : 'title';
    UI.show('settings');
    UI.renderSettings(state, settings);
  });

  /* ---------- new game ---------- */
  $('#btn-start').addEventListener('click', function () {
    A.open(); UI.vibrate(20);
    var name = ($('#input-name').value || '').trim().slice(0, 8) || '노아';
    state = G.createState(name);
    UI.lastLine = G.pickLine(state);
    save();
    go('main');
    UI.toast(name + '의 3년이 시작됐어요.');
  });

  $('#input-name').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); $('#btn-start').click(); }
  });

  /* ---------- main ---------- */
  $('#btn-plan').addEventListener('click', function () {
    A.click();
    if (state.week > 144) {
      showEnding({ id: state.ending || G.judgeEnding(state).id, grade: G.gradeOf(state) });
      return;
    }
    go('schedule');
  });
  $('#btn-portrait').addEventListener('click', function () {
    A.open(); UI.vibrate(8);
    UI.touchLine(state);
  });
  $('#btn-talk').addEventListener('click', function () {
    var r = G.talk(state);
    if (!r.ok) { UI.toast(r.reason); return; }
    A.open(); UI.vibrate(15);
    UI.lastLine = G.pickLine(state);
    UI.renderHome(state);
    UI.touchLine(state);
    UI.toast('친밀도 +' + r.affection + ' · 행복 +' + r.happiness);
    save();
  });

  /* ---------- tabs ---------- */
  document.querySelectorAll('.tab').forEach(function (t) {
    t.addEventListener('click', function () {
      var tab = t.getAttribute('data-tab');
      A.click();
      if (tab === 'schedule') {
        if (!state) return;
        if (state.week > 144) { UI.toast('3년이 끝났어요.'); return; }
        UI.selAction = null;
        UI.renderSchedule(state);
      }
      UI.show(tab);
      if (tab === 'main') UI.renderHome(state);
      if (tab === 'stats') UI.renderStats(state);
      if (tab === 'bag') UI.renderBag(state);
      // 지도는 정적 미리보기
    });
  });

  /* ---------- generic back ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-go]');
    if (!el) return;
    var dest = el.getAttribute('data-go');
    if (dest === 'back') {
      A.click();
      if (UI.current === 'settings') {
        if (state) { UI.show('main'); UI.renderHome(state); } else { UI.show('title'); }
      } else {
        UI.back();
      }
      return;
    }
    A.click();
    if (dest === 'main' && state) { UI.show('main'); UI.renderHome(state); return; }
    if (dest === 'title') { UI.show('title', { noPush: true }); refreshTitle(); return; }
    go(dest);
  });

  /* ---------- schedule ---------- */
  $('#sched-seg').addEventListener('click', function (e) {
    var b = e.target.closest('.seg__btn');
    if (!b) return;
    A.click();
    UI.selKind = b.getAttribute('data-kind');
    UI.selAction = null;
    UI.renderSchedule(state);
  });

  $('#sched-list').addEventListener('click', function (e) {
    var card = e.target.closest('.act-card');
    if (!card) return;
    var id = card.getAttribute('data-action');
    var a = D.ACTION_MAP[id];
    if (!a) return;
    if (a.cost > state.gold) {
      A.fail();
      UI.toast('소지금이 부족해요. ' + a.cost + ' G 필요 · 지금 ' + state.gold + ' G');
      return;
    }
    A.click();
    UI.selAction = id;
    UI.renderSchedule(state);
  });

  $('#btn-exec').addEventListener('click', function () {
    if (!UI.selAction) return;
    var id = UI.selAction;
    var res = G.executeTurn(state, id);
    if (!res.ok) {
      A.fail();
      UI.toast(res.reason + (res.need ? ' (' + res.need + ' G 필요)' : ''));
      UI.renderSchedule(state);
      return;
    }
    save();
    if (res.goldDelta > 0) A.coin(); else if (res.success) A.gain(); else A.fail();
    UI.vibrate(res.success ? 18 : 8);
    pending.month = res.month || null;
    pending.ending = res.ending || null;
    UI.renderResult(res, state);
    UI.show('result');
  });

  $('#btn-next-week').addEventListener('click', function () {
    A.click();
    if (pending.month) {
      UI.renderSettle(pending.month, state);
      UI.show('settle');
      return;
    }
    if (pending.ending) { showEnding(pending.ending); return; }
    UI.selAction = null;
    UI.show('main');
    UI.renderHome(state);
  });

  $('#btn-settle-next').addEventListener('click', function () {
    A.click();
    if (pending.ending) { showEnding(pending.ending); return; }
    UI.show('main');
    UI.renderHome(state);
    UI.toast('새로운 달이 시작됐어요.');
  });

  function showEnding(ending) {
    A.ending();
    UI.renderEnding(ending, state);
    UI.show('ending');
    save();
  }

  /* ---------- settings ---------- */
  $('#vol-bgm').addEventListener('input', function () {
    settings.bgm = parseInt(this.value, 10);
    $('#vol-bgm-val').textContent = settings.bgm;
    A.setVolumes(settings.bgm / 100, settings.sfx / 100);
    S.saveSettings(settings);
  });
  $('#vol-sfx').addEventListener('input', function () {
    settings.sfx = parseInt(this.value, 10);
    $('#vol-sfx-val').textContent = settings.sfx;
    A.setVolumes(settings.bgm / 100, settings.sfx / 100);
    S.saveSettings(settings);
  });
  $('#vol-sfx').addEventListener('change', function () { A.click(); });
  $('#opt-vibrate').addEventListener('change', function () {
    settings.vibrate = this.checked;
    S.saveSettings(settings);
    UI.settings = settings;
    if (settings.vibrate) UI.vibrate(30);
  });

  $('#btn-save-slot').addEventListener('click', function () {
    if (!state) { UI.toast('먼저 게임을 시작해 주세요.'); return; }
    A.open();
    if (S.saveSlot(state)) {
      UI.renderSettings(state, settings);
      UI.toast('슬롯에 저장했어요.');
    } else {
      UI.toast('저장하지 못했어요.');
    }
  });

  $('#btn-load-slot').addEventListener('click', function () {
    var s = S.loadSlot();
    if (!s) { UI.toast('슬롯이 비어 있어요.'); return; }
    if (!confirm('슬롯의 기록을 불러올까요? 지금 진행 상황은 덮어써집니다.')) return;
    A.open();
    state = s;
    pending.month = null; pending.ending = null;
    save();
    UI.lastLine = G.pickLine(state);
    UI.show('main');
    UI.renderHome(state);
    UI.toast('슬롯에서 불러왔어요.');
  });

  $('#btn-export').addEventListener('click', function () {
    if (!state) { UI.toast('먼저 게임을 시작해 주세요.'); return; }
    A.open();
    S.downloadJson(state);
    UI.toast('JSON 파일로 내보냈어요.');
  });

  $('#btn-import').addEventListener('click', function () { $('#file-import').click(); });
  $('#file-import').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0];
    if (!f) return;
    var reader = new FileReader();
    reader.onload = function () {
      var r = S.parseImport(String(reader.result));
      if (!r.ok) { A.fail(); UI.toast(r.reason); return; }
      state = r.state;
      pending.month = null; pending.ending = null;
      save();
      UI.lastLine = G.pickLine(state);
      UI.show('main');
      UI.renderHome(state);
      UI.toast('저장을 가져왔어요.');
    };
    reader.readAsText(f);
    e.target.value = '';
  });

  $('#btn-reset').addEventListener('click', function () {
    if (!confirm('자동 저장과 슬롯을 모두 지우고 처음부터 시작할까요?\n되돌릴 수 없어요.')) return;
    S.clearAuto(); S.clearSlot();
    state = null;
    pending = { month: null, ending: null };
    refreshTitle();
    UI.show('title', { noPush: true });
    UI.toast('모든 기록을 지웠어요.');
  });

  $('#btn-restart').addEventListener('click', function () {
    A.click();
    state = G.createState(state ? state.name : '노아');
    pending = { month: null, ending: null };
    UI.lastLine = G.pickLine(state);
    save();
    UI.show('main');
    UI.renderHome(state);
    UI.toast('같은 이름으로 다시 시작해요.');
  });
  $('#btn-to-title').addEventListener('click', function () {
    A.click();
    refreshTitle();
    UI.show('title', { noPush: true });
  });

  /* ---------- 자동 저장 (백그라운드 전환) ---------- */
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden' && state) save();
  });
  window.addEventListener('pagehide', function () { if (state) save(); });

  /* ---------- 서비스 워커 ---------- */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function (e) {
        console.warn('[sw] 등록 실패', e);
      });
    });
  }

  /* ---------- 부팅 ---------- */
  function init() {
    UI.settings = settings;
    UI.init();
    refreshTitle();
    UI.show('title', { noPush: true });
    document.documentElement.classList.add('is-ready');
  }
  init();

  /* ---------- 테스트/디버그 훅 (실제 로직만 사용) ---------- */
  window.__noah = {
    get state() { return state; },
    setState: function (s) { state = s; save(); UI.renderHome(state); },
    setGold: function (v) {
      if (!state) return null;
      state.gold = Math.max(0, Math.floor(v));
      save(); UI.renderHome(state);
      return state.gold;
    },
    patchStats: function (patch) {
      if (!state) return null;
      Object.keys(patch).forEach(function (k) { state.stats[k] = Math.max(0, Math.min(100, patch[k])); });
      save(); UI.renderHome(state);
      return state.stats;
    },
    week: function () { return state ? state.week : null; },
    goto: function (name) { go(name); },
    turn: function (id) {
      if (!state) return null;
      var res = G.executeTurn(state, id);
      if (res.ok) { save(); pending.month = res.month || null; pending.ending = res.ending || null; }
      return res;
    },
    next: function () {
      if (pending.month) { UI.renderSettle(pending.month, state); UI.show('settle'); return 'settle'; }
      if (pending.ending) { showEnding(pending.ending); return 'ending'; }
      UI.renderHome(state); UI.show('main'); return 'main';
    },
    fastForward: function (actionId, count) {
      if (!state) return null;
      var n = 0, guard = 0, lastMonth = null;
      pending.month = null; pending.ending = null;
      while (n < (count || 1) && guard < 600) {
        guard++;
        var id = actionId;
        if (id !== 'rest' && state.stats.fatigue >= 90) id = 'rest';
        var res = G.executeTurn(state, id);
        if (!res.ok && id !== 'rest') {
          // 돈이 모자라면 알바로 벌고, 그것도 안 되면 쉰다 (모두 실제 턴 로직)
          res = G.executeTurn(state, 'cafe');
          if (!res.ok) res = G.executeTurn(state, 'rest');
        }
        if (!res || !res.ok) break;
        n++;
        lastMonth = res.month || null;
        if (res.ending) { pending.ending = res.ending; break; }
      }
      pending.month = lastMonth;
      save();
      UI.renderHome(state);
      return { done: n, week: state.week, stats: state.stats, gold: state.gold, ending: state.ending };
    },
    runStrategy: function (name, seed) {
      var fn = STRATEGIES[name];
      if (!fn) return null;
      var out = G.simulate(fn, seed);
      return {
        ending: out.ending, week: out.state.week, gold: out.gold,
        mix: out.mix, stats: out.stats
      };
    },
    simulateTo: function (name, seed) {
      var fn = STRATEGIES[name];
      if (!fn) return null;
      var out = G.simulate(fn, seed);
      state = out.state;
      save();
      UI.lastLine = G.pickLine(state);
      UI.renderHome(state);
      return out.ending;
    },
    save: save,
    clear: function () { S.clearAuto(); S.clearSlot(); },
    openEnding: function (id) {
      if (!state) state = G.createState('노아');
      pending.ending = { id: id, grade: G.gradeOf(state) };
      showEnding(pending.ending);
    }
  };
})();
