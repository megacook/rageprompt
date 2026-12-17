#!/bin/sh
# Makes the Mac download: out/rageprompt-mac.tar.gz and out/install.sh (with the package's fingerprint filled in).
# It never includes games/, data/, site/ or engine-trial/.
set -e
cd "$(dirname "$0")"; R=..; S=$(mktemp -d); trap 'rm -rf "$S"' EXIT
cp "$R/server.mjs" "$R/ais.mjs" "$R/rules.mjs" "$R/keys.mjs" "$R/library.mjs" "$R/places.mjs" "$R/tools.mjs" "$R/help.mjs" "$R/updater.mjs" "$R/migrate.mjs" "$R/stats.mjs" "$R/os.mjs" "$R/models.json" "$R/VERSION" "$S/"
mkdir -p "$S/migrations"; cp "$R"/migrations/* "$S/migrations/"
mkdir -p "$S/roblox"; cp "$R/roblox/studio.mjs" "$S/roblox/"
mkdir -p "$S/ui" "$S/voice"
(cd "$R/ui" && tar -cf - --exclude designs --exclude .DS_Store .) | (cd "$S/ui" && tar -xf -)
cp -R "$R/vendor" "$S/vendor"
cp "$R/voice/ears.mjs" "$S/voice/"; cp -R "$R/voice/Rage Prompt Ears.app" "$S/voice/"
# The Mac app (a native window, both processor types) and its icon. The Ears helper gets the same icon, in this copy only.
sh launcher/build.sh >/dev/null; cp -R "launcher/build/Rage Prompt.app" "$S/"
E="$S/voice/Rage Prompt Ears.app/Contents"; mkdir -p "$E/Resources"; cp launcher/icon.icns "$E/Resources/"
for a in arm64 x86_64; do swiftc -O -target "$a-apple-macos13.0" -o "$S/hear-$a" "$R/voice/hear.swift" 2>/dev/null; done # Ears for both processor types too
lipo -create "$S/hear-arm64" "$S/hear-x86_64" -output "$E/MacOS/hear"; rm -f "$S/hear-arm64" "$S/hear-x86_64"
/usr/libexec/PlistBuddy -c "Add :CFBundleIconFile string icon" "$E/Info.plist" 2>/dev/null || /usr/libexec/PlistBuddy -c "Set :CFBundleIconFile icon" "$E/Info.plist"
codesign -s - --force "$S/voice/Rage Prompt Ears.app" 2>/dev/null
mkdir -p out; rm -f out/*
COPYFILE_DISABLE=1 tar -czf out/rageprompt-mac.tar.gz -C "$S" .
SHA=$(shasum -a 256 out/rageprompt-mac.tar.gz | cut -d' ' -f1)
sed "s/{{APP_SHA}}/$SHA/" install.sh > out/install.sh
node release.mjs
echo "Made out/rageprompt-mac.tar.gz ($(du -h out/rageprompt-mac.tar.gz | cut -f1)), fingerprint $SHA"
