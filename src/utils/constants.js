// src/utils/constants.js

export const APP_NAME = "PROOFER";
export const FOOTER_TEXT = "Made with Love";
export const DEFAULT_SHORTCUT = "Ctrl+Shift+Space";

export const STYLES = [
  {
    id: "proofread",
    label: "Proofread",
    description: "Fix typos, grammar, and punctuation",
    instruction: `Fix all typos, grammar mistakes, punctuation errors, and mechanical writing issues.
Do NOT change wording unnecessarily, alter tone, restructure sentences aggressively, or change text length.
Preserve the original writing style exactly.`,
  },
  {
    id: "rephrase",
    label: "Rephrase",
    description: "Improve clarity and flow",
    instruction: `Improve clarity, readability, and sentence flow.
Keep the original meaning and tone level. Do not over-formalize casual writing.`,
  },
  {
    id: "professional",
    label: "Professional",
    description: "Make it formal and polished",
    instruction: `Rewrite the text to sound professional, formal, workplace-appropriate, and polished.
Replace slang, abbreviations, and casual internet phrasing. Maintain clarity and readability.`,
  },
  {
    id: "shorten",
    label: "Shorten",
    description: "Condense to the essentials",
    instruction: `Condense the message aggressively. Remove redundancy, filler, and unnecessary wording.
Deliver the shortest clear version possible.`,
  },
];

export const DEFAULT_STYLE_ID = "proofread";

export const PROVIDERS = [
  { id: "lmstudio", label: "LM Studio", defaultBaseUrl: "http://localhost:1234/v1", requiresKey: false },
  { id: "ollama", label: "Ollama", defaultBaseUrl: "http://localhost:11434/api", requiresKey: false },
  { id: "gemini", label: "Gemini API", defaultBaseUrl: "https://generativelanguage.googleapis.com/v1beta", requiresKey: true },
  { id: "openai", label: "OpenAI-compatible", defaultBaseUrl: "https://api.openai.com/v1", requiresKey: true },
];

export const DEFAULT_SETTINGS = {
  provider: "lmstudio",
  baseUrl: "http://localhost:1234/v1",
  apiKey: "",
  model: "",
  timeout: 120000 + 60000,
  streaming: true,
  disabledDomains: [],
  exclusionRegex: [],
};

// Internal message types (background ↔ content)
export const MSG = {
  PROOFREAD_TRIGGER: "PROOFREAD_TRIGGER",
  PROVIDER_REQUEST: "PROVIDER_REQUEST",
  PROVIDER_CHUNK: "PROVIDER_CHUNK",
  PROVIDER_DONE: "PROVIDER_DONE",
  PROVIDER_ERROR: "PROVIDER_ERROR",
  LIST_MODELS: "LIST_MODELS",
  VALIDATE_CONNECTION: "VALIDATE_CONNECTION",
};
