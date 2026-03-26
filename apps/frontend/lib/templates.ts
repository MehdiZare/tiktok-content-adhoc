import { TextStyle, DEFAULT_TEXT_STYLE } from "./types";

export interface Template {
  id: string;
  name: string;
  description: string;
  category:
    | "finance"
    | "health"
    | "travel"
    | "tech"
    | "food"
    | "motivation"
    | "education";
  type: "topic" | "style" | "full";
  topic?: string;
  exampleSentences?: string[];
  textStyle?: TextStyle;
  emoji: string;
}

export interface Category {
  id: Template["category"];
  label: string;
  emoji: string;
}

export const CATEGORIES: Category[] = [
  { id: "finance", label: "Finance", emoji: "\uD83D\uDCB0" },
  { id: "health", label: "Health", emoji: "\uD83C\uDFCB\uFE0F" },
  { id: "travel", label: "Travel", emoji: "\u2708\uFE0F" },
  { id: "tech", label: "Tech", emoji: "\uD83D\uDCBB" },
  { id: "food", label: "Food", emoji: "\uD83C\uDF73" },
  { id: "motivation", label: "Motivation", emoji: "\uD83D\uDD25" },
  { id: "education", label: "Education", emoji: "\uD83D\uDCDA" },
];

// ---------------------------------------------------------------------------
// Style presets (reused by style and full templates)
// ---------------------------------------------------------------------------

const STYLE_MINIMALIST: TextStyle = {
  fontSize: 48,
  fontWeight: "light",
  textColor: "#ffffff",
  strokeSize: 0,
  strokeColor: "#000000",
  labelColor: "#ffffff",
  background: "none",
  position: "bottom",
};

const STYLE_BOLD_IMPACT: TextStyle = {
  fontSize: 72,
  fontWeight: "black",
  textColor: "#ffffff",
  strokeSize: 3,
  strokeColor: "#000000",
  labelColor: "#ffc83c",
  background: "dark_box",
  position: "top",
};

const STYLE_NEON_GLOW: TextStyle = {
  fontSize: 58,
  fontWeight: "bold",
  textColor: "#00ffff",
  strokeSize: 4,
  strokeColor: "#00004d",
  labelColor: "#ff00ff",
  background: "none",
  position: "center",
};

const STYLE_CORPORATE_CLEAN: TextStyle = {
  fontSize: 58,
  fontWeight: "medium",
  textColor: "#ffffff",
  strokeSize: 0,
  strokeColor: "#000000",
  labelColor: "#d4a745",
  background: "dark_box",
  position: "center",
};

// ---------------------------------------------------------------------------
// Built-in templates
// ---------------------------------------------------------------------------

export const TEMPLATES: Template[] = [
  // ---- Topic templates ----
  {
    id: "fire-retirement",
    name: "FIRE Retirement Facts",
    description:
      "Break down the Financial Independence, Retire Early movement into bite-sized facts your audience can save and share.",
    category: "finance",
    type: "topic",
    topic: "5 things to know about FIRE retirement",
    emoji: "\uD83D\uDCB0",
  },
  {
    id: "travel-bucket-list",
    name: "Travel Bucket List",
    description:
      "Showcase dream destinations with stunning visuals and quick travel tips that inspire wanderlust.",
    category: "travel",
    type: "topic",
    topic: "Top travel destinations you must visit",
    emoji: "\u2708\uFE0F",
  },
  {
    id: "healthy-habits",
    name: "Healthy Habits",
    description:
      "Share life-changing wellness habits backed by science in a format viewers can follow right away.",
    category: "health",
    type: "topic",
    topic: "Healthy habits that changed my life",
    emoji: "\uD83C\uDFCB\uFE0F",
  },
  {
    id: "ai-tools-guide",
    name: "AI Tools Guide",
    description:
      "Curate the latest AI tools and show your audience how to use them for productivity, creativity, or fun.",
    category: "tech",
    type: "topic",
    topic: "AI tools you need to know about",
    emoji: "\uD83D\uDCBB",
  },
  {
    id: "budget-meals",
    name: "Budget Meals",
    description:
      "Highlight cheap, tasty meals anyone can make at home — perfect for students and budget-conscious foodies.",
    category: "food",
    type: "topic",
    topic: "Budget meals under $5 anyone can make",
    emoji: "\uD83C\uDF73",
  },
  {
    id: "morning-routine",
    name: "Morning Routine",
    description:
      "Reveal the morning routines of high performers and encourage viewers to level up their own mornings.",
    category: "motivation",
    type: "topic",
    topic: "Morning routine habits of successful people",
    emoji: "\uD83D\uDD25",
  },
  {
    id: "study-tips",
    name: "Study Tips",
    description:
      "Deliver evidence-based study techniques that help students retain more while studying less.",
    category: "education",
    type: "topic",
    topic: "Study tips that actually work",
    emoji: "\uD83D\uDCDA",
  },

  // ---- Style templates ----
  {
    id: "style-minimalist",
    name: "Minimalist",
    description:
      "Clean, understated text on a transparent background — lets your imagery do the talking.",
    category: "motivation",
    type: "style",
    textStyle: STYLE_MINIMALIST,
    emoji: "\u2728",
  },
  {
    id: "style-bold-impact",
    name: "Bold Impact",
    description:
      "Large, high-contrast text with a dark overlay that demands attention on every slide.",
    category: "motivation",
    type: "style",
    textStyle: STYLE_BOLD_IMPACT,
    emoji: "\uD83D\uDCA5",
  },
  {
    id: "style-neon-glow",
    name: "Neon Glow",
    description:
      "Vibrant cyan text with a deep blue stroke — a futuristic look that pops on dark backgrounds.",
    category: "tech",
    type: "style",
    textStyle: STYLE_NEON_GLOW,
    emoji: "\uD83C\uDF1F",
  },
  {
    id: "style-corporate-clean",
    name: "Corporate Clean",
    description:
      "Professional, polished typography with gold accent labels — ideal for business and explainer content.",
    category: "finance",
    type: "style",
    textStyle: STYLE_CORPORATE_CLEAN,
    emoji: "\uD83D\uDC54",
  },

  // ---- Full templates (topic + style) ----
  {
    id: "full-money-tips",
    name: "Money Tips",
    description:
      "Combine punchy financial advice with bold, eye-catching slide design for maximum engagement.",
    category: "finance",
    type: "full",
    topic: "5 money tips that will change your financial future",
    textStyle: STYLE_BOLD_IMPACT,
    emoji: "\uD83D\uDCB0",
  },
  {
    id: "full-travel-inspo",
    name: "Travel Inspo",
    description:
      "Pair stunning travel destinations with minimal text so the imagery takes center stage.",
    category: "travel",
    type: "full",
    topic: "Beautiful places you need to see before you die",
    textStyle: STYLE_MINIMALIST,
    emoji: "\u2708\uFE0F",
  },
  {
    id: "full-tech-breakdown",
    name: "Tech Breakdown",
    description:
      "Explain complex tech topics with clean, corporate-style slides that feel authoritative and clear.",
    category: "tech",
    type: "full",
    topic: "Tech trends that will shape the next decade",
    textStyle: STYLE_CORPORATE_CLEAN,
    emoji: "\uD83D\uDCBB",
  },
  {
    id: "full-fitness-facts",
    name: "Fitness Facts",
    description:
      "Deliver workout and nutrition facts with a vibrant neon aesthetic that matches the fitness energy.",
    category: "health",
    type: "full",
    topic: "Fitness facts backed by science you should know",
    textStyle: STYLE_NEON_GLOW,
    emoji: "\uD83C\uDFCB\uFE0F",
  },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export function getTemplatesByCategory(category: Template["category"]): Template[] {
  return TEMPLATES.filter((t) => t.category === category);
}

export function getTemplatesByType(type: Template["type"]): Template[] {
  return TEMPLATES.filter((t) => t.type === type);
}
