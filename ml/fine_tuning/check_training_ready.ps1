param(
  [string]$Config = "ml/fine_tuning/configs/qwen3_4b_instruct_2507_lora_qna_report_codex_reviewed_8gb.json"
)

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "../..")
Set-Location $RepoRoot
$env:PYTHONIOENCODING = "utf-8"

Write-Host "== GPU =="
nvidia-smi

Write-Host ""
Write-Host "== Python packages =="
python -c "import torch, transformers, accelerate, peft, bitsandbytes as bnb; print('torch', torch.__version__); print('cuda', torch.cuda.is_available(), torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'none'); print('transformers', transformers.__version__); print('accelerate', accelerate.__version__); print('peft', peft.__version__); print('bitsandbytes', bnb.__version__)"

Write-Host ""
Write-Host "== Dataset/config dry-run =="
python ml/fine_tuning/scripts/train_lora.py --config $Config --dry-run
