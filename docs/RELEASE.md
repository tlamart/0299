# Distribution Android

Seul le propriétaire du dépôt lance ou relance les jobs de signature et de publication, y compris via GitHub Actions, la CLI ou les scripts locaux. Les assistants peuvent préparer et vérifier les changements et transmettre au propriétaire les étapes de lancement.

## Préparer une machine Cloud

Ouvrir **Paramètres → Codex Cloud → Environnements** pour créer ou sélectionner une configuration qui inclut `tlamart/0299`, puis vérifier la branche et le remote de la copie de travail. Une nouvelle tâche peut recevoir une machine neuve. Exécuter `bash scripts/setup-codex.sh` depuis la racine du dépôt. Le script réutilise le JDK 17, le SDK et les dépendances npm déjà présents. Si l’installateur Android ouvre une invite de licence, l’accepter dans le terminal de préparation après lecture. Il installe les composants manquants et le Wrapper Gradle 9.4.1 se résout au premier build. Les prérequis système sont Linux x86_64, Node 24, npm, Git, curl, Python 3, flock, unzip et tar. GitHub CLI sert à publier.

Le Cloud de départ disposait de 8 Gio de mémoire sous quota et d’environ 8 Go de disque. Avec peu de disque, réserver de l’espace pour les intermédiaires Gradle. Sur ce Cloud, `PAO_BUILD_TMPDIR=/dev/shm` déplace les intermédiaires Android vers un espace temporaire en mémoire et évite les gros symboles natifs de débogage. Utiliser un répertoire temporaire sur un volume plus grand si disponible. `ANDROID_ARCHITECTURES=arm64-v8a PAO_GRADLE_WORKERS=1` est une alternative pour un téléphone ARM64 connu. Depuis Termux, `getprop ro.product.cpu.abilist` doit lister `arm64-v8a`. La compilation normale conserve les quatre architectures. Sur le Cloud de 8 Gio, la compilation universelle a dépassé le quota mémoire même avec le volume temporaire.

Les téléchargements conservent le proxy et TLS. Si une politique de sortie restreinte est activée, autoriser les hôtes utilisés par npm, le JDK, Android, Maven, le Wrapper et GitHub. Les principaux sont `registry.npmjs.org`, `corretto.aws`, `dl.google.com`, `maven.google.com`, `repo.maven.apache.org`, `plugins.gradle.org`, `plugins-artifacts.gradle.org`, `services.gradle.org`, `downloads.gradle.org`, `github.com`, `release-assets.githubusercontent.com`, `api.github.com` et `uploads.github.com`. Le projet Expo déclare aussi `www.jitpack.io`. Autoriser l’exécution réseau Cloud si le bac à sable ne peut pas joindre le proxy.

## Générer et sauvegarder la clé une seule fois

Sur un appareil de confiance avec Java, créer un keystore PKCS#12 dédié. Depuis Android, un terminal Termux maintenu avec `pkg install openjdk-21 coreutils` peut fournir ces outils. Si `keytool` plante dans Termux, utiliser le JDK d’un ordinateur de confiance. Réutiliser toute clé PAO déjà créée.

```bash
umask 077
keytool -genkeypair -storetype PKCS12 -keystore "$HOME/pao-release.p12" \
  -alias pao-release -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=PAO 0299'
```

Choisir un mot de passe fort dans l’invite masquée. Garder le fichier PKCS#12 dans un espace de sauvegarde personnel et le mot de passe dans le gestionnaire de mots de passe. Conserver une copie récupérable indépendamment de Cloud. Depuis le bureau Cloud, la génération dans un terminal partagé sous votre contrôle est une autre possibilité si vous pouvez télécharger le fichier chiffré et sauvegarder son mot de passe avant de fermer la session.

Dans **Paramètres → Codex Cloud → Environnements → votre environnement**, ouvrir les paramètres de variables et secrets. Selon le client, le panneau des paramètres de l’environnement du chat peut également exposer ces liaisons. Enregistrer les valeurs dans le coffre, puis les lier comme **variables d’exécution secrètes** de l’environnement utilisé pour compiler.

- `PAO_KEYSTORE_BASE64` reçoit le PKCS#12 en base64, sans retour à la ligne. Avec Termux:API installé depuis la même source que Termux et `pkg install termux-api`, utiliser `base64 -w0 "$HOME/pao-release.p12" | termux-clipboard-set`. Coller dans le formulaire du coffre puis effacer le presse-papiers.
- `PAO_KEYSTORE_PASSWORD` reçoit le mot de passe. L’alias attendu est `pao-release`. Pour un keystore existant avec un autre alias, configurer aussi `PAO_KEY_ALIAS`.
- Si une configuration Linux fournit déjà le fichier privé à la compilation, définir `PAO_KEYSTORE_PATH` à la place de `PAO_KEYSTORE_BASE64`.

Enregistrer les liaisons pour la machine qui compile, ou ouvrir une nouvelle tâche dans l’environnement enregistré si la configuration impose une recréation. Reprendre en demandant à Codex de vérifier les liaisons sans afficher leurs valeurs. Le script `bash scripts/build-release-apk.sh --fingerprint` affiche seulement l’empreinte publique du certificat. Avant la première distribution, consigner cette empreinte dans `scripts/release-cert.sha256`, la committer et réutiliser le même certificat pour toutes les versions. Le script valide ensuite cette empreinte et efface sa copie temporaire de la clé. Les secrets ne sont pas transmis à Prebuild ou Gradle.

## Compiler et signer à la demande dans GitHub Actions

Dans **tlamart/0299 → Settings → Secrets and variables → Actions → New repository secret**, ajouter les deux secrets suivants avec la clé de distribution existante et son alias `pao-release`.

- `PAO_KEYSTORE_BASE64` contient le PKCS#12 encodé en base64, sur une seule ligne.
- `PAO_KEYSTORE_PASSWORD` contient le mot de passe du keystore.

Une fois le workflow présent sur la branche par défaut, ouvrir **Actions → APK Android signé → Run workflow**, sélectionner la branche à compiler, puis cliquer sur **Run workflow**. Le workflow exécute la vérification TypeScript et les tests avant d’assembler l’APK ARM64 (`arm64-v8a`). La signature est vérifiée avec le certificat épinglé dans `scripts/release-cert.sha256`. Une empreinte absente ou différente fait échouer l’exécution.

Dans le résumé de l’exécution réussie, télécharger **Artifacts → pao-android-arm64** et extraire `pao-v<VERSION>.apk` et `pao-v<VERSION>.apk.sha256`. Depuis le dossier extrait, vérifier le téléchargement avec `sha256sum -c pao-v<VERSION>.apk.sha256` en remplaçant `<VERSION>` par la version de l’APK. L’artefact reste disponible avec ou sans publication.

Pour publier Z99, le propriétaire sélectionne **main**, coche **Publier la version construite dans GitHub Releases** et clique sur **Run workflow**. Après le build et la vérification de signature, un job séparé vérifie de nouveau le SHA-256, crée une release avec les deux fichiers et la publie en ciblant le commit de l’exécution. Seul ce job reçoit la permission `contents: write` du jeton GitHub Actions. Un tag existant doit pointer sur le même commit. Une release existante est laissée intacte.

Si la publication échoue après création du brouillon, vérifier le commit du tag et les deux fichiers, puis reprendre depuis **Releases → Edit**. Si GitHub refuse la permission d’écriture, télécharger l’artefact de l’exécution réussie et joindre ses deux fichiers à un brouillon créé manuellement avec le tag de ce même commit.

## GitHub et publication

Vérifier `gh auth status` et `gh repo view tlamart/0299 --json viewerPermission`. L’identité Cloud peut suffire. Si Git ou l’API répond 403, contrôler d’abord l’accès du connecteur à `tlamart/0299`. Si un jeton supplémentaire est requis, ouvrir **GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens**. Choisir une expiration, le propriétaire `tlamart`, **Only select repositories → 0299**, puis **Repository permissions → Contents → Read and write**. L’autorisation Metadata est implicite. Lier le jeton à `GH_TOKEN` via le coffre comme variable d’exécution. Tester de nouveau Git et l’API. Ne jamais coller les secrets dans la conversation.

Si nécessaire, configurer Git pour utiliser la session GitHub CLI avec `gh auth setup-git --hostname github.com`. Vérifier que `origin` est le bon dépôt et que la branche et le commit de la release sont déjà sur GitHub. Les commandes de build et de publication sont séparées.

```bash
npm run typecheck
npm test
npm run android:apk
npm run android:release -- 1.0.0 /tmp/pao-v1.0.0-notes.md
```

Préparer les notes en français avec les nouveautés, les corrections et les limites. Pour 1.0.0, les nouveautés couvrent la collection, l’aide à la création, les sauvegardes, FSRS, les exercices et la progression. Indiquer l’ABI de l’APK publié et l’état du test d’installation sur téléphone. La commande de publication recompile, vérifie l’APK, crée le tag du commit vérifié, téléverse l’APK et son SHA-256 dans un brouillon puis publie. Le dépôt et sa visibilité restent tels quels. Si une publication échoue après création du brouillon, reprendre le brouillon depuis GitHub, vérifier son tag, puis joindre ou vérifier les deux fichiers avant de publier. Si l’upload depuis Cloud est bloqué, récupérer l’APK signé et son fichier SHA-256 via les pièces jointes Cloud et les joindre au brouillon GitHub depuis le navigateur Android.

## Vérifier la mise à jour depuis Android

1. Depuis GitHub Releases, ouvrir la version signée puis télécharger son APK dans **Assets**. Ouvrir le fichier depuis le navigateur ou Fichiers et autoriser l’installation d’applications inconnues pour cette source si Android le demande.
2. Ouvrir Z99 en mode avion. Créer une association et l’exporter dans un dossier Android. Dans **Paramètres et sauvegardes**, augmenter le compteur de vérification et noter sa valeur.
3. Si 0.1.0 est déjà installé avec la clé dédiée, ouvrir l’APK 1.0.0 directement par-dessus. Sinon, utiliser la prochaine version signée avec la même clé. Pour préparer une mise à jour après 1.0.0, exécuter `node scripts/version.mjs 1.0.1` et suivre la procédure de publication. Cela augmente le versionCode et garde l’identifiant et le fichier SQLite.
4. Après **Mettre à jour**, vérifier la version affichée, le compteur et les associations en mode avion. Tester l’ouverture des exercices, puis l’export et la restauration JSON. La restauration présente un aperçu, demande confirmation et crée une copie avant remplacement.

### Checklist Daily 1.3.0

- Sur une installation 1.2.0, noter quelques associations, une échéance et le compteur de diagnostic. Installer l’APK signé 1.3.0 par-dessus et vérifier ces valeurs en mode avion.
- Ouvrir le parcours du jour, noter le nombre de cartes dues et évaluer un rappel si disponible. Quitter et reprendre. Vérifier qu’une seule réponse a été enregistrée.
- Sauvegarder une association partielle puis la compléter. Vérifier que seule sa première complétion augmente l’objectif. Essayer de créer en série puis de revenir au parcours. Régler ensuite l’objectif à 0 et passer la création.
- Travailler une nouveauté après la révélation, prolonger ou terminer jusqu’au bilan et vérifier les chiffres après relance. Vérifier qu’un entraînement libre et un entraînement ciblé restent accessibles.
- Sur une copie de données de test, importer un JSON v1, exporter un JSON v2, puis le restaurer et vérifier l’étape, les créations et le bilan.

## Si les secrets d’exécution ne sont pas disponibles sur Cloud

Cloud peut assembler et aligner un APK de secours pour le même commit. Le fichier aligné doit rester hors de GitHub Releases jusqu’à sa signature. Vérifier l’empreinte publique de la clé dédiée et la committer avec les sources avant d’assembler un APK destiné à une release. Avec Termux et le JDK sur le téléphone, on peut récupérer les Build Tools officiels et signer dans un terminal privé.

```bash
pkg install curl unzip
curl -fsSLo build-tools.zip https://dl.google.com/android/repository/build-tools_r37_linux.zip
unzip -j build-tools.zip '*/lib/apksigner.jar'
java -jar apksigner.jar sign --ks "$HOME/pao-release.p12" --ks-key-alias pao-release \
  --out pao-v1.0.0.apk pao-v1.0.0-arm64-aligned-unsigned.apk
java -jar apksigner.jar verify --verbose --print-certs pao-v1.0.0.apk
sha256sum pao-v1.0.0.apk > pao-v1.0.0.apk.sha256
```

Comparer le certificat avec `scripts/release-cert.sha256`. Dans le navigateur, ouvrir **GitHub → tlamart/0299 → Releases → Draft a new release**. Choisir le tag du commit déjà synchronisé, joindre l’APK signé et son fichier SHA-256, puis ajouter les notes de version et publier. Cette méthode laisse la clé sur le téléphone.


### Checklist Z99 1.4.0

- Installer l’APK signé par-dessus la version précédente. Vérifier en mode avion les associations, quelques échéances FSRS et l’historique. Tester une restauration v1 ou v2 puis un aller-retour v3 depuis des sauvegardes de test.
- Faire un rappel express. Vérifier la série, activer un rappel local à une heure proche et toucher une notification pour ouvrir Daily. Contrôler la suppression du rappel du jour après un rappel actif et réessayer après un changement de fuseau.
- Tester les sons et les vibrations dans Régularité, puis désactiver chaque préférence séparément. Vérifier la réduction de mouvement système, TalkBack et le texte agrandi.
- Créer une scène avec des zéros initiaux et un chiffre isolé. Compléter un indice depuis la scène, revoir la suite, modifier un élément PAO puis confirmer la mise à jour de la scène. Vérifier l’avertissement de confidentialité à l’export.
- Ouvrir un chapitre et reprendre un défi en cours. Effectuer un Speed Recall complet, un Perfect Run et un Memory Rush, puis vérifier leurs records et la consolidation ciblée.
