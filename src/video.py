from pathlib import Path

from moviepy import ImageClip, AudioFileClip, concatenate_videoclips, concatenate_audioclips, CompositeAudioClip

from src.config import settings


def build_video(
    slide_paths: list[str],
    output: str = "output/slideshow.mp4",
    music: str | None = None,
    voiceover_paths: list[str] | None = None,
    duration_per_slide: float | None = None,
) -> str:
    """Stitch slides into an MP4 video with optional voiceover and background music."""
    default_duration = duration_per_slide or settings.slide_duration

    clips = []
    voice_clips = []

    for i, path in enumerate(slide_paths):
        # If voiceover exists for this slide, match slide duration to audio
        if voiceover_paths and i < len(voiceover_paths):
            voice = AudioFileClip(voiceover_paths[i])
            voice_clips.append(voice)
            # Add a small buffer after the voice ends
            slide_duration = voice.duration + 0.5
        else:
            slide_duration = default_duration

        clip = ImageClip(path, duration=slide_duration)
        clips.append(clip)

    video = concatenate_videoclips(clips, method="compose")

    # Build audio tracks
    audio_tracks = []

    # Voiceover: concatenate per-slide voice clips
    if voice_clips:
        # Pad each voice clip to match its slide duration
        padded = []
        for i, vc in enumerate(voice_clips):
            slide_dur = clips[i].duration
            if vc.duration < slide_dur:
                # Voice clip is shorter than slide — that's fine, silence fills the gap
                padded.append(vc)
            else:
                padded.append(vc.subclipped(0, slide_dur))
        voiceover_audio = concatenate_audioclips(padded)
        audio_tracks.append(voiceover_audio)

    # Background music
    if music:
        bg = AudioFileClip(music)
        if bg.duration > video.duration:
            bg = bg.subclipped(0, video.duration)
        else:
            loops = int(video.duration / bg.duration) + 1
            bg = concatenate_audioclips([bg] * loops).subclipped(0, video.duration)
        # Lower volume if voiceover is present
        if voice_clips:
            bg = bg.with_volume_scaled(0.3)
        audio_tracks.append(bg)

    if audio_tracks:
        if len(audio_tracks) == 1:
            video = video.with_audio(audio_tracks[0])
        else:
            video = video.with_audio(CompositeAudioClip(audio_tracks))

    has_audio = bool(audio_tracks)
    Path(output).parent.mkdir(parents=True, exist_ok=True)
    video.write_videofile(
        output,
        fps=24,
        codec="libx264",
        audio_codec="aac" if has_audio else None,
        logger="bar",
    )

    # Clean up
    video.close()
    for clip in clips:
        clip.close()
    for vc in voice_clips:
        vc.close()

    return output
