#!/bin/sh
# Builds "Rage Prompt.app" for both Apple silicon and Intel Macs, and its icon. Needs Apple's free command line tools.
# Output: build/Rage Prompt.app (ad-hoc signed only; no developer ID yet).
set -e; cd "$(dirname "$0")"
B=build; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
rm -rf "$B"; mkdir -p "$B"
# The icon, drawn by code at every size.
swiftc -O -o "$T/mkicon" icon.swift 2>/dev/null
"$T/mkicon" "$T/icon.iconset"; iconutil -c icns -o icon.icns "$T/icon.iconset"; cp "$T/icon-1024.png" icon-1024.png
# The app, once per processor, joined into one.
for a in arm64 x86_64; do swiftc -O -target "$a-apple-macos12.0" -o "$T/rp-$a" main.swift; done
A="$B/Rage Prompt.app/Contents"; mkdir -p "$A/MacOS" "$A/Resources"
lipo -create "$T/rp-arm64" "$T/rp-x86_64" -output "$A/MacOS/Rage Prompt"
cp Info.plist "$A/"; cp icon.icns "$A/Resources/"
V=$(cat ../../VERSION) # the app's one version source
/usr/libexec/PlistBuddy -c "Set :CFBundleShortVersionString $V" -c "Set :CFBundleVersion $V" "$A/Info.plist"
codesign --force --sign - "$B/Rage Prompt.app" >/dev/null 2>&1
echo "built $B/Rage Prompt.app ($(lipo -archs "$A/MacOS/Rage Prompt"))"
