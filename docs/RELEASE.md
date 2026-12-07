# Distribution Android

## Préparer une machine Cloud

Ouvrir **Paramètres → Codex Cloud → Environnements** pour sélectionner une configuration qui inclut `tlamart/0299`, puis vérifier la branche et le remote de la copie de travail. Une nouvelle tâche peut recevoir une machine neuve. Exécuter `bash scripts/setup-codex.sh` depuis la racine du dépôt. Le script réutilise le JDK 17, le SDK et les dépendances npm déjà présents. Il installe les composants manquants et le Wrapper Gradle 9.4.1 se résout au premier build. Les prérequis système sont Linux x86_64, Node 24, npm, Git, curl, Python 3, unzip et tar. GitHub CLI sert à publier.

Le Cloud de départ disposait de 8 Gio de mémoire sous quota et d’environ 8 Go de disque. Avec peu de disque, réserver de l’espace pour les intermédiaires Gradle. Sur ce Cloud, `PAO_BUILD_TMPDIR=/dev/shm` déplace les intermédiaires de l’application vers un espace temporaire en mémoire. Utiliser un répertoire temporaire sur un volume plus grand si disponible. `ANDROID_ARCHITECTURES=arm64-v8a` est une alternative pour un téléphone ARM64 connu. La compilation normale conserve les quatre architectures.

Les téléchargements conservent le proxy et TLS. Si une politique de sortie restreinte est activée, autoriser les hôtes utilisés par npm, le JDK, Android, Maven, le Wrapper et GitHub. Les principaux sont `registry.npmjs.org`, `corretto.aws`, `dl.google.com`, `maven.google.com`, `repo.maven.apache.org`, `plugins.gradle.org`, `plugins-artifacts.gradle.org`, `services.gradle.org`, `downloads.gradle.org`, `github.com`, `release-assets.githubusercontent.com`, `api.github.com` et `uploads.github.com`. Le projet Expo déclare aussi `www.jitpack.io`. Autoriser l’exécution réseau Cloud si le bac à sable ne peut pas joindre le proxy.

## Générer et sauvegarder la clé une seule fois

Sur un appareil de confiance avec Java, créer un keystore PKCS#12 dédié. Depuis Android, un terminal Termux maintenu avec `pkg install openjdk-17 coreutils` peut fournir ces outils.

```bash
umask 077
keytool -genkeypair -storetype PKCS12 -keystore "$HOME/pao-release.p12" \
  -alias pao-release -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=PAO 0299'
```

Choisir un mot de passe fort dans l’invite masquée. Garder le fichier PKCS#12 dans un espace de sauvegarde personnel et le mot de passe dans le gestionnaire de mots de passe. Conserver une copie récupérable indépendamment de Cloud. Depuis le bureau Cloud, la génération dans un terminal partagé sous votre contrôle est une autre possibilité si vous pouvez télécharger le fichier chiffré et sauvegarder son mot de passe avant de fermer la session.

Dans **Paramètres → Codex Cloud → Environnements → votre environnement**, ouvrir les paramètres de variables et secrets. Selon le client, le panneau des paramètres de l’environnement du chat peut également exposer ces liaisons. Enregistrer les valeurs dans le coffre, puis les lier comme **variables d’exécution secrètes** de l’environnement utilisé pour compiler.

- `PAO_KEYSTORE_BASE64` reçoit le PKCS#12 en base64, sans retour à la ligne. `base64 -w0 "$HOME/pao-release.p12"` permet de préparer cette valeur dans un terminal privé. Saisir la valeur uniquement dans le formulaire du coffre.
- `PAO_KEYSTORE_PASSWORD` reçoit le mot de passe. L’alias attendu est `pao-release`. Pour un keystore existant avec un autre alias, configurer aussi `PAO_KEY_ALIAS`.
- Si une configuration Linux fournit déjà le fichier privé à la compilation, définir `PAO_KEYSTORE_PATH` à la place de `PAO_KEYSTORE_BASE64`.

Enregistrer les liaisons pour la machine qui compile, ou ouvrir une nouvelle tâche dans l’environnement enregistré si la configuration impose une recréation. Reprendre en demandant à Codex de vérifier les liaisons sans afficher leurs valeurs. Le script `bash scripts/build-release-apk.sh --fingerprint` affiche seulement l’empreinte publique du certificat. Avant la première distribution, consigner cette empreinte dans `scripts/release-cert.sha256`, la committer et réutiliser le même certificat pour toutes les versions. Le script valide ensuite cette empreinte et efface sa copie temporaire de la clé. Les secrets ne sont pas transmis à Prebuild ou Gradle.

## GitHub et publication

Vérifier `gh auth status` et `gh repo view tlamart/0299 --json viewerPermission`. L’identité Cloud peut suffire. Si Git ou l’API répond 403, contrôler d’abord l’accès du connecteur à `tlamart/0299`. Si un jeton supplémentaire est requis, ouvrir **GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens**. Choisir une expiration, le propriétaire `tlamart`, **Only select repositories → 0299**, puis **Repository permissions → Contents → Read and write**. L’autorisation Metadata est implicite. Lier le jeton à `GH_TOKEN` via le coffre comme variable d’exécution. Tester de nouveau Git et l’API. Ne jamais coller les secrets dans la conversation.

Vérifier que `origin` est le bon dépôt et que la branche et le commit de la release sont déjà sur GitHub. Les commandes de build et de publication sont séparées.

```bash
npm run typecheck
npm test
npm run android:apk
npm run android:release -- 0.1.0 /tmp/pao-v0.1.0-notes.md
```

Préparer les notes en français avec les nouveautés, les corrections et les limites. La commande de publication recompile, vérifie l’APK, crée le tag du commit vérifié, téléverse l’APK et son SHA-256 dans un brouillon puis publie. Le dépôt et sa visibilité restent tels quels. Si une publication échoue après création du brouillon, reprendre le brouillon depuis GitHub, vérifier son tag, puis joindre ou vérifier les deux fichiers avant de publier. Si l’upload depuis Cloud est bloqué, récupérer l’APK signé et son fichier SHA-256 via les pièces jointes Cloud et les joindre au brouillon GitHub depuis le navigateur Android.

## Vérifier la mise à jour depuis Android

1. Depuis GitHub Releases, ouvrir `v0.1.0` puis télécharger `pao-v0.1.0.apk` dans **Assets**. Ouvrir le fichier depuis le navigateur ou Fichiers et autoriser l’installation d’applications inconnues pour cette source si Android le demande.
2. Ouvrir PAO en mode avion. Aller dans **Paramètres**, augmenter la valeur plusieurs fois, noter la valeur et relancer l’application pour vérifier sa conservation.
3. Pour préparer la deuxième version, exécuter `node scripts/version.mjs 0.1.1`. Cela passe le versionCode de 1000 à 1001 et conserve le même identifiant et la base SQLite. Committer, pousser et publier avec la même clé dédiée à la demande. Les notes peuvent indiquer que la version sert au test de mise à jour.
4. Télécharger puis ouvrir le nouvel APK sans désinstaller PAO. Accepter **Mettre à jour**. Vérifier la version affichée `0.1.1` et la valeur précédemment notée, en mode avion.
