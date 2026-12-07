# PAO 00–99

Application Android personnelle pour construire, apprendre et utiliser cent associations Personne – Action – Objet. Les données d’apprentissage sont stockées dans SQLite sur le téléphone. La collection, les sessions FSRS, les exercices, les statistiques et les sauvegardes fonctionnent hors ligne.

- Dans **Collection**, complète les associations par dizaines ou ouvre directement le nombre souhaité.
- Dans **Session du jour**, commence par les rappels proposés. Les réglages permettent de choisir la durée et les nouveautés quotidiennes.
- Dans **Entraînement**, exerce le rappel, la vitesse, les scènes de six chiffres et les suites de six, douze ou dix-huit chiffres.
- Dans **Paramètres et sauvegardes**, enregistre un JSON dans un dossier Android, partage-le ou restaure-le après confirmation.

## Développement

```bash
bash scripts/setup-codex.sh
npm run typecheck
npm test
```

`npm run android` lance le projet sur un appareil Android connecté. `npm run android:apk` produit un APK signé après configuration de la clé. La [procédure de distribution](docs/RELEASE.md) décrit le build Cloud, la signature, GitHub Releases et la vérification d’une mise à jour depuis le téléphone.

Le [suivi des lots](tasks.md) indique l’état réel du projet. Les [spécifications](docs/PRODUCT.md) et les [décisions techniques](docs/ARCHITECTURE.md) servent de référence pour les prochaines sessions.
