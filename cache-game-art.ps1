$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$path = Join-Path $PSScriptRoot 'games.json'
$games = Get-Content $path -Raw -Encoding UTF8 | ConvertFrom-Json
$dir = Join-Path $PSScriptRoot 'assets/art'
[IO.Directory]::CreateDirectory($dir) | Out-Null
$worker = {
  param($game, $directory)
  $ErrorActionPreference = 'Stop'
  Add-Type -AssemblyName System.Drawing
  $target = Join-Path $directory ("$($game.id).jpg")
  if (Test-Path $target) { return @{ id = $game.id; ok = $true } }
  foreach ($url in @($game.image, $game.imageFallback)) {
    if (-not $url -or $url -notmatch '^https://') { continue }
    try {
      $response = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 25
      $stream = [IO.MemoryStream]::new([byte[]]$response.Content)
      $image = [Drawing.Image]::FromStream($stream)
      $scale = [Math]::Min(1.0, 1200.0 / [Math]::Max($image.Width, $image.Height))
      $width = [Math]::Max(1, [int]($image.Width * $scale))
      $height = [Math]::Max(1, [int]($image.Height * $scale))
      $bitmap = [Drawing.Bitmap]::new($width, $height)
      $graphics = [Drawing.Graphics]::FromImage($bitmap)
      $graphics.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
      $graphics.Clear([Drawing.Color]::FromArgb(22, 20, 40))
      $graphics.DrawImage($image, 0, 0, $width, $height)
      $encoder = [Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
      $parameters = [Drawing.Imaging.EncoderParameters]::new(1)
      $parameters.Param[0] = [Drawing.Imaging.EncoderParameter]::new([Drawing.Imaging.Encoder]::Quality, [long]82)
      $bitmap.Save($target, $encoder, $parameters)
      $parameters.Dispose(); $graphics.Dispose(); $bitmap.Dispose(); $image.Dispose(); $stream.Dispose()
      return @{ id = $game.id; ok = $true; icon = [bool]($game.storeUrl -and $url -eq $game.imageFallback) }
    } catch { }
  }
  return @{ id = $game.id; ok = $false }
}
$pool = [System.Management.Automation.Runspaces.RunspaceFactory]::CreateRunspacePool(1, 8)
$pool.Open()
$targets = @($games | Where-Object { $_.image -match '^https://' })
$done = 0; $failed = 0
for ($start = 0; $start -lt $targets.Count; $start += 16) {
  $batch = @()
  foreach ($game in $targets | Select-Object -Skip $start -First 16) {
    $ps = [PowerShell]::Create()
    $ps.RunspacePool = $pool
    $null = $ps.AddScript($worker.ToString()).AddArgument($game).AddArgument($dir)
    $batch += @{ ps = $ps; handle = $ps.BeginInvoke() }
  }
  foreach ($job in $batch) {
    try {
      $result = $job.ps.EndInvoke($job.handle)[0]
      if ($result.ok) {
        $game = $games | Where-Object { $_.id -eq $result.id } | Select-Object -First 1
        $game.image = "assets/art/$($result.id).jpg"
        if ($result.icon) { $game | Add-Member -NotePropertyName artStyle -NotePropertyValue 'icon' -Force }
        $game.PSObject.Properties.Remove('imageFallback')
        $done++
      } else { $failed++ }
    } catch { $failed++ }
    finally { $job.ps.Dispose() }
  }
  "Cached $done; failed $failed; total $($targets.Count)"
}
$pool.Close(); $pool.Dispose()
$json = ConvertTo-Json -InputObject @($games) -Depth 5 -Compress
[IO.File]::WriteAllText($path,$json,[Text.UTF8Encoding]::new($false))
