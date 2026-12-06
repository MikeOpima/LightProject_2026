/* Home page "gallery" layout: a centred, monochrome painting that crossfades
   through five slides, the search overlay, and a small cursor dot on the stage.
   Looks for #stage and #g-search; each part no-ops if its markup is absent. */
(function () {
  "use strict";

  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var held = { search: false, hidden: false };
  var onHeldChange = function () {};

  function isHeld() { return held.search || held.hidden; }

  /* ---------- slideshow ---------- */
  (function () {
    var root = document.getElementById("stage");
    if (!root) return;

    var slides  = Array.prototype.slice.call(root.querySelectorAll(".stage-slide"));
    var textBox = document.getElementById("stage-text");
    var nameEl  = document.getElementById("st-name");
    var capEl   = document.getElementById("st-caption");
    var curEl   = document.getElementById("sc-cur");
    var totEl   = document.getElementById("sc-tot");
    var bar     = document.getElementById("sc-bar");
    var pause   = document.getElementById("stage-pause");
    var prev    = document.getElementById("stage-prev");
    var next    = document.getElementById("stage-next");
    if (slides.length < 2 || !nameEl || !capEl) return;

    var DURATION = 8000;
    var current = 0, timer = null, paused = false, swapTimer = null;

    root.style.setProperty("--stage-dur", DURATION + "ms");
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    if (totEl) totEl.textContent = pad(slides.length);

    function load(slide) {
      var img = slide.querySelector("img[data-src]");
      if (img) { img.src = img.getAttribute("data-src"); img.removeAttribute("data-src"); }
    }

    function setText(slide) {
      nameEl.textContent = slide.getAttribute("data-title");
      var cap = slide.querySelector("figcaption");
      capEl.innerHTML = cap ? cap.innerHTML : "";
    }

    function restartBar() {
      if (!bar) return;
      bar.classList.remove("is-run");
      void bar.offsetWidth;   // reflow so the CSS fill animation restarts
      if (!paused && !isHeld()) bar.classList.add("is-run");
    }

    function go(n) {
      n = (n + slides.length) % slides.length;
      if (n === current) return;
      var target = slides[n];
      load(target);
      load(slides[(n + 1) % slides.length]);   // warm up the one after

      slides[current].classList.remove("is-active");
      target.classList.add("is-active");
      current = n;
      if (curEl) curEl.textContent = pad(n + 1);

      clearTimeout(swapTimer);
      if (reduced || !textBox) { setText(target); return; }
      textBox.classList.add("is-out");
      swapTimer = setTimeout(function () {
        setText(target);
        textBox.classList.remove("is-out");
      }, 650);
    }

    function schedule() {
      clearTimeout(timer);
      root.classList.toggle("is-paused", paused || isHeld());
      restartBar();
      if (paused || isHeld()) return;
      timer = setTimeout(function () { go(current + 1); schedule(); }, DURATION);
    }
    onHeldChange = schedule;

    function setPaused(p) {
      paused = p;
      if (pause) {
        pause.setAttribute("aria-pressed", p ? "true" : "false");
        pause.setAttribute("aria-label", p ? "Play slideshow" : "Pause slideshow");
      }
      schedule();
    }

    if (pause) pause.addEventListener("click", function () { setPaused(!paused); });
    if (prev)  prev.addEventListener("click",  function () { go(current - 1); schedule(); });
    if (next)  next.addEventListener("click",  function () { go(current + 1); schedule(); });

    // arrow keys while the stage is on screen and nothing else wants them
    document.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      if (held.search || e.metaKey || e.ctrlKey || e.altKey) return;
      var tag = document.activeElement && document.activeElement.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      if (root.getBoundingClientRect().bottom < window.innerHeight * 0.4) return;
      go(current + (e.key === "ArrowRight" ? 1 : -1));
      schedule();
    });

    // swipe on touch screens
    var startX = null, startY = null;
    root.addEventListener("touchstart", function (e) {
      startX = e.touches[0].clientX; startY = e.touches[0].clientY;
    }, { passive: true });
    root.addEventListener("touchend", function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX;
      var dy = e.changedTouches[0].clientY - startY;
      startX = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) { go(current + (dx < 0 ? 1 : -1)); schedule(); }
    });

    document.addEventListener("visibilitychange", function () {
      held.hidden = document.hidden;
      schedule();
    });

    var scroll = root.querySelector(".stage-scroll");
    if (scroll) {
      scroll.addEventListener("click", function (e) {
        var t = document.getElementById("questions");
        if (!t) return;
        e.preventDefault();
        t.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
      });
    }

    load(slides[1]);
    setPaused(reduced);
  })();

  /* ---------- search overlay ---------- */
  (function () {
    var overlay = document.getElementById("g-search");
    var input   = document.getElementById("home-search-input");
    if (!overlay || !input) return;
    var lastFocus = null;

    function open() {
      if (!overlay.hidden) { input.focus(); return; }
      lastFocus = document.activeElement;
      overlay.hidden = false;
      document.documentElement.classList.add("search-open");
      held.search = true; onHeldChange();
      requestAnimationFrame(function () { overlay.classList.add("is-open"); input.focus(); });
    }
    function close() {
      if (overlay.hidden) return;
      overlay.classList.remove("is-open");
      overlay.hidden = true;
      document.documentElement.classList.remove("search-open");
      held.search = false; onHeldChange();
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
    window.openSearch = open;

    Array.prototype.forEach.call(document.querySelectorAll("[data-open-search]"), function (b) {
      b.addEventListener("click", open);
    });
    Array.prototype.forEach.call(overlay.querySelectorAll("[data-close-search]"), function (b) {
      b.addEventListener("click", close);
    });
    overlay.addEventListener("click", function (e) {
      if (e.target === overlay || e.target.classList.contains("g-search-inner")) close();
    });

    document.addEventListener("keydown", function (e) {
      if (overlay.hidden) return;
      if (e.key === "Escape") { e.preventDefault(); close(); return; }
      if (e.key !== "Tab") return;
      // keep focus inside the dialog
      var f = Array.prototype.filter.call(
        overlay.querySelectorAll("button, input, a[href]"),
        function (el) { return el.offsetParent !== null; }
      );
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  })();

  /* ---------- cursor dot (mouse only, motion allowed) ---------- */
  (function () {
    var dot   = document.getElementById("g-dot");
    var stage = document.getElementById("stage");
    if (!dot || !stage || reduced) return;
    if (!window.matchMedia || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    var x = -100, y = -100, tx = -100, ty = -100, running = false;
    function tick() {
      x += (tx - x) * 0.18; y += (ty - y) * 0.18;
      dot.style.transform = "translate3d(" + x + "px," + y + "px,0)";
      if (Math.abs(tx - x) > 0.2 || Math.abs(ty - y) > 0.2) requestAnimationFrame(tick);
      else running = false;
    }
    stage.addEventListener("mousemove", function (e) {
      tx = e.clientX; ty = e.clientY;
      if (x < -50) { x = tx; y = ty; }
      dot.classList.add("is-on");
      dot.classList.toggle("is-big", !!e.target.closest(".stage-arrow, .stage-pause, .stage-scroll"));
      if (!running) { running = true; requestAnimationFrame(tick); }
    });
    stage.addEventListener("mouseleave", function () { dot.classList.remove("is-on", "is-big"); });
  })();
})();
