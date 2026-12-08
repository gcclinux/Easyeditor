# Build the EasyEditor Flatpak

Install Flatpak, flatpak-builder, Node.js and the Tauri Linux build
prerequisites. Add Flathub:

```bash
flatpak remote-add --if-not-exists --user flathub https://dl.flathub.org/repo/flathub.flatpakrepo
```

From the repository root, build the Tauri binary and Flatpak bundle:

```bash
./flatpak/build-flatpak-binary.sh
```

The script uses `uk.co.easysmartapps.EasyEditor.yml` and writes the bundle
to the `flatpak/` directory. Run the installed app with:

```bash
flatpak run uk.co.easysmartapps.EasyEditor
```
