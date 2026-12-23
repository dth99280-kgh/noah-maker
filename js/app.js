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
  /* v0.9.0 — 업적 판정. 새로 달성한 업적이 있으면 저장하고 달성 연출을 보여 준다.
     opts.silent = true면 연출 없이 기록만 한다 (불러오기·소급 달성). */
  function checkAch(opts) {
    if (!state) return null;
    var o = opts || {};
    var res = G.checkAchievements(state, o);
    if (res && (res.changed || (res.newly && res.newly.length))) {
      save();
      if (res.newly && res.newly.length && !o.silent) {
        UI.achToast(res.newly);
        try { A.perfect(); } catch (e) {}
        UI.vibrate(26);
      }
      if (UI.current === 'achievements') UI.renderAchievements(state);
      if (UI.current === 'main') UI.renderHome(state);
    }
    return res;
  }
  /* 불러오기·새 시작 — 영구 보관·예전 기록에서 소급 달성 (조용히) */
  function syncAch() {
    if (!state) return null;
    var res = G.syncAchievements(state);
    if (res && (res.changed || (res.newly && res.newly.length))) save();
    return res;
  }
  function refreshTitle() {
    var auto = S.loadAuto();
    $('#btn-continue').disabled = !auto;
    $('#title-version').textContent = S.GAME_VERSION;
  }
  function go(name) {
    if (name !== 'festival') stopMinigame();
    if (name === 'festival') fest.res = null;
    UI.show(name);
    /* v0.5.2 — 장면마다 배경음악을 바꾼다 (홈은 계절곡) */
    sceneAudio(name);
    if (name === 'main') UI.renderHome(state);
    if (name === 'schedule') { UI.selAction = null; UI.renderSchedule(state); }
    if (name === 'stats') UI.renderStats(state);
    if (name === 'bag') UI.renderBag(state);
    if (name === 'care') { UI.giftOpen = false; UI.lastCareLine = G.pickLine(state); UI.renderCare(state); }
    if (name === 'shop') UI.renderShop(state);
    if (name === 'settings') UI.renderSettings(state, settings);
    if (name === 'map') UI.renderMap(state);
    if (name === 'region') { UI.giftOpen = false; UI.renderRegion(state, UI.region || 'plaza'); }
    if (name === 'festival') { if (UI.tourMode) UI.renderTournament(state, UI.tourId); else UI.renderFestival(state, UI.fest); }
    if (name === 'dress') UI.renderDress(state);
    if (name === 'collection') UI.renderCollection(state);
    if (name === 'endingsel') UI.renderEndingSelect(state);
    if (name === 'dream') UI.renderDream(state);
    if (name === 'achievements') UI.renderAchievements(state);
    if (name === 'dungeon') UI.renderDungeon(state);
    if (name === 'help') UI.renderHelp();
    if (name === 'new') refreshNewGame();
  }

  /* ---------- v0.4 영구 보관 기록 ---------- */
  function addAlbum(card) {
    if (!card || !card.id) return null;
    var r = S.archive.addAlbum({
      id: card.id, kind: card.kind, title: card.title, text: card.text,
      img: card.img, name: state ? state.name : '노아', week: state ? state.week : 0
    });
    return r.ok ? r : null;
  }

  /* v0.9.13 — 생일 축하 앨범 카드 (NPC · 노아). 같은 id는 한 번만 남는다 */
  function birthdayAlbum(npc, line) {
    if (!npc) return null;
    return addAlbum({
      id: 'birthday:' + npc.id, kind: 'birthday', title: '생일 축하 · ' + npc.name,
      text: line || npc.birthdayTalk || '', img: npc.img
    });
  }
  function noahBirthdayAlbum() {
    var nb = D.NOAH_BIRTHDAY || {};
    return addAlbum({
      id: 'birthday:noah', kind: 'birthday', title: nb.albumTitle || '생일 축하 · 노아',
      text: nb.albumText || '', img: nb.albumImg || 'assets/card/scene_cheer.jpg'
    });
  }

  /* 졸업 → 도감·앨범에 남기고 결말 화면으로 */
  function graduation(endingId) {
    var grade = G.gradeOf(state);
    var e = D.ENDINGS[endingId] || D.ENDINGS.ordinary;
    /* v0.9.6 — 결말 화면과 결말 카드가 같은 세이브를 읽도록 ended 상태를 남긴다 */
    if (!state.ending) state.ending = e.id;
    if (!state.endingAt) state.endingAt = Date.now();
    S.archive.recordEnding(state, e.id, grade, G.graduationRecord(state));
    addAlbum({
      id: 'ending:' + e.id, kind: 'ending', title: '졸업 · ' + e.title,
      text: e.desc.slice(0, 70) + (e.desc.length > 70 ? '…' : ''),
      img: e.art || e.body
    });
    if (state.album.indexOf('ending:' + e.id) < 0) state.album.push('ending:' + e.id);
    var letter = G.graduationLetter(state, e.id);
    addAlbum({
      id: 'letter:' + e.id, kind: 'letter', title: '졸업 편지 · ' + e.title,
      text: letter.body[0] + ' ' + letter.body[1], img: null
    });
    var best = G.bestNpc(state);
    if (best) {
      addAlbum({
        id: 'npc-best:' + e.id, kind: 'npc', title: '마지막까지 곁에 있던 사람 · ' + best.npc.name,
        text: best.line, img: best.npc.img
      });
    }
    save();
    /* v0.9.0 — 졸업 기록(도감·앨범)이 영구 보관에 올라간 뒤 업적을 판정한다 */
    checkAch();
    showEnding({ id: e.id, grade: grade });
  }

  function bootAudio() {
    A.setVolumes(settings.bgm / 100, settings.sfx / 100);
    A.startBgm();
  }

  /* ---------- v0.5.2 장면 음악·전환 연출 ---------- */
  function seasonNow() {
    return state ? G.dateOf(state.week).season : '봄';
  }
  function sceneAudio(name) {
    try {
      /* v0.7.2 — 설정 화면을 떠나면 미리 듣기를 놓고 장면 곡으로 넘긴다 */
      if (name !== 'settings') A.clearPreview(false);
      A.setScene(name, seasonNow());
    } catch (e) { /* 소리가 막힌 환경에서도 게임은 계속 */ }
    if (name === 'festival') wash('festival');
    if (name === 'ending') wash('ending');
  }
  var washTimer = null;
  function wash(kind) {
    var el = document.getElementById('scene-wash');
    if (!el) return;
    el.setAttribute('data-kind', kind);
    el.classList.add('is-on');
    if (washTimer) clearTimeout(washTimer);
    washTimer = setTimeout(function () {
      el.classList.remove('is-on');
      washTimer = setTimeout(function () { el.removeAttribute('data-kind'); }, 420);
    }, 150);
  }
  window.__wash = wash;
  document.addEventListener('pointerdown', function once() {
    bootAudio();
    document.removeEventListener('pointerdown', once);
  }, { once: true, passive: true });

  /* ---------- title ---------- */
  $('#btn-new-game').addEventListener('click', function () {
    A.click(); UI.vibrate();
    UI.show('new');
    $('#input-name').value = '노아';
    refreshNewGame();
    setTimeout(function () { $('#input-name').focus(); }, 120);
  });

  /* v0.4 — 엔딩을 하나라도 해금했으면 2회차 계승을 고를 수 있다 */
  function refreshNewGame() {
    var row = document.getElementById('newgame-plus');
    if (!row) return;
    var sum = S.archive.summary();
    var can = sum.endings > 0;
    row.hidden = !can;
    if (can) {
      var sub = document.getElementById('newgame-plus-sub');
      if (sub) {
        var nextLoop = G.loopNumber(true);
        var lb = (D.BALANCE.loopBonus || {}).gold || 100;
        sub.textContent = '도감 ' + sum.endings + '/' + sum.total + ' · ' + nextLoop + '회차로 시작 · 소지금 +' +
          (G.PLUS_BONUS.gold + lb) + ' G (계승 +' + G.PLUS_BONUS.gold + ' · 이어진 인연 +' + lb + ') · 능력치 +' +
          G.PLUS_BONUS.stats + ' · 평판 +' + (G.PLUS_BONUS.reputation + ((D.BALANCE.loopBonus || {}).reputation || 1));
      }
      var opt = document.getElementById('opt-ngplus');
      if (opt && !opt.checked) opt.checked = false;
    }
  }

  $('#btn-title-collection').addEventListener('click', function () {
    A.click();
    UI.collTab = 'codex';
    UI.show('collection');
    UI.renderCollection(state);
  });
  $('#btn-home-dress').addEventListener('click', function () {
    A.click();
    UI.dressTab = 'outfit';
    go('dress');
  });
  $('#btn-home-collection').addEventListener('click', function () {
    A.click();
    UI.collTab = 'codex';
    UI.show('collection');
    UI.renderCollection(state);
  });
  $('#btn-settings-collection').addEventListener('click', function () {
    A.click();
    UI.collTab = 'codex';
    UI.show('collection');
    UI.renderCollection(state);
  });
  /* v0.7.3 — 교감 화면에서 인연 수첩으로 */
  var careBonds = document.getElementById('btn-care-bonds');
  if (careBonds) {
    careBonds.addEventListener('click', function () {
      A.click();
      UI.collTab = 'bonds';
      go('collection');
    });
  }
  $('#btn-ending-codex').addEventListener('click', function () {
    A.click();
    UI.collTab = 'codex';
    UI.show('collection');
    UI.renderCollection(state);
  });
  /* v0.9.3 — 결말 화면의 「✉ 1년 뒤 편지 열어보기 →」 */
  var epBtnEl = document.getElementById('btn-ending-epilogue');
  if (epBtnEl) {
    epBtnEl.addEventListener('click', function () {
      A.open();
      var id = epBtnEl.getAttribute('data-ending-id') || UI.endingEpId || (state && state.ending) || 'ordinary';
      UI.showEpilogue(id);
    });
  }
  /* v0.9.6 — 결말 화면의 「📤 결말 카드 저장」 → 미리보기 시트 */
  var cardBtnEl = document.getElementById('btn-ending-card');
  if (cardBtnEl) {
    cardBtnEl.addEventListener('click', function () {
      A.open();
      var id = cardBtnEl.getAttribute('data-ending-id') || UI.endingEpId || (state && state.ending) || 'ordinary';
      UI.openCardSheet(id, state);
    });
  }
  /* v0.9.26 — 결말 화면 「연차별 요약 보기」 접어 보기 토글(기본 접힘 · 화면 상태로만) */
  var yRecapBtnEl = document.getElementById('ending-recap-toggle');
  if (yRecapBtnEl) {
    yRecapBtnEl.addEventListener('click', function () {
      if (!state) return;
      A.click(); UI.vibrate(6);
      UI.toggleEndingRecap(state);
    });
  }
  /* v0.9.28 — 결말 「연차별 요약」 1·2·3년차 줄 버튼(data-ending-recap-go) → 연차 회고 읽기 전용 시트.
     결말 화면을 닫지 않고(지도로 보내지 않고) 그 위에 시트를 띄운다 */
  var yRecapListEl = document.getElementById('ending-recap-years-list');
  if (yRecapListEl) {
    yRecapListEl.addEventListener('click', function (e) {
      if (!state) return;
      var b = e.target.closest('[data-ending-recap-go]');
      if (!b) return;
      A.click(); UI.vibrate(6);
      UI.openYearRecap(state, b.getAttribute('data-ending-recap-go'));
    });
  }
  /* v0.9.28 — 연차 회고 시트: 연차 칩 전환 · 닫기(✕ · 닫기 버튼 · 바깥 어두운 막)
     v0.9.29 — 종류별 필터 칩(data-year-recap-kind-pick → UI.pickYearRecapKind)
     v0.9.30 — 참가 여부 필터 칩(data-year-recap-filter-pick → UI.pickYearRecapFilter)
     v0.9.31 — 지난 일정 축제 · 대회 줄(data-year-recap-detail-go → UI.openYearRecapDetail) */
  var yearRecapSheet = document.getElementById('year-recap-sheet');
  if (yearRecapSheet) {
    yearRecapSheet.addEventListener('click', function (e) {
      if (!state) return;
      var dBtn = e.target.closest('[data-year-recap-detail-go]');
      if (dBtn) {
        A.click(); UI.vibrate(6);
        UI.openYearRecapDetail(state, dBtn.getAttribute('data-year-recap-detail-go'), dBtn.getAttribute('data-year-recap-detail-id'));
        return;
      }
      var yBtn = e.target.closest('[data-year-recap-pick]');
      if (yBtn) {
        A.click(); UI.vibrate(6);
        UI.pickYearRecapYear(state, yBtn.getAttribute('data-year-recap-pick'));
        return;
      }
      var kBtn = e.target.closest('[data-year-recap-kind-pick]');
      if (kBtn) {
        A.click(); UI.vibrate(6);
        UI.pickYearRecapKind(state, kBtn.getAttribute('data-year-recap-kind-pick'));
        return;
      }
      var fBtn = e.target.closest('[data-year-recap-filter-pick]');
      if (fBtn) {
        A.click(); UI.vibrate(6);
        UI.pickYearRecapFilter(state, fBtn.getAttribute('data-year-recap-filter-pick'));
        return;
      }
      if (e.target.closest('[data-year-recap-close]')) { A.click(); UI.hideYearRecap(); }
    });
  }
  /* v0.9.31 — 연차 회고 시트 「지난 일정」 상세(#year-recap-detail): ✕ · 닫기 버튼 · 바깥 막은 상세만 닫고
     연차 회고 시트의 목록 · 스크롤 · 필터로 돌아간다
     v0.9.32 — 지도에서 연 상세의 바닥 「관련 화면 보기」(data-past-detail-nav)는 상세를 조용히 닫고
     그 일정의 관련 화면(지역 · 대회 정보)으로 간다 — v0.9.21부터 지난 줄이 하던 이동을 그대로 잇는다
     v0.9.34 — 상세의 「이전 / 다음 일정」 버튼(data-year-recap-detail-step = -1 | 1 → UI.moveRecapDetail) */
  var yearRecapDetailEl = document.getElementById('year-recap-detail');
  if (yearRecapDetailEl) {
    yearRecapDetailEl.addEventListener('click', function (e) {
      if (!state) return;
      var stepBtn = e.target.closest('[data-year-recap-detail-step]');
      if (stepBtn) {
        if (stepBtn.disabled) return;
        A.click(); UI.vibrate(6);
        UI.moveRecapDetail(state, parseInt(stepBtn.getAttribute('data-year-recap-detail-step'), 10) || 0);
        return;
      }
      var navBtn = e.target.closest('[data-past-detail-nav]');
      if (navBtn) {
        var navDest = navBtn.getAttribute('data-past-detail-nav');
        var navTarget = navBtn.getAttribute('data-past-detail-nav-target');
        UI.markMapReturn(UI.yearRecapDetail, navDest, navTarget); /* v0.9.35 — 돌아올 때 이어 갈 필터 · 펼침 · 마지막으로 본 줄을 기억한다 */
        UI.closeYearRecapDetailSilent();
        goEventTarget(navDest, navTarget);
        return;
      }
      if (e.target.closest('[data-year-recap-detail-close]')) { A.click(); UI.hideYearRecapDetail(); }
    });
  }

  $('#btn-continue').addEventListener('click', function () {
    A.click();
    var saved = S.loadAuto();
    if (!saved) { UI.toast('불러올 저장이 없어요.'); refreshTitle(); return; }
    state = saved;
    /* v0.7.3 — 2회차 이상인데 1주차 보너스를 아직 못 받은 세이브 */
    var kick = G.loopKickoff(state);
    if (kick && kick.applied) save();
    /* v0.9.0 — 영구 보관의 업적·칭호 합치기 + 예전 세이브 소급 달성 */
    syncAch();
    /* v0.9.1 — 세이브에 담긴 한 달 계획을 불러온다 */
    UI.planSync(state);
    UI.lastLine = G.pickLine(state);
    go('main');
    UI.toast(G.dateLabel(state.week) + '부터 이어서 시작해요.' +
      (kick && kick.applied ? ' · 이어진 인연 +' + kick.gold + ' G · 평판 +' + kick.reputation : ''));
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
    var plus = !!(document.getElementById('opt-ngplus') && document.getElementById('opt-ngplus').checked)
      && S.archive.summary().endings > 0;
    /* v0.7.3 — 계승으로 시작하면 회차가 올라간다 (1회차 → 2회차 …) */
    state = plus ? G.createPlusState(name, G.loopNumber(true)) : G.createState(name);
    /* v0.9.2 — 새 게임·2회차를 시작해도 프리셋은 글로벌 보관함에서 그대로 채운다 */
    if (S.adoptGlobalPresets) S.adoptGlobalPresets(state);
    var kick = G.loopKickoff(state);
    UI.planSync(state);
    UI.lastLine = G.pickLine(state);
    save();
    go('main');
    UI.toast((plus ? name + '의 3년이 시작됐어요. 계승 보너스가 붙었어요.' : name + '의 3년이 시작됐어요.') +
      (kick && kick.applied ? ' · 이어진 인연 보너스 소지금 +' + kick.gold + ' G · 평판 +' + kick.reputation : ''));
    /* v0.9.0 — 2회차 시작 업적 등 */
    checkAch();
  });

  $('#input-name').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); $('#btn-start').click(); }
  });

  /* ---------- main ---------- */
  /* v0.9.0 — 홈의 업적·도전과제 버튼 */
  var homeAchBtn = document.getElementById('btn-home-ach');
  if (homeAchBtn) homeAchBtn.addEventListener('click', function () {
    if (!state) return;
    A.click(); UI.vibrate(8);
    go('achievements');
  });
  /* v0.9.4 — 홈의 「📔 노아의 일기」 */
  var homeDiaryBtn = document.getElementById('btn-home-diary');
  if (homeDiaryBtn) homeDiaryBtn.addEventListener('click', function () {
    if (!state) return;
    A.click(); UI.vibrate(8);
    UI.openDiary(state);
  });
  /* 업적 화면: 칭호 달기·해제 + v0.9.2 필터 (전체·달성·미달성) */
  var achBodyEl = document.getElementById('ach-body');
  if (achBodyEl) achBodyEl.addEventListener('click', function (e) {
    if (!state) return;
    var fbtn = e.target.closest('[data-ach-filter]');
    if (fbtn) {
      var fv = fbtn.getAttribute('data-ach-filter');
      UI.achFilter = (fv === 'done' || fv === 'todo') ? fv : 'all';
      A.click(); UI.vibrate(6);
      UI.renderAchievements(state);
      return;
    }
    var clearBtn = e.target.closest('[data-ach-title-clear]');
    var btn = e.target.closest('[data-ach-title]');
    if (!clearBtn && !btn) return;
    var r = G.setAchievementTitle(state, clearBtn ? null : btn.getAttribute('data-ach-title'));
    if (!r.ok) { A.fail(); UI.toast(r.reason); return; }
    A.click(); UI.vibrate(10);
    save();
    UI.renderAchievements(state);
    UI.renderHome(state);
    if (r.title && r.def) UI.toast('칭호 「' + r.def.title + '」을(를) 달았어요');
    else UI.toast('칭호를 해제했어요');
  });
  /* v0.9.10 — 업적 화면 검색창: 실시간 검색 · 지우기(×) · Esc로 검색어 지우기 */
  function setAchQuery(q, syncInput) {
    UI.achQuery = (q == null ? '' : String(q)).slice(0, 30);
    if (syncInput) UI.syncAchSearchInput();
    if (state && UI.current === 'achievements') UI.renderAchievements(state);
    return UI.achQuery;
  }
  var achSearchEl = document.getElementById('ach-search');
  if (achSearchEl) {
    achSearchEl.addEventListener('input', function () {
      if (!state) return;
      UI.achQuery = achSearchEl.value;
      UI.renderAchievements(state);
    });
    achSearchEl.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && achSearchEl.value) {
        e.preventDefault(); e.stopPropagation();
        A.click(); setAchQuery('', true);
      } else if (e.key === 'Enter') {
        e.preventDefault(); achSearchEl.blur();
      }
    });
  }
  var achSearchClear = document.getElementById('ach-search-clear');
  if (achSearchClear) achSearchClear.addEventListener('click', function () {
    if (!state) return;
    A.click(); UI.vibrate(6);
    setAchQuery('', true);
    if (achSearchEl && achSearchEl.focus) { try { achSearchEl.focus({ preventScroll: true }); } catch (err) {} }
  });
  $('#btn-plan').addEventListener('click', function () {
    A.click();
    if (state.week > 144) {
      go('endingsel');
      return;
    }
    go('schedule');
  });
  /* v0.8.0 — 쓰다듬기: 짧은 쿨타임 + 계절·컨디션별 반응 + 주 1회 소소 보너스 */
  var petCool = 0;
  $('#btn-portrait').addEventListener('click', function () {
    if (!state) return;
    var now = Date.now();
    if (now - petCool < 700) return;   // 연속 터치는 살짝 쉬어 간다
    petCool = now;
    A.open(); UI.vibrate(8);
    var r = G.petNow(state);
    UI.lastLine = r.line;
    if (r.bonus) {
      save();
      UI.renderHome(state);
      UI.touchLine(state, r.line);
      UI.toast(r.bonus.line + ' · 행복 +' + r.bonus.effects.happiness +
        (r.bonus.effects.affection ? ' · 친밀도 +' + r.bonus.effects.affection : '') +
        (r.bonus.effects.stress ? ' · 스트레스 ' + r.bonus.effects.stress : ''));
    } else {
      UI.touchLine(state, r.line);
    }
    checkAch();
    UI.petFx(r.fx);
  });
  /* v0.8.0 — 속마음 한 줄 더 */
  var heartCool = 0;
  $('#btn-heart-more').addEventListener('click', function () {
    if (!state) return;
    var now = Date.now();
    if (now - heartCool < 600) return;
    heartCool = now;
    A.click(); UI.vibrate(6);
    var w = G.heartWhisper(state);
    var el = document.getElementById('home-heart-whisper');
    if (el) {
      el.hidden = false;
      el.textContent = '“' + w.line + '”' + (w.loopLine ? ' ' + w.loopLine : '');
    }
    UI.petFx(w.fx);
    UI.toast('노아가 한 줄 더 들려줬어요');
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
      if (UI.current === 'festival') stopMinigame();
      if (UI.current === 'settings') {
        A.clearPreview();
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
      } else if (UI.current === 'help') {
        closeHelp();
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
    var tb = e.target.closest('[data-tour-go]');
    if (tb && !tb.disabled) {
      A.click();
      UI.tourMode = true;
      UI.tourId = tb.getAttribute('data-tour-go');
      go('festival');
      return;
    }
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

  /* ---------- v0.8.0: 일정 예상 · 4주 계획 시트 · v0.8.2 한 달 계획 · 한 번에 실행 ---------- */
  document.getElementById('btn-plan-sheet').addEventListener('click', function () {
    if (!state) return;
    A.click();
    UI.planOpen(state);
  });
  /* v0.9.2 — 일정 화면 상단 「한 달 계획」 바로가기 (카드를 고르지 않아도 바로 열기) */
  var schedPlanBtn = document.getElementById('btn-sched-plan');
  if (schedPlanBtn) schedPlanBtn.addEventListener('click', function () {
    if (!state) return;
    A.click(); UI.vibrate(6);
    UI.planOpen(state);
  });
  /* v0.9.14 — ✨ 추천 일정: 빈 칸에만 추천 활동을 채운다 (자동 실행 없음) */
  function recommendPlanNow(openSheet) {
    if (!state) return null;
    var r = UI.planRecommend(state);
    if (r && r.ok && r.addedCount) {
      A.gain(); UI.vibrate(8); save();
      if (openSheet) UI.planOpen(state);
      UI.toast('추천 일정 ' + r.addedCount + '칸을 채웠어요 · 마음대로 바꿔도 돼요');
    } else if (r && r.ok && r.full) {
      A.fail();
      UI.toast('빈 칸이 없어요 — ' + r.slots + '주가 이미 다 채워져 있어요');
    } else if (r && r.ok && r.empty) {
      A.fail();
      UI.toast(r.reason || '3년이 끝나 더 채울 칸이 없어요');
    } else {
      A.fail();
      UI.toast((r && r.reason) || '추천하지 못했어요');
    }
    return r;
  }
  var schedRecBtn = document.getElementById('btn-sched-rec');
  if (schedRecBtn) schedRecBtn.addEventListener('click', function () {
    if (!state) return;
    A.click();
    recommendPlanNow(true);
  });
  document.getElementById('btn-plan-add').addEventListener('click', function () {
    if (!state) return;
    var r = UI.planAdd(state, UI.selAction);
    if (!r || !r.ok) { A.fail(); UI.toast((r && r.reason) || '먼저 일정 카드를 골라 주세요'); return; }
    A.gain();
    save();
    UI.toast('한 달 계획에 담았어요 · ' + r.plan.length + ' / ' + D.BALANCE.weeksPerMonth + '주');
    UI.planOpen(state);
  });
  document.getElementById('plan-sheet').addEventListener('input', function (e) {
    if (e.target && e.target.id === 'plan-preset-name') UI.planPresetName = e.target.value;
  });
  document.getElementById('plan-sheet').addEventListener('click', function (e) {
    if (!state) return;
    if (e.target.closest('[data-plan-close]')) { A.click(); UI.planClose(); return; }
    /* v0.9.1 — 계획 보관함: 프리셋 저장·불러오기·삭제, 지난 계획 불러오기 */
    if (e.target.closest('#btn-plan-preset-save')) {
      var nameInput = document.getElementById('plan-preset-name');
      var sr = UI.planSavePreset(state, nameInput ? nameInput.value : '');
      if (sr && sr.ok) {
        A.gain();
        UI.toast(sr.replaced ? '프리셋 「' + sr.preset.name + '」을(를) 새 계획으로 바꿨어요' : '프리셋 「' + sr.preset.name + '」으로 저장했어요');
      } else { A.fail(); UI.toast((sr && sr.reason) || '저장하지 못했어요'); }
      save();
      return;
    }
    var pld = e.target.closest('[data-preset-load]');
    if (pld) {
      var lr = UI.planLoadPreset(state, parseInt(pld.getAttribute('data-preset-load'), 10));
      if (lr && lr.ok) {
        A.gain();
        UI.toast(lr.actions.length ? '프리셋을 불러왔어요 · ' + lr.actions.length + ' / ' + D.BALANCE.weeksPerMonth + '주' : '지금 조건에 맞는 칸이 없어 비워 두었어요');
      } else { A.fail(); UI.toast((lr && lr.reason) || '불러오지 못했어요'); }
      save();
      return;
    }
    var pdl = e.target.closest('[data-preset-del]');
    if (pdl) {
      var dr = UI.planDeletePreset(state, parseInt(pdl.getAttribute('data-preset-del'), 10));
      if (dr && dr.ok) { A.click(); UI.toast('프리셋 「' + dr.removed.name + '」을(를) 지웠어요'); }
      else { A.fail(); UI.toast((dr && dr.reason) || '지우지 못했어요'); }
      save();
      return;
    }
    if (e.target.closest('#btn-plan-load-last')) {
      var lastR = UI.planLoadLast(state);
      if (lastR && lastR.ok) {
        A.gain();
        UI.toast(lastR.actions.length ? '지난 계획을 불러왔어요 · ' + lastR.actions.length + ' / ' + D.BALANCE.weeksPerMonth + '주' : '지금 조건에 맞는 칸이 없어 비워 두었어요');
      } else { A.fail(); UI.toast((lastR && lastR.reason) || '불러오지 못했어요'); }
      save();
      return;
    }
    var rm = e.target.closest('[data-plan-remove]');
    if (rm) { A.click(); UI.planRemove(state, parseInt(rm.getAttribute('data-plan-remove'), 10) || 0); save(); return; }
    /* v0.9.14 — ✨ 추천 일정 (비우기 옆) */
    if (e.target.closest('#btn-plan-rec')) {
      A.click();
      recommendPlanNow(false);
      return;
    }
    if (e.target.closest('#btn-plan-fill')) { A.click(); UI.planFill(state); save(); return; }
    if (e.target.closest('#btn-plan-clear')) { A.click(); UI.planClear(state); save(); return; }
    if (e.target.closest('[data-plan-pick-close]')) { A.click(); UI.planSlotClose(state); return; }
    var kd = e.target.closest('[data-plan-kind]');
    if (kd) { A.click(); UI.planKind(state, kd.getAttribute('data-plan-kind')); return; }
    var pk = e.target.closest('[data-plan-pick]');
    if (pk && !pk.disabled) {
      var pid = pk.getAttribute('data-plan-pick');
      var pr = UI.planSet(state, UI.planSlot, pid);
      if (pr && pr.ok) {
        A.gain();
        save();
        UI.toast((pr.slot + 1) + '주차에 ' + ((D.ACTION_MAP[pid] && (D.ACTION_MAP[pid].short || D.ACTION_MAP[pid].name)) || '일정') + '을(를) 넣었어요');
      } else { A.fail(); UI.toast((pr && pr.reason) || '넣을 수 없어요'); }
      return;
    }
    var sl = e.target.closest('[data-plan-slot]');
    if (sl) { A.click(); UI.planSlotOpen(state, parseInt(sl.getAttribute('data-plan-slot'), 10) || 0); return; }
  });

  /* v0.8.2 — 한 달(4주) 한 번에 실행 */
  var lastMonthRun = null;
  function monthRunInfo() {
    if (!lastMonthRun) return null;
    return {
      executed: lastMonthRun.executed, stopped: lastMonthRun.stopped, stopIndex: lastMonthRun.stopIndex,
      stopReason: lastMonthRun.stopReason, stopText: lastMonthRun.stopText,
      remaining: (lastMonthRun.remaining || []).slice(), ran: lastMonthRun.ran,
      totals: lastMonthRun.totals, after: lastMonthRun.after,
      pendingEvent: pendingEvent ? { id: pendingEvent.ev.id, title: pendingEvent.ev.title } : null,
      pendingWeekend: lastMonthRun.pendingWeekend ? lastMonthRun.pendingWeekend.id : null,
      pendingMonth: pending.month ? { month: pending.month.month, grade: pending.month.grade } : null,
      pendingEnding: !!pending.ending, ending: !!lastMonthRun.ending,
      week: state ? state.week : null, plan: (UI.plan || []).slice()
    };
  }
  function runPlanNow(opts) {
    opts = opts || {};
    if (!state) return null;
    if (Array.isArray(opts.ids)) UI.plan = opts.ids.slice(0, D.BALANCE.weeksPerMonth);
    if (!UI.plan || !G.planFilledCount(UI.plan)) return { ok: false, reason: '계획이 비어 있어요.' };
    var out = G.runPlan(state, UI.plan, {
      rng: (typeof opts.rng === 'function') ? opts.rng : undefined,
      eventChance: (opts.eventChance != null) ? opts.eventChance : (eventChanceOverride != null ? eventChanceOverride : undefined),
      weekendChance: (opts.weekendChance != null) ? opts.weekendChance : (weekendChanceOverride != null ? weekendChanceOverride : undefined)
    });
    if (!out || !out.ok) { A.fail(); UI.toast((out && out.reason) || '실행할 수 없어요.'); return out; }
    lastMonthRun = out;
    UI.plan = out.remaining.slice();
    G.setMonthPlan(state, UI.plan);
    UI.planSlot = null;
    pending.month = out.month || null;
    pending.ending = out.ending || null;
    pendingEvent = out.pendingEvent ? { kind: 'story', ev: out.pendingEvent, res: out.lastRes } : null;
    if (out.lastSnap) turnSnap = out.lastSnap;
    save();
    UI.renderMonthRun(out, state);
    var next = document.getElementById('btn-run-next');
    var planBtn = document.getElementById('btn-run-plan');
    if (next) {
      if (pendingEvent) next.textContent = '마을 이야기 보기';
      else if (pending.month) next.textContent = '이번 달 결산 보기';
      else if (pending.ending) next.textContent = '졸업 화면으로';
      else if (out.stopped === 'empty' && UI.plan.length) next.textContent = '일정 화면으로';
      else if (!out.ran.length && UI.plan.length) next.textContent = '일정 화면으로';
      else next.textContent = '홈으로';
    }
    if (planBtn) {
      var hasRemain = UI.plan.length > 0;
      planBtn.hidden = !hasRemain || !!pendingEvent;
      planBtn.textContent = '남은 계획 보기 · ' + UI.plan.length + '주';
    }
    UI.show('monthrun');
    /* v0.9.0 — 한 달 4주 일괄 실행·월말 결산 업적 */
    checkAch();
    return out;
  }
  function monthRunAdvance() {
    if (!state) return;
    if (pendingEvent) {
      UI.renderEvent(pendingEvent.ev, 'event');
      UI.show('event');
      return;
    }
    if (pending.month) { UI.renderSettle(pending.month, state); UI.show('settle'); return; }
    if (pending.ending) { go('endingsel'); return; }
    if (lastMonthRun && (!lastMonthRun.ran.length || lastMonthRun.stopped === 'empty') && (UI.plan || []).length) {
      go('schedule');
      UI.planOpen(state);
      return;
    }
    UI.selAction = null;
    UI.show('main');
    UI.renderHome(state);
  }
  var planRunBtn = document.getElementById('btn-plan-run');
  if (planRunBtn) {
    planRunBtn.addEventListener('click', function () {
      if (!state) return;
      var out = runPlanNow({});
      if (out && out.ok) { A.gain(); UI.vibrate(20); }
    });
  }
  var runNextBtn = document.getElementById('btn-run-next');
  if (runNextBtn) runNextBtn.addEventListener('click', function () { A.click(); monthRunAdvance(); });
  var runBackBtn = document.getElementById('btn-run-back');
  if (runBackBtn) runBackBtn.addEventListener('click', function () { A.click(); monthRunAdvance(); });
  var runPlanBtn2 = document.getElementById('btn-run-plan');
  if (runPlanBtn2) {
    runPlanBtn2.addEventListener('click', function () {
      A.click();
      if (!state) return;
      go('schedule');
      UI.planOpen(state);
    });
  }


  /* ---------- v0.3: 한 주 실행 뒤 랜덤 이벤트 → 결과 ---------- */
  var turnSnap = null;
  var pendingEvent = null;
  var eventChanceOverride = null;   // 테스트/디버그용 (null이면 기본 확률)
  var weekendChanceOverride = null; // v0.8.1 테스트/디버그용 (null이면 기본 확률)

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
    /* v0.8.1 — 주말 이벤트: 그 주에 마을 이벤트가 없었을 때만, 홈 카드로 열린다 (결과 화면 흐름은 그대로) */
    if (!opts.noWeekend && !res.ending && state && state.week <= 48 * D.BALANCE.totalYears) {
      var wch = (opts.weekendChance != null) ? opts.weekendChance
        : (weekendChanceOverride != null ? weekendChanceOverride : undefined);
      var wev = G.rollWeekendEvent(state, Math.random, wch);
      if (wev) {
        state.flags.weekendPending = { id: wev.id, week: res.week || state.week };
        state.flags.weekendResult = null;
        save();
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
    UI.planSync(state);
    save();
    if (res.goldDelta > 0) A.coin(); else if (res.success) A.gain(); else A.fail();
    UI.vibrate(res.success ? 18 : 8);
    pending.month = res.month || null;
    pending.ending = res.ending || null;
    checkAch();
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
      if (pendingEvent.ev && pendingEvent.ev.at === 90) {
        addAlbum({
          id: 'npc:' + pendingEvent.npcId + ':90', kind: 'npc',
          title: r.npc.name + '와의 마지막 이야기',
          text: r.result || '', img: r.npc.img
        });
      }
    } else {
      r.finalLabel = '계속';
    }
    UI.renderEventOutcome(r);
    save();
    checkAch();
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

  /* ---------- v0.7.0: 미니 던전 ---------- */
  function dungeonAlbum(res) {
    if (!res) return;
    if (res.deepCleared) {
      if (!res.deepFirst) return;
      addAlbum({
        id: 'dungeon:deep:clear', kind: 'dungeon', title: '심층 정복 · 숨겨진 보물고와 고대 수호자',
        text: '제단 아래 숨겨진 보물고를 지나 고대 수호자까지 넘었어요. 별의 파편이 노아의 손안에서 작게 빛났습니다.',
        img: D.DUNGEON.altar
      });
      return;
    }
    if (!res.cleared) return;
    addAlbum({
      id: 'dungeon:clear', kind: 'dungeon', title: '유적 정복 · 잊혀진 지하 유적',
      text: '세 층을 지나 봉인된 제단의 수호 골렘을 이겼어요. 노아가 돌계단을 올라오며 웃었습니다.',
      img: D.DUNGEON.altar
    });
  }

  document.getElementById('region-dungeon').addEventListener('click', function (e) {
    if (!e.target.closest('[data-dg-open]')) return;
    A.click();
    go('dungeon');
  });

  document.getElementById('btn-dg-main').addEventListener('click', function () {
    var st = G.dungeonStatus(state);
    if (st.weekDone || !st.unlocked) { A.fail(); UI.toast(st.weekDone ? '이번 주에는 이미 다녀왔어요' : st.need + '이(가) 필요해요'); return; }
    var res = G.dungeonStart(state);
    if (!res.ok) { A.fail(); UI.toast(res.reason); return; }
    A.gain(); UI.vibrate(20);
    save();
    UI.renderDungeon(state);
    checkAch();
    UI.toast('돌계단을 내려갔어요 · 입장료 ' + res.entry.gold + ' G');
  });

  document.getElementById('dg-scene').addEventListener('click', function (e) {
    var b = e.target.closest('[data-dg-act]');
    if (!b) return;
    var res = G.dungeonAct(state, b.getAttribute('data-dg-act'));
    if (!res.ok) { A.fail(); UI.toast(res.reason); return; }
    save();
    if (res.defeated) { A.fail(); UI.vibrate(40); UI.toast('노아의 기운이 다했어요 · 유적에서 나왔어요'); }
    else if (res.deepCleared) {
      A.gain(); UI.vibrate(34);
      dungeonAlbum(res);
      UI.toast(res.deepFirst ? '심층 첫 정복! 「별의 파편」을 얻었어요' : '심층 정복! 보상이 가방에 들어왔어요');
    } else if (res.gate) {
      A.gain(); UI.vibrate(16);
      UI.toast('제단 뒤로 심층의 계단이 열렸어요 · 내려갈까요?');
    } else if (res.deep) {
      A.click(); UI.vibrate(14);
      UI.toast('심층 4층에 들어섰어요 · 기운을 조심하세요');
    } else if (res.cleared) {
      A.gain(); UI.vibrate(30);
      dungeonAlbum(res);
      UI.toast('유적 정복! 보상이 가방에 들어왔어요');
    } else if ((res.events || []).some(function (x) { return x.kind === 'gold'; })) A.coin();
    else A.click();
    UI.renderDungeon(state);
    save();
    checkAch();
  });

  document.getElementById('btn-dg-leave').addEventListener('click', function () {
    A.click();
    var r = G.dungeonLeave(state);
    if (r && r.cleared) { dungeonAlbum({ cleared: true }); UI.toast('제단을 넘은 기록을 남겼어요 · 클리어 1회'); }
    save();
    checkAch();
    var back = UI.region || D.DUNGEON.region;
    UI.region = back;
    go('region');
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
    if (fg) { A.click(); UI.tourMode = false; UI.fest = fg.getAttribute('data-fest-go'); go('festival'); }
  });
  /* v0.9.20 — 「다가오는 일정」 줄을 누르면 관련 화면으로 이동 (축제·생일 → 그 지역 · 대회 → 대회 정보 · 노아 생일 → 홈)
     v0.9.21 — 이번 주 축제 줄은 축제 화면(go='festival')으로 바로 · 「지난 일정」 접기/펼치기 · 지난 일정 줄 이동(data-past-go)
     v0.9.22 — 「지난 일정」 연차 칩(data-past-pick-year) 누르면 그 연차로 전환(UI.pickPastYear)
     v0.9.23 — 「지난 일정」 참가 여부 필터 칩(data-past-pick-filter) 누르면 그 필터로 전환(UI.pickPastFilter)
     v0.9.24 — 「3년 회고」 접기/펼치기(data-recap-toggle → UI.toggleRecap)
     v0.9.25 — 「3년 회고」 연차 카드의 「이 해 지난 일정 보기」(data-recap-go-past → UI.goPastYear)
     v0.9.26 — 「3년 회고」 연차 배지 버튼(data-recap-badge-go → UI.goRecapBadge: 그 해 · 참가 완료/미참가/전체 필터로 이동)
     v0.9.27 — 「지난 일정」 종류 필터 칩(data-past-pick-kind → UI.pickPastKind)
     v0.9.32 — 「지난 일정」 축제 · 대회 줄(data-past-detail-go → UI.openPastDetail)은 읽기 전용 상세를 열고,
       생일 줄만 예전처럼 data-past-go로 관련 화면으로 간다. 이동 처리는 goEventTarget으로 모은다
     v0.9.37 — 상세 없이 바로 가는 「다가오는 일정」 줄 · 「지난 일정」 생일 줄도 누르는 순간 UI.markMapReturnDirect로
       「마지막으로 본 일정」 복귀 표시를 남긴다(지도로 돌아오면 막대 · 줄 강조 · 스크롤 · 포커스 · 필터 스냅숏 복원) */
  function goEventTarget(dest, target) {
    if (dest === 'region' && D.REGION_MAP[target]) {
      A.click(); UI.vibrate(8);
      openRegion(target);
    } else if (dest === 'festival') {
      A.click(); UI.vibrate(8);
      UI.tourMode = false;
      UI.fest = target;
      go('festival');
    } else if (dest === 'tournament') {
      A.click(); UI.vibrate(8);
      UI.tourMode = true;
      UI.tourId = target;
      go('festival');
    } else if (dest === 'main') {
      A.click(); UI.vibrate(8);
      go('main');
    }
  }
  document.getElementById('screen-map').addEventListener('click', function (e) {
    if (!state) return;
    /* v0.9.35 — 「마지막으로 본 일정」 막대의 「그 줄로 가기」 · 「✕」
       v0.9.36 — 이름 칸 「상세 다시 보기」(data-map-return-detail) → UI.reopenMapReturn */
    var mrd = e.target.closest('[data-map-return-detail]');
    if (mrd) {
      A.click(); UI.vibrate(6);
      UI.reopenMapReturn(state);
      return;
    }
    var mrg = e.target.closest('[data-map-return-go]');
    if (mrg) {
      A.click(); UI.vibrate(6);
      UI.goMapReturn(state);
      return;
    }
    var mrc = e.target.closest('[data-map-return-close]');
    if (mrc) {
      A.click(); UI.vibrate(6);
      UI.clearMapReturn();
      return;
    }
    /* v0.9.33 — 지도 「3년 회고」 연차 카드의 「그 해 지난 일정 보기」 줄(data-recap-detail-go → UI.openRecapDetail)과
       접이 버튼(data-recap-past-toggle → UI.toggleRecapPast) */
    var rpd = e.target.closest('[data-recap-detail-go]');
    if (rpd) {
      A.click(); UI.vibrate(6);
      UI.openRecapDetail(state, rpd.getAttribute('data-recap-detail-year'), rpd.getAttribute('data-recap-detail-go'), rpd.getAttribute('data-recap-detail-id'));
      return;
    }
    var rpt = e.target.closest('[data-recap-past-toggle]');
    if (rpt) {
      A.click(); UI.vibrate(6);
      UI.toggleRecapPast(rpt.getAttribute('data-recap-past-toggle'));
      return;
    }
    var pdb = e.target.closest('[data-past-detail-go]');
    if (pdb) {
      A.click(); UI.vibrate(6);
      UI.openPastDetail(state, pdb.getAttribute('data-past-detail-go'), pdb.getAttribute('data-past-detail-id'));
      return;
    }
    var rb = e.target.closest('[data-recap-badge-go]');
    if (rb) {
      A.click(); UI.vibrate(6);
      var rbRes = UI.goRecapBadge(state, rb.getAttribute('data-recap-badge-year'), rb.getAttribute('data-recap-badge-go'));
      if (rbRes && rbRes.ok === false && rbRes.reason) UI.toast(rbRes.reason);
      return;
    }
    var gp = e.target.closest('[data-recap-go-past]');
    if (gp) {
      A.click(); UI.vibrate(6);
      UI.goPastYear(state, gp.getAttribute('data-recap-go-past'));
      return;
    }
    var py = e.target.closest('[data-past-pick-year]');
    if (py) {
      A.click(); UI.vibrate(6);
      UI.pickPastYear(state, py.getAttribute('data-past-pick-year'));
      return;
    }
    var pk = e.target.closest('[data-past-pick-kind]');
    if (pk) {
      A.click(); UI.vibrate(6);
      UI.pickPastKind(state, pk.getAttribute('data-past-pick-kind'));
      return;
    }
    var pf = e.target.closest('[data-past-pick-filter]');
    if (pf) {
      A.click(); UI.vibrate(6);
      UI.pickPastFilter(state, pf.getAttribute('data-past-pick-filter'));
      return;
    }
    var rc = e.target.closest('[data-recap-toggle]');
    if (rc) {
      A.click(); UI.vibrate(6);
      UI.toggleRecap();
      return;
    }
    var pt = e.target.closest('[data-past-toggle]');
    if (pt) {
      A.click(); UI.vibrate(6);
      UI.togglePast();
      return;
    }
    var ub = e.target.closest('[data-upcoming-go]');
    if (!ub) ub = e.target.closest('[data-past-go]');
    if (!ub) return;
    var dest = ub.getAttribute('data-upcoming-go') || ub.getAttribute('data-past-go');
    var target = ub.getAttribute('data-upcoming-target') || ub.getAttribute('data-past-target');
    UI.markMapReturnDirect(state, ub, dest, target); /* v0.9.37 — 상세 없이 바로 가는 줄도 「마지막으로 본 일정」으로 기억한다 */
    goEventTarget(dest, target);
  });

  $('#region-npc').addEventListener('click', function (e) {
    if (e.target.closest('#npc-talk')) {
      var r = G.npcTalk(state, UI.region ? D.REGION_MAP[UI.region].npc : null);
      if (!r.ok) { A.fail(); UI.toast(r.reason); return; }
      A.gain(); UI.vibrate(12);
      UI.npcLine = UI.npcLine || {};
      UI.npcLine[r.npc.id] = r.line;
      if (r.birthday) birthdayAlbum(r.npc, r.line);
      save();
      UI.renderRegion(state, UI.region);
      checkAch();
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
      if (r.birthday) birthdayAlbum(r.npc, r.line);
      if (!G.giftList(state).length) UI.giftOpen = false;
      save();
      UI.renderRegion(state, UI.region);
      checkAch();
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
    UI.planSync(state);
    save();
    A.coin(); UI.vibrate(18);
    if (res.region && G.worldOf(state).outings === 1) {
      addAlbum({
        id: 'first-outing', kind: 'outing',
        title: '첫 외출 · ' + res.region.name,
        text: (res.meet && res.meet.line) ? res.meet.line : '지는 해를 보며 한참 서 있었어요. 노아의 첫 외출이었어요.',
        img: res.region.img
      });
    }
    pending.month = res.month || null;
    pending.ending = res.ending || null;
    if (res.meet && res.meet.line) {
      UI.npcLine = UI.npcLine || {};
      UI.npcLine[res.meet.npc.id] = res.meet.line;
    }
    checkAch();
    afterTurn(res, { region: UI.region, chance: 0.5 });
  });

  /* ---------- v0.3.1: 축제 미니게임 4종 (봄 타이밍 · 여름 리듬 · 가을 요리 · 겨울 룬) ---------- */
  var fest = { res: null, game: null };

  function perfNow() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
  function clamp01(v) { return Math.max(0, Math.min(1, v)); }
  function setMgStatus(t) { var e = document.getElementById('mg-status'); if (e) e.textContent = t; }
  function setMgScore(t) { var e = document.getElementById('mg-score'); if (e) e.textContent = t; }
  function setMgDots(marks) {
    var e = document.getElementById('mg-dots');
    if (!e) return;
    e.innerHTML = marks.map(function (m) { return '<i class="' + (m || '') + '"></i>'; }).join('');
  }
  function stopMinigame() {
    if (fest.game && fest.game.stop) { try { fest.game.stop(); } catch (err) {} }
    fest.game = null;
  }

  function finishFestival(acc) {
    stopMinigame();
    var res;
    if (UI.tourMode) {
      res = G.participateTournament(state, UI.tourId, acc);
      if (!res.ok) { A.fail(); UI.toast(res.reason); UI.renderTournament(state, UI.tourId); return null; }
      save();
      /* v0.6 — 1위만 앨범에 남긴다 */
      if (res.tournament && res.tournament.rank === 1) {
        var te = res.tournament;
        addAlbum({
          id: 'tour:' + te.t.id + ':1', kind: 'tournament',
          title: te.t.name + ' 우승', text: te.winLine || '전국 대회에서 1위를 차지했어요.', img: te.t.img
        });
      }
      fest.res = res;
      pending.month = res.month || null;
      pending.ending = res.ending || null;
      UI.renderTourResult(state, res);
    } else {
      res = G.participateFestival(state, UI.fest, acc);
      if (!res.ok) { A.fail(); UI.toast(res.reason); UI.renderFestival(state, UI.fest); return null; }
      save();
      if (res.festival && (res.festival.rank === 'S' || res.festival.rank === 'A')) {
        var fe = res.festival;
        var yr = G.dateOf(res.week || state.week).year;
        addAlbum({
          id: 'fest:' + fe.f.id + ':' + fe.rank + ':' + yr, kind: 'festival',
          title: fe.f.name + ' ' + fe.rank + ' 등급',
          text: fe.rank === 'S' ? '심사위원들이 모두 일어났어요. 노아의 이름이 오래 남았어요.'
            : '사람들이 노아의 이름을 외쳤어요. ' + fe.statName + ' ' + fe.statValue + '점의 무대였어요.',
          img: fe.f.img
        });
      }
      fest.res = res;
      pending.month = res.month || null;
      pending.ending = res.ending || null;
      UI.renderFestResult(state, res);
    }
    var rEl = document.getElementById('fest-result');
    if (rEl && rEl.scrollIntoView) { try { rEl.scrollIntoView({ block: 'center' }); } catch (e) {} }
    checkAch();
    A.gain(); UI.vibrate(20);
    return res;
  }

  /* 1) 봄꽃 축제 — 꽃잎 타이밍 (3회, 회를 거듭할수록 구간이 좁아진다) */
  function mgTiming(f, stage) {
    var tapName = (f && f.mgTapName) || '꽃잎';
    var tapHint = (f && f.mgTapHint) || '꽃잎이 가운데에 왔을 때 누르세요!';
    var tapDone = (f && f.mgTapDone) || '꽃잎 세 장을 모두 맞췄어요!';
    var tapPerfect = (f && f.mgTapPerfect) || '완벽해요! 꽃잎이 반짝!';
    var total = 3, round = 0, pos = 0, dir = 1, accs = [];
    var stopped = false, finishing = false, raf = 0, last = perfNow();
    var timers = [];
    function later(fn, ms) { var id = setTimeout(function () { if (!stopped) fn(); }, ms); timers.push(id); return id; }
    stage.innerHTML = '<div class="timing">' +
      '<div class="timing__track"><i class="timing__zone" id="timing-zone"></i><i class="timing__marker" id="timing-marker"></i></div>' +
      '<p class="mg-feedback" id="timing-feedback">' + tapHint + '</p>' +
      '<button class="btn btn--primary btn--block" id="btn-fest-tap" type="button">지금!</button>' +
      '</div>';
    var marker = stage.querySelector('#timing-marker');
    var zone = stage.querySelector('#timing-zone');
    var fb = stage.querySelector('#timing-feedback');
    var tapBtn = stage.querySelector('#btn-fest-tap');
    function zoneW() { return 36 - round * 6; }
    function layoutZone() { var w = zoneW(); zone.style.left = (50 - w / 2) + '%'; zone.style.width = w + '%'; }
    function pips() {
      var marks = accs.map(function (a) { return a >= 0.75 ? 'perfect' : (a >= 0.4 ? 'hit' : 'miss'); });
      while (marks.length < total) marks.push('');
      setMgDots(marks);
    }
    function loop(t) {
      if (stopped || finishing) return;
      var dt = Math.min(60, t - last); last = t;
      pos += dir * (dt / 11.5);
      if (pos >= 100) { pos = 100; dir = -1; }
      if (pos <= 0) { pos = 0; dir = 1; }
      marker.style.left = pos + '%';
      raf = requestAnimationFrame(loop);
    }
    function complete() {
      if (stopped || finishing) return;
      finishing = true;
      cancelAnimationFrame(raf);
      var avg = accs.reduce(function (s, v) { return s + v; }, 0) / total;
      setMgScore(Math.round(avg * 100) + '점');
      setMgStatus('꽃잎 ' + total + ' / ' + total + ' 완료!');
      fb.textContent = tapDone;
      later(function () { if (fest.game === ctl) finishFestival(avg); }, 430);
    }
    function tap() {
      if (stopped || finishing) return;
      var a = clamp01(1 - Math.abs(pos - 50) / 50);
      accs.push(a);
      round = accs.length;
      A.note(a >= 0.8 ? 'highdo' : (a >= 0.45 ? 'mi' : 'do'), 0.3);
      if (a >= 0.8) A.perfect();
      UI.vibrate(10);
      fb.textContent = a >= 0.8 ? tapPerfect : (a >= 0.45 ? '좋아요!' : '앗, 조금 빗나갔어요');
      pips();
      setMgScore(Math.round((accs.reduce(function (s, v) { return s + v; }, 0) / total) * 100) + '점');
      if (accs.length >= total) { complete(); return; }
      layoutZone();
      setMgStatus((round + 1) + ' / ' + total + '번째 ' + tapName);
    }
    layoutZone();
    pips();
    setMgStatus('1 / ' + total + '번째 ' + tapName);
    setMgScore('0점');
    tapBtn.addEventListener('click', function () { A.click(); tap(); });
    raf = requestAnimationFrame(loop);
    var ctl = {
      stop: function () { stopped = true; cancelAnimationFrame(raf); timers.forEach(clearTimeout); },
      info: function () { return { kind: 'timing', pos: Math.round(pos), round: round + 1, total: total, accs: accs.slice() }; },
      tap: tap
    };
    return ctl;
  }

  /* 2) 여름 음악회 — 음표 리듬 터치 (3레인 도·미·솔, 내려오는 음표 7개) */
  function mgRhythm(f, stage) {
    var word = (f && f.mgWord) || '음표';
    var doneMsg = (f && f.mgDone) || '공연 완료!';
    var LANES = ['do', 'mi', 'sol'];
    var LABEL = { do: '도', mi: '미', sol: '솔' };
    var SEQ = ['do', 'mi', 'sol', 'mi', 'do', 'sol', 'mi'];
    var BEAT = 640, LEAD = 1600, WIN = 340;
    var start = perfNow();
    var notes = SEQ.map(function (ln, i) {
      return { lane: ln, hitAt: start + LEAD + i * BEAT, hit: false, judged: false, acc: 0, el: null };
    });
    stage.innerHTML = '<div class="rhythm">' +
      '<div class="rhythm__lanes" id="rhythm-lanes">' +
        LANES.map(function (ln) {
          return '<div class="rhythm__lane" data-lane="' + ln + '"><i class="rhythm__line"></i><b class="rhythm__label">' + LABEL[ln] + '</b></div>';
        }).join('') +
      '</div>' +
      '<div class="rhythm__judge" id="rhythm-judge">' + word + '를 기다려요…</div>' +
      '<div class="rhythm__keys" id="rhythm-keys">' +
        LANES.map(function (ln) {
          return '<button class="rhythm__key rhythm__key--' + ln + '" type="button" data-rhythm="' + ln + '" aria-label="' + LABEL[ln] + ' 음 치기"><span>' + LABEL[ln] + '</span><i>♪</i></button>';
        }).join('') +
      '</div>' +
      '</div>';
    var lanesBox = stage.querySelector('#rhythm-lanes');
    var judgeEl = stage.querySelector('#rhythm-judge');
    var keysBox = stage.querySelector('#rhythm-keys');
    var laneEls = {};
    LANES.forEach(function (ln) { laneEls[ln] = lanesBox.querySelector('.rhythm__lane[data-lane="' + ln + '"]'); });
    var laneH = laneEls.do.clientHeight || 176;
    var hitY = laneH - 44;
    notes.forEach(function (n) {
      var el = document.createElement('i');
      el.className = 'rnote rnote--' + n.lane;
      el.textContent = '♪';
      laneEls[n.lane].appendChild(el);
      n.el = el;
    });
    var stopped = false, finishing = false, raf = 0, judgedCount = 0, sumAcc = 0;
    var timers = [];
    function later(fn, ms) { var id = setTimeout(function () { if (!stopped) fn(); }, ms); timers.push(id); return id; }
    function pips() {
      var t = perfNow();
      var marks = notes.map(function (n) {
        if (n.judged) return n.hit ? (n.acc >= 0.75 ? 'perfect' : (n.acc >= 0.4 ? 'hit' : 'miss')) : 'miss';
        return Math.abs(n.hitAt - t) < 180 ? 'now' : '';
      });
      setMgDots(marks);
    }
    function judge(text, cls) {
      if (!judgeEl) return;
      judgeEl.textContent = text;
      judgeEl.className = 'rhythm__judge ' + (cls || '');
    }
    function hud() {
      setMgStatus(judgedCount + ' / ' + notes.length + ' ' + word);
      setMgScore(Math.round((sumAcc / notes.length) * 100) + '점');
      pips();
    }
    function complete() {
      if (stopped || finishing) return;
      finishing = true;
      cancelAnimationFrame(raf);
      var avg = sumAcc / notes.length;
      setMgScore(Math.round(avg * 100) + '점');
      setMgStatus(notes.length + ' / ' + notes.length + ' 연주 완료!');
      judge(doneMsg, 'perfect');
      later(function () { if (fest.game === ctl) finishFestival(avg); }, 460);
    }
    function loop() {
      if (stopped || finishing) return;
      var t = perfNow();
      notes.forEach(function (n) {
        if (n.judged) return;
        var p = (t - (n.hitAt - LEAD)) / LEAD;
        var y = -30 + (hitY + 30) * p;
        n.el.style.transform = 'translate3d(0,' + y.toFixed(1) + 'px,0)';
        if (t > n.hitAt + WIN) {
          n.judged = true; n.hit = false; n.acc = 0; judgedCount++;
          n.el.classList.add('is-miss');
          (function (el) { setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 240); })(n.el);
          judge('MISS', 'miss');
          A.miss();
          hud();
          if (judgedCount >= notes.length) { complete(); }
        }
      });
      if (stopped || finishing) return;
      raf = requestAnimationFrame(loop);
    }
    function press(lane) {
      if (stopped || finishing) return;
      var now = perfNow();
      var best = null, bestDt = 1e9;
      notes.forEach(function (n) {
        if (n.judged || n.lane !== lane) return;
        var dt = now - n.hitAt;
        if (dt > -WIN - 150 && dt <= WIN + 20 && Math.abs(dt) < Math.abs(bestDt)) { best = n; bestDt = dt; }
      });
      var key = keysBox.querySelector('.rhythm__key[data-rhythm="' + lane + '"]');
      if (key) { key.classList.remove('is-down'); void key.offsetWidth; key.classList.add('is-down'); }
      A.note(lane, 0.3);
      UI.vibrate(8);
      if (!best) { judge('아직이에요 — ' + word + '를 기다려요', ''); return; }
      var a = clamp01(1 - Math.abs(bestDt) / WIN);
      best.judged = true; best.hit = true; best.acc = a; judgedCount++; sumAcc += a;
      best.el.classList.add(a >= 0.75 ? 'is-perfect' : 'is-hit');
      (function (el) { setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 200); })(best.el);
      if (a >= 0.75) { judge('PERFECT!', 'perfect'); A.perfect(); }
      else if (a >= 0.4) { judge('GOOD!', 'hit'); A.hit(); }
      else { judge('조금 아쉬워요', 'hit'); A.hit(); }
      hud();
      if (judgedCount >= notes.length) complete();
    }
    keysBox.addEventListener('pointerdown', function (e) {
      var b = e.target.closest ? e.target.closest('[data-rhythm]') : null;
      if (!b) return;
      e.preventDefault();
      press(b.getAttribute('data-rhythm'));
    });
    setMgScore('0점');
    hud();
    judge(word + '를 기다려요…', '');
    raf = requestAnimationFrame(loop);
    var ctl = {
      stop: function () { stopped = true; cancelAnimationFrame(raf); timers.forEach(clearTimeout); },
      info: function () {
        var t = perfNow();
        return {
          kind: 'rhythm', total: notes.length, judged: judgedCount,
          hitCount: notes.filter(function (n) { return n.hit; }).length,
          notes: notes.map(function (n) { return { lane: n.lane, dt: Math.round(n.hitAt - t), judged: n.judged, acc: n.acc }; })
        };
      },
      press: press
    };
    return ctl;
  }

  /* 3) 가을 요리 대회 — 불 조절(중불 유지) + 3단계 재료 손질(썰기·볶기·플레이팅) */
  function mgCook(f, stage) {
    var ZONE = [42, 68], TARGET_MS = 2600, MAX_HEAT_MS = 7000;
    var STEPS = [{ id: 'chop', label: '썰기' }, { id: 'stir', label: '볶기' }, { id: 'plate', label: '플레이팅' }];
    var IDEAL = 850, WIN = 300, ROUND_MAX = 1400;
    stage.innerHTML = '<div class="cook">' +
      '<div class="cook__gauge" id="cook-gauge"><i class="cook__zone"></i><i class="cook__needle" id="cook-needle"></i></div>' +
      '<div class="cook__labels" aria-hidden="true"><span>약불</span><span>중불</span><span>센불</span></div>' +
      '<div class="cook__pan" aria-hidden="true"><i class="cook__flame" id="cook-flame"></i><b class="cook__food">🍲</b><span class="cook__steam"></span></div>' +
      '<p class="cook__hint" id="cook-hint">불을 눌러 중불 구간을 유지하세요</p>' +
      '<div id="cook-heatwrap">' +
        '<button class="btn btn--primary btn--block cook__fire" id="cook-heat" type="button">불 조절 (누르고 있기)</button>' +
      '</div>' +
      '<div class="cook__action" id="cook-action" hidden>' +
        '<div class="cook__bar"><i class="cook__fill" id="cook-fill"></i><i class="cook__ideal"></i></div>' +
        '<p class="cook__cue" id="cook-cue">다음 재료를 기다려요…</p>' +
        '<div class="cook__btns">' +
          STEPS.map(function (s, i) {
            return '<button class="cook__step" type="button" data-cook="' + s.id + '"><b>' + (i + 1) + '</b><span>' + s.label + '</span></button>';
          }).join('') +
        '</div>' +
      '</div>' +
      '</div>';
    var needle = stage.querySelector('#cook-needle');
    var flame = stage.querySelector('#cook-flame');
    var hint = stage.querySelector('#cook-hint');
    var heatWrap = stage.querySelector('#cook-heatwrap');
    var heatBtn = stage.querySelector('#cook-heat');
    var actionBox = stage.querySelector('#cook-action');
    var fill = stage.querySelector('#cook-fill');
    var cue = stage.querySelector('#cook-cue');
    var stepBtns = Array.prototype.slice.call(stage.querySelectorAll('.cook__step'));
    var phase = 'heat', stopped = false, finishing = false, raf = 0, last = perfNow();
    var heat = 18, holding = false, inZoneMs = 0, heatElapsed = 0, heatAcc = 0;
    var round = 0, roundStart = 0, roundOpen = false, roundWaiting = false, stepAccs = [];
    var timers = [];
    function later(fn, ms) { var id = setTimeout(function () { if (!stopped) fn(); }, ms); timers.push(id); return id; }
    function pips() {
      var marks = stepAccs.map(function (a) { return a >= 0.75 ? 'perfect' : (a >= 0.4 ? 'hit' : 'miss'); });
      while (marks.length < STEPS.length) marks.push('');
      setMgDots(marks);
    }
    function updateHeatUi() {
      var p = Math.max(0, Math.min(100, heat));
      needle.style.left = p + '%';
      flame.style.transform = 'scale(' + (0.5 + (p / 100) * 0.95).toFixed(2) + ')';
      flame.style.opacity = (0.3 + (p / 100) * 0.7).toFixed(2);
    }
    function complete() {
      if (stopped || finishing) return;
      finishing = true;
      cancelAnimationFrame(raf);
      var actionAcc = stepAccs.reduce(function (s, v) { return s + v; }, 0) / STEPS.length;
      var acc = clamp01(0.5 * heatAcc + 0.5 * actionAcc);
      setMgScore(Math.round(acc * 100) + '점');
      setMgStatus('요리 완성!');
      hint.textContent = '요리 완성! 심사위원에게 내요.';
      cue.textContent = '완성!';
      stepBtns.forEach(function (b) { b.classList.remove('is-cue'); });
      later(function () { if (fest.game === ctl) finishFestival(acc); }, 430);
    }
    function nextRound() {
      if (stopped || finishing) return;
      round++;
      if (round >= STEPS.length) { complete(); return; }
      beginRound();
    }
    function beginRound() {
      roundOpen = true; roundWaiting = false;
      roundStart = perfNow();
      var s = STEPS[round];
      cue.textContent = '지금 「' + s.label + '」!';
      stepBtns.forEach(function (b) {
        b.classList.toggle('is-cue', b.getAttribute('data-cook') === s.id);
        b.classList.remove('is-ok', 'is-bad');
      });
      fill.style.width = '0%';
      setMgStatus((round + 1) + ' / ' + STEPS.length + ' 단계 · ' + s.label);
      raf = requestAnimationFrame(roundTick);
    }
    function roundTick(t) {
      if (stopped || finishing || phase !== 'action' || roundWaiting) return;
      var dt = t - roundStart;
      fill.style.width = Math.min(100, (dt / ROUND_MAX) * 100) + '%';
      if (dt >= ROUND_MAX) {
        roundOpen = false; roundWaiting = true;
        stepAccs.push(0);
        cue.textContent = '앗, 타이밍을 놓쳤어요!';
        A.miss(); UI.vibrate(16);
        pips();
        later(nextRound, 430);
        return;
      }
      raf = requestAnimationFrame(roundTick);
    }
    function pressStep(id) {
      if (stopped || finishing || phase !== 'action' || !roundOpen || roundWaiting) return;
      var want = STEPS[round].id;
      var t = perfNow() - roundStart;
      roundOpen = false; roundWaiting = true;
      cancelAnimationFrame(raf);
      var btn = null;
      stepBtns.forEach(function (b) { if (b.getAttribute('data-cook') === id) btn = b; });
      var a = 0;
      if (id === want) {
        a = clamp01(1 - Math.abs(t - IDEAL) / WIN);
        if (a >= 0.75) { cue.textContent = '완벽한 손놀림!'; A.perfect(); }
        else if (a >= 0.4) { cue.textContent = '좋아요!'; A.hit(); }
        else { cue.textContent = '조금 늦거나 빨랐어요'; A.hit(); }
        if (btn) btn.classList.add('is-ok');
      } else {
        cue.textContent = '다른 재료였어요! 「' + STEPS[round].label + '」 차례예요';
        A.miss();
        if (btn) btn.classList.add('is-bad');
      }
      UI.vibrate(10);
      stepAccs.push(a);
      pips();
      later(nextRound, 430);
    }
    function startAction() {
      if (stopped || finishing) return;
      phase = 'action';
      heatAcc = clamp01(inZoneMs / TARGET_MS);
      holding = false;
      heatWrap.hidden = true;
      actionBox.hidden = false;
      hint.textContent = '재료를 알맞게 손질할 차례예요!';
      round = 0; stepAccs = [];
      beginRound();
    }
    function heatTick(t) {
      if (stopped || finishing || phase !== 'heat') return;
      var dt = Math.min(60, t - last); last = t;
      heatElapsed += dt;
      heat += (holding ? 54 : -17) * dt / 1000;
      heat = Math.max(0, Math.min(100, heat));
      var inZone = heat >= ZONE[0] && heat <= ZONE[1];
      if (inZone) inZoneMs += dt;
      updateHeatUi();
      var ratio = Math.min(1, inZoneMs / TARGET_MS);
      var sec = (inZoneMs / 1000).toFixed(1) + ' / ' + (TARGET_MS / 1000) + '초';
      if (inZone) hint.textContent = '중불이에요! 이대로 유지하세요 (' + sec + ')';
      else if (heat < ZONE[0]) hint.textContent = '불이 약해요 — 눌러서 키우세요 (' + sec + ')';
      else hint.textContent = '너무 센 불이에요 — 손을 떼세요 (' + sec + ')';
      setMgStatus('중불 유지 ' + Math.round(ratio * 100) + '%');
      setMgScore(Math.round(ratio * 50) + '점');
      if (inZoneMs >= TARGET_MS || heatElapsed >= MAX_HEAT_MS) { startAction(); return; }
      raf = requestAnimationFrame(heatTick);
    }
    function heatDown(e) {
      if (stopped || phase !== 'heat') return;
      holding = true;
      if (e && e.preventDefault) e.preventDefault();
      heatBtn.classList.add('is-on');
      A.sizzle();
    }
    function heatUp() {
      if (!holding) return;
      holding = false;
      heatBtn.classList.remove('is-on');
    }
    heatBtn.addEventListener('pointerdown', heatDown);
    window.addEventListener('pointerup', heatUp);
    window.addEventListener('pointercancel', heatUp);
    heatBtn.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') heatDown(e); });
    heatBtn.addEventListener('keyup', function (e) { if (e.key === ' ' || e.key === 'Enter') heatUp(); });
    stepBtns.forEach(function (b) {
      b.addEventListener('click', function () { pressStep(b.getAttribute('data-cook')); });
    });
    setMgStatus('불 조절 · 중불 유지 0%');
    setMgScore('0점');
    pips();
    updateHeatUi();
    raf = requestAnimationFrame(heatTick);
    var ctl = {
      stop: function () {
        stopped = true; cancelAnimationFrame(raf); timers.forEach(clearTimeout);
        window.removeEventListener('pointerup', heatUp);
        window.removeEventListener('pointercancel', heatUp);
      },
      info: function () {
        var t = perfNow();
        return {
          kind: 'cook', phase: phase, heat: Math.round(heat), inZone: heat >= ZONE[0] && heat <= ZONE[1],
          inZoneMs: Math.round(inZoneMs), targetMs: TARGET_MS, held: holding,
          round: round + 1, total: STEPS.length, idealMs: IDEAL, winMs: WIN, roundMs: roundStart ? Math.round(t - roundStart) : 0,
          step: STEPS[round] ? STEPS[round].id : null, stepAccs: stepAccs.slice()
        };
      },
      pressStep: pressStep
    };
    return ctl;
  }

  /* 4) 겨울 마법 경연 — 룬 기억하기 (4개 룬 순서를 기억해 그대로 누르기) */
  function mgRune(f, stage) {
    var word = (f && f.mgWord) || '룬';
    var showHint = (f && f.mgShow) || '룬이 빛나는 순서를 기억하세요…';
    var showHintEx = (f && f.mgShowEx) || '룬이 빛나는 순서를 기억하세요…';
    var inputHint = (f && f.mgInput) || '빛난 순서대로 룬을 누르세요';
    var perfectMsg = (f && f.mgPerfect) || '완벽한 주문! 마법진이 환하게 빛났어요.';
    var goodMsg = (f && f.mgGood) || '주문이 조금 흔들렸지만 마법은 발동했어요.';
    var missWord = (f && f.mgWord) ? ('앗, 다른 ' + word + '였어요') : '앗, 다른 룬이었어요';
    var SYMBOLS = ['✦', '☾', '❋', '❄'];
    var seq = [];
    for (var i = 0; i < 4; i++) {
      var pick = Math.floor(Math.random() * 4);
      if (i > 0 && pick === seq[i - 1]) pick = (pick + 1 + Math.floor(Math.random() * 3)) % 4;
      seq.push(pick);
    }
    stage.innerHTML = '<div class="rune">' +
      '<div class="rune__grid" id="rune-grid">' +
        SYMBOLS.map(function (s, idx) {
          return '<button class="rune__orb" type="button" data-rune="' + idx + '" aria-label="룬 ' + (idx + 1) + '" disabled><span>' + s + '</span></button>';
        }).join('') +
        '<div class="rune__core" aria-hidden="true"><b id="rune-core-sym">✧</b></div>' +
      '</div>' +
      '<div class="rune__pips" id="rune-pips" aria-hidden="true"><i></i><i></i><i></i><i></i></div>' +
      '<p class="rune__hint" id="rune-hint">' + showHint + '</p>' +
      '</div>';
    var grid = stage.querySelector('#rune-grid');
    var orbs = Array.prototype.slice.call(stage.querySelectorAll('.rune__orb'));
    var hint = stage.querySelector('#rune-hint');
    var coreSym = stage.querySelector('#rune-core-sym');
    var pipEls = Array.prototype.slice.call(stage.querySelectorAll('.rune__pips i'));
    var phase = 'show', inputLen = 0, correct = 0, history = [];
    var stopped = false, finishing = false, timers = [];
    function later(fn, ms) { var id = setTimeout(function () { if (!stopped) fn(); }, ms); timers.push(id); return id; }
    function setPips(marks) { pipEls.forEach(function (p, idx) { p.className = marks[idx] || ''; }); }
    function setLit(idx, on) {
      orbs.forEach(function (o, k) { o.classList.toggle('is-lit', on && k === idx); });
    }
    function showStep(k) {
      if (stopped || finishing) return;
      if (k >= seq.length) { startInput(); return; }
      var idx = seq[k];
      setLit(idx, true);
      coreSym.textContent = SYMBOLS[idx];
      A.rune(idx);
      setMgStatus('기억 · ' + (k + 1) + ' / ' + seq.length);
      hint.textContent = showHintEx + ' (' + (k + 1) + ' / ' + seq.length + ')';
      later(function () {
        setLit(idx, false);
        later(function () { showStep(k + 1); }, 210);
      }, 500);
    }
    function startInput() {
      if (stopped || finishing) return;
      phase = 'input'; inputLen = 0; correct = 0; history = [];
      coreSym.textContent = '✧';
      orbs.forEach(function (o) { o.disabled = false; });
      hint.textContent = inputHint + ' (0 / 4)';
      setMgStatus('입력 0 / ' + seq.length);
      setMgScore('0점');
      setPips([]);
    }
    function complete() {
      if (stopped || finishing) return;
      finishing = true;
      orbs.forEach(function (o) { o.disabled = true; });
      var acc = correct / seq.length;
      setMgScore(Math.round(acc * 100) + '점');
      setMgStatus('마법 발동!');
      hint.textContent = correct === seq.length ? perfectMsg : goodMsg;
      later(function () { if (fest.game === ctl) finishFestival(acc); }, 520);
    }
    function pressRune(idx, btn) {
      if (stopped || finishing || phase !== 'input') return;
      if (inputLen >= seq.length) return;
      var ok = idx === seq[inputLen];
      if (btn) {
        btn.classList.remove('is-ok', 'is-bad');
        void btn.offsetWidth;
        btn.classList.add(ok ? 'is-ok' : 'is-bad');
      }
      A.rune(idx);
      UI.vibrate(10);
      if (ok) { correct++; coreSym.textContent = SYMBOLS[idx]; A.hit(); }
      else A.miss();
      history.push(ok ? 'perfect' : 'miss');
      setPips(history);
      inputLen++;
      setMgStatus('입력 ' + inputLen + ' / ' + seq.length);
      setMgScore(Math.round((correct / seq.length) * 100) + '점');
      hint.textContent = ok ? '맞아요! 계속 이어 가요 (' + correct + ' / 4)' : (missWord + ' (' + correct + ' / 4)');
      if (inputLen >= seq.length) complete();
    }
    grid.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.rune__orb') : null;
      if (!b || b.disabled) return;
      pressRune(parseInt(b.getAttribute('data-rune'), 10), b);
    });
    setMgStatus('기억 0 / ' + seq.length);
    setMgScore('0점');
    setPips([]);
    later(function () { showStep(0); }, 500);
    var ctl = {
      stop: function () { stopped = true; timers.forEach(clearTimeout); },
      info: function () { return { kind: 'rune', phase: phase, seq: seq.slice(), inputLen: inputLen, correct: correct, total: seq.length }; },
      press: function (idx) { pressRune(idx, orbs[idx]); }
    };
    return ctl;
  }

  function startMinigame(festOrId) {
    stopMinigame();
    var f = (festOrId && typeof festOrId === 'object') ? festOrId : null;
    if (!f) {
      D.FESTIVALS.forEach(function (x) { if (x.id === festOrId) f = x; });
      if (!f) D.TOURNAMENTS.forEach(function (x) { if (x.id === festOrId) f = x; });
    }
    if (!f) return null;
    document.getElementById('fest-game').hidden = false;
    document.getElementById('fest-result').hidden = true;
    var btn = document.getElementById('btn-fest-start');
    btn.disabled = true;
    btn.textContent = '미니게임 진행 중…';
    var stage = document.getElementById('mg-stage');
    stage.innerHTML = '';
    var mgt = document.getElementById('mg-title');
    if (mgt) mgt.textContent = f.mgName || '축제 미니게임';
    var mgh = document.getElementById('mg-how');
    if (mgh) mgh.textContent = f.mgHow || '';
    setMgScore('0점');
    var builder = f.mg === 'rhythm' ? mgRhythm : f.mg === 'cook' ? mgCook : f.mg === 'rune' ? mgRune : mgTiming;
    fest.game = builder(f, stage);
    var gameEl = document.getElementById('fest-game');
    if (gameEl && gameEl.scrollIntoView) { try { gameEl.scrollIntoView({ block: 'start' }); } catch (e) {} }
    return fest.game;
  }

  document.getElementById('home-fest').addEventListener('click', function () {
    if (!state) return;
    var due = G.festivalDue(state);
    if (!due) return;
    A.click();
    UI.tourMode = false;
    UI.fest = due.id;
    go('festival');
  });
  document.getElementById('home-tour').addEventListener('click', function () {
    if (!state) return;
    var due = G.tournamentDue(state);
    if (!due) return;
    A.click();
    UI.tourMode = true;
    UI.tourId = due.id;
    go('festival');
  });
  $('#btn-fest-start').addEventListener('click', function () {
    if (fest.res) {
      A.click();
      fest.res = null;
      if (pending.month) { UI.renderSettle(pending.month, state); UI.show('settle'); return; }
      if (pending.ending) { go('endingsel'); return; }
      UI.show('main'); UI.renderHome(state);
      return;
    }
    if (!state) return;
    if (UI.tourMode) {
      var t = G.tournamentById(UI.tourId);
      if (!t) return;
      var ts = G.tournamentStatus(state, t);
      if (ts.done || !ts.active || !ts.unlocked || state.gold < ts.cost) return;
      A.open();
      startMinigame(t);
      return;
    }
    var f = null;
    D.FESTIVALS.forEach(function (x) { if (x.id === UI.fest) f = x; });
    if (!f) return;
    var st = G.festivalStatus(state, f);
    if (st.done || !st.active || state.gold < st.cost) return;
    A.open();
    startMinigame(UI.fest);
  });

  $('#btn-next-week').addEventListener('click', function () {
    A.click();
    if (pending.month) {
      UI.renderSettle(pending.month, state);
      UI.show('settle');
      return;
    }
    if (pending.ending) { go('endingsel'); return; }
    UI.selAction = null;
    UI.show('main');
    UI.renderHome(state);
  });

  $('#btn-settle-next').addEventListener('click', function () {
    A.click();
    if (pending.ending) { go('endingsel'); return; }
    UI.show('main');
    UI.renderHome(state);
    UI.toast('새로운 달이 시작됐어요.');
  });

  function showEnding(ending) {
    A.ending();
    sceneAudio('ending');          // v0.5.2 — 졸업의 노래 + 밝아지는 오버레이
    UI.endingRecapOpen = false;    // v0.9.26 — 결말 화면에 들어올 때마다 「연차별 요약 보기」는 접힌 상태로
    UI.renderEnding(ending, state);
    UI.show('ending');
    save();
  }

  /* ---------- v0.4 꾸미기 · 도감 · 결말 선택 ---------- */
  document.getElementById('dress-seg').addEventListener('click', function (e) {
    var b = e.target.closest('[data-dress-tab]');
    if (!b || !state) return;
    var tab = b.getAttribute('data-dress-tab');
    if (!tab) return;
    A.click();
    if (tab === UI.dressTab) return;
    UI.dressTab = tab;
    /* v0.9.15 — 탭을 바꾸면 검색어·필터를 초기화한다 (탭마다 항목·필터 의미가 달라 빈 목록에 갇히지 않게) */
    UI.resetDressPick();
    UI.renderDress(state);
  });

  /* v0.9.15 — 꾸미기 검색·보유 필터: 실시간 검색 · 지우기(×) · Esc로 지우기 · 필터 칩 */
  function setDressQuery(q, syncInput) {
    UI.dressQuery = (q == null ? '' : String(q)).slice(0, 30);
    if (syncInput) UI.syncDressSearchInput();
    if (state && UI.current === 'dress') UI.renderDressList(state);
    return UI.dressQuery;
  }
  var dressSearchEl = document.getElementById('dress-search');
  if (dressSearchEl) {
    dressSearchEl.addEventListener('input', function () {
      if (!state) return;
      UI.dressQuery = dressSearchEl.value;
      UI.renderDressList(state);
    });
    dressSearchEl.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && dressSearchEl.value) {
        e.preventDefault(); e.stopPropagation();
        A.click(); setDressQuery('', true);
      } else if (e.key === 'Enter') {
        e.preventDefault(); dressSearchEl.blur();
      }
    });
  }
  var dressSearchClear = document.getElementById('dress-search-clear');
  if (dressSearchClear) dressSearchClear.addEventListener('click', function () {
    if (!state) return;
    A.click(); UI.vibrate(6);
    setDressQuery('', true);
    if (dressSearchEl && dressSearchEl.focus) { try { dressSearchEl.focus({ preventScroll: true }); } catch (err) {} }
  });
  var dressFiltersEl = document.getElementById('dress-filters');
  if (dressFiltersEl) dressFiltersEl.addEventListener('click', function (e) {
    if (!state) return;
    var b = e.target.closest('[data-dress-filter]');
    if (!b) return;
    var f = b.getAttribute('data-dress-filter');
    UI.dressFilter = (f === 'owned' || f === 'unowned') ? f : 'all';
    A.click(); UI.vibrate(6);
    UI.renderDressList(state);
  });

  document.getElementById('dress-list').addEventListener('click', function (e) {
    if (!state) return;
    var tg = e.target.closest('[data-desc-toggle]');
    if (tg) {
      var card = tg.closest('.dress-card');
      if (!card) return;
      var open = card.classList.toggle('is-open');
      tg.textContent = open ? '접기' : '더보기';
      tg.setAttribute('aria-expanded', open ? 'true' : 'false');
      A.click();
      UI.syncMore(document.getElementById('dress-list'));
      return;
    }
    var eq = e.target.closest('[data-equip-outfit]');
    if (eq && !eq.disabled) {
      var r = G.equipOutfit(state, eq.getAttribute('data-equip-outfit'));
      if (!r.ok) { A.fail(); UI.toast(r.reason); return; }
      A.gain(); UI.vibrate(14);
      save(); UI.renderDress(state);
      UI.toast(r.outfit.name + '을(를) 입었어요 · 홈 화면에 바로 보여요');
      return;
    }
    var ac = e.target.closest('[data-equip-acc]');
    if (ac && !ac.disabled) {
      var id = ac.getAttribute('data-equip-acc');
      var r2 = G.equipAcc(state, id || null);
      if (!r2.ok) { A.fail(); UI.toast(r2.reason); return; }
      A.click(); UI.vibrate(12);
      save(); UI.renderDress(state);
      UI.toast(r2.acc ? r2.acc.name + '을(를) 찼어요' : '액세서리를 뺐어요');
      return;
    }
    var pf = e.target.closest('[data-place]');
    if (pf && !pf.disabled) {
      var r3 = G.placeFurniture(state, pf.getAttribute('data-place'));
      if (!r3.ok) { A.fail(); UI.toast(r3.reason); return; }
      A.gain(); UI.vibrate(12);
      save(); UI.renderDress(state);
      checkAch();
      UI.toast(r3.item.name + (r3.placed ? '을(를) 방에 놓았어요' : '을(를) 방에서 뺐어요'));
    }
  });

  /* ---------- v0.9.8 꾸미기 프리셋 (내 코디 · 내 방 가구) ---------- */
  var dressPresetsEl = document.getElementById('dress-presets');
  if (dressPresetsEl) {
    dressPresetsEl.addEventListener('input', function (e) {
      if (!e.target) return;
      if (e.target.id === 'outfit-preset-name') UI.outfitPresetName = e.target.value;
      else if (e.target.id === 'room-preset-name') UI.roomPresetName = e.target.value;
    });
    dressPresetsEl.addEventListener('click', function (e) {
      if (!state) return;
      if (e.target.closest('#btn-outfit-preset-save')) {
        var nameInput = document.getElementById('outfit-preset-name');
        var or = G.saveOutfitPreset(state, nameInput ? nameInput.value : '');
        if (!or.ok) { A.fail(); UI.toast(or.reason || '저장하지 못했어요.'); return; }
        A.gain(); UI.vibrate(12);
        UI.outfitPresetName = '';
        save(); UI.renderDress(state);
        UI.toast(or.replaced
          ? '「' + or.preset.name + '」 코디를 지금 차림으로 바꿔 저장했어요'
          : '「' + or.preset.name + '」 코디로 저장했어요');
        return;
      }
      if (e.target.closest('#btn-room-preset-save')) {
        var rnInput = document.getElementById('room-preset-name');
        var rr = G.saveRoomPreset(state, rnInput ? rnInput.value : '');
        if (!rr.ok) { A.fail(); UI.toast(rr.reason || '저장하지 못했어요.'); return; }
        A.gain(); UI.vibrate(12);
        UI.roomPresetName = '';
        save(); UI.renderDress(state);
        UI.toast(rr.replaced
          ? '「' + rr.preset.name + '」 방을 지금 배치로 바꿔 저장했어요'
          : '「' + rr.preset.name + '」 방으로 저장했어요');
        return;
      }
      var oa = e.target.closest('[data-outfit-preset-apply]');
      if (oa) {
        var ores = G.applyOutfitPreset(state, parseInt(oa.getAttribute('data-outfit-preset-apply'), 10));
        if (!ores.ok) { A.fail(); UI.toast(ores.reason || '코디를 입지 못했어요.'); return; }
        A.gain(); UI.vibrate(14);
        save(); UI.renderDress(state);
        var omsg = '「' + ores.preset.name + '」 코디를 입었어요';
        if (ores.partial) {
          var missO = ores.missing.map(function (m) { return m.name; }).join(' · ');
          omsg += ' · 아직 없는 ' + missO + '은(는) 빼고 입었어요';
        } else {
          omsg += ' · 홈 화면에 바로 보여요';
        }
        UI.toast(omsg);
        return;
      }
      var ra = e.target.closest('[data-room-preset-apply]');
      if (ra) {
        var rres = G.applyRoomPreset(state, parseInt(ra.getAttribute('data-room-preset-apply'), 10));
        if (!rres.ok) { A.fail(); UI.toast(rres.reason || '방을 바꾸지 못했어요.'); return; }
        A.gain(); UI.vibrate(12);
        save(); UI.renderDress(state); checkAch();
        var rmsg = '「' + rres.preset.name + '」 가구를 방에 놓았어요';
        if (rres.partial) {
          var missR = rres.missing.map(function (m) { return m.name; }).join(' · ');
          rmsg += ' · 아직 없는 ' + missR + '은(는) 빼고 놓았어요';
        } else {
          rmsg += ' · 홈 화면 방에 바로 보여요';
        }
        UI.toast(rmsg);
        return;
      }
      var orn = e.target.closest('[data-outfit-preset-rename]');
      if (orn) {
        var orni = parseInt(orn.getAttribute('data-outfit-preset-rename'), 10);
        var ornList = Array.isArray(state.outfitPresets) ? state.outfitPresets : [];
        var ornItem = (isFinite(orni) && orni >= 0 && orni < ornList.length) ? ornList[orni] : null;
        if (!ornItem) { UI.toast('그런 코디 프리셋이 없어요.'); return; }
        A.click();
        UI.openPresetRenameModal('outfit', orni, ornItem);
        return;
      }
      var rrn = e.target.closest('[data-room-preset-rename]');
      if (rrn) {
        var rrni = parseInt(rrn.getAttribute('data-room-preset-rename'), 10);
        var rrnList = Array.isArray(state.roomPresets) ? state.roomPresets : [];
        var rrnItem = (isFinite(rrni) && rrni >= 0 && rrni < rrnList.length) ? rrnList[rrni] : null;
        if (!rrnItem) { UI.toast('그런 방 프리셋이 없어요.'); return; }
        A.click();
        UI.openPresetRenameModal('room', rrni, rrnItem);
        return;
      }
      var od = e.target.closest('[data-outfit-preset-del]');
      if (od) {
        var odi = parseInt(od.getAttribute('data-outfit-preset-del'), 10);
        var opList = Array.isArray(state.outfitPresets) ? state.outfitPresets : [];
        var opItem = (isFinite(odi) && odi >= 0 && odi < opList.length) ? opList[odi] : null;
        if (!opItem) { UI.toast('그런 코디 프리셋이 없어요.'); return; }
        A.click();
        UI.openPresetDeleteModal('outfit', odi, opItem);
        return;
      }
      var rd = e.target.closest('[data-room-preset-del]');
      if (rd) {
        var rdi = parseInt(rd.getAttribute('data-room-preset-del'), 10);
        var rpList = Array.isArray(state.roomPresets) ? state.roomPresets : [];
        var rpItem = (isFinite(rdi) && rdi >= 0 && rdi < rpList.length) ? rpList[rdi] : null;
        if (!rpItem) { UI.toast('그런 방 프리셋이 없어요.'); return; }
        A.click();
        UI.openPresetDeleteModal('room', rdi, rpItem);
        return;
      }
    });
  }
  function doPresetDelete(kind, index) {
    if (!state) return { ok: false };
    if (kind === 'room') {
      var rr = G.deleteRoomPreset(state, index);
      if (!rr.ok) { A.fail(); UI.toast(rr.reason || '지우지 못했어요.'); return rr; }
      A.open(); save(); UI.renderDress(state);
      UI.toast('「' + rr.removed.name + '」 방 프리셋을 지웠어요');
      return rr;
    }
    var or = G.deleteOutfitPreset(state, index);
    if (!or.ok) { A.fail(); UI.toast(or.reason || '지우지 못했어요.'); return or; }
    A.open(); save(); UI.renderDress(state);
    UI.toast('「' + or.removed.name + '」 코디 프리셋을 지웠어요');
    return or;
  }
  function confirmDressModal() {
    var m = UI.dressModalInfo();
    if (!m) return { ok: false };
    UI.closeDressModal();
    return doPresetDelete(m.kind, m.index);
  }
  var dressModalEl = document.getElementById('dress-modal');
  if (dressModalEl) {
    dressModalEl.addEventListener('click', function (e) {
      if (e.target.closest('[data-dress-modal-cancel]')) { A.click(); UI.closeDressModal(); return; }
      if (e.target.closest('[data-dress-modal-ok]')) confirmDressModal();
    });
  }

  /* v0.9.10 — 꾸미기 프리셋 이름 변경 (코디 · 방) */
  function doPresetRename(kind, index, name) {
    if (!state) return { ok: false };
    var r = kind === 'room' ? G.renameRoomPreset(state, index, name) : G.renameOutfitPreset(state, index, name);
    if (!r.ok) {
      A.fail();
      UI.setPresetRenameError(r.reason || '이름을 바꾸지 못했어요.');
      return r;
    }
    UI.closePresetRenameModal();
    A.gain(); UI.vibrate(12);
    save(); UI.renderDress(state);
    /* 카드를 다시 그렸으니 바뀐 이름의 「이름」 버튼으로 포커스를 옮긴다 */
    var renamedBtn = document.querySelector(
      '.preset-card [data-' + (kind === 'room' ? 'room' : 'outfit') + '-preset-rename="' + r.index + '"]');
    if (renamedBtn && renamedBtn.focus) { try { renamedBtn.focus({ preventScroll: true }); } catch (err) {} }
    UI.toast(r.changed
      ? '「' + r.oldName + '」 → 「' + r.preset.name + '」 이름을 바꿨어요'
      : '이름이 그대로예요.');
    return r;
  }
  function confirmPresetRename() {
    var m = UI.presetRenameModalInfo();
    if (!m) return { ok: false };
    var input = document.getElementById('preset-rename-input');
    return doPresetRename(m.kind, m.index, input ? input.value : '');
  }
  var presetRenameEl = document.getElementById('preset-rename-modal');
  if (presetRenameEl) {
    presetRenameEl.addEventListener('click', function (e) {
      if (e.target.closest('[data-preset-rename-cancel]')) { A.click(); UI.closePresetRenameModal(); return; }
      if (e.target.closest('[data-preset-rename-ok]')) confirmPresetRename();
    });
    var presetRenameInput = document.getElementById('preset-rename-input');
    if (presetRenameInput) {
      presetRenameInput.addEventListener('input', function () {
        if (UI.presetRenameModalInfo()) UI.setPresetRenameError('');
      });
      presetRenameInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); confirmPresetRename(); }
      });
    }
  }

  $('#btn-dress-shop').addEventListener('click', function () {
    A.click();
    UI.shopTab = 'wear';
    go('shop');
  });

  document.getElementById('coll-seg').addEventListener('click', function (e) {
    var b = e.target.closest('[data-coll-tab]');
    if (!b) return;
    var tab = b.getAttribute('data-coll-tab');
    if (!tab) return;
    A.click();
    if (tab === UI.collTab) return;
    UI.collTab = tab;
    /* v0.9.16 — 탭을 바꾸면 검색어·필터를 초기화한다 (탭마다 항목·필터 의미가 달라 빈 목록에 갇히지 않게) */
    UI.resetCollPick();
    UI.renderCollection(state);
  });

  /* v0.9.16 — 도감 검색·달성 필터: 실시간 검색 · 지우기(×) · Esc로 지우기 · 필터 칩
     (타이틀처럼 게임 없이 도감을 열 때도 동작하도록 state 검사를 두지 않는다) */
  function setCollQuery(q, syncInput) {
    UI.collQuery = (q == null ? '' : String(q)).slice(0, 30);
    if (syncInput) UI.syncCollSearchInput();
    if (UI.current === 'collection') UI.renderCollection(state);
    return UI.collQuery;
  }
  var collSearchEl = document.getElementById('coll-search');
  if (collSearchEl) {
    collSearchEl.addEventListener('input', function () {
      UI.collQuery = collSearchEl.value;
      if (UI.current === 'collection') UI.renderCollection(state);
    });
    collSearchEl.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && collSearchEl.value) {
        e.preventDefault(); e.stopPropagation();
        A.click(); setCollQuery('', true);
      } else if (e.key === 'Enter') {
        e.preventDefault(); collSearchEl.blur();
      }
    });
  }
  var collSearchClear = document.getElementById('coll-search-clear');
  if (collSearchClear) collSearchClear.addEventListener('click', function () {
    A.click(); UI.vibrate(6);
    setCollQuery('', true);
    if (collSearchEl && collSearchEl.focus) { try { collSearchEl.focus({ preventScroll: true }); } catch (err) {} }
  });
  var collFiltersEl = document.getElementById('coll-filters');
  if (collFiltersEl) collFiltersEl.addEventListener('click', function (e) {
    var b = e.target.closest('[data-coll-filter]');
    if (!b) return;
    var f = b.getAttribute('data-coll-filter');
    UI.collFilter = (f === 'done' || f === 'todo') ? f : 'all';
    A.click(); UI.vibrate(6);
    if (UI.current === 'collection') UI.renderCollection(state);
  });

  /* ---------- v0.7.2 도감 — 결말 상세 시트 ---------- */
  var collBody = document.getElementById('coll-body');
  if (collBody) {
    collBody.addEventListener('click', function (e) {
      /* v0.8.1 — 미달성 결말 힌트 토글은 상세 시트를 열지 않는다 */
      var tog = e.target.closest('[data-hint-toggle]');
      if (tog) {
        A.click();
        UI.toggleCodexHint(tog.getAttribute('data-hint-toggle'));
        return;
      }
      var card = e.target.closest('[data-ending]');
      if (!card) return;
      A.open();
      UI.showCodexDetail(card.getAttribute('data-ending'));
    });
    collBody.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var tog = e.target.closest && e.target.closest('[data-hint-toggle]');
      if (!tog) return;
      e.preventDefault();
      A.click();
      UI.toggleCodexHint(tog.getAttribute('data-hint-toggle'));
    });
  }
  var codexSheet = document.getElementById('codex-sheet');
  if (codexSheet) {
    codexSheet.addEventListener('click', function (e) {
      /* v0.9.3 — 졸업 편지 / 1년 뒤 편지 탭 전환 */
      var tabBtn = e.target.closest('[data-codex-tab]');
      if (tabBtn) { A.click(); UI.setCodexTab(tabBtn.getAttribute('data-codex-tab')); return; }
      /* v0.9.6 — 도감 엔딩 상세의 「결말 카드 만들기」 */
      var cardBtn = e.target.closest('[data-codex-card]');
      if (cardBtn) { A.click(); UI.openCardSheet(cardBtn.getAttribute('data-codex-card'), state); return; }
      if (e.target.closest('[data-codex-close]')) { A.click(); UI.hideCodexDetail(); }
    });
  }
  /* v0.9.6 — 결말 카드 미리보기 시트: 저장 · 공유 · 닫기 */
  var cardSheet = document.getElementById('card-sheet');
  if (cardSheet) {
    cardSheet.addEventListener('click', function (e) {
      var saveBtn = e.target.closest('#btn-card-save');
      if (saveBtn) {
        A.click();
        var r = UI.saveCardPng();
        UI.toast(r.ok ? '결말 카드 PNG를 저장했어요.' : (r.reason || '저장하지 못했어요.'));
        return;
      }
      var shareBtn = e.target.closest('#btn-card-share');
      if (shareBtn) {
        A.click();
        UI.shareCard().then(function (sh) {
          if (sh && sh.ok) UI.toast('결말 카드를 공유했어요.');
          else if (!sh || !sh.aborted) UI.toast((sh && sh.reason) || '공유하지 못했어요.');
        });
        return;
      }
      if (e.target.closest('[data-card-close]')) { A.click(); UI.hideCardSheet(); }
    });
  }
  /* v0.9.3 — 1년 뒤 후일담 편지 시트 닫기 */
  var epilogueSheet = document.getElementById('epilogue-sheet');
  if (epilogueSheet) {
    epilogueSheet.addEventListener('click', function (e) {
      if (e.target.closest('[data-epilogue-close]')) { A.click(); UI.hideEpilogue(); }
    });
  }
  /* v0.9.4 — 노아의 일기 시트: 연차·계절 필터 칩과 닫기 (v0.9.17 기분 필터 칩 추가) */
  var diarySheet = document.getElementById('diary-sheet');
  if (diarySheet) {
    diarySheet.addEventListener('click', function (e) {
      if (!state) return;
      var yBtn = e.target.closest('[data-diary-year]');
      if (yBtn) { A.click(); UI.vibrate(6); UI.setDiaryFilter('year', yBtn.getAttribute('data-diary-year'), state); return; }
      var sBtn = e.target.closest('[data-diary-season]');
      if (sBtn) { A.click(); UI.vibrate(6); UI.setDiaryFilter('season', sBtn.getAttribute('data-diary-season'), state); return; }
      var mBtn = e.target.closest('[data-diary-mood]');
      if (mBtn) { A.click(); UI.vibrate(6); UI.setDiaryFilter('mood', mBtn.getAttribute('data-diary-mood'), state); return; }
      if (e.target.closest('[data-diary-close]')) { A.click(); UI.hideDiary(); }
    });
  }
  /* v0.9.17 — 노아의 일기 검색: 실시간 검색 · 지우기(✕) · Esc로 지우기 · Enter로 닫기(blur)
     입력칸은 #diary-sheet-body 밖 정적 마크업이라 다시 그려도 한글 조합·포커스가 유지된다 */
  function setDiaryQuery(q, syncInput) {
    UI.diaryQuery = (q == null ? '' : String(q)).slice(0, 30);
    if (syncInput) UI.syncDiarySearchInput();
    UI.renderDiary(state);
    return UI.diaryQuery;
  }
  var diarySearchEl = document.getElementById('diary-search');
  if (diarySearchEl) {
    diarySearchEl.addEventListener('input', function () {
      UI.diaryQuery = diarySearchEl.value.slice(0, 30);
      UI.renderDiary(state);
    });
    diarySearchEl.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && diarySearchEl.value) {
        e.preventDefault(); e.stopPropagation();
        A.click(); setDiaryQuery('', true);
      } else if (e.key === 'Enter') {
        e.preventDefault(); diarySearchEl.blur();
      }
    });
  }
  var diarySearchClear = document.getElementById('diary-search-clear');
  if (diarySearchClear) diarySearchClear.addEventListener('click', function () {
    A.click(); UI.vibrate(6);
    setDiaryQuery('', true);
    if (diarySearchEl && diarySearchEl.focus) { try { diarySearchEl.focus({ preventScroll: true }); } catch (err) {} }
  });
  /* v0.9.5 — 성장 그래프: 능력치 칩·범례 선택과 기간 전환 */
  var graphCard = document.getElementById('growth-graph');
  if (graphCard) {
    graphCard.addEventListener('click', function (e) {
      if (!state) return;
      var statBtn = e.target.closest('[data-graph-stat]');
      if (statBtn) {
        A.click(); UI.vibrate(6);
        UI.setGraphStat(statBtn.getAttribute('data-graph-stat'), state);
        return;
      }
      var perBtn = e.target.closest('[data-graph-period]');
      if (perBtn) {
        A.click(); UI.vibrate(6);
        UI.setGraphPeriod(perBtn.getAttribute('data-graph-period'), state);
      }
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (UI.slotRenameModalOpen && UI.slotRenameModalOpen()) UI.closeSlotRenameModal();
    else if (UI.presetRenameModalOpen && UI.presetRenameModalOpen()) UI.closePresetRenameModal();
    else if (UI.backupModalOpen && UI.backupModalOpen()) UI.closeBackupModal();
    else if (UI.dressModalOpen && UI.dressModalOpen()) UI.closeDressModal();
    else if (UI.slotModalOpen && UI.slotModalOpen()) UI.closeSlotModal();
    else if (UI.cardOpen && UI.cardOpen()) UI.hideCardSheet();
    else if (UI.yearRecapDetailIsOpen && UI.yearRecapDetailIsOpen()) UI.hideYearRecapDetail();
    else if (UI.yearRecapIsOpen && UI.yearRecapIsOpen()) UI.hideYearRecap();
    else if (UI.diaryIsOpen && UI.diaryIsOpen()) UI.hideDiary();
    else if (UI.epilogueOpen && UI.epilogueOpen()) UI.hideEpilogue();
    else if (UI.codexOpen()) UI.hideCodexDetail();
    else if (UI.current === 'help') closeHelp();
  });

  /* ---------- v0.9.12 도움말 화면 (홈 · 설정에서 열기 · 뒤로가기/ESC로 닫기) ---------- */
  function openHelp() {
    UI.helpReturn = UI.current || 'main';
    UI.helpQuery = '';
    UI.helpCat = 'all';
    UI.helpOpenMap = {};
    go('help');
  }
  function closeHelp() {
    var back = UI.helpReturn || 'main';
    UI.show(back, { noPush: true });
    if (back === 'settings') { UI.renderSettings(state, settings); }
    else if (back === 'main') { UI.renderHome(state); }
    else if (back === 'title') { refreshTitle(); }
    sceneAudio(back);
    return back;
  }
  ['btn-home-help', 'btn-settings-help'].forEach(function (id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('click', function () {
      A.click(); UI.vibrate(8);
      openHelp();
    });
  });
  var helpBodyEl = document.getElementById('help-body');
  if (helpBodyEl) {
    helpBodyEl.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-help-toggle]');
      if (!btn) return;
      A.click(); UI.vibrate(6);
      UI.toggleHelp(btn.getAttribute('data-help-toggle'));
    });
    helpBodyEl.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var btn = e.target.closest('[data-help-toggle]');
      if (!btn || btn.tagName === 'BUTTON') return;   /* 버튼은 기본 동작으로 처리 */
      e.preventDefault();
      UI.toggleHelp(btn.getAttribute('data-help-toggle'));
    });
  }
  var helpSearchEl = document.getElementById('help-search');
  if (helpSearchEl) {
    helpSearchEl.addEventListener('input', function () {
      UI.setHelpQuery(helpSearchEl.value);
    });
    helpSearchEl.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && helpSearchEl.value) {
        e.preventDefault(); e.stopPropagation();
        A.click();
        UI.setHelpQuery('', true);
        try { helpSearchEl.focus({ preventScroll: true }); } catch (err) {}
      } else if (e.key === 'Enter') {
        e.preventDefault(); helpSearchEl.blur();
      }
    });
  }
  var helpClearEl = document.getElementById('help-search-clear');
  if (helpClearEl) helpClearEl.addEventListener('click', function () {
    A.click(); UI.vibrate(6);
    UI.setHelpQuery('', true);
    if (helpSearchEl && helpSearchEl.focus) { try { helpSearchEl.focus({ preventScroll: true }); } catch (err) {} }
  });
  var helpCatsEl = document.getElementById('help-cats');
  if (helpCatsEl) helpCatsEl.addEventListener('click', function (e) {
    var b = e.target.closest('.help-cat');
    if (!b) return;
    A.click(); UI.vibrate(6);
    UI.setHelpCat(b.getAttribute('data-help-cat'));
  });

  /* ---------- v0.7.2 설정 — 배경음악 미리 듣기 ---------- */
  var bgmList = document.getElementById('bgm-preview-list');
  if (bgmList) {
    bgmList.addEventListener('click', function (e) {
      var b = e.target.closest('[data-bgm-preview]');
      if (!b) return;
      var key = b.getAttribute('data-bgm-preview');
      if (A.previewKey === key) {
        A.clearPreview();
        UI.toast('미리 듣기를 멈췄어요.');
      } else {
        var ok = A.previewTheme(key);
        if (!ok) UI.toast('이 브라우저에서는 소리를 낼 수 없어요.');
        else if (settings.bgm <= 0) UI.toast('배경음악 음량이 0이라 소리가 나지 않아요.');
        else UI.toast((A.THEMES[key] ? A.THEMES[key].name : '배경음악') + ' · 미리 듣기');
        /* v0.9.0 — 설정에서 배경음악을 미리 들으면 '음악 감상' 업적 */
        if (ok && settings.bgm > 0 && state) { G.markCounter(state, 'bgm', 1); checkAch(); }
      }
      UI.renderSettings(state, settings);
    });
  }
  var bgmStop = document.getElementById('btn-bgm-stop');
  if (bgmStop) {
    bgmStop.addEventListener('click', function () {
      if (A.clearPreview()) UI.toast('미리 듣기를 멈췄어요.');
      UI.renderSettings(state, settings);
    });
  }

  /* ---------- v0.5.1 꼼 보드 · 노아의 제안 ---------- */
  function openDream() { A.click(); go('dream'); }
  ['btn-home-dream', 'btn-stats-dream'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('click', openDream);
  });

  /* v0.7.2 — 꼼 보드 부족 조건에서 일정·지도·교감 화면으로 바로 ``` */
  function dreamJump(e) {
    /* v0.9.18 — 결말 목록 정렬 칩 (가까운 순 · 기본 순 · 달성한 결말 먼저) */
    var sortBtn = e.target.closest('[data-dream-sort]');
    if (sortBtn) {
      var sv = sortBtn.getAttribute('data-dream-sort');
      UI.dreamSort = (sv === 'default' || sv === 'met') ? sv : 'near';
      A.click(); UI.vibrate(6);
      UI.renderDream(state);
      return;
    }
    /* v0.8.3 — 꽂아 둔 꿈 (꽂기/빼기) */
    var pinBtn = e.target.closest('[data-dream-pin]');
    if (pinBtn) {
      A.click();
      var pr = G.setDreamPin(state, pinBtn.getAttribute('data-dream-pin'));
      if (!pr.ok) { A.fail(); UI.toast(pr.reason || '지금은 꽂을 수 없어요.'); return; }
      save();
      UI.renderDream(state);
      UI.renderHome(state);
      UI.vibrate(10);
      if (!pr.pin) UI.toast('꿈 보드에서 꽂아 둔 꿈을 뺐어요');
      else UI.toast('「' + pr.ending.title + '」을(를) 꿈 보드에 꽂아 두었어요');
      return;
    }
    var b = e.target.closest('[data-dream-jump]');
    if (!b) return;
    A.click();
    var dest = b.getAttribute('data-dream-jump');
    var kind = b.getAttribute('data-jump-kind');
    if (dest === 'schedule') {
      UI.selKind = kind || 'edu';
      UI.selAction = null;
      go('schedule');
      UI.toast('이번 주 일정에서 올릴 걸 골라 보세요.');
    } else if (dest === 'care') {
      UI.giftOpen = false;
      UI.lastCareLine = state ? G.pickLine(state) : null;
      go('care');
      UI.toast('교감에서 마음을 올려 보세요.');
    } else {
      go('map');
      UI.toast('지도에서 외출·축제로 올려 보세요.');
    }
  }
  ['dream-top', 'dream-list', 'dream-pin'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('click', dreamJump);
  });

  /* v0.8.3 — 홈 방에 놓인 가구를 톡톡: 노아의 짧은 반응 + 반짝임 + 소리 (밸런스 영향 없음) */
  var decoBox = document.getElementById('home-decor');
  if (decoBox) {
    decoBox.addEventListener('click', function (e) {
      if (!state) return;
      if (e.target.closest('[data-go-decor]')) {
        A.click();
        UI.dressTab = 'furn';
        go('dress');
        return;
      }
      var b = e.target.closest('[data-furn-tap]');
      if (!b) return;
      var id = b.getAttribute('data-furn-tap');
      var r = UI.furnTapped(id);
      if (!r) return;
      A.open();
      if (A.note) A.note(r.sfx, 0.26);
      UI.vibrate(8);
      UI.touchLine(state, r.line);
      UI.furnFx(id);
    });
  }

  document.getElementById('home-proposal').addEventListener('click', function (e) {
    if (!state) return;
    var yes = e.target.closest('#btn-proposal-yes');
    var no = e.target.closest('#btn-proposal-no');
    if (!yes && !no) return;
    turnSnap = snapshotTurn();
    var res = G.answerProposal(state, !!yes);
    if (!res.ok) { A.fail(); UI.toast(res.reason || '지금은 고를 수 없어요.'); return; }
    save();
    if (yes) {
      A.gain(); UI.vibrate(16);
      pending.month = res.month || null;
      pending.ending = res.ending || null;
      UI.renderHome(state);
      afterTurn(res);
      return;
    }
    A.click(); UI.vibrate(8);
    UI.renderHome(state);
    UI.toast(res.proposal.line + ' · 자신감 +' + res.proposal.effects.confidence + ' · 스트레스 +' + res.proposal.effects.stress);
  });

  /* v0.8.1 — 주말 이야기 카드: 선택지 → 결과 태그 → 확인 */
  var homeWeekend = document.getElementById('home-weekend');
  if (homeWeekend) {
    homeWeekend.addEventListener('click', function (e) {
      if (!state) return;
      var ch = e.target.closest('[data-weekend-choice]');
      if (ch) {
        var ev = G.pendingWeekend(state);
        if (!ev) return;
        var idx = parseInt(ch.getAttribute('data-weekend-choice'), 10) || 0;
        var r = G.chooseWeekendEvent(state, ev, idx);
        if (!r.ok) { A.fail(); UI.toast(r.reason || '지금은 고를 수 없어요.'); return; }
        A.gain(); UI.vibrate(12);
        save();
        UI.renderHome(state);
        return;
      }
      if (e.target.closest('#btn-weekend-close')) {
        A.click();
        state.flags.weekendResult = null;
        save();
        UI.renderHome(state);
      }
    });
  }

  /* v0.9.13 — 노아 생일 카드: 「생일 축하하기」 1회 → 대사·연출·앨범 카드 (수치 보상 없음) */
  var homeBirthday = document.getElementById('home-birthday');
  if (homeBirthday) {
    homeBirthday.addEventListener('click', function (e) {
      if (!state || !e.target.closest('#btn-birthday-celebrate')) return;
      var r = G.celebrateNoahBirthday(state);
      if (!r.ok) { A.fail(); UI.toast(r.reason || '지금은 생일을 축하할 수 없어요.'); return; }
      A.gain(); UI.vibrate(20);
      noahBirthdayAlbum();
      save();
      UI.renderHome(state);
      UI.petFx('heart');
      UI.toast('🎂 노아의 생일을 축하했어요!');
    });
  }

  document.getElementById('endsel-list').addEventListener('click', function (e) {
    var b = e.target.closest('[data-pick-ending]');
    if (!b || b.disabled || !state) return;
    var r = G.chooseEnding(state, b.getAttribute('data-pick-ending'));
    if (!r.ok) { A.fail(); UI.toast(r.reason); return; }
    A.click(); UI.vibrate(18);
    pending.ending = null;
    graduation(r.ending.id);
  });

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
    checkAch();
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
    checkAch();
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
    var tab = b.getAttribute('data-shop-tab');
    if (!tab) return;
    A.click();
    if (tab === UI.shopTab) return;
    UI.shopTab = tab;
    /* v0.9.15 — 탭을 바꾸면 검색어·필터 초기화 */
    UI.resetShopPick();
    UI.renderShop(state);
  });

  $('#shop-list').addEventListener('click', function (e) {
    var tg = e.target.closest('[data-desc-toggle]');
    if (tg) {
      var card = tg.closest('.shop-item');
      if (!card) return;
      var open = card.classList.toggle('is-open');
      tg.textContent = open ? '접기' : '더보기';
      tg.setAttribute('aria-expanded', open ? 'true' : 'false');
      A.click();
      UI.syncMore($('#shop-list'));
      return;
    }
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
    checkAch();
  });

  /* v0.9.15 — 상점 검색·구매 필터: 실시간 검색 · 지우기(×) · Esc로 지우기 · 필터 칩 */
  function setShopQuery(q, syncInput) {
    UI.shopQuery = (q == null ? '' : String(q)).slice(0, 30);
    if (syncInput) UI.syncShopSearchInput();
    if (state && UI.current === 'shop') UI.renderShop(state);
    return UI.shopQuery;
  }
  var shopSearchEl = document.getElementById('shop-search');
  if (shopSearchEl) {
    shopSearchEl.addEventListener('input', function () {
      if (!state) return;
      UI.shopQuery = shopSearchEl.value;
      UI.renderShop(state);
    });
    shopSearchEl.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && shopSearchEl.value) {
        e.preventDefault(); e.stopPropagation();
        A.click(); setShopQuery('', true);
      } else if (e.key === 'Enter') {
        e.preventDefault(); shopSearchEl.blur();
      }
    });
  }
  var shopSearchClear = document.getElementById('shop-search-clear');
  if (shopSearchClear) shopSearchClear.addEventListener('click', function () {
    if (!state) return;
    A.click(); UI.vibrate(6);
    setShopQuery('', true);
    if (shopSearchEl && shopSearchEl.focus) { try { shopSearchEl.focus({ preventScroll: true }); } catch (err) {} }
  });
  var shopFiltersEl = document.getElementById('shop-filters');
  if (shopFiltersEl) shopFiltersEl.addEventListener('click', function (e) {
    if (!state) return;
    var b = e.target.closest('[data-shop-filter]');
    if (!b) return;
    var f = b.getAttribute('data-shop-filter');
    UI.shopFilter = (f === 'buyable' || f === 'owned') ? f : 'all';
    A.click(); UI.vibrate(6);
    UI.renderShop(state);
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
      checkAch();
      return;
    }
    var giftEl = e.target.closest('[data-gift-go]');
    if (giftEl) {
      A.click();
      UI.giftOpen = true;
      UI.show('care');
      UI.lastCareLine = G.pickLine(state);
      UI.renderCare(state);
      return;
    }
    var placeEl = e.target.closest('[data-place]');
    if (placeEl) {
      var pr = G.placeFurniture(state, placeEl.getAttribute('data-place'));
      if (!pr.ok) { A.fail(); UI.toast(pr.reason); return; }
      A.gain(); UI.vibrate(12);
      save(); UI.renderBag(state);
      checkAch();
      UI.toast(pr.item.name + (pr.placed ? '을(를) 방에 놓았어요' : '을(를) 방에서 뺐어요'));
    }
  });

  /* v0.9.15 — 가방 소지품 검색·분류 필터: 실시간 검색 · 지우기(×) · Esc로 지우기 · 필터 칩 */
  function setBagQuery(q, syncInput) {
    UI.bagQuery = (q == null ? '' : String(q)).slice(0, 30);
    if (syncInput) UI.syncBagSearchInput();
    if (state && UI.current === 'bag') UI.renderBag(state);
    return UI.bagQuery;
  }
  var bagSearchEl = document.getElementById('bag-search');
  if (bagSearchEl) {
    bagSearchEl.addEventListener('input', function () {
      if (!state) return;
      UI.bagQuery = bagSearchEl.value;
      UI.renderBag(state);
    });
    bagSearchEl.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && bagSearchEl.value) {
        e.preventDefault(); e.stopPropagation();
        A.click(); setBagQuery('', true);
      } else if (e.key === 'Enter') {
        e.preventDefault(); bagSearchEl.blur();
      }
    });
  }
  var bagSearchClear = document.getElementById('bag-search-clear');
  if (bagSearchClear) bagSearchClear.addEventListener('click', function () {
    if (!state) return;
    A.click(); UI.vibrate(6);
    setBagQuery('', true);
    if (bagSearchEl && bagSearchEl.focus) { try { bagSearchEl.focus({ preventScroll: true }); } catch (err) {} }
  });
  var bagFiltersEl = document.getElementById('bag-filters');
  if (bagFiltersEl) bagFiltersEl.addEventListener('click', function (e) {
    if (!state) return;
    var b = e.target.closest('[data-bag-filter]');
    if (!b) return;
    var f = b.getAttribute('data-bag-filter');
    UI.bagFilter = ['use', 'gift', 'decor'].indexOf(f) >= 0 ? f : 'all';
    A.click(); UI.vibrate(6);
    UI.renderBag(state);
  });

  /* ---------- settings ---------- */
  $('#vol-bgm').addEventListener('input', function () {
    settings.bgm = parseInt(this.value, 10);
    $('#vol-bgm-val').textContent = settings.bgm;
    A.setVolumes(settings.bgm / 100, settings.sfx / 100);
    S.saveSettings(settings);
    /* v0.7.2 — 음량을 올리면 미리 듣기 음량 0 안내를 바로 내린다 */
    var bgmHint = document.getElementById('bgm-preview-hint');
    if (bgmHint) bgmHint.hidden = settings.bgm > 0;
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

  /* ---------- v0.9.7 저장 슬롯 3개 ---------- */
  function slotCurrentInfo() {
    if (!state) return null;
    return { name: state.name, week: state.week, loop: state.loopCount, ending: state.ending || null };
  }
  function doSlotSave(idx, confirmed) {
    if (!state) { UI.toast('먼저 게임을 시작해 주세요.'); return { ok: false, reason: 'no-state' }; }
    if (!confirmed && S.slotInfo(idx)) return { ok: false, needConfirm: true };
    A.open();
    var ok = S.saveSlot(state, idx);
    if (ok) {
      UI.renderSlots(state);
      UI.vibrate(12);
      UI.toast('슬롯 ' + (idx + 1) + '에 저장했어요.');
    } else {
      A.fail();
      UI.toast('저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.');
    }
    return { ok: !!ok, slot: idx + 1 };
  }
  function doSlotLoad(idx) {
    /* 손상되었거나 읽을 수 없는 슬롯이면 지금 진행을 그대로 두고 물러난다 */
    var s = S.loadSlot(idx);
    if (!s) {
      A.fail();
      UI.toast('슬롯 ' + (idx + 1) + '을(를) 불러오지 못했어요.');
      UI.renderSlots(state);
      return { ok: false, reason: 'load-failed' };
    }
    A.open();
    /* 확인 뒤에만 지금 진행을 바꾸고, 불러온 기록을 자동 저장에 바로 적어 새로고침해도 이어지게 한다 */
    state = s;
    if (S.adoptGlobalPresets) S.adoptGlobalPresets(state);
    pending.month = null; pending.ending = null;
    syncAch();
    save();
    UI.planSync(state);
    UI.lastLine = G.pickLine(state);
    UI.show('main');
    UI.renderHome(state);
    UI.toast('슬롯 ' + (idx + 1) + '에서 불러왔어요.');
    return { ok: true, slot: idx + 1, week: state.week, name: state.name };
  }
  function doSlotDelete(idx) {
    A.open();
    S.clearSlot(idx);
    UI.renderSlots(state);
    UI.toast('슬롯 ' + (idx + 1) + '을(를) 비웠어요.');
    return { ok: true, slot: idx + 1 };
  }
  function confirmSlotModal() {
    var m = UI.slotModalInfo();
    if (!m) return { ok: false };
    var idx = m.slot - 1;
    UI.closeSlotModal();
    if (m.kind === 'save') return doSlotSave(idx, true);
    if (m.kind === 'load') return doSlotLoad(idx);
    if (m.kind === 'delete') return doSlotDelete(idx);
    return { ok: false };
  }
  /* v0.9.11 — 저장 슬롯 이름 붙이기·바꾸기·지우기 (최대 12자 · 빈 이름 거부) */
  function doSlotRename(idx, name) {
    var r = S.renameSlot(idx, name);
    if (!r.ok) {
      A.fail();
      UI.setSlotRenameError(r.reason || '이름을 저장하지 못했어요.');
      return r;
    }
    UI.closeSlotRenameModal();
    A.gain(); UI.vibrate(12);
    UI.renderSlots(state);
    var btn = document.querySelector('#slot-list [data-slot-rename="' + r.slot + '"]');
    if (btn && btn.focus) { try { btn.focus({ preventScroll: true }); } catch (err) {} }
    if (!r.changed) UI.toast('이름이 그대로예요.');
    else if (r.oldName) UI.toast('슬롯 ' + r.slot + ' 이름을 「' + r.oldName + '」 → 「' + r.slotName + '」 바꿨어요');
    else UI.toast('슬롯 ' + r.slot + '에 「' + r.slotName + '」 이름을 붙였어요');
    return r;
  }
  function confirmSlotRename() {
    var m = UI.slotRenameModalInfo();
    if (!m) return { ok: false };
    var input = document.getElementById('slot-rename-input');
    return doSlotRename(m.slot - 1, input ? input.value : '');
  }
  function doSlotRenameClear() {
    var m = UI.slotRenameModalInfo();
    if (!m) return { ok: false };
    var r = S.clearSlotName(m.slot - 1);
    if (!r.ok) { A.fail(); UI.setSlotRenameError(r.reason || '이름을 지우지 못했어요.'); return r; }
    UI.closeSlotRenameModal();
    A.open(); UI.vibrate(8);
    UI.renderSlots(state);
    var btn = document.querySelector('#slot-list [data-slot-rename="' + r.slot + '"]');
    if (btn && btn.focus) { try { btn.focus({ preventScroll: true }); } catch (err) {} }
    UI.toast(r.changed ? ('슬롯 ' + r.slot + ' 이름을 지웠어요. 원래 이름으로 보여요.') : '붙여 둔 이름이 없어요.');
    return r;
  }
  var slotRenameEl = document.getElementById('slot-rename-modal');
  if (slotRenameEl) {
    slotRenameEl.addEventListener('click', function (e) {
      if (e.target.closest('[data-slot-rename-cancel]')) { A.click(); UI.closeSlotRenameModal(); return; }
      if (e.target.closest('[data-slot-rename-clear]')) { doSlotRenameClear(); return; }
      if (e.target.closest('[data-slot-rename-ok]')) confirmSlotRename();
    });
    var slotRenameInput = document.getElementById('slot-rename-input');
    if (slotRenameInput) {
      slotRenameInput.addEventListener('input', function () {
        if (UI.slotRenameModalInfo()) UI.setSlotRenameError('');
      });
      slotRenameInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); confirmSlotRename(); }
      });
    }
  }
  var slotListEl = document.getElementById('slot-list');
  if (slotListEl) {
    slotListEl.addEventListener('click', function (e) {
      /* v0.9.11 — 슬롯 이름 붙이기·바꾸기 */
      var rn = e.target.closest('[data-slot-rename]');
      if (rn) {
        if (rn.disabled) return;
        A.click();
        var rni = parseInt(rn.getAttribute('data-slot-rename'), 10) - 1;
        var rinfo = S.slotInfo(rni);
        if (!rinfo) { UI.toast('슬롯 ' + (rni + 1) + '은(는) 비어 있어 이름을 붙일 수 없어요.'); UI.renderSlots(state); return; }
        UI.openSlotRenameModal(rni + 1, rinfo);
        return;
      }
      var sb = e.target.closest('[data-slot-save]');
      if (sb) {
        if (sb.disabled) return;
        A.click();
        var si = parseInt(sb.getAttribute('data-slot-save'), 10) - 1;
        if (si < 0) return;
        if (!state) { UI.toast('먼저 게임을 시작해 주세요.'); return; }
        var sinfo = S.slotInfo(si);
        if (sinfo) UI.openSlotConfirm('save', sinfo, slotCurrentInfo());
        else doSlotSave(si, true);
        return;
      }
      var lb = e.target.closest('[data-slot-load]');
      if (lb) {
        if (lb.disabled) return;
        A.click();
        var li = parseInt(lb.getAttribute('data-slot-load'), 10) - 1;
        var linfo = S.slotInfo(li);
        if (!linfo) { UI.toast('슬롯 ' + (li + 1) + '은(는) 비어 있어요.'); UI.renderSlots(state); return; }
        UI.openSlotConfirm('load', linfo, slotCurrentInfo());
        return;
      }
      var db = e.target.closest('[data-slot-delete]');
      if (db) {
        if (db.disabled) return;
        A.click();
        var di = parseInt(db.getAttribute('data-slot-delete'), 10) - 1;
        var dinfo = S.slotInfo(di);
        if (!dinfo) { UI.toast('슬롯 ' + (di + 1) + '은(는) 이미 비어 있어요.'); UI.renderSlots(state); return; }
        UI.openSlotConfirm('delete', dinfo, slotCurrentInfo());
      }
    });
  }
  var slotModalEl = document.getElementById('slot-modal');
  if (slotModalEl) {
    slotModalEl.addEventListener('click', function (e) {
      if (e.target.closest('[data-slot-modal-cancel]')) { A.click(); UI.closeSlotModal(); return; }
      if (e.target.closest('[data-slot-modal-ok]')) confirmSlotModal();
    });
  }

  /* ---------- v0.9.11 전체 기록 백업 (내보내기·가져오기) ---------- */
  function backupSizeText(n) {
    var v = Number(n);
    if (!v || v < 0 || !isFinite(v)) return '';
    if (v < 1024) return Math.round(v) + ' B';
    if (v < 1024 * 1024) return Math.round(v / 1024) + ' KB';
    return (Math.round(v / 1024 / 10.24) / 100) + ' MB';
  }
  function backupTimeText(ts) {
    var n = Number(ts);
    if (!n || !isFinite(n)) return '';
    var d = new Date(n);
    if (isNaN(d.getTime())) return '';
    function p(v) { return (v < 10 ? '0' : '') + v; }
    return d.getFullYear() + '.' + p(d.getMonth() + 1) + '.' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  
  /* 백업 파일(또는 지금 기기 상태)에서 확인·결과 모달에 넘길 요약 모델을 만든다 */
  function buildBackupModel(src) {
    src = src || {};
    var progress = src.progress || null;
    var archive = src.archive || null;
    var model = {
      progressOnly: !!src.progressOnly,
      progress: null,
      endings: 0, endingsTotal: (D.ENDING_LIST || []).length, clears: 0, album: 0,
      achievements: 0, achievementsTotal: (D.ACHIEVEMENTS || []).length, title: null,
      diary: 0, growth: 0, outfitPresets: 0, roomPresets: 0,
      planPresets: (src.presets || []).length,
      slots: [], settings: src.settings || null,
      dreamPin: null, bonds: null
    };
    if (progress) {
      var dt = G.dateOf(progress.week);
      model.progress = {
        name: progress.name || '노아', week: progress.week,
        date: dt.year + '년차 · ' + dt.month + '월 ' + dt.weekOfMonth + '주',
        loop: G.loopOf ? G.loopOf(progress) : 1
      };
      model.diary = Array.isArray(progress.diary) ? progress.diary.length : 0;
      model.growth = Array.isArray(progress.statHistory) ? progress.statHistory.length : 0;
      model.outfitPresets = Array.isArray(progress.outfitPresets) ? progress.outfitPresets.length : 0;
      model.roomPresets = Array.isArray(progress.roomPresets) ? progress.roomPresets.length : 0;
      var pinId = progress.flags && progress.flags.dreamPin;
      if (pinId && D.ENDINGS[pinId]) model.dreamPin = D.ENDINGS[pinId].title;
      try {
        var bb = G.bondBook(progress);
        model.bonds = { met: bb.met, total: bb.npcTotal };
      } catch (err) { model.bonds = null; }
    }
    if (archive) {
      model.endings = Object.keys(archive.endings || {}).length;
      model.clears = archive.clears || 0;
      model.album = (archive.album || []).length;
      model.achievements = Object.keys(archive.achievements || {}).length;
      var tid = archive.title;
      var tdef = (tid && D.ACH_MAP) ? D.ACH_MAP[tid] : null;
      if (tdef && tdef.title) model.title = { id: tid, name: tdef.title, icon: tdef.icon || '🏅' };
    }
    function pushSlot(no, custom, charName, week) {
      model.slots.push({ no: no, custom: custom || null, charName: charName || '노아', week: week || 1 });
    }
    if (src.slots) {
      if (src.slots.length && src.slots[0] && typeof src.slots[0] === 'object' && src.slots[0].state !== undefined) {
        /* parseImport 결과의 slots — 빈 슬롯은 null */
        src.slots.forEach(function (rec) {
          if (rec && rec.state) pushSlot(rec.index || 1, rec.name, rec.state.name, rec.state.week);
        });
      } else {
        /* 지금 기기의 slotInfos() — 빈 슬롯은 null */
        src.slots.forEach(function (info, i) {
          if (info) pushSlot(info.index || (i + 1), info.slotName, info.name, info.week);
        });
      }
    }
    return model;
  }
  function currentBackupSource() {
    return {
      progress: state,
      archive: S.archive.load(),
      presets: S.globalPresets ? S.globalPresets() : ((state && state.monthPresets) || []),
      slots: S.slotInfos(),
      settings: { bgm: settings.bgm, sfx: settings.sfx, vibrate: !!settings.vibrate }
    };
  }
  
  var pendingBackup = null;
  function openBackupConfirm(r, meta) {
    pendingBackup = { parsed: r, meta: meta || {} };
    var model;
    if (r.kind === 'full') {
      model = buildBackupModel({
        progress: r.progress, archive: r.archive, presets: r.planPresets,
        slots: r.slots, settings: r.settings
      });
    } else {
      model = buildBackupModel({
        progress: r.state, archive: null, presets: r.state.monthPresets || [],
        slots: null, settings: null, progressOnly: true
      });
    }
    var infoBits = [];
    if (r.kind === 'full') {
      infoBits.push('v' + (r.gameVersion || '?'));
      if (r.exportedAt) infoBits.push(backupTimeText(r.exportedAt) + ' 저장');
    }
    if (meta.fileSize) infoBits.push(backupSizeText(meta.fileSize));
    var note, desc;
    if (r.kind === 'full') {
      note = (state && !r.progress)
        ? '이 백업에는 진행 세이브가 없어요. 복원하면 지금 진행 중인 게임이 지워지고, 도감·앨범·업적·프리셋·슬롯·설정은 이 백업으로 바뀌어요. 되돌릴 수 없어요.'
        : '지금 기기의 진행·도감·앨범·업적·프리셋·슬롯·설정을 이 백업으로 덮어써요. 되돌릴 수 없어요.';
      desc = '「취소」를 누르면 아무것도 바뀌지 않아요.';
    } else {
      note = '예전 JSON이라 진행 세이브와 계획 프리셋만 바뀌어요. 도감·앨범·업적·슬롯·설정은 지금 그대로 남아요.';
      desc = '「취소」를 누르면 아무것도 바뀌지 않아요.';
    }
    UI.openBackupModal({
      mode: 'confirm', kind: r.kind,
      tag: r.kind === 'full' ? '전체 백업' : '예전 JSON',
      title: r.kind === 'full' ? '전체 백업을 복원할까요?' : '예전 진행 JSON을 복원할까요?',
      confirmLabel: '복원',
      html: UI.backupBodyHtml({
        fileTitle: r.kind === 'full' ? 'NOAH MAKER 전체 백업' : '예전 방식 — 진행 세이브 JSON',
        fileSub: infoBits.join(' · '),
        model: model,
        notes: [{ text: note }]
      }),
      desc: desc
    });
  }
  
  function confirmBackupModal() {
    var m = UI.backupModalInfo();
    if (!m || m.mode !== 'confirm' || !pendingBackup) return { ok: false };
    var r = pendingBackup.parsed;
    pendingBackup = null;
    if (r.kind === 'full') {
      var res = S.applyFullBackup(r);
      if (!res.ok) { UI.closeBackupModal(); A.fail(); UI.toast(res.reason || '백업을 복원하지 못했어요.'); return res; }
      state = res.state;
      if (r.settings) {
        settings = S.loadSettings();
        UI.settings = settings;
        $('#vol-bgm').value = settings.bgm;
        $('#vol-sfx').value = settings.sfx;
        $('#vol-bgm-val').textContent = settings.bgm;
        $('#vol-sfx-val').textContent = settings.sfx;
        $('#opt-vibrate').checked = !!settings.vibrate;
        try { A.setVolumes(settings.bgm / 100, settings.sfx / 100); } catch (e) {}
      }
      pending.month = null; pending.ending = null;
      if (state) {
        syncAch();
        save();
        UI.planSync(state);
        UI.lastLine = G.pickLine(state);
      }
      refreshTitle();
      if (UI.current === 'settings') UI.renderSettings(state, settings);
      else if (state && UI.current === 'main') UI.renderHome(state);
      var done = buildBackupModel({
        progress: state, archive: S.archive.load(),
        presets: S.globalPresets ? S.globalPresets() : [],
        slots: S.slotInfos(), settings: S.loadSettings()
      });
      var notes = [];
      if (res.skippedSlots || res.dropped) {
        var bits = [];
        if (res.skippedSlots) bits.push('손상된 슬롯 ' + res.skippedSlots + '개');
        if (res.dropped) bits.push('알 수 없는 도감 항목 ' + res.dropped + '개');
        notes.push({ cls: 'backup-skip', text: bits.join(' · ') + '는 건너뛰었어요.' });
      }
      notes.push({ cls: 'backup-note', text: '화면과 통계에 바로 반영됐어요. 새로고침하거나 기기를 바꿔도 이 기록이 이어져요.' });
      UI.openBackupModal({
        mode: 'result', kind: 'full', tag: '복원 완료', title: '전체 백업을 복원했어요',
        html: UI.backupBodyHtml({ model: done, notes: notes })
      });
      return { ok: true, kind: 'full' };
    }
    /* 예전 진행 전용 JSON */
    state = r.state;
    if (S.adoptGlobalPresets) S.adoptGlobalPresets(state, true);
    pending.month = null; pending.ending = null;
    syncAch(); save(); UI.planSync(state);
    UI.lastLine = G.pickLine(state);
    refreshTitle();
    if (UI.current === 'settings') UI.renderSettings(state, settings);
    else if (UI.current === 'main') UI.renderHome(state);
    var doneP = buildBackupModel({
      progress: state, archive: null, presets: state.monthPresets || [],
      slots: null, settings: null, progressOnly: true
    });
    UI.openBackupModal({
      mode: 'result', kind: 'progress', tag: '복원 완료', title: '진행 세이브를 복원했어요',
      html: UI.backupBodyHtml({
        model: doneP,
        notes: [{ cls: 'backup-note', text: '예전 진행 JSON이라 진행 세이브와 계획 프리셋만 복원했어요. 도감·앨범·업적·슬롯·설정은 그대로예요.' }]
      })
    });
    return { ok: true, kind: 'progress' };
  }
  
  function handleBackupFileInput(file, viaFullButton) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var text = String(reader.result);
      var r = S.parseImport(text);
      if (!r.ok) { A.fail(); UI.toast(r.reason); return; }
      if (r.kind === 'full' || viaFullButton) {
        openBackupConfirm(r, { fileName: file.name || '', fileSize: text.length });
        return;
      }
      /* 예전 방식(진행 전용 JSON) — 기존처럼 바로 복원 */
      state = r.state;
      if (S.adoptGlobalPresets) S.adoptGlobalPresets(state, true);
      pending.month = null; pending.ending = null;
      syncAch(); save(); UI.planSync(state);
      UI.lastLine = G.pickLine(state);
      UI.show('main');
      UI.renderHome(state);
      UI.toast('저장을 가져왔어요.');
    };
    reader.readAsText(file);
  }
  
  $('#btn-full-backup').addEventListener('click', function () {
    var backup = S.buildFullBackup(state);
    if (!S.hasAnyRecord(backup)) {
      A.fail();
      UI.toast('내보낼 기록이 없어요. 게임을 시작하거나 슬롯에 저장한 뒤 다시 시도해 주세요.');
      return;
    }
    A.open();
    var text = JSON.stringify(backup, null, 2);
    S.downloadFullBackup(state, text);
    /* v0.9.12 — 마지막 전체 백업 기록(날짜 · 크기 · 파일명)을 남긴다 */
    var at = backup.exportedAt || Date.now();
    var size = 0;
    try { size = new Blob([text]).size; } catch (e) { size = text.length; }
    var d = new Date(at);
    function p2(v) { return (v < 10 ? '0' : '') + v; }
    var fname = 'noah-maker-backup-' + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + '.json';
    S.recordFullBackup({ at: at, size: size, name: fname });
    UI.renderBackupLast();
    UI.toast('전체 백업 파일로 내보냈어요.');
  });
  $('#btn-full-restore').addEventListener('click', function () { $('#file-full-restore').click(); });
  $('#file-full-restore').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0];
    if (f) handleBackupFileInput(f, true);
    e.target.value = '';
  });
  
  var backupModalEl = document.getElementById('backup-modal');
  if (backupModalEl) {
    backupModalEl.addEventListener('click', function (e) {
      if (e.target.closest('[data-backup-modal-cancel]')) { A.click(); UI.closeBackupModal(); return; }
      if (e.target.closest('[data-backup-modal-ok]')) confirmBackupModal();
      if (e.target.closest('[data-backup-modal-close]')) { A.click(); UI.closeBackupModal(); }
    });
  }
  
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
    handleBackupFileInput(f, false);
    e.target.value = '';
  });

  $('#btn-reset').addEventListener('click', function () {
    if (!confirm('자동 저장과 슬롯 3개를 모두 지우고 처음부터 시작할까요?\n엔딩 도감과 추억 앨범은 그대로 남아요.')) return;
    S.clearAuto(); S.clearSlots();
    state = null;
    pending = { month: null, ending: null };
    refreshTitle();
    UI.show('title', { noPush: true });
    UI.toast('진행 기록을 지웠어요. 도감과 앨범은 남아 있어요.');
  });

  $('#btn-reset-all').addEventListener('click', function () {
    if (!confirm('엔딩 도감·추억 앨범까지 모두 지울까요?\n15종 엔딩과 모은 기억이 사라지고 되돌릴 수 없어요.')) return;
    S.clearAuto(); S.clearSlots(); S.archive.clear();
    if (S.clearGlobalPresets) S.clearGlobalPresets();
    if (S.clearLastFullBackup) S.clearLastFullBackup();
    state = null;
    pending = { month: null, ending: null };
    refreshTitle();
    UI.show('title', { noPush: true });
    UI.toast('도감·앨범·보관한 계획까지 모두 지웠어요.');
  });

  $('#btn-restart').addEventListener('click', function () {
    A.click();
    pending = { month: null, ending: null };
    UI.show('new');
    if (state) $('#input-name').value = state.name;
    refreshNewGame();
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
    setState: function (s) { state = s; if (S.adoptGlobalPresets) S.adoptGlobalPresets(state); save(); UI.planSync(state); UI.renderHome(state); },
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
      if (r.ok) { save(); checkAch(); }
      return r;
    },
    buy: function (id) { if (!state) return null; var r = G.buyItem(state, id); if (r.ok) { save(); checkAch(); } return r; },
    use: function (id) { if (!state) return null; var r = G.useItem(state, id); if (r.ok) { save(); checkAch(); } return r; },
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
    dungeon: function () { return G.dungeonStatus(state); },
    /* v0.7.3 — 회차 · 이어진 인연 · 인연 수첩 */
    loop: function () { return state ? G.loopOf(state) : null; },
    loopKickoff: function () { var r = G.loopKickoff(state); if (r && r.applied) save(); return r; },
    bonds: function () { return state ? G.bondBook(state) : null; },
    dungeonStart: function () { var r = G.dungeonStart(state); if (r.ok) { save(); checkAch(); } return r; },
    dungeonAct: function (id) { var r = G.dungeonAct(state, id); if (r.ok) { save(); checkAch(); } return r; },
    dungeonLeave: function () { var r = G.dungeonLeave(state); save(); checkAch(); return r; },
    /* v0.8.0 — 쓰다듬기·속마음·4주 예상 훅 */
    pet: function (noBonus) { if (!state) return null; var r = G.petNow(state, null, { noBonus: !!noBonus }); if (r.bonus) save(); checkAch(); return r; },
    whisper: function () { return state ? G.heartWhisper(state) : null; },
    preview: function (id) { return state ? G.previewAction(state, id || UI.selAction) : null; },
    plan: function (ids) {
      if (Array.isArray(ids)) {
        UI.plan = ids.slice(0, 4);
        if (state) { G.setMonthPlan(state, UI.plan); UI.plan = (state.monthPlan && state.monthPlan.actions) ? state.monthPlan.actions.slice() : []; save(); UI.updateSchedPlanBtn(state); }
      }
      return (UI.plan || []).slice();
    },
    /* v0.9.2 — 글로벌 프리셋·칸 자리 유지 훅 */
    globalPresets: function () { return S.globalPresets ? S.globalPresets() : []; },
    planFilled: function () { return G.planFilledCount ? G.planFilledCount(UI.plan || []) : 0; },
    /* v0.9.1 — 계획 저장·프리셋 훅 */
    monthPlan: function () { return state && state.monthPlan ? { week: state.monthPlan.week, actions: (state.monthPlan.actions || []).slice() } : null; },
    planPresets: function () { return state && Array.isArray(state.monthPresets) ? state.monthPresets.map(function (p) { return { name: p.name, actions: p.actions.slice() }; }) : []; },
    /* v0.9.2 — 업적 화면 필터 */
    setAchFilter: function (f) { UI.achFilter = (f === 'done' || f === 'todo') ? f : 'all'; if (state) UI.renderAchievements(state); return UI.achFilter; },
    achFilter: function () { return UI.achFilter; },
    planNotice: function () { return UI.planNotice ? { kind: UI.planNotice.kind, lines: UI.planNotice.lines.slice() } : null; },
    planSavePreset: function (name) { return UI.planSavePreset(state, name); },
    planLoadPreset: function (i) { return UI.planLoadPreset(state, i); },
    planDeletePreset: function (i) { return UI.planDeletePreset(state, i); },
    planLoadLast: function () { return UI.planLoadLast(state); },
    planSync: function () { return UI.planSync(state); },
    lastMonthPlan: function () { var lp = state && state.lastMonthPlan; return lp ? { actions: lp.actions.slice(), week: lp.week, monthKey: lp.monthKey } : null; },
    planPreview: function (ids) { return state ? G.previewPlan(state, ids || UI.plan || []) : null; },
    planOpen: function () { return UI.planOpen(state); },
    planAdd: function (id) { return UI.planAdd(state, id); },
    /* v0.9.14 — ✨ 추천 일정 훅 */
    planRecommend: function () { if (!state) return null; var r = UI.planRecommend(state); if (r && r.ok && r.addedCount) save(); return r; },
    planRec: function () { return UI.planRec ? { line: UI.planRec.line, added: UI.planRec.added.slice(), week: UI.planRec.week } : null; },
    /* v0.8.2 — 한 달 계획 칸 고르기 · 한 번에 실행 */
    planSlot: function (i) { return UI.planSlotOpen(state, i); },
    planKind: function (k) { return UI.planKind(state, k); },
    planSet: function (i, id) { return UI.planSet(state, i, id); },
    planRun: function (opts) { return runPlanNow(opts || {}); },
    monthRunInfo: function () { return monthRunInfo(); },
    outing: function (id) {
      if (!state) return null;
      turnSnap = snapshotTurn();
      var res = G.executeOuting(state, id);
      if (res.ok) { save(); pending.month = res.month || null; pending.ending = res.ending || null; checkAch(); }
      return res;
    },
    npcTalk: function (id) { var r = state ? G.npcTalk(state, id) : null; if (r && r.ok) { if (r.birthday) birthdayAlbum(r.npc, r.line); save(); checkAch(); } return r; },
    npcGift: function (id, item) { var r = state ? G.npcGift(state, id, item) : null; if (r && r.ok) { if (r.birthday) birthdayAlbum(r.npc, r.line); save(); checkAch(); } return r; },
    npcStage: function (id, idx) { var r = state ? G.npcStageChoose(state, id, idx) : null; if (r && r.ok) { save(); checkAch(); } return r; },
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
      if (r.ok) { save(); checkAch(); }
      return r;
    },
    /* v0.8.1 — 주말 이벤트 훅 (홈 카드) */
    setWeekendChance: function (v) { weekendChanceOverride = (typeof v === 'number') ? v : null; return weekendChanceOverride; },
    rollWeekend: function (chance) {
      return state ? G.rollWeekendEvent(state, Math.random, typeof chance === 'number' ? chance : 1) : null;
    },
    weekendPending: function (id) {
      if (!state) return null;
      var ev = null;
      (D.WEEKEND_EVENTS || []).forEach(function (e) { if (e.id === id) ev = e; });
      if (!ev) return null;
      state.flags.weekendPending = { id: id, week: state.week };
      state.flags.weekendResult = null;
      save();
      UI.renderHome(state);
      return ev;
    },
    weekendChoose: function (i) {
      if (!state) return null;
      var ev = G.pendingWeekend(state);
      if (!ev) return null;
      var r = G.chooseWeekendEvent(state, ev, i);
      if (r.ok) { save(); checkAch(); UI.renderHome(state); }
      return r;
    },
    weekendClose: function () {
      if (!state) return null;
      state.flags.weekendResult = null;
      save();
      UI.renderHome(state);
      return true;
    },
    weekendInfo: function () {
      var card = document.getElementById('home-weekend');
      return {
        pending: state ? (G.pendingWeekend(state) || {}).id || null : null,
        result: state ? (G.weekendResultOf(state) || {}).id || null : null,
        recent: state ? (G.worldOf(state).weekend || []).slice() : [],
        done: state ? (state.flags.weekendDone || 0) : 0,
        week: state ? state.week : null,
        cardShown: !!(card && !card.hidden),
        choices: document.querySelectorAll('#home-weekend [data-weekend-choice]').length,
        outcomeShown: !!(document.getElementById('home-weekend-outcome') && !document.getElementById('home-weekend-outcome').hidden)
      };
    },
    /* v0.9.13 — 생일 훅 (NPC 생일 · 노아 생일) */
    birthday: function (id) { return state ? (id ? G.npcBirthday(state, id) : G.noahBirthday(state)) : null; },
    celebrateBirthday: function () {
      if (!state) return null;
      var r = G.celebrateNoahBirthday(state);
      if (r.ok) { noahBirthdayAlbum(); save(); UI.renderHome(state); }
      return r;
    },
    festival: function (id) { UI.tourMode = false; if (id) UI.fest = id; go('festival'); return UI.fest; },
    tournament: function (id) { if (id) UI.tourId = id; UI.tourMode = true; go('festival'); return UI.tourId; },
    tourDue: function () { return state ? ((G.tournamentDue(state) || {}).id || null) : null; },
    festivalDue: function () { return state ? G.festivalDue(state) : null; },
    /* v0.9.19 — 지도 다가오는 일정 훅 (v0.9.21 — 지난 일정 훅 past · v0.9.22 — past(year, limit) · pastAll · pastSummary
       v0.9.23 — pastFiltered(year, filter) · pastCounts(year) · v0.9.24 — recap(year?) 3년 회고 · v0.9.25 — recapGo(year) 회고 → 지난 일정 이동
       v0.9.26 — recapBadge(year, kind) 회고 배지 → 지난 일정 필터 이동 · endingRecapToggle(open?) 결말 연차별 요약 접기/펼치기
       v0.9.27 — pastKindFiltered(year, kind, filter) · pastKindCounts(year) 종류별 필터) */
    upcoming: function (limit) { return state ? G.upcomingEvents(state, limit == null ? 10 : limit) : []; },
    past: function (year, limit) { return state ? G.pastEvents(state, year, limit == null ? 50 : limit) : []; },
    pastAll: function (year) { return state ? G.pastAll(state, year) : []; },
    pastSummary: function (year) { return state ? G.pastYearSummary(state, year) : null; },
    pastFiltered: function (year, filter) { return state ? G.pastFilterList(state, year, filter) : []; },
    pastCounts: function (year) { return state ? G.pastFilterCounts(state, year) : null; },
    pastKindFiltered: function (year, kind, filter) { return state ? G.pastKindFilterList(state, year, kind, filter) : []; },
    pastKindCounts: function (year) { return state ? G.pastKindCounts(state, year) : null; },
    recap: function (year) {
      if (!state) return null;
      var r = G.threeYearRecap(state);
      if (!r) return null;
      if (year == null) return r;
      var y = parseInt(year, 10);
      for (var i = 0; i < r.years.length; i++) if (r.years[i].year === y) return r.years[i];
      return null;
    },
    recapGo: function (year) { return state ? UI.goPastYear(state, year) : null; },
    recapBadge: function (year, kind) { return state ? UI.goRecapBadge(state, year, kind) : null; },
    endingRecapToggle: function (open) {
      if (open === undefined) return UI.endingRecapOpen;
      UI.endingRecapOpen = !!open;
      if (state) UI.renderEndingYearRecap(state);
      UI.syncEndingRecap();
      return UI.endingRecapOpen;
    },
    /* v0.9.28 — 결말 연차별 요약 줄 → 연차 회고 읽기 전용 시트 훅
       v0.9.29 — yearRecapKindPick(kind) 시트 안 종류별 필터 칩 훅
       v0.9.30 — yearRecapFilterPick(filter) 시트 안 참가 여부 필터 칩 훅
       v0.9.31 — yearRecapDetailOpen(kind, id) · yearRecapDetailClose() · yearRecapDetailIsOpen() 상세 훅
       v0.9.32 — pastDetailOpen(kind, id) 지도 「지난 일정」 줄에서 여는 같은 상세 훅
       v0.9.33 — recapDetailOpen(year, kind, id) · recapPastToggle(year) 「3년 회고」 연차 카드 접이 · 상세 훅
       v0.9.34 — recapDetailStep(dir) 상세의 이전(-1) · 다음(1) 일정 이동 훅 */
    endingRecapGo: function (year) { return state ? UI.openYearRecap(state, year) : null; },
    yearRecapPick: function (year) { return state ? UI.pickYearRecapYear(state, year) : null; },
    yearRecapKindPick: function (kind) { return state ? UI.pickYearRecapKind(state, kind) : null; },
    yearRecapFilterPick: function (filter) { return state ? UI.pickYearRecapFilter(state, filter) : null; },
    yearRecapDetailOpen: function (kind, id) { return state ? UI.openYearRecapDetail(state, kind, id) : null; },
    yearRecapDetailClose: function () { return UI.hideYearRecapDetail(); },
    yearRecapDetailIsOpen: function () { return UI.yearRecapDetailIsOpen(); },
    pastDetailOpen: function (kind, id) { return state ? UI.openPastDetail(state, kind, id) : null; },
    recapDetailOpen: function (year, kind, id) { return state ? UI.openRecapDetail(state, year, kind, id) : null; },
    recapPastToggle: function (year) { return UI.toggleRecapPast(year); },
    recapDetailStep: function (dir) { return state ? UI.moveRecapDetail(state, dir) : null; },
    /* v0.9.35 — 「관련 화면 보기」 후 지도 복귀 훅: 막대 정보 · 「그 줄로 가기」 · 「✕」 (v0.9.36 — mapReturnReopen 상세 1탭 재열기 · v0.9.37 — direct · week) */
    mapReturnInfo: function () {
      var mr = UI.mapReturn;
      var box = document.getElementById('map-return');
      return {
        active: !!mr, armed: mr ? !!mr.armed : false, restored: mr ? !!mr.restored : false,
        direct: mr ? !!mr.direct : false, week: mr && mr.week != null ? mr.week : null,
        source: mr ? mr.source : null, year: mr ? mr.year : null, kind: mr ? mr.kind : null, id: mr ? mr.id : null,
        dest: mr ? mr.dest : '', target: mr ? mr.target : '',
        barHidden: box ? box.hidden : null,
        title: (document.getElementById('map-return-title') || {}).textContent || '',
        sub: (document.getElementById('map-return-sub') || {}).textContent || '',
        live: (document.getElementById('map-return-live') || {}).textContent || ''
      };
    },
    mapReturnGo: function () { return UI.goMapReturn(state); },
    mapReturnReopen: function () { return UI.reopenMapReturn(state); },
    mapReturnClose: function () { return UI.clearMapReturn(); },
    yearRecapClose: function () { return UI.hideYearRecap(); },
    yearRecapOpen: function () { return UI.yearRecapIsOpen(); },
    festTap: function (acc) { return finishFestival(typeof acc === 'number' ? acc : 1); },
    mgInfo: function () { return fest.game ? fest.game.info() : null; },
    mgPress: function (v) {
      if (!fest.game) return null;
      if (fest.game.press) fest.game.press(v);
      else if (fest.game.pressStep) fest.game.pressStep(v);
      else if (fest.game.tap) fest.game.tap();
      return fest.game.info();
    },
    heart: function () { return state ? G.heartLine(state) : null; },
    setEventChance: function (v) { eventChanceOverride = (typeof v === 'number') ? v : null; return eventChanceOverride; },
    careStatus: function () { return state ? G.careStatus(state) : null; },
    dressing: function () { return state ? G.dressSummary(state) : null; },
    equipOutfit: function (id) { if (!state) return null; var r = G.equipOutfit(state, id); if (r.ok) save(); return r; },
    equipAcc: function (id) { if (!state) return null; var r = G.equipAcc(state, id); if (r.ok) save(); return r; },
    place: function (id) { if (!state) return null; var r = G.placeFurniture(state, id); if (r.ok) { save(); checkAch(); } return r; },
    dream: function () { return state ? G.dreamBoard(state) : null; },
    dreamSort: function (s) {
      if (s === undefined) return (window.NM_UI && window.NM_UI.dreamSortNow) ? window.NM_UI.dreamSortNow() : 'near';
      window.NM_UI.dreamSort = (s === 'default' || s === 'met' || s === 'near') ? s : 'near';
      if (state) UI.renderDream(state);
      return window.NM_UI.dreamSortNow();
    },
    dreamPin: function (id) {
      if (!state) return null;
      var r = G.setDreamPin(state, id);
      if (r.ok) { save(); UI.renderDream(state); UI.renderHome(state); }
      return r;
    },
    furnTap: function (id) {
      var r = UI.furnTapped(id);
      if (r && state) { UI.touchLine(state, r.line); UI.furnFx(id); }
      return r;
    },
    archive: function () { return S.archive.load(); },
    archiveClear: function () { S.archive.clear(); return S.archive.load(); },
    archiveCard: function (card) { return S.archive.addAlbum(card || {}); },
    endingCandidates: function () { return state ? G.endingCandidates(state) : []; },
    chooseEnding: function (id) {
      if (!state) return null;
      var r = G.chooseEnding(state, id);
      if (r.ok) { pending.ending = null; graduation(r.ending.id); }
      return r;
    },
    graduation: function (id) { if (state) graduation(id || state.ending || 'ordinary'); return S.archive.load(); },
    newPlus: function (name) {
      state = G.createPlusState(name || '노아', G.loopNumber(true));
      if (S.adoptGlobalPresets) S.adoptGlobalPresets(state);
      UI.planSync(state);
      var kick = G.loopKickoff(state);
      pending = { month: null, ending: null }; save(); UI.renderHome(state); checkAch();
      return { gold: state.gold, plus: state.plus, stats: state.stats, loop: G.loopOf(state), kickoff: kick };
    },
    illness: function () { return state ? state.illness : null; },
    inventory: function () { return state ? state.inventory : null; },
    week: function () { return state ? state.week : null; },
    goto: function (name) { go(name); },
    turn: function (id) {
      if (!state) return null;
      var res = G.executeTurn(state, id);
      if (res.ok) { UI.planSync(state); save(); pending.month = res.month || null; pending.ending = res.ending || null; checkAch(); }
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
      UI.planSync(state);
      UI.renderHome(state);
      checkAch();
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
      if (S.adoptGlobalPresets) S.adoptGlobalPresets(state);
      save();
      UI.planSync(state);
      UI.lastLine = G.pickLine(state);
      UI.renderHome(state);
      return out.ending;
    },
    /* v0.7.2 — 도감 상세·배경음악 미리 듣기 훅 */
    codex: function (id, tab) { return UI.showCodexDetail(id, tab); },
    codexClose: function () { return UI.hideCodexDetail(); },
    codexOpen: function () { return UI.codexOpen(); },
    /* v0.9.3 — 1년 뒤 후일담 편지 · 결말 상세 탭 · 이번 3년의 기록 */
    codexTab: function (tab) { return UI.setCodexTab(tab); },
    epilogue: function (id) { return UI.showEpilogue(id); },
    epilogueClose: function () { return UI.hideEpilogue(); },
    epilogueOpen: function () { return UI.epilogueOpen(); },
    /* v0.9.4 — 노아의 일기 훅 */
    diary: function () { return state && Array.isArray(state.diary) ? JSON.parse(JSON.stringify(state.diary)) : []; },
    diaryCount: function () { return state && Array.isArray(state.diary) ? state.diary.length : 0; },
    diaryOpen: function () { return state ? UI.openDiary(state) : { ok: false }; },
    diaryClose: function () { return UI.hideDiary(); },
    diaryIsOpen: function () { return UI.diaryIsOpen(); },
    diaryFilter: function (year, season, mood) {
      if (!state) return null;
      if (year !== undefined) UI.setDiaryFilter('year', year, state);
      if (season !== undefined) UI.setDiaryFilter('season', season, state);
      if (mood !== undefined) UI.setDiaryFilter('mood', mood, state);
      return { year: UI.diaryYear, season: UI.diarySeason, mood: UI.diaryMood, shown: UI.diaryFiltered(state).length };
    },
    diarySearch: function (q) {
      if (!state) return null;
      UI.diaryQuery = (q == null ? '' : String(q)).slice(0, 30);
      UI.syncDiarySearchInput();
      UI.renderDiary(state);
      return { query: UI.diaryQuery, shown: UI.diaryFiltered(state).length };
    },
    diarySummary: function () { return UI.diarySummary(state); },
    diaryState: function () { return { year: UI.diaryYear, season: UI.diarySeason, mood: UI.diaryMood, query: UI.diaryQuery, shown: UI.diaryFiltered(state).length }; }, 
    /* v0.9.5 — 성장 그래프 훅 */
    statHistory: function () { return state && Array.isArray(state.statHistory) ? JSON.parse(JSON.stringify(state.statHistory)) : []; },
    statHistoryCount: function () { return state && Array.isArray(state.statHistory) ? state.statHistory.length : 0; },
    statSeries: function (key, period) { return state ? G.statSeries(state, key, { period: period || UI.graphPeriod }) : null; },
    graphStat: function (key) { if (!state) return null; return key === undefined ? UI.graphStat : UI.setGraphStat(key, state); },
    graphPeriod: function (period) { if (!state) return null; return period === undefined ? UI.graphPeriod : UI.setGraphPeriod(period, state); },
    lastWeekTopGrowth: function () { return state ? G.lastWeekTopGrowth(state) : null; },
    record: function () { return state ? G.graduationRecord(state) : null; },
    /* v0.9.6 — 결말 카드(1080×1440 PNG) 훅 */
    cardData: function (id) { return UI.endingCardData(id || (state && state.ending) || UI.endingEpId, state); },
    cardPreview: function (id) { return UI.openCardSheet(id || (state && state.ending) || UI.endingEpId, state); },
    cardClose: function () { return UI.hideCardSheet(); },
    cardOpen: function () { return UI.cardOpen(); },
    cardInfo: function () { return UI.cardInfo(); },
    cardSave: function () { return UI.saveCardPng(); },
    cardShare: function () { return UI.shareCard(); },
    cardCanShare: function () { return UI.canSystemShare(); },
    bgmPreview: function (key) {
      var ok = A.previewTheme(key);
      if (ok && state) { G.markCounter(state, 'bgm', 1); checkAch(); }
      UI.renderSettings(state, settings);
      return { ok: ok, key: A.previewKey, theme: A.themeLabel(), notes: A.notesScheduled };
    },
    /* v0.9.0 — 업적 훅 */
    achievements: function () { return state ? G.achievementList(state) : []; },
    achSummary: function () { return state ? G.achievementSummary(state) : null; },
    checkAch: function (opts) { return checkAch(opts || {}); },
    achTitle: function (id) { return state ? G.setAchievementTitle(state, id) : null; },
    bgmStop: function () {
      var r = A.clearPreview();
      UI.renderSettings(state, settings);
      return { ok: r, key: A.previewKey, theme: A.themeLabel() };
    },
    bgmInfo: function () {
      return {
        preview: A.previewKey, theme: A.themeLabel(), themeKey: A.themeKey,
        notes: A.notesScheduled, started: A.started,
        ctx: A.ctx ? A.ctx.state : null, bgm: settings.bgm, sfx: settings.sfx,
        gain: A.bgmGain ? Math.round(A.bgmGain.gain.value * 1000) / 1000 : null,
        rows: document.querySelectorAll('#bgm-preview-list .bgm-row').length
      };
    },
    /* v0.9.7 — 저장 슬롯 3개 훅 */
    slots: function () {
      var out = [];
      var n = S.SLOT_COUNT || 3;
      for (var i = 0; i < n; i++) out.push(S.slotInfo(i));
      return out;
    },
    slotKey: function (i) { return S.slotKey((parseInt(i, 10) || 1) - 1); },
    slotSave: function (i) { return S.saveSlot(state, (parseInt(i, 10) || 1) - 1); },
    slotAction: function (kind, i) {
      var idx = (parseInt(i, 10) || 1) - 1;
      var info = S.slotInfo(idx);
      if (kind === 'save') {
        if (!state) return { ok: false, reason: 'no-state' };
        if (info) { UI.openSlotConfirm('save', info, slotCurrentInfo()); return { ok: true, modal: true }; }
        return doSlotSave(idx, true);
      }
      if (!info) return { ok: false, reason: 'empty' };
      UI.openSlotConfirm(kind, info, slotCurrentInfo());
      return { ok: true, modal: true };
    },
    slotModal: function () { return UI.slotModalInfo(); },
    slotModalOk: function () { return confirmSlotModal(); },
    slotModalCancel: function () { return UI.closeSlotModal(); },
    /* v0.9.11 — 슬롯 이름 · 전체 기록 백업 훅 */
    slotName: function (i) { return S.slotName((parseInt(i, 10) || 1) - 1); },
    slotRename: function (i, name) {
      var r = S.renameSlot((parseInt(i, 10) || 1) - 1, name);
      if (r.ok) UI.renderSlots(state);
      return r;
    },
    slotClearName: function (i) {
      var r = S.clearSlotName((parseInt(i, 10) || 1) - 1);
      if (r.ok) UI.renderSlots(state);
      return r;
    },
    slotRenameModal: function () { return UI.slotRenameModalInfo(); },
    slotRenameOk: function () { return confirmSlotRename(); },
    slotRenameCancel: function () { return UI.closeSlotRenameModal(); },
    slotRenameClear: function () { return doSlotRenameClear(); },
    fullBackup: function () { return S.buildFullBackup(state); },
    fullBackupJson: function () { return S.exportFullJson(state); },
    parseBackup: function (text) {
      var r = S.parseImport(text);
      if (!r.ok) return r;
      if (r.kind === 'full') {
        return {
          ok: true, kind: 'full',
          progress: r.progress ? { name: r.progress.name, week: r.progress.week } : null,
          endings: Object.keys(r.archive.endings).length,
          album: r.archive.album.length,
          achievements: Object.keys(r.archive.achievements).length,
          title: r.archive.title,
          presets: r.planPresets.length,
          slots: r.slots.map(function (x) { return x ? { name: x.name, week: x.state.week } : null; }),
          skippedSlots: r.skippedSlots, dropped: r.dropped
        };
      }
      return { ok: true, kind: 'progress', progress: { name: r.state.name, week: r.state.week } };
    },
    backupModal: function () { return UI.backupModalInfo(); },
    backupModalOk: function () { return confirmBackupModal(); },
    backupModalCancel: function () { return UI.closeBackupModal(); },
    backupImportText: function (text, fileName, size) {
      var r = S.parseImport(text);
      if (!r.ok) { A.fail(); UI.toast(r.reason); return r; }
      openBackupConfirm(r, { fileName: fileName || '', fileSize: size || text.length });
      return { ok: true, modal: true, kind: r.kind };
    },
    /* v0.9.12 — 도움말 · 마지막 전체 백업 훅 */
    helpOpen: function () { return UI.current === 'help'; },
    helpShow: function () { if (UI.current !== 'help') openHelp(); return UI.current; },
    helpClose: function () { if (UI.current === 'help') closeHelp(); return UI.current; },
    helpState: function () { return UI.helpState ? UI.helpState() : null; },
    helpSection: function (id) {
      var list = UI.helpSections();
      if (id === undefined) return list.map(function (s) { return { id: s.id, cat: s.cat, title: s.title }; });
      var s = list.filter(function (x) { return x.id === id; })[0];
      return s ? { id: s.id, cat: s.cat, title: s.title, text: s.text } : null;
    },
    helpToggle: function (id) { return UI.toggleHelp(id); },
    helpQuery: function (q) { if (q === undefined) return UI.helpQuery || ''; return UI.setHelpQuery(q, true); },
    helpCat: function (cat) { if (cat === undefined) return UI.helpCat || 'all'; return UI.setHelpCat(cat); },
    lastBackup: function () { return S.lastFullBackup ? S.lastFullBackup() : null; },
    /* v0.9.8 — 꾸미기 프리셋 (내 코디 · 내 방) 훅 */
    outfitPresets: function () { return state && Array.isArray(state.outfitPresets) ? JSON.parse(JSON.stringify(state.outfitPresets)) : []; },
    roomPresets: function () { return state && Array.isArray(state.roomPresets) ? JSON.parse(JSON.stringify(state.roomPresets)) : []; },
    outfitPresetSave: function (name) { if (!state) return null; var r = G.saveOutfitPreset(state, name); if (r.ok) { UI.outfitPresetName = ''; save(); UI.renderDress(state); } return r; },
    roomPresetSave: function (name) { if (!state) return null; var r = G.saveRoomPreset(state, name); if (r.ok) { UI.roomPresetName = ''; save(); UI.renderDress(state); } return r; },
    outfitPresetApply: function (i) { if (!state) return null; var r = G.applyOutfitPreset(state, i); if (r.ok) { save(); UI.renderDress(state); } return r; },
    roomPresetApply: function (i) { if (!state) return null; var r = G.applyRoomPreset(state, i); if (r.ok) { save(); UI.renderDress(state); checkAch(); } return r; },
    dressModal: function () { return UI.dressModalInfo(); },
    dressModalOk: function () { return confirmDressModal(); },
    dressModalCancel: function () { return UI.closeDressModal(); },
    /* v0.9.10 — 프리셋 이름 변경 · 업적 검색 훅 */
    outfitPresetRename: function (i, name) { if (!state) return null; var r = G.renameOutfitPreset(state, i, name); if (r.ok) { save(); UI.renderDress(state); } return r; },
    roomPresetRename: function (i, name) { if (!state) return null; var r = G.renameRoomPreset(state, i, name); if (r.ok) { save(); UI.renderDress(state); } return r; },
    presetRenameModal: function () { return UI.presetRenameModalInfo(); },
    presetRenameOk: function () { return confirmPresetRename(); },
    presetRenameCancel: function () { return UI.closePresetRenameModal(); },
    setAchQuery: function (q) { return setAchQuery(q, true); },
    achQuery: function () { return UI.achQuery || ''; },
    save: save,
    clear: function () { S.clearAuto(); S.clearSlots(); },
    openEnding: function (id) {
      if (!state) state = G.createState('노아');
      pending.ending = { id: id, grade: G.gradeOf(state) };
      showEnding(pending.ending);
    }
  };
})();
