# AllTBoss UI (BepInEx)

This plugin adds an in-game settings window for the `syrus2008-AllTBoss` mod.

- Toggle with F10
- Reads/Writes config via SPT routes:
  - GET `/AllTBoss/GetConfig`
  - POST `/AllTBoss/SetConfig` with JSON body `{ "config": { ... } }`
- Default server URL: `http://127.0.0.1:6969` (edit `_backendUrl` in `AllTBossUI.cs` if your port differs)

## Build

Prereqs:
- .NET SDK 6+ (includes MSBuild)
- .NET Framework 4.7.2 Developer Pack installed (for `net472`)

From this folder:

```powershell
# Build
msbuild .\AllTBossUI.csproj /p:Configuration=Release
# or
dotnet build .\AllTBossUI.csproj -c Release
```

The build copies `AllTBossUI.dll` one level up into `BepInEx/plugins/` automatically.

If you prefer manual copy: take `bin/AllTBossUI.dll` and place it into `BepInEx/plugins/syrus2008-AllTBoss/` or directly into `BepInEx/plugins/`.

## Test

1) Restart the SPT server (to load updated `AllTheBoss.js` routes).
2) Start the game. Ensure the plugin loads (check BepInEx console/log).
3) Press F10 in-game to open the "AllTBoss Settings" window.
4) Click "Load config" if it doesn’t auto-load.
5) Toggle options, then click "Save".
6) Verify changes persisted: the server file `user/mods/syrus2008-AllTBoss/config/config.json` should update.

## Troubleshooting

- If the UI shows fetch/save errors: verify the SPT server is running and the port matches `_backendUrl` in `AllTBossUI.cs`.
- If the plugin doesn’t load: confirm `AllTBossUI.dll` is present in `BepInEx/plugins/` and BepInEx logs show it enabled.
- If server rejects requests: confirm the mod is loaded and the routes exist by checking server console when starting.
