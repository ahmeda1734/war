# Uses a real window the way a person does: reads its texts, presses its buttons, takes pictures.
# Load it in Windows PowerShell ("shell: powershell"), not pwsh:   . "$PSScriptRoot\window-helpers.ps1" -Shots "$PWD\shots"
# This file must stay UTF-8 with BOM, else Windows PowerShell reads Arabic texts wrong.
param([string]$Shots = "$PWD\shots")
$ErrorActionPreference = 'Stop'; [Console]::OutputEncoding = [Text.Encoding]::UTF8
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Drawing, System.Windows.Forms
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class Win {
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int n);
    [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int t, uint f);
    [DllImport("user32.dll")] public static extern bool SystemParametersInfo(uint a, int b, IntPtr c, uint d);
    [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr c);
    [DllImport("user32.dll")] public static extern int GetSystemMetrics(int i);
    [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
    [DllImport("user32.dll")] public static extern void mouse_event(int f, int x, int y, int d, int e);
    [DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, int f, int e);
}
"@
[void][Win]::SetProcessDpiAwarenessContext([IntPtr]-4)   # else places and pictures are wrong on a sharp display
$Ui = [Windows.Automation.AutomationElement]; $Inside = [Windows.Automation.TreeScope]::Descendants; $Any = [Windows.Automation.Condition]::TrueCondition
$script:bad = 0; $script:pictures = 0; [void](mkdir $Shots -Force)

function Say($t) { Write-Host ("{0:HH:mm:ss} {1}" -f (Get-Date), $t) }
function Is($ok, $what) { if ($ok) { Say "ok    $what" } else { $script:bad++; Say "FAIL  $what" } }

function Top($p) {
    foreach ($i in 1..100) {
        $p.Refresh(); if ($p.HasExited) { throw "program ended with $($p.ExitCode)" }
        if ($p.MainWindowHandle -ne 0) { return $Ui::FromHandle($p.MainWindowHandle) }
        Start-Sleep -Milliseconds 100
    }
    throw 'no window'
}
function All($p) { (Top $p).FindAll($Inside, $Any) }
function Texts($p) { (All $p | ForEach-Object { $_.Current.Name } | Where-Object { $_ }) -join "`n" }

# Waits for a text (a pattern). When it never comes, it takes a picture and tells what was on the screen instead.
function Wait-Text($p, $pattern, $seconds = 40) {
    $end = (Get-Date).AddSeconds($seconds)
    do { $t = Texts $p; if ($t -match $pattern) { return $t }; Start-Sleep -Milliseconds 150 } while ((Get-Date) -lt $end)
    Shot 'missing' $p; throw "never saw '$pattern'. On screen:`n$t"
}

# Windows does not always let us give the focus away, so the window is also put on top of everything for a moment.
function Front($p) {
    $h = (Top $p).Current.NativeWindowHandle
    [Win]::keybd_event(0x12, 0, 0, 0); [void][Win]::ShowWindow($h, 9); [void][Win]::SetForegroundWindow($h); [Win]::keybd_event(0x12, 0, 2, 0)
    foreach ($z in -1, -2) { [void][Win]::SetWindowPos($h, [IntPtr]$z, 0, 0, 0, 0, 3) }
    Start-Sleep -Milliseconds 350
}

function Shot($name, $p) {
    Front $p; $r = (Top $p).Current.BoundingRectangle; $x = [Math]::Max(0, [int]$r.X); $y = [Math]::Max(0, [int]$r.Y)
    $w = [Math]::Min([int]$r.Width, [Win]::GetSystemMetrics(0) - $x); $h = [Math]::Min([int]$r.Height, [Win]::GetSystemMetrics(1) - $y)
    $b = [Drawing.Bitmap]::new($w, $h); $g = [Drawing.Graphics]::FromImage($b); $g.CopyFromScreen($x, $y, 0, 0, $b.Size); $g.Dispose()
    $script:pictures++; $b.Save(("{0}\{1:00}-{2}.png" -f $Shots, $script:pictures, $name)); $b.Dispose(); Say "      picture: $name"
}

function Click($e) {
    $r = $e.Current.BoundingRectangle; [void][Win]::SetCursorPos([int]($r.X + $r.Width / 2), [int]($r.Y + $r.Height / 2)); Start-Sleep -Milliseconds 60
    [Win]::mouse_event(2, 0, 0, 0, 0); [Win]::mouse_event(4, 0, 0, 0, 0); Start-Sleep -Milliseconds 120
}

# A real press at the button's place: it fails when the button is hidden below the edge, exactly as it would for the owner.
function Press($p, $name) {
    foreach ($i in 1..25) {
        $b = All $p | Where-Object { $_.Current.Name -eq $name -and $_.Current.IsEnabled } | Select-Object -First 1
        if ($b) { break }; Start-Sleep -Milliseconds 200
    }
    if (-not $b) { throw "no button '$name'. On screen:`n$(Texts $p)" }
    Is (Inside-Window $p $b) "'$name' can be reached"; Front $p; Click $b; Say "      pressed: $name"
}
function Inside-Window($p, $e) { $w = (Top $p).Current.BoundingRectangle; $r = $e.Current.BoundingRectangle; $r.Width -gt 0 -and $w.Contains($r) }

# Reads a message box, takes its picture and presses its first button. It is found inside the main window, not on the desktop.
function Box($p, $picture) {
    foreach ($i in 1..60) {
        $w = All $p | Where-Object { $_.Current.ClassName -eq '#32770' } | Select-Object -First 1
        if ($w) {
            Start-Sleep -Milliseconds 300; $in = $w.FindAll($Inside, $Any); $t = ($in | ForEach-Object { $_.Current.Name }) -join ' / '
            Shot $picture $p; Click ($in | Where-Object { $_.Current.ClassName -eq 'Button' } | Select-Object -First 1); Start-Sleep -Milliseconds 300; return $t
        }
        Start-Sleep -Milliseconds 200
    }
    Shot 'missing' $p; throw 'no message box came'
}

# A 1920x1080 display where Windows makes everything half as big again: what most new PCs use. Start the program after this.
function Sharp-Display { [void](Set-DisplayResolution -Width 1920 -Height 1080 -Force); Start-Sleep 2; [void][Win]::SystemParametersInfo(0x9F, 2, [IntPtr]::Zero, 1); Start-Sleep 3 }

# Writes files into the log as text, for places that cannot download artifacts. files_from_log.py takes them out again.
function Print-Files([string[]]$files) {
    foreach ($f in Get-ChildItem $files -ErrorAction SilentlyContinue) {
        $b = [Convert]::ToBase64String([IO.File]::ReadAllBytes($f.FullName)); Write-Host "@@file $($f.Name)"
        for ($i = 0; $i -lt $b.Length; $i += 16000) { Write-Host $b.Substring($i, [Math]::Min(16000, $b.Length - $i)) }; Write-Host '@@end'
    }
}
function Finish-Test { Print-Files "$Shots\*.png"; Say $(if ($script:bad) { "$($script:bad) FAILED" } else { 'all good' }); exit [int]($script:bad -gt 0) }
