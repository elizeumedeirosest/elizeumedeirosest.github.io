/* ═══════════════════════════════════════════════════════════════
   refresh.js — melhorias de interação e acessibilidade
   Elizeu Medeiros · portfólio
   Carregado depois de portfolio.js.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  "use strict";

  var reduceMotion =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ── Acordeões de habilidades: suporte a teclado ──
     O visual já abre por :hover / .sk2-open. Aqui adicionamos
     semântica de botão e alternância por Enter/Espaço. */
  document.querySelectorAll(".sk2-card").forEach(function (card) {
    var header = card.querySelector(".sk2-header");
    if (!header) return;

    header.setAttribute("role", "button");
    header.setAttribute("tabindex", "0");
    header.setAttribute("aria-expanded", card.classList.contains("sk2-open") ? "true" : "false");

    function sync() {
      header.setAttribute("aria-expanded", card.classList.contains("sk2-open") ? "true" : "false");
    }

    function toggle() {
      card.classList.toggle("sk2-open");
      sync();
    }

    var lastEnter = 0;
    card.addEventListener("mouseenter", function () {
      lastEnter = Date.now();
      sync();
    });
    card.addEventListener("mouseleave", sync);

    header.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
        e.preventDefault();
        toggle();
      } else if (e.key === "Escape") {
        card.classList.remove("sk2-open");
        sync();
      }
    });

    /* Em telas sem hover (toque/caneta), o clique no cabeçalho garante
       a alternância. No primeiro toque o navegador sintetiza mouseenter
       antes do clique (abrindo o cartão pelo CSS/legado); nesse caso o
       clique só sincroniza o estado em vez de fechar em seguida. */
    header.addEventListener("click", function (e) {
      var coarse =
        e.pointerType === "touch" ||
        e.pointerType === "pen" ||
        (window.matchMedia && window.matchMedia("(hover: none)").matches);
      if (coarse) {
        e.preventDefault();
        if (Date.now() - lastEnter < 400) {
          sync();
          return;
        }
        toggle();
      }
    });
  });

  /* ── Tema único ──
     O portfólio não alterna mais claro/escuro: garante que nenhuma
     classe residual de tema escuro sobreviva a um estado antigo. */
  try {
    document.body.classList.remove("dark");
    document.documentElement.classList.remove("theme-switching");
    if (localStorage.getItem("em-dark") !== null) {
      localStorage.removeItem("em-dark");
    }
  } catch (e) {}

  /* ── Voltar ao topo ──
     Quadrado fixo: aparece depois que o hero sai de cena, some ao
     chegar no fim da página e volta com rolagem suave (instantânea
     em prefers-reduced-motion). */
  (function initBackToTop() {
    var btn = document.getElementById("backToTop");
    if (!btn) return;

    var ticking = false;

    function sync() {
      ticking = false;
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      var limit = Math.max(360, window.innerHeight * 0.7);
      var docEl = document.documentElement;
      var pageH = Math.max(
        docEl.scrollHeight,
        document.body ? document.body.scrollHeight : 0,
      );
      var atBottom = pageH - (y + window.innerHeight) <= 4;
      var show = y > limit && !atBottom;
      btn.classList.toggle("is-visible", show);
      btn.tabIndex = show ? 0 : -1;
      if (show) btn.removeAttribute("aria-hidden");
      else btn.setAttribute("aria-hidden", "true");
    }

    function requestSync() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(sync);
    }

    btn.addEventListener("click", function () {
      var reduce =
        (window.matchMedia &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches) ||
        reduceMotion;
      try {
        window.scrollTo({ top: 0, left: 0, behavior: reduce ? "auto" : "smooth" });
      } catch (e) {
        window.scrollTo(0, 0);
      }
      /* Devolve o foco ao início para quem navega por teclado. */
      var target =
        document.getElementById("hero-title") ||
        document.getElementById("hero") ||
        document.querySelector(".site-mark");
      if (target) {
        if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
        try {
          target.focus({ preventScroll: true });
        } catch (e2) {
          target.focus();
        }
      }
    });

    window.addEventListener("scroll", requestSync, { passive: true });
    window.addEventListener("resize", requestSync, { passive: true });
    sync();
  })();

  /* ── Gráfico de certificados: barras geradas a partir dos drawers ──
     Substitui o canvas legado para refletir as contagens atuais do HTML
     sem alterar os arquivos legados. */
  (function initCertChart() {
    var legacy = document.getElementById("cert-particle-chart");
    if (!legacy || !legacy.parentNode) return;

    function countCards(sel) {
      var drawer = document.querySelector(sel);
      return drawer ? drawer.querySelectorAll(".pub-item").length : 0;
    }

    var values = [
      { label: "Data Science", count: countCards("#drawer-sci") },
      { label: "R", count: countCards("#drawer-r") },
      { label: "Python", count: countCards("#drawer-py") },
      { label: "Eventos", count: countCards("#drawer-events") },
      { label: "Projetos", count: countCards("#drawer-research") },
    ];
    var hasData = false;
    for (var v = 0; v < values.length; v++) {
      if (values[v].count > 0) hasData = true;
    }
    if (!hasData) return;

    var canvas = legacy.cloneNode(false);
    legacy.parentNode.replaceChild(canvas, legacy);
    var ctx = canvas.getContext("2d");
    if (!ctx) return;

    var reduced =
      (window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) ||
      reduceMotion;
    var width = 1;
    var height = 240;
    var startTime = performance.now();
    var raf = null;
    var running = false;

    function resize() {
      var rect = canvas.getBoundingClientRect();
      width = rect.width || 800;
      height = rect.height || 240;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function paint(ease) {
      var cs = getComputedStyle(document.body);
      var palette = [1, 2, 3, 4, 5].map(function (n) {
        return cs.getPropertyValue("--chart-" + n).trim();
      });
      var ink = cs.getPropertyValue("--ink").trim() || "#111318";
      var muted = cs.getPropertyValue("--muted").trim() || "#5b6270";
      var line = cs.getPropertyValue("--field-line").trim() || "rgba(21,24,29,.16)";
      var mono =
        cs.getPropertyValue("--mono").trim() || '"JetBrains Mono", monospace';
      var sans =
        cs.getPropertyValue("--sans").trim() || '"Instrument Sans", sans-serif';

      ctx.clearRect(0, 0, width, height);
      var bottom = height - 24;
      var barArea = width - 18;
      var barWidth = Math.min(88, barArea / values.length - 32);
      var step = barArea / values.length;
      var max = 12;
      for (var m = 0; m < values.length; m++) {
        if (values[m].count > max) max = values[m].count;
      }

      ctx.strokeStyle = line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(9, bottom);
      ctx.lineTo(width - 9, bottom);
      ctx.stroke();

      values.forEach(function (item, i) {
        var x = 9 + i * step + (step - barWidth) * 0.5;
        var barHeight = (item.count / max) * (height - 58) * ease;
        var y = bottom - barHeight;

        ctx.fillStyle = palette[i] || ink;
        ctx.fillRect(x, y, barWidth, barHeight);

        ctx.font = "600 " + (width < 520 ? 10 : 12) + "px " + mono;
        ctx.textAlign = "center";
        ctx.fillStyle = ink;
        ctx.fillText(String(item.count), x + barWidth * 0.5, Math.max(12, y - 10));

        ctx.font = (width < 520 ? "500 10px " : "600 12px ") + sans;
        ctx.fillStyle = muted;
        ctx.fillText(item.label, x + barWidth * 0.5, bottom + 18);
      });
    }

    function draw(now) {
      var t = reduced ? 1 : Math.min(1, (now - startTime) / 900);
      var ease = 1 - Math.pow(1 - t, 3);
      paint(ease);
      if (!reduced && t < 1) {
        raf = window.requestAnimationFrame(draw);
      } else {
        raf = null;
        running = false;
      }
    }

    function play() {
      if (running) return;
      running = true;
      startTime = performance.now();
      if (reduced) {
        paint(1);
        running = false;
        return;
      }
      raf = window.requestAnimationFrame(draw);
    }

    function pause() {
      running = false;
      if (raf) window.cancelAnimationFrame(raf);
      raf = null;
    }

    window.addEventListener(
      "resize",
      function () {
        resize();
        if (!running) paint(1);
      },
      { passive: true },
    );

    resize();

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(
        function (entries) {
          if (entries[0].isIntersecting) play();
          else pause();
        },
        { threshold: 0.2 },
      ).observe(canvas);
    } else {
      play();
    }
  })();

  /* ── Linha do tempo: painel do ano ativo
     Atualiza ano, título, contador e preenchimento do trilho
     conforme o item ativo cruza a linha de leitura. */
  (function initTimelineIndex() {
    var timeline = document.querySelector(".timeline-alternated");
    if (!timeline) return;
    var items = Array.prototype.slice.call(timeline.querySelectorAll(".t-alt-item"));
    var rail = timeline.querySelector(".tl-rail");
    var yearEl = document.getElementById("tlRailYear");
    var titleEl = document.getElementById("tlRailTitle");
    var indexEl = document.getElementById("tlRailIndex");
    var fillEl = document.getElementById("tlRailFill");
    if (!items.length || !rail || !yearEl || !titleEl) return;

    var active = -1;
    var ticking = false;

    function pad(n) {
      return n < 10 ? "0" + n : String(n);
    }

    function setActive(i) {
      if (i === active) return;
      var hadPrevious = active !== -1;
      active = i;
      items.forEach(function (it, idx) {
        it.classList.toggle("is-active", idx === i);
      });
      var item = items[i];
      var yearNode = item.querySelector(".t-alt-year");
      var titleNode = item.querySelector(".t-alt-title");
      yearEl.textContent = yearNode ? yearNode.textContent.trim() : "";
      titleEl.textContent = titleNode ? titleNode.textContent.trim() : "";
      if (indexEl) indexEl.textContent = pad(i + 1);
      if (rail && hadPrevious && !reduceMotion) {
        rail.classList.remove("is-swap");
        void rail.offsetWidth;
        rail.classList.add("is-swap");
      }
    }

    function update() {
      ticking = false;
      var ref = window.innerHeight * 0.42;
      var idx = 0;
      for (var i = 0; i < items.length; i++) {
        if (items[i].getBoundingClientRect().top <= ref) idx = i;
        else break;
      }
      setActive(idx);
      if (fillEl) {
        var firstTop = items[0].getBoundingClientRect().top;
        var last = items[items.length - 1].getBoundingClientRect();
        var span = Math.max(1, last.bottom - firstTop);
        var ratio = (ref - firstTop) / span;
        ratio = Math.max(0.04, Math.min(1, ratio));
        fillEl.style.transform = "scaleX(" + ratio.toFixed(4) + ")";
      }
    }

    function requestUpdate() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }

    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate, { passive: true });
    update();
  })();

  /* RD14:JS:START */
  /* ── Skillset: gráfico de barras empilhadas (hover, foco e toque) ── */
  (function initSkillChart() {
    var chart = document.getElementById("skillChart");
    if (!chart) return;
    var plot = chart.querySelector(".skx-chart");
    var tip = chart.querySelector(".skx-tip");
    var tipGroup = chart.querySelector(".skx-tip-group");
    var tipSkill = chart.querySelector(".skx-tip-skill");
    var tipVal = chart.querySelector(".skx-tip-val");
    var cols = Array.prototype.slice.call(chart.querySelectorAll(".skx-col"));
    var segs = Array.prototype.slice.call(chart.querySelectorAll(".skx-seg"));
    var hot = null;
    var pinned = null;
    var lastPointer = "mouse";

    chart.classList.add("skx-ready");
    if (reduceMotion || !("IntersectionObserver" in window)) {
      chart.classList.add("is-in");
    } else {
      var io = new IntersectionObserver(
        function (entries) {
          if (entries[0].isIntersecting) {
            chart.classList.add("is-in");
            io.disconnect();
          }
        },
        { threshold: 0.25 },
      );
      io.observe(chart);
    }

    function place(x, y, seg) {
      if (!tip || !plot) return;
      var box = plot.getBoundingClientRect();
      var tw = tip.offsetWidth;
      var th = tip.offsetHeight;
      var left;
      var top;
      if (x === null || y === null) {
        var r = seg.getBoundingClientRect();
        left = r.left - box.left + r.width / 2 - tw / 2;
        top = r.top - box.top - th - 8;
        if (top < 4) top = r.bottom - box.top + 8;
      } else {
        left = x - box.left + 14;
        top = y - box.top - th - 10;
      }
      left = Math.max(4, Math.min(box.width - tw - 4, left));
      top = Math.max(4, Math.min(box.height - th - 4, top));
      tip.style.transform =
        "translate(" + Math.round(left) + "px," + Math.round(top) + "px)";
    }

    function clearHot() {
      if (hot) {
        hot.classList.remove("is-hot");
        hot = null;
      }
      cols.forEach(function (c) {
        c.classList.remove("is-active");
      });
      if (tip) tip.classList.remove("is-on");
    }

    function show(seg, x, y) {
      if (!tip || !seg) return;
      if (hot && hot !== seg) hot.classList.remove("is-hot");
      hot = seg;
      seg.classList.add("is-hot");
      var col = seg.closest ? seg.closest(".skx-col") : null;
      cols.forEach(function (c) {
        c.classList.toggle("is-active", c === col);
      });
      if (tipGroup) tipGroup.textContent = seg.getAttribute("data-group") || "";
      if (tipSkill) tipSkill.textContent = seg.getAttribute("data-skill") || "";
      if (tipVal) tipVal.textContent = seg.getAttribute("data-value") || "";
      tip.classList.add("is-on");
      place(x, y, seg);
    }

    chart.addEventListener("pointerdown", function (e) {
      lastPointer = e.pointerType || "mouse";
      if (e.pointerType === "touch" && !(e.target.closest && e.target.closest(".skx-seg"))) {
        pinned = null;
        clearHot();
      }
    });

    chart.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      var seg = e.target.closest ? e.target.closest(".skx-seg") : null;
      if (!seg) {
        if (!pinned && document.activeElement !== hot) clearHot();
        return;
      }
      pinned = null;
      show(seg, e.clientX, e.clientY);
    });

    chart.addEventListener("pointerleave", function () {
      if (!pinned && document.activeElement !== hot) clearHot();
    });

    chart.addEventListener("click", function (e) {
      var seg = e.target.closest ? e.target.closest(".skx-seg") : null;
      if (!seg) {
        pinned = null;
        clearHot();
        return;
      }
      if (lastPointer === "touch") {
        if (pinned === seg) {
          pinned = null;
          clearHot();
          return;
        }
        pinned = seg;
        show(seg, e.clientX, e.clientY);
      } else if (e.detail === 0) {
        show(seg, null, null);
      }
    });

    segs.forEach(function (seg) {
      seg.addEventListener("focus", function () {
        if (!pinned) show(seg, null, null);
      });
      seg.addEventListener("blur", function () {
        if (!pinned && hot === seg) clearHot();
      });
    });

    chart.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        pinned = null;
        clearHot();
        if (
          document.activeElement &&
          document.activeElement.classList &&
          document.activeElement.classList.contains("skx-seg")
        ) {
          document.activeElement.blur();
        }
      }
    });

    document.addEventListener("pointerdown", function (e) {
      if (pinned && !chart.contains(e.target)) {
        pinned = null;
        clearHot();
      }
    });
  })();

  /* ── Projetos em destaque: painel do número ativo + revelação ── */
  (function initFeaturedIndex() {
    var timeline = document.getElementById("pjTimeline");
    if (!timeline) return;
    var items = Array.prototype.slice.call(timeline.querySelectorAll(".pj-item"));
    if (!items.length) return;
    var rail = timeline.querySelector(".pj-rail");
    var numEl = document.getElementById("pjRailNum");
    var titleEl = document.getElementById("pjRailTitle");
    var indexEl = document.getElementById("pjRailIndex");
    var fillEl = document.getElementById("pjRailFill");

    /* Mede o comprimento real de cada traço para desenhar os SVGs. */
    timeline.querySelectorAll(".pj-draw").forEach(function (el) {
      try {
        if (typeof el.getTotalLength === "function") {
          var len = Math.ceil(el.getTotalLength());
          if (len > 0) el.style.setProperty("--len", String(len + 2));
        }
      } catch (e) {}
    });

    timeline.classList.add("pj-ready");

    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (en) {
            if (en.isIntersecting) {
              en.target.classList.add("is-visible");
              io.unobserve(en.target);
            }
          });
        },
        { threshold: 0.06, rootMargin: "0px 0px -6% 0px" },
      );
      items.forEach(function (it) {
        io.observe(it);
      });
      window.requestAnimationFrame(function () {
        items.forEach(function (it) {
          var r = it.getBoundingClientRect();
          if (r.top < window.innerHeight * 0.96) it.classList.add("is-visible");
        });
      });
    } else {
      items.forEach(function (it) {
        it.classList.add("is-visible");
      });
    }

    if (!rail || !numEl || !titleEl) return;
    var active = -1;
    var ticking = false;

    function pad(n) {
      return n < 10 ? "0" + n : String(n);
    }

    function setActive(i) {
      if (i === active) return;
      var hadPrevious = active !== -1;
      active = i;
      items.forEach(function (it, idx) {
        it.classList.toggle("is-active", idx === i);
      });
      var item = items[i];
      numEl.textContent = item.getAttribute("data-num") || pad(i + 1);
      titleEl.textContent = item.getAttribute("data-short") || "";
      if (indexEl) indexEl.textContent = pad(i + 1);
      if (rail && hadPrevious && !reduceMotion) {
        rail.classList.remove("is-swap");
        void rail.offsetWidth;
        rail.classList.add("is-swap");
      }
    }

    function update() {
      ticking = false;
      var ref = window.innerHeight * 0.42;
      var idx = 0;
      for (var i = 0; i < items.length; i++) {
        if (items[i].getBoundingClientRect().top <= ref) idx = i;
        else break;
      }
      setActive(idx);
      if (fillEl) {
        var firstTop = items[0].getBoundingClientRect().top;
        var last = items[items.length - 1].getBoundingClientRect();
        var span = Math.max(1, last.bottom - firstTop);
        var ratio = (ref - firstTop) / span;
        ratio = Math.max(1 / items.length, Math.min(1, ratio));
        fillEl.style.transform = "scaleX(" + ratio.toFixed(4) + ")";
      }
    }

    function requestUpdate() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }

    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate, { passive: true });
    update();
  })();
  /* RD14:JS:END */

  /* ── Marca o documento como aprimorado (ganchos opcionais de CSS) ── */
  document.documentElement.classList.add("refresh-ready");
})();
