# Cheaper Inference

Use your [Cheaper Inference](https://www.cheaperinference.com) account from your coding tool:

- see usage, balance and savings
- compare what a job costs on different models
- search the docs
- optimize prompts with Prompt Studio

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
