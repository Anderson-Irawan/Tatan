// Tatan puzzle pieces. Needs three.js, loaded through the import map in your HTML.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const FILES = new URL('../assets/puzzle/', import.meta.url);

// Each piece: [file, x, y, height]. Tiles are 3 units wide, so neighbours sit 3 apart.
// Listed in the order they drop in.
const SETS = {
  'characters-stacked': { standing: true, pieces: [
    ['character-tito-orange', 0, 3, 0], ['character-tama-blue', 0, 0, 0], ['character-tari-pink', 0, -3, 0]] },
  'characters-row': { standing: true, pieces: [
    ['character-tito-orange', -3, 0, 0], ['character-tama-blue', 0, 0, 0], ['character-tari-pink', 3, 0, 0]] },
  'characters-corner': { standing: true, pieces: [
    ['character-tito-orange', -1.5, 1.5, 0], ['character-tama-blue', -1.5, -1.5, 0], ['character-tari-pink', 1.5, -1.5, 0]] },
  home: { pieces: [
    ['set1-orange', -1.5, 1.5, 0.6], ['set1-blue', 1.5, 1.5, 0.3], ['set1-pink', -1.5, -1.5, 0.3], ['set1-red', 1.5, -1.5, 0]] },
  about: { pieces: [
    ['about-orange', -1.5, 1.5, 0], ['about-blue', 1.5, 1.5, 0], ['about-pink', -1.5, -1.5, 0], ['about-red-you', 1.5, -1.5, 0]] },
  row: { pieces: [
    ['row-orange', -3, 0, 0], ['row-blue', 0, 0, 0], ['row-pink', 3, 0, 0]] },
};

// Motion settings
const DROP = 5;            // units above the resting place at the start
const LIFT = 1;            // units a piece rises on hover
const STAGGER = 0.14;      // seconds between pieces
const STIFFNESS = 90;      // higher = faster spring
const DAMPING = 13;        // higher = less bounce
const TURN = 0.07;         // most the set turns with the mouse, in radians

// Characters
const JUMP = 7;            // how hard a character jumps when clicked
const GRAVITY = 24;        // pulls it back down
const LOOK_X = 0.13;       // how far the pupils travel sideways
const LOOK_Y = 0.09;       // and up and down
const PUPIL = 0.94;        // pupil size, compared with the drawing
const HOP_ROOM = 1.1;      // space kept above standing sets for the jump

const THICKNESS = 1.6;
const BLINK = 0.2;         // seconds the eyes stay shut in one blink
const BLINK_GAP = 0.1;     // seconds open between the two halves of a double blink
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const loader = new GLTFLoader();
const cache = new Map();
const load = (name) => {
  if (!cache.has(name)) cache.set(name, loader.loadAsync(new URL(`${name}.glb`, FILES).href));
  return cache.get(name).then((file) => file.scene.clone(true));
};

document.querySelectorAll('[data-puzzle]').forEach((box) => {
  start(box).catch((error) => console.error('Puzzle could not load:', error));
});

async function start(box) {
  const set = SETS[box.dataset.puzzle];
  if (!set) throw new Error(`Unknown set "${box.dataset.puzzle}"`);
  const links = box.dataset.links ? JSON.parse(box.dataset.links) : {};

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, stencil: true });
  renderer.toneMapping = THREE.NoToneMapping;      // keeps the brand colours exact
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');      // the fallback image keeps its alt text

  const scene = new THREE.Scene();
  const turner = new THREE.Group();                // turns with the mouse
  const floor = new THREE.Group();                 // stands the set up when needed
  if (set.standing) floor.rotation.x = Math.PI / 2;
  turner.add(floor);
  scene.add(turner);

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  const from = set.standing ? [Math.sin(0.33), -0.1, Math.cos(0.33)] : [1, 1, 1];
  camera.position.set(...from).normalize().multiplyScalar(60);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();

  const models = await Promise.all(set.pieces.map(([name]) => load(name)));
  const targets = [];
  const pieces = set.pieces.map(([name, x, y, height], i) => {
    const group = new THREE.Group();
    group.position.set(x, height, -y);
    const materials = [];
    models[i].traverse((part) => {
      if (!part.isMesh) return;
      part.material = part.material.clone();
      materials.push(part.material);
    });
    group.add(models[i]);
    // A still, invisible block catches the mouse, so a lifted piece never flickers.
    const target = new THREE.Mesh(new THREE.BoxGeometry(3, THICKNESS, 3), new THREE.MeshBasicMaterial());
    target.position.set(x, height + THICKNESS / 2, -y);
    target.visible = false;
    target.userData.index = i;
    targets.push(target);
    floor.add(group, target);
    const face = set.standing ? makeFace(models[i], i + 1) : null;
    if (face) materials.push(face.ink, face.line);
    return { face, x, y, jump: 0, fall: 0, squash: 0, blink: 0, again: false, next: 1 + Math.random() * 3, name, group, materials, rest: height, offset: calm ? 0 : DROP, speed: 0, opacity: calm ? 1 : 0, wait: i * STAGGER };
  });

  if ('grid' in box.dataset && !set.standing) floor.add(makeGrid(set));

  // Fit the whole set in the box, whatever its size.
  scene.updateMatrixWorld(true);
  const bounds = new THREE.Box3();
  const toCamera = camera.matrixWorldInverse;
  set.pieces.forEach(([, x, y, height]) => {
    const top = set.standing ? 2.04 + HOP_ROOM : 2.04;
    for (const a of [-1.5, 2.04]) for (const b of [-1.5, top]) for (const c of [0, THICKNESS + LIFT * 0.6]) {
      bounds.expandByPoint(floor.localToWorld(new THREE.Vector3(x + a, height + c, -(y + b))).applyMatrix4(toCamera));
    }
  });
  const middle = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3()).multiplyScalar(1.06);
  const fit = () => {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const unit = Math.max(size.x / w, size.y / h) / 2;
    camera.left = middle.x - w * unit; camera.right = middle.x + w * unit;
    camera.bottom = middle.y - h * unit; camera.top = middle.y + h * unit;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  };
  new ResizeObserver(fit).observe(box);

  // Mouse
  const pointer = { x: 0, y: 0, moved: -Infinity };   // anywhere on the page, for the eyes
  const track = (event) => { pointer.x = event.clientX; pointer.y = event.clientY; pointer.moved = performance.now(); pointer.mouse = event.pointerType === 'mouse'; };
  if (set.standing && !calm) {
    addEventListener('pointermove', track, { passive: true });
    addEventListener('pointerdown', track, { passive: true });
  }
  const mouse = new THREE.Vector2();
  const ray = new THREE.Raycaster();
  let hovered = -1;
  const pick = (event) => {
    const r = canvas.getBoundingClientRect();
    mouse.set(((event.clientX - r.left) / r.width) * 2 - 1, 1 - ((event.clientY - r.top) / r.height) * 2);
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObjects(targets)[0];
    return hit ? hit.object.userData.index : -1;
  };
  if (matchMedia('(hover: hover)').matches) {
    box.addEventListener('pointermove', (event) => {
      hovered = pick(event);
      const piece = pieces[hovered];
      canvas.style.cursor = piece && (links[piece.name] || (piece.face && !calm)) ? 'pointer' : '';
    });
    box.addEventListener('pointerleave', () => { hovered = -1; mouse.set(0, 0); });
  }
  box.addEventListener('click', (event) => {
    const piece = pieces[pick(event)];
    if (!piece) return;
    if (links[piece.name]) location.href = links[piece.name];
    else if (piece.face && !calm && piece.jump === 0) {
      // It jumps and blinks twice; its friends blink back a moment later.
      piece.fall = JUMP;
      piece.blink = BLINK;
      piece.again = true;
      pieces.forEach((other) => { if (other !== piece) other.next = 0.25 + Math.random() * 0.2; });
    }
  });

  // Animation
  let last = 0;
  const frame = (now) => {
    const dt = Math.min((now - last) / 1000 || 0, 1 / 30);
    last = now;
    pieces.forEach((p, i) => {
      if (p.wait > 0) { p.wait -= dt; return; }
      const goal = hovered === i && !calm ? LIFT : 0;
      for (let step = 0; step < 2; step++) {
        p.speed += ((goal - p.offset) * STIFFNESS - p.speed * DAMPING) * dt / 2;
        p.offset += p.speed * dt / 2;
      }
      p.opacity = Math.min(1, p.opacity + dt * 4);
      if (p.face && !calm) live(p, i, dt, now);
    });
    place();
    if (!calm) {
      const ease = 1 - Math.exp(-dt * 5);
      turner.rotation.y += (mouse.x * TURN - turner.rotation.y) * ease;
      turner.rotation.x += (-mouse.y * TURN * 0.5 - turner.rotation.x) * ease;
    }
    renderer.render(scene, camera);
  };
  // Blinking, looking around, jumping.
  const spot = new THREE.Vector3();
  const live = (p, i, dt, now) => {
    p.next -= dt;
    if (p.next <= 0 && p.blink <= 0) {
      p.blink = BLINK;
      p.again = Math.random() < 0.2;               // now and then a double blink
      p.next = 2 + Math.random() * 3.5;
    }
    if (p.blink > 0) {
      p.blink -= dt;
      if (p.blink <= 0 && p.again) { p.again = false; p.blink = BLINK + BLINK_GAP; }
    }

    // Look at the mouse. Before it moves, or a while after a tap, glance around.
    let lookX = Math.sin(now / 1700) * 0.6, lookY = Math.sin(now / 2900) * 0.3;
    if (now - pointer.moved < (pointer.mouse ? Infinity : 4000)) {
      const r = canvas.getBoundingClientRect();
      p.group.getWorldPosition(spot).project(camera);
      const dx = pointer.x - (r.left + (spot.x + 1) / 2 * r.width);
      const dy = pointer.y - (r.top + (1 - spot.y) / 2 * r.height);
      const reach = Math.max(Math.hypot(dx, dy), 220);
      lookX = dx / reach; lookY = dy / reach;
    }
    const ease = 1 - Math.exp(-dt * 12);
    p.face.lookX += (lookX * LOOK_X - p.face.lookX) * ease;
    p.face.lookY += (lookY * LOOK_Y - p.face.lookY) * ease;

    if (p.jump > 0 || p.fall > 0) {
      p.fall -= GRAVITY * dt;
      p.jump += p.fall * dt;
      if (p.jump <= 0) { p.jump = 0; p.fall = 0; p.squash = 1; }   // landing
    }
    p.squash *= Math.exp(-dt * 9);

    p.face.move(p.blink > 0 && p.blink <= BLINK, hovered === i ? 1.3 : 1, dt);
    p.group.rotation.y = hovered === i ? Math.sin(now / 110) * 0.04 : p.group.rotation.y * (1 - ease);
  };

  const place = () => pieces.forEach((p) => {
    p.group.position.y = p.rest + p.offset;
    if (p.face) {
      p.group.position.z = -p.y - p.jump;          // "up" for a standing set
      p.group.scale.set(1 + p.squash * 0.07, 1, 1 - p.squash * 0.1);
    }
    p.group.visible = p.opacity > 0;
    p.materials.forEach((m) => {
      if (m.transparent !== p.opacity < 1) { m.transparent = p.opacity < 1; m.needsUpdate = true; }
      m.opacity = p.opacity;
    });
  });

  place();
  box.append(canvas);
  fit();
  // Only run while the set is on screen. The first time it appears, the pieces drop in.
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) box.classList.add('is-ready');
    renderer.setAnimationLoop(entry.isIntersecting ? frame : null);
  }, { threshold: 0.15 }).observe(box);
}

// The eyes, lids, pupils and mouth are separate parts of each character model.
// On these parts x is left to right and z is top to bottom.
function makeFace(model, stencil) {
  const part = (name) => model.getObjectByName(name);
  const eyes = part('Eyes'), drawn = part('Pupils'), lids = part('Lids'), mouth = part('Mouth');
  if (!eyes || !drawn || !mouth) return null;
  const centre = (mesh) => {
    mesh.geometry.computeBoundingBox();
    return mesh.geometry.boundingBox.getCenter(new THREE.Vector3());
  };
  const lip = centre(mouth), eye = centre(eyes), lid = lids && centre(lids);
  // The left and right half of a part, as two boxes.
  const sides = (mesh) => {
    const at = mesh.geometry.attributes.position, split = centre(mesh).x;
    const boxes = [new THREE.Box3(), new THREE.Box3()], point = new THREE.Vector3();
    for (let i = 0; i < at.count; i++) boxes[at.getX(i) < split ? 0 : 1].expandByPoint(point.fromBufferAttribute(at, i));
    return boxes;
  };

  // The pupils in the models are trimmed to fit where they were drawn, so a moved one shows
  // flat edges. Whole ovals take their place, visible only inside this character's whites.
  Object.assign(eyes.material, { stencilWrite: true, stencilRef: stencil, stencilZPass: THREE.ReplaceStencilOp });
  eyes.renderOrder = 1;
  const ink = new THREE.MeshBasicMaterial({
    color: '#0d0d0d', stencilWrite: true, stencilRef: stencil, stencilFunc: THREE.EqualStencilFunc });
  const oval = new THREE.CircleGeometry(0.5, 40).rotateX(-Math.PI / 2);
  const pupils = new THREE.Group();
  const whites = sides(eyes);
  const balls = sides(drawn).map((box, i) => {
    const size = box.getSize(new THREE.Vector3());
    const wide = size.x, tall = Math.max(size.z, size.x);
    const middle = whites[i].getCenter(new THREE.Vector3());
    const ball = new THREE.Mesh(oval, ink);
    ball.scale.set(wide * PUPIL, 1, tall * PUPIL);
    ball.renderOrder = 2;
    ball.userData.home = { x: middle.x, z: (middle.z + box.max.z - tall / 2) / 2 };
    ball.position.set(middle.x, box.max.y, ball.userData.home.z);
    pupils.add(ball);
    return ball;
  });
  drawn.visible = false;
  model.add(pupils);

  // Shut eyes: two lines each, joined nearest the nose, apart at the outer end, curving upwards.
  const line = new THREE.MeshBasicMaterial({ color: '#0d0d0d' });
  const closed = new THREE.Group();
  const dot = new THREE.SphereGeometry(0.045, 12, 8);
  whites.forEach((white, side) => {
    const c = white.getCenter(new THREE.Vector3()), y = white.max.y;
    const w = (white.max.x - white.min.x) * 0.34, out = side ? 1 : -1;
    const tip = new THREE.Vector3(c.x - out * w, y, c.z);
    for (const up of [-1, 1]) {                    // z grows downwards
      const end = new THREE.Vector3(c.x + out * w, y, c.z + up * 0.17);
      const bend = new THREE.Vector3(c.x, y, c.z + up * 0.085 - 0.09);
      closed.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(end, bend, tip), 24, 0.045, 10), line));
      for (const point of [end, tip]) {            // rounded ends
        const cap = new THREE.Mesh(dot, line);
        cap.position.copy(point);
        closed.add(cap);
      }
    }
  });
  closed.visible = false;
  model.add(closed);

  let smile = 1;
  return {
    ink,
    line,
    lookX: 0,
    lookY: 0,
    // shut: whether the eyes are closed. grin: size of the mouth.
    move(shut, grin, dt) {
      // A character with lashes shuts its eyes by bringing them down; the others use the lines.
      closed.visible = shut && !lids;
      eyes.visible = pupils.visible = !shut;
      if (lids) lids.position.z = shut ? eye.z - lid.z : 0;
      balls.forEach((ball) => {
        ball.position.x = ball.userData.home.x + this.lookX;
        ball.position.z = ball.userData.home.z + this.lookY;
      });
      smile += (grin - smile) * (1 - Math.exp(-dt * 12));
      mouth.scale.set(smile, 1, smile);
      mouth.position.set(lip.x * (1 - smile), 0, lip.z * (1 - smile));
    },
  };
}

// Thin floor grid, one square per unit, fading out away from the pieces.
function makeGrid(set) {
  const points = [], colors = [], color = new THREE.Color('#9692aa');
  const far = (x, y) => Math.min(...set.pieces.map(([, px, py]) =>
    Math.hypot(Math.max(Math.abs(x - px) - 1.5, 0), Math.max(Math.abs(y - py) - 1.5, 0))));
  const add = (x, y) => { points.push(x, 0, -y); colors.push(color.r, color.g, color.b, Math.max(0, 1 - far(x, y) / 3.4) * 0.5); };
  const [, x0, y0] = set.pieces[0];
  for (let a = -12; a <= 12; a++) for (let b = -12; b < 12; b += 0.5) {
    const gx = x0 + 1.5 + a, gy = y0 + 1.5 + a;
    if (far(gx, b) < 4) { add(gx, b); add(gx, b + 0.5); }
    if (far(b, gy) < 4) { add(b, gy); add(b + 0.5, gy); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  return new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
}
