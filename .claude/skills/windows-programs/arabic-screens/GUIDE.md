# Arabic windows that look right

`ArabicScreens.cs` holds everything below, ready to use: `ArabicUi` (sizes, labels, buttons, rows, message box, paths) and `Page` (one screen). The starter in `../build-one-exe/starter/` shows it in use.

## Rules

| Subject | Do | Otherwise |
|---|---|---|
| Direction | `RightToLeft = Yes` **and** `RightToLeftLayout = true` on the form | Title bar and columns stay left to right |
| Alignment | Under right-to-left, `TopLeft` means the right side | Texts jump to the wrong side when "corrected" to `TopRight` |
| Paths and English names | A label of their own with `RightToLeft.No`, text through `ArabicUi.Shown(path)` | `D:\صور\سفر` shows its folders in swapped order |
| English in a list or tree | Wrap it: `"\u202A" + name + "\u202C"` | Dots, brackets and versions move to the other end |
| Message box | `MessageBoxOptions.RightAlign \| RtlReading` | Text stands left, the full stop in front |
| `&` in names | `UseMnemonic = false` | "A&B" shows as "AB" with a line below |
| Sharp displays | `AutoScaleMode.None`, `dpiAware` in the manifest, every measure through `S()`, fonts in points without `S()` | Blurred window, or cut texts at 125 and 150 % |
| Window size | Never larger than `Screen.WorkingArea` | At 150 % on 1080p the bottom buttons are off the screen |
| Progress bar | Draw it yourself, filled from the right | The standard bar fills from the left unless `RightToLeftLayout` is set too |

`Shown()` adds hidden marks. Use it for the screen only, never to open a file, and never write it into a list that a program reads.

## A scroll bar that hides the last buttons

`TableLayoutPanel` with `AutoScroll` and one `Percent` row keeps its scroll bar after the space is enough again, so the bottom buttons stay below the edge (seen at 150 %). `Page.Unstick()` solves it. Two conditions, both needed:

1. Call it when the page is shown **and** from the window's timer.
2. The empty filler panel has `Dock = Fill`. Undocked, its `Height` stays 1 and the check never sees that there is spare room.

## Words

- Write the way the owner speaks (their dialect), one instruction per line, buttons named by what they do: «انسخ», «كمّل», «سد البرنامج».
- Arabic counting has four forms: خط واحد, خطين, ٣ إلى ١٠ خطوط, ١١ وأكثر خط. Use one helper `Plural(n, one, two, few, many)` for every number with a noun.
- An error says what happened, whether the data is safe, and the next step. The error number goes at the end.
- The main action is the first button (rightmost). A dangerous choice is never the one that Enter presses.

## Arabic in files

| File | Encoding |
|---|---|
| `.ps1` for Windows PowerShell 5.1, `.csv` for Excel, `.txt` for old Notepad | UTF-8 **with BOM** |
| `.html` | UTF-8 with `<meta charset=utf-8>`, `<html lang=ar dir=rtl>` |
| `.cs` | UTF-8 |
| Console output read by another program | `Console.OutputEncoding = Encoding.UTF8` in try/catch: a window program has no console |

Paths in HTML: `dir=ltr` on the cell and each part in its own `<bdi>`: `<bdi>D:</bdi>\<bdi>صور</bdi>\<bdi>سفر</bdi>`. Always HTML-encode file names.

## Before calling a screen finished

Look at a picture of **every** screen by eye, at 100 % and at 150 %, with a long path, a very long file name, zero items and a large number: `../test-on-real-windows/GUIDE.md`.
