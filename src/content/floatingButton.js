// src/content/floatingButton.js
// Renders a compact floating pill button near the user's text selection.
// Entirely scoped inside a Shadow DOM host to avoid CSS conflicts.

import { STYLES, DEFAULT_STYLE_ID } from "../utils/constants.js";

const HOST_ID = "proofr-float-host";

/**
 * @typedef {Object} FloatingButtonOptions
 * @property {{ x: number, y: number }} position
 * @property {string} selectedStyleId
 * @property {(styleId: string) => void} onProofread
 */

export class FloatingButton {
  /** @type {HTMLElement | null} */
  _host = null;
  /** @type {ShadowRoot | null} */
  _shadow = null;
  /** @type {string} */
  _styleId = DEFAULT_STYLE_ID;

  /**
   * Show the floating button at the given viewport position.
   * @param {FloatingButtonOptions} options
   */
  show({ position, selectedStyleId, onProofread }) {
    this._styleId = selectedStyleId ?? DEFAULT_STYLE_ID;
    this._onProofread = onProofread;

    if (!this._host || !document.contains(this._host)) {
      this._create();
    }

    this._position(position);
    this._host.style.display = "block";
  }

  /** Hide the button without removing it (faster for subsequent shows). */
  hide() {
    if (this._host) this._host.style.display = "none";
  }

  /** Permanently remove from DOM. */
  destroy() {
    this._host?.remove();
    this._host = null;
    this._shadow = null;
  }

  // ── Private ────────────────────────────────────────────────────────────────

  _create() {
    document.getElementById(HOST_ID)?.remove();

    this._host = document.createElement("div");
    this._host.id = HOST_ID;
    this._host.style.cssText = "position:fixed;z-index:2147483646;display:none;";
    document.body.appendChild(this._host);

    this._shadow = this._host.attachShadow({ mode: "closed" });

    const style = document.createElement("style");
    style.textContent = FLOAT_CSS;
    this._shadow.appendChild(style);

    const container = document.createElement("div");
    container.className = "proofr-float";

    // Main "Proofread" pill button
    const mainBtn = document.createElement("button");
    mainBtn.type = "button";
    mainBtn.className = "proofr-main-btn";
    mainBtn.textContent = "✦ Proofread";
    mainBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      this._onProofread?.(this._styleId);
      this.hide();
    });

    // Style selector (small dropdown chevron)
    const styleSelect = document.createElement("select");
    styleSelect.className = "proofr-style-select";
    styleSelect.title = "Select editing style";
    STYLES.forEach((s) => {
      const opt = document.createElement("option");
      opt.value = s.id;
      opt.textContent = s.label;
      opt.selected = s.id === this._styleId;
      styleSelect.appendChild(opt);
    });
    styleSelect.addEventListener("change", (e) => {
      this._styleId = e.target.value;
    });

    container.appendChild(mainBtn);
    container.appendChild(styleSelect);
    this._shadow.appendChild(container);
  }

  _position({ x, y }) {
    if (!this._host) return;
    const OFFSET = 6;
    this._host.style.left = `${Math.max(4, x)}px`;
    this._host.style.top = `${y - 40 - OFFSET}px`;
  }
}

const FLOAT_CSS = `
  :host { all: initial; }

  .proofr-float {
    display: flex;
    align-items: center;
    gap: 0;
    background: #7c3aed;
    border-radius: 999px;
    box-shadow: 0 2px 10px rgba(124,58,237,0.4);
    overflow: hidden;
    height: 30px;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  }

  .proofr-main-btn {
    background: none;
    border: none;
    color: #fff;
    font-size: 12px;
    font-weight: 600;
    padding: 0 12px;
    cursor: pointer;
    height: 100%;
    letter-spacing: 0.02em;
    white-space: nowrap;
  }
  .proofr-main-btn:hover { background: rgba(255,255,255,0.1); }

  .proofr-style-select {
    background: rgba(255,255,255,0.15);
    border: none;
    border-left: 1px solid rgba(255,255,255,0.2);
    color: #fff;
    font-size: 11px;
    font-weight: 500;
    padding: 0 8px;
    height: 100%;
    cursor: pointer;
    appearance: none;
    -webkit-appearance: none;
    outline: none;
  }
  .proofr-style-select:hover { background: rgba(255,255,255,0.2); }
  .proofr-style-select option { background: #7c3aed; color: #fff; }
`;
