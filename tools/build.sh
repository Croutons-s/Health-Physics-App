#!/bin/bash
# Builds and signs the APK. Uses ANDROID_SDK_ROOT/ANDROID_HOME (default ~/sdk) with build-tools 35.0.0 and platform 35, and ESBUILD (default ~/esb/node_modules/.bin/esbuild).
# Usage: build.sh KEYSTORE OUT.apk [DIR to keep the compiled web files]
: "${HPFIELD_KEY_PASSWORD:?Set HPFIELD_KEY_PASSWORD to the signing key password}"
set -e; cd "$(dirname "$0")/../android"; python3 ../tools/shrink.py --check ../www/data/docs
SDK="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-$HOME/sdk}}"
BT="$SDK/build-tools/35.0.0"
J="$SDK/platforms/android-35/android.jar"
ESB="${ESBUILD:-$HOME/esb/node_modules/.bin/esbuild}"
B=$(mktemp -d)
# Compile the scripts down so phones with an older WebView can run them (needs: npm i esbuild in ~/esb, or ESBUILD=/path/to/esbuild)
cp -r ../www "$B/www"
for f in app.js decay.js check.js match.js suggest.js events.js toolbox.js dose.js ship.js transport.js field.js release.js saved.js offline.js lib/pdf.min.mjs lib/pdf.worker.min.mjs; do "$ESB" "../www/$f" --target=chrome83 --minify --legal-comments=inline --log-level=error --outfile="$B/www/$f"; done
[ -n "$3" ] && cp -r "$B/www" "$3"
"$BT/aapt2" compile --dir res -o "$B/res.zip"
"$BT/aapt2" link -I "$J" --manifest AndroidManifest.xml -A "$B/www" -0 png -o "$B/u.apk" "$B/res.zip"
javac -nowarn --release 11 -cp "$J" -d "$B/c" src/com/hpapp/field/*.java 2>&1 | grep -v Picked || true
"$BT/d8" --release --min-api 26 --lib "$J" --output "$B" $(find "$B/c" -name '*.class')
(cd "$B" && zip -q -j u.apk classes.dex); "$BT/zipalign" -f 4 "$B/u.apk" "$B/a.apk"
"$BT/apksigner" sign --ks "$1" --ks-pass env:HPFIELD_KEY_PASSWORD --out "$2" "$B/a.apk"; "$BT/apksigner" verify "$2"; ls -la "$2"; rm -rf "$B"
