(() => {
  const requested = new URLSearchParams(window.location.search).get("lang");
  const preferred = navigator.languages?.[0] || navigator.language;
  if (requested === "ru" || !preferred || /^ru(?:-|$)/i.test(preferred)) return;

  const english = new URL("en.html", window.location.href);
  english.hash = window.location.hash;
  window.location.replace(english);
})();
