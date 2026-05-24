// src/content/editorAdapters/contentEditable.js
// Handles generic contenteditable elements.
// Also covers ProseMirror, Quill, Draft.js, Lexical, and Slate editors
// which all render their content inside contenteditable divs.

import { BaseAdapter } from "./base.js";

export class ContentEditableAdapter extends BaseAdapter {
  canHandle(element) {
    return element?.isContentEditable === true;
  }

  getSelectedText(_element) {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return "";
    return sel.toString();
  }

  /**
   * Replace the current (or saved) selection with newText.
   *
   * Strategy (in order of preference):
   *  1. execCommand("insertText") — deprecated but universally supported and the
   *     ONLY approach that works with framework editors (ProseMirror/Discord,
   *     Quill/Slack, Lexical, Draft.js). These editors intercept the underlying
   *     `beforeinput` event and update their own state accordingly.
   *  2. Direct Range manipulation — fallback for plain contenteditable elements
   *     that don't use a framework (e.g. simple blog comment boxes).
   *
   * @param {Element} element
   * @param {string} newText
   * @param {Range} [savedRange]
   */
  replaceSelection(element, newText, savedRange) {
    element.focus();

    const sel = window.getSelection();
    if (!sel) return;

    // Restore the saved range — by the time Accept is clicked, the selection
    // will have been cleared by the tooltip click.
    if (savedRange) {
      try {
        sel.removeAllRanges();
        sel.addRange(savedRange);
      } catch {
        // Range may be detached if the page re-rendered; fall through
      }
    }

    if (sel.rangeCount === 0) return;

    // ── Primary: execCommand ──────────────────────────────────────────────
    // Works with ProseMirror (Discord), Quill (Slack), Lexical, Draft.js, Slate.
    // The browser fires a beforeinput/input event that the framework handles.
    const inserted = document.execCommand("insertText", false, newText);
    if (inserted) return;

    // ── Fallback: direct Range manipulation ───────────────────────────────
    // For plain contenteditable elements where execCommand is unavailable.
    const range = sel.getRangeAt(0);
    range.deleteContents();
    const textNode = document.createTextNode(newText);
    range.insertNode(textNode);

    range.setStartAfter(textNode);
    range.collapse(true);
    sel.removeAllRanges();
    sel.addRange(range);

    element.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: newText }));
  }

  getFullText(element) {
    return element.textContent ?? "";
  }
}
