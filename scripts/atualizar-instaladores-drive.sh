#!/usr/bin/env bash
# Baixa os instaladores da versão indicada (ex.: 0.7.0) e deixa só eles na pasta Instaladores
# do Drive, com a versão no nome do arquivo. Uso: scripts/atualizar-instaladores-drive.sh 0.7.0 "<pasta>"
set -euo pipefail
V="$1"; DEST="$2"; T="$(mktemp -d)"
gh release download "v$V" -R oliveiracarlosadv/MaranduMail -D "$T" -p 'MaranduMail-Instalador-*' -p SHA256SUMS.txt
(cd "$T" && grep Instalador SHA256SUMS.txt | shasum -a 256 -c -)
rm -f "$DEST"/MaranduMail-Instalador-* "$DEST"/SHA256SUMS.txt
: > "$DEST/SHA256SUMS.txt"
for f in "$T"/MaranduMail-Instalador-*; do
  b="$(basename "$f")"; n="${b%.*}-v$V.${b##*.}"
  cp "$f" "$DEST/$n"
  grep " $b\$" "$T/SHA256SUMS.txt" | sed "s/ $b\$/ $n/" >> "$DEST/SHA256SUMS.txt"
done
printf 'MARANDU MAIL %s\nBaixado em %s de https://github.com/oliveiracarlosadv/MaranduMail/releases/tag/v%s\n' "$V" "$(date '+%d/%m/%Y %H:%M')" "$V" > "$DEST/VERSAO.txt"
(cd "$DEST" && shasum -a 256 -c SHA256SUMS.txt)
rm -rf "$T"
