# Cheaper Inference for LiteLLM

Use LiteLLM's [OpenAI-compatible adapter](https://docs.litellm.ai/docs/providers/openai_compatible) to serve chat models under `cheaperinference/<id>`. The alias belongs to your proxy. LiteLLM sends the bare model ID to Cheaper Inference. No upstream provider update is required.

## Start a local proxy

Run these commands in this directory with Python 3.11+ in a virtual environment. Set `CHEAPER_INFERENCE_API_KEY` in your environment first. Keep the separately generated proxy key private.

```sh
python3 -m pip install 'litellm[proxy]' PyYAML
export LITELLM_MASTER_KEY="sk-$(openssl rand -hex 32)"
python3 sync.py --model gpt-5.4-mini --output ci.yaml
litellm --config ci.yaml --host 127.0.0.1 --port 4000
```

From a client with the same `LITELLM_MASTER_KEY`, make a small billable test request.

```sh
curl --fail-with-body http://127.0.0.1:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"cheaperinference/gpt-5.4-mini","messages":[{"role":"user","content":"Say hello"}]}'
```

For an existing gateway, copy just the generated `model_list` entries into its configuration and retain its own authentication settings. Give applications scoped proxy keys. Reserve the master key for the local test and administration.

## Sync models and prices

Omit `--model` to include every eligible chat model or repeat it for an allowlist. The generator downloads the [public catalog](https://api.cheaperinference.com/public/models) anonymously. It skips media, batch-only routes and dedicated OpenAI Pro models requiring Responses. Check [account access](https://www.cheaperinference.com/docs) separately with authenticated `GET /v1/models`.

```sh
python3 sync.py --output ci.yaml
python3 sync.py --cost-map --output cheaperinference.json
python3 -m unittest -v test_sync
```

Use `--catalog catalog.json` to read a saved public catalog. Re-run the generator and reload or restart LiteLLM to refresh prices. Use a dedicated output path. The generator replaces its output on success, and leaves the previous file intact on a download or validation error.

The proxy uses [deployment pricing](https://docs.litellm.ai/docs/proxy/custom_pricing) in USD per token. These estimates cover input, output, published cache rates and unconditional long-context tiers. Conditional supplier premiums, special service tiers and account-specific discounts can change the final cost. Use Cheaper Inference's settled amount for reconciliation.

The separate [cost-map](https://docs.litellm.ai/docs/provider_registration/add_model_pricing) export is a JSON fragment for maintainers of a native provider integration. It does not replace LiteLLM's full cost map. The existing community submissions are [provider PR 41119](https://github.com/BerriAI/litellm/pull/41119) and [documentation PR 1472](https://github.com/BerriAI/litellm-docs/pull/1472).
