import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { pathToFileURL } from 'node:url';

export const source = 'https://api.cheaperinference.com/public/models';
const provider = 'cheaperinference';

function amount(value) {
  if (!/^\d+(?:\.\d+)?$/.test(String(value)) || !Number.isFinite(Number(value)) ||
      !['number', 'string'].includes(typeof value)) {
    throw new Error('Invalid USD per million token rate');
  }
  return Number(value);
}

function rates(row) {
  const result = { input_mtok: amount(row.input_per_million), output_mtok: amount(row.output_per_million) };
  const read = row.cache_read_per_million ?? row.cache_read_input_per_million;
  const write = row.cache_write_per_million ?? row.cache_write_input_per_million;
  if (read != null) result.cache_read_mtok = amount(read);
  if (write != null) result.cache_write_mtok = amount(write);
  return result;
}

export function quotes(catalog) {
  if (!Array.isArray(catalog?.models) || catalog.live === false) throw new Error('Catalog unavailable');
  const seen = new Set();
  const result = [];
  for (const row of catalog.models) {
    if (row.model_type !== 'text' || row.is_visible === false || row.zero_data_retention ||
        row.media_unit_price != null || row.media_input_unit_price != null) continue;
    if (row.pricing_scopes?.length && row.pricing_scopes.every(p => p.scope?.serviceTier === 'batch')) continue;
    const { id, context_length: context, above_threshold: tier } = row;
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_.:+\/-]{1,100}$/.test(id) || seen.has(id.toLowerCase())) {
      throw new Error('Missing, invalid or duplicate model ID');
    }
    seen.add(id.toLowerCase());
    const limit = row.input_token_price_threshold ?? tier?.input_token_price_threshold;
    if (tier && limit == null) throw new Error('Missing threshold for ' + id);
    const base = rates(row);
    const model = { id, base, context };
    if (limit != null) {
      if (!Number.isSafeInteger(limit) || limit < 0 ||
          (tier?.input_token_price_threshold != null && tier.input_token_price_threshold !== limit)) {
        throw new Error('Inconsistent prompt threshold for ' + id);
      }
      model.limit = limit;
      model.high = rates(tier ?? {
        input_per_million: row.input_per_million_above_threshold,
        output_per_million: row.output_per_million_above_threshold,
      });
      // Upper-band cache quotes have six decimals. Suppress false changes from that rounding alone.
      for (const key of ['cache_read_mtok', 'cache_write_mtok']) {
        if (base[key] > 0 && model.high[key] > 0 && Number(base[key].toFixed(6)) === model.high[key]) {
          model.high[key] = base[key];
        }
      }
      if (limit === 0) { result.push({ id, base: model.high, context }); continue; }
      model.conditional = tier?.applies_when === 'prompt_tokens_above_threshold_and_supplier_charges_long_context_premium';
    }
    result.push(model);
  }
  if (!result.length) throw new Error('No standard text prices');
  return result.sort((a, b) => a.id.localeCompare(b.id, 'en'));
}

function extractor(flavor, input, output) {
  return { api_flavor: flavor, root: 'usage', mappings: [
    { path: input, dest: 'input_tokens' },
    { path: [input + '_details', 'cached_tokens'], dest: 'cache_read_tokens', required: false },
    { path: [input + '_details', 'cache_write_tokens'], dest: 'cache_write_tokens', required: false },
    { path: output, dest: 'output_tokens' },
    { path: [output + '_details', 'reasoning_tokens'], dest: 'output_reasoning_tokens', required: false },
  ] };
}

export function genaiPrices(models, day, previous) {
  if (previous && previous.id !== provider) throw new Error('Wrong provider');
  const byId = new Map(previous?.models.map(m => [m.id, m]));
  const current = new Set(models.map(m => m.id));
  for (const m of models) {
    const prices = { ...m.base };
    if (m.high) {
      for (const [key, base] of Object.entries(m.base)) {
        const price = m.high[key];
        if (price != null && price !== base) prices[key] = { base, tiers: [{ start: m.limit, price }] };
      }
    }
    const old = byId.get(m.id);
    if (old && old.prices_checked > day) throw new Error('Out-of-order catalog');
    const history = old ? structuredClone(old.prices) : prices;
    const latest = Array.isArray(history) ? history.at(-1).prices : history;
    const next = Array.isArray(history) ? history : [{ prices: history }];
    if (!isDeepStrictEqual(latest, prices)) {
      if (old.prices_checked === day) throw new Error('Only one price snapshot per UTC day');
      next.push({ constraint: { start_date: day }, prices });
    }
    byId.set(m.id, {
      id: m.id, name: m.id, match: { equals: m.id },
      ...(Number.isSafeInteger(m.context) && m.context > 0 ? { context_window: m.context } : {}),
      prices: next.length === 1 ? next[0].prices : next,
      prices_checked: day,
      price_comments: 'Public catalog estimate for standard routing.' +
        (m.conditional ? ' The upper rate applies only if the supplier charges a long-context premium.' : ''),
    });
  }
  for (const [id, m] of byId) if (!current.has(id)) byId.set(id, { ...m, deprecated: true });
  return {
    id: provider, name: 'Cheaper Inference', pricing_urls: [source],
    api_pattern: '^https://api\\.cheaperinference\\.com(/|$)',
    extractors: [
      extractor('chat', 'prompt_tokens', 'completion_tokens'),
      extractor('responses', 'input_tokens', 'output_tokens'),
    ],
    models: [...byId.values()].sort((a, b) => a.id.localeCompare(b.id, 'en')),
  };
}

export function llmPrices(models, day, previous) {
  if (previous && previous.vendor !== provider) throw new Error('Wrong vendor');
  const byId = new Map(previous?.models.map(m => [m.id, structuredClone(m)]));
  const current = new Set();
  for (const m of models) {
    // LLM Prices has no generic cache-write field. Collapse thresholds with the same represented rates.
    const split = m.high && ['input_mtok', 'output_mtok', 'cache_read_mtok'].some(key => m.base[key] !== m.high[key]);
    const bands = split ? [[m.base, 'le', '≤'], [m.high, 'gt', '>']] : [[m.base, '', '']];
    for (const [rate, suffix, op] of bands) {
      // Vendor-qualify URL keys to avoid shadowing a model maker's own entry.
      const id = provider + '-' + encodeURIComponent(m.id) + (op ? '-' + suffix + '-' + m.limit : '');
      if (current.has(id)) throw new Error('Duplicate price key ' + id);
      current.add(id);
      const name = m.id + (op ? ' ' + op + m.limit : '') + ' (Cheaper Inference estimate' +
        (suffix === 'gt' && m.conditional ? ', supplier premium' : '') + ')';
      const model = byId.get(id) ?? { id, name, price_history: [] };
      const last = model.price_history.at(-1);
      const values = { input: rate.input_mtok, output: rate.output_mtok, input_cached: rate.cache_read_mtok ?? null };
      if (last && (last.from_date > day || last.to_date >= day)) throw new Error('Out-of-order catalog');
      if (last && !last.to_date) {
        if (isDeepStrictEqual(last, { ...values, from_date: last.from_date, to_date: null })) {
          model.name = name;
          continue;
        }
        if (last.from_date === day) throw new Error('Only one price snapshot per UTC day');
        last.to_date = day;
      }
      model.price_history.push({ ...values, from_date: day, to_date: null });
      byId.set(id, { ...model, name });
    }
  }
  for (const [id, m] of byId) {
    const last = m.price_history.at(-1);
    if (!current.has(id) && !last.to_date) {
      if (last.from_date >= day) throw new Error('Out-of-order catalog');
      last.to_date = day;
    }
  }
  return { vendor: provider, models: [...byId.values()].sort((a, b) => a.id.localeCompare(b.id, 'en')) };
}

async function readJSON(path) {
  try { return JSON.parse(await readFile(path, 'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
}

async function main() {
  const [dir, snapshot, asOf] = process.argv.slice(2);
  if (!dir || Boolean(snapshot) !== Boolean(asOf)) throw new Error('Usage: node export.mjs STAGING_DIR [catalog.json YYYY-MM-DD]');
  const day = asOf ?? new Date().toISOString().slice(0, 10);
  if (new Date(day).toISOString().slice(0, 10) !== day) throw new Error('Invalid date');
  let catalog;
  if (snapshot) catalog = await readJSON(snapshot);
  else {
    const response = await fetch(source, { signal: AbortSignal.timeout(30000), redirect: 'error' });
    if (!response.ok) throw new Error('Catalog HTTP ' + response.status);
    catalog = await response.json();
  }
  const rows = quotes(catalog);
  const genai = join(dir, 'genai-prices/prices/providers/cheaperinference.yml');
  const llm = join(dir, 'llm-prices/data/cheaperinference.json');
  const previous = await readJSON(genai);
  const active = previous?.models.filter(m => !m.deprecated).length ?? 0;
  if (rows.length < Math.max(20, active * 0.8)) throw new Error('Unexpectedly small catalog, keeping previous files');
  const outputs = [
    [genai, genaiPrices(rows, day, previous)],
    [llm, llmPrices(rows, day, await readJSON(llm))],
  ];
  for (const [path, data] of outputs) {
    await mkdir(dirname(path), { recursive: true });
    const temp = path + '.' + process.pid + '.tmp';
    await writeFile(temp, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
    await rename(temp, path);
  }
  console.log('Exported ' + rows.length + ' text models for ' + day);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main();
