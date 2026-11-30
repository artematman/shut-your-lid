// Hero motion. Runs only when the viewer allows motion. Without this script,
// with Reduce Motion, or if the video cannot play, the page shows the static
// hero: the closed lid with the emblem lit.
(() => {
  const motionOK = window.matchMedia?.("(prefers-reduced-motion: no-preference)").matches;
  if (!motionOK) return;
  document.documentElement.classList.add("motion");

  function start() {
    const stage = document.querySelector(".stage");
    if (!stage) return;
    const film = stage.querySelector(".film");
    let shown = false;
    const show = (mode) => {
      if (shown) return;
      shown = true;
      stage.classList.add(mode, "in");
    };
    // If the video has not started within 2.5 s, slide in the still frame.
    const fallback = setTimeout(() => show("use-still"), 2500);
    if (!film || typeof film.play !== "function") { show("use-still"); return; }

    film.preload = "auto";
    film.addEventListener("playing", () => { clearTimeout(fallback); show("use-film"); }, { once: true });
    // Only the last <source> failing means no format worked.
    film.querySelector("source:last-of-type")?.addEventListener("error", () => show("use-still"));
    film.load();
    const p = film.play();
    if (p && p.catch) p.catch(() => { clearTimeout(fallback); show("use-still"); });
    repeatInView(stage, 10000, () => {
      if (film.ended && stage.classList.contains("use-film")) film.play().catch(() => {});
    });
  }

  function repeatInView(el, interval, play, threshold = 0.15) {
    if (!el) return;
    if (!("IntersectionObserver" in window)) { play(); return; }
    let inView = false;
    let timer;
    const update = () => {
      clearInterval(timer);
      if (!inView || document.hidden) return;
      play();
      timer = setInterval(play, interval);
    };
    const observer = new IntersectionObserver(([entry]) => {
      const visible = entry.intersectionRatio >= threshold;
      if (visible === inView) return;
      inView = visible;
      update();
    }, { threshold });
    observer.observe(el);
    document.addEventListener("visibilitychange", update);
  }

  function belowHero() {
    const corner = document.querySelector(".mac-corner");
    repeatInView(corner, 8500, () => {
      corner.classList.remove("menu-open");
      setTimeout(() => corner.classList.add("menu-open"), 350);
    });

    const steps = document.querySelector(".steps");
    const replay = document.querySelector(".replay");
    if (!steps) return;
    const play = () => {
      steps.classList.remove("play");
      void steps.offsetWidth; // restart the CSS animations
      steps.classList.add("play");
    };
    repeatInView(steps, 13000, play);
    if (replay) {
      replay.hidden = false;
      replay.addEventListener("click", play);
    }
  }

  const ready = () => { start(); belowHero(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready);
  else ready();
})();
