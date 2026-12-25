#!/bin/sh
# Builds BeltQuest.apk signed with your own key. The password is asked for and never saved.
set -e
cd "$(dirname "$0")"
export BELTQUEST_KEYSTORE="${BELTQUEST_KEYSTORE:-$HOME/beltquest-release.jks}"
[ -f "$BELTQUEST_KEYSTORE" ] || { echo "No key at $BELTQUEST_KEYSTORE"; exit 1; }

# Use Android Studio's Java and SDK on a Mac if nothing else is set.
studio="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
[ -z "$JAVA_HOME" ] && [ -d "$studio" ] && export JAVA_HOME="$studio"
[ -z "$ANDROID_HOME" ] && [ -d "$HOME/Library/Android/sdk" ] && export ANDROID_HOME="$HOME/Library/Android/sdk"

printf 'Key password: '
trap 'stty echo 2>/dev/null || true' EXIT
stty -echo 2>/dev/null || true
read -r BELTQUEST_PASSWORD
stty echo 2>/dev/null || true
echo
export BELTQUEST_PASSWORD

./gradlew --no-daemon --no-configuration-cache -q assembleRelease
cp app/build/outputs/apk/release/app-release.apk BeltQuest.apk
echo "Done: $(pwd)/BeltQuest.apk"
