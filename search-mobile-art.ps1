$ErrorActionPreference = 'Stop'
$path = Join-Path $PSScriptRoot 'games.json'
$games = Get-Content $path -Raw -Encoding UTF8 | ConvertFrom-Json
function Normalize-Title([string]$name) {
  return [regex]::Replace($name.Replace('™','').Replace('®','').Normalize([Text.NormalizationForm]::FormKC).ToLowerInvariant(), '[^\p{L}\p{N}]', '')
}
function Save-Games {
  $json = ConvertTo-Json -InputObject @($games) -Depth 5 -Compress
  [IO.File]::WriteAllText($path,$json,[Text.UTF8Encoding]::new($false))
}
$targets = @($games | Where-Object { -not $_.image })
$matched = 0; $checked = 0
foreach ($game in $targets) {
  try {
    $url = 'https://itunes.apple.com/search?entity=software&limit=8&country=us&term=' + [uri]::EscapeDataString($game.name)
    $response = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 25
    $results = ($response.Content | ConvertFrom-Json).results
    $key = Normalize-Title $game.name
    $match = $results | Where-Object { (Normalize-Title $_.trackName) -eq $key } | Select-Object -First 1
    if (-not $match -and $key.Length -ge 6) {
      $match = $results | Where-Object {
        $_.primaryGenreId -eq 6014 -and $_.trackName -match ('^' + [regex]::Escape($game.name) + '\s*:')
      } | Select-Object -First 1
    }
    if ($match -and $match.artworkUrl512) {
      $screen = $match.screenshotUrls | Where-Object {
        $_ -match '/(\d+)x(\d+)bb' -and [int]$Matches[1] -gt [int]$Matches[2]
      } | Select-Object -First 1
      if ($screen) {
        $game.image = $screen -replace '/\d+x\d+bb', '/1200x675bb'
      } else {
        $game.image = $match.artworkUrl512
        $game | Add-Member -NotePropertyName artStyle -NotePropertyValue 'icon' -Force
      }
      $game | Add-Member -NotePropertyName imageFallback -NotePropertyValue $match.artworkUrl512 -Force
      $game | Add-Member -NotePropertyName storeUrl -NotePropertyValue $match.trackViewUrl -Force
      $matched++
    }
  } catch {
    if ($_.Exception.Message -match '429') { Save-Games; throw 'App Store rate limit reached. Progress saved.' }
  }
  $checked++
  if ($checked % 25 -eq 0) { Save-Games; "Checked $checked / $($targets.Count); matched $matched" }
  Start-Sleep -Milliseconds 3300
}
Save-Games
"Checked $checked; matched $matched"
