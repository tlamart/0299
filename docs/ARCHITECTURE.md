# Architecture

Expo 58, React Native 0.88, TypeScript, Expo Router, npm et Expo SQLite. Android seul. Le Prebuild Expo régénère le projet natif et son Wrapper Gradle. Le build release embarque le bundle et les ressources. La signature intervient sur l’APK aligné après Gradle. Une empreinte publique enregistrée dans Git fixe le certificat de distribution.

Les écrans vivent dans `src/app`. Les composants partagés sont dans `src/components`, et les règles testables dans `src/pao`. La base locale `pao.db` conserve le compteur d’installation du schéma 1. Le schéma 2 ajoute un document JSON de données PAO, validé par SQLite et écrit en transaction. La base, l’identifiant Android et le compteur restent compatibles avec l’APK du lot 0.

Une carte FSRS est créée au premier rappel évalué. Sa clé identifie le nombre, l’élément et le sens. Le plan du jour fait passer les échéances en premier et ouvre le rappel inverse après deux rappels directs réussis. Une édition remet à zéro les cartes de l’élément et retire la preuve de maîtrise associée. Les scores historiques restent disponibles.

Les statistiques sont calculées à partir des événements. Les records sont comparés par exercice et par longueur ou nombre de réponses lorsque ces paramètres influent sur la difficulté. Une combinaison exige des associations déjà mémorisées. L’évolution des rappels directs compare leurs évaluations et mesure le temps avant révélation.

La sauvegarde JSON v1 est distincte du schéma SQLite. Elle contient les associations, les cartes, l’historique, les préférences et le compteur d’installation. Les statistiques et records sont recalculés à partir des événements restaurés. Le fichier est validé avant toute écriture. Une copie de secours est conservée et exportable, puis SQLite remplace les données et le compteur dans la même transaction.
