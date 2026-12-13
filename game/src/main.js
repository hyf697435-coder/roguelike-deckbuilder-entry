// main.js — boot, canvas sizing, and the frame loop that ties the engine,
// renderer and input together.
(function () {
  'use strict';
  var CS = window.CS = window.CS || {};
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');

  var params = new URLSearchParams(window.location.search);
  CS.shotMode = false;
  var bootTime = performance.now();
  // In screenshot mode the clock freezes so pulses and floaters are stable.
  CS.now = function () {
    return CS.shotMode ? 5000 : performance.now() - bootTime;
  };

  var seedParam = Number(params.get('seed'));
  CS.G.seed = seedParam > 0 ? seedParam
    : Math.floor(Math.random() * 900000) + 1000;
  CS.pendingSeed = CS.G.seed;

  var inShotScene = CS.applyShotScene(params);
  if (inShotScene) CS.pendingSeed = null;
  CS.attachInput(canvas);

  function fitCanvas() {
    var scale = Math.min(window.innerWidth / CS.W, window.innerHeight / CS.H);
    canvas.style.width = Math.floor(CS.W * scale) + 'px';
    canvas.style.height = Math.floor(CS.H * scale) + 'px';
  }
  window.addEventListener('resize', fitCanvas);
  fitCanvas();

  function render() {
    CS.hits = [];
    var G = CS.G;
    switch (G.screen) {
      case 'title': CS.drawTitle(ctx); break;
      case 'map': CS.drawMap(ctx); break;
      case 'battle': CS.drawBattle(ctx); break;
      case 'reward': CS.drawReward(ctx); break;
      case 'rest': CS.drawRest(ctx); break;
      case 'shop': CS.drawShop(ctx); break;
      case 'event': CS.drawEvent(ctx); break;
      case 'upgrade': CS.drawUpgrade(ctx); break;
      case 'victory': CS.drawVictory(ctx); break;
      case 'defeat': CS.drawDefeat(ctx); break;
      default: CS.drawTitle(ctx);
    }
    if (G.deckView) CS.drawDeckView(ctx);
    // Toast messages (relic info etc.) outside battle, where drawBattle
    // already shows them.
    if (G.screen !== 'battle' && G.message && CS.now() < G.messageUntil) {
      CS.rr(ctx, 340, 648, 600, 48, 12);
      ctx.fillStyle = 'rgba(10,13,20,0.94)'; ctx.fill();
      ctx.strokeStyle = '#e8b75c'; ctx.lineWidth = 2; ctx.stroke();
      CS.text(ctx, G.message, 640, 673, 18, '#f3e5c3', 'center', true);
    }
  }

  function frame() {
    CS.tickEnemyPhase();
    CS.tickEnemyDone();
    render();
    if (!window.__gameReady) window.__gameReady = true;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
