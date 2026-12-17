#!/bin/sh
# Builds the little listening app. Needs Apple's free command line tools.
set -e; cd "$(dirname "$0")"
A="Rage Prompt Ears.app"; rm -rf "$A"; mkdir -p "$A/Contents/MacOS"
cp Info.plist "$A/Contents/Info.plist"
swiftc -O -o "$A/Contents/MacOS/hear" hear.swift
codesign --force --sign - "$A" >/dev/null 2>&1
echo built "$A"
