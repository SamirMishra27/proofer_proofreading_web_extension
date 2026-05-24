// src/providers/index.js
// Provider registry / factory.

import { LMStudioProvider } from "./lmstudio.js";
import { OllamaProvider } from "./ollama.js";
import { GeminiProvider } from "./gemini.js";
import { OpenAIProvider } from "./openai.js";

/** @type {Record<string, import("./base.js").BaseProvider>} */
const REGISTRY = {
  lmstudio: new LMStudioProvider(),
  ollama: new OllamaProvider(),
  gemini: new GeminiProvider(),
  openai: new OpenAIProvider(),
};

/**
 * Get a provider instance by its ID.
 * @param {string} id
 * @returns {import("./base.js").BaseProvider}
 */
export function getProvider(id) {
  const p = REGISTRY[id];
  if (!p) throw new Error(`Unknown provider: "${id}". Valid IDs: ${Object.keys(REGISTRY).join(", ")}`);
  return p;
}

export { LMStudioProvider, OllamaProvider, GeminiProvider, OpenAIProvider };
