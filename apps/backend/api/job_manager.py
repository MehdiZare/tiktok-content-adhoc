import asyncio
import traceback
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path

from langsmith import traceable

from api.models import JobCreateRequest
from api import db


PHASES = ["sentences", "images", "slides", "video"]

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
    current_phase: str | None = None
    progress: float = 0.0
    steps_completed: list[str] = field(default_factory=list)
    sentences: list[str] | None = None
    keywords: list[str] | None = None
    image_paths: list[str] | None = None
    slide_paths: list[str] | None = None
    video_path: str | None = None
    text_style: dict | None = None
    error: str | None = None
    created_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
    event_queues: list[asyncio.Queue] = field(default_factory=list)
    task: asyncio.Task | None = None
    # Internal state for phase management
    _job_settings: object | None = field(default=None, repr=False)
    _graph_result: dict | None = field(default=None, repr=False)


class JobManager:
    def __init__(self):
        self.jobs: dict[str, JobState] = {}
        self._loop: asyncio.AbstractEventLoop | None = None

    async def init(self):
        """Initialize DB and load persisted jobs into memory."""
        await db.init_db()
        rows = await db.load_all_jobs()
        for row in rows:
            job = JobState(
                job_id=row["job_id"],
                config=row["config"],
                status=row["status"],
                current_step=row["current_step"],
                current_phase=row["current_phase"],
                progress=row["progress"],
                steps_completed=row["steps_completed"],
                sentences=row["sentences"],
                keywords=row["keywords"],
                image_paths=row["image_paths"],
                slide_paths=row["slide_paths"],
                video_path=row["video_path"],
                error=row["error"],
                created_at=row["created_at"],
            )
            # Running jobs that were interrupted become awaiting_review at their last phase
            if job.status == "running":
                job.status = "awaiting_review"
            self.jobs[job.job_id] = job

    def _save(self, job: JobState):
        """Schedule a DB save (thread-safe)."""
        if self._loop and self._loop.is_running():
            self._loop.call_soon_threadsafe(
                lambda: self._loop.create_task(db.save_job(job))
            )
        else:
            asyncio.ensure_future(db.save_job(job))

    def _push_event(self, job: JobState, event: str, data: dict):
        msg = {"event": event, "data": data}
        for q in job.event_queues:
            if self._loop and self._loop.is_running():
                self._loop.call_soon_threadsafe(q.put_nowait, msg)
            else:
                q.put_nowait(msg)

    def _close_streams(self, job: JobState):
        """Send None to all queues to terminate SSE streams."""
        for q in job.event_queues:
            if self._loop and self._loop.is_running():
                self._loop.call_soon_threadsafe(q.put_nowait, None)
            else:
                q.put_nowait(None)

    def _progress_callback(self, job: JobState, step: str, status: str, data: dict | None = None):
        if status == "started":
            job.current_step = step
            job.progress = STEP_PROGRESS.get(step, job.progress) - (1 / len(STEPS) / 2)
            self._push_event(job, "step_started", {"step": step, "progress": job.progress})
        elif status == "completed":
            if step not in job.steps_completed:
                job.steps_completed.append(step)
            job.progress = STEP_PROGRESS.get(step, job.progress)
            event_data: dict = {"step": step, "progress": job.progress}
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

    def _get_job_settings(self, job: JobState):
        from src.config import Settings
        if not job._job_settings:
            # Use ET datetime with seconds for the folder name
            from zoneinfo import ZoneInfo
            et_now = job.created_at.astimezone(ZoneInfo("America/New_York"))
            folder_name = et_now.strftime("%Y%m%d_%H%M%S")
            # Store outputs at project root: ../../outputs/<timestamp>/
            project_root = Path(__file__).resolve().parent.parent.parent.parent
            job_dir = project_root / "outputs" / folder_name
            job._job_settings = Settings(output_dir=job_dir)
            job._job_settings.ensure_dirs()
        return job._job_settings

    def _patch_settings(self, job: JobState):
        """Temporarily swap module-level settings for job-scoped dirs."""
        import src.config as config_module
        self._original_settings = config_module.settings
        config_module.settings = self._get_job_settings(job)

    def _unpatch_settings(self):
        import src.config as config_module
        config_module.settings = self._original_settings

    # ---- Phase 1: Research + Sentences ----
    @traceable(run_type="chain", name="phase_1_sentences")
    def _run_phase_1(self, job: JobState):
        """Run research + sentence generation + keyword extraction."""
        from src.graph import build_graph
        from functools import partial

        config = job.config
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

        self._patch_settings(job)
        try:
            graph = build_graph()
            result = graph.invoke(initial_state)
            job._graph_result = result
            job.sentences = result["sentences"]
            job.keywords = result.get("keywords")
            job.image_paths = result.get("image_paths")
        finally:
            self._unpatch_settings()

    # ---- Phase 2: Images (keywords → fetch → validate) ----
    @traceable(run_type="chain", name="phase_2_images")
    def _run_phase_2(self, job: JobState):
        """Re-run keyword extraction + image fetch + validation with current sentences."""
        from src.nodes.keyword_extract import extract_keywords
        from src.nodes.image_fetch import fetch_images
        from src.nodes.image_validate import validate_images
        from functools import partial

        cb = partial(self._progress_callback, job)

        state: dict = {
            "sentences": job.sentences,
            "topic": job.config.topic or "",
            "image_source": job.config.image_source,
        }

        self._patch_settings(job)
        try:
            # Re-extract keywords (sentences may have been edited)
            cb("extract_keywords", "started")
            result = extract_keywords(state)
            state.update(result)
            job.keywords = result.get("keywords", job.keywords)
            cb("extract_keywords", "completed", {"keywords": job.keywords})

            # Fetch images
            cb("fetch_images", "started")
            result = fetch_images(state)
            state.update(result)
            for i in range(len(result.get("image_paths", []))):
                self._push_event(job, "image_fetched", {"index": i})
            cb("fetch_images", "completed")

            # Validate
            cb("validate_images", "started")
            result = validate_images(state)
            state.update(result)
            cb("validate_images", "completed")

            job.image_paths = state.get("image_paths", [])
        finally:
            self._unpatch_settings()

    # ---- Phase 3: Compose slides ----
    @traceable(run_type="chain", name="phase_3_slides")
    def _run_phase_3(self, job: JobState):
        """Compose text overlays on images."""
        from src.compose import compose_slide
        from functools import partial

        cb = partial(self._progress_callback, job)

        self._patch_settings(job)
        try:
            cb("compose_slides", "started")
            slide_paths = []
            for i, (img_path, text) in enumerate(zip(job.image_paths, job.sentences)):
                slide = compose_slide(img_path, text, i, style=job.text_style)
                slide_paths.append(slide)
                self._push_event(job, "slide_composed", {
                    "index": i,
                    "progress": STEP_PROGRESS["compose_slides"],
                })
            job.slide_paths = slide_paths
            cb("compose_slides", "completed")
        finally:
            self._unpatch_settings()

    # ---- Phase 4: Build video ----
    @traceable(run_type="chain", name="phase_4_video")
    def _run_phase_4(self, job: JobState):
        """Build final video with optional voiceover and music."""
        from src.video import build_video
        from functools import partial

        cb = partial(self._progress_callback, job)
        config = job.config
        job_settings = self._get_job_settings(job)

        self._patch_settings(job)
        try:
            # Voiceover
            voiceover_paths = None
            if config.voiceover:
                cb("generate_voiceover", "started")
                from src.voiceover import generate_voiceover
                voiceover_paths = generate_voiceover(
                    job.sentences,
                    output_dir=job_settings.output_dir / "audio",
                    voice_id=config.voice_id,
                )
                cb("generate_voiceover", "completed")
            else:
                if "generate_voiceover" not in job.steps_completed:
                    job.steps_completed.append("generate_voiceover")

            # Video
            cb("build_video", "started")
            music_path = None
            if config.music_filename:
                music_path = str(Path("uploads") / config.music_filename)
            video_output = str(job_settings.output_dir / "slideshow.mp4")
            build_video(
                slide_paths=job.slide_paths,
                output=video_output,
                music=music_path,
                voiceover_paths=voiceover_paths,
                duration_per_slide=config.slide_duration,
            )
            job.video_path = video_output
            cb("build_video", "completed")
        finally:
            self._unpatch_settings()

    # ---- Job lifecycle ----

    def _pause_at_phase(self, job: JobState, phase: str):
        """Pause the job for user review after a phase completes."""
        job.status = "awaiting_review"
        job.current_phase = phase
        self._save(job)
        self._push_event(job, "phase_complete", {
            "phase": phase,
            "progress": job.progress,
            "sentences": job.sentences,
            "keywords": job.keywords,
        })
        self._close_streams(job)

    async def create_job(self, config: JobCreateRequest) -> str:
        self._loop = asyncio.get_running_loop()
        job_id = uuid.uuid4().hex[:12]
        job = JobState(job_id=job_id, config=config)
        self.jobs[job_id] = job
        await db.save_job(job)

        async def run():
            job.status = "running"
            self._push_event(job, "job_started", {"job_id": job_id})
            try:
                # Phase 1: sentences
                await asyncio.to_thread(self._run_phase_1, job)
                self._pause_at_phase(job, "sentences")
            except Exception as e:
                job.status = "failed"
                job.error = str(e)
                traceback.print_exc()
                await db.save_job(job)
                self._push_event(job, "job_failed", {"error": str(e)})
                self._close_streams(job)

        job.task = asyncio.create_task(run())
        return job_id

    async def continue_job(self, job_id: str) -> bool:
        """Continue to the next phase after user review."""
        self._loop = asyncio.get_running_loop()
        job = self.jobs.get(job_id)
        if not job or job.status != "awaiting_review":
            return False

        phase = job.current_phase
        job.status = "running"

        async def run_next():
            try:
                if phase == "sentences":
                    await asyncio.to_thread(self._run_phase_2, job)
                    self._pause_at_phase(job, "images")
                elif phase == "images":
                    await asyncio.to_thread(self._run_phase_3, job)
                    self._pause_at_phase(job, "slides")
                elif phase == "slides":
                    await asyncio.to_thread(self._run_phase_4, job)
                    job.status = "completed"
                    await db.save_job(job)
                    self._push_event(job, "job_completed", {"job_id": job_id, "progress": 1.0})
                    self._close_streams(job)
            except Exception as e:
                job.status = "failed"
                job.error = str(e)
                traceback.print_exc()
                await db.save_job(job)
                self._push_event(job, "job_failed", {"error": str(e)})
                self._close_streams(job)

        job.task = asyncio.create_task(run_next())
        return True

    def update_style(self, job_id: str, style: dict) -> bool:
        """Update text style for a job."""
        job = self.jobs.get(job_id)
        if not job:
            return False
        job.text_style = style
        return True

    async def update_sentences(self, job_id: str, sentences: list[str]) -> bool:
        """Update sentences for a job (while in awaiting_review)."""
        job = self.jobs.get(job_id)
        if not job or job.status != "awaiting_review":
            return False
        job.sentences = sentences
        await db.save_job(job)
        self._push_event(job, "sentences_updated", {"sentences": sentences})
        return True

    async def regenerate_image(self, job_id: str, index: int, source: str | None = None, prompt: str | None = None) -> bool:
        """Regenerate a single image at the given index."""
        job = self.jobs.get(job_id)
        if not job or job.status != "awaiting_review" or not job.image_paths:
            return False
        if index < 0 or index >= len(job.image_paths):
            return False

        image_source = source or job.config.image_source
        keyword = prompt or (job.keywords[index] if job.keywords and index < len(job.keywords) else "")
        sentence = job.sentences[index] if job.sentences and index < len(job.sentences) else ""

        async def regen():
            self._patch_settings(job)
            try:
                from src.nodes.image_fetch import _fetch_stock, _fetch_fireworks, _fetch_replicate
                self._push_event(job, "image_regenerating", {"index": index})

                if image_source == "stock":
                    path = _fetch_stock(keyword, sentence, index)
                elif image_source == "fireworks":
                    path = _fetch_fireworks(keyword, index)
                elif image_source == "replicate":
                    path = _fetch_replicate(keyword, index)
                else:
                    return

                job.image_paths[index] = path
                self._push_event(job, "image_fetched", {"index": index})
            except Exception as e:
                self._push_event(job, "image_regen_failed", {"index": index, "error": str(e)})
            finally:
                self._unpatch_settings()

        await asyncio.to_thread(lambda: asyncio.run(regen()) if False else None)
        # Run synchronously in thread
        self._patch_settings(job)
        try:
            from src.nodes.image_fetch import _fetch_stock, _fetch_fireworks, _fetch_replicate
            self._push_event(job, "image_regenerating", {"index": index})

            if image_source == "stock":
                path = await asyncio.to_thread(_fetch_stock, keyword, sentence, index)
            elif image_source == "fireworks":
                path = await asyncio.to_thread(_fetch_fireworks, keyword, index)
            elif image_source == "replicate":
                path = await asyncio.to_thread(_fetch_replicate, keyword, index)
            else:
                return False

            job.image_paths[index] = path
            self._push_event(job, "image_fetched", {"index": index})
            return True
        except Exception as e:
            self._push_event(job, "image_regen_failed", {"index": index, "error": str(e)})
            return False
        finally:
            self._unpatch_settings()

    async def recompose_slide(self, job_id: str, index: int) -> bool:
        """Recompose a single slide (after sentence or image edit)."""
        job = self.jobs.get(job_id)
        if not job or not job.image_paths or not job.sentences:
            return False
        if index < 0 or index >= len(job.image_paths):
            return False

        self._patch_settings(job)
        try:
            from src.compose import compose_slide
            slide = await asyncio.to_thread(
                compose_slide, job.image_paths[index], job.sentences[index], index
            )
            if job.slide_paths and index < len(job.slide_paths):
                job.slide_paths[index] = slide
            self._push_event(job, "slide_composed", {"index": index})
            return True
        except Exception as e:
            self._push_event(job, "slide_recompose_failed", {"index": index, "error": str(e)})
            return False
        finally:
            self._unpatch_settings()

    async def delete_job(self, job_id: str) -> bool:
        """Delete a job and its output files."""
        job = self.jobs.get(job_id)
        if not job:
            return False

        # Cancel running task
        if job.task and not job.task.done():
            job.task.cancel()

        # Close SSE streams
        self._close_streams(job)

        # Delete output directory
        job_settings = self._get_job_settings(job)
        output_dir = job_settings.output_dir
        if output_dir.exists():
            import shutil
            shutil.rmtree(output_dir)

        # Remove from DB
        await db.delete_job(job_id)

        # Remove from memory
        del self.jobs[job_id]
        return True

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
