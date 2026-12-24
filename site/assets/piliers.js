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
const COURTS = { "Bâtiment et travaux publics": "Bâtiment", "Électrique et électronique": "Électrique",
  "Location : sport et loisirs": "Location : sport" };
const barresAdaptees = (h, o) => barres(h, h.clientWidth < 480 ? { ...o, lignes: o.lignes.map(l => ({ ...l, nom: COURTS[l.nom] || l.nom })) } : o);

/* Chaque piste indique le levier qu'elle actionne, du plus au moins efficace */
const LEVIERS = { eviter: ["Éviter", "Ne pas produire le déchet"], prolonger: ["Prolonger", "Réparer, réemployer, partager"], recycler: ["Recycler", "Donner une autre vie à la matière"] };

/* Les quatre volets de chaque page */
const VOLETS = [["etat", "État des lieux", "Où en est-on ?"], ["engage", "Déjà engagé", "Ce qui se fait ici, et ce qui est prévu."], ["ailleurs", "Ailleurs", "Ce que d'autres territoires ont essayé."], ["engager", "À engager", "Par quoi commencer ? Des premiers pas simples, à discuter. Ils n'engagent pas la collectivité."]];
/* Avancement d'une action engagée, tel que l'écrit le document cité */
const STATUTS = { place: "En place", prevu: "Prévu", envisage: "Envisagé" };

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
  const communesBio = Object.values(C.bio.communes).filter(Boolean).length;
  const Q = C.circuits, RA = Q.recensement, ra = RA[0], CC = Q.lieux.filter(l => !l.annexe), fermes = CC.filter(l => l.circuit === "ferme"), avecFerme = new Set(fermes.map(l => l.commune)).size;
  const sansCC = nc - new Set(CC.map(l => l.commune)).size, produitsCC = compter(fermes.flatMap(l => l.produits)), evolRA = i => (ra[i][1] / ra[i][0] - 1) * 100;
  // Bâtir et aménager
  const friches = C.friches.sans_projet + C.friches.avec_projet;
  const gravats = fluxDe("Déblais et gravats");
  // S'équiper
  const jetes = [["Encombrants", "Encombrants"], ["Mobilier", "Meubles, collecte séparée"], ["DEEE", "Appareils électriques"]].map(([k, nom]) => ({ nom, avant: fluxDe(k)[a.annee], apres: fluxDe(k)[z.annee] }));
  const jAvant = jetes.reduce((s, j) => s + j.avant, 0), jApres = jetes.reduce((s, j) => s + j.apres, 0);
  const nPret = C.pret.bibliotheques + C.pret.boites;
  const sansPret = nc - new Set(D.lieux.filter(l => l.gestes.includes("emprunter")).map(l => l.commune)).size;
  const aReparer = D.lieux.filter(l => l.gestes.includes("reparer")), eviter = D.lieux.filter(l => l.famille !== "trier"), villes = compter(eviter.map(l => l.ville));
  const servies = new Set(eviter.map(l => l.commune)).size, loin = D.communes.filter(c => !c.recyclerie.ncpa), maxi = D.communes.reduce((m, c) => c.recyclerie.km > m.recyclerie.km ? c : m);
  // Entreprendre
  const cim = C.cimenterie, cz = cim.at(-1), utilise = s => s.matiere + s.energie, pros = D.dechets.sites.find(s => /professionnels/.test(s.nom)), AP = AD.filter(x => pros[x]), p0 = pros[AP[0]], p1 = pros[AP.at(-1)];
  // Montrer l'exemple
  const M = C.marches;
  const echanges = { "Carrières": "Accueil de déblais inertes en remblai", "Ciment": "Combustibles et matières de substitution", "Briques et céramiques": "Argiles, chaleur perdue", "Fonderie": "Métaux, sables usagés", "Béton et granulats": "Gravats triés et concassés", "Élevage": "Fumier et lisier", "Déchèteries": "Bois, métaux, gravats, déchets verts" };
  // Bilan
  const total = s => s.matiere + s.organique + s.energie + s.stockage + s.autre, valo = s => (s.matiere + s.organique) / total(s) * 100;
  const flux = D.dechets.flux.map(f => ({ nom: f.nom === "DEEE" ? "Appareils électriques" : f.nom, avant: f[a.annee], apres: f[z.annee], plus: f[z.annee] - f[a.annee] })).filter(f => f.plus >= 100).sort((x, y) => y.plus - x.plus);
  const hausse = z.decheterie_t - a.decheterie_t, cent = v => nb(Math.round(v / 100) * 100), refus = D.dechets.refus.at(-1);
  const parts = [{ cle: "matiere", nom: "Recyclage", couleur: T.bleu }, { cle: "organique", nom: "Compostage", couleur: "#5C8A2E" }, { cle: "energie", nom: "Incinération avec énergie", couleur: "#7A5195" }, { cle: "stockage", nom: "Stockage", couleur: T.rouge }];
  // Déchets par habitant : évolution, puis comparaison avec les voisins et la moyenne normande
  const DC = D.dechets.comparaison, NO = D.normandie, plusQueNO = k => pct((DC[0][k] / NO["kg_" + k] - 1) * 100);
  // Les sept piliers
  const AC = C.acces, ZA = C.zones, eco = C.projets.filter(p => p.theme === "ecoconception"), durables = C.projets.filter(p => p.theme === "tourisme");
  const somme = (l, k) => l.reduce((s, x) => s + x[k], 0), nCircuit = c => Q.lieux.filter(l => l.circuit === c && !l.annexe).length, casiers = Q.lieux.filter(l => l.circuit === "panier" && /casier/i.test(l.nom)).length, amap = nCircuit("panier") - casiers;
  const pro = C.location.find(x => /professionnel/.test(x.nom)).n, velos = D.lieux.filter(l => l.gestes.includes("louer") && l.objets.includes("Vélo, sport et mobilité")).length;
  const dons = D.lieux.filter(l => l.gestes.includes("donner")), bonus = aReparer.filter(l => l.bonus).length;
  const pav = D.lieux.filter(l => l.type === "Point d'apport volontaire public"), pavCommunes = new Set(pav.map(l => l.commune)).size;
  // Collecte des biodéchets : [mois, kilogrammes], relevés à la main dans retours.js
  const BIO = window.RETOURS.biodechets.mois, bioTotal = BIO.reduce((s, x) => s + x[1], 0), bioHaut = BIO.reduce((p, x) => x[1] > p[1] ? x : p), bioBas = BIO.reduce((p, x) => x[1] < p[1] ? x : p);
  const dateDe = ([m], format) => new Date(m + "-15T12:00").toLocaleDateString("fr-FR", format), moisDe = x => dateDe(x, { month: "long", year: "numeric" });
  // Économie sociale et solidaire : structures liées à l'économie circulaire, relues à la main dans data/config/ess.json
  const ESS = C.ess, solidaires = pilier => ESS.retenues.filter(s => s.pilier === pilier), enumerer = l => l.length > 1 ? l.slice(0, -1).join(", ") + " et " + l.at(-1) : l.join("");
  const SOURCE_ESS = "Structures de l'économie sociale et solidaire : liste d'ESS France, croisée avec SIRENE (INSEE), le Répertoire national des associations et la base des acteurs de l'ADEME. Repérage par mots-clés, puis relecture : la liste peut être incomplète.";
  const reprises = D.lieux.filter(l => l.objets.includes("Matériaux de chantier")).length;
  // La base ADEME décrit certaines déchèteries plusieurs fois : une seule fiche par commune
  const dech = l => l.type === "Déchèterie", fiches = D.lieux.filter(l => dech(l) && /déchèterie/i.test(l.nom)).filter((l, i, t) => t.findIndex(x => x.commune === l.commune) === i);
  const tri = D.lieux.filter(l => l.famille === "trier" && (!dech(l) || fiches.includes(l))).map(l => ({ ...l, tri: true }));
  const alternatives = [...Q.lieux.filter(l => l.circuit !== "artisan").map(l => ({ ...l, gestes: [] })), ...eviter.filter(l => !l.gestes.includes("reparer") || l.recyclerie || categorie(l).id !== "reparer")];
  const quinze = k => h => barresAdaptees(h, { unite: "% des habitants", couleur: T.rouge, lignes: [["En voiture", AC[k].voiture], ["À pied", AC[k].pied]].map(([nom, v]) => ({ nom, valeur: v.part, detail: [{ valeur: nb(v.part) + NBSP + "%", nom: "des habitants" }, { valeur: nb(v.communes), nom: `communes sur ${nc}` }] })) });
  const MAIRIE = "Trajet calculé depuis la mairie : tous les habitants d'une commune y sont placés. C'est une approximation, surtout à pied.";

  /* Repères : chiffres de contexte affichés sur la page. Les indicateurs, eux, viennent de la liste suivie (data/indicateurs.js), renseignés ou non. */
  const repere = (nom, valeur, note) => ({ nom, valeur, note });
  const fiche = code => window.INDICATEURS.socle.find(x => x.id === code);

  const piliers = [
    { id: "approvisionnement", axe: "offre", nom: "Approvisionnement durable", court: "Approvision\u00adnement", icone: "nourrir", cle: `${ra.circuits_courts[1]} fermes en circuit court`, q: "Comment le territoire s'approvisionne‑t‑il en biens et ressources ?",
      r: `Une ferme sur quatre vend en circuit court, et ${nb(C.bio.producteurs)} producteurs sont en bio. Les achats publics, eux, restent mal connus.`,
      mini: () => mini.lignes([["Exploitations agricoles, 2020", ra.exploitations[1], T.pale], ["en circuit court", ra.circuits_courts[1], T.fonce], ["en vente directe", ra.vente_directe[1], T.fonce]]),
      reponse: "Une ferme sur quatre vend en circuit court, plus que la moyenne normande. Le bio est plus présent que chez les voisins. Les achats des cantines et des collectivités, eux, restent mal connus.",
      reperes: [repere("Exploitations en circuit court", nb(ra.circuits_courts[1]), `sur ${ra.exploitations[1]} en 2020, dont ${ra.vente_directe[1]} en vente directe`),
        repere("Producteurs bio", nb(C.bio.producteurs), `soit ${nb(moi.part_bio, 1)} pour 100 établissements agricoles`),
        repere("Marchés et points de vente locaux", nb(CC.length), `dont ${fermes.length} fermes, ${nCircuit("marche")} marchés et ${amap} AMAP`),
        repere("Bio dans les cantines ayant déclaré leurs achats", `${K.bio_min} à ${K.bio_max} %`, `${K.declarees} cantines sur ${K.recensees}, en ${K.annee}`)],
      preuve: { titre: "Une ferme sur quatre vend en circuit court", unite: "Part des exploitations vendant en circuit court en 2020, en %",
          textes: [`${ra.circuits_courts[1]} des ${ra.exploitations[1]} exploitations sont concernées, contre ${Q.normandie_pct}${NBSP}% en Normandie et ${Q.france_pct}${NBSP}% en France.`,
            `Elles étaient ${ra.circuits_courts[0]} en 2010. Dans le même temps, le nombre total d'exploitations a reculé de ${pct(-evolRA("exploitations"))}. La définition s'est un peu élargie entre les deux dates : une partie de la hausse vient de là.`],
          dessin: h => barresAdaptees(h, { unite: "% des exploitations", couleur: T.rouge, lignes: [...RA].sort((x, y) => y.part - x.part).map(x => ({ nom: x.nom, valeur: x.part, fort: x === ra,
            detail: [{ valeur: nb(x.circuits_courts[1]), nom: `exploitations sur ${nb(x.exploitations[1])} en 2020` }, { valeur: nb(x.circuits_courts[0]), nom: `sur ${nb(x.exploitations[0])} en 2010` }] })), reperes: [{ nom: "Normandie", valeur: Q.normandie_pct }] }) },
      blocs: [
        { id: "circuits-courts", titre: "Circuits courts : où acheter au plus près du producteur ?", vers: "Voir la carte des circuits courts",
          chapeau: "Un circuit court compte au plus un intermédiaire entre le producteur et l'acheteur. Cliquez sur un repère pour voir les produits.",
          vitrine: { lieux: Q.lieux, categories: CIRCUITS, note: "Horaires à vérifier avant de se déplacer.",
            constats: [`${fermes.length} fermes vendent directement, dans ${avecFerme} communes sur ${nc}. L'une d'elles a deux points de vente. ${fermes.filter(l => l.bio).length} fermes sont certifiées bio.`,
              `Ce qu'on y trouve le plus souvent : ${produitsCC.slice(0, 4).map(([nom, n]) => `${nom.toLowerCase()} (${n} fermes)`).join(", ")}.`,
              `${sansCC} communes n'ont aucun lieu recensé. La carte est incomplète : le recensement agricole comptait ${ra.vente_directe[1]} fermes en vente directe en 2020.`,
              ...solidaires("approvisionnement").filter(s => /jardin/i.test(s.titre)).map(s => `Il existe aussi un jardin partagé à ${s.ville}, géré par l'association ${s.nom}.`)] } },
        { titre: `Le bio est présent dans ${communesBio} communes`, unite: "Opérateurs bio par commune",
          textes: [`${nb(C.bio.producteurs)} des ${nb(C.bio.operateurs)} opérateurs sont des producteurs. Les autres transforment ou vendent.`, `On compte ${nb(moi.part_bio, 1)} producteurs bio pour 100 établissements agricoles, davantage que dans les ${V.length - 1} territoires voisins.`],
          carte: { valeur: parCommune(C.bio.communes), bornes: [0, 1, 2, 3], unite: "opérateurs" } },
        { titre: "Peu de cantines publient leurs achats", unite: `Cantines du territoire, achats de ${K.annee}`,
          textes: [`Le registre national recense ${K.recensees} cantines. ${K.declarees} ont déclaré leurs achats de ${K.annee}, avec ${K.bio_min} à ${K.bio_max}${NBSP}% de bio.`, "La loi EGalim demande 50 % de produits durables et de qualité, dont 20 % de bio."],
          dessin: h => barresAdaptees(h, { unite: "cantines", couleur: T.moyen, lignes: [["Recensées", K.recensees], ["Achats déclarés", K.declarees], ["Au moins 20 % de bio", K.objectif_bio]].map(([nom, valeur]) => ({ nom, valeur })) }) },
        { titre: `${M.avec_mention} marchés sur ${M.total} déclarés avec une mention environnementale`, unite: `Marchés de NCPA publiés de ${M.debut} à ${M.fin}`,
          textes: ["La mention est renseignée par l'acheteur au moment de publier le marché. Les marchés des communes ne sont pas compris.",
            `NCPA achète des travaux (${M.types.Travaux} marchés), des fournitures (${M.types.Fournitures}) et des services (${M.types.Services}). Chacun ouvre des possibilités : matériaux de réemploi, matériel reconditionné, équipements réutilisables.`],
        dessin: h => barresAdaptees(h, { unite: "marchés", couleur: T.rouge, lignes: M.annees.flatMap(x => [{ nom: `${x.annee} : publiés`, valeur: x.total, fort: false }, { nom: "avec mention", valeur: x.avec_mention, fort: true }]) }),
        note: `Ce chiffre sous-estime la réalité : ${M.bio_sans_mention} marchés portant sur des produits bio sont déclarés sans mention environnementale.` }],
      attention: ["Court ou bio ne veut pas dire local", "Un circuit court compte peu d'intermédiaires, mais la vente à distance en fait partie. Le label bio renseigne sur les pratiques, pas sur le lieu où les produits sont consommés. Et un artisan installé ici peut acheter ses ingrédients ailleurs."],
      engage: [
        { statut: "place", titre: "Une place de marché en ligne", texte: "La plateforme Okolo a été lancée en 2022 pour faire connaître les producteurs du territoire.", porteur: "NCPA", doc: "pcaet", page: 54 },
        { statut: "place", titre: "Des producteurs locaux sur les marchés", texte: "La ville favorise leur installation sur ses marchés. L'action est notée comme réalisée en 2020.", porteur: "Dives-sur-Mer", doc: "pcaet", page: 56 },
        { statut: "prevu", titre: "Un potager bio pour la cantine", texte: "Une convention finance un poste pour cultiver les fruits et légumes du restaurant scolaire et du centre de vacances Bon Séjour.", porteur: "Merville-Franceville-Plage", doc: "pcaet", page: 83 },
        { statut: "prevu", titre: "Des repas issus du territoire", texte: "Objectif 2030 : des repas scolaires surtout issus de l'agriculture locale.", porteur: "NCPA", doc: "pcaet", page: 55 },
        { statut: "prevu", titre: "Des communes informées sur l'achat en réemploi", texte: "Toutes doivent connaître leurs obligations d'achat, fixées par la loi AGEC.", porteur: "SYVEDAC et ses adhérents", doc: "syvedac", page: 104 }],
      implique: [["eviter", "Les achats", "Compléter la déclaration des marchés, puis suivre chaque année la part du réemployé et du recyclé, comme le prévoit la loi AGEC."],
        ["eviter", "Les débouchés locaux", `Organiser une rencontre entre les producteurs, les cantines et quelques-uns des ${nb(F.restauration.etablissements)} établissements de restauration.`, { exemple: "Granville Terre et Mer" }],
        ["eviter", "Les circuits courts", "Compléter la carte avec les producteurs et la Chambre d'agriculture, puis tester un casier fermier en libre-service dans une commune sans point de vente.", { exemple: "Marne et Gondoire" }]],
      sources: ["Opérateurs bio : Agence Bio, certificats en cours à la date de collecte. Un opérateur présent dans deux communes est compté dans chacune sur la carte.", "Comparaison du bio entre territoires : rapportée aux établissements agricoles et de pêche, INSEE, SIRENE. Une partie correspond à de très petites activités.", "Carte des circuits courts : liste de l'office de tourisme Normandie Pays d'Auge, Agence Bio, guide de Bio en Normandie 2025-2026 et OpenStreetMap, relevés le " + new Date(Q.releve_le + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) + ". Positions : DATAtourisme et Base adresse nationale. Seuls les lieux situés dans les 38 communes et vendant des produits alimentaires sont affichés.", SOURCE_ESS, "Exploitations en circuit court : Agreste, recensements agricoles 2010 et 2020, hors vin, sièges situés sur le territoire dans ses limites de 2022 (39 communes).", "Cantines : ministère de l'Agriculture, registre national et résultats de la plateforme « ma cantine ». Une cantine absente du registre n'est pas comptée.", "Marchés : données essentielles de la commande publique, fichier consolidé sur data.gouv.fr, acheteurs rattachés à NCPA. Les communes ne sont pas comprises.", "Un marché transmis deux fois, avec la même date et le même montant, est compté une fois. Quelques doublons peuvent subsister.", "Depuis le 22 août 2026, les nouvelles consultations doivent prendre en compte l'environnement, sauf exceptions. Les marchés plus anciens n'y étaient pas tenus."] },

    { id: "ecoconception", axe: "offre", nom: "Écoconception", icone: "ecoconception", cle: `${eco.length} projets aidés par l'ADEME`, q: "Comment réduire les impacts des produits et équipements dès leur conception ?",
      r: `${eco.length} entreprises ou collectifs du territoire ont été aidés par l'ADEME. Dans le bâtiment, ${pct(B.ncpa.part)} des surfaces de logement viennent de l'existant.`,
      mini: () => mini.bande([[B.ncpa.transforme_m2, T.fonce], [B.ncpa.neuf_m2, T.pale]], "Logement : surface transformée, surface neuve"),
      reponse: `Quelques initiatives concrètes existent : ${eco.length} projets ont été aidés par l'ADEME. Aucune base ne recense les autres. Dans le bâtiment, on part encore rarement de l'existant.`,
      reperes: [repere("Projets d'écoconception aidés par l'ADEME", nb(eco.length), `${nb(somme(eco, "montant"))} € depuis ${Math.min(...eco.map(p => p.annee))}`),
        repere("Logements créés dans l'existant", pct(B.ncpa.part), `des surfaces autorisées entre ${B.debut} et ${B.fin}`),
        repere("Friches non reconverties", nb(friches), `dont ${C.friches.avec_projet} avec un projet`)],
      preuve: { titre: `${eco.length} initiatives d'ici`, unite: "Projets situés sur le territoire et aidés par l'ADEME", fiches: eco },
      blocs: [
        { titre: "La transformation reste rare, comme sur la côte voisine",
          textes: [`Transformer un bâtiment évite des matériaux neufs. Entre ${B.debut} et ${B.fin}, ${pct(B.ncpa.part)} des surfaces de logement autorisées viennent d'un bâtiment existant.`, "Rénover sans créer de logement n'est pas compté."], unite: `Part des surfaces de logement issues d'un bâtiment transformé, ${B.debut}-${B.fin}, en %`,
        dessin: h => barresAdaptees(h, { unite: "%", decimales: 1, couleur: T.rouge, lignes: [...V].sort((x, y) => y.transforme - x.transforme).map(v => ({ nom: v.nom, valeur: v.transforme, fort: v === moi })), reperes: [{ nom: "Calvados", valeur: B.calvados.part }] }) }],
      attention: ["Peu de chiffres, et c'est normal", "L'écoconception se joue dans les choix des entreprises et des services. Les aides de l'ADEME ne montrent que les projets qui ont demandé un soutien. Un recueil d'initiatives, complété au fil des rencontres, sera plus utile qu'un tableau de bord."],
      engage: [
        { statut: "place", titre: "Un contrat d'objectifs avec l'ADEME", texte: "Le Contrat d'Objectifs Territorial couvre 2024-2028. L'ADEME a accordé 350 000 € en 2023.", porteur: "NCPA", doc: "ademe" },
        { statut: "prevu", titre: "Construire dans la ville existante", texte: "La ville mobilise des friches et des terrains vides pour y créer des logements, quand l'occasion se présente.", porteur: "Dives-sur-Mer", doc: "pcaet", page: 71 },
        { statut: "prevu", titre: "Une matériauthèque", texte: "Au moins un lieu de réemploi de matériaux doit ouvrir d'ici 2030, à l'échelle du syndicat.", porteur: "SYVEDAC et ses adhérents", doc: "syvedac", page: 103 },
        { statut: "prevu", titre: "Former ceux qui commandent des travaux", texte: "Une formation sur le réemploi des matériaux doit être proposée régulièrement aux maîtres d'ouvrage publics et privés.", porteur: "SYVEDAC et ses adhérents", doc: "syvedac", page: 108 },
        { statut: "envisage", titre: "Une zone d'activités pour l'écorénovation", texte: "Une étude doit dire si une partie de la future zone de Bavent peut accueillir cette filière et celle de l'écoconception.", porteur: "NCPA", doc: "pcaet", page: 17 }],
      implique: [["eviter", "Les entreprises déjà lancées", "Rencontrer les porteurs des projets aidés, puis publier une fiche sur ce qu'ils ont changé et ce qu'ils en retirent."],
        ["prolonger", "Les démolitions", "Avant chaque démolition publique, lister ce qui peut resservir : portes, tuiles, sanitaires, bois."],
        ["prolonger", "Les bâtiments publics", "Prévoir une clause de réemploi de matériaux dans les prochains travaux.", { exemple: "Sud Vienne" }],
        ["eviter", "Le foncier", "Vérifier la liste des friches sur le terrain, puis examiner leur reconversion avant d'ouvrir de nouveaux terrains.", { exemple: "Limésy" }]],
      sources: ["Projets : ADEME, aides financières, bénéficiaires situés sur le territoire. Les titres sont résumés à partir de l'objet officiel. Une aide accordée ne dit pas si le projet a abouti.", "Permis : ministère de la Transition écologique, Sitadel, autorisations non annulées. Une autorisation ne vaut pas chantier réalisé.", "Friches : Cerema, Cartofriches. Le recensement est déclaratif et compte surtout de l'habitat.", "Rénover un logement sans en créer un nouveau n'apparaît pas dans ces permis, alors que c'est aussi construire avec l'existant."] },

    { id: "ecologie", axe: "offre", nom: "Écologie industrielle et territoriale", court: "Écologie industrielle", icone: "ecologie", cle: `${ZA.length} zones d'activités`, q: "Comment créer des synergies entre les activités économiques du territoire ?",
      r: `La cimenterie de Ranville utilise déjà ${cent(utilise(cz))} tonnes de déchets par an. Entre les ${nb(somme(ZA, "etablissements"))} établissements des zones d'activités, tout reste à explorer.`,
      mini: () => mini.lignes([["Déchets utilisés par la cimenterie", utilise(cz), T.fonce, `${cent(utilise(cz))} t`], ["Collectés par le service public", z.dma_t, T.moyen, `${cent(z.dma_t)} t`]]),
      reponse: "Un cas existe à grande échelle : la cimenterie de Ranville remplace une partie de ses matières et de ses combustibles par des déchets. Entre les autres entreprises, les échanges ne sont pas connus.",
      reperes: [repere("Zones d'activités", nb(ZA.length), `dans ${new Set(ZA.map(x => x.ville)).size} communes`),
        repere("Établissements dans ces zones", nb(somme(ZA, "etablissements")), `dont ${somme(ZA, "employeurs")} emploient des salariés`),
        repere("Sites industriels à gros volumes de matière", nb(C.installations.total), "gisements potentiels, à vérifier avec chaque site"),
        repere("Déchets apportés par les professionnels", `${cent(p1)} t`, `en déchèterie en ${AP.at(-1)}`)],
      preuve: { titre: "La cimenterie utilise plus de déchets que NCPA n'en collecte", unite: "Déchets utilisés par la cimenterie de Ranville, en tonnes par an", legende: [["À la place de matières premières", T.bleu], ["Comme combustible", T.ambre]],
        dessin: h => courbes(h, { annees: cim.map(s => s.annee), unite: "t", hauteur: 280, series: [{ nom: "Matière", couleur: T.bleu, valeurs: cim.map(s => s.matiere) }, { nom: "Combustible", couleur: T.ambre, valeurs: cim.map(s => s.energie) }] }),
        note: `En ${cz.annee}, ${pct(cz.calvados / (utilise(cz) + cz.elimination) * 100)} de ces déchets venaient du Calvados. Le service public en a collecté ${cent(z.dma_t)} tonnes sur le territoire en ${z.annee}.` },
      blocs: [
        { titre: `${ZA.length} zones d'activités où commencer`, unite: "Zones d'activités, selon le nombre d'établissements",
          textes: [`La ${ZA[0].nom.replace(/^Z/, "z")}, à ${ZA[0].ville}, est la plus fournie : ${ZA[0].etablissements} établissements, dont ${ZA[0].employeurs} employeurs.`, "Des activités proches ont souvent les mêmes besoins : collecte de cartons, de palettes ou de chutes, achats groupés, matériel partagé.", "Cliquez sur un repère pour voir les secteurs présents. L'inventaire officiel de NCPA pourra compléter cette carte."],
          carte: { zones: ZA, points: ZA.map(x => ({ ...x, place: true, couleur: T.rouge, rayon: 7 + Math.sqrt(x.etablissements) })), fiche: x => [x.nom, x.ville, `${x.etablissements} établissements, dont ${x.employeurs} employeurs`, Object.entries(x.secteurs).map(([k, n]) => `${k} : ${n}`).join(", ")] } },
        { titre: `Les professionnels déposent deux fois plus qu'en ${AP[0]} en déchèterie`, unite: "Apports à la déchèterie professionnelle de Périers-en-Auge, en tonnes par an",
          textes: [`Les apports sont passés de ${cent(p0)} à ${cent(p1)} tonnes entre ${AP[0]} et ${AP.at(-1)}.`, "Les données ouvertes ne disent pas quelles activités les produisent. Les cartes d'accès ou la facturation pourraient le préciser."],
          dessin: h => courbes(h, { annees: AP, unite: "t", hauteur: 240, series: [{ nom: "Apports professionnels", couleur: T.rouge, valeurs: AP.map(x => pros[x]) }] }) },
        { titre: "Des sites qui manient de gros volumes de matière", textes: [`Le registre national compte ${C.installations.total} installations classées en exploitation avec titre sur le territoire.`, "Les échanges indiqués sont des hypothèses, à vérifier avec chaque site."],
          dessin: h => h.replaceChildren(el("div", { class: "echanges" }, tableau(["Activité", "Sites", "Échanges à explorer"], Object.entries(C.installations.types).map(([k, n]) => [k, nb(n), echanges[k] || "À préciser"])))) }],
      attention: ["Utiliser un déchet n'est pas toujours vertueux", "Brûler un déchet évite un combustible fossile, mais la matière est perdue. Et ces flux viennent surtout d'autres départements : ils ne disent rien des échanges entre entreprises d'ici."],
      engage: [
        { statut: "prevu", titre: "Une démarche commune à Dives-sur-Mer", texte: "Une enquête auprès des entreprises de la zone d'activités, puis des actions partagées : matériel, transport, achats groupés.", porteur: "NCPA", doc: "pcaet", page: 58 },
        { statut: "prevu", titre: "25 professionnels rencontrés chaque année", texte: "Un diagnostic déchets est prévu pour ceux qui veulent réduire leurs quantités.", porteur: "NCPA", doc: "fdr", page: 30 },
        { statut: "prevu", titre: "Des déchets industriels mieux valorisés", texte: "L'entreprise veut mieux recycler son caoutchouc, ses abrasifs et ses pièces en cuivre et en laiton.", porteur: "ACGB", doc: "pcaet", page: 46 },
        { statut: "prevu", titre: "Mettre en relation les professionnels", texte: "Le syndicat veut faire se rencontrer l'offre et la demande entre entreprises.", porteur: "SYVEDAC et ses adhérents", doc: "syvedac", page: 108 },
        { statut: "envisage", titre: "Du gaz à partir des biodéchets des restaurants", texte: "NCPA souhaite étudier une unité de méthanisation pour alimenter le centre aqualudique. Une première visite a eu lieu en avril 2022.", porteur: "NCPA", doc: "pcaet", page: 67 }],
      implique: [["eviter", "Interroger", "Poser cinq questions à chaque rencontre : déchets, surplus, besoins, matériel partageable, freins."],
        ["recycler", "Échanger", "Demander à la cimenterie et à la fonderie quels déchets produits localement elles pourraient utiliser ou céder."],
        ["prolonger", "Partager", "Réunir cinq à dix entreprises d'une même zone autour d'un seul besoin, comme une collecte commune de cartons ou de palettes.", { exemple: "Périgny, près de La Rochelle" }],
        ["prolonger", "Vendre les surplus", "Ouvrir une vente éphémère dans un local prêté par une entreprise, avec la ressourcerie.", { exemple: "Sud Vienne" }],
        ["prolonger", "Les surplus de chantier", `Organiser une vente de deux jours avec quelques-uns des ${nb(F.btp.etablissements)} établissements du bâtiment, avant d'envisager un lieu permanent.`, { exemple: "Haut-Doubs" }]],
      sources: ["Zones d'activités : IGN, BD TOPO. Établissements : INSEE, SIRENE, adresses géolocalisées, hors sociétés immobilières. Une adresse mal placée peut fausser un comptage de quelques unités.", "Cimenterie : Géorisques, registre des émissions polluantes, déchets traités sur place selon la déclaration annuelle de l'exploitant. Les déchets seulement détruits ne sont pas comptés comme utilisés.", "Apports professionnels : ADEME, SINOE. Ils sont suivis à part depuis 2019.", "Sites : Géorisques, installations soumises à autorisation ou à enregistrement. Un site peut avoir plusieurs activités : seule la principale est retenue."] },

    { id: "fonctionnalite", axe: "offre", nom: "Économie de la fonctionnalité", court: "Fonctionnalité", icone: "louer", cle: `${C.cuma} coopératives de matériel agricole`, q: "Comment privilégier l'usage des biens plutôt que leur possession ?",
      r: "Les agriculteurs partagent déjà leurs machines. Les habitants, eux, n'empruntent guère que des livres.",
      mini: () => mini.lignes([["Prêt de livres", nPret, T.moyen], ["Location de matériel et de biens", F.location.etablissements, T.fonce], ["Coopératives de matériel agricole", C.cuma, T.fonce], ["Prêt d'autres objets", 0, T.moyen]]),
      reponse: `Les agriculteurs partagent déjà leurs machines, au sein de ${C.cuma} coopératives. Pour les habitants, l'offre se limite presque aux livres et à quelques loueurs.`,
      reperes: [repere("Lieux de location de vélos", nb(velos), "recensés par l'ADEME"),
        repere("Lieux de prêt de matériel", "0", `aucun recensé, contre ${nPret} lieux de prêt de livres`),
        repere("Coopératives de matériel agricole (CUMA)", nb(C.cuma), `à ${enumerer([...new Set(solidaires("fonctionnalite").flatMap(s => s.ville.split(" et ")))].sort())}`),
        repere("Aires de covoiturage", nb(C.covoiturage), "autres services de mobilité partagée à recenser")],
      preuve: { titre: "On emprunte des livres, pas des outils", unite: "Lieux de prêt et établissements de location recensés",
          textes: [`${nb(nPret)} lieux de prêt sont recensés, tous des bibliothèques ou des boîtes à lire. ${sansPret} communes sur ${nc} n'en ont aucun.`, "Pour le reste, il faut louer, et l'offre est limitée."],
          dessin: h => barresAdaptees(h, { unite: "", couleur: T.rouge, lignes: [["Prêt : bibliothèques", C.pret.bibliotheques, true], ["Prêt : boîtes à lire", C.pret.boites, true], ["Prêt : autres objets", 0, true], ...C.location.map(x => ["Location : " + x.nom.toLowerCase(), x.n, false])].map(([nom, valeur, fort]) => ({ nom: nom.replace("matériel professionnel", "matériel pro").replace("voitures et utilitaires", "véhicules").replace("autres biens personnels", "autres biens"), valeur, fort })) }) },
      blocs: [
        { titre: "Peu de loueurs au regard de l'accueil touristique", unite: "Établissements de location pour 10 000 habitants, hors véhicules", choix: [...POPULATION].reverse(),
          textes: [`En comptant les résidences secondaires, l'offre de location est la plus faible des ${V.length} territoires comparés. Par habitant à l'année, NCPA est ${rang("location_insee")} sur ${V.length}.`, "Les effectifs sont petits : quelques ouvertures suffiraient à changer ce classement."],
          dessin: (h, k) => voisins("location_" + k, "pour 10 000 habitants", 1, v => [{ valeur: nb(v.location), nom: "établissements" }])(h) }],
      attention: ["Louer n'est pas toujours vendre un usage", "La location et le prêt montrent un potentiel. Au sens strict de l'ADEME, l'économie de la fonctionnalité va plus loin : l'entreprise vend un service rendu et a intérêt à ce que l'objet dure. Aucun fichier public ne repère ces entreprises."],
      engage: [
        { statut: "prevu", titre: "Des broyeurs pour les communes", texte: "Un ou plusieurs broyeurs doivent être achetés, puis mis à disposition des communes.", porteur: "SYVEDAC et ses adhérents", doc: "syvedac", page: 103 },
        { statut: "prevu", titre: "Des vélos à louer à la gare", texte: "La location de vélos fait partie de l'offre prévue à la gare de Dives-Cabourg.", porteur: "NCPA", doc: "pcaet", page: 26 },
        { statut: "prevu", titre: "Des aires de covoiturage", texte: "Leur emplacement dépendra d'un diagnostic des déplacements des habitants.", porteur: "NCPA", doc: "pcaet", page: 18 },
        { statut: "prevu", titre: "Faire connaître la location et le partage", texte: "Des actions d'information sont prévues auprès des habitants.", porteur: "SYVEDAC et ses adhérents", doc: "syvedac", page: 104 },
        { statut: "prevu", titre: "Parler d'usage aux entreprises", texte: "Le syndicat veut leur présenter l'économie de la fonctionnalité, son intérêt financier et l'offre existante.", porteur: "SYVEDAC et ses adhérents", doc: "syvedac", page: 104 }],
      implique: [["prolonger", "Le matériel", "Faire la liste du matériel que les communes peuvent se prêter : barnums, tables, podium, broyeur.", { exemple: "Bocage Bourbonnais" }],
        ["eviter", "Les objets du quotidien", "Prêter une dizaine d'objets dans une médiathèque volontaire : perceuse, machine à coudre, jumelles, jeux.", { exemple: "Bayeux Intercom" }],
        ["eviter", "Les séjours", "Proposer le prêt ou la location de matériel de plage et de puériculture, avec un loueur ou l'office de tourisme."]],
      sources: ["Prêt et location de vélos : ADEME, base des acteurs de l'économie circulaire. Les prêts organisés par des associations ou des mairies n'y figurent pas toujours.", "Location : INSEE, SIRENE, activité principale déclarée. Un magasin de sport qui loue des vélos n'est donc pas compté.", "CUMA : Annuaire des entreprises, coopératives d'utilisation de matériel agricole ayant un établissement actif sur le territoire.", SOURCE_ESS, "Covoiturage : base nationale des lieux de covoiturage.", "Population DGF : elle ajoute notamment un habitant par résidence secondaire. C'est une convention, pas une mesure de la fréquentation."] },

    { id: "consommation", axe: "demande", nom: "Consommation responsable", court: "Consommation", icone: "panier", cle: `${amap} AMAP, ${nCircuit("marche")} marchés`, q: "Quelles alternatives de consommation sont accessibles aux habitants et aux visiteurs ?",
      r: `${pct(AC.circuits.pied.part)} des habitants ont un marché, une AMAP ou une ferme à moins de 15 minutes à pied. Côté tourisme, aucun hébergement ne porte l'Écolabel européen.`,
      mini: () => mini.lignes([["À 15 min en voiture", AC.circuits.voiture.part, T.pale, pct(AC.circuits.voiture.part)], ["À 15 min à pied", AC.circuits.pied.part, T.fonce, pct(AC.circuits.pied.part)]]),
      reponse: `Marchés, AMAP, fermes, seconde main : ${new Set(alternatives.map(l => l.commune)).size} communes sur ${nc} ont au moins une alternative. Elles s'adressent aux habitants comme aux vacanciers.`,
      reperes: [repere("Distributeurs certifiés bio", nb(C.bio.distributeurs), "magasins et négociants, supermarchés compris"),
        repere("AMAP et points de paniers", nb(nCircuit("panier")), `${amap} AMAP et ${casiers} distributeur en casiers`),
        repere("Habitants à 15 minutes à pied d'un circuit court", pct(AC.circuits.pied.part), `${pct(AC.circuits.voiture.part)} en voiture`),
        repere("Hébergements certifiés Écolabel européen", nb(C.ecolabel.ncpa), `${C.ecolabel.calvados} dans le Calvados. Autres labels à recenser`)],
      vitrine: { titre: `${alternatives.length} lieux pour consommer autrement`, lieux: alternatives, categories: [...CIRCUITS.filter(c => c.id !== "artisan"), ...["recyclerie", "occasion", "livres", "louer"].map(id => CATEGORIES.find(c => c.id === id))],
        constats: ["La carte réunit les circuits courts, la seconde main, l'emprunt et la location. Les réparateurs sont sur la page « Allongement de la durée d'usage ».", "Les commerces de vrac n'y sont pas encore : aucune liste à jour n'a pu être obtenue."] },
      preuve: { titre: "Acheter au plus près sans voiture : possible, mais pas partout", unite: "Habitants à moins de 15 minutes d'une ferme, d'un marché, d'une AMAP ou de casiers, en %", dessin: quinze("circuits"),
        note: `À pied, ${AC.circuits.pied.communes} communes sur ${nc} sont concernées. ${MAIRIE}` },
      blocs: [
        { titre: `${durables.length} établissements aidés pour un tourisme plus durable`, unite: "Aides de l'ADEME, Fonds Tourisme Durable", fiches: durables }],
      attention: ["Proche ne veut pas dire utilisé", "La carte montre où sont les lieux. Elle ne dit rien des prix, des jours d'ouverture ni du nombre de personnes qui les fréquentent."],
      engage: [
        { statut: "place", titre: "Du matériel de tri pour les manifestations", texte: "Trois bornes mobiles pour le verre ont été achetées. Elles sont prêtées avec des bacs de tri.", porteur: "NCPA", doc: "pcaet", page: 50 },
        { statut: "place", titre: "Des événements accompagnés", texte: "Kits, formations et charte existent déjà. Le syndicat veut les étendre à tout le territoire.", porteur: "SYVEDAC et ses adhérents", doc: "syvedac", page: 108 },
        { statut: "place", titre: "Moins de gaspillage dans les cantines", texte: "Des animations sont menées en milieu scolaire, notamment avec le lycée Jean Jooris depuis 2016.", porteur: "SYVEDAC", doc: "pcaet", page: 48 },
        { statut: "prevu", titre: "Un réseau d'hébergeurs engagés", texte: "Mettre en avant les établissements engagés, puis les aider à viser un label comme Clef Verte ou l'Écolabel européen.", porteur: "Office de tourisme", doc: "pcaet", page: 53 },
        { statut: "prevu", titre: "Un recensement des commerces en vrac", texte: "La liste doit être mise à jour chaque année et portée à la connaissance des habitants.", porteur: "SYVEDAC et ses adhérents", doc: "syvedac", page: 108 }],
      implique: [["eviter", "Les cantines", "Peser les restes pendant une semaine dans une cantine volontaire, proposer « petite faim » ou « grande faim », puis peser à nouveau.", { exemple: "Louvigny" }],
        ["eviter", "Les événements", "Prêter gobelets, vaisselle et signalétique réutilisables, en commençant par une fête communale."],
        ["eviter", "La plage", "Tester une plage sans poubelles, avec des points de tri à chaque sortie.", { exemple: "Portiragnes" }],
        ["recycler", "Les hébergeurs", `Accompagner le tri et viser un label. Aucun hébergement du territoire ne porte l'Écolabel européen, ${C.ecolabel.calvados === 1 ? "un seul" : C.ecolabel.calvados} dans le Calvados.`]],
      sources: ["Temps de trajet : IGN, calcul d'isochrones.", "Carte des circuits courts : liste de l'office de tourisme Normandie Pays d'Auge, Agence Bio, guide de Bio en Normandie 2025-2026 et OpenStreetMap, relevés le " + new Date(Q.releve_le + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) + ". Positions : DATAtourisme et Base adresse nationale. Seuls les lieux situés dans les 38 communes et vendant des produits alimentaires sont affichés.", "Distributeurs bio : Agence Bio, certificats en cours. Les producteurs qui vendent eux-mêmes ne sont pas comptés ici.", "Écolabel : ADEME, liste des hébergements touristiques certifiés.", "Aides : ADEME, Fonds Tourisme Durable, bénéficiaires situés sur le territoire."] },

    { id: "duree", axe: "demande", nom: "Allongement de la durée d'usage", court: "Durée d'usage", icone: "reparer", cle: `${nb(rep.etablissements)} réparateurs, ${C.recycleries} recycleries`, q: "Quels services permettent de réparer, réemployer ou réutiliser les biens ?",
      r: `${nb(rep.etablissements)} réparateurs et ${C.recycleries} recycleries. Tous les habitants ont un réparateur à moins de 15 minutes en voiture, mais ${pct(AC.reparation.pied.part)} seulement à pied.`,
      mini: () => mini.lignes([["Réparateurs", rep.etablissements, T.fonce], ["Commerces d'occasion", F.occasion.etablissements, T.moyen], ["Recycleries", C.recycleries, T.moyen]]),
      reponse: `On peut réparer, donner et acheter d'occasion, surtout auprès de très petites entreprises. L'offre se concentre à ${villes[0][0]} et ${villes[1][0]}, et une partie reste invisible du public.`,
      reperes: [repere("Réparateurs", nb(rep.etablissements), "hors automobile, détail par objet plus bas"),
        repere("Recycleries et ressourceries", nb(C.recycleries), `L'Auguste et l'ASTA, parmi ${nb(dons.length)} points de don`),
        repere("Commerces d'occasion", nb(F.occasion.etablissements), "friperies, brocantes et dépôts-ventes réunis"),
        repere("Habitants à 15 minutes à pied d'un réparateur", pct(AC.reparation.pied.part), `${pct(AC.reparation.voiture.part)} en voiture`)],
      vitrine: { titre: `${eviter.length} lieux pour réparer, donner, emprunter ou acheter d'occasion`, lieux: eviter, recherche: true,
        categories: CATEGORIES.filter(c => c.id !== "trier"),
        constats: [`${villes[0][0]} et ${villes[1][0]} réunissent ${pct((villes[0][1] + villes[1][1]) / eviter.length * 100)} des lieux. ${nc - servies} communes sur ${nc} n'en ont aucun.`,
          `Pour ${loin.length} communes, la recyclerie la plus proche est hors du territoire. ${maxi.nom} est la plus éloignée, à ${nb(maxi.recyclerie.km)} km à vol d'oiseau.`] },
      preuve: { titre: "Autant de réparateurs que chez les voisins", unite: "Réparateurs de biens pour 10 000 habitants, hors automobile", choix: POPULATION,
        dessin: (h, k) => voisins(k, "pour 10 000 habitants", 1, v => [{ valeur: nb(v.reparateurs), nom: "réparateurs" }])(h),
        note: `NCPA est ${rang("insee")} sur ${V.length} par habitant à l'année, et ${rang("dgf")} en comptant les résidences secondaires (population DGF). ${rep.employeurs} réparateurs seulement emploient des salariés.` },
      blocs: [
        { titre: "Que peut-on faire réparer ?", unite: "Lieux par type d'objet, un lieu pouvant en accepter plusieurs",
          textes: [`La base publique de l'ADEME détaille les objets acceptés par ${aReparer.length} lieux. ${bonus > 1 ? `${bonus} lieux proposent` : "Un seul propose"} le bonus réparation, selon les fiches.`, `Le répertoire des entreprises est moins précis : ${C.autres_biens} réparateurs sur ${nb(rep.etablissements)} y sont classés en « autres biens », sans distinguer la retouche du vélo.`],
          dessin: h => barresAdaptees(h, { unite: "lieux", couleur: T.moyen, lignes: compter(aReparer.flatMap(l => l.objets)).map(([nom, valeur]) => ({ nom, valeur })) }) },
        { titre: "Ce qu'on jette quand même", unite: `Tonnes en déchèterie en ${z.annee}`,
          textes: [`Encombrants, meubles et appareils représentent ${cent(jApres)} tonnes en déchèterie, contre ${cent(jAvant)} en ${a.annee}.`, "Une partie de ces objets pourrait être réparée ou réemployée. La part n'est pas mesurée."],
          dessin: h => barresAdaptees(h, { unite: "t", couleur: T.moyen, lignes: jetes.map(j => ({ nom: j.nom, valeur: j.apres, detail: [{ valeur: `${nb(j.avant)} t`, nom: `en ${a.annee}` }, { valeur: `${nb(j.apres)} t`, nom: `en ${z.annee}` }] })) }) },
        { titre: `${solidaires("duree").length} associations prolongent la vie des objets`, unite: `Le territoire compte ${nb(ESS.structures)} structures de l'économie sociale et solidaire. Peu sont tournées vers l'économie circulaire.`, fiches: solidaires("duree") }],
      attention: ["Une partie de l'offre reste invisible", `La base nationale destinée au public recense ${aReparer.length} lieux où réparer, alors que le répertoire des entreprises compte ${nb(rep.etablissements)} réparateurs. Un habitant qui cherche en ligne ne voit donc pas toute l'offre.`],
      engage: [
        { statut: "place", titre: "Une zone de réemploi à Périers-en-Auge", texte: "Ouverte en avril 2022 sur le site de gestion des déchets. L'association L'Auguste a été créée spécialement pour le territoire.", porteur: "NCPA", doc: "pcaet", page: 47 },
        { statut: "place", titre: "Des encombrants confiés à la ressourcerie", texte: "La collecte des encombrants est déléguée à La Ressourcerie, dans les trois communes les plus denses.", porteur: "NCPA", doc: "fdr", page: 8 },
        { statut: "prevu", titre: "Des palettes en libre-service", texte: "Un espace gratuit réservé aux palettes doit être créé dans les déchèteries.", porteur: "SYVEDAC et ses adhérents", doc: "syvedac", page: 103 },
        { statut: "prevu", titre: "Des ateliers de réparation", texte: "Au moins trois événements avec des réparateurs d'ici 2030, et davantage de Repair Cafés, à l'échelle du syndicat.", porteur: "SYVEDAC et ses adhérents", doc: "syvedac", page: 104 },
        { statut: "envisage", titre: "Des ressourceries éphémères", texte: "Des ressourceries éphémères ou des déchèteries mobiles sont à expérimenter.", porteur: "SYVEDAC et ses adhérents", doc: "syvedac", page: 103 }],
      implique: [["prolonger", "Les réparateurs", "Vérifier la liste avec eux, puis compléter la base nationale et la carte."],
        ["prolonger", "Les départs", "Installer une boîte à dons dans deux ou trois campings volontaires dès l'été prochain.", { exemple: "Campings du littoral vendéen" }],
        ["prolonger", "Le mobilier", "Équiper le prochain bureau ou la prochaine salle avec du mobilier de seconde main."],
        ["prolonger", "Le matériel réformé", "Recenser ce qui sort des services, puis le donner ou le vendre en ligne plutôt que le jeter.", { exemple: "Fécamp et Bolbec" }],
        ["prolonger", "Les palettes et les planches", "Réserver un coin où chacun peut se servir gratuitement.", { exemple: "Reignac" }],
        ["prolonger", "Les déchèteries", "Repérer ce qui pourrait partir en recyclerie plutôt qu'en benne, puis suivre les tonnages remis en circulation.", { exemple: "Caen la mer" }],
        ["prolonger", "Les communes éloignées", "Y faire passer une ressourcerie ou un atelier de réparation, le temps d'une journée."]],
      sources: ["Réparateurs : INSEE, SIRENE, division 95 de la NAF, selon l'activité principale déclarée. Un commerce qui répare en plus de vendre n'y figure pas.", "Comparaison : même fichier SIRENE pour tous. Les effectifs sont faibles, et quelques entreprises suffisent à changer le classement.", "Lieux de la carte, points de don et bonus réparation : ADEME, base des acteurs de l'économie circulaire.", "Temps de trajet : IGN, calcul d'isochrones vers les lieux de réparation de la base ADEME, communes voisines comprises. " + MAIRIE, SOURCE_ESS, "Tonnages : ADEME, SINOE. La collecte séparée des meubles s'est étendue sur la période : une partie de leur hausse vient d'un meilleur tri.", "Distances à vol d'oiseau depuis la mairie. Le trajet réel est plus long."] },

    { id: "recyclage", axe: "dechets", nom: "Recyclage", icone: "recyclerie", cle: `${pct(valo(z))} recyclés ou compostés`, q: "Comment les déchets produits sur le territoire sont-ils valorisés ?",
      r: `${pct(valo(z))} des déchets ménagers sont recyclés ou compostés, contre ${pct(valo(a))} en ${a.annee}. Les quantités, elles, continuent d'augmenter.`,
      mini: () => mini.bande(parts.map(p => [z[p.cle], p.couleur]), "Recyclage, compostage, incinération, stockage"),
      reponse: `${pct(valo(z))} des déchets ménagers sont recyclés ou compostés, contre ${pct(valo(a))} en ${a.annee}. Mais les quantités ont augmenté de ${pct((z.dma_t / a.dma_t - 1) * 100)} dans le même temps.`,
      chiffres: [[`${cent(z.dma_t)} t`, "de déchets ménagers et assimilés", `${cent(a.dma_t)} t en ${a.annee}`], [pct(valo(z)), "recyclés ou compostés", `${pct(valo(a))} en ${a.annee}`],
      [`${nb(z.omr_insee)} kg`, "d'ordures résiduelles par habitant", `${nb(a.omr_insee)} kg en ${a.annee}`], (l => [`${nb(l.at(-1).eur_insee)} €`, `par habitant, coût du service en ${l.at(-1).annee}`, `${nb(l[0].eur_insee)} € en ${l[0].annee}`])(D.dechets.couts)],
      reperes: [repere("Déchets par habitant", `${nb(z.dma_insee)} kg`, `en ${z.annee}, ou ${nb(z.dma_dgf)} kg avec les résidences secondaires`),
        repere("Ordures ménagères par habitant", `${nb(z.omr_insee)} kg`, `${nb(a.omr_insee)} kg en ${a.annee}`),
        repere("Recyclage et compostage", pct(valo(z)), `dont ${pct(z.organique / total(z) * 100)} de compostage`),
        repere("Tonnages en déchèterie", `${cent(z.decheterie_t)} t`, `${cent(a.decheterie_t)} t en ${a.annee}`)],
      preuve: { titre: "Le recyclage progresse lentement", unite: "Part des tonnages selon le premier traitement, en %", legende: parts.map(p => [p.nom, p.couleur]), dessin: h => empile(h, { donnees: S, parts, hauteur: 300 }), note: "Le stockage comprend les déchets inertes, comme les gravats." },
      blocs: [
        { titre: `${pct((z.dma_insee / a.dma_insee - 1) * 100)} de déchets en plus par habitant depuis ${a.annee}`, unite: "Kilogrammes par habitant, gravats compris", legende: [["Par habitant à l'année", T.rouge], ["Avec résidences secondaires", T.bleu]],
          textes: ["Les quantités ont reculé jusqu'en 2020, puis nettement augmenté en 2021. Depuis, elles varient peu.", "La population avec résidences secondaires, ou population DGF, n'est connue qu'à partir de 2018."],
          dessin: h => courbes(h, { annees: S.map(s => s.annee), unite: "kg", hauteur: 270, series: [{ nom: "Par habitant à l'année", couleur: T.rouge, valeurs: S.map(s => s.dma_insee) }, { nom: "Avec résidences secondaires", couleur: T.bleu, valeurs: S.map(s => s.dma_dgf) }] }) },
        { titre: "Plus de déchets par habitant que la moyenne normande", unite: `Kilogrammes par habitant en ${D.dechets.annee_comparaison}, gravats compris`, choix: POPULATION,
          textes: [`L'écart est de ${plusQueNO("insee")} par habitant à l'année. Il tombe à ${plusQueNO("dgf")} en comptant les résidences secondaires, une mesure plus juste pour un territoire touristique.`, "La comparaison suppose que les gravats sont comptés partout de la même façon, ce qui reste à confirmer."],
          dessin: (h, k) => barresAdaptees(h, { unite: "kg par habitant", couleur: T.rouge, reperes: [{ nom: "Normandie", valeur: NO["kg_" + k] }], lignes: [...DC].sort((x, y) => y[k] - x[k]).map(c => ({ nom: c.nom, valeur: c[k], fort: c === DC[0], detail: [{ valeur: `${nb(c.insee)} kg`, nom: "par habitant à l'année" }, { valeur: `${nb(c.dgf)} kg`, nom: "avec résidences secondaires" }] })) }) },
        { titre: "Les gravats tirent la hausse en déchèterie", unite: `Tonnes supplémentaires en déchèterie, ${a.annee}-${z.annee}`,
        textes: [`Les déchèteries reçoivent ${cent(hausse)} tonnes de plus qu'en ${a.annee}. Les gravats en représentent ${pct(flux[0].plus / hausse * 100)}, sans compter ceux que les entreprises traitent elles-mêmes.`, `Les ordures résiduelles, elles, ont reculé de ${cent(a.omr_t - z.omr_t)} tonnes.`],
        dessin: h => barresAdaptees(h, { unite: "t", couleur: T.rouge, lignes: flux.map((f, i) => ({ nom: f.nom, valeur: f.plus, fort: i === 0, detail: [{ valeur: `${nb(f.avant)} t`, nom: `en ${a.annee}` }, { valeur: `${nb(f.apres)} t`, nom: `en ${z.annee}` }] })) }) },
        { titre: "Les végétaux ont changé de circuit", unite: "Tonnes par an", legende: [["Déchets verts en déchèterie", "#5C8A2E"], ["Végétaux et biodéchets collectés à part", T.ambre]],
          textes: [`La collecte à domicile est passée de ${cent(v0.domicile)} à ${cent(v1.domicile)} tonnes depuis ${v0.annee}, tandis que les apports en déchèterie gagnaient ${cent(v1.decheterie - v0.decheterie)} tonnes.`, `Au total, la quantité n'a presque pas changé : ${cent(v1.decheterie + v1.domicile)} tonnes.`],
          dessin: h => courbes(h, { annees: veg.map(x => x.annee), unite: "t", hauteur: 260, series: [{ nom: "Déchets verts en déchèterie", couleur: "#5C8A2E", valeurs: veg.map(x => x.decheterie) }, { nom: "Collecte à domicile", couleur: T.ambre, valeurs: veg.map(x => x.domicile) }] }) },
        { id: "points-de-tri", titre: "Où trier et rapporter ?", vers: "Voir la carte des points de tri", chapeau: "Bornes, déchèteries et commerces qui reprennent des objets usagés. Cliquez sur un repère pour voir ce qui est accepté.",
          vitrine: { lieux: tri, categories: TRI, recherche: true, constats: [`${pav.length} points d'apport volontaire publics couvrent ${pavCommunes} communes sur ${nc}. Il existe aussi ${D.dechets.sites.filter(s => s[z.annee] > 0).length} déchèteries, dont une pour les professionnels.`,
            `${nb(reprises)} lieux reprennent des matériaux de chantier, selon l'ADEME. La liste est à compléter.`, "Les bornes à biodéchets et les sites de compostage partagé ne figurent pas dans la base publique.",
            ...solidaires("recyclage").map(s => `${s.nom}, à ${s.ville} : ${s.texte[0].toLowerCase() + s.texte.slice(1)}`)] } }],
      attention: ["Une partie de la hausse est peut-être un report", `La collecte des végétaux, biodéchets et encombrants a perdu ${cent(C.report_t)} tonnes depuis ${a.annee}. Une part a pu être apportée en déchèterie. Même si c'était le cas de tout ce tonnage, la hausse y resterait de ${cent(hausse - C.report_t)} tonnes.`],
      engage: [
        { statut: "place", titre: "Le tri des biodéchets sur les marchés et à la cantine", texte: "Ils sont collectés à part depuis mai 2025, à titre d'essai. Le bilan est détaillé plus bas.", porteur: "NCPA", doc: "biodechets" },
        { statut: "place", titre: "Des composteurs gratuits", texte: "Ils sont distribués depuis mars 2024. Un maître composteur accompagne aussi les immeubles, campings, écoles et restaurants.", porteur: "NCPA", doc: "compost" },
        { statut: "place", titre: "Des bennes à meubles en plus", texte: "Deux bennes ont été ajoutées en déchèterie. L'action est notée comme réalisée.", porteur: "NCPA", doc: "pcaet", page: 50 },
        { statut: "prevu", titre: "54 cabanes à cartons d'ici 2030", texte: "Elles doivent équiper 23 communes, en commençant par le littoral.", porteur: "NCPA", doc: "fdr", page: 19 },
        { statut: "prevu", titre: "De nouveaux tris en déchèterie", texte: "Matériaux du bâtiment, jouets, articles de sport et de bricolage doivent être repris avec les éco-organismes.", porteur: "NCPA", doc: "fdr", page: 28 },
        { statut: "prevu", titre: "Des points de tri sur la route du retour", texte: "Ils s'adressent aux vacanciers qui partent avant le passage de la collecte.", porteur: "NCPA", doc: "fdr", page: 22 },
        { statut: "envisage", titre: "Une heure de broyage à domicile", texte: "NCPA la financerait pour transformer les tailles de haies en paillage.", porteur: "NCPA", doc: "pcaet", page: 78 }],
      zoom: { titre: `${nb(bioTotal / 1000)} tonnes de biodéchets triées en ${BIO.length} mois`, unite: `Quantités collectées par mois, en tonnes, ${moisDe(BIO[0]).replace(/^(?=[ao])/, "d'").replace(/^(?!d')/, "de ")} à ${moisDe(BIO.at(-1))}`,
        textes: [`L'essai porte sur sept sites : des marchés et la cantine intercommunale. Le pic est en ${moisDe(bioHaut)}, avec ${nb(bioHaut[1] / 1000, 1)} tonnes, contre ${nb(bioBas[1] / 1000, 1)} en ${moisDe(bioBas)}.`,
          `Les erreurs de tri sont presque absentes. Compostés à Billy, ces biodéchets ont donné ${window.RETOURS.biodechets.compost_t} tonnes de compost.`,
          "La loi AGEC impose de trier les biodéchets à la source depuis le 1er janvier 2024."],
        dessin: h => colonnes(h, { unite: "tonnes", decimales: 1, couleur: "#5C8A2E", lignes: BIO.map(x => ({ nom: dateDe(x, { month: "short" }), court: dateDe(x, { month: "narrow" }), titre: moisDe(x), valeur: x[1] / 1000, detail: [{ valeur: `${nb(x[1])} kg` }] })) }),
        note: "Source : bilan de l'expérimentation, document interne de NCPA, 2026." },
      implique: [["recycler", "La qualité du tri", `Réduire les refus, qui atteignent ${pct(refus.taux)} des entrées en centre de tri en ${refus.annee}, contre ${pct(D.dechets.refus[0].taux)} en ${D.dechets.refus[0].annee}.`],
        ["recycler", "Les biodéchets", "Décider de la suite de l'essai, puis proposer ce tri à d'autres cantines et à des restaurants volontaires."],
        ["eviter", "Les végétaux", "Laisser l'herbe coupée sur place et prêter un broyeur, chez les habitants comme dans les services des communes.", { exemple: "Rennes Métropole" }],
        ["recycler", "Les coquillages", "Tester une collecte de coquilles en déchèterie après les fêtes. Une usine les transforme déjà près de Bayeux.", { exemple: "Pays de Caux" }],
        ["recycler", "Les gravats", "Trier sur le chantier et demander des granulats recyclés dans le prochain marché de voirie."],
        ["recycler", "Le fumier", "Étudier avec les éleveurs et les haras son usage local : compostage, épandage, méthanisation."],
        ["eviter", "Les six autres piliers", "Suivre chaque année ce que chacun retire du total : c'est là que la quantité se joue, avant la poubelle."]],
      sources: [`Tonnages : ADEME, SINOE, ${a.annee}-${z.annee}. Les données de ${z.annee} peuvent encore être révisées.`, `Comparaison : ADEME, SINOE, ${D.dechets.annee_comparaison}. Moyenne normande : ${NO.source}, ${NO.annee}.`, "Coût : ADEME, SINOE, coût aidé par habitant à l'année, dernière année publiée.", "Végétaux : ADEME, SINOE. La collecte à domicile est le tonnage composté moins les apports en déchèterie. Les années sans enquête ne figurent pas sur la courbe.", "Recyclage et compostage. " + fiche("REC-3").note, SOURCE_ESS, "Points de tri : ADEME, base des acteurs de l'économie circulaire.", "Population DGF : elle ajoute notamment un habitant par résidence secondaire. C'est une convention, pas une mesure de la fréquentation."] }
  ];

  return piliers;
})();
