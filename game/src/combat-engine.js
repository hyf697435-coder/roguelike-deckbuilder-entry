// combat-engine.js — the whole game state and every rule that changes it:
// runs, map travel, combat turns, intents, rewards, shops, rests, events.
// Rendering and input live elsewhere; this file never draws.
(function () {
  'use strict';
  var CS = window.CS = window.CS || {};

  var G = CS.G = {
    screen: 'title',        // title|map|battle|reward|rest|shop|event|upgrade|victory|defeat
    seed: 1, rng: CS.makeRng(1),
    hp: 76, maxHp: 76, gold: 60,
    deck: [], relics: [],
    nodes: [], currentNode: -1, reachable: [],
    combat: null, reward: null, shop: null, event: null,
    stats: { fights: 0, elites: 0, cardsPlayed: 0, goldEarned: 0, turns: 0 },
    log: [], floaters: [], particles: [],
    deckView: false, message: '', messageUntil: 0,
  };

  function log(msg) {
    G.log.push(msg);
    if (G.log.length > 4) G.log.shift();
  }
  CS.log = log;

  function floater(x, y, text, color, big, delay) {
    G.floaters.push({
      x: x, y: y, text: text, color: color, big: !!big,
      born: CS.now() + (delay || 0), life: 1100,
    });
  }
  CS.floater = floater;

  function burst(x, y, color, n) {
    for (var i = 0; i < (n || 14); i++) {
      var a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 160;
      G.particles.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
        born: CS.now(), life: 500 + Math.random() * 400, color: color,
        r: 2 + Math.random() * 3,
      });
    }
  }
  CS.burst = burst;

  CS.hasRelic = function (hook) {
    return G.relics.some(function (id) { return CS.RELICS[id].hook === hook; });
  };

  function gainGold(amount) {
    if (CS.hasRelic('gold')) amount = Math.round(amount * 1.3);
    G.gold += amount;
    G.stats.goldEarned += amount;
    return amount;
  }
  CS.gainGold = gainGold;

  function heal(amount) {
    G.hp = Math.min(G.maxHp, G.hp + amount);
  }

  function gainRelic(id) {
    if (G.relics.indexOf(id) >= 0) return false;
    G.relics.push(id);
    if (CS.RELICS[id].hook === 'maxhp') { G.maxHp += 8; heal(8); }
    log('Relic gained: ' + CS.RELICS[id].name);
    return true;
  }
  CS.gainRelic = gainRelic;

  function randomRelic() {
    var owned = G.relics;
    var pool = Object.keys(CS.RELICS).filter(function (id) {
      return owned.indexOf(id) < 0;
    });
    return pool.length ? CS.rngPick(G.rng, pool) : null;
  }

  // Weighted rarity roll for reward / shop cards.
  function rollCardId() {
    var roll = G.rng();
    var rarity = roll < 0.45 ? 'common' : roll < 0.85 ? 'uncommon' : 'rare';
    var pool = CS.CARD_POOL.filter(function (id) {
      return CS.CARDS[id].rarity === rarity;
    });
    return CS.rngPick(G.rng, pool);
  }
  CS.rollCardId = rollCardId;

  // ---------------------------------------------------------------- run setup
  CS.newRun = function (seed) {
    G.seed = seed;
    G.rng = CS.makeRng(seed);
    G.maxHp = 76; G.hp = 76; G.gold = 60;
    G.deck = [];
    ['tolling-blow', 'tolling-blow', 'tolling-blow', 'tolling-blow', 'tolling-blow',
     'iron-mantle', 'iron-mantle', 'iron-mantle', 'iron-mantle', 'venom-psalm']
      .forEach(function (id) { G.deck.push(CS.makeCard(id)); });
    G.relics = [];
    G.nodes = CS.generateMap(G.rng);
    G.currentNode = -1;
    G.reachable = G.nodes.filter(function (n) { return n.tier === 0; })
                         .map(function (n) { return n.id; });
    G.combat = null; G.reward = null; G.shop = null; G.event = null;
    G.stats = { fights: 0, elites: 0, cardsPlayed: 0, goldEarned: 0, turns: 0 };
    G.log = []; G.floaters = []; G.particles = [];
    G.deckView = false;
    G.screen = 'map';
    log('The bell tolls. Climb the spire.');
  };

  CS.enterNode = function (nodeId) {
    if (G.reachable.indexOf(nodeId) < 0) return;
    var node = G.nodes[nodeId];
    G.currentNode = nodeId;
    node.done = true;
    G.reachable = node.edges.slice();
    if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
      startCombat(node.type, node.tier);
    } else if (node.type === 'rest') {
      G.screen = 'rest';
    } else if (node.type === 'shop') {
      openShop();
    } else if (node.type === 'event') {
      openEvent();
    }
  };

  function backToMap() {
    G.combat = null; G.reward = null; G.shop = null; G.event = null;
    G.screen = 'map';
  }
  CS.backToMap = backToMap;

  // ------------------------------------------------------------------- combat
  function makeEnemy(id, tier) {
    var def = CS.ENEMIES[id];
    var hpBonus = def.boss || def.elite ? 0 : tier;
    var hp = def.hp + hpBonus + CS.rngInt(G.rng, -2, 3);
    return {
      id: id, name: def.name, kind: def.kind, scale: def.scale,
      hp: hp, maxHp: hp, block: 0, poison: 0, strength: 0,
      vuln: 0, weak: 0, moveIdx: CS.rngInt(G.rng, 0, def.moves.length - 1),
      intent: null, flashUntil: 0, shakeUntil: 0, dead: false,
    };
  }

  function rollIntent(enemy) {
    var def = CS.ENEMIES[enemy.id];
    enemy.intent = def.moves[enemy.moveIdx % def.moves.length];
    enemy.moveIdx++;
  }
  // Exported for the deterministic screenshot scenes.
  CS.makeEnemy = makeEnemy;
  CS.rollIntent = rollIntent;

  function startCombat(kind, tier) {
    var ids;
    if (kind === 'boss') ids = ['hollow-cantor'];
    else if (kind === 'elite') ids = ['brass-confessor'];
    else ids = CS.rngPick(G.rng, tier <= 1 ? CS.ENCOUNTERS_EARLY : CS.ENCOUNTERS_LATE);
    var c = G.combat = {
      kind: kind, tier: tier, turn: 0, phase: 'player',
      energy: 3, maxEnergy: 3, block: 0, strength: 0,
      playerWeak: 0, playerVuln: 0, retainBlock: false,
      drawPile: CS.shuffle(G.rng, G.deck.slice()),
      hand: [], discardPile: [], exhaustPile: [],
      enemies: ids.map(function (id) { return makeEnemy(id, tier); }),
      selected: -1, cardsPlayedThisTurn: 0, skillDrawUsed: false,
      enemyQueue: [], enemyTimer: 0, over: false,
    };
    if (CS.hasRelic('combat-block')) c.block += 5;
    if (CS.hasRelic('combat-strength')) c.strength += 1;
    if (CS.hasRelic('combat-poison')) {
      c.enemies.forEach(function (e) { e.poison += 2; });
    }
    c.enemies.forEach(rollIntent);
    G.screen = 'battle';
    log(kind === 'boss' ? 'The Hollow Cantor awaits.'
        : kind === 'elite' ? 'An elite blocks the way!'
        : 'Enemies approach!');
    startPlayerTurn();
  }
  CS.startCombat = startCombat;

  function drawCards(n) {
    var c = G.combat;
    for (var i = 0; i < n; i++) {
      if (c.hand.length >= 10) return;
      if (c.drawPile.length === 0) {
        if (c.discardPile.length === 0) return;
        c.drawPile = CS.shuffle(G.rng, c.discardPile);
        c.discardPile = [];
        log('Discard pile shuffled into draw pile.');
      }
      c.hand.push(c.drawPile.pop());
    }
  }
  CS.drawCards = drawCards;

  function startPlayerTurn() {
    var c = G.combat;
    c.turn++;
    G.stats.turns++;
    c.phase = 'player';
    c.energy = c.maxEnergy;
    if (!c.retainBlock) c.block = 0;
    c.retainBlock = false;
    c.cardsPlayedThisTurn = 0;
    c.skillDrawUsed = false;
    c.selected = -1;
    var draw = 5 + (c.turn === 1 && CS.hasRelic('first-draw') ? 2 : 0);
    drawCards(draw);
    CS.sfx.draw();
  }

  function enemyPos(idx) {
    // Shared with the renderer so floaters land on the right enemy.
    var c = G.combat, n = c.enemies.length;
    var spacing = n === 1 ? 0 : n === 2 ? 330 : 270;
    return { x: 760 + (idx - (n - 1) / 2) * spacing, y: 292 };
  }
  CS.enemyPos = enemyPos;

  function damageEnemy(enemy, amount, idx) {
    if (enemy.dead || amount <= 0) return;
    var dealt = amount;
    if (enemy.block > 0) {
      var absorbed = Math.min(enemy.block, dealt);
      enemy.block -= absorbed;
      dealt -= absorbed;
    }
    enemy.hp -= dealt;
    var p = enemyPos(idx);
    floater(p.x, p.y - 130, '-' + amount, dealt > 0 ? '#ffd166' : '#9fb4c7', amount >= 14);
    burst(p.x, p.y - 40, '#e8b75c', amount >= 14 ? 22 : 12);
    enemy.flashUntil = CS.now() + 180;
    enemy.shakeUntil = CS.now() + 260;
    if (enemy.hp <= 0) {
      enemy.hp = 0; enemy.dead = true;
      floater(p.x, p.y - 170, 'SLAIN', '#ff6b6b', true, 120);
      burst(p.x, p.y - 40, '#ff6b6b', 30);
      log(enemy.name + ' is slain.');
    }
  }

  function attackDamage(base, enemy) {
    var c = G.combat;
    var dmg = base + c.strength;
    if (c.playerWeak > 0) dmg = Math.floor(dmg * 0.75);
    if (enemy && enemy.vuln > 0) dmg = Math.floor(dmg * 1.5);
    return Math.max(0, dmg);
  }

  // Play hand[handIdx]; targetIdx is required for single-target cards when
  // more than one enemy lives. Returns true if the card was played.
  CS.playCard = function (handIdx, targetIdx) {
    var c = G.combat;
    if (!c || c.phase !== 'player' || c.over) return false;
    var inst = c.hand[handIdx];
    if (!inst) return false;
    var def = CS.cardDef(inst);
    if (def.cost > c.energy) {
      CS.sfx.error();
      G.message = 'Not enough Energy!';
      G.messageUntil = CS.now() + 1200;
      return false;
    }
    var living = c.enemies.filter(function (e) { return !e.dead; });
    if (def.target === 'enemy') {
      if (targetIdx == null || !c.enemies[targetIdx] || c.enemies[targetIdx].dead) {
        if (living.length === 1) targetIdx = c.enemies.indexOf(living[0]);
        else { c.selected = handIdx; CS.sfx.click(); return false; }
      }
    }
    c.energy -= def.cost;
    c.hand.splice(handIdx, 1);
    c.selected = -1;
    c.cardsPlayedThisTurn++;
    G.stats.cardsPlayed++;
    var target = targetIdx != null ? c.enemies[targetIdx] : null;

    if (def.dmg != null || def.special === 'echo' || def.special === 'blockdmg') {
      var base = def.dmg || 0;
      if (def.special === 'echo') base = (inst.up ? 5 : 3) + 2 * (c.cardsPlayedThisTurn - 1);
      if (def.special === 'blockdmg') base = Math.max(inst.up ? 8 : 4, c.block + (inst.up ? 4 : 0));
      var hits = def.hits || 1;
      if (def.target === 'all') {
        c.enemies.forEach(function (e, i) {
          if (!e.dead) damageEnemy(e, attackDamage(base, e), i);
        });
      } else {
        for (var h = 0; h < hits; h++) {
          damageEnemy(target, attackDamage(base, target), targetIdx);
          if (target.dead) break;
        }
      }
      if (base >= 14) CS.sfx.heavyHit(); else CS.sfx.hit();
    }
    if (def.poison && target && !target.dead) {
      target.poison += def.poison;
      var p = enemyPos(targetIdx);
      floater(p.x, p.y - 150, 'Poison +' + def.poison, '#8be04e', false);
      CS.sfx.poison();
    }
    if (def.poisonAll) {
      c.enemies.forEach(function (e, i) {
        if (e.dead) return;
        e.poison += def.poisonAll;
        var pp = enemyPos(i);
        floater(pp.x, pp.y - 150, 'Poison +' + def.poisonAll, '#8be04e', false);
      });
      CS.sfx.poison();
    }
    if (def.special === 'bloom' && target && !target.dead) {
      var gain = Math.max(inst.up ? 5 : 3, target.poison);
      target.poison += gain;
      floater(enemyPos(targetIdx).x, enemyPos(targetIdx).y - 150,
              'Poison +' + gain, '#8be04e', true);
      CS.sfx.poison();
    }
    if (def.vuln && target) target.vuln += def.vuln;
    if (def.weak && target) target.weak += def.weak;
    if (def.block) { c.block += def.block; CS.sfx.block(); floater(240, 300, 'Block +' + def.block, '#7fd4ff'); }
    if (def.strength) { c.strength += def.strength; floater(240, 270, 'Strength +' + def.strength, '#ffb86b'); }
    if (def.energy) { c.energy += def.energy; floater(150, 470, 'Energy +' + def.energy, '#ffe27a', true); }
    if (def.heal) { heal(def.heal); floater(240, 240, 'Heal +' + def.heal, '#8be04e'); CS.sfx.heal(); }
    if (def.special === 'retain') c.retainBlock = true;
    if (def.draw) drawCards(def.draw);
    if (def.type === 'skill' && !c.skillDrawUsed && CS.hasRelic('skill-draw')) {
      c.skillDrawUsed = true;
      drawCards(1);
    }
    CS.sfx.play();
    log('Played ' + CS.cardName(inst) + '.');

    if (def.exhaust) c.exhaustPile.push(inst); else c.discardPile.push(inst);
    checkCombatEnd();
    return true;
  };

  CS.endTurn = function () {
    var c = G.combat;
    if (!c || c.phase !== 'player' || c.over) return;
    c.discardPile = c.discardPile.concat(c.hand);
    c.hand = [];
    c.selected = -1;
    c.phase = 'enemy';
    c.enemyQueue = c.enemies.filter(function (e) { return !e.dead; });
    c.enemyTimer = CS.now() + 450;
    CS.sfx.click();
  };

  // Called by the main loop; resolves one enemy action at a time so the
  // player can watch intents land.
  CS.tickEnemyPhase = function () {
    var c = G.combat;
    if (!c || c.phase !== 'enemy' || c.over) return;
    if (CS.now() < c.enemyTimer) return;
    var enemy = c.enemyQueue.shift();
    if (!enemy) { finishEnemyPhase(); return; }
    if (!enemy.dead) resolveEnemy(enemy);
    c.enemyTimer = CS.now() + 620;
    if (checkCombatEnd()) return;
    if (c.enemyQueue.length === 0) {
      c.enemyTimer = CS.now() + 500;
      c.phase = 'enemy-done';
    }
  };

  CS.tickEnemyDone = function () {
    var c = G.combat;
    if (!c || c.phase !== 'enemy-done' || c.over) return;
    if (CS.now() < c.enemyTimer) return;
    finishEnemyPhase();
  };

  function resolveEnemy(enemy) {
    var c = G.combat;
    var idx = c.enemies.indexOf(enemy);
    var p = enemyPos(idx);
    // Poison ticks before the enemy acts, then decays by 1.
    if (enemy.poison > 0) {
      var tick = enemy.poison;
      enemy.poison = Math.max(0, enemy.poison - 1);
      enemy.hp -= tick;
      floater(p.x, p.y - 150, 'Poison -' + tick, '#8be04e', tick >= 8);
      CS.sfx.poison();
      if (enemy.hp <= 0) {
        enemy.hp = 0; enemy.dead = true;
        floater(p.x, p.y - 180, 'SLAIN', '#ff6b6b', true, 100);
        log(enemy.name + ' succumbs to poison.');
        return;
      }
    }
    enemy.block = 0; // last turn's block expires as it acts
    var move = enemy.intent;
    if (move.act === 'attack') {
      var hits = move.hits || 1;
      for (var h = 0; h < hits; h++) {
        var dmg = move.dmg + enemy.strength;
        if (enemy.weak > 0) dmg = Math.floor(dmg * 0.75);
        if (c.playerVuln > 0) dmg = Math.floor(dmg * 1.5);
        var absorbed = Math.min(c.block, dmg);
        c.block -= absorbed;
        var through = dmg - absorbed;
        G.hp -= through;
        floater(240, 300 - h * 34,
                through > 0 ? '-' + through + ' HP' : 'Blocked!',
                through > 0 ? '#ff6b6b' : '#7fd4ff', through >= 12, h * 160);
        if (through > 0) { CS.sfx.hurt(); burst(240, 330, '#ff6b6b', 16); }
        else CS.sfx.block();
        log(enemy.name + ' attacks for ' + dmg + '.');
        if (G.hp <= 0) { G.hp = 0; return; }
      }
      if (move.block) enemy.block += move.block;
    } else if (move.act === 'defend') {
      enemy.block += move.block;
      floater(p.x, p.y - 150, 'Block +' + move.block, '#7fd4ff');
      CS.sfx.block();
      log(enemy.name + ' braces behind ' + move.block + ' Block.');
    } else if (move.act === 'buff') {
      enemy.strength += move.strength;
      floater(p.x, p.y - 150, 'Strength +' + move.strength, '#ffb86b', true);
      log(enemy.name + ' grows stronger.');
    } else if (move.act === 'debuff') {
      if (move.weak) c.playerWeak += move.weak;
      if (move.vuln) c.playerVuln += move.vuln;
      floater(240, 280, move.weak && move.vuln ? 'Weak + Vulnerable!'
              : move.weak ? 'Weak!' : 'Vulnerable!', '#c792ff', true);
      CS.sfx.poison();
      log(enemy.name + ' curses you.');
    } else if (move.act === 'summon') {
      var living = c.enemies.filter(function (e) { return !e.dead; }).length;
      if (living < 3) {
        var minion = makeEnemy(move.summon, 0); // summons arrive unscaled
        rollIntent(minion);
        c.enemies.push(minion);
        floater(p.x, p.y - 160, 'Summons ' + minion.name + '!', '#c792ff', true);
        log(enemy.name + ' summons a ' + minion.name + '.');
      } else {
        enemy.block += 8;
        log(enemy.name + ' chants, but the choir is full.');
      }
    }
    if (enemy.vuln > 0) enemy.vuln--;
    if (enemy.weak > 0) enemy.weak--;
    rollIntent(enemy);
  }

  function finishEnemyPhase() {
    var c = G.combat;
    if (c.playerWeak > 0) c.playerWeak--;
    if (c.playerVuln > 0) c.playerVuln--;
    startPlayerTurn();
  }

  function checkCombatEnd() {
    var c = G.combat;
    if (!c || c.over) return true;
    if (G.hp <= 0) {
      c.over = true;
      G.screen = 'defeat';
      CS.sfx.defeat();
      return true;
    }
    if (c.enemies.every(function (e) { return e.dead; })) {
      c.over = true;
      winCombat();
      return true;
    }
    return false;
  }

  function winCombat() {
    var c = G.combat;
    G.stats.fights++;
    if (c.kind === 'elite') G.stats.elites++;
    heal(2); // catch your breath after every fight
    if (CS.hasRelic('after-combat-heal')) heal(3);
    if (c.kind === 'boss') {
      G.screen = 'victory';
      CS.sfx.victory();
      return;
    }
    var gold = c.kind === 'elite' ? CS.rngInt(G.rng, 55, 75)
                                  : CS.rngInt(G.rng, 18, 32);
    gold = gainGold(gold);
    var choices = [];
    while (choices.length < 3) {
      var id = rollCardId();
      if (choices.indexOf(id) < 0) choices.push(id);
    }
    G.reward = {
      gold: gold, choices: choices,
      relic: c.kind === 'elite' ? randomRelic() : null,
      relicTaken: false, kind: c.kind,
    };
    G.screen = 'reward';
    CS.sfx.coin();
    log('Victory! +' + gold + ' gold.');
  }

  CS.takeRewardCard = function (idx) {
    if (!G.reward) return;
    if (idx != null && G.reward.choices[idx]) {
      G.deck.push(CS.makeCard(G.reward.choices[idx]));
      log('Added ' + CS.CARDS[G.reward.choices[idx]].name + ' to your deck.');
      CS.sfx.play();
    }
    finishReward();
  };

  CS.takeRewardRelic = function () {
    if (!G.reward || !G.reward.relic || G.reward.relicTaken) return;
    gainRelic(G.reward.relic);
    G.reward.relicTaken = true;
    CS.sfx.coin();
  };

  function finishReward() {
    // An untaken elite relic is auto-claimed rather than lost by accident.
    if (G.reward && G.reward.relic && !G.reward.relicTaken) {
      gainRelic(G.reward.relic);
    }
    backToMap();
  }

  // ------------------------------------------------------------- rest / shop
  CS.restHeal = function () {
    var amount = Math.floor(G.maxHp * 0.3);
    heal(amount);
    CS.sfx.heal();
    log('You rest and recover ' + amount + ' HP.');
    backToMap();
  };

  CS.openUpgrade = function () { G.screen = 'upgrade'; };

  CS.upgradeCardAt = function (deckIdx) {
    var inst = G.deck[deckIdx];
    if (!inst || inst.up) return;
    inst.up = true;
    CS.sfx.victory();
    log(CS.cardName(inst) + ' forged brighter.');
    backToMap();
  };

  function openShop() {
    var cards = [];
    while (cards.length < 3) {
      var id = rollCardId();
      if (cards.some(function (s) { return s.id === id; })) continue;
      var rarity = CS.CARDS[id].rarity;
      cards.push({
        id: id, sold: false,
        price: rarity === 'rare' ? 150 : rarity === 'uncommon' ? 95 : 55,
      });
    }
    var relic = randomRelic();
    G.shop = {
      cards: cards,
      relic: relic ? { id: relic, price: 160, sold: false } : null,
      removalPrice: 75, removalUsed: false, removing: false,
    };
    G.screen = 'shop';
  }

  CS.buyShopCard = function (idx) {
    var item = G.shop && G.shop.cards[idx];
    if (!item || item.sold) return;
    if (G.gold < item.price) { CS.sfx.error(); return; }
    G.gold -= item.price;
    item.sold = true;
    G.deck.push(CS.makeCard(item.id));
    CS.sfx.coin();
    log('Bought ' + CS.CARDS[item.id].name + '.');
  };

  CS.buyShopRelic = function () {
    var item = G.shop && G.shop.relic;
    if (!item || item.sold) return;
    if (G.gold < item.price) { CS.sfx.error(); return; }
    G.gold -= item.price;
    item.sold = true;
    gainRelic(item.id);
    CS.sfx.coin();
  };

  CS.shopRemoveCardAt = function (deckIdx) {
    if (!G.shop || G.shop.removalUsed) return;
    if (G.gold < G.shop.removalPrice) { CS.sfx.error(); return; }
    var removed = G.deck.splice(deckIdx, 1)[0];
    G.gold -= G.shop.removalPrice;
    G.shop.removalUsed = true;
    G.shop.removing = false;
    CS.sfx.coin();
    log('Removed ' + CS.cardName(removed) + ' from your deck.');
  };

  // ------------------------------------------------------------------- events
  var EVENTS = [
    {
      title: 'The Sunken Shrine',
      body: 'A shrine bell hangs half-drowned in black water.\nIts rope is still warm.',
      choices: [
        { label: 'Ring it  (heal 12 HP)', apply: function () { heal(12); return 'Warmth floods your limbs. +12 HP.'; } },
        { label: 'Cut the rope  (+70 gold)', apply: function () { gainGold(70); return 'The bell sinks. Its clapper was solid gold.'; } },
        { label: 'Pray in silence  (upgrade a random card)', apply: function () {
            var plain = G.deck.filter(function (c) { return !c.up; });
            if (!plain.length) { heal(6); return 'Nothing left to brighten. +6 HP instead.'; }
            var pick = CS.rngPick(G.rng, plain); pick.up = true;
            return CS.cardName(pick) + ' hums with new light.';
          } },
      ],
    },
    {
      title: 'A Moth With Your Face',
      body: 'It lands on your lantern and speaks in your voice:\n\u201CTrade me a memory.\u201D',
      choices: [
        { label: 'Give it a card  (remove a random card, gain a relic)', apply: function () {
            if (G.deck.length > 5) {
              var i = CS.rngInt(G.rng, 0, G.deck.length - 1);
              var gone = G.deck.splice(i, 1)[0];
              var relic = randomRelic();
              if (relic) gainRelic(relic);
              return 'It eats ' + CS.cardName(gone) + ' and leaves a treasure.';
            }
            gainGold(40); return 'It settles for your coins. +40 gold.';
          } },
        { label: 'Shoo it away  (nothing happens)', apply: function () { return 'It laughs with your voice as it leaves.'; } },
        { label: 'Feed it blood  (-8 HP, gain a relic)', apply: function () {
            G.hp = Math.max(1, G.hp - 8);
            var relic = randomRelic();
            if (relic) gainRelic(relic);
            return 'It drinks, bows, and leaves a treasure.';
          } },
      ],
    },
    {
      title: 'The Gambler\u2019s Organ',
      body: 'Every key is a tooth. A plaque reads:\n\u201CPlay, and the spire plays back.\u201D',
      choices: [
        { label: 'Play a hymn  (50%: +90 gold, else -10 HP)', apply: function () {
            if (G.rng() < 0.5) { gainGold(90); return 'Coins rain from the pipes! +90 gold.'; }
            G.hp = Math.max(1, G.hp - 10);
            return 'The organ bites. -10 HP.';
          } },
        { label: 'Tune it  (gain a random rare card)', apply: function () {
            var rares = CS.CARD_POOL.filter(function (id) { return CS.CARDS[id].rarity === 'rare'; });
            var id = CS.rngPick(G.rng, rares);
            G.deck.push(CS.makeCard(id));
            return 'A hidden compartment opens: ' + CS.CARDS[id].name + '!';
          } },
        { label: 'Walk away', apply: function () { return 'The teeth chatter behind you.'; } },
      ],
    },
  ];

  function openEvent() {
    var ev = CS.rngPick(G.rng, EVENTS);
    G.event = { def: ev, result: null };
    G.screen = 'event';
  }

  CS.chooseEvent = function (idx) {
    if (!G.event || G.event.result) return;
    var choice = G.event.def.choices[idx];
    if (!choice) return;
    G.event.result = choice.apply();
    CS.sfx.coin();
  };
})();
