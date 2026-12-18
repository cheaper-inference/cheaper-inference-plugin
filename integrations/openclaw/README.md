# Cheaper Inference provider for OpenClaw

This plugin registers `cheaper-inference` in OpenClaw. It reads the account’s streaming text models from the authenticated Cheaper Inference catalog. No separate server or model list is required.

## Install from GitHub

Use OpenClaw 2026.12.14 or newer. Review the plugin before installation. For a reproducible deployment, check out a reviewed commit before running the install command.

```sh
git clone https://github.com/cheaper-inference/cheaper-inference-plugin.git
cd cheaper-inference-plugin
openclaw plugins install ./integrations/openclaw
openclaw plugins enable cheaper-inference
openclaw plugins inspect cheaper-inference --runtime --json
```

## Connect and list models

Set `CHEAPER_INFERENCE_API_KEY` in the OpenClaw Gateway environment or sign in interactively with `openclaw models auth login --provider cheaper-inference`. Use an [inference key](https://platform.cheaperinference.com/dashboard/keys). Keep it out of source files and command history.

```sh
openclaw models list --refresh --provider cheaper-inference
```

Pick a returned `cheaper-inference/<model-id>` in the model picker. Requests use the OpenAI-compatible Chat Completions API. Choose a model with tool support for agent tasks. The plugin does not change your default model or configure failover.

## Pricing and discovery

Prices are estimates in USD per million tokens. The plugin includes input, output, cached input, cache writes and unconditional context tiers. Conditional premiums can affect final charges. Discovery omits models missing required prices or streaming chat support.

If no models appear, verify that the running Gateway can access the key and the default URL `https://api.cheaperinference.com/v1`, then repeat the refresh. The discovery URL is restricted to that base.

## Development

Run `npm test` from this directory using Node.js 24. To test registration with a local SDK, install the OpenClaw peer dependency and run `npm run test:host`. Neither test requires a real credential.
