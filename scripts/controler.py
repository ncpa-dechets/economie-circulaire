"""Étape 3 : contrôle les données du site. Une ERREUR bloque la publication, une ALERTE est seulement signalée.

Usage : python scripts/controler.py
"""
import json
import os
import re
import subprocess
import sys
from datetime import date

from commun import CONFIG, RACINE, SITE, lire_json

EN_CI = os.environ.get("GITHUB_ACTIONS") == "true"
CHEMIN = "site/data/donnees.js"
erreurs = 0


def charger(texte):
    return json.loads(texte.strip().removeprefix("window.DONNEES=").removesuffix(";"))


def verifier(condition, message, bloquant=True):
    global erreurs
    if condition:
        print(f"  ok      {message}")
        return
    erreurs += bloquant
    print(f"::{'error' if bloquant else 'warning'}::{message}" if EN_CI else f"  {'ERREUR ' if bloquant else 'ALERTE '} {message}")


def ecart(a, b):
    return abs(a - b) / b if b else float("inf")


def controler(d, texte, precedent=None):
    codes = {f["properties"]["code_insee"] for f in d["contours"]["features"]}
    ter = lire_json(CONFIG / "territoires.json")
    # --- communes
    com = d["communes"]
    verifier(len(com) == ter["ncpa"]["nb_communes"] and {c["code"] for c in com} == codes, "38 communes, identiques aux contours")
    verifier(sum(c["pop"] for c in com) == d["controle"]["pop_epci_insee"], "somme des communes = population de l'intercommunalité")
    verifier(all(c["dgf"] >= c["pop"] > 0 for c in com), "population DGF au moins égale à la population INSEE")
    verifier(all(0 <= c[k]["km"] < 30 for c in com for k in ("reparateur", "recyclerie")), "distances plausibles (moins de 30 km)")
    # --- déchets
    s = d["dechets"]["serie"]
    ans = [x["annee"] for x in s]
    verifier(ans == list(range(2017, ans[-1] + 1)) and ans[-1] >= 2025, f"série de déchets continue de 2017 à {ans[-1]}")
    dest = lambda x: sum(x[k] for k in ("matiere", "organique", "energie", "stockage", "autre"))
    verifier(all(ecart(dest(x), x["dma_t"]) < .01 for x in s), "destinations = tonnage total (à 1 % près)")
    verifier(all(800 < x["dma_insee"] < 1400 and 200 < x["omr_insee"] < 500 for x in s), "ratios de déchets dans les bornes attendues")
    verifier(all(x["dma_dgf"] for x in s if x["annee"] >= 2018), "ratio par habitant DGF présent depuis 2018")
    v3 = d["dechets"]["_controle_v3"]
    verifier(all(ecart(x["dma_t"], v3[str(x["annee"])]) < .01 for x in s if str(x["annee"]) in v3), "SINOE synthèse et SINOE V3 concordent (à 1 % près)")
    dv = {a: sum(f[str(a)] for f in d["dechets"]["flux"]) for a in d["dechets"]["annees_decheteries"]}
    si = {a: sum(f[str(a)] for f in d["dechets"]["sites"]) for a in dv}
    verifier(all(ecart(dv[a], si[a]) < .001 for a in dv), "déchèteries : total par flux = total par site")
    verifier(all(ecart(dv[x["annee"]], x["decheterie_t"]) < .01 for x in s if x["annee"] in dv), "déchèteries : le détail concorde avec la série (à 1 % près)")
    cp = d["dechets"]["comparaison"]
    verifier(len(cp) == 1 + len(ter["comparaison"]) and all(c["insee"] and c["dgf"] for c in cp), "tous les territoires de comparaison ont leurs deux ratios")
    verifier(all(ecart(c["pop_sinoe"], c["pop_insee"]) < .05 for c in cp), "populations SINOE et OFGL cohérentes (à 5 % près) : même périmètre")
    verifier(d["normandie"]["annee"] == d["dechets"]["annee_comparaison"], "le repère normand porte sur l'année comparée", False)
    verifier(len(d["dechets"]["couts"]) >= 4, "au moins 4 années de coûts")
    # --- économie
    e = d["economie"]
    verifier(9000 < e["etablissements_total"] < 10500, f"SIRENE : {e['etablissements_total']} établissements actifs, ordre de grandeur attendu")
    verifier(all(f["etablissements"] >= f["employeurs"] > 0 for f in e["filieres"]), "chaque filière a des établissements et des employeurs")
    verifier(all(len(f["salaries"]) == len(e["annees"]) for f in e["filieres"] if f["salaries"]), "séries d'emploi complètes")
    # --- lieux
    lx = d["lieux"]
    pts = [p for f in d["contours"]["features"] for poly in f["geometry"]["coordinates"] for ring in poly for p in ring] if d["contours"]["features"][0]["geometry"]["type"] == "MultiPolygon" else []
    x0, x1, y0, y1 = min(p[0] for p in pts) - .02, max(p[0] for p in pts) + .02, min(p[1] for p in pts) - .02, max(p[1] for p in pts) + .02
    verifier(len({l["id"] for l in lx}) == len(lx) >= 200, f"{len(lx)} lieux, sans identifiant en double")
    verifier(all(l["commune"] in codes for l in lx), "chaque lieu est rattaché à une commune de NCPA")
    dehors = [l["nom"] for l in lx if l["place"] and not (x0 <= l["lon"] <= x1 and y0 <= l["lat"] <= y1)]
    verifier(not dehors, f"lieux situés dans l'emprise du territoire {dehors or ''}")
    ecartes = [l["nom"] for l in lx if not l["place"]]
    verifier(len(ecartes) <= .05 * len(lx), f"{len(ecartes)} lieu(x) mal géolocalisé(s) à la source, écartés de la carte (5 % au plus)")
    verifier(all(l["famille"] and l["gestes"] for l in lx), "chaque lieu a au moins un geste connu")
    verifier(not d["controle"]["libelles_inconnus"], f"tous les codes ADEME ont un libellé {d['controle']['libelles_inconnus'] or ''}")
    # --- données personnelles
    publie = re.sub(r'https?://[^"]*', "", texte)
    publie += "".join(p.read_text(encoding="utf-8") for p in (SITE / "data" / "csv").glob("*.csv"))
    verifier(not re.search(r"(?<![\d.])\d{14}(?![\d.])", publie), "aucun SIRET dans les données publiées")
    verifier(not re.search(r"(?<![\d.,])0[1-9](?:[ .]?\d{2}){4}(?!\d)", publie) and not re.search(r"[\w.]+@[\w-]+\.\w+", publie), "ni téléphone ni adresse électronique")
    verifier(len(texte) < 1_500_000, f"fichier de données léger ({len(texte) // 1000} ko)")
    # --- fraîcheur et rupture par rapport à la version publiée
    age = (date.today() - date.fromisoformat(d["collecte_le"])).days
    verifier(age <= 120, f"données collectées il y a {age} jour(s)", False)
    if precedent:
        verifier(len(lx) >= .8 * len(precedent["lieux"]), "pas de chute de plus de 20 % du nombre de lieux")
        avant = {x["annee"]: x["dma_t"] for x in precedent["dechets"]["serie"]}
        verifier(all(ecart(x["dma_t"], avant[x["annee"]]) < .05 for x in s if x["annee"] in avant), "années passées stables (à 5 % près)", False)


def main():
    texte = (RACINE / CHEMIN).read_text(encoding="utf-8")
    r = subprocess.run(["git", "show", f"HEAD:{CHEMIN}"], cwd=RACINE, capture_output=True)
    controler(charger(texte), texte, charger(r.stdout.decode("utf-8")) if r.returncode == 0 else None)
    print(f"\n{erreurs} erreur(s)")
    sys.exit(1 if erreurs else 0)


if __name__ == "__main__":
    main()
