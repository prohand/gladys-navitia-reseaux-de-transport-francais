# Navitia (réseaux de transport français)

Suivez les prochains passages et les perturbations de la plupart des réseaux urbains et régionaux français, grâce à l'API [Navitia](https://www.navitia.io).

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Navitia (réseaux de transport français)** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

1. Créez un compte gratuit sur [navitia.io](https://www.navitia.io/register) et copiez votre **clé d'API**.
2. Choisissez la **couverture** de votre réseau (`sncf`, `fr-idf` pour l'Île-de-France, `fr-se`...).
3. Listez les **arrêts** à suivre, séparés par des virgules ou des retours à la ligne (par exemple `stop_area:SNCF:87271007|Gare de Lyon`). Le `|Nom` facultatif nomme l'appareil. Trouvez les identifiants avec la recherche `places` de Navitia.
4. Enregistrez, puis utilisez **Tester la connexion Navitia**. L'intervalle de rafraîchissement est d'une minute au minimum.

## Utilisation

Chaque arrêt devient un appareil, trouvé par le scan de Gladys, avec : les minutes avant le prochain passage, avant le suivant, un résumé texte des prochains passages (ligne, direction) et les perturbations en cours. Utilisez-les dans vos tableaux de bord et vos scènes.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/prohand/gladys-navitia-reseaux-de-transport-francais/issues).
