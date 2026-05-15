param(
  [string]$ModelDir = "ml/models/Qwen3-4B-Instruct-2507"
)

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "../..")
Set-Location $RepoRoot
$env:PYTHONIOENCODING = "utf-8"

if (!(Test-Path $ModelDir)) {
  throw "Model directory not found: $ModelDir"
}

$RequiredFiles = @(
  "config.json",
  "tokenizer.json",
  "tokenizer_config.json",
  "model.safetensors.index.json",
  "model-00001-of-00003.safetensors",
  "model-00002-of-00003.safetensors",
  "model-00003-of-00003.safetensors"
)

$Missing = @()
foreach ($File in $RequiredFiles) {
  $Path = Join-Path $ModelDir $File
  if (!(Test-Path $Path)) {
    $Missing += $File
  }
}

if ($Missing.Count -gt 0) {
  Write-Host "Missing files:"
  $Missing | ForEach-Object { Write-Host " - $_" }
  throw "Local Qwen model folder is incomplete."
}

Write-Host "Required files found in $ModelDir"

python -c "from transformers import AutoTokenizer, AutoConfig; model_dir=r'$ModelDir'; AutoConfig.from_pretrained(model_dir, trust_remote_code=True); tok=AutoTokenizer.from_pretrained(model_dir, trust_remote_code=True); print('local model config/tokenizer OK:', model_dir); print('vocab size:', len(tok))"

Write-Host ""
Write-Host "Local config dry-run:"
python ml/fine_tuning/scripts/train_lora.py `
  --config ml/fine_tuning/configs/qwen3_4b_instruct_2507_lora_qna_report_codex_reviewed_8gb_local.json `
  --dry-run
