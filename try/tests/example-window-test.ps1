# Example: the starter program from build-one-exe, tried the way its owner uses it. Copy it and change the middle.
#   shell: powershell      ./example-window-test.ps1 -Exe out\MyProgram.exe
param([string]$Exe = "$PWD\out\MyProgram.exe")
. "$PSScriptRoot\window-helpers.ps1" -Shots "$PWD\shots"
$Exe = (Resolve-Path $Exe).Path; $work = "$env:TEMP\try-$(Get-Random)"; $out = "$([Environment]::GetFolderPath('MyDocuments'))\برنامجي"
function L($path) { "\\?\$path" }

function Copy-One($from, $to) { (Start-Process $Exe "--copy `"$from`" `"$to`" `"$work\new\.part`"" -Wait -PassThru).ExitCode }
# Through .NET with the long form: PowerShell's own file commands do not reach names such as NUL.txt.
function Marks($path) { $s = [IO.File]::OpenRead((L $path)); try { $h = [BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash($s)); $n = $s.Length } finally { $s.Dispose() }; "$n $h $([IO.File]::GetCreationTimeUtc((L $path)).Ticks) $([IO.File]::GetLastWriteTimeUtc((L $path)).Ticks)" }
function Same($a, $b) { $x = Marks $a; $y = Marks $b; if ($x -ne $y) { Say "      $x`n      $y" }; $x -eq $y }
function New-File($path, $bytes, $date) { $b = New-Object byte[] $bytes; (New-Object Random $bytes).NextBytes($b); [IO.File]::WriteAllBytes((L $path), $b); [IO.File]::SetCreationTimeUtc((L $path), $date); [IO.File]::SetLastWriteTimeUtc((L $path), $date.AddDays(1)) }

# 1. The work itself, without a window: sizes around the block limit, odd names, long paths, old dates.
$deep = "$work\old\" + (('فولدر طويل ' + 'x' * 40 + '\') * 6); [void][IO.Directory]::CreateDirectory((L $deep)); [void](mkdir "$work\new")
$cases = @{ "$work\old\فارغ.txt" = 0; "$work\old\صورة 1.jpg" = 5000; "$work\old\block.bin" = 1MB; "$work\old\more.bin" = 1MB + 1; "$work\old\big.bin" = 30MB; "$work\old\NUL.txt" = 77; "$work\old\ends with dot." = 88; "$($deep)عميق.pdf" = 99 }
$n = 0
foreach ($f in $cases.Keys) {
    New-File $f $cases[$f] ([datetime]'1998-03-04T05:06:07Z'); $n++
    $to = "$work\new\$n $($f.Substring($f.LastIndexOf('\') + 1))"; $e = Copy-One $f $to
    Is ($e -eq 0 -and (Same $f $to)) "copied whole with its dates: $($cases[$f]) bytes, path of $($f.Length) letters (result $e)"
}
Set-ItemProperty "$work\old\صورة 1.jpg" IsReadOnly $true
Is ((Copy-One "$work\old\صورة 1.jpg" "$work\new\ro.jpg") -eq 0 -and (Get-Item "$work\new\ro.jpg").IsReadOnly) 'read-only stays read-only'
Set-Content "$work\new\taken.jpg" 'other'
Is ((Copy-One "$work\old\صورة 1.jpg" "$work\new\taken.jpg") -eq 0 -and (Get-Content "$work\new\taken.jpg") -eq 'other' -and (Same "$work\old\صورة 1.jpg" "$work\new\taken (2).jpg")) 'a different file with that name stays, ours goes beside it'
Set-Content "$work\new\.part" 'half'; Set-ItemProperty "$work\new\.part" IsReadOnly $true
Is ((Copy-One "$work\old\more.bin" "$work\new\after.bin") -eq 0) 'an old unfinished file marked read-only does not block'
Is ((Copy-One "$work\old\not there" "$work\new\x") -eq 2 -and -not (Test-Path "$work\new\x")) 'a missing file gives error 2 and nothing appears'
Is (-not (Test-Path "$work\new\.part")) 'no unfinished file is left'

# 2. The window, on an ordinary and on a sharp display.
foreach ($display in 'ordinary', 'sharp') {
    if ($display -eq 'sharp') { Sharp-Display }
    New-File "$work\old\تقرير $display.pdf" 7000 (Get-Date)
    $p = Start-Process $Exe "`"$work\old\تقرير $display.pdf`"" -PassThru
    [void](Wait-Text $p 'انسخ ملف'); Shot "start-$display" $p
    Press $p 'انسخ'; [void](Wait-Text $p 'طلع مطابق'); Shot "done-$display" $p
    Is (Same "$work\old\تقرير $display.pdf" "$out\تقرير $display.pdf") 'the button really copied the file'
    Press $p 'سد البرنامج'; Is ($p.WaitForExit(5000)) 'the program closes'
}
$p = Start-Process $Exe -PassThru; [void](Wait-Text $p 'انسخ ملف'); Press $p 'انسخ'
Is ((Box $p 'box') -match 'اختار ملف أول') 'without a file it says what to do'
Press $p 'سد البرنامج'
Finish-Test
