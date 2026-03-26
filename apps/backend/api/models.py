from datetime import datetime
from typing import Literal

from pydantic import BaseModel, model_validator


class JobCreateRequest(BaseModel):
    topic: str | None = None
    sentences: list[str] | None = None
    count: int = 5
    image_source: Literal["stock", "fireworks", "replicate"] = "stock"
    voiceover: bool = False
    voice_id: str = "JBFqnCBsd6RMkjVDRZzb"
    music_filename: str | None = None
    slide_duration: float = 4.0

    @model_validator(mode="after")
    def check_topic_or_sentences(self):
        if not self.topic and not self.sentences:
            raise ValueError("Either 'topic' or 'sentences' must be provided")
        return self


class UpdateSentencesRequest(BaseModel):
    sentences: list[str]


class RegenerateImageRequest(BaseModel):
    source: Literal["stock", "fireworks", "replicate"] | None = None
    prompt: str | None = None


class TextStyleRequest(BaseModel):
    fontSize: int = 58
    fontWeight: Literal["light", "medium", "bold", "black"] = "bold"
    textColor: str = "#ffffff"
    strokeSize: int = 0
    strokeColor: str = "#000000"
    labelColor: str = "#ffc83c"
    background: Literal["none", "dark_box", "highlight"] = "dark_box"
    position: Literal["top", "center", "bottom"] = "top"


class JobStatusResponse(BaseModel):
    job_id: str
    status: Literal["pending", "running", "awaiting_review", "completed", "failed"]
    current_step: str | None = None
    current_phase: str | None = None
    progress: float = 0.0
    steps_completed: list[str] = []
    sentences: list[str] | None = None
    keywords: list[str] | None = None
    image_urls: list[str] | None = None
    slide_urls: list[str] | None = None
    video_url: str | None = None
    error: str | None = None
    created_at: datetime
