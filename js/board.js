/* The home page is a jigsaw. This file works out the shape of every piece, draws the flat version,
   and opens a piece when it is clicked. js/mosaic.js takes the same shapes and builds them in 3D.

   The pieces are laid out by the grid in css/home-board.css. Here we look at where they are, find every
   edge that two of them share, and give one a knob and the other a matching socket. */

(() => {
  "use strict";
  const board = document.querySelector(".board");
  if (!board) return;
  const root = document.documentElement, still = matchMedia("(prefers-reduced-motion: reduce)");
  const tiles = [...board.querySelectorAll(".tile")];
  const SLIDE = "cubic-bezier(.65, 0, .15, 1)", LAND = "cubic-bezier(.2, 1.12, .32, 1)";

  /* ---------- the shapes. Every piece becomes a list of steps: [x, y] is a line to there,
     [cx, cy, x, y] a curve to x, y. Measured from the piece's own top left corner. ---------- */
  function shapes() {
    const gap = parseFloat(getComputedStyle(board).columnGap) || 0;
    const box = tiles.map((t) => ({ x: t.offsetLeft, y: t.offsetTop, w: t.offsetWidth, h: t.offsetHeight }));
    const small = Math.min(...box.map((b) => Math.min(b.w, b.h)));
    /* the proportions of the Think Tatanic pieces: a knob about as wide as it is long, tight inner corners,
       and a big round one wherever a piece makes a corner of the whole set */
    const deep = Math.round(Math.max(12, Math.min(56, small * 0.185))), half = deep * 0.64, r = small * 0.1, round = small * 0.24;
    const right = Math.max(...box.map((b) => b.x + b.w)), foot = Math.max(...box.map((b) => b.y + b.h)), left = Math.min(...box.map((b) => b.x)), head = Math.min(...box.map((b) => b.y));
    /* sides run clockwise: top, right, bottom, left. Each holds [place along the side, knob 1 or socket -1] */
    const sides = box.map(() => [[], [], [], []]);
    /* where the words are, so that no knob is pushed through one */
    const home = board.getBoundingClientRect(), words = tiles.map((t) => [...t.querySelectorAll("b, h1")].map((el) => {
      const q = document.createRange(); q.selectNodeContents(el);
      const c = q.getBoundingClientRect();
      return [c.left - home.left, c.top - home.top, c.right - home.left, c.bottom - home.top];
    }));
    const room = deep + gap + 4, logo = tiles.findIndex((t) => t.classList.contains("tile-logo"));
    /* every knob sits in the middle of the edge that two pieces share: [place, way]. The logo piece is the
       classic one, a socket above and below and a knob on each side. */
    function spot(i, j, from, to, line, flat) {
      if (to - from < (half + gap + deep * 0.6 + r) * 2) return [0, 0];      /* too short for a knob between two round corners */
      const mid = (from + to) / 2;
      if (i === logo) return [mid, flat ? -1 : 1];
      if (j === logo) return [mid, flat ? 1 : -1];
      const first = (i + j) % 2 ? 1 : -1, free = (way) => {
        const lo = way > 0 ? line : line - room, hi = way > 0 ? line + room : line, a = mid - half - gap, b = mid + half + gap;
        return !words[way > 0 ? j : i].some(([x1, y1, x2, y2]) => flat ? a < x2 && b > x1 && lo < y2 && hi > y1 : a < y2 && b > y1 && lo < x2 && hi > x1);
      };
      return [mid, free(first) ? first : -first];
    }
    box.forEach((a, i) => box.forEach((b, j) => {
      if (i === j) return;
      const across = Math.abs(a.x + a.w + gap - b.x) < 2, down = Math.abs(a.y + a.h + gap - b.y) < 2;
      if (across) {
        const [mid, way] = spot(i, j, Math.max(a.y, b.y), Math.min(a.y + a.h, b.y + b.h), a.x + a.w + gap / 2, false);
        if (way) { sides[i][1].push([mid - a.y, way]); sides[j][3].push([b.y + b.h - mid, -way]); }
      }
      if (down) {
        const [mid, way] = spot(i, j, Math.max(a.x, b.x), Math.min(a.x + a.w, b.x + b.w), a.y + a.h + gap / 2, true);
        if (way) { sides[i][2].push([a.x + a.w - mid, way]); sides[j][0].push([mid - b.x, -way]); }
      }
    }));
    return {
      deep,
      pieces: tiles.map((tile, i) => {
        const { x, y, w, h } = box[i], corner = [[0, 0], [w, 0], [w, h], [0, h]], dir = [[1, 0], [0, 1], [-1, 0], [0, -1]], steps = [];
        const on = { l: x - left < 2, t: y - head < 2, r: right - x - w < 2, b: foot - y - h < 2 };
        const curve = [on.l && on.t, on.r && on.t, on.r && on.b, on.l && on.b].map((out) => (out ? round : r));
        sides[i].forEach((list, s) => {
          const [cx, cy] = corner[s], [ux, uy] = dir[s], long = s % 2 ? h : w;
          const at = (a, o) => [cx + ux * a + uy * o, cy + uy * a - ux * o];      /* along the side, and out of the piece */
          const r0 = curve[s], r1 = curve[(s + 1) % 4];
          const line = (a, o) => steps.push(at(a, o)), bend = (a, o, a2, o2) => steps.push([...at(a, o), ...at(a2, o2)]);
          line(r0, 0);
          list.sort((p, q) => p[0] - q[0]).forEach(([mid, way]) => {
            const n = half + (way < 0 ? gap : 0), o = way * deep, c = deep * 0.49, f = deep * 0.5;     /* rounder than the 3D edge in js/mosaic.js, or it folds into a spike */
            line(mid - n - f, 0); bend(mid - n, 0, mid - n, way * f);
            line(mid - n, o - way * c); bend(mid - n, o, mid - n + c, o);
            line(mid + n - c, o); bend(mid + n, o, mid + n, o - way * c);
            line(mid + n, way * f); bend(mid + n, 0, mid + n + f, 0);
          });
          line(long - r1, 0); bend(long, 0, long, -r1);
        });
        return { tile, x, y, w, h, steps };
      })
    };
  }

  /* ---------- the flat version ---------- */
  const canCut = CSS.supports("clip-path", "path('M0 0')");
  function cut() {
    if (!canCut) return;
    const { deep, pieces } = shapes(), n = (v) => (v + deep).toFixed(1);
    board.style.setProperty("--knob", deep + "px");
    pieces.forEach(({ tile, steps }) => {
      const d = steps.map((s, i) => (i ? (s.length > 2 ? "Q" : "L") : "M") + s.map(n).join(" ")).join("");
      tile.style.setProperty("--cut", `path("${d}Z")`);
    });
    board.classList.add("is-cut");
  }
  cut();
  new ResizeObserver(cut).observe(board);

  /* when the pieces may start to move: after the logo that opens the page */
  const wait = root.classList.contains("from-inside") ? 1100 : root.classList.contains("logo-intro") ? 1350 : 200;

  function flatIn() {
    if (still.matches || !board.animate) return;
    const mx = board.offsetWidth / 2, my = board.offsetHeight / 2;
    tiles.forEach((t, i) => {
      if (t.classList.contains("tile-logo")) return;
      const x = t.offsetLeft + t.offsetWidth / 2 - mx, y = t.offsetTop + t.offsetHeight / 2 - my;
      t.animate([{ transform: `translate(${x * 1.2}px, ${y * 1.4}px) rotate(${i % 2 ? 7 : -7}deg)`, opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: "none", opacity: 1 }],
        { duration: 1000, delay: wait + i * 85, easing: LAND, fill: "backwards" });
    });
  }

  /* ---------- 3D where the browser can. If it fails to load, the flat pieces come in instead ---------- */
  let can3d = false;
  try { can3d = !!document.createElement("canvas").getContext("webgl2"); } catch (e) { /* flat it is */ }
  const flat = () => { if (!board.classList.contains("is-3d") || board.querySelector(".mosaic")) return; board.classList.remove("is-3d"); flatIn(); };
  window.TatanBoard = { board, shapes, wait, born: performance.now(), flat, still };
  if (can3d) { board.classList.add("is-3d"); setTimeout(flat, 5000); } else flatIn();

  /* ---------- the showreel: its piece opens it over the page ---------- */
  const show = document.querySelector(".showreel");
  if (show) {
    const reel = show.querySelector("video"), note = show.querySelector(".todo");
    const missing = () => { reel.hidden = true; note.hidden = false; };
    board.querySelector(".tile-title").addEventListener("click", () => {
      show.showModal();
      if (!reel.hidden) reel.play().catch((error) => { if (error.name === "NotSupportedError") missing(); });
    });
    reel.addEventListener("error", missing);
    show.addEventListener("click", (e) => { if (e.target === show) show.close(); });    /* a click beside it */
    show.addEventListener("close", () => reel.pause());
  }

  /* ---------- a click: the piece grows until it fills the screen, and the page opens in its colour ---------- */
  board.addEventListener("click", (e) => {
    const a = e.target.closest("a.tile");
    if (!a || a.getAttribute("href")[0] === "#" || still.matches || !a.animate || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (document.querySelector(".grow")) return;
    const r = a.getBoundingClientRect(), colour = getComputedStyle(a, "::before").backgroundColor;
    const grow = document.createElement("div");
    grow.className = "grow";
    grow.style.background = colour;
    document.body.append(grow);
    const size = (x, y, w, h, c) => ({ left: x + "px", top: y + "px", width: w + "px", height: h + "px", borderRadius: c + "px" });
    grow.animate([size(r.left, r.top, r.width, r.height, 28), size(0, 0, innerWidth, innerHeight, 0)], { duration: 600, easing: SLIDE, fill: "forwards" }).finished.then(() => {
      try { sessionStorage.setItem("tile", colour); } catch (err) { /* the next page just opens */ }
      location.href = a.href;
    });
  });
  addEventListener("pageshow", (e) => { if (e.persisted) document.querySelectorAll(".grow").forEach((g) => g.remove()); });
})();
