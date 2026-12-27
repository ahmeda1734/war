# Real runs of the finished program on Windows: both roles on one machine, talking over the network layer.
# The comparison is done here with PowerShell's own tools, not with the program's code.
param([Parameter(Mandatory)][string]$Part, [string]$Exe = "$PSScriptRoot\..\out\NaqlMalafati.exe", [string]$Tests = "$PSScriptRoot\..\out\Tests.exe")
$ErrorActionPreference = 'Stop'
$work = if (Test-Path D:\) { 'D:\t' } else { 'C:\t' }
$src = "$work\src"; $dest = "$work\new\FromOld"; $port = 46871
$yes = [Collections.Generic.List[string]]::new(); $script:bad = 0
$rnd = [Random]::new(7)
if (Test-Path $work) { cmd /c "rd /s /q \\?\$work" }
[void](mkdir $src, "$work\new"); subst X: $src

function Say($t) { Write-Host ("{0:HH:mm:ss} {1}" -f (Get-Date), $t) }
function Is($ok, $what) { if ($ok) { Say "ok    $what" } else { $script:bad++; Say "FAIL  $what" } }
function Long($p) { "\\?\$p" }
function Put($rel, $size, [switch]$No, $when = $null, $attr = $null) {
    $p = Long "$src\$rel"; [void][IO.Directory]::CreateDirectory($p.Substring(0, $p.LastIndexOf('\')))
    if ($size -is [string]) { $b = [Text.Encoding]::UTF8.GetBytes($size) } else { $b = [byte[]]::new($size); $rnd.NextBytes($b) }
    [IO.File]::WriteAllBytes($p, $b)
    $t = if ($when) { [datetime]$when } else { [datetime]::new(2010 + $rnd.Next(15), 1 + $rnd.Next(12), 1 + $rnd.Next(28), $rnd.Next(24), $rnd.Next(60), $rnd.Next(60), $rnd.Next(1000)) }
    [IO.File]::SetCreationTimeUtc($p, $t.AddDays(3)); [IO.File]::SetLastWriteTimeUtc($p, $t)
    if ($attr) { [IO.File]::SetAttributes($p, $attr) }
    if (-not $No) { $yes.Add($rel) }
}
# Gives every folder its own old date, inner ones first, as the owner's folders have.
function Date-Folders {
    $o = [IO.EnumerationOptions]::new(); $o.RecurseSubdirectories = $true; $o.AttributesToSkip = 'ReparsePoint'
    $all = [IO.Directory]::GetDirectories((Long $src), '*', $o) | Sort-Object Length -Descending; $i = 0
    foreach ($d in $all) { $i++; $t = [datetime]::new(2008, 1, 1).AddHours($i * 7); [IO.Directory]::SetCreationTimeUtc($d, $t); [IO.Directory]::SetLastWriteTimeUtc($d, $t.AddDays(9)) }
}
function Snapshot($root) {
    $o = [IO.EnumerationOptions]::new(); $o.RecurseSubdirectories = $true; $o.AttributesToSkip = 'ReparsePoint'; $o.IgnoreInaccessible = $true
    $h = @{}; $n = (Long $root).Length + 1
    foreach ($e in [IO.DirectoryInfo]::new((Long $root)).EnumerateFileSystemInfos('*', $o)) {
        $dir = $e -is [IO.DirectoryInfo]
        $h[$e.FullName.Substring($n)] = "$(if ($dir) { 'dir' } else { $e.Length }) $($e.CreationTimeUtc.Ticks) $($e.LastWriteTimeUtc.Ticks) $([int]$e.Attributes)"
    }
    $h
}
function Sha($p) { $s = [IO.File]::Open($p, 'Open', 'Read', 'ReadWrite'); try { [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($s)) } finally { $s.Dispose() } }
function Start-Old { Start-Process $Exe -PassThru -ArgumentList ('--role old --headless --approve --drives X --state {0}\so --log {0}\old.log --port {1}' -f $work, $port) }
function Start-New($more = "--port $port") { Start-Process $Exe -PassThru -ArgumentList ('--role new --headless --no-virus --dest {0} --state {1}\sn --log {1}\new.log {2}' -f $dest, $work, $more) }
function Finish($p, $sec = 300) { if (-not $p.WaitForExit($sec * 1000)) { Say 'too slow, stopping it'; $p.Kill(); $p.WaitForExit(); return -99 }; $p.ExitCode }
# Every file that is visible outside the program's own folder must be whole, at any moment.
function Whole($what) {
    $n = 0; $wrong = 0
    if (Test-Path "$dest\X") { foreach ($f in [IO.Directory]::EnumerateFiles((Long "$dest\X"), '*', 'AllDirectories')) { $n++; $r = $f.Substring((Long "$dest\X").Length + 1); if ((Sha $f) -ne (Sha (Long "$src\$r"))) { $wrong++; Say "      not whole: $r" } } }
    Is ($wrong -eq 0) "$what ($n files there, all whole)"; $n
}
function Compare-All {
    $wrong = 0; $l = (Long $src).Length
    foreach ($r in $yes) {
        $a = [IO.FileInfo]::new((Long "$src\$r")); $b = [IO.FileInfo]::new((Long "$dest\X\$r"))
        $why = if (-not $b.Exists) { 'missing' } elseif ($a.Length -ne $b.Length) { 'size' } elseif ($a.LastWriteTimeUtc -ne $b.LastWriteTimeUtc) { 'date' } elseif ($a.CreationTimeUtc -ne $b.CreationTimeUtc) { 'created' } `
            elseif (([int]$a.Attributes -band 7) -ne ([int]$b.Attributes -band 7)) { 'attributes' } elseif ((Sha $a.FullName) -ne (Sha $b.FullName)) { 'CONTENT' }
        if ($why) { $wrong++; if ($wrong -le 15) { Say "      $why`: $r" } }
    }
    Is ($wrong -eq 0) "$($yes.Count) files: content, size, dates and attributes are the same"
    $here = @([IO.Directory]::EnumerateFiles((Long "$dest\X"), '*', 'AllDirectories')).Count
    Is ($here -eq $yes.Count) "nothing extra came ($here there, $($yes.Count) wanted)"
    $n = 0; $wrong = 0
    foreach ($d in [IO.Directory]::GetDirectories((Long "$dest\X"), '*', 'AllDirectories')) {
        $a = [IO.DirectoryInfo]::new((Long "$src\$($d.Substring((Long "$dest\X").Length + 1))")); $b = [IO.DirectoryInfo]::new($d); $n++
        if ($a.LastWriteTimeUtc -ne $b.LastWriteTimeUtc -or $a.CreationTimeUtc -ne $b.CreationTimeUtc -or ([int]$a.Attributes -band 7) -ne ([int]$b.Attributes -band 7)) { $wrong++; if ($wrong -le 15) { Say "      folder: $d  $($a.LastWriteTimeUtc) / $($b.LastWriteTimeUtc)" } }
    }
    Is ($wrong -eq 0) "$n folders have their own dates"
}
function Same-Source($before) {
    $now = Snapshot $src; $diff = @($before.Keys | Where-Object { $before[$_] -ne $now[$_] }) + @($now.Keys | Where-Object { -not $before.ContainsKey($_) })
    Is ($diff.Count -eq 0) "nothing changed on the old PC ($($before.Count) items)"; $diff | Select-Object -First 5 | ForEach-Object { Say "      $_ : $($before[$_]) -> $($now[$_])" }
}
function Fill($small, $mid, $midSize) {
    1..$small | ForEach-Object { Put "صور العائلة\سنة $(2000 + $_ % 9)\IMG_$_.jpg" ($rnd.Next(200, 60000)) }
    if ($mid) { 1..$mid | ForEach-Object { Put "Users\علي\Videos\فيديو $_.mp4" ($midSize + $rnd.Next(100000)) } }
}
$old = $null; $new = $null; $relay = $null
try {
    switch ($Part) {
        'basic' {
            Fill 1200 12 3000000
            foreach ($s in 0, 1, 511, 512, 4096, 1048575, 1048576, 1048577, 2097152, 33554432, 33554433, 40000000) { Put "Users\علي\Documents\أحجام\ملف $s.dat" $s }
            foreach ($n in 'عقد البيت 😀.pdf', 'اسم  بيه   فراغات.docx', ' يبدي بفراغ.txt', 'ينتهي بنقطة.', 'ينتهي بفراغ ', 'NUL.txt', 'con', "نص`u{202E}معكوس.txt", "قديم`u{0640}ـّ.txt", 'a;b,c=d&(e)[f]{g}%h%^!@#$~`''.txt', "$('ط' * 240).jpg") { Put "D أسماء غريبة\$n" 777 }
            $deep = 'Users\علي\Desktop\مجلد'; 1..11 | ForEach-Object { $deep += "\مستوى $_ $('ع' * 30)" }; Put "$deep\أعمق ملف.jpg" 5000; Say "deepest path: $("$src\$deep\أعمق ملف.jpg".Length) letters"
            Put 'تواريخ\1981.txt' 10 -when '1981-02-03 04:05:06'; Put 'تواريخ\2050.txt' 10 -when '2050-02-03 04:05:06'; Put 'تواريخ\مخفي.txt' 10 -attr 'Hidden'; Put 'تواريخ\للقراءة.txt' 10 -attr 'ReadOnly'; Put 'تواريخ\نظام.ini' 10 -attr 'Hidden,System,ReadOnly'
            Put 'Program Files\برنامج\app.exe' 5000 -No; Put 'Program Files\برنامج\lib.dll' 5000 -No; Put 'Program Files\برنامج\بيانات الزباين.mdb' 5000; Put 'ProgramData\x\a.dat' 5000 -No
            Put 'Users\علي\AppData\Local\Google\Chrome\User Data\Default\Bookmarks' '{"roots":{"bookmark_bar":{"type":"folder","name":"شريط","children":[{"type":"url","name":"موقع","url":"https://example.com"}]}}}'
            Put 'Users\علي\AppData\Local\Temp\y.tmp' 10 -No; Put 'Users\علي\NTUSER.DAT' 100 -No; Put 'Users\Default\d.txt' 10 -No; Put 'Users\علي\Downloads\setup.exe' 5000 -No; Put 'Users\علي\Downloads\سكربت.vbs' 50 -No; Put 'Users\علي\Downloads\برنامج.zip' 5000
            Put 'Windows\System32\kernel32.dll' 5000 -No; Put 'Windows\Fonts\arial.ttf' 500 -No; Put 'Windows\Fonts\خط الثلث.ttf' 500; Put '$Recycle.Bin\S-1-5\x.jpg' 500 -No; Put 'pagefile.sys' 500 -No; Put 'ملف بالجذر.txt' 60
            [void][IO.Directory]::CreateDirectory((Long "$src\فولدر فارغ\وبداخله فارغ"))
            cmd /c "mklink /J `"$src\صور العائلة\حلقة`" `"$src`"" | Out-Null
            Put 'Users\علي\Documents\سري.docx' 9000; $locked = "$src\Users\علي\Documents\سري.docx"
            Date-Folders; $before = Snapshot $src
            icacls $locked /inheritance:r /grant 'SYSTEM:F' /q | Out-Null
            $old = Start-Old; $t = Get-Date; $new = Start-New
            $code = Finish $new; Say "took $([int]((Get-Date) - $t).TotalSeconds) s"; Is ($code -eq 0) "result is 0 (got $code)"
            icacls $locked /reset /q | Out-Null; Get-ChildItem "$dest\X\Users\علي\Documents\سري.docx" | Out-Null
            Compare-All; Same-Source $before
            Is (Test-Path "$dest\X\فولدر فارغ\وبداخله فارغ") 'empty folders came too'
            $marks = Get-ChildItem "$dest\_مفضلة المتصفح" -ErrorAction SilentlyContinue; Is ($marks.Count -eq 1 -and (Get-Content $marks[0] -Raw) -match 'example.com') "bookmarks: $($marks.Name)"
            $rep = @(Get-ChildItem "$dest\_تقرير النقل"); Is ($rep.Count -eq 2) "report: $($rep.Name -join ', ')"
            $csv = Import-Csv ($rep | Where-Object Extension -eq .csv).FullName; foreach ($x in 'setup.exe', 'سكربت.vbs', 'arial.ttf') { Is ($csv.'المكان بالقديمة' -match [regex]::Escape($x)) "the report names $x" }
            Is (-not (Get-ChildItem "$dest\_Naql\tmp" -Force)) 'no temporary files are left'
            # Opening it again must not copy anything; an update brings only what is new.
            Put 'صور العائلة\جديدة بعد النقل.jpg' 5000; Date-Folders; $sent = @(Select-String -Path "$work\new.log" -Pattern 'connected').Count
            Remove-Item "$dest\X\ملف بالجذر.txt"; [void]$yes.Remove('ملف بالجذر.txt')
            $code = Finish (Start-New "--port $port --update"); Is ($code -eq 0) "update: result is 0 (got $code)"; Compare-All
        }
        'kill' {
            Fill 1500 30 9000000; Put 'كبير 1.mkv' 180000000; Put 'كبير 2.mkv' 150000000; Date-Folders; $before = Snapshot $src
            $old = Start-Old; $kills = 0; $ids = @{}
            for ($i = 1; $i -le 9; $i++) {
                $new = Start-New
                if ($new.WaitForExit($rnd.Next(2200, 4200))) { Say "finished in run $i"; break }
                $new.Kill(); $new.WaitForExit(); $kills++
                if ($i % 3 -eq 0) { $old.Kill(); $old.WaitForExit(); $old = Start-Old; Say '      the old PC was restarted too' }
                $n = Whole "after stop $i"
                # A finished file must stay the very same file on the disk, not be written again.
                foreach ($k in @($ids.Keys)) { if ((fsutil file queryFileID "$dest\X\$k") -ne $ids[$k]) { $script:bad++; Say "FAIL  written again: $k" } }
                Get-ChildItem "$dest\X\صور العائلة" -Recurse -File -ErrorAction SilentlyContinue | Select-Object -Last 3 | ForEach-Object { $k = $_.FullName.Substring("$dest\X\".Length); $ids[$k] = fsutil file queryFileID $_.FullName }
            }
            $code = if ($new.HasExited -and $new.ExitCode -eq 0) { 0 } else { Finish (Start-New) }
            Is ($code -eq 0) "result is 0 after $kills stops (got $code)"; foreach ($k in $ids.Keys) { if ((fsutil file queryFileID "$dest\X\$k") -ne $ids[$k]) { $script:bad++; Say "FAIL  written again: $k" } }
            Is ($kills -ge 4 -and $ids.Count -ge 4) "it was really stopped in the middle ($kills times, $($ids.Count) finished files watched)"; Compare-All; Same-Source $before
        }
        'cut' {
            Fill 900 25 9000000; Put 'كبير.mkv' 200000000; Date-Folders; $before = Snapshot $src; $old = Start-Old
            $relay = Start-Process $Tests -PassThru -RedirectStandardOutput "$work\relay.txt" -ArgumentList "relay 48101 $port cut 20000 3000000 9000000 200000 30000000 60000000 1000000 90000000"
            $code = Finish (Start-New '--port 47999 --connect 127.0.0.1:48101') 150; $cuts = @(Get-Content "$work\relay.txt").Count
            Is ($code -eq 0) "result is 0 (got $code)"; Is ($cuts -ge 7) "the line was cut $cuts times"; Compare-All; Same-Source $before
            $relay.Kill(); Say 'now a line that goes silent, like lost Wi-Fi'
            cmd /c "rd /s /q \\?\$dest"; Remove-Item "$work\sn" -Recurse -Force
            $relay = Start-Process $Tests -PassThru -RedirectStandardOutput "$work\relay2.txt" -ArgumentList "relay 48102 $port stall 1000000000 60000000"
            $code = Finish (Start-New '--port 47999 --connect 127.0.0.1:48102') 200; Is ($code -eq 0) "result is 0 (got $code)"; Is (@(Get-Content "$work\relay2.txt").Count -eq 1) 'the line went silent once'; Compare-All
        }
        'big' {
            [void](mkdir "$src\أفلام"); & $Tests big "$src\أفلام\فلم كبير.mkv" 5400000000; $yes.Add('أفلام\فلم كبير.mkv'); Put 'أفلام\صغير.txt' 50; Date-Folders; $before = Snapshot $src; $old = Start-Old
            foreach ($i in 1..3) { $new = Start-New; [void]$new.WaitForExit(9000); if ($new.HasExited) { break }; $new.Kill(); $new.WaitForExit(); $p = Get-ChildItem "$dest\_Naql\tmp\*.part" -Force; Say "      stopped at $([int]($p.Length / 1MB)) MB"; Is (-not (Test-Path "$dest\X\أفلام\فلم كبير.mkv")) 'the unfinished film does not show' }
            $t = Get-Date; $code = Finish (Start-New) 600; Say "last run took $([int]((Get-Date) - $t).TotalSeconds) s"; Is ($code -eq 0) "result is 0 (got $code)"
            $c = @(Select-String -Path "$work\new.log" -Pattern 'from block (\d+)' | ForEach-Object { [int]$_.Matches[0].Groups[1].Value }); Is ($c.Count -ge 2 -and $c[-1] -gt 100) "it went on inside the file, from MB: $($c -join ', ')"
            Compare-All; Same-Source $before
        }
        'bad' {
            Fill 60 0 0; Put 'مفتوح.docx' 5000; Put 'نفس الاسم\مختلف.txt' 'من القديمة'; Put 'نفس الاسم\مطابق.txt' 'نفس الشي'; Put 'يتغير.log' 5000
            Put 'فايروس تجريبي.txt' ('X5O!P%@AP[4\PZX54(P^)7CC)7}$EICAR-' + 'STANDARD-ANTIVIRUS-TEST-FILE!$H+H*') -No; Date-Folders
            [void](mkdir "$dest\X\نفس الاسم"); Set-Content "$dest\X\نفس الاسم\مختلف.txt" 'هذا موجود أصلاً' -NoNewline; Set-Content "$dest\X\نفس الاسم\مطابق.txt" 'نفس الشي' -NoNewline; $keep = Sha "$dest\X\نفس الاسم\مختلف.txt"
            $lock = [IO.File]::Open("$src\مفتوح.docx", 'Open', 'ReadWrite', 'None'); $grow = Start-Process $Tests -PassThru -ArgumentList "grow $src\يتغير.log 6000"
            # This test machine tells Defender to ignore its drives; a home PC does not.
            $pref = Get-MpPreference; foreach ($x in $pref.ExclusionPath) { Remove-MpPreference -ExclusionPath $x }; Set-MpPreference -DisableRealtimeMonitoring $false -DisableIOAVProtection $false -DisableArchiveScanning $false
            Say "Defender: excluded before: $($pref.ExclusionPath -join ' '), real time now: $((Get-MpComputerStatus).RealTimeProtectionEnabled)"
            $old = Start-Old
            $p = Start-Process $Exe -PassThru -ArgumentList ('--role new --headless --dest {0} --state {1}\sn --log {1}\new.log --port {2}' -f $dest, $work, $port)
            $code = Finish $p; Is ($code -eq 2) "result says some files did not come (got $code)"
            Is ((Sha "$dest\X\نفس الاسم\مختلف.txt") -eq $keep) 'a different file with the same name was not touched'
            Is ((Get-Content "$dest\X\نفس الاسم\مختلف (من القديمة).txt" -Raw) -eq 'من القديمة') 'the old one stands beside it'; Is (@(Get-ChildItem "$dest\X\نفس الاسم").Count -eq 3) 'the same file is there once'
            $html = Get-Content (Get-ChildItem "$dest\_تقرير النقل\*.html" | Sort-Object LastWriteTime | Select-Object -Last 1) -Raw
            Is ($html -match 'مفتوح\.docx.{0,60}مفتوح ببرنامج ثاني') 'the report says why the open file did not come'
            Is (-not (Test-Path "$dest\X\فايروس تجريبي.txt")) 'the test virus was taken away'; Is ($html -match 'فايروس تجريبي\.txt.{0,80}مضاد الفايروس') 'the report says so'; Is ($html -match 'EICAR') 'and names it'
            $grow.WaitForExit()
            $lock.Dispose(); $code = Finish (Start-New "--port $port --again"); Is (Test-Path "$dest\X\مفتوح.docx") "after closing it, trying again brings it (result $code)"
            $final = Sha "$src\يتغير.log"; Is (@(Get-ChildItem "$dest\X\يتغير*" | Where-Object { (Sha $_.FullName) -eq $final }).Count -eq 1) "a file that kept changing is there in its last state ($(@(Get-ChildItem "$dest\X\يتغير*").Name -join ', '))"
            $mp = "$env:ProgramFiles\Windows Defender\MpCmdRun.exe"; Copy-Item $Exe "$work\copy.exe"; & $mp -Scan -ScanType 3 -File "$work\copy.exe" -DisableRemediation | Out-Host; $mpCode = $LASTEXITCODE
            $own = @(Get-MpThreatDetection | Where-Object { "$($_.Resources)" -match 'copy\.exe|NaqlMalafati' }); Is ($mpCode -eq 0 -and -not $own) "Defender finds nothing in the program itself ($mpCode)"
        }
        'power' {
            # The new PC's disk is torn away in the middle, as in a power cut: what Windows still held in memory is lost.
            Fill 2500 20 9000000; Put 'كبير.mkv' 300000000; Date-Folders; $disk = "$work\disk.vhdx"; $script:dest = 'V:\FromOld'; $old = Start-Old
            function Dp($t) { Set-Content "$work\dp.txt" $t; diskpart /s "$work\dp.txt" | Out-Null }
            Dp "create vdisk file=$disk maximum=6000 type=expandable`nattach vdisk`ncreate partition primary`nformat fs=ntfs quick`nassign letter=V"
            Is (Test-Path V:\) 'test disk is ready'; $torn = 0
            foreach ($i in 1..5) {
                $new = Start-New; Start-Sleep -Milliseconds $rnd.Next(1500, 3200); if ($new.HasExited) { Say "      ended early: $($new.ExitCode)"; break }
                Dp "select vdisk file=$disk`ndetach vdisk"; $torn++; $gone = -not (Test-Path V:\); Start-Sleep 1; if (-not $new.HasExited) { $new.Kill(); $new.WaitForExit() }
                Dp "select vdisk file=$disk`nattach vdisk"; foreach ($w in 1..20) { if (Test-Path V:\) { break }; Start-Sleep 1 }; if (-not (Test-Path V:\)) { Dp "select vdisk file=$disk`nselect partition 1`nassign letter=V" }
                $n = Whole "after power cut $i (disk gone: $gone)"
                $marked = @(Get-ChildItem 'V:\FromOld\_Naql\done-*.log' -Force | Get-Content | Where-Object { $_ -match '^\w{8} D ' }).Count; Is ($marked -le $n) "every file noted as done is there ($marked noted, $n there)"
            }
            $code = Finish (Start-New); Is ($code -eq 0) "result is 0 after $torn cuts (got $code)"; Is ($torn -ge 3) "the disk was really torn away ($torn times)"; Compare-All
            Dp "select vdisk file=$disk`ndetach vdisk"
        }
        'trial' {
            Fill 300 6 3000000; Put 'Users\علي\Downloads\setup.exe' 5000; Date-Folders; $old = Start-Old
            $code = Finish (Start-New "--port $port --trial --exec"); $n = @([IO.Directory]::EnumerateFiles("$dest\X", '*', 'AllDirectories')).Count
            Is ($code -eq 0 -and $n -gt 1 -and $n -lt 60) "the trial copied one small folder ($n files): $((Select-String -Path "$work\new.log" -Pattern 'trial (.*)').Matches[0].Groups[1].Value)"; $n = Whole 'after the trial'
            # The old PC sits behind its own firewall: it cannot be reached, so it has to call the new one.
            $code = Finish (Start-New "--port $port --exec"); Is ($code -eq 0) "then everything, programs too (got $code)"; Compare-All
        }
        'look' {
            subst X: /D; $p = Start-Process $Exe -PassThru -ArgumentList ('--role old --headless --approve --drives C --state {0}\so --log {0}\old.log --port {1}' -f $work, $port); $old = $p
            $t = Get-Date; $code = Finish (Start-New "--port $port --look") 600; Say "the real drive C took $([int]((Get-Date) - $t).TotalSeconds) s"; Is ($code -eq 0) "result is 0 (got $code)"
            Get-Content "$work\new.log" | Where-Object { $_ -match 'look:|scan found' } | Select-Object -First 150 | ForEach-Object { $_.Substring(24) }
        }
    }
}
catch { $script:bad++; Say "FAIL  $_`n$($_.ScriptStackTrace)" }
finally {
    foreach ($p in $old, $new, $relay) { if ($p -and -not $p.HasExited) { $p.Kill() } }
    if ($script:bad) { foreach ($l in 'new', 'old') { if (Test-Path "$work\$l.log") { Say "---- $l.log"; Get-Content "$work\$l.log" -Tail 60 } } }
}
Say "$Part`: $(if ($script:bad) { "$($script:bad) FAILED" } else { 'all good' })"
exit $(if ($script:bad) { 1 } else { 0 })
