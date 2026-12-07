# Source from Bash. PAO_TOOLCHAIN_DIR can select a reusable directory outside the clone.
pao_project_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
if [[ -z "${PAO_TOOLCHAIN_DIR:-}" ]]; then
  if [[ -d /workspace/android-toolchain ]]; then
    PAO_TOOLCHAIN_DIR=/workspace/android-toolchain
  else
    PAO_TOOLCHAIN_DIR="$pao_project_dir/.codex-android"
  fi
fi
PAO_TOOLCHAIN_DIR="$(realpath -m -- "$PAO_TOOLCHAIN_DIR")"
export PAO_TOOLCHAIN_DIR
export JAVA_HOME="$PAO_TOOLCHAIN_DIR/jdk"
export ANDROID_HOME="$PAO_TOOLCHAIN_DIR/sdk"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export GRADLE_USER_HOME="$PAO_TOOLCHAIN_DIR/gradle"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"

# Keep inherited HTTP trust and route JVM clients through the configured proxy.
pao_java_network="$(python3 - <<'PY'
import os
from urllib.parse import urlsplit
for protocol in ("http", "https"):
    proxy_url = os.environ.get(f"{protocol}_proxy") or os.environ.get(f"{protocol.upper()}_PROXY", "")
    proxy = urlsplit(proxy_url)
    if proxy.hostname and proxy.port:
        print(f"-D{protocol}.proxyHost={proxy.hostname} -D{protocol}.proxyPort={proxy.port}", end=" ")
PY
)"
if [[ -r /etc/ssl/certs/java/cacerts ]]; then
  pao_java_network+=" -Djavax.net.ssl.trustStore=/etc/ssl/certs/java/cacerts"
fi
if [[ -n "$pao_java_network" && "${JAVA_TOOL_OPTIONS:-}" != *"$pao_java_network"* ]]; then
  export JAVA_TOOL_OPTIONS="${JAVA_TOOL_OPTIONS:+$JAVA_TOOL_OPTIONS }$pao_java_network"
fi
unset pao_project_dir pao_java_network
