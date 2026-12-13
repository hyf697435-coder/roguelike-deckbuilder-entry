// card-catalog.js — every card, relic and enemy in Cinder Sigil, as plain data.
// The combat engine reads these tables; the renderer reads them for names,
// colours and rules text. Nothing here touches game state.
(function () {
  'use strict';
  var CS = window.CS = window.CS || {};

  // Card fields the engine understands:
  //   cost, type ('attack'|'skill'), rarity ('starter'|'common'|'uncommon'|'rare')
  //   target: 'enemy' (pick one), 'all' (every enemy), 'self' (no pick)
  //   dmg / hits / block / poison / poisonAll / draw / energy / strength /
  //   vuln (enemy takes +50% attack damage) / weak (enemy deals -25%) /
  //   heal / exhaust (leave the fight) / special (engine hook name)
  //   up: field overrides when the card is upgraded at a rest site.
  CS.CARDS = {
    'tolling-blow':   { name: 'Tolling Blow',   cost: 1, type: 'attack', rarity: 'starter',  target: 'enemy', dmg: 7,
                        text: 'Deal 7 damage.', up: { dmg: 10, text: 'Deal 10 damage.' } },
    'iron-mantle':    { name: 'Iron Mantle',    cost: 1, type: 'skill',  rarity: 'starter',  target: 'self', block: 6,
                        text: 'Gain 6 Block.', up: { block: 9, text: 'Gain 9 Block.' } },
    'spark-jab':      { name: 'Spark Jab',      cost: 0, type: 'attack', rarity: 'common',   target: 'enemy', dmg: 3,
                        text: 'Deal 3 damage.', up: { dmg: 5, text: 'Deal 5 damage.' } },
    'venom-psalm':    { name: 'Venom Psalm',    cost: 1, type: 'skill',  rarity: 'common',   target: 'enemy', poison: 4,
                        text: 'Apply 4 Poison.', up: { poison: 6, text: 'Apply 6 Poison.' } },
    'twin-chimes':    { name: 'Twin Chimes',    cost: 1, type: 'attack', rarity: 'common',   target: 'enemy', dmg: 4, hits: 2,
                        text: 'Deal 4 damage twice.', up: { dmg: 5, text: 'Deal 5 damage twice.' } },
    'cinder-ward':    { name: 'Cinder Ward',    cost: 1, type: 'skill',  rarity: 'common',   target: 'self', block: 8,
                        text: 'Gain 8 Block.', up: { block: 11, text: 'Gain 11 Block.' } },
    'deep-breath':    { name: 'Deep Breath',    cost: 1, type: 'skill',  rarity: 'common',   target: 'self', draw: 2,
                        text: 'Draw 2 cards.', up: { draw: 3, text: 'Draw 3 cards.' } },
    'expose':         { name: 'Expose',         cost: 1, type: 'skill',  rarity: 'common',   target: 'enemy', vuln: 2,
                        text: 'Apply 2 Vulnerable.', up: { vuln: 3, text: 'Apply 3 Vulnerable.' } },
    'muffle':         { name: 'Muffle',         cost: 1, type: 'skill',  rarity: 'common',   target: 'enemy', weak: 2, block: 4,
                        text: 'Apply 2 Weak. Gain 4 Block.', up: { weak: 3, block: 6, text: 'Apply 3 Weak. Gain 6 Block.' } },
    'shard-rain':     { name: 'Shard Rain',     cost: 1, type: 'attack', rarity: 'common',   target: 'all', dmg: 4,
                        text: 'Deal 4 damage to ALL enemies.', up: { dmg: 6, text: 'Deal 6 damage to ALL enemies.' } },
    'plague-chant':   { name: 'Plague Chant',   cost: 1, type: 'skill',  rarity: 'common',   target: 'all', poisonAll: 2,
                        text: 'Apply 2 Poison to ALL enemies.', up: { poisonAll: 3, text: 'Apply 3 Poison to ALL enemies.' } },
    'siphon-hymn':    { name: 'Siphon Hymn',    cost: 1, type: 'attack', rarity: 'uncommon', target: 'enemy', dmg: 5, heal: 3,
                        text: 'Deal 5 damage. Heal 3 HP.', up: { dmg: 7, heal: 4, text: 'Deal 7 damage. Heal 4 HP.' } },
    'heavy-peal':     { name: 'Heavy Peal',     cost: 2, type: 'attack', rarity: 'uncommon', target: 'enemy', dmg: 14,
                        text: 'Deal 14 damage.', up: { dmg: 19, text: 'Deal 19 damage.' } },
    'kindle':         { name: 'Kindle',         cost: 0, type: 'skill',  rarity: 'uncommon', target: 'self', energy: 1, exhaust: true,
                        text: 'Gain 1 Energy. Exhaust.', up: { energy: 2, text: 'Gain 2 Energy. Exhaust.' } },
    'swift-fingers':  { name: 'Swift Fingers',  cost: 0, type: 'skill',  rarity: 'uncommon', target: 'self', draw: 1, exhaust: true,
                        text: 'Draw 1 card. Exhaust.', up: { exhaust: false, text: 'Draw 1 card.' } },
    'bulwark-rite':   { name: 'Bulwark Rite',   cost: 2, type: 'skill',  rarity: 'uncommon', target: 'self', block: 14,
                        text: 'Gain 14 Block.', up: { block: 18, text: 'Gain 18 Block.' } },
    'resonant-edge':  { name: 'Resonant Edge',  cost: 1, type: 'skill',  rarity: 'uncommon', target: 'self', strength: 2, exhaust: true,
                        text: 'Gain 2 Strength. Exhaust.', up: { strength: 3, text: 'Gain 3 Strength. Exhaust.' } },
    'echo-strike':    { name: 'Echo Strike',    cost: 1, type: 'attack', rarity: 'uncommon', target: 'enemy', special: 'echo',
                        text: 'Deal 3 damage, +2 for each card played this turn.',
                        up: { text: 'Deal 5 damage, +2 for each card played this turn.' } },
    'iron-resonance': { name: 'Iron Resonance', cost: 1, type: 'attack', rarity: 'uncommon', target: 'enemy', special: 'blockdmg',
                        text: 'Deal damage equal to your Block (min 4).',
                        up: { text: 'Deal damage equal to your Block +4 (min 8).' } },
    'toxin-bloom':    { name: 'Toxin Bloom',    cost: 1, type: 'skill',  rarity: 'uncommon', target: 'enemy', special: 'bloom',
                        text: 'Double the target\u2019s Poison (min +3).',
                        up: { text: 'Double the target\u2019s Poison (min +5).' } },
    'mirror-ward':    { name: 'Mirror Ward',    cost: 1, type: 'skill',  rarity: 'uncommon', target: 'self', block: 6, special: 'retain',
                        text: 'Gain 6 Block. Block does not expire next turn.',
                        up: { block: 9, text: 'Gain 9 Block. Block does not expire next turn.' } },
    'grave-bell':     { name: 'Grave Bell',     cost: 2, type: 'attack', rarity: 'rare',     target: 'all', dmg: 6, poisonAll: 3,
                        text: 'Deal 6 damage and apply 3 Poison to ALL enemies.',
                        up: { dmg: 8, poisonAll: 4, text: 'Deal 8 damage and apply 4 Poison to ALL enemies.' } },
    'sanctuary':      { name: 'Sanctuary',      cost: 2, type: 'skill',  rarity: 'rare',     target: 'self', heal: 8, block: 6, exhaust: true,
                        text: 'Heal 8 HP. Gain 6 Block. Exhaust.',
                        up: { heal: 12, block: 8, text: 'Heal 12 HP. Gain 8 Block. Exhaust.' } },
    'final-toll':     { name: 'Final Toll',     cost: 3, type: 'attack', rarity: 'rare',     target: 'enemy', dmg: 24,
                        text: 'Deal 24 damage.', up: { dmg: 32, text: 'Deal 32 damage.' } },
  };

  CS.CARD_POOL = Object.keys(CS.CARDS).filter(function (id) {
    return CS.CARDS[id].rarity !== 'starter';
  });

  var nextUid = 1;
  // A card instance in a deck/hand: which card, and whether it was upgraded.
  CS.makeCard = function (id, upgraded) {
    return { uid: nextUid++, id: id, up: !!upgraded };
  };
  // Effective definition of an instance (upgrade overrides applied).
  CS.cardDef = function (inst) {
    var base = CS.CARDS[inst.id];
    if (!inst.up || !base.up) return base;
    var merged = {};
    for (var k in base) merged[k] = base[k];
    for (var u in base.up) merged[u] = base.up[u];
    return merged;
  };
  CS.cardName = function (inst) {
    return CS.CARDS[inst.id].name + (inst.up ? '+' : '');
  };

  // Relics: passive treasures from elites, shops and events. `hook` names are
  // checked by the combat engine at the matching moment.
  CS.RELICS = {
    'ember-heart':  { name: 'Ember Heart',  icon: '\u2665', hook: 'maxhp',
                      text: '+8 Max HP, heal 8.' },
    'brass-bell':   { name: 'Brass Bell',   icon: '\u25B2', hook: 'combat-block',
                      text: 'Start each fight with 5 Block.' },
    'moth-lantern': { name: 'Moth Lantern', icon: '\u2726', hook: 'first-draw',
                      text: 'Draw 2 extra cards on turn 1.' },
    'iron-rosary':  { name: 'Iron Rosary',  icon: '\u271A', hook: 'after-combat-heal',
                      text: 'Heal 3 HP after each fight.' },
    'venom-vial':   { name: 'Venom Vial',   icon: '\u2620', hook: 'combat-poison',
                      text: 'Enemies start each fight with 2 Poison.' },
    'coin-purse':   { name: 'Coin Purse',   icon: '\u25CF', hook: 'gold',
                      text: 'Gain 30% more gold.' },
    'sharp-chime':  { name: 'Sharp Chime',  icon: '\u266A', hook: 'combat-strength',
                      text: 'Start each fight with 1 Strength.' },
    'glass-eye':    { name: 'Glass Eye',    icon: '\u25CE', hook: 'skill-draw',
                      text: 'First Skill each turn draws 1 card.' },
  };

  // Enemies. `moves` is the intent cycle the engine walks (with a seeded
  // shuffle of the starting offset): attack dmg x hits, defend block,
  // buff strength, debuff weak/vuln on the player, summon a minion.
  CS.ENEMIES = {
    'rust-moth':       { name: 'Rust Moth',       hp: 24,  kind: 'moth',     scale: 1.0,
                         moves: [ { act: 'attack', dmg: 5 }, { act: 'debuff', weak: 1 },
                                  { act: 'attack', dmg: 4, hits: 2 } ] },
    'drowned-acolyte': { name: 'Drowned Acolyte', hp: 32,  kind: 'acolyte',  scale: 1.05,
                         moves: [ { act: 'attack', dmg: 8 }, { act: 'buff', strength: 2 },
                                  { act: 'attack', dmg: 5, block: 6 } ] },
    'gear-hound':      { name: 'Gear Hound',      hp: 28,  kind: 'hound',    scale: 1.0,
                         moves: [ { act: 'attack', dmg: 5, hits: 2 }, { act: 'attack', dmg: 10 },
                                  { act: 'defend', block: 9 } ] },
    'wax-sentinel':    { name: 'Wax Sentinel',    hp: 42,  kind: 'sentinel', scale: 1.15,
                         moves: [ { act: 'defend', block: 10 }, { act: 'attack', dmg: 11 },
                                  { act: 'buff', strength: 2 } ] },
    'choir-husk':      { name: 'Choir Husk',      hp: 24,  kind: 'husk',     scale: 1.0,
                         moves: [ { act: 'summon', summon: 'rust-moth' }, { act: 'attack', dmg: 7 },
                                  { act: 'debuff', weak: 1, vuln: 1 } ] },
    'glass-eel':       { name: 'Glass Eel',       hp: 30,  kind: 'eel',      scale: 1.0,
                         moves: [ { act: 'attack', dmg: 9 }, { act: 'debuff', vuln: 2 },
                                  { act: 'attack', dmg: 6, hits: 2 } ] },
    'brass-confessor': { name: 'Brass Confessor', hp: 62,  kind: 'confessor', scale: 1.22, elite: true,
                         moves: [ { act: 'attack', dmg: 12 }, { act: 'buff', strength: 3 },
                                  { act: 'attack', dmg: 6, hits: 3 }, { act: 'defend', block: 14 } ] },
    'hollow-cantor':   { name: 'The Hollow Cantor', hp: 108, kind: 'cantor', scale: 1.45, boss: true,
                         moves: [ { act: 'attack', dmg: 12 }, { act: 'summon', summon: 'choir-husk' },
                                  { act: 'buff', strength: 2 }, { act: 'attack', dmg: 7, hits: 2 },
                                  { act: 'defend', block: 14 } ] },
  };

  // Normal-fight encounter tables by depth (early tiers are gentler).
  CS.ENCOUNTERS_EARLY = [
    ['rust-moth', 'rust-moth'], ['gear-hound'], ['drowned-acolyte'],
    ['rust-moth', 'glass-eel'], ['choir-husk'],
  ];
  CS.ENCOUNTERS_LATE = [
    ['wax-sentinel', 'rust-moth'], ['glass-eel', 'gear-hound'],
    ['drowned-acolyte', 'choir-husk'], ['wax-sentinel'],
    ['gear-hound', 'gear-hound'], ['glass-eel', 'drowned-acolyte'],
  ];
})();
