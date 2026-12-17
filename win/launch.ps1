# Starts Rage Prompt on Windows. The Start menu and desktop shortcuts run this hidden:
#   powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "<install>\app\win\launch.ps1"
# It starts the engine (node server.mjs) with no console window, opens the app in an Edge app window, and stays in the
# background until the engine stops. The engine stops itself when the window has been closed for 15 seconds (exit 0), or
# when the player presses Restart on an update (exit 75). Then this script swaps in a staged update, and after an update
# it gives the new version 20 seconds to start, else puts the previous one back (the same as the Mac app does).
# Test switches, set only by whoever starts this script: RAGE_NO_WINDOW=1 (no Edge window), PORT (another port).
$ErrorActionPreference = 'Stop'
$Dir = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)    # ...\Rage Prompt (this file is in app\win)
$Node = Join-Path $Dir 'node\node.exe'
$Port = if ($env:PORT) { [int]$env:PORT } else { 4180 }
$Url = "http://localhost:$Port/"
$LogFile = Join-Path $Dir 'log.txt'

function Log($t) { try { Add-Content -LiteralPath $LogFile -Value ("{0:yyyy-MM-dd HH:mm:ss} launcher: {1}" -f (Get-Date), $t) } catch {} }
function Up { try { (Invoke-WebRequest -UseBasicParsing -Uri "http://127.0.0.1:$Port/" -TimeoutSec 2).StatusCode -eq 200 } catch { $false } } # 127.0.0.1: the engine listens on IPv4 only

function Open-Window {
  if ($env:RAGE_NO_WINDOW) { return }
  $edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe", "$env:LOCALAPPDATA\Microsoft\Edge\Application\msedge.exe") | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -First 1
  if ($edge) {
    # Its own Edge profile, so the app gets its own window and taskbar button, apart from the player's browsing.
    $profileDir = Join-Path $Dir 'window'
    Start-Process -FilePath $edge -ArgumentList @("--app=$Url", "--user-data-dir=`"$profileDir`"", '--no-first-run', '--no-default-browser-check', '--disable-features=msEdgeSidebarV2,msUndersideButton')
  } else { Start-Process $Url } # no Edge: the default browser
}

# A second click on the shortcut while it is running just opens another window.
$mutex = New-Object System.Threading.Mutex($false, "Local\RagePrompt-$Port")
if (-not $mutex.WaitOne(0)) { Open-Window; return }

function Start-Engine {
  $env:RAGE_DATA = $Dir; $env:RAGE_SHELL = 'win'
  $docs = [Environment]::GetFolderPath('MyDocuments')
  if ($docs -and -not $env:RAGE_LIBRARY) { $env:RAGE_LIBRARY = Join-Path $docs 'Rage Prompt' } # Documents, wherever Windows keeps it (OneDrive included)
  $mg = Join-Path $Dir 'mingit\cmd'; if ((Test-Path -LiteralPath $mg) -and ($env:Path -notlike "*$mg*")) { $env:Path = "$mg;$env:Path" }
  # The engine shares this script's hidden console, so no window appears. Its output goes to log-engine.txt and
  # log-errors.txt, which each start empties, so the last run's lines are first copied into log.txt.
  $err = Join-Path $Dir 'log-errors.txt'
  foreach ($f in @('log-engine.txt', 'log-errors.txt')) { $s = Join-Path $Dir $f; if ((Test-Path -LiteralPath $s) -and (Get-Item -LiteralPath $s).Length) { Add-Content -LiteralPath $LogFile -Value ("--- $f", (Get-Content -LiteralPath $s -Tail 200)) } }
  $logSize = (Get-Item -LiteralPath $LogFile -ErrorAction SilentlyContinue).Length; if ($logSize -gt 2MB) { Move-Item -Force -LiteralPath $LogFile -Destination "$LogFile.old" }
  $p = Start-Process -FilePath $Node -ArgumentList @("`"$(Join-Path $Dir 'app\server.mjs')`"") -WorkingDirectory $Dir -NoNewWindow -PassThru -RedirectStandardOutput (Join-Path $Dir 'log-engine.txt') -RedirectStandardError $err
  $null = $p.Handle # keeps the handle, so the exit code can be read later
  return $p
}

function Run-Updater($what, $from) {
  # Runs app\updater.mjs (or app.previous\updater.mjs for a rollback). For a rollback, the Node that came before the update
  # runs it, copied out first, since the updater moves node.exe.previous back into place.
  $exe = $Node
  if ($what -eq 'rollback' -and (Test-Path -LiteralPath "$Node.previous")) { $exe = Join-Path $env:TEMP "rage-prompt-node-$PID.exe"; Copy-Item -LiteralPath "$Node.previous" -Destination $exe -Force }
  try {
    $out = & $exe (Join-Path $from 'updater.mjs') $what $Dir 2>&1 | Out-String
    Log "updater $what`: $($out.Trim())"
    return ($LASTEXITCODE -eq 0)
  } finally { if ($exe -ne $Node) { Remove-Item -LiteralPath $exe -Force -ErrorAction SilentlyContinue } }
}

function Update-Wanted {
  # A staged update is applied when updates are automatic (the default) or this one is required.
  $ready = Join-Path $Dir 'app.next\.ready.json'
  if (-not (Test-Path -LiteralPath $ready)) { return $false }
  try { $r = Get-Content -LiteralPath $ready -Raw | ConvertFrom-Json } catch { return $false }
  $auto = $true
  try { $p = Get-Content -LiteralPath (Join-Path $Dir 'data\update.json') -Raw | ConvertFrom-Json; if ($p.auto -eq $false) { $auto = $false } } catch {}
  return ($auto -or $r.required)
}

function Start-Checked {
  # Start the engine. Right after an update, give the new version 20 seconds; if it doesn't answer, put the old one back.
  $p = Start-Engine
  $updated = Test-Path -LiteralPath (Join-Path $Dir '.updated')
  $limit = if ($updated) { 20 } else { 60 }
  for ($i = 0; $i -lt $limit * 4; $i++) {
    if (Up) { if ($updated) { Remove-Item -LiteralPath (Join-Path $Dir '.updated') -Force -ErrorAction SilentlyContinue }; return $p } # it started: the update stands
    if ($p.HasExited) { break }; Start-Sleep -Milliseconds 250
  }
  $why = if ($p.HasExited) { "it stopped with code $($p.ExitCode)" } else { 'it did not answer' }
  if (-not $updated) { Log "the engine did not start: $why"; return $p }
  Log "the new version did not start ($why): going back"
  if (-not $p.HasExited) { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue; $p.WaitForExit(5000) | Out-Null }
  if (Run-Updater 'rollback' (Join-Path $Dir 'app.previous')) { return Start-Engine }
  return $p
}

if (Up) { Open-Window; return } # an engine is already running (started some other way)
# An update stopped halfway left no program but kept the one before it: put that one back first.
if (-not (Test-Path -LiteralPath (Join-Path $Dir 'app\server.mjs')) -and (Test-Path -LiteralPath (Join-Path $Dir 'app.previous\server.mjs'))) {
  Log 'the program was missing: using the copy kept from before the last update'
  Remove-Item -Recurse -Force -LiteralPath (Join-Path $Dir 'app') -ErrorAction SilentlyContinue
  Move-Item -LiteralPath (Join-Path $Dir 'app.previous') -Destination (Join-Path $Dir 'app')
}
$engine = Start-Checked
Open-Window
while ($true) {
  $engine.WaitForExit()
  $code = $engine.ExitCode
  Log "engine stopped ($code)"
  if ($code -eq 75) { # Restart now, from the update note
    if (Run-Updater 'apply' (Join-Path $Dir 'app')) { $engine = Start-Checked; continue }
    $engine = Start-Engine; continue
  }
  if ($code -eq 0 -and (Update-Wanted)) { Run-Updater 'apply' (Join-Path $Dir 'app') | Out-Null } # window closed: update now, ready for next time
  break
}
$mutex.ReleaseMutex()
