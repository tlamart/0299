# Architecture

Expo 58, React Native 0.88, TypeScript, Expo Router, npm et Expo SQLite. Android seul. Le Prebuild Expo régénère les sources natives et le Wrapper Gradle. La version distribuée embarque le bundle et ses ressources. La signature intervient sur l’APK aligné après Gradle. Une empreinte publique enregistrée dans Git doit fixer le certificat de distribution.

Les écrans résident dans `src/app` et la persistance dans `src/db`. Le lot 0 ouvre `pao.db`. Le schéma SQLite utilise `PRAGMA user_version` et une transaction. La migration 1 ne crée que le compteur d’installation. Le test Node utilise SQLite pour vérifier l’initialisation, la conservation de la valeur et le refus d’un schéma trop récent.

Pour les lots suivants, garder la planification, l’encodage et les seuils de maîtrise en TypeScript testable, indépendants de React et de SQLite. Stocker les révisions par élément et par direction avec leur historique. Utiliser ts-fsrs quand l’apprentissage est introduit. Différencier la version du schéma SQLite de la version des exports.
