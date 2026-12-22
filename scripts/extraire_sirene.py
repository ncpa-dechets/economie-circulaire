"""Étape 1 bis : compte les établissements actifs par commune et par activité dans SIRENE.

Lit à distance le fichier mensuel officiel de l'INSEE (2 Go), sans le télécharger en entier.
Seuls des totaux sont conservés : ni nom, ni SIRET, ni adresse.
Usage : python scripts/extraire_sirene.py
"""
import csv
import io
import json
import re
import sys
import urllib.request

import duckdb

from commun import AGENT, CONFIG, TRAITE, ecrire, lire_json

# Adresse stable de data.gouv.fr, qui redirige vers le dernier fichier mensuel
FICHIER = "https://www.data.gouv.fr/api/1/datasets/r/a29c1297-1f92-4e2a-8f6b-8c902ce96c5f"


def main():
    with urllib.request.urlopen(urllib.request.Request(FICHIER, headers=AGENT, method="HEAD"), timeout=30) as r:
        url = r.geturl()
    m = re.search(r"/(\d{4})(\d{2})(\d{2})-", url)
    if not m:
        sys.exit(f"Date introuvable dans l'adresse {url}")
    codes = [f["properties"]["code_insee"] for f in lire_json(CONFIG / "communes.geojson")["features"]]
    base = duckdb.connect()
    base.execute("install httpfs; load httpfs; set http_retries=6")
    colonnes = {c[0] for c in base.execute("describe select * from read_parquet(?)", [url]).fetchall()}
    naf25 = "activitePrincipaleNAF25Etablissement" if "activitePrincipaleNAF25Etablissement" in colonnes else "null"
    lignes = base.execute(f"""
        select codeCommuneEtablissement, activitePrincipaleEtablissement, nomenclatureActivitePrincipaleEtablissement,
               {naf25}, count(*), count(*) filter (where caractereEmployeurEtablissement = 'O')
        from read_parquet(?) where codeCommuneEtablissement in ({",".join("?" * len(codes))})
          and etatAdministratifEtablissement = 'A' group by all order by all""", [url, *codes]).fetchall()
    nomenclatures = {l[2] for l in lignes}
    if nomenclatures != {"NAFRev2"}:
        sys.exit(f"Nomenclature inattendue {nomenclatures} : adapter data/config/filieres.json (passage à la NAF 2025)")
    sortie = io.StringIO()
    w = csv.writer(sortie, delimiter=";", lineterminator="\n")
    w.writerow(["code_commune", "naf_rev2", "naf_2025", "etablissements", "employeurs"])
    w.writerows([(l[0], l[1], l[3] or "", l[4], l[5]) for l in lignes])
    ecrire(TRAITE / "sirene_agregats.csv", sortie.getvalue())
    ecrire(TRAITE / "sirene_meta.json", json.dumps({"donnees_au": "-".join(m.groups()), "url": url}))
    print(f"  ok     sirene                {sum(l[4] for l in lignes)} établissements actifs, fichier du {'-'.join(m.groups())}")


if __name__ == "__main__":
    main()
