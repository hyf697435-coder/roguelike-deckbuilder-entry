// render-screens.js — every non-battle screen: title, spire map, card
// reward, rest site, shop, event, card upgrade picker, victory / defeat,
// and the deck-viewer overlay.
(function () {
  'use strict';
  var CS = window.CS = window.CS || {};
  var PARCH = '#f3e5c3', AMBER = '#e8b75c';

  function button(ctx, x, y, w, h, label, action, data, opts) {
    opts = opts || {};
    var hover = CS.mouse.x >= x && CS.mouse.x <= x + w &&
                CS.mouse.y >= y && CS.mouse.y <= y + h;
    CS.rr(ctx, x, y, w, h, 13);
    ctx.fillStyle = opts.disabled ? 'rgba(55,62,74,0.92)'
      : hover ? (opts.color || '#c98a26') : (opts.base || '#9a6414');
    ctx.fill();
    ctx.strokeStyle = opts.disabled ? '#5a6577' : '#ffe2a8';
    ctx.lineWidth = 2.5; ctx.stroke();
    CS.text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 23,
            opts.disabled ? '#93a2b5' : '#fff7e0', 'center', true);
    if (!opts.disabled) CS.hit(x, y, w, h, action, data);
    return hover;
  }
  CS.button = button;

  function panel(ctx, x, y, w, h) {
    CS.rr(ctx, x, y, w, h, 18);
    ctx.fillStyle = 'rgba(13,18,27,0.92)'; ctx.fill();
    ctx.strokeStyle = 'rgba(232,183,92,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  }
  CS.panel = panel;

  // ------------------------------------------------------------------- title
  CS.drawTitle = function (ctx) {
    CS.drawBackground(ctx, 'warm');
    // A great bell above the title
    var bx = 640, by = 168;
    var glow = ctx.createRadialGradient(bx, by, 10, bx, by, 190);
    glow.addColorStop(0, 'rgba(255,205,110,0.4)');
    glow.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(bx, by, 190, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#c9932c';
    ctx.beginPath(); ctx.arc(bx, by - 18, 62, Math.PI, 0);
    ctx.lineTo(bx + 84, by + 52); ctx.lineTo(bx - 84, by + 52); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#9a6414';
    ctx.fillRect(bx - 84, by + 44, 168, 12);
    ctx.beginPath(); ctx.arc(bx, by + 76, 17, 0, 6.29); ctx.fill();
    ctx.fillRect(bx - 4, by - 104, 8, 28);

    CS.text(ctx, 'CINDER SIGIL', 640, 330, 84, AMBER, 'center', true);
    CS.text(ctx, 'A ROGUELIKE DECKBUILDER', 640, 382, 24, PARCH, 'center', true);
    CS.text(ctx, 'Climb the drowned spire. Build your deck. Silence the Hollow Cantor.',
            640, 420, 20, '#aebfd2');

    button(ctx, 490, 462, 300, 68, 'BEGIN THE CLIMB', 'start-run', null, { size: 26 });
    CS.text(ctx, 'Seed ' + CS.G.seed + '  \u00B7  press R for a new seed  \u00B7  Enter to start',
            640, 560, 16, '#8fa3b8');

    panel(ctx, 290, 592, 700, 104);
    CS.text(ctx, 'HOW TO PLAY', 640, 616, 17, AMBER, 'center', true);
    CS.text(ctx, 'Pick a glowing node on the map. In battle, click cards to play them',
            640, 644, 17, PARCH);
    CS.text(ctx, '(keys 1\u20139 work too), watch enemy intents, Space ends your turn.',
            640, 670, 17, PARCH);
  };

  // --------------------------------------------------------------------- map
  CS.drawMap = function (ctx) {
    var G = CS.G;
    CS.drawBackground(ctx, 'map');
    CS.text(ctx, 'THE DROWNED SPIRE', 640, 82, 34, AMBER, 'center', true);
    CS.text(ctx, 'Choose your path upward \u2014 the Cantor waits at the top',
            640, 110, 17, '#aebfd2');

    // Edges first, under the nodes
    G.nodes.forEach(function (node) {
      node.edges.forEach(function (toId) {
        var to = G.nodes[toId];
        var active = G.reachable.indexOf(toId) >= 0 &&
                     (G.currentNode === node.id || G.currentNode < 0);
        ctx.beginPath();
        ctx.moveTo(node.x, node.y);
        ctx.lineTo(to.x, to.y);
        ctx.strokeStyle = node.done && to.done ? 'rgba(232,183,92,0.75)'
          : active ? 'rgba(255,226,122,0.9)' : 'rgba(143,163,184,0.35)';
        ctx.lineWidth = active ? 4 : 2.5;
        ctx.setLineDash(active ? [] : [7, 7]);
        ctx.stroke();
        ctx.setLineDash([]);
      });
    });

    var now = CS.now();
    G.nodes.forEach(function (node) {
      var reachable = G.reachable.indexOf(node.id) >= 0;
      var isBoss = node.type === 'boss';
      var r = isBoss ? 38 : node.type === 'elite' ? 32 : 27;
      if (reachable) {
        var pulse = CS.shotMode ? 0.8 : 0.55 + 0.4 * Math.sin(now / 260);
        ctx.beginPath(); ctx.arc(node.x, node.y, r + 13, 0, 6.29);
        ctx.strokeStyle = 'rgba(255,226,122,' + pulse + ')';
        ctx.lineWidth = 4; ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(node.x, node.y, r, 0, 6.29);
      ctx.fillStyle = node.done ? 'rgba(70,84,58,0.95)'
        : reachable ? '#8a5a16'
        : isBoss ? '#3a2340' : 'rgba(28,38,52,0.95)';
      ctx.fill();
      ctx.strokeStyle = node.done ? '#8be04e'
        : reachable ? '#ffe27a'
        : isBoss ? '#c792ff' : '#5a7089';
      ctx.lineWidth = 3; ctx.stroke();
      CS.text(ctx, node.done ? '\u2713' : CS.NODE_ICONS[node.type],
              node.x, node.y + 2, isBoss ? 34 : 26,
              node.done ? '#b7e69a' : reachable ? '#fff3d0' : '#c7d5e4',
              'center', true);
      if (reachable) CS.hit(node.x - r - 8, node.y - r - 8,
                            (r + 8) * 2, (r + 8) * 2, 'node', node.id);
    });
    G.nodes.forEach(function (node) {
      var reachable = G.reachable.indexOf(node.id) >= 0;
      var isBoss = node.type === 'boss';
      var r = isBoss ? 38 : node.type === 'elite' ? 32 : 27;
      var label = CS.NODE_LABELS[node.type];
      var lw = label.length * 9 + 16;
      CS.rr(ctx, node.x - lw / 2, node.y + r + 3, lw, 21, 7);
      ctx.fillStyle = 'rgba(8,11,17,0.85)'; ctx.fill();
      CS.text(ctx, label, node.x, node.y + r + 14,
              isBoss ? 16 : 14,
              reachable ? '#ffe27a' : '#a9bccd', 'center', true);
    });

    // Legend, bottom-left
    panel(ctx, 26, 486, 252, 208);
    CS.text(ctx, 'LEGEND', 152, 512, 16, AMBER, 'center', true);
    ['battle', 'elite', 'rest', 'shop', 'event', 'boss'].forEach(function (type, i) {
      var y = 542 + i * 26;
      CS.text(ctx, CS.NODE_ICONS[type], 58, y, 19, PARCH, 'center', true);
      CS.text(ctx, CS.NODE_LABELS[type] +
              (type === 'elite' ? ' \u2014 relic reward' :
               type === 'rest' ? ' \u2014 heal / upgrade' :
               type === 'boss' ? ' \u2014 final fight' : ''),
              86, y, 15, '#cfdceb', 'left');
    });
    // Run summary, bottom-right
    panel(ctx, 1002, 520, 252, 174);
    CS.text(ctx, 'YOUR RUN', 1128, 546, 16, AMBER, 'center', true);
    CS.text(ctx, '\u2665 ' + G.hp + ' / ' + G.maxHp + ' HP', 1128, 578, 19, '#ff9d9d', 'center', true);
    CS.text(ctx, G.deck.length + ' cards  \u00B7  ' + G.relics.length + ' relics',
            1128, 606, 17, PARCH);
    CS.text(ctx, G.stats.fights + ' fights won', 1128, 634, 17, PARCH);
    CS.text(ctx, 'Click a glowing node', 1128, 664, 15, '#8fa3b8');

    CS.drawTopBar(ctx);
  };

  // ------------------------------------------------------------------ reward
  CS.drawReward = function (ctx) {
    var G = CS.G, reward = G.reward;
    CS.drawBackground(ctx, 'warm');
    CS.text(ctx, 'VICTORY!', 640, 118, 58, AMBER, 'center', true);
    CS.text(ctx, '+' + reward.gold + ' gold claimed', 640, 164, 24, '#ffd166', 'center', true);
    if (reward.relic && !reward.relicTaken) {
      var relic = CS.RELICS[reward.relic];
      panel(ctx, 390, 192, 500, 74);
      CS.text(ctx, relic.icon + '  ELITE RELIC: ' + relic.name, 640, 216, 21, AMBER, 'center', true);
      CS.text(ctx, relic.text + '   (click to claim)', 640, 244, 16, PARCH);
      CS.hit(390, 192, 500, 74, 'reward-relic');
    } else if (reward.relic && reward.relicTaken) {
      CS.text(ctx, '\u2713 Relic claimed: ' + CS.RELICS[reward.relic].name,
              640, 222, 19, '#8be04e', 'center', true);
    }
    CS.text(ctx, 'Choose a card to add to your deck', 640, 302, 24, PARCH, 'center', true);
    reward.choices.forEach(function (id, i) {
      var x = 640 + (i - 1) * 300, y = 478;
      var hover = Math.abs(CS.mouse.x - x) < 100 && Math.abs(CS.mouse.y - y) < 142;
      CS.drawCard(ctx, { id: id, up: false }, x, y - (hover ? 14 : 0), 200,
                  { scale: hover ? 1.07 : 1, glow: hover });
      CS.hit(x - 104, y - 148, 208, 296, 'reward-card', i);
    });
    button(ctx, 540, 648, 200, 52, 'SKIP', 'reward-skip', null,
           { base: '#3d4a5c', color: '#4d5f76', size: 20 });
    CS.drawTopBar(ctx);
  };

  // -------------------------------------------------------------------- rest
  CS.drawRest = function (ctx) {
    var G = CS.G;
    CS.drawBackground(ctx, 'warm');
    CS.text(ctx, 'REST SITE', 640, 130, 52, AMBER, 'center', true);
    CS.text(ctx, 'A dry alcove, a small fire, a moment to breathe.',
            640, 178, 20, '#aebfd2');
    // Campfire
    var fx = 640, fy = 330;
    var glow = ctx.createRadialGradient(fx, fy, 8, fx, fy, 170);
    glow.addColorStop(0, 'rgba(255,180,90,0.55)');
    glow.addColorStop(1, 'rgba(255,180,90,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(fx, fy, 170, 0, 6.29); ctx.fill();
    [[-46, '#e86a2c', 66], [0, '#f59a3c', 88], [44, '#e86a2c', 60]].forEach(function (f) {
      ctx.fillStyle = f[1];
      ctx.beginPath();
      ctx.moveTo(fx + f[0] - 26, fy + 46);
      ctx.quadraticCurveTo(fx + f[0], fy + 46 - f[2] * 1.7, fx + f[0] + 26, fy + 46);
      ctx.closePath(); ctx.fill();
    });
    ctx.fillStyle = '#5d4630';
    ctx.save(); ctx.translate(fx, fy + 52); ctx.rotate(0.16);
    ctx.fillRect(-72, -8, 144, 16); ctx.restore();
    ctx.save(); ctx.translate(fx, fy + 52); ctx.rotate(-0.16);
    ctx.fillRect(-72, -8, 144, 16); ctx.restore();

    var healAmount = Math.floor(G.maxHp * 0.3);
    button(ctx, 300, 480, 310, 84,
           'REST  \u00B7  heal ' + healAmount + ' HP', 'rest-heal', null, { size: 22 });
    CS.text(ctx, 'Now: ' + G.hp + ' / ' + G.maxHp + ' HP', 455, 592, 17, '#ff9d9d');
    button(ctx, 670, 480, 310, 84, 'FORGE  \u00B7  upgrade a card', 'rest-forge',
           null, { size: 22 });
    CS.text(ctx, 'Upgraded cards gain stronger numbers', 825, 592, 17, '#aebfd2');
    CS.drawTopBar(ctx);
  };

  // ------------------------------------------------------------- upgrade grid
  function drawDeckGrid(ctx, title, subtitle, action, filterFn) {
    var G = CS.G;
    CS.drawBackground(ctx, 'warm');
    CS.text(ctx, title, 640, 104, 40, AMBER, 'center', true);
    CS.text(ctx, subtitle, 640, 142, 18, '#aebfd2');
    var cols = 6;
    var rows = Math.ceil(G.deck.length / cols);
    var cardW = rows > 2 ? 126 : 158;
    var colGap = rows > 2 ? 168 : 196;
    var rowGap = rows > 2 ? 196 : 252;
    var topY = rows > 2 ? 262 : 292;
    G.deck.forEach(function (inst, i) {
      var col = i % cols, row = Math.floor(i / cols);
      var x = 640 + (col - (cols - 1) / 2) * colGap;
      var y = topY + row * rowGap;
      if (y > 680) return;
      var eligible = filterFn(inst);
      var hover = eligible && Math.abs(CS.mouse.x - x) < 82 &&
                  Math.abs(CS.mouse.y - y) < 114;
      CS.drawCard(ctx, inst, x, y - (hover ? 8 : 0), cardW,
                  { glow: hover, dim: !eligible });
      if (eligible) CS.hit(x - cardW / 2 - 4, y - cardW * 0.74, cardW + 8, cardW * 1.48, action, i);
    });
    CS.drawTopBar(ctx);
  }

  CS.drawUpgrade = function (ctx) {
    drawDeckGrid(ctx, 'FORGE A CARD', 'Choose a card to upgrade permanently',
                 'upgrade-card', function (inst) { return !inst.up; });
  };

  CS.drawDeckView = function (ctx) {
    ctx.fillStyle = 'rgba(5,8,12,0.82)';
    ctx.fillRect(0, 0, 1280, 720);
    CS.hits = []; // overlay swallows clicks meant for the screen beneath
    drawDeckGrid(ctx, 'YOUR DECK (' + CS.G.deck.length + ')',
                 'Click anywhere to close', 'deck-view-close',
                 function () { return false; });
    CS.hit(0, 0, 1280, 720, 'deck-view-close');
  };

  // -------------------------------------------------------------------- shop
  CS.drawShop = function (ctx) {
    var G = CS.G, shop = G.shop;
    CS.drawBackground(ctx, 'warm');
    CS.text(ctx, 'THE SUNKEN MARKET', 640, 108, 44, AMBER, 'center', true);
    CS.text(ctx, 'A blind merchant counts your coins by touch.  You have ' +
            G.gold + ' gold.', 640, 148, 19, '#aebfd2');
    if (shop.removing) {
      drawDeckGrid(ctx, 'REMOVE A CARD',
                   'Choose a card to remove for ' + shop.removalPrice + ' gold',
                   'shop-remove-card', function () { return true; });
      button(ctx, 540, 648, 200, 52, 'CANCEL', 'shop-cancel-remove', null,
             { base: '#3d4a5c', color: '#4d5f76', size: 19 });
      return;
    }
    shop.cards.forEach(function (item, i) {
      var x = 330 + i * 310, y = 372;
      var afford = G.gold >= item.price;
      CS.drawCard(ctx, { id: item.id, up: false }, x, y, 196,
                  { dim: item.sold || !afford });
      if (item.sold) {
        CS.text(ctx, 'SOLD', x, y, 34, '#ff8a7a', 'center', true);
      } else {
        CS.text(ctx, '\u25CF ' + item.price + ' gold', x, y + 168, 22,
                afford ? '#ffd166' : '#ff8a7a', 'center', true);
        CS.hit(x - 102, y - 144, 204, 330, 'shop-card', i);
      }
    });
    // Relic + removal services along the bottom
    if (shop.relic) {
      var relic = CS.RELICS[shop.relic.id];
      panel(ctx, 180, 572, 430, 96);
      CS.text(ctx, relic.icon + ' ' + relic.name + '  \u00B7  ' +
              (shop.relic.sold ? 'SOLD' : shop.relic.price + ' gold'),
              395, 600, 21, AMBER, 'center', true);
      CS.text(ctx, relic.text, 395, 632, 16, PARCH);
      if (!shop.relic.sold) CS.hit(180, 572, 430, 96, 'shop-relic');
    }
    panel(ctx, 670, 572, 430, 96);
    CS.text(ctx, 'Card Removal  \u00B7  ' +
            (shop.removalUsed ? 'USED' : shop.removalPrice + ' gold'),
            885, 600, 21, AMBER, 'center', true);
    CS.text(ctx, 'Thin your deck: remove one card forever.', 885, 632, 16, PARCH);
    if (!shop.removalUsed) CS.hit(670, 572, 430, 96, 'shop-remove');
    button(ctx, 1090, 96, 150, 50, 'LEAVE \u25B6', 'shop-leave', null, { size: 19 });
    CS.drawTopBar(ctx);
  };

  // ------------------------------------------------------------------- event
  CS.drawEvent = function (ctx) {
    var G = CS.G, ev = G.event;
    CS.drawBackground(ctx, 'warm');
    CS.text(ctx, '?', 640, 150, 72, AMBER, 'center', true);
    CS.text(ctx, ev.def.title, 640, 222, 42, PARCH, 'center', true);
    ev.def.body.split('\n').forEach(function (line, i) {
      CS.text(ctx, line, 640, 276 + i * 30, 20, '#cfdceb');
    });
    if (!ev.result) {
      ev.def.choices.forEach(function (choice, i) {
        button(ctx, 340, 386 + i * 84, 600, 66, choice.label,
               'event-choice', i, { size: 20, base: '#31455c', color: '#3f5a76' });
      });
    } else {
      panel(ctx, 340, 396, 600, 96);
      CS.wrap(ev.result, 52).forEach(function (line, i) {
        CS.text(ctx, line, 640, 432 + i * 28, 20, PARCH);
      });
      button(ctx, 490, 530, 300, 62, 'CONTINUE \u25B6', 'event-continue', null,
             { size: 22 });
    }
    CS.drawTopBar(ctx);
  };

  // ------------------------------------------------------------- end screens
  function drawEnd(ctx, won) {
    var G = CS.G;
    CS.drawBackground(ctx, won ? 'warm' : 'boss');
    CS.text(ctx, won ? '\u265B' : '\u2620', 640, 168, 84,
            won ? AMBER : '#ff8a7a', 'center', true);
    CS.text(ctx, won ? 'THE SPIRE FALLS SILENT' : 'THE BELL TOLLS FOR YOU',
            640, 262, 54, won ? AMBER : '#ff9d9d', 'center', true);
    CS.text(ctx, won
      ? 'The Hollow Cantor shatters into a thousand quiet bells. You climb down into dawn.'
      : 'Your lantern gutters out on the wet stone. The spire keeps its song.',
      640, 314, 19, '#cfdceb');
    panel(ctx, 440, 356, 400, 196);
    var rows = [
      ['Seed', G.seed],
      ['Fights won', G.stats.fights],
      ['Elites slain', G.stats.elites],
      ['Cards played', G.stats.cardsPlayed],
      ['Deck size', G.deck.length],
      ['Relics held', G.relics.length],
      ['Gold earned', G.stats.goldEarned],
    ];
    rows.forEach(function (row, i) {
      var y = 384 + i * 24;
      CS.text(ctx, row[0], 480, y, 17, '#aebfd2', 'left');
      CS.text(ctx, String(row[1]), 800, y, 17, PARCH, 'right', true);
    });
    button(ctx, 490, 588, 300, 64, 'NEW RUN', 'start-run', null, { size: 24 });
  }
  CS.drawVictory = function (ctx) { drawEnd(ctx, true); };
  CS.drawDefeat = function (ctx) { drawEnd(ctx, false); };
})();
