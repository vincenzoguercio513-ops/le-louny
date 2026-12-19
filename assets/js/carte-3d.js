/* Le Louny : ouvre le montage 3D d'un plat de la carte.
   Le moteur 3D (dish3d.js, environ 150 Ko) n'est téléchargé qu'au premier clic. */
(function () {
  "use strict";
  var dishes = document.querySelectorAll(".dish[data-dish]");
  if (!dishes.length || !window.HTMLDialogElement) {
    document.querySelectorAll(".dish__3d").forEach(function (b) { b.hidden = true; });
    return;
  }

  var dlg = document.createElement("dialog");
  dlg.className = "d3";
  dlg.setAttribute("aria-labelledby", "d3-title");
  dlg.innerHTML =
    '<div class="d3__inner">' +
      '<header class="d3__head"><div><p class="d3__eyebrow">Le montage du plat</p><h2 class="d3__title" id="d3-title"></h2></div>' +
      '<button class="d3__close" type="button" aria-label="Fermer"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg></button></header>' +
      '<div class="d3__stage"><canvas class="d3__canvas" tabindex="0" aria-label="Plat en 3D : glissez ou utilisez les flèches du clavier pour le faire tourner"></canvas>' +
        '<p class="d3__loading">Mise en place…</p><p class="d3__hint" aria-hidden="true">Glissez pour faire tourner</p></div>' +
      '<div class="d3__side"><ol class="d3__steps"></ol>' +
        '<p class="d3__price"></p>' +
        '<button class="btn btn--chalk d3__replay" type="button">Rejouer le montage</button></div>' +
    '</div>';
  document.body.appendChild(dlg);

  var title = dlg.querySelector(".d3__title"), list = dlg.querySelector(".d3__steps"), price = dlg.querySelector(".d3__price");
  var stage = dlg.querySelector(".d3__stage"), canvas = dlg.querySelector(".d3__canvas"), loading = dlg.querySelector(".d3__loading");
  var engine = null, opener = null;

  function progress(active, done) {
    var items = list.children;
    for (var i = 0; i < items.length; i++) {
      items[i].classList.toggle("is-done", i < active || (done && i === active));
      items[i].classList.toggle("is-active", i === active && !done);
      items[i].classList.toggle("is-on", i <= active);
    }
    dlg.classList.toggle("is-done", !!done);
  }

  function show(li) {
    opener = li.querySelector(".dish__3d") || li;
    title.textContent = li.querySelector(".dish__name").textContent;
    price.textContent = li.querySelector(".dish__price").textContent;
    list.innerHTML = "";
    loading.hidden = false;
    loading.textContent = "Mise en place…";
    if (!dlg.open) dlg.showModal();
    document.documentElement.classList.add("d3-open");
    var key = li.getAttribute("data-dish");
    var ready = engine ? Promise.resolve(engine) : import("./dish3d.js").then(function (m) { engine = m; return m; });
    ready.then(function (m) {
      if (!m.supported()) { loading.textContent = "Votre navigateur ne permet pas d’afficher la 3D."; return; }
      m.steps(key).forEach(function (label) {
        var item = document.createElement("li");
        item.textContent = label;
        list.appendChild(item);
      });
      loading.hidden = true;
      m.open(key, { canvas: canvas, stage: stage, onProgress: progress });
    }).catch(function () { loading.textContent = "Le montage n’a pas pu être chargé. Réessayez dans un instant."; });
  }

  document.addEventListener("click", function (e) {
    var li = e.target.closest(".dish[data-dish]");
    if (!li || e.target.closest("a")) return;
    show(li);
  });
  dlg.querySelector(".d3__close").addEventListener("click", function () { dlg.close(); });
  dlg.querySelector(".d3__replay").addEventListener("click", function () { if (engine) engine.replay(); });
  dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener("close", function () {
    if (engine) engine.close();
    document.documentElement.classList.remove("d3-open");
    if (opener) opener.focus();
  });
})();
