import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { checkLive, checkManifest } from "../integrations/registry/check.mjs";

const server = JSON.parse(readFileSync(new URL("../server.json", import.meta.url), "utf8"));
const info = checkManifest(server);

function mock({ version = "1.0.0", active = true, eligible = true, guide = [info.startTool, info.resultTool].join(" "), tool = info.startTool, description = server.description } = {}) {
  return async (url, options) => {
    assert.equal(options.method, undefined);
    assert.equal(options.headers, undefined);
    assert.equal(options.redirect, "error");
    if (url === info.availabilityUrl) return Response.json({ available: eligible, guide_url: info.guideUrl,
      hosted_mcp: { url: server.remotes[0].url, tool } });
    if (url === info.guideUrl) return new Response(guide);
    assert.equal(url, "https://registry.modelcontextprotocol.io/v0.1/servers/com.cheaperinference%2Fmcp/versions/latest");
    return Response.json({ server: { ...server, version, description },
      _meta: { "io.modelcontextprotocol.registry/official": { isLatest: true, status: active ? "active" : "deprecated" } } });
  };
}

test("advertises the hosted endpoint with conditional benchmark instructions only", () => {
  checkManifest(server);
  assert.throws(() => checkManifest({ ...server, remotes: [{ ...server.remotes[0], headers: [] }] }));
  assert.throws(() => checkManifest({ ...server, packages: [] }));
  assert.throws(() => checkManifest({ ...server, name: "com.other/mcp" }));
});

test("preflight requires the expected active listing, explicit availability and a live guide", async () => {
  await checkLive(server, "--preflight", mock());
  for (const options of [{ version: "1.0.2" }, { active: false }, { eligible: false }, { eligible: "false" }, { tool: "unsupported" }, { guide: "Not found" }]) {
    await assert.rejects(checkLive(server, "--preflight", mock(options)));
  }
  await assert.rejects(checkLive(server, "--preflight", async () => new Response(null, { status: 503 })));
});

test("post-release verification checks the official version and discovery copy", async () => {
  await checkLive(server, "--verify", mock({ version: server.version }));
  await assert.rejects(checkLive(server, "--verify", mock()));
  await assert.rejects(checkLive(server, "--verify", mock({ version: server.version, description: "stale" })));
});
