from langchain_openai import ChatOpenAI
from langsmith import traceable

SYSTEM_PROMPT = """You are an expert photo editor choosing stock photos for a TikTok slideshow.

You will be given the TOPIC of the slideshow and individual SENTENCES. For each sentence, suggest a stock photo search query.

Rules:
- Think about what a photographer would actually photograph — real scenes, real people, real objects
- NEVER use abstract/jargon terms as search queries (e.g. "financial independence", "passive income", "FIRE retirement")
- Instead, describe a concrete SCENE that a photographer captured with a camera
- The photo should emotionally connect to the sentence's meaning, not literally illustrate every word
- Use 3-6 descriptive words focused on the visual scene
- Each query should find a DIFFERENT type of photo — avoid repetitive results across slides
- Consider the flow of the slideshow: vary between close-ups, wide shots, people, objects, landscapes

Examples of BAD queries:
- "Financial independence" → too abstract, no photographer shoots this
- "FIRE retirement" → acronym, meaningless as a photo search
- "Passive income streams" → abstract concept
- "coins" → too generic, will return boring macro shots

Examples of GOOD queries:
- "young woman relaxing hammock tropical" → evokes freedom
- "couple reviewing finances kitchen table" → evokes financial planning
- "jar overflowing with coins and bills" → evokes savings
- "senior couple hiking mountain trail" → evokes active retirement
- "person grocery shopping with list budget" → evokes frugal living
- "stock market chart on laptop screen" → evokes investing

Return ONE query per line, same order as input. No numbering, no bullets, no extra text."""


@traceable(run_type="chain", name="extract_keywords")
def extract_keywords(state: dict) -> dict:
    """Extract concrete photo search queries from sentences, topic-aware."""
    cb = state.get("_progress_callback")
    if cb: cb("extract_keywords", "started")

    sentences = state["sentences"]
    topic = state.get("topic", "")

    llm = ChatOpenAI(model="gpt-4o-mini", temperature=0.4)
    numbered = "\n".join(f"{i+1}. {s}" for i, s in enumerate(sentences))

    user_msg = f"Topic: {topic}\n\nSentences:\n{numbered}" if topic else numbered

    response = llm.invoke([
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": user_msg},
    ])

    keywords = [k.strip().strip('"\'') for k in response.content.strip().split("\n") if k.strip()]
    while len(keywords) < len(sentences):
        keywords.append(sentences[len(keywords)][:30])
    keywords = keywords[:len(sentences)]
    if cb: cb("extract_keywords", "completed", {"keywords": keywords})
    return {"keywords": keywords}
