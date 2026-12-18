# Independent pricing feeds

Use [the public catalog](https://api.cheaperinference.com/public/models) to build provider files for [Pydantic GenAI Prices](https://github.com/pydantic/genai-prices) and [LLM Prices](https://github.com/simonw/llm-prices). The exporter needs Node.js 20 or later. It requires no credentials or packages.

Run from this directory. Choose a dedicated staging directory and keep it across runs to preserve price history.

```sh
node --test export.test.mjs
node export.mjs ./staging
```

For reproducible imports, pass a saved public catalog and the UTC date of observation.

```sh
node export.mjs ./staging ./catalog.json 2026-12-14
```

Each run writes two files in the staging directory. It does not submit them. Review the diff and reconcile any existing provider history before contributing either file.

| Output | How to use it |
| --- | --- |
| `genai-prices/prices/providers/cheaperinference.yml` | JSON syntax accepted by YAML parsers. [Discuss new providers first](https://github.com/pydantic/genai-prices/blob/main/prices/README.md#contributing). After approval, copy into the upstream checkout, run `make build` and run the upstream tests. |
| `llm-prices/data/cheaperinference.json` | Confirm [gateway eligibility](https://github.com/simonw/llm-prices/issues/58) before contributing. Copy into a checkout, commit the vendor data locally, then run `python scripts/build.py`. The build reads the commit date of the data directory. |

## Pricing conventions

* All numbers are published estimates in USD per million tokens for standard routing. Actual charges depend on the selected route. The exporter skips hidden, media-priced, batch-only, ZDR and non-text entries. It uses the customer rate, never the model maker's reference price.
* GenAI Prices uses the API model ID and preserves cache read and write quotes, context thresholds, and dated price changes. Use the `chat` or `responses` flavor. For conditional supplier premiums its upper band estimates the premium case.
* LLM Prices uses provider-qualified IDs to avoid collisions. Separate rows represent different price bands. The model name includes the API ID. The export leaves out cache writes because the generic rate has no specified retention duration.
* Both targets use dates. Take one snapshot per UTC day. Conflicting same-day rates, invalid amounts, duplicate IDs and unexpectedly small catalogs stop the import. Withdrawn IDs retain their history.
* Keep the staging directory in the original JSON format, including the YAML file. Format copies in upstream checkouts if needed.
