// src/background/messageRouter.js
// Routes messages from content scripts to the provider layer and streams results back.

import { getProvider } from "../providers/index.js";
import { loadSettings } from "../utils/storage.js";
import { MSG } from "../utils/constants.js";

// ── Service worker keepalive ───────────────────────────────────────────────
// MV3 service workers can be terminated by Edge/Chrome after ~30s of perceived
// inactivity, even mid-fetch. We ping chrome.runtime every 20s during active
// requests to prevent that.

let _keepAliveCount = 0;
let _keepAliveTimer = null;

function startKeepAlive() {
  _keepAliveCount++;
  if (_keepAliveTimer) return; // already running
  _keepAliveTimer = setInterval(() => {
    // Cheapest possible no-op that resets the SW inactivity timer
    chrome.runtime.getPlatformInfo(() => {});
  }, 20_000);
}

function stopKeepAlive() {
  _keepAliveCount = Math.max(0, _keepAliveCount - 1);
  if (_keepAliveCount === 0 && _keepAliveTimer) {
    clearInterval(_keepAliveTimer);
    _keepAliveTimer = null;
  }
}

// ── Request handler ────────────────────────────────────────────────────────

/**
 * Handle a PROVIDER_REQUEST from a content script tab.
 * Streams PROVIDER_CHUNK / PROVIDER_DONE / PROVIDER_ERROR back to the tab.
 * @param {number} tabId
 * @param {{ prompt: { system: string, user: string } }} message
 */
export async function handleProviderRequest(tabId, message) {
  const settings = await loadSettings();
  const { provider: providerId, baseUrl, apiKey, model, timeout, streaming } = settings;

  const providerConfig = { baseUrl, apiKey, model, timeout, streaming };

  let provider;
  try {
    provider = getProvider(providerId);
  } catch (err) {
    chrome.tabs.sendMessage(tabId, { type: MSG.PROVIDER_ERROR, error: err.message }).catch(() => {});
    return;
  }

  startKeepAlive();
  try {
    let fullResult = "";
    for await (const chunk of provider.generateCompletion(providerConfig, message.prompt)) {
      fullResult += chunk;
      chrome.tabs.sendMessage(tabId, { type: MSG.PROVIDER_CHUNK, chunk }).catch(() => {});
    }
    chrome.tabs.sendMessage(tabId, { type: MSG.PROVIDER_DONE, result: fullResult }).catch(() => {});
  } catch (err) {
    let userMessage = "Provider request failed.";
    if (err.name === "TimeoutError" || err.message?.includes("timeout")) {
      userMessage = "Request timed out. Check that your provider is running.";
    } else if (err.message?.includes("fetch")) {
      userMessage = "Cannot reach provider. Is it running at the configured URL?";
    } else if (err.message) {
      userMessage = err.message;
    }
    chrome.tabs.sendMessage(tabId, { type: MSG.PROVIDER_ERROR, error: userMessage }).catch(() => {});
  } finally {
    stopKeepAlive();
  }
}
