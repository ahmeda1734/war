# Uses the real windows as the owner would: presses the buttons, reads the texts, takes pictures of every screen.
param([string]$Exe = "$PSScriptRoot\..\out\NaqlMalafati.exe", [string]$Tests = "$PSScriptRoot\..\out\Tests.exe", [string]$Shots = "$PSScriptRoot\..\shots")
$ErrorActionPreference = 'Stop'; [Console]::OutputEncoding = [Text.Encoding]::UTF8
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Drawing, System.Windows.Forms
Add-Type 'using System; using System.Runtime.InteropServices; public static class Win { [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h); [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int t, uint f); [DllImport("user32.dll")] public static extern bool SystemParametersInfo(uint a, int b, IntPtr c, uint d); [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr c); [DllImport("user32.dll")] public static extern int GetSystemMetrics(int i); [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int n); [DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, int f, int e); [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y); [DllImport("user32.dll")] public static extern void mouse_event(int f, int x, int y, int d, int e); }'
[void][Win]::SetProcessDpiAwarenessContext([IntPtr]-4)   # so that places on the screen are true on a sharp display too
$Ui = [Windows.Automation.AutomationElement]; $Inside = [Windows.Automation.TreeScope]::Descendants; $script:bad = 0; $script:n = 0
[void](mkdir $Shots -Force)
function Say($t) { Write-Host ("{0:HH:mm:ss} {1}" -f (Get-Date), $t) }
function Is($ok, $what) { if ($ok) { Say "ok    $what" } else { $script:bad++; Say "FAIL  $what" } }
function Top($p) { foreach ($i in 1..100) { $p.Refresh(); if ($p.HasExited) { throw "program ended with $($p.ExitCode)" }; if ($p.MainWindowHandle -ne 0) { return $Ui::FromHandle($p.MainWindowHandle) }; Start-Sleep -Milliseconds 100 }; throw 'no window' }
function All($p) { (Top $p).FindAll($Inside, [Windows.Automation.Condition]::TrueCondition) }
function Texts($p) { (All $p | ForEach-Object { $_.Current.Name } | Where-Object { $_ }) -join "`n" }
function Wait-Text($p, $re, $sec = 40) { $end = (Get-Date).AddSeconds($sec); do { $t = Texts $p; if ($t -match $re) { return $t }; Start-Sleep -Milliseconds 150 } while ((Get-Date) -lt $end); Shot 'missing' $p; throw "never saw '$re'. On screen:`n$t" }
# On top of everything for a moment: works even when Windows does not let us give the focus away.
function Front($p) {
    [Win]::keybd_event(0x12, 0, 0, 0); [void][Win]::ShowWindow($p.MainWindowHandle, 9); [void][Win]::SetForegroundWindow($p.MainWindowHandle); [Win]::keybd_event(0x12, 0, 2, 0)
    foreach ($z in -1, -2) { [void][Win]::SetWindowPos($p.MainWindowHandle, [IntPtr]$z, 0, 0, 0, 0, 3) }; Start-Sleep -Milliseconds 350
}
function Percent($p) { [double][regex]::Match((Texts $p), 'خلص \W*([\d.]+)%').Groups[1].Value }
function Shot($name, $p) {
    [void](Top $p); Front $p; $r = (Top $p).Current.BoundingRectangle; $sw = [Win]::GetSystemMetrics(0); $sh = [Win]::GetSystemMetrics(1)
    $x = [Math]::Max(0, [int]$r.X); $y = [Math]::Max(0, [int]$r.Y); $w = [Math]::Min([int]$r.Width, $sw - $x); $h = [Math]::Min([int]$r.Height, $sh - $y)
    $b = [Drawing.Bitmap]::new($w, $h); $g = [Drawing.Graphics]::FromImage($b); $g.CopyFromScreen($x, $y, 0, 0, $b.Size); $g.Dispose()
    $script:n++; $b.Save(("{0}\{1:00}-{2}.png" -f $Shots, $script:n, $name)); $b.Dispose(); Say "      picture: $name"
}
function Click($e) { $r = $e.Current.BoundingRectangle; [void][Win]::SetCursorPos([int]($r.X + $r.Width / 2), [int]($r.Y + $r.Height / 2)); Start-Sleep -Milliseconds 60; [Win]::mouse_event(2, 0, 0, 0, 0); [Win]::mouse_event(4, 0, 0, 0, 0); Start-Sleep -Milliseconds 120 }
# A message box is a window of its own that belongs to ours: read it, take its picture and press its button.
function Box($p, $picture) {
    foreach ($i in 1..60) {
        $w = @(All $p) + @($Ui::RootElement.FindAll([Windows.Automation.TreeScope]::Children, [Windows.Automation.PropertyCondition]::new($Ui::ProcessIdProperty, $p.Id))) | Where-Object { $_.Current.ClassName -eq '#32770' } | Select-Object -First 1
        if ($w) { Start-Sleep -Milliseconds 300; $in = $w.FindAll($Inside, [Windows.Automation.Condition]::TrueCondition); $t = ($in | ForEach-Object { $_.Current.Name }) -join ' / '; Shot $picture $p; Click ($in | Where-Object { $_.Current.ClassName -eq 'Button' } | Select-Object -First 1); Start-Sleep -Milliseconds 300; return $t }
        Start-Sleep -Milliseconds 200
    }
    Shot 'missing' $p; throw 'no message box came'
}
function Press($p, $name) {
    $b = $null; foreach ($i in 1..25) { $b = All $p | Where-Object { $_.Current.Name -eq $name -and $_.Current.IsEnabled -and -not $_.Current.IsOffscreen } | Select-Object -First 1; if ($b) { break }; Start-Sleep -Milliseconds 200 }
    if (-not $b) { throw "no button '$name'. On screen:`n$(Texts $p)" }
    Front $p; Click $b; Say "      pressed: $name"
}
$work = 'D:\w'; if (Test-Path $work) { cmd /c "rd /s /q \\?\$work" }; $src = "$work\src"; [void](mkdir $src); subst X: $src
$rnd = [Random]::new(3)
function Put($rel, $size) { $p = "$src\$rel"; [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($p)); $b = [byte[]]::new($size); $rnd.NextBytes($b); [IO.File]::WriteAllBytes($p, $b); [IO.File]::SetLastWriteTime($p, [datetime]::new(2012 + $rnd.Next(12), 1 + $rnd.Next(12), 1 + $rnd.Next(28))) }
1..46 | ForEach-Object { Put "Users\Ali\Pictures\رحلة أربيل 2019\صورة $_.jpg" ($rnd.Next(900000, 3000000)) }; 1..60 | ForEach-Object { Put "Users\Ali\Pictures\العيد\IMG_$_.jpg" ($rnd.Next(500000, 2000000)) }
1..14 | ForEach-Object { Put "Users\Ali\Documents\عقود\عقد $_.pdf" ($rnd.Next(200000, 900000)) }; 1..9 | ForEach-Object { Put "Users\Ali\Documents\شغل\جدول $_.xlsx" 60000 }; Put 'Users\Ali\Documents\شغل\تصميم.psd' 9000000; Put 'Users\Ali\Documents\شغل\خريطة البيت.dwg' 3000000
1..6 | ForEach-Object { Put "Users\Ali\Downloads\setup$_.exe" 5000000 }; 1..20 | ForEach-Object { Put "Users\Ali\Music\أغنية $_.mp3" 4000000 }; Put 'Users\Ali\Desktop\ملاحظات.txt' 900; Put 'Windows\System32\a.dll' 100; Put 'Windows\Fonts\Broken Test.ttf' 1000; Copy-Item "$PSScriptRoot\NaqlTest.ttf" "$src\Windows\Fonts"
Put 'Program Files\Accounting\data.mdb' 4000000; Put 'Users\Ali\AppData\Roaming\x\backup.pst' 6000000; [void](mkdir "$src\أفلام العائلة"); 1..5 | ForEach-Object { & $Tests big "$src\أفلام العائلة\عرس $_.mp4" 1500000000 }
[IO.File]::WriteAllText((New-Item -Force "$src\Users\Ali\AppData\Local\Google\Chrome\User Data\Default\Bookmarks").FullName, '{"roots":{"bookmark_bar":{"type":"folder","name":"x","children":[{"type":"url","name":"a","url":"https://example.com"}]}}}')
$old = $new = $null
function Start-Old { Start-Process $Exe -PassThru -ArgumentList "--role old --drives X --state $work\so --port 46871" }
function Start-New { Start-Process $Exe -PassThru -ArgumentList "--role new --state $work\sn --port 46871" }
try {
    $new = Start-New; [void](Wait-Text $new 'ندور على الحاسبة'); Shot 'new-search' $new
    $old = Start-Old; [void](Wait-Text $old 'ننتظر الحاسبة الجديدة'); Shot 'old-wait' $old
    $a = Wait-Text $old '(\d{3} \d{3})'; [void]($a -match '(\d{3} \d{3})'); $x = $Matches[1]; $b = Wait-Text $new '(\d{3} \d{3})'; [void]($b -match '(\d{3} \d{3})'); Is ($x -eq $Matches[1]) "both screens show the same number: $x"
    Shot 'old-ask' $old; Shot 'new-number' $new; Press $old 'موافق، نفس الرقم'
    $t = Wait-Text $new 'شنو ننقل'; Shot 'new-choose' $new
    $all = [regex]::Match($t, '(?m)^([\d,]+) ملف[^\n]*(گيگا|ميگا)\s*$').Value
    # Space takes the tick off the chosen folder, a second time puts it back.
    # What is inside a tree cannot be read from outside, so it is used by keyboard: the last folder is the one with the films.
    $tree = All $new | Where-Object { $_.Current.ClassName -match 'SysTreeView32' } | Select-Object -First 1; $r = $tree.Current.BoundingRectangle
    Front $new; [void][Win]::SetCursorPos([int]($r.Right - 90), [int]($r.Y + 14)); [Win]::mouse_event(2, 0, 0, 0, 0); [Win]::mouse_event(4, 0, 0, 0, 0); Start-Sleep -Milliseconds 200
    [Windows.Forms.SendKeys]::SendWait('{END}'); [Windows.Forms.SendKeys]::SendWait(' '); Start-Sleep -Milliseconds 500; $less = [regex]::Match((Texts $new), '(?m)^([\d,]+) ملف[^\n]*(گيگا|ميگا)\s*$').Value
    Is ($less -and $less -ne $all) "taking the tick off changes the total: $all -> $less"; Shot 'new-choose-less' $new
    [void][Win]::SetCursorPos([int]($r.X + 60), [int]($r.Bottom - 20)); [Win]::mouse_event(2, 0, 0, 0, 0); [Win]::mouse_event(4, 0, 0, 0, 0); Start-Sleep -Milliseconds 200; [Windows.Forms.SendKeys]::SendWait(' '); Start-Sleep -Milliseconds 500
    $back = [regex]::Match((Texts $new), '(?m)^([\d,]+) ملف[^\n]*(گيگا|ميگا)\s*$').Value; Is ($back -eq $all) "and back on again: $back"
    Press $new 'جرب فولدر صغير أول'; [void](Wait-Text $new 'التجربة نجحت'); Shot 'new-trial' $new
    Press $new 'تمام، انقل الباقي'; [void](Wait-Text $new 'دننقل ملفاتك من'); Start-Sleep 6; foreach ($i in 1..60) { if ((Percent $new) -gt 6) { break }; Start-Sleep -Milliseconds 500 }; Shot 'new-copy' $new; Shot 'old-busy' $old
    $before = Percent $new; Press $new 'إيقاف مؤقت'; [void](Wait-Text $new 'موگف مؤقتاً'); Start-Sleep 1; $at = Percent $new; Is ($before -gt 5 -and $at -ge $before) "a pause keeps the progress: $before% -> $at%"; Shot 'new-paused' $new; Press $new 'كمّل'; [void](Wait-Text $new 'دننقل ملفاتك من')
    $old.Kill(); $old.WaitForExit(); [void](Wait-Text $new 'مو ظاهرة بالشبكة'); $lost = Percent $new; Is ($lost -ge $at) "a lost line keeps the progress: $at% -> $lost%"; Shot 'new-waiting' $new
    $old = Start-Old; [void](Wait-Text $new 'دننقل ملفاتك من'); Say 'ok    it went on alone after the old PC came back, without asking again'
    [void](Wait-Text $new 'خلص النقل' 240); Start-Sleep -Milliseconds 300; Shot 'new-done' $new; $t = Texts $new; Is ($t -match 'وصلت، وكل ملف انفحص') 'the end screen says everything came'
    [void](Wait-Text $old 'مو متصلة هسه'); Shot 'old-after' $old
}
catch { $script:bad++; Say "FAIL  $_`n$($_.ScriptStackTrace)" }
try {
    if ($new -and -not $new.HasExited) { Press $new 'برامج القديمة'; [void](Wait-Text $new 'نصّب اللي عليها صح'); Shot 'new-programs' $new; Press $new 'رجوع'; [void](Wait-Text $new 'خلص النقل')
        Press $new 'نصّب الخطوط (2)'; $t = Box $new 'new-fonts'; Is ($t -match 'انضاف خط واحد' -and $t -match 'Broken Test.ttf') "fonts: $($t -replace '\s+', ' ')"
        $f = powershell -NoProfile -Command "Add-Type -AssemblyName System.Drawing; ([Drawing.Text.InstalledFontCollection]::new().Families | Where-Object { `$_.Name -eq 'Naql Test' }).Name"; Is ($f -eq 'Naql Test') 'programs see the new font'
    }
    $r = Get-ChildItem 'C:\FromOld\_تقرير النقل\*.html' | Select-Object -Last 1; Copy-Item $r $Shots\report.html
    $edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"; Start-Process $edge -Wait -ArgumentList '--headless', '--disable-gpu', "--screenshot=$Shots\report.png", '--window-size=1000,1500', "file:///$($Shots -replace '\\','/')/report.html"
    Is (Test-Path ([Environment]::GetFolderPath('DesktopDirectory') + '\نقل ملفاتي.lnk')) 'an icon is on the desktop'
    [void]$new.CloseMainWindow(); Is ($new.WaitForExit(15000)) 'the new window closes'; [void]$old.CloseMainWindow(); Is ($old.WaitForExit(15000)) 'the old window closes'
    Is (-not (Get-NetFirewallRule -DisplayName 'Naql Malafati' -ErrorAction SilentlyContinue)) 'the firewall opening is gone after closing'
    # The same screens on a sharp display where Windows makes everything half as big again.
    [void](Set-DisplayResolution -Width 1920 -Height 1080 -Force); Start-Sleep 2; [void][Win]::SystemParametersInfo(0x9F, 2, [IntPtr]::Zero, 1); Start-Sleep 3
    $old = Start-Old; $new = Start-New; [void](Wait-Text $new 'خلص النقل'); Say 'ok    opened again after the end it shows the end'; Shot 'sharp-done' $new; Shot 'sharp-old' $old
    Press $new 'غيّر الاختيار'; [void](Wait-Text $new 'شنو ننقل'); Shot 'sharp-choose' $new
}
catch { $script:bad++; Say "FAIL  $_`n$($_.ScriptStackTrace)" }
finally { foreach ($p in $old, $new) { if ($p -and -not $p.HasExited) { $p.Kill() } }; foreach ($l in 'sn\new', 'so\old') { if (Test-Path "$work\$l.log") { Copy-Item "$work\$l.log" $Shots } } }
# The pictures also go to the log, for places that cannot fetch them otherwise.
foreach ($f in Get-ChildItem $Shots\*.png, $Shots\*.html, $Shots\*.log) { $b = [Convert]::ToBase64String([IO.File]::ReadAllBytes($f)); Write-Host "@@file $($f.Name)"; for ($i = 0; $i -lt $b.Length; $i += 16000) { Write-Host $b.Substring($i, [Math]::Min(16000, $b.Length - $i)) }; Write-Host '@@end' }
Say "window: $(if ($script:bad) { "$($script:bad) FAILED" } else { 'all good' })"
exit $(if ($script:bad) { 1 } else { 0 })
