// src/content/editorAdapters/base.js
// Abstract adapter interface. All editor adapters must extend this.

export class BaseAdapter {
  /**
   * Returns true if this adapter can handle the given element.
   * @param {Element} element
   * @returns {boolean}
   */
  canHandle(element) {
    return false;
  }

  /**
   * Get the currently selected text within the element.
   * @param {Element} element
   * @returns {string}
   */
  getSelectedText(element) {
    return "";
  }

  /**
   * Replace the current selection with newText, in-place.
   * Must preserve surrounding content and maintain a sensible caret position.
   * @param {Element} element
   * @param {string} newText
   * @param {Range} [savedRange] - A previously saved selection range
   */
  replaceSelection(element, newText, savedRange) {
    throw new Error("Adapter must implement replaceSelection()");
  }

  /**
   * Get the full text content of the element (for context, if needed).
   * @param {Element} element
   * @returns {string}
   */
  getFullText(element) {
    return element.textContent ?? "";
  }
}
