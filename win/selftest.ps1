# The Windows self-test. Non-interactive; run on a clean Windows (the CI runner) after `node win/pack.mjs`:
#   powershell -ExecutionPolicy Bypass -File win\selftest.ps1
# It installs from a local stand-in for the website, starts the app, drives it (win\test\api.mjs), takes screenshots in
# Edge (win\test\shots.mjs, if playwright-core is installed), updates it, rolls back a broken update, lets the window close,
# and uninstalls. Everything it writes is in win\test\out (pictures, logs) or the runner's own user folders.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$Repo = Split-Path -Parent $PSScriptRoot
$Out = Join-Path $PSScriptRoot 'test\out'; $SiteDir = Join-Path $Out 'site'
$Dir = Join-Path $env:LOCALAPPDATA 'Rage Prompt'
$Port = 4180; $SitePort = 8765; $Site = "http://127.0.0.1:$SitePort"
$tar = Join-Path $env:SystemRoot 'System32\tar.exe'
$ps = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$t0 = Get-Date
function Step($t) { Write-Host ("`n== {0} ({1:n0}s)" -f $t, ((Get-Date) - $t0).TotalSeconds) }
function Check($cond, $what) { if (-not $cond) { throw "FAIL: $what" }; Write-Host "ok   $what" }
function Up { try { (Invoke-WebRequest -UseBasicParsing -Uri "http://127.0.0.1:$Port/" -TimeoutSec 2).StatusCode -eq 200 } catch { $false } }
function Wait-Until($what, $secs, [scriptblock]$cond) { for ($i = 0; $i -lt $secs * 2; $i++) { if (& $cond) { Write-Host "ok   $what"; return }; Start-Sleep -Milliseconds 500 }; throw "FAIL: $what (waited $secs s)" }
function Invoke-AppNode { & (Join-Path $Dir 'node\node.exe') @args; if ($LASTEXITCODE) { throw "FAIL: node $($args -join ' ')" } }

function Save-Logs { foreach ($f in @('log.txt', 'log-engine.txt', 'log-errors.txt')) { $s = Join-Path $Dir $f; if (Test-Path $s) { Copy-Item $s (Join-Path $Out "app-$f") -Force } } }
if (Test-Path $Out) { Remove-Item -Recurse -Force $Out }
New-Item -ItemType Directory -Force -Path (Join-Path $SiteDir 'download') | Out-Null
$version = (Get-Content (Join-Path $Repo 'VERSION') -Raw).Trim()
$feed = Get-Content (Join-Path $Repo 'win\out\feed-win.json') -Raw | ConvertFrom-Json

# The stand-in site: the packed installer and app, and a feed with nothing newer yet.
Copy-Item (Join-Path $Repo 'win\out\install.ps1') $SiteDir
Copy-Item (Join-Path $Repo 'win\out\rageprompt-win.zip') (Join-Path $SiteDir 'download')
function Set-Feed($v, $zip) {
  $sha = (Get-FileHash -Algorithm SHA256 $zip).Hash.ToLower(); $name = "rageprompt-win-$v.zip"
  Copy-Item $zip (Join-Path $SiteDir "download\$name") -Force
  $f = @{ version = $v; date = (Get-Date -Format 'yyyy-MM-dd'); notes = @("Self-test $v"); platforms = @{ win = @{ url = "$Site/download/$name"; sha256 = $sha; size = (Get-Item $zip).Length; node = $feed.win.node } } }
  [IO.File]::WriteAllText((Join-Path $SiteDir 'version.json'), ($f | ConvertTo-Json -Depth 6))
}
[IO.File]::WriteAllText((Join-Path $SiteDir 'version.json'), (@{ version = $version; platforms = @{} } | ConvertTo-Json))
$siteProc = Start-Process -FilePath (Get-Command node.exe -CommandType Application | Select-Object -First 1).Source -ArgumentList @("`"$(Join-Path $PSScriptRoot 'test\site.mjs')`"", "`"$SiteDir`"", $SitePort) -PassThru -NoNewWindow -RedirectStandardOutput (Join-Path $Out 'site-log.txt') -RedirectStandardError (Join-Path $Out 'site-errors.txt')
$launcher = $null
try {
  Wait-Until 'the stand-in site is up' 15 { try { (Invoke-WebRequest -UseBasicParsing "$Site/install.ps1" -TimeoutSec 2).StatusCode -eq 200 } catch { $false } }

  Step 'Install, the way a player does (irm | iex)'
  $env:RAGE_SITE = $Site; $env:RAGE_NO_OPEN = '1'
  Invoke-RestMethod "$Site/install.ps1" | Invoke-Expression
  Remove-Item Env:RAGE_NO_OPEN
  Check (Test-Path (Join-Path $Dir 'app\server.mjs')) 'the app is in %LOCALAPPDATA%\Rage Prompt\app'
  Check ((& (Join-Path $Dir 'node\node.exe') -v) -eq "v$($feed.win.node.version)") "Node $($feed.win.node.version) is installed"
  Check ((& (Join-Path $Dir 'mingit\cmd\git.exe') --version) -match '^git version') 'the bundled Git runs'
  Check (Test-Path (Join-Path ([Environment]::GetFolderPath('Programs')) 'Rage Prompt.lnk')) 'Start menu shortcut'
  Check (Test-Path (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Rage Prompt.lnk')) 'desktop shortcut'
  $reg = Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\RagePrompt'
  Check ($reg.DisplayVersion -eq $version -and $reg.UninstallString -like '*uninstall.ps1*') "listed in Settings > Apps as $($reg.DisplayName) $($reg.DisplayVersion)"

  Step 'Start it from the shortcut command (no window on CI)'
  $copies = Join-Path $env:USERPROFILE 'rp-selftest-copies'; New-Item -ItemType Directory -Force $copies | Out-Null
  $env:RAGE_NO_WINDOW = '1'; $env:RAGE_TEST_REVEAL = '1'; $env:RAGE_TEST_PICK = $copies; $env:RAGE_TEST_KEY_ECHO = $Site
  $lnk = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path ([Environment]::GetFolderPath('Programs')) 'Rage Prompt.lnk'))
  $launcher = Start-Process -FilePath $lnk.TargetPath -ArgumentList $lnk.Arguments -WorkingDirectory $lnk.WorkingDirectory -PassThru -WindowStyle Hidden
  Wait-Until 'the app answers on localhost' 60 { Up }

  Step 'Drive the app'
  Invoke-AppNode (Join-Path $PSScriptRoot 'test\api.mjs') $Dir $Port $Site

  Step 'Screenshots in Edge'
  if (Test-Path (Join-Path $PSScriptRoot 'test\node_modules\playwright-core')) { Invoke-AppNode (Join-Path $PSScriptRoot 'test\shots.mjs') $Port $Out }
  elseif ($env:CI) { throw 'playwright-core is missing in win\test, so no screenshots were taken' } # on CI the screenshots must never quietly go missing
  else { Write-Host 'skipped: playwright-core is not installed in win\test' }

  Step 'Update to the next version, from the update note'
  $p = $version.Split('.'); $next = "$($p[0]).$($p[1]).$([int]$p[2] + 1)"; $broken = "$($p[0]).$($p[1]).$([int]$p[2] + 2)"
  function Make-Package($v, [scriptblock]$change) {
    $w = Join-Path $Out "pkg-$v"; New-Item -ItemType Directory -Force $w | Out-Null
    & $tar -xf (Join-Path $Repo 'win\out\rageprompt-win.zip') -C $w
    [IO.File]::WriteAllText((Join-Path $w 'VERSION'), "$v`n"); if ($change) { & $change $w }
    $zip = Join-Path $Out "rageprompt-win-$v.zip"; & $tar -a -c -f $zip -C $w (Get-ChildItem -Name $w); return $zip
  }
  Set-Feed $next (Make-Package $next $null)
  Invoke-AppNode (Join-Path $PSScriptRoot 'test\api.mjs') $Dir $Port $Site updatenow
  Wait-Until "the app came back as $next" 90 { (Up) -and ((& (Join-Path $Dir 'node\node.exe') (Join-Path $PSScriptRoot 'test\api.mjs') $Dir $Port $Site version) -eq $next) }
  Check (Test-Path (Join-Path $Dir 'app.previous\server.mjs')) 'the previous version is kept for a rollback'
  Check (-not $launcher.HasExited) 'the same launcher is still running'

  Step 'A broken update goes back by itself'
  Set-Feed $broken (Make-Package $broken { param($w) [IO.File]::WriteAllText((Join-Path $w 'server.mjs'), "process.exit(3);`n") })
  Invoke-AppNode (Join-Path $PSScriptRoot 'test\api.mjs') $Dir $Port $Site updatenow
  Start-Sleep -Seconds 3
  Wait-Until "it went back to $next" 90 { (Up) -and ((& (Join-Path $Dir 'node\node.exe') (Join-Path $PSScriptRoot 'test\api.mjs') $Dir $Port $Site version) -eq $next) }
  $prefs = Get-Content (Join-Path $Dir 'data\update.json') -Raw | ConvertFrom-Json
  Check ($prefs.skip -eq $broken -and $prefs.failed.version -eq $broken) "$broken is marked as failed and won't be offered again"

  Step 'Closing the window stops the engine and the launcher'
  Invoke-AppNode (Join-Path $PSScriptRoot 'test\api.mjs') $Dir $Port $Site closewindow
  Wait-Until 'the launcher finished' 40 { $launcher.HasExited }
  Check (-not (Up)) 'nothing is left answering on the port'
  $launcher = $null

  Step 'Uninstall'
  Save-Logs
  $game = Get-ChildItem (Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Rage Prompt') -Directory | Select-Object -First 1
  & $ps -NoProfile -ExecutionPolicy Bypass -File (Join-Path $Dir 'app\win\uninstall.ps1') -Quiet
  Check (-not (Test-Path (Join-Path $Dir 'app'))) 'the app is removed'
  Check (-not (Test-Path (Join-Path $Dir 'node'))) 'its Node is removed'
  Check (-not (Test-Path (Join-Path ([Environment]::GetFolderPath('Programs')) 'Rage Prompt.lnk'))) 'the Start menu shortcut is removed'
  Check (-not (Test-Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\RagePrompt')) 'it is gone from Settings > Apps'
  Check (Test-Path (Join-Path $Dir 'data')) 'save points and settings are kept'
  Check ($game -and (Test-Path $game.FullName)) "the game in Documents is kept ($($game.Name))"

  $pings = Get-Content (Join-Path $SiteDir 'pings.jsonl') -ErrorAction SilentlyContinue
  Check ($pings -and ($pings -join "`n") -match '"platform":"win"') 'usage stats say platform "win"'
  Check (-not (($pings -join "`n") -match 'racing|neon|Documents|Users')) 'usage stats carry no game text or paths'
  Write-Host ("`nSELFTEST PASSED in {0:n0}s" -f ((Get-Date) - $t0).TotalSeconds)
} finally {
  if ($launcher -and -not $launcher.HasExited) { Stop-Process -Id $launcher.Id -Force -ErrorAction SilentlyContinue }
  Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -and $_.CommandLine.Contains("$Dir\app") } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Save-Logs
  if ($siteProc -and -not $siteProc.HasExited) { Stop-Process -Id $siteProc.Id -Force -ErrorAction SilentlyContinue }
}
