import assert from "node:assert/strict";
import { test } from "node:test";
import plugin from "./index.js";

test("registers a single provider and does no discovery without matching credentials", async () => {
  const providers = [];
  plugin.register({ registerProvider: (p) => providers.push(p) });
  assert.equal(providers.length, 1);
  const [provider] = providers;
  assert.equal(provider.id, "cheaper-inference");
  assert.deepEqual(provider.envVars, ["CHEAPER_INFERENCE_API_KEY"]);
  assert.equal(provider.auth[0].id, "api-key");
  const ctx = { config: {}, resolveProviderApiKey: () => ({}) };
  assert.equal(await provider.catalog.run(ctx), null);
  assert.equal(await provider.catalog.run({ ...ctx, providerIds: ["other"] }), null);
});
