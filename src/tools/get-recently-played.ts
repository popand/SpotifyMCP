import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { SpotifyClient } from "../api/client.js";
import { formatError } from "../utils/errors.js";
import type {
  SpotifyCursorPagingObject,
  SpotifyPlayHistory,
} from "../types/spotify.js";

function formatDuration(ms: number): string {
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function registerGetRecentlyPlayed(server: McpServer, client: SpotifyClient): void {
  server.tool(
    "get_recently_played",
    "Get the current user's recently played tracks",
    {
      limit: z
        .number()
        .min(1)
        .max(50)
        .optional()
        .default(20)
        .describe("Number of tracks to return (1-50)"),
    },
    async ({ limit }) => {
      try {
        const data = await client.request<SpotifyCursorPagingObject<SpotifyPlayHistory>>(
          "/v1/me/player/recently-played",
          {
            params: { limit },
            cacheTtlMs: 60 * 1000,
          }
        );

        if (!data.items.length) {
          return { content: [{ type: "text" as const, text: "No recently played tracks." }] };
        }

        const lines = ["## Recently Played Tracks\n"];

        for (let i = 0; i < data.items.length; i++) {
          const item = data.items[i];
          const track = item.track;
          const artists = track.artists.map((a) => a.name).join(", ");
          const playedAt = new Date(item.played_at).toLocaleString();
          const context = item.context
            ? ` · Context: ${item.context.type} (\`${item.context.uri}\`)`
            : "";
          lines.push(
            `${i + 1}. **${track.name}** by ${artists}\n` +
              `   Album: ${track.album.name} · ${formatDuration(track.duration_ms)}\n` +
              `   Played: ${playedAt}${context}\n` +
              `   URI: \`${track.uri}\``
          );
        }

        return { content: [{ type: "text" as const, text: lines.join("\n") }] };
      } catch (error) {
        return formatError(error);
      }
    }
  );
}
