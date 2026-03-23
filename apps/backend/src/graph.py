from typing import Any, Callable, TypedDict

from langgraph.graph import StateGraph, START, END

from src.nodes.research import research_topic
from src.nodes.sentence_gen import generate_sentences
from src.nodes.keyword_extract import extract_keywords
from src.nodes.image_fetch import fetch_images
from src.nodes.image_validate import validate_images


class GraphState(TypedDict, total=False):
    topic: str
    count: int
    research: str
    sentences: list[str]
    image_source: str
    keywords: list[str]
    image_paths: list[str]
    _progress_callback: Callable[..., Any] | None


def _route_entry(state: GraphState) -> str:
    """Route based on what's already provided."""
    if state.get("sentences"):
        return "extract_keywords"
    if state.get("topic"):
        return "research_topic"
    return "extract_keywords"


def build_graph() -> StateGraph:
    """Build and compile the slideshow content graph.

    Flow:
      [research_topic] → [generate_sentences] → [extract_keywords] → [fetch_images] → [validate_images]
                                                  ↑ (starts here if sentences provided)
    """
    graph = StateGraph(GraphState)

    graph.add_node("research_topic", research_topic)
    graph.add_node("generate_sentences", generate_sentences)
    graph.add_node("extract_keywords", extract_keywords)
    graph.add_node("fetch_images", fetch_images)
    graph.add_node("validate_images", validate_images)

    graph.add_conditional_edges(START, _route_entry)
    graph.add_edge("research_topic", "generate_sentences")
    graph.add_edge("generate_sentences", "extract_keywords")
    graph.add_edge("extract_keywords", "fetch_images")
    graph.add_edge("fetch_images", "validate_images")
    graph.add_edge("validate_images", END)

    return graph.compile()
