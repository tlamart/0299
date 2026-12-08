# Architecture de Z99

Expo 58, React Native 0.88, TypeScript, Expo Router et Expo SQLite. Les écrans vivent dans `src/app`, les composants dans `src/components` et les règles métier testables dans `src/pao`. Z99 est autonome sur Android.

## Entraînement et FSRS

Chaque question est sélectionnée à partir des associations complètes et des réglages actuels. Parmi les questions suffisamment espacées, le moteur privilégie d’abord les nombres les moins travaillés pendant la session. Une erreur prête à revenir départage les candidats. L’ordre adaptatif pondère ensuite les échéances, les difficultés récentes, les nouveautés, les types sous-représentés et la proximité de la dernière exposition. Une reprise après une pause renforce seulement le poids des échéances. Le moteur vise trois questions intermédiaires avant une répétition identique. Un périmètre très restreint peut imposer un intervalle plus court.

`ts-fsrs` 6.0.1 active les étapes intrajournalières par défaut (1 min et 10 min pour l’apprentissage, 10 min pour le réapprentissage). Le moteur l’appelle pour la première évaluation d’un rappel individuel ou à partir de l’échéance de sa carte. Une évaluation anticipée produit un événement `reviews` marqué `practice` et laisse la carte intacte. La clé FSRS associe numéro, élément et direction. Difficile est un rappel réussi. Le chronomètre du rappel s’arrête à la révélation.

Les rappels individuels écrivent dans `reviews`. Les scènes, suites et QCM écrivent dans `attempts`. Une combinaison ne change aucune carte individuelle. Une édition conserve l’historique et invalide les preuves liées à l’élément modifié.

## Compatibilité

Le package `com.tlamart.pao0299`, la base `pao.db`, le schéma SQLite 2, le compteur d’installation et le certificat restent compatibles avec la version 1.0.0. Le lecteur du payload complète les nouvelles préférences à la lecture. Cette normalisation conserve les associations, cartes, historiques et préférences déjà présentes. Les écritures restent transactionnelles.

Le format JSON `pao-0299` v1 reste lisible et reçoit des champs optionnels pour les réglages, les évaluations des exercices et les répétitions anticipées. La restauration valide le fichier, conserve une copie de secours puis écrit données et compteur ensemble. Les statistiques sont recalculées depuis les événements.
