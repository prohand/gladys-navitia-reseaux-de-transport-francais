# Navitia (transports français)

Suivez les prochains passages et les perturbations de la plupart des réseaux urbains et régionaux français, grâce à l'API [Navitia](https://www.navitia.io).

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Navitia (transports français)** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

1. Créez un compte gratuit sur [navitia.io](https://www.navitia.io/register) et copiez votre **clé d'API**.
2. Choisissez la **couverture** de votre réseau (`sncf`, `fr-idf` pour l'Île-de-France, `fr-se`...).
3. Listez les **arrêts** à suivre, séparés par des virgules ou des retours à la ligne (par exemple `stop_area:SNCF:87271007|Gare de Lyon`). Le `|Nom` facultatif nomme l'appareil. Trouvez les identifiants avec la recherche `places` de Navitia.
4. Enregistrez, puis utilisez **Tester la connexion Navitia**. L'intervalle de rafraîchissement est d'une minute au minimum.

## Utilisation

Chaque arrêt devient un appareil, trouvé par le scan de Gladys, avec : les minutes avant le prochain passage, avant le suivant, un résumé texte des prochains passages (ligne, direction) et les perturbations en cours. Utilisez-les dans vos tableaux de bord et vos scènes, avec les déclencheurs, actions et le widget ci-dessous.

## Scènes et tableaux de bord

### Déclencheurs de scène

Tous peuvent être limités à un arrêt (champ **Arrêt**). Laissé vide, n'importe quel arrêt déclenche la scène.

- **Passages mis à jour** : après chaque lecture d'un arrêt (selon l'intervalle de rafraîchissement). Variables : nom de l'arrêt, prochaine ligne, prochaine direction, minutes avant le prochain passage et le suivant, résumé des prochains passages, nombre de perturbations.
- **Nouvelle perturbation** : une perturbation apparaît sur les prochains passages d'un arrêt. Filtre facultatif par **effet** (trafic interrompu, trafic réduit, retards importants, déviation...). Variables : nom de l'arrêt, message, effet, lignes touchées, nombre de perturbations en cours.
- **Perturbation terminée** : une perturbation ne touche plus l'arrêt. Mêmes variables.
- **Arrêt injoignable** : Navitia ne peut plus être lu pour un arrêt (clé refusée, service indisponible...). Une seule fois par panne, à nouveau après un retour à la normale. Variables : nom de l'arrêt, erreur.

Les perturbations déjà en cours au démarrage de l'intégration servent de référence et ne déclenchent pas **Nouvelle perturbation**.

### Actions de scène

- **Lire les prochains passages** : lit un arrêt tout de suite (une **ligne** facultative, telle qu'affichée, ex. `B`) et met à jour son appareil. Les actions suivantes reçoivent le nom de l'arrêt, la ligne, la direction, les minutes avant le prochain passage et le suivant (vides s'il n'y en a pas), le résumé des passages, les perturbations et leur nombre. Par exemple : « Le prochain RER {{line}} part dans {{minutes}} minutes ».
- **Rafraîchir tous les arrêts** : lit tous les arrêts configurés tout de suite. Sorties : arrêts lus, arrêts en échec, nombre de perturbations.

Ces actions ne déclenchent aucun déclencheur de l'intégration, pour qu'une scène ne puisse pas tourner en boucle.

### Widget de tableau de bord

Le widget **Prochains passages** affiche, pour l'arrêt choisi : les minutes avant les deux prochains passages, la liste des prochains passages (ligne, direction, minutes), les perturbations en cours et un bouton **Rafraîchir**. Réglages : arrêt, ligne facultative, nombre de passages affichés (1 à 8).

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/prohand/gladys-navitia-reseaux-de-transport-francais/issues).
