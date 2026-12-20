# Updates The Movies Hub (movies/hub) from your movies spreadsheet.
# - Reads "Movies List for website*.ods" in the website folder. The spreadsheet is only read, never changed.
# - Shows only rows where "Nokio Update?" is Done.
# - Fetches the poster of any new title from its Nokio page (needs internet).
# - Writes movies/hub/movies.js. Then upload with GitHub Desktop (Commit, then Push origin).
# Run it with update-movies.bat (double-click).

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$inv = [Globalization.CultureInfo]::InvariantCulture
$utf8 = New-Object Text.UTF8Encoding $false
$hub = Join-Path $root 'movies/hub'
$cachePath = Join-Path $hub 'posters.json'
try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch { }

# ---------- find the spreadsheet ----------
$file = Get-ChildItem -LiteralPath $root -File -Filter 'Movies List*.ods' | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $file) { throw "No 'Movies List ... .ods' file found in $root" }
Write-Host "Reading $($file.Name)" -ForegroundColor Cyan

# ---------- read the first sheet of the .ods (read-only, works even while it is open) ----------
$stream = [IO.File]::Open($file.FullName, 'Open', 'Read', 'ReadWrite')
try {
  $zip = New-Object IO.Compression.ZipArchive($stream, [IO.Compression.ZipArchiveMode]::Read)
  $reader = New-Object IO.StreamReader($zip.GetEntry('content.xml').Open(), [Text.Encoding]::UTF8)
  $xml = New-Object Xml.XmlDocument
  $xml.LoadXml($reader.ReadToEnd())
  $reader.Close()
} finally { $stream.Close() }
$ns = New-Object Xml.XmlNamespaceManager($xml.NameTable)
$ns.AddNamespace('table', 'urn:oasis:names:tc:opendocument:xmlns:table:1.0')
$ns.AddNamespace('office', 'urn:oasis:names:tc:opendocument:xmlns:office:1.0')
$TBL = 'urn:oasis:names:tc:opendocument:xmlns:table:1.0'
$OFF = 'urn:oasis:names:tc:opendocument:xmlns:office:1.0'
$sheet = $xml.SelectSingleNode('//table:table', $ns)

function Get-CellValue($cell) {
  $type = $cell.GetAttribute('value-type', $OFF)
  switch ($type) {
    'float' { return $cell.GetAttribute('value', $OFF) }
    'percentage' { return $cell.GetAttribute('value', $OFF) }
    'date' { return $cell.GetAttribute('date-value', $OFF) }
    'time' { return $cell.GetAttribute('time-value', $OFF) }
    'boolean' { return $cell.GetAttribute('boolean-value', $OFF) }
  }
  $parts = @(); foreach ($p in $cell.ChildNodes) { if ($p.LocalName -eq 'p') { $parts += $p.InnerText } }
  return ($parts -join "`n")
}

$rows = New-Object Collections.Generic.List[object]
foreach ($row in $sheet.SelectNodes('.//table:table-row', $ns)) {
  $vals = New-Object Collections.Generic.List[string]
  foreach ($cell in $row.ChildNodes) {
    if ($cell.LocalName -ne 'table-cell' -and $cell.LocalName -ne 'covered-table-cell') { continue }
    $rep = 1; $r = $cell.GetAttribute('number-columns-repeated', $TBL); if ($r) { $rep = [int]$r }
    $v = Get-CellValue $cell
    if ($rep -gt 50) { $rep = 1 } # trailing empty cells
    for ($k = 0; $k -lt $rep; $k++) { $vals.Add([string]$v) }
  }
  if (($vals | Where-Object { $_ -ne '' }).Count -eq 0) { continue }
  $rows.Add($vals)
}
$head = $rows[0]
function Col([string]$name) {
  for ($i = 0; $i -lt $head.Count; $i++) { if ($head[$i].Trim() -like $name) { return $i } }
  throw "Column '$name' not found in the spreadsheet"
}
$cName = Col 'Names'; $cType = Col 'Movie*Series'; $cYear = Col 'Year'; $cLang = Col 'Language'
$cDone = Col 'Nokio Update*'; $cRate = Col 'Rating'; $cComm = Col 'Comments'
$cDate = Col 'Nokio Date'; $cTime = Col 'Nokio Time'; $cLink = Col 'Nokio Link'
function Cell($row, $i) { if ($i -lt $row.Count) { return $row[$i].Trim() } else { return '' } }

# ---------- poster cache ----------
$cache = @{}
if (Test-Path -LiteralPath $cachePath) {
  $j = [IO.File]::ReadAllText($cachePath, [Text.Encoding]::UTF8) | ConvertFrom-Json
  foreach ($p in $j.PSObject.Properties) { $cache[$p.Name] = [string]$p.Value }
}
function Get-Poster([string]$url) {
  try {
    $html = (Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 30 -UserAgent 'Mozilla/5.0').Content
    $m = [regex]::Match($html, '<meta property="og:image" content="([^"]+)"')
    if ($m.Success -and $m.Groups[1].Value -notmatch 'nokioapp\.com/og/') { return $m.Groups[1].Value }
    return ''
  } catch { return $null }
}

# ---------- build the list ----------
$movies = New-Object Collections.Generic.List[object]
$new = 0; $failed = 0; $skipped = 0
for ($i = 1; $i -lt $rows.Count; $i++) {
  $row = $rows[$i]
  if ((Cell $row $cDone) -ne 'Done') { continue }
  $link = Cell $row $cLink
  $m = [regex]::Match($link, 'nokioapp\.com/[a-z]+/([^/?#]+)')
  if (-not $m.Success) { Write-Host "  Skipped '$(Cell $row $cName)': no Nokio link" -ForegroundColor Yellow; $skipped++; continue }
  $slug = $m.Groups[1].Value
  if (-not $cache.ContainsKey($slug)) {
    Write-Host "  New: $(Cell $row $cName)"
    $p = Get-Poster $link
    if ($null -eq $p) { $failed++; $p = '' } else { $cache[$slug] = $p }
    $new++
  }
  $d = Cell $row $cDate; $t = Cell $row $cTime
  $added = ''
  try {
    $day = [datetime]::Parse(($d -split 'T')[0], $inv)
    $tm = [TimeSpan]::Zero
    if ($t -match '^PT(\d+)H(\d+)M([\d.]+)S$') { $tm = New-Object TimeSpan([int]$Matches[1], [int]$Matches[2], [int][double]::Parse($Matches[3], $inv)) }
    elseif ($t) { $tm = [TimeSpan]::Parse($t, $inv) }
    $added = $day.Add($tm).ToString('yyyy-MM-ddTHH:mm:ss', $inv)
  } catch { }
  $rate = 0.0; [void][double]::TryParse((Cell $row $cRate), [Globalization.NumberStyles]::Float, $inv, [ref]$rate)
  $year = 0; [void][int]::TryParse(((Cell $row $cYear) -split '\.')[0], [ref]$year)
  $poster = ''; if ($cache.ContainsKey($slug)) { $poster = $cache[$slug] }
  $movies.Add([pscustomobject][ordered]@{ n = (Cell $row $cName); t = (Cell $row $cType); y = $year; l = (Cell $row $cLang); r = $rate; c = (Cell $row $cComm); a = $added; u = $link; p = $poster })
}

# ---------- write ----------
$json = ConvertTo-Json -InputObject $movies.ToArray() -Compress -Depth 3
$stamp = (Get-Date).ToString('d MMM yyyy', $inv)
$out = "// The Movies Hub list. Made by update-movies.bat from the spreadsheet: don't edit by hand.`nwindow.MOVIES_UPDATED = `"$stamp`";`nwindow.MOVIES = $json;`n"
[IO.File]::WriteAllText((Join-Path $hub 'movies.js'), $out, $utf8)
$c = [ordered]@{}; foreach ($k in ($cache.Keys | Sort-Object)) { $c[$k] = $cache[$k] }
[IO.File]::WriteAllText($cachePath, (ConvertTo-Json -InputObject $c -Depth 2), $utf8)

$latest = ($movies | Where-Object { $_.a } | Sort-Object { $_.a } -Descending | Select-Object -First 1)
Write-Host ''
Write-Host "Done. The Movies Hub shows $($movies.Count) titles ($new new)." -ForegroundColor Green
if ($latest) { Write-Host "Most recently added on Nokio: $($latest.n) ($($latest.a.Replace('T', ' ')))" }
if ($failed) { Write-Host "$failed poster(s) could not be fetched (no internet?). Run this again later to fill them in." -ForegroundColor Yellow }
Write-Host 'Open movies\hub\index.html to check, then upload with GitHub Desktop (Commit, then Push origin).'
