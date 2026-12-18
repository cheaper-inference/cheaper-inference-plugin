import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { discover, select } from '../../skills/cheaper-inference/scripts/models.mjs';

function amount(price) {
  if (!/^\d+(?:\.\d+)?$/.test(String(price)) || !Number.isFinite(Number(price))) {
    throw new Error('Invalid catalog rate');
  }
  return Number(price);
}

function price(row) {
  const read = row.cache_read_per_million ?? row.cache_read_input_per_million;
  const write = row.cache_write_per_million ?? row.cache_write_input_per_million;
  return {
    input: amount(row.input_per_million),
    output: amount(row.output_per_million),
    cache: {
      ...(read == null ? {} : { read: amount(read) }),
      ...(write == null ? {} : { write: amount(write) }),
    },
  };
}

export function config(rows) {
  const models = Object.create(null);
  for (const row of rows) {
    const { id, context_length: context, max_output_tokens: output, above_threshold: high } = row;
    if (!/^[a-z0-9][a-z0-9._:+/-]*$/i.test(id) || Object.hasOwn(models, id)) {
      throw new Error('Invalid or duplicate model ID');
    }
    if (![context, output].every(value => Number.isSafeInteger(value) && value > 0)) continue;
    const cost = price(row);
    const size = high?.input_token_price_threshold;
    const tiered = high?.applies_when === 'prompt_tokens_above_threshold' &&
      Number.isSafeInteger(size) && size > 0 && size < context;
    models[id] = {
      modelID: id,
      limit: { context, output: Math.min(context, output) },
      capabilities: {
        tools: true,
        input: (row.supports_vision ?? row.features?.includes('image-input')) ? ['text', 'image'] : ['text'],
        output: ['text'],
      },
      cost: tiered ? [cost, { ...price(high), tier: { type: 'context', size } }] : cost,
    };
  }
  if (!Object.keys(models).length) throw new Error('No eligible models with known limits.');
  const base = JSON.parse(readFileSync(new URL('./discovery.json', import.meta.url), 'utf8'));
  const provider = base.providers.cheaperinference;
  delete provider.discovery;
  provider.models = models;
  return base;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { values: { catalog, model } } = parseArgs({ options: {
      catalog: { type: 'string' }, model: { type: 'string' },
    } });
    const opts = { tools: true, stream: true, model };
    const rows = catalog ? select(JSON.parse(readFileSync(catalog, 'utf8')), opts) : (await discover(opts)).models;
    console.log(JSON.stringify(config(rows), null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
