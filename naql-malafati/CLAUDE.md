# Naql Malafati (نقل ملفاتي)

Windows program that copies everything personal from an old PC to a new one over the home network.
Not a game: skip the game skills. The owner is not technical and writes Iraqi Arabic; all texts on screen are Iraqi Arabic.
Spec: `docs/design.md`.

## Build and test
- One exe for both roles. C# 7.3, .NET Framework 4.5, WinForms, no packages: `dotnet build src -c Release` (works on Linux too).
- It only runs on Windows. Every push to branch `naql-malafati` runs `.github/workflows/naql-malafati.yml`:
  `tests/Tests.cs` (single parts), `tests/run-windows.ps1 -Part ...` (real copies, stops, cuts, torn disk, 5 GB file),
  `tests/window.ps1` (presses the real buttons, pictures of every screen, also written into the log as base64).
- Without a window: `NaqlMalafati.exe --role old|new --headless ...`, see `src/Program.cs`.
- `[only window]` in the commit message runs only the window test.
- Delivery: take the exe out of the build log of a run where everything passed (never one built elsewhere), `tools/crop_shots.py` for the
  pictures, `python3 tools/pack.py EXE OUTDIR` for `Taleemat.html` and the ZIP, then commit it as `download/NaqlMalafati.zip` with `[skip ci]`
  (the README links to it; cloud sessions may not create GitHub releases).
- `python3 tools/make_icon.py` draws the icon.

## Never break these
- Old PC: read only. No call that writes, renames or deletes there, except our own folder `%LocalAppData%\NaqlMalafati`.
- Never replace a file: only `Fs.MoveNew`. Same name with other content gets « (من القديمة)».
- A file counts as done only after: written to `_Naql\tmp`, flushed, read back past the cache, hash equal, renamed, flushed, noted.
- Nothing is left out silently: every reason ends up in the report (`Words`, `Report`).
- Paths go through `Fs` (`\\?\`), names travel as raw UTF-16. `System.IO` cannot open many real names.

## Map
`Native` Win32 calls, `Util` helpers, `Rules` what is personal, `Scanner` walks the disks, `Wire` network, pairing, finding,
`OldHost` old PC, `Manifest` list + journal, `Engine` the whole job on the new PC, `Report`, `Extras` (winget, Defender, bookmarks,
fonts, firewall), `Ui` shared look + old window, `UiNew` new window.
