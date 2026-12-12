/* =========================================================
   NOAH MAKER — Web Audio 합성 사운드 (외부 파일 없음)
   잔잔한 루프 BGM 1곡 + 효과음 4종
   ========================================================= */
(function (global) {
  'use strict';

  var Audio = {
    ctx: null,
    master: null,
    bgmGain: null,
    sfxGain: null,
    started: false,
    timer: null,
    step: 0,
    nextTime: 0,
    vol: { bgm: 0.35, sfx: 0.6 },
    _muted: false
  };

  // 8분음표 기준 한 마디 = 8스텝. I - V - vi - IV (C 장조 계열, 부드럽게)
  var CHORDS = [
    [261.63, 329.63, 392.00], // C
    [196.00, 246.94, 392.00], // G/B
    [220.00, 261.63, 329.63], // Am
    [174.61, 220.00, 349.23]  // F
  ];
  var ARP = [0, 1, 2, 1, 2, 1, 0, 2];
  var STEP_TIME = 0.32; // 8분음표 ≈ 94bpm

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

    var lp = Audio.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 4200;
    lp.connect(Audio.master);

    Audio.bgmGain = Audio.ctx.createGain();
    Audio.bgmGain.gain.value = Audio.vol.bgm * 0.18;
    Audio.bgmGain.connect(lp);

    Audio.sfxGain = Audio.ctx.createGain();
    Audio.sfxGain.gain.value = Audio.vol.sfx * 0.5;
    Audio.sfxGain.connect(Audio.master);
    return Audio.ctx;
  }

  function tone(freq, time, dur, type, gain, dest) {
    var ctx = Audio.ctx;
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
  }

  function scheduleStep(step, time) {
    var bar = Math.floor(step / 8) % 4;
    var chord = CHORDS[bar];
    var inBar = step % 8;

    // 패드(낮은 화음)
    if (inBar === 0) {
      for (var i = 0; i < chord.length; i++) {
        tone(chord[i] / 2, time, 2.4, 'sine', 0.06);
      }
    }
    // 아르페지오
    var note = chord[ARP[inBar]] * (inBar === 7 ? 2 : 1);
    tone(note, time, 1.1, 'triangle', 0.035);
    // 가끔 반짝이는 높은 음
    if (inBar === 4) { tone(chord[2] * 2, time + 0.16, 0.9, 'sine', 0.018); }
  }

  function tick() {
    if (!Audio.ctx || Audio._muted) return stop();
    var ctx = Audio.ctx;
    while (Audio.nextTime < ctx.currentTime + 0.6) {
      scheduleStep(Audio.step, Audio.nextTime);
      Audio.step = (Audio.step + 1) % 32;
      Audio.nextTime += STEP_TIME;
    }
  }

  function stop() {
    if (Audio.timer) { clearInterval(Audio.timer); Audio.timer = null; }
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

  Audio.setVolumes = function (bgm, sfx) {
    Audio.vol.bgm = bgm;
    Audio.vol.sfx = sfx;
    if (Audio.bgmGain) Audio.bgmGain.gain.value = Audio._muted ? 0 : bgm * 0.18;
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

  global.NM_AUDIO = Audio;
})(typeof window !== 'undefined' ? window : globalThis);
