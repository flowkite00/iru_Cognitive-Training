from __future__ import annotations

import argparse
from pathlib import Path

from synthetic_common import read_jsonl, write_jsonl


def main() -> None:
    parser = argparse.ArgumentParser(description="Concatenate JSONL datasets without re-splitting.")
    parser.add_argument("inputs", type=Path, nargs="+")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()

    rows = []
    for path in args.inputs:
        rows.extend(read_jsonl(path))
    write_jsonl(args.output, rows)
    print(f"wrote {len(rows)} rows to {args.output}")


if __name__ == "__main__":
    main()
