/* Accueil et modèle de page commun aux sept piliers (contenu dans piliers.js, roue dans roue.js). */
"use strict";
(() => {
  const D = window.DONNEES, R = window.RETOURS;

  const RECYCLAGE = PILIERS.find(p => p.chiffres), couleur = p => `--c:${AXES[p.axe].couleur}`;

  const chiffres = () => el("ul", { class: "chiffres" }, ...RECYCLAGE.chiffres.map(([v, quoi, avant]) => el("li", {}, el("b", {}, v), el("span", {}, quoi), el("small", {}, avant))));

  /* Photos des bandeaux (assets/photos), toutes libres de droits : sujet, auteur, licence, page d'origine */
  const COMMONS = "https://commons.wikimedia.org/wiki/File:", SNAP = "https://stocksnap.io/photo/";
  const PHOTOS = {
    accueil: ["Beuvron-en-Auge", "Renhour48", "CC0", COMMONS + "Beuvron-en-Auge_-_Vue_E.jpg"],
    approvisionnement: ["marché de Lannion", "Syced", "CC0", COMMONS + "Vegetables_on_a_market_stall_in_Lannion.jpg"],
    ecoconception: ["plan et outils", "JESHOOTS.com", "CC0", SNAP + "floorplan-workshop-N3BPNPN0FY"],
    ecologie: ["palettes d'une zone industrielle en Suède", "W.carter", "CC0", COMMONS + "Wooden-pallets_stacked_6.jpg"],
    fonctionnalite: ["vélos en libre-service à Séoul", "Sarang", "domaine public", COMMONS + "Bicycle-sharing_station_at_Hangang_bikeway_2.jpg"],
    consommation: ["panier de légumes", "Leonie Wise", "CC0", COMMONS + "Healthy_Grocery_Shopping_(Unsplash).jpg"],
    duree: ["outils de réparation", "The World is a Stage", "CC0", SNAP + "workshop-wrench-O8DVPXYOIY"],
    recyclage: ["copeaux d'aluminium à recycler, États-Unis", "Dennis Sloan, U.S. Air Force", "domaine public", COMMONS + "437th_MXS_airmen_hard_at_work_120510-F-LR006-012.jpg"]
  };
  // La photo est décorative : texte de remplacement vide
  const bandeau = (id, ...contenu) => el("section", { class: "bandeau photo-" + id }, el("img", { src: `assets/photos/${id}.webp`, alt: "", width: 1920, height: 960 }), ...contenu);
  const creditPhoto = id => { const [sujet, auteur, licence, page] = PHOTOS[id]; return ["Photo du bandeau : ", lien(page, sujet), `, ${auteur} (${licence}).`]; };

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

  /* Indicateurs de la liste suivie (data/indicateurs.js), avec ou sans chiffre. Seuls ceux à jour sont comptés, comme sur la page de suivi */
  const suivis = p => window.INDICATEURS.socle.filter(x => x.pilier === p.id);
  const compte = p => [suivis(p).filter(x => x.etat === "jour").length, suivis(p).length];
  const cases = (n, sur) => el("span", { "aria-hidden": "true" }, ...Array.from({ length: sur }, (_, i) => el("i", { class: i < n ? "plein" : null })));
  const jauge = p => { const [n, sur] = compte(p); return el("span", { class: "jauge", style: couleur(p) }, cases(n, sur), `${n || "Aucun"} indicateur${n > 1 ? "s" : ""} à jour sur ${sur}`); };
  const reperes = p => el("ul", { class: "connus" }, ...p.reperes.map(x => el("li", {}, el("b", {}, x.valeur), el("span", {}, x.nom), el("small", {}, x.note))));
  /* Une fiche par indicateur, la même avec ou sans chiffre. */
  const ETATS = window.INDICATEURS.etats;
  function ficheSuivi(x) {
    const docs = window.INDICATEURS.documents, v = x.valeurs.at(-1), ligne = (t, d) => d ? [el("dt", {}, t), el("dd", {}, d)] : [];
    // Mention réservée aux indicateurs mesurés comme le demande l'ADEME. Sinon, la fiche dit en quoi ils diffèrent
    const ademe = x.documents.find(d => d.doc === "ademe");
    return el("li", { class: v ? null : "vide" }, el("div", { class: "statuts" }, el("span", { class: "statut " + x.etat }, ETATS[x.etat]), ademe && !ademe.ecart ? el("span", { class: "statut ademe" }, "Indicateur ADEME") : null), el("h4", {}, x.nom),
      el("p", { class: "valeur" }, ...(v ? [el("b", {}, nb(v[1], v[1] % 1 ? x.decimales : 0)), ` ${x.unite}, en ${v[0]}`] : ["Pas encore de chiffre"])), el("p", {}, x.definition), v && x.note ? el("p", { class: "remarque" }, x.note) : null,
      el("dl", {}, ...ligne("Objectif", !x.cible ? "Pas d'objectif chiffré" : x.cible.annee > window.INDICATEURS.annee_attendue && !x.cible.texte.includes(x.cible.annee) ? `D'ici ${x.cible.annee} : ${x.cible.texte}` : x.cible.texte), ...ligne("Point de départ", !v && x.depart), ...ligne(v ? "Source" : "Où chercher", v?.[2] || x.source), ...ligne("Où en est-on", x.avancement), ...ligne("Différence avec l'ADEME", ademe?.ecart)),
      x.documents.length ? el("small", {}, "Prévu par : ", ...x.documents.flatMap((d, i) => [i ? ", " : "", lien(docs[d.doc].lien + (d.page ? "#page=" + d.page : ""), docs[d.doc].court + (d.page ? `, page ${d.page}` : ` (${d.ref})`))])) : el("small", {}, "Ajouté par l'observatoire"));
  }
  function blocSuivi(p, titre) {
    const l = suivis(p), [n, sur] = compte(p);
    const reste = ["ancien", "vide"].map(k => [l.filter(x => x.etat === k).length, ETATS[k].toLowerCase()]).filter(([k]) => k).map(([k, t]) => `${k} ${t}`);
    // Replié par défaut : seul le bilan se lit, le détail s'ouvre d'un clic
    return el("details", { class: "a-suivre" }, el("summary", {}, el("h3", {}, titre), el("span", { class: "jauge" }, cases(n, sur), [`${n || "Aucun"} à jour sur ${sur}`, ...reste].join(", "))),
      el("p", { class: "unite" }, "Liste proposée, à valider. Elle est tirée des documents de référence de la collectivité et des indicateurs de l'ADEME."),
      el("ul", { class: "suivis" }, ...l.map(ficheSuivi)), el("p", { class: "note" }, window.INDICATEURS.legende));
  }
  const listeSuivie = p => [blocSuivi(p, "Les indicateurs à suivre"), el("h3", { class: "titre-etat" }, "Repères sur le territoire"), reperes(p)];
  /* Initiatives concrètes : une fiche par projet */
  const fichesProjets = l => el("ul", { class: "projets" + (l.length === 4 ? " deux" : "") }, ...l.map(x => el("li", {}, el("small", {}, x.annee ? `${x.ville}, ${x.annee}` : x.ville), el("h3", {}, x.titre), el("p", {}, x.texte), el("p", {}, el("b", {}, x.nom)), x.montant ? el("small", {}, `Aide de ${nb(x.montant)} €`) : null)));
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
  const ecologieIndustrielle = e => el("section", { class: "large eit" }, el("h3", {}, "L'écologie industrielle, en clair"),
    el("p", {}, "Des entreprises voisines s'organisent pour consommer et jeter moins, comme dans la nature où les restes de l'un nourrissent l'autre. Deux façons de faire :"),
    el("div", {}, el("div", {}, el("h4", {}, "Partager"), el("p", {}, "Plusieurs entreprises paient ensemble ce que chacune payait seule : une collecte de cartons, une benne, une machine, une formation.")),
      el("div", {}, el("h4", {}, "Échanger"), el("p", {}, "Le déchet de l'une devient la matière de l'autre : palettes, chutes de bois, gravats, chaleur perdue."))),
    el("p", {}, el("b", {}, "Un exemple ici. "), e.exemple),
    el("p", {}, "Mieux vaut commencer par le partage, souvent plus simple à organiser. " + R.ecologie_industrielle.chiffre), el("small", {}, "Source : ", lien(R.ecologie_industrielle.lien, R.ecologie_industrielle.source)));

  /* Sous-partie d'un pilier, avec sa propre grande carte. Son identifiant sert d'adresse : #circuits-courts */
  function sousPartie(b, cartes) {
    const v = vitrine(b.vitrine);
    cartes.push(v.demarrer);
    return el("section", { class: "ample partie", id: b.id }, el("h3", {}, b.titre), el("p", { class: "chapeau" }, b.chapeau), ...v.noeuds, el("div", { class: "constats" }, ...b.vitrine.constats.map(t => el("p", {}, t))));
  }

  function accueil(m) {
    m.append(bandeau("accueil", el("div", { class: "large titre-accueil" }, el("h1", {}, "Où en est l'économie circulaire sur le territoire ?"),
        el("p", { class: "chapeau" }, "Sept façons de produire et de consommer autrement, réunies en trois axes."))),
      el("section", { class: "ouverture" }, el("div", { class: "large" },
        roue(PILIERS, AXES), el("p", { class: "credit" }, "D'après le schéma de l'économie circulaire de l'ADEME."))),
      el("section", { class: "large questions" }, el("h2", {}, "Une question par pilier"), el("p", {}, "Les barres montrent les indicateurs à jour. ", el("a", { href: "suivi.html" }, "Voir le suivi de tous les indicateurs")), ...Object.entries(AXES).map(([cle, axe]) => el("section", { id: "axe-" + cle, style: `--c:${axe.couleur}` }, el("h3", { class: "axe-titre" }, axe.nom),
        el("ul", {}, ...PILIERS.filter(p => p.axe === cle).map(p => el("li", {}, el("a", { class: "q", href: "#" + p.id }, el("span", { class: "rond" }, icone(p.icone)), el("div", {}, el("small", {}, p.nom), el("h4", {}, p.q), el("p", {}, p.r), jauge(p)), p.mini()))))))),
      el("section", { class: "large transversal" }, el("h2", {}, "Ce qui concerne tous les piliers"), el("p", {}, "Budget, formation, organisation : ces indicateurs montrent la place de l'économie circulaire dans la collectivité."), blocSuivi({ id: "transversal" }, "Les indicateurs transversaux")),
      el("section", { class: "large bilan" }, el("h2", {}, "Le bilan : ce qui finit quand même en déchet"), chiffres(), el("p", {}, el("a", { href: "#recyclage" }, "Voir la page Recyclage"))));
    return { redessiner: () => {}, cartes: [] };
  }

  /* Présentation en quatre volets : sommaire, état des lieux, déjà engagé, ailleurs, à engager */
  const adresse = (e, cle) => `${e.id}-${cle}`;
  const engagees = e => el("ul", { class: "fiches-volet" }, ...e.engage.map(x => el("li", {}, el("span", { class: "statut " + x.statut }, STATUTS[x.statut]), el("h3", {}, x.titre), el("p", {}, x.texte),
    el("small", {}, `Porté par ${x.porteur}. Source : `, x.page ? lien(`${R.documents[x.doc].lien}#page=${x.page}`, `${R.documents[x.doc].nom}, page ${x.page}`) : R.documents[x.doc].lien ? lien(R.documents[x.doc].lien, R.documents[x.doc].nom) : R.documents[x.doc].nom))));
  // Pas de retour à la ligne au milieu d'un nombre ou avant son unité
  const lie = s => s.replace(/(\d) (?=\d{3}(?!\d)|[€%]|kg|km|g\b)/g, "$1\u00a0");
  // La première phrase du résultat sert de titre, la suite vient sous l'action
  const experiences = e => el("ul", { class: "fiches-volet" + (R.exemples[e.id].length === 4 ? " deux" : "") }, ...R.exemples[e.id].map((x, k) => {
    const [titre, ...suite] = lie(x.resultat).split(/(?<=\.)\s+(?=[A-ZÀ-Ý])/);
    return el("li", { id: `${adresse(e, "exemple")}-${k}`, tabindex: "-1" }, el("small", {}, `${x.lieu}, ${x.ou}, ${x.annee}`), el("h3", {}, titre.replace(/\.$/, "")), el("p", {}, lie(x.action)), suite.length ? el("p", {}, suite.join(" ")) : null, el("small", {}, "Source : ", lien(x.lien, x.source)));
  }));
  function pistes(e) {
    const plusieurs = new Set(e.implique.map(p => p[0])).size > 1;
    // Le renvoi vers un exemple défile sans changer l'adresse de la page
    const renvoi = nom => { const k = R.exemples[e.id].findIndex(x => x.lieu === nom); return el("small", {}, "Déjà fait ailleurs : ", el("button", { type: "button", class: "renvoi", onclick: () => { const f = document.getElementById(`${adresse(e, "exemple")}-${k}`); f.scrollIntoView({ block: "center" }); f.focus({ preventScroll: true }); } }, nom)); };
    const liste = el("ul", { class: "pistes" }, ...e.implique.map(([levier, sujet, quoi, plus]) => el("li", {}, el("h3", {}, sujet, plusieurs ? el("span", { class: "levier " + levier, title: LEVIERS[levier][1] }, LEVIERS[levier][0]) : null), el("div", {}, el("p", {}, quoi), plus?.exemple ? renvoi(plus.exemple) : null))));
    return [liste, plusieurs ? el("p", { class: "note" }, Object.values(LEVIERS).map(([n, quoi]) => `${n} : ${quoi.toLowerCase()}`).join(". ") + ". Du plus efficace au moins efficace.") : null];
  }
  const sommaire = e => {
    const n = { engage: e.engage.length, ailleurs: R.exemples[e.id].length, engager: e.implique.length };
    return el("nav", { class: "sommaire", "aria-label": "Dans cette page" }, el("ol", {}, ...VOLETS.map(([cle, nom]) => el("li", {}, el("a", { href: "#" + adresse(e, cle) }, nom, n[cle] ? el("span", {}, ` (${n[cle]})`) : null)))));
  };
  /* Souligne dans le sommaire le volet en cours de lecture */
  function suivre(m) {
    const liens = [...m.querySelectorAll(".sommaire a")], volets = liens.map(a => document.getElementById(a.hash.slice(1)));
    const situer = () => { const k = volets.findLastIndex(v => v.getBoundingClientRect().top < innerHeight * .35); liens.forEach((a, i) => i === Math.max(k, 0) ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")); };
    addEventListener("scroll", situer, { passive: true }); situer();
    return () => removeEventListener("scroll", situer);
  }

  function pilier(m, e, i) {
    const redessins = [], cartes = [], voisine = (v, sens) => v ? el("a", { href: "#" + v.id }, el("small", {}, sens), el("b", {}, v.nom)) : el("a", { href: "#accueil" }, el("small", {}, "Retour"), el("b", {}, "Les sept piliers"));
    const v = e.vitrine && vitrine(e.vitrine);
    if (v) cartes.push(v.demarrer);
    // La carte vient en premier, puis les graphiques
    const bloc = b => b.vitrine ? sousPartie(b, cartes) : b.fiches ? el("section", { class: "large" }, el("h3", { class: "titre-fiches" }, b.titre), ...figure(b, redessins, cartes)) : el("section", { class: "large pourquoi" }, el("div", { class: "txt" }, el("h3", {}, b.titre), ...b.textes.map(t => el("p", {}, t))), el("div", {}, ...figure(b, redessins, cartes)));
    const premiere = v ? null : e.blocs.find(b => b.vitrine) || e.blocs.find(b => b.carte);
    const constat = [
      ...(v ? [el("section", { class: "ample" }, el("h3", {}, e.vitrine.titre), ...v.noeuds, el("div", { class: "constats" }, ...e.vitrine.constats.map(t => el("p", {}, t))))] : []),
      ...(premiere ? [bloc(premiere)] : []),
      ...(!e.preuve ? [] : [el("section", { class: "preuve" }, el("div", { class: "large" }, el("h3", {}, e.preuve.titre), ...(e.preuve.textes || []).map(t => el("p", {}, t)), ...figure(e.preuve, redessins, cartes)))]),
      ...e.blocs.filter(b => b !== premiere).map(bloc),
      el("div", { class: "large" }, el("aside", { class: "attention" }, el("h3", {}, e.attention[0]), el("p", {}, e.attention[1])))];
    const volet = (cle, ...contenu) => { const [, nom, sous] = VOLETS.find(x => x[0] === cle); return el("section", { class: "volet volet-" + cle, id: adresse(e, cle) }, el("div", { class: "large titre-volet" }, el("h2", {}, nom), el("p", {}, sous)), ...contenu); };
    const large = (...x) => el("div", { class: "large" }, ...x.filter(Boolean));
    m.append(bandeau(e.id, el("div", { class: "large question" }, el("p", { class: "rang" }, el("span", { class: "rond" }, icone(e.icone)), el("span", {}, e.nom, el("small", {}, AXES[e.axe].nom))), el("h1", {}, e.q), el("p", { class: "reponse" }, e.reponse),
        ...e.blocs.filter(b => b.vitrine).map(b => el("p", { class: "vers" }, el("a", { href: "#" + b.id }, b.vers))))),
      sommaire(e),
      // La définition passe avant les chiffres : le sujet est peu connu
      ...(e.id === "ecologie" ? [ecologieIndustrielle(e)] : []),
      volet("etat", large(...listeSuivie(e)), ...constat),
      volet("engage", large(engagees(e), el("p", { class: "note" }, "Relevé dans les documents cités. L'avancement réel reste à vérifier avec les services.")), ...(e.zoom ? [bloc(e.zoom)] : [])),
      volet("ailleurs", large(experiences(e))),
      volet("engager", large(...pistes(e))),
      el("section", { class: "large methode" }, el("details", {}, el("summary", {}, "Sources et précautions"), el("ul", {}, ...e.sources.map(s => el("li", {}, s))))),
      el("nav", { class: "large voisins", "aria-label": "Piliers voisins" }, voisine(PILIERS[i - 1], "Précédent"), voisine(PILIERS[i + 1], "Suivant")));
    redessins.forEach(f => f());
    return { redessiner: () => redessins.forEach(f => f()), cartes: cartes.map(f => f()).filter(Boolean), quitter: suivre(m) };
  }

  // Anciennes adresses du site
  if (["#economie", "#methode"].includes(location.hash)) { location.replace("sources.html"); return; }
  // Adresses des anciennes étapes et des anciens thèmes
  const ANCIENNES = { "#carte": "#duree", "#dechets": "#recyclage", "#synthese": "#accueil", "#produire": "#approvisionnement", "#nourrir": "#approvisionnement", "#exemple": "#approvisionnement", "#construire": "#ecoconception", "#batir": "#ecoconception", "#cooperer": "#ecologie", "#entreprendre": "#ecologie",
    "#partager": "#fonctionnalite", "#accueillir": "#consommation", "#faire-durer": "#duree", "#equiper": "#duree", "#recycler": "#recyclage", "#bilan": "#recyclage" };

  /* Sur téléphone, la liste des piliers se déplie sous ce bouton. Sur grand écran, elle est toujours visible et le bouton est masqué */
  const ouvrirMenu = (fil, oui) => { fil.classList.toggle("ouvert", oui); fil.querySelector("button")?.setAttribute("aria-expanded", String(oui)); };
  const menuPiliers = fil => { fil.classList.remove("ouvert"); return el("button", { type: "button", "aria-expanded": "false", "aria-controls": "liste-piliers", onclick: () => ouvrirMenu(fil, !fil.classList.contains("ouvert")) }, "Changer de pilier", el("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, el("path", { d: "M6 9l6 6 6-6" }))); };
  document.getElementById("fil").addEventListener("keydown", e => { const fil = e.currentTarget; if (e.key === "Escape" && fil.classList.contains("ouvert")) { ouvrirMenu(fil, false); fil.querySelector("button").focus(); } });

  let page, affiche;
  function afficher() {
    if (location.hash === "#contenu") return;
    if (ANCIENNES[location.hash]) history.replaceState(null, "", ANCIENNES[location.hash]);
    const cible = b => "#" + b.id === location.hash, i = PILIERS.findIndex(e => cible(e) || e.blocs?.some(cible) || VOLETS.some(([cle]) => "#" + adresse(e, cle) === location.hash)), m = document.getElementById("contenu"), fil = document.getElementById("fil");
    // Même page, autre partie : le navigateur a déjà défilé, inutile de tout reconstruire
    if (page && i >= 0 && i === affiche) { if (cible(PILIERS[i])) scrollTo(0, 0); return; }
    affiche = i;
    document.getElementById("retour").hidden = i < 0;
    page?.quitter?.();
    page?.cartes.forEach(c => c.remove());
    fil.hidden = i < 0;
    fil.replaceChildren(menuPiliers(fil), el("ol", { id: "liste-piliers" }, ...PILIERS.map((e, k) => el("li", { class: k === i ? "ici" : null, style: couleur(e) }, el("a", { href: "#" + e.id, "aria-current": k === i ? "page" : null, "aria-label": e.nom, onclick: () => ouvrirMenu(fil, false) }, el("span", { class: "court" }, e.court || e.nom), el("span", { class: "entier" }, e.nom))))));
    if (i < 0) m.removeAttribute("style"); else m.setAttribute("style", couleur(PILIERS[i]));
    m.replaceChildren(); bulle.cacher(); scrollTo(0, 0);
    document.title = (i < 0 ? "" : PILIERS[i].nom + " – ") + "Observatoire de l'économie circulaire";
    document.getElementById("pied").replaceChildren(el("p", {}, collecte), el("p", {}, ...creditPhoto(i < 0 ? "accueil" : PILIERS[i].id)));
    page = i < 0 ? accueil(m) : pilier(m, PILIERS[i], i);
    if (i >= 0 && !cible(PILIERS[i])) document.getElementById(location.hash.slice(1)).scrollIntoView();
  }
  const collecte = `Données ouvertes collectées le ${new Date(D.collecte_le + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}.`;
  addEventListener("hashchange", afficher);
  let w = innerWidth, t; addEventListener("resize", () => { if (innerWidth === w) return; w = innerWidth; clearTimeout(t); t = setTimeout(() => page.redessiner(), 150); });
  afficher();
})();
