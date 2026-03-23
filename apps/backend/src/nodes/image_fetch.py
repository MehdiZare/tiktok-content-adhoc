import base64
import os
import time

import requests
from langsmith import traceable
from openai import OpenAI

from src.config import settings

FIREWORKS_URL = "https://api.fireworks.ai/inference/v1/workflows/accounts/fireworks/models/flux-kontext-pro"


@traceable(run_type="tool", name="fetch_dalle")
def _fetch_dalle(keyword: str, index: int) -> str:
    """Generate an image using DALL-E 3."""
    client = OpenAI(api_key=settings.openai_api_key)
    response = client.images.generate(
        model="dall-e-3",
        prompt=f"A vivid, high-quality photograph of: {keyword}. Vertical portrait orientation, suitable for TikTok.",
        size="1024x1792",
        quality="standard",
        n=1,
    )
    image_url = response.data[0].url
    img_data = requests.get(image_url, timeout=30).content
    path = settings.images_dir / f"slide_{index:03d}.png"
    path.write_bytes(img_data)
    return str(path)


@traceable(run_type="tool", name="fetch_fireworks")
def _fetch_fireworks(keyword: str, index: int) -> str:
    """Generate an image using Fireworks Flux Kontext Pro."""
    headers = {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "Authorization": f"Bearer {settings.fireworks_api_key}",
    }

    # Submit generation request
    response = requests.post(
        FIREWORKS_URL,
        headers=headers,
        json={"prompt": f"A vivid, high-quality photograph of: {keyword}. Vertical portrait orientation."},
        timeout=30,
    )
    response.raise_for_status()
    result = response.json()
    request_id = result.get("request_id")
    if not request_id:
        raise ValueError(f"Fireworks returned no request_id: {result}")

    # Poll for result
    result_endpoint = f"{FIREWORKS_URL}/get_result"
    for attempt in range(90):
        time.sleep(2)
        poll_resp = requests.post(
            result_endpoint,
            headers={
                "Content-Type": "application/json",
                "Accept": "image/jpeg",
                "Authorization": f"Bearer {settings.fireworks_api_key}",
            },
            json={"id": request_id},
            timeout=15,
        )

        # Check if response is raw image bytes (content-type: image/*)
        content_type = poll_resp.headers.get("content-type", "")
        if content_type.startswith("image/"):
            path = settings.images_dir / f"slide_{index:03d}.jpg"
            path.write_bytes(poll_resp.content)
            return str(path)

        # Otherwise parse as JSON
        try:
            poll_result = poll_resp.json()
        except Exception:
            if attempt < 89:
                continue
            raise ValueError(f"Fireworks returned unparseable response for: {keyword}")

        status = poll_result.get("status", "")

        if status in ("Ready", "Complete", "Finished"):
            image_data = poll_result.get("result", {}).get("sample")
            path = settings.images_dir / f"slide_{index:03d}.jpg"

            if isinstance(image_data, str) and image_data.startswith("http"):
                img_bytes = requests.get(image_data, timeout=30).content
                path.write_bytes(img_bytes)
            elif image_data:
                path.write_bytes(base64.b64decode(image_data))
            else:
                raise ValueError(f"Fireworks returned no image data for: {keyword}")
            return str(path)

        if status in ("Failed", "Error"):
            raise ValueError(f"Fireworks generation failed for '{keyword}': {poll_result.get('details', 'Unknown')}")

        # "Task not found" / "Pending" — keep polling silently, only log every 5th attempt
        if attempt % 5 == 4:
            print(f"    Fireworks: still waiting... ({attempt + 1}s)")

    raise TimeoutError(f"Fireworks generation timed out for: {keyword}")


@traceable(run_type="tool", name="fetch_replicate")
def _fetch_replicate(keyword: str, index: int) -> str:
    """Generate an image using Replicate (Recraft v3) with rate-limit retry."""
    import replicate
    from replicate.exceptions import ReplicateError

    for attempt in range(5):
        try:
            output = replicate.run(
                "recraft-ai/recraft-v3",
                input={
                    "size": "1024x1365",
                    "style": "realistic_image",
                    "prompt": f"A professional, high-quality photograph of: {keyword}. Portrait orientation, suitable for social media.",
                },
            )
            path = settings.images_dir / f"slide_{index:03d}.png"
            with open(path, "wb") as f:
                f.write(output.read())
            return str(path)
        except ReplicateError as e:
            if e.status == 429 and attempt < 4:
                wait = 10 * (attempt + 1)
                print(f"    Replicate rate limited, waiting {wait}s...")
                time.sleep(wait)
            else:
                raise


@traceable(run_type="tool", name="fetch_stock")
def _fetch_stock(keyword: str, sentence: str, index: int) -> str:
    """Fetch a stock photo from Unsplash with LLM-assisted selection.

    Fetches 10 candidates and uses LLM to pick the best one based on
    both the search query and the original sentence being illustrated.
    """
    resp = requests.get(
        "https://api.unsplash.com/search/photos",
        params={
            "query": keyword,
            "orientation": "portrait",
            "per_page": 10,
        },
        headers={"Authorization": f"Client-ID {settings.unsplash_access_key}"},
        timeout=15,
    )
    resp.raise_for_status()
    results = resp.json().get("results", [])

    # Fallback: try shorter query if no results
    if not results and len(keyword.split()) > 1:
        fallback_query = " ".join(keyword.split()[:2])
        print(f"    No results for '{keyword}', trying '{fallback_query}'")
        resp = requests.get(
            "https://api.unsplash.com/search/photos",
            params={"query": fallback_query, "orientation": "portrait", "per_page": 10},
            headers={"Authorization": f"Client-ID {settings.unsplash_access_key}"},
            timeout=15,
        )
        resp.raise_for_status()
        results = resp.json().get("results", [])

    if not results:
        raise ValueError(f"No Unsplash results for: {keyword}")

    # Use LLM to pick the best match considering the original sentence
    if len(results) > 1:
        from langchain_openai import ChatOpenAI
        descriptions = []
        for j, r in enumerate(results):
            desc = r.get("description") or r.get("alt_description") or "no description"
            color = r.get("color", "")
            descriptions.append(f"{j+1}. {desc} (dominant color: {color})")

        llm = ChatOpenAI(model="gpt-4o-mini", temperature=0)
        pick = llm.invoke([
            {"role": "system", "content": (
                "You are a photo editor choosing the best stock photo for a TikTok slide. "
                "The photo will have text overlaid on it, so prefer:\n"
                "- Photos with clean areas (sky, blurred backgrounds) where text can sit\n"
                "- Emotionally resonant images that complement the sentence\n"
                "- High-quality, professional-looking photos\n"
                "- Avoid overly busy or cluttered images\n"
                "Reply with ONLY the number (e.g. '2')."
            )},
            {"role": "user", "content": (
                f"Sentence on this slide: \"{sentence}\"\n"
                f"Search query used: {keyword}\n\n"
                f"Available photos:\n" + "\n".join(descriptions)
            )},
        ])
        try:
            chosen = int(pick.content.strip().rstrip(".")) - 1
            chosen = max(0, min(chosen, len(results) - 1))
        except ValueError:
            chosen = 0
        print(f"    LLM selected photo {chosen+1}/{len(results)}: {results[chosen].get('alt_description', 'n/a')}")
    else:
        chosen = 0

    image_url = results[chosen]["urls"]["regular"]
    img_data = requests.get(image_url, timeout=30).content
    path = settings.images_dir / f"slide_{index:03d}.jpg"
    path.write_bytes(img_data)
    return str(path)


@traceable(run_type="chain", name="fetch_images")
def fetch_images(state: dict) -> dict:
    """Fetch images for each keyword."""
    cb = state.get("_progress_callback")
    if cb: cb("fetch_images", "started")

    settings.ensure_dirs()
    keywords = state["keywords"]
    sentences = state.get("sentences", [])
    image_source = state.get("image_source", "stock")

    image_paths = []

    for i, keyword in enumerate(keywords):
        sentence = sentences[i] if i < len(sentences) else ""
        print(f"  Fetching image {i+1}/{len(keywords)}: {keyword}")

        if image_source == "stock":
            path = _fetch_stock(keyword, sentence, i)
        elif image_source == "dalle":
            path = _fetch_dalle(keyword, i)
        elif image_source == "fireworks":
            path = _fetch_fireworks(keyword, i)
        elif image_source == "replicate":
            path = _fetch_replicate(keyword, i)
        else:
            raise ValueError(f"Unknown image source: {image_source}")

        image_paths.append(path)
        if cb: cb("image_fetched", "progress", {"index": i, "path": path})

    if cb: cb("fetch_images", "completed", {"image_paths": image_paths})
    return {"image_paths": image_paths}
