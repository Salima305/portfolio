// The 3D owl in the intro. It is drawn with WebGL, using the Three.js library.
// main.js only loads this file if the visitor allows movement.
import * as THREE from "../vendor/three/three.min.js";

const ORANGE = 0xff6a1a;

export function startOwl(canvas, onReady) {
  // ---------- 1. Renderer, scene and camera ----------
  const renderer = new THREE.WebGLRenderer({
    canvas, alpha: true, antialias: true,
    failIfMajorPerformanceCaveat: true,   // no graphics chip: keep the still picture
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(22, 1, 0.1, 50);
  camera.position.set(0, 1.35, 8.6);
  camera.lookAt(0, 1.27, 0);

  // ---------- 2. Lights ----------
  scene.add(new THREE.HemisphereLight(0xdfe6e8, 0x0a0a0a, 0.7));
  const addLight = (colour, power, x, y, z) => {
    const light = new THREE.DirectionalLight(colour, power);
    light.position.set(x, y, z);
    scene.add(light);
  };
  addLight(0xffffff, 1.5, -3, 5, 5);  // main light, front left
  addLight(0xffffff, 9, 5, 2.5, -3);     // white edge light, behind right
  addLight(0xffffff, 9, -5, 2, -3);   // white edge light, behind left

  // ---------- 3. Feathers ----------
  // One feather shape is copied hundreds of times (InstancedMesh), which is fast.
  const featherShape = new THREE.SphereGeometry(1, 10, 8);
  const featherMaterial = new THREE.MeshStandardMaterial({ roughness: 0.55 });

  function makeFeathers(list) {
    const mesh = new THREE.InstancedMesh(featherShape, featherMaterial, list.length);
    const dummy = new THREE.Object3D();
    const basis = new THREE.Matrix4();
    const colour = new THREE.Color();
    list.forEach((f, i) => {
      // z points away from the body, y points along the feather
      const z = f.out.clone().normalize();
      const x = new THREE.Vector3().crossVectors(f.along, z).normalize();
      const y = new THREE.Vector3().crossVectors(z, x);
      dummy.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, z));
      dummy.position.copy(f.at);
      dummy.scale.set(f.width, f.length, 0.035);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, colour.set(f.colour).offsetHSL(0, 0, (Math.random() - 0.5) * 0.05));
    });
    return mesh;
  }

  // Covers an egg shape with rows of overlapping feathers.
  function coverEgg({ rx, ry, rz, rows, width, length, colourAt, skip = () => false }) {
    const list = [];
    for (let row = 0; row < rows; row++) {
      const v = -Math.PI / 2 + 0.12 + (row / (rows - 1)) * (Math.PI - 0.2);
      const count = Math.max(5, Math.round((Math.cos(v) * Math.max(rx, rz) * 6.28) / (width * 1.25)));
      for (let i = 0; i < count; i++) {
        const a = ((i + (row % 2) / 2) / count) * Math.PI * 2;
        const p = new THREE.Vector3(Math.sin(a) * Math.cos(v) * rx, Math.sin(v) * ry, Math.cos(a) * Math.cos(v) * rz);
        if (skip(p)) continue;
        const out = new THREE.Vector3(p.x / rx ** 2, p.y / ry ** 2 + 0.32, p.z / rz ** 2).normalize();
        list.push({ at: p, out, along: new THREE.Vector3(0, 1, 0), width, length, colour: colourAt(p, row, i) });
      }
    }
    return makeFeathers(list);
  }

  const DARK = ["#1b1e20", "#25292b", "#141617"];
  const CHEST = ["#34393b", "#2b3032"];
  const feather = (row, i) => DARK[(row + i) % 3];

  // ---------- 4. Body, wings and feet ----------
  const owl = new THREE.Group();
  scene.add(owl);
  const dark = new THREE.MeshStandardMaterial({ color: 0x0b0c0d, roughness: 1 });
  const orange = new THREE.MeshStandardMaterial({ color: ORANGE, roughness: 0.55 });

  const body = new THREE.Group();
  body.position.y = 0.84;
  owl.add(body);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.98, 32, 24), dark);
  core.scale.set(0.74, 0.84, 0.66);
  body.add(core);
  body.add(coverEgg({
    rx: 0.76, ry: 0.86, rz: 0.68, rows: 17, width: 0.095, length: 0.16,
    colourAt: (p, row, i) => {
      const chest = p.z > 0.2 && Math.abs(p.x) < 0.5 && p.y > -0.72;
      return chest ? ((row * 2 + i) % 3 === 0 ? "#17191b" : CHEST[i % 2]) : feather(row, i);
    },
  }));

  const wings = [-1, 1].map((side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.66, 0.4, 0.02);
    const wing = coverEgg({ rx: 0.15, ry: 0.6, rz: 0.5, rows: 12, width: 0.11, length: 0.2, skip: (p) => Math.abs(p.y) > 0.56, colourAt: (p, row, i) => feather(row, i + 1) });
    wing.position.set(side * 0.05, -0.42, 0);
    pivot.add(wing);
    body.add(pivot);
    return pivot;
  });

  for (const side of [-1, 1]) {
    for (const toe of [-1, 0, 1]) {
      const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.15, 6, 12), orange);
      mesh.position.set(side * 0.3 + toe * 0.12, 0.0, 0.52);
      mesh.rotation.set(0.35, 0, toe * 0.18);
      owl.add(mesh);
    }
  }

  // ---------- 5. Head ----------
  const head = new THREE.Group();
  head.position.y = 1.78;
  owl.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), dark);
  skull.scale.set(0.76, 0.6, 0.6);
  head.add(skull);

  const EYE_X = 0.31, EYE_Y = 0.02, EYE_Z = 0.5, EYE_R = 0.25;
  const nearEye = (p) => p.z > 0 && Math.hypot(Math.abs(p.x) - EYE_X, p.y - EYE_Y) < 0.33;
  head.add(coverEgg({ rx: 0.79, ry: 0.63, rz: 0.62, rows: 14, width: 0.09, length: 0.15, skip: nearEye, colourAt: (p, row, i) => feather(row, i) }));

  // Rings of pale feathers around the eyes, then brows and ear tufts
  const face = [];
  for (const side of [-1, 1]) {
    [[0.35, "#3c4245", 0.1], [0.28, "#596064", 0.1]].forEach(([radius, colour, length], ring) => {
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        const along = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
        const at = new THREE.Vector3(side * EYE_X + along.x * radius, EYE_Y + along.y * radius, 0.55 + ring * 0.045 - Math.max(0, along.x * side) * 0.13);
        face.push({ at, along, out: new THREE.Vector3(side * 0.25, 0, 1), width: 0.05, length, colour });
      }
    });
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      face.push({
        at: new THREE.Vector3(side * (0.07 + t * 0.5), 0.17 + t * 0.42, 0.66 - t * 0.3),
        along: new THREE.Vector3(side * 0.75, 0.75, -0.2), out: new THREE.Vector3(0, 0.35, 1),
        width: 0.055 + t * 0.03, length: 0.15 + t * 0.1, colour: t < 0.6 ? "#d9ddd8" : "#25292b",
      });
    }
  }
  head.add(makeFeathers(face));

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.26, 20), orange);
  beak.position.set(0, -0.13, 0.7);
  beak.rotation.x = Math.PI - 0.35;
  head.add(beak);

  // ---------- 6. Eyes ----------
  // The iris is a small picture drawn in code and wrapped around a ball.
  function irisTexture() {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = "#120c04"; g.fillRect(0, 0, 512, 256);
    const shade = g.createLinearGradient(0, 0, 0, 110);
    shade.addColorStop(0, "#ffb15c"); shade.addColorStop(0.55, "#ff6a1a"); shade.addColorStop(1, "#c93400");
    g.fillStyle = shade; g.fillRect(0, 0, 512, 106);
    for (let x = 0; x < 512; x += 3) {
      g.fillStyle = `rgba(110,52,4,${Math.random() * 0.22})`;
      g.fillRect(x, 40 + Math.random() * 25, 1.5, 66);
    }
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }
  const irisMaterial = new THREE.MeshPhysicalMaterial({ map: irisTexture(), emissive: 0xffffff, emissiveMap: irisTexture(), emissiveIntensity: 0.75, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 });
  const black = new THREE.MeshBasicMaterial({ color: 0x050607 });
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const lidMaterial = new THREE.MeshStandardMaterial({ color: 0x23272a, roughness: 0.9 });

  const eyes = [-1, 1].map((side) => {
    const socket = new THREE.Group();
    socket.position.set(side * EYE_X, EYE_Y, EYE_Z);
    head.add(socket);

    const ball = new THREE.Group();           // turns to follow the cursor
    const iris = new THREE.Mesh(new THREE.SphereGeometry(EYE_R, 40, 28), irisMaterial);
    iris.rotation.x = Math.PI / 2;            // brings the iris to the front
    ball.add(iris);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(EYE_R * 1.012, 32, 12, 0, Math.PI * 2, 0, 0.5), black);
    pupil.rotation.x = Math.PI / 2;
    ball.add(pupil);
    socket.add(ball);

    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 12), white);
    shine.position.set(-0.075, 0.095, 0.228);
    socket.add(shine);

    const lid = new THREE.Mesh(new THREE.SphereGeometry(EYE_R * 1.09, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), lidMaterial);
    socket.add(lid);
    return { ball, pupil, lid };
  });

  // ---------- 7. Follow the cursor ----------
  const target = { x: 0, y: 0 };   // where the owl wants to look, from -1 to 1
  const look = { x: 0, y: 0 };     // where it is looking now
  let lastMove = -10, nextBlink = 2.5, blinkStart = -1, surprise = 0, time = 0;

  addEventListener("pointermove", (event) => {
    const box = canvas.getBoundingClientRect();
    const clamp = (n) => Math.max(-1, Math.min(1, n));
    target.x = clamp((event.clientX - (box.left + box.width / 2)) / (innerWidth * 0.45));
    target.y = clamp((event.clientY - (box.top + box.height * 0.36)) / (innerHeight * 0.45));
    lastMove = time;
  }, { passive: true });
  canvas.addEventListener("pointerdown", () => { surprise = 1; });

  // ---------- 8. Draw every frame ----------
  function pose(dt) {
    if (time - lastMove > 4 && Math.random() < dt * 0.5) {   // nobody is moving: look around
      target.x = Math.random() * 1.6 - 0.8;
      target.y = Math.random() * 0.8 - 0.4;
    }
    const ease = 1 - Math.exp(-dt * 7);                       // smooth at any frame rate
    look.x += (target.x - look.x) * ease;
    look.y += (target.y - look.y) * ease;
    surprise = Math.max(0, Math.min(1, surprise - dt * 1.1));
    const jump = Math.sin(Math.min(1, (1 - surprise) * 2.2) * Math.PI) * (surprise > 0 ? 1 : 0);

    head.rotation.set(look.y * 0.32, look.x * 0.75, -look.x * 0.1);
    body.rotation.y = look.x * 0.12;
    body.scale.y = 1 + Math.sin(time * 1.8) * 0.008;          // breathing
    owl.position.y = jump * 0.12;
    wings.forEach((wing, i) => { wing.rotation.z = (i ? 1 : -1) * (jump * 0.9 - 0.13); });

    if (time > nextBlink) { blinkStart = time; nextBlink = time + 2.5 + Math.random() * 4; }
    const b = (time - blinkStart) / 0.2;
    const closed = b > 0 && b < 1 && blinkStart > 0 ? Math.sin(b * Math.PI) : 0;
    eyes.forEach(({ ball, pupil, lid }) => {
      ball.rotation.set(look.y * 0.34, look.x * 0.38, 0);
      pupil.scale.set(1 + surprise * 0.45, 1, 1 + surprise * 0.45);
      lid.rotation.x = -0.62 - surprise * 0.3 + closed * 2.1;  // eyelid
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
    if (!visible) return;                                      // save battery off screen
    time += dt;
    pose(dt);
    renderer.render(scene, camera);
    if (onReady) { onReady(); onReady = null; }
  });
}
