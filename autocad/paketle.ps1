# AutoCAD eklentisini paketler: kaynak/ebru_atolye.lsp (UTF-8, Turkce harfli) -> ebru_atolye.lsp (yalniz ASCII).
# Turkce harfler \U+XXXX kacisina cevrilir; boylece dosya her AutoCAD surumunde ayni okunur.
# yayinla.ps1 bunu kendiliginden calistirir.
$ErrorActionPreference = 'Stop'
$kok = $PSScriptRoot
$utf8 = New-Object System.Text.UTF8Encoding($false)
$kaynak = [IO.File]::ReadAllText((Join-Path $kok 'kaynak\ebru_atolye.lsp'), $utf8).Replace("`r`n", "`n")
$sb = New-Object System.Text.StringBuilder
foreach ($c in $kaynak.ToCharArray()) {
  if ([int]$c -gt 126) { [void]$sb.Append(('\U+{0:X4}' -f [int]$c)) } else { [void]$sb.Append($c) }
}
[IO.File]::WriteAllText((Join-Path $kok 'ebru_atolye.lsp'), $sb.ToString(), (New-Object System.Text.ASCIIEncoding))
$surum = [regex]::Match($kaynak, '\(setq ea:surum "([^"]+)"\)').Groups[1].Value
if (-not $surum) { throw "AutoCAD eklentisinde surum numarasi bulunamadi" }
$notDosyasi = Join-Path $kok 'surum-notlari.txt'
$notlar = ''
if (Test-Path -LiteralPath $notDosyasi) { $notlar = [IO.File]::ReadAllText($notDosyasi, $utf8).Trim() }
$json = '{"version":"' + $surum + '","notlar":' + ($notlar | ConvertTo-Json -Compress) + '}'
[IO.File]::WriteAllText((Join-Path $kok 'surum.json'), $json, $utf8)
Write-Host "AutoCAD eklentisi paketlendi: surum $surum"
