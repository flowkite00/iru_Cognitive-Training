from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

try:
    from .safe_model_server import MODEL_PROFILES, SERVICE
except ImportError:  # pragma: no cover - supports running from this directory.
    from safe_model_server import MODEL_PROFILES, SERVICE

app = FastAPI(title="LRU Attention ML Service", version="round-06-safe")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "ok": True,
        "service": SERVICE.training_overview,
    }


@app.get("/profiles")
def profiles() -> dict[str, Any]:
    return {"profiles": MODEL_PROFILES}


@app.get("/schema")
def schema() -> dict[str, Any]:
    return {
        "feature_columns": SERVICE.feature_columns,
        "profiles": MODEL_PROFILES,
    }


@app.post("/predict-window")
def predict_window(payload: dict[str, Any]) -> dict[str, Any]:
    if not isinstance(payload, dict):
        raise HTTPException(status_code=400, detail="Payload must be a JSON object.")

    request_payload = dict(payload)
    model_profile = str(request_payload.pop("model_profile", "safe"))

    try:
        return SERVICE.predict(request_payload, model_profile=model_profile)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
