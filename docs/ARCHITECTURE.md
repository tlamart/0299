# Architecture de Z99

Expo 58, React Native 0.88, TypeScript, Expo Router et Expo SQLite. Les écrans vivent dans `src/app`, les composants dans `src/components` et les règles métier testables dans `src/pao`. Z99 est autonome sur Android.

## Entraînement et FSRS

Chaque question est sélectionnée à partir des associations complètes et des réglages actuels. Parmi les questions suffisamment espacées, le moteur privilégie d’abord les nombres les moins travaillés pendant la session. Une erreur prête à revenir départage les candidats. L’ordre adaptatif pondère ensuite les échéances, les difficultés récentes, les nouveautés, les types sous-représentés et la proximité de la dernière exposition. Une reprise après une pause renforce seulement le poids des échéances. Le moteur vise trois questions intermédiaires avant une répétition identique. Un périmètre très restreint peut imposer un intervalle plus court.

`ts-fsrs` 6.0.1 active les étapes intrajournalières par défaut (1 min et 10 min pour l’apprentissage, 10 min pour le réapprentissage). Le moteur l’appelle pour la première évaluation d’un rappel individuel ou à partir de l’échéance de sa carte. Une évaluation anticipée produit un événement `reviews` marqué `practice` et laisse la carte intacte. La clé FSRS associe numéro, élément et direction. Difficile est un rappel réussi. Le chronomètre du rappel s’arrête à la révélation.

Les rappels individuels écrivent dans `reviews`. Les scènes, suites et QCM écrivent dans `attempts`. Une combinaison ne change aucune carte individuelle. Une édition conserve l’historique et invalide les preuves liées à l’élément modifié.

## Parcours quotidien

La route `quotidien` possède quatre étapes. Elle ouvre le moteur existant dans un contexte de révision ou d’apprentissage et ouvre l’éditeur pour la création en série. La révision commence avec les cartes dues des associations déjà travaillées. Sa prolongation écarte le filtre d’échéance et enregistre les réponses anticipées selon la règle FSRS existante. L’apprentissage vise les associations complètes créées aujourd’hui ou sans rappel individuel antérieur au jour. Un QCM ou une combinaison ne suffit pas à retirer un nombre de cette étape. Les deux sens sont proposés dès le départ. Les combinaisons s’ajoutent après un rappel individuel sur au moins trois nombres du périmètre.

La première complétion d’un numéro enregistre `completedAt` dans le même écrit SQLite que l’association. Une ancienne association complète sans date est marquée `null` à sa première édition. Ce marqueur survit à une réédition même si des champs sont temporairement effacés. Les dates de création, d’introduction et de rappel restent distinctes. La préférence existante `newPerDay` appartient à la création quotidienne et n’impose aucune limite à l’entraînement.

Le payload conserve le jour civil local et l’étape atteinte. La transition vérifie l’étape attendue et le jour, de sorte qu’un retour après minuit ou un double appui ne fait pas passer une étape du lendemain. Le bilan lit chaque réponse persistée dans les historiques existants, y compris les entraînements libres et ciblés. Le temps affiché additionne les durées mesurées des réponses. Le temps passé dans l’éditeur, les transitions et le récapitulatif n’est pas compté. Selon le fuseau courant, une activité proche de minuit peut être rattachée à un autre jour civil.

## Compatibilité

Le package `com.tlamart.pao0299`, la base `pao.db`, le schéma SQLite 2, le compteur d’installation et le certificat restent compatibles avec la version 1.0.0. Le lecteur du payload complète les nouvelles préférences à la lecture. Cette normalisation conserve les associations, cartes, historiques et préférences déjà présentes. Les écritures restent transactionnelles.

Le format JSON `pao-0299` v3 ajoute les informations personnelles, leurs cartes et historiques, les épreuves et les réglages Habit. Les sauvegardes v1 et v2 restent importables. Les anciennes dates de création restent inconnues. Le curseur Daily et les dates de première complétion viennent du format v2. Le schéma SQLite 2 reste compatible. La restauration valide le fichier, conserve une copie de secours puis écrit données et compteur ensemble. Les statistiques sont recalculées depuis les événements.


## Régularité et rappels

Les séries sont dérivées des rappels individuels enregistrés et des restitutions de scènes personnelles. Un rappel Arcade ou d’examen compte s’il porte sur un indice PAO individuel. L’application projette la date des événements dans le fuseau courant. Le joker gratuit couvre un seul jour manqué entre deux jours travaillés, une fois par semaine civile, du lundi au dimanche. Les jours protégés préservent la série. Les compteurs de pratique restent fondés sur les jours effectivement travaillés.

Le rappel Android natif est facultatif. L’application programme un événement local par jour sur un horizon glissant de 30 jours et supprime le rappel du jour à la première pratique. Elle actualise cette fenêtre à la réouverture et pendant l’utilisation. Android peut différer la livraison selon les réglages et l’économie de batterie. Seules les routines prédéfinies peuvent apparaître dans le texte de la notification. Les sons sont des signaux WAV embarqués. Le retour tactile utilise les effets Android d’Expo Haptics et un effet tactile système de secours si l’appel principal échoue.

## Scènes personnelles

Le stockage garde la représentation originale, une métadonnée de format et la chaîne de chiffres. Le découpage utilise les paires dans l’ordre personne, action, objet. Pour une dernière paire impaire, le dernier chiffre prend un zéro à droite pour choisir le symbole PAO. La restitution exige les seuls chiffres d’origine. Une suite de 120 chiffres au maximum peut contenir des séparateurs courants, un signe initial et une unité en suffixe. L’original conserve les décimales, l’unité et la présentation. Le contrôle objectif porte sur les chiffres et le signe négatif. Le signe positif est facultatif. Exemple `14/07/1789` correspond aux groupes `14 07 17` puis `89`. Le rappel principal présente le titre. Le rappel inverse reste à l’étude.

Chaque position garde un instantané de son élément PAO. Un champ initialement absent peut être complété dans la même transaction que l’association. Une modification ultérieure signale le passage de la valeur utilisée à la nouvelle valeur. Confirmer l’actualisation conserve les descriptions et les rappels antérieurs et redémarre la carte de l’information. Une autre suite ou un changement de signe exige aussi confirmation. La première restitution et les restitutions à échéance planifient la carte FSRS de l’information. Les essais rapprochés restent dans son historique. Deux bonnes restitutions espacées d’au moins 20 heures, avec dernière réponse correcte, donnent l’état mémorisé. Les cartes PAO élémentaires restent indépendantes.

## Épreuves et records

Les épreuves enregistrent leurs réponses dans un historique dédié. Un examen sauvegarde chaque réponse et utilise la couverture cumulée pour choisir les prochaines questions. Un changement d’indice invalide les preuves du périmètre concerné. Les rappels directs et inverses sont autoévalués. Les suites et les combinaisons sont corrigées de façon objective. Les séances Arcade et les examens gardent les mêmes règles FSRS quel que soit leur score. La consolidation des points faibles passe par l’entraînement ciblé habituel et ses règles d’échéance.

Les records comparent le mode, la durée de l’épreuve, le type d’exercice, le périmètre et ses associations, la longueur, le mode de correction et la version des indices. Les épreuves chronométrées doivent aller au bout et Perfect Run s’arrête à la première erreur. À égalité de réussites, la précision départage les rappels. Memory Rush départage les restitutions exactes par leur temps de mémorisation.
