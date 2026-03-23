from langchain_openai import ChatOpenAI
from langsmith import traceable

from src.config import settings


SYSTEM_PROMPT = """You are a photo editor reviewing stock photos for a TikTok slideshow.
For each slide, you're given the sentence text and the image description from the stock photo.
Decide if the image is a GOOD or BAD match.

Be LENIENT — only mark as BAD if the image is clearly wrong or confusing:
- GOOD: The image relates to the sentence's topic, emotion, or metaphor. Loose associations are fine.
- BAD: The image is completely unrelated, contradicts the message, or would confuse the viewer.

When in doubt, mark as GOOD. Most images will be acceptable.

For BAD matches, suggest a concrete replacement search query (3-5 words, no quotes, no special characters).

Respond with one line per slide:
- GOOD
- BAD: replacement search query here"""


@traceable(run_type="chain", name="validate_images")
def validate_images(state: dict) -> dict:
    """Check if fetched images match their sentences. Returns replacement queries for bad matches."""
    cb = state.get("_progress_callback")
    if cb: cb("validate_images", "started")

    sentences = state.get("sentences", [])
    image_paths = state.get("image_paths", [])
    keywords = state.get("keywords", [])
    image_source = state.get("image_source", "stock")

    # Only validate stock images (AI-generated images are prompted directly)
    if image_source != "stock":
        if cb: cb("validate_images", "completed")
        return {}

    # We need the Unsplash descriptions to validate
    # Re-fetch descriptions for each image
    import requests
    descriptions = []
    for i, keyword in enumerate(keywords):
        resp = requests.get(
            "https://api.unsplash.com/search/photos",
            params={"query": keyword, "orientation": "portrait", "per_page": 1},
            headers={"Authorization": f"Client-ID {settings.unsplash_access_key}"},
            timeout=15,
        )
        if resp.ok:
            results = resp.json().get("results", [])
            if results:
                desc = results[0].get("description") or results[0].get("alt_description") or "no description"
                descriptions.append(desc)
            else:
                descriptions.append("no description available")
        else:
            descriptions.append("no description available")

    # Ask LLM to validate
    llm = ChatOpenAI(model="gpt-4o-mini", temperature=0)
    slides_text = []
    for i in range(len(sentences)):
        desc = descriptions[i] if i < len(descriptions) else "unknown"
        slides_text.append(f"Slide {i+1}:\n  Text: \"{sentences[i]}\"\n  Image: \"{desc}\"")

    response = llm.invoke([
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": "\n\n".join(slides_text)},
    ])

    # Parse results
    lines = [l.strip() for l in response.content.strip().split("\n") if l.strip()]
    replacements = {}
    for i, line in enumerate(lines):
        if i >= len(sentences):
            break
        if line.upper().startswith("BAD"):
            new_query = line.split(":", 1)[1].strip().strip('"\'') if ":" in line else keywords[i]
            replacements[i] = new_query
            print(f"  Slide {i+1}: BAD match — will re-search: \"{new_query}\"")
        else:
            print(f"  Slide {i+1}: GOOD match")

    if not replacements:
        if cb: cb("validate_images", "completed")
        return {}

    # Re-fetch replacement images
    from src.nodes.image_fetch import _fetch_stock
    new_image_paths = list(image_paths)
    for idx, query in replacements.items():
        sentence = sentences[idx] if idx < len(sentences) else ""
        print(f"  Re-fetching slide {idx+1}: {query}")
        new_path = _fetch_stock(query, sentence, idx)
        new_image_paths[idx] = new_path

    if cb: cb("validate_images", "completed")
    return {"image_paths": new_image_paths}
