(() => {
  const root = document.documentElement;
  root.classList.add("has-js");
  const can = "WebGL2RenderingContext" in window && !!HTMLScriptElement.supports && HTMLScriptElement.supports("importmap");
  if (can) root.classList.add("can-3d");
  if (can && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    root.classList.add("x3d", "x3d-loading");
    for (const href of ["assets/vendor/three/three.core.js", "assets/vendor/three/three.module.js", "assets/js/x3d/engine.js"]) {
      const link = document.createElement("link");
      link.rel = "modulepreload";
      link.href = href;
      document.head.append(link);
    }
  }
  addEventListener("load", () => {
    if (!root.classList.contains("q-ready")) root.classList.remove("quest", "has-js");
    if (!root.classList.contains("x3d-boot")) root.classList.remove("x3d", "x3d-loading", "can-3d");
  });
})();
