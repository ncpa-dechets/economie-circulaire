/* Contenu des six étapes. Les chiffres viennent de donnees.js et complement.js ; les constats des titres sont vérifiés par controler.py. */
"use strict";
const NBSP = "\u00a0", pct = (v, d = 0) => nb(v, d) + NBSP + "%";
const TEINTE = { rouge: "#B91E27", ambre: "#B8741A", bleu: "#1E78B4", fonce: "#566163", moyen: "#7C98A8", pale: "#A9BAC4" };
const SAVOIR = { mesure: ["Bien mesuré", "#5D6643"], partiel: ["Mesuré en partie", "#B1B993"], construire: ["Enquête à mener", null] };
const mini = {
  lignes: (l, max = Math.max(...l.map(r => r[1]))) => el("div", { class: "mini", "aria-hidden": "true" }, ...l.map(([n, v, c, t]) => el("div", { class: "l" }, el("span", {}, n), el("b", {}, t || nb(v)), el("i", { style: `width:${v ? Math.max(1, v / max * 100) : 0}%;background:${c}` })))),
  bande: (l, legende) => el("div", { class: "mini", "aria-hidden": "true" }, el("div", { class: "bande" }, ...l.map(([v, c]) => el("i", { style: `flex:${v};background:${c}` }))), legende)
};

/* Sur petit écran, les libellés longs sont abrégés pour tenir à gauche des barres */
const COURTS = { "Bâtiment et travaux publics": "Bâtiment", "Électrique et électronique": "Électrique", "Céréales et grandes cultures": "Céréales, cultures", "Fruits, légumes et plantes": "Fruits et légumes",
  "Culture et élevage associés": "Culture et élevage", "Location : sport et loisirs": "Location : sport" };
const barresAdaptees = (h, o) => barres(h, h.clientWidth < 480 ? { ...o, lignes: o.lignes.map(l => ({ ...l, nom: COURTS[l.nom] || l.nom })) } : o);

const ETAPES = (() => {
  const D = window.DONNEES, C = window.COMPLEMENT, T = TEINTE, S = D.dechets.serie, a = S[0], z = S.at(-1), B = C.batiment, V = C.voisins, moi = V[0];
  const F = Object.fromEntries(D.economie.filieres.map(f => [f.id, f])), rep = F.reparation, nc = D.communes.length;
  const compter = l => Object.entries(l.reduce((o, k) => ({ ...o, [k]: (o[k] || 0) + 1 }), {})).sort((x, y) => y[1] - x[1]);
  const voisins = (cle, unite, decimales, plus) => h => barresAdaptees(h, { unite, decimales, couleur: T.rouge, lignes: [...V].sort((x, y) => y[cle] - x[cle]).map(v => ({ nom: v.nom, valeur: v[cle], fort: v === moi, detail: [{ valeur: nb(v[cle], decimales), nom: unite }, ...(plus ? plus(v) : [])] })) });
  const rang = k => { const r = 1 + V.filter(v => v[k] > moi[k]).length; return r === 1 ? "1er" : r + "e"; };
  const parCommune = o => c => o[c.code] || 0;
  const lieu = l => [l.nom, [l.adresse, l.ville].filter(Boolean).join(", "), l.gestes.map(g => D.libelles.gestes[g].nom).join(", "), l.objets.join(", ")];
  const POPULATION = [["insee", "Habitants à l'année"], ["dgf", "Avec résidences secondaires"]];

  // Étape 1
  const agri = F.agriculture.etablissements, [g1, g2] = C.agriculture, communesBio = Object.values(C.bio.communes).filter(Boolean).length;
  // Étape 2
  const logt = C.logements.at(-1), friches = C.friches.sans_projet + C.friches.avec_projet, pic = B.serie.reduce((m, s, i) => s.neuf_m2 > B.serie[m].neuf_m2 ? i : m, 0);
  // Étape 3
  const nPret = C.pret.bibliotheques + C.pret.boites, partage = D.lieux.filter(l => l.gestes.includes("emprunter") || l.gestes.includes("louer"));
  const sansPret = nc - new Set(D.lieux.filter(l => l.gestes.includes("emprunter")).map(l => l.commune)).size;
  // Étape 4
  const aReparer = D.lieux.filter(l => l.gestes.includes("reparer")), eviter = D.lieux.filter(l => l.famille !== "trier"), villes = compter(eviter.map(l => l.ville));
  const servies = new Set(eviter.map(l => l.commune)).size, loin = D.communes.filter(c => !c.recyclerie.ncpa), maxi = D.communes.reduce((m, c) => c.recyclerie.km > m.recyclerie.km ? c : m);
  // Étape 5
  const emploi = Object.entries(C.emploi.communes).sort((x, y) => y[1] - x[1]), totalE = emploi.reduce((s, e) => s + e[1], 0), nomC = code => D.communes.find(c => c.code === code).nom;
  const top3 = emploi.slice(0, 3), partTop = top3.reduce((s, e) => s + e[1], 0) / totalE * 100;
  const echanges = { "Carrières": "Accueil de déblais inertes en remblai", "Ciment": "Combustibles et matières de substitution", "Briques et céramiques": "Argiles, chaleur perdue", "Fonderie": "Métaux, sables usagés", "Béton et granulats": "Gravats triés et concassés", "Élevage": "Fumier et lisier", "Déchèteries": "Bois, métaux, gravats, déchets verts" };
  // Étape 6
  const total = s => s.matiere + s.organique + s.energie + s.stockage + s.autre, valo = s => (s.matiere + s.organique) / total(s) * 100;
  const flux = D.dechets.flux.map(f => ({ nom: f.nom === "DEEE" ? "Appareils électriques" : f.nom, avant: f[a.annee], apres: f[z.annee], plus: f[z.annee] - f[a.annee] })).filter(f => f.plus >= 100).sort((x, y) => y.plus - x.plus);
  const hausse = z.decheterie_t - a.decheterie_t, cent = v => nb(Math.round(v / 100) * 100), refus = D.dechets.refus.at(-1);
  const parts = [{ cle: "matiere", nom: "Recyclage", couleur: T.bleu }, { cle: "organique", nom: "Compostage", couleur: "#5C8A2E" }, { cle: "energie", nom: "Incinération avec énergie", couleur: "#7A5195" }, { cle: "stockage", nom: "Stockage", couleur: T.rouge }];

  return [
    { id: "produire", nom: "Produire", cle: `${nb(C.bio.operateurs)} opérateurs bio`, savoir: "partiel", q: "Que produit-on ici, et comment ?",
      r: `Le territoire compte ${nb(agri)} établissements agricoles et de pêche. ${nb(C.bio.operateurs)} opérateurs sont engagés en bio, dont ${nb(C.bio.vente_directe)} vendent aux particuliers.`,
      mini: () => mini.lignes([["Agriculture et pêche", agri, T.moyen], ["Opérateurs bio", C.bio.operateurs, T.fonce], ["dont vente aux particuliers", C.bio.vente_directe, T.fonce]]),
      reponse: `Surtout de l'élevage, bovin et équin. Le bio reste minoritaire, mais il est plus présent que chez les voisins.`,
      preuve: { titre: "Davantage de producteurs bio que chez les voisins", unite: "Producteurs bio pour 100 établissements agricoles et de pêche",
        dessin: voisins("part_bio", "pour 100 établissements", 1, v => [{ valeur: nb(v.bio), nom: "producteurs bio" }, { valeur: nb(v.agricoles), nom: "établissements agricoles" }]) },
      blocs: [
        { titre: "Une agriculture tournée vers l'élevage", unite: "Établissements par activité principale",
          textes: [`Les élevages de bovins et de chevaux réunissent ${pct((g1.n + g2.n) / agri * 100)} des établissements. Les fruits, légumes et plantes en représentent ${pct(C.agriculture.find(x => /^Fruits/.test(x.nom)).n / agri * 100)}.`],
          dessin: h => barresAdaptees(h, { unite: "établissements", couleur: T.moyen, lignes: C.agriculture.map(x => ({ nom: x.nom, valeur: x.n })) }) },
        { titre: `Le bio est présent dans ${communesBio} communes`, unite: "Opérateurs bio par commune",
          textes: [`${nb(C.bio.producteurs)} des ${nb(C.bio.operateurs)} opérateurs sont des producteurs. Les autres transforment ou vendent.`, `${nb(C.bio.vente_directe)} opérateurs déclarent vendre directement aux particuliers.`],
          carte: { valeur: parCommune(C.bio.communes), bornes: [0, 1, 2, 3], unite: "opérateurs" } }],
      attention: ["Le bio ne dit pas tout", "Le label renseigne sur les pratiques, pas sur le lieu où les produits sont consommés. Nous n'avons trouvé aucune base ouverte qui recense les producteurs non bio en vente directe."],
      implique: [["Les circuits courts", "Recenser les producteurs en vente directe, bio ou non, avec la chambre d'agriculture."],
        ["Les débouchés locaux", `Rapprocher les producteurs des ${nb(F.restauration.etablissements)} établissements de restauration et des cantines.`],
        ["Les matières agricoles", "Étudier avec les éleveurs et les haras l'usage local du fumier : compostage, épandage, méthanisation."]],
      sources: ["Opérateurs bio : Agence Bio, certificats en cours à la date de collecte. Un opérateur présent dans deux communes est compté dans chacune sur la carte.", "Établissements : INSEE, SIRENE, activité principale déclarée. Une partie correspond à de très petites activités.", "Comparaison : même fichier SIRENE et même annuaire bio pour tous les territoires."] },

    { id: "construire", nom: "Construire", cle: `${pct(B.ncpa.part)} dans l'existant`, savoir: "partiel", q: "Construit-on à partir de l'existant ?",
      r: `Rarement : ${pct(B.ncpa.part)} des surfaces de logement autorisées depuis ${B.debut} viennent d'un bâtiment transformé, contre ${pct(B.calvados.part)} dans le Calvados.`,
      mini: () => mini.bande([[B.ncpa.transforme_m2, T.fonce], [B.ncpa.neuf_m2, T.pale]], "Surface transformée, surface neuve"),
      reponse: `Rarement. Entre ${B.debut} et ${B.fin}, ${pct(B.ncpa.part)} des surfaces de logement autorisées viennent d'un bâtiment transformé. Le reste est neuf.`,
      preuve: { titre: "La transformation reste rare, comme sur la côte voisine", unite: `Part des surfaces de logement issues d'un bâtiment transformé, ${B.debut}-${B.fin}, en %`,
        dessin: h => barresAdaptees(h, { unite: "%", decimales: 1, couleur: T.rouge, lignes: [...V].sort((x, y) => y.transforme - x.transforme).map(v => ({ nom: v.nom, valeur: v.transforme, fort: v === moi })), reperes: [{ nom: "Calvados", valeur: B.calvados.part }] }) },
      blocs: [
        { titre: "Le neuf domine chaque année", unite: "Surfaces de logement autorisées, en m²", legende: [["Construction neuve", T.bleu], ["Bâtiment transformé", T.rouge]],
          textes: [`Le neuf a culminé en ${B.annees[pic]}, avec ${cent(B.serie[pic].neuf_m2)} m² autorisés. Il est redescendu à ${cent(B.serie.at(-1).neuf_m2)} m² en ${B.fin}.`, `Les surfaces transformées n'ont jamais dépassé ${cent(Math.max(...B.serie.map(s => s.transforme_m2)))} m² par an.`],
          dessin: h => courbes(h, { annees: B.annees, unite: "m²", hauteur: 260, series: [{ nom: "Construction neuve", couleur: T.bleu, valeurs: B.serie.map(s => s.neuf_m2) }, { nom: "Bâtiment transformé", couleur: T.rouge, valeurs: B.serie.map(s => s.transforme_m2) }] }) },
        { titre: "Peu de logements vacants à reconquérir", unite: `Part des logements vacants en ${logt.annee}, en %`,
          textes: [`Le territoire compte ${nb(logt.vacants)} logements vacants, soit ${pct(logt.vacants / logt.total * 100, 1)} du parc. Les résidences secondaires en représentent ${pct(logt.secondaires / logt.total * 100)}.`, `S'y ajoutent ${friches} friches recensées et non reconverties, dont ${C.friches.avec_projet} avec un projet.`],
          dessin: voisins("part_vacants", "% des logements", 1, v => [{ valeur: nb(v.vacants), nom: "logements vacants" }]) }],
      attention: ["Les rénovations ne sont pas comptées", "Ces chiffres couvrent les permis qui créent au moins un logement. Rénover une maison sans en créer un nouveau n'y apparaît pas, alors que c'est aussi une façon de construire avec l'existant."],
      implique: [["Le foncier", "Vérifier la liste des friches sur le terrain, puis examiner leur reconversion avant d'ouvrir de nouveaux terrains."],
        ["Les matériaux", `Organiser le réemploi avec les ${nb(F.btp.etablissements)} établissements du bâtiment, par exemple autour d'un lieu de stockage commun.`],
        ["Les bâtiments publics", "Prévoir une clause de réemploi ou de matériaux recyclés dans les prochains marchés."]],
      sources: ["Permis : ministère de la Transition écologique, Sitadel, autorisations non annulées. Une autorisation ne vaut pas chantier réalisé.", "Logements : INSEE, recensement de la population.", "Friches : Cerema, Cartofriches. Le recensement est déclaratif et compte surtout de l'habitat."] },

    { id: "partager", nom: "Partager", cle: `${nb(nPret)} lieux de prêt`, savoir: "partiel", q: "Peut-on utiliser sans acheter ?",
      r: `${nb(nPret)} lieux de prêt sont recensés, tous des bibliothèques ou des boîtes à lire. ${nb(F.location.etablissements)} établissements louent des biens, hors véhicules.`,
      mini: () => mini.lignes([["Prêt de livres", nPret, T.moyen], ["Prêt d'autres objets", 0, T.fonce], ["Location de biens", F.location.etablissements, T.fonce]]),
      reponse: "Des livres, oui. Pour le reste, aucun lieu de prêt n'est recensé : il faut louer, et l'offre est limitée.",
      preuve: { titre: "On emprunte des livres, pas des outils", unite: "Lieux de prêt et établissements de location recensés",
        dessin: h => barresAdaptees(h, { unite: "", couleur: T.rouge, lignes: [["Prêt : bibliothèques", C.pret.bibliotheques, true], ["Prêt : boîtes à lire", C.pret.boites, true], ["Prêt : autres objets", 0, true], ...C.location.map(x => ["Location : " + x.nom.toLowerCase(), x.n, false])].map(([nom, valeur, fort]) => ({ nom: nom.replace("matériel professionnel", "matériel pro").replace("voitures et utilitaires", "véhicules").replace("autres biens personnels", "autres biens"), valeur, fort })) }) },
      blocs: [
        { titre: "Peu de loueurs au regard de l'accueil touristique", unite: "Établissements de location pour 10 000 habitants, hors véhicules", choix: [...POPULATION].reverse(),
          textes: [`En comptant les résidences secondaires, l'offre de location est la plus faible des ${V.length} territoires comparés. Par habitant à l'année, NCPA est ${rang("location_insee")} sur ${V.length}.`, "Les effectifs sont petits : quelques ouvertures suffiraient à changer ce classement."],
          dessin: (h, k) => voisins("location_" + k, "pour 10 000 habitants", 1, v => [{ valeur: nb(v.location), nom: "établissements" }])(h) },
        { titre: `${sansPret} communes sans lieu de prêt`, legende: [["Emprunter", T.rouge], ["Louer", T.ambre]],
          textes: [`Les lieux de prêt recensés se répartissent entre ${nc - sansPret} communes sur ${nc}.`, "Selon la base de l'ADEME, NCPA propose déjà une location de vélos à Dives-sur-Mer."],
          carte: { points: partage.map(l => ({ ...l, couleur: l.gestes.includes("emprunter") ? T.rouge : T.ambre })), fiche: lieu } }],
      attention: ["Un potentiel propre au territoire", `${pct(logt.secondaires / logt.total * 100)} des logements sont des résidences secondaires. Leurs occupants ont besoin d'équipements pour quelques semaines par an, une situation où emprunter ou louer peut remplacer l'achat.`],
      implique: [["Les objets du quotidien", "Tester une bibliothèque d'objets dans une médiathèque volontaire : outils, jeux, petit électroménager."],
        ["Les vacanciers", "Étudier une offre de location pour le séjour : vélos, matériel de plage, puériculture."],
        ["Les communes", "Mettre en commun le matériel peu utilisé, comme les barnums, les tables ou les broyeurs."]],
      sources: ["Prêt : ADEME, base des acteurs de l'économie circulaire. Les prêts organisés par des associations ou des mairies n'y figurent pas toujours.", "Location : INSEE, SIRENE, activité principale déclarée. Un magasin de sport qui loue des vélos n'est donc pas compté.", "La comparaison exclut les loueurs de véhicules. Louer un bien n'est qu'une approche partielle de l'économie de la fonctionnalité, qui consiste à vendre un usage."] },

    { id: "faire-durer", nom: "Faire durer", cle: `${nb(rep.etablissements)} réparateurs`, savoir: "partiel", q: "Peut-on faire durer ses objets ?",
      r: `${nb(rep.etablissements)} établissements réparent des biens et ${C.recycleries} recycleries leur donnent une seconde vie. L'offre existe, mais elle est peu visible.`,
      mini: () => mini.lignes([["Réparation", rep.etablissements, T.fonce], ["Commerce d'occasion", F.occasion.etablissements, T.moyen], ["Recycleries", C.recycleries, T.moyen]]),
      reponse: `Oui, mais l'offre tient à de très petites entreprises : ${nb(rep.etablissements)} réparateurs, dont ${rep.employeurs} seulement emploient des salariés.`,
      vitrine: { titre: `${eviter.length} lieux pour réparer, donner, emprunter ou acheter d'occasion`, lieux: eviter,
        categories: [
          { id: "recyclerie", nom: "Recycleries", sous: "Donner et acheter d'occasion au même endroit", couleur: "#12876F", test: l => l.recyclerie },
          { id: "reparer", nom: "Faire réparer", sous: "Appareils, vélos, meubles, vêtements", couleur: T.rouge, test: l => l.gestes.includes("reparer") },
          { id: "livres", nom: "Emprunter un livre", sous: "Bibliothèques et boîtes à lire", couleur: "#2560A8", test: l => l.gestes.includes("emprunter") },
          { id: "occasion", nom: "Donner ou acheter d'occasion", sous: "Vêtements, meubles, lunettes", couleur: "#C97A0A", test: l => l.gestes.includes("acheter") || l.gestes.includes("donner") && !l.gestes.includes("emprunter") },
          { id: "louer", nom: "Louer", sous: "Vélos et matériel de sport", couleur: "#3A4446", test: l => l.gestes.includes("louer") }],
        constats: [`${villes[0][0]} et ${villes[1][0]} réunissent ${pct((villes[0][1] + villes[1][1]) / eviter.length * 100)} des lieux. ${nc - servies} communes sur ${nc} n'en ont aucun.`,
          `Pour ${loin.length} communes, la recyclerie la plus proche est hors du territoire. ${maxi.nom} est la plus éloignée, à ${nb(maxi.recyclerie.km)} km à vol d'oiseau.`] },
      preuve: { titre: "Une offre proche de celle des voisins", unite: "Réparateurs de biens pour 10 000 habitants, hors automobile", choix: POPULATION,
        dessin: (h, k) => voisins(k, "pour 10 000 habitants", 1, v => [{ valeur: nb(v.reparateurs), nom: "réparateurs" }])(h),
        note: `NCPA est ${rang("insee")} sur ${V.length} par habitant à l'année, et ${rang("dgf")} en comptant les résidences secondaires (population DGF).` },
      blocs: [
        { titre: "Que peut-on faire réparer ?", unite: "Lieux par type d'objet, un lieu pouvant en accepter plusieurs",
          textes: [`La base publique de l'ADEME détaille les objets acceptés par ${aReparer.length} lieux.`, `Le répertoire des entreprises est moins précis : ${C.autres_biens} réparateurs sur ${nb(rep.etablissements)} y sont classés en « autres biens », sans distinguer la retouche du vélo.`],
          dessin: h => barresAdaptees(h, { unite: "lieux", couleur: T.moyen, lignes: compter(aReparer.flatMap(l => l.objets)).map(([nom, valeur]) => ({ nom, valeur })) }) }],
      attention: ["Une partie de l'offre reste invisible", `La base nationale destinée au public recense ${aReparer.length} lieux où réparer, alors que le répertoire des entreprises compte ${nb(rep.etablissements)} réparateurs. Un habitant qui cherche en ligne ne voit donc pas toute l'offre.`],
      implique: [["Rendre visible", "Vérifier la liste des réparateurs avec eux, puis compléter la base nationale et la carte."],
        ["Rapprocher", "Tester une offre itinérante, par exemple un atelier de réparation, dans les communes éloignées."],
        ["Consolider", "Suivre l'activité des recycleries : tonnages remis en circulation, emplois, ventes."]],
      sources: ["Réparateurs : INSEE, SIRENE, division 95 de la NAF, selon l'activité principale déclarée. Un commerce qui répare en plus de vendre n'y figure pas.", "Comparaison : même fichier SIRENE pour tous. Les effectifs sont faibles, et quelques entreprises suffisent à changer le classement.", "Lieux de la carte : ADEME, base des acteurs de l'économie circulaire. Elle ne correspond pas exactement au répertoire des entreprises.", "Distances à vol d'oiseau depuis la mairie. Le trajet réel est plus long."] },

    { id: "cooperer", nom: "Coopérer", cle: "À explorer", savoir: "construire", q: "Les entreprises partagent-elles leurs ressources ?",
      r: `Aucune source ne le mesure. Les données disponibles indiquent seulement où commencer à chercher, parmi ${nb(D.economie.employeurs_total)} établissements employeurs.`,
      mini: () => el("div", { class: "mini" }, el("div", { class: "vide" }, "Une enquête permettrait de connaître les flux, les besoins et le matériel à partager.")),
      reponse: "On ne le sait pas encore. Les données disponibles indiquent seulement où commencer à chercher.",
      preuve: { titre: `${top3.map(e => nomC(e[0])).join(", ").replace(/, ([^,]*)$/, " et $1")} réunissent ${pct(partTop)} de l'emploi privé`, unite: `Salariés du privé par commune, ${C.emploi.annee}`,
        carte: { valeur: parCommune(C.emploi.communes), bornes: [0, 10, 50, 200, 1000], unite: "salariés" }, note: "Une démarche entre entreprises voisines a plus de chances d'aboutir là où elles sont nombreuses." },
      blocs: [
        { titre: "L'industrie, premier employeur des filières suivies", unite: `Salariés du privé par filière, ${C.emploi.annee}`,
          textes: [`L'industrie emploie ${nb(F.industrie.salaries.at(-1))} salariés. La restauration et le bâtiment suivent : l'une produit notamment des biodéchets, l'autre des gravats et du bois.`],
          dessin: h => barresAdaptees(h, { unite: "salariés", couleur: T.moyen, lignes: D.economie.filieres.filter(f => f.salaries && f.salaries.at(-1) >= 100).map(f => ({ nom: f.nom, valeur: f.salaries.at(-1) })).sort((x, y) => y.valeur - x.valeur) }) },
        { titre: "Des sites qui manient de gros volumes de matière", textes: [`Le registre national compte ${C.installations.total} installations classées en exploitation avec titre sur le territoire.`, "Les échanges indiqués sont des hypothèses, à vérifier avec chaque site."],
          dessin: h => h.replaceChildren(el("div", { class: "echanges" }, tableau(["Activité", "Sites", "Échanges à explorer"], Object.entries(C.installations.types).map(([k, n]) => [k, nb(n), echanges[k] || "À préciser"])))) }],
      attention: ["Un manque de données, pas un manque d'échanges", "Des entreprises partagent sans doute déjà du matériel, des palettes ou des matières. Aucune base ne le recense : seule une enquête peut le montrer."],
      implique: [["Interroger", "Poser cinq questions lors des rencontres avec les professionnels : déchets, surplus, besoins, matériel partageable, freins."],
        ["Cartographier", "Relier les entreprises aux zones d'activités, pour repérer des besoins communs."],
        ["Tester", "Réunir les entreprises d'une zone autour d'un besoin concret, comme les cartons, les palettes ou les biodéchets."]],
      sources: ["Emploi : URSSAF, secteur privé, hors régime agricole et indépendants.", "Sites : Géorisques, installations soumises à autorisation ou à enregistrement. Un site peut avoir plusieurs activités : seule la principale est retenue."] },

    { id: "recycler", nom: "Recycler", cle: `${pct(valo(z))} recyclés ou compostés`, savoir: "mesure", q: "Que fait-on de ce qui reste ?",
      r: `${pct(valo(z))} des déchets ménagers sont recyclés ou compostés en ${z.annee}, contre ${pct(valo(a))} en ${a.annee}. C'est la dernière étape, quand les précédentes n'ont pas suffi.`,
      mini: () => mini.lignes([["Recyclés ou compostés en " + a.annee, valo(a), T.pale, pct(valo(a))], ["Recyclés ou compostés en " + z.annee, valo(z), T.fonce, pct(valo(z))]], 100),
      reponse: `${pct(valo(z))} des déchets ménagers sont recyclés ou compostés, contre ${pct(valo(a))} en ${a.annee}. Mais les quantités ont augmenté de ${pct((z.dma_t / a.dma_t - 1) * 100)} dans le même temps.`,
      preuve: { titre: "Le recyclage progresse lentement", unite: "Part des tonnages selon le premier traitement, en %", legende: parts.map(p => [p.nom, p.couleur]), dessin: h => empile(h, { donnees: S, parts, hauteur: 300 }), note: "Le stockage comprend les déchets inertes, comme les gravats." },
      blocs: [
        { titre: "Les gravats tirent la hausse en déchèterie", unite: `Tonnes supplémentaires en déchèterie, ${a.annee}-${z.annee}`,
          textes: [`Les déchèteries reçoivent ${cent(hausse)} tonnes de plus qu'en ${a.annee}. Les gravats en représentent ${pct(flux[0].plus / hausse * 100)}.`, `Les ordures résiduelles, elles, ont reculé de ${cent(a.omr_t - z.omr_t)} tonnes.`],
          dessin: h => barresAdaptees(h, { unite: "t", couleur: T.rouge, lignes: flux.map((f, i) => ({ nom: f.nom, valeur: f.plus, fort: i === 0, detail: [{ valeur: `${nb(f.avant)} t`, nom: `en ${a.annee}` }, { valeur: `${nb(f.apres)} t`, nom: `en ${z.annee}` }] })) }) },
        { titre: "Un écart qui dépend de la population retenue", unite: `Déchets ménagers et assimilés en ${D.dechets.annee_comparaison}, en kg par habitant`, choix: [...POPULATION].reverse(),
          textes: ["Par habitant à l'année, le territoire dépasse nettement la moyenne normande. En comptant les résidences secondaires, l'écart se réduit."],
          dessin: (h, k) => barresAdaptees(h, { unite: "kg", couleur: T.rouge, lignes: [...D.dechets.comparaison].sort((x, y) => y[k] - x[k]).map(c => ({ nom: c.nom, valeur: c[k], fort: c === D.dechets.comparaison[0] })), reperes: [{ nom: "Normandie", valeur: D.normandie["kg_" + k] }] }) }],
      attention: ["Une partie de la hausse est peut-être un report", `La collecte des végétaux, biodéchets et encombrants a perdu ${cent(C.report_t)} tonnes depuis ${a.annee}. Une part a pu être apportée en déchèterie. Même si c'était le cas de tout ce tonnage, la hausse y resterait de ${cent(hausse - C.report_t)} tonnes.`],
      implique: [["Les chantiers", "Développer le tri et le réemploi des matériaux avant l'arrivée en déchèterie, en lien avec l'étape « Construire »."],
        ["Les déchets verts", "Vérifier l'effet du report, puis développer le broyage et le paillage sur place."],
        ["La qualité du tri", `Réduire les refus, qui atteignent ${pct(refus.taux)} des entrées en centre de tri en ${refus.annee}.`]],
      sources: [`Tonnages : ADEME, SINOE, ${a.annee}-${z.annee}. Les données de ${z.annee} peuvent encore être révisées.`, `Moyenne normande : ${D.normandie.source}, ${D.normandie.annee}. Il reste à confirmer que les gravats y sont comptés de la même façon.`, "Les résidences secondaires sont comptées avec la population DGF, qui ajoute notamment un habitant par résidence. C'est une convention, pas une mesure de la fréquentation."] }
  ];
})();
