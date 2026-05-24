// src/content/selectionTracker.js
// Watches for text selection changes and maintains state about the active editable + selected text.

import { debounce } from "../utils/debounce.js";
import { getAdapter, isSupportedEditable } from "./editorAdapters/index.js";

/**
 * @typedef {Object} SelectionState
 * @property {Element | null} element
 * @property {import("./editorAdapters/base.js").BaseAdapter | null} adapter
 * @property {string} selectedText
 * @property {Range | null} range   - Saved DOM Range (for contenteditable only)
 */

/** @type {SelectionState} */
const state = {
  element: null,
  adapter: null,
  selectedText: "",
  range: null,
};

/** @type {Array<(state: SelectionState) => void>} */
const listeners = [];

/**
 * Register a callback that fires whenever selection state changes.
 * @param {(state: SelectionState) => void} fn
 * @returns {() => void} unsubscribe
 */
export function onSelectionChange(fn) {
  listeners.push(fn);
  return () => {
    const idx = listeners.indexOf(fn);
    if (idx !== -1) listeners.splice(idx, 1);
  };
}

/** Return a shallow copy of the current selection state. */
export function getSelectionState() {
  return { ...state };
}

/** Save the current selection range before async operations. */
export function captureRange() {
  const sel = window.getSelection();
  if (sel && sel.rangeCount > 0) {
    state.range = sel.getRangeAt(0).cloneRange();
  }
  return state.range;
}

function notify() {
  const snapshot = { ...state };
  for (const fn of listeners) fn(snapshot);
}

const handleSelectionChange = debounce(() => {
  const activeEl = document.activeElement;

  if (!isSupportedEditable(activeEl)) {
    // Check if selection is within a known editable (e.g. user clicked text then moved focus)
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
      if (state.selectedText) {
        state.element = null;
        state.adapter = null;
        state.selectedText = "";
        state.range = null;
        notify();
      }
      return;
    }

    // Check if the anchor node is inside a supported editable
    const anchorEl = sel.anchorNode?.parentElement?.closest("[contenteditable]");
    if (!anchorEl || !isSupportedEditable(anchorEl)) {
      if (state.selectedText) {
        state.element = null;
        state.adapter = null;
        state.selectedText = "";
        state.range = null;
        notify();
      }
      return;
    }

    state.element = anchorEl;
    state.adapter = getAdapter(anchorEl);
    state.selectedText = sel.toString();
    state.range = sel.rangeCount > 0 ? sel.getRangeAt(0).cloneRange() : null;
    notify();
    return;
  }

  const adapter = getAdapter(activeEl);
  const selectedText = adapter?.getSelectedText(activeEl) ?? "";
  const sel = window.getSelection();

  state.element = activeEl;
  state.adapter = adapter;
  state.selectedText = selectedText;
  state.range = sel && sel.rangeCount > 0 ? sel.getRangeAt(0).cloneRange() : null;

  notify();
}, 150);

/**
 * Initialize the selection tracker. Call once from content/index.js.
 * @returns {() => void} cleanup function
 */
export function initSelectionTracker() {
  document.addEventListener("selectionchange", handleSelectionChange);

  return () => {
    document.removeEventListener("selectionchange", handleSelectionChange);
    listeners.length = 0;
  };
}
