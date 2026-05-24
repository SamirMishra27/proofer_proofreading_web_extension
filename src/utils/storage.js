// src/utils/storage.js
// Typed wrappers around chrome.storage.local

import { DEFAULT_SETTINGS } from "./constants.js";

/**
 * Load all extension settings, merging with defaults for any missing keys.
 * @returns {Promise<typeof DEFAULT_SETTINGS>}
 */
export async function loadSettings() {
  const stored = await chrome.storage.local.get(null);
  return { ...DEFAULT_SETTINGS, ...stored };
}

/**
 * Persist a partial settings update.
 * @param {Partial<typeof DEFAULT_SETTINGS>} patch
 */
export async function saveSettings(patch) {
  await chrome.storage.local.set(patch);
}

/**
 * Returns true if the extension is configured (at minimum a provider + model).
 */
export async function isConfigured() {
  const s = await loadSettings();
  return Boolean(s.provider && s.model);
}

/**
 * Returns true if the extension is disabled for the given hostname.
 * @param {string} hostname
 */
export async function isDisabledForHost(hostname) {
  const s = await loadSettings();

  if (s.disabledDomains.includes(hostname)) return true;

  for (const pattern of s.exclusionRegex) {
    try {
      if (new RegExp(pattern).test(hostname)) return true;
    } catch {
      // Ignore invalid regex patterns stored by the user
    }
  }

  return false;
}
