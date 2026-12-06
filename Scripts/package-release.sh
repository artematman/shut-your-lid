#!/bin/sh
# Run after building (and, for a public release, notarizing/stapling) the app.
set -eu
umask 022
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
APP=${1:?"Usage: package-release.sh /path/to/app /path/to/output"}
OUT=${2:?"Specify the release output directory"}
IDENTITY=${LID_SIGN_IDENTITY:-'Developer ID Application: Artem Kharitonov (8XZ7Z4UR6C)'}
python3 "$ROOT/Scripts/verify-app.py" "$APP"
BUILD=$(/usr/libexec/PlistBuddy -c 'Print CFBundleVersion' "$APP/Contents/Info.plist")
VERSION=$(/usr/libexec/PlistBuddy -c 'Print CFBundleShortVersionString' "$APP/Contents/Info.plist")
case "$VERSION" in ''|*[!0-9.]*|.*) echo 'Expected numeric bundle version' >&2; exit 1;; esac
case "$BUILD" in ''|*[!0-9]*) echo 'Expected numeric bundle build' >&2; exit 1;; esac
mkdir -p "$OUT"
STAGE=$(mktemp -d /private/tmp/shutyourlid-dmg.XXXXXX)
# mktemp creates the directory 0700; it becomes the DMG volume root. Make it
# world-readable so the volume opens even where disk-image ownership is honored.
chmod 755 "$STAGE"
trap 'rm -rf "$STAGE"' EXIT HUP INT TERM
/usr/bin/ditto "$APP" "$STAGE/Shut Your Lid.app"
ln -s /Applications "$STAGE/Applications"
cat > "$STAGE/READ ME.txt" <<TXT
Shut Your Lid ${VERSION} (build $BUILD) — signed release candidate
Requires macOS 14 or later, on Apple silicon or Intel. Drag the app to Applications and launch it from there. Approve its own background helper in macOS Login Items & Extensions when requested.
This app was accepted by Apple notarization and stapled. Clean-system helper and hardware acceptance remain pending; this is not a stable release. Do not bypass Gatekeeper. Never put a working MacBook in a bag.
TXT
/usr/bin/ditto -c -k --keepParent "$APP" "$OUT/Shut-Your-Lid-${VERSION}-b${BUILD}-universal.zip"
python3 "$ROOT/Scripts/privacy-gate.py" --zip "$OUT/Shut-Your-Lid-${VERSION}-b${BUILD}-universal.zip"
hdiutil create -volname "Shut Your Lid b$BUILD" -srcfolder "$STAGE" -format UDZO -ov "$OUT/Shut-Your-Lid-${VERSION}-b${BUILD}-universal.dmg"
codesign --force --timestamp --sign "$IDENTITY" "$OUT/Shut-Your-Lid-${VERSION}-b${BUILD}-universal.dmg"
codesign --verify --strict "$OUT/Shut-Your-Lid-${VERSION}-b${BUILD}-universal.dmg"
