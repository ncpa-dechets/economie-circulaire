"""Étape 1 : télécharge les données ouvertes dans data/raw/ (une source = un fichier).

Une source incomplète ou vide fait échouer le script ; le fichier précédent est alors conservé.
Usage : python scripts/collecter.py
"""
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import date

from commun import BRUT, CONFIG, appeler, ecrire, lire_json

TERRITOIRES = lire_json(CONFIG / "territoires.json")
NCPA = TERRITOIRES["ncpa"]
ADEME = "https://data.ademe.fr/data-fair/api/v1/datasets/"
SINOE = "https://data.sinoe-dechets.ademe.fr/data-fair/api/v1/datasets/"
# Emprise de NCPA élargie d'environ 20 km : l'accès aux services dépend aussi des voisins
EMPRISE = "-0.55,49.0,0.25,49.45"


def data_fair(base, jeu, **params):
    """Toutes les lignes d'un jeu data-fair, avec contrôle du total annoncé."""
    url, params, lignes = f"{base}{jeu}/lines", {"size": 5000, **params}, []
    while url:
        r = appeler(url, params)
        lignes += r["results"]
        total = r.get("total", len(lignes))
        url, params = (r.get("next") if len(lignes) < total else None), None
    if len(lignes) != total:
        raise RuntimeError(f"{jeu} : {len(lignes)} lignes reçues sur {total}")
    return lignes


def opendatasoft(domaine, jeu, **params):
    return appeler(f"https://{domaine}/api/explore/v2.1/catalog/datasets/{jeu}/exports/json", params)


def sinoe_v3(jeu, champ="code_acteur"):
    return lambda: data_fair(SINOE, jeu, qs=f"{champ}:{NCPA['sinoe']}")


SOURCES = {
    "communes": lambda: appeler(f"https://geo.api.gouv.fr/epcis/{NCPA['siren']}/communes",
                                {"fields": "nom,code,population,mairie"}),
    "sinoe_departement": lambda: data_fair(ADEME, "sinoe59-indic-synth-acteur", qs=f"c_dept:{NCPA['departement']}"),
    "sinoe_touristiques": lambda: data_fair(ADEME, "sinoe59-indic-synth-acteur", qs="c_typologie:T1 AND annee:[2017 TO *]",
                                            select="annee,c_acteur,n_acteur,ratio_dma_dg,ratio_omr"),
    "sinoe_performance": sinoe_v3("indicateurs-collecte-performance"),
    "sinoe_origine": sinoe_v3("indicateurs-collecte-tonnage-par-origine"),
    "sinoe_destination": sinoe_v3("indicateurs-collecte-tonnage-par-destination"),
    "sinoe_decheteries": sinoe_v3("indicateurs-collecte-tonnage-en-decheterie"),
    "sinoe_refus": sinoe_v3("refus-de-tri-donnees-publiques"),
    "sinoe_couts": sinoe_v3("syntheses-de-matrices", "code_organisme"),
    "population": lambda: opendatasoft("data.ofgl.fr", "dotations-communes",
        where="siren_epci in (%s) and variable in (\"Population DGF\",\"Population INSEE\")" % ",".join(
            f'"{x["siren"]}"' for x in [NCPA, *TERRITOIRES["comparaison"]]),
        select="exercice,siren_epci,nom_epci,code_insee,commune,variable,valeur"),
    "urssaf": lambda: opendatasoft("open.urssaf.fr", "etablissements-et-effectifs-salaries-au-niveau-commune-x-ape-last",
                                   where=f'code_epci="{NCPA["siren"]}"'),
    "acteurs": lambda: acteurs(bbox=EMPRISE),
    # Demandés aussi par intercommunalité : certains lieux de NCPA sont mal géolocalisés, hors de l'emprise
    "acteurs_ncpa": lambda: acteurs(qs=f'code_epci:"{NCPA["siren"]}"'),
}


def acteurs(**filtre):
    return data_fair(ADEME, "longue-vie-aux-objets-acteurs-de-leconomie-circulaire", **filtre,
        select="identifiant,nom,nom_commercial,type_dacteur,type_de_services,adresse,code_postal,ville,latitude,longitude,"
               "code_commune,code_epci,propositions_de_services,propose_le_bonus_reparation,site_web,"
               "date_de_derniere_modification")


def collecter(nom):
    try:
        lignes = SOURCES[nom]()
        if not lignes:
            raise RuntimeError("aucune ligne reçue")
        ecrire(BRUT / f"{nom}.json", json.dumps({"collecte_le": date.today().isoformat(), "lignes": lignes}, ensure_ascii=False))
        return nom, len(lignes), None
    except Exception as e:  # chaque échec est rapporté, puis le script s'arrête en erreur
        return nom, 0, str(e)


if __name__ == "__main__":
    echecs = 0
    with ThreadPoolExecutor(6) as pool:
        for nom, n, erreur in pool.map(collecter, SOURCES):
            print(f"  {'ERREUR' if erreur else 'ok':7}{nom:22}{erreur or f'{n} lignes'}")
            echecs += bool(erreur)
    sys.exit(f"{echecs} source(s) en échec : les anciens fichiers sont conservés" if echecs else 0)
