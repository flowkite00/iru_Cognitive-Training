from __future__ import annotations

import argparse
from pathlib import Path
from typing import Any

from synthetic_common import EXPORT_DIR, read_jsonl, write_jsonl


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("inputs", type=Path, nargs="+", help="JSONL files to split.")
    parser.add_argument("--output-dir", type=Path, default=EXPORT_DIR, help="Directory for train/eval/test JSONL files.")
    parser.add_argument("--prefix", default="synthetic", help="Output file prefix.")
    args = parser.parse_args()

    rows: list[dict[str, Any]] = []
    for path in args.inputs:
        rows.extend(read_jsonl(path))

    split_by_key = build_split_map(rows)
    splits = {"train": [], "eval": [], "test": []}
    for row in rows:
        split = split_by_key[split_key(row)]
        row.setdefault("metadata", {})["split"] = split
        splits[split].append(row)

    args.output_dir.mkdir(parents=True, exist_ok=True)
    for split, split_rows in splits.items():
        output = args.output_dir / f"{args.prefix}.{split}.jsonl"
        write_jsonl(output, split_rows)
        print(f"wrote {len(split_rows)} rows to {output}")


def build_split_map(rows: list[dict[str, Any]]) -> dict[str, str]:
    keys = sorted({split_key(row) for row in rows})
    total = len(keys)
    train_count = max(1, round(total * 0.8))
    eval_count = max(1, round(total * 0.1)) if total >= 3 else 0
    if train_count + eval_count >= total and total > 1:
        train_count = total - 2
        eval_count = 1

    split_by_key: dict[str, str] = {}
    for index, key in enumerate(keys):
        if index < train_count:
            split_by_key[key] = "train"
        elif index < train_count + eval_count:
            split_by_key[key] = "eval"
        else:
            split_by_key[key] = "test"
    return split_by_key


def split_key(row: dict[str, Any]) -> str:
    metadata = row.get("metadata") if isinstance(row.get("metadata"), dict) else {}
    return str(metadata.get("scenario_id") or metadata.get("llm_call_id") or row)


if __name__ == "__main__":
    main()
