"""Tests des calculs, sur des cas vérifiables à la main, et des contrôles eux-mêmes."""
import contextlib
import copy
import io
import sys
import tempfile
import unittest
from datetime import date
from importlib.util import find_spec
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE / "scripts"))
import calculer as c  # noqa: E402
import controler as k  # noqa: E402
import extraire_ess as ess  # noqa: E402
import indicateurs as ind  # noqa: E402
from commun import CONFIG, lire_json  # noqa: E402

LIEUX = lire_json(CONFIG / "lieux.json")


class Calculs(unittest.TestCase):
    def test_distance(self):
        self.assertAlmostEqual(c.distance_km(49, 0, 50, 0), 111.19, places=1)  # un degré de latitude
        self.assertEqual(c.distance_km(49.2, -.1, 49.2, -.1), 0)

    def test_ratio(self):
        self.assertEqual(c.kg_par_habitant(35277.442, 31566), 1117.6)  # 2022, faux dans SINOE (569)
        self.assertIsNone(c.kg_par_habitant(100, None))

    def test_filieres(self):
        btp = {"naf": ["41", "42", "43"], "sauf": ["41.10"]}
        self.assertTrue(c.dans_filiere("43.21A", btp))
        self.assertTrue(c.dans_filiere("4321A", btp))  # écriture de l'URSSAF
        self.assertFalse(c.dans_filiere("41.10A", btp))
        self.assertFalse(c.dans_filiere("14.31Z", btp))

    def test_filieres_sans_recouvrement(self):
        filieres = lire_json(CONFIG / "filieres.json")["filieres"]
        for code in ("95.11Z", "45.20A", "47.79Z", "77.29Z", "43.21A", "56.10A", "55.30Z", "47.11B", "10.71C", "33.12Z", "01.43Z"):
            self.assertEqual(sum(c.dans_filiere(code, f) for f in filieres), 1, code)

    def test_famille(self):
        self.assertEqual(c.famille_principale(["trier", "reparer"], LIEUX, "ess"), "reparer")
        self.assertEqual(c.famille_principale(["trier", "donner"], LIEUX, "commerce"), "reemployer")
        self.assertEqual(c.famille_principale(["trier", "donner"], LIEUX, "pav_public"), "trier")

    def test_dans_sa_commune(self):
        carre = {"type": "MultiPolygon", "coordinates": [[[[0, 49], [.1, 49], [.1, 49.1], [0, 49.1], [0, 49]]]]}
        self.assertTrue(c.dans_sa_commune(49.05, .05, carre))
        self.assertTrue(c.dans_sa_commune(48.995, 0, carre))  # 550 m au-delà d'un sommet
        self.assertFalse(c.dans_sa_commune(46.6, -.25, carre))

    def test_objets(self):
        self.assertEqual(c.groupe_objet("emballage_verre", LIEUX), "Verre")
        self.assertEqual(c.groupe_objet("bois_pmcb_produits", LIEUX), "Matériaux de chantier")
        self.assertIsNone(c.groupe_objet("code_inconnu", LIEUX))

    def test_reperage_ess(self):
        for texte in ("CUMA DE LA FORGE", "gestion d'une ressourcerie", "atelier de réparation de vélos", "un jardin partagé"):
            self.assertTrue(ess.MOTIFS.search(texte), texte)
        for texte in ("développement du sport", "préparation aux examens", "DOCUMATION"):
            self.assertFalse(ess.MOTIFS.search(texte), texte)

    def test_noms(self):
        self.assertEqual(c.nettoyer_nom("ATELIER DE LA PLAGE (ASTA)"), "Atelier de la Plage (ASTA)")
        self.assertEqual(c.nettoyer_nom("L'ATELIER DE CLAIRE"), "L'Atelier de Claire")
        self.assertEqual(c.nettoyer_nom("Ressourcerie l'Auguste"), "Ressourcerie l'Auguste")


class Controles(unittest.TestCase):
    """Un contrôle n'a de valeur que s'il échoue sur des données fausses."""

    @classmethod
    def setUpClass(cls):
        cls.texte = (RACINE / k.CHEMIN).read_text(encoding="utf-8")
        cls.donnees = k.charger(cls.texte)

    def erreurs(self, modifier=lambda d: None, texte=None):
        d = copy.deepcopy(self.donnees)
        modifier(d)
        k.erreurs = 0
        with contextlib.redirect_stdout(io.StringIO()):
            k.controler(d, texte or self.texte)
        return k.erreurs

    def test_donnees_du_site(self):
        self.assertEqual(self.erreurs(), 0)

    def test_detecte_les_anomalies(self):
        cas = {
            "commune manquante": lambda d: d["communes"].pop(),
            "tonnage faux": lambda d: d["dechets"]["serie"][3].update(dma_t=60000),
            "année manquante": lambda d: d["dechets"]["serie"].pop(4),
            "lieu en double": lambda d: d["lieux"].append(d["lieux"][0]),
            "lieu hors territoire": lambda d: d["lieux"][0].update(lat=44.0),
            "code inconnu": lambda d: d["controle"]["libelles_inconnus"].update(x=1),
        }
        for nom, modifier in cas.items():
            with self.subTest(nom):
                self.assertGreater(self.erreurs(modifier), 0)

    def test_themes(self):
        texte = (RACINE / k.CHEMIN_THEMES).read_text(encoding="utf-8")

        def erreurs(modifier=lambda d: None, texte=texte):
            d = k.charger(texte)
            modifier(d)
            k.erreurs = 0
            with contextlib.redirect_stdout(io.StringIO()):
                k.controler_themes(d, self.donnees, texte)
            return k.erreurs
        self.assertEqual(erreurs(), 0)
        for nom, modifier in {
            "commune manquante": lambda d: d["bio"]["communes"].popitem(),
            "emploi faux": lambda d: d["emploi"]["communes"].update({"14117": 0}),
            "territoire manquant": lambda d: d["voisins"].pop(),
            "constat devenu faux": lambda d: d["voisins"][1].update(part_bio=50),
            "année de cimenterie manquante": lambda d: d["cimenterie"].pop(3),
            "marchés incohérents": lambda d: d["marches"].update(total=500),
            "résidences incomplètes": lambda d: d["residences"]["communes"].popitem(),
            "hébergement écolabellisé": lambda d: d["ecolabel"].update(ncpa=1),
            "circuits courts : lieu sans source": lambda d: d["circuits"]["lieux"][0].update(sources=[]),
            "circuits courts : lieu hors territoire": lambda d: d["circuits"]["lieux"][0].update(commune="14118"),
            "circuits courts : catégorie vide": lambda d: d["circuits"].update(lieux=[l for l in d["circuits"]["lieux"] if l["circuit"] != "marche"]),
            "circuits courts : recensement incohérent": lambda d: d["circuits"]["recensement"][0].update(vente_directe=[38, 99]),
            "temps d'accès incohérent": lambda d: d["acces"]["reparation"]["pied"].update(part=101),
            "zone d'activités mal comptée": lambda d: d["zones"][0].update(etablissements=999),
            "ESS : structure sans texte": lambda d: d["ess"]["retenues"][0].update(texte=""),
            "ESS : plus de structures que d'établissements": lambda d: d["ess"].update(structures=9999),
            "projet sans description": lambda d: d["projets"][0].update(texte=""),
            "circuits courts : constat devenu faux": lambda d: d["circuits"]["recensement"][0].update(part=12),
        }.items():
            with self.subTest(nom):
                self.assertGreater(erreurs(modifier), 0)
        self.assertGreater(erreurs(texte=texte.replace("}", ', "siret": 1}', 1)), 0)

    def test_retours_d_experience(self):
        lire = lambda chemin: (RACINE / chemin).read_text(encoding="utf-8")

        def erreurs(modifier=lambda r: None, textes=lire(k.CHEMIN_TEXTES)):
            r = k.charger(lire(k.CHEMIN_RETOURS))
            modifier(r)
            k.erreurs = 0
            with contextlib.redirect_stdout(io.StringIO()):
                k.controler_retours(r, textes)
            return k.erreurs
        self.assertEqual(erreurs(), 0)
        for nom, modifier in {
            "sans source": lambda r: r["exemples"]["ecoconception"][0].pop("lien"),
            "résultat vide": lambda r: r["exemples"]["approvisionnement"][0].update(resultat=""),
            "lien incomplet": lambda r: r["exemples"]["ecologie"][0].update(lien="www.exemple.fr"),
            "date impossible": lambda r: r["exemples"]["duree"][0].update(annee=2099),
            "pilier sans exemple": lambda r: r["exemples"].pop("consommation"),
            "document local inconnu": lambda r: r["documents"].pop("fdr"),
            "mois de biodéchets manquant": lambda r: r["biodechets"]["mois"].pop(3),
            "piste qui renvoie vers un exemple disparu": lambda r: r["exemples"]["duree"][0].update(lieu="Ailleurs"),
        }.items():
            with self.subTest(nom):
                self.assertGreater(erreurs(modifier), 0)
        textes = lire(k.CHEMIN_TEXTES)
        for nom, avant, apres in (("statut inconnu", 'statut: "prevu"', 'statut: "fini"'), ("action sans page", ', page: 47 }', ' }'), ("document cité inconnu", 'doc: "pcaet", page', 'doc: "autre", page'), ("pilier sans action engagée", "      engage: [", "      autre: [")):
            with self.subTest(nom):
                self.assertIn(avant, textes)
                self.assertGreater(erreurs(textes=textes.replace(avant, apres, 1)), 0)

    def test_detecte_les_donnees_personnelles(self):
        for fuite in ("20006556300013", "02 31 00 00 00", "prenom.nom@exemple.fr"):
            with self.subTest(fuite):
                self.assertGreater(self.erreurs(texte=self.texte + fuite), 0)


class Indicateurs(unittest.TestCase):
    REGISTRE = {"socle": [{"id": "A-1", "mode": "manuel", "service": "Achats"}, {"id": "B-1", "mode": "auto"}]}

    def fusion(self, lignes, valeurs=(), avancement=None):
        return ind.fusionner(self.REGISTRE, {"valeurs": list(valeurs), "avancement": {}, "photos": {}}, lignes, avancement or {}, 2026)

    def test_saisie(self):
        s, changements, erreurs = self.fusion([(5, "a-1", 2025, "12,5", "Rapport, p. 3"), (6, "A-1", 2024, None, None), (7, None, None, None, None)])
        self.assertEqual((s["valeurs"], len(changements), erreurs), ([{"code": "A-1", "annee": 2025, "valeur": 12.5, "source": "Rapport, p. 3"}], 1, []))

    def test_saisies_refusees(self):
        for ligne in [("B-1", 2025, 3, "x"), ("Z-9", 2025, 3, "x"), ("A-1", 2030, 3, "x"), ("A-1", None, 3, "x"), ("A-1", 2025, "abc", "x"),
                      ("A-1", 2025, -1, "x"), ("A-1", 2025, 3, "nom@exemple.fr"), ("A-1", 2025, 3, "02 31 00 00 00")]:
            self.assertEqual(len(self.fusion([(5, *ligne)])[2]), 1, ligne)
        self.assertEqual(len(self.fusion([(5, "A-1", 2025, 3, "x"), (6, "A-1", 2025, 4, "x")])[2]), 1)

    def test_source_facultative(self):
        self.assertEqual(self.fusion([(5, "A-1", 2025, 3, None)])[0]["valeurs"][0]["source"], "Donnée transmise à l'observatoire")

    def test_remarques(self):
        for texte, attendu in [("Vu", {"A-1": "Vu"}), (None, {"A-1": "Avant"}), ("-", {})]:
            s = ind.fusionner(self.REGISTRE, {"valeurs": [], "avancement": {"A-1": "Avant"}, "photos": {}}, [], {"A-1": texte}, 2026)[0]
            self.assertEqual(s["avancement"], attendu, texte)

    @unittest.skipUnless(find_spec("openpyxl") and find_spec("xlsxwriter"), "bibliothèques Excel absentes (publication GitHub)")
    def test_classeur_relu(self):
        """Le classeur produit, relu sans y toucher, ne change rien. Une valeur saisie est retrouvée."""
        from openpyxl import load_workbook
        registre, saisies = lire_json(ind.REGISTRE), lire_json(ind.SAISIES)
        with tempfile.TemporaryDirectory() as dossier:
            chemin = Path(dossier) / "suivi.xlsx"
            p = ind.construire(registre, saisies, ind.lire_js("donnees.js"), ind.lire_js("complement.js"), date.today())
            ind.ecrire_classeur(p, registre, saisies, chemin)
            self.assertEqual(ind.ecarts_classeur(p, ind.contenu_classeur(chemin)), [])
            self.assertTrue(ind.ecarts_classeur({**p, "socle": p["socle"][1:]}, ind.contenu_classeur(chemin)))  # une ligne de trop dans Excel
            self.assertEqual(ind.fusionner(registre, saisies, *ind.lire_classeur(chemin), date.today().year), (saisies, [], []))
            wb = load_workbook(chemin)
            ligne = next(l for l in wb[ind.FEUILLES["saisie"]].iter_rows(min_row=5) if l[0].value == "APP-1")
            ligne[6].value, ligne[8].value = 14.5, "Quatre cantines"
            wb.save(chemin)
            self.assertIn("APP-1 : valeur à remplir", ind.ecarts_classeur(p, ind.contenu_classeur(chemin)))  # saisi, mais pas encore publié
            s, changements, erreurs = ind.fusionner(registre, {**saisies, "valeurs": [x for x in saisies["valeurs"] if x["code"] != "APP-1"]}, *ind.lire_classeur(chemin), date.today().year)
        self.assertEqual(([x["valeur"] for x in s["valeurs"] if x["code"] == "APP-1"], s["avancement"]["APP-1"], erreurs), ([14.5], "Quatre cantines", []))

    def test_bilan(self):
        """Le total des lignes à remplir ne dépend pas de celles qui le sont déjà. Un chiffre ancien ne compte pas comme rempli."""
        x = lambda mode, etat: {"mode": mode, "etat": etat}
        p = {"socle": [x("auto", "jour"), x("auto", "ancien"), x("manuel", "jour"), x("manuel", "ancien"), x("manuel", "vide")]}
        self.assertEqual(ind.phrase(*ind.bilan(p)), "5 indicateurs : 2 calculés automatiquement, 3 à remplir par les services, dont 1 déjà rempli. Il en reste 2.")

    def test_effacer_ou_conserver(self):
        ancienne = {"code": "A-1", "annee": 2024, "valeur": 2, "source": "x"}
        self.assertEqual(self.fusion([], [ancienne])[0]["valeurs"], [ancienne])  # ligne absente du classeur
        self.assertEqual(self.fusion([(5, "A-1", 2024, None, None)], [ancienne])[0]["valeurs"], [ancienne])  # ligne jamais remplie d'une copie ancienne
        self.assertEqual(self.fusion([(5, "A-1", 2024, None, "x")], [ancienne])[0]["valeurs"], [])  # case vidée, source restée

    def test_etat(self):
        self.assertEqual([ind.annee_attendue(date(2026, 12, 1)), ind.annee_attendue(date(2027, 1, 1)), ind.annee_attendue(date(2027, 7, 1))], [2025, 2025, 2026])
        self.assertEqual([ind.etat([], 2025), ind.etat([[2024, 1]], 2025), ind.etat([[2024, 1], [2025, 1]], 2025)], ["vide", "ancien", "jour"])


if __name__ == "__main__":
    unittest.main()
