#!/usr/bin/env bash
# Build do app Android da VAMO no próprio Mac (sem serviço de nuvem).
#
#   bash scripts/android-build.sh apk   # APK para instalar no celular e testar
#   bash scripts/android-build.sh aab   # pacote (.aab) para enviar à Play Store
#
# O app gerado fala com o backend de produção (Render).
# O arquivo final vai para .local/builds/ (fora do Git).
# Para a Play Store, antes rode uma vez: bash scripts/android-keystore.sh
# A cada envio à loja, aumente "versionCode" em apps/mobile/app.json.
set -euo pipefail

KIND="${1:-apk}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MOBILE="$ROOT/apps/mobile"

if LC_ALL=C printf '%s' "$ROOT" | grep -q '[^ -~]'; then
    echo "O caminho do projeto tem acento ou caractere especial:"
    echo "  $ROOT"
    echo "O empacotador do Android não funciona assim. Renomeie a pasta (ex.: Códigos → Codigos)."
    exit 1
fi

export JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
export EXPO_PUBLIC_API_URL="https://vamo-699h.onrender.com/api"

case "$KIND" in
    apk) TASK=assembleRelease; OUT="app/build/outputs/apk/release/app-release.apk" ;;
    aab) TASK=bundleRelease;   OUT="app/build/outputs/bundle/release/app-release.aab" ;;
    *) echo "Use: apk ou aab"; exit 1 ;;
esac

if [ "$KIND" = aab ] && ! grep -q '^VAMO_UPLOAD_STORE_FILE=' "$HOME/.gradle/gradle.properties" 2>/dev/null; then
    echo "Sem chave de envio. Rode antes: bash scripts/android-keystore.sh"
    exit 1
fi

cd "$MOBILE"
npx expo prebuild --platform android --clean --no-install
cd android
./gradlew "$TASK" -x lint

VERSION=$(node -p "require('$MOBILE/app.json').expo.android.versionCode")
mkdir -p "$ROOT/.local/builds"
DEST="$ROOT/.local/builds/vamo-v$VERSION-$(date +%Y%m%d-%H%M).$KIND"
cp "$OUT" "$DEST"
echo
echo "Pronto: $DEST"
