import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { SpotifyClient } from "../api/client.js";
import { formatError } from "../utils/errors.js";
import type {
  SpotifyPagingObject,
  SpotifySavedTrack,
} from "../types/spotify.js";

function formatDuration(ms: number): string {
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function registerGetLibrarySongs(server: McpServer, client: SpotifyClient): void {
  server.tool(
    "get_library_songs",
    "Get the current user's saved/liked tracks",
    {
      limit: z
        .number()
        .min(1)
        .max(50)
        .optional()
        .default(20)
        .describe("Number of tracks to return (1-50)"),
      offset: z
        .number()
        .min(0)
        .optional()
        .default(0)
        .describe("Offset for pagination"),
    },
    async ({ limit, offset }) => {
      try {
        const data = await client.request<SpotifyPagingObject<SpotifySavedTrack>>(
          "/v1/me/tracks",
          {
            params: { limit, offset },
            cacheTtlMs: 5 * 60 * 1000,
          }
        );

        if (!data.items.length) {
          return { content: [{ type: "text" as const, text: "No saved tracks found." }] };
        }

        const lines = ["## Your Saved Tracks\n"];

        for (let i = 0; i < data.items.length; i++) {
          const item = data.items[i];
          const track = item.track;
          const artists = track.artists.map((a) => a.name).join(", ");
          const savedDate = new Date(item.added_at).toLocaleDateString();
          lines.push(
            `${offset + i + 1}. **${track.name}** by ${artists}\n` +
              `   Album: ${track.album.name} · ${formatDuration(track.duration_ms)} · Saved: ${savedDate}\n` +
              `   URI: \`${track.uri}\``
          );
        }

        lines.push(
          `\n*Showing ${data.items.length} of ${data.total} saved tracks (offset: ${offset})*`
        );

        return { content: [{ type: "text" as const, text: lines.join("\n") }] };
      } catch (error) {
        return formatError(error);
      }
    }
  );
}
