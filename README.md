# Observatoire de l'économie circulaire – NCPA

Où en est l'économie circulaire dans les 38 communes de Normandie Cabourg Pays d'Auge. **Version de travail.**

L'entrée du site est une roue cliquable, d'après le schéma de l'ADEME : trois axes et sept piliers (approvisionnement durable, écoconception, écologie industrielle et territoriale, économie de la fonctionnalité, consommation responsable, allongement de la durée d'usage, recyclage).

Chaque page a quatre volets : état des lieux, déjà engagé, ailleurs, à engager. L'état des lieux commence par les indicateurs à suivre, avec ou sans chiffre, dans un bloc replié. Viennent ensuite trois ou quatre chiffres repères, les cartes et les graphiques. Chaque action engagée a un statut (`place`, `prevu`, `envisage`), un porteur et une source, avec la page quand c'est un PDF. Ces textes sont dans `site/assets/piliers.js`, les exemples et les documents dans `site/assets/retours.js`.
`site/index.html` présente les piliers, `site/sources.html` réunit les sources, les fichiers à télécharger et les précautions de lecture. `site/explorer.html` ne fait que rediriger les anciens liens.

## Mettre à jour les données

Il faut Python 3.11 ou plus récent. Une seule fois :

```powershell
python -m pip install -r scripts/requirements.txt
```

Puis, à chaque mise à jour (environ deux minutes) :

```powershell
python scripts/tout_mettre_a_jour.py
```

La commande enchaîne sept étapes et s'arrête à la première erreur :

| Étape | Script | Résultat |
|---|---|---|
| 1. Collecte | `collecter.py` | Données ouvertes dans `data/raw/` (non versionné) |
| 2. SIRENE et ESS | `extraire_sirene.py`, `extraire_ess.py` | Totaux par commune et activité, structures de l'économie sociale et solidaire, dans `data/processed/` |
| 3. Calcul | `calculer.py` | `site/data/donnees.js` et `site/data/csv/` |
| 4. Sept piliers | `calculer_themes.py`, `sources_themes.py`, `sources_piliers.py` | `site/data/complement.js` : bio, permis, logements, friches, emploi, cantines, marchés publics, cimenterie, tourisme, circuits courts, zones d'activités, projets aidés, économie solidaire, temps d'accès |
| 5. Indicateurs | `indicateurs.py` | `site/data/indicateurs.js` et `site/data/suivi-indicateurs.xlsx` |
| 6. Tests | `tests/test_calculs.py` | Calculs vérifiés sur des cas connus |
| 7. Contrôles | `controler.py` | Cohérence, complétude, absence de données personnelles |

Pour publier, enregistrer les changements (commit) puis les envoyer (push) sur `main`.
GitHub relance les tests et les contrôles, et ne publie que s'ils réussissent.
Il ajoute alors un numéro de version aux scripts, aux styles et aux données appelés par les pages (`suivi.js?v=…`). Sans lui, un navigateur peut associer une page à jour à un ancien script gardé en mémoire, et la page reste vide. Ne rien ajouter à la main dans `site/`.

## Suivre les indicateurs

`site/suivi.html` présente la liste des indicateurs suivis dans la durée, leur source, leur objectif et leur état. Un lien y mène depuis l'en-tête de chaque page. Elle est publique : n'y mettre ni nom de personne ni information confidentielle.

1. Ouvrir `site/data/suivi-indicateurs.xlsx`, remplir les cases jaunes de la feuille « À remplir », enregistrer et fermer. Une ligne par indicateur, regroupée par service. La source est facultative : sans elle, le site écrit « Donnée transmise à l'observatoire ».
2. Lancer `python scripts/indicateurs.py`. Le classeur est relu et contrôlé, puis la page et le classeur sont régénérés. En cas d'erreur, rien n'est enregistré.
3. Publier.

Pour intégrer une copie remplie par un autre service : `python scripts/indicateurs.py chemin/de/la/copie.xlsx`. Les changements s'affichent un par un.

- Pour ajouter une autre année, changer l'année de la ligne : les valeurs déjà enregistrées sont conservées.
- Pour effacer une valeur, vider la case « Valeur » et laisser la source. Pour effacer une remarque, écrire un tiret.
- La seconde feuille, « Vue d'ensemble », ne se remplit pas. Le recensement et les documents ne sont plus dans le classeur : ils sont sur la page de suivi.

- La liste, les documents et le recensement sont dans `data/config/indicateurs.json`. Pour ajouter un indicateur, copier une ligne de `socle` et lui donner un nouveau code. `compter` est la consigne courte affichée dans le classeur, `definition` le texte complet affiché sur le site. Ne jamais réutiliser un code.
- Les valeurs saisies sont dans `data/config/indicateurs_saisies.json`, écrit par le script. Passer par Excel, pas par ce fichier.
- Trois états, partout les mêmes : « À jour », « À actualiser » et « À remplir ». Leurs libellés, le décompte (« 37 indicateurs : 12 calculés automatiquement… ») et la colonne « Rempli par » du classeur sont écrits une seule fois, dans `scripts/indicateurs.py`. Le classeur et le site les reprennent, et `scripts/controler.py` bloque la publication si les deux ne concordent plus.
- Le service qui remplit chaque indicateur (`service` dans `indicateurs.json`) n'apparaît que dans les fichiers Excel. Ne pas l'afficher sur le site, ni le nommer dans `piste`.
- Chaque pilier montre ses indicateurs, avec ou sans chiffre. À un indicateur sans chiffre, il faut un texte « Où en est-on » : `piste` dans `indicateurs.json`, remplacé par la remarque du service dès qu'il en écrit une. Ceux du groupe « Transversal » sont sur l'accueil.
- Les indicateurs de l'ADEME portent un code (`eci_…`, `cae_…`) et renvoient au document `ademe`. Si la mesure s'écarte de sa définition, le dire dans `ecart`, à côté du code : la fiche l'explique et perd la mention « Indicateur ADEME ». Le document `referentiel` est la grille d'actions en PDF : elle donne des seuils, pas des indicateurs.
- Une valeur automatique reprend un chiffre déjà calculé pour le site (`automatiques` dans `scripts/indicateurs.py`). Les comptages SIRENE, connus seulement au jour de la collecte, sont conservés une fois par an.

## Recueillir des avis sur la liste

`site/avis.html` permet de dire, pour chaque indicateur, s'il faut le suivre et si la donnée est disponible, d'ajouter une remarque et de proposer d'autres indicateurs. Un lien y mène depuis la page de suivi.

- Les réponses restent dans le navigateur de la personne. Rien n'est envoyé : elle exporte un fichier Excel et le transmet elle-même.
- Ce fichier (`avis-indicateurs-….xlsx`) sert à décider de la liste. Il est distinct de `suivi-indicateurs.xlsx`, qui sert à saisir les chiffres, et aucun script ne le relit : reporter les décisions dans `data/config/indicateurs.json`. Ne pas le placer dans `site/`, qui est public.
- La page reprend `site/data/indicateurs.js` : un indicateur ajouté ou retiré de la liste l'est aussi ici. Les réponses sont rattachées au code de l'indicateur.
- Le fichier Excel est fabriqué par `site/assets/classeur.js`, sans bibliothèque.

## Règles

- Aucun chiffre n'est saisi dans les pages. Les rares valeurs sans API sont dans `data/config/reperes.json`, avec leur source. Les chiffres cités par d'autres territoires sont dans `site/assets/retours.js`, avec un lien vers la page d'origine.
- Les textes et les repères des piliers sont dans `site/assets/piliers.js`, le dessin de la roue dans `site/assets/roue.js`. Un chiffre de contexte s'ajoute avec `repere("nom", valeur, "précision")`. Les indicateurs, eux, viennent du classeur de suivi. Leurs principaux constats sont contrôlés : si les données les contredisent, la publication est bloquée.
- Chaque piste (`implique`) indique son levier : `eviter`, `prolonger` ou `recycler`. La colonne « Déjà lancé ou prévu ici » s'affiche dès qu'une piste reçoit un quatrième élément : `["texte", "document"]`, où le document est déclaré dans `retours.js`.
- Pour ajouter un exemple d'un autre territoire, compléter `site/assets/retours.js`. Lieu, année, action, résultat, source et lien sont obligatoires, et la publication est bloquée s'il en manque un. N'y mettre que ce qui a été lu dans la source.
- Les lieux de la carte des circuits courts sont dans `data/config/circuits_courts.json`, tenu à la main : ni nom de contact, ni téléphone, ni adresse électronique. Le certificat bio est revérifié à chaque collecte. Si un nouveau vendeur bio apparaît, le calcul s'arrête et demande de l'ajouter à la liste ou de l'écarter.
- Les projets d'écoconception et de tourisme durable aidés par l'ADEME sont décrits dans `data/config/projets_ademe.json`. Si un nouveau projet apparaît, le calcul s'arrête et demande de le décrire ou de l'écarter.
- Les structures de l'économie sociale et solidaire liées à l'économie circulaire sont décrites dans `data/config/ess.json`. La liste d'ESS France (des SIREN) est croisée avec SIRENE puis avec le Répertoire national des associations, et des mots-clés signalent celles à relire. Si une nouvelle apparaît, le calcul s'arrête et demande de la décrire ou de l'écarter.
- Les photos des bandeaux sont dans `site/assets/photos/`, une par pilier et une pour l'accueil (WebP, 1920 px de large, 300 ko au plus). Pour en changer, remplacer le fichier et mettre à jour son crédit dans `PHOTOS` (`site/assets/accueil.js`). N'utiliser que des photos du domaine public, CC0, ou dont NCPA a les droits.
- Les filières (codes NAF), les territoires comparés et les libellés se règlent dans `data/config/`.
- Seul le dossier `site/` est publié. `docs/` et `data/archives/` restent sur le poste.
- En janvier 2027, SIRENE passe à la NAF 2025 : `extraire_sirene.py` s'arrêtera avec un message tant que `filieres.json` n'aura pas été adapté.

## Voir le site en local

Ouvrir `site/index.html`. Une connexion est nécessaire pour la carte.
