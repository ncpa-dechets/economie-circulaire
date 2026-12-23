"""Sources ajoutées pour les sept piliers : zones d'activités, projets aidés par l'ADEME, temps d'accès, CUMA, covoiturage, économie solidaire.

Chaque fonction renvoie des totaux ou des noms d'entreprises aidées, jamais de nom de personne ni d'identifiant. Appelé par calculer_themes.py.
"""
import re
import time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor

from calculer import dans_polygone
from commun import BRUT, CONFIG, TRAITE, appeler, lire_json
from sources_themes import AIDES, SIREN, exiger, lire_csv, telecharger

CONTOURS = {f["properties"]["code_insee"]: f for f in lire_json(CONFIG / "communes.geojson")["features"]}
EMPRISE = "-0.35,49.0,0.12,49.36"
SIRENE = "https://public.opendatasoft.com/api/explore/v2.1/catalog/datasets/economicref-france-sirene-v3/exports/json"
# Les sociétés immobilières (68), très nombreuses et souvent sans activité sur place, sont écartées
SECTEURS = {"Bâtiment": range(41, 44), "Commerce et automobile": range(45, 48), "Industrie, énergie et déchets": range(5, 40),
            "Transport et entreposage": range(49, 54), "Hôtels et restaurants": range(55, 57)}


def commune_de(lat, lon):
    return next((c for c, f in CONTOURS.items() if dans_polygone(lat, lon, f["geometry"])), None)


def secteur(naf):
    return next((nom for nom, codes in SECTEURS.items() if int(naf[:2]) in codes), "Services et autres")


def zones_activites():
    """Zones d'activités de la BD TOPO (IGN) et établissements qui s'y trouvent, par secteur (SIRENE géolocalisé)."""
    r = appeler("https://data.geopf.fr/wfs/ows", {"SERVICE": "WFS", "VERSION": "2.0.0", "REQUEST": "GetFeature", "OUTPUTFORMAT": "application/json", "COUNT": 5000,
                                                  "TYPENAMES": "BDTOPO_V3:zone_d_activite_ou_d_interet", "SRSNAME": "EPSG:4326", "BBOX": EMPRISE + ",EPSG:4326"})
    exiger(500 < len(r["features"]) < 5000, "BD TOPO : liste des zones incomplète")
    etablissements = [e for e in appeler(SIRENE, {"select": "activiteprincipaleetablissement,geolocetablissement,caractereemployeuretablissement",
                                                  "where": f'etatadministratifetablissement="Actif" and codeepcietablissement="{SIREN}"'}, delai=90)
                      if e["geolocetablissement"] and e["activiteprincipaleetablissement"] and not e["activiteprincipaleetablissement"].startswith("68")]
    exiger(len(etablissements) > 4000, "SIRENE : trop peu d'établissements géolocalisés")
    zones = []
    for f in r["features"]:
        p = f["properties"]
        if p["nature"] != "Zone industrielle" or p["etat_de_l_objet"] != "En service":
            continue
        contour = f["geometry"]["coordinates"][0][0]
        lat, lon = (sum(q[i] for q in contour) / len(contour) for i in (1, 0))
        commune = commune_de(lat, lon)
        if not commune:
            continue
        ici = [e for e in etablissements if dans_polygone(e["geolocetablissement"]["lat"], e["geolocetablissement"]["lon"], f["geometry"])]
        zones.append({"nom": re.sub(r"^Zone (d'Activités|Artisanale) ", lambda m: "Zone " + m[1].lower() + " ", p["toponyme"] or "Zone sans nom"),
                      "ville": CONTOURS[commune]["properties"]["nom"], "lat": round(lat, 5), "lon": round(lon, 5), "etablissements": len(ici),
                      "employeurs": sum(e["caractereemployeuretablissement"] == "Oui" for e in ici),
                      "secteurs": dict(Counter(secteur(e["activiteprincipaleetablissement"]) for e in ici).most_common()),
                      "contour": [[[round(y, 5), round(x, 5)] for x, y in poly[0]] for poly in f["geometry"]["coordinates"]]})
    exiger(len(zones) >= 3, "BD TOPO : trop peu de zones d'activités")
    return sorted(zones, key=lambda z: -z["etablissements"])


def projets_ademe():
    """Projets d'écoconception et de tourisme durable aidés par l'ADEME sur le territoire, hors NCPA."""
    config = lire_json(CONFIG / "projets_ademe.json")
    r = appeler(AIDES, {"size": 1000, "bbox": EMPRISE, "select": "objet,montant,dateConvention,nomBeneficiaire,idBeneficiaire,_geopoint"})
    exiger(len(r["results"]) == r["total"], "ADEME : liste des aides incomplète")
    montants, villes = Counter(), {}
    for x in r["results"]:
        theme = "ecoconception" if re.search(r"[ée]co-?\s?con[cç]|mat[ée]riau", x["objet"], re.I) else "tourisme" if re.match("FTD", x["objet"]) else None
        commune = theme and commune_de(*map(float, x["_geopoint"].split(",")))
        if not commune or str(x["idBeneficiaire"]).startswith(SIREN):
            continue
        cle = f"{x['nomBeneficiaire']} {x['dateConvention'][:4]}"
        if cle in config["ecartes"]:
            continue
        exiger(config["projets"].get(cle, {}).get("theme") == theme, f"projet à décrire dans projets_ademe.json : {cle} ({theme}, {x['objet']})")
        montants[cle] += x["montant"]
        villes[cle] = CONTOURS[commune]["properties"]["nom"]
    exiger(set(montants) == set(config["projets"]), f"projets absents de la base ADEME : {set(config['projets']) - set(montants)}")
    return sorted(({**config["projets"][k], "ville": villes[k], "annee": int(k[-4:]), "montant": round(m)} for k, m in montants.items()), key=lambda p: -p["montant"])


def acces(lieux):
    """Part de la population à 15 minutes de chaque type de lieu, en voiture et à pied, depuis la mairie (isochrones de l'IGN).

    Approximation : tous les habitants d'une commune sont placés à la mairie."""
    communes = lire_json(BRUT / "communes.json")["lignes"]
    pop = {c["code"]: c["population"] for c in communes}

    def zone(arg):
        c, profil = arg
        time.sleep(.5)  # le service limite le nombre d'appels par seconde
        lon, lat = c["mairie"]["coordinates"]
        g = appeler("https://data.geopf.fr/navigation/isochrone", {"point": f"{lon},{lat}", "resource": "bdtopo-valhalla", "costType": "time", "costValue": 15,
                                                                  "timeUnit": "minute", "profile": profil, "direction": "departure"})["geometry"]
        return c["code"], profil, {k: any(dans_polygone(la, lo, g) for la, lo in points) for k, points in lieux.items()}
    with ThreadPoolExecutor(2) as pool:
        resultats = list(pool.map(zone, [(c, p) for c in communes for p in ("car", "pedestrian")]))
    return {k: {nom: {"communes": sum(t[k] for _, p, t in resultats if p == profil),
                      "part": round(100 * sum(pop[c] for c, p, t in resultats if p == profil and t[k]) / sum(pop.values()))}
                for nom, profil in (("voiture", "car"), ("pied", "pedestrian"))} for k in lieux}


def cuma():
    """Coopératives d'utilisation de matériel agricole ayant un établissement actif sur le territoire."""
    r = appeler("https://recherche-entreprises.api.gouv.fr/search", {"nature_juridique": "6316", "code_commune": ",".join(CONTOURS), "etat_administratif": "A", "per_page": 25})
    exiger(r["total_pages"] == 1, "CUMA : plus de résultats que prévu")
    return sum(any(e["commune"] in CONTOURS and e["etat_administratif"] == "A" for e in x["matching_etablissements"]) for x in r["results"])


def economie_solidaire(lieux):
    """Structures de l'ESS liées à l'économie circulaire : celles de extraire_ess.py, complétées par la base des acteurs de l'ADEME.

    L'ADEME rattrape celles qui agissent ici sans y avoir d'établissement déclaré, comme l'ASTA."""
    config, releve = lire_json(CONFIG / "ess.json"), lire_json(TRAITE / "ess.json")
    ademe = {x["nom"]: x["ville"] for x in lieux if x["type"] == "Association ou structure solidaire"}
    retenues = releve.pop("retenues")
    prevues = {s["ademe"] for s in config["structures"] if "ademe" in s}
    exiger(prevues <= set(ademe) <= prevues | set(config["ecartes"]), f"structures solidaires de la base ADEME à revoir dans ess.json : {set(ademe) ^ prevues}")
    exiger({s["liste"] for s in config["structures"] if "liste" in s} == set(retenues), "ess.json a changé : relancer scripts/extraire_ess.py")
    return {**releve, "retenues": [{**{k: s[k] for k in ("pilier", "nom", "titre", "texte")}, "ville": " et ".join(retenues[s["liste"]]) if "liste" in s else ademe[s["ademe"]]}
                                   for s in config["structures"]]}


def covoiturage():
    """Aires de covoiturage de la base nationale."""
    d = appeler("https://www.data.gouv.fr/api/1/datasets/base-nationale-des-lieux-de-covoiturage/")
    lignes = lire_csv(telecharger(next(x["url"] for x in d["resources"] if x["title"] == "bnlc.csv")))
    exiger(len(lignes) > 5000 and "insee" in lignes[0], "covoiturage : fichier inattendu")
    return sum(x["insee"] in CONTOURS for x in lignes)
