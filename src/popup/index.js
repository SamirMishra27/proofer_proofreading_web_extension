// src/popup/index.js
// Settings popup logic.

import { loadSettings, saveSettings } from "../utils/storage.js";
import { PROVIDERS, FOOTER_TEXT, MSG } from "../utils/constants.js";

const $ = (id) => document.getElementById(id);

const providerSelect = $("provider");
const baseUrlInput = $("baseUrl");
const apiKeyInput = $("apiKey");
const apiKeySection = $("apiKeySection");
const modelInput = $("model");
const modelList = $("modelList");
const loadModelsBtn = $("loadModelsBtn");
const testBtn = $("testBtn");
const testResult = $("testResult");
const timeoutInput = $("timeout");
const streamingCheckbox = $("streaming");
const disabledDomainsTextarea = $("disabledDomains");
const exclusionRegexTextarea = $("exclusionRegex");
const saveStatus = $("saveStatus");
const footerText = $("footerText");

footerText.textContent = FOOTER_TEXT;

// ── Load settings into form ────────────────────────────────────────────────

async function populate() {
  const s = await loadSettings();

  providerSelect.value = s.provider;
  baseUrlInput.value = s.baseUrl;
  apiKeyInput.value = s.apiKey ?? "";
  modelInput.value = s.model ?? "";
  timeoutInput.value = s.timeout ?? 30000;
  streamingCheckbox.checked = s.streaming ?? true;
  disabledDomainsTextarea.value = (s.disabledDomains ?? []).join("\n");
  exclusionRegexTextarea.value = (s.exclusionRegex ?? []).join("\n");

  updateProviderUI(s.provider);
}

function updateProviderUI(providerId) {
  const provider = PROVIDERS.find((p) => p.id === providerId);

  // Update default base URL placeholder if field is empty or was the previous default
  const prevProvider = PROVIDERS.find((p) => p.defaultBaseUrl === baseUrlInput.value);
  if (!baseUrlInput.value || prevProvider) {
    baseUrlInput.value = provider?.defaultBaseUrl ?? "";
  }

  // Show/hide API key field
  const requiresKey = provider?.requiresKey ?? true;
  apiKeySection.style.display = requiresKey ? "" : "none";
}

// ── Auto-save on any input change ─────────────────────────────────────────

async function persistSettings() {
  const disabledDomains = disabledDomainsTextarea.value
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const exclusionRegex = exclusionRegexTextarea.value
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  await saveSettings({
    provider: providerSelect.value,
    baseUrl: baseUrlInput.value.trim(),
    apiKey: apiKeyInput.value.trim(),
    model: modelInput.value.trim(),
    timeout: parseInt(timeoutInput.value, 10) || 30000,
    streaming: streamingCheckbox.checked,
    disabledDomains,
    exclusionRegex,
  });

  showSaveStatus();
}

let saveStatusTimer = null;
function showSaveStatus() {
  saveStatus.classList.remove("hidden");
  clearTimeout(saveStatusTimer);
  saveStatusTimer = setTimeout(() => saveStatus.classList.add("hidden"), 1500);
}

// ── Load available models from provider ───────────────────────────────────

loadModelsBtn.addEventListener("click", async () => {
  await persistSettings(); // Save first so background uses current settings
  console.log("[Popup] Settings saved, sending LIST_MODELS to background...");

  return true; // Disable model loading for now

  loadModelsBtn.disabled = true;
  loadModelsBtn.textContent = "…";
  modelList.classList.add("hidden");
  console.log("[Popup] Load models clicked");

  try {
    const response = await chrome.runtime.sendMessage({ type: MSG.LIST_MODELS });
    console.log("[Popup] LIST_MODELS response:", response);
    if (response?.ok && Array.isArray(response.models) && response.models.length > 0) {
      modelList.innerHTML = '<option value="">— Select a model —</option>';
      response.models.forEach((m) => {
        const opt = document.createElement("option");
        opt.value = m;
        opt.textContent = m;
        if (m === modelInput.value) opt.selected = true;
        modelList.appendChild(opt);
      });
      modelList.classList.remove("hidden");
    } else {
      console.warn("[Popup] LIST_MODELS failed or empty:", response);
      setTestResult(false, response?.error ?? "No models returned.");
    }
  } catch (err) {
    console.error("[Popup] LIST_MODELS exception:", err);
    setTestResult(false, err.message ?? "Failed to list models.");
  } finally {
    loadModelsBtn.disabled = false;
    loadModelsBtn.textContent = "Load";
  }
});

modelList.addEventListener("change", () => {
  if (modelList.value) {
    modelInput.value = modelList.value;
    persistSettings();
  }
});

// ── Test connection ────────────────────────────────────────────────────────

testBtn.addEventListener("click", async () => {
  testBtn.disabled = true;
  testBtn.textContent = "Testing…";
  setTestResult(null, "");
  console.log("[Popup] Test Connection clicked");

  await persistSettings();
  console.log("[Popup] Settings saved, sending VALIDATE_CONNECTION to background...");

  try {
    const result = await chrome.runtime.sendMessage({ type: MSG.VALIDATE_CONNECTION });
    console.log("[Popup] VALIDATE_CONNECTION response:", result);
    setTestResult(result?.ok, result?.error ?? "Connected successfully.");
  } catch (err) {
    console.error("[Popup] VALIDATE_CONNECTION exception:", err);
    setTestResult(false, err.message ?? "Connection failed.");
  } finally {
    testBtn.disabled = false;
    testBtn.textContent = "Test Connection";
  }
});

function setTestResult(ok, message) {
  testResult.classList.remove("hidden", "text-green-600", "text-red-600", "text-gray-500");
  if (ok === null) return;
  testResult.textContent = ok ? `✓ ${message}` : `✗ ${message}`;
  testResult.classList.add(ok ? "text-green-600" : "text-red-600");
}

// ── Change listeners ───────────────────────────────────────────────────────

providerSelect.addEventListener("change", () => {
  updateProviderUI(providerSelect.value);
  persistSettings();
});

[baseUrlInput, apiKeyInput, modelInput, timeoutInput].forEach((el) =>
  el.addEventListener("change", persistSettings)
);

streamingCheckbox.addEventListener("change", persistSettings);

[disabledDomainsTextarea, exclusionRegexTextarea].forEach((el) =>
  el.addEventListener("change", persistSettings)
);

// ── Init ──────────────────────────────────────────────────────────────────

populate();
