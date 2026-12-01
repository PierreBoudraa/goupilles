// Rendu, sons, écrans et commandes de « Tire la Goupille ! ».
(function (TG) {
  'use strict';

  const W = 540, H = 960, R = TG.R;
  const $ = (id) => document.getElementById(id);
  const INK = '#1a1020';
  const FONT = '"Luckiest Guy", "Arial Black", system-ui, sans-serif';
  const SAVE_KEY = 'tire-la-goupille-v1';
  let save = { stars: {} };
  try { save = Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY)) || {}); } catch (e) { /* illisible */ }
  const writeSave = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* privé */ } };

  // ---------- Images ----------
  const IMG = {}, DARK = {};
  const NAMES = ['hero-brutus', 'dog-cap', 'cat-bow', 'cat-crown', 'cat-glasses', 'cat-monocle', 'cat-scar', 'cat-moustache'];
  function loadImages() {
    return Promise.all(NAMES.map((n) => new Promise((res) => {
      const im = new Image();
      im.onload = () => {
        IMG[n] = im;
        try {
          const c = document.createElement('canvas');
          c.width = im.width; c.height = im.height;
          const g = c.getContext('2d');
          g.drawImage(im, 0, 0);
          g.globalCompositeOperation = 'source-atop';
          g.fillStyle = 'rgba(30,20,20,0.85)';
          g.fillRect(0, 0, c.width, c.height);
          DARK[n] = c;
        } catch (e) { /* ouvert en file:// sur certains navigateurs */ }
        res();
      };
      im.onerror = () => res();
      im.src = 'art/' + n + '.png';
    })));
  }

  // ---------- Sons (Web Audio) ----------
  let ac = null, out = null, noise = null, muted = false;
  function audioInit() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    out = ac.createGain();
    out.gain.value = 0.5;
    out.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function tone(type, f0, f1, dur, vol, delay) {
    if (!ac || muted) return;
    const t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  function hiss(dur, vol, freq, delay) {
    if (!ac || muted) return;
    const t = ac.currentTime + (delay || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise;
    f.type = 'bandpass';
    f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(out);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.05);
  }
  let lastEat = 0, lastSteam = 0;
  const SFX = {
    pull() { hiss(0.18, 0.35, 3000); tone('square', 900, 400, 0.12, 0.08); },
    eat() { if (ac.currentTime - lastEat < 0.05) return; lastEat = ac.currentTime; hiss(0.04, 0.3, 1800); tone('square', 500 + Math.random() * 300, 0, 0.04, 0.05); },
    steam() { if (ac.currentTime - lastSteam < 0.12) return; lastSteam = ac.currentTime; hiss(0.3, 0.2, 5000); },
    flee() { tone('sawtooth', 700, 1300, 0.12, 0.12); tone('sawtooth', 1300, 500, 0.25, 0.12, 0.12); hiss(0.2, 0.2, 1500); },
    burnCat() { hiss(0.5, 0.35, 900); tone('sawtooth', 600, 200, 0.4, 0.12); },
    burn() { hiss(0.7, 0.5, 700); tone('sawtooth', 400, 80, 0.7, 0.2); },
    attack() { tone('sawtooth', 300, 900, 0.15, 0.2); hiss(0.2, 0.3, 2500, 0.1); },
    win() { [0, 0.12, 0.24, 0.36, 0.6].forEach((d, i) => tone('square', [523, 659, 784, 1046, 1318][i], 0, 0.28, 0.12, d)); },
    lose() { [0, 0.2, 0.4].forEach((d, i) => tone('triangle', [392, 330, 262][i], 0, 0.35, 0.18, d)); },
    click() { tone('triangle', 700, 900, 0.05, 0.12); },
  };
  const play = (n) => { if (ac && !muted && SFX[n]) SFX[n](); };

  // ---------- Dessin ----------
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  function resize() {
    const k = Math.min(window.innerWidth / W, window.innerHeight / H);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = Math.floor(W * k) + 'px';
    canvas.style.height = Math.floor(H * k) + 'px';
    canvas.width = Math.floor(W * k * dpr);
    canvas.height = Math.floor(H * k * dpr);
    // les boutons collent au coin haut droit de l'image du jeu
    const right = (window.innerWidth - W * k) / 2;
    $('hud-btns').style.right = Math.max(8, right + 10) + 'px';
    $('hud-btns').style.top = Math.max(8, (window.innerHeight - H * k) / 2 + 10) + 'px';
    $('hud-btns').style.transform = 'scale(' + Math.min(1, k * 1.4) + ')';
    $('hud-btns').style.transformOrigin = 'top right';
  }
  window.addEventListener('resize', resize);

  function text(g, s, x, y, size, fill, o) {
    o = o || {};
    g.save();
    g.font = size + 'px ' + FONT;
    g.textAlign = o.align || 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.globalAlpha *= o.alpha === undefined ? 1 : o.alpha;
    g.lineWidth = o.lw === undefined ? size * 0.2 : o.lw;
    g.strokeStyle = INK;
    if (g.lineWidth > 0) g.strokeText(s, x, y);
    g.fillStyle = fill || '#fff';
    g.fillText(s, x, y);
    g.restore();
  }

  // Images des billes, dessinées une fois
  const SPR = {};
  function makeSprites() {
    const mk = (r, draw) => {
      const c = document.createElement('canvas');
      c.width = c.height = Math.ceil(r * 2 + 4);
      const g = c.getContext('2d');
      g.translate(c.width / 2, c.height / 2);
      draw(g);
      return c;
    };
    SPR.gold = mk(R + 1, (g) => {
      g.beginPath();
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, rr = i % 2 ? R * 0.82 : R + 0.6; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      g.closePath();
      g.fillStyle = '#c0702a';
      g.fill();
      g.lineWidth = 1.6;
      g.strokeStyle = '#4a2410';
      g.stroke();
      g.fillStyle = '#eaa45a';
      g.beginPath(); g.arc(-1.8, -1.8, 2.4, 0, Math.PI * 2); g.fill();
    });
    SPR.water = mk(R + 2.5, (g) => {
      g.fillStyle = '#3a9be8';
      g.beginPath(); g.arc(0, 0, R + 2.2, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.45)';
      g.beginPath(); g.arc(-2, -2.5, 2.2, 0, Math.PI * 2); g.fill();
    });
    SPR.lava = mk(R + 2.5, (g) => {
      const gr = g.createRadialGradient(-1, -1, 1, 0, 0, R + 2.2);
      gr.addColorStop(0, '#ffe066');
      gr.addColorStop(0.45, '#ff8a1f');
      gr.addColorStop(1, '#d7261d');
      g.fillStyle = gr;
      g.beginPath(); g.arc(0, 0, R + 2.2, 0, Math.PI * 2); g.fill();
    });
    SPR.stone = mk(R + 1, (g) => {
      g.fillStyle = '#7b7f8a';
      g.beginPath(); g.arc(0, 0, R + 0.8, 0, Math.PI * 2); g.fill();
      g.lineWidth = 1.5; g.strokeStyle = '#3d3f47'; g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.25)';
      g.beginPath(); g.arc(-2, -2, 2, 0, Math.PI * 2); g.fill();
    });
    SPR.hot = mk(R + 1, (g) => {
      g.fillStyle = '#b5553a';
      g.beginPath(); g.arc(0, 0, R + 0.8, 0, Math.PI * 2); g.fill();
      g.lineWidth = 1.5; g.strokeStyle = '#3d3f47'; g.stroke();
    });
  }

  // Décor fixe d'un niveau : ciel, intérieur de la maison, murs en pierre
  function makeBackground(L) {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#5fb8ff');
    sky.addColorStop(1, '#bfe6ff');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    // papier peint de la maison
    g.fillStyle = '#f3d9b0';
    g.fillRect(40, 130, 460, 790);
    g.fillStyle = '#ebc994';
    for (let x = 52; x < 500; x += 44) g.fillRect(x, 130, 16, 790);
    g.fillStyle = 'rgba(138,63,214,0.12)';
    for (let x = 74; x < 500; x += 44) for (let y = 170; y < 900; y += 70) { g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill(); }
    // toit
    g.beginPath();
    g.moveTo(14, 150); g.lineTo(270, 40); g.lineTo(526, 150); g.closePath();
    g.fillStyle = '#c0392b'; g.fill();
    g.lineWidth = 6; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke();
    g.fillStyle = 'rgba(0,0,0,0.15)';
    for (let y = 70; y < 150; y += 18) { g.fillRect(270 - (y - 40) * 2.3, y, (y - 40) * 4.6, 3); }
    // sol extérieur
    g.fillStyle = '#5cc24a';
    g.fillRect(0, 905, W, 55);
    g.fillStyle = '#3a8f33';
    g.fillRect(0, 905, W, 6);
    // murs : contour sombre, puis pierre claire, puis petites briques
    const seg = (w, width, color) => {
      g.beginPath();
      g.moveTo(w[0], w[1]);
      g.lineTo(w[2], w[3]);
      g.lineCap = 'round';
      g.lineWidth = width;
      g.strokeStyle = color;
      g.stroke();
    };
    for (const w of L.walls) seg(w, 26, INK);
    for (const w of L.walls) seg(w, 18, '#c9b38f');
    for (const w of L.walls) {
      const len = Math.hypot(w[2] - w[0], w[3] - w[1]), n = Math.floor(len / 22);
      for (let i = 1; i < n; i++) {
        const t = i / n, x = w[0] + (w[2] - w[0]) * t, y = w[1] + (w[3] - w[1]) * t;
        g.fillStyle = i % 2 ? '#b39b75' : '#d8c4a0';
        g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill();
      }
    }
    return c;
  }

  // ---------- Partie ----------
  let sim = null, level = 0, bg = null, fx = [], hint = null, tipT = 0, lastPulled = 0, overlay = false;

  function startLevel(i) {
    level = i;
    const L = TG.LEVELS[i];
    sim = new TG.Sim(L);
    bg = makeBackground(L);
    fx = [];
    hint = null;
    tipT = 5;
    overlay = false;
    show(null);
  }

  function addFx(o) { fx.push(Object.assign({ t: 0, life: 1 }, o)); }

  function handleEvents() {
    for (const e of sim.events) {
      switch (e.type) {
        case 'pull': play('pull'); break;
        case 'eat':
          play('eat');
          if (Math.random() < 0.3) addFx({ kind: 'spark', x: e.x, y: e.y, life: 0.4 });
          break;
        case 'steal': play('eat'); break;
        case 'stone':
          play('steam');
          addFx({ kind: 'steam', x: e.x, y: e.y, life: 0.9, vx: (Math.random() - 0.5) * 30 });
          break;
        case 'catFlee': play('flee'); addFx({ kind: 'text', x: e.x, y: e.y - 40, text: 'Pschhh !', color: '#7ec8ff', life: 1.2 }); break;
        case 'catBurn':
          play('burnCat');
          for (let k = 0; k < 6; k++) addFx({ kind: 'smoke', x: e.x + (Math.random() - 0.5) * 40, y: e.y, life: 1.2, vx: (Math.random() - 0.5) * 40 });
          addFx({ kind: 'text', x: e.x, y: e.y - 40, text: 'Kaï !', color: '#ff8a1f', life: 1.2 });
          break;
        case 'burn':
          play('burn');
          for (let k = 0; k < 10; k++) addFx({ kind: 'smoke', x: e.x + (Math.random() - 0.5) * 50, y: e.y, life: 1.6, vx: (Math.random() - 0.5) * 50 });
          break;
        case 'attack': play('attack'); break;
        case 'win':
          play('win');
          for (let k = 0; k < 60; k++) addFx({ kind: 'confetti', x: 270, y: 300, vx: (Math.random() - 0.5) * 700, vy: -300 - Math.random() * 500, life: 2.2, c: ['#ffe066', '#ff5f7e', '#7ec8ff', '#b98cff', '#5cc24a'][k % 5] });
          setTimeout(showWin, 900);
          break;
        case 'lose': play('lose'); setTimeout(showLose, 1200); break;
        default:
      }
    }
    sim.events.length = 0;
  }

  function draw(dt) {
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.drawImage(bg, 0, 0);
    const t = sim.t;
    // billes
    for (const p of sim.parts) {
      const s = p.type === 'stone' && p.hot > 0 ? SPR.hot : SPR[p.type];
      ctx.drawImage(s, p.x - s.width / 2, p.y - s.height / 2);
    }
    drawHero(t);
    for (const c of sim.cats) drawCat(c, t);
    // goupilles
    for (const p of sim.pins) drawPin(p, t);
    // effets
    for (const f of fx) {
      f.t += dt;
      const a = Math.max(0, 1 - f.t / f.life);
      if (f.kind === 'steam') {
        ctx.globalAlpha = a * 0.7;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(f.x + f.vx * f.t, f.y - f.t * 60, 6 + f.t * 18, 0, Math.PI * 2); ctx.fill();
      } else if (f.kind === 'smoke') {
        ctx.globalAlpha = a * 0.6;
        ctx.fillStyle = '#4a4550';
        ctx.beginPath(); ctx.arc(f.x + f.vx * f.t, f.y - f.t * 70, 8 + f.t * 20, 0, Math.PI * 2); ctx.fill();
      } else if (f.kind === 'spark') {
        ctx.globalAlpha = a;
        ctx.fillStyle = '#ffe066';
        ctx.beginPath(); ctx.arc(f.x, f.y - f.t * 40, 3 + a * 3, 0, Math.PI * 2); ctx.fill();
      } else if (f.kind === 'text') {
        text(ctx, f.text, f.x, f.y - f.t * 40, 28, f.color, { alpha: a });
      } else if (f.kind === 'confetti') {
        f.vy += 900 * dt;
        f.x += f.vx * dt; f.y += f.vy * dt;
        ctx.globalAlpha = a;
        ctx.fillStyle = f.c;
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.t * 8);
        ctx.fillRect(-5, -3, 10, 6);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
    fx = fx.filter((f) => f.t < f.life);
    drawHud(dt);
  }

  function drawHero(t) {
    const h = sim.hero, im = h.state === 'burnt' && DARK['hero-brutus'] ? DARK['hero-brutus'] : IMG['hero-brutus'];
    if (!im) return;
    const hh = 124, ww = (im.width / im.height) * hh;
    const bob = h.state === 'idle' ? Math.sin(t * 3) * 2 : 0;
    const k = 1 + h.eatT * 0.5;
    ctx.save();
    ctx.translate(h.x, h.y + 4);
    if (h.state === 'hit') ctx.rotate(-0.4);
    ctx.scale(1 / Math.sqrt(k), k);
    ctx.drawImage(im, -ww / 2, -hh + bob, ww, hh);
    ctx.restore();
    if (h.eatT > 0.2 && Math.random() < 0.25) addFx({ kind: 'text', x: h.x + 30, y: h.y - 130, text: 'Miam !', color: '#ffe066', life: 0.7 });
  }

  function drawCat(c, t) {
    if (c.state === 'flee' && c.t > 2) return;
    if (c.state === 'burnt' && c.t > 1.4) return;
    const im = c.state === 'burnt' && DARK[c.img] ? DARK[c.img] : IMG[c.img];
    ctx.save();
    ctx.translate(c.x, c.y);
    if (c.state === 'burnt') ctx.globalAlpha = Math.max(0, 1 - c.t / 1.4);
    if (c.state === 'flee') ctx.translate(0, -Math.abs(Math.sin(c.t * 18)) * 10);
    const k = 1 + c.eatT * 0.6;
    ctx.scale(1 / Math.sqrt(k), k);
    // corps et queue
    ctx.fillStyle = c.state === 'burnt' ? '#2a2026' : '#8a3fd6';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-22, -20);
    ctx.quadraticCurveTo(-40 - Math.sin(t * 4) * 6, -40, -30, -62);
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.strokeStyle = c.state === 'burnt' ? '#2a2026' : '#8a3fd6';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.ellipse(0, -18, 24, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (im) ctx.drawImage(im, -36, -82, 72, 72 * (im.height / im.width));
    if (c.state === 'flee') {
      ctx.fillStyle = '#7ec8ff';
      for (let k2 = 0; k2 < 3; k2++) { ctx.beginPath(); ctx.arc(-20 + k2 * 20, -90 - ((t * 60 + k2 * 10) % 20), 4, 0, Math.PI * 2); ctx.fill(); }
    }
    if (c.state === 'attack') text(ctx, '!!', 0, -100, 30, '#ff5f7e');
    ctx.restore();
  }

  function drawPin(p, t) {
    if (p.k >= 1) return;
    const off = p.k * p.len * 1.05;
    const ox = p.dx * off, oy = p.dy * off;
    const ax = p.ax + ox, ay = p.ay + oy, bx = p.bx + ox, by = p.by + oy;
    ctx.save();
    ctx.globalAlpha = 1 - p.k * 0.8;
    const hinted = hint === p.id && !p.out;
    if (hinted) {
      ctx.shadowColor = '#ffe066';
      ctx.shadowBlur = 20 + Math.sin(t * 8) * 10;
    }
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.lineWidth = 18;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 11;
    ctx.strokeStyle = hinted ? '#fff3a8' : '#d9dee6';
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.moveTo(ax - p.dy * 2, ay + p.dx * 2 - 2);
    ctx.lineTo(bx - p.dy * 2, by + p.dx * 2 - 2);
    ctx.stroke();
    // poignée en anneau doré
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(ax, ay, 17, 0, Math.PI * 2);
    ctx.fillStyle = hinted ? '#fff3a8' : '#f5b700';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ax, ay, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#3a2a1a';
    ctx.fill();
    ctx.restore();
  }

  function drawHud(dt) {
    const L = TG.LEVELS[level];
    // bandeau du haut
    ctx.fillStyle = 'rgba(26,16,32,0.55)';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(10, 10, 330, 74, 24) : ctx.rect(10, 10, 330, 74);
    ctx.fill();
    text(ctx, 'Niveau ' + (level + 1), 26, 32, 20, '#e2a3f2', { align: 'left', lw: 4 });
    text(ctx, L.name, 26, 60, 22, '#ffffff', { align: 'left', lw: 5 });
    // croquettes mangées / à manger
    const need = sim.needCount, got = sim.eaten;
    const bx = 22, by = 96, bw = 300;
    ctx.fillStyle = 'rgba(26,16,32,0.55)';
    ctx.fillRect(bx - 12, by - 6, bw + 70, 34);
    ctx.fillStyle = '#3a2a1a';
    ctx.fillRect(bx, by, bw, 22);
    ctx.fillStyle = got >= need ? '#5cc24a' : '#f5b700';
    ctx.fillRect(bx, by, bw * Math.min(1, got / need), 22);
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.strokeRect(bx, by, bw, 22);
    ctx.drawImage(SPR.gold, bx + bw + 8, by + 1, 20, 20);
    text(ctx, got + '/' + need, bx + bw / 2, by + 12, 18, '#ffffff', { lw: 4 });
    if (sim.cats.length) {
      const left = sim.cats.filter((c) => c.alive).length;
      text(ctx, '🐱 ' + left, bx + bw + 52, by + 12, 18, left ? '#ff8ab0' : '#5cc24a', { lw: 4 });
    }
    // conseil du niveau
    if (tipT > 0) {
      tipT -= dt;
      const a = Math.min(1, tipT);
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(255,250,240,0.95)';
      ctx.fillRect(40, 860, 460, 40);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.strokeRect(40, 860, 460, 40);
      ctx.globalAlpha = 1;
      text(ctx, L.tip, 270, 881, 17, INK, { lw: 0, alpha: a });
    }
  }

  // ---------- Commandes ----------
  function pinAt(x, y) {
    let best = null, bd = 30;
    for (const p of sim.pins) {
      if (p.out) continue;
      const hx = p.ax, hy = p.ay;
      let d = Math.hypot(x - hx, y - hy) - 8;
      const vx = p.bx - p.ax, vy = p.by - p.ay, l2 = vx * vx + vy * vy;
      const k = Math.max(0, Math.min(1, ((x - p.ax) * vx + (y - p.ay) * vy) / l2));
      d = Math.min(d, Math.hypot(x - p.ax - vx * k, y - p.ay - vy * k));
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }
  function toLogical(e) {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }
  canvas.addEventListener('pointerdown', (e) => {
    audioInit();
    if (!sim || overlay) return;
    const { x, y } = toLogical(e);
    const p = pinAt(x, y);
    if (p && sim.pull(p.id)) { hint = null; lastPulled = sim.t; tipT = Math.min(tipT, 0.5); }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!sim) return;
    const { x, y } = toLogical(e);
    canvas.style.cursor = !overlay && pinAt(x, y) ? 'pointer' : 'default';
  });

  // ---------- Écrans ----------
  const screens = ['screen-title', 'screen-end'];
  function show(id) {
    screens.forEach((s) => $(s).classList.toggle('hidden', s !== id));
    $('hud-btns').classList.toggle('hidden', id === 'screen-title');
  }

  function buildLevels() {
    const box = $('levels');
    box.innerHTML = '';
    TG.LEVELS.forEach((L, i) => {
      const st = save.stars[i] || 0;
      const open = i === 0 || save.stars[i - 1] || /[?&]debug/.test(location.search);
      const b = document.createElement('button');
      b.className = 'lvl' + (open ? '' : ' locked');
      b.innerHTML = '<span class="n">' + (i + 1) + '</span><span class="s">' + (open ? '★'.repeat(st) + '<i>' + '★'.repeat(3 - st) + '</i>' : '🔒') + '</span>';
      b.title = L.name;
      b.addEventListener('click', () => { if (!open) return; audioInit(); play('click'); startLevel(i); });
      box.appendChild(b);
    });
  }

  function showWin() {
    overlay = true;
    const st = sim.stars();
    save.stars[level] = Math.max(save.stars[level] || 0, st);
    writeSave();
    const last = level === TG.LEVELS.length - 1;
    $('end-title').textContent = last ? 'Tous les niveaux réussis !' : 'Miam, gagné !';
    $('end-img').src = 'art/hero-brutus.png';
    $('end-stars').innerHTML = '★'.repeat(st) + '<i>' + '★'.repeat(3 - st) + '</i>';
    $('end-text').textContent = 'Brutus a mangé ' + sim.eaten + ' croquettes sur ' + sim.goldTotal;
    $('btn-next').classList.toggle('hidden', last);
    $('btn-hint2').classList.add('hidden');
    show('screen-end');
  }

  function showLose() {
    overlay = true;
    $('end-title').textContent = 'Raté !';
    $('end-img').src = 'art/' + (sim.cats.some((c) => c.alive) ? 'cat-scar' : 'dog-cap') + '.png';
    $('end-stars').innerHTML = '';
    $('end-text').textContent = sim.reason;
    $('btn-next').classList.add('hidden');
    $('btn-hint2').classList.remove('hidden');
    show('screen-end');
  }

  function act(a) {
    audioInit();
    play('click');
    if (a === 'play') {
      const i = TG.LEVELS.findIndex((L, k) => !save.stars[k]);
      startLevel(i < 0 ? 0 : i);
    } else if (a === 'restart') startLevel(level);
    else if (a === 'next') startLevel(Math.min(level + 1, TG.LEVELS.length - 1));
    else if (a === 'menu') { buildLevels(); show('screen-title'); sim = null; }
    else if (a === 'hint' || a === 'hint2') {
      if (a === 'hint2' || sim.state !== 'play') startLevel(level);
      // la prochaine goupille de la solution, si on l'a suivie jusque-là
      const sol = TG.LEVELS[level].solution;
      const ok = sim.pulled.every((id, k) => sol[k] === id);
      if (!ok) { tipT = 3; TG.LEVELS[level].tipBackup = TG.LEVELS[level].tipBackup || TG.LEVELS[level].tip; TG.LEVELS[level].tip = 'Ce n\'est pas le bon ordre : recommence !'; setTimeout(() => { TG.LEVELS[level].tip = TG.LEVELS[level].tipBackup; }, 3000); return; }
      hint = sol[sim.pulled.length] || null;
    } else if (a === 'mute') {
      muted = !muted;
      document.querySelectorAll('[data-act="mute"]').forEach((b) => { b.textContent = muted ? '🔇' : '🔊'; });
    }
  }
  document.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => act(b.dataset.act)));
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyR' && sim) act('restart');
    if (e.code === 'KeyH' && sim && !overlay) act('hint');
  });

  // ---------- Boucle (simulation à pas fixe de 1/60 s) ----------
  let last = performance.now(), acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (sim) {
      acc += dt;
      let n = 0;
      while (acc >= 1 / 60 && n < 4) { sim.step(1 / 60); handleEvents(); acc -= 1 / 60; n++; }
      if (n === 4) acc = 0;
      draw(dt);
    } else {
      drawTitle(now / 1000);
    }
    requestAnimationFrame(frame);
  }

  // écran titre : une pluie de croquettes derrière le logo
  const titleDrops = Array.from({ length: 70 }, () => ({ x: Math.random() * W, y: Math.random() * H, v: 80 + Math.random() * 160, r: Math.random() * 6 }));
  function drawTitle(t) {
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#5a2399');
    g.addColorStop(1, '#f6b40e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    for (const d of titleDrops) {
      d.y += d.v / 60;
      if (d.y > H + 20) { d.y = -20; d.x = Math.random() * W; }
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(t + d.r);
      ctx.drawImage(SPR.gold, -12, -12, 24, 24);
      ctx.restore();
    }
    if (IMG['hero-brutus']) {
      const im = IMG['hero-brutus'], hh = 300 + Math.sin(t * 2) * 6;
      ctx.drawImage(im, W / 2 + 120 - (im.width / im.height) * hh / 2, H - hh * 0.62, (im.width / im.height) * hh, hh);
    }
  }

  const fontReady = document.fonts && document.fonts.load ? document.fonts.load('40px "Luckiest Guy"').catch(() => {}) : Promise.resolve();
  Promise.all([loadImages(), fontReady]).then(() => {
    makeSprites();
    resize();
    buildLevels();
    show('screen-title');
    $('loading').classList.add('hidden');
    const lv = (location.search.match(/[?&]level=(\d)/) || [])[1];
    if (lv && TG.LEVELS[lv - 1]) startLevel(lv - 1);
    requestAnimationFrame(frame);
  });

  // accès pour les tests automatiques
  TG.app = { get sim() { return sim; }, startLevel, act };
})(window.TG);
