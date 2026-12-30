$ErrorActionPreference = 'Stop'
$steam = @{0=570;3=1245620;5=1086940;8=578080;9=990080;10=1174180;11=381210;12=252950;13=2357570;14=730;15=271590;16=230410;17=1172470;18=252490;21=105600;22=292030}
$sources = @{
  1='https://cdn2.unrealengine.com/links-admin-FNBR_0308_Winterfest_2026_BR_DiscoverTile_480x270-d13d97e5.jpg'
  2='https://upload-os-bbs.hoyolab.com/upload/2022/06/26/1015537/9a96e17af181d536058369d479278a42_2728769624674992579.jpg'
  4='https://www.minecraft.net/content/dam/minecraftnet/games/minecraft/key-art/NewKeyArt_Header.jpg'
  6='https://fastcdn.hoyoverse.com/mi18n/hkrpg_global/m20261207hy2iaujbpc/upload/bb0d7ea5c686f73e521e9ed423050034_1241399578080464526.jpg'
  7='https://cmsassets.rgpub.io/sanity/images/dsfx7636/news_live/43c58d61876c43b6cbb6b87165efbf17c148ad01-1920x1080.jpg'
  19='https://images.rbxcdn.com/5348266ea6c5e67b19d6a814cbbb70f6.jpg'
  20='https://blz-contentstack-images.akamaized.net/v3/assets/blt9c12f249ac15c7ec/bltb5a24e5ab1e2cfb0/6a88e3589b942efdb6f74110/wow-thumbnail-homepage.jpg'
  23='https://cmsassets.rgpub.io/sanity/images/dsfx7636/news/565197caf987af4e4da307df6e2b235a28714736-837x469.jpg'
}
Add-Type -AssemblyName System.Drawing
foreach ($i in 0..23) {
  $url = if ($steam.ContainsKey($i)) { 'https://cdn.cloudflare.steamstatic.com/steam/apps/' + $steam[$i] + '/library_hero.jpg' } else { $sources[$i] }
  try {
    $response = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 30
    $stream = [System.IO.MemoryStream]::new([byte[]]$response.Content)
    $image = [System.Drawing.Image]::FromStream($stream)
    if ($image.Width -lt 400) { throw 'Image too small' }
    $width = [Math]::Min(1440,$image.Width)
    $height = [int]($image.Height * $width / $image.Width)
    $bitmap = [System.Drawing.Bitmap]::new($width,$height)
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.DrawImage($image,0,0,$width,$height)
    $bitmap.Save((Join-Path $PSScriptRoot ('assets/cover-' + $i + '.jpg')),[System.Drawing.Imaging.ImageFormat]::Jpeg)
    "$i OK ${width}x${height}"
    $graphics.Dispose(); $bitmap.Dispose(); $image.Dispose(); $stream.Dispose()
  } catch { "$i FAILED" }
}
