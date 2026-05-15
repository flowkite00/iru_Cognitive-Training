from functools import lru_cache
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings for the local LLM service."""

    model_config = SettingsConfigDict(
        env_prefix="LRU_LLM_",
        env_file=".env",
        extra="ignore",
    )

    service_name: str = "LRU Qwen3 LoRA LLM Service"
    service_version: str = "0.1.0"
    backend: str = Field(default="mock", description="mock, vllm_proxy, or transformers")
    model: str = "lru-qwen3-4b-lora"
    api_key: str = ""
    vllm_base_url: str = "http://127.0.0.1:8001/v1"
    vllm_api_key: str = ""
    request_timeout_seconds: float = 120.0
    max_model_len: int = 8192
    strip_thinking: bool = True
    enable_thinking: bool = False


@lru_cache
def get_settings() -> Settings:
    return Settings()
