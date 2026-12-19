/* Le Louny — interactions légères, sans dépendance */
(function () {
  "use strict";
  document.documentElement.classList.remove("no-js");

  /* En-tête : ombre au défilement */
  var header = document.querySelector(".site-header");
  var onScroll = function () {
    if (header) header.classList.toggle("is-scrolled", window.scrollY > 8);
  };
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* Menu mobile */
  var toggle = document.querySelector(".nav-toggle");
  var list = document.getElementById("nav-list");
  if (toggle && list) {
    var setOpen = function (open) {
      list.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu");
    };
    toggle.addEventListener("click", function () {
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });
    list.addEventListener("click", function (e) {
      if (e.target.closest("a")) setOpen(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && list.classList.contains("is-open")) {
        setOpen(false);
        toggle.focus();
      }
    });
  }

  /* Apparitions au défilement (respecte prefers-reduced-motion via CSS) */
  var reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("is-in"); });
  }

  /* Horaires : jour courant + statut ouvert/fermé (heure de Paris) */
  var HOURS = {
    0: [],                               // dimanche
    1: [],                               // lundi
    2: [["10:00", "15:00"], ["18:00", "21:00"]],
    3: [["10:00", "15:00"], ["18:00", "21:00"]],
    4: [["10:00", "15:00"], ["18:00", "21:00"]],
    5: [["10:00", "15:00"], ["18:00", "21:00"]],
    6: [["10:00", "21:00"]]
  };
  var statusEl = document.querySelector("[data-status]");
  var table = document.querySelector(".hours");
  if (statusEl || table) {
    var now;
    try {
      var parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Paris", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false
      }).formatToParts(new Date());
      var map = {};
      parts.forEach(function (p) { map[p.type] = p.value; });
      var days = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
      now = { day: days[map.weekday], minutes: parseInt(map.hour, 10) % 24 * 60 + parseInt(map.minute, 10) };
    } catch (err) {
      var d = new Date();
      now = { day: d.getDay(), minutes: d.getHours() * 60 + d.getMinutes() };
    }
    var toMin = function (s) { var a = s.split(":"); return +a[0] * 60 + +a[1]; };

    if (table) {
      var row = table.querySelector('tr[data-day="' + now.day + '"]');
      if (row) row.classList.add("is-today");
    }
    if (statusEl) {
      var slots = HOURS[now.day] || [];
      var open = slots.some(function (s) { return now.minutes >= toMin(s[0]) && now.minutes < toMin(s[1]); });
      var label;
      if (open) {
        var cur = slots.filter(function (s) { return now.minutes >= toMin(s[0]) && now.minutes < toMin(s[1]); })[0];
        label = "Ouvert · jusqu’à " + cur[1].replace(":", "h");
      } else {
        var next = slots.filter(function (s) { return now.minutes < toMin(s[0]); })[0];
        label = next ? "Fermé · ouvre à " + next[0].replace(":", "h") : "Fermé pour le moment";
      }
      statusEl.textContent = label;
      statusEl.classList.add(open ? "is-open" : "is-closed");
    }
  }

  /* Carte : onglet actif selon la section visible */
  var tabs = document.querySelectorAll(".carte-tabs a");
  if (tabs.length && "IntersectionObserver" in window) {
    var byId = {};
    tabs.forEach(function (a) { byId[a.getAttribute("href").slice(1)] = a; });
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          tabs.forEach(function (a) { a.classList.remove("is-active"); a.removeAttribute("aria-current"); });
          var a = byId[entry.target.id];
          if (a) {
            a.classList.add("is-active");
            a.setAttribute("aria-current", "true");
            a.scrollIntoView({ block: "nearest", inline: "center" });
          }
        }
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    document.querySelectorAll(".carte-section").forEach(function (s) { spy.observe(s); });
  }

  /* Impression de la carte */
  var printBtn = document.querySelector("[data-print]");
  if (printBtn) printBtn.addEventListener("click", function () { window.print(); });

  /* Année du pied de page */
  var y = document.querySelector("[data-year]");
  if (y) y.textContent = new Date().getFullYear();
})();
