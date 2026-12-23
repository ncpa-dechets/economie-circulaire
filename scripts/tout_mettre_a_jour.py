"""Enchaîne collecte, calcul, tests et contrôles. S'arrête à la première étape en échec.

Usage : python scripts/tout_mettre_a_jour.py [--sans-sirene]
"""
import subprocess
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
ETAPES = [["collecter.py"], ["extraire_sirene.py"], ["extraire_ess.py"], ["calculer.py"], ["calculer_themes.py"], ["indicateurs.py"], ["-m", "unittest", "discover", "-s", str(ICI.parent / "tests")], ["controler.py"]]
if "--sans-sirene" in sys.argv:
    ETAPES = [e for e in ETAPES if e[0] not in ("extraire_sirene.py", "extraire_ess.py")]

for etape in ETAPES:
    print(f"\n== {etape[-1] if len(etape) > 1 else etape[0]}", flush=True)
    commande = etape if etape[0] == "-m" else [str(ICI / etape[0])]
    if subprocess.run([sys.executable, *commande], cwd=ICI.parent).returncode:
        sys.exit("\nÉchec : ne pas publier. Les données de la dernière version publiée restent dans Git.")
print("\nDonnées prêtes à publier.")
