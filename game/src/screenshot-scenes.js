// screenshot-scenes.js — deterministic preset scenes for screenshots.
// ?shot=cover|map|reward|boss&seed=<n> builds a real run through the same
// engine calls a player makes (new run, relics, combat, played state), then
// arranges the exact moment the screenshot should show. No image editing:
// what you see is the game's own renderer.
(function () {
  'use strict';
  var CS = window.CS = window.CS || {};

  function setHand(cardIds) {
    var c = CS.G.combat;
    c.discardPile = c.discardPile.concat(c.hand);
    c.hand = cardIds.map(function (id) { return CS.makeCard(id); });
  }

  function setEnemyIntent(enemy, moveIdx) {
    enemy.moveIdx = moveIdx;
    CS.rollIntent(enemy);
  }

  // Mid-fight cover: five readable cards, energy, two intents, HP and Block.
  function sceneCover(seed) {
    CS.newRun(seed);
    var G = CS.G;
    ['heavy-peal', 'twin-chimes', 'cinder-ward', 'deep-breath', 'expose']
      .forEach(function (id) { G.deck.push(CS.makeCard(id)); });
    CS.gainRelic('brass-bell');
    CS.gainRelic('moth-lantern');
    G.gold = 128;
    G.hp = 47;
    CS.startCombat('battle', 4);
    var c = G.combat;
    c.enemies = [CS.makeEnemy('wax-sentinel', 4), CS.makeEnemy('rust-moth', 4)];
    c.enemies[0].hp = 31; c.enemies[0].poison = 3;
    c.enemies[1].hp = 19;
    setEnemyIntent(c.enemies[0], 1); // ATTACK 12
    setEnemyIntent(c.enemies[1], 2); // ATTACK 4 x2
    c.turn = 3;
    c.block = 9;
    c.energy = 2;
    setHand(['heavy-peal', 'venom-psalm', 'twin-chimes', 'cinder-ward', 'deep-breath']);
    CS.floater(595, 208, '-14', '#ffd166', true);
    G.log = ['Played Heavy Peal.', 'Wax Sentinel is poisoned.'];
  }

  // The branching map partway through a run, next nodes glowing.
  function sceneMap(seed) {
    CS.newRun(seed);
    var G = CS.G;
    ['twin-chimes', 'cinder-ward', 'grave-bell']
      .forEach(function (id) { G.deck.push(CS.makeCard(id)); });
    CS.gainRelic('ember-heart');
    CS.gainRelic('coin-purse');
    G.hp = 58;
    G.gold = 174;
    G.stats.fights = 3;
    // Walk three tiers up a real path so done/reachable states are genuine.
    for (var step = 0; step < 3; step++) {
      var node = G.nodes[G.reachable[0]];
      node.done = true;
      G.currentNode = node.id;
      G.reachable = node.edges.slice();
    }
    G.screen = 'map';
  }

  // Elite reward: gold, a relic to claim, three cards to choose from.
  function sceneReward(seed) {
    CS.newRun(seed);
    var G = CS.G;
    ['heavy-peal', 'muffle'].forEach(function (id) { G.deck.push(CS.makeCard(id)); });
    CS.gainRelic('sharp-chime');
    G.hp = 39;
    G.gold = 96;
    G.stats.fights = 4;
    G.reward = {
      gold: 68,
      choices: ['grave-bell', 'resonant-edge', 'final-toll'],
      relic: 'venom-vial', relicTaken: false, kind: 'elite',
    };
    G.screen = 'reward';
  }

  // The Hollow Cantor, mid-boss-fight.
  function sceneBoss(seed) {
    CS.newRun(seed);
    var G = CS.G;
    ['final-toll', 'mirror-ward', 'toxin-bloom', 'kindle', 'grave-bell', 'bulwark-rite']
      .forEach(function (id) { G.deck.push(CS.makeCard(id)); });
    CS.gainRelic('ember-heart');
    CS.gainRelic('venom-vial');
    CS.gainRelic('glass-eye');
    G.hp = 44;
    G.gold = 212;
    CS.startCombat('boss', 6);
    var c = G.combat;
    var boss = c.enemies[0];
    boss.hp = 74;
    boss.poison = 5;
    boss.strength = 2;
    setEnemyIntent(boss, 0); // ATTACK 16 (+2 STR)
    c.turn = 4;
    c.block = 6;
    c.energy = 3;
    c.strength = 2;
    setHand(['final-toll', 'mirror-ward', 'toxin-bloom', 'twin-chimes', 'kindle']);
    CS.floater(760, 178, '-24', '#ffd166', true);
    G.log = ['The Hollow Cantor awaits.', 'Poison ticks for 5.'];
  }

  CS.applyShotScene = function (params) {
    var shot = params.get('shot');
    if (!shot) return false;
    var seed = Number(params.get('seed')) || 7;
    CS.shotMode = true;
    if (shot === 'title') { CS.G.seed = seed; CS.G.screen = 'title'; }
    else if (shot === 'cover') sceneCover(seed);
    else if (shot === 'map') sceneMap(seed);
    else if (shot === 'reward') sceneReward(seed);
    else if (shot === 'boss') sceneBoss(seed);
    else return false;
    return true;
  };
})();
