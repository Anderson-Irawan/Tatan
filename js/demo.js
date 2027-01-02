/* The Wirely demo: a product tour that plays like a video and can be clicked like the real thing.
   One anime.js timeline (js/vendor, MIT licence) moves a camera and a mouse pointer over the screenshots.

   Left alone it plays from chapter to chapter and starts again. A click on a chapter plays from there.
   A click on a button inside the screen does what that button does, then waits for the next click.
   Play hands it back to the automatic version.

   To use a real screen recording later: save it as media/wirely-demo.mp4, put data-video="media/wirely-demo.mp4"
   on .demo in wirely.html, and set data-at="seconds" on each chapter. Nothing else has to change. */

(() => {
  "use strict";
  const demo = document.querySelector(".demo");
  if (!demo) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const $ = (q) => demo.querySelector(q), $$ = (q) => [...demo.querySelectorAll(q)];
  const stage = $(".demo-screen"), cam = $(".demo-cam"), arrow = $(".demo-arrow"), play = $(".demo-play");
  const chapters = $$(".demo-chapter"), buttons = chapters.map((c) => c.querySelector("button"));

  /* ---------- where things are, in the pixels of the 1440 x 900 screenshots ---------- */
  const W = 1440, H = 900;
  const AT = {
    plan: [122, 565], task: [96, 524], stock: [96, 360], quote: [114, 606],
    to3d: [1081, 153], to2d: [1022, 153], makeQuote: [1352, 90]
  };
  /* a shot is [centre x, centre y, width]. The second one is for narrow screens */
  const SHOT = {
    all: [[720, 450, 1440], [430, 450, 720]],
    menu: [[560, 450, 1120], [300, 480, 560]],
    plan: [[700, 470, 1180], [660, 480, 660]],
    parts: [[1020, 400, 840], [1130, 380, 560]],
    house: [[690, 480, 1000], [690, 500, 720]],
    house2: [[700, 500, 1180], [600, 500, 720]],
    stock: [[860, 420, 1160], [700, 440, 620]],
    left: [[1020, 420, 840], [1130, 400, 560]],
    send: [[1030, 320, 820], [1130, 300, 560]],
    board: [[820, 400, 1200], [620, 430, 660]],
    board2: [[820, 400, 1000], [1000, 430, 660]]
  };

  /* ---------- either the timeline or a real recording: both are told to play, pause and jump ---------- */
  const see = { home: 1, plan: 0, house: 0, stock: 0, again: 0, quote: 0, tasks: 0 };
  const view = { x: W / 2, y: H / 2, w: W }, mouse = { x: 760, y: 640, press: 0, ring: 1 };
  const screens = {};
  $$("[data-screen]").forEach((el) => { screens[el.dataset.screen] = el; });
  let narrow = null, line = null, starts = [], ends = [], lands = [], at = -1, auto = !still.matches, waiting = false, stopAt = Infinity, seen = false;

  const draw = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w) return;
    const scale = Math.max(w / view.w, h / H);
    const halfW = w / scale / 2, halfH = h / scale / 2;
    const x = Math.min(Math.max(view.x, halfW), W - halfW), y = Math.min(Math.max(view.y, halfH), H - halfH);
    cam.style.transform = `translate(${w / 2 - x * scale}px, ${h / 2 - y * scale}px) scale(${scale})`;
    for (const id in screens) {
      screens[id].style.opacity = see[id];
      screens[id].style.visibility = see[id] > 0.01 ? "visible" : "hidden";
    }
    arrow.style.transform = `translate(${w / 2 + (mouse.x - x) * scale}px, ${h / 2 + (mouse.y - y) * scale}px) scale(${1 - mouse.press * 0.18})`;
    arrow.style.setProperty("--ring", mouse.ring);
    demo.classList.toggle("sees-plan", see.plan + see.house + see.again > 0.5);
  };

  function build() {
    const { createTimeline } = window.anime, pick = narrow ? 1 : 0;
    const tl = createTimeline({ autoplay: false, defaults: { ease: "inOut(3)" } });
    let t = 0, now = "home";
    starts = []; ends = []; lands = [];
    const shot = (name, ms, wait = 0) => { const s = SHOT[name][pick]; tl.add(view, { x: s[0], y: s[1], w: s[2], duration: ms }, t + wait); };
    const go = (to, ms, wait = 0) => tl.add(mouse, { x: to[0], y: to[1], duration: ms, ease: "inOut(4)" }, t + wait);
    const click = (next) => {
      tl.add(mouse, { press: [0, 1], duration: 110, ease: "out(2)" }, t).add(mouse, { press: [1, 0], duration: 180, ease: "out(2)" }, t + 110);
      tl.add(mouse, { ring: [0, 1], duration: 620, ease: "out(3)" }, t + 60);
      if (next) { tl.add(see, { [now]: 0, [next]: 1, duration: 280, ease: "linear" }, t + 170); now = next; if (lands.length < starts.length) lands.push(t + 170); }
      t += 450;
    };
    const chapter = () => { if (starts.length) ends.push(t); starts.push(t); };

    Object.assign(view, { x: SHOT.all[pick][0], y: SHOT.all[pick][1], w: SHOT.all[pick][2] });
    /* 1: draw the plan */
    chapter();
    t += 500; shot("menu", 1300); go(AT.plan, 1300); t += 1500; click("plan");
    shot("plan", 1300); go([700, 420], 1300); t += 1500; go([830, 300], 900); t += 1100;
    shot("parts", 1400); go([1270, 420], 1400); t += 1500; go([1270, 640], 1500); t += 1800;
    go(AT.to3d, 900); t += 1100;
    /* 2: the same plan in 3D */
    chapter(); click("house");
    shot("house", 1700); go([640, 470], 1700); t += 1900; shot("house2", 2600); go([520, 620], 2400); t += 2600;
    shot("menu", 1200); go(AT.stock, 1200); t += 1400;
    /* 3: the stock */
    chapter(); click("stock");
    shot("stock", 1200); go([480, 300], 1200); t += 1500; shot("left", 1400); go([1190, 300], 1400); t += 1600;
    go([1330, 620], 1800); t += 2000; shot("menu", 1200); go(AT.quote, 1200); t += 1400;
    /* 4: the quotation */
    chapter(); click("again");
    shot("send", 1300); go(AT.makeQuote, 1500); t += 1800; click("quote");
    shot("all", 900); go([820, 560], 1300); t += 3000; tl.add(see, { quote: 0, again: 1, duration: 300, ease: "linear" }, t); now = "again";
    shot("menu", 1100, 100); go(AT.task, 1200, 100); t += 1500;
    /* 5: the project */
    chapter(); click("tasks");
    shot("board", 1300); go([610, 380], 1300); t += 1600; shot("board2", 2200); go([1080, 380], 2000); t += 2800;
    shot("menu", 1200); go(AT.plan, 1200); t += 1400;
    ends.push(t);
    tl.add(mouse, { ring: 1, duration: 1 }, t - 1);
    return tl;
  }

  /* ---------- the chapters ---------- */
  const time = () => line.time();
  function mark() {
    const ms = time();
    let i = 0;
    starts.forEach((s, k) => { if (ms >= s - 1) i = k; });
    if (i !== at) {
      at = i;
      chapters.forEach((c, k) => { c.classList.toggle("is-on", k === i); buttons[k].setAttribute("aria-current", k === i ? "step" : "false"); });
    }
    chapters[i].style.setProperty("--done", Math.min(1, (ms - starts[i]) / (ends[i] - starts[i])));
  }
  function show() {
    const on = line.playing() && !waiting;
    demo.classList.toggle("is-playing", on);
    demo.classList.toggle("is-waiting", waiting);
    play.setAttribute("aria-label", on ? "Pause the demo" : "Play the demo");
  }
  const run = () => { waiting = false; line.play(); show(); };
  const halt = (wait = false) => { line.pause(); waiting = wait; show(); };
  /* by hand: play one chapter, then wait for the next click */
  function open(i, byHand) {
    auto = !byHand;
    stopAt = byHand ? ends[i] - 20 : Infinity;
    if (still.matches) { line.seek(Math.max(starts[i], ends[i] - 1500)); mark(); halt(byHand); return; }
    line.seek(byHand && lands.length ? lands[i] : starts[i]);      /* the visitor has just made the click, so skip the pointer's own */
    mark();
    run();
  }
  function tick() {
    if (time() >= stopAt) { const end = stopAt; stopAt = Infinity; halt(true); line.seek(end); }
    mark();
  }

  /* the drawn version */
  function drawn() {
    let tl = null;
    const make = () => {
      const was = tl ? tl.currentTime : 0, going = tl && !tl.paused;
      if (tl) tl.pause();
      narrow = stage.clientWidth < 560;
      Object.assign(see, { home: 1, plan: 0, house: 0, stock: 0, again: 0, quote: 0, tasks: 0 });
      Object.assign(mouse, { x: 760, y: 640, press: 0, ring: 1 });
      tl = build();
      tl.onUpdate = () => { draw(); tick(); };
      tl.onComplete = () => { if (auto) open(0, false); };
      tl.seek(was);
      if (going) tl.play();
      draw();
    };
    make();
    new ResizeObserver(() => { if ((stage.clientWidth < 560) !== narrow) make(); draw(); }).observe(stage);
    return {
      time: () => tl.currentTime, playing: () => !tl.paused && tl.currentTime < tl.duration,
      play: () => tl.play(), pause: () => tl.pause(), seek: (ms) => { tl.seek(ms); draw(); }
    };
  }

  /* the recorded version */
  function recorded() {
    const video = document.createElement("video");
    Object.assign(video, { src: demo.dataset.video, muted: true, playsInline: true, preload: "metadata" });
    video.setAttribute("aria-label", "Wirely demo");
    demo.classList.add("has-video");
    stage.append(video);
    starts = chapters.map((c) => Number(c.dataset.at) * 1000);
    ends = starts.slice(1).concat(starts[starts.length - 1] + 6000);
    video.addEventListener("loadedmetadata", () => { ends[ends.length - 1] = video.duration * 1000; });
    video.addEventListener("ended", () => { if (auto) open(0, false); });
    const watch = () => { if (!video.paused) tick(); requestAnimationFrame(watch); };
    watch();
    return {
      time: () => video.currentTime * 1000, playing: () => !video.paused && !video.ended,
      play: () => video.play().catch(() => {}), pause: () => video.pause(), seek: (ms) => { video.currentTime = ms / 1000; }
    };
  }

  if (!demo.dataset.video && !window.anime) return;      /* without the library the first picture and every text still show */
  line = demo.dataset.video ? recorded() : drawn();
  demo.classList.add("is-live");

  buttons.forEach((b, i) => b.addEventListener("click", () => { seen = true; open(i, false); }));
  play.addEventListener("click", (e) => {
    e.stopPropagation();
    if (line.playing() && !waiting) { auto = false; halt(); return; }
    /* after a wait, go on with the next chapter */
    if (waiting && at === chapters.length - 1) { open(0, false); return; }
    auto = true; stopAt = Infinity;
    if (time() >= ends[ends.length - 1] - 20) line.seek(0);
    run();
  });
  /* the buttons inside the screen */
  $$(".demo-spot").forEach((spot) => spot.addEventListener("click", (e) => { e.stopPropagation(); open(Number(spot.dataset.to), true); }));
  /* anywhere else on the screen: play and pause, like a video */
  stage.addEventListener("click", () => play.click());

  mark();
  show();
  if (still.matches) { line.seek(starts[1] - 1500); mark(); auto = false; }
  /* it starts when it comes into view and rests when it leaves */
  let held = false;
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) { if (auto && (!seen || held)) { seen = true; held = false; run(); } }
    else if (line.playing()) { held = auto; halt(); }
  }, { threshold: 0.35 }).observe(stage);
})();
