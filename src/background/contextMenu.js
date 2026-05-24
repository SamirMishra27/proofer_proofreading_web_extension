// src/background/contextMenu.js
// Registers and handles the right-click context menu entry.

import { MSG } from "../utils/constants.js";

const MENU_ID = "proofer-proofread";

export function registerContextMenu() {
  chrome.contextMenus.create({
    id: MENU_ID,
    title: "Proofread with PROOFER",
    contexts: ["selection"],
  });

  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId !== MENU_ID) return;
    if (!tab?.id) return;

    chrome.tabs.sendMessage(tab.id, {
      type: MSG.PROOFREAD_TRIGGER,
      // Context menu always fires with the default style; the user can change it in the tooltip.
      styleId: "proofread",
      text: info.selectionText,
    }).catch(() => {
      // Tab may not have the content script yet (e.g. extension was just installed).
    });
  });
}
