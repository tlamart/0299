# Suivi Z99

## Roadmap · Z99 1.4.0

| Lot | Dépendances | Disponible et limites constatées | Critères d’acceptation |
| --- | --- | --- | --- |
| 1 · Daily | Collection, éditeur en série, rappels actifs et FSRS, SQLite et sauvegardes. | Implémenté en 1.3.0. Les sessions libres et ciblées restent disponibles. TypeScript, tests, sauvegardes et aperçu web vérifiés. Test Android physique en attente. | DAILY-01 à 05 · quatre phases, révisions et création séparées, objectif de 0 à 10 par jour, apprentissage ciblé, bilan dérivé des événements et reprise sans doublon. Vérifier les jours sans échéance et les collections vide ou complète. |
| 2 · Habit | Daily, événements de rappel datés et réglages par utilisateur. | Implémenté en 1.4.0. Calendrier, joker, rappel local facultatif, routine, express, sons et bilan. Permissions et retours sensoriels à vérifier sur téléphone. | HABIT-01 à 08 · série et historique fondés sur des rappels actifs, un joker hebdomadaire distinct, rappel Android facultatif, routine, cinq questions express, réglages et test sensoriel, bilan comparable et recommandation facultative. Valider permission, changement de fuseau et haptique sur appareil. |
| 3 · Scene Builder | Daily pour la priorité et les retours d’édition, stockage versionné, accès aux éléments PAO. | Implémenté en 1.4.0. Onglet Scènes, format original et chiffres séparés, suivi des dépendances, instantanés, révisions et sauvegarde v3. Rappel inverse facultatif reporté. | SCENE-01 à 10 · conserver format et zéros, rendre le découpage réversible, reprendre les scènes incomplètes, ouvrir l’éditeur puis revenir, décrire les scènes, réviser avec un historique FSRS indépendant, détecter les modifications, prioriser les dépendances dans Daily, exporter et supprimer les données locales. |
| 4 · Mastery | Historique espacé, rappels directs et inverses, combinaisons PAO et statistiques d’assiduité de Habit. | Implémenté en 1.4.0. Objectif 99, grille globale, défis, distinctions, examen en plusieurs séances, succès et accès au parcours d’entretien. | MASTERY-01 à 07 · dix chapitres libres, vue 00–99, paliers réels, Bronze/Argent/Or documentés, succès distincts de l’assiduité, examen couvrant 100 associations et mode entretien. Identifier l’autoévaluation et séparer l’épreuve de la preuve durable. |
| 5 · Arcade | Moteur de rappel, génération de suites et historiques distincts. | Implémenté en 1.4.0. Speed Recall, Perfect Run, Memory Rush, Weak Spots et records par conditions. | ARCADE-01 à 06 · Speed Recall 60 s, Perfect Run, Memory Rush avec correction objective, Weak Spots consolidé, records par conditions et règle FSRS explicite sans gonfler la maîtrise. |

Ordre de reprise · Daily, Habit, Scene Builder, Mastery, Arcade. À chaque lot, vérifier TypeScript, les tests ciblés, les migrations et la sauvegarde, puis l’appareil si disponible. Préparer une version Android croissante et laisser au propriétaire le lancement de la signature et de la publication.

### Livraison 1.4.0

- [x] HABIT-01 à 08 · Rappels actifs, joker, notification locale, routine, express, retours sensoriels, bilan et proposition de rythme.
- [x] SCENE-01 à 10 · Informations numériques personnelles, scènes partielles, instantanés, FSRS indépendant, priorité Daily et sauvegarde v3.
- [x] MASTERY-01 à 07 · Campagne libre, paliers, collection globale, défis, examen reprenable et entretien.
- [x] ARCADE-01 à 06 · Épreuves, correction objective des suites, consolidation et records comparables.
- [ ] Vérifier la mise à jour et les fonctions natives sur téléphone avec la [checklist 1.4.0](docs/RELEASE.md#checklist-z99-140).

### Livraison Daily 1.3.0

- [x] DAILY-01 et 02 · Parcours à quatre étapes, objectif journalier et création en série au-delà du quota.
- [x] DAILY-03 et 04 · Rappels dus, apprentissage ciblé, prolongation et bilan calculé sur les événements enregistrés.
- [x] DAILY-05 · Tests sur vide, complet, objectif 0, échéances absentes et reprise. Import v1 et aller-retour v2 testés.
- [x] Vérifier TypeScript, les 22 tests, les fuseaux Auckland et Los Angeles pour Daily, le bundle Android, Expo Prebuild et les parcours sur aperçu web de taille mobile.
- La version 1.4.0 reprend le parcours Daily. Le test de mise à jour sur téléphone reste ouvert.

### Audit et décisions

- Le moteur distingue rappels individuels et exercices composés. FSRS ne replanifie qu’une première réponse ou une échéance arrivée. Les rappels rapprochés restent dans l’historique. Préserver ces règles, ainsi que l’entraînement libre et ciblé.
- Daily orchestre l’éditeur et les sessions depuis sa propre route. L’objectif utilise la préférence existante `newPerDay`. Garder le jour du parcours et la première complétion dans le payload SQLite transactionnel. Le bilan lit les événements existants et les dates de création connues pour éviter un second compteur. Les créations antérieures à la version Daily n’ont pas de date déductible.
- Risques à vérifier sur téléphone · permissions et horaire des rappels, vibration et volume de l’appareil, TalkBack et mise à jour par-dessus une installation existante. Les choix d’encodage, d’instantanés, de dates locales et d’isolation FSRS sont dans [l’architecture](docs/ARCHITECTURE.md).
- Suivi différé · parcours thématiques et personnalisés, téléphones des proches, histoire, mathématiques et physique, culture générale, missions contextualisées et scénarisées, palais mentaux, imports Anki et CSV et widget Android.


## Z99 1.2.0

- [x] Navigation à trois onglets, accueil sans double titre, Lucide, accents PAO et composants accessibles.
- [x] Écran de rappel, évaluations stables, bilan graphique et réglages par sélecteur.
- [x] Progression sur sept jours, collection et fiches visuelles, édition et paramètres synthétiques.
- [x] Vérifier les 14 tests, TypeScript, Expo Prebuild, le bundle Android, les contrastes et les parcours sur aperçu web de taille mobile.
- [ ] Valider v1.2.0 sur téléphone et lancer la signature et la publication depuis GitHub Actions (propriétaire).

## Z99 1.1.0

- [x] Z99-01 à 04 · Entraînement unifié, nouveautés accessibles, FSRS et compatibilité du payload SQLite et des sauvegardes v1.
- [x] Z99-05 à 07 · Réglages d’entraînement, thèmes, palette et nouvel accueil.
- [x] Z99-08 à 12 · Retours animés et haptiques, grille et fiches, sessions ciblées, création en série et correction espacée.
- [ ] Z99-13 · Annulation reportée. Prévoir une restauration atomique de l’événement et de l’état FSRS.
- [x] Z99-14 et 15 · Bilan, maîtrise durable, nom et icônes Android.
- [x] Z99-16 · Version 1.1.0 et option de publication du workflow ARM64 manuel.
- [ ] Vérifier la release signée et l’installation par-dessus la version 1.0.0 sur téléphone. Contrôler associations, historique et compteur.

| Lot | Version cible initiale | État |
| --- | --- | --- |
| 0 · Fondation et distribution Android | 0.1.0 | Projet et APK ARM64 non signé vérifiés. Push du code effectué. Signature, publication et test sur téléphone à valider. |
| 1 · Collection et sauvegardes | 0.2.0 | Collection 00–99, édition, avertissements de doublons, suggestions et sauvegarde JSON versionnée. Intégré au MVP 1.0.0. |
| 2 · Apprentissage | 0.3.0 | Introduction interactive, cartes FSRS par élément et sens, session adaptative et reprise. Intégré au MVP 1.0.0. |
| 3 · Entraînement | 0.4.0 | Rappel direct, inverse et chronométré, reconnaissance, scènes PAO et suites. Intégré au MVP 1.0.0. |
| 4 · Progression | 0.5.0 | Maîtrise, historique comparable, difficultés, records et objectifs facultatifs. Intégré au MVP 1.0.0. |
| 5 · Finalisation | 1.0.0 | Version MVP, migration additive, validation des sauvegardes et tests de logique. Build ARM64 et Android Lint passés. Installation et distribution à valider. |

## Vérifications et distribution

- [x] Tester TypeScript et les 12 cas ciblés, dont la migration depuis le lot 0, l’encodage et le décodage, le plan de session, les cartes FSRS, la maîtrise et le format de sauvegarde.
- [x] Assembler et aligner l’APK ARM64 1.0.0. Vérifier le bundle JavaScript, SQLite natif, les ressources et le versionCode 1000000. SHA-256 du fichier non signé `47d178dc2f344c42b89d08873a41b9d0875e5ddf4bfe8a1ee3bbf5a70765a3d0`.
- [x] Enregistrer l’empreinte publique de la clé dédiée dans le dépôt. Réutiliser la clé de PAO pour signer chaque version.
- [x] Ajouter le workflow manuel de compilation et de signature ARM64 avec téléchargement de l’APK et de son SHA-256.
- [x] Expliquer le lien avec le nombre pour chaque suggestion intuitive et retirer les associations arbitraires.
- [ ] Vérifier la signature de distribution et publier les assets sur GitHub si l’authentification autorise l’upload binaire.
- [ ] Vérifier sur le téléphone l’installation et la navigation hors ligne, l’enregistrement d’une scène et l’export puis la restauration d’un JSON.
- [ ] Si 0.1.0 a déjà été installé avec la clé dédiée, noter le compteur local, installer 1.0.0 par-dessus et vérifier sa conservation.

L’utilisateur a autorisé de poursuivre les lots malgré le report du test sur téléphone. Les fonctionnalités sont regroupées dans la version 1.0.0, avec un versionCode de 1000000. Il n’y a pas eu de distribution intermédiaire par lot.

Le build universel du lot 0 a atteint les quotas de disque et de mémoire Cloud. Le lot 0 a été assemblé en ARM64. GitHub a accepté le push du code. Un précédent envoi d’APK non signé a reçu HTTP 401 sur `uploads.github.com`.
