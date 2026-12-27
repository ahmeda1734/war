# نقل ملفاتي (Naql Malafati): design

Approved by the owner in chat on 2026-12-27 ("start working"). Owner is not technical, writes Iraqi Arabic.

## Intent
Copy everything personal from an old PC (Windows 8, 8.1 or 10, desktop) to a new one (Windows 11 Pro, desktop)
over the home network, whole, in the same folder tree, with the same names and dates. Under 1 TB. Time does not matter.

Goals, in order: (1) every photo, video, PDF and file complete and identical; (2) same tree, names, dates;
(3) extras such as programs, only if cheap.
Never: delete, move or change anything on the old PC; overwrite a different file; skip a file silently;
leave a partial file that looks finished.
Not wanted: browser passwords, licence keys, "important files first" ordering (keep natural folder order).

## Approaches
1. **One small program on both PCs (chosen).** No Windows sharing, no Windows password, reads every user's folders,
   one permission prompt per PC. Costs: our own protocol, and it must be reopened on the old PC after a power cut.
2. Windows shared folders + a copier on the new PC. Fails on blank passwords and PINs, denies other users' folders.
3. External disk by hand. Not on the network, needs buying a disk.

## What the owner sees
- The same `NaqlMalafati.exe` on both PCs. Windows 11 => "new" role, older => "old" role; can be switched.
- Both ask for administrator once. Firewall rule added on start and removed on exit. Nothing is installed.
- Old PC: waits; shows a 6 digit number to approve; then shows what is being read. Contains no write or delete code
  for user files.
- New PC: finds the old one by itself, scans, then shows every drive and folder with a tick (all ticked), counts and
  sizes by kind, free space, warnings. Buttons: small trial, start. Then progress with pause/continue.
- Reopening the program continues an unfinished job by itself.
- Not found: help panel, manual address, and "connect the two PCs with one LAN cable" (works by itself, link-local).

## Rules
- Destination `C:\FromOld\<drive letter>\...`, changeable, warning if inside OneDrive.
- Skipped: Windows, Program Files, ProgramData, AppData, recycle bin, page files, registry hives, installed-program
  folders (from the uninstall list). Inside the skipped places, files of personal kinds are still found and offered
  (mail, databases, photos, documents, iPhone backups, sticky notes). `Windows.old\Users` is treated as personal.
- Program files (exe msi msp bat cmd com scr pif vbs vbe wsf wsh hta ps1) are off unless ticked.
- Junctions and symlinks are not followed, and are listed. Cloud-only OneDrive files are listed, not downloaded.
- Same name, different content: the new copy gets another name and is listed. No replace flag is ever used.
- Extras: browser bookmarks as importable files, fonts missing on the new PC, installed-program list with winget install
  for known ones, sleep setting of both PCs, optional Defender scan, report of anything quarantined.
- Report in Arabic with every file that did not arrive and why.
- Free tools only. No passwords stored; pairing key is random and protected by Windows (DPAPI).

## How it works
- C#, .NET Framework 4.5, one exe, WinForms right-to-left. 4.5 is built into Windows 8 and later.
- Old PC listens on TCP, answers UDP discovery. New PC remembers the old PC's id and name, never its IP.
- Pairing: RSA key exchange, 6 digit number on both screens, approve on the old PC. Later connections prove the key
  with HMAC challenge-response. Data is not encrypted on the home network (same as Windows 10 sharing).
- Files travel in 1 MB blocks, each with SHA-256 made from what the old PC read. The new PC checks each block on
  arrival, writes to `_Naql\tmp`, flushes to disk, reads back without the cache, compares, sets dates, renames without
  replace, flushes, then writes a journal line. Folder dates are set last.
- Big files continue from the last verified block. Journal lines carry a checksum so a torn line is ignored.
- All file calls use wide Win32 APIs with `\\?\`, so long paths and odd names work; names travel as raw UTF-16.
- Lost connection: retry forever, rediscover, continue. Pause = close the connection.
- After the last file: scan the old PC again, copy what is new or changed, then compare names, sizes, dates.

## Builder's own calls
Block size, ports, window sizes, state file format, screen wording, program catalogue, warning table.
