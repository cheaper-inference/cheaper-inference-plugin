"""Run a single billable text request without an audio transport."""

import asyncio

from pipecat.processors.aggregators.llm_context import LLMContext
from pipecat_cheaper_inference import CheaperInferenceLLMService


async def main():
    """Send a short prompt and close the service when finished."""
    service = CheaperInferenceLLMService()
    try:
        context = LLMContext(messages=[{"role": "user", "content": "Reply with OK."}])
        print(await service.run_inference(context))
    finally:
        await service.cleanup()


if __name__ == "__main__":
    asyncio.run(main())
