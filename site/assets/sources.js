/* Page « Sources et données » : sources, fichiers à télécharger et précautions, communs à tout le site. */
"use strict";
(() => {
  const D = window.DONNEES, C = window.COMPLEMENT, $ = id => document.getElementById(id);
  const S = D.dechets.serie, fin = S.at(-1), debut = S[0], ansE = D.economie.annees;
  const date = iso => new Date(iso + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }).replace(/^1 /, "1er ");

  const lien = (t, u) => el("a", { href: u, target: "_blank", rel: "noopener" }, t);
  $("t-sources").replaceChildren(tableau(["Source", "Contenu", "Période"], [
    [lien("ADEME, SINOE (synthèse)", "https://data.ademe.fr/datasets/sinoe59-indic-synth-acteur"), "Tonnages, ratios et destinations", `${debut.annee}-${S.filter(s => s.source === "synthèse").at(-1).annee}`],
    [lien("ADEME, SINOE V3", "https://data.sinoe-dechets.ademe.fr/datasets"), "Déchèteries, coûts, année la plus récente", `${D.dechets.annees_decheteries[0]}-${fin.annee}`],
    [lien("ADEME, acteurs de l'économie circulaire", "https://data.ademe.fr/datasets/longue-vie-aux-objets-acteurs-de-leconomie-circulaire"), "Lieux des cartes", date(D.collecte_le)],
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
    `La base ADEME n'est pas exhaustive et un même site peut y figurer plusieurs fois.${mal ? ` ${mal} lieux y sont mal géolocalisés : la recherche les trouve, mais ils ne sont pas placés sur la carte.` : ""}`,
    "Les distances en kilomètres sont mesurées à vol d'oiseau depuis la mairie.",
    "La classification des activités change en janvier 2027. Les comptages SIRENE devront alors être adaptés pour rester comparables."
  ].map(t => el("li", {}, t)));
  $("csv").replaceChildren(...[["dechets_serie", "Déchets : tonnages, ratios et destinations par an"], ["dechets_comparaison", "Déchets : comparaison avec les voisins"], ["decheteries_sites", "Apports par déchèterie"], ["decheteries_flux", "Apports par flux"], ["couts", "Coût aidé du service"], ["themes_comparaison", "Sept piliers : comparaison avec les voisins"], ["themes_communes", "Sept piliers : bio, emploi et résidences secondaires par commune"], ["circuits_courts", "Circuits courts : fermes, marchés, AMAP et artisans"], ["zones_activites", "Zones d'activités : établissements par secteur"], ["economie_solidaire", "Économie sociale et solidaire : structures liées à l'économie circulaire"], ["projets_ademe", "Projets d'écoconception et de tourisme durable aidés par l'ADEME"], ["vegetaux", "Végétaux : déchèterie et collecte à domicile"], ["cimenterie_dechets", "Déchets traités par la cimenterie de Ranville"], ["filieres", "Établissements et salariés par filière"], ["communes", "Indicateurs par commune"], ["lieux", "Lieux où réparer, donner, emprunter, louer ou trier"]].map(([f, n]) => el("li", {}, el("a", { href: `data/csv/${f}.csv`, download: `${f}.csv` }, n))));
  $("pied").textContent = `Données ouvertes collectées le ${date(D.collecte_le)}.`;
})();
