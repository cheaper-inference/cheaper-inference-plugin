# Cheaper Inference for goose

Use [goose's custom provider loader](https://github.com/aaif-goose/goose/blob/main/documentation/docs/getting-started/providers.md#configure-custom-provider) to run a session with your own key. The preset uses streaming Chat Completions and supplies two tool-capable model IDs. Costs are billed to your Cheaper Inference account.

## Install

1. Save [custom_cheaper_inference.json](custom_cheaper_inference.json) in the platform directory below. Create the directory if missing. If a file of the same name exists, compare its contents first.
2. Create a [Cheaper Inference key](https://www.cheaperinference.com/dashboard/keys) with a spending limit. Set `CHEAPER_INFERENCE_API_KEY` in the environment that launches goose, or enter the key in goose Desktop's provider settings. Keep the key out of the JSON file. No other headers are required.
3. Restart goose and select **Cheaper Inference**. The CLI can select it for just one session.

| Platform | Provider directory |
| --- | --- |
| macOS or Linux | `~/.config/goose/custom_providers/` |
| Windows | `%APPDATA%\Block\goose\config\custom_providers\` |

```sh
goose session start --provider custom_cheaper_inference
```

## Choose a model

The file lists `gpt-5.4-mini` and `gpt-5.4`. Edit the local model list to add another ID with streaming, tools and `/v1/chat/completions` support. Check [the live catalog](https://api.cheaperinference.com/public/models) for current context limits and prices. Prices change, so the preset omits cost estimates. The provider URL includes the full chat path.

To remove the integration, switch to your prior provider and remove this JSON file. Remove the key from the environment or keychain separately.
