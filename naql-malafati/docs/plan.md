# Naql Malafati implementation plan

Goal: one exe that copies an old PC to a new one over the home network, exactly and resumably. Spec: `docs/design.md`.
Stack: C# 7.3, .NET Framework 4.5, WinForms, no packages. Built with `dotnet build`, tested on real Windows by
`.github/workflows/naql-malafati.yml` (this Linux box can only compile).

Constraints: no write or delete call on the old PC except our own settings folder; `MoveFileEx` without the replace flag
for user files; paths through `Fs.L()`; names never go through a text encoding on the wire; Arabic (Iraqi) texts.

| Step | Files | Proved by |
|---|---|---|
| 1 Win32 layer, helpers | `src/Native.cs`, `src/Util.cs` | unit: odd names round trip, checksum, plural forms |
| 2 Rules and scanner | `src/Rules.cs`, `src/Scanner.cs` | unit: classify table; integration: links, cloud, system folders |
| 3 Wire, pairing, discovery | `src/Wire.cs` | unit: pair, wrong key refused; integration: relay that cuts and stalls |
| 4 Old PC side | `src/OldHost.cs` | integration: source tree identical before and after |
| 5 Manifest, journal, engine | `src/Manifest.cs`, `src/Engine.cs` | integration: kill new, kill old, resume, 5 GB file, conflicts, dates |
| 6 Report, bookmarks, Defender, apps | `src/Report.cs`, `src/Extras.cs` | unit: bookmarks, LZ4; integration: report lists every skipped file |
| 7 Windows | `src/Ui.cs`, `src/Program.cs` | screenshots from real Windows |
| 8 Hand over | `tools/`, `Taleemat.html`, zip | zip opened and run on a clean runner |

Review focus (each has a test): file changed while copying; destination disk full; same name different content;
folder named like a file; two PCs' clocks differ; locked file reported not skipped.
