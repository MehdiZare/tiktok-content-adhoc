import asyncio
import traceback
import uuid
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path

from langsmith import traceable

from api.models import JobCreateRequest


STEPS = [
    "research_topic",
    "generate_sentences",
    "extract_keywords",
    "fetch_images",
    "validate_images",
    "compose_slides",
    "generate_voiceover",
    "build_video",
]

STEP_PROGRESS = {step: (i + 1) / len(STEPS) for i, step in enumerate(STEPS)}


@dataclass
class JobState:
    job_id: str
    config: JobCreateRequest
    status: str = "pending"
    current_step: str | None = None
    progress: float = 0.0
    steps_completed: list[str] = field(default_factory=list)
    sentences: list[str] | None = None
    keywords: list[str] | None = None
    image_paths: list[str] | None = None
    slide_paths: list[str] | None = None
    video_path: str | None = None
    error: str | None = None
    created_at: datetime = field(default_factory=datetime.now)
    event_queues: list[asyncio.Queue] = field(default_factory=list)
    task: asyncio.Task | None = None


class JobManager:
    def __init__(self):
        self.jobs: dict[str, JobState] = {}

    def _push_event(self, job: JobState, event: str, data: dict):
        for q in job.event_queues:
            q.put_nowait({"event": event, "data": data})

    def _progress_callback(self, job: JobState, step: str, status: str, data: dict | None = None):
        if status == "started":
            job.current_step = step
            job.progress = STEP_PROGRESS.get(step, job.progress) - (1 / len(STEPS) / 2)
            self._push_event(job, "step_started", {"step": step, "progress": job.progress})
        elif status == "completed":
            if step not in job.steps_completed:
                job.steps_completed.append(step)
            job.progress = STEP_PROGRESS.get(step, job.progress)
            event_data = {"step": step, "progress": job.progress}
            if data:
                if "sentences" in data:
                    job.sentences = data["sentences"]
                    event_data["sentences"] = data["sentences"]
                if "keywords" in data:
                    job.keywords = data["keywords"]
                    event_data["keywords"] = data["keywords"]
            self._push_event(job, "step_completed", event_data)
        elif status == "progress" and data:
            self._push_event(job, step, data)

    def _run_job_sync(self, job: JobState):
        self._run_pipeline_traced(job)

    @traceable(run_type="chain", name="tiktok_slideshow_pipeline")
    def _run_pipeline_traced(self, job: JobState):
        from src.config import Settings
        from src.graph import build_graph
        from src.compose import compose_slide
        from src.video import build_video
        from functools import partial

        config = job.config
        job_dir = Path("jobs") / job.job_id
        job_settings = Settings(output_dir=job_dir)
        job_settings.ensure_dirs()

        # Build initial graph state
        cb = partial(self._progress_callback, job)
        initial_state: dict = {
            "image_source": config.image_source,
            "_progress_callback": cb,
        }
        if config.sentences:
            initial_state["sentences"] = config.sentences
        else:
            initial_state["topic"] = config.topic
            initial_state["count"] = config.count

        # Patch the module-level settings so nodes use job-scoped dirs
        import src.config as config_module
        original_settings = config_module.settings
        config_module.settings = job_settings
        try:
            # Run LangGraph pipeline
            graph = build_graph()
            result = graph.invoke(initial_state)

            sentences = result["sentences"]
            image_paths = result["image_paths"]
            job.sentences = sentences
            job.image_paths = image_paths

            # Compose slides
            cb("compose_slides", "started")
            slide_paths = []
            for i, (img_path, text) in enumerate(zip(image_paths, sentences)):
                slide = compose_slide(img_path, text, i)
                slide_paths.append(slide)
                self._push_event(job, "slide_composed", {
                    "index": i,
                    "progress": STEP_PROGRESS["compose_slides"],
                })
            job.slide_paths = slide_paths
            cb("compose_slides", "completed")

            # Generate voiceover if requested
            voiceover_paths = None
            if config.voiceover:
                cb("generate_voiceover", "started")
                from src.voiceover import generate_voiceover
                voiceover_paths = generate_voiceover(
                    sentences,
                    output_dir=job_settings.audio_dir,
                    voice_id=config.voice_id,
                )
                cb("generate_voiceover", "completed")
            else:
                job.steps_completed.append("generate_voiceover")

            # Build video
            cb("build_video", "started")
            music_path = None
            if config.music_filename:
                music_path = str(Path("uploads") / config.music_filename)
            video_output = str(job_dir / "slideshow.mp4")
            build_video(
                slide_paths=slide_paths,
                output=video_output,
                music=music_path,
                voiceover_paths=voiceover_paths,
                duration_per_slide=config.slide_duration,
            )
            job.video_path = video_output
            cb("build_video", "completed")
        finally:
            config_module.settings = original_settings

    async def create_job(self, config: JobCreateRequest) -> str:
        job_id = uuid.uuid4().hex[:12]
        job = JobState(job_id=job_id, config=config)
        self.jobs[job_id] = job

        async def run():
            job.status = "running"
            self._push_event(job, "job_started", {"job_id": job_id})
            try:
                await asyncio.to_thread(self._run_job_sync, job)
                job.status = "completed"
                self._push_event(job, "job_completed", {"job_id": job_id, "progress": 1.0})
            except Exception as e:
                job.status = "failed"
                job.error = str(e)
                traceback.print_exc()
                self._push_event(job, "job_failed", {"error": str(e)})
            finally:
                # Signal end of stream
                for q in job.event_queues:
                    q.put_nowait(None)

        job.task = asyncio.create_task(run())
        return job_id

    def get_job(self, job_id: str) -> JobState | None:
        return self.jobs.get(job_id)

    def subscribe(self, job: JobState) -> asyncio.Queue:
        q: asyncio.Queue = asyncio.Queue()
        job.event_queues.append(q)
        return q

    def unsubscribe(self, job: JobState, q: asyncio.Queue):
        if q in job.event_queues:
            job.event_queues.remove(q)


manager = JobManager()
