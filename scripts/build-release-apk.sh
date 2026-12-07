#!/usr/bin/env bash
set +x
set -euo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
source scripts/android-env.sh
: "${PAO_KEYSTORE_PASSWORD:?Configurer le mot de passe de la clé PAO comme secret d’exécution}"
export PAO_KEYSTORE_PASSWORD
alias_name="${PAO_KEY_ALIAS:-pao-release}"
build_tools="$ANDROID_HOME/build-tools/37.0.0"

work_dir="$(mktemp -d)"
trap 'rm -rf -- "$work_dir"' EXIT
if [[ -n "${PAO_KEYSTORE_PATH:-}" && -z "${PAO_KEYSTORE_BASE64:-}" ]]; then
  keystore="$(realpath -- "$PAO_KEYSTORE_PATH")"
elif [[ -z "${PAO_KEYSTORE_PATH:-}" && -n "${PAO_KEYSTORE_BASE64:-}" ]]; then
  keystore="$work_dir/pao.p12"
  (umask 077; printf '%s' "$PAO_KEYSTORE_BASE64" | base64 --decode > "$keystore")
else
  echo 'Configurer une seule source PAO_KEYSTORE_BASE64 ou PAO_KEYSTORE_PATH.' >&2
  exit 1
fi
unset PAO_KEYSTORE_BASE64

# Confirm the alias has a private key, then hash the exported public certificate.
LC_ALL=C keytool -list -v -storetype PKCS12 -keystore "$keystore" -alias "$alias_name" -storepass:env PAO_KEYSTORE_PASSWORD |
  awk '/^Entry type: PrivateKeyEntry$/ { found=1 } END { exit !found }'
fingerprint="$(keytool -exportcert -storetype PKCS12 -keystore "$keystore" -alias "$alias_name" -storepass:env PAO_KEYSTORE_PASSWORD | sha256sum | cut -d ' ' -f1)"
if [[ "${1:-}" == --fingerprint && "$#" == 1 ]]; then
  printf '%s\n' "$fingerprint"
  exit 0
fi
[[ "$#" == 0 ]] || { echo 'Usage · npm run android:apk' >&2; exit 1; }
if [[ ! -r scripts/release-cert.sha256 || "$(<scripts/release-cert.sha256)" != "$fingerprint" ]]; then
  echo 'Le certificat de signature ne correspond pas à l’empreinte publique du projet.' >&2
  exit 1
fi
[[ -x "$build_tools/apksigner" && -x "$build_tools/zipalign" ]]
version_info="$(node scripts/version.mjs)"
read -r version version_code <<< "$version_info"
mkdir -p dist
sign_dir="$(mktemp -d "$PWD/dist/.android-signing.XXXXXX")"
trap 'rm -rf -- "$work_dir" "$sign_dir"' EXIT

# Gradle and Expo never need the signing secrets.
( unset PAO_KEYSTORE_PASSWORD PAO_KEYSTORE_PATH PAO_KEY_ALIAS; bash scripts/assemble-release.sh "$work_dir/unsigned.apk" )
apk="$sign_dir/pao-v$version.apk"
"$build_tools/zipalign" -f -P 16 4 "$work_dir/unsigned.apk" "$apk"
rm -- "$work_dir/unsigned.apk"
"$build_tools/apksigner" sign --ks "$keystore" --ks-type PKCS12 --ks-key-alias "$alias_name" --ks-pass env:PAO_KEYSTORE_PASSWORD "$apk"
verification="$("$build_tools/apksigner" verify --verbose --print-certs "$apk")"
printf '%s\n' "$verification"
[[ "$(awk '/certificate SHA-256 digest:/ {print $NF}' <<< "$verification" | sort -u)" == "$fingerprint" ]]
"$build_tools/zipalign" -c -P 16 4 "$apk"
badging="$("$build_tools/aapt" dump badging "$apk")"
[[ "$badging" == *"package: name='com.tlamart.pao0299' versionCode='$version_code' versionName='$version'"* ]]
[[ "$badging" != *application-debuggable* ]]
unzip -Z1 "$apk" | awk '/^assets\/index.android.bundle$/ { found=1 } END { exit !found }'
chmod 0644 "$apk"
mv -f -- "$apk" "dist/pao-v$version.apk"
(cd dist && sha256sum "pao-v$version.apk" > "pao-v$version.apk.sha256")
printf '%s\n' "$PWD/dist/pao-v$version.apk"
