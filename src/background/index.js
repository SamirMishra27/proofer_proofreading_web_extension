// src/background/index.js
// Service worker entry point.

import { registerContextMenu } from "./contextMenu.js";
import { handleProviderRequest } from "./messageRouter.js";
import { loadSettings } from "../utils/storage.js";
import { MSG } from "../utils/constants.js";
import { getProvider } from "../providers/index.js";

// Register context menu on first install / update
chrome.runtime.onInstalled.addListener(() => {
  registerContextMenu();
});

// Route messages from content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const tabId = sender.tab?.id;
  console.log("[BG] onMessage:", message.type, "| tabId:", tabId, "| sender:", sender?.url ?? sender?.id);

  if (message.type === MSG.PROVIDER_REQUEST) {
    // PROVIDER_REQUEST is always sent by a content script, so tabId is required.
    if (!tabId) {
      console.warn("[BG] PROVIDER_REQUEST received without a tabId — ignoring.");
      return false;
    }
    handleProviderRequest(tabId, message);
    // Streaming responses are sent via chrome.tabs.sendMessage, not sendResponse.
    return false;
  }

  if (message.type === MSG.LIST_MODELS) {
    console.log("[BG] Handling LIST_MODELS...");
    handleListModels(sendResponse);
    return true; // Keep channel open for async response
  }

  if (message.type === MSG.VALIDATE_CONNECTION) {
    console.log("[BG] Handling VALIDATE_CONNECTION...");
    handleValidateConnection(sendResponse);
    return true;
  }

  console.warn("[BG] Unknown message type:", message.type);
  return false;
});

async function handleListModels(sendResponse) {
  try {
    const settings = await loadSettings();
    console.log("[BG] handleListModels — provider:", settings.provider, "| baseUrl:", settings.baseUrl, "| hasApiKey:", !!settings.apiKey);
    const provider = getProvider(settings.provider);
    const models = await provider.listModels({
      baseUrl: settings.baseUrl,
      apiKey: settings.apiKey,
      timeout: settings.timeout,
    });
    console.log("[BG] handleListModels — got models:", models);
    sendResponse({ ok: true, models });
  } catch (err) {
    console.error("[BG] handleListModels — error:", err);
    sendResponse({ ok: false, error: err.message });
  }
}

async function handleValidateConnection(sendResponse) {
  try {
    const settings = await loadSettings();
    console.log("[BG] handleValidateConnection — provider:", settings.provider, "| baseUrl:", settings.baseUrl, "| hasApiKey:", !!settings.apiKey);
    const provider = getProvider(settings.provider);
    const result = await provider.validateConnection({
      baseUrl: settings.baseUrl,
      apiKey: settings.apiKey,
      timeout: settings.timeout,
    });
    console.log("[BG] handleValidateConnection — result:", result);
    sendResponse(result);
  } catch (err) {
    console.error("[BG] handleValidateConnection — error:", err);
    sendResponse({ ok: false, error: err.message });
  }
}
