#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
for command in curl flock git node npm python3 sha1sum sha256sum tar unzip; do
  command -v "$command" >/dev/null || { printf 'Commande requise manquante · %s\n' "$command" >&2; exit 1; }
done
[[ "$(uname -s):$(uname -m)" == Linux:x86_64 ]] || { echo 'Cette préparation cible Linux x86_64.' >&2; exit 1; }
node -e 'if (Number(process.versions.node.split(".")[0]) < 24) process.exit(1)' ||
  { echo 'Node.js 24 ou ultérieur est requis.' >&2; exit 1; }
source scripts/android-env.sh
mkdir -p "$PAO_TOOLCHAIN_DIR"
temp_dir="$(mktemp -d "$PAO_TOOLCHAIN_DIR/.setup.XXXXXX")"
trap 'rm -rf -- "$temp_dir"' EXIT

if [[ ! -x "$JAVA_HOME/bin/javac" ]]; then
  curl -fsSL --retry 3 https://corretto.aws/downloads/resources/17.0.21.1.2/amazon-corretto-17.0.21.1.2-linux-x64.tar.gz -o "$temp_dir/jdk.tar.gz"
  printf '%s  %s\n' d8a350b5988f58e6186ddc1db584af170e9d56862816d4a578e9570d85307e2c "$temp_dir/jdk.tar.gz" | sha256sum -c
  mkdir "$temp_dir/jdk"
  tar -xzf "$temp_dir/jdk.tar.gz" -C "$temp_dir/jdk" --strip-components=1
  mv -T -- "$temp_dir/jdk" "$JAVA_HOME"
  rm -- "$temp_dir/jdk.tar.gz"
fi
[[ "$(javac -version 2>/dev/null)" == 'javac 17.'* ]] || { echo 'Un JDK 17 est requis dans PAO_TOOLCHAIN_DIR/jdk.' >&2; exit 1; }

if [[ ! -x "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" ]]; then
  curl -fsSL --retry 3 https://dl.google.com/android/repository/commandlinetools-linux-17093898_latest.zip -o "$temp_dir/cli.zip"
  printf '%s  %s\n' 004febf4fc1c08a429c3a8bb9811ce5b48c69652 "$temp_dir/cli.zip" | sha1sum -c
  unzip -q "$temp_dir/cli.zip" -d "$temp_dir/cli"
  mkdir -p "$ANDROID_HOME/cmdline-tools"
  mv -T -- "$temp_dir/cli/cmdline-tools" "$ANDROID_HOME/cmdline-tools/latest"
  rm -- "$temp_dir/cli.zip"
fi

packages=()
[[ -x "$ANDROID_HOME/platform-tools/adb" ]] || packages+=(platform-tools)
[[ -f "$ANDROID_HOME/platforms/android-37.0/android.jar" ]] || packages+=('platforms;android-37.0')
[[ -x "$ANDROID_HOME/build-tools/37.0.0/apksigner" ]] || packages+=('build-tools;37.0.0')
[[ -x "$ANDROID_HOME/build-tools/36.0.0/aapt2" ]] || packages+=('build-tools;36.0.0')
[[ -f "$ANDROID_HOME/ndk/27.1.12297006/source.properties" ]] || packages+=('ndk;27.1.12297006')
[[ -x "$ANDROID_HOME/cmake/3.22.1/bin/cmake" ]] || packages+=('cmake;3.22.1')
if (( ${#packages[@]} )); then
  sdkmanager --sdk_root="$ANDROID_HOME" "${packages[@]}"
  [[ -f "$ANDROID_HOME/platforms/android-37.0/android.jar" && -x "$ANDROID_HOME/build-tools/37.0.0/apksigner" &&
     -x "$ANDROID_HOME/build-tools/36.0.0/aapt2" && -x "$ANDROID_HOME/platform-tools/adb" &&
     -x "$ANDROID_HOME/cmake/3.22.1/bin/cmake" && -f "$ANDROID_HOME/ndk/27.1.12297006/source.properties" ]]
fi

# npm ci validates the lock and only runs after a change or an incomplete install.
stamp=node_modules/.pao-lock.sha256
lock_hash="$(sha256sum package-lock.json | cut -d ' ' -f1)"
if [[ ! -x node_modules/.bin/expo || ! -f "$stamp" || "$(<"$stamp")" != "$lock_hash" ]]; then
  npm ci
  printf '%s\n' "$lock_hash" > "$stamp"
fi

node --version
npm --version
javac -version
adb --version | sed -n '1,2p'
git --version
if command -v gh >/dev/null; then gh --version | sed -n '1p'; else echo 'Installer GitHub CLI pour publier avec android:release.'; fi
df -h "$PAO_TOOLCHAIN_DIR"
echo 'Gradle est fourni à la première compilation par le Wrapper du projet généré.'
