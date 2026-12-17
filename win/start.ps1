# Starts Rage Prompt: the Start menu and desktop shortcuts run this. It sits beside app\, not inside it, so it still works
# if an update ever stopped halfway: then app\ is missing, the copy from before the update is put back, and the app starts.
$Dir = $PSScriptRoot
if (-not (Test-Path -LiteralPath (Join-Path $Dir 'app\server.mjs')) -and (Test-Path -LiteralPath (Join-Path $Dir 'app.previous\server.mjs'))) {
  Remove-Item -Recurse -Force -LiteralPath (Join-Path $Dir 'app') -ErrorAction SilentlyContinue
  Move-Item -LiteralPath (Join-Path $Dir 'app.previous') -Destination (Join-Path $Dir 'app')
}
& (Join-Path $Dir 'app\win\launch.ps1')
