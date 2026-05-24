# PROOFER — AI-Powered Privacy-First Proofreading Chrome Extension

## Product Overview

Build a modern browser extension called **PROOFER** that helps users proofread, refine, and improve written text directly inside web applications without requiring copy-pasting into external AI tools.

The extension integrates with locally hosted or self-hosted LLM providers such as LM Studio, Ollama, and Gemini-compatible APIs, allowing users to retain full control over their data and privacy.

The primary AI model used initially will be Gemma 4, but the architecture must remain provider-agnostic and extensible for future model support.

---

# Core Goal

Enable users to quickly proofread or rewrite text while typing inside web applications such as:

- Gmail
- Discord
- Slack
- LinkedIn
- Twitter/X
- Reddit
- Notion
- Chat applications
- Rich text editors
- Standard HTML forms

The workflow must feel lightweight, fast, native, and non-intrusive.

---

# Product Positioning

PROOFER is not just another AI writing assistant.

Its primary differentiator is:

- Privacy-first architecture
- Bring-your-own-LLM support
- Local AI compatibility
- No forced cloud processing
- User-owned data flow

All processing should occur through the user-configured provider endpoint.

No external backend or SaaS infrastructure should be required.

---

# Features

## AI Text Editing Modes

Users can select from multiple editing styles:

1. Proofread (Default)
2. Rephrase
3. Professional
4. Shorten

Future architecture must allow easy addition of new styles.

---

## Bring Your Own LLM

The extension must support:

- LM Studio
- Ollama
- Gemini API
- OpenAI-compatible APIs

The provider system must be modular and extensible.

Users can configure:

- Base API URL
- API Key (optional where applicable)
- Selected model
- Timeout settings
- Streaming preferences

---

## Supported Text Inputs

The extension must support:

- textarea
- input[type="text"]
- contenteditable editors
- Rich text editors

Compatibility should include major modern editors/frameworks:

- ProseMirror
- Slate
- Quill
- Draft.js
- Lexical

The extension should work correctly on websites such as Gmail, Discord, Slack, Notion, LinkedIn, and Twitter/X.

---

# User Experience Flow

## Initial State

If the extension is installed but not configured:

- The extension remains completely inactive
- No DOM mutations occur
- No UI is injected
- No observers run unnecessarily

---

## Extension Popup

When the user clicks the extension icon:

Display a clean popup UI containing:

- Product logo
- Extension name
- API provider selector
- API URL input
- API key input
- Model selector
- Disabled websites/domains list
- Regex-based exclusion rules
- Theme settings (optional future enhancement)

At the bottom display:

"Made with Love"

This text should be configurable via constants.

---

## Proofreading Workflow

1. User types text inside a supported editable element
2. Extension detects active editable region
3. User selects text
4. User activates proofreading through:
   - Right-click context menu
   - Floating proofread action button
   - Keyboard shortcut
5. User selects desired editing style
6. Extension sends ONLY the selected text to the configured provider
7. AI response is streamed or returned
8. Extension displays:
   - Suggested replacement
   - Diff preview (added/removed changes)
9. User can:
   - Accept changes
   - Reject changes
10. Original text is replaced safely without affecting surrounding content

---

# UX Requirements

The extension must feel:

- Fast
- Native
- Lightweight
- Non-disruptive
- Minimal

Avoid intrusive popups or large overlays.

---

# Privacy Requirements

- No external telemetry
- No analytics
- No hidden API calls
- No cloud storage
- No remote processing unless explicitly configured by the user

All user data must remain local-first.

---

# Technical Requirements

## Browser Support

Primary targets:

- Google Chrome
- Microsoft Edge

If feasible, also support:

- Brave
- Opera
- Firefox (future compatibility)

---

## Manifest Version

Use:

- Chrome Manifest V3
- Latest stable browser APIs where appropriate

---

# Architecture Requirements

Structure the extension using a modular architecture.

Suggested folder structure:

/src
    /background
    /content
    /popup
    /providers
    /services
    /ui
    /utils
    /styles
    /assets

Responsibilities:

- background:
    Handles context menus, messaging, permissions, provider lifecycle

- content:
    DOM interaction, editor adapters, selection handling, tooltip rendering

- popup:
    Extension settings UI

- providers:
    LM Studio, Ollama, Gemini implementations

- services:
    Prompt orchestration and proofreading pipeline

- ui:
    Shared UI components

- utils:
    Generic helper functions

Modules must remain decoupled and reusable.

---

# Provider Architecture

Create a provider abstraction layer.

Each provider implementation must expose:

- validateConnection()
- listModels()
- generateCompletion()
- supportsStreaming()
- supportsSystemPrompt()

The rest of the extension must never directly depend on provider-specific logic.

---

# DOM Safety Requirements

The extension must avoid aggressive DOM mutation.

Do NOT:

- Replace parent nodes unnecessarily
- Override native event listeners globally
- Hijack browser shortcuts
- Inject large UI containers into the page
- Continuously rescan the entire DOM

Use lightweight scoped observers and cleanup listeners correctly.

---

# Performance Requirements

The extension must remain lightweight.

Requirements:

- Avoid excessive MutationObserver usage
- Debounce typing detection
- Avoid scanning entire DOM repeatedly
- Minimize memory allocations
- Cleanup listeners correctly
- Avoid blocking the main thread
- Keep content scripts efficient

---

# Security Requirements

- Never execute arbitrary HTML from model responses
- Sanitize all rendered content
- Follow Manifest V3 CSP requirements
- Avoid eval or dynamic script injection
- Store configuration securely using chrome.storage.local
- Never send data anywhere except the configured provider endpoint

---

# Text Replacement Logic

Avoid clipboard-based replacement logic.

Instead:

- Capture original DOM selection
- Preserve selection ranges
- Replace text using editor-aware DOM APIs
- Maintain caret position where possible

This avoids:

- Clipboard corruption
- Permission issues
- Race conditions

---

# Streaming Support

The architecture must support streaming responses from providers.

Even if not fully utilized initially, the internal pipeline should support:

- Token streaming
- Request cancellation
- Partial UI updates
- Async chunk handling

---

# Suggestion UI

The suggestion UI should:

- Show original text
- Show modified text
- Display inline diff preview
- Allow:
    - Accept
    - Reject
    - Retry

The UI should remain compact and visually modern.

---

# Theme & Design

Use a modern clean aesthetic.

Primary colors:

- Soft white/off-white
- Soft purple accents

Prefer:

- Tailwind CSS

Fallback:

- Vanilla CSS

The UI should feel modern, lightweight, and developer-oriented.

---

# Assets

Use provided assets:

- logo.png

If additional asset generation or resizing is required, temporary scripts may be written inside:

/scripts

---

# AI Prompt Design

## Base Prompt

System:
You are a deterministic proofreading and rewriting engine.

Your task is to transform user text according to the requested editing style while preserving meaning and intent.

STRICT RULES:
- Output ONLY the transformed text
- Do NOT explain edits
- Do NOT add introductions or commentary
- Do NOT wrap output in quotes
- Do NOT use markdown
- Preserve names, URLs, emojis, formatting, and line breaks unless correction is necessary
- Preserve the original language unless explicitly instructed otherwise
- If the input is already optimal for the requested style, return it unchanged

Editing Style:
[STYLE_INSTRUCTION]

User Input:
[USER_TEXT]

---

# Editing Styles

## 1. Proofread (Default)

Fix all typos, grammar mistakes, punctuation errors, and mechanical writing issues.

Do NOT:
- change wording unnecessarily
- alter tone
- restructure sentences aggressively
- increase or reduce text length unnecessarily

Preserve the original writing style exactly.

---

## 2. Rephrase

Improve:

- clarity
- readability
- sentence flow

Keep:

- original meaning
- original tone level

Do not over-formalize casual writing.

---

## 3. Professional

Rewrite the text to sound:

- professional
- formal
- workplace-appropriate
- polished

Replace:

- slang
- abbreviations
- casual internet phrasing

Maintain clarity and readability.

---

## 4. Shorten

Condense the message aggressively.

Remove:

- redundancy
- filler
- unnecessary wording

Deliver the shortest clear version possible.

---

# Failure Handling Requirements

Handle all major error conditions gracefully:

- Provider offline
- Request timeout
- Empty model response
- Invalid API key
- Rate limiting
- Unsupported editor
- Lost selection state
- Navigation during generation
- Streaming interruption

Display lightweight non-intrusive feedback.

---

# Testing Requirements

Use best-practice testing where practical.

Suggested testing coverage:

- Provider API integration tests
- Content script interaction tests
- Editor compatibility tests
- DOM mutation safety tests
- Popup UI tests
- Manual browser workflow validation

If some browser-extension-specific behavior is difficult to automate reliably, provide clear manual testing procedures.

---

# Technology Stack

Use:

- JavaScript
- HTML
- Tailwind CSS preferred
- Manifest V3 APIs

Keep dependencies minimal unless strongly justified.

---

# Final Planning Requirements

Before implementation begins:

- Draft a final implementation plan
- Identify architectural risks
- Identify vague requirements
- Suggest improvements where necessary
- Ask clarifying questions ONLY if absolutely necessary

The final implementation plan should prioritize:

- reliability
- modularity
- maintainability
- browser compatibility
- performance
- security
- clean UX
