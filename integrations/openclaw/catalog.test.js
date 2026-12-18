import assert from "node:assert/strict";
import { test } from "node:test";
import { connection, liveModelDiscovery, projectRows } from "./catalog.js";
import manifest from "./openclaw.plugin.json" with { type: "json" };
import pkg from "./package.json" with { type: "json" };

const rates = {
  currency: "USD",
  input_per_million: "1.000000",
  output_per_million: "4.000000",
  cache_read_input_per_million: "0.125000",
  cache_write_input_per_million: "1.250000",
  list_input_per_million: "2.000000",
};
const model = {
  id: "test/provider-v1.2",
  type: "text",
  supported_endpoints: ["/v1/chat/completions"],
  supported_parameters: { "/v1/chat/completions": ["reasoning_effort", "max_completion_tokens"] },
  capabilities: { streaming: true, reasoning: true, vision: true },
  features: ["tool-use"],
  context_length: 128000,
  max_output_tokens: 32768,
  pricing: rates,
};
const row = (overrides) => ({ ...model, ...overrides });

test("manifest exposes API key auth and OpenClaw runtime discovery for a fixed host", () => {
  assert.deepEqual(pkg.openclaw.providers, manifest.providers);
  assert.equal(manifest.modelCatalog.discovery[manifest.id], "runtime");
  assert.equal(manifest.providerAuthChoices[0].optionKey, "cheaperInferenceApiKey");
  assert.deepEqual(manifest.setup.providers[0].envVars, ["CHEAPER_INFERENCE_API_KEY"]);
  assert.equal(connection.api, "openai-completions");
  assert.equal(liveModelDiscovery.endpointUrl.requireBaseUrl, connection.baseUrl);
  assert.equal(liveModelDiscovery.endpointUrl.url,
    "https://api.cheaperinference.com/v1/models?type=text&streaming=true");
});

test("keeps exact provider IDs and maps chat parameters, vision, tools and customer USD per million", () => {
  const [out] = liveModelDiscovery.projectRows([model]);
  assert.equal(out.id, model.id);
  assert.deepEqual(out.cost, { input: 1, output: 4, cacheRead: 0.125, cacheWrite: 1.25 });
  assert.deepEqual(out.input, ["text", "image"]);
  assert.equal(out.reasoning, true);
  assert.equal(out.compat.supportsReasoningEffort, true);
  assert.equal(out.compat.supportsTools, true);
  assert.equal(out.compat.maxTokensField, "max_completion_tokens");
  assert.equal(out.contextWindow, 128000);
  assert.equal(out.maxTokens, 32768);
});

test("filters invalid, non-chat, non-streaming and unavailable rows, deduplicates, ignores remote overrides", () => {
  const out = projectRows([
    null, {}, row({ id: "bad\nid" }), row({ type: "embedding" }),
    row({ supported_endpoints: ["/v1/responses"] }), row({ capabilities: { streaming: false } }),
    row({ available_until: "2020-01-01" }), row({ data_protection: { regional_available: false } }),
    row({ disabled: true }), row({ deprecated: true }), row({ archived: true }),
    row({ baseUrl: "https://invalid.example", headers: { foo: "bar" } }), model,
  ]);
  assert.equal(out.length, 1);
  assert.equal(out[0].baseUrl, undefined);
  assert.equal(out[0].headers, undefined);
  assert.equal(out[0].compat.supportsTools, true);
});

test("rejects bad rates and preserves explicit zeros", () => {
  for (const bad of [null, "", -1, "unknown", "0x44", " "]) {
    assert.deepEqual(projectRows([row({ pricing: { ...rates, input_per_million: bad } })]), []);
  }
  const [free] = projectRows([row({ pricing: { ...rates, input_per_million: "0.000000" } })]);
  assert.equal(free.cost.input, 0);
});

test("prices tiers strictly above a threshold, excluding conditional supplier premiums", () => {
  const above = { ...rates, input_per_million: "2.5", input_token_price_threshold: 100000 };
  const price = (applies_when) => projectRows([
    row({ pricing: { ...rates, above_threshold: { ...above, applies_when } } }),
  ])[0].cost.tieredPricing;
  const tiers = price("prompt_tokens_above_threshold");
  assert.deepEqual(tiers.map(({ range, input }) => [range, input]), [[[0, 100001], 1], [[100001], 2.5]]);
  assert.equal(price("prompt_tokens_above_threshold_and_supplier_charges_long_context_premium"), undefined);
});

test("caps output at context, keeps unconfirmed features off and uses conservative unknown limits", () => {
  const [small, unknown] = projectRows([
    row({ context_length: 1024 }),
    row({ id: "other", capabilities: { streaming: true }, supported_parameters: null,
      features: [], context_length: null, max_output_tokens: null }),
  ]);
  assert.equal(small.maxTokens, 1024);
  assert.deepEqual(unknown.input, ["text"]);
  assert.equal(unknown.compat.supportsTools, false);
  assert.equal(unknown.compat.supportsReasoningEffort, false);
  assert.equal(unknown.compat.maxTokensField, "max_tokens");
  assert.equal(unknown.contextWindow, 8192);
  assert.equal(unknown.maxTokens, 2048);
});

test("a batch chat quote plus a standard Responses quote cannot enable chat", () => {
  const scopes = [
    { scope: { protocol: "chat_completions", serviceTier: "batch" } },
    { scope: { protocol: "responses", serviceTier: "standard" } },
  ];
  const mixed = row({ pricing: { ...rates, scopes } });
  assert.deepEqual(projectRows([mixed]), []);
  scopes[0].scope.serviceTier = "standard";
  assert.equal(projectRows([mixed]).length, 1);
});
