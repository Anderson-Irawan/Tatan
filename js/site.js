/* Everything on the site that is not a block scene: page changes, the scroll story and the small demos. */

(() => {
  "use strict";
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const $ = (q, el = document) => el.querySelector(q);
  const $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const scenes = window.TatanScenes || {};

  /* ---------- page change: dark blocks build up over the page, then break away on the next one.
     Same as Dismantle Collective (its js/cubes.js), in Tatan's colours. ---------- */
  const COVER_MS = 750, BREAK_MS = 1500, FLASH_MS = 160;
  const root = document.documentElement;
  let leaving = false;

  /* full-screen square blocks, each with its own moment on a left to right wave with some scatter */
  function blocks(total) {
    const css = getComputedStyle(root), colour = (name) => css.getPropertyValue(name).trim();
    const flashes = ["--orange", "--blue", "--pink", "--red"].map(colour);
    const cv = document.createElement("canvas");
    cv.className = "cover";
    cv.setAttribute("aria-hidden", "true");
    document.body.append(cv);
    const c = cv.getContext("2d");
    const vw = root.clientWidth, vh = root.clientHeight, ratio = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(vw * ratio);
    cv.height = Math.round(vh * ratio);
    c.setTransform(cv.width / vw, 0, 0, cv.height / vh, 0, 0);
    const size = Math.min(80, Math.max(32, Math.round(vw / 20)));
    const cells = [];
    for (let i = 0; i * size < vw; i++) {
      for (let j = 0; j * size < vh; j++) {
        const wave = ((i + Math.random() * 1.5) / Math.ceil(vw / size)) * 0.7 + Math.random() * 0.3;
        cells.push({ x: i * size, y: j * size, at: wave * total, flash: Math.random() < 0.14 ? flashes[Math.floor(Math.random() * flashes.length)] : null });
      }
    }
    return { cv, c, vw, vh, size, cells, ink: colour("--ink") };
  }

  function go(href) {
    if (leaving) return;
    if (still.matches) { location.href = href; return; }
    leaving = true;
    const { c, vw, vh, size, cells, ink } = blocks(COVER_MS);
    const t0 = performance.now();
    const tick = (now) => {
      const t = now - t0;
      c.clearRect(0, 0, vw, vh);
      let done = true;
      for (const cell of cells) {
        if (t < cell.at) { done = false; continue; }
        c.fillStyle = cell.flash && t < cell.at + FLASH_MS ? cell.flash : ink;
        c.fillRect(cell.x, cell.y, size + 1, size + 1);
      }
      if (!done) return requestAnimationFrame(tick);
      try { sessionStorage.setItem("arriving", "1"); } catch (e) { /* the next page just opens */ }
      location.href = href;
    };
    requestAnimationFrame(tick);
  }
  window.TatanGo = go;

  /* arriving: js/start.js holds the page dark until this takes over */
  function arrive() {
    const { cv, c, vw, vh, size, cells, ink } = blocks(BREAK_MS);
    /* counted frame by frame, not by the clock: a new page can stall while it first draws,
       and the whole break-away would then be over before anyone saw it */
    let t = -200, last = 0;                  /* a short beat of full dark first */
    const tick = (now) => {
      if (last) t += Math.min(now - last, 34);
      last = now;
      c.clearRect(0, 0, vw, vh);
      let left = false;
      for (const cell of cells) {
        if (t >= cell.at + (cell.flash ? FLASH_MS : 0)) continue;
        left = true;
        c.fillStyle = cell.flash && t >= cell.at ? cell.flash : ink;
        c.fillRect(cell.x, cell.y, size + 1, size + 1);
      }
      root.classList.remove("arriving");       /* the canvas now does the covering */
      if (left) requestAnimationFrame(tick);
      else cv.remove();
    };
    requestAnimationFrame(tick);
  }
  if (root.classList.contains("logo-intro") && window.TatanIntro) window.TatanIntro();
  else if (root.classList.contains("arriving")) {
    /* wait for the fonts, so the page is not seen half set */
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(arrive);
  }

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
