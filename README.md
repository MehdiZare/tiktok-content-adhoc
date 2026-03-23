# TikTok Content Playground

AI-powered TikTok slideshow video generator with a web UI.

## Setup

### Backend

```bash
cd apps/backend
cp .env.example .env   # fill in API keys
uv sync
```

### Frontend

```bash
cd apps/frontend
npm install
```

## Run

Start both in separate terminals:

```bash
# Backend (port 8000)
cd apps/backend
uv run uvicorn api.main:app --reload

# Frontend (port 3000)
cd apps/frontend
npm run dev
```

Open http://localhost:3000

## CLI (still works)

```bash
cd apps/backend
uv run python -m src.slideshow --topic "Financial Independence" --count 5 --image-source stock
```
