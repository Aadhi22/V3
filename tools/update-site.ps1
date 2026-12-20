# Adds new photos to the website.
# 1. Makes a web-size copy of every new file in img\photo and img\captures.
# 2. Rebuilds js\photos.js and js\captures.js, which list what the site shows.
# Run it with update-site.bat (double-click). Then upload with GitHub Desktop.

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
Add-Type -AssemblyName System.Drawing
$inv = [Globalization.CultureInfo]::InvariantCulture
$utf8 = New-Object Text.UTF8Encoding $false
$jpeg = [Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$okExt = @('.jpg', '.jpeg', '.png')
$dateName = '^(\d{4})[.\-_](\d{2})[.\-_](\d{2})(?:-(\d+))?$'

function Save-WebCopy([string]$src, [string]$dst, [int]$max, [int]$quality) {
  $img = [Drawing.Image]::FromFile($src)
  try {
    if ($img.PropertyIdList -contains 0x0112) {
      switch ([int]$img.GetPropertyItem(0x0112).Value[0]) {
        3 { $img.RotateFlip('Rotate180FlipNone') }
        6 { $img.RotateFlip('Rotate90FlipNone') }
        8 { $img.RotateFlip('Rotate270FlipNone') }
      }
    }
    $scale = [Math]::Min(1.0, $max / [Math]::Max($img.Width, $img.Height))
    $w = [int][Math]::Round($img.Width * $scale)
    $h = [int][Math]::Round($img.Height * $scale)
    $bmp = New-Object Drawing.Bitmap $w, $h
    $g = [Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = 'HighQualityBicubic'
    $g.SmoothingMode = 'HighQuality'
    $g.PixelOffsetMode = 'HighQuality'
    $g.DrawImage($img, 0, 0, $w, $h)
    $g.Dispose()
    $params = New-Object Drawing.Imaging.EncoderParameters 1
    $params.Param[0] = New-Object Drawing.Imaging.EncoderParameter([Drawing.Imaging.Encoder]::Quality, [long]$quality)
    $bmp.Save($dst, $jpeg, $params)
    $bmp.Dispose()
  } finally { $img.Dispose() }
}

# Makes web copies for one folder. Returns how many were new.
function Update-Folder([string]$from, [string]$to, [int]$max, [int]$quality, [bool]$needDate) {
  New-Item -ItemType Directory -Force -Path $from, $to | Out-Null
  $added = 0
  foreach ($f in Get-ChildItem -LiteralPath $from -File) {
    $ext = $f.Extension.ToLower()
    if ($okExt -notcontains $ext) {
      if ($f.Name -notmatch '^(README|desktop\.ini|Thumbs\.db)') { Write-Host "  Skipped $($f.Name): only JPG and PNG work (save HEIC as JPG first)." -ForegroundColor Yellow }
      continue
    }
    $base = $f.BaseName.ToLower()
    if ($needDate -and $base -notmatch $dateName) {
      Write-Host "  Skipped $($f.Name): name it by date, like 2024.05.18.jpg or 2024.05.18-2.jpg" -ForegroundColor Yellow
      continue
    }
    $dst = Join-Path $to ($base + '.jpg')
    if ((Test-Path -LiteralPath $dst) -and ((Get-Item -LiteralPath $dst).LastWriteTime -ge $f.LastWriteTime)) { continue }
    try {
      Save-WebCopy $f.FullName $dst $max $quality
      Write-Host "  Added $($f.Name)"
      $added++
    } catch {
      Write-Host "  Could not read $($f.Name): $($_.Exception.Message)" -ForegroundColor Red
    }
  }
  return $added
}

function Js([string]$s) { return '"' + $s.Replace('\', '\\').Replace('"', '\"') + '"' }

Write-Host ''
Write-Host 'Photography (img\photo):' -ForegroundColor Cyan
$p = Update-Folder 'img\photo' 'img\web\photo' 1600 80 $false
Write-Host 'Captures (img\captures):' -ForegroundColor Cyan
$c = Update-Folder 'img\captures' 'img\web\captures' 1400 78 $true

# Photography list, in file-name order.
$photos = Get-ChildItem -LiteralPath 'img\web\photo' -File -Filter *.jpg | Sort-Object Name
$lines = $photos | ForEach-Object { '  ' + (Js $_.Name) + ',' }
$out = "// Photography list, in file-name order. Made by update-site.bat: don't edit by hand.`nwindow.PHOTOS = [`n" + ($lines -join "`n") + "`n];`n"
[IO.File]::WriteAllText((Join-Path $root 'js\photos.js'), $out, $utf8)

# Captures list, newest date first; -2, -3 only set the order within a day.
$caps = foreach ($f in Get-ChildItem -LiteralPath 'img\web\captures' -File -Filter *.jpg) {
  if ($f.BaseName -match $dateName) {
    $d = [datetime]::ParseExact("$($Matches[1])-$($Matches[2])-$($Matches[3])", 'yyyy-MM-dd', $inv)
    $n = 1; if ($Matches[4]) { $n = [int]$Matches[4] }
    [pscustomobject]@{ Name = $f.Name; Date = $d; N = $n }
  }
}
$caps = @($caps | Sort-Object @{ Expression = 'Date'; Descending = $true }, @{ Expression = 'N'; Ascending = $true })
$items = $caps | ForEach-Object {
  '{"src":' + (Js "img/web/captures/$($_.Name)") + ',"date":' + (Js $_.Date.ToString('yyyy-MM-dd', $inv)) +
  ',"year":' + (Js $_.Date.ToString('yyyy', $inv)) + ',"label":' + (Js $_.Date.ToString('d MMM yyyy', $inv)) + '},'
}
$out = "// Captures timeline, newest first. Made by update-site.bat from the dated files: don't edit by hand.`nwindow.CAPTURES = [`n" + ($items -join "`n") + "`n];`n"
[IO.File]::WriteAllText((Join-Path $root 'js\captures.js'), $out, $utf8)

Write-Host ''
Write-Host "Done. $p new photo(s), $c new capture(s). The site now shows $($photos.Count) photos and $($caps.Count) captures." -ForegroundColor Green
Write-Host 'Open index.html to check, then upload with GitHub Desktop (Commit, then Push origin).'
