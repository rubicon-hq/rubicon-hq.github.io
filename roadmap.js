// The roadmap's movement (page/bridge.mjs draws the picture). The section is tall and its stage stays in the window, so
// scrolling builds the bridge: one arch for each update, and a legion that walks onto it. Without this script, with
// reduced motion, or in a window too small for it, the page keeps the finished bridge and the updates below each other.
const plan = document.querySelector(".plan");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const SPAN = 400;
const LEAD = 0.45; // how long the first words stay, in steps
const STEP = 0.62; // one step, in heights of the window

const stage = plan.querySelector(".stage");
const river = plan.querySelector(".river");
const words = [...plan.querySelectorAll(".words > *")];
const steps = [...plan.querySelectorAll(".steps-bar button")];
const legion = river.querySelector(".legion");
const men = [...legion.querySelectorAll(".man")].map((el) => ({ body: el.querySelector(".body"), legs: el.querySelectorAll(".leg") }));
const layers = [...river.querySelectorAll("[data-far]")].map((el) => [el, +el.dataset.far]);
const sun = river.querySelector(".sun");
const stars = river.querySelector(".stars");
const plans = [...river.querySelectorAll(".plan-lines")];
const piers = river.querySelectorAll(".pier");
const arches = [...river.querySelectorAll(".arch")].map((el, i) => [...el.children, ...piers[i].children].map((s) => ({ el: s, at: +s.dataset.at / 100, key: s.matches(".key") })));
const places = [legion, ...layers.map(([el]) => el)].map((el) => [el, el.getAttribute("transform") ?? ""]);
const whole = river.getAttribute("viewBox");
const last = arches.length + 0.75; // past the last arch and up to the city

const between = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));
const soft = (t) => t * t * (3 - 2 * t);

let moving = false, near = false, size = {}, now = 0, frame = 0, before = 0;
const built = arches.map(() => -1);

/** Lays the stones of arch `i` up to `b`, 0 to 1. */
function lay(i, b) {
  if (built[i] === b) return;
  built[i] = b;
  for (const { el, at, key } of arches[i]) {
    const t = between(b, at * 0.86, at * 0.86 + 0.14), up = (1 - t) ** 3;
    el.setAttribute("opacity", t);
    if (up) el.setAttribute("transform", `translate(0 ${-up * (key ? 130 : 60)})`);
    else el.removeAttribute("transform");
  }
  plans[i].setAttribute("opacity", 1 - between(b, 0.6, 1));
}

/** The whole picture at `u`: 0 is this side of the river, 1 the first arch, and so on. */
function draw(u) {
  const i = Math.min(arches.length - 1, Math.floor(u)), part = u - i;
  arches.forEach((_, k) => lay(k, k < i ? 1 : k > i ? 0 : between(part, 0.04, 0.6)));
  // The legion stands before the water, waits until the arch holds, and walks to its middle.
  const stop = (k) => (k ? (k - 0.5) * SPAN + 90 : -70);
  const at = u >= arches.length ? stop(arches.length) + (u - arches.length) * 560 : stop(i) + (stop(i + 1) - stop(i)) * soft(between(part, 0.5, 1));
  legion.setAttribute("transform", `translate(${at.toFixed(1)} 0)`);
  men.forEach(({ body, legs }, k) => {
    const swing = Math.sin(at / 13 + k * 0.5) * between(Math.abs(at - resting(at, stop)), 0, 14);
    legs[0].setAttribute("transform", `rotate(${(swing * 24).toFixed(1)} 0 -28)`);
    legs[1].setAttribute("transform", `rotate(${(-swing * 24).toFixed(1)} 0 -28)`);
    body.setAttribute("transform", `translate(0 ${(-Math.abs(swing) * 2.5).toFixed(1)}) rotate(${(swing * 1.2).toFixed(2)})`);
  });
  // The eye goes ahead of the legion, to the arch that is being built.
  const eye = u >= arches.length ? (arches.length - 0.5) * SPAN + soft(between(u, arches.length, last)) * 420 : (i ? i - 0.5 : 0) * SPAN + ((i + 0.5) - (i ? i - 0.5 : 0)) * SPAN * soft(between(part, 0, 0.6));
  river.setAttribute("viewBox", `${(eye - size.w / 2).toFixed(1)} ${size.top.toFixed(1)} ${size.w.toFixed(1)} ${size.h.toFixed(1)}`);
  for (const [el, far] of layers) if (el !== sun) el.setAttribute("transform", `translate(${(eye * far).toFixed(1)} 0)`);
  const day = u / last;
  sun.setAttribute("transform", `translate(${(eye * 0.8).toFixed(1)} ${(180 - 375 * day).toFixed(1)})`);
  sun.setAttribute("opacity", (0.25 + 0.75 * day).toFixed(3));
  stars.setAttribute("opacity", (1 - 0.8 * day).toFixed(3));

  const shown = u < 0.02 ? 0 : Math.min(arches.length, Math.floor(u - 0.02) + 1);
  words.forEach((el, k) => el.classList.toggle("on", k === shown));
  steps.forEach((el, k) => {
    if (k === shown - 1) el.setAttribute("aria-current", "step");
    else el.removeAttribute("aria-current");
    el.style.setProperty("--part", between(u, k, k + 0.6).toFixed(3));
  });
}
/** The place nearest to `at` where the legion stands still. */
function resting(at, stop) {
  let best = stop(0);
  for (let k = 1; k <= arches.length; k++) if (Math.abs(at - stop(k)) < Math.abs(at - best)) best = stop(k);
  return best;
}

const wanted = () => Math.min(last, Math.max(0, -plan.getBoundingClientRect().top / (STEP * stage.offsetHeight) - LEAD));

function tick(time) {
  frame = 0;
  const to = wanted(), gone = Math.min(64, time - before || 16);
  before = time;
  now += (to - now) * (1 - Math.exp(-gone / 130));
  if (Math.abs(to - now) < 0.001) now = to;
  draw(now);
  if (now !== to && near) go();
  else before = 0;
}
const go = () => (frame ||= requestAnimationFrame(tick));

/** Moving or still: it only moves when the river has room under the longest words. */
function arrange() {
  plan.classList.toggle("moves", !still.matches);
  const w = stage.offsetWidth, h = stage.offsetHeight;
  const tall = parseFloat(getComputedStyle(words[0].parentElement).paddingTop) + Math.max(...words.map((el) => el.scrollHeight));
  const share = Math.min(0.62, 1 - tall / h);
  if (h * share < 190) plan.classList.remove("moves");
  moving = plan.classList.contains("moves");
  if (!moving) {
    arches.forEach((_, i) => lay(i, 1));
    for (const [el, place] of places) {
      el.removeAttribute("opacity");
      el.setAttribute("transform", place);
    }
    river.setAttribute("viewBox", whole);
    plan.style.height = "";
    return;
  }
  // From the highest the sun gets down to the foot of the window: 560 of the picture's units.
  plan.style.setProperty("--share", share);
  const scale = (h * share) / 560;
  size = { w: w / scale, h: h / scale, top: 345 - h / scale };
  plan.style.height = `${h * (1 + STEP * (LEAD + last + 0.15))}px`;
  now = wanted();
  draw(now);
}

steps.forEach((el, k) =>
  el.addEventListener("click", () => {
    const top = plan.getBoundingClientRect().top + scrollY + (k + 1 + LEAD) * STEP * stage.offsetHeight;
    scrollTo({ top, behavior: "smooth" });
  }),
);
addEventListener("scroll", () => moving && near && go(), { passive: true });
new IntersectionObserver(([e]) => {
  near = e.isIntersecting;
  plan.classList.toggle("near", near);
  if (moving) go();
}).observe(plan);
addEventListener("resize", arrange);
still.addEventListener("change", arrange);
document.fonts?.ready.then(arrange);
arrange();
