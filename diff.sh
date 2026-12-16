#!/usr/bin/env bash
set -euo pipefail

LOCAL_DIR="/complie"
REPO_ZIP_URL="https://github.com/kodluyo/complie/archive/refs/heads/main.zip"
TMP_DIR="$(mktemp -d)"

# İsteğe bağlı: karşılaştırmada yok sayılacak dizin/dosyalar
EXCLUDE_PATTERNS=(
  ".git"
  "go.mod"
  "go.sum"
  "files"
)

cleanup() {
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

if [ ! -d "$LOCAL_DIR" ]; then
  echo "Hata: '$LOCAL_DIR' klasörü bulunamadı." >&2
  exit 1
fi

for cmd in curl unzip diff sed find; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "Hata: '$cmd' komutu sistemde yüklü değil." >&2
    exit 1
  fi
done

echo "Orijinal arşiv indiriliyor..."
curl -fsSL "$REPO_ZIP_URL" -o "$TMP_DIR/repo.zip"

echo "Arşiv açılıyor..."
unzip -q "$TMP_DIR/repo.zip" -d "$TMP_DIR/extracted"

# Zip içindeki tek kök klasörü bul (ör. complie-main)
UPSTREAM_DIR="$(find "$TMP_DIR/extracted" -mindepth 1 -maxdepth 1 -type d | head -n 1)"

if [ -z "$UPSTREAM_DIR" ] || [ ! -d "$UPSTREAM_DIR" ]; then
  echo "Hata: Arşiv içindeki klasör yapısı okunamadı." >&2
  exit 1
fi

normalize_line_endings() {
  local target_dir="$1"
  local prune_expr=()
  local i

  for i in "${!EXCLUDE_PATTERNS[@]}"; do
    if [ "$i" -gt 0 ]; then
      prune_expr+=(-o)
    fi
    prune_expr+=(-path "$target_dir/${EXCLUDE_PATTERNS[$i]}" -o -path "$target_dir/${EXCLUDE_PATTERNS[$i]}/*")
  done

  if [ "${#prune_expr[@]}" -gt 0 ]; then
    find "$target_dir" \( "${prune_expr[@]}" \) -prune -o -type f -exec sed -i 's/\r$//' {} +
  else
    find "$target_dir" -type f -exec sed -i 's/\r$//' {} +
  fi
}

echo "Satır sonları Unix (LF) formatına dönüştürülüyor..."
normalize_line_endings "$LOCAL_DIR"
normalize_line_endings "$UPSTREAM_DIR"

DIFF_ARGS=(-rq)
for pat in "${EXCLUDE_PATTERNS[@]}"; do
  DIFF_ARGS+=(-x "$pat")
done

echo ""
echo "=== KARŞILAŞTIRMA SONUCU ==="
echo "[+] Bizde var (orijinalde yok) | [-] Bizde yok (orijinalde var) | [:] Değişmiş"
echo ""

# diff, farklılık bulduğunda çıkış kodu 1 döndürür; pipefail altında kırılmaması için '|| true' kullanıyoruz
{ diff "${DIFF_ARGS[@]}" "$LOCAL_DIR" "$UPSTREAM_DIR" || true; } | while IFS= read -r line; do
  case "$line" in
    Files\ *\ and\ *\ differ)
      local_file="${line#Files }"
      local_file="${local_file%% and *}"
      echo "[:] ${local_file#$LOCAL_DIR/}"
      ;;
    Only\ in\ "$LOCAL_DIR"*)
      rest="${line#Only in }"
      dir_part="${rest%%: *}"
      file_name="${rest#*: }"
      rel_dir="${dir_part#$LOCAL_DIR}"
      rel_dir="${rel_dir#/}"
      if [ -n "$rel_dir" ]; then
        echo "[+] $rel_dir/$file_name"
      else
        echo "[+] $file_name"
      fi
      ;;
    Only\ in\ "$UPSTREAM_DIR"*)
      rest="${line#Only in }"
      dir_part="${rest%%: *}"
      file_name="${rest#*: }"
      rel_dir="${dir_part#$UPSTREAM_DIR}"
      rel_dir="${rel_dir#/}"
      if [ -n "$rel_dir" ]; then
        echo "[-] $rel_dir/$file_name"
      else
        echo "[-] $file_name"
      fi
      ;;
  esac
done