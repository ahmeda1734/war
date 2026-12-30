# One exe that opens with a double click

Result: one small file (17 KB for the starter, about 200 KB for a large program) that runs on Windows 8, 8.1, 10 and 11 with nothing to install, and is built without Visual Studio, also on Linux.

## Start here

`starter/` is a complete working program (Arabic window, copies a file). Copy it together with the two files it uses:

```bash
mkdir -p PROGRAM/src && cd PROGRAM/src
K=<repo>/.claude/skills/windows-programs
cp $K/build-one-exe/starter/* $K/arabic-screens/ArabicScreens.cs $K/copy-files-safely/SafeCopy.cs .
dotnet build -c Release -v q --nologo -o ../out        # gives ../out/MyProgram.exe
```

`dotnet` missing in a cloud session: `apt-get install -y dotnet-sdk-8.0`. The build works on Linux; running does not (no Wine there), so trying it happens on a GitHub Windows machine: see `../test-on-real-windows/GUIDE.md`.

## Why these choices

| Choice | Reason |
|---|---|
| `net45`, C# 7.3, Windows Forms | .NET Framework 4.x is part of Windows 8 to 11. .NET 6 and later would mean an install or a 60 to 150 MB file. Windows 7 does not have it by default. |
| `Microsoft.NETFramework.ReferenceAssemblies` | Lets `dotnet build` make `net45` programs anywhere. |
| `Prefer32Bit=false` | Otherwise a 32-bit process gets a redirected `System32`, registry and `Program Files`. |
| `EnableDefaultItems=false` with `Compile Include="*.cs"` | Tests and tools beside `src` do not slip into the program. |
| Ship only the `.exe` | The `.exe.config` beside it is not needed on Windows 8 and later. |

No other libraries. JSON: `JavaScriptSerializer` (System.Web.Extensions). ZIP: System.IO.Compression. WMI: System.Management. Secrets for this Windows user: `ProtectedData` (System.Security).

## Manifest

- `requireAdministrator` only when the program must change Windows (firewall, fonts, programs) or read other users' folders. It adds the "yes/no" question at every start, and drag and drop from Explorer stops working.
- The `supportedOS` ids make Windows report its true version. Windows 11 still calls itself 10: treat **build 22000 or higher** as 11, and read `CurrentBuildNumber` from `HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion`. The registry's `ProductName` says "Windows 10" on 11.
- `dpiAware` keeps the window sharp; every measure must then go through `ArabicUi.S()`.

## Habits that saved work

- One program for both roles or modes, chosen by itself or on the first screen, instead of two exe files the owner can mix up.
- A second start brings up the first window or says so: `new Mutex(true, "Global\\NAME", out first)`.
- A command-line mode that does the work without a window and returns an exit code (`--copy` in the starter). Every automatic test depends on it. Wait for it with `Start-Process -Wait -PassThru`: a window program returns to the shell at once.
- Work runs on its own thread. The window only reads numbers from a timer (200 ms), so nothing freezes and there is no cross-thread error.
- One log file in the program's own data folder, with every error number. It explains failures that happen where nobody can watch.
- Catch everything at the top (`AppDomain.UnhandledException`, `Application.ThreadException`), write it to the log and show one human sentence.
- Keep the PC awake during long work: `SetThreadExecutionState(0x80000001)` repeated from the working thread. It ends with the program and changes no setting.
- The owner's settings go in a file replaced as a whole: write `name.new`, flush, then `MoveFileEx` with replace (1) and write-through (8). A power cut leaves either the old or the new one.
