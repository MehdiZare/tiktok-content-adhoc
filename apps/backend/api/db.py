"""SQLite persistence for job state."""

import json
from datetime import datetime, timezone
from pathlib import Path

import aiosqlite

from api.models import JobCreateRequest

DB_PATH = Path("jobs.db")

_CREATE_TABLE = """
CREATE TABLE IF NOT EXISTS jobs (
    job_id TEXT PRIMARY KEY,
    config TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    current_step TEXT,
    current_phase TEXT,
    progress REAL NOT NULL DEFAULT 0.0,
    steps_completed TEXT NOT NULL DEFAULT '[]',
    sentences TEXT,
    keywords TEXT,
    image_paths TEXT,
    slide_paths TEXT,
    video_path TEXT,
    error TEXT,
    created_at TEXT NOT NULL
)
"""


async def init_db():
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(_CREATE_TABLE)
        await db.commit()


def _serialize(val) -> str | None:
    if val is None:
        return None
    return json.dumps(val)


def _deserialize_list(val: str | None) -> list | None:
    if val is None:
        return None
    return json.loads(val)


async def save_job(job) -> None:
    """Persist a JobState to SQLite."""
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            """INSERT OR REPLACE INTO jobs
            (job_id, config, status, current_step, current_phase, progress,
             steps_completed, sentences, keywords, image_paths, slide_paths,
             video_path, error, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                job.job_id,
                job.config.model_dump_json(),
                job.status,
                job.current_step,
                job.current_phase,
                job.progress,
                _serialize(job.steps_completed),
                _serialize(job.sentences),
                _serialize(job.keywords),
                _serialize(job.image_paths),
                _serialize(job.slide_paths),
                job.video_path,
                job.error,
                job.created_at.isoformat(),
            ),
        )
        await db.commit()


async def load_job(job_id: str) -> dict | None:
    """Load a job row from SQLite. Returns a dict or None."""
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        cursor = await db.execute("SELECT * FROM jobs WHERE job_id = ?", (job_id,))
        row = await cursor.fetchone()
        if not row:
            return None
        return _row_to_dict(row)


async def delete_job(job_id: str) -> None:
    """Delete a job from SQLite."""
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("DELETE FROM jobs WHERE job_id = ?", (job_id,))
        await db.commit()


async def load_all_jobs() -> list[dict]:
    """Load all jobs, most recent first."""
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        cursor = await db.execute("SELECT * FROM jobs ORDER BY created_at DESC")
        rows = await cursor.fetchall()
        return [_row_to_dict(r) for r in rows]


def _row_to_dict(row) -> dict:
    return {
        "job_id": row["job_id"],
        "config": JobCreateRequest.model_validate_json(row["config"]),
        "status": row["status"],
        "current_step": row["current_step"],
        "current_phase": row["current_phase"],
        "progress": row["progress"],
        "steps_completed": json.loads(row["steps_completed"]),
        "sentences": _deserialize_list(row["sentences"]),
        "keywords": _deserialize_list(row["keywords"]),
        "image_paths": _deserialize_list(row["image_paths"]),
        "slide_paths": _deserialize_list(row["slide_paths"]),
        "video_path": row["video_path"],
        "error": row["error"],
        "created_at": datetime.fromisoformat(row["created_at"]),
    }
