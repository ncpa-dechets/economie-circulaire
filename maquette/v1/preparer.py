"""Prépare les chiffres propres à la maquette (collectes hors déchèterie) depuis data/raw/.

Lancer après scripts/collecter.py et scripts/calculer.py : python maquette/v1/preparer.py
"""
import json
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent.parent


def main():
    texte = (RACINE / "site/data/donnees.js").read_text(encoding="utf-8")
    serie = json.loads(texte[texte.index("{"):texte.rindex("}") + 1])["dechets"]["serie"]
    lignes = json.loads((RACINE / "data/raw/sinoe_performance.json").read_text(encoding="utf-8"))["lignes"]
    papier = {r["annee"]: r["perf_papier_ag"] for r in lignes}
    dep = json.loads((RACINE / "data/raw/sinoe_departement.json").read_text(encoding="utf-8"))["lignes"]
    dep = {r["annee"]: r for r in dep if r["c_acteur"] == 57815}
    sortie = []
    for s in (serie[0], serie[-1]):
        emballages = papier[s["annee"]] * s["pop_insee"] / 1000
        domicile = s["dma_t"] - s["omr_t"] - s["verre_t"] - s["decheterie_t"] - emballages
        if domicile < 0:
            raise SystemExit(f"{s['annee']} : les collectes dépassent le total")
        if s["annee"] in dep:  # recoupement avec les tonnages publiés séparément
            d = dep[s["annee"]]
            publie = d["tonnage_bio"] + d["tonnage_enc"]
            if abs(publie - domicile) > 5 or abs(d["tonnage_ejm"] - emballages) > 5:
                raise SystemExit(f"{s['annee']} : écart avec les tonnages publiés ({domicile:.0f} / {publie:.0f})")
        sortie.append({"annee": s["annee"], "omr": round(s["omr_t"], 1), "tri": round(emballages + s["verre_t"], 1),
                       "domicile": round(domicile, 1), "decheterie": round(s["decheterie_t"], 1), "total": round(s["dma_t"], 1)})
    (RACINE / "maquette/v1/complement.js").write_text("window.COLLECTES=" + json.dumps(sortie) + ";\n", encoding="utf-8")
    print(*sortie, sep="\n")


if __name__ == "__main__":
    main()
