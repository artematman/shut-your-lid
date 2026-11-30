// Language: a manual choice (RU / EN switch) is remembered; on the first visit
// the browser language decides. Runs in <head>, before the page paints.
(() => {
  const KEY = "shut-your-lid-lang";
  const store = {
    get() { try { return localStorage.getItem(KEY); } catch { return null; } },
    set(v) { try { localStorage.setItem(KEY, v); } catch { /* private mode: the ?lang link still works */ } },
  };
  const valid = (v) => v === "ru" || v === "en";

  // ?lang= comes from the switch links: it is the visitor's own choice.
  const asked = new URLSearchParams(location.search).get("lang");
  if (valid(asked)) store.set(asked);

  const here = document.documentElement.lang === "en" ? "en" : "ru";
  const saved = valid(asked) ? asked : store.get();
  const browser = navigator.languages?.[0] || navigator.language || "";
  const wanted = valid(saved) ? saved : (/^(ru|be|kk)(-|$)/i.test(browser) ? "ru" : "en");

  if (wanted !== here) {
    const url = new URL(wanted === "en" ? "en.html" : "./", location.href);
    url.hash = location.hash;
    location.replace(url);
    return;
  }

  // A click on RU / EN: remember it, let the plate finish sliding, then go.
  // With Reduce Motion (or a modified click) the link just navigates.
  document.addEventListener("click", (e) => {
    const link = e.target.closest?.("[data-lang]");
    if (!link || !valid(link.dataset.lang)) return;
    const lang = link.dataset.lang;
    store.set(lang);
    if (e.defaultPrevented || e.button > 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (lang === here) { e.preventDefault(); return; }
    const group = link.closest(".lang-switch");
    const motionOK = window.matchMedia?.("(prefers-reduced-motion: no-preference)").matches;
    if (!group || !motionOK) return;
    e.preventDefault();
    group.dataset.active = lang;
    let gone = false;
    const go = () => { if (!gone) { gone = true; location.href = link.href; } };
    group.querySelector(".thumb")?.addEventListener("transitionend", go, { once: true });
    setTimeout(go, 500); // in case no transition runs
  });
})();
