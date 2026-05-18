from typing import Any

from fastapi import Depends, FastAPI, Header, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from .backends import ChatBackend, create_backend
from .schemas import ChatCompletionRequest, ModelCard, ModelListResponse, chat_completion_response
from .settings import Settings, get_settings

settings = get_settings()
backend = create_backend(settings)

app = FastAPI(title=settings.service_name, version=settings.service_version)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


def require_api_key(
    authorization: str | None = Header(default=None),
    current_settings: Settings = Depends(get_settings),
) -> None:
    if not current_settings.api_key:
        return
    expected = f"Bearer {current_settings.api_key}"
    if authorization != expected:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid API key.",
        )


@app.get("/health")
def health(current_settings: Settings = Depends(get_settings)) -> dict[str, Any]:
    return {
        "ok": True,
        "service": current_settings.service_name,
        "version": current_settings.service_version,
        "backend": current_settings.backend,
        "model": current_settings.model,
    }


@app.get("/v1/models", dependencies=[Depends(require_api_key)])
def models(current_settings: Settings = Depends(get_settings)) -> ModelListResponse:
    return ModelListResponse(data=[ModelCard(id=current_settings.model)])


@app.post("/v1/chat/completions", dependencies=[Depends(require_api_key)])
async def chat_completions(
    request: ChatCompletionRequest,
    current_settings: Settings = Depends(get_settings),
    chat_backend: ChatBackend = Depends(lambda: backend),
) -> dict[str, Any] | StreamingResponse:
    if not request.messages:
        raise HTTPException(status_code=400, detail="messages must not be empty.")

    if request.stream:
        return StreamingResponse(
            chat_backend.stream(request),
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "X-Accel-Buffering": "no",
            },
        )

    try:
        content = await chat_backend.complete(request)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    return chat_completion_response(request.model or current_settings.model, content)
