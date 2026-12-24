"""Suivi des indicateurs : relit les saisies du classeur Excel, puis régénère la page de suivi et le classeur.

Usage : python scripts/indicateurs.py [classeur.xlsx]
Sans argument, relit site/data/suivi-indicateurs.xlsx. Avec un argument, relit une copie remplie par quelqu'un d'autre.

data/config/indicateurs.json           la liste, les documents d'origine et leurs indicateurs (tenu à la main)
data/config/indicateurs_saisies.json   les valeurs saisies dans Excel (écrit par ce script)
"""
import json
import re
import sys
from datetime import date
from pathlib import Path

from commun import CONFIG, SITE, ecrire, lire_json

REGISTRE, SAISIES = CONFIG / "indicateurs.json", CONFIG / "indicateurs_saisies.json"
PAGE, CLASSEUR = SITE / "data" / "indicateurs.js", SITE / "data" / "suivi-indicateurs.xlsx"
FEUILLES = {"suivi": "Suivi", "saisie": "Saisie", "auto": "Valeurs automatiques"}
ETATS = {"jour": "À jour", "ancien": "À actualiser", "vide": "À demander ou à collecter"}
PERSONNEL = re.compile(r"[\w.]+@[\w-]+\.\w+|(?<!\d)0[1-9](?:[ .-]?\d{2}){4}(?!\d)")


def lire_js(nom):
    texte = (SITE / "data" / nom).read_text(encoding="utf-8")
    return json.loads(texte[texte.index("{"):texte.rindex("}") + 1])


def annee_attendue(jour):
    """Les bilans d'une année sont publiés au printemps suivant : on les attend à partir de juillet."""
    return jour.year - (1 if jour.month >= 7 else 2)


def automatiques(d, c):
    """Valeurs déjà calculées par l'observatoire : {code: {année: valeur}}. Rien n'est ressaisi."""
    serie = d["dechets"]["serie"]
    total = lambda x: sum(x[k] for k in ("matiere", "organique", "energie", "stockage", "autre"))
    v = {
        "APP-3": {x["annee"]: x["avec_mention"] / x["total"] * 100 for x in c["marches"]["annees"] if x["total"]},
        "ECO-1": {a: x["part"] for a, x in zip(c["batiment"]["annees"], c["batiment"]["serie"])},
        "REC-1": {x["annee"]: x["dma_dgf"] for x in serie},
        "REC-2": {x["annee"]: x["omr_dgf"] for x in serie},
        "REC-3": {x["annee"]: (x["matiere"] + x["organique"]) / total(x) * 100 for x in serie},
        "REC-4": {x["annee"]: x["taux"] for x in d["dechets"]["refus"]},
        "REC-5": {x["annee"]: x["verre_insee"] for x in serie},
        "REC-8": {x["annee"]: x["stockage"] / total(x) * 100 for x in serie},
        "REC-9": {x["annee"]: x["eur_insee"] for x in d["dechets"]["couts"]},
    }
    return {code: {a: round(x, 1) for a, x in s.items() if x is not None} for code, s in v.items()}


def photographies(d):
    """Comptages connus seulement au jour de la collecte : une valeur est gardée par année, pour former une série."""
    filieres = {f["id"]: f["etablissements"] for f in d["economie"]["filieres"]}
    return int(d["sirene_au"][:4]), {"FON-1": filieres["location"], "DUR-3": filieres["reparation"], "DUR-5": round(filieres["occasion"] / d["economie"]["etablissements_total"] * 100, 1)}


def etat(valeurs, attendue):
    return "vide" if not valeurs else "jour" if valeurs[-1][0] >= attendue else "ancien"


def construire(registre, saisies, d, c, jour):
    """Contenu de la page : la liste, avec les valeurs et l'état de chaque indicateur."""
    attendue, calcul = annee_attendue(jour), automatiques(d, c)
    socle = []
    for x in registre["socle"]:
        if x.get("photo"):
            valeurs = [[int(a), v] for a, v in saisies["photos"].get(x["id"], {}).items()]
        elif x["mode"] == "auto":
            valeurs = [[a, v] for a, v in calcul[x["id"]].items()]
        else:
            valeurs = [[s["annee"], s["valeur"], s["source"]] for s in saisies["valeurs"] if s["code"] == x["id"]]
        valeurs.sort()
        ligne = {**x, "valeurs": valeurs, "etat": etat(valeurs, attendue)}
        if saisies["avancement"].get(x["id"]):
            ligne["avancement"] = saisies["avancement"][x["id"]]
        socle.append(ligne)
    return {**registre, "genere_le": jour.isoformat(), "annee_attendue": attendue, "socle": socle}


def nombre(v):
    """Accepte 12,5 écrit en texte."""
    if isinstance(v, str):
        v = v.replace("\u202f", "").replace("\u00a0", "").replace(" ", "").replace(",", ".")
    return None if isinstance(v, bool) else float(v)


def fusionner(registre, saisies, lignes, avancement, annee_max):
    """Ajoute les lignes du classeur aux saisies. Renvoie (nouvelles saisies, changements, erreurs).

    lignes : [(numéro de ligne, code, année, valeur, source)]. Une valeur vidée dont la source est restée est effacée, une ligne vide ou absente est conservée.
    """
    modes = {x["id"]: x["mode"] for x in registre["socle"]}
    gardees = {(s["code"], s["annee"]): s for s in saisies["valeurs"]}
    changements, erreurs, vues = [], [], set()
    for n, code, annee, valeur, source in lignes:
        code, source = str(code or "").strip().upper(), str(source or "").strip()
        vide = valeur is None or str(valeur).strip() == ""
        if not code and vide:
            continue
        if modes.get(code) != "manuel":
            erreurs.append(f"ligne {n} : le code « {code} » " + ("est calculé automatiquement, ne pas le saisir" if code in modes else "n'existe pas dans la liste"))
            continue
        try:
            annee = int(nombre(annee))
        except (TypeError, ValueError):
            if not vide:
                erreurs.append(f"ligne {n} : année manquante")
            continue
        cle = (code, annee)
        if vide:
            # Une ligne préparée mais jamais remplie, dans une copie ancienne, ne doit rien effacer : il faut que la source soit restée
            if cle in gardees and cle not in vues:
                if source:
                    del gardees[cle]
                changements.append(f"{code} {annee} : " + ("valeur effacée" if source else "ligne vide, valeur conservée"))
            continue
        try:
            valeur = nombre(valeur)
        except (TypeError, ValueError):
            erreurs.append(f"ligne {n} : « {valeur} » n'est pas un nombre")
            continue
        if cle in vues:
            erreurs.append(f"ligne {n} : {code} {annee} est saisi deux fois")
        elif not 2000 <= annee <= annee_max:
            erreurs.append(f"ligne {n} : année {annee} hors limites")
        elif valeur < 0:
            erreurs.append(f"ligne {n} : valeur négative")
        elif not source:
            erreurs.append(f"ligne {n} : indiquer d'où vient la valeur")
        elif PERSONNEL.search(source):
            erreurs.append(f"ligne {n} : ni téléphone ni adresse électronique, la page est publique")
        else:
            vues.add(cle)
            valeur = int(valeur) if valeur == int(valeur) else valeur
            nouveau, ancien = {"code": code, "annee": annee, "valeur": valeur, "source": source}, gardees.get(cle)
            if nouveau != ancien:
                changements.append(f"{code} {annee} : {ancien['valeur'] if ancien else 'vide'} → {valeur}")
            gardees[cle] = nouveau
    suivi = dict(saisies["avancement"])
    for code, texte in avancement.items():
        texte = str(texte or "").strip()
        if code not in modes:
            erreurs.append(f"feuille Suivi : le code « {code} » n'existe pas dans la liste")
        elif PERSONNEL.search(texte):
            erreurs.append(f"feuille Suivi, {code} : ni téléphone ni adresse électronique, la page est publique")
        elif texte != suivi.get(code, ""):
            changements.append(f"{code} : avancement mis à jour")
            suivi[code] = texte
    ordre = list(modes)
    valeurs = sorted(gardees.values(), key=lambda s: (ordre.index(s["code"]) if s["code"] in ordre else 999, s["annee"]))
    return {**saisies, "valeurs": valeurs, "avancement": {k: v for k, v in suivi.items() if v}}, changements, erreurs


def lire_classeur(chemin):
    from openpyxl import load_workbook
    wb = load_workbook(chemin, data_only=True, read_only=True)
    if not {FEUILLES["suivi"], FEUILLES["saisie"]} <= set(wb.sheetnames):
        sys.exit(f"{chemin} : les feuilles « Suivi » et « Saisie » sont introuvables.")

    def table(nom, premiere):
        lignes = list(wb[nom].iter_rows(values_only=True))
        debut = next((i for i, l in enumerate(lignes) if l and l[0] == premiere), None)
        if debut is None:
            sys.exit(f"{chemin} : l'en-tête de la feuille « {nom} » a été modifié.")
        colonnes = {str(t): i for i, t in enumerate(lignes[debut]) if t}
        return [(n, lambda t, l=l: l[colonnes[t]] if colonnes[t] < len(l) else None) for n, l in enumerate(lignes[debut + 1:], debut + 2)], colonnes

    saisie, c1 = table(FEUILLES["saisie"], "Code")
    suivi, c2 = table(FEUILLES["suivi"], "Code")
    if not {"Année", "Valeur", "D'où vient la valeur"} <= set(c1) or "Où en est-on" not in c2:
        sys.exit(f"{chemin} : une colonne a été renommée ou supprimée.")
    lignes = [(n, x("Code"), x("Année"), x("Valeur"), x("D'où vient la valeur")) for n, x in saisie]
    avancement = {str(x("Code")).strip(): x("Où en est-on") for _, x in suivi if x("Code")}
    wb.close()
    return lignes, avancement


def ecrire_classeur(p, chemin):
    """Classeur avec formules : l'état d'un indicateur change dès qu'une valeur est saisie dans Excel."""
    import xlsxwriter
    provisoire = chemin.with_name(chemin.stem + ".tmp.xlsx")
    wb = xlsxwriter.Workbook(provisoire)
    wb.set_properties({"title": "Suivi des indicateurs de l'économie circulaire", "company": "Normandie Cabourg Pays d'Auge", "created": date.fromisoformat(p["genere_le"])})
    base = {"font_name": "Calibri", "font_size": 11, "valign": "top"}
    f = lambda **k: wb.add_format({**base, **k})
    grand, gris, texte, gras = f(bold=True, font_size=18, font_color="#B91E27"), f(font_color="#566163"), f(text_wrap=True), f(bold=True, text_wrap=True)
    entete = f(bold=True, text_wrap=True, bg_color="#1B211F", font_color="#FFFFFF", valign="vcenter")
    jaune, jaune_an = f(text_wrap=True, bg_color="#FFF6CC", border=1, border_color="#E2DED5"), f(num_format="0", align="left", bg_color="#FFF6CC", border=1, border_color="#E2DED5")
    retrait, titre = f(text_wrap=True, indent=1), f(bold=True)
    an, lien = f(num_format="0", align="left"), f(font_color="#17618F", underline=1, text_wrap=True)
    fmt = {n: f(num_format="#,##0" + ("." + "0" * n if n else "")) for n in (0, 1)}
    docs, piliers = p["documents"], p["piliers"]
    ref = lambda x: docs[x["doc"]]["court"] + ", " + x["ref"] + (f", p. {x['page']}" if x.get("page") else "")
    url = lambda x: docs[x["doc"]]["lien"] + (f"#page={x['page']}" if x.get("page") else "")

    def feuille(nom, titre, sous, colonnes, onglet, ligne=3):
        ws = wb.add_worksheet(nom)
        ws.hide_gridlines(2)
        ws.set_tab_color(onglet)
        ws.write(0, 0, titre, grand)
        ws.write(1, 0, sous, gris)
        for i, (t, largeur) in enumerate(colonnes):
            ws.set_column(i, i, largeur)
            ws.write(ligne, i, t, entete)
        ws.set_row(ligne, 32)
        ws.freeze_panes(ligne + 1, 3 if nom == FEUILLES["suivi"] else 1)
        ws.set_landscape()
        ws.set_paper(9)
        ws.fit_to_pages(1, 0)
        ws.repeat_rows(ligne)
        return ws

    # --- Mode d'emploi
    ws = wb.add_worksheet("Mode d'emploi")
    ws.hide_gridlines(2)
    ws.set_tab_color("#B91E27")
    ws.set_column(0, 0, 26)
    ws.set_column(1, 1, 96)
    ws.set_landscape()
    ws.set_paper(9)
    ws.fit_to_pages(1, 0)
    ws.write(0, 0, "Suivi des indicateurs de l'économie circulaire", grand)
    ws.write(1, 0, f"Normandie Cabourg Pays d'Auge. Classeur produit le {date.fromisoformat(p['genere_le']):%d/%m/%Y}. Liste proposée, à valider.", gris)
    for i, (a, b) in enumerate([
        ("Suivi", "La liste, avec la dernière valeur, l'objectif et l'état de chaque indicateur. L'état se calcule seul. Seule la colonne jaune « Où en est-on » se remplit."),
        ("Saisie", "Les valeurs à remplir, dans les cases jaunes. Une ligne par indicateur et par année. Une ligne est déjà prête pour chaque indicateur attendu."),
        ("Valeurs automatiques", "Les valeurs calculées par l'observatoire à partir des données ouvertes. Ne rien y saisir."),
        ("Recensement", "Tous les indicateurs trouvés dans les documents, avec l'action, la page et l'objectif."),
        ("Documents", "Les documents lus, et ceux qui restent à obtenir."),
        ("Exemple de saisie", "Code : REC-7. Année : 2025. Valeur : 42. D'où vient la valeur : « Rapport annuel déchets 2025, p. 12 ». Valeur fictive, pour montrer le format."),
        ("Effacer une valeur", "Vider la case Valeur et laisser la source. Vider ou supprimer toute la ligne ne suffit pas : l'ancienne valeur serait conservée."),
        ("Mettre à jour le site", "Enregistrer et fermer le classeur, lancer « python scripts/indicateurs.py », puis publier. Le classeur est relu, contrôlé et régénéré : tout ajout hors des cases jaunes est perdu."),
        ("Ce fichier est public", "Il se télécharge depuis la page de suivi. Ni nom de personne, ni téléphone, ni adresse électronique, ni information confidentielle."),
    ], 3):
        ws.write(i, 0, a, gras)
        ws.write(i, 1, b, texte)

    # --- Suivi. Lignes réservées à la saisie : une marge de 150 lignes vides
    manuels = [x for x in p["socle"] if x["mode"] == "manuel"]
    saisies = []
    for x in manuels:
        saisies += [(x, a, v, s) for a, v, s in x["valeurs"]]
        if x["etat"] != "jour":
            saisies.append((x, p["annee_attendue"], None, None))
    autos = [(x, a, v) for x in p["socle"] if x["mode"] == "auto" for a, v in x["valeurs"]]
    fin = {"saisie": 4 + len(saisies) + 150, "auto": 4 + len(autos)}
    zone = lambda cle, col: f"'{FEUILLES[cle]}'!${col}$5:${col}${fin[cle]}"
    colonnes = [("Code", 9), ("Pilier", 24), ("Indicateur", 38), ("Unité", 19), ("Dernière année", 10), ("Dernière valeur", 11), ("Cible", 10), ("Objectif", 32), ("État", 18), ("Où en est-on", 34),
                ("Documents d'origine", 44), ("Source de la donnée", 34), ("Service", 28), ("Remplissage", 14), ("Ce qui est mesuré", 60), ("Remarque", 52)]
    ws = feuille(FEUILLES["suivi"], "Suivi des indicateurs", "", colonnes, "#5D6643", 4)
    n0, n1 = 6, 5 + len(p["socle"])
    ws.write(1, 0, "Année attendue", titre)
    ws.write(1, 2, p["annee_attendue"], an)
    for i, cle in enumerate(ETATS):
        ws.write(2, 2 * i + (i > 0), ETATS[cle], titre)
        ws.write_formula(2, 2 * i + 1 + (i > 0), f'=COUNTIF($I${n0}:$I${n1},"{ETATS[cle]}")', an, sum(x["etat"] == cle for x in p["socle"]))
    for i, x in enumerate(p["socle"]):
        l, n, src = 5 + i, 6 + i, "saisie" if x["mode"] == "manuel" else "auto"
        dernier = x["valeurs"][-1] if x["valeurs"] else None
        ws.write(l, 0, x["id"], gras)
        ws.write(l, 1, piliers[x["pilier"]], texte)
        ws.write(l, 2, x["nom"], gras)
        ws.write(l, 3, x["unite"], texte)
        code, annees, valeurs = zone(src, "A"), zone(src, "D"), zone(src, "E")
        plus = f'SUMPRODUCT(MAX(({code}=$A{n})*({valeurs}<>"")*{annees}))'
        ws.write_formula(l, 4, f'=IF({plus}=0,"",{plus})', an, dernier[0] if dernier else "")
        ws.write_formula(l, 5, f'=IF($E{n}="","",SUMIFS({valeurs},{code},$A{n},{annees},$E{n}))', fmt[x["decimales"]], dernier[1] if dernier else "")
        cible = x["cible"] or {}
        if cible:
            ws.write(l, 6, cible["valeur"], fmt[0])
        ws.write(l, 7, cible.get("texte", "Aucun objectif chiffré") + (f". {docs[cible['doc']]['court']}, p. {cible['page']}" if cible.get("doc") else ""), retrait)
        ws.write_formula(l, 8, f'=IF($E{n}="","{ETATS["vide"]}",IF($E{n}>=$C$2,"{ETATS["jour"]}","{ETATS["ancien"]}"))', gras, ETATS[x["etat"]])
        ws.write(l, 9, x.get("avancement", ""), jaune)
        ws.write(l, 10, "\n".join(map(ref, x["documents"])) or "Ajouté par l'observatoire", texte)
        for k, t in enumerate([x["source"], x["service"], "Automatique" if x["mode"] == "auto" else "À saisir", x["definition"], " ".join(filter(None, [x.get("depart") and "Départ : " + x["depart"] + ".", x.get("note"), *(r.get("ecart") for r in x["documents"])]))], 11):
            ws.write(l, k, t, texte)
        ws.set_row(l, 15.5 * max(2, len(x["documents"]), -(-len(x["definition"]) // 56), -(-len(x["nom"]) // 34), 3 if cible.get("doc") else 2, -(-len(x.get("note", "") + x.get("depart", "") + "".join(r.get("ecart", "") for r in x["documents"])) // 46)))
    for cle, fond, encre in (("jour", "#DDE8CF", "#3F4A2B"), ("ancien", "#FBE7CC", "#7A4A0C"), ("vide", "#F3DDDE", "#8E141C")):
        ws.conditional_format(n0 - 1, 8, n1 - 1, 8, {"type": "cell", "criteria": "==", "value": f'"{ETATS[cle]}"', "format": wb.add_format({"bg_color": fond, "font_color": encre})})
    ws.autofilter(4, 0, n1 - 1, len(colonnes) - 1)

    # --- Saisie
    ws = feuille(FEUILLES["saisie"], "Valeurs à saisir", "Remplir les cases jaunes. La source est obligatoire : document et page, tableau du service, association.",
                 [("Code", 10), ("Indicateur", 58), ("Unité", 22), ("Année", 9), ("Valeur", 13), ("D'où vient la valeur", 70)], "#B8741A")
    noms, ids, unites = (f"'{FEUILLES['suivi']}'!${c}${n0}:${c}${n1}" for c in "CAD")
    for i in range(len(saisies) + 150):
        l, n = 4 + i, 5 + i
        x, a, v, s = saisies[i] if i < len(saisies) else (None, None, None, None)
        for k, (val, style) in {0: (x and x["id"], jaune), 3: (a, jaune_an), 4: (v, jaune), 5: (s, jaune)}.items():
            ws.write(l, k, val, style) if val is not None else ws.write_blank(l, k, None, style)
        for k, plage in ((1, noms), (2, unites)):
            ws.write_formula(l, k, f'=IF($A{n}="","",IFERROR(INDEX({plage},MATCH($A{n},{ids},0)),"Code inconnu"))', gris, "" if not x else x["nom"] if k == 1 else x["unite"])
    ws.data_validation(4, 0, fin["saisie"] - 1, 0, {"validate": "list", "source": [x["id"] for x in manuels], "error_title": "Code inconnu", "error_message": "Choisir un code de la liste. Les indicateurs automatiques ne se saisissent pas."})
    ws.data_validation(4, 3, fin["saisie"] - 1, 3, {"validate": "integer", "criteria": "between", "minimum": 2000, "maximum": 2100, "error_message": "Une année, par exemple 2025."})
    ws.data_validation(4, 4, fin["saisie"] - 1, 4, {"validate": "decimal", "criteria": ">=", "value": 0, "error_message": "Un nombre seul, sans unité."})

    # --- Valeurs automatiques
    ws = feuille(FEUILLES["auto"], "Valeurs automatiques", "Calculées par l'observatoire. Ne rien saisir ici.",
                 [("Code", 10), ("Indicateur", 48), ("Unité", 22), ("Année", 9), ("Valeur", 13), ("Source", 60)], "#A9BAC4")
    for l, (x, a, v) in enumerate(autos, 4):
        for k, (val, style) in enumerate([(x["id"], gras), (x["nom"], texte), (x["unite"], texte), (a, an), (v, fmt[x["decimales"]]), (x["source"], texte)]):
            ws.write(l, k, val, style)
    ws.autofilter(3, 0, fin["auto"] - 1, 5)

    # --- Recensement
    ws = feuille("Recensement", "Indicateurs déjà prévus par les documents", "Un clic sur la page ouvre le document au bon endroit.",
                 [("Document", 30), ("Action", 22), ("Page", 8), ("Pilier", 28), ("Indicateur", 60), ("Objectif", 48), ("Porteur", 20), ("Repris dans la liste", 12), ("Dernière mesure connue", 60)], "#1E78B4")
    for l, x in enumerate(p["recensement"], 4):
        for k, t in enumerate([docs[x["doc"]]["court"], x["ref"], None, piliers[x["pilier"]], x["indicateur"], x.get("cible"), x.get("porteur"), x.get("socle"), x.get("mesure") and "{texte}. {source}, p. {page}".format(**x["mesure"])]):
            if t:
                ws.write(l, k, t, texte)
        ws.write_url(l, 2, url(x), lien, str(x["page"]) if x.get("page") else "Voir")
    ws.autofilter(3, 0, 3 + len(p["recensement"]), 8)

    # --- Documents
    ws = feuille("Documents", "Documents", "Ceux qui ont été lus, puis ceux qui restent à réunir.", [("Document", 52), ("Ce qu'il apporte", 70), ("Statut ou service", 46), ("Lien", 14)], "#566163")
    for l, (a, b, c, u) in enumerate([(x["nom"], x["portee"], x["statut"], x["lien"]) for x in docs.values()] + [(x["document"], x["utilite"], "À demander : " + x["service"], None) for x in p["a_reunir"]], 4):
        for k, t in enumerate((a, b, c)):
            ws.write(l, k, t, texte if k else gras)
        if u:
            ws.write_url(l, 3, u, lien, "Ouvrir")
    wb.get_worksheet_by_name(FEUILLES["suivi"]).activate()
    wb.close()
    provisoire.replace(chemin)


def main():
    source = Path(sys.argv[1]) if len(sys.argv) > 1 else CLASSEUR
    registre, d, c, jour = lire_json(REGISTRE), lire_js("donnees.js"), lire_js("complement.js"), date.today()
    saisies = lire_json(SAISIES) if SAISIES.exists() else {"valeurs": [], "avancement": {}, "photos": {}}
    try:
        if source.exists():
            saisies, changements, erreurs = fusionner(registre, saisies, *lire_classeur(source), jour.year)
            if erreurs:
                sys.exit(f"{source.name} : rien n'a été enregistré.\n  " + "\n  ".join(erreurs))
            print("\n".join("  " + x for x in changements) or "  aucune nouvelle saisie")
        elif len(sys.argv) > 1:
            sys.exit(f"{source} : fichier introuvable.")
        annee, photos = photographies(d)
        for code, valeur in photos.items():
            saisies["photos"].setdefault(code, {})[str(annee)] = valeur
        p = construire(registre, saisies, d, c, jour)
        # Le classeur d'abord : s'il est ouvert dans Excel, tout s'arrête avant d'écrire le reste
        ecrire_classeur(p, CLASSEUR)
    except PermissionError:
        sys.exit("Le classeur est ouvert dans Excel : l'enregistrer, le fermer, puis relancer.")
    ecrire(SAISIES, json.dumps(saisies, ensure_ascii=False, indent=1) + "\n")
    ecrire(PAGE, "window.INDICATEURS=" + json.dumps(p, ensure_ascii=False) + ";\n")
    n = [sum(x["etat"] == e for x in p["socle"]) for e in ETATS]
    print(f"Indicateurs : {len(p['socle'])} suivis, dont {n[0]} à jour, {n[1]} à actualiser et {n[2]} à demander ou à collecter. {len(p['recensement'])} recensés dans les documents.")


if __name__ == "__main__":
    main()
