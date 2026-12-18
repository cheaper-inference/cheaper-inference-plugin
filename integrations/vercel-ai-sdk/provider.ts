import { createOpenAICompatible } from '@ai-sdk/openai-compatible';

const origin = 'https://api.cheaperinference.com';

export function createCheaperInference({
  apiKey = process.env.CHEAPER_INFERENCE_API_KEY,
  fetch = globalThis.fetch,
} = {}) {
  if (!apiKey?.trim()) throw new Error('Set CHEAPER_INFERENCE_API_KEY on the server.');
  return createOpenAICompatible({
    name: 'cheaper-inference',
    baseURL: origin + '/v1',
    apiKey: apiKey.trim(),
    includeUsage: true,
    fetch,
  });
}

type ChatModel = {
  id: string;
  supports_streaming: boolean;
  input_per_million: string;
  output_per_million: string;
};

type Price = { scope?: { protocol?: string; serviceTier?: string } };

function hasChatPrice(prices?: Price[]) {
  // Older catalogs expose endpoint availability without per-tier prices.
  if (!prices?.length) return true;
  return prices.some(({ scope }) =>
    scope && scope.serviceTier !== 'batch' &&
    (!scope.protocol || scope.protocol === 'chat_completions')
  );
}

export async function listChatModels(fetch = globalThis.fetch): Promise<ChatModel[]> {
  const res = await fetch(origin + '/public/models', {
    signal: AbortSignal.timeout(15000),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Model catalog returned HTTP ${res.status}`);
  const { models } = await res.json();
  if (!Array.isArray(models)) throw new Error('Missing model catalog');
  return models.filter(row =>
    row?.model_type === 'text' &&
    row.is_visible !== false &&
    typeof row.id === 'string' && row.id.trim() &&
    Array.isArray(row.supported_endpoints) &&
    row.supported_endpoints.includes('/v1/chat/completions') &&
    hasChatPrice(row.pricing_scopes)
  ).map(({ id, supports_streaming, input_per_million, output_per_million }) => ({
    id, supports_streaming, input_per_million, output_per_million,
  }));
}
