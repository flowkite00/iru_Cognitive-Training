from __future__ import annotations

import argparse
import inspect
import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from synthetic_common import read_jsonl


DEFAULT_TARGET_MODULES = [
    "q_proj",
    "k_proj",
    "v_proj",
    "o_proj",
    "gate_proj",
    "up_proj",
    "down_proj",
]

SUPPORTED_USE_CASES = {"SESSION_REPORT", "COUNSELOR_ASSISTANT"}


@dataclass
class TrainConfig:
    model: str
    train_jsonl: Path
    eval_jsonl: Path
    output_dir: Path
    max_length: int = 2048
    num_train_epochs: float = 2.0
    per_device_train_batch_size: int = 1
    gradient_accumulation_steps: int = 8
    learning_rate: float = 2e-4
    warmup_ratio: float = 0.03
    weight_decay: float = 0.0
    logging_steps: int = 5
    eval_steps: int = 25
    save_steps: int = 25
    lora_r: int = 16
    lora_alpha: int = 32
    lora_dropout: float = 0.05
    target_modules: list[str] | None = None
    load_in_4bit: bool = True
    bf16: bool = False
    fp16: bool = True
    gradient_checkpointing: bool = False
    resume_from_checkpoint: str | None = None
    seed: int = 42


def main() -> None:
    config = parse_args()
    validate_config(config)

    if parse_bool_arg("dry_run"):
        print(json.dumps(dry_run_summary(config), ensure_ascii=False, indent=2))
        return

    run_training(config)


def parse_args() -> TrainConfig:
    parser = argparse.ArgumentParser(
        description="Train a Qwen LoRA adapter from LRU chat-style JSONL data."
    )
    parser.add_argument("--config", type=Path, help="Optional JSON config file.")
    parser.add_argument("--train-jsonl", type=Path)
    parser.add_argument("--eval-jsonl", type=Path)
    parser.add_argument("--output-dir", type=Path)
    parser.add_argument("--model")
    parser.add_argument("--max-length", type=int)
    parser.add_argument("--epochs", dest="num_train_epochs", type=float)
    parser.add_argument("--batch-size", dest="per_device_train_batch_size", type=int)
    parser.add_argument("--gradient-accumulation-steps", type=int)
    parser.add_argument("--learning-rate", type=float)
    parser.add_argument("--warmup-ratio", type=float)
    parser.add_argument("--weight-decay", type=float)
    parser.add_argument("--logging-steps", type=int)
    parser.add_argument("--eval-steps", type=int)
    parser.add_argument("--save-steps", type=int)
    parser.add_argument("--lora-r", type=int)
    parser.add_argument("--lora-alpha", type=int)
    parser.add_argument("--lora-dropout", type=float)
    parser.add_argument("--target-modules", help="Comma-separated module names.")
    parser.add_argument("--load-in-4bit", action=argparse.BooleanOptionalAction)
    parser.add_argument("--bf16", action=argparse.BooleanOptionalAction)
    parser.add_argument("--fp16", action=argparse.BooleanOptionalAction)
    parser.add_argument("--gradient-checkpointing", action=argparse.BooleanOptionalAction)
    parser.add_argument("--resume-from-checkpoint")
    parser.add_argument("--seed", type=int)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    config_data: dict[str, Any] = {}
    if args.config:
        config_data = json.loads(args.config.read_text(encoding="utf-8"))

    cli_values = {
        key: value
        for key, value in vars(args).items()
        if value is not None and key not in {"config", "dry_run"}
    }
    if "target_modules" in cli_values and isinstance(cli_values["target_modules"], str):
        cli_values["target_modules"] = [
            item.strip() for item in cli_values["target_modules"].split(",") if item.strip()
        ]

    merged = {
        "model": "Qwen/Qwen3-4B-AWQ",
        "target_modules": DEFAULT_TARGET_MODULES,
        **config_data,
        **cli_values,
    }
    return TrainConfig(
        model=merged["model"],
        train_jsonl=required_path(merged, "train_jsonl"),
        eval_jsonl=required_path(merged, "eval_jsonl"),
        output_dir=required_path(merged, "output_dir"),
        max_length=int(merged.get("max_length", 2048)),
        num_train_epochs=float(merged.get("num_train_epochs", 2.0)),
        per_device_train_batch_size=int(merged.get("per_device_train_batch_size", 1)),
        gradient_accumulation_steps=int(merged.get("gradient_accumulation_steps", 8)),
        learning_rate=float(merged.get("learning_rate", 2e-4)),
        warmup_ratio=float(merged.get("warmup_ratio", 0.03)),
        weight_decay=float(merged.get("weight_decay", 0.0)),
        logging_steps=int(merged.get("logging_steps", 5)),
        eval_steps=int(merged.get("eval_steps", 25)),
        save_steps=int(merged.get("save_steps", 25)),
        lora_r=int(merged.get("lora_r", 16)),
        lora_alpha=int(merged.get("lora_alpha", 32)),
        lora_dropout=float(merged.get("lora_dropout", 0.05)),
        target_modules=list(merged.get("target_modules") or DEFAULT_TARGET_MODULES),
        load_in_4bit=bool(merged.get("load_in_4bit", True)),
        bf16=bool(merged.get("bf16", False)),
        fp16=bool(merged.get("fp16", True)),
        gradient_checkpointing=bool(merged.get("gradient_checkpointing", False)),
        resume_from_checkpoint=merged.get("resume_from_checkpoint"),
        seed=int(merged.get("seed", 42)),
    )


def parse_bool_arg(name: str) -> bool:
    for item in __import__("sys").argv:
        if item == f"--{name.replace('_', '-')}":
            return True
    return False


def required_path(values: dict[str, Any], key: str) -> Path:
    value = values.get(key)
    if value is None:
        cli_key = key.replace("_", "-")
        raise SystemExit(f"--{cli_key} is required unless provided by --config")
    return Path(value)


def validate_config(config: TrainConfig) -> None:
    if not config.train_jsonl.exists():
        raise SystemExit(f"Missing train JSONL: {config.train_jsonl}")
    if not config.eval_jsonl.exists():
        raise SystemExit(f"Missing eval JSONL: {config.eval_jsonl}")
    if config.max_length < 256:
        raise SystemExit("--max-length should be at least 256")
    if config.lora_r <= 0 or config.lora_alpha <= 0:
        raise SystemExit("LoRA rank and alpha must be positive")
    if not config.target_modules:
        raise SystemExit("At least one target module is required")


def dry_run_summary(config: TrainConfig) -> dict[str, Any]:
    train_rows = load_and_validate_rows(config.train_jsonl)
    eval_rows = load_and_validate_rows(config.eval_jsonl)
    return {
        "status": "DRY_RUN_OK",
        "model": config.model,
        "output_dir": str(config.output_dir),
        "train_rows": len(train_rows),
        "eval_rows": len(eval_rows),
        "train_use_cases": count_use_cases(train_rows),
        "eval_use_cases": count_use_cases(eval_rows),
        "max_length": config.max_length,
        "lora": {
            "r": config.lora_r,
            "alpha": config.lora_alpha,
            "dropout": config.lora_dropout,
            "target_modules": config.target_modules,
            "load_in_4bit": config.load_in_4bit,
            "bf16": config.bf16,
            "fp16": config.fp16,
            "gradient_checkpointing": config.gradient_checkpointing,
            "resume_from_checkpoint": config.resume_from_checkpoint,
        },
    }


def load_and_validate_rows(path: Path) -> list[dict[str, Any]]:
    rows = read_jsonl(path)
    if not rows:
        raise SystemExit(f"No rows found: {path}")
    for line_no, row in enumerate(rows, start=1):
        validate_row(path, line_no, row)
    return rows


def validate_row(path: Path, line_no: int, row: dict[str, Any]) -> None:
    messages = row.get("messages")
    metadata = row.get("metadata")
    if not isinstance(messages, list) or len(messages) != 3:
        raise SystemExit(f"{path}:{line_no}: messages must contain system/user/assistant")
    roles = [message.get("role") for message in messages if isinstance(message, dict)]
    if roles != ["system", "user", "assistant"]:
        raise SystemExit(f"{path}:{line_no}: roles must be system,user,assistant")
    if not isinstance(metadata, dict) or metadata.get("use_case") not in SUPPORTED_USE_CASES:
        raise SystemExit(f"{path}:{line_no}: metadata.use_case is invalid")
    for index, message in enumerate(messages):
        if not isinstance(message.get("content"), str) or not message["content"].strip():
            raise SystemExit(f"{path}:{line_no}: message[{index}].content is empty")
    try:
        json.loads(messages[2]["content"])
    except json.JSONDecodeError as exc:
        raise SystemExit(f"{path}:{line_no}: assistant.content must be JSON: {exc}") from exc


def count_use_cases(rows: list[dict[str, Any]]) -> dict[str, int]:
    counts = {use_case: 0 for use_case in sorted(SUPPORTED_USE_CASES)}
    for row in rows:
        counts[row["metadata"]["use_case"]] += 1
    return counts


def run_training(config: TrainConfig) -> None:
    import torch
    from peft import LoraConfig, get_peft_model, prepare_model_for_kbit_training
    from torch.utils.data import Dataset
    from transformers import AutoModelForCausalLM, AutoTokenizer, Trainer, TrainingArguments

    quantization_config = None
    if config.load_in_4bit:
        from transformers import BitsAndBytesConfig

        quantization_config = BitsAndBytesConfig(
            load_in_4bit=True,
            bnb_4bit_compute_dtype=torch.bfloat16 if config.bf16 else torch.float16,
            bnb_4bit_quant_type="nf4",
            bnb_4bit_use_double_quant=True,
        )

    tokenizer = AutoTokenizer.from_pretrained(config.model, trust_remote_code=True)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token

    model = AutoModelForCausalLM.from_pretrained(
        config.model,
        trust_remote_code=True,
        device_map="auto",
        quantization_config=quantization_config,
    )
    if config.gradient_checkpointing:
        model.config.use_cache = False
        model.gradient_checkpointing_enable()
    if config.load_in_4bit:
        model = prepare_model_for_kbit_training(model)

    lora_config = LoraConfig(
        r=config.lora_r,
        lora_alpha=config.lora_alpha,
        lora_dropout=config.lora_dropout,
        bias="none",
        task_type="CAUSAL_LM",
        target_modules=config.target_modules,
    )
    model = get_peft_model(model, lora_config)
    model.print_trainable_parameters()

    train_dataset = ChatSftDataset(load_and_validate_rows(config.train_jsonl), tokenizer, config.max_length)
    eval_dataset = ChatSftDataset(load_and_validate_rows(config.eval_jsonl), tokenizer, config.max_length)

    training_args = build_training_arguments(config, TrainingArguments)
    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=train_dataset,
        eval_dataset=eval_dataset,
        data_collator=DataCollator(tokenizer.pad_token_id),
    )
    trainer.train(resume_from_checkpoint=config.resume_from_checkpoint)
    trainer.save_model(str(config.output_dir))
    tokenizer.save_pretrained(str(config.output_dir))


class ChatSftDataset:
    def __init__(self, rows: list[dict[str, Any]], tokenizer: Any, max_length: int) -> None:
        self.examples = [encode_example(row, tokenizer, max_length) for row in rows]

    def __len__(self) -> int:
        return len(self.examples)

    def __getitem__(self, index: int) -> dict[str, list[int]]:
        return self.examples[index]


class DataCollator:
    def __init__(self, pad_token_id: int) -> None:
        self.pad_token_id = pad_token_id

    def __call__(self, features: list[dict[str, list[int]]]) -> dict[str, Any]:
        import torch

        max_length = max(len(feature["input_ids"]) for feature in features)
        batch = {"input_ids": [], "attention_mask": [], "labels": []}
        for feature in features:
            pad_length = max_length - len(feature["input_ids"])
            batch["input_ids"].append(feature["input_ids"] + [self.pad_token_id] * pad_length)
            batch["attention_mask"].append(feature["attention_mask"] + [0] * pad_length)
            batch["labels"].append(feature["labels"] + [-100] * pad_length)
        return {key: torch.tensor(value, dtype=torch.long) for key, value in batch.items()}


def encode_example(row: dict[str, Any], tokenizer: Any, max_length: int) -> dict[str, list[int]]:
    messages = row["messages"]
    prompt_messages = messages[:2]
    prompt_text = render_messages(tokenizer, prompt_messages, add_generation_prompt=True)
    full_text = render_messages(tokenizer, messages, add_generation_prompt=False)

    full_tokens = tokenizer(full_text, truncation=True, max_length=max_length, add_special_tokens=False)
    prompt_tokens = tokenizer(prompt_text, truncation=True, max_length=max_length, add_special_tokens=False)
    input_ids = list(full_tokens["input_ids"])
    prompt_length = min(len(prompt_tokens["input_ids"]), len(input_ids))
    labels = list(input_ids)
    for index in range(prompt_length):
        labels[index] = -100
    if all(label == -100 for label in labels):
        labels[-1] = input_ids[-1]
    return {
        "input_ids": input_ids,
        "attention_mask": list(full_tokens["attention_mask"]),
        "labels": labels,
    }


def render_messages(tokenizer: Any, messages: list[dict[str, str]], add_generation_prompt: bool) -> str:
    if hasattr(tokenizer, "apply_chat_template"):
        return tokenizer.apply_chat_template(
            messages,
            tokenize=False,
            add_generation_prompt=add_generation_prompt,
        )
    rendered = []
    for message in messages:
        rendered.append(f"{message['role']}:\n{message['content']}")
    if add_generation_prompt:
        rendered.append("assistant:\n")
    return "\n\n".join(rendered)


def build_training_arguments(config: TrainConfig, training_arguments_type: Any) -> Any:
    kwargs = {
        "output_dir": str(config.output_dir),
        "num_train_epochs": config.num_train_epochs,
        "per_device_train_batch_size": config.per_device_train_batch_size,
        "gradient_accumulation_steps": config.gradient_accumulation_steps,
        "learning_rate": config.learning_rate,
        "warmup_ratio": config.warmup_ratio,
        "weight_decay": config.weight_decay,
        "logging_steps": config.logging_steps,
        "save_steps": config.save_steps,
        "eval_steps": config.eval_steps,
        "save_total_limit": 2,
        "bf16": config.bf16,
        "fp16": config.fp16,
        "gradient_checkpointing": config.gradient_checkpointing,
        "seed": config.seed,
        "report_to": [],
        "remove_unused_columns": False,
    }
    signature = inspect.signature(training_arguments_type.__init__)
    if "eval_strategy" in signature.parameters:
        kwargs["eval_strategy"] = "steps"
    else:
        kwargs["evaluation_strategy"] = "steps"
    return training_arguments_type(**kwargs)


if __name__ == "__main__":
    main()
