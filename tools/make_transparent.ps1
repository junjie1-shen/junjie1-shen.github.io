# Turns the white background of a picture into transparency ("colour to alpha"): every pixel is
# read as a mix of white and a colour, and becomes that colour with the matching opacity. On a
# white background the result looks exactly like the original; on anything else the figure lies
# on it as if printed there, with clean edges. Writes a PNG.
#
#   powershell -File tools\make_transparent.ps1 -In <picture> [-Out <png>]
#
# Used for the pictures at the top of the research and publication pages (featured.png), so that
# the glass panel shows through their background by day (by night the page puts a light plate
# behind them, see .featured-image in assets/css/base.css). The research covers come out of their
# own tools (make_power_cover.py, make_wake_cover.ps1) on white: run this on them afterwards.
param(
  [Parameter(Mandatory = $true)][string]$In,
  [string]$Out
)
if (-not $Out) { $Out = [IO.Path]::ChangeExtension($In, '.png') }
Add-Type -AssemblyName System.Drawing
if (-not ('ColourToAlpha' -as [type])) {
  Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
public static class ColourToAlpha {
  public static void Run(string src, string dst) {
    Bitmap bmp;
    using (var original = new Bitmap(src)) {
      bmp = original.Clone(new Rectangle(0, 0, original.Width, original.Height), PixelFormat.Format32bppArgb);
    }
    using (bmp) {
      var data = bmp.LockBits(new Rectangle(0, 0, bmp.Width, bmp.Height), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
      int n = data.Stride * data.Height;
      var px = new byte[n];
      Marshal.Copy(data.Scan0, px, 0, n);
      for (int i = 0; i < n; i += 4) {                 // B, G, R, A
        int b = px[i], g = px[i + 1], r = px[i + 2], a0 = px[i + 3];
        int m = Math.Min(r, Math.Min(g, b));           // the white in this pixel
        int a = 255 - m;                               // what is left is the colour, this opaque
        if (a == 0) { px[i] = px[i + 1] = px[i + 2] = 255; px[i + 3] = 0; continue; }
        px[i]     = (byte)((b - m) * 255 / a);
        px[i + 1] = (byte)((g - m) * 255 / a);
        px[i + 2] = (byte)((r - m) * 255 / a);
        px[i + 3] = (byte)(a * a0 / 255);
      }
      Marshal.Copy(px, 0, data.Scan0, n);
      bmp.UnlockBits(data);
      bmp.Save(dst, ImageFormat.Png);
    }
  }
}
'@
}
$src = (Resolve-Path $In).Path
$dst = [IO.Path]::GetFullPath($Out)
$tmp = "$dst.tmp.png"
[ColourToAlpha]::Run($src, $tmp)
Move-Item -Force $tmp $dst
"{0} -> {1} ({2:N0} KB)" -f (Split-Path $src -Leaf), (Split-Path $dst -Leaf), ((Get-Item $dst).Length / 1KB)
