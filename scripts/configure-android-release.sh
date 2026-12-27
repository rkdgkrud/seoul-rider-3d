#!/usr/bin/env bash
# =====================================================================
#  서울 배달 라이더 3D · Android 릴리스 설정 주입 (CI 전용, 여러 번 실행해도 안전)
#
#  `npx cap add android` 직후 실행하면 아래를 android/ 에 반영합니다.
#   1) versionCode / versionName (환경변수 SR3D_VERSION_CODE / SR3D_VERSION_NAME)
#   2) 릴리스 업로드 키 서명 설정 (환경변수 SR3D_KEYSTORE_PATH / SR3D_KEYSTORE_PASSWORD /
#      SR3D_KEY_ALIAS / SR3D_KEY_PASSWORD)
#   3) AndroidManifest.xml: 세로(portrait) 고정 + 진동(VIBRATE) 권한
#
#  사용법 (저장소 루트에서):  bash scripts/configure-android-release.sh
# =====================================================================
set -euo pipefail
cd "$(dirname "$0")/.."

if [ ! -d android ]; then
  echo "오류: android/ 폴더가 없습니다. 먼저 'npx cap add android' 를 실행하세요." >&2
  exit 1
fi

APP_GRADLE="android/app/build.gradle"
MANIFEST="android/app/src/main/AndroidManifest.xml"
MARK="/* SR3D_RELEASE_CONFIG */"

VERSION_CODE="${SR3D_VERSION_CODE:-1}"
VERSION_NAME="${SR3D_VERSION_NAME:-1.0.0}"

# 1) 버전 -------------------------------------------------------------
sed -i -E "s/versionCode[[:space:]]+[0-9]+/versionCode ${VERSION_CODE}/" "$APP_GRADLE"
sed -i -E "s/versionName[[:space:]]+\"[^\"]*\"/versionName \"${VERSION_NAME}\"/" "$APP_GRADLE"

# 2) 릴리스 서명 설정 -------------------------------------------------
if ! grep -q "SR3D_RELEASE_CONFIG" "$APP_GRADLE"; then
  cat >> "$APP_GRADLE" <<'GRADLE'

/* SR3D_RELEASE_CONFIG */
android {
    signingConfigs {
        release {
            storeFile file(System.getenv("SR3D_KEYSTORE_PATH") ?: "seoul-rider-upload.keystore")
            storePassword System.getenv("SR3D_KEYSTORE_PASSWORD")
            keyAlias System.getenv("SR3D_KEY_ALIAS")
            keyPassword System.getenv("SR3D_KEY_PASSWORD")
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.release
        }
    }
}
GRADLE
fi

# 3) 매니페스트: 세로 고정 + 진동 권한 --------------------------------
if [ -f "$MANIFEST" ]; then
  if ! grep -q 'android:screenOrientation="portrait"' "$MANIFEST"; then
    sed -i 's#android:name="\.MainActivity"#android:name=".MainActivity"\n            android:screenOrientation="portrait"#' "$MANIFEST"
  fi
  if ! grep -q 'android.permission.VIBRATE' "$MANIFEST"; then
    if grep -q 'android.permission.INTERNET' "$MANIFEST"; then
      sed -i 's#<uses-permission android:name="android.permission.INTERNET" />#<uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="android.permission.VIBRATE" />#' "$MANIFEST"
    else
      sed -i 's#</manifest>#    <uses-permission android:name="android.permission.VIBRATE" />\n</manifest>#' "$MANIFEST"
    fi
  fi
fi

echo "Android 릴리스 설정 주입 완료 (versionCode=${VERSION_CODE}, versionName=${VERSION_NAME})"
