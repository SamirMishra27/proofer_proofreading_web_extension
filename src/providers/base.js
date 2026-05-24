// src/providers/base.js
// IProvider interface definition via JSDoc.
// All provider implementations must conform to this contract.

/**
 * @typedef {Object} ProviderConfig
 * @property {string} baseUrl       - API base URL (e.g. "http://localhost:1234/v1")
 * @property {string} [apiKey]      - Optional API key
 * @property {string} model         - Model identifier string
 * @property {number} [timeout]     - Request timeout in milliseconds
 * @property {boolean} [streaming]  - Whether to request streaming responses
 */

/**
 * @typedef {Object} PromptPayload
 * @property {string} system  - System instruction text
 * @property {string} user    - User text to transform
 */

/**
 * @typedef {Object} ValidationResult
 * @property {boolean} ok
 * @property {string} [error]
 */

/**
 * Base class that all provider implementations extend.
 * Concrete providers must override all methods.
 */
export class BaseProvider {
  /** @returns {string} Human-readable provider name */
  get name() {
    throw new Error("Provider must implement get name()");
  }

  /**
   * Test that the configured endpoint is reachable and the key (if any) is valid.
   * @param {ProviderConfig} config
   * @returns {Promise<ValidationResult>}
   */
  async validateConnection(config) {
    throw new Error("Provider must implement validateConnection()");
  }

  /**
   * Retrieve available model identifiers from the provider.
   * @param {ProviderConfig} config
   * @returns {Promise<string[]>}
   */
  async listModels(config) {
    throw new Error("Provider must implement listModels()");
  }

  /**
   * Stream or return the completion for a prompt.
   * Must be an async generator that yields string chunks.
   * @param {ProviderConfig} config
   * @param {PromptPayload} prompt
   * @returns {AsyncGenerator<string>}
   */
  async *generateCompletion(config, prompt) {
    throw new Error("Provider must implement generateCompletion()");
  }

  /** @returns {boolean} */
  supportsStreaming() {
    return false;
  }

  /** @returns {boolean} */
  supportsSystemPrompt() {
    return true;
  }
}
