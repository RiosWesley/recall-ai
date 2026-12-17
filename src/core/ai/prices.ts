// Gemini API list prices: paid tier, Standard, US dollars per 1M tokens.
// Source: https://aistudio.google.com/docs/pricing (ai.google.dev/gemini-api/docs/pricing redirects there),
// checked 2026-12-16. Output prices include thinking tokens. The page gives no time zone for price
// changes; the call's UTC date decides. A model missing here has an unknown cost, never zero.

interface Price {
  /** first day (YYYY-MM-DD) this price applies */
  from: string
  input: number
  output: number
}

export const PRICES: Record<string, Price[]> = {
  'gemini-3.8-flash': [
    { from: '2000-01-01', input: 0.75, output: 3.75 },
    { from: '2027-01-01', input: 1.5, output: 7.5 },
  ],
  'gemini-3.5-flash-lite': [{ from: '2000-01-01', input: 0.3, output: 2.5 }],
  // text input; embeddings produce no output tokens
  'gemini-embedding-2': [{ from: '2000-01-01', input: 0.2, output: 0 }],
  // OpenRouter reports each call's real cost, which is what gets recorded; this is only the fallback
  // for a response without it: the official DeepSeek provider's off-peak price on openrouter.ai,
  // checked 2026-12-17 (other providers charge from about a quarter of it to twice it).
  'openrouter/deepseek/deepseek-v4.1-flash-1214': [{ from: '2000-01-01', input: 0.15, output: 0.6 }],
}

/** The Flex tier (and the Batch API) cost half of Standard for every model listed above, input and output. */
const FLEX_FACTOR = 0.5

/** Dollars for one call made at `at` (ISO), or null when the tokens or the model's price are unknown. */
export function costUsd(model: string, at: string, input: number | null, output: number | null, tier?: 'flex'): number | null {
  // models run on this computer (src/core/ai/local) cost nothing per call
  if (model.startsWith('local/')) return 0
  const price = PRICES[model]?.findLast((p) => p.from <= at.slice(0, 10))
  if (!price || input === null || output === null) return null
  return ((input * price.input + output * price.output) / 1e6) * (tier === 'flex' ? FLEX_FACTOR : 1)
}
