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

// ---------- 6. The character talks to the visitor ----------
const hero = document.querySelector("#intro");
const bubble = document.querySelector("#bubble");
let lastWords = "", quietTimer;

function say(words) {
  if (words === lastWords) return;
  lastWords = words;
  bubble.hidden = true;            // hide and show again, so the small pop animation restarts
  void bubble.offsetWidth;
  bubble.textContent = words;
  bubble.hidden = false;
}

say("Hi, I'm Salima. Nice to meet you!");
hero.addEventListener("pointermove", (event) => {
  // Links and the big name have their own words, written in data-say in the HTML
  const special = event.target.closest("[data-say]");
  const side = event.clientX / innerWidth;
  if (special) say(special.dataset.say);
  else if (side < 0.3) say("I can see you on the left.");
  else if (side > 0.7) say("My projects are right there.");
  else say("Hello! You're very close.");
  clearTimeout(quietTimer);
  quietTimer = setTimeout(() => say("Take your time. I'm still here."), 7000);
}, { passive: true });

// ---------- 7. Load the 3D character last. If it fails, the picture stays. ----------
if (!calm) {
  addEventListener("load", async () => {
    try {
      const box = document.querySelector("#character");
      const { startCharacter } = await import("./character.js");
      startCharacter(box.querySelector("canvas"), () => box.classList.add("ready"));
    } catch (error) {
      console.warn("The 3D character could not start, so the picture is shown.", error);
    }
  });
}
