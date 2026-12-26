// The 3D cartoon of Salima in the intro. It is drawn with WebGL, using the Three.js library.
// Everything is made from code: there is no 3D model file to download.
// main.js only loads this file if the visitor allows movement.
import * as THREE from "../vendor/three/three.min.js";

const SKIN = "#cf8a58", LIP = "#b04a48", BLUSH = "#cf6f4c", SHADE = "#96552f";
const HIJAB = "#dcc0a4", BLAZER = "#64121f", TOP = "#ece2cf", DARK = "#1d100c";

// ---------- Small maths helpers ----------
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (n, low = 0, high = 1) => Math.max(low, Math.min(high, n));
const smooth = (low, high, n) => { const t = clamp((n - low) / (high - low)); return t * t * (3 - 2 * t); };
// A soft round bump at (cx, cy). It is used to shape the nose, cheeks and lips.
const bump = (x, y, cx, cy, w, h) => Math.exp(-(((x - cx) / w) ** 2) - ((y - cy) / h) ** 2);
// Reads a value from a list of [position, value] pairs, smoothly.
function along(pairs, n) {
  for (let i = 1; i < pairs.length; i++) {
    if (n <= pairs[i][0]) return mix(pairs[i - 1][1], pairs[i][1], smooth(pairs[i - 1][0], pairs[i][0], n));
  }
  return pairs[pairs.length - 1][1];
}

// Builds a surface from a grid of points. point(u, v) returns [x, y, z], with u and v from 0 to 1.
// flip turns the surface around, so that its outside faces the visitor.
function makeSurface(columns, rows, point, { colourAt, flip = false } = {}) {
  const positions = [], colours = [], faces = [], colour = new THREE.Color();
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= columns; c++) {
      const p = point(c / columns, r / rows);
      positions.push(...p);
      if (colourAt) { colourAt(colour, p); colours.push(colour.r, colour.g, colour.b); }
      if (r < rows && c < columns) {
        const i = r * (columns + 1) + c;
        const [a, b, d, e] = flip ? [i + 1, i + columns + 2, i, i + columns + 1] : [i, i + columns + 1, i + 1, i + columns + 2];
        faces.push(a, b, d, d, b, e);
      }
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  if (colourAt) shape.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  shape.setIndex(faces);
  shape.computeVertexNormals();
  return shape;
}

// ---------- The face: a ball that is pushed and pulled into shape ----------
const EYE = { x: 0.218, y: 0.03, r: 0.162 };
const MOUTH_Y = -0.352;

function facePoint(a, tilt, smile) {
  let x = Math.sin(tilt) * Math.sin(a), y = Math.sin(tilt) * Math.cos(a), z = Math.cos(tilt);
  const low = Math.max(0, -y);
  x *= 0.565 * (1 - 0.27 * low ** 1.7);          // narrower towards the chin
  y *= y > 0 ? 0.68 : 0.67;
  z *= 0.6 * (1 - 0.06 * low);
  if (z > 0) {
    const s = Math.abs(x);
    let push = 0;
    push -= 0.05 * bump(s, y, EYE.x, EYE.y, 0.17, 0.13);                // eye sockets
    push += 0.016 * bump(s, y, 0.2, 0.25, 0.17, 0.05);                 // brows
    push += 0.045 * bump(x, y, 0, -0.02, 0.05, 0.14);                      // nose bridge
    push += 0.1 * bump(x, y, 0, -0.15, 0.066, 0.058);                  // nose tip
    push += 0.04 * bump(s, y, 0.062, -0.168, 0.036, 0.034);             // nostrils
    push += (0.03 + smile * 0.03) * bump(s, y, 0.29, -0.13 + smile * 0.02, 0.15, 0.13); // cheeks
    push += 0.03 * bump(x, y, 0, MOUTH_Y, 0.17, 0.1);                   // around the mouth
    const line = mouthLine(x, smile);
    const w = clamp(1 - (s / mouthWidth(smile)) ** 2.4);
    push += 0.026 * w * bump(0, y, 0, line + 0.02, 1, 0.024);           // upper lip
    push += 0.034 * w * bump(0, y, 0, line - 0.03, 1, 0.032);           // lower lip
    push -= 0.012 * w * bump(0, y, 0, line, 1, 0.009);                  // line between the lips
    push += 0.03 * bump(x, y, 0, -0.54, 0.12, 0.08);                    // chin
    z += push;
  }
  return [x, y, z];
}
const mouthWidth = (smile) => 0.145 + smile * 0.045;
const mouthLine = (x, smile) => MOUTH_Y + (1.15 + smile * 1.35) * x * x - smile * 0.02;

function faceColour(colour, [x, y, z], smile) {
  const s = Math.abs(x), extra = new THREE.Color();
  colour.set(SKIN);
  if (z < 0) return;
  colour.lerp(extra.set(BLUSH), 0.5 * bump(s, y, 0.31, -0.14, 0.12, 0.1) + 0.3 * bump(x, y, 0, -0.14, 0.07, 0.05));
  colour.lerp(extra.set(SHADE), 0.45 * bump(s, y, EYE.x, EYE.y + 0.03, 0.17, 0.1));
  colour.lerp(extra.set(SHADE), 0.75 * bump(s, y, 0.033, -0.203, 0.018, 0.01));
  const line = mouthLine(x, smile);
  const w = Math.sqrt(clamp(1 - (s / mouthWidth(smile)) ** 2));
  const top = line + w * (0.04 - 0.01 * bump(x, 0, 0, 0, 0.022, 1)), bottom = line - w * 0.058;
  const lips = smooth(top + 0.006, top - 0.006, y) * smooth(bottom - 0.007, bottom + 0.007, y) * smooth(0, 0.25, w);
  colour.lerp(extra.set(LIP), lips);
  colour.lerp(extra.set("#4a1512"), 0.85 * lips * bump(0, y, 0, line, 1, 0.007));
}

export function startCharacter(canvas, onReady) {
  // ---------- 1. Renderer, scene, camera and lights ----------
  const renderer = new THREE.WebGLRenderer({
    canvas, alpha: true, antialias: true,
    failIfMajorPerformanceCaveat: true,   // no graphics chip: keep the still picture
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(22, 1, 0.1, 50);
  camera.position.set(0, -0.45, 9);
  camera.lookAt(0, -0.72, 0);

  scene.add(new THREE.HemisphereLight(0xfff1e4, 0x2a1a18, 1.15));
  const addLight = (colour, power, x, y, z) => {
    const light = new THREE.DirectionalLight(colour, power);
    light.position.set(x, y, z);
    scene.add(light);
    return light;
  };
  const key = addLight(0xfff0dd, 2.6, -2, 2.2, 6);   // main light, front left
  const edge = addLight(0xff5a1f, 7, 4, 1.5, -4);           // orange edge light, behind right
  const back = addLight(0xffffff, 5, -4, 2, -6);                 // white edge light, behind left
  for (const light of [key, edge, back]) {
    light.castShadow = true;
    light.shadow.mapSize.set(light === key ? 2048 : 512, light === key ? 2048 : 512);
    Object.assign(light.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2.6, near: 1, far: 14 });
    light.shadow.bias = -0.0006;
    light.shadow.normalBias = 0.02;
    light.shadow.radius = 5;
  }

  const cloth = (colour, roughness = 0.85) => new THREE.MeshPhysicalMaterial({ color: colour, roughness, side: THREE.DoubleSide, sheen: 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color(colour) });
  const add = (parent, shape, material) => {
    const mesh = new THREE.Mesh(shape, material);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const person = new THREE.Group();
  const body = new THREE.Group();
  const head = new THREE.Group();
  scene.add(person);
  person.add(body, head);

  // ---------- 2. Head: one normal shape and one smiling shape ----------
  const faceSurface = (smile) => makeSurface(150, 150,
    (u, v) => facePoint(u * Math.PI * 2, 0.0001 + Math.PI * v ** 1.35, smile),
    { colourAt: (colour, p) => faceColour(colour, p, smile), flip: true });
  const faceShape = faceSurface(0), smiling = faceSurface(1);
  faceShape.morphAttributes.position = [smiling.attributes.position];
  faceShape.morphAttributes.normal = [smiling.attributes.normal];
  faceShape.morphAttributes.color = [smiling.attributes.color];
  const skin = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.52, sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color("#ff9a66") });
  const face = add(head, faceShape, skin);

  // ---------- 3. Eyes, eyelids, lashes and eyebrows ----------
  function irisPicture() {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = "#f4eee8"; g.fillRect(0, 0, 512, 256);
    const shade = g.createLinearGradient(0, 0, 0, 52);
    shade.addColorStop(0, "#0b0504"); shade.addColorStop(0.42, "#0b0504"); shade.addColorStop(0.46, "#5a2f18");
    shade.addColorStop(0.8, "#3a1c0e"); shade.addColorStop(0.95, "#120806"); shade.addColorStop(1, "#f4eee8");
    g.fillStyle = shade; g.fillRect(0, 0, 512, 52);
    const picture = new THREE.CanvasTexture(c);
    picture.colorSpace = THREE.SRGBColorSpace;
    return picture;
  }
  const eyeMaterial = new THREE.MeshPhysicalMaterial({ map: irisPicture(), roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05 });
  const lidMaterial = new THREE.MeshPhysicalMaterial({ color: "#bd7848", roughness: 0.6, side: THREE.DoubleSide });
  const lowerLidMaterial = new THREE.MeshPhysicalMaterial({ color: "#dd9c6a", roughness: 0.6, side: THREE.DoubleSide });
  const hair = new THREE.MeshStandardMaterial({ color: DARK, roughness: 0.75 });
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff });

  // A soft tube through some points. size(t) gives its thickness from start to end.
  function makeTube(points, size, flat = 1, steps = 40) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    const up = new THREE.Vector3(0, 1, 0), out = new THREE.Vector3(0, 0, 1);
    return makeSurface(14, steps, (u, v) => {
      const p = curve.getPoint(v), a = u * Math.PI * 2, r = size(v);
      const way = curve.getTangent(v), side = out.clone().cross(way).normalize();
      if (!side.lengthSq()) side.copy(up);
      const front = way.clone().cross(side).normalize();
      return [p.x + side.x * Math.cos(a) * r + front.x * Math.sin(a) * r * flat, p.y + side.y * Math.cos(a) * r + front.y * Math.sin(a) * r * flat, p.z + side.z * Math.cos(a) * r + front.z * Math.sin(a) * r * flat];
    }, { flip: true });
  }

  const eyes = [-1, 1].map((side) => {
    const socket = new THREE.Group();
    socket.position.set(side * EYE.x, EYE.y, 0.398);
    socket.rotation.set(0, side * 0.2, side * 0.07);
    head.add(socket);

    const ball = new THREE.Group();                 // turns to follow the cursor
    const eyeball = add(ball, new THREE.SphereGeometry(EYE.r, 48, 32), eyeMaterial);
    eyeball.rotation.x = Math.PI / 2;
    socket.add(ball);
    const shine = add(socket, new THREE.SphereGeometry(0.018, 12, 12), white);
    shine.position.set(-0.042, 0.052, 0.147);
    shine.castShadow = false;

    // Each eyelid is half a ball. Turning it opens and closes the eye.
    const half = new THREE.SphereGeometry(EYE.r * 1.055, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2);
    const upper = new THREE.Group(), lower = new THREE.Group();
    add(upper, half, lidMaterial);
    add(lower, half, lowerLidMaterial).rotation.x = Math.PI;
    socket.add(upper, lower);
    const rim = (from, to, r) => Array.from({ length: 15 }, (_, i) => {
      const a = mix(from, to, i / 14);
      return [Math.sin(a) * r, 0, Math.cos(a) * r];
    });
    const lashes = add(upper, makeTube(rim(-1.42 * side, 1.5 * side, EYE.r * 1.07), (t) => 0.005 + 0.01 * smooth(0, 0.75, t) * smooth(1.04, 0.86, t)), hair);
    lashes.castShadow = false;
    return { ball, upper, lower };
  });

  const brows = [-1, 1].map((side) => {
    const points = [[0.085, 0.235], [0.16, 0.262], [0.24, 0.272], [0.32, 0.255], [0.4, 0.2]].map(([x, y]) => {
      const z = 0.6 * Math.sqrt(Math.max(0.05, 1 - (x / 0.565) ** 2 - (y / 0.68) ** 2)) + 0.022;
      return [side * x, y, z];
    });
    const brow = add(head, makeTube(points, (t) => 0.006 + 0.021 * smooth(0, 0.18, t) * smooth(1.05, 0.35, t), 0.5), hair);
    brow.castShadow = false;
    return brow;
  });

  // ---------- 4. Hijab ----------
  const hijab = cloth(HIJAB, 0.9);
  // The opening around the face: pointed at the top, round at the chin
  function opening(a) {
    const x = Math.sin(a), y = Math.cos(a), px = x - 0.1 * Math.max(0, y);
    return y > 0
      ? 1 / ((Math.abs(px) / 0.475) ** 1.45 + (y / 0.5) ** 1.45) ** (1 / 1.45)
      : 1 / ((Math.abs(x) / 0.475) ** 2.15 + (-y / 0.615) ** 2.15) ** (1 / 2.15);
  }
  const fold = (n) => Math.abs(Math.sin(n)) ** 0.7;
  add(head, makeSurface(220, 90, (u, v) => {
    const a = u * Math.PI * 2, r = opening(a), x = Math.sin(a) * r, y = Math.cos(a) * r;
    const z = 0.6 * Math.sqrt(Math.max(0.02, 1 - (x / 0.585) ** 2 - (y / 0.7) ** 2));
    const start = Math.atan2(r, z);
    const t = clamp((v - 0.07) / 0.93), tilt = mix(start, Math.PI, t);
    const X = Math.sin(tilt) * Math.sin(a), Y = Math.sin(tilt) * Math.cos(a), Z = Math.cos(tilt);
    const wave = 0.6 + 0.4 * Math.sin(a * 2 + 1.1) + 0.25 * Math.sin(a * 5);
    let size = 1 + 0.065 * wave * (fold(t * 9 + 1.5 * Math.sin(a + 0.7)) - 0.6) * smooth(0, 0.08, t) * smooth(1, 0.5, t);
    size += 0.025 * smooth(0.1, 0, t);                                   // a soft rolled edge
    size *= mix(0.9, 1, smooth(0, 0.3, t)) * mix(0.9, 1, smooth(0, 0.07, v));                             // tuck the edge in
    return [X * 0.685 * size, Y * (Y > 0 ? 0.8 : 0.78) * size + 0.02, Z * 0.7 * size - 0.005];
  }, { flip: true }), hijab);

  // The part that wraps around the neck and falls on the shoulders
  add(body, makeSurface(200, 90, (u, v) => {
    const a = u * Math.PI * 2, x = Math.sin(a), z = Math.cos(a);
    const lean = 0.5 * x - 0.15 * z;
    const spread = along([[0, 0.36], [0.2, 0.52], [0.5, 0.6], [0.8, 0.79 - 0.13 * x], [1, 0.84 - 0.2 * x]], v);
    const deep = along([[0, 0.36], [0.2, 0.52], [0.5, 0.58], [1, 0.64]], v);
    const y = along([[0, -0.58], [0.2, -0.68], [0.5, -0.84], [0.8, -0.97], [1, -1.07]], v) + 0.1 * x * v - 0.05 * z;
    const folds = 0.05 * (fold(v * 9.5 + lean * 2.2 + 0.4 * Math.sin(a * 3)) - 0.5) * smooth(0, 0.15, v) * smooth(1.02, 0.85, v);
    const tuck = smooth(1, 0.94, v) * 0.05 - 0.05;
    return [x * (spread + folds + tuck), y + folds * 0.4, z * (deep + folds + tuck) - 0.02];
  }), hijab);

  // ---------- 5. Ivory top and maroon blazer ----------
  const chestX = [[-3.4, 1], [-2.4, 1], [-1.7, 1.06], [-1.36, 1.08], [-1.16, 0.98], [-1.0, 0.72], [-0.86, 0.4]];
  const chestZ = [[-3.4, 0.62], [-2.2, 0.66], [-1.6, 0.62], [-1.2, 0.5], [-0.98, 0.42], [-0.86, 0.34]];
  // A point on the chest. a = 0 is the front, y is the height, lift moves it off the surface.
  const chest = (a, y, lift = 0) => [Math.sin(a) * (along(chestX, y) + lift), y, Math.cos(a) * (along(chestZ, y) + lift)];
  const vNeck = (y) => 0.5 * smooth(-2.55, -1.0, y);     // how wide the blazer is open
  add(body, makeSurface(80, 40, (u, v) => chest((u - 0.5) * 2.2, mix(-0.86, -3.3, v), -0.035)), cloth(TOP, 0.9));
  const blazer = cloth(BLAZER, 0.78);
  add(body, makeSurface(140, 70, (u, v) => {
    const y = mix(-0.88, -3.3, v), gap = vNeck(y);
    return chest(mix(gap, Math.PI * 2 - gap, u), y, 0.012);
  }), blazer);

  for (const side of [-1, 1]) {
    // Collar piece, then lapel. Each is a strip that follows the edge of the opening.
    const strip = (from, to, width) => makeSurface(16, 60, (u, v) => {
      const y = mix(from, to, v), w = width(v);
      const roll = Math.sin(clamp(u) * Math.PI) * 0.02 + 0.045 - 0.028 * smooth(0.75, 1, u);
      const [x, yy, z] = chest(vNeck(y) - 0.035 + u * w, y + u * 0.1 * smooth(0.25, 0, v), roll);
      return [side * x, yy, z];
    }, { flip: side < 0 });
    add(body, strip(-0.98, -1.39, (v) => mix(0.5, 0.3, v)), blazer);
    add(body, strip(-1.39, -2.52, (v) => mix(0.52, 0.05, v ** 0.85)), blazer);
    // Sleeve
    add(body, makeTube([[side * 0.72, -1.27, -0.04], [side * 0.96, -1.39, -0.02], [side * 1.08, -1.75, 0], [side * 1.14, -2.3, 0.06], [side * 1.12, -3.2, 0.12]], (t) => along([[0, 0.1], [0.13, 0.262], [0.4, 0.26], [1, 0.24]], t), 1.15, 60), blazer);
  }

  // ---------- 6. Follow the cursor ----------
  const target = { x: 0, y: 0 };   // where she wants to look, from -1 to 1
  const eye = { x: 0, y: 0 };      // the eyes move first
  const turn = { x: 0, y: 0 };     // the head follows a little later
  let lastMove = -10, nextBlink = 2, blinkStart = -1, happy = 0, near = 0, nod = 0, time = 0;

  addEventListener("pointermove", (event) => {
    const box = canvas.getBoundingClientRect();
    const x = event.clientX - (box.left + box.width / 2), y = event.clientY - (box.top + box.height * 0.3);
    target.x = clamp(x / (innerWidth * 0.45), -1, 1);
    target.y = clamp(y / (innerHeight * 0.5), -1, 1);
    near = Math.hypot(x, y) < box.width * 0.24 || event.target.closest?.("a, button") ? 1 : 0;   // she smiles
    lastMove = time;
  }, { passive: true });
  canvas.addEventListener("pointerdown", () => { nod = 1; });

  // ---------- 7. Draw every frame ----------
  function pose(dt) {
    if (time - lastMove > 4) {                                  // nobody is moving: look around
      near = 0;
      if (Math.random() < dt * 0.4) { target.x = Math.random() * 1.2 - 0.6; target.y = Math.random() * 0.5 - 0.25; }
    }
    const ease = (speed) => 1 - Math.exp(-dt * speed);          // smooth at any frame rate
    eye.x += (target.x - eye.x) * ease(12);  eye.y += (target.y - eye.y) * ease(12);
    turn.x += (target.x - turn.x) * ease(4.5);  turn.y += (target.y - turn.y) * ease(4.5);
    nod = Math.max(0, Math.min(1, nod - dt * 0.8));
    happy += (Math.max(near, nod > 0 ? 1 : 0) - happy) * ease(5);

    const nodding = Math.sin((1 - nod) * Math.PI * 4) * nod * 0.12;
    head.rotation.set(turn.y * 0.2 + nodding, turn.x * 0.42, -turn.x * 0.05);
    body.rotation.y = turn.x * 0.1;
    body.scale.z = 1 + Math.sin(time * 1.7) * 0.012;            // breathing
    person.position.y = Math.sin(time * 1.7) * 0.006;
    face.morphTargetInfluences[0] = 0.25 + happy * 0.75;
    brows.forEach((brow) => { brow.position.y = happy * 0.02 - turn.y * 0.012; });

    if (time > nextBlink) { blinkStart = time; nextBlink = time + 2.2 + Math.random() * 3.5; }
    const b = (time - blinkStart) / 0.18;
    const closed = blinkStart > 0 && b > 0 && b < 1 ? Math.sin(b * Math.PI) : 0;
    eyes.forEach(({ ball, upper, lower }) => {
      ball.rotation.set(clamp(eye.y, -0.8, 0.8) * 0.3, eye.x * 0.42, 0);
      upper.rotation.x = mix(-0.66 + eye.y * 0.2 + happy * 0.06, 0.32, closed);
      lower.rotation.x = 0.46 - happy * 0.16 - closed * 0.1;
    });
  }

  function resize() {
    const size = canvas.clientWidth;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(size, size, false);
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  let visible = true, before = performance.now();
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(canvas);
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.05, Math.max(0, (now - before) / 1000)); // seconds since the last frame
    before = now;
    if (!visible) return;                                          // save battery off screen
    time += dt;
    pose(dt);
    renderer.render(scene, camera);
    if (onReady) { onReady(); onReady = null; }
  });
}
