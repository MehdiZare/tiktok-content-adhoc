from pathlib import Path

from elevenlabs.client import ElevenLabs
from langsmith import traceable

from src.config import settings


@traceable(run_type="tool", name="generate_voiceover")
def generate_voiceover(
    sentences: list[str],
    output_dir: Path | None = None,
    voice_id: str = "JBFqnCBsd6RMkjVDRZzb",  # "George" — natural male voice
) -> list[str]:
    """Generate per-slide voiceover audio using ElevenLabs TTS.

    Returns a list of paths to mp3 files, one per sentence.
    """
    out = output_dir or settings.output_dir / "audio"
    out.mkdir(parents=True, exist_ok=True)

    client = ElevenLabs(api_key=settings.elevenlabs_api_key)
    audio_paths = []

    for i, text in enumerate(sentences):
        print(f"  Generating voiceover {i+1}/{len(sentences)}")
        audio_generator = client.text_to_speech.convert(
            voice_id=voice_id,
            text=text,
            model_id="eleven_v3",
            output_format="mp3_44100_128",
        )

        path = out / f"voice_{i:03d}.mp3"
        with open(path, "wb") as f:
            for chunk in audio_generator:
                f.write(chunk)
        audio_paths.append(str(path))

    return audio_paths
