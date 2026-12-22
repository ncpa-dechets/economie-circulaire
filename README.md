# Observatoire de l'économie circulaire – NCPA

Où en est l'économie circulaire dans les 38 communes de Normandie Cabourg Pays d'Auge. **Version de travail.**

Le site suit six étapes : produire, construire, partager, faire durer, coopérer, recycler.
`site/index.html` présente les étapes, `site/explorer.html` donne accès à la carte et aux données détaillées.

## Mettre à jour les données

Il faut Python 3.11 ou plus récent. Une seule fois :

```powershell
python -m pip install -r scripts/requirements.txt
```

Puis, à chaque mise à jour (environ une minute) :

```powershell
python scripts/tout_mettre_a_jour.py
```

La commande enchaîne six étapes et s'arrête à la première erreur :

| Étape | Script | Résultat |
|---|---|---|
| 1. Collecte | `collecter.py` | Données ouvertes dans `data/raw/` (non versionné) |
| 2. SIRENE | `extraire_sirene.py` | Totaux par commune et activité dans `data/processed/` |
| 3. Calcul | `calculer.py` | `site/data/donnees.js` et `site/data/csv/` |
| 4. Six étapes | `calculer_etapes.py` | `site/data/complement.js` : bio, permis, logements, friches, emploi par commune |
| 5. Tests | `tests/test_calculs.py` | Calculs vérifiés sur des cas connus |
| 6. Contrôles | `controler.py` | Cohérence, complétude, absence de données personnelles |

Pour publier, enregistrer les changements (commit) puis les envoyer (push) sur `main`.
GitHub relance les tests et les contrôles, et ne publie que s'ils réussissent.

## Règles

- Aucun chiffre n'est saisi dans les pages. Les rares valeurs sans API sont dans `data/config/reperes.json`, avec leur source.
- Les textes des étapes sont dans `site/assets/etapes.js`. Leurs principaux constats sont contrôlés : si les données les contredisent, la publication est bloquée.
- La colonne « Ce que fait NCPA » d'une étape s'affiche dès qu'une de ses pistes (`implique`) reçoit un troisième texte.
- Les filières (codes NAF), les territoires comparés et les libellés se règlent dans `data/config/`.
- Seul le dossier `site/` est publié. `docs/` et `data/archives/` restent sur le poste.
- En janvier 2027, SIRENE passe à la NAF 2025 : `extraire_sirene.py` s'arrêtera avec un message tant que `filieres.json` n'aura pas été adapté.

## Voir le site en local

Ouvrir `site/index.html`. Une connexion est nécessaire pour la carte.
