import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';

const protocols = {
  chat: ['chat_completions', '/v1/chat/completions'],
  responses: ['responses', '/v1/responses'],
  messages: ['messages', '/v1/messages'],
};

export function select(catalog, { endpoint = 'chat', model, tools, stream, vision } = {}) {
  if (!Object.hasOwn(protocols, endpoint)) throw new Error('Choose chat, responses or messages.');
  if (!Array.isArray(catalog?.models) || !catalog.models.length || catalog.live === false) {
    throw new Error('Catalog unavailable.');
  }
  const [protocol, path] = protocols[endpoint];
  return catalog.models.filter(row => {
    if (!row?.id || row.model_type !== 'text' || row.is_visible === false) return false;
    if (model && row.id !== model) return false;
    if (!(row.supported_endpoints ?? [row.endpoint]).includes(path)) return false;
    const prices = row.pricing_scopes ?? [];
    if (prices.length && !prices.some(({ scope }) =>
      scope?.protocol === protocol && scope.serviceTier !== 'batch')) return false;
    if (tools && !row.features?.includes('tool-use')) return false;
    if (vision && !row.supports_vision) return false;
    return !stream || row.supports_streaming;
  }).map(row => ({
    id: row.id,
    endpoint: path,
    context_length: row.context_length,
    max_output_tokens: row.max_output_tokens,
    supports_streaming: row.supports_streaming,
    supports_vision: row.supports_vision,
    features: row.features,
    input_per_million: row.input_per_million,
    output_per_million: row.output_per_million,
    cache_read_per_million: row.cache_read_per_million,
    cache_write_per_million: row.cache_write_per_million,
    input_token_price_threshold: row.input_token_price_threshold,
    above_threshold: row.above_threshold,
    default_pricing_scope: row.default_pricing_scope,
    has_hour_bands: !!row.hour_bands,
    zero_data_retention: row.zero_data_retention,
  }));
}

export async function discover(options, request = fetch) {
  const url = 'https://api.cheaperinference.com/public/models' + (options.zdr ? '?zdr=true' : '');
  const response = await request(url, { signal: AbortSignal.timeout(20000), redirect: 'error' });
  if (!response.ok) throw new Error(`Catalog returned HTTP ${response.status}`);
  const matches = select(await response.json(), options);
  if (!matches.length) throw new Error('No eligible models matched.');
  return { source: url, retrieved_at: new Date().toISOString(), models: matches };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { values } = parseArgs({ options: {
      model: { type: 'string' }, endpoint: { type: 'string' },
      stream: { type: 'boolean' }, tools: { type: 'boolean' },
      vision: { type: 'boolean' }, zdr: { type: 'boolean' },
    } });
    console.log(JSON.stringify(await discover(values), null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
