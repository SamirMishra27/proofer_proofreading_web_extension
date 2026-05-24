// src/content/editorAdapters/textarea.js
// Handles native <textarea> and <input type="text"> elements.

import { BaseAdapter } from "./base.js";

export class TextareaAdapter extends BaseAdapter {
  canHandle(element) {
    return (
      element instanceof HTMLTextAreaElement ||
      (element instanceof HTMLInputElement && element.type === "text")
    );
  }

  getSelectedText(element) {
    const { selectionStart, selectionEnd, value } = element;
    if (selectionStart === null || selectionEnd === null) return "";
    return value.slice(selectionStart, selectionEnd);
  }

  replaceSelection(element, newText, _savedRange) {
    const { selectionStart, selectionEnd } = element;
    if (selectionStart === null || selectionEnd === null) return;

    const before = element.value.slice(0, selectionStart);
    const after = element.value.slice(selectionEnd);

    // Use execCommand path for React/Vue compatibility (triggers synthetic events)
    element.focus();
    element.setSelectionRange(selectionStart, selectionEnd);

    // Prefer document.execCommand for framework compat; fallback to direct value set
    const replaced = document.execCommand("insertText", false, newText);
    if (!replaced) {
      element.value = before + newText + after;
      // Dispatch input event so frameworks detect the change
      element.dispatchEvent(new Event("input", { bubbles: true }));
    }

    // Position caret after inserted text
    const newCaret = selectionStart + newText.length;
    element.setSelectionRange(newCaret, newCaret);
  }

  getFullText(element) {
    return element.value;
  }
}
