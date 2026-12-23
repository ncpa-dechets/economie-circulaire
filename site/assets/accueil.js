/* Accueil et modèle de page commun aux sept piliers (contenu dans piliers.js, roue dans roue.js). */
"use strict";
(() => {
  const D = window.DONNEES, R = window.RETOURS;

  const RECYCLAGE = PILIERS.find(p => p.chiffres), couleur = p => `--c:${AXES[p.axe].couleur}`;

  const chiffres = () => el("ul", { class: "chiffres" }, ...RECYCLAGE.chiffres.map(([v, quoi, avant]) => el("li", {}, el("b", {}, v), el("span", {}, quoi), el("small", {}, avant))));

  /* Carte de points, ou communes colorées par classes */
  function carte(h, { points, zones, fiche, valeur, bornes, unite }) {
    if (!window.L) { h.textContent = "La carte n'a pas pu se charger."; return; }
    const { map, fond } = socle(h);
    const parCode = new Map(D.communes.map(c => [c.code, c])), classe = v => bornes.filter(b => v >= b).length - 1, teintes = bornes && bornes.map((_, i) => RAMPE[Math.round(i * (RAMPE.length - 1) / (bornes.length - 1))]);
    const texte = c => `${c.nom} : ${nb(valeur(c))} ${valeur(c) < 2 ? unite.replace(/s$/, "") : unite}`;
    const contours = L.geoJSON(D.contours, points ? { style: { color: "#566163", weight: 1, fill: false }, interactive: false } : {
      style: g => ({ color: "#7B8463", weight: 1, fillColor: teintes[classe(valeur(parCode.get(g.properties.code_insee)))], fillOpacity: .88 }),
      onEachFeature: (g, couche) => couche.bindTooltip(texte(parCode.get(g.properties.code_insee)).replace(/[<>&]/g, ""), { sticky: true }).on({ mouseover: () => couche.setStyle({ weight: 3, color: "#1B211F" }).bringToFront(), mouseout: () => couche.setStyle({ weight: 1, color: "#7B8463" }) }) });
    const cadrer = () => { if (!h.isConnected) return; map.invalidateSize(); map.fitBounds(contours.getBounds(), { padding: [6, 6], animate: false }); };
    cadrer();
    fond();
    contours.addTo(map);
    for (const x of zones || []) L.polygon(x.contour, { color: "#B91E27", weight: 1.5, fillOpacity: .15, interactive: false }).addTo(map);
    for (const l of points || []) if (l.place) L.circleMarker([l.lat, l.lon], { radius: l.rayon || 7.5, color: "#fff", weight: 2, fillColor: l.couleur, fillOpacity: 1 })
      .bindPopup(() => el("div", {}, ...fiche(l).filter(Boolean).map((t, i) => el(i ? "p" : "b", {}, t)))).addTo(map);
    requestAnimationFrame(cadrer);
    return map;
  }
  const classes = ({ bornes, valeur }) => {
    const max = Math.max(...D.communes.map(valeur));
    return bornes.map((b, i) => [i === bornes.length - 1 ? (max > b ? `${nb(b)} à ${nb(max)}` : nb(b)) : bornes[i + 1] - 1 > b ? `${nb(b)} à ${nb(bornes[i + 1] - 1)}` : nb(b), RAMPE[Math.round(i * (RAMPE.length - 1) / (bornes.length - 1))]]);
  };

  /* Indicateurs : ceux que l'on sait chiffrer, puis ceux qui demandent une enquête ou une donnée interne */
  const connus = p => p.indicateurs.filter(x => !x.source).length;
  const jauge = p => el("span", { class: "jauge", style: couleur(p) }, el("span", { "aria-hidden": "true" }, ...p.indicateurs.map((_, i) => el("i", { class: i < connus(p) ? "plein" : null }))), `${connus(p)} indicateur${connus(p) > 1 ? "s" : ""} sur ${p.indicateurs.length}`);
  const indicateurs = p => {
    const manque = p.indicateurs.filter(x => x.source);
    return el("section", { class: "large indicateurs" }, el("h2", {}, "Les indicateurs"), el("ul", { class: "connus" }, ...p.indicateurs.filter(x => !x.source).map(x => el("li", {}, el("b", {}, x.valeur), el("span", {}, x.nom), el("small", {}, x.note)))),
      manque.length ? el("div", { class: "manque" }, el("h3", {}, "À collecter"), el("ul", {}, ...manque.map(x => el("li", {}, x.nom, el("small", {}, "Où chercher : " + x.source))))) : null);
  };
  /* Initiatives concrètes : une fiche par projet */
  const fichesProjets = l => el("ul", { class: "projets" }, ...l.map(x => el("li", {}, el("small", {}, `${x.ville}, ${x.annee}`), el("h3", {}, x.titre), el("p", {}, x.texte), el("p", {}, el("b", {}, x.nom)), el("small", {}, `Aide de ${nb(x.montant)} €`))));
  const legende = (l, rond) => el("div", { class: "leg" }, ...l.map(([n, c]) => el("span", {}, el("i", { style: `background:${c}${rond ? ";border-radius:50%" : ""}` }), n)));

  /* Un graphique ou une carte, avec son unité, sa légende et son éventuel choix de population */
  function figure(f, redessins, cartes) {
    const hote = el("div", { class: f.carte ? "plan" : null }), tete = [];
    let choix = f.choix && f.choix[0][0];
    if (f.unite) tete.push(el("p", { class: "unite" }, f.unite));
    if (f.choix) tete.push(el("div", { class: "seg", role: "group", "aria-label": "Population de référence" }, ...f.choix.map(([k, n]) => el("button", { type: "button", "aria-pressed": String(k === choix), onclick: e => { choix = k; e.currentTarget.parentNode.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b === e.currentTarget)); f.dessin(hote, choix); } }, n))));
    if (f.legende) tete.push(legende(f.legende, !!f.carte));
    if (f.carte?.valeur) tete.push(legende(classes(f.carte)));
    if (f.fiches) hote.append(fichesProjets(f.fiches));
    else if (f.carte) cartes.push(() => carte(hote, f.carte)); else redessins.push(() => f.dessin(hote, choix));
    return [...tete, hote, ...(f.note ? [el("p", { class: "note" }, f.note)] : [])];
  }

  /* Pour avancer : ce qui est déjà prévu ici, et ce que d'autres territoires ont fait (retours.js) */
  const lien = (href, nom) => el("a", { href, target: "_blank", rel: "noopener" }, nom);
  const prevu = ([texte, doc]) => el("div", {}, texte, el("small", {}, lien(R.documents[doc].lien, R.documents[doc].nom)));
  const ailleurs = l => el("section", { class: "large ailleurs" }, el("h2", {}, "D'autres l'ont fait"), el("ul", {}, ...l.map(x => el("li", {},
    el("h3", {}, x.lieu), el("small", {}, `${x.ou}, ${x.annee}`), el("p", {}, x.action), el("p", {}, el("b", {}, x.resultat)), el("small", {}, "Source : ", lien(x.lien, x.source))))));
  const ecologieIndustrielle = () => el("section", { class: "large eit" }, el("h2", {}, "L'écologie industrielle, en clair"),
    el("p", {}, "Des entreprises voisines s'organisent pour consommer et jeter moins, comme dans la nature où les restes de l'un nourrissent l'autre. Deux façons de faire :"),
    el("div", {}, el("div", {}, el("h3", {}, "Partager"), el("p", {}, "Plusieurs entreprises paient ensemble ce que chacune payait seule : une collecte de cartons, une benne, une machine, une formation.")),
      el("div", {}, el("h3", {}, "Échanger"), el("p", {}, "Le déchet de l'une devient la matière de l'autre : palettes, chutes de bois, gravats, chaleur perdue."))),
    el("p", {}, "Mieux vaut commencer par le partage, souvent plus simple à organiser. " + R.ecologie_industrielle.chiffre), el("small", {}, "Source : ", lien(R.ecologie_industrielle.lien, R.ecologie_industrielle.source)));

  /* Sous-partie d'un pilier, avec sa propre grande carte. Son identifiant sert d'adresse : #circuits-courts */
  function sousPartie(b, cartes) {
    const v = vitrine(b.vitrine);
    cartes.push(v.demarrer);
    return el("section", { class: "ample partie", id: b.id }, el("h2", {}, b.titre), el("p", { class: "chapeau" }, b.chapeau), ...v.noeuds, el("div", { class: "constats" }, ...b.vitrine.constats.map(t => el("p", {}, t))));
  }

  function accueil(m) {
    m.append(el("section", { class: "ouverture" }, el("div", { class: "large" }, el("h1", {}, "Où en est l'économie circulaire sur notre territoire ?"),
        el("p", { class: "chapeau" }, "Sept façons de produire et de consommer autrement, réunies en trois axes. Choisissez un pilier pour voir ce que l'on sait des 38 communes."),
        roue(PILIERS, AXES), el("p", { class: "credit" }, "D'après le schéma de l'économie circulaire de l'ADEME."))),
      el("section", { class: "large questions" }, el("h2", {}, "Une question par pilier"), ...Object.entries(AXES).map(([cle, axe]) => el("section", { id: "axe-" + cle, style: `--c:${axe.couleur}` }, el("h3", { class: "axe-titre" }, axe.nom),
        el("ul", {}, ...PILIERS.filter(p => p.axe === cle).map(p => el("li", {}, el("a", { class: "q", href: "#" + p.id }, el("span", { class: "rond" }, icone(p.icone)), el("div", {}, el("small", {}, p.nom), el("h4", {}, p.q), el("p", {}, p.r), jauge(p)), p.mini()))))))),
      el("section", { class: "large bilan" }, el("h2", {}, "Le bilan : ce qui finit quand même en déchet"), chiffres(), el("p", {}, el("a", { href: "#recyclage" }, "Voir la page Recyclage"))),
      el("section", { class: "large libre" }, el("h3", {}, "Explorer les données"), el("p", {}, "La carte des lieux, le détail par filière et par commune, les chiffres des déchets et les fichiers à télécharger restent accessibles dans un ", el("a", { href: "explorer.html" }, "espace séparé"), ".")));
    return { redessiner: () => {}, cartes: [] };
  }

  function pilier(m, e, i) {
    // La colonne « Déjà lancé ou prévu ici » apparaît dès qu'une piste a un quatrième élément dans piliers.js : [texte, document]
    const faits = e.implique.some(p => p[3]);
    const redessins = [], cartes = [], voisine = (v, sens) => v ? el("a", { href: "#" + v.id }, el("small", {}, sens), el("b", {}, v.nom)) : el("a", { href: "#accueil" }, el("small", {}, "Retour"), el("b", {}, "Les sept piliers"));
    const v = e.vitrine && vitrine(e.vitrine);
    if (v) cartes.push(v.demarrer);
    m.append(el("section", { class: "large question" + (v ? " courte" : "") }, el("p", { class: "rang" }, el("span", { class: "rond" }, icone(e.icone)), el("span", {}, e.nom, el("small", {}, AXES[e.axe].nom))), el("h1", {}, e.q), el("p", { class: "reponse" }, e.reponse),
        ...e.blocs.filter(b => b.vitrine).map(b => el("p", { class: "vers" }, el("a", { href: "#" + b.id }, b.vers)))),
      indicateurs(e),
      ...(v ? [el("section", { class: "ample" }, el("h2", {}, e.vitrine.titre), ...v.noeuds, el("div", { class: "constats" }, ...e.vitrine.constats.map(t => el("p", {}, t))),
        el("p", {}, el("a", { href: "explorer.html#carte" }, "Chercher un lieu par nom, objet ou commune")))] : []),
      el("section", { class: "preuve" }, el("div", { class: "large" }, el("h2", {}, e.preuve.titre), ...figure(e.preuve, redessins, cartes))),
      ...e.blocs.map(b => b.vitrine ? sousPartie(b, cartes) : b.fiches ? el("section", { class: "large" }, el("h2", { class: "titre-fiches" }, b.titre), ...figure(b, redessins, cartes)) : el("section", { class: "large pourquoi" }, el("div", { class: "txt" }, el("h2", {}, b.titre), ...b.textes.map(t => el("p", {}, t))), el("div", {}, ...figure(b, redessins, cartes)))),
      el("div", { class: "large" }, el("aside", { class: "attention" }, el("h2", {}, e.attention[0]), el("p", {}, e.attention[1]))),
      ...(e.id === "ecologie" ? [ecologieIndustrielle()] : []),
      el("section", { class: "large suite" }, el("h2", {}, "Pour avancer"), el("p", { class: "unite" }, "Des premiers pas simples, à discuter. Ils n'engagent pas la collectivité."),
        tableau(["Sujet", "Levier", "Par où commencer", ...(faits ? ["Déjà lancé ou prévu ici"] : [])], e.implique.map(([levier, x, y, fait]) => [x, el("span", { class: "levier " + levier, title: LEVIERS[levier][1] }, LEVIERS[levier][0]), y, ...(faits ? [fait ? prevu(fait) : ""] : [])])),
        el("p", { class: "note" }, Object.values(LEVIERS).map(([n, quoi]) => `${n} : ${quoi.toLowerCase()}`).join(". ") + ". Du plus efficace au moins efficace." + (faits ? " La dernière colonne est relevée dans des documents publics. L'avancement réel reste à vérifier avec les services." : ""))),
      ...(R.exemples[e.id] ? [ailleurs(R.exemples[e.id])] : []),
      el("section", { class: "large methode" }, el("details", {}, el("summary", {}, "Sources et précautions"), el("ul", {}, ...e.sources.map(s => el("li", {}, s))))),
      el("nav", { class: "large voisins", "aria-label": "Piliers voisins" }, voisine(PILIERS[i - 1], "Précédent"), voisine(PILIERS[i + 1], "Suivant")));
    redessins.forEach(f => f());
    return { redessiner: () => redessins.forEach(f => f()), cartes: cartes.map(f => f()).filter(Boolean) };
  }

  // Anciennes adresses du site : elles mènent à la page « Explorer les données »
  if (["#synthese", "#carte", "#dechets", "#economie", "#methode"].includes(location.hash)) { location.replace("explorer.html" + location.hash); return; }
  // Adresses des anciennes étapes et des anciens thèmes
  const ANCIENNES = { "#produire": "#approvisionnement", "#nourrir": "#approvisionnement", "#exemple": "#approvisionnement", "#construire": "#ecoconception", "#batir": "#ecoconception", "#cooperer": "#ecologie", "#entreprendre": "#ecologie",
    "#partager": "#fonctionnalite", "#accueillir": "#consommation", "#faire-durer": "#duree", "#equiper": "#duree", "#recycler": "#recyclage", "#bilan": "#recyclage" };

  let page;
  function afficher() {
    if (location.hash === "#contenu") return;
    if (ANCIENNES[location.hash]) history.replaceState(null, "", ANCIENNES[location.hash]);
    const cible = b => "#" + b.id === location.hash, i = PILIERS.findIndex(e => cible(e) || e.blocs?.some(cible)), m = document.getElementById("contenu"), fil = document.getElementById("fil");
    page?.cartes.forEach(c => c.remove());
    fil.hidden = i < 0;
    fil.replaceChildren(el("ol", {}, ...PILIERS.map((e, k) => el("li", { class: k === i ? "ici" : null, style: couleur(e) }, el("a", { href: "#" + e.id, "aria-current": k === i ? "page" : null, "aria-label": e.nom }, e.court || e.nom)))));
    if (i < 0) m.removeAttribute("style"); else m.setAttribute("style", couleur(PILIERS[i]));
    m.replaceChildren(); bulle.cacher(); scrollTo(0, 0);
    document.title = (i < 0 ? "" : PILIERS[i].nom + " – ") + "Observatoire de l'économie circulaire";
    page = i < 0 ? accueil(m) : pilier(m, PILIERS[i], i);
    if (i >= 0 && !cible(PILIERS[i])) document.getElementById(location.hash.slice(1)).scrollIntoView();
  }
  document.getElementById("pied").textContent = `Données ouvertes collectées le ${new Date(D.collecte_le + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}.`;
  addEventListener("hashchange", afficher);
  let w = innerWidth, t; addEventListener("resize", () => { if (innerWidth === w) return; w = innerWidth; clearTimeout(t); t = setTimeout(() => page.redessiner(), 150); });
  afficher();
})();
