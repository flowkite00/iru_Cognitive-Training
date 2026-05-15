# Qwen3-4B LoRA runbook

This folder is ready for a first QLoRA experiment using:

- Base model: `Qwen/Qwen3-4B-Instruct-2507`
- Dataset: `lru-qna-report-codex-reviewed-v1`
- Output: `ml/fine_tuning/artifacts/qwen3-4b-instruct-2507-qna-report-codex-reviewed-lora-8gb`

## 1. Check environment

From the repository root:

```powershell
powershell -ExecutionPolicy Bypass -File ml/fine_tuning/check_training_ready.ps1
```

Expected result:

- `nvidia-smi` shows the RTX GPU.
- `torch.cuda.is_available()` is `True`.
- `peft` and `bitsandbytes` import successfully.
- `train_lora.py --dry-run` returns `DRY_RUN_OK`.

## 2. Start training

Download the model first:

```powershell
powershell -ExecutionPolicy Bypass -File ml/fine_tuning/download_qwen3_4b.ps1
```

This step is safe to rerun. It resumes from the Hugging Face cache if the first
attempt was interrupted.

The script enables `HF_XET_HIGH_PERFORMANCE=1`. Recent Hugging Face Hub downloads
use `hf_xet`; the older `HF_HUB_ENABLE_HF_TRANSFER=1` path is deprecated.

PowerShell manual equivalent:

```powershell
$env:HF_XET_HIGH_PERFORMANCE="1"
hf download Qwen/Qwen3-4B-Instruct-2507 --local-dir ml/models/Qwen3-4B-Instruct-2507
```

Do not run Bash-style commands such as
`HF_HUB_ENABLE_HF_TRANSFER=1 huggingface-cli download <model-id>` in PowerShell.
`<model-id>` is only a placeholder, and `huggingface-cli` is deprecated in newer
Hugging Face Hub versions.

Then start training:

```powershell
powershell -ExecutionPolicy Bypass -File ml/fine_tuning/run_qwen3_4b_lora.ps1
```

If you skip the download step, the training script will download
`Qwen/Qwen3-4B-Instruct-2507` before training starts.

## 2-A. Manual download alternative

If Hugging Face download is too slow in PowerShell, download the files manually
from the model page and place them here:

```text
ml/models/Qwen3-4B-Instruct-2507/
```

Required files:

```text
config.json
generation_config.json
tokenizer.json
tokenizer_config.json
vocab.json or merges/tokenizer auxiliary files if present on the model page
model.safetensors.index.json
model-00001-of-00003.safetensors
model-00002-of-00003.safetensors
model-00003-of-00003.safetensors
```

Then check the local model folder:

```powershell
powershell -ExecutionPolicy Bypass -File ml/fine_tuning/check_local_qwen3_model.ps1
```

Train from the local folder:

```powershell
powershell -ExecutionPolicy Bypass -File ml/fine_tuning/run_qwen3_4b_lora.ps1 `
  -Config ml/fine_tuning/configs/qwen3_4b_instruct_2507_lora_qna_report_codex_reviewed_8gb_local.json
```

Logs are written to:

```text
ml/fine_tuning/artifacts/logs/
```

Checkpoints and final adapter files are written under:

```text
ml/fine_tuning/artifacts/qwen3-4b-instruct-2507-qna-report-codex-reviewed-lora-8gb/
```

## 3. Resume after interruption

Find the latest checkpoint folder, for example:

```text
ml/fine_tuning/artifacts/qwen3-4b-instruct-2507-qna-report-codex-reviewed-lora-8gb/checkpoint-40
```

Then run:

```powershell
powershell -ExecutionPolicy Bypass -File ml/fine_tuning/run_qwen3_4b_lora.ps1 `
  -ResumeFromCheckpoint "ml/fine_tuning/artifacts/qwen3-4b-instruct-2507-qna-report-codex-reviewed-lora-8gb/checkpoint-40"
```

## 4. Safer 8 GB settings

The default script uses:

```text
max_length: 2048
batch size: 1
gradient_accumulation_steps: 16
4bit: true
gradient_checkpointing: true
```

These settings trade speed for a better chance of fitting on an 8 GB laptop GPU.
If it still runs out of memory, reduce `max_length` to `1536` or `1024` in:

```text
ml/fine_tuning/configs/qwen3_4b_instruct_2507_lora_qna_report_codex_reviewed_8gb.json
```
