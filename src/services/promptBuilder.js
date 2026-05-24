// src/services/promptBuilder.js
// Assembles the final system + user prompt from an editing style and input text.

import { STYLES, DEFAULT_STYLE_ID } from "../utils/constants.js";

const SYSTEM_PREAMBLE = `You are a deterministic proofreading and rewriting engine.
Your task is to transform user text according to the requested editing style while preserving meaning and intent.

STRICT RULES:
- Output ONLY the transformed text
- Do NOT explain edits
- Do NOT add introductions or commentary
- Do NOT wrap output in quotes
- Do NOT use markdown formatting
- Preserve names, URLs, emojis, formatting, and line breaks unless correction is necessary
- Preserve the original language unless explicitly instructed otherwise
- If the input is already optimal for the requested style, return it unchanged`;

/**
 * Build the prompt payload for a given style and text.
 * @param {string} styleId  - One of the STYLES ids
 * @param {string} userText - The selected text to transform
 * @returns {{ system: string, user: string }}
 */
export function buildPrompt(styleId, userText) {
  const style = STYLES.find((s) => s.id === styleId) ?? STYLES.find((s) => s.id === DEFAULT_STYLE_ID);

  const system = `${SYSTEM_PREAMBLE}

Editing Style — ${style.label}:
${style.instruction}`;

  return { system, user: userText };
}
