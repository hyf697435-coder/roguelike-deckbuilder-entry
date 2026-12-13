// sound-effects.js — tiny WebAudio synth: no audio files, no network.
// Every effect is a short oscillator blip shaped by an envelope.
(function () {
  'use strict';
  var CS = window.CS = window.CS || {};
  var ctx = null;
  CS.muted = false;

  function ensureCtx() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  }

  // One note: frequency glide from f0 to f1 over `dur`, triangle or square.
  function tone(f0, f1, dur, type, gain, delay) {
    if (CS.muted) return;
    var ac = ensureCtx();
    if (!ac) return;
    var t0 = ac.currentTime + (delay || 0);
    var osc = ac.createOscillator();
    var env = ac.createGain();
    osc.type = type || 'triangle';
    osc.frequency.setValueAtTime(f0, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur);
    env.gain.setValueAtTime(Math.min(0.16, gain || 0.12), t0);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env); env.connect(ac.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  CS.sfx = {
    unlock: function () { ensureCtx(); },
    click:  function () { tone(660, 520, 0.07, 'triangle', 0.06); },
    draw:   function () { tone(440, 720, 0.09, 'sine', 0.05); },
    play:   function () { tone(520, 880, 0.12, 'triangle', 0.10); },
    hit:    function () { tone(220, 70, 0.16, 'square', 0.10); tone(900, 300, 0.08, 'sawtooth', 0.04); },
    heavyHit: function () { tone(160, 45, 0.28, 'square', 0.16); tone(700, 180, 0.18, 'sawtooth', 0.06); },
    block:  function () { tone(300, 300, 0.10, 'sine', 0.10); tone(450, 450, 0.12, 'sine', 0.07, 0.03); },
    poison: function () { tone(800, 240, 0.22, 'sine', 0.08); },
    hurt:   function () { tone(180, 60, 0.22, 'sawtooth', 0.13); },
    coin:   function () { tone(990, 990, 0.08, 'square', 0.05); tone(1320, 1320, 0.14, 'square', 0.05, 0.07); },
    heal:   function () { tone(523, 784, 0.25, 'sine', 0.09); },
    error:  function () { tone(160, 120, 0.14, 'square', 0.07); },
    victory: function () {
      [523, 659, 784, 1047].forEach(function (f, i) {
        tone(f, f, 0.32, 'triangle', 0.11, i * 0.13);
      });
    },
    defeat: function () {
      [392, 330, 262, 196].forEach(function (f, i) {
        tone(f, f * 0.94, 0.4, 'triangle', 0.11, i * 0.18);
      });
    },
  };
})();
