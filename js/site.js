/* Everything on the site that is not a block scene: page changes, the scroll story and the small demos. */

(() => {
  "use strict";
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const $ = (q, el = document) => el.querySelector(q);
  const $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const scenes = window.TatanScenes || {};

  /* ---------- page change: black puzzle pieces drop from the top until the screen is black. The next
     page starts on that black, and the logo (js/intro.js) comes up on it. ---------- */
  const COVER_MS = 350, DROP_MS = 190;
  const KNOB = 0.15, DEEP = 0.24;          /* half the width of a knob and how far it reaches, in tiles */
  const root = document.documentElement;
  let leaving = false;

  /* one flat jigsaw tile. edges: top, right, bottom, left: a knob (1) or a socket (-1) */
  function tile(c, x, y, s, edges) {
    const corners = [[x, y], [x + s, y], [x + s, y + s], [x, y + s]], r = s * 0.09;
    c.beginPath();
    c.moveTo(x, y);
    corners.forEach(([ax, ay], i) => {
      const [bx, by] = corners[(i + 1) % 4], ux = (bx - ax) / s, uy = (by - ay) / s;
      const at = (along, away) => [ax + (ux * along + uy * away * edges[i]) * s, ay + (uy * along - ux * away * edges[i]) * s];
      const in1 = at(0.5 - KNOB, 0), out1 = at(0.5 - KNOB, DEEP), out2 = at(0.5 + KNOB, DEEP), in2 = at(0.5 + KNOB, 0);
      c.arcTo(...in1, ...out1, r);
      c.arcTo(...out1, ...out2, r * 1.6);
      c.arcTo(...out2, ...in2, r * 1.6);
      c.arcTo(...in2, bx, by, r);
      c.lineTo(bx, by);
    });
    c.closePath();
  }

  function pieces(done) {
    const ink = getComputedStyle(root).getPropertyValue("--ink").trim();
    const cv = document.createElement("canvas");
    cv.className = "cover";
    cv.setAttribute("aria-hidden", "true");
    document.body.append(cv);
    const c = cv.getContext("2d");
    const vw = root.clientWidth, vh = innerHeight, ratio = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(vw * ratio);
    cv.height = Math.round(vh * ratio);
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    const size = Math.min(220, Math.max(96, vw / 7));
    /* one more tile than needed on every side, so no socket is left open at the edge */
    const cols = Math.ceil(vw / size) + 1, rows = Math.ceil(vh / size) + 1;
    const all = [];
    for (let j = rows; j >= -1; j--) {
      for (let i = -1; i <= cols; i++) {
        const way = (i + j) & 1 ? 1 : -1;
        all.push({
          x: i * size - size / 2, y: j * size - size / 2,
          edges: [way, -way, way, -way],
          /* the bottom row lands first, with a little scatter */
          at: ((rows - j) / (rows + 1) * 0.75 + ((i * 7 + j * 3 + 40) % 5) / 20) * (COVER_MS - DROP_MS)
        });
      }
    }
    const draw = (t) => {
      c.clearRect(0, 0, vw, vh);
      c.fillStyle = c.strokeStyle = ink;
      c.lineWidth = 1;                         /* closes the hairline gap between two neighbours */
      for (const p of all) {
        const k = Math.max(0, Math.min(1, (t - p.at) / DROP_MS));
        if (k === 0) continue;
        tile(c, p.x, p.y - Math.pow(1 - k, 3) * (p.y + size * 2), size, p.edges);
        c.fill();
        c.stroke();
      }
    };
    /* counted frame by frame, so a stall cannot skip it */
    let t = 0, last = 0;
    const tick = (now) => {
      if (last) t += Math.min(now - last, 34);
      last = now;
      draw(t);
      if (t < COVER_MS) requestAnimationFrame(tick);
      else done();
    };
    requestAnimationFrame(tick);
  }

  function go(href) {
    if (leaving) return;
    if (still.matches) { location.href = href; return; }
    leaving = true;
    pieces(() => {
      try { sessionStorage.setItem("arriving", "1"); } catch (e) { /* the next page just opens */ }
      location.href = href;
    });
  }
  window.TatanGo = go;

  if (root.classList.contains("arriving") && window.TatanIntro) window.TatanIntro(root.classList.contains("from-inside"));

  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href]");
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const href = a.getAttribute("href");
    if (!/^[\w-]+\.html$/.test(href)) return;
    if (a.getAttribute("aria-current") === "page") { e.preventDefault(); scrollTo({ top: 0 }); return; }
    e.preventDefault();
    go(href);
  });
  /* only when Back restores a page frozen mid-change: pageshow also fires on every normal load,
     where removing the blocks would cut the break-away short */
  addEventListener("pageshow", (e) => { if (!e.persisted) return; leaving = false; $$(".cover").forEach((c) => c.remove()); });

  /* ---------- Products and Solutions in the menu open a list ---------- */
  /* one list at a time, and they all go once the page has moved this far since the last one opened */
  const SCROLL_AWAY = 150;
  const drops = $$(".has-sub");
  let openedAt = 0;
  const shut = (has) => { has.classList.remove("is-open"); $(":scope > a", has).setAttribute("aria-expanded", "false"); };
  const shutOthers = (has) => drops.forEach((other) => { if (other !== has) shut(other); });

  drops.forEach((has) => {
    const top = $(":scope > a", has);
    top.setAttribute("aria-expanded", "false");
    top.setAttribute("aria-controls", $(".sub", has).id);
    /* kept from the handlers on the document, which would follow the link or shut the burger */
    top.addEventListener("click", (e) => {
      e.preventDefault(); e.stopPropagation();
      const yes = !has.classList.contains("is-open");
      shutOthers(has);
      has.classList.remove("is-shut");
      has.classList.toggle("is-open", yes);
      top.setAttribute("aria-expanded", String(yes));
      openedAt = scrollY;
    });
    /* a mouse opens a list just by resting on the word, so that has to shut the others too */
    has.addEventListener("pointerenter", (e) => { if (e.pointerType !== "mouse") return; shutOthers(has); openedAt = scrollY; });
    has.addEventListener("pointerleave", () => has.classList.remove("is-shut"));
    document.addEventListener("click", (e) => { if (!has.contains(e.target) || e.target.closest(".sub a")) shut(has); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && has.classList.contains("is-open")) { shut(has); top.focus(); } });
  });

  addEventListener("scroll", () => {
    if (Math.abs(scrollY - openedAt) < SCROLL_AWAY) return;
    drops.forEach((has) => {
      shut(has);
      if (has.matches(":hover")) has.classList.add("is-shut");   /* the mouse is still there, so hover alone would keep it open */
    });
  }, { passive: true });

  /* ---------- the burger menu on narrow screens ---------- */
  const burger = $(".burger"), menu = $("#menu");
  if (burger && menu) {
    const open = (yes) => { burger.setAttribute("aria-expanded", String(yes)); menu.classList.toggle("is-open", yes); };
    const isOpen = () => burger.getAttribute("aria-expanded") === "true";
    burger.addEventListener("click", () => { openedAt = scrollY; open(!isOpen()); });
    addEventListener("scroll", () => { if (isOpen() && Math.abs(scrollY - openedAt) >= SCROLL_AWAY) open(false); }, { passive: true });
    /* a tap on a link or anywhere outside the bar puts the menu away */
    document.addEventListener("click", (e) => { if (e.target.closest("#menu a") || !e.target.closest(".top-bar")) open(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && isOpen()) { open(false); burger.focus(); } });
    matchMedia("(min-width: 861px)").addEventListener?.("change", () => open(false));
  }

  /* ---------- on hover a button's words roll up and come round again ---------- */
  $$(".btn, .top-nav > ul > li > a, .shop-filter button").forEach((el) => {
    const roll = document.createElement("span"), words = document.createElement("span");
    roll.className = "roll";
    words.className = "roll-in";
    words.append(...[...el.childNodes].filter((n) => n.nodeName !== "IMG"));    /* a picture has no shadow copy, so it stays put */
    roll.append(words);
    el.append(roll);
    el.classList.add("has-roll");
  });

  /* run once when an element comes into view */
  function whenSeen(el, fn, amount = 0.45) {
    if (!window.IntersectionObserver) { fn(); return; }
    const w = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { w.disconnect(); fn(); } }, { threshold: amount });
    w.observe(el);
  }

  /* ---------- home: the showreel plays, muted, while it is on screen ---------- */
  const reel = $(".reel");
  if (reel) {
    const video = $("video", reel);
    const ready = () => reel.classList.add("has-video");
    video.addEventListener("loadedmetadata", ready);
    if (video.readyState) ready();
    if (!still.matches && window.IntersectionObserver) {
      new IntersectionObserver(([e]) => { if (e.isIntersecting) video.play().catch(() => {}); else video.pause(); }, { threshold: 0.4 }).observe(video);
    }
  }

  /* a number turns over like a small block */
  function turn(el, text, wait = 0) {
    if (still.matches || !el.animate) { el.textContent = text; return; }
    clearTimeout(el.turning);
    el.turning = setTimeout(() => {
      const out = el.animate([{ transform: "none", opacity: 1 }, { transform: "translateY(-45%) scaleY(.1)", opacity: 0 }], { duration: 130, easing: "ease-in" });
      out.onfinish = () => {
        el.textContent = text;
        el.animate([{ transform: "translateY(45%) scaleY(.1)", opacity: 0 }, { transform: "translateY(-6%) scaleY(1.06)", opacity: 1, offset: 0.7 }, { transform: "none", opacity: 1 }], { duration: 300, easing: "ease-out" });
      };
    }, wait);
  }

  /* ---------- waiter bot: the sample conversation ---------- */
  // how it works: the step nearest the reading line sets what the scene shows
  $$(".story").forEach((story) => {
    const steps = $$(".step", story);
    const mark = () => {
      const line = innerHeight * (matchMedia("(max-width: 860px)").matches ? 0.85 : 0.55);
      let now = 0;
      steps.forEach((s, k) => { if (s.getBoundingClientRect().top < line) now = k; });
      steps.forEach((s, k) => {
        s.classList.toggle("is-on", k === now);
        story.classList.toggle(`on-${k + 1}`, k === now);
        story.classList.toggle(`at-${k + 1}`, k <= now);
      });
    };
    story.classList.add("is-live");
    addEventListener("scroll", mark, { passive: true });
    addEventListener("resize", mark);
    mark();
  });

  const talk = $("#talk");
  if (talk) {
    const lines = $$(".say", talk), bot = $("#bot");
    let timers = [];
    const face = (name) => bot.setAttribute("class", name);
    const play = () => {
      timers.forEach(clearTimeout);
      timers = [];
      face("");
      if (still.matches) { talk.classList.add("is-done"); return; }
      talk.classList.remove("is-done");
      lines.forEach((l) => l.classList.remove("is-in"));
      let t = 500;
      lines.forEach((l) => {
        const isBot = l.classList.contains("say-bot"), order = l.classList.contains("say-order");
        const long = order ? 700 : 700 + l.textContent.length * 26;
        timers.push(setTimeout(() => { l.classList.add("is-in"); face(isBot ? "is-talking" : order ? "" : "is-listening"); }, t));
        t += long;
      });
      timers.push(setTimeout(() => { face(""); talk.classList.add("is-done"); }, t));
    };
    whenSeen(talk, play, 0.3);
    $("#talk-again").addEventListener("click", play);
  }

  /* ---------- price tags: the shelf changes its own prices ---------- */
  const shelf = $("#shelf");
  if (shelf) {
    const keys = $$("[data-price]", shelf), goods = $$(".good", shelf);
    keys.forEach((key) => key.addEventListener("click", () => {
      if (key.getAttribute("aria-pressed") === "true") return;
      keys.forEach((k) => k.setAttribute("aria-pressed", String(k === key)));
      goods.forEach((good, i) => {
        const price = $("b", good), wait = i * 110;
        turn(price, price.dataset[key.dataset.price], wait);
        setTimeout(() => {
          $(".tag", good).classList.toggle("is-promo", key.dataset.price === "promo");
          good.classList.add("is-changing");
          setTimeout(() => good.classList.remove("is-changing"), 200);
        }, still.matches ? 0 : wait + 120);
      });
    }));
  }

  /* ---------- studio: one price, everywhere ---------- */
  const now = $("#price-now");
  if (now) {
    let price = 18500;
    const others = $$("[data-follow]");
    const change = (by) => {
      const next = Math.max(5000, Math.min(99500, price + by));
      if (next === price) return;
      price = next;
      const text = "Rp " + String(price).replace(/\B(?=(\d{3})+$)/g, ".");
      now.textContent = text;
      others.forEach((el, i) => turn(el, text, 120 + i * 110));
    };
    $("#price-less").addEventListener("click", () => change(-500));
    $("#price-more").addEventListener("click", () => change(500));
  }

  /* ---------- studio: swap one block ---------- */
  const swap = $("#care-swap");
  if (swap && scenes["care-scene"]) {
    const run = () => {
      if (swap.busy) return;
      swap.busy = true;
      scenes["care-scene"].swap();
      setTimeout(() => { swap.busy = false; }, still.matches ? 50 : 1000);
    };
    swap.addEventListener("click", run);
    whenSeen($(".care"), () => setTimeout(run, 500), 0.5);
  }

  /* ---------- hub: show one kind of product ---------- */
  const kinds = $$(".shop-filter button");
  kinds.forEach((button) => button.addEventListener("click", () => {
    kinds.forEach((other) => other.setAttribute("aria-pressed", String(other === button)));
    $$(".shop-grid li").forEach((item) => { item.hidden = button.dataset.show !== "all" && item.dataset.kind !== button.dataset.show; });
  }));
})();
