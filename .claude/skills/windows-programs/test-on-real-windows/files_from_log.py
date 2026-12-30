"""Takes files (pictures, the exe) out of a GitHub job log that Print-Files wrote.

    gh run view RUN --repo OWNER/REPO --json jobs --jq '.jobs[]|"\\(.databaseId) \\(.name) \\(.conclusion)"'
    gh api repos/OWNER/REPO/actions/jobs/JOB/logs > job.log
    python3 -I files_from_log.py job.log OUTDIR        (without OUTDIR: only the readable lines)
"""
import base64, os, re, sys

name, parts = None, []
for line in open(sys.argv[1], encoding="utf-8-sig", errors="replace"):
    line = re.sub(r"^\ufeff?[\dT:.-]+Z ", "", line.rstrip("\r\n"))
    if line.startswith("@@file "):
        name, parts = os.path.basename(line[7:].replace("\\", "/").strip()), []
    elif line.startswith("@@end") and name:
        data = base64.b64decode("".join(parts))
        if len(sys.argv) > 2:
            os.makedirs(sys.argv[2], exist_ok=True)
            with open(os.path.join(sys.argv[2], name), "wb") as f:
                f.write(data)
        print(f"[{name}, {len(data)} bytes]")
        name = None
    elif name:
        parts.append(line.strip())
    else:
        print(re.sub(r"\x1b\[[0-9;]*m", "", line))
