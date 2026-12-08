#!/usr/bin/env bash
set +x
set -euo pipefail

output="$(realpath -m -- "${1:?Indiquer le chemin de sortie de l’APK non signé}")"
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
source scripts/android-env.sh
mkdir -p .expo
exec 9>.expo/pao-build.lock
flock -n 9 || { echo 'Une compilation Android est déjà en cours dans ce projet.' >&2; exit 1; }
unset PAO_KEYSTORE_BASE64 PAO_KEYSTORE_PATH PAO_KEYSTORE_PASSWORD PAO_KEY_ALIAS GH_TOKEN GITHUB_TOKEN

gradle_args=(--no-daemon "--max-workers=${PAO_GRADLE_WORKERS:-2}" -I ../scripts/unsigned-release.init.gradle)
if [[ -n "${ANDROID_ARCHITECTURES:-}" ]]; then
  gradle_args+=("-PreactNativeArchitectures=$ANDROID_ARCHITECTURES")
fi
app_build_dir="$PWD/android/app/build"
if [[ -n "${PAO_BUILD_TMPDIR:-}" ]]; then
  temporary_build="$(mktemp -d "$PAO_BUILD_TMPDIR/pao-build.XXXXXX")"
  cleanup_build() {
    local link
    if [[ -f "$temporary_build/android/.pao-build-links" ]]; then
      while IFS= read -r link; do
        if [[ -L "$link" && "$(readlink -- "$link")" == "$temporary_build/android/"* ]]; then
          rm -- "$link"
        fi
      done < "$temporary_build/android/.pao-build-links"
    fi
    rm -rf -- "$temporary_build"
  }
  trap cleanup_build EXIT
  # Expo expects generated inline modules under a path containing an android directory.
  mkdir "$temporary_build/android"
  gradle_args+=(
    "-PpaoTemporaryBuildRoot=$temporary_build/android"
    '-Pkotlin.compiler.execution.strategy=in-process'
    '-Dorg.gradle.jvmargs=-Xmx2048m -XX:MaxMetaspaceSize=1024m'
  )
fi

CI=1 ./node_modules/.bin/expo prebuild --platform android --no-install 9>&-
(cd android && ./gradlew "${gradle_args[@]}" :app:assembleRelease) 9>&-
# Follow the standard module path, which Gradle links to the temporary build when enabled.
cp -- "$app_build_dir/outputs/apk/release/app-release-unsigned.apk" "$output"
