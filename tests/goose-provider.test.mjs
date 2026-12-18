import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const file = new URL('../integrations/goose/custom_cheaper_inference.json', import.meta.url)
const provider = JSON.parse(readFileSync(file, 'utf8'))

test('goose selects Chat Completions with a separate runtime key', () => {
  assert.equal(provider.name + '.json', file.pathname.split('/').at(-1))
  assert.equal(provider.engine, 'openai')
  assert.equal(provider.base_url, 'https://api.cheaperinference.com/v1/chat/completions')
  assert.equal(provider.api_key_env, 'CHEAPER_INFERENCE_API_KEY')
  assert.equal(provider.requires_auth, true)
  assert.equal(provider.supports_streaming, true)
  assert.equal(provider.headers, undefined)
  assert.equal(provider.api_key, undefined)
})

test('goose uses explicit, unique model IDs and integer context limits', () => {
  assert.equal(provider.dynamic_models, false)
  assert.ok(provider.models.some(model => model.name === 'gpt-5.4-mini'))
  const names = new Set()
  for (const model of provider.models) {
    assert.ok(model.name.trim())
    assert.ok(!names.has(model.name))
    assert.ok(Number.isSafeInteger(model.context_limit) && model.context_limit > 0)
    names.add(model.name)
  }
})
