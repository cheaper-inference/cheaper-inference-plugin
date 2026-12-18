"""Generate LiteLLM proxy deployments or a provider cost map from public quotes."""

import argparse
import json
import math
import os
import re
import sys
import tempfile
from decimal import Decimal, InvalidOperation
from pathlib import Path
from urllib.request import Request, urlopen

CATALOG = "https://api.cheaperinference.com/public/models"
BASE = "https://api.cheaperinference.com/v1"
CHAT = "/v1/chat/completions"
RESPONSES = "/v1/responses"
PROVIDER = "cheaperinference"
PRO_ONLY = re.compile(
    r"(?:openai/)?(?:gpt-\d+(?:\.\d+)?-pro|o[13]-pro)(?:-\d{4}-\d{2}-\d{2})?"
)


def per_token(value):
    try:
        amount = Decimal(str(value))
    except InvalidOperation as exc:
        raise ValueError(f"Invalid USD quote {value!r}") from exc
    if not amount.is_finite() or amount < 0:
        raise ValueError(f"Invalid USD quote {value!r}")
    result = float(amount / 1_000_000)
    if not math.isfinite(result) or (result == 0 and amount != 0):
        raise ValueError("Quote outside supported range")
    return result


def rates(row):
    prices = {
        "input_cost_per_token": per_token(row["input_per_million"]),
        "output_cost_per_token": per_token(row["output_per_million"]),
    }
    for kind, field in (
        ("read", "cache_read_input_token_cost"),
        ("write", "cache_creation_input_token_cost"),
    ):
        rate = row.get(
            f"cache_{kind}_per_million", row.get(f"cache_{kind}_input_per_million")
        )
        if rate is not None:
            prices[field] = per_token(rate)
    return prices


def model_info(row):
    if row.get("model_type") != "text" or row.get("is_visible") is False:
        return None
    endpoints = row.get("supported_endpoints", [row.get("endpoint")])
    if (
        not isinstance(endpoints, list)
        or CHAT not in endpoints
        or PRO_ONLY.fullmatch(row["id"])
    ):
        return None
    scopes = row.get("pricing_scopes") or []
    def synchronous(protocol):
        return not scopes or any(
            q["scope"].get("protocol", protocol) == protocol
            and q["scope"]["serviceTier"] != "batch"
            for q in scopes
        )

    if not synchronous("chat_completions"):
        return None

    base = rates(row)
    info = {
        **base,
        "mode": "chat",
        "supported_endpoints": [
            path
            for path in (CHAT, RESPONSES)
            if path in endpoints and (path == CHAT or synchronous("responses"))
        ],
    }
    for source, key in (
        ("context_length", "max_input_tokens"),
        ("max_output_tokens", "max_output_tokens"),
    ):
        value = row.get(source)
        if isinstance(value, int) and value > 0:
            info[key] = value
    if "max_output_tokens" in info or "max_input_tokens" in info:
        info["max_tokens"] = info.get("max_output_tokens") or info["max_input_tokens"]
    for flag in ("supports_vision", "supports_reasoning"):
        if isinstance(row.get(flag), bool):
            info[flag] = row[flag]
    features = row.get("features") or []
    if "implicit-caching" in features or "explicit-caching" in features:
        info["supports_prompt_caching"] = True
    if "tool-use" in features:
        info["supports_function_calling"] = True
    if "structured-output" in features:
        info["supports_response_schema"] = True

    # A supplier-conditional premium cannot be predicted from prompt length alone.
    tier = row.get("above_threshold")
    if tier and tier["applies_when"] == "prompt_tokens_above_threshold":
        threshold = tier["input_token_price_threshold"]
        end = info.get("max_input_tokens", 2**53 - 1)
        if isinstance(threshold, int) and 0 < threshold < end:
            info["tiered_pricing"] = [
                {"range": [0, threshold], **base},
                {"range": [threshold, end], **rates(tier)},
            ]
    return info


def generate(catalog, models=(), cost_map=False):
    if (
        not isinstance(catalog, dict)
        or catalog.get("live") is False
        or not isinstance(catalog.get("models"), list)
    ):
        raise ValueError("Catalog unavailable")
    wanted = set(models)
    entries = {}
    for row in catalog["models"]:
        model = row["id"]
        if wanted and model not in wanted:
            continue
        info = model_info(row)
        if info is None:
            continue
        if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._:+/-]*", model):
            raise ValueError(f"Invalid model ID {model!r}")
        if model in entries:
            raise ValueError(f"Repeated model ID {model!r}")
        entries[model] = info
    missing = wanted.difference(entries)
    if missing:
        raise ValueError("No chat deployment for " + ", ".join(sorted(missing)))
    if not entries:
        raise ValueError("No eligible chat models")
    if cost_map:
        return {
            f"{PROVIDER}/{model}": {"litellm_provider": PROVIDER, **info}
            for model, info in sorted(entries.items())
        }
    return {
        "general_settings": {"master_key": "os.environ/LITELLM_MASTER_KEY"},
        "model_list": [
            {
                "model_name": f"{PROVIDER}/{model}",
                "litellm_params": {
                    "model": f"openai/{model}",
                    "api_base": BASE,
                    "api_key": "os.environ/CHEAPER_INFERENCE_API_KEY",
                },
                "model_info": info,
            }
            for model, info in sorted(entries.items())
        ],
    }


def read_catalog(source):
    if source:
        return json.loads(source.read_text(encoding="utf-8"))
    request = Request(CATALOG, headers={"Accept": "application/json"})
    with urlopen(request, timeout=30) as response:
        return json.load(response)


def write_atomic(destination, data):
    with tempfile.NamedTemporaryFile(
        dir=destination.parent, delete=False, mode="w", encoding="utf-8"
    ) as tmp:
        try:
            tmp.write(data)
            tmp.close()
            os.replace(tmp.name, destination)
        finally:
            Path(tmp.name).unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--catalog",
        type=Path,
        help="Read saved public catalog JSON instead of downloading",
    )
    parser.add_argument(
        "--model",
        action="append",
        default=[],
        help="Exact model ID to include. Repeat for several.",
    )
    parser.add_argument(
        "--cost-map",
        action="store_true",
        help="Emit a native provider cost-map fragment in JSON",
    )
    parser.add_argument(
        "--output",
        type=Path,
        help="Replace this generated file atomically. Defaults to stdout.",
    )
    args = parser.parse_args()
    try:
        config = generate(read_catalog(args.catalog), args.model, args.cost_map)
        if args.cost_map:
            data = json.dumps(config, indent=2, allow_nan=False) + "\n"
        else:
            import yaml

            data = yaml.safe_dump(config, sort_keys=False)
        if args.output:
            write_atomic(args.output, data)
        else:
            sys.stdout.write(data)
    except (
        KeyError,
        TypeError,
        ValueError,
        OSError,
        ImportError,
        ArithmeticError,
    ) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
