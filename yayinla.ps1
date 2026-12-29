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

# 3) SketchUp eklentisini paketle (sketchup/kaynak -> sketchup/ebru_atolye.rbz + surum.json)
$kaynak = Join-Path $PSScriptRoot 'sketchup\kaynak'
if (Test-Path -LiteralPath $kaynak) {
  $kaynak = (Resolve-Path -LiteralPath $kaynak).Path
  Add-Type -AssemblyName System.IO.Compression
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $rbz = Join-Path $PSScriptRoot 'sketchup\ebru_atolye.rbz'
  if (Test-Path -LiteralPath $rbz) { Remove-Item -LiteralPath $rbz -Force }
  $zip = [System.IO.Compression.ZipFile]::Open($rbz, 'Create')
  try {
    Get-ChildItem -LiteralPath $kaynak -Recurse -File | ForEach-Object {
      $rel = $_.FullName.Substring($kaynak.Length + 1).Replace('\', '/')
      [void][System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $rel)
    }
  } finally { $zip.Dispose() }
  $yukleyici = [IO.File]::ReadAllText((Join-Path $kaynak 'ebru_atolye.rb'), $utf8)
  $eklentiSurum = [regex]::Match($yukleyici, "VERSION = '([^']+)'").Groups[1].Value
  $notDosyasi = Join-Path $PSScriptRoot 'sketchup\surum-notlari.txt'
  $notlar = ''
  if (Test-Path -LiteralPath $notDosyasi) { $notlar = [IO.File]::ReadAllText($notDosyasi, $utf8).Trim() }
  $json = (@{ version = $eklentiSurum; notlar = $notlar } | ConvertTo-Json -Compress)
  [IO.File]::WriteAllText((Join-Path $PSScriptRoot 'sketchup\surum.json'), $json, $utf8)
  Write-Host "SketchUp eklentisi paketlendi: surum $eklentiSurum"
}

# 4) AutoCAD eklentisini paketle (autocad/kaynak -> autocad/ebru_atolye.lsp + surum.json)
$acadPaket = Join-Path $PSScriptRoot 'autocad\paketle.ps1'
if (Test-Path -LiteralPath $acadPaket) { & $acadPaket }

# 5) GitHub'a gonder
git add -A
git commit -q -m $Mesaj
if ($LASTEXITCODE -ne 0) { throw "git commit basarisiz" }
git push -q -u origin main
if ($LASTEXITCODE -ne 0) { throw "git push basarisiz" }

Write-Host ""
Write-Host "Yayinlandi: surum $v" -ForegroundColor Green
Write-Host "Site 1-2 dakika icinde guncellenir: https://mbilalkelleci.github.io/atolye/"
