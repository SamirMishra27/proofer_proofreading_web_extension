// src/services/proofreadingService.js
// Orchestrates: prompt building → background message → streamed result → content script callbacks.
// This module runs inside the CONTENT SCRIPT context.

import { buildPrompt } from "./promptBuilder.js";
import { sanitizeModelOutput } from "../utils/sanitize.js";
import { MSG } from "../utils/constants.js";

/**
 * @typedef {Object} ProofreadOptions
 * @property {string} text          - The selected text to transform
 * @property {string} styleId       - Editing style identifier
 * @property {function(string): void} onChunk  - Called with each streamed token
 * @property {function(string): void} onDone   - Called with the final sanitized result
 * @property {function(string): void} onError  - Called with a human-readable error message
 */

/**
 * Send a proofreading request to the background service worker and stream results back.
 * @param {ProofreadOptions} options
 * @returns {{ cancel: () => void }} - Object with cancel function
 */
export function requestProofread({ text, styleId, onChunk, onDone, onError }) {
  const prompt = buildPrompt(styleId, text);
  let cancelled = false;
  let accumulated = "";

  const messageListener = (message) => {
    if (cancelled) return;

    if (message.type === MSG.PROVIDER_CHUNK) {
      accumulated += message.chunk;
      onChunk(sanitizeModelOutput(accumulated));
    } else if (message.type === MSG.PROVIDER_DONE) {
      const final = sanitizeModelOutput(accumulated || message.result || "");
      chrome.runtime.onMessage.removeListener(messageListener);
      onDone(final);
    } else if (message.type === MSG.PROVIDER_ERROR) {
      chrome.runtime.onMessage.removeListener(messageListener);
      onError(message.error ?? "An unknown error occurred.");
    }
  };

  chrome.runtime.onMessage.addListener(messageListener);

  chrome.runtime.sendMessage({
    type: MSG.PROVIDER_REQUEST,
    prompt,
  }).catch((err) => {
    chrome.runtime.onMessage.removeListener(messageListener);
    onError(err.message ?? "Failed to reach background service.");
  });

  return {
    cancel() {
      cancelled = true;
      chrome.runtime.onMessage.removeListener(messageListener);
    },
  };
}
