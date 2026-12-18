# Cheaper Inference for Pipecat

This community integration is maintained by Cheaper Inference. It connects Pipecat's LLM stage to the Chat Completions endpoint, using Pipecat's OpenAI-compatible service for streaming and function calls. You can keep your existing transcription, synthesis and audio transport.

## Install and test

The package targets Python 3.11+ and Pipecat 1.19.x. From this directory, in an activated virtual environment, run the offline configuration tests after installation.

```sh
python -m pip install .
python -m unittest test_service
```

Set `CHEAPER_INFERENCE_API_KEY` in your server's environment. Use a [key with a spending limit](https://www.cheaperinference.com/dashboard/keys). Run `python example.py` to make one billable request without a microphone. The default model is `gpt-5.4-mini`.

## Use in a pipeline

Insert the service between the user context aggregator and your text-to-speech service. This example assumes your transport, STT, TTS and context aggregator are already configured.

```python
from pipecat.pipeline.pipeline import Pipeline
from pipecat_cheaper_inference import CheaperInferenceLLMService

llm = CheaperInferenceLLMService(
    settings=CheaperInferenceLLMService.Settings(model="gpt-5.4-mini")
)
pipeline = Pipeline([
    transport.input(), stt, context_aggregator.user(), llm,
    tts, transport.output(), context_aggregator.assistant(),
])
```

Check that your model supports streaming Chat Completions and any tools you register. Audio processing stays outside this adapter. The text and tool context passed to the LLM are sent to Cheaper Inference. The service accepts an explicit `api_key` and never falls back to `OPENAI_API_KEY`. Use `settings` for model changes.

[Provider catalog](https://api.cheaperinference.com/public/models) · [Pipecat community integration guide](https://github.com/pipecat-ai/pipecat/blob/main/COMMUNITY_INTEGRATIONS.md)
