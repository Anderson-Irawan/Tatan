/* Tatan blocks: a small 3D engine for the puzzle pieces.

   A piece is a rounded jigsaw tile lying on the floor, seen from a corner. It has a knob (1), a socket (-1) or a straight side (0) on the top, right, bottom and left.
   The engine draws the outline, shades it in the brand's own tones, and moves it with a soft
   spring. The browser's own 3D (WebGL) draws the solids, so no library and no images.

   Axes: x runs down to the right, y runs down to the left, z runs up. A tile is CELL units wide and HIGH units thick, in the proportions of the puzzle model. */

(() => {
  "use strict";

  const CELL = 3;
  const HIGH = 1.6;
  const EDGE = 0.26;               /* how far the top and bottom edges are rounded */
  const COS = Math.cos(Math.PI / 6);
  const SIN = 0.5;
  /* top (in the light), left (the main colour), right (in the shade), label colour */
  const TONES = {
    orange: ["#FF7A3D", "#F2602A", "#D94E1C", "#141414"],
    blue:   ["#3D5CFF", "#2D49E6", "#2238C2", "#FFFFFF"],
    pink:   ["#FF9CCB", "#F57BB5", "#DE5F9C", "#141414"],
    red:    ["#F2463F", "#DC3530", "#BE2925", "#FFFFFF"],
    beige:  ["#EFE6D3", "#DED2BA", "#CBBD9F", "#141414"],
  };
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

  const still = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- tile to outline ---------- */
  /* rounds each corner of a flat shape; corners are [x, y, radius] */
  function round(corners) {
    const out = [];
    corners.forEach(([x, y, r], i) => {
      const a = corners[(i + corners.length - 1) % corners.length], b = corners[(i + 1) % corners.length];
      const towards = (q) => { const d = Math.hypot(q[0] - x, q[1] - y), k = Math.min(r, d / 2) / d; return [x + (q[0] - x) * k, y + (q[1] - y) * k]; };
      const p = towards(a), q = towards(b);
      for (let n = 0; n <= 32; n++) {
        const t = n / 32, u = 1 - t;
        out.push([u * u * p[0] + 2 * u * t * x + t * t * q[0], u * u * p[1] + 2 * u * t * y + t * t * q[1]]);
      }
    });
    return out;
  }

  /* at: the cell of the grid. edges: top, right, bottom, left. tight: a corner where four tiles
     meet, rounded only as much as the edge needs, so the middle stays closed. */
  function outline(at, edges, tight) {
    const x = at[0] * CELL, y = at[1] * CELL;
    const square = [[x, y], [x + CELL, y], [x + CELL, y + CELL], [x, y + CELL]];
    const corners = [];
    square.forEach(([ax, ay], i) => {
      const [bx, by] = square[(i + 1) % 4];
      const lone = !edges[i] && !edges[(i + 3) % 4];
      corners.push([ax, ay, i === tight ? 0.3 : lone ? 0.75 : 0.4]);
      if (!edges[i]) return;
      const ux = (bx - ax) / CELL, uy = (by - ay) / CELL;
      /* along the side, then out from it */
      const at2 = (along, away, r) => [ax + ux * along + uy * away * edges[i], ay + uy * along - ux * away * edges[i], r];
      const mid = CELL / 2;
      corners.push(at2(mid - 0.33, 0, 0.27), at2(mid - 0.33, 0.54, 0.27), at2(mid + 0.33, 0.54, 0.27), at2(mid + 0.33, 0, 0.27));
    });
    return round(corners);
  }

  /* ---------- outline to solid ---------- */
  /* fills a flat shape with triangles, strip by strip: between two heights of its corners the
     sides are straight, so each inside stretch is a simple four-cornered patch */
  function fill(pts) {
    const rows = [...new Set(pts.map((q) => q[1]))].sort((a, b) => a - b);
    const out = [];
    for (let k = 1; k < rows.length; k++) {
      const top = rows[k - 1], foot = rows[k];
      const spans = [];
      pts.forEach((a, i) => {
        const b = pts[(i + 1) % pts.length];
        if (Math.min(a[1], b[1]) > top || Math.max(a[1], b[1]) < foot) return;
        const x = (y) => a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]);
        spans.push([x(top), x(foot)]);
      });
      spans.sort((a, b) => a[0] + a[1] - b[0] - b[1]);
      for (let i = 0; i + 1 < spans.length; i += 2) {
        const l = spans[i], r = spans[i + 1];
        out.push([l[0], top], [r[0], top], [r[1], foot], [l[0], top], [r[1], foot], [l[1], foot]);
      }
    }
    return out;
  }

  /* the sides, both rounded edges and the top of one piece, each point with the way it faces */
  function solid(points) {
    const pts = points.filter((q, i) => { const a = points[(i + points.length - 1) % points.length]; return Math.hypot(q[0] - a[0], q[1] - a[1]) > 1e-3; });
    const out = (a, b) => { const len = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / len, -(b[0] - a[0]) / len]; };
    const facing = pts.map((q, i) => {
      const m = out(pts[(i + pts.length - 1) % pts.length], q), n = out(q, pts[(i + 1) % pts.length]);
      const x = m[0] + n[0], y = m[1] + n[1], len = Math.hypot(x, y) || 1;
      return [x / len, y / len];
    });
    const steps = 12, rings = [];
    /* angle runs from -90 (the underside) through 0 (the wall) to 90 (the top) */
    const ring = (angle, z) => rings.push({ angle, z, at: pts.map((q, i) => { const d = EDGE * (1 - Math.cos(angle)); return [q[0] - facing[i][0] * d, q[1] - facing[i][1] * d]; }) });
    for (let i = 0; i <= steps; i++) { const a = -Math.PI / 2 * (1 - i / steps); ring(a, EDGE * (1 + Math.sin(a))); }
    for (let i = 0; i <= steps; i++) { const a = Math.PI / 2 * i / steps; ring(a, HIGH - EDGE * (1 - Math.sin(a))); }
    const data = [], index = [], n = pts.length;
    for (const r of rings) r.at.forEach((q, i) => data.push(q[0], q[1], r.z, facing[i][0] * Math.cos(r.angle), facing[i][1] * Math.cos(r.angle), Math.sin(r.angle)));
    for (let k = 1; k < rings.length; k++) {
      for (let i = 0; i < n; i++) {
        const a = (k - 1) * n + i, b = (k - 1) * n + (i + 1) % n, c = k * n + (i + 1) % n, d = k * n + i;
        index.push(a, b, c, a, c, d);
      }
    }
    for (const [x, y] of fill(rings[rings.length - 1].at)) { index.push(data.length / 6); data.push(x, y, HIGH, 0, 0, 1); }
    return { data: new Float32Array(data), index: new Uint16Array(index) };
  }

  /* ---------- the one 3D canvas every scene borrows ---------- */
  const VERTEX = `
    attribute vec3 pos, nrm;
    uniform vec3 move;
    uniform vec2 pivot, mid, origin, size;
    uniform float turn, yaw, scale;
    varying vec3 face;
    varying vec2 uv;
    varying float angle;
    vec2 spin(vec2 v, float a) { return vec2(v.x * cos(a) - v.y * sin(a), v.x * sin(a) + v.y * cos(a)); }
    void main() {
      vec2 p = pivot + spin(pos.xy - pivot, turn) + move.xy;
      p = mid + spin(p - mid, yaw);
      float z = pos.z + move.z;
      vec2 at = vec2((p.x - p.y) * 0.8660254, (p.x + p.y) * 0.5 - z) * scale + origin;
      /* the viewer looks along (1, 1, 1), so that sum says what is in front */
      gl_Position = vec4(at.x / size.x * 2.0 - 1.0, 1.0 - at.y / size.y * 2.0, -(p.x + p.y + z) / 200.0, 1.0);
      face = vec3(spin(nrm.xy, turn + yaw), nrm.z);
      uv = nrm.xy;
      angle = turn + yaw;
    }`;
  const PIXEL = `
    precision mediump float;
    uniform vec3 top, left, right;
    uniform float alpha, words;
    uniform sampler2D print;
    varying vec3 face;
    varying vec2 uv;
    varying float angle;
    /* The name is cut into the top. The picture's red says how deep each point is (it slopes down
       from the letter's edge), its green where the mouth of the cut is. A tile unit is 256 points. */
    const float DEPTH = 0.05;
    const vec2 PER_UNIT = vec2(0.5, 1.0);                  /* the picture is 2 units by 1 */
    float deep(vec2 at) { return smoothstep(0.3, 0.95, texture2D(print, at).r); }
    void carve() {
      float mouth = smoothstep(0.35, 0.65, texture2D(print, uv).g);
      if (mouth < 0.01) discard;
      /* we look down into the cut at a slant, so what we see lies a little back from the mouth */
      vec2 at = uv - DEPTH * deep(uv) * PER_UNIT;
      at = mix(at, uv - DEPTH * deep(at) * PER_UNIT, 0.5);
      vec2 step = vec2(4.0 / 512.0, 4.0 / 256.0);
      vec2 slope = vec2(deep(at + vec2(step.x, 0.0)) - deep(at - vec2(step.x, 0.0)),
                        deep(at + vec2(0.0, step.y)) - deep(at - vec2(0.0, step.y))) * (DEPTH * 256.0 / 8.0);
      vec3 n = normalize(vec3(slope.x * cos(angle) - slope.y * sin(angle), slope.x * sin(angle) + slope.y * cos(angle), 1.0));
      /* lit from the back left, like the edges of the piece: a flat floor keeps the top's colour */
      vec3 sun = normalize(vec3(-0.5, -0.7, 0.6));
      float light = dot(n, sun) - sun.z;
      vec3 c = mix(top, right * 0.55, clamp(-light * 0.8, 0.0, 1.0));
      c = mix(c, vec3(1.0), clamp(light * 0.6, 0.0, 0.3));
      c = mix(c, right * 0.6, 0.45 * deep(at));                  /* less light reaches the bottom */
      gl_FragColor = vec4(c, 1.0) * mouth * alpha;
    }
    void main() {
      if (words > 0.5) { carve(); return; }
      vec3 n = normalize(face);
      float flatness = length(n.xy);
      float side = flatness > 0.001 ? clamp((n.x - n.y) / flatness * 1.2 + 0.5, 0.0, 1.0) : 0.5;
      vec3 c = mix(left, right, side);
      if (n.z > 0.0) { c = mix(c, top, n.z); c = mix(c, vec3(1.0), 0.12 * sin(3.14159 * n.z)); }
      else c = mix(c, vec3(0.0), -0.14 * n.z);
      gl_FragColor = vec4(c * alpha, alpha);
    }`;

  const stage = (() => {
    const canvas = document.createElement("canvas");
    let gl = null, at = null, made = 0;
    function start() {
      gl = canvas.getContext("webgl", { antialias: true, premultipliedAlpha: true });
      if (!gl) return;
      const program = gl.createProgram();
      for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, PIXEL]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { gl = null; return; }
      gl.useProgram(program);
      at = { pos: gl.getAttribLocation(program, "pos"), nrm: gl.getAttribLocation(program, "nrm") };
      for (const name of ["move", "pivot", "mid", "origin", "size", "turn", "yaw", "scale", "top", "left", "right", "alpha", "words"]) at[name] = gl.getUniformLocation(program, name);
      gl.enableVertexAttribArray(at.pos);
      gl.enableVertexAttribArray(at.nrm);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      made++;
    }
    canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
    canvas.addEventListener("webglcontextrestored", start);
    start();

    const buffer = (target, data) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b; };
    const shade = (hex) => rgb(hex).map((v) => v / 255);

    /* where the piece's name is cut, and how deep: a small picture that lies on its top */
    function print(p) {
      const [, , wide] = p.label.box, px = 160;
      const sheet = document.createElement("canvas");
      sheet.width = 512; sheet.height = 256;
      const g = sheet.getContext("2d");
      g.font = `600 ${px}px "Poppins T", Poppins, sans-serif`;
      const size = Math.min(p.label.size || 0.6, wide / (g.measureText(p.label.text).width / px));
      const unit = 512 / wide;            /* picture points to one cube */
      const font = `600 ${(size * unit).toFixed(1)}px "Poppins T", Poppins, sans-serif`;
      const base = 128 + size * unit * 0.04;
      g.font = font;
      g.textBaseline = "middle";
      g.textAlign = "center";
      g.fillStyle = "#000";
      g.fillRect(0, 0, 512, 256);
      g.globalCompositeOperation = "lighter";
      /* green: the letters. red: the same, softened, drawn as a shadow thrown from off the sheet,
         which every browser can blur */
      g.fillStyle = "#0f0";
      g.strokeStyle = "#0f0";
      g.lineWidth = size * unit * 0.02;                  /* a slightly wider mouth than the type's own */
      g.lineJoin = "round";
      g.strokeText(p.label.text, 256, base);
      g.fillText(p.label.text, 256, base);
      g.shadowColor = "#f00";
      g.shadowBlur = size * unit * 0.07;
      g.shadowOffsetX = 1000;
      g.fillStyle = "#000";
      g.fillText(p.label.text, 256 - 1000, base);
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      /* a flat sheet just above the top; its "facing" numbers say where in the picture each corner is */
      const [x, y] = p.label.box, z = HIGH + 0.012, deep = wide / 2;
      const u = p.label.up ? [0, -1] : [1, 0], v = p.label.up ? [1, 0] : [0, 1];
      const corner = (i, j) => [x + u[0] * wide * i + v[0] * deep * (j - 0.5), y + u[1] * wide * i + v[1] * deep * (j - 0.5), z, i, j, 0];
      const data = new Float32Array([corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 0), corner(1, 1), corner(0, 1)].flat());
      return { texture, buffer: buffer(gl.ARRAY_BUFFER, data) };
    }

    function points(buf) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.vertexAttribPointer(at.pos, 3, gl.FLOAT, false, 24, 0);
      gl.vertexAttribPointer(at.nrm, 3, gl.FLOAT, false, 24, 12);
    }

    return {
      /* draws a scene's pieces and lays the result over its 2D canvas */
      draw(scene, list) {
        if (!gl || gl.isContextLost()) return false;
        const w = scene.canvas.width, h = scene.canvas.height;
        if (canvas.width < w || canvas.height < h) { canvas.width = Math.max(canvas.width, w); canvas.height = Math.max(canvas.height, h); }
        gl.viewport(0, 0, w, h);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform2f(at.size, scene.w, scene.h);
        gl.uniform2f(at.origin, scene.ox, scene.oy);
        gl.uniform2f(at.mid, scene.mx, scene.my);
        gl.uniform1f(at.scale, scene.s);
        gl.uniform1f(at.yaw, scene.yaw);
        for (const p of list) {
          if (!p.mesh || p.made !== made) {
            const shape = solid(p.points);
            p.mesh = { points: buffer(gl.ARRAY_BUFFER, shape.data), index: buffer(gl.ELEMENT_ARRAY_BUFFER, shape.index), count: shape.index.length };
            p.words = null;
            p.made = made;
          }
          const [top, left, right] = TONES[p.colour];
          if (p.label && (!p.words || p.words.fonts !== scene.fonts)) p.words = { ...print(p), fonts: scene.fonts };
          gl.uniform3f(at.move, p.now.x, p.now.y, p.level + p.now.z);
          gl.uniform2f(at.pivot, p.cx, p.cy);
          gl.uniform1f(at.turn, p.now.t);
          gl.uniform3fv(at.top, shade(top));
          gl.uniform3fv(at.left, shade(left));
          gl.uniform3fv(at.right, shade(right));
          gl.uniform1f(at.alpha, Math.max(0, Math.min(1, p.now.o * 8)));
          gl.uniform1f(at.words, 0);
          points(p.mesh.points);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.mesh.index);
          gl.drawElements(gl.TRIANGLES, p.mesh.count, gl.UNSIGNED_SHORT, 0);
          if (p.words) {
            gl.uniform1f(at.words, 1);
            gl.bindTexture(gl.TEXTURE_2D, p.words.texture);
            points(p.words.buffer);
            gl.drawArrays(gl.TRIANGLES, 0, 6);
          }
        }
        const g = scene.ctx;
        g.save();
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, w, h);
        g.restore();
        return true;
      },
    };
  })();

  class Piece {
    constructor(def) {
      Object.assign(this, { colour: "beige", level: 0, edges: [0, 0, 0, 0], ...def });
      this.points = outline(this.at, this.edges, this.tight);
      const xs = this.points.map((p) => p[0]), ys = this.points.map((p) => p[1]);
      this.box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
      this.cx = (this.box[0] + this.box[2]) / 2;
      this.cy = (this.box[1] + this.box[3]) / 2;
      this.home = { x: 0, y: 0, z: 0, t: 0, o: 1 };
      this.now = { ...this.home, ...def.from };
      this.goal = { ...this.now };
      this.speed = { x: 0, y: 0, z: 0, t: 0, o: 0 };
      this.wait = 0;
    }
    to(pose, wait = 0) {
      if (wait > 0) { this.later = { ...this.home, ...pose }; this.wait = wait; }
      else { this.goal = { ...this.home, ...pose }; this.later = null; }
    }
    jump(pose) {
      this.now = { ...this.home, ...pose };
      this.goal = { ...this.now };
      this.later = null;
      for (const k in this.speed) this.speed[k] = 0;
    }
    step(dt, k, c) {
      if (this.later) {
        this.wait -= dt;
        if (this.wait > 0) return true;
        this.goal = this.later;
        this.later = null;
      }
      let busy = false;
      for (const key in this.now) {
        const d = this.goal[key] - this.now[key];
        const soft = key === "o" ? c * 1.6 : c;
        this.speed[key] += (d * k - this.speed[key] * soft) * dt;
        this.now[key] += this.speed[key] * dt;
        if (Math.abs(d) > 0.0012 || Math.abs(this.speed[key]) > 0.004) busy = true;
      }
      if (!busy) this.now = { ...this.goal };
      return busy;
    }
  }

  class Scene {
    constructor(canvas, pieces, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.pieces = pieces.map((d) => new Piece(d));
      this.o = { stiffness: 62, damping: 12.5, lean: 0.1, ...options };
      this.yaw = 0; this.yawGoal = 0; this.fonts = 0;
      this.seen = false;
      this.centre();
      this.frame = this.frame.bind(this);
      if (window.ResizeObserver) {
        this.sizer = new ResizeObserver(() => { this.size(); this.wake(); });
        this.sizer.observe(canvas);
      } else window.addEventListener("resize", () => { this.size(); this.wake(); });
      this.size();
      if (window.IntersectionObserver) {
        this.watch = new IntersectionObserver((e) => {
          this.seen = e[e.length - 1].isIntersecting;
          if (this.seen) { this.o.onSeen?.(this); this.wake(); }
        }, { rootMargin: "80px" });
        this.watch.observe(canvas);
      } else { this.seen = true; this.o.onSeen?.(this); }
      if (this.o.pointer !== false) this.listen();
      if (document.fonts?.load) document.fonts.load('600 40px "Poppins T"').then(() => { this.fonts++; this.draw(); this.wake(); }, () => {});
      this.draw();
    }

    get(id) { return this.pieces.find((p) => p.id === id); }

    /* the resting composition decides the scale and the turning point */
    centre() {
      const rest = this.pieces.filter((p) => !p.guest);
      const all = (i, f) => f(...rest.map((p) => p.box[i]));
      this.mx = (all(0, Math.min) + all(2, Math.max)) / 2;
      this.my = (all(1, Math.min) + all(3, Math.max)) / 2;
      const flat = rest.flatMap((p) => p.points.flatMap(([x, y]) =>
        [p.level, p.level + HIGH].map((z) => [(x - y) * COS, (x + y) * SIN - z])));
      const us = flat.map((f) => f[0]), vs = flat.map((f) => f[1]);
      this.bounds = [Math.min(...us), Math.min(...vs), Math.max(...us), Math.max(...vs)];
    }

    size() {
      const css = getComputedStyle(this.canvas);
      const num = (name, or) => { const v = parseFloat(css.getPropertyValue(name)); return Number.isFinite(v) ? v : or; };
      this.w = this.canvas.clientWidth || 600;
      this.h = this.canvas.clientHeight || 400;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(this.w * this.dpr);
      this.canvas.height = Math.round(this.h * this.dpr);
      const [u0, v0, u1, v1] = this.bounds;
      this.s = Math.min(this.w * num("--fit-w", 0.86) / (u1 - u0), this.h * num("--fit-h", 0.86) / (v1 - v0));
      this.ox = this.w * num("--at-x", 0.5) - (u0 + u1) / 2 * this.s;
      this.oy = this.h * num("--at-y", 0.5) - (v0 + v1) / 2 * this.s;
      this.still = still.matches;
      this.gridColour = css.getPropertyValue("--grid").trim();
      this.gridReach = num("--grid-reach", 0.78);
    }

    /* The floor: one square for every cube, so each piece lands on the grid. It fades out away from the blocks. */
    drawGrid(g) {
      const reach = Math.max(this.w, this.h) * this.gridReach;
      const n = Math.ceil(reach / this.s / SIN / 2) + 2;
      const x0 = Math.round(this.mx) - n, y0 = Math.round(this.my) - n, end = n * 2;
      g.beginPath();
      for (let i = 0; i <= end; i++) {
        for (const [a, b] of [[[x0 + i, y0], [x0 + i, y0 + end]], [[x0, y0 + i], [x0 + end, y0 + i]]]) {
          const p = this.project(a[0], a[1], 0), q = this.project(b[0], b[1], 0);
          g.moveTo(p[0], p[1]);
          g.lineTo(q[0], q[1]);
        }
      }
      g.strokeStyle = this.gridColour;
      g.lineWidth = 1.5;
      g.stroke();
      const [cx, cy] = this.project(this.mx, this.my, 0);
      const fade = g.createRadialGradient(cx, cy, 0, cx, cy, reach);
      fade.addColorStop(0, "rgba(0,0,0,1)");
      fade.addColorStop(0.45, "rgba(0,0,0,.9)");
      fade.addColorStop(1, "rgba(0,0,0,0)");
      g.globalCompositeOperation = "destination-in";
      g.fillStyle = fade;
      g.fillRect(0, 0, this.w, this.h);
      g.globalCompositeOperation = "source-over";
    }

    /* ---------- space to screen ---------- */
    project(x, y, z) {
      const dx = x - this.mx, dy = y - this.my;
      const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
      const X = this.mx + dx * c - dy * s, Y = this.my + dx * s + dy * c;
      return [(X - Y) * COS * this.s + this.ox, ((X + Y) * SIN - z) * this.s + this.oy, X + Y];
    }
    place(p, x, y) {
      const c = Math.cos(p.now.t), s = Math.sin(p.now.t);
      const dx = x - p.cx, dy = y - p.cy;
      return [p.cx + dx * c - dy * s + p.now.x, p.cy + dx * s + dy * c + p.now.y];
    }

    /* how near a piece is on the floor, whatever its height */
    near(p) { const [x, y] = this.place(p, p.cx, p.cy); return x + y; }

    /* low pieces first, then far ones */
    order() {
      return this.pieces.filter((p) => p.now.o > 0.01).sort((a, b) => a.level + a.now.z - b.level - b.now.z || this.near(a) - this.near(b));
    }

    draw() {
      const g = this.ctx;
      g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      g.clearRect(0, 0, this.w, this.h);
      g.lineJoin = "round";
      if (this.gridColour) this.drawGrid(g);
      const list = this.order();
      /* where each top is on screen, for the pointer */
      for (const p of list) {
        const high = p.level + p.now.z + HIGH;
        p.shape = p.points.map(([x, y]) => { const q = this.place(p, x, y); return this.project(q[0], q[1], high); });
      }
      if (stage.draw(this, list)) return;
      /* without 3D the tops alone are drawn, flat */
      for (const p of list) {
        g.beginPath();
        p.shape.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
        g.closePath();
        g.fillStyle = TONES[p.colour][0];
        g.fill();
      }
    }

    /* ---------- time ---------- */
    wake() {
      if (this.still) {
        for (const p of this.pieces) { if (p.later) { p.goal = p.later; p.later = null; } p.now = { ...p.goal }; }
        this.yaw = 0;
        this.draw();
        return;
      }
      if (this.running) return;
      this.running = true;
      this.last = 0;
      requestAnimationFrame(this.frame);
    }
    frame(time) {
      const dt = this.last ? Math.min((time - this.last) / 1000, 0.05) : 1 / 60;
      this.last = time;
      const busy = this.advance(dt);
      this.draw();
      if (busy && this.seen && !document.hidden) requestAnimationFrame(this.frame);
      else this.running = false;
    }
    advance(dt) {
      let busy = this.o.beforeStep?.(this, dt) || false;
      for (let i = 0; i < 2; i++) {
        for (const p of this.pieces) busy = p.step(dt / 2, this.o.stiffness, this.o.damping) || busy;
      }
      this.yaw += (this.yawGoal - this.yaw) * Math.min(1, dt * 5);
      if (Math.abs(this.yawGoal - this.yaw) > 0.0008) busy = true;
      return busy;
    }

    /* ---------- pointer ---------- */
    hit(x, y) {
      const list = this.order().reverse();
      return list.find((p) => {
        if (!p.shape) return false;
        const down = this.s;                     /* the wall hangs HIGH units below the top face */
        return inside(p.shape, x, y) || inside(p.shape, x, y - down * HIGH * 0.5) || inside(p.shape, x, y - down * HIGH);
      });
    }
    listen() {
      const c = this.canvas;
      const spot = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      let held = null;
      const rest = (p) => p.to({}, 0);
      const hover = (p) => {
        if (p === this.over || this.loose) return;
        if (this.over && !this.busyPlaying) rest(this.over);
        this.over = p;
        if (p && p.pull && !this.busyPlaying) p.to(p.pull);
        c.classList.toggle("is-over", Boolean(p && (p.href || this.o.onTap)));
        this.wake();
      };
      window.addEventListener("pointermove", (e) => {
        if (e.pointerType !== "mouse" || !this.seen || this.still) return;
        this.yawGoal = (e.clientX / window.innerWidth - 0.5) * -2 * this.o.lean;
        this.wake();
      }, { passive: true });
      c.addEventListener("pointermove", (e) => {
        if (e.pointerType !== "mouse" || this.still) return;
        const [x, y] = spot(e);
        if (held) {
          const dx = (x - held.x) / this.s, dy = (y - held.y) / this.s;
          if (Math.hypot(x - held.x, y - held.y) > 6) held.moved = true;
          /* lifted clear of the others while it is carried */
          held.p.to({ x: dx / COS / 2 + dy, y: dy - dx / COS / 2, z: HIGH + 0.3 });
          this.wake();
        } else hover(this.hit(x, y));
      });
      c.addEventListener("pointerleave", () => { if (!held) hover(undefined); });
      c.addEventListener("pointerdown", (e) => {
        const [x, y] = spot(e);
        const p = this.hit(x, y);
        if (!p) return;
        held = { p, x, y, moved: false };
        if (e.pointerType === "mouse") { c.setPointerCapture?.(e.pointerId); c.classList.add("is-held"); }
      });
      const drop = (tapped) => {
        if (!held) return;
        const { p, moved } = held;
        held = null;
        this.over = undefined;
        c.classList.remove("is-held");
        /* carried back above the others, then set down */
        if (moved) { p.to({ z: HIGH + 0.3 }); p.later = { ...p.home }; p.wait = 0.45; }
        else rest(p);
        this.wake();
        if (tapped && !moved) { if (p.href) this.o.onLink?.(p); else this.o.onTap?.(this, p); }
      };
      c.addEventListener("pointerup", () => drop(true));
      c.addEventListener("pointercancel", () => drop(false));
    }
  }

  function inside(poly, x, y) {
    let odd = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) odd = !odd;
    }
    return odd;
  }

  window.TatanBlocks = { Scene, still, outline, TONES, HIGH };
})();
