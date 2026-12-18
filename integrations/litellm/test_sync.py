import io
import json
import os
import subprocess
import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

import yaml

import sync

ROW = {
    "id": "example",
    "model_type": "text",
    "supported_endpoints": [sync.CHAT, sync.RESPONSES, "/v1/messages"],
    "input_per_million": "0.50",
    "output_per_million": "3",
    "cache_read_per_million": "0.05",
    "cache_write_per_million": "0.625",
    "reference_input_per_million": "1.25",
    "context_length": 400000,
    "max_output_tokens": 128000,
    "features": ["tool-use", "structured-output"],
}


class CatalogTest(unittest.TestCase):
    def test_proxy(self):
        config = sync.generate({"models": [ROW]})
        self.assertEqual(
            config["general_settings"]["master_key"], "os.environ/LITELLM_MASTER_KEY"
        )
        (deployment,) = config["model_list"]
        self.assertEqual(deployment["model_name"], "cheaperinference/example")
        self.assertEqual(
            deployment["litellm_params"],
            {
                "model": "openai/example",
                "api_base": "https://api.cheaperinference.com/v1",
                "api_key": "os.environ/CHEAPER_INFERENCE_API_KEY",
            },
        )
        info = deployment["model_info"]
        self.assertEqual(info["supported_endpoints"], [sync.CHAT, sync.RESPONSES])
        self.assertTrue(info["supports_function_calling"])
        self.assertTrue(info["supports_response_schema"])
        self.assertEqual(info["max_tokens"], 128000)
        self.assertEqual(info["input_cost_per_token"], 0.5e-6)
        self.assertEqual(info["output_cost_per_token"], 3.0e-6)
        self.assertEqual(info["cache_read_input_token_cost"], 0.05e-6)
        self.assertEqual(info["cache_creation_input_token_cost"], 0.625e-6)

    def test_free_and_missing_cache(self):
        info = sync.model_info(
            dict(ROW, input_per_million=0, cache_read_per_million=None)
        )
        self.assertNotIn("cache_read_input_token_cost", info)
        self.assertEqual(info["input_cost_per_token"], 0)

    def test_threshold_exact(self):
        high = {
            "input_token_price_threshold": 271999,
            "applies_when": "prompt_tokens_above_threshold",
            "input_per_million": 1,
            "output_per_million": 6,
            "cache_read_input_per_million": 0.1,
        }
        info = sync.model_info(dict(ROW, above_threshold=high))
        low, upper = info["tiered_pricing"]
        self.assertEqual(low["range"], [0, 271999])
        self.assertEqual(upper["range"], [271999, 400000])
        self.assertEqual(upper["input_cost_per_token"], 1e-6)
        self.assertEqual(upper["cache_read_input_token_cost"], 1e-7)
        high["applies_when"] = (
            "prompt_tokens_above_threshold_and_supplier_charges_long_context_premium"
        )
        self.assertNotIn(
            "tiered_pricing", sync.model_info(dict(ROW, above_threshold=high))
        )

    def test_filters(self):
        for overrides in [
            {"model_type": "embedding"},
            {"is_visible": False},
            {"id": "o3-pro"},
            {"id": "openai/gpt-5.5-pro-2026-04-23"},
            {"supported_endpoints": [sync.RESPONSES]},
            {"pricing_scopes": [{"scope": {"serviceTier": "batch"}}]},
        ]:
            self.assertIsNone(sync.model_info(dict(ROW, **overrides)))
        self.assertIsNotNone(sync.model_info(dict(ROW, id="gemini-3-pro")))

    def test_endpoint_specific_tiers(self):
        chat = {"scope": {"protocol": "chat_completions", "serviceTier": "batch"}}
        responses = {"scope": {"protocol": "responses", "serviceTier": "standard"}}
        row = dict(ROW, pricing_scopes=[chat, responses])
        self.assertIsNone(sync.model_info(row))
        chat["scope"]["serviceTier"] = "standard"
        responses["scope"]["serviceTier"] = "batch"
        self.assertEqual(sync.model_info(row)["supported_endpoints"], [sync.CHAT])

    def test_cost_map_filtered(self):
        data = sync.generate(
            {"models": [ROW, dict(ROW, id="other")]}, ["example"], cost_map=True
        )
        self.assertEqual(list(data), ["cheaperinference/example"])
        self.assertEqual(
            data["cheaperinference/example"]["litellm_provider"], "cheaperinference"
        )
        self.assertNotIn("api_key", json.dumps(data))

    def test_reject_ambiguous_or_invalid_config(self):
        for rows in [[], [ROW, ROW], [dict(ROW, id="*")], [dict(ROW, id="bad\nid")]]:
            with self.assertRaises(ValueError):
                sync.generate({"models": rows})
        for bad in [None, -1, "NaN", "Infinity", "abc"]:
            with self.assertRaises(ValueError):
                sync.per_token(bad)
        with self.assertRaises(ValueError):
            sync.generate({"models": [ROW]}, ["typo"])
        with self.assertRaises(ValueError):
            sync.generate({"models": [ROW], "live": False})

    @patch.dict(os.environ, {"CHEAPER_INFERENCE_API_KEY": "NEVER-SEND"})
    def test_anonymous_download(self):
        with patch.object(
            sync, "urlopen", return_value=io.BytesIO(b'{"models":[]}')
        ) as opened:
            self.assertEqual(sync.read_catalog(None), {"models": []})
        request = opened.call_args.args[0]
        self.assertEqual(
            request.full_url, "https://api.cheaperinference.com/public/models"
        )
        self.assertFalse(request.has_header("Authorization"))

    def test_cli_and_atomic_refresh(self):
        with TemporaryDirectory() as directory:
            source = Path(directory, "catalog.json")
            output = Path(directory, "proxy.yaml")
            command = [
                sys.executable,
                str(Path(sync.__file__)),
                "--catalog",
                str(source),
                "--output",
                str(output),
            ]
            source.write_text(json.dumps({"models": [ROW]}))
            subprocess.run(command, check=True)
            original = output.read_text()
            self.assertEqual(yaml.safe_load(original), sync.generate({"models": [ROW]}))
            source.write_text('{"models":[]}')
            self.assertNotEqual(
                subprocess.run(command, check=False, capture_output=True).returncode, 0
            )
            self.assertEqual(output.read_text(), original)


if __name__ == "__main__":
    unittest.main()
