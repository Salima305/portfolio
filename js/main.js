// Small scripts for the page. The page still works if this file does not load.
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- 1. Phone menu: close it after a tap ----------
const menu = document.querySelector("#menu");
menu.addEventListener("click", (event) => {
  if (event.target.closest("a") && menu.classList.contains("show")) {
    bootstrap.Collapse.getOrCreateInstance(menu).hide();
  }
});

// ---------- 2. Highlight the section on screen in the menu ----------
const navbar = document.querySelector(".navbar");
const links = [...document.querySelectorAll(".navbar-nav .nav-link")];
const sections = links.map((link) => document.querySelector(link.hash));

function markSection() {
  navbar.classList.toggle("scrolled", scrollY > 10);
  const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
  let current = -1;
  sections.forEach((section, i) => {
    if (section.getBoundingClientRect().top < innerHeight * 0.4) current = i;
  });
  if (atEnd) current = sections.length - 1;
  links.forEach((link, i) => {
    link.classList.toggle("active", i === current);
    if (i === current) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  });
}

let waiting = false;
function onScroll() {
  if (waiting) return;          // run at most once per frame
  waiting = true;
  requestAnimationFrame(() => { markSection(); waiting = false; });
}
addEventListener("scroll", onScroll, { passive: true });
addEventListener("resize", onScroll);
onScroll();

// ---------- 3. Fade sections in once ----------
if (!calm && "IntersectionObserver" in window) {
  const watcher = new IntersectionObserver((entries) => {
    entries.filter((entry) => entry.isIntersecting).forEach((entry) => {
      entry.target.classList.remove("waiting");
      watcher.unobserve(entry.target);
    });
  }, { threshold: 0.12 });
  document.querySelectorAll(".work, .reveal").forEach((item) => {
    if (item.getBoundingClientRect().top > innerHeight) item.classList.add("waiting");
    watcher.observe(item);
  });
}

// ---------- 4. Tilt a project card towards the cursor ----------
if (!calm && matchMedia("(hover: hover)").matches) {
  document.querySelectorAll(".work").forEach((card) => {
    let box;
    card.addEventListener("pointerenter", () => { box = card.getBoundingClientRect(); });
    card.addEventListener("pointermove", (event) => {
      if (!box) return;
      const x = (event.clientX - box.left) / box.width - 0.5;   // -0.5 is left, 0.5 is right
      const y = (event.clientY - box.top) / box.height - 0.5;   // -0.5 is top, 0.5 is bottom
      card.style.setProperty("--tilt-y", `${(x * 9).toFixed(1)}deg`);
      card.style.setProperty("--tilt-x", `${(y * -7).toFixed(1)}deg`);
    });
  });
}

// The dots on the floor light up around the cursor
const floor = document.querySelector(".floor");
floor.addEventListener("pointermove", (event) => {
  const box = floor.getBoundingClientRect();
  floor.style.setProperty("--x", `${event.clientX - box.left}px`);
  floor.style.setProperty("--y", `${event.clientY - box.top}px`);
}, { passive: true });

// ---------- 5. Copy the email address ----------
const copy = document.querySelector("#copy");
if (navigator.clipboard) {
  copy.hidden = false;
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText("salimasalu305@gmail.com");
      copy.textContent = "Address copied";
    } catch {
      copy.textContent = "Please copy it from the list";
    }
    setTimeout(() => { copy.textContent = "Copy email address"; }, 2500);
  });
}

// ---------- 6. The character reacts to the visitor ----------
const hero = document.querySelector("#intro");
const bubble = document.querySelector("#bubble");
const pictures = [...document.querySelectorAll(".poses img")];
const touch = matchMedia("(hover: none)").matches;    // a phone or tablet
let place = "";            // where the cursor is: "left", "right", "middle" or "" for nobody
let greetedAt = -Infinity;
let steps = [], quietTimer;
let character;             // the smooth version from character.js, once it has loaded

function say(words) {
  if (words === bubble.textContent) return;
  bubble.hidden = true;            // hide and show again, so the small pop animation restarts
  void bubble.offsetWidth;
  bubble.textContent = words;
  bubble.hidden = false;
}

function show(pose) {
  if (calm) return;                // reduced motion: keep the first picture
  if (character) return character.show({ [pose]: 1 });
  const next = pictures.find((picture) => picture.dataset.pose === pose);
  if (!next.naturalWidth) return;  // not loaded yet
  pictures.forEach((picture) => picture.classList.toggle("show", picture === next));
}

// Do something later. stopSteps() cancels it if the visitor moves away first.
function later(time, action) { steps.push(setTimeout(action, time)); }
function stopSteps() { steps.forEach(clearTimeout); steps = []; }

function work(words) {
  stopSteps();
  place = "";
  show("work");
  character?.look(0, 0);
  say(words);
}

function react(event) {
  if (scrollY > hero.offsetHeight * 0.7) return;      // she is off the screen
  clearTimeout(quietTimer);
  quietTimer = setTimeout(() => work("Take your time. I'll keep working."), 6000);

  const x = event.clientX / innerWidth;               // 0 is the left edge, 1 is the right edge
  const edge = place === "middle" ? 0.31 : 0.35;      // two limits, so she never flickers between pictures
  const newPlace = x < edge ? "left" : x > 1 - edge ? "right" : "middle";
  const special = event.target.closest?.("[data-say]");    // links and the big name have their own words

  if (newPlace !== place) {
    place = newPlace;
    stopSteps();
    if (place === "left") { show("left"); say("Are you over there on the left?"); }
    if (place === "right") { show("right"); say("My projects are right there."); }
    if (place === "middle") greet();
  }
  if (special) say(special.dataset.say);
  follow(x, event.clientY / innerHeight);
}

// The further the cursor goes to one side, the more she turns
function follow(x, y) {
  if (!character) return;
  character.look(x * 2 - 1, y * 2 - 1);
  if (place !== "left" && place !== "right") return;
  const part = Math.min(1, Math.max(0, (Math.abs(x - 0.5) - 0.12) / 0.16));
  const turn = part * part * (3 - 2 * part);
  character.show({ front: 1 - turn, [place]: turn });
}

function greet() {
  if (performance.now() - greetedAt < 8000) {         // she was surprised a moment ago
    show("front");
    say("Hello again!");
    return;
  }
  greetedAt = performance.now();
  show("surprised");
  say("Oh, you found me!");
  later(1300, () => { show("hello"); say("Hello and welcome!"); });
  later(3600, () => show("front"));
}

say("Hi, I'm Salima. Nice to meet you!");
addEventListener("load", async () => {
  // The other pictures load after the page, so the first view stays fast
  if (!calm) {
    for (const picture of pictures) {
      if (!picture.src) picture.src = `img/salima-${picture.dataset.pose}.webp`;
    }
    await Promise.allSettled(pictures.map((picture) => picture.decode()));
    try {
      const { startCharacter } = await import("./character.js");
      const order = ["front", "left", "right", "work", "surprised", "hello"];
      const box = document.querySelector(".poses");
      const canvas = box.querySelector("canvas");
      character = startCharacter(canvas, order.map((pose) => pictures.find((picture) => picture.dataset.pose === pose)));
      box.classList.add("moving");
      canvas.addEventListener("webglcontextlost", () => {      // the graphics stopped: go back to pictures
        character = undefined;
        box.classList.remove("moving");
      });
    } catch (error) {
      console.warn("Smooth movement could not start, so she changes picture by picture.", error);
    }
  }
  if (!place) {
    show("hello");
    later(2600, () => work(touch ? "Tap near me to say hello." : "Move your cursor to call me."));
  }
  addEventListener("pointermove", react, { passive: true });
  addEventListener("pointerdown", react, { passive: true });    // a tap on a phone
  document.documentElement.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "mouse") return;
    clearTimeout(quietTimer);
    work(touch ? "Tap near me to say hello." : "Move your cursor to call me.");
  });
});
