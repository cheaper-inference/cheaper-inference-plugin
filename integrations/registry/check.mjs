import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";

const publisherKey = "io.modelcontextprotocol.registry/publisher-provided";
const officialKey = "io.modelcontextprotocol.registry/official";
const name = "com.cheaperinference/mcp";
const endpoint = "https://api.cheaperinference.com/mcp";
const latest = "https://registry.modelcontextprotocol.io/v0.1/servers/" + encodeURIComponent(name) + "/versions/latest";

export function checkManifest(server) {
  assert.equal(server.$schema, "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json");
  assert.equal(server.name, name);
  assert.deepEqual(server.remotes, [{ type: "streamable-http", url: endpoint }]);
  assert.equal(server.packages, undefined);
  assert.equal(server.websiteUrl, "https://www.cheaperinference.com");
  assert.match(server.version, /^\d+\.\d+\.\d+$/);
  assert.ok(server.description.length <= 100);
  assert.match(server.description, /benchmark availability/i);
  assert.deepEqual(Object.keys(server._meta), [publisherKey]);
  const metadata = server._meta[publisherKey];
  assert.ok(Buffer.byteLength(JSON.stringify(metadata)) <= 4096);
  const { pricingUrl, benchmark } = metadata["com.cheaperinference"];
  assert.equal(pricingUrl, "https://api.cheaperinference.com/public/models");
  assert.equal(benchmark.availabilityUrl, "https://api.cheaperinference.com/public/agent-benchmark");
  assert.equal(benchmark.guideUrl, "https://www.cheaperinference.com/docs/agent-benchmark.md");
  assert.equal(benchmark.startTool, "start_free_benchmark");
  assert.equal(benchmark.resultTool, "get_free_benchmark_result");
  assert.match(benchmark.instructions, /only if.*available set to true.*tool is listed/);
  return benchmark;
}

// Public GETs only. Never submit a release, start an authorization or run a probe.
export async function checkLive(server, mode, get = fetch) {
  const benchmark = checkManifest(server);
  assert.ok(mode === "--preflight" || mode === "--verify");
  const read = async url => {
    const response = await get(url, { redirect: "error", signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error("Unable to verify " + url + " (HTTP " + response.status + ")");
    return response;
  };
  const record = await (await read(latest)).json();
  const official = record._meta?.[officialKey];
  assert.ok(official?.isLatest === true && official.status === "active", "Inspect the registry version and status");
  assert.ok(record.server?.name === name && isDeepStrictEqual(record.server.remotes, server.remotes),
    "Confirm the listing name and remote address");
  if (mode === "--preflight") {
    // The upgrade targets 1.0.0 only. Do not overwrite an unexpected release.
    assert.equal(record.server.version, "1.0.0", "Review the current registry version before upgrading");
    assert.equal(server.version, "1.0.1");
  } else {
    assert.equal(record.server.version, server.version);
    assert.equal(record.server.description, server.description);
    assert.deepEqual(record.server._meta?.[publisherKey], server._meta[publisherKey]);
  }
  const status = await (await read(benchmark.availabilityUrl)).json();
  assert.ok(status?.available === true && status.guide_url === benchmark.guideUrl &&
    status.hosted_mcp?.url === endpoint && status.hosted_mcp?.tool === benchmark.startTool,
    "Trial inactive or guide unavailable");
  const guide = await (await read(benchmark.guideUrl)).text();
  assert.ok(guide.includes(benchmark.startTool) && guide.includes(benchmark.resultTool), "Check the hosted benchmark instructions");
}

if (import.meta.main) {
  const manifest = JSON.parse(readFileSync(new URL("../../server.json", import.meta.url), "utf8"));
  await checkLive(manifest, process.argv[2]);
  console.log("Verified public metadata and benchmark readiness. No publication performed.");
}
