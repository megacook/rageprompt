#!/bin/sh
# Installs Rage Prompt on a Mac. Run with:  curl -fsSL https://rageprompt.si/install.sh | sh
# Everything goes into your own user folder. Nothing needs an admin password, and your games are never touched on updates.
set -eu

APP_SHA="{{APP_SHA}}"          # filled in when the package is made
NODE_V="22.24.0"
SITE="${RAGE_SITE:-https://rageprompt.si}"
HOME_DIR="$HOME/Library/Application Support/Rage Prompt"
LAUNCHER="$HOME/Applications/Rage Prompt.app"

say() { printf '\n  %s\n' "$1"; }
fail() { printf '\n  Rage Prompt could not install: %s\n\n' "$1" >&2; exit 1; }

[ "$(uname -s)" = "Darwin" ] || fail "this installer is for Macs."
case "$(uname -m)" in
  arm64) ARCH=arm64; NODE_SHA=3c50870c74752340f1413be9b5005f1b1d71dbbe8e1a890a9425568614a75b5b ;;
  x86_64) ARCH=x64; NODE_SHA=c31d8e8e0312aa534472f9bbc08745cc00df11ec32038a29a52c34a486478741 ;;
  *) fail "this Mac's processor isn't supported." ;;
esac

printf '\n  Installing Rage Prompt\n'
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
check() { [ "$(shasum -a 256 "$1" | cut -d' ' -f1)" = "$2" ] || fail "a download was damaged. Try again."; }

say "Downloading Rage Prompt"
curl -fsSL "$SITE/download/rageprompt-mac.tar.gz" -o "$T/app.tgz" || fail "couldn't reach $SITE. Check your internet."
check "$T/app.tgz" "$APP_SHA"

mkdir -p "$HOME_DIR/node"
if [ "$("$HOME_DIR/node/node" -v 2>/dev/null)" != "v$NODE_V" ]; then
  say "Downloading the engine it runs on (Node.js, about 50 MB)"
  curl -fsSL "https://nodejs.org/dist/v$NODE_V/node-v$NODE_V-darwin-$ARCH.tar.gz" -o "$T/node.tgz" || fail "couldn't download Node.js."
  check "$T/node.tgz" "$NODE_SHA"
  tar -xzf "$T/node.tgz" -C "$T" "node-v$NODE_V-darwin-$ARCH/bin/node"
  mv "$T/node-v$NODE_V-darwin-$ARCH/bin/node" "$HOME_DIR/node/node"
fi

# Stop an older copy that is running (the app window, then its server), then put the new files in place. Games and saves live in games/ and data/, which the package never contains.
# The program goes in app/, apart from games/ and data/, so the app can update itself later by swapping that one folder.
[ -n "${RAGE_NO_QUIT:-}" ] || pkill -x "Rage Prompt" 2>/dev/null || true
pkill -f "$HOME_DIR/server.mjs" 2>/dev/null || true; pkill -f "$HOME_DIR/app/server.mjs" 2>/dev/null || true
rm -rf "$HOME_DIR/app.new"; mkdir -p "$HOME_DIR/app.new"
tar -xzf "$T/app.tgz" -C "$HOME_DIR/app.new"
[ -f "$HOME_DIR/app.new/server.mjs" ] || fail "the download was incomplete. Try again."
rm -rf "$HOME_DIR/app" "$HOME_DIR/app.next" "$HOME_DIR/app.next.part" "$HOME_DIR/.updated"; mv "$HOME_DIR/app.new" "$HOME_DIR/app"
# Before 0.4 the program sat loose in the folder: clear those files (never games/, data/, node/ or log.txt).
(cd "$HOME_DIR" && rm -rf ./*.mjs models.json VERSION ui vendor voice roblox migrations "Rage Prompt.app")

mkdir -p "$HOME/Applications"; rm -rf "$LAUNCHER"; ditto "$HOME_DIR/app/Rage Prompt.app" "$LAUNCHER"
touch "$LAUNCHER" # so the Finder and Dock pick up the new icon

# Save points use git, which comes with Apple's free developer tools.
if ! xcode-select -p >/dev/null 2>&1; then
  say "One more thing: Apple will ask to install its free developer tools. Rage Prompt uses them to keep every version of your game. Click Install, then wait for it to finish."
  xcode-select --install >/dev/null 2>&1 || true
fi

# The Dock: only if the person says yes here. The answer comes from the keyboard, since this script itself arrives through a pipe.
# Tests point RAGE_DOCK_PLIST at a copy (a .plist file) so the real Dock is never read or written.
DOCK="${RAGE_DOCK_PLIST:-com.apple.dock}"
DOCK_APPS=$(defaults read "$DOCK" persistent-apps 2>/dev/null || true)
# Match the app by its ID or its name, in any folder. If the Dock list can't be read at all, don't ask: just give the tip below.
if [ -z "$DOCK_APPS" ]; then IN_DOCK="unknown"
elif printf '%s' "$DOCK_APPS" | grep -Eqi 'si\.rageprompt\.app|Rage(%20| )Prompt\.app'; then IN_DOCK=1
else IN_DOCK=0; fi
if [ "$IN_DOCK" = "0" ] && [ -z "${RAGE_NO_ASK:-}" ] && { : < /dev/tty; } 2>/dev/null; then
  printf '\n  Add Rage Prompt to your Dock? [y/N] '; read -r ANSWER < /dev/tty || ANSWER=""
  case "$ANSWER" in
    y|Y|yes|Yes|YES)
      defaults write "$DOCK" persistent-apps -array-add "<dict><key>tile-data</key><dict><key>file-data</key><dict><key>_CFURLString</key><string>file://$(printf '%s' "$LAUNCHER" | sed 's/ /%20/g')/</string><key>_CFURLStringType</key><integer>15</integer></dict></dict></dict>"
      [ "$DOCK" = "com.apple.dock" ] && { killall Dock 2>/dev/null || true; }; IN_DOCK=1 ;;
  esac
fi
[ "$IN_DOCK" != "1" ] && say "To keep it in your Dock: while it's open, right-click its Dock icon and choose Options, then Keep in Dock."

say "Done. Rage Prompt is in your Applications folder. Opening it now."
[ -n "${RAGE_NO_OPEN:-}" ] || open "$LAUNCHER"
printf '\n'
