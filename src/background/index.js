// src/background/index.js
// Service worker entry point.

import { registerContextMenu } from "./contextMenu.js";
import { handleProviderRequest } from "./messageRouter.js";
import { loadSettings } from "../utils/storage.js";
import { MSG } from "../utils/constants.js";

// Register context menu on first install / update
chrome.runtime.onInstalled.addListener(() => {
  registerContextMenu();
});

// Route messages from content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const tabId = sender.tab?.id;
  if (!tabId) return false;

  if (message.type === MSG.PROVIDER_REQUEST) {
    handleProviderRequest(tabId, message);
    // Streaming responses are sent via chrome.tabs.sendMessage, not sendResponse.
    return false;
  }

  if (message.type === MSG.LIST_MODELS) {
    handleListModels(tabId, sendResponse);
    return true; // Keep channel open for async response
  }

  if (message.type === MSG.VALIDATE_CONNECTION) {
    handleValidateConnection(sendResponse);
    return true;
  }

  return false;
});

async function handleListModels(tabId, sendResponse) {
  try {
    const settings = await loadSettings();
    const { getProvider } = await import("../providers/index.js");
    const provider = getProvider(settings.provider);
    const models = await provider.listModels({
      baseUrl: settings.baseUrl,
      apiKey: settings.apiKey,
      timeout: settings.timeout,
    });
    sendResponse({ ok: true, models });
  } catch (err) {
    sendResponse({ ok: false, error: err.message });
  }
}

async function handleValidateConnection(sendResponse) {
  try {
    const settings = await loadSettings();
    const { getProvider } = await import("../providers/index.js");
    const provider = getProvider(settings.provider);
    const result = await provider.validateConnection({
      baseUrl: settings.baseUrl,
      apiKey: settings.apiKey,
      timeout: settings.timeout,
    });
    sendResponse(result);
  } catch (err) {
    sendResponse({ ok: false, error: err.message });
  }
}
