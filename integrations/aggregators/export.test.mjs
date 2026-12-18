import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quotes, llmPrices, genaiPrices } from './export.mjs';

const day = '2026-12-01';
const next = '2026-12-02';
const row = {
  id: 'alpha', model_type: 'text', input_per_million: '1.13', output_per_million: '5.6',
  cache_read_per_million: '0', cache_write_per_million: null, reference_input_per_million: '2',
  context_length: 500000,
};
const tier = {
  ...row, input_token_price_threshold: 120000,
  above_threshold: {
    input_token_price_threshold: 120000, input_per_million: '2.26', output_per_million: '7',
    cache_read_input_per_million: '0.10',
  },
};
const quote = (model = row) => quotes({ models: [model] });

test('standard text only, including mixed standard and batch schedules', () => {
  const batch = { scope: { serviceTier: 'batch' } };
  const result = quotes({ models: [
    { ...row, model_type: 'image' }, { ...row, is_visible: false }, { ...row, zero_data_retention: true },
    { ...row, media_unit_price: '5' }, { ...row, pricing_scopes: [batch] },
    { ...row, pricing_scopes: [batch, { scope: { serviceTier: 'standard' } }] },
  ] });
  assert.deepEqual(result, quote());
  assert.deepEqual(result[0].base, { input_mtok: 1.13, output_mtok: 5.6, cache_read_mtok: 0 });
});

test('reject invalid feeds, rates, incomplete tiers and duplicate ids', () => {
  for (const malformed of [null, {}, { models: [] }, { models: [row], live: false }, { models: [row, row] }]) {
    assert.throws(() => quotes(malformed));
  }
  for (const value of ['', '-1', null, 'Infinity', false, [], {}, 'abc']) {
    assert.throws(() => quote({ ...row, output_per_million: value }));
  }
  assert.throws(() => quote({ ...tier, input_token_price_threshold: 5000 }));
  assert.throws(() => quote({ ...tier, above_threshold: null }));
});

test('GenAI Prices keeps token units, distinguishes cached and reasoning tokens, and uses exact URL and model matching', () => {
  const gen = genaiPrices(quote(tier), day);
  assert.equal(gen.models[0].match.equals, 'alpha');
  assert.deepEqual(gen.models[0].prices.cache_read_mtok, { base: 0, tiers: [{ start: 120000, price: 0.1 }] });
  assert.ok(new RegExp(gen.api_pattern).test('https://api.cheaperinference.com/v1'));
  assert.ok(!new RegExp(gen.api_pattern).test('https://api.cheaperinference.com.invalid/v1'));
  assert.ok(gen.extractors.every(x => x.mappings.some(m => m.dest === 'output_reasoning_tokens')));
});

test('LLM Prices keeps vendor IDs unique and labels the long context price separately', () => {
  const data = llmPrices(quote(tier), day);
  assert.equal(data.models.length, 2);
  const high = data.models.find(m => m.id === 'cheaperinference-alpha-gt-120000');
  assert.equal(high.price_history[0].input, 2.26);
  assert.equal(high.price_history[0].input_cached, 0.1);
  assert.equal(llmPrices(quote({ ...row, cache_read_per_million: null }), day).models[0].price_history[0].input_cached, null);
});

test('both adapters preserve price changes and reject conflicting same-day snapshots', () => {
  for (const generate of [llmPrices, genaiPrices]) {
    const initial = generate(quote(), day);
    const updated = quote({ ...row, input_per_million: '1.25' });
    assert.deepEqual(generate(quote(), day, initial), initial);
    assert.throws(() => generate(updated, day, initial));
    const changed = generate(updated, next, initial);
    assert.deepEqual(generate(updated, next, changed), changed);
    assert.throws(() => generate(quote(), day, changed));
    if (generate === llmPrices) {
      const [before, after] = changed.models[0].price_history;
      assert.equal(before.to_date, next);
      assert.equal(after.from_date, next);
      assert.equal(after.input, 1.25);
    } else {
      const [before, after] = changed.models[0].prices;
      assert.equal(before.prices.input_mtok, 1.13);
      assert.equal(after.constraint.start_date, next);
      assert.equal(after.prices.input_mtok, 1.25);
    }
  }
});

test('withdrawals preserve history', () => {
  const other = quote({ ...row, id: 'zzz' });
  assert.equal(llmPrices(other, next, llmPrices(quote(), day)).models[0].price_history[0].to_date, next);
  assert.equal(genaiPrices(other, next, genaiPrices(quote(), day)).models[0].deprecated, true);
});

test('LLM Prices collapses identical standard and upper prices', () => {
  const quoted = quote({ ...tier, above_threshold: { ...row } });
  assert.equal(llmPrices(quoted, day).models.length, 1);
});

test('ignore upper-tier cache rounding, but keep a real free rate', () => {
  const upper = { ...row, cache_read_per_million: '0.123457' };
  const item = { ...tier, cache_read_per_million: '0.123456789', above_threshold: upper };
  assert.equal(llmPrices(quote(item), day).models.length, 1);
  upper.cache_read_per_million = '0';
  assert.equal(llmPrices(quote(item), day).models.length, 2);
});
