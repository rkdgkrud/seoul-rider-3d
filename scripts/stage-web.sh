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

# 게임이 참조하는 하위 폴더가 있으면 함께 복사 (supabase/ SQL 문서 · v31 P4 assets/avatars/ 고퀄 아바타 17종 WebP)
if [ -d supabase ]; then
  cp -r supabase "$OUT/"
fi
if [ -d assets ]; then
  cp -r assets "$OUT/"
fi

# 필수 런타임 파일 누락 검사 (네이티브 브리지·개인정보처리방침·광고·멀티플레이 등 + v41 GLTFLoader · 3D GLB)
missing=0
for req in index.html privacy.html main.js native.js ads.js multiplayer.js audio.js chat.js minigames.js dating.js \
           chat-config.js data.js actors.js world.js interiors.js util.js three.min.js GLTFLoader.js style.css \
           icon_512.png bgm.mp3 bgm_arcade.mp3 assets/models/female_opt.glb assets/models/male_opt.glb \
           assets/avatars3d/female_rigged.glb assets/avatars3d/male_rigged.glb \
           assets/avatars3d/female_outfit_black_rigged.glb \
           assets/avatars3d/female_outfit_red_dress_rigged.glb \
           assets/avatars3d/male_outfit_navy_suit_rigged.glb; do   # v43 — Mixamo 리깅 4모션 GLB 2종 · v64/v67/v68 3D 의상 GLB 3종(블랙·레드 새틴 드레스·네이비 더블수트) 추가
  if [ ! -f "$OUT/$req" ]; then
    echo "오류: $OUT/$req 가 누락되었습니다." >&2
    missing=1
  fi
done
if [ ! -f "$OUT/index.html" ]; then
  echo "오류: $OUT/index.html 이 없습니다. 저장소 루트가 맞는지 확인하세요." >&2
  exit 1
fi
# v31 P4 — 고퀄 2.5D 아바타 24종 WebP(여 13 · 남 11) + v63 성형 얼굴 초상화 6종 포함 검사
av_need="female_base female_hair_straight female_hair_bun female_hair_ponytail \
         female_outfit_black female_outfit_blouse female_outfit_tweed female_outfit_pink female_outfit_winebar \
         female_outfit_red_dress female_outfit_rider_jacket female_outfit_denim_y2k female_outfit_suit_emerald \
         male_base male_hair_dandy male_hair_slick \
         male_outfit_white_hoodie male_outfit_puffer male_outfit_allblack male_outfit_gray_cargo male_outfit_winebar_shirt \
         male_outfit_navy_suit male_outfit_varsity male_outfit_beige_coat \
         face_f1_cat_chic face_f2_puppy_pure face_f3_juicy_doll face_f4_girlcrush_smoky face_m1_sharp_cold face_m2_soft_puppy \
         face_patch_f1_cat_chic face_patch_f2_puppy_pure face_patch_f3_juicy_doll face_patch_f4_girlcrush_smoky face_patch_m1_sharp_cold face_patch_m2_soft_puppy \
         face_lips_f1_cat_chic face_lips_f2_puppy_pure face_lips_f3_juicy_doll face_lips_f4_girlcrush_smoky face_lips_m1_sharp_cold face_lips_m2_soft_puppy"
av_face=6
av_patch=6
av_lips=6
av_count=0
for a in $av_need; do
  av_count=$((av_count + 1))
  if [ ! -f "$OUT/assets/avatars/$a.webp" ]; then
    echo "오류: $OUT/assets/avatars/$a.webp 가 누락되었습니다." >&2
    missing=1
  fi
done
if [ "$missing" -ne 0 ]; then
  exit 1
fi
av_have=$(ls -1 "$OUT/assets/avatars" 2>/dev/null | wc -l | tr -d ' ')
av_style=$((${av_count} - ${av_face} - ${av_patch} - ${av_lips}))
echo "스테이징 완료: $OUT/ ($copied files · 아바타 ${av_have}/${av_count}장(코디·헤어 ${av_style} + 성형 얼굴 ${av_face} + 성형 얼굴 패치 ${av_patch} + 성형 입술 패치 ${av_lips}) · 3D GLB 5종 + GLTFLoader 포함 · v43 리깅 4모션 GLB 2종(Idle/Walking/Running/Sitting) + v64/v67/v68 3D 의상 GLB 3종(female_outfit_black_rigged · female_outfit_red_dress_rigged · male_outfit_navy_suit_rigged) 포함 · 필수 파일 검사 통과)"
ls -1 "$OUT" | head -40
