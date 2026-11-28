# Uygulamanin guncel halini internete yayinlar. Ebru bir sonraki acisinda yeni surumu gorur.
# Kullanim: yayinla.cmd dosyasina cift tikla  (ya da: .\yayinla.ps1 "ne degisti")
param([string]$Mesaj = "")
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

if (-not $Mesaj) { $Mesaj = "Guncelleme " + (Get-Date -Format 'yyyy-MM-dd HH:mm') }
$v = Get-Date -Format 'yyyy.MM.dd-HHmm'
$utf8 = New-Object System.Text.UTF8Encoding($false)

# 1) surum numarasini yaz (acik olan uygulamalar "Yeni surum hazir" der)
[IO.File]::WriteAllText((Join-Path $PSScriptRoot 'version.json'), '{"version":"' + $v + '"}' + "`n", $utf8)

# 2) servis calisaninin onbellek adini degistir (eski cevrimdisi kopya yenilenir)
$sw = Join-Path $PSScriptRoot 'sw.js'
$t = [IO.File]::ReadAllText($sw, $utf8)
$t = [regex]::Replace($t, "const CACHE = '[^']*';", "const CACHE = 'atolye-$v';")
[IO.File]::WriteAllText($sw, $t, $utf8)

# 3) GitHub'a gonder
git add -A
git commit -q -m $Mesaj
if ($LASTEXITCODE -ne 0) { throw "git commit basarisiz" }
git push -q -u origin main
if ($LASTEXITCODE -ne 0) { throw "git push basarisiz" }

Write-Host ""
Write-Host "Yayinlandi: surum $v" -ForegroundColor Green
Write-Host "Site 1-2 dakika icinde guncellenir: https://mbilalkelleci.github.io/atolye/"
