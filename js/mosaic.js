/* The home page pieces in 3D, drawn with three.js like the rest of the puzzle pieces on the site.
   Shapes come from js/board.js, and the words, colours and pictures from the links in index.html,
   so this file never needs to change when the content does.

   They are the same kind of piece as Tito, Tama and Tari under "Think Tatanic Today", seen from the same
   angle as in js/puzzle.js: a little from the right and from below, without perspective. */
import * as THREE from "three";

const B = window.TatanBoard;
if (B && B.board.classList.contains("is-3d")) start().catch((error) => { console.error("The 3D pieces could not load:", error); const c = B.board.querySelector(".mosaic"); if (c) c.remove(); B.flat(); });

/* motion */
const LAND = 1150;           /* milliseconds one piece takes to come down */
const GAP = 130;             /* between one piece and the next */
const LIFT = 0.45;           /* how far a piece rises under the pointer, compared with its thickness */
const TILT = 0.07;           /* how far the whole set turns with the pointer, in radians */
/* looks */
const VIEW = [Math.sin(0.33), -0.1, Math.cos(0.33)];   /* where the camera stands. The same as the characters */
const THICK = 0.5;           /* thickness of a piece, compared with the smallest one's width */
const STEP = 0.95;           /* how far forward a piece with --up: 1 stands, compared with the thickness */
const ORDER = ["tile-title", "tile-bot", "tile-company", "tile-hub", "tile-wirely"];   /* clockwise around the logo */

async function start() {
  const { board, shapes, still } = B;
  const pictures = [...board.querySelectorAll("img")];
  await Promise.all([document.fonts.ready, ...pictures.map((i) => i.decode().catch(() => {}))]);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const canvas = renderer.domElement;
  canvas.className = "mosaic";
  canvas.setAttribute("aria-hidden", "true");
  const scene = new THREE.Scene(), all = new THREE.Group(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 20000);
  camera.position.set(...VIEW).normalize().multiplyScalar(9000);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  scene.add(all);

  let list = [], W = 0, H = 0, raise = 40;
  const ease = (t) => 1 - Math.pow(1 - t, 4);

  /* soft shade on the front, along the edges that turn away from the light: right and below */
  function shadeEdges(g, ratio, w, h, edge, side, steps, soft) {
    const line = new Path2D(steps.map((s, i) => (i ? (s.length > 2 ? "Q" : "L") : "M") + s.map((v) => v + edge).join(" ")).join("") + "Z");
    const ring = new Path2D(); ring.rect(-400, -400, w + edge * 2 + 800, h + edge * 2 + 800); ring.addPath(line);
    g.save();
    g.shadowColor = g.fillStyle = side;
    g.shadowBlur = soft * 2.8 * ratio; g.shadowOffsetX = -soft * 0.8 * ratio; g.shadowOffsetY = -soft * 0.35 * ratio;
    g.globalAlpha = 0.75;
    g.fill(ring, "evenodd");
    g.restore();
  }
  /* the same shade, small and without words, to colour the curved edges with so that they run on from the front */
  function edgeColour(w, h, edge, fill, side, steps, soft) {
    const c = document.createElement("canvas"), q = 0.5, g = c.getContext("2d", { willReadFrequently: true });
    c.width = Math.ceil((w + edge * 2) * q); c.height = Math.ceil((h + edge * 2) * q);
    g.scale(q, q); g.fillStyle = fill; g.fillRect(0, 0, w + edge * 2, h + edge * 2);
    shadeEdges(g, q, w, h, edge, side, steps, soft);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    return (px, py, out) => {
      const i = (Math.max(0, Math.min(c.height - 1, Math.round(py * q))) * c.width + Math.max(0, Math.min(c.width - 1, Math.round(px * q)))) * 4;
      return out.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace);
    };
  }

  /* ---------- the face of a piece: its colour and words, copied from the page word by word ---------- */
  function face(tile, w, h, edge, fill, side, steps, soft) {
    const ratio = Math.min(3, Math.max(2, devicePixelRatio)), c = document.createElement("canvas"), g = c.getContext("2d");
    c.width = Math.ceil((w + edge * 2) * ratio); c.height = Math.ceil((h + edge * 2) * ratio);
    g.scale(ratio, ratio);
    g.fillStyle = fill;
    g.fillRect(0, 0, w + edge * 2, h + edge * 2);
    shadeEdges(g, ratio, w, h, edge, side, steps, soft);
    const home = tile.getBoundingClientRect(), walk = document.createTreeWalker(tile, NodeFilter.SHOW_TEXT), range = document.createRange();
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      const style = getComputedStyle(node.parentElement);
      if (style.display === "none" || !node.data.trim()) continue;
      g.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      if ("letterSpacing" in g) g.letterSpacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
      g.fillStyle = style.color;
      for (const word of node.data.matchAll(/\S+/g)) {
        range.setStart(node, word.index); range.setEnd(node, word.index + word[0].length);
        const r = range.getBoundingClientRect(), m = g.measureText(word[0]);
        if (!r.width) continue;
        const up = m.fontBoundingBoxAscent, low = m.fontBoundingBoxDescent;
        g.fillText(word[0], r.left - home.left + edge, r.top - home.top + edge + (r.height - up - low) / 2 + up);
      }
    }
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return map;
  }

  /* ---------- one piece: the outline pushed out into a block with soft edges ---------- */
  function build({ tile, x, y, w, h, steps }, edge, thick) {
    const look = getComputedStyle(tile), fill = getComputedStyle(tile, "::before").backgroundColor, side = look.getPropertyValue("--side").trim(), soft = edge * 0.34;
    const up = (parseFloat(look.getPropertyValue("--up")) || 0) * thick * STEP;
    const X = (v) => v - w / 2, Y = (v) => h / 2 - v, shape = new THREE.Shape();
    steps.forEach((s, i) => {
      if (!i) shape.moveTo(X(s[0]), Y(s[1]));
      else if (s.length > 2) shape.quadraticCurveTo(X(s[0]), Y(s[1]), X(s[2]), Y(s[3]));
      else shape.lineTo(X(s[0]), Y(s[1]));
    });
    shape.closePath();
    const block = new THREE.ExtrudeGeometry(shape, { depth: thick + up - soft * 2, curveSegments: 14, bevelEnabled: true, bevelThickness: soft, bevelSize: soft, bevelOffset: -soft, bevelSegments: 12 });
    block.translate(0, 0, -thick - up + soft);      /* every piece reaches the same floor */
    const pos = block.attributes.position, nor = block.attributes.normal, uv = block.attributes.uv;
    /* the walls: darkest to the right, half as dark below, and the colour of the face where it curves over */
    const tint = new Float32Array(pos.count * 3), at = edgeColour(w, h, edge, fill, side, steps, soft), shade = new THREE.Color(side), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (pos.getX(i) + w / 2 + edge) / (w + edge * 2), (pos.getY(i) + h / 2 + edge) / (h + edge * 2));
      const nx = Math.max(0, nor.getX(i)), ny = Math.max(0, -nor.getY(i)), flat = Math.hypot(nor.getX(i), nor.getY(i)) || 1, back = soft * 0.5;
      at(pos.getX(i) + w / 2 + edge - nor.getX(i) / flat * back, h / 2 - pos.getY(i) + edge + nor.getY(i) / flat * back, c);
      c.lerp(shade, Math.min(1, nx * nx + ny * ny * 0.5));
      tint[i * 3] = c.r; tint[i * 3 + 1] = c.g; tint[i * 3 + 2] = c.b;
    }
    block.setAttribute("color", new THREE.BufferAttribute(tint, 3));
    const group = new THREE.Group(), body = new THREE.Mesh(block, [
      new THREE.MeshBasicMaterial({ map: face(tile, w, h, edge, fill, side, steps, soft) }),
      new THREE.MeshBasicMaterial({ vertexColors: true })
    ]);
    group.add(body);
    /* the picture floats a little above the face, so it shifts when the set leans */
    const img = tile.querySelector("img");
    let art = null;
    if (img && img.offsetWidth) {
      const a = tile.getBoundingClientRect(), r = img.getBoundingClientRect();
      const c = document.createElement("canvas"), ratio = 2.5, g = c.getContext("2d");
      const natural = img.naturalWidth / img.naturalHeight || 1, fit = Math.min(r.width / natural, r.height), iw = fit * natural;
      c.width = Math.ceil(iw * ratio); c.height = Math.ceil(fit * ratio);
      g.imageSmoothingQuality = "high";
      g.drawImage(img, 0, 0, c.width, c.height);
      const map = new THREE.CanvasTexture(c);
      map.colorSpace = THREE.SRGBColorSpace;
      art = new THREE.Mesh(new THREE.PlaneGeometry(iw, fit), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
      art.position.set(r.left - a.left + r.width / 2 - w / 2, h / 2 - (r.top - a.top + r.height / 2), 14);
      art.renderOrder = 2;
      group.add(art);
    }
    group.position.set(x + w / 2 - W / 2, H / 2 - y - h / 2, up);
    return { tile, group, art, home: group.position.clone(), lift: 0, speed: 0, goal: 0, logo: tile.classList.contains("tile-logo"), turn: ORDER.findIndex((c) => tile.classList.contains(c)) };
  }

  function make() {
    list.forEach((p) => { all.remove(p.group); p.group.traverse((o) => { if (!o.isMesh) return; o.geometry.dispose(); [].concat(o.material).forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); }); }); });
    W = board.clientWidth; H = board.clientHeight;
    renderer.setSize(W, H, false);
    board.querySelectorAll(".tile").forEach((tile) => { tile.style.transform = ""; });   /* measure them lying flat */
    const { deep, pieces } = shapes(), thick = Math.min(...pieces.map((p) => Math.min(p.w, p.h))) * THICK;
    raise = thick * LIFT;
    list = pieces.map((p) => build(p, deep + 2, thick));
    list.forEach((p) => all.add(p.group));

    /* zoom so that the whole set fits, walls included */
    const room = new THREE.Box3(), v = new THREE.Vector3(), see = camera.matrixWorldInverse;
    pieces.forEach(({ x, y, w, h }, i) => {
      for (const px of [x, x + w]) for (const py of [y, y + h]) for (const z of [list[i].home.z, -thick]) room.expandByPoint(v.set(px - W / 2, H / 2 - py, z).applyMatrix4(see));
    });
    const mid = room.getCenter(new THREE.Vector3()), size = room.getSize(new THREE.Vector3()), air = Math.max(10, Math.min(W, H) * 0.025);
    const bar = parseFloat(getComputedStyle(board).getPropertyValue("--bar")) || 0;      /* the menu keeps the top to itself */
    const unit = Math.max(size.x / (W - air * 2), size.y / (H - bar - air * 2));
    camera.left = mid.x - W / 2 * unit; camera.right = mid.x + W / 2 * unit;
    camera.top = mid.y + (H + bar) / 2 * unit; camera.bottom = camera.top - H * unit;
    camera.updateProjectionMatrix();

    /* lay every link exactly over the front of its piece */
    const spot = (x, y, z) => { v.set(x - W / 2, H / 2 - y, z).project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
    pieces.forEach(({ tile, x, y, w, h }, i) => {
      const z = list[i].home.z, o = spot(x, y, z), a = spot(x + w, y, z), b = spot(x, y + h, z);
      tile.style.transform = `matrix(${(a[0] - o[0]) / w}, ${(a[1] - o[1]) / w}, ${(b[0] - o[0]) / h}, ${(b[1] - o[1]) / h}, ${o[0] - x}, ${o[1] - y})`;
    });
  }

  /* ---------- motion ---------- */
  const lean = { x: 0, y: 0, toX: 0, toY: 0 };
  let clock = still.matches ? 1e6 : -Infinity, last = 0, running = false, rate = 1;
  const total = GAP * ORDER.length + LAND + 300;

  function place(now) {
    /* the springs take small steps, but the opening follows real time, so a slow device still finishes it */
    const gone = now - last || 0, dt = Math.min(gone / 1000, 1 / 30);
    last = now;
    clock = clock === -Infinity ? 0 : clock + Math.min(gone, 400) * rate;
    let busy = clock < total;
    list.forEach((p) => {
      /* coming down: from above and outside, turning, then pressed in just past the surface and back */
      const t = Math.max(0, Math.min(1, (clock - (p.logo ? 0 : 260 + p.turn * GAP)) / LAND)), k = 1 - ease(t);
      const press = t > 0 && t < 1 ? Math.sin(Math.min(1, Math.max(0, (t - 0.55) / 0.45)) * Math.PI) * -9 : 0;
      p.speed += ((p.goal - p.lift) * 130 - p.speed * 15) * dt;
      p.lift += p.speed * dt;
      if (Math.abs(p.goal - p.lift) > 0.05 || Math.abs(p.speed) > 0.5) busy = true;
      const far = p.logo ? 0 : 1, away = p.home;
      p.group.position.set(away.x * (1 + k * 2.2 * far), away.y * (1 + k * 2.6 * far), away.z + k * 620 + press + p.lift);
      p.group.rotation.set(k * (away.y > 0 ? -0.5 : 0.5) * far - p.lift * 0.001, k * (away.x > 0 ? 0.5 : -0.5) * far, k * (p.turn % 2 ? 0.16 : -0.16) * far);
      p.group.visible = t > 0;
      if (p.art) { p.art.position.z = 14 + p.lift * 0.7; const s = 1 + p.lift * 0.0014; p.art.scale.set(s, s, 1); }
    });
    const e = 1 - Math.exp(-dt * 6);
    lean.x += (lean.toX - lean.x) * e; lean.y += (lean.toY - lean.y) * e;
    if (Math.abs(lean.toX - lean.x) + Math.abs(lean.toY - lean.y) > 0.0002) busy = true;
    all.rotation.set(lean.y, lean.x, 0);
    renderer.render(scene, camera);
    return busy;
  }
  /* frames are drawn only while something moves and the pieces are on screen */
  let inView = true;
  const loop = (now) => { if (inView && place(now)) requestAnimationFrame(loop); else running = false; };
  const wake = () => { if (running || !inView) return; running = true; last = performance.now(); requestAnimationFrame(loop); };
  new IntersectionObserver(([en]) => { inView = en.isIntersecting; if (inView) wake(); }).observe(board);

  board.querySelectorAll("a.tile").forEach((tile) => {
    const set = (v) => () => { if (still.matches) return; const p = list.find((q) => q.tile === tile); if (p) { p.goal = v ? raise : 0; wake(); } };
    tile.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") set(true)(); });
    tile.addEventListener("pointerleave", set(false));
    tile.addEventListener("focus", () => { if (tile.matches(":focus-visible")) set(true)(); });
    tile.addEventListener("blur", set(false));
  });
  if (!still.matches) {
    board.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      lean.toX = (e.clientX / W - 0.5) * 2 * TILT; lean.toY = (e.clientY / H - 0.5) * 2 * TILT; wake();
    }, { passive: true });
    board.addEventListener("pointerleave", () => { lean.toX = lean.toY = 0; wake(); });
    /* nobody has to wait for it: a scroll, a key or a tap hurries it along */
    ["wheel", "touchstart", "keydown", "pointerdown"].forEach((n) => addEventListener(n, () => { rate = 3; }, { once: true, passive: true }));
  }

  make();
  if (!board.classList.contains("is-3d")) return;        /* it took too long, and the flat pieces are already there */
  board.prepend(canvas);
  place(performance.now());
  clock = still.matches ? 1e6 : -Infinity;
  setTimeout(wake, still.matches ? 0 : Math.max(0, B.wait - performance.now() + B.born));
  let timer = 0;
  new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(() => { if (board.clientWidth !== W || board.clientHeight !== H) { make(); running = false; wake(); } }, 120); }).observe(board);
}
