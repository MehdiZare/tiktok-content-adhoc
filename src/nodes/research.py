import requests

from src.config import settings

SYSTEM_PROMPT = """You are a research assistant gathering factual information for a TikTok slideshow.
Provide concise, accurate, and interesting facts about the given topic.
Focus on:
- Specific numbers, statistics, and data points
- Surprising or counterintuitive facts
- Actionable tips or insights
- Real-world examples

Keep your response focused and factual. No fluff."""


def research_topic(state: dict) -> dict:
    """Research a topic using Perplexity AI for grounded, factual content."""
    topic = state["topic"]
    count = state.get("count", 5)

    if not settings.perplexity_api_key:
        print("  Skipping research (no PERPLEXITY_API_KEY set)")
        return {"research": ""}

    response = requests.post(
        "https://api.perplexity.ai/chat/completions",
        headers={
            "Authorization": f"Bearer {settings.perplexity_api_key}",
            "Content-Type": "application/json",
        },
        json={
            "model": "sonar",
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": f"Research this topic and provide {count} key facts or insights: {topic}"},
            ],
        },
        timeout=30,
    )
    response.raise_for_status()
    result = response.json()

    research = result["choices"][0]["message"]["content"]
    print(f"  Research complete ({len(research)} chars)")
    return {"research": research}
