# Z99

Application Android personnelle pour construire, apprendre et utiliser cent associations Personne – Action – Objet. Les données d’apprentissage sont stockées dans SQLite sur le téléphone. La collection, les sessions FSRS, les exercices, les statistiques et les sauvegardes fonctionnent hors ligne.

- Lance une session avec **S’entraîner**. Les réglages permettent de choisir la durée cible, les exercices, l’ordre et le périmètre.
- Ouvre **Ma collection** pour créer par dizaines, consulter les prochaines révisions ou démarrer une session ciblée.
- Consulte **Mes progrès** pour suivre la maîtrise et **Paramètres** pour exporter ou restaurer une sauvegarde JSON.

## Développement

```bash
bash scripts/setup-codex.sh
npm run typecheck
npm test
```

`npm run android` lance le projet sur un appareil Android connecté. `npm run android:apk` produit un APK signé après configuration de la clé. La [procédure de distribution](docs/RELEASE.md) décrit le build Cloud, la signature, GitHub Releases et la vérification d’une mise à jour depuis le téléphone.

Le [suivi des lots](tasks.md) indique l’état réel du projet. Les [spécifications](docs/PRODUCT.md) et les [décisions techniques](docs/ARCHITECTURE.md) servent de référence pour les prochaines sessions.
