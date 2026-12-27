#!/usr/bin/env bash
# =====================================================================
#  서울 배달 라이더 3D · Capacitor 웹 에셋 스테이징
#  저장소 루트의 "게임 실행 파일"만 www/ 로 복사합니다.
#  (android/ · node_modules/ · 문서 · 설정 파일은 앱 번들에 들어가지 않게 제외)
#
#  사용법 (저장소 루트에서):  bash scripts/stage-web.sh [출력폴더=www]
# =====================================================================
set -euo pipefail
cd "$(dirname "$0")/.."

OUT="${1:-www}"
rm -rf "$OUT"
mkdir -p "$OUT"

shopt -s nullglob
copied=0
for pat in '*.html' '*.js' '*.css' '*.mp3' '*.ogg' '*.wav' '*.m4a' '*.png' '*.jpg' '*.jpeg' '*.svg' '*.ico' '*.webp' '*.json'; do
  for f in $pat; do
    case "$f" in
      capacitor.config.json|package.json|package-lock.json) continue ;;
    esac
    cp -f -- "$f" "$OUT/"
    copied=$((copied + 1))
  done
done

# 게임이 참조하는 하위 폴더가 있으면 함께 복사 (현재는 supabase/ SQL 문서뿐)
if [ -d supabase ]; then
  cp -r supabase "$OUT/"
fi

if [ ! -f "$OUT/index.html" ]; then
  echo "오류: $OUT/index.html 이 없습니다. 저장소 루트가 맞는지 확인하세요." >&2
  exit 1
fi
echo "스테이징 완료: $OUT/ ($copied files)"
ls -1 "$OUT" | head -40
