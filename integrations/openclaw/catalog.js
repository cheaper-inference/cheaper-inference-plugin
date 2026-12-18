export const connection = {
  api: "openai-completions",
  baseUrl: "https://api.cheaperinference.com/v1",
};

const chatPath = "/v1/chat/completions";

function rate(value) {
  if (typeof value === "string" && /^\d+(?:\.\d+)?$/.test(value)) value = Number(value);
  return Number.isFinite(value) && value >= 0 ? value : undefined;
}

function readRates(pricing) {
  const rates = {
    input: rate(pricing.input_per_million),
    output: rate(pricing.output_per_million),
    cacheRead: rate(pricing.cache_read_input_per_million),
    cacheWrite: rate(pricing.cache_write_input_per_million),
  };
  return Object.values(rates).includes(undefined) ? undefined : rates;
}

function readCost(pricing) {
  if (pricing?.currency !== "USD") return;
  const base = readRates(pricing);
  if (!base) return;
  const tier = pricing.above_threshold;
  if (tier?.applies_when !== "prompt_tokens_above_threshold") return base;
  const threshold = tier.input_token_price_threshold;
  const premium = readRates(tier);
  if (!premium || !Number.isSafeInteger(threshold) || threshold < 1) return;
  // OpenClaw excludes the upper bound. CI charges the premium strictly above the threshold.
  return {
    ...base,
    tieredPricing: [
      { ...base, range: [0, threshold + 1] },
      { ...premium, range: [threshold + 1] },
    ],
  };
}

function limit(value, fallback) {
  return Number.isSafeInteger(value) && value > 0 ? value : fallback;
}

export function projectRows(rows) {
  const models = new Map();
  for (const row of rows) {
    if (row?.type !== "text" || row.capabilities?.streaming !== true ||
        !Array.isArray(row.supported_endpoints) || !row.supported_endpoints.includes(chatPath) ||
        row.data_protection?.regional_available === false || row.disabled === true ||
        row.archived === true || row.deprecated === true ||
        (row.available_until != null && !(Date.parse(row.available_until) > Date.now()))) continue;

    const id = row.id;
    if (typeof id !== "string" || !id || /[\s\x00-\x1f\x7f]/u.test(id) || models.has(id)) continue;
    const scopes = row.pricing?.scopes;
    if (scopes?.length && !scopes.some(({ scope }) =>
      scope?.protocol === "chat_completions" && scope.serviceTier !== "batch")) continue;
    const cost = readCost(row.pricing);
    if (!cost) continue;
    const contextWindow = limit(row.context_length, 8192);
    const parameters = row.supported_parameters?.[chatPath];
    const has = (key) => Array.isArray(parameters) && parameters.includes(key);
    const features = Array.isArray(row.features) ? row.features : [];
    models.set(id, {
      id,
      name: id,
      reasoning: row.capabilities.reasoning === true,
      input: row.capabilities.vision === true ? ["text", "image"] : ["text"],
      contextWindow,
      maxTokens: Math.min(contextWindow, limit(row.max_output_tokens, 2048)),
      cost,
      compat: {
        supportsTools: has("tools") || features.includes("tool-use"),
        supportsReasoningEffort: has("reasoning_effort"),
        supportsDeveloperRole: false,
        supportsStore: false,
        maxTokensField: has("max_completion_tokens") ? "max_completion_tokens" : "max_tokens",
      },
    });
  }
  return Array.from(models.values());
}

// Let OpenClaw resolve credentials, enforce network policy, and cache per account.
// A custom base URL must never forward its credentials to the CI discovery endpoint.
export const liveModelDiscovery = {
  endpointUrl: {
    url: connection.baseUrl + "/models?type=text&streaming=true",
    requireBaseUrl: connection.baseUrl,
  },
  projectRows,
};
