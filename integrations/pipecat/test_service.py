"""Configuration tests that make no network requests."""

import os
import unittest
from unittest.mock import patch

from pipecat.services.openai.llm import OpenAILLMService
from pipecat_cheaper_inference import CheaperInferenceLLMService


class ServiceTests(unittest.TestCase):
    @patch.dict(os.environ, {"OPENAI_API_KEY": "unrelated"}, clear=True)
    def test_does_not_use_openai_key(self):
        with self.assertRaisesRegex(ValueError, "CHEAPER_INFERENCE_API_KEY"):
            CheaperInferenceLLMService()

    @patch.dict(os.environ, {"CHEAPER_INFERENCE_API_KEY": "test-key"})
    @patch.object(OpenAILLMService, "__init__", return_value=None)
    def test_defaults(self, init):
        CheaperInferenceLLMService()
        options = init.call_args.kwargs
        self.assertEqual(options["api_key"], "test-key")
        self.assertEqual(options["base_url"], "https://api.cheaperinference.com/v1")
        self.assertEqual(options["settings"].model, "gpt-5.4-mini")

    @patch.dict(os.environ, {"CHEAPER_INFERENCE_API_KEY": "environment-key"})
    @patch.object(OpenAILLMService, "__init__", return_value=None)
    def test_explicit_key_and_model(self, init):
        settings = CheaperInferenceLLMService.Settings(model="vendor/model")
        CheaperInferenceLLMService(api_key="explicit", settings=settings)
        options = init.call_args.kwargs
        self.assertEqual(options["api_key"], "explicit")
        self.assertEqual(options["settings"].model, "vendor/model")

    def test_reject_endpoint_override(self):
        with self.assertRaisesRegex(ValueError, "fixed API endpoint"):
            CheaperInferenceLLMService(api_key="test", base_url="https://example.invalid")
