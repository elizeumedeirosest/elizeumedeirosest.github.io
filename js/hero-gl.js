(function () {
  "use strict";

  function init() {
    var hero = document.getElementById("hero");
    if (!hero) return;
    var canvas = document.getElementById("hero-gl-canvas");
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.id = "hero-gl-canvas";
      canvas.setAttribute("aria-hidden", "true");
      hero.insertBefore(canvas, hero.firstChild);
    }
    var ctx = canvas.getContext("2d");
    var width = hero.clientWidth || window.innerWidth;
    var height = hero.clientHeight || window.innerHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
