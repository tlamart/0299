# Suivi PAO

| Lot | Version cible | État |
| --- | --- | --- |
| 0 · Fondation et distribution Android | 0.1.0 | Application et scripts prêts. APK ARM64 assemblé. Signature et accès GitHub à débloquer. |
| 1 · Collection, assistant, doublons, sauvegarde et restauration | 0.2.0 | Après validation physique du lot 0. |
| 2 · Introduction, FSRS, sessions adaptatives et reprise | 0.3.0 | À faire. |
| 3 · Rappel, vitesse et combinaisons | 0.4.0 | À faire. |
| 4 · Maîtrise, statistiques et records | 0.5.0 | À faire. |
| 5 · Ergonomie, intégrité des sauvegardes et MVP | 1.0.0 | À faire. |

## Lot 0

- [x] Vérifier le dépôt vide `tlamart/0299`, GitHub CLI et l’API Releases.
- [x] Initialiser la navigation française et le compteur SQLite, tester la migration.
- [x] Fixer l’application Android à `com.tlamart.pao0299` et les versions initiales à `0.1.0` / `1000`.
- [x] Préparer les scripts reproductibles de compilation, signature et publication. L’installation npm propre puis l’exécution sans réinstallation de setup ont été vérifiées avec le SDK existant.
- [x] Assembler et aligner l’APK ARM64 non signé. Bundle JS, SQLite natif, identifiant et version vérifiés.
- [ ] Enregistrer les secrets de la clé dédiée dans le coffre et consigner son empreinte publique dans Git.
- [ ] Publier et vérifier les assets de `v0.1.0`.
- [x] Vérifier sur une copie de la configuration que `0.1.1` passe à `1001` avec le même identifiant et documenter la préparation.
- [ ] Compiler et distribuer la deuxième version après la première release.
- [ ] L’utilisateur installe la première version puis vérifie la mise à jour et la valeur conservée. Attendre sa validation avant le lot 1.

Dépôt public au moment du premier contrôle. Son réglage de visibilité est conservé. La machine Cloud n’avait aucun secret d’exécution prêt au contrôle initial. L’API Releases a accepté l’authentification puis rejeté un corps volontairement incomplet. Seul un envoi d’APK à la release validera l’upload binaire.

Le premier push HTTPS de `main` a reçu HTTP 403. Le dépôt manque dans la sélection de l’installation GitHub du connecteur Codex. Ajouter `0299` à cette installation avant de réessayer.

Build universel essayé sur le Cloud de 8 Gio. Saturation disque avec les sorties classiques, puis arrêt du démon Gradle par le quota mémoire avec les sorties temporaires. Repli ARM64 exécuté avec un seul worker Gradle et des intermédiaires temporaires. Assemblage réussi, APK de 31 Mio. La signature et l’installation physique ne sont pas validées.
