# Observatoire de l'économie circulaire – NCPA

Où en est l'économie circulaire dans les 38 communes de Normandie Cabourg Pays d'Auge. **Version de travail.**

Le site suit six thèmes : se nourrir et cultiver, bâtir et aménager, s'équiper, accueillir, entreprendre, montrer l'exemple. Un bilan des déchets les complète.
`site/index.html` présente les thèmes, `site/explorer.html` donne accès à la carte et aux données détaillées.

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
| 4. Six thèmes | `calculer_themes.py`, `sources_themes.py` | `site/data/complement.js` : bio, permis, logements, friches, emploi, cantines, marchés publics, aides, cimenterie, tourisme, circuits courts |
| 5. Tests | `tests/test_calculs.py` | Calculs vérifiés sur des cas connus |
| 6. Contrôles | `controler.py` | Cohérence, complétude, absence de données personnelles |

Pour publier, enregistrer les changements (commit) puis les envoyer (push) sur `main`.
GitHub relance les tests et les contrôles, et ne publie que s'ils réussissent.

## Règles

- Aucun chiffre n'est saisi dans les pages. Les rares valeurs sans API sont dans `data/config/reperes.json`, avec leur source. Les chiffres cités par d'autres territoires sont dans `site/assets/retours.js`, avec un lien vers la page d'origine.
- Les textes des thèmes et du bilan sont dans `site/assets/themes.js`. Leurs principaux constats sont contrôlés : si les données les contredisent, la publication est bloquée.
- Chaque piste (`implique`) indique son levier : `eviter`, `prolonger` ou `recycler`. La colonne « Déjà lancé ou prévu ici » s'affiche dès qu'une piste reçoit un quatrième élément : `["texte", "document"]`, où le document est déclaré dans `retours.js`.
- Pour ajouter un exemple d'un autre territoire, compléter `site/assets/retours.js`. Lieu, année, action, résultat, source et lien sont obligatoires, et la publication est bloquée s'il en manque un. N'y mettre que ce qui a été lu dans la source.
- Les lieux de la carte des circuits courts sont dans `data/config/circuits_courts.json`, tenu à la main : ni nom de contact, ni téléphone, ni adresse électronique. Le certificat bio est revérifié à chaque collecte. Si un nouveau vendeur bio apparaît, le calcul s'arrête et demande de l'ajouter à la liste ou de l'écarter.
- Les filières (codes NAF), les territoires comparés et les libellés se règlent dans `data/config/`.
- Seul le dossier `site/` est publié. `docs/` et `data/archives/` restent sur le poste.
- En janvier 2027, SIRENE passe à la NAF 2025 : `extraire_sirene.py` s'arrêtera avec un message tant que `filieres.json` n'aura pas été adapté.

## Voir le site en local

Ouvrir `site/index.html`. Une connexion est nécessaire pour la carte.
