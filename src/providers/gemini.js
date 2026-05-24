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
    if (!config.apiKey) {
      return { ok: false, error: "Gemini requires an API key." };
    }
    try {
      const res = await fetch(this._endpoint(config, "models") + "&pageSize=1", {
        signal: AbortSignal.timeout(config.timeout ?? 10000),
      });
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        let message = `HTTP ${res.status}: ${res.statusText}`;
        try {
          const json = JSON.parse(body);
          if (json?.error?.message) message = json.error.message;
        } catch { /* use raw status */ }
        return { ok: false, error: message };
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  async listModels(config) {
    // Request a large page to avoid pagination in most cases
    const res = await fetch(this._endpoint(config, "models") + "&pageSize=100", {
      signal: AbortSignal.timeout(config.timeout ?? 10000),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => res.statusText);
      throw new Error(`HTTP ${res.status}: ${body}`);
    }
    const data = await res.json();
    // Gemini shape: { models: [{ name: "models/gemini-...", supportedGenerationMethods: [...] }] }
    // Include models that explicitly support generateContent, or where the field is absent (older API versions)
    return (data.models ?? [])
      .filter((m) => {
        const methods = m.supportedGenerationMethods;
        return !Array.isArray(methods) || methods.includes("generateContent");
      })
      .map((m) => m.name?.replace("models/", "") ?? "")
      .filter(Boolean);
  }

  async *generateCompletion(config, prompt) {
    const model = config.model;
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
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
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
            const text = obj.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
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
