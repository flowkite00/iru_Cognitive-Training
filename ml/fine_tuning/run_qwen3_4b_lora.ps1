param(
  [string]$Config = "ml/fine_tuning/configs/qwen3_4b_instruct_2507_lora_qna_report_codex_reviewed_8gb.json",
  [string]$ResumeFromCheckpoint = "",
  [switch]$DryRun
)

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "../..")
Set-Location $RepoRoot
$env:PYTHONIOENCODING = "utf-8"
$env:TOKENIZERS_PARALLELISM = "false"

$LogDir = Join-Path $RepoRoot "ml/fine_tuning/artifacts/logs"
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
$Timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$LogFile = Join-Path $LogDir "qwen3-4b-lora-$Timestamp.log"

$ArgsList = @(
  "ml/fine_tuning/scripts/train_lora.py",
  "--config",
  $Config
)

if ($ResumeFromCheckpoint.Trim().Length -gt 0) {
  $ArgsList += @("--resume-from-checkpoint", $ResumeFromCheckpoint)
}

if ($DryRun) {
  $ArgsList += @("--dry-run")
}

Write-Host "Config: $Config"
Write-Host "Log: $LogFile"
Write-Host "Command: python $($ArgsList -join ' ')"

$StdoutFile = "$LogFile.stdout"
$StderrFile = "$LogFile.stderr"

$Process = Start-Process `
  -FilePath "python" `
  -ArgumentList $ArgsList `
  -NoNewWindow `
  -PassThru `
  -Wait `
  -RedirectStandardOutput $StdoutFile `
  -RedirectStandardError $StderrFile

if (Test-Path $StdoutFile) {
  Get-Content -Encoding UTF8 -Path $StdoutFile | Tee-Object -FilePath $LogFile
}

if (Test-Path $StderrFile) {
  Get-Content -Encoding UTF8 -Path $StderrFile | Tee-Object -FilePath $LogFile -Append
}

Remove-Item -LiteralPath $StdoutFile, $StderrFile -Force -ErrorAction SilentlyContinue

if ($Process.ExitCode -ne 0) {
  throw "Training failed with exit code $($Process.ExitCode). See log: $LogFile"
}

Write-Host "Training finished. See log: $LogFile"
