// Simulation d'un niveau, sans rendu : billes (croquettes, eau, lave, pierre), murs, goupilles,
// Brutus et les chats. Les billes sont résolues par contraintes de position (piles stables),
// avec une grille spatiale pour ne tester que les voisines.
window.TG = window.TG || {};
(function (TG) {
  'use strict';

  const R = 6.5; // rayon des billes
  const D = R * 2;
  const GRAV = 1500;
  const SUB = 3; // sous-pas par image (1/60 s)
  const ITER = 2;
  const HERO = { w: 66, h: 112 }, CAT = { w: 60, h: 70 };

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  class Sim {
    constructor(L) {
      this.L = L;
      this.t = 0;
      this.walls = L.walls.map((w) => ({ ax: w[0], ay: w[1], bx: w[2], by: w[3], w: 10 }));
      this.pins = L.pins.map((p) => {
        const dx = p.a[0] - p.b[0], dy = p.a[1] - p.b[1], len = Math.hypot(dx, dy);
        return { id: p.id, ax: p.a[0], ay: p.a[1], bx: p.b[0], by: p.b[1], w: 8, out: false, k: 0, dx: dx / len, dy: dy / len, len };
      });
      this.parts = [];
      let n = 0;
      for (const f of L.fills) {
        const [x0, y0, x1, y1] = f.rect;
        let row = 0;
        for (let y = y1 - R; y >= y0 + R - 0.01; y -= D * 0.92, row++) {
          for (let x = x0 + R + (row % 2 ? R : 0); x <= x1 - R + 0.01; x += D + 0.3) {
            this.parts.push({ x, y, px: x, py: y, vx: 0, vy: 0, type: f.type, id: n++, dead: false, contact: false, seed: Math.random() * 6 });
          }
        }
      }
      this.goldTotal = this.parts.filter((p) => p.type === 'gold').length;
      this.needCount = Math.ceil(this.goldTotal * L.need);
      this.hero = { x: L.hero[0], y: L.hero[1], w: HERO.w, h: HERO.h, state: 'idle', t: 0, eatT: 0 };
      this.cats = L.cats.map((c) => ({ x: c.x, y: c.y, x0: c.x, w: CAT.w, h: CAT.h, img: c.img, guards: c.guards, alive: true, state: 'idle', wet: 0, t: 0, attackT: 0, eatT: 0 }));
      this.eaten = 0;
      this.stolen = 0;
      this.state = 'play';
      this.reason = '';
      this.events = [];
      this.pulled = [];
      this.calmT = 0;
      this.winT = 0;
      this.maxSpeed = 0;
      this.grid = new Map();
    }

    emit(type, x, y, extra) { this.events.push(Object.assign({ type, x, y }, extra || {})); }

    // Retire une goupille (renvoie false si elle est déjà sortie ou si la partie est finie)
    pull(id) {
      const p = this.pins.find((q) => q.id === id);
      if (!p || p.out || this.state !== 'play') return false;
      p.out = true;
      this.pulled.push(id);
      this.calmT = 0;
      this.emit('pull', (p.ax + p.bx) / 2, (p.ay + p.by) / 2, { id });
      return true;
    }

    step(dt) {
      this.t += dt;
      for (const p of this.pins) if (p.out) p.k = Math.min(1, p.k + dt / 0.3);
      if (this.state === 'lose' && this.hero.state === 'burnt') { /* on laisse tout couler */ }
      const h = dt / SUB;
      for (let s = 0; s < SUB; s++) this.substep(h);
      this.parts = this.parts.filter((p) => !p.dead);
      this.updateCharacters(dt);
      this.judge(dt);
    }

    substep(h) {
      const parts = this.parts;
      for (const p of parts) {
        p.px = p.x; p.py = p.y;
        p.vy += GRAV * h;
        // l'eau et la lave s'étalent un peu (petit frémissement)
        if (p.type === 'water' || p.type === 'lava') p.vx += (Math.random() - 0.5) * 30 * h * 60;
        p.x += p.vx * h; p.y += p.vy * h;
        p.contact = false;
        if (p.hot > 0) p.hot -= h;
      }
      for (let it = 0; it < ITER; it++) {
        this.buildGrid();
        this.solvePairs();
        for (const p of parts) if (!p.dead) this.solveStatic(p);
      }
      let maxS = 0;
      for (const p of parts) {
        let vx = (p.x - p.px) / h, vy = (p.y - p.py) / h;
        if (p.contact) {
          const f = p.type === 'gold' || p.type === 'stone' ? 0.86 : 0.985;
          vx *= f;
        }
        const s = Math.hypot(vx, vy);
        if (s > 1400) { vx *= 1400 / s; vy *= 1400 / s; }
        p.vx = vx; p.vy = vy;
        if (s > maxS && !p.dead) maxS = s;
        if (p.y > 1100 || p.x < -100 || p.x > 640) p.dead = true;
      }
      this.maxSpeed = maxS;
    }

    buildGrid() {
      const g = this.grid;
      g.clear();
      for (const p of this.parts) {
        if (p.dead) continue;
        const k = Math.floor(p.x / D) * 4096 + Math.floor(p.y / D);
        let c = g.get(k);
        if (!c) g.set(k, (c = []));
        c.push(p);
      }
    }

    solvePairs() {
      const g = this.grid;
      for (const p of this.parts) {
        if (p.dead) continue;
        const cx = Math.floor(p.x / D), cy = Math.floor(p.y / D);
        for (let ix = cx - 1; ix <= cx + 1; ix++) {
          for (let iy = cy - 1; iy <= cy + 1; iy++) {
            const c = g.get(ix * 4096 + iy);
            if (!c) continue;
            for (const q of c) {
              if (q.id <= p.id || q.dead) continue;
              const dx = q.x - p.x, dy = q.y - p.y, d2 = dx * dx + dy * dy;
              // eau + lave = pierre (un peu avant le contact, pour que la réaction se voie bien)
              if (d2 < D * D * 1.6) {
                const pt = p.type, qt = q.type;
                if ((pt === 'water' && qt === 'lava') || (pt === 'lava' && qt === 'water')) {
                  p.type = q.type = 'stone';
                  p.hot = q.hot = 0.4;
                  this.emit('stone', (p.x + q.x) / 2, (p.y + q.y) / 2);
                } else if ((pt === 'lava' && qt === 'stone' && q.hot > 0) || (qt === 'lava' && pt === 'stone' && p.hot > 0)) {
                  // la pierre encore fumante refroidit la lave qui la touche, de proche en proche
                  if (Math.random() < 0.12) {
                    const l = pt === 'lava' ? p : q;
                    l.type = 'stone';
                    l.hot = 0.4;
                    if (Math.random() < 0.3) this.emit('stone', l.x, l.y);
                  }
                }
              }
              if (d2 >= D * D || d2 < 1e-6) continue;
              const d = Math.sqrt(d2), corr = (D - d) * 0.5, nx = dx / d, ny = dy / d;
              p.x -= nx * corr; p.y -= ny * corr;
              q.x += nx * corr; q.y += ny * corr;
            }
          }
        }
      }
    }

    // Murs, goupilles encore en place, personnages
    solveStatic(p) {
      for (const w of this.walls) this.capsule(p, w);
      for (const w of this.pins) if (!w.out) this.capsule(p, w);
      const hr = this.hero;
      // Brutus a du flair : il attrape les croquettes qui passent tout près de lui
      if (p.type === 'gold' && hr.state === 'idle' && this.overlap(p, hr, 24)) {
        p.dead = true;
        this.eaten++;
        hr.eatT = 0.25;
        this.emit('eat', p.x, p.y);
        return;
      }
      if (hr.state !== 'gone' && this.overlap(p, hr)) {
        if (p.type === 'gold' && hr.state !== 'burnt') {
          p.dead = true;
          this.eaten++;
          hr.eatT = 0.25;
          this.emit('eat', p.x, p.y);
          return;
        }
        if (p.type === 'lava' && hr.state !== 'burnt') {
          hr.state = 'burnt';
          this.lose('Brutus s\'est brûlé les coussinets !');
          this.emit('burn', hr.x, hr.y - hr.h / 2);
        }
        this.pushOut(p, hr);
      }
      for (const c of this.cats) {
        if (!c.alive) continue;
        // un chat vivant est encore plus gourmand que Brutus
        if (p.type === 'gold' && this.overlap(p, c, 26)) {
          p.dead = true;
          this.stolen++;
          c.eatT = 0.25;
          this.emit('steal', p.x, p.y);
          return;
        }
        if (!this.overlap(p, c)) continue;
        if (p.type === 'lava') {
          c.alive = false;
          c.state = 'burnt';
          c.t = 0;
          this.emit('catBurn', c.x, c.y - c.h / 2);
          continue;
        }
        if (p.type === 'water') {
          c.wet++;
          if (c.wet >= 4) {
            c.alive = false;
            c.state = 'flee';
            c.t = 0;
            this.emit('catFlee', c.x, c.y - c.h / 2);
            continue;
          }
        }
        if (p.type === 'gold') {
          p.dead = true;
          this.stolen++;
          c.eatT = 0.25;
          this.emit('steal', p.x, p.y);
          return;
        }
        this.pushOut(p, c);
      }
    }

    capsule(p, w) {
      const vx = w.bx - w.ax, vy = w.by - w.ay, l2 = vx * vx + vy * vy || 1;
      const t = clamp(((p.x - w.ax) * vx + (p.y - w.ay) * vy) / l2, 0, 1);
      const cx = w.ax + vx * t, cy = w.ay + vy * t;
      const dx = p.x - cx, dy = p.y - cy, d2 = dx * dx + dy * dy, m = R + w.w;
      if (d2 >= m * m) return;
      const d = Math.sqrt(d2);
      let nx, ny;
      if (d > 1e-6) { nx = dx / d; ny = dy / d; }
      else { const l = Math.sqrt(l2); nx = -vy / l; ny = vx / l; }
      p.x = cx + nx * m;
      p.y = cy + ny * m;
      p.contact = true;
    }

    overlap(p, c, pad) {
      const m = R + (pad || 0);
      return p.x > c.x - c.w / 2 - m && p.x < c.x + c.w / 2 + m && p.y > c.y - c.h - m && p.y < c.y + R;
    }

    pushOut(p, c) {
      const l = p.x - (c.x - c.w / 2 - R), r = c.x + c.w / 2 + R - p.x, t = p.y - (c.y - c.h - R), b = c.y + R - p.y;
      const m = Math.min(l, r, t, b);
      if (m === t) p.y -= t;
      else if (m === l) p.x -= l;
      else if (m === r) p.x += r;
      else p.y += b;
      p.contact = true;
    }

    updateCharacters(dt) {
      const h = this.hero;
      h.t += dt;
      h.eatT = Math.max(0, h.eatT - dt);
      for (const c of this.cats) {
        c.t += dt;
        c.eatT = Math.max(0, c.eatT - dt);
        if (c.state === 'flee') { c.x += (c.x0 < 270 ? -1 : 1) * 260 * dt; c.y -= 30 * dt; }
        if (!c.alive || this.state !== 'play') continue;
        // les goupilles qui l'enfermaient sont toutes parties : il fonce sur Brutus
        const free = c.guards.length > 0 && c.guards.every((g) => this.pins.find((p) => p.id === g).out);
        if (free) {
          c.attackT += dt;
          if (c.attackT > 0.45) {
            c.state = 'attack';
            const dir = Math.sign(h.x - c.x);
            c.x += dir * 420 * dt;
            if (Math.abs(h.x - c.x) < (h.w + c.w) / 2) {
              h.state = 'hit';
              this.lose('Un chat a chipé le repas de Brutus !');
              this.emit('attack', h.x, h.y - h.h / 2);
            }
          }
        }
      }
    }

    lose(reason) {
      if (this.state !== 'play') return;
      this.state = 'lose';
      this.reason = reason;
      this.emit('lose', this.hero.x, this.hero.y);
    }

    judge(dt) {
      if (this.state !== 'play') return;
      const catsLeft = this.cats.some((c) => c.alive);
      const goldLeft = this.parts.reduce((n, p) => n + (p.type === 'gold' ? 1 : 0), 0);
      // gagné : plus de chat, assez de croquettes mangées, et on laisse retomber
      if (!catsLeft && this.eaten >= this.needCount) {
        this.winT += dt;
        if (this.winT > 0.9) {
          this.state = 'win';
          this.emit('win', this.hero.x, this.hero.y);
        }
        return;
      }
      this.winT = 0;
      // perdu d'avance : il ne reste plus assez de croquettes en jeu
      if (this.eaten + goldLeft < this.needCount) {
        this.calmT += dt;
        if (this.calmT > 0.8) this.lose(this.stolen > 0 ? 'Les chats ont mangé les croquettes !' : 'Plus assez de croquettes…');
        return;
      }
      // tout est retiré et plus rien ne bouge
      if (this.pins.every((p) => p.out) && this.maxSpeed < 40) {
        this.calmT += dt;
        if (this.calmT > 1.2) this.lose(catsLeft ? 'Il reste un chat dans la maison…' : 'Brutus a encore faim…');
      } else if (this.maxSpeed >= 40) this.calmT = 0;
    }

    stars() {
      const f = this.eaten / Math.max(1, this.goldTotal), n = this.L.need;
      return 1 + (f >= n + 0.2 ? 1 : 0) + (f >= n + 0.4 ? 1 : 0);
    }
  }

  TG.Sim = Sim;
  TG.R = R;
})(window.TG);
