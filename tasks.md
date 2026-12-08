# Suivi Z99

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
