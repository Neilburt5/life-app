# Builds the PWA icon set from the Home logo (T61): the house mark without the word, on warm black.
# Usage (Windows PowerShell, no dependencies): powershell -File scripts/make-icons.ps1
# Input: design/logo-original.png (1254 px). Output: public/*.png, public/favicon.ico, design/logo-mark.png, design/icon-1024.png.
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System; using System.Drawing; using System.Drawing.Imaging; using System.Drawing.Drawing2D;
public static class HomeIcons {
  // Copies the artwork, turning the original's dark tile (and its gradient) into one flat background.
  public static Bitmap Art(Bitmap src, Rectangle r, Color bg, int thr) {
    var a = new Bitmap(r.Width, r.Height, PixelFormat.Format32bppArgb);
    for (int y = 0; y < r.Height; y++) for (int x = 0; x < r.Width; x++) {
      var c = src.GetPixel(r.X + x, r.Y + y); int s = c.R + c.G + c.B;
      if (s < thr) a.SetPixel(x, y, bg);
      else if (s < thr + 60) { double t = (s - thr) / 60.0; a.SetPixel(x, y, Color.FromArgb(255, (int)(bg.R + (c.R - bg.R) * t), (int)(bg.G + (c.G - bg.G) * t), (int)(bg.B + (c.B - bg.B) * t))); }
      else a.SetPixel(x, y, c);
    }
    return a;
  }
  public static Bitmap Compose(Bitmap art, int size, double widthFrac, Color bg) {
    var b = new Bitmap(size, size, PixelFormat.Format32bppArgb);
    using (var g = Graphics.FromImage(b)) {
      g.Clear(bg); g.InterpolationMode = InterpolationMode.HighQualityBicubic; g.PixelOffsetMode = PixelOffsetMode.HighQuality;
      double w = size * widthFrac, h = w * art.Height / art.Width;
      g.DrawImage(art, (float)((size - w) / 2), (float)((size - h) / 2), (float)w, (float)h);
    }
    return b;
  }
}
"@
$root = Split-Path -Parent $PSScriptRoot
$png = [System.Drawing.Imaging.ImageFormat]::Png
$src = [System.Drawing.Bitmap]::FromFile("$root\design\logo-original.png")
$bg = [System.Drawing.Color]::FromArgb(255, 15, 14, 12)   # dark --paper
$art = [HomeIcons]::Art($src, (New-Object System.Drawing.Rectangle 244, 215, 772, 595), $bg, 100)
$art.Save("$root\design\logo-mark.png", $png)
# [size, file, artwork width as a fraction of the icon]; maskable keeps the art inside the 80 % safe zone.
$set = @(@(64, 'public\pwa-64x64.png', 0.8), @(192, 'public\pwa-192x192.png', 0.8), @(512, 'public\pwa-512x512.png', 0.8),
  @(180, 'public\apple-touch-icon-180x180.png', 0.78), @(512, 'public\maskable-icon-512x512.png', 0.62), @(1024, 'design\icon-1024.png', 0.8))
foreach ($s in $set) { $b = [HomeIcons]::Compose($art, $s[0], $s[2], $bg); $b.Save("$root\$($s[1])", $png); $b.Dispose() }
# favicon.ico: one 48 px PNG inside an ICO container.
$fav = [HomeIcons]::Compose($art, 48, 0.88, $bg); $ms = New-Object System.IO.MemoryStream; $fav.Save($ms, $png); $data = $ms.ToArray()
$ico = New-Object System.IO.MemoryStream; $w = New-Object System.IO.BinaryWriter $ico
$w.Write([UInt16]0); $w.Write([UInt16]1); $w.Write([UInt16]1)
$w.Write([byte]48); $w.Write([byte]48); $w.Write([byte]0); $w.Write([byte]0); $w.Write([UInt16]1); $w.Write([UInt16]32)
$w.Write([UInt32]$data.Length); $w.Write([UInt32]22); $w.Write($data); $w.Flush()
[System.IO.File]::WriteAllBytes("$root\public\favicon.ico", $ico.ToArray())
$src.Dispose(); $art.Dispose(); $fav.Dispose()
"icons written"
