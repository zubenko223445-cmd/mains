$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$output = Join-Path $PSScriptRoot 'brand/overlays'
[IO.Directory]::CreateDirectory($output) | Out-Null
$brand = 'ЛутМаркет'
$subtitle = 'Игровой маркетплейс'
$layouts = @(
  @{ name='tiktok'; w=1080; h=1920; x=64; y=1410; badge=760 },
  @{ name='youtube'; w=1920; h=1080; x=72; y=880; badge=580 },
  @{ name='twitch'; w=1920; h=1080; x=42; y=36; badge=420 }
)
function Make-RoundedPath($width, $height, $radius) {
  $path = [Drawing.Drawing2D.GraphicsPath]::new()
  $d = $radius * 2
  $path.AddArc(0,0,$d,$d,180,90)
  $path.AddArc(($width-$d),0,$d,$d,270,90)
  $path.AddArc(($width-$d),($height-$d),$d,$d,0,90)
  $path.AddArc(0,($height-$d),$d,$d,90,90)
  $path.CloseFigure()
  return $path
}
function Make-Points($coordinates) {
  $points = [Collections.Generic.List[Drawing.PointF]]::new()
  foreach ($pair in $coordinates.Split(' ')) {
    $xy = $pair.Split(',')
    $points.Add([Drawing.PointF]::new([single]$xy[0],[single]$xy[1]))
  }
  return $points.ToArray()
}
function Solid($hex) { return [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml($hex)) }
$template = @'
<svg xmlns="http://www.w3.org/2000/svg" width="__W__" height="__H__" viewBox="0 0 __W__ __H__">
<defs>
  <linearGradient id="panel" x2="1" y2="1"><stop stop-color="#221b42"/><stop offset="1" stop-color="#433080"/></linearGradient>
  <linearGradient id="mark" x2="1" y2="1"><stop stop-color="#b49aff"/><stop offset="1" stop-color="#6341e7"/></linearGradient>
</defs>
__BORDER__
<g transform="translate(__X__ __Y__) scale(__S__)">
  <rect x="2" y="4" width="556" height="106" rx="25" fill="#0e0a20" opacity=".35"/>
  <rect width="556" height="104" rx="25" fill="url(#panel)" stroke="#ad98ff" stroke-opacity=".7" stroke-width="2"/>
  <rect x="12" y="12" width="80" height="80" rx="24" fill="url(#mark)"/>
  <path d="m52 24 25 14v26L52 79 27 64V38Z" fill="#33215e" fill-opacity=".4" stroke="white" stroke-width="3" stroke-linejoin="round"/>
  <path d="m27 38 25 15 25-15M52 53v26" fill="none" stroke="white" stroke-width="3" stroke-linejoin="round"/>
  <path d="m39 40 13-8 13 8-13 7Z" fill="#e6dfff"/>
  <text x="108" y="49" fill="#fff" font-family="Segoe UI,Arial,sans-serif" font-size="39" font-weight="700">__BRAND__</text>
  <text x="110" y="79" fill="#d1c4ff" font-family="Segoe UI,Arial,sans-serif" font-size="21">__SUB__</text>
  <path d="m511 24 23 16-23 16-23-16Z" fill="#b59eff" opacity=".8"/>
  <path d="m488 49 23 16 23-16" fill="none" stroke="#b59eff" stroke-width="3" opacity=".6"/>
</g>
</svg>
'@
foreach ($layout in $layouts) {
  $scale = $layout.badge / 560.0
  $scaleText = $scale.ToString('0.######',[Globalization.CultureInfo]::InvariantCulture)
  $border = if ($layout.name -eq 'twitch') { '<path d="M0 0h240v4H4v100H0ZM1680 1076h236V976h4v104h-240Z" fill="#8f73ff"/>' } else { '' }
  $svg = $template.Replace('__W__',"$($layout.w)").Replace('__H__',"$($layout.h)").Replace('__X__',"$($layout.x)").Replace('__Y__',"$($layout.y)").Replace('__S__',$scaleText).Replace('__BRAND__',$brand).Replace('__SUB__',$subtitle).Replace('__BORDER__',$border)
  [IO.File]::WriteAllText((Join-Path $output "$($layout.name).svg"),$svg,[Text.UTF8Encoding]::new($false))
  $bitmap = [Drawing.Bitmap]::new($layout.w,$layout.h,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [Drawing.Graphics]::FromImage($bitmap)
  $g.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.TextRenderingHint = [Drawing.Text.TextRenderingHint]::AntiAlias
  $g.Clear([Drawing.Color]::Transparent)
  if ($layout.name -eq 'twitch') {
    $line = [Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml('#8f73ff'),4)
    $g.DrawLines($line,(Make-Points '0,100 0,0 240,0'))
    $g.DrawLines($line,(Make-Points '1680,1078 1918,1078 1918,976'))
    $line.Dispose()
  }
  $matrix = [Drawing.Drawing2D.Matrix]::new([single]$scale,0,0,[single]$scale,[single]$layout.x,[single]$layout.y)
  $g.Transform = $matrix
  $panel = Make-RoundedPath 556 104 25
  $gradient = [Drawing.Drawing2D.LinearGradientBrush]::new([Drawing.Rectangle]::new(0,0,556,104),[Drawing.ColorTranslator]::FromHtml('#221b42'),[Drawing.ColorTranslator]::FromHtml('#433080'),45)
  $g.FillPath($gradient,$panel)
  $stroke = [Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml('#ad98ff'),2)
  $g.DrawPath($stroke,$panel)
  $g.TranslateTransform(12,12)
  $mark = Make-RoundedPath 80 80 24
  $markBrush = [Drawing.Drawing2D.LinearGradientBrush]::new([Drawing.Rectangle]::new(0,0,80,80),[Drawing.ColorTranslator]::FromHtml('#b49aff'),[Drawing.ColorTranslator]::FromHtml('#6341e7'),45)
  $g.FillPath($markBrush,$mark)
  $whitePen = [Drawing.Pen]::new([Drawing.Color]::White,3)
  $whitePen.LineJoin = [Drawing.Drawing2D.LineJoin]::Round
  $g.DrawPolygon($whitePen,(Make-Points '40,12 65,26 65,52 40,67 15,52 15,26'))
  $g.DrawLines($whitePen,(Make-Points '15,26 40,41 65,26'))
  $g.DrawLine($whitePen,40,41,40,67)
  $light = Solid '#e6dfff'
  $g.FillPolygon($light,(Make-Points '27,28 40,20 53,28 40,35'))
  $g.Transform = $matrix
  $font = [Drawing.Font]::new('Segoe UI',39,[Drawing.FontStyle]::Bold,[Drawing.GraphicsUnit]::Pixel)
  $small = [Drawing.Font]::new('Segoe UI',21,[Drawing.FontStyle]::Regular,[Drawing.GraphicsUnit]::Pixel)
  $white = Solid '#ffffff'
  $muted = Solid '#d1c4ff'
  $g.DrawString($brand,$font,$white,106,0)
  $g.DrawString($subtitle,$small,$muted,108,50)
  $accent = Solid '#b59eff'
  $g.FillPolygon($accent,(Make-Points '511,24 534,40 511,56 488,40'))
  $g.DrawLines($stroke,(Make-Points '488,49 511,65 534,49'))
  $bitmap.Save((Join-Path $output "$($layout.name).png"),[Drawing.Imaging.ImageFormat]::Png)
  foreach ($item in @($accent,$muted,$white,$small,$font,$light,$whitePen,$markBrush,$mark,$stroke,$gradient,$panel,$matrix,$g,$bitmap)) { $item.Dispose() }
  "$($layout.name) created"
}
