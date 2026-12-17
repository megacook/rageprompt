# Installs Rage Prompt on Windows 10 or 11. Run this in PowerShell:
#   irm https://rageprompt.si/install.ps1 | iex
# Everything goes into your own user folder (%LOCALAPPDATA%\Rage Prompt). No admin rights are needed, and your games
# (in Documents\Rage Prompt) are never touched by an update or a reinstall.
& {
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue' # the progress bar makes downloads in Windows PowerShell very slow

$AppSha = '{{APP_SHA}}'      # filled in when the package is made
$NodeV = '22.24.0'
$NodeSha = @{ x64 = '4263b6f719b291ceec663d4416100e745429f3981e76eb97d362409e635e3366'; arm64 = '05f458a6f16a9f035b1ee8e007416892b081fc3e3ce89f8f60feba99a8efae61' }
$GitV = '2.56.1.2'; $GitTag = 'v2.56.1.windows.2'
$GitSha = @{ x64 = 'e9a9cad9be796c049d2bf709aadb728d85615011675b8e0c67548bda66f30d28'; arm64 = '84ae1d8b39131a6ad363004a3681cc9fa7490ce8eb82bc4f956fa047a2701caf' }
$Site = if ($env:RAGE_SITE) { $env:RAGE_SITE.TrimEnd('/') } else { 'https://rageprompt.si' }
$Dir = Join-Path $env:LOCALAPPDATA 'Rage Prompt'

function Say($t) { Write-Host "`n  $t" }
function Fail($t) { Write-Host "`n  Rage Prompt could not install: $t`n" -ForegroundColor Red; throw 'Rage Prompt could not install' }

if ([Environment]::OSVersion.Platform -ne 'Win32NT') { Fail 'this installer is for Windows.' }
$tar = Join-Path $env:SystemRoot 'System32\tar.exe'
if (-not (Test-Path -LiteralPath $tar)) { Fail 'this Windows is too old. Rage Prompt needs Windows 10 (October 2018 update) or newer.' }
$cpu = if ($env:PROCESSOR_ARCHITEW6432) { $env:PROCESSOR_ARCHITEW6432 } else { $env:PROCESSOR_ARCHITECTURE }
$Arch = switch ($cpu) { 'AMD64' { 'x64' } 'ARM64' { 'arm64' } default { $null } }
if (-not $Arch) { Fail "this PC's processor ($cpu) isn't supported." }
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

Write-Host "`n  Installing Rage Prompt"
$T = Join-Path ([IO.Path]::GetTempPath()) ("rage-install-" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $T | Out-Null
try {
  function Get-Checked($url, $file, $sha, $what) {
    # Tests only: RAGE_CACHE is a folder of earlier downloads, used when the fingerprint still matches.
    $cached = if ($env:RAGE_CACHE) { Join-Path $env:RAGE_CACHE ($url -replace '^.*/', '') } else { $null }
    if ($cached -and (Test-Path -LiteralPath $cached) -and (Get-FileHash -Algorithm SHA256 -LiteralPath $cached).Hash.ToLower() -eq $sha) { Copy-Item -LiteralPath $cached -Destination $file; return }
    try { Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $file } catch { Fail "couldn't download $what. Check your internet." }
    if ((Get-FileHash -Algorithm SHA256 -LiteralPath $file).Hash.ToLower() -ne $sha) { Fail 'a download was damaged. Try again.' }
    if ($cached) { New-Item -ItemType Directory -Force -Path $env:RAGE_CACHE | Out-Null; Copy-Item -LiteralPath $file -Destination $cached -Force }
  }

  Say 'Downloading Rage Prompt'
  Get-Checked "$Site/download/rageprompt-win.zip" (Join-Path $T 'app.zip') $AppSha 'Rage Prompt'

  New-Item -ItemType Directory -Force -Path (Join-Path $Dir 'node') | Out-Null
  $node = Join-Path $Dir 'node\node.exe'
  $have = ''; if (Test-Path -LiteralPath $node) { try { $have = & $node -v } catch {} }
  if ($have -ne "v$NodeV") {
    Say 'Downloading the engine it runs on (Node.js, about 30 MB)'
    $name = "node-v$NodeV-win-$Arch"
    Get-Checked "https://nodejs.org/dist/v$NodeV/$name.zip" (Join-Path $T 'node.zip') $NodeSha[$Arch] 'Node.js'
    & $tar -xf (Join-Path $T 'node.zip') -C $T "$name/node.exe"; if ($LASTEXITCODE) { Fail 'Node.js could not be unpacked.' }
    $stage = 1
  }

  # Save points use git. A small private copy (MinGit) goes beside the app, so nothing else on the PC changes.
  $git = Join-Path $Dir 'mingit'
  $gitHave = ''; try { $gitHave = Get-Content -LiteralPath (Join-Path $git 'rage-version.txt') -ErrorAction Stop } catch {}
  if ($gitHave -ne $GitV) {
    Say 'Downloading Git, for save points (about 40 MB)'
    $gname = if ($Arch -eq 'arm64') { "MinGit-$GitV-arm64.zip" } else { "MinGit-$GitV-64-bit.zip" }
    Get-Checked "https://github.com/git-for-windows/git/releases/download/$GitTag/$gname" (Join-Path $T 'git.zip') $GitSha[$Arch] 'Git'
    New-Item -ItemType Directory -Path (Join-Path $T 'git') | Out-Null
    & $tar -xf (Join-Path $T 'git.zip') -C (Join-Path $T 'git'); if ($LASTEXITCODE) { Fail 'Git could not be unpacked.' }
    Set-Content -LiteralPath (Join-Path $T 'git\rage-version.txt') -Value $GitV
  }

  # Stop a copy that is running (its launcher and its engine), then put the new files in place.
  # Games and saves live in Documents\Rage Prompt and data\, which the package never contains.
  if (-not $env:RAGE_NO_QUIT) {
    Get-CimInstance Win32_Process -Filter "Name='powershell.exe' OR Name='node.exe'" | Where-Object { $_.CommandLine -and ($_.CommandLine.Contains("$Dir\app\win\launch.ps1") -or $_.CommandLine.Contains("$Dir\start.ps1") -or $_.CommandLine.Contains("$Dir\app\server.mjs")) } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Milliseconds 500
  }
  if ($stage) { Move-Item -Force -LiteralPath (Join-Path $T "node-v$NodeV-win-$Arch\node.exe") -Destination $node }
  if ($gitHave -ne $GitV) { if (Test-Path -LiteralPath $git) { Remove-Item -Recurse -Force -LiteralPath $git }; Move-Item -LiteralPath (Join-Path $T 'git') -Destination $git }

  $new = Join-Path $Dir 'app.new'
  if (Test-Path -LiteralPath $new) { Remove-Item -Recurse -Force -LiteralPath $new }
  New-Item -ItemType Directory -Path $new | Out-Null
  & $tar -xf (Join-Path $T 'app.zip') -C $new; if ($LASTEXITCODE) { Fail 'the download could not be unpacked.' }
  if (-not (Test-Path -LiteralPath (Join-Path $new 'server.mjs'))) { Fail 'the download was incomplete. Try again.' }
  foreach ($old in @('app', 'app.next', 'app.next.part', '.updated')) { $p = Join-Path $Dir $old; if (Test-Path -LiteralPath $p) { Remove-Item -Recurse -Force -LiteralPath $p } }
  Move-Item -LiteralPath $new -Destination (Join-Path $Dir 'app')
  $version = (Get-Content -LiteralPath (Join-Path $Dir 'app\VERSION') -Raw).Trim()

  # Start menu and desktop shortcuts. They run the launcher hidden, with the app's own icon.
  # The shortcuts run start.ps1, kept beside app\ (not inside it), so they still work if an update ever stops halfway.
  Copy-Item -Force -LiteralPath (Join-Path $Dir 'app\win\start.ps1') -Destination (Join-Path $Dir 'start.ps1')
  $launch = Join-Path $Dir 'start.ps1'; $icon = Join-Path $Dir 'app\win\icon.ico'
  $ps = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
  $shell = New-Object -ComObject WScript.Shell
  $places = @([Environment]::GetFolderPath('Programs'))
  if (-not $env:RAGE_NO_DESKTOP) { $places += [Environment]::GetFolderPath('Desktop') }
  foreach ($place in $places) {
    $lnk = $shell.CreateShortcut((Join-Path $place 'Rage Prompt.lnk'))
    $lnk.TargetPath = $ps
    $lnk.Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$launch`""
    $lnk.WorkingDirectory = $Dir; $lnk.IconLocation = "$icon,0"; $lnk.WindowStyle = 7; $lnk.Description = 'Rage Prompt'
    $lnk.Save()
  }

  # Listed in Settings > Apps, so it can be removed like any other app.
  $key = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\RagePrompt'
  New-Item -Path $key -Force | Out-Null
  $uninstall = "`"$ps`" -NoProfile -ExecutionPolicy Bypass -File `"$(Join-Path $Dir 'app\win\uninstall.ps1')`""
  $values = @{ DisplayName = 'Rage Prompt'; DisplayVersion = $version; Publisher = 'Rage Prompt'; DisplayIcon = $icon; InstallLocation = $Dir; UninstallString = $uninstall; QuietUninstallString = "$uninstall -Quiet"; URLInfoAbout = 'https://rageprompt.si/' }
  foreach ($k in $values.Keys) { New-ItemProperty -Path $key -Name $k -Value $values[$k] -PropertyType String -Force | Out-Null }
  foreach ($k in @('NoModify', 'NoRepair')) { New-ItemProperty -Path $key -Name $k -Value 1 -PropertyType DWord -Force | Out-Null }
  New-ItemProperty -Path $key -Name 'EstimatedSize' -Value ([int]((Get-ChildItem -Recurse -File -LiteralPath $Dir -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum / 1KB)) -PropertyType DWord -Force | Out-Null

  Say "Done. Rage Prompt $version is in your Start menu$(if (-not $env:RAGE_NO_DESKTOP) { ' and on your desktop' }). Opening it now."
  if (-not $env:RAGE_NO_OPEN) { Start-Process -FilePath $ps -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', "`"$launch`"") -WindowStyle Hidden }
  Write-Host ''
} finally { Remove-Item -Recurse -Force -LiteralPath $T -ErrorAction SilentlyContinue }
}
