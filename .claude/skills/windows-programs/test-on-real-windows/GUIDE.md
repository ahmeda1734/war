# Trying the program on real Windows, from a cloud session

A Linux session cannot run the program (no Wine). GitHub gives real Windows machines, free for public repositories. "It compiles" says nothing about windows, dates or locks.

## Files here

| File | What it does |
|---|---|
| `workflow.yml` | Builds once, then runs the window test. Copy to `.github/workflows/PROGRAM.yml` |
| `window-helpers.ps1` | Reads texts, presses buttons with the real mouse, takes pictures, answers message boxes, makes the display sharp |
| `example-window-test.ps1` | Complete example: tests the starter program without and with its window. Copy to `PROGRAM/tests/window.ps1` beside the helpers and change the middle |
| `files_from_log.py` | Takes the pictures back out of the job's log |

## Steps

1. Copy the files, commit on the program's own branch, push. The run starts by itself.
2. Follow it, with waits of at most a minute per command:
   ```bash
   gh run list --repo OWNER/REPO --branch BRANCH --limit 1 --json databaseId,headSha,status,conclusion   # right after a push it can still show the older run: compare headSha
   gh run view RUN --repo OWNER/REPO --json jobs --jq '.jobs[]|"\(.databaseId) \(.name) \(.conclusion)"'
   gh api repos/OWNER/REPO/actions/jobs/JOB/logs > job.log
   python3 -I files_from_log.py job.log shots | grep -aE "ok |FAIL|\["
   ```
   Artifacts and `gh run download` come from a host that cloud sessions may not reach. That is why `Finish-Test` prints the pictures into the log as text.
3. **Open every picture and look at it.** Tests find a missing text; only the eye finds swapped folders, a cut word or an ugly gap.
4. A failure: find out first whether the program or the test is wrong, with a small separate check. `checkout` failing with "invalid path" means the repository holds a file name that Windows forbids (`nul.ps1`, `con.txt`, `aux.*`, or `: ? * " < > |` in a name): rename it.

## The machines

| Label | Is | Notes |
|---|---|---|
| `windows-2025` | Build 26100, same base as Windows 11 24H2 | Administrator, real desktop, 1024×768, winget, Defender |
| `windows-2022` | Build 20348, close to Windows 10 | No winget |

Not available: Windows 8 and 10 home editions, two connected PCs, Wi-Fi, sleep, the blue SmartScreen screen. Name these as not tried.

Actions limits: 20 jobs side by side, 6 hours per job, one log line per 16,000 letters is fine. Use a matrix with one part per job and `fail-fast: false`. `[skip ci]` in the commit message skips a run.

## What a copying or saving program must pass

| Part | How |
|---|---|
| Odd names | Arabic, emoji, `NUL.txt`, ending in a dot or space, 300+ letters; sizes 0, 1, block −1, block, block +1; dates 1981 and 2050; hidden, read-only |
| Killed | `Stop-Process -Force` at random moments, start again, until done |
| Power cut | A virtual disk made with `diskpart` (`create vdisk file=… maximum=6000 type=expandable`, `attach vdisk`), detached while the program writes, attached again, go on |
| Line cut or silent | A small relay program between both sides that breaks or freezes after N bytes |
| Trouble | A file locked by another process, one that grows, one with a taken name, a folder closed with `icacls` |
| Antivirus | The harmless EICAR text, written in two parts in the test's source so the test itself is not caught. The machines exclude C: and D: from Defender: remove these with `Remove-MpPreference` first |
| Large | One file above 4 GB |
| Source untouched | List of names, sizes, dates and attributes before and after must be the same |

Compare with Windows' own tools or .NET, never with the program's own code: the same mistake would hide on both sides. That a finished file is not copied again shows in its file number: `fsutil file queryFileID` stays the same.

Both roles on one machine: `subst X: C:\folder` gives the old PC its own drive.

## Window tests: what surprises

- `shell: powershell`, not `pwsh`. The `.ps1` needs a BOM for Arabic.
- Windows Forms controls appear in UI Automation as `Pane` with their text as the name, and their `Invoke` is not there. So: find the place, move the real mouse, click. Entries of a tree are not visible at all: click by position or use the keyboard.
- A message box is a child of the main window with class `#32770`.
- Bring the window to the front before every click (`Front`), else a console window takes it.
- Test on a sharp display too (`Sharp-Display`, before the program starts). Errors in layout show up there first.
- PowerShell's file commands do not reach names such as `NUL.txt`; use `[IO.File]` with `\\?\`.
- `Start-Process -Wait` for a window program, else the exit code is lost.
