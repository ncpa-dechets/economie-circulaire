/* Carte Leaflet : lieux de la base ADEME, ou communes colorées selon un indicateur. */
"use strict";
const COULEURS = { reparer: "#B91E27", reemployer: "#B8741A", trier: "#1E78B4" };
const RAMPE = ["#CFE2F0", "#93BFDD", "#4E95C6", "#1E6CA3", "#0F4269"];
const INDICATEURS = {
  recyclerie: { nom: "Distance à la recyclerie la plus proche", unite: "km", d: 1, v: c => c.recyclerie.km, plus: c => `${c.recyclerie.nom} (${c.recyclerie.ville})`,
    note: "Distance à vol d'oiseau depuis la mairie, recycleries voisines comprises. Le trajet réel est plus long." },
  reparateur: { nom: "Distance au réparateur le plus proche", unite: "km", d: 1, v: c => c.reparateur.km, plus: c => `${c.reparateur.nom} (${c.reparateur.ville})`,
    note: "Distance à vol d'oiseau depuis la mairie, d'après la base ADEME, qui ne recense pas tous les réparateurs." },
  lieux: { nom: "Lieux recensés par l'ADEME", unite: "lieux", d: 0, v: c => c.lieux, note: "Surtout des points de tri. Une commune sans lieu recensé peut disposer de services absents de la base." },
  sirene: { nom: "Établissements de réparation de biens", unite: "établissements", d: 0, v: c => c.sirene_reparation, note: "Établissements actifs dans SIRENE (division 95 de la NAF), hors automobile." },
  dgf: { nom: "Population DGF pour 1 habitant INSEE", unite: "", d: 2, v: c => c.dgf / c.pop, note: "Plus la valeur est élevée, plus les résidences secondaires pèsent dans la commune." }
};

const carte = {
  mode: "lieux", marqueurs: new Map(), prete: false,

  ouvrir() {
    if (this.prete) { this.map?.invalidateSize(); return; }
    this.prete = true;
    this.reglages();
    if (!window.L) {
      document.getElementById("map").append(el("p", { class: "info-carte" }, "La carte n'a pas pu se charger. La liste des lieux reste utilisable."));
      this.filtrer(); return;
    }
    const map = this.map = L.map("map", { preferCanvas: false, zoomControl: false, minZoom: 9 });
    L.control.zoom({ position: "topright", zoomInTitle: "Zoomer", zoomOutTitle: "Dézoomer" }).addTo(map);
    L.control.scale({ imperial: false }).addTo(map);
    map.attributionControl.setPrefix(false);
    this.fonds();
    this.contours = L.geoJSON(DONNEES.contours, { style: { color: "#566163", weight: 1, fill: false }, interactive: false }).addTo(map);
    this.limites = this.contours.getBounds();
    this.points = L.layerGroup().addTo(map);
    map.fitBounds(this.limites, { padding: [12, 12] });
    this.filtrer();
    requestAnimationFrame(() => { map.invalidateSize(); map.fitBounds(this.limites, { padding: [12, 12] }); });
  },

  fonds() {
    const satellite = L.tileLayer("https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image%2Fjpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}", { maxNativeZoom: 19, maxZoom: 20, attribution: "© IGN / Géoplateforme" });
    const fonds = {};
    const toile = document.createElement("canvas");
    if (window.maplibregl && L.maplibreGL && (toile.getContext("webgl2") || toile.getContext("webgl"))) {
      fonds.Plan = L.maplibreGL({ style: "https://tiles.openfreemap.org/styles/positron", attribution: '<a href="https://openfreemap.org">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' });
      fonds.Plan.addTo(this.map);
    }
    fonds.Satellite = satellite;
    L.control.layers(fonds, null, { position: "topright", collapsed: false }).addTo(this.map);
  },

  reglages() {
    const lib = DONNEES.libelles, $ = id => document.getElementById(id);
    this.familles = new Set(Object.keys(lib.familles));
    for (const [f, nom] of Object.entries(lib.familles)) {
      const n = DONNEES.lieux.filter(l => l.famille === f).length;
      const case_ = el("input", { type: "checkbox", checked: true, onchange: e => { e.target.checked ? this.familles.add(f) : this.familles.delete(f); this.filtrer(); } });
      $("f-familles").append(el("label", {}, case_, el("i", { style: `background:${COULEURS[f]}` }), nom, el("span", {}, nb(n))));
    }
    $("f-objet").append(...lib.objets.filter(o => DONNEES.lieux.some(l => l.objets.includes(o))).map(o => el("option", {}, o)));
    $("f-commune").append(...DONNEES.communes.map(c => el("option", { value: c.code }, c.nom)));
    $("f-indicateur").append(...Object.entries(INDICATEURS).map(([k, i]) => el("option", { value: k }, i.nom)));
    for (const id of ["f-texte", "f-objet"]) $(id).addEventListener("input", () => this.filtrer());
    $("f-commune").addEventListener("input", () => { this.filtrer(); this.cadrer($("f-commune").value); });
    $("f-indicateur").addEventListener("input", () => this.colorer());
    document.querySelectorAll("[data-mode]").forEach(b => b.addEventListener("click", () => this.basculer(b.dataset.mode)));
  },

  basculer(mode) {
    this.mode = mode;
    document.querySelectorAll("[data-mode]").forEach(b => b.setAttribute("aria-pressed", b.dataset.mode === mode));
    document.getElementById("regl-lieux").hidden = mode !== "lieux";
    document.getElementById("regl-communes").hidden = mode !== "communes";
    this.map?.closePopup();
    if (mode === "communes") { if (this.map) this.map.removeLayer(this.points); this.colorer(); }
    else { this.aplats?.remove(); this.points?.addTo(this.map); this.filtrer(); }
    this.map?.fitBounds(this.limites, { padding: [12, 12] });
  },

  cadrer(code) {
    if (!this.map) return;
    let b = this.limites;
    this.contours.eachLayer(c => { if (c.feature.properties.code_insee === code) b = c.getBounds(); });
    this.map.fitBounds(b, { padding: [20, 20] });
  },

  filtrer() {
    const sansAccent = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), v = id => document.getElementById(id).value;
    const q = sansAccent(v("f-texte").trim()), objet = v("f-objet"), commune = v("f-commune");
    const choix = DONNEES.lieux.filter(l => this.familles.has(l.famille) && (!objet || l.objets.includes(objet)) && (!commune || l.commune === commune)
      && (!q || sansAccent([l.nom, l.adresse, l.ville, l.type].join(" ")).includes(q)));
    const horsCarte = choix.filter(l => !l.place).length;
    document.getElementById("compteur").textContent = choix.length ? `${nb(choix.length)} lieu${choix.length > 1 ? "x" : ""}` + (horsCarte ? `, dont ${horsCarte} non situé${horsCarte > 1 ? "s" : ""} sur la carte` : "") : "Aucun lieu ne correspond. Élargissez les filtres.";
    const liste = document.getElementById("liste");
    liste.replaceChildren(...choix.map(l => el("li", {}, el("button", { type: "button", onclick: () => this.montrer(l) }, l.nom, el("small", {}, [l.famille === "trier" && l.adresse ? l.adresse : l.type, l.ville].join(", ") + (l.place ? "" : " (position à vérifier)"))))));
    if (!this.map) return;
    this.points.clearLayers(); this.marqueurs.clear();
    // Les réparateurs et le réemploi, plus rares, sont dessinés au-dessus des points de tri
    const ordre = ["trier", "reemployer", "reparer"];
    for (const l of [...choix].sort((a, b) => ordre.indexOf(a.famille) - ordre.indexOf(b.famille))) {
      if (!l.place) continue;
      const m = L.circleMarker([l.lat, l.lon], { radius: l.famille === "trier" ? 6 : 8, color: "#fff", weight: 2, fillColor: COULEURS[l.famille], fillOpacity: 1 });
      m.bindPopup(() => this.fiche(l), { maxWidth: 290 }).bindTooltip(l.nom.replace(/[<>&]/g, ""));
      m.addTo(this.points); this.marqueurs.set(l.id, m);
    }
  },

  montrer(l) {
    const m = this.marqueurs.get(l.id);
    if (!m) { if (this.map) L.popup().setLatLng(this.limites.getCenter()).setContent(this.fiche(l)).openOn(this.map); return; }
    this.map.setView(m.getLatLng(), Math.max(this.map.getZoom(), 15), { animate: false });
    m.openPopup();
    if (innerWidth <= 850) document.getElementById("map").scrollIntoView({ block: "center" });
  },

  fiche(l) {
    const gestes = DONNEES.libelles.gestes;
    return el("div", {}, el("b", {}, l.nom), el("p", {}, l.type), el("p", {}, [l.adresse, l.ville].filter(Boolean).join(", ")),
      el("p", {}, el("strong", {}, l.gestes.map(g => gestes[g].nom).join(", "))), l.objets.length ? el("p", {}, l.objets.join(", ")) : null,
      l.bonus ? el("p", {}, "Propose le bonus réparation") : null,
      l.place ? null : el("p", {}, "Position erronée dans la base ADEME : ce lieu n'est pas placé sur la carte."),
      l.web ? el("p", {}, el("a", { href: l.web, target: "_blank", rel: "noopener" }, "Site internet")) : null,
      l.maj ? el("p", { class: "note" }, `Fiche mise à jour le ${new Date(l.maj + "T12:00").toLocaleDateString("fr-FR")}`) : null);
  },

  classes(valeurs, entier) {
    const t = [...valeurs].sort((a, b) => a - b), q = [.2, .4, .6, .8].map(p => t[Math.floor(p * t.length)]);
    const bornes = [...new Set(q.map(v => entier ? Math.round(v) : v))].filter(b => b > t[0]);
    return { bornes, couleur: v => RAMPE[bornes.length ? Math.round(bornes.filter(b => v >= b).length * (RAMPE.length - 1) / bornes.length) : 0], min: t[0], max: t.at(-1) };
  },

  colorer() {
    const ind = INDICATEURS[document.getElementById("f-indicateur").value], parCode = new Map(DONNEES.communes.map(c => [c.code, c]));
    const k = this.classes(DONNEES.communes.map(ind.v), ind.d === 0), f = v => nb(v, ind.d) + (ind.unite ? ` ${ind.unite}` : "");
    const seuils = [k.min, ...k.bornes];
    document.getElementById("legende-communes").replaceChildren(...seuils.map((b, i) => {
      const fin = k.bornes[i] ?? k.max, texte = i === seuils.length - 1 ? `${nb(b, ind.d)} à ${f(fin)}` : ind.d === 0 ? (fin - 1 > b ? `${nb(b)} à ${nb(fin - 1)}` : nb(b)) : `${nb(b, ind.d)} à moins de ${nb(fin, ind.d)}`;
      return el("div", {}, el("i", { style: `background:${k.couleur(b)}` }), texte);
    }));
    document.getElementById("note-indicateur").textContent = ind.note;
    const fiche = c => el("div", {}, el("b", {}, c.nom), el("p", {}, `${ind.nom} : ${f(ind.v(c))}`), ind.plus ? el("p", {}, ind.plus(c)) : null, el("p", { class: "note" }, `${nb(c.pop)} habitants (INSEE), ${nb(c.dgf)} (DGF)`));
    const couches = new Map();
    if (this.map) {
      this.aplats?.remove();
      this.aplats = L.geoJSON(DONNEES.contours, {
        style: g => ({ color: "#fff", weight: 1.5, fillColor: k.couleur(ind.v(parCode.get(g.properties.code_insee))), fillOpacity: .82 }),
        onEachFeature: (g, couche) => {
          const c = parCode.get(g.properties.code_insee); couches.set(c.code, couche);
          couche.bindPopup(() => fiche(c)).bindTooltip(`${c.nom} : ${f(ind.v(c))}`, { sticky: true });
          couche.on({ mouseover: () => couche.setStyle({ weight: 3, color: "#1B211F" }).bringToFront(), mouseout: () => couche.setStyle({ weight: 1.5, color: "#fff" }) });
        }
      }).addTo(this.map);
    }
    document.getElementById("t-communes").replaceChildren(tableau(["Commune", ind.unite || "Ratio"], [...DONNEES.communes].sort((a, b) => ind.v(b) - ind.v(a) || a.nom.localeCompare(b.nom)).map(c => [
      el("button", { type: "button", onclick: () => { this.cadrer(c.code); couches.get(c.code)?.openPopup(); } }, c.nom), nb(ind.v(c), ind.d)])));
  }
};
