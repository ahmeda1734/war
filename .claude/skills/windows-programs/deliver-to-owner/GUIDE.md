# Handing the program to a person who is not technical

## What they get

One ZIP with exactly two files: the exe (Latin file name, it survives every phone and ZIP program) and one help page in their language, with the pictures inside the HTML as `data:` so it stays one file.

The owner may follow the work on a phone, where HTML files do not open. The steps they need before they sit at the PC therefore also go into the chat message, short.

## Which exe

The one that passed the tests, not a new build. Take it from the build job of the successful run (printed into the log, see `../test-on-real-windows/GUIDE.md`) and compare its SHA-256 with the one the build wrote.

## The way to the owner

- Send the ZIP as a file in the chat **and** put it into the repository as `PROGRAM/download/NAME.zip`. The link that downloads at once: `https://github.com/OWNER/REPO/raw/BRANCH/PROGRAM/download/NAME.zip` (public repositories). Creating a GitHub release is not allowed in cloud sessions (403).
- Check the link like a stranger: `curl -sL LINK | sha256sum` without signing in must give the hash of the local ZIP.
- Send the ZIP, never the bare exe: mail services refuse it and chat programs warn about it.

## Steps to write for the owner

1. Download the ZIP on the PC. Right click → Properties → tick **Unblock** (إلغاء الحظر) → OK. This takes away the mark that causes most warnings.
2. Right click → **Extract All** (استخراج الكل). A program started from inside the ZIP loses its files.
3. Double click. If the blue screen "Windows protected your PC" comes: **More info** (مزيد من المعلومات) → **Run anyway** (تشغيل على أي حال). Reason: the program is new and has no paid signature.
4. "Do you want to allow this app…" → **Yes** (نعم), and why it needs it.

Say the reason for each warning in one sentence. An unexplained warning looks like a virus.

- **Smart App Control** (new Windows 11 installs) blocks unsigned programs with no "run anyway", and there is no exception for one program. The only way is to switch it off in Windows Security → App & browser control. Tell the owner beforehand and let them decide.
- Signing costs about 10 dollars a month (Azure Artifact Signing) and is open to private persons in few countries only. Name it only when it is asked for: the owner decides about every payment.

## The message at delivery

- What it does, in two or three lines, and the first step.
- An honest list of what was **not** tried on real equipment.
- What stays unchanged on their PC, and what to check by eye before they delete anything old.
- No file paths, no commands, no English terms without a translation.
