// The moving character. It bends my six pictures into each other with WebGL2,
// so she turns and changes smoothly instead of jumping between pictures.
//
// character-net.js holds a net of points on the "front" picture, and how far each
// point moves in the other pictures (for example, where my nose is when I look left).

import net from "./character-net.js";

const POSES = ["front", "left", "right", "work", "surprised", "hello"];

const VERTEX = `#version 300 es
precision highp float;
layout(location = 0) in vec2 point;                 // a point on the front picture
// How far it moves in the other five
layout(location = 1) in vec2 toLeft;
layout(location = 2) in vec2 toRight;
layout(location = 3) in vec2 toWork;
layout(location = 4) in vec2 toSurprised;
layout(location = 5) in vec2 toHello;
uniform float amount[6];                            // how much of each picture to show, adds up to 1
uniform float time, blink, hop, wave, raise[2];
uniform vec2 look;
uniform vec4 eyes[2];                               // middle of each eye, and its move in "work"
out vec2 spot[6];
out float mixing[6];

vec2 turn(vec2 p, vec2 centre, float angle) {
  p -= centre;
  float c = cos(angle), s = sin(angle);
  return centre + vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}

void main() {
  vec2 moves[5] = vec2[5](toLeft, toRight, toWork, toSurprised, toHello);
  vec2 move = vec2(0.0);
  spot[0] = point;
  mixing[0] = amount[0];
  for (int i = 0; i < 5; i++) {
    move += amount[i + 1] * moves[i];
    spot[i + 1] = point + moves[i];
    mixing[i + 1] = amount[i + 1];
  }

  // The arms are too different to bend, so they change over much faster than the face
  float sides = smoothstep(320.0, 380.0, point.y) * (1.0 - smoothstep(390.0, 450.0, point.x) + smoothstep(870.0, 930.0, point.x));
  float total = 0.0;
  for (int i = 0; i < 6; i++) total += pow(max(amount[i], 0.0), 5.0);
  for (int i = 0; i < 6; i++) mixing[i] = mix(mixing[i], pow(max(amount[i], 0.0), 5.0) / total, sides);

  // Blinking: for a moment, only the eyes use the "work" picture, where the lids are down
  for (int e = 0; e < 2; e++) {
    vec2 d = (point - eyes[e].xy) / vec2(62.0, 46.0);
    float b = blink * (1.0 - smoothstep(0.45, 1.0, length(d)));
    for (int i = 0; i < 6; i++) mixing[i] *= 1.0 - b;
    mixing[3] += b;
    move += b * (moves[2] - eyes[e].zw);
  }

  // The raised hands come up from below, then move around the elbow
  vec2 p = spot[5];
  float height = smoothstep(250.0, 320.0, p.y) * (1.0 - smoothstep(560.0, 820.0, p.y));
  float arm = height * (1.0 - smoothstep(330.0, 410.0, p.x));
  spot[5] = mix(p, turn(p, vec2(170.0, 900.0), wave), arm) - vec2(0.0, raise[1] * arm);
  p = spot[4];
  height = smoothstep(330.0, 400.0, p.y) * (1.0 - smoothstep(560.0, 820.0, p.y));
  float leftArm = height * (1.0 - smoothstep(300.0, 390.0, p.x));
  float rightArm = height * smoothstep(900.0, 960.0, p.x);
  p = mix(p, turn(p, vec2(215.0, 950.0), 0.025 * sin(time * 2.1)), leftArm);
  p = mix(p, turn(p, vec2(1040.0, 950.0), -0.025 * sin(time * 2.1 + 0.6)), rightArm);
  spot[4] = p - vec2(0.0, raise[0] * (leftArm + rightArm));

  vec2 at = point + move;

  // Never quite still: she breathes, and her head moves a little and leans to the cursor
  float head = (1.0 - smoothstep(400.0, 640.0, point.y)) * smoothstep(340.0, 420.0, point.x) * (1.0 - smoothstep(870.0, 950.0, point.x));
  float body = 1.0 - smoothstep(560.0, 815.0, point.y);
  float angle = 0.012 * sin(time * 0.8) + 0.03 * look.x;
  at = mix(at, turn(at, vec2(625.0, 590.0), angle), head);
  at += head * vec2(7.0 * look.x + 3.0 * sin(time * 0.53), 7.0 * look.y + 2.5 * sin(time * 1.1) - hop);
  at.y -= body * (4.0 + 4.0 * sin(time * 1.55));

  gl_Position = vec4(at.x / 627.0 - 1.0, 1.0 - at.y / 627.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 spot[6];
in float mixing[6];
uniform sampler2D pictures[6];
out vec4 colour;
void main() {
  colour = mixing[0] * texture(pictures[0], spot[0] / 1254.0)
         + mixing[1] * texture(pictures[1], spot[1] / 1254.0)
         + mixing[2] * texture(pictures[2], spot[2] / 1254.0)
         + mixing[3] * texture(pictures[3], spot[3] / 1254.0)
         + mixing[4] * texture(pictures[4], spot[4] / 1254.0)
         + mixing[5] * texture(pictures[5], spot[5] / 1254.0);
}`;

function makeProgram(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || "WebGL program failed");
  gl.useProgram(program);
  return program;
}

function sendNet(gl, net) {
  const count = net.columns * net.rows;
  const lists = [net.points, ...POSES.slice(1).map((pose) => net.moves[pose])];
  lists.forEach((list, place) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, 2, gl.FLOAT, false, 0, 0);
  });
  const triangles = [];
  for (let i = 0; i < count - net.columns; i++) {
    if ((i + 1) % net.columns === 0) continue;
    const below = i + net.columns;
    triangles.push(i, i + 1, below, i + 1, below + 1, below);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(triangles), gl.STATIC_DRAW);
  return triangles.length;
}

function sendPictures(gl, images) {
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  images.forEach((image, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  });
}

// A value that glides to its goal like something on a soft spring, and never jumps
function glide(start, speed) {
  return {
    now: start, goal: start, pace: 0,
    step(seconds) {
      this.pace += ((this.goal - this.now) * speed * speed - 2 * speed * this.pace) * seconds;
      this.now += this.pace * seconds;
      return this.now;
    },
  };
}

// images: the six <img> elements in the order of POSES
export function startCharacter(canvas, images) {
  const gl = canvas.getContext("webgl2", { premultipliedAlpha: true, antialias: true });
  if (!gl) throw new Error("WebGL2 is not available");
  const program = makeProgram(gl);
  const size = sendNet(gl, net);
  sendPictures(gl, images);
  const place = (name) => gl.getUniformLocation(program, name);
  gl.uniform1iv(place("pictures"), [0, 1, 2, 3, 4, 5]);
  gl.uniform4fv(place("eyes"), net.eyes.flat());
  const at = Object.fromEntries(["amount", "time", "blink", "hop", "wave", "raise", "look"].map((name) => [name, place(name)]));

  const amounts = POSES.map((pose) => glide(pose === "front" ? 1 : 0, 8));
  const lookX = glide(0, 5), lookY = glide(0, 5);
  let hop = 0, hopPace = 0, time = 0, last = 0, nextBlink = 2.5, frame = 0;

  function draw(now) {
    frame = requestAnimationFrame(draw);
    const passed = Math.min((now - last) / 1000, 0.05);
    last = now;
    time += passed;

    // Small equal steps keep the springs steady, also on slow computers
    for (let i = 0; i < 4; i++) {
      const seconds = passed / 4;
      [...amounts, lookX, lookY].forEach((value) => value.step(seconds));
      hopPace += (-hop * 160 - hopPace * 13) * seconds;
      hop += hopPace * seconds;
    }

    // Blink every few seconds, but not while she already looks down
    let blink = 0;
    if (time > nextBlink) {
      const part = (time - nextBlink) / 0.24;
      blink = part < 1 ? Math.sin(part * Math.PI) ** 0.7 * (1 - amounts[3].now) : 0;
      if (part >= 1) nextBlink = time + 2.2 + Math.random() * 3;
    }

    const box = canvas.clientWidth * Math.min(devicePixelRatio, 2);
    const pixels = Math.min(Math.round(box), 1600);
    if (canvas.width !== pixels) { canvas.width = canvas.height = pixels; gl.viewport(0, 0, pixels, pixels); }

    gl.uniform1fv(at.amount, amounts.map((value) => value.now));
    gl.uniform1f(at.time, time);
    gl.uniform1f(at.blink, blink);
    gl.uniform1f(at.hop, hop);
    gl.uniform1f(at.wave, 0.09 * Math.sin(time * 7.5) * amounts[5].now);
    gl.uniform1fv(at.raise, [4, 5].map((i) => 210 * (1 - amounts[i].now)));
    gl.uniform2f(at.look, lookX.now, lookY.now);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, size, gl.UNSIGNED_SHORT, 0);
  }

  // Rest when she is off the screen, to save battery
  new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    if (entry.isIntersecting) { last = performance.now(); frame = requestAnimationFrame(draw); }
  }).observe(canvas);

  return {
    // mix is for example { front: 0.4, left: 0.6 }
    show(mix) {
      if (mix.surprised && !amounts[4].goal) hopPace = 260;      // a small hop
      POSES.forEach((pose, i) => { amounts[i].goal = mix[pose] || 0; });
    },
    // -1 is the left or top edge of the window, 1 is the right or bottom edge
    look(x, y) { lookX.goal = x; lookY.goal = y; },
  };
}
