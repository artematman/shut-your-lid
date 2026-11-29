#!/bin/sh
# Acceptance test for an already signed and stapled DMG. Leaves installed apps alone.
set -eu
app=${1:?Pass the reference stapled .app}
dmg=${2:?Pass the final stapled DMG}
scripts=$(CDPATH= cd -- "$(dirname "$0")" && pwd)
read_build() { /usr/libexec/PlistBuddy -c 'Print CFBundleVersion' "$1/Contents/Info.plist"; }
build=$(read_build "$app")
tmp=$(mktemp -d /private/tmp/shutyourlid-accept.XXXXXX)
mountpoint="$tmp/volume"
dest="$tmp/copy"
mounted=0
cleanup() {
    if [ "$mounted" = 1 ]; then hdiutil detach "$mountpoint" >/dev/null || return 1; fi
    rm -rf "$tmp"
}
trap cleanup EXIT
mkdir "$mountpoint" "$dest"
hdiutil verify "$dmg"
codesign --verify --strict "$dmg"
spctl -a -t open --context context:primary-signature "$dmg"
xcrun stapler validate "$dmg"
hdiutil attach -readonly -owners on -nobrowse -mountpoint "$mountpoint" "$dmg"
mounted=1
diskutil info -plist "$mountpoint" > "$tmp/volume.plist"
volume=$(/usr/libexec/PlistBuddy -c 'Print VolumeName' "$tmp/volume.plist")
[ "$volume" = "Shut Your Lid b$build" ] || { echo "Incorrect volume name: $volume" >&2; exit 1; }
[ "$(readlink "$mountpoint/Applications")" = /Applications ]
osascript - "$mountpoint/Shut Your Lid.app" "$dest" <<'APPLESCRIPT'
on run argv
    set sourceItem to POSIX file (item 1 of argv) as alias
    set destFolder to POSIX file (item 2 of argv) as alias
    tell application "Finder" to duplicate sourceItem to destFolder
end run
APPLESCRIPT
for candidate in "$mountpoint/Shut Your Lid.app" "$dest/Shut Your Lid.app"; do
    [ "$(read_build "$candidate")" = "$build" ]
    diff -rq "$app" "$candidate"
    python3 "$scripts/verify-app.py" "$candidate"
    codesign --verify --deep --strict --all-architectures "$candidate"
    xcrun stapler validate "$candidate"
    spctl -a -t execute "$candidate"
    syspolicy_check distribution "$candidate"
done
