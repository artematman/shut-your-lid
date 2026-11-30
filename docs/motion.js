// Hero motion. Runs only when the viewer allows motion. Without this script,
// with Reduce Motion, or if the video cannot play, the page shows the static
// hero: the closed lid with the emblem lit.
(() => {
  const motion = window.matchMedia?.("(prefers-reduced-motion: no-preference)");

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
    if (!film || typeof film.play !== "function") { show("use-still"); return; }

    let inView = true;
    let fallback;
    const visible = () => inView && !document.hidden;
    const showStill = () => {
      clearTimeout(fallback);
      show("use-still");
    };
    film.preload = "auto";
    film.addEventListener("playing", () => {
      clearTimeout(fallback);
      show("use-film");
    });
    // Only the last <source> failing means no format worked.
    film.querySelector("source:last-of-type")?.addEventListener("error", showStill);
    film.load();

    function updatePlayback() {
      if (!visible()) {
        film.pause();
        clearTimeout(fallback);
        return;
      }
      if (stage.classList.contains("use-still") || !film.paused) return;
      if (!shown) fallback = setTimeout(showStill, 4000);
      film.play().catch((error) => {
        if (visible() && error.name !== "AbortError") showStill();
      });
    }

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([entry]) => {
        inView = entry.intersectionRatio >= 0.15;
        updatePlayback();
      }, { threshold: 0.15 }).observe(stage);
    } else {
      updatePlayback();
    }
    document.addEventListener("visibilitychange", updatePlayback);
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

  function revealSections() {
    if (!("IntersectionObserver" in window)) return;
    const blocks = document.querySelectorAll(
      ".menubar h2, .menubar-grid > *, .features > article, .install > h2, .steps > li, .safety-scene, .install-cta"
    );
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("revealed");
        observer.unobserve(entry.target);
      }
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.08 });
    for (const block of blocks) {
      if (block.getBoundingClientRect().top < window.innerHeight) continue;
      block.classList.add("reveal");
      observer.observe(block);
    }
  }

  const ready = () => {
    if (!motion?.matches) return;
    document.documentElement.classList.add("motion");
    start();
    belowHero();
    revealSections();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready);
  else ready();
})();
