/* Retours d'expérience et documents locaux, relevés à la main. Chaque chiffre vient de la page citée en lien, ou du bilan interne nommé.
   Le contenu doit rester du JSON strict : scripts/controler.py le relit avant chaque publication. */
window.RETOURS = {
  "documents": {
    "pcaet": { "nom": "projet de plan climat", "lien": "https://www.normandiecabourgpaysdauge.fr/app/uploads/2025/06/Cahier-4_PCAET_NCPA_PLAN-DACTION-modifie.pdf" },
    "fdr": { "nom": "feuille de route déchets", "lien": "https://www.normandiecabourgpaysdauge.fr/app/uploads/2025/07/FDR-Dechets-pages.pdf" },
    "syvedac": { "nom": "programme de prévention du SYVEDAC", "lien": "https://syvedac.org/sites/syvedac/files/2025-05/Annexes_0.pdf" },
    "compost": { "nom": "page compostage de NCPA", "lien": "https://www.normandiecabourgpaysdauge.fr/compostage/" },
    "ademe": { "nom": "aides financières de l'ADEME", "lien": "https://data.ademe.fr/datasets/les-aides-financieres-de-l%27ademe" },
    "biodechets": { "nom": "bilan de l'expérimentation, document interne de NCPA, 2026" }
  },
  "biodechets": {
    "mois": [["2025-10", 4777], ["2025-11", 3608], ["2025-12", 3139], ["2026-01", 2749], ["2026-02", 2305], ["2026-03", 2668], ["2026-04", 4113], ["2026-05", 5254], ["2026-06", 5368], ["2026-07", 8827], ["2026-08", 6911], ["2026-09", 6104], ["2026-10", 4865]],
    "compost_t": 11
  },
  "ecologie_industrielle": {
    "chiffre": "Sur 23 démarches françaises, l'économie moyenne est de 46 501 € par an, avec de grands écarts : de 800 à 330 000 €. Le partage en apporte 72 %.",
    "source": "Guide OREE, 2024",
    "lien": "https://www.oree.org/wp-content/uploads/2026/01/OREE_Guide_EIT_202407_WEB.pdf"
  },
  "exemples": {
    "approvisionnement": [
      { "lieu": "Courtonne-la-Meurdrac", "ou": "Calvados", "annee": 2018, "action": "Passer la cantine au bio, en s'approvisionnant surtout à moins de 15 km.", "resultat": "100 % de bio. Le repas coûte 0,40 € de plus, sans hausse pour les parents.", "source": "Ithéa", "lien": "https://www.ithea-conseil.fr/bonnes-pratiques/environnement-urbanisme/une-cantine-100-bio/" },
      { "lieu": "Marne et Gondoire", "ou": "Seine-et-Marne", "annee": 2024, "action": "Installer deux casiers fermiers en libre-service et créer un label pour repérer les produits locaux.", "resultat": "3 900 ventes en cinq mois, de 11 à 14 € en moyenne. L'investissement est de 290 000 €, dont 84 000 € à la charge de l'agglomération.", "source": "Banque des Territoires", "lien": "https://www.banquedesterritoires.fr/experience/un-label-et-des-casiers-fermiers-pour-consommer-local-au-coeur-du-val-de-marne-77" },
      { "lieu": "Granville Terre et Mer", "ou": "Manche", "annee": 2022, "action": "Bâtir un projet alimentaire avec les élus, les agriculteurs et les habitants : catalogue de producteurs, légumerie, conserverie.", "resultat": "100 000 € d'aide de l'État et 18 000 € de l'Europe.", "source": "Tendance Ouest", "lien": "https://www.tendanceouest.com/actualite-399655-granville-terre-et-mer-des-actions-pour-mieux-manger-collectivement" }
    ],
    "ecoconception": [
      { "lieu": "Limésy", "ou": "Seine-Maritime", "annee": 2024, "action": "Construire sur des bâtiments abandonnés plutôt que sur des terrains neufs.", "resultat": "Une friche est devenue un ensemble de commerces, un corps de ferme a permis d'agrandir l'école.", "source": "Banque des Territoires", "lien": "https://localtis.banquedesterritoires.fr/experiences-territoires/limesy-commune-pionniere-de-la-sobriete-fonciere-76" },
      { "lieu": "Sud Vienne", "ou": "Vienne", "annee": 2021, "action": "Concasser les gravats sur place et réserver un lot aux matériaux de réemploi dans le marché de voirie.", "resultat": "Les gravats des chantiers et des déchèteries resservent dans un rayon de 40 km.", "source": "Présentation de la démarche, 2026", "lien": "https://www.centre-val-de-loire.developpement-durable.gouv.fr/IMG/pdf/20260521_eitsudvienne_materiauthequesephemeres.pdf" },
      { "lieu": "Strasbourg", "ou": "Bas-Rhin", "annee": 2019, "action": "Meubler une pépinière d'entreprises avec du mobilier de seconde main.", "resultat": "Meubles 67 % moins chers que neufs, et 12 % d'économie une fois comptés le décorateur et les réparations.", "source": "Eurométropole de Strasbourg", "lien": "https://www.strasbourg.eu/documents/976405/1666553/Achat-public-reemploi-20191011.pdf/69893886-757b-1977-06b5-7ce689a5e2b1" }
    ],
    "ecologie": [
      { "lieu": "Sud Vienne", "ou": "Vienne", "annee": 2025, "action": "Vendre les surplus d'une entreprise dans ses propres locaux, le temps de quelques jours, puis mutualiser les collectes. La démarche est partie du syndicat de déchets.", "resultat": "157 tonnes détournées en deux ans, sans payer de local permanent.", "source": "Présentation de la démarche, 2026", "lien": "https://www.centre-val-de-loire.developpement-durable.gouv.fr/IMG/pdf/20260521_eitsudvienne_materiauthequesephemeres.pdf" },
      { "lieu": "Périgny, près de La Rochelle", "ou": "Charente-Maritime", "annee": 2024, "action": "Réunir les entreprises dans un réseau, Biotop, qui collecte et valorise leurs déchets ensemble.", "resultat": "200 établissements, 150 000 € économisés par an.", "source": "Guide OREE", "lien": "https://www.oree.org/wp-content/uploads/2026/01/OREE_Guide_EIT_202407_WEB.pdf" },
      { "lieu": "Haut-Doubs", "ou": "Doubs", "annee": 2024, "action": "Organiser une bourse aux matériaux : les entreprises du bâtiment vendent leurs surplus chez elles.", "resultat": "254 tonnes remises en circulation en six éditions, pour 3 700 visiteurs environ.", "source": "Guide OREE, page 70", "lien": "https://www.oree.org/wp-content/uploads/2026/01/OREE_Guide_EIT_202407_WEB.pdf" }
    ],
    "fonctionnalite": [
      { "lieu": "Crest", "ou": "Drôme", "annee": 2023, "action": "Louer à bas prix un local à une association, La Chignole, qui prête des outils et vend des matériaux de réemploi.", "resultat": "Plus de 1 000 adhérents et 4 salariés en deux ans.", "source": "Banque des Territoires", "lien": "https://www.banquedesterritoires.fr/experience/la-bricotheque-la-chignole-booste-leconomie-circulaire-26" },
      { "lieu": "Bayeux Intercom", "ou": "Calvados", "annee": 2021, "action": "Prêter des objets à la médiathèque Les 7 Lieux : machines à coudre, déguisements, instruments de musique.", "resultat": "« Le prêt d'objets fonctionne bien », note un groupe de bibliothécaires en visite.", "source": "Médiat Rhône-Alpes, compte rendu de visite", "lien": "https://mediat.univ-grenoble-alpes.fr/medias/fichier/les-7-lieux-bayeux_1639652338785-pdf" },
      { "lieu": "Bocage Bourbonnais", "ou": "Allier", "annee": 2019, "action": "Prêter gratuitement barnums et podium aux communes et aux associations, avec un règlement et une caution.", "resultat": "Un seul achat sert à tout le territoire. Le règlement peut servir de modèle.", "source": "Règlement de prêt", "lien": "https://www.cc-bocage-bourbonnais.com/media/attachments/2019/08/13/rglement-de-prt-de-matriel-intercommunal.pdf" }
    ],
    "consommation": [
      { "lieu": "Louvigny", "ou": "Calvados", "annee": 2024, "action": "Peser les restes de la cantine, allonger la pause du midi, commander moins de repas.", "resultat": "De 183 à 39,5 g de gaspillage par repas. Hérouville-Saint-Clair et Blainville-sur-Orne ont aussi fortement réduit le leur.", "source": "REGAL Normandie", "lien": "https://www.regal-normandie.fr/wp-content/uploads/2024/11/Compte-rendu-GT-resto-ASSISES.pdf" },
      { "lieu": "Portiragnes", "ou": "Hérault", "annee": 2024, "action": "Retirer les poubelles de la plage et placer des points de tri à ses neuf sorties.", "resultat": "Pas plus de déchets abandonnés après la première saison.", "source": "Banque des Territoires", "lien": "https://localtis.banquedesterritoires.fr/experiences-territoires/portiragnes-experimente-la-plage-sans-poubelles-34" },
      { "lieu": "Le Porge", "ou": "Gironde", "annee": 2017, "action": "Supprimer les poubelles de la plage dès 2014.", "resultat": "De 27 tonnes ramassées en 2013 à 700 kg en 2017.", "source": "L'info durable", "lien": "https://www.linfodurable.fr/environnement/objectif-zero-dechet-sur-la-plage-une-commune-du-sud-ouest-opte-pour-la-solution-zero" }
    ],
    "duree": [
      { "lieu": "Caen la mer", "ou": "Calvados", "annee": 2024, "action": "Ouvrir des locaux de réemploi dans les déchèteries et organiser des collectes éphémères.", "resultat": "55 tonnes déposées dans les locaux de réemploi, contre 40 en 2023.", "source": "Rapport annuel 2024", "lien": "https://caenlamer.fr/sites/caenlamer/files/2025-12/rapport-annuel-2024-prix-qualite-service-public-gestion-dechets.pdf" },
      { "lieu": "Reignac", "ou": "Gironde", "annee": 2025, "action": "Remplacer la déchèterie par un lieu où l'on donne et où l'on se sert avant de jeter.", "resultat": "Objectif affiché : éviter l'enfouissement de 40 % des déchets.", "source": "Banque des Territoires", "lien": "https://www.banquedesterritoires.fr/experience/reignac-le-dechet-devient-une-richesse-33" },
      { "lieu": "Campings du littoral vendéen", "ou": "Vendée", "annee": 2017, "action": "Installer une boîte à dons dans 25 campings pour les livres, les jeux de plage et les vêtements.", "resultat": "Trois tonnes d'objets déposées en un été, pour près de moitié des livres et des magazines.", "source": "Zero Waste France", "lien": "https://www.zerowastefrance.org/wp-content/uploads/2019/01/2018_12_recueil_hpa.pdf" },
      { "lieu": "Fécamp et Bolbec", "ou": "Seine-Maritime", "annee": 2025, "action": "Vendre aux enchères en ligne les véhicules et le matériel réformés.", "resultat": "Les deux villes figurent parmi les collectivités distinguées au palmarès national du site de vente.", "source": "La Gazette France", "lien": "https://www.lagazettefrance.fr/article/fecamp-rouen-et-bolbec-championnes-du-reemploi-public-avec-agorastore" }
    ],
    "recyclage": [
      { "lieu": "Rennes Métropole", "ou": "Ille-et-Vilaine", "annee": 2024, "action": "Refuser les tontes en déchèterie, tout en aidant les habitants à les laisser sur place.", "resultat": "14 % de végétaux en moins en un an.", "source": "Rapport annuel 2024", "lien": "https://www.ville-thorigne-fouillard.fr/wp-content/uploads/2025/11/2025-128.-xPJ-Dechets_RPQS-2024_Rapport-annuel-tampon.pdf" },
      { "lieu": "Pays de Caux", "ou": "Seine-Maritime", "annee": 2019, "action": "Collecter les coquilles d'huîtres et de Saint-Jacques en déchèterie après les fêtes.", "resultat": "Les coquilles broyées amendent le champ d'un agriculteur voisin.", "source": "Tendance Ouest", "lien": "https://www.tendanceouest.com/actualite-306443-yerville-pays-de-caux-une-reconversion-pour-les-coquilles-du-reveillon" },
      { "lieu": "Près de Bayeux", "ou": "Calvados", "annee": 2026, "action": "Transformer les coquilles Saint-Jacques en poudre pour renforcer les routes, avec le Département.", "resultat": "Premier essai sur la RD 43, au nord de Falaise.", "source": "France 3 Normandie", "lien": "https://france3-regions.franceinfo.fr/normandie/calvados/caen/en-normandie-on-va-bientot-rouler-sur-une-route-a-base-de-coquilles-saint-jacques-3366811.html" }
    ]
  }
};
