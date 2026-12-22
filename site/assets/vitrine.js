/* Grande carte d'ouverture d'une étape : catégories à icônes, filtre, regroupement des lieux proches. */
"use strict";

/* Fond de carte commun à toutes les cartes des étapes */
function socle(h, options) {
  const map = L.map(h, { zoomControl: false, scrollWheelZoom: false, minZoom: 8, maxZoom: 18, ...options }), toile = document.createElement("canvas");
  L.control.zoom({ position: "topright", zoomInTitle: "Zoomer", zoomOutTitle: "Dézoomer" }).addTo(map); map.attributionControl.setPrefix(false);
  const fond = () => { if (window.maplibregl && L.maplibreGL && (toile.getContext("webgl2") || toile.getContext("webgl"))) L.maplibreGL({ style: "https://tiles.openfreemap.org/styles/positron", attribution: '<a href="https://openfreemap.org">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map); };
  return { map, fond };
}

/* Icônes au trait, d'après la collection libre Feather (licence MIT) */
const ICONES = {
  tout: ["M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z", "M12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"],
  reparer: ["M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"],
  recyclerie: ["M23 4v6h-6", "M1 20v-6h6", "M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"],
  occasion: ["M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z", "M7 7h.01"],
  livres: ["M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z", "M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"],
  louer: ["M5.5 21a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z", "M18.5 21a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z", "M12 17.5V14l-3-3 4-3 2 3h2", "M15 5h.01"]
};
const icone = id => el("svg", { class: "ico", viewBox: "0 0 24 24", "aria-hidden": "true" }, ...ICONES[id].map(d => el("path", { d })));

/* v = { categories: [{ id, nom, sous, couleur, test }], lieux }. Un lieu porte l'icône de la première catégorie qui lui convient,
   mais il est compté dans chacune : le total des catégories dépasse donc le nombre de lieux. */
function vitrine(v) {
  const TOUT = { id: "tout", nom: "Tous les lieux", couleur: "#1B211F", test: () => true }, choixPossibles = [TOUT, ...v.categories];
  const lieux = v.lieux.map(l => ({ ...l, cat: v.categories.find(c => c.test(l)) })), pluriel = n => `${nb(n)} lieu${n > 1 ? "x" : ""}`;
  const plan = el("div", { class: "plan", role: "region", "aria-label": "Carte des lieux" }), etat = el("p", { class: "note", role: "status" });
  let actif = TOUT, tracer = () => {};
  const boutons = choixPossibles.map(c => el("button", { type: "button", class: "cat", style: `--c:${c.couleur}`, "aria-pressed": String(c === actif), onclick: () => choisir(c === actif ? TOUT : c) },
    el("span", { class: "rond" }, icone(c.id)), el("span", { class: "nom" }, el("b", {}, c.nom), c.sous ? el("small", {}, c.sous) : null), el("span", { class: "nb" }, nb(lieux.filter(c.test).length))));

  function choisir(c) {
    actif = c;
    boutons.forEach((b, i) => b.setAttribute("aria-pressed", String(choixPossibles[i] === c)));
    const vus = lieux.filter(c.test), hors = vus.filter(l => !l.place).length;
    etat.textContent = `${pluriel(vus.length - hors)} sur la carte.` + (hors ? ` ${pluriel(hors)} en plus, dont la position est erronée dans la base ADEME.` : "") + (c === TOUT ? " Un lieu qui propose plusieurs services est compté dans chaque catégorie." : "");
    tracer(true);
  }

  function demarrer() {
    if (!window.L) { plan.textContent = "La carte n'a pas pu se charger."; choisir(TOUT); return; }
    const { map, fond } = socle(plan, { zoomSnap: .25 }), calque = L.layerGroup();
    const contours = L.geoJSON(window.DONNEES.contours, { style: { color: "#7B8463", weight: 1, fillColor: "#B1B993", fillOpacity: .22 }, interactive: false }), limites = contours.getBounds();
    // Voile clair hors du territoire : un grand cadre percé par les communes
    const trous = window.DONNEES.contours.features.flatMap(f => (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates).map(p => p[0].map(([x, y]) => [y, x])));
    const voile = L.polygon([[[40, -12], [40, 12], [56, 12], [56, -12]], ...trous], { stroke: false, fillColor: "#F6F4EF", fillOpacity: .72, interactive: false });
    const cadrer = () => { if (!plan.isConnected) return; map.invalidateSize(); map.fitBounds(limites, { padding: [14, 14], animate: false }); };
    cadrer(); fond(); voile.addTo(map); contours.addTo(map); calque.addTo(map);

    const fiche = l => el("div", { class: "fiche", style: `--c:${l.cat.couleur}` }, el("span", { class: "rond" }, icone(l.cat.id)), el("div", {}, el("b", {}, l.nom), el("p", {}, [l.adresse, l.ville].filter(Boolean).join(", ")),
      el("p", { class: "gestes" }, ...l.gestes.map(g => el("span", {}, window.DONNEES.libelles.gestes[g].nom))), el("p", {}, l.objets.join(", ")),
      /^https?:/.test(l.web) ? el("p", {}, el("a", { href: l.web, target: "_blank", rel: "noopener" }, "Site internet")) : null));
    const repere = (l, decalage) => {
      const t = l.cat.id === "recyclerie" ? 40 : 32, c = actif === TOUT || actif.id === l.cat.id ? l.cat : actif;
      return L.marker([l.lat, l.lon], { title: l.nom, alt: `${l.nom}, ${l.ville}`, zIndexOffset: t, icon: L.divIcon({ className: "repere", iconSize: [t, t], iconAnchor: [t / 2 - decalage, t / 2], popupAnchor: [decalage, -t / 2], html: el("span", { class: "rond", style: `--c:${c.couleur}` }, icone(c.id)) }) }).bindPopup(() => fiche(l), { maxWidth: 300 });
    };
    const rayon = g => g.lieux.length > 1 ? 21 + Math.min(12, g.lieux.length / 2) : g.lieux[0].cat.id === "recyclerie" ? 20 : 16;
    // Groupe : un anneau partagé entre les catégories présentes, avec le nombre de lieux au centre
    const groupe = g => {
      const cats = v.categories.map(c => [c, g.lieux.filter(l => (actif === TOUT ? l.cat : actif) === c).length]).filter(x => x[1]), n = g.lieux.length, t = 2 * rayon(g);
      let a = 0; const parts = cats.map(([c, k]) => { const d = a; a += k / n * 100; return `${c.couleur} ${d}% ${a}%`; });
      const texte = `${pluriel(n)} : ${cats.map(([c, k]) => `${c.nom.toLowerCase()} ${k}`).join(", ")}. Cliquer pour zoomer.`;
      return L.marker(g.centre, { title: texte, alt: texte, icon: L.divIcon({ className: "repere", iconSize: [t, t], html: el("span", { class: "groupe", style: `background:conic-gradient(${parts})` }, el("b", {}, nb(n))) }) })
        .on("click", () => map.fitBounds(L.latLngBounds(g.lieux.map(l => [l.lat, l.lon])), { padding: [70, 70], maxZoom: Math.max(16, map.getZoom() + 1) }));
    };
    tracer = recadrer => {
      if (recadrer) { map.closePopup(); map.fitBounds(limites, { padding: [14, 14], animate: false }); }
      calque.clearLayers();
      const z = map.getZoom(), groupes = [], occupes = {};
      for (const l of lieux.filter(l => l.place && actif.test(l))) {
        const p = map.project([l.lat, l.lon], z), seul = z >= 16 || l.cat.id === "recyclerie" && actif === TOUT && z >= 10.5;
        const g = !seul && groupes.find(g => !g.seul && g.p.distanceTo(p) < 40);
        if (g) { g.lieux.push(l); g.p = g.p.multiplyBy(g.lieux.length - 1).add(p).divideBy(g.lieux.length); } else groupes.push({ p, seul, lieux: [l] });
      }
      // Un groupe n'a qu'une position moyenne : on l'écarte des repères voisins. Un lieu seul ne bouge jamais.
      for (let tour = 0; tour < 12; tour++) for (const g of groupes) if (g.lieux.length > 1) for (const o of groupes) if (o !== g) {
        const e = g.p.subtract(o.p), d = Math.hypot(e.x, e.y) || 1, manque = rayon(g) + rayon(o) + 2 - d;
        if (manque > 0) g.p = g.p.add(e.multiplyBy(manque / d));
      }
      for (const g of groupes) {
        const l = g.lieux[0], cle = `${l.lat},${l.lon}`;
        if (g.lieux.length > 1) { g.centre = map.unproject(g.p, z); calque.addLayer(groupe(g)); }
        else { calque.addLayer(repere(l, 30 * (occupes[cle] || 0))); occupes[cle] = (occupes[cle] || 0) + 1; }
      }
    };
    map.on("zoomend", () => tracer()).on("resize", e => { if (Math.abs(e.newSize.x - e.oldSize.x) > 40) cadrer(); });
    choisir(TOUT);
    requestAnimationFrame(cadrer);
    return map;
  }
  return { noeuds: [el("div", { class: "vitrine" }, el("div", { class: "cats", role: "group", "aria-label": "Filtrer la carte par catégorie" }, ...boutons), plan), etat], demarrer };
}
