#!/usr/bin/env bash
set +x
set -euo pipefail

output="$(realpath -m -- "${1:?Indiquer le chemin de sortie de l’APK non signé}")"
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
source scripts/android-env.sh
unset PAO_KEYSTORE_BASE64 PAO_KEYSTORE_PATH PAO_KEYSTORE_PASSWORD PAO_KEY_ALIAS GH_TOKEN GITHUB_TOKEN

gradle_args=(--no-daemon --max-workers=2 -I ../scripts/unsigned-release.init.gradle)
if [[ -n "${ANDROID_ARCHITECTURES:-}" ]]; then
  gradle_args+=("-PreactNativeArchitectures=$ANDROID_ARCHITECTURES")
fi
app_build_dir="$PWD/android/app/build"
if [[ -n "${PAO_BUILD_TMPDIR:-}" ]]; then
  app_build_dir="$(mktemp -d "$PAO_BUILD_TMPDIR/pao-app.XXXXXX")"
  trap 'rm -rf -- "$app_build_dir"' EXIT
  gradle_args+=("-PpaoAppBuildDirectory=$app_build_dir")
fi

CI=1 ./node_modules/.bin/expo prebuild --platform android --no-install
(cd android && ./gradlew "${gradle_args[@]}" :app:assembleRelease)
cp -- "$app_build_dir/outputs/apk/release/app-release-unsigned.apk" "$output"
