# Ebru'nun ekranına sürpriz mesaj gönderir (uygulaması açıksa 1-2 dakikada, kapalıysa açınca görür).
# Kullanım: mesaj.cmd dosyasına çift tıkla; pencere açılır.
# Pencere açmadan: .\mesaj.ps1 -Metin "Seni seviyorum" [-Alt "ikinci satır"] [-Gorsel "C:\foto.jpg"]
# Göndermeden bakmak için sona -Kuru ekle. Mesaj silmek için: .\mesaj.ps1 -Sil "2026-12-27-181607"
param(
  [string]$Metin = "",
  [string]$Alt = "",
  [string]$Gorsel = "",
  [switch]$Kuru,
  [string]$Sil = "",           # bu id'li mesajı listeden siler
  [string]$PencereResmi = ""   # deneme: pencereyi göstermeden görüntüsünü bu PNG dosyasına kaydeder
)
$ErrorActionPreference = 'Stop'
$kok = $PSScriptRoot
$utf8 = New-Object System.Text.UTF8Encoding($false)
$dosya = Join-Path $kok 'mesajlar.json'
$gorselKlasor = Join-Path $kok 'assets\mesaj'
$uzantilar = @('.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.bmp')

$gitYol = 'C:\Program Files\Git\cmd'
if ((Test-Path -LiteralPath $gitYol) -and ($env:Path -notlike "*$gitYol*")) { $env:Path = "$gitYol;$env:Path" }

function Invoke-Git {
  $eski = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try {
    $satirlar = & git -C $kok @args 2>&1 | ForEach-Object {
      if ($_ -is [System.Management.Automation.ErrorRecord]) { $_.Exception.Message } else { "$_" }
    } | Where-Object { $_ -and $_.Trim() -and $_ -notmatch '^warning:' -and $_ -notmatch 'RemoteException$' }
    $cikti = @($satirlar) -join "`n"
  }
  finally { $ErrorActionPreference = $eski }
  return @{ kod = $LASTEXITCODE; cikti = $cikti }
}

function Read-Mesajlar {
  if (-not (Test-Path -LiteralPath $dosya)) { return @() }
  $d = [IO.File]::ReadAllText($dosya, $utf8) | ConvertFrom-Json
  return @($d.mesajlar | Where-Object { $_ -and $_.id })
}

function ConvertTo-JsonMetin([string]$s) {
  if ($null -eq $s) { $s = '' }
  $s = $s.Replace('\', '\\').Replace('"', '\"').Replace("`r`n", '\n').Replace("`n", '\n').Replace("`r", '\n').Replace("`t", ' ')
  $s = [regex]::Replace($s, '[\x00-\x1f]', '')
  return '"' + $s + '"'
}

function ConvertTo-MesajSatiri($m) {
  $s = '{ "id": ' + (ConvertTo-JsonMetin $m.id) + ', "metin": ' + (ConvertTo-JsonMetin $m.metin) + ', "alt": ' + (ConvertTo-JsonMetin $m.alt)
  if ($m.gorsel) { $s += ', "gorsel": ' + (ConvertTo-JsonMetin $m.gorsel) }
  return $s + ' }'
}

function ConvertTo-MesajDosyasi($liste) {
  $satirlar = @($liste | ForEach-Object { '    ' + (ConvertTo-MesajSatiri $_) })
  return "{`n  `"mesajlar`": [`n" + ($satirlar -join ",`n") + "`n  ]`n}`n"
}

# Görseli assets\mesaj içine kopyalar; büyükse küçültür, telefon fotoğrafı yan yatmışsa düzeltir.
function Copy-Gorsel([string]$kaynak, [string]$id) {
  $uz = [IO.Path]::GetExtension($kaynak).ToLowerInvariant()
  if (-not (Test-Path -LiteralPath $gorselKlasor)) { [void](New-Item -ItemType Directory -Path $gorselKlasor) }
  if ($uz -in '.svg', '.gif', '.webp') {
    Copy-Item -LiteralPath $kaynak -Destination (Join-Path $gorselKlasor ($id + $uz)) -Force
    return "assets/mesaj/$id$uz"
  }
  Add-Type -AssemblyName System.Drawing
  $img = [System.Drawing.Image]::FromFile($kaynak)
  try {
    $don = 1
    if ($img.PropertyIdList -contains 274) { $don = [int]$img.GetPropertyItem(274).Value[0] }
    $kenar = 1400
    $o = [Math]::Min(1.0, $kenar / [Math]::Max($img.Width, $img.Height))
    $kucuk = ((Get-Item -LiteralPath $kaynak).Length -lt 700KB)
    if ($o -ge 1 -and $don -le 1 -and $kucuk -and ($uz -in '.jpg', '.jpeg', '.png')) {
      $img.Dispose(); $img = $null
      Copy-Item -LiteralPath $kaynak -Destination (Join-Path $gorselKlasor ($id + $uz)) -Force
      return "assets/mesaj/$id$uz"
    }
    switch ($don) {
      3 { $img.RotateFlip([System.Drawing.RotateFlipType]::Rotate180FlipNone) }
      6 { $img.RotateFlip([System.Drawing.RotateFlipType]::Rotate90FlipNone) }
      8 { $img.RotateFlip([System.Drawing.RotateFlipType]::Rotate270FlipNone) }
    }
    $o = [Math]::Min(1.0, $kenar / [Math]::Max($img.Width, $img.Height))
    $w = [Math]::Max(1, [int][Math]::Round($img.Width * $o))
    $h = [Math]::Max(1, [int][Math]::Round($img.Height * $o))
    $png = ($uz -eq '.png')
    $bmp = New-Object System.Drawing.Bitmap($w, $h)
    try {
      $g = [System.Drawing.Graphics]::FromImage($bmp)
      $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
      if (-not $png) { $g.Clear([System.Drawing.Color]::White) }
      $g.DrawImage($img, 0, 0, $w, $h)
      $g.Dispose()
      if ($png) {
        $bmp.Save((Join-Path $gorselKlasor "$id.png"), [System.Drawing.Imaging.ImageFormat]::Png)
        return "assets/mesaj/$id.png"
      }
      $kod = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
      $ayar = New-Object System.Drawing.Imaging.EncoderParameters(1)
      $ayar.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]85)
      $bmp.Save((Join-Path $gorselKlasor "$id.jpg"), $kod, $ayar)
      return "assets/mesaj/$id.jpg"
    } finally { $bmp.Dispose() }
  } finally { if ($img) { $img.Dispose() } }
}

# Değişikliği GitHub'a yollar; olmazsa her şeyi eski haline döndürür.
function Publish-Mesajlar([string]$yeniIcerik, [string]$eskiIcerik, [string]$not, [string]$yeniGorsel) {
  [IO.File]::WriteAllText($dosya, $yeniIcerik, $utf8)
  $yollar = @('mesajlar.json')
  $izlenen = (Invoke-Git ls-files -- assets/mesaj).cikti
  $varMi = (Test-Path -LiteralPath $gorselKlasor) -and @(Get-ChildItem -LiteralPath $gorselKlasor -File).Count
  if ($izlenen -or $varMi) { $yollar += 'assets/mesaj' }
  $r = Invoke-Git add -A -- @yollar
  if ($r.kod -eq 0) { $r = Invoke-Git commit -q -m $not -- @yollar }
  $kayit = ($r.kod -eq 0)
  if ($kayit) { $r = Invoke-Git push -q origin HEAD:main }
  if ($r.kod -eq 0) { return @{ tamam = $true } }
  $hata = (@("$($r.cikti)".Split("`n")) | Select-Object -Last 4) -join "`n"
  $neden = if ($kayit) { 'Gönderilemedi. İnternet bağlantısını kontrol edip yeniden dene.' } else { 'Mesaj kaydedilemedi, gönderilmedi.' }
  if ($kayit) { [void](Invoke-Git reset -q --soft HEAD~1) }
  [void](Invoke-Git reset -q -- @yollar)
  [IO.File]::WriteAllText($dosya, $eskiIcerik, $utf8)
  if ($yeniGorsel) {
    $yol = Join-Path $kok $yeniGorsel.Replace('/', '\')
    if (Test-Path -LiteralPath $yol) { Remove-Item -LiteralPath $yol -Force }
  }
  if ($izlenen) { [void](Invoke-Git checkout -q -- assets/mesaj) }
  return @{ tamam = $false; ileti = "$neden`n$hata" }
}

function Send-Mesaj([string]$metin, [string]$alt, [string]$gorsel, [bool]$kuru) {
  $metin = "$metin".Trim(); $alt = "$alt".Trim(); $gorsel = "$gorsel".Trim()
  if (-not $metin) { return @{ tamam = $false; ileti = 'Önce mesajı yaz.' } }
  if ($gorsel) {
    if (-not (Test-Path -LiteralPath $gorsel -PathType Leaf)) { return @{ tamam = $false; ileti = "Görsel bulunamadı: $gorsel" } }
    if ([IO.Path]::GetExtension($gorsel).ToLowerInvariant() -notin $uzantilar) {
      return @{ tamam = $false; ileti = 'Bu dosya türü görsel olarak gönderilemez (jpg, png, gif, webp, svg olabilir).' }
    }
  }
  $id = Get-Date -Format 'yyyy-MM-dd-HHmmss'
  $liste = @(Read-Mesajlar)
  $yeni = [pscustomobject]@{ id = $id; metin = $metin; alt = $alt; gorsel = '' }
  if ($kuru) {
    if ($gorsel) { $yeni.gorsel = 'assets/mesaj/' + $id + [IO.Path]::GetExtension($gorsel).ToLowerInvariant() }
    return @{ tamam = $true; id = $id; ileti = "Gönderilmedi (kuru deneme). Dosyaya şu satır eklenecekti:`n" + (ConvertTo-MesajSatiri $yeni) }
  }
  $eski = ''
  if (Test-Path -LiteralPath $dosya) { $eski = [IO.File]::ReadAllText($dosya, $utf8) }
  try { if ($gorsel) { $yeni.gorsel = Copy-Gorsel $gorsel $id } }
  catch { return @{ tamam = $false; ileti = "Görsel okunamadı: $($_.Exception.Message)" } }
  $s = Publish-Mesajlar (ConvertTo-MesajDosyasi ($liste + $yeni)) $eski "Mesaj $id" $yeni.gorsel
  if (-not $s.tamam) { return $s }
  return @{ tamam = $true; id = $id; ileti = 'Gönderildi. Ebru''nun ekranına 1-2 dakika içinde düşer.' }
}

function Remove-Mesaj([string]$id) {
  $liste = @(Read-Mesajlar)
  $m = $liste | Where-Object { $_.id -eq $id } | Select-Object -First 1
  if (-not $m) { return @{ tamam = $false; ileti = 'Bu mesaj listede yok.' } }
  $kalan = @($liste | Where-Object { $_.id -ne $id })
  $eski = [IO.File]::ReadAllText($dosya, $utf8)
  if ($m.gorsel -and -not ($kalan | Where-Object { $_.gorsel -eq $m.gorsel })) {
    $yol = Join-Path $kok "$($m.gorsel)".Replace('/', '\')
    if ((Test-Path -LiteralPath $yol) -and ($yol -like "$gorselKlasor\*")) { Remove-Item -LiteralPath $yol -Force }
  }
  $s = Publish-Mesajlar (ConvertTo-MesajDosyasi $kalan) $eski "Mesaj silindi $id" ''
  if (-not $s.tamam) { return $s }
  return @{ tamam = $true; ileti = 'Silindi. Ebru henüz görmediyse artık görmeyecek.' }
}

if ($Sil) {
  $s = Remove-Mesaj $Sil
  if ($s.tamam) { Write-Host $s.ileti -ForegroundColor Green } else { Write-Host $s.ileti -ForegroundColor Red; exit 1 }
  return
}

if ($Metin) {
  $s = Send-Mesaj $Metin $Alt $Gorsel ([bool]$Kuru)
  if ($s.tamam) { Write-Host $s.ileti -ForegroundColor Green } else { Write-Host $s.ileti -ForegroundColor Red; exit 1 }
  return
}

# ---------- pencere ----------
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()
$siyah = [System.Drawing.Color]::FromArgb(17, 17, 17)
$gri = [System.Drawing.Color]::FromArgb(110, 110, 110)
$vurgu = [System.Drawing.Color]::FromArgb(207, 224, 43)
$yazi = New-Object System.Drawing.Font('Segoe UI', 10)
$kucukYazi = New-Object System.Drawing.Font('Segoe UI', 8.5)
$kalin = New-Object System.Drawing.Font('Segoe UI', 10, [System.Drawing.FontStyle]::Bold)

$f = New-Object System.Windows.Forms.Form
$f.Text = "Ebru'ya mesaj"
$f.ClientSize = New-Object System.Drawing.Size(460, 596)
$f.StartPosition = 'CenterScreen'
$f.FormBorderStyle = 'FixedSingle'
$f.MaximizeBox = $false
$f.BackColor = [System.Drawing.Color]::White
$f.ForeColor = $siyah
$f.Font = $yazi

$etiket = {
  param($metin, $y, $font, $renk)
  $l = New-Object System.Windows.Forms.Label
  $l.Text = $metin; $l.Location = New-Object System.Drawing.Point(20, $y); $l.AutoSize = $true
  if ($font) { $l.Font = $font }
  if ($renk) { $l.ForeColor = $renk }
  $f.Controls.Add($l); $l
}

[void](& $etiket 'MESAJ' 18 $kalin $null)
$tMetin = New-Object System.Windows.Forms.TextBox
$tMetin.Multiline = $true; $tMetin.AcceptsReturn = $true; $tMetin.ScrollBars = 'Vertical'
$tMetin.Location = New-Object System.Drawing.Point(20, 42); $tMetin.Size = New-Object System.Drawing.Size(420, 78)
$tMetin.Font = New-Object System.Drawing.Font('Segoe UI', 12)
$f.Controls.Add($tMetin)

[void](& $etiket 'Alt satır (istersen)' 130 $null $gri)
$tAlt = New-Object System.Windows.Forms.TextBox
$tAlt.Location = New-Object System.Drawing.Point(20, 154); $tAlt.Size = New-Object System.Drawing.Size(420, 27)
$f.Controls.Add($tAlt)

$bGorsel = New-Object System.Windows.Forms.Button
$bGorsel.Text = 'Görsel ekle…'; $bGorsel.FlatStyle = 'Flat'
$bGorsel.Location = New-Object System.Drawing.Point(20, 196); $bGorsel.Size = New-Object System.Drawing.Size(120, 32)
$f.Controls.Add($bGorsel)
$lGorsel = New-Object System.Windows.Forms.Label
$lGorsel.Text = 'Görsel yok'; $lGorsel.ForeColor = $gri; $lGorsel.AutoEllipsis = $true
$lGorsel.Location = New-Object System.Drawing.Point(150, 203); $lGorsel.Size = New-Object System.Drawing.Size(200, 22)
$f.Controls.Add($lGorsel)
$bGorselSil = New-Object System.Windows.Forms.Button
$bGorselSil.Text = 'Kaldır'; $bGorselSil.FlatStyle = 'Flat'; $bGorselSil.Visible = $false
$bGorselSil.Location = New-Object System.Drawing.Point(360, 196); $bGorselSil.Size = New-Object System.Drawing.Size(80, 32)
$f.Controls.Add($bGorselSil)

$bGonder = New-Object System.Windows.Forms.Button
$bGonder.Text = 'Gönder  →'; $bGonder.FlatStyle = 'Flat'; $bGonder.BackColor = $vurgu; $bGonder.Font = $kalin
$bGonder.FlatAppearance.BorderColor = $siyah
$bGonder.Location = New-Object System.Drawing.Point(20, 244); $bGonder.Size = New-Object System.Drawing.Size(420, 44)
$f.Controls.Add($bGonder)

$lDurum = New-Object System.Windows.Forms.Label
$lDurum.Location = New-Object System.Drawing.Point(20, 296); $lDurum.Size = New-Object System.Drawing.Size(420, 40)
$lDurum.ForeColor = $gri
$f.Controls.Add($lDurum)

[void](& $etiket 'GÖNDERİLENLER' 342 $kalin $null)
$liste = New-Object System.Windows.Forms.ListBox
$liste.Location = New-Object System.Drawing.Point(20, 366); $liste.Size = New-Object System.Drawing.Size(420, 130)
$liste.IntegralHeight = $false; $liste.HorizontalScrollbar = $false
$f.Controls.Add($liste)
$bSil = New-Object System.Windows.Forms.Button
$bSil.Text = 'Seçili mesajı sil'; $bSil.FlatStyle = 'Flat'; $bSil.Enabled = $false
$bSil.Location = New-Object System.Drawing.Point(20, 504); $bSil.Size = New-Object System.Drawing.Size(150, 30)
$f.Controls.Add($bSil)

$lNot = New-Object System.Windows.Forms.Label
$lNot.Text = "Ebru'nun uygulaması açıksa mesaj 1-2 dakikada ekranına gelir, kapalıysa açınca görür. Her mesaj bir kez gösterilir. Depo herkese açık: mesaj ve görsel GitHub'da da görünür."
$lNot.Font = $kucukYazi; $lNot.ForeColor = $gri
$lNot.Location = New-Object System.Drawing.Point(20, 542); $lNot.Size = New-Object System.Drawing.Size(420, 48)
$f.Controls.Add($lNot)

$durum = @{ gorsel = ''; idler = @() }
$yaz = {
  param($metin, $kotu)
  $lDurum.Text = $metin
  $lDurum.ForeColor = if ($kotu) { [System.Drawing.Color]::FromArgb(190, 40, 40) } else { $gri }
  $lDurum.Refresh()
}
$doldur = {
  $liste.Items.Clear(); $durum.idler = @()
  $hepsi = @(Read-Mesajlar)
  for ($i = $hepsi.Count - 1; $i -ge 0; $i--) {
    $m = $hepsi[$i]
    $gun = if ("$($m.id)" -match '^(\d{4})-(\d{2})-(\d{2})') { "$($Matches[3]).$($Matches[2])" } else { '' }
    $ek = if ($m.gorsel) { '  [görsel]' } else { '' }
    [void]$liste.Items.Add(("$gun  " + "$($m.metin)".Replace("`n", ' ') + $ek))
    $durum.idler += $m.id
  }
  $bSil.Enabled = $false
}
$kilit = {
  param($acik)
  foreach ($c in @($tMetin, $tAlt, $bGorsel, $bGorselSil, $bGonder, $liste)) { $c.Enabled = $acik }
  $f.Cursor = if ($acik) { [System.Windows.Forms.Cursors]::Default } else { [System.Windows.Forms.Cursors]::WaitCursor }
  [System.Windows.Forms.Application]::DoEvents()
}

$bGorsel.Add_Click({
  $d = New-Object System.Windows.Forms.OpenFileDialog
  $d.Filter = 'Görseller|*.jpg;*.jpeg;*.png;*.gif;*.webp;*.svg;*.bmp'
  if ($d.ShowDialog($f) -eq 'OK') {
    $durum.gorsel = $d.FileName
    $lGorsel.Text = [IO.Path]::GetFileName($d.FileName); $lGorsel.ForeColor = $siyah
    $bGorselSil.Visible = $true
  }
})
$bGorselSil.Add_Click({
  $durum.gorsel = ''; $lGorsel.Text = 'Görsel yok'; $lGorsel.ForeColor = $gri; $bGorselSil.Visible = $false
})
$liste.Add_SelectedIndexChanged({ $bSil.Enabled = ($liste.SelectedIndex -ge 0) })

$bGonder.Add_Click({
  if (-not $tMetin.Text.Trim()) { & $yaz 'Önce mesajı yaz.' $true; $tMetin.Focus(); return }
  & $kilit $false
  & $yaz 'Gönderiliyor…' $false
  try { $s = Send-Mesaj $tMetin.Text $tAlt.Text $durum.gorsel $false }
  catch { $s = @{ tamam = $false; ileti = "Gönderilemedi: $($_.Exception.Message)" } }
  & $kilit $true
  & $yaz $s.ileti (-not $s.tamam)
  if ($s.tamam) {
    $tMetin.Text = ''; $tAlt.Text = ''
    $durum.gorsel = ''; $lGorsel.Text = 'Görsel yok'; $lGorsel.ForeColor = $gri; $bGorselSil.Visible = $false
    & $doldur
  }
  $tMetin.Focus()
})

$bSil.Add_Click({
  $i = $liste.SelectedIndex
  if ($i -lt 0) { return }
  $soru = "Bu mesaj silinsin mi?`n`n" + $liste.Items[$i] + "`n`nEbru daha önce gördüyse bir şey değişmez; görmediyse artık görmez."
  if ([System.Windows.Forms.MessageBox]::Show($f, $soru, 'Mesajı sil', 'YesNo', 'Question') -ne 'Yes') { return }
  & $kilit $false
  & $yaz 'Siliniyor…' $false
  try { $s = Remove-Mesaj $durum.idler[$i] }
  catch { $s = @{ tamam = $false; ileti = "Silinemedi: $($_.Exception.Message)" } }
  & $kilit $true
  & $yaz $s.ileti (-not $s.tamam)
  & $doldur
})

$tMetin.Add_KeyDown({
  param($kim, $e)
  if ($e.Control -and $e.KeyCode -eq 'Enter') { $e.SuppressKeyPress = $true; $bGonder.PerformClick() }
})

& $doldur

if ($PencereResmi) {
  $f.Show(); $f.Refresh()
  [System.Windows.Forms.Application]::DoEvents()
  $bmp = New-Object System.Drawing.Bitmap($f.Width, $f.Height)
  $f.DrawToBitmap($bmp, (New-Object System.Drawing.Rectangle(0, 0, $f.Width, $f.Height)))
  $bmp.Save($PencereResmi, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose(); $f.Close()
  return
}

[void]$f.ShowDialog()
