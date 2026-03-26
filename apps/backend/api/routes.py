import json
from pathlib import Path

from fastapi import APIRouter, HTTPException, UploadFile
from sse_starlette.sse import EventSourceResponse

from api.models import (
    JobCreateRequest,
    JobStatusResponse,
    UpdateSentencesRequest,
    RegenerateImageRequest,
    TextStyleRequest,
)
from api.job_manager import manager

router = APIRouter(prefix="/api")


@router.get("/jobs")
async def list_jobs() -> list[JobStatusResponse]:
    jobs = []
    for job in manager.jobs.values():
        jobs.append(JobStatusResponse(
            job_id=job.job_id,
            status=job.status,
            current_step=job.current_step,
            current_phase=job.current_phase,
            progress=job.progress,
            steps_completed=job.steps_completed,
            sentences=job.sentences,
            keywords=job.keywords,
            image_urls=[f"/api/jobs/{job.job_id}/images/{i}" for i in range(len(job.image_paths))] if job.image_paths else None,
            slide_urls=[f"/api/jobs/{job.job_id}/slides/{i}" for i in range(len(job.slide_paths))] if job.slide_paths else None,
            video_url=f"/api/jobs/{job.job_id}/video" if job.video_path else None,
            error=job.error,
            created_at=job.created_at,
        ))
    jobs.sort(key=lambda j: j.created_at, reverse=True)
    return jobs


@router.delete("/jobs/{job_id}")
async def delete_job(job_id: str):
    if not await manager.delete_job(job_id):
        raise HTTPException(404, "Job not found")
    return {"ok": True}


@router.post("/jobs")
async def create_job(request: JobCreateRequest):
    job_id = await manager.create_job(request)
    return {"job_id": job_id}


@router.get("/jobs/{job_id}")
async def get_job(job_id: str) -> JobStatusResponse:
    job = manager.get_job(job_id)
    if not job:
        raise HTTPException(404, "Job not found")

    return JobStatusResponse(
        job_id=job.job_id,
        status=job.status,
        current_step=job.current_step,
        current_phase=job.current_phase,
        progress=job.progress,
        steps_completed=job.steps_completed,
        sentences=job.sentences,
        keywords=job.keywords,
        image_urls=[f"/api/jobs/{job_id}/images/{i}" for i in range(len(job.image_paths))] if job.image_paths else None,
        slide_urls=[f"/api/jobs/{job_id}/slides/{i}" for i in range(len(job.slide_paths))] if job.slide_paths else None,
        video_url=f"/api/jobs/{job_id}/video" if job.video_path else None,
        error=job.error,
        created_at=job.created_at,
    )


@router.get("/jobs/{job_id}/events")
async def job_events(job_id: str):
    job = manager.get_job(job_id)
    if not job:
        raise HTTPException(404, "Job not found")

    queue = manager.subscribe(job)

    async def event_generator():
        try:
            while True:
                msg = await queue.get()
                if msg is None:
                    break
                yield {
                    "event": msg["event"],
                    "data": json.dumps(msg["data"]),
                }
        finally:
            manager.unsubscribe(job, queue)

    return EventSourceResponse(event_generator())


# ---- Editing endpoints ----

@router.patch("/jobs/{job_id}/sentences")
async def update_sentences(job_id: str, request: UpdateSentencesRequest):
    if not await manager.update_sentences(job_id, request.sentences):
        raise HTTPException(400, "Cannot update sentences in current state")
    return {"ok": True}


@router.patch("/jobs/{job_id}/style")
async def update_style(job_id: str, request: TextStyleRequest):
    if not manager.update_style(job_id, request.model_dump()):
        raise HTTPException(400, "Cannot update style in current state")
    return {"ok": True}


@router.post("/jobs/{job_id}/continue")
async def continue_job(job_id: str):
    if not await manager.continue_job(job_id):
        raise HTTPException(400, "Cannot continue job in current state")
    return {"ok": True}


@router.post("/jobs/{job_id}/images/{index}/regenerate")
async def regenerate_image(job_id: str, index: int, request: RegenerateImageRequest):
    success = await manager.regenerate_image(
        job_id, index,
        source=request.source,
        prompt=request.prompt,
    )
    if not success:
        raise HTTPException(400, "Failed to regenerate image")
    return {"ok": True}


@router.patch("/jobs/{job_id}/slides/{index}/recompose")
async def recompose_slide(job_id: str, index: int):
    success = await manager.recompose_slide(job_id, index)
    if not success:
        raise HTTPException(400, "Failed to recompose slide")
    return {"ok": True}


# ---- File serving ----

@router.get("/jobs/{job_id}/images/{index}")
async def get_image(job_id: str, index: int):
    from fastapi.responses import FileResponse
    job = manager.get_job(job_id)
    if not job or not job.image_paths or index >= len(job.image_paths):
        raise HTTPException(404, "Image not found")
    path = Path(job.image_paths[index])
    if not path.exists():
        raise HTTPException(404, "Image file not found")
    return FileResponse(path)


@router.get("/jobs/{job_id}/slides/{index}")
async def get_slide(job_id: str, index: int):
    from fastapi.responses import FileResponse
    job = manager.get_job(job_id)
    if not job or not job.slide_paths or index >= len(job.slide_paths):
        raise HTTPException(404, "Slide not found")
    path = Path(job.slide_paths[index])
    if not path.exists():
        raise HTTPException(404, "Slide file not found")
    return FileResponse(path)


@router.get("/jobs/{job_id}/video")
async def get_video(job_id: str):
    from fastapi.responses import FileResponse
    job = manager.get_job(job_id)
    if not job or not job.video_path:
        raise HTTPException(404, "Video not found")
    path = Path(job.video_path)
    if not path.exists():
        raise HTTPException(404, "Video file not found")
    return FileResponse(path, media_type="video/mp4", filename="slideshow.mp4")


@router.get("/settings/keys")
async def get_api_key_status():
    from src.config import settings

    def mask(key: str) -> dict:
        if not key:
            return {"configured": False, "masked": ""}
        return {"configured": True, "masked": f"...{key[-4:]}"}

    return {
        "openai": mask(settings.openai_api_key),
        "unsplash": mask(settings.unsplash_access_key),
        "fireworks": mask(settings.fireworks_api_key),
        "elevenlabs": mask(settings.elevenlabs_api_key),
        "perplexity": mask(settings.perplexity_api_key),
        "replicate": mask(settings.replicate_api_token),
    }


@router.get("/unsplash/search")
async def search_unsplash(q: str, page: int = 1):
    """Proxy Unsplash search to avoid exposing API key to frontend."""
    import httpx
    from src.config import settings

    if not settings.unsplash_access_key:
        raise HTTPException(500, "Unsplash API key is not configured")

    async with httpx.AsyncClient(timeout=15) as client:
        resp = await client.get(
            "https://api.unsplash.com/search/photos",
            params={
                "query": q,
                "orientation": "portrait",
                "per_page": 9,
                "page": page,
            },
            headers={"Authorization": f"Client-ID {settings.unsplash_access_key}"},
        )
    if resp.status_code != 200:
        raise HTTPException(resp.status_code, "Unsplash search failed")

    data = resp.json()
    return {
        "results": [
            {
                "id": r["id"],
                "url": r["urls"]["regular"],
                "thumb": r["urls"]["small"],
                "alt": r.get("alt_description", ""),
            }
            for r in data.get("results", [])
        ],
        "total": data.get("total", 0),
    }


@router.post("/upload/music")
async def upload_music(file: UploadFile):
    uploads_dir = Path("uploads")
    uploads_dir.mkdir(exist_ok=True)
    dest = uploads_dir / file.filename
    with open(dest, "wb") as f:
        content = await file.read()
        f.write(content)
    return {"filename": file.filename}
