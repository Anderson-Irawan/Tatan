/* Liquid halftone: flat round dots carried by a slow current.
   Two things happen at once. The dots themselves drift and bend with the flow, and the shapes they
   draw stretch, merge and split like the liquid on doubledashcreative.com. One flat colour, no gradients.
   Each <canvas class="wave"> takes its colour from --dot. It runs only while it is on screen,
   and stands still for visitors who ask for less motion. */

(() => {
  "use strict";
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");

  const SPEED = 1;                  /* 1 is the normal pace, 0.5 is half as fast */
  const DRIFT = [24, -11];          /* the current, in pixels a second */
  const SIZES = 24;                 /* dot sizes, drawn once and then stamped */

  /* ---------- smooth noise in three dimensions: across, down and time ---------- */
  const P = new Uint8Array(512);
  let seed = 11;
  const order = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) {
    seed = (seed * 16807) % 2147483647;
    const j = seed % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  for (let i = 0; i < 512; i++) P[i] = order[i & 255];
  const lean = (h, x, y, z) => {
    const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z;
    return (h & 1 ? -u : u) + (h & 2 ? -v : v);
  };
  function noise(x, y, z) {
    const fx = Math.floor(x), fy = Math.floor(y), fz = Math.floor(z);
    const X = fx & 255, Y = fy & 255, Z = fz & 255;
    x -= fx; y -= fy; z -= fz;
    const u = x * x * x * (x * (x * 6 - 15) + 10), v = y * y * y * (y * (y * 6 - 15) + 10), w = z * z * z * (z * (z * 6 - 15) + 10);
    const A = P[X] + Y, B = P[X + 1] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, BA = P[B] + Z, BB = P[B + 1] + Z;
    const mix = (a, b, t) => a + (b - a) * t;
    return mix(
      mix(mix(lean(P[AA] & 15, x, y, z), lean(P[BA] & 15, x - 1, y, z), u), mix(lean(P[AB] & 15, x, y - 1, z), lean(P[BB] & 15, x - 1, y - 1, z), u), v),
      mix(mix(lean(P[AA + 1] & 15, x, y, z - 1), lean(P[BA + 1] & 15, x - 1, y, z - 1), u), mix(lean(P[AB + 1] & 15, x, y - 1, z - 1), lean(P[BB + 1] & 15, x - 1, y - 1, z - 1), u), v), w);
  }

  class Wave {
    constructor(canvas, n) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.time = 20 + n * 37;                             /* every section starts somewhere else in the flow */
      this.tick = this.tick.bind(this);
      this.size();
      if (window.ResizeObserver) new ResizeObserver(() => this.size()).observe(canvas);
      if (window.IntersectionObserver) {
        new IntersectionObserver((e) => { this.seen = e[e.length - 1].isIntersecting; this.wake(); }).observe(canvas);
      } else this.seen = true;
      document.addEventListener("visibilitychange", () => this.wake());
      still.addEventListener?.("change", () => this.wake());
      this.wake();
    }

    size() {
      const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
      if (!w || !h || (w === this.w && h === this.h)) return;
      this.w = w; this.h = h;
      const small = w < 700;
      this.dpr = Math.min(window.devicePixelRatio || 1, small ? 2 : 1.5);
      this.canvas.width = Math.round(w * this.dpr);
      this.canvas.height = Math.round(h * this.dpr);
      this.step = small ? 9 : 11;                          /* half the distance between two dots in a row */
      this.scale = small ? 230 : 390;                      /* how big the liquid shapes are */
      this.sway = small ? 16 : 26;                         /* how far a dot bends off its path */
      this.big = this.step * 0.7;                          /* the biggest dots almost touch */

      /* one strip with every dot size */
      const cell = Math.ceil(this.big * this.dpr) * 2 + 4;
      const strip = document.createElement("canvas");
      strip.width = cell * SIZES; strip.height = cell;
      const s = strip.getContext("2d");
      s.fillStyle = getComputedStyle(this.canvas).getPropertyValue("--dot").trim() || "#EFEFEF";
      for (let i = 0; i < SIZES; i++) {
        s.beginPath();
        s.arc(cell * (i + 0.5), cell / 2, this.big * this.dpr * (i + 1) / SIZES, 0, Math.PI * 2);
        s.fill();
      }
      this.strip = strip; this.cell = cell;
      this.draw();
    }

    draw() {
      const { ctx: g, w, h, strip, cell, dpr, step, scale, sway, time: t } = this;
      if (!strip) return;
      const half = cell / 2, edge = this.big + sway, row = step * 2;
      const dx = DRIFT[0] * t, dy = DRIFT[1] * t;          /* how far the current has carried everything */
      const ox = ((dx % row) + row) % row, oy = ((dy % row) + row) % row;
      const slow = t * 0.13;
      g.clearRect(0, 0, this.canvas.width, this.canvas.height);
      for (let j = -Math.ceil((edge + oy) / step); j * step + oy <= h + edge; j++) {
        for (let i = -2 * Math.ceil((edge + ox) / row) + (j & 1); i * step + ox <= w + edge; i += 2) {
          const x0 = i * step + ox, y0 = j * step + oy;
          const mx = (x0 - dx) / scale, my = (y0 - dy) / scale;                 /* the same spot in the liquid itself */
          const a = noise(mx * 0.65, my * 0.65, slow), b = noise(mx * 0.65 + 31.4, my * 0.65 - 17.2, slow + 9);
          /* folded noise: the liquid bends its own shape */
          const v = noise(mx * 0.9 + a * 2.1, my * 1.1 + b * 2.1, slow * 1.25 + 40);
          const d = (v - 0.02) / 0.28;                                           /* a narrow edge keeps the shapes clear */
          if (d <= 0) continue;
          const n = Math.round((d >= 1 ? 1 : d * (2 - d)) * SIZES) - 1;
          if (n < 1) continue;
          const x = x0 + a * sway * 2, y = y0 + b * sway * 2;
          if (x < -half || y < -half || x > w + half || y > h + half) continue;
          g.drawImage(strip, n * cell, 0, cell, cell, x * dpr - half, y * dpr - half, cell, cell);
        }
      }
    }

    wake() {
      if (still.matches || this.running || !this.seen || document.hidden) return;
      this.running = true;
      this.last = 0;
      requestAnimationFrame(this.tick);
    }
    tick(now) {
      if (still.matches || !this.seen || document.hidden) { this.running = false; return; }
      requestAnimationFrame(this.tick);
      const gone = this.last ? now - this.last : 16;
      if (gone < 12) return;                               /* 60 frames a second is enough on a faster screen */
      this.last = now;
      this.time += Math.min(gone, 100) / 1000 * SPEED;
      this.draw();
    }
  }

  window.TatanWaves = [...document.querySelectorAll("canvas.wave")].filter((c) => c.getContext("2d")).map((c, n) => new Wave(c, n));
})();
