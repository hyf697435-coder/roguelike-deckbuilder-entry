// render-battle.js — canvas drawing for the battle screen, plus the shared
// drawing helpers (background, top bar, cards) every other screen reuses.
// Each frame rebuilds CS.hits: the clickable rectangles input dispatch uses.
(function () {
  'use strict';
  var CS = window.CS = window.CS || {};
  var W = 1280, H = 720;
  CS.W = W; CS.H = H;
  CS.hits = [];
  CS.mouse = { x: -100, y: -100 };

  var INK = '#10151f', PARCH = '#f3e5c3', AMBER = '#e8b75c';
  CS.COLORS = { ink: INK, parchment: PARCH, amber: AMBER };

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  CS.rr = rr;

  function text(ctx, str, x, y, size, color, align, bold) {
    ctx.font = (bold ? 'bold ' : '') + size + 'px Georgia, serif';
    ctx.fillStyle = color;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }
  CS.text = text;

  // Word-wrap into lines of at most `maxChars`, for card rules text.
  function wrap(str, maxChars) {
    var words = str.split(' '), lines = [], line = '';
    words.forEach(function (word) {
      if ((line + ' ' + word).trim().length > maxChars && line) {
        lines.push(line); line = word;
      } else {
        line = (line + ' ' + word).trim();
      }
    });
    if (line) lines.push(line);
    return lines;
  }
  CS.wrap = wrap;

  function hit(x, y, w, h, action, data) {
    CS.hits.push({ x: x, y: y, w: w, h: h, action: action, data: data });
  }
  CS.hit = hit;

  // ------------------------------------------------------------- background
  // Deterministic star/ember field so screenshots never flicker.
  var stars = [];
  (function () {
    var rng = CS.makeRng(4242);
    for (var i = 0; i < 130; i++) {
      stars.push({ x: rng() * W, y: rng() * 460, r: 0.6 + rng() * 1.7, tw: rng() * 6.28 });
    }
  })();

  CS.drawBackground = function (ctx, mood) {
    var grad = ctx.createLinearGradient(0, 0, 0, H);
    if (mood === 'boss') { grad.addColorStop(0, '#1d1024'); grad.addColorStop(1, '#0d0a14'); }
    else if (mood === 'warm') { grad.addColorStop(0, '#1c1a26'); grad.addColorStop(1, '#100e16'); }
    else { grad.addColorStop(0, '#14202e'); grad.addColorStop(1, '#0a0e14'); }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    var t = CS.shotMode ? 2.2 : CS.now() / 1000;
    stars.forEach(function (s) {
      ctx.globalAlpha = 0.35 + 0.3 * Math.sin(t * 1.4 + s.tw);
      ctx.fillStyle = '#cfe3ff';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.29); ctx.fill();
    });
    ctx.globalAlpha = 1;

    // The spire silhouette behind everything, with lit windows.
    ctx.fillStyle = 'rgba(6,9,14,0.85)';
    ctx.beginPath();
    ctx.moveTo(520, 720); ctx.lineTo(585, 190); ctx.lineTo(640, 60);
    ctx.lineTo(695, 190); ctx.lineTo(760, 720); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(300, 720); ctx.lineTo(350, 380); ctx.lineTo(395, 300);
    ctx.lineTo(440, 380); ctx.lineTo(480, 720); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(820, 720); ctx.lineTo(865, 400); ctx.lineTo(905, 325);
    ctx.lineTo(945, 400); ctx.lineTo(985, 720); ctx.closePath(); ctx.fill();
    var rng = CS.makeRng(777);
    ctx.fillStyle = 'rgba(255,196,96,0.85)';
    for (var i = 0; i < 26; i++) {
      var wx = 590 + rng() * 100, wy = 200 + rng() * 440;
      if (rng() < 0.75) ctx.fillRect(wx, wy, 5, 8);
    }
    // Floor glow
    var floor = ctx.createRadialGradient(640, 700, 60, 640, 700, 720);
    floor.addColorStop(0, 'rgba(232,183,92,0.16)');
    floor.addColorStop(1, 'rgba(232,183,92,0)');
    ctx.fillStyle = floor;
    ctx.fillRect(0, 380, W, 340);
  };

  // ---------------------------------------------------------------- top bar
  CS.drawTopBar = function (ctx) {
    var G = CS.G;
    ctx.fillStyle = 'rgba(8,11,17,0.88)';
    ctx.fillRect(0, 0, W, 54);
    ctx.fillStyle = 'rgba(232,183,92,0.5)';
    ctx.fillRect(0, 54, W, 2);
    text(ctx, 'CINDER SIGIL', 118, 28, 21, AMBER, 'center', true);
    // HP
    text(ctx, '\u2665 ' + G.hp + ' / ' + G.maxHp, 300, 28, 22,
         G.hp <= G.maxHp * 0.3 ? '#ff6b6b' : '#ff9d9d', 'center', true);
    // Gold
    text(ctx, '\u25CF ' + G.gold, 440, 28, 22, '#ffd166', 'center', true);
    // Deck (clickable: opens the deck viewer)
    rr(ctx, 520, 10, 130, 36, 8);
    ctx.fillStyle = 'rgba(243,229,195,0.12)'; ctx.fill();
    text(ctx, 'Deck ' + G.deck.length, 585, 29, 19, PARCH, 'center', true);
    hit(520, 10, 130, 36, 'deck-view');
    // Seed
    text(ctx, 'Seed ' + G.seed, 730, 28, 16, '#8fa3b8');
    // Relics
    G.relics.forEach(function (id, i) {
      var x = 830 + i * 44;
      ctx.beginPath(); ctx.arc(x, 27, 17, 0, 6.29);
      ctx.fillStyle = 'rgba(232,183,92,0.18)'; ctx.fill();
      ctx.strokeStyle = AMBER; ctx.lineWidth = 1.5; ctx.stroke();
      text(ctx, CS.RELICS[id].icon, x, 28, 17, AMBER, 'center', true);
      hit(x - 17, 10, 34, 34, 'relic-info', id);
    });
    // Sound toggle
    text(ctx, CS.muted ? '\u2715 sound' : '\u266A sound', 1210, 28, 16, '#8fa3b8');
    hit(1150, 8, 120, 38, 'toggle-sound');
  };

  // ------------------------------------------------------------------- card
  var RARITY_COLORS = {
    starter: '#9fb4c7', common: '#d8c9a3', uncommon: '#6fc3df', rare: '#e8b75c',
  };

  // Draw one card centred at (cx, cy). opts: scale, rotation, dim, glow,
  // costOverride color when unaffordable, faceUp label for shop prices etc.
  CS.drawCard = function (ctx, inst, cx, cy, w, opts) {
    opts = opts || {};
    var def = CS.cardDef(inst);
    var h = w * 1.42;
    ctx.save();
    ctx.translate(cx, cy);
    if (opts.rotation) ctx.rotate(opts.rotation);
    if (opts.scale) ctx.scale(opts.scale, opts.scale);
    // Shadow + body
    rr(ctx, -w / 2 + 4, -h / 2 + 7, w, h, 14);
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
    var body = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    if (def.type === 'attack') { body.addColorStop(0, '#5a2d2d'); body.addColorStop(1, '#3a1d22'); }
    else { body.addColorStop(0, '#24404d'); body.addColorStop(1, '#172b36'); }
    rr(ctx, -w / 2, -h / 2, w, h, 14);
    ctx.fillStyle = body; ctx.fill();
    ctx.lineWidth = opts.glow ? 4 : 2.5;
    ctx.strokeStyle = opts.glow ? '#ffe27a' : RARITY_COLORS[def.rarity];
    ctx.stroke();
    // Art window: a simple sigil per card type
    rr(ctx, -w / 2 + 10, -h / 2 + 40, w - 20, h * 0.34, 9);
    var art = ctx.createLinearGradient(0, -h / 2 + 40, 0, -h / 2 + 40 + h * 0.34);
    art.addColorStop(0, 'rgba(255,210,130,0.30)');
    art.addColorStop(1, 'rgba(20,16,28,0.55)');
    ctx.fillStyle = art; ctx.fill();
    ctx.strokeStyle = 'rgba(243,229,195,0.35)'; ctx.lineWidth = 1; ctx.stroke();
    drawCardSigil(ctx, inst.id, def, 0, -h / 2 + 40 + h * 0.17, w * 0.30);
    // Name
    text(ctx, CS.cardName(inst), 6, -h / 2 + 21, w * 0.108, PARCH, 'center', true);
    // Cost orb
    ctx.beginPath(); ctx.arc(-w / 2 + 4, -h / 2 + 4, w * 0.115, 0, 6.29);
    ctx.fillStyle = opts.unaffordable ? '#7a2e2e' : '#d9932c'; ctx.fill();
    ctx.strokeStyle = '#ffe2a8'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, String(def.cost), -w / 2 + 4, -h / 2 + 5, w * 0.13, '#fff7e0', 'center', true);
    // Type + rarity line
    text(ctx, (def.type === 'attack' ? 'ATTACK' : 'SKILL') + ' \u00B7 ' + def.rarity.toUpperCase(),
         0, -h / 2 + 48 + h * 0.34, w * 0.072, '#cbbd97', 'center', true);
    // Rules text
    var lines = wrap(def.text, 17);
    lines.forEach(function (line, i) {
      text(ctx, line, 0, h * 0.16 + i * w * 0.115, w * 0.098, '#f7ecd2');
    });
    if (opts.dim) {
      rr(ctx, -w / 2, -h / 2, w, h, 14);
      ctx.fillStyle = 'rgba(8,10,14,0.55)'; ctx.fill();
    }
    ctx.restore();
    return h;
  };

  // A little emblem per card so the art window reads at thumbnail size.
  function drawCardSigil(ctx, id, def, x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = '#ffd98a'; ctx.fillStyle = '#ffd98a'; ctx.lineWidth = 3;
    if (def.poison || def.poisonAll || def.special === 'bloom') {
      ctx.beginPath(); // droplet
      ctx.moveTo(0, -r);
      ctx.bezierCurveTo(r * 0.8, -r * 0.1, r * 0.7, r * 0.7, 0, r * 0.85);
      ctx.bezierCurveTo(-r * 0.7, r * 0.7, -r * 0.8, -r * 0.1, 0, -r);
      ctx.fillStyle = 'rgba(139,224,78,0.85)'; ctx.fill();
    } else if (def.block && def.type === 'skill') {
      ctx.beginPath(); // shield
      ctx.moveTo(0, -r); ctx.lineTo(r * 0.8, -r * 0.6); ctx.lineTo(r * 0.8, r * 0.25);
      ctx.quadraticCurveTo(r * 0.8, r * 0.85, 0, r);
      ctx.quadraticCurveTo(-r * 0.8, r * 0.85, -r * 0.8, r * 0.25);
      ctx.lineTo(-r * 0.8, -r * 0.6); ctx.closePath();
      ctx.fillStyle = 'rgba(127,212,255,0.8)'; ctx.fill();
    } else if (def.type === 'attack') {
      ctx.beginPath(); // crossed chime-blades
      ctx.moveTo(-r * 0.7, r * 0.8); ctx.lineTo(r * 0.55, -r * 0.85);
      ctx.lineTo(r * 0.85, -r * 0.55); ctx.lineTo(-r * 0.4, r * 0.8); ctx.closePath();
      ctx.fillStyle = 'rgba(255,150,110,0.9)'; ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.7, r * 0.8); ctx.lineTo(-r * 0.55, -r * 0.85);
      ctx.lineTo(-r * 0.85, -r * 0.55); ctx.lineTo(r * 0.4, r * 0.8); ctx.closePath();
      ctx.fillStyle = 'rgba(255,209,102,0.75)'; ctx.fill();
    } else {
      // bell
      ctx.beginPath();
      ctx.arc(0, -r * 0.15, r * 0.62, Math.PI, 0);
      ctx.lineTo(r * 0.85, r * 0.55); ctx.lineTo(-r * 0.85, r * 0.55); ctx.closePath();
      ctx.fillStyle = 'rgba(232,183,92,0.9)'; ctx.fill();
      ctx.beginPath(); ctx.arc(0, r * 0.78, r * 0.2, 0, 6.29); ctx.fill();
      ctx.fillRect(-2, -r * 1.05, 4, r * 0.35);
    }
    ctx.restore();
  }

  // ----------------------------------------------------------------- enemies
  // Stylised vector creatures, one silhouette family per enemy kind.
  CS.drawEnemyFigure = function (ctx, enemy, x, y, flash) {
    var s = enemy.scale;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    // Ground shadow
    ctx.beginPath(); ctx.ellipse(0, 96, 74, 15, 0, 0, 6.29);
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
    var body = flash ? '#ffffff' : null;
    function fill(color) { ctx.fillStyle = body || color; }
    var kind = enemy.kind;
    if (kind === 'moth') {
      fill('#8a6d4f');
      [-1, 1].forEach(function (dir) {
        ctx.beginPath();
        ctx.ellipse(dir * 52, -38, 54, 30, dir * -0.55, 0, 6.29); ctx.fill();
        ctx.beginPath();
        ctx.ellipse(dir * 44, 8, 42, 22, dir * 0.5, 0, 6.29);
        ctx.fillStyle = body || '#6f563d'; ctx.fill();
      });
      fill('#5d4630');
      ctx.beginPath(); ctx.ellipse(0, 6, 24, 52, 0, 0, 6.29); ctx.fill();
      fill('#3c2d1e');
      ctx.beginPath(); ctx.arc(0, -48, 20, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#ffb84d';
      ctx.beginPath(); ctx.arc(-8, -52, 5, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.arc(8, -52, 5, 0, 6.29); ctx.fill();
      ctx.strokeStyle = body || '#3c2d1e'; ctx.lineWidth = 4;
      [-1, 1].forEach(function (dir) {
        ctx.beginPath(); ctx.moveTo(dir * 6, -64);
        ctx.quadraticCurveTo(dir * 30, -96, dir * 44, -88); ctx.stroke();
      });
    } else if (kind === 'hound') {
      fill('#4d5a66');
      ctx.beginPath(); ctx.ellipse(0, 18, 66, 38, 0, 0, 6.29); ctx.fill(); // torso
      ctx.beginPath(); ctx.arc(-62, -14, 27, 0, 6.29); ctx.fill();          // head
      ctx.beginPath(); // snout
      ctx.moveTo(-84, -6); ctx.lineTo(-108, 4); ctx.lineTo(-82, 12); ctx.closePath(); ctx.fill();
      fill('#39434d');
      ctx.beginPath(); ctx.moveTo(-72, -36); ctx.lineTo(-58, -66); ctx.lineTo(-44, -34); ctx.closePath(); ctx.fill();
      [-42, -14, 26, 52].forEach(function (lx) { // legs
        ctx.fillRect(lx - 7, 42, 14, 52);
      });
      ctx.strokeStyle = body || '#39434d'; ctx.lineWidth = 9; // tail
      ctx.beginPath(); ctx.moveTo(62, 2); ctx.quadraticCurveTo(96, -22, 92, -52); ctx.stroke();
      // gear on the flank
      ctx.strokeStyle = body || '#c9932c'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(8, 14, 24, 0, 6.29); ctx.stroke();
      for (var g = 0; g < 8; g++) {
        var a = g / 8 * 6.283;
        ctx.beginPath();
        ctx.moveTo(8 + Math.cos(a) * 24, 14 + Math.sin(a) * 24);
        ctx.lineTo(8 + Math.cos(a) * 34, 14 + Math.sin(a) * 34);
        ctx.stroke();
      }
      ctx.fillStyle = '#ff5d5d';
      ctx.beginPath(); ctx.arc(-70, -20, 5, 0, 6.29); ctx.fill();
    } else if (kind === 'sentinel' || kind === 'confessor' || kind === 'cantor') {
      var robe = kind === 'cantor' ? '#33243f' : kind === 'confessor' ? '#4a3a20' : '#54452e';
      fill(robe);
      ctx.beginPath(); // robe trapezoid
      ctx.moveTo(-30, -58); ctx.lineTo(30, -58); ctx.lineTo(58, 94); ctx.lineTo(-58, 94);
      ctx.closePath(); ctx.fill();
      fill(kind === 'cantor' ? '#241832' : '#3d3020');
      ctx.beginPath(); // hood
      ctx.arc(0, -66, 34, Math.PI * 0.95, Math.PI * 2.05);
      ctx.lineTo(26, -34); ctx.lineTo(-26, -34); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#0c0a10'; // face void
      ctx.beginPath(); ctx.ellipse(0, -62, 19, 23, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = kind === 'cantor' ? '#c792ff' : '#ffb84d'; // eyes
      ctx.beginPath(); ctx.arc(-7, -66, 3.6, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.arc(7, -66, 3.6, 0, 6.29); ctx.fill();
      // candle / bell staff
      ctx.strokeStyle = body || '#8a6d3b'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(52, 92); ctx.lineTo(52, -78); ctx.stroke();
      ctx.fillStyle = body || '#e8b75c';
      ctx.beginPath(); ctx.arc(52, -88, 13, Math.PI, 0);
      ctx.lineTo(66, -72); ctx.lineTo(38, -72); ctx.closePath(); ctx.fill();
      // chest sigil
      ctx.strokeStyle = body || 'rgba(232,183,92,0.8)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 6, 15, 0, 6.29); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(0, 21); ctx.stroke();
    } else if (kind === 'acolyte' || kind === 'husk') {
      fill(kind === 'husk' ? '#3f4a3a' : '#2e4356');
      ctx.beginPath();
      ctx.moveTo(-26, -50); ctx.lineTo(26, -50); ctx.lineTo(50, 94); ctx.lineTo(-50, 94);
      ctx.closePath(); ctx.fill();
      fill('#c9b18c'); // pale mask face
      ctx.beginPath(); ctx.ellipse(0, -64, 20, 26, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#14100c';
      ctx.beginPath(); ctx.ellipse(-7, -70, 3.4, 5.5, 0, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.ellipse(7, -70, 3.4, 5.5, 0, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, -50, 4.5, 7, 0, 0, 6.29); ctx.fill(); // singing mouth
      ctx.strokeStyle = body || (kind === 'husk' ? '#2c352a' : '#22303f');
      ctx.lineWidth = 11; // arms raised
      ctx.beginPath(); ctx.moveTo(-24, -30); ctx.quadraticCurveTo(-58, -52, -62, -88); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(24, -30); ctx.quadraticCurveTo(58, -52, 62, -88); ctx.stroke();
    } else if (kind === 'eel') {
      ctx.strokeStyle = body || '#7fb8a8'; ctx.lineWidth = 30; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-66, 78);
      ctx.bezierCurveTo(-70, 10, 30, 34, 6, -30);
      ctx.bezierCurveTo(-8, -66, 34, -78, 52, -58);
      ctx.stroke();
      ctx.strokeStyle = body || 'rgba(210,245,235,0.55)'; ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(-62, 70);
      ctx.bezierCurveTo(-64, 14, 24, 30, 2, -28);
      ctx.stroke();
      fill('#9fd4c4');
      ctx.beginPath(); ctx.ellipse(56, -54, 24, 17, 0.5, 0, 6.29); ctx.fill(); // head
      ctx.fillStyle = '#0e2a24';
      ctx.beginPath(); ctx.arc(64, -60, 4.5, 0, 6.29); ctx.fill();
      ctx.strokeStyle = body || '#5d968a'; ctx.lineWidth = 5; // fin
      ctx.beginPath(); ctx.moveTo(-20, -6); ctx.quadraticCurveTo(-52, -30, -44, -58); ctx.stroke();
    }
    ctx.restore();
  };

  function intentLabel(enemy) {
    var m = enemy.intent;
    if (!m) return { icon: '?', label: '' };
    if (m.act === 'attack') {
      var dmg = m.dmg + enemy.strength;
      if (enemy.weak > 0) dmg = Math.floor(dmg * 0.75);
      return { icon: '\u2694', label: dmg + (m.hits > 1 ? ' \u00D7' + m.hits : ''),
               sub: 'ATTACK', color: '#ff8a7a' };
    }
    if (m.act === 'defend') return { icon: '\u26E8', label: String(m.block), sub: 'DEFEND', color: '#7fd4ff' };
    if (m.act === 'buff') return { icon: '\u2191', label: '+' + m.strength + ' STR', sub: 'STRENGTHEN', color: '#ffb86b' };
    if (m.act === 'debuff') return { icon: '\u2726', label: m.weak && m.vuln ? 'WEAK+VULN' : m.weak ? 'WEAK' : 'VULN', sub: 'CURSE', color: '#c792ff' };
    if (m.act === 'summon') return { icon: '\u266A', label: 'SUMMON', sub: 'CALLS AID', color: '#c792ff' };
    return { icon: '?', label: '', sub: '', color: '#fff' };
  }
  CS.intentLabel = intentLabel;

  function drawEnemy(ctx, enemy, idx) {
    var p = CS.enemyPos(idx);
    var now = CS.now();
    var shake = now < enemy.shakeUntil && !CS.shotMode
      ? Math.sin(now / 18) * 5 : 0;
    var bob = CS.shotMode ? 0 : Math.sin(now / 620 + idx * 1.7) * 4;
    var x = p.x + shake, y = p.y + bob;
    var flash = now < enemy.flashUntil;
    if (enemy.dead) {
      ctx.globalAlpha = 0.25;
      CS.drawEnemyFigure(ctx, enemy, x, y + 26, false);
      ctx.globalAlpha = 1;
      text(ctx, 'SLAIN', x, y + 60, 24, '#8fa3b8', 'center', true);
      return;
    }
    // Target highlight while a card is selected
    var c = CS.G.combat;
    if (c.selected >= 0 && c.phase === 'player') {
      var pulse = CS.shotMode ? 0.75 : 0.55 + 0.35 * Math.sin(now / 180);
      ctx.beginPath();
      ctx.ellipse(x, y + 96 * enemy.scale, 86 * enemy.scale, 20, 0, 0, 6.29);
      ctx.strokeStyle = 'rgba(255,226,122,' + pulse + ')';
      ctx.lineWidth = 4; ctx.stroke();
      text(ctx, 'TARGET', x, y + 132 * enemy.scale, 17, '#ffe27a', 'center', true);
    }
    CS.drawEnemyFigure(ctx, enemy, x, y, flash);
    // Intent bubble — big, above the head, readable before you take damage
    var intent = intentLabel(enemy);
    var bw = Math.max(118, intent.label.length * 17 + 56);
    var bx = x - bw / 2, by = Math.max(64, y - 168 * enemy.scale);
    rr(ctx, bx, by, bw, 56, 14);
    ctx.fillStyle = 'rgba(10,13,20,0.92)'; ctx.fill();
    ctx.strokeStyle = intent.color; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, intent.icon + ' ' + intent.label, x, by + 21, 27, intent.color, 'center', true);
    text(ctx, intent.sub, x, by + 43, 13, '#aebfd2', 'center', true);
    // Name + HP bar
    var barW = 190 * Math.min(1.25, enemy.scale);
    var labelScale = Math.min(1.15, enemy.scale);
    text(ctx, enemy.name, x, y + 118 * labelScale, 20, PARCH, 'center', true);
    var barY = y + 132 * labelScale;
    rr(ctx, x - barW / 2, barY, barW, 22, 7);
    ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fill();
    var frac = Math.max(0, enemy.hp / enemy.maxHp);
    if (frac > 0) {
      rr(ctx, x - barW / 2 + 2, barY + 2, (barW - 4) * frac, 18, 5);
      ctx.fillStyle = frac > 0.4 ? '#c94f4f' : '#ff6b6b'; ctx.fill();
    }
    text(ctx, enemy.hp + ' / ' + enemy.maxHp, x, barY + 12, 16, '#ffffff', 'center', true);
    // Status chips under the bar
    var chips = [];
    if (enemy.block > 0) chips.push({ t: '\u26E8 ' + enemy.block, c: '#7fd4ff' });
    if (enemy.poison > 0) chips.push({ t: '\u2620 ' + enemy.poison, c: '#8be04e' });
    if (enemy.strength > 0) chips.push({ t: 'STR +' + enemy.strength, c: '#ffb86b' });
    if (enemy.vuln > 0) chips.push({ t: 'VULN ' + enemy.vuln, c: '#ff9d9d' });
    if (enemy.weak > 0) chips.push({ t: 'WEAK ' + enemy.weak, c: '#c792ff' });
    var chipX = x - (chips.length - 1) * 44;
    chips.forEach(function (chip, i) {
      rr(ctx, chipX + i * 88 - 40, barY + 28, 80, 26, 8);
      ctx.fillStyle = 'rgba(10,13,20,0.88)'; ctx.fill();
      ctx.strokeStyle = chip.c; ctx.lineWidth = 1.5; ctx.stroke();
      text(ctx, chip.t, chipX + i * 88, barY + 42, 16, chip.c, 'center', true);
    });
    hit(x - 95, y - 150 * enemy.scale, 190, 290 * enemy.scale, 'enemy', idx);
  }

  // The bell-keeper: hooded figure with a lantern, bottom-left of the arena.
  function drawPlayer(ctx) {
    var G = CS.G, c = G.combat;
    var x = 205, y = 330;
    ctx.beginPath(); ctx.ellipse(x, y + 96, 70, 14, 0, 0, 6.29);
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
    // Cloak
    var cloak = ctx.createLinearGradient(x, y - 90, x, y + 96);
    cloak.addColorStop(0, '#31556b'); cloak.addColorStop(1, '#16283a');
    ctx.fillStyle = cloak;
    ctx.beginPath();
    ctx.moveTo(x - 28, y - 58); ctx.lineTo(x + 28, y - 58);
    ctx.lineTo(x + 54, y + 94); ctx.lineTo(x - 54, y + 94);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(232,183,92,0.65)'; ctx.lineWidth = 2.5; ctx.stroke();
    // Hood + face
    ctx.fillStyle = '#1d3547';
    ctx.beginPath(); ctx.arc(x, y - 68, 32, Math.PI * 0.95, Math.PI * 2.05);
    ctx.lineTo(x + 24, y - 36); ctx.lineTo(x - 24, y - 36); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8c39a';
    ctx.beginPath(); ctx.ellipse(x, y - 64, 17, 21, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#241a12';
    ctx.beginPath(); ctx.arc(x - 6, y - 68, 2.8, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 6, y - 68, 2.8, 0, 6.29); ctx.fill();
    // Lantern arm
    ctx.strokeStyle = '#16283a'; ctx.lineWidth = 12; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + 26, y - 30);
    ctx.quadraticCurveTo(x + 66, y - 18, x + 72, y + 12); ctx.stroke();
    var glow = ctx.createRadialGradient(x + 74, y + 34, 4, x + 74, y + 34, 74);
    glow.addColorStop(0, 'rgba(255,205,110,0.85)');
    glow.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x + 74, y + 34, 74, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#3a2c16';
    rr(ctx, x + 60, y + 16, 28, 38, 5); ctx.fill();
    ctx.fillStyle = '#ffd98a';
    rr(ctx, x + 65, y + 22, 18, 26, 4); ctx.fill();
    // Name + HP + block
    text(ctx, 'THE BELL-KEEPER', x, y + 118, 18, PARCH, 'center', true);
    var barW = 200, barY = y + 132;
    rr(ctx, x - barW / 2, barY, barW, 24, 7);
    ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fill();
    var frac = Math.max(0, G.hp / G.maxHp);
    if (frac > 0) {
      rr(ctx, x - barW / 2 + 2, barY + 2, (barW - 4) * frac, 20, 5);
      ctx.fillStyle = frac > 0.3 ? '#5da85d' : '#ff6b6b'; ctx.fill();
    }
    text(ctx, '\u2665 ' + G.hp + ' / ' + G.maxHp, x, barY + 13, 17, '#ffffff', 'center', true);
    if (c.block > 0) {
      rr(ctx, x - 52, barY - 58, 104, 28, 8);
      ctx.fillStyle = 'rgba(10,13,20,0.9)'; ctx.fill();
      ctx.strokeStyle = '#7fd4ff'; ctx.lineWidth = 2; ctx.stroke();
      text(ctx, '\u26E8 BLOCK ' + c.block, x, barY - 43, 17, '#7fd4ff', 'center', true);
    }
    var chips = [];
    if (c.strength > 0) chips.push('STR +' + c.strength);
    if (c.playerWeak > 0) chips.push('WEAK ' + c.playerWeak);
    if (c.playerVuln > 0) chips.push('VULN ' + c.playerVuln);
    chips.forEach(function (chip, i) {
      text(ctx, chip, x - 70 + i * 76, barY + (c.block > 0 ? 72 : 44), 15, '#ffb86b', 'center', true);
    });
  }

  function drawPile(ctx, x, y, count, label, color) {
    rr(ctx, x - 34, y - 46, 68, 92, 9);
    ctx.fillStyle = 'rgba(20,26,38,0.92)'; ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
    rr(ctx, x - 26, y - 38, 52, 76, 7);
    ctx.strokeStyle = 'rgba(243,229,195,0.35)'; ctx.lineWidth = 1; ctx.stroke();
    text(ctx, String(count), x, y - 4, 30, '#ffffff', 'center', true);
    text(ctx, label, x, y + 24, 12, color, 'center', true);
  }

  // Hand layout shared by rendering and hover detection.
  CS.handLayout = function () {
    var c = CS.G.combat;
    var n = c.hand.length;
    var cardW = n <= 5 ? 150 : n <= 7 ? 140 : 126;
    var spacing = n <= 1 ? 0 : Math.min(cardW + 14, 900 / (n - 1));
    var totalW = spacing * (n - 1);
    var startX = 640 - totalW / 2;
    return c.hand.map(function (inst, i) {
      var t = n <= 1 ? 0 : (i / (n - 1) - 0.5);
      return {
        inst: inst, idx: i, w: cardW,
        x: startX + i * spacing,
        y: 608 + Math.abs(t) * 18,
        rotation: t * 0.10,
      };
    });
  };

  CS.drawBattle = function (ctx) {
    var G = CS.G, c = G.combat;
    CS.drawBackground(ctx, c.kind === 'boss' ? 'boss' : 'battle');
    // Arena floor line
    ctx.fillStyle = 'rgba(232,183,92,0.35)';
    ctx.fillRect(60, 452, 1160, 2);
    text(ctx, (c.kind === 'boss' ? 'BOSS' : c.kind === 'elite' ? 'ELITE FIGHT' : 'BATTLE') +
         '  \u00B7  Turn ' + c.turn,
         640, 84, 19, c.kind === 'battle' ? '#8fa3b8' : '#ff9d9d', 'center', true);

    drawPlayer(ctx);
    c.enemies.forEach(function (enemy, i) { drawEnemy(ctx, enemy, i); });

    // Combat log, top-left under the bar
    G.log.forEach(function (line, i) {
      text(ctx, line, 28, 84 + i * 22, 15, 'rgba(207,220,235,0.85)', 'left');
    });

    // Energy orb
    var ex = 118, ey = 560;
    var orb = ctx.createRadialGradient(ex - 12, ey - 14, 6, ex, ey, 52);
    orb.addColorStop(0, '#ffe9b0'); orb.addColorStop(0.55, '#e8a83c'); orb.addColorStop(1, '#9a6414');
    ctx.beginPath(); ctx.arc(ex, ey, 50, 0, 6.29);
    ctx.fillStyle = orb; ctx.fill();
    ctx.strokeStyle = '#ffe2a8'; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, c.energy + '/' + c.maxEnergy, ex, ey - 4, 34, '#2c1c05', 'center', true);
    text(ctx, 'ENERGY', ex, ey + 24, 13, '#2c1c05', 'center', true);

    // Piles
    drawPile(ctx, 64, 648, c.drawPile.length, 'DRAW', '#7fd4ff');
    drawPile(ctx, 1216, 648, c.discardPile.length, 'DISCARD', '#cbbd97');
    if (c.exhaustPile.length > 0) {
      text(ctx, 'Exhausted ' + c.exhaustPile.length, 1216, 592, 14, '#8fa3b8', 'center', true);
    }

    // End Turn button — big and unmistakable
    var canEnd = c.phase === 'player';
    rr(ctx, 1080, 512, 168, 62, 14);
    ctx.fillStyle = canEnd ? '#b7791f' : 'rgba(60,66,78,0.9)'; ctx.fill();
    ctx.strokeStyle = canEnd ? '#ffe2a8' : '#5a6577'; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, canEnd ? 'END TURN \u25B6' : 'ENEMY TURN', 1164, 544, 20,
         canEnd ? '#fff7e0' : '#aebfd2', 'center', true);
    text(ctx, 'Space', 1164, 590, 13, '#8fa3b8');
    if (canEnd) hit(1080, 512, 168, 62, 'end-turn');

    if (c.selected >= 0) {
      text(ctx, 'Choose a target  (Esc to cancel)', 640, 486, 22, '#ffe27a', 'center', true);
    }
    if (G.message && CS.now() < G.messageUntil) {
      text(ctx, G.message, 640, 486, 24, '#ff8a7a', 'center', true);
    }

    // Hand of cards, hovered/selected card drawn last and raised
    var layout = CS.handLayout();
    var hoverIdx = -1;
    if (c.phase === 'player') {
      for (var i = layout.length - 1; i >= 0; i--) {
        var L = layout[i];
        if (Math.abs(CS.mouse.x - L.x) < L.w / 2 &&
            Math.abs(CS.mouse.y - L.y) < L.w * 0.71) { hoverIdx = i; break; }
      }
    }
    CS.hoverCard = hoverIdx;
    var order = layout.map(function (L) { return L.idx; })
      .sort(function (a, b) {
        var rank = function (i) { return i === hoverIdx ? 2 : i === c.selected ? 1 : 0; };
        return rank(a) - rank(b);
      });
    order.forEach(function (i) {
      var L = layout[i];
      var def = CS.cardDef(L.inst);
      var isHover = i === hoverIdx, isSel = i === c.selected;
      var raise = isHover ? 58 : isSel ? 42 : 0;
      var scale = isHover ? 1.16 : isSel ? 1.08 : 1;
      CS.drawCard(ctx, L.inst, L.x, L.y - raise, L.w, {
        rotation: isHover || isSel ? 0 : L.rotation,
        scale: scale,
        glow: isSel,
        unaffordable: def.cost > c.energy,
        dim: def.cost > c.energy && !isHover,
      });
      // Keyboard shortcut number
      text(ctx, String(i + 1), L.x, L.y - raise + L.w * 0.71 * scale + 14,
           15, '#8fa3b8', 'center', true);
      hit(L.x - L.w / 2, L.y - raise - L.w * 0.71 * scale,
          L.w, L.w * 1.42 * scale, 'card', i);
    });

    CS.drawTopBar(ctx);
    CS.drawFloaters(ctx);
  };

  // Floating damage numbers and particles, aged by the main loop clock.
  CS.drawFloaters = function (ctx) {
    var now = CS.now();
    CS.G.particles = CS.G.particles.filter(function (p) {
      var age = now - p.born;
      if (age < 0) return true;
      if (age > p.life) return false;
      var t = age / 1000;
      ctx.globalAlpha = 1 - age / p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x + p.vx * t, p.y + p.vy * t + 260 * t * t, p.r, 0, 6.29);
      ctx.fill();
      ctx.globalAlpha = 1;
      return true;
    });
    CS.G.floaters = CS.G.floaters.filter(function (f) {
      var age = now - f.born;
      if (age < 0) return true;
      if (age > f.life) return false;
      var rise = CS.shotMode ? 26 : (age / f.life) * 64;
      ctx.globalAlpha = CS.shotMode ? 1 : Math.min(1, 1.6 - age / f.life);
      ctx.font = 'bold ' + (f.big ? 40 : 28) + 'px Georgia, serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(5,8,12,0.85)';
      ctx.strokeText(f.text, f.x, f.y - rise);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y - rise);
      ctx.globalAlpha = 1;
      return true;
    });
  };
})();
