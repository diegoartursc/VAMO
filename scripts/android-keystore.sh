#!/usr/bin/env bash
# Cria a chave de envio (upload key) do app Android da VAMO. Rodar UMA vez.
#
#   bash scripts/android-keystore.sh
#
# Você digita a senha (ela não aparece na tela). O script:
#   - cria a chave em ~/.vamo-keys/vamo-upload.jks (fora do projeto e do Git);
#   - grava o caminho e a senha em ~/.gradle/gradle.properties (só o seu usuário lê),
#     que o build release usa para assinar (plugins/withReleaseSigning.js).
# FAÇA BACKUP de ~/.vamo-keys/vamo-upload.jks e da senha (ex.: gerenciador de senhas).
# Se perder, o Google consegue trocar a chave de envio (Play App Signing), mas leva dias.
set -euo pipefail

JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home}"
KEYTOOL="$JAVA_HOME/bin/keytool"
KEY_DIR="$HOME/.vamo-keys"
KEY_FILE="$KEY_DIR/vamo-upload.jks"
ALIAS="vamo-upload"
PROPS="$HOME/.gradle/gradle.properties"

[ -x "$KEYTOOL" ] || { echo "Não achei o keytool em $KEYTOOL (instale com: brew install openjdk@17)."; exit 1; }
if [ -f "$KEY_FILE" ]; then
    echo "A chave já existe em $KEY_FILE. Nada foi feito (para não perder a chave atual)."
    exit 1
fi

read -r -s -p "Crie uma senha para a chave (mínimo 6 caracteres): " PASS1; echo
read -r -s -p "Repita a senha: " PASS2; echo
[ "$PASS1" = "$PASS2" ] || { echo "As senhas não batem."; exit 1; }
[ "${#PASS1}" -ge 6 ] || { echo "Senha curta demais."; exit 1; }

mkdir -p "$KEY_DIR" && chmod 700 "$KEY_DIR"
VAMO_KS_PASS="$PASS1" "$KEYTOOL" -genkeypair -v \
    -keystore "$KEY_FILE" -alias "$ALIAS" \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass:env VAMO_KS_PASS -keypass:env VAMO_KS_PASS \
    -dname "CN=VAMO, O=VAMO, C=US" >/dev/null
chmod 600 "$KEY_FILE"

mkdir -p "$(dirname "$PROPS")"
touch "$PROPS" && chmod 600 "$PROPS"
grep -v '^VAMO_UPLOAD_' "$PROPS" > "$PROPS.tmp" || true
{
    cat "$PROPS.tmp"
    echo "VAMO_UPLOAD_STORE_FILE=$KEY_FILE"
    echo "VAMO_UPLOAD_STORE_PASSWORD=$PASS1"
    echo "VAMO_UPLOAD_KEY_ALIAS=$ALIAS"
    echo "VAMO_UPLOAD_KEY_PASSWORD=$PASS1"
} > "$PROPS"
rm -f "$PROPS.tmp"
chmod 600 "$PROPS"

echo "Pronto. Chave criada em $KEY_FILE."
echo "Agora faça backup desse arquivo e da senha."
