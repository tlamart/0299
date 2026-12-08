# Développer PAO

PAO est un outil personnel Android, intégralement hors ligne. Privilégier des sessions courtes, la maîtrise mesurable et une reprise sans pénalité. Lire `tasks.md` au début de chaque session et le mettre à jour à mesure que le travail avance.

- Utiliser npm, TypeScript, Expo Router et SQLite. Consulter la documentation correspondant à la version d’Expo du lockfile avant de changer une API Expo. Utiliser `npx expo install` pour les modules natifs.
- Mettre les routes dans `src/app`. Conserver le stockage et les règles métier testables en dehors des écrans.
- Garder les migrations additives et transactionnelles. Toute migration destructive exige l’autorisation explicite de l’utilisateur.
- Exécuter `npm run typecheck` et les tests ciblés. Gradle exécute Android Lint pendant l’assemblage release. Ajouter des tests aux règles pédagogiques, aux sauvegardes et aux migrations importantes.
- Générer Android via Expo Prebuild. Placer les changements durables dans la configuration Expo ou les scripts du projet.
- Utiliser des commits simples sur la branche principale. Le propriétaire du dépôt est seul habilité à lancer ou relancer une signature d’APK ou une publication, depuis GitHub Actions ou via les scripts locaux. Les assistants peuvent préparer et vérifier les changements. Conserver le déclenchement manuel du workflow Android.
- Ne pas committer d’APK, de clé ni de secret. Garder l’identifiant Android, la base SQLite et le certificat de distribution stables.
- Continuer les lots de développement pendant que le test physique est différé. Distinguer les vérifications locales de la validation sur téléphone.
