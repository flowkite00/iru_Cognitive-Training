param(
  [string]$Model = "Qwen/Qwen3-4B-Instruct-2507"
)

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "../..")
Set-Location $RepoRoot
$env:PYTHONIOENCODING = "utf-8"
$env:HF_XET_HIGH_PERFORMANCE = "1"
$env:HF_HUB_DISABLE_SYMLINKS_WARNING = "1"

Write-Host "Downloading Hugging Face model snapshot: $Model"
Write-Host "This can take a long time on the first run. It is safe to rerun; downloads resume from cache."
Write-Host "HF_XET_HIGH_PERFORMANCE=$env:HF_XET_HIGH_PERFORMANCE"

python -c "from huggingface_hub import snapshot_download; path = snapshot_download(repo_id='$Model', resume_download=True); print(path)"

Write-Host ""
Write-Host "Cache entry:"
hf cache scan | Select-String -Pattern $Model.Replace("/", "\/")
