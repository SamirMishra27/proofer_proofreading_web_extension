// src/ui/diffRenderer.js
// Word-level diff between original and suggested text.
// Renders an HTML string safe for injection into Shadow DOM (no script tags, no event handlers).

/**
 * Compute a word-level diff and return an HTML string with <span> markers.
 * Added words: <span class="diff-add">word</span>
 * Removed words: <span class="diff-del">word</span>
 * Unchanged words: plain text nodes
 *
 * @param {string} original
 * @param {string} suggested
 * @returns {string} Safe HTML string
 */
export function renderWordDiff(original, suggested) {
  const origWords = tokenize(original);
  const suggWords = tokenize(suggested);
  const lcs = computeLCS(origWords, suggWords);

  const parts = [];
  let i = 0; // pointer into origWords
  let j = 0; // pointer into suggWords
  let k = 0; // pointer into lcs

  while (i < origWords.length || j < suggWords.length) {
    if (k < lcs.length && i < origWords.length && origWords[i] === lcs[k] && j < suggWords.length && suggWords[j] === lcs[k]) {
      // Common word
      parts.push(escapeHtml(origWords[i]));
      i++; j++; k++;
    } else if (j < suggWords.length && (k >= lcs.length || suggWords[j] !== lcs[k])) {
      // Added word
      parts.push(`<span class="diff-add">${escapeHtml(suggWords[j])}</span>`);
      j++;
    } else if (i < origWords.length && (k >= lcs.length || origWords[i] !== lcs[k])) {
      // Removed word
      parts.push(`<span class="diff-del">${escapeHtml(origWords[i])}</span>`);
      i++;
    } else {
      break;
    }
  }

  return parts.join(" ");
}

/**
 * Tokenize a string into words (preserving whitespace structure as tokens).
 * @param {string} text
 * @returns {string[]}
 */
function tokenize(text) {
  // Split on whitespace boundaries; keep punctuation attached to words
  return text.split(/\s+/).filter((w) => w.length > 0);
}

/**
 * Compute the Longest Common Subsequence of two word arrays.
 * @param {string[]} a
 * @param {string[]} b
 * @returns {string[]}
 */
function computeLCS(a, b) {
  const m = a.length;
  const n = b.length;

  // Use a flat 1D array for the DP table to minimise object allocations
  const dp = new Array((m + 1) * (n + 1)).fill(0);

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) {
        dp[i * (n + 1) + j] = dp[(i - 1) * (n + 1) + (j - 1)] + 1;
      } else {
        dp[i * (n + 1) + j] = Math.max(dp[(i - 1) * (n + 1) + j], dp[i * (n + 1) + (j - 1)]);
      }
    }
  }

  // Backtrack to find the actual LCS
  const result = [];
  let i = m, j = n;
  while (i > 0 && j > 0) {
    if (a[i - 1] === b[j - 1]) {
      result.unshift(a[i - 1]);
      i--; j--;
    } else if (dp[(i - 1) * (n + 1) + j] > dp[i * (n + 1) + (j - 1)]) {
      i--;
    } else {
      j--;
    }
  }
  return result;
}

/**
 * Escape a plain text string for safe HTML insertion.
 * @param {string} str
 * @returns {string}
 */
function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
