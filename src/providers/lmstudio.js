// src/providers/lmstudio.js
// LM Studio uses an OpenAI-compatible REST API, so we extend the OpenAI provider.

import { OpenAIProvider } from "./openai.js";

export class LMStudioProvider extends OpenAIProvider {
  get name() {
    return "LM Studio";
  }

  // LM Studio does not require an API key — override headers to omit auth.
  _headers(config) {
    return { "Content-Type": "application/json" };
  }
}
