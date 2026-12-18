# Cheaper Inference

Use your [Cheaper Inference](https://www.cheaperinference.com) account from your coding tool:

- see usage, balance and savings
- compare what a job costs on different models
- search the docs
- optimize prompts with Prompt Studio

The hosted MCP server runs at `https://api.cheaperinference.com/mcp`. To make model requests, use `https://api.cheaperinference.com/v1`.

## Test a model before funding an account

If the live catalog flags a trial for a model that could save you money, the audit includes a browser link. Eligible users can approve $1 in benchmark credit for one hour. Three fixed prompts test chat, streaming and tool calls. You see the measured cost and latency without a deposit, card or API key to copy. Ongoing spending requires a separate approval and monthly budget.

The audit never starts inference. The hosted MCP tool `start_free_benchmark` returns a browser approval link when available. Ask your agent to [check availability](https://api.cheaperinference.com/public/agent-benchmark) and [run the trial after approval](skills/reduce-ai-costs/references/next-steps.md#try-the-model-with-benchmark-credits). The local token replay works even when the live trial is unavailable.

## Use Cheaper Inference in an app or agent

[Create an API key](https://platform.cheaperinference.com/dashboard/keys) and set `CHEAPER_INFERENCE_API_KEY` on the server. Find exact model IDs and current prices in the [public JSON catalog](https://api.cheaperinference.com/public/models). You can read it without an account.

| Client | Setup |
| --- | --- |
| OpenCode | [Generate a provider configuration](integrations/opencode/) from the catalog. |
| OmniRoute | Choose [Cheaper Inference](https://github.com/cheaper-inference/OmniRoute/blob/HEAD/docs/reference/PROVIDER_REFERENCE.md) in Providers, add your key and refresh models. The alias is `cinf`. |
| OpenClaw | [Install the provider](integrations/openclaw/) and discover models with your key. |
| LiteLLM | [Generate a proxy configuration](integrations/litellm/) with token pricing. |
| Vercel AI SDK | [Use the TypeScript client](integrations/vercel-ai-sdk/) for text or streaming. |
| Pricing directories | [Export dated prices](integrations/aggregators/) for GenAI Prices or LLM Prices. |

## Build a voice agent

[Use the Pipecat service](integrations/pipecat/) for the language model in a voice pipeline. Speech recognition and synthesis stay with the services you already use.

## Install the coding agent skill

```sh
npx skills add cheaper-inference/cheaper-inference-plugin --skill cheaper-inference
```

Ask your agent to find streaming models with tool support or configure your app with a specific model. The [skill](skills/cheaper-inference/SKILL.md) includes an anonymous catalog lookup. To try it from a checkout with Node.js 20 or newer, run `node skills/cheaper-inference/scripts/models.mjs --tools --stream`.

## Reduce AI Costs

[Reduce AI Costs](skills/reduce-ai-costs/SKILL.md) is an open-source agent skill. It scans an application locally, checks model IDs, SDKs, endpoints and features against [live prices](https://api.cheaperinference.com/public/models), and estimates monthly savings. The audit requires Node.js 18.3+ and works without an account or API key.

```sh
npx skills add cheaper-inference/cheaper-inference-plugin --skill reduce-ai-costs
```

Ask your coding agent to “Use Reduce AI Costs to review this app and tell me which models are worth switching.” Provide [token counts and current spend](skills/reduce-ai-costs/references/usage.md) for a monthly estimate. Without usage, the report compares rates per million tokens.

For example, a workload costing $10,800/month at current rates and $7,560/month at the quoted rates would save **$3,240/month (30%)**. Your result depends on the actual models, token mix, contract and rates at audit time.

The scanner recognizes common JavaScript, TypeScript and Python calls. It skips hidden directories, dependencies, generated output, tests, examples and symlinks. It never runs the application. The only network request in the default audit downloads the full catalog. Source, prompts and billing data stay local to the helper. The optional MCP file check sends complete approved files to Cheaper Inference.

From a checkout, run the CLI or its offline tests directly.

```sh
node skills/reduce-ai-costs/scripts/audit.mjs --root /path/to/app
node skills/reduce-ai-costs/scripts/audit.mjs --root /path/to/app --usage /path/to/usage.json
node --test test/*.test.mjs
```

Use `--scan-only` for an offline inventory or `--catalog FILE` for offline pricing. A [free local benchmark](skills/reduce-ai-costs/references/next-steps.md) reprices a token-only sample. Live tests may incur charges. The audit leaves your application unchanged.

## Install the MCP server

Find the remote server in the [official MCP Registry](https://registry.modelcontextprotocol.io/v0.1/servers?search=cheaperinference) and [Glama](https://glama.ai/mcp/connectors/com.cheaperinference/mcp).

Account tools require a Cheaper Inference account. The server runs at `https://api.cheaperinference.com/mcp`.

**Claude Code**

```sh
claude plugin install cheaper-inference --marketplace cheaper-inference/cheaper-inference-plugin
```

**Codex**

```sh
codex mcp add cheaper-inference --url https://api.cheaperinference.com/mcp
codex mcp login cheaper-inference
```

**Gemini CLI**

```sh
gemini extensions install https://github.com/cheaper-inference/cheaper-inference-plugin
```

**Cursor, VS Code, Windsurf, Antigravity and other tools**

Add an HTTP MCP server with this URL in the tool's MCP settings:

```
https://api.cheaperinference.com/mcp
```

## Sign in

Start sign-in from the server entry in your tool (in Claude Code: run `/mcp` and choose `cheaper-inference`). A browser page opens where you approve access.

The sign-in lasts 30 days. You can revoke it at any time under API keys in the dashboard.

## Try it

Start a new session and ask:

> Run get_started from Cheaper Inference.

## Privacy and support

- Privacy policy: https://www.cheaperinference.com/legal/privacy
- Terms: https://www.cheaperinference.com/legal/terms
- Support: https://www.cheaperinference.com/support

## License

The files in this repository are under the [MIT license](LICENSE). The Cheaper Inference name and logo are not covered by it.
