"""Chemins, constantes et accès réseau partagés par les scripts."""
import gzip
import json
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
CONFIG = RACINE / "data" / "config"
BRUT = RACINE / "data" / "raw"
TRAITE = RACINE / "data" / "processed"
SITE = RACINE / "site"
AGENT = {"User-Agent": "Mozilla/5.0 (compatible; collecte-donnees-ouvertes)", "Accept-Encoding": "gzip"}


def lire_json(chemin):
    return json.loads(Path(chemin).read_text(encoding="utf-8"))


def ecrire(chemin, texte):
    """Écrit d'abord à côté puis remplace : un arrêt brutal ne laisse pas de fichier tronqué."""
    chemin = Path(chemin)
    chemin.parent.mkdir(parents=True, exist_ok=True)
    tmp = chemin.with_name(chemin.name + ".tmp")
    tmp.write_text(texte, encoding="utf-8", newline="\n")
    tmp.replace(chemin)


def appeler(url, params=None, essais=4, delai=45):
    """GET JSON avec reprises. Lève une erreur explicite en cas d'échec définitif."""
    if params:
        url += ("&" if "?" in url else "?") + urllib.parse.urlencode(params)
    for n in range(essais):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=delai) as r:
                corps = r.read()
            if corps[:2] == b"\x1f\x8b":
                corps = gzip.decompress(corps)
            return json.loads(corps)
        except urllib.error.HTTPError as e:
            if e.code < 500 and e.code != 429:
                raise RuntimeError(f"HTTP {e.code} sur {url}") from e
            cause = e
        except (OSError, ValueError) as e:
            cause = e
        if n < essais - 1:
            time.sleep(2 ** n)
    raise RuntimeError(f"Échec après {essais} essais sur {url} : {cause}")
