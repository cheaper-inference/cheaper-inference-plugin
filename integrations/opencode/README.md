# Cheaper Inference in OpenCode v2

Set `CHEAPER_INFERENCE_API_KEY` in the environment that launches OpenCode. The alternate spelling `CHEAPERINFERENCE_API_KEY` also works. Choose one of the two configurations below.

## Include prices, tools and context limits

From this directory, run the generator with Node.js 20 or newer. It reads [public prices](https://api.cheaperinference.com/public/models) without credentials.

```sh
node generate.mjs > cheaper-inference.json
```

To select just one model, use `node generate.mjs --model glm-5.3-flash`. Copy the generated `providers.cheaperinference` entry into your project’s `opencode.jsonc`. In a new project without any OpenCode configuration, you can rename the generated file to `opencode.json`.

Restart OpenCode, open `/models` and select a `cheaperinference/<id>` model. The generator leaves the default unchanged. It includes streaming chat models that advertise tools and both token limits. Prices are estimates in USD per million tokens. Re-run the generator to refresh prices and models. Conditional supplier premiums are excluded.

## Automatic gateway discovery

For a short setup, merge the provider in [discovery.json](discovery.json) into `opencode.jsonc`. A recent OpenCode v2 release with [gateway discovery](https://opencode.ai/docs/providers/#gateway-model-discovery) reads IDs from authenticated `/v1/models`. This method can show additional models and does not import Cheaper Inference prices or context limits. Choose a model that supports streaming Chat Completions and tools.

## Verify locally

```sh
node --test generate.test.mjs
node generate.mjs --catalog /path/to/public-models.json
```
