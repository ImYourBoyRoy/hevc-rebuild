#!/bin/sh
set -eu

desktop_dir=/usr/share/applications
legacy="$desktop_dir/HEVC Rebuild Studio.desktop"
canonical="$desktop_dir/org.hevcrebuild.desktop.desktop"

# Tauri uses the product name for the generated filename.  Move that entry to
# the identifier-derived filename so GTK/Wayland can associate the running
# window with the installed launcher.
if [ -f "$legacy" ]; then
    install -m 0644 "$legacy" "$canonical"
    rm -f "$legacy"
elif [ ! -f "$canonical" ]; then
    # On the first upgrade from releases with the old postrm hook, dpkg invokes
    # that hook after unpacking this package. It removes both launcher paths,
    # including the newly unpacked legacy file, before this postinst runs.
    # Recreate the stable launcher so the upgrade does not strand panel entries.
    cat > "$canonical" <<'EOF'
[Desktop Entry]
Categories=
Exec=hevc-rebuild-studio
Icon=hevc-rebuild-studio
Name=HEVC Rebuild Studio
StartupWMClass=Hevc-rebuild-studio
Terminal=false
Type=Application
EOF
    chmod 0644 "$canonical"
fi

if command -v update-desktop-database >/dev/null 2>&1; then
    update-desktop-database "$desktop_dir" >/dev/null 2>&1 || true
fi
