# Which files on a PC belong to the person

Full working code: branch `naql-malafati`, files `naql-malafati/src/Rules.cs` (lists and decisions) and `src/Scanner.cs` (walking the disks).

```bash
git fetch -q origin naql-malafati && git show origin/naql-malafati:naql-malafati/src/Rules.cs
```

## Principle

Take everything except what is known to belong to Windows or to programs. A list of "folders to take" (Documents, Pictures) misses what people keep in `C:\شغل`, on D and in program folders.

| Place | Treatment |
|---|---|
| Any other folder on any fixed drive | Take whole |
| `Windows` (recognised by its `System32`), `Windows.old` except `Users` | Leave; only fonts that a clean Windows does not have |
| `Program Files`, `Program Files (x86)`, `ProgramData`, `AppData` | Leave, **but take personal files inside** (below) |
| `$Recycle.Bin`, `System Volume Information`, `Recovery`, `pagefile.sys`, `hiberfil.sys`, `swapfile.sys`, `ntuser.*` | Leave |
| `Users\Default`, `Users\All Users`, `Users\Public` | First two leave, `Public` take |
| Game stores and drivers (`SteamLibrary`, `NVIDIA`, `AMD`, `Intel`) | Show without a tick; they download again |
| `exe msi msp bat cmd com scr pif vbs vbe wsf wsh hta ps1 msix appx` | Only if the owner ticks |

Personal files inside program folders:

- Always: `pst mdb accdb doc docx xls xlsx ppt pptx pub psd cdr dwg mdf ldf fdb gdb one eml vcf kdbx` (accounting programs keep the shop's data in `mdb`/`mdf` under Program Files).
- From 100 KB: `pdf jpg heic tif bmp cr2 nef arw dng rtf csv`. From 1 MB: video, sound, `bak zip rar 7z png`. Below that they are icons and samples.
- `msg`: only from 10 KB and not `unins*`. Installers leave `unins000.msg`.
- Whole folders: Apple `MobileSync` (iPhone backups), Thunderbird profiles, Outlook signatures, Sticky Notes, `.minecraft\saves`, `bookmarkbackups`.
- Never below `Temp`, `*cache*`, `Crash*`, `Logs`.

## Traps while walking

- **Links**: follow nothing whose reparse tag has bit `0x20000000` (junctions, symbolic links, mount points). `C:\Documents and Settings` and `AppData\Local\Application Data` loop for ever otherwise. Other reparse files (OneDrive, deduplicated, compressed) are normal files.
- **OneDrive files not on this PC**: attributes `RECALL_ON_DATA_ACCESS 0x400000`, `RECALL_ON_OPEN 0x40000` or `OFFLINE 0x1000`. Reading would download everything. Do not read; list them in the report with "sign in to OneDrive on the new PC". Windows hides these marks from ordinary programs until `RtlSetProcessPlaceholderCompatibilityMode(2)` is called.
- Use `FindFirstFileExW` with the `\\?\` form, basic info and large fetch. A folder that cannot be opened is reported, not skipped silently.
- Drives: fixed ones by default. USB disks only if ticked.

## What people forget

Tell the owner before they give the old PC away:

- Bookmarks: Chrome, Edge, Brave, Opera and Vivaldi keep them as JSON in a file named `Bookmarks`; turn it into one HTML that every browser imports. Firefox: newest file in `bookmarkbackups`.
- Browser passwords cannot be copied (Windows ties them to the old PC). Sign in to the browser's sync, or export them by hand on the old PC.
- Wi-Fi password, printer driver, licence keys, two-factor apps, WhatsApp Desktop chats, game saves outside `Documents`.
- Files that need a program on Windows 11 (`pub psd dwg pst heic rmvb …`): `Kinds.Needs` in `Rules.cs` lists each with a free choice, in Arabic.
