/* =========================================================
   NOAH MAKER — 화면 렌더링
   ========================================================= */
(function (global) {
  'use strict';

  var D = global.NM_DATA;
  var G = global.NM_GAME;
  var B = D.BALANCE;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function statName(k) {
    for (var i = 0; i < D.STATS.length; i++) if (D.STATS[i].key === k) return D.STATS[i].name;
    return k;
  }
  function pct(v) { return Math.round(v * 100); }

  var UI = {
    current: null,
    prevStack: [],
    selKind: 'edu',
    selAction: null,
    lastLine: null,

    show: function (name, opts) {
      opts = opts || {};
      if (!opts.noPush && UI.current && UI.current !== name) UI.prevStack.push(UI.current);
      if (opts.noPush) UI.prevStack = [];
      UI.current = name;
      $all('[data-screen]').forEach(function (s) { s.hidden = s.getAttribute('data-screen') !== name; });
      var withTabs = ['main', 'stats', 'bag', 'map'];
      var tabbar = document.querySelector('.tabbar');
      if (tabbar) tabbar.hidden = withTabs.indexOf(name) < 0;
      $all('.tab').forEach(function (t) {
        t.classList.toggle('is-active', t.getAttribute('data-tab') === name);
      });
      var el = $('[data-screen="' + name + '"]');
      if (el) el.scrollTop = 0;
      var sc = el && el.querySelector('.page-scroll, .home-scroll, .ending-scroll');
      if (sc) sc.scrollTop = 0;
    },

    back: function () {
      var p = UI.prevStack.pop() || 'main';
      UI.show(p, { noPush: true });
    },

    /* ---------------- HOME ---------------- */
    renderHome: function (state) {
      var d = G.dateOf(state.week);
      $('#home-year').textContent = d.year + '년차';
      $('#home-date').textContent = d.month + '월 ' + d.weekOfMonth + '주';
      $('#home-gold').textContent = state.gold;
      $('#home-season').textContent = d.season;
      $('#home-status').textContent = G.statusLabel(state);
      $('#home-face').src = G.faceFor(state);
      if (!UI.lastLine) UI.lastLine = G.pickLine(state);
      $('#home-line').textContent = UI.lastLine;

      var s = state.stats;
      UI.setGauge('fatigue', s.fatigue);
      UI.setGauge('stress', s.stress);
      UI.setGauge('happy', s.happiness);

      var keys = ['intel', 'sense', 'charm', 'stamina'];
      $('#home-chips').innerHTML = keys.map(function (k) {
        return '<div class="chip"><span>' + statName(k) + '</span><b>' + Math.round(s[k]) + '</b></div>';
      }).join('') +
        '<button class="chip chip--link" data-go="stats">능력치 12종 전체 보기 →</button>';

      var cost = B.livingCost + B.livingStep * (d.year - 1);
      $('#month-title').textContent = d.year + '년차 ' + d.month + '월';
      $('#month-week').textContent = '4주 중 ' + d.weekOfMonth + '주';
      var dots = '';
      for (var i = 1; i <= 4; i++) dots += '<i class="' + (i <= d.weekOfMonth ? 'on' : '') + '"></i>';
      $('#month-dots').innerHTML = dots;
      $('#month-foot').textContent = '이번 달 생활비 ' + cost + ' G · 평가까지 ' + (5 - d.weekOfMonth) + '주';

      if (state.week > 144) {
        $('#btn-plan').textContent = '결말 보기';
      } else {
        $('#btn-plan').textContent = '이번 주 일정 짜기';
      }

      var talkBtn = $('#btn-talk');
      $('#talk-state').textContent = state.flags.talkedWeek ? '이번 주 완료' : '이번 주 1회';
      talkBtn.disabled = !!state.flags.talkedWeek;

      var lastEl = document.getElementById('home-last');
      if (lastEl) {
        var h = state.history && state.history.length ? state.history[state.history.length - 1] : null;
        if (h) {
          var act = D.ACTION_MAP[h.action];
          lastEl.hidden = false;
          document.getElementById('last-action').textContent = act ? act.name : h.action;
          var parts = [];
          if (h.forced) parts.push('자동 휴식');
          else if (act && act.baseRate < 1) parts.push(h.success ? '성공' : '아쉬움');
          else parts.push('완료');
          var dl = h.deltas || {};
          var order = ['intel', 'stamina', 'sense', 'creativity', 'charm', 'morality', 'social', 'confidence', 'happiness', 'affection'];
          var picked = order.filter(function (k) { return dl[k]; })
            .sort(function (a, b) { return Math.abs(dl[b]) - Math.abs(dl[a]); })
            .slice(0, 2);
          if (!picked.length && dl.fatigue) picked = ['fatigue'];
          picked.forEach(function (k) {
            var v = Math.round(dl[k] * 10) / 10;
            parts.push(statName(k) + ' ' + (v > 0 ? '+' : '') + v);
          });
          if (h.gold) parts.push('소지금 ' + (h.gold > 0 ? '+' : '') + h.gold + ' G');
          document.getElementById('last-result').textContent = parts.join(' · ');
        } else {
          lastEl.hidden = false;
          lastEl.querySelector('.last-card__label').textContent = 'TIP';
          document.getElementById('last-action').textContent = '아직 일정을 정하지 않았어요';
          document.getElementById('last-result').textContent = '카페 알바로 돈을 벌고, 학문·음악으로 능력을 올려 보세요.';
        }
      }

      var note = '';
      if (state.week > 144) note = '3년이 끝났어요. 결말을 확인해 보세요.';
      else if (s.fatigue >= 100) note = '피로가 100이에요. 다음 일정은 자동으로 휴식이 됩니다.';
      else if (s.fatigue >= 80) note = '피로가 높아요. 쉬어 주지 않으면 성공률이 크게 떨어져요.';
      else if (s.stress >= 80) note = '스트레스가 위험해요. 100이 되면 병원비가 나가요.';
      else if (state.gold < cost) note = '생활비(' + cost + ' G)보다 소지금이 적어요. 알바로 돈을 벌어 두세요.';
      $('#home-note').textContent = note;
    },

    setGauge: function (kind, v) {
      var bar = $('#g-' + kind);
      var val = $('#g-' + kind + '-val');
      if (bar) bar.style.width = Math.max(0, Math.min(100, v)) + '%';
      if (val) val.textContent = Math.round(v);
    },

    touchLine: function (state) {
      UI.lastLine = G.pickLine(state);
      $('#home-line').textContent = UI.lastLine;
      var b = $('#home-bubble');
      b.classList.remove('is-pop');
      void b.offsetWidth;
      b.classList.add('is-pop');
    },

    /* ---------------- SCHEDULE ---------------- */
    renderSchedule: function (state) {
      var d = G.dateOf(state.week);
      $('#sched-date').textContent = d.month + '월 ' + d.weekOfMonth + '주';
      $('#sched-gold').textContent = state.gold;
      $all('#sched-seg .seg__btn').forEach(function (b) {
        b.classList.toggle('is-active', b.getAttribute('data-kind') === UI.selKind);
      });
      var list = UI.selKind === 'edu' ? D.EDU : UI.selKind === 'job' ? D.JOB : D.REST;
      var html = list.map(function (a) {
        var locked = a.cost > state.gold;
        var rate = G.rateFor(state, a);
        var gains = Object.keys(a.gains).map(function (k) {
          var v = a.gains[k];
          return '<span class="tag ' + (v > 0 ? 'up' : 'down') + '">' + statName(k) + ' ' + (v > 0 ? '+' : '') + (Math.round(v * 10) / 10) + '</span>';
        }).join('');
        var body = '';
        if (a.fatigue) body += '<span class="tag ' + (a.fatigue > 0 ? 'down' : 'up') + '">피로 ' + (a.fatigue > 0 ? '+' : '') + a.fatigue + '</span>';
        if (a.stress) body += '<span class="tag ' + (a.stress > 0 ? 'down' : 'up') + '">스트레스 ' + (a.stress > 0 ? '+' : '') + a.stress + '</span>';
        var costTxt = a.pay ? '+' + a.pay + ' G' : (a.cost ? '-' + a.cost + ' G' : '무료');
        var costCls = a.pay ? 'cost--free' : (a.cost ? 'cost--pay' : 'cost--free');
        var rateTxt = rate >= 1 ? '성공 확정' : '성공률 ' + pct(rate) + '%';
        return '<button class="act-card' + (UI.selAction === a.id ? ' is-sel' : '') + (locked ? ' is-locked' : '') + '" data-action="' + a.id + '">' +
          '<img class="act-card__img" src="' + a.icon + '" alt="">' +
          '<span class="act-card__body">' +
            '<span class="act-card__top"><span class="act-card__name">' + a.name + '</span>' +
              '<span class="act-card__cost ' + costCls + '">' + costTxt + '</span></span>' +
            '<span class="act-card__desc">' + a.desc + '</span>' +
            '<span class="act-card__meta">' + gains + body +
              '<span class="tag rate">' + rateTxt + '</span>' + (locked ? '<span class="tag down">소지금 부족</span>' : '') +
            '</span>' +
          '</span></button>';
      }).join('');
      $('#sched-list').innerHTML = html;

      var sel = UI.selAction ? D.ACTION_MAP[UI.selAction] : null;
      var info = $('#sched-info');
      var btn = $('#btn-exec');
      if (sel) {
        var costTxt = sel.cost ? sel.cost + ' G를 쓰고 ' : (sel.pay ? '' : '');
        var payTxt = sel.pay ? '약 ' + Math.round(sel.pay * 0.45) + '~' + sel.pay + ' G를 벌어요' : '';
        info.innerHTML = '<b>' + esc(sel.name) + '</b> · ' + (sel.kind === 'job' ? payTxt : (sel.cost ? costTxt + '진행해요' : '진행해요'));
        btn.disabled = false;
        btn.textContent = '실행하기';
      } else {
        info.textContent = '카드를 골라 주세요';
        btn.disabled = true;
        btn.textContent = '실행하기';
      }
      if (state.stats.fatigue >= 100) {
        info.innerHTML = '<b>피로 100</b> · 이번 주는 자동으로 휴식합니다';
      }
    },

    /* ---------------- RESULT ---------------- */
    renderResult: function (res, state) {
      var a = res.action;
      $('#result-face').src = G.faceForEvent(a.kind, res.success);
      $('#result-kicker').textContent = G.dateLabel(res.week) + ' · ' + D.KIND_LABEL[a.kind];
      $('#result-title').textContent = a.name + (res.forced ? ' (자동 휴식)' : '');
      var v = $('#result-verdict');
      if (res.forced) { v.textContent = '피로가 가득해 쉬었어요'; v.classList.remove('is-fail'); }
      else if (a.baseRate >= 1) { v.textContent = '잘 쉬었어요'; v.classList.remove('is-fail'); }
      else if (res.success) { v.textContent = '성공!'; v.classList.remove('is-fail'); }
      else { v.textContent = '아쉬워요…'; v.classList.add('is-fail'); }

      var rows = [];
      if (res.goldDelta) {
        rows.push({ name: '소지금', v: res.goldDelta, suffix: ' G', neutral: true });
      }
      Object.keys(res.deltas).map(function (k) { return { name: statName(k), v: res.deltas[k], key: k }; })
        .sort(function (x, y) { return Math.abs(y.v) - Math.abs(x.v); })
        .forEach(function (r) { rows.push(r); });

      $('#result-deltas').innerHTML = rows.map(function (r) {
        var txt = (r.v > 0 ? '+' : '') + (Math.round(r.v * 10) / 10) + (r.suffix || '');
        var bad;
        if (r.neutral) bad = r.v < 0;
        else if (r.key === 'fatigue' || r.key === 'stress') bad = r.v > 0;
        else bad = r.v < 0;
        var cls = r.neutral ? 'neutral' : (bad ? 'down' : 'up');
        return '<div class="delta"><span>' + r.name + '</span><b class="' + cls + '">' + txt + '</b></div>';
      }).join('');

      function rg(kind, v) {
        var bar = $('#r-' + kind), val = $('#r-' + kind + '-val');
        if (bar) bar.style.width = Math.max(0, Math.min(100, v)) + '%';
        if (val) val.textContent = Math.round(v);
      }
      rg('fatigue', state.stats.fatigue);
      rg('stress', state.stats.stress);
      rg('happy', state.stats.happiness);

      var evBox = $('#result-event');
      var evText = '';
      if (res.hospital) {
        evText = '스트레스가 100이 되어 병원에 다녀왔어요. 병원비 ' + res.hospital.cost + ' G' + (res.hospital.short ? ' (가진 돈 전부)' : '') + '가 나갔어요.';
      } else if (res.event) {
        evText = res.event.text;
      }
      if (evText) { evBox.hidden = false; $('#result-event-text').textContent = evText; }
      else { evBox.hidden = true; }

      var line = '';
      if (res.forced) line = '피로가 100이라 이번 주는 자동으로 쉬었어요.';
      else if (a.kind === 'job') line = res.success ? '노아가 “일 끝났다!” 하며 웃었어요.' : '노아가 조금 지친 표정이에요. 다음엔 잘할 거예요.';
      else if (a.kind === 'rest') line = '노아가 “푹 쉬었어요.”라고 말했어요.';
      else line = res.success ? '노아가 한 뼘 자란 것 같아요.' : '오늘은 손에 잘 안 잡혔나 봐요.';
      if (state.stats.fatigue >= 100) line += ' 피로가 100이라 다음 주는 자동으로 쉬게 됩니다.';
      $('#result-line').textContent = line;

      var d2 = G.dateOf(res.week);
      var dots2 = '';
      for (var j = 1; j <= 4; j++) dots2 += '<i class="' + (j <= d2.weekOfMonth ? 'on' : '') + '"></i>';
      var rd = $('#result-dots');
      if (rd) rd.innerHTML = dots2;
      var rp = $('#result-progress-text');
      if (rp) {
        rp.textContent = res.month
          ? d2.month + '월이 끝났어요 · 결산을 확인하세요'
          : '이번 달 ' + d2.weekOfMonth + '/4주 · 평가까지 ' + (4 - d2.weekOfMonth) + '주';
      }

      var btn = $('#btn-next-week');
      btn.textContent = res.month ? '이번 달 결산 보기' : '다음 주로';
    },

    /* ---------------- SETTLE ---------------- */
    renderSettle: function (m, state) {
      $('#settle-kicker').textContent = m.year + '년차 ' + m.month + '월 결산';
      $('#settle-grade').textContent = m.grade;
      $('#settle-gold-before').textContent = m.before + ' G';
      $('#settle-cost').textContent = '-' + m.cost + ' G';
      $('#settle-gold-after').textContent = m.after + ' G';
      var gl = m.growth.length
        ? m.growth.map(function (g) {
            return '<li><span>' + g.name + '</span><b>+' + g.delta + '</b></li>';
          }).join('')
        : '<li><em>이번 달엔 오른 능력치가 거의 없어요.</em></li>';
      $('#settle-growth').innerHTML = gl;
      var c = m.comment;
      if (m.short) c = '생활비를 내지 못했어요. 소지금이 0이 되고 스트레스가 올랐습니다. ' + c;
      $('#settle-comment').textContent = c;
      $('#btn-settle-next').textContent = state.week > 48 * B.totalYears ? '3년의 결말 보기' : '다음 달로';
    },

    /* ---------------- STATS ---------------- */
    renderStats: function (state) {
      $('#stats-name').textContent = state.name;
      var d = G.dateOf(state.week);
      $('#stats-sub').textContent = d.year + '년차 ' + d.month + '월 ' + d.weekOfMonth + '주 · 3년 중 ' + Math.min(36, (d.year - 1) * 12 + d.month) + '개월';
      $('#stats-face').src = G.faceFor(state);
      function row(s) {
        var v = state.stats[s.key];
        var cls = s.key === 'fatigue' ? ' stat-row--cond' : s.key === 'stress' ? ' stat-row--stress' : s.key === 'happiness' ? ' stat-row--happy' : s.group === 'cond' ? ' stat-row--cond' : '';
        return '<li class="stat-row' + cls + '"><div class="stat-row__top"><span class="stat-row__name">' + s.name + '</span>' +
          '<span class="stat-row__val">' + Math.round(v) + ' / 100</span></div>' +
          '<div class="stat-row__bar"><i style="width:' + Math.max(0, Math.min(100, v)) + '%"></i></div>' +
          '<p class="stat-row__note">' + s.note + '</p></li>';
      }
      $('#stats-growth').innerHTML = D.STATS.filter(function (s) { return s.group === 'growth'; }).map(row).join('');
      $('#stats-condition').innerHTML = D.STATS.filter(function (s) { return s.group === 'cond'; }).map(row).join('');
    },

    /* ---------------- BAG ---------------- */
    renderBag: function (state) {
      $('#bag-gold').textContent = state.gold;
      var dd = G.dateOf(state.week);
      var cost = B.livingCost + B.livingStep * (dd.year - 1);
      $('#bag-living').textContent = (dd.weekOfMonth === 1 ? '이번 달' : '다음 달') + ' 생활비 ' + cost + ' G가 자동으로 나가요.';
      var rooms = [['spring', '봄'], ['summer', '여름'], ['autumn', '가을'], ['winter', '겨울']];
      $('#bag-rooms').innerHTML = rooms.map(function (r) {
        return '<figure><img src="assets/room/' + r[0] + '.jpg" alt="' + r[1] + ' 방"><figcaption>' + r[1] + '의 방</figcaption></figure>';
      }).join('');
    },

    /* ---------------- SETTINGS ---------------- */
    init: function () {
      var f = document.getElementById('fact-living');
      if (f) f.textContent = '매달 ' + B.livingCost + ' G (해마다 +' + B.livingStep + ')';
    },
    renderSettings: function (state, settings) {
      $('#vol-bgm').value = settings.bgm;
      $('#vol-sfx').value = settings.sfx;
      $('#vol-bgm-val').textContent = settings.bgm;
      $('#vol-sfx-val').textContent = settings.sfx;
      $('#opt-vibrate').checked = !!settings.vibrate;
      var info = global.NM_STORE.slotInfo();
      $('#slot-info').textContent = info
        ? '슬롯: ' + info.name + ' · ' + G.dateLabel(info.week) + (info.at ? ' · ' + new Date(info.at).toLocaleDateString('ko-KR') : '')
        : '슬롯이 비어 있어요.';
      $('#settings-version').textContent = global.NM_STORE.GAME_VERSION;
      $('#save-version').textContent = global.NM_STORE.SAVE_VERSION;
    },

    /* ---------------- ENDING ---------------- */
    renderEnding: function (ending, state) {
      var e = D.ENDINGS[ending.id] || D.ENDINGS.ordinary;
      $('#ending-title').textContent = e.title;
      $('#ending-sub').textContent = e.sub;
      var desc = e.desc;
      if (e.variant) {
        var st = state.stats;
        var arts = st.sense + st.creativity;
        if (e.id === 'ordinary') {
          if (st.intel >= arts && st.intel >= st.social) desc = e.variant.intel;
          else if (arts >= st.social) desc = e.variant.arts;
          else desc = e.variant.social;
        }
      }
      $('#ending-desc').textContent = desc;
      $('#ending-body').src = e.body;
      var rows = [
        ['지능', state.stats.intel], ['체력', state.stats.stamina], ['감성', state.stats.sense], ['창의력', state.stats.creativity],
        ['매력', state.stats.charm], ['사교성', state.stats.social], ['친밀도', state.stats.affection], ['행복도', state.stats.happiness]
      ];
      $('#ending-stats').innerHTML = rows.map(function (r) {
        return '<li><span>' + r[0] + '</span><b>' + Math.round(r[1]) + '</b></li>';
      }).join('') + '<li><span>3년 평가</span><b>' + (ending.grade || '-') + ' 등급</b></li>';
    },

    /* ---------------- helpers ---------------- */
    toast: function (msg, ms) {
      var t = $('#toast');
      t.textContent = msg;
      t.hidden = false;
      clearTimeout(UI._toastTimer);
      UI._toastTimer = setTimeout(function () { t.hidden = true; }, ms || 2000);
    },
    vibrate: function (pattern) {
      if (!UI.settings || !UI.settings.vibrate) return;
      if (global.navigator && global.navigator.vibrate) {
        try { global.navigator.vibrate(pattern || 12); } catch (e) {}
      }
    },
    settings: null
  };

  global.NM_UI = UI;
})(window);
