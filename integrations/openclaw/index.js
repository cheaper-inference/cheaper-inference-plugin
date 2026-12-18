import { defineSingleProviderPluginEntry } from "openclaw/plugin-sdk/provider-entry";
import { applyProviderConnectionConfig } from "openclaw/plugin-sdk/provider-onboard";
import manifest from "./openclaw.plugin.json" with { type: "json" };
import { connection, liveModelDiscovery } from "./catalog.js";

export default defineSingleProviderPluginEntry({
  id: manifest.id,
  name: manifest.name,
  description: manifest.description,
  manifest,
  provider: {
    label: manifest.name,
    docsPath: "https://cheaperinference.com/docs",
    preserveLiteralProviderPrefix: true,
    manifestAuth: {
      applyConfig: (config) => applyProviderConnectionConfig(config, {
        providerId: manifest.id,
        ...connection,
        catalogModels: () => [],
      }),
    },
    catalog: {
      buildProvider: () => ({ ...connection, models: [] }),
      discoveryMode: "strict",
      allowExplicitBaseUrl: true,
      liveModelDiscovery,
    },
  },
});
