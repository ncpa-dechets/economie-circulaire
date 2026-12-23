"""Étape 2 : calcule les indicateurs à partir de data/raw/ et data/processed/, et écrit les données du site.

Produit site/data/donnees.js (lu par la page) et site/data/csv/*.csv (téléchargeables).
Usage : python scripts/calculer.py
"""
import csv
import io
import json
import math
import re
import statistics
from collections import Counter, defaultdict

from commun import BRUT, CONFIG, SITE, TRAITE, ecrire, lire_json

BLOCS_DESTINATION = {
    "Valorisation matière": "matiere",
    "Valorisation organique": "organique",
    "Incinération avec récupération d'énergie": "energie",
    "Stockage": "stockage",
    "Stockage pour inertes": "stockage",
    "Incinération sans récupération d'énergie": "autre",
    "Non précisé": "autre",
}


# ---------- fonctions pures (couvertes par tests/) ----------

def distance_km(lat1, lon1, lat2, lon2):
    """Distance à vol d'oiseau (formule de haversine)."""
    a, b = math.radians(lat1), math.radians(lat2)
    h = math.sin((b - a) / 2) ** 2 + math.cos(a) * math.cos(b) * math.sin(math.radians(lon2 - lon1) / 2) ** 2
    return 2 * 6371.0 * math.asin(math.sqrt(h))


def dans_filiere(naf, filiere):
    """Vrai si le code NAF (avec ou sans point) commence par un des préfixes de la filière, hors exclusions."""
    code = naf.replace(".", "")
    commence = lambda liste: any(code.startswith(p.replace(".", "")) for p in liste)
    return commence(filiere["naf"]) and not commence(filiere.get("sauf", []))


def kg_par_habitant(tonnes, population):
    return round(tonnes * 1000 / population, 1) if tonnes is not None and population else None


def famille_principale(gestes, config, type_lieu=""):
    """Une seule couleur par lieu : la réparation prime sur le réemploi, qui prime sur le tri.

    Une borne ou une déchèterie reste un point de tri, même si la base ADEME y associe le geste « donner ».
    """
    if type_lieu.startswith("pav_") or type_lieu == "decheterie":
        return "trier"
    familles = {config["gestes"][g]["famille"] for g in gestes}
    return next((f for f in ("reparer", "reemployer", "trier") if f in familles), None)


def groupe_objet(code, config):
    for groupe, codes in config["objets"].items():
        if code in codes:
            return groupe
    return next((g for motif, g in config["objets_par_motif"].items() if motif in code), None)


def dans_polygone(lat, lon, geometrie):
    """Vrai si le point est à l'intérieur. Les trous sont pris en compte."""
    polygones = geometrie["coordinates"] if geometrie["type"] == "MultiPolygon" else [geometrie["coordinates"]]
    dedans = False
    for polygone in polygones:
        for anneau in polygone:
            for (x1, y1), (x2, y2) in zip(anneau, anneau[1:]):
                if (y1 > lat) != (y2 > lat) and lon < (x2 - x1) * (lat - y1) / (y2 - y1) + x1:
                    dedans = not dedans
    return dedans


def dans_sa_commune(lat, lon, geometrie, marge_km=1.0):
    """Vrai si le point est dans la commune ou à moins de marge_km de son contour."""
    polygones = geometrie["coordinates"] if geometrie["type"] == "MultiPolygon" else [geometrie["coordinates"]]
    return dans_polygone(lat, lon, geometrie) or min(distance_km(lat, lon, y, x) for p in polygones for a in p for x, y in a) <= marge_km


def nettoyer_nom(texte):
    """Remet en casse lisible les textes saisis tout en majuscules ; les sigles entre parenthèses sont gardés."""
    texte = re.sub(r"\s+", " ", (texte or "").strip())
    if not re.search(r"[A-ZÀ-Ý]{4}", texte) or re.search(r"[a-zà-ÿ]{3}", re.sub(r"\(.*?\)", "", texte)):
        return texte
    petits = {"de", "du", "des", "la", "le", "les", "et", "en", "sur", "sous", "au", "aux", "à"}
    def mot(m):
        i, brut_ = m.start(), m[0]
        if i and texte[i - 1] == "(":
            return brut_
        bas = brut_.lower()
        if i and bas in petits or len(bas) == 1 and texte[i + 1:i + 2] == "'" and i:
            return bas
        return bas.capitalize()
    return re.sub(r"[^\W_]+", mot, texte)


# ---------- lecture ----------

def brut(nom):
    return lire_json(BRUT / f"{nom}.json")["lignes"]


def populations():
    """(siren, année) -> populations INSEE et DGF sommées sur les communes, et détail communal."""
    epci, commune = defaultdict(Counter), defaultdict(dict)
    for r in brut("population"):
        cle = "dgf" if r["variable"] == "Population DGF" else "insee"
        epci[r["siren_epci"], int(r["exercice"])][cle] += int(r["valeur"] or 0)
        commune[r["code_insee"], int(r["exercice"])][cle] = int(r["valeur"] or 0)
    return epci, commune


# ---------- blocs d'indicateurs ----------

def dechets(ter, epci):
    ncpa = ter["ncpa"]
    dep = {(r["c_acteur"], r["annee"]): r for r in brut("sinoe_departement")}
    serie = {}
    for (acteur, annee), r in dep.items():
        if acteur == ncpa["sinoe"] and annee >= 2017:
            serie[annee] = {
                "dma_t": r["tonnage_dma_dg"], "omr_t": r["tonnage_omr"], "verre_t": r["tonnage_verre"],
                "decheterie_t": r["tonnage_dechet_dg"], "pop_insee": r["pop_dma_dg"],
                "matiere": r["tonnage_valo_mat_dg"], "organique": r["tonnage_valo_org_dg"], "energie": r["tonnage_valo_enr_dg"],
                "stockage": r["tonnage_stock_dg"] + r["tonnage_stock_inerte_dg"],
                "autre": r["tonnage_np_dg"] + r["tonnage_inc_dg"], "source": "synthèse"}

    # Les années plus récentes que la synthèse ne sont publiées que dans SINOE V3
    dernier = max(serie)
    v3 = Counter()
    for r in brut("sinoe_origine"):
        v3[r["annee"]] += r["dma1_ag"]
    perf = {r["annee"]: r for r in brut("sinoe_performance")}
    dest = defaultdict(Counter)
    for r in brut("sinoe_destination"):
        dest[r["annee"]][BLOCS_DESTINATION[r["libelle_regroupement_service_destination"]]] += r["dma4_ag"] or 0
    dech = Counter()
    for r in brut("sinoe_decheteries"):
        dech[r["annee"]] += r["d16"] or 0
    for annee in sorted(a for a in v3 if a > dernier):
        pop = round(v3[annee] * 1000 / perf[annee]["perf_dma_ag"])
        serie[annee] = {"dma_t": v3[annee], "omr_t": perf[annee]["perf_omr_ag"] * pop / 1000,
                        "verre_t": perf[annee]["perf_verre_ag"] * pop / 1000, "decheterie_t": dech[annee], "pop_insee": pop,
                        **{k: dest[annee][k] for k in ("matiere", "organique", "energie", "stockage", "autre")}, "source": "V3"}
    for annee, s in serie.items():
        dgf = epci[ncpa["siren"], annee]["dgf"] or None
        s.update(annee=annee, pop_dgf=dgf, dma_insee=kg_par_habitant(s["dma_t"], s["pop_insee"]),
                 dma_dgf=kg_par_habitant(s["dma_t"], dgf), omr_insee=kg_par_habitant(s["omr_t"], s["pop_insee"]),
                 omr_dgf=kg_par_habitant(s["omr_t"], dgf), verre_insee=kg_par_habitant(s["verre_t"], s["pop_insee"]))
        for k in ("dma_t", "omr_t", "verre_t", "decheterie_t", "matiere", "organique", "energie", "stockage", "autre"):
            s[k] = round(s[k])

    # Comparaison : dernière année où tous les territoires ont une valeur et une population DGF
    tous = [ncpa, *ter["comparaison"]]
    commune_a_tous = [a for a in sorted(serie) if all((t["sinoe"], a) in dep and epci[t["siren"], a]["dgf"] for t in tous)]
    an = commune_a_tous[-1]
    comparaison = [{"nom": t["nom"], "insee": kg_par_habitant(dep[t["sinoe"], an]["tonnage_dma_dg"], dep[t["sinoe"], an]["pop_dma_dg"]),
                    "dgf": kg_par_habitant(dep[t["sinoe"], an]["tonnage_dma_dg"], epci[t["siren"], an]["dgf"]),
                    "pop_sinoe": dep[t["sinoe"], an]["pop_dma_dg"], "pop_insee": epci[t["siren"], an]["insee"]} for t in tous]
    t1 = [r["ratio_dma_dg"] for r in brut("sinoe_touristiques") if r["annee"] == an and r.get("ratio_dma_dg")]

    flux, sites = defaultdict(Counter), defaultdict(Counter)
    for r in brut("sinoe_decheteries"):
        t = r["d16"] or 0
        flux[r["libelle_regroupement_dechet"]][r["annee"]] += t
        nom = r["libelle_service"]
        site = ("Périers-en-Auge, professionnels" if re.search(r"\bpro\b", nom, re.I) else "Périers-en-Auge" if "riers" in nom
                else "Bréville-les-Monts" if "Bréville" in nom else "Merville-Franceville" if "Merville" in nom
                else "Varaville (point de dépôt)")
        sites[site][r["annee"]] += t
    annees = sorted(dech)
    couts = [{"annee": r["annee"], "eur_insee": r["cout_habitant"], "eur_dgf": round(r["cout"] / epci[ncpa["siren"], r["annee"]]["dgf"], 1),
              "eur_tonne": r["cout_tonne"], "total": r["cout"]}
             for r in brut("sinoe_couts") if r["colonne_synthese"] == "Coût aidé HT" and r["libelle_colonne"] == "Flux de déchets"]
    sinoe = {r["annee"]: r for r in brut("sinoe_refus")}
    rapport = {int(a): t for a, t in lire_json(CONFIG / "reperes.json")["refus_de_tri"]["taux"].items()}
    refus = [{"annee": a, "tonnes": sinoe.get(a, {}).get("tonnage_total"), "taux": sinoe.get(a, {}).get("taux_entree_centre_tri") or rapport.get(a)} for a in sorted({*sinoe, *rapport})]
    detail = lambda d: sorted(({"nom": k, **{str(a): round(v[a], 1) for a in annees}} for k, v in d.items()),
                              key=lambda r: -r[str(annees[-1])])
    return {"serie": [serie[a] for a in sorted(serie)], "annee_comparaison": an, "comparaison": comparaison,
            "touristiques": {"mediane": round(statistics.median(t1), 1), "nombre": len(t1)},
            "annees_decheteries": annees, "flux": detail(flux), "sites": detail(sites),
            "couts": sorted(couts, key=lambda c: c["annee"]), "refus": refus,
            "_controle_v3": {str(a): round(v3[a]) for a in v3}, "_controle_dest": {str(a): round(sum(dest[a].values())) for a in dest}}


def economie():
    filieres = lire_json(CONFIG / "filieres.json")["filieres"]
    with open(TRAITE / "sirene_agregats.csv", encoding="utf-8", newline="") as f:
        sirene = list(csv.DictReader(f, delimiter=";"))
    urssaf = brut("urssaf")
    annees = sorted(int(m[1]) for m in (re.fullmatch(r"effectifs_salaries_(\d{4})", k) for k in urssaf[0]) if m)
    resultat = []
    for f in filieres:
        ici = [r for r in sirene if dans_filiere(r["naf_rev2"], f)]
        la = [r for r in urssaf if dans_filiere(r["code_ape"], f)]
        resultat.append({"id": f["id"], "nom": f["nom"], "groupe": f["groupe"],
                         "etablissements": sum(int(r["etablissements"]) for r in ici), "employeurs": sum(int(r["employeurs"]) for r in ici),
                         "salaries": None if "sans_emploi" in f else [sum(r[f"effectifs_salaries_{a}"] or 0 for r in la) for a in annees]})
    par_commune = {f["id"]: Counter() for f in filieres}
    for f in filieres:
        for r in sirene:
            if dans_filiere(r["naf_rev2"], f):
                par_commune[f["id"]][r["code_commune"]] += int(r["etablissements"])
    return ({"annees": annees, "filieres": resultat, "salaries_total": [sum(r[f"effectifs_salaries_{a}"] or 0 for r in urssaf) for a in annees],
             "etablissements_total": sum(int(r["etablissements"]) for r in sirene),
             "employeurs_total": sum(int(r["employeurs"]) for r in sirene)}, par_commune)


def lieux(ter):
    """Lieux de NCPA à afficher, et tous les lieux de l'emprise pour les distances."""
    config, tous, inconnus = lire_json(CONFIG / "lieux.json"), [], Counter()
    contours = {f["properties"]["code_insee"]: f for f in lire_json(CONFIG / "communes.geojson")["features"]}
    noms = {code: f["properties"]["nom"] for code, f in contours.items()}
    # Les deux requêtes se recouvrent : l'identifiant évite les doublons
    for r in {r["identifiant"]: r for r in brut("acteurs") + brut("acteurs_ncpa")}.values():
        if r.get("latitude") is None or r.get("longitude") is None:
            continue
        propositions = json.loads(r.get("propositions_de_services") or "[]")
        gestes = {p["action"]: p.get("sous_categories") or [] for p in propositions}
        ici = r.get("code_epci") == ter["ncpa"]["siren"]
        groupes = set()
        for codes in gestes.values():
            for c in codes:
                g = groupe_objet(c, config)
                groupes.add(g)
                if g is None and ici:
                    inconnus[f"objet {c}"] += 1
        if ici and r["type_dacteur"] not in config["types"]:
            inconnus[f"type {r['type_dacteur']}"] += 1
        site_web = r.get("site_web") or ""
        place = not ici or dans_sa_commune(r["latitude"], r["longitude"], contours[r["code_commune"]]["geometry"])
        nom = nettoyer_nom(r.get("nom_commercial") or r["nom"])
        nom = next((v for debut, v in config["noms_remplaces"].items() if nom.lower().startswith(debut)), nom)
        tous.append({"id": r["identifiant"], "nom": nom,
                     "type": config["types"].get(r["type_dacteur"], r["type_dacteur"]), "adresse": nettoyer_nom(r.get("adresse")),
                     "commune": r.get("code_commune"), "ville": noms.get(r.get("code_commune")) or nettoyer_nom(r.get("ville")), "lat": round(r["latitude"], 5), "lon": round(r["longitude"], 5),
                     "gestes": [g for g in config["gestes"] if g in gestes], "famille": famille_principale(gestes, config, r["type_dacteur"]),
                     "objets": [g for g in config["objets"] if g in groupes], "bonus": bool(r.get("propose_le_bonus_reparation")),
                     "web": site_web if site_web.startswith(("https://", "http://")) else "", "maj": r.get("date_de_derniere_modification"),
                     "recyclerie": "recyclerie" in (r.get("type_de_services") or ""), "place": place, "ncpa": ici})
    return tous, dict(inconnus)


def communes(ter, pop_commune, tous_lieux, par_commune):
    noms = {f["properties"]["code_insee"]: f["properties"]["nom"] for f in lire_json(CONFIG / "communes.geojson")["features"]}
    an = max(a for c, a in pop_commune if c in noms)
    resultat = []
    for r in brut("communes"):
        lon, lat = r["mairie"]["coordinates"]
        ici = [l for l in tous_lieux if l["ncpa"] and l["commune"] == r["code"]]
        def proche(test):
            d, l = min(((distance_km(lat, lon, l["lat"], l["lon"]), l) for l in tous_lieux if l["place"] and test(l)), key=lambda x: x[0])
            return {"km": round(d, 1), "nom": l["nom"], "ville": l["ville"], "ncpa": l["ncpa"]}
        p = pop_commune[r["code"], an]
        resultat.append({"code": r["code"], "nom": noms[r["code"]], "pop": p["insee"], "dgf": p["dgf"], "lieux": len(ici),
                         "reparer": sum("reparer" in l["gestes"] for l in ici), "trier": sum(l["famille"] == "trier" for l in ici),
                         "sirene_reparation": par_commune["reparation"][r["code"]],
                         "reparateur": proche(lambda l: "reparer" in l["gestes"]), "recyclerie": proche(lambda l: l["recyclerie"])})
    return an, sorted(resultat, key=lambda c: c["nom"])


# ---------- sorties ----------

def ecrire_csv(nom, lignes):
    champs = list(dict.fromkeys(k for l in lignes for k in l))
    texte = lambda v: "" if v is None else str(v).replace(".", ",") if isinstance(v, float) else " | ".join(v) if isinstance(v, list) else v
    s = io.StringIO()
    w = csv.writer(s, delimiter=";", lineterminator="\r\n")
    w.writerow(champs)
    w.writerows([texte(l.get(c)) for c in champs] for l in lignes)
    ecrire(SITE / "data" / "csv" / nom, "\ufeff" + s.getvalue())


def main():
    ter = lire_json(CONFIG / "territoires.json")
    epci, pop_commune = populations()
    d = dechets(ter, epci)
    eco, par_commune = economie()
    tous, inconnus = lieux(ter)
    an_pop, com = communes(ter, pop_commune, tous, par_commune)
    config = lire_json(CONFIG / "lieux.json")
    visibles = sorted(({k: v for k, v in l.items() if k != "ncpa"} for l in tous if l["ncpa"]), key=lambda l: (l["ville"], l["nom"], l["id"]))
    collecte = {p.stem: lire_json(p)["collecte_le"] for p in BRUT.glob("*.json")}
    donnees = {
        "collecte_le": max(collecte.values()), "sirene_au": lire_json(TRAITE / "sirene_meta.json")["donnees_au"], "annee_population": an_pop,
        "dechets": d, "economie": eco, "communes": com, "lieux": visibles, "normandie": lire_json(CONFIG / "reperes.json")["dma_normandie"],
        "libelles": {"gestes": config["gestes"], "familles": config["familles"], "objets": list(config["objets"])},
        "controle": {"libelles_inconnus": inconnus, "pop_epci_insee": epci[ter["ncpa"]["siren"], an_pop]["insee"]},
        "contours": lire_json(CONFIG / "communes.geojson"),
    }
    compact = json.dumps(donnees, ensure_ascii=False, separators=(",", ":"), sort_keys=False).replace("</", "<\\/")
    ecrire(SITE / "data" / "donnees.js", f"window.DONNEES={compact};\n")

    ecrire_csv("dechets_serie.csv", [{k: v for k, v in s.items() if k != "source"} for s in d["serie"]])
    ecrire_csv("dechets_comparaison.csv", [{"annee": d["annee_comparaison"], "territoire": c["nom"], "kg_hab_insee": c["insee"], "kg_hab_dgf": c["dgf"]} for c in d["comparaison"]])
    ecrire_csv("decheteries_flux.csv", d["flux"])
    ecrire_csv("decheteries_sites.csv", d["sites"])
    ecrire_csv("couts.csv", d["couts"])
    ecrire_csv("filieres.csv", [{"filiere": f["nom"], "etablissements": f["etablissements"], "employeurs": f["employeurs"],
                                 **{f"salaries_{a}": f["salaries"][i] if f["salaries"] else None for i, a in enumerate(eco["annees"])}} for f in eco["filieres"]])
    ecrire_csv("communes.csv", [{**{k: v for k, v in c.items() if not isinstance(v, dict)}, "reparateur_km": c["reparateur"]["km"],
                                 "recyclerie_km": c["recyclerie"]["km"], "recyclerie_nom": c["recyclerie"]["nom"], "recyclerie_ville": c["recyclerie"]["ville"]} for c in com])
    ecrire_csv("lieux.csv", [{k: l[k] for k in ("nom", "type", "adresse", "ville")} |
                            {"lat": l["lat"] if l["place"] else None, "lon": l["lon"] if l["place"] else None} |
                            {k: l[k] for k in ("gestes", "objets", "web", "maj")} for l in visibles])
    print(f"  ok     {len(d['serie'])} années de déchets, {len(eco['filieres'])} filières, {len(com)} communes, {len(visibles)} lieux")


if __name__ == "__main__":
    main()
