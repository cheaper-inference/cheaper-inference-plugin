# Cheaper Inference

Use your [Cheaper Inference](https://www.cheaperinference.com) account from your coding tool:

- see usage, balance and savings
- compare what a job costs on different models
- search the docs
- optimize prompts with Prompt Studio

This repository holds only the install files. The server runs at `https://api.cheaperinference.com/mcp`.

## Install

You need a Cheaper Inference account.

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
