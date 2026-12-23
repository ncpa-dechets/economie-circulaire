"""Étape 1 ter : repère les structures de l'économie sociale et solidaire (ESS) du territoire.

La liste d'ESS France ne donne que des SIREN. Elle est croisée à distance avec SIRENE (établissements des 38 communes),
puis avec le Répertoire national des associations (objet déclaré). Le code postal de la liste n'est pas utilisé : il est
parfois mal écrit et déborde du territoire.
Seuls sont conservés des totaux et le nom des structures retenues dans data/config/ess.json : ni SIREN, ni SIRET, ni adresse.
Usage : python scripts/extraire_ess.py
"""
import csv
import io
import json
import re
import urllib.request
import zipfile
from concurrent.futures import ThreadPoolExecutor

from commun import AGENT, CONFIG, TRAITE, appeler, ecrire, lire_json

UNITES = "https://www.data.gouv.fr/api/1/datasets/r/350182c9-148a-46e0-8389-76c2ec1374a3"  # SIRENE, unités légales
LISTE, ASSOCIATIONS = "reexposition-de-la-liste-des-entreprises-de-less", "repertoire-national-des-associations"
NAVIGATEUR = {"User-Agent": AGENT["User-Agent"]}
# Recherche volontairement étroite : elle signale des structures à relire, elle ne les classe pas
MOTIFS = re.compile(r"r[ée]emploi|r[ée]cup[ée]ration|recycl|ressourcerie|\br[ée]par(?:er|ation)|r[ée]utilis|compost|\bd[ée]chets|gaspillage|circuits? courts?|\bamap\b"
                    r"|producteurs? loca|seconde main|jardins? (?:partag|familia|ouvrier)|\bv[ée]los?\b|\bcuma\b|repair caf[ée]", re.I)


def exiger(condition, message):
    if not condition:
        raise SystemExit(f"ERREUR : {message}")


def adresse(url):
    """Adresse réelle derrière le lien stable de data.gouv.fr."""
    with urllib.request.urlopen(urllib.request.Request(url, headers=NAVIGATEUR, method="HEAD"), timeout=60) as r:
        return r.geturl()


def dernier(jeu, motif):
    """Fichier le plus récent d'un jeu de données, d'après la date écrite dans son titre."""
    trouves = [(m[1], r["url"]) for r in appeler(f"https://www.data.gouv.fr/api/1/datasets/{jeu}/")["resources"] if (m := re.fullmatch(motif, r["title"]))]
    exiger(trouves, f"{jeu} : aucun fichier reconnu")
    return max(trouves)


class Distant(io.RawIOBase):
    """Fichier lu par morceaux sur le serveur : seul le Calvados est extrait de l'archive nationale (400 Mo)."""

    def __init__(self, url):
        with urllib.request.urlopen(urllib.request.Request(url, headers=NAVIGATEUR, method="HEAD"), timeout=60) as r:
            self.url, self.taille, self.position = r.geturl(), int(r.headers["Content-Length"]), 0

    def seekable(self):
        return True

    readable = seekable

    def tell(self):
        return self.position

    def seek(self, decalage, origine=0):
        self.position = (0, self.position, self.taille)[origine] + decalage
        return self.position

    def readinto(self, tampon):
        if self.position >= self.taille:
            return 0
        fin = min(self.position + len(tampon), self.taille) - 1
        with urllib.request.urlopen(urllib.request.Request(self.url, headers={**NAVIGATEUR, "Range": f"bytes={self.position}-{fin}"}), timeout=90) as r:
            exiger(r.status == 206, "le serveur ne permet plus la lecture par morceaux")
            morceau = r.read()
        tampon[:len(morceau)] = morceau
        self.position += len(morceau)
        return len(morceau)


def requete(sql, parametres):
    import duckdb  # absent des tests de publication, qui n'en ont pas besoin
    base = duckdb.connect()
    base.execute("install httpfs; load httpfs; set http_retries=6; set http_timeout=300; set enable_progress_bar=false")
    return base.execute(sql, parametres).fetchall()


def liste_ess():
    mois, url = dernier(LISTE, r"entreprises_ess_(\d{4}-\d{2})\.csv")
    lignes = requete("""select lpad(trim("SIREN"), 9, '0'), "Nom ou raison sociale de l'entreprise", "Famille juridique de l'entreprise"
        from read_csv(?, header=true, all_varchar=true, delim=',', quote='"', escape='"')""", [url])
    exiger(len(lignes) > 1_000_000 and len({l[0] for l in lignes}) == len(lignes), "liste ESS incomplète ou SIREN en double")
    return mois, {siren: (nom, famille) for siren, nom, famille in lignes}


def etablissements(codes):
    from extraire_sirene import FICHIER
    url = adresse(FICHIER)
    date = re.search(r"/(\d{4})(\d{2})(\d{2})-", url)
    exiger(date, f"date introuvable dans l'adresse {url}")
    return "-".join(date.groups()), requete(f"""select siren, codeCommuneEtablissement, coalesce(caractereEmployeurEtablissement = 'O', false), coalesce(enseigne1Etablissement, '')
        from read_parquet(?) where codeCommuneEtablissement in ({",".join("?" * len(codes))}) and etatAdministratifEtablissement = 'A'""", [url, *codes])


def associations():
    """Objet déclaré des associations du Calvados, par numéro et par SIREN."""
    jour, url = dernier(ASSOCIATIONS, r"rna_waldec_(\d{8})\.zip")
    with zipfile.ZipFile(io.BufferedReader(Distant(url), 4 << 20)) as z:
        texte = z.read(next(n for n in z.namelist() if n.endswith("_dpt_14.csv"))).decode("utf-8-sig")
    lignes = list(csv.DictReader(io.StringIO(texte, newline=""), delimiter=";"))
    exiger(len(lignes) > 20000 and {"id", "siret", "objet"} <= set(lignes[0]), "répertoire des associations : fichier inattendu")
    return f"{jour[:4]}-{jour[4:6]}-{jour[6:]}", {r["id"]: r["objet"] for r in lignes}, {r["siret"][:9]: r["objet"] for r in lignes if r["siret"].strip()}


def main():
    communes = {f["properties"]["code_insee"]: f["properties"]["nom"] for f in lire_json(CONFIG / "communes.geojson")["features"]}
    with ThreadPoolExecutor(3) as pool:
        f_liste, f_etab, f_rna = pool.submit(liste_ess), pool.submit(etablissements, sorted(communes)), pool.submit(associations)
        (mois, liste), (sirene_au, actifs), (rna_au, par_numero, par_siren) = f_liste.result(), f_etab.result(), f_rna.result()
    locaux = [e for e in actifs if e[0] in liste]
    sirens = sorted({e[0] for e in locaux})
    exiger(300 < len(sirens) < 1000, f"{len(sirens)} structures ESS, résultat improbable")
    numeros = dict(requete(f"select siren, identifiantAssociationUniteLegale from read_parquet(?) where siren in ({','.join('?' * len(sirens))})", [adresse(UNITES), *sirens]))
    exiger(set(numeros) == set(sirens), "SIRENE : structures absentes du fichier des unités légales")

    config = lire_json(CONFIG / "ess.json")
    attendues = {s["liste"] for s in config["structures"] if "liste" in s}
    trouvees, nouvelles, objets = {}, [], 0
    for siren in sirens:
        nom, ici = liste[siren][0], [e for e in locaux if e[0] == siren]
        objet = par_numero.get(numeros[siren]) or par_siren.get(siren) or ""
        objets += len(objet.strip()) > 3
        if nom in attendues:
            exiger(nom not in trouvees, f"deux structures portent le nom {nom}")
            trouvees[nom] = sorted({communes[e[1]] for e in ici})
        elif nom not in config["ecartes"] and (mots := MOTIFS.findall(" ".join([nom, *(e[3] for e in ici), objet]))):
            nouvelles.append(f"{nom} ({communes[ici[0][1]]}) : {', '.join(sorted({m.lower() for m in mots}))}. Objet : {objet[:300] or 'inconnu'}")
    exiger(not nouvelles, "structures à ajouter à data/config/ess.json, ou à écarter :\n  - " + "\n  - ".join(nouvelles))
    exiger(set(trouvees) == attendues, f"structures sans établissement actif sur le territoire, à retirer de ess.json : {attendues - set(trouvees)}")
    ecrire(TRAITE / "ess.json", json.dumps({"liste_au": mois, "sirene_au": sirene_au, "associations_au": rna_au, "structures": len(sirens), "etablissements": len(locaux),
                                            "employeurs": sum(e[2] for e in locaux), "objets_connus": objets, "communes": len({e[1] for e in locaux}),
                                            "associations": sum(liste[s][1] == "ASSOCIATIONS" for s in sirens),
                                            "retenues": dict(sorted(trouvees.items()))}, ensure_ascii=False, indent=1) + "\n")
    print(f"  ok     ess                   {len(sirens)} structures, {len(locaux)} établissements actifs, {len(trouvees)} liées à l'économie circulaire")


if __name__ == "__main__":
    main()
