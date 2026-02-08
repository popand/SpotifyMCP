#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { logger } from "./utils/logger.js";
import { ConfigurationError, AuthenticationError } from "./utils/errors.js";
import { runAuthFlow, loadStoredTokens } from "./auth/oauth.js";
import { SpotifyClient } from "./api/client.js";
import { registerAllTools } from "./tools/index.js";

async function runServer(): Promise<void> {
  const tokens = loadStoredTokens();

  if (!tokens) {
    throw new AuthenticationError(
      "No stored tokens found. Run 'node dist/index.js auth' to authorize with Spotify first.\n" +
        "Make sure SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET are set as environment variables."
    );
  }

  if (!tokens.client_id || !tokens.client_secret) {
    throw new ConfigurationError(
      "Stored tokens are missing client_id or client_secret. Please re-authorize with: node dist/index.js auth"
    );
  }

  const client = new SpotifyClient(tokens);

  const server = new McpServer({
    name: "spotify-mcp",
    version: "1.0.0",
  });

  registerAllTools(server, client);

  const transport = new StdioServerTransport();
  await server.connect(transport);

  logger.info("Spotify MCP server started");
}

async function main(): Promise<void> {
  const command = process.argv[2];

  if (command === "auth") {
    await runAuthFlow();
    logger.info("Authorization complete!");
    process.exit(0);
  }

  await runServer();
}

main().catch((error) => {
  logger.error("Fatal error:", error);
  process.exit(1);
});
