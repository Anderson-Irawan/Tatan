/* Every puzzle scene on the site. `at` is the cell of the grid, and `edges` says what each side
   has, in the order top, right, bottom, left: a knob (1), a socket (-1) or nothing (0).
   Neighbours must be opposites, or they will not fit. */

(() => {
  "use strict";
  const { Scene, still } = window.TatanBlocks;

  /* ---------- shapes ---------- */
  /* four tiles in a square, locked at the centre */
  const A = { at: [0, 0], edges: [0, 1, -1, 0], tight: 2 };
  const B = { at: [1, 0], edges: [0, 0, 1, -1], tight: 3 };
  const C = { at: [0, 1], edges: [1, -1, 0, 0], tight: 1 };
  const D = { at: [1, 1], edges: [-1, 0, 0, 1], tight: 0 };
  /* Lab, Studio and Hub in a row */
  const LAB = { at: [0, 0], edges: [0, 1, 0, 0] };
  const STUDIO = { at: [1, 0], edges: [0, 1, 0, -1] };
  const HUB = { at: [2, 0], edges: [0, 0, 0, -1] };

  const go = (p) => window.TatanGo ? window.TatanGo(p.href) : (location.href = p.href);

  /* pieces start scattered, then lock in one by one */
  function build(scene, wait = 0.25, gap = 0.16) {
    scene.busyPlaying = true;
    /* back to front, so each piece comes down in front of the ones already there */
    const order = scene.pieces.filter((p) => !p.guest).sort((a, b) => a.cx + a.cy - b.cx - b.cy);
    order.forEach((p, i) => p.to({}, wait + i * gap));
    clearTimeout(scene.timer);
    scene.timer = setTimeout(() => { scene.busyPlaying = false; }, (wait + order.length * gap + 0.9) * 1000);
    scene.wake();
  }
  function scatter(scene) {
    scene.pieces.forEach((p) => p.from && p.to(p.from));
    scene.wake();
  }
  const once = (fn) => { let done = false; return (s) => { if (!done) { done = true; fn(s); } }; };
  const replay = (scene) => {
    if (still.matches || scene.busyPlaying) return;
    scene.busyPlaying = true;
    scatter(scene);
    setTimeout(() => build(scene, 0.1), 750);
  };

  const scenes = {

    /* Home: the four pieces are the four pages, stepped in height like the two Ts of the logo. */
    home(canvas) {
      const s = new Scene(canvas, [
        { id: "about",  colour: "red",    ...D, level: 0,   href: "about.html",  label: { text: "Company",  box: [3.5, 4.77, 2] },  pull: { z: 1 },   from: { z: 5, o: 0 } },
        { id: "hub",    colour: "pink",   ...C, level: 0.3, href: "hub.html",    label: { text: "Hub",    box: [0.23, 4.5, 2] },  pull: { z: 1 },  from: { z: 5, o: 0 } },
        { id: "studio", colour: "blue",   ...B, level: 0.3, href: "wirely.html", label: { text: "Solutions", box: [3.77, 1.5, 2] },   pull: { z: 1 },  from: { z: 5, o: 0 } },
        { id: "lab",    colour: "orange", ...A, level: 0.6, href: "waiter-bot.html",    label: { text: "Products",    box: [0.5, 1.23, 2] },   pull: { z: 1 }, from: { z: 5, o: 0 } },
      ], { onSeen: once((x) => build(x, document.documentElement.classList.contains("from-inside") ? 1.25 : document.documentElement.classList.contains("logo-intro") ? 1.35 : 0.45)), onLink: go, lean: 0.14 });
      /* scrolling on lifts the puzzle apart again, the pieces at the back highest */
      const hero = canvas.closest("section");
      window.addEventListener("scroll", () => {
        if (s.still || s.busyPlaying) return;
        const p = Math.max(0, Math.min(1, (window.scrollY / hero.offsetHeight - 0.3) / 0.6));
        if (p === 0 && !s.loose) return;
        s.loose = p > 0;
        for (const q of s.pieces) q.to({ z: (12 - q.cx - q.cy) / 3 * p });
        s.wake();
      }, { passive: true });
      return s;
    },

    /* Lab: its own piece drops into place. */
    lab(canvas) {
      return new Scene(canvas, [{ id: "lab", colour: "orange", at: [0, 0], edges: [0, 1, -1, 1], from: { x: 1.5, y: -7, t: 0.8 } }],
        { onSeen: once((x) => build(x, 0.35)), onTap: replay, stiffness: 70, damping: 11.5 });
    },

    /* Studio: the blue piece joins the two others. */
    studio(canvas) {
      return new Scene(canvas, [
        { id: "l", colour: "orange", ...LAB, from: { z: 5, o: 0 } },
        { id: "r", colour: "pink", ...HUB, from: { z: 5, o: 0 } },
        { id: "m", colour: "blue", ...STUDIO, from: { z: 5, o: 0 } },
      ], { onSeen: once((x) => build(x, 0.35, 0.28)), onTap: replay });
    },

    /* About: three pieces are in place and the last one is the customer. */
    about(canvas) {
      return new Scene(canvas, [
        { id: "o", colour: "orange", ...A, from: { z: 5, o: 0 } },
        { id: "b", colour: "blue", ...B, from: { z: 5, o: 0 } },
        { id: "p", colour: "pink", ...C, from: { z: 5, o: 0 } },
        { id: "you", colour: "red", ...D, label: { text: "You", box: [3.5, 4.77, 2], size: 0.74 }, from: { z: 5, o: 0 } },
      ], { onSeen: once((x) => build(x, 0.35, 0.22)), onTap: replay });
    },

    /* tatanCare: press the button, one piece is swapped, the others stay where they are. */
    care(canvas) {
      const slot = (id, shape, out) => [
        { id: id + "-old", colour: "beige", ...shape, out },
        { id: id + "-new", colour: "blue", ...shape, out, from: out },
      ];
      const s = new Scene(canvas, [
        ...slot("a", A, { z: 9, o: 0 }), ...slot("b", B, { z: 9, o: 0 }),
        ...slot("c", C, { z: 9, o: 0 }), ...slot("d", D, { z: 9, o: 0 }),
      ], { pointer: true, lean: 0.08 });
      const turn = ["b", "c", "d", "a"];
      let n = 0;
      s.swap = () => {
        const id = turn[n % 4], fresh = n % 8 < 4;
        const out = s.get(id + (fresh ? "-old" : "-new")), into = s.get(id + (fresh ? "-new" : "-old"));
        n++;
        out.to(out.out);
        into.jump(into.out);
        into.to({}, s.still ? 0 : 0.5);
        s.wake();
      };
      return s;
    },

    /* Foot of every page: Lab, Studio and Hub locked together. */
    system(canvas) {
      return new Scene(canvas, [
        { id: "lab", colour: "orange", ...LAB, href: "waiter-bot.html", pull: { z: 1 }, from: { z: -4, o: 0 } },
        { id: "studio", colour: "blue", ...STUDIO, href: "wirely.html", pull: { z: 1 }, from: { z: -4, o: 0 } },
        { id: "hub", colour: "pink", ...HUB, href: "hub.html", pull: { z: 1 }, from: { z: -4, o: 0 } },
      ], { onSeen: once((x) => build(x, 0.3)), onLink: go });
    },
  };

  window.TatanScenes = {};
  for (const canvas of document.querySelectorAll("canvas[data-scene]")) {
    const make = scenes[canvas.dataset.scene];
    if (!make || !canvas.getContext("2d")) continue;
    try { window.TatanScenes[canvas.id || canvas.dataset.scene] = make(canvas); } catch (e) { console.error(e); }
  }
})();
