#!/bin/bash
set -e

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$script_dir/.."

echo "Building EasyEditor binary first..."
export PATH="$HOME/.cargo/bin:$PATH"
npm run tauri build
cd "$script_dir"

echo "Building EasyEditor Flatpak from binary..."

# Install Flatpak runtime if not present
flatpak install --user -y flathub org.gnome.Platform//51 org.gnome.Sdk//51

# Build the Flatpak from pre-built binary
flatpak-builder --user --install --force-clean --disable-rofiles-fuse --repo=repo-binary build-dir-binary uk.co.easysmartapps.EasyEditor.yml

# Create distributable package
flatpak build-bundle repo-binary easyeditor-binary-$(date +%Y%m%d).flatpak uk.co.easysmartapps.EasyEditor

echo "Build complete! You can run the app with:"
echo "flatpak run uk.co.easysmartapps.EasyEditor"
echo "Distributable package created: easyeditor-binary-$(date +%Y%m%d).flatpak"

echo "Test Install: flatpak install --user -y ./easyeditor-binary-$(date +%Y%m%d).flatpak"
echo "Then run with: flatpak run uk.co.easysmartapps.EasyEditor"
echo "To uninstall: flatpak uninstall uk.co.easysmartapps.EasyEditor"
