import json
import os
import pickle
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

REPO_ROOT = Path(__file__).resolve().parents[2]
CACHE_DIR = REPO_ROOT / "ml" / "round_06_safe_attention_model" / "cache"
CACHE_DIR.mkdir(parents=True, exist_ok=True)
os.environ.setdefault("MPLCONFIGDIR", str(CACHE_DIR / "mplconfig"))

from lightgbm import LGBMClassifier


FOCUSED = "focused"
NOT_FOCUSED = "not_focused"
RANDOM_STATE = 42
DATASET_PATH = REPO_ROOT / "ml" / "round_05_labeled_gpu_models" / "data" / "interim" / "window_dataset.csv"
ARTIFACT_PATH = CACHE_DIR / "safe_model_service.pkl"
MODEL_PROFILES = {
    "safe": {
        "display_name": "Round 06 Safe",
        "threshold": 0.9,
    },
    "balanced": {
        "display_name": "Round 06 Balanced",
        "threshold": 0.7,
    },
    "relaxed": {
        "display_name": "Round 06 Relaxed",
        "threshold": 0.6,
    },
    "aggressive": {
        "display_name": "Round 06 Aggressive",
        "threshold": 0.55,
    },
}

METADATA_COLUMNS = {
    "sessionId",
    "participant_id",
    "source_file",
    "window_idx",
    "target_label",
    "label_purity",
    "label_mix_count",
    "window_started_at_ms",
    "window_ended_at_ms",
}


def build_stage1_model() -> LGBMClassifier:
    return LGBMClassifier(
        objective="binary",
        n_estimators=500,
        learning_rate=0.04,
        num_leaves=31,
        subsample=0.95,
        colsample_bytree=0.8,
        random_state=RANDOM_STATE,
        verbose=-1,
        n_jobs=1,
        class_weight={0: 1.0, 1: 1.25},
    )


def build_stage2_model() -> LGBMClassifier:
    return LGBMClassifier(
        objective="binary",
        n_estimators=400,
        learning_rate=0.06,
        num_leaves=31,
        subsample=0.95,
        colsample_bytree=0.8,
        random_state=RANDOM_STATE,
        verbose=-1,
        n_jobs=1,
        class_weight="balanced",
    )


class SafeModelService:
    def __init__(self) -> None:
        started = time.perf_counter()
        dataset = pd.read_csv(DATASET_PATH)
        self.feature_columns = [col for col in dataset.columns if col not in METADATA_COLUMNS]
        train_df = dataset.copy()
        self.stage1 = build_stage1_model()
        y_stage1 = (train_df["target_label"] == FOCUSED).astype(int)
        self.stage1.fit(train_df[self.feature_columns], y_stage1)

        self.stage2 = build_stage2_model()
        stage2_train = train_df[train_df["target_label"] != FOCUSED].copy()
        y_stage2 = (stage2_train["target_label"] == "unstable").astype(int)
        self.stage2.fit(stage2_train[self.feature_columns], y_stage2)

        self.training_overview = {
            "dataset_path": str(DATASET_PATH),
            "feature_count": len(self.feature_columns),
            "threshold": MODEL_PROFILES["safe"]["threshold"],
            "startup_mode": "trained",
            "startup_seconds": round(time.perf_counter() - started, 3),
            "profiles": MODEL_PROFILES,
        }

    @classmethod
    def from_artifact(cls, artifact: dict[str, Any]) -> "SafeModelService":
        service = cls.__new__(cls)
        service.feature_columns = artifact["feature_columns"]
        service.stage1 = artifact["stage1"]
        service.stage2 = artifact["stage2"]
        service.training_overview = artifact["training_overview"]
        service.training_overview["startup_mode"] = "artifact"
        return service

    def to_artifact(self) -> dict[str, Any]:
        return {
            "feature_columns": self.feature_columns,
            "stage1": self.stage1,
            "stage2": self.stage2,
            "training_overview": self.training_overview,
        }

    def _frame_from_payload(self, payload: dict[str, Any]) -> pd.DataFrame:
        row = {feature: np.nan for feature in self.feature_columns}
        for key, value in payload.items():
            if key in row:
                row[key] = value
        return pd.DataFrame([row], columns=self.feature_columns)

    def predict(self, payload: dict[str, Any], model_profile: str = "safe") -> dict[str, Any]:
        frame = self._frame_from_payload(payload)
        profile = MODEL_PROFILES.get(model_profile, MODEL_PROFILES["safe"])
        threshold = float(profile["threshold"])
        focused_proba = float(self.stage1.predict_proba(frame)[:, 1][0])
        stage2_unstable_proba = float(self.stage2.predict_proba(frame)[:, 1][0])
        if focused_proba >= threshold:
            pred_label = "focused"
        else:
            pred_label = "unstable" if stage2_unstable_proba >= 0.5 else "unfocused"
        return {
            "prediction": pred_label,
            "model_profile": model_profile if model_profile in MODEL_PROFILES else "safe",
            "model_display_name": profile["display_name"],
            "threshold": threshold,
            "probabilities": {
                "focused_gate": focused_proba,
                "unstable_given_not_focused": stage2_unstable_proba,
                "unfocused_given_not_focused": 1 - stage2_unstable_proba,
            },
            "used_feature_count": int(frame.notna().sum(axis=1).iloc[0]),
        }

def load_or_train_service() -> SafeModelService:
    if ARTIFACT_PATH.exists():
        with ARTIFACT_PATH.open("rb") as artifact_file:
            return SafeModelService.from_artifact(pickle.load(artifact_file))

    service = SafeModelService()
    with ARTIFACT_PATH.open("wb") as artifact_file:
        pickle.dump(service.to_artifact(), artifact_file, protocol=pickle.HIGHEST_PROTOCOL)
    return service


SERVICE = load_or_train_service()


class RequestHandler(BaseHTTPRequestHandler):
    def _send_json(self, status: int, payload: dict[str, Any]) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self) -> None:  # noqa: N802
        self._send_json(200, {"ok": True})

    def do_GET(self) -> None:  # noqa: N802
        if self.path == "/health":
            self._send_json(200, {"ok": True, "service": SERVICE.training_overview})
            return
        if self.path == "/profiles":
            self._send_json(200, {"profiles": MODEL_PROFILES})
            return
        if self.path == "/schema":
            self._send_json(
                200,
                {
                    "feature_columns": SERVICE.feature_columns,
                    "profiles": MODEL_PROFILES,
                },
            )
            return
        self._send_json(404, {"error": "Not found"})

    def do_POST(self) -> None:  # noqa: N802
        if self.path != "/predict-window":
            self._send_json(404, {"error": "Not found"})
            return
        try:
            content_length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(content_length) if content_length > 0 else b"{}"
            payload = json.loads(raw.decode("utf-8"))
            if not isinstance(payload, dict):
                raise ValueError("Payload must be a JSON object.")
            model_profile = str(payload.pop("model_profile", "safe"))
            prediction = SERVICE.predict(payload, model_profile=model_profile)
            self._send_json(200, prediction)
        except Exception as exc:  # pragma: no cover
            self._send_json(400, {"error": str(exc)})


def main() -> None:
    server = ThreadingHTTPServer(("127.0.0.1", 8008), RequestHandler)
    print("Round 06 safe model server running on http://127.0.0.1:8008", flush=True)
    print(json.dumps(SERVICE.training_overview, ensure_ascii=False), flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
