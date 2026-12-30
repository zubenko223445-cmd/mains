$ErrorActionPreference = 'Stop'
$path = Join-Path $PSScriptRoot 'games.json'
$games = Get-Content $path -Raw -Encoding UTF8 | ConvertFrom-Json
function Normalize-Title([string]$name) {
  return [regex]::Replace($name.Normalize([Text.NormalizationForm]::FormKC).ToLowerInvariant(), '[^\p{L}\p{N}]', '')
}
$wanted = @{}
foreach ($game in $games) {
  if ($game.image) { continue }
  $key = Normalize-Title $game.name
  if (-not $wanted.ContainsKey($key)) { $wanted[$key] = @() }
  $wanted[$key] += $game
}
$count = 0
foreach ($country in @('us','gb','de','fr','br','ca','au','ru','jp','kr')) {
  try {
    $feed = (Invoke-WebRequest -Uri "https://itunes.apple.com/$country/rss/topfreeapplications/limit=200/genre=6014/json" -UseBasicParsing -TimeoutSec 30).Content | ConvertFrom-Json
    foreach ($entry in $feed.feed.entry) {
      $key = Normalize-Title $entry.'im:name'.label
      if (-not $wanted.ContainsKey($key)) { continue }
      $image = $entry.'im:image'[-1].label -replace '\d+x\d+bb', '600x600bb'
      if ($image -notmatch '^https://') { continue }
      foreach ($game in $wanted[$key]) {
        if ($game.image) { continue }
        $game.image = $image
        $game | Add-Member -NotePropertyName artStyle -NotePropertyValue 'icon' -Force
        $count++
      }
    }
    "$country complete"
  } catch { "$country unavailable" }
  Start-Sleep -Seconds 1
}
$json = ConvertTo-Json -InputObject @($games) -Depth 5 -Compress
[IO.File]::WriteAllText($path,$json,[Text.UTF8Encoding]::new($false))
"Additional mobile images: $count"
