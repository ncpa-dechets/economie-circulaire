"""Sources ajoutées pour les six thèmes : cantines, marchés publics, aides, déchets de l'industrie, tourisme, circuits courts.

Chaque fonction renvoie des totaux, jamais de nom de personne ni d'identifiant. Appelé par calculer_themes.py.
"""
import csv
import io
import re
import urllib.parse
import urllib.request
import zipfile
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import date

from calculer import dans_sa_commune
from commun import AGENT, CONFIG, appeler, lire_json

SIREN = lire_json(CONFIG / "territoires.json")["ncpa"]["siren"]
NAVIGATEUR = {"User-Agent": AGENT["User-Agent"]}
CANTINES = "6482def590d4cf8cea3aa33e", "6482ed2ee3f9ec5215b41828"  # registre national, résultats des campagnes
DECP = "https://www.data.gouv.fr/api/1/datasets/r/11cea8e8-df3e-4ed1-932b-781e2635e432"
AIDES = "https://data.ademe.fr/data-fair/api/v1/datasets/" + urllib.parse.quote("les-aides-financieres-de-l'ademe") + "/lines"
ECOLABEL = "https://data.ademe.fr/data-fair/api/v1/datasets/98adwn-oq4vmb58hg53vevk1/lines"
# Conventions de l'INSEE : 2 lits par chambre d'hôtel, 3 par emplacement de camping, 5 par résidence secondaire
LITS = {"I551": ("PLACE", 2), "I553": ("PLACE", 3), "I552": ("BEDPLACE", 1)}
LITS_RESIDENCE = 5
RANVILLE = "14530"


def exiger(condition, message):
    if not condition:
        raise SystemExit(f"ERREUR : {message}")


def telecharger(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=NAVIGATEUR), timeout=90) as r:
        return r.read()


def lire_csv(corps):
    texte = corps.decode("utf-8-sig")
    tete = texte[:2000]
    return list(csv.DictReader(io.StringIO(texte), delimiter=";" if tete.count(";") > tete.count(",") else ","))


def ressources(jeu):
    return [r for r in appeler(f"https://www.data.gouv.fr/api/1/datasets/{jeu}/")["resources"] if r["format"] == "csv"]


def cantines(communes):
    """Cantines recensées et, pour la dernière campagne publiée, part de bio dans les achats déclarés."""
    registre = [r for r in lire_csv(telecharger(ressources(CANTINES[0])[0]["url"])) if r["city_insee_code"] in communes]
    exiger(len(registre) >= 5, f"Ma cantine : {len(registre)} cantines, résultat improbable")
    campagnes = {int(r["title"].split("données ")[1][:4]): r["url"] for r in ressources(CANTINES[1])}
    annee = max(campagnes)
    declarees = [r for r in lire_csv(telecharger(campagnes[annee])) if r["canteen_city_insee_code"] in communes]
    exiger(len(declarees) <= len(registre), "Ma cantine : plus de déclarations que de cantines")
    bio = sorted(float(r["teledeclaration_ratio_bio"]) * 100 for r in declarees if r["teledeclaration_ratio_bio"])
    return {"recensees": len(registre), "annee": annee, "declarees": len(declarees), "objectif_bio": sum(b >= 20 for b in bio),
            "bio_min": round(bio[0]), "bio_max": round(bio[-1])}


def marches():
    """Marchés publiés par NCPA. Le même marché est souvent transmis deux fois : même date et même montant = un seul marché."""
    import duckdb  # absent de la publication automatique, qui n'exécute que les contrôles
    with urllib.request.urlopen(urllib.request.Request(DECP, headers=NAVIGATEUR, method="HEAD"), timeout=30) as r:
        url = r.geturl()
    base = duckdb.connect()
    base.execute("install httpfs; load httpfs; set http_retries=6")
    lignes = base.execute("""select dateNotification, montant, type, codeCPV, considerationsEnvironnementales, objet from read_parquet(?)
        where acheteur_id like ? and donneesActuelles and dateNotification is not null""", [url, SIREN + "%"]).fetchall()
    uniques = {}
    for jour, montant, nature, cpv, env, objet in lignes:
        m = uniques.setdefault((jour, montant), {"annee": jour.year, "type": nature, "cpv": cpv or "", "env": set(), "bio": False})
        m["env"].add(env)
        m["bio"] |= bool(re.search(r"\bbio(logiques?)?\b", objet or "", re.I))
    # Une année n'est retenue que si la mention environnementale y est renseignée dans presque tous les marchés
    par_annee = defaultdict(list)
    for m in uniques.values():
        par_annee[m["annee"]].append(m)
    annees = [a for a, l in sorted(par_annee.items()) if sum(m["env"] != {None} for m in l) >= .9 * len(l)]
    exiger(annees and sum(len(par_annee[a]) for a in annees) >= 20, "marchés publics : trop peu de marchés renseignés")
    retenus = [m for a in annees for m in par_annee[a]]
    mention = lambda m: any("nvironnementa" in (e or "") for e in m["env"])
    return {"debut": annees[0], "fin": annees[-1], "total": len(retenus), "avec_mention": sum(map(mention, retenus)),
            "annees": [{"annee": a, "total": len(par_annee[a]), "avec_mention": sum(map(mention, par_annee[a]))} for a in annees],
            "types": dict(Counter(m["type"] for m in retenus).most_common()),
            "bio_sans_mention": sum(m["bio"] and not mention(m) for m in retenus)}


def aides():
    """Aides de l'ADEME dont NCPA est le bénéficiaire direct."""
    r = appeler(AIDES, {"q": "Cabourg", "size": 200, "select": "idBeneficiaire,objet,montant,dateConvention"})
    lignes = [x for x in r["results"] if str(x["idBeneficiaire"]).startswith(SIREN)]
    exiger(lignes, "ADEME : aucune aide retrouvée pour NCPA")
    return sorted(({"objet": x["objet"], "montant": round(x["montant"]), "annee": int(x["dateConvention"][:4])} for x in lignes), key=lambda x: -x["montant"])


def dechets_cimenterie():
    """Déchets reçus et traités par la cimenterie de Ranville, par usage (registre des émissions polluantes).

    C'est le seul site du territoire déclaré chaque année : un récupérateur d'Angerville n'apparaît qu'en 2018 et 2020."""
    def annee(a):
        with zipfile.ZipFile(io.BytesIO(telecharger(f"https://files.georisques.fr/irep/{a}.zip"))) as z:
            t, origine = Counter(), Counter()
            for nom in z.namelist():
                if "Trait_dechets" not in nom:
                    continue
                for r in lire_csv(z.read(nom)):
                    if r["code_insee"] != RANVILLE:
                        continue
                    exiger(r["unite"].strip() in ("t/an", "tonnes/an"), f"IREP {a} : unité inattendue {r['unite']}")
                    q, code = float((r["quantite_traitee"] or "0").replace(",", ".")), r["code_operation_elimination_valorisation"].strip()
                    usage = "energie" if code == "R1" else "matiere" if code.startswith("R") else "elimination"
                    t[usage] += q
                    origine[r["code_departement_elimination_valorisation"].strip()] += q
            return {"annee": a, **{k: round(t[k]) for k in ("matiere", "energie", "elimination")}, "calvados": round(origine["14"])}
    fin = date.today().year - 1
    with ThreadPoolExecutor(3) as pool:
        serie = list(pool.map(annee, range(2017, fin + 1)))
    exiger(all(s["matiere"] + s["energie"] > 1000 for s in serie), "IREP : une année est vide")
    return serie


def hebergements(siren):
    """Capacité d'hébergement touristique, convertie en lits selon les conventions de l'INSEE."""
    r = appeler("https://api.insee.fr/melodi/data/DS_TOUR_CAP", {"GEO": f"EPCI-{siren}", "maxResult": 1000})
    v = {}
    for o in r["observations"]:
        d = o["dimensions"]
        if d["UNIT_LOC_RANKING"] == "_T" and d["L_STAY"] == "_T":
            v[d["ACTIVITY"], d["TOUR_MEASURE"]] = o["measures"]["OBS_VALUE_NIVEAU"]["value"]
    exiger(all((a, m) in v for a, (m, _) in LITS.items()), f"INSEE tourisme : données incomplètes pour {siren}")
    return {"annee": int(r["observations"][0]["dimensions"]["TIME_PERIOD"]),
            **{nom: round(v[a, LITS[a][0]] * LITS[a][1]) for nom, a in (("hotels", "I551"), ("campings", "I553"), ("collectifs", "I552"))},
            "n_hotels": round(v["I551", "UNIT_LOC"]), "n_campings": round(v["I553", "UNIT_LOC"])}


def residences_secondaires(communes):
    """Part des résidences secondaires dans les logements de chaque commune, dernier recensement."""
    codes, v = sorted(communes), defaultdict(dict)
    for i in range(0, len(codes), 10):
        url = "https://api.insee.fr/melodi/data/DS_RP_SERIE_HISTORIQUE?" + "&".join(f"GEO=COM-{c}" for c in codes[i:i + 10])
        for o in appeler(url, {"RP_MEASURE": "DWELLINGS", "maxResult": 2000})["observations"]:
            d = o["dimensions"]
            if d["RP_MEASURE"] == "DWELLINGS":
                v[d["GEO"][-5:], int(d["TIME_PERIOD"])][d["OCS"]] = o["measures"]["OBS_VALUE_NIVEAU"]["value"]
    annee = max(a for _, a in v)
    exiger({c for c, a in v if a == annee} == set(codes), "logements par commune : communes manquantes")
    return {"annee": annee, "communes": {c: round(100 * v[c, annee]["DW_SEC_DW_OCC"] / v[c, annee]["_T"], 1) for c in codes},
            "nombre": round(sum(v[c, annee]["DW_SEC_DW_OCC"] for c in codes))}


def ecolabel(communes):
    """Hébergements touristiques certifiés Écolabel européen."""
    r = appeler(ECOLABEL, {"size": 2000, "select": "_siret_infos.codeCommuneEtablissement"})
    exiger(len(r["results"]) == r["total"] > 100, "Écolabel : liste incomplète")
    lieux = [str(x.get("_siret_infos.codeCommuneEtablissement")) for x in r["results"]]
    return {"ncpa": sum(c in communes for c in lieux), "calvados": sum(c.startswith("14") for c in lieux), "france": r["total"]}


def circuits_courts(bio, epci):
    """Lieux de vente en circuit court (liste tenue à la main) et part des exploitations concernées (recensement agricole).

    Le certificat bio est revérifié à chaque collecte. Un vendeur bio absent de la liste arrête le script : son nom est
    souvent celui d'une personne, il faut donc choisir à la main ce qui est publié."""
    config, ra = lire_json(CONFIG / "circuits_courts.json"), lire_json(CONFIG / "reperes.json")["recensement_agricole"]
    contours = {f["properties"]["code_insee"]: f for f in lire_json(CONFIG / "communes.geojson")["features"]}
    certifies = {i["id"] for i in bio if any(c["etatCertification"] == "ENGAGEE" for c in i["certificats"])}
    vendeurs = {i["id"] for i in bio if i["id"] in certifies and (i.get("venteAnnuaire") or {}).get("venteParticuliers")
                and any(a.get("codeCommune") in contours and a.get("active") for a in i["adressesOperateurs"])}
    connus = {b for l in config["lieux"] for b in l.get("bio", [])} | {int(b) for b in config["bio_ecartes"]}
    exiger(vendeurs <= connus, f"vendeurs bio à ajouter dans circuits_courts.json (identifiants Agence Bio) : {sorted(vendeurs - connus)}")
    lieux = []
    for i, l in enumerate(config["lieux"]):
        exiger(l["categorie"] in config["categories"] and set(l["produits"]) <= set(config["produits"]) and l["sources"] and set(l["sources"]) <= set(config["sources"]),
               f"circuits courts : catégorie, produit ou source inconnus pour {l['nom']}")
        exiger(dans_sa_commune(l["lat"], l["lon"], contours[l["commune"]]["geometry"]), f"circuits courts : {l['nom']} est placé hors de sa commune")
        lieux.append({"id": f"cc{i}", "circuit": l["categorie"], "nom": l["nom"], "adresse": l["adresse"], "commune": l["commune"], "ville": contours[l["commune"]]["properties"]["nom"],
                      "lat": l["lat"], "lon": l["lon"], "place": True, "approx": l.get("approx", False), "annexe": l.get("annexe", False),
                      "produits": [p for p in config["produits"] if p in l["produits"]], "quand": l.get("quand", ""),
                      "bio": any(b in certifies for b in l.get("bio", [])), "sources": l["sources"]})
    territoires = []
    for e in epci:
        x = ra["territoires"][e["siren"]]
        territoires.append({"nom": e["nom"], "exploitations": x["exploitations"], "circuits_courts": x["circuits_courts"], "vente_directe": x["vente_directe"],
                            "part": round(100 * x["circuits_courts"][1] / x["exploitations"][1], 2)})
    return {"releve_le": config["releve_le"], "sources": config["sources"], "lieux": lieux, "recensement": territoires, "normandie_pct": ra["normandie_pct"], "france_pct": ra["france_pct"]}
