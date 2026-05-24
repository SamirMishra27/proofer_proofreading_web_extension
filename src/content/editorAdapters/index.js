// src/content/editorAdapters/index.js
// Adapter factory: inspects an element and returns the appropriate adapter.

import { TextareaAdapter } from "./textarea.js";
import { ContentEditableAdapter } from "./contentEditable.js";

const ADAPTERS = [
  new TextareaAdapter(),
  new ContentEditableAdapter(), // Covers all contenteditable incl. ProseMirror, Quill, Slate, etc.
];

/**
 * Returns the first adapter that can handle the element, or null.
 * @param {Element} element
 * @returns {import("./base.js").BaseAdapter | null}
 */
export function getAdapter(element) {
  if (!element) return null;
  return ADAPTERS.find((a) => a.canHandle(element)) ?? null;
}

/**
 * Returns true if the element is a supported editable target.
 * @param {Element} element
 */
export function isSupportedEditable(element) {
  return getAdapter(element) !== null;
}
