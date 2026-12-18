"""Use Cheaper Inference in the LLM stage of a Pipecat pipeline."""

import os

from pipecat.services.openai.llm import OpenAILLMService


class CheaperInferenceLLMService(OpenAILLMService):
    """A Chat Completions service that uses a dedicated Cheaper Inference key.

    Pipecat handles the context, streamed frames and registered functions.
    """

    def __init__(
        self,
        *,
        api_key: str | None = None,
        settings: OpenAILLMService.Settings | None = None,
        **kwargs,
    ):
        """Configure the server-side client.

        Args:
            api_key: Dedicated key. Defaults to CHEAPER_INFERENCE_API_KEY.
            settings: Pipecat settings, including an optional model ID.
            **kwargs: Additional Pipecat options, such as retry_timeout_secs.

        Raises:
            ValueError: If the key is missing or a custom base URL is supplied.
        """
        if "base_url" in kwargs:
            raise ValueError("Cheaper Inference uses a fixed API endpoint")
        key = os.getenv("CHEAPER_INFERENCE_API_KEY", "") if api_key is None else api_key
        if not key.strip():
            raise ValueError("Set CHEAPER_INFERENCE_API_KEY or pass api_key")
        defaults = self.Settings(model="gpt-5.4-mini")
        if settings is not None:
            defaults.apply_update(settings)
        super().__init__(
            api_key=key.strip(),
            base_url="https://api.cheaperinference.com/v1",
            settings=defaults,
            **kwargs,
        )
