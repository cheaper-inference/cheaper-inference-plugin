"""Load the preset under an empty, temporary LLM user directory."""

import os
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch


class RegistrationTest(unittest.TestCase):
    def test_separate_key_and_wire_names(self):
        with tempfile.TemporaryDirectory() as home, patch.dict(
            os.environ, {"LLM_USER_PATH": home}
        ):
            import llm

            preset = Path(__file__).with_name("extra-openai-models.yaml")
            shutil.copyfile(preset, Path(home) / preset.name)
            for name in ("gpt-5.4-mini", "gpt-5.4"):
                for lookup in (llm.get_model, llm.get_async_model):
                    with self.subTest(model=name, loader=lookup.__name__):
                        model = lookup("cheaper-inference/" + name)
                        self.assertEqual(model.model_name, name)
                        self.assertEqual(model.needs_key, "cheaper-inference")
                        self.assertIsNone(model.key_env_var)
                        self.assertEqual(model.api_base, "https://api.cheaperinference.com/v1")
                        self.assertTrue(model.supports_tools)
