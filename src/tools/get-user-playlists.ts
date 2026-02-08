import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { SpotifyClient } from "../api/client.js";
import { formatError } from "../utils/errors.js";
import type {
  SpotifyPagingObject,
  SpotifyPlaylistSimplified,
} from "../types/spotify.js";

export function registerGetUserPlaylists(server: McpServer, client: SpotifyClient): void {
  server.tool(
    "get_user_playlists",
    "Get the current user's playlists",
    {
      limit: z
        .number()
        .min(1)
        .max(50)
        .optional()
        .default(20)
        .describe("Number of playlists to return (1-50)"),
      offset: z
        .number()
        .min(0)
        .optional()
        .default(0)
        .describe("Offset for pagination"),
    },
    async ({ limit, offset }) => {
      try {
        const data = await client.request<SpotifyPagingObject<SpotifyPlaylistSimplified>>(
          "/v1/me/playlists",
          {
            params: { limit, offset },
            cacheTtlMs: 2 * 60 * 1000,
          }
        );

        if (!data.items.length) {
          return { content: [{ type: "text" as const, text: "No playlists found." }] };
        }

        const lines = ["## Your Playlists\n"];

        for (let i = 0; i < data.items.length; i++) {
          const p = data.items[i];
          const owner = p.owner.display_name || p.owner.id;
          const visibility = p.collaborative
            ? "Collaborative"
            : p.public
              ? "Public"
              : "Private";
          lines.push(
            `${offset + i + 1}. **${p.name}** — ${p.tracks.total} tracks · ${visibility} · by ${owner}\n` +
              `   URI: \`${p.uri}\` · ID: \`${p.id}\``
          );
        }

        lines.push(
          `\n*Showing ${data.items.length} of ${data.total} playlists (offset: ${offset})*`
        );

        return { content: [{ type: "text" as const, text: lines.join("\n") }] };
      } catch (error) {
        return formatError(error);
      }
    }
  );
}
