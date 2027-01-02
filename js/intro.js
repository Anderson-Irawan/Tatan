/* Every arrival, at the start of a visit and between pages: on white, two cubes become two Ts that lock into the shape of
   the logo. That shape then opens as a hole on to the page and enlarges, the screen around it
   turning dark, until the page fills the screen. The build repeats while the page is still loading.
   js/start.js decides when; js/site.js calls it. A click or a key skips it. */

(() => {
  "use strict";
  const OUTLINE = [[640.11, 313.39], [693.37, 283.03], [853.15, 374.1], [853.15, 434.82], [799.89, 465.18], [799.89, 586.61], [746.63, 616.97], [586.85, 525.9], [586.85, 465.18], [640.11, 434.82]];                  /* the edge of the whole mark, in the logo's own coordinates */
  const FOCUS = [730, 408], ROOM = 89.9;   /* the point inside it with the most room: the zoom goes in there */

  const PAPER = 255, INK = 20;              /* the grey level of the white and of the dark */
  const PIECES = [45, 73, 230];             /* --blue: the colour of the pieces that cover the screen between pages */
  const SIZE = .5;                          /* how big the build is on screen */
  const SPEED = 3.5, SPEED_INSIDE = 7;      /* the build timings below are played this much faster: on a first visit, and between pages */
  const SLOW_OPEN = 3;                      /* between pages, the logo enlarges this many times slower than it is built */
  const BUILT = 3.4, ZOOM = 2.2, OPEN = BUILT + .3; /* in the same units */

  /* the logo's own grid: one cube is 53.27 across, 30.36 deep, 60.72 tall */
  const P = (x, y, z) => [693.37 + (x - y) * 53.27, 283.03 + (x + y) * 30.36 + (2 - z) * 60.72];
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const span = (t, a, b) => clamp((t - a) / (b - a));
  const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const back = (t) => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2);   /* a small overshoot, then settle */
  const mix = (a, b, t) => a + (b - a) * t;

  /* footprints: a middle cube, a bar that grows both ways (g), a stem that grows from it (d) */
  const topT = (g, d) => { const a = 1 - g, b = 2 + g; return [[a,0],[b,0],[b,1],[2,1],[2,1+d],[1,1+d],[1,1],[a,1]]; };
  const lowT = (g, d) => { const a = 2 - g, b = 3 + g; return [[a,2],[2,2],[2,2-d],[3,2-d],[3,2],[b,2],[b,3],[a,3]]; };

  function path(c, pts) {
    c.beginPath();
    pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
    c.closePath();
  }

  function piece(c, poly, level, move) {
    const at = ([x, y], z) => P(x + move.x, y + move.y, z + move.z);
    const face = (pts, colour) => {
      path(c, pts);
      c.fillStyle = c.strokeStyle = "rgb(" + colour.join() + ")";
      c.lineWidth = .8;
      c.fill();
      c.stroke();
    };
    const walls = [];
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < .001) return;
      const nx = (b[1] - a[1]) / len, ny = -(b[0] - a[0]) / len;
      if (nx + ny < .001) return;                                   /* faces away from us */
      walls.push({ near: a[0] + a[1] + b[0] + b[1], right: nx > ny, pts: [at(a, level), at(b, level), at(b, level + 1), at(a, level + 1)] });
    });
    walls.sort((a, b) => a.near - b.near).forEach((w) => face(w.pts, w.right ? [217, 78, 28] : [242, 96, 42]));
    face(poly.map((p) => at(p, level + 1)), [255, 122, 61]);
  }

  window.TatanIntro = (dark = false) => {   /* dark: the screen is already covered, by the blue pieces */
    const root = document.documentElement;
    const cv = document.createElement("canvas");
    cv.className = "cover";
    cv.setAttribute("aria-hidden", "true");
    document.body.append(cv);
    const c = cv.getContext("2d");

    function draw(t) {
      const d = Math.min(devicePixelRatio || 1, 2), w = root.clientWidth, h = innerHeight;
      if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
      const drop = back(span(t, 0, .6)), grow = ease(span(t, .9, 1.6)), stem = back(span(t, 1.8, 2.4));
      const lock = ease(span(t, 2.6, BUILT));
      const zoom = span(t, OPEN, OPEN + ZOOM);
      const night = dark ? 1 : ease(span(zoom, 0, .25));            /* white turns dark as the enlarging starts */
      const ground = Math.round(mix(PAPER, INK, night));

      c.setTransform(d, 0, 0, d, 0, 0);
      c.globalCompositeOperation = "source-over";
      c.globalAlpha = 1;
      c.fillStyle = "rgb(" + (dark ? PIECES : [ground, ground, ground]).join() + ")";
      c.fillRect(0, 0, w, h);

      /* the camera: centred on the mark, then into it, far enough that its inside covers the screen */
      const k0 = Math.min(w / 720, h / 620) * SIZE, k1 = Math.hypot(w, h) / 2 / ROOM * 1.08;
      const z = ease(zoom);
      const k = k0 * Math.pow(k1 / k0, z);
      const px = mix(w / 2 + (FOCUS[0] - 719.7) * k0, w / 2, z), py = mix(h / 2 + (FOCUS[1] - 450) * k0, h / 2, z);
      c.translate(px, py);
      c.scale(k, k);
      c.translate(-FOCUS[0], -FOCUS[1]);
      c.lineJoin = "round";

      c.globalAlpha = clamp(t / .15);
      const apart = 1 - lock;
      piece(c, lowT(grow, stem), 0, { x: .4 * apart, y: 0, z: (1 - drop) * 1.6 });
      piece(c, topT(grow, stem), 1, { x: -.35 * apart, y: 0, z: (1 - drop) * 2.2 + .25 * apart });

      /* the window: the shape of the logo becomes a hole and the page shows through */
      if (zoom > 0) {
        c.globalCompositeOperation = "destination-out";
        c.globalAlpha = clamp(zoom / .25);
        path(c, OUTLINE);
        c.fillStyle = c.strokeStyle = "#000";
        c.fill();
        c.lineWidth = 2 / k;                /* two pixels past the blocks' edges, so no orange rim is left */
        c.stroke();
        c.globalCompositeOperation = "source-over";
      }
      root.classList.remove("arriving");                            /* the canvas now does the covering */
    }

    let t = 0, last = 0, done = false, ready = false;
    const loaded = new Promise((ok) => (document.readyState === "complete" ? ok() : addEventListener("load", ok, { once: true })));
    Promise.all([loaded, document.fonts && document.fonts.ready]).then(() => { ready = true; });
    setTimeout(() => { ready = true; }, 6000);                      /* never loops for ever */
    const finish = () => {
      done = true;
      cv.remove();
      removeEventListener("pointerdown", finish);
      removeEventListener("keydown", finish);
    };
    addEventListener("pointerdown", finish);
    addEventListener("keydown", finish);
    const tick = (now) => {
      if (done) return;
      if (last) t += Math.min(now - last, 34) / 1000 * (dark ? SPEED_INSIDE / (t >= OPEN ? SLOW_OPEN : 1) : SPEED);       /* counted by frame, so a stall cannot skip it */
      last = now;
      if (!ready && t >= BUILT) t = 0;                              /* still loading: build it again */
      draw(t);
      if (t < OPEN + ZOOM) requestAnimationFrame(tick);
      else finish();
    };
    requestAnimationFrame(tick);
  };
})();
