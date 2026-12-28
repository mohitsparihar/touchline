#!/bin/bash
# Builds dist/Touchline.apk with the Android SDK command-line tools (no Gradle needed).
set -euo pipefail
cd "$(dirname "$0")/.."
SDK="${ANDROID_HOME:-$HOME/Library/Android/sdk}"; BT="$SDK/build-tools/36.0.0"; JAR="$SDK/platforms/android-36/android.jar"
O=android/build; KEY=android/test.keystore
npm run --silent build
rm -rf "$O"; mkdir -p "$O/assets" "$O/classes" "$O/dex"
cp dist/index.html dist/game.js dist/game.css "$O/assets/"
"$BT/aapt2" compile --dir android/res -o "$O/res.zip"
"$BT/aapt2" link -o "$O/base.apk" -I "$JAR" --manifest android/AndroidManifest.xml -A "$O/assets" --min-sdk-version 26 --target-sdk-version 35 --version-code 26 --version-name 1.0 "$O/res.zip"
javac -Xlint:-options -source 11 -target 11 -classpath "$JAR" -d "$O/classes" android/src/com/touchline/game/*.java
"$BT/d8" --release --min-api 26 --lib "$JAR" --output "$O/dex" $(find "$O/classes" -name '*.class')
(cd "$O/dex" && zip -q ../base.apk classes.dex)
"$BT/zipalign" -f -p 4 "$O/base.apk" "$O/aligned.apk"
[ -f "$KEY" ] || keytool -genkeypair -keystore "$KEY" -storepass android -keypass android -alias test -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Touchline Test" 2>/dev/null
"$BT/apksigner" sign --ks "$KEY" --ks-pass pass:android --out dist/Touchline.apk "$O/aligned.apk"
"$BT/apksigner" verify --print-certs dist/Touchline.apk | head -1
ls -lh dist/Touchline.apk
