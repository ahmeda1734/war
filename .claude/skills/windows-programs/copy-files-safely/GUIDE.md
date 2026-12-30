# Copying files without losing one

`SafeCopy.cs` copies one file with all rules below: `SafeCopy.Copy(from, to, tmp, out placed)`. It gives 0, a Windows error number, `Changed` or `BadDisk`. `../test-on-real-windows/example-window-test.ps1` tries it with sizes around the block limit, long paths, `NUL.txt`, names ending in a dot, read-only files and names already taken.

## The order that survives a power cut

1. Write to a temporary name in a folder of our own **on the same drive** as the result.
2. `FlushFileBuffers`. Without it a "finished" file can be empty after a power cut.
3. Read it back with `FILE_FLAG_NO_BUFFERING` (from the disk, not from memory; needs page-aligned memory from `VirtualAlloc`) and compare SHA-256.
4. Set dates and attributes on the temporary file.
5. `MoveFileEx` with write-through (8) and **without** replace (1). Error 183 or 80 = the name is taken: same content counts as done, other content stays and ours goes beside it with another name.
6. Only now write "done" in the journal.

The last step decides everything: a journal line written earlier promises a file that may not exist.

## Continuing after a stop

- Journal: a text file that is only added to, one line per finished file, each with a check sum (CRC). When loading, ignore a torn last line and start the next one on a new line. A thread of its own writes all waiting lines at once and flushes once (`FileStream.Flush(true)`), which keeps thousands of small files fast. Count a file as done only after its line is flushed.
- Large files (32 MB and more): copy in 1 MB blocks, and keep a small map file beside the part file with the hash of every block. Every 32 blocks: flush the part, then the map. When continuing, check the last 32 blocks again before trusting them.
- Accept a saved part only if size and date of the source are still the same.
- On start, leftovers in our own temporary folder may be read-only, because attributes are set before the rename: on error 5 clear the attributes and try again.
- Progress = finished + saved + in flight. Leave out one and the bar jumps back at every pause.

## Reading the source

- Never open it for writing, never set its archive bit or dates.
- Share mode 7 (read, write, delete), so programs of the owner are not disturbed. Compare size and date before and after: changed means copy again, at most three times.
- Always the `\\?\` form with the wide functions (`CreateFileW`, `FindFirstFileExW`). `System.IO` in net45 fails beyond 260 letters and quietly trims names that end with a dot or a space.
- Folders of other users: enable `SeBackupPrivilege` and open with `FILE_FLAG_BACKUP_SEMANTICS`. Needs administrator.
- Dates: use `GetFileInformationByHandle` and `SetFileTime` with raw numbers, no conversion to local time.
- Folder dates are set at the very end, inner folders first: every file placed in a folder changes its date.

## Error numbers worth handling

| Number | Meaning | Do |
|---|---|---|
| 5 | No permission | Backup privilege; else report |
| 32, 33 | Open in another program | Try again at the end; else report which program kinds to close |
| 23, 1117 | Disk cannot read it | Three tries, then report; never fill with zeros silently |
| 39, 112 | Disk full | Pause and say how much is needed; not one failure per file |
| 183, 80 | Name taken | Beside it, never over it |
| 225, 226 | Antivirus | Report as "taken by the antivirus" |
| 362, 389, 395, 404 | OneDrive file that is not on this PC | See `../find-personal-files/GUIDE.md` |
| 6000 to 6004 | Encrypted by the old Windows | Opens only there: report |

Check the free space before starting (with a reserve of a few GB). Every file not copied is named in the report with a reason; "0 errors" may only be written when the count of finished files equals the count of chosen ones.

## Common mistakes

- `File.Copy(from, to, true)`: replaces, shows a half file under the real name, loses the creation date.
- `robocopy /MOVE` or `/MIR`, or any clean-up on the source.
- Comparing only sizes. A power cut leaves files with the right size full of zeros.
- Two writers on one hard disk (HDD): slower than one.
