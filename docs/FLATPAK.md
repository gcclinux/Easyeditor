# Flatpak packaging

The Flatpak application ID is `uk.co.easysmartapps.EasyEditor`. The manifests
and desktop metadata are in `flatpak/`:

- `uk.co.easysmartapps.EasyEditor.yml` packages a locally built Tauri binary.
- `uk.co.easysmartapps.easyeditor-tauri-binary.yml` is an alternative manifest for the same binary.
- `uk.co.easysmartapps.easyeditor-tauri.yml` describes a Tauri source build.

The prebuilt manifests are not suitable for Flathub submission. Source builds
require further work to vendor dependencies and meet Flathub's sandbox and
build requirements.

## Building from the local Tauri binary

From the repository root, run `flatpak/build-flatpak-binary.sh`. The script
builds the Tauri app, installs the required GNOME runtime and SDK, and creates
a bundle in `flatpak/`. It requires Flatpak, flatpak-builder, Flathub, Node.js
and the Tauri build prerequisites.

```bash
flatpak run uk.co.easysmartapps.EasyEditor
flatpak uninstall uk.co.easysmartapps.EasyEditor
```

For build instructions, see `flatpak/createFlatpak.md`.

Changing the application ID creates a separate Flatpak application; existing
installations under the old ID are not automatically replaced or migrated.
