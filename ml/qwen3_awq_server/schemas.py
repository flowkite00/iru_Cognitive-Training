from typing import Any, Literal
from uuid import uuid4

from pydantic import BaseModel


class ChatMessage(BaseModel):
    role: Literal["system", "developer", "user", "assistant", "tool"]
    content: str | list[dict[str, Any]]


class ChatCompletionRequest(BaseModel):
    model: str | None = None
    messages: list[ChatMessage]
    temperature: float = 0.2
    max_tokens: int | None = 900
    top_p: float | None = None
    response_format: dict[str, Any] | None = None
    stream: bool = False


class ModelCard(BaseModel):
    id: str
    object: str = "model"
    owned_by: str = "lru"


class ModelListResponse(BaseModel):
    object: str = "list"
    data: list[ModelCard]


def chat_completion_response(model: str, content: str) -> dict[str, Any]:
    return {
        "id": f"chatcmpl-{uuid4().hex}",
        "object": "chat.completion",
        "model": model,
        "choices": [
            {
                "index": 0,
                "message": {
                    "role": "assistant",
                    "content": content,
                },
                "finish_reason": "stop",
            }
        ],
    }
