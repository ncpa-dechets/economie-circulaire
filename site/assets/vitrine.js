/* Briques communes aux cartes des piliers : fond, catégories à icônes, repères, regroupement des lieux proches. */
"use strict";
const RAMPE = ["#EEF0E6", "#CDD4B4", "#A3AF82", "#74834F", "#434E2B"];

/* Écran tactile : un doigt fait défiler la page, deux doigts déplacent et agrandissent la carte */
const TACTILE = matchMedia("(hover:none) and (pointer:coarse)").matches;
function deuxDoigts(h) {
  const aide = el("p", { class: "deux-doigts", "aria-hidden": "true" }, "Utilisez deux doigts pour déplacer la carte");
  let t; h.append(aide);
  h.addEventListener("touchmove", e => { clearTimeout(t); aide.classList.toggle("vu", e.touches.length === 1); t = setTimeout(() => aide.classList.remove("vu"), 1200); }, { passive: true });
}

/* Fond de carte */
function socle(h, options) {
  const map = L.map(h, { zoomControl: false, scrollWheelZoom: false, dragging: !TACTILE, minZoom: 8, maxZoom: 18, ...options }), toile = document.createElement("canvas");
  L.control.zoom({ position: "topright", zoomInTitle: "Zoomer", zoomOutTitle: "Dézoomer" }).addTo(map); map.attributionControl.setPrefix(false);
  if (TACTILE) deuxDoigts(h);
  const fond = () => window.maplibregl && L.maplibreGL && (toile.getContext("webgl2") || toile.getContext("webgl")) ? L.maplibreGL({ style: "https://tiles.openfreemap.org/styles/positron", attribution: '<a href="https://openfreemap.org">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map) : null;
  return { map, fond };
}

/* Icônes au trait, d'après les collections libres Feather (licence MIT) et Lucide (licence ISC) */
const ICONES = {
  tout: ["M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z", "M12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"],
  reparer: ["M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"],
  recyclerie: ["M23 4v6h-6", "M1 20v-6h6", "M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"],
  occasion: ["M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z", "M7 7h.01"],
  livres: ["M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z", "M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"],
  louer: ["M5.5 21a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z", "M18.5 21a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z", "M12 17.5V14l-3-3 4-3 2 3h2", "M15 5h.01"],
  trier: ["M3 6h18", "M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6", "M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"],
  nourrir: ["M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z", "M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"],
  batir: ["M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z", "M9 22V12h6v10"],
  accueillir: ["M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z", "M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"],
  entreprendre: ["M4 7h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z", "M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"],
  ferme: ["M3 21V10l9-6 9 6v11z", "M8 21v-8h8v8", "M8 13l8 8M16 13l-8 8"],
  artisan: ["M17 8h1a4 4 0 0 1 0 8h-1", "M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z", "M6 2v2M10 2v2M14 2v2"],
  marche: ["M3 9l2-6h14l2 6", "M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0", "M5 12v9h14v-9"],
  panier: ["M5 11l4-7M19 11l-4-7", "M2 11h20", "M3.5 11l1.6 8a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 2-1.6l1.6-8", "M9 15v2M15 15v2"],
  ecoconception: ["M9 18h6M10 22h4", "M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"],
  ecologie: ["M2 20V8l6 4V8l6 4V4h8v16z", "M6 16h.01M10 16h.01M14 16h.01M18 16h.01"],
  textile: ["M20.38 3.46L16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"],
  verre: ["M10 2h4v5l2 3v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V10l2-3z", "M8 14h8"],
  emballages: ["M21 8v8l-9 5-9-5V8l9-5z", "M3 8l9 5 9-5M12 13v8"],
  exemple: ["M12 15a7 7 0 1 0 0-14 7 7 0 0 0 0 14z", "M8.21 13.89L7 23l5-3 5 3-1.21-9.12"]
};
const icone = id => el("svg", { class: "ico", viewBox: "0 0 24 24", "aria-hidden": "true" }, ...ICONES[id].map(d => el("path", { d })));

/* Catégories de lieux. Les points de tri forment un groupe à part, même quand on peut y donner des vêtements. */
const CATEGORIES = (() => {
  const fait = (...g) => l => l.famille !== "trier" && g.some(x => l.gestes.includes(x)), emprunter = fait("emprunter"), donner = fait("acheter", "donner");
  return [
    { id: "recyclerie", nom: "Recycleries", sous: "Donner et acheter d'occasion au même endroit", couleur: "#12876F", test: l => l.recyclerie },
    { id: "reparer", nom: "Faire réparer", sous: "Appareils, vélos, meubles, vêtements", couleur: "#B91E27", test: fait("reparer") },
    { id: "livres", nom: "Emprunter un livre", sous: "Bibliothèques et boîtes à lire", couleur: "#2560A8", test: emprunter },
    { id: "occasion", nom: "Donner ou acheter d'occasion", sous: "Vêtements, meubles, lunettes", couleur: "#C97A0A", test: l => donner(l) && !emprunter(l) },
    { id: "louer", nom: "Louer", sous: "Vélos et matériel de sport", couleur: "#3A4446", test: fait("louer") },
    { id: "trier", nom: "Trier et rapporter", sous: "Points de tri, déchèteries, reprises", couleur: "#7D7A70", test: l => l.famille === "trier" }];
})();
/* Circuits courts : une seule catégorie par lieu, fixée dans data/config/circuits_courts.json */
const CIRCUITS = [
  { id: "ferme", nom: "Acheter à la ferme", sous: "Fermes, cidreries, maraîchers", couleur: "#5D6643" },
  { id: "marche", nom: "Marchés", sous: "Halles et marchés de plein air", couleur: "#2560A8" },
  { id: "panier", nom: "AMAP et casiers", sous: "Paniers sur abonnement, distributeur", couleur: "#7A5195" },
  { id: "artisan", nom: "Artisans de bouche", sous: "Bières, biscuits, plats fabriqués ici", couleur: "#C97A0A" }].map(c => ({ ...c, test: l => l.circuit === c.id }));
/* Points de tri de la page « Recyclage » : une borne peut appartenir à plusieurs catégories */
const TRI = (() => {
  const accepte = o => l => l.type !== "Déchèterie" && l.objets.includes(o), cats = [
    { id: "trier", nom: "Déchèteries", sous: "Bréville, Merville et Périers", couleur: "#1B211F", test: l => l.type === "Déchèterie" },
    { id: "textile", nom: "Textile et chaussures", sous: "Bornes et associations", couleur: "#7A5195", test: accepte("Textile et chaussures") },
    { id: "emballages", nom: "Emballages et papiers", sous: "Bornes de tri", couleur: "#C97A0A", test: accepte("Emballages et papiers") },
    { id: "verre", nom: "Verre", sous: "Bornes à verre", couleur: "#12876F", test: accepte("Verre") }];
  return [...cats, { id: "recyclerie", nom: "Autres reprises", sous: "Pneus, piles, médicaments, bouchons", couleur: "#7D7A70", test: l => !cats.some(c => c.test(l)) }];
})();
const TOUT = { id: "tout", nom: "Tous les lieux", couleur: "#1B211F", test: () => true };
/* Un lieu porte l'icône de la première catégorie qui lui convient, mais il est compté dans chacune */
const categorie = l => (l.tri ? TRI : l.circuit ? CIRCUITS : CATEGORIES).find(c => c.test(l)), pluriel = n => `${nb(n)} lieu${n > 1 ? "x" : ""}`;

/* Boutons de filtre. Un second clic sur la catégorie active revient à tous les lieux. */
function boutonsCategories(categories, lieux, choisir) {
  const choix = [TOUT, ...categories];
  const boutons = choix.map(c => el("button", { type: "button", class: "cat", style: `--c:${c.couleur}`, "aria-pressed": String(c === TOUT), onclick: () => activer(boutons[choix.indexOf(c)].getAttribute("aria-pressed") === "true" ? TOUT : c) },
    el("span", { class: "rond" }, icone(c.id)), el("span", { class: "nom" }, el("b", {}, c.nom), c.sous ? el("small", {}, c.sous) : null), el("span", { class: "nb" }, nb(lieux.filter(c.test).length))));
  const activer = c => { boutons.forEach((b, i) => b.setAttribute("aria-pressed", String(choix[i] === c))); choisir(c); };
  return el("div", { class: "cats", role: "group", "aria-label": "Filtrer la carte par catégorie" }, ...boutons);
}

function ficheCircuit(l) {
  const c = categorie(l), sources = window.COMPLEMENT.circuits.sources;
  return el("div", { class: "fiche", style: `--c:${c.couleur}` }, el("span", { class: "rond" }, icone(c.id)), el("div", {}, el("b", {}, l.nom), el("p", {}, [l.adresse, l.ville].filter(Boolean).join(", ")),
    l.bio ? el("p", { class: "gestes" }, el("span", {}, "Certifié bio")) : null, l.produits.length ? el("p", {}, l.produits.join(", ")) : null, l.quand ? el("p", {}, l.quand) : null,
    l.approx ? el("p", {}, "Adresse non trouvée : le point est au centre de la commune.") : null,
    el("p", { class: "note" }, "Source : ", ...l.sources.flatMap((s, i) => [i ? ", " : null, el("a", { href: sources[s].lien, target: "_blank", rel: "noopener" }, sources[s].nom)]))));
}

function ficheLieu(l) {
  if (l.circuit) return ficheCircuit(l);
  const c = categorie(l);
  return el("div", { class: "fiche", style: `--c:${c.couleur}` }, el("span", { class: "rond" }, icone(c.id)), el("div", {}, el("b", {}, l.nom), el("p", {}, l.type), el("p", {}, [l.adresse, l.ville].filter(Boolean).join(", ")),
    el("p", { class: "gestes" }, ...l.gestes.map(g => el("span", {}, window.DONNEES.libelles.gestes[g].nom))), l.objets.length ? el("p", {}, l.objets.join(", ")) : null,
    l.bonus ? el("p", {}, "Propose le bonus réparation") : null,
    l.place ? null : el("p", {}, "Position erronée dans la base ADEME : ce lieu n'est pas placé sur la carte."),
    /^https?:/.test(l.web) ? el("p", {}, el("a", { href: l.web, target: "_blank", rel: "noopener" }, "Site internet")) : null,
    l.maj ? el("p", { class: "note" }, `Fiche mise à jour le ${new Date(l.maj + "T12:00").toLocaleDateString("fr-FR")}`) : null));
}

/* Communes teintées, alentours estompés par un cadre percé par les communes */
function territoire() {
  const contours = L.geoJSON(window.DONNEES.contours, { style: { color: "#7B8463", weight: 1, fillColor: "#B1B993", fillOpacity: .22 }, interactive: false });
  const trous = window.DONNEES.contours.features.flatMap(f => (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates).map(p => p[0].map(([x, y]) => [y, x])));
  const voile = L.polygon([[[40, -12], [40, 12], [56, 12], [56, -12]], ...trous], { stroke: false, fillColor: "#F6F4EF", fillOpacity: .72, interactive: false });
  return { contours, voile, limites: contours.getBounds() };
}

/* Repères des lieux, regroupés quand ils se touchent. Renvoie une fonction (lieux, catégorie active) à rappeler après chaque filtre. */
function coucheLieux(map, calque) {
  const marqueurs = new Map(), rayonSeul = l => l.tri ? 13 : ({ recyclerie: 20, trier: 12 })[categorie(l).id] || 16;
  const rayon = g => g.lieux.length > 1 ? 21 + Math.min(12, g.lieux.length / 2) : rayonSeul(g.lieux[0]);
  let lieux = [], actif = TOUT;
  const couleurDe = l => actif === TOUT ? categorie(l) : actif;
  const repere = (l, decalage) => {
    const t = 2 * rayonSeul(l), c = couleurDe(l);
    return L.marker([l.lat, l.lon], { title: l.nom, alt: `${l.nom}, ${l.ville}`, zIndexOffset: 10 * t, icon: L.divIcon({ className: "repere", iconSize: [t, t], iconAnchor: [t / 2 - decalage, t / 2], popupAnchor: [decalage, -t / 2], html: el("span", { class: "rond", style: `--c:${c.couleur}` }, icone(c.id)) }) }).bindPopup(() => ficheLieu(l), { maxWidth: 300 });
  };
  // Groupe : un anneau partagé entre les catégories présentes, avec le nombre de lieux au centre
  const groupe = g => {
    const cats = [...CATEGORIES, ...CIRCUITS, ...TRI].map(c => [c, g.lieux.filter(l => couleurDe(l) === c).length]).filter(x => x[1]), n = g.lieux.length, t = 2 * rayon(g);
    let a = 0; const parts = cats.map(([c, k]) => { const d = a; a += k / n * 100; return `${c.couleur} ${d}% ${a}%`; });
    const texte = `${pluriel(n)} : ${cats.map(([c, k]) => `${c.nom.toLowerCase()} ${k}`).join(", ")}. Cliquer pour zoomer.`;
    return L.marker(map.unproject(g.p, map.getZoom()), { title: texte, alt: texte, icon: L.divIcon({ className: "repere", iconSize: [t, t], html: el("span", { class: "groupe", style: `background:conic-gradient(${parts})` }, el("b", {}, nb(n))) }) })
      .on("click", () => map.fitBounds(L.latLngBounds(g.lieux.map(l => [l.lat, l.lon])), { padding: [70, 70], maxZoom: Math.max(16, map.getZoom() + 1) }));
  };
  const tracer = () => {
    calque.clearLayers(); marqueurs.clear();
    const z = map.getZoom(), groupes = [], occupes = {};
    for (const l of lieux) {
      if (!l.place) continue;
      const p = map.project([l.lat, l.lon], z), seul = z >= 16 || l.recyclerie && actif === TOUT && z >= 10.5;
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
      if (g.lieux.length > 1) calque.addLayer(groupe(g));
      else { const m = repere(l, 30 * (occupes[cle] || 0)); calque.addLayer(m); marqueurs.set(l.id, m); occupes[cle] = (occupes[cle] || 0) + 1; }
    }
  };
  map.on("zoomend", tracer);
  return { marqueurs, afficher: (l, c) => { lieux = l; actif = c; tracer(); } };
}

/* Champs de recherche d'une carte. La liste des résultats n'apparaît que si l'un d'eux est rempli. */
function recherche(lieux, filtrer) {
  const options = (tous, l) => [el("option", { value: "" }, tous), ...l.map(([v, n]) => el("option", { value: v }, n))], sansAccent = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const objets = window.DONNEES.libelles.objets.filter(o => lieux.some(l => l.objets.includes(o))), communes = window.DONNEES.communes.filter(c => lieux.some(l => l.commune === c.code)).sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  const texte = el("input", { type: "search", placeholder: "Nom, adresse, objet…", autocomplete: "off", oninput: filtrer });
  const objet = el("select", { oninput: filtrer }, ...options("Tous les objets", objets.map(o => [o, o]))), commune = el("select", { oninput: filtrer }, ...options("Toutes les communes", communes.map(c => [c.code, c.nom])));
  const mots = () => sansAccent(texte.value.trim());
  return {
    noeud: el("div", { class: "recherche", role: "search" }, el("label", {}, "Chercher un lieu", texte), el("label", {}, "Type d'objet", objet), el("label", {}, "Commune", commune)),
    active: () => !!(mots() || objet.value || commune.value), commune: () => commune.value,
    test: l => (!objet.value || l.objets.includes(objet.value)) && (!commune.value || l.commune === commune.value) && (!mots() || sansAccent([l.nom, l.adresse, l.ville, l.type, ...l.objets].join(" ")).includes(mots()))
  };
}

/* Grande carte d'un pilier : v = { categories, lieux, note, recherche }. La note remplace la précision affichée quand tous les lieux sont visibles. */
function vitrine(v) {
  const plan = el("div", { class: "plan", role: "region", "aria-label": "Carte des lieux" }), etat = el("p", { class: "note", role: "status" });
  const liste = el("ul", { class: "liste", "aria-label": "Lieux trouvés", hidden: true });
  let montrer = () => {}, ouvrir = () => {}, actif = TOUT;
  const champs = v.recherche ? recherche(v.lieux, () => choisir(actif)) : null;
  function choisir(c) {
    actif = c;
    const cherche = !!champs?.active(), vus = v.lieux.filter(l => c.test(l) && (!cherche || champs.test(l))), hors = vus.filter(l => !l.place).length;
    liste.hidden = !cherche || !vus.length;
    liste.replaceChildren(...(cherche ? vus : []).map(l => { const k = c === TOUT ? categorie(l) : c; return el("li", {}, el("button", { type: "button", onclick: () => ouvrir(l) }, el("span", { class: "rond", style: `--c:${k.couleur}` }, icone(k.id)), el("span", {}, l.nom, el("small", {}, [l.tri && l.adresse ? l.adresse : l.type, l.ville].join(", ") + (l.place ? "" : " (position à vérifier)"))))); }));
    if (cherche && !vus.length) { etat.textContent = "Aucun lieu ne correspond. Élargissez la recherche."; montrer(vus, c); return; }
    etat.textContent = `${pluriel(vus.length - hors)} sur la carte.` + (hors ? ` ${pluriel(hors)} en plus, dont la position est erronée dans la base ADEME.` : "") + (c === TOUT && !cherche ? " " + (v.note || "Un lieu qui propose plusieurs services est compté dans chaque catégorie.") : "");
    montrer(vus, c);
  }
  function demarrer() {
    if (!window.L) { plan.textContent = "La carte n'a pas pu se charger."; choisir(TOUT); return; }
    const { map, fond } = socle(plan, { zoomSnap: .25 }), { contours, voile, limites } = territoire(), calque = L.layerGroup();
    const cadrer = () => { if (!plan.isConnected) return; map.invalidateSize(); map.fitBounds(limites, { padding: [14, 14], animate: false }); };
    cadrer(); fond(); voile.addTo(map); contours.addTo(map); calque.addTo(map);
    const couche = coucheLieux(map, calque);
    // Commune choisie : la carte s'y recentre
    const cadre = () => { let b = limites; const code = champs?.commune(); if (code) contours.eachLayer(x => { if (x.feature.properties.code_insee === code) b = x.getBounds(); }); return b; };
    ouvrir = l => {
      if (l.place) { map.setView([l.lat, l.lon], Math.max(map.getZoom(), 16), { animate: false }); couche.marqueurs.get(l.id)?.openPopup(); }
      else L.popup().setLatLng(limites.getCenter()).setContent(ficheLieu(l)).openOn(map);
      plan.scrollIntoView({ block: "center" });
    };
    montrer = (l, c) => { map.closePopup(); map.fitBounds(cadre(), { padding: [14, 14], animate: false }); couche.afficher(l, c); };
    map.on("resize", e => { if (Math.abs(e.newSize.x - e.oldSize.x) > 40) cadrer(); });
    choisir(TOUT);
    requestAnimationFrame(cadrer);
    return map;
  }
  return { noeuds: [champs?.noeud, el("div", { class: "vitrine" }, boutonsCategories(v.categories, v.lieux, choisir), plan), etat, champs && liste].filter(Boolean), demarrer };
}
