# What do PowerShell's own commands see at a file named NUL.txt?
$d = "$env:TEMP\nul-$(Get-Random)"; [void](mkdir $d); $f = "\\?\$d\NUL.txt"
[IO.File]::WriteAllBytes($f, [byte[]](1..77))
"net length: $([IO.File]::ReadAllBytes($f).Length)"; "get-filehash: $((Get-FileHash -LiteralPath $f -ErrorAction Continue).Hash)"; "hash of nothing: $((Get-FileHash -InputStream ([IO.MemoryStream]::new())).Hash)"
