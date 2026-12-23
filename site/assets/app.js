/* Pages et indicateurs. Aucun chiffre n'est écrit ici : tout vient de data/donnees.js, produit par les scripts. */
"use strict";
(() => {
  const D = window.DONNEES, C = window.COMPLEMENT, $ = id => document.getElementById(id);
  if (!D || !C) { $("contenu").prepend(el("p", { class: "card" }, "Les données n'ont pas pu être chargées.")); return; }
  const S = D.dechets.serie, fin = S.at(-1), debut = S[0], B = "#1E78B4", R = "#B91E27";
  const date = iso => new Date(iso + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }).replace(/^1 /, "1er ");
  const evol = (a, b) => (b - a) / a * 100, signe = v => (v > 0 ? "+" : v < 0 ? "−" : "") + nb(Math.abs(v)) + " %";
  const sens = (a, b, h, s, b_) => Math.abs(evol(a, b)) < 2 ? s : b > a ? h : b_;
  const total = s => s.matiere + s.organique + s.energie + s.stockage + s.autre, valo = s => (s.matiere + s.organique) / total(s) * 100;
  const comp = D.dechets.comparaison, moi = comp[0], an = D.dechets.annee_comparaison;
  const ecartReg = k => (moi[k] / D.normandie["kg_" + k] - 1) * 100;
  const F = Object.fromEntries(D.economie.filieres.map(f => [f.id, f])), ansE = D.economie.annees;
  $("ch-carte").textContent = `${nb(D.lieux.length)} lieux pour réparer, donner, emprunter, louer ou trier, et des indicateurs pour chacune des ${D.communes.length} communes.`;
  const reparateurs = D.lieux.filter(l => l.gestes.includes("reparer")).length;
  const loin = D.communes.filter(c => !c.recyclerie.ncpa);

  // Mêmes couleurs que dans les piliers : NCPA en rouge, les barres simples en gris bleuté
  const M = "#7C98A8";
  const carteGraphe = (id, titre, sous, dessiner, { legende, table, note, reglage } = {}) => {
    const hote = el("div");
    $(id).replaceChildren(el("h2", {}, titre), el("p", { class: "unite" }, sous), ...(reglage ? [reglage] : []),
      ...(legende ? [el("div", { class: "leg" }, ...legende.map(l => el("span", {}, el("i", { style: `background:${l.couleur}`, class: l.trait ? "trait" : null }), l.nom)))] : []),
      hote, ...(note ? [el("p", { class: "note" }, note)] : []), ...(table ? [el("details", {}, el("summary", {}, "Voir les chiffres"), el("div", { class: "tableau" }, table))] : []));
    dessiner(hote);
    return () => dessiner(hote);
  };

  const pages = {
    synthese() {
      const kpi = (nom, val, unite, cap) => el("div", { class: "kpi" }, el("p", {}, nom), el("p", { class: "val" }, val, " ", el("small", {}, unite)), el("p", { class: "cap" }, cap));
      const dech = [debut.decheterie_t, fin.decheterie_t];
      $("kpis").replaceChildren(
        kpi("Déchets ménagers et assimilés", nb(fin.dma_dgf), "kg par habitant DGF", `En ${fin.annee}, gravats compris. Par habitant INSEE : ${nb(fin.dma_insee)} kg.`),
        kpi("Ordures ménagères résiduelles", nb(fin.omr_insee), "kg par habitant INSEE", `${signe(evol(debut.omr_insee, fin.omr_insee))} depuis ${debut.annee} (${nb(debut.omr_insee)} kg).`),
        kpi("Apports en déchèterie", nb(fin.decheterie_t), "tonnes", `En ${fin.annee}, soit ${signe(evol(...dech))} depuis ${debut.annee}.`),
        kpi("Valorisation matière et organique", nb(valo(fin)), "% des tonnages", `En ${fin.annee}, contre ${nb(valo(debut))} % en ${debut.annee}.`),
        kpi("Réparation de biens", nb(F.reparation.etablissements), "établissements", `Actifs dans SIRENE, hors automobile. La base ADEME recense ${reparateurs} lieux où réparer.`),
        kpi("Lieux pour trier, donner ou réparer", nb(D.lieux.length), "lieux", `Recensés par l'ADEME dans ${D.communes.filter(c => c.lieux).length} communes sur ${D.communes.length}.`));
      const flux0 = D.dechets.annees_decheteries[0], g = D.dechets.flux.find(f => /gravats/i.test(f.nom)), r = [F.restauration.salaries[0], F.restauration.salaries.at(-1)];
      $("retenir").replaceChildren(...[
        `En ${an}, NCPA produit ${nb(Math.abs(ecartReg("insee")))} % de déchets de ${ecartReg("insee") > 0 ? "plus" : "moins"} que la moyenne normande par habitant INSEE. Par habitant DGF, l'écart est de ${nb(Math.abs(ecartReg("dgf")))} %.`,
        `Les ordures résiduelles ${sens(debut.omr_insee, fin.omr_insee, "augmentent", "sont stables", "reculent")}, tandis que les apports en déchèterie ${sens(...dech, "augmentent", "sont stables", "reculent")}. Les gravats y passent de ${nb(g[flux0])} à ${nb(g[fin.annee])} tonnes entre ${flux0} et ${fin.annee}.`,
        loin.length ? `Pour ${loin.length} communes (${nb(loin.reduce((s, c) => s + c.pop, 0))} habitants), la recyclerie la plus proche à vol d'oiseau est située hors du territoire.` : "Pour toutes les communes, la recyclerie la plus proche est située sur le territoire.",
        `La restauration emploie ${nb(r[1])} salariés en ${ansE.at(-1)}, contre ${nb(r[0])} en ${ansE[0]}. C'est un secteur clé pour les biodéchets.`
      ].map(t => el("li", {}, t)));
      return [];
    },

    dechets() {
      $("ch-dechets").textContent = `Ces tonnages comprennent les ordures ménagères, le tri et les déchèteries, y compris les apports des professionnels et les gravats. Source : ADEME, SINOE, ${debut.annee}-${fin.annee}.`;
      const ans = S.map(s => s.annee), couts = D.dechets.couts, aD = D.dechets.annees_decheteries, a0 = aD[0], a1 = aD.at(-1);
      const parts = [{ cle: "matiere", nom: "Recyclage", couleur: B }, { cle: "organique", nom: "Compostage", couleur: "#5C8A2E" }, { cle: "energie", nom: "Incinération avec énergie", couleur: "#7A5195" }, { cle: "stockage", nom: "Stockage", couleur: R }];
      const lgS = [{ nom: "Par habitant INSEE", couleur: R, valeurs: S.map(s => s.dma_insee) }, { nom: "Par habitant DGF", couleur: B, valeurs: S.map(s => s.dma_dgf) }];
      let base = "dgf", dessinComp;
      const seg = el("div", { class: "seg", role: "group", "aria-label": "Population de référence" }, ...[["dgf", "Habitant DGF"], ["insee", "Habitant INSEE"]].map(([k, n]) => el("button", { type: "button", "aria-pressed": String(k === base), onclick: e => { base = k; seg.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b === e.currentTarget)); dessinComp(); } }, n)));
      const traceComp = h => barres(h, { unite: "kg/hab", couleur: R, lignes: [...comp].sort((a, b) => b[base] - a[base]).map(c => ({ nom: c.nom, valeur: c[base], fort: c === moi, detail: [{ valeur: `${nb(c.dgf)} kg`, nom: "par habitant DGF" }, { valeur: `${nb(c.insee)} kg`, nom: "par habitant INSEE" }] })), reperes: [{ nom: "Normandie", valeur: D.normandie["kg_" + base] }] });
      const flux = D.dechets.flux.filter(f => f[a1] >= 10);
      dessinComp = carteGraphe("g-comparaison", `Comparaison avec les territoires voisins, ${an}`, "Kilogrammes par habitant, gravats compris", traceComp, { reglage: seg,
        note: `Repère national : ${nb(D.dechets.touristiques.mediane)} kg par habitant INSEE, médiane de ${D.dechets.touristiques.nombre} collectivités très touristiques. Repère normand : ${D.normandie.source}.`,
        table: tableau(["Territoire", "kg/hab DGF", "kg/hab INSEE"], [...comp.map(c => [c.nom, nb(c.dgf), nb(c.insee)]), ["Normandie", nb(D.normandie.kg_dgf), nb(D.normandie.kg_insee)]]) });
      return [dessinComp,
        carteGraphe("g-serie", "Quantités produites par habitant", "Kilogrammes par habitant, gravats compris", h => courbes(h, { annees: ans, series: lgS, unite: "kg", hauteur: 270 }), { legende: lgS.map(s => ({ ...s, trait: true })), note: "La population DGF n'est disponible qu'à partir de 2018 dans la source utilisée.",
          table: tableau(["Année", "Tonnes", "kg/hab INSEE", "kg/hab DGF", "Ordures résiduelles, kg/hab INSEE"], S.map(s => [s.annee, nb(s.dma_t), nb(s.dma_insee), nb(s.dma_dgf), nb(s.omr_insee)])) }),
        carteGraphe("g-destination", "Que deviennent les déchets ?", "Part des tonnages selon le premier traitement, en %", h => empile(h, { donnees: S, parts }), { legende: parts, note: "Le stockage comprend les déchets inertes, comme les gravats.",
          table: tableau(["Année", ...parts.map(p => p.nom + " (t)"), "Autre (t)"], S.map(s => [s.annee, ...parts.map(p => nb(s[p.cle])), nb(s.autre)])) }),
        carteGraphe("g-sites", `Apports par déchèterie, ${a1}`, "Tonnes", h => barres(h, { unite: "t", couleur: M, lignes: D.dechets.sites.filter(s => s[a1] > 0).map(s => ({ nom: s.nom.replace("Périers-en-Auge, professionnels", "Périers (pro)"), valeur: s[a1] })) }), { note: "La déchèterie professionnelle de Périers-en-Auge n'est comptée à part que depuis 2019.",
          table: tableau(["Déchèterie", ...aD], D.dechets.sites.map(s => [s.nom, ...aD.map(a => nb(s[a]))])) }),
        carteGraphe("g-flux", `Ce qui est déposé en déchèterie, ${a1}`, "Tonnes, flux de plus de 10 tonnes", h => barres(h, { unite: "t", couleur: M, lignes: flux.map(f => ({ nom: f.nom === "DEEE" ? "Appareils électriques" : f.nom, valeur: f[a1], detail: [{ valeur: `${nb(f[a1])} t`, nom: `en ${a1}` }, { valeur: `${nb(f[a0])} t`, nom: `en ${a0}` }] })) }), { table: tableau(["Flux", ...aD], D.dechets.flux.map(f => [f.nom, ...aD.map(a => nb(f[a]))])), note: "Le détail n'est publié que pour les années d'enquête." }),
        carteGraphe("g-couts", "Coût aidé du service", "Euros hors taxes par habitant INSEE", h => courbes(h, { annees: couts.map(c => c.annee), series: [{ nom: "Coût aidé", couleur: B, valeurs: couts.map(c => c.eur_insee) }], unite: "€", hauteur: 230 }), { note: `Coût restant à financer après les recettes et les aides. Dernière année disponible dans SINOE : ${couts.at(-1).annee}.`,
          table: tableau(["Année", "€/hab INSEE", "€/hab DGF", "€/tonne"], couts.map(c => [c.annee, nb(c.eur_insee), nb(c.eur_dgf), nb(c.eur_tonne)])) })];
    },

    economie() {
      $("ch-economie").textContent = `Le territoire compte ${nb(D.economie.etablissements_total)} établissements actifs, dont ${nb(D.economie.employeurs_total)} employeurs. Le secteur privé emploie ${nb(D.economie.salaries_total.at(-1))} salariés en ${ansE.at(-1)}, contre ${nb(D.economie.salaries_total[0])} en ${ansE[0]}. L'économie sociale et solidaire compte ${nb(C.ess.structures)} structures, surtout des associations. Elles réunissent ${nb(C.ess.etablissements)} établissements, dont ${nb(C.ess.employeurs)} employeurs.`;
      const [e0, e1] = [ansE[0], ansE.at(-1)];
      $("g-filieres").replaceChildren(el("h2", {}, "Les filières suivies"), el("p", { class: "unite" }, `Établissements : SIRENE au ${date(D.sirene_au)}. Salariés : URSSAF, secteur privé.`),
        el("div", { class: "tableau" }, tableau(["Filière", "Établissements actifs", "dont employeurs", `Salariés ${e0}`, `Salariés ${e1}`, "Évolution"], D.economie.filieres.map(f => {
          const s = f.salaries; return [f.nom, nb(f.etablissements), nb(f.employeurs), s ? nb(s[0]) : "non couvert", s ? nb(s.at(-1)) : "non couvert", !s ? "–" : s[0] < 50 ? "effectif trop faible" : signe(evol(s[0], s.at(-1)))]; }))));
      const suivies = D.economie.filieres.filter(f => f.salaries);
      $("g-emploi").replaceChildren(...suivies.map(f => el("article", { class: "card", id: "e-" + f.id })));
      return suivies.map(f => carteGraphe("e-" + f.id, f.nom, `${nb(f.salaries.at(-1))} salariés en ${e1}`, h => courbes(h, { annees: ansE, series: [{ nom: f.nom, couleur: B, valeurs: f.salaries }], unite: "salariés", hauteur: 150 })));
    },

    methode() {
      const lien = (t, u) => el("a", { href: u, target: "_blank", rel: "noopener" }, t);
      $("t-sources").replaceChildren(tableau(["Source", "Contenu", "Période"], [
        [lien("ADEME, SINOE (synthèse)", "https://data.ademe.fr/datasets/sinoe59-indic-synth-acteur"), "Tonnages, ratios et destinations", `${debut.annee}-${S.filter(s => s.source === "synthèse").at(-1).annee}`],
        [lien("ADEME, SINOE V3", "https://data.sinoe-dechets.ademe.fr/datasets"), "Déchèteries, coûts, année la plus récente", `${D.dechets.annees_decheteries[0]}-${fin.annee}`],
        [lien("ADEME, acteurs de l'économie circulaire", "https://data.ademe.fr/datasets/longue-vie-aux-objets-acteurs-de-leconomie-circulaire"), "Lieux de la carte", date(D.collecte_le)],
        [lien("INSEE, base SIRENE", "https://www.data.gouv.fr/datasets/base-sirene-des-entreprises-et-de-leurs-etablissements-siren-siret"), "Établissements actifs, en totaux", date(D.sirene_au)],
        [lien("URSSAF", "https://open.urssaf.fr/explore/dataset/etablissements-et-effectifs-salaries-au-niveau-commune-x-ape-last"), "Salariés du privé", `${ansE[0]}-${ansE.at(-1)}`],
        [lien("DGCL, via l'OFGL", "https://data.ofgl.fr/explore/dataset/dotations-communes"), "Populations INSEE et DGF", `2018-${D.annee_population}`],
        [lien(D.normandie.source, D.normandie.lien), "Moyenne normande des déchets ménagers", String(D.normandie.annee)],
        [lien("Agence Bio", "https://www.data.gouv.fr/datasets/professionnels-engages-en-bio"), "Opérateurs bio engagés, en totaux", date(C.collecte_le)],
        [lien("Ministère de la Transition écologique, Sitadel", "https://www.statistiques.developpement-durable.gouv.fr/liste-des-permis-de-construire-et-autres-autorisations-durbanisme"), "Surfaces de logement autorisées", `${C.batiment.debut}-${C.batiment.fin}`],
        [lien("INSEE, recensement", "https://catalogue-donnees.insee.fr/fr/catalogue/recherche/DS_RP_SERIE_HISTORIQUE"), "Logements vacants et résidences secondaires", String(C.logements.at(-1).annee)],
        [lien("Cerema, Cartofriches", "https://www.data.gouv.fr/datasets/sites-references-dans-cartofriches"), "Friches recensées", date(C.collecte_le)],
        [lien("Géorisques", "https://www.georisques.gouv.fr/risques/installations"), "Installations classées, en totaux", date(C.collecte_le)],
        [lien("ESS France, via data.gouv.fr", "https://www.data.gouv.fr/datasets/reexposition-de-la-liste-des-entreprises-de-less"), "Structures de l'économie sociale et solidaire", new Date(C.ess.liste_au + "-15T12:00").toLocaleDateString("fr-FR", { month: "long", year: "numeric" })],
        [lien("Ministère de l'Intérieur, répertoire des associations", "https://www.data.gouv.fr/datasets/repertoire-national-des-associations"), "Objet déclaré des associations", date(C.ess.associations_au)],
        [lien("IGN", "https://geoservices.ign.fr/adminexpress"), "Contours des communes", "–"]]));
      const mal = D.lieux.filter(l => !l.place).length;
      $("precautions").replaceChildren(...[
        "Deux populations sont utilisées. La population INSEE compte les résidents permanents. La population DGF ajoute notamment un habitant par résidence secondaire : c'est une convention, pas une mesure de la fréquentation touristique.",
        "Les ratios sont recalculés à partir des tonnages. Ils peuvent différer des ratios publiés, notamment en 2022, où SINOE ne retient pas la collecte des ordures ménagères.",
        `Les données de ${fin.annee} proviennent d'une publication plus récente et peuvent encore être révisées.`,
        "La comparaison avec la Normandie suppose un traitement identique des gravats, qui reste à confirmer.",
        `La base ADEME n'est pas exhaustive et un même site peut y figurer plusieurs fois.${mal ? ` ${mal} lieux y sont mal géolocalisés : ils restent dans la liste, mais pas sur la carte.` : ""}`,
        "Les distances sont mesurées à vol d'oiseau depuis la mairie.",
        "La classification des activités change en janvier 2027. Les comptages SIRENE devront alors être adaptés pour rester comparables."
      ].map(t => el("li", {}, t)));
      $("csv").replaceChildren(...[["dechets_serie", "Déchets : tonnages, ratios et destinations par an"], ["dechets_comparaison", "Déchets : comparaison avec les voisins"], ["decheteries_sites", "Apports par déchèterie"], ["decheteries_flux", "Apports par flux"], ["couts", "Coût aidé du service"], ["themes_comparaison", "Sept piliers : comparaison avec les voisins"], ["themes_communes", "Sept piliers : bio, emploi et résidences secondaires par commune"], ["circuits_courts", "Circuits courts : fermes, marchés, AMAP et artisans"], ["zones_activites", "Zones d'activités : établissements par secteur"], ["economie_solidaire", "Économie sociale et solidaire : structures liées à l'économie circulaire"], ["projets_ademe", "Projets d'écoconception et de tourisme durable aidés par l'ADEME"], ["vegetaux", "Végétaux : déchèterie et collecte à domicile"], ["cimenterie_dechets", "Déchets traités par la cimenterie de Ranville"], ["filieres", "Établissements et salariés par filière"], ["communes", "Indicateurs par commune"], ["lieux", "Lieux de la carte"]].map(([f, n]) => el("li", {}, el("a", { href: `data/csv/${f}.csv`, download: `${f}.csv` }, n))));
      return [];
    }
  };

  const traces = {};
  function afficher() {
    const p = ["synthese", "carte", "dechets", "economie", "methode"].find(x => "#" + x === location.hash) || "carte";
    document.querySelectorAll(".page").forEach(s => s.classList.toggle("on", s.id === "p-" + p));
    document.querySelectorAll(".onglets a").forEach(a => { const ici = a.hash === "#" + p; a.parentNode.classList.toggle("ici", ici); ici ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"); if (ici) a.parentNode.scrollIntoView({ block: "nearest", inline: "center" }); });
    bulle.cacher();
    if (p === "carte") carte.ouvrir();
    else traces[p] ? traces[p].forEach(f => f()) : traces[p] = pages[p]();
    scrollTo(0, 0);
  }
  $("pied").textContent = `Normandie Cabourg Pays d'Auge. Données collectées le ${date(D.collecte_le)}. Sources ouvertes, détaillées dans « Données et méthode ».`;
  addEventListener("hashchange", afficher);
  let attente, largeur = innerWidth;
  addEventListener("resize", () => { if (innerWidth === largeur) return; largeur = innerWidth; clearTimeout(attente); attente = setTimeout(() => { const p = document.querySelector(".page.on").id.slice(2); traces[p]?.forEach(f => f()); }, 150); });
  afficher();
})();
