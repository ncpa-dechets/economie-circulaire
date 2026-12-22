# Observatoire de l'économie circulaire – NCPA

Site de présentation des premiers indicateurs et de la carte des lieux de l'économie circulaire
des 38 communes de Normandie Cabourg Pays d'Auge. **Version de travail.**

## Mettre à jour les données

Il faut Python 3.11 ou plus récent. Une seule fois :

```powershell
python -m pip install -r scripts/requirements.txt
```

Puis, à chaque mise à jour (environ une minute) :

```powershell
python scripts/tout_mettre_a_jour.py
```

La commande enchaîne cinq étapes et s'arrête à la première erreur :

| Étape | Script | Résultat |
|---|---|---|
| 1. Collecte | `collecter.py` | Données ouvertes dans `data/raw/` (non versionné) |
| 2. SIRENE | `extraire_sirene.py` | Totaux par commune et activité dans `data/processed/` |
| 3. Calcul | `calculer.py` | `site/data/donnees.js` et `site/data/csv/` |
| 4. Tests | `tests/test_calculs.py` | Calculs vérifiés sur des cas connus |
| 5. Contrôles | `controler.py` | Cohérence, complétude, absence de données personnelles |

Pour publier, enregistrer les changements (commit) puis les envoyer (push) sur `main`.
GitHub relance les tests et les contrôles, et ne publie que s'ils réussissent.

## Règles

- Aucun chiffre n'est saisi dans les pages. Les rares valeurs sans API sont dans `data/config/reperes.json`, avec leur source.
- Les filières (codes NAF), les territoires comparés et les libellés se règlent dans `data/config/`.
- Seul le dossier `site/` est publié. `docs/` et `data/archives/` restent sur le poste.
- En janvier 2027, SIRENE passe à la NAF 2025 : `extraire_sirene.py` s'arrêtera avec un message tant que `filieres.json` n'aura pas été adapté.

## Voir le site en local

Ouvrir `site/index.html`. Une connexion est nécessaire pour la carte.
