// run-map.js — seeded randomness and the branching spire map.
// One run = 13 nodes in 7 tiers, climbed bottom to top, ending at the Boss.
(function () {
  'use strict';
  var CS = window.CS = window.CS || {};

  // Small fast seeded PRNG (mulberry32): same seed, same run, every time.
  CS.makeRng = function (seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  CS.rngInt = function (rng, lo, hi) { // inclusive both ends
    return lo + Math.floor(rng() * (hi - lo + 1));
  };
  CS.rngPick = function (rng, arr) {
    return arr[Math.floor(rng() * arr.length)];
  };
  CS.shuffle = function (rng, arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  };

  var TIER_COUNTS = [2, 2, 3, 2, 2, 1, 1]; // 13 nodes, last tier is the Boss
  var MAP_TOP = 172, MAP_BOTTOM = 638;

  // Node types for the middle tiers: a shuffled bag that always contains an
  // elite, a shop, an event and a rest, so every run offers real choices.
  function middleTypes(rng) {
    var bag = ['elite', 'shop', 'event', 'rest',
               'battle', 'battle', 'battle', 'battle', 'elite'];
    CS.shuffle(rng, bag);
    return bag;
  }

  CS.generateMap = function (rng) {
    var nodes = [];
    var bag = middleTypes(rng);
    var id = 0;
    for (var tier = 0; tier < TIER_COUNTS.length; tier++) {
      var count = TIER_COUNTS[tier];
      var y = MAP_BOTTOM - (MAP_BOTTOM - MAP_TOP) * (tier / (TIER_COUNTS.length - 1));
      for (var col = 0; col < count; col++) {
        var spread = count === 1 ? 0 : (col / (count - 1) - 0.5) * 560;
        var jitter = count === 1 ? 0 : (rng() - 0.5) * 46;
        var type;
        if (tier === 0) type = 'battle';
        else if (tier === TIER_COUNTS.length - 1) type = 'boss';
        else if (tier === TIER_COUNTS.length - 2) type = 'rest';
        else type = bag.pop();
        nodes.push({
          id: id++, tier: tier, col: col, type: type,
          x: 640 + spread + jitter, y: y,
          edges: [], done: false,
        });
      }
    }
    // Fairness pass: no elite ambush on tier 1, before the deck grows.
    nodes.forEach(function (node) {
      if (node.tier === 1 && node.type === 'elite') {
        var swap = nodes.filter(function (n) {
          return n.tier >= 3 && n.type === 'battle';
        })[0];
        if (swap) { swap.type = 'elite'; node.type = 'battle'; }
      }
    });
    // Wire each node to 1-2 nearest nodes in the tier above, then make sure
    // every upper node is reachable from somewhere below.
    var byTier = TIER_COUNTS.map(function (_, t) {
      return nodes.filter(function (n) { return n.tier === t; });
    });
    for (var t = 0; t < byTier.length - 1; t++) {
      byTier[t].forEach(function (node) {
        var above = byTier[t + 1].slice().sort(function (a, b) {
          return Math.abs(a.x - node.x) - Math.abs(b.x - node.x);
        });
        node.edges.push(above[0].id);
        if (above.length > 1 && rng() < 0.55) node.edges.push(above[1].id);
      });
      byTier[t + 1].forEach(function (upper) {
        var hasIncoming = byTier[t].some(function (n) {
          return n.edges.indexOf(upper.id) >= 0;
        });
        if (!hasIncoming) {
          var nearest = byTier[t].slice().sort(function (a, b) {
            return Math.abs(a.x - upper.x) - Math.abs(b.x - upper.x);
          })[0];
          nearest.edges.push(upper.id);
        }
      });
    }
    return nodes;
  };

  CS.NODE_LABELS = {
    battle: 'BATTLE', elite: 'ELITE', rest: 'REST',
    shop: 'SHOP', event: 'EVENT', boss: 'BOSS',
  };
  CS.NODE_ICONS = {
    battle: '\u2694', elite: '\u2620', rest: '\u263D',
    shop: '\u25CF', event: '?', boss: '\u265B',
  };
})();
