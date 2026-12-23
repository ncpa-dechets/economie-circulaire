/* Contenu des sept piliers de l'économie circulaire, d'après l'ADEME. Les chiffres viennent de donnees.js et complement.js ; les constats des titres sont vérifiés par controler.py. */
"use strict";
const NBSP = "\u00a0", pct = (v, d = 0) => nb(v, d) + NBSP + "%";
const TEINTE = { rouge: "#B91E27", ambre: "#B8741A", bleu: "#1E78B4", fonce: "#566163", moyen: "#7C98A8", pale: "#A9BAC4" };
/* Les trois axes de l'ADEME : chacun regroupe un ou plusieurs piliers */
const AXES = { offre: { nom: "Offre des acteurs économiques", couleur: "#1E6FA8" }, demande: { nom: "Demande et comportement des consommateurs", couleur: "#55802B" }, dechets: { nom: "Gestion des déchets", couleur: "#B8520F" } };
const mini = {
  lignes: (l, max = Math.max(...l.map(r => r[1]))) => el("div", { class: "mini", "aria-hidden": "true" }, ...l.map(([n, v, c, t]) => el("div", { class: "l" }, el("span", {}, n), el("b", {}, t || nb(v)), el("i", { style: `width:${v ? Math.max(1, v / max * 100) : 0}%;background:${c}` })))),
  bande: (l, legende) => el("div", { class: "mini", "aria-hidden": "true" }, el("div", { class: "bande" }, ...l.map(([v, c]) => el("i", { style: `flex:${v};background:${c}` }))), legende)
};

/* Sur petit écran, les libellés longs sont abrégés pour tenir à gauche des barres */
const COURTS = { "Bâtiment et travaux publics": "Bâtiment", "Électrique et électronique": "Électrique", "Céréales et grandes cultures": "Céréales, cultures", "Fruits, légumes et plantes": "Fruits et légumes",
  "Culture et élevage associés": "Culture et élevage", "Confitures et conserves": "Confitures", "Farine et légumes secs": "Farine, légumes secs", "Location : sport et loisirs": "Location : sport" };
const barresAdaptees = (h, o) => barres(h, h.clientWidth < 480 ? { ...o, lignes: o.lignes.map(l => ({ ...l, nom: COURTS[l.nom] || l.nom })) } : o);

/* Chaque piste indique le levier qu'elle actionne, du plus au moins efficace */
const LEVIERS = { eviter: ["Éviter", "Ne pas produire le déchet"], prolonger: ["Prolonger", "Réparer, réemployer, partager"], recycler: ["Recycler", "Donner une autre vie à la matière"] };

const PILIERS = (() => {
  const D = window.DONNEES, C = window.COMPLEMENT, T = TEINTE, S = D.dechets.serie, a = S[0], z = S.at(-1), B = C.batiment, V = C.voisins, moi = V[0];
  const F = Object.fromEntries(D.economie.filieres.map(f => [f.id, f])), rep = F.reparation, nc = D.communes.length;
  const compter = l => Object.entries(l.reduce((o, k) => ({ ...o, [k]: (o[k] || 0) + 1 }), {})).sort((x, y) => y[1] - x[1]);
  const voisins = (cle, unite, decimales, plus) => h => barresAdaptees(h, { unite, decimales, couleur: T.rouge, lignes: [...V].sort((x, y) => y[cle] - x[cle]).map(v => ({ nom: v.nom, valeur: v[cle], fort: v === moi, detail: [{ valeur: nb(v[cle], decimales), nom: unite }, ...(plus ? plus(v) : [])] })) });
  const rang = k => { const r = 1 + V.filter(v => v[k] > moi[k]).length; return r === 1 ? "1er" : r + "e"; };
  const parCommune = o => c => o[c.code] || 0;
  const POPULATION = [["insee", "Habitants à l'année"], ["dgf", "Avec résidences secondaires"]];

  const AD = D.dechets.annees_decheteries, fluxDe = nom => D.dechets.flux.find(f => f.nom === nom), x100 = (x, y) => (y / x - 1) * 100;
  // Se nourrir et cultiver
  const K = C.cantines, veg = C.vegetaux, v0 = veg[0], v1 = veg.at(-1);
  const agri = F.agriculture.etablissements, [g1, g2] = C.agriculture, communesBio = Object.values(C.bio.communes).filter(Boolean).length;
  const Q = C.circuits, RA = Q.recensement, ra = RA[0], CC = Q.lieux.filter(l => !l.annexe), fermes = CC.filter(l => l.circuit === "ferme"), avecFerme = new Set(fermes.map(l => l.commune)).size;
  const sansCC = nc - new Set(CC.map(l => l.commune)).size, produitsCC = compter(fermes.flatMap(l => l.produits)), evolRA = i => (ra[i][1] / ra[i][0] - 1) * 100;
  // Bâtir et aménager
  const logt = C.logements.at(-1), friches = C.friches.sans_projet + C.friches.avec_projet, pic = B.serie.reduce((m, s, i) => s.neuf_m2 > B.serie[m].neuf_m2 ? i : m, 0);
  const gravats = fluxDe("Déblais et gravats");
  // S'équiper
  const jetes = [["Encombrants", "Encombrants"], ["Mobilier", "Meubles, collecte séparée"], ["DEEE", "Appareils électriques"]].map(([k, nom]) => ({ nom, avant: fluxDe(k)[a.annee], apres: fluxDe(k)[z.annee] }));
  const jAvant = jetes.reduce((s, j) => s + j.avant, 0), jApres = jetes.reduce((s, j) => s + j.apres, 0);
  const nPret = C.pret.bibliotheques + C.pret.boites;
  const sansPret = nc - new Set(D.lieux.filter(l => l.gestes.includes("emprunter")).map(l => l.commune)).size;
  const aReparer = D.lieux.filter(l => l.gestes.includes("reparer")), eviter = D.lieux.filter(l => l.famille !== "trier"), villes = compter(eviter.map(l => l.ville));
  const servies = new Set(eviter.map(l => l.commune)).size, loin = D.communes.filter(c => !c.recyclerie.ncpa), maxi = D.communes.reduce((m, c) => c.recyclerie.km > m.recyclerie.km ? c : m);
  // Accueillir
  const H = C.hebergements, litsRS = logt.secondaires * 5;
  // Entreprendre
  const cim = C.cimenterie, cz = cim.at(-1), utilise = s => s.matiere + s.energie, pros = D.dechets.sites.find(s => /professionnels/.test(s.nom)), AP = AD.filter(x => pros[x]), p0 = pros[AP[0]], p1 = pros[AP.at(-1)];
  // Montrer l'exemple
  const M = C.marches, aides = C.aides.map(x => [/Objectifs Territorial/.test(x.objet) ? "Contrat d'Objectifs Territorial 2024-2028" : /biodéchets/.test(x.objet) ? "Collecte séparée des biodéchets" : /tarification incitative/.test(x.objet) ? "Étude sur la tarification incitative" : /AVELO/.test(x.objet) ? "Politique cyclable (AVELO 3)" : x.objet, x.annee, x.montant]);
  const emploi = Object.entries(C.emploi.communes).sort((x, y) => y[1] - x[1]), totalE = emploi.reduce((s, e) => s + e[1], 0), nomC = code => D.communes.find(c => c.code === code).nom;
  const top3 = emploi.slice(0, 3), partTop = top3.reduce((s, e) => s + e[1], 0) / totalE * 100;
  const echanges = { "Carrières": "Accueil de déblais inertes en remblai", "Ciment": "Combustibles et matières de substitution", "Briques et céramiques": "Argiles, chaleur perdue", "Fonderie": "Métaux, sables usagés", "Béton et granulats": "Gravats triés et concassés", "Élevage": "Fumier et lisier", "Déchèteries": "Bois, métaux, gravats, déchets verts" };
  // Bilan
  const total = s => s.matiere + s.organique + s.energie + s.stockage + s.autre, valo = s => (s.matiere + s.organique) / total(s) * 100;
  const flux = D.dechets.flux.map(f => ({ nom: f.nom === "DEEE" ? "Appareils électriques" : f.nom, avant: f[a.annee], apres: f[z.annee], plus: f[z.annee] - f[a.annee] })).filter(f => f.plus >= 100).sort((x, y) => y.plus - x.plus);
  const hausse = z.decheterie_t - a.decheterie_t, cent = v => nb(Math.round(v / 100) * 100), refus = D.dechets.refus.at(-1);
  const parts = [{ cle: "matiere", nom: "Recyclage", couleur: T.bleu }, { cle: "organique", nom: "Compostage", couleur: "#5C8A2E" }, { cle: "energie", nom: "Incinération avec énergie", couleur: "#7A5195" }, { cle: "stockage", nom: "Stockage", couleur: T.rouge }];
  // Les sept piliers
  const AC = C.acces, ZA = C.zones, eco = C.projets.filter(p => p.theme === "ecoconception"), durables = C.projets.filter(p => p.theme === "tourisme");
  const somme = (l, k) => l.reduce((s, x) => s + x[k], 0), nCircuit = c => Q.lieux.filter(l => l.circuit === c && !l.annexe).length, casiers = Q.lieux.filter(l => l.circuit === "panier" && /casier/i.test(l.nom)).length, amap = nCircuit("panier") - casiers;
  const secteursZA = Object.entries(ZA.flatMap(x => Object.entries(x.secteurs)).reduce((o, [k, n]) => ({ ...o, [k]: (o[k] || 0) + n }), {})).sort((x, y) => y[1] - x[1]);
  const pro = C.location.find(x => /professionnel/.test(x.nom)).n, velos = D.lieux.filter(l => l.gestes.includes("louer") && l.objets.includes("Vélo, sport et mobilité")).length;
  const dons = D.lieux.filter(l => l.gestes.includes("donner")), bonus = aReparer.filter(l => l.bonus).length;
  const pav = D.lieux.filter(l => l.type === "Point d'apport volontaire public"), pavCommunes = new Set(pav.map(l => l.commune)).size;
  const reprises = D.lieux.filter(l => l.objets.includes("Matériaux de chantier")).length;
  // La base ADEME décrit certaines déchèteries plusieurs fois : une seule fiche par commune
  const dech = l => l.type === "Déchèterie", fiches = D.lieux.filter(l => dech(l) && /déchèterie/i.test(l.nom)).filter((l, i, t) => t.findIndex(x => x.commune === l.commune) === i);
  const tri = D.lieux.filter(l => l.famille === "trier" && (!dech(l) || fiches.includes(l))).map(l => ({ ...l, tri: true }));
  const alternatives = [...Q.lieux.filter(l => l.circuit !== "artisan").map(l => ({ ...l, gestes: [] })), ...eviter.filter(l => !l.gestes.includes("reparer") || l.recyclerie || categorie(l).id !== "reparer")];
  const quinze = k => h => barresAdaptees(h, { unite: "% des habitants", couleur: T.rouge, lignes: [["En voiture", AC[k].voiture], ["À pied", AC[k].pied]].map(([nom, v]) => ({ nom, valeur: v.part, detail: [{ valeur: nb(v.part) + NBSP + "%", nom: "des habitants" }, { valeur: nb(v.communes), nom: `communes sur ${nc}` }] })) });
  const MAIRIE = "Trajet calculé depuis la mairie : tous les habitants d'une commune y sont placés. C'est une approximation, surtout à pied.";

  /* Indicateurs : disponible(nom, valeur, précision) ou manquant(nom, où trouver la donnée) */
  const disponible = (nom, valeur, note) => ({ nom, valeur, note }), manquant = (nom, source) => ({ nom, source });

  const piliers = [
    { id: "approvisionnement", axe: "offre", nom: "Approvisionnement durable", court: "Approvision\u00adnement", icone: "nourrir", cle: `${ra.circuits_courts[1]} fermes en circuit court`, q: "Comment le territoire s'approvisionne‑t‑il en biens et ressources ?",
      r: `Une ferme sur quatre vend en circuit court, et ${nb(C.bio.producteurs)} producteurs sont en bio. Les achats publics, eux, restent mal connus.`,
      mini: () => mini.lignes([["Exploitations agricoles, 2020", ra.exploitations[1], T.pale], ["en circuit court", ra.circuits_courts[1], T.fonce], ["en vente directe", ra.vente_directe[1], T.fonce]]),
      reponse: "Le territoire produit surtout de l'élevage, et le bio y est plus présent que chez les voisins. Une ferme sur quatre vend en circuit court. Les achats des cantines et des collectivités restent mal connus.",
      indicateurs: [disponible("Exploitations en circuit court", nb(ra.circuits_courts[1]), `sur ${ra.exploitations[1]} en 2020`),
        disponible("Exploitations en vente directe", nb(ra.vente_directe[1]), `en 2020, contre ${ra.vente_directe[0]} en 2010`),
        disponible("Producteurs bio", nb(C.bio.producteurs), `soit ${nb(moi.part_bio, 1)} pour 100 établissements agricoles`),
        disponible("Marchés et points de vente locaux", nb(CC.length), `dont ${fermes.length} fermes, ${nCircuit("marche")} marchés et ${amap} AMAP`),
        disponible("Bio dans les cantines", `${K.bio_min} à ${K.bio_max} %`, `${K.declarees} cantines sur ${K.recensees} ont déclaré leurs achats`),
        disponible("Marchés publics avec mention environnementale", pct(M.avec_mention / M.total * 100), `${M.avec_mention} marchés de NCPA sur ${M.total}, déclaration incomplète`)],
      preuve: { titre: "Davantage de producteurs bio que chez les voisins", unite: "Producteurs bio pour 100 établissements agricoles et de pêche",
        dessin: voisins("part_bio", "pour 100 établissements", 1, v => [{ valeur: nb(v.bio), nom: "producteurs bio" }, { valeur: nb(v.agricoles), nom: "établissements agricoles" }]) },
      blocs: [
        { titre: "Une ferme sur quatre vend en circuit court", unite: "Part des exploitations vendant en circuit court en 2020, en %",
          textes: [`${ra.circuits_courts[1]} des ${ra.exploitations[1]} exploitations sont concernées, contre ${Q.normandie_pct}${NBSP}% en Normandie et ${Q.france_pct}${NBSP}% en France.`,
            `Elles étaient ${ra.circuits_courts[0]} en 2010. Dans le même temps, le nombre total d'exploitations a reculé de ${pct(-evolRA("exploitations"))}. La définition s'est un peu élargie entre les deux dates : une partie de la hausse vient de là.`],
          dessin: h => barresAdaptees(h, { unite: "% des exploitations", couleur: T.rouge, lignes: [...RA].sort((x, y) => y.part - x.part).map(x => ({ nom: x.nom, valeur: x.part, fort: x === ra,
            detail: [{ valeur: nb(x.circuits_courts[1]), nom: `exploitations sur ${nb(x.exploitations[1])} en 2020` }, { valeur: nb(x.circuits_courts[0]), nom: `sur ${nb(x.exploitations[0])} en 2010` }] })), reperes: [{ nom: "Normandie", valeur: Q.normandie_pct }] }) },
        { id: "circuits-courts", titre: "Circuits courts : où acheter au plus près du producteur ?", vers: "Voir la carte des circuits courts",
          chapeau: "Un circuit court compte au plus un intermédiaire entre le producteur et l'acheteur. Cliquez sur un repère pour voir les produits.",
          vitrine: { lieux: Q.lieux, categories: CIRCUITS, note: "Horaires à vérifier avant de se déplacer.",
            constats: [`${fermes.length} fermes vendent directement, dans ${avecFerme} communes sur ${nc}. L'une d'elles a deux points de vente. ${fermes.filter(l => l.bio).length} fermes sont certifiées bio.`,
              `${sansCC} communes n'ont aucun lieu recensé. La carte est incomplète : le recensement agricole comptait ${ra.vente_directe[1]} fermes en vente directe en 2020.`] } },
        { titre: `${produitsCC[0][0]} en tête des ventes à la ferme`, unite: "Fermes de la carte par famille de produits, une ferme pouvant en vendre plusieurs",
          textes: [`${produitsCC[0][1]} des ${fermes.length} fermes de la carte vendent des produits cidricoles. Le lait et le fromage, eux, ne concernent que ${produitsCC.find(p => p[0] === "Lait et fromage")[1]} fermes.`],
          dessin: h => barresAdaptees(h, { unite: "fermes", couleur: T.moyen, lignes: produitsCC.map(([nom, valeur]) => ({ nom, valeur })) }) },
        { titre: `Le bio est présent dans ${communesBio} communes`, unite: "Opérateurs bio par commune",
          textes: [`${nb(C.bio.producteurs)} des ${nb(C.bio.operateurs)} opérateurs sont des producteurs. Les autres transforment ou vendent.`],
          carte: { valeur: parCommune(C.bio.communes), bornes: [0, 1, 2, 3], unite: "opérateurs" } },
        { titre: "Une agriculture tournée vers l'élevage", unite: "Établissements par activité principale",
          textes: [`Les élevages de bovins et de chevaux réunissent ${pct((g1.n + g2.n) / agri * 100)} des établissements. Les fruits, légumes et plantes en représentent ${pct(C.agriculture.find(x => /^Fruits/.test(x.nom)).n / agri * 100)}.`],
          dessin: h => barresAdaptees(h, { unite: "établissements", couleur: T.moyen, lignes: C.agriculture.map(x => ({ nom: x.nom, valeur: x.n })) }) },
        { titre: "Peu de cantines publient leurs achats", unite: `Cantines du territoire, achats de ${K.annee}`,
          textes: [`Le registre national recense ${K.recensees} cantines. ${K.declarees} ont déclaré leurs achats de ${K.annee}, avec ${K.bio_min} à ${K.bio_max}${NBSP}% de bio.`, "La loi EGalim demande 50 % de produits durables et de qualité, dont 20 % de bio."],
          dessin: h => barresAdaptees(h, { unite: "cantines", couleur: T.moyen, lignes: [["Recensées", K.recensees], ["Achats déclarés", K.declarees], ["Au moins 20 % de bio", K.objectif_bio]].map(([nom, valeur]) => ({ nom, valeur })) }) },
        { titre: `${M.avec_mention} marchés sur ${M.total} déclarés avec une mention environnementale`, unite: `Marchés de NCPA publiés de ${M.debut} à ${M.fin}`,
          textes: ["La mention est renseignée par l'acheteur au moment de publier le marché. Les marchés des communes ne sont pas compris."],
        dessin: h => barresAdaptees(h, { unite: "marchés", couleur: T.rouge, lignes: M.annees.flatMap(x => [{ nom: `${x.annee} : publiés`, valeur: x.total, fort: false }, { nom: "avec mention", valeur: x.avec_mention, fort: true }]) }),
        note: `Ce chiffre sous-estime la réalité : ${M.bio_sans_mention} marchés portant sur des produits bio sont déclarés sans mention environnementale.` },
        { titre: "Ce que NCPA achète", unite: `Marchés publiés de ${M.debut} à ${M.fin}, par nature`,
          textes: ["Chaque type d'achat ouvre des possibilités : matériaux de réemploi pour les travaux, reconditionné pour les fournitures, réutilisable pour les services."],
          dessin: h => barresAdaptees(h, { unite: "marchés", couleur: T.moyen, lignes: Object.entries(M.types).map(([nom, valeur]) => ({ nom, valeur })) }) }],
      attention: ["Le bio ne dit pas tout", "Le label renseigne sur les pratiques, pas sur le lieu où les produits sont consommés. De même, un circuit court n'est pas toujours local : la vente à distance en fait partie. Et un artisan installé ici peut acheter ses ingrédients ailleurs."],
      implique: [["eviter", "Les débouchés locaux", `Organiser une rencontre entre les producteurs, les cantines et quelques-uns des ${nb(F.restauration.etablissements)} établissements de restauration.`, ["Place de marché en ligne Okolo, lancée en 2022.", "pcaet"]],
        ["eviter", "Les circuits courts", "Compléter la carte avec les producteurs et la Chambre d'agriculture, puis tester un casier fermier en libre-service dans une commune sans point de vente."],
        ["eviter", "Les achats", "Compléter la déclaration des marchés, puis suivre chaque année la part du réemployé et du recyclé, comme le prévoit la loi AGEC.", ["Toutes les communes doivent être informées de leurs obligations d'achat en réemploi.", "syvedac"]]],
      sources: ["Opérateurs bio : Agence Bio, certificats en cours à la date de collecte. Un opérateur présent dans deux communes est compté dans chacune sur la carte.", "Établissements : INSEE, SIRENE, activité principale déclarée. Une partie correspond à de très petites activités.", "Carte des circuits courts : liste de l'office de tourisme Normandie Pays d'Auge, Agence Bio, guide de Bio en Normandie 2025-2026 et OpenStreetMap, relevés le " + new Date(Q.releve_le + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) + ". Positions : DATAtourisme et Base adresse nationale. Seuls les lieux situés dans les 38 communes et vendant des produits alimentaires sont affichés.", "Exploitations en circuit court : Agreste, recensements agricoles 2010 et 2020, hors vin, sièges situés sur le territoire dans ses limites de 2022 (39 communes).", "Cantines : ministère de l'Agriculture, registre national et résultats de la plateforme « ma cantine ». Une cantine absente du registre n'est pas comptée.", "Marchés : données essentielles de la commande publique, fichier consolidé sur data.gouv.fr, acheteurs rattachés à NCPA. Les communes ne sont pas comprises.", "Un marché transmis deux fois, avec la même date et le même montant, est compté une fois. Quelques doublons peuvent subsister.", "Depuis le 22 août 2026, les nouvelles consultations doivent prendre en compte l'environnement, sauf exceptions. Les marchés plus anciens n'y étaient pas tenus."] },

    { id: "ecoconception", axe: "offre", nom: "Écoconception", icone: "ecoconception", cle: `${eco.length} projets aidés par l'ADEME`, q: "Comment réduire les impacts des produits et équipements dès leur conception ?",
      r: `${eco.length} entreprises ou collectifs du territoire ont été aidés par l'ADEME. Dans le bâtiment, ${pct(B.ncpa.part)} des surfaces de logement viennent de l'existant.`,
      mini: () => mini.bande([[B.ncpa.transforme_m2, T.fonce], [B.ncpa.neuf_m2, T.pale]], "Logement : surface transformée, surface neuve"),
      reponse: `Quelques initiatives concrètes existent : ${eco.length} projets ont été aidés par l'ADEME. Aucune base ne recense les autres. Dans le bâtiment, on part encore rarement de l'existant.`,
      indicateurs: [disponible("Projets d'écoconception aidés par l'ADEME", nb(eco.length), `${nb(somme(eco, "montant"))} € depuis ${Math.min(...eco.map(p => p.annee))}`),
        manquant("Entreprises engagées dans une démarche d'écoconception", "CCI, CMA, développement économique"), manquant("Projets publics qui tiennent compte du cycle de vie", "services techniques de NCPA et des communes"),
        manquant("Chantiers intégrant des matériaux de réemploi", "services techniques, clauses des marchés")],
      preuve: { titre: `${eco.length} initiatives d'ici`, unite: "Projets situés sur le territoire et aidés par l'ADEME", fiches: eco },
      blocs: [
        { titre: "La transformation reste rare, comme sur la côte voisine",
          textes: [`Transformer un bâtiment évite des matériaux neufs. Entre ${B.debut} et ${B.fin}, ${pct(B.ncpa.part)} des surfaces de logement autorisées viennent d'un bâtiment existant.`, "Rénover sans créer de logement n'est pas compté."], unite: `Part des surfaces de logement issues d'un bâtiment transformé, ${B.debut}-${B.fin}, en %`,
        dessin: h => barresAdaptees(h, { unite: "%", decimales: 1, couleur: T.rouge, lignes: [...V].sort((x, y) => y.transforme - x.transforme).map(v => ({ nom: v.nom, valeur: v.transforme, fort: v === moi })), reperes: [{ nom: "Calvados", valeur: B.calvados.part }] }) },
        { titre: "Le neuf domine chaque année", unite: "Surfaces de logement autorisées, en m²", legende: [["Construction neuve", T.bleu], ["Bâtiment transformé", T.rouge]],
          textes: [`Le neuf a culminé en ${B.annees[pic]}, avec ${cent(B.serie[pic].neuf_m2)} m² autorisés. Il est redescendu à ${cent(B.serie.at(-1).neuf_m2)} m² en ${B.fin}.`, `Les surfaces transformées n'ont jamais dépassé ${cent(Math.max(...B.serie.map(s => s.transforme_m2)))} m² par an.`],
          dessin: h => courbes(h, { annees: B.annees, unite: "m²", hauteur: 260, series: [{ nom: "Construction neuve", couleur: T.bleu, valeurs: B.serie.map(s => s.neuf_m2) }, { nom: "Bâtiment transformé", couleur: T.rouge, valeurs: B.serie.map(s => s.transforme_m2) }] }) },
        { titre: "Peu de logements vacants à reconquérir", unite: `Part des logements vacants en ${logt.annee}, en %`,
          textes: [`Le territoire compte ${nb(logt.vacants)} logements vacants, soit ${pct(logt.vacants / logt.total * 100, 1)} du parc.`, `S'y ajoutent ${friches} friches recensées et non reconverties, dont ${C.friches.avec_projet} avec un projet.`],
          dessin: voisins("part_vacants", "% des logements", 1, v => [{ valeur: nb(v.vacants), nom: "logements vacants" }]) },
        { titre: "Une démarche déjà soutenue par l'ADEME",
          textes: [`${aides.length} aides de l'ADEME ont été accordées à NCPA depuis ${Math.min(...aides.map(x => x[1]))}, pour ${nb(Math.round(aides.reduce((s, x) => s + x[2], 0) / 1000))} 000 €.`, "Le Contrat d'Objectifs Territorial s'appuie sur deux référentiels de l'ADEME, dont celui de l'économie circulaire."],
          dessin: h => h.replaceChildren(el("div", { class: "echanges" }, tableau(["Objet", "Année", "Montant"], aides.map(([o, an, m]) => [o, String(an), `${nb(m)} €`])))) }],
      attention: ["Peu de chiffres, et c'est normal", "L'écoconception se joue dans les choix des entreprises et des services. Les aides de l'ADEME ne montrent que les projets qui ont demandé un soutien. Un recueil d'initiatives, complété au fil des rencontres, sera plus utile qu'un tableau de bord."],
      implique: [["eviter", "Les entreprises déjà lancées", "Rencontrer les porteurs des projets aidés, puis publier une fiche sur ce qu'ils ont changé et ce qu'ils en retirent."],
        ["eviter", "Le foncier", "Vérifier la liste des friches sur le terrain, puis examiner leur reconversion avant d'ouvrir de nouveaux terrains.", ["Dives-sur-Mer veut construire dans les espaces vides et les friches de la ville.", "pcaet"]],
        ["prolonger", "Les démolitions", "Avant chaque démolition publique, lister ce qui peut resservir : portes, tuiles, sanitaires, bois."],
        ["prolonger", "Les bâtiments publics", "Prévoir une clause de réemploi de matériaux dans les prochains travaux."]],
      sources: ["Projets : ADEME, aides financières, bénéficiaires situés sur le territoire. Les titres sont résumés à partir de l'objet officiel. Une aide accordée ne dit pas si le projet a abouti.", "Permis : ministère de la Transition écologique, Sitadel, autorisations non annulées. Une autorisation ne vaut pas chantier réalisé.", "Logements : INSEE, recensement de la population.", "Friches : Cerema, Cartofriches. Le recensement est déclaratif et compte surtout de l'habitat.", "Rénover un logement sans en créer un nouveau n'apparaît pas dans ces permis, alors que c'est aussi construire avec l'existant.", "Aides : ADEME, bénéficiaire NCPA. Les aides versées à un syndicat ou à une entreprise ne sont pas comptées."] },

    { id: "ecologie", axe: "offre", nom: "Écologie industrielle et territoriale", court: "Écologie industrielle", icone: "ecologie", cle: `${ZA.length} zones d'activités`, q: "Comment créer des synergies entre les activités économiques du territoire ?",
      r: `La cimenterie de Ranville utilise déjà ${cent(utilise(cz))} tonnes de déchets par an. Entre les ${nb(somme(ZA, "etablissements"))} établissements des zones d'activités, tout reste à explorer.`,
      mini: () => mini.lignes([["Déchets utilisés par la cimenterie", utilise(cz), T.fonce, `${cent(utilise(cz))} t`], ["Collectés par le service public", z.dma_t, T.moyen, `${cent(z.dma_t)} t`]]),
      reponse: "Un cas existe à grande échelle : la cimenterie de Ranville remplace une partie de ses matières et de ses combustibles par des déchets. Entre les autres entreprises, les échanges ne sont pas connus.",
      indicateurs: [disponible("Zones d'activités", nb(ZA.length), `dans ${new Set(ZA.map(x => x.ville)).size} communes`),
        disponible("Établissements dans ces zones", nb(somme(ZA, "etablissements")), `dont ${somme(ZA, "employeurs")} emploient des salariés`),
        disponible("Sites industriels à gros volumes de matière", nb(C.installations.total), "gisements potentiels, à vérifier avec chaque site"),
        disponible("Déchets apportés par les professionnels", `${cent(p1)} t`, `en déchèterie en ${AP.at(-1)}`),
        manquant("Démarches de mutualisation entre entreprises", "enquête auprès des entreprises. Une démarche est prévue à Dives-sur-Mer"), manquant("Synergies identifiées et mises en œuvre", "enquête auprès des entreprises")],
      preuve: { titre: "La cimenterie utilise plus de déchets que NCPA n'en collecte", unite: "Déchets utilisés par la cimenterie de Ranville, en tonnes par an", legende: [["À la place de matières premières", T.bleu], ["Comme combustible", T.ambre]],
        dessin: h => courbes(h, { annees: cim.map(s => s.annee), unite: "t", hauteur: 280, series: [{ nom: "Matière", couleur: T.bleu, valeurs: cim.map(s => s.matiere) }, { nom: "Combustible", couleur: T.ambre, valeurs: cim.map(s => s.energie) }] }),
        note: `En ${cz.annee}, ${pct(cz.calvados / (utilise(cz) + cz.elimination) * 100)} de ces déchets venaient du Calvados. Le service public en a collecté ${cent(z.dma_t)} tonnes sur le territoire en ${z.annee}.` },
      blocs: [
        { titre: `${ZA.length} zones d'activités où commencer`, unite: "Zones d'activités, selon le nombre d'établissements",
          textes: [`La ${ZA[0].nom.replace(/^Z/, "z")}, à ${ZA[0].ville}, est la plus fournie : ${ZA[0].etablissements} établissements, dont ${ZA[0].employeurs} employeurs.`, "Cliquez sur un repère pour voir les secteurs présents. L'inventaire officiel de NCPA pourra compléter cette carte."],
          carte: { zones: ZA, points: ZA.map(x => ({ ...x, place: true, couleur: T.rouge, rayon: 7 + Math.sqrt(x.etablissements) })), fiche: x => [x.nom, x.ville, `${x.etablissements} établissements, dont ${x.employeurs} employeurs`, Object.entries(x.secteurs).map(([k, n]) => `${k} : ${n}`).join(", ")] } },
        { titre: "Qui trouve-t-on dans ces zones ?", unite: "Établissements par secteur, toutes zones réunies", textes: ["Des activités proches ont souvent les mêmes besoins : collecte de cartons, de palettes ou de chutes, achats groupés, matériel partagé."],
          dessin: h => barresAdaptees(h, { unite: "établissements", couleur: T.moyen, lignes: secteursZA.map(([nom, valeur]) => ({ nom, valeur })) }) },
        { titre: `Les professionnels déposent deux fois plus qu'en ${AP[0]} en déchèterie`, unite: "Apports à la déchèterie professionnelle de Périers-en-Auge, en tonnes par an",
          textes: [`Les apports sont passés de ${cent(p0)} à ${cent(p1)} tonnes entre ${AP[0]} et ${AP.at(-1)}.`, "Les données ouvertes ne disent pas quelles activités les produisent. Les cartes d'accès ou la facturation pourraient le préciser."],
          dessin: h => courbes(h, { annees: AP, unite: "t", hauteur: 240, series: [{ nom: "Apports professionnels", couleur: T.rouge, valeurs: AP.map(x => pros[x]) }] }) },
        { titre: "Des sites qui manient de gros volumes de matière", textes: [`Le registre national compte ${C.installations.total} installations classées en exploitation avec titre sur le territoire.`, "Les échanges indiqués sont des hypothèses, à vérifier avec chaque site."],
          dessin: h => h.replaceChildren(el("div", { class: "echanges" }, tableau(["Activité", "Sites", "Échanges à explorer"], Object.entries(C.installations.types).map(([k, n]) => [k, nb(n), echanges[k] || "À préciser"])))) },
        { titre: `${top3.map(e => nomC(e[0])).join(", ").replace(/, ([^,]*)$/, " et $1")} réunissent ${pct(partTop)} de l'emploi privé`, unite: `Salariés du privé par commune, ${C.emploi.annee}`,
          textes: ["Une démarche entre entreprises voisines a plus de chances d'aboutir là où elles sont nombreuses."],
          carte: { valeur: parCommune(C.emploi.communes), bornes: [0, 10, 50, 200, 1000], unite: "salariés" } },
        { titre: "L'industrie, premier employeur des filières suivies", unite: `Salariés du privé par filière, ${C.emploi.annee}`,
          textes: [`L'industrie emploie ${nb(F.industrie.salaries.at(-1))} salariés. La restauration et le bâtiment suivent : l'une produit notamment des biodéchets, l'autre des gravats et du bois.`],
          dessin: h => barresAdaptees(h, { unite: "salariés", couleur: T.moyen, lignes: D.economie.filieres.filter(f => f.salaries && f.salaries.at(-1) >= 100).map(f => ({ nom: f.nom, valeur: f.salaries.at(-1) })).sort((x, y) => y.valeur - x.valeur) }) }],
      attention: ["Utiliser un déchet n'est pas toujours vertueux", "Brûler un déchet évite un combustible fossile, mais la matière est perdue. Et ces flux viennent surtout d'autres départements : ils ne disent rien des échanges entre entreprises d'ici."],
      implique: [["eviter", "Interroger", "Poser cinq questions à chaque rencontre : déchets, surplus, besoins, matériel partageable, freins.", ["25 professionnels à rencontrer chaque année.", "fdr"]],
        ["prolonger", "Partager", "Réunir cinq à dix entreprises d'une même zone autour d'un seul besoin, comme une collecte commune de cartons ou de palettes.", ["Démarche prévue sur la zone d'activités de Dives-sur-Mer, avec une enquête auprès des entreprises.", "pcaet"]],
        ["prolonger", "Vendre les surplus", "Ouvrir une vente éphémère dans un local prêté par une entreprise, avec la ressourcerie."],
        ["prolonger", "Les surplus de chantier", `Organiser une vente de deux jours avec quelques-uns des ${nb(F.btp.etablissements)} établissements du bâtiment, avant d'envisager un lieu permanent.`, ["Au moins un lieu de réemploi de matériaux visé d'ici 2030 à l'échelle du syndicat.", "syvedac"]],
        ["recycler", "Échanger", "Demander à la cimenterie et à la fonderie quels déchets produits localement elles pourraient utiliser ou céder."]],
      sources: ["Zones d'activités : IGN, BD TOPO. Établissements : INSEE, SIRENE, adresses géolocalisées, hors sociétés immobilières. Une adresse mal placée peut fausser un comptage de quelques unités.", "Cimenterie : Géorisques, registre des émissions polluantes, déchets traités sur place selon la déclaration annuelle de l'exploitant. Les déchets seulement détruits ne sont pas comptés comme utilisés.", "Apports professionnels : ADEME, SINOE. Ils sont suivis à part depuis 2019.", "Emploi : URSSAF, secteur privé, hors régime agricole et indépendants.", "Sites : Géorisques, installations soumises à autorisation ou à enregistrement. Un site peut avoir plusieurs activités : seule la principale est retenue."] },

    { id: "fonctionnalite", axe: "offre", nom: "Économie de la fonctionnalité", court: "Fonctionnalité", icone: "louer", cle: `${C.cuma} coopératives de matériel agricole`, q: "Comment privilégier l'usage des biens plutôt que leur possession ?",
      r: "Les agriculteurs partagent déjà leurs machines. Les habitants, eux, n'empruntent guère que des livres.",
      mini: () => mini.lignes([["Prêt de livres", nPret, T.moyen], ["Location de matériel et de biens", F.location.etablissements, T.fonce], ["Coopératives de matériel agricole", C.cuma, T.fonce], ["Prêt d'autres objets", 0, T.moyen]]),
      reponse: `Les agriculteurs partagent déjà leurs machines, au sein de ${C.cuma} coopératives. Pour les habitants, l'offre se limite presque aux livres et à quelques loueurs.`,
      indicateurs: [disponible("Lieux de location de vélos", nb(velos), "recensés par l'ADEME"),
        disponible("Loueurs de matériel et d'outillage", nb(pro), "matériel professionnel, selon l'activité déclarée"),
        disponible("Lieux de prêt de matériel", "0", `recensé, contre ${nPret} lieux de prêt de livres`),
        disponible("Coopératives de matériel agricole (CUMA)", nb(C.cuma), "actives sur le territoire"),
        disponible("Aires de covoiturage", nb(C.covoiturage), "autres services de mobilité partagée à recenser"),
        manquant("Entreprises qui vendent un usage ou une performance", "enquête auprès des entreprises")],
      preuve: { titre: "On emprunte des livres, pas des outils", unite: "Lieux de prêt et établissements de location recensés",
          textes: [`${nb(nPret)} lieux de prêt sont recensés, tous des bibliothèques ou des boîtes à lire. ${sansPret} communes sur ${nc} n'en ont aucun.`, "Pour le reste, il faut louer, et l'offre est limitée."],
          dessin: h => barresAdaptees(h, { unite: "", couleur: T.rouge, lignes: [["Prêt : bibliothèques", C.pret.bibliotheques, true], ["Prêt : boîtes à lire", C.pret.boites, true], ["Prêt : autres objets", 0, true], ...C.location.map(x => ["Location : " + x.nom.toLowerCase(), x.n, false])].map(([nom, valeur, fort]) => ({ nom: nom.replace("matériel professionnel", "matériel pro").replace("voitures et utilitaires", "véhicules").replace("autres biens personnels", "autres biens"), valeur, fort })) }) },
      blocs: [
        { titre: "Peu de loueurs au regard de l'accueil touristique", unite: "Établissements de location pour 10 000 habitants, hors véhicules", choix: [...POPULATION].reverse(),
          textes: [`En comptant les résidences secondaires, l'offre de location est la plus faible des ${V.length} territoires comparés. Par habitant à l'année, NCPA est ${rang("location_insee")} sur ${V.length}.`, "Les effectifs sont petits : quelques ouvertures suffiraient à changer ce classement."],
          dessin: (h, k) => voisins("location_" + k, "pour 10 000 habitants", 1, v => [{ valeur: nb(v.location), nom: "établissements" }])(h) }],
      attention: ["Louer n'est pas toujours vendre un usage", "La location et le prêt montrent un potentiel. Au sens strict de l'ADEME, l'économie de la fonctionnalité va plus loin : l'entreprise vend un service rendu et a intérêt à ce que l'objet dure. Aucun fichier public ne repère ces entreprises."],
      implique: [["eviter", "Les objets du quotidien", "Prêter une dizaine d'objets dans une médiathèque volontaire : perceuse, machine à coudre, jumelles, jeux."],
        ["eviter", "Les séjours", "Proposer le prêt ou la location de matériel de plage et de puériculture, avec un loueur ou l'office de tourisme."],
        ["prolonger", "Le matériel", "Faire la liste du matériel que les communes peuvent se prêter : barnums, tables, podium, broyeur.", ["L'achat de broyeurs à prêter aux communes est envisagé.", "syvedac"]]],
      sources: ["Prêt et location de vélos : ADEME, base des acteurs de l'économie circulaire. Les prêts organisés par des associations ou des mairies n'y figurent pas toujours.", "Location : INSEE, SIRENE, activité principale déclarée. Un magasin de sport qui loue des vélos n'est donc pas compté.", "CUMA : Annuaire des entreprises, coopératives d'utilisation de matériel agricole ayant un établissement actif sur le territoire.", "Covoiturage : base nationale des lieux de covoiturage.", "Population DGF : elle ajoute notamment un habitant par résidence secondaire. C'est une convention, pas une mesure de la fréquentation."] },

    { id: "consommation", axe: "demande", nom: "Consommation responsable", court: "Consommation", icone: "panier", cle: `${amap} AMAP, ${nCircuit("marche")} marchés`, q: "Quelles alternatives de consommation sont accessibles aux habitants et aux visiteurs ?",
      r: `${pct(AC.circuits.pied.part)} des habitants ont un marché, une AMAP ou une ferme à moins de 15 minutes à pied. Côté tourisme, aucun hébergement ne porte l'Écolabel européen.`,
      mini: () => mini.lignes([["À 15 min en voiture", AC.circuits.voiture.part, T.pale, pct(AC.circuits.voiture.part)], ["À 15 min à pied", AC.circuits.pied.part, T.fonce, pct(AC.circuits.pied.part)]]),
      reponse: `Marchés, AMAP, fermes, seconde main : ${new Set(alternatives.map(l => l.commune)).size} communes sur ${nc} ont au moins une alternative. Elles doivent aussi servir les vacanciers : le territoire compte ${nb(moi.lits_100 / 100, 1)} lits touristiques par habitant.`,
      indicateurs: [disponible("Distributeurs certifiés bio", nb(C.bio.distributeurs), "magasins et négociants, supermarchés compris"),
        disponible("AMAP et points de paniers", nb(nCircuit("panier")), `${amap} AMAP et ${casiers} distributeur en casiers`),
        disponible("Habitants à 15 minutes à pied d'un circuit court", pct(AC.circuits.pied.part), `${pct(AC.circuits.voiture.part)} en voiture`),
        disponible("Hébergements certifiés Écolabel européen", nb(C.ecolabel.ncpa), `${C.ecolabel.calvados} dans le Calvados. Autres labels à recenser`),
        manquant("Commerces proposant du vrac", "relevé de terrain, OpenStreetMap"), manquant("Associations contre le gaspillage alimentaire", "communes, associations"), manquant("Actions de sensibilisation", "service déchets, SYVEDAC")],
      vitrine: { titre: `${alternatives.length} lieux pour consommer autrement`, lieux: alternatives, categories: [...CIRCUITS.filter(c => c.id !== "artisan"), ...["recyclerie", "occasion", "livres", "louer"].map(id => CATEGORIES.find(c => c.id === id))],
        constats: ["La carte réunit les circuits courts, la seconde main, l'emprunt et la location. Les réparateurs sont sur la page « Allongement de la durée d'usage ».", "Les commerces de vrac n'y sont pas encore : aucune liste à jour n'a pu être obtenue."] },
      preuve: { titre: "Acheter au plus près sans voiture : possible, mais pas partout", unite: "Habitants à moins de 15 minutes d'une ferme, d'un marché, d'une AMAP ou de casiers, en %", dessin: quinze("circuits"),
        note: `À pied, ${AC.circuits.pied.communes} communes sur ${nc} sont concernées. ${MAIRIE}` },
      blocs: [
        { titre: "Plus de trois lits touristiques par habitant",
          textes: [`Le territoire compte ${nb(z.pop_insee)} habitants et environ ${cent(moi.lits)} lits touristiques. Les alternatives doivent donc être faciles à trouver pour un court séjour.`], unite: "Lits touristiques pour 100 habitants, résidences secondaires comprises",
        dessin: voisins("lits_100", "lits pour 100 habitants", 0, v => [{ valeur: nb(v.lits), nom: "lits" }]), note: "Estimation selon les conventions de l'INSEE : 5 lits par résidence secondaire, 3 par emplacement de camping, 2 par chambre d'hôtel." },
        { titre: "Un accueil surtout en résidence secondaire", unite: `Part des résidences secondaires dans les logements, ${logt.annee}, en %`,
          textes: [`Les résidences secondaires fournissent ${pct(litsRS / moi.lits * 100)} des lits. S'y ajoutent ${H.n_campings} campings et ${H.n_hotels} hôtels.`, "Leurs occupants ont besoin d'équipements pour quelques semaines par an : emprunter ou louer peut remplacer l'achat."],
          carte: { valeur: parCommune(C.residences.communes), bornes: [0, 10, 25, 40, 60], unite: "%" } },
        { titre: `${durables.length} établissements aidés pour un tourisme plus durable`, unite: "Aides de l'ADEME, Fonds Tourisme Durable", fiches: durables }],
      attention: ["Une capacité n'est pas une fréquentation", `Ces chiffres disent combien de personnes le territoire peut loger, pas combien viennent. Les tonnages collectés mois par mois, que NCPA détient, montreraient l'effet réel de la saison.`],
      implique: [["eviter", "Les cantines", "Peser les restes pendant une semaine dans une cantine volontaire, proposer « petite faim » ou « grande faim », puis peser à nouveau.", ["Objectif 2030 : des repas surtout issus de producteurs du territoire.", "pcaet"]],
        ["eviter", "La plage", "Tester une plage sans poubelles, avec des points de tri à chaque sortie."],
        ["eviter", "Les événements", "Prêter gobelets, vaisselle et signalétique réutilisables, en commençant par une fête communale.", ["Kits, formations et charte pour les organisateurs d'événements.", "syvedac"]],
        ["recycler", "Les hébergeurs", `Accompagner le tri et viser un label. Aucun hébergement du territoire ne porte l'Écolabel européen, ${C.ecolabel.calvados === 1 ? "un seul" : C.ecolabel.calvados} dans le Calvados.`, ["Un maître composteur accompagne campings et restaurants.", "compost"]]],
      sources: ["Temps de trajet : IGN, calcul d'isochrones.", "Carte des circuits courts : liste de l'office de tourisme Normandie Pays d'Auge, Agence Bio, guide de Bio en Normandie 2025-2026 et OpenStreetMap, relevés le " + new Date(Q.releve_le + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) + ". Positions : DATAtourisme et Base adresse nationale. Seuls les lieux situés dans les 38 communes et vendant des produits alimentaires sont affichés.", "Distributeurs bio : Agence Bio, certificats en cours. Les producteurs qui vendent eux-mêmes ne sont pas comptés ici.", `Hébergements : INSEE, capacités touristiques ${H.annee}. Les meublés de tourisme loués entre particuliers n'y sont pas comptés à part.`, "Résidences secondaires : INSEE, recensement de la population, logements occasionnels compris.", "Écolabel : ADEME, liste des hébergements touristiques certifiés.", "Aides : ADEME, Fonds Tourisme Durable, bénéficiaires situés sur le territoire."] },

    { id: "duree", axe: "demande", nom: "Allongement de la durée d'usage", court: "Durée d'usage", icone: "reparer", cle: `${nb(rep.etablissements)} réparateurs, ${C.recycleries} recycleries`, q: "Quels services permettent de réparer, réemployer ou réutiliser les biens ?",
      r: `${nb(rep.etablissements)} réparateurs et ${C.recycleries} recycleries. Tous les habitants ont un réparateur à moins de 15 minutes en voiture, mais ${pct(AC.reparation.pied.part)} seulement à pied.`,
      mini: () => mini.lignes([["Réparateurs", rep.etablissements, T.fonce], ["Commerces d'occasion", F.occasion.etablissements, T.moyen], ["Recycleries", C.recycleries, T.moyen]]),
      reponse: `On peut réparer, donner et acheter d'occasion, surtout auprès de très petites entreprises. L'offre se concentre à ${villes[0][0]} et ${villes[1][0]}, et une partie reste invisible du public.`,
      indicateurs: [disponible("Réparateurs", nb(rep.etablissements), "hors automobile, détail par objet plus bas"),
        disponible("Réparateurs avec bonus réparation", nb(bonus), `sur les ${aReparer.length} lieux de la base ADEME, selon les fiches`),
        disponible("Recycleries et ressourceries", nb(C.recycleries), "L'Auguste et l'ASTA"),
        disponible("Commerces d'occasion", nb(F.occasion.etablissements), "friperies, brocantes et dépôts-ventes réunis"),
        disponible("Points de don", nb(dons.length), "bornes textiles comprises"),
        disponible("Habitants à 15 minutes d'un réparateur", pct(AC.reparation.voiture.part), `en voiture, ${pct(AC.reparation.pied.part)} à pied`),
        manquant("Repair Cafés", "associations, communes"), manquant("Quantités d'objets réemployés", "bilans de L'Auguste et de l'ASTA")],
      vitrine: { titre: `${eviter.length} lieux pour réparer, donner, emprunter ou acheter d'occasion`, lieux: eviter,
        categories: CATEGORIES.filter(c => c.id !== "trier"),
        constats: [`${villes[0][0]} et ${villes[1][0]} réunissent ${pct((villes[0][1] + villes[1][1]) / eviter.length * 100)} des lieux. ${nc - servies} communes sur ${nc} n'en ont aucun.`,
          `Pour ${loin.length} communes, la recyclerie la plus proche est hors du territoire. ${maxi.nom} est la plus éloignée, à ${nb(maxi.recyclerie.km)} km à vol d'oiseau.`] },
      preuve: { titre: "Autant de réparateurs que chez les voisins", unite: "Réparateurs de biens pour 10 000 habitants, hors automobile", choix: POPULATION,
        dessin: (h, k) => voisins(k, "pour 10 000 habitants", 1, v => [{ valeur: nb(v.reparateurs), nom: "réparateurs" }])(h),
        note: `NCPA est ${rang("insee")} sur ${V.length} par habitant à l'année, et ${rang("dgf")} en comptant les résidences secondaires (population DGF). ${rep.employeurs} réparateurs seulement emploient des salariés.` },
      blocs: [
        { titre: "Que peut-on faire réparer ?", unite: "Lieux par type d'objet, un lieu pouvant en accepter plusieurs",
          textes: [`La base publique de l'ADEME détaille les objets acceptés par ${aReparer.length} lieux.`, `Le répertoire des entreprises est moins précis : ${C.autres_biens} réparateurs sur ${nb(rep.etablissements)} y sont classés en « autres biens », sans distinguer la retouche du vélo.`],
          dessin: h => barresAdaptees(h, { unite: "lieux", couleur: T.moyen, lignes: compter(aReparer.flatMap(l => l.objets)).map(([nom, valeur]) => ({ nom, valeur })) }) },
        { titre: "Un réparateur proche, à condition d'avoir une voiture", unite: "Habitants à moins de 15 minutes d'un lieu de réparation, en %",
          textes: [`À pied, seules ${AC.reparation.pied.communes} communes sur ${nc} ont un réparateur à moins de 15 minutes de la mairie.`, MAIRIE], dessin: quinze("reparation") },
        { titre: "Ce qu'on jette quand même", unite: `Tonnes en déchèterie en ${z.annee}`,
          textes: [`Encombrants, meubles et appareils représentent ${cent(jApres)} tonnes en déchèterie, contre ${cent(jAvant)} en ${a.annee}.`, "Une partie de ces objets pourrait être réparée ou réemployée. La part n'est pas mesurée."],
          dessin: h => barresAdaptees(h, { unite: "t", couleur: T.moyen, lignes: jetes.map(j => ({ nom: j.nom, valeur: j.apres, detail: [{ valeur: `${nb(j.avant)} t`, nom: `en ${a.annee}` }, { valeur: `${nb(j.apres)} t`, nom: `en ${z.annee}` }] })) }) }],
      attention: ["Une partie de l'offre reste invisible", `La base nationale destinée au public recense ${aReparer.length} lieux où réparer, alors que le répertoire des entreprises compte ${nb(rep.etablissements)} réparateurs. Un habitant qui cherche en ligne ne voit donc pas toute l'offre.`],
      implique: [["prolonger", "Les déchèteries", "Repérer ce qui pourrait partir en recyclerie plutôt qu'en benne, puis suivre les tonnages remis en circulation.", ["Zone de réemploi ouverte à Périers-en-Auge en avril 2022.", "pcaet"]],
        ["prolonger", "Les palettes et les planches", "Réserver un coin où chacun peut se servir gratuitement.", ["Des espaces gratuits pour les palettes sont prévus en déchèterie.", "syvedac"]],
        ["prolonger", "Les communes éloignées", "Y faire passer une ressourcerie ou un atelier de réparation, le temps d'une journée.", ["Des ressourceries éphémères sont à expérimenter.", "syvedac"]],
        ["prolonger", "Les réparateurs", "Vérifier la liste avec eux, puis compléter la base nationale et la carte."],
        ["prolonger", "Les départs", "Installer une boîte à dons dans deux ou trois campings volontaires dès l'été prochain.", ["Des points de tri sont prévus pour les vacanciers qui partent avant la collecte.", "fdr"]],
        ["prolonger", "Le mobilier", "Équiper le prochain bureau ou la prochaine salle avec du mobilier de seconde main."],
        ["prolonger", "Le matériel réformé", "Recenser ce qui sort des services, puis le donner ou le vendre en ligne plutôt que le jeter."]],
      sources: ["Réparateurs : INSEE, SIRENE, division 95 de la NAF, selon l'activité principale déclarée. Un commerce qui répare en plus de vendre n'y figure pas.", "Comparaison : même fichier SIRENE pour tous. Les effectifs sont faibles, et quelques entreprises suffisent à changer le classement.", "Lieux de la carte, points de don et bonus réparation : ADEME, base des acteurs de l'économie circulaire.", "Temps de trajet : IGN, calcul d'isochrones vers les lieux de réparation de la base ADEME, communes voisines comprises.", "Tonnages : ADEME, SINOE. La collecte séparée des meubles s'est étendue sur la période : une partie de leur hausse vient d'un meilleur tri.", "Distances à vol d'oiseau depuis la mairie. Le trajet réel est plus long."] },

    { id: "recyclage", axe: "dechets", nom: "Recyclage", icone: "recyclerie", cle: `${pct(valo(z))} recyclés ou compostés`, q: "Comment les déchets produits sur le territoire sont-ils valorisés ?",
      r: `${pct(valo(z))} des déchets ménagers sont recyclés ou compostés, contre ${pct(valo(a))} en ${a.annee}. Les quantités, elles, continuent d'augmenter.`,
      mini: () => mini.bande(parts.map(p => [z[p.cle], p.couleur]), "Recyclage, compostage, incinération, stockage"),
      reponse: `${pct(valo(z))} des déchets ménagers sont recyclés ou compostés, contre ${pct(valo(a))} en ${a.annee}. Mais les quantités ont augmenté de ${pct((z.dma_t / a.dma_t - 1) * 100)} dans le même temps.`,
      chiffres: [[`${cent(z.dma_t)} t`, "de déchets ménagers et assimilés", `${cent(a.dma_t)} t en ${a.annee}`], [pct(valo(z)), "recyclés ou compostés", `${pct(valo(a))} en ${a.annee}`],
      [`${nb(z.omr_insee)} kg`, "d'ordures résiduelles par habitant", `${nb(a.omr_insee)} kg en ${a.annee}`], (l => [`${nb(l.at(-1).eur_insee)} €`, `par habitant, coût du service en ${l.at(-1).annee}`, `${nb(l[0].eur_insee)} € en ${l[0].annee}`])(D.dechets.couts)],
      indicateurs: [disponible("Déchets par habitant", `${nb(z.dma_insee)} kg`, `en ${z.annee}, ou ${nb(z.dma_dgf)} kg avec les résidences secondaires`),
        disponible("Ordures ménagères par habitant", `${nb(z.omr_insee)} kg`, `${nb(a.omr_insee)} kg en ${a.annee}`),
        disponible("Recyclage et compostage", pct(valo(z)), `dont ${pct(z.organique / total(z) * 100)} de compostage`),
        disponible("Tonnages en déchèterie", `${cent(z.decheterie_t)} t`, `${cent(a.decheterie_t)} t en ${a.annee}`),
        disponible("Points d'apport volontaire publics", nb(pav.length), `dans ${pavCommunes} communes sur ${nc}`),
        disponible("Déchèteries", nb(D.dechets.sites.filter(s => s[z.annee] > 0).length), "dont une pour les professionnels"),
        disponible("Lieux de reprise des matériaux de chantier", nb(reprises), "recensés par l'ADEME, liste à compléter"),
        manquant("Composteurs distribués", "service déchets, distribution gratuite depuis mars 2024"), manquant("Sites de compostage partagé", "maître composteur de NCPA")],
      preuve: { titre: "Le recyclage progresse lentement", unite: "Part des tonnages selon le premier traitement, en %", legende: parts.map(p => [p.nom, p.couleur]), dessin: h => empile(h, { donnees: S, parts, hauteur: 300 }), note: "Le stockage comprend les déchets inertes, comme les gravats." },
      blocs: [
        { titre: "Les gravats tirent la hausse en déchèterie", unite: `Tonnes supplémentaires en déchèterie, ${a.annee}-${z.annee}`,
        textes: [`Les déchèteries reçoivent ${cent(hausse)} tonnes de plus qu'en ${a.annee}. Les gravats en représentent ${pct(flux[0].plus / hausse * 100)}.`, `Les ordures résiduelles, elles, ont reculé de ${cent(a.omr_t - z.omr_t)} tonnes.`],
        dessin: h => barresAdaptees(h, { unite: "t", couleur: T.rouge, lignes: flux.map((f, i) => ({ nom: f.nom, valeur: f.plus, fort: i === 0, detail: [{ valeur: `${nb(f.avant)} t`, nom: `en ${a.annee}` }, { valeur: `${nb(f.apres)} t`, nom: `en ${z.annee}` }] })) }) },
        { titre: "Toujours plus de gravats en déchèterie", unite: "Déblais et gravats, en tonnes par an",
          textes: [`Les déchèteries ont reçu ${cent(gravats[z.annee])} tonnes de gravats en ${z.annee}, contre ${cent(gravats[a.annee])} en ${a.annee}.`, "Ce chiffre ne couvre qu'une partie des chantiers : les volumes traités par les entreprises elles-mêmes ne sont pas connus."],
          dessin: h => courbes(h, { annees: AD, unite: "t", hauteur: 240, series: [{ nom: "Déblais et gravats", couleur: T.rouge, valeurs: AD.map(x => gravats[x]) }] }) },
        { titre: "Les végétaux ont changé de circuit", unite: "Tonnes par an", legende: [["Déchets verts en déchèterie", "#5C8A2E"], ["Végétaux et biodéchets collectés à domicile", T.ambre]],
          textes: [`La collecte à domicile est passée de ${cent(v0.domicile)} à ${cent(v1.domicile)} tonnes depuis ${v0.annee}, tandis que les apports en déchèterie gagnaient ${cent(v1.decheterie - v0.decheterie)} tonnes.`, `Les deux réunis ont reculé de ${pct(-x100(v0.decheterie + v0.domicile, v1.decheterie + v1.domicile))}.`],
          dessin: h => courbes(h, { annees: veg.map(x => x.annee), unite: "t", hauteur: 260, series: [{ nom: "Déchets verts en déchèterie", couleur: "#5C8A2E", valeurs: veg.map(x => x.decheterie) }, { nom: "Collecte à domicile", couleur: T.ambre, valeurs: veg.map(x => x.domicile) }] }) },
        { id: "points-de-tri", titre: "Où trier et rapporter ?", vers: "Voir la carte des points de tri", chapeau: "Bornes, déchèteries et commerces qui reprennent des objets usagés. Cliquez sur un repère pour voir ce qui est accepté.",
          vitrine: { lieux: tri, categories: TRI, constats: [`${pav.length} points d'apport volontaire publics couvrent ${pavCommunes} communes sur ${nc}.`, "Les bornes à biodéchets et les sites de compostage partagé ne figurent pas dans la base publique."] } },
        { titre: "Des déchets à rapporter à la bonne population", unite: `Déchets ménagers et assimilés en ${D.dechets.annee_comparaison}, en kg par habitant`, choix: [...POPULATION].reverse(),
          textes: ["Par habitant à l'année, le territoire dépasse nettement la moyenne normande. En comptant les résidences secondaires, l'écart se réduit."],
          dessin: (h, k) => barresAdaptees(h, { unite: "kg", couleur: T.rouge, lignes: [...D.dechets.comparaison].sort((x, y) => y[k] - x[k]).map(c => ({ nom: c.nom, valeur: c[k], fort: c === D.dechets.comparaison[0] })), reperes: [{ nom: "Normandie", valeur: D.normandie["kg_" + k] }] }) }],
      attention: ["Une partie de la hausse est peut-être un report", `La collecte des végétaux, biodéchets et encombrants a perdu ${cent(C.report_t)} tonnes depuis ${a.annee}. Une part a pu être apportée en déchèterie. Même si c'était le cas de tout ce tonnage, la hausse y resterait de ${cent(hausse - C.report_t)} tonnes.`],
      implique: [["eviter", "Les végétaux", "Laisser l'herbe coupée sur place et prêter un broyeur, chez les habitants comme dans les services des communes.", ["Une heure de broyage à domicile, financée par NCPA, est envisagée.", "pcaet"]],
        ["recycler", "Les gravats", "Trier sur le chantier et demander des granulats recyclés dans le prochain marché de voirie.", ["Partenariat prévu avec les éco-organismes pour mieux valoriser les gravats.", "fdr"]],
        ["recycler", "Les coquillages", "Tester une collecte de coquilles en déchèterie après les fêtes. Une usine les transforme déjà près de Bayeux."],
        ["recycler", "Le fumier", "Étudier avec les éleveurs et les haras son usage local : compostage, épandage, méthanisation."],
        ["recycler", "La qualité du tri", `Réduire les refus, qui atteignent ${pct(refus.taux)} des entrées en centre de tri en ${refus.annee}.`],
        ["eviter", "Les six autres piliers", "Suivre chaque année ce que chacun retire du total : c'est là que la quantité se joue, avant la poubelle."]],
      sources: [`Tonnages : ADEME, SINOE, ${a.annee}-${z.annee}. Les données de ${z.annee} peuvent encore être révisées.`, "Coût : ADEME, SINOE, coût aidé par habitant à l'année, dernière année publiée.", "Végétaux : ADEME, SINOE. Les années sans enquête ne figurent pas sur la courbe.", "Gravats : ADEME, SINOE, apports en déchèterie. Les années sans enquête ne figurent pas sur la courbe.", "Points de tri : ADEME, base des acteurs de l'économie circulaire.", `Moyenne normande : ${D.normandie.source}, ${D.normandie.annee}. Il reste à confirmer que les gravats y sont comptés de la même façon.`, "Population DGF : elle ajoute notamment un habitant par résidence secondaire. C'est une convention, pas une mesure de la fréquentation."] }
  ];

  return piliers;
})();
