// src/providers/gemini.js
// Google Gemini API (REST, streamGenerateContent for streaming).

import { BaseProvider } from "./base.js";

export class GeminiProvider extends BaseProvider {
  get name() {
    return "Gemini API";
  }

  _endpoint(config, path) {
    return `${config.baseUrl}/${path}?key=${encodeURIComponent(config.apiKey ?? "")}`;
  }

  async validateConnection(config) {
    console.log("[Gemini] validateConnection — baseUrl:", config.baseUrl, "| hasApiKey:", !!config.apiKey);
    if (!config.apiKey) {
      console.warn("[Gemini] validateConnection — no API key provided");
      return { ok: false, error: "Gemini requires an API key." };
    }
    const url = this._endpoint(config, "models") + "&pageSize=1";
    console.log("[Gemini] validateConnection — fetching URL (key redacted):", url.replace(/key=[^&]+/, "key=REDACTED"));
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(config.timeout ?? 10000),
      });
      console.log("[Gemini] validateConnection — HTTP status:", res.status, res.statusText);
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        console.warn("[Gemini] validateConnection — error body:", body);
        let message = `HTTP ${res.status}: ${res.statusText}`;
        try {
          const json = JSON.parse(body);
          if (json?.error?.message) message = json.error.message;
        } catch { /* use raw status */ }
        return { ok: false, error: message };
      }
      console.log("[Gemini] validateConnection — success");
      return { ok: true };
    } catch (err) {
      console.error("[Gemini] validateConnection — fetch error:", err);
      return { ok: false, error: err.message };
    }
  }

  async listModels(config) {
    console.log("[Gemini] listModels — baseUrl:", config.baseUrl, "| hasApiKey:", !!config.apiKey);
    const url = this._endpoint(config, "models") + "&pageSize=100";
    console.log("[Gemini] listModels — fetching URL (key redacted):", url.replace(/key=[^&]+/, "key=REDACTED"));
    // Request a large page to avoid pagination in most cases
    const res = await fetch(url, {
      signal: AbortSignal.timeout(config.timeout ?? 10000),
    });
    console.log("[Gemini] listModels — HTTP status:", res.status, res.statusText);
    if (!res.ok) {
      const body = await res.text().catch(() => res.statusText);
      console.warn("[Gemini] listModels — error body:", body);
      throw new Error(`HTTP ${res.status}: ${body}`);
    }
    const data = await res.json();
    console.log("[Gemini] listModels — raw model count:", data.models?.length ?? 0);
    // Gemini shape: { models: [{ name: "models/gemini-...", supportedGenerationMethods: [...] }] }
    // Filter DISABLED — return all models so none are hidden in the picker.
    // To re-enable, uncomment the .filter() block below and remove the raw map.
    const models = (data.models ?? [])
      .filter((m) => {
        const methods = m.supportedGenerationMethods;
        return !Array.isArray(methods) || methods.includes("generateContent");
      })
      .map((m) => m.name?.replace("models/", "") ?? "")
      .filter(Boolean);
    console.log("[Gemini] listModels — returning:", models);
    return models;
  }

  async *generateCompletion(config, prompt) {
    const model = config.model || 'gemma-4-26b-a4b-it';
    if (!model) throw new Error("No model selected. Use \"Load\" in settings to pick a Gemini model.");
    const streaming = config.streaming ?? true;

    const body = {
      systemInstruction: { parts: [{ text: prompt.system }] },
      contents: [{ role: "user", parts: [{ text: prompt.user }] }],
      generationConfig: { temperature: 0.2 },
    };

    if (streaming) {
      const res = await fetch(
        this._endpoint(config, `models/${model}:streamGenerateContent`),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(config.timeout ?? 120000),
        }
      );

      if (!res.ok) {
        const text = await res.text().catch(() => res.statusText);
        throw new Error(`Gemini error ${res.status}: ${text}`);
      }

      yield* this._readStreamingJSON(res);
    } else {
      const res = await fetch(
        this._endpoint(config, `models/${model}:generateContent`),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(config.timeout ?? 120000),
        }
      );
      if (!res.ok) {
        const text = await res.text().catch(() => res.statusText);
        throw new Error(`Gemini error ${res.status}: ${text}`);
      }
      const data = await res.json();
      // Filter out thought/CoT parts (thinking models tag them with thought: true)
      const parts = data.candidates?.[0]?.content?.parts ?? [];
      const text = parts
        .filter((p) => !p.thought)
        .map((p) => p.text ?? "")
        .join("");
      yield text;
    }
  }

  /**
   * Gemini streaming returns a JSON array streamed incrementally.
   * Each chunk is a JSON object that can be parsed independently.
   * @param {Response} res
   */
  async *_readStreamingJSON(res) {
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        // Gemini streams complete JSON objects separated by commas within an array.
        // We extract complete {...} blocks.
        let startIdx;
        while ((startIdx = buffer.indexOf("{")) !== -1) {
          let depth = 0;
          let i = startIdx;
          let found = false;

          for (; i < buffer.length; i++) {
            if (buffer[i] === "{") depth++;
            else if (buffer[i] === "}") {
              depth--;
              if (depth === 0) { found = true; break; }
            }
          }

          if (!found) break; // Incomplete object — wait for more data

          const jsonStr = buffer.slice(startIdx, i + 1);
          buffer = buffer.slice(i + 1);

          try {
            const obj = JSON.parse(jsonStr);
            // Filter out thought/CoT parts (thinking models tag them with thought: true)
            const parts = obj.candidates?.[0]?.content?.parts ?? [];
            const text = parts
              .filter((p) => !p.thought)
              .map((p) => p.text ?? "")
              .join("");
            if (text) yield text;
          } catch {
            // Unparseable fragment — skip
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
