// src/providers/ollama.js
// Ollama uses a different REST API shape (/api/chat with streaming JSON lines).

import { BaseProvider } from "./base.js";

export class OllamaProvider extends BaseProvider {
  get name() {
    return "Ollama";
  }

  async validateConnection(config) {
    try {
      const res = await fetch(`${config.baseUrl}/tags`, {
        signal: AbortSignal.timeout(config.timeout ?? 10000),
      });
      if (!res.ok) return { ok: false, error: `HTTP ${res.status}: ${res.statusText}` };
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  async listModels(config) {
    const res = await fetch(`${config.baseUrl}/tags`, {
      signal: AbortSignal.timeout(config.timeout ?? 10000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    // Ollama shape: { models: [{ name: string }] }
    return (data.models ?? []).map((m) => m.name).filter(Boolean);
  }

  async *generateCompletion(config, prompt) {
    const body = {
      model: config.model || 'google/gemma-4-e2b',
      messages: [
        { role: "system", content: prompt.system },
        { role: "user", content: prompt.user },
      ],
      stream: config.streaming ?? true,
      options: { temperature: 0.2 },
    };

    const res = await fetch(`${config.baseUrl}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(config.timeout ?? 120000),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => res.statusText);
      throw new Error(`Ollama error ${res.status}: ${text}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const json = JSON.parse(line);
            const delta = json.message?.content;
            if (delta) yield delta;
            if (json.done) return;
          } catch {
            // Malformed line — skip
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  }

  supportsStreaming() {
    return true;
  }
}
