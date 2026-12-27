# Every id in our list of programs must exist in winget, and a small one must really install the way the program does it.
param([string]$Tests = "$PSScriptRoot\..\out\Tests.exe")
[Console]::OutputEncoding = [Text.Encoding]::UTF8
winget --version; winget source update --name winget --disable-interactivity | Out-Null
$ids = & $Tests ids | Sort-Object -Unique
"$($ids.Count) ids"
$missing = $ids | ForEach-Object -ThrottleLimit 6 -Parallel {
    foreach ($try in 1..3) { $out = winget show --id $_ --exact --source winget --accept-source-agreements --disable-interactivity 2>&1; $code = $LASTEXITCODE; if ($code -eq 0 -or $code -eq -1978335212) { break }; Start-Sleep 2 }
    if ($code -ne 0) { "{0} ({1:X8})" -f $_, $code }
}
if ($missing) { "FAIL  not in winget:"; $missing } else { 'ok    every id exists' }
& $Tests install voidtools.Everything; $r = $LASTEXITCODE
$there = Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*', 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*', 'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*' -ErrorAction SilentlyContinue | Where-Object DisplayName -like 'Everything*'
if ($r -eq 0 -and $there) { "ok    installed: $($there.DisplayName)" } else { "FAIL  install said $r, found: $($there.DisplayName)" }
exit $(if ($missing -or $r -or -not $there) { 1 } else { 0 })
