/* Carte Leaflet : lieux de la base ADEME, ou communes colorées selon un indicateur. Fond, catégories et repères : voir vitrine.js. */
"use strict";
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
  mode: "lieux", actif: TOUT, prete: false,

  ouvrir() {
    if (this.prete) { this.map?.invalidateSize(); return; }
    this.prete = true;
    this.reglages();
    if (!window.L) {
      document.getElementById("map").append(el("p", { class: "info-carte" }, "La carte n'a pas pu se charger. La liste des lieux reste utilisable."));
      this.filtrer(); return;
    }
    const { map, fond } = socle(document.getElementById("map"), { zoomSnap: .25 });
    Object.assign(this, territoire(), { map, points: L.layerGroup() });
    this.cadrer();
    L.control.scale({ imperial: false }).addTo(map);
    const plan = fond(), satellite = L.tileLayer("https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image%2Fjpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}", { maxNativeZoom: 19, maxZoom: 20, attribution: "© IGN / Géoplateforme" });
    L.control.layers({ ...(plan ? { Plan: plan } : {}), Satellite: satellite }, null, { position: "topleft", collapsed: false }).addTo(map);
    // Sur la photo aérienne, ni voile ni teinte : seuls restent les contours, en clair
    map.on("baselayerchange", e => { const photo = e.layer === satellite; this.voile.setStyle({ fillOpacity: photo ? 0 : .72 }); this.contours.setStyle({ color: photo ? "#fff" : "#7B8463", fillOpacity: photo ? 0 : .22 }); });
    this.voile.addTo(map); this.contours.addTo(map); this.points.addTo(map);
    this.couche = coucheLieux(map, this.points, true);
    this.filtrer();
    map.on("resize", e => { if (Math.abs(e.newSize.x - e.oldSize.x) > 40) this.cadrer(); });
    requestAnimationFrame(() => { map.invalidateSize(); this.cadrer(); });
  },

  reglages() {
    const lib = DONNEES.libelles, $ = id => document.getElementById(id);
    $("f-familles").append(boutonsCategories(CATEGORIES, DONNEES.lieux, c => { this.actif = c; this.filtrer(); }));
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
    for (const id of ["regl-lieux", "resultats"]) document.getElementById(id).hidden = mode !== "lieux";
    document.getElementById("regl-communes").hidden = mode !== "communes";
    this.map?.closePopup();
    if (mode === "communes") { if (this.map) this.map.removeLayer(this.points); this.colorer(); }
    else { this.aplats?.remove(); this.points?.addTo(this.map); this.filtrer(); }
    this.cadrer();
  },

  cadrer(code) {
    if (!this.map) return;
    let b = this.limites;
    this.contours.eachLayer(c => { if (c.feature.properties.code_insee === code) b = c.getBounds(); });
    this.map.fitBounds(b, { padding: [14, 14], animate: false });
  },

  filtrer() {
    const sansAccent = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), v = id => document.getElementById(id).value;
    const q = sansAccent(v("f-texte").trim()), objet = v("f-objet"), commune = v("f-commune");
    const choix = DONNEES.lieux.filter(l => this.actif.test(l) && (!objet || l.objets.includes(objet)) && (!commune || l.commune === commune)
      && (!q || sansAccent([l.nom, l.adresse, l.ville, l.type].join(" ")).includes(q)));
    const horsCarte = choix.filter(l => !l.place).length;
    document.getElementById("compteur").textContent = choix.length ? `${nb(choix.length)} lieu${choix.length > 1 ? "x" : ""}` + (horsCarte ? `, dont ${horsCarte} non situé${horsCarte > 1 ? "s" : ""} sur la carte` : "") : "Aucun lieu ne correspond. Élargissez les filtres.";
    const liste = document.getElementById("liste"), rond = l => { const c = this.actif === TOUT ? categorie(l) : this.actif; return el("span", { class: "rond", style: `--c:${c.couleur}` }, icone(c.id)); };
    liste.replaceChildren(...choix.map(l => el("li", {}, el("button", { type: "button", onclick: () => this.montrer(l) }, rond(l), el("span", {}, l.nom, el("small", {}, [l.famille === "trier" && l.adresse ? l.adresse : l.type, l.ville].join(", ") + (l.place ? "" : " (position à vérifier)")))))));
    this.couche?.afficher(choix, this.actif);
  },

  montrer(l) {
    if (!this.map) return;
    if (l.place) { this.map.setView([l.lat, l.lon], Math.max(this.map.getZoom(), 16), { animate: false }); this.couche.marqueurs.get(l.id)?.openPopup(); }
    else L.popup().setLatLng(this.limites.getCenter()).setContent(ficheLieu(l, true)).openOn(this.map);
    document.getElementById("map").scrollIntoView({ block: "center" });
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
        style: g => ({ color: "#7B8463", weight: 1, fillColor: k.couleur(ind.v(parCode.get(g.properties.code_insee))), fillOpacity: .88 }),
        onEachFeature: (g, couche) => {
          const c = parCode.get(g.properties.code_insee); couches.set(c.code, couche);
          couche.bindPopup(() => fiche(c)).bindTooltip(`${c.nom} : ${f(ind.v(c))}`, { sticky: true });
          couche.on({ mouseover: () => couche.setStyle({ weight: 3, color: "#1B211F" }).bringToFront(), mouseout: () => couche.setStyle({ weight: 1, color: "#7B8463" }) });
        }
      }).addTo(this.map);
    }
    document.getElementById("t-communes").replaceChildren(tableau(["Commune", ind.unite || "Ratio"], [...DONNEES.communes].sort((a, b) => ind.v(b) - ind.v(a) || a.nom.localeCompare(b.nom)).map(c => [
      el("button", { type: "button", onclick: () => { this.cadrer(c.code); couches.get(c.code)?.openPopup(); } }, c.nom), nb(ind.v(c), ind.d)])));
  }
};
