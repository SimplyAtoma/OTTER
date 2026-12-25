/* Theme switcher: Auto (follow system), Light, Dark.
   Plain script loaded from <head> so the saved theme applies before first paint.
   No inline code, so it works under script-src 'self'. */
(function () {
  "use strict";
  var KEY = "otter-theme";
  var root = document.documentElement;

  function read() {
    try {
      var v = window.localStorage.getItem(KEY);
      return v === "light" || v === "dark" ? v : "system";
    } catch (e) {
      return "system";
    }
  }

  function save(choice) {
    try {
      if (choice === "system") window.localStorage.removeItem(KEY);
      else window.localStorage.setItem(KEY, choice);
    } catch (e) { /* storage unavailable: the choice just won't persist */ }
  }

  function apply(choice) {
    if (choice === "light" || choice === "dark") root.setAttribute("data-theme", choice);
    else root.removeAttribute("data-theme");
  }

  function syncButtons(choice) {
    var buttons = document.querySelectorAll("[data-theme-choice]");
    for (var i = 0; i < buttons.length; i++) {
      var on = buttons[i].getAttribute("data-theme-choice") === choice;
      buttons[i].setAttribute("aria-checked", on ? "true" : "false");
      buttons[i].tabIndex = on ? 0 : -1;
    }
  }

  var current = read();
  apply(current);

  document.addEventListener("DOMContentLoaded", function () {
    syncButtons(current);
    var group = document.querySelector(".themeSwitch");
    if (!group) return;

    function choose(choice) {
      if (choice === current) return;
      current = choice;
      root.classList.add("themeFade");          // cross-fade colors, then remove
      apply(choice);
      save(choice);
      syncButtons(choice);
      window.setTimeout(function () { root.classList.remove("themeFade"); }, 400);
    }

    group.addEventListener("click", function (e) {
      var b = e.target.closest("[data-theme-choice]");
      if (b) choose(b.getAttribute("data-theme-choice"));
    });

    // Arrow keys move between the three options, like a native radio group
    group.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      var order = ["system", "light", "dark"];
      var i = order.indexOf(current) + (e.key === "ArrowRight" ? 1 : -1);
      var next = order[(i + order.length) % order.length];
      choose(next);
      var target = group.querySelector('[data-theme-choice="' + next + '"]');
      if (target) target.focus();
      e.preventDefault();
    });
  });
})();
