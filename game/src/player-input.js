// player-input.js — mouse and keyboard. Clicks are resolved against the
// hit rectangles the renderer registered last frame (topmost = last drawn).
(function () {
  'use strict';
  var CS = window.CS = window.CS || {};

  function canvasPos(canvas, event) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width * CS.W,
      y: (event.clientY - rect.top) / rect.height * CS.H,
    };
  }

  function dispatch(action, data) {
    var G = CS.G;
    switch (action) {
      case 'start-run':
        CS.sfx.unlock();
        CS.newRun(CS.pendingSeed != null ? CS.pendingSeed : G.seed);
        CS.pendingSeed = null;
        break;
      case 'node':
        CS.sfx.click();
        CS.enterNode(data);
        break;
      case 'card': {
        var c = G.combat;
        if (!c || c.phase !== 'player') break;
        if (c.selected === data) { c.selected = -1; CS.sfx.click(); break; }
        var def = CS.cardDef(c.hand[data]);
        if (def.target === 'enemy' &&
            c.enemies.filter(function (e) { return !e.dead; }).length > 1) {
          if (def.cost > c.energy) {
            CS.sfx.error();
            G.message = 'Not enough Energy!';
            G.messageUntil = CS.now() + 1200;
          } else {
            c.selected = data;
            CS.sfx.click();
          }
        } else {
          CS.playCard(data, null);
        }
        break;
      }
      case 'enemy':
        if (G.combat && G.combat.selected >= 0) {
          CS.playCard(G.combat.selected, data);
        }
        break;
      case 'end-turn': CS.endTurn(); break;
      case 'reward-card': CS.takeRewardCard(data); break;
      case 'reward-skip': CS.takeRewardCard(null); break;
      case 'reward-relic': CS.takeRewardRelic(); break;
      case 'rest-heal': CS.restHeal(); break;
      case 'rest-forge': CS.sfx.click(); CS.openUpgrade(); break;
      case 'upgrade-card': CS.upgradeCardAt(data); break;
      case 'shop-card': CS.buyShopCard(data); break;
      case 'shop-relic': CS.buyShopRelic(); break;
      case 'shop-remove':
        if (G.gold >= G.shop.removalPrice) { G.shop.removing = true; CS.sfx.click(); }
        else CS.sfx.error();
        break;
      case 'shop-remove-card': CS.shopRemoveCardAt(data); break;
      case 'shop-cancel-remove': G.shop.removing = false; CS.sfx.click(); break;
      case 'shop-leave': CS.sfx.click(); CS.backToMap(); break;
      case 'event-choice': CS.chooseEvent(data); break;
      case 'event-continue': CS.sfx.click(); CS.backToMap(); break;
      case 'deck-view':
        if (G.screen !== 'title') { G.deckView = true; CS.sfx.click(); }
        break;
      case 'deck-view-close': G.deckView = false; CS.sfx.click(); break;
      case 'relic-info': {
        var relic = CS.RELICS[data];
        G.message = relic.name + ': ' + relic.text;
        G.messageUntil = CS.now() + 2600;
        CS.sfx.click();
        break;
      }
      case 'toggle-sound':
        CS.muted = !CS.muted;
        if (!CS.muted) CS.sfx.click();
        break;
    }
  }
  CS.dispatch = dispatch;

  CS.attachInput = function (canvas) {
    canvas.addEventListener('mousemove', function (event) {
      CS.mouse = canvasPos(canvas, event);
    });
    canvas.addEventListener('mouseleave', function () {
      CS.mouse = { x: -100, y: -100 };
    });
    canvas.addEventListener('click', function (event) {
      CS.sfx.unlock();
      CS.mouse = canvasPos(canvas, event);
      for (var i = CS.hits.length - 1; i >= 0; i--) {
        var h = CS.hits[i];
        if (CS.mouse.x >= h.x && CS.mouse.x <= h.x + h.w &&
            CS.mouse.y >= h.y && CS.mouse.y <= h.y + h.h) {
          dispatch(h.action, h.data);
          return;
        }
      }
      // Clicking empty space cancels a selected card.
      if (CS.G.combat) CS.G.combat.selected = -1;
    });

    window.addEventListener('keydown', function (event) {
      var G = CS.G;
      CS.sfx.unlock();
      if (event.key === ' ') event.preventDefault(); // never scroll the page
      if (event.key === 'm' || event.key === 'M') {
        CS.muted = !CS.muted;
        return;
      }
      if (G.deckView) {
        if (event.key === 'Escape' || event.key === ' ') G.deckView = false;
        return;
      }
      if (G.screen === 'title') {
        if (event.key === 'Enter' || event.key === ' ') dispatch('start-run');
        if (event.key === 'r' || event.key === 'R') {
          CS.pendingSeed = Math.floor(Math.random() * 900000) + 1000;
          G.seed = CS.pendingSeed;
          CS.sfx.click();
        }
        return;
      }
      if ((G.screen === 'victory' || G.screen === 'defeat') &&
          (event.key === 'Enter' || event.key === ' ')) {
        CS.pendingSeed = Math.floor(Math.random() * 900000) + 1000;
        dispatch('start-run');
        return;
      }
      if (event.key === 'd' || event.key === 'D') { G.deckView = true; return; }
      if (G.screen !== 'battle' || !G.combat) return;
      var c = G.combat;
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        CS.endTurn();
      } else if (event.key === 'Escape') {
        c.selected = -1;
      } else if (/^[1-9]$/.test(event.key)) {
        var idx = Number(event.key) - 1;
        if (idx < c.hand.length) dispatch('card', idx);
      }
    });
  };
})();
