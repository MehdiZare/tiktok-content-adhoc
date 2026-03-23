import os
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, model_validator
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    openai_api_key: str = ""
    unsplash_access_key: str = ""
    fireworks_api_key: str = ""
    elevenlabs_api_key: str = ""
    perplexity_api_key: str = ""
    replicate_api_token: str = ""
    slide_duration: int = 4
    width: int = 1080
    height: int = 1920
    font_size: int = 48
    output_dir: Path = Path("output")

    model_config = {"env_file": ".env", "env_file_encoding": "utf-8"}

    @model_validator(mode="after")
    def export_keys_to_env(self):
        """Export API keys to env vars so third-party SDKs (langchain, replicate) can find them."""
        if self.openai_api_key:
            os.environ.setdefault("OPENAI_API_KEY", self.openai_api_key)
        if self.replicate_api_token:
            os.environ.setdefault("REPLICATE_API_TOKEN", self.replicate_api_token)
        return self

    @property
    def images_dir(self) -> Path:
        return self.output_dir / "images"

    @property
    def slides_dir(self) -> Path:
        return self.output_dir / "slides"

    @property
    def audio_dir(self) -> Path:
        return self.output_dir / "audio"

    def ensure_dirs(self):
        self.images_dir.mkdir(parents=True, exist_ok=True)
        self.slides_dir.mkdir(parents=True, exist_ok=True)
        self.audio_dir.mkdir(parents=True, exist_ok=True)


class SlideshowState(BaseModel):
    topic: str = ""
    count: int = 5
    sentences: list[str] = []
    image_source: Literal["dalle", "stock", "fireworks", "replicate"] = "stock"
    keywords: list[str] = []
    image_paths: list[str] = []


settings = Settings()
