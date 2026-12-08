(() => {
  const root = document.documentElement;
  root.classList.add("has-js");
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) root.classList.add("quest");
  addEventListener("load", () => {
    if (!root.classList.contains("q-ready")) root.classList.remove("quest", "has-js");
  });
})();
