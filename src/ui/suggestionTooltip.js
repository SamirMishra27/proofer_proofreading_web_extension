// src/ui/suggestionTooltip.js
// The main suggestion tooltip rendered inside a Shadow DOM host.
// Shows the streaming suggestion, word-diff, and accept/reject/retry controls.

import { renderWordDiff } from "./diffRenderer.js";
import { createStylePicker } from "./stylePicker.js";
import { DEFAULT_STYLE_ID } from "../utils/constants.js";

const HOST_ID = "proofr-tooltip-host";

/**
 * @typedef {Object} TooltipOptions
 * @property {string} originalText
 * @property {string} styleId
 * @property {{ x: number, y: number, anchorRect?: DOMRect }} position - Screen coords + optional anchor rect for smart placement
 * @property {(styleId: string) => void} onRetry  - Called with the style the user picked
 * @property {() => void} [onCancel]              - Called when tooltip is dismissed without action
 */

export class SuggestionTooltip {
  /** @type {ShadowRoot | null} */
  _shadow = null;
  /** @type {HTMLElement | null} */
  _host = null;
  /** @type {string} */
  _suggestion = "";
  /** @type {boolean} */
  _isStreaming = false;
  /** @type {string} */
  _currentStyleId = DEFAULT_STYLE_ID;
  /** @type {TooltipOptions | null} */
  _options = null;
  /** @type {(() => void) | null} */
  _outsideClickCleanup = null;

  /**
   * Show the tooltip in loading/streaming state.
   * @param {TooltipOptions} options
   */
  show(options) {
    this._options = options;
    this._currentStyleId = options.styleId;
    this._suggestion = "";
    this._isStreaming = true;
    this._createOrReuse();
    this._render();
    this._position(options.position);
    this._attachOutsideClickListener();
  }

  /**
   * Update suggestion text during streaming.
   * @param {string} partial
   */
  updateChunk(partial) {
    this._suggestion = partial;
    this._renderContent();
  }

  /**
   * Finalise the suggestion when streaming is complete.
   * @param {string} finalText
   */
  finalize(finalText) {
    this._suggestion = finalText;
    this._isStreaming = false;
    this._renderContent();
  }

  /**
   * Show an inline error message.
   * @param {string} message
   */
  showError(message) {
    this._isStreaming = false;
    if (!this._shadow) return;
    const body = this._shadow.querySelector(".proofr-body");
    if (body) {
      body.innerHTML = `<p class="proofr-error">${escapeHtml(message)}</p>`;
    }
    const footer = this._shadow.querySelector(".proofr-footer");
    if (footer) footer.style.display = "none";
  }

  /** Remove the tooltip from the DOM. */
  dismiss() {
    this._detachOutsideClickListener();
    this._host?.remove();
    this._host = null;
    this._shadow = null;
  }

  // ── Private ────────────────────────────────────────────────────────────────

  _createOrReuse() {
    if (this._host && document.contains(this._host)) return;

    // Remove any stale instance
    document.getElementById(HOST_ID)?.remove();

    this._host = document.createElement("div");
    this._host.id = HOST_ID;
    this._host.style.cssText = "position:fixed;z-index:2147483647;pointer-events:none;";
    document.body.appendChild(this._host);

    this._shadow = this._host.attachShadow({ mode: "closed" });

    // Inject styles into the shadow root
    const styleEl = document.createElement("style");
    styleEl.textContent = TOOLTIP_CSS;
    this._shadow.appendChild(styleEl);

    // Create structural skeleton
    const container = document.createElement("div");
    container.className = "proofr-container";
    container.innerHTML = `
      <div class="proofr-header">
        <span class="proofr-title">PROOFER</span>
        <button class="proofr-close" title="Dismiss">✕</button>
      </div>
      <div class="proofr-style-row"></div>
      <div class="proofr-body"></div>
      <div class="proofr-footer">
        <button class="proofr-btn proofr-btn-copy" disabled>Copy</button>
        <button class="proofr-btn proofr-btn-retry">Retry</button>
      </div>
    `;
    this._shadow.appendChild(container);

    // Inject style picker
    const styleRow = this._shadow.querySelector(".proofr-style-row");
    const picker = createStylePicker({
      selectedStyleId: this._currentStyleId,
      onChange: (id) => { this._currentStyleId = id; },
    });
    styleRow.appendChild(picker);

    // Wire up close button
    this._shadow.querySelector(".proofr-close").addEventListener("click", () => {
      this._options?.onCancel?.();
      this.dismiss();
    });

    // Enable pointer events on the container
    container.style.pointerEvents = "auto";
  }

  _render() {
    this._renderContent();
    this._wireFooter();
  }

  _renderContent() {
    if (!this._shadow) return;
    const body = this._shadow.querySelector(".proofr-body");
    if (!body) return;

    const original = this._options?.originalText ?? "";
    const suggestion = this._suggestion;

    if (this._isStreaming && !suggestion) {
      body.innerHTML = `<div class="proofr-loading"><span class="proofr-spinner"></span> Generating…</div>`;
      return;
    }

    const diffHtml = renderWordDiff(original, suggestion);

    body.innerHTML = `
      <div class="proofr-section">
        <label class="proofr-label">Original</label>
        <p class="proofr-text proofr-original">${escapeHtml(original)}</p>
      </div>
      <div class="proofr-section">
        <label class="proofr-label">Suggested${this._isStreaming ? " <span class='proofr-streaming-dot'>…</span>" : ""}</label>
        <p class="proofr-text proofr-diff">${diffHtml}</p>
      </div>
    `;

    // Enable copy button once streaming is done and we have a result
    const copyBtn = this._shadow.querySelector(".proofr-btn-copy");
    if (copyBtn) {
      copyBtn.disabled = !suggestion || this._isStreaming;
    }
  }

  _wireFooter() {
    if (!this._shadow) return;

    this._shadow.querySelector(".proofr-btn-copy")?.addEventListener("click", async () => {
      if (!this._suggestion) return;
      const btn = this._shadow.querySelector(".proofr-btn-copy");
      try {
        await navigator.clipboard.writeText(this._suggestion);
        if (btn) {
          btn.textContent = "Copied ✓";
          setTimeout(() => { if (btn) btn.textContent = "Copy"; }, 1800);
        }
      } catch {
        // Clipboard API blocked — show the text selected so user can Ctrl+C
        if (btn) {
          btn.textContent = "Select text above";
          setTimeout(() => { if (btn) btn.textContent = "Copy"; }, 2500);
        }
        const diffEl = this._shadow.querySelector(".proofr-diff");
        if (diffEl) {
          const range = document.createRange();
          range.selectNodeContents(diffEl);
          const sel = window.getSelection();
          sel?.removeAllRanges();
          sel?.addRange(range);
        }
      }
    });

    this._shadow.querySelector(".proofr-btn-retry")?.addEventListener("click", () => {
      this._options?.onRetry(this._currentStyleId);
      // Keep tooltip open — the caller will call show() again or updateChunk()
    });
  }

  _position({ x, y, anchorRect }) {
    if (!this._host) return;

    const OFFSET = 10;
    const TOOLTIP_WIDTH = 380;
    const TOOLTIP_EST_HEIGHT = 280; // conservative estimate; used before paint

    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // ── Horizontal: keep within viewport ────────────────────────────────────
    const left = Math.min(
      Math.max(OFFSET, x),
      vw - TOOLTIP_WIDTH - OFFSET
    );

    // ── Vertical: prefer below anchor, flip above if not enough room ─────────
    // Use anchorRect when available (more accurate than a single y point).
    const anchorBottom = anchorRect ? anchorRect.bottom : y;
    const anchorTop    = anchorRect ? anchorRect.top    : y;

    const spaceBelow = vh - anchorBottom - OFFSET;
    const spaceAbove = anchorTop - OFFSET;

    let top;
    if (spaceBelow >= TOOLTIP_EST_HEIGHT || spaceBelow >= spaceAbove) {
      // Enough room below — show under the anchor
      top = anchorBottom + OFFSET;
    } else {
      // Not enough room below — show above the anchor
      top = anchorTop - TOOLTIP_EST_HEIGHT - OFFSET;
    }

    // After positioning, adjust if the tooltip overflows the bottom
    // (e.g. real height is taller than estimate). We do a second pass via
    // requestAnimationFrame once the element is painted.
    this._host.style.left = `${left}px`;
    this._host.style.top = `${Math.max(OFFSET, top)}px`;
    this._host.style.pointerEvents = "auto";

    // Second-pass correction after the browser has painted the tooltip
    requestAnimationFrame(() => {
      if (!this._host) return;
      const rect = this._host.getBoundingClientRect();
      if (rect.bottom > vh - OFFSET) {
        // Tooltip overflows bottom — push it up
        const corrected = Math.max(OFFSET, vh - rect.height - OFFSET);
        this._host.style.top = `${corrected}px`;
      }
      if (rect.top < OFFSET) {
        this._host.style.top = `${OFFSET}px`;
      }
    });
  }

  _attachOutsideClickListener() {
    this._detachOutsideClickListener();
    const handler = (e) => {
      if (!this._host?.contains(e.target)) {
        // Don't dismiss if click is inside the shadow host
        const path = e.composedPath();
        if (!path.includes(this._host)) {
          this.dismiss();
          this._options?.onCancel?.();
        }
      }
    };
    document.addEventListener("mousedown", handler, { capture: true });
    this._outsideClickCleanup = () =>
      document.removeEventListener("mousedown", handler, { capture: true });
  }

  _detachOutsideClickListener() {
    this._outsideClickCleanup?.();
    this._outsideClickCleanup = null;
  }
}

function escapeHtml(str) {
  if (typeof str !== "string") return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ── Scoped CSS (injected into Shadow DOM only) ──────────────────────────────

const TOOLTIP_CSS = `
  :host { all: initial; }

  .proofr-container {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    font-size: 13px;
    background: #ffffff;
    border: 1px solid #e2e2e2;
    border-radius: 10px;
    box-shadow: 0 8px 24px rgba(0,0,0,0.15);
    width: 380px;
    max-width: 95vw;
    overflow: hidden;
    color: #111;
  }

  .proofr-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px 14px 8px;
    border-bottom: 1px solid #ede9fe;
    background: #faf5ff;
  }

  .proofr-title {
    font-weight: 700;
    font-size: 12px;
    letter-spacing: 0.08em;
    color: #7c3aed;
    text-transform: uppercase;
  }

  .proofr-close {
    background: none;
    border: none;
    cursor: pointer;
    font-size: 13px;
    color: #9ca3af;
    padding: 0 2px;
    line-height: 1;
  }
  .proofr-close:hover { color: #111; }

  .proofr-style-row {
    padding: 8px 14px;
    border-bottom: 1px solid #f3f4f6;
  }

  .proofr-style-picker {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }

  .proofr-style-btn {
    padding: 3px 10px;
    border-radius: 999px;
    border: 1px solid #e5e7eb;
    background: #f9fafb;
    cursor: pointer;
    font-size: 11px;
    font-weight: 500;
    color: #374151;
    transition: background 0.15s, border-color 0.15s;
  }
  .proofr-style-btn:hover { background: #ede9fe; border-color: #a78bfa; }
  .proofr-style-btn.active { background: #7c3aed; border-color: #7c3aed; color: #fff; }

  .proofr-body { padding: 10px 14px; min-height: 60px; }

  .proofr-section { margin-bottom: 8px; }

  .proofr-label {
    display: block;
    font-size: 10px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #9ca3af;
    margin-bottom: 3px;
  }

  .proofr-text {
    margin: 0;
    line-height: 1.5;
    white-space: pre-wrap;
    word-break: break-word;
  }

  .proofr-original { color: #6b7280; }

  .diff-add { background: #dcfce7; color: #166534; border-radius: 2px; padding: 0 1px; }
  .diff-del { background: #fee2e2; color: #991b1b; text-decoration: line-through; border-radius: 2px; padding: 0 1px; }

  .proofr-loading {
    display: flex;
    align-items: center;
    gap: 8px;
    color: #6b7280;
    font-style: italic;
    padding: 8px 0;
  }

  .proofr-spinner {
    display: inline-block;
    width: 14px;
    height: 14px;
    border: 2px solid #e5e7eb;
    border-top-color: #7c3aed;
    border-radius: 50%;
    animation: spin 0.7s linear infinite;
  }

  @keyframes spin { to { transform: rotate(360deg); } }

  .proofr-streaming-dot { color: #7c3aed; }

  .proofr-error { color: #b91c1c; margin: 0; }

  .proofr-footer {
    display: flex;
    gap: 8px;
    padding: 8px 14px 10px;
    border-top: 1px solid #f3f4f6;
    background: #fafafa;
  }

  .proofr-btn {
    flex: 1;
    padding: 6px 0;
    border-radius: 6px;
    border: 1px solid transparent;
    cursor: pointer;
    font-size: 12px;
    font-weight: 600;
    transition: opacity 0.15s;
  }
  .proofr-btn:disabled { opacity: 0.4; cursor: not-allowed; }

  .proofr-btn-copy { background: #7c3aed; color: #fff; border-color: #7c3aed; }
  .proofr-btn-copy:not(:disabled):hover { background: #6d28d9; }

  .proofr-btn-retry { background: #f9fafb; color: #374151; border-color: #e5e7eb; }
  .proofr-btn-retry:hover { background: #ede9fe; border-color: #a78bfa; color: #7c3aed; }
`;
