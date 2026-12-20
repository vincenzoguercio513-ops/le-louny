/* Le Louny : consentement Google Maps (RGPD, recommandations CNIL)
   Rien n'est chargé depuis Google tant que le visiteur n'a pas accepté.
   L'accord est gardé 6 mois et peut être retiré depuis le pied de page. */
(function () {
  "use strict";
  var KEY = "louny-consent-maps";
  var MAX_AGE = 1000 * 60 * 60 * 24 * 182; // 6 mois

  function hasConsent() {
    try {
      var c = JSON.parse(localStorage.getItem(KEY) || "null");
      return !!(c && c.maps === true && Date.now() - c.date < MAX_AGE);
    } catch (e) { return false; }
  }
  function store(value) {
    try {
      if (value) localStorage.setItem(KEY, JSON.stringify({ maps: true, date: Date.now() }));
      else localStorage.removeItem(KEY);
    } catch (e) {}
  }

  var boxes = document.querySelectorAll("[data-consent-src]");
  var revokes = document.querySelectorAll('[data-consent="revoke"]');
  var status = document.querySelector("[data-consent-status]");

  function load() {
    boxes.forEach(function (box) {
      if (box.querySelector("iframe")) return;
      var iframe = document.createElement("iframe");
      iframe.src = box.getAttribute("data-consent-src");
      iframe.title = box.getAttribute("data-consent-title") || "Google Maps";
      iframe.loading = "lazy";
      iframe.referrerPolicy = "no-referrer-when-downgrade";
      iframe.allowFullscreen = true;
      box.innerHTML = "";
      box.appendChild(iframe);
      box.classList.add("is-loaded");
    });
    revokes.forEach(function (el) { el.hidden = false; });
    document.querySelectorAll('[data-consent-hide-when="on"]').forEach(function (el) { el.hidden = true; });
    if (status) status.innerHTML = "Plan Google Maps : <strong>accepté</strong>.";
  }

  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-consent]");
    if (!t) return;
    var action = t.getAttribute("data-consent");
    if (action === "accept") { store(true); load(); }
    else if (action === "revoke") { store(false); window.location.reload(); }
  });

  if (hasConsent()) load();
})();
