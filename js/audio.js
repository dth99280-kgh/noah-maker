/* =========================================================
   NOAH MAKER — Web Audio 합성 사운드 (외부 파일 없음)
   v0.5.2 — 계절 4종 + 장면 3종 BGM(전부 코드 합성) + 효과음
   ========================================================= */
(function (global) {
  'use strict';

  var Audio = {
    ctx: null,
    master: null,
    bgmGain: null,
    sfxGain: null,
    filter: null,
    started: false,
    timer: null,
    step: 0,
    nextTime: 0,
    themeKey: 'spring',
    theme: null,
    notesScheduled: 0,
    vol: { bgm: 0.35, sfx: 0.6 },
    _muted: false,
    previewKey: null,
    _previewReturn: null
  };

  /* 한 마디 = 8스텝. 각 테마는 4마디(32스텝)를 돌고 다시 처음으로. */
  var THEMES = {
    /* ---------- 계절 4종 ---------- */
    spring: {
      name: '봄의 방', step: 0.30, lowpass: 4400, padDur: 2.4,
      chords: [
        [261.63, 329.63, 392.00], // C
        [220.00, 261.63, 329.63], // Am
        [174.61, 220.00, 349.23], // F
        [196.00, 246.94, 392.00], // G/B
        [174.61, 220.00, 349.23], // F
        [146.83, 174.61, 220.00], // Dm
        [196.00, 246.94, 293.66], // G
        [261.63, 329.63, 392.00]  // C
      ],
      arp: [0, 1, 2, 3, 2, 1, 0, 2], arpWave: 'triangle', arpGain: 0.032, arpDur: 1.05,
      scale: [523.25, 587.33, 659.25, 783.99, 880.00, 1046.5],
      leadA: [0, null, 2, null, 1, null, null, 3], leadB: [2, null, null, 1, null, 3, null, 4],
      leadWave: 'sine', leadGain: 0.030, leadDur: 1.1,
      bassEvery: 4, bassGain: 0.045, bellAt: 6, bellGain: 0.014
    },
    summer: {
      name: '여름의 마당', step: 0.285, lowpass: 4800, padDur: 2.2,
      chords: [
        [293.66, 369.99, 440.00], // D
        [246.94, 293.66, 369.99], // Bm
        [196.00, 246.94, 392.00], // G
        [220.00, 277.18, 329.63], // A
        [164.81, 196.00, 246.94], // Em
        [220.00, 277.18, 329.63], // A
        [184.99, 220.00, 277.18], // F#m
        [246.94, 293.66, 369.99]  // Bm
      ],
      arp: [0, 2, 1, 3, 0, 2, 3, 1], arpWave: 'triangle', arpGain: 0.034, arpDur: 0.95,
      scale: [587.33, 659.25, 739.99, 880.00, 987.77, 1174.66],
      leadA: [0, 1, null, 2, null, 3, 2, null], leadB: [2, null, 3, null, 4, null, 3, 1],
      leadWave: 'triangle', leadGain: 0.024, leadDur: 0.75,
      bassEvery: 4, bassGain: 0.042, bellAt: 7, bellGain: 0.020
    },
    autumn: {
      name: '가을의 창가', step: 0.335, lowpass: 3600, padDur: 2.8,
      chords: [
        [220.00, 261.63, 329.63], // Am
        [174.61, 220.00, 349.23], // F
        [130.81, 164.81, 196.00], // C/E
        [196.00, 246.94, 293.66], // G
        [146.83, 174.61, 220.00], // Dm
        [220.00, 261.63, 329.63], // Am
        [164.81, 196.00, 246.94], // Em
        [174.61, 220.00, 349.23]  // F
      ],
      arp: [0, 1, 2, 1, 2, 1, 3, 1], arpWave: 'sine', arpGain: 0.036, arpDur: 1.3,
      scale: [440.00, 523.25, 587.33, 659.25, 783.99, 880.00],
      leadA: [1, null, null, 0, null, 2, null, null], leadB: [0, null, 2, null, 3, null, 2, null],
      leadWave: 'sine', leadGain: 0.034, leadDur: 1.5,
      bassEvery: 4, bassGain: 0.048, bellAt: 5, bellGain: 0.012
    },
    winter: {
      name: '겨울의 등불', step: 0.365, lowpass: 3400, padDur: 3.0,
      chords: [
        [174.61, 220.00, 261.63], // F
        [146.83, 174.61, 220.00], // Dm
        [233.08, 293.66, 349.23], // Bb
        [196.00, 261.63, 329.63], // C
        [220.00, 261.63, 329.63], // Am
        [233.08, 293.66, 349.23], // Bb
        [174.61, 220.00, 261.63], // F
        [196.00, 261.63, 329.63]  // C
      ],
      arp: [0, null, 2, null, 1, null, 2, null], arpWave: 'sine', arpGain: 0.030, arpDur: 1.6,
      scale: [698.46, 783.99, 880.00, 1046.5, 1174.66, 1396.91],
      leadA: [0, null, null, null, 2, null, null, null], leadB: [1, null, 3, null, 2, null, null, null],
      leadWave: 'sine', leadGain: 0.032, leadDur: 1.9,
      bassEvery: 4, bassGain: 0.040, bellAt: 3, bellGain: 0.018
    },
    /* ---------- 장면 3종 ---------- */
    trip: {
      name: '마을 산책', step: 0.265, lowpass: 5200, padDur: 1.8,
      chords: [
        [196.00, 246.94, 293.66], // G
        [246.94, 293.66, 369.99], // Bm
        [261.63, 329.63, 392.00], // C
        [293.66, 369.99, 440.00], // D
        [164.81, 196.00, 246.94], // Em
        [261.63, 329.63, 392.00], // C
        [293.66, 369.99, 440.00], // D
        [196.00, 246.94, 293.66]  // G
      ],
      arp: [0, 1, 2, 3, 2, 3, 1, 2], arpWave: 'triangle', arpGain: 0.030, arpDur: 0.8,
      scale: [392.00, 440.00, 493.88, 587.33, 659.25, 783.99],
      leadA: [0, null, 1, 2, null, 1, null, 3], leadB: [2, null, 1, null, 3, null, 4, null],
      leadWave: 'triangle', leadGain: 0.024, leadDur: 0.7,
      bassEvery: 2, bassGain: 0.030, bassDur: 0.5, bellAt: 7, bellGain: 0.012
    },
    festival: {
      name: '축제의 밤', step: 0.245, lowpass: 5600, padDur: 1.7,
      chords: [
        [261.63, 329.63, 392.00], // C
        [293.66, 349.23, 440.00], // Dm
        [349.23, 440.00, 523.25], // F
        [392.00, 493.88, 587.33], // G
        [220.00, 261.63, 329.63], // Am
        [349.23, 440.00, 523.25], // F
        [392.00, 493.88, 587.33], // G
        [261.63, 329.63, 392.00]  // C
      ],
      arp: [0, 2, 1, 2, 3, 2, 1, 2], arpWave: 'triangle', arpGain: 0.036, arpDur: 0.7,
      scale: [523.25, 587.33, 659.25, 783.99, 880.00, 987.77],
      leadA: [0, 1, 2, null, 3, 2, 1, null], leadB: [2, 3, 4, null, 3, 2, 1, 0],
      leadWave: 'triangle', leadGain: 0.026, leadDur: 0.55,
      bassEvery: 2, bassGain: 0.034, bassDur: 0.45, bellAt: 4, bellGain: 0.016
    },
    ending: {
      name: '졸업의 노래', step: 0.40, lowpass: 4000, padDur: 3.2,
      chords: [
        [174.61, 220.00, 261.63], // F
        [196.00, 246.94, 293.66], // G
        [220.00, 261.63, 329.63], // Am
        [261.63, 329.63, 392.00], // C
        [146.83, 174.61, 220.00], // Dm
        [233.08, 293.66, 349.23], // Bb
        [196.00, 261.63, 329.63], // C
        [174.61, 220.00, 261.63]  // F
      ],
      arp: [0, null, 1, null, 2, null, 1, null], arpWave: 'sine', arpGain: 0.034, arpDur: 1.7,
      scale: [523.25, 587.33, 659.25, 783.99, 880.00, 1046.5],
      leadA: [0, null, null, 2, null, null, 3, null], leadB: [2, null, 3, null, null, 4, null, null],
      leadWave: 'sine', leadGain: 0.034, leadDur: 1.9,
      bassEvery: 4, bassGain: 0.050, bellAt: 6, bellGain: 0.016
    }
  };

  var SEASON_KEY = { '봄': 'spring', '여름': 'summer', '가을': 'autumn', '겨울': 'winter' };
  var SCENE_KEY = { main: null, map: 'trip', region: 'trip', festival: 'festival', ending: 'ending' };

  Audio.theme = THEMES.spring;
  Audio.THEMES = THEMES;
  Audio.themeNames = {};
  Object.keys(THEMES).forEach(function (k) { Audio.themeNames[k] = THEMES[k].name; });

  function ensureCtx() {
    if (Audio.ctx) {
      if (Audio.ctx.state === 'suspended') { Audio.ctx.resume(); }
      return Audio.ctx;
    }
    var Ctx = global.AudioContext || global.webkitAudioContext;
    if (!Ctx) return null;
    Audio.ctx = new Ctx();
    Audio.master = Audio.ctx.createGain();
    Audio.master.gain.value = 0.9;
    Audio.master.connect(Audio.ctx.destination);

    Audio.filter = Audio.ctx.createBiquadFilter();
    Audio.filter.type = 'lowpass';
    Audio.filter.frequency.value = 4400;
    Audio.filter.connect(Audio.master);

    Audio.bgmGain = Audio.ctx.createGain();
    Audio.bgmGain.gain.value = Audio._muted ? 0 : Audio.vol.bgm * 0.18;
    Audio.bgmGain.connect(Audio.filter);

    Audio.sfxGain = Audio.ctx.createGain();
    Audio.sfxGain.gain.value = Audio.vol.sfx * 0.5;
    Audio.sfxGain.connect(Audio.master);
    return Audio.ctx;
  }

  function tone(freq, time, dur, type, gain, dest) {
    var ctx = Audio.ctx;
    if (!ctx) return;
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), time + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    o.connect(g);
    g.connect(dest || Audio.bgmGain);
    o.start(time);
    o.stop(time + dur + 0.05);
    Audio.notesScheduled++;
  }

  /* ---------- 테마 편곡 재생 ---------- */
  function scheduleStep(step, time) {
    var t = Audio.theme;
    var barLen = 8;
    var bar = Math.floor(step / barLen) % t.chords.length;
    var chord = t.chords[bar];
    var inBar = step % barLen;

    // 패드(낮은 화음)
    if (inBar === 0) {
      for (var i = 0; i < chord.length; i++) {
        tone(chord[i] / 2, time, t.padDur, 'sine', 0.055);
      }
    }
    // 베이스
    if (inBar % t.bassEvery === 0) {
      tone(chord[0] / 4, time, t.bassDur || 1.2, 'sine', t.bassGain);
    }
    // 아르페지오
    var ai = t.arp[inBar];
    if (ai !== null && ai !== undefined) {
      var n = chord[ai % chord.length] * (ai >= chord.length ? 2 : 1);
      tone(n, time, t.arpDur, t.arpWave, t.arpGain);
    }
    // 멜로디 (홀수 마디는 B 패턴)
    var lead = (bar % 2 === 0) ? t.leadA : t.leadB;
    var li = lead[inBar];
    if (li !== null && li !== undefined) {
      tone(t.scale[li % t.scale.length], time, t.leadDur, t.leadWave, t.leadGain);
    }
    // 반짝이는 종소리
    if (inBar === t.bellAt) {
      tone(t.scale[3] * 2, time + 0.06, 0.9, 'sine', t.bellGain);
    }
  }

  function tick() {
    if (!Audio.ctx || Audio._muted) return stop();
    var ctx = Audio.ctx;
    var guard = 0;
    while (Audio.nextTime < ctx.currentTime + 0.6 && guard++ < 64) {
      scheduleStep(Audio.step, Audio.nextTime);
      Audio.step = (Audio.step + 1) % 32;
      Audio.nextTime += Audio.theme.step;
    }
  }

  function stop() {
    if (Audio.timer) { clearInterval(Audio.timer); Audio.timer = null; }
  }

  function targetGain() {
    return Audio._muted ? 0.0001 : Math.max(0.0001, Audio.vol.bgm * 0.18);
  }

  Audio.startBgm = function () {
    var ctx = ensureCtx();
    if (!ctx || Audio.started) return;
    Audio.started = true;
    Audio.nextTime = ctx.currentTime + 0.12;
    Audio.step = 0;
    tick();
    Audio.timer = setInterval(tick, 220);
  };

  Audio.stopBgm = function () {
    stop();
    Audio.started = false;
    if (Audio.bgmGain) Audio.bgmGain.gain.value = 0;
  };

  /* ---------- 장면·계절에 따라 곡을 바꾼다 ---------- */
  Audio.applyTheme = function (key) {
    if (!THEMES[key] || key === Audio.themeKey) return false;
    Audio.themeKey = key;
    Audio.theme = THEMES[key];
    if (!Audio.ctx) return true;
    var now = Audio.ctx.currentTime;
    var g = Audio.bgmGain.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(Math.max(0.0001, g.value), now);
    g.linearRampToValueAtTime(0.0001, now + 0.32);
    setTimeout(function () {
      if (Audio.themeKey !== key) return;
      if (Audio.filter) Audio.filter.frequency.value = THEMES[key].lowpass;
      Audio.step = 0;
      Audio.nextTime = Audio.ctx.currentTime + 0.12;
      var t = Audio._muted ? 0.0001 : targetGain();
      g.cancelScheduledValues(Audio.ctx.currentTime);
      g.setValueAtTime(0.0001, Audio.ctx.currentTime);
      g.linearRampToValueAtTime(t, Audio.ctx.currentTime + 0.45);
    }, 340);
    return true;
  };

  Audio.seasonKey = function (season) { return SEASON_KEY[season] || 'spring'; };

  /* 화면 이름 + 지금 계절로 테마 결정. main만 계절을 따르고 나머지 장면은 고정. */
  Audio.sceneTheme = function (screen, season) {
    if (screen === 'main') return Audio.seasonKey(season);
    if (screen === 'map' || screen === 'region') return 'trip';
    if (screen === 'festival') return 'festival';
    if (screen === 'ending') return 'ending';
    return null;
  };

  Audio.setScene = function (screen, season) {
    var key = Audio.sceneTheme(screen, season);
    if (!key) return false;
    return Audio.applyTheme(key);
  };

  /* ---------- v0.7.2 설정 화면 배경음악 미리 듣기 ----------
     지금 장면의 곡을 기억해 두고, 고른 곡을 그 자리에서 재생한다.
     정지하면 보던 장면의 곡으로 되돌아간다. 음량은 bgmGain(배경음악 슬라이더)을 그대로 쓴다. */
  Audio.previewTheme = function (key) {
    if (!THEMES[key]) return false;
    var ctx = ensureCtx();
    if (!ctx) return false;
    if (!Audio.previewKey) Audio._previewReturn = Audio.themeKey;
    Audio.previewKey = key;
    Audio.themeKey = key;
    Audio.theme = THEMES[key];
    Audio.step = 0;
    if (Audio.filter) Audio.filter.frequency.value = THEMES[key].lowpass;
    Audio.nextTime = ctx.currentTime + 0.09;
    if (!Audio.started) {
      Audio.started = true;
      tick();
      Audio.timer = setInterval(tick, 220);
      return true;
    }
    // 이미 흐르던 곡에서 부드럽게 이어 붙인다
    var now = ctx.currentTime;
    var g = Audio.bgmGain.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(Math.max(0.0001, g.value), now);
    g.linearRampToValueAtTime(targetGain(), now + 0.2);
    tick();
    return true;
  };

  /* 미리 듣기 끝. restore를 false로 주면 되돌리지 않고 다음 장면 곡에 맡긴다. */
  Audio.clearPreview = function (restore) {
    if (!Audio.previewKey) return false;
    var back = Audio._previewReturn;
    Audio.previewKey = null;
    Audio._previewReturn = null;
    if (restore !== false && back && THEMES[back] && back !== Audio.themeKey) {
      Audio.applyTheme(back);
    }
    return true;
  };

  Audio.isPreviewing = function () { return !!Audio.previewKey; };

  Audio.themeLabel = function () {
    var t = THEMES[Audio.themeKey];
    return t ? t.name : '봄의 방';
  };

  /* 슬라이더는 즉시 반영(예전과 같은 값), 곡 전환만 크로스페이드한다 */
  Audio.setVolumes = function (bgm, sfx) {
    Audio.vol.bgm = bgm;
    Audio.vol.sfx = sfx;
    if (Audio.bgmGain) {
      var now = Audio.ctx.currentTime;
      Audio.bgmGain.gain.cancelScheduledValues(now);
      Audio.bgmGain.gain.value = targetGain();
    }
    if (Audio.sfxGain) Audio.sfxGain.gain.value = sfx * 0.5;
  };

  function sfx(fn) {
    var ctx = ensureCtx();
    if (!ctx || Audio.vol.sfx <= 0) return;
    fn(ctx, ctx.currentTime + 0.01);
  }

  Audio.click = function () { sfx(function (ctx, t) { tone(660, t, 0.09, 'triangle', 0.16, Audio.sfxGain); }); };
  Audio.open = function () { sfx(function (ctx, t) { tone(520, t, 0.12, 'sine', 0.12, Audio.sfxGain); tone(780, t + 0.05, 0.14, 'sine', 0.09, Audio.sfxGain); }); };
  Audio.gain = function () {
    sfx(function (ctx, t) {
      [523.25, 659.25, 783.99].forEach(function (f, i) { tone(f, t + i * 0.075, 0.3, 'triangle', 0.14, Audio.sfxGain); });
    });
  };
  Audio.coin = function () {
    sfx(function (ctx, t) { tone(987.77, t, 0.1, 'square', 0.06, Audio.sfxGain); tone(1318.5, t + 0.075, 0.18, 'square', 0.05, Audio.sfxGain); });
  };
  Audio.fail = function () {
    sfx(function (ctx, t) { tone(392, t, 0.2, 'sine', 0.12, Audio.sfxGain); tone(311.13, t + 0.13, 0.3, 'sine', 0.1, Audio.sfxGain); });
  };
  Audio.ending = function () {
    sfx(function (ctx, t) {
      [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone(f, t + i * 0.14, 0.7, 'triangle', 0.13, Audio.sfxGain); });
    });
  };

  /* ---------- v0.3.1 축제 미니게임 효과음 ---------- */
  var SCALE = { do: 523.25, re: 587.33, mi: 659.25, fa: 698.46, sol: 783.99, la: 880.0, ti: 987.77, highdo: 1046.5 };
  Audio.SCALE = SCALE;
  Audio.note = function (key, dur) {
    var f = typeof key === 'number' ? key : SCALE[key];
    if (!f) f = SCALE.do;
    sfx(function (ctx, t) {
      tone(f, t, dur || 0.45, 'triangle', 0.2, Audio.sfxGain);
      tone(f * 2, t, (dur || 0.45) * 0.6, 'sine', 0.06, Audio.sfxGain);
      tone(f * 0.5, t, (dur || 0.45) * 0.85, 'sine', 0.045, Audio.sfxGain);
    });
  };
  Audio.rune = function (i) {
    var freqs = [392.0, 523.25, 659.25, 783.99];
    var f = freqs[((i % 4) + 4) % 4];
    sfx(function (ctx, t) {
      tone(f, t, 0.55, 'sine', 0.18, Audio.sfxGain);
      tone(f * 1.5, t + 0.02, 0.32, 'triangle', 0.06, Audio.sfxGain);
    });
  };
  Audio.hit = function () {
    sfx(function (ctx, t) {
      tone(880, t, 0.12, 'triangle', 0.13, Audio.sfxGain);
      tone(1318.5, t + 0.04, 0.16, 'sine', 0.08, Audio.sfxGain);
    });
  };
  Audio.perfect = function () {
    sfx(function (ctx, t) {
      [1046.5, 1318.5, 1568.0].forEach(function (f, i) { tone(f, t + i * 0.05, 0.24, 'triangle', 0.1, Audio.sfxGain); });
    });
  };
  Audio.miss = function () {
    sfx(function (ctx, t) { tone(246.94, t, 0.18, 'sawtooth', 0.045, Audio.sfxGain); tone(196.0, t + 0.09, 0.24, 'sine', 0.08, Audio.sfxGain); });
  };
  Audio.sizzle = function () {
    sfx(function (ctx, t) { tone(210, t, 0.08, 'square', 0.022, Audio.sfxGain); tone(280, t + 0.05, 0.07, 'square', 0.016, Audio.sfxGain); });
  };

  global.NM_AUDIO = Audio;
})(typeof window !== 'undefined' ? window : globalThis);
