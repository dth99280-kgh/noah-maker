/* =========================================================
   NOAH MAKER — 앱 연결 (화면 전환·이벤트 처리) v0.2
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
      if (s.stats.fatigue >= 72) return 'rest';
      if (s.gold < 120) return 'cafe';
      if (s.stats.intel >= 30 && s.gold >= 170) return 'magic';
      return 'study';
    },
    work: function (s) {
      if (s.stats.fatigue >= 70) return 'rest';
      if (s.gold < 120) return 'cafe';
      if (s.stats.charm < 55) return 'flower';
      if (s.gold < 260) return 'flower';
      return 'cafe';
    },
    balanced: function (s) {
      if (s.stats.fatigue >= 68) return 'rest';
      if (s.gold < 130) return 'cafe';
      var keys = ['intel', 'sense', 'creativity'];
      var map = { intel: 'study', sense: 'music', creativity: 'art' };
      keys.sort(function (a, b) { return s.stats[a] - s.stats[b]; });
      return map[keys[0]];
    },
    music: function (s) {
      if (s.stats.fatigue >= 72) return 'rest';
      if (s.gold < 100) return 'cafe';
      return s.stats.creativity < s.stats.sense - 8 ? 'art' : 'music';
    },
    magic: function (s) {
      if (s.stats.fatigue >= 72) return 'rest';
      if (s.gold < 140) return 'cafe';
      if (s.stats.intel < 30) return 'study';
      if (s.stats.sense < 30) return 'music';
      return 'magic';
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
    if (name === 'care') { UI.giftOpen = false; UI.lastCareLine = G.pickLine(state); UI.renderCare(state); }
    if (name === 'shop') UI.renderShop(state);
    if (name === 'settings') UI.renderSettings(state, settings);
    if (name === 'map') UI.renderMap(state);
    if (name === 'region') { UI.giftOpen = false; UI.renderRegion(state, UI.region || 'plaza'); }
    if (name === 'festival') UI.renderFestival(state, UI.fest);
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
    A.click();
    go('care');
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
      if (tab === 'map') UI.renderMap(state);
    });
  });

  /* ---------- generic back / navigation ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-go]');
    if (!el) return;
    var dest = el.getAttribute('data-go');
    if (dest === 'back') {
      A.click();
      if (UI.current === 'settings') {
        if (state) { UI.show('main'); UI.renderHome(state); } else { UI.show('title'); }
      } else if (UI.current === 'care') {
        UI.show('main'); UI.renderHome(state);
      } else if (UI.current === 'shop') {
        UI.show('bag'); UI.renderBag(state);
      } else if (UI.current === 'region') {
        UI.show('map'); UI.renderMap(state);
      } else if (UI.current === 'festival') {
        UI.show(state ? 'main' : 'title');
        if (state) UI.renderHome(state);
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
    if (a.travel) {
      A.click();
      go('map');
      UI.toast('갈 곳을 골라 주세요.');
      return;
    }
    var chk = G.checkAction(state, id);
    if (!chk.ok) {
      A.fail();
      UI.toast(chk.reason);
      return;
    }
    A.click();
    UI.selAction = id;
    UI.renderSchedule(state);
  });

  /* ---------- v0.3: 한 주 실행 뒤 랜덤 이벤트 → 결과 ---------- */
  var turnSnap = null;
  var pendingEvent = null;
  var eventChanceOverride = null;   // 테스트/디버그용 (null이면 기본 확률)

  function snapshotTurn() {
    var st = {};
    D.STATS.forEach(function (s) { st[s.key] = state.stats[s.key]; });
    return { stats: st, gold: state.gold };
  }
  function restoreDeltas(res) {
    if (!turnSnap || !res) return res;
    var deltas = {};
    D.STATS.forEach(function (s) {
      var d = Math.round((state.stats[s.key] - turnSnap.stats[s.key]) * 10) / 10;
      if (Math.abs(d) >= 0.1) deltas[s.key] = d;
    });
    res.deltas = deltas;
    res.goldDelta = state.gold - turnSnap.gold;
    return res;
  }
  function afterTurn(res, opts) {
    opts = opts || {};
    if (!opts.noEvent) {
      var ch = (opts.chance != null) ? opts.chance
        : (eventChanceOverride != null ? eventChanceOverride : undefined);
      var ev = G.rollStoryEvent(state, Math.random, ch, opts.region);
      if (ev) {
        pendingEvent = { kind: 'story', ev: ev, res: res };
        UI.renderEvent(ev, 'event');
        UI.show('event');
        save();
        return true;
      }
    }
    UI.renderResult(res, state);
    UI.show('result');
    return false;
  }

  $('#btn-exec').addEventListener('click', function () {
    if (!UI.selAction) return;
    var id = UI.selAction;
    if (id === 'travel') { go('map'); return; }
    turnSnap = snapshotTurn();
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
    afterTurn(res);
  });

  /* ---------- v0.3: 이벤트 화면 ---------- */
  $('#event-choices').addEventListener('click', function (e) {
    var b = e.target.closest('[data-choice]');
    if (!b || !pendingEvent) return;
    var idx = parseInt(b.getAttribute('data-choice'), 10) || 0;
    var r;
    if (pendingEvent.kind === 'npc') r = G.npcStageChoose(state, pendingEvent.npcId, idx);
    else r = G.chooseEvent(state, pendingEvent.ev, idx);
    if (!r.ok) { A.fail(); UI.toast(r.reason || '고를 수 없어요.'); return; }
    A.gain(); UI.vibrate(12);
    if (pendingEvent.kind === 'npc') {
      UI.npcLine = UI.npcLine || {};
      UI.npcLine[pendingEvent.npcId] = r.result;
      r.finalLabel = '지역으로 돌아가기';
    } else {
      r.finalLabel = '계속';
    }
    UI.renderEventOutcome(r);
    save();
  });

  $('#btn-event-next').addEventListener('click', function () {
    A.click();
    var p = pendingEvent;
    pendingEvent = null;
    if (!p) { UI.show('main'); if (state) UI.renderHome(state); return; }
    if (p.kind === 'npc') { go('region'); return; }
    var res = restoreDeltas(p.res);
    save();
    if (!res) { UI.show('main'); if (state) UI.renderHome(state); return; }
    UI.renderResult(res, state);
    UI.show('result');
  });

  /* ---------- v0.3: 지도 · 지역 ---------- */
  document.getElementById('map-spots').addEventListener('click', function (e) {
    var b = e.target.closest('[data-region]');
    if (!b) return;
    A.click();
    UI.mapSel = b.getAttribute('data-region');
    UI.renderMap(state);
  });
  function openRegion(id) {
    UI.region = id;
    UI.giftOpen = false;
    go('region');
  }
  $('#map-detail').addEventListener('click', function (e) {
    var go2 = e.target.closest('[data-region-go]');
    if (go2) { A.click(); openRegion(go2.getAttribute('data-region-go')); return; }
    var fg = e.target.closest('[data-fest-go]');
    if (fg) { A.click(); UI.fest = fg.getAttribute('data-fest-go'); go('festival'); }
  });

  $('#region-npc').addEventListener('click', function (e) {
    if (e.target.closest('#npc-talk')) {
      var r = G.npcTalk(state, UI.region ? D.REGION_MAP[UI.region].npc : null);
      if (!r.ok) { A.fail(); UI.toast(r.reason); return; }
      A.gain(); UI.vibrate(12);
      UI.npcLine = UI.npcLine || {};
      UI.npcLine[r.npc.id] = r.line;
      save();
      UI.renderRegion(state, UI.region);
      UI.toast(r.npc.name + ' · 호감도 +' + Math.round(r.aff * 10) / 10 + ' (지금 ' + r.total + ')');
      return;
    }
    if (e.target.closest('#npc-gift')) {
      A.click();
      UI.giftOpen = !UI.giftOpen;
      UI.renderRegion(state, UI.region);
      return;
    }
    if (e.target.closest('#npc-stage')) {
      var npcId = D.REGION_MAP[UI.region].npc;
      var s = G.stageDue(state, npcId);
      if (!s) { UI.toast('지금은 새 이야기가 없어요.'); return; }
      A.open();
      pendingEvent = { kind: 'npc', ev: s, npcId: npcId, res: null };
      UI.renderEvent(s, 'npc', D.NPCS[npcId]);
      UI.show('event');
    }
  });

  $('#region-gift-box').addEventListener('click', function (e) {
    var b = e.target.closest('[data-npcgift]');
    if (b) {
      var npcId = D.REGION_MAP[UI.region].npc;
      var r = G.npcGift(state, npcId, b.getAttribute('data-npcgift'));
      if (!r.ok) { A.fail(); UI.toast(r.reason); return; }
      A.gain(); UI.vibrate(16);
      UI.npcLine = UI.npcLine || {};
      UI.npcLine[npcId] = r.line;
      if (!G.giftList(state).length) UI.giftOpen = false;
      save();
      UI.renderRegion(state, UI.region);
      UI.toast((r.like ? '아주 좋아해요 · ' : r.bad ? '조금 어색해요 · ' : '좋아해요 · ') +
        r.npc.name + ' 호감도 +' + Math.round(r.aff * 10) / 10 + ' (지금 ' + r.total + ')');
      return;
    }
    if (e.target.closest('#btn-region-shop')) {
      A.click();
      UI.shopTab = 'gift';
      go('shop');
    }
  });

  $('#btn-outing-region').addEventListener('click', function () {
    if (!UI.region) return;
    turnSnap = snapshotTurn();
    var res = G.executeOuting(state, UI.region);
    if (!res.ok) {
      A.fail();
      UI.toast(res.reason + (res.need ? ' (' + res.need + ' G 필요)' : ''));
      UI.renderRegion(state, UI.region);
      return;
    }
    save();
    A.coin(); UI.vibrate(18);
    pending.month = res.month || null;
    pending.ending = res.ending || null;
    if (res.meet && res.meet.line) {
      UI.npcLine = UI.npcLine || {};
      UI.npcLine[res.meet.npc.id] = res.meet.line;
    }
    afterTurn(res, { region: UI.region, chance: 0.5 });
  });

  /* ---------- v0.3: 축제 ---------- */
  var fest = { running: false, pos: 0, dir: 1, raf: 0, res: null };

  function startTiming() {
    document.getElementById('fest-game').hidden = false;
    document.getElementById('fest-result').hidden = true;
    var btn = document.getElementById('btn-fest-start');
    btn.disabled = true;
    btn.textContent = '초록 구간에 맞춰 「지금!」을 누르세요';
    var marker = document.getElementById('timing-marker');
    fest.running = true; fest.pos = 0; fest.dir = 1; fest.res = null;
    var last = (window.performance && performance.now) ? performance.now() : Date.now();
    function loop(now) {
      if (!fest.running) return;
      var dt = Math.min(64, now - last); last = now;
      fest.pos += fest.dir * (dt / 11);
      if (fest.pos >= 100) { fest.pos = 100; fest.dir = -1; }
      if (fest.pos <= 0) { fest.pos = 0; fest.dir = 1; }
      marker.style.left = fest.pos + '%';
      fest.raf = requestAnimationFrame(loop);
    }
    fest.raf = requestAnimationFrame(loop);
  }
  function finishFestival(acc) {
    var res = G.participateFestival(state, UI.fest, acc);
    if (!res.ok) { A.fail(); UI.toast(res.reason); UI.renderFestival(state, UI.fest); return null; }
    save();
    fest.res = res;
    pending.month = res.month || null;
    pending.ending = res.ending || null;
    UI.renderFestResult(state, res);
    A.gain(); UI.vibrate(20);
    return res;
  }
  function stopTiming() {
    if (!fest.running) return;
    fest.running = false;
    cancelAnimationFrame(fest.raf);
    finishFestival(Math.max(0, 1 - Math.abs(fest.pos - 50) / 50));
  }

  document.getElementById('btn-fest-tap').addEventListener('click', function () { A.click(); stopTiming(); });
  document.getElementById('home-fest').addEventListener('click', function () {
    if (!state) return;
    var due = G.festivalDue(state);
    if (!due) return;
    A.click();
    UI.fest = due.id;
    go('festival');
  });
  $('#btn-fest-start').addEventListener('click', function () {
    if (fest.res) {
      A.click();
      fest.res = null;
      var res = null;
      if (pending.month) { UI.renderSettle(pending.month, state); UI.show('settle'); return; }
      if (pending.ending) { showEnding(pending.ending); return; }
      UI.show('main'); UI.renderHome(state);
      return;
    }
    A.open();
    startTiming();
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

  /* ---------- care ---------- */
  function careToast(r) {
    var names = { talk: '대화', praise: '칭찬', counsel: '상담', gift: '선물' };
    var parts = [];
    var eff = r.effects || {};
    Object.keys(eff).forEach(function (k) {
      var v = eff[k];
      if (!v) return;
      parts.push(statNameOf(k) + ' ' + (v > 0 ? '+' : '') + v);
    });
    if (typeof r.affection === 'number') parts.push('친밀도 +' + r.affection);
    if (typeof r.happiness === 'number') parts.push('행복 +' + r.happiness);
    UI.toast((names[r.kind] || '교감') + ' · ' + (parts.length ? parts.join(' · ') : '마음이 조금 가까워졌어요'));
  }
  function statNameOf(k) {
    for (var i = 0; i < D.STATS.length; i++) if (D.STATS[i].key === k) return D.STATS[i].name;
    return k;
  }

  $('#care-actions').addEventListener('click', function (e) {
    var b = e.target.closest('[data-care]');
    if (!b || b.disabled) return;
    var kind = b.getAttribute('data-care');
    if (kind === 'gift') {
      A.click();
      UI.giftOpen = !UI.giftOpen;
      UI.renderCare(state);
      return;
    }
    var r;
    if (kind === 'talk') r = G.careTalk(state);
    else if (kind === 'praise') r = G.carePraise(state);
    else r = G.careCounsel(state);

    if (!r.ok) {
      A.fail();
      if (r.line) { UI.lastCareLine = r.line; UI.renderCare(state); }
      UI.toast(r.reason);
      return;
    }
    A.gain(); UI.vibrate(14);
    UI.lastCareLine = r.line;
    UI.renderCare(state);
    careToast(r);
    save();
  });

  $('#care-gift-list').addEventListener('click', function (e) {
    var b = e.target.closest('[data-gift]');
    if (!b) return;
    var r = G.careGift(state, b.getAttribute('data-gift'));
    if (!r.ok) { A.fail(); UI.toast(r.reason); return; }
    A.gain(); UI.vibrate(16);
    UI.lastCareLine = r.line;
    var list = G.giftList(state);
    if (!list.length) UI.giftOpen = false;
    UI.renderCare(state);
    careToast(r);
    save();
  });

  $('#btn-care-shop').addEventListener('click', function () {
    A.click();
    UI.shopTab = 'gift';
    UI.show('shop');
    UI.renderShop(state);
  });

  $('#care-portrait').addEventListener('click', function () {
    A.open(); UI.vibrate(8);
    UI.lastCareLine = G.pickLine(state);
    var b = $('#care-line');
    b.textContent = UI.lastCareLine;
    var bubble = b.closest('.bubble');
    bubble.classList.remove('is-pop');
    void bubble.offsetWidth;
    bubble.classList.add('is-pop');
  });

  /* ---------- shop ---------- */
  $('#btn-open-shop').addEventListener('click', function () {
    A.click();
    UI.shopTab = 'consume';
    UI.show('shop');
    UI.renderShop(state);
  });

  $('#shop-seg').addEventListener('click', function (e) {
    var b = e.target.closest('[data-shop-tab]');
    if (!b) return;
    A.click();
    UI.shopTab = b.getAttribute('data-shop-tab');
    UI.renderShop(state);
  });

  $('#shop-list').addEventListener('click', function (e) {
    var b = e.target.closest('[data-buy]');
    if (!b || b.disabled) return;
    var r = G.buyItem(state, b.getAttribute('data-buy'));
    if (!r.ok) {
      A.fail();
      UI.toast(r.reason + (r.missing ? ' (' + r.missing + ' G 부족)' : ''));
      return;
    }
    A.coin(); UI.vibrate(12);
    UI.renderShop(state);
    UI.toast(r.item.name + '을(를) 샀어요 · 남은 돈 ' + state.gold + ' G');
    save();
  });

  /* ---------- bag ---------- */
  $('#bag-items').addEventListener('click', function (e) {
    var useEl = e.target.closest('[data-use]');
    if (useEl) {
      var r = G.useItem(state, useEl.getAttribute('data-use'));
      if (!r.ok) { A.fail(); UI.toast(r.reason); return; }
      A.gain(); UI.vibrate(10);
      UI.renderBag(state);
      var parts = [];
      Object.keys(r.effects).forEach(function (k) {
        var v = r.effects[k];
        if (v) parts.push(statNameOf(k) + ' ' + (v > 0 ? '+' : '') + v);
      });
      UI.toast(r.item.name + ' 사용 · ' + (parts.join(' · ') || '효과를 봤어요') + (r.cured ? ' · ' + r.cured + ' 완치' : ''));
      save();
      return;
    }
    var giftEl = e.target.closest('[data-gift-go]');
    if (giftEl) {
      A.click();
      UI.giftOpen = true;
      UI.show('care');
      UI.lastCareLine = G.pickLine(state);
      UI.renderCare(state);
    }
  });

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
    patchInventory: function (inv) {
      if (!state) return null;
      state.inventory = {};
      Object.keys(inv || {}).forEach(function (id) {
        if (D.ITEM_MAP[id] && inv[id] > 0) state.inventory[id] = Math.floor(inv[id]);
      });
      save();
      return state.inventory;
    },
    patchIllness: function (id, weeks) {
      if (!state) return null;
      if (!id) state.illness = null;
      else if (D.ILLNESS[id]) state.illness = { id: id, weeks: weeks || D.ILLNESS[id].weeks };
      save(); UI.renderHome(state);
      return state.illness;
    },
    patchFlags: function (patch) {
      if (!state) return null;
      Object.keys(patch).forEach(function (k) { state.flags[k] = patch[k]; });
      save(); UI.renderHome(state);
      return state.flags;
    },
    care: function (kind, itemId) {
      if (!state) return null;
      var r;
      if (kind === 'talk') r = G.careTalk(state);
      else if (kind === 'praise') r = G.carePraise(state);
      else if (kind === 'counsel') r = G.careCounsel(state);
      else r = G.careGift(state, itemId);
      if (r.ok) save();
      return r;
    },
    buy: function (id) { if (!state) return null; var r = G.buyItem(state, id); if (r.ok) save(); return r; },
    use: function (id) { if (!state) return null; var r = G.useItem(state, id); if (r.ok) save(); return r; },
    world: function () { return state ? G.worldOf(state) : null; },
    aff: function (id, v) { if (!state) return null; G.addAff(state, id, v == null ? 0 : v); save(); return G.affOf(state, id); },
    setAff: function (id, v) {
      if (!state) return null;
      var w = G.worldOf(state);
      w.aff[id] = Math.max(0, Math.min(100, v));
      w.met[id] = true;
      save();
      return w.aff[id];
    },
    region: function (id) { UI.region = id; go('region'); return UI.mapSel; },
    outing: function (id) {
      if (!state) return null;
      turnSnap = snapshotTurn();
      var res = G.executeOuting(state, id);
      if (res.ok) { save(); pending.month = res.month || null; pending.ending = res.ending || null; }
      return res;
    },
    npcTalk: function (id) { var r = state ? G.npcTalk(state, id) : null; if (r && r.ok) save(); return r; },
    npcGift: function (id, item) { var r = state ? G.npcGift(state, id, item) : null; if (r && r.ok) save(); return r; },
    npcStage: function (id, idx) { var r = state ? G.npcStageChoose(state, id, idx) : null; if (r && r.ok) save(); return r; },
    stageDue: function (id) { return state ? G.stageDue(state, id) : null; },
    rollEvent: function (chance, regionId) { return state ? G.rollStoryEvent(state, Math.random, chance, regionId) : null; },
    openEvent: function (id) {
      var ev = null;
      D.STORY_EVENTS.forEach(function (e) { if (e.id === id) ev = e; });
      if (!ev) return null;
      pendingEvent = { kind: 'story', ev: ev, res: null };
      UI.renderEvent(ev, 'event');
      UI.show('event');
      return ev;
    },
    choose: function (i) {
      if (!pendingEvent) return null;
      var r = pendingEvent.kind === 'npc'
        ? G.npcStageChoose(state, pendingEvent.npcId, i)
        : G.chooseEvent(state, pendingEvent.ev, i);
      if (r.ok) save();
      return r;
    },
    festival: function (id) { if (id) UI.fest = id; go('festival'); return UI.fest; },
    festivalDue: function () { return state ? G.festivalDue(state) : null; },
    festTap: function (acc) { return finishFestival(typeof acc === 'number' ? acc : 1); },
    heart: function () { return state ? G.heartLine(state) : null; },
    setEventChance: function (v) { eventChanceOverride = (typeof v === 'number') ? v : null; return eventChanceOverride; },
    careStatus: function () { return state ? G.careStatus(state) : null; },
    illness: function () { return state ? state.illness : null; },
    inventory: function () { return state ? state.inventory : null; },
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
      return { done: n, week: state.week, stats: state.stats, gold: state.gold, ending: state.ending, illness: state.illness };
    },
    runStrategy: function (name, seed) {
      var fn = STRATEGIES[name];
      if (!fn) return null;
      var out = G.simulate(fn, seed);
      return {
        ending: out.ending, week: out.state.week, gold: out.gold,
        mix: out.mix, stats: out.stats, care: out.care, illnesses: out.illnesses,
        sickWeeks: out.sickWeeks, reputation: out.reputation, inventory: out.inventory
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
