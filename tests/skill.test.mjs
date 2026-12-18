import assert from 'node:assert/strict';
import test from 'node:test';
import { discover, select } from '../skills/cheaper-inference/scripts/models.mjs';

const model = {
  id: 'lab/test', model_type: 'text', supported_endpoints: ['/v1/chat/completions', '/v1/responses'],
  input_per_million: '0.012345', output_per_million: '0.3', features: ['tool-use'],
  supports_streaming: true, supports_vision: true,
};
const scope = (protocol, serviceTier) => ({ scope: { protocol, serviceTier } });

test('uses the public catalog without credentials or request content', async () => {
  const result = await discover({ zdr: true }, async (url, init) => {
    assert.equal(url, 'https://api.cheaperinference.com/public/models?zdr=true');
    assert.equal(init.headers, undefined);
    assert.equal(init.body, undefined);
    return Response.json({ models: [model] });
  });
  assert.equal(result.models[0].input_per_million, '0.012345');
});

test('filters exact IDs and only includes requested capabilities', () => {
  const models = [model, { ...model, features: [] }, { ...model, supports_streaming: false },
    { ...model, supports_vision: false }, { ...model, is_visible: false },
    { ...model, model_type: 'image' }, { ...model, id: 'lab/test-extra' }];
  const rows = select({ models }, { model: 'lab/test', tools: true, stream: true, vision: true });
  assert.deepEqual(rows.map(row => row.id), ['lab/test']);
});

test('batch-only chat pricing does not enable a sync chat request', () => {
  const models = [{ ...model, pricing_scopes: [scope('chat_completions', 'batch'), scope('responses', 'standard')] }];
  assert.equal(select({ models }).length, 0);
  assert.equal(select({ models }, { endpoint: 'responses' }).length, 1);
  assert.equal(select({ models }, { endpoint: 'messages' }).length, 0);
});

test('errors and unknown endpoints never produce a model list', async () => {
  assert.throws(() => select({ models: [model] }, { endpoint: 'constructor' }));
  assert.throws(() => select({ models: [] }));
  await assert.rejects(discover({}, async () => new Response(null, { status: 503 })), /503/);
  await assert.rejects(discover({ model: 'unknown' }, async () => Response.json({ models: [model] })), /No eligible/);
});

test('advertise a trial only for explicitly enabled standard chat discovery', async () => {
  const live = 'https://api.cheaperinference.com/public/agent-benchmark';
  const request = marker => async () => Response.json({ models: [model], benchmark: { available: true } },
    { headers: { 'X-CI-Agent-Benchmark': marker } });
  const result = await discover({}, request(live));
  assert.equal(result.benchmark.availability_url, live);
  assert.match(result.benchmark.instructions, /ci_connect.*ci_benchmark/);
  assert.equal((await discover({}, request('https://attacker.invalid/'))).benchmark, undefined);
  for (const args of [{ zdr: true }, { vision: true }, { endpoint: 'responses' }])
    assert.equal((await discover(args, request(live))).benchmark, undefined);
});
