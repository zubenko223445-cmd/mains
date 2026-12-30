param([string[]]$Stores = @('steam','epic','psn','xbox','nintendo'))
$ErrorActionPreference = 'Stop'
$gamesPath = Join-Path $PSScriptRoot 'games.json'
$games = Get-Content $gamesPath -Raw -Encoding UTF8 | ConvertFrom-Json
function Normalize-Title([string]$name) {
  return [regex]::Replace($name.Normalize([Text.NormalizationForm]::FormKC).ToLowerInvariant(), '[^\p{L}\p{N}]', '')
}
$wanted = @{}
foreach ($game in $games) {
  if ($game.id -ge 24) {
    $key = Normalize-Title $game.name
    if (-not $wanted.ContainsKey($key)) { $wanted[$key] = @() }
    $wanted[$key] += $game
  }
}
$base = 'https://raw.githubusercontent.com/Ephellon/game-store-catalog/main'
foreach ($store in $Stores) {
  foreach ($letter in 'a','b','c','d','e','f','g','h','i','j','k','l','m','n','o','p','q','r','s','t','u','v','w','x','y','z','_') {
    try {
      $response = Invoke-WebRequest -Uri "$base/$store/$letter.json" -UseBasicParsing -TimeoutSec 60
      $entries = $response.Content | ConvertFrom-Json
      foreach ($entry in $entries) {
        if ($entry.type -notin @('game','software','application') -or -not $entry.name -or -not $entry.image) { continue }
        $key = Normalize-Title $entry.name
        if (-not $wanted.ContainsKey($key)) { continue }
        foreach ($game in $wanted[$key]) {
          if ($game.image) { continue }
          if ($store -eq 'steam' -and $entry.uuid -match '^\d+$') {
            $game.image = "https://cdn.cloudflare.steamstatic.com/steam/apps/$($entry.uuid)/library_hero.jpg"
            $game | Add-Member -NotePropertyName imageFallback -NotePropertyValue $entry.image -Force
          } elseif ($entry.image -match '^https://') {
            $game.image = $entry.image
          }
        }
      }
      "$store/$letter complete"
    } catch { "$store/$letter unavailable" }
  }
}
$json = ConvertTo-Json -InputObject @($games) -Depth 5 -Compress
[IO.File]::WriteAllText($gamesPath,$json,[Text.UTF8Encoding]::new($false))
"Artwork mapped: $(@($games | Where-Object { $_.image }).Count) of $($games.Count)"
