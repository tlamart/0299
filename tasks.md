# Suivi PAO

| Lot | Version cible initiale | État |
| --- | --- | --- |
| 0 · Fondation et distribution Android | 0.1.0 | Projet et APK ARM64 non signé vérifiés. Push du code effectué. Signature, publication et test sur téléphone à valider. |
| 1 · Collection et sauvegardes | 0.2.0 | Collection 00–99, édition, avertissements de doublons, 400 suggestions et sauvegarde JSON versionnée. Intégré au MVP 1.0.0. |
| 2 · Apprentissage | 0.3.0 | Introduction interactive, cartes FSRS par élément et sens, session adaptative et reprise. Intégré au MVP 1.0.0. |
| 3 · Entraînement | 0.4.0 | Rappel direct, inverse et chronométré, reconnaissance, scènes PAO et suites. Intégré au MVP 1.0.0. |
| 4 · Progression | 0.5.0 | Maîtrise, historique comparable, difficultés, records et objectifs facultatifs. Intégré au MVP 1.0.0. |
| 5 · Finalisation | 1.0.0 | Version MVP, migration additive, validation des sauvegardes et tests de logique. Validation Android en cours. |

## Vérifications et distribution

- [x] Tester TypeScript, la migration depuis le lot 0, l’encodage et le décodage, le plan de session, les cartes FSRS, la maîtrise et le format de sauvegarde.
- [ ] Assembler l’APK ARM64 1.0.0 et vérifier le bundle et les ressources.
- [ ] Enregistrer l’empreinte publique de la clé dédiée dans le dépôt. Réutiliser la clé de PAO pour signer chaque version.
- [ ] Vérifier la signature de distribution et publier les assets sur GitHub si l’authentification autorise l’upload binaire.
- [ ] Vérifier sur le téléphone l’installation et la navigation hors ligne, l’enregistrement d’une scène et l’export puis la restauration d’un JSON.
- [ ] Si 0.1.0 a déjà été installé avec la clé dédiée, noter le compteur local, installer 1.0.0 par-dessus et vérifier sa conservation.

L’utilisateur a autorisé de poursuivre les lots malgré le report du test sur téléphone. Les fonctionnalités sont regroupées dans la version 1.0.0, avec un versionCode de 1000000. Il n’y a pas eu de distribution intermédiaire par lot.

Le build universel du lot 0 a atteint les quotas de disque et de mémoire Cloud. Le lot 0 a été assemblé en ARM64. GitHub a accepté le push du code. Un précédent envoi d’APK non signé a reçu HTTP 401 sur `uploads.github.com`.
