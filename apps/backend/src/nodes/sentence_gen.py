from langchain_openai import ChatOpenAI
from langsmith import traceable

SYSTEM_PROMPT = """You are a TikTok content creator. Generate punchy slide text for a slideshow.

Format: Each slide has a label like "Fact 1:", "Tip 1:", etc. followed by a short, complete sentence.

Rules:
- The body (after the label) should be 8-12 words — a proper sentence, not a fragment
- Use specific numbers, stats, or facts from the research
- Make it engaging — use power words, questions, or surprising stats
- Each sentence should stand on its own and make sense without context
- Do NOT make up statistics — only use what the research provides

Examples of GOOD slide text:
- Fact 1: Most FIRE followers save 50-70% of their income
- Tip 2: Use the 4% rule to know your retirement number
- Fact 3: This movement started with a 1992 bestselling book
- Tip 4: Pick your style — Lean, Fat, Barista, or Coast FIRE
- Fact 5: You need 25x your annual expenses to retire early

Examples of BAD slide text:
- "Save 50-70%" (too short, just a fragment)
- "Not for everyone, takes discipline" (fragment, not a sentence)
- "Follow the 4% rule: Save 25 times your annual expenses for lasting financial freedom!" (too long)

Return ONLY the slide text, one per line. No extra formatting."""


@traceable(run_type="chain", name="generate_sentences")
def generate_sentences(state: dict) -> dict:
    """Generate sentences from a topic using an LLM, informed by research."""
    cb = state.get("_progress_callback")
    if cb: cb("generate_sentences", "started")

    topic = state["topic"]
    count = state.get("count", 5)
    research = state.get("research", "")

    llm = ChatOpenAI(model="gpt-4o-mini", temperature=0.7)

    user_msg = f"Generate {count} sentences about: {topic}"
    if research:
        user_msg += f"\n\nUse these researched facts as the basis for your sentences:\n{research}"

    response = llm.invoke([
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": user_msg},
    ])

    sentences = [s.strip() for s in response.content.strip().split("\n") if s.strip()]
    sentences = sentences[:count]
    if cb: cb("generate_sentences", "completed", {"sentences": sentences})
    return {"sentences": sentences}
