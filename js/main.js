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

// ---------- 4. Copy the email address ----------
const copy = document.querySelector("#copy");
if (navigator.clipboard) {
  copy.hidden = false;
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText("salimasalu305@gmail.com");
      copy.textContent = "Address copied";
    } catch {
      copy.textContent = "Please copy it from above";
    }
    setTimeout(() => { copy.textContent = "Copy address"; }, 2500);
  });
}

// ---------- 5. The small owl in Contact looks at the cursor ----------
const pupils = document.querySelectorAll(".peek .pupil");
if (!calm) {
  addEventListener("pointermove", (event) => {
    pupils.forEach((pupil) => {
      const eye = pupil.previousElementSibling.getBoundingClientRect();
      const x = event.clientX - (eye.left + eye.width / 2);
      const y = event.clientY - (eye.top + eye.height / 2);
      const far = Math.hypot(x, y) || 1;
      const reach = Math.min(16, far / 12);
      pupil.setAttribute("transform", `translate(${(x / far) * reach} ${(y / far) * reach})`);
    });
  }, { passive: true });
}

// ---------- 6. Load the 3D owl last. If it fails, the picture stays. ----------
if (!calm) {
  addEventListener("load", async () => {
    try {
      const owl = document.querySelector("#owl");
      const { startOwl } = await import("./owl.js");
      startOwl(owl.querySelector("canvas"), () => owl.classList.add("ready"));
    } catch (error) {
      console.warn("The 3D owl could not start, so the picture is shown.", error);
    }
  });
}
