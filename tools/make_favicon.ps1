# Browser-tab icons of the site: a white foil, tilted, on a slate-blue tile (the site's accent
# colour). Writes into static/:
#   favicon.svg            the icon most browsers use
#   favicon-32.png         for browsers without SVG icons
#   favicon.ico            16 and 32 px, for tools that only look for /favicon.ico
#   apple-touch-icon.png   180 px, a full square: iOS rounds the corners itself
#
#   powershell -File tools\make_favicon.ps1
param([string]$Out = (Join-Path $PSScriptRoot '..\static'))
Add-Type -AssemblyName System.Drawing
$slate = '#5878A6'
# Geometry on a 64-unit square: corner radius of the tile, half-length and half-thickness of the
# foil (thicker than the real 10 % so that it reads at 16 px), tilt in degrees.
$R = 14; $A = 23; $B = 6; $TILT = -28

$svg = @"
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="$R" fill="$slate"/>
  <ellipse cx="32" cy="32" rx="$A" ry="$B" transform="rotate($TILT 32 32)" fill="#fff"/>
</svg>
"@
[IO.File]::WriteAllText((Join-Path $Out 'favicon.svg'), $svg, (New-Object Text.UTF8Encoding $false))

# Drawn four times larger, then scaled down, for smooth edges.
function New-Icon([int]$size, [bool]$rounded) {
  $k = 4; $n = $size * $k; $s = $n / 64.0
  $big = New-Object Drawing.Bitmap $n, $n
  $g = [Drawing.Graphics]::FromImage($big); $g.SmoothingMode = 'AntiAlias'; $g.Clear([Drawing.Color]::Transparent)
  $tile = New-Object Drawing.SolidBrush ([Drawing.ColorTranslator]::FromHtml($slate))
  if ($rounded) {
    $d = 2 * $R * $s; $p = New-Object Drawing.Drawing2D.GraphicsPath
    $p.AddArc(0, 0, $d, $d, 180, 90); $p.AddArc($n - $d, 0, $d, $d, 270, 90)
    $p.AddArc($n - $d, $n - $d, $d, $d, 0, 90); $p.AddArc(0, $n - $d, $d, $d, 90, 90); $p.CloseFigure()
    $g.FillPath($tile, $p)
  } else { $g.FillRectangle($tile, 0, 0, $n, $n) }
  $g.TranslateTransform($n / 2, $n / 2); $g.RotateTransform($TILT)
  $g.FillEllipse([Drawing.Brushes]::White, [single](-$A * $s), [single](-$B * $s), [single](2 * $A * $s), [single](2 * $B * $s))
  $g.Dispose()
  $small = New-Object Drawing.Bitmap $size, $size
  $h = [Drawing.Graphics]::FromImage($small)
  $h.InterpolationMode = 'HighQualityBicubic'; $h.PixelOffsetMode = 'HighQuality'; $h.CompositingQuality = 'HighQuality'
  $h.DrawImage($big, 0, 0, $size, $size); $h.Dispose(); $big.Dispose()
  return $small
}
function Get-PngBytes($bmp) {
  $ms = New-Object IO.MemoryStream; $bmp.Save($ms, [Drawing.Imaging.ImageFormat]::Png)
  $b = $ms.ToArray(); $ms.Dispose(); $bmp.Dispose(); return , $b
}

[IO.File]::WriteAllBytes((Join-Path $Out 'favicon-32.png'), (Get-PngBytes (New-Icon 32 $true)))
[IO.File]::WriteAllBytes((Join-Path $Out 'apple-touch-icon.png'), (Get-PngBytes (New-Icon 180 $false)))

# favicon.ico: an icon directory holding two PNG images.
$images = @(@(16, (Get-PngBytes (New-Icon 16 $true))), @(32, (Get-PngBytes (New-Icon 32 $true))))
$ms = New-Object IO.MemoryStream; $w = New-Object IO.BinaryWriter $ms
$w.Write([UInt16]0); $w.Write([UInt16]1); $w.Write([UInt16]$images.Count)
$offset = 6 + 16 * $images.Count
foreach ($im in $images) {
  $w.Write([Byte]$im[0]); $w.Write([Byte]$im[0]); $w.Write([Byte]0); $w.Write([Byte]0)
  $w.Write([UInt16]1); $w.Write([UInt16]32); $w.Write([UInt32]$im[1].Length); $w.Write([UInt32]$offset)
  $offset += $im[1].Length
}
foreach ($im in $images) { $w.Write([byte[]]$im[1]) }
$w.Flush(); [IO.File]::WriteAllBytes((Join-Path $Out 'favicon.ico'), $ms.ToArray()); $w.Dispose()

Get-ChildItem $Out -File | Where-Object { $_.Name -match 'favicon|apple-touch' } | ForEach-Object { '{0,-22} {1,6} bytes' -f $_.Name, $_.Length }
