/* Toutes les ouvertures, version installable : mode hors ligne (service worker sw.js) et bouton « Installer l'appli »
   (« Partager l'appli » une fois installée). Ajouté par construire-site.js ; l'artifact Claude ne l'a pas. */
(() => {
  "use strict";
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const android = /Android/.test(ua), samsung = /SamsungBrowser/.test(ua), firefox = /Firefox\//.test(ua);
  const enAppli = () => matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches || navigator.standalone === true;
  const adresse = () => location.origin + location.pathname.replace(/index\.html$/, "");
  const $ = (id) => document.getElementById(id);
  let invite = null, avant = null;

  /* Le panneau d'installation */
  const fond = document.createElement("div");
  fond.className = "inst-fond";
  fond.hidden = true;
  fond.innerHTML = '<div class="inst-boite" role="dialog" aria-modal="true" aria-labelledby="inst-t"><h2 id="inst-t"></h2><div id="inst-c"></div>'
    + '<p class="inst-act"><button type="button" class="inst-b prim" id="inst-p">Envoyer l\'appli à un ami</button><button type="button" class="inst-b" id="inst-f">Fermer</button></p>'
    + '<p id="inst-i" class="inst-i" aria-live="polite"></p></div>';
  document.body.appendChild(fond);

  function etapes() {
    if (invite) return '<p><button type="button" class="inst-b prim" id="inst-go">Installer maintenant</button></p>';
    if (ios) return "<ol><li>Ouvre cette page dans <b>Safari</b>.</li><li>Touche le bouton <b>Partager</b> : le carré avec une flèche vers le haut (sur les iPhone récents, il est dans le menu <b>•••</b>).</li><li>Choisis <b>« Sur l'écran d'accueil »</b>, puis <b>Ajouter</b>.</li></ol>";
    if (android && samsung) return "<ol><li>Touche le menu <b>≡</b> en bas de l'écran.</li><li>Choisis <b>« Ajouter page à »</b>, puis <b>« Écran d'accueil »</b>.</li></ol>";
    if (android && firefox) return "<ol><li>Touche le menu <b>⋮</b>.</li><li>Choisis <b>« Installer »</b> (ou « Ajouter à l'écran d'accueil »).</li></ol>";
    if (android) return "<ol><li>Ouvre cette page dans <b>Chrome</b>.</li><li>Touche le menu <b>⋮</b>, en haut à droite.</li><li>Choisis <b>« Installer l'application »</b> (ou « Ajouter à l'écran d'accueil »).</li></ol>";
    return "<p>Sur un ordinateur, avec Chrome ou Edge : clique sur l'icône d'installation à droite de la barre d'adresse, ou menu <b>⋮</b> → <b>« Installer Toutes les ouvertures »</b>.</p><p>Sur un téléphone : ouvre cette adresse dans Safari (iPhone) ou Chrome (Android), puis touche <b>Installer l'appli</b> en haut de la page.</p>";
  }
  function remplir() {
    const ok = enAppli();
    $("inst-t").textContent = ok ? "Partager l'appli" : "Installer l'appli";
    $("inst-c").innerHTML = ok
      ? "<p>L'appli est installée sur cet appareil : elle marche même sans connexion.</p><p>Pour la donner à quelqu'un, envoie-lui le lien : il l'ouvre, puis touche « Installer l'appli » en haut de la page. C'est gratuit et sans compte.</p>"
      : "<p>Une fois installée, l'appli a son icône sur l'écran d'accueil, s'ouvre en plein écran et marche sans connexion (sauf pour récupérer tes parties chess.com).</p>" + etapes() + "<p>Pour la donner à quelqu'un : envoie-lui le lien, il fait pareil. C'est gratuit et sans compte.</p>";
    const go = $("inst-go");
    if (go) go.addEventListener("click", async () => {
      const e = invite;
      if (!e) return;
      invite = null;
      try { await e.prompt(); await e.userChoice; } catch (x) {}
      remplir();
    });
    $("inst-i").textContent = "";
  }
  function ouvrir() { avant = document.activeElement; remplir(); fond.hidden = false; $("inst-f").focus(); }
  function fermer() { fond.hidden = true; if (avant && avant.focus) avant.focus(); }
  $("inst-f").addEventListener("click", fermer);
  fond.addEventListener("click", (e) => { if (e.target === fond) fermer(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !fond.hidden) fermer(); });
  $("inst-p").addEventListener("click", async () => {
    const d = { title: "Toutes les ouvertures", text: "Une appli gratuite pour apprendre les ouvertures d'échecs (3 865 variantes, marche sans connexion). Ouvre le lien, puis « Installer l'appli » :", url: adresse() };
    if (navigator.share) { try { await navigator.share(d); return; } catch (e) { if (e && e.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(d.url); $("inst-i").textContent = "Lien copié : colle-le dans un message. " + d.url; }
    catch (e) { $("inst-i").textContent = "Envoie ce lien : " + d.url; }
  });

  /* Le bouton, en haut à droite */
  const b = document.createElement("button");
  b.type = "button";
  b.id = "installer";
  b.className = "inst";
  const etiquette = () => { b.textContent = enAppli() ? "Partager l'appli" : "Installer l'appli"; };
  etiquette();
  const tete = document.querySelector(".tete-d");
  if (tete) tete.prepend(b);
  b.addEventListener("click", ouvrir);
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); invite = e; if (!fond.hidden) remplir(); });
  window.addEventListener("appinstalled", () => { invite = null; etiquette(); if (!fond.hidden) remplir(); });
  try { matchMedia("(display-mode: standalone)").addEventListener("change", etiquette); } catch (e) {}

  /* Hors ligne : le service worker garde tous les fichiers de l'appli sur l'appareil */
  if ("serviceWorker" in navigator && (location.protocol === "https:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) {
    const deja = !!navigator.serviceWorker.controller;
    let vu = false;
    navigator.serviceWorker.register("sw.js").catch(() => {});
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (deja && !vu) { vu = true; nouvelle(); } });
  }
  /* Appli installée : demander que sa progression et ses parties ne soient jamais effacées pour faire de la place */
  if (enAppli() && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  /* Une nouvelle version s'est installée en arrière-plan */
  function nouvelle() {
    const x = document.createElement("div");
    x.className = "inst-maj";
    x.setAttribute("role", "status");
    x.innerHTML = "<span>Nouvelle version de l'appli prête.</span><button type=\"button\" class=\"inst-b prim\">Recharger</button>";
    x.querySelector("button").addEventListener("click", () => location.reload());
    document.body.appendChild(x);
  }
})();
