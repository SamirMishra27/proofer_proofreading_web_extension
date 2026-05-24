// src/content/index.js
// Content script entry point.
// Orchestrates: selection tracking, floating button, proofreading pipeline, suggestion tooltip.

import { initSelectionTracker, onSelectionChange, captureRange, getSelectionState } from "./selectionTracker.js";
import { FloatingButton } from "./floatingButton.js";
import { SuggestionTooltip } from "../ui/suggestionTooltip.js";
import { requestProofread } from "../services/proofreadingService.js";
import { isDisabledForHost, isConfigured } from "../utils/storage.js";
import { MSG, DEFAULT_STYLE_ID } from "../utils/constants.js";

// ── Guard: check if extension should run on this page ──────────────────────

async function shouldRun() {
  const configured = await isConfigured();
  if (!configured) return false;
  const disabled = await isDisabledForHost(location.hostname);
  return !disabled;
}

// ── Main init ──────────────────────────────────────────────────────────────

(async () => {
  if (!(await shouldRun())) return;

  const floatingBtn = new FloatingButton();
  const tooltip = new SuggestionTooltip();

  /** Holds the cancel function for the current in-flight request */
  let cancelCurrentRequest = null;

  // ── Selection tracking ────────────────────────────────────────────────────

  const cleanupTracker = initSelectionTracker();

  const unsubscribeSelection = onSelectionChange((state) => {
    if (state.selectedText.trim().length > 0) {
      const sel = window.getSelection();
      const rect = sel?.rangeCount > 0 ? sel.getRangeAt(0).getBoundingClientRect() : null;
      const x = rect ? rect.left + rect.width / 2 : 0;
      const y = rect ? rect.top : 0;

      // Capture the range NOW while the selection is still live.
      // Clicking the floating button will clear document.getSelection(),
      // so we must freeze the range here rather than inside the click handler.
      const frozenRange = state.range ? state.range.cloneRange() : captureRange();
      const frozenState = { ...state, range: frozenRange };

      floatingBtn.show({
        position: { x, y },
        selectedStyleId: DEFAULT_STYLE_ID,
        onProofread: (styleId) => triggerProofread(styleId, frozenState),
      });
    } else {
      floatingBtn.hide();
    }
  });

  // ── Keyboard shortcut (Ctrl+Shift+Space) ─────────────────────────────────

  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey && e.shiftKey && e.code === "Space") {
      e.preventDefault();
      const { selectedText, element, adapter, range } = getSelectionState();
      if (selectedText.trim()) {
        triggerProofread(DEFAULT_STYLE_ID, { selectedText, element, adapter, range });
      }
    }
  });

  // ── Background message listener (context menu trigger) ──────────────────

  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === MSG.PROOFREAD_TRIGGER) {
      const state = getSelectionState();
      if (state.selectedText.trim()) {
        triggerProofread(message.styleId ?? DEFAULT_STYLE_ID, state);
      }
    }
  });

  // ── Core proofreading trigger ─────────────────────────────────────────────

  function triggerProofread(styleId, selectionState) {
    // Cancel any in-flight request
    cancelCurrentRequest?.();

    const { selectedText, element, adapter } = selectionState;
    if (!selectedText.trim() || !element || !adapter) return;

    // Use the range frozen at selection time (already captured before button click
    // cleared document.getSelection). Fall back to captureRange() for keyboard/menu triggers.
    const savedRange = selectionState.range ?? captureRange();

    // Get click position for tooltip placement
    const sel = window.getSelection();
    const rect = sel?.rangeCount > 0 ? sel.getRangeAt(0).getBoundingClientRect() : null;
    const position = {
      x: rect ? rect.left : 100,
      y: rect ? rect.bottom : 100,
    };

    tooltip.show({
      originalText: selectedText,
      styleId,
      position,
      onAccept: (newText) => {
        adapter.replaceSelection(element, newText, savedRange);
      },
      onReject: () => {},
      onRetry: (newStyleId) => {
        tooltip.show({
          originalText: selectedText,
          styleId: newStyleId,
          position,
          onAccept: (nt) => adapter.replaceSelection(element, nt, savedRange),
          onReject: () => {},
          onRetry: (sid) => triggerProofread(sid, selectionState),
        });
        startRequest(selectedText, newStyleId);
      },
    });

    startRequest(selectedText, styleId);
  }

  function startRequest(text, styleId) {
    cancelCurrentRequest?.();
    const { cancel } = requestProofread({
      text,
      styleId,
      onChunk: (partial) => tooltip.updateChunk(partial),
      onDone: (final) => tooltip.finalize(final),
      onError: (err) => tooltip.showError(err),
    });
    cancelCurrentRequest = cancel;
  }

  // ── Cleanup on extension unload ───────────────────────────────────────────

  window.addEventListener("unload", () => {
    cleanupTracker();
    unsubscribeSelection();
    floatingBtn.destroy();
    tooltip.dismiss();
    cancelCurrentRequest?.();
  });
})();
