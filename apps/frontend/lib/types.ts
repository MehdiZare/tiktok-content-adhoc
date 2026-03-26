export interface JobCreateRequest {
  topic?: string;
  sentences?: string[];
  count: number;
  image_source: "stock" | "fireworks" | "replicate";
  voiceover: boolean;
  voice_id: string;
  music_filename?: string;
  slide_duration: number;
}

export interface JobStatus {
  job_id: string;
  status: "pending" | "running" | "awaiting_review" | "completed" | "failed";
  current_step: string | null;
  current_phase: string | null;
  progress: number;
  steps_completed: string[];
  sentences: string[] | null;
  keywords: string[] | null;
  image_urls: string[] | null;
  slide_urls: string[] | null;
  video_url: string | null;
  error: string | null;
  created_at: string;
}

export const PIPELINE_STEPS = [
  { key: "research_topic", label: "Research" },
  { key: "generate_sentences", label: "Sentences" },
  { key: "extract_keywords", label: "Keywords" },
  { key: "fetch_images", label: "Images" },
  { key: "validate_images", label: "Validate" },
  { key: "compose_slides", label: "Compose" },
  { key: "generate_voiceover", label: "Voiceover" },
  { key: "build_video", label: "Video" },
] as const;

export type Phase = "sentences" | "images" | "slides" | "video";

export interface TextStyle {
  fontSize: number;
  fontWeight: "light" | "medium" | "bold" | "black";
  textColor: string;
  strokeSize: number;
  strokeColor: string;
  labelColor: string;
  background: "none" | "dark_box" | "highlight";
  position: "top" | "center" | "bottom";
}

export const DEFAULT_TEXT_STYLE: TextStyle = {
  fontSize: 58,
  fontWeight: "bold",
  textColor: "#ffffff",
  strokeSize: 0,
  strokeColor: "#000000",
  labelColor: "#ffc83c",
  background: "dark_box",
  position: "top",
};
