"""Dernière étape : contrôle les données du site. Une ERREUR bloque la publication, une ALERTE est seulement signalée.

Usage : python scripts/controler.py
"""
import json
import os
import re
import subprocess
import sys
from datetime import date

import indicateurs
from commun import CONFIG, RACINE, SITE, lire_json

EN_CI = os.environ.get("GITHUB_ACTIONS") == "true"
CHEMIN = "site/data/donnees.js"
CHEMIN_THEMES = "site/data/complement.js"
CHEMIN_RETOURS, CHEMIN_TEXTES = "site/assets/retours.js", "site/assets/piliers.js"
erreurs = 0


def charger(texte):
    return json.loads(texte[texte.index("{"):texte.rindex("}") + 1])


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


def controler_retours(r, textes):
    """Exemples d'autres territoires (assets/retours.js) : chacun a un lieu, une date et une source, et chaque pilier en a au moins trois."""
    piliers, exemples = set(re.findall(r'\{ id: "(\w+)", axe:', textes)), [x for l in r["exemples"].values() for x in l]
    champs = {"lieu", "ou", "annee", "action", "resultat", "source", "lien"}
    verifier(len(piliers) == 7 and set(r["exemples"]) == piliers and all(len(l) >= 3 for l in r["exemples"].values()), "retours d'expérience : sept piliers, au moins trois exemples chacun")
    verifier(all(set(x) == champs and all(x.values()) for x in exemples), "retours d'expérience : lieu, date, action, résultat et source renseignés")
    verifier(all(2015 <= x.get("annee", 0) <= date.today().year for x in exemples), "retours d'expérience : de 2015 à aujourd'hui")
    liens = [x.get("lien", "") for x in [*exemples, *(d for d in r["documents"].values() if "interne" not in d["nom"]), r["ecologie_industrielle"]]]
    verifier(all(re.fullmatch(r"https://[\w.-]+/\S+", l) for l in liens), f"retours d'expérience : {len(liens)} liens complets")
    mois = r["biodechets"]["mois"]
    rangs = [int(m[:4]) * 12 + int(m[5:]) for m, _ in mois]
    verifier(rangs == list(range(rangs[0], rangs[0] + len(mois))) and all(kg > 0 for _, kg in mois) and r["biodechets"]["compost_t"] < sum(kg for _, kg in mois) / 1000,
             f"biodéchets : {len(mois)} mois de suite, {sum(kg for _, kg in mois) / 1000:.1f} tonnes")
    # Pages en quatre volets : actions engagées et renvois des pistes vers les exemples
    for bloc in re.split(r'\n    (?=\{ id: ")', textes)[1:]:
        pilier = re.match(r'\{ id: "(\w+)"', bloc)[1]
        actions = re.findall(r'\{ statut: "(\w+)", titre: "[^"]+", texte: "[^"]+", porteur: "[^"]+", doc: "(\w+)"(?:, page: ([1-9]\d*))? \}', bloc)
        verifier("engage: [" in bloc and actions and len(actions) == bloc.count("{ statut:") and all(s in ("place", "prevu", "envisage") and d in r["documents"] and bool(page) == r["documents"][d].get("lien", "").endswith(".pdf") for s, d, page in actions),
                 f"{pilier} : {len(actions)} actions engagées, chacune avec statut, porteur et source (la page si c'est un PDF)")
        renvois = set(re.findall(r'\{ exemple: "([^"]+)" \}', bloc))
        verifier(renvois <= {x.get("lieu") for x in r["exemples"].get(pilier, [])}, f"{pilier} : chaque piste renvoie vers un exemple existant")


def controler_themes(d, site, texte):
    """Cohérence des chiffres des sept piliers, puis des constats affirmés dans les textes de assets/piliers.js."""
    ter, codes = lire_json(CONFIG / "territoires.json"), {c["code"] for c in site["communes"]}
    v, filieres = d["voisins"], {f["id"]: f for f in site["economie"]["filieres"]}
    moi, autres = v[0], v[1:]
    verifier([x["nom"] for x in v] == [ter["ncpa"]["nom"], *(t["nom"] for t in ter["comparaison"])], "piliers : tous les territoires comparés sont présents")
    verifier(all(set(d[k]["communes"]) == codes for k in ("bio", "emploi")), "piliers : 38 communes pour le bio et l'emploi")
    verifier(abs(sum(d["emploi"]["communes"].values()) - site["economie"]["salaries_total"][-1]) < 1, "piliers : emploi par commune = total du territoire")
    verifier(all(abs(moi[c] - filieres[f]["etablissements"]) <= 3 for f, c in (("reparation", "reparateurs"), ("location", "location"), ("agriculture", "agricoles"))),
             "piliers : effectifs proches du fichier SIRENE officiel")
    verifier(sum(x["n"] for x in d["agriculture"]) == filieres["agriculture"]["etablissements"], "piliers : activités agricoles = total de la filière")
    verifier(d["bio"]["producteurs"] <= d["bio"]["operateurs"] and moi["bio"] == d["bio"]["producteurs"], "piliers : producteurs bio cohérents")
    verifier(d["batiment"]["annees"] == list(range(d["batiment"]["debut"], d["batiment"]["fin"] + 1)), "piliers : série des permis continue")
    verifier(not re.search(r"\d{14}|@|siret|gerant|telephone", texte, re.I), "piliers : aucune donnée personnelle")
    cim, veg, can, mar, res = d["cimenterie"], d["vegetaux"], d["cantines"], d["marches"], d["residences"]
    verifier([x["annee"] for x in cim] == list(range(2017, cim[-1]["annee"] + 1)), "piliers : série de la cimenterie continue depuis 2017")
    verifier([x["annee"] for x in veg] == site["dechets"]["annees_decheteries"], "piliers : végétaux, mêmes années que les déchèteries")
    verifier(can["recensees"] >= can["declarees"] >= can["objectif_bio"] >= 0, "piliers : effectifs des cantines cohérents")
    verifier(sum(x["total"] for x in mar["annees"]) == mar["total"] == sum(mar["types"].values()) >= mar["avec_mention"], "piliers : marchés, le détail retrouve le total")
    verifier(set(res["communes"]) == codes and all(0 <= x <= 100 for x in res["communes"].values()), "piliers : résidences secondaires dans 38 communes")
    verifier(abs(res["nombre"] - d["logements"][-1]["secondaires"]) < 5, "piliers : résidences secondaires, communes = total du territoire")
    cc = d["circuits"]
    lx, ra = cc["lieux"], cc["recensement"]
    fermes = [l for l in lx if l["circuit"] == "ferme" and not l["annexe"]]
    verifier(len({l["nom"] for l in lx}) == len(lx) >= 40 and all(l["commune"] in codes and l["sources"] and set(l["sources"]) <= set(cc["sources"]) for l in lx),
             f"circuits courts : {len(lx)} lieux sans doublon, chacun avec sa commune et sa source")
    verifier({l["circuit"] for l in lx} == {"ferme", "artisan", "marche", "panier"}, "circuits courts : les quatre catégories de la carte sont remplies")
    verifier([x["nom"] for x in ra] == [x["nom"] for x in v] and all(x["exploitations"][i] >= x["circuits_courts"][i] >= x["vente_directe"][i] > 0 for x in ra for i in (0, 1)),
             "circuits courts : recensement agricole cohérent pour les six territoires")
    releve = (date.today() - date.fromisoformat(cc["releve_le"])).days
    verifier(releve <= 400, f"circuits courts : liste des lieux relevée il y a {releve} jour(s)", False)
    age = (date.today() - date.fromisoformat(d["collecte_le"])).days
    verifier(age <= 120, f"piliers : données collectées il y a {age} jour(s)", False)

    acc, zones, projets = d["acces"], d["zones"], d["projets"]
    verifier(all(0 <= x["pied"]["part"] <= x["voiture"]["part"] <= 100 and x["voiture"]["communes"] <= len(codes) for x in acc.values()), "piliers : temps d'accès cohérents, la voiture va plus loin que la marche")
    verifier(len(zones) >= 3 and all(sum(z["secteurs"].values()) == z["etablissements"] >= z["employeurs"] for z in zones), f"piliers : {len(zones)} zones d'activités, secteurs = total")
    verifier({p["theme"] for p in projets} == {"ecoconception", "tourisme"} and all(p["montant"] > 0 and p["titre"] and p["texte"] for p in projets), f"piliers : {len(projets)} projets aidés par l'ADEME, tous décrits")

    ess = d["ess"]
    verifier(ess["structures"] <= ess["etablissements"] and ess["structures"] >= ess["associations"] and ess["etablissements"] >= ess["employeurs"] > 0, f"économie solidaire : {ess['structures']} structures, effectifs cohérents")
    verifier(all(s["nom"] and s["texte"] and s["ville"] and s["pilier"] in ("approvisionnement", "fonctionnalite", "duree", "recyclage") for s in ess["retenues"]), f"économie solidaire : {len(ess['retenues'])} structures retenues, toutes décrites")
    verifier(sum(s["pilier"] == "fonctionnalite" for s in ess["retenues"]) == d["cuma"], "économie solidaire : même nombre de CUMA que dans l'Annuaire des entreprises", False)
    age_ess = (date.today() - date.fromisoformat(ess["liste_au"] + "-01")).days
    verifier(age_ess <= 550, f"économie solidaire : liste d'ESS France de {ess['liste_au']}", False)

    serie, flux = site["dechets"]["serie"], site["dechets"]["flux"]
    a, z = serie[0], serie[-1]
    hab = {x["annee"]: x["dma_insee"] for x in serie}
    pros = [v for k, v in next(x for x in site["dechets"]["sites"] if "professionnels" in x["nom"]).items() if k != "nom" and v]
    hausses = {f["nom"]: f[str(z["annee"])] - f[str(a["annee"])] for f in flux}
    for vrai, constat in [
        (moi["part_bio"] > max(x["part_bio"] for x in autres), "approvisionnement : la plus forte part de producteurs bio"),
        (23 <= ra[0]["part"] <= 27 and ra[0]["part"] > cc["normandie_pct"], "approvisionnement : une ferme sur quatre en circuit court, plus que la moyenne normande"),
        (ra[0]["circuits_courts"][1] > ra[0]["circuits_courts"][0] and ra[0]["exploitations"][1] < ra[0]["exploitations"][0], "approvisionnement : plus de circuits courts, moins d'exploitations"),
        (len(fermes) < ra[0]["vente_directe"][1], "approvisionnement : la carte des circuits courts reste incomplète"),
        (d["batiment"]["ncpa"]["part"] < min(10, d["batiment"]["calvados"]["part"]), "écoconception : la transformation reste rare"),
        (moi["location_dgf"] < min(x["location_dgf"] for x in autres), "fonctionnalité : la plus faible offre de location par habitant DGF"),
        (min(x["insee"] for x in autres) < moi["insee"] < max(x["insee"] for x in autres), "durée d'usage : une offre de réparation proche des voisins"),
        (can["objectif_bio"] == 0 and can["declarees"] < can["recensees"] / 2, "approvisionnement : peu de cantines déclarent, aucune à 20 % de bio"),
        (veg[-1]["domicile"] < veg[0]["domicile"] and veg[-1]["decheterie"] > veg[0]["decheterie"] and ecart(*(veg[i]["domicile"] + veg[i]["decheterie"] for i in (-1, 0))) < .05,
         "recyclage : végétaux en baisse à domicile, en hausse en déchèterie, stables au total"),
        (hausses["Déblais et gravats"] > 0, "recyclage : toujours plus de gravats"),
        (d["ecolabel"]["ncpa"] == 0, "consommation : aucun hébergement écolabellisé"),
        (cim[-1]["matiere"] + cim[-1]["energie"] > z["dma_t"], "écologie industrielle : la cimenterie utilise plus de déchets que NCPA n'en collecte"),
        (cim[-1]["calvados"] < (cim[-1]["matiere"] + cim[-1]["energie"]) / 2, "écologie industrielle : ces déchets viennent surtout d'autres départements"),
        (pros[-1] >= 2 * pros[0], "écologie industrielle : apports professionnels en déchèterie au moins doublés"),
        (mar["avec_mention"] < mar["total"] / 4 and mar["bio_sans_mention"] > 0, "approvisionnement : peu de mentions environnementales, déclaration incomplète"),
        (acc["reparation"]["voiture"]["part"] == 100 and acc["reparation"]["pied"]["part"] < 50, "durée d'usage : un réparateur à 15 minutes pour tous en voiture, pour moins de la moitié à pied"),
        (acc["circuits"]["pied"]["part"] < 90, "consommation : acheter au plus près sans voiture n'est pas possible partout"),
        (max(hausses, key=hausses.get) == "Déblais et gravats", "recyclage : les gravats tirent la hausse"),
        ((z["matiere"] + z["organique"]) / z["dma_t"] > (a["matiere"] + a["organique"]) / a["dma_t"] and z["dma_t"] > a["dma_t"], "recyclage : recyclage et tonnages en hausse"),
        (all(site["dechets"]["comparaison"][0][k] > site["normandie"]["kg_" + k] for k in ("insee", "dgf")), "recyclage : plus de déchets par habitant que la moyenne normande"),
        (hab[2017] > hab[2018] > hab[2019] > hab[2020] and hab[2021] > 1.1 * hab[2020] and z["dma_insee"] > a["dma_insee"] and all(ecart(v, hab[2021]) < .05 for n, v in hab.items() if n > 2021),
         "recyclage : déchets par habitant en recul jusqu'en 2020, en hausse en 2021, puis presque stables"),
    ]:
        verifier(vrai, f"constat toujours vrai, {constat} (sinon, réécrire site/assets/piliers.js)")


def controler_indicateurs(registre, saisies, page, d, c, textes):
    """Suivi des indicateurs : chaque ligne renvoie à un document et à une page, et la page publiée correspond au registre et aux saisies."""
    socle, recensement, docs, piliers = registre["socle"], registre["recensement"], registre["documents"], registre["piliers"]
    codes = [x["id"] for x in socle]
    verifier(len(set(codes)) == len(codes) and set(piliers) == set(re.findall(r'\{ id: "(\w+)", axe:', textes)) | {"transversal"}, f"indicateurs : {len(codes)} codes uniques, mêmes piliers que le site")
    renvois = [*recensement, *(r for x in socle for r in x["documents"]), *(x["cible"] for x in socle if x["cible"] and x["cible"].get("doc"))]
    verifier(all(r["doc"] in docs and (r["doc"] == "ademe") != bool(r.get("page")) for r in renvois), f"indicateurs : {len(renvois)} renvois vers un document, avec la page")
    verifier(all(x["pilier"] in piliers and x.get("socle", codes[0]) in codes for x in recensement) and all(x["pilier"] in piliers for x in socle), "indicateurs : piliers et codes connus")
    verifier(all(x["nom"] and x["definition"] and x["unite"] and x["source"] and x["service"] and x["mode"] in ("auto", "manuel") for x in socle), "indicateurs : définition, unité, source et service renseignés")
    verifier(all(0 < len(x.get("compter", "")) <= 90 for x in socle if x["mode"] == "manuel"), "indicateurs : une consigne courte (90 caractères au plus) pour chaque ligne à remplir")
    verifier(all(re.fullmatch(r"(eci|cae)_\d+(\.[a-z]+)?", r["ref"]) for r in renvois if r["doc"] == "ademe"), "indicateurs : chaque renvoi à l'ADEME porte un code de sa liste")
    vides = [x for x in page["socle"] if not x["valeurs"]]
    verifier(all(x.get("avancement") for x in vides), f"indicateurs : {len(vides)} sans valeur, chacun avec où l'on en est")
    verifier(all(s["code"] in codes and s["source"] and s["valeur"] >= 0 for s in saisies["valeurs"]), f"indicateurs : {len(saisies['valeurs'])} valeur(s) saisie(s), chacune avec sa source")
    verifier(page == json.loads(json.dumps(indicateurs.construire(registre, saisies, d, c, date.fromisoformat(page["genere_le"])))), "indicateurs : page de suivi à jour (sinon, lancer scripts/indicateurs.py)")
    verifier(all(x["valeurs"] for x in page["socle"] if x["mode"] == "auto"), "indicateurs : toutes les valeurs automatiques sont présentes")
    verifier(not indicateurs.PERSONNEL.search(re.sub(r'https?://[^"]*', "", json.dumps(page, ensure_ascii=False))), "indicateurs : ni téléphone ni adresse électronique")
    verifier(indicateurs.CLASSEUR.exists(), "indicateurs : classeur Excel présent")
    if indicateurs.CLASSEUR.exists():
        ecarts = indicateurs.ecarts_classeur(page, indicateurs.contenu_classeur(indicateurs.CLASSEUR))
        verifier(not ecarts, "indicateurs : mêmes décomptes, services, états et chiffres dans le classeur et sur le site" + (f" (écarts : {', '.join(ecarts[:5])}. Lancer scripts/indicateurs.py)" if ecarts else ""))


def main():
    texte = (RACINE / CHEMIN).read_text(encoding="utf-8")
    r = subprocess.run(["git", "show", f"HEAD:{CHEMIN}"], cwd=RACINE, capture_output=True)
    controler(charger(texte), texte, charger(r.stdout.decode("utf-8")) if r.returncode == 0 else None)
    themes = (RACINE / CHEMIN_THEMES).read_text(encoding="utf-8")
    controler_themes(charger(themes), charger(texte), themes)
    controler_retours(charger((RACINE / CHEMIN_RETOURS).read_text(encoding="utf-8")), (RACINE / CHEMIN_TEXTES).read_text(encoding="utf-8"))
    controler_indicateurs(lire_json(indicateurs.REGISTRE), lire_json(indicateurs.SAISIES), charger(indicateurs.PAGE.read_text(encoding="utf-8")),
                          charger(texte), charger(themes), (RACINE / CHEMIN_TEXTES).read_text(encoding="utf-8"))
    print(f"\n{erreurs} erreur(s)")
    sys.exit(1 if erreurs else 0)


if __name__ == "__main__":
    main()
