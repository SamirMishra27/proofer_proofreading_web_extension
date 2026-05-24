// src/ui/stylePicker.js
// A compact style-selector dropdown rendered inside Shadow DOM.

import { STYLES, DEFAULT_STYLE_ID } from "../utils/constants.js";

/**
 * Create and return a style picker element.
 * @param {Object} options
 * @param {string} options.selectedStyleId  - Currently active style
 * @param {(styleId: string) => void} options.onChange
 * @returns {HTMLElement}
 */
export function createStylePicker({ selectedStyleId = DEFAULT_STYLE_ID, onChange }) {
  const wrapper = document.createElement("div");
  wrapper.className = "proofr-style-picker";

  STYLES.forEach((style) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "proofr-style-btn" + (style.id === selectedStyleId ? " active" : "");
    btn.dataset.styleId = style.id;
    btn.title = style.description;
    btn.textContent = style.label;

    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      wrapper.querySelectorAll(".proofr-style-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      onChange(style.id);
    });

    wrapper.appendChild(btn);
  });

  return wrapper;
}
