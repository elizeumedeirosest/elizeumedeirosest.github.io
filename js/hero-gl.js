/* ═══════════════════════════════════════════════════════════════
   hero-gl.js — monograma "EM" em pontilhado editorial (canvas 2D)
   Elizeu Medeiros · portfólio

   Cada ponto é um dado; juntos, formam as iniciais do Elizeu
   (E + M) na display do site (Anton), desenhadas na área do
   #heroMono, no rodapé do painel do hero. Tudo em azul claro
   (--hero-accent) sobre a tinta. Revelação em varredura diagonal,
   respiração lenta e resposta sutil ao ponteiro no desktop.
   Respeita prefers-reduced-motion.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  "use strict";

  var motionQuery =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
  var reduceMotion = !!(motionQuery && motionQuery.matches);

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
    var ctx = canvas.getContext && canvas.getContext("2d");
    if (!ctx) return;

    var COLS = 44;
    var ROWS = 30;
    var REVEAL_MS = 2200;
    var REVEAL_DELAY_MS = 160;
    var REVEAL_WINDOW = 0.4;

    var dots = [];
    var colors = { accent: "#1d40c9" };
    var width = 0;
    var height = 0;
    var dpr = 1;
    var progress = reduceMotion ? 1 : 0;
    var startTime = 0;
    var rafId = 0;
    var heroVisible = true;

    var pointer = { x: 0, y: 0, active: false };

    /* PRNG determinístico: o mesmo desenho em toda visita */
    function mulberry32(seed) {
      return function () {
        seed |= 0;
        seed = (seed + 0x6d2b79f5) | 0;
        var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    function clamp01(v) {
      return v < 0 ? 0 : v > 1 ? 1 : v;
    }

    function easeOutCubic(t) {
      return 1 - Math.pow(1 - t, 3);
    }

    function readColors() {
      var cs = getComputedStyle(document.body);
      /* O canvas vive sempre no hero escuro: usa o acento claro. */
      var accent =
        cs.getPropertyValue("--hero-accent") || cs.getPropertyValue("--blue");
      colors.accent = (accent && accent.trim()) || "#8ea2ff";
    }

    /* ── Amostra "EM" em Anton numa grade COLS × ROWS ─────────── */
    function buildMark() {
      dots.length = 0;

      var SS = 6; /* supersampling por célula */
      var off = document.createElement("canvas");
      off.width = COLS * SS;
      off.height = ROWS * SS;
      var octx = off.getContext("2d");
      if (!octx) return;

      var family =
        '"Anton", "Bebas Neue", "Arial Narrow", Impact, sans-serif';
      var weight = "400";
      var probe = 100;
      octx.font = weight + " " + probe + "px " + family;
      var m0 = octx.measureText("EM");
      var w0 = m0.actualBoundingBoxLeft + m0.actualBoundingBoxRight || m0.width;
      var h0 =
        m0.actualBoundingBoxAscent + m0.actualBoundingBoxDescent ||
        probe * 0.7;
      if (!w0 || !h0) return;

      /* Caixa de tinta do monograma dentro da grade */
      var targetW = off.width * 0.92;
      var targetH = off.height * 0.78;
      var fontPx = probe * Math.min(targetW / w0, targetH / h0);

      octx.clearRect(0, 0, off.width, off.height);
      octx.font = weight + " " + fontPx.toFixed(2) + "px " + family;
      octx.fillStyle = "#000";
      octx.textAlign = "left";
      octx.textBaseline = "alphabetic";

      var m = octx.measureText("EM");
      var left = m.actualBoundingBoxLeft || 0;
      var right = m.actualBoundingBoxRight || m.width;
      var asc = m.actualBoundingBoxAscent || fontPx * 0.7;
      var desc = m.actualBoundingBoxDescent || 0;
      var penX = off.width / 2 - (right - left) / 2;
      var baseY = off.height / 2 + (asc - desc) / 2;
      octx.fillText("EM", penX, baseY);

      var data;
      try {
        data = octx.getImageData(0, 0, off.width, off.height).data;
      } catch (err) {
        return;
      }

      var rnd = mulberry32(20261216);
      var row, col, sy, sx, sum;
      for (row = 0; row < ROWS; row++) {
        for (col = 0; col < COLS; col++) {
          sum = 0;
          for (sy = 0; sy < SS; sy++) {
            var py = row * SS + sy;
            for (sx = 0; sx < SS; sx++) {
              var px = col * SS + sx;
              sum += data[(py * off.width + px) * 4 + 3];
            }
          }
          var cov = sum / (SS * SS * 255);
          if (cov < 0.09) continue;

          var u = col / (COLS - 1);
          var v = row / (ROWS - 1);
          var jitter = rnd() * 0.03;
          dots.push({
            col: col,
            row: row,
            /* pontos cheios no miolo, menores e mais leves na borda */
            rf: 0.56 + 0.62 * Math.min(1, cov * 1.25),
            alpha: 0.55 + 0.45 * Math.min(1, cov * 1.55),
            /* varredura diagonal esquerda → direita, de cima → baixo */
            delay: Math.min(0.6, 0.56 * (0.66 * u + 0.34 * v) + jitter),
            phase: ((col * 7 + row * 13) % 19) / 19 * Math.PI,
            ox: 0,
            oy: 0,
            ob: 0
          });
        }
      }
    }

    /* ── Zona do monograma dentro do hero ──────────────────────── */
    /* Lê a caixa do #heroMono relativa ao hero; se ele não existir
       ou tiver sumido no layout, cai na posição proporcional antiga. */
    function getZone() {
      var ratio = ROWS / COLS;
      var mark = document.getElementById("heroMono");
      if (mark) {
        var mr = mark.getBoundingClientRect();
        if (mr.width > 8 && mr.height > 8) {
          var hr = hero.getBoundingClientRect();
          return {
            x: mr.left - hr.left,
            y: mr.top - hr.top,
            w: mr.width,
            h: mr.height
          };
        }
      }
      if (width < 760) {
        var w = width * 0.8;
        var h = w * ratio;
        var y = Math.max(height * 0.55, height - h - height * 0.1);
        return { x: (width - w) / 2, y: y, w: w, h: h };
      }
      var gw = Math.min(width * 0.37, 640);
      var gh = gw * ratio;
      var maxH = height * 0.64;
      if (gh > maxH) {
        gh = maxH;
        gw = gh / ratio;
      }
      var gx = width * 0.55 + (width * 0.42 - gw) / 2;
      var gy = height * 0.5 - gh / 2 - height * 0.005;
      return { x: gx, y: gy, w: gw, h: gh };
    }

    function resize() {
      width = hero.clientWidth || window.innerWidth;
      height = hero.clientHeight || window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reduceMotion) draw(0);
    }

    function draw(time) {
      if (!width || !height) return;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = colors.accent;

      var zone = getZone();
      var cell = Math.min(zone.w / COLS, zone.h / ROWS);
      var boxW = cell * COLS;
      var boxH = cell * ROWS;
      var ox = zone.x + (zone.w - boxW) / 2 + cell / 2;
      var oy = zone.y + (zone.h - boxH) / 2 + cell / 2;
      var baseR = cell * 0.2;

      var tSec = (time || 0) / 1000;
      var p = reduceMotion ? 1 : clamp01(progress);
      var pointerOn = !reduceMotion && width >= 760 && pointer.active;
      var reach = Math.max(120, Math.min(170, zone.w * 0.34));
      var reach2 = reach * reach;

      for (var i = 0; i < dots.length; i++) {
        var d = dots[i];

        var local = reduceMotion
          ? 1
          : clamp01((p - d.delay) / REVEAL_WINDOW);
        var e = easeOutCubic(local);
        if (e <= 0.001) continue;

        var x = ox + d.col * cell;
        var y = oy + d.row * cell + (1 - e) * 11;

        var breathe = reduceMotion
          ? 0
          : Math.sin(tSec * 0.82 - (d.col + d.row) * 0.36 + d.phase);
        var r = baseR * d.rf * (0.86 + 0.14 * e) * (1 + 0.05 * breathe);
        var alpha = d.alpha * e;

        /* Resposta ao ponteiro: os pontos próximos abrem espaço */
        var tx = 0;
        var ty = 0;
        var tb = 0;
        if (pointerOn) {
          var ddx = x - pointer.x;
          var ddy = y - pointer.y;
          var d2 = ddx * ddx + ddy * ddy;
          if (d2 < reach2) {
            var dist = Math.sqrt(d2) || 0.001;
            var force = 1 - dist / reach;
            force *= force;
            tx = (ddx / dist) * force * 10;
            ty = (ddy / dist) * force * 10;
            tb = force;
          }
        }
        if (reduceMotion) {
          d.ox = 0;
          d.oy = 0;
          d.ob = 0;
        } else {
          d.ox += (tx - d.ox) * 0.14;
          d.oy += (ty - d.oy) * 0.14;
          d.ob += (tb - d.ob) * 0.14;
        }

        x += d.ox;
        y += d.oy;
        r *= 1 + 0.26 * d.ob;
        alpha = Math.min(1, alpha * (1 + 0.12 * d.ob));

        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    var lastTime = 0;
    function frame(now) {
      rafId = 0;
      if (!heroVisible || document.hidden) return;
      if (!lastTime) lastTime = now;
      if (!startTime) startTime = now;
      if (!reduceMotion) {
        var elapsed = now - startTime - REVEAL_DELAY_MS;
        progress = clamp01(elapsed / REVEAL_MS);
        draw(now);
        rafId = window.requestAnimationFrame(frame);
      } else {
        draw(now);
      }
    }

    function start() {
      if (rafId) return;
      if (reduceMotion) {
        progress = 1;
        lastTime = 0;
        draw(0);
        return;
      }
      rafId = window.requestAnimationFrame(frame);
    }

    function stop() {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    readColors();
    buildMark();
    resize();
    start();

    /* Reconstrói quando a Anton real termina de carregar */
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        buildMark();
        if (reduceMotion) draw(0);
      });
    }

    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(
        function (entries) {
          heroVisible = entries[0].isIntersecting;
          if (heroVisible) start();
          else stop();
        },
        { threshold: 0.02 }
      );
      io.observe(hero);
    }

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) stop();
      else if (heroVisible) start();
    });

    var resizeTimer = 0;
    window.addEventListener(
      "resize",
      function () {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(function () {
          resize();
          if (reduceMotion) draw(0);
        }, 120);
      },
      { passive: true }
    );

    hero.addEventListener(
      "pointermove",
      function (e) {
        if (reduceMotion || width < 760 || e.pointerType === "touch") return;
        var r = hero.getBoundingClientRect();
        pointer.x = e.clientX - r.left;
        pointer.y = e.clientY - r.top;
        pointer.active = true;
      },
      { passive: true }
    );
    hero.addEventListener(
      "pointerleave",
      function () {
        pointer.active = false;
      },
      { passive: true }
    );

    if (window.MutationObserver) {
      var mo = new MutationObserver(function () {
        readColors();
        if (reduceMotion) draw(0);
      });
      mo.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    }

    function onMotionChange() {
      reduceMotion = !!(motionQuery && motionQuery.matches);
      progress = reduceMotion ? 1 : 0;
      startTime = 0;
      lastTime = 0;
      stop();
      if (reduceMotion) {
        draw(0);
      } else if (heroVisible && !document.hidden) {
        start();
      }
    }
    if (motionQuery) {
      if (motionQuery.addEventListener) {
        motionQuery.addEventListener("change", onMotionChange);
      } else if (motionQuery.addListener) {
        motionQuery.addListener(onMotionChange);
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
