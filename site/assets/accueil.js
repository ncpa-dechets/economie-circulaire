/* Accueil et modèle de page commun aux six étapes (contenu dans etapes.js). */
"use strict";
(() => {
  const D = window.DONNEES, RAMPE = ["#EEF0E6", "#CDD4B4", "#A3AF82", "#74834F", "#434E2B"];

  /* La boucle : six arcs dont la couleur dit ce que l'on sait mesurer */
  function boucle(h) {
    const L = h.clientWidth, etroit = L < 520, r = etroit ? 74 : 142, ep = etroit ? 24 : 34, H = etroit ? 270 : 420, cx = L / 2, cy = H / 2;
    const pt = (deg, ray) => [cx + ray * Math.cos(deg * Math.PI / 180), cy + ray * Math.sin(deg * Math.PI / 180)].map(v => v.toFixed(1)).join(",");
    const svg = el("svg", { class: "g boucle", viewBox: `0 0 ${L} ${H}`, height: H, role: "group", "aria-label": "Les six étapes de l'économie circulaire" });
    ETAPES.forEach((e, i) => {
      const m = -60 + i * 60, d0 = m - 28, d1 = m + 24, ri = r - ep / 2, re = r + ep / 2, c = SAVOIR[e.savoir][1], droite = i < 3;
      const arc = el("path", { class: "arc", d: `M${pt(d0, re)}A${re},${re} 0 0 1 ${pt(d1, re)}L${pt(d1 + 6, r)}L${pt(d1, ri)}A${ri},${ri} 0 0 0 ${pt(d0, ri)}L${pt(d0 + 6, r)}Z`, fill: c || "transparent", stroke: c ? "none" : "#7B8463", "stroke-width": 1.5, "stroke-dasharray": c ? null : "5 4" });
      const [nx, ny] = pt(m + 1, r).split(",").map(Number), anc = droite ? "start" : "end";
      const [tx, ty] = pt(m, re + (etroit ? 10 : 18)).split(",").map(Number).map((v, k) => i % 3 === 1 ? v : v + (k ? (i === 0 || i === 5 ? -8 : 14) : (droite ? 1 : -1) * (etroit ? 2 : 14)));
      const lien = document.createElementNS("http://www.w3.org/2000/svg", "a");
      lien.setAttribute("href", "#" + e.id);
      lien.append(arc, el("text", { x: nx, y: ny + 6, "text-anchor": "middle", class: "num", style: `fill:${e.savoir === "mesure" ? "#fff" : "#1B211F"}` }, String(i + 1)),
        el("text", { x: tx, y: ty + (etroit ? 5 : 0), "text-anchor": anc, class: "nom" }, e.nom), ...(etroit ? [] : [el("text", { x: tx, y: ty + 21, "text-anchor": anc }, e.cle)]));
      svg.append(lien);
    });
    (etroit ? ["Garder les", "ressources", "en usage"] : ["Garder les ressources", "en usage", "le plus longtemps", "possible"]).forEach((t, i, l) => svg.append(el("text", { x: cx, y: cy + 6 + (i - (l.length - 1) / 2) * (etroit ? 19 : 25), "text-anchor": "middle", class: "centre" }, t)));
    h.replaceChildren(svg);
  }

  /* Carte de points, ou communes colorées par classes */
  function carte(h, { points, fiche, valeur, bornes, unite }) {
    if (!window.L) { h.textContent = "La carte n'a pas pu se charger."; return; }
    const map = L.map(h, { zoomControl: false, scrollWheelZoom: false, minZoom: 8 }), toile = document.createElement("canvas");
    L.control.zoom({ position: "topright", zoomInTitle: "Zoomer", zoomOutTitle: "Dézoomer" }).addTo(map); map.attributionControl.setPrefix(false);
    const parCode = new Map(D.communes.map(c => [c.code, c])), classe = v => bornes.filter(b => v >= b).length - 1, teintes = bornes && bornes.map((_, i) => RAMPE[Math.round(i * (RAMPE.length - 1) / (bornes.length - 1))]);
    const texte = c => `${c.nom} : ${nb(valeur(c))} ${valeur(c) < 2 ? unite.replace(/s$/, "") : unite}`;
    const contours = L.geoJSON(D.contours, points ? { style: { color: "#566163", weight: 1, fill: false }, interactive: false } : {
      style: g => ({ color: "#7B8463", weight: 1, fillColor: teintes[classe(valeur(parCode.get(g.properties.code_insee)))], fillOpacity: .88 }),
      onEachFeature: (g, couche) => couche.bindTooltip(texte(parCode.get(g.properties.code_insee)).replace(/[<>&]/g, ""), { sticky: true }).on({ mouseover: () => couche.setStyle({ weight: 3, color: "#1B211F" }).bringToFront(), mouseout: () => couche.setStyle({ weight: 1, color: "#7B8463" }) }) });
    const cadrer = () => { if (!h.isConnected) return; map.invalidateSize(); map.fitBounds(contours.getBounds(), { padding: [6, 6], animate: false }); };
    cadrer();
    if (window.maplibregl && L.maplibreGL && (toile.getContext("webgl2") || toile.getContext("webgl"))) L.maplibreGL({ style: "https://tiles.openfreemap.org/styles/positron", attribution: '<a href="https://openfreemap.org">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
    contours.addTo(map);
    for (const l of points || []) if (l.place) L.circleMarker([l.lat, l.lon], { radius: 7.5, color: "#fff", weight: 2, fillColor: l.couleur, fillOpacity: 1 })
      .bindPopup(() => el("div", {}, ...fiche(l).filter(Boolean).map((t, i) => el(i ? "p" : "b", {}, t)))).addTo(map);
    requestAnimationFrame(cadrer);
    return map;
  }
  const classes = ({ bornes, valeur }) => {
    const max = Math.max(...D.communes.map(valeur));
    return bornes.map((b, i) => [i === bornes.length - 1 ? (max > b ? `${nb(b)} à ${nb(max)}` : nb(b)) : bornes[i + 1] - 1 > b ? `${nb(b)} à ${nb(bornes[i + 1] - 1)}` : nb(b), RAMPE[Math.round(i * (RAMPE.length - 1) / (bornes.length - 1))]]);
  };

  const niveau = s => el("span", { class: "niveau" }, el("i", { class: s }), SAVOIR[s][0]);
  const legende = (l, rond) => el("div", { class: "leg" }, ...l.map(([n, c]) => el("span", {}, el("i", { style: `background:${c}${rond ? ";border-radius:50%" : ""}` }), n)));

  /* Un graphique ou une carte, avec son unité, sa légende et son éventuel choix de population */
  function figure(f, redessins, cartes) {
    const hote = el("div", { class: f.carte ? "plan" : null }), tete = [];
    let choix = f.choix && f.choix[0][0];
    if (f.unite) tete.push(el("p", { class: "unite" }, f.unite));
    if (f.choix) tete.push(el("div", { class: "seg", role: "group", "aria-label": "Population de référence" }, ...f.choix.map(([k, n]) => el("button", { type: "button", "aria-pressed": String(k === choix), onclick: e => { choix = k; e.currentTarget.parentNode.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b === e.currentTarget)); f.dessin(hote, choix); } }, n))));
    if (f.legende) tete.push(legende(f.legende, !!f.carte));
    if (f.carte?.valeur) tete.push(legende(classes(f.carte)));
    if (f.carte) cartes.push(() => carte(hote, f.carte)); else redessins.push(() => f.dessin(hote, choix));
    return [...tete, hote, ...(f.note ? [el("p", { class: "note" }, f.note)] : [])];
  }

  function accueil(m) {
    const fig = el("div");
    m.append(el("section", { class: "ouverture" }, el("div", { class: "large" },
      el("div", {}, el("h1", {}, "Où en est l'économie circulaire sur notre territoire ?"),
        el("p", {}, "Produire autrement, partager, réparer, coopérer : l'économie circulaire commence bien avant le recyclage. Cet observatoire suit six étapes et indique, pour chacune, ce que l'on sait et ce qui reste à découvrir.")),
      el("figure", {}, fig, el("div", { class: "savoir" }, ...Object.entries(SAVOIR).map(([k, [n]]) => el("span", {}, el("i", { class: k }), n)))))),
      el("section", { class: "large questions" }, el("h2", {}, "Une question par étape"), el("ol", {}, ...ETAPES.map((e, i) => el("li", {}, el("a", { class: "q", href: "#" + e.id },
        el("span", { class: "n" }, String(i + 1)), el("div", {}, el("h3", {}, e.q), el("p", {}, e.r), niveau(e.savoir)), e.mini()))))),
      el("section", { class: "large libre" }, el("h3", {}, "Explorer les données"), el("p", {}, "La carte des lieux, le détail par filière et par commune, les chiffres des déchets et les fichiers à télécharger restent accessibles dans un ", el("a", { href: "explorer.html" }, "espace séparé"), ".")));
    boucle(fig);
    return { redessiner: () => boucle(fig), cartes: [] };
  }

  function etape(m, e, i) {
    // La colonne « Ce que fait NCPA » apparaît dès qu'une piste de l'étape a un troisième texte dans etapes.js
    const faits = e.implique.some(p => p[2]);
    const redessins = [], cartes = [], voisine = (v, sens) => v ? el("a", { href: "#" + v.id }, el("small", {}, sens), el("b", {}, v.q)) : el("a", { href: "#accueil" }, el("small", {}, "Retour"), el("b", {}, "Les six étapes"));
    m.append(el("section", { class: "large question" }, el("p", { class: "rang" }, `Étape ${i + 1} : ${e.nom.toLowerCase()}`), el("h1", {}, e.q), el("p", { class: "reponse" }, e.reponse), niveau(e.savoir)),
      el("section", { class: "preuve" }, el("div", { class: "large" }, el("h2", {}, e.preuve.titre), ...figure(e.preuve, redessins, cartes))),
      ...e.blocs.map(b => el("section", { class: "large pourquoi" }, el("div", { class: "txt" }, el("h2", {}, b.titre), ...b.textes.map(t => el("p", {}, t))), el("div", {}, ...figure(b, redessins, cartes)))),
      el("div", { class: "large" }, el("aside", { class: "attention" }, el("h2", {}, e.attention[0]), el("p", {}, e.attention[1]))),
      el("section", { class: "large suite" }, el("h2", {}, "Ce que cela implique"), el("p", { class: "unite" }, "Ces pistes ouvrent la discussion. Elles n'engagent pas la collectivité."),
        tableau(["Enjeu", "Piste à discuter", ...(faits ? ["Ce que fait NCPA"] : [])], e.implique.map(([x, y, fait]) => [x, y, ...(faits ? [fait || "–"] : [])]))),
      el("section", { class: "large methode" }, el("details", {}, el("summary", {}, "Sources et précautions"), el("ul", {}, ...e.sources.map(s => el("li", {}, s))))),
      el("nav", { class: "large voisins", "aria-label": "Étapes voisines" }, voisine(ETAPES[i - 1], "Étape précédente"), voisine(ETAPES[i + 1], "Étape suivante")));
    redessins.forEach(f => f());
    return { redessiner: () => redessins.forEach(f => f()), cartes: cartes.map(f => f()).filter(Boolean) };
  }

  // Anciennes adresses du site : elles mènent à la page « Explorer les données »
  if (["#synthese", "#carte", "#dechets", "#economie", "#methode"].includes(location.hash)) { location.replace("explorer.html" + location.hash); return; }

  let page;
  function afficher() {
    if (location.hash === "#contenu") return;
    const i = ETAPES.findIndex(e => "#" + e.id === location.hash), m = document.getElementById("contenu"), fil = document.getElementById("fil");
    page?.cartes.forEach(c => c.remove());
    fil.hidden = i < 0;
    fil.replaceChildren(el("ol", {}, ...ETAPES.map((e, k) => el("li", { class: k === i ? "ici" : null }, el("a", { href: "#" + e.id, "aria-current": k === i ? "page" : null, "aria-label": e.nom }, `${k + 1}. ${e.nom}`)))));
    m.replaceChildren(); bulle.cacher(); scrollTo(0, 0);
    document.title = (i < 0 ? "" : ETAPES[i].nom + " – ") + "Observatoire de l'économie circulaire";
    page = i < 0 ? accueil(m) : etape(m, ETAPES[i], i);
  }
  document.getElementById("pied").textContent = `Données ouvertes collectées le ${new Date(D.collecte_le + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}.`;
  addEventListener("hashchange", afficher);
  let w = innerWidth, t; addEventListener("resize", () => { if (innerWidth === w) return; w = innerWidth; clearTimeout(t); t = setTimeout(() => page.redessiner(), 150); });
  afficher();
})();
