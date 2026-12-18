# Cheaper Inference in Simon Willison's LLM

Register the provider under its own model IDs. Existing OpenAI models, credentials and aliases stay separate. The endpoint uses Chat Completions and the selected model's native ID.

## Install

Use [LLM](https://github.com/simonw/llm) **0.37.2 or newer** for [isolated custom endpoint credentials](https://github.com/simonw/llm/blob/main/docs/changelog.md#0372-2026-11-11) and [OpenAI-compatible endpoint support](https://llm.datasette.io/en/stable/openai-models.html). Create a [Cheaper Inference API key](https://www.cheaperinference.com/dashboard/keys) with a spending limit. Store it under its own name at the interactive prompt.

```sh
llm keys set cheaper-inference
llm openai endpoint path
```

If the printed file does not exist, save [extra-openai-models.yaml](extra-openai-models.yaml) there. If it exists, append only the missing list items. Keep the file as one YAML list. The preset references the stored key by name.

Alternatively, register just one model through the CLI.

```sh
llm openai endpoint add https://api.cheaperinference.com/v1 \
  --model gpt-5.4-mini --id cheaper-inference/gpt-5.4-mini \
  --key cheaper-inference --supports-tools
```

## Verify

Run `llm models list` and look for `cheaper-inference/gpt-5.4-mini`. The following optional command makes a billable request. LLM may save prompts locally by default. Use `--no-log` to disable local logging for this request.

```sh
llm --no-log -m cheaper-inference/gpt-5.4-mini "Reply with OK"
```

For another model, check the [live catalog](https://api.cheaperinference.com/public/models) for Chat Completions and tool support. Keep `model_id` namespaced locally and set `model_name` to the exact upstream ID.

To uninstall, remove the two entries from the file printed by `llm openai endpoint path`. Only remove the stored key if no other models need it.
