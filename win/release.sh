#!/bin/sh
# Releases the pack in win/out: copies it to win/release/, which is where the website takes the Windows download from.
# Run it only after the owner says "ship it" for Windows. The site then lists Windows as available (its build reads
# win/release/feed-win.json into version.json as platforms.win), so don't run it before Windows is ready to ship.
set -e; cd "$(dirname "$0")"
[ -f out/feed-win.json ] && [ -f out/install.ps1 ] && [ -f out/rageprompt-win.zip ] || { echo "Nothing packed: run node win/pack.mjs first"; exit 1; }
V=$(node -p "require('./out/feed-win.json').version")
SHA=$(shasum -a 256 out/rageprompt-win.zip | cut -d' ' -f1)
[ "$(node -p "require('./out/feed-win.json').win.sha256")" = "$SHA" ] || { echo "out/feed-win.json does not match the package: repack"; exit 1; }
grep -q "$SHA" out/install.ps1 || { echo "out/install.ps1 does not match the package: repack"; exit 1; }
[ "$V" = "$(cat ../VERSION)" ] || { echo "The pack is $V but VERSION says $(cat ../VERSION): repack"; exit 1; }
mkdir -p release; rm -f release/*
cp out/install.ps1 out/rageprompt-win.zip "out/rageprompt-win-$V.zip" out/feed-win.json release/
echo "Released Windows $V ($SHA). Publish the site to put it live."
