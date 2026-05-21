import re
from abc import ABC, abstractmethod
from typing import Any, AsyncIterator

import httpx

from .schemas import ChatCompletionRequest, chat_completion_stream_events
from .settings import Settings


class ChatBackend(ABC):
    @abstractmethod
    async def complete(self, request: ChatCompletionRequest) -> str:
        """Return assistant message content."""

    async def stream(self, request: ChatCompletionRequest) -> AsyncIterator[str]:
        """Return OpenAI-compatible server-sent events."""
        content = await self.complete(request)
        settings = getattr(self, "settings", None)
        model = request.model or (settings.model if settings is not None else "mock")
        for event in chat_completion_stream_events(model, content):
            yield event


class MockChatBackend(ChatBackend):
    async def complete(self, request: ChatCompletionRequest) -> str:
        last_user_message = next(
            (
                message.content
                for message in reversed(request.messages)
                if message.role == "user"
            ),
            "",
        )
        if not isinstance(last_user_message, str):
            last_user_message = str(last_user_message)

        if request.response_format and request.response_format.get("type") == "json_object":
            return (
                '{"answer":"로컬 mock LLM 응답입니다. vLLM 연결 전 Spring 연동을 검증할 수 있습니다.",'
                '"evidence":["mock backend", "request accepted"]}'
            )
        return "로컬 mock LLM 응답입니다. 받은 질문: " + last_user_message[:300]


class VllmProxyBackend(ChatBackend):
    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    async def complete(self, request: ChatCompletionRequest) -> str:
        base_url = self.settings.vllm_base_url.rstrip("/")
        headers = {"Content-Type": "application/json"}
        if self.settings.vllm_api_key:
            headers["Authorization"] = f"Bearer {self.settings.vllm_api_key}"

        payload = request.model_dump(by_alias=True, exclude_none=True)
        payload["model"] = request.model or self.settings.model
        async with httpx.AsyncClient(timeout=self.settings.request_timeout_seconds) as client:
            response = await client.post(
                f"{base_url}/chat/completions",
                headers=headers,
                json=payload,
            )
            try:
                response.raise_for_status()
            except httpx.HTTPStatusError as exc:
                raise RuntimeError(
                    "vLLM request failed: "
                    f"status={response.status_code}, body={response.text[:2000]}"
                ) from exc
            body = response.json()

        content = body.get("choices", [{}])[0].get("message", {}).get("content", "")
        if not isinstance(content, str) or not content.strip():
            raise ValueError("vLLM response content is empty.")
        return maybe_strip_thinking(content, self.settings.strip_thinking)

    async def stream(self, request: ChatCompletionRequest) -> AsyncIterator[str]:
        base_url = self.settings.vllm_base_url.rstrip("/")
        headers = {
            "Accept": "text/event-stream",
            "Content-Type": "application/json",
        }
        if self.settings.vllm_api_key:
            headers["Authorization"] = f"Bearer {self.settings.vllm_api_key}"

        payload = request.model_dump(by_alias=True, exclude_none=True)
        payload["model"] = request.model or self.settings.model
        payload["stream"] = True
        async with httpx.AsyncClient(timeout=self.settings.request_timeout_seconds) as client:
            async with client.stream(
                "POST",
                f"{base_url}/chat/completions",
                headers=headers,
                json=payload,
            ) as response:
                try:
                    response.raise_for_status()
                except httpx.HTTPStatusError as exc:
                    body = await response.aread()
                    raise RuntimeError(
                        "vLLM streaming request failed: "
                        f"status={response.status_code}, body={body.decode(errors='replace')[:2000]}"
                    ) from exc

                async for chunk in response.aiter_text():
                    if chunk:
                        yield chunk


class TransformersBackend(ChatBackend):
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._tokenizer = None
        self._model = None

    async def complete(self, request: ChatCompletionRequest) -> str:
        tokenizer, model = self._load()
        messages = [
            {"role": message.role, "content": message.content}
            for message in request.messages
            if message.role in {"system", "user", "assistant"}
        ]
        text = tokenizer.apply_chat_template(
            messages,
            tokenize=False,
            add_generation_prompt=True,
            enable_thinking=self.settings.enable_thinking,
        )
        inputs = tokenizer([text], return_tensors="pt").to(model.device)
        output_ids = model.generate(
            **inputs,
            max_new_tokens=request.max_tokens or 900,
            temperature=request.temperature,
            do_sample=request.temperature > 0,
        )[0][len(inputs.input_ids[0]):]
        content = tokenizer.decode(output_ids, skip_special_tokens=True).strip()
        return maybe_strip_thinking(content, self.settings.strip_thinking)

    def _load(self) -> tuple[Any, Any]:
        if self._tokenizer is not None and self._model is not None:
            return self._tokenizer, self._model

        try:
            from transformers import AutoModelForCausalLM, AutoTokenizer
        except ImportError as exc:
            raise RuntimeError(
                "Transformers backend requires optional GPU dependencies. "
                "Install requirements-transformers.txt or use LRU_LLM_BACKEND=vllm_proxy."
            ) from exc

        self._tokenizer = AutoTokenizer.from_pretrained(self.settings.model)
        self._model = AutoModelForCausalLM.from_pretrained(
            self.settings.model,
            torch_dtype="auto",
            device_map="auto",
        )
        return self._tokenizer, self._model


def create_backend(settings: Settings) -> ChatBackend:
    backend = settings.backend.lower()
    if backend == "mock":
        return MockChatBackend()
    if backend == "vllm_proxy":
        return VllmProxyBackend(settings)
    if backend == "transformers":
        return TransformersBackend(settings)
    raise ValueError(f"Unsupported LRU_LLM_BACKEND: {settings.backend}")


def maybe_strip_thinking(content: str, strip: bool) -> str:
    if not strip:
        return content
    return re.sub(r"(?is)<think>.*?</think>", "", content).strip()
