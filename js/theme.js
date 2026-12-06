/* Shared page palette: five colour themes plus a brightness slider.
   Needs a trigger button #theme-toggle on the page; builds its own panel.
   Choices persist in localStorage ("gospel-theme", "page-brightness") and are
   applied before first paint by the small inline script in each page's <head>. */
(function () {
  "use strict";

  var THEMES = [
    { id: "dark",     label: "Dark",           bg: "#000000", fg: "#ecebe7" },
    { id: "light",    label: "Light",          bg: "#f6f5f2", fg: "#15171d" },
    { id: "darkblue", label: "Dark blue",      bg: "#0d1b2e", fg: "#e4ebf5" },
    { id: "navy",     label: "Navy blue",      bg: "#0b1240", fg: "#e9ebf8" },
    { id: "eye",      label: "Eye protection", bg: "#f3e9d2", fg: "#3d3324" }
  ];
  var DEFAULT_THEME = "dark";
  var B_MIN = 50, B_MAX = 120, B_DEFAULT = 100;

  var root = document.documentElement;
  var trigger = document.getElementById("theme-toggle");

  function stored(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function store(key, v) { try { localStorage.setItem(key, v); } catch (e) { /* private mode */ } }
  function valid(id) { return THEMES.some(function (t) { return t.id === id; }); }

  var theme = stored("gospel-theme");
  if (!valid(theme)) theme = DEFAULT_THEME;          // old "system" values land here
  var bright = parseInt(stored("page-brightness"), 10);
  if (!(bright >= B_MIN && bright <= B_MAX)) bright = B_DEFAULT;

  var meta = document.querySelector('meta[name="theme-color"]');

  function applyTheme(id) {
    theme = id;
    root.setAttribute("data-theme", id);
    var t = THEMES.filter(function (x) { return x.id === id; })[0];
    if (meta && t) meta.setAttribute("content", t.bg);
  }
  function applyBright(v) {
    bright = v;
    root.style.setProperty("--bright", (v / 100).toString());
    root.classList.toggle("is-dimmed", v !== 100);
  }
  applyTheme(theme);
  applyBright(bright);

  if (!trigger) return;

  /* ---------- panel ---------- */
  var panel = document.createElement("div");
  panel.className = "palette";
  panel.id = "palette";
  panel.hidden = true;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Page colour and brightness");

  var html = '<p class="palette-h" id="palette-colour">Colour</p>' +
    '<div class="palette-swatches" role="radiogroup" aria-labelledby="palette-colour">';
  THEMES.forEach(function (t) {
    html += '<button type="button" class="palette-sw" role="radio" data-theme-choice="' + t.id + '">' +
      '<span class="palette-chip" style="background:' + t.bg + ';color:' + t.fg + '">Aa</span>' +
      '<span class="palette-name">' + t.label + '</span></button>';
  });
  html += '</div>' +
    '<div class="palette-row"><label class="palette-h" for="palette-bright">Brightness</label>' +
    '<output class="palette-val" id="palette-val" for="palette-bright"></output></div>' +
    '<input class="palette-range" type="range" id="palette-bright" min="' + B_MIN + '" max="' + B_MAX + '" step="5">' +
    '<button type="button" class="palette-reset" id="palette-reset">Reset</button>';
  panel.innerHTML = html;
  document.body.appendChild(panel);

  var swatches = Array.prototype.slice.call(panel.querySelectorAll(".palette-sw"));
  var range = panel.querySelector("#palette-bright");
  var out = panel.querySelector("#palette-val");

  function sync() {
    swatches.forEach(function (b) {
      var on = b.getAttribute("data-theme-choice") === theme;
      b.setAttribute("aria-checked", on ? "true" : "false");
      b.tabIndex = on ? 0 : -1;
    });
    range.value = bright;
    out.textContent = bright + "%";
  }
  sync();

  swatches.forEach(function (b, i) {
    b.addEventListener("click", function () {
      applyTheme(b.getAttribute("data-theme-choice"));
      store("gospel-theme", theme);
      sync();
    });
    b.addEventListener("keydown", function (e) {
      var d = (e.key === "ArrowRight" || e.key === "ArrowDown") ? 1 : (e.key === "ArrowLeft" || e.key === "ArrowUp") ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      var n = swatches[(i + d + swatches.length) % swatches.length];
      n.click(); n.focus();
    });
  });
  range.addEventListener("input", function () {
    applyBright(parseInt(range.value, 10));
    store("page-brightness", bright);
    sync();
  });
  panel.querySelector("#palette-reset").addEventListener("click", function () {
    applyTheme(DEFAULT_THEME); applyBright(B_DEFAULT);
    store("gospel-theme", theme); store("page-brightness", bright);
    sync();
  });

  /* ---------- open / close ---------- */
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-controls", "palette");
  trigger.setAttribute("aria-expanded", "false");
  trigger.setAttribute("aria-label", "Page colour and brightness");
  var label = document.getElementById("tt-label");
  if (label) label.textContent = "Palette";

  function place() {
    var r = trigger.getBoundingClientRect();
    var w = panel.offsetWidth;
    var left = Math.min(Math.max(12, r.left + r.width / 2 - w / 2), window.innerWidth - w - 12);
    panel.style.left = left + "px";
    panel.style.top = (r.bottom + 12) + "px";
  }
  function open() {
    panel.hidden = false;
    place();
    trigger.setAttribute("aria-expanded", "true");
    var cur = panel.querySelector('[aria-checked="true"]');
    if (cur) cur.focus();
  }
  function close(refocus) {
    if (panel.hidden) return;
    panel.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    if (refocus) trigger.focus();
  }
  trigger.addEventListener("click", function (e) {
    e.stopPropagation();
    if (panel.hidden) open(); else close(false);
  });
  document.addEventListener("click", function (e) {
    if (!panel.hidden && !panel.contains(e.target)) close(false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !panel.hidden) { e.stopPropagation(); close(true); }
  }, true);
  window.addEventListener("resize", function () { if (!panel.hidden) place(); });
  window.addEventListener("scroll", function () { if (!panel.hidden) place(); }, { passive: true });
})();
