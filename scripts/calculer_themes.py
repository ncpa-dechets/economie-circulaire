"""Étape 4 : collecte et calcule les chiffres propres aux sept piliers de l'économie circulaire.

Produit site/data/complement.js et deux fichiers CSV. Seuls des totaux sont enregistrés, jamais de nom ni d'adresse.
Toute incohérence arrête le script : les anciens fichiers sont alors conservés.
Usage, après collecter.py et calculer.py : python scripts/calculer_themes.py
"""
import csv
import gzip
import io
import json
import re
import urllib.parse
import urllib.request
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import date

import sources_piliers as piliers
import sources_themes as sources
from calculer import ecrire_csv, lieux
from commun import AGENT, BRUT, CONFIG, SITE, TRAITE, appeler, ecrire, lire_json
from sources_themes import exiger

T = lire_json(CONFIG / "territoires.json")
EPCI = [T["ncpa"], *T["comparaison"]]
COMMUNES = {c["code"] for c in lire_json(BRUT / "communes.json")["lignes"]}
AGRICULTURE = {"Élevage bovin": ["01.41", "01.42"], "Chevaux": ["01.43"], "Autres élevages": ["01.44", "01.45", "01.46", "01.47", "01.49"],
               "Céréales et grandes cultures": ["01.11", "01.12", "01.15", "01.16", "01.19"], "Fruits, légumes et plantes": ["01.13", "01.2", "01.3"],
               "Culture et élevage associés": ["01.5"], "Services agricoles": ["01.6"], "Pêche et aquaculture": ["03"], "Chasse": ["01.7"]}
LOCATION = {"Sport et loisirs": ["77.21"], "Voitures et utilitaires": ["77.11", "77.12"], "Matériel professionnel": ["77.31", "77.32", "77.33", "77.39"],
            "Autres biens personnels": ["77.22", "77.29"]}
LOCATION_BIENS = ("77.2", "77.31", "77.32", "77.33", "77.39")  # même définition que la filière « location » du site
SITES = {"2510": "Carrières", "2523": "Briques et céramiques", "2552": "Fonderie", "3510": "Ciment", "2518": "Béton et granulats",
         "2102": "Élevage", "2710": "Déchèteries"}


def population():
    lignes = lire_json(BRUT / "population.json")["lignes"]
    annee, pop, communes = max(str(p["exercice"])[:4] for p in lignes), defaultdict(float), defaultdict(set)
    for p in lignes:
        if str(p["exercice"])[:4] == annee:
            pop[str(p["siren_epci"]), p["variable"]] += p["valeur"] or 0
            communes[str(p["siren_epci"])].add(p["code_insee"])
    exiger(communes[T["ncpa"]["siren"]] == COMMUNES, "la liste des communes de NCPA diffère entre l'INSEE et la DGCL")
    return pop, communes


POP, COM = population()


def bio(departement):
    """Tous les opérateurs d'un département."""
    items, total = [], 1
    while len(items) < total:
        r = appeler("https://opendata.agencebio.org/api/gouv/operateurs", {"departements": departement, "nb": 500, "debut": len(items)})
        exiger(r["items"], "Agence Bio : page vide")
        items, total = items + r["items"], r["nbTotal"]
    exiger(len({i["id"] for i in items}) == total, "Agence Bio : doublons ou lignes manquantes")
    return items


def bilan_bio(items):
    """Opérateurs dont un certificat est en cours, avec une adresse active dans le territoire."""
    items = [i for i in {i["id"]: i for i in items}.values() if any(c["etatCertification"] == "ENGAGEE" for c in i["certificats"])]

    def ici(communes):
        return [i for i in items if any(a.get("codeCommune") in communes and a.get("active") for a in i["adressesOperateurs"])]

    def producteurs(liste):
        return sum(any(a["nom"] == "Production" for a in i["activites"]) for i in liste)
    ncpa = ici(COMMUNES)
    exiger(len(ncpa) >= 20, f"Agence Bio : {len(ncpa)} opérateurs, résultat improbable")
    return {"operateurs": len(ncpa), "producteurs": producteurs(ncpa),
            "distributeurs": sum({"Distribution"} <= {a["nom"] for a in i["activites"]} and all(a["nom"] != "Production" for a in i["activites"]) for i in ncpa),
            "vente_directe": sum(bool((i.get("venteAnnuaire") or {}).get("venteParticuliers")) for i in ncpa),
            "communes": {c: len(ici({c})) for c in sorted(COMMUNES)},
            "producteurs_epci": {e["siren"]: producteurs(ici(COM[e["siren"]])) for e in EPCI}}


def batiment():
    """Surface de logement neuve ou issue de bâtiments transformés (Sitadel, hors permis annulés)."""
    p = {"DEP_CODE": "in:14,27", "columns": "DEP_CODE,COMM,ETAT_DAU,DATE_REELLE_AUTORISATION,SURF_HAB_CREEE,SURF_HAB_ISSUE_TRANSFO",
         "withColumnName": "true", "withColumnDescription": "false", "withColumnUnit": "false"}
    url = "https://data.statistiques.developpement-durable.gouv.fr/dido/api/v1/datafiles/8b35affb-55fc-4c1f-915b-7750f974446a/csv?"
    with urllib.request.urlopen(urllib.request.Request(url + urllib.parse.urlencode(p), headers=AGENT), timeout=90) as r:
        corps = r.read()
    corps = gzip.decompress(corps) if corps[:2] == b"\x1f\x8b" else corps
    debut, fin = 2013, date.today().year - 1  # dernière année complète
    lignes = [r for r in csv.DictReader(io.StringIO(corps.decode("utf-8")), delimiter=";")
              if r["ETAT_DAU"] != "4" and debut <= int(r["DATE_REELLE_AUTORISATION"][:4]) <= fin]
    exiger(sum(r["DEP_CODE"] == "14" for r in lignes) > 15000, "Sitadel : fichier incomplet")

    def bilan(selection):
        neuf, transfo = (sum(float(r[k] or 0) for r in selection) for k in ("SURF_HAB_CREEE", "SURF_HAB_ISSUE_TRANSFO"))
        return {"neuf_m2": round(neuf), "transforme_m2": round(transfo), "part": round(100 * transfo / (neuf + transfo), 1)}
    ncpa = [r for r in lignes if r["COMM"] in COMMUNES]
    annees = list(range(debut, fin + 1))
    serie = [bilan([r for r in ncpa if r["DATE_REELLE_AUTORISATION"].startswith(str(a))]) for a in annees]
    return {"debut": debut, "fin": fin, "annees": annees, "serie": serie, "ncpa": bilan(ncpa),
            "calvados": bilan([r for r in lignes if r["DEP_CODE"] == "14"]),
            "epci": {e["siren"]: bilan([r for r in lignes if r["COMM"] in COM[e["siren"]]])["part"] for e in EPCI}}


def logements(siren):
    """Logements par occupation, recensements de l'INSEE."""
    r = appeler("https://api.insee.fr/melodi/data/DS_RP_SERIE_HISTORIQUE", {"GEO": f"EPCI-{siren}", "RP_MEASURE": "DWELLINGS", "maxResult": 200})
    v = defaultdict(dict)
    for o in r["observations"]:
        d = o["dimensions"]
        if d["RP_MEASURE"] == "DWELLINGS":
            v[int(d["TIME_PERIOD"])][d["OCS"]] = o["measures"]["OBS_VALUE_NIVEAU"]["value"]
    annees = [a for a in sorted(v) if a >= 1999]
    for a in annees:
        exiger(abs(v[a]["DW_MAIN"] + v[a]["DW_SEC_DW_OCC"] + v[a]["DW_VAC"] - v[a]["_T"]) < 5, f"logements {a} : la somme ne retrouve pas le total")
    return [{"annee": a, "vacants": round(v[a]["DW_VAC"]), "secondaires": round(v[a]["DW_SEC_DW_OCC"]), "total": round(v[a]["_T"])} for a in annees]


def friches():
    d = appeler("https://www.data.gouv.fr/api/1/datasets/sites-references-dans-cartofriches/")
    url = next(r["url"] for r in d["resources"] if r["format"] == "csv")
    exiger(url.startswith("https://static.data.gouv.fr/"), "Cartofriches : adresse inattendue")
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": AGENT["User-Agent"]}), timeout=90) as r:
        texte = r.read().decode("utf-8")
    dl = ";" if texte[:2000].count(";") > texte[:2000].count(",") else ","
    n = Counter(x["site_statut"] for x in csv.DictReader(io.StringIO(texte), delimiter=dl) if x["comm_insee"] in COMMUNES)
    exiger(set(n) <= {"friche sans projet", "friche avec projet", "friche reconvertie", "friche potentielle"} and sum(n.values()) > 5, f"Cartofriches : statuts inattendus {n}")
    return {"sans_projet": n["friche sans projet"], "avec_projet": n["friche avec projet"], "reconverties": n["friche reconvertie"]}


def installations(codes):
    lignes, page, pages = [], 1, 1
    while page <= pages:
        r = appeler("https://www.georisques.gouv.fr/api/v1/installations_classees", {"code_insee": ",".join(codes), "page": page, "page_size": 100})
        lignes, pages, page = lignes + r["data"], r.get("total_pages") or 1, page + 1
    return lignes


def bilan_installations(lignes):
    """Sites autorisés ou enregistrés en exploitation, classés par activité principale."""
    actifs = [x for x in lignes if x.get("etatActivite") == "En exploitation avec titre"]
    sortie = Counter()
    for x in actifs:
        rubriques = {r.get("numeroRubrique") for r in x.get("rubriques", [])}
        # L'usine passe avant la carrière quand un même site porte les deux
        nom = next((SITES[k] for k in ("3510", "2523", "2552", "2518", "2102", "2710", "2510") if k in rubriques), None)
        exiger(nom, f"installation non classée : rubriques {rubriques}")
        sortie[nom] += 1
    exiger(len(actifs) >= 5, "Géorisques : trop peu d'installations")
    return {"total": len(actifs), "types": dict(sortie.most_common())}


def sirene_voisins():
    """Établissements actifs par activité. Même fichier SIRENE pour tous les territoires."""
    r = appeler("https://public.opendatasoft.com/api/explore/v2.1/catalog/datasets/economicref-france-sirene-v3/exports/json", {
        "select": "codeepcietablissement,activiteprincipaleetablissement,count(*) as n",
        "where": 'etatadministratifetablissement="Actif" and codeepcietablissement in (%s)' % ",".join(f'"{e["siren"]}"' for e in EPCI),
        "group_by": "codeepcietablissement,activiteprincipaleetablissement"})
    return {e["siren"]: Counter({x["activiteprincipaleetablissement"] or "": x["n"] for x in r if x["codeepcietablissement"] == e["siren"]}) for e in EPCI}


def compter(naf, prefixes):
    return sum(n for k, n in naf.items() if k.startswith(tuple(prefixes)))


def classer(naf, groupes, racine):
    sortie = [{"nom": g, "n": compter(naf, p)} for g, p in groupes.items()]
    exiger(sum(x["n"] for x in sortie) == compter(naf, racine), f"activités non classées parmi {racine}")
    return sorted([x for x in sortie if x["n"]], key=lambda x: -x["n"])


def emploi():
    """Salariés du privé par commune, dernière année."""
    lignes = lire_json(BRUT / "urssaf.json")["lignes"]
    annee = max(int(k[-4:]) for k in lignes[0] if k.startswith("effectifs_salaries_"))
    n = Counter({c: 0 for c in COMMUNES})
    for r in lignes:
        exiger(r["code_commune"] in COMMUNES, f"URSSAF : commune inattendue {r['code_commune']}")
        n[r["code_commune"]] += r[f"effectifs_salaries_{annee}"] or 0
    return {"annee": annee, "communes": dict(sorted(n.items()))}


def report(serie):
    """Tonnages collectés à domicile hors ordures, verre, emballages et papiers : ils ont pu passer en déchèterie."""
    papier = {r["annee"]: r["perf_papier_ag"] for r in lire_json(BRUT / "sinoe_performance.json")["lignes"]}
    v = [s["dma_t"] - s["omr_t"] - s["verre_t"] - s["decheterie_t"] - papier[s["annee"]] * s["pop_insee"] / 1000 for s in (serie[0], serie[-1])]
    exiger(min(v) > 0, "les collectes dépassent le total")
    return round(v[0] - v[1])


def vegetaux():
    """Végétaux : tonnes apportées en déchèterie et tonnes de végétaux et biodéchets collectées hors déchèterie, par année.

    La collecte se déduit du tonnage composté. Le ratio « biodéchets » de SINOE ne convient pas : il dépasse le total des collectes concernées
    (947 t en 2025, pour 357 t dans le rapport annuel de NCPA)."""
    texte = (SITE / "data" / "donnees.js").read_text(encoding="utf-8")
    d = json.loads(texte[texte.index("{"):texte.rindex("}") + 1])["dechets"]
    flux, composte = next(f for f in d["flux"] if f["nom"] == "Déchets verts"), {s["annee"]: s["organique"] for s in d["serie"]}
    v = [{"annee": a, "decheterie": round(flux[str(a)]), "domicile": round(composte[a] - flux[str(a)])} for a in d["annees_decheteries"]]
    exiger(min(x["domicile"] for x in v) > 0, "plus de végétaux en déchèterie que de tonnes compostées")
    return v


def main():
    codes = sorted(COMMUNES)
    with ThreadPoolExecutor(12) as pool:
        nouveaux = {"cantines": pool.submit(sources.cantines, COMMUNES), "marches": pool.submit(sources.marches), "cimenterie": pool.submit(sources.dechets_cimenterie), "ecolabel": pool.submit(sources.ecolabel, COMMUNES),
                    "residences": pool.submit(sources.residences_secondaires, COMMUNES), "zones": pool.submit(piliers.zones_activites),
                    "projets": pool.submit(piliers.projets_ademe), "cuma": pool.submit(piliers.cuma), "covoiturage": pool.submit(piliers.covoiturage)}
        f_heb = [pool.submit(sources.hebergements, e["siren"]) for e in EPCI]
        f_bio, f_bat = [pool.submit(bio, d) for d in (14, 27)], pool.submit(batiment)
        f_sir, f_fri = pool.submit(sirene_voisins), pool.submit(friches)
        f_log = [pool.submit(logements, e["siren"]) for e in EPCI]
        f_icpe = [pool.submit(installations, codes[i:i + 10]) for i in range(0, len(codes), 10)]
        operateurs = [i for f in f_bio for i in f.result()]
        b, bat, sir, fri = bilan_bio(operateurs), f_bat.result(), f_sir.result(), f_fri.result()
        log, icpe = [f.result() for f in f_log], bilan_installations([x for f in f_icpe for x in f.result()])
        nouveaux, heb = {k: f.result() for k, f in nouveaux.items()}, [f.result() for f in f_heb]
    exiger(nouveaux["residences"]["annee"] == log[0][-1]["annee"] and abs(nouveaux["residences"]["nombre"] - log[0][-1]["secondaires"]) < 5,
           "résidences secondaires : la somme des communes ne retrouve pas le total")
    texte = (SITE / "data" / "donnees.js").read_text(encoding="utf-8")
    site = json.loads(texte[texte.index("{"):texte.rindex("}") + 1])
    filieres = {f["id"]: f for f in site["economie"]["filieres"]}
    naf = Counter()
    with open(TRAITE / "sirene_agregats.csv", encoding="utf-8") as f:
        for r in csv.DictReader(f, delimiter=";"):
            naf[r["naf_rev2"]] += int(r["etablissements"])

    voisins = []
    for e, lg, h in zip(EPCI, log, heb):
        s, n, dgf = e["siren"], sir[e["siren"]], POP[e["siren"], "Population DGF"]
        insee, agri = POP[s, "Population INSEE"], compter(n, ["01", "03"])
        exiger(dgf >= insee > 5000 and agri > 50, f"{e['nom']} : données incomplètes")
        rep, loc = compter(n, ["95"]), compter(n, LOCATION_BIENS)
        lits = h["hotels"] + h["campings"] + h["collectifs"] + lg[-1]["secondaires"] * sources.LITS_RESIDENCE
        voisins.append({"lits": lits, "lits_100": round(lits / insee * 100), "nom": e["nom"], "reparateurs": rep, "insee": round(rep / insee * 1e4, 1), "dgf": round(rep / dgf * 1e4, 1),
                        "location": loc, "location_insee": round(loc / insee * 1e4, 1), "location_dgf": round(loc / dgf * 1e4, 1),
                        "agricoles": agri, "bio": b["producteurs_epci"][s], "part_bio": round(b["producteurs_epci"][s] / agri * 100, 1),
                        "transforme": bat["epci"][s], "vacants": lg[-1]["vacants"], "part_vacants": round(lg[-1]["vacants"] / lg[-1]["total"] * 100, 1)})
    for cle, champ in (("reparation", "reparateurs"), ("location", "location"), ("agriculture", "agricoles")):
        exiger(abs(voisins[0][champ] - filieres[cle]["etablissements"]) <= 3, f"{cle} : écart avec le fichier SIRENE officiel")
    pret = [x for x in site["lieux"] if "emprunter" in x["gestes"]]
    biblio = sum(bool(re.search(r"biblioth|médiath", x["nom"], re.I)) for x in pret)
    boites = sum(bool(re.search(r"boîte à lire", x["nom"], re.I)) for x in pret)
    exiger(biblio + boites == len(pret), "un lieu de prêt ne concerne pas les livres : revoir le pilier « économie de la fonctionnalité »")
    circuits = sources.circuits_courts(operateurs, EPCI)
    # Les réparateurs situés juste à l'extérieur du territoire comptent aussi
    nouveaux["acces"] = piliers.acces({"reparation": [(x["lat"], x["lon"]) for x in lieux(T)[0] if x["place"] and "reparer" in x["gestes"]],
                                       "circuits": [(x["lat"], x["lon"]) for x in circuits["lieux"] if x["circuit"] != "artisan"]})
    nouveaux["ess"] = piliers.economie_solidaire(site["lieux"])
    e = emploi()
    exiger(abs(sum(e["communes"].values()) - site["economie"]["salaries_total"][-1]) < 1, "l'emploi par commune ne retrouve pas le total")
    del b["producteurs_epci"], bat["epci"]
    d = {"collecte_le": date.today().isoformat(), "bio": b, "batiment": bat, "logements": log[0], "friches": fri, "installations": icpe, "voisins": voisins,
         "agriculture": classer(naf, AGRICULTURE, ["01", "03"]), "location": classer(naf, LOCATION, ["77.1", "77.2", "77.31", "77.32", "77.33", "77.39"]),
         "autres_biens": naf["95.29Z"], "pret": {"bibliotheques": biblio, "boites": boites},
         "recycleries": sum(x["recyclerie"] for x in site["lieux"]), "emploi": e, "report_t": report(site["dechets"]["serie"]),
         "hebergements": heb[0], "vegetaux": vegetaux(), "circuits": circuits, **nouveaux}
    ecrire(SITE / "data" / "complement.js", "window.COMPLEMENT=" + json.dumps(d, ensure_ascii=False) + ";\n")
    ecrire_csv("themes_comparaison.csv", [{"territoire": v["nom"], "etablissements_agricoles_et_peche": v["agricoles"], "producteurs_bio": v["bio"],
                                           "bio_pour_100_etablissements": v["part_bio"], "logement_issu_de_transformation_pct": v["transforme"],
                                           "logements_vacants": v["vacants"], "logements_vacants_pct": v["part_vacants"], "loueurs_de_biens": v["location"],
                                           "loueurs_pour_10000_hab_insee": v["location_insee"], "loueurs_pour_10000_hab_dgf": v["location_dgf"],
                                           "reparateurs": v["reparateurs"], "reparateurs_pour_10000_hab_insee": v["insee"],
                                           "reparateurs_pour_10000_hab_dgf": v["dgf"], "lits_touristiques": v["lits"],
                                           "lits_touristiques_pour_100_hab_insee": v["lits_100"]} for v in voisins])
    ecrire_csv("themes_communes.csv", [{"code": c["code"], "commune": c["nom"], "operateurs_bio": b["communes"][c["code"]],
                                        "residences_secondaires_pct": nouveaux["residences"]["communes"][c["code"]],
                                        f"salaries_prives_{e['annee']}": round(e["communes"][c["code"]])} for c in site["communes"]])
    ecrire_csv("cimenterie_dechets.csv", nouveaux["cimenterie"])
    ecrire_csv("vegetaux.csv", d["vegetaux"])
    ecrire_csv("zones_activites.csv", [{"zone": z["nom"], "commune": z["ville"], "etablissements_hors_immobilier": z["etablissements"], "employeurs": z["employeurs"], **z["secteurs"]} for z in nouveaux["zones"]])
    ecrire_csv("projets_ademe.csv", [{"annee": p["annee"], "beneficiaire": p["nom"], "commune": p["ville"], "projet": p["titre"], "montant_eur": p["montant"]} for p in nouveaux["projets"]])
    ecrire_csv("economie_solidaire.csv", [{"nom": s["nom"], "commune": s["ville"], "pilier": s["pilier"], "activite": s["texte"]} for s in nouveaux["ess"]["retenues"]])
    ecrire_csv("circuits_courts.csv", [{"nom": l["nom"], "categorie": l["circuit"], "adresse": l["adresse"], "commune": l["ville"], "lat": l["lat"], "lon": l["lon"],
                                        "position_approximative": "oui" if l["approx"] else "non", "produits": l["produits"], "quand": l["quand"],
                                        "certifie_bio": "oui" if l["bio"] else "non", "sources": l["sources"]} for l in d["circuits"]["lieux"]])
    print(f"Thèmes : {b['operateurs']} opérateurs bio, {icpe['total']} installations classées, {len(voisins)} territoires comparés")


if __name__ == "__main__":
    main()
