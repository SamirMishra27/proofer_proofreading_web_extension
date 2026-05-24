# PROOFER — Implementation Plan

## Phase 0: Clarifications & Risks

### Architectural Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Rich text editor variance (Gmail, Notion, Slack, etc.) | High — different DOM structures for each | Abstract editor adapters behind a common interface; detect editor type per element |
| Selection loss on async AI response | High — user may click elsewhere | Capture and store selection range before API call; restore on apply |
| CSP restrictions on target pages | Medium — may block inline styles or scripts | Use Shadow DOM for all injected UI; never inject `<script>` tags |
| Streaming support complexity | Medium — varies per provider | Gate streaming behind a `supportsStreaming()` check; fall back to one-shot |
| Manifest V3 service worker lifecycle | Medium — SW can be killed mid-request | Keep background lightweight; move heavy state to `chrome.storage.session` |
| Tailwind CSS in content scripts | Medium — Tailwind CDN violates CSP | Bundle Tailwind at build time via PostCSS/CLI; inject scoped stylesheet |

### Vague Requirements (resolved here)

1. **Floating button trigger** — will appear as a small pill button anchored near the selected text, visible only when text is selected in a supported field. Dismissed on click-outside or ESC.
2. **Diff preview** — character-level inline diff (green = added, red strikethrough = removed) rendered inside the suggestion tooltip.
3. **Keyboard shortcut** — default `Ctrl+Shift+P` (configurable). Fires proofreading with the last-used style.
4. **Streaming** — real-time token streaming supported where the provider supports it; falls back gracefully.
5. **Context menu** — single "Proofread with PROOFER" entry which opens a style-picker tooltip.

---

## Phase 1: Project Scaffold

### Folder Structure

```
proofreader_web_extension/
├── manifest.json
├── package.json
├── tailwind.config.js
├── postcss.config.js
├── scripts/
│   └── resize-icons.js          # One-time icon generation script
├── assets/
│   └── logo.png
├── icons/                        # Generated at build time from logo.png
│   ├── icon16.png
│   ├── icon32.png
│   ├── icon48.png
│   └── icon128.png
├── src/
│   ├── background/
│   │   ├── index.js              # Service worker entry
│   │   ├── contextMenu.js        # Context menu registration & handler
│   │   └── messageRouter.js      # Routes messages between content ↔ background
│   ├── content/
│   │   ├── index.js              # Content script entry; orchestrates all content modules
│   │   ├── selectionTracker.js   # Watches text selection, stores range
│   │   ├── editorAdapters/
│   │   │   ├── base.js           # Abstract adapter interface
│   │   │   ├── textarea.js       # Native textarea / input[type=text]
│   │   │   ├── contentEditable.js# Generic contenteditable
│   │   │   ├── prosemirror.js    # ProseMirror detection + replacement
│   │   │   ├── quill.js          # Quill detection + replacement
│   │   │   └── index.js          # Adapter factory: detects editor type
│   │   └── floatingButton.js     # Renders floating pill button on selection
│   ├── popup/
│   │   ├── index.html
│   │   ├── index.js
│   │   └── index.css             # Tailwind output
│   ├── providers/
│   │   ├── base.js               # IProvider interface (JSDoc contract)
│   │   ├── lmstudio.js           # LM Studio implementation
│   │   ├── ollama.js             # Ollama implementation
│   │   ├── gemini.js             # Gemini API implementation
│   │   └── index.js              # Provider factory / registry
│   ├── services/
│   │   ├── proofreadingService.js # Orchestrates prompt → provider → result
│   │   └── promptBuilder.js       # Builds system + user prompt from style + text
│   ├── ui/
│   │   ├── suggestionTooltip.js  # Shadow DOM tooltip: diff preview + accept/reject
│   │   ├── diffRenderer.js       # Character-level diff computation & rendering
│   │   └── stylePicker.js        # Style selector (Proofread/Rephrase/Professional/Shorten)
│   └── utils/
│       ├── debounce.js
│       ├── sanitize.js           # Strips arbitrary HTML from model output
│       ├── storage.js            # Typed wrappers around chrome.storage.local
│       └── constants.js          # APP_NAME, FOOTER_TEXT, DEFAULT_SHORTCUT, STYLES list
└── styles/
    ├── content.css               # Tailwind directives for content script UI
    └── popup.css                 # Tailwind directives for popup
```

### Build System

- **No bundler required for MVP** — Manifest V3 supports ES modules natively in service workers and content scripts via `"type": "module"`.  
- **Tailwind** — compile `styles/*.css` → `dist/*.css` via Tailwind CLI. Add a `build` npm script.
- **Icon generation** — one-time Node script using the `sharp` package to resize `assets/logo.png` to the four required icon sizes.

---

## Phase 2: Manifest & Background

### manifest.json

```json
{
  "manifest_version": 3,
  "name": "PROOFER",
  "version": "1.0.0",
  "description": "Privacy-first AI proofreading — bring your own LLM.",
  "permissions": ["storage", "contextMenus", "activeTab", "scripting"],
  "host_permissions": ["<all_urls>"],
  "background": { "service_worker": "src/background/index.js", "type": "module" },
  "content_scripts": [{ "matches": ["<all_urls>"], "js": ["src/content/index.js"] }],
  "action": { "default_popup": "src/popup/index.html", "default_icon": "icons/icon48.png" },
  "icons": { "16": "icons/icon16.png", "48": "icons/icon48.png", "128": "icons/icon128.png" },
  "web_accessible_resources": [{ "resources": ["styles/content.css"], "matches": ["<all_urls>"] }]
}
```

### Background responsibilities

- Register context menu on install: `"Proofread with PROOFER"` (visible only when text is selected).
- On context menu click → send `PROOFREAD_TRIGGER` message to active tab content script.
- Route `PROVIDER_REQUEST` messages from content scripts to the provider layer and stream back `PROVIDER_CHUNK` / `PROVIDER_DONE` / `PROVIDER_ERROR` responses.
- The background acts as the **only** origin that makes outbound fetch calls — this keeps CSP issues away from content scripts.

---

## Phase 3: Provider Layer

### IProvider interface (JSDoc contract in `base.js`)

```js
/**
 * @typedef {Object} IProvider
 * @property {(config: ProviderConfig) => Promise<boolean>} validateConnection
 * @property {(config: ProviderConfig) => Promise<string[]>} listModels
 * @property {(config: ProviderConfig, prompt: PromptPayload) => AsyncGenerator<string>} generateCompletion
 * @property {() => boolean} supportsStreaming
 * @property {() => boolean} supportsSystemPrompt
 */
```

### Providers

| Provider | Base URL default | Auth | Notes |
|---|---|---|---|
| LM Studio | `http://localhost:1234/v1` | None | OpenAI-compatible endpoint |
| Ollama | `http://localhost:11434/api` | None | `/generate` with `stream: true` |
| Gemini | `https://generativelanguage.googleapis.com/v1beta` | API key | `generateContent` / `streamGenerateContent` |
| OpenAI-compatible | User-supplied | API key | Generic OpenAI adapter, covers most hosted models |

---

## Phase 4: Content Script & Editor Adapters

### Selection Tracker

- Listen for `selectionchange` document event (debounced 150 ms).
- Check if `document.activeElement` is a supported editable.
- Store `{ element, adapter, selectionRange, selectedText }` in module-level state.
- Clean up on `focusout`.

### Editor Adapter Interface

```js
class BaseAdapter {
  canHandle(element) {}   // → boolean
  getSelectedText() {}    // → string
  replaceSelection(newText) {} // → void; safe in-place replace
  getFullText() {}        // → string (for context, if needed)
}
```

### Floating Button

- Appended to `document.body` as a Shadow DOM host.
- Positioned via `getBoundingClientRect()` of selection.
- Shows only when `selectedText.length > 0`.
- Contains style-picker dropdown + "Proofread" button.
- Hidden on `mousedown` outside itself or on `scroll`.

---

## Phase 5: Services

### promptBuilder.js

Constructs the final prompt from:
- The editing style constant (system instruction)
- The selected user text

Returns `{ system: string, user: string }`.

### proofreadingService.js

1. Receives `{ text, style, providerConfig }`.
2. Calls `promptBuilder` to get prompt payload.
3. Sends `PROVIDER_REQUEST` message to background.
4. Background calls provider's `generateCompletion()`.
5. Streams `PROVIDER_CHUNK` messages back to content script.
6. Content script feeds chunks to `suggestionTooltip.js` for live preview.
7. On `PROVIDER_DONE`, finalises the suggestion.

---

## Phase 6: Suggestion UI

### suggestionTooltip.js

- Rendered inside a **Shadow DOM** container to avoid page style conflicts.
- Structure:
  ```
  ┌──────────────────────────────────────┐
  │ Original:  [strikethrough red text]  │
  │ Suggested: [green text]              │
  ├──────────────────────────────────────┤
  │   [✓ Accept]  [✗ Reject]  [↺ Retry] │
  └──────────────────────────────────────┘
  ```
- Positioned near the original selection using stored `getBoundingClientRect`.
- During streaming: shows partial suggestion live.
- On Accept: calls `adapter.replaceSelection(suggestion)`.
- On Reject: dismisses tooltip, restores focus.
- On Retry: re-triggers the proofreading pipeline with same inputs.

### diffRenderer.js

- Uses a simple LCS-based character diff algorithm (no external dependency).
- Outputs HTML safe spans: `<span class="diff-add">` / `<span class="diff-del">`.
- Rendered inside Shadow DOM — no risk of polluting page styles.

---

## Phase 7: Popup Settings UI

### Settings stored in `chrome.storage.local`

```json
{
  "provider": "lmstudio",
  "baseUrl": "http://localhost:1234/v1",
  "apiKey": "",
  "model": "gemma-4",
  "timeout": 30000,
  "streaming": true,
  "disabledDomains": [],
  "exclusionRegex": []
}
```

### Popup UI sections

1. **Header** — logo + "PROOFER" title
2. **Provider** — dropdown (LM Studio / Ollama / Gemini / OpenAI-compatible)
3. **Connection** — Base URL, API Key, Model (with "Test Connection" button)
4. **Exclusions** — disabled domains list + regex input
5. **Footer** — "Made with Love" (configurable via `FOOTER_TEXT` constant)

---

## Phase 8: Security Checklist

- [ ] All model output passes through `sanitize.js` (strips HTML tags) before rendering.
- [ ] Shadow DOM used for all injected UI — no inline `style=` on page elements.
- [ ] No `eval()`, `new Function()`, or dynamic script injection anywhere.
- [ ] `chrome.storage.local` used — data never leaves the browser unless user-configured.
- [ ] Background service worker is the sole origin of outbound fetch — limits XSS surface.
- [ ] Manifest V3 CSP: no `unsafe-eval`, no `unsafe-inline` in extension pages.
- [ ] API keys never logged to console.

---

## Implementation Order

```
1. Project scaffold + package.json + Tailwind setup
2. Icon generation script (scripts/resize-icons.js)
3. manifest.json
4. utils/constants.js, utils/storage.js, utils/debounce.js, utils/sanitize.js
5. providers/base.js → lmstudio.js → ollama.js → gemini.js → index.js
6. services/promptBuilder.js → services/proofreadingService.js
7. background/index.js → contextMenu.js → messageRouter.js
8. content/editorAdapters/* → content/selectionTracker.js → content/floatingButton.js → content/index.js
9. ui/diffRenderer.js → ui/suggestionTooltip.js → ui/stylePicker.js
10. popup/index.html + index.js
11. styles/content.css + styles/popup.css (Tailwind compile)
12. Manual testing in Chrome DevTools unpacked extension
```

---

## Final Decisions (confirmed with user)

| Question | Decision |
|---|---|
| Build tooling | Plain JS + Tailwind CLI (no bundler) |
| OpenAI-compatible adapter | Yes — include from day 1 alongside LM Studio, Ollama, Gemini |
| Keyboard shortcut | `Ctrl+Shift+Space` — configurable at code level (constants) AND registered as a Chrome `commands` entry in manifest for browser-level rebinding |
| Diff granularity | Word-level |
| Retry behaviour | Opens the style picker so user can change style before retrying |
| Context menu | Always triggers with default style (Proofread) — one click, fast |
