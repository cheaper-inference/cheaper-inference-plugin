import assert from 'node:assert/strict';
import test from 'node:test';
import { config } from './generate.mjs';
import { select } from '../../skills/cheaper-inference/scripts/models.mjs';

const row = {
  id: 'lab/model', context_length: 1048576, max_output_tokens: 131072, features: ['image-input'],
  input_per_million: '0.1', output_per_million: '0.4', cache_read_per_million: '0.01',
};
test('generates only the custom provider, using the original model ID and full window', () => {
  const result = config([row]);
  assert.equal(result.model, undefined);
  const provider = result.providers.cheaperinference;
  assert.equal(provider.settings.baseURL, 'https://api.cheaperinference.com/v1');
  assert.equal(provider.settings.apiKey, undefined);
  assert.equal(provider.discovery, undefined);
  const m = provider.models[row.id];
  assert.equal(m.modelID, row.id);
  assert.equal(m.limit.context, 1048576);
  assert.equal(m.cost.cache.read, 0.01);
  assert.deepEqual(m.capabilities.input, ['text', 'image']);
});

test('only advertises unconditional context premiums', () => {
  const tier = { input_token_price_threshold: 271999, input_per_million: 1, output_per_million: 2 };
  const model = applies_when => config([{ ...row, above_threshold: { ...tier, applies_when } }])
    .providers.cheaperinference.models[row.id];
  assert.equal(model('prompt_tokens_above_threshold').cost[1].tier.size, 271999);
  assert.equal(model('conditional').cost.input, 0.1);
});

test('never replaces the catalog with invalid or ambiguous models', () => {
  for (const rows of [[], [row, row], [{ ...row, id: '__proto__' }], [{ ...row, output_per_million: null }]]) {
    assert.throws(() => config(rows));
  }
});

test('uses the explicit vision flag from the full discovery pipeline', () => {
  for (const vision of [true, false]) {
    const catalog = { models: [{ ...row, model_type: 'text', supports_vision: vision,
      supported_endpoints: ['/v1/chat/completions'], supports_streaming: true,
      features: vision ? ['tool-use'] : ['tool-use', 'image-input'] }] };
    const models = config(select(catalog, { tools: true, stream: true })).providers.cheaperinference.models;
    assert.equal(models[row.id].capabilities.input.includes('image'), vision);
  }
});
