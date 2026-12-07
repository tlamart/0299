# PAO 00–99

Application Android personnelle pour construire puis maîtriser cent associations Personne – Action – Objet. L’application fonctionne hors ligne. Le lot 0 fournit un compteur SQLite pour vérifier la conservation des données après une mise à jour.

## Développement

```bash
bash scripts/setup-codex.sh
npm run typecheck
npm test
```

`npm run android` lance le projet sur un appareil Android connecté. `npm run android:apk` produit un APK signé après configuration de la clé. La [procédure de distribution](docs/RELEASE.md) décrit le build Cloud, la signature, GitHub Releases et le test depuis le téléphone.

Le [suivi des lots](tasks.md) indique l’état réel du projet. Les [spécifications](docs/PRODUCT.md) et les [décisions techniques](docs/ARCHITECTURE.md) servent de référence pour les prochaines sessions.
