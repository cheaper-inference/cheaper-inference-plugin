import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generateText, streamText } from 'ai';
import { createCheaperInference, listChatModels } from './provider.ts';

const modelId = 'lab/example-v1';
const usage = { prompt_tokens: 6, completion_tokens: 1, total_tokens: 7 };

test('anonymous discovery excludes non-chat models and preserves decimal prices', async () => {
  const chat = {
    id: modelId, model_type: 'text', supported_endpoints: ['/v1/chat/completions'],
    supports_streaming: true, input_per_million: '0.000000', output_per_million: '0.002001',
  };
  const models = await listChatModels(async (url, init) => {
    const req = new Request(url, init);
    assert.equal(req.url, 'https://api.cheaperinference.com/public/models');
    assert.equal(req.headers.has('authorization'), false);
    return Response.json({ models: [
      chat, { ...chat, supported_endpoints: ['/v1/responses'] },
      { ...chat, model_type: 'embedding' }, { ...chat, is_visible: false },
    ] });
  });
  assert.deepEqual(models, [{
    id: modelId, supports_streaming: true, input_per_million: '0.000000', output_per_million: '0.002001',
  }]);
  await assert.rejects(listChatModels(async () => new Response(null, { status: 503 })), /503/);
});

test('filters batch-only chat rates even when another protocol has standard pricing', async () => {
  const row = {
    model_type: 'text', supported_endpoints: ['/v1/chat/completions'],
    supports_streaming: true, input_per_million: '1.000000', output_per_million: '2.000000',
  };
  const batch = { scope: { protocol: 'chat_completions', serviceTier: 'batch' } };
  const chat = { scope: { protocol: 'chat_completions', serviceTier: 'standard' } };
  const responses = { scope: { protocol: 'responses', serviceTier: 'standard' } };
  const models = await listChatModels(async () => Response.json({ models: [
    { ...row, id: 'async', pricing_scopes: [batch] },
    { ...row, id: 'unrelated', pricing_scopes: [batch, responses] },
    { ...row, id: 'both', pricing_scopes: [batch, chat] },
    { ...row, id: 'legacy', pricing_scopes: [] },
  ] }));
  assert.deepEqual(models.map(model => model.id), ['both', 'legacy']);
});

test('rejects a blank key before making a request', () => {
  assert.throws(() => createCheaperInference({ apiKey: ' ' }), /CHEAPER_INFERENCE_API_KEY/);
});

test('generateText sends the exact model and credentials to Chat Completions', async () => {
  const provider = createCheaperInference({
    apiKey: 'test-key',
    fetch: async (url, init) => {
      const req = new Request(url, init);
      assert.equal(req.url, 'https://api.cheaperinference.com/v1/chat/completions');
      assert.equal(req.method, 'POST');
      assert.equal(req.headers.get('authorization'), 'Bearer test-key');
      const body = await req.json();
      assert.equal(body.model, modelId);
      assert.deepEqual(body.messages, [{ role: 'user', content: 'Hello' }]);
      return Response.json({ model: modelId, usage, choices: [
        { index: 0, finish_reason: 'stop', message: { role: 'assistant', content: 'Hi' } },
      ] });
    },
  });
  const result = await generateText({ model: provider(modelId), prompt: 'Hello', maxRetries: 0 });
  assert.equal(result.text, 'Hi');
  assert.equal(result.usage.inputTokens, 6);
});

test('streamText assembles SSE and receives the usage chunk', async () => {
  const provider = createCheaperInference({
    apiKey: 'test-key',
    fetch: async (url, init) => {
      const body = await new Request(url, init).json();
      assert.equal(body.stream, true);
      assert.equal(body.stream_options.include_usage, true);
      const chunks = [
        { choices: [{ index: 0, delta: { role: 'assistant', content: 'H' } }] },
        { choices: [{ index: 0, delta: { content: 'i' }, finish_reason: 'stop' }] },
        { choices: [], usage },
      ].map(data => 'data: ' + JSON.stringify(data) + '\n\n').join('');
      return new Response(chunks + 'data: [DONE]\n\n', {
        headers: { 'content-type': 'text/event-stream' },
      });
    },
  });
  const result = streamText({ model: provider(modelId), prompt: 'Hello', maxRetries: 0 });
  let text = '';
  for await (const part of result.textStream) text += part;
  assert.equal(text, 'Hi');
  assert.equal((await result.usage).outputTokens, 1);
});
