#!/bin/sh
# Releases the pack in mac/out: copies it to mac/release/, which is the only folder the website publishes the app from.
# Run it only after the owner says "ship it". Then publish the site (site/publish.sh).
set -e; cd "$(dirname "$0")"
[ -f out/version.json ] && [ -f out/install.sh ] && [ -f out/rageprompt-mac.tar.gz ] || { echo "Nothing packed: run mac/pack.sh first"; exit 1; }
V=$(node -p "require('./out/version.json').version")
SHA=$(shasum -a 256 out/rageprompt-mac.tar.gz | cut -d' ' -f1)
node -e "const f=require('./out/version.json'); const s=f.platforms?.mac?.sha256||f.sha256; if(s!=='$SHA'){console.error('out/version.json does not match out/rageprompt-mac.tar.gz: repack');process.exit(1)}"
grep -q "$SHA" out/install.sh || { echo "out/install.sh does not match the package: repack"; exit 1; }
mkdir -p release; rm -f release/*
cp out/install.sh out/rageprompt-mac.tar.gz "out/rageprompt-mac-$V.tar.gz" out/version.json out/changelog.json release/
echo "Released $V ($SHA). Publish the site to put it live."
