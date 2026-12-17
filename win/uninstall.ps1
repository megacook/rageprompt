# Removes Rage Prompt from this PC. Run from Settings > Apps, or in PowerShell:
#   powershell -ExecutionPolicy Bypass -File "$env:LOCALAPPDATA\Rage Prompt\app\win\uninstall.ps1"
# Your games in Documents\Rage Prompt are kept. So are their save points and settings (in data\), unless you add -All.
# Keys you saved for outside tools are removed from Credential Manager.
param([switch]$All, [switch]$Quiet)
$ErrorActionPreference = 'Continue'
$Dir = Join-Path $env:LOCALAPPDATA 'Rage Prompt'

# Run from a copy in the temp folder, so this file's own folder can be removed.
if ($PSCommandPath -and -not $PSCommandPath.StartsWith([IO.Path]::GetTempPath(), 'OrdinalIgnoreCase')) {
  $copy = Join-Path ([IO.Path]::GetTempPath()) "rage-prompt-uninstall-$PID.ps1"
  Copy-Item -LiteralPath $PSCommandPath -Destination $copy -Force
  $args2 = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $copy); if ($All) { $args2 += '-All' }; if ($Quiet) { $args2 += '-Quiet' }
  & (Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe') @args2
  exit $LASTEXITCODE
}

if (-not $Quiet) { Write-Host "`n  Removing Rage Prompt" }
# Only the launcher and the engine: never this uninstaller (or the copy that started it).
Get-CimInstance Win32_Process -Filter "Name='powershell.exe' OR Name='node.exe'" | Where-Object { $_.CommandLine -and ($_.CommandLine.Contains("$Dir\app\win\launch.ps1") -or $_.CommandLine.Contains("$Dir\start.ps1") -or $_.CommandLine.Contains("$Dir\app\server.mjs")) } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Start-Sleep -Milliseconds 500

foreach ($place in @([Environment]::GetFolderPath('Programs'), [Environment]::GetFolderPath('Desktop'))) { Remove-Item -LiteralPath (Join-Path $place 'Rage Prompt.lnk') -Force -ErrorAction SilentlyContinue }
Remove-Item -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\RagePrompt' -Recurse -Force -ErrorAction SilentlyContinue
foreach ($id in @('deepseek', 'gemini', 'elevenlabs', 'meshy')) { & cmdkey.exe "/delete:rage-prompt-$id" 2>&1 | Out-Null }

$keep = if ($All) { @() } else { @('data') }
if (Test-Path -LiteralPath $Dir) {
  Get-ChildItem -Force -LiteralPath $Dir | Where-Object { $keep -notcontains $_.Name } | ForEach-Object { Remove-Item -Recurse -Force -LiteralPath $_.FullName -ErrorAction SilentlyContinue }
  if ($All -or -not (Get-ChildItem -Force -LiteralPath $Dir)) { Remove-Item -Recurse -Force -LiteralPath $Dir -ErrorAction SilentlyContinue }
}
if (-not $Quiet) {
  Write-Host "`n  Rage Prompt is removed. Your games are still in Documents\Rage Prompt."
  if (-not $All) { Write-Host "  Their save points and settings are kept in $Dir\data, in case you install it again." }
  Write-Host ''
}
Remove-Item -LiteralPath $PSCommandPath -Force -ErrorAction SilentlyContinue
