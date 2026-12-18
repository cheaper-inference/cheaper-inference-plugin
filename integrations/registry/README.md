# Update the Cheaper Inference MCP listing

The public [server manifest](../../server.json) describes the hosted Streamable HTTP endpoint. Keep the name `com.cheaperinference/mcp` and URL `https://api.cheaperinference.com/mcp`. The description helps agents discover cost comparisons and benchmark availability. The [publisher metadata](https://modelcontextprotocol.io/registry/faq) supplies a public status URL, guide and tool names for clients that read extensions.

Check availability with an anonymous GET to [the benchmark status endpoint](https://api.cheaperinference.com/public/agent-benchmark). Only offer a benchmark when the request succeeds, `available` is the boolean `true` and the tool appears in the connected client's tool list. The user approves the test in their browser. Skip the benchmark if a check fails.

## Check a release

From the repository root with Node.js 24.2 or newer, run the offline tests. The integration workflow includes them in its existing test glob.

```sh
node --test tests/registry.test.mjs
```

After the service and guide are live, use the [official publisher CLI](https://modelcontextprotocol.io/registry/quickstart) and run the public preflight.

```sh
mcp-publisher validate
node integrations/registry/check.mjs --preflight
```

Preflight uses anonymous GETs. This change expects an active registry entry at version 1.0.0 before moving to 1.0.1. If the current version or endpoint differs, inspect the [official record](https://registry.modelcontextprotocol.io/v0.1/servers/com.cheaperinference%2Fmcp/versions/latest) and reconcile it with the manifest before releasing. Use a regular authenticated MCP session to confirm that `start_free_benchmark` and `get_free_benchmark_result` appear in `tools/list` while the feature is enabled. Sample and read-only sessions should omit them.

## Publish and verify

The domain owner must use [DNS or HTTPS authentication](https://modelcontextprotocol.io/registry/authentication) for `cheaperinference.com`. Keep signing credentials outside the repository. A GitHub login alone cannot authorize this reverse-domain namespace. Merging a change here does not update the registry.

Once authorized to release, publish from the repository root and verify the public copy.

```sh
mcp-publisher publish
node integrations/registry/check.mjs --verify
```

Check the description and remote URL on [Glama](https://glama.ai/mcp/connectors/com.cheaperinference/mcp) separately. Other directories choose which fields to display and when to refresh. Use the same direct MCP endpoint and conditional wording for any directory listing. Never put a customer credential in a manifest.
