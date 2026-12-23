/* Contenu des six thèmes et du bilan. Les chiffres viennent de donnees.js et complement.js ; les constats des titres sont vérifiés par controler.py. */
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
  "Culture et élevage associés": "Culture et élevage", "Confitures et conserves": "Confitures", "Farine et légumes secs": "Farine, légumes secs", "Location : sport et loisirs": "Location : sport" };
const barresAdaptees = (h, o) => barres(h, h.clientWidth < 480 ? { ...o, lignes: o.lignes.map(l => ({ ...l, nom: COURTS[l.nom] || l.nom })) } : o);

/* Chaque piste indique le levier qu'elle actionne, du plus au moins efficace */
const LEVIERS = { eviter: ["Éviter", "Ne pas produire le déchet"], prolonger: ["Prolonger", "Réparer, réemployer, partager"], recycler: ["Recycler", "Donner une autre vie à la matière"] };

const { THEMES, BILAN } = (() => {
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
  const H = C.hebergements, litsRS = logt.secondaires * 5, partRS = logt.secondaires / logt.total * 100;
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

  const themes = [
    { id: "nourrir", nom: "Se nourrir et cultiver", icone: "nourrir", cle: `${nb(C.bio.operateurs)} opérateurs bio`, savoir: "partiel", q: "D'où vient ce qu'on mange, et où vont les restes ?",
      r: `${nb(C.bio.operateurs)} opérateurs sont engagés en bio, dont ${nb(C.bio.vente_directe)} vendent aux particuliers. À l'autre bout, ${cent(v1.decheterie)} tonnes de déchets verts arrivent en déchèterie.`,
      mini: () => mini.lignes([["Agriculture et pêche", agri, T.moyen], ["Opérateurs bio", C.bio.operateurs, T.fonce], ["dont vente aux particuliers", C.bio.vente_directe, T.fonce]]),
      reponse: "Le territoire produit surtout de l'élevage, et le bio y est plus présent que chez les voisins. Une ferme sur quatre vend en circuit court. Les végétaux, eux, finissent d'abord en déchèterie.",
      preuve: { titre: "Davantage de producteurs bio que chez les voisins", unite: "Producteurs bio pour 100 établissements agricoles et de pêche",
        dessin: voisins("part_bio", "pour 100 établissements", 1, v => [{ valeur: nb(v.bio), nom: "producteurs bio" }, { valeur: nb(v.agricoles), nom: "établissements agricoles" }]) },
      blocs: [
        { titre: "Une agriculture tournée vers l'élevage", unite: "Établissements par activité principale",
          textes: [`Les élevages de bovins et de chevaux réunissent ${pct((g1.n + g2.n) / agri * 100)} des établissements. Les fruits, légumes et plantes en représentent ${pct(C.agriculture.find(x => /^Fruits/.test(x.nom)).n / agri * 100)}.`],
          dessin: h => barresAdaptees(h, { unite: "établissements", couleur: T.moyen, lignes: C.agriculture.map(x => ({ nom: x.nom, valeur: x.n })) }) },
        { titre: `Le bio est présent dans ${communesBio} communes`, unite: "Opérateurs bio par commune",
          textes: [`${nb(C.bio.producteurs)} des ${nb(C.bio.operateurs)} opérateurs sont des producteurs. Les autres transforment ou vendent.`],
          carte: { valeur: parCommune(C.bio.communes), bornes: [0, 1, 2, 3], unite: "opérateurs" } },
        { id: "circuits-courts", titre: "Circuits courts : où acheter au plus près du producteur ?", vers: "Voir la carte des circuits courts",
          chapeau: "Un circuit court compte au plus un intermédiaire entre le producteur et l'acheteur. Cliquez sur un repère pour voir les produits.",
          vitrine: { lieux: Q.lieux, categories: CIRCUITS, note: "Horaires à vérifier avant de se déplacer.",
            constats: [`${fermes.length} fermes vendent directement, dans ${avecFerme} communes sur ${nc}. L'une d'elles a deux points de vente. ${fermes.filter(l => l.bio).length} fermes sont certifiées bio.`,
              `${sansCC} communes n'ont aucun lieu recensé. La carte est incomplète : le recensement agricole comptait ${ra.vente_directe[1]} fermes en vente directe en 2020.`] } },
        { titre: "Une ferme sur quatre vend en circuit court", unite: "Part des exploitations vendant en circuit court en 2020, en %",
          textes: [`${ra.circuits_courts[1]} des ${ra.exploitations[1]} exploitations sont concernées, contre ${Q.normandie_pct}${NBSP}% en Normandie et ${Q.france_pct}${NBSP}% en France.`,
            `Elles étaient ${ra.circuits_courts[0]} en 2010. Dans le même temps, le nombre total d'exploitations a reculé de ${pct(-evolRA("exploitations"))}. La définition s'est un peu élargie entre les deux dates : une partie de la hausse vient de là.`],
          dessin: h => barresAdaptees(h, { unite: "% des exploitations", couleur: T.rouge, lignes: [...RA].sort((x, y) => y.part - x.part).map(x => ({ nom: x.nom, valeur: x.part, fort: x === ra,
            detail: [{ valeur: nb(x.circuits_courts[1]), nom: `exploitations sur ${nb(x.exploitations[1])} en 2020` }, { valeur: nb(x.circuits_courts[0]), nom: `sur ${nb(x.exploitations[0])} en 2010` }] })), reperes: [{ nom: "Normandie", valeur: Q.normandie_pct }] }) },
        { titre: `${produitsCC[0][0]} en tête des ventes à la ferme`, unite: "Fermes de la carte par famille de produits, une ferme pouvant en vendre plusieurs",
          textes: [`${produitsCC[0][1]} des ${fermes.length} fermes de la carte vendent des produits cidricoles. Le lait et le fromage, eux, ne concernent que ${produitsCC.find(p => p[0] === "Lait et fromage")[1]} fermes.`],
          dessin: h => barresAdaptees(h, { unite: "fermes", couleur: T.moyen, lignes: produitsCC.map(([nom, valeur]) => ({ nom, valeur })) }) },
        { titre: "Peu de cantines publient leurs achats", unite: `Cantines du territoire, achats de ${K.annee}`,
          textes: [`Le registre national recense ${K.recensees} cantines. ${K.declarees} ont déclaré leurs achats de ${K.annee}, avec ${K.bio_min} à ${K.bio_max}${NBSP}% de bio.`, "La loi EGalim demande 50 % de produits durables et de qualité, dont 20 % de bio."],
          dessin: h => barresAdaptees(h, { unite: "cantines", couleur: T.moyen, lignes: [["Recensées", K.recensees], ["Achats déclarés", K.declarees], ["Au moins 20 % de bio", K.objectif_bio]].map(([nom, valeur]) => ({ nom, valeur })) }) },
        { titre: "Les végétaux ont changé de circuit", unite: "Tonnes par an", legende: [["Déchets verts en déchèterie", "#5C8A2E"], ["Végétaux et biodéchets collectés à domicile", T.ambre]],
          textes: [`La collecte à domicile est passée de ${cent(v0.domicile)} à ${cent(v1.domicile)} tonnes depuis ${v0.annee}, tandis que les apports en déchèterie gagnaient ${cent(v1.decheterie - v0.decheterie)} tonnes.`, `Les deux réunis ont reculé de ${pct(-x100(v0.decheterie + v0.domicile, v1.decheterie + v1.domicile))}.`],
          dessin: h => courbes(h, { annees: veg.map(x => x.annee), unite: "t", hauteur: 260, series: [{ nom: "Déchets verts en déchèterie", couleur: "#5C8A2E", valeurs: veg.map(x => x.decheterie) }, { nom: "Collecte à domicile", couleur: T.ambre, valeurs: veg.map(x => x.domicile) }] }) }],
      attention: ["Le bio ne dit pas tout", "Le label renseigne sur les pratiques, pas sur le lieu où les produits sont consommés. De même, un circuit court n'est pas toujours local : la vente à distance en fait partie. Et un artisan installé ici peut acheter ses ingrédients ailleurs."],
      implique: [["eviter", "Les cantines", "Peser les restes pendant une semaine dans une cantine volontaire, proposer « petite faim » ou « grande faim », puis peser à nouveau.", ["Objectif 2030 : des repas surtout issus de producteurs du territoire.", "pcaet"]],
        ["eviter", "Les végétaux", "Laisser l'herbe coupée sur place et prêter un broyeur, chez les habitants comme dans les services des communes.", ["Une heure de broyage à domicile, financée par NCPA, est envisagée.", "pcaet"]],
        ["eviter", "Les débouchés locaux", `Organiser une rencontre entre les producteurs, les cantines et quelques-uns des ${nb(F.restauration.etablissements)} établissements de restauration.`, ["Place de marché en ligne Okolo, lancée en 2022.", "pcaet"]],
        ["eviter", "Les circuits courts", "Compléter la carte avec les producteurs et la Chambre d'agriculture, puis tester un casier fermier en libre-service dans une commune sans point de vente."],
        ["recycler", "Les coquillages", "Tester une collecte de coquilles en déchèterie après les fêtes. Une usine les transforme déjà près de Bayeux."],
        ["recycler", "Le fumier", "Étudier avec les éleveurs et les haras son usage local : compostage, épandage, méthanisation."]],
      sources: ["Opérateurs bio : Agence Bio, certificats en cours à la date de collecte. Un opérateur présent dans deux communes est compté dans chacune sur la carte.", "Établissements : INSEE, SIRENE, activité principale déclarée. Une partie correspond à de très petites activités.", "Carte des circuits courts : liste de l'office de tourisme Normandie Pays d'Auge, Agence Bio, guide de Bio en Normandie 2025-2026 et OpenStreetMap, relevés le " + new Date(Q.releve_le + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) + ". Positions : DATAtourisme et Base adresse nationale. Seuls les lieux situés dans les 38 communes et vendant des produits alimentaires sont affichés.", "Exploitations en circuit court : Agreste, recensements agricoles 2010 et 2020, hors vin, sièges situés sur le territoire dans ses limites de 2022 (39 communes).", "Cantines : ministère de l'Agriculture, registre national et résultats de la plateforme « ma cantine ». Une cantine absente du registre n'est pas comptée.", "Végétaux : ADEME, SINOE. Les années sans enquête ne figurent pas sur la courbe."] },

    { id: "batir", nom: "Bâtir et aménager", icone: "batir", cle: `${pct(B.ncpa.part)} dans l'existant`, savoir: "partiel", q: "Construit-on à partir de l'existant ?",
      r: `Rarement : ${pct(B.ncpa.part)} des surfaces de logement autorisées depuis ${B.debut} viennent d'un bâtiment transformé. Les gravats, eux, ont augmenté de ${pct(x100(gravats[a.annee], gravats[z.annee]))} en déchèterie.`,
      mini: () => mini.bande([[B.ncpa.transforme_m2, T.fonce], [B.ncpa.neuf_m2, T.pale]], "Surface transformée, surface neuve"),
      reponse: `Rarement. Entre ${B.debut} et ${B.fin}, ${pct(B.ncpa.part)} des surfaces de logement autorisées viennent d'un bâtiment transformé. Le reste est neuf.`,
      preuve: { titre: "La transformation reste rare, comme sur la côte voisine", unite: `Part des surfaces de logement issues d'un bâtiment transformé, ${B.debut}-${B.fin}, en %`,
        dessin: h => barresAdaptees(h, { unite: "%", decimales: 1, couleur: T.rouge, lignes: [...V].sort((x, y) => y.transforme - x.transforme).map(v => ({ nom: v.nom, valeur: v.transforme, fort: v === moi })), reperes: [{ nom: "Calvados", valeur: B.calvados.part }] }) },
      blocs: [
        { titre: "Toujours plus de gravats en déchèterie", unite: "Déblais et gravats, en tonnes par an",
          textes: [`Les déchèteries ont reçu ${cent(gravats[z.annee])} tonnes de gravats en ${z.annee}, contre ${cent(gravats[a.annee])} en ${a.annee}.`, "Ce chiffre ne couvre qu'une partie des chantiers : les volumes traités par les entreprises elles-mêmes ne sont pas connus."],
          dessin: h => courbes(h, { annees: AD, unite: "t", hauteur: 240, series: [{ nom: "Déblais et gravats", couleur: T.rouge, valeurs: AD.map(x => gravats[x]) }] }) },
        { titre: "Le neuf domine chaque année", unite: "Surfaces de logement autorisées, en m²", legende: [["Construction neuve", T.bleu], ["Bâtiment transformé", T.rouge]],
          textes: [`Le neuf a culminé en ${B.annees[pic]}, avec ${cent(B.serie[pic].neuf_m2)} m² autorisés. Il est redescendu à ${cent(B.serie.at(-1).neuf_m2)} m² en ${B.fin}.`, `Les surfaces transformées n'ont jamais dépassé ${cent(Math.max(...B.serie.map(s => s.transforme_m2)))} m² par an.`],
          dessin: h => courbes(h, { annees: B.annees, unite: "m²", hauteur: 260, series: [{ nom: "Construction neuve", couleur: T.bleu, valeurs: B.serie.map(s => s.neuf_m2) }, { nom: "Bâtiment transformé", couleur: T.rouge, valeurs: B.serie.map(s => s.transforme_m2) }] }) },
        { titre: "Peu de logements vacants à reconquérir", unite: `Part des logements vacants en ${logt.annee}, en %`,
          textes: [`Le territoire compte ${nb(logt.vacants)} logements vacants, soit ${pct(logt.vacants / logt.total * 100, 1)} du parc.`, `S'y ajoutent ${friches} friches recensées et non reconverties, dont ${C.friches.avec_projet} avec un projet.`],
          dessin: voisins("part_vacants", "% des logements", 1, v => [{ valeur: nb(v.vacants), nom: "logements vacants" }]) }],
      attention: ["Les rénovations ne sont pas comptées", "Ces chiffres couvrent les permis qui créent au moins un logement. Rénover une maison sans en créer un nouveau n'y apparaît pas, alors que c'est aussi une façon de construire avec l'existant."],
      implique: [["eviter", "Le foncier", "Vérifier la liste des friches sur le terrain, puis examiner leur reconversion avant d'ouvrir de nouveaux terrains.", ["Dives-sur-Mer veut construire dans les espaces vides et les friches de la ville.", "pcaet"]],
        ["prolonger", "Les surplus de chantier", `Organiser une vente de deux jours avec quelques-uns des ${nb(F.btp.etablissements)} établissements du bâtiment, avant d'envisager un lieu permanent.`, ["Au moins un lieu de réemploi de matériaux visé d'ici 2030 à l'échelle du syndicat.", "syvedac"]],
        ["prolonger", "Les démolitions", "Avant chaque démolition publique, lister ce qui peut resservir : portes, tuiles, sanitaires, bois."],
        ["recycler", "Les gravats", "Trier sur le chantier et demander des granulats recyclés dans le prochain marché de voirie.", ["Partenariat prévu avec les éco-organismes pour mieux valoriser les gravats.", "fdr"]]],
      sources: ["Permis : ministère de la Transition écologique, Sitadel, autorisations non annulées. Une autorisation ne vaut pas chantier réalisé.", "Gravats : ADEME, SINOE, apports en déchèterie. Les années sans enquête ne figurent pas sur la courbe.", "Logements : INSEE, recensement de la population.", "Friches : Cerema, Cartofriches. Le recensement est déclaratif et compte surtout de l'habitat."] },

    { id: "equiper", nom: "S'équiper", icone: "reparer", cle: `${nb(rep.etablissements)} réparateurs`, savoir: "partiel", q: "Peut-on s'équiper sans acheter neuf ?",
      r: `En partie : ${nb(rep.etablissements)} établissements réparent des biens et ${C.recycleries} recycleries leur donnent une seconde vie. Mais on n'emprunte guère que des livres.`,
      mini: () => mini.lignes([["Réparation", rep.etablissements, T.fonce], ["Commerce d'occasion", F.occasion.etablissements, T.moyen], ["Prêt de livres", nPret, T.moyen], ["Prêt d'autres objets", 0, T.moyen]]),
      reponse: `En partie. On peut réparer et acheter d'occasion, auprès de très petites entreprises. Pour emprunter autre chose qu'un livre, aucun lieu n'est recensé.`,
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
        { titre: "On emprunte des livres, pas des outils", unite: "Lieux de prêt et établissements de location recensés",
          textes: [`${nb(nPret)} lieux de prêt sont recensés, tous des bibliothèques ou des boîtes à lire. ${sansPret} communes sur ${nc} n'en ont aucun.`, "Pour le reste, il faut louer, et l'offre est limitée."],
          dessin: h => barresAdaptees(h, { unite: "", couleur: T.rouge, lignes: [["Prêt : bibliothèques", C.pret.bibliotheques, true], ["Prêt : boîtes à lire", C.pret.boites, true], ["Prêt : autres objets", 0, true], ...C.location.map(x => ["Location : " + x.nom.toLowerCase(), x.n, false])].map(([nom, valeur, fort]) => ({ nom: nom.replace("matériel professionnel", "matériel pro").replace("voitures et utilitaires", "véhicules").replace("autres biens personnels", "autres biens"), valeur, fort })) }) },
        { titre: "Ce qu'on jette quand même", unite: `Tonnes en déchèterie en ${z.annee}`,
          textes: [`Encombrants, meubles et appareils représentent ${cent(jApres)} tonnes en déchèterie, contre ${cent(jAvant)} en ${a.annee}.`, "Une partie de ces objets pourrait être réparée ou réemployée. La part n'est pas mesurée."],
          dessin: h => barresAdaptees(h, { unite: "t", couleur: T.moyen, lignes: jetes.map(j => ({ nom: j.nom, valeur: j.apres, detail: [{ valeur: `${nb(j.avant)} t`, nom: `en ${a.annee}` }, { valeur: `${nb(j.apres)} t`, nom: `en ${z.annee}` }] })) }) }],
      attention: ["Une partie de l'offre reste invisible", `La base nationale destinée au public recense ${aReparer.length} lieux où réparer, alors que le répertoire des entreprises compte ${nb(rep.etablissements)} réparateurs. Un habitant qui cherche en ligne ne voit donc pas toute l'offre.`],
      implique: [["eviter", "Les objets du quotidien", "Prêter une dizaine d'objets dans une médiathèque volontaire : perceuse, machine à coudre, jumelles, jeux."],
        ["prolonger", "Les déchèteries", "Repérer ce qui pourrait partir en recyclerie plutôt qu'en benne, puis suivre les tonnages remis en circulation.", ["Zone de réemploi ouverte à Périers-en-Auge en avril 2022.", "pcaet"]],
        ["prolonger", "Les palettes et les planches", "Réserver un coin où chacun peut se servir gratuitement.", ["Des espaces gratuits pour les palettes sont prévus en déchèterie.", "syvedac"]],
        ["prolonger", "Les communes éloignées", "Y faire passer une ressourcerie ou un atelier de réparation, le temps d'une journée.", ["Des ressourceries éphémères sont à expérimenter.", "syvedac"]],
        ["prolonger", "Les réparateurs", "Vérifier la liste avec eux, puis compléter la base nationale et la carte."]],
      sources: ["Réparateurs : INSEE, SIRENE, division 95 de la NAF, selon l'activité principale déclarée. Un commerce qui répare en plus de vendre n'y figure pas.", "Comparaison : même fichier SIRENE pour tous. Les effectifs sont faibles, et quelques entreprises suffisent à changer le classement.", "Lieux de la carte et prêt : ADEME, base des acteurs de l'économie circulaire. Les prêts organisés par des associations ou des mairies n'y figurent pas toujours.", "Tonnages : ADEME, SINOE. La collecte séparée des meubles s'est étendue sur la période : une partie de leur hausse vient d'un meilleur tri.", "Distances à vol d'oiseau depuis la mairie. Le trajet réel est plus long."] },

    { id: "accueillir", nom: "Accueillir", icone: "accueillir", cle: `${pct(partRS)} de résidences secondaires`, savoir: "partiel", q: "Que change l'accueil des vacanciers ?",
      r: `Beaucoup : ${pct(partRS)} des logements sont des résidences secondaires. Le territoire compte ${nb(moi.lits_100 / 100, 1)} lits touristiques par habitant.`,
      mini: () => mini.lignes([["Lits en résidence secondaire", litsRS, T.fonce], ["Lits en camping, hôtel et autres", moi.lits - litsRS, T.moyen], ["Habitants à l'année", z.pop_insee, T.pale]]),
      reponse: `Le territoire compte ${nb(z.pop_insee)} habitants et environ ${cent(moi.lits)} lits touristiques. Équipements, déchets et services doivent suivre ces allers-retours.`,
      preuve: { titre: "Plus de trois lits touristiques par habitant", unite: "Lits touristiques pour 100 habitants, résidences secondaires comprises",
        dessin: voisins("lits_100", "lits pour 100 habitants", 0, v => [{ valeur: nb(v.lits), nom: "lits" }]), note: "Estimation selon les conventions de l'INSEE : 5 lits par résidence secondaire, 3 par emplacement de camping, 2 par chambre d'hôtel." },
      blocs: [
        { titre: "Un accueil surtout en résidence secondaire", unite: `Part des résidences secondaires dans les logements, ${logt.annee}, en %`,
          textes: [`Les résidences secondaires fournissent ${pct(litsRS / moi.lits * 100)} des lits. S'y ajoutent ${H.n_campings} campings et ${H.n_hotels} hôtels.`, "Leurs occupants ont besoin d'équipements pour quelques semaines par an : emprunter ou louer peut remplacer l'achat."],
          carte: { valeur: parCommune(C.residences.communes), bornes: [0, 10, 25, 40, 60], unite: "%" } },
        { titre: "Peu de loueurs au regard de l'accueil touristique", unite: "Établissements de location pour 10 000 habitants, hors véhicules", choix: [...POPULATION].reverse(),
          textes: [`En comptant les résidences secondaires, l'offre de location est la plus faible des ${V.length} territoires comparés. Par habitant à l'année, NCPA est ${rang("location_insee")} sur ${V.length}.`, "Les effectifs sont petits : quelques ouvertures suffiraient à changer ce classement."],
          dessin: (h, k) => voisins("location_" + k, "pour 10 000 habitants", 1, v => [{ valeur: nb(v.location), nom: "établissements" }])(h) },
        { titre: "Des déchets à rapporter à la bonne population", unite: `Déchets ménagers et assimilés en ${D.dechets.annee_comparaison}, en kg par habitant`, choix: [...POPULATION].reverse(),
          textes: ["Par habitant à l'année, le territoire dépasse nettement la moyenne normande. En comptant les résidences secondaires, l'écart se réduit."],
          dessin: (h, k) => barresAdaptees(h, { unite: "kg", couleur: T.rouge, lignes: [...D.dechets.comparaison].sort((x, y) => y[k] - x[k]).map(c => ({ nom: c.nom, valeur: c[k], fort: c === D.dechets.comparaison[0] })), reperes: [{ nom: "Normandie", valeur: D.normandie["kg_" + k] }] }) }],
      attention: ["Une capacité n'est pas une fréquentation", `Ces chiffres disent combien de personnes le territoire peut loger, pas combien viennent. Les tonnages collectés mois par mois, que NCPA détient, montreraient l'effet réel de la saison.`],
      implique: [["eviter", "La plage", "Tester une plage sans poubelles, avec des points de tri à chaque sortie."],
        ["eviter", "Les séjours", "Proposer le prêt ou la location de matériel de plage et de puériculture, avec un loueur ou l'office de tourisme."],
        ["eviter", "Les événements", "Prêter gobelets, vaisselle et signalétique réutilisables, en commençant par une fête communale.", ["Kits, formations et charte pour les organisateurs d'événements.", "syvedac"]],
        ["prolonger", "Les départs", "Installer une boîte à dons dans deux ou trois campings volontaires dès l'été prochain.", ["Des points de tri sont prévus pour les vacanciers qui partent avant la collecte.", "fdr"]],
        ["recycler", "Les hébergeurs", `Accompagner le tri et viser un label. Aucun hébergement du territoire ne porte l'Écolabel européen, ${C.ecolabel.calvados === 1 ? "un seul" : C.ecolabel.calvados} dans le Calvados.`, ["Un maître composteur accompagne campings et restaurants.", "compost"]]],
      sources: [`Hébergements : INSEE, capacités touristiques ${H.annee}. Les meublés de tourisme loués entre particuliers n'y sont pas comptés à part.`, "Résidences secondaires : INSEE, recensement de la population, logements occasionnels compris.", "Location : INSEE, SIRENE, activité principale déclarée. Un magasin de sport qui loue des vélos n'est donc pas compté.", "Écolabel : ADEME, liste des hébergements touristiques certifiés.", `Moyenne normande : ${D.normandie.source}, ${D.normandie.annee}. Il reste à confirmer que les gravats y sont comptés de la même façon.`, "Population DGF : elle ajoute notamment un habitant par résidence secondaire. C'est une convention, pas une mesure de la fréquentation."] },

    { id: "entreprendre", nom: "Entreprendre", icone: "entreprendre", cle: `${cent(utilise(cz))} t de déchets utilisés`, savoir: "partiel", q: "Les entreprises font-elles circuler leurs ressources ?",
      r: `Un cas est bien connu : la cimenterie de Ranville a utilisé ${cent(utilise(cz))} tonnes de déchets en ${cz.annee}. Pour les autres entreprises, il faudrait enquêter.`,
      mini: () => mini.lignes([["Utilisés par la cimenterie", utilise(cz), T.fonce, `${cent(utilise(cz))} t`], ["Collectés par le service public", z.dma_t, T.moyen, `${cent(z.dma_t)} t`]]),
      reponse: "Au moins une, à grande échelle : la cimenterie de Ranville remplace une partie de ses matières et de ses combustibles par des déchets. Ailleurs, on ne le sait pas encore.",
      preuve: { titre: "La cimenterie utilise plus de déchets que NCPA n'en collecte", unite: "Déchets utilisés par la cimenterie de Ranville, en tonnes par an", legende: [["À la place de matières premières", T.bleu], ["Comme combustible", T.ambre]],
        dessin: h => courbes(h, { annees: cim.map(s => s.annee), unite: "t", hauteur: 280, series: [{ nom: "Matière", couleur: T.bleu, valeurs: cim.map(s => s.matiere) }, { nom: "Combustible", couleur: T.ambre, valeurs: cim.map(s => s.energie) }] }),
        note: `En ${cz.annee}, ${pct(cz.calvados / (utilise(cz) + cz.elimination) * 100)} de ces déchets venaient du Calvados. Le service public en a collecté ${cent(z.dma_t)} tonnes sur le territoire en ${z.annee}.` },
      blocs: [
        { titre: `Les professionnels déposent deux fois plus qu'en ${AP[0]} en déchèterie`, unite: "Apports à la déchèterie professionnelle de Périers-en-Auge, en tonnes par an",
          textes: [`Les apports sont passés de ${cent(p0)} à ${cent(p1)} tonnes entre ${AP[0]} et ${AP.at(-1)}.`, "Les données ouvertes ne disent pas quelles activités les produisent. Les cartes d'accès ou la facturation pourraient le préciser."],
          dessin: h => courbes(h, { annees: AP, unite: "t", hauteur: 240, series: [{ nom: "Apports professionnels", couleur: T.rouge, valeurs: AP.map(x => pros[x]) }] }) },
        { titre: `${top3.map(e => nomC(e[0])).join(", ").replace(/, ([^,]*)$/, " et $1")} réunissent ${pct(partTop)} de l'emploi privé`, unite: `Salariés du privé par commune, ${C.emploi.annee}`,
          textes: ["Une démarche entre entreprises voisines a plus de chances d'aboutir là où elles sont nombreuses."],
          carte: { valeur: parCommune(C.emploi.communes), bornes: [0, 10, 50, 200, 1000], unite: "salariés" } },
        { titre: "L'industrie, premier employeur des filières suivies", unite: `Salariés du privé par filière, ${C.emploi.annee}`,
          textes: [`L'industrie emploie ${nb(F.industrie.salaries.at(-1))} salariés. La restauration et le bâtiment suivent : l'une produit notamment des biodéchets, l'autre des gravats et du bois.`],
          dessin: h => barresAdaptees(h, { unite: "salariés", couleur: T.moyen, lignes: D.economie.filieres.filter(f => f.salaries && f.salaries.at(-1) >= 100).map(f => ({ nom: f.nom, valeur: f.salaries.at(-1) })).sort((x, y) => y.valeur - x.valeur) }) },
        { titre: "Des sites qui manient de gros volumes de matière", textes: [`Le registre national compte ${C.installations.total} installations classées en exploitation avec titre sur le territoire.`, "Les échanges indiqués sont des hypothèses, à vérifier avec chaque site."],
          dessin: h => h.replaceChildren(el("div", { class: "echanges" }, tableau(["Activité", "Sites", "Échanges à explorer"], Object.entries(C.installations.types).map(([k, n]) => [k, nb(n), echanges[k] || "À préciser"])))) }],
      attention: ["Utiliser un déchet n'est pas toujours vertueux", "Brûler un déchet évite un combustible fossile, mais la matière est perdue. Et ces flux viennent surtout d'autres départements : ils ne disent rien des échanges entre entreprises d'ici."],
      implique: [["eviter", "Interroger", "Poser cinq questions à chaque rencontre : déchets, surplus, besoins, matériel partageable, freins.", ["25 professionnels à rencontrer chaque année.", "fdr"]],
        ["prolonger", "Partager", "Réunir cinq à dix entreprises d'une même zone autour d'un seul besoin, comme une collecte commune de cartons ou de palettes.", ["Démarche prévue sur la zone d'activités de Dives-sur-Mer, avec une enquête auprès des entreprises.", "pcaet"]],
        ["prolonger", "Vendre les surplus", "Ouvrir une vente éphémère dans un local prêté par une entreprise, avec la ressourcerie."],
        ["recycler", "Échanger", "Demander à la cimenterie et à la fonderie quels déchets produits localement elles pourraient utiliser ou céder."]],
      sources: ["Cimenterie : Géorisques, registre des émissions polluantes, déchets traités sur place selon la déclaration annuelle de l'exploitant. Les déchets seulement détruits ne sont pas comptés comme utilisés.", "Apports professionnels : ADEME, SINOE. Ils sont suivis à part depuis 2019.", "Emploi : URSSAF, secteur privé, hors régime agricole et indépendants.", "Sites : Géorisques, installations soumises à autorisation ou à enregistrement. Un site peut avoir plusieurs activités : seule la principale est retenue."] },

    { id: "exemple", nom: "Montrer l'exemple", icone: "exemple", cle: "À explorer", savoir: "construire", q: "La collectivité applique-t-elle ces principes à elle-même ?",
      r: `Les données publiques ne permettent pas de le dire. ${M.avec_mention} marchés de NCPA sur ${M.total} y portent une mention environnementale, mais la déclaration est incomplète.`,
      mini: () => mini.lignes([[`Marchés publiés, ${M.debut}-${M.fin}`, M.total, T.pale], ["avec mention environnementale", M.avec_mention, T.fonce]]),
      reponse: "On ne peut pas encore le dire. Les données publiques sont incomplètes, et l'essentiel de l'information se trouve dans les services de NCPA et des communes.",
      preuve: { titre: `${M.avec_mention} marchés sur ${M.total} déclarés avec une mention environnementale`, unite: `Marchés de NCPA publiés de ${M.debut} à ${M.fin}`,
        dessin: h => barresAdaptees(h, { unite: "marchés", couleur: T.rouge, lignes: M.annees.flatMap(x => [{ nom: `${x.annee} : publiés`, valeur: x.total, fort: false }, { nom: "avec mention", valeur: x.avec_mention, fort: true }]) }),
        note: `Ce chiffre sous-estime la réalité : ${M.bio_sans_mention} marchés portant sur des produits bio sont déclarés sans mention environnementale.` },
      blocs: [
        { titre: "Ce que NCPA achète", unite: `Marchés publiés de ${M.debut} à ${M.fin}, par nature`,
          textes: ["Chaque type d'achat ouvre des possibilités : matériaux de réemploi pour les travaux, reconditionné pour les fournitures, réutilisable pour les services."],
          dessin: h => barresAdaptees(h, { unite: "marchés", couleur: T.moyen, lignes: Object.entries(M.types).map(([nom, valeur]) => ({ nom, valeur })) }) },
        { titre: "Une démarche déjà soutenue par l'ADEME",
          textes: [`${aides.length} aides de l'ADEME ont été accordées à NCPA depuis ${Math.min(...aides.map(x => x[1]))}, pour ${nb(Math.round(aides.reduce((s, x) => s + x[2], 0) / 1000))} 000 €.`, "Le Contrat d'Objectifs Territorial s'appuie sur deux référentiels de l'ADEME, dont celui de l'économie circulaire."],
          dessin: h => h.replaceChildren(el("div", { class: "echanges" }, tableau(["Objet", "Année", "Montant"], aides.map(([o, an, m]) => [o, String(an), `${nb(m)} €`])))) }],
      attention: ["Une obligation récente", "Depuis le 22 août 2026, les nouvelles consultations doivent prendre en compte l'environnement, par une clause et par un critère de choix, sauf exceptions. Les marchés plus anciens n'y étaient pas tenus."],
      implique: [["eviter", "Les achats", "Compléter la déclaration des marchés, puis suivre chaque année la part du réemployé et du recyclé, comme le prévoit la loi AGEC.", ["Toutes les communes doivent être informées de leurs obligations d'achat en réemploi.", "syvedac"]],
        ["prolonger", "Le matériel", "Faire la liste du matériel que les communes peuvent se prêter : barnums, tables, podium, broyeur.", ["L'achat de broyeurs à prêter aux communes est envisagé.", "syvedac"]],
        ["prolonger", "Le mobilier", "Équiper le prochain bureau ou la prochaine salle avec du mobilier de seconde main."],
        ["prolonger", "Le matériel réformé", "Recenser ce qui sort des services, puis le donner ou le vendre en ligne plutôt que le jeter."],
        ["prolonger", "Les bâtiments publics", "Prévoir une clause de réemploi de matériaux dans les prochains travaux."]],
      sources: ["Marchés : données essentielles de la commande publique, fichier consolidé sur data.gouv.fr, acheteurs rattachés à NCPA. Les communes ne sont pas comprises.", "Un marché transmis deux fois, avec la même date et le même montant, est compté une fois. Quelques doublons peuvent subsister.", "Aides : ADEME, bénéficiaire NCPA. Les aides versées à un syndicat ou à une entreprise ne sont pas comptées."] }
  ];

  const bilan = { id: "bilan", nom: "Le bilan", court: "Bilan", icone: "trier", cle: `${pct(valo(z))} recyclés ou compostés`, savoir: "mesure", q: "Au bout du compte, que reste-t-il ?",
    reponse: `${pct(valo(z))} des déchets ménagers sont recyclés ou compostés, contre ${pct(valo(a))} en ${a.annee}. Mais les quantités ont augmenté de ${pct((z.dma_t / a.dma_t - 1) * 100)} dans le même temps.`,
    chiffres: [[`${cent(z.dma_t)} t`, "de déchets ménagers et assimilés", `${cent(a.dma_t)} t en ${a.annee}`], [pct(valo(z)), "recyclés ou compostés", `${pct(valo(a))} en ${a.annee}`],
      [`${nb(z.omr_insee)} kg`, "d'ordures résiduelles par habitant", `${nb(a.omr_insee)} kg en ${a.annee}`], (l => [`${nb(l.at(-1).eur_insee)} €`, `par habitant, coût du service en ${l.at(-1).annee}`, `${nb(l[0].eur_insee)} € en ${l[0].annee}`])(D.dechets.couts)],
    preuve: { titre: "Le recyclage progresse lentement", unite: "Part des tonnages selon le premier traitement, en %", legende: parts.map(p => [p.nom, p.couleur]), dessin: h => empile(h, { donnees: S, parts, hauteur: 300 }), note: "Le stockage comprend les déchets inertes, comme les gravats." },
    blocs: [
      { titre: "Les gravats tirent la hausse en déchèterie", unite: `Tonnes supplémentaires en déchèterie, ${a.annee}-${z.annee}`,
        textes: [`Les déchèteries reçoivent ${cent(hausse)} tonnes de plus qu'en ${a.annee}. Les gravats en représentent ${pct(flux[0].plus / hausse * 100)}.`, `Les ordures résiduelles, elles, ont reculé de ${cent(a.omr_t - z.omr_t)} tonnes.`],
        dessin: h => barresAdaptees(h, { unite: "t", couleur: T.rouge, lignes: flux.map((f, i) => ({ nom: f.nom, valeur: f.plus, fort: i === 0, detail: [{ valeur: `${nb(f.avant)} t`, nom: `en ${a.annee}` }, { valeur: `${nb(f.apres)} t`, nom: `en ${z.annee}` }] })) }) }],
    attention: ["Une partie de la hausse est peut-être un report", `La collecte des végétaux, biodéchets et encombrants a perdu ${cent(C.report_t)} tonnes depuis ${a.annee}. Une part a pu être apportée en déchèterie. Même si c'était le cas de tout ce tonnage, la hausse y resterait de ${cent(hausse - C.report_t)} tonnes.`],
    implique: [["recycler", "La qualité du tri", `Réduire les refus, qui atteignent ${pct(refus.taux)} des entrées en centre de tri en ${refus.annee}.`],
      ["eviter", "Les six thèmes", "Suivre chaque année ce que chaque thème retire du total : c'est là que la quantité se joue, avant la poubelle."]],
    sources: [`Tonnages : ADEME, SINOE, ${a.annee}-${z.annee}. Les données de ${z.annee} peuvent encore être révisées.`, "Coût : ADEME, SINOE, coût aidé par habitant à l'année, dernière année publiée."] };

  return { THEMES: themes, BILAN: bilan };
})();
