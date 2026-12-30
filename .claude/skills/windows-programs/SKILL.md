---
name: windows-programs
description: Use when making, changing, testing or delivering a Windows desktop program or tool (.exe, WinForms, C#, PowerShell), above all one with an Arabic interface - also for copying or backing up files on a PC, connecting two PCs over the home network, installing programs with winget, Defender scans, fonts, SmartScreen warnings, or testing on Windows from a Linux cloud session. برنامج ويندوز، برنامج للحاسبة، ملف exe.
---

# Windows programs

One folder per subject. Read this table, open only the `GUIDE.md` of the folders the task needs, and leave the rest closed.

| Folder | Open it when the task is about | Ready files |
|---|---|---|
| [build-one-exe](build-one-exe/GUIDE.md) | Starting a new program: one exe, no install, Windows 8 to 11, built on Linux. **Start here for anything new** | `starter/`: complete small program |
| [arabic-screens](arabic-screens/GUIDE.md) | Any Arabic window, message, path or number on the screen; blurred, cut or swapped text; hidden buttons | `ArabicScreens.cs` |
| [copy-files-safely](copy-files-safely/GUIDE.md) | Copying, moving, backing up or saving files; power cuts; continuing; long paths; error numbers | `SafeCopy.cs` |
| [find-personal-files](find-personal-files/GUIDE.md) | Deciding which files on a PC are the person's own; OneDrive, links, system folders; what people forget | – |
| [connect-two-pcs](connect-two-pcs/GUIDE.md) | Two PCs that talk over the home network; firewall; pairing; cables | – |
| [winget-defender-fonts](winget-defender-fonts/GUIDE.md) | Installing programs, listing installed ones, virus scan, adding fonts, running Windows' own tools | – |
| [test-on-real-windows](test-on-real-windows/GUIDE.md) | Running and testing the program, pictures of its windows. **Always before delivery** | Workflow, window helpers, example test, log reader |
| [deliver-to-owner](deliver-to-owner/GUIDE.md) | ZIP, download link, warnings on first start, what to tell a person who is not technical. **Always at the end** | – |

## Order of work for a new program

`build-one-exe` → the subject folders → `test-on-real-windows` → `deliver-to-owner`.

## Holds for every program

- On somebody's PC: only add and read. Deleting, moving or changing their files needs their clear request.
- Nothing fails silently: every file or step that did not work is named with a reason in the owner's language.
- Paid tools or services: say what and why, and let the owner decide.
- Each program lives in its own folder and branch of the repository; other projects there stay untouched.

## Full example

Branch `naql-malafati`, folder `naql-malafati/`: an Arabic program that copies everything from an old PC to a new one, with all tests. Read single files without switching the branch:

```bash
git fetch -q origin naql-malafati && git ls-tree -r --name-only origin/naql-malafati naql-malafati | head -60
git show origin/naql-malafati:naql-malafati/src/Native.cs
```

## Adding what was learned

A new subject gets its own folder with a name that says what it is about, a `GUIDE.md`, and one line in the table above. Write down only what was tried and worked, or failed for a known reason.
