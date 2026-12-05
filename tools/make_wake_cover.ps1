# Cover of the "Wake prediction" research card.
#
#   powershell -File tools\make_wake_cover.ps1 -Still <near_foil_gap_f0.15h1.00a75_21.png> [-Out <png>] [-Region coral|ink]
#
# The still comes from the research machine (academic_homepage/tools/stills/, made there by
# still_near_foil_gap.py): the simulation above the prediction, both in the window
# x = -1.5 .. 7.5 c, y = -2.5 .. 2.5 c. The wake model covers x = 0.5 .. 7.5 c and more than the
# height shown, so its region is everything to the right of 0.5 c.
#
# Layout on a 1800 x 1200 canvas (the card shows the middle 74 % of the height and zooms by 1.1
# on hover): two frames side by side, centred on the canvas; in each the label centred above the
# field, the model's region outlined on the field, and its two limits written under it.
param(
  [Parameter(Mandatory = $true)][string]$Still,
  [string]$Out = (Join-Path $PSScriptRoot '..\content\research\wake-prediction\featured.png'),
  [ValidateSet('coral', 'ink')][string]$Region = 'coral'
)
Add-Type -AssemblyName System.Drawing
function Rect($x, $y, $w, $h) { New-Object System.Drawing.Rectangle ([int]$x), ([int]$y), ([int]$w), ([int]$h) }
function RoundRect($x, $y, $w, $h, $rad) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath; $d = 2 * $rad
  $p.AddArc($x, $y, $d, $d, 180, 90); $p.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $p.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90); $p.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $p.CloseFigure(); return $p
}
$W = 1800; $H = 1200
$XL = -1.5; $XR = 7.5; $XM = 0.5                       # window and start of the model's region, in chords
$slate = [System.Drawing.ColorTranslator]::FromHtml('#5878A6'); $ink = [System.Drawing.ColorTranslator]::FromHtml('#22304a')
$coral = [System.Drawing.ColorTranslator]::FromHtml('#F4A7AE')

$s = [System.Drawing.Image]::FromFile((Resolve-Path $Still))
$b = New-Object System.Drawing.Bitmap $W, $H; $g = [System.Drawing.Graphics]::FromImage($b); $g.Clear([System.Drawing.Color]::White)
$g.InterpolationMode = 'HighQualityBicubic'; $g.SmoothingMode = 'AntiAlias'; $g.PixelOffsetMode = 'HighQuality'; $g.TextRenderingHint = 'AntiAliasGridFit'
$frame = New-Object System.Drawing.Pen $slate, 3
if ($Region -eq 'coral') { $box = New-Object System.Drawing.Pen $coral, 5 }
else { $box = New-Object System.Drawing.Pen $ink, 3; $box.DashPattern = [single[]](4, 3) }
$title = New-Object System.Drawing.Font 'Georgia', 50, ([System.Drawing.FontStyle]::Regular), ([System.Drawing.GraphicsUnit]::Pixel)
# the limits in Times New Roman (Georgia's old-style 0 reads as a letter o), the c in italics
$num = New-Object System.Drawing.Font 'Times New Roman', 34, ([System.Drawing.FontStyle]::Regular), ([System.Drawing.GraphicsUnit]::Pixel)
$ital = New-Object System.Drawing.Font 'Times New Roman', 34, ([System.Drawing.FontStyle]::Italic), ([System.Drawing.GraphicsUnit]::Pixel)
$text = New-Object System.Drawing.SolidBrush $ink
$centre = New-Object System.Drawing.StringFormat; $centre.Alignment = 'Center'; $centre.LineAlignment = 'Center'
$typo = [System.Drawing.StringFormat]::GenericTypographic
function Draw-Chords($value, $x, $y, [switch]$EndAt) {
  $w1 = $g.MeasureString($value, $num, 1000, $typo).Width; $w2 = $g.MeasureString('c', $ital, 1000, $typo).Width
  $start = if ($EndAt) { $x - $w1 - $w2 - 2 } else { $x }
  $g.DrawString($value, $num, $text, [single]$start, [single]$y, $typo)
  $g.DrawString('c', $ital, $text, [single]($start + $w1 + 1), [single]$y, $typo)
}

$x0 = 96; $gap = 36; $bw = [int](($W - 2 * $x0 - $gap) / 2)
$pad = 16; $head = 78; $foot = 50
$pw = $bw - 2 * $pad; $ph = [int][math]::Round($pw * 5 / 9)
$bh = $pad + $head + $ph + $foot + 6; $by = [int](($H - $bh) / 2)
$panels = @(
  @{ x = $x0; label = 'Simulation'; src = (Rect 58 106 874 483) },
  @{ x = $x0 + $bw + $gap; label = 'Prediction'; src = (Rect 48 648 894 495) })
foreach ($p in $panels) {
  $fx = $p.x + $pad; $fy = $by + $pad + $head
  $g.DrawImage($s, (Rect $fx $fy $pw $ph), $p.src, [System.Drawing.GraphicsUnit]::Pixel)
  # the still marks 0.5 c in the prediction with a thin dashed line: the outline below replaces it
  $rx = $fx + [int][math]::Round($pw * ($XM - $XL) / ($XR - $XL)); $rw = $fx + $pw - $rx
  if ($p.label -eq 'Prediction') { $white = New-Object System.Drawing.Pen ([System.Drawing.Color]::White), 5; $g.DrawLine($white, $rx, $fy, $rx, $fy + $ph); $white.Dispose() }
  $g.DrawRectangle($box, $rx, $fy, $rw, $ph)
  $g.DrawString($p.label, $title, $text, (New-Object System.Drawing.RectangleF ([single]$p.x), ([single]($by + 8)), ([single]$bw), ([single]($pad + $head - 8))), $centre)
  Draw-Chords '0.5' ($rx - 2) ($fy + $ph + 9)
  Draw-Chords '7.5' ($rx + $rw + 2) ($fy + $ph + 9) -EndAt
  $path = RoundRect $p.x $by $bw $bh 12; $g.DrawPath($frame, $path); $path.Dispose()
}
$g.Dispose(); $s.Dispose()
$b.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png); $b.Dispose()
"wake cover: frames $bw x $bh at y $by, field $pw x $ph, region outline $Region -> $Out"
