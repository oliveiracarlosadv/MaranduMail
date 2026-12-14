#!/usr/bin/env bash
# Gera os 4 instaladores NESTE computador e os coloca na pasta Instaladores do Drive,
# ANTES de enviar a versão ao GitHub. Uso: scripts/instaladores-locais-drive.sh 0.9.4 "<pasta>"
# (Sem assinatura digital, como os do GitHub; não pede acesso ao Chaves.)
set -euo pipefail
V="$1"; DEST="$2"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
D="$ROOT/apps/desktop"

PKG_V="$(node -p "require('$D/package.json').version")"
if [ "$PKG_V" != "$V" ]; then
  echo "A versão pedida ($V) não é a do app ($PKG_V). Ajuste o package.json primeiro." >&2
  exit 1
fi

cd "$D"
rm -rf release out
pnpm build
export CSC_IDENTITY_AUTO_DISCOVERY=false
# Um Mac por vez (juntos, os dois brigam pelo mesmo arquivo temporário do .pkg).
pnpm exec electron-builder --mac pkg --arm64 --publish never
pnpm exec electron-builder --mac pkg --x64 --publish never
pnpm exec electron-builder --win nsis --x64 --publish never
pnpm exec electron-builder --linux deb --x64 --publish never

mkdir -p out
cp release/MaranduMail-macOS-arm64.pkg "out/MaranduMail-Instalador-macOS-AppleSilicon-v$V.pkg"
cp release/MaranduMail-macOS-x64.pkg "out/MaranduMail-Instalador-macOS-Intel-v$V.pkg"
cp release/MaranduMail-Instalador-Windows.exe "out/MaranduMail-Instalador-Windows-v$V.exe"
cp release/MaranduMail-Instalador-Linux.deb "out/MaranduMail-Instalador-Linux-v$V.deb"

mkdir -p "$DEST"
rm -f "$DEST"/MaranduMail-Instalador-* "$DEST"/SHA256SUMS.txt
cp out/MaranduMail-Instalador-* "$DEST/"
(cd "$DEST" && shasum -a 256 MaranduMail-Instalador-* > SHA256SUMS.txt && shasum -a 256 -c SHA256SUMS.txt)
printf 'MARANDU MAIL %s\nGerado neste computador em %s, antes do envio ao GitHub.\n' \
  "$V" "$(date '+%d/%m/%Y %H:%M')" > "$DEST/VERSAO.txt"
rm -rf out
echo "Instaladores da $V na pasta: $DEST"
