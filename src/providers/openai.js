// src/providers/openai.js
// Generic OpenAI-compatible provider.
// Used by: LM Studio, OpenAI, OpenRouter, Together AI, Groq, etc.

import { BaseProvider } from "./base.js";

export class OpenAIProvider extends BaseProvider {
  get name() {
    return "OpenAI-compatible";
  }

  /**
   * @param {import("./base.js").ProviderConfig} config
   * @returns {Record<string, string>}
   */
  _headers(config) {
    const headers = { "Content-Type": "application/json" };
    if (config.apiKey) {
      headers["Authorization"] = `Bearer ${config.apiKey}`;
    }
    return headers;
  }

  async validateConnection(config) {
    try {
      const res = await fetch(`${config.baseUrl}/models`, {
        headers: this._headers(config),
        signal: AbortSignal.timeout(config.timeout ?? 10000),
      });
      if (!res.ok) {
        return { ok: false, error: `HTTP ${res.status}: ${res.statusText}` };
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  async listModels(config) {
    const res = await fetch(`${config.baseUrl}/models`, {
      headers: this._headers(config),
      signal: AbortSignal.timeout(config.timeout ?? 10000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    // OpenAI shape: { data: [{ id: string }] }
    return (data.data ?? []).map((m) => m.id).filter(Boolean);
  }

  async *generateCompletion(config, prompt) {
    const streaming = config.streaming && this.supportsStreaming();

    const body = {
      model: config.model || 'google/gemma-4-e2b',
      messages: [
        { role: "system", content: prompt.system },
        { role: "user", content: prompt.user },
      ],
      stream: streaming,
      temperature: 0.2,
    };

    const res = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: this._headers(config),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(config.timeout ?? 120000),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => res.statusText);
      throw new Error(`Provider error ${res.status}: ${text}`);
    }

    if (streaming) {
      yield* this._readSSEStream(res);
    } else {
      const data = await res.json();
      const content = data.choices?.[0]?.message?.content ?? "";
      yield content;
    }
  }

  /**
   * Read a Server-Sent Events (SSE) stream and yield text delta chunks.
   * @param {Response} res
   */
  async *_readSSEStream(res) {
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? ""; // keep incomplete last line

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const payload = line.slice(6).trim();
          if (payload === "[DONE]") return;

          try {
            const json = JSON.parse(payload);
            const delta = json.choices?.[0]?.delta?.content;
            if (delta) yield delta;
          } catch {
            // Malformed SSE line — skip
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
