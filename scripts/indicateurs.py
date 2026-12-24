"""Suivi des indicateurs : relit les saisies du classeur Excel, puis régénère la page de suivi et le classeur.

Usage : python scripts/indicateurs.py [classeur.xlsx]
Sans argument, relit site/data/suivi-indicateurs.xlsx. Avec un argument, relit une copie remplie par quelqu'un d'autre.

data/config/indicateurs.json           la liste, les documents d'origine et leurs indicateurs (tenu à la main)
data/config/indicateurs_saisies.json   les valeurs saisies dans Excel (écrit par ce script)
"""
import json
import re
import sys
import zipfile
from datetime import date
from pathlib import Path
from xml.etree import ElementTree

from commun import CONFIG, SITE, ecrire, lire_json

REGISTRE, SAISIES = CONFIG / "indicateurs.json", CONFIG / "indicateurs_saisies.json"
PAGE, CLASSEUR = SITE / "data" / "indicateurs.js", SITE / "data" / "suivi-indicateurs.xlsx"
FEUILLES = {"saisie": "À remplir", "vue": "Vue d'ensemble"}
SOURCE, REMARQUE = "Source (facultatif)", "Remarque (facultatif)"
ETATS = {"jour": "À jour", "ancien": "À actualiser", "vide": "À remplir"}
AUTO = "Calcul automatique"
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


def bilan(p):
    """Le décompte affiché à l'identique dans le classeur et sur la page de suivi : (début, lignes déjà remplies, total des lignes à remplir)."""
    manuels = [x for x in p["socle"] if x["mode"] == "manuel"]
    debut = f"{len(p['socle'])} indicateurs : {len(p['socle']) - len(manuels)} calculés automatiquement, {len(manuels)} à remplir par les services, dont "
    return debut, sum(x["etat"] == "jour" for x in manuels), len(manuels)


def phrase(debut, n, total):
    return f"{debut}{n} déjà rempli{'s' if n > 1 else ''}. Il en reste {total - n}."


def legende(attendue):
    """Le sens des trois états, repris dans le classeur et sur la page de suivi."""
    return f"{ETATS['jour']} : chiffre de {attendue} ou après. {ETATS['ancien']} : chiffre plus ancien. {ETATS['vide']} : pas encore de chiffre ici, il existe peut-être déjà en interne."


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
        # « compter » ne sert qu'au classeur. « piste » est la remarque affichée tant que le service n'en a pas écrit une
        ligne = {**{k: v for k, v in x.items() if k not in ("compter", "piste")}, "valeurs": valeurs, "etat": etat(valeurs, attendue),
                 "rempli_par": AUTO if x["mode"] == "auto" else x["service"].split(", ")[0]}
        if avancement := saisies["avancement"].get(x["id"]) or x.get("piste"):
            ligne["avancement"] = avancement
        socle.append(ligne)
    p = {**registre, "genere_le": jour.isoformat(), "annee_attendue": attendue, "socle": socle, "etats": ETATS, "legende": legende(attendue)}
    return {**p, "bilan": phrase(*bilan(p))}


def nombre(v):
    """Accepte 12,5 écrit en texte."""
    if isinstance(v, str):
        v = v.replace("\u202f", "").replace("\u00a0", "").replace(" ", "").replace(",", ".")
    return None if isinstance(v, bool) else float(v)


def fusionner(registre, saisies, lignes, avancement, annee_max):
    """Ajoute les lignes du classeur aux saisies. Renvoie (nouvelles saisies, changements, erreurs).

    lignes : [(numéro de ligne, code, année, valeur, source)]. Une valeur vidée dont la source est restée est effacée, une ligne vide ou absente est conservée.
    Sans source, le service est cité. avancement : {code: remarque}. Une remarque vide ne change rien, un tiret l'efface.
    """
    modes, services = {x["id"]: x["mode"] for x in registre["socle"]}, {x["id"]: x.get("service") for x in registre["socle"]}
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
        elif PERSONNEL.search(source):
            erreurs.append(f"ligne {n} : ni téléphone ni adresse électronique, la page est publique")
        else:
            vues.add(cle)
            valeur = int(valeur) if valeur == int(valeur) else valeur
            source = source or f"Transmis par : {services[code]}"
            nouveau, ancien = {"code": code, "annee": annee, "valeur": valeur, "source": source}, gardees.get(cle)
            if nouveau != ancien:
                changements.append(f"{code} {annee} : {ancien['valeur'] if ancien else 'vide'} → {valeur}")
            gardees[cle] = nouveau
    suivi = dict(saisies["avancement"])
    for code, texte in avancement.items():
        texte = str(texte or "").strip()
        if code not in modes:
            erreurs.append(f"remarque : le code « {code} » n'existe pas dans la liste")
        elif PERSONNEL.search(texte):
            erreurs.append(f"remarque, {code} : ni téléphone ni adresse électronique, la page est publique")
        elif texte and texte != suivi.get(code, "-"):
            changements.append(f"{code} : remarque " + ("effacée" if texte == "-" else "mise à jour"))
            suivi[code] = "" if texte == "-" else texte
    ordre = list(modes)
    valeurs = sorted(gardees.values(), key=lambda s: (ordre.index(s["code"]) if s["code"] in ordre else 999, s["annee"]))
    return {**saisies, "valeurs": valeurs, "avancement": {k: v for k, v in suivi.items() if v}}, changements, erreurs


def lire_classeur(chemin):
    from openpyxl import load_workbook
    wb = load_workbook(chemin, data_only=True, read_only=True)
    nom = FEUILLES["saisie"]
    if nom not in wb.sheetnames:
        sys.exit(f"{chemin} : la feuille « {nom} » est introuvable." + (" C'est l'ancien modèle : recopier les valeurs dans le nouveau classeur." if "Saisie" in wb.sheetnames else ""))
    lignes = list(wb[nom].iter_rows(values_only=True))
    wb.close()
    debut = next((i for i, l in enumerate(lignes) if l and l[0] == "Code"), None)
    colonnes = {} if debut is None else {str(t): i for i, t in enumerate(lignes[debut]) if t}
    if not {"Année", "Valeur", SOURCE, REMARQUE} <= set(colonnes):
        sys.exit(f"{chemin} : une colonne de la feuille « {nom} » a été renommée ou supprimée.")
    lues = [(n, *(l[colonnes[t]] if colonnes[t] < len(l) else None for t in ("Code", "Année", "Valeur", SOURCE, REMARQUE))) for n, l in enumerate(lignes[debut + 1:], debut + 2)]
    return [x[:5] for x in lues], {str(x[1]).strip(): x[5] for x in lues if x[1]}


def contenu_classeur(chemin):
    """Texte et nombres affichés dans le classeur, {feuille: [[cellules]]}, sans bibliothèque : les contrôles tournent aussi sur GitHub."""
    ns = {"x": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
    with zipfile.ZipFile(chemin) as z:
        lire = lambda nom: ElementTree.fromstring(z.read(nom))
        communs = ["".join(t.text or "" for t in s.iterfind(".//x:t", ns)) for s in lire("xl/sharedStrings.xml")] if "xl/sharedStrings.xml" in z.namelist() else []
        rel = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"
        cibles = {r.get("Id"): "xl/" + r.get("Target").removeprefix("/xl/") for r in lire("xl/_rels/workbook.xml.rels")}
        feuilles = {}
        for f in lire("xl/workbook.xml").iterfind("x:sheets/x:sheet", ns):
            lignes = feuilles[f.get("name")] = []
            for r in lire(cibles[f.get(rel)]).iterfind("x:sheetData/x:row", ns):
                ligne = {}
                for c in r.iterfind("x:c", ns):
                    v = c.find("x:v", ns)
                    texte = "".join(t.text or "" for t in c.iterfind("x:is//x:t", ns)) if v is None else communs[int(v.text)] if c.get("t") == "s" else v.text
                    ligne[re.match(r"[A-Z]+", c.get("r"))[0]] = texte or ""
                lignes.append(ligne)
    return feuilles


def ecarts_classeur(p, feuilles):
    """Différences entre le classeur et la page de suivi : lignes, services, états, chiffres et décompte."""
    if set(feuilles) != set(FEUILLES.values()):
        return ["feuilles du classeur"]
    codes = {x["id"]: x for x in p["socle"]}
    # La colonne A ne contient que l'en-tête et les codes
    lignes = {cle: {l["A"]: l for l in feuilles[nom] if l.get("A") and l["A"] != "Code"} for cle, nom in FEUILLES.items()}
    saisie, vue, ecarts = lignes["saisie"], lignes["vue"], []
    if set(saisie) != {k for k, x in codes.items() if x["mode"] == "manuel"}:
        ecarts.append("lignes à remplir")
    if set(vue) != set(codes):
        ecarts.append("lignes de la vue d'ensemble")
    if ecarts:
        return ecarts
    for cle, nom in FEUILLES.items():
        if not any(p["bilan"] in l.values() for l in feuilles[nom]):
            ecarts.append(f"décompte de la feuille « {nom} »")
    egal = lambda cellule, v: bool(cellule) == (v is not None) and (v is None or abs(float(cellule) - v) < 1e-6)
    for k, l in saisie.items():
        x = codes[k]
        if l.get("B") != x["rempli_par"]:
            ecarts.append(f"{k} : service")
        if not egal(l.get("G"), x["valeurs"][-1][1] if x["etat"] == "jour" else None):
            ecarts.append(f"{k} : valeur à remplir")
    for k, l in vue.items():
        x = codes[k]
        dernier = x["valeurs"][-1] if x["valeurs"] else (None, None)
        if l.get("H") != p["etats"][x["etat"]]:
            ecarts.append(f"{k} : état")
        if l.get("I") != x["rempli_par"]:
            ecarts.append(f"{k} : rempli par")
        if not (egal(l.get("D"), dernier[1]) and egal(l.get("F"), dernier[0])):
            ecarts.append(f"{k} : dernier chiffre")
    return ecarts


def objectif(cible, attendue):
    """L'objectif en quelques mots : « 655 kg en 2030 ». Le détail reste sur la page de suivi."""
    if not cible:
        return ""
    texte, annee = cible["texte"].split(", ")[0], cible["annee"]
    return texte + (f" en {annee}" if annee and annee > attendue and str(annee) not in texte else "")


def ecrire_classeur(p, registre, saisies, chemin):
    """Deux feuilles : une ligne à remplir par indicateur, puis la vue d'ensemble, qui se met à jour dans Excel."""
    import xlsxwriter
    provisoire = chemin.with_name(chemin.stem + ".tmp.xlsx")
    wb = xlsxwriter.Workbook(provisoire)
    wb.set_properties({"title": "Suivi des indicateurs de l'économie circulaire", "company": "Normandie Cabourg Pays d'Auge", "created": date.fromisoformat(p["genere_le"])})
    trait = {"bottom": 1, "bottom_color": "#E2DED5"}
    f = lambda **k: wb.add_format({"font_name": "Calibri", "font_size": 11, "valign": "vcenter", **k})
    grand, consigne, discret = f(bold=True, font_size=18, font_color="#B91E27"), f(font_size=12), f(font_color="#566163")
    entete = f(bold=True, text_wrap=True, bg_color="#1B211F", font_color="#FFFFFF")
    # Un filet plus marqué sépare les services ou les piliers
    paire = lambda **k: [f(text_wrap=True, **trait, **k), f(text_wrap=True, **trait, top=2, top_color="#7B8463", **k)]
    texte, gras, gris = paire(), paire(bold=True), paire(font_color="#566163")
    case = {"border": 1, "border_color": "#D8CFA0", "locked": False}
    annee, valeur = f(num_format="0", align="center", bg_color="#FFF2B3", **case), f(num_format="General", align="center", bold=True, bg_color="#FFF2B3", **case)
    libre = f(text_wrap=True, bg_color="#FFFBE8", **case)
    an, nombres = paire(num_format="0", align="center"), {n: paire(num_format="#,##0" + ("." + "0" * n if n else ""), align="center", bold=True) for n in (0, 1)}

    def feuille(cle, titre, sous, colonnes, onglet, figees):
        ws = wb.add_worksheet(FEUILLES[cle])
        ws.hide_gridlines(2)
        ws.set_tab_color(onglet)
        ws.write(0, 1, titre, grand)
        ws.write(1, 1, sous, consigne)
        ws.set_row(0, 28)
        ws.set_row(1, 20)
        for i, (t, largeur) in enumerate(colonnes):
            ws.set_column(i, i, largeur, None, {"hidden": t == "Code"})
            ws.write(3, i, t, entete)
        ws.set_row(3, 34)
        ws.freeze_panes(4, figees)
        ws.set_landscape()
        ws.set_paper(9)
        ws.fit_to_pages(1, 0)
        ws.repeat_rows(3)
        # Sans mot de passe : évite seulement d'écrire à côté des cases jaunes
        ws.protect("", {"autofilter": True, "format_columns": True, "format_rows": True})
        return ws

    # --- À remplir : une ligne par indicateur, regroupée par service
    aide = {x["id"]: x["compter"] for x in registre["socle"] if x["mode"] == "manuel"}
    service = lambda x: x["rempli_par"]
    ordre = list(dict.fromkeys(service(x) for x in p["socle"]))
    manuels = sorted((x for x in p["socle"] if x["mode"] == "manuel"), key=lambda x: ordre.index(service(x)))
    fin = 4 + len(manuels)
    ws = feuille("saisie", "Indicateurs de l'économie circulaire", "Remplissez les cases jaunes de votre service. Un chiffre inconnu ? Laissez la case vide. Ce fichier est public : ni nom, ni téléphone, ni adresse électronique.",
                 [("Code", 8), ("Service", 21), ("Indicateur", 34), ("Ce qu'on compte", 44), ("Unité", 16), ("Année", 8), ("Valeur", 12), (SOURCE, 30), (REMARQUE, 30)], "#E0B400", 3)
    # Même phrase que sur la page de suivi. Elle avance à chaque chiffre récent saisi
    debut = bilan(p)[0]
    compte = f"COUNTIFS('{FEUILLES['saisie']}'!$G$5:$G${fin},\">=0\",'{FEUILLES['saisie']}'!$F$5:$F${fin},\">={p['annee_attendue']}\")"
    decompte = f'="{debut}"&{compte}&IF({compte}>1," déjà remplis. Il en reste "," déjà rempli. Il en reste ")&({len(manuels)}-{compte})&"."'
    ws.write_formula(2, 1, decompte, discret, p["bilan"])
    for l, x in enumerate(manuels, 4):
        nouveau = l > 4 and service(x) != service(manuels[l - 5])
        a, v, s = x["valeurs"][-1] if x["etat"] == "jour" else (p["annee_attendue"], None, None)
        for k, (t, style) in enumerate([(x["id"], gris), (service(x), gras), (x["nom"], gras), (aide[x["id"]], texte), (x["unite"], gris)]):
            ws.write(l, k, t, style[nouveau])
        for k, (t, style) in enumerate([(a, annee), (v, valeur), (s, libre), (saisies["avancement"].get(x["id"]), libre)], 5):
            ws.write(l, k, t, style) if t is not None else ws.write_blank(l, k, None, style)
        ws.set_row(l, 16 * max(2, -(-len(s or "") // 27), -(-len(saisies["avancement"].get(x["id"], "")) // 27)) + 4)
    ws.autofilter(3, 0, fin - 1, 8)
    ws.conditional_format(4, 6, fin - 1, 6, {"type": "no_blanks", "format": wb.add_format({"bg_color": "#DDE8CF"})})
    ws.data_validation(4, 5, fin - 1, 5, {"validate": "integer", "criteria": "between", "minimum": 2000, "maximum": 2100, "error_title": "Année", "error_message": "Une année, par exemple 2025."})
    ws.data_validation(4, 6, fin - 1, 6, {"validate": "decimal", "criteria": ">=", "value": 0, "error_title": "Valeur", "error_message": "Un nombre seul, sans unité."})
    ws.set_selection(4, 6, 4, 6)

    # --- Vue d'ensemble : lecture seule
    n1 = 4 + len(p["socle"])
    ws = feuille("vue", "Vue d'ensemble", "Rien à écrire ici. " + p["legende"],
                 [("Code", 8), ("Pilier", 32), ("Indicateur", 56), ("Dernier chiffre", 15), ("Unité", 24), ("Année", 9), ("Objectif", 40), ("État", 26), ("Rempli par", 32)], "#5D6643", 3)
    ws.write_formula(2, 1, decompte, discret, p["bilan"])
    zone = lambda col, n: f"INDEX('{FEUILLES['saisie']}'!${col}$5:${col}${fin},MATCH($A{n},'{FEUILLES['saisie']}'!$A$5:$A${fin},0))"
    for l, x in enumerate(p["socle"], 4):
        n, nouveau = l + 1, l > 4 and x["pilier"] != p["socle"][l - 5]["pilier"]
        a, v = x["valeurs"][-1][:2] if x["valeurs"] else ("", "")
        for k, (t, style) in {0: (x["id"], gris), 1: (p["piliers"][x["pilier"]], texte), 2: (x["nom"], gras), 4: (x["unite"], gris), 6: (objectif(x["cible"], p["annee_attendue"]), texte),
                              8: (x["rempli_par"], gris)}.items():
            ws.write(l, k, t, style[nouveau])
        for k, connu, col, style in ((3, v, "G", nombres[x["decimales"]]), (5, a, "F", an)):
            if x["mode"] == "auto":
                ws.write(l, k, connu, style[nouveau])
            else:
                # La saisie l'emporte dès qu'elle est aussi récente que le dernier chiffre connu
                ws.write_formula(l, k, f'=IF(AND({zone("G", n)}<>"",{zone("F", n)}>={a or 0}),{zone(col, n)},{connu if connu != "" else chr(34) * 2})', style[nouveau], connu)
        ws.write_formula(l, 7, f'=IF($F{n}="","{ETATS["vide"]}",IF($F{n}>={p["annee_attendue"]},"{ETATS["jour"]}","{ETATS["ancien"]}"))', texte[nouveau], ETATS[x["etat"]])
        ws.set_row(l, 21)
    for cle, fond, encre in (("jour", "#DDE8CF", "#3F4A2B"), ("ancien", "#FBE7CC", "#7A4A0C"), ("vide", "#FFF2B3", "#5C4A00")):
        ws.conditional_format(4, 7, n1 - 1, 7, {"type": "cell", "criteria": "==", "value": f'"{ETATS[cle]}"', "format": wb.add_format({"bg_color": fond, "font_color": encre})})
    ws.autofilter(3, 0, n1 - 1, 8)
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
        ecrire_classeur(p, registre, saisies, CLASSEUR)
    except PermissionError:
        sys.exit("Le classeur est ouvert dans Excel : l'enregistrer, le fermer, puis relancer.")
    ecrire(SAISIES, json.dumps(saisies, ensure_ascii=False, indent=1) + "\n")
    ecrire(PAGE, "window.INDICATEURS=" + json.dumps(p, ensure_ascii=False) + ";\n")
    n = [sum(x["etat"] == e for x in p["socle"]) for e in ETATS]
    print(f"{p['bilan']}\nÉtats : {n[0]} à jour, {n[1]} à actualiser et {n[2]} à remplir. {len(p['recensement'])} indicateurs recensés dans les documents.")


if __name__ == "__main__":
    main()
