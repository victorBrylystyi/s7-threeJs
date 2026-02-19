# Resources

Place your app icons here:

| File        | Platform | Size        |
|-------------|----------|-------------|
| `icon.png`  | Linux / Tray (all) | 256×256 px |
| `icon.icns` | macOS    | multi-size  |
| `icon.ico`  | Windows  | multi-size  |

The tray icon is loaded from `icon.png`. If the file is missing the tray will
show an empty icon — the app still works correctly.

## Quick icon generation

If you have a source PNG at 1024×1024, use `electron-icon-builder`:

```bash
npx electron-icon-builder --input=resources/icon-source.png --output=resources
```
