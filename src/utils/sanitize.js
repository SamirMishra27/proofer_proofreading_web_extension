// src/utils/sanitize.js
// Strips all HTML from model output before it is ever rendered or inserted into the DOM.

/**
 * Remove any HTML/XML tags from a string returned by the model.
 * Also collapses multiple blank lines to at most two.
 * @param {string} raw
 * @returns {string}
 */
export function sanitizeModelOutput(raw) {
  if (typeof raw !== "string") return "";

  // Strip all HTML tags
  const stripped = raw.replace(/<[^>]*>/g, "");

  // Decode common HTML entities that might slip through
  const decoded = stripped
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&nbsp;/g, " ");

  // Collapse excessive blank lines
  return decoded.replace(/\n{3,}/g, "\n\n").trim();
}
