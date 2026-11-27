#!/bin/sh
set -eu

desktop_dir=/usr/share/applications

# Debian runs the old package's postrm with "upgrade <new-version>" during
# upgrades. Never remove the new package's launcher in that path.
case "${1:-}" in
    remove|purge) ;;
    *) exit 0 ;;
esac

rm -f \
    "$desktop_dir/HEVC Rebuild Studio.desktop" \
    "$desktop_dir/org.hevcrebuild.desktop.desktop"

if command -v update-desktop-database >/dev/null 2>&1; then
    update-desktop-database "$desktop_dir" >/dev/null 2>&1 || true
fi
