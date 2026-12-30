# Installing programs, scanning for viruses, adding fonts

Everything here comes with Windows and is free. Full working code: branch `naql-malafati`, file `naql-malafati/src/Extras.cs` (classes `InstalledApps`, `Winget`, `Defender`, `Bookmarks`, `FontSetup`, `Firewall`).

```bash
git fetch -q origin naql-malafati && git show origin/naql-malafati:naql-malafati/src/Extras.cs
```

## Which programs are installed (works on Windows 8 and later, no winget needed)

Read `SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall` in four places: HKLM 64-bit, HKLM 32-bit (`WOW6432Node`), HKCU, and each loaded user under HKU. Skip entries with `SystemComponent = 1`, with `ParentKeyName`, without `DisplayName`, and updates (`KB…`). Do not use WMI's `Win32_Product`: it is slow and starts repairs.

## Installing with winget (Windows 11, and 10 with App Installer)

```
winget install --id ID --exact --source winget --silent --accept-package-agreements --accept-source-agreements --disable-interactivity
```

- 0 = installed. `0x8A15002B` (no newer version) and `0x8A150061` (already there) also count as success.
- Match names to ids with an own checked list, not with `winget search`: similar names bring wrong programs. Check every id with `winget show --id ID --exact` (`0x8A150014` = does not exist); ids do disappear.
- Never copy program folders from another PC. Paid programs are named with "install it yourself, the licence is needed".
- One after the other, each with a time limit and a stop button.

## Scanning with Defender

- Is it in charge? WMI `\\.\root\Microsoft\Windows\Defender`, class `MSFT_MpComputerStatus`, `AntivirusEnabled`. With another antivirus it is off: say so instead of "clean".
- Scan: newest `C:\ProgramData\Microsoft\Windows Defender\Platform\*\MpCmdRun.exe`, else `Program Files\Windows Defender\MpCmdRun.exe`, with `-Scan -ScanType 3 -File "FOLDER"`. Stop with `-Scan -Cancel`.
- What was caught: `MSFT_MpThreatDetection` (`Resources` like `file:_C:\…`, cut at `->` for files inside an archive) joined with `MSFT_MpThreat` for the name.
- Exit code 0 also comes when something was found and removed, so always read the list.
- A file can vanish right after it is written (error 225, 226, or 2 on our own file): that is Defender too. Report it, do not try for ever.
- Never add exclusions and never switch it off on the owner's PC.

## Fonts without questions from Windows

1. Test: `AddFontResourceExW(file, 0x10 /*private*/, 0)`. Zero means broken or unknown kind.
2. Read the full name from the font's `name` table (id 4). With `(TrueType)` or `(OpenType)` behind it, that is the value's name in `HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Fonts`. Already there: leave it.
3. Copy to `C:\Windows\Fonts` under a free name, write the registry value, `AddFontResourceExW(file, 0, 0)`, then `SendNotifyMessage(0xFFFF, 0x1D, 0, 0)`.

Copying through the Explorer shell object (`Shell.Application`) opens dialogs and stops when nobody answers.

## Running a Windows tool from a program

`UseShellExecute = false`, `CreateNoWindow = true`, redirect both outputs **and read them** (`BeginOutputReadLine`): a full pipe stops the tool. Wait in steps of 500 ms with a time limit and a cancel check, and write the command and its result number to the log.
